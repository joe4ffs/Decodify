/**
 * Synthesised sound effects. No audio files: every sound is a few oscillators
 * and a noise burst built with WebAudio at play time, so there is nothing to
 * load, nothing to license, and nothing that can 404.
 *
 * Safe everywhere:
 *  - no AudioContext (Node, tests, old browsers): every call is a no-op;
 *  - before the first key/click (autoplay policy): calls are dropped;
 *  - muted (`M`, persisted): calls are dropped.
 */

import { bus } from '@/core/EventBus';

export type SfxName =
  | 'flipSignal'
  | 'flipNoise'
  | 'deny'
  | 'jump'
  | 'shard'
  | 'secret'
  | 'death'
  | 'checkpoint'
  | 'win'
  | 'blip';

export const MUTE_KEY = 'decodify.muted.v1';
const MASTER_VOLUME = 0.22;

/** Minimal storage so the mute setting is testable in Node. */
export interface MuteStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The persisted mute flag, separate from the audio graph so it can be unit tested. */
export class MuteSetting {
  private value: boolean;

  constructor(private storage: MuteStorage | null) {
    let stored: string | null = null;
    try {
      stored = storage?.getItem(MUTE_KEY) ?? null;
    } catch {
      stored = null;
    }
    this.value = stored === '1';
  }

  get muted(): boolean {
    return this.value;
  }

  toggle(): boolean {
    this.value = !this.value;
    try {
      this.storage?.setItem(MUTE_KEY, this.value ? '1' : '0');
    } catch {
      // Private mode: the setting lasts for this session only.
    }
    return this.value;
  }
}

type Wave = OscillatorType;

class Synth {
  readonly mute: MuteSetting;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  constructor() {
    const hasWindow = typeof window !== 'undefined';
    let storage: MuteStorage | null = null;
    try {
      storage = hasWindow ? window.localStorage : null;
    } catch {
      storage = null;
    }
    this.mute = new MuteSetting(storage);
    if (!hasWindow) return;
    const unlock = () => this.unlock();
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('pointerdown', unlock, { once: true });
    // M mutes everywhere: title, menus and gameplay.
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'KeyM' || event.repeat) return;
      const muted = this.toggleMute();
      bus.emit('toast', { text: muted ? 'Sound off  (M)' : 'Sound on  (M)' });
    });
  }

  get muted(): boolean {
    return this.mute.muted;
  }

  /** The audio graph, once unlocked by a key or click (for the music); null before. */
  get output(): { ctx: AudioContext; master: GainNode } | null {
    return this.ctx && this.master ? { ctx: this.ctx, master: this.master } : null;
  }

  toggleMute(): boolean {
    const muted = this.mute.toggle();
    if (!muted) this.play('blip');
    return muted;
  }

  play(name: SfxName): void {
    if (this.mute.muted || !this.ctx || !this.master) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const t = this.ctx.currentTime + 0.005;

    switch (name) {
      case 'flipSignal':
        this.tone(t, 330, 990, 0.09, 'square', 0.35);
        this.tone(t + 0.03, 660, 1320, 0.07, 'triangle', 0.3);
        break;
      case 'flipNoise':
        this.tone(t, 990, 280, 0.1, 'sawtooth', 0.28);
        this.noise(t, 0.06, 0.18, 2400);
        break;
      case 'deny':
        this.tone(t, 110, 90, 0.07, 'sawtooth', 0.4);
        this.tone(t + 0.09, 110, 90, 0.07, 'sawtooth', 0.4);
        break;
      case 'jump':
        this.tone(t, 280, 560, 0.08, 'square', 0.14);
        break;
      case 'shard':
        this.tone(t, 988, 988, 0.05, 'triangle', 0.3);
        this.tone(t + 0.05, 1319, 1319, 0.08, 'triangle', 0.3);
        break;
      case 'secret':
        [659, 880, 1109, 1319, 1760].forEach((f, i) =>
          this.tone(t + i * 0.06, f, f, 0.1, i % 2 ? 'square' : 'triangle', 0.25),
        );
        break;
      case 'death':
        this.noise(t, 0.28, 0.4, 1800);
        this.tone(t, 420, 50, 0.32, 'sawtooth', 0.32);
        break;
      case 'checkpoint':
        [523, 659, 784].forEach((f, i) => this.tone(t + i * 0.07, f, f, 0.12, 'triangle', 0.3));
        break;
      case 'win':
        [523, 659, 784, 1047, 1319].forEach((f, i) =>
          this.tone(t + i * 0.08, f, f, 0.16, 'square', 0.18),
        );
        break;
      case 'blip':
        this.tone(t, 660, 660, 0.04, 'square', 0.15);
        break;
    }
  }

  private unlock(): void {
    if (this.ctx) return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER_VOLUME;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  /** One oscillator with a fast attack and exponential release, optionally sliding pitch. */
  private tone(at: number, from: number, to: number, dur: number, wave: Wave, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(this.master!);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  /** A filtered white-noise burst: the "static" in every NOISE and death sound. */
  private noise(at: number, dur: number, vol: number, cutoff: number): void {
    const ctx = this.ctx!;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    source.connect(filter).connect(gain).connect(this.master!);
    source.start(at);
    source.stop(at + dur + 0.02);
  }
}

export const sfx = new Synth();
