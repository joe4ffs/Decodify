# Implementation status — 2026-12-08

This file supersedes feature-status claims in the earlier BUILD_PLAN, README_DRAFT, DECK and demo-script drafts. Those files are retained as design history and recording guidance.

## Shipped

- Local `raisa` branch with the Echo Trace implementation.
- Timestamped movement replay (up to 2.5s), 2.5s frozen one-way block, 400ms recast debounce.
- Player/echo pressure plates, labelled gates with safe deferred closing, signs and checkpoints.
- Two new stages and registration in the existing four-level sequence.
- Checkpoints and coin persistence on death; R resets the current stage accounting and checkpoint.
- E/K keyboard input and clickable HUD echo control, H authored hint, M persistent mute.
- Synthesized cast/freeze/coin/checkpoint/death/completion cues.
- Level-select layout and stale-card reset fix, higher hint toast, result spacing and final ending.

## Scope differences from the plan

No runtime AI, escalating hint ladder, enemy-operated switches, custom circuit tile theme, hitstop or music. Replay uses timestamp interpolation rather than a fixed-rate sample ring. Final screen says TRACE COMPLETE. All four cards use one world row. No new package dependencies.

## Verification

- `npm.cmd run check`: passed (identity, source secret scan, four valid level maps, types, 28 unit tests, production bundle).
- Browser suite: 6/6 passed with one worker. After recorder integration, 3/3 affected scenarios passed again; after the pause-menu fix, the checkpoint/restart scenario passed again.
- Screenshot review: four-card selection and echo block screen inspected, no clipped HUD or card text.
- Automated exit placement verifies four-stage progression, not full human route completion.
- Full fresh-profile human playthrough and subjective audio review remain pending.

## Submission work still pending

GitHub destination: https://github.com/joe4ffs/Decodify/tree/raisa. Record and play back a 2:50–2:55 demo, update/export the earlier planning deck to match the shipped scope, fill URLs and verify public permissions. No video, live deployment or event submission has been made in this implementation run.
