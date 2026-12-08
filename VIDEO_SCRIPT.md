# Decodify: Corrupted Signal: demo video script

**Target length:** 2:55. Notes on the submission announcement cap the video at
**3:00**, and the problem statement PDF allows 2 to 5 minutes, so 2:55 meets
both. Do not go over 3:00.
**Order:** hook → mechanic → levels → feel → AI online → AI offline → tech → close.
This follows the judging weights: gameplay first, the AI failure path shown on purpose.

Voice-over is paced at about 150 words a minute, and each line fits its slot.
Record clips separately and cut them together. Gameplay shots are easier to
get right that way.

## Before recording

- [ ] Use a fresh browser profile, or press `R` twice on the title screen to erase saves.
- [ ] Have two terminals ready: `npm run ai:mock` and `npm run dev:mock` (or `npm run dev` with a real gateway in `.env.local`).
- [ ] Record at 1280×720 or higher, with game audio **on**. The sound design is part of the pitch.
- [ ] Practise 2-1 and 2-3 a few times, so the death you show is deliberate and the rest look clean.
- [ ] Optional: a second window with `npm run check` already run, for the tech shot.

---

## 0:00 to 0:10 · Hook

**On screen:** the title screen with glitching DECODIFY, then a hard cut into
2-1. Walk into a magenta wall, press X, and the wall vanishes; walk through.

**Voice-over:**

> "This is Decodify: Corrupted Signal. The network has split into two
> frequencies, and you choose which one is real."

## 0:10 to 0:35 · The mechanic: Cipher Phase

**On screen (2-1 Handshake):**

1. Flip a few times. Point out the cyan and magenta blocks and the faint
   outline of the inactive phase.
2. Flip while standing on a cyan floor: the floor disappears and you drop.
3. Stand where a flip would put you inside a block, and press X. Show the
   **denied** buzz and red flash.

**Voice-over:**

> "Cyan SIGNAL and magenta NOISE share the same space, but only one is solid.
> X flips them: walls become doors, and floors disappear. The other phase is
> always visible, and the game refuses any flip that would put you inside a
> block."

## 0:35 to 1:15 · Levels and hazards

**On screen (2-2 Packet Loss):**

1. A firewall beam: amber warning, then the beam. Wait for the gap and pass.
2. Touch a beam on purpose: glitch burst, death counter goes up, respawn at the
   checkpoint.
3. A packet drone: solid, then flip, and it becomes a ghost. Walk through it.

**Cut to 2-3 Root Access:** a few seconds of the shaft climb, flipping between
ledges, then the hidden ✦ shard and its chime.

**Voice-over:**

> "Three new levels build on that one idea. Firewalls warn in amber before
> they fire. Drones exist in only one phase, so a flip turns them into ghosts.
> Root Access combines it all, with a shaft you climb by flipping and a hidden
> secret shard. There's no game over: a death counter and checkpoints keep
> you moving."

## 1:15 to 1:30 · Polish

**On screen:**

1. Reach the goal in 2-3: the "UPLINK ESTABLISHED" result with time, deaths
   and a NEW BEST tag.
2. Pause, then press A for Assist mode.

**Voice-over:**

> "Every sound and the music are synthesized live, and every graphic is drawn in code. Results
> track best time, fewest deaths and secrets, and Assist mode slows the
> firewalls."

## 1:30 to 2:00 · AI: the Decoder (online)

**On screen.** Best: a real model (`AI_API_KEY` in `.env.local`, then
`npm run dev`). If you only have the mock (`npm run ai:mock` + `npm run dev:mock`),
add a caption: **"Mock gateway: shows the integration, not a real model."**
Mock replies start with `[mock]`.

1. Enter 2-2. Zoom in on the HUD badge `AI ● online`.
2. The Decoder speaks on its own. Show a line from the model.
3. Walk to the first firewall and press **H**. The built-in hint appears at
   once; a moment later the model's hint replaces it.
4. Optional: die three times at the firewall to show the automatic hint.

**Voice-over:**

> "This is the Decoder, our AI feature. It reads your run: deaths, time
> against par, whether you've flipped yet. Press H and it gives a hint about
> the hazard right in front of you: an instant built-in one, then the model's.
> Die three times in one place and it steps in by itself."

## 2:00 to 2:30 · AI: offline, on purpose

**On screen:**

1. Stop the gateway, in its terminal, on camera.
2. Reload the page (F5) and open **2-3 Root Access**. Within a second the badge
   changes to `AI ○ offline · built-in`.
   (Don't just press R in the same level: lines already received are cached,
   so no new request is made and the badge would stay `online`.)
3. Keep playing: the Decoder still talks. If there's time, die three times in
   one spot to show a built-in hint.

**Voice-over:**

> "Now I kill the AI gateway. The badge switches to offline, and the game
> doesn't care. Every line has a built-in fallback that shows instantly. The
> model can only replace it if its reply passes a strict check, and nothing
> ever waits on the network."

## 2:30 to 2:45 · Technical

**On screen:** the terminal running `npm run check`, ending with `[PASS] All
submission checks passed.`

**Voice-over:**

> "Everything is data-driven: new hazards are entities placed from level JSON,
> the validator checks phases and object rules, and over a hundred unit tests
> pass."

## 2:45 to 2:55 · Close

**On screen:** the title screen, then a fast montage of three flips.

**Voice-over:**

> "Decodify: Corrupted Signal. One button, two realities. Thanks for
> watching."

---

## If you are short on time (2:00 cut)

Keep: Hook, Mechanic (steps 1 and 3), Hazards (one beam, one drone),
AI online (badge and hint), AI offline (stop the gateway, badge changes, keep
playing), Close. Drop the Polish and Technical sections.
