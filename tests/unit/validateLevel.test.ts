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
});
