import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { SECRET_PREFIX } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A collectible coin. Bobs gently, pops when collected.
 *
 * Coins live in `scene.groups.coins`, which the game scene overlaps against
 * the player. Add new collectibles the same way.
 */
export class Coin extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;
  /** Stable id (spawn position) so a respawned level knows it was taken. */
  readonly id: string;
  /** Score for picking it up. */
  points = 10;
  /** Secret pickups get a louder celebration and are saved per level. */
  secret = false;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    texture: string = TEX.coin,
    id: string = Coin.idFor(x, y),
  ) {
    super(scene, x, y, texture);
    this.id = id;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(3, 3);

    scene.groups.coins.add(this);

    // A tiny per-coin offset keeps a row of coins from bobbing in lockstep.
    scene.tweens.add({
      targets: this,
      y: y - 4,
      duration: 700,
      delay: Math.random() * 400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /** Stable id for a coin spawned at this pixel position. */
  static idFor(x: number, y: number): string {
    return `coin:${x},${y}`;
  }

  /** Stable id for a secret shard spawned at this pixel position. */
  static secretIdFor(x: number, y: number): string {
    return `${SECRET_PREFIX}${x},${y}`;
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 18,
      alpha: 0,
      scale: 1.7,
      duration: 220,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}

/**
 * A secret shard: half SIGNAL, half NOISE. Hidden off the main path, worth
 * 100, and remembered per level in the save.
 */
export class SecretShard extends Coin {
  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.secretShard, Coin.secretIdFor(x, y));
    this.points = 100;
    this.secret = true;
    this.body.setSize(20, 20).setOffset(2, 2);
    scene.tweens.add({
      targets: this,
      angle: { from: -8, to: 8 },
      duration: 500,
      yoyo: true,
      repeat: -1,
    });
  }
}
