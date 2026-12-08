/**
 * Decides *when* the player is stuck. Pure: no Phaser, no timers, no AI.
 *
 *  - 3 deaths in the same region -> one hint for that region.
 *  - no progress for 45 s        -> one hint for that region.
 *
 * "Progress" is a number the caller supplies (rightward + upward distance),
 * so climbing a vertical shaft counts as progress. Each region gets at most
 * one death hint and one stall hint per attempt, so hints never nag.
 */

/** Why a hint is shown: the tracker raises the first two, the H key the last. */
export type HintReason = 'deaths' | 'stalled' | 'asked';

export interface HintEvent {
  reason: HintReason;
  region: number;
}

export interface HintTrackerOptions {
  deathThreshold?: number;
  stallMs?: number;
}

export class HintTracker {
  readonly deathThreshold: number;
  readonly stallMs: number;
  private deathsByRegion = new Map<number, number>();
  private hinted = new Set<string>();
  private bestProgress = Number.NEGATIVE_INFINITY;
  private lastProgressAt = 0;

  constructor(options: HintTrackerOptions = {}) {
    this.deathThreshold = options.deathThreshold ?? 3;
    this.stallMs = options.stallMs ?? 45_000;
  }

  reset(): void {
    this.deathsByRegion.clear();
    this.hinted.clear();
    this.bestProgress = Number.NEGATIVE_INFINITY;
    this.lastProgressAt = 0;
  }

  /** Call on every death. Returns a hint event the first time a region reaches the threshold. */
  recordDeath(region: number): HintEvent | null {
    const count = (this.deathsByRegion.get(region) ?? 0) + 1;
    this.deathsByRegion.set(region, count);
    if (count < this.deathThreshold) return null;
    return this.once('deaths', region);
  }

  /**
   * Call periodically with the player's progress score and play time.
   * Progress must beat the best so far by more than 1 to count, so jiggling
   * on the spot is not progress, and respawning behind it is not either.
   */
  progress(score: number, region: number, elapsedMs: number): HintEvent | null {
    if (score > this.bestProgress + 1) {
      this.bestProgress = score;
      this.lastProgressAt = elapsedMs;
      return null;
    }
    if (elapsedMs - this.lastProgressAt < this.stallMs) return null;
    // Restart the stall clock either way, so a second stall needs another 45 s.
    this.lastProgressAt = elapsedMs;
    return this.once('stalled', region);
  }

  private once(reason: HintReason, region: number): HintEvent | null {
    const key = `${reason}:${region}`;
    if (this.hinted.has(key)) return null;
    this.hinted.add(key);
    return { reason, region };
  }
}

/** Tiles per hint region. Small enough to be "the same area", big enough to cover a section. */
export const REGION_TILES = 12;

export function regionFor(tileX: number): number {
  return Math.floor(Math.max(0, tileX) / REGION_TILES);
}
