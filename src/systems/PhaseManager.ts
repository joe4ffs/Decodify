import { insetRect, rectsOverlap, type Rect } from '../utils/phaseGeometry';
import type { Phase } from '../types';

/** Minimum time between two flips, ms. Stops mashing from strobing the world. */
export const PHASE_COOLDOWN_MS = 150;

/**
 * How far (px) a block may already intrude into the player before a flip is
 * refused. Arcade separation can leave bodies a fraction of a pixel inside a
 * neighbour, so an exact test would refuse flips while merely standing on or
 * leaning against a block.
 */
export const PHASE_OVERLAP_TOLERANCE = 2;

export type FlipResult = 'flipped' | 'cooldown' | 'blocked';

export function otherPhase(phase: Phase): Phase {
  return phase === 'signal' ? 'noise' : 'signal';
}

export interface PhaseManagerOptions {
  /** Phase at level start. Defaults to `signal`. */
  initial?: Phase;
  /** Collision rectangles of each phase's blocks (see `phaseRects`). */
  blocks: Record<Phase, Rect[]>;
  cooldownMs?: number;
}

/**
 * The Cipher Phase rules, with no Phaser dependency so they can be unit tested.
 *
 * The rule that keeps the mechanic fair: a flip is **refused** when any block
 * of the incoming phase would materialise inside the player. The player is
 * never moved and can never end up embedded in a wall; they just step away
 * and flip again.
 *
 * One instance per GameScene run, so a restart can never leak phase state.
 */
export class PhaseManager {
  private current: Phase;
  private lastFlipAt = Number.NEGATIVE_INFINITY;
  private readonly blocks: Record<Phase, Rect[]>;
  private readonly cooldownMs: number;

  constructor(options: PhaseManagerOptions) {
    this.current = options.initial ?? 'signal';
    this.blocks = options.blocks;
    this.cooldownMs = options.cooldownMs ?? PHASE_COOLDOWN_MS;
  }

  get phase(): Phase {
    return this.current;
  }

  /** Is the cooldown over at time `now` (ms)? */
  ready(now: number): boolean {
    return now - this.lastFlipAt >= this.cooldownMs;
  }

  /** Would flipping right now materialise a block inside `body`? */
  wouldTrap(body: Rect): boolean {
    const probe = insetRect(body, PHASE_OVERLAP_TOLERANCE);
    return this.blocks[otherPhase(this.current)].some((block) => rectsOverlap(probe, block));
  }

  /**
   * Try to flip. `body` is the player's collision box in pixels.
   *
   * - `cooldown`: pressed too soon after the last flip; nothing happens.
   * - `blocked`: a block would appear inside the player; nothing happens, and
   *   the cooldown is **not** spent so a retry one frame later works.
   * - `flipped`: the phase changed.
   */
  tryFlip(now: number, body: Rect): FlipResult {
    if (!this.ready(now)) return 'cooldown';
    if (this.wouldTrap(body)) return 'blocked';
    this.current = otherPhase(this.current);
    this.lastFlipAt = now;
    return 'flipped';
  }

  /** Force a phase (respawn at a checkpoint). Clears the cooldown. */
  reset(phase: Phase): void {
    this.current = phase;
    this.lastFlipAt = Number.NEGATIVE_INFINITY;
  }
}
