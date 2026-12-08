# Decodify: Echo Trace

**Climb your own past self.** A four-stage Phaser platformer where your recent movement becomes a helper: press **E** to replay up to 2.5 seconds, hold a switch while you leave, then jump onto the frozen echo.

## Run on Windows

Requires Node.js 22.12+.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the printed URL. Enter opens level select; Enter starts the selected stage. For local checks on this machine use `D:\Downloads\Decodify` with an uppercase drive letter.

```powershell
npm.cmd run check
npm.cmd run test:e2e
npm.cmd run build
npm.cmd run preview
```

Install Chromium once with `npx.cmd playwright install chromium` if the browser tests require it. The production output is `dist/` (generated, excluded from Git).

## Controls

| Action | Input |
| --- | --- |
| Move | A / D or Left / Right |
| Jump (hold for height) | Space, W, Z or Up |
| Cast / replace echo | E or K; clickable ECHO HUD button |
| Authored hint | H |
| Mute / unmute sounds | M (saved locally) |
| Pause / resume | Esc or P; Q in pause returns to select |
| Restart stage from its beginning | R (clears checkpoint and rolls back this stage's coins/score) |
| Physics tuning | Backtick |
| Unlock all four stages for judging | U on Level Select |
| Select a stage quickly | 1–4 on Level Select |
| Reset saved unlocks | R twice on title |

Touch movement/jump controls appear on touch devices; tap ECHO to cast. Down/S drop-through is not implemented.

## Mechanic and stages

The cyan dots show your recent path. After at least half a second of history, cast an intangible echo. It replays the recorded path, pressing gold switches, then becomes a cyan one-way step for 2.5 seconds. Another cast replaces it. Jump onto the block from above; it cannot trap you inside a collider. Gates open while a matching lettered plate is held by you or your echo, and defer closing while you occupy their column. Pause freezes the replay; death, restart and stage changes clear it.

| Stage | Experience |
| --- | --- |
| 1-1 First Steps | Starter movement and enemies, with a checkpoint and optional echo practice |
| 1-2 The Toolkit | Starter springs and moving platforms, with a checkpoint and revised dialogue |
| 2-1 Trace Route | New: safely learn to leave an echo on a plate, climb a 128px wall, then commit to a timed gate crossing |
| 2-2 Race Condition | New: spring onto a raised switch, climb another echo wall, then race over spikes before the final gate closes |

Flags save the respawn position for the current attempt. Collected coins remain collected across death; R deliberately resets the stage. Three lives remain the run limit. Completion unlocks the next stage and the fourth stage ends with **TRACE COMPLETE**.

## Implementation

Phaser 3.90, TypeScript and Vite; no new dependencies. `src/systems/EchoSystem.ts` owns echo physics, plate/gate channels, signs and checkpoints. `TraceRecorder.ts` stores timestamped history and interpolates replay positions. `GameState.ts` retains checkpoint and coin state across deaths. New stage maps are in `src/levels/world2/`, registered in `src/levels/worlds.ts`. `LevelManager` delegates the four echo object types to the system.

Unit tests cover interpolation, history isolation and checkpoint accounting. Browser tests cover the echo lifecycle, safe platform landing, pause, checkpoint respawn, judge unlocks, progression and the wall jump. Goal-progression tests place the player at exits; they are not a claim of a full human playthrough.

## Offline behavior and credits

**No runtime AI is shipped and no AI bonus is claimed.** H shows an immediate authored hint. No endpoint, account, key or internet connection is needed after loading the game. The starter's unused AI wrapper remains available for future work; never place private keys in client code or VITE variables.

Base platformer, procedural characters, tiles and background: Forkship's Decodify Starter. Echo graphics, circuitry, stage layouts and Web Audio triangle-wave cues were created in this implementation; no external art/audio was added. Built using AI coding assistance. Original starter guides remain under `docs/`.

## Submission status

`docs/BUILD_PLAN.md` and the original deck/script under `submission/` are planning drafts. `submission/IMPLEMENTATION_STATUS.md` records what actually shipped and remaining submission work. Video recording, hosting and submission are separate pending steps. Do not claim the planned AI coach, enemy-operated switches or hitstop as shipped.
