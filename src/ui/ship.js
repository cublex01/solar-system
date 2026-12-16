// The big ship that stays on the Moon (imaginary): a hull you can walk into by the door that folds down into a ramp,
// windows you can look out of, and things to do inside. The facts on its screens are real.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DECK = 1.35;                 // the cabin floor above the ground
const LONG = 2.9, HINGE = 4.44, END = 7.0, OPEN = Math.acos(-DECK / LONG);   // the door: its length, hinge, where its tip lands
const WIDE = 2.75, BACK = -4.8, FRONT = 4.2;   // how far you can walk inside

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
  { id: 'fly', x: 0, z: -3.55, face: Math.PI, prompt: 'Take off' },
  { id: 'lab', x: -2.05, z: -2.8, face: -Math.PI / 2, prompt: 'Study a rock sample' },
  { id: 'map', x: 1.55, z: -2.9, face: Math.PI / 2, prompt: 'Turn the planet map' },
  { id: 'radio', x: -2.05, z: 2.3, face: -Math.PI / 2, prompt: 'Radio the Earth' },
  { id: 'run', x: 2.35, z: 2.2, face: 0, prompt: 'Run on the treadmill' },
];

export function createShip(env, at, ground, face) {
  const group = new THREE.Group(); group.position.set(at.x, ground, at.z); group.rotation.y = face;
  const metal = (color, r, m, o = {}) => std(color, r, m, { envMap: env, envMapIntensity: 0.9, ...o });
  const white = metal(0xe4e8ee, 0.38, 0.35, { emissive: 0x39404c, emissiveIntensity: 0.35 }), grey = metal(0x7d8794, 0.42, 0.7, { emissive: 0x20262f, emissiveIntensity: 0.4 }), dark = metal(0x2b313b, 0.5, 0.6), chrome = metal(0xdfe6ee, 0.16, 1), gold = metal(0xd9a441, 0.32, 1, { flatShading: true });
  const green = lit(0x7dffa0);
  const add = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const soft = (w, h, d, mat, x, y, z, parent, r = 0.08) => add(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent);
  const rod = (a, b, r, mat, parent = group) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), m = add(new THREE.CylinderGeometry(r, r, d.length(), 14), mat, 0, 0, 0, parent);
    m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
  };
  const y = (h) => DECK + h;   // height above the cabin floor

  // ----- what the skin is made of: riveted panels, crinkled gold foil, heat-stained engine metal
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tiled = (w, h, draw, rx = 1, ry = 1) => { const map = canvas(w, h, draw); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(rx, ry); return map; };
  const plating = (g, W, H) => {
    g.fillStyle = '#e9edf2'; g.fillRect(0, 0, W, H);
    const cuts = [0, H * 0.34, H * 0.67, H];
    for (let r = 0; r < 3; r++) {
      const split = W * (r === 1 ? 0.3 : 0.64);
      for (const [x0, x1] of [[0, split], [split, W]]) { const v = 232 + Math.floor(rnd() * 14); g.fillStyle = `rgb(${v},${v + 3},${v + 8})`; g.fillRect(x0 + 2, cuts[r] + 2, x1 - x0 - 4, cuts[r + 1] - cuts[r] - 4); }
      g.fillStyle = '#b9c0ca'; g.fillRect(split - 1, cuts[r], 2, cuts[r + 1] - cuts[r]); g.fillRect(0, cuts[r] - 1, W, 2);
      g.fillStyle = '#9aa3b0'; for (let x = 12; x < W; x += 34) { g.beginPath(); g.arc(x, cuts[r] + 11, 2.6, 0, Math.PI * 2); g.fill(); }
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(70,66,62,${0.03 + rnd() * 0.06})`; g.fillRect(rnd() * W, cuts[r] + 3, 2 + rnd() * 5, 30 + rnd() * 90); }   // streaks of dust
    }
  };
  const panels = tiled(512, 512, plating), tube = tiled(512, 512, plating, 2, 3);
  const creases = tiled(256, 256, (g, W) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 260; i++) { const x = rnd() * W, z = rnd() * W, v = Math.floor(60 + rnd() * 150); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(x, z); g.lineTo(x + (rnd() - 0.5) * 60, z + (rnd() - 0.5) * 60); g.lineTo(x + (rnd() - 0.5) * 60, z + (rnd() - 0.5) * 60); g.fill(); }
  }, 1.6, 1.6); creases.colorSpace = THREE.NoColorSpace;
  const heat = tiled(64, 256, (g, W, H) => {   // the top of the picture is the narrow end of the bell
    const tint = g.createLinearGradient(0, 0, 0, H); for (const [at, colour] of [[0, '#8d8f94'], [0.35, '#6d655c'], [0.62, '#8a5f38'], [0.8, '#4a3a55'], [0.92, '#2c3a55'], [1, '#1d1c1e']]) tint.addColorStop(at, colour);
    g.fillStyle = tint; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,0.28)'; for (let v = 6; v < H; v += 13) g.fillRect(0, v, W, 3);
  });
  const tank = metal(0xffffff, 0.42, 0.45, { map: tube, bumpMap: tube, bumpScale: 1.5, emissive: 0x2a313c, emissiveMap: tube, emissiveIntensity: 0.9 });
  const foil = metal(0xe0ac48, 0.3, 1, { bumpMap: creases, bumpScale: 3 });
  const bellOut = metal(0xffffff, 0.34, 0.9, { map: heat }), bellIn = metal(0x6a5a4c, 0.55, 0.8, { map: heat, side: THREE.BackSide }), soot = std(0x0b0b0d, 0.95, 0.1), glass = metal(0x9fc4dd, 0.03, 1, { transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.8 });
  // an engine bell, its mouth at the bottom of its own shape; `lay` turns it on its side (1 fires to the front end, -1 to the back)
  function bell(x, yy, z, mouth, throat, len, lay, parent = group) {
    const g = new THREE.Group(); g.position.set(x, yy, z); if (lay) g.rotation.x = (lay === -1 ? -1 : 1) * Math.PI / 2; parent.add(g);
    const shape = Array.from({ length: 15 }, (_, i) => { const k = i / 14; return new THREE.Vector2(mouth - (mouth - throat) * Math.pow(k, 0.55), -len / 2 + len * k); });
    const curve = new THREE.LatheGeometry(shape, 40);
    add(curve, bellOut, 0, 0, 0, g); add(curve, bellIn, 0, 0, 0, g).scale.set(0.95, 1, 0.95);
    add(new THREE.TorusGeometry(mouth, mouth * 0.045, 8, 48), chrome, 0, -len / 2, 0, g).rotation.x = Math.PI / 2;
    for (const [k, r] of [[0.96, 0.3], [0.74, 0.16]]) add(new THREE.TorusGeometry(mouth - (mouth - throat) * Math.pow(k, 0.55), throat * r, 10, 40), k > 0.9 ? chrome : dark, 0, -len / 2 + len * k, 0, g).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(throat, 28), soot, 0, len / 2 - 0.02, 0, g).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.4; rod([Math.cos(a) * throat * 1.25, len / 2 + 0.06, Math.sin(a) * throat * 1.25], [Math.cos(a) * mouth * 0.66, len * 0.02, Math.sin(a) * mouth * 0.66], mouth * 0.028, chrome, g); }
    return g;
  }
  const bolts = (r, z, x, yy, n = 16) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; add(new THREE.SphereGeometry(0.022, 8, 6), chrome, x + Math.cos(a) * r, yy + Math.sin(a) * r, z); } };

  // ----- the floor and the roof
  const plates = canvas(256, 256, (g, W) => {
    g.fillStyle = '#6d737c'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.save(); g.translate(16 + i * 32, 16 + j * 32); g.rotate((i + j) % 2 ? 0.7 : -0.7); g.fillStyle = '#9aa1ab'; g.fillRect(-11, -3, 22, 5); g.fillStyle = '#474d56'; g.fillRect(-11, 2, 22, 2); g.restore(); }
    g.strokeStyle = '#3b4049'; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, W - 4);
  });
  plates.wrapS = plates.wrapT = THREE.RepeatWrapping; plates.repeat.set(6, 9);
  box(6.6, 0.08, 9.7, grey, 0, y(-0.04), -0.4);
  const floor = add(new THREE.PlaneGeometry(6.4, 9.2), std(0xffffff, 0.75, 0.3, { map: plates, emissive: 0x14171c, emissiveIntensity: 0.5 }), 0, y(0.004), -0.4); floor.rotation.x = -Math.PI / 2;
  box(6.88, 0.3, 9.7, white, 0, y(3.45), -0.4);
  // ----- the sides
  for (const s of [-1, 1]) {
    const x = s * 3.32;
    box(0.24, 3.3, 9.7, white, x, y(1.65), -0.4);
    soft(0.62, 0.62, 9.5, white, s * 3.12, y(3.38), -0.4, group, 0.2).rotation.z = s * Math.PI / 4;
    // legs splayed well out: hip, knee and a clawed foot
    for (const z of [-3.6, 2.8]) {
      const hip = [s * 3.2, y(-0.35), z], knee = [s * 4.85, y(-0.2), z], foot = [s * 5.75, 0.26, z];
      rod([s * 2.0, y(-0.45), z], hip, 0.24, dark); soft(1.5, 0.16, 1.1, dark, s * 3.7, y(0.02), z, group, 0.04); rod(hip, knee, 0.2, dark); rod(knee, foot, 0.13, grey); rod([s * 3.2, y(0.5), z], [s * 4.7, y(-0.15), z], 0.08, chrome);
      for (const k of [-0.45, 0.45]) rod([s * 3.2, y(-0.55), z + k], knee, 0.07, dark);
      for (const [at, r] of [[hip, 0.28], [knee, 0.25], [foot, 0.18]]) { add(new THREE.SphereGeometry(r, 20, 14), dark, ...at); add(new THREE.SphereGeometry(r * 0.36, 10, 8), lit(0xa066ff), at[0], at[1], at[2] + r * 0.93); }
      soft(0.85, 0.16, 1.0, dark, s * 5.85, 0.1, z, group, 0.05);
      for (const k of [-0.34, 0, 0.34]) soft(0.62, 0.11, 0.2, grey, s * 6.45, 0.07, z + k, group, 0.03);
    }
  }
  // ----- the back: the flight deck's wide window
  box(1.2, 3.3, 0.24, white, -2.8, y(1.65), -5.12); box(1.2, 3.3, 0.24, white, 2.8, y(1.65), -5.12);
  box(4.4, 0.75, 0.24, white, 0, y(0.375), -5.12); box(4.4, 0.5, 0.24, white, 0, y(3.05), -5.12);
  for (const h of [0.75, 2.8]) box(4.5, 0.16, 0.34, dark, 0, y(h), -5.12);
  for (const x of [-2.2, -0.95, 0.95, 2.2]) box(0.16, 2.1, 0.34, dark, x, y(1.775), -5.12);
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
  for (const x of [-1.6, 1.6]) for (const z of [-2.6, 1.6]) { add(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 28), dark, x, y(-0.86), z); bell(x, 0.55, z, 0.45, 0.17, 0.55, false); }

  const gloss = metal(0x141a27, 0.12, 0.95);
  // ----- inside: the flight deck
  const add3 = (color, opacity = 1) => lit(color, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cyan = lit(0x46e8ff), violet = lit(0x9d7bff);
  const desk = new THREE.Group(); desk.position.set(0, y(0.9), -4.6); desk.rotation.x = 0.32; group.add(desk);
  const steel = metal(0x6b737f, 0.4, 0.8, { emissive: 0x151a21 }), black = metal(0x14171d, 0.45, 0.6), leather = metal(0x4a372c, 0.7, 0.15, { emissive: 0x140d09 });
  const red = lit(0xff3b4e), blue = lit(0x3b7bff);
  soft(3.7, 0.09, 0.8, steel, 0, 0, 0, desk, 0.03);
  box(3.66, 0.03, 0.03, chrome, 0, 0.02, 0.41, desk);
  // the instruments: every screen is a little picture that moves
  const screenAt = [];
  const instrument = (kind, w, h, x, yy, z, ry, rx, parent = group) => {
    const c = document.createElement('canvas'); c.width = Math.round(256 * w / h); c.height = 256; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const g = new THREE.Group(); g.position.set(x, yy, z); g.rotation.set(rx, ry, 0, 'YXZ'); parent.add(g);
    soft(w + 0.08, h + 0.08, 0.06, black, 0, 0, -0.035, g, 0.025);
    add(new THREE.PlaneGeometry(w, h), lit(0xffffff, { map }), 0, 0, 0.001, g);
    screenAt.push({ kind, c, map });
  };
  instrument('rings', 0.62, 0.46, -0.78, y(1.3), -4.98, 0.2, -0.12);
  instrument('target', 0.66, 0.6, 0, y(1.4), -5.0, 0, -0.12);
  instrument('sweep', 0.62, 0.46, 0.78, y(1.3), -4.98, -0.2, -0.12);
  instrument('grid', 0.98, 0.26, 0, y(1.06), -4.78, 0, -0.45);
  for (const s of [-1, 1]) instrument('bars', 0.56, 0.3, s * 1.42, y(1.1), -4.8, -s * 0.45, -0.55);
  // keyboard, throttles, sticks and button boards
  soft(0.86, 0.035, 0.26, black, 0, 0.065, 0.1, desk, 0.012);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 13; i++) box(0.048, 0.018, 0.04, steel, -0.36 + i * 0.06, 0.09, 0.02 + row * 0.052, desk);
  const keys = [];
  for (const s of [-1, 1]) {
    soft(0.34, 0.07, 0.22, black, s * 0.82, 0.07, -0.02, desk, 0.02);
    for (let i = 0; i < 4; i++) { const x = s * (0.71 + i * 0.075); rod([x, 0.08, 0.02], [x, 0.26, -0.06 + (i % 2) * 0.03], 0.012, chrome, desk); soft(0.055, 0.05, 0.08, black, x, 0.28, -0.07 + (i % 2) * 0.03, desk, 0.015); }
    add(new THREE.CylinderGeometry(0.085, 0.11, 0.06, 24), black, s * 0.58, 0.075, 0.2, desk);
    rod([s * 0.58, 0.08, 0.2], [s * 0.58, 0.34, 0.24], 0.022, black, desk); soft(0.06, 0.13, 0.065, black, s * 0.58, 0.36, 0.245, desk, 0.022); add(new THREE.SphereGeometry(0.018, 10, 8), red, s * 0.58, 0.43, 0.25, desk);
    soft(0.62, 0.035, 0.34, black, s * 1.45, 0.062, 0.14, desk, 0.012);
    add(new THREE.CylinderGeometry(0.075, 0.085, 0.03, 28), steel, s * 1.25, 0.09, 0.16, desk);
    add(new THREE.SphereGeometry(0.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), red, s * 1.25, 0.1, 0.16, desk);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { const m = lit(0xff3b4e); add(new THREE.CylinderGeometry(0.024, 0.026, 0.025, 14), m, s * (1.42 + i * 0.08), 0.09, 0.05 + row * 0.09, desk); keys.push({ m, k: i * 1.7 + row * 2.3 + s, warm: (i + row) % 2 }); }
    // the side console, wrapping round
    const wing = new THREE.Group(); wing.position.set(s * 2.42, y(0), -4.12); wing.rotation.y = -s * 0.85; group.add(wing);
    soft(1.15, 0.1, 0.62, steel, 0, 0.9, 0, wing, 0.03).rotation.x = 0.22;
    soft(1.05, 0.82, 0.34, black, 0, 0.42, -0.14, wing, 0.05);
    box(1.0, 0.025, 0.02, blue, 0, 0.62, 0.04, wing);
    instrument('bars', 0.62, 0.34, -0.18 * s, 1.06, -0.1, 0, -0.75, wing);
    for (let i = 0; i < 9; i++) box(0.04, 0.05, 0.04, i % 3 ? steel : red, s * (0.22 + (i % 3) * 0.09), 0.97 - Math.floor(i / 3) * 0.022, -0.06 + Math.floor(i / 3) * 0.1, wing);
  }
  // under the desk: two slanted pylons with a line of light
  for (const s of [-1, 1]) { const leg = soft(0.55, 0.92, 0.3, black, s * 1.15, y(0.43), -4.78, group, 0.08); leg.rotation.z = s * 0.16; box(0.03, 0.8, 0.02, blue, s * 1.15, y(0.43), -4.62).rotation.z = s * 0.16; }
  soft(1.5, 0.5, 0.2, black, 0, y(0.55), -4.88, group, 0.08);
  for (const x of [-1.35, 1.35]) {   // the crew chairs: brown leather in a dark frame, on a star foot
    const seat = new THREE.Group(); seat.position.set(x, y(0), -3.95); group.add(seat);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; rod([0, 0.09, 0], [Math.sin(a) * 0.36, 0.03, Math.cos(a) * 0.36], 0.028, chrome, seat); add(new THREE.SphereGeometry(0.032, 10, 8), black, Math.sin(a) * 0.36, 0.033, Math.cos(a) * 0.36, seat); }
    add(new THREE.CylinderGeometry(0.045, 0.065, 0.34, 20), chrome, 0, 0.25, 0, seat);
    soft(0.6, 0.09, 0.56, black, 0, 0.44, 0, seat, 0.03); soft(0.5, 0.09, 0.46, leather, 0, 0.52, -0.02, seat, 0.04);
    const back = new THREE.Group(); back.position.set(0, 0.52, 0.27); back.rotation.x = 0.13; seat.add(back);
    soft(0.54, 0.82, 0.09, black, 0, 0.42, 0.03, back, 0.04); soft(0.34, 0.64, 0.08, leather, 0, 0.38, -0.045, back, 0.035);
    soft(0.32, 0.2, 0.12, leather, 0, 0.94, 0.01, back, 0.05);
    for (const s of [-1, 1]) {
      soft(0.09, 0.66, 0.16, black, s * 0.28, 0.42, -0.02, back, 0.035).rotation.y = s * 0.3;
      soft(0.09, 0.06, 0.4, black, s * 0.33, 0.7, -0.02, seat, 0.025); rod([s * 0.31, 0.48, 0.1], [s * 0.33, 0.68, 0.1], 0.02, chrome, seat);
    }
  }
  let redraw = 0;
  function paint3(g, W, H, kind, t) {
    g.fillStyle = '#070d1c'; g.fillRect(0, 0, W, H); g.lineWidth = 5;
    const cx = W / 2, cy = H / 2, circle = (x, yy, r, colour, fill) => { g.beginPath(); g.arc(x, yy, r, 0, Math.PI * 2); if (fill) { g.fillStyle = colour; g.fill(); } else { g.strokeStyle = colour; g.stroke(); } };
    if (kind === 'target') {
      for (const r of [108, 74]) circle(cx, cy, r, '#2f7bff'); g.strokeStyle = '#d8e8ff'; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, 92, t, t + 4.1); g.stroke();
      g.lineWidth = 5; circle(cx, cy, 30, '#ff4152'); g.strokeStyle = '#ff4152'; g.beginPath(); g.moveTo(cx - 48, cy); g.lineTo(cx + 48, cy); g.moveTo(cx, cy - 48); g.lineTo(cx, cy + 48); g.stroke();
    } else if (kind === 'sweep') {
      for (const r of [100, 70, 40]) circle(cx, cy, r, '#2f6dff');
      const a = t * 1.6; g.fillStyle = 'rgba(90,160,255,0.45)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 100, a - 0.8, a); g.fill();
      for (const [r, o] of [[55, 1], [82, 3.6]]) circle(cx + Math.cos(o) * r, cy + Math.sin(o) * r, 6, '#bfe0ff', true);
    } else if (kind === 'rings') {
      for (const [r, o] of [[56, 1], [38, -1.6], [20, 2.4]]) { g.strokeStyle = '#ff3b4e'; g.setLineDash([14, 9]); g.lineDashOffset = t * 30 * o; g.beginPath(); g.arc(80, 90, r, 0, Math.PI * 2); g.stroke(); } g.setLineDash([]);
      g.strokeStyle = '#eef4ff'; g.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2; g.lineTo(W - 90 + Math.cos(a) * 36, 70 + Math.sin(a) * 36); } g.stroke();
      g.fillStyle = '#3b7bff'; for (let i = 0; i < 9; i++) g.fillRect(34 + i * 32, 176, 12, 24 + 44 * Math.abs(Math.sin(t + i)));
    } else if (kind === 'grid') {
      g.strokeStyle = '#8a2440'; g.lineWidth = 3; for (let x = W * 0.58; x <= W - 30; x += 40) { g.beginPath(); g.moveTo(x, 24); g.lineTo(x, H - 24); g.stroke(); } for (let yy = 24; yy <= H - 24; yy += 40) { g.beginPath(); g.moveTo(W * 0.58, yy); g.lineTo(W - 30, yy); g.stroke(); }
      circle(W * 0.77, cy, 34 + 10 * Math.sin(t * 3), '#ff3b4e'); g.lineWidth = 6; circle(120, cy, 66, '#ff3b4e'); circle(120, cy, 30 + 8 * Math.sin(t * 2), '#ff3b4e', true); circle(300, cy, 50, '#3b7bff');
      g.fillStyle = '#e9f2ff'; g.font = "700 40px 'Space Grotesk', Arial"; g.fillText('SHIP STATUS', 390, 60); g.fillStyle = '#3b7bff'; for (let i = 0; i < 4; i++) g.fillRect(390, 90 + i * 36, 70 + 130 * Math.abs(Math.sin(t * 0.7 + i)), 16);
    } else {
      g.strokeStyle = '#46a0ff'; g.lineWidth = 6; g.beginPath(); for (let x = 16; x < W * 0.48; x += 14) g.lineTo(x, 90 + 40 * Math.sin(x * 0.09 + t * 2) * Math.sin(x * 0.031)); g.stroke();
      for (let i = 0; i < 7; i++) { const h = 30 + 150 * Math.abs(Math.sin(t * 0.9 + i * 0.8)); g.fillStyle = '#3b8bff'; g.fillRect(W * 0.54 + i * 29, H - 24 - h, 18, h); }
      g.fillStyle = '#7fb6ff'; for (let i = 0; i < 3; i++) g.fillRect(16, 180 + i * 22, 90 + 60 * ((i * 7) % 3) / 2, 9);
    }
  }
  function deck(dt, t) {
    keys.forEach(({ m, k, warm }) => { const v = 0.5 + 0.5 * Math.sin(t * 2.4 - k); m.color.setHSL(warm ? 0.98 : 0.6, 0.9, 0.22 + 0.4 * v); });
    redraw -= dt; if (redraw > 0) return; redraw = 0.12;
    for (const { kind, c, map } of screenAt) { paint3(c.getContext('2d'), c.width, c.height, kind, t); map.needsUpdate = true; }
  }
  // glass in the windows
  add(new THREE.PlaneGeometry(4.4, 2.05), glass, 0, y(1.775), -5.12).rotation.y = Math.PI;
  const engineGlow = lit(0xa066ff), smoke = metal(0x2c5f7a, 0.04, 1, { transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.4 });
  // ----- outside she is a dark gunboat: a long angled cockpit nose, two great turbines on short wings, missile racks
  // and guns
  // a smooth body through a row of cross sections [z, half width, bottom, top], with the corners cut off
  const loft = (cuts, mat) => {
    const ring = ([z, w, lo, hi]) => { const cx = w * 0.3, cy = (hi - lo) * 0.3; return [[-w + cx, lo], [w - cx, lo], [w, lo + cy], [w, hi - cy], [w - cx, hi], [-w + cx, hi], [-w, hi - cy], [-w, lo + cy]].map(([x, h]) => [x, y(h), z]); };
    const rings = cuts.map(ring), at = [], uv = [];
    const tri = (...ps) => ps.forEach(([x, h, z]) => { at.push(x, h, z); uv.push((x + z) / 3.6, h / 3.6); });
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < 8; j++) { const a = rings[i][j], b = rings[i][(j + 1) % 8], c = rings[i + 1][(j + 1) % 8], d = rings[i + 1][j]; tri(a, b, c); tri(a, c, d); }
    for (const r of [rings[0], rings[rings.length - 1]]) for (let j = 1; j < 7; j++) tri(r[0], r[j], r[j + 1]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    return add(geo, mat, 0, 0, 0);
  };
  const plate = metal(0x5a5d63, 0.46, 0.72, { map: panels, envMapIntensity: 0.75, emissive: 0x1d1e20, emissiveMap: panels, emissiveIntensity: 0.8, side: THREE.DoubleSide, flatShading: true });
  const belly = metal(0x393c42, 0.55, 0.7, { side: THREE.DoubleSide, flatShading: true }), paint = metal(0x777b82, 0.42, 0.75, { envMapIntensity: 0.75, emissive: 0x151617, side: THREE.DoubleSide, flatShading: true });
  const copper = metal(0xb8774a, 0.3, 1, { emissive: 0x2a140a });
  // the nose: a long wedge, its chin climbing steeply to a blunt tip
  loft([[-5.14, 3.3, -0.55, 0.68], [-7.6, 2.5, -0.05, 0.95], [-9.8, 1.15, 0.85, 1.2]], plate);
  loft([[-5.14, 3.34, -0.95, -0.55], [-7.6, 2.54, -0.4, -0.05], [-9.8, 1.17, 0.62, 0.85]], belly);
  rod([0, y(-0.3), -7.7], [0, 0.12, -8.3], 0.14, grey); soft(0.9, 0.14, 0.7, belly, 0, 0.09, -8.4, group, 0.05);   // the nose leg
  loft([[-6.0, 2.0, 3.25, 3.55], [-5.14, 3.42, 2.83, 4.2]], plate);                                              // the brow over the windows
  // the body, widest high up and drawing in to a keel that is lowest towards the back: each cut is [z, then the keel
  // edge, the lower edge, the shoulder and the roof as distance out and height]
  const seam = lit(0x3c3f45);
  const panels2 = (a0, a1, b1, b0, lift) => {   // staggered plate seams across one flat face
    const mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
    const at = (u, v) => { const [x, h, z] = mix(mix(a0, a1, u), mix(b0, b1, u), v); return [x + Math.sign(x) * lift, y(h), z]; };
    for (const u of [0.34, 0.68]) rod(at(u, 0), at(u, 1), 0.014, seam);
    [[0, 0.34, [0.3, 0.72]], [0.34, 0.68, [0.5]], [0.68, 1, [0.22, 0.62]]].forEach(([u0, u1, splits]) => splits.forEach((v) => rod(at(u0, v), at(u1, v), 0.014, seam)));
  };
  {
    const cuts = [[-5.14, [3.2, -0.75], [3.5, 0.68], [3.48, 3.4], [3.42, 4.2]], [-2.6, [2.4, -0.8], [3.55, 0.0], [4.5, 3.3], [2.6, 4.65]],
      [1.5, [1.9, -1.0], [3.55, 0.0], [4.55, 3.3], [2.6, 4.65]], [3.8, [1.6, -1.1], [3.55, -0.05], [4.5, 3.35], [2.6, 4.6]], [4.34, [1.55, -0.75], [3.55, 0.2], [4.4, 3.4], [2.6, 4.55]]];
    const at = [], uv = [], tri = (...ps) => ps.forEach(([x, h, z]) => { at.push(x, y(h), z); uv.push((x + z) / 3.6, h / 3.6); });
    const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
    for (const s of [-1, 1]) {
      const rows = cuts.map(([z, ...half]) => half.map(([x, h]) => [s * x, h, z]));
      for (let i = 0; i + 1 < rows.length; i++) {
        const a = rows[i], b = rows[i + 1];
        for (let j = 0; j < 3; j++) quad(a[j], a[j + 1], b[j + 1], b[j]);
        quad(a[3], [0, a[3][1], a[3][2]], [0, b[3][1], b[3][2]], b[3]);   // the roof
        quad(a[0], [0, a[0][1], a[0][2]], [0, b[0][1], b[0][2]], b[0]);   // the belly
        panels2(a[1], a[2], b[2], b[1], 0.03);
      }
      const r = rows[0];   // close the front round the wall, leaving the window clear
      for (let j = 0; j < 3; j++) quad(r[j], r[j + 1], [s * 3.4, r[j + 1][1], r[j][2]], [s * 3.4, r[j][1], r[j][2]]);
      quad(r[3], [0, r[3][1], r[3][2]], [0, 3.55, r[3][2]], [s * 3.4, 3.55, r[3][2]]);
      for (const k of [0, 1, 2, 3]) for (let i = 0; i + 1 < rows.length; i++) rod([rows[i][k][0], y(rows[i][k][1]), rows[i][k][2]], [rows[i + 1][k][0], y(rows[i + 1][k][1]), rows[i + 1][k][2]], k === 2 ? 0.09 : 0.045, k === 2 ? paint : belly);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    add(geo, plate, 0, 0, 0);
  }
  for (const s of [-1, 1]) {   // the box of gear let into each side, with its light
    soft(0.55, 0.75, 2.6, belly, s * 3.95, y(0.75), 0.5, group, 0.08);
    box(0.04, 0.07, 2.2, lit(0xa066ff), s * 4.24, y(0.95), 0.5);
    for (let i = 0; i < 5; i++) box(0.05, 0.08, 0.9, dark, s * 4.24, y(0.5 + i * 0.08), 1.1);
  }
  soft(1.75, 0.3, 5.6, plate, 0, y(4.68), -0.4, group, 0.12);
  soft(1.05, 0.18, 5.0, paint, 0, y(4.82), -0.4, group, 0.07);
  soft(0.34, 0.06, 4.2, belly, 0, y(4.9), -0.4, group, 0.025);
  box(0.1, 0.03, 3.8, lit(0xa066ff), 0, y(4.94), -0.4);
  for (const z of [-2.35, 1.55]) add(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 20), lit(0xa066ff), 0, y(4.93), z);
  const fans = [];
  const comb = metal(0xffffff, 0.5, 0.7, { side: THREE.DoubleSide, map: tiled(256, 256, (g, W) => {
    g.fillStyle = '#14171d'; g.fillRect(0, 0, W, W); g.strokeStyle = '#6a7280'; g.lineWidth = 4;
    for (let row = 0; row < 10; row++) for (let col = 0; col < 9; col++) { const x = col * 32 + (row % 2) * 16, h = row * 27; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(x + Math.cos(a) * 17, h + Math.sin(a) * 17); } g.closePath(); g.stroke(); }
  }) });
  for (const s of [-1, 1]) {
    const slab = (points, thick, mat) => { const sh = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))); return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), mat); };
    // the wing that carries the turbine, climbing outward
    const wing = new THREE.Group(); wing.position.set(s * 3.3, y(3.45), 0); wing.rotation.z = s * 0.45; group.add(wing);
    for (const [points, thick, mat, lift] of [[[[0, -5.0], [2.9, -0.7], [2.9, 3.7], [0, 5.5]], 0.34, plate, 0.17], [[[2.4, -1.45], [3.0, -0.6], [3.0, 3.0], [2.4, 3.4]], 0.44, belly, 0.22], [[[0.3, 0.2], [1.9, 0.6], [1.9, 2.2], [0.3, 2.9]], 0.4, paint, 0.2]]) {
      const m = slab(points.map(([x, z]) => [s * x, z]), thick, mat); m.rotation.x = Math.PI / 2; m.position.y = lift; wing.add(m);
    }
    rod([0.1 * s, 0.1, -4.8], [s * 2.95, 0.1, -0.65], 0.09, belly, wing);
    rod([s * 3.4, y(2.3), -0.6], [s * 5.9, y(3.9), 0.2], 0.14, grey); rod([s * 3.4, y(2.3), 2.4], [s * 5.9, y(3.9), 1.8], 0.14, grey);
    // the turbine: a deep intake with its fan, a ribbed core behind, and the nozzle
    const jet = new THREE.Group(); jet.position.set(s * 7.0, y(5.05), 1.7); jet.scale.setScalar(1.38); group.add(jet);
    const tube = (r0, r1, len, mat, z, open = true) => { const m = add(new THREE.CylinderGeometry(r0, r1, len, 48, 1, open), mat, 0, 0, z, jet); m.rotation.x = Math.PI / 2; return m; };
    const hoop = (r, thick, mat, z) => add(new THREE.TorusGeometry(r, thick, 10, 56), mat, 0, 0, z, jet);
    tube(1.34, 1.42, 1.7, plate, -1.35); tube(1.18, 1.18, 1.5, metal(0x14161c, 0.6, 0.6, { side: THREE.BackSide }), -1.35);
    hoop(1.3, 0.14, paint, -2.2); hoop(1.42, 0.07, belly, -0.55); hoop(1.38, 0.05, belly, -1.4);
    const fan = new THREE.Group(); fan.position.z = -1.85; jet.add(fan); fans.push(fan);
    for (let i = 0; i < 26; i++) { const spoke = new THREE.Group(); spoke.rotation.z = i / 26 * Math.PI * 2; fan.add(spoke); box(0.16, 0.82, 0.04, copper, 0, 0.72, 0, spoke).rotation.y = 0.6; }
    add(new THREE.ConeGeometry(0.36, 0.6, 32), belly, 0, 0, -2.0, jet).rotation.x = -Math.PI / 2;
    hoop(0.34, 0.06, engineGlow, -1.8); add(new THREE.SphereGeometry(0.11, 16, 12), engineGlow, 0, 0, -2.3, jet);
    add(new THREE.CircleGeometry(1.18, 48), soot, 0, 0, -1.25, jet).rotation.y = Math.PI;
    tube(1.3, 1.3, 1.75, plate, 0.3);
    for (const z of [-0.4, 0.95]) hoop(1.3, 0.055, belly, z);
    // the louvred panel let into the top of the drum
    soft(1.3, 0.18, 1.95, belly, 0, 1.24, -0.55, jet, 0.05); box(1.0, 0.03, 1.65, soot, 0, 1.34, -0.55, jet);
    for (let i = 0; i < 7; i++) box(0.07, 0.035, 1.58, copper, -0.39 + i * 0.13, 1.37, -0.55, jet);
    // pipes and a row of cells down the side next to the body
    for (let i = 0; i < 4; i++) { const a = (s > 0 ? Math.PI : 0) + (i - 1.5) * 0.24, px = Math.cos(a) * 1.4, py = Math.sin(a) * 1.4; rod([px, py, -1.3], [px, py, 0.5 + (i % 2) * 0.45], 0.05, chrome, jet); add(new THREE.SphereGeometry(0.085, 10, 8), dark, px, py, -1.3, jet); add(new THREE.SphereGeometry(0.085, 10, 8), dark, px, py, 0.5 + (i % 2) * 0.45, jet); }
    { const casing = add(new THREE.CylinderGeometry(1.33, 1.33, 0.9, 32, 1, true, (s > 0 ? 1.5 : 0.5) * Math.PI - 0.55, 1.1), comb, 0, 0, 0.3, jet); casing.rotation.x = Math.PI / 2; }
    // the collar, the ribbed cone and the nozzle
    tube(1.47, 1.47, 0.34, belly, 1.35, false); hoop(1.45, 0.075, paint, 1.19); hoop(1.45, 0.075, paint, 1.53);
    tube(0.62, 1.22, 1.3, plate, 2.15);
    for (let i = 0; i < 10; i++) { const g = new THREE.Group(); g.rotation.z = i / 10 * Math.PI * 2; jet.add(g); rod([0, 1.3, 1.5], [0, 0.72, 2.8], 0.055, paint, g); }
    hoop(0.68, 0.07, belly, 2.8); tube(0.62, 0.62, 0.75, plate, 3.15); hoop(0.62, 0.065, paint, 3.52); hoop(0.5, 0.035, belly, 3.55);
    add(new THREE.CircleGeometry(0.6, 36), lit(0x050608), 0, 0, 3.53, jet);
    // the gun cluster slung under the turbine
    soft(0.5, 0.5, 0.9, belly, 0, -1.6, -0.2, jet, 0.06); soft(1.0, 0.55, 1.1, plate, 0, -2.0, -0.3, jet, 0.08);
    for (const [dx, dy] of [[-0.26, -1.95], [0.26, -1.95]]) { rod([dx, dy, -0.8], [dx, dy, -2.2], 0.09, chrome, jet); add(new THREE.TorusGeometry(0.09, 0.025, 8, 20), engineGlow, dx, dy, -2.22, jet); }
    // a rack of missiles on each side
    const rack = new THREE.Group(); rack.position.set(s * 4.45, y(-0.1), -1.6); rack.rotation.z = s * 0.16; group.add(rack);
    rod([s * 3.2, y(0.0), -1.6], [s * 4.3, y(0.0), -1.6], 0.14, belly);
    soft(0.62, 1.15, 1.7, belly, 0, 0, 0, rack, 0.05);
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
      const h = -0.34 + row * 0.34, z = -0.6 + col * 0.4;
      add(new THREE.CylinderGeometry(0.135, 0.135, 0.1, 18), paint, s * 0.33, h, z, rack).rotation.z = Math.PI / 2;
      add(new THREE.SphereGeometry(0.065, 12, 8), engineGlow, s * 0.38, h, z, rack);
    }
    // long cannons beside the cockpit and under the chin
    rod([s * 3.1, y(-0.55), -4.6], [s * 3.1, y(-0.55), -7.9], 0.11, belly); rod([s * 3.1, y(-0.55), -7.9], [s * 3.1, y(-0.55), -9.0], 0.055, grey);
    rod([s * 1.7, y(-0.55), -7.0], [s * 1.7, y(-0.55), -9.6], 0.06, grey); soft(0.34, 0.3, 1.4, belly, s * 1.7, y(-0.52), -7.1, group, 0.05);
    add(new THREE.SphereGeometry(0.08, 10, 8), lit(s < 0 ? 0xff4040 : 0x45ff8a), s * 9.1, y(5.05), 1.7);
  }
  // ----- the stern: the belly climbs from the keel to a high, narrow tail, the ramp comes down between its two halves
  // on tall pistons, and the tail carries the lamps
  const struts = new THREE.Group(); group.add(struts);
  const pistons = [];
  const TAIL = 8.8, keel = (z) => -0.75 + (z - 4.34) / (TAIL - 4.34) * 4.2;   // how high the underside is, z along the stern
  {
    const solid = (front, back, mat) => {   // a closed shape between two rings of [x, height, z]
      const at = [], uv = [], tri = (...ps) => ps.forEach(([x, h, z]) => { at.push(x, y(h), z); uv.push((x + z) / 3.6, h / 3.6); });
      front.forEach((a, i) => { const j = (i + 1) % front.length; tri(a, front[j], back[j]); tri(a, back[j], back[i]); });
      for (const r of [front, back]) for (let i = 1; i + 1 < r.length; i++) tri(r[0], r[i], r[i + 1]);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
      add(geo, mat, 0, 0, 0);
      front.forEach((a, i) => { const b = back[i]; rod([a[0], y(a[1]), a[2]], [b[0], y(b[1]), b[2]], 0.05, paint); });
      back.forEach((a, i) => { const b = back[(i + 1) % back.length]; rod([a[0], y(a[1]), a[2]], [b[0], y(b[1]), b[2]], 0.05, paint); });
    };
    for (const s of [-1, 1]) {
      const ring = (points, z) => points.map(([x, h]) => [s * x, h, z]);
      const front = ring([[1.45, -0.75], [1.55, -0.75], [3.55, 0.2], [4.4, 3.4], [2.6, 4.55], [1.45, 4.55]], 4.34);
      const back = ring([[1.45, 3.45], [1.5, 3.45], [1.6, 3.55], [1.8, 4.0], [1.65, 4.42], [1.45, 4.42]], TAIL);
      solid(front, back, plate);
      panels2(front[2], front[3], back[3], back[2], 0.04);
      panels2(front[3], front[4], back[4], back[3], 0.04);
      // thick fins flaring out and down on either side of the tail
      const blade = (z0, z1) => {
        const front = ring([[3.7, 4.42], [4.55, 4.12], [4.5, 3.93], [3.7, 4.2]], z0), back = ring([[1.65, 4.45], [4.4, 3.55], [4.32, 3.36], [1.65, 4.2]], z1);
        front[1][2] += 0.5; front[2][2] += 0.5; back[1][2] -= 0.25; back[2][2] -= 0.25;
        solid(front, back, paint);
      };
      blade(5.0, 8.45);
      // two pairs of pistons from the belly to the sides of the ramp: they stretch and swing as it moves
      for (const [z, reach] of [[6.6, 1.6], [7.0, 2.2]]) {
        const top = new THREE.Vector3(s * 1.37, y(keel(z) + 0.2), z);
        const sleeve = add(new THREE.CylinderGeometry(0.1, 0.1, 1, 16), dark, 0, 0, 0, struts), shaft = add(new THREE.CylinderGeometry(0.06, 0.06, 1, 16), chrome, 0, 0, 0, struts);
        const knuckle = add(new THREE.SphereGeometry(0.11, 14, 10), dark, 0, 0, 0, struts);
        soft(0.2, 0.2, 0.2, dark, s * 1.44, top.y, z, struts, 0.04);                                  // where it hangs from
        const pin = add(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12), chrome, s * 1.33, reach, 0, door); pin.rotation.z = Math.PI / 2;
        pistons.push({ top, reach, sleeve, shaft, knuckle });
      }
    }
    const slot = (lo, hi, z) => [[-1.5, lo, z], [-1.5, hi, z], [1.5, hi, z], [1.5, lo, z]];
    solid(slot(2.98, 4.55, 4.34), slot(3.45, 4.42, TAIL), plate);
    // the lamps across the tip of the tail
    const panel = [[-1.6, 4.38], [1.6, 4.38], [1.8, 4.0], [1.5, 3.5], [-1.5, 3.5], [-1.8, 4.0]];
    add(new THREE.ShapeGeometry(new THREE.Shape(panel.map(([x, h]) => new THREE.Vector2(x, h)))), metal(0x0c0e13, 0.25, 0.8, { side: THREE.DoubleSide }), 0, y(0), TAIL + 0.04);
    panel.forEach(([x, h], i) => { const [u, v] = panel[(i + 1) % panel.length]; rod([x, y(h), TAIL + 0.05], [u, y(v), TAIL + 0.05], 0.05, grey); });
    const lamp = lit(0xa066ff);
    for (const s of [-1, 1]) {
      for (const [x, h, r] of [[1.45, 3.82, 0.11], [1.0, 4.06, 0.07]]) add(new THREE.CircleGeometry(r, 24), lamp, s * x, y(h), TAIL + 0.07);
      box(0.38, 0.08, 0.02, lamp, s * 0.36, y(3.72), TAIL + 0.07); box(0.26, 0.06, 0.02, lamp, s * 1.25, y(4.23), TAIL + 0.07);
    }
    // the gun on the back, on its turning ring
    add(new THREE.TorusGeometry(0.62, 0.09, 10, 40), dark, 0, y(4.66), 3.7).rotation.x = Math.PI / 2;
    soft(1.1, 0.3, 0.9, belly, 0, y(4.6), 3.7, group, 0.08); soft(0.85, 0.44, 0.75, paint, 0, y(4.95), 3.7, group, 0.1); box(0.5, 0.1, 0.5, dark, 0, y(5.21), 3.7);
    for (const s of [-1, 1]) for (const h of [4.85, 5.12]) { rod([s * 0.55, y(h), 3.5], [s * 0.55, y(h), 5.25], 0.085, grey); add(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 14), dark, s * 0.55, y(h), 3.75).rotation.x = Math.PI / 2; add(new THREE.TorusGeometry(0.09, 0.025, 8, 18), engineGlow, s * 0.55, y(h), 5.26); }
  }
  // the cockpit: a long faceted canopy from the brow down to the nose, in a heavy frame
  const corners = [[-1.9, 3.4, -6.0], [1.9, 3.4, -6.0], [-0.95, 1.16, -9.0], [0.95, 1.16, -9.0]].map(([x, h, z]) => [x, y(h), z]);
  const [tl, tr, bl, br] = corners, pane = new THREE.BufferGeometry();
  pane.setAttribute('position', new THREE.Float32BufferAttribute([...tl, ...bl, ...br, ...tl, ...br, ...tr], 3)); pane.computeVertexNormals();
  add(pane, smoke, 0, 0, 0);
  for (const [a, b] of [[tl, bl], [tr, br], [bl, br], [tl, tr]]) rod(a, b, 0.11, plate);
  for (const k of [-0.36, 0.36]) rod([k * 1.9, y(3.4), -6.0], [k * 0.95, y(1.16), -9.0], 0.05, plate);
  for (const k of [0.34, 0.68]) rod([-1.9 + 0.95 * k, y(3.4 - 2.24 * k), -6.0 - 3.0 * k], [1.9 - 0.95 * k, y(3.4 - 2.24 * k), -6.0 - 3.0 * k], 0.05, plate);
  for (const s of [-1, 1]) {   // cheeks from the canopy back to the walls
    const q = [[s * 1.9, y(3.4), -6.0], [s * 0.95, y(1.16), -9.0], [s * 3.3, y(0.68), -5.14], [s * 3.42, y(2.83), -5.14]];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => q[i]), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2)); geo.computeVertexNormals(); add(geo, plate, 0, 0, 0);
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
  // ----- the hold, as a freighter's: walls sloping in at the foot, yellow deck lamps, crates, cabinets and a ladder
  {
    const hull2 = metal(0x6f7783, 0.45, 0.75, { map: panels, emissive: 0x1a1f27, emissiveMap: panels, emissiveIntensity: 0.8 }), groove = metal(0x20242c, 0.6, 0.5), lampy = lit(0xffe27a), glowBlue = lit(0x4a8dff);
    for (const s of [-1, 1]) {
      const slope = box(0.07, 1.3, 9.2, hull2, s * 3.04, y(0.62), -0.45); slope.rotation.z = -s * 0.25;
      box(0.09, 0.05, 9.2, chrome, s * 3.2, y(1.26), -0.45);
      for (let z = -3.6; z < 4; z += 1.55) { box(0.09, 1.3, 0.05, groove, s * 3.035, y(0.62), z).rotation.z = -s * 0.25; box(0.06, 1.7, 0.07, groove, s * 3.19, y(2.15), z + 0.78); }
      box(0.1, 0.07, 9.2, groove, s * 1.9, y(3.27), -0.45);
      for (const z of [-3.4, -1.2, 1.0, 3.2]) { soft(0.34, 0.05, 0.24, groove, s * 1.2, y(3.28), z, group, 0.012); for (const d of [-0.06, 0, 0.06]) box(0.26, 0.02, 0.035, lampy, s * 1.2, y(3.25), z + d); }
    }
    box(0.06, 0.04, 9.2, groove, 0, y(3.28), -0.45);
    const star = canvas(128, 128, (g) => {
      g.fillStyle = '#3a4049'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#8b94a0'; g.lineWidth = 7; g.strokeRect(8, 8, 112, 112);
      g.beginPath(); g.moveTo(20, 20); g.lineTo(46, 108); g.moveTo(108, 20); g.lineTo(82, 108); g.stroke();
      g.fillStyle = '#c9d1dc'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 8 : 20; g.lineTo(64 + Math.cos(a) * r, 62 + Math.sin(a) * r); } g.fill();
    });
    const face = metal(0xffffff, 0.5, 0.4, { map: star, emissive: 0x30343c, emissiveMap: star });
    [-1.42, -0.74, -0.06, 0.62].forEach((z, i) => {
      soft(0.6, 0.6, 0.6, groove, -2.62, y(0.3), z, group, 0.04);
      add(new THREE.PlaneGeometry(0.54, 0.54), face, -2.315, y(0.3), z).rotation.y = Math.PI / 2;
      add(new THREE.TorusGeometry(0.14, 0.02, 8, 28), chrome, -2.62, y(0.61), z).rotation.x = Math.PI / 2;
    });
    soft(0.62, 0.66, 0.55, metal(0x2b3a9c, 0.4, 0.6, { emissive: 0x141c55 }), -2.6, y(0.33), 1.28, group, 0.09);
    for (const h of [0.2, 0.36, 0.52]) box(0.02, 0.03, 0.36, glowBlue, -2.28, y(h), 1.28);
    for (const [z, w] of [[-0.95, 1.0], [0.3, 0.86]]) {   // the fuse cabinets, leaning with the wall
      const cab = new THREE.Group(); cab.position.set(2.99, y(1.45), z); cab.rotation.z = -0.13; group.add(cab);
      soft(0.24, 1.5, w, hull2, 0, 0, 0, cab, 0.035);
      box(0.02, 1.3, w - 0.14, groove, -0.125, 0, 0, cab);
      if (z < 0) { box(0.02, 0.16, 0.3, glowBlue, -0.14, 0.45, -0.18, cab); for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) box(0.03, 0.07, 0.09, (r + k) % 4 ? hull2 : lit(0xff4a4a), -0.145, 0.15 - r * 0.14, -0.22 + k * 0.2, cab); }
      else { const warn = add(new THREE.CircleGeometry(0.11, 3), lit(0xffd23a), -0.14, 0.3, 0, cab); warn.rotation.set(0, -Math.PI / 2, 0); box(0.04, 0.16, 0.04, chrome, -0.15, -0.1, w * 0.28, cab); }
    }
    for (const z of [3.5, 3.98]) rod([-2.92, y(0), z], [-2.92, y(3.25), z], 0.035, chrome);
    for (let h = 0.3; h < 3.2; h += 0.34) box(0.06, 0.05, 0.48, glowBlue, -2.92, y(h), 3.74);
    add(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 28), groove, 2.72, y(0.48), 3.72);
    for (const h of [0.2, 0.76]) add(new THREE.TorusGeometry(0.285, 0.022, 8, 40), chrome, 2.72, y(h), 3.72).rotation.x = Math.PI / 2;
    const tag = add(new THREE.CircleGeometry(0.09, 3), lit(0xa066ff), 2.43, y(0.55), 3.72); tag.rotation.set(0, -Math.PI / 2, 0);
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
  // the readout hangs on the wall ahead of you, in a frame like the other screens
  soft(1.56, 0.72, 0.07, dark, RX, y(2.45), 4.17, group, 0.03);
  add(new THREE.PlaneGeometry(1.46, 0.64), lit(0xffffff, { map: hudMap, transparent: true }), RX, y(2.45), 4.132).rotation.y = Math.PI;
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

  // lay the panels over the flat walls at one size, however big each piece is
  white.map = white.bumpMap = white.emissiveMap = panels; white.bumpScale = 1.5; white.color.setHex(0x767e8a); white.emissive.setHex(0x1b2028); white.emissiveIntensity = 0.85; white.metalness = 0.65; white.needsUpdate = true;
  group.traverse((m) => {
    if (!m.isMesh || m.material !== white || !(m.geometry instanceof THREE.BoxGeometry)) return;
    const at = m.geometry.attributes.position, n = m.geometry.attributes.normal, uv = m.geometry.attributes.uv;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i) + m.position.x, h = at.getY(i) + m.position.y, z = at.getZ(i) + m.position.z, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      uv.setXY(i, (ax > ay && ax > az ? z : x) / 3.6, (ay > ax && ay > az ? z : h) / 3.6);
    }
    uv.needsUpdate = true;
  });
  foil.color.setHex(0x4a505a);
  const doorWall = [];
  group.traverse((m) => { if (m.isMesh && m.material === white && m.geometry instanceof THREE.BoxGeometry && m.parent === group && Math.abs(m.position.z - 4.32) < 0.05) doorWall.push(m); });
  for (const m of doorWall) m.material = Array.from({ length: 6 }, (_, i) => (i === 4 ? plate : white));
  // its shadow lies on the ground, and fades as the ship climbs
  const shadowMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvas(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 30, 128, 128, 128); r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(0.55, 'rgba(0,0,0,0.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }) });
  const shadow = add(new THREE.PlaneGeometry(13, 14), shadowMat, 0, 0.04, -0.5); shadow.rotation.x = -Math.PI / 2;

  // the door at k: 0 shut, 1 down as a ramp. Its pistons follow it all the way
  const UP = new THREE.Vector3(0, 1, 0), foot = new THREE.Vector3(), along = new THREE.Vector3();
  function swing(k) {
    const turn = k * OPEN; door.rotation.x = turn;
    for (const { top, reach, sleeve, shaft, knuckle } of pistons) {
      foot.set(top.x, DECK + reach * Math.cos(turn), HINGE + reach * Math.sin(turn));
      along.subVectors(foot, top); const long = along.length(); along.divideScalar(long);
      for (const [m, from] of [[sleeve, 0], [shaft, 0.45]]) { m.position.copy(top).addScaledVector(along, long * (from + 0.275)); m.scale.y = long * 0.55; m.quaternion.setFromUnitVectors(UP, along); }
      knuckle.position.copy(foot);
    }
  }
  swing(0);
  // ----- where you may walk
  const c = Math.cos(face), s = Math.sin(face);
  const local = (x, z) => [(x - at.x) * c - (z - at.z) * s, (x - at.x) * s + (z - at.z) * c];
  const world = (lx, lz) => ({ x: at.x + lx * c + lz * s, z: at.z - lx * s + lz * c });
  const onRamp = (lx, lz) => Math.abs(lx) < 1.3 && lz > FRONT && lz < END;   // as wide as the door is, stripes and all
  const rampY = (lz) => ground + DECK * Math.max(0, Math.min(1, (END - lz) / (END - HINGE)));
  const inRoom = (lx, lz) => Math.abs(lx) < WIDE && lz > BACK && lz <= FRONT;
  const hull = (lx, lz) => (Math.abs(lx) < 4.75 && lz > -5.5 && lz < 4.5) || (lz >= 4.5 && lz < 5.9 && Math.abs(lx) > 1.3 && Math.abs(lx) < 3.6);
  // how high the landing leg is at this spot, shaped as it is drawn: low toes, the foot pad, then the strut climbing
  // to the knee. Nothing where there is only air, so you can walk past, step up, or jump over
  const gear = (lx, lz) => {
    const u = Math.abs(lx), d = Math.min(Math.abs(lz + 3.6), Math.abs(lz - 2.8));
    let top = null;
    if (u > 5.35 && u < 6.82 && d < 0.55) top = u > 6.28 ? 0.125 : 0.18;
    if (u >= 4.75 && u < 5.95 && d < 0.27) top = Math.max(0.44, 1.4 - Math.max(0, u - 4.95) * 1.1);
    return top === null ? null : ground + top;
  };
  const snout = (lx, lz) => lz <= -5.5 && lz > -9.9 && Math.abs(lx) < 3.4 - (-5.5 - lz) * 0.5;
  // the runner: the four feet of its arches are solid, and its deck is a step up
  const legs = (lx, lz) => [-0.66, 0.66].some((dx) => [-0.84, 0.84].some((dz) => Math.hypot(lx - RX - dx, lz - RZ - dz) < 0.3));
  const step = (lx, lz) => (Math.abs(lx - RX) < 0.68 && Math.abs(lz - RZ) < 1.12 ? 0.105 : 0);
  const things = (lx, lz) => legs(lx, lz) || lz < -3.95 || (Math.abs(lz + 3.8) < 0.5 && Math.abs(Math.abs(lx) - 1.35) < 0.5)   // the desk and the seats
    || (lx < -2.07 && lz > -3.9 && lz < 3.3)                                  // the bench, the crates and the radio
    || (Math.abs(lx) > 1.7 && lz < -3.4) || (lx < -2.6 && lz > 3.3) || Math.hypot(lx - 2.72, lz - 3.72) < 0.42   // consoles, ladder, drum
    || (lx > 2.55 && lz > -1.55 && lz < 0.8) || Math.hypot(lx - 2.45, lz + 2.9) < 0.75;
  const aboard = (yy) => yy > ground + DECK - 0.35;

  let sample = 0, call = -1, calls = 0, turns = 2, spin = 0, running = false, speed = 0, gone = 0, mark = 50, drawn = 0;
  setPlanet(); readout();
  return {
    group, world, door: swing,
    shade: (on) => { shadow.visible = on; },   // no ground, no shadow
    // may you not stand here? yy is the height of your feet now
    blocks(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onRamp(lx, lz)) return rampY(lz) - yy > 0.35;
      if (Math.abs(lx) < 1.55 && lz > FRONT && lz < END && rampY(lz) - yy > 0.35) return true;   // beside it, a shoulder's width off, or you stand half inside it
      const leg = gear(lx, lz);
      if (snout(lx, lz) || (leg !== null && leg - yy > 0.35)) return true;
      if (!hull(lx, lz)) return false;
      return aboard(yy) ? !inRoom(lx, lz) || things(lx, lz) : true;
    },
    // the height of the ramp or the cabin floor under you, or null when you are on neither
    floor(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onRamp(lx, lz) && rampY(lz) - yy <= 0.35) return rampY(lz);
      const leg = gear(lx, lz); if (leg !== null && leg - yy <= 0.35) return leg;
      return inRoom(lx, lz) && aboard(yy) ? ground + DECK + step(lx, lz) : null;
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
      if (n.id === 'fly') return null;   // the flight itself is worked from outside, see landing.js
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
      const up = group.position.y - ground; shadow.position.y = 0.04 - up; shadowMat.opacity = Math.max(0, 1 - up / 24);
      const news = runner(dt, boost); deck(dt, spin); radio(dt, spin); fans.forEach((f, i) => { f.rotation.z = spin * (i ? -5 : 5); });
      lamp.color.setHex(call >= 0 && spin % 0.4 < 0.2 ? 0x8dff9e : 0x1c3b28);
      if (call < 0) return news;
      call += dt;
      if (call < 2.6) return news;   // there and back
      call = -1; talk = 4; const reply = REPLIES[calls++ % REPLIES.length]; screens.radio('EARTH SAYS', reply); return `Earth: ${reply}`;
    },
  };
}
