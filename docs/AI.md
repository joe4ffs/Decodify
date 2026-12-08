# AI feature: the Decoder

Decodify's bonus AI feature is **the Decoder**: a stranded maintenance process
that lives in the Corrupted Network (World 2). It greets you in each node,
reacts to how your run is going, and gives you a hint when you are stuck.

A language model can write the Decoder's lines. **The game never needs it.**
Every line has an authored or built-in fallback that is shown immediately.
The model can only replace that text later, after its reply passes validation.

> **What the model decides:** the wording of 1 to 3 short lines of dialogue or a hint.
> **What the game guarantees:** the level, physics, hazards, scoring and
> progression never depend on a reply, and nothing ever waits for one.

---

## What you see in game

| Where                 | Behaviour                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Decoder NPC (World 2) | Floating cyan sprite. Talks on its own shortly after you arrive or respawn. Walk up to it to read its lines again.                                                                                                                                                       |
| Run-aware dialogue    | Lines depend on the situation: `arrival`, `firstFlip` (you have not flipped phase yet), `manyDeaths` (4 or more), `slow` (over 1.5× par time), `fast`, `allShards` (every secret shard found).                                                                           |
| Hints on demand       | Press **H** for a hint about the hazard nearest to you. The built-in hint shows instantly; an AI hint replaces it if one arrives. At most one request every 2.5 s.                                                                                                       |
| Adaptive hints        | After **3 deaths** or **45 s without progress** in the same 12-tile region, a `◆ DECODER` hint appears. The hint covers the hazard nearest to you: firewall beam, packet drone, phase blocks or spikes.                                                                  |
| Each hint fires once  | A given region and reason gets one hint per attempt, so the Decoder never nags.                                                                                                                                                                                          |
| HUD status badge      | Top right: `AI ● online`, `AI ○ offline · built-in`, `AI ○ built-in` (no AI configured) or `AI ◌ …` (not tried yet). It shows the result of the most recent request, so a line served from the cache doesn't change it. The Pause screen shows the same status in words. |

Hints only appear in levels that contain a Decoder. The World 1 tutorial levels
are entirely hand-authored.

---

## How it works

| File                         | Role                                                                                                                                                  |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/ai/client.ts`           | `askJson` for any OpenAI-compatible `/v1` endpoint. Returns `null` on timeout (25 s), a network error, a non-2xx status or bad JSON. It never throws. |
| `src/ai/decoder.ts`          | `DecoderService`: prompts, the reply schema guard, situation choice, cache, rate limit and offline backoff.                                           |
| `src/ai/fallbacks.ts`        | Built-in lines for every situation and every hazard kind.                                                                                             |
| `src/ai/hazards.ts`          | `hazardNear` (what kills you here?) and `parTimeFor` (level width × 400 ms).                                                                          |
| `src/ai/status.ts`           | Online/offline status shown on the HUD and the Pause screen.                                                                                          |
| `src/systems/HintTracker.ts` | Counts deaths and stalls per region and decides when a hint is due.                                                                                   |
| `src/entities/DecoderNpc.ts` | The NPC, with authored lines from the level JSON (`npc.decoder`).                                                                                     |

The request flow for every dialogue line and hint:

1. **Show something now.** `dialogue()` and `hint()` return synchronously, with a
   cached AI reply, the level's authored lines, or a built-in fallback.
2. **Ask in the background.** If the service is allowed to, it starts one
   request. Only one request runs at a time, with at least 6 s between
   requests.
3. **Validate.** The reply must be `{"lines": [...]}` with 1 to 3 strings,
   each at most 90 characters, with no newlines, `<`, `>`, `{`, `}` or
   backticks. Anything else is dropped.
4. **Apply only if still relevant.** The reply is applied only if the NPC or
   scene that asked for it still exists (`isAlive`). Late replies after a
   restart are discarded. Valid replies are cached per situation or hazard.

The prompt only sends game facts: level name, deaths, elapsed versus par time,
phase flips, shards found and the nearest hazard. No personal data is sent.

---

## Failure behaviour

All of these cases were checked in a browser against the production build.

| Failure                      | What happens                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| No AI configured (default)   | No request is ever sent, so the console stays clean. The Decoder uses authored and built-in lines, and the HUD shows `AI ○ built-in`. |
| Gateway configured but down  | The game plays normally. The Decoder uses authored and built-in lines, and the HUD shows `AI ○ offline · built-in`.                   |
| Gateway is slow (8 s tested) | Movement never pauses. The built-in line shows first, and the AI line replaces it when it arrives, if still relevant.                 |
| Request times out            | The client gives up after 25 s and the fallback stays.                                                                                |
| Model returns prose or junk  | The schema guard rejects it and the fallback stays.                                                                                   |
| Player restarts mid-request  | The late reply is discarded.                                                                                                          |
| Repeated failures            | After a failure, the service waits 30 s before asking again, so an offline gateway costs one request, not a stream of them.           |
| API key missing or wrong     | The gateway returns an error, the client returns `null`, and the fallback stays.                                                      |

**To demo the failure path:** run `npm run ai:mock` and `npm run dev:mock`,
open _Corrupted Network → Packet Loss_, then stop the mock, reload the page and
open _Root Access_. Watch the badge show `offline · built-in`
while the Decoder still talks and hints.

---

## Running it

### Without any AI (default)

```bash
npm install
npm run dev
```

Nothing else is needed. The Decoder uses its built-in lines, and the game
sends no AI requests at all: it only calls a model when `AI_API_KEY` is set,
or when `VITE_AI_ENABLED=true` (for a gateway that needs no key).

### With a real model

Use **[FreeLLMAPI](https://freellmapi.co)** locally on `http://localhost:3001`,
or any OpenAI-compatible `/v1` endpoint (Groq, OpenRouter, Gemini's
OpenAI-compatible endpoint, and so on).

```bash
cp .env.example .env.local
```

```dotenv
VITE_AI_BASE_URL=/llm/v1
VITE_AI_MODEL=auto
AI_API_KEY=your-unified-key
FREELLMAPI_URL=http://localhost:3001
```

Run `npm run dev` (or `npm run build && npx vite preview`). The browser calls
`/llm/v1/chat/completions`, and Vite forwards it to `FREELLMAPI_URL` with
`Authorization: Bearer <AI_API_KEY>` added on the server side, so the key never
reaches the browser and there are no CORS problems.

To check the connection, run this in the browser console:

```js
const r = await fetch('/llm/v1/models');
console.log(r.status, await r.text());
```

### With the mock gateway (no key, no network)

`scripts/mock-llm.ts` is a tiny OpenAI-compatible server that returns valid
Decoder replies prefixed with `[mock]`, so you can see the online path without
a real model.

```bash
npm run ai:mock                          # listens on :3001
npm run dev:mock                         # in a second terminal: the game with the AI switched on
MOCK_PORT=3999 npm run ai:mock           # another port; set FREELLMAPI_URL to match
MOCK_DELAY_MS=8000 npm run ai:mock       # simulate a slow model
MOCK_MODE=junk npm run ai:mock           # return invalid replies (tests the schema guard)
```

---

## Keys and shipping

- No key is in `src/`. `.env.local` is git-ignored. Never commit it.
- The key lives in `AI_API_KEY`, which is **not** `VITE_`-prefixed, so it never
  ends up in the bundle: the `/llm` proxy adds it on the server side. The
  browser only receives a true/false "AI enabled" flag. (An older
  `VITE_AI_API_KEY` still works for the proxy, with a warning to rename it, and
  the client never references it.) A build with test keys was checked: neither
  key appears in `dist/`.
- The `/llm` proxy only exists under `vite dev` and `vite preview`. A static
  deploy (`dist/`) has no proxy, so the Decoder simply runs offline with its
  built-in lines. To go online in production, put a small serverless function
  in front of the gateway that holds the key, and point `VITE_AI_BASE_URL` at it.

---

## Tests

`tests/unit/decoder.test.ts` covers:

- the schema guard;
- situation selection;
- the fallbacks;
- the service with a fake client: immediate fallback, authored lines, apply and
  cache, offline `null`, schema rejection, a throwing client, a late reply
  dropped, in-flight and rate limiting, backoff, and hints;
- `HintTracker`;
- `hazardNear`.

None of these tests touches the network.
