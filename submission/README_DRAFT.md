> Historical planning draft. For the implemented scope and current verification, see `IMPLEMENTATION_STATUS.md`. Planned features here are not shipping claims.

<!--
Proposed README.md for after implementation. The current README.md is unchanged on purpose.
Merge rules:
  - The FIRST heading must keep "Decodify" (scripts/verify-submission.ts checks it).
  - Delete any section marked [IF SHIPPED] whose feature was cut.
  - Replace every <PLACEHOLDER>.
-->

# Decodify: Echo Trace

A Decode December online preliminary entry built on the Decodify starter (Phaser 3 + TypeScript + Vite).

**Your last 2.5 seconds become a teammate.** Press **E** and a replay of your past self walks your path again, holds switches while you're elsewhere, then freezes into a block you can climb.

- Demo video: <VIDEO_URL>
- Live build (optional, AI offline): <LIVE_URL>

## Quick start (Windows)

Requires **Node.js 22.12+** (`node -v`).

```powershell
cd D:\path\to\Decodify        # use an uppercase drive letter, see the note below
npm.cmd install
npm.cmd run dev               # open http://localhost:5173
npm.cmd run check             # identity, secret scan, validate, typecheck, tests, build
```

On macOS/Linux use `npm` instead of `npm.cmd`.

> **Windows note:** if `npm run test` fails with `Cannot read properties of undefined (reading 'config')`, your terminal's path starts with a lowercase drive letter (`d:\`). `cd` into the folder again with an uppercase drive letter (`D:\`) and rerun. This is a Vitest-on-Windows path-casing issue, not a code failure.

Press **Enter** on the title, then **Enter** on Level Select to start 1-1. Judges: press **U** on Level Select to unlock every level.

## Levels

| Id | Name | Sector | What it's about |
| --- | --- | --- | --- |
| 1-1 | First Steps | Meadow | Starter level, plus a checkpoint |
| 1-2 | The Toolkit | Meadow | Starter level, plus a checkpoint and Ada, who hints at the loop ahead |
| **2-1** | **Trace Route** *(new)* | Echo | Teaches the Echo: replay holds a plate, the frozen block is a step, then both from one recording |
| **2-2** | **Race Condition** *(new)* | Echo | Remixes the Echo with springs (bank a block in mid-air), moving platforms, walkers that press plates, and a two-gate timing finale |

Levels play in order 1-1 → 1-2 → 2-1 → 2-2. Finishing 2-2 shows the "Loop Closed" ending.

## Custom mechanics

### Echo (signature)
- The game always records your last **2.5 s** of movement. The dotted cyan **trace** behind you shows exactly what an Echo will do.
- Press **E** (or **K**, or the on-screen ECHO button) to spawn an Echo at the start of that trace. It **replays** your movement in real time and can press plates, but you can't collide with it.
- When the replay ends, the Echo **freezes into a block** for 2.5 s. Its top is about one tile above where your feet were. You can stand on it, and you can pass through it from below or the side.
- Only one Echo exists at a time; pressing E again replaces it. There are no charges, so you can always retry.
- Death, **R**, and level changes clear the Echo and the trace. Pausing freezes it.
- The HUD shows `READY`, `REPLAY 1.8s`, or `BLOCK 1.2s`.

### Plates and gates
- `plate` objects open every `gate` with the same `channel` while something stands on them: you, a replaying Echo, a frozen Echo block, or a walker.
- Gates close 0.25 s after release, and never onto you or a block.

### Checkpoints
- Touch a flag to set your respawn point for the current attempt. Coins you collected stay collected and don't reappear. **R** restarts the whole level and removes that level's coins from your totals.

### Ada's hints
- Stuck in one area (2 deaths or 35 s), Ada offers an authored hint that escalates over three tiers.

## Controls

| Action | Keys |
| --- | --- |
| Move | `A` / `D` or ← / → |
| Jump | `Space`, `W`, `Z`, or ↑ |
| **Echo** *(new)* | **`E`** or **`K`** (touch: ECHO button) |
| **Mute / unmute** *(new)* | **`M`** (remembered) |
| Pause / resume | `Esc` or `P` (in pause: `R` restart, `Q` quit to select) |
| Restart level | `R` |
| Unlock all levels (Level Select) | `U` |
| Quick-play level (Level Select) | `1`–`4` |
| Tuning panel | `~` (now includes trace length, block time, and echo cooldown) |
| Erase saved progress | `R` twice on the title screen |

## AI behaviour and offline fallback [IF SHIPPED]

- **What it does:** when you're stuck, Ada's hint is rewritten from a small summary of your attempt: level, encounter id, deaths, seconds in the area, echoes used, and whether your last Echo pressed the plate or how far its block landed from the wall. No personal data or typed text is sent.
- **What the model decides vs. what the game guarantees:** the model only picks the wording and focus of one hint line. The game validates it (single line, 8–90 characters, known focus value), shows the authored hint first, and never waits on the response to let you move, pause, restart, or finish.
- **Offline:** with no gateway, a timeout (6 s), an invalid reply, or a key error, you see the authored hint immediately. Nothing else changes. Judges without a gateway get the complete game.
- **Setup (optional):** copy `.env.example` to `.env.local`, set `FREELLMAPI_URL` (for example `http://localhost:3001`) and `FREELLMAPI_KEY` (read **only** by the Vite dev proxy, never bundled), then `npm.cmd run dev`. The browser calls `/llm/v1` with no key. The static `dist/` build always runs offline.
- AI-written hints carry an `ADA ✦ live` label in game so you can tell them apart.

<!-- [IF AI CUT] replace the section above with:
## AI
This entry does not use runtime AI. All hints are authored and the game makes no network requests.
-->

## What changed from the starter

- New: `src/entities/Echo.ts`, `Plate.ts`, `Gate.ts`, `Checkpoint.ts`; `src/systems/TraceRecorder.ts`, `HintCoach.ts`, `channels.ts`; `src/core/sfx.ts`; `src/levels/world2/2-1.json`, `2-2.json`; <IF SHIPPED: `src/ai/hintCoach.ts`>
- Changed: `GameScene` (echo, channels, checkpoints), `GameState` (respawn vs. restart, collected coins), `InputManager` (echo intent), `HudScene` (echo widget, toast position), `LevelSelectScene` (two-sector layout), `ResultScene` (layout, ending), `TitleScene` (tagline, controls), `validateLevel` (channel checks), `config/physics.ts` (echo tunables), `config/theme.ts` (`circuit` theme)
- Fixed starter issues: coin and score farming by dying, cards clipping with 4+ levels, hint toast covering the floor, result text overlap, no ending after the final level
- Tests: <N> unit tests (new: trace recorder, channels, game state, validator channel rules), plus Playwright smoke through all four levels

## Credits and assets

- Starter kit: Decodify starter by Forkship (Decode December 2026).
- Art: all sprites and tiles are drawn in code with Canvas 2D (`src/core/textures.ts`), extended by our team. No external image assets.
- Audio: all sound effects are synthesised at runtime with the Web Audio API (`src/core/sfx.ts`). No audio files.
- Fonts: system font stack only.
- <ADD ANY THIRD-PARTY ASSET HERE WITH SOURCE URL + LICENCE, or delete this line>
- AI coding assistants were used during development, as permitted by the event rules.

## Scripts

| Command | What it does |
| --- | --- |
| `npm.cmd run dev` | Dev server with hot reload and the `/llm` AI proxy |
| `npm.cmd run check` | Identity check, secret scan, `validate`, `typecheck`, `test`, `build` (must exit 0) |
| `npm.cmd run validate` | Validate every level JSON (now including plate/gate channels) |
| `npm.cmd test` | Vitest unit tests |
| `npx.cmd playwright test` | E2E smoke through all levels |
| `npm.cmd run build` / `preview` | Static production build in `dist/` |

## Team

<TEAM NAME, MEMBERS>
