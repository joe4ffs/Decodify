# Current build verification

- PASS: Decodify identity, source secret scan, four validated stages, TypeScript, 28 unit tests and production build.
- PASS: 6 browser tests, including U unlock, progression, echo pause/expiry, checkpoint respawn and physical wall climbing. Final recorder and pause-menu changes also passed focused regression runs.
- PASS: source branch prepared as `raisa` for https://github.com/joe4ffs/Decodify.
- READY: updated README and project summary; screenshots of the implemented build.
- PENDING: full human fresh-profile playthrough and subjective sound review.
- PENDING: update the historical presentation to match shipped scope, record/play back the demo, fill media URLs and verify sharing permissions.
- OPTIONAL: live hosting. No runtime AI shipped or bonus claimed.

The historical checklist and recording/export instructions below are retained for reference.

> Historical planning draft. For the implemented scope and current verification, see `IMPLEMENTATION_STATUS.md`. Planned features here are not shipping claims.

# Submission checklist

Status as of the planning run (2026-12-08). **Ready** = verified now · **Pending** = needs the implementation run or a human · **Optional** = not required.

## Submission fields

| Field | Source | Status | Notes |
| --- | --- | --- | --- |
| Project title | Announcement | **Ready (draft)** | "Decodify: Echo Trace". Confirm that a subtitle is allowed; otherwise "Decodify" |
| Summary | Announcement | **Pending** | Draft in `PROJECT_SUMMARY.md`; strip 🟡 markers after verifying each feature |
| GitHub link | Announcement, PDF R7 | **Pending** | Fork not created yet. `origin` still points at Forkship upstream (see `docs/BUILD_PLAN.md` §0) |
| Presentation slides | Announcement | **Pending** | `submission/DECK.md` + `submission/Decodify_EchoTrace_Deck.pdf` (8 slides, exported from `deck_source.html`) drafted; 4 screenshot slots for new features still need real captures, then re-export |
| Demo video ≤ 3:00 | Announcement (PDF says 2–5 min) | **Pending** | Script targets 2:50–2:55 in `DEMO_SCRIPT.md`. Not recorded. **An MP4 counts as ready only after the final build is recorded and the file plays back** |
| Live URL | Optional (both) | **Optional** | Static `dist/` on Netlify/Vercel; AI runs offline there |
| README updated (R6) | PDF | **Pending** | Draft in `README_DRAFT.md`; current `README.md` intentionally unchanged |

## Verification gate (do all of these on the final commit)

| # | Check | Status | How |
| --- | --- | --- | --- |
| 1 | Name kept: title screen, browser tab, README H1, `package.json` | Ready (baseline) / Pending (final) | `npm.cmd run check` identity step + look at the title screen and tab |
| 2 | `npm run check` exits 0 | Ready (baseline, from `D:\`) / Pending (final) | `cd D:\Downloads\Decodify; npm.cmd run check; echo $LASTEXITCODE` → `0` |
| 3 | Fresh-profile playthrough 1-1 → 1-2 → 2-1 → 2-2 → ending, by hand | Pending | Chrome Incognito, no `localStorage`. Test jumps, every checkpoint, `R`, pause/resume, pause → restart, pause → quit |
| 4 | `U` unlocks every level | Ready (baseline: 1-1, 1-2) / Pending (4 levels) | Fresh profile → Level Select → `U` → 4 PLAY cards |
| 5 | No secrets committed | Ready (baseline) / Pending (final) | `git ls-files \| findstr /i ".env"` shows only `.env.example`; `git log -p \| findstr /i "sk- gsk_ AIza"` shows nothing; `check` secret scan passes |
| 6 | `node_modules`, `dist`, `.env.local` not committed | Ready (`.gitignore` covers them) / Pending (final) | `git status --ignored` |
| 7 | Offline AI fallback | Pending (only if AI ships) | Stop the gateway, play 2-1, trigger the hint: authored hint, no console errors, no stall. Also run `npm.cmd run preview` (no proxy) |
| 8 | Asset credits | Pending | README credits list starter, canvas art, Web Audio synth, and any third-party file with URL + licence |
| 9 | Video duration and playback | Pending | ≤ 2:55, plays start to finish, audio and captions OK |
| 10 | Permissions: repo | Pending | Repo **public** (or judges added). Open the link in Incognito |
| 11 | Permissions: slides | Pending | PDF uploaded, or Drive/Slides link set to *Anyone with the link → Viewer*; test in Incognito |
| 12 | Permissions: video | Pending | YouTube Unlisted or Drive *Anyone with the link*; test in Incognito |
| 13 | No console errors on boot or during play | Ready (baseline, headless) / Pending (final) | DevTools Console during the playthrough |
| 14 | E2E smoke | Ready (baseline: passed on 2nd run, 1st run flaky) / Pending (extended to 4 levels) | `npx.cmd playwright test` |

## Exact steps for things this run could not produce

### Fork and push
See `docs/BUILD_PLAN.md` §0 (browser Fork button, then `git remote rename origin upstream` / `git remote add origin …` / `git push -u origin main`).

### Screenshots for the deck
1. `npm.cmd run dev`, open `http://localhost:5173` in a 1280×720 window.
2. Capture: 2-1 Echo replaying (trace dots visible), stamp under the player at the wall, the HUD widget, the 2-2 spring bank, the Level Select with two sectors, the ending screen.
3. Use `Win + Shift + S` → save to `submission/screenshots/echo-*.png`.
4. In the deck, replace each **[PLANNED SCREENSHOT]** box with the matching image.

### Slides export
The deck source is `submission/deck_source.html` (one `<section class="slide">` per page, 1280×720). No PowerPoint tooling was installed, so the deck was exported with the project's Playwright Chromium.
1. Replace each `<div class="slot">…</div>` with `<img class="shot" src="screenshots/echo-….png" alt="…">`, edit `<TEAM NAME>` / `<REPO_URL>` / `<VIDEO_URL>`, and delete the AI slide if AI was cut.
2. Re-export: open `deck_source.html` in Chrome → Ctrl+P → Destination *Save as PDF*, Margins *None*, **Background graphics on** → save over `submission/Decodify_EchoTrace_Deck.pdf`.
3. Need an editable deck? Upload the PDF to Google Drive → *Open with Google Slides* isn't supported for PDFs, so instead rebuild from `DECK.md` in Google Slides (8 slides, ~15 min).

### Video
See "Recording steps" in `submission/DEMO_SCRIPT.md`.

### Live URL (optional)
`npm.cmd run build` → drag `dist/` onto `https://app.netlify.com/drop` (requires your own sign-in; do it yourself) → paste the URL into `PROJECT_SUMMARY.md`.

## Final 10-minute pass

- [ ] `git status` clean; last commit pushed; GitHub shows it
- [ ] `PROJECT_SUMMARY.md`: no 🟡 or ⬜ left, every claim seen in the build
- [ ] README: no `<PLACEHOLDER>`, no `[IF SHIPPED]` blocks for cut features
- [ ] All three links open in Incognito
- [ ] Submit the form; save the confirmation screenshot
