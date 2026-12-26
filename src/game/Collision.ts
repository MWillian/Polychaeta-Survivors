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
 * Verifica se algum inimigo colidiu com a cabeça ou com os metâmeros do jogador.
 */
export function findCollidingEnemy(
  enemies: Enemy[],
  player: PolychaetePlayer
): Enemy | null {
  const segments = player.getSegments();

  for (const enemy of enemies) {
    // Colisão com a cabeça
    const headDistSq = (enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2;
    const headHitDist = enemy.radius + player.headRadius * 0.9;
    if (headDistSq < headHitDist * headHitDist) {
      return enemy;
    }

    // Colisão com os segmentos do corpo
    for (const seg of segments) {
      const segDistSq = (enemy.x - seg.x) ** 2 + (enemy.y - seg.y) ** 2;
      const segHitDist = enemy.radius + seg.radius * 0.85;
      if (segDistSq < segHitDist * segHitDist) {
        return enemy;
      }
    }
  }

  return null;
}
