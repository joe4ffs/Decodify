import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { bus } from '@/core/EventBus';
import { gameState } from './GameState';
import { TraceRecorder, sampleTrace, type TracePoint } from './TraceRecorder';
import { synth } from './Synth';
import type { GameScene } from '@/scenes/GameScene';

export const ECHO_OBJECTS = new Set(['plate', 'gate', 'checkpoint', 'sign']);
interface Plate {
  x: number;
  feet: number;
  channel: string;
  art: Phaser.GameObjects.Rectangle;
}
interface Gate {
  channel: string;
  art: Phaser.GameObjects.Rectangle;
  body: Phaser.Physics.Arcade.StaticBody;
}
interface Flag {
  x: number;
  y: number;
  art: Phaser.GameObjects.Text;
}

/** One owner for replay, circuitry and checkpoint visuals. Destroyed with GameScene. */
export class EchoSystem {
  readonly recorder = new TraceRecorder();
  state: 'charging' | 'ready' | 'replay' | 'block' = 'charging';
  elapsed = 0;
  private clock = 0;
  private recording: TracePoint[] = [];
  private ghost: Phaser.GameObjects.Sprite;
  private block: Phaser.GameObjects.Rectangle;
  private blockBody: Phaser.Physics.Arcade.StaticBody;
  private dots: Phaser.GameObjects.Graphics;
  private plates: Plate[] = [];
  private gates: Gate[] = [];
  private flags: Flag[] = [];
  private current?: TracePoint;
  private lastCast = -1000;

  constructor(private scene: GameScene) {
    this.ghost = scene.add
      .sprite(0, 0, TEX.hero, 0)
      .setTint(0x64f7ef)
      .setAlpha(0.55)
      .setDepth(29)
      .setVisible(false);
    this.block = scene.add
      .rectangle(0, 0, 40, 32, 0x32d9d0, 0.65)
      .setStrokeStyle(2, 0xd8ffff)
      .setDepth(28)
      .setVisible(false);
    scene.physics.add.existing(this.block, true);
    this.blockBody = this.block.body as Phaser.Physics.Arcade.StaticBody;
    this.blockBody.enable = false;
    this.blockBody.checkCollision.down = false;
    this.blockBody.checkCollision.left = false;
    this.blockBody.checkCollision.right = false;
    scene.physics.add.collider(scene.player, this.block, undefined, () => {
      const body = scene.player.body;
      return (
        this.state === 'block' &&
        body.velocity.y >= 0 &&
        body.prev.y + body.height <= this.blockBody.top + 4
      );
    });
    this.dots = scene.add.graphics().setDepth(26);
    for (const spec of scene.levelDef.objects ?? []) {
      const { x, y } = scene.level.tileToWorld(spec.x, spec.y);
      const channel = String(spec.channel ?? 'A');
      if (spec.type === 'plate') {
        const art = scene.add
          .rectangle(x, y + 12, 48, 8, 0xf6bb65)
          .setStrokeStyle(2, 0xffe7a5)
          .setDepth(12);
        scene.add
          .text(x, y - 18, channel, { fontFamily: GAME.MONO, fontSize: '14px', color: '#ffe7a5' })
          .setOrigin(0.5)
          .setDepth(12);
        this.plates.push({ x, feet: y + 16, channel, art });
      } else if (spec.type === 'gate') {
        const h = Number(spec.h ?? 5) * 32;
        const art = scene.add
          .rectangle(x, y + 16 - h / 2, 28, h, 0xf6bb65, 0.85)
          .setStrokeStyle(2, 0xffe7a5)
          .setDepth(12);
        scene.physics.add.existing(art, true);
        const body = art.body as Phaser.Physics.Arcade.StaticBody;
        scene.physics.add.collider(scene.player, art);
        scene.add
          .text(x, y - h + 2, channel, {
            fontFamily: GAME.MONO,
            fontSize: '16px',
            color: '#ffe7a5',
          })
          .setOrigin(0.5)
          .setDepth(12);
        this.gates.push({ channel, art, body });
      } else if (spec.type === 'checkpoint') {
        const art = scene.add
          .text(x, y, '⚑', {
            fontSize: '36px',
            color: gameState.checkpoint?.x === x ? '#64f7ef' : '#ffffff',
          })
          .setOrigin(0.5, 0.7)
          .setDepth(12);
        this.flags.push({ x, y, art });
      } else if (spec.type === 'sign') {
        scene.add
          .text(x, y, String(spec.text), {
            fontFamily: GAME.MONO,
            fontSize: '14px',
            color: '#ddfcff',
            backgroundColor: '#102b3e',
            padding: { x: 12, y: 8 },
            wordWrap: { width: 290 },
            align: 'center',
          })
          .setOrigin(0.5)
          .setDepth(12);
      }
    }
  }

  cast(): void {
    if (
      !this.recorder.ready ||
      this.clock - this.lastCast < 400 ||
      !this.scene.scene.isActive() ||
      this.scene.player.dead
    )
      return;
    this.lastCast = this.clock;
    const snapshot = this.recorder.snapshot();
    this.recording = snapshot.map(point => ({ ...point, t: point.t - snapshot[0].t }));
    this.elapsed = 0;
    this.state = 'replay';
    this.blockBody.enable = false;
    this.block.setVisible(false);
    this.ghost.setVisible(true);
    synth.play([330, 440, 660]);
  }

  update(delta: number): void {
    const dt = Math.min(delta, 50);
    this.clock += dt;
    const p = this.scene.player;
    this.recorder.record({ t: this.clock, x: p.x, y: p.y, feet: p.body.bottom, flip: p.flipX });
    this.dots.clear().fillStyle(0x64f7ef, this.recorder.ready ? 0.5 : 0.2);
    this.recorder.points.forEach((point, i) => {
      if (i % 6 === 0) this.dots.fillCircle(point.x, point.y, 2);
    });
    if (this.state === 'replay' || this.state === 'block') {
      this.elapsed += dt;
      const duration = this.recording.at(-1)!.t;
      this.current = sampleTrace(this.recording, this.elapsed);
      this.ghost.setPosition(this.current.x, this.current.y).setFlipX(this.current.flip);
      if (this.elapsed >= duration && this.state === 'replay') {
        this.state = 'block';
        this.ghost.setVisible(false);
        this.block.setPosition(this.current.x, this.current.feet - 16).setVisible(true);
        this.blockBody.updateFromGameObject();
        this.blockBody.enable = true;
        synth.play([880, 660]);
      }
      if (this.elapsed >= duration + 2500) {
        this.blockBody.enable = false;
        this.block.setVisible(false);
        this.current = undefined;
        this.state = 'ready';
      }
    } else this.state = this.recorder.ready ? 'ready' : 'charging';

    const active = new Set<string>();
    for (const plate of this.plates) {
      const onPlate = (x: number, feet: number) =>
        Math.abs(x - plate.x) < 34 && Math.abs(feet - plate.feet) < 12;
      const down =
        onPlate(p.x, p.body.bottom) ||
        !!(this.current && onPlate(this.current.x, this.current.feet));
      plate.art.setFillStyle(down ? 0x64f7ef : 0xf6bb65);
      if (down) active.add(plate.channel);
    }
    for (const gate of this.gates) {
      // Hold open until the player clears the column: never close a body around them.
      const occupied =
        p.body.right > gate.body.left &&
        p.body.left < gate.body.right &&
        p.body.bottom > gate.body.top &&
        p.body.top < gate.body.bottom;
      const open = active.has(gate.channel) || (!gate.body.enable && occupied);
      gate.body.enable = !open;
      gate.art.setAlpha(open ? 0.16 : 0.85);
    }
    for (const flag of this.flags) {
      if (
        Math.abs(p.x - flag.x) < 24 &&
        Math.abs(p.y - flag.y) < 48 &&
        gameState.checkpoint?.x !== flag.x
      ) {
        gameState.checkpoint = { x: flag.x, y: flag.y };
        this.flags.forEach((f) => f.art.setColor(f === flag ? '#64f7ef' : '#ffffff'));
        bus.emit('toast', { text: 'Checkpoint saved • Your echo resets on respawn' });
        synth.play([440, 660, 880]);
      }
    }
    const remaining = this.recording.length
      ? (this.recording.at(-1)!.t + (this.state === 'block' ? 2500 : 0) - this.elapsed) / 1000
      : 0;
    bus.emit('echo:changed', {
      text:
        this.state === 'replay' || this.state === 'block'
          ? `${this.state.toUpperCase()} ${Math.max(0, remaining).toFixed(1)}s`
          : this.state.toUpperCase(),
    });
  }
}
