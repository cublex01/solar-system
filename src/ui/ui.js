// Tools: menu, guided tour, compare, weight calculator, quiz, sound, narration and screenshot.
import { FACTS } from '../data/facts.js';
import { EVENTS } from '../data/data.js';
import { findEclipses, moonPhase } from '../world/astro.js';
import { createAmbient, narrator } from './audio.js';
import { initOrigins } from '../origins/origins.js';
import { initSearch } from './search.js';
import { initPlanetarium } from './planetarium.js';
import { initSettings, registerOffline } from './settings.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function fmt(v) {
  if (v == null) return '—';
  const a = Math.abs(v);
  if (a >= 1000) return Math.round(v).toLocaleString('en-US');
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  if (a >= 1) return v.toFixed(2);
  if (a === 0) return '0';
  return v.toPrecision(2).replace(/\.?0+$/, (m) => (m.includes('e') ? m : ''));
}

const QUIZ = [
  ['Which planet is closest to the Sun?', ['Mercury', 'Venus', 'Mars', 'Earth'], 0, 'Mercury orbits at just 57.9 million km, completing a lap in 88 days.'],
  ['Which planet is the hottest?', ['Mercury', 'Venus', 'Mars', 'Jupiter'], 1, 'Venus’s thick CO₂ atmosphere traps heat, pushing the surface to about 464 °C, even hotter than Mercury.'],
  ['Which planet rolls around the Sun on its side?', ['Neptune', 'Saturn', 'Uranus', 'Mars'], 2, 'Uranus is tilted about 98°, so its poles take turns pointing at the Sun.'],
  ['The Great Red Spot is a storm on which planet?', ['Mars', 'Jupiter', 'Saturn', 'Neptune'], 1, 'It is a storm wider than Earth that has lasted for centuries.'],
  ['About how long does sunlight take to reach Earth?', ['8 seconds', '8 minutes', '8 hours', '8 days'], 1, 'About 8 minutes and 20 seconds.'],
  ['What is the largest moon in the solar system?', ['Titan', 'Europa', 'Ganymede', 'The Moon'], 2, 'Ganymede is even bigger than the planet Mercury.'],
  ['What are Saturn’s rings mostly made of?', ['Gas', 'Water ice', 'Liquid methane', 'Metal'], 1, 'Billions of chunks of water ice and rock, from dust to house-sized boulders.'],
  ['Which dwarf planet did New Horizons fly past in 2015?', ['Ceres', 'Eris', 'Pluto', 'Haumea'], 2, 'It revealed ice mountains and a heart-shaped plain of nitrogen ice.'],
  ['Which planet is called the Red Planet?', ['Mars', 'Mercury', 'Venus', 'Jupiter'], 0, 'Iron-rich dust gives Mars its rusty colour.'],
  ['Which moon has a thick atmosphere and lakes of methane?', ['Io', 'Titan', 'Triton', 'Callisto'], 1, 'Titan, Saturn’s giant moon, even has rain and rivers of liquid methane.'],
  ['How long is a year on Mercury?', ['88 Earth days', '365 Earth days', '24 hours', '12 Earth years'], 0, 'Mercury’s year is 88 days, but its day lasts 176 Earth days.'],
  ['Which planet’s day is longer than its year?', ['Mars', 'Venus', 'Jupiter', 'Mercury'], 1, 'Venus spins so slowly (243 Earth days) that a year is shorter than a day.'],
  ['What is the tallest volcano in the solar system?', ['Mauna Kea', 'Olympus Mons', 'Mount Etna', 'Loki Patera'], 1, 'Olympus Mons on Mars is about 22 km high.'],
  ['Which moon of Jupiter is the most volcanic?', ['Europa', 'Ganymede', 'Io', 'Callisto'], 2, 'Io’s hundreds of volcanoes are powered by tidal squeezing.'],
  ['Which of Neptune’s moons orbits backwards?', ['Triton', 'Proteus', 'Nereid', 'Larissa'], 0, 'Triton’s retrograde orbit suggests it was captured from the Kuiper belt.'],
  ['Which spacecraft was the first to enter interstellar space?', ['Voyager 2', 'Pioneer 10', 'Voyager 1', 'New Horizons'], 2, 'Voyager 1 crossed the heliopause in August 2012.'],
  ['About how many times per day does the ISS orbit Earth?', ['2', '8', '16', '40'], 2, 'It circles Earth every ~93 minutes, so the crew sees 16 sunrises a day.'],
  ['Where does the James Webb Space Telescope sit?', ['In low Earth orbit', 'On the Moon', 'At the Sun–Earth L2 point', 'Near Mars'], 2, 'L2 is about 1.5 million km from Earth, where the Sun, Earth and Moon are all on one side.'],
  ['Which comet returns about every 76 years?', ['Encke', 'Halley’s Comet', 'Hale–Bopp', 'Hyakutake'], 1, 'Halley’s Comet will next be seen in 2061.'],
  ['You weigh 50 kg on Earth. About how much on Mars?', ['10 kg', '19 kg', '38 kg', '50 kg'], 1, 'Mars’s gravity is about 38% of Earth’s.'],
  ['Which planet is less dense than water?', ['Saturn', 'Neptune', 'Earth', 'Mars'], 0, 'Saturn would float if there were a bathtub big enough.'],
  ['Which is the only planet not named after a god?', ['Mars', 'Earth', 'Venus', 'Saturn'], 1, 'Earth’s name comes from Old English and Germanic words for “ground”.'],
];

const CITIES = [
  ['Los Angeles', 34.05, -118.24, -8],
  ['New York', 40.71, -74.0, -5],
  ['São Paulo', -23.55, -46.63, -3],
  ['London', 51.51, -0.13, 0],
  ['Cairo', 30.04, 31.24, 2],
  ['Mumbai', 19.08, 72.88, 5.5],
  ['Tokyo', 35.68, 139.69, 9],
  ['Sydney', -33.87, 151.21, 10],
];

// Live "day & night around the world" card for Earth.
export function earthClock(T) {
  const ms = Date.UTC(2000, 0, 1, 12) + T * 864e5;
  const d = new Date(ms);
  if (isNaN(d)) return '';
  const doy = (ms - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const decl = -23.44 * Math.cos(((2 * Math.PI) / 365.25) * (doy + 10));
  const utc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const sunLon = ((12 - utc) * 15 + 540) % 360 - 180;
  const rad = Math.PI / 180;
  const rows = CITIES.map(([name, lat, lon, off]) => {
    const h = (utc + lon / 15 - 12) * 15 * rad;
    const sinEl = Math.sin(lat * rad) * Math.sin(decl * rad) + Math.cos(lat * rad) * Math.cos(decl * rad) * Math.cos(h);
    const el = Math.asin(sinEl) / rad;
    const cls = el > 0 ? 'day' : el > -6 ? 'twi' : 'night';
    let lt = (utc + off + 24) % 24;
    const hh = Math.floor(lt), mm = Math.floor((lt - hh) * 60);
    return `<div class="city"><i class="${cls}"></i><span>${name}</span><b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b></div>`;
  }).join('');
  const ns = decl >= 0 ? 'N' : 'S', ew = sunLon >= 0 ? 'E' : 'W';
  return `<h3>Day &amp; night around the world</h3>
    <div class="subsolar">The Sun is directly overhead at <b>${Math.abs(decl).toFixed(1)}°${ns}, ${Math.abs(sunLon).toFixed(0)}°${ew}</b></div>
    <div class="clock">${rows}</div>
    <div class="legend"><span><i class="day"></i>Day</span><span><i class="twi"></i>Twilight</span><span><i class="night"></i>Night</span></div>`;
}

export function initTools(api) {
  const { byId, focusOn, getFocus } = api;
  const modal = $('#modal'), mbody = $('#modalBody');
  const menu = $('#toolsMenu'), btnTools = $('#btnTools');
  const ambient = createAmbient();
  let narrate = false;

  // ---------- menu ----------
  const closeMenu = () => { menu.classList.add('hidden'); btnTools.classList.remove('on'); };
  btnTools.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = menu.classList.toggle('hidden') === false;
    btnTools.classList.toggle('on', open);
  });
  addEventListener('click', (e) => { if (!menu.contains(e.target) && e.target !== btnTools) closeMenu(); });

  const acts = {
    tour: () => startTour(), compare: () => openCompare(), weight: () => openWeight(), quiz: () => openQuiz(),
    shot: () => api.screenshot(), eclipses: () => openEclipses(), timeline: () => toggleTimeline(), share: () => shareLink(),
    land: () => api.enterSurface && api.enterSurface(),
    wormhole: () => api.travel && api.travel(),
    gates: () => openGates(),
    origins: () => api.openOrigins && api.openOrigins(),
    search: () => api.openSearch && api.openSearch(),
    settings: () => api.openSettings && api.openSettings(),
    planetarium: () => api.openPlanetarium && api.openPlanetarium(),
  };
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    closeMenu();
    acts[b.dataset.act] && acts[b.dataset.act]();
  });

  api.registerToggle('sound', false, async (v) => {
    if (v) {
      try { await ambient.start(); } catch (err) { console.warn(err); api.setToggle('sound', false); }
    } else ambient.stop();
  });
  api.registerToggle('narrate', false, (v) => {
    narrate = v;
    if (v) { const f = getFocus(); if (f) speakBody(f); } else narrator.stop();
  });

  // the narrator plays a recorded female voice clip for each world (and lowers the music while it speaks)
  narrator.onSpeaking = (v) => ambient.duck(v);
  api.narrator = narrator;
  api.ambient = ambient;
  initOrigins(api);
  initPlanetarium(api);
  initSettings(api);
  registerOffline();
  initSearch(api, { timeline: () => toggleTimeline(), tour: () => startTour() });

  function speakBody(b, onend) {
    narrator.speakBody(b.def, onend);
  }
  api.speakBody = speakBody;
  api.onFocus = (b) => { if (narrate && b && !tour.active) speakBody(b); };

  // ---------- modal ----------
  function openModal(html, cls = '') {
    mbody.innerHTML = html;
    modal.className = 'modal ' + cls;
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); mbody.innerHTML = ''; }
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('.m-close')) closeModal(); });
  api.closeModal = closeModal;
  api.openModal = openModal;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) { e.stopImmediatePropagation(); closeModal(); } }, true);

  // ---------- guided tour ----------
  const TOUR = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
  const tour = { active: false, i: 0, timer: null };
  const bar = $('#tourBar');
  function tourStep(i) {
    clearTimeout(tour.timer);
    narrator.stop();
    tour.i = (i + TOUR.length) % TOUR.length;
    const b = byId[TOUR[tour.i]];
    api.focusOn(b, 2.6, true);
    $('#tourText').innerHTML = `<b>Guided tour</b> · stop ${tour.i + 1} of ${TOUR.length} · ${esc(b.def.name)}`;
    const fill = $('#tourFill');
    fill.style.animation = 'none';
    void fill.offsetWidth;
    const advance = () => { if (tour.active) tourStep(tour.i + 1); };
    if (narrate && narrator.supported) {
      fill.style.animation = 'none';
      setTimeout(() => speakBody(b, () => { tour.timer = setTimeout(advance, 1200); }), 2200);
    } else {
      fill.style.animation = 'tourfill 13s linear forwards';
      tour.timer = setTimeout(advance, 13000);
    }
  }
  function startTour() {
    closeModal();
    tour.active = true;
    bar.classList.remove('hidden');
    tourStep(0);
  }
  function stopTour(goHome = false) {
    if (!tour.active) return;
    tour.active = false;
    clearTimeout(tour.timer);
    narrator.stop();
    bar.classList.add('hidden');
    if (goHome) focusOn(null);
  }
  $('#tourPrev').onclick = () => tourStep(tour.i - 1);
  $('#tourNext').onclick = () => tourStep(tour.i + 1);
  $('#tourStop').onclick = () => stopTour(true);
  api.stopTour = () => stopTour(false);

  // ---------- compare ----------
  function compareList() {
    return api.all.filter((b) => FACTS[b.id]);
  }
  function distFromSun(b) {
    let x = b;
    while (x.parent) x = x.parent;
    return FACTS[x.id].a / 1e6;
  }
  function openCompare(aId, bId) {
    const list = compareList();
    const cur = getFocus();
    const a = aId || (cur && FACTS[cur.id] ? cur.id : 'earth');
    const b = bId || (a === 'jupiter' ? 'earth' : 'jupiter');
    const groups = { star: 'Star', planet: 'Planets', dwarf: 'Dwarf planets', moon: 'Moons' };
    const opts = (sel) => Object.entries(groups).map(([k, label]) => `<optgroup label="${label}">${list.filter((x) => x.def.kind === k).map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(x.def.name)}</option>`).join('')}</optgroup>`).join('');
    openModal(`
      <h2>Compare worlds</h2>
      <p class="m-sub">Pick any two bodies to see how they stack up. Sizes are drawn to scale.</p>
      <div class="cmp-pick"><select id="cmpA">${opts(a)}</select><span>vs</span><select id="cmpB">${opts(b)}</select></div>
      <div id="cmpOut"></div>`, 'wide');
    const render = () => renderCompare($('#cmpA').value, $('#cmpB').value);
    $('#cmpA').onchange = render;
    $('#cmpB').onchange = render;
    render();
  }
  api.openCompare = openCompare;

  function renderCompare(aid, bid) {
    const A = byId[aid], B = byId[bid];
    const fa = FACTS[aid], fb = FACTS[bid];
    const big = Math.max(fa.r, fb.r);
    const R = 92;
    const ra = Math.max((fa.r / big) * R, 2.2), rb = Math.max((fb.r / big) * R, 2.2);
    const grad = (id, c) => `<radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#05060d" stop-opacity=".9"/></radialGradient>`;
    const w = 520, h = 2 * R + 20;
    const ratio = fa.r / fb.r;
    const verdict = ratio >= 1
      ? `${esc(A.def.name)} is <b>${fmt(ratio)}×</b> wider than ${esc(B.def.name)}`
      : `${esc(B.def.name)} is <b>${fmt(1 / ratio)}×</b> wider than ${esc(A.def.name)}`;
    const rows = [
      ['Diameter', 'km', fa.r * 2, fb.r * 2],
      ['Mass', 'Earths', fa.mass, fb.mass],
      ['Gravity', 'm/s²', fa.g, fb.g],
      ['Day length', 'hours', fa.dayH, fb.dayH],
      ['Orbit period', 'days', fa.year, fb.year],
      ['Distance from Sun', 'million km', distFromSun(A), distFromSun(B)],
      ['Avg. temperature', '°C', fa.temp, fb.temp],
    ];
    const bar = (v, o) => (v == null || o == null || v <= 0 ? '' : `<i style="width:${Math.max(3, (v / Math.max(v, o)) * 100)}%"></i>`);
    $('#cmpOut').innerHTML = `
      <svg class="cmp-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Size comparison">
        <defs>${grad('ga', A.def.color)}${grad('gb', B.def.color)}</defs>
        <circle cx="${R + 24}" cy="${h / 2}" r="${ra}" fill="url(#ga)"/>
        <circle cx="${w - R - 24}" cy="${h / 2}" r="${rb}" fill="url(#gb)"/>
        <text x="${R + 24}" y="${h - 2}" text-anchor="middle">${esc(A.def.name)}</text>
        <text x="${w - R - 24}" y="${h - 2}" text-anchor="middle">${esc(B.def.name)}</text>
      </svg>
      <p class="verdict">${verdict}</p>
      <div class="cmp-table">
        ${rows.map(([label, unit, va, vb]) => `
          <div class="cmp-row">
            <span class="cmp-label">${label}<small>${unit}</small></span>
            <div class="cmp-cell a"><b>${fmt(va)}</b><div class="cmp-bar">${bar(va, vb)}</div></div>
            <div class="cmp-cell b"><b>${fmt(vb)}</b><div class="cmp-bar">${bar(vb, va)}</div></div>
          </div>`).join('')}
      </div>`;
  }

  // ---------- weight calculator ----------
  let wUnit = 'kg', wVal = 60;
  function openWeight() {
    openModal(`
      <h2>Your weight on other worlds</h2>
      <p class="m-sub">Your mass stays the same everywhere, but a scale would read differently because gravity changes.</p>
      <div class="w-input">
        <input id="wVal" type="number" min="1" max="500" step="1" value="${wVal}" inputmode="decimal" aria-label="Your weight on Earth" />
        <div class="seg"><button data-u="kg" class="${wUnit === 'kg' ? 'on' : ''}">kg</button><button data-u="lb" class="${wUnit === 'lb' ? 'on' : ''}">lb</button></div>
        <span>on Earth</span>
      </div>
      <div id="wOut" class="w-list"></div>`, 'wide');
    const render = () => {
      wVal = Math.max(0, parseFloat($('#wVal').value) || 0);
      const list = api.all.filter((b) => FACTS[b.id] && b.def.kind !== 'moon' || ['moon', 'io', 'titan', 'europa'].includes(b.id));
      const max = Math.max(...list.map((b) => FACTS[b.id].g));
      $('#wOut').innerHTML = list.map((b) => {
        const g = FACTS[b.id].g;
        const val = wVal * (g / 9.81);
        return `<div class="w-row"><span class="w-name"><i style="background:${b.def.color}"></i>${esc(b.def.name)}</span><div class="w-track"><i style="width:${Math.max(1.5, (g / max) * 100)}%;background:${b.def.color}"></i></div><b>${fmt(val)} ${wUnit}</b></div>`;
      }).join('');
    };
    $('#wVal').oninput = render;
    mbody.querySelectorAll('[data-u]').forEach((btn) => (btn.onclick = () => {
      if (btn.dataset.u === wUnit) return;
      wVal = wUnit === 'kg' ? wVal * 2.20462 : wVal / 2.20462;
      wUnit = btn.dataset.u;
      $('#wVal').value = Math.round(wVal * 10) / 10;
      mbody.querySelectorAll('[data-u]').forEach((x) => x.classList.toggle('on', x.dataset.u === wUnit));
      render();
    }));
    render();
  }

  // ---------- quiz ----------
  function openQuiz() {
    const pool = [...QUIZ].sort(() => Math.random() - 0.5).slice(0, 8).map(([q, opts, ans, why]) => {
      const idx = opts.map((_, i) => i).sort(() => Math.random() - 0.5);
      return { q, opts: idx.map((i) => opts[i]), ans: idx.indexOf(ans), why };
    });
    let n = 0, score = 0, locked = false;
    const show = () => {
      if (n >= pool.length) {
        const msg = score >= 7 ? 'Mission commander material!' : score >= 5 ? 'Solid astronaut.' : score >= 3 ? 'Getting off the launch pad.' : 'Time for another orbit.';
        openModal(`<h2>Quiz complete</h2><div class="q-score">${score}<small>/ ${pool.length}</small></div><p class="m-sub center">${msg}</p><div class="q-actions"><button class="btn primary" id="qAgain">Play again</button><button class="btn" id="qClose">Close</button></div>`, 'narrow');
        $('#qAgain').onclick = openQuiz;
        $('#qClose').onclick = closeModal;
        return;
      }
      const Q = pool[n];
      locked = false;
      openModal(`
        <div class="q-top"><span>Question ${n + 1} of ${pool.length}</span><span>Score ${score}</span></div>
        <div class="q-prog"><i style="width:${(n / pool.length) * 100}%"></i></div>
        <h2 class="q-text">${esc(Q.q)}</h2>
        <div class="q-opts">${Q.opts.map((o, i) => `<button class="q-opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>
        <div class="q-why" id="qWhy"></div>
        <div class="q-actions"><button class="btn primary hidden" id="qNext">${n === pool.length - 1 ? 'See results' : 'Next question'}</button></div>`, 'narrow');
      mbody.querySelectorAll('.q-opt').forEach((btn) => (btn.onclick = () => {
        if (locked) return;
        locked = true;
        const i = Number(btn.dataset.i);
        const ok = i === Q.ans;
        if (ok) score++;
        mbody.querySelectorAll('.q-opt').forEach((b, j) => { b.classList.toggle('right', j === Q.ans); b.classList.toggle('wrong', j === i && !ok); b.disabled = true; });
        $('#qWhy').innerHTML = `<b>${ok ? 'Correct!' : 'Not quite.'}</b> ${esc(Q.why)}`;
        $('#qNext').classList.remove('hidden');
        $('#qNext').onclick = () => { n++; show(); };
      }));
    };
    show();
  }

  // ---------- eclipses ----------
  const fmtDate = (T) => {
    const d = new Date(api.J2000 + T * 864e5);
    return d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }) + ' UTC';
  };
  function openEclipses() {
    const now = api.getT();
    const ph = moonPhase(now);
    openModal(`
      <h2>Eclipses &amp; moon phases</h2>
      <p class="m-sub">The Moon is ${esc(ph.name.toLowerCase())} right now (${(ph.lit * 100).toFixed(0)}% lit). Calculated from the Sun’s and Moon’s positions, so times are accurate to roughly an hour. Pick one to travel there: the clock glides to it and the shadow appears on screen.</p>
      <div id="eclList" class="ecl-list"><div class="m-sub">Searching the next sixteen years…</div></div>`, 'wide');
    setTimeout(() => {
      const list = findEclipses(now - 0.5, 10).filter((e) => e.kind !== 'Penumbral');
      const el = $('#eclList');
      if (!el) return;
      el.innerHTML = list.map((e, i) => `
        <div class="ecl-row">
          <i class="ecl-ico ${e.solar ? 'solar' : 'lunar'}"></i>
          <div><b>${e.kind} ${e.solar ? 'solar' : 'lunar'} eclipse</b><small>${fmtDate(e.T)}${e.mag == null ? '' : ` · magnitude ${Math.max(0, e.mag).toFixed(2)}`}</small></div>
          <button class="btn" data-i="${i}">Go there</button>
        </div>`).join('') || '<div class="m-sub">No eclipses found.</div>';
      el.querySelectorAll('[data-i]').forEach((btn) => (btn.onclick = () => {
        const ev = list[Number(btn.dataset.i)];
        closeModal();
        api.stopTour && api.stopTour();
        api.setPaused(true);
        api.tweenTime(ev.T, 2.4, () => {
          if (ev.solar) api.focusOn(byId.earth, 2.8, true, { dirFn: api.viewDir.solar });
          else api.focusOn(byId.moon, 2.8, true, { dirFn: api.viewDir.lunar });
        });
      }));
    }, 30);
  }
  api.openEclipses = openEclipses;

  // ---------- the Nibiran gate network map ----------
  function openGates() {
    if (!api.realm || api.realm() !== 'nibiru') {
      showToast('The gate network is in the Nibiru system. Take the wormhole first.');
      return;
    }
    const worlds = [['embera', 'Embera'], ['nibiru', 'Nibiru'], ['ossa', 'Ossa'], ['titanos', 'Titanos'], ['cinder', 'Cinder']];
    const V = byId.nibiru.holder.position.constructor;
    const MAXR = 135, SR = 220, C = 260;
    // top-down schematic: radius is square-rooted so the inner worlds are not crowded together
    const xy = (b) => {
      const p = b.holder.getWorldPosition(new V());
      const rr = Math.sqrt(Math.hypot(p.x, p.z) / MAXR) * SR, a = Math.atan2(p.z, p.x);
      return [C + Math.cos(a) * rr, C + Math.sin(a) * rr];
    };
    const ring = (r) => `<circle cx="${C}" cy="${C}" r="${(Math.sqrt(r / MAXR) * SR).toFixed(1)}" class="gm-orbit"/>`;
    const nodes = [
      ...worlds.map(([id, name]) => ({ id: 'gate-' + id, label: name, color: byId[id].def.color, at: xy(byId[id]) })),
      { id: 'ark', label: 'The Ark', color: '#ffd9a0', at: xy(byId.ark), square: true },
      { id: 'returngate', label: 'Home gate', color: '#ffe9a8', at: xy(byId.returngate), home: true },
    ];
    const svg = `
      <svg class="gm-svg" viewBox="0 0 520 520" role="img" aria-label="Map of the gate network">
        <defs><radialGradient id="gmStar"><stop offset="0" stop-color="#fff2d6"/><stop offset="0.5" stop-color="#ff9a5c"/><stop offset="1" stop-color="rgba(255,120,60,0)"/></radialGradient></defs>
        ${[17, 30, 46, 66, 88, 58, 129].map(ring).join('')}
        <circle cx="${C}" cy="${C}" r="26" fill="url(#gmStar)"/>
        ${nodes.map((n) => `
          <g class="gm-node" data-go="${n.id}" tabindex="0" role="button" aria-label="Jump to ${esc(n.label)}">
            <circle cx="${n.at[0].toFixed(1)}" cy="${n.at[1].toFixed(1)}" r="20" fill="transparent"/>
            ${n.square
              ? `<rect x="${(n.at[0] - 8).toFixed(1)}" y="${(n.at[1] - 8).toFixed(1)}" width="16" height="16" rx="3" fill="${n.color}"/>`
              : `<circle cx="${n.at[0].toFixed(1)}" cy="${n.at[1].toFixed(1)}" r="${n.home ? 10 : 9}" fill="${n.home ? 'none' : n.color}" stroke="${n.home ? n.color : 'rgba(255,255,255,0.85)'}" stroke-width="${n.home ? 3 : 1.5}"/>`}
            <text x="${n.at[0].toFixed(1)}" y="${(n.at[1] - 16).toFixed(1)}" text-anchor="middle">${esc(n.label)}</text>
          </g>`).join('')}
      </svg>`;
    openModal(`
      <h2>Gate network</h2>
      <p class="m-sub">The Nibirans tuned a ring gate at every world, so a ship can step into one and out of another in a breath. Pick a gate to fold-jump there. The ring is the Home gate, which leads back to our solar system.</p>
      ${svg}
      <div class="gm-chips">${nodes.map((n) => `<button class="gm-chip" data-go="${n.id}" style="--c:${n.color}"><i></i>${esc(n.label)}</button>`).join('')}</div>`, 'wide');
    const go = (id) => { closeModal(); const t = byId[id]; if (t) api.focusOn(t); };
    mbody.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', () => go(el.dataset.go));
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(el.dataset.go); } });
    });
  }
  api.openGates = openGates;

  // ---------- time machine ----------
  const tl = $('#timeline'), tlRange = $('#tlRange');
  let tlDragging = false;
  const toYear = (T) => 1970 + (api.J2000 + T * 864e5) / (365.2425 * 864e5);
  const fromYear = (y) => ((y - 1970) * 365.2425 * 864e5 - api.J2000) / 864e5;
  const events = [...EVENTS].sort((a, b) => a.t - b.t);
  $('#tlEvents').innerHTML = events.map((e, i) => {
    const y = new Date(api.J2000 + e.t * 864e5).getUTCFullYear();
    return `<button data-e="${i}"><b>${y}</b>${esc(e.title)}</button>`;
  }).join('');
  $('#tlEvents').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-e]');
    if (!b) return;
    const e = events[Number(b.dataset.e)];
    api.stopTour && api.stopTour();
    api.tweenTime(e.t, 2.6, () => { if (byId[e.focus]) api.focusOn(byId[e.focus], 2.4, true); });
  });
  tlRange.addEventListener('input', () => { tlDragging = true; api.setT(fromYear(Number(tlRange.value))); });
  tlRange.addEventListener('change', () => { tlDragging = false; });
  $('#tlClose').onclick = () => tl.classList.add('hidden');
  function toggleTimeline() { tl.classList.toggle('hidden'); }
  api.onDate = (T) => {
    if (tl.classList.contains('hidden') || tlDragging) return;
    tlRange.value = clampYear(toYear(T));
  };
  const clampYear = (y) => Math.min(Math.max(y, Number(tlRange.min)), Number(tlRange.max));

  // ---------- share ----------
  const toast = $('#toast');
  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
  async function shareLink() {
    const url = api.buildShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link copied. It reopens this view, date and speed.');
    } catch {
      prompt('Copy this link:', url);
    }
  }

  // listen / compare buttons in the info panel are wired from main.js through these
  api.listen = (b) => { narrator.stop(); speakBody(b); };
}
