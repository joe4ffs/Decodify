import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A relay node. Touching it makes it the respawn point and remembers the
 * Cipher Phase you had, so you come back exactly as you left.
 *
 * Its origin is at the bottom like the goal: place it in the empty tile just
 * above the floor. The player respawns centred on that tile.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly id: string;
  /** Respawn point, pixels (the centre of the tile it was placed in). */
  readonly spawnX: number;
  readonly spawnY: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.relayOff);
    this.id = `cp:${x},${y}`;
    this.spawnX = x;
    this.spawnY = y;

    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(20, 44);
    scene.groups.checkpoints.add(this);

    if (gameState.checkpoint?.id === this.id) this.setTexture(TEX.relayOn);
  }

  /** Light the beacon. Visual only; the scene records the checkpoint. */
  light(): void {
    this.setTexture(TEX.relayOn);
    this.scene.tweens.add({
      targets: this,
      scaleX: { from: 1.35, to: 1 },
      scaleY: { from: 0.8, to: 1 },
      duration: 260,
      ease: 'Back.easeOut',
    });
  }
}
