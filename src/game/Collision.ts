import type { Arena } from './Arena';
import type { Enemy } from './Enemy';
import type { PolychaetePlayer } from './PolychaetePlayer';

/**
 * Separa suavemente inimigos sobrepostos para evitar empilhamento em um único ponto.
 */
export function resolveEnemySeparation(enemies: Enemy[], arena: Arena): void {
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius;
      const distSq = dx * dx + dy * dy;

      if (distSq > 0 && distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const overlap = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;

        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const clampedA = arena.clampPosition(a.x, a.y, a.radius);
        a.x = clampedA.x;
        a.y = clampedA.y;

        const clampedB = arena.clampPosition(b.x, b.y, b.radius);
        b.x = clampedB.x;
        b.y = clampedB.y;
      }
    }
  }
}

/**
 * Impede que inimigos entrem dentro da sprite do jogador (cabeça ou metâmeros),
 * empurrando-os para fora da borda do corpo e retornando o primeiro inimigo em contato.
 */
export function resolvePlayerEnemyCollisions(
  enemies: Enemy[],
  player: PolychaetePlayer,
  arena: Arena
): Enemy | null {
  const segments = player.getSegments();
  let hitEnemy: Enemy | null = null;

  for (const enemy of enemies) {
    // 1. Checa e empurra para fora da cabeça
    if (pushEnemyOutsidePart(enemy, player.x, player.y, player.headRadius, arena)) {
      if (!hitEnemy) hitEnemy = enemy;
    }

    // 2. Checa e empurra para fora de cada metâmero do corpo
    for (const seg of segments) {
      if (pushEnemyOutsidePart(enemy, seg.x, seg.y, seg.radius, arena)) {
        if (!hitEnemy) hitEnemy = enemy;
      }
    }
  }

  return hitEnemy;
}

function pushEnemyOutsidePart(
  enemy: Enemy,
  partX: number,
  partY: number,
  partRadius: number,
  arena: Arena
): boolean {
  const dx = enemy.x - partX;
  const dy = enemy.y - partY;
  const minDist = enemy.radius + partRadius;
  const distSq = dx * dx + dy * dy;

  if (distSq >= minDist * minDist) {
    return false;
  }

  const dist = Math.sqrt(distSq);
  let nx = 1;
  let ny = 0;

  if (dist > 0.0001) {
    nx = dx / dist;
    ny = dy / dist;
  }

  const overlap = minDist - dist;
  const clamped = arena.clampPosition(
    enemy.x + nx * overlap,
    enemy.y + ny * overlap,
    enemy.radius
  );
  enemy.x = clamped.x;
  enemy.y = clamped.y;

  return true;
}
