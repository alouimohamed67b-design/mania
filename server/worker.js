// Cloudflare Workers entry. Static files come from ./public, words and uploads live in the MANIA KV namespace.
// rounds: the free plan allows 10 ms of CPU per request; the first sign-in and a password change hash twice.
import { createApi } from './api.js';
let api, bound;
export default {
  async fetch(req, env) {
    if (!new URL(req.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (!api || bound !== env.MANIA) { bound = env.MANIA; api = createApi({ store: { get: async k => { const b = await env.MANIA.get(k, 'arrayBuffer'); return b && new Uint8Array(b); }, put: (k, b) => env.MANIA.put(k, b) }, limiter: { get: k => env.MANIA.get(k, 'json'), set: (k, v, s) => env.MANIA.put(k, JSON.stringify(v), { expirationTtl: Math.max(60, s) }) }, initialPassword: () => env.STUDIO_PASSWORD, resetNo: () => env.STUDIO_RESET, rounds: 20000 }); }
    return api(req, req.headers.get('cf-connecting-ip') || 'x');
  }
};
