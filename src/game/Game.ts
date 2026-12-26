import { AbilityManager, type UpgradeOption } from './Abilities';
import { Arena } from './Arena';
import { AssetLoader } from './AssetLoader';
import { Camera2D } from './Camera2D';
import { resolveEnemySeparation, resolvePlayerEnemyCollisions } from './Collision';
import { Drop } from './Drop';
import { EffectsManager } from './Effects';
import type { Enemy } from './Enemy';
import { PolychaetePlayer } from './PolychaetePlayer';
import { WaveSpawner } from './WaveSpawner';

interface CardBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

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
  private player: PolychaetePlayer;
  private enemies: Enemy[] = [];
  private drops: Drop[] = [];

  private rafId = 0;
  private lastTime = 0;
  private fps = 0;
  private elapsedSeconds = 0;
  private isGameOver = false;
  private levelUpChoices: UpgradeOption[] | null = null;
  private levelUpCardBounds: CardBounds[] = [];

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
    this.player = new PolychaetePlayer(this.arena.width / 2, this.arena.height / 2, 8);

    this.handleResize();
    this.camera.snapTo(this.player.x, this.player.y, this.arena.width, this.arena.height);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('click', this.handleCanvasClick);
  }

  public start(): void {
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('click', this.handleCanvasClick);
  }

  private readonly handleResize = (): void => {
    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.camera.setViewport(width, height);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();

    if (key === 'r' && this.isGameOver) {
      this.restart();
      return;
    }

    // Durante Level Up, a escolha deve ser feita apenas por clique (evita escolha acidental ao apertar 1)
    if (this.levelUpChoices) {
      return;
    }

    // Hotbar manual estilo Tibia (teclas 1 a 4)
    if (!this.isGameOver && (key === '1' || key === '2' || key === '3' || key === '4')) {
      this.abilities.triggerHotkey(
        key,
        this.player,
        this.enemies,
        this.arena,
        this.effects,
        this.onEnemyKilled
      );
      return;
    }

    this.keys.add(key);
  };

  private readonly handleCanvasClick = (event: MouseEvent): void => {
    if (!this.levelUpChoices) return;

    const rect = this.canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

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
  };

  private selectUpgrade(choice: UpgradeOption): void {
    this.abilities.applyUpgrade(choice, this.player);
    this.levelUpChoices = null;
    this.levelUpCardBounds = [];
  }

  private readonly onEnemyKilled = (enemy: Enemy): void => {
    this.effects.spawnBurst(enemy.x, enemy.y, enemy.particleColor, 9);
    this.drops.push(new Drop('xp', enemy.x, enemy.y, enemy.xpValue));
    if (Math.random() < 0.12) {
      this.drops.push(new Drop('heal', enemy.x + 8, enemy.y + 8, 20));
    }
  };

  private restart(): void {
    this.player = new PolychaetePlayer(this.arena.width / 2, this.arena.height / 2, 8);
    this.enemies = [];
    this.drops = [];
    this.spawner.reset();
    this.abilities.reset();
    this.effects.reset();
    this.elapsedSeconds = 0;
    this.isGameOver = false;
    this.levelUpChoices = null;
    this.levelUpCardBounds = [];
    this.camera.snapTo(this.player.x, this.player.y, this.arena.width, this.arena.height);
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
    if (this.isGameOver || this.levelUpChoices) {
      return;
    }

    this.elapsedSeconds += dt;

    let moveX = 0;
    let moveY = 0;

    if (this.keys.has('w') || this.keys.has('arrowup')) moveY -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveY += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;

    this.player.update(dt, moveX, moveY, this.arena);

    this.abilities.update(dt, this.player, this.enemies, this.arena, this.effects, this.onEnemyKilled);
    this.effects.update(dt);
    this.spawner.update(dt, this.elapsedSeconds, this.enemies, this.camera, this.arena);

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

      enemy.update(dt, targetX, targetY, this.player.headingAngle, this.arena);
    }

    resolveEnemySeparation(this.enemies, this.arena);

    // Atualiza e coleta drops
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      if (drop.update(dt, this.player)) {
        this.drops.splice(i, 1);
        if (drop.kind === 'xp') {
          const leveledUp = this.player.gainXp(drop.value);
          if (leveledUp && !this.levelUpChoices) {
            const choices = this.abilities.getUpgradeChoices(3);
            if (choices.length > 0) {
              this.levelUpChoices = choices;
            }
          }
        } else {
          this.player.heal(drop.value);
        }
      }
    }

    const hitEnemy = resolvePlayerEnemyCollisions(this.enemies, this.player, this.arena);
    if (hitEnemy && !this.player.isInvulnerable) {
      this.player.takeDamage(hitEnemy.damage);
      if (this.player.hp <= 0) {
        this.isGameOver = true;
      }
    }

    this.camera.follow(this.player.x, this.player.y, this.arena.width, this.arena.height, dt);
  }

  private render(): void {
    const { ctx, camera } = this;

    // Limpa fundo fora da arena
    ctx.fillStyle = '#071521';
    ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);

    // Mundo relativo à câmera
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    this.arena.render(ctx, camera);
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

    // HUD mínima de verificação (Etapa 4)
    ctx.fillStyle = 'rgba(7, 21, 33, 0.82)';
    ctx.fillRect(14, 14, 396, 136);
    ctx.fillStyle = '#e6f6ff';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`Polychaeta-Survivors — Etapa 4`, 26, 38);
    ctx.font = '15px monospace';
    ctx.fillText(
      `Tempo: ${this.formatTime(this.elapsedSeconds)} | FPS: ${this.fps} | Inimigos: ${this.enemies.length}`,
      26,
      60
    );
    ctx.fillText(
      `Nível: ${this.player.level} | HP: ${this.player.hp}/${this.player.maxHp} | Seg: ${this.player.getSegmentCount()}`,
      26,
      82
    );

    // Barra de HP (verde)
    const hpRatio = this.player.hp / this.player.maxHp;
    ctx.fillStyle = '#1d3549';
    ctx.fillRect(26, 94, 370, 14);
    ctx.fillStyle = '#48bb78';
    ctx.fillRect(26, 94, 370 * hpRatio, 14);

    // Barra de XP (amarela)
    const xpRatio = Math.min(1, this.player.xp / this.player.xpToNextLevel);
    ctx.fillStyle = '#1d3549';
    ctx.fillRect(26, 116, 370, 12);
    ctx.fillStyle = '#f6e05e';
    ctx.fillRect(26, 116, 370 * xpRatio, 12);

    this.renderHotbar(ctx, camera.viewWidth, camera.viewHeight);

    if (this.levelUpChoices) {
      this.renderLevelUpModal(ctx, camera.viewWidth, camera.viewHeight, this.levelUpChoices);
    }

    if (this.isGameOver) {
      ctx.fillStyle = 'rgba(7, 21, 33, 0.78)';
      ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);
      ctx.fillStyle = '#ff7b72';
      ctx.font = 'bold 40px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('VOCÊ FOI DEVORADO!', camera.viewWidth / 2, camera.viewHeight / 2 - 14);
      ctx.fillStyle = '#e6f6ff';
      ctx.font = '19px monospace';
      ctx.fillText(
        `Sobreviveu por ${this.formatTime(this.elapsedSeconds)} — Pressione R para reiniciar`,
        camera.viewWidth / 2,
        camera.viewHeight / 2 + 26
      );
      ctx.textAlign = 'left';
    }
  }

  private renderHotbar(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    const slotW = 144;
    const slotH = 66;
    const gap = 12;
    const totalW = slotW * 4 + gap * 3;
    const startX = (viewW - totalW) / 2;
    const startY = viewH - slotH - 16;

    this.abilities.actives.forEach((skill, idx) => {
      const x = startX + idx * (slotW + gap);
      const y = startY;
      const unlocked = skill.level > 0;

      ctx.fillStyle = unlocked ? 'rgba(13, 42, 62, 0.9)' : 'rgba(13, 25, 36, 0.75)';
      ctx.fillRect(x, y, slotW, slotH);
      ctx.strokeStyle = unlocked
        ? skill.cooldownRemaining > 0
          ? '#4a6b82'
          : '#64ffda'
        : '#2b3e4f';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, slotW, slotH);

      ctx.fillStyle = unlocked ? '#e6f6ff' : '#6c8499';
      ctx.font = 'bold 14px monospace';
      const tag = skill.autoCast ? 'AUTO' : skill.hotkey;
      ctx.fillText(`[${tag}] ${unlocked ? `Nv.${skill.level}` : 'Bloq.'}`, x + 10, y + 22);

      ctx.font = '13px monospace';
      ctx.fillText(skill.name.slice(0, 15), x + 10, y + 44);

      if (unlocked && skill.cooldownRemaining > 0) {
        const ratio = Math.min(1, skill.cooldownRemaining / (skill.baseCooldown * this.player.cooldownMultiplier));
        ctx.fillStyle = 'rgba(7, 21, 33, 0.65)';
        ctx.fillRect(x, y + slotH * (1 - ratio), slotW, slotH * ratio);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 15px monospace';
        ctx.fillText(`${skill.cooldownRemaining.toFixed(1)}s`, x + 48, y + 58);
      }
    });
  }

  private renderLevelUpModal(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    choices: UpgradeOption[]
  ): void {
    ctx.fillStyle = 'rgba(5, 16, 26, 0.82)';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64ffda';
    ctx.font = 'bold 32px monospace';
    ctx.fillText(`NÍVEL ${this.player.level}! ESCOLHA UMA EVOLUÇÃO`, viewW / 2, viewH / 2 - 155);
    ctx.fillStyle = '#b8d8e8';
    ctx.font = '16px monospace';
    ctx.fillText('Clique em uma das opções abaixo para evoluir', viewW / 2, viewH / 2 - 122);
    ctx.textAlign = 'left';

    const cardW = 310;
    const cardH = 205;
    const gap = 20;
    const totalW = choices.length * cardW + (choices.length - 1) * gap;
    const startX = (viewW - totalW) / 2;
    const startY = viewH / 2 - 95;

    this.levelUpCardBounds = [];

    const cardThemes = {
      unlock: { bg: '#262413', border: '#f6e05e', badge: '#f6e05e' },
      evolution: { bg: '#2b1922', border: '#ff7b72', badge: '#ff9e8a' },
      passive: { bg: '#0f2d3d', border: '#64ffda', badge: '#64ffda' },
    } as const;

    choices.forEach((choice, idx) => {
      const x = startX + idx * (cardW + gap);
      const y = startY;
      this.levelUpCardBounds.push({ x, y, w: cardW, h: cardH });

      const theme = cardThemes[choice.category];
      ctx.fillStyle = theme.bg;
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = theme.badge;
      ctx.font = 'bold 13px monospace';
      ctx.fillText(choice.subtitle, x + 16, y + 28);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px monospace';
      const afterTitleY = this.drawWrappedText(ctx, choice.title, x + 16, y + 58, cardW - 32, 22);

      ctx.fillStyle = '#cbe4f2';
      ctx.font = '14px monospace';
      this.drawWrappedText(ctx, choice.description, x + 16, afterTitleY + 12, cardW - 32, 20);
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
