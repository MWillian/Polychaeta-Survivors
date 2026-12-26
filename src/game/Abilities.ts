import type { Arena } from './Arena';
import type { EffectsManager } from './Effects';
import type { Enemy } from './Enemy';
import type { PolychaetePlayer } from './PolychaetePlayer';
import type { SoundManager } from './SoundManager';

export type ActiveSkillId = 'pharynx' | 'chaetae' | 'stolon' | 'bioluminescence';
export type PassiveId = 'parapodia' | 'cuticle' | 'antennae' | 'metameria';

export interface ActiveSkillState {
  id: ActiveSkillId;
  name: string;
  hotkey: '1' | '2' | '3' | '4';
  autoCast?: boolean;
  level: number; // 0 = bloqueada, 1..5 = desbloqueada
  maxLevel: number;
  baseCooldown: number;
  cooldownRemaining: number;
  description: string;
}

export interface PassiveState {
  id: PassiveId;
  name: string;
  level: number;
  maxLevel: number;
  description: string;
}

export interface UpgradeOption {
  kind: 'active' | 'passive';
  category: 'unlock' | 'evolution' | 'passive';
  id: ActiveSkillId | PassiveId;
  title: string;
  subtitle: string;
  description: string;
}

interface PharynxSwing {
  x: number;
  y: number;
  angle: number;
  range: number;
  timer: number;
  duration: number;
}

interface BristleProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  pierceLeft: number;
  hitEnemies: Set<Enemy>;
  color: string;
  knockback: number;
}

export interface StolonDecoy {
  x: number;
  y: number;
  timer: number;
  lureRadius: number;
  explosionRadius: number;
  damage: number;
}

interface BiolumPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  timer: number;
  duration: number;
}

interface ExplosionEffect {
  x: number;
  y: number;
  radius: number;
  timer: number;
  duration: number;
  color: string;
}

/**
 * Gerencia as 4 habilidades ativas manuais (hotbar estilo Tibia: teclas 1 a 4),
 * suas entidades em cena e o sistema de upgrades/evoluções.
 */
export class AbilityManager {
  public readonly actives: ActiveSkillState[] = [
    {
      id: 'pharynx',
      name: 'Faringe Eversível',
      hotkey: '1',
      level: 1,
      maxLevel: 5,
      baseCooldown: 0.55,
      cooldownRemaining: 0,
      description: 'Dispara um projétil teleguiado na direção do inimigo mais próximo.',
    },
    {
      id: 'chaetae',
      name: 'Cerdas Protetoras',
      hotkey: '2',
      autoCast: true,
      level: 0,
      maxLevel: 5,
      baseCooldown: 2.8,
      cooldownRemaining: 0,
      description: '[AUTO] Dispara cerdas quitinosas ao redor do corpo.',
    },
    {
      id: 'stolon',
      name: 'Estolonização',
      hotkey: '3',
      autoCast: true,
      level: 0,
      maxLevel: 5,
      baseCooldown: 5.5,
      cooldownRemaining: 0,
      description: '[AUTO] Solta um estolão que atrai inimigos e explode.',
    },
    {
      id: 'bioluminescence',
      name: 'Pulso Bioluminescente',
      hotkey: '4',
      autoCast: true,
      level: 0,
      maxLevel: 5,
      baseCooldown: 3.5,
      cooldownRemaining: 0,
      description: '[AUTO] Onda de luz em área que fere e desacelera inimigos.',
    },
  ];

  public readonly passives: PassiveState[] = [
    {
      id: 'parapodia',
      name: 'Parapódios Largos',
      level: 0,
      maxLevel: 5,
      description: '+12% de velocidade de movimento por nível.',
    },
    {
      id: 'cuticle',
      name: 'Cutícula Espessa',
      level: 0,
      maxLevel: 5,
      description: '+25 de HP máximo e cura imediata.',
    },
    {
      id: 'antennae',
      name: 'Antenas Sensíveis',
      level: 0,
      maxLevel: 5,
      description: '+20% alcance de ataques e coleta de XP.',
    },
    {
      id: 'metameria',
      name: 'Metameria Acelerada',
      level: 0,
      maxLevel: 5,
      description: '-10% recarga das habilidades por nível.',
    },
  ];

  private swings: PharynxSwing[] = [];
  private projectiles: BristleProjectile[] = [];
  public stolons: StolonDecoy[] = [];
  private pulses: BiolumPulse[] = [];
  private explosions: ExplosionEffect[] = [];

  public reset(): void {
    for (const skill of this.actives) {
      skill.level = skill.id === 'pharynx' ? 1 : 0;
      skill.cooldownRemaining = 0;
    }
    for (const passive of this.passives) {
      passive.level = 0;
    }
    this.swings = [];
    this.projectiles = [];
    this.stolons = [];
    this.pulses = [];
    this.explosions = [];
  }

  /**
   * Aciona uma habilidade manualmente via hotkey ('1' | '2' | '3' | '4').
   */
  public triggerHotkey(
    hotkey: string,
    player: PolychaetePlayer,
    enemies: Enemy[],
    arena: Arena,
    effects: EffectsManager,
    sounds: SoundManager,
    onEnemyKilled: (enemy: Enemy) => void
  ): boolean {
    const skill = this.actives.find((s) => s.hotkey === hotkey);
    if (!skill || skill.autoCast || skill.level <= 0 || skill.cooldownRemaining > 0) {
      return false;
    }

    return this.executeSkill(skill, player, enemies, arena, effects, sounds, onEnemyKilled);
  }

  private executeSkill(
    skill: ActiveSkillState,
    player: PolychaetePlayer,
    enemies: Enemy[],
    arena: Arena,
    effects: EffectsManager,
    sounds: SoundManager,
    onEnemyKilled: (enemy: Enemy) => void
  ): boolean {
    skill.cooldownRemaining = skill.baseCooldown * player.cooldownMultiplier;

    switch (skill.id) {
      case 'pharynx':
        sounds.playShoot();
        this.castPharynx(skill.level, player, enemies, arena, effects, onEnemyKilled);
        break;
      case 'chaetae':
        sounds.playAutoSkill();
        this.castChaetae(skill.level, player);
        break;
      case 'stolon':
        sounds.playAutoSkill();
        this.castStolon(skill.level, player);
        break;
      case 'bioluminescence':
        sounds.playAutoSkill();
        this.castBioluminescence(skill.level, player, enemies, effects, sounds, onEnemyKilled);
        break;
    }

    return true;
  }

  public update(
    dt: number,
    player: PolychaetePlayer,
    enemies: Enemy[],
    arena: Arena,
    effects: EffectsManager,
    sounds: SoundManager,
    onEnemyKilled: (enemy: Enemy) => void
  ): void {
    // Atualiza cooldowns e dispara habilidades automáticas (autoCast)
    for (const skill of this.actives) {
      if (skill.cooldownRemaining > 0) {
        skill.cooldownRemaining = Math.max(0, skill.cooldownRemaining - dt);
      }
      if (skill.autoCast && skill.level > 0 && skill.cooldownRemaining <= 0) {
        this.executeSkill(skill, player, enemies, arena, effects, sounds, onEnemyKilled);
      }
    }

    // Atualiza efeitos visuais do bote da faringe
    for (let i = this.swings.length - 1; i >= 0; i--) {
      this.swings[i].timer -= dt;
      if (this.swings[i].timer <= 0) {
        this.swings.splice(i, 1);
      }
    }

    // Atualiza projéteis de cerdas
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      let exhausted = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (p.hitEnemies.has(e)) continue;

        const distSq = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        const hitDist = e.radius + p.radius;
        if (distSq <= hitDist * hitDist) {
          p.hitEnemies.add(e);
          sounds.playHit();
          effects.spawnDamageNumber(e.x, e.y, p.damage, p.color);
          const killed = e.takeDamage(p.damage);
          if (killed) {
            enemies.splice(j, 1);
            onEnemyKilled(e);
          } else if (p.knockback > 0) {
            const vLen = Math.hypot(p.vx, p.vy);
            if (vLen > 0.001) {
              e.applyKnockback(p.vx / vLen, p.vy / vLen, p.knockback, arena);
            }
          }
          p.pierceLeft -= 1;
          if (p.pierceLeft <= 0) {
            exhausted = true;
            break;
          }
        }
      }

      if (
        exhausted ||
        p.life <= 0 ||
        p.x < 0 ||
        p.x > arena.width ||
        p.y < 0 ||
        p.y > arena.height
      ) {
        this.projectiles.splice(i, 1);
      }
    }

    // Atualiza estolões isca até explodirem
    for (let i = this.stolons.length - 1; i >= 0; i--) {
      const s = this.stolons[i];
      s.timer -= dt;
      if (s.timer <= 0) {
        this.explosions.push({
          x: s.x,
          y: s.y,
          radius: s.explosionRadius,
          timer: 0.3,
          duration: 0.3,
          color: '#ff9e8a',
        });

        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const dist = Math.hypot(e.x - s.x, e.y - s.y);
          if (dist <= s.explosionRadius + e.radius) {
            sounds.playHit();
            effects.spawnDamageNumber(e.x, e.y, s.damage, '#ff9e8a');
            const killed = e.takeDamage(s.damage);
            if (killed) {
              enemies.splice(j, 1);
              onEnemyKilled(e);
            }
          }
        }
        this.stolons.splice(i, 1);
      }
    }

    // Atualiza pulsos bioluminescentes
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const pulse = this.pulses[i];
      pulse.timer -= dt;
      const progress = 1 - pulse.timer / pulse.duration;
      pulse.radius = pulse.maxRadius * progress;
      if (pulse.timer <= 0) {
        this.pulses.splice(i, 1);
      }
    }

    // Atualiza explosões
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].timer -= dt;
      if (this.explosions[i].timer <= 0) {
        this.explosions.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Bote da Faringe
    for (const swing of this.swings) {
      const alpha = swing.timer / swing.duration;
      ctx.save();
      ctx.translate(swing.x, swing.y);
      ctx.rotate(swing.angle);
      ctx.fillStyle = `rgba(255, 158, 138, ${0.42 * alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, swing.range, -0.58, 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 224, 214, ${0.8 * alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Projéteis (Faringe e Cerdas)
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.45, p.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Estolões isca
    for (const s of this.stolons) {
      const pulse = 1 + Math.sin(s.timer * 14) * 0.15;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.strokeStyle = 'rgba(255, 158, 138, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ff9e8a';
      ctx.beginPath();
      ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pulsos Bioluminescentes
    for (const pulse of this.pulses) {
      const alpha = pulse.timer / pulse.duration;
      ctx.strokeStyle = `rgba(100, 255, 218, ${0.75 * alpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Explosões
    for (const exp of this.explosions) {
      const alpha = exp.timer / exp.duration;
      ctx.fillStyle = `rgba(255, 158, 138, ${0.38 * alpha})`;
      ctx.beginPath();
      ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Gera até 3 opções aleatórias de upgrade para a tela de Level Up.
   */
  public getUpgradeChoices(count = 3): UpgradeOption[] {
    const pool: UpgradeOption[] = [];

    for (const skill of this.actives) {
      if (skill.level < skill.maxLevel) {
        pool.push({
          kind: 'active',
          category: skill.level === 0 ? 'unlock' : 'evolution',
          id: skill.id,
          title: skill.level === 0 ? `Desbloquear: ${skill.name}` : `${skill.name} Nv.${skill.level + 1}`,
          subtitle: skill.level === 0
          ? `Nova Habilidade [${skill.autoCast ? 'AUTO' : `Tecla ${skill.hotkey}`}]`
          : `Evolução [${skill.autoCast ? 'AUTO' : `Tecla ${skill.hotkey}`}]`,
          description: skill.description,
        });
      }
    }

    for (const passive of this.passives) {
      if (passive.level < passive.maxLevel) {
        pool.push({
          kind: 'passive',
          category: 'passive',
          id: passive.id,
          title: `${passive.name} Nv.${passive.level + 1}`,
          subtitle: 'Adaptação Passiva',
          description: passive.description,
        });
      }
    }

    // Embaralha (Fisher-Yates)
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    return pool.slice(0, count);
  }

  public applyUpgrade(option: UpgradeOption, player: PolychaetePlayer): void {
    if (option.kind === 'active') {
      const skill = this.actives.find((s) => s.id === option.id);
      if (skill && skill.level < skill.maxLevel) {
        skill.level += 1;
      }
      return;
    }

    const passive = this.passives.find((p) => p.id === option.id);
    if (!passive || passive.level >= passive.maxLevel) {
      return;
    }

    passive.level += 1;
    this.recalculatePassives(player);
  }

  /**
   * Ajusta diretamente o nível de uma skill ativa (usado no Modo Sandbox).
   */
  public setActiveLevel(id: ActiveSkillId, level: number): void {
    const skill = this.actives.find((s) => s.id === id);
    if (!skill) return;
    skill.level = Math.max(0, Math.min(skill.maxLevel, level));
    if (skill.level === 0) {
      skill.cooldownRemaining = 0;
    }
  }

  /**
   * Ajusta diretamente o nível de uma passiva e recalcula os atributos do jogador (Modo Sandbox).
   */
  public setPassiveLevel(id: PassiveId, level: number, player: PolychaetePlayer): void {
    const passive = this.passives.find((p) => p.id === id);
    if (!passive) return;
    passive.level = Math.max(0, Math.min(passive.maxLevel, level));
    this.recalculatePassives(player);
  }

  private recalculatePassives(player: PolychaetePlayer): void {
    const getLvl = (id: PassiveId): number =>
      this.passives.find((p) => p.id === id)?.level ?? 0;

    const parapodia = getLvl('parapodia');
    const cuticle = getLvl('cuticle');
    const antennae = getLvl('antennae');
    const metameria = getLvl('metameria');

    player.speed = Math.round(260 * Math.pow(1.12, parapodia));

    const prevMaxHp = player.maxHp;
    player.maxHp = 100 + cuticle * 25;
    if (player.maxHp > prevMaxHp) {
      player.heal(player.maxHp - prevMaxHp);
    } else {
      player.hp = Math.min(player.hp, player.maxHp);
    }

    player.rangeMultiplier = 1 + antennae * 0.2;
    player.pickupRadius = Math.round(85 * Math.pow(1.25, antennae));
    player.cooldownMultiplier = Math.max(0.5, Math.pow(0.9, metameria));
  }

  private castPharynx(
    level: number,
    player: PolychaetePlayer,
    enemies: Enemy[],
    _arena: Arena,
    _effects: EffectsManager,
    _onEnemyKilled: (enemy: Enemy) => void
  ): void {
    let targetAngle = player.headingAngle;
    let nearestDistSq = Infinity;

    for (const e of enemies) {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < nearestDistSq) {
        nearestDistSq = distSq;
        targetAngle = Math.atan2(dy, dx);
      }
    }

    const speed = 560;
    const damage = 30 + level * 12;
    const life = 1.0 * player.rangeMultiplier;

    this.projectiles.push({
      x: player.x,
      y: player.y,
      vx: Math.cos(targetAngle) * speed,
      vy: Math.sin(targetAngle) * speed,
      radius: 8,
      damage,
      life,
      pierceLeft: 1,
      hitEnemies: new Set<Enemy>(),
      color: '#ff9e8a',
      knockback: 24 + level * 4,
    });
  }

  private castChaetae(level: number, player: PolychaetePlayer): void {
    const count = 6 + level * 2;
    const speed = 420;
    const damage = 18 + level * 7;
    const life = 0.85 * player.rangeMultiplier;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + player.headingAngle;
      this.projectiles.push({
        x: player.x,
        y: player.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 6,
        damage,
        life,
        pierceLeft: 2,
        hitEnemies: new Set<Enemy>(),
        color: '#ffe58f',
        knockback: 0,
      });
    }
  }

  private castStolon(level: number, player: PolychaetePlayer): void {
    const segments = player.getSegments();
    const tail = segments[segments.length - 1];
    const spawnX = tail ? tail.x : player.x;
    const spawnY = tail ? tail.y : player.y;

    this.stolons.push({
      x: spawnX,
      y: spawnY,
      timer: 2.0,
      lureRadius: 240 * player.rangeMultiplier,
      explosionRadius: (100 + level * 16) * player.rangeMultiplier,
      damage: 45 + level * 18,
    });
  }

  private castBioluminescence(
    level: number,
    player: PolychaetePlayer,
    enemies: Enemy[],
    effects: EffectsManager,
    sounds: SoundManager,
    onEnemyKilled: (enemy: Enemy) => void
  ): void {
    const maxRadius = (165 + level * 22) * player.rangeMultiplier;
    const damage = 22 + level * 8;

    this.pulses.push({
      x: player.x,
      y: player.y,
      radius: 10,
      maxRadius,
      timer: 0.35,
      duration: 0.35,
    });

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dist = Math.hypot(e.x - player.x, e.y - player.y);
      if (dist <= maxRadius + e.radius) {
        e.slowTimer = 2.5;
        sounds.playHit();
        effects.spawnDamageNumber(e.x, e.y, damage, '#64ffda');
        const killed = e.takeDamage(damage);
        if (killed) {
          enemies.splice(i, 1);
          onEnemyKilled(e);
        }
      }
    }
  }
}
