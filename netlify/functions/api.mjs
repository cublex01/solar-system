// The one small piece of server code: visitor counts and the race leaderboard, kept in Netlify Blobs.
import { getStore } from '@netlify/blobs';
import { handle } from '../lib/game.mjs';

export default async (req) => {
  const blobs = getStore({ name: 'game', consistency: 'strong' });
  const store = {
    async get(key) {
      const r = await blobs.getWithMetadata(key, { type: 'json' });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async set(key, data, etag) {
      const r = await blobs.setJSON(key, data, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
      return r.modified;
    },
  };
  try { return await handle(req, store); }
  catch (err) { console.error(err); return Response.json({ error: 'try again in a moment' }, { status: 503 }); }
};

export const config = {
  path: '/api/*',
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
