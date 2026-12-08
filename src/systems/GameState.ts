import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
export class GameState {
  checkpoint?: { x: number; y: number };
  collected = new Set<string>();
  private entryCoins = 0;
  private entryScore = 0;
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';

  startRun(levelId: string): void {
    this.currentLevelId = '';
    this.checkpoint = undefined;
    this.collected.clear();
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    if (this.currentLevelId === levelId) return;
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.checkpoint = undefined;
    this.collected.clear();
    this.entryCoins = this.coins;
    this.entryScore = this.score;
  }

  restartLevel(): void {
    const id = this.currentLevelId;
    this.coins = this.entryCoins;
    this.score = this.entryScore;
    this.currentLevelId = '';
    this.startLevel(id);
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.currentLevelId = '';
    this.checkpoint = undefined;
    this.collected.clear();
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
