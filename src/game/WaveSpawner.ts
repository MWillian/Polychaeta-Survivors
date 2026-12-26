import type { Arena } from './Arena';
import type { Camera2D } from './Camera2D';
import { Enemy, type EnemyType } from './Enemy';

/**
 * Gerencia o surgimento progressivo de inimigos fora da visão da câmera.
 */
export class WaveSpawner {
  private spawnTimer = 0.8;
  private readonly maxActiveEnemies = 60;
  public readonly bossSpawnSeconds = 180;
  private bossSpawned = false;

  public reset(): void {
    this.spawnTimer = 0.8;
    this.bossSpawned = false;
  }

  public update(
    dt: number,
    elapsedSeconds: number,
    enemies: Enemy[],
    camera: Camera2D,
    arena: Arena
  ): Enemy | null {
    let spawnedBoss: Enemy | null = null;
    if (!this.bossSpawned && elapsedSeconds >= this.bossSpawnSeconds) {
      this.bossSpawned = true;
      const bossPos = this.pickSpawnPosition(camera, arena);
      spawnedBoss = new Enemy('blenny-boss', bossPos.x, bossPos.y);
      enemies.push(spawnedBoss);
    }

    if (enemies.length >= this.maxActiveEnemies) {
      return spawnedBoss;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) {
      return spawnedBoss;
    }

    // Intervalo diminui gradualmente com o tempo de partida
    const interval = Math.max(0.75, 2.0 - elapsedSeconds * 0.007);
    this.spawnTimer = interval;

    const batchSize = elapsedSeconds > 120 ? 3 : elapsedSeconds > 50 ? 2 : 1;
    for (let i = 0; i < batchSize; i++) {
      if (enemies.length >= this.maxActiveEnemies) break;
      const type = this.pickEnemyType(elapsedSeconds);
      const pos = this.pickSpawnPosition(camera, arena);
      enemies.push(new Enemy(type, pos.x, pos.y));
    }

    return spawnedBoss;
  }

  private pickEnemyType(elapsedSeconds: number): EnemyType {
    const roll = Math.random();

    if (elapsedSeconds < 40) {
      return roll < 0.82 ? 'copepod' : 'crab';
    }

    if (elapsedSeconds < 90) {
      if (roll < 0.52) return 'copepod';
      if (roll < 0.76) return 'nemertean';
      return 'crab';
    }

    if (roll < 0.4) return 'copepod';
    if (roll < 0.65) return 'nemertean';
    if (roll < 0.85) return 'crab';
    return 'jellyfish';
  }

  private pickSpawnPosition(camera: Camera2D, arena: Arena): { x: number; y: number } {
    const margin = 48;
    const edge = Math.floor(Math.random() * 4);

    let x = camera.x + camera.viewWidth / 2;
    let y = camera.y + camera.viewHeight / 2;

    if (edge === 0) {
      // Topo
      x = camera.x + Math.random() * camera.viewWidth;
      y = camera.y - margin;
    } else if (edge === 1) {
      // Direita
      x = camera.x + camera.viewWidth + margin;
      y = camera.y + Math.random() * camera.viewHeight;
    } else if (edge === 2) {
      // Baixo
      x = camera.x + Math.random() * camera.viewWidth;
      y = camera.y + camera.viewHeight + margin;
    } else {
      // Esquerda
      x = camera.x - margin;
      y = camera.y + Math.random() * camera.viewHeight;
    }

    return arena.clampPosition(x, y, 24);
  }
}
