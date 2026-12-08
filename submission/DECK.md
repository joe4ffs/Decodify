> Historical planning draft. For the implemented scope and current verification, see `IMPLEMENTATION_STATUS.md`. Planned features here are not shipping claims.

# Judge deck: Decodify: Echo Trace

Eight slides. Slots marked **[PLANNED SCREENSHOT]** need captures from the finished build. Slides 2 and 8 use verified starter screenshots from `submission/screenshots/`. Claims about new features are planned until verified; remove anything that gets cut.

---

## 1. Title
**Decodify: Echo Trace**
Climb your own past self.
Team: <TEAM> · Decode December online preliminary
[PLANNED SCREENSHOT: echo block under the player at the 2-1 wall]

## 2. The starter's problem
Every team starts from the same two-level kit. What we found playing it:
- Dying respawns coins, so score can be farmed
- No checkpoints, and no ending after the last level
- Level select clips with 4+ levels
- Hint text covers the floor where enemies walk
- Silent

Most entries will add a double jump, a recoloured enemy, or a gem.
*(screenshots: `starter-04-level-1-1-start.png`, `starter-12-select-4-cards-one-world.png`)*

## 3. The mechanic: Echo
- The game always records your last **2.5 s**, drawn as a dotted trace
- **E**: an Echo replays it (it can press plates), then **freezes as a block** for 2.5 s
- The decision: *which* 2.5 seconds you commit, and *where you'll be* when they play back
- No charges: retry anytime, no softlocks

[PLANNED SCREENSHOT: replay with trace dots + HUD "REPLAY 1.8s"]

## 4. Stage progression
| Level | Teaches |
| --- | --- |
| 1-1, 1-2 Meadow | Starter basics, now with checkpoints; Ada foreshadows the loop |
| **2-1 Trace Route** | Replay holds a plate → block as a step → both from one recording |
| **2-2 Race Condition** | Bank a block at a spring's apex · walkers press plates · two-gate finale over spikes |

[PLANNED SCREENSHOT: Level Select with two sectors]

## 5. Implementation
- `TraceRecorder`: pure TS fixed-step ring buffer, unit-tested without Phaser
- `Echo`: replay → stamp → dissolve state machine, advanced from `GameScene.update` (pause-safe)
- `Plate` / `Gate`: channels in level JSON; validator flags orphan channels
- Checkpoints + `GameState.respawn()`: fixes coin farming
- Web Audio synth SFX: no asset files, no licences
- No new dependencies · `npm run check` green · Playwright run through all levels

## 6. AI and offline behaviour *(drop this slide if AI is cut)*
- Stuck (2 deaths or 35 s) → the authored hint shows **immediately**
- With a gateway: one validated JSON line, `{hint, focus}`, written from a minimal attempt summary
- 6 s timeout; the key is held by the dev proxy, never in the bundle
- Offline / timeout / bad reply: the authored hint stays, and play never waits

## 7. What judges should try
1. Level Select → **U** → **2-1**
2. Walk to the tall wall, press **E**, step back, climb your Echo
3. **2-2**: press **E** at a spring's apex, climb the steps, use the block you banked
4. Pause mid-replay: the Echo freezes too

## 8. Why it's different
- The ability is *planning*, not speed
- Every room is solved by moving, not by menus
- Readable without art: the trace line and the ghost explain themselves

Repo: <REPO_URL> · Video: <VIDEO_URL>
