/**
 * A tiny mock of an OpenAI-compatible `/v1` gateway, for testing the AI
 * Decoder's *online* path without any API key (`npm run ai:mock`).
 *
 * It is NOT a model: replies are canned, marked "[mock]", and chosen from the
 * situation/hazard in the prompt, so you can see that context reaches the
 * gateway and that validated replies replace the built-in lines.
 *
 *   npm run ai:mock                      # listens on :3001 (the dev proxy default)
 *   MOCK_DELAY_MS=8000 npm run ai:mock   # simulate a slow model
 *   MOCK_MODE=junk npm run ai:mock       # return invalid output (tests the schema guard)
 *
 * For real AI, run FreeLLMAPI or any OpenAI-compatible server instead (docs/AI.md).
 */
import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT ?? 3001);
const DELAY_MS = Number(process.env.MOCK_DELAY_MS ?? 400);
const MODE = process.env.MOCK_MODE ?? 'ok';

const LINES: Record<string, string[]> = {
  manyDeaths: ['[mock] Lots of packet loss here.', '[mock] Watch one full cycle first.'],
  slow: ['[mock] Taking your time. Good.', '[mock] The outlines show the other phase.'],
  fast: ['[mock] Fast signal. Keep it clean.'],
  firstFlip: ['[mock] Try X. The wall is only solid in this phase.'],
  allShards: ['[mock] Every shard recovered.'],
  arrival: ['[mock] Hello, signal. I see you.', '[mock] Flip with X or Shift.'],
};

const HINTS: Record<string, string> = {
  beam: '[mock] Go the instant the firewall shuts off.',
  drone: '[mock] Flip so the drone becomes a ghost, then walk through.',
  phase: '[mock] Jump, then flip in mid-air.',
  spikes: '[mock] Tap jump for a short hop over the spikes.',
  none: '[mock] Look at the faint outlines before you flip.',
};

function reply(prompt: string): string {
  if (MODE === 'junk') return 'Sure! Here is some prose instead of JSON.';
  let context: Record<string, unknown> = {};
  try {
    context = JSON.parse(prompt) as Record<string, unknown>;
  } catch {
    // keep the default
  }
  if (typeof context.nearbyHazard === 'string') {
    return JSON.stringify({ lines: [HINTS[context.nearbyHazard] ?? HINTS.none] });
  }
  const situation = typeof context.situation === 'string' ? context.situation : 'arrival';
  return JSON.stringify({ lines: LINES[situation] ?? LINES.arrival });
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url?.endsWith('/v1/models')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ data: [{ id: 'mock-decoder' }] }));
    return;
  }
  if (req.method === 'POST' && req.url?.endsWith('/v1/chat/completions')) {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString()));
    req.on('end', () => {
      let prompt = '';
      try {
        const parsed = JSON.parse(body) as { messages?: Array<{ role: string; content: string }> };
        prompt = parsed.messages?.filter((m) => m.role === 'user').at(-1)?.content ?? '';
      } catch {
        prompt = '';
      }
      const content = reply(prompt);
      console.log(`[mock-llm] ${prompt.slice(0, 90)} -> ${content.slice(0, 70)}`);
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content } }] }));
      }, DELAY_MS);
    });
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log(`[mock-llm] mock OpenAI-compatible gateway on http://localhost:${PORT}/v1 (mode=${MODE})`);
});
