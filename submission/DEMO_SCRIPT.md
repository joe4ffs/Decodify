> Historical planning draft. For the implemented scope and current verification, see `IMPLEMENTATION_STATUS.md`. Planned features here are not shipping claims.

# Demo video script: Decodify: Echo Trace

**Target length: 2:50–2:55.** The announcement caps the video at 3:00; the PDF allows 2–5 min. Record at 1920×1080 (browser window 1280×720 or larger, game canvas scales). Use voiceover **and** burned-in captions (the caption text below matches the voiceover).

Words are paced at about 150 wpm. Each block's word count fits its slot.

## Before recording

- Final commit is checked out; `npm.cmd run check` exits 0.
- Fresh Chrome profile or Incognito at `http://localhost:5173` (dev server, needed for AI) **or** `npm.cmd run preview` (offline-only build).
- Rehearse 2-1's wall and 2-2's spring bank until each works first try. Record those as separate clips if needed.
- Close notifications. Unmute the game (`M`) and set system volume to about 60%.
- VS Code: zoom to 140%. Open tabs: `src/entities/Echo.ts`, `src/systems/TraceRecorder.ts`, `src/scenes/GameScene.ts` (the `update` hook), `src/levels/world2/2-1.json`, `tests/unit/traceRecorder.test.ts`.
- A PowerShell terminal at `D:\Downloads\Decodify` (uppercase D).

## Shot list and script (AI shipped)

| Time | Shot | Voiceover / caption |
| --- | --- | --- |
| **0:00–0:12** | Live gameplay, 2-1 wall. Player runs to a tall wall, presses E (on-screen key caption "E"), steps back. The cyan Echo re-walks, freezes into a block, and the player climbs over | "This is Decodify: Echo Trace. That wall is too tall to jump. So I press E… and my last two and a half seconds walk back in, freeze, and become my step." |
| **0:12–0:32** | Same level, slower: trace dots behind the player, then the HUD widget (zoom-in crop) cycling READY → REPLAY → BLOCK | "The game always records your last two and a half seconds. The dotted line shows exactly what your Echo will do. Press E, it replays you, and it can press switches. Then it freezes for two and a half seconds as a block you can stand on." |
| **0:32–0:50** | 2-1 encounter 4: stand on plate, walk to the wall, E. The replay holds gate B open while the block lands at the wall's foot. Climb, pass the gate | "One recording can do both jobs. Here my past self holds the gate open while the block it leaves lets me climb. The decision is always: which two and a half seconds do I commit, and where will I be when they play back?" |
| **0:50–1:15** | 2-2 spring bank: spring, E at the apex, climb the side steps, jump onto the banked block, reach the high ledge. Then a quick clip of a walker stepping on a plate and opening a gate | "Level two remixes it. Press E at the top of a spring jump and you bank a block in mid-air, then climb up to use it. Enemies count too: this walker opens the gate every time it patrols over the plate." |
| **1:15–1:30** | 2-2 finale: two gates over spikes on one channel, the run through, then the "LOOP CLOSED" ending screen with time, deaths, and echoes | "The finale is a real race condition: one replay has to hold two gates while I cross the spikes. Then the loop closes." |
| **1:30–1:45** | Level Select (two sectors) → press U → 4 PLAY cards; quick cut of a checkpoint flag lighting and a respawn there; the coin counter not changing on respawn | "Around it: two new levels in a new sector, checkpoints everywhere, a fix for the starter's coin farming, synthesised sound, and a judge shortcut, U, that unlocks every level." |
| **1:45–2:15** | VS Code: `TraceRecorder.ts` (fixed-step ring buffer) → `traceRecorder.test.ts` → `Echo.ts` state machine (replay / stamp / dissolve) → `GameScene.update` hook → `2-1.json` plate/gate objects with `channel` | "Under the hood: a pure TypeScript ring buffer samples the player at a fixed 60 hertz, so it's unit-tested without Phaser. The Echo is a three-state machine advanced from the scene's update, which is why pausing freezes it. Levels stay data: plates and gates link by channel in JSON, and the validator flags any gate with no plate." |
| **2:15–2:25** | Terminal: `npm.cmd run check` final lines, `[PASS] All submission checks passed.` | "The full check passes: identity, secret scan, level validation, types, tests, and build." |
| **2:25–2:47** | AI proof. Game: die twice at the 2-1 wall. Toast shows the authored hint, then `ADA ✦ live: "Your block landed three tiles short. Press E at the wall."` Cut: stop the gateway (show its terminal Ctrl+C or the dashboard off), repeat. The authored hint appears instantly, play continues | "When you're stuck, Ada helps. Online, an AI rewrites her hint from what you actually did. No personal data, one validated line. Now the gateway is off: same moment, the written hint appears instantly, and nothing ever waits on the network." |
| **2:47–2:53** | Title screen with "DECODIFY" and the "Echo Trace" tagline | "Decodify: Echo Trace. Climb your own past self." |

Approximate total: 2:53.

## Alternative segment: offline-only build (AI cut)

Replace **2:25–2:47** with this, and delete every AI mention elsewhere (including the summary and README):

| Time | Shot | Voiceover / caption |
| --- | --- | --- |
| **2:25–2:47** | Die twice at the 2-1 wall → `ADA:` tier-1 hint; stay → tier-2 hint. Then the e2e run in the terminal: `npx.cmd playwright test` passing through all four levels | "When you're stuck, Ada escalates through hand-written hints, so you're never left guessing. And a Playwright test plays through all four levels on every change, so the full run from 1-1 to the ending stays crash-free." |

## Recording steps (Windows)

1. **Capture:** press `Win + Alt + R` (Xbox Game Bar) to record the active window, or use OBS Studio (Display Capture, 1920×1080, 30 fps, MP4). Record gameplay clips and code clips separately.
2. **Voiceover:** record in Clipchamp (built into Windows 11) or OBS with a headset mic, reading the table above.
3. **Edit (Clipchamp):** import clips → arrange to the timestamps → *Text* → add captions matching the voiceover (or *Captions → Auto captions*, then correct them) → add a small "E" key overlay during echo presses.
4. **Check duration:** timeline ≤ **2:55**. Export **1080p MP4**.
5. **Play the exported MP4 start to finish** (sound on). Confirm captions are readable and the audio is in sync.
6. **Upload:** YouTube (Unlisted) or Google Drive with *Anyone with the link → Viewer*. Open the link in an Incognito window to confirm access.
7. Paste the link into `submission/PROJECT_SUMMARY.md` and `README.md`.
