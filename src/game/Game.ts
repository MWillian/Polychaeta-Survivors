import { Arena } from './Arena';
import { Camera2D } from './Camera2D';
import { PolychaetePlayer } from './PolychaetePlayer';

/**
 * Núcleo do jogo: gerencia o Canvas responsivo, loop requestAnimationFrame e estado principal.
 */
export class Game {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly arena: Arena;
  private readonly camera: Camera2D;
  private readonly player: PolychaetePlayer;

  private rafId = 0;
  private lastTime = 0;
  private fps = 0;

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
    this.keys.add(event.key.toLowerCase());
  };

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
    let moveX = 0;
    let moveY = 0;

    if (this.keys.has('w') || this.keys.has('arrowup')) moveY -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveY += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;

    this.player.update(dt, moveX, moveY, this.arena);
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
    this.player.render(ctx);

    ctx.restore();

    // HUD mínima de verificação (Etapa 1)
    ctx.fillStyle = 'rgba(7, 21, 33, 0.78)';
    ctx.fillRect(12, 12, 290, 86);
    ctx.fillStyle = '#e6f6ff';
    ctx.font = '13px monospace';
    ctx.fillText(`Polychaeta-Survivors — Etapa 1`, 22, 32);
    ctx.fillText(`FPS: ${this.fps} | WASD / Setas para mover`, 22, 50);
    ctx.fillText(
      `HP: ${this.player.hp}/${this.player.maxHp} | Segmentos: ${this.player.getSegmentCount()}`,
      22,
      68
    );
    ctx.fillText(
      `Pos: (${Math.round(this.player.x)}, ${Math.round(this.player.y)})`,
      22,
      86
    );
  }
}
