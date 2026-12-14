// Procedural Web Audio API sound effects & cheerful looping adventure soundtrack

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.16 : 0;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    if (this.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public setSoundEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.16 : 0, this.ctx.currentTime, 0.08);
    }
    if (enabled && this.ctx && this.musicTimer === null) {
      this.startMusicLoop();
    } else if (!enabled && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.2,
    delay = 0,
    slideToFreq?: number,
    toMusicBus = false
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.musicGain) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(toMusicBus ? this.musicGain : this.masterGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    if (!this.sfxEnabled) return;
    this.playTone(540, 0.07, 'triangle', 0.18, 0, 720);
  }

  public playSelect(): void {
    if (!this.sfxEnabled) return;
    this.playTone(440, 0.09, 'sine', 0.2, 0, 580);
  }

  public playSwap(): void {
    if (!this.sfxEnabled) return;
    this.playTone(340, 0.11, 'triangle', 0.18, 0, 480);
    this.playTone(520, 0.09, 'sine', 0.14, 0.04, 620);
  }

  public playMatch(): void {
    if (!this.sfxEnabled) return;
    this.playTone(523.25, 0.12, 'triangle', 0.22, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.22, 0.06);
    this.playTone(783.99, 0.2, 'sine', 0.2, 0.12);
  }

  public playError(): void {
    if (!this.sfxEnabled) return;
    this.playTone(210, 0.14, 'sawtooth', 0.1, 0, 165);
  }

  public playHint(): void {
    if (!this.sfxEnabled) return;
    this.playTone(659.25, 0.12, 'sine', 0.18, 0);
    this.playTone(880, 0.18, 'sine', 0.2, 0.08);
    this.playTone(1046.5, 0.22, 'triangle', 0.16, 0.16);
  }

  public playCrystalToggle(lit: boolean): void {
    if (!this.sfxEnabled) return;
    if (lit) {
      this.playTone(587.33, 0.14, 'sine', 0.2, 0, 880);
    } else {
      this.playTone(440, 0.12, 'triangle', 0.14, 0, 310);
    }
  }

  public playWin(): void {
    if (!this.sfxEnabled) return;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.09, 0.18, 0.27, 0.42, 0.52];
    const durs = [0.14, 0.14, 0.14, 0.22, 0.14, 0.45];
    fanfare.forEach((freq, i) => {
      this.playTone(freq, durs[i], i === 5 ? 'triangle' : 'sine', 0.25, times[i]);
    });
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Cheerful C-major pentatonic island marimba arpeggio (16 steps)
    const melody = [
      523.25, 659.25, 783.99, 659.25,
      587.33, 698.46, 880.0, 698.46,
      523.25, 659.25, 783.99, 1046.5,
      880.0, 783.99, 659.25, 587.33,
    ];
    const bass = [
      261.63, 0, 196.0, 0,
      220.0, 0, 174.61, 0,
      261.63, 0, 196.0, 0,
      174.61, 0, 196.0, 0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.musicStep % melody.length;
      this.playTone(melody[step], 0.24, 'sine', 0.35, 0, undefined, true);
      if (bass[step] > 0) {
        this.playTone(bass[step], 0.36, 'triangle', 0.28, 0, undefined, true);
      }
      this.musicStep++;
    }, 340);
  }
}

export const soundEngine = new SoundEngine();
