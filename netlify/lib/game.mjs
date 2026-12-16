// Visitor counts and the race leaderboard. No cookies, no addresses, nothing about who a visitor is: only daily totals,
// and the name and time of anyone who chooses to put theirs on the board.
// `store` has get(key) -> { data, etag } | null and set(key, data, etag | null) -> true if nobody wrote in between.
const OWNER = '4ccfe3cda195bcfcc8c8f90406bab75f21bc18e081bdb61f49a53e3ed779a0b1';   // the SHA-256 of the key in the owner's private stats link
export const EVENTS = ['visit', 'lab', 'key', 'machine', 'moon', 'rocks', 'spacewalk', 'race_start', 'race_finish', 'challenge', 'card', 'from_challenge', 'chase_start', 'chase_finish'];
export const SOURCES = ['instagram', 'tiktok', 'whatsapp', 'snapchat', 'youtube', 'x'];   // the ?from= in the links the owner posts
const FASTEST = 25, SLOWEST = 7200, KEEP = 50;
// each game has its own board; the race came first and keeps the plain keys. `fastest`: anything quicker is not a real run
const GAMES = { race: { prefix: 'board', fastest: FASTEST }, chase: { prefix: 'chase', fastest: 6 } };
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const no = (why, status = 400) => json({ error: why }, status);

async function change(store, key, empty, fn) {
  for (let i = 0; i < 8; i++) {
    const had = await store.get(key), next = fn(had ? had.data : structuredClone(empty));
    if (next === undefined) return had ? had.data : empty;
    if (await store.set(key, next, had ? had.etag : null)) return next;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 120));
  }
  throw new Error('too busy');
}
async function secret(store) {
  const s = await change(store, 'secret', {}, (v) => (v.k ? undefined : { k: hex(crypto.getRandomValues(new Uint8Array(32))) }));
  return crypto.subtle.importKey('raw', enc.encode(s.k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
const sign = async (store, text) => hex(await crypto.subtle.sign('HMAC', await secret(store), enc.encode(text)));

const RUDE = /(fuck|shit|bitch|cunt|nigg|fag|porn|sex|rape|hitler|nazi|dick|pussy|whore|slut)/i;
export function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  if (name.length < 2 || RUDE.test(name.replace(/[ _.\-]/g, '')) || /\.(com|net|org|io|me|ly)\b/i.test(name)) return null;
  return name;
}
const top = (rows) => rows.sort((a, b) => a.s - b.s || a.at - b.at).slice(0, KEEP);
const shown = (rows) => (rows || []).slice(0, 10).map(({ name, s }) => ({ name, s }));

export async function handle(req, store, now = Date.now()) {
  const url = new URL(req.url), path = url.pathname.replace(/^\/api\//, ''), post = req.method === 'POST';
  let body = {};
  if (post) {
    const text = await req.text();
    if (text.length > 2000) return no('too big', 413);
    try { body = JSON.parse(text || '{}') || {}; } catch { return no('bad request'); }
  }
  const today = day(now);
  if (path === 'hit' && post) {
    if (!EVENTS.includes(body.e)) return no('unknown event');
    const keys = SOURCES.includes(body.from) ? [body.e, `${body.e}@${body.from}`] : [body.e];
    await change(store, `day/${today}`, {}, (v) => ({ ...v, ...Object.fromEntries(keys.map((k) => [k, (v[k] || 0) + 1])) }));
    return json({ ok: true });
  }
  if ((path === 'board' || path === 'board/chase') && !post) {
    const { prefix } = GAMES[path === 'board' ? 'race' : 'chase'];
    const [d, a] = await Promise.all([store.get(`${prefix}/${today}`), store.get(`${prefix}/all`)]);
    return json({ today: shown(d?.data), all: shown(a?.data) });
  }
  if (path === 'race/start' && post) {
    // a ticket is only good for the board it was asked for
    const id = `${now}.${body.kind === 'chase' ? 'c' : ''}${hex(crypto.getRandomValues(new Uint8Array(12)))}`;
    return json({ token: `${id}.${await sign(store, id)}` });
  }
  if (path === 'race/finish' && post) {
    const parts = String(body.token || '').split('.'), id = parts.slice(0, 2).join('.');
    if (parts.length !== 3 || parts[2] !== await sign(store, id)) return no('That race could not be checked.');
    const game = GAMES[parts[1].startsWith('c') ? 'chase' : 'race'];
    const s = Math.round(Number(body.s)), passed = (now - Number(parts[0])) / 1000;
    if (!Number.isFinite(s) || s < game.fastest || s > SLOWEST || s > passed + 3) return no('That time could not be checked.');
    const name = cleanName(body.name);
    if (!name) return no('Please pick another name.');
    let fresh = false;
    await change(store, `used/${today}`, [], (v) => { if (v.includes(parts[1])) { fresh = false; return undefined; } fresh = true; return [...v, parts[1]].slice(-5000); });
    if (!fresh || passed > 86400) return no('That race is already on the board.');
    const row = { id: parts[1], name, s, at: now };
    const [d, a] = await Promise.all([`${game.prefix}/${today}`, `${game.prefix}/all`].map((k) => change(store, k, [], (rows) => top([...rows, row]))));
    const place = (rows) => { const i = rows.findIndex((r) => r.id === row.id); return i < 0 ? null : i + 1; };
    return json({ ok: true, today: place(d), all: place(a), board: { today: shown(d), all: shown(a) } });
  }
  if (path === 'admin' && post) {
    if (await sha(String(body.key || '')) !== OWNER) return no('not allowed', 403);
    if (typeof body.remove === 'string') {
      const keys = Object.values(GAMES).flatMap(({ prefix }) => [`${prefix}/all`, ...Array.from({ length: 31 }, (_, i) => `${prefix}/${day(now - i * 864e5)}`)]);
      for (const k of keys) await change(store, k, [], (rows) => (rows.some((r) => r.id === body.remove) ? rows.filter((r) => r.id !== body.remove) : undefined));
    }
    const dates = Array.from({ length: 30 }, (_, i) => day(now - i * 864e5));
    const got = await Promise.all(dates.map((d) => store.get(`day/${d}`)));
    const all = await store.get('board/all'), d = await store.get(`board/${today}`);
    return json({ days: dates.map((date, i) => ({ date, ...(got[i]?.data || {}) })), all: all?.data || [], today: d?.data || [] });
  }
  return no('not found', 404);
}
