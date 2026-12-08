import { TEX } from '@/core/textures';
import { Npc } from '@/entities/Npc';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The Decoder: an Npc whose authored lines are only the starting point.
 * GameScene asks the AI Decoder service for lines that react to the run and
 * swaps them in with `setLines()` if (and only if) a valid reply arrives.
 */
export class DecoderNpc extends Npc {
  /** The level's hand-written lines, kept as the offline fallback. */
  readonly authored: string[];

  constructor(scene: GameScene, x: number, y: number, lines: string[]) {
    super(scene, x, y, { name: 'DECODER', lines, texture: TEX.decoder });
    this.authored = [...lines];
    scene.tweens.add({
      targets: this,
      y: y - 3,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
