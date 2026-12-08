import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme } from '@/types';

/**
 * Cheap parallax backdrop: three layers of shapes at different scroll factors.
 * No textures, no assets. Swap in tile sprites if you want a richer look.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);
  if (theme.backdrop === 'network') {
    createNetworkBackground(scene, theme, widthPx);
    return;
  }

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(GAME.WIDTH - 150, 110, 52);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}

/** Deterministic pseudo-random sequence so the backdrop is identical every load. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

/**
 * The Corrupted Network: falling data, a server-rack skyline with blinking
 * LEDs, and a faint scanline overlay. Layers only scroll horizontally, so tall
 * levels never reveal the edge of the backdrop.
 */
function createNetworkBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const rand = sequence(17);

  // Data rain: short dashes in columns, SIGNAL cyan and NOISE magenta.
  const rainWidth = widthPx * 0.15 + GAME.WIDTH;
  const rain = scene.add
    .graphics()
    .setScrollFactor(0.15, 0)
    .setDepth(DEPTH.hills - 1);
  for (let x = 8; x < rainWidth; x += 22) {
    const color = rand() < 0.5 ? 0x22e6ff : 0xff2bd6;
    const offset = rand() * 60;
    for (let y = offset; y < GAME.HEIGHT; y += 26 + rand() * 30) {
      rain.fillStyle(color, 0.05 + rand() * 0.12);
      rain.fillRect(x, y, 2, 6 + rand() * 10);
    }
  }
  scene.tweens.add({
    targets: rain,
    alpha: { from: 1, to: 0.55 },
    duration: 1800,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  // Server racks.
  const rackWidth = widthPx * 0.35 + GAME.WIDTH;
  const racks = scene.add.graphics().setScrollFactor(0.35, 0).setDepth(DEPTH.hills);
  const leds: Phaser.GameObjects.Rectangle[] = [];
  for (let x = 0; x < rackWidth;) {
    const w = 60 + rand() * 70;
    const h = 120 + rand() * 220;
    const top = GAME.HEIGHT - h;
    racks.fillStyle(theme.hillFar, 1);
    racks.fillRect(x, top, w - 6, h);
    racks.fillStyle(theme.hillNear, 1);
    for (let y = top + 10; y < GAME.HEIGHT - 8; y += 18) {
      racks.fillRect(x + 6, y, w - 18, 10);
      if (rand() < 0.35) {
        const led = scene.add
          .rectangle(x + w - 18, y + 5, 3, 3, rand() < 0.5 ? 0x22e6ff : 0x7ef2d0, 0.9)
          .setScrollFactor(0.35, 0)
          .setDepth(DEPTH.hills);
        leds.push(led);
      }
    }
    x += w;
  }
  leds.forEach((led, i) => {
    scene.tweens.add({
      targets: led,
      alpha: 0.1,
      duration: 300 + (i % 7) * 140,
      yoyo: true,
      repeat: -1,
      delay: (i * 97) % 900,
    });
  });

  // Scanlines, pinned to the screen, above the backdrop and below the world.
  const scan = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.clouds);
  scan.fillStyle(0xffffff, 0.025);
  for (let y = 0; y < GAME.HEIGHT; y += 4) scan.fillRect(0, y, GAME.WIDTH, 1);
}
