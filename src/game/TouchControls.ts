/**
 * Controles virtuais por toque para dispositivos móveis:
 * - Joystick virtual no lado esquerdo para movimentação
 * - Botão circular no canto inferior direito para disparar a Skill 1 (Faringe)
 * - Botão de pausa no canto superior direito
 */
export class TouchControls {
  private readonly canvas: HTMLCanvasElement;
  public isTouchDevice = false;

  private joystickTouchId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyCurrentX = 0;
  private joyCurrentY = 0;
  private readonly joyMaxRadius = 48;

  private attackTouchId: number | null = null;
  private pauseRequested = false;

  private viewW = 0;
  private viewH = 0;
  private enabled = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;

    canvas.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    canvas.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', this.handleTouchEnd);
    canvas.addEventListener('touchcancel', this.handleTouchEnd);
  }

  public destroy(): void {
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    this.canvas.removeEventListener('touchmove', this.handleTouchMove);
    this.canvas.removeEventListener('touchend', this.handleTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.handleTouchEnd);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.joystickTouchId = null;
      this.attackTouchId = null;
    }
  }

  public setViewport(viewW: number, viewH: number): void {
    this.viewW = viewW;
    this.viewH = viewH;
  }

  public getMoveVector(): { x: number; y: number } {
    if (this.joystickTouchId === null) {
      return { x: 0, y: 0 };
    }
    const dx = this.joyCurrentX - this.joyOriginX;
    const dy = this.joyCurrentY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      return { x: 0, y: 0 };
    }
    const clamped = Math.min(this.joyMaxRadius, dist) / this.joyMaxRadius;
    return {
      x: (dx / dist) * clamped,
      y: (dy / dist) * clamped,
    };
  }

  public isAttackHeld(): boolean {
    return this.attackTouchId !== null;
  }

  public consumePauseRequest(): boolean {
    const req = this.pauseRequested;
    this.pauseRequested = false;
    return req;
  }

  private getAttackButtonCenter(): { x: number; y: number; r: number } {
    return {
      x: this.viewW - 64,
      y: this.viewH - 134,
      r: 38,
    };
  }

  private getPauseButtonBounds(): { x: number; y: number; w: number; h: number } {
    return {
      x: this.viewW - 58,
      y: 14,
      w: 44,
      h: 44,
    };
  }

  private readonly handleTouchStart = (event: TouchEvent): void => {
    this.isTouchDevice = true;
    if (!this.enabled) return;

    const rect = this.canvas.getBoundingClientRect();
    const atk = this.getAttackButtonCenter();
    const pause = this.getPauseButtonBounds();

    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i];
      const tx = touch.clientX - rect.left;
      const ty = touch.clientY - rect.top;

      // Botão de pausa no topo direito
      if (
        tx >= pause.x &&
        tx <= pause.x + pause.w &&
        ty >= pause.y &&
        ty <= pause.y + pause.h
      ) {
        this.pauseRequested = true;
        event.preventDefault();
        continue;
      }

      // Botão de ataque (Skill 1) no canto inferior direito
      if (Math.hypot(tx - atk.x, ty - atk.y) <= atk.r + 16) {
        this.attackTouchId = touch.identifier;
        event.preventDefault();
        continue;
      }

      // Joystick na metade esquerda da tela
      if (this.joystickTouchId === null && tx <= this.viewW * 0.55) {
        this.joystickTouchId = touch.identifier;
        this.joyOriginX = tx;
        this.joyOriginY = ty;
        this.joyCurrentX = tx;
        this.joyCurrentY = ty;
        event.preventDefault();
      }
    }
  };

  private readonly handleTouchMove = (event: TouchEvent): void => {
    if (!this.enabled) return;

    const rect = this.canvas.getBoundingClientRect();
    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i];
      if (touch.identifier === this.joystickTouchId) {
        this.joyCurrentX = touch.clientX - rect.left;
        this.joyCurrentY = touch.clientY - rect.top;
        event.preventDefault();
      }
    }
  };

  private readonly handleTouchEnd = (event: TouchEvent): void => {
    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i];
      if (touch.identifier === this.joystickTouchId) {
        this.joystickTouchId = null;
      }
      if (touch.identifier === this.attackTouchId) {
        this.attackTouchId = null;
      }
    }
  };

  public render(ctx: CanvasRenderingContext2D, skill1CooldownRatio: number): void {
    if (!this.isTouchDevice || !this.enabled) {
      return;
    }

    // 1. Joystick virtual (quando ativo ou guia fixa sutil)
    if (this.joystickTouchId !== null) {
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 255, 218, 0.55)';
      ctx.fillStyle = 'rgba(13, 42, 62, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.joyOriginX, this.joyOriginY, this.joyMaxRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const dx = this.joyCurrentX - this.joyOriginX;
      const dy = this.joyCurrentY - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      const knobDist = Math.min(this.joyMaxRadius, dist);
      const knobX = dist > 0.001 ? this.joyOriginX + (dx / dist) * knobDist : this.joyOriginX;
      const knobY = dist > 0.001 ? this.joyOriginY + (dy / dist) * knobDist : this.joyOriginY;

      ctx.fillStyle = 'rgba(100, 255, 218, 0.8)';
      ctx.beginPath();
      ctx.arc(knobX, knobY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Guia discreta no canto inferior esquerdo
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 255, 218, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(76, this.viewH - 134, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Botão de Ataque (Skill 1)
    const atk = this.getAttackButtonCenter();
    const isPressed = this.attackTouchId !== null;
    ctx.save();
    ctx.fillStyle = isPressed ? 'rgba(255, 158, 138, 0.45)' : 'rgba(13, 42, 62, 0.72)';
    ctx.beginPath();
    ctx.arc(atk.x, atk.y, atk.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = skill1CooldownRatio > 0 ? '#4a6b82' : '#ff9e8a';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ATK', atk.x, atk.y + 5);
    ctx.restore();

    // 3. Botão de Pausa no topo direito
    const pause = this.getPauseButtonBounds();
    ctx.save();
    ctx.fillStyle = 'rgba(13, 42, 62, 0.78)';
    ctx.fillRect(pause.x, pause.y, pause.w, pause.h);
    ctx.strokeStyle = '#64ffda';
    ctx.lineWidth = 2;
    ctx.strokeRect(pause.x, pause.y, pause.w, pause.h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pause.x + 14, pause.y + 12, 5, 20);
    ctx.fillRect(pause.x + 25, pause.y + 12, 5, 20);
    ctx.restore();
  }
}
