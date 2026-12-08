import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createEntity } from '@/core/Registry';
import { TEX, phaseTexture } from '@/core/textures';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import { Spring } from '@/entities/Spring';
import { Spikes } from '@/entities/Spikes';
import { tileCenter } from '@/utils/math';
import { phaseRects, type Rect } from '@/utils/phaseGeometry';
import type { GameScene } from '@/scenes/GameScene';
import type { Goal } from '@/entities/Goal';
import type { LevelDef, Phase, TileKind } from '@/types';

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw tiles
 *  - build *merged* static bodies for solid and one-way runs
 *  - place objects through the entity registry
 *  - build the Cipher Phase blocks and switch them with `applyPhase()`
 *  - answer `isSolidAt()` for enemies and other systems
 *
 * It knows nothing about the player, HUD, or scoring.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;
  /** Phase blocks, one static group per phase. Only the active phase collides. */
  readonly phaseGroups: Record<Phase, Phaser.Physics.Arcade.StaticGroup>;
  /** Collision rectangles of each phase's blocks, for the flip overlap rule. */
  readonly phaseBlocks: Record<Phase, Rect[]>;

  goal?: Goal;
  private phaseImages: Record<Phase, Phaser.GameObjects.Image[]> = { signal: [], noise: [] };

  private solidGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
    this.phaseGroups = {
      signal: scene.physics.add.staticGroup(),
      noise: scene.physics.add.staticGroup(),
    };
    this.phaseBlocks = {
      signal: phaseRects(def, 'signal', this.tileSize),
      noise: phaseRects(def, 'noise', this.tileSize),
    };
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  /** Is the tile under this world position solid? Used for ledge detection. */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    const custom = resolveTheme(this.def.theme).tiles ?? {};
    const tiles = {
      top: custom.top ?? TEX.tileGrass,
      fill: custom.fill ?? TEX.tileDirt,
      oneway: custom.oneway ?? TEX.tileOneway,
      spike: custom.spike ?? TEX.spike,
    };
    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            const exposedTop = this.kindAt(x, y - 1) !== 'solid';
            this.scene.add
              .image(px, py, exposedTop ? tiles.top : tiles.fill)
              .setDepth(DEPTH.tiles);
            break;
          }
          case 'oneway':
            this.scene.add.image(px, py, tiles.oneway).setDepth(DEPTH.oneway);
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py, tiles.spike));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
          case 'signal':
          case 'noise':
            this.phaseImages[kind].push(
              this.scene.add.image(px, py, phaseTexture(kind, false)).setDepth(DEPTH.tiles),
            );
            break;
        }
      }
    }
  }

  /**
   * One body per contiguous run of tiles, not one per tile. Fewer bodies means
   * fewer collision checks and no "catching" on seams between tiles.
   */
  private buildBodies(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'solid', false);
      this.buildRunsInRow(y, 'oneway', true);
    }

    for (const phase of ['signal', 'noise'] as const) {
      for (const block of this.phaseBlocks[phase]) {
        const rect = this.scene.add.rectangle(
          block.x + block.w / 2,
          block.y + block.h / 2,
          block.w,
          block.h,
          0x000000,
          0,
        );
        this.scene.physics.add.existing(rect, true);
        this.phaseGroups[phase].add(rect);
      }
    }
  }

  /**
   * Make `phase`'s blocks solid and the other phase's blocks pass-through.
   * Bodies stay in the world and are only switched, so this is cheap enough to
   * call on every flip.
   */
  applyPhase(phase: Phase): void {
    for (const kind of ['signal', 'noise'] as const) {
      const active = kind === phase;
      for (const child of this.phaseGroups[kind].getChildren()) {
        const body = (child as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.StaticBody;
        body.enable = active;
        body.checkCollision.none = !active;
      }
      const texture = phaseTexture(kind, active);
      for (const image of this.phaseImages[kind]) {
        image.setTexture(texture).setDepth(active ? DEPTH.tiles : DEPTH.tiles - 1);
      }
    }
  }

  private buildRunsInRow(y: number, kind: TileKind, oneWay: boolean): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;
      const cy = y * this.tileSize + this.tileSize / 2;

      const rect = this.scene.add.rectangle(cx, cy, width, this.tileSize, 0x000000, 0);
      this.scene.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        // Only the top face collides: jump up through it, stand on top.
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        this.solids.add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    for (const spec of this.def.objects ?? []) {
      const world = {
        ...spec,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) continue;
      this.spawned.push(object);

      if (spec.type === 'goal') this.goal = object as Goal;
    }
  }
}
