import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { PHASE_COLORS } from '@/config/theme';

/** Shared UI colours for the Corrupted Signal look. */
export const UI = {
  panel: 0x0f192b,
  panelHi: 0x16233a,
  edge: 0x2b3d5c,
  accent: 0x7ef2d0,
  accentCss: '#7ef2d0',
  text: '#eaf3ff',
  dim: '#8fa3bf',
  warn: '#ffb000',
  danger: '#ff4d6d',
  signal: PHASE_COLORS.signal,
  noise: PHASE_COLORS.noise,
} as const;

/** Faint CRT scanlines over the whole screen, above everything in the scene. */
export function addScanlines(scene: Phaser.Scene, depth: number = DEPTH.overlay + 10): void {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(depth);
  g.fillStyle(0x000000, 0.18);
  for (let y = 0; y < GAME.HEIGHT; y += 3) g.fillRect(0, y, GAME.WIDTH, 1);
}

export interface GlitchTextOptions {
  size: number;
  color?: string;
  /** How hard the RGB split jitters. 0 = still. */
  intensity?: number;
}

/**
 * Text with a chromatic split: a cyan and a magenta copy jitter behind the
 * white one, with an occasional horizontal "tear". Returns the main text.
 */
export function glitchText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  options: GlitchTextOptions,
): Phaser.GameObjects.Text {
  const style: Phaser.Types.GameObjects.Text.TextStyle = {
    fontFamily: GAME.FONT,
    fontSize: `${options.size}px`,
    fontStyle: 'bold',
    color: options.color ?? '#ffffff',
  };
  const intensity = options.intensity ?? 1;
  const cyan = scene.add
    .text(x, y, label, { ...style, color: UI.signal.css })
    .setOrigin(0.5)
    .setAlpha(0.75)
    .setBlendMode(Phaser.BlendModes.ADD);
  const magenta = scene.add
    .text(x, y, label, { ...style, color: UI.noise.css })
    .setOrigin(0.5)
    .setAlpha(0.75)
    .setBlendMode(Phaser.BlendModes.ADD);
  const main = scene.add.text(x, y, label, style).setOrigin(0.5);

  if (intensity > 0) {
    scene.time.addEvent({
      delay: 70,
      loop: true,
      callback: () => {
        // Mostly a gentle split; every so often a hard glitch.
        const hard = Math.random() < 0.06;
        const spread = (hard ? 9 : 2.5) * intensity;
        cyan.setPosition(x - spread + Math.random() * 1.5, y + (hard ? Math.random() * 4 - 2 : 0));
        magenta.setPosition(
          x + spread - Math.random() * 1.5,
          y - (hard ? Math.random() * 4 - 2 : 0),
        );
        main.setX(hard ? x + (Math.random() * 6 - 3) * intensity : x);
      },
    });
  }
  return main;
}
