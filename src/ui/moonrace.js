// The buggy race: drive under the arch and a countdown starts, then it is once round the Moon through the glowing rings
// and back under the arch. Only the best time is kept, on this device.
import * as THREE from 'three';

const KEY = 'lab-moon-race';
const START = { x: 17, z: 17 };
const COURSE = [[40, 25], [64, 26], [80, 2], [76, -32], [82, -55], [48, -85], [-4, -78], [-44, -66], [-70, -36], [-76, 4], [-60, 44], [-25, 61], [12, 49]];
const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export function createMoonRace({ moon, root, sfx, say, buzz, canvas }) {
  const clear = (x, z, r) => Math.hypot(x, z) < moon.edge - 8 && !moon.boulders.some(([bx, bz, br]) => br > 0.55 && Math.hypot(x - bx, z - bz) < br + r) && !moon.solids.some(([sx, sz, sr]) => Math.hypot(x - sx, z - sz) < sr + r);
  // every ring goes on open ground, as near as possible to where it was drawn
  const points = COURSE.map(([x, z]) => {
    for (let d = 0; d < 16; d += 1) for (let a = 0; a < 6.28; a += 0.6) { const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (clear(px, pz, 4)) return { x: px, z: pz }; }
    return { x, z };
  });
  points.push({ ...START });
  const face = Math.atan2(points[0].x - START.x, points[0].z - START.z);   // the way the race sets off

  // ----- the arch
  const arch = new THREE.Group(); arch.position.set(START.x, moon.ground(START.x, START.z), START.z); arch.rotation.y = face; moon.scene.add(arch);
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.35, metalness: 0.9 }), glow = new THREE.MeshBasicMaterial({ color: 0xffc46e, toneMapped: false });
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.6, 14), metal); post.position.set(s * 4.4, 2.3, 0); arch.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 12), glow); lamp.position.set(s * 4.4, 4.8, 0); arch.add(lamp);
    moon.solids.push([START.x + s * 4.4 * Math.cos(face), START.z - s * 4.4 * Math.sin(face), 0.32]);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.16, 0.16), metal); bar.position.y = 4.5; arch.add(bar);
  let best = 0;
  try { best = Math.max(0, Number(localStorage.getItem(KEY)) || 0); } catch (err) { /* private mode */ }
  const draw = () => canvas(1024, 256, (g, W, H) => {
    g.fillStyle = '#0b1622'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffc46e'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#10161d' : '#eafaff'; g.fillRect(24 + j * 34, 24 + i * 26, 34, 26); g.fillRect(W - 160 + j * 34, 24 + i * 26, 34, 26); }
    g.textAlign = 'center'; g.fillStyle = '#ffc46e'; g.font = "700 108px 'Space Grotesk', Arial"; g.fillText('BUGGY RACE', W / 2, 138);
    g.fillStyle = '#eafaff'; g.font = "500 48px 'Space Grotesk', Arial"; g.fillText(best ? `best ${time(best)}` : 'drive through to start', W / 2, 212);
  });
  const faces = [0, Math.PI].map((turn) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshBasicMaterial({ map: draw(), toneMapped: false }));
    m.position.set(0, 3.6, turn ? 0.1 : -0.1); m.rotation.y = turn ? 0 : Math.PI; arch.add(m); return m;
  });
  const relabel = () => { for (const m of faces) { m.material.map.dispose(); m.material.map = draw(); } };

  // ----- the rings: the next one is bright with a light over it, the one after is faint
  const light = (opacity) => new THREE.MeshBasicMaterial({ color: 0x6ff2ff, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const rings = [0, 1].map((i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(4.3, i ? 0.09 : 0.16, 12, 72), light(i ? 0.3 : 0.95)));
    if (!i) {
      g.add(new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), light(0.1)));
      g.children[1].material.side = THREE.DoubleSide;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 40, 12, 1, true), light(0.25)); beam.position.y = 24.3; g.add(beam);
    }
    g.visible = false; moon.scene.add(g); return g;
  });
  function lay() {
    rings.forEach((g, i) => {
      const n = next + i, p = points[n];
      g.visible = state !== 'off' && !!p && n < points.length - 1;   // the last one is the arch itself
      if (!g.visible) return;
      const from = n ? points[n - 1] : START;
      g.position.set(p.x, moon.ground(p.x, p.z) + 3.1, p.z); g.rotation.y = Math.atan2(p.x - from.x, p.z - from.z);
    });
  }

  // ----- the clock on the screen
  const make = (cls, html = '') => { const el = document.createElement('div'); el.className = `${cls} hidden`; el.innerHTML = html; root.appendChild(el); return el; };
  const timer = make('walk-timer', '<span></span><small></small><button type="button" aria-label="Stop the race">×</button>');
  const count = make('walk-count');
  count.style.flexDirection = 'column';
  let state = 'off', t = 0, next = 0, armed = true, shown = 0;
  function stop() { state = 'off'; timer.classList.add('hidden'); count.classList.add('hidden'); shown = 0; lay(); }
  timer.querySelector('button').onclick = () => { stop(); say('Race stopped. Drive under the arch to try again.'); };
  timer.addEventListener('pointerdown', (e) => e.stopPropagation());
  function begin(buggy) {
    const s = buggy.state;
    Object.assign(s, { x: START.x, z: START.z, h: face, vx: 0, vz: 0, v: 0, steer: 0, vy: 0, air: false, batt: 1 });
    s.y = moon.ground(s.x, s.z);
    state = 'count'; t = -3; next = 0; armed = false; lay();
    timer.classList.remove('hidden'); count.classList.remove('hidden'); shown = 0;
  }
  function finish() {
    const took = t, record = !best || took < best;
    stop();
    if (record) { best = Math.round(took * 10) / 10; try { localStorage.setItem(KEY, String(best)); } catch (err) { /* private mode */ } relabel(); }
    sfx.play('granted'); buzz([40, 60, 40, 60, 160]);
    say(record ? `Finished in ${time(took)}. Your best time yet!` : `Finished in ${time(took)}. Your best is ${time(best)}.`);
    count.textContent = time(took); count.style.fontSize = 'min(18vw, 96px)'; count.classList.remove('hidden'); shown = 3.5;
  }

  return {
    get active() { return state !== 'off'; },
    get counting() { return state === 'count'; },
    // where to point the arrow: the next ring, or the arch while you are not racing
    target() { return state === 'off' ? { ...START, label: 'Buggy race' } : { ...points[next], label: next === points.length - 1 ? 'Finish' : `Ring ${next + 1}` }; },
    cancel() { if (state !== 'off' || shown) stop(); armed = true; },
    // buggy: the buggy while it is being driven, otherwise null. Returns true when the race has just begun
    update(dt, clock, buggy) {
      if (shown && (shown -= dt) <= 0) { shown = 0; count.classList.add('hidden'); count.style.fontSize = ''; }
      if (!buggy) { if (state !== 'off') stop(); return false; }
      const s = buggy.state;
      if (state === 'off') {
        const d = Math.hypot(s.x - START.x, s.z - START.z);
        if (d > 11) armed = true;
        if (armed && d < 3.6) { count.style.fontSize = ''; begin(buggy); return true; }
        return false;
      }
      t += Math.min(dt, 0.1);
      rings[0].children[0].material.opacity = 0.75 + 0.25 * Math.sin(clock * 5);
      if (state === 'count') {
        const n = Math.ceil(-t);
        if (t < 0) { if (count.textContent !== String(n)) { count.textContent = String(n); sfx.play('tap'); } }
        else { state = 'run'; count.textContent = 'GO'; sfx.play('beep'); }
      } else if (t > 0.9 && !shown) count.classList.add('hidden');
      timer.firstElementChild.textContent = time(Math.max(0, t));
      const label = `ring ${next + 1} / ${points.length}${best ? ` · best ${time(best)}` : ''}`;
      if (timer.children[1].textContent !== label) timer.children[1].textContent = label;
      if (state === 'run' && Math.hypot(s.x - points[next].x, s.z - points[next].z) < 5.2) {
        if (next === points.length - 1) finish();
        else { next++; sfx.play('ding', next === points.length - 1); buzz(20); lay(); }
      }
      return false;
    },
  };
}
