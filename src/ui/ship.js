// The big ship that stays on the Moon (imaginary): a hull you can walk into by the door that folds down into a ramp,
// windows you can look out of, and things to do inside. The facts on its screens are real.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DECK = 1.35;                 // the cabin floor above the ground
const LONG = 2.9, HINGE = 4.44, END = 7.0, OPEN = Math.acos(-DECK / LONG);   // the door: its length, hinge, where its tip lands
const WIDE = 3.0, BACK = -4.8, FRONT = 4.2;   // how far you can walk inside

const std = (color, roughness, metalness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const lit = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const label = (text, color, w, h, back = '#0b1622') => new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(0xffffff, {
  map: canvas(512, Math.round(512 * h / w), (g, W, H) => { g.fillStyle = back; g.fillRect(0, 0, W, H); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.62)}px 'Space Grotesk', Arial`; g.fillText(text, W / 2, H / 2 + 4); }),
}));

const SAMPLES = [
  ['Basalt', 'Dark lava rock from the lunar seas. Most of it is between about 3 and 4 billion years old.'],
  ['Anorthosite', 'Pale rock from the highlands, rich in feldspar. Some is about 4.4 billion years old.'],
  ['Breccia', 'Bits of older rocks, welded together by the force of meteorite impacts.'],
  ['Volcanic glass', 'Tiny orange glass beads like these were found by Apollo 17. They came from fountains of lava.'],
  ['Regolith', 'Moon soil: fine, sharp grains made by billions of years of small impacts.'],
];
const REPLIES = [
  'Loud and clear. The Moon moves about 3.8 cm further from us every year.',
  'Copy that. With no wind or rain, your footprints could last for millions of years.',
  'Good to hear you. Twelve people walked on the Moon, from 1969 to 1972.',
  'We see you. The same side of the Moon always faces the Earth.',
];
const PLANETS = [
  // name, how far its axis is tipped (degrees), a fact
  ['Mercury', 0, 'The smallest planet. A year there lasts 88 days.'], ['Venus', 3, 'The hottest planet: thick clouds trap the heat.'],
  ['Earth', 23.4, 'Home. About 71% of its surface is water.'], ['Mars', 25, 'It has the tallest volcano we know, Olympus Mons.'],
  ['Jupiter', 3, 'The largest planet. Its Great Red Spot is a giant storm.'], ['Saturn', 27, 'Its rings are made mostly of pieces of ice.'],
  ['Uranus', 82, 'It is tipped right over and rolls round the Sun.'], ['Neptune', 28, 'The windiest planet, about 4.5 billion km from the Sun.'],
];

// where you stand to use each thing, in the ship's own measurements
const STATIONS = [
  { id: 'lab', x: -2.05, z: -2.8, face: -Math.PI / 2, prompt: 'Study a rock sample' },
  { id: 'map', x: 1.55, z: -2.9, face: Math.PI / 2, prompt: 'Turn the planet map' },
  { id: 'radio', x: -2.05, z: 2.3, face: -Math.PI / 2, prompt: 'Radio the Earth' },
  { id: 'run', x: 2.35, z: 2.2, face: 0, prompt: 'Run on the treadmill' },
];

export function createShip(env, at, ground, face) {
  const group = new THREE.Group(); group.position.set(at.x, ground, at.z); group.rotation.y = face;
  const metal = (color, r, m, o = {}) => std(color, r, m, { envMap: env, envMapIntensity: 0.9, ...o });
  const white = metal(0xe4e8ee, 0.38, 0.35, { emissive: 0x39404c, emissiveIntensity: 0.35 }), grey = metal(0x7d8794, 0.42, 0.7, { emissive: 0x20262f, emissiveIntensity: 0.4 }), dark = metal(0x2b313b, 0.5, 0.6), chrome = metal(0xdfe6ee, 0.16, 1), gold = metal(0xd9a441, 0.32, 1, { flatShading: true });
  const stripe = lit(0x35d5ee), green = lit(0x7dffa0), warm = lit(0xfff3d6);
  const add = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const soft = (w, h, d, mat, x, y, z, parent, r = 0.08) => add(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent);
  const rod = (a, b, r, mat, parent = group) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), m = add(new THREE.CylinderGeometry(r, r, d.length(), 14), mat, 0, 0, 0, parent);
    m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
  };
  const y = (h) => DECK + h;   // height above the cabin floor

  // ----- the floor and the roof
  const plates = canvas(256, 256, (g, W) => { g.fillStyle = '#5b6470'; g.fillRect(0, 0, W, W); g.strokeStyle = '#39404a'; g.lineWidth = 5; g.strokeRect(2, 2, W - 4, W - 4); g.fillStyle = '#6c7683'; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) g.fillRect(20 + i * 40, 20 + j * 40, 20, 6); });
  plates.wrapS = plates.wrapT = THREE.RepeatWrapping; plates.repeat.set(6, 9);
  box(6.88, 0.3, 9.7, grey, 0, y(-0.15), -0.4);
  const floor = add(new THREE.PlaneGeometry(6.4, 9.2), std(0xffffff, 0.75, 0.3, { map: plates, emissive: 0x2a2f36, emissiveIntensity: 0.5 }), 0, y(0.004), -0.4); floor.rotation.x = -Math.PI / 2;
  box(6.88, 0.3, 9.7, white, 0, y(3.45), -0.4);
  // ----- the sides, with a window each
  for (const s of [-1, 1]) {
    const x = s * 3.32;
    box(0.24, 3.3, 3.85, white, x, y(1.65), -3.325); box(0.24, 3.3, 3.65, white, x, y(1.65), 2.625);
    box(0.24, 1.0, 2.2, white, x, y(0.5), -0.3); box(0.24, 0.9, 2.2, white, x, y(2.85), -0.3);
    for (const h of [1.0, 2.4]) box(0.34, 0.1, 2.32, chrome, x, y(h), -0.3);
    for (const z of [-1.41, 0.81]) box(0.34, 1.4, 0.1, chrome, x, y(1.7), z);
    for (const z of [-3.9, -1.65, 1.15, 3.45]) box(0.08, 3.2, 0.12, grey, s * 3.16, y(1.6), z);
    box(0.1, 0.06, 8.6, warm, s * 3.0, y(3.27), -0.4); box(0.05, 0.07, 9.3, stripe, s * 3.45, y(0.55), -0.4); box(0.05, 0.16, 9.3, grey, s * 3.45, y(2.9), -0.4);
    soft(0.62, 0.62, 9.5, white, s * 3.12, y(3.38), -0.4, group, 0.2).rotation.z = s * Math.PI / 4;
    // the pods along the sides
    const pod = add(new THREE.CylinderGeometry(0.62, 0.62, 5.8, 32), white, s * 4.05, y(0.35), -1.2); pod.rotation.x = Math.PI / 2;
    for (const z of [-3.6, -1.2, 1.2]) add(new THREE.TorusGeometry(0.63, 0.05, 10, 40), grey, s * 4.05, y(0.35), z);
    add(new THREE.SphereGeometry(0.62, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), gold, s * 4.05, y(0.35), 1.7).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.34, 0.55, 0.7, 28, 1, true), metal(0x4a4038, 0.4, 0.9, { side: THREE.DoubleSide }), s * 4.05, y(0.35), -4.45).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.32, 28), lit(0x2b8ab8), s * 4.05, y(0.35), -4.3).rotation.y = Math.PI;
    box(0.5, 0.4, 3.2, grey, s * 3.6, y(0.35), -1.2);
    // legs and feet
    for (const z of [-3.9, 3.2]) {
      rod([s * 3.25, y(0.1), z], [s * 4.5, 0.12, z], 0.13, chrome); rod([s * 3.25, y(0.9), z], [s * 4.1, 0.75, z], 0.07, grey); rod([s * 3.25, y(-0.2), z - s * 0.5], [s * 4.3, 0.4, z], 0.05, grey);
      add(new THREE.CylinderGeometry(0.42, 0.55, 0.12, 28), gold, s * 4.5, 0.07, z);
    }
    add(new THREE.SphereGeometry(0.08, 12, 10), lit(s < 0 ? 0xff5050 : 0x50ff80), s * 3.5, y(3.3), 4.3);
    const name = label('SECRET LAB · 1', '#0b2a44', 2.6, 0.42, '#e8edf3'); name.position.set(s * 3.46, y(2.45), 2.6); name.rotation.y = s * Math.PI / 2; group.add(name);
  }
  // ----- the back: the flight deck's wide window
  box(1.2, 3.3, 0.24, white, -2.8, y(1.65), -5.12); box(1.2, 3.3, 0.24, white, 2.8, y(1.65), -5.12);
  box(4.4, 0.75, 0.24, white, 0, y(0.375), -5.12); box(4.4, 0.5, 0.24, white, 0, y(3.05), -5.12);
  for (const h of [0.75, 2.8]) box(4.5, 0.1, 0.34, chrome, 0, y(h), -5.12);
  for (const x of [-2.2, -0.75, 0.75, 2.2]) box(0.1, 2.1, 0.34, chrome, x, y(1.775), -5.12);
  // ----- the front: the doorway
  for (const s of [-1, 1]) { box(2.0, 3.3, 0.24, white, s * 2.3, y(1.65), 4.32); box(0.06, 2.8, 0.06, green, s * 1.33, y(1.4), 4.18); box(0.06, 2.8, 0.06, green, s * 1.33, y(1.4), 4.47); }
  box(2.6, 0.5, 0.24, white, 0, y(3.05), 4.32);
  for (const z of [4.18, 4.47]) box(2.72, 0.06, 0.06, green, 0, y(2.82), z);
  for (const [z, ry] of [[4.17, Math.PI], [4.46, 0]]) { const s = label('EXIT', '#9dffba', 0.9, 0.3, '#0c2414'); s.position.set(0, y(3.07), z); s.rotation.y = ry; group.add(s); }
  // the door itself: hinged at the floor, it folds out and down to make the ramp
  const door = new THREE.Group(); door.position.set(0, DECK, HINGE); group.add(door);
  soft(2.56, LONG, 0.14, metal(0x46536a, 0.4, 0.6, { emissive: 0x1a2233, emissiveIntensity: 0.5 }), 0, LONG / 2, 0, door, 0.05);
  const hazard = canvas(64, 512, (g, W, H) => { g.fillStyle = '#ffc933'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181d'; for (let i = -1; i < 14; i++) { g.beginPath(); g.moveTo(0, i * 40); g.lineTo(W, i * 40 + 32); g.lineTo(W, i * 40 + 52); g.lineTo(0, i * 40 + 20); g.fill(); } });
  for (const [z, ry] of [[-0.076, Math.PI], [0.076, 0]]) {
    for (const s of [-1, 1]) { const m = add(new THREE.PlaneGeometry(0.2, LONG - 0.08), lit(0xffffff, { map: hazard }), s * 1.14, LONG / 2, z, door); m.rotation.y = ry; }
    add(new THREE.TorusGeometry(0.3, 0.055, 12, 40), chrome, 0, 2.15, z, door);                               // a porthole
    const pane = add(new THREE.CircleGeometry(0.29, 36), lit(0x9fdcff), 0, 2.15, z * 1.05, door); pane.rotation.y = ry;
    const word = label(z < 0 ? '▲ DOOR ▲' : 'SECRET LAB', '#ffffff', 1.3, 0.26, '#2a3550'); word.position.set(0, 1.5, z * 1.08); word.rotation.set(0, ry, z < 0 ? Math.PI : 0);   // the right way up once it is a ramp
    door.add(word);
  }
  for (let i = 0; i < 9; i++) box(1.9, 0.045, 0.035, chrome, 0, 0.24 + i * 0.13, -0.085, door);                 // treads to walk on
  add(new THREE.TorusGeometry(0.17, 0.028, 10, 28), lit(0xff8a5a), 0.72, 1.15, -0.13, door);                    // the wheel handle
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) box(0.3, 0.025, 0.025, chrome, 0.72, 1.15, -0.12, door).rotation.z = a;
  // ----- underneath and on top
  soft(5.4, 0.55, 8.2, gold, 0, y(-0.55), -0.6, group, 0.2);
  for (const x of [-1.6, 1.6]) for (const z of [-2.6, 1.6]) add(new THREE.CylinderGeometry(0.26, 0.46, 0.55, 28, 1, true), metal(0x4a4038, 0.4, 0.9, { side: THREE.DoubleSide }), x, 0.55, z);
  soft(3.2, 0.45, 6.4, grey, 0, y(3.8), -1, group, 0.18);
  add(new THREE.SphereGeometry(0.85, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), metal(0x7fc4ee, 0.08, 0.9), 0, y(4.0), 0.6);
  rod([1.1, y(3.9), -3], [1.1, y(5.0), -3], 0.05, chrome); add(new THREE.SphereGeometry(0.75, 32, 16, 0, Math.PI * 2, 0, 0.9), metal(0xf0f3f7, 0.4, 0.4, { side: THREE.DoubleSide }), 1.1, y(5.6), -3).rotation.x = Math.PI + 0.4;
  rod([-1.2, y(3.9), -2], [-1.2, y(5.4), -2], 0.025, chrome); add(new THREE.SphereGeometry(0.07, 10, 8), lit(0xff5a5a), -1.2, y(5.45), -2);

  // ----- inside: the flight deck
  const add3 = (color, opacity = 1) => lit(color, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const gloss = metal(0x141a27, 0.12, 0.95), shell = metal(0xeef2f8, 0.16, 0.55, { emissive: 0x39404c, emissiveIntensity: 0.3 }), pad = metal(0x222a3a, 0.62, 0.2);
  const cyan = lit(0x46e8ff), violet = lit(0x9d7bff);
  const desk = new THREE.Group(); desk.position.set(0, y(0.9), -4.6); desk.rotation.x = 0.32; group.add(desk);
  soft(3.7, 0.09, 0.74, gloss, 0, 0, 0, desk, 0.04);
  box(3.6, 0.018, 0.018, cyan, 0, 0.02, 0.375, desk); box(3.6, 0.018, 0.018, violet, 0, -0.03, 0.37, desk);
  const holo = [-1, 1].map((s) => {   // a moving display at each side
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(1.06, 0.54), lit(0xffffff, { map }), s * 1.18, 0.052, -0.02, desk).rotation.x = -Math.PI / 2;
    return { s, c, map };
  });
  const keys = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - (row % 2); i++) {
    const m = lit(0x46e8ff), key = add(new THREE.CylinderGeometry(0.044, 0.05, 0.028, 6), m, -0.42 + i * 0.105 + (row % 2) * 0.052, 0.055, -0.17 + row * 0.11, desk);
    keys.push({ m, key, k: i * 0.5 + row * 1.3 });
  }
  for (const s of [-1, 1]) {   // thrust levers with glowing grips
    rod([s * 0.5, y(1.0), -4.42], [s * 0.5, y(1.2), -4.33], 0.022, chrome); soft(0.07, 0.06, 0.13, s < 0 ? cyan : violet, s * 0.5, y(1.22), -4.32, group, 0.02);
  }
  // a turning guidance globe floating over the middle of the desk
  const gyro = new THREE.Group(); gyro.position.set(0, y(1.36), -4.62); group.add(gyro);
  const gyros = [0.17, 0.135, 0.1].map((r, i) => add(new THREE.TorusGeometry(r, 0.006, 6, 48), add3(i === 1 ? 0x9d7bff : 0x46e8ff, 0.9), 0, 0, 0, gyro));
  add(new THREE.SphereGeometry(0.045, 16, 12), add3(0xffffff, 0.8), 0, 0, 0, gyro);
  // under the desk: two slanted pylons with a line of light
  for (const s of [-1, 1]) { const leg = soft(0.55, 0.92, 0.3, gloss, s * 1.15, y(0.43), -4.78, group, 0.08); leg.rotation.z = s * 0.16; box(0.03, 0.8, 0.02, cyan, s * 1.15, y(0.43), -4.62).rotation.z = s * 0.16; }
  soft(1.5, 0.5, 0.2, pad, 0, y(0.55), -4.88, group, 0.08);
  for (const x of [-1.35, 1.35]) {   // pilot pods, floating over a ring of light
    const seat = new THREE.Group(); seat.position.set(x, y(0), -3.95); group.add(seat);
    add(new THREE.CylinderGeometry(0.3, 0.34, 0.04, 40), gloss, 0, 0.02, 0, seat);
    add(new THREE.TorusGeometry(0.27, 0.014, 8, 48), cyan, 0, 0.055, 0, seat).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.06, 0.1, 0.36, 24), chrome, 0, 0.22, 0, seat);
    add(new THREE.CylinderGeometry(0.075, 0.2, 0.34, 32, 1, true), add3(0x46e8ff, 0.3), 0, 0.22, 0, seat);
    soft(0.6, 0.1, 0.56, shell, 0, 0.45, 0, seat, 0.05); soft(0.48, 0.08, 0.46, pad, 0, 0.52, -0.02, seat, 0.04);
    const back = new THREE.Group(); back.position.set(0, 0.5, 0.27); back.rotation.x = 0.13; seat.add(back);
    soft(0.54, 0.74, 0.1, shell, 0, 0.4, 0, back, 0.05); soft(0.42, 0.6, 0.07, pad, 0, 0.38, -0.07, back, 0.035);
    soft(0.34, 0.2, 0.12, shell, 0, 0.91, 0, back, 0.06); box(0.2, 0.02, 0.01, cyan, 0, 0.91, 0.064, back);
    box(0.035, 0.6, 0.012, violet, 0, 0.4, 0.055, back);
    for (const s of [-1, 1]) {
      const wing = soft(0.09, 0.62, 0.2, shell, s * 0.29, 0.4, -0.05, back, 0.04); wing.rotation.y = s * 0.35;
      box(0.016, 0.56, 0.012, cyan, s * 0.2, 0.4, 0.054, back);
      soft(0.09, 0.07, 0.42, shell, s * 0.34, 0.67, -0.02, seat, 0.03); box(0.05, 0.008, 0.12, cyan, s * 0.34, 0.71, -0.12, seat);
      rod([s * 0.3, 0.47, 0.12], [s * 0.34, 0.65, 0.12], 0.022, chrome, seat);
    }
  }
  let redraw = 0;
  function deck(dt, t) {
    keys.forEach(({ m, k }) => { const v = 0.5 + 0.5 * Math.sin(t * 2.4 - k); m.color.setHSL(0.52 + 0.24 * (0.5 + 0.5 * Math.sin(t * 0.7 + k * 0.6)), 0.95, 0.3 + 0.42 * v); });
    gyros[0].rotation.x = t * 1.1; gyros[1].rotation.y = t * 1.6; gyros[2].rotation.set(t * 0.8, 0, t * 1.3); gyro.position.y = y(1.36) + Math.sin(t * 1.7) * 0.025;
    redraw -= dt; if (redraw > 0) return; redraw = 0.12;
    for (const { s, c, map } of holo) {
      const g = c.getContext('2d'); g.fillStyle = '#04121d'; g.fillRect(0, 0, 512, 256);
      g.strokeStyle = 'rgba(70,232,255,0.28)'; g.lineWidth = 2; for (let i = 0; i <= 512; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); } for (let i = 0; i <= 256; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
      const cx = s < 0 ? 128 : 384, gx = s < 0 ? 270 : 34;
      g.strokeStyle = '#46e8ff'; g.lineWidth = 3; for (const r of [96, 64, 32]) { g.beginPath(); g.arc(cx, 128, r, 0, Math.PI * 2); g.stroke(); }
      const a = t * 1.8 * s; g.lineWidth = 5; g.strokeStyle = '#b6f6ff'; g.beginPath(); g.moveTo(cx, 128); g.lineTo(cx + Math.cos(a) * 96, 128 + Math.sin(a) * 96); g.stroke();
      g.fillStyle = '#ffb648'; for (const [r, o] of [[52, 0.7], [78, 3.4], [40, 5.1]]) { g.beginPath(); g.arc(cx + Math.cos(o) * r, 128 + Math.sin(o) * r, 6, 0, Math.PI * 2); g.fill(); }
      for (let i = 0; i < 8; i++) { const h = 34 + 150 * Math.abs(Math.sin(t * 0.9 + i * 0.8 + s)); g.fillStyle = i % 3 ? '#46e8ff' : '#9d7bff'; g.fillRect(gx + i * 26, 232 - h, 16, h); }
      map.needsUpdate = true;
    }
  }
  // ----- inside: the things to do, each with a screen over it
  const screens = {};
  function screen(id, x, h, z, ry) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 384; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const holder = new THREE.Group(); holder.position.set(x, y(h), z); holder.rotation.y = ry; group.add(holder);
    soft(1.68, 1.04, 0.07, dark, 0, 0, -0.04, holder, 0.03);
    add(new THREE.PlaneGeometry(1.58, 0.95), lit(0xffffff, { map }), 0, 0, 0.002, holder);
    screens[id] = (title, text) => {
      const g = c.getContext('2d'); g.fillStyle = '#071521'; g.fillRect(0, 0, 640, 384); g.strokeStyle = '#35d5ee'; g.lineWidth = 6; g.strokeRect(3, 3, 634, 378);
      g.textAlign = 'center'; g.fillStyle = '#6ff2ff'; g.font = "700 52px 'Space Grotesk', Arial"; g.fillText(title, 320, 76);
      g.fillStyle = '#eafaff'; g.font = "500 34px 'Space Grotesk', Arial";
      let line = '', row = 0; for (const word of text.split(' ')) { if (g.measureText(line + word).width > 570) { g.fillText(line.trim(), 320, 148 + row++ * 46); line = ''; } line += word + ' '; } g.fillText(line.trim(), 320, 148 + row * 46);
      map.needsUpdate = true;
    };
  }
  // the rock lab: a bench, a microscope and a sealed dome for the sample
  screen('lab', -3.14, 2.15, -2.8, Math.PI / 2);
  soft(0.75, 0.1, 1.8, chrome, -2.8, y(0.9), -2.8); for (const z of [-3.6, -2.0]) box(0.6, 0.86, 0.08, grey, -2.8, y(0.43), z);
  rod([-2.85, y(0.95), -3.35], [-2.85, y(1.35), -3.35], 0.05, dark); rod([-2.85, y(1.35), -3.35], [-2.6, y(1.45), -3.35], 0.045, dark); rod([-2.62, y(1.45), -3.35], [-2.6, y(1.2), -3.35], 0.06, chrome);
  add(new THREE.SphereGeometry(0.28, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.4, depthWrite: false }), -2.75, y(0.96), -2.5);
  const rock = add(new THREE.DodecahedronGeometry(0.13, 0), std(0xb9a7ff, 0.35, 0.4, { emissive: 0x4a36a8, flatShading: true }), -2.75, y(1.1), -2.5);
  // the planet map: a round table with the planet turning over it
  screen('map', 3.14, 2.15, -2.9, -Math.PI / 2);
  const MX = 2.45, MZ = -2.9;
  // the pedestal: a six-sided glass column with lines of light
  add(new THREE.CylinderGeometry(0.34, 0.4, 0.06, 6), gloss, MX, y(0.03), MZ); add(new THREE.CylinderGeometry(0.2, 0.3, 0.78, 6), gloss, MX, y(0.45), MZ);
  add(new THREE.TorusGeometry(0.37, 0.012, 6, 6), cyan, MX, y(0.07), MZ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; rod([MX + Math.sin(a) * 0.3, y(0.08), MZ + Math.cos(a) * 0.3], [MX + Math.sin(a) * 0.205, y(0.83), MZ + Math.cos(a) * 0.205], 0.008, i % 2 ? violet : cyan); }
  add(new THREE.CylinderGeometry(0.6, 0.46, 0.08, 48), gloss, MX, y(0.88), MZ);
  add(new THREE.TorusGeometry(0.6, 0.014, 8, 72), cyan, MX, y(0.925), MZ).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.5, 0.008, 8, 72), violet, MX, y(0.845), MZ).rotation.x = Math.PI / 2;
  // on top: a model of the solar system with the planet you are on picked out
  const top = document.createElement('canvas'); top.width = top.height = 512; const topMap = new THREE.CanvasTexture(top); topMap.colorSpace = THREE.SRGBColorSpace; topMap.anisotropy = 8;
  add(new THREE.CircleGeometry(0.575, 64), lit(0xffffff, { map: topMap }), MX, y(0.922), MZ).rotation.x = -Math.PI / 2;
  const HUES = ['#b9b0a6', '#e8c27a', '#4a9bff', '#e06a3c', '#d9b48a', '#e8d49a', '#9ae8f0', '#4a6aff'];
  function orrery(t) {
    const g = top.getContext('2d'); g.fillStyle = '#05111e'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#ffd56a'; g.beginPath(); g.arc(256, 256, 18, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 8; i++) {
      const r = 44 + i * 27, a = i * 2.3 + t * 0.9 / (1 + i * 0.55), x = 256 + Math.cos(a) * r, z = 256 + Math.sin(a) * r, on = i === turns;
      g.strokeStyle = on ? '#6ff2ff' : 'rgba(111,242,255,0.22)'; g.lineWidth = on ? 4 : 2; g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = HUES[i]; g.beginPath(); g.arc(x, z, on ? 14 : 8, 0, Math.PI * 2); g.fill();
      if (on) { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(x, z, 22 + 3 * Math.sin(t * 5), 0, Math.PI * 2); g.stroke(); }
    }
    topMap.needsUpdate = true;
  }
  // dark glass on the wall behind, two rings around the planet, a little probe going round, and a beam from below
  add(new THREE.CircleGeometry(0.56, 64), gloss, 3.17, y(1.4), MZ).rotation.y = -Math.PI / 2;
  add(new THREE.TorusGeometry(0.57, 0.012, 8, 72), cyan, 3.165, y(1.4), MZ).rotation.y = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.34, 0.1, 0.34, 40, 1, true), add3(0x46e8ff, 0.14), MX, y(1.1), MZ);
  const orbits = [[0.46, 0x46e8ff, 1.3], [0.52, 0x9d7bff, -0.5]].map(([r, color, lean]) => { const g = new THREE.Group(); g.position.set(MX, y(1.46), MZ); g.rotation.set(lean, 0, lean * 0.35); group.add(g); add(new THREE.TorusGeometry(r, 0.005, 6, 80), lit(color), 0, 0, 0, g); const dot = add(new THREE.SphereGeometry(0.022, 12, 10), lit(0xffffff), r, 0, 0, g); return { g, dot, r }; });
  // corners of light around the screen, and eight dots under it
  for (const s of [-1, 1]) for (const v of [-1, 1]) { box(0.012, 0.022, 0.24, cyan, 3.1, y(2.15 + v * 0.57), MZ + s * 0.79); box(0.012, 0.2, 0.022, cyan, 3.1, y(2.15 + v * 0.48), MZ + s * 0.9); }
  let chartT = 0;
  function chart(dt) {
    orbits.forEach(({ dot, r }, i) => { const a = spin * (i ? -0.8 : 1.3); dot.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); });
    chartT -= dt; if (chartT <= 0) { chartT = 0.1; orrery(spin); }
  }
  const loader = new THREE.TextureLoader(), photos = {};
  const photo = (file) => { if (!photos[file]) { const map = loader.load(`textures/${file}`); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; photos[file] = map; } return photos[file]; };
  const world3 = new THREE.Group(); world3.position.set(2.45, y(1.46), -2.9); group.add(world3);
  // lit from within as much as from the room, so the colours stay the true ones
  const skin = (o = {}) => std(0x8a8a8a, 0.9, 0, { emissive: 0xffffff, emissiveIntensity: 0.55, ...o });
  const planetMat = skin(), planet = add(new THREE.SphereGeometry(0.34, 48, 32), planetMat, 0, 0, 0, world3);
  const clouds = add(new THREE.SphereGeometry(0.347, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, alphaMap: null, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, world3);
  const bands = new THREE.RingGeometry(0.42, 0.72, 96, 1), at3 = new THREE.Vector3();   // Saturn's rings: the picture runs from the inner edge to the outer
  for (let i = 0; i < bands.attributes.position.count; i++) { at3.fromBufferAttribute(bands.attributes.position, i); bands.attributes.uv.setXY(i, (at3.length() - 0.42) / 0.3, 0.5); }
  const ring = add(bands, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, world3); ring.rotation.x = -Math.PI / 2;
  function setPlanet() {
    const [name, tilt] = PLANETS[turns], map = photo(`${name.toLowerCase()}.jpg`);
    planetMat.map = planetMat.emissiveMap = map; planetMat.needsUpdate = true;
    clouds.visible = name === 'Earth'; if (clouds.visible) { clouds.material.map = photo('earth_clouds.jpg'); clouds.material.needsUpdate = true; }
    ring.visible = name === 'Saturn'; if (ring.visible) { ring.material.map = photo('saturn_ring.png'); ring.material.needsUpdate = true; }
    world3.rotation.x = -tilt * Math.PI / 180 * 0.9; world3.rotation.z = tilt * Math.PI / 180 * 0.45;
    orrery(0);
  }
  // the radio: the Earth as a hologram over an emitter, rings going out and a voice wave
  screen('radio', -3.14, 2.15, 2.3, Math.PI / 2);
  const RadX = -2.78, RadZ = 2.3;
  soft(0.7, 0.1, 1.5, gloss, -2.8, y(0.88), RadZ, group, 0.045);
  box(0.016, 0.018, 1.42, cyan, -2.445, y(0.9), RadZ); box(0.016, 0.018, 1.42, violet, -2.45, y(0.85), RadZ);
  for (const z of [1.72, 2.88]) { const leg = soft(0.5, 0.84, 0.16, gloss, -2.85, y(0.42), z, group, 0.06); leg.rotation.x = (z - RadZ) * -0.18; box(0.015, 0.74, 0.02, cyan, -2.59, y(0.42), z).rotation.x = (z - RadZ) * -0.18; }
  add(new THREE.CylinderGeometry(0.22, 0.27, 0.07, 40), chrome, RadX, y(0.96), RadZ);
  add(new THREE.TorusGeometry(0.17, 0.012, 8, 48), cyan, RadX, y(1.0), RadZ).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.24, 0.15, 0.38, 40, 1, true), add3(0x46e8ff, 0.1), RadX, y(1.19), RadZ);
  soft(0.04, 0.66, 1.46, gloss, -3.18, y(1.27), RadZ, group, 0.02);   // dark glass behind, so the hologram shows up
  box(0.012, 0.012, 1.3, cyan, -3.152, y(1.56), RadZ);
  const earth = new THREE.Group(); earth.position.set(RadX, y(1.33), RadZ); group.add(earth);
  const globe = add(new THREE.SphereGeometry(0.19, 40, 28), lit(0xc4f4ff, { map: photo('earth.jpg') }), 0, 0, 0, earth);
  add(new THREE.SphereGeometry(0.2, 18, 12), new THREE.MeshBasicMaterial({ color: 0x46e8ff, wireframe: true, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0, 0, earth);
  const waves = [0, 1, 2].map(() => { const m = add(new THREE.TorusGeometry(0.23, 0.007, 6, 48), lit(0x46e8ff, { transparent: true, opacity: 0.5, depthWrite: false }), RadX, y(1.33), RadZ); m.rotation.x = Math.PI / 2; return m; });
  const voice = [];
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) voice.push({ i, m: box(0.022, 1, 0.018, lit(i % 3 ? 0x46e8ff : 0x9d7bff), -2.55, y(0.96), RadZ + s * (0.27 + i * 0.026)) });
  for (const z of [1.66, 2.94]) { rod([-2.95, y(0.93), z], [-2.95, y(1.42), z], 0.012, chrome); soft(0.03, 0.14, 0.03, cyan, -2.95, y(1.47), z, group, 0.012); }
  const lamp = lit(0x1c3b28); add(new THREE.SphereGeometry(0.035, 14, 10), lamp, -2.55, y(0.98), RadZ);
  let talk = 0;
  function radio(dt, t) {
    talk = Math.max(0, talk - dt);
    const busy = call >= 0 || talk > 0;
    globe.rotation.y = t * 0.5; earth.children[1].rotation.y = -t * 0.3; earth.position.y = y(1.33) + Math.sin(t * 2) * 0.015;
    waves.forEach((w, i) => { const f = (t * (busy ? 1.3 : 0.35) + i / 3) % 1; w.scale.setScalar(0.8 + f * (busy ? 1.5 : 0.7)); w.material.opacity = (1 - f) * (busy ? 0.9 : 0.35); });
    for (const { i, m } of voice) { const h = 0.012 + (busy ? 0.17 : 0.035) * Math.abs(Math.sin(t * (busy ? 11 : 2) + i * 0.9) * Math.sin(t * 3.1 + i * 0.37)) * (1 - i / 22); m.scale.y = h; m.position.y = y(0.95) + h / 2; }
  }

  // the gravity runner: a glowing belt under two arches of light, cords to hold you down and a readout in the air
  screen('run', 3.14, 2.15, 2.2, -Math.PI / 2);
  const RX = 2.35, RZ = 2.2;
  const glow = (color, opacity = 1) => lit(color, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const neon = lit(0x35d5ee), halo = glow(0x35d5ee, 0.28), beam = glow(0x7defff, 0.75);
  soft(1.12, 0.1, 2.0, metal(0x1b2130, 0.25, 0.9), RX, y(0.05), RZ, group, 0.05);
  for (const s of [-1, 1]) { box(0.035, 0.03, 1.9, neon, RX + s * 0.5, y(0.11), RZ); box(0.9, 0.03, 0.035, neon, RX, y(0.11), RZ + s * 0.93); }
  const under = add(new THREE.PlaneGeometry(1.5, 2.4), halo, RX, y(0.012), RZ); under.rotation.x = -Math.PI / 2;
  const belt = canvas(128, 256, (g) => { g.fillStyle = '#0a0f18'; g.fillRect(0, 0, 128, 256); g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const v = i * 51.2 + 10; g.beginPath(); g.moveTo(22, v); g.lineTo(64, v + 24); g.lineTo(106, v); g.stroke(); } });
  belt.wrapS = belt.wrapT = THREE.RepeatWrapping;
  const beltMat = lit(0x35d5ee, { map: belt }); add(new THREE.PlaneGeometry(0.8, 1.76), beltMat, RX, y(0.103), RZ).rotation.x = -Math.PI / 2;
  // two slim arches of the same height, thin enough to see him through
  for (const [dz, tall] of [[0.84, 2.95], [-0.84, 2.95]]) {
    const arch = new THREE.Group(); arch.position.set(RX, y(0.08), RZ + dz); arch.scale.y = tall; group.add(arch);
    add(new THREE.TorusGeometry(0.66, 0.018, 10, 56, Math.PI), metal(0xdfe6ee, 0.2, 1), 0, 0, 0, arch);
    add(new THREE.TorusGeometry(0.635, 0.009, 8, 56, Math.PI), neon, 0, 0, 0, arch);
  }
  const rings = [0, 1, 2].map(() => { const m = add(new THREE.TorusGeometry(0.64, 0.006, 6, 56, Math.PI), glow(0x35d5ee, 0.6), RX, y(0.08), RZ); m.scale.y = 2.9; m.visible = false; return m; });
  const cords = [-1, 1].map((s) => { const m = rod([RX + s * 0.46, y(0.12), RZ], [RX + s * 0.3, y(1.08), RZ], 0.016, beam); m.visible = false; return m; });
  const N = 46, seeds = Array.from({ length: N }, () => [(Math.random() - 0.5) * 1.2, 0.2 + Math.random() * 1.9, Math.random()]);
  const streakAt = new Float32Array(N * 6), streakGeo = new THREE.BufferGeometry(); streakGeo.setAttribute('position', new THREE.BufferAttribute(streakAt, 3));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); streaks.visible = false; streaks.frustumCulled = false; group.add(streaks);
  const hud = document.createElement('canvas'); hud.width = 512; hud.height = 224; const hudMap = new THREE.CanvasTexture(hud); hudMap.colorSpace = THREE.SRGBColorSpace;
  for (const [ry, dz] of [[Math.PI, 0], [0, 0.004]]) add(new THREE.PlaneGeometry(1.12, 0.49), lit(0xffffff, { map: hudMap, transparent: true, depthWrite: false }), RX, y(2.58), RZ + 0.86 + dz).rotation.y = ry;
  function readout() {
    const g = hud.getContext('2d'); g.clearRect(0, 0, 512, 224); g.fillStyle = 'rgba(6, 30, 48, 0.82)'; g.fillRect(0, 0, 512, 224);
    g.strokeStyle = '#6ff2ff'; g.lineWidth = 5; g.strokeRect(3, 3, 506, 218); g.textAlign = 'center';
    if (!running) { g.fillStyle = '#6ff2ff'; g.font = "700 54px 'Space Grotesk', Arial"; g.fillText('GRAVITY RUNNER', 256, 100); g.fillStyle = '#eafaff'; g.font = "500 36px 'Space Grotesk', Arial"; g.fillText('press E to start', 256, 164); }
    else {
      g.fillStyle = '#eafaff'; g.font = "700 92px 'Space Grotesk', Arial"; g.fillText(speed.toFixed(1), 138, 112); g.fillText(String(Math.round(gone)), 374, 112);
      g.fillStyle = '#6ff2ff'; g.font = "600 30px 'Space Grotesk', Arial"; g.fillText('km/h', 138, 152); g.fillText('metres', 374, 152);
      for (let i = 0; i < 20; i++) { g.fillStyle = i < speed ? `hsl(${190 + i * 10}, 90%, 62%)` : 'rgba(111,242,255,0.16)'; g.fillRect(36 + i * 22, 176, 16, 24); }
    }
    hudMap.needsUpdate = true;
  }
  const tone = new THREE.Color();
  function runner(dt, boost) {
    speed += ((running ? (boost ? 18 : 8) : 0) - speed) * Math.min(1, dt * (running ? 1.4 : 3));
    const k = Math.max(0, Math.min(1, (speed - 6) / 12)), moving = speed > 0.4;
    tone.setHSL((0.52 + 0.56 * k) % 1, 0.95, 0.6); for (const m of [neon, halo, beam, beltMat, streaks.material]) m.color.copy(tone);
    halo.opacity = 0.16 + (running ? 0.2 : 0.06) * (1 + Math.sin(spin * (running ? 7 : 2)));
    belt.offset.y += dt * speed / 3.6 / 0.88;
    for (const m of cords) m.visible = running;
    streaks.visible = moving; streaks.material.opacity = Math.min(0.8, speed / 16);
    rings.forEach((m, i) => {
      const f = (gone * 0.45 + i / 3) % 1; m.visible = moving; m.position.z = RZ + 0.82 - 1.64 * f; m.material.color.copy(tone); m.material.opacity = 0.45 * Math.sin(f * Math.PI);
    });
    if (moving) {
      for (let i = 0; i < N; i++) {
        const [dx, h, off] = seeds[i], z = RZ + 1.0 - ((off + gone * 0.55) % 1) * 2.0, x = RX + (Math.abs(dx) < 0.3 ? dx + Math.sign(dx || 1) * 0.3 : dx);
        streakAt.set([x, y(h), z, x, y(h), z + 0.03 + speed * 0.022], i * 6);
      }
      streakGeo.attributes.position.needsUpdate = true;
    }
    if (running) gone += speed / 3.6 * dt;
    drawn -= dt; if (drawn <= 0) { drawn = 0.2; readout(); }
    if (running && gone >= mark) { const m = mark; mark += 50; return `${m} metres! Keep going.`; }
    return null;
  }

  screens.lab('ROCK LAB', 'Bring samples from outside and study them here.');
  screens.map('PLANET MAP', 'Turn the map to visit each planet in order.');
  screens.radio('RADIO', 'Call the Earth. A signal takes about 1.3 seconds to get there.');
  screens.run('TREADMILL', 'Keep your muscles and bones strong.');

  // ----- where you may walk
  const c = Math.cos(face), s = Math.sin(face);
  const local = (x, z) => [(x - at.x) * c - (z - at.z) * s, (x - at.x) * s + (z - at.z) * c];
  const world = (lx, lz) => ({ x: at.x + lx * c + lz * s, z: at.z - lx * s + lz * c });
  const onRamp = (lx, lz) => Math.abs(lx) < 1.15 && lz > FRONT && lz < END;
  const rampY = (lz) => ground + DECK * Math.max(0, Math.min(1, (END - lz) / (END - HINGE)));
  const inRoom = (lx, lz) => Math.abs(lx) < WIDE && lz > BACK && lz <= FRONT;
  const hull = (lx, lz) => Math.abs(lx) < 4.75 && lz > -5.5 && lz < 4.5;
  const things = (lx, lz) => lz < -4.3 || (Math.abs(lz + 3.8) < 0.5 && Math.abs(Math.abs(lx) - 1.35) < 0.5)   // the desk and the seats
    || (lx < -2.3 && (Math.abs(lz + 2.8) < 1.1 || Math.abs(lz - 2.3) < 0.95)) || Math.hypot(lx - 2.45, lz + 2.9) < 0.75;
  const aboard = (yy) => yy > ground + DECK - 0.35;

  let sample = 0, call = -1, calls = 0, turns = 2, spin = 0, running = false, speed = 0, gone = 0, mark = 50, drawn = 0;
  setPlanet(); readout();
  return {
    group, world, door: (k) => { door.rotation.x = k * OPEN; },
    // may you not stand here? yy is the height of your feet now
    blocks(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onRamp(lx, lz)) return rampY(lz) - yy > 0.35;
      if (!hull(lx, lz)) return false;
      return aboard(yy) ? !inRoom(lx, lz) || things(lx, lz) : true;
    },
    // the height of the ramp or the cabin floor under you, or null when you are on neither
    floor(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onRamp(lx, lz) && rampY(lz) - yy <= 0.35) return rampY(lz);
      return inRoom(lx, lz) && aboard(yy) ? ground + DECK : null;
    },
    inside(x, z, yy) { const [lx, lz] = local(x, z); return inRoom(lx, lz) && aboard(yy); },
    // keep the camera that follows you out of the walls
    camera(camera, me, yy) {
      const [px, pz] = local(me.x, me.z), indoors = inRoom(px, pz) && aboard(yy), climbing = onRamp(px, pz) && yy > ground + 0.1;
      let [lx, lz] = local(camera.position.x, camera.position.z);
      if (indoors || (climbing && lz < FRONT + 0.3)) {
        const wide = indoors ? 2.95 : 1.0;
        lx = Math.max(-wide, Math.min(wide, lx)); lz = Math.max(-4.9, Math.min(4.05, lz));
        const p = world(lx, lz); camera.position.set(p.x, Math.min(ground + DECK + 2.95, Math.max(camera.position.y, ground + DECK + 1.9)), p.z);
        const ahead = 0.8; camera.lookAt(me.x - Math.sin(me.yaw) * ahead, yy + 1.25 + Math.sin(me.pitch) * 2.5, me.z - Math.cos(me.yaw) * ahead);
      } else if (hull(lx, lz) && camera.position.y < ground + DECK + 3.8) {
        const cx = camera.position.x, cz = camera.position.z;
        for (let f = 0.9; f > 0.15; f -= 0.08) { const x = me.x + (cx - me.x) * f, z = me.z + (cz - me.z) * f; if (!hull(...local(x, z))) { camera.position.x = x; camera.position.z = z; break; } camera.position.x = x; camera.position.z = z; }
      }
    },
    // the thing you are standing at, if any
    near(me, yy) {
      const [lx, lz] = local(me.x, me.z);
      if (!inRoom(lx, lz) || !aboard(yy)) return null;
      return STATIONS.find((n) => Math.hypot(lx - n.x, lz - n.z) < 0.95) || null;
    },
    spot(n) { const p = world(n.x, n.z); return { x: p.x, z: p.z, heading: face + n.face }; },
    get running() { return running; },
    get pace() { return speed / 3.6; },   // metres a second
    stopRunning() { running = false; },
    // use it. found: how many rock samples you have picked up. Returns what to tell you
    use(n, found) {
      if (n.id === 'lab') {
        if (!found) { screens.lab('ROCK LAB', 'No samples yet. Look for the purple lights outside.'); return 'Find a rock sample outside first: look for the purple lights.'; }
        const [name, fact] = SAMPLES[sample % Math.min(found, SAMPLES.length)];
        screens.lab(name.toUpperCase(), fact); sample++; return `${name}: ${fact}`;
      }
      if (n.id === 'map') { turns = (turns + 1) % PLANETS.length; setPlanet(); const [name, , fact] = PLANETS[turns]; screens.map(name.toUpperCase(), fact); return `${name}: ${fact}`; }
      if (n.id === 'radio') { if (call >= 0) return 'Still waiting for the reply…'; call = 0; screens.radio('CALLING EARTH', 'Sending your message…'); return 'Calling the Earth…'; }
      running = !running; if (running) { gone = 0; mark = 50; }
      screens.run(running ? 'GRAVITY RUNNER' : 'WELL DONE', running ? 'On the space station, astronauts wear a harness with elastic cords to stay on the belt.' : `You ran ${Math.round(gone)} metres. Keep your muscles and bones strong.`);
      return running ? 'Running! Hold Space or BOOST to sprint. Press E to stop.' : `Good workout: ${Math.round(gone)} metres.`;
    },
    // returns something to tell you when there is news: the Earth's answer, or how far you have run
    update(t, dt, boost) {
      spin += dt; rock.rotation.y = spin * 1.1; planet.rotation.y = spin * 0.45; clouds.rotation.y = spin * 0.58; chart(dt);
      const news = runner(dt, boost); deck(dt, spin); radio(dt, spin);
      lamp.color.setHex(call >= 0 && spin % 0.4 < 0.2 ? 0x8dff9e : 0x1c3b28);
      if (call < 0) return news;
      call += dt;
      if (call < 2.6) return news;   // there and back
      call = -1; talk = 4; const reply = REPLIES[calls++ % REPLIES.length]; screens.radio('EARTH SAYS', reply); return `Earth: ${reply}`;
    },
  };
}
