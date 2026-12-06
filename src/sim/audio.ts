import type { PowertrainType } from './vehicles';

/**
 * Lightweight zero-asset Web Audio API automotive sound synthesizer.
 * Lazily creates AudioContext only after a user gesture so zero console warnings occur.
 */
export class DrivingAudio {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;
  private running = false;
  private currentPowertrain: PowertrainType = 'hybrid';
  private lastBlinkerTick = 0;
  private lastBellTick = 0;

  unlock(): void {
    this.unlocked = true;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(mute || !this.running ? 0 : 0.04, this.ctx.currentTime, 0.06);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || !this.unlocked || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playClick(freq = 720, duration = 0.045, gainPeak = 0.09): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + duration);
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playDoorLock(): void {
    this.playClick(160, 0.08, 0.14);
    setTimeout(() => this.playClick(290, 0.05, 0.09), 55);
  }

  playSeatbelt(): void {
    this.playClick(1450, 0.04, 0.08);
    setTimeout(() => this.playClick(1980, 0.05, 0.09), 50);
  }

  playIgnitionStart(powertrain: PowertrainType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.currentPowertrain = powertrain;
    const now = ctx.currentTime;

    if (powertrain === 'hybrid') {
      // Prius-style clean ascending READY chime
      const notes = [659.25, 880, 1174.66];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.09);
        gain.gain.setValueAtTime(0.001, now + idx * 0.09);
        gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.24);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.26);
      });
    } else {
      // Petrol / Diesel starter crank pulses
      const baseFreq = powertrain === 'diesel' ? 54 : 88;
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.13;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.linearRampToValueAtTime(baseFreq * 1.45, t + 0.09);
        gain.gain.setValueAtTime(0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.005, t + 0.11);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
      }
    }

    this.startEngineLoop(powertrain);
  }

  playAirBrakeHiss(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duration = 0.24;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();
  }

  playHorn(powertrain: PowertrainType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = powertrain === 'diesel' ? [185, 233] : [415, 523];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = powertrain === 'diesel' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  playCurbBump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playSuccessChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      gain.gain.setValueAtTime(0.08, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.27);
    });
  }

  private startEngineLoop(powertrain: PowertrainType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopEngineLoop();
    this.running = true;
    this.currentPowertrain = powertrain;

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = powertrain === 'hybrid' ? 'sine' : 'sawtooth';
    sub.type = 'triangle';
    filter.type = 'lowpass';
    filter.frequency.value = powertrain === 'diesel' ? 190 : powertrain === 'hybrid' ? 520 : 280;

    const idleFreq = powertrain === 'diesel' ? 38 : powertrain === 'hybrid' ? 180 : 62;
    osc.frequency.value = idleFreq;
    sub.frequency.value = idleFreq * 0.5;
    gain.gain.value = this.muted ? 0 : powertrain === 'hybrid' ? 0.005 : 0.032;

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain).connect(ctx.destination);
    osc.start();
    sub.start();

    this.engineOsc = osc;
    this.engineSubOsc = sub;
    this.engineFilter = filter;
    this.engineGain = gain;
  }

  stopEngineLoop(): void {
    this.running = false;
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
    } catch {
      // already stopped
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
  }

  updateContinuous(
    engineOn: boolean,
    powertrain: PowertrainType,
    speedMs: number,
    throttle: number,
    blinkerOn: boolean,
    railroadBellNearby: boolean,
    nowSec: number
  ): void {
    if (!engineOn || this.muted) {
      if (this.running) this.stopEngineLoop();
    } else if (!this.running && this.unlocked) {
      this.startEngineLoop(powertrain);
    }

    if (this.running && this.ctx && this.engineOsc && this.engineSubOsc && this.engineGain && this.engineFilter) {
      const absSpeed = Math.abs(speedMs);
      const t = this.ctx.currentTime;
      if (this.currentPowertrain === 'hybrid') {
        // Prius EV soft electric hum rises smoothly with speed
        const f = 190 + absSpeed * 28;
        this.engineOsc.frequency.setTargetAtTime(f, t, 0.08);
        this.engineSubOsc.frequency.setTargetAtTime(f * 0.5, t, 0.08);
        const vol = absSpeed > 0.2 ? Math.min(0.032, 0.006 + absSpeed * 0.002) : 0.002;
        this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
      } else if (this.currentPowertrain === 'diesel') {
        const f = 38 + absSpeed * 5.2 + throttle * 16;
        this.engineOsc.frequency.setTargetAtTime(f, t, 0.07);
        this.engineSubOsc.frequency.setTargetAtTime(f * 0.5, t, 0.07);
        this.engineFilter.frequency.setTargetAtTime(180 + absSpeed * 24 + throttle * 90, t, 0.07);
        this.engineGain.gain.setTargetAtTime(0.038 + throttle * 0.02, t, 0.08);
      } else {
        const f = 60 + absSpeed * 8.5 + throttle * 22;
        this.engineOsc.frequency.setTargetAtTime(f, t, 0.06);
        this.engineSubOsc.frequency.setTargetAtTime(f * 0.5, t, 0.06);
        this.engineFilter.frequency.setTargetAtTime(240 + absSpeed * 32 + throttle * 120, t, 0.06);
        this.engineGain.gain.setTargetAtTime(0.025 + throttle * 0.018, t, 0.08);
      }
    }

    // Turn signal relay click every 0.42s
    if (blinkerOn && !this.muted && this.ctx && nowSec - this.lastBlinkerTick > 0.42) {
      this.lastBlinkerTick = nowSec;
      const hi = Math.floor(nowSec / 0.42) % 2 === 0;
      this.playClick(hi ? 1180 : 880, 0.025, 0.045);
    }

    // Japanese railroad crossing bell ("kan-kan-kan") every 0.52s when nearby
    if (railroadBellNearby && !this.muted && this.ctx && nowSec - this.lastBellTick > 0.52) {
      this.lastBellTick = nowSec;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(940, now);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }
}
