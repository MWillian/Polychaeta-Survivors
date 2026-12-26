export type MusicTrack = 'none' | 'menu' | 'gameplay' | 'boss' | 'victory';

interface TrackConfig {
  stepMs: number;
  melody: number[];
  bass: number[];
  melodyType: OscillatorType;
  bassType: OscillatorType;
  melodyVol: number;
  bassVol: number;
}

const TRACKS: Record<Exclude<MusicTrack, 'none'>, TrackConfig> = {
  // Calma e contemplativa para o Menu Inicial
  menu: {
    stepMs: 360,
    melody: [261.63, 329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 0, 293.66, 349.23, 440.0, 392.0, 329.63, 0, 261.63, 0],
    bass: [130.81, 0, 0, 0, 164.81, 0, 0, 0, 146.83, 0, 0, 0, 130.81, 0, 0, 0],
    melodyType: 'sine',
    bassType: 'triangle',
    melodyVol: 0.045,
    bassVol: 0.04,
  },
  // Energética para a partida padrão
  gameplay: {
    stepMs: 185,
    melody: [329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0, 329.63, 392.0, 523.25, 0, 493.88, 440.0, 392.0, 0],
    bass: [164.81, 164.81, 0, 164.81, 196.0, 196.0, 0, 196.0, 130.81, 130.81, 0, 130.81, 146.83, 146.83, 196.0, 0],
    melodyType: 'triangle',
    bassType: 'square',
    melodyVol: 0.045,
    bassVol: 0.024,
  },
  // Bem agitada para quando o Chefe Blênio nasce
  boss: {
    stepMs: 130,
    melody: [293.66, 349.23, 440.0, 587.33, 554.37, 440.0, 349.23, 440.0, 329.63, 415.3, 523.25, 659.25, 587.33, 523.25, 440.0, 349.23],
    bass: [146.83, 146.83, 293.66, 146.83, 130.81, 130.81, 261.63, 130.81, 116.54, 116.54, 233.08, 116.54, 130.81, 146.83, 164.81, 196.0],
    melodyType: 'square',
    bassType: 'sawtooth',
    melodyVol: 0.032,
    bassVol: 0.024,
  },
  // Música alegre de vitória ao derrotar o chefe
  victory: {
    stepMs: 170,
    melody: [523.25, 659.25, 783.99, 1046.5, 0, 783.99, 880.0, 1046.5, 783.99, 659.25, 587.33, 659.25, 783.99, 0, 1046.5, 0],
    bass: [261.63, 0, 261.63, 392.0, 261.63, 0, 349.23, 0, 392.0, 0, 293.66, 0, 261.63, 329.63, 392.0, 0],
    melodyType: 'triangle',
    bassType: 'sine',
    melodyVol: 0.05,
    bassVol: 0.045,
  },
};

/**
 * Sintetizador de efeitos sonoros e músicas chiptune via Web Audio API (sem arquivos externos).
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  public isMuted = false;
  private lastHitTime = 0;

  private currentTrack: MusicTrack = 'none';
  private musicTimerId: number | null = null;
  private musicStep = 0;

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

  public setMusicTrack(track: MusicTrack): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.musicStep = 0;

    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }

    if (track === 'none') return;

    const cfg = TRACKS[track];
    this.musicTimerId = window.setInterval(() => {
      this.tickMusic(cfg);
    }, cfg.stepMs);
  }

  private tickMusic(cfg: TrackConfig): void {
    if (this.isMuted || !this.ctx || this.ctx.state !== 'running') {
      return;
    }

    const idx = this.musicStep % cfg.melody.length;
    this.musicStep += 1;

    const melFreq = cfg.melody[idx];
    const bassFreq = cfg.bass[idx];
    const noteLen = (cfg.stepMs / 1000) * 0.88;

    if (melFreq > 0) {
      this.playTone(melFreq, melFreq, noteLen, cfg.melodyType, cfg.melodyVol);
    }
    if (bassFreq > 0) {
      this.playTone(bassFreq, bassFreq, noteLen, cfg.bassType, cfg.bassVol);
    }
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

    const boostedVolume = Math.min(0.42, volume * 1.75);
    gain.gain.setValueAtTime(boostedVolume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}
