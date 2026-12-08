# Decodify: Corrupted Signal

> A 2D platformer where you don't jump around the level. You switch which
> half of the level exists.

The network has been corrupted into two overlapping frequencies. Cyan
**SIGNAL** blocks and magenta **NOISE** blocks share the same space, but only
one set is solid at a time. Press **X** to flip between them, and a wall
becomes an open doorway, or the floor under you disappears. Climb from the
Boot Sector into the Corrupted Network, past firewalls and packet drones, with
help from **the Decoder**, a stranded process that watches your run and hints
when you're stuck. The Decoder can use a language model, and works fully
without one.

Built with Phaser 3 and TypeScript on the Decodify starter kit for Decode
December.

---

## Quick start

```bash
npm install
npm run dev        # open the printed URL, press Enter twice
```

Requires **Node 22.12+**. No API key, gateway or network connection is needed:
the game is complete offline.

**Judges:** on Level Select, press **`U`** to unlock every level, including
all of World 2.

---

## Controls

| Action                                   | Keys                          |
| :--------------------------------------- | :---------------------------- |
| Move                                     | `A` / `D` or Left / Right     |
| Jump                                     | `Space`, `W`, `Z` or Up       |
| **Flip Cipher Phase (SIGNAL ⇄ NOISE)**   | **`X` or `Shift`**            |
| Pause                                    | `Esc` or `P`                  |
| Restart level                            | `R`                           |
| Ask the Decoder for a hint               | `H`                           |
| Mute / unmute (anywhere)                 | `M`                           |
| Assist mode: slower firewalls (in Pause) | `A`                           |
| Unlock all levels (Level Select)         | `U`                           |
| Tuning panel                             | `~` (backtick)                |
| Erase saved progress                     | `R` twice on the title screen |

Touch devices get on-screen controls, including a ⇄ flip button.

---

## What we built

### Core mechanic: Cipher Phase

- Every phase tile is either **SIGNAL** (cyan) or **NOISE** (magenta). Only the
  current phase is solid. The other phase is drawn as a faint outline, so you
  can always see what a flip will do.
- **You can't flip into a wall.** If a flip would trap you inside a block, it is
  refused with a "denied" buzz and a red flash, and the cooldown is not used.
- A 150 ms cooldown stops accidental double flips. Each flip has its own sound,
  a screen tint, a camera punch and a ring effect.
- **The hero shows the phase.** You play a small data packet whose visor, core
  and antenna glow cyan in SIGNAL and magenta in NOISE.
- **You meet it early.** Near the end of 1-2, a cyan pillar blocks the path and
  the Decoder appears for the first time to teach the flip. Then World 2 builds
  on it.

### Hazards that use the mechanic

| Hazard            | How it works                                                                                                                                                    |
| :---------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Firewall Beam** | Cycles off → amber warning → on. You can always see it coming. Timings are set per beam in level JSON.                                                          |
| **Packet Drone**  | Patrols in one phase. It is solid and lethal only while the world is in that phase; in the other phase it is a harmless ghost. Flipping is how you get past it. |
| Spikes, walkers   | Kept from the starter, re-skinned for the network theme.                                                                                                        |

### Fair difficulty: deaths, not lives

There is no game over. A **death counter** and **checkpoint relays** replace the
three hearts. You respawn at the last relay in the phase you had when you
reached it, with a short grace period. The result screen shows time and deaths,
and Level Select keeps your **best time**, **fewest deaths** and **secrets
found**.

### Levels

| World                 | Level               | What it teaches                                                                                              |
| :-------------------- | :------------------ | :----------------------------------------------------------------------------------------------------------- |
| 1 · Boot Sector       | 1-1 First Steps     | Movement and jumping (starter layout, plus a mid-level checkpoint)                                           |
|                       | 1-2 The Toolkit     | Springs, moving platforms, enemies (starter layout, plus a checkpoint)                                       |
| 2 · Corrupted Network | **2-1 Handshake**   | Flipping, with no hazards: walls that become doors, floors that vanish                                       |
|                       | **2-2 Packet Loss** | Firewall timing, then the first drone: flip to ghost it                                                      |
|                       | **2-3 Root Access** | Everything at once: a drone corridor, then a vertical shaft climbed by flipping, and a hidden ✦ secret shard |

Levels 1-1 through 2-3 play in order, with no gaps. Every level has at least
one checkpoint, and each World 2 level has a Decoder.

### AI bonus: the Decoder

The Decoder is an NPC in every World 2 level.

- **Dialogue that reads your run.** What it says depends on whether you're
  dying a lot, slow or fast against par, haven't tried flipping yet, or have
  found every shard.
- **Adaptive hints.** After 3 deaths, or 45 s without progress in the same
  area, you get one `◆ DECODER` hint about the hazard nearest to you: firewall,
  drone, phase blocks or spikes.
- **Hints on demand.** Press `H` at any time to ask the Decoder about the spot
  you're in. The built-in hint shows instantly; with the AI on, the model's
  hint replaces it a moment later.
- **Live status.** The HUD shows `AI ● online`, `AI ○ offline · built-in`
  (gateway down) or `AI ○ built-in` (no AI configured). The Pause screen says
  the same in words.

**How it behaves offline.** Every line is shown immediately from authored or
built-in text. A model reply can only replace that text later, and only if it
passes a strict schema check (1 to 3 plain lines, at most 90 characters each).
The game never waits for a reply:

| Situation                  | Result                                                                                  |
| :------------------------- | :-------------------------------------------------------------------------------------- |
| No AI configured (default) | No request is ever sent, so there are no console errors; badge shows `built-in`         |
| Gateway down               | Plays and finishes normally; badge shows `offline · built-in`                           |
| Slow model (tested at 8 s) | No pause in movement; the built-in line shows first, then the AI line if still relevant |
| Junk or prose reply        | Rejected; the built-in line stays                                                       |
| Restart during a request   | The late reply is discarded                                                             |
| Repeated failures          | After a failure, it waits 30 s before trying again, so it never floods the network      |

Details, prompts and setup: [docs/AI.md](docs/AI.md). To see the online path
without a real model, run `npm run ai:mock` (a local fake gateway on `:3001`)
and `npm run dev:mock` in two terminals. Replies then start with `[mock]`.

To use a real model, copy `.env.example` to `.env.local`, point
`FREELLMAPI_URL` at FreeLLMAPI or any OpenAI-compatible `/v1` endpoint, and
put your key in `AI_API_KEY`. The key stays on the server: the dev proxy
attaches it to each request, so it never appears in the page. The game only
calls the AI when `AI_API_KEY` is set (or `VITE_AI_ENABLED=true` for a
keyless gateway). `.env.local` is git-ignored, and no keys are in `src/`.

### Polish

- **Look:** a new "Corrupted Network" theme with data rain, server racks with
  blinking LEDs, scanlines and glitch text. The title, Level Select, Pause and
  Result screens were all restyled.
- **Sound:** all synthesized at runtime with WebAudio: flips, denied buzz, jump,
  shard, secret, death, checkpoint, win and menu blips. Mute with `M`; the
  choice is saved.
- **Music:** a synthesized loop that follows the phase. SIGNAL is bright and
  NOISE is dark and gritty, with a filter sweep on each flip. It gets quieter
  while paused and stops in menus.
- **Game feel:** a brief freeze on death, a glitch burst, a materialize effect
  on respawn, and a camera punch on flip.
- **Readable hints:** level hints and Decoder hints appear under the HUD bar,
  not over the floor where you're playing.
- **Teaching at the right moment:** one-time `▸` prompts appear exactly where a
  new skill is needed: the first mid-air flip, the stepping stones over
  spikes, the first drone and the finale. A refused flip says why, and each
  checkpoint tells you which phase you'll return in.
- **Accessibility:** **Assist mode** (`A` in Pause) gives firewalls 1.5× longer
  timings. It is saved between sessions.

---

## Technical notes

- **Data-driven.** New object types (`hazard.firewall`, `enemy.drone`,
  `checkpoint`, `shard.secret`, `npc.decoder`) are registered through the
  starter's entity registry and placed from level JSON.
  [docs/LEVEL_FORMAT.md](docs/LEVEL_FORMAT.md) documents them. The engine was
  extended, not rewritten.
- **Validated levels.** `npm run validate` also checks phase tiles, the start
  phase (no spawning inside a solid block) and each object's parameters. Unit
  tests check that every level plays in order, that nothing is placed inside
  terrain, and that checkpoints exist.
- **Pure, tested logic.** Phase rules, beam timing, run state, saves (v2 with
  v1 migration), the AI service and hint triggers are Phaser-free modules with
  Vitest coverage: 110 unit tests. Playwright end-to-end tests cover
  booting, level progression, the flip, a refused flip, checkpoint respawn,
  restart, and the Decoder with no AI configured (no network request, no
  console error).
- **No console errors** in normal play.
- Fixed a starter input bug: arrow keys and Space were swallowed before Phaser
  saw them. They are now captured in the game config, which also keeps the
  page from scrolling.

### Project map (new and changed parts)

```text
src/
  ai/            client.ts, decoder.ts (service), fallbacks.ts, hazards.ts, status.ts
  systems/       PhaseManager, beamTiming, GameState (deaths/checkpoints), HintTracker, SaveManager v2
  entities/      FirewallBeam, PacketDrone, Checkpoint, DecoderNpc, Coin (+ SecretShard)
  core/          sfx.ts and music.ts (WebAudio synth), textures.ts (procedural art), background.ts
  levels/world2/ 2-1 Handshake, 2-2 Packet Loss, 2-3 Root Access
  utils/         phaseGeometry, objectRules, validateLevel
scripts/mock-llm.ts   offline fake AI gateway (npm run ai:mock)
tests/unit/           phase, decoder, levels, sfx, save, validator ...
```

---

## Scripts

| Command            | What it does                                                         |
| :----------------- | :------------------------------------------------------------------- |
| `npm run dev`      | Dev server with hot reload (and the `/llm` AI proxy)                 |
| `npm run check`    | Name check, secret scan, validate, typecheck, unit tests, build      |
| `npm run build`    | Type-check and build into `dist/`                                    |
| `npm run preview`  | Serve the production build                                           |
| `npm test`         | Vitest unit tests                                                    |
| `npm run test:e2e` | Playwright end-to-end tests (`npx playwright install chromium` once) |
| `npm run validate` | Validate every level JSON                                            |
| `npm run ai:mock`  | Fake OpenAI-compatible gateway for demoing the Decoder online        |
| `npm run dev:mock` | Dev server with the AI switched on, for use with `ai:mock`           |

A static deploy of `dist/` works anywhere (`base: './'`). It has no AI proxy,
so the Decoder runs on its built-in lines there.

---

## Credits

- **Engine:** [Phaser 3](https://phaser.io) (MIT), built on the Decodify
  starter kit.
- **Art:** all graphics are drawn in code at startup (`src/core/textures.ts`,
  `src/core/background.ts`). No image files are loaded.
- **Audio:** all sound effects and music are synthesized live with the Web
  Audio API (`src/core/sfx.ts`, `src/core/music.ts`). No audio files are used.
- **Fonts:** system fonts only.
- **AI (optional):** any OpenAI-compatible endpoint, for example
  [FreeLLMAPI](https://freellmapi.co). None is required.
- AI coding assistants were used during development; every change was tested
  and reviewed.

Demo video script: [VIDEO_SCRIPT.md](VIDEO_SCRIPT.md). Submission summary and
final checks: [SUBMISSION.md](SUBMISSION.md).
