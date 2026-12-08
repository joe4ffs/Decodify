import { describe, it, expect } from 'vitest';
import { TraceRecorder, sampleTrace } from '../../src/systems/TraceRecorder';
import { GameState } from '../../src/systems/GameState';

describe('echo history', () => {
  it('bounds history, copies snapshots and interpolates across frame rates', () => {
    const r = new TraceRecorder();
    for (let t = 0; t <= 4000; t += 100) r.record({ t, x: t / 10, y: 10, feet: 26, flip: false });
    expect(r.points[0].t).toBe(1500);
    expect(r.ready).toBe(true);
    const copy = r.snapshot();
    expect(sampleTrace(copy, 1250).x).toBe(275);
    expect(sampleTrace(copy, 5000).x).toBe(400);
    copy[0].x = -999;
    expect(r.points[0].x).toBe(150);
    r.clear();
    expect(r.ready).toBe(false);
  });
});

describe('checkpoint run accounting', () => {
  it('keeps coins and checkpoint on death; explicit R rolls back only this level', () => {
    const s = new GameState();
    s.startRun('1-1');
    s.addCoin();
    s.startLevel('2-1');
    s.addCoin();
    s.collected.add('4,14');
    s.checkpoint = { x: 400, y: 464 };
    s.loseLife();
    s.startLevel('2-1');
    expect(s.levelCoins).toBe(1);
    expect(s.coins).toBe(2);
    expect(s.collected.has('4,14')).toBe(true);
    expect(s.checkpoint?.x).toBe(400);
    s.restartLevel();
    expect(s.coins).toBe(1);
    expect(s.score).toBe(10);
    expect(s.levelCoins).toBe(0);
    expect(s.checkpoint).toBeUndefined();
    expect(s.collected.size).toBe(0);
    expect(s.lives).toBe(2);
    s.startRun('2-1');
    expect(s.score).toBe(0);
    expect(s.lives).toBe(3);
  });
});

import { validateLevel } from '../../src/utils/validateLevel';
import traceRoute from '../../src/levels/world2/2-1.json';
it('rejects orphan gates, invalid heights and unsafe checkpoint spawns', () => {
  const invalid = structuredClone(traceRoute);
  invalid.objects.push({ type: 'gate', x: 3, y: 14, channel: 'missing', h: -2 } as any);
  invalid.objects.push({ type: 'checkpoint', x: 32, y: 14 } as any);
  const errors = validateLevel(invalid).errors.join(' ');
  expect(errors).toContain('has no plate');
  expect(errors).toContain('height must be positive');
  expect(errors).toContain('inside a wall or hazard');
});
