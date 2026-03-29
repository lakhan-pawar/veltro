/**
 * Veltro CrowdSoundEngine: Procedural Web Audio API for reactive stadium sounds.
 * Synthesizes crowd roars, slow-motion rumbles, and celebration stingers
 * with zero external audio dependencies.
 */
export class CrowdSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    if (typeof window === "undefined") return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    
    // Generate pink noise texture for reusable crowd synthesis
    this.noiseBuffer = this.generatePinkNoise(this.ctx, 3);
  }

  /**
   * Resumes the AudioContext to handle browser/iOS "user-gesture" restrictions.
   * Synchronous call for iOS Safari compatibility - must be called directly in event handler.
   */
  resume(): void {
    if (this.ctx?.state === "suspended") {
      this.ctx.resume();
    }
  }

  setVolume(volume: number): void {
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(volume, this.ctx!.currentTime, 0.1);
  }

  /**
   * Generates a crowd roar scaled by goal quality (xG).
   * Low xG = Spectacular "Worldie" (Louder burst, longer tail)
   * High xG = Routine "Tap-in" (Standard roar, shorter tail)
   */
  playGoalRoar(xG: number, importance: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    // Fallback: ensure AudioContext is running before playback
    if (this.ctx.state === "suspended") {
      this.resume();
    }

    const startTime = this.ctx.currentTime;
    
    // Configuration based on xG spectactularity
    let duration = 5;
    let volumeScale = 1;
    let pitchRise = 20;

    if (xG < 0.15) { // SPECTACULAR
      duration = 8;
      volumeScale = 1.4;
      pitchRise = 60;
    } else if (xG > 0.6) { // ROUTINE
      duration = 3.5;
      volumeScale = 0.8;
      pitchRise = 10;
    }

    const totalDuration = duration * (0.8 + importance * 0.4);
    const gain = volumeScale * (0.8 + importance * 0.4);

    // 1. FUNDAMENTAL ROAR (Oscillator)
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(120, startTime);
    osc.frequency.exponentialRampToValueAtTime(120 + pitchRise, startTime + 1.5);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(400, startTime);
    filter.frequency.exponentialRampToValueAtTime(1200, startTime + 1.0);
    filter.Q.value = 1.5;

    oscGain.gain.setValueAtTime(0, startTime);
    oscGain.gain.linearRampToValueAtTime(gain * 0.2, startTime + 0.1);
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + totalDuration);

    osc.connect(filter);
    filter.connect(oscGain);
    oscGain.connect(this.masterGain);

    osc.start(startTime);
    osc.stop(startTime + totalDuration);

    // 2. CROWD TEXTURE (Pink Noise)
    const noise = this.ctx.createBufferSource();
    const noiseGain = this.ctx.createGain();
    const noiseFilter = this.ctx.createBiquadFilter();

    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    noiseFilter.type = "bandpass";
    noiseFilter.frequency.setValueAtTime(600, startTime);
    noiseFilter.frequency.exponentialRampToValueAtTime(3000, startTime + 0.15);
    noiseFilter.Q.value = 0.8;

    noiseGain.gain.setValueAtTime(0, startTime);
    noiseGain.gain.linearRampToValueAtTime(gain * 0.4, startTime + 0.1);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + totalDuration);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);

    noise.start(startTime);
    noise.stop(startTime + totalDuration);
  }

  /**
   * Deep slow-motion rumble + high shimmer cue.
   */
  playSlowMo(durationMs: number): void {
    if (!this.ctx || !this.masterGain) return;

    // Fallback: ensure AudioContext is running before playback
    if (this.ctx.state === "suspended") {
      this.resume();
    }

    const startTime = this.ctx.currentTime;
    const durSec = durationMs / 1000;

    // A. DEEP RUMBLE (60Hz)
    const rumble = this.ctx.createOscillator();
    const rumbleGain = this.ctx.createGain();
    rumble.frequency.setValueAtTime(60, startTime);
    rumbleGain.gain.setValueAtTime(0, startTime);
    rumbleGain.gain.exponentialRampToValueAtTime(0.3, startTime + 0.5);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, startTime + durSec);

    rumble.connect(rumbleGain);
    rumbleGain.connect(this.masterGain);
    rumble.start();
    rumble.stop(startTime + durSec);

    // B. HIGH SHIMMER (4000Hz)
    const shimmer = this.ctx.createOscillator();
    const shimmerGain = this.ctx.createGain();
    shimmer.type = "sine";
    shimmer.frequency.setValueAtTime(4000, startTime);
    shimmerGain.gain.setValueAtTime(0.05, startTime);
    shimmerGain.gain.exponentialRampToValueAtTime(0.001, startTime + durSec);

    shimmer.connect(shimmerGain);
    shimmerGain.connect(this.masterGain);
    shimmer.start();
    shimmer.stop(startTime + durSec);
  }

  /**
   * Ascending celebration stinger using FM synthesis.
   */
  playCelebration(): void {
    if (!this.ctx || !this.masterGain) return;

    // Fallback: ensure AudioContext is running before playback
    if (this.ctx.state === "suspended") {
      this.resume();
    }

    const now = this.ctx.currentTime;
    
    const playNote = (freq: number, offset: number) => {
      const carrier = this.ctx!.createOscillator();
      const modulator = this.ctx!.createOscillator();
      const modGain = this.ctx!.createGain();
      const env = this.ctx!.createGain();

      carrier.frequency.setValueAtTime(freq, now + offset);
      modulator.frequency.setValueAtTime(freq * 2, now + offset);
      modGain.gain.setValueAtTime(freq * 2.0, now + offset);

      env.gain.setValueAtTime(0, now + offset);
      env.gain.linearRampToValueAtTime(0.1, now + offset + 0.1);
      env.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.8);

      modulator.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(env);
      env.connect(this.masterGain!);

      carrier.start(now + offset);
      modulator.start(now + offset);
      carrier.stop(now + offset + 0.8);
      modulator.stop(now + offset + 0.8);
    };

    playNote(220, 0);       // Root
    playNote(220 * 1.25, 0.2); // Major Third
    playNote(220 * 1.5, 0.4);  // Fifth
  }

  /**
   * Internal generator for pink noise buffer.
   */
  private generatePinkNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const bufferSize = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0, b1, b2, b3, b4, b5, b6;
    b0 = b1 = b2 = b3 = b4 = b5 = b6 = 0.0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      data[i] *= 0.11; // normalization
      b6 = white * 0.115926;
    }
    return buffer;
  }
}
