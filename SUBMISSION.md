# Decodify: Corrupted Signal: submission sheet

## Copy-ready summary

Decodify: Corrupted Signal is a platformer where one button rewrites the
level. Cyan SIGNAL and magenta NOISE blocks share the same space, and only
one set is solid. Press X to flip, and walls become doors and floors vanish.
Three new levels build firewalls and phase-locked drones around the flip. The
Decoder, an AI character that reads your run, gives hints when you're stuck and
works fully offline with built-in lines.

## Highlights

- Cipher Phase: flip SIGNAL/NOISE; a flip that would put you inside a block is
  refused, and checkpoints keep every mistake cheap.
- Three new levels: Handshake, Packet Loss and Root Access, following both
  starter levels with no gaps.
- New hazards: Firewall Beam (amber warning, then fires) and Packet Drone
  (lethal in only one phase).
- A death counter and checkpoints instead of lives, with best time, fewest
  deaths and secrets saved per level.
- Sound effects and phase-reactive music synthesized live, art drawn in code,
  a hero that glows in the current phase colour, Assist mode, mute with `M`, and
  `U` unlocks every level for judges.
- AI bonus: the Decoder writes run-aware dialogue and hints (also on demand
  with `H`), shows its online/offline status, and keeps the API key on the
  server side. The game is fully playable with the gateway off.

## Deliverables

| Item                       | Status    | Notes                                                                         |
| :------------------------- | :-------- | :---------------------------------------------------------------------------- |
| Source repository / branch | Ready     | `salwa` branch on github.com/joe4ffs/Decodify. Push the final commit.         |
| README with change summary | Ready     | `README.md`                                                                   |
| Demo video (2:55, ≤ 3:00)  | **To do** | Record from `VIDEO_SCRIPT.md`, then watch it through once.                    |
| Presentation slides        | **To do** | Not made yet.                                                                 |
| Offline AI proof           | Ready     | README "How it behaves offline", `docs/AI.md`, and 2:00 to 2:30 of the video. |
| Live URL                   | Optional  | `npm run build`, then deploy `dist/`. The Decoder runs offline there.         |

## Final checks (on the final commit)

- [ ] `npm run check` exits 0.
- [ ] `npx playwright test` passes.
- [ ] Fresh profile (Incognito): play 1-1 → 1-2 → 2-1 → 2-2 → 2-3 by hand. Test
      every checkpoint, `R`, pause → resume / restart / quit, `M` and Assist mode.
- [ ] Level Select → `U` unlocks all 5 levels.
- [ ] Stop the AI gateway, reload, and play 2-1: the badge shows offline, the
      Decoder talks, and there are no game errors in the console.
- [ ] `git ls-files | grep -i env` shows only `.env.example`. `git status` is clean.
- [ ] The repository, video and slides links open in an Incognito window.
