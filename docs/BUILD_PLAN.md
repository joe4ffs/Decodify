> Historical planning draft. For the implemented scope and current verification, see `../submission/IMPLEMENTATION_STATUS.md`. Planned features here are not shipping claims.

# Decodify: Echo Trace build plan

Planning document for the Decode December online preliminary (5 hours). Everything below is grounded in the starter at commit `0e229a9` ("Update Decodify Starter for Decode December 5h hackathon"). Statements marked **Observed** were reproduced on 2026-12-08 in this clone. Statements marked **Code** come from reading source without running them. Anything marked **Hypothesis** still needs a browser check.

---

## 0. Repository status

| Item | Status |
| --- | --- |
| Local folder | `D:\Downloads\Decodify`, cloned from `https://github.com/Forkship/Decodify_Starter.git` |
| Is it your fork? | **No.** `origin` points at upstream Forkship. Nothing has been pushed. |
| Node / npm | Node v24.14.1, npm 11.11.0 (meets the `>=22.12.0` requirement) |
| `npm install` | OK |
| Baseline `npm run check` | **Exit 0**, but only when the shell's working directory uses an uppercase drive letter (`D:\...`). See 1.4. |
| E2E smoke (`npx playwright test`) | Run 1: 1 failed, 1 passed (probably cold-build flakiness). Run 2: 2 passed. |

### Fork and clone steps (do this first; `gh` is not installed on this machine)

1. In a browser, open `https://github.com/Forkship/Decodify_Starter` and click **Fork**. Keep the repo name or rename it (for example `Decodify`). The game name inside the repo must stay Decodify.
2. Repoint this clone at the fork so the existing install is reused:
   ```powershell
   cd D:\Downloads\Decodify
   git remote rename origin upstream
   git remote add origin https://github.com/<YOUR_GITHUB_USER>/<YOUR_FORK_NAME>.git
   git push -u origin main
   ```
   For a fresh clone instead: `git clone https://github.com/<YOUR_GITHUB_USER>/<YOUR_FORK_NAME>.git D:\Downloads\Decodify`, then `cd D:\Downloads\Decodify` and `npm.cmd install`.
3. Commit the planning files (`docs/BUILD_PLAN.md`, `submission/`) whenever you choose. This run left them uncommitted.

---

## 1. Starter audit

### 1.1 What the starter already does (Code + Observed)

| Area | Where | Notes |
| --- | --- | --- |
| Boot → Title → Level Select → Game + HUD → Pause / Result | `src/main.ts`, `src/scenes/*` | Observed end to end with Playwright |
| Player controller | `src/entities/Player.ts` | Acceleration, variable jump, coyote time, jump buffer, stomp bounce, knockback. `tryAirJump()` hook. Subclass via `createPlayer` in `src/content/player.ts` |
| Live tuning | `src/config/physics.ts` (`TUNING`, `TUNING_META`), `src/ui/TuningPanel.ts` | Any key added to `TUNING_META` appears in the `~` panel automatically |
| Level data | `src/levels/world1/1-1.json`, `1-2.json`, `_template.json`; registry in `src/levels/worlds.ts` | ASCII map + objects. `registerLevel()` handles runtime levels |
| Tile kinds | `src/data/legend.ts`, `src/types.ts` (`TileKind`) | `solid`, `oneway`, `spike`, `spring` only |
| Level build | `src/systems/LevelManager.ts` | Merged static bodies per row run. Objects go through `createEntity` (`src/core/Registry.ts`) |
| Entities | `src/entities/` | Coin, Walker (`enemies/Walker.ts`), Npc (`setLines`), Goal, MovingPlatform, Spikes, Spring |
| Entity registration | `src/content/index.ts` | `registerEntity('type', factory)`. Unknown types warn and are skipped (they don't crash) |
| Riding platforms | `GameScene.carryRiders()` | Moves the player by each platform's per-frame delta |
| Run state | `src/systems/GameState.ts` | Lives, score, run coins, and level coins persist across `scene.restart` |
| Save | `src/systems/SaveManager.ts` | `decodify.save.v1`: `unlocked[]`, `best{}`. `unlockAll(ids)` |
| Event bus | `src/core/EventBus.ts`, `GameEvents` in `src/types.ts` | The HUD is driven only by bus events |
| Input | `src/systems/InputManager.ts` | Intents: left, right, down, jumpHeld, `consumeJump()`. Touch via `setTouch` |
| Art | `src/core/textures.ts` | Every texture is drawn by canvas at boot. No external assets |
| AI seam | `src/ai/client.ts` | `ask`, `askJson`, `askLines`, fixed 25 s timeout, return `null` on failure. Nothing imports it yet |
| Check gate | `scripts/verify-submission.ts` | Identity checks (`package.json` name, `<title>`, README first heading, `DECODIFY` in `BootScene.ts`), a key-pattern scan of `src/`, then validate, typecheck, test, build |
| Tests | `tests/unit/*.test.ts` (25 tests), `tests/e2e/smoke.spec.ts` (2 tests) | The validator test also protects level JSON |

### 1.2 Judge shortcut and flow checks

| Check | Result |
| --- | --- |
| `U` on Level Select | **Observed:** save becomes `unlocked: ["1-1","1-2"]` and both cards show PLAY. **Code:** it unlocks `WORLDS[*].levels` only, so new levels must be added to `WORLDS`, not just `registerLevel` |
| `Esc` pause / resume | **Observed:** Game → Pause → Game |
| `R` restart | **Observed:** player x 959 → 80 (back to spawn) |
| 1-1 → Result → Enter → 1-2 → Result | **Observed** (goal reached by teleport in the script; the level wasn't hand-played) |
| Console errors | **Observed:** none. Headless runs only logged WebGL `ReadPixels` performance warnings caused by screenshots |

### 1.3 Genuine UX and gameplay problems

**Observed (reproduced, screenshots in `submission/screenshots/`):**

1. **Coin and score farming after death.** Collect coins, die on spikes, and the respawned coins count again (HUD 16 → 18, score 160 → 180 for the same coins). Cause: `GameScene.killPlayer` → `scene.restart` respawns every coin, but `gameState.coins` and `score` survive the restart.
2. **No checkpoints.** Every death restarts the level from `playerStart`, yet the PDF's pre-submission checklist asks judges to check "checkpoints".
3. **Level Select can't fit 4+ levels.** With 4 cards in one world, cards clip off both screen edges (`starter-12-select-4-cards-one-world.png`). Card width 230 + gap 34 is hard-coded in `LevelSelectScene.createCard`.
4. **The hint toast covers the gameplay lane.** It sits at `y = HEIGHT-74`, right over the floor row where walkers patrol, for about 4.6 s at level start (`starter-04-level-1-1-start.png`, `starter-10-level-1-2-npc.png`).
5. **The result screen overlaps itself.** "Lives remaining" collides with "best on this level" (`ResultScene` text at y 236 + 3 lines vs y 316). Its numbers are also inconsistent: "Coins collected 20" is the run total, while best shows "2 coins" (level total).
6. **The final level has no ending.** After the last level, Result shows two buttons that do the same thing ("Back to level select", "Level select").
7. **The Level Select subtitle is unreadable.** "Beat a level to unlock the next one" is drawn under a cloud.
8. **Starter identity leaks into the game.** Title tagline "a platformer starter kit", footer "Workshop build 0.1", and the 1-2 Keeper says "Welcome to the workshop!" and "Open src/content/index.ts…".
9. **Silent game.** No audio code exists (`grep` for `AudioContext` / `sound.` in `src/` finds nothing).

**Code-derived (not yet reproduced in a browser):**

10. **The Down / S drop-through isn't implemented.** `input.down` is defined but never read anywhere in `src/`. The PDF lists it as a default control.
11. **Two worlds overflow vertically.** A second world row puts card centres at y = 168 + 210 + 108 = 486 with height 168, so cards extend to y 570 on a 540 px canvas. My in-browser probe of this case rendered a black frame because of a scene-restart race in the probe script, so the overflow is computed, not observed.
12. **The last hit can still complete the level.** `handleEnemy` → `gameOver()` waits 120 ms. Reaching the goal inside that window shows LEVEL COMPLETE with 0 lives (seen once in the scripted run, which used a goal teleport).

**Hypotheses (need a human playtest):**

- The default jump is about 111 px, roughly 3.5 tiles (`docs/TUNING.md`). The 4-tile pits in 1-1 (columns 20–23, 40–43) are probably fine at full speed but punishing for first-time players.
- A naive "hold right and jump every 0.5 s" script stalled near x ≈ 958 in 1-1 and lost one life to a walker. That points to an early difficulty spike at the first walker / spike cluster.

### 1.4 Environment gotcha: drive-letter casing breaks the unit tests

From `d:\Downloads\Decodify` (lowercase drive, which VS Code's terminal often uses), `npm run check` **fails** at `npm run test` with `TypeError: Cannot read properties of undefined (reading 'config')` in all four test files. From `D:\Downloads\Decodify` the same command passes 25/25 and the whole check exits 0. Vitest 5 on Windows loads two module instances when the drive-letter case differs. **Before running checks, always `cd D:\Downloads\Decodify` (uppercase D) in PowerShell.** Judges on a clean machine won't hit this, but your recording might.

### 1.5 Extension points that make the plan fast

- **New object types**: one class plus `registerEntity` in `src/content/index.ts`. Unknown types are skipped, so level JSON can be written *before* the entity exists. This enables parallel work.
- **Platforms that carry the player**: `groups.platforms` + `carryRiders()` already handle kinematic bodies.
- **Live-tunable numbers**: add to `TUNING` / `TUNING_META` and they appear in `~` with persistence.
- **HUD wiring**: add events to `GameEvents` and subscribe in `HudScene`.
- **Validator**: `src/utils/validateLevel.ts` runs in both `npm run validate` and unit tests. Unknown top-level level fields are allowed, so an `encounters` array won't break validation.
- **Run-state singleton**: `gameState` survives `scene.restart`, which is the natural home for checkpoint and collected-coin state.

### 1.6 Requirements reconciliation

| # | Requirement | Source | Plan coverage | Status now |
| --- | --- | --- | --- | --- |
| R1 | Keep "Decodify" on title screen, `index.html` tab, README heading, `package.json` | PDF p3; enforced by `verify-submission.ts` | Title stays `DECODIFY` with tagline "Echo Trace" underneath. Don't touch `<title>` beyond appending. Keep README H1 | Pending implementation |
| R2 | Boots, plays 1 → last with zero crashes | PDF p3 | Sequence 1-1 → 1-2 → 2-1 → 2-2 via `nextLevel()`. E2E test extended | Pending |
| R3 | ≥2 new playable levels | PDF p3 | 2-1 "Trace Route", 2-2 "Race Condition" | Pending |
| R4 | ≥1 custom entity / mechanic | PDF p3 | Echo (signature) + Plate/Gate + Checkpoint | Pending |
| R5 | Polish and feedback | PDF p3 | Synth SFX, echo HUD, trace line, checkpoints, toast reposition, ending screen | Pending |
| R6 | README: levels, mechanics, controls, credits, offline AI | PDF p3 | `submission/README_DRAFT.md` → merge into `README.md` after implementation | Draft ready |
| R7 | Clean repo, `npm run check` exit 0, 2–5 min video | PDF p3, p8 | See checklist | Baseline green |
| — | `U` unlocks all levels | PDF p4, p9 | New levels live in `WORLDS` | Baseline OK |
| — | No keys in `src/`, no `.env.local` or `node_modules` committed | PDF p4 | `.gitignore` already covers `*.local`. Key held server-side by the dev proxy | Baseline OK |
| — | AI offline fallback; no crash or hang when the gateway is off | PDF p4, p7 | Deterministic hint ladder is always shown first | Pending |
| — | Project title, summary, GitHub link, slides, demo video **≤ 3:00** | Event announcement (as relayed by the user) | Video targets 2:50–2:55, inside both the PDF's 2–5 min and the 3:00 cap | Drafts ready |
| — | Live URL | Optional in both | Netlify/Vercel static `dist/` if time allows. AI then runs offline-only | Optional |

**Conflicts and how they are resolved:**
- *Video length*: the PDF says 2–5 min and the announcement caps it at 3 min. Target 2:50–2:55.
- *"Sound synth already built"* (PDF p2) vs README "ships silent", and no audio code exists. We build our own synth, so the conflict doesn't matter for us.
- *Default controls list Down/S drop-through* (PDF p10), but it's unimplemented. Either implement it (≈15 min, cut list) or keep it out of the README.
- *Submission title*: the rules forbid renaming the game. "Decodify: Echo Trace" keeps the name. **Assumption:** a subtitle is acceptable. If organisers object, submit as "Decodify".

---

## 2. Concepts

### Which ideas other teams will likely converge on

Most likely: (1) Bouncer/Gem reskins straight from `docs/CHALLENGES.md`; (2) double jump or dash (Challenge 8's stretch list names both); (3) a new colour theme ("night", "cave"); (4) AI NPC dialogue via Demo A, the cheapest AI path; (5) "decode" literalism: collect letters or bits to unlock a door. Anything in this list earns little Creativity credit.

### Concept A: Echo Trace (**winner**)

- **Core action:** move normally. Press **E** to spawn an *Echo* that replays your last 2.5 s of movement, then freezes into a solid data block for 2.5 s.
- **Original mechanic:** you program a helper with your own past movement. It holds pressure plates while you're elsewhere, and its frozen end-point becomes a step you placed in time.
- **15-second moment:** run to a wall too tall to jump, press E, step back. Your ghost re-walks the last 2.5 s, crystallises at the wall's foot, and you climb your past self. Later: press E at a spring's apex and your ghost banks a block in mid-air.
- **Stage concepts:** 2-1 "Trace Route" (teach replay → plates → step-block). 2-2 "Race Condition" (combine with springs, moving platforms, and walkers that also press plates).
- **Estimate:** 1 h 15 min for mechanic + plate/gate, 1 h 30 min for two levels.
- **Biggest risk:** the frozen block as a collider. If it spawns overlapping the player, one-way collision can snap or wedge them. Mitigation: one-way top-only body, collision enabled only once the player's bottom is above the block's top. Replaying echoes are intangible.

### Concept B: Parity Flip

- **Core action:** press F to flip the world bit. Tiles marked `0` are solid when the bit is 0, tiles marked `1` when it's 1.
- **Mechanic:** two interleaved tile layers, toggled mid-air.
- **15-second moment:** a wall becomes a floor mid-jump.
- **Stages:** "Even/Odd" (teach), "Checksum" (flip with moving platforms).
- **Estimate:** 2 h 30 min total.
- **Biggest risk:** flipping while overlapping a now-solid tile embeds the player. That needs a blocked-flip rule.
- **Convergence:** high. A "bits" theme is the obvious reading of "Decode", and colour/phase-swap blocks are a well-worn genre mechanic.

### Concept C: Cipher Locks

- **Core action:** collect glyph shards, then arrange them at a lock to decode a word that opens a gate. AI writes riddles.
- **15-second moment:** weak. It's a menu, not movement.
- **Stages:** "Alphabet Garden", "Vault".
- **Estimate:** 3 h+ (UI-heavy).
- **Biggest risk:** puzzle-input UI eats the schedule, and it reads as "another collectible".
- **Convergence:** very high, given the event name.

### Rubric comparison (1–5 per criterion, weighted)

| Criterion (weight) | A Echo Trace | B Parity Flip | C Cipher Locks |
| --- | --- | --- | --- |
| Gameplay and Fun (30%) | **4.5**: every puzzle is movement; the player authors the solution | 4.0: snappy, but reaction-only | 2.5: stops the platforming |
| Technical Execution (25%) | 3.5: replay buffer, state machine, collider edge cases (testable pure core) | **4.5**: tiny and robust | 4.0: mostly UI |
| Creativity and Identity (25%) | **5.0**: nobody else ships "climb your past self" from this starter | 3.0: likely duplicated | 3.0: literal theme |
| Craft and Polish (20%) | **4.0**: ghost + trace line are inherently readable | 4.0 | 3.5 |
| **Weighted /100** | **85.5** | 77.5 | 64.0 |
| AI fit (+15%) | Medium: stuck-detection coach | Low | High (riddles), but riddles don't fix C's gameplay gap |

**Decision: Concept A, Echo Trace.** It's the only concept whose signature moment is visual, explains itself in one GIF, and changes how the player thinks. B is the fallback if the hour-one slice fails (see the cut list).

**Recognisable without art:** the dotted trace line that always trails the player, and a translucent copy of the player repeating their exact moves. Grey boxes would still read as Echo Trace.

---

## 3. The winning design

### 3.1 Pitch

> **Decodify: Echo Trace**: a platformer where your last 2.5 seconds become a teammate. Press E, and a replay of your past self walks the path again, holds the switch, and then freezes into a block you can climb.

**What the player does repeatedly:** perform a short motion on purpose (stand on a plate, walk to a wall, launch off a spring), press E, then use the Echo's replay and the frozen block it leaves behind.

### 3.2 Signature mechanic spec: Echo

| Aspect | Spec |
| --- | --- |
| Recording | Always on. The player's centre, flip, and animation frame are sampled at a fixed 60 Hz into a ring buffer holding `TUNING.traceSeconds` (2.5 s = 150 samples). The buffer clears on (re)spawn |
| Input | **E** or **K** (keyboard), plus an on-screen **ECHO** button for touch. `input.consumeEcho()` mirrors `consumeJump()` |
| Preconditions | Buffer holds ≥ 0.5 s; not dead or finished; cooldown `TUNING.echoCooldownMs` (400 ms) elapsed |
| State change | Any existing Echo is dissolved. A new Echo spawns at the oldest sample and **replays** the buffer at real time (`replay`, 2.5 s). In this state it is intangible to the player but **presses plates**. At the last sample it becomes **stamp**: a 32×32 one-way-top block whose bottom sits at the echo's feet (so its top is 1 tile above where your feet were when you pressed E), for `TUNING.stampMs` (2.5 s). The echo is usable as a stamp from 2.5 s to 5.0 s after the press. Then **dissolve** (200 ms) and gone |
| Decision | *Which* 2.5 seconds to commit and *where you'll be* while it plays. You choose between a plate-holder (replay), a step (stamp), or both from one recording |
| Audiovisual cue | Trace line: up to 30 dots along the buffer behind the player. Faint while filling, bright cyan when ready. Echo: player texture tinted `0x5ef6ff`, alpha 0.55, ADD blend, 2-frame flicker. Stamp: white outline flash + "freeze" chime, then a cyan block with a `</>` glyph. Spawn: rising 3-note synth arpeggio + small particle burst. Dissolve: falling blip + particles |
| HUD | Echo widget at HUD left after score: icon + 5-segment bar + label `READY` / `REPLAY 1.8s` / `BLOCK 1.2s` / `CHARGING`. Driven by a bus event `echo:changed` |
| Reset | Death, `R`, pause-quit, level change: `scene.restart` destroys the echo and the recorder (both are scene members). Pause freezes replay because the echo is advanced from `GameScene.update`, not timers. Checkpoint respawn clears the buffer so the first echo can't replay pre-death movement |
| Safety rules | The stamp is collidable only after the player's body bottom is ≤ stamp top + 2 px (`processCallback`), so it never wedges an overlapping player. Gates don't close while the player or a stamp overlaps them (closing is deferred) |

### 3.3 Supporting entities

- **`plate`** `{ "type":"plate", "x", "y", "channel":"A" }`: floor switch. Pressed while overlapped by the player, a replaying Echo, a stamp, or a walker.
- **`gate`** `{ "type":"gate", "x", "y", "h":3, "channel":"A", "invert":false }`: a solid column `h` tiles tall, open while any plate on its channel is pressed. Closes after 250 ms grace. Solid for the player and enemies.
- **`checkpoint`** `{ "type":"checkpoint", "x", "y" }`: a flag that lights on touch. Saves the respawn point in `gameState` for the current level attempt. Also fixes coin farming (see 3.6).

### 3.4 New levels

Grid: 32 px tiles, 17 rows like the starter. Default jump ≈ 3.5 tiles, so a 4-tile wall is unjumpable while a 1-tile stamp + jump (32 + 111 = 143 px > 128 px) clears it with a 15 px margin. Spring apex ≈ 263 px ≈ 8.2 tiles.

#### 2-1 "Trace Route": teach safely, then test (≈ 90–120 s for a first-timer)

| # | Encounter | What it teaches | Danger | Pacing |
| --- | --- | --- | --- | --- |
| 1 | Flat corridor, NPC **Ada** ("I debug loops. You *are* one."). The trace line is visible behind you | The trace exists | None | 10 s |
| 2 | **Plate → Gate (A)**: plate at x=12, gate 3 tiles tall at x=17 on flat ground. Standing on the plate opens the gate; walking to it closes it. Hint: "Stand on the plate, walk to the gate, then press E." Echo replays the stand → gate opens while you're at it | Replay holds plates | None | 20 s |
| — | **Checkpoint 1** | | | |
| 3 | **The Wall**: 4-tile wall on flat ground. Walk to its foot, press E, step back. Echo re-walks, freezes as a block at the foot, climb | Stamp = step | None (fall just lands you on the floor) | 20 s |
| 4 | **Wall + plate in one recording**: plate in a dip 5 tiles before a 4-tile wall topped by gate B. Stand on the plate ~1 s, walk to the wall, press E. The replay holds B open; the stamp lands at the wall foot. Climb and pass before B closes | Both uses from one trace | Spikes in the dip floor away from the plate (one life) | 30 s |
| — | **Checkpoint 2** | | | |
| 5 | **Victory lap**: a 3-tile pit with walker and coin arc, goal | Release | Low | 10 s |

#### 2-2 "Race Condition": combine with existing movement (≈ 120–150 s)

| # | Encounter | Combination | Pacing |
| --- | --- | --- | --- |
| 1 | **Spring bank**: a spring beside one-way steps that top out at 6 tiles; the exit ledge is 11 tiles up. From the steps you reach only 9.5 tiles. Spring → press E at the apex (≈8.2 tiles) → climb the steps within ~4 s → jump onto the banked block (top ≈9.2) → jump to the ledge (≈12.7). A second spring launch can't land on the block because its apex is below the block top, so the steps are required | Spring + stamp (the standout clip) | 25 s |
| — | **Checkpoint 1** | | |
| 2 | **Ride and hold**: moving platform shuttles across a pit, plate C on the far side opens gate C on the near side's upper route (coins) | Moving platform + replay | 25 s |
| 3 | **Walker as accomplice**: a walker patrols a closed pocket containing plate D, opening gate D periodically. Time your run, or stomp the walker (gate then needs your echo) | Enemies press plates; player choice | 25 s |
| — | **Checkpoint 2** | | |
| 4 | **Race condition finale**: gates E and F on the same channel, 8 tiles apart over spikes, plate before both. Record: hold plate → run → E at first gate. Replay holds both open just long enough. One-way platforms give a recovery route | Timing + spikes + one-way | 35 s |
| 5 | Goal + Ada closing line, then the ending screen | | 10 s |

Every encounter can be retried endlessly (no charges, Echo always available), so there are no softlocks. A **design rule** keeps it that way: every gate has a plate reachable without passing that gate.

### 3.5 Improvements to 1-1, 1-2, and the surrounding UX (high impact, small cost)

1. **Checkpoints** in 1-1 (column 32) and 1-2 (column 30); coin-farm fix.
2. **Rewrite the 1-2 Keeper** as Ada, foreshadowing: "Something keeps repeating out east. Like a footstep stuck in a loop." Add one inert plate in 1-2 as a visual tease.
3. **Toast moves** to y = 84 (under the HUD bar), so it never covers the floor lane.
4. **Level Select layout**: two rows (Sector 1: Meadow, Sector 2: Echo), cards 200×120, all fully on-screen at 960×540. Subtitle gets a dark backing plate.
5. **Result screen**: fix the overlap, show level coins consistently, single primary action. After the final level, an **ending screen** "LOOP CLOSED" with run time, deaths, echoes used, and credits.
6. **Title**: keep `DECODIFY`; tagline "Echo Trace: replay yourself to break the loop"; controls line adds `E echo · M mute`; drop "Workshop build 0.1".
7. **Synth SFX** (jump, coin, stomp, hurt, echo spawn / freeze / dissolve, plate click, gate open, checkpoint, goal) + `M` mute persisted to `decodify.muted.v1`.
8. **Death hitstop** of 60 ms + existing shake.

### 3.6 Visual and audio direction

- **Palette:** keep the starter's friendly meadow for Sector 1 (familiar, so the change reads as progression). Sector 2 uses a new `circuit` theme: deep navy sky `0x0e1630`, far hills `0x15284a`, near `0x1d3b5e`, cloud `0x2b6f8f`, accent `0x5ef6ff`. Cyan belongs **only** to Echo things (trace dots, echo, stamps, plates, gates), so the mechanic's state is always the brightest colour on screen.
- **Art:** extend `src/core/textures.ts` with `drawPlate`, `drawGate`, `drawCheckpoint`, `drawStamp` (canvas-drawn, so no licence to audit). Hero stays the starter hero (identity comes from the mechanic, not art).
- **Audio:** Web Audio oscillators generated in code (`src/core/sfx.ts`). No audio files, no licences. Music is cut by default; a 4-bar arpeggio loop is a stretch goal.
- **Where state shows:** in-world trace dots (readiness and the exact path the echo will take), the echo itself (replay), the stamp block plus a draining outline (stamp time left), plate glow and gate slide (channel state), and the HUD echo widget (redundant numeric readout for accessibility).

---

## 4. Stack and implementation design

### 4.1 Stack decision

**Phaser 3.90 + TypeScript 5.9 + Vite 8 + Vitest + Playwright, exactly as shipped. No new runtime or dev dependencies.**

| Considered | What it would save | Cost | Verdict |
| --- | --- | --- | --- |
| Tone.js / Howler for audio | Envelope helpers | +100–300 KB, autoplay quirks, licence and README entry | No. Twelve lines of Web Audio cover it |
| Tiled + tilemap loader | Visual level editing | Format conversion; breaks `validateLevel` | No. ASCII maps are faster for 2 levels |
| zod for AI output | Schema validation | +1 dep for one 6-field object | No. A hand-written type guard is clearer |
| Matter.js physics | Better stacking | Rewrite of every collider | No |

### 4.2 Implementation map (in build order)

| # | Feature | Files / symbols | Acceptance criteria | Test |
| --- | --- | --- | --- | --- |
| 1 | Trace recorder (pure) | **new** `src/systems/TraceRecorder.ts`: `class TraceRecorder { push(s), samples(), duration(), clear() }`, fixed-step `accumulate(deltaMs, sample)` | Holds exactly `traceSeconds*60` samples; oldest first; clear empties | **new** `tests/unit/traceRecorder.test.ts` (capacity, ordering, fixed-step with uneven deltas) |
| 2 | Tunables | `src/config/physics.ts`: add `traceSeconds: 2.5`, `stampMs: 2500`, `echoCooldownMs: 400` to `TUNING` + `TUNING_META` | Appear in the `~` panel; `0` resets | Manual in panel |
| 3 | Echo input | `src/systems/InputManager.ts`: `ECHO_KEYS=['KeyE','KeyK']`, `echoQueued`, `consumeEcho()`, `setTouch('echo')`. `src/ui/TouchControls.ts`: ECHO button | One press → one echo; held key doesn't repeat; `clearTransient` clears it | Manual; e2e press E |
| 4 | Echo entity | **new** `src/entities/Echo.ts`: `state: 'replay'|'stamp'|'dissolve'`, `step(dtMs)`, `get pressing(): boolean`, `canSupport(player)`. `src/scenes/GameScene.ts`: `groups.echoes`, `recorder`, `echo?`, `spawnEcho()`, hook in `update()` after `player.update`, collider `player↔echoes` with process callback `echo.state==='stamp' && player.body.bottom <= echo.body.top+2` | Replay matches the trace path; stamp supports the player; never wedges; pause freezes it; restart clears it | **Slice test in hour 1** in a sandbox level; e2e: press E, wait 2.6 s, assert `echo.state==='stamp'` |
| 5 | Plates and gates | **new** `src/entities/Plate.ts`, `src/entities/Gate.ts`; register `plate`, `gate` in `src/content/index.ts`; `GameScene`: `groups.plates`, `groups.gates`, colliders `player↔gates`, `enemies↔gates`, per-frame `updateChannels()` (rect overlap of player / echo / enemies vs plates → `Set<channel>` → `gate.setOpen()`) | Gate opens within 1 frame of press; closes after 250 ms; never closes onto the player or a stamp | **new** pure `src/systems/channels.ts` (`resolveChannels(presses, gates)`) + `tests/unit/channels.test.ts` |
| 6 | Validator rules | `src/utils/validateLevel.ts`: warn if a `gate` channel has no `plate` (or vice versa), error if `gate.h` < 1 | `npm run validate` catches typos | Extend `tests/unit/validateLevel.test.ts` |
| 7 | Checkpoints + coin fix | **new** `src/entities/Checkpoint.ts`; `GameState`: `checkpoint?: {levelId,x,y}`, `collectedCoins: Set<number>`, `startLevel` clears both, new `respawn()` keeps them; `LevelManager.spawnObjects`: pass `index` in spec; coin factory skips already-collected indices; `GameScene.create` spawns at checkpoint; `R` calls `gameState.restartLevel()` (removes this level's coins from totals, clears checkpoint) | Death → respawn at last flag with coins kept and not re-spawned; `R` → full level reset; score can't be farmed | **new** `tests/unit/gameState.test.ts` (respawn keeps, restart reverts, no double count) |
| 8 | Levels 2-1, 2-2 | **new** `src/levels/world2/2-1.json`, `2-2.json`; `src/levels/worlds.ts`: `WORLDS[1] = { id: 2, name: 'Echo Sector', levels: [...] }`; theme `circuit` in `src/types.ts` (`ThemeName`) + `src/config/theme.ts` | Validate passes; 1-2 → 2-1 → 2-2 via Next; `U` unlocks all 4 | `npm run validate`; e2e extended to teleport through all 4 |
| 9 | Level Select layout | `src/scenes/LevelSelectScene.ts` (`createCard` sizes from count; row y from world index) | 2 worlds × 2 cards fully visible; Digit 1-4 quick-play; `U` still restarts the scene | Screenshot at 960×540 |
| 10 | HUD echo widget + toast | `src/types.ts` `GameEvents`: `'echo:changed': { state, remainingMs }`, `'checkpoint:reached'`; `src/scenes/HudScene.ts` | Widget states visible; toast at y=84 | Screenshot |
| 11 | Synth SFX + mute | **new** `src/core/sfx.ts` (`sfx.play(name)`, lazy `AudioContext` on first gesture, `M` toggle, `decodify.muted.v1`); calls in `Player` (jump), `GameScene` handlers, `Echo`, `Gate`, `Checkpoint` | Every listed event audible; `M` mutes instantly and persists; zero errors when `AudioContext` is unavailable | Manual; unit test mute persistence with a memory storage |
| 12 | Result / ending / title | `src/scenes/ResultScene.ts` (layout, final ending), `src/scenes/BootScene.ts` `TitleScene` (tagline, controls; keep `DECODIFY`) | No overlaps; final level shows ending + credits; `npm run check` identity still passes | Screenshot + check |
| 13 | Hint ladder (deterministic) | Level JSON `encounters: [{ id, x0, x1, goal, hints: [t1, t2, t3] }]`; **new** `src/systems/HintCoach.ts` (stuck detection: ≥2 deaths in zone **or** ≥35 s in zone) → toast "ADA: …" | Hints escalate; never more than one per 20 s | Unit test the trigger logic (pure) |
| 14 | AI coach (optional, time-boxed) | **new** `src/ai/hintCoach.ts`; `src/ai/client.ts` add `AskOptions.timeoutMs`; `vite.config.ts` proxy `configure` injects `Authorization` from server-only `FREELLMAPI_KEY` | See 4.4 | Online/offline manual + unit test of the response guard |

### 4.3 Rules coverage (collisions, death, restart, pause, completion, unlock)

| Situation | Required behaviour | Where |
| --- | --- | --- |
| Player vs replaying echo | No collision | Process callback in the `player↔echoes` collider |
| Player vs stamp | Lands on top only; walking through sideways is fine | One-way body + process callback |
| Stamp spawns overlapping the player | No snap; becomes solid only once the player is above it | Process callback |
| Gate closing on player / stamp / walker | Deferred until clear | `Gate.setOpen(false)` checks overlap |
| Walker vs gate | Blocked when closed | `enemies↔gates` collider |
| Death (spikes, pit, last life) | Echo and recorder discarded; respawn at checkpoint; coins not re-spawned | `killPlayer` → `scene.restart` + `gameState.respawn()` |
| `R` | Full level reset: start position, checkpoint cleared, level coins removed from totals | `bindKeys` |
| Pause / resume | Echo replay and stamp timers freeze (driven by `update`) | Inherent |
| Pause → Restart / Quit | Same as `R` / leaves cleanly | `PauseScene` (unchanged API) |
| Final level complete | Ending screen; `save.recordBest`; no "next" | `ResultScene` |
| `U` | Unlocks 1-1, 1-2, 2-1, 2-2 | Unchanged code; levels added to `WORLDS` |
| Game over | Unchanged, plus checkpoint cleared | `finishRun` |

### 4.4 AI feature evaluation: "Ada, the live debugger"

**Feature:** when the player is stuck in an encounter, Ada gives a one-line hint that reflects *what they actually did* (for example, "Your echo ended 3 tiles short of the wall. Press E closer to it.").

| | Deterministic ladder (ships regardless) | AI coach (bonus) |
| --- | --- | --- |
| Value | 3 authored hints per encounter, escalating | Diagnoses the specific failure from telemetry |
| Reliability | 100% | Network-dependent |
| Cost | ~25 min | ~45 min on top |
| Demo clarity | "Hint appears" | "Hint mentions my exact mistake", then the same moment offline shows the authored hint |

**Recommendation:** ship the deterministic ladder as polish. Add AI only if the Echo, both levels, and checkpoints are done by **3:30**. **Hard cut at 4:00.** If cut, remove the bonus claim everywhere (summary, README, deck, video).

**Spec (if built):**
- **Trigger:** the same stuck event as the ladder, at most 1 request per encounter per 30 s and 6 per level. Fire-and-forget from the stuck handler, never from `update()`.
- **Minimal state sent:**
  ```json
  { "level": "2-1", "encounter": "wall-plate", "goal": "hold plate B with the replay, climb the stamp",
    "deaths": 3, "secondsInZone": 41, "echoesUsed": 2,
    "lastEcho": { "pressedPlate": false, "stampDistanceToWallTiles": 3 }, "hintTierShown": 1 }
  ```
  No personal data and no free text from the player.
- **Structured output:** `{ "hint": string, "focus": "plate" | "stamp" | "timing" | "spring" | "route" }`
- **Validation (type guard):** `hint` is a single line, 8–90 chars, no URLs or `<`, and `focus` is in the enum. Otherwise `null`.
- **Timeout:** `timeoutMs: 6000` (new option on `ask`); the default 25 s is too long for a hint.
- **Fallback:** the deterministic hint tier is shown **immediately**. If a valid AI hint arrives within 6 s *and* the player is still in that encounter, it replaces the toast, labelled `ADA ✦ live`. Otherwise nothing changes. Progression never waits on it.
- **Secrets:** browser calls `/llm/v1/...` with no key. The Vite dev proxy adds `Authorization: Bearer ${FREELLMAPI_KEY}` from `.env.local` (non-`VITE_` variable, never bundled). The static `dist/` and any live URL run offline-only (the AI call returns `null` and the ladder shows). Never put a real key in `VITE_AI_API_KEY`.
- **Test:** gateway on → stuck → `✦ live` hint. Gateway off (stop FreeLLMAPI) → same moment → authored hint, no console errors, no stall. Also: block `/llm` in DevTools.

---

## 5. Five-hour schedule (one developer)

Times are elapsed from the event start (0:00).

| Time | Deliverable | Validation |
| --- | --- | --- |
| 0:00–0:10 | Fork, repoint remote (section 0), `npm.cmd install`, `cd D:\Downloads\Decodify`, `npm.cmd run check` | Check exits 0 |
| 0:10–0:20 | Commit plan files; sandbox level `2-1` draft (flat floor + 4-tile wall) registered in a new World 2 | `npm run validate` |
| 0:20–0:35 | `TraceRecorder` + unit test; tunables; `consumeEcho` | `npm test` |
| 0:35–1:00 | `Echo` replay + stamp + collider rules; trace dots | **Milestone 1 (≤1:00): in the browser, climb a 4-tile wall using your own stamp** |
| 1:00–1:25 | `Plate`, `Gate`, `channels.ts` + test; validator rule | Plate/gate works in sandbox; `npm test` |
| 1:25–1:45 | Checkpoint + coin-farm fix + `gameState` test | Die after coins → no double count |
| 1:45–2:25 | Level 2-1 complete (5 encounters, 2 checkpoints, Ada) | Play it start to finish twice; `npm run check` |
| 2:25–3:10 | Level 2-2 complete | Play it start to finish; `npm run check` |
| 3:10–3:30 | HUD echo widget, toast reposition, Level Select layout, synth SFX + mute | Screenshots; `check` |
| 3:30–3:45 | Deterministic hint ladder; Result/ending/title fixes; 1-2 Ada rewrite + 1-1/1-2 checkpoints | Full 1-1→2-2 run |
| 3:45–4:00 | **AI coach (time-boxed). Hard cut at 4:00.** | Online + offline proof |
| 4:00–4:15 | README from `submission/README_DRAFT.md`; extend e2e to 4 levels; final copy pass | `check` green → **Feature freeze 4:15** |
| 4:15–4:30 | Fresh-profile playthrough (Incognito), `U` check, secret scan, `git status` clean, commit + push | Checklist items ticked |
| 4:30–4:45 | Record video (script in `submission/DEMO_SCRIPT.md`), trim to 2:50–2:55 | Plays back, has captions/voice, ≤ 3:00 |
| 4:45–5:00 | Export deck PDF, fill URLs in `PROJECT_SUMMARY.md`, set permissions, submit | Submission form confirmation |

**Cut times:** AI starts no later than 3:45 and stops at 4:00. Music, drop-through, and the walker-as-accomplice encounter are cut if Level 2-2 isn't playable by 3:10. Anything not merged by 4:15 is dropped.

### Late start (about 3 hours left)

| Time | Deliverable |
| --- | --- |
| 0:00–0:10 | Setup + check |
| 0:10–0:55 | Recorder + Echo (stamp only; replay still visual) + plate/gate |
| 0:55–1:20 | Checkpoint + coin fix |
| 1:20–2:00 | 2-1 (3 encounters) + 2-2 (spring bank + finale only) |
| 2:00–2:15 | SFX minimal (echo, jump, goal), toast move, Level Select layout. **No AI.** Freeze at 2:15 |
| 2:15–3:00 | README, check, record, submit |

### Parallel split (if teammates are available)

| Person | Owns | First hand-off |
| --- | --- | --- |
| 1 (engine) | Recorder, Echo, Plate/Gate, channels, tests | Echo in sandbox by 1:00 |
| 2 (levels) | 2-1, 2-2 JSON, checkpoints in 1-1/1-2, `circuit` theme. Can author immediately: unknown types are skipped until person 1 registers them | Greybox 2-1 by 1:00 |
| 3 (UX/audio) | SFX + mute, HUD widget, toast, Level Select, Result/ending/title | Level Select + toast by 1:30 |
| 4 (AI + submission) | Hint ladder, AI coach, README, deck, video script, recording | Ladder by 2:30, AI cut 4:00 |

Merge rule: everyone rebases on `main` hourly and runs `npm.cmd run check` from `D:\` before pushing.

---

## 6. Cut list (in order of what goes first)

1. Background music loop
2. AI coach (keep the deterministic ladder)
3. Walker-as-accomplice encounter in 2-2 (replace with a second plate)
4. Drop-through on Down/S (don't list it in the README if cut)
5. Ending-screen stats (keep the screen and credits)
6. Echo animation-frame replay (replay position only; idle frame)
7. **Emergency fallback at 1:15:** if the stamp collider is still unreliable, ship replay + plates only (no stamp). If the Echo itself fails, pivot to Concept B (Parity Flip) using the same levels' layout ideas.

**Never cut:** two complete levels, checkpoints, `U`, `npm run check` green, README, video.

---

## 7. Verification matrix

| Feature | Unit | E2E / scripted | Manual (browser) | Done when |
| --- | --- | --- | --- | --- |
| Trace recorder | `traceRecorder.test.ts` | — | Dots follow the path | Tests green |
| Echo replay | — | Press E, assert `echo.state` sequence | Ghost repeats a jump exactly | Matches within 1 tile |
| Stamp collision | — | Teleport above stamp, assert `blocked.down` | Climb the wall; spawn the stamp under yourself without snapping | No wedge in 10 tries |
| Plate / gate | `channels.test.ts` | — | Echo holds gate; gate won't close on you | No crush, ever |
| Validator rules | `validateLevel.test.ts` | `npm run validate` | — | Orphan channel warns |
| Checkpoint + coins | `gameState.test.ts` | Die after coins, assert totals | Respawn at flag | No farming |
| `R` restart | `gameState.test.ts` | Press R, assert spawn = start | — | Totals revert |
| Pause / resume | — | Esc mid-replay, wait, assert sample index unchanged | — | Frozen |
| Sequence 1-1→2-2 | — | Teleport-to-goal chain across 4 levels | Fresh Incognito full play | Ending screen shows |
| `U` unlock | — | Press U, assert 4 ids | — | 4 PLAY cards |
| Level Select layout | — | Screenshot | Nothing clipped | 960×540 clean |
| SFX + mute | mute persistence test | — | Hear each event; `M` persists | No console errors |
| AI online | guard test | — | `✦ live` hint | — |
| AI offline | — | Route `/llm/**` to abort, assert no errors | Gateway stopped | Authored hint, no stall |
| Identity + secrets | `npm run check` | — | `git ls-files` has no `.env*` except example | Exit 0 |

---

## 8. Commands (Windows PowerShell)

```powershell
cd D:\Downloads\Decodify          # uppercase D: avoids the Vitest double-load error
npm.cmd install
npm.cmd run dev                   # http://localhost:5173
npm.cmd run validate
npm.cmd test
npm.cmd run check                 # must exit 0
npx.cmd playwright test           # e2e smoke (Chromium is already cached on this PC)
```
