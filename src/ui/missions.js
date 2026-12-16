// What there is to do at the secret lab: five missions, ticked off as you do them and remembered on this device.
// All five done earns the Astronaut badge.
import { count as tally } from './stats.js';
import { ICON } from './icons.js';
const LIST = [
  { id: 'key', title: 'Get your access key', how: 'Go into the lab and talk to the officer at reception.', done: (s) => s.key },
  { id: 'machine', title: 'Start the time machine', how: 'Through the gate, lights on, then use the big machine in the hall.', done: (s) => s.machine },
  { id: 'moon', title: 'Land on the Moon', how: 'Walk into the Moon gate outside and set the ship down.', done: (s) => s.moon },
  { id: 'rocks', title: 'Find the 5 Moon rocks', how: 'Walk about on the Moon and collect every sample.', done: (s) => s.rocks >= 5, of: 5, now: (s) => s.rocks },
  { id: 'spacewalk', title: 'Finish the spacewalk', how: 'Get to the space station, go out of the airlock and fix all three things.', done: (s) => s.jobs >= 3, of: 3, now: (s) => s.jobs },
];
const KEY = 'lab-missions';

export function createMissions(root, tools, cheer, more) {
  let done = new Set(), now = {}, drawn = '', wonTimer = 0, arrowOn = true;
  try { arrowOn = localStorage.getItem('lab-arrow') !== 'off'; } catch (err) { /* private mode */ }
  try { done = new Set((localStorage.getItem(KEY) || '').split(',').filter((id) => LIST.some((m) => m.id === id))); } catch (err) { /* private mode */ }
  const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.missions = ''; tools.prepend(btn);
  const panel = document.createElement('div'); panel.className = 'walk-console walk-missions hidden';
  const won = document.createElement('div'); won.className = 'walk-won'; won.setAttribute('role', 'status');
  const badge = document.createElement('div'); badge.className = 'walk-badge hidden';
  badge.innerHTML = `<svg viewBox="0 0 120 150" aria-hidden="true"><path d="M30 4h22l18 50H46zM90 4H68L50 54h24z" fill="#3b7bff"/><circle cx="60" cy="98" r="48" fill="#f0a345"/><circle cx="60" cy="98" r="39" fill="#0b1830" stroke="#ffe1a8" stroke-width="3"/><path d="M60 66l9 21 23 2-17 15 5 23-20-12-20 12 5-23-17-15 23-2z" fill="#ffd08a"/></svg><b>Astronaut</b><p>You got into the secret lab, started the time machine, landed on the Moon, found every rock and fixed the space station. All five missions done.</p><button type="button" data-card>Share my medal</button><button type="button" data-keep>Keep exploring</button>`;
  badge.querySelector('[data-keep]').onclick = () => badge.classList.add('hidden');
  badge.querySelector('[data-card]').onclick = () => { badge.classList.add('hidden'); more.card(); };
  root.append(panel, won, badge);
  function draw() {
    const key = [...done].join() + JSON.stringify(now) + arrowOn;
    if (key === drawn) return; drawn = key;
    btn.textContent = done.size === LIST.length ? '★ Astronaut' : `Missions ${done.size}/${LIST.length}`;
    panel.innerHTML = '<div class="wm-head"><b>Missions</b><button type="button" data-x aria-label="Close">×</button></div>'
      + `<button type="button" class="wm-race" data-race>${ICON.stopwatch} Race to the Moon</button><button type="button" data-board>${ICON.trophy} Leaderboard</button>` + (done.size === LIST.length ? '<button type="button" data-card>Share my medal</button>' : '')
      + LIST.map((m, i) => { const ok = done.has(m.id), count = !ok && m.of && now[m.id] ? ` · ${now[m.id]} of ${m.of}` : ''; return `<div class="wm-row${ok ? ' done' : ''}"><i>${ok ? '✓' : i + 1}</i><span><b>${m.title}${count}</b><small>${m.how}</small></span></div>`; }).join('')
      + (done.size < LIST.length ? `<button type="button" data-arrow>${arrowOn ? 'Hide the arrow' : 'Show me the way'}</button>` : '');
  }
  btn.onclick = () => { btn.blur(); panel.classList.toggle('hidden'); if (!panel.classList.contains('hidden') && document.exitPointerLock) document.exitPointerLock(); };
  panel.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]')) panel.classList.add('hidden');
    if (e.target.closest('[data-race]')) { panel.classList.add('hidden'); more.race(); }
    if (e.target.closest('[data-board]')) { panel.classList.add('hidden'); more.board(); }
    if (e.target.closest('[data-card]')) { panel.classList.add('hidden'); more.card(); }
    if (e.target.closest('[data-arrow]')) {
      arrowOn = !arrowOn; panel.classList.add('hidden'); draw();
      try { localStorage.setItem('lab-arrow', arrowOn ? 'on' : 'off'); } catch (err) { /* private mode */ }
    }
  });
  draw();
  return {
    // the first mission still to do, if the player wants showing the way to it
    next: () => (arrowOn && panel.classList.contains('hidden') && badge.classList.contains('hidden') ? LIST.find((m) => !done.has(m.id))?.id : null),
    todo: (id) => !done.has(id),
    tick(s) {
      for (const m of LIST) {
        if (m.of) now[m.id] = m.now(s);
        if (done.has(m.id) || !m.done(s)) continue;
        done.add(m.id); tally(m.id);
        try { localStorage.setItem(KEY, [...done].join(',')); } catch (err) { /* private mode */ }
        const all = done.size === LIST.length;
        won.textContent = `✓ Mission complete: ${m.title}`; won.classList.add('on');
        clearTimeout(wonTimer); wonTimer = setTimeout(() => { won.classList.remove('on'); if (all) badge.classList.remove('hidden'); }, 3200);
        if (all && document.exitPointerLock) document.exitPointerLock();
        cheer(all ? 'all' : 'one');
      }
      draw();
    },
  };
}
