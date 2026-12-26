/**
 * Câmera 2D que segue um alvo mantendo a visualização dentro dos limites da arena.
 */
export class Camera2D {
  public x = 0;
  public y = 0;
  public viewWidth = 0;
  public viewHeight = 0;
  public screenWidth = 0;
  public screenHeight = 0;
  public zoom = 1;

  private readonly padding: number;

  constructor(padding = 64) {
    this.padding = padding;
  }

  public setViewport(width: number, height: number, zoom = 1): void {
    this.screenWidth = width;
    this.screenHeight = height;
    this.zoom = zoom;
    this.viewWidth = width / zoom;
    this.viewHeight = height / zoom;
  }

  /**
   * Centraliza a câmera no alvo, respeitando os limites da arena.
   */
  public follow(
    targetX: number,
    targetY: number,
    arenaWidth: number,
    arenaHeight: number,
    dt: number,
    smoothing = 10
  ): void {
    const desiredX = targetX - this.viewWidth / 2;
    const desiredY = targetY - this.viewHeight / 2;

    const minX = -this.padding;
    const minY = -this.padding;
    const maxX = Math.max(minX, arenaWidth - this.viewWidth + this.padding);
    const maxY = Math.max(minY, arenaHeight - this.viewHeight + this.padding);

    const clampedX = Math.max(minX, Math.min(maxX, desiredX));
    const clampedY = Math.max(minY, Math.min(maxY, desiredY));

    const factor = 1 - Math.exp(-smoothing * dt);
    this.x += (clampedX - this.x) * factor;
    this.y += (clampedY - this.y) * factor;
  }

  /**
   * Posiciona a câmera imediatamente sem suavização.
   */
  public snapTo(
    targetX: number,
    targetY: number,
    arenaWidth: number,
    arenaHeight: number
  ): void {
    this.follow(targetX, targetY, arenaWidth, arenaHeight, 1, 1000);
  }
}
