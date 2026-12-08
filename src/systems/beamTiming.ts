/**
 * Firewall Beam timing, as a pure function of time. No Phaser, fully testable.
 *
 * One cycle is `offMs` of safety followed by `onMs` of beam. The last `warnMs`
 * of the off window is the telegraph (flicker), so the player always gets a
 * warning before a beam turns on:
 *
 *   |------- off -------|-- warn --|=========== on ===========|
 *   0                offMs-warnMs offMs                   offMs+onMs
 *
 * `offsetMs` shifts the cycle so neighbouring beams can ripple.
 */

export type BeamState = 'off' | 'warn' | 'on';

export interface BeamTiming {
  onMs: number;
  offMs: number;
  warnMs: number;
  offsetMs: number;
}

export const BEAM_DEFAULTS: BeamTiming = {
  onMs: 1200,
  offMs: 1600,
  warnMs: 500,
  offsetMs: 0,
};

/** Shortest on/off window we accept, so a typo cannot make a strobe. */
export const BEAM_MIN_WINDOW_MS = 100;

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * Build safe timing from untrusted level JSON. Missing or broken values use
 * the defaults; windows are clamped so the cycle always has a real off phase
 * and the warning always fits inside it. `slow` stretches the cycle (assist).
 */
export function beamTiming(raw: Record<string, unknown>, slow = 1): BeamTiming {
  const scale = slow > 0 ? slow : 1;
  const onMs = Math.max(BEAM_MIN_WINDOW_MS, num(raw.onMs, BEAM_DEFAULTS.onMs));
  const offMs = Math.max(BEAM_MIN_WINDOW_MS, num(raw.offMs, BEAM_DEFAULTS.offMs)) * scale;
  const warnMs = Math.min(offMs, Math.max(0, num(raw.warnMs, BEAM_DEFAULTS.warnMs) * scale));
  const offsetMs = num(raw.offsetMs, BEAM_DEFAULTS.offsetMs) * scale;
  return { onMs, offMs, warnMs, offsetMs };
}

/** Where in the cycle we are at time `t` (ms since the level (re)started). */
export function beamState(t: number, timing: BeamTiming): BeamState {
  const period = timing.onMs + timing.offMs;
  if (period <= 0) return 'off';
  const p = (((t + timing.offsetMs) % period) + period) % period;
  if (p < timing.offMs - timing.warnMs) return 'off';
  if (p < timing.offMs) return 'warn';
  return 'on';
}
