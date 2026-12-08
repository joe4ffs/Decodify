import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { PHASE_COLORS } from '@/config/theme';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';
import type { Phase } from '@/types';

export interface PacketDroneOptions {
  /** The phase the drone exists in. Deadly there, a harmless ghost otherwise. */
  phase: Phase;
  /** Patrol offset in tiles (back and forth). 0/0 = hover in place. */
  dx?: number;
  dy?: number;
  /** Average patrol speed, px/s. */
  speed?: number;
}

const GHOST_ALPHA = 0.22;

/**
 * A patrolling packet that only exists in one Cipher Phase.
 *
 * It flies a fixed tween path and never collides with terrain, so it can
 * never get stuck or pushed into a wall by a phase flip. The scene asks
 * `isLethal(worldPhase)` on overlap; flipping the world turns a lethal drone
 * into a ghost you can pass straight through.
 */
export class PacketDrone extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly phase: Phase;
  /** Undefined until the scene applies the first phase. */
  private solid?: boolean;

  constructor(scene: GameScene, x: number, y: number, options: PacketDroneOptions) {
    super(scene, x, y, TEX.drone);
    this.phase = options.phase;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    // Join the group before configuring the body (see MovingPlatform).
    scene.groups.drones.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setCircle(10, 6, 6);
    this.setTint(PHASE_COLORS[this.phase].hex);

    const dx = (options.dx ?? 0) * GAME.TILE_SIZE;
    const dy = (options.dy ?? 0) * GAME.TILE_SIZE;
    const distance = Math.hypot(dx, dy);

    if (distance >= 1) {
      const speed = Math.max(10, options.speed ?? 90);
      scene.tweens.add({
        targets: this,
        x: x + dx,
        y: y + dy,
        duration: (distance / speed) * 1000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else {
      scene.tweens.add({
        targets: this,
        y: y - 6,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // A slow spin so ghosts and live drones both read as "alive".
    scene.tweens.add({ targets: this, angle: 360, duration: 2400, repeat: -1 });
  }

  isLethal(worldPhase: Phase): boolean {
    return this.active && worldPhase === this.phase;
  }

  /** Called by the scene on every flip (and once at spawn). */
  applyPhase(worldPhase: Phase): void {
    const solid = worldPhase === this.phase;
    if (solid === this.solid) return;
    const first = this.solid === undefined;
    this.solid = solid;
    if (first) {
      this.setAlpha(solid ? 1 : GHOST_ALPHA);
      return;
    }
    this.scene.tweens.add({
      targets: this,
      alpha: solid ? 1 : GHOST_ALPHA,
      scale: solid ? { from: 1.3, to: 1 } : 1,
      duration: 140,
    });
  }
}
