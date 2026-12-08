import { describe, expect, it } from 'vitest';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';

function memoryStorage(): StorageLike & { dump: () => Map<string, string> } {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    dump: () => data,
  };
}

describe('SaveManager', () => {
  it('starts with only the first level unlocked', () => {
    const save = new SaveManager(memoryStorage());
    expect(save.isUnlocked('1-1')).toBe(true);
    expect(save.isUnlocked('1-2')).toBe(false);
  });

  it('persists unlocks across instances', () => {
    const storage = memoryStorage();
    const first = new SaveManager(storage);
    first.unlock('1-2');

    const second = new SaveManager(storage);
    expect(second.isUnlocked('1-2')).toBe(true);
  });

  it('keeps the best values, never the worst', () => {
    const save = new SaveManager(memoryStorage());
    save.recordBest('1-1', { coins: 10, score: 500 });
    save.recordBest('1-1', { coins: 4, score: 900 });

    expect(save.bestFor('1-1')).toEqual({ coins: 10, score: 900 });
  });

  it('resets to defaults', () => {
    const save = new SaveManager(memoryStorage());
    save.unlock('1-2');
    save.recordBest('1-1', { coins: 5, score: 50 });
    save.reset();

    expect(save.isUnlocked('1-2')).toBe(false);
    expect(save.bestFor('1-1')).toBeUndefined();
  });

  it('survives corrupt JSON', () => {
    const storage = memoryStorage();
    storage.setItem('decodify.save.v1', '{not json');
    const save = new SaveManager(storage);
    expect(save.isUnlocked('1-1')).toBe(true);
  });

  it('discards saves from an unknown version', () => {
    const storage = memoryStorage();
    storage.setItem('decodify.save.v1', JSON.stringify({ version: 99, unlocked: ['1-9'] }));
    const save = new SaveManager(storage);
    expect(save.isUnlocked('1-9')).toBe(false);
  });

  it('works with no storage at all (SSR / tests)', () => {
    const save = new SaveManager(null);
    expect(save.isUnlocked('1-1')).toBe(true);
    save.unlock('1-2');
    expect(save.isUnlocked('1-2')).toBe(true);
  });

  it('unlockAll unlocks every provided level id and persists', () => {
    const storage = memoryStorage();
    const first = new SaveManager(storage);
    first.unlockAll(['1-1', '1-2', '1-3']);

    const second = new SaveManager(storage);
    expect(second.isUnlocked('1-1')).toBe(true);
    expect(second.isUnlocked('1-2')).toBe(true);
    expect(second.isUnlocked('1-3')).toBe(true);
  });

  it('keeps the fastest time and fewest deaths, and reports new bests', () => {
    const save = new SaveManager(memoryStorage());
    expect(save.recordBest('2-1', { coins: 1, score: 10, timeMs: 30_000, deaths: 4 })).toEqual({
      newBestTime: true,
      newFewestDeaths: true,
    });
    expect(save.recordBest('2-1', { coins: 0, score: 0, timeMs: 40_000, deaths: 1 })).toEqual({
      newBestTime: false,
      newFewestDeaths: true,
    });
    expect(save.bestFor('2-1')).toMatchObject({ timeMs: 30_000, deaths: 1, coins: 1, score: 10 });
  });

  it('keeps the most secrets found', () => {
    const save = new SaveManager(memoryStorage());
    save.recordBest('2-3', { coins: 0, score: 0, secrets: 1 });
    save.recordBest('2-3', { coins: 0, score: 0, secrets: 0 });
    expect(save.bestFor('2-3')?.secrets).toBe(1);
  });

  it('migrates a v1 starter save without losing unlocks or bests', () => {
    const storage = memoryStorage();
    storage.setItem(
      'decodify.save.v1',
      JSON.stringify({
        version: 1,
        unlocked: ['1-1', '1-2'],
        best: { '1-1': { coins: 3, score: 90 } },
      }),
    );
    const save = new SaveManager(storage);
    expect(save.isUnlocked('1-2')).toBe(true);
    expect(save.bestFor('1-1')).toEqual({ coins: 3, score: 90 });
    expect(save.settings).toEqual({ assist: false });
  });

  it('persists the assist setting', () => {
    const storage = memoryStorage();
    new SaveManager(storage).setAssist(true);
    expect(new SaveManager(storage).settings.assist).toBe(true);
  });

  it('unlockAll covers every shipped level, including World 2', async () => {
    const { WORLDS } = await import('@/levels/worlds');
    const ids = WORLDS.flatMap((world) => world.levels.map((level) => level.id));
    const save = new SaveManager(memoryStorage());
    save.unlockAll(ids);
    for (const id of ['1-1', '1-2', '2-1', '2-2', '2-3']) expect(save.isUnlocked(id)).toBe(true);
  });
});
