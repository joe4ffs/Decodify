/**
 * Optional reference client for FreeLLMAPI or any OpenAI-compatible `/v1` gateway.
 *
 * The default target is FreeLLMAPI (https://freellmapi.co) at
 * `http://localhost:3001/v1`, or any OpenAI-compatible endpoint set via
 * `.env.local`. Nothing imports this module by default, so the starter stays
 * fully offline unless you wire it in.
 *
 * The browser never holds an API key. The `/llm` proxy in vite.config.ts adds
 * `AI_API_KEY` on the server side, so the key never reaches the page bundle.
 *
 * Rules for the optional AI track (see docs/AI.md):
 *   1. read the endpoint from env and keep the key server-side, never hardcode it;
 *   2. always keep a non-AI fallback;
 *   3. never await a model call inside the game loop.
 */

const DEFAULT_BASE_URL = '/llm/v1';
const DEFAULT_MODEL = 'auto';
const REQUEST_TIMEOUT_MS = 25_000;

export interface AiConfig {
  baseUrl: string;
  model: string;
}

export interface AskOptions {
  /** Extra system instructions prepended to the prompt. */
  system?: string;
  temperature?: number;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatCompletion {
  choices?: Array<{ message?: { content?: string } }>;
}

function nonEmpty(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** Parse the build-time AI switch. Pure, so it can be unit tested. */
export function aiEnabledFrom(flag: unknown): boolean {
  return flag === 'true' || flag === true;
}

/**
 * Whether the AI is set up at all. vite.config.ts sets `VITE_AI_ENABLED` when a
 * server-side `AI_API_KEY` exists, in `npm run dev:mock`, or when you set it for a
 * keyless gateway. When it is not, callers must not send requests: a request
 * to a missing gateway logs a console error.
 */
export function aiConfigured(): boolean {
  // Static property access only: a dynamic `import.meta.env[key]` would make
  // Vite bundle every VITE_ variable into the page.
  return aiEnabledFrom(import.meta.env?.VITE_AI_ENABLED);
}

export function aiConfig(): AiConfig {
  return {
    baseUrl: nonEmpty(import.meta.env?.VITE_AI_BASE_URL) ?? DEFAULT_BASE_URL,
    model: nonEmpty(import.meta.env?.VITE_AI_MODEL) ?? DEFAULT_MODEL,
  };
}

/**
 * Ask the gateway for plain text. Returns `null` for every failure (offline,
 * CORS, timeout, bad status, empty reply) so callers can fall back silently.
 */
export async function ask(prompt: string, options: AskOptions = {}): Promise<string | null> {
  const { baseUrl, model } = aiConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const messages: ChatMessage[] = [];
  if (options.system) messages.push({ role: 'system', content: options.system });
  messages.push({ role: 'user', content: prompt });

  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.7,
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const data = (await response.json()) as ChatCompletion;
    const text = data.choices?.[0]?.message?.content;
    return typeof text === 'string' && text.trim() !== '' ? text.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Ask for JSON and validate it before returning. A bad or unexpected shape
 * yields `null`, never a crash and never an unvalidated object.
 */
export async function askJson<T>(
  prompt: string,
  guard: (value: unknown) => value is T,
  options: AskOptions = {},
): Promise<T | null> {
  const system = [options.system, 'Reply with valid JSON only. No markdown fences, no commentary.']
    .filter(Boolean)
    .join('\n');

  const text = await ask(prompt, { ...options, system });
  if (!text) return null;

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const value: unknown = JSON.parse(cleaned);
    return guard(value) ? value : null;
  } catch {
    return null;
  }
}

/** Dialogue helper: turn a plain-text reply into short, non-empty lines. */
export async function askLines(prompt: string, options: AskOptions = {}): Promise<string[] | null> {
  const text = await ask(prompt, options);
  if (!text) return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.\s]+/, '').trim())
    .filter(Boolean);

  return lines.length > 0 ? lines : null;
}
