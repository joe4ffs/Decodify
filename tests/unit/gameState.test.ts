import { describe, expect, it } from 'vitest';
import { createGameState } from '@/systems/GameState';
import { formatTime } from '@/utils/math';

describe('GameState (death counter + checkpoints)', () => {
  it('a respawn keeps deaths, time, checkpoint and collected shards', () => {
    const state = createGameState();
    state.startRun('2-1');
    state.tick(5000);
    state.collect('coin:1,1');
    state.setCheckpoint({ id: 'cp:1', x: 100, y: 200, phase: 'noise' });
    state.addDeath();
    // A respawn is a GameScene restart that does NOT call startLevel.
    expect(state.deaths).toBe(1);
    expect(state.elapsedMs).toBe(5000);
    expect(state.checkpoint).toEqual({ id: 'cp:1', x: 100, y: 200, phase: 'noise' });
    expect(state.hasCollected('coin:1,1')).toBe(true);
  });

  it('a fresh attempt resets deaths, time, checkpoint and pickups', () => {
    const state = createGameState();
    state.startRun('2-1');
    state.tick(5000);
    state.addDeath();
    state.collect('coin:1,1');
    state.setCheckpoint({ id: 'cp:1', x: 1, y: 2, phase: 'signal' });
    state.startLevel('2-1');
    expect(state.deaths).toBe(0);
    expect(state.elapsedMs).toBe(0);
    expect(state.checkpoint).toBeUndefined();
    expect(state.levelCoins).toBe(0);
    expect(state.coins).toBe(0);
  });

  it('cannot farm a pickup by collecting it twice', () => {
    const state = createGameState();
    state.startRun('2-1');
    expect(state.collect('coin:1,1')).toBe(true);
    expect(state.collect('coin:1,1')).toBe(false);
    expect(state.coins).toBe(1);
    expect(state.score).toBe(10);
  });

  it('cannot farm pickups by restarting the level', () => {
    const state = createGameState();
    state.startRun('2-1');
    state.collect('coin:1,1');
    state.startLevel('2-1');
    state.collect('coin:1,1');
    expect(state.coins).toBe(1);
    expect(state.score).toBe(10);
  });

  it('banks a finished level and carries it into the next', () => {
    const state = createGameState();
    state.startRun('2-1');
    state.collect('a');
    state.collect('b');
    state.completeLevel();
    state.startLevel('2-2');
    state.collect('a'); // same id in a different level is a different pickup
    expect(state.coins).toBe(3);
    expect(state.levelCoins).toBe(1);
    expect(state.score).toBe(30);
  });

  it('treats touching the active checkpoint again as nothing new', () => {
    const state = createGameState();
    state.startRun('2-1');
    expect(state.setCheckpoint({ id: 'cp:1', x: 0, y: 0, phase: 'signal' })).toBe(true);
    expect(state.setCheckpoint({ id: 'cp:1', x: 0, y: 0, phase: 'noise' })).toBe(false);
    expect(state.checkpoint?.phase).toBe('signal');
    expect(state.setCheckpoint({ id: 'cp:2', x: 0, y: 0, phase: 'noise' })).toBe(true);
  });

  it('ignores negative time deltas', () => {
    const state = createGameState();
    state.tick(-50);
    expect(state.elapsedMs).toBe(0);
  });
});

describe('formatTime', () => {
  it('formats m:ss.cc', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(61_234)).toBe('1:01.23');
    expect(formatTime(-5)).toBe('0:00.00');
  });
});
