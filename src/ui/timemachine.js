import { ICON } from './icons.js';
// The time machine panel: type a year, drag through all of time, jump to an age, and read or watch the big events.
// The clock itself lives in main.js (it can run backward, to the Big Bang, or forward to the Sun's end).
import { HISTORY, JUMPS, TAGS, yearToDays, daysToYear, ageText } from '../data/history.js';
import { EVENTS as SPACE } from '../data/data.js';
import { createChamber } from './timechamber.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NOW = 2026;
const MIN_Y = -13.8e9, MAX_Y = 10e9;

// what the Earth and the sky look like in each stage (matches world/epochs.js)
const STAGE = {
  void: 'Before the Sun. There is no Earth yet, only gas and dust, and then, long before that, nothing but the dark.',
  lava: 'A molten Earth: a ball of glowing rock, hit by space debris, with no ocean and no Moon yet.',
  hadean: 'The young Earth cools. A thin crust forms, the Moon looms close, and the first oceans gather.',
  archean: 'An ocean world with a few small islands and no oxygen to breathe. Life is only microscopic. (Schematic.)',
  rodinia: 'Barren continents join into one large landmass. Nothing lives on land yet. (Schematic.)',
  gondwana: 'Animals fill the seas, but the land is still bare rock and sand. (Schematic.)',
  gondwanaGreen: 'Plants and forests spread across the land for the first time. (Schematic.)',
  carbon: 'The continents gather into one supercontinent, Pangaea. (Schematic.)',
  split: 'Pangaea breaks apart. The Atlantic Ocean opens, and dinosaurs rule the land. (Schematic.)',
  ice: 'An ice age: great ice sheets cover northern North America and Europe, and the sea is far lower.',
  modern: 'The Earth as we know it.',
  ultima: 'Predicted: the continents drift together into a new supercontinent. (Projection.)',
  ultimaDry: 'Predicted: a brighter Sun heats the world, and a huge dry interior forms. (Projection.)',
  dry: 'Predicted: the oceans have boiled away, leaving a hot, dry planet. (Projection.)',
  lavaF: '',
  cinder: 'Predicted: a scorched, lifeless cinder circling a tiny white dwarf. (Projection.)',
};

// the old milestones from the space history of the clock, now part of the same list
const SPACE_ITEMS = SPACE.map((e) => ({
  year: daysToYear(e.t), end: null, title: e.title, tag: 'science', at: null, focus: e.focus,
  text: e.note || 'A milestone in the exploration of space.', why: '',
}));
const ALL = [...HISTORY, ...SPACE_ITEMS].sort((a, b) => a.year - b.year);

// the date as a plain string
function yearText(y) {
  if (y <= -1e5 || y >= 1e5) return y < 0 ? `${ageText(NOW - y)} ago` : `In ${ageText(y - NOW)}`;
  if (y < -10000) return `${Math.round(-y).toLocaleString('en-US')} years ago`;
  if (y < 0) return `${Math.round(-y)} BC`;
  return String(Math.round(y));
}
const rangeText = (e) => (e.end && e.end !== e.year ? `${yearText(e.year)} – ${yearText(e.end)}` : yearText(e.year));

// the slider is not even: it bends so that the last few thousand years get room beside billions of years
const K = 300, aSinh = Math.asinh;
const posOf = (y) => (aSinh((y - NOW) / K) - aSinh((MIN_Y - NOW) / K)) / (aSinh((MAX_Y - NOW) / K) - aSinh((MIN_Y - NOW) / K));
const yearOf = (p) => NOW + K * Math.sinh(aSinh((MIN_Y - NOW) / K) + p * (aSinh((MAX_Y - NOW) / K) - aSinh((MIN_Y - NOW) / K)));

// "1914", "44 BC", "66 million years ago", "in 5 billion years", "4.5 bya"
export function parseYear(text) {
  const t = String(text).toLowerCase().replace(/,/g, '').replace(/\./g, (m, i, s) => (/\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || '') ? '.' : ' ')).trim();
  const m = t.match(/^(in\s+)?(-?\d+(?:\.\d+)?)\s*(billion|bn|gya|ga|bya|million|mya|ma|thousand|ka|k)?\s*(?:years?|yrs?|y)?\s*(ago|bc|bce|ad|ce|from now|ahead|later)?$/);
  if (!m) return null;
  const n = Number(m[2]); if (!isFinite(n)) return null;
  const unit = m[3] || '', after = m[4] || '';
  const mult = /^(billion|bn|gya|ga|bya)$/.test(unit) ? 1e9 : /^(million|mya|ma)$/.test(unit) ? 1e6 : /^(thousand|ka|k)$/.test(unit) ? 1e3 : 1;
  const v = n * mult;
  if (m[1] || /^(from now|ahead|later)$/.test(after)) return NOW + v;
  if (after === 'ago' || /^(gya|bya|mya|ka)$/.test(unit)) return NOW - v;
  if (after === 'bc' || after === 'bce') return -v;
  if (unit) return NOW - v; // "66 million" alone: that long ago
  return n;
}

export function initTimeMachine(api, byId) {
  const panel = $('#timeline'), range = $('#tlRange'), yearBox = $('#tmYear'), card = $('#tmCard'), list = $('#tlEvents');
  let dragging = false, tag = 'all', listAll = false, lastKey = '', openId = null, aimTimer = 0, countryMode = null;
  const yearNow = () => daysToYear(api.getE());

  // ----- the labels under the slider sit where those times really are on it
  $('#tmScale').innerHTML = [['Big Bang', -13.8e9], ['Earth forms', -4.5e9], ['Dinosaurs', -200e6], ['First people', -300000], ['History', -3000], ['Today', NOW], ['Sun dies', 5e9]]
    .map(([n, y]) => `<span style="left:${(posOf(y) * 100).toFixed(1)}%">${n}</span>`).join('');
  $('#tmMin').onclick = () => panel.classList.toggle('min');

  // ----- the chips
  $('#tmJumps').innerHTML = JUMPS.map(([name, y], i) => `<button data-j="${i}">${esc(name)}</button>`).join('');
  $('#tmTags').innerHTML = `<button data-tag="all" class="on">All</button>` + Object.entries(TAGS).map(([k, v]) => `<button data-tag="${k}">${esc(v)}</button>`).join('');

  function travel(y, done) {
    api.stopTour && api.stopTour();
    api.tweenTime(yearToDays(Math.min(MAX_Y, Math.max(MIN_Y, y))), 2.6, done);
  }
  const earthView = () => { const f = api.getFocus(); if (!f || f.id !== 'earth') api.focusOn(byId.earth, 2.2, true); };

  $('#tmJumps').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-j]'); if (!b) return;
    const [, y] = JUMPS[Number(b.dataset.j)];
    hideCard();
    if (y === null) { api.goToday(); return; }
    earthView(); api.setPaused(false); travel(y, () => api.setPaused(true));
  });
  $('#tmTags').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tag]'); if (!b) return;
    tag = b.dataset.tag; $('#tmTags').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); lastKey = ''; render();
  });
  $('#tmSteps').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-step]'); if (!b) return;
    hideCard(); const y = yearNow(); earthView(); api.setPaused(true); travel(y + Number(b.dataset.step));
  });
  function submitYear() {
    const y = parseYear(yearBox.value);
    if (y === null) { yearBox.classList.add('bad'); setTimeout(() => yearBox.classList.remove('bad'), 700); return; }
    hideCard(); earthView(); api.setPaused(true); travel(y); yearBox.blur();
  }
  $('#tmGo').onclick = submitYear;
  yearBox.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') submitYear(); });
  range.addEventListener('input', () => { dragging = true; hideCard(); api.setT(yearToDays(yearOf(Number(range.value) / 1000))); });
  range.addEventListener('change', () => { dragging = false; });
  $('#tlClose').onclick = () => panel.classList.add('hidden');

  // ----- the list of events near the date
  const near = (y) => { const w = Math.max(2, Math.abs(y - NOW) * 0.05); return ALL.filter((e) => (tag === 'all' || e.tag === tag) && (e.end ? e.year <= y + w && e.end >= y - w : Math.abs(e.year - y) <= w)); };
  function render() {
    const y = yearNow();
    if (countryMode) { renderCountry(); return; }
    const items = listAll ? ALL.filter((e) => tag === 'all' || e.tag === tag) : near(y).sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y)).slice(0, 14);
    $('#tmListHead').innerHTML = `<span>${listAll ? 'Every event' : 'Near this date'} · ${items.length}</span><button id="tmAll">${listAll ? 'Show only near this date' : 'Show all events'}</button>`;
    list.innerHTML = items.length
      ? items.map((e) => `<button data-id="${ALL.indexOf(e)}" class="tm-ev t-${e.tag}"><b>${esc(rangeText(e))}</b>${esc(e.title)}</button>`).join('')
      : '<p class="tm-none">No recorded events in this period. Drag the slider or choose another time.</p>';
    $('#tmAll').onclick = () => { listAll = !listAll; lastKey = ''; render(); };
    pinsFor(items);
    if (openId === null) api.setRoutes && api.setRoutes(items.filter((e) => e.route).slice(0, 6).map((e) => e.route));
  }
  // ----- click a country on the Earth: its events, across all of history
  const centroid = (e) => { // the middle of an event's places, and how far its farthest one is (degrees)
    const pts = e.route ? e.route.paths.flatMap((q) => q.p) : (e.at || []);
    if (!pts.length) return null;
    let x = 0, y = 0, z = 0; const v = pts.map(([la, lo]) => { const a = la * Math.PI / 180, b = lo * Math.PI / 180; return [Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)]; });
    v.forEach(([a, b, c]) => { x += a; y += b; z += c; });
    const m = Math.hypot(x, y, z) || 1; x /= m; y /= m; z /= m;
    const span = Math.max(0, ...v.map(([a, b, c]) => Math.acos(Math.min(1, Math.max(-1, a * x + b * y + c * z))) * 180 / Math.PI));
    return { lat: Math.asin(y) * 180 / Math.PI, lon: Math.atan2(-z, x) * 180 / Math.PI, span };
  };
  function renderCountry() {
    const c = countryMode, items = ALL.filter((e) => e.countries && e.countries.includes(c.name));
    $('#tmListHead').innerHTML = `<span>${esc(c.name)} · ${items.length} event${items.length === 1 ? '' : 's'}</span><button id="tmAll">Back to near this date</button>`;
    list.innerHTML = (items.length ? '' : `<p class="tm-none">No events in ${esc(c.name)} are in the record yet.</p>`)
      + items.map((e) => `<button data-id="${ALL.indexOf(e)}" class="tm-ev t-${e.tag}"><b>${esc(rangeText(e))}</b>${esc(e.title)}</button>`).join('')
      + '<p class="tm-none">The outlines are today’s countries. Borders and names were different in the past.</p>';
    $('#tmAll').onclick = () => { leaveCountry(); };
    api.setRoutes && api.setRoutes(items.filter((e) => e.route).slice(0, 6).map((e) => e.route));
    api.setPins && api.setPins(items.slice(0, 20).flatMap((e) => (e.at || []).slice(0, 1)).filter(([la, lo]) => !(la === 0 && lo === 0)));
  }
  function leaveCountry() { countryMode = null; api.setCountry && api.setCountry(null); lastKey = ''; render(); }
  api.earthClick = ({ country }) => {
    if (panel.classList.contains('hidden')) return;
    if (!country) { if (countryMode) leaveCountry(); return; }
    countryMode = country; openId = null; hideCardOnly(); api.setCountry(country); render();
  };
  // which modern countries each event touches (once the outlines have loaded)
  api.geoReady && api.geoReady.then((geo) => {
    if (!geo) return;
    ALL.forEach((e) => {
      const pts = [...(e.at || []), ...(e.route ? e.route.paths.flatMap((q) => q.p) : [])], names = new Set();
      pts.forEach(([la, lo]) => { const c = api.countryAt(la, lo); if (c) names.add(c.name); });
      e.countries = [...names];
    });
    lastKey = ''; if (!panel.classList.contains('hidden')) render();
  });
  function pinsFor(items) {
    if (openId !== null) return;
    const pts = []; items.slice(0, 10).forEach((e) => { if (e.at) pts.push(...e.at.filter(([la, lo]) => !(la === 0 && lo === 0))); });
    api.setPins && api.setPins(pts.slice(0, 24));
  }
  list.addEventListener('click', (ev) => { const b = ev.target.closest('[data-id]'); if (b) openEvent(ALL[Number(b.dataset.id)]); });

  // ----- an event: travel there, then tell what happened
  function openEvent(e) {
    openId = ALL.indexOf(e);
    api.stopTour && api.stopTour();
    hideCardOnly();
    api.setPins && api.setPins(e.at && e.at.filter(([la, lo]) => !(la === 0 && lo === 0)));
    api.setRoutes && api.setRoutes(e.route ? [e.route] : []);
    if (e.focus && byId[e.focus]) api.focusOn(byId[e.focus], 2.4, true); else earthView();
    api.setPaused(false);
    travel(e.year, () => {
      api.setPaused(true);
      showCard(e);
      clearTimeout(aimTimer);
      const c = !e.focus && api.aimEarth ? placeOf(e) : null;
      if (c) land(c, false);
    });
  }
  function showCard(e) {
    const kind = e.tag === 'future' ? 'Predicted. This has not happened; it is what scientists expect.' : e.year < -1e5 ? 'Reconstructed from rocks, fossils and the study of space. Dates are rounded.' : '';
    const ranged = (e.end && e.end !== e.year) || e.route;
    const span = e.route ? e.route.rt : [e.year, e.end];
    card.innerHTML = `<button class="tm-x" aria-label="Close">×</button>
      <div class="tm-when">${esc(rangeText(e))} <i class="tm-tag t-${e.tag}">${esc(TAGS[e.tag] || e.tag)}</i></div>
      <h3>${esc(e.title)}</h3>
      <p>${esc(e.text)}</p>
      ${e.why ? `<p class="tm-why"><b>Why it matters.</b> ${esc(e.why)}</p>` : ''}
      ${kind ? `<p class="tm-note">${esc(kind)}</p>` : ''}
      <div class="tm-acts">${ranged ? `<button class="tm-btn tm-primary" data-watch>▶ ${e.route ? 'Follow the journey' : 'Watch it unfold'}</button>` : ''}<button class="tm-btn" data-again>Play from here</button></div>`;
    card.classList.remove('hidden');
    card.querySelector('.tm-x').onclick = hideCard;
    const w = card.querySelector('[data-watch]');
    if (w) w.onclick = () => { // run the clock through the whole period, slowly, with the places marked
      api.setT(yearToDays(span[0])); api.setPaused(false);
      const days = yearToDays(span[1]) - yearToDays(span[0]);
      api.tweenTime(yearToDays(span[1]), Math.min(40, Math.max(10, Math.log10(1 + Math.abs(days)) * 5)), () => api.setPaused(true));
    };
    card.querySelector('[data-again]').onclick = () => { api.setPaused(false); api.setSpeedIdx(api.getSpeed().idx); };
  }
  function hideCardOnly() { card.classList.add('hidden'); }
  function hideCard() { hideCardOnly(); if (openId !== null) { openId = null; lastKey = ''; render(); } }
  // the text shown above the list says what a tap on a country does
  $('#tmStage').dataset.hint = 'Tap a country on the Earth to see its events.';

  // ----- keep everything in step with the clock
  api.onDate = (E) => {
    const y = daysToYear(E);
    if (!dragging) range.value = String(Math.round(posOf(y) * 1000));
    if (panel.classList.contains('hidden')) return;
    const w = Math.max(2, Math.abs(y - NOW) * 0.05), key = `${Math.round(y / (w / 3))}|${tag}|${listAll}`;
    $('#tmNow').textContent = $('#dateLabel').textContent;
    const stage = api.earthStage ? api.earthStage() : 'modern';
    $('#tmStage').textContent = (STAGE[stage] || '') + (stage === 'modern' || stage === 'ice' ? ' Tap a country on the Earth to see its events.' : '');
    if (key !== lastKey) { lastKey = key; render(); }
  };
  api.clearHistory = () => { api.setLanding && api.setLanding(null); hideCardOnly(); openId = null; tag = 'all'; listAll = false; $('#tmTags').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.tag === 'all')); lastKey = ''; api.setPins && api.setPins([]); api.setRoutes && api.setRoutes([]); countryMode = null; api.setCountry && api.setCountry(null); if (!panel.classList.contains('hidden')) render(); };

  // ----- where on Earth the time machine lands: the place of the event, or of the nearest recorded one to that date
  const placeOf = (e) => { const a = e.route ? null : (e.at || []).find(([la, lo]) => !(la === 0 && lo === 0)); if (a) return { lat: a[0], lon: a[1], span: 0 }; const c = centroid(e); return c && !(c.lat === 0 && c.lon === 0) ? { lat: c.lat, lon: c.lon, span: c.span } : null; };
  function placeFor(y) {
    if (y < -12000 || y > 2300) return null;   // before people and in the far future there is no place to name
    const tol = Math.max(40, Math.abs(y - NOW) * 0.12); let best = null, bd = 1e18;
    ALL.forEach((e) => { if (e.focus) return; const p = placeOf(e); if (!p) return; const d = Math.abs(e.year - y); if (d < bd) { bd = d; best = { e, ...p }; } });
    return best && bd <= tol ? best : null;
  }
  function land(spot, withCard) {
    api.setLanding && api.setLanding({ lat: spot.lat, lon: spot.lon });
    clearTimeout(aimTimer); aimTimer = setTimeout(() => api.aimEarth && api.aimEarth(spot.lat, spot.lon, spot.span || 0), 700);
    if (!withCard || !spot.e) return;
    card.innerHTML = `<button class="tm-x" aria-label="Close">×</button>
      <div class="tm-when">${esc(yearText(yearNow()))}</div><h3>The machine has landed</h3>
      <p>Near where, closest to this date, <b>${esc(spot.e.title)}</b> (${esc(rangeText(spot.e))}) happened.</p>
      <div class="tm-acts"><button class="tm-btn tm-primary" data-read>Read about it</button></div>`;
    card.classList.remove('hidden');
    card.querySelector('.tm-x').onclick = hideCard;
    card.querySelector('[data-read]').onclick = () => openEvent(spot.e);
  }

  // ----- the time machine room: a 3D machine to choose the time on, with pictures
  const showPanel = () => { panel.classList.remove('hidden'); lastKey = ''; api.onDate(api.getE()); };
  function travelNow(y, ev) {
    document.dispatchEvent(new CustomEvent('timemachine:jump'));   // the walk-in lab building closes when the machine really leaves
    showPanel();
    api.setLanding && api.setLanding(null);
    if (ev) { openEvent(ev); return; }
    const spot = placeFor(y);   // no event on this exact date: land where the nearest recorded one happened
    hideCard(); earthView(); api.setPaused(false);
    travel(y, () => { api.setPaused(true); if (spot) land(spot, true); });
  }
  function goHome() { document.dispatchEvent(new CustomEvent('timemachine:jump')); showPanel(); api.goToday(); if (api.lab && api.setLanding) { const home = { lat: api.lab.lat, lon: api.lab.lon + 5 }; setTimeout(() => land({ ...home, span: 0 }, false), 600); } }   // home again: it lands beside the secret lab
  const chamber = createChamber({
    ALL, JUMPS, NOW, MIN_Y, MAX_Y, posOf, yearOf, parseYear, yearText, rangeText,
    onTravel: (y, ev) => travelNow(y, ev),
    onToday: () => goHome(),
    onList(y) { showPanel(); hideCard(); earthView(); api.setPaused(true); travel(y); },
  });
  const room = document.createElement('button');
  room.id = 'tmRoom'; room.innerHTML = ICON.gear; room.title = 'Back to the time machine room'; room.setAttribute('aria-label', 'Open the time machine room');
  $('#tmMin').before(room);
  room.onclick = () => { panel.classList.add('hidden'); chamber.open(yearNow()); };

  return {
    jump: travelNow, home: goHome, yearText, yearNow,   // used by the walk-in lab: the machine on the hall floor travels from there
    toggle(opts) {
      if (chamber.isOpen()) { chamber.close(); return; }
      panel.classList.add('hidden');
      chamber.open(yearNow(), opts);
    },
  };
}
