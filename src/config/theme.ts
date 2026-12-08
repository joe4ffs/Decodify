import type { Phase, Theme, ThemeName } from '@/types';

/**
 * The Corrupted Signal palette. SIGNAL is cyan, NOISE is magenta, everywhere:
 * blocks, drones, HUD, flashes, particles. `css` is for canvas/text styles.
 */
export const PHASE_COLORS: Record<Phase, { hex: number; css: string; dim: string; label: string }> =
  {
    signal: { hex: 0x22e6ff, css: '#22e6ff', dim: '#0b4a57', label: 'SIGNAL' },
    noise: { hex: 0xff2bd6, css: '#ff2bd6', dim: '#5a0f4c', label: 'NOISE' },
  };

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  // TODO(workshop): add your own theme here (challenge 7).
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
  },
  /** World 2, the Corrupted Network: dark panels, circuit tiles, data rain. */
  network: {
    sky: 0x070b14,
    hillFar: 0x0e1730,
    hillNear: 0x141f3a,
    cloud: 0x22e6ff,
    accent: 0x7ef2d0,
    backdrop: 'network',
    // Keys match TEX in src/core/textures.ts (kept as strings to avoid an import cycle).
    tiles: {
      top: 'net-top',
      fill: 'net-fill',
      oneway: 'net-oneway',
      spike: 'net-spike',
      goal: 'net-goal',
    },
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
