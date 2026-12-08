import { describe, expect, it } from 'vitest';
import { BEAM_DEFAULTS, BEAM_MIN_WINDOW_MS, beamState, beamTiming } from '@/systems/beamTiming';

const timing = { onMs: 1000, offMs: 1500, warnMs: 500, offsetMs: 0 };

describe('beamState', () => {
  it('cycles off -> warn -> on -> off', () => {
    expect(beamState(0, timing)).toBe('off');
    expect(beamState(999, timing)).toBe('off');
    expect(beamState(1000, timing)).toBe('warn');
    expect(beamState(1499, timing)).toBe('warn');
    expect(beamState(1500, timing)).toBe('on');
    expect(beamState(2499, timing)).toBe('on');
    expect(beamState(2500, timing)).toBe('off');
  });

  it('always warns before turning on', () => {
    let previous = beamState(0, timing);
    for (let t = 1; t < 10_000; t++) {
      const state = beamState(t, timing);
      if (state === 'on' && previous !== 'on') expect(previous).toBe('warn');
      previous = state;
    }
  });

  it('shifts the cycle by offsetMs, including negative offsets', () => {
    expect(beamState(0, { ...timing, offsetMs: 1500 })).toBe('on');
    expect(beamState(0, { ...timing, offsetMs: -1000 })).toBe('on');
  });

  it('is deterministic: the same time gives the same state (respawns replay it)', () => {
    expect(beamState(1234, timing)).toBe(beamState(1234, timing));
    expect(beamState(1234, timing)).toBe(beamState(1234 + 2500 * 7, timing));
  });
});

describe('beamTiming (from level JSON)', () => {
  it('uses defaults for missing or broken fields', () => {
    expect(beamTiming({})).toEqual(BEAM_DEFAULTS);
    expect(beamTiming({ onMs: 'fast', offMs: Number.NaN })).toEqual(BEAM_DEFAULTS);
  });

  it('clamps tiny windows so a typo cannot make a strobe', () => {
    const t = beamTiming({ onMs: 1, offMs: 0 });
    expect(t.onMs).toBe(BEAM_MIN_WINDOW_MS);
    expect(t.offMs).toBe(BEAM_MIN_WINDOW_MS);
  });

  it('keeps the warning inside the off window', () => {
    expect(beamTiming({ offMs: 400, warnMs: 900 }).warnMs).toBe(400);
    expect(beamTiming({ warnMs: -50 }).warnMs).toBe(0);
  });

  it('stretches the safe window and warning when slowed (assist)', () => {
    const slow = beamTiming({ onMs: 1000, offMs: 1000, warnMs: 300, offsetMs: 200 }, 1.5);
    expect(slow).toEqual({ onMs: 1000, offMs: 1500, warnMs: 450, offsetMs: 300 });
  });
});
