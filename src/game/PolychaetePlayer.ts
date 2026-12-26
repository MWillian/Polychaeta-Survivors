import type { Arena } from './Arena';

export interface BodySegment {
  x: number;
  y: number;
  angle: number;
  radius: number;
}

/**
 * Representa o jogador como um poliqueta segmentado (família Syllidae),
 * com cabeça (prostômio), metâmeros articulados, parapódios e cerdas animadas.
 */
export class PolychaetePlayer {
  public x: number;
  public y: number;
  public headingAngle = 0;

  // Atributos base do jogador
  public hp = 100;
  public maxHp = 100;
  public speed = 260;
  public level = 1;
  public xp = 0;
  public xpToNextLevel = 18;
  public pickupRadius = 85;
  public rangeMultiplier = 1;
  public cooldownMultiplier = 1;

  public readonly headRadius = 10;
  private readonly segmentSpacing = 9;
  private segments: BodySegment[] = [];
  private swimTime = 0;
  private isMoving = false;
  private invulnerableTimer = 0;

  constructor(startX: number, startY: number, initialSegments = 8) {
    this.x = startX;
    this.y = startY;
    this.initSegments(initialSegments);
  }

  public getSegments(): readonly BodySegment[] {
    return this.segments;
  }

  public getSegmentCount(): number {
    return this.segments.length;
  }

  /**
   * Adiciona novos metâmeros ao corpo (usado ao evoluir/subir de nível).
   */
  public addSegments(count: number): void {
    for (let i = 0; i < count; i++) {
      const tail = this.segments[this.segments.length - 1];
      const angle = tail ? tail.angle : this.headingAngle;
      const x = tail ? tail.x - Math.cos(angle) * this.segmentSpacing : this.x;
      const y = tail ? tail.y - Math.sin(angle) * this.segmentSpacing : this.y;
      this.segments.push({ x, y, angle, radius: 10 });
    }
    this.recalculateSegmentRadii();
  }

  public heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  /**
   * Adiciona XP e retorna true se o jogador subiu de nível.
   */
  public gainXp(amount: number): boolean {
    this.xp += amount;
    if (this.xp >= this.xpToNextLevel) {
      this.xp -= this.xpToNextLevel;
      this.level += 1;
      this.xpToNextLevel = Math.round(this.xpToNextLevel * 1.45 + 12);
      return true;
    }
    return false;
  }
  public get isInvulnerable(): boolean {
    return this.invulnerableTimer > 0;
  }

  /**
   * Aplica dano ao jogador caso não esteja em período de invulnerabilidade (i-frames).
   */
  public takeDamage(amount: number, invulnerabilityDuration = 0.6): boolean {
    if (this.invulnerableTimer > 0 || this.hp <= 0) {
      return false;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.invulnerableTimer = invulnerabilityDuration;
    return true;
  }

  public update(dt: number, inputX: number, inputY: number, arena: Arena): void {
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
    this.isMoving = inputX !== 0 || inputY !== 0;

    if (this.isMoving) {
      const length = Math.hypot(inputX, inputY);
      const nx = inputX / length;
      const ny = inputY / length;

      // Rotação suave da cabeça em direção ao movimento
      const targetAngle = Math.atan2(ny, nx);
      this.headingAngle = this.lerpAngle(this.headingAngle, targetAngle, 14 * dt);

      const clamped = arena.clampPosition(
        this.x + nx * this.speed * dt,
        this.y + ny * this.speed * dt,
        this.headRadius
      );
      this.x = clamped.x;
      this.y = clamped.y;

      this.swimTime += dt * 11;
    } else {
      // Respiração/ondulação sutil mesmo parado
      this.swimTime += dt * 2.5;
    }

    this.updateSegmentChain();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Pisca suavemente durante i-frames após sofrer dano
    if (this.invulnerableTimer > 0 && Math.floor(this.invulnerableTimer * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      this.renderBody(ctx);
      ctx.restore();
      return;
    }

    this.renderBody(ctx);
  }

  private renderBody(ctx: CanvasRenderingContext2D): void {
    // Desenha da cauda para a cabeça para sobreposição correta dos metâmeros
    for (let i = this.segments.length - 1; i >= 0; i--) {
      const seg = this.segments[i];
      const isTail = i === this.segments.length - 1;
      this.drawSegment(ctx, seg, i, isTail);
    }

    this.drawHead(ctx);
    this.drawFloatingName(ctx);
  }

  private drawFloatingName(ctx: CanvasRenderingContext2D): void {
    const labelY = -this.headRadius - 14;
    ctx.save();
    ctx.font = 'bold 15px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#071521';
    ctx.fillText('Syllinho', this.x + 1.5, this.y + labelY + 1.5);
    ctx.fillStyle = '#64ffda';
    ctx.fillText('Syllinho', this.x, this.y + labelY);
    ctx.restore();
  }

  private initSegments(count: number): void {
    this.segments = [];
    for (let i = 0; i < count; i++) {
      this.segments.push({
        x: this.x - (i + 1) * this.segmentSpacing,
        y: this.y,
        angle: this.headingAngle,
        radius: 10,
      });
    }
    this.recalculateSegmentRadii();
  }

  private recalculateSegmentRadii(): void {
    const total = this.segments.length;
    for (let i = 0; i < total; i++) {
      const t = i / Math.max(1, total - 1);
      // Corpo levemente mais largo no terço anterior e afinando na cauda
      const profile = t < 0.25 ? 1 : 1 - ((t - 0.25) / 0.75) * 0.55;
      this.segments[i].radius = Math.max(4, (this.headRadius - 1) * profile);
    }
  }

  private updateSegmentChain(): void {
    let leaderX = this.x;
    let leaderY = this.y;

    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      const dx = leaderX - seg.x;
      const dy = leaderY - seg.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.0001) {
        const angle = Math.atan2(dy, dx);
        seg.angle = angle;
        seg.x = leaderX - Math.cos(angle) * this.segmentSpacing;
        seg.y = leaderY - Math.sin(angle) * this.segmentSpacing;
      }

      leaderX = seg.x;
      leaderY = seg.y;
    }
  }

  private drawSegment(
    ctx: CanvasRenderingContext2D,
    seg: BodySegment,
    index: number,
    isTail: boolean
  ): void {
    const wave = Math.sin(this.swimTime - index * 0.65);
    const paddleAngle = wave * (this.isMoving ? 0.45 : 0.12);

    ctx.save();
    ctx.translate(seg.x, seg.y);
    ctx.rotate(seg.angle);

    // Parapódios e cerdas (chaetae) nas laterais
    const parapodiumLen = seg.radius * 1.15;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (Math.PI / 2 + paddleAngle));

      // Parapódio carnudo
      ctx.fillStyle = '#e06358';
      ctx.beginPath();
      ctx.ellipse(parapodiumLen * 0.45, 0, parapodiumLen * 0.55, seg.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cerdas finas (chaetae)
      ctx.strokeStyle = 'rgba(255, 236, 179, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(parapodiumLen * 0.6, -2);
      ctx.lineTo(parapodiumLen * 1.25, -4);
      ctx.moveTo(parapodiumLen * 0.65, 0);
      ctx.lineTo(parapodiumLen * 1.35, 0);
      ctx.moveTo(parapodiumLen * 0.6, 2);
      ctx.lineTo(parapodiumLen * 1.25, 4);
      ctx.stroke();

      ctx.restore();
    }

    // Cirros anais (pigídio) no último segmento
    if (isTail) {
      ctx.strokeStyle = '#ff9e8a';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-seg.radius * 0.5, -2);
      ctx.lineTo(-seg.radius * 2.1, -6 + wave * 2);
      ctx.moveTo(-seg.radius * 0.5, 2);
      ctx.lineTo(-seg.radius * 2.1, 6 + wave * 2);
      ctx.stroke();
    }

    // Corpo do metâmero
    const shade = index % 2 === 0 ? '#ff7b72' : '#f26a5e';
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(0, 0, seg.radius * 1.05, seg.radius * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    // Contorno suave e linha dorsal
    ctx.strokeStyle = '#b83d35';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 214, 204, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, seg.radius * 0.45, seg.radius * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawHead(ctx: CanvasRenderingContext2D): void {
    const sway = Math.sin(this.swimTime * 0.9) * 0.15;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.headingAngle);

    // Antenas e palpos do prostômio (característicos de Syllidae)
    ctx.strokeStyle = '#ffb4a8';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';

    // Antena central
    ctx.beginPath();
    ctx.moveTo(this.headRadius * 0.7, 0);
    ctx.quadraticCurveTo(this.headRadius * 1.5, sway * 10, this.headRadius * 2.1, sway * 14);
    ctx.stroke();

    // Antenas laterais
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(this.headRadius * 0.55, side * 6);
      ctx.quadraticCurveTo(
        this.headRadius * 1.3,
        side * 12 + sway * 8,
        this.headRadius * 1.8,
        side * 15 + sway * 10
      );
      ctx.stroke();
    }

    // Cabeça (prostômio)
    ctx.fillStyle = '#ff8b80';
    ctx.beginPath();
    ctx.ellipse(0, 0, this.headRadius * 1.1, this.headRadius * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b83d35';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Dois pares de olhos escuros (típico de muitos sílides)
    ctx.fillStyle = '#1b0e16';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(this.headRadius * 0.42, side * 3.6, 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(this.headRadius * 0.08, side * 4.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private lerpAngle(current: number, target: number, t: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * Math.min(1, t);
  }
}
