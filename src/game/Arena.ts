import type { Camera2D } from './Camera2D';

/**
 * Representa a arena 2D limitada (Recife de Esponjas e Areia) com grade de referência e bordas visíveis.
 */
export class Arena {
  public readonly width: number;
  public readonly height: number;
  private readonly tileSize = 96;

  constructor(width = 2400, height = 1800) {
    this.width = width;
    this.height = height;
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

    ctx.strokeStyle = 'rgba(116, 208, 224, 0.08)';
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
    ctx.fillStyle = 'rgba(167, 232, 235, 0.14)';
    for (let x = startX; x <= endX; x += this.tileSize) {
      for (let y = startY; y <= endY; y += this.tileSize) {
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }

    // Borda física da arena (parede do recife)
    ctx.strokeStyle = '#38b2ac';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, this.width, this.height);
  }
}
