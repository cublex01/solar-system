// The controls for walking in the cities of Nibiru: looking by dragging, moving with keys or on-screen buttons, the time
// of day, flying, the world map for travelling to other countries, and the gallery of ancient pictures.
import { createGround } from '../world/ground.js';
import { chance, noise } from '../world/city/kit.js';
import { GALLERY, GALLERY_NOTE } from '../data/gallery.js';
import { CITIES, HOW_ADVANCED } from '../data/cities.js';
import { GODS, GODS_NOTE } from '../data/gods.js';
import { UFOS } from '../data/ufos.js';
import { holySound } from './audio.js';

const KEYS = { w: 'forward', arrowup: 'forward', s: 'back', arrowdown: 'back', a: 'left', d: 'right', arrowleft: 'turnL', arrowright: 'turnR', ' ': 'up', e: 'up', c: 'down', q: 'down', shift: 'run' };
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html !== undefined) n.innerHTML = html; return n; };

// the little islands scattered round Eridu: [across, down, size]
const ISLES = (() => { const r = chance(12), e = CITIES.find((c) => c.id === 'eridu'); return Array.from({ length: 22 }, () => [e.at[0] + (r() - 0.5) * 0.3, e.at[1] + (r() - 0.5) * 0.4, 3 + r() * 7]); })();
// a simple map of Nibiru: a land round every city, the sea between, and the routes from the capital
function drawMap(canvas) {
  const w = (canvas.width = 480), h = (canvas.height = 270), x = canvas.getContext('2d'), img = x.createImageData(w, h);
  const lands = { anu: [92, [176, 140, 96]], eridu: [26, [60, 150, 130]], uruk: [66, [62, 126, 62]], nippur: [62, [128, 130, 150]], sippar: [70, [196, 140, 72]], ur: [56, [214, 226, 244]], skyport: [40, [128, 144, 160]] };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      let best = -1e9, tone = null;
      const wob = (noise(i * 0.035, j * 0.035) - 0.5) * 52 + (noise(i * 0.11 + 9, j * 0.11) - 0.5) * 20;
      for (const c of CITIES) {
        const [rad, col] = lands[c.id], k = rad - Math.hypot(i - c.at[0] * w, (j - c.at[1] * h) * 1.2) + wob;
        if (k > best) { best = k; tone = col; }
      }
      for (const [a, b, rad] of ISLES) { const k = rad - Math.hypot(i - a * w, j - b * h) + wob * 0.12; if (k > 0 && k > best) { best = k; tone = lands.eridu[1]; } }
      const grain = 0.86 + 0.28 * noise(i * 0.19, j * 0.19);
      const px = best > 0 ? tone.map((v) => v * grain * (best < 2.5 ? 1.18 : 1)) : [14, 30 + (j / h) * 14, 68 + (best > -9 ? 36 : 0)].map((v) => v * (0.92 + 0.16 * noise(i * 0.06, j * 0.06 + 4)));
      img.data.set([px[0], px[1], px[2], 255], (j * w + i) * 4);
    }
  }
  x.putImageData(img, 0, 0);
  const home = CITIES[0];
  x.setLineDash([5, 5]); x.strokeStyle = 'rgba(255,230,180,0.75)'; x.lineWidth = 1.4;
  for (const c of CITIES.slice(1)) {
    x.beginPath(); x.moveTo(home.at[0] * w, home.at[1] * h);
    x.quadraticCurveTo(((home.at[0] + c.at[0]) / 2) * w, ((home.at[1] + c.at[1]) / 2) * h - 22, c.at[0] * w, c.at[1] * h); x.stroke();
  }
}

// onLeave(seeWholePlanet) is called when the visitor goes back into space
export function createVisit({ renderer, onLeave }) {
  let world = null, active = false, index = 0, moving = false, holy = false;
  const hymn = holySound();
  // stepping into the holy garden: a wash of white-gold light and its name
  function enterHoly() {
    const glow = el('div', 'v-holy'), name = el('div', 'v-holy-name', '<b>Dilmun, the holy garden</b><span>In the Sumerian story of Enki and Ninhursag, Dilmun is a pure, bright land where no one grows old.</span>');
    document.body.append(glow, name);
    setTimeout(() => { glow.remove(); }, 3400);
    setTimeout(() => { name.remove(); }, 7600);
  }
  const keys = {};

  const root = el('div', 'visit hidden');
  root.innerHTML = `
    <div class="v-look" aria-label="Drag to look around"></div>
    <div class="v-head"><b></b><span></span></div>
    <div class="v-pad" aria-label="Move">
      <button data-hold="forward" aria-label="Walk forward">▲</button>
      <button data-hold="left" aria-label="Step left">◀</button><button data-hold="back" aria-label="Walk back">▼</button><button data-hold="right" aria-label="Step right">▶</button>
      <button data-hold="up" class="v-fly" aria-label="Fly higher">Higher</button><button data-hold="down" class="v-fly" aria-label="Fly lower">Lower</button>
    </div>
    <div class="v-bar">
      <small class="v-help">Drag to look · W A S D to walk · Shift to run · tap a great god to meet them · M for the world map</small>
      <div class="v-row">
        <span class="v-times" role="group" aria-label="Time of day"><button data-time="day" class="on">Day</button><button data-time="sunset">Sunset</button><button data-time="night">Night</button></span>
        <button data-v="map" class="v-go">World map</button>
        <button data-v="fly" aria-pressed="false">Fly</button>
        <button data-v="pictures">Ancient pictures</button>
        <button data-v="planet">See the whole planet</button>
        <button data-v="leave" class="v-leave">Leave</button>
      </div>
    </div>
    <aside class="v-god hidden" role="dialog" aria-label="A god of Mesopotamia">
      <button class="v-x" data-v="closegod" aria-label="Close">×</button>
      <small></small><h3></h3>
      <p class="v-art"></p><p class="v-here"></p><p class="v-modern"></p>
    </aside>
    <div class="v-gallery v-atlas hidden" role="dialog" aria-label="World map">
      <div class="v-sheet">
        <button class="v-x" data-v="closemap" aria-label="Close">×</button>
        <h2>Countries of Nibiru</h2>
        <p class="v-note">Choose a city to travel there. The countries and cities are imaginary.</p>
        <div class="v-map"><canvas aria-hidden="true"></canvas></div>
        <div class="v-cities"></div>
        <details class="v-how"><summary>How advanced are the Nibirans?</summary></details>
      </div>
    </div>
    <div class="v-gallery v-pictures hidden" role="dialog" aria-label="Ancient pictures">
      <div class="v-sheet">
        <button class="v-x" data-v="close" aria-label="Close">×</button>
        <h2>Ancient pictures</h2>
        <p class="v-note"></p>
        <div class="v-view hidden">
          <div class="v-frame"></div>
          <div class="v-text"><small></small><h3></h3><p></p><em></em><a target="_blank" rel="noopener noreferrer">Open the picture’s page</a>
            <div><button data-step="-1">‹ Previous</button><button data-step="1">Next ›</button><button data-v="all">All pictures</button></div></div>
        </div>
        <div class="v-grid"></div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (q) => root.querySelector(q);
  const gallery = $('.v-pictures'), atlas = $('.v-atlas'), grid = $('.v-grid'), view = $('.v-view');
  gallery.querySelector('.v-note').textContent = GALLERY_NOTE;
  const card = $('.v-god');
  const STORY_NOTE = 'These figures are models of stories told on Earth, shown here in an imaginary world. No alien body has ever been shown.';
  const UFO_NOTE = 'These craft are shaped from what witnesses, pilots and cameras reported on Earth, and flown here over an imaginary world. None has been shown to be an alien craft.';
  // a craft from Earth's unexplained skies: what was reported, and what is known
  function showUfo(id) {
    const u = UFOS[id];
    card.querySelector('small').textContent = `${u.claim ? 'A story from Earth' : 'Reported on Earth'} · ${u.when} · ${u.where}`;
    card.querySelector('h3').textContent = u.name;
    card.querySelector('.v-art').textContent = `${u.claim ? 'What was claimed' : 'What was seen'}: ${u.seen}`;
    card.querySelector('.v-here').textContent = `What is known: ${u.known}`;
    card.querySelector('.v-modern').textContent = u.claim ? STORY_NOTE : UFO_NOTE;
    card.setAttribute('aria-label', u.claim ? 'A story from Earth' : 'A craft reported on Earth');
    card.classList.remove('hidden');
    card.scrollTop = 0;
  }
  function showGod(id) {
    const g = GODS[id];
    card.querySelector('small').textContent = g.title;
    card.querySelector('h3').textContent = g.name;
    card.querySelector('.v-art').textContent = `In ancient art: ${g.art}`;
    card.querySelector('.v-here').textContent = `Here: ${g.here}`;
    card.querySelector('.v-modern').textContent = GODS_NOTE;
    card.setAttribute('aria-label', 'A god of Mesopotamia');
    card.classList.remove('hidden');
    card.scrollTop = 0;
  }
  for (const text of HOW_ADVANCED) $('.v-how').appendChild(el('p', '', text));
  for (const c of CITIES) {
    const pin = el('button', 'v-pin', `<i></i><span>${c.name}</span>`);
    pin.style.left = `${c.at[0] * 100}%`; pin.style.top = `${c.at[1] * 100}%`;
    const card = el('button', 'v-city', `<small>${c.country}</small><b>${c.name}</b><em>${c.kind}</em><span>${c.text}</span><span class="v-todo">${c.todo}</span><span class="v-real"><strong>In history:</strong> ${c.real}</span><u></u>`);
    for (const b of [pin, card]) { b.dataset.city = c.id; b.style.setProperty('--pin', c.color); }
    $('.v-map').appendChild(pin);
    $('.v-cities').appendChild(card);
  }
  let mapDrawn = false;
  function showMap() {
    if (!mapDrawn) { drawMap($('.v-map canvas')); mapDrawn = true; }
    for (const b of atlas.querySelectorAll('[data-city]')) {
      const here = b.dataset.city === world.placeId;
      b.classList.toggle('here', here);
      if (b.classList.contains('v-city')) b.querySelector('u').textContent = here ? 'You are here' : 'Travel there ›';
    }
    gallery.classList.add('hidden'); card.classList.add('hidden'); atlas.classList.remove('hidden');
  }
  const heading = (id) => { const c = CITIES.find((q) => q.id === id); $('.v-head b').textContent = c.name; $('.v-head span').textContent = `${c.country} · planet Nibiru`; };
  const landed = () => { root.classList.remove('flying'); const b = $('[data-v="fly"]'); b.textContent = 'Fly'; b.setAttribute('aria-pressed', 'false'); };
  // a short black fade covers the journey, and the building of a city seen for the first time
  function travelTo(id) {
    atlas.classList.add('hidden');
    if (moving || id === world.placeId) return;
    card.classList.add('hidden');
    moving = true; release();
    const veil = el('div', 'v-veil gone', `Travelling to ${CITIES.find((q) => q.id === id).name}…`);
    document.body.appendChild(veil);
    requestAnimationFrame(() => veil.classList.remove('gone'));
    setTimeout(() => {
      if (active) { world.go(id); heading(id); landed(); }
      requestAnimationFrame(() => requestAnimationFrame(() => { veil.classList.add('gone'); moving = false; setTimeout(() => veil.remove(), 900); }));
    }, 900);
  }

  function frameFor(item) {
    const box = el('span', 'v-pic');
    const img = new Image();
    img.alt = item.title;
    img.onload = () => { box.textContent = ''; box.appendChild(img); };
    box.textContent = 'Picture not added yet';
    img.src = `textures/gallery/${item.id}.jpg`;
    return box;
  }
  GALLERY.forEach((item, i) => {
    const b = el('button', 'v-card');
    b.dataset.open = i;
    b.append(frameFor(item), el('b', '', item.title), el('small', '', item.when));
    grid.appendChild(b);
  });
  function showPicture(i) {
    index = (i + GALLERY.length) % GALLERY.length;
    const item = GALLERY[index];
    $('.v-frame').replaceChildren(frameFor(item));
    view.querySelector('small').textContent = item.when;
    view.querySelector('h3').textContent = item.title;
    view.querySelector('p').textContent = item.text;
    view.querySelector('em').textContent = `Picture: ${item.credit} · ${item.licence} · Wikimedia Commons`;
    view.querySelector('a').href = item.source;
    view.classList.remove('hidden'); grid.classList.add('hidden'); gallery.classList.remove('hidden');
  }
  const showAll = () => { view.classList.add('hidden'); grid.classList.remove('hidden'); gallery.classList.remove('hidden'); };
  const release = () => Object.keys(keys).forEach((k) => { keys[k] = false; });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) { if (e.target === gallery || e.target === atlas) e.target.classList.add('hidden'); return; }
    if (b.dataset.time) { world.setTime(b.dataset.time); root.querySelectorAll('[data-time]').forEach((x) => x.classList.toggle('on', x === b)); }
    else if (b.dataset.city) travelTo(b.dataset.city);
    else if (b.dataset.open !== undefined) showPicture(Number(b.dataset.open));
    else if (b.dataset.v === 'map') { release(); showMap(); }
    else if (b.dataset.v === 'closemap') atlas.classList.add('hidden');
    else if (b.dataset.v === 'closegod') card.classList.add('hidden');
    else if (b.dataset.step) showPicture(index + Number(b.dataset.step));
    else if (b.dataset.v === 'all') showAll();
    else if (b.dataset.v === 'pictures') { release(); showAll(); }
    else if (b.dataset.v === 'close') gallery.classList.add('hidden');
    else if (b.dataset.v === 'fly') { world.fly(!world.flying); root.classList.toggle('flying', world.flying); b.setAttribute('aria-pressed', String(world.flying)); b.textContent = world.flying ? 'Land' : 'Fly'; }
    else if (b.dataset.v === 'leave') leave(false);
    else if (b.dataset.v === 'planet') leave(true);
    if (b.dataset.v || b.dataset.time) b.blur(); // so the space bar flies instead of pressing the button again
  });
  for (const b of root.querySelectorAll('[data-hold]')) {
    const set = (on) => (e) => { e.preventDefault(); keys[b.dataset.hold] = on; };
    b.addEventListener('pointerdown', set(true));
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(type, set(false));
  }
  // drag to look; a short tap on a stone tablet opens its picture
  const look = $('.v-look');
  let drag = null;
  look.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; look.setPointerCapture(e.pointerId); });
  look.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 0.0042 * (world.camera.fov / 70);
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX; drag.y = e.clientY;
    world.me.yaw += dx * k;
    world.me.pitch = Math.max(-1.2, Math.min(1.45, world.me.pitch + dy * k));
  });
  look.addEventListener('pointerup', (e) => {
    if (drag && drag.moved < 8) { // a short tap
      const tapped = world.pick(e.clientX, e.clientY);
      if (tapped?.god) { release(); showGod(tapped.god); }
      else if (tapped?.ufo) { release(); showUfo(tapped.ufo); }
      else if (tapped?.item !== undefined) { release(); showPicture(tapped.item); }
      else card.classList.add('hidden');
    }
    drag = null;
  });
  look.addEventListener('pointercancel', () => { drag = null; });
  look.addEventListener('wheel', (e) => { e.preventDefault(); world.camera.fov = Math.max(28, Math.min(88, world.camera.fov + e.deltaY * 0.03)); world.camera.updateProjectionMatrix(); }, { passive: false });

  addEventListener('keydown', (e) => {
    if (!active) return;
    const k = e.key.toLowerCase();
    const open = [gallery, atlas].find((q) => !q.classList.contains('hidden'));
    if (k === 'escape') { if (open) open.classList.add('hidden'); else if (!card.classList.contains('hidden')) card.classList.add('hidden'); else leave(false); return; }
    if (k === 'm' && open !== gallery) { if (open) atlas.classList.add('hidden'); else { release(); showMap(); } return; }
    if (open === atlas) return;
    if (!gallery.classList.contains('hidden')) { if (k === 'arrowleft') showPicture(index - 1); if (k === 'arrowright') showPicture(index + 1); return; }
    if (KEYS[k] && !(k === ' ' && e.target.closest && e.target.closest('button'))) { keys[KEYS[k]] = true; e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (KEYS[k]) keys[KEYS[k]] = false; });
  addEventListener('blur', release);

  function leave(wholePlanet) {
    active = false; release(); holy = false; hymn.stop();
    root.classList.add('hidden'); gallery.classList.add('hidden'); atlas.classList.add('hidden'); card.classList.add('hidden');
    document.body.classList.remove('visiting');
    onLeave(wholePlanet);
  }

  return {
    get active() { return active; },
    get world() { return world; },
    enter() {
      world ||= createGround(renderer); // built the first time you visit
      world.go('anu', 'day');
      heading('anu'); landed(); card.classList.add('hidden');
      root.querySelectorAll('[data-time]').forEach((x) => x.classList.toggle('on', x.dataset.time === 'day'));
      root.classList.remove('hidden');
      document.body.classList.add('visiting');
      active = true; holy = false;
      hymn.prime(); // entered with a click, so sound may start
      return world;
    },
    update(dt, t) {
      if (world.camera.aspect !== innerWidth / innerHeight) { world.camera.aspect = innerWidth / innerHeight; world.camera.updateProjectionMatrix(); }
      world.update(dt, t, keys);
      const h = world.holy;
      hymn.set(Math.round(h * 50) / 50);
      if (!holy && h > 0.5) { holy = true; enterHoly(); } else if (holy && h < 0.15) holy = false;
    },
  };
}
