import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // The AI key stays on the server: the /llm proxy below attaches it, and the
  // browser only learns that AI is enabled. VITE_AI_API_KEY is still read for
  // older .env.local files, but the client never references it, so it is not bundled.
  const aiKey = env.AI_API_KEY || env.VITE_AI_API_KEY || '';
  if (env.VITE_AI_API_KEY && !env.AI_API_KEY) {
    console.warn('[decodify] Rename VITE_AI_API_KEY to AI_API_KEY in .env.local.');
  }
  const aiEnabled = Boolean(aiKey) || mode === 'mock' || env.VITE_AI_ENABLED === 'true';

  return {
    // Relative base keeps the build portable: Vercel, Netlify, GitHub Pages,
    // or even opening `dist/index.html` from disk all work.
    base: './',
    // AI is on with a server-side key, in `npm run dev:mock` (keyless mock gateway
    // from `npm run ai:mock`), or with VITE_AI_ENABLED=true. Otherwise the game
    // sends no AI requests at all.
    define: { 'import.meta.env.VITE_AI_ENABLED': JSON.stringify(aiEnabled ? 'true' : 'false') },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      open: false,
      proxy: {
        // Optional AI track: lets the browser reach a local OpenAI-compatible
        // gateway (FreeLLMAPI) without CORS. The base game never calls it.
        // Set FREELLMAPI_URL in `.env.local` to point at your gateway.
        '/llm': {
          target: env.FREELLMAPI_URL || 'http://localhost:3001',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/llm/, ''),
          ...(aiKey ? { headers: { Authorization: `Bearer ${aiKey}` } } : {}),
        },
      },
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  };
});
