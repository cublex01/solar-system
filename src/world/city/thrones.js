// The thrones of the great gods (set in the clouds of heaven.js), after the way Mesopotamian art seats them: a stool built like the front of a temple,
// on a high white dais, with a footstool, a canopy on two palm columns, the god's own signs and beasts beside it, and
// behind it all the radiance the texts call melammu. Sizes are in "god units"; the god's feet rest on the footstool.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, V, once, city, halo } from './kit.js';
import { heaven } from './heaven.js';

export const DAIS = 0.42; // the height of the dais

const metal = (name, color, roughness, metalness, emissive) => once('throne-' + name, () => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive }));
const LOOK = {
  gold: () => metal('gold', 0xe0a836, 0.3, 0.92, 0x3a2400),
  dark: () => metal('dark', 0xa06c1c, 0.42, 0.85, 0x1c1000),
  lapis: () => metal('lapis', 0x1c3fae, 0.3, 0.4, 0x08123c),
  stone: () => metal('stone', 0xe6ddca, 0.72, 0.05, 0x1a1610),
  cloth: () => metal('cloth', 0xefe6d4, 0.95, 0, 0x141008),
  leaf: () => metal('leaf', 0x4f8a2c, 0.7, 0.1, 0x0c1a04),
};

// gathers pieces by material, then joins each lot into one shape
function bench() {
  const lots = new Map();
  const add = (look, g) => {
    g.deleteAttribute('uv');
    if (!lots.has(look)) lots.set(look, []);
    lots.get(look).push(g.index ? g.toNonIndexed() : g);
    return g;
  };
  return {
    add,
    box: (look, x, y, z, w, h, d) => add(look, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z)), // y: its foot
    post: (look, x, y, z, top, foot, h, n = 14) => add(look, new THREE.CylinderGeometry(top, foot, h, n).translate(x, y + h / 2, z)),
    ball: (look, x, y, z, rx, ry = rx, rz = rx) => add(look, new THREE.SphereGeometry(1, 14, 10).scale(rx, ry, rz).translate(x, y, z)),
    ring: (look, x, y, z, r, thick, arc = TAU, turn = 0, flat = false) => { const g = new THREE.TorusGeometry(r, thick, 8, 40, arc).rotateZ(turn); if (flat) g.rotateX(Math.PI / 2); return add(look, g.translate(x, y, z)); },
    spike: (look, from, to, r) => { const a = V(...from), b = V(...to), d = b.clone().sub(a); return add(look, new THREE.ConeGeometry(r, d.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)); },
    into(group) {
      for (const [look, list] of lots) {
        const mesh = new THREE.Mesh(mergeGeometries(list), LOOK[look]());
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      }
    },
  };
}

// a cap ringed with pairs of horns, on a stand: the sign of Anu and of Enlil
function crownOnStand(b, x, y, z) {
  b.box('stone', x, y, z, 0.26, 0.42, 0.26);
  b.box('gold', x, y + 0.42, z, 0.31, 0.045, 0.31);
  b.post('gold', x, y + 0.465, z, 0.055, 0.105, 0.26);
  for (let i = 0; i < 4; i++) {
    const h = y + 0.5 + i * 0.052, r = 0.12 - i * 0.014;
    for (const s of [-1, 1]) b.spike('gold', [x + s * r * 0.6, h, z + r * 0.55], [x + s * (r + 0.075), h + 0.085, z], 0.017);
    b.ring('gold', x, h, z, r * 0.82, 0.008, TAU, 0, true);
  }
  b.ball('lapis', x, y + 0.75, z, 0.032);
}

// beasts lying down beside the throne, as golden statues facing the visitor
function beast(b, sweep, kind, x, y, z) {
  const rod = (look, pts, radius) => b.add(look, sweep(pts.map(([px, py, pz]) => [x + px, y + py, z + pz]), radius, 10, 24));
  b.box('stone', x, y, z + 0.08, 0.44, 0.07, 0.88);
  const floor = 0.07;
  b.ball('gold', x, y + floor + 0.16, z - 0.08, 0.15, 0.15, 0.27);       // body
  for (const s of [-1, 1]) {
    b.ball('gold', x + s * 0.1, y + floor + 0.12, z - 0.23, 0.09, 0.12, 0.13); // haunch
    rod('gold', [[s * 0.1, floor + 0.11, 0.08], [s * 0.105, floor + 0.05, 0.28], [s * 0.1, floor + 0.04, 0.46]], (t) => 0.05 - 0.018 * t); // foreleg
    b.ball('dark', x + s * 0.1, y + floor + 0.035, z + 0.47, 0.044, 0.034, 0.05);
  }
  rod('gold', [[0, floor + 0.2, 0.08], [0, floor + 0.34, 0.17], [0, floor + 0.43, 0.2]], (t) => 0.11 - 0.035 * t); // neck
  const hy = y + floor + 0.46, hz = z + 0.24;
  if (kind === 'lion') {
    b.ball('dark', x, hy - 0.01, hz - 0.05, 0.16, 0.17, 0.11);             // mane
    b.ball('dark', x, hy - 0.14, hz - 0.02, 0.12, 0.13, 0.11);
    b.ball('gold', x, hy, hz + 0.03, 0.1, 0.095, 0.095);
    b.ball('gold', x, hy - 0.035, hz + 0.115, 0.058, 0.048, 0.05);
    b.ball('dark', x, hy - 0.012, hz + 0.165, 0.022, 0.016, 0.014);
    for (const s of [-1, 1]) { b.ball('gold', x + s * 0.085, hy + 0.085, hz, 0.032, 0.04, 0.022); b.ball('lapis', x + s * 0.043, hy + 0.022, hz + 0.115, 0.014); }
    rod('gold', [[0.08, floor + 0.12, -0.32], [0.22, floor + 0.04, -0.2], [0.2, floor + 0.04, 0.05]], (t) => 0.022 - 0.008 * t);
    b.ball('dark', x + 0.2, y + floor + 0.045, z + 0.08, 0.03, 0.028, 0.045);
  } else { // a bull, or the goat of the goat-fish
    const goat = kind === 'goatfish';
    b.ball('gold', x, hy, hz + 0.02, goat ? 0.07 : 0.095, 0.095, 0.09);
    rod('gold', [[0, floor + 0.46, 0.28], [0, floor + 0.4, 0.37], [0, floor + 0.36, 0.42]], (t) => (goat ? 0.05 : 0.072) * (1 - 0.35 * t));
    for (const s of [-1, 1]) {
      b.ball('lapis', x + s * 0.062, hy + 0.025, hz + 0.09, 0.015);
      b.ball('gold', x + s * 0.12, hy + 0.025, hz - 0.02, 0.05, 0.022, 0.018);
      rod('stone', goat ? [[s * 0.035, floor + 0.54, 0.22], [s * 0.08, floor + 0.68, 0.13], [s * 0.12, floor + 0.68, -0.04]] : [[s * 0.065, floor + 0.53, 0.23], [s * 0.18, floor + 0.57, 0.24], [s * 0.17, floor + 0.7, 0.27]], (t) => 0.024 * (1 - t) + 0.004);
    }
    if (goat) { // the beard, and the curling fish's tail
      b.spike('dark', [x, hy - 0.11, hz + 0.14], [x, hy - 0.24, hz + 0.12], 0.028);
      rod('lapis', [[0, floor + 0.16, -0.24], [0.02, floor + 0.12, -0.42], [0.2, floor + 0.2, -0.46], [0.27, floor + 0.36, -0.32], [0.2, floor + 0.48, -0.24]], (t) => 0.125 * (1 - t) + 0.012);
      for (const s of [-1, 1]) b.spike('lapis', [x + 0.2, y + floor + 0.47, z - 0.24], [x + 0.2 + s * 0.11, y + floor + 0.6, z - 0.18], 0.03);
    } else rod('gold', [[0.1, floor + 0.14, -0.33], [0.2, floor + 0.05, -0.28], [0.21, floor + 0.04, -0.08]], (t) => 0.018 - 0.008 * t);
  }
}

function turtle(b, x, y, z) {
  b.ball('dark', x, y + 0.045, z, 0.13, 0.065, 0.16);
  b.ring('gold', x, y + 0.04, z, 0.12, 0.012, TAU, 0, true);
  b.ball('gold', x, y + 0.04, z + 0.19, 0.04, 0.034, 0.05);
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.ball('gold', x + s * 0.12, y + 0.018, z + q * 0.1, 0.055, 0.015, 0.034);
}

// the sign that crowns the canopy
function sign(b, sweep, id, y, z) {
  if (id === 'inanna') { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.spike('gold', [0, y, z], [Math.sin(a) * (i % 2 ? 0.2 : 0.31), y + Math.cos(a) * (i % 2 ? 0.2 : 0.31), z], 0.045); } b.ball('lapis', 0, y, z + 0.02, 0.07); }
  else if (id === 'nanna') b.add('gold', sweep([[-0.27, y + 0.16, z], [-0.19, y - 0.04, z], [0, y - 0.12, z], [0.19, y - 0.04, z], [0.27, y + 0.16, z]], (t) => 0.055 * Math.sin(Math.PI * (0.03 + t * 0.94)) + 0.002, 10, 40));
  else if (id === 'utu') { // the sun, with the moon and the star beside it
    b.ring('gold', 0, y, z, 0.19, 0.022); b.ball('gold', 0, y, z, 0.07);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; b.spike('gold', [0, y, z], [Math.sin(a) * 0.19, y + Math.cos(a) * 0.19, z], 0.04); }
    b.ring('stone', -0.46, y - 0.12, z, 0.095, 0.016, Math.PI * 1.25, -Math.PI * 1.125);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.spike('gold', [0.46, y - 0.12, z], [0.46 + Math.sin(a) * 0.11, y - 0.12 + Math.cos(a) * 0.11, z], 0.02); }
  } else if (id === 'ninhursag') { // her sign, like the letter omega
    b.add('gold', sweep([[-0.28, y - 0.16, z], [-0.13, y - 0.14, z], [-0.17, y + 0.08, z], [0, y + 0.2, z], [0.17, y + 0.08, z], [0.13, y - 0.14, z], [0.28, y - 0.16, z]], () => 0.033, 10, 60));
  } else if (id === 'enki') { // a ram's head on a staff
    b.post('gold', 0, y - 0.18, z, 0.02, 0.02, 0.28); b.ball('gold', 0, y + 0.13, z, 0.08, 0.09, 0.08);
    for (const s of [-1, 1]) b.ring('dark', s * 0.1, y + 0.13, z, 0.07, 0.02, Math.PI * 1.5, s > 0 ? -Math.PI * 0.5 : Math.PI * 0);
  } else { // the crown of horns
    b.post('gold', 0, y - 0.14, z, 0.07, 0.13, 0.3);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.spike('gold', [s * (0.09 - i * 0.012), y - 0.09 + i * 0.065, z + 0.05], [s * (0.23 - i * 0.012), y + 0.02 + i * 0.065, z], 0.022);
    b.ball('lapis', 0, y + 0.19, z, 0.04);
  }
}

// the radiance behind the throne: slow rays and rings of light round the god
function radiance(color) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: city.uTime, uLamps: city.uLamps, uColor: { value: new THREE.Color(color) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uLamps; uniform vec3 uColor; varying vec2 vP;
      void main(){
        float r = length(vP);
        if (r > 1.0) discard;
        float a = atan(vP.y, vP.x + 1e-5);
        float rays = pow(clamp(0.5 + 0.5 * cos(a * 24.0 + uTime * 0.22), 0.001, 1.0), 5.0) * 0.7 + pow(clamp(0.5 + 0.5 * cos(a * 11.0 - uTime * 0.16), 0.001, 1.0), 9.0) * 0.8;
        float reach = smoothstep(0.1, 0.42, r) * smoothstep(1.0, 0.45, r);
        float rings = exp(-pow((r - 0.6) / 0.012, 2.0)) * 0.55 + exp(-pow((r - 0.68) / 0.006, 2.0)) * 0.3;
        float breathe = 0.88 + 0.12 * sin(uTime * 0.9);
        vec3 col = mix(vec3(1.0, 0.82, 0.48), uColor, smoothstep(0.25, 0.8, r)) * (rays * reach * 0.5 + rings + exp(-r * 3.2) * 0.35) * breathe;
        gl_FragColor = vec4(col * (0.42 + 0.34 * uLamps), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), mat);
  disc.position.set(0, 1.75, -0.82);
  return disc;
}

// water lying round Enki's throne, over the deep sweet sea that was his home
function pool() {
  return new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.76).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uTime: city.uTime },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vP;
      void main(){
        float edge = max(abs(vP.x) / 1.08, abs(vP.y) / 0.88);
        float wave = sin(vP.x * 19.0 + sin(vP.y * 11.0 + uTime) * 2.0 + uTime * 1.6) * sin(vP.y * 23.0 - uTime * 2.1);
        vec3 col = mix(vec3(0.02, 0.24, 0.42), vec3(0.45, 0.95, 1.0), smoothstep(0.35, 1.0, wave));
        gl_FragColor = vec4(col, 0.75 * smoothstep(1.0, 0.9, edge) * smoothstep(0.42, 0.62, edge));
      }`,
    transparent: true, depthWrite: false,
  }));
}

// id: which god; color: their light; sweep: the maker of curved tubes
export function buildThrone(id, color, sweep) {
  const g = new THREE.Group(), ticks = [], b = bench(), top = DAIS;
  // the dais: three steps of white stone edged with gold
  [[3.0, 2.5, 0], [2.64, 2.16, 1], [2.28, 1.82, 2]].forEach(([w, d, i]) => {
    b.box('stone', 0, i * 0.14, 0.14, w, 0.14, d);
    b.box('gold', 0, i * 0.14 + 0.112, 0.14 + d / 2 + 0.004, w + 0.02, 0.022, 0.012);
    for (const s of [-1, 1]) b.box('gold', s * (w / 2 + 0.004), i * 0.14 + 0.112, 0.14, 0.012, 0.022, d + 0.02);
  });
  // the stool, with the niches and buttresses of a temple front
  b.box('lapis', 0, top, -0.09, 0.92, 0.6, 0.64);
  for (let i = 0; i < 5; i++) {
    const x = -0.46 + i * 0.23;
    b.box('gold', x, top + 0.05, 0.235, 0.075, 0.5, 0.045);
    b.box('gold', x, top + 0.05, -0.09 + (i - 2) * 0.001, 0.02, 0.5, 0.02);
    if (i < 4) { b.box('dark', x + 0.115, top + 0.12, 0.236, 0.07, 0.36, 0.012); b.ball('gold', x + 0.115, top + 0.3, 0.248, 0.022); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box('gold', s * 0.465, top + 0.05, -0.37 + i * 0.19, 0.035, 0.5, 0.06);
  b.box('gold', 0, top, -0.09, 1.02, 0.06, 0.72);
  b.box('gold', 0, top + 0.55, -0.09, 1.02, 0.07, 0.72);
  for (const s of [-1, 1]) for (const z of [-0.43, 0.25]) { b.post('gold', s * 0.5, top + 0.08, z, 0.052, 0.035, 0.52); b.post('dark', s * 0.5, top, z, 0.04, 0.062, 0.09); } // legs ending in bull's hooves
  b.box('cloth', 0, top + 0.62, -0.08, 0.96, 0.05, 0.66);
  for (let i = 0; i < 16; i++) b.ball('cloth', -0.45 + i * 0.06, top + 0.625, 0.25, 0.034, 0.045, 0.028);    // the fleece on the seat
  // the back, rounded at the top, with bull's heads on its corners
  b.box('lapis', 0, top + 0.62, -0.47, 0.82, 0.8, 0.07);
  b.add('lapis', new THREE.CylinderGeometry(0.41, 0.41, 0.07, 32, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, top + 1.42, -0.47));
  b.ring('gold', 0, top + 1.42, -0.43, 0.41, 0.028, Math.PI);
  b.ring('gold', 0, top + 1.42, -0.43, 0.3, 0.012, Math.PI);
  for (const s of [-1, 1]) {
    b.post('gold', s * 0.42, top + 0.62, -0.45, 0.03, 0.036, 0.82);
    b.ball('gold', s * 0.42, top + 1.48, -0.44, 0.062, 0.058, 0.062);
    b.ball('gold', s * 0.42, top + 1.45, -0.37, 0.036, 0.032, 0.048);
    for (const q of [-1, 1]) b.spike('stone', [s * 0.42 + q * 0.045, top + 1.5, -0.44], [s * 0.42 + q * 0.12, top + 1.6, -0.43], 0.016);
  }
  // the footstool
  b.box('gold', 0, top + 0.15, 0.7, 0.86, 0.05, 0.42);
  b.box('lapis', 0, top + 0.06, 0.7, 0.72, 0.09, 0.32);
  for (const s of [-1, 1]) for (const z of [0.54, 0.86]) b.post('dark', s * 0.4, top, z, 0.03, 0.045, 0.16);
  // the canopy: two palm trunks and an arch, with the god's sign at its crown
  for (const s of [-1, 1]) {
    const x = s * 1.04, z = -0.62;
    b.post('stone', x, top, z, 0.115, 0.125, 0.12);
    for (let i = 0; i < 17; i++) b.post(i % 2 ? 'gold' : 'dark', x, top + 0.12 + i * 0.155, z, 0.072, 0.05, 0.155, 10);
    b.ball('lapis', x, top + 2.8, z, 0.085);
    for (const q of [-1, 1]) { b.ring('gold', x + q * 0.1, top + 2.9, z, 0.075, 0.02, Math.PI * 1.35, q > 0 ? -Math.PI * 0.35 : Math.PI * 0); b.spike('gold', [x, top + 2.82, z], [x + q * 0.12, top + 3.08, z], 0.03); }
  }
  b.add('gold', sweep([[-1.04, top + 2.9, -0.62], [-0.82, top + 3.34, -0.62], [-0.4, top + 3.6, -0.62], [0, top + 3.66, -0.62], [0.4, top + 3.6, -0.62], [0.82, top + 3.34, -0.62], [1.04, top + 2.9, -0.62]], () => 0.042, 10, 60));
  for (let i = 1; i < 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; b.ball(i % 2 ? 'lapis' : 'gold', Math.sin(a) * 1.0, top + 2.88 + Math.cos(a) * 0.7, -0.6, 0.03); }
  sign(b, sweep, id, top + 3.93, -0.62);

  // the god's own beasts and things at each side
  for (const s of [-1, 1]) {
    const x = s * 0.88, z = 0.34;
    if (id === 'inanna') beast(b, sweep, 'lion', x, top, z);
    else if (id === 'nanna') beast(b, sweep, 'bull', x, top, z);
    else if (id === 'enki') beast(b, sweep, 'goatfish', x, top, z);
    else if (id === 'anu' || id === 'enlil') crownOnStand(b, x, top, z);
    else if (id === 'ninhursag') {
      b.post('gold', x, top, z, 0.15, 0.09, 0.3);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, h = 0.5 + (i % 3) * 0.13; b.spike('leaf', [x, top + 0.26, z], [x + Math.sin(a) * 0.2, top + 0.26 + h, z + Math.cos(a) * 0.16], 0.035); b.ball('leaf', x + Math.sin(a) * 0.19, top + 0.24 + h, z + Math.cos(a) * 0.15, 0.04, 0.07, 0.04); }
    } else { // Utu: the sun's disc set up on an altar
      b.box('stone', x, top, z, 0.3, 0.44, 0.3); b.box('gold', x, top + 0.44, z, 0.36, 0.05, 0.36);
      b.ring('gold', x, top + 0.76, z, 0.23, 0.024); b.ring('gold', x, top + 0.76, z, 0.07, 0.016);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; b.spike('gold', [x, top + 0.76, z], [x + Math.sin(a) * 0.23, top + 0.76 + Math.cos(a) * 0.23, z], 0.045); }
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; b.add('dark', sweep([0, 1, 2, 3, 4].map((k) => { const d = 0.05 + k * 0.044, w = Math.sin(k * 2.4) * 0.022; return [x + Math.sin(a) * d + Math.cos(a) * w, top + 0.76 + Math.cos(a) * d - Math.sin(a) * w, z]; }), () => 0.009, 6, 20)); }
    }
  }
  if (id === 'enki') { turtle(b, -0.66, top, 0.98); const water = pool(); water.position.set(0, top + 0.012, 0.14); g.add(water); }

  // two stands of incense burning before the god
  const flames = [];
  for (const s of [-1, 1]) {
    const x = s * 1.34, z = 1.16, y = 0.14;
    b.post('gold', x, y, z, 0.03, 0.11, 0.06); b.post('gold', x, y + 0.06, z, 0.022, 0.03, 0.62);
    for (const h of [0.26, 0.46]) b.ring('dark', x, y + h, z, 0.038, 0.012, TAU, 0, true);
    b.post('gold', x, y + 0.68, z, 0.13, 0.045, 0.1); b.ring('gold', x, y + 0.78, z, 0.128, 0.014, TAU, 0, true);
    flames.push(halo(g, x, y + 0.9, z, 0.34, 0xffb050, 0.85), halo(g, x, y + 1.02, z, 0.22, 0xfff0c0, 0.7));
  }
  b.into(g);
  g.add(radiance(color));
  g.add(heaven([...id].reduce((sum, c) => sum + c.charCodeAt(0), 0)));
  flames.forEach((f) => { f.renderOrder = 7; }); // the flames shine over the clouds
  // gold and white stone keep a little light of their own after dusk
  ticks.push(() => { for (const key of Object.keys(LOOK)) LOOK[key]().emissiveIntensity = 1 + 4.5 * city.uLamps.value; });
  ticks.push((t) => flames.forEach((f, i) => { const k = 1 + 0.18 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i); f.scale.setScalar((i % 2 ? 0.22 : 0.34) * k); }));
  return { group: g, ticks };
}
