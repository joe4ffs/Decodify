import { describe, expect, it } from 'vitest';
import { WORLDS, allLevels, nextLevel } from '@/levels/worlds';
import { kindForChar } from '@/data/legend';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef } from '@/types';

/** Tile kind at (x, y), or null for empty / out of bounds. */
function kindAt(level: LevelDef, x: number, y: number) {
  const char = level.map[y]?.[x];
  return char === undefined ? null : kindForChar(level, char);
}

/** Objects that must stand on something. */
const GROUNDED = new Set(['goal', 'checkpoint', 'npc.keeper', 'npc.decoder']);
/** Objects that must not be placed inside terrain. */
const PLACED_IN_AIR = new Set([
  'coin',
  'shard.secret',
  'goal',
  'checkpoint',
  'npc.keeper',
  'npc.decoder',
]);

const shipped = WORLDS.flatMap((world) => world.levels);

describe('shipped levels', () => {
  it('all pass the validator with no warnings', () => {
    for (const level of shipped) {
      const { errors, warnings } = validateLevel(level, level.id);
      expect(errors, errors.join('\n')).toEqual([]);
      expect(warnings, warnings.join('\n')).toEqual([]);
    }
  });

  it('have unique ids', () => {
    const ids = shipped.map((level) => level.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('flow 1-1 -> 1-2 -> 2-1 -> 2-2 -> 2-3 with no gaps', () => {
    expect(allLevels().map((level) => level.id)).toEqual(['1-1', '1-2', '2-1', '2-2', '2-3']);
    expect(nextLevel('1-2')?.id).toBe('2-1');
    expect(nextLevel('2-3')).toBeUndefined();
  });

  it('never place pickups, goals or checkpoints inside terrain', () => {
    for (const level of shipped) {
      for (const object of level.objects ?? []) {
        if (!PLACED_IN_AIR.has(object.type)) continue;
        const kind = kindAt(level, object.x, object.y);
        expect(kind, `${level.id} ${object.type} at ${object.x},${object.y}`).toBeNull();
      }
    }
  });

  it('stand goals, checkpoints and NPCs on solid ground', () => {
    for (const level of shipped) {
      for (const object of level.objects ?? []) {
        if (!GROUNDED.has(object.type)) continue;
        const below = kindAt(level, object.x, object.y + 1);
        expect(below, `${level.id} ${object.type} at ${object.x},${object.y}`).toBe('solid');
      }
    }
  });

  it('give every Corrupted Network level after the tutorial a checkpoint', () => {
    for (const level of shipped.filter((l) => l.world === 2 && l.id !== '2-1')) {
      const count = (level.objects ?? []).filter((o) => o.type === 'checkpoint').length;
      expect(count, level.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('keep the tutorial free of lethal hazards', () => {
    const tutorial = shipped.find((level) => level.id === '2-1');
    expect(tutorial).toBeDefined();
    const legendKinds = Object.values(tutorial!.legend);
    expect(legendKinds).not.toContain('spike');
    const lethal = (tutorial!.objects ?? []).filter((o) =>
      ['hazard.firewall', 'enemy.drone', 'enemy.walker'].includes(o.type),
    );
    expect(lethal).toEqual([]);
  });

  it('put a Decoder in every Corrupted Network level', () => {
    for (const level of shipped.filter((l) => l.world === 2)) {
      expect(
        (level.objects ?? []).some((o) => o.type === 'npc.decoder'),
        level.id,
      ).toBe(true);
    }
  });
});

describe('context prompts', () => {
  it('every World 2 level teaches with at least one prompt', () => {
    for (const level of WORLDS.flatMap((w) => w.levels).filter((l) => l.world === 2)) {
      expect(
        level.objects?.some((o) => o.type === 'trigger.prompt'),
        level.id,
      ).toBe(true);
    }
  });
});
