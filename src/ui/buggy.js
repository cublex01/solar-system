// The Moon buggy, built after the Apollo Lunar Roving Vehicle: walk up, press F, climb on and drive. In a sixth of the
// Earth's gravity it leaves the ground off every crater rim, slides in the turns and throws dust that falls back slowly.
// Its own coordinates: +z is the nose, +x its left (the driver's) side, y 0 the ground under its wheels.
import * as THREE from 'three';

const G = 1.62, TOP = 10.5, TURBO = 19, BACK = -3.5, BASE = 2.3, LAUNCH = 2.5, JETS = 3.6;
const HOME = { x: -4.2, z: 2.2, h: 2.75 };
const WHEEL = { x: 0.93, z: 1.15, r: 0.4 };
const SEAT = { x: 0.36, y: 0.33, z: -0.12, top: 0.78 }, SIDE = 1.75;
const HIP = { up: 0.1, z: -0.2 }, FOOT = { y: 0.56, z: 0.32 }, HANDLE = { y: 1.03, z: 0.1 };   // where a sitting driver's hips, ankles and hand go
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t, a, b) => { const q = clamp((t - a) / (b - a)); return q * q * (3 - 2 * q); };
const std = (color, roughness, metalness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });

function build() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const alu = std(0xc9ced4, 0.35, 0.9), dark = std(0x2b2e33, 0.7, 0.4), gold = std(0xd9a93e, 0.28, 0.95),
    tan = std(0xc7ab7c, 0.75, 0.1, { side: THREE.DoubleSide }), web = std(0x8c8f7e, 0.95, 0), white = std(0xeef0f2, 0.45, 0.2);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, to = body) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); to.add(m); return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 10);
  // the frame: two long rails, cross members and a floor
  for (const s of [-1, 1]) add(box(0.07, 0.1, 3.05), alu, s * 0.62, 0.42, 0);
  for (const z of [-1.45, -0.55, 0.35, 1.45]) add(box(1.3, 0.07, 0.07), alu, 0, 0.42, z);
  add(box(1.2, 0.03, 2.1), std(0x9aa0a7, 0.6, 0.7), 0, 0.46, -0.05);
  // two seats: tube frames with webbing
  for (const s of [-1, 1]) {
    const x = s * SEAT.x;
    add(box(0.5, 0.04, 0.46), web, x, SEAT.top - 0.02, -0.12);
    add(box(0.5, 0.3, 0.035), web, x, 0.95, -0.385, -0.16);   // a low back, so an air pack clears it
    for (const e of [-1, 1]) {
      add(rod(0.016, 0.31), alu, x + e * 0.25, 0.615, 0.08); add(rod(0.016, 0.31), alu, x + e * 0.25, 0.615, -0.32);
      add(rod(0.016, 0.36), alu, x + e * 0.25, 0.94, -0.385, -0.16);
    }
    add(box(0.34, 0.03, 0.26), dark, x, 0.49, 0.4, -0.2);   // footrest
  }
  // the console and its T handle, between the seats
  add(box(0.16, 0.54, 0.14), alu, 0, 0.73, 0.5);
  add(box(0.3, 0.26, 0.08), dark, 0, 1.1, 0.56, -0.5);
  const screen = document.createElement('canvas'); screen.width = 256; screen.height = 196;
  const dash = new THREE.CanvasTexture(screen); dash.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.PlaneGeometry(0.27, 0.21), new THREE.MeshBasicMaterial({ map: dash, toneMapped: false }), 0, 1.1, 0.513, 0.5, Math.PI, 0).rotation.order = 'YXZ';
  add(box(0.12, 0.43, 0.16), alu, 0, 0.68, HANDLE.z);
  add(rod(0.015, 0.14), dark, 0, HANDLE.y - 0.07, HANDLE.z); add(rod(0.017, 0.15), dark, 0, HANDLE.y, HANDLE.z, 0, 0, Math.PI / 2);
  // batteries in gold foil up front, the dish on its mast, a whip aerial and the TV camera
  add(box(0.9, 0.3, 0.55), gold, 0, 0.62, 1.18);
  add(box(0.94, 0.02, 0.59), white, 0, 0.78, 1.18);
  add(rod(0.022, 1.35), alu, 0.42, 1.45, 1.4);
  const dish = new THREE.Group(); dish.position.set(0.42, 2.15, 1.4); dish.rotation.set(-0.7, 0.3, 0); body.add(dish);
  add(new THREE.SphereGeometry(0.62, 36, 12, 0, Math.PI * 2, 0, 0.75), std(0xe4c46a, 0.35, 0.85, { side: THREE.DoubleSide, transparent: true, opacity: 0.72 }), 0, 0.62, 0, Math.PI, 0, 0, dish);
  add(rod(0.012, 0.42), dark, 0, 0.21, 0, 0, 0, 0, dish);
  add(rod(0.009, 1.0), alu, -0.45, 1.28, 1.38);
  add(rod(0.02, 0.4), alu, -0.5, 0.98, 1.02);
  add(box(0.16, 0.16, 0.3), white, -0.5, 1.24, 1.02);
  add(rod(0.055, 0.12), dark, -0.5, 1.24, 1.22, Math.PI / 2);
  // the pallet behind: tool boxes and a sample bag
  add(box(1.15, 0.05, 0.6), alu, 0, 0.5, -1.3);
  add(box(0.42, 0.34, 0.42), white, -0.3, 0.7, -1.3); add(box(0.38, 0.26, 0.42), gold, 0.28, 0.66, -1.3);
  add(rod(0.015, 0.75), alu, 0.55, 0.88, -1.52); add(rod(0.015, 0.75), alu, -0.55, 0.88, -1.52); add(rod(0.015, 1.1), alu, 0, 1.25, -1.52, 0, 0, Math.PI / 2);
  // wheels: woven-wire tyres with chevron treads, spokes, and a tan fender over each
  const mesh = document.createElement('canvas'); mesh.width = mesh.height = 128;
  const g = mesh.getContext('2d'); g.strokeStyle = '#e6e9ee'; g.lineWidth = 7;
  for (let i = -128; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); }
  const weave = new THREE.CanvasTexture(mesh); weave.colorSpace = THREE.SRGBColorSpace; weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(18, 3);
  const tyre = std(0xaab0b8, 0.45, 0.85, { map: weave, alphaTest: 0.4, side: THREE.DoubleSide });
  const wheels = [];
  for (const sz of [1, -1]) for (const sx of [1, -1]) {
    const steer = new THREE.Group(); steer.position.set(sx * WHEEL.x, WHEEL.r, sz * WHEEL.z); group.add(steer);
    const spin = new THREE.Group(); steer.add(spin);
    add(new THREE.TorusGeometry(0.31, 0.095, 14, 40), tyre, 0, 0, 0, 0, Math.PI / 2, 0, spin);
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2;
      add(box(0.19, 0.025, 0.045), dark, 0, Math.cos(a) * 0.4, Math.sin(a) * 0.4, a, 0, 0, spin);
    }
    add(rod(0.11, 0.17), alu, 0, 0, 0, 0, 0, Math.PI / 2, spin);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(box(0.035, 0.24, 0.025), alu, sx * 0.04, Math.cos(a) * 0.2, Math.sin(a) * 0.2, a, 0, 0, spin); }
    add(new THREE.CylinderGeometry(0.47, 0.47, 0.27, 28, 1, true, 0, Math.PI), tan, 0, 0, 0, 0, 0, Math.PI / 2, steer);
    add(rod(0.025, 0.34), dark, -sx * 0.2, 0.02, 0, 0, 0, Math.PI / 2, steer);
    wheels.push({ steer, spin, front: sz > 0, x: sx * WHEEL.x, z: sz * WHEEL.z });
  }
  // what the newer one has that Apollo's did not: a solar roof for the batteries, headlights, light strips and jets
  const cells = document.createElement('canvas'); cells.width = 256; cells.height = 128;
  const cg = cells.getContext('2d'); cg.fillStyle = '#c9ced4'; cg.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) { const s = cg.createLinearGradient(x * 32, y * 32, x * 32 + 32, y * 32 + 32); s.addColorStop(0, '#1d3f8f'); s.addColorStop(1, '#0a1740'); cg.fillStyle = s; cg.fillRect(x * 32 + 2, y * 32 + 2, 28, 28); }
  const pv = new THREE.CanvasTexture(cells); pv.colorSpace = THREE.SRGBColorSpace;
  add(box(1.5, 0.035, 0.75), [alu, alu, std(0xffffff, 0.25, 0.6, { map: pv }), alu, alu, alu], 0, 1.33, -1.42, 0.3);
  const strip = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false });
  for (const s of [-1, 1]) add(box(0.015, 0.025, 2.0), strip, s * 0.663, 0.43, -0.05);
  const lens = new THREE.MeshBasicMaterial({ color: 0x5b6470, toneMapped: false });
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.075, 0.09, 0.11, 20), dark, s * 0.33, 0.65, 1.5, Math.PI / 2); add(new THREE.CircleGeometry(0.066, 24), lens, s * 0.33, 0.65, 1.557); }
  const beam = new THREE.SpotLight(0xdff3ff, 0, 38, 0.55, 0.6, 1.1);
  beam.position.set(0, 0.7, 1.6); beam.target.position.set(0, 0, 10); body.add(beam, beam.target);
  const fire = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const jets = { rear: new THREE.Group(), down: new THREE.Group() };
  const flame = (to, x, y, z, rx, long) => {
    const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.x = rx;
    for (const [r, l, c] of [[0.1, long, 0x3f8cff], [0.055, long * 0.65, 0xbfe9ff]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 16, 1, true), fire(c)); m.position.y = l / 2; f.add(m); }
    to.add(f);
  };
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.075, 0.11, 0.2, 18, 1, true), std(0x4a4f57, 0.4, 0.9, { side: THREE.DoubleSide }), s * 0.45, 0.42, -1.66, Math.PI / 2);
    flame(jets.rear, s * 0.45, 0.42, -1.72, -Math.PI / 2, 1.15);
    for (const z of [-0.75, 0.75]) { add(new THREE.CylinderGeometry(0.06, 0.09, 0.14, 16, 1, true), std(0x4a4f57, 0.4, 0.9, { side: THREE.DoubleSide }), s * 0.5, 0.33, z); flame(jets.down, s * 0.5, 0.27, z, Math.PI, 0.75); }
  }
  jets.rear.visible = jets.down.visible = false; body.add(jets.rear, jets.down);
  return { group, body, wheels, dish, screen, dash, lens, beam, jets };
}

export function createBuggy({ moon, player, sfx, say }) {
  const { group, body, wheels, dish, screen, dash, lens, beam, jets } = build();
  let jetT = 0, dashT = 0;
  function lights(on) { st.lights = on; lens.color.set(on ? 0xf2fbff : 0x5b6470); beam.intensity = on ? 130 : 0; }
  function hop() {
    if (st.mode !== 'driving' || st.air) return;
    if (st.batt < 0.3) { say('The jets need more charge. Give the solar roof a moment.'); return; }
    st.batt -= 0.3; st.air = true; st.flew = 0; st.vy = JETS; st.y += 0.05; jetT = 0.7;
    moon.kick(st.x, st.z, moon.ground(st.x, st.z), 110, 1.7); sfx.play('rumble', 0.7);
  }
  function dashboard(dt) {
    if ((dashT -= dt) > 0) return; dashT = 0.12;
    const g = screen.getContext('2d'), kmh = Math.round(Math.hypot(st.vx, st.vz) * 3.6);
    g.fillStyle = '#04121c'; g.fillRect(0, 0, 256, 196); g.strokeStyle = '#6ff2ff'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 192);
    g.textAlign = 'center'; g.fillStyle = '#e9fbff'; g.font = '600 108px system-ui, sans-serif'; g.fillText(String(kmh), 128, 112);
    g.font = '500 25px system-ui, sans-serif'; g.fillStyle = jetT > 0 || st.boost ? '#ffb347' : '#7fb9c9'; g.fillText(jetT > 0 ? 'JETS' : st.boost ? 'TURBO' : 'km/h', 128, 144);
    g.fillStyle = 'rgba(111,242,255,0.18)'; g.fillRect(24, 160, 208, 18);
    g.fillStyle = st.batt < 0.3 ? '#ff5a66' : '#6ff2ff'; g.fillRect(24, 160, 208 * st.batt, 18);
    dash.needsUpdate = true;
  }
  group.rotation.order = 'YXZ'; moon.scene.add(group);
  const st = { batt: 1, boost: false, lights: false, mode: 'parked', t: 0, last: 0, x: HOME.x, z: HOME.z, h: HOME.h, y: 0, vy: 0, vx: 0, vz: 0, v: 0, air: false, steer: 0, pitch: 0, roll: 0, spin: 0, sag: 0, sagV: 0, from: null, side: 1, flew: 0, best: 0 };
  const world = (lx, lz) => ({ x: st.x + lx * Math.cos(st.h) + lz * Math.sin(st.h), z: st.z - lx * Math.sin(st.h) + lz * Math.cos(st.h) });
  const local = (x, z) => [(x - st.x) * Math.cos(st.h) - (z - st.z) * Math.sin(st.h), (x - st.x) * Math.sin(st.h) + (z - st.z) * Math.cos(st.h)];
  const corner = (lx, lz) => { const p = world(lx, lz); return moon.ground(p.x, p.z); };
  const under = () => {
    const a = corner(WHEEL.x, WHEEL.z), b = corner(-WHEEL.x, WHEEL.z), c = corner(WHEEL.x, -WHEEL.z), d = corner(-WHEEL.x, -WHEEL.z);
    return { y: (a + b + c + d) / 4, pitch: -Math.atan2((a + b - c - d) / 2, WHEEL.z * 2), roll: Math.atan2((a + c - b - d) / 2, WHEEL.x * 2) };
  };

  // while it is parked it is as solid as anything else up here
  const own = [[0, 0, 0.85, 0], [0, 0, 0.85, 0], [0, 0, 0.85, 0]];
  moon.solids.push(...own);
  function solidify(on) {
    own.forEach((o, i) => {
      const p = world(0, (i - 1) * 1.05);
      o[0] = on ? p.x : 9999; o[1] = p.z; o[3] = st.y + 1.05;
    });
  }
  const EDGE = [];
  for (let lz = -1.5; lz <= 1.55; lz += 0.5) EDGE.push([1.05, lz], [-1.05, lz]);
  for (const lx of [-0.5, 0, 0.5]) EDGE.push([lx, 1.55], [lx, -1.6]);
  function clear(x, z) {
    if (Math.hypot(x, z) > moon.edge) return false;
    if (Math.abs(x - moon.gateAt.x) < 1.93 && Math.abs(z - moon.gateAt.z) < 0.6) return false;   // the wormhole, as big as it is and no bigger
    if (moon.ship.blocks(x, z, moon.ground(x, z))) return false;
    for (const [bx, bz, r, top] of moon.boulders) if (r > 0.55 && top - st.y > 0.4 && Math.hypot(x - bx, z - bz) < r) return false;
    for (const o of moon.solids) if (!own.includes(o) && (o[3] ?? 99) - st.y > 0.4 && Math.hypot(x - o[0], z - o[1]) < o[2]) return false;
    return true;
  }
  const fits = () => EDGE.every(([lx, lz]) => { const p = world(lx, lz); return clear(p.x, p.z); });
  // the rock or post it is sitting on top of, if it came down on one
  function sittingOn() {
    for (const [lx, lz] of EDGE) {
      const p = world(lx, lz);
      for (const o of moon.boulders) if (o[2] > 0.55 && o[3] - st.y > 0.4 && Math.hypot(p.x - o[0], p.z - o[1]) < o[2]) return o;
      for (const o of moon.solids) if (!own.includes(o) && (o[3] ?? 99) - st.y > 0.4 && Math.hypot(p.x - o[0], p.z - o[1]) < o[2]) return o;
    }
    return null;
  }

  // wheel tracks, which like the footprints stay where they are
  const TRACKS = 900, tracks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.42).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x17171a, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), TRACKS);
  tracks.count = 0; tracks.frustumCulled = false; moon.scene.add(tracks);
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let trackN = 0, rolled = 0, dustDue = 0;
  function mark() {
    for (const s of [1, -1]) {
      const p = world(s * WHEEL.x, -WHEEL.z);
      mx.compose(at.set(p.x, moon.ground(p.x, p.z) + 0.02, p.z), q.setFromAxisAngle(up, Math.atan2(st.vx, st.vz)), one);
      tracks.setMatrixAt(trackN++ % TRACKS, mx);
    }
    tracks.count = Math.min(TRACKS, trackN); tracks.instanceMatrix.needsUpdate = true;
  }

  // the motors: with no air outside, all you hear is a hum coming up through the seat
  let au = null;
  function sound(throttle) {
    const on = st.mode === 'driving';
    if (!au) {
      if (!on) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = new AC(), out = ctx.createGain(), lp = ctx.createBiquadFilter();
      out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 520; lp.connect(out); out.connect(ctx.destination);
      const osc = [['triangle', 1], ['sine', 2.02]].map(([type, mul]) => { const o = ctx.createOscillator(); o.type = type; o.connect(lp); o.start(); return { o, mul }; });
      au = { ctx, out, osc };
    }
    if (!on) { if (au.ctx.state === 'running') { au.out.gain.value = 0; au.ctx.suspend(); } return; }
    if (au.ctx.state !== 'running') au.ctx.resume();
    const t = au.ctx.currentTime, sp = Math.hypot(st.vx, st.vz);
    for (const v of au.osc) v.o.frequency.setTargetAtTime((58 + sp * 17) * v.mul, t, 0.08);
    au.out.gain.setTargetAtTime(sfx.muted ? 0 : 0.02 + Math.abs(throttle) * 0.025 + sp * 0.002, t, 0.1);
  }
  function silence() { if (au) { au.out.gain.value = 0; au.ctx.suspend(); } }

  function reset() {
    lights(false); jetT = 0;
    Object.assign(st, { batt: 1, boost: false, mode: 'parked', t: 0, last: 0, ...HOME, vy: 0, vx: 0, vz: 0, v: 0, air: false, steer: 0, spin: 0, sag: 0, sagV: 0, flew: 0, best: 0 });
    const u = under(); Object.assign(st, { y: u.y, pitch: u.pitch, roll: u.roll });
    trackN = 0; tracks.count = 0; solidify(true); place();
  }
  function place() {
    group.position.set(st.x, st.y, st.z); group.rotation.set(st.pitch, st.h, st.roll);
    body.position.y = st.sag;
    for (const w of wheels) { w.spin.rotation.x = st.spin; w.steer.rotation.y = w.front ? st.steer : -st.steer * 0.6; }   // the real one steered at both ends
  }

  // getting on: round to the driver's side on foot, back to the seat, a crouch, a slow hop up onto it, legs in last
  const TURN = 0.32, CROUCH = 0.3, HOP = 0.78, SWING = 0.5;
  function route(x, z, side) {
    const [lx, lz] = local(x, z), pts = [[lx, lz]], end = lz < 0 ? -2.35 : 2.35;
    if (lx * side < 1.25) {
      if (lx * side < -1.25) pts.push([-side * SIDE, end]);
      pts.push([side * SIDE, end]);
    }
    pts.push([side * SIDE, SEAT.z]);
    const at = pts.map(([a, b]) => world(a, b));
    let long = 0; const upto = [0];
    for (let i = 1; i < at.length; i++) upto.push(long += Math.hypot(at[i].x - at[i - 1].x, at[i].z - at[i - 1].z));
    return { at, upto, long, time: clamp(long / 2.5, 0.2, 3.6) };
  }
  function enter(me) {
    if (st.mode !== 'parked') return false;
    solidify(false);
    const [lx] = local(me.x, me.z);
    const side = [1, -1].find((s) => { const p = world(s * SIDE, SEAT.z); return moon.free(p.x, p.z); }) ?? (lx < 0 ? -1 : 1);
    Object.assign(st, { mode: 'entering', t: 0, side, path: route(me.x, me.z, side), bumped: false });
    return true;
  }
  function leave() {
    if (st.mode !== 'driving') return false;
    if (st.air) { say('Wait until you are back on the ground.'); return false; }
    if (Math.hypot(st.vx, st.vz) > 1.5) { st.vx *= 0.5; st.vz *= 0.5; say('Slow down to get off.'); return false; }
    const side = [1, -1].find((s) => { const p = world(s * SIDE, SEAT.z); return moon.free(p.x, p.z); });
    if (!side) { say('No room to get off here. Move the buggy a little.'); return false; }
    Object.assign(st, { mode: 'exiting', t: 0, side, v: 0, vx: 0, vz: 0, bumped: false }); return true;
  }

  // where the driver is: beside the buggy, somewhere in the hop (k from 0 on the ground to 1 in the seat), or sat
  const seatAt = new THREE.Vector3();
  function rider(k, crouch, face) {
    group.updateMatrixWorld(true);
    const s = world(st.side * SIDE, SEAT.z), ground = moon.ground(s.x, s.z);
    seatAt.set(SEAT.x, SEAT.y + st.sag, SEAT.z); group.localToWorld(seatAt);
    const e = k * k * (3 - 2 * k), high = st.side > 0 ? 0.3 : 0.75;   // from the passenger's side it takes a bigger hop
    return { k: e, x: s.x + (seatAt.x - s.x) * e, z: s.z + (seatAt.z - s.z) * e, y: ground + (seatAt.y - ground) * e + high * Math.sin(Math.PI * e) - 0.17 * crouch * (1 - e),
      sit: Math.max(0.36 * crouch, ease(k, 0.05, 0.85)), face, walking: false, hand: 0 };
  }
  function mounting() {
    const out = st.h + st.side * Math.PI / 2;
    if (st.mode === 'entering') {
      const W = st.path.time, t = st.t;
      if (t < W) {
        const p = st.path, d = p.long * t / W;
        let i = 1; while (i < p.upto.length - 1 && p.upto[i] < d) i++;
        const a = p.at[i - 1], b = p.at[i], f = clamp((d - p.upto[i - 1]) / Math.max(1e-4, p.upto[i] - p.upto[i - 1]));
        const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
        return { k: 0, x, z, y: moon.ground(x, z), sit: 0, face: p.long > 0.15 ? Math.atan2(b.x - a.x, b.z - a.z) : out, walking: true, hand: 0 };
      }
      const u = t - W, p = st.path, n = p.at.length - 1, came = p.long > 0.15 ? Math.atan2(p.at[n].x - p.at[n - 1].x, p.at[n].z - p.at[n - 1].z) : out;
      if (u < TURN) return rider(0, 0, came + Math.atan2(Math.sin(out - came), Math.cos(out - came)) * ease(u, 0, TURN));
      if (u < TURN + CROUCH) return rider(0, ease(u, TURN, TURN + CROUCH), out);
      const k = clamp((u - TURN - CROUCH) / HOP), swing = ease(u, TURN + CROUCH + HOP, TURN + CROUCH + HOP + SWING);
      const r = rider(k, 1, out + (st.h - out) * swing); r.hand = swing; return r;
    }
    const t = st.t, swing = ease(t, 0, SWING), k = 1 - clamp((t - SWING) / HOP);
    const give = t < SWING + HOP ? 1 : 1 - ease(t, SWING + HOP, SWING + HOP + CROUCH + 0.1);
    const r = rider(k, give, st.h + (out - st.h) * swing); r.hand = 1 - ease(t, 0, 0.25); return r;
  }

  function drive(dt, input, out) {
    let throttle = 0;
    st.boost = !!input.boost && !st.air && -input.fz > 0.2 && st.batt > (st.boost ? 0.01 : 0.12);
    const want = -input.fz, fx = Math.sin(st.h), fz = Math.cos(st.h);
    if (!st.air) {
      let v = st.vx * fx + st.vz * fz, lat = st.vx * fz - st.vz * fx;
      if (input.brake || (want < 0 && v > 0.4) || (want > 0 && v < -0.4)) { const cut = 5.5 * dt; v = Math.abs(v) <= cut ? 0 : v - Math.sign(v) * cut; }
      else if (want > 0) { throttle = want; v += want * (st.boost ? 9.5 : 4.6) * Math.max(st.boost ? 0 : -0.6, 1 - (Math.max(0, v) / (st.boost ? TURBO : TOP)) ** 2) * dt; }
      else if (want < 0) { throttle = want; v += want * 3 * (1 - (Math.min(0, v) / BACK) ** 2) * dt; }
      v -= v * (Math.abs(want) < 0.05 ? 0.45 : 0.04) * dt;
      v += G * Math.sin(st.pitch) * 0.7 * dt * (Math.abs(want) < 0.05 && Math.abs(v) < 0.3 ? 0 : 1);   // hills, but it holds still when you let go
      lat *= Math.exp(-2.6 * dt);   // little weight on the wheels, so it slides before it grips
      st.steer += (-input.fx * 0.55 / (1 + Math.abs(v) * 0.09) - st.steer) * Math.min(1, dt * 5);
      st.h += (v / BASE) * Math.tan(st.steer) * dt;
      const nx = Math.sin(st.h), nz = Math.cos(st.h);
      // the speed keeps its own direction for a moment as the nose comes round
      const wx = fx * v + fz * lat, wz = fz * v - fx * lat, grip = 1 - Math.exp(-3.2 * dt);
      st.vx = wx + (nx * v - wx) * grip; st.vz = wz + (nz * v - wz) * grip;
      st.v = v;
    } else st.steer += (-input.fx * 0.4 - st.steer) * Math.min(1, dt * 5);
    const was = { x: st.x, z: st.z, h: st.h }, on = st.air ? null : sittingOn();
    st.x += st.vx * dt; st.z += st.vz * dt;
    if (on) {   // it came down on top of a rock: it slides off, and nothing holds it until it has
      const d = Math.hypot(st.x - on[0], st.z - on[1]) || 1;
      st.x += (st.x - on[0]) / d * 2.5 * dt; st.z += (st.z - on[1]) / d * 2.5 * dt;
    } else if (!fits()) {
      const hit = Math.hypot(st.vx, st.vz);
      Object.assign(st, was);
      if (hit > 3) { sfx.play('thud'); out.crash = hit; }
      st.vx *= -0.25; st.vz *= -0.25; st.v *= -0.25;
      if (hit < 0.6) st.vx = st.vz = st.v = 0;
    }
    const u = under();
    if (!st.air) {
      const vy = st.vy - G * dt, free = st.y + vy * dt;
      if (u.y < free - 0.03 && Math.hypot(st.vx, st.vz) > 3.5) { st.air = true; st.flew = 0; st.vy = vy; st.y = free; }
      else { st.vy += (clamp((u.y - st.y) / dt, -5, LAUNCH) - st.vy) * Math.min(1, dt * 12); st.y = u.y; }
      st.pitch += (u.pitch - st.pitch) * Math.min(1, dt * 8); st.roll += (u.roll - st.roll) * Math.min(1, dt * 8);
    } else {
      st.flew += dt; st.vy -= G * dt; st.y += st.vy * dt;
      st.pitch += (-Math.atan2(st.vy, Math.max(3, Math.abs(st.v))) * 0.5 - st.pitch) * Math.min(1, dt * 1.2); st.roll *= Math.exp(-dt * 0.6);
      if (st.y <= u.y && st.vy <= 0.2) {
        const impact = Math.max(0, -st.vy);
        st.air = false; st.y = u.y; st.vy = 0; st.sagV = -impact * 0.9; st.vx *= 0.93; st.vz *= 0.93;
        for (const w of wheels) { const p = world(w.x, w.z); moon.kick(p.x, p.z, moon.ground(p.x, p.z), 28, 1.2 + impact * 0.2); }
        if (st.flew > 0.5) { sfx.play('thud'); out.landed = impact; st.best = Math.max(st.best, st.flew); }
      }
    }
    const sp = Math.hypot(st.vx, st.vz);
    if (!st.air && sp > 0.8) {
      rolled += sp * dt;
      if (rolled > 0.38) { rolled = 0; mark(); }
      dustDue += dt * sp * 7;
      while (dustDue >= 1) {
        dustDue -= 1; const p = world((Math.random() < 0.5 ? 1 : -1) * WHEEL.x, -WHEEL.z - 0.3);
        moon.kick(p.x, p.z, moon.ground(p.x, p.z), 1, 0.5 + sp * 0.16, -st.vx * 0.12, -st.vz * 0.12);
      }
    }
    st.spin += (st.v / WHEEL.r) * dt;
    return throttle;
  }

  function update(dt, clock, me, input) {
    dt = Math.min(dt, 0.05);
    const out = { done: null, rider: null };
    let throttle = 0;
    if (st.mode === 'driving') { throttle = drive(dt, input, out); out.rider = rider(1, 1, st.h); out.rider.hand = 1; me.x = st.x; me.z = st.z; }
    else if (st.mode === 'entering') {
      st.t += dt;
      out.rider = mounting();
      const landed = st.path.time + TURN + CROUCH + HOP;
      if (!st.bumped && st.t >= landed) { st.bumped = true; st.sagV -= 0.75; sfx.play('thud', true); }   // the springs take their weight
      if (st.t >= landed + SWING) { st.mode = 'driving'; out.done = 'in'; sfx.play('tap'); }
    } else if (st.mode === 'exiting') {
      st.t += dt;
      out.rider = mounting();
      if (!st.bumped && st.t >= SWING + HOP) { st.bumped = true; const p = world(st.side * SIDE, SEAT.z); moon.kick(p.x, p.z, moon.ground(p.x, p.z), 34, 0.95); sfx.play('thud', true); }
      if (st.t >= SWING + HOP + CROUCH + 0.1) { st.mode = 'parked'; out.done = 'out'; out.spot = world(st.side * SIDE, SEAT.z); solidify(true); }
    }
    if (out.rider) out.face = out.rider.face;
    // the body bounces on its springs, slowly
    st.sagV += (-st.sag * 38 - st.sagV * 4.5) * dt; st.sag = clamp(st.sag + st.sagV * dt, -0.16, 0.12);
    dish.rotation.y = 0.3 + Math.sin(clock * 0.3) * 0.05;
    if (st.mode !== 'driving') st.boost = false;
    if (!st.boost) st.batt = Math.min(1, st.batt + dt / 14); else st.batt = Math.max(0, st.batt - dt / 9);
    jetT = Math.max(0, jetT - dt);
    jets.rear.visible = st.boost; jets.down.visible = jetT > 0;
    for (const j of [jets.rear, jets.down]) if (j.visible) for (const f of j.children) f.scale.set(1, 0.8 + Math.random() * 0.4, 1);
    dashboard(dt);
    place(); sound(throttle);
    return out;
  }
  // the character, after the walk has posed them
  function pose(out) {
    const p = player(), r = out.rider;
    p.aimBody(out.face); p.seated(r.sit);
    p.group.position.set(r.x, r.y, r.z);
    p.group.rotation.set(st.pitch * r.sit, out.face, st.roll * r.sit);
    group.updateMatrixWorld(true);
    const L = r.k > 0.001 && p.legs(legs);
    if (L) {
      // bend hip and knee so that, whatever their build, the hips are on the cushion and the feet on the footrest
      const a = L.thigh, b = L.shin, f = FOOT.z - HIP.z, d = SEAT.top + HIP.up - FOOT.y;
      const far = clamp(Math.hypot(f, d), Math.abs(a - b) + 0.02, a + b - 0.01), w = ease(r.k, 0.2, 1);
      const to = { Hip: -(Math.atan2(f, d) + Math.acos(clamp((a * a + far * far - b * b) / (2 * a * far), -1))), Knee: Math.PI - Math.acos(clamp((a * a + b * b - far * far) / (2 * a * b), -1)) };
      for (const n in to) for (const s of ['L', 'R']) { const j = p.joint(n + s); if (j) j.rotation.x += (to[n] - j.rotation.x) * w; }
      const back = p.joint('Spine'), head = p.joint('HeadPivot');
      if (back) back.rotation.x += (0.02 - back.rotation.x) * w;
      if (head) head.rotation.x += (0.04 - head.rotation.x) * w;
      p.legs(legs);
      stick.set(SEAT.x, SEAT.top + HIP.up + st.sag, HIP.z).applyMatrix4(group.matrixWorld);
      p.group.position.addScaledVector(stick.sub(L.hips), r.k);
    }
    if (r.hand > 0.01) p.reach(stick.set(0, HANDLE.y + st.sag, HANDLE.z).applyMatrix4(group.matrixWorld), r.hand, 'R');   // a hand on the T handle
  }
  const stick = new THREE.Vector3(), legs = { hips: new THREE.Vector3(), thigh: 0, shin: 0 };
  function unpose() { const p = player(); if (p) p.group.rotation.set(0, p.group.rotation.y, 0); }

  reset();
  return {
    group, state: st, update, pose, unpose, enter, leave, reset, silence, world, hop, lights: () => { lights(!st.lights); sfx.play('click'); },
    get busy() { return st.mode !== 'parked'; },
    near: (x, z, y) => { if (st.mode !== 'parked' || Math.abs(y - st.y) > 1.6) return false; const [lx, lz] = local(x, z); return Math.abs(lx) < 2.7 && Math.abs(lz) < 2.9; },
  };
}
