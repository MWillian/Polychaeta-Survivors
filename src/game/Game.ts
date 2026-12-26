import { Arena } from './Arena';
import { Camera2D } from './Camera2D';
import { findCollidingEnemy, resolveEnemySeparation } from './Collision';
import type { Enemy } from './Enemy';
import { PolychaetePlayer } from './PolychaetePlayer';
import { WaveSpawner } from './WaveSpawner';

/**
 * Núcleo do jogo: gerencia o Canvas responsivo, loop requestAnimationFrame e estado principal.
 */
export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly arena: Arena;
  private readonly camera: Camera2D;
  private readonly spawner: WaveSpawner;
  private player: PolychaetePlayer;
  private enemies: Enemy[] = [];

  private rafId = 0;
  private lastTime = 0;
  private fps = 0;
  private elapsedSeconds = 0;
  private isGameOver = false;

  private readonly keys = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Não foi possível inicializar o contexto 2D do Canvas.');
    }

    this.canvas = canvas;
    this.ctx = context;
    this.arena = new Arena(2400, 1800);
    this.camera = new Camera2D(64);
    this.spawner = new WaveSpawner();
    this.player = new PolychaetePlayer(this.arena.width / 2, this.arena.height / 2, 10);

    this.handleResize();
    this.camera.snapTo(this.player.x, this.player.y, this.arena.width, this.arena.height);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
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
    this.keys.add(key);
  };

  private restart(): void {
    this.player = new PolychaetePlayer(this.arena.width / 2, this.arena.height / 2, 10);
    this.enemies = [];
    this.spawner.reset();
    this.elapsedSeconds = 0;
    this.isGameOver = false;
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
    if (this.isGameOver) {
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

    this.spawner.update(dt, this.elapsedSeconds, this.enemies, this.camera, this.arena);
    for (const enemy of this.enemies) {
      enemy.update(dt, this.player.x, this.player.y, this.player.headingAngle, this.arena);
    }

    resolveEnemySeparation(this.enemies, this.arena);

    if (!this.player.isInvulnerable) {
      const hitEnemy = findCollidingEnemy(this.enemies, this.player);
      if (hitEnemy) {
        this.player.takeDamage(hitEnemy.damage);
        if (this.player.hp <= 0) {
          this.isGameOver = true;
        }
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
    for (const enemy of this.enemies) {
      enemy.render(ctx);
    }
    this.player.render(ctx);

    ctx.restore();

    // HUD mínima de verificação (Etapa 2)
    ctx.fillStyle = 'rgba(7, 21, 33, 0.78)';
    ctx.fillRect(12, 12, 310, 96);
    ctx.fillStyle = '#e6f6ff';
    ctx.font = '13px monospace';
    ctx.fillText(`Polychaeta-Survivors — Etapa 2`, 22, 32);
    ctx.fillText(
      `Tempo: ${this.formatTime(this.elapsedSeconds)} | FPS: ${this.fps} | Inimigos: ${this.enemies.length}`,
      22,
      50
    );
    ctx.fillText(
      `HP: ${this.player.hp}/${this.player.maxHp} | Segmentos: ${this.player.getSegmentCount()}`,
      22,
      68
    );

    // Barra de HP simples
    const hpRatio = this.player.hp / this.player.maxHp;
    ctx.fillStyle = '#1d3549';
    ctx.fillRect(22, 78, 280, 14);
    ctx.fillStyle = hpRatio > 0.35 ? '#38b2ac' : '#e53e3e';
    ctx.fillRect(22, 78, 280 * hpRatio, 14);

    if (this.isGameOver) {
      ctx.fillStyle = 'rgba(7, 21, 33, 0.75)';
      ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);
      ctx.fillStyle = '#ff7b72';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('VOCÊ FOI DEVORADO!', camera.viewWidth / 2, camera.viewHeight / 2 - 12);
      ctx.fillStyle = '#e6f6ff';
      ctx.font = '16px monospace';
      ctx.fillText(
        `Sobreviveu por ${this.formatTime(this.elapsedSeconds)} — Pressione R para reiniciar`,
        camera.viewWidth / 2,
        camera.viewHeight / 2 + 24
      );
      ctx.textAlign = 'left';
    }
  }

  private formatTime(totalSeconds: number): string {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}
