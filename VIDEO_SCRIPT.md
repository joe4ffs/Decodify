# Decodify: Corrupted Signal: demo video script

**Target length:** about 3:30 (the limit is 2 to 5 minutes).
**Order:** hook → mechanic → levels → feel → AI online → AI offline → tech → close.
This follows the judging weights: gameplay first, the AI failure path shown on purpose.

## Before recording

- [ ] Use a fresh browser profile, or press `R` twice on the title screen to erase saves.
- [ ] Have two terminals ready: `npm run dev`, and `npm run ai:mock` (or a real gateway in `.env.local`).
- [ ] Record at 1280×720 or higher, with game audio **on**. The sound design is part of the pitch.
- [ ] Practise 2-1 and 2-3 a few times, so the death you show is deliberate and the rest look clean.
- [ ] Optional: a second window with `npm run check` already run, for the tech shot.

---

## 0:00 to 0:15 · Hook

**On screen:** the title screen with glitching DECODIFY, then a hard cut into
2-1. Walk into a magenta wall, press X, and the wall vanishes; walk through.

**Voice-over:**

> "This is Decodify: Corrupted Signal. The network has split into two
> frequencies, and you choose which one is real."

## 0:15 to 0:50 · The mechanic: Cipher Phase

**On screen (2-1 Handshake):**

1. Stand still and flip a few times. Point out the cyan and magenta blocks and
   the faint outline of the inactive phase.
2. Flip while standing on a cyan floor: the floor disappears and you drop.
3. Stand where a flip would put you inside a block, and press X. Show the
   **denied** buzz and red flash.

**Voice-over:**

> "Cyan SIGNAL and magenta NOISE share the same space. Only one is solid.
> X flips them. Walls become doors, and floors disappear. You can always see
> the other phase, so nothing is a surprise. And the game won't let you flip
> into a wall: it refuses with this buzz, so you can never get stuck."

## 0:50 to 1:40 · Levels and hazards

**On screen (2-2 Packet Loss):**

1. A firewall beam: show the amber warning, then the beam. Wait for the gap and
   pass.
2. Touch a beam on purpose and die. Show the glitch burst, the death counter
   going up, and the respawn at the checkpoint.
3. A packet drone: show it solid, flip, and it turns into a ghost. Walk through it.

**Cut to 2-3 Root Access:** the drone corridor, then a quick shaft climb that
flips between ledges. Briefly show the hidden ✦ shard and its chime.

**Voice-over:**

> "Three new levels build on that one idea. Firewalls warn in amber before
> they fire. Packet drones only exist in one phase, so flipping turns them into
> ghosts. Root Access combines everything: a drone corridor, then a shaft
> you climb by flipping, with a secret shard hidden off the main path.
> There's no game over: a death counter and checkpoints keep you playing,
> and you respawn in the phase you had when you reached the checkpoint."

## 1:40 to 2:05 · Polish

**On screen:**

1. Reach the goal in 2-3: the "UPLINK ESTABLISHED" result with time, deaths
   and a NEW BEST tag.
2. Level Select: cards with best time, deaths and secrets.
3. Pause, press A for Assist mode, and show the beam timings become slower.
4. Press M to mute and unmute.

**Voice-over:**

> "Every sound is synthesized live. There are no audio files, and every
> graphic is drawn in code. Results track best time, fewest deaths and
> secrets. For accessibility, Assist mode slows the firewalls down."

## 2:05 to 2:45 · AI: the Decoder (online)

**On screen** (`npm run ai:mock` or a real gateway running):

1. Enter 2-2. Zoom in on the HUD badge `AI ● online`.
2. The Decoder speaks on its own. Show a line from the model.
3. Die three times at the firewall. On respawn, a `◆ DECODER` hint appears
   about **beams**.

**Voice-over:**

> "This is the Decoder, our AI feature. It reads your run (deaths, time
> against par, whether you've flipped yet, secrets found) and talks to you.
> Die three times in the same place, or stall for 45 seconds, and it gives you
> one hint about the hazard that's actually killing you."

## 2:45 to 3:10 · AI: offline, on purpose

**On screen:**

1. Stop the gateway, in its terminal, on camera.
2. Reload the page (F5) and open **2-3 Root Access**. Within a second the badge
   changes to `AI ○ offline · built-in`.
   (Don't just press R in the same level: lines already received are cached,
   so no new request is made and the badge would stay `online`.)
3. Keep playing: the Decoder still talks, and dying three times in one spot
   still produces a hint. Finish the level.
4. Optional: open DevTools → Console to show there are no errors from the game.

**Voice-over:**

> "Now I kill the AI gateway. The game doesn't care. Every line has a
> built-in fallback that shows immediately. The model can only replace it
> later, and only if the reply passes a strict check. Nothing waits on the
> network, slow replies never block movement, and junk replies are thrown
> away. The level still finishes the same way."

## 3:10 to 3:25 · Technical

**On screen:** the terminal running `npm run check`, ending with `[PASS] All
submission checks passed.` Optionally, scroll briefly through a level JSON
showing `"type": "enemy.drone"`.

**Voice-over:**

> "Everything is data-driven. New hazards are registered entities placed from
> level JSON, and the validator checks phases and object rules. The core logic
> has over a hundred unit tests, and `npm run check` passes."

## 3:25 to 3:35 · Close

**On screen:** the title screen, then a fast montage of three flips.

**Voice-over:**

> "Decodify: Corrupted Signal. One button, two realities. Thanks for
> watching."

---

## If you are short on time (2:00 cut)

Keep: Hook, Mechanic (steps 1 and 3), Hazards (one beam, one drone),
AI online (badge and hint), AI offline (stop the gateway, badge changes, keep
playing), Close. Drop the Polish and Technical sections.
