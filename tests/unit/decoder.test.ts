import { beforeEach, describe, expect, it } from 'vitest';
import { aiEnabledFrom } from '@/ai/client';
import {
  DecoderService,
  MAX_LINE_LENGTH,
  dialoguePrompt,
  hintPrompt,
  isDecoderReply,
  situationFor,
  type AskJsonFn,
  type DecoderReply,
  type RunSnapshot,
} from '@/ai/decoder';
import {
  FALLBACK_HINTS,
  FALLBACK_LINES,
  HAZARD_KINDS,
  SITUATIONS,
  fallbackHint,
  fallbackLines,
} from '@/ai/fallbacks';
import { hazardNear } from '@/ai/hazards';
import { aiStatus } from '@/ai/status';
import { createGameState } from '@/systems/GameState';
import { HintTracker, regionFor } from '@/systems/HintTracker';
import type { LevelDef } from '@/types';

const run = (overrides: Partial<RunSnapshot> = {}): RunSnapshot => ({
  levelId: '2-2',
  levelName: 'Packet Loss',
  deaths: 0,
  elapsedMs: 3000,
  shards: 0,
  totalShards: 6,
  flips: 2,
  parMs: 32_000,
  ...overrides,
});

/** A controllable fake model: resolve each call by hand. */
function fakeAsk() {
  const calls: Array<{
    prompt: string;
    resolve: (v: DecoderReply | null) => void;
    guard: (v: unknown) => boolean;
  }> = [];
  const ask: AskJsonFn = (prompt, guard) =>
    new Promise((resolve) => {
      // Mirror the real client: the guard runs before anything is returned.
      calls.push({ prompt, guard, resolve: (v) => resolve(v !== null && guard(v) ? v : null) });
    });
  return { ask, calls };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('isDecoderReply (schema guard for model output)', () => {
  it('accepts 1 to 3 short plain lines', () => {
    expect(isDecoderReply({ lines: ['Flip now.'] })).toBe(true);
    expect(isDecoderReply({ lines: ['a', 'b', 'c'] })).toBe(true);
  });

  it('rejects wrong shapes, prose and junk', () => {
    expect(isDecoderReply(null)).toBe(false);
    expect(isDecoderReply('Flip now.')).toBe(false);
    expect(isDecoderReply(['Flip now.'])).toBe(false);
    expect(isDecoderReply({ text: 'Flip now.' })).toBe(false);
    expect(isDecoderReply({ lines: [] })).toBe(false);
    expect(isDecoderReply({ lines: ['a', 'b', 'c', 'd'] })).toBe(false);
    expect(isDecoderReply({ lines: [42] })).toBe(false);
    expect(isDecoderReply({ lines: ['   '] })).toBe(false);
  });

  it('rejects overlong lines and markup', () => {
    expect(isDecoderReply({ lines: ['x'.repeat(MAX_LINE_LENGTH + 1)] })).toBe(false);
    expect(isDecoderReply({ lines: ['two\nlines'] })).toBe(false);
    expect(isDecoderReply({ lines: ['<b>bold</b>'] })).toBe(false);
    expect(isDecoderReply({ lines: ['```json'] })).toBe(false);
  });
});

describe('situationFor', () => {
  it('prioritises many deaths, then slow, then shards, then never flipped, then fast', () => {
    expect(situationFor(run({ deaths: 5, elapsedMs: 99_000 }))).toBe('manyDeaths');
    expect(situationFor(run({ elapsedMs: 60_000 }))).toBe('slow');
    expect(situationFor(run({ shards: 6 }))).toBe('allShards');
    expect(situationFor(run({ flips: 0, elapsedMs: 9000 }))).toBe('firstFlip');
    expect(situationFor(run({ elapsedMs: 12_000 }))).toBe('fast');
    expect(situationFor(run())).toBe('arrival');
  });
});

describe('fallback content', () => {
  it('has lines for every situation and hints for every hazard, all within the schema', () => {
    for (const situation of SITUATIONS) {
      expect(isDecoderReply({ lines: FALLBACK_LINES[situation] }), situation).toBe(true);
      expect(fallbackLines(situation).length).toBeGreaterThan(0);
    }
    for (const hazard of HAZARD_KINDS) {
      expect(FALLBACK_HINTS[hazard].length, hazard).toBeGreaterThan(0);
      expect(fallbackHint(hazard, 7)).toBeTruthy();
    }
  });

  it('picks hints deterministically', () => {
    expect(fallbackHint('beam', 3)).toBe(fallbackHint('beam', 3));
  });
});

describe('DecoderService', () => {
  let clock = 0;
  beforeEach(() => {
    clock = 100_000;
    aiStatus.reset();
  });

  it('returns fallback lines synchronously, before any network reply', () => {
    const { ask } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock });
    const lines = service.dialogue(
      run({ deaths: 6 }),
      () => {},
      () => true,
    );
    expect(lines).toEqual(FALLBACK_LINES.manyDeaths);
  });

  it('prefers the level designer lines when nothing notable happened yet', () => {
    const { ask } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock });
    expect(
      service.dialogue(
        run(),
        () => {},
        () => true,
        ['Authored.'],
      ),
    ).toEqual(['Authored.']);
  });

  it('applies a valid AI reply later and caches it', async () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock });
    const applied: string[][] = [];
    service.dialogue(
      run({ deaths: 6 }),
      (l) => applied.push(l),
      () => true,
    );
    calls[0]!.resolve({ lines: ['  "Retransmitting you."  '] });
    await flush();
    expect(applied).toEqual([['Retransmitting you.']]);
    expect(aiStatus.status).toBe('online');
    // Cached: the next ask for the same situation is instant and offline-proof.
    expect(
      service.dialogue(
        run({ deaths: 7 }),
        () => {},
        () => true,
      ),
    ).toEqual(['Retransmitting you.']);
    expect(calls.length).toBe(1);
  });

  it('keeps the fallback when the model is offline (null) and reports offline', async () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock });
    const applied: string[][] = [];
    service.dialogue(
      run({ deaths: 6 }),
      (l) => applied.push(l),
      () => true,
    );
    calls[0]!.resolve(null);
    await flush();
    expect(applied).toEqual([]);
    expect(aiStatus.status).toBe('offline');
  });

  it('ignores replies that fail the schema', async () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock });
    const applied: string[][] = [];
    service.dialogue(
      run({ deaths: 6 }),
      (l) => applied.push(l),
      () => true,
    );
    calls[0]!.resolve({ lines: ['<script>'] } as DecoderReply);
    await flush();
    expect(applied).toEqual([]);
  });

  it('survives a throwing client', async () => {
    const ask: AskJsonFn = () => Promise.reject(new Error('network down'));
    const service = new DecoderService({ ask, now: () => clock });
    expect(() =>
      service.dialogue(
        run({ deaths: 6 }),
        () => {},
        () => true,
      ),
    ).not.toThrow();
    await flush();
    expect(aiStatus.status).toBe('offline');
  });

  it('drops a late reply if its NPC is gone (respawned / restarted)', async () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock });
    let alive = true;
    const applied: string[][] = [];
    service.dialogue(
      run({ deaths: 6 }),
      (l) => applied.push(l),
      () => alive,
    );
    alive = false;
    calls[0]!.resolve({ lines: ['Too late.'] });
    await flush();
    expect(applied).toEqual([]);
  });

  it('keeps at most one request in flight and rate-limits', async () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock, minGapMs: 5000 });
    service.dialogue(
      run({ deaths: 6 }),
      () => {},
      () => true,
    );
    service.hint(
      run(),
      'beam',
      'deaths',
      () => {},
      () => true,
    );
    expect(calls.length).toBe(1);
    calls[0]!.resolve({ lines: ['ok'] });
    await flush();
    clock += 1000;
    service.hint(
      run(),
      'beam',
      'deaths',
      () => {},
      () => true,
    );
    expect(calls.length).toBe(1);
    clock += 5000;
    service.hint(
      run(),
      'beam',
      'deaths',
      () => {},
      () => true,
    );
    expect(calls.length).toBe(2);
  });

  it('backs off after a failure so an offline gateway is not hammered', async () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({
      ask,
      now: () => clock,
      minGapMs: 1000,
      offlineBackoffMs: 30_000,
    });
    service.hint(
      run(),
      'beam',
      'deaths',
      () => {},
      () => true,
    );
    calls[0]!.resolve(null);
    await flush();
    clock += 10_000;
    service.hint(
      run(),
      'drone',
      'deaths',
      () => {},
      () => true,
    );
    expect(calls.length).toBe(1);
    clock += 25_000;
    service.hint(
      run(),
      'drone',
      'deaths',
      () => {},
      () => true,
    );
    expect(calls.length).toBe(2);
  });

  it('returns a fallback hint now and an AI hint later', async () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({ ask, now: () => clock });
    const later: string[] = [];
    const now = service.hint(
      run({ deaths: 3 }),
      'drone',
      'deaths',
      (t) => later.push(t),
      () => true,
    );
    expect(FALLBACK_HINTS.drone).toContain(now);
    calls[0]!.resolve({ lines: ['Flip before the drone turns.'] });
    await flush();
    expect(later).toEqual(['Flip before the drone turns.']);
  });
});

describe('HintTracker', () => {
  it('hints once after 3 deaths in the same region', () => {
    const tracker = new HintTracker();
    expect(tracker.recordDeath(2)).toBeNull();
    expect(tracker.recordDeath(2)).toBeNull();
    expect(tracker.recordDeath(2)).toEqual({ reason: 'deaths', region: 2 });
    expect(tracker.recordDeath(2)).toBeNull();
  });

  it('counts regions separately', () => {
    const tracker = new HintTracker();
    tracker.recordDeath(1);
    tracker.recordDeath(1);
    expect(tracker.recordDeath(3)).toBeNull();
    expect(tracker.recordDeath(1)).toEqual({ reason: 'deaths', region: 1 });
  });

  it('hints after 45 s with no progress, once per region', () => {
    const tracker = new HintTracker();
    expect(tracker.progress(10, 0, 0)).toBeNull();
    expect(tracker.progress(10.5, 0, 44_000)).toBeNull();
    expect(tracker.progress(10, 0, 45_000)).toEqual({ reason: 'stalled', region: 0 });
    expect(tracker.progress(10, 0, 95_000)).toBeNull();
  });

  it('treats real progress as resetting the stall clock', () => {
    const tracker = new HintTracker();
    tracker.progress(10, 0, 0);
    expect(tracker.progress(20, 1, 40_000)).toBeNull();
    expect(tracker.progress(20, 1, 80_000)).toBeNull();
    expect(tracker.progress(20, 1, 85_000)).toEqual({ reason: 'stalled', region: 1 });
  });

  it('reset() forgets everything', () => {
    const tracker = new HintTracker();
    tracker.recordDeath(0);
    tracker.recordDeath(0);
    tracker.reset();
    expect(tracker.recordDeath(0)).toBeNull();
  });

  it('maps tiles to regions', () => {
    expect(regionFor(0)).toBe(0);
    expect(regionFor(11)).toBe(0);
    expect(regionFor(12)).toBe(1);
    expect(regionFor(-5)).toBe(0);
  });
});

describe('hazardNear', () => {
  const level = {
    id: 't',
    world: 2,
    name: 't',
    playerStart: { x: 0, y: 0 },
    legend: { '#': 'solid', '^': 'spike', A: 'signal' },
    map: [
      '..............................',
      '..........A...................',
      '#####^^^######################',
    ],
    objects: [
      { type: 'hazard.firewall', x: 25, y: 0 },
      { type: 'enemy.drone', x: 15, y: 1, phase: 'noise', dx: 3 },
    ],
  } as LevelDef;

  it('finds the most relevant hazard nearby', () => {
    expect(hazardNear(level, 24, 1, 2)).toBe('beam');
    expect(hazardNear(level, 18, 1, 1)).toBe('drone');
    expect(hazardNear(level, 5, 1, 1)).toBe('spikes');
    expect(hazardNear(level, 10, 0, 1)).toBe('phase');
    expect(hazardNear(level, 1, 0, 1)).toBe('none');
  });
});

describe('AI not configured', () => {
  it('a disabled service never sends a request but still answers', () => {
    const { ask, calls } = fakeAsk();
    const service = new DecoderService({ ask, now: () => 0, enabled: false });
    expect(
      service.dialogue(
        run({ deaths: 6 }),
        () => {},
        () => true,
      ),
    ).toEqual(FALLBACK_LINES.manyDeaths);
    expect(
      service.hint(
        run(),
        'beam',
        'deaths',
        () => {},
        () => true,
      ),
    ).toBeTypeOf('string');
    expect(calls.length).toBe(0);
  });

  it('is enabled only by the build-time switch', () => {
    expect(aiEnabledFrom('true')).toBe(true);
    expect(aiEnabledFrom(true)).toBe(true);
    expect(aiEnabledFrom('false')).toBe(false);
    expect(aiEnabledFrom('')).toBe(false);
    expect(aiEnabledFrom(undefined)).toBe(false);
  });

  it('the status tracker reports disabled', () => {
    aiStatus.reset();
    aiStatus.disable();
    expect(aiStatus.status).toBe('disabled');
  });
});

describe('Decoder identity and attempts', () => {
  it('keeps AI lines per speaker, so two Decoders in a level do not share them', async () => {
    const { ask, calls } = fakeAsk();
    let clock = 0;
    const service = new DecoderService({ ask, now: () => clock });
    service.dialogue(
      run({ deaths: 6 }),
      () => {},
      () => true,
      ['A'],
      '6,14',
    );
    calls[0]!.resolve({ lines: ['First Decoder line.'] });
    await flush();
    clock += 10_000;
    const second = service.dialogue(
      run({ deaths: 6 }),
      () => {},
      () => true,
      ['B'],
      '29,14',
    );
    expect(second).not.toEqual(['First Decoder line.']);
    expect(
      service.dialogue(
        run({ deaths: 6 }),
        () => {},
        () => true,
        ['A'],
        '6,14',
      ),
    ).toEqual(['First Decoder line.']);
  });

  it('tells the model what this Decoder teaches', () => {
    expect(dialoguePrompt(run(), 'arrival', ['Press X to flip.'])).toContain('Press X to flip.');
  });

  it('starts a new attempt on each fresh level start, not on respawn', () => {
    const state = createGameState();
    state.startRun('2-1');
    const first = state.attempt;
    state.addDeath();
    expect(state.attempt).toBe(first);
    state.startLevel('2-1');
    expect(state.attempt).toBe(first + 1);
  });
});

describe('hints on demand', () => {
  it('tells the model the player asked', () => {
    expect(hintPrompt(run(), 'beam', 'asked')).toContain('pressed H');
  });
});
