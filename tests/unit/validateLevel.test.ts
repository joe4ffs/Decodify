import { describe, expect, it } from 'vitest';
import { validateLevel } from '@/utils/validateLevel';

function level(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: '1-1',
    world: 1,
    name: 'Test Level',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid', '^': 'spike' },
    map: ['#####', '#...#', '#...#', '#####'],
    objects: [{ type: 'goal', x: 3, y: 2 }],
    ...overrides,
  };
}

describe('validateLevel', () => {
  it('accepts a well-formed level', () => {
    const { errors, warnings } = validateLevel(level(), 'ok.json');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('rejects ragged rows', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#...'] }));
    expect(errors.join('\n')).toContain('all rows must match');
  });

  it('rejects characters missing from the legend', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#..X#', '#####', '#####'] }));
    expect(errors.join('\n')).toContain('"X"');
  });

  it('rejects a spawn inside a solid tile', () => {
    const { errors } = validateLevel(level({ playerStart: { x: 0, y: 0 } }));
    expect(errors.join('\n')).toContain('inside a solid tile');
  });

  it('rejects a level with no goal', () => {
    const { errors } = validateLevel(level({ objects: [] }));
    expect(errors.join('\n')).toContain('no `goal`');
  });

  it('rejects an unknown tile kind', () => {
    const { errors } = validateLevel(level({ legend: { '#': 'lava' } }));
    expect(errors.join('\n')).toContain('unknown tile kind');
  });

  it('warns about objects outside the map', () => {
    const { errors, warnings } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'coin', x: 99, y: 2 },
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.join('\n')).toContain('outside the map');
  });

  it('rejects non-object input without throwing', () => {
    const { errors } = validateLevel(null);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an empty map', () => {
    const { errors } = validateLevel(level({ map: [] }));
    expect(errors.join('\n')).toContain('non-empty');
  });

  describe('Cipher Phase blocks', () => {
    const phased = (overrides: Record<string, unknown> = {}) =>
      level({
        legend: { '#': 'solid', A: 'signal', B: 'noise' },
        map: ['#####', '#A.B#', '#...#', '#####'],
        playerStart: { x: 2, y: 2 },
        ...overrides,
      });

    it('accepts signal and noise tile kinds', () => {
      expect(validateLevel(phased()).errors).toEqual([]);
    });

    it('rejects a spawn inside a block that is solid in the start phase', () => {
      const { errors } = validateLevel(phased({ playerStart: { x: 1, y: 1 } }));
      expect(errors.join('\n')).toContain('solid in the start phase');
    });

    it('allows a spawn inside a block of the other phase', () => {
      expect(validateLevel(phased({ playerStart: { x: 3, y: 1 } })).errors).toEqual([]);
    });

    it('uses startPhase to decide which blocks are solid at spawn', () => {
      const noiseStart = phased({ startPhase: 'noise', playerStart: { x: 3, y: 1 } });
      expect(validateLevel(noiseStart).errors.join('\n')).toContain('"noise" block');
      const safe = phased({ startPhase: 'noise', playerStart: { x: 1, y: 1 } });
      expect(validateLevel(safe).errors).toEqual([]);
    });

    it('rejects an unknown startPhase', () => {
      const { errors } = validateLevel(phased({ startPhase: 'static' }));
      expect(errors.join('\n')).toContain('`startPhase`');
    });
  });

  describe('Corrupted Signal objects', () => {
    const withObject = (object: Record<string, unknown>) =>
      level({ objects: [{ type: 'goal', x: 3, y: 2 }, object] });
    const errorsFor = (object: Record<string, unknown>) =>
      validateLevel(withObject(object)).errors.join('\n');

    it('accepts well-formed beams, drones and checkpoints', () => {
      expect(errorsFor({ type: 'hazard.firewall', x: 1, y: 1, dir: 'v', length: 2 })).toBe('');
      expect(errorsFor({ type: 'enemy.drone', x: 2, y: 1, phase: 'noise', dx: 1 })).toBe('');
      expect(errorsFor({ type: 'checkpoint', x: 2, y: 2 })).toBe('');
    });

    it('rejects bad firewall timing and shape', () => {
      expect(errorsFor({ type: 'hazard.firewall', x: 1, y: 1, dir: 'diagonal' })).toContain(
        '`dir`',
      );
      expect(errorsFor({ type: 'hazard.firewall', x: 1, y: 1, length: 0 })).toContain('`length`');
      expect(errorsFor({ type: 'hazard.firewall', x: 1, y: 1, onMs: 10 })).toContain('`onMs`');
      expect(errorsFor({ type: 'hazard.firewall', x: 1, y: 1, offMs: 500, warnMs: 900 })).toContain(
        '`warnMs`',
      );
    });

    it('requires a valid phase on drones', () => {
      expect(errorsFor({ type: 'enemy.drone', x: 1, y: 1 })).toContain('`phase`');
      expect(errorsFor({ type: 'enemy.drone', x: 1, y: 1, phase: 'static' })).toContain('`phase`');
    });

    it('rejects a checkpoint inside a wall or phase block', () => {
      expect(errorsFor({ type: 'checkpoint', x: 0, y: 0 })).toContain('empty tile');
      const phased = level({
        legend: { '#': 'solid', A: 'signal' },
        map: ['#####', '#..A#', '#...#', '#####'],
        objects: [
          { type: 'goal', x: 2, y: 2 },
          { type: 'checkpoint', x: 3, y: 1 },
        ],
      });
      expect(validateLevel(phased).errors.join('\n')).toContain('"signal"');
    });
  });
});

describe('trigger.prompt rules', () => {
  const base = (objects: unknown[]) => ({
    id: 't',
    world: 9,
    name: 'T',
    theme: 'network',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid' },
    map: ['.....', '.....', '#####'],
    objects: [{ type: 'goal', x: 3, y: 1 }, ...objects],
  });

  it('accepts a short prompt', () => {
    const result = validateLevel(base([{ type: 'trigger.prompt', x: 2, y: 1, text: 'Flip now.' }]));
    expect(result.errors).toEqual([]);
  });

  it('rejects an empty or overlong prompt', () => {
    const empty = validateLevel(base([{ type: 'trigger.prompt', x: 2, y: 1, text: ' ' }]));
    const long = validateLevel(
      base([{ type: 'trigger.prompt', x: 2, y: 1, text: 'x'.repeat(91) }]),
    );
    expect(empty.errors.join()).toContain('text');
    expect(long.errors.join()).toContain('at most 90');
  });
});
