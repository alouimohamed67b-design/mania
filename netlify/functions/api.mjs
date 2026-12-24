// Netlify entry. Static files come from ./public, words and uploads live in Netlify Blobs, which survive every new deploy.
import { getStore } from '@netlify/blobs';
import { createApi } from '../../server/api.js';

export const config = { path: '/api/*' };
let api;
const open = () => {
  const s = getStore({ name: 'mania', consistency: 'strong' });
  return createApi({
    store: { get: async k => { const b = await s.get(k, { type: 'arrayBuffer' }); return b && new Uint8Array(b); }, put: (k, b) => s.set(k, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) },
    limiter: { get: async k => { const v = await s.get(k, { type: 'json' }); return v && v.until > Date.now() ? v.v : null; }, set: (k, v, sec) => s.setJSON(k, { v, until: Date.now() + sec * 1000 }) },
    initialPassword: () => process.env.STUDIO_PASSWORD, resetNo: () => process.env.STUDIO_RESET
  });
};
export default async (req, context) => {
  const res = await (api ||= open())(req, context.ip || 'x');
  // pictures never change under one address: let Netlify's CDN keep them instead of calling the function again
  if (req.method === 'GET' && res.ok && new URL(req.url).pathname.startsWith('/api/media/')) res.headers.set('netlify-cdn-cache-control', 'public, durable, immutable, max-age=31536000');
  return res;
};
