import type { AssetLoader } from './AssetLoader';
import type { Camera2D } from './Camera2D';

interface ReefProp {
  x: number;
  y: number;
  radius: number;
  kind: 'sponge' | 'coral' | 'rock' | 'seaweed';
  color: string;
  accent: string;
  phase: number;
}

interface AmbientBubble {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
}

interface BorderCoral {
  x: number;
  y: number;
  size: number;
  angle: number;
  spriteKey: 'coral-1' | 'coral-2';
  color: string;
}

/**
 * Representa a arena 2D limitada (Recife de Esponjas e Areia) com elementos decorativos animados e bordas de corais.
 */
export class Arena {
  public readonly width: number;
  public readonly height: number;
  private readonly props: ReefProp[] = [];
  private readonly bubbles: AmbientBubble[] = [];
  private readonly borderCorals: BorderCoral[] = [];
  private animTime = 0;

  constructor(width = 2400, height = 1800) {
    this.width = width;
    this.height = height;
    this.generateReefProps();
  }

  public update(dt: number): void {
    this.animTime += dt;
    for (const b of this.bubbles) {
      b.y -= b.speedY * dt;
      b.x += Math.sin(this.animTime * 1.4 + b.driftPhase) * 10 * dt;
      if (b.y < 10) {
        b.y = this.height - 10;
      }
    }
  }

  private generateReefProps(): void {
    // Geração determinística simples para o Recife de Esponjas e Corais
    let seed = 421337;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const spongeColors = [
      { color: 'rgba(214, 158, 46, 0.22)', accent: 'rgba(246, 224, 94, 0.28)' },
      { color: 'rgba(213, 63, 140, 0.2)', accent: 'rgba(251, 182, 206, 0.26)' },
      { color: 'rgba(128, 90, 213, 0.2)', accent: 'rgba(214, 188, 250, 0.25)' },
    ];

    for (let i = 0; i < 95; i++) {
      const roll = rand();
      const x = 90 + rand() * (this.width - 180);
      const y = 90 + rand() * (this.height - 180);
      const phase = rand() * Math.PI * 2;

      if (roll < 0.34) {
        const palette = spongeColors[Math.floor(rand() * spongeColors.length)];
        this.props.push({
          x,
          y,
          radius: 18 + rand() * 20,
          kind: 'sponge',
          color: palette.color,
          accent: palette.accent,
          phase,
        });
      } else if (roll < 0.64) {
        this.props.push({
          x,
          y,
          radius: 22 + rand() * 20,
          kind: 'seaweed',
          color: 'rgba(56, 178, 172, 0.28)',
          accent: 'rgba(104, 211, 145, 0.32)',
          phase,
        });
      } else if (roll < 0.84) {
        this.props.push({
          x,
          y,
          radius: 16 + rand() * 18,
          kind: 'coral',
          color: 'rgba(245, 101, 101, 0.22)',
          accent: 'rgba(254, 178, 178, 0.26)',
          phase,
        });
      } else {
        this.props.push({
          x,
          y,
          radius: 14 + rand() * 16,
          kind: 'rock',
          color: 'rgba(74, 107, 130, 0.24)',
          accent: 'rgba(144, 205, 244, 0.16)',
          phase,
        });
      }
    }

    for (let i = 0; i < 70; i++) {
      this.bubbles.push({
        x: rand() * this.width,
        y: rand() * this.height,
        radius: 2 + rand() * 4,
        speedY: 14 + rand() * 22,
        driftPhase: rand() * Math.PI * 2,
      });
    }

    const borderColors = ['#c53030', '#b83280', '#b7791f', '#2c7a7b', '#6b46c1'];

    const addBorderCoral = (x: number, y: number): void => {
      this.borderCorals.push({
        x,
        y,
        size: 86 + rand() * 36,
        angle: rand() * Math.PI * 2,
        spriteKey: rand() < 0.5 ? 'coral-1' : 'coral-2',
        color: borderColors[Math.floor(rand() * borderColors.length)],
      });
    };

    // Paredes de corais nas bordas superior e inferior
    for (let x = 0; x <= this.width; x += 62) {
      addBorderCoral(x + (rand() - 0.5) * 18, 6);
      addBorderCoral(x + (rand() - 0.5) * 18, this.height - 6);
    }

    // Paredes de corais nas bordas esquerda e direita
    for (let y = 62; y <= this.height - 62; y += 62) {
      addBorderCoral(6, y + (rand() - 0.5) * 18);
      addBorderCoral(this.width - 6, y + (rand() - 0.5) * 18);
    }
  }

  /**
   * Limita uma coordenada dentro das bordas físicas da arena.
   */
  public clampPosition(x: number, y: number, radius: number): { x: number; y: number } {
    return {
      x: Math.max(radius, Math.min(this.width - radius, x)),
      y: Math.max(radius, Math.min(this.height - radius, y)),
    };
  }

  public render(ctx: CanvasRenderingContext2D, camera: Camera2D, assets?: AssetLoader): void {
    // Fundo do substrato marinho dentro da arena (sem quadriculado)
    ctx.fillStyle = '#0f3044';
    ctx.fillRect(0, 0, this.width, this.height);

    // Esponjas, algas ondulantes, corais e rochas decorativas visíveis na câmera
    for (const prop of this.props) {
      if (
        prop.x + prop.radius * 1.5 < camera.x ||
        prop.x - prop.radius * 1.5 > camera.x + camera.viewWidth ||
        prop.y + prop.radius * 1.5 < camera.y ||
        prop.y - prop.radius * 1.5 > camera.y + camera.viewHeight
      ) {
        continue;
      }

      if (prop.kind === 'sponge') {
        const breathe = 1 + Math.sin(this.animTime * 1.6 + prop.phase) * 0.05;
        ctx.fillStyle = prop.color;
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, prop.radius * breathe, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prop.accent;
        ctx.beginPath();
        ctx.arc(prop.x - prop.radius * 0.25, prop.y - prop.radius * 0.2, prop.radius * 0.3, 0, Math.PI * 2);
        ctx.arc(prop.x + prop.radius * 0.3, prop.y + prop.radius * 0.22, prop.radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'seaweed') {
        const sway1 = Math.sin(this.animTime * 2.2 + prop.phase) * 10;
        const sway2 = Math.cos(this.animTime * 1.8 + prop.phase) * 8;
        ctx.lineCap = 'round';

        ctx.strokeStyle = prop.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(prop.x - 5, prop.y + prop.radius * 0.6);
        ctx.quadraticCurveTo(
          prop.x - 5 + sway1 * 0.6,
          prop.y,
          prop.x - 7 + sway1,
          prop.y - prop.radius * 0.85
        );
        ctx.stroke();

        ctx.strokeStyle = prop.accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(prop.x + 5, prop.y + prop.radius * 0.6);
        ctx.quadraticCurveTo(
          prop.x + 5 + sway2 * 0.6,
          prop.y - 4,
          prop.x + 7 + sway2,
          prop.y - prop.radius * 0.7
        );
        ctx.stroke();
      } else if (prop.kind === 'coral') {
        ctx.strokeStyle = prop.color;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prop.x, prop.y + prop.radius * 0.5);
        ctx.lineTo(prop.x, prop.y - prop.radius * 0.5);
        ctx.moveTo(prop.x, prop.y);
        ctx.lineTo(prop.x - prop.radius * 0.55, prop.y - prop.radius * 0.45);
        ctx.moveTo(prop.x, prop.y - prop.radius * 0.15);
        ctx.lineTo(prop.x + prop.radius * 0.55, prop.y - prop.radius * 0.55);
        ctx.stroke();
      } else {
        ctx.fillStyle = prop.color;
        ctx.beginPath();
        ctx.ellipse(prop.x, prop.y, prop.radius, prop.radius * 0.72, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bolhas e micropartículas marinhas subindo suavemente
    for (const b of this.bubbles) {
      if (
        b.x + b.radius < camera.x ||
        b.x - b.radius > camera.x + camera.viewWidth ||
        b.y + b.radius < camera.y ||
        b.y - b.radius > camera.y + camera.viewHeight
      ) {
        continue;
      }
      ctx.strokeStyle = 'rgba(178, 245, 234, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Borda física da arena (parede de corais realistas)
    ctx.strokeStyle = '#1b3f4f';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, this.width, this.height);

    for (const c of this.borderCorals) {
      const half = c.size * 0.6;
      if (
        c.x + half < camera.x ||
        c.x - half > camera.x + camera.viewWidth ||
        c.y + half < camera.y ||
        c.y - half > camera.y + camera.viewHeight
      ) {
        continue;
      }

      const sprite = assets?.getSprite(c.spriteKey);
      if (sprite) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle);
        ctx.drawImage(sprite, -c.size / 2, -c.size / 2, c.size, c.size);
        ctx.restore();
      } else {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.size * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
