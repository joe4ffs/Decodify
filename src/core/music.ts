/**
 * Synthesised background music: a 4-bar loop played by a look-ahead step
 * sequencer on the same WebAudio graph as the sound effects. No audio files.
 *
 * The loop follows the Cipher Phase: SIGNAL is bright (open filter, soft
 * triangle arpeggio), NOISE is dark and gritty (closed filter, square waves).
 *
 * Safe everywhere, like `sfx`:
 *  - no window / no AudioContext (Node, tests): every call is a no-op;
 *  - before the first key or click: nothing plays until audio is unlocked;
 *  - muted (`M`): the loop keeps time silently and resumes in step.
 */

import { sfx } from './sfx';
import type { Phase } from '@/types';

export const BPM = 112;
export const STEPS_PER_BAR = 16;
const STEP_SEC = 60 / BPM / 4;
/** How far ahead notes are scheduled, and how often the scheduler runs. */
const LOOKAHEAD_SEC = 0.12;
const TICK_MS = 25;
/** Relative to the sfx master volume. Music sits under the effects. */
const MUSIC_VOLUME = 0.45;
const DUCKED_VOLUME = 0.15;

/** Am – F – C – G: bass roots (octave 2) and arpeggio chord tones (octave 4). */
const BARS: ReadonlyArray<{ root: number; chord: readonly number[] }> = [
  { root: 110.0, chord: [440.0, 523.25, 659.25] },
  { root: 87.31, chord: [349.23, 440.0, 523.25] },
  { root: 130.81, chord: [523.25, 659.25, 783.99] },
  { root: 98.0, chord: [392.0, 493.88, 587.33] },
];
export const MUSIC_BARS = BARS.length;

const ARP_STEPS = [0, 3, 6, 8, 11, 14];

export type MusicVoice = 'kick' | 'bass' | 'arp' | 'hat';
export interface MusicEvent {
  voice: MusicVoice;
  /** Hz; 0 for unpitched voices. */
  freq: number;
}

/** The notes for one 16th-note step of the loop. Pure, so it can be unit tested. */
export function musicStep(bar: number, step: number): MusicEvent[] {
  const { root, chord } = BARS[((bar % BARS.length) + BARS.length) % BARS.length]!;
  const events: MusicEvent[] = [];
  if (step % 8 === 0) events.push({ voice: 'kick', freq: 0 });
  if (step % 2 === 0) events.push({ voice: 'bass', freq: step % 4 === 2 ? root * 2 : root });
  const arp = ARP_STEPS.indexOf(step);
  if (arp >= 0) events.push({ voice: 'arp', freq: chord[arp % chord.length]! });
  if (step % 4 === 2) events.push({ voice: 'hat', freq: 0 });
  return events;
}

/** How each phase colours the loop. */
export const PHASE_TONE: Record<
  Phase,
  { cutoff: number; arpWave: OscillatorType; bassWave: OscillatorType }
> = {
  signal: { cutoff: 1500, arpWave: 'triangle', bassWave: 'sawtooth' },
  noise: { cutoff: 480, arpWave: 'square', bassWave: 'square' },
};

class Music {
  private timer: ReturnType<typeof setInterval> | null = null;
  private phase: Phase = 'signal';
  private ducked = false;
  private bar = 0;
  private step = 0;
  private nextTime = 0;
  private ctx: AudioContext | null = null;
  /** Pitched voices go through the phase filter; drums skip it. */
  private filter: BiquadFilterNode | null = null;
  private out: GainNode | null = null;

  get playing(): boolean {
    return this.timer !== null;
  }

  /** Start the loop if it is not already running (respawns keep it going). */
  start(phase: Phase): void {
    this.setPhase(phase);
    if (this.timer !== null || typeof window === 'undefined') return;
    this.bar = 0;
    this.step = 0;
    this.nextTime = 0;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  /** Stop and fade out (menus, results). */
  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
  }

  setPhase(phase: Phase): void {
    this.phase = phase;
    if (this.ctx && this.filter) {
      this.filter.frequency.setTargetAtTime(PHASE_TONE[phase].cutoff, this.ctx.currentTime, 0.08);
    }
  }

  /** Quieter while the pause menu is open. */
  setDucked(ducked: boolean): void {
    this.ducked = ducked;
  }

  private ensureGraph(): boolean {
    const output = sfx.output;
    if (!output) return false;
    if (this.ctx === output.ctx) return true;
    this.ctx = output.ctx;
    this.out = this.ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(output.master);
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = 5;
    this.filter.frequency.value = PHASE_TONE[this.phase].cutoff;
    this.filter.connect(this.out);
    return true;
  }

  private tick(): void {
    if (!this.ensureGraph()) return;
    const ctx = this.ctx!;
    if (ctx.state !== 'running') return;

    const level = sfx.muted ? 0 : this.ducked ? DUCKED_VOLUME : MUSIC_VOLUME;
    this.out!.gain.setTargetAtTime(level, ctx.currentTime, 0.05);

    // After a background tab (timers throttled), skip ahead instead of
    // firing every missed note at once.
    if (this.nextTime < ctx.currentTime - 0.05) this.nextTime = ctx.currentTime + 0.05;

    while (this.nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
      if (!sfx.muted) {
        for (const event of musicStep(this.bar, this.step)) this.voice(event, this.nextTime);
      }
      this.nextTime += STEP_SEC;
      this.step += 1;
      if (this.step === STEPS_PER_BAR) {
        this.step = 0;
        this.bar = (this.bar + 1) % BARS.length;
      }
    }
  }

  private voice(event: MusicEvent, at: number): void {
    const ctx = this.ctx!;
    const tone = PHASE_TONE[this.phase];
    switch (event.voice) {
      case 'kick':
        this.osc(at, 150, 42, 0.16, 'sine', 0.9, this.out!);
        break;
      case 'bass':
        this.osc(at, event.freq, event.freq, STEP_SEC * 0.9, tone.bassWave, 0.32, this.filter!);
        break;
      case 'arp':
        this.osc(at, event.freq, event.freq, STEP_SEC * 1.6, tone.arpWave, 0.1, this.filter!);
        break;
      case 'hat': {
        const length = Math.floor(ctx.sampleRate * 0.03);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const high = ctx.createBiquadFilter();
        high.type = 'highpass';
        high.frequency.value = 7000;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.12, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
        source.connect(high).connect(gain).connect(this.out!);
        source.start(at);
        source.stop(at + 0.05);
        break;
      }
    }
  }

  private osc(
    at: number,
    from: number,
    to: number,
    dur: number,
    wave: OscillatorType,
    vol: number,
    into: AudioNode,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(into);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }
}

export const music = new Music();
