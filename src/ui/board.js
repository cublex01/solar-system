// Talking to the race leaderboard, and drawing it.
import { clockText } from './race.js';
import { medal } from './icons.js';

async function ask(path, body) {
  let r, data = null;
  try {
    r = await fetch(`/api/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    data = await r.json();
  } catch (err) { /* offline, or no server */ }
  if (!r?.ok || !data) throw new Error(data?.error || 'The leaderboard can’t be reached right now. Try again in a moment.');
  return data;
}
// asked for when the race begins: the server notes the time, so it can tell later that the race really took that long
export const startRace = (kind) => ask('race/start', { kind }).then((d) => d.token, () => null);
export const postTime = (token, s, name, kind) => ask('race/finish', { token, s, name, kind });
export const fetchBoard = (kind) => ask(kind ? `board/${kind}` : 'board');

export function fillBoard(box, rows) {
  box.innerHTML = '<div class="wb-tabs"><button type="button" data-tab="today">Today</button><button type="button" data-tab="all">All time</button></div><ol></ol>';
  const list = box.querySelector('ol');
  const show = (tab) => {
    for (const b of box.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    list.replaceChildren(...(rows[tab].length ? rows[tab] : [null]).map((row, i) => {
      const li = document.createElement('li');
      if (!row) { li.textContent = tab === 'today' ? 'Nobody yet today. Be the first!' : 'Nobody yet. Be the first!'; return li; }
      const n = document.createElement('i'), who = document.createElement('span'), t = document.createElement('em');
      if (i < 3) n.innerHTML = medal(i + 1); else n.textContent = i + 1; who.textContent = row.name; t.textContent = clockText(row.s);
      li.append(n, who, t); return li;
    }));
  };
  box.querySelector('.wb-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
  show('today');
}
