// Police chase: somebody has stolen the crystal and is running for it. Stay on their tail with the siren on until they
// give up, before they get away. The time it took goes on its own leaderboard, next to the race's.
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';
import { ICON } from './icons.js';
import { count as tally } from './stats.js';
import { startRace, postTime, fetchBoard, fillBoard } from './board.js';
import { clockText } from './race.js';

const KEY = 'lab-chase-best', LIMIT = 90, CLOSE = 17, HOLD = 6, TOP = 27;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function createChase(root, { scene, car, clear, sfx, say, buzz }) {
  let state = 'off', t = 0, caught = 0, took = 0, best = 0, ticket = null, stuck = 0, told = false;
  try { best = Math.max(0, Number(localStorage.getItem(KEY)) || 0); } catch (err) { /* private mode */ }
  const it = { x: 0, z: 0, h: 0, v: 0, turn: 0, spin: 0 };
  const group = new THREE.Group(), wheels = []; group.visible = false; scene.add(group);
  let asked = false;
  function load() {   // the same car, painted for a thief: only fetched the first time somebody starts a chase
    if (asked) return; asked = true;
    loadModel('models/police-car.glb', (gltf) => {
      for (const o of [...gltf.scene.children]) {
        o.traverse((n) => {
          if (!n.isMesh) return;
          const m = n.material = n.material.clone();
          if (m.name === 'Hologram' || m.name === 'Decals') { n.visible = false; return; }
          m.transparent = false; m.alphaTest = 0.2; m.depthWrite = true;
          if (m.name === 'PoliceExterior') m.color.set(0xb0382c);
          if (m.name === 'lamp_left' || m.name === 'lamp_right') m.emissiveIntensity = 0;
          if (m.name === 'lamp_tail') { m.emissive.set(0xff1810); m.emissiveIntensity = 4; }
        });
        if (o.name.startsWith('wheel_')) { o.rotation.order = 'YXZ'; wheels.push(o); }
        group.add(o);
      }
    }, undefined, (err) => console.warn('The getaway car could not be loaded.', err));
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshStandardMaterial({ color: 0xe58cff, emissive: 0xc040ff, emissiveIntensity: 2.2, roughness: 0.25 }));
  gem.scale.y = 1.5;
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.5, 34, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xd46bff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beacon.position.y = 19.5; group.add(gem, beacon);

  const make = (cls, html = '') => { const el = document.createElement('div'); el.className = `${cls} hidden`; el.innerHTML = html; root.appendChild(el); return el; };
  const hud = make('walk-chase', '<b></b><span></span><i><u></u></i><button type="button" aria-label="Stop the chase">×</button>');
  const count = make('walk-count'), end = make('walk-end');
  const [clockEl, noteEl, barEl] = hud.children, fill = barEl.firstElementChild;
  const off = () => { state = 'off'; group.visible = false; hud.classList.add('hidden'); count.classList.add('hidden'); root.classList.remove('chasing'); };
  hud.querySelector('button').onclick = off;
  const panel = (html) => { end.innerHTML = `<div>${html}</div>`; end.classList.remove('hidden'); end.scrollTop = 0; if (document.exitPointerLock) document.exitPointerLock(); };
  const shut = () => end.classList.add('hidden');

  const fits = (x, z, h) => [[1.05, 2.7], [-1.05, 2.7], [1.05, -2.5], [-1.05, -2.5], [0, 0]].every(([lx, lz]) => clear(x + lx * Math.cos(h) + lz * Math.sin(h), z - lx * Math.sin(h) + lz * Math.cos(h)));
  const room = (x, z, h) => { for (let d = 3; d <= 42; d += 3) { if (!fits(x + Math.sin(h) * d, z + Math.cos(h) * d, h)) return d - 3; } return 42; };

  function begin() {
    const me = car.state;
    if (me.mode !== 'driving') return;
    load(); shut();
    // they start a little way off, wherever there is room for a car
    let found = false;
    for (const d of [38, 30, 48, 24, 60]) {
      for (let i = 0; i < 16 && !found; i++) {
        const a = me.h + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.4, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d;
        if (fits(x, z, a) && room(x, z, a) > 9) { Object.assign(it, { x, z, h: a, v: 0, turn: 0 }); found = true; }
      }
      if (found) break;
    }
    if (!found) { say('There is no room for a chase here. Drive out into the open desert.'); return; }
    tally('chase_start', true); ticket = startRace('chase');
    state = 'count'; t = -3; caught = 0; stuck = 0; told = false; group.visible = true;
    hud.classList.remove('hidden'); root.classList.add('chasing');
    place(0); draw();
  }
  function place(dt) {
    group.position.set(it.x, 0, it.z); group.rotation.y = it.h;
    it.spin += (it.v / 0.38) * dt;
    for (const w of wheels) { w.rotation.x = it.spin; w.rotation.y = w.name[6] === 'F' ? it.turn * 0.45 : 0; }
    gem.position.set(0, 2.45 + 0.15 * Math.sin(t * 3), -0.2); gem.rotation.y = t * 1.8;
  }
  function flee(dt) {
    const me = car.state, dx = it.x - me.x, dz = it.z - me.z, gap = Math.hypot(dx, dz), away = Math.atan2(dx, dz);
    // of the ways it could turn, take the one with the most open sand, leaning away from you
    let pick = it.h, score = -1e9, ahead = 0;
    for (let k = -5; k <= 5; k++) {
      const h = it.h + k * 0.28, r = room(it.x, it.z, h), s = r + 11 * Math.cos(h - away) - Math.abs(k) * 1.2 + 3 * Math.sin(t * 0.7 + k);
      if (s > score) { score = s; pick = h; ahead = r; }
    }
    const want = Math.atan2(Math.sin(pick - it.h), Math.cos(pick - it.h));
    it.turn += (clamp(want * 2, -1, 1) - it.turn) * Math.min(1, dt * 6);
    // fast when you are on them, easier when you have dropped back, and slower as they tire
    const pace = TOP * (gap > 70 ? 0.55 : gap > 35 ? 0.78 : 1) * (1 - 0.35 * (caught / HOLD)) * clamp(ahead / 16, 0.3, 1);
    it.v += (pace - it.v) * Math.min(1, dt * 1.6);
    const h = it.h + it.turn * Math.min(2.1, 0.35 + it.v * 0.11) * dt, x = it.x + Math.sin(h) * it.v * dt, z = it.z + Math.cos(h) * it.v * dt;
    if (fits(x, z, h)) { it.x = x; it.z = z; it.h = h; stuck = Math.max(0, stuck - dt); }
    else {
      it.v *= 0.4; stuck += dt; it.h += (want >= 0 ? 1 : -1) * 2.4 * dt;
      if (stuck > 1.2) for (let i = 0; i < 16; i++) { const a = it.h + i * 0.4; if (room(it.x, it.z, a) > 8) { it.h = a; stuck = 0; break; } }
    }
    return gap;
  }
  function draw(gap = 0) {
    clockEl.textContent = state === 'count' ? clockText(LIMIT) : clockText(Math.max(0, LIMIT - t));
    noteEl.textContent = state === 'count' ? 'They have the crystal!' : !car.state.siren ? 'Turn your siren on' : gap < CLOSE ? 'Stay on them!' : `Get closer · ${Math.round(gap)} m`;
    fill.style.width = `${(caught / HOLD) * 100}%`;
  }
  function finish(won) {
    took = Math.max(1, Math.round(t));
    state = 'off'; hud.classList.add('hidden'); root.classList.remove('chasing');
    it.v = 0; setTimeout(() => { if (state === 'off') group.visible = false; }, 4000);
    if (!won) {
      sfx.play('tap');
      return panel(`<b>They got away with the crystal</b><p>Stay close behind them with your siren on until the bar is full.</p>
        <button type="button" class="main" data-again>Try again</button><button type="button" data-x>Keep driving</button>`);
    }
    const record = !best || took < best;
    if (record) { best = took; try { localStorage.setItem(KEY, String(best)); } catch (err) { /* private mode */ } }
    sfx.play('granted'); buzz([40, 60, 40, 60, 160]); tally('chase_finish', true);
    panel(`<b>Got them! You took the crystal back in</b><strong>${clockText(took)}</strong><p>${record ? 'Your best time yet!' : `Your best is ${clockText(best)}.`}</p>
      <button type="button" class="main" data-post>Put me on the leaderboard</button>
      <button type="button" data-board>${ICON.trophy} Leaderboard</button>
      <button type="button" data-again>Chase again</button><button type="button" data-x>Keep driving</button>`);
  }
  function board(rows, note = '') {
    panel(`<b>${ICON.trophy} Fastest arrests</b><div class="wb"></div><p class="wb-note"></p><button type="button" class="main" data-again>Chase now</button><button type="button" data-x>Close</button>`);
    end.querySelector('.wb-note').textContent = note;
    const box = end.querySelector('.wb');
    if (rows) return fillBoard(box, rows);
    box.textContent = 'Loading…';
    fetchBoard('chase').then((got) => fillBoard(box, got), () => { box.textContent = 'The leaderboard can’t be reached right now. Try again in a moment.'; });
  }
  function enter() {
    let name = '';
    try { name = localStorage.getItem('lab-name') || ''; } catch (err) { /* no name yet */ }
    const mine = { took, ticket };
    panel(`<b>Put your arrest on the leaderboard</b><strong>${clockText(took)}</strong>
      <input type="text" maxlength="20" placeholder="Your name" aria-label="Your name"><p class="wb-note">Everyone who plays can see this name, so a nickname is best.</p>
      <button type="button" class="main" data-ok>Add my time</button><button type="button" data-x>Not now</button>`);
    const input = end.querySelector('input'), note = end.querySelector('.wb-note'), ok = end.querySelector('[data-ok]');
    input.value = name;
    for (const type of ['keydown', 'keyup']) input.addEventListener(type, (e) => e.stopPropagation());
    ok.onclick = async () => {
      if (input.value.trim().length < 2) { note.textContent = 'Type your name first.'; return; }
      ok.disabled = true; note.textContent = 'Sending…';
      try {
        const got = await postTime(await mine.ticket, mine.took, input.value, 'chase');
        try { localStorage.setItem('lab-name', input.value.trim()); } catch (err) { /* private mode */ }
        board(got.board, got.today ? `You’re number ${got.today} today${got.all ? ` and number ${got.all} of all time` : ''}.` : 'Your time is in. Get a bit faster to make the list.');
      } catch (err) { ok.disabled = false; note.textContent = err.message; }
    };
  }
  end.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) shut();
    else if ('again' in b.dataset) begin();
    else if ('post' in b.dataset) enter();
    else if ('board' in b.dataset) board();
  });

  return {
    begin, state: it,
    get active() { return state !== 'off'; },
    get counting() { return state === 'count'; },
    get progress() { return { state, t, caught }; },
    blocks(x, z) {
      if (state === 'off') return false;
      const dx = x - it.x, dz = z - it.z, lx = dx * Math.cos(it.h) - dz * Math.sin(it.h), lz = dx * Math.sin(it.h) + dz * Math.cos(it.h);
      return Math.abs(lx) < 1.15 && lz > -2.7 && lz < 2.85;
    },
    cancel() { off(); shut(); },
    update(dt) {
      if (state === 'off') return;
      if (car.state.mode !== 'driving') { off(); say('Chase called off.'); return; }
      dt = Math.min(dt, 0.05); t += dt;
      if (state === 'count') {
        count.classList.remove('hidden'); count.textContent = t < 0 ? String(Math.ceil(-t)) : 'GO';
        place(dt); draw();
        if (t >= 0) { state = 'run'; t = 0; }
        return;
      }
      if (t > 0.9) count.classList.add('hidden');
      const gap = flee(dt);
      if (gap < CLOSE && car.state.siren) caught = Math.min(HOLD, caught + dt);
      else caught = Math.max(0, caught - dt * 0.4);
      if (!told && t > 6 && !car.state.siren) { told = true; say('They will only pull over for a siren.'); }
      place(dt); draw(gap);
      if (caught >= HOLD) finish(true); else if (t >= LIMIT) finish(false);
    },
  };
}
