// Procedural Web Audio API synthesizer for crisp cozy snow-plowing sound effects

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastCrunchTime = 0;
  private lastChimeTime = 0;
  private lastBumpTime = 0;

  // Continuous filtered scrape & drift nodes
  private scrapeGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.scrapeGain && this.engineGain) {
      const now = this.ctx.currentTime;
      if (muted) {
        this.scrapeGain.gain.setTargetAtTime(0, now, 0.04);
        this.engineGain.gain.setTargetAtTime(0, now, 0.04);
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
      this.initContinuousLoops();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Blend crisp white noise with slightly warmer pink-ish filtering
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = white * 0.55 + lastOut * 1.4;
    }
    this.noiseBuffer = buffer;
  }

  private initContinuousLoops(): void {
    if (!this.ctx || !this.noiseBuffer) return;

    // Snow slide / drift hiss loop
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.scrapeFilter = filter;
    this.scrapeGain = gain;

    // Gentle cozy electric-hybrid hum
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 65;

    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 260;

    const engGain = this.ctx.createGain();
    engGain.gain.value = 0;

    osc.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(this.ctx.destination);
    osc.start();

    this.engineOsc = osc;
    this.engineGain = engGain;
  }

  public updateContinuous(
    active: boolean,
    speedRatio: number,
    isDrifting: boolean,
    isBoosting: boolean,
    plowingRate: number,
  ): void {
    if (!this.ctx || !this.scrapeGain || !this.scrapeFilter || !this.engineGain || !this.engineOsc) {
      return;
    }
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const clampedSpeed = Math.min(1.4, Math.max(0, speedRatio));
    const targetEngFreq = 58 + clampedSpeed * 64 + (isBoosting ? 28 : 0);
    const targetEngVol = 0.014 + clampedSpeed * 0.022 + (isBoosting ? 0.015 : 0);

    this.engineOsc.frequency.setTargetAtTime(targetEngFreq, now, 0.08);
    this.engineGain.gain.setTargetAtTime(targetEngVol, now, 0.08);

    const scrapeLevel = Math.min(
      0.085,
      (isDrifting ? 0.036 * clampedSpeed : 0.008 * clampedSpeed) + plowingRate * 0.04,
    );
    const scrapeFreq = isDrifting ? 1850 + clampedSpeed * 900 : 950 + plowingRate * 750;
    this.scrapeFilter.frequency.setTargetAtTime(scrapeFreq, now, 0.06);
    this.scrapeGain.gain.setTargetAtTime(scrapeLevel, now, 0.05);
  }

  public playSnowCrunch(intensity = 1, isDeep = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrunchTime < 0.042) return;
    this.lastCrunchTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = isDeep ? 0.72 + Math.random() * 0.16 : 0.95 + Math.random() * 0.35;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isDeep ? 780 : 1650 + Math.random() * 550, now);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const peak = Math.min(0.11, 0.038 * intensity);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    const offset = Math.random() * 0.8;
    src.start(now, offset, 0.1);
  }

  public playComboChime(multiplier: number, isGolden = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!isGolden && now - this.lastChimeTime < 0.09) return;
    this.lastChimeTime = now;

    // Cozy major pentatonic scale ascending with multiplier
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.min(pentatonic.length - 1, Math.max(0, Math.floor(multiplier) - 1));
    const freq = pentatonic[idx];

    const osc = this.ctx.createOscillator();
    osc.type = isGolden ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (isGolden) {
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.14);
    }

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(isGolden ? 0.11 : 0.075, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + (isGolden ? 0.34 : 0.22));

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.28;

    osc.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.36);
    osc2.stop(now + 0.36);
  }

  public playBoost(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playBump(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBumpTime < 0.16) return;
    this.lastBumpTime = now;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playUpgradePurchase(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Crisp mechanical click + warm celebratory chord
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playRoundComplete(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.085;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.1, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playCoinPickup(comboMult = 1): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const pitchBoost = 1 + Math.min(0.35, (comboMult - 1) * 0.045);
    const notes = [880 * pitchBoost, 1318.5 * pitchBoost];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.1, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playHorn(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Cozy dual-tone snowplow air horn
    [293.66, 369.99].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.025);
      gain.gain.setValueAtTime(0.065, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });
  }

  public playClick(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }
}

export const soundEngine = new SoundEngine();
