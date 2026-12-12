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
  const stripe = lit(0x35d5ee), green = lit(0x7dffa0), warm = lit(0xfff3d6);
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
    // the pods along the sides: a plated tank with flanges, a sensor nose, an engine behind and small steering jets on top
    const px = s * 4.05, py = y(0.35);
    add(new THREE.CylinderGeometry(0.6, 0.6, 5.5, 48, 1, true), tank, px, py, -1.2).rotation.x = Math.PI / 2;
    for (const z of [-3.95, -2.55, -1.2, 0.15, 1.55]) { add(new THREE.CylinderGeometry(0.632, 0.632, z === -3.95 || z === 1.55 ? 0.2 : 0.09, 48, 1, true), grey, px, py, z).rotation.x = Math.PI / 2; bolts(0.63, z + 0.075, px, py, 20); }
    for (const z of [-3.2, -0.5]) add(new THREE.TorusGeometry(0.625, 0.018, 8, 48), foil, px, py, z);
    const nose = new THREE.LatheGeometry([[0.6, 0], [0.57, 0.18], [0.49, 0.36], [0.36, 0.52], [0.22, 0.62], [0.2, 0.63]].map(([r, h]) => new THREE.Vector2(r, h)), 48);
    add(nose, grey, px, py, 1.65).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.2, 0.035, 10, 32), chrome, px, py, 2.29); add(new THREE.CircleGeometry(0.19, 32), metal(0x0e2a3d, 0.05, 1), px, py, 2.285);
    add(new THREE.CylinderGeometry(0.58, 0.45, 0.24, 48), dark, px, py, -4.07).rotation.x = Math.PI / 2; bolts(0.52, -4.19, px, py, 14);
    bell(px, py, -4.55, 0.5, 0.2, 0.74, true);
    for (const z of [-2.0, 0.9]) {   // steering jets
      soft(0.3, 0.14, 0.34, dark, px, py + 0.66, z, group, 0.03);
      for (const [dx, dz] of [[0.2, 0], [0, 0.24], [0, -0.24]]) { const j = add(new THREE.CylinderGeometry(0.03, 0.075, 0.14, 16, 1, true), bellOut, px + s * dx, py + 0.68, z + dz); if (dx) j.rotation.z = s * Math.PI / 2; else j.rotation.x = dz > 0 ? -Math.PI / 2 : Math.PI / 2; }
    }
    for (const z of [-3.0, -1.2, 0.6]) { soft(0.55, 0.16, 0.3, grey, s * 3.62, py, z, group, 0.04); rod([s * 3.44, py + 0.7, z], [s * 3.95, py + 0.4, z], 0.035, chrome); rod([s * 3.44, py - 0.55, z], [s * 3.95, py - 0.4, z], 0.035, chrome); }
    rod([s * 3.52, py + 0.62, -3.6], [s * 3.52, py + 0.62, 1.4], 0.032, foil); rod([s * 3.5, py + 0.74, -3.6], [s * 3.5, py + 0.74, 1.4], 0.022, dark);   // pipes
    for (const [z, h] of [[-3.4, 2.0], [-2.75, 2.0]]) { soft(0.04, 0.42, 0.5, grey, s * 3.45, y(h), z, group, 0.015); for (let i = 0; i < 5; i++) box(0.02, 0.028, 0.4, soot, s * 3.475, y(h - 0.13 + i * 0.065), z); }   // vents
    // legs: a thick upper strut, a bright piston, braces and a dished foot
    for (const z of [-3.9, 3.2]) {
      const top = [s * 3.25, y(0.1), z], foot = [s * 4.5, 0.2, z], mid = [s * (3.25 + 1.25 * 0.56), y(0.1) + (0.2 - y(0.1)) * 0.56, z];
      rod(top, mid, 0.15, tank); rod(mid, foot, 0.085, chrome);
      for (const [at, r] of [[top, 0.19], [mid, 0.17], [foot, 0.13]]) add(new THREE.SphereGeometry(r, 20, 14), dark, ...at);
      rod([s * 3.25, y(0.9), z], mid, 0.06, grey); rod([s * 3.25, y(-0.2), z - s * 0.5], mid, 0.045, grey); rod([s * 3.25, y(-0.2), z + s * 0.5], mid, 0.045, grey);
      add(new THREE.LatheGeometry([[0.001, 0], [0.5, 0.01], [0.56, 0.1], [0.5, 0.12], [0.3, 0.08], [0.12, 0.17], [0.001, 0.18]].map(([r, h]) => new THREE.Vector2(r, h)), 36), foil, s * 4.5, 0.01, z);
    }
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
  soft(5.4, 0.55, 8.2, foil, 0, y(-0.55), -0.6, group, 0.2);
  for (const z of [-3.2, -0.6, 2.0]) box(5.46, 0.08, 0.1, dark, 0, y(-0.55), z);
  for (const x of [-1.6, 1.6]) for (const z of [-2.6, 1.6]) { add(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 28), dark, x, y(-0.86), z); bell(x, 0.55, z, 0.45, 0.17, 0.55, false); }
  soft(3.2, 0.45, 6.4, grey, 0, y(3.8), -1, group, 0.18);
  add(new THREE.SphereGeometry(0.85, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), metal(0x7fc4ee, 0.08, 0.9), 0, y(4.5), 0.6);
  rod([1.1, y(4.50), -3], [1.1, y(5.60), -3], 0.05, chrome); add(new THREE.SphereGeometry(0.75, 32, 16, 0, Math.PI * 2, 0, 0.9), metal(0xf0f3f7, 0.4, 0.4, { side: THREE.DoubleSide }), 1.1, y(6.20), -3).rotation.x = Math.PI + 0.4;
  rod([-1.2, y(4.50), -2], [-1.2, y(6.00), -2], 0.025, chrome); add(new THREE.SphereGeometry(0.07, 10, 8), lit(0xff5a5a), -1.2, y(6.05), -2);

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
  // glass in the windows
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(2.2, 1.4), glass, s * 3.3, y(1.7), -0.3).rotation.y = s * Math.PI / 2;
  add(new THREE.PlaneGeometry(4.4, 2.05), glass, 0, y(1.775), -5.12).rotation.y = Math.PI;
  // ----- what makes her look like a ship: a pointed nose, a rounded back, high wings, tail fins and two main engines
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
  const plate = metal(0xe6eaf0, 0.4, 0.4, { map: panels, emissive: 0x333b47, emissiveMap: panels, emissiveIntensity: 0.8, side: THREE.DoubleSide, flatShading: true });
  const belly = metal(0x2a2e36, 0.6, 0.5, { side: THREE.DoubleSide, flatShading: true }), paint = metal(0xd9542b, 0.45, 0.4, { emissive: 0x5a200e, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  loft([[-5.14, 3.3, -0.55, 0.68], [-6.5, 2.3, -0.55, 0.36], [-7.7, 1.15, -0.45, 0.06], [-8.25, 0.35, -0.32, -0.08]], plate);   // the nose, under the windows
  loft([[-5.14, 3.34, -0.85, -0.55], [-6.5, 2.34, -0.82, -0.55], [-7.7, 1.18, -0.66, -0.45], [-8.25, 0.36, -0.46, -0.32]], belly);
  loft([[-6.15, 2.5, 2.98, 3.4], [-5.14, 3.42, 2.83, 4.2]], plate);                                              // the brow over them
  loft([[-5.14, 3.42, 3.92, 4.2], [-2.6, 2.9, 3.96, 4.62], [2.4, 2.9, 3.96, 4.62], [4.34, 3.42, 3.92, 4.2]], plate);   // the back
  for (const s of [-1, 1]) {
    const slab = (points, thick, mat) => { const sh = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))); return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), mat); };
    // a swept wing, high enough to walk under, with its tip turned up
    const flat = (points, thick, mat, h) => { const m = slab(points.map(([x, z]) => [s * x, z]), thick, mat); m.rotation.x = Math.PI / 2; m.position.y = y(h); group.add(m); return m; };
    flat([[3.3, -2.6], [7.8, 1.7], [7.8, 3.1], [3.3, 3.7]], 0.16, plate, 2.95);
    flat([[5.4, -0.2], [6.5, 0.85], [6.5, 3.15], [5.4, 3.3]], 0.04, paint, 3.02);
    rod([s * 3.3, y(2.87), -2.6], [s * 7.8, y(2.87), 1.7], 0.075, chrome);
    const tip = slab([[1.7, 0], [3.1, 0], [3.3, 1.3], [2.7, 1.3]], 0.08, paint); tip.rotation.y = -Math.PI / 2; tip.position.set(s * 7.8 + 0.04, y(2.87), 0); group.add(tip);
    // a tail fin, leaning out
    const fin = new THREE.Group(); fin.position.set(s * 2.3, y(4.3), 0); fin.rotation.z = -s * 0.3; group.add(fin);
    const blade = slab([[0.9, 0], [3.0, 2.3], [4.2, 2.3], [4.3, 0]], 0.12, plate); blade.rotation.y = -Math.PI / 2; blade.position.x = 0.06; fin.add(blade);
    const band = slab([[2.45, 1.7], [3.0, 2.3], [4.2, 2.3], [4.22, 1.7]], 0.16, paint); band.rotation.y = -Math.PI / 2; band.position.x = 0.08; fin.add(band);
    // a main engine above and beside the door
    add(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 36), plate, s * 2.35, y(3.35), 3.85).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.64, 0.05, 8, 40), paint, s * 2.35, y(3.35), 3.2);
    bell(s * 2.35, y(3.35), 4.95, 0.56, 0.24, 0.75, -1);
    add(new THREE.SphereGeometry(0.11, 12, 10), lit(s < 0 ? 0xff4040 : 0x45ff8a), s * 7.85, y(2.9), 2.9);
  }
  // a slanted windscreen from the brow down to the nose, with its frame: the cockpit
  const corners = [[-2.3, 3.0, -6.15], [2.3, 3.0, -6.15], [-1.75, 0.26, -6.95], [1.75, 0.26, -6.95]].map(([x, h, z]) => [x, y(h), z]);
  const [tl, tr, bl, br] = corners, pane = new THREE.BufferGeometry();
  pane.setAttribute('position', new THREE.Float32BufferAttribute([...tl, ...bl, ...br, ...tl, ...br, ...tr], 3)); pane.computeVertexNormals();
  add(pane, metal(0x9fc4dd, 0.04, 1, { transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2 }), 0, 0, 0);
  for (const [a, b] of [[tl, bl], [tr, br], [bl, br], [tl, tr]]) rod(a, b, 0.085, grey);
  for (const k of [-0.36, 0.36]) rod([k * 2.3, y(3.0), -6.15], [k * 1.75, y(0.26), -6.95], 0.04, grey);
  for (const s of [-1, 1]) {
    // a painted line along each side, and a chine that runs back from the nose
    box(0.05, 0.2, 9.3, paint, s * 3.37, y(3.22), -0.4);
    box(0.06, 0.12, 9.3, belly, s * 3.37, y(-0.18), -0.4);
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
  white.map = white.bumpMap = white.emissiveMap = panels; white.bumpScale = 1.5; white.color.setHex(0xffffff); white.emissive.setHex(0x333b47); white.emissiveIntensity = 0.85; white.needsUpdate = true;
  group.traverse((m) => {
    if (!m.isMesh || m.material !== white || !(m.geometry instanceof THREE.BoxGeometry)) return;
    const at = m.geometry.attributes.position, n = m.geometry.attributes.normal, uv = m.geometry.attributes.uv;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i) + m.position.x, h = at.getY(i) + m.position.y, z = at.getZ(i) + m.position.z, ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      uv.setXY(i, (ax > ay && ax > az ? z : x) / 3.6, (ay > ax && ay > az ? z : h) / 3.6);
    }
    uv.needsUpdate = true;
  });
  // its shadow lies on the ground, and fades as the ship climbs
  const shadowMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvas(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 30, 128, 128, 128); r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(0.55, 'rgba(0,0,0,0.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }) });
  const shadow = add(new THREE.PlaneGeometry(13, 14), shadowMat, 0, 0.04, -0.5); shadow.rotation.x = -Math.PI / 2;

  // ----- where you may walk
  const c = Math.cos(face), s = Math.sin(face);
  const local = (x, z) => [(x - at.x) * c - (z - at.z) * s, (x - at.x) * s + (z - at.z) * c];
  const world = (lx, lz) => ({ x: at.x + lx * c + lz * s, z: at.z - lx * s + lz * c });
  const onRamp = (lx, lz) => Math.abs(lx) < 1.15 && lz > FRONT && lz < END;
  const rampY = (lz) => ground + DECK * Math.max(0, Math.min(1, (END - lz) / (END - HINGE)));
  const inRoom = (lx, lz) => Math.abs(lx) < WIDE && lz > BACK && lz <= FRONT;
  const hull = (lx, lz) => Math.abs(lx) < 4.75 && lz > -5.5 && lz < 4.5;
  const snout = (lx, lz) => lz <= -5.5 && lz > -8.4 && Math.abs(lx) < 3.4 - (-5.5 - lz) * 0.9;
  // the runner: the four feet of its arches are solid, and its deck is a step up
  const legs = (lx, lz) => [-0.66, 0.66].some((dx) => [-0.84, 0.84].some((dz) => Math.hypot(lx - RX - dx, lz - RZ - dz) < 0.3));
  const step = (lx, lz) => (Math.abs(lx - RX) < 0.68 && Math.abs(lz - RZ) < 1.12 ? 0.105 : 0);
  const things = (lx, lz) => legs(lx, lz) || lz < -4.3 || (Math.abs(lz + 3.8) < 0.5 && Math.abs(Math.abs(lx) - 1.35) < 0.5)   // the desk and the seats
    || (lx < -2.3 && (Math.abs(lz + 2.8) < 1.1 || Math.abs(lz - 2.3) < 0.95)) || Math.hypot(lx - 2.45, lz + 2.9) < 0.75;
  const aboard = (yy) => yy > ground + DECK - 0.35;

  let sample = 0, call = -1, calls = 0, turns = 2, spin = 0, running = false, speed = 0, gone = 0, mark = 50, drawn = 0;
  setPlanet(); readout();
  return {
    group, world, door: (k) => { door.rotation.x = k * OPEN; },
    shade: (on) => { shadow.visible = on; },   // no ground, no shadow
    // may you not stand here? yy is the height of your feet now
    blocks(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onRamp(lx, lz)) return rampY(lz) - yy > 0.35;
      if (snout(lx, lz)) return true;
      if (!hull(lx, lz)) return false;
      return aboard(yy) ? !inRoom(lx, lz) || things(lx, lz) : true;
    },
    // the height of the ramp or the cabin floor under you, or null when you are on neither
    floor(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onRamp(lx, lz) && rampY(lz) - yy <= 0.35) return rampY(lz);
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
      const news = runner(dt, boost); deck(dt, spin); radio(dt, spin);
      lamp.color.setHex(call >= 0 && spin % 0.4 < 0.2 ? 0x8dff9e : 0x1c3b28);
      if (call < 0) return news;
      call += dt;
      if (call < 2.6) return news;   // there and back
      call = -1; talk = 4; const reply = REPLIES[calls++ % REPLIES.length]; screens.radio('EARTH SAYS', reply); return `Earth: ${reply}`;
    },
  };
}
