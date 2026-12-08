import { describe, expect, it } from 'vitest';
import { music, musicStep, MUSIC_BARS, PHASE_TONE, STEPS_PER_BAR } from '@/core/music';

describe('music loop', () => {
  it('plays a kick on beats 1 and 3 and bass on every 8th note', () => {
    for (let step = 0; step < STEPS_PER_BAR; step++) {
      const voices = musicStep(0, step).map((e) => e.voice);
      expect(voices.includes('kick')).toBe(step % 8 === 0);
      expect(voices.includes('bass')).toBe(step % 2 === 0);
    }
  });

  it('changes chord each bar and loops after the last bar', () => {
    const root = (bar: number) => musicStep(bar, 0).find((e) => e.voice === 'bass')!.freq;
    const roots = Array.from({ length: MUSIC_BARS }, (_, bar) => root(bar));
    expect(new Set(roots).size).toBe(MUSIC_BARS);
    expect(root(MUSIC_BARS)).toBe(root(0));
    expect(root(-1)).toBe(root(MUSIC_BARS - 1));
  });

  it('is deterministic', () => {
    expect(musicStep(2, 6)).toEqual(musicStep(2, 6));
  });

  it('sounds darker in NOISE than in SIGNAL', () => {
    expect(PHASE_TONE.noise.cutoff).toBeLessThan(PHASE_TONE.signal.cutoff);
  });

  it('is a safe no-op without a browser', () => {
    expect(() => {
      music.start('signal');
      music.setPhase('noise');
      music.setDucked(true);
      music.stop();
    }).not.toThrow();
    expect(music.playing).toBe(false);
  });
});
