import { describe, expect, it } from 'vitest';
import { MUTE_KEY, MuteSetting, sfx } from '@/core/sfx';

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('sound', () => {
  it('is a silent no-op without WebAudio (Node)', () => {
    expect(() => sfx.play('flipSignal')).not.toThrow();
    expect(() => sfx.play('death')).not.toThrow();
  });

  it('persists the mute setting', () => {
    const store = storage();
    const first = new MuteSetting(store);
    expect(first.muted).toBe(false);
    expect(first.toggle()).toBe(true);
    expect(store.getItem(MUTE_KEY)).toBe('1');
    expect(new MuteSetting(store).muted).toBe(true);
  });

  it('survives broken storage', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    const setting = new MuteSetting(broken);
    expect(setting.muted).toBe(false);
    expect(setting.toggle()).toBe(true);
  });
});
