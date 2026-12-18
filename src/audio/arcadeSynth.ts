const SOUND_STORAGE_KEY = 'binksy-shape:arcade-audio';

class ArcadeSynth {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(SOUND_STORAGE_KEY);
        if (stored !== null) {
          this.enabled = stored === '1';
        }
      } catch {
        this.enabled = true;
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
    }
    if (next) {
      this.playClick();
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  /** Subtle tactile keycap blip */
  public playClick(): void {
    this.tone(760, 520, 0.032, 'triangle', 0.045);
  }

  /** Bright hover/cell paint tap */
  public playPaint(): void {
    this.tone(587.33, 880, 0.055, 'square', 0.03);
  }

  /** Satisfying ascending retro triad on Shape Builder merge */
  public playMerge(): void {
    this.tone(523.25, 523.25, 0.055, 'triangle', 0.055, 0);
    this.tone(659.25, 659.25, 0.06, 'triangle', 0.055, 0.045);
    this.tone(783.99, 1046.5, 0.085, 'square', 0.03, 0.09);
  }

  /** Punchy downward pop on Alt-subtract / erase */
  public playSubtract(): void {
    this.tone(420, 175, 0.075, 'sawtooth', 0.032);
  }

  /** Cartridge-click double blip on grid preset swap */
  public playGridSwap(): void {
    this.tone(330, 440, 0.04, 'square', 0.025, 0);
    this.tone(554.37, 659.25, 0.055, 'triangle', 0.045, 0.042);
  }

  /** Playful arcade power-up arpeggio for Surprise button */
  public playSurprise(): void {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.03, 0.055, 'square', 0.024, idx * 0.036);
    });
  }

  /** Twin echo for project duplicate / snapshot pin */
  public playDuplicate(): void {
    this.tone(622.25, 622.25, 0.05, 'triangle', 0.045, 0);
    this.tone(932.33, 932.33, 0.07, 'triangle', 0.04, 0.06);
  }

  /** Crisp 4-note victory chime on export */
  public playExport(): void {
    this.tone(523.25, 523.25, 0.06, 'triangle', 0.05, 0);
    this.tone(659.25, 659.25, 0.06, 'triangle', 0.05, 0.055);
    this.tone(783.99, 783.99, 0.06, 'triangle', 0.05, 0.11);
    this.tone(1046.5, 1046.5, 0.13, 'square', 0.03, 0.165);
  }
}

export const arcadeSynth = new ArcadeSynth();
