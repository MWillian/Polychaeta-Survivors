import { AbilityManager, type UpgradeOption } from './Abilities';
import { Arena } from './Arena';
import { AssetLoader } from './AssetLoader';
import { Camera2D } from './Camera2D';
import { resolveEnemySeparation, resolvePlayerEnemyCollisions } from './Collision';
import { Drop } from './Drop';
import { EffectsManager } from './Effects';
import { Enemy, ENEMY_CONFIGS, type EnemyType } from './Enemy';
import { GlossaryModal } from './GlossaryModal';
import { PolychaetePlayer } from './PolychaetePlayer';
import { SandboxPanel } from './SandboxPanel';
import { SoundManager } from './SoundManager';
import { TouchControls } from './TouchControls';
import { WaveSpawner } from './WaveSpawner';

interface CardBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ActionButton extends CardBounds {
  action: () => void;
}

interface PickupToast {
  text: string;
  color: string;
  timer: number;
  duration: number;
}

const PIXEL_FONT = '"Silkscreen", monospace';
const REPO_URL = 'https://github.com/MWillian/Polychaeta-Survivors';

type GameScreenState = 'menu' | 'instructions' | 'playing' | 'paused' | 'gameover' | 'victory';

/**
 * Núcleo do jogo: gerencia o Canvas responsivo, loop requestAnimationFrame e estado principal.
 */
export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly arena: Arena;
  private readonly assets: AssetLoader;
  private readonly camera: Camera2D;
  private readonly spawner: WaveSpawner;
  private readonly abilities: AbilityManager;
  private readonly effects: EffectsManager;
  private readonly sounds: SoundManager;
  private readonly touchControls: TouchControls;
  private readonly sandboxPanel: SandboxPanel;
  private readonly glossaryModal: GlossaryModal;
  private player: PolychaetePlayer;
  private enemies: Enemy[] = [];
  private drops: Drop[] = [];
  private activeBoss: Enemy | null = null;

  private rafId = 0;
  private lastTime = 0;
  private fps = 0;
  private elapsedSeconds = 0;
  private kills = 0;
  private isSandbox = false;
  private state: GameScreenState = 'menu';
  private levelUpChoices: UpgradeOption[] | null = null;
  private levelUpCardBounds: CardBounds[] = [];
  private overlayButtons: ActionButton[] = [];
  private pickupToasts: PickupToast[] = [];
  private bossBannerTimer = 0;
  private mouseX = -1;
  private mouseY = -1;

  private readonly keys = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Não foi possível inicializar o contexto 2D do Canvas.');
    }

    this.canvas = canvas;
    this.ctx = context;
    this.arena = new Arena(2400, 1800);
    this.assets = new AssetLoader();
    void this.assets.loadAll();
    this.camera = new Camera2D(64);
    this.spawner = new WaveSpawner();
    this.abilities = new AbilityManager();
    this.effects = new EffectsManager();
    this.sounds = new SoundManager();
    this.touchControls = new TouchControls(canvas);
    this.player = new PolychaetePlayer(this.arena.width / 2, this.arena.height / 2, 8);
    this.sounds.setMusicTrack('menu');
    this.sandboxPanel = new SandboxPanel({
      onSpawnEnemy: (type, count) => this.spawnSandboxEnemies(type, count),
      onClearEnemies: () => {
        this.enemies = [];
        this.activeBoss = null;
      },
      onHealPlayer: () => {
        this.player.heal(this.player.maxHp);
        this.pushPickupToast('HP Restaurado!', '#48bb78');
      },
      onExitSandbox: () => {
        this.returnToMenu();
      },
      getAbilities: () => this.abilities,
      getPlayer: () => this.player,
    });
    this.glossaryModal = new GlossaryModal(() => {
      // Ao fechar o glossário, mantém foco no menu inicial
    });

    this.handleResize();
    this.camera.snapTo(this.player.x, this.player.y, this.arena.width, this.arena.height);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('click', this.handleCanvasClick);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
  }

  public start(): void {
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.sounds.setMusicTrack('none');
    this.touchControls.destroy();
    this.sandboxPanel.destroy();
    this.glossaryModal.destroy();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('click', this.handleCanvasClick);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
  }

  private readonly handleResize = (): void => {
    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.camera.setViewport(width, height);
    this.touchControls.setViewport(width, height);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    this.sounds.unlock();
    const key = event.key.toLowerCase();

    if (key === 'm') {
      const muted = this.sounds.toggleMute();
      if (this.state === 'playing') {
        this.pushPickupToast(muted ? 'Som: Mudo' : 'Som: Ativado', '#cbe4f2');
      }
      return;
    }

    if (this.glossaryModal.isOpen()) {
      if (key === 'escape') {
        this.glossaryModal.hide();
      }
      return;
    }

    if (this.state === 'menu') {
      if (key === 'enter' || key === ' ') {
        this.state = 'instructions';
      }
      return;
    }

    if (this.state === 'instructions') {
      if (key === 'enter' || key === ' ') {
        this.startNewRun(false);
      } else if (key === 'escape') {
        this.state = 'menu';
      }
      return;
    }

    if (this.state === 'gameover' || this.state === 'victory') {
      if (key === 'r' || key === 'enter') {
        this.startNewRun();
      }
      return;
    }

    if (key === 'escape' || key === 'p') {
      if (!this.levelUpChoices) {
        this.state = this.state === 'playing' ? 'paused' : 'playing';
        this.keys.clear();
      }
      return;
    }

    if (this.state !== 'playing') {
      return;
    }

    // Durante Level Up, a escolha deve ser feita apenas por clique (evita escolha acidental ao apertar 1)
    if (this.levelUpChoices) {
      return;
    }

    // Hotbar manual estilo Tibia (teclas 1 a 4)
    if (key === '1' || key === '2' || key === '3' || key === '4') {
      this.abilities.triggerHotkey(
        key,
        this.player,
        this.enemies,
        this.arena,
        this.effects,
        this.sounds,
        this.onEnemyKilled
      );
      return;
    }

    this.keys.add(key);
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = event.clientX - rect.left;
    this.mouseY = event.clientY - rect.top;
  };

  private isMouseOver(b: CardBounds): boolean {
    return (
      this.mouseX >= b.x &&
      this.mouseX <= b.x + b.w &&
      this.mouseY >= b.y &&
      this.mouseY <= b.y + b.h
    );
  }

  private readonly handleCanvasClick = (event: MouseEvent): void => {
    this.sounds.unlock();
    const rect = this.canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    if (this.levelUpChoices && this.state === 'playing') {
      for (let i = 0; i < this.levelUpCardBounds.length; i++) {
        const b = this.levelUpCardBounds[i];
        if (clickX >= b.x && clickX <= b.x + b.w && clickY >= b.y && clickY <= b.y + b.h) {
          const choice = this.levelUpChoices[i];
          if (choice) {
            this.selectUpgrade(choice);
          }
          return;
        }
      }
      return;
    }

    if (this.state !== 'playing') {
      for (const btn of this.overlayButtons) {
        if (clickX >= btn.x && clickX <= btn.x + btn.w && clickY >= btn.y && clickY <= btn.y + btn.h) {
          btn.action();
          return;
        }
      }
    }
  };

  private selectUpgrade(choice: UpgradeOption): void {
    this.abilities.applyUpgrade(choice, this.player);
    this.levelUpChoices = null;
    this.levelUpCardBounds = [];
  }

  private readonly onEnemyKilled = (enemy: Enemy): void => {
    this.kills += 1;
    this.effects.spawnBurst(enemy.x, enemy.y, enemy.particleColor, enemy.isBoss ? 24 : 9);

    if (enemy.isBoss) {
      this.activeBoss = null;
      if (this.isSandbox) {
        this.pushPickupToast('Chefe Blênio derrotado!', '#f6e05e');
        return;
      }
      this.sounds.playVictory();
      this.sounds.setMusicTrack('victory');
      this.state = 'victory';
      this.keys.clear();
      return;
    }

    this.drops.push(new Drop('xp', enemy.x, enemy.y, enemy.xpValue));
    if (Math.random() < 0.12) {
      this.drops.push(new Drop('heal', enemy.x + 8, enemy.y + 8, 20));
    }
  };

  private spawnSandboxEnemies(type: EnemyType, count: number): void {
    const radius = ENEMY_CONFIGS[type].radius;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 240 + Math.random() * 110;
      const pos = this.arena.clampPosition(
        this.player.x + Math.cos(angle) * dist,
        this.player.y + Math.sin(angle) * dist,
        radius
      );
      const enemy = new Enemy(type, pos.x, pos.y);
      this.enemies.push(enemy);
      if (enemy.isBoss) {
        this.activeBoss = enemy;
      }
    }
  }

  private startNewRun(sandbox = false): void {
    this.isSandbox = sandbox;
    this.player = new PolychaetePlayer(this.arena.width / 2, this.arena.height / 2, 8);
    this.enemies = [];
    this.drops = [];
    this.activeBoss = null;
    this.spawner.reset();
    this.abilities.reset();
    this.effects.reset();
    this.elapsedSeconds = 0;
    this.kills = 0;
    this.state = 'playing';
    this.levelUpChoices = null;
    this.levelUpCardBounds = [];
    this.overlayButtons = [];
    this.pickupToasts = [];
    this.bossBannerTimer = 0;
    this.keys.clear();
    this.camera.snapTo(this.player.x, this.player.y, this.arena.width, this.arena.height);
    this.sounds.setMusicTrack('gameplay');

    if (sandbox) {
      this.sandboxPanel.show();
    } else {
      this.sandboxPanel.hide();
    }
  }

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private readonly loop = (now: number): void => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // Limita dt para evitar saltos grandes ao trocar de aba
    const dt = Math.min(rawDt, 0.05);
    if (rawDt > 0) {
      this.fps = Math.round(1 / rawDt);
    }

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    if (this.state === 'menu' || this.state === 'instructions') {
      this.arena.update(dt);
      return;
    }

    if (this.state !== 'playing' || this.levelUpChoices) {
      this.touchControls.setEnabled(false);
      return;
    }

    this.touchControls.setEnabled(true);
    if (this.touchControls.consumePauseRequest()) {
      this.state = 'paused';
      this.touchControls.setEnabled(false);
      return;
    }

    this.arena.update(dt);
    this.elapsedSeconds += dt;

    let moveX = 0;
    let moveY = 0;

    if (this.keys.has('w') || this.keys.has('arrowup')) moveY -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveY += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;

    if (moveX === 0 && moveY === 0) {
      const touchMove = this.touchControls.getMoveVector();
      moveX = touchMove.x;
      moveY = touchMove.y;
    }

    if (this.touchControls.isAttackHeld()) {
      this.abilities.triggerHotkey(
        '1',
        this.player,
        this.enemies,
        this.arena,
        this.effects,
        this.sounds,
        this.onEnemyKilled
      );
    }

    this.player.update(dt, moveX, moveY, this.arena);

    this.abilities.update(
      dt,
      this.player,
      this.enemies,
      this.arena,
      this.effects,
      this.sounds,
      this.onEnemyKilled
    );
    this.effects.update(dt);

    if (!this.isSandbox) {
      const spawnedBoss = this.spawner.update(
        dt,
        this.elapsedSeconds,
        this.enemies,
        this.camera,
        this.arena
      );
      if (spawnedBoss) {
        this.activeBoss = spawnedBoss;
        this.bossBannerTimer = 5.5;
        this.sounds.playBossAlert();
        this.sounds.setMusicTrack('boss');
      }
    }

    if (this.bossBannerTimer > 0) {
      this.bossBannerTimer = Math.max(0, this.bossBannerTimer - dt);
    }

    for (const enemy of this.enemies) {
      let targetX = this.player.x;
      let targetY = this.player.y;

      // Estolão atrai inimigos próximos
      for (const stolon of this.abilities.stolons) {
        if (Math.hypot(enemy.x - stolon.x, enemy.y - stolon.y) <= stolon.lureRadius) {
          targetX = stolon.x;
          targetY = stolon.y;
          break;
        }
      }

      const stingDamage = enemy.update(dt, targetX, targetY, this.player.headingAngle, this.arena);
      if (stingDamage > 0 && !this.player.isInvulnerable) {
        this.player.takeDamage(stingDamage);
        this.sounds.playPlayerHit();
        if (this.player.hp <= 0) {
          if (this.isSandbox) {
            this.player.heal(this.player.maxHp);
            this.pushPickupToast('HP Restaurado (Sandbox)', '#48bb78');
          } else {
            this.sounds.playGameOver();
            this.state = 'gameover';
            this.keys.clear();
          }
        }
      }
    }

    resolveEnemySeparation(this.enemies, this.arena);

    // Atualiza popups de coleta
    for (let i = this.pickupToasts.length - 1; i >= 0; i--) {
      this.pickupToasts[i].timer -= dt;
      if (this.pickupToasts[i].timer <= 0) {
        this.pickupToasts.splice(i, 1);
      }
    }

    // Atualiza e coleta drops
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      if (drop.update(dt, this.player)) {
        this.drops.splice(i, 1);
        if (drop.kind === 'xp') {
          this.sounds.playPickupXp();
          this.pushPickupToast(`+${drop.value} XP (Plâncton)`, '#f6e05e');
          const leveledUp = this.player.gainXp(drop.value);
          if (leveledUp && !this.levelUpChoices) {
            const choices = this.abilities.getUpgradeChoices(3);
            if (choices.length > 0) {
              this.sounds.playLevelUp();
              this.levelUpChoices = choices;
            }
          }
        } else {
          this.sounds.playPickupHeal();
          this.pushPickupToast(`+${drop.value} HP (Esponja)`, '#48bb78');
          this.player.heal(drop.value);
        }
      }
    }

    const hitEnemy = resolvePlayerEnemyCollisions(this.enemies, this.player, this.arena);
    if (hitEnemy && !this.player.isInvulnerable) {
      this.player.takeDamage(hitEnemy.damage);
      this.sounds.playPlayerHit();
      if (this.player.hp <= 0) {
        if (this.isSandbox) {
          this.player.heal(this.player.maxHp);
          this.pushPickupToast('HP Restaurado (Sandbox)', '#48bb78');
        } else {
          this.sounds.playGameOver();
          this.state = 'gameover';
          this.keys.clear();
        }
      }
    }

    this.camera.follow(this.player.x, this.player.y, this.arena.width, this.arena.height, dt);
  }

  private pushPickupToast(text: string, color: string): void {
    this.pickupToasts.unshift({ text, color, timer: 1.6, duration: 1.6 });
    if (this.pickupToasts.length > 3) {
      this.pickupToasts.length = 3;
    }
  }

  private render(): void {
    const { ctx, camera } = this;

    // Limpa fundo fora da arena
    ctx.fillStyle = '#071521';
    ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);

    // Mundo relativo à câmera
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    this.arena.render(ctx, camera, this.assets);

    if (this.state === 'menu' || this.state === 'instructions') {
      ctx.restore();
      this.overlayButtons = [];
      if (this.state === 'menu') {
        this.renderMenuOverlay(ctx, camera.viewWidth, camera.viewHeight);
      } else {
        this.renderInstructionsOverlay(ctx, camera.viewWidth, camera.viewHeight);
      }
      this.updateCursorPointer();
      return;
    }

    for (const drop of this.drops) {
      drop.render(ctx);
    }
    for (const enemy of this.enemies) {
      enemy.render(ctx, this.assets);
    }
    this.player.render(ctx);
    this.abilities.render(ctx);
    this.effects.render(ctx);

    ctx.restore();

    this.overlayButtons = [];

    this.renderHud(ctx, camera.viewWidth, camera.viewHeight);

    if (this.levelUpChoices && this.state === 'playing') {
      this.renderLevelUpModal(ctx, camera.viewWidth, camera.viewHeight, this.levelUpChoices);
    } else if (this.state === 'paused') {
      this.renderPauseOverlay(ctx, camera.viewWidth, camera.viewHeight);
    } else if (this.state === 'gameover') {
      this.renderEndOverlay(ctx, camera.viewWidth, camera.viewHeight, false);
    } else if (this.state === 'victory') {
      this.renderEndOverlay(ctx, camera.viewWidth, camera.viewHeight, true);
    }

    this.updateCursorPointer();
  }

  private updateCursorPointer(): void {
    const hoveringCards =
      Boolean(this.levelUpChoices) &&
      this.levelUpCardBounds.some((b) => this.isMouseOver(b));
    const hoveringButtons =
      this.state !== 'playing' &&
      this.overlayButtons.some((b) => this.isMouseOver(b));

    this.canvas.classList.toggle('pixel-pointer', hoveringCards || hoveringButtons);
  }

  private renderHud(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    const isNarrow = viewW < 640;
    const hudW = isNarrow ? Math.min(360, viewW - 84) : 460;
    const hudH = isNarrow ? 124 : 146;
    const barW = hudW - 26;

    // Painel de status (canto superior esquerdo)
    ctx.fillStyle = 'rgba(7, 21, 33, 0.84)';
    ctx.fillRect(14, 14, hudW, hudH);
    ctx.fillStyle = '#e6f6ff';
    ctx.font = `bold ${isNarrow ? 13 : 17}px ${PIXEL_FONT}`;
    const soundTag = this.sounds.isMuted ? 'MUDO' : 'SOM';
    ctx.fillText(
      this.isSandbox
        ? `Syllinho [SANDBOX] • ${soundTag}`
        : `Polychaeta • ${soundTag}(M)`,
      26,
      isNarrow ? 34 : 38
    );
    ctx.font = `${isNarrow ? 11 : 14}px ${PIXEL_FONT}`;
    ctx.fillText(
      this.isSandbox
        ? `Inimigos: ${this.enemies.length} | Abates: ${this.kills}`
        : `Tempo: ${this.formatTime(this.elapsedSeconds)} / 03:00 | Abates: ${this.kills}`,
      26,
      isNarrow ? 53 : 62
    );
    ctx.fillText(
      `Nv.${this.player.level} | HP: ${this.player.hp}/${this.player.maxHp} | FPS: ${this.fps}`,
      26,
      isNarrow ? 71 : 84
    );

    // Barra de HP (verde)
    const hpRatio = this.player.hp / this.player.maxHp;
    ctx.fillStyle = '#1d3549';
    ctx.fillRect(26, isNarrow ? 82 : 98, barW, isNarrow ? 13 : 15);
    ctx.fillStyle = '#48bb78';
    ctx.fillRect(26, isNarrow ? 82 : 98, barW * hpRatio, isNarrow ? 13 : 15);

    // Barra de XP (amarela)
    const xpRatio = Math.min(1, this.player.xp / this.player.xpToNextLevel);
    ctx.fillStyle = '#1d3549';
    ctx.fillRect(26, isNarrow ? 102 : 122, barW, isNarrow ? 11 : 13);
    ctx.fillStyle = '#f6e05e';
    ctx.fillRect(26, isNarrow ? 102 : 122, barW * xpRatio, isNarrow ? 11 : 13);

    // Barra de vida do Boss (topo central)
    let toastStartY = isNarrow ? hudH + 22 : 20;
    if (this.activeBoss && this.activeBoss.hp > 0) {
      const bossBarW = Math.min(480, viewW - 48);
      const barX = (viewW - bossBarW) / 2;
      const barY = isNarrow ? hudH + 24 : 18;
      const bossRatio = Math.max(0, this.activeBoss.hp / this.activeBoss.maxHp);

      ctx.fillStyle = 'rgba(7, 21, 33, 0.85)';
      ctx.fillRect(barX - 10, barY - 6, bossBarW + 20, 46);
      ctx.fillStyle = '#f6e05e';
      ctx.font = `bold ${isNarrow ? 12 : 14}px ${PIXEL_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(
        `CHEFE: BLÊNIO (${Math.ceil(this.activeBoss.hp)} / ${this.activeBoss.maxHp})`,
        viewW / 2,
        barY + 12
      );
      ctx.textAlign = 'left';

      ctx.fillStyle = '#2d1a22';
      ctx.fillRect(barX, barY + 20, bossBarW, 14);
      ctx.fillStyle = '#e53e3e';
      ctx.fillRect(barX, barY + 20, bossBarW * bossRatio, 14);
      ctx.strokeStyle = '#f6e05e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(barX, barY + 20, bossBarW, 14);

      toastStartY = barY + 56;
    }

    // Popups de coleta no topo central
    this.renderPickupToasts(ctx, viewW, toastStartY);

    // Pop-up de aviso quando o Chefe nasce
    if (this.bossBannerTimer > 0) {
      this.renderBossSpawnBanner(ctx, viewW, viewH);
    }

    const skill1 = this.abilities.actives[0];
    const skill1Ratio =
      skill1 && skill1.cooldownRemaining > 0
        ? skill1.cooldownRemaining / (skill1.baseCooldown * this.player.cooldownMultiplier)
        : 0;
    this.touchControls.render(ctx, skill1Ratio);

    this.renderHotbar(ctx, viewW, viewH);
  }

  private renderBossSpawnBanner(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    const boxW = Math.min(760, viewW - 48);
    const boxH = 148;
    const boxX = (viewW - boxW) / 2;
    const boxY = Math.max(90, viewH * 0.18);
    const alpha = Math.min(1, this.bossBannerTimer * 1.5);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(26, 10, 16, 0.92)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#f6e05e';
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff7b72';
    ctx.font = `bold 26px ${PIXEL_FONT}`;
    ctx.fillText('ATENÇÃO: O CHEFE BLÊNIO SURGIU!', viewW / 2, boxY + 42);

    ctx.fillStyle = '#f6e05e';
    ctx.font = `bold 17px ${PIXEL_FONT}`;
    ctx.fillText('Para vencer o nível, é preciso derrotar o chefe!', viewW / 2, boxY + 84);

    ctx.fillStyle = '#e6f6ff';
    ctx.font = `15px ${PIXEL_FONT}`;
    ctx.fillText('Os inimigos não vão parar de nascer!', viewW / 2, boxY + 118);
    ctx.restore();
  }

  private renderPickupToasts(ctx: CanvasRenderingContext2D, viewW: number, startY: number): void {
    ctx.font = `bold 15px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';

    this.pickupToasts.forEach((toast, idx) => {
      const alpha = Math.min(1, (toast.timer / toast.duration) * 1.4);
      const y = startY + idx * 32;
      const textW = ctx.measureText(toast.text).width;
      const boxW = textW + 26;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(7, 21, 33, 0.85)';
      ctx.fillRect(viewW / 2 - boxW / 2, y, boxW, 26);
      ctx.strokeStyle = toast.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(viewW / 2 - boxW / 2, y, boxW, 26);
      ctx.fillStyle = toast.color;
      ctx.fillText(toast.text, viewW / 2, y + 18);
      ctx.restore();
    });

    ctx.textAlign = 'left';
  }

  private renderMenuOverlay(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.fillStyle = 'rgba(5, 16, 26, 0.86)';
    ctx.fillRect(0, 0, viewW, viewH);

    const isNarrow = viewW < 640;
    let titleSize = Math.min(60, Math.max(20, Math.floor(viewW * 0.05)));
    ctx.font = `bold ${titleSize}px ${PIXEL_FONT}`;
    while (titleSize > 16 && ctx.measureText('POLYCHAETA-SURVIVORS').width > viewW - 32) {
      titleSize -= 2;
      ctx.font = `bold ${titleSize}px ${PIXEL_FONT}`;
    }

    const subtitleSize = isNarrow ? 15 : Math.min(24, Math.max(16, Math.floor(viewW * 0.019)));
    const centerY = viewH / 2;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64ffda';
    ctx.font = `bold ${titleSize}px ${PIXEL_FONT}`;
    ctx.fillText('POLYCHAETA-SURVIVORS', viewW / 2, centerY - (isNarrow ? 135 : 130));

    ctx.fillStyle = '#ff9e8a';
    ctx.font = `bold ${subtitleSize}px ${PIXEL_FONT}`;
    this.drawCenteredWrappedText(
      ctx,
      'Ajude o Syllinho a sobreviver no recife de esponjas',
      viewW / 2,
      centerY - (isNarrow ? 92 : 70),
      viewW - 40,
      isNarrow ? 22 : 30
    );
    ctx.textAlign = 'left';

    const menuBtnW = Math.min(360, viewW - 40);
    const menuBtnX = viewW / 2 - menuBtnW / 2;
    const btnStartY = centerY - (isNarrow ? 26 : 12);
    const btnH = isNarrow ? 52 : 60;
    const btnGap = isNarrow ? 10 : 14;

    const showSandbox = !this.touchControls.isTouchDevice;

    this.drawActionButton(ctx, menuBtnX, btnStartY, menuBtnW, btnH, 'INICIAR PARTIDA', '#38b2ac', () => {
      this.state = 'instructions';
    });

    if (showSandbox) {
      this.drawActionButton(
        ctx,
        menuBtnX,
        btnStartY + btnH + btnGap,
        menuBtnW,
        btnH,
        'MODO SANDBOX (TESTES)',
        '#f6e05e',
        () => {
          this.startNewRun(true);
        }
      );
    }

    const glossaryY = showSandbox
      ? btnStartY + (btnH + btnGap) * 2
      : btnStartY + btnH + btnGap;

    this.drawActionButton(
      ctx,
      menuBtnX,
      glossaryY,
      menuBtnW,
      btnH,
      'GLOSSÁRIO BIOLÓGICO',
      '#90cdf4',
      () => {
        this.glossaryModal.show();
      }
    );

    // Créditos e link clicável do repositório
    const repoLabel = isNarrow
      ? 'MWillian • GitHub: Polychaeta-Survivors'
      : 'Feito por MWillian • GitHub: Polychaeta-Survivors';
    let linkFontSize = isNarrow ? 11 : 16;
    ctx.font = `${linkFontSize}px ${PIXEL_FONT}`;
    while (linkFontSize > 9 && ctx.measureText(repoLabel).width > viewW - 44) {
      linkFontSize -= 1;
      ctx.font = `${linkFontSize}px ${PIXEL_FONT}`;
    }

    const linkW = Math.min(viewW - 24, ctx.measureText(repoLabel).width + 28);
    const linkX = viewW / 2 - linkW / 2;
    const linkY = viewH - (isNarrow ? 50 : 60);

    const linkBounds = { x: linkX, y: linkY, w: linkW, h: 38 };
    const linkHovered = this.isMouseOver(linkBounds);
    this.overlayButtons.push({
      ...linkBounds,
      action: () => {
        window.open(REPO_URL, '_blank', 'noopener,noreferrer');
      },
    });

    ctx.fillStyle = linkHovered ? 'rgba(25, 73, 100, 0.92)' : 'rgba(15, 45, 61, 0.78)';
    ctx.fillRect(linkX, linkY, linkW, 38);
    ctx.strokeStyle = linkHovered ? '#64ffda' : '#4a6b82';
    ctx.lineWidth = linkHovered ? 2 : 1.5;
    ctx.strokeRect(linkX, linkY, linkW, 38);
    ctx.fillStyle = '#64ffda';
    ctx.textAlign = 'center';
    ctx.fillText(repoLabel, viewW / 2, linkY + 24);
    ctx.textAlign = 'left';

    this.drawSpeakerButton(ctx, viewW - (isNarrow ? 58 : 68), 14);
  }

  private drawCenteredWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    centerX: number,
    y: number,
    maxWidth: number,
    lineHeight: number
  ): void {
    const words = text.split(' ');
    let line = '';
    let currentY = y;

    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth) {
        ctx.fillText(line, centerX, currentY);
        line = word;
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, centerX, currentY);
    }
  }

  private renderInstructionsOverlay(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.fillStyle = 'rgba(5, 16, 26, 0.88)';
    ctx.fillRect(0, 0, viewW, viewH);

    const isNarrow = viewW < 640;
    const boxW = Math.min(720, viewW - 28);
    const boxH = Math.min(viewH - 36, isNarrow ? 450 : 400);
    const boxX = (viewW - boxW) / 2;
    const boxY = (viewH - boxH) / 2;
    const pad = isNarrow ? 18 : 32;

    ctx.fillStyle = '#0d2638';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#64ffda';
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64ffda';
    ctx.font = `bold ${isNarrow ? 20 : 28}px ${PIXEL_FONT}`;
    ctx.fillText('INSTRUÇÕES DA PARTIDA', viewW / 2, boxY + (isNarrow ? 38 : 48));

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e6f6ff';
    ctx.font = `${isNarrow ? 12 : 15}px ${PIXEL_FONT}`;
    const lineHeight = isNarrow ? 18 : 22;
    const lines = [
      '• Mover: WASD / Setas (ou Joystick no celular)',
      '• Ataque 1: Faringe Eversível (Tecla 1 ou botão ATK)',
      '• Skills 2 a 4: Automáticas (desbloqueie no Level Up)',
      '• Evoluções: Toque ou clique em um card ao subir de nível',
      '• Pausar: ESC, P ou botão || no canto superior direito',
    ];

    let currentY = boxY + (isNarrow ? 74 : 96);
    for (const line of lines) {
      currentY = this.drawWrappedText(ctx, line, boxX + pad, currentY, boxW - pad * 2, lineHeight);
      currentY += isNarrow ? 6 : 8;
    }

    const gap = isNarrow ? 12 : 24;
    const btnW = Math.min(190, Math.floor((boxW - pad * 2 - gap) / 2));
    const btnH = isNarrow ? 48 : 54;
    const startBtnX = viewW / 2 - btnW - gap / 2;
    const btnY = boxY + boxH - btnH - 20;

    this.drawActionButton(ctx, startBtnX, btnY, btnW, btnH, 'VOLTAR', '#4a6b82', () => {
      this.state = 'menu';
    });

    this.drawActionButton(ctx, startBtnX + btnW + gap, btnY, btnW, btnH, 'OK', '#38b2ac', () => {
      this.startNewRun(false);
    });
  }

  private renderPauseOverlay(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.fillStyle = 'rgba(5, 16, 26, 0.78)';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f6e05e';
    ctx.font = `bold 38px ${PIXEL_FONT}`;
    ctx.fillText('JOGO PAUSADO', viewW / 2, viewH / 2 - 120);
    ctx.textAlign = 'left';

    this.drawActionButton(ctx, viewW / 2 - 140, viewH / 2 - 60, 280, 54, 'CONTINUAR', '#38b2ac', () => {
      this.state = 'playing';
    });

    this.drawActionButton(ctx, viewW / 2 - 140, viewH / 2 + 12, 280, 54, 'REINICIAR', '#e53e3e', () => {
      this.startNewRun(this.isSandbox);
    });

    this.drawActionButton(ctx, viewW / 2 - 140, viewH / 2 + 84, 280, 54, 'MENU INICIAL', '#64ffda', () => {
      this.returnToMenu();
    });

    this.drawSpeakerButton(ctx, viewW - 68, 18);
  }

  private drawSpeakerButton(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const size = 48;
    const bounds = { x, y, w: size, h: size };
    const hovered = this.isMouseOver(bounds);
    const muted = this.sounds.isMuted;

    this.overlayButtons.push({
      ...bounds,
      action: () => {
        this.sounds.toggleMute();
      },
    });

    ctx.fillStyle = hovered ? '#194964' : '#0f2d3d';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = muted ? '#ff7b72' : '#64ffda';
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.strokeRect(x, y, size, size);

    // Ícone pixelado da caixa de som
    ctx.fillStyle = muted ? '#ff7b72' : '#e6f6ff';
    ctx.fillRect(x + 11, y + 19, 7, 10);
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 19);
    ctx.lineTo(x + 26, y + 12);
    ctx.lineTo(x + 26, y + 36);
    ctx.lineTo(x + 18, y + 29);
    ctx.closePath();
    ctx.fill();

    if (muted) {
      // X vermelho de silenciado
      ctx.strokeStyle = '#ff7b72';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 30, y + 17);
      ctx.lineTo(x + 39, y + 31);
      ctx.moveTo(x + 39, y + 17);
      ctx.lineTo(x + 30, y + 31);
      ctx.stroke();
    } else {
      // Ondas sonoras
      ctx.strokeStyle = '#64ffda';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x + 26, y + 24, 7, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 26, y + 24, 12, -0.7, 0.7);
      ctx.stroke();
    }
  }

  private returnToMenu(): void {
    this.isSandbox = false;
    this.sandboxPanel.hide();
    this.enemies = [];
    this.drops = [];
    this.activeBoss = null;
    this.abilities.reset();
    this.effects.reset();
    this.pickupToasts = [];
    this.levelUpChoices = null;
    this.levelUpCardBounds = [];
    this.bossBannerTimer = 0;
    this.keys.clear();
    this.state = 'menu';
    this.sounds.setMusicTrack('menu');
    this.camera.snapTo(this.arena.width / 2, this.arena.height / 2, this.arena.width, this.arena.height);
  }

  private renderEndOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    victory: boolean
  ): void {
    ctx.fillStyle = 'rgba(5, 16, 26, 0.84)';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.textAlign = 'center';
    ctx.fillStyle = victory ? '#64ffda' : '#ff7b72';
    ctx.font = `bold 40px ${PIXEL_FONT}`;
    ctx.fillText(victory ? 'VITÓRIA NO RECIFE!' : 'VOCÊ FOI DEVORADO!', viewW / 2, viewH / 2 - 80);

    ctx.fillStyle = '#e6f6ff';
    ctx.font = `17px ${PIXEL_FONT}`;
    ctx.fillText(
      `Tempo: ${this.formatTime(this.elapsedSeconds)}  |  Nível: ${this.player.level}  |  Abates: ${this.kills}`,
      viewW / 2,
      viewH / 2 - 30
    );
    ctx.textAlign = 'left';

    this.drawActionButton(
      ctx,
      viewW / 2 - 155,
      viewH / 2 + 20,
      310,
      58,
      'JOGAR NOVAMENTE (R)',
      victory ? '#38b2ac' : '#e53e3e',
      () => this.startNewRun()
    );
  }

  private drawActionButton(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    color: string,
    action: () => void
  ): void {
    const bounds = { x, y, w, h };
    const hovered = this.isMouseOver(bounds);
    this.overlayButtons.push({ ...bounds, action });

    ctx.fillStyle = hovered ? '#194964' : '#0f2d3d';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = hovered ? 3.5 : 2.5;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 17px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 6);
    ctx.textAlign = 'left';
  }

  private renderHotbar(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    const isNarrow = viewW < 720;
    const gap = isNarrow ? 6 : 12;
    const slotW = isNarrow
      ? Math.floor((viewW - 20 - gap * 3) / 4)
      : Math.min(220, Math.floor((viewW - 80) / 4));
    const slotH = isNarrow ? 54 : 74;
    const totalW = slotW * 4 + gap * 3;
    const startX = (viewW - totalW) / 2;
    const startY = viewH - slotH - (isNarrow ? 10 : 16);

    const shortNames: Record<string, string> = {
      pharynx: 'Far.',
      chaetae: 'Cerd.',
      stolon: 'Est.',
      bioluminescence: 'Biol.',
    };

    this.abilities.actives.forEach((skill, idx) => {
      const x = startX + idx * (slotW + gap);
      const y = startY;
      const unlocked = skill.level > 0;

      ctx.fillStyle = unlocked ? 'rgba(13, 42, 62, 0.92)' : 'rgba(13, 25, 36, 0.78)';
      ctx.fillRect(x, y, slotW, slotH);
      ctx.strokeStyle = unlocked
        ? skill.cooldownRemaining > 0
          ? '#4a6b82'
          : '#64ffda'
        : '#2b3e4f';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, slotW, slotH);

      ctx.fillStyle = unlocked ? '#e6f6ff' : '#6c8499';
      if (isNarrow) {
        ctx.textAlign = 'center';
        ctx.font = `bold 9px ${PIXEL_FONT}`;
        const tag = skill.autoCast ? 'A' : skill.hotkey;
        const statusText = unlocked ? `Nv${skill.level}` : '--';
        ctx.fillText(`[${tag}] ${statusText}`, x + slotW / 2, y + 19, slotW - 8);
        ctx.font = `9px ${PIXEL_FONT}`;
        ctx.fillText(shortNames[skill.id] ?? skill.name.slice(0, 5), x + slotW / 2, y + 38, slotW - 8);
        ctx.textAlign = 'left';
      } else {
        ctx.font = `bold 13px ${PIXEL_FONT}`;
        const tag = skill.autoCast ? 'AUTO' : skill.hotkey;
        ctx.fillText(`[${tag}] ${unlocked ? `Nv.${skill.level}` : 'Bloq.'}`, x + 10, y + 22);

        ctx.font = `12px ${PIXEL_FONT}`;
        ctx.fillText(skill.name, x + 10, y + 46);
      }

      if (unlocked && skill.cooldownRemaining > 0) {
        const ratio = Math.min(1, skill.cooldownRemaining / (skill.baseCooldown * this.player.cooldownMultiplier));
        ctx.fillStyle = 'rgba(7, 21, 33, 0.65)';
        ctx.fillRect(x, y + slotH * (1 - ratio), slotW, slotH * ratio);
        ctx.fillStyle = '#ffd166';
        ctx.font = `bold ${isNarrow ? 11 : 15}px ${PIXEL_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${skill.cooldownRemaining.toFixed(1)}s`, x + slotW / 2, y + slotH - (isNarrow ? 6 : 10));
        ctx.textAlign = 'left';
      }
    });
  }

  private renderLevelUpModal(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    choices: UpgradeOption[]
  ): void {
    ctx.fillStyle = 'rgba(5, 16, 26, 0.86)';
    ctx.fillRect(0, 0, viewW, viewH);

    const isVertical = viewW < 760;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64ffda';
    if (isVertical) {
      ctx.font = `bold 19px ${PIXEL_FONT}`;
      ctx.fillText(`NÍVEL ${this.player.level}!`, viewW / 2, 30, viewW - 24);
      ctx.font = `bold 14px ${PIXEL_FONT}`;
      ctx.fillText('ESCOLHA UMA EVOLUÇÃO', viewW / 2, 50, viewW - 24);
    } else {
      ctx.font = `bold 36px ${PIXEL_FONT}`;
      ctx.fillText(`NÍVEL ${this.player.level}! ESCOLHA UMA EVOLUÇÃO`, viewW / 2, viewH / 2 - 195, viewW - 40);
    }

    ctx.fillStyle = '#b8d8e8';
    const subSize = isVertical ? 10 : 17;
    ctx.font = `${subSize}px ${PIXEL_FONT}`;
    this.drawCenteredWrappedText(
      ctx,
      'Toque ou clique em uma opção para evoluir',
      viewW / 2,
      isVertical ? 70 : viewH / 2 - 156,
      viewW - 28,
      isVertical ? 14 : 22
    );
    ctx.textAlign = 'left';

    const gap = isVertical ? 10 : 22;
    const cardW = isVertical
      ? Math.min(440, viewW - 24)
      : Math.min(390, Math.floor((viewW - 96 - gap * (choices.length - 1)) / choices.length));
    const startY = isVertical ? 96 : viewH / 2 - 120;
    const cardH = isVertical
      ? Math.max(118, Math.floor((viewH - startY - 16 - gap * (choices.length - 1)) / choices.length))
      : 275;
    const totalW = isVertical ? cardW : choices.length * cardW + (choices.length - 1) * gap;
    const startX = (viewW - totalW) / 2;

    this.levelUpCardBounds = [];

    const cardThemes = {
      unlock: { bg: '#262413', border: '#f6e05e', badge: '#f6e05e' },
      evolution: { bg: '#2b1922', border: '#ff7b72', badge: '#ff9e8a' },
      passive: { bg: '#0f2d3d', border: '#64ffda', badge: '#64ffda' },
    } as const;

    choices.forEach((choice, idx) => {
      const x = isVertical ? startX : startX + idx * (cardW + gap);
      const y = isVertical ? startY + idx * (cardH + gap) : startY;
      const bounds = { x, y, w: cardW, h: cardH };
      this.levelUpCardBounds.push(bounds);
      const hovered = this.isMouseOver(bounds);

      const theme = cardThemes[choice.category];
      ctx.fillStyle = theme.bg;
      ctx.fillRect(x, y, cardW, cardH);
      if (hovered) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(x, y, cardW, cardH);
      }
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = hovered ? 4.5 : 2.5;
      ctx.strokeRect(x, y, cardW, cardH);

      const padX = isVertical ? 12 : 20;
      ctx.fillStyle = theme.badge;
      ctx.font = `bold ${isVertical ? 10 : 14}px ${PIXEL_FONT}`;
      ctx.fillText(choice.subtitle, x + padX, y + (isVertical ? 20 : 34));

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${isVertical ? 13 : 20}px ${PIXEL_FONT}`;
      const afterTitleY = this.drawWrappedText(
        ctx,
        choice.title,
        x + padX,
        y + (isVertical ? 40 : 72),
        cardW - padX * 2,
        isVertical ? 16 : 26
      );

      ctx.fillStyle = '#cbe4f2';
      ctx.font = `${isVertical ? 11 : 16}px ${PIXEL_FONT}`;
      this.drawWrappedText(
        ctx,
        choice.description,
        x + padX,
        afterTitleY + (isVertical ? 4 : 14),
        cardW - padX * 2,
        isVertical ? 14 : 24
      );
    });
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number
  ): number {
    const words = text.split(' ');
    let line = '';
    let currentY = y;

    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth) {
        ctx.fillText(line, x, currentY);
        line = word;
        currentY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, x, currentY);
      currentY += lineHeight;
    }
    return currentY;
  }

  private formatTime(totalSeconds: number): string {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}
