import type { Camera2D } from './Camera2D';

interface ReefProp {
  x: number;
  y: number;
  radius: number;
  kind: 'sponge' | 'coral' | 'rock';
  color: string;
  accent: string;
}

/**
 * Representa a arena 2D limitada (Recife de Esponjas e Areia) com elementos decorativos e bordas visíveis.
 */
export class Arena {
  public readonly width: number;
  public readonly height: number;
  private readonly tileSize = 96;
  private readonly props: ReefProp[] = [];

  constructor(width = 2400, height = 1800) {
    this.width = width;
    this.height = height;
    this.generateReefProps();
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

    for (let i = 0; i < 65; i++) {
      const roll = rand();
      const x = 90 + rand() * (this.width - 180);
      const y = 90 + rand() * (this.height - 180);

      if (roll < 0.45) {
        const palette = spongeColors[Math.floor(rand() * spongeColors.length)];
        this.props.push({
          x,
          y,
          radius: 18 + rand() * 20,
          kind: 'sponge',
          color: palette.color,
          accent: palette.accent,
        });
      } else if (roll < 0.78) {
        this.props.push({
          x,
          y,
          radius: 16 + rand() * 18,
          kind: 'coral',
          color: 'rgba(245, 101, 101, 0.22)',
          accent: 'rgba(254, 178, 178, 0.26)',
        });
      } else {
        this.props.push({
          x,
          y,
          radius: 14 + rand() * 16,
          kind: 'rock',
          color: 'rgba(74, 107, 130, 0.24)',
          accent: 'rgba(144, 205, 244, 0.16)',
        });
      }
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

  public render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    // Fundo do substrato marinho dentro da arena
    ctx.fillStyle = '#0f3044';
    ctx.fillRect(0, 0, this.width, this.height);

    // Grade sutil apenas na área visível da câmera (otimização)
    const startX = Math.max(0, Math.floor(camera.x / this.tileSize) * this.tileSize);
    const endX = Math.min(this.width, Math.ceil((camera.x + camera.viewWidth) / this.tileSize) * this.tileSize);
    const startY = Math.max(0, Math.floor(camera.y / this.tileSize) * this.tileSize);
    const endY = Math.min(this.height, Math.ceil((camera.y + camera.viewHeight) / this.tileSize) * this.tileSize);

    ctx.strokeStyle = 'rgba(116, 208, 224, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += this.tileSize) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += this.tileSize) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();

    // Pontos sutis de areia/sedimento nos cruzamentos
    ctx.fillStyle = 'rgba(167, 232, 235, 0.12)';
    for (let x = startX; x <= endX; x += this.tileSize) {
      for (let y = startY; y <= endY; y += this.tileSize) {
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }

    // Esponjas, corais e rochas decorativas visíveis na câmera
    for (const prop of this.props) {
      if (
        prop.x + prop.radius < camera.x ||
        prop.x - prop.radius > camera.x + camera.viewWidth ||
        prop.y + prop.radius < camera.y ||
        prop.y - prop.radius > camera.y + camera.viewHeight
      ) {
        continue;
      }

      if (prop.kind === 'sponge') {
        ctx.fillStyle = prop.color;
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, prop.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prop.accent;
        ctx.beginPath();
        ctx.arc(prop.x - prop.radius * 0.25, prop.y - prop.radius * 0.2, prop.radius * 0.3, 0, Math.PI * 2);
        ctx.arc(prop.x + prop.radius * 0.3, prop.y + prop.radius * 0.22, prop.radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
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

    // Borda física da arena (parede do recife)
    ctx.strokeStyle = '#38b2ac';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, this.width, this.height);
  }
}
