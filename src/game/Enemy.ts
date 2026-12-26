import type { Arena } from './Arena';
import type { AssetLoader } from './AssetLoader';

export type EnemyType = 'copepod' | 'crab' | 'nemertean' | 'jellyfish' | 'blenny-boss';

export interface EnemyConfig {
  type: EnemyType;
  label: string;
  radius: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  particleColor: string;
}

export const ENEMY_CONFIGS: Record<EnemyType, EnemyConfig> = {
  copepod: {
    type: 'copepod',
    label: 'Copépode',
    radius: 10,
    maxHp: 20,
    speed: 125,
    damage: 8,
    xpValue: 4,
    particleColor: '#4fd1c5',
  },
  crab: {
    type: 'crab',
    label: 'Siri Jovem',
    radius: 28,
    maxHp: 85,
    speed: 65,
    damage: 16,
    xpValue: 10,
    particleColor: '#fc8181',
  },
  nemertean: {
    type: 'nemertean',
    label: 'Nemertino',
    radius: 12,
    maxHp: 32,
    speed: 168,
    damage: 12,
    xpValue: 6,
    particleColor: '#ed64a6',
  },
  jellyfish: {
    type: 'jellyfish',
    label: 'Água-viva',
    radius: 25,
    maxHp: 45,
    speed: 78,
    damage: 14,
    xpValue: 8,
    particleColor: '#b794f4',
  },
  'blenny-boss': {
    type: 'blenny-boss',
    label: 'CHEFE: Blênio',
    radius: 62,
    maxHp: 3500,
    speed: 170,
    damage: 25,
    xpValue: 100,
    particleColor: '#f6e05e',
  },
};

/**
 * Representa um inimigo bentônico na arena com IA de movimento específica por espécie.
 */
export class Enemy {
  public readonly type: EnemyType;
  public readonly label: string;
  public x: number;
  public y: number;
  public readonly radius: number;
  public hp: number;
  public readonly maxHp: number;
  public readonly speed: number;
  public readonly damage: number;
  public readonly xpValue: number;
  public readonly particleColor: string;

  public angle = 0;
  public hitFlashTimer = 0;
  public slowTimer = 0;
  public readonly isBoss: boolean;
  private animTime = Math.random() * Math.PI * 2;

  // Estado de pulso urticante da Água-viva
  private stingCooldown = 2.2 + Math.random() * 1.4;
  private stingState: 'idle' | 'telegraph' | 'pulse' = 'idle';
  private stingTimer = 0;
  private readonly stingRadius = 84;
  // Estado de investida telegrafada exclusiva do Boss
  private dashCooldown = 2.6;
  private dashState: 'chase' | 'telegraph' | 'dashing' = 'chase';
  private dashTimer = 0;
  private dashDirX = 1;
  private dashDirY = 0;

  constructor(type: EnemyType, x: number, y: number) {
    const cfg = ENEMY_CONFIGS[type];
    this.type = type;
    this.isBoss = type === 'blenny-boss';
    this.label = cfg.label;
    this.x = x;
    this.y = y;
    this.radius = cfg.radius;
    this.hp = cfg.maxHp;
    this.maxHp = cfg.maxHp;
    this.speed = cfg.speed;
    this.damage = cfg.damage;
    this.xpValue = cfg.xpValue;
    this.particleColor = cfg.particleColor;
  }

  public takeDamage(amount: number): boolean {
    this.hp -= amount;
    this.hitFlashTimer = 0.12;
    return this.hp <= 0;
  }

  public applyKnockback(dirX: number, dirY: number, force: number, arena: Arena): void {
    const clamped = arena.clampPosition(
      this.x + dirX * force,
      this.y + dirY * force,
      this.radius
    );
    this.x = clamped.x;
    this.y = clamped.y;
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    playerHeading: number,
    arena: Arena
  ): number {
    this.animTime += dt * 5;
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dt);
    }

    if (this.isBoss) {
      this.updateBossBehavior(dt, playerX, playerY, arena);
      return 0;
    }

    let pulseDamage = 0;
    if (this.type === 'jellyfish') {
      pulseDamage = this.updateJellyfishPulse(dt, playerX, playerY);
    }

    let targetX = playerX;
    let targetY = playerY;

    // Nemertino tenta interceptar ligeiramente à frente da cabeça do jogador
    if (this.type === 'nemertean') {
      const distToPlayer = Math.hypot(playerX - this.x, playerY - this.y);
      if (distToPlayer > 90) {
        targetX += Math.cos(playerHeading) * 65;
        targetY += Math.sin(playerHeading) * 65;
      }
    }

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.001) {
      let nx = dx / dist;
      let ny = dy / dist;

      // Água-viva flutua em leve zigue-zague senoidal
      if (this.type === 'jellyfish') {
        const sway = Math.sin(this.animTime * 0.8) * 0.35;
        const cos = Math.cos(sway);
        const sin = Math.sin(sway);
        const rx = nx * cos - ny * sin;
        const ry = nx * sin + ny * cos;
        nx = rx;
        ny = ry;
      }

      const effectiveSpeed = this.slowTimer > 0 ? this.speed * 0.5 : this.speed;
      this.angle = Math.atan2(ny, nx);
      this.x += nx * effectiveSpeed * dt;
      this.y += ny * effectiveSpeed * dt;
    }

    const clamped = arena.clampPosition(this.x, this.y, this.radius);
    this.x = clamped.x;
    this.y = clamped.y;
    return pulseDamage;
  }

  private updateJellyfishPulse(dt: number, playerX: number, playerY: number): number {
    if (this.stingState === 'idle') {
      this.stingCooldown -= dt;
      const distToPlayer = Math.hypot(playerX - this.x, playerY - this.y);
      if (this.stingCooldown <= 0 && distToPlayer <= 240) {
        this.stingState = 'telegraph';
        this.stingTimer = 0.65;
      }
      return 0;
    }

    if (this.stingState === 'telegraph') {
      this.stingTimer -= dt;
      if (this.stingTimer <= 0) {
        this.stingState = 'pulse';
        this.stingTimer = 0.25;
        const distToPlayer = Math.hypot(playerX - this.x, playerY - this.y);
        if (distToPlayer <= this.stingRadius + 10) {
          return this.damage;
        }
      }
      return 0;
    }

    this.stingTimer -= dt;
    if (this.stingTimer <= 0) {
      this.stingState = 'idle';
      this.stingCooldown = 2.8;
    }
    return 0;
  }

  private updateBossBehavior(dt: number, playerX: number, playerY: number, arena: Arena): void {
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);

    if (this.dashState === 'chase') {
      this.dashCooldown -= dt;
      if (this.dashCooldown <= 0 && dist <= 480 && dist > 10) {
        this.dashState = 'telegraph';
        this.dashTimer = 0.65;
        this.dashDirX = dx / dist;
        this.dashDirY = dy / dist;
        this.angle = Math.atan2(this.dashDirY, this.dashDirX);
        return;
      }

      if (dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const effectiveSpeed = this.slowTimer > 0 ? this.speed * 0.65 : this.speed;
        this.angle = Math.atan2(ny, nx);
        this.x += nx * effectiveSpeed * dt;
        this.y += ny * effectiveSpeed * dt;
      }
    } else if (this.dashState === 'telegraph') {
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) {
        this.dashState = 'dashing';
        this.dashTimer = 0.45;
      }
    } else if (this.dashState === 'dashing') {
      this.dashTimer -= dt;
      const dashSpeed = 680;
      this.x += this.dashDirX * dashSpeed * dt;
      this.y += this.dashDirY * dashSpeed * dt;

      if (this.dashTimer <= 0) {
        this.dashState = 'chase';
        this.dashCooldown = 2.8;
      }
    }

    const clamped = arena.clampPosition(this.x, this.y, this.radius);
    this.x = clamped.x;
    this.y = clamped.y;
  }

  /**
   * Renderiza o sprite 2D do inimigo (ou fallback vetorial enquanto carrega).
   */
  public render(ctx: CanvasRenderingContext2D, assets?: AssetLoader): void {
    // Pulso urticante da Água-viva (aviso e explosão)
    if (this.type === 'jellyfish' && this.stingState !== 'idle') {
      ctx.save();
      if (this.stingState === 'telegraph') {
        ctx.strokeStyle = 'rgba(214, 188, 250, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.stingRadius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const alpha = Math.max(0, this.stingTimer / 0.25);
        ctx.fillStyle = `rgba(183, 148, 244, ${0.38 * alpha})`;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.stingRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(233, 216, 253, ${0.9 * alpha})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Linha de aviso antes da investida do Boss
    if (this.isBoss && this.dashState === 'telegraph') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 99, 99, 0.78)';
      ctx.lineWidth = 5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.x + this.dashDirX * 260, this.y + this.dashDirY * 260);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    const sprite = assets?.getSprite(this.type);
    if (sprite) {
      const drawSize = this.radius * 2.8;
      ctx.save();
      if (this.type !== 'jellyfish') {
        ctx.rotate(this.angle);
      } else {
        ctx.rotate(Math.sin(this.animTime * 0.4) * 0.2);
      }
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);

      if (this.hitFlashTimer > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      this.drawFloatingName(ctx);
      ctx.restore();
      return;
    }

    if (this.hitFlashTimer > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
      this.drawFloatingName(ctx);
      ctx.restore();
      return;
    }

    switch (this.type) {
      case 'copepod':
        this.drawCopepod(ctx);
        break;
      case 'crab':
        this.drawCrab(ctx);
        break;
      case 'nemertean':
        this.drawNemertean(ctx);
        break;
      case 'jellyfish':
        this.drawJellyfish(ctx);
        break;
      case 'blenny-boss':
        this.drawBossFallback(ctx);
        break;
    }

    this.drawFloatingName(ctx);
    ctx.restore();
  }

  private drawFloatingName(ctx: CanvasRenderingContext2D): void {
    const labelY = -this.radius - 10;
    ctx.font = this.isBoss ? 'bold 13px "Silkscreen", monospace' : 'bold 11px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(7, 21, 33, 0.85)';
    ctx.fillText(this.label, 1, labelY + 1);
    ctx.fillStyle = this.isBoss ? '#f6e05e' : '#e6f6ff';
    ctx.fillText(this.label, 0, labelY);
    ctx.textAlign = 'left';
  }

  private drawBossFallback(ctx: CanvasRenderingContext2D): void {
    ctx.rotate(this.angle);
    ctx.fillStyle = '#48bb78';
    ctx.beginPath();
    ctx.ellipse(0, 0, this.radius * 1.15, this.radius * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f6e05e';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  private drawCopepod(ctx: CanvasRenderingContext2D): void {
    ctx.rotate(this.angle);
    // Antenas de copépode
    ctx.strokeStyle = '#7ee8fa';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(this.radius * 0.5, -3);
    ctx.lineTo(this.radius * 1.35, -9);
    ctx.moveTo(this.radius * 0.5, 3);
    ctx.lineTo(this.radius * 1.35, 9);
    ctx.stroke();

    // Corpo oval translúcido
    ctx.fillStyle = '#4fd1c5';
    ctx.beginPath();
    ctx.ellipse(0, 0, this.radius, this.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#234e52';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private drawCrab(ctx: CanvasRenderingContext2D): void {
    ctx.rotate(this.angle);
    // Pinças frontais
    ctx.fillStyle = '#c53030';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(this.radius * 0.85, side * this.radius * 0.55, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Carapaça larga
    ctx.fillStyle = '#e53e3e';
    ctx.beginPath();
    ctx.ellipse(0, 0, this.radius * 0.85, this.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#742a2a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawNemertean(ctx: CanvasRenderingContext2D): void {
    ctx.rotate(this.angle);
    const wave = Math.sin(this.animTime * 1.6) * 4;
    ctx.strokeStyle = '#d53f8c';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-this.radius * 1.4, -wave);
    ctx.quadraticCurveTo(0, wave, this.radius * 1.1, 0);
    ctx.stroke();

    // Cabeça lanceolada
    ctx.fillStyle = '#fbb6ce';
    ctx.beginPath();
    ctx.arc(this.radius * 0.8, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawJellyfish(ctx: CanvasRenderingContext2D): void {
    const pulse = 1 + Math.sin(this.animTime) * 0.12;
    // Aura urticante
    ctx.strokeStyle = 'rgba(183, 148, 244, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 1.35 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Sino da água-viva
    ctx.fillStyle = 'rgba(159, 122, 234, 0.82)';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e9d8fd';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
