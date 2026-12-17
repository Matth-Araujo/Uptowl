import { Howl, Howler } from 'howler';

export type AudioChannel = 'music' | 'ambient' | 'sfx' | 'ui';

export type ProceduralSfxId =
  | 'ui_click'
  | 'cash'
  | 'build_place'
  | 'build_error'
  | 'romance_up'
  | 'romance_down'
  | 'quest_complete'
  | 'door_chime'
  | 'car_start';

interface RegisteredSound {
  howl: Howl;
  channel: AudioChannel;
  baseVolume: number;
}

/**
 * AudioManager backed by Howler.js for external .mp3/.ogg files PLUS a clean
 * Web Audio procedural synth fallback so UI SFX, romance chimes, rain ambience
 * and speed-reactive car engine audio work immediately out of the box.
 */
export class AudioManager {
  private readonly sounds = new Map<string, RegisteredSound>();
  private readonly channelVolumes: Record<AudioChannel, number> = {
    music: 0.45,
    ambient: 0.55,
    sfx: 0.75,
    ui: 0.65,
  };
  private masterVolume = 0.75;
  private muted = false;

  // WebAudio synth context (lazily unlocked on first user gesture)
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  register(
    id: string,
    src: string[],
    channel: AudioChannel,
    options?: { loop?: boolean; volume?: number },
  ): void {
    if (this.sounds.has(id)) return;
    const baseVolume = options?.volume ?? 1;
    const howl = new Howl({
      src,
      loop: options?.loop ?? false,
      volume: this.computeEffectiveVolume(channel, baseVolume),
      preload: false,
      onloaderror: (_soundId, err) => {
        console.warn(`[AudioManager] Sound "${id}" unavailable:`, err);
      },
    });
    this.sounds.set(id, { howl, channel, baseVolume });
  }

  play(id: string): void {
    if (this.muted) return;
    const entry = this.sounds.get(id);
    if (!entry) return;
    if (entry.howl.state() === 'unloaded') {
      entry.howl.load();
    }
    entry.howl.volume(this.computeEffectiveVolume(entry.channel, entry.baseVolume));
    entry.howl.play();
  }

  stop(id: string): void {
    this.sounds.get(id)?.howl.stop();
  }

  /**
   * Plays either a registered Howler asset if provided, or the procedural Web Audio synth sound.
   * Safe no-op in headless/Node test environments.
   */
  playSfx(id: ProceduralSfxId): void {
    if (this.muted) return;
    if (this.sounds.has(id)) {
      this.play(id);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = this.computeEffectiveVolume('sfx', 0.16);
    if (vol <= 0.001) return;

    switch (id) {
      case 'ui_click':
        this.tone(ctx, 'sine', 640, 820, now, 0.06, vol * 0.5);
        break;
      case 'cash':
        this.tone(ctx, 'triangle', 880, 880, now, 0.08, vol * 0.7);
        this.tone(ctx, 'triangle', 1320, 1320, now + 0.07, 0.14, vol * 0.8);
        break;
      case 'build_place':
        this.tone(ctx, 'sine', 260, 420, now, 0.09, vol * 0.85);
        break;
      case 'build_error':
        this.tone(ctx, 'sawtooth', 190, 135, now, 0.14, vol * 0.6);
        break;
      case 'romance_up':
        this.tone(ctx, 'sine', 523.25, 523.25, now, 0.12, vol * 0.65);
        this.tone(ctx, 'sine', 659.25, 659.25, now + 0.08, 0.16, vol * 0.75);
        this.tone(ctx, 'sine', 783.99, 783.99, now + 0.16, 0.24, vol * 0.7);
        break;
      case 'romance_down':
        this.tone(ctx, 'triangle', 320, 230, now, 0.18, vol * 0.55);
        break;
      case 'quest_complete':
        this.tone(ctx, 'triangle', 523.25, 523.25, now, 0.12, vol * 0.75);
        this.tone(ctx, 'triangle', 659.25, 659.25, now + 0.1, 0.12, vol * 0.75);
        this.tone(ctx, 'triangle', 783.99, 783.99, now + 0.2, 0.14, vol * 0.8);
        this.tone(ctx, 'triangle', 1046.5, 1046.5, now + 0.3, 0.32, vol * 0.85);
        break;
      case 'door_chime':
        this.tone(ctx, 'sine', 740, 740, now, 0.12, vol * 0.5);
        this.tone(ctx, 'sine', 587, 587, now + 0.11, 0.18, vol * 0.45);
        break;
      case 'car_start':
        this.tone(ctx, 'sawtooth', 75, 165, now, 0.25, vol * 0.55);
        break;
    }
  }

  /**
   * Continuous subtle speed-reactive engine hum while driving (called at low frequency or 60Hz cheaply).
   */
  updateEngineSound(active: boolean, speedKmh: number): void {
    if (this.muted || !active) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.engineOsc || !this.engineGain) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.engineOsc = osc;
      this.engineGain = gain;
    }

    const freq = 58 + Math.min(180, speedKmh * 0.85);
    const targetGain = this.computeEffectiveVolume('sfx', 0.045 + Math.min(0.04, speedKmh * 0.00025));
    this.engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
  }

  /**
   * Continuous filtered rain ambience when weather === 'rain'.
   */
  updateRainSound(intensity: number): void {
    const active = !this.muted && intensity > 0.05;
    if (!active) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.rainSource || !this.rainGain) {
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.rainSource = source;
      this.rainGain = gain;
    }

    const targetGain = this.computeEffectiveVolume('ambient', 0.065 * Math.min(1, intensity));
    this.rainGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.25);
  }

  stopContinuousLoops(): void {
    this.updateEngineSound(false, 0);
    this.updateRainSound(0);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    Howler.volume(this.muted ? 0 : this.masterVolume);
    this.syncAllVolumes();
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  setChannelVolume(channel: AudioChannel, volume: number): void {
    this.channelVolumes[channel] = Math.max(0, Math.min(1, volume));
    this.syncAllVolumes();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
    if (muted) {
      this.stopContinuousLoops();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private computeEffectiveVolume(channel: AudioChannel, baseVolume: number): number {
    return this.masterVolume * this.channelVolumes[channel] * baseVolume;
  }

  private syncAllVolumes(): void {
    this.sounds.forEach((entry) => {
      entry.howl.volume(this.computeEffectiveVolume(entry.channel, entry.baseVolume));
    });
  }

  dispose(): void {
    this.stopContinuousLoops();
    this.engineOsc?.stop();
    this.rainSource?.stop();
    this.engineOsc = null;
    this.engineGain = null;
    this.rainSource = null;
    this.rainGain = null;
    void this.ctx?.close();
    this.ctx = null;

    this.sounds.forEach((entry) => entry.howl.unload());
    this.sounds.clear();
  }
}

export const audioManager = new AudioManager();
