import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * An invisible trigger that shows a one-line tip the first time the player
 * reaches a spot (`"type": "trigger.prompt"`). It teaches at the exact moment
 * a skill is needed, instead of in the opening dialogue.
 *
 * Placed by tile like any object; the zone is `w` tiles wide and reaches `h`
 * tiles up from that tile (defaults 1 and 5). Shown once per attempt: respawns
 * don't repeat it, `R` or replaying the level does.
 */
export class PromptZone extends Phaser.GameObjects.Zone {
  private readonly id: string;
  private readonly area: Phaser.Geom.Rectangle;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    private readonly text: string,
    widthTiles = 1,
    heightTiles = 5,
  ) {
    const tile = GAME.TILE_SIZE;
    const left = x - tile / 2;
    const bottom = y + tile / 2;
    super(scene, left, bottom - heightTiles * tile, widthTiles * tile, heightTiles * tile);
    this.setOrigin(0, 0);
    this.id = `prompt:${x},${y}`;
    this.area = new Phaser.Geom.Rectangle(this.x, this.y, this.width, this.height);
    scene.add.existing(this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.check, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.check, this);
    });
  }

  private check(): void {
    const player = (this.scene as GameScene | undefined)?.player;
    if (!player?.active) return;
    if (!this.area.contains(player.x, player.y)) return;
    if (gameState.promptsSeen.has(this.id)) return;
    gameState.promptsSeen.add(this.id);
    bus.emit('toast', { text: `▸ ${this.text}` });
  }
}
