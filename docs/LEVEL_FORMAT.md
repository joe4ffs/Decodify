# Level format

A level is one JSON file in `src/levels/world1/`. It has two halves:

1. a rectangular ASCII **map**, one character per tile;
2. a list of **objects** (coins, enemies, NPCs, the goal, …) placed by tile
   coordinate.

The engine turns the map into merged collision bodies and hands each object to
the entity registry. Nothing about a specific level is hard-coded in the
loader.

Start by copying `src/levels/world1/_template.json`.

---

## A complete, minimal level

```json
{
  "id": "1-3",
  "world": 1,
  "name": "My Level",
  "theme": "dusk",
  "playerStart": { "x": 2, "y": 10 },
  "legend": {
    "#": "solid",
    "=": "oneway",
    "^": "spike",
    "S": "spring"
  },
  "map": [
    "................................................",
    "................................................",
    "................................................",
    "................................................",
    "................................................",
    "....................=====.......................",
    "................................................",
    "................................................",
    "................................................",
    "................................................",
    "................................................",
    "#########.......########........################",
    "#########.......########........################"
  ],
  "objects": [
    { "type": "goal", "x": 40, "y": 10 },
    { "type": "coin", "x": 8, "y": 10 },
    { "type": "enemy.walker", "x": 20, "y": 10 }
  ],
  "hint": "Optional one-line tip shown when the level starts."
}
```

`playerStart` decides where you appear; the map itself does not mark the spawn.
Objects are placed in tile units and may sit on empty tiles.

---

## Top-level fields

| Field         | Type                                        | Required | Notes                                                                                                                                                             |
| ------------- | ------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | string                                      | yes      | Unique. Shown on level-select cards and saved as the key.                                                                                                         |
| `world`       | number                                      | yes      | Groups levels in level select.                                                                                                                                    |
| `name`        | string                                      | yes      | Display name.                                                                                                                                                     |
| `theme`       | `"meadow" \| "cave" \| "dusk" \| "network"` | no       | Defaults to `"meadow"`. `"network"` is the Corrupted Network look: circuit tiles, red spikes, uplink exit, data-rain backdrop. Unknown themes fall back silently. |
| `tileSize`    | number                                      | no       | Defaults to `32`. Change only if you know why.                                                                                                                    |
| `playerStart` | `{ x, y }`                                  | yes      | Tile coordinates. Must not be inside a solid tile.                                                                                                                |
| `legend`      | `{ "<char>": "<kind>" }`                    | yes      | Maps map characters to tile kinds.                                                                                                                                |
| `map`         | string[]                                    | yes      | Rows of equal length. Max 400×400.                                                                                                                                |
| `objects`     | object[]                                    | no       | Everything that is not a tile.                                                                                                                                    |
| `hint`        | string                                      | no       | Toast shown for a few seconds on entry.                                                                                                                           |
| `startPhase`  | `"signal" \| "noise"`                       | no       | Cipher Phase at level start. Defaults to `"signal"`.                                                                                                              |

Validation rules are enforced by `npm run validate`; see
[Validator](#validator) below.

---

## The map

- One character per tile, left to right, top to bottom.
- **Every row must be the same length.** This is the single most common mistake.
- Empty characters are `.`, a space, or `_`. They never need a legend entry.
- Any other character must appear in `legend`, or validation fails.
- The level's pixel size is `width × tileSize` by `height × tileSize`.

### Built-in tile kinds

| Kind     | Default char | Collision                                  | Drawn as                |
| -------- | ------------ | ------------------------------------------ | ----------------------- |
| `solid`  | `#`          | Solid on all sides.                        | Grass-topped dirt       |
| `oneway` | `=`          | Solid only from above. Jump up through it. | Thin platform           |
| `spike`  | `^`          | No collision; kills on overlap.            | Spikes                  |
| `spring` | `S`          | No collision; launches the player upward.  | Bounce pad              |
| `signal` | `A`          | Solid only while the world is in SIGNAL.   | Cyan block / outline    |
| `noise`  | `B`          | Solid only while the world is in NOISE.    | Magenta block / outline |

The character is yours to choose. `legend` is what gives it meaning, so you can
use `X` for solid and `~` for spikes if that reads better to you.

```json
"legend": { "X": "solid", "~": "spike" }
```

`spike` and `spring` become real entities when the level is built, so they
already behave correctly without object entries.

### Authoring tips

- Use a monospace font in your editor so columns line up.
- Keep a full row of `#` at the bottom as a floor and a row of `#` at the left
  as a wall until the map feels right.
- Because all rows must match, build the map by copy/pasting a blank row and
  editing it, rather than typing rows from scratch.
- `npm run validate` gives the row number when a row is the wrong length.

### Cipher Phase blocks

The world is always in exactly one phase, SIGNAL or NOISE, and the player
flips it with `X` or `Shift` (150 ms cooldown). `signal` blocks collide only in
SIGNAL and `noise` blocks only in NOISE. The inactive phase is drawn as a faint
dashed outline so players can plan ahead.

```json
"legend": { "#": "solid", "A": "signal", "B": "noise" },
"startPhase": "signal"
```

**The overlap rule.** A flip is refused, with a red flash and a buzz, if a
block of the incoming phase would appear inside the player. The player is never
moved or embedded; they step away and flip again. The rule lives in
`src/systems/PhaseManager.ts` and uses the same merged rectangles as the
physics bodies (`src/utils/phaseGeometry.ts`), so what the rule tests is
exactly what the player collides with.

**Design rules**

- `playerStart` must not be inside a block that is solid in `startPhase`
  (the validator enforces this).
- Enemies that walk (`enemy.walker`) ignore phase blocks: do not stand them on
  `signal`/`noise` tiles.
- A phase block is a run of tiles like `solid`: one body per horizontal run.

---

## Objects

Each object has a `type` (a string looked up in the entity registry) and tile
coordinates `x`, `y`.

```json
{ "type": "coin", "x": 12, "y": 9 }
```

The loader converts the tile coordinate to the centre of that tile in pixels
before calling the factory. Beyond `type`, `x`, and `y`, every other field is
passed through untouched — that is how each type gets its own options.

### Built-in types

| Type              | Extra fields        | Behaviour                                            |
| ----------------- | ------------------- | ---------------------------------------------------- |
| `coin`            | —                   | Collectible worth 10 points. Bobs.                   |
| `goal`            | —                   | Level exit. **Every level needs exactly one.**       |
| `enemy.walker`    | —                   | Patrols, turns at walls and ledges. Stomp to defeat. |
| `npc.keeper`      | `name`, `lines[]`   | Friendly NPC. Bumps into them to read dialogue.      |
| `platform.moving` | `dx`, `dy`, `speed` | Glides back and forth. `dx`/`dy` are in tiles.       |

### Corrupted Signal types

| Type              | Extra fields                                           | Behaviour                                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shard.secret`    | —                                                      | Secret shard worth 100, off the main path. Stays collected after a respawn.                                                                                                                                                                              |
| `checkpoint`      | —                                                      | Relay node. Touch it to respawn here after a death, in the phase you had when you touched it. Place it on an **empty** tile just above the floor (validated).                                                                                            |
| `hazard.firewall` | `dir`, `length`, `onMs`, `offMs`, `warnMs`, `offsetMs` | Timed beam, deadly in both phases. Fires right (`"h"`) or down (`"v"`) from its tile for `length` tiles. Cycle: off, then flickering amber warning for the last `warnMs` of the off window, then on for `onMs`. Use `offsetMs` to ripple a row of beams. |
| `enemy.drone`     | `phase` (required), `dx`, `dy`, `speed`                | Packet Drone. Exists only in its `phase`: deadly there, a passable ghost in the other. Flies a fixed back-and-forth path and never collides with terrain.                                                                                                |
| `trigger.prompt`  | `text` (required, ≤ 90 chars), `w`, `h`                | Invisible zone that shows `text` as a one-time `▸` tip when the player enters it. `w` tiles wide, reaching `h` tiles up from its tile (defaults 1 and 5). Shown once per attempt: respawns don't repeat it. Place it where a new skill is first needed.  |

```json
{ "type": "checkpoint", "x": 31, "y": 14 },
{ "type": "hazard.firewall", "x": 37, "y": 10, "dir": "v", "length": 5,
  "onMs": 900, "offMs": 1500, "warnMs": 500, "offsetMs": 600 },
{ "type": "enemy.drone", "x": 65, "y": 14, "phase": "signal", "dx": 6, "speed": 110 },
{ "type": "trigger.prompt", "x": 62, "y": 14, "w": 2, "h": 4,
  "text": "This drone is solid only in SIGNAL. Flip to NOISE and walk through it." }
```

Defaults: firewall `dir: "h"`, `length: 3`, `onMs: 1200`, `offMs: 1600`,
`warnMs: 500`; windows shorter than 100 ms are clamped. Drone `speed: 90`.

**Deaths and respawns.** There are no lives. A death adds to the death counter
and restarts the scene at the last checkpoint (or `playerStart`). Timed beams
restart their cycle on every respawn, so a section always plays the same way.
For 700 ms after a respawn, beams and drones ignore the player. `R` is a fresh
attempt: timer, deaths and checkpoint reset. Shards collected before a death
stay collected.

Example with options:

```json
{
  "type": "npc.keeper",
  "x": 5,
  "y": 13,
  "name": "Keeper",
  "lines": ["Welcome.", "The spring is your friend.", "Mind the spikes."]
}
```

```json
{ "type": "platform.moving", "x": 23, "y": 13, "dx": 5, "dy": 0, "speed": 90 }
```

### Where an object sits

Most objects are centred on their tile. Two useful exceptions:

- `goal` is anchored at its **bottom** and is 96 px tall, so place it in the
  empty tile above the floor. A goal at `y: 13` stands on a floor at row 14.
- `npc.keeper` stands centred, with its name label below its feet.

### Unknown types do not crash

If a level references a type that is not registered, the loader logs a warning
and skips it. That keeps a participant's typo from making the level
unplayable. The warning lists every registered type.

---

## Validator

```bash
npm run validate
```

It checks every JSON file under `src/levels/`, except files beginning with `_`
(templates). It reports:

**Errors**

- missing or invalid `id`, `name`, `world`
- `map` not a non-empty array of strings
- rows of different lengths
- characters not covered by `legend`
- unknown tile kinds
- `playerStart` outside the map or inside a solid tile
- `playerStart` inside a phase block that is solid in `startPhase`
- `startPhase` that is not `"signal"` or `"noise"`
- `hazard.firewall` with a bad `dir`, `length`, or timing (`warnMs` longer than `offMs`)
- `enemy.drone` without a valid `phase`
- `checkpoint` placed inside a solid, spike, or phase tile
- objects without `type`/`x`/`y`
- no `goal` object
- duplicate level ids across files

**Warnings**

- objects outside the map bounds
- more than one goal (only the first is used)

The same validator runs in the unit tests, so `npm test` protects it too.

---

## Adding a level

1. Copy `src/levels/world1/_template.json` to `src/levels/world1/1-3.json`.
2. Edit `id`, `name`, map, legend, and objects.
3. Open `src/levels/worlds.ts` and add two lines:

   ```ts
   import level13 from './world1/1-3.json';
   ```

   then add it to the world's `levels` array:

   ```ts
   levels: [level11 as LevelDef, level12 as LevelDef, level13 as LevelDef],
   ```

4. Run `npm run validate`, then `npm run dev`.

Level select, the next-level button, unlocking, and saved bests all update
automatically. You do not touch any scene.

> Why the `as LevelDef` casts? JSON imports are typed structurally and the
> `legend` values come in as `string`. The validator is the real guarantee that
> the data matches the type.

---

## Levels built at runtime

A level does not have to be a file. Anything that produces a valid `LevelDef`
can be registered while the game is running — a level editor, a seed, or a
model response.

```ts
import { registerLevel } from '@/levels/worlds';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef } from '@/types';

const candidate: LevelDef = buildMyLevel();
if (validateLevel(candidate).errors.length === 0) {
  registerLevel(candidate);
  this.scene.start('Game', { levelId: candidate.id });
}
```

Runtime levels are found by `getLevel()`, so `GameScene`, the HUD, restart, and
completion all work unchanged. They do **not** appear in level select unless
you also add them to a world's `levels` array.

**Always validate generated data first.** `validateLevel` is the same check the
CLI runs; it catches ragged rows, unknown legend characters, spawns inside
walls, and a missing goal. The AI walkthrough in [AI.md](AI.md) uses this as the
type guard for a generated level.
