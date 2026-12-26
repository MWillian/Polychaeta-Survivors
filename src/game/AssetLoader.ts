export type SpriteKey =
  | 'copepod'
  | 'crab'
  | 'nemertean'
  | 'jellyfish'
  | 'blenny-boss'
  | 'coral-1'
  | 'coral-2';

const SPRITE_PATHS: Record<SpriteKey, string> = {
  copepod: './sprites/copepod.jpg',
  crab: './sprites/crab.jpg',
  nemertean: './sprites/nemertean.jpg',
  jellyfish: './sprites/jellyfish.jpg',
  'blenny-boss': './sprites/blenny-boss.jpg',
  'coral-1': './sprites/coral-1.jpg',
  'coral-2': './sprites/coral-2.jpg',
};

/**
 * Carrega os sprites dos inimigos e remove o fundo sólido branco via flood-fill nas bordas,
 * preservando eventuais brilhos brancos internos da criatura.
 */
export class AssetLoader {
  private readonly sprites = new Map<SpriteKey, HTMLCanvasElement>();
  public isLoaded = false;

  public async loadAll(): Promise<void> {
    const entries = Object.entries(SPRITE_PATHS) as [SpriteKey, string][];
    await Promise.all(
      entries.map(async ([key, path]) => {
        try {
          const canvas = await this.loadAndCleanSprite(path);
          this.sprites.set(key, canvas);
        } catch {
          // Mantém fallback vetorial caso algum sprite falhe ao carregar
        }
      })
    );
    this.isLoaded = true;
  }

  public getSprite(key: SpriteKey): HTMLCanvasElement | undefined {
    return this.sprites.get(key);
  }

  private loadAndCleanSprite(src: string): Promise<HTMLCanvasElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexto 2D indisponível para processamento de sprite.'));
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        this.removeWhiteBackgroundFloodFill(imageData.data, size, size);
        ctx.putImageData(imageData, 0, 0);
        resolve(canvas);
      };
      img.onerror = () => reject(new Error(`Falha ao carregar sprite: ${src}`));
      img.src = src;
    });
  }

  /**
   * Flood-fill a partir dos 4 cantos para tornar transparente apenas o fundo branco externo.
   */
  private removeWhiteBackgroundFloodFill(
    data: Uint8ClampedArray,
    width: number,
    height: number
  ): void {
    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let head = 0;
    let tail = 0;

    const isNearWhite = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      return r >= 232 && g >= 232 && b >= 232;
    };

    const enqueue = (x: number, y: number): void => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const idx = y * width + x;
      if (visited[idx] || !isNearWhite(idx)) return;
      visited[idx] = 1;
      queue[tail++] = idx;
    };

    // Inicia pelas 4 bordas da imagem
    for (let x = 0; x < width; x++) {
      enqueue(x, 0);
      enqueue(x, height - 1);
    }
    for (let y = 0; y < height; y++) {
      enqueue(0, y);
      enqueue(width - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      data[idx * 4 + 3] = 0;

      const x = idx % width;
      const y = (idx - x) / width;

      enqueue(x + 1, y);
      enqueue(x - 1, y);
      enqueue(x, y + 1);
      enqueue(x, y - 1);
    }
  }
}
