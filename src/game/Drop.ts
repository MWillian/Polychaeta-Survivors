import type { PolychaetePlayer } from './PolychaetePlayer';

export type DropKind = 'xp' | 'heal';

/**
 * Coletável no mapa: Plâncton (XP) ou Fragmento de Esponja (Cura).
 */
export class Drop {
  public readonly kind: DropKind;
  public x: number;
  public y: number;
  public readonly value: number;
  public readonly radius: number;

  private isMagnetized = false;
  private animTime = Math.random() * Math.PI * 2;

  constructor(kind: DropKind, x: number, y: number, value: number) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.value = value;
    this.radius = kind === 'xp' ? 5 : 8;
  }

  /**
   * Atualiza atração magnética e retorna true quando coletado pelo jogador.
   */
  public update(dt: number, player: PolychaetePlayer): boolean {
    this.animTime += dt * 4;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= player.pickupRadius) {
      this.isMagnetized = true;
    }

    if (this.isMagnetized && dist > 0.001) {
      const pullSpeed = 420;
      this.x += (dx / dist) * pullSpeed * dt;
      this.y += (dy / dist) * pullSpeed * dt;
    }

    return dist <= player.headRadius + this.radius;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const bob = Math.sin(this.animTime) * 1.5;
    ctx.save();
    ctx.translate(this.x, this.y + bob);

    if (this.kind === 'xp') {
      ctx.fillStyle = this.value >= 8 ? '#f6e05e' : '#64ffda';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Fragmento de esponja (cura) com cruz (+) visível
      ctx.fillStyle = '#48bb78';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f0fff4';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();
    }

    ctx.restore();
  }
}
