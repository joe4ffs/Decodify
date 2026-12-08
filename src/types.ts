/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/**
 * The Cipher Phase. The whole network is in exactly one phase at a time; the
 * player flips it with X / Shift. See src/systems/PhaseManager.ts.
 */
export type Phase = 'signal' | 'noise';

/**
 * The kinds of tile the level loader understands.
 *
 * `signal` and `noise` are phase blocks: solid only while the world is in the
 * phase of the same name, drawn as a faint outline otherwise.
 */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring' | Phase;

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
  /** Phase the level starts in. Defaults to `signal`. */
  startPhase?: Phase;
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'network';

/** Theme colours + which tile textures to draw. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
  /** Backdrop style. Defaults to `hills` (the starter's parallax hills). */
  backdrop?: 'hills' | 'network';
  /** Optional texture keys that replace the starter tiles for this theme. */
  tiles?: { top?: string; fill?: string; oneway?: string; spike?: string; goal?: string };
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'deaths:changed': { deaths: number };
  'score:changed': { score: number };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    deaths: number;
    coins: number;
    score: number;
  };
  'level:complete': RunResult;
  /** The player touched a new checkpoint relay. */
  'checkpoint:reached': { x: number; y: number };
  toast: { text: string };
  'phase:changed': { phase: Phase };
  /** A flip was refused because a block would have materialised inside the player. */
  'phase:denied': { phase: Phase };
  'tuning:changed': { key: string; value: number };
  /** The AI Decoder's reachability changed (shown in Pause and the HUD). */
  'ai:status': { status: 'unknown' | 'online' | 'offline' | 'disabled' };
}

/**
 * Result handed to the ResultScene. There is no game over: deaths are counted
 * and the player respawns at the last checkpoint.
 */
export interface RunResult {
  levelId: string;
  /** Coins (data shards) collected in this level. */
  coins: number;
  /** Run score after this level. */
  score: number;
  deaths: number;
  timeMs: number;
  /** Secret shards found in this clear, and how many the level hides. */
  secrets: number;
  secretsTotal: number;
  /** Set by the save system when this clear beat the stored best. */
  newBestTime: boolean;
  newFewestDeaths: boolean;
}
