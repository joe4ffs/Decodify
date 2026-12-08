import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { beamState, type BeamState, type BeamTiming } from '@/systems/beamTiming';
import type { GameScene } from '@/scenes/GameScene';

export interface FirewallBeamOptions {
  /** `h` fires to the right from the placed tile, `v` fires downward. */
  dir: 'h' | 'v';
  /** Length in tiles, including the placed tile. */
  length: number;
  timing: BeamTiming;
}

const WARN_COLOR = 0xffb000;
const BEAM_COLOR = 0xff3b30;
/** Visual thickness of a live beam, px. */
const THICKNESS = 12;
/** Hitbox thickness, px. Thinner than the art so grazes feel fair. */
const HIT_THICKNESS = 8;

/**
 * A timed hazard that is the same in both phases: the firewall does not care
 * which phase you are in. Off → flickering warning → on, driven entirely by
 * `beamState()` on the scene's level clock, so a respawn restarts the pattern
 * from the same point every time.
 *
 * This object *is* the hitbox (an invisible static rectangle). The scene only
 * kills on overlap while `lethal` is true.
 */
export class FirewallBeam extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;

  /** Current phase of the cycle. (`state` is taken by Phaser's GameObject.) */
  beam: BeamState = 'off';
  private readonly timing: BeamTiming;
  private readonly dir: 'h' | 'v';
  private readonly core: Phaser.GameObjects.Rectangle;
  private readonly glow: Phaser.GameObjects.Rectangle;
  private readonly nodes: Phaser.GameObjects.Image[];

  constructor(scene: GameScene, x: number, y: number, options: FirewallBeamOptions) {
    const tile = GAME.TILE_SIZE;
    const span = Math.max(1, Math.round(options.length)) * tile;
    const horizontal = options.dir === 'h';
    // Start at the outer edge of the placed tile and extend right / down.
    const cx = horizontal ? x - tile / 2 + span / 2 : x;
    const cy = horizontal ? y : y - tile / 2 + span / 2;
    const w = horizontal ? span : HIT_THICKNESS;
    const h = horizontal ? HIT_THICKNESS : span;

    super(scene, cx, cy, w, h, BEAM_COLOR, 0);
    this.timing = options.timing;
    this.dir = options.dir;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.beams.add(this);

    const vw = horizontal ? span : THICKNESS;
    const vh = horizontal ? THICKNESS : span;
    this.glow = scene.add
      .rectangle(cx, cy, horizontal ? vw : vw * 2.4, horizontal ? vh * 2.4 : vh, BEAM_COLOR, 0)
      .setDepth(DEPTH.hazards);
    this.core = scene.add.rectangle(cx, cy, vw, vh, 0xffffff, 0).setDepth(DEPTH.hazards + 1);

    const half = span / 2;
    const ends = horizontal
      ? [
          [cx - half, cy],
          [cx + half, cy],
        ]
      : [
          [cx, cy - half],
          [cx, cy + half],
        ];
    this.nodes = ends.map(([nx, ny]) =>
      scene.add.image(nx, ny, TEX.beamNode).setDepth(DEPTH.hazards + 2),
    );

    this.once('destroy', () => {
      this.core.destroy();
      this.glow.destroy();
      this.nodes.forEach((node) => node.destroy());
    });

    this.render(scene.levelClock);
  }

  /** True while the beam kills on contact. */
  get lethal(): boolean {
    return this.beam === 'on';
  }

  /** Called every frame by the `beams` group (`runChildUpdate`). */
  override update(): void {
    this.render((this.scene as GameScene).levelClock);
  }

  private render(clock: number): void {
    this.beam = beamState(clock, this.timing);
    const thin = this.dir === 'h' ? { scaleX: 1, scaleY: 0.18 } : { scaleX: 0.18, scaleY: 1 };

    switch (this.beam) {
      case 'off':
        this.core.setFillStyle(0xffffff, 0);
        this.glow.setFillStyle(BEAM_COLOR, 0);
        this.nodes.forEach((node) => node.setAlpha(0.6));
        break;
      case 'warn': {
        // Flicker faster as the beam gets closer to firing.
        const on = Math.floor(clock / 70) % 2 === 0;
        this.core.setScale(thin.scaleX, thin.scaleY).setFillStyle(WARN_COLOR, on ? 0.95 : 0.25);
        this.glow.setFillStyle(WARN_COLOR, 0);
        this.nodes.forEach((node) => node.setAlpha(on ? 1 : 0.6));
        break;
      }
      case 'on': {
        const jitter = 1 + Math.sin(clock / 25) * 0.08;
        this.core.setScale(1, 1).setFillStyle(0xfff3e0, 1);
        if (this.dir === 'h') this.core.setScale(1, jitter);
        else this.core.setScale(jitter, 1);
        this.glow.setFillStyle(BEAM_COLOR, 0.45);
        this.nodes.forEach((node) => node.setAlpha(1));
        break;
      }
    }
  }
}
