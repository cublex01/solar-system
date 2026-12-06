// The Nibiran ships, built the way real spacecraft studies draw them: a frame that carries round propellant tanks, dark
// radiator panels to shed heat, pressurised cylinders with rows of tiny windows, flared engine bells, antennas and many
// small fittings that give a sense of size. Exhaust in empty space is a small bright core with only a faint plume.
// Each class is shaped once (nose towards +Z, length about 1) and its parts are joined by material, so a whole fleet
// costs very little to draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ---------- surfaces ----------
// hull plating painted in code: uneven panels, dark seams, rivets, vents and streaks of wear
function plating(base, seed) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const tone = (d) => `rgb(${base.map((v) => Math.max(0, Math.min(255, v + d))).join(',')})`;
  x.fillStyle = tone(0);
  x.fillRect(0, 0, 512, 512);
  const panel = (px, py, w, h, depth) => {
    if (depth > 0 && (w > 150 || rnd() < 0.72) && w > 34 && h > 26) {
      if (w > h) { const k = Math.round(w * (0.3 + rnd() * 0.4)); panel(px, py, k, h, depth - 1); panel(px + k, py, w - k, h, depth - 1); }
      else { const k = Math.round(h * (0.3 + rnd() * 0.4)); panel(px, py, w, k, depth - 1); panel(px, py + k, w, h - k, depth - 1); }
      return;
    }
    x.fillStyle = tone((rnd() - 0.5) * 38);
    x.fillRect(px, py, w, h);
    x.strokeStyle = 'rgba(20,22,32,0.55)';
    x.lineWidth = 1.5;
    x.strokeRect(px + 0.5, py + 0.5, w - 1, h - 1);
    x.fillStyle = 'rgba(255,255,255,0.18)';
    x.fillRect(px + 2, py + 2, w - 4, 1);
    if (rnd() < 0.4) for (let i = 4; i < w - 4; i += 9) { x.fillStyle = 'rgba(25,28,40,0.5)'; x.fillRect(px + i, py + 5, 2, 2); }
    if (rnd() < 0.12) for (let i = 6; i < h - 6; i += 5) { x.fillStyle = 'rgba(15,17,26,0.65)'; x.fillRect(px + w * 0.2, py + i, w * 0.55, 2); }
  };
  panel(0, 0, 512, 512, 7);
  for (let i = 0; i < 260; i++) { // wear and dust streaks, running along the hull
    x.fillStyle = `rgba(${rnd() < 0.7 ? '30,24,20' : '255,250,240'},${0.03 + rnd() * 0.07})`;
    x.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 8 + rnd() * 60);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// radiator panels: rows of dark fins with coolant pipes that glow very faintly with waste heat
function radiatorMaps() {
  const make = (paint) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    paint(x);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const colour = make((x) => {
    x.fillStyle = '#1b1d26'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 8) { x.fillStyle = '#2b2f3d'; x.fillRect(0, i, 256, 3); }
    for (let i = 0; i < 256; i += 64) { x.fillStyle = '#454a5c'; x.fillRect(i, 0, 4, 256); }
  });
  const heat = make((x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 64) {
      const g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#ff7a30'); g.addColorStop(1, '#481004');
      x.fillStyle = g; x.fillRect(i + 1, 0, 2, 256);
    }
  });
  return { colour, heat };
}

// a painted surface made in code
function painted(size, paint, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(...repeat);
  return t;
}
const chance = (seed) => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
// baked brick in courses, as the old builders laid it
const brickwork = (repeat) => painted(512, (x, n) => {
  const r = chance(71);
  x.fillStyle = '#6a5a48'; x.fillRect(0, 0, n, n);
  for (let row = 0; row < 32; row++) {
    for (let i = -1; i < 17; i++) {
      const shade = 150 + r() * 60;
      x.fillStyle = `rgb(${shade + 12},${shade * 0.94},${shade * 0.8})`;
      x.fillRect(i * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14);
    }
  }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(60,38,24,${r() * 0.25})`; x.fillRect(r() * n, r() * n, 2 + r() * 20, 1 + r() * 5); }
}, repeat);
// warm windows and doorways, lit from inside
const lamplight = (repeat, share) => painted(512, (x, n) => {
  const r = chance(97);
  x.fillStyle = '#000'; x.fillRect(0, 0, n, n);
  for (let row = 1; row < 16; row += 2) {
    for (let i = 0; i < 40; i++) {
      if (r() > share) continue;
      x.fillStyle = r() < 0.8 ? '#ffb04a' : '#fff0c8';
      x.fillRect(i * 13 + 3, row * 32 + 9, 4, 11);
    }
  }
}, repeat);
const solarCells = () => painted(256, (x, n) => {
  const r = chance(103);
  x.fillStyle = '#0a0d18'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { x.fillStyle = `rgb(${16 + r() * 14},${30 + r() * 22},${70 + r() * 45})`; x.fillRect(i * 32 + 2, j * 16 + 1, 28, 14); }
  x.fillStyle = '#8c8f98';
  for (let i = 0; i <= 256; i += 64) { x.fillRect(i - 1, 0, 2, n); x.fillRect(0, i - 1, n, 2); }
});
const rockFace = () => painted(512, (x, n) => {
  const r = chance(131);
  x.fillStyle = '#5c534c'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 5200; i++) { const v = 40 + r() * 100; x.fillStyle = `rgba(${v + 10},${v},${v - 8},${0.25 + r() * 0.5})`; x.beginPath(); x.arc(r() * n, r() * n, 1 + Math.pow(r(), 3) * 24, 0, 7); x.fill(); }
});

let MATS = null;
export function materials() {
  if (MATS) return MATS;
  const plate = (base, seed, extra) => {
    const map = plating(base, seed);
    return new THREE.MeshStandardMaterial({ map, metalness: 0.45, roughness: 0.48, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07, ...extra });
  };
  const rad = radiatorMaps();
  MATS = {
    hull: plate([196, 200, 208], 11),
    gold: plate([196, 150, 82], 23, { metalness: 0.75, roughness: 0.36 }),   // thermal foil
    dark: plate([74, 78, 90], 37, { metalness: 0.65, roughness: 0.5 }),
    red: plate([150, 62, 48], 41), blue: plate([56, 92, 140], 43), green: plate([74, 116, 92], 47), tan: plate([168, 132, 92], 53),
    radiator: new THREE.MeshStandardMaterial({ map: rad.colour, emissive: 0xffffff, emissiveMap: rad.heat, emissiveIntensity: 0.9, metalness: 0.3, roughness: 0.6, side: THREE.DoubleSide }),
    nozzle: new THREE.MeshStandardMaterial({ color: 0x4a4640, metalness: 0.9, roughness: 0.34, side: THREE.DoubleSide }),
    cyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.5, 1.7) }),
    amber: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.35, 0.75) }),
    solar: (() => { const map = solarCells(); return new THREE.MeshStandardMaterial({ map, metalness: 0.55, roughness: 0.28, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.18, side: THREE.DoubleSide }); })(),
    stone: new THREE.MeshStandardMaterial({ map: brickwork([5, 1]), color: 0xe4dccc, roughness: 0.92, emissive: 0xffffff, emissiveMap: lamplight([5, 1], 0.2), emissiveIntensity: 3.2 }),
    plaster: new THREE.MeshStandardMaterial({ map: brickwork([1, 1]), color: 0xf2ece0, roughness: 0.9, emissive: 0xffffff, emissiveMap: lamplight([1, 1], 0.46), emissiveIntensity: 3.6 }),
    brick: new THREE.MeshStandardMaterial({ map: brickwork([1, 1]), color: 0xefe6d6, roughness: 0.92, emissive: 0x4a2c12 }),
    paving: new THREE.MeshStandardMaterial({ map: brickwork([3, 3]), color: 0xa89a8a, roughness: 0.95, emissive: 0x241608 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3f6a4e, roughness: 0.9, emissive: 0x0c1c14 }),
    rock: new THREE.MeshStandardMaterial({ map: rockFace(), roughness: 0.97, metalness: 0.05, emissive: 0x0c0806 }),
    warm: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.55, 0.8) }),
    sail: new THREE.MeshStandardMaterial({ map: plating([226, 184, 110], 61), metalness: 0.7, roughness: 0.3, emissive: 0x6a4a18, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
  };
  return MATS;
}

// the faint exhaust: brightest at the nozzle, fading away along a widening cone
const plumeMats = {};
function plumeMaterial(color) {
  const key = color.getHexString();
  return (plumeMats[key] ||= new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color } },
    vertexShader: 'varying float vA, vE; void main(){ vA = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 nn = normalMatrix * normal; vE = abs(dot(nn, mv.xyz)) / max(length(nn) * length(mv.xyz), 1e-12); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; varying float vA, vE; void main(){ float a = clamp(1.0 - vA, 0.0, 1.0), f = pow(a, 2.2) * pow(clamp(vE, 0.0, 1.0), 1.5); gl_FragColor = vec4(uColor * (0.5 + 1.4 * pow(a, 6.0)), f * 0.75); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
}

// ---------- shapes ----------
export function kit() {
  const parts = {}, nozzles = [], lamps = [], spinners = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4();
  const put = (mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, into = parts) => {
    geo.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    (into[mat] ||= []).push(geo.index ? geo.toNonIndexed() : geo);
  };
  const k = {
    parts, nozzles, lamps, spinners, put,
    box: (mat, w, h, d, x, y, z, rx, ry, rz) => put(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz),
    // a cylinder lying along the ship
    tube: (mat, r1, r2, len, x, y, z, sides = 20) => put(mat, new THREE.CylinderGeometry(r1, r2, len, sides, 1), x, y, z, Math.PI / 2),
    ball: (mat, r, x, y, z) => put(mat, new THREE.SphereGeometry(r, 20, 14), x, y, z),
    // a rounded body turned on a lathe: [radius, along] pairs from tail to nose
    turned: (mat, profile, x = 0, y = 0, z = 0, flat = 1, wide = 1) => {
      const g = new THREE.LatheGeometry(profile.map(([r, a]) => new THREE.Vector2(r, a)), 28);
      g.rotateX(Math.PI / 2);
      g.scale(wide, flat, 1);
      put(mat, g, x, y, z);
    },
    // a thin bar between two points
    rod: (mat, a, b, r = 0.004) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
      const g = new THREE.CylinderGeometry(r, r, d.length(), 5, 1);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      const mid = A.add(B).multiplyScalar(0.5);
      put(mat, g, mid.x, mid.y, mid.z);
    },
    // an open frame along the ship: four rails with cross braces
    truss: (z0, z1, half, bays) => {
      const c = [[-half, -half], [half, -half], [half, half], [-half, half]];
      for (const [x, y] of c) k.rod('hull', [x, y, z0], [x, y, z1], half * 0.11);
      for (let i = 0; i <= bays; i++) {
        const z = z0 + ((z1 - z0) * i) / bays, zn = z0 + ((z1 - z0) * (i + 1)) / bays;
        for (let j = 0; j < 4; j++) {
          const [x, y] = c[j], [x2, y2] = c[(j + 1) % 4];
          k.rod('dark', [x, y, z], [x2, y2, z], half * 0.07);
          if (i < bays) k.rod('dark', i % 2 ? [x2, y2, z] : [x, y, z], i % 2 ? [x, y, zn] : [x2, y2, zn], half * 0.06);
        }
      }
    },
    // rows of tiny lit windows round a cylinder
    windows: (mat, r, z0, z1, rows, around, from = 0, to = Math.PI * 2) => {
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < around; j++) {
          if ((i * 7 + j * 5) % 4 === 0) continue; // not every cabin is lit
          const a = from + ((to - from) * (j + 0.5)) / around, z = z0 + ((z1 - z0) * (i + 0.5)) / rows;
          put(mat, new THREE.BoxGeometry(0.009, 0.004, 0.014), Math.cos(a) * r, Math.sin(a) * r, z, 0, 0, a - Math.PI / 2);
        }
      }
    },
    // small boxes and pipes scattered over a cylinder: fittings that show how big the ship is
    fittings: (r, z0, z1, n, seed) => {
      let s = seed;
      const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, z = z0 + rnd() * (z1 - z0), h = 0.006 + rnd() * 0.016;
        put(rnd() < 0.65 ? 'dark' : 'hull', rnd() < 0.8 ? new THREE.BoxGeometry(0.012 + rnd() * 0.028, h, 0.012 + rnd() * 0.06) : new THREE.CylinderGeometry(h * 0.7, h * 0.7, 0.03 + rnd() * 0.05, 8),
          Math.cos(a) * r, Math.sin(a) * r, z, 0, 0, a - Math.PI / 2);
      }
    },
    // a flared engine bell with its collar; its exhaust is added to each ship separately
    engine: (x, y, z, r, len) => {
      const bell = new THREE.LatheGeometry([[r * 0.36, 0], [r * 0.34, -r * 0.35], [r * 0.52, -r * 0.8], [r * 0.76, -r * 1.35], [r, -r * 2.1]].map(([a, b]) => new THREE.Vector2(a, b)), 24);
      bell.rotateX(Math.PI / 2);
      put('nozzle', bell, x, y, z);
      k.tube('dark', r * 0.55, r * 0.5, r * 0.5, x, y, z + r * 0.2, 14);
      put('gold', new THREE.TorusGeometry(r * 0.55, r * 0.07, 8, 22), x, y, z);
      nozzles.push({ x, y, z: z - r * 1.9, r, len });
    },
    // a dish aerial on a short mast
    dish: (x, y, z, r, tilt) => {
      const g = new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, 0.75);
      g.rotateX(Math.PI);
      g.translate(0, r, 0);
      put('hull', g, x, y, z, tilt, 0, 0);
      k.rod('dark', [x, y - r * 0.6, z], [x, y + r * 0.45, z], r * 0.07);
    },
    lamp: (x, y, z, color, size) => lamps.push({ x, y, z, color, size }),
  };
  return k;
}

const SHAPES = {
  // the flagship: a command head, a long frame with tanks, a slowly turning habitat wheel, broad radiators
  cruiser(k) {
    k.turned('hull', [[0.001, 0.2], [0.05, 0.2], [0.072, 0.24], [0.072, 0.37], [0.05, 0.43], [0.02, 0.5], [0.001, 0.52]], 0, 0, 0, 0.72, 1.15);
    k.windows('cyan', 0.074, 0.25, 0.36, 3, 22, -0.4, Math.PI + 0.4);
    k.box('cyan', 0.07, 0.012, 0.02, 0, 0.043, 0.41);
    k.truss(-0.3, 0.2, 0.026, 9);
    for (const z of [-0.19, -0.07]) for (const [x, y] of [[0.062, 0], [-0.062, 0], [0, 0.062], [0, -0.062]]) k.ball(z < -0.1 ? 'gold' : 'hull', 0.044, x, y, z);
    for (const s of [-1, 1]) {
      k.box('radiator', 0.24, 0.004, 0.2, s * 0.185, 0, -0.16, 0, s * -0.12, 0);
      k.rod('hull', [s * 0.026, 0, -0.1], [s * 0.3, 0, -0.14], 0.006);
      k.rod('hull', [s * 0.026, 0, -0.22], [s * 0.3, 0, -0.18], 0.006);
    }
    k.tube('dark', 0.06, 0.075, 0.09, 0, 0, -0.34);
    k.fittings(0.07, -0.37, -0.3, 40, 5);
    k.fittings(0.07, 0.22, 0.36, 50, 9);
    k.engine(0, 0, -0.39, 0.042, 0.55);
    for (const [x, y] of [[0.058, 0.03], [-0.058, 0.03], [0, -0.062]]) k.engine(x, y, -0.385, 0.027, 0.36);
    k.dish(0, 0.095, 0.24, 0.045, -0.5);
    k.rod('hull', [0, 0, 0.5], [0, 0, 0.62], 0.003);
    // the habitat wheel
    const wheel = {};
    k.put('hull', new THREE.TorusGeometry(0.17, 0.026, 14, 72), 0, 0, 0, 0, 0, 0, wheel);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      if (i % 5 !== 0) k.put(i % 3 ? 'amber' : 'cyan', new THREE.BoxGeometry(0.009, 0.004, 0.008), Math.cos(a) * 0.197, Math.sin(a) * 0.197, 0, 0, 0, a - Math.PI / 2, wheel);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      k.put('dark', new THREE.CylinderGeometry(0.006, 0.006, 0.17, 8), Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0, 0, 0, a - Math.PI / 2, wheel);
    }
    k.spinners.push({ parts: wheel, z: 0.075, speed: 0.5 });
    k.lamp(-0.31, 0, -0.16, new THREE.Color(1, 0.08, 0.05)); k.lamp(0.31, 0, -0.16, new THREE.Color(0.08, 1, 0.2)); k.lamp(0, 0, 0.625, new THREE.Color(1, 1, 1));
  },
  // a winged crew shuttle: flattened body, dark heat shield, cockpit glass
  shuttle(k) {
    k.turned('hull', [[0.001, -0.3], [0.085, -0.28], [0.11, -0.16], [0.112, 0.06], [0.095, 0.2], [0.06, 0.34], [0.025, 0.43], [0.001, 0.46]], 0, 0, 0, 0.66);
    k.turned('dark', [[0.001, -0.29], [0.086, -0.27], [0.108, -0.14], [0.108, 0.08], [0.085, 0.22], [0.04, 0.37], [0.001, 0.43]], 0, -0.016, 0, 0.62, 1.03);
    k.turned('cyan', [[0.001, 0.2], [0.036, 0.23], [0.036, 0.29], [0.001, 0.34]], 0, 0.047, 0, 0.5);
    k.windows('amber', 0.0745, -0.08, 0.12, 1, 14, 0.15, 0.5);
    k.windows('amber', 0.0745, -0.08, 0.12, 1, 14, Math.PI - 0.5, Math.PI - 0.15);
    for (const s of [-1, 1]) {
      const wing = new THREE.Shape([new THREE.Vector2(0, 0.14), new THREE.Vector2(0.24, -0.19), new THREE.Vector2(0.24, -0.27), new THREE.Vector2(0, -0.27)]);
      const g = new THREE.ExtrudeGeometry(wing, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 1 });
      g.rotateX(Math.PI / 2);
      g.scale(s, 1, 1);
      if (s < 0) { g.index = null; for (const a of Object.values(g.attributes)) { const n = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < n; c++) { const t = a.array[(i + 1) * n + c]; a.array[(i + 1) * n + c] = a.array[(i + 2) * n + c]; a.array[(i + 2) * n + c] = t; } } } // a mirrored part needs its faces turned back
      k.put('hull', g, s * 0.085, -0.01, 0);
      k.box('gold', 0.008, 0.11, 0.11, s * 0.31, 0.04, -0.22, 0, 0, s * -0.35);
      k.engine(s * 0.05, 0, -0.3, 0.036, 0.34);
    }
    k.box('gold', 0.008, 0.1, 0.12, 0, 0.1, -0.22);
    k.fittings(0.07, -0.26, -0.12, 22, 13);
    k.lamp(-0.325, 0.01, -0.22, new THREE.Color(1, 0.08, 0.05)); k.lamp(0.325, 0.01, -0.22, new THREE.Color(0.08, 1, 0.2));
  },
  // a fast courier: small crew head, bare frame, two tanks, four radiator fins and one large engine
  courier(k) {
    k.turned('hull', [[0.001, 0.24], [0.045, 0.25], [0.058, 0.31], [0.045, 0.42], [0.016, 0.5], [0.001, 0.51]]);
    k.windows('cyan', 0.057, 0.28, 0.36, 2, 16, 0, Math.PI);
    k.truss(-0.26, 0.24, 0.018, 10);
    k.ball('gold', 0.068, 0, 0, 0.12);
    k.ball('hull', 0.058, 0, 0, -0.02);
    k.tube('dark', 0.012, 0.012, 0.18, 0, 0.032, 0.06, 8);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      k.box('radiator', 0.15, 0.004, 0.2, Math.cos(a) * 0.105, Math.sin(a) * 0.105, -0.2, 0, 0, a);
    }
    k.tube('dark', 0.036, 0.052, 0.08, 0, 0, -0.31);
    k.fittings(0.044, -0.34, -0.28, 18, 21);
    k.engine(0, 0, -0.36, 0.05, 0.6);
    k.dish(0, 0.07, 0.27, 0.034, -0.3);
    k.lamp(0, 0.19, -0.28, new THREE.Color(1, 0.25, 0.2)); k.lamp(0, 0, 0.52, new THREE.Color(1, 1, 1));
  },
  // a hauler: a bridge, a spine stacked with cargo containers, tanks and a cluster of engines
  freighter(k) {
    k.box('hull', 0.13, 0.09, 0.1, 0, 0, 0.44);
    k.box('dark', 0.1, 0.07, 0.04, 0, 0, 0.51);
    for (let i = 0; i < 9; i++) k.box(i % 4 === 3 ? 'amber' : 'cyan', 0.008, 0.008, 0.004, -0.044 + i * 0.011, 0.022, 0.532);
    k.dish(0.04, 0.08, 0.43, 0.03, -0.2);
    k.truss(-0.3, 0.39, 0.024, 14);
    const colours = ['red', 'blue', 'tan', 'green', 'hull', 'dark'];
    let n = 0;
    for (let i = 0; i < 6; i++) {
      for (const [x, y] of [[0.062, 0], [-0.062, 0], [0, 0.062], [0, -0.062]]) {
        n = (n * 5 + 3 + i) % 17;
        if (n === 7) continue; // an empty slot
        k.box(colours[n % 6], x ? 0.062 : 0.052, x ? 0.052 : 0.062, 0.088, x, y, 0.3 - i * 0.1);
      }
    }
    for (const s of [-1, 1]) { k.ball('gold', 0.056, s * 0.058, 0, -0.34); k.box('radiator', 0.16, 0.004, 0.14, s * 0.19, 0, -0.38); }
    k.tube('dark', 0.062, 0.078, 0.09, 0, 0, -0.42);
    k.fittings(0.072, -0.46, -0.39, 36, 33);
    for (const [x, y] of [[0.044, 0.036], [-0.044, 0.036], [0, -0.048]]) k.engine(x, y, -0.465, 0.034, 0.4);
    k.lamp(-0.27, 0, -0.38, new THREE.Color(1, 0.08, 0.05)); k.lamp(0.27, 0, -0.38, new THREE.Color(0.08, 1, 0.2)); k.lamp(0, 0.1, 0.44, new THREE.Color(1, 1, 1));
  },
  // a solar-sail clipper: a slim hull behind a very large thin square sail held out on booms
  clipper(k) {
    k.turned('hull', [[0.001, -0.2], [0.03, -0.19], [0.045, -0.1], [0.045, 0.12], [0.03, 0.22], [0.001, 0.26]]);
    k.windows('amber', 0.046, -0.06, 0.12, 3, 14, 0, Math.PI);
    k.ball('gold', 0.04, 0, 0, -0.23);
    k.engine(0, 0, -0.27, 0.024, 0.2);
    const R = 0.62, z = 0.34;
    k.rod('hull', [0, 0, 0.2], [0, 0, z + 0.05], 0.008);
    for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { k.rod('hull', [0, 0, z], [x * R, y * R, z - 0.03], 0.005); k.rod('dark', [x * R, y * R, z - 0.03], [0, 0, z + 0.05], 0.0016); }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, g = new THREE.BufferGeometry();
      const p = (r, t, dz) => [Math.cos(t) * r, Math.sin(t) * r, z + dz];
      const pts = [p(0.07, a + 0.05, 0.01), p(R, a + 0.015, -0.03), p(R, a + Math.PI / 2 - 0.015, -0.03), p(0.07, a + Math.PI / 2 - 0.05, 0.01)];
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((j) => pts[j]), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
      g.computeVertexNormals();
      k.put('sail', g);
    }
    k.lamp(R, 0, z - 0.03, new THREE.Color(1, 0.08, 0.05)); k.lamp(-R, 0, z - 0.03, new THREE.Color(0.08, 1, 0.2));
  },
};

// hulls built in Blender (tools/blender/make_ships.py); ships made before one arrives keep the hull drawn in code
const MODELS = {};
export function loadShipModels() {
  const loader = new GLTFLoader();
  for (const key of ['cruiser', 'shuttle', 'courier', 'freighter', 'clipper']) {
    loader.load(`models/ship-${key}.glb`, (gltf) => { MODELS[key] = gltf.scene; }, undefined, () => {});
  }
  for (const key of ['hub', 'tip', 'yard', 'ark', 'gate', 'ziggurat']) { // the stations (tools/blender/make_stations.py)
    loader.load(`models/station-${key}.glb`, (gltf) => { MODELS[key] = gltf.scene; }, undefined, () => {});
  }
}

const built = {};
function shape(key, draw) {
  if (built[key]) return built[key];
  const k = kit();
  draw(k);
  const join = (parts) => Object.entries(parts).map(([mat, list]) => [mat, mergeGeometries(list, false)]);
  const lampGeo = new THREE.SphereGeometry(0.008, 6, 4);
  return (built[key] = { body: join(k.parts), spinners: k.spinners.map((s) => ({ ...s, meshes: join(s.parts) })), nozzles: k.nozzles, lamps: k.lamps, lampGeo });
}

// Builds the thing drawn by draw(kit) into group g, scaled by L. Parts are drawn once per key and shared.
export function craft(g, key, L, draw, flameColor) {
  const S = shape(key, draw), M = materials();
  const hull = new THREE.Group();
  hull.scale.setScalar(L);
  g.add(hull);
  const anim = (g.userData.anim ||= { flames: [], blink: [], spin: [] });
  const model = MODELS[key]; // a hull modelled in Blender replaces the one drawn in code; the flames and lamps stay
  if (model) {
    const part = model.clone(true);
    hull.add(part);
    part.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
    const wheel = part.getObjectByName('SpinWheel');
    if (wheel) anim.spin.push({ obj: wheel, speed: S.spinners[0]?.speed || 0.5 });
    S.spinners.forEach((sp, i) => { const w = part.getObjectByName('SpinWheel' + i); if (w) anim.spin.push({ obj: w, speed: sp.speed }); });
  } else for (const [mat, geo] of S.body) hull.add(new THREE.Mesh(geo, M[mat]));
  if (!model) for (const s of S.spinners) {
    const wheel = new THREE.Group();
    wheel.position.z = s.z;
    for (const [mat, geo] of s.meshes) wheel.add(new THREE.Mesh(geo, M[mat]));
    hull.add(wheel);
    anim.spin.push({ obj: wheel, speed: s.speed });
  }
  for (const n of S.nozzles) {
    const len = n.len * 0.62;
    const geo = new THREE.CylinderGeometry(n.r * 2.1, n.r * 0.8, len, 20, 1, true);
    geo.translate(0, len / 2, 0);
    const f = new THREE.Mesh(geo, plumeMaterial(flameColor));
    f.position.set(n.x, n.y, n.z);
    f.rotation.x = -Math.PI / 2;
    f.userData = { ph: Math.random() * 6, base: 1 };
    hull.add(f);
    anim.flames.push(f);
    // the white-hot throat
    const core = new THREE.Mesh(new THREE.CircleGeometry(n.r * 0.7, 18), new THREE.MeshBasicMaterial({ color: flameColor.clone().multiplyScalar(1.1).addScalar(0.7), side: THREE.DoubleSide }));
    core.position.set(n.x, n.y, n.z + n.r * 0.5);
    hull.add(core);
  }
  for (const l of S.lamps) {
    const base = l.color.clone().multiplyScalar(2.4);
    const mat = new THREE.MeshBasicMaterial({ color: base.clone() });
    const m = new THREE.Mesh(S.lampGeo, mat);
    m.position.set(l.x, l.y, l.z);
    if (l.size) m.scale.setScalar(l.size);
    hull.add(m);
    anim.blink.push({ mat, base, ph: Math.random() * 6, rate: 3 + Math.random() * 3 });
  }
  return g;
}

// Builds a ship of length L into group g (nose toward +Z). cls: cruiser | shuttle | courier | freighter | clipper
export function buildShip(g, cls, L, flameColor) {
  g.userData.anim = { flames: [], blink: [], spin: [] };
  return craft(g, cls, L, SHAPES[cls], flameColor);
}

loadShipModels();
