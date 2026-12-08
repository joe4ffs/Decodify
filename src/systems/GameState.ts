import { bus } from '@/core/EventBus';
import { HintTracker } from '@/systems/HintTracker';
import type { Phase } from '@/types';

/** Pickup ids starting with this are secret shards. */
export const SECRET_PREFIX = 'secret:';

/** Where the player comes back after a death. Pixel coordinates. */
export interface CheckpointState {
  /** Stable id (the checkpoint's tile position), so a rebuilt level can show it as active. */
  id: string;
  x: number;
  y: number;
  /** Cipher Phase at the moment the checkpoint was touched. */
  phase: Phase;
}

/**
 * Run state that must survive a scene restart.
 *
 * Kept as a module singleton on purpose: a death restarts the GameScene, and
 * the death counter, timer, checkpoint and collected shards must outlive that.
 *
 * Two kinds of "start":
 *  - `startLevel()` is a **fresh** attempt (level select, R, next level):
 *    timer, deaths, checkpoint and this level's pickups reset.
 *  - a respawn after a death changes nothing here except `deaths`.
 *
 * Score and coins are split into a banked part (finished levels) and a level
 * part. Restarting a level throws the level part away, so pickups cannot be
 * farmed by dying or restarting.
 */
class GameState {
  currentLevelId = '';
  /** Deaths in the current level attempt. */
  deaths = 0;
  /** Play time in the current level attempt, ms. Paused time is not counted. */
  elapsedMs = 0;
  checkpoint?: CheckpointState;
  /** Phase flips in this attempt (the Decoder nags if you never flip). */
  flips = 0;
  /** Stuck detection for adaptive hints; survives respawns, resets on a fresh attempt. */
  readonly hints = new HintTracker();
  /** A hint decided at death time, shown after the respawn (the HUD restarts in between). */
  pendingHint?: string;

  /** Increases on every fresh attempt (not on respawns), so late AI replies can be dropped. */
  attempt = 0;
  /** Context prompts already shown in this attempt (they survive respawns). */
  readonly promptsSeen = new Set<string>();
  private bankedCoins = 0;
  private bankedScore = 0;
  private levelScore = 0;
  /** Ids of pickups collected in this attempt; they stay gone after a respawn. */
  private collected = new Set<string>();

  /** Coins collected in the current level attempt. */
  get levelCoins(): number {
    return this.collected.size;
  }

  /** Secret shards collected in the current level attempt. */
  get levelSecrets(): number {
    let count = 0;
    for (const id of this.collected) if (id.startsWith(SECRET_PREFIX)) count += 1;
    return count;
  }

  /** Coins across the run (finished levels plus this attempt). */
  get coins(): number {
    return this.bankedCoins + this.levelCoins;
  }

  get score(): number {
    return this.bankedScore + this.levelScore;
  }

  /** New run from level select or a retry: everything resets. */
  startRun(levelId: string): void {
    this.bankedCoins = 0;
    this.bankedScore = 0;
    this.startLevel(levelId);
  }

  /** A fresh attempt at a level. Keeps only what earlier levels banked. */
  startLevel(levelId: string): void {
    this.attempt += 1;
    this.promptsSeen.clear();
    this.currentLevelId = levelId;
    this.deaths = 0;
    this.elapsedMs = 0;
    this.checkpoint = undefined;
    this.flips = 0;
    this.hints.reset();
    this.pendingHint = undefined;
    this.levelScore = 0;
    this.collected.clear();
  }

  /** Bank this level's pickups and score. Call once, when the goal is reached. */
  completeLevel(): void {
    this.bankedCoins += this.levelCoins;
    this.bankedScore += this.levelScore;
    this.levelScore = 0;
    this.collected.clear();
  }

  tick(deltaMs: number): void {
    this.elapsedMs += Math.max(0, deltaMs);
  }

  hasCollected(id: string): boolean {
    return this.collected.has(id);
  }

  /** Returns false if this pickup was already counted. */
  collect(id: string, points = 10): boolean {
    if (this.collected.has(id)) return false;
    this.collected.add(id);
    this.addScore(points);
    bus.emit('coins:changed', { coins: this.coins });
    return true;
  }

  addScore(points: number): void {
    this.levelScore += points;
    bus.emit('score:changed', { score: this.score });
  }

  addDeath(): void {
    this.deaths += 1;
    bus.emit('deaths:changed', { deaths: this.deaths });
  }

  /** Returns true if this is a new checkpoint (not the one already active). */
  setCheckpoint(checkpoint: CheckpointState): boolean {
    if (this.checkpoint?.id === checkpoint.id) return false;
    this.checkpoint = { ...checkpoint };
    return true;
  }

  reset(): void {
    this.bankedCoins = 0;
    this.bankedScore = 0;
    this.startLevel('');
  }
}

export type { GameState };
export const gameState = new GameState();

/** Tests only: a fresh, independent instance. */
export function createGameState(): GameState {
  return new GameState();
}
