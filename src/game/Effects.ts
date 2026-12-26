interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  timer: number;
  duration: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  timer: number;
  duration: number;
}

/**
 * Gerencia feedback visual ("juice"): números de dano flutuantes e partículas de impacto/morte.
 */
export class EffectsManager {
  private texts: FloatingText[] = [];
  private particles: Particle[] = [];

  public reset(): void {
    this.texts = [];
    this.particles = [];
  }

  public spawnDamageNumber(x: number, y: number, amount: number, color = '#fff5f5'): void {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 10,
      vy: -38,
      text: `${Math.round(amount)}`,
      color,
      timer: 0.55,
      duration: 0.55,
    });
  }

  public spawnBurst(x: number, y: number, color: string, count = 8): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 50 + Math.random() * 90;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.2 + Math.random() * 2.5,
        color,
        timer: 0.35 + Math.random() * 0.15,
        duration: 0.5,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * dt;
      t.timer -= dt;
      if (t.timer <= 0) {
        this.texts.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.timer -= dt;
      if (p.timer <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.timer / p.duration);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 20px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      const alpha = Math.max(0, t.timer / t.duration);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#071521';
      ctx.fillText(t.text, t.x + 1.5, t.y + 1.5);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}
