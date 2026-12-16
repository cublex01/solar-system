// Race to the Moon: the clock runs from the road outside the lab until all five Moon rocks are found. Afterwards you
// can send a friend a link with your time on it, or make a picture card to post.
import { drawCard } from './card.js';
import { ICON } from './icons.js';
import { count as tally } from './stats.js';
import { startRace, postTime, fetchBoard, fillBoard } from './board.js';

const KEY = 'lab-best';
export const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const home = () => location.origin + location.pathname;

async function send(data, button, fallback) {
  try {
    if (navigator.share && (!data.files || navigator.canShare?.(data))) { await navigator.share(data); return; }
  } catch (err) { if (err.name === 'AbortError') return; }
  if (fallback) return fallback();
  try { await navigator.clipboard.writeText(`${data.text} ${data.url}`); button.textContent = 'Link copied ✓'; }
  catch (err) { button.textContent = data.url; }
}

export function createRace(root, game) {
  let state = 'off', t0 = 0, took = 0, best = 0, rival = 0, waiting = false, ticket = null;
  try { best = Math.max(0, Number(localStorage.getItem(KEY)) || 0); } catch (err) { /* private mode */ }
  const make = (cls, html = '') => { const el = document.createElement('div'); el.className = `${cls} hidden`; el.innerHTML = html; root.appendChild(el); return el; };
  const timer = make('walk-timer', '<span></span><small></small><button type="button" aria-label="Stop the race">×</button>');
  const count = make('walk-count'), end = make('walk-end');
  const stop = () => { state = 'off'; timer.classList.add('hidden'); count.classList.add('hidden'); root.classList.remove('racing'); };
  timer.querySelector('button').onclick = stop;
  const panel = (html) => { end.innerHTML = `<div>${html}</div>`; end.classList.remove('hidden'); end.scrollTop = 0; if (document.exitPointerLock) document.exitPointerLock(); };
  const shut = () => end.classList.add('hidden');

  function begin() {
    shut(); game.restart();
    tally('race_start', true); ticket = startRace();
    state = 'count'; t0 = performance.now() + 3000;
    timer.classList.remove('hidden'); root.classList.add('racing');
    timer.children[1].textContent = rival ? `beat ${clockText(rival)}` : best ? `best ${clockText(best)}` : '';
  }
  function finish() {
    took = Math.max(1, Math.round((performance.now() - t0) / 1000));
    stop();
    const record = !best || took < best;
    if (record) { best = took; try { localStorage.setItem(KEY, String(best)); } catch (err) { /* private mode */ } }
    game.cheer(); tally('race_finish', true);
    const verdict = rival ? (took < rival ? `You beat ${clockText(rival)}!` : took === rival ? `A dead heat with ${clockText(rival)}!` : `${clockText(rival)} is still the time to beat.`) : record ? 'Your best time yet!' : `Your best is ${clockText(best)}.`;
    panel(`<b>You made it to the Moon and found all 5 rocks in</b><strong>${clockText(took)}</strong><p>${verdict}</p>
      <button type="button" class="main" data-post>Put me on the leaderboard</button>
      <button type="button" data-dare>Challenge a friend</button><button type="button" data-card>Make my card</button>
      <button type="button" data-again>Race again</button><button type="button" data-x>Keep exploring</button>`);
  }
  function board(rows, note = '') {
    panel(`<b>${ICON.trophy} Fastest to the Moon</b><div class="wb"></div><p class="wb-note"></p><button type="button" class="main" data-race>Race now</button><button type="button" data-x>Close</button>`);
    end.querySelector('.wb-note').textContent = note;
    const box = end.querySelector('.wb');
    if (rows) return fillBoard(box, rows);
    box.textContent = 'Loading…';
    fetchBoard().then((got) => fillBoard(box, got), () => { box.textContent = 'The leaderboard can’t be reached right now. Try again in a moment.'; });
  }
  function enter() {
    let name = '';
    try { name = localStorage.getItem('lab-name') || ''; } catch (err) { /* no name yet */ }
    const mine = { took, ticket };
    panel(`<b>Put your time on the leaderboard</b><strong>${clockText(took)}</strong>
      <input type="text" maxlength="20" placeholder="Your name" aria-label="Your name"><p class="wb-note">Everyone who plays can see this name, so a nickname is best.</p>
      <button type="button" class="main" data-ok>Add my time</button><button type="button" data-x>Not now</button>`);
    const input = end.querySelector('input'), note = end.querySelector('.wb-note'), ok = end.querySelector('[data-ok]');
    input.value = name;
    for (const type of ['keydown', 'keyup']) input.addEventListener(type, (e) => e.stopPropagation());
    ok.onclick = async () => {
      if (input.value.trim().length < 2) { note.textContent = 'Type your name first.'; return; }
      ok.disabled = true; note.textContent = 'Sending…';
      try {
        const got = await postTime(await mine.ticket, mine.took, input.value);
        try { localStorage.setItem('lab-name', input.value.trim()); } catch (err) { /* private mode */ }
        if (ticket === mine.ticket) ticket = null;
        board(got.board, got.today ? `You’re number ${got.today} today${got.all ? ` and number ${got.all} of all time` : ''}.` : 'Your time is in. Get a bit faster to make the list.');
      } catch (err) { ok.disabled = false; note.textContent = err.message; }
    };
  }
  function card() {
    tally('card', true);
    const astronaut = game.allDone();
    let name = '';
    try { name = localStorage.getItem('lab-name') || ''; } catch (err) { /* no name yet */ }
    const him = game.portrait(720, 900);
    panel(`<img alt="Your card"><input type="text" maxlength="24" placeholder="Your name" aria-label="Your name">
      <button type="button" class="main" data-send>Share it</button><a download="secret-lab-card.png">Save the picture</a><button type="button" data-x>Close</button>`);
    const img = end.querySelector('img'), input = end.querySelector('input'), link = end.querySelector('a'), button = end.querySelector('[data-send]');
    let file = null, round = 0;
    const draw = () => {
      const mine = ++round, c = drawCard({ him, name: input.value.trim(), astronaut, time: best ? clockText(best) : '', site: location.host });
      c.toBlob((blob) => {
        if (!blob || mine !== round) return;
        if (img.src) URL.revokeObjectURL(img.src);
        file = new File([blob], 'secret-lab-card.png', { type: 'image/png' });
        img.src = link.href = URL.createObjectURL(blob);
      }, 'image/png');
    };
    input.value = name; draw();
    input.addEventListener('input', draw);
    for (const type of ['keydown', 'keyup']) input.addEventListener(type, (e) => e.stopPropagation());
    button.onclick = () => { if (file) send({ files: [file], text: `Can you do it too? ${home()}` }, button, () => link.click()); };
  }
  end.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) shut();
    else if ('again' in b.dataset) begin();
    else if ('card' in b.dataset) card();
    else if ('post' in b.dataset) enter();
    else if ('race' in b.dataset) begin();
    else if ('dare' in b.dataset) tally('challenge', true), send({ text: `I flew to the Moon and found all 5 rocks in ${clockText(took)}. Can you beat me?`, url: `${home()}?beat=${took}` }, b);
  });

  // somebody opened a friend's link: show the time to beat
  const asked = Number(new URLSearchParams(location.search).get('beat'));
  if (Number.isInteger(asked) && asked > 0 && asked < 36000) {
    tally('from_challenge');
    const hello = document.createElement('div'); hello.className = 'beat-card';
    hello.innerHTML = `<span>A friend flew to the Moon and found all 5 rocks in</span><b>Can you beat ${clockText(asked)}?</b><button type="button">Start the race</button><button type="button" class="no">Just look around</button>`;
    hello.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      hello.remove();
      if (b.classList.contains('no')) return;
      rival = asked; waiting = true; game.open();
      const wait = setInterval(() => {
        if (!waiting) return clearInterval(wait);
        if (game.ready()) { clearInterval(wait); waiting = false; begin(); }
      }, 300);
    });
    document.body.appendChild(hello);
  }

  return {
    begin, card, board: () => board(),
    get active() { return state !== 'off'; },
    get counting() { return state === 'count'; },
    get waiting() { return waiting; },
    cancel() { waiting = false; stop(); shut(); },
    tick(s) {
      if (state === 'off') return;
      if (s.off) return stop();
      const left = t0 - performance.now();
      if (state === 'count') {
        count.classList.remove('hidden');
        count.textContent = left > 0 ? String(Math.ceil(left / 1000)) : 'GO';
        timer.firstElementChild.textContent = '0:00';
        if (left <= 0) state = 'run';
        return;
      }
      if (left < -900) count.classList.add('hidden');
      timer.firstElementChild.textContent = clockText(-left / 1000);
      if (s.rocks >= 5) finish();
    },
  };
}
