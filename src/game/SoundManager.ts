/**
 * Sintetizador de efeitos sonoros retrô via Web Audio API (sem arquivos externos).
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  public isMuted = false;
  private lastHitTime = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  public playShoot(): void {
    this.playTone(460, 220, 0.09, 'triangle', 0.14);
  }

  public playAutoSkill(): void {
    this.playTone(540, 760, 0.11, 'sine', 0.09);
  }

  public playHit(): void {
    const now = performance.now();
    if (now - this.lastHitTime < 45) return;
    this.lastHitTime = now;
    this.playTone(190, 95, 0.06, 'square', 0.06);
  }

  public playPlayerHit(): void {
    this.playTone(150, 65, 0.18, 'sawtooth', 0.16);
  }

  public playPickupXp(): void {
    this.playTone(680, 980, 0.07, 'sine', 0.08);
  }

  public playPickupHeal(): void {
    this.playTone(523, 659, 0.1, 'sine', 0.12);
    this.playTone(659, 784, 0.14, 'sine', 0.12, 0.08);
  }

  public playLevelUp(): void {
    this.playTone(440, 440, 0.1, 'triangle', 0.14, 0);
    this.playTone(554, 554, 0.1, 'triangle', 0.14, 0.09);
    this.playTone(659, 880, 0.22, 'triangle', 0.16, 0.18);
  }

  public playBossAlert(): void {
    this.playTone(180, 130, 0.25, 'sawtooth', 0.16, 0);
    this.playTone(180, 110, 0.35, 'sawtooth', 0.18, 0.28);
  }

  public playVictory(): void {
    this.playTone(523, 523, 0.12, 'triangle', 0.15, 0);
    this.playTone(659, 659, 0.12, 'triangle', 0.15, 0.12);
    this.playTone(784, 1046, 0.3, 'triangle', 0.18, 0.24);
  }

  public playGameOver(): void {
    this.playTone(300, 180, 0.2, 'sawtooth', 0.14, 0);
    this.playTone(180, 95, 0.35, 'sawtooth', 0.15, 0.2);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delaySeconds = 0
  ): void {
    if (this.isMuted || !this.ctx || this.ctx.state !== 'running') {
      return;
    }

    const startTime = this.ctx.currentTime + delaySeconds;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}
