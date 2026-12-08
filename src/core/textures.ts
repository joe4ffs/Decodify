import Phaser from 'phaser';
import { PHASE_COLORS } from '@/config/theme';
import { seededRandom } from '@/utils/math';
import type { Phase } from '@/types';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  phaseSignalOn: 'phase-signal-on',
  phaseSignalOff: 'phase-signal-off',
  phaseNoiseOn: 'phase-noise-on',
  phaseNoiseOff: 'phase-noise-off',
  relayOff: 'relay-off',
  relayOn: 'relay-on',
  drone: 'drone',
  beamNode: 'beam-node',
  netTop: 'net-top',
  netFill: 'net-fill',
  netOneway: 'net-oneway',
  netSpike: 'net-spike',
  netGoal: 'net-goal',
  secretShard: 'secret-shard',
  decoder: 'decoder',
} as const;

/** Texture key for a phase block, solid (`on`) or materialising outline (`off`). */
export function phaseTexture(phase: Phase, on: boolean): string {
  if (phase === 'signal') return on ? TEX.phaseSignalOn : TEX.phaseSignalOff;
  return on ? TEX.phaseNoiseOn : TEX.phaseNoiseOff;
}

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);

  // subtle banding so large ground masses do not look flat
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);

  // little blades poking down into the dirt
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  // a hint of support so the platform reads as solid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#c9d1d9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 12);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 16, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  // coil
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  // top plate
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#b07a3c';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#d79a55';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#5d3d1c';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

/** A data shard (the collectible): a small teal crystal with a bright facet. */
function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.fillStyle = 'rgba(126, 242, 208, 0.25)';
  circle(ctx, 12, 12, 11);
  ctx.fill();
  ctx.fillStyle = '#1aa88f';
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(19, 10);
  ctx.lineTo(12, 22);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(19, 10);
  ctx.lineTo(12, 12);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eafffa';
  ctx.fillRect(10, 5, 2, 4);
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // pole
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(13, 6, 2, 90);
  // ball on top
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // flag
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8ba5';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(26, 14);
  ctx.lineTo(19, 18);
  ctx.closePath();
  ctx.fill();
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // antenna
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 3);
  ctx.stroke();
  circle(ctx, 16, 3, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  // body
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  // visor
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.6);
  ctx.fill();
  circle(ctx, 19, 17, 1.6);
  ctx.fill();
  // feet
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  // two 32×32 frames side by side
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    // eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    // feet
    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

/**
 * The hero: a small data packet with a visor. Its glow (rim, eyes, antenna
 * tip, core) is drawn in the current phase colour; `redrawHero` repaints it
 * when the world flips, so the player always shows which phase is solid.
 */
function drawHero(ctx: Ctx, accent: string): void {
  const shell = '#1a2740';
  const shellLight = '#2b3f63';
  const limb = '#2a3a5c';
  const visor = '#070b14';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const step = isRun ? index - 1 : 0;
    const bob = isRun && step % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;
    if (isRun) {
      const swing = [0, 2, 0, -2][step] ?? 0;
      const lift = [0, 1, 0, 1][step] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6 || hurt) {
      offA = -8;
      offB = 4;
      footA = hurt ? 25 : 26;
      footB = footA;
    }

    // feet
    ctx.fillStyle = limb;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // antenna
    ctx.fillStyle = '#7f93b5';
    ctx.fillRect(ox + 15, 2 + bob, 2, 5);
    ctx.fillStyle = accent;
    circle(ctx, ox + 16, 2.5 + bob, 1.9);
    ctx.fill();

    // arms (raised on the jump frame)
    ctx.fillStyle = limb;
    if (index === 5) {
      rounded(ctx, ox + 4, 9 + bob, 4, 8, 2);
      ctx.fill();
      rounded(ctx, ox + 24, 9 + bob, 4, 8, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 4, 7, 2);
      ctx.fill();
    }

    // shell
    ctx.fillStyle = shell;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 5);
    ctx.fill();
    ctx.fillStyle = shellLight;
    rounded(ctx, ox + 9, 8 + bob, 7, 4, 2);
    ctx.fill();

    // visor and eyes
    ctx.fillStyle = visor;
    rounded(ctx, ox + 10, 11 + bob, 12, 6, 2);
    ctx.fill();
    if (hurt) {
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 1.3;
      [13.5, 18.5].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.5, 12.5 + bob);
        ctx.lineTo(ox + x + 1.5, 15.5 + bob);
        ctx.moveTo(ox + x + 1.5, 12.5 + bob);
        ctx.lineTo(ox + x - 1.5, 15.5 + bob);
        ctx.stroke();
      });
    } else {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = accent;
      ctx.fillRect(ox + 11, 12 + bob, 10, 4);
      ctx.globalAlpha = 1;
      ctx.fillRect(ox + 13, 12.5 + bob, 2, 3);
      ctx.fillRect(ox + 18, 12.5 + bob, 2, 3);
    }

    // core: a small diamond on the chest
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(ox + 16, 19 + bob);
    ctx.lineTo(ox + 18.5, 21.5 + bob);
    ctx.lineTo(ox + 16, 24 + bob);
    ctx.lineTo(ox + 13.5, 21.5 + bob);
    ctx.closePath();
    ctx.fill();

    // rim glow: keeps the dark shell readable on dark backgrounds
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8.5, 7.5 + bob, 15, 19, 5);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/** Repaint the hero's glow in the colour of `phase` (the frames are unchanged). */
export function redrawHero(scene: Phaser.Scene, phase: Phase): void {
  const texture = scene.textures.get(TEX.hero);
  if (!(texture instanceof Phaser.Textures.CanvasTexture)) return;
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, texture.width, texture.height);
  drawHero(ctx, PHASE_COLORS[phase].css);
  texture.refresh();
}

/* ------------------------------------------------------------------- entry */

/* ----------------------------------------------------------- phase blocks */

/** A solid phase block: dark core, bright rim, a data stripe. */
function drawPhaseOn(ctx: Ctx, color: string, dim: string): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = dim;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(3, 3, 26, 26);
  // scanlines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let y = 4; y < 28; y += 4) ctx.fillRect(3, y, 26, 1);
  // a bit of "data" so long walls do not look flat
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(7, 14, 6, 3);
  ctx.fillRect(16, 14, 3, 3);
  ctx.fillRect(22, 14, 3, 3);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 30, 30);
}

/** An inactive phase block: a faint dashed outline, still readable. */
function drawPhaseOff(ctx: Ctx, color: string): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(2.5, 2.5, 27, 27);
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = color;
  ctx.fillRect(3, 3, 26, 26);
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------ Corrupted Signal */

/** Checkpoint relay: a little antenna mast. `on` lights the beacon. */
function drawRelay(ctx: Ctx, on: boolean): void {
  ctx.clearRect(0, 0, 32, 48);
  const glow = on ? '#7ef2d0' : '#4b5a6e';
  // base
  ctx.fillStyle = '#1b2433';
  rounded(ctx, 6, 40, 20, 8, 2);
  ctx.fill();
  ctx.fillStyle = glow;
  ctx.fillRect(9, 43, 14, 2);
  // mast
  ctx.fillStyle = '#9fb4cc';
  ctx.fillRect(15, 14, 2, 26);
  ctx.fillRect(11, 26, 10, 2);
  ctx.fillRect(12, 20, 8, 2);
  // beacon
  if (on) {
    ctx.fillStyle = 'rgba(126, 242, 208, 0.25)';
    circle(ctx, 16, 10, 9);
    ctx.fill();
  }
  ctx.fillStyle = glow;
  circle(ctx, 16, 10, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillRect(14, 7, 2, 2);
}

/** Packet Drone: a white data diamond with an eye; tinted per phase in code. */
function drawDrone(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(16, 2);
  ctx.lineTo(30, 16);
  ctx.lineTo(16, 30);
  ctx.lineTo(2, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.moveTo(16, 8);
  ctx.lineTo(24, 16);
  ctx.lineTo(16, 24);
  ctx.lineTo(8, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(12, 13, 8, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(16, 14, 3, 3);
}

/** Firewall emitter node at each end of a beam. */
function drawBeamNode(ctx: Ctx): void {
  ctx.clearRect(0, 0, 16, 16);
  ctx.fillStyle = '#2a1a1f';
  rounded(ctx, 1, 1, 14, 14, 3);
  ctx.fill();
  ctx.strokeStyle = '#ff6a3d';
  ctx.lineWidth = 2;
  rounded(ctx, 2, 2, 12, 12, 3);
  ctx.stroke();
  ctx.fillStyle = '#ffb000';
  ctx.fillRect(6, 6, 4, 4);
}

/* --------------------------------------------------------- network tiles */

/** Circuit board fill: dark panel with faint traces. */
function drawNetFill(ctx: Ctx): void {
  ctx.fillStyle = '#16233a';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#0f192b';
  ctx.fillRect(2, 2, 28, 28);
  ctx.strokeStyle = 'rgba(34, 230, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4.5, 0);
  ctx.lineTo(4.5, 12.5);
  ctx.lineTo(14.5, 12.5);
  ctx.lineTo(14.5, 32);
  ctx.moveTo(24.5, 0);
  ctx.lineTo(24.5, 22.5);
  ctx.lineTo(32, 22.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(34, 230, 255, 0.18)';
  ctx.fillRect(13, 11, 3, 3);
  ctx.fillRect(23, 21, 3, 3);
  ctx.strokeStyle = 'rgba(126, 242, 208, 0.16)';
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

/** Exposed top: fill plus a bright edge you can read as "floor". */
function drawNetTop(ctx: Ctx): void {
  drawNetFill(ctx);
  ctx.fillStyle = '#1c2b44';
  ctx.fillRect(0, 0, 32, 6);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(0, 0, 32, 2);
  ctx.fillStyle = 'rgba(126, 242, 208, 0.25)';
  ctx.fillRect(0, 2, 32, 2);
}

function drawNetOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#1c2b44';
  ctx.fillRect(0, 6, 32, 6);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(0, 6, 32, 2);
  ctx.fillStyle = 'rgba(126, 242, 208, 0.35)';
  for (let x = 3; x < 32; x += 8) ctx.fillRect(x, 12, 2, 3);
}

/** Corrupted spikes: jagged red shards. Same hitbox as the starter spikes. */
function drawNetSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#2a0f1a';
  ctx.fillRect(1, 27, 30, 5);
  for (let i = 0; i < 4; i++) {
    const x = 1 + i * 7.5;
    ctx.fillStyle = i % 2 === 0 ? '#ff3b5c' : '#ff6a3d';
    ctx.beginPath();
    ctx.moveTo(x, 27);
    ctx.lineTo(x + 2.5, 13 + (i % 2) * 3);
    ctx.lineTo(x + 4.5, 19);
    ctx.lineTo(x + 7.5, 27);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(3, 18, 1, 6);
  ctx.fillRect(18, 18, 1, 6);
}

/** Uplink: the exit. A frame with a column of light. */
function drawNetGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, 'rgba(126, 242, 208, 0)');
  grad.addColorStop(1, 'rgba(126, 242, 208, 0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(8, 8, 16, 84);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(15, 10, 2, 82);
  ctx.fillStyle = '#1c2b44';
  ctx.fillRect(4, 0, 4, 96);
  ctx.fillRect(24, 0, 4, 96);
  ctx.fillRect(4, 0, 24, 6);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(4, 0, 24, 2);
  ctx.fillRect(4, 90, 24, 6);
  for (let y = 14; y < 90; y += 14) {
    ctx.fillStyle = y % 28 === 0 ? '#22e6ff' : '#ff2bd6';
    ctx.fillRect(5, y, 2, 4);
    ctx.fillRect(25, y + 7, 2, 4);
  }
}

/** The secret shard: a split diamond, half SIGNAL half NOISE. */
function drawSecretShard(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.fillStyle = '#22e6ff';
  ctx.beginPath();
  ctx.moveTo(12, 1);
  ctx.lineTo(12, 23);
  ctx.lineTo(3, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff2bd6';
  ctx.beginPath();
  ctx.moveTo(12, 1);
  ctx.lineTo(21, 12);
  ctx.lineTo(12, 23);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(11, 4, 2, 16);
}

/** The Decoder: a hooded terminal with a split cyan/magenta visor. */
function drawDecoder(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#1c2b44';
  rounded(ctx, 5, 3, 22, 27, 9);
  ctx.fill();
  ctx.fillStyle = '#0b1220';
  rounded(ctx, 8, 9, 16, 9, 3);
  ctx.fill();
  ctx.fillStyle = '#22e6ff';
  ctx.fillRect(10, 12, 6, 3);
  ctx.fillStyle = '#ff2bd6';
  ctx.fillRect(16, 12, 6, 3);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(9, 22, 14, 2);
  ctx.fillRect(15, 0, 2, 4);
  ctx.fillStyle = 'rgba(126, 242, 208, 0.35)';
  ctx.fillRect(11, 25, 10, 2);
}

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.decoder, 32, 32, drawDecoder);
  makeCanvas(scene, TEX.netTop, 32, 32, drawNetTop);
  makeCanvas(scene, TEX.netFill, 32, 32, drawNetFill);
  makeCanvas(scene, TEX.netOneway, 32, 32, drawNetOneway);
  makeCanvas(scene, TEX.netSpike, 32, 32, drawNetSpike);
  makeCanvas(scene, TEX.netGoal, 32, 96, drawNetGoal);
  makeCanvas(scene, TEX.secretShard, 24, 24, drawSecretShard);
  makeCanvas(scene, TEX.relayOff, 32, 48, (ctx) => drawRelay(ctx, false));
  makeCanvas(scene, TEX.relayOn, 32, 48, (ctx) => drawRelay(ctx, true));
  makeCanvas(scene, TEX.drone, 32, 32, drawDrone);
  makeCanvas(scene, TEX.beamNode, 16, 16, drawBeamNode);
  const sig = PHASE_COLORS.signal;
  const noi = PHASE_COLORS.noise;
  makeCanvas(scene, TEX.phaseSignalOn, 32, 32, (ctx) => drawPhaseOn(ctx, sig.css, sig.dim));
  makeCanvas(scene, TEX.phaseSignalOff, 32, 32, (ctx) => drawPhaseOff(ctx, sig.css));
  makeCanvas(scene, TEX.phaseNoiseOn, 32, 32, (ctx) => drawPhaseOn(ctx, noi.css, noi.dim));
  makeCanvas(scene, TEX.phaseNoiseOff, 32, 32, (ctx) => drawPhaseOff(ctx, noi.css));
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx, PHASE_COLORS.signal.css);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
