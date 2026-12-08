import { describe, expect, it } from 'vitest';
import {
  PHASE_COOLDOWN_MS,
  PhaseManager,
  otherPhase,
  type PhaseManagerOptions,
} from '@/systems/PhaseManager';
import { insetRect, phaseRects, rectsOverlap, type Rect } from '@/utils/phaseGeometry';
import type { LevelDef } from '@/types';

const T = 32;

/** A noise block at tile (5, 5), a signal block at tile (10, 5). */
function manager(overrides: Partial<PhaseManagerOptions> = {}): PhaseManager {
  return new PhaseManager({
    blocks: {
      signal: [{ x: 10 * T, y: 5 * T, w: T, h: T }],
      noise: [{ x: 5 * T, y: 5 * T, w: T, h: T }],
    },
    ...overrides,
  });
}

/** A player-sized box (16x24) whose top-left sits at the given pixel. */
function body(x: number, y: number): Rect {
  return { x, y, w: 16, h: 24 };
}

const CLEAR = body(0, 0);

describe('PhaseManager', () => {
  it('starts in signal by default and honours `initial`', () => {
    expect(manager().phase).toBe('signal');
    expect(manager({ initial: 'noise' }).phase).toBe('noise');
  });

  it('toggles between signal and noise', () => {
    const phase = manager();
    expect(phase.tryFlip(1000, CLEAR)).toBe('flipped');
    expect(phase.phase).toBe('noise');
    expect(phase.tryFlip(2000, CLEAR)).toBe('flipped');
    expect(phase.phase).toBe('signal');
    expect(otherPhase('signal')).toBe('noise');
    expect(otherPhase('noise')).toBe('signal');
  });

  it('allows the very first flip at time 0', () => {
    expect(manager().tryFlip(0, CLEAR)).toBe('flipped');
  });

  it('enforces the cooldown between flips', () => {
    const phase = manager();
    phase.tryFlip(1000, CLEAR);
    expect(phase.tryFlip(1000 + PHASE_COOLDOWN_MS - 1, CLEAR)).toBe('cooldown');
    expect(phase.phase).toBe('noise');
    expect(phase.tryFlip(1000 + PHASE_COOLDOWN_MS, CLEAR)).toBe('flipped');
    expect(phase.phase).toBe('signal');
  });

  it('refuses a flip that would materialise a block inside the player', () => {
    const phase = manager(); // signal now; noise block at tile (5,5) would appear
    const inside = body(5 * T + 8, 5 * T + 4);
    expect(phase.wouldTrap(inside)).toBe(true);
    expect(phase.tryFlip(1000, inside)).toBe('blocked');
    expect(phase.phase).toBe('signal');
  });

  it('does not spend the cooldown on a refused flip', () => {
    const phase = manager();
    phase.tryFlip(1000, body(5 * T + 8, 5 * T + 4));
    expect(phase.tryFlip(1001, CLEAR)).toBe('flipped');
  });

  it('ignores blocks of the phase that is going away', () => {
    const phase = manager(); // signal block at tile (10,5) is solid now and vanishes on flip
    expect(phase.tryFlip(1000, body(10 * T + 8, 5 * T + 4))).toBe('flipped');
  });

  it('allows a flip while standing on or leaning against an incoming block', () => {
    const phase = manager();
    // feet exactly on the top edge of the noise block
    expect(phase.wouldTrap(body(5 * T + 8, 5 * T - 24))).toBe(false);
    // sunk 1px into it (Arcade separation jitter) is still tolerated
    expect(phase.wouldTrap(body(5 * T + 8, 5 * T - 23))).toBe(false);
    // flush against its left side
    expect(phase.wouldTrap(body(5 * T - 16, 5 * T))).toBe(false);
  });

  it('refuses once the overlap is clearly more than separation jitter', () => {
    const phase = manager();
    expect(phase.wouldTrap(body(5 * T + 8, 5 * T - 18))).toBe(true);
  });

  it('reset() forces a phase and clears the cooldown', () => {
    const phase = manager();
    phase.tryFlip(1000, CLEAR);
    phase.reset('signal');
    expect(phase.phase).toBe('signal');
    expect(phase.tryFlip(1001, CLEAR)).toBe('flipped');
  });
});

describe('phase geometry', () => {
  const level = {
    id: 't',
    world: 1,
    name: 't',
    playerStart: { x: 0, y: 0 },
    legend: { A: 'signal', B: 'noise', '#': 'solid' },
    map: ['AAA.A', '..BB.', '#####'],
    objects: [],
  } as LevelDef;

  it('merges each horizontal run of a phase into one rectangle', () => {
    expect(phaseRects(level, 'signal', T)).toEqual([
      { x: 0, y: 0, w: 3 * T, h: T },
      { x: 4 * T, y: 0, w: T, h: T },
    ]);
    expect(phaseRects(level, 'noise', T)).toEqual([{ x: 2 * T, y: T, w: 2 * T, h: T }]);
  });

  it('treats touching edges as non-overlapping', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    expect(rectsOverlap(a, { x: 10, y: 0, w: 10, h: 10 })).toBe(false);
    expect(rectsOverlap(a, { x: 0, y: 10, w: 10, h: 10 })).toBe(false);
    expect(rectsOverlap(a, { x: 9, y: 9, w: 10, h: 10 })).toBe(true);
  });

  it('insets without going negative', () => {
    expect(insetRect({ x: 0, y: 0, w: 10, h: 20 }, 2)).toEqual({ x: 2, y: 2, w: 6, h: 16 });
    expect(insetRect({ x: 0, y: 0, w: 2, h: 2 }, 5)).toEqual({ x: 1, y: 1, w: 0, h: 0 });
  });
});
