// How the Earth and the sky look at different times, from the Big Bang to the Sun's death.
// The time machine's clock calls update(E) every frame. The real continents are known well only for the last few hundred
// million years, and earlier ones are drawn as schematic shapes; the future is a projection, not a record.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { loadCountries, paintCountries } from './geo.js';

const YEAR = 365.2425;
const ago = (E) => -(2000 + E / YEAR) + 2026; // years before now (negative = in the future)

// a small seeded random generator, so every visit paints the same Earth
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ---------- painted planets (equirectangular, 1024 x 512) ----------
const W = 1024, H = 512;
const px = (lon) => ((lon + 180) / 360) * W, py = (lat) => ((90 - lat) / 180) * H;
const rgb = (c, k = 1) => `rgb(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0})`;

function blob(g, r, [lon, lat, rx, ry, n], colour, grow = 1) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r());
    const x = px(lon + Math.cos(a) * rx * d), y = py(lat + Math.sin(a) * ry * d), rad = (0.22 + r() * 0.3) * ry * (H / 180) * grow;
    g.fillStyle = typeof colour === 'function' ? colour(y) : colour;
    for (const off of [-W, 0, W]) { g.beginPath(); g.arc(x + off, y, rad, 0, 6.283); g.fill(); }
  }
}

// lands: [lon, lat, half-width deg, half-height deg, blobs]
function paintWorld({ ocean, shelf, land, lands, seed, polar = 0.9, speck = 0.12 }) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = rgb(ocean); g.fillRect(0, 0, W, H);
  for (const l of lands) blob(g, r, l, rgb(shelf), 1.9);
  for (const l of lands) blob(g, r, l, (y) => rgb(land, 0.82 + 0.3 * r() - Math.abs(y - H / 2) / H * 0.1));
  // lighter and darker patches on the land, for a little relief
  for (const l of lands) blob(g, r, [l[0], l[1], l[2] * 0.9, l[3] * 0.9, Math.round(l[4] * 0.5)], () => `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${speck * r()})`, 0.45);
  if (polar) { // thin polar ice
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgba(235,245,255,${polar})`); grad.addColorStop(0.07, 'rgba(235,245,255,0)');
    grad.addColorStop(0.93, 'rgba(235,245,255,0)'); grad.addColorStop(1, `rgba(235,245,255,${polar})`);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
  }
  return c;
}

function paintLava(cool = 0) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(77);
  g.fillStyle = rgb([34 - cool * 10, 12, 8]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 700; i++) { // patches of cooling crust
    g.fillStyle = `rgba(${40 + r() * 40 | 0},${18 + r() * 16 | 0},12,0.5)`;
    g.beginPath(); g.arc(r() * W, r() * H, 6 + r() * 40, 0, 6.283); g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 150; i++) { // glowing cracks
    let x = r() * W, y = r() * H, a = r() * 6.283;
    g.strokeStyle = `rgba(255,${90 + r() * 90 | 0},${10 + r() * 30 | 0},${0.55 + r() * 0.4})`;
    g.lineWidth = 0.8 + r() * 2.6; g.shadowColor = '#ff6a10'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * (14 + r() * 24); y += Math.sin(a) * (14 + r() * 24); g.lineTo(x, y); }
    g.stroke();
  }
  g.shadowBlur = 0;
  return c;
}

// schematic continents of each age: [centre lon, centre lat, half-width, half-height, number of blobs]
const PANGAEA = [[-10, 25, 55, 55, 60], [20, -30, 40, 28, 28], [75, 40, 40, 28, 36], [110, -40, 18, 10, 8], [-60, -50, 10, 10, 4]];
const WORLDS = {
  archean: { ocean: [8, 38, 70], shelf: [18, 62, 96], land: [96, 82, 66], seed: 11, lands: [[-100, 40, 14, 8, 8], [30, -20, 12, 8, 7], [120, 30, 12, 7, 6], [-30, -50, 10, 6, 5], [160, -30, 8, 5, 4]] },
  rodinia: { ocean: [8, 40, 78], shelf: [20, 66, 102], land: [118, 92, 70], seed: 21, lands: [[-40, 5, 60, 36, 90], [80, -45, 18, 8, 12]] },
  gondwana: { ocean: [8, 42, 84], shelf: [22, 70, 108], land: [128, 100, 72], seed: 31, lands: [[10, -45, 55, 32, 70], [-85, 0, 28, 12, 18], [105, 10, 28, 14, 22], [-20, 25, 12, 8, 6]] },
  carbon: { ocean: [8, 44, 90], shelf: [24, 82, 114], land: [58, 110, 54], seed: 41, lands: PANGAEA },
  split: { ocean: [8, 46, 96], shelf: [26, 90, 120], land: [70, 112, 58], seed: 51, lands: [[-95, 40, 36, 20, 36], [-25, -15, 16, 30, 20], [20, 20, 18, 16, 14], [70, 50, 48, 22, 40], [75, -5, 14, 10, 10], [130, -25, 16, 10, 10], [-30, -85, 70, 6, 12]] },
  // the future
  ultima: { ocean: [8, 44, 92], shelf: [24, 84, 112], land: [150, 126, 82], seed: 61, lands: [[15, 5, 80, 45, 140]], polar: 0.5 },
  dry: { ocean: [90, 70, 52], shelf: [112, 88, 62], land: [150, 112, 74], seed: 71, lands: [[15, 5, 80, 45, 140]], polar: 0 },
};

// ---------- the stages ----------
// the oldest first: [years ago when this stage begins, key]
const PAST = [[4.57e9, 'lava'], [4.4e9, 'hadean'], [3.8e9, 'archean'], [1.8e9, 'rodinia'], [0.54e9, 'gondwana'], [0.47e9, 'gondwanaGreen'],
  [0.3e9, 'carbon'], [0.18e9, 'split'], [0.066e9, 'modern'], [110000, 'ice'], [11700, 'modern']];
const FUTURE = [[-0.1e9, 'ultima'], [-0.7e9, 'ultimaDry'], [-1.2e9, 'dry'], [-4.8e9, 'lava'], [-7.4e9, 'cinder']];
function stageOf(a) {
  if (a > 4.57e9) return 'void';
  if (a >= 0) { let key = 'modern'; for (const [from, k] of PAST) if (a <= from) key = k; if (a < 11700) key = 'modern'; return key; }
  let key = 'modern'; for (const [from, k] of FUTURE) if (a <= from) key = k; return key;
}

export function createEpochs({ byId, solRoot, backdrop, labels, isSol, camera, dom }) {
  const earth = byId.earth, moon = byId.moon, sun = byId.sun;
  const mat = earth.mesh.material;
  const home = { map: mat.map, bump: mat.bumpMap, emissive: mat.emissiveMap, emI: mat.emissiveIntensity, color: mat.color.clone() };
  const cache = {};
  const tex = (key, make) => {
    if (!cache[key]) { const t = new THREE.CanvasTexture(make()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache[key] = t; }
    return cache[key];
  };
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(circle at 50% 50%,#fff 0%,#ffe9b8 18%,rgba(255,200,120,.5) 45%,rgba(255,160,60,0) 75%)';
  document.body.appendChild(veil);

  let current = null, flash = 0;
  const sunMat = sun.mesh.material, sunColour = sunMat.color.clone();

  function look(key) {
    const set = (map, o = {}) => {
      mat.map = map; mat.bumpMap = o.bump === undefined ? null : o.bump; mat.emissiveMap = o.lights === undefined ? null : o.lights;
      mat.emissiveIntensity = o.glow ?? 0; mat.color.copy(o.colour || new THREE.Color(1, 1, 1)); mat.needsUpdate = true;
    };
    const cloud = (v) => { if (earth.clouds) earth.clouds.visible = v > 0; if (earth.clouds) earth.clouds.material.opacity = v; };
    earth.mesh.visible = true; earth.atmos && (earth.atmos.visible = true);
    switch (key) {
      case 'void': earth.mesh.visible = false; if (earth.atmos) earth.atmos.visible = false; cloud(0); break;
      case 'lava': set(tex('lava', () => paintLava(0)), { lights: tex('lava', () => paintLava(0)), glow: 1.8, colour: new THREE.Color(1.5, 1.2, 1) }); cloud(0); earth.atmos && (earth.atmos.visible = false); break;
      case 'hadean': set(tex('hadean', () => paintLava(1)), { lights: tex('lava', () => paintLava(0)), glow: 0.7 }); cloud(0.35); break;
      case 'archean': set(tex('archean', () => paintWorld({ ...WORLDS.archean, polar: 0 })), {}); cloud(0.45); break;
      case 'rodinia': set(tex('rodinia', () => paintWorld(WORLDS.rodinia)), {}); cloud(0.6); break;
      case 'gondwana': set(tex('gondwana', () => paintWorld(WORLDS.gondwana)), {}); cloud(0.7); break;
      case 'gondwanaGreen': set(tex('gondwanaGreen', () => paintWorld({ ...WORLDS.gondwana, land: [64, 112, 56], seed: 32 })), {}); cloud(0.8); break;
      case 'carbon': set(tex('carbon', () => paintWorld(WORLDS.carbon)), {}); cloud(0.85); break;
      case 'split': set(tex('split', () => paintWorld(WORLDS.split)), {}); cloud(0.9); break;
      case 'ice': set(tex('ice', () => iceMap(home.map.image)), { bump: home.bump }); cloud(0.95); break;
      case 'ultima': set(tex('ultima', () => paintWorld({ ...WORLDS.ultima, land: [70, 112, 58] })), {}); cloud(0.85); break;
      case 'ultimaDry': set(tex('ultimaDry', () => paintWorld(WORLDS.ultima)), {}); cloud(0.6); break;
      case 'dry': set(tex('dry', () => paintWorld(WORLDS.dry)), {}); cloud(0.15); break;
      case 'cinder': set(tex('cinder', () => paintLava(1)), { colour: new THREE.Color(0.55, 0.5, 0.5) }); cloud(0); earth.atmos && (earth.atmos.visible = false); break;
      default: set(home.map, { bump: home.bump, lights: home.emissive, glow: home.emI }); mat.color.copy(home.color); cloud(0.95); break;
    }
  }

  // the Earth with ice sheets of the last glacial period laid over the real map
  function iceMap(img) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
    const sheet = (lon, lat, rx, ry) => {
      const grad = g.createRadialGradient(px(lon), py(lat), 0, px(lon), py(lat), ry * (H / 180));
      grad.addColorStop(0, 'rgba(240,248,255,0.95)'); grad.addColorStop(0.75, 'rgba(240,248,255,0.8)'); grad.addColorStop(1, 'rgba(240,248,255,0)');
      g.save(); g.translate(px(lon), py(lat)); g.scale(rx / ry, 1); g.translate(-px(lon), -py(lat)); g.fillStyle = grad;
      g.beginPath(); g.arc(px(lon), py(lat), ry * (H / 180), 0, 6.283); g.fill(); g.restore();
    };
    sheet(-100, 58, 46, 26); sheet(-42, 74, 26, 12); sheet(14, 61, 34, 18); sheet(62, 68, 30, 12); sheet(-120, 52, 22, 14); sheet(0, 90, 120, 10);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(240,248,255,0.95)'); grad.addColorStop(0.1, 'rgba(240,248,255,0)'); grad.addColorStop(0.9, 'rgba(240,248,255,0)'); grad.addColorStop(1, 'rgba(240,248,255,1)');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    return c;
  }

  // ---------- map pins on the Earth ----------
  const pins = new THREE.Group(); earth.mesh.add(pins);
  const pinMat = new THREE.MeshBasicMaterial({ color: 0xff5a3c, toneMapped: false });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const place = (lat, lon, h = 1) => { // three's sphere: lon 0 faces +x, east turns toward -z
    const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
    return new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)).multiplyScalar(earth.r * h);
  };
  function setPins(points) {
    pins.clear();
    (points || []).forEach(([lat, lon]) => {
      const m = new THREE.Group();
      m.position.copy(place(lat, lon, 1.005));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), m.position.clone().normalize());
      const dot = new THREE.Mesh(new THREE.SphereGeometry(earth.r * 0.012, 12, 8), pinMat);
      const ring = new THREE.Mesh(new THREE.RingGeometry(earth.r * 0.02, earth.r * 0.026, 40), ringMat.clone());
      ring.userData.pulse = true; m.add(dot, ring); pins.add(m);
    });
  }
  // ---------- the time machine's landing: a small copper machine comes down on the spot, in a column of light ----------
  const landing = new THREE.Group(); earth.mesh.add(landing);
  let landBorn = -1, landParts = null;
  function setLanding(pt) {
    landing.clear(); landParts = null; landBorn = -1;
    if (!pt) return;
    const k = earth.r * 0.055, root = new THREE.Group();
    root.position.copy(place(pt.lat, pt.lon, 1.002));
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), root.position.clone().normalize());
    const copper = new THREE.MeshStandardMaterial({ color: 0xc27a45, metalness: 1, roughness: 0.28, emissive: 0x4a2208, emissiveIntensity: 0.9 }), brass = new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 1, roughness: 0.25, emissive: 0x3a2a08, emissiveIntensity: 0.7 });
    const glass = new THREE.MeshBasicMaterial({ color: 0x8feaff, transparent: true, opacity: 0.55, toneMapped: false });
    const machine = new THREE.Group(); root.add(machine);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36 * k, 0.36 * k, 1.5 * k, 28), glass); drum.rotation.z = Math.PI / 2; drum.position.z = 0.62 * k; machine.add(drum);
    for (const x of [-0.7, 0, 0.7]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.37 * k, 0.04 * k, 8, 28), brass); band.rotation.y = Math.PI / 2; band.position.set(x * k, 0, 0.62 * k); machine.add(band); }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.37 * k, 20, 12), copper); nose.scale.set(0.5, 1, 1); nose.position.set(0.82 * k, 0, 0.62 * k); machine.add(nose);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * k, 0.3 * k, 0.7 * k, 24), copper); tail.rotation.z = Math.PI / 2; tail.position.set(-1.05 * k, 0, 0.62 * k); machine.add(tail);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * k, 0.13 * k, 0.5 * k, 14), copper); stack.rotation.x = Math.PI / 2; stack.position.set(0.25 * k, 0, 1.1 * k); machine.add(stack);
    for (const x of [-0.55, 0.55]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.26 * k, 0.04 * k, 8, 24), copper); w.rotation.x = Math.PI / 2; w.rotation.y = 0; w.position.set(x * k, 0.4 * k, 0.28 * k); machine.add(w); const w2 = w.clone(); w2.position.y = -0.4 * k; machine.add(w2); }
    const beamGeo = new THREE.CylinderGeometry(0.55 * k, 1.1 * k, 16 * k, 40, 1, true); beamGeo.rotateX(Math.PI / 2); beamGeo.translate(0, 0, 8 * k);
    const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying float vH; void main(){ vH = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uK; varying float vH; void main(){ float v = clamp(vH / ${(16 * k).toFixed(5)}, 0.0, 1.0); gl_FragColor = vec4(vec3(0.3, 0.85, 1.0) * (1.0 + (1.0 - v)), pow(1.0 - v, 1.6) * 0.5 * uK); }` }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9 * k, 1.0 * k, 64), new THREE.MeshBasicMaterial({ color: 0x8feaff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    root.add(beam, ring); landing.add(root);
    landParts = { machine, beam, ring, k };
  }
  // ---------- the secret lab where the time machine was built: a domed hangar in a remote desert (imaginary), with a mast and a blinking light ----------
  const LAB = { lat: -23.9, lon: -68.3 };
  const lab = new THREE.Group(); lab.visible = false; earth.mesh.add(lab);
  const labTag = document.createElement('div'); labTag.className = 'lab-tag'; labTag.innerHTML = '<b>Secret lab · underground</b><span>deep under the desert, where the time machine was built (imaginary)</span>'; labTag.style.display = 'none';
  (labels && labels.parentElement ? labels.parentElement : document.body).appendChild(labTag);
  let labBlink = null, labHit = null;
  {
    const k = earth.r * 0.02, root = new THREE.Group();
    root.position.copy(place(LAB.lat, LAB.lon, 1.001));
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), root.position.clone().normalize());
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a96a3, metalness: 0.85, roughness: 0.4, emissive: 0x101a24, emissiveIntensity: 0.8 });
    // on the surface there is only a blast door in the sand, a vent and a blinking light: the lab itself is deep underground
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.7 * k, 1.8 * k, 0.1 * k, 40), new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.5, roughness: 0.7 })); pad.rotation.x = Math.PI / 2; pad.position.z = 0.04 * k; root.add(pad);
    const door = new THREE.Mesh(new THREE.CylinderGeometry(1.2 * k, 1.2 * k, 0.12 * k, 40), steel); door.rotation.x = Math.PI / 2; door.position.z = 0.1 * k; root.add(door);
    const doorRing = new THREE.Mesh(new THREE.RingGeometry(0.95 * k, 1.05 * k, 48), new THREE.MeshBasicMaterial({ color: 0x6ff2ff, side: THREE.DoubleSide, toneMapped: false })); doorRing.position.z = 0.17 * k; root.add(doorRing);
    for (let i = 0; i < 2; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7 * k, 0.12 * k, 0.04 * k), steel); bar.position.z = 0.18 * k; bar.rotation.z = i * Math.PI / 2 + 0.4; root.add(bar); }
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * k, 0.2 * k, 0.9 * k, 10), steel); vent.rotation.x = Math.PI / 2; vent.position.set(1.9 * k, 0.5 * k, 0.45 * k); root.add(vent);
    labBlink = new THREE.Mesh(new THREE.SphereGeometry(0.11 * k, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false })); labBlink.position.set(1.9 * k, 0.5 * k, 1.0 * k); root.add(labBlink);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(2.1 * k + i * 0.7 * k, 2.16 * k + i * 0.7 * k, 48), new THREE.MeshBasicMaterial({ color: 0x6ff2ff, transparent: true, opacity: 0.35 - i * 0.09, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); r.position.z = 0.02 * k; root.add(r); }
    // an x-ray of what lies under it: a shaft going down into the Earth to a hollow cavern, drawn through the rock
    const xr = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false };
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * k, 0.09 * k, 11 * k, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x6ff2ff, opacity: 0.55, side: THREE.DoubleSide, ...xr })); shaft.rotation.x = Math.PI / 2; shaft.position.z = -5.5 * k; shaft.renderOrder = 20; root.add(shaft);
    const cave = new THREE.Mesh(new THREE.SphereGeometry(3 * k, 20, 12), new THREE.MeshBasicMaterial({ color: 0x6ff2ff, opacity: 0.22, wireframe: true, ...xr })); cave.scale.set(1, 1, 0.55); cave.position.z = -12 * k; cave.renderOrder = 20; root.add(cave);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.5 * k, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffb060, opacity: 0.9, ...xr })); core.position.z = -12.4 * k; core.renderOrder = 21; root.add(core);
    labHit = new THREE.Mesh(new THREE.SphereGeometry(3.4 * k, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); root.add(labHit);
    lab.add(root);
  }
  const labV = new THREE.Vector3(), labN = new THREE.Vector3(), labC = new THREE.Vector3();
  function pickLab(ev) { // a tap on the lab itself
    if (!lab.visible) return false;
    const r = dom.getBoundingClientRect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    rc.setFromCamera(ndc, camera); return rc.intersectObject(labHit, false).length > 0;
  }
  const aimV = new THREE.Vector3();
  // the direction from the Earth's centre out through a place: the camera swings round to it
  function worldDir(lat, lon, out) { earth.mesh.updateWorldMatrix(true, false); const w = place(lat, lon).applyMatrix4(earth.mesh.matrixWorld); earth.mesh.getWorldPosition(aimV); return out.copy(w).sub(aimV).normalize(); }

  // ---------- today's countries: outlines on the globe, and finding the country under a click ----------
  let geo = null, picked = null, bordersOn = false;
  const bc = document.createElement('canvas'); bc.width = 4096; bc.height = 2048;
  const bTex = new THREE.CanvasTexture(bc); bTex.colorSpace = THREE.SRGBColorSpace; bTex.anisotropy = 8;
  const borders = new THREE.Mesh(new THREE.SphereGeometry(earth.r * 1.004, 96, 64), new THREE.MeshBasicMaterial({ map: bTex, transparent: true, depthWrite: false, toneMapped: false }));
  borders.visible = false; earth.mesh.add(borders);
  const repaint = () => { if (!geo) return; paintCountries(bc, geo.list, { fill: picked, width: 1.7 }); bTex.needsUpdate = true; };
  const geoReady = loadCountries().then((g) => { geo = g; repaint(); return g; }).catch((err) => { console.warn('countries', err); return null; });
  function setCountry(c) { picked = c; repaint(); }
  const rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
  // the country (and the latitude and longitude) under a click on the Earth, or null when the click missed it
  function pick(ev) {
    if (!geo || !borders.visible) return null;
    const r = dom.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    rc.setFromCamera(ndc, camera);
    const hit = rc.intersectObject(earth.mesh, false)[0];
    if (!hit) return null;
    const p = earth.mesh.worldToLocal(hit.point.clone()), len = p.length();
    const lat = (Math.asin(p.y / len) * 180) / Math.PI, lon = (Math.atan2(-p.z, p.x) * 180) / Math.PI;
    return { lat, lon, country: geo.find(lat, lon) };
  }

  // ---------- journeys: trails that grow across the Earth with the clock ----------
  const trails = new THREE.Group(); earth.mesh.add(trails);
  const lineMats = [];
  const unit = (lat, lon) => place(lat, lon, 1).normalize();
  function arcPoints(wp, lift = 1.006) { // waypoints joined by great circles, as points just above the surface
    const out = [];
    for (let i = 0; i < wp.length - 1; i++) {
      const a = unit(...wp[i]), b = unit(...wp[i + 1]), w = Math.acos(Math.min(1, Math.max(-1, a.dot(b)))), steps = Math.max(3, Math.ceil(w / 0.03));
      for (let k = i ? 1 : 0; k <= steps; k++) {
        const t = k / steps, sw = Math.sin(w) || 1;
        const v = a.clone().multiplyScalar(Math.sin((1 - t) * w) / sw).addScaledVector(b, Math.sin(t * w) / sw);
        out.push(v.multiplyScalar(earth.r * (lift + 0.012 * Math.sin(Math.PI * t) * Math.min(1, w))));
      }
    }
    return out;
  }
  let live = []; // { line, head, n, t0, t1, flow, count }
  function clearTrails() {
    live.forEach((r) => { r.line.geometry.dispose(); r.line.material.dispose(); r.head.geometry.dispose(); r.head.material.dispose(); });
    trails.clear(); live = []; lineMats.length = 0;
  }
  // routes: [{ paths: [{ p, t0, t1, color }], flow }]
  function setRoutes(routes) {
    clearTrails();
    (routes || []).forEach((rt) => rt.paths.forEach((path, i) => {
      const pts = arcPoints(path.p);
      if (pts.length < 2) return;
      const geom = new LineGeometry(); geom.setPositions(pts.flatMap((v) => [v.x, v.y, v.z]));
      const mat = new LineMaterial({ color: path.color, linewidth: 3.2, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
      mat.resolution.set(innerWidth, innerHeight); lineMats.push(mat);
      const line = new Line2(geom, mat); line.frustumCulled = false; line.renderOrder = 6;
      const head = new THREE.Mesh(new THREE.SphereGeometry(earth.r * 0.016, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
      head.visible = false;
      trails.add(line, head);
      live.push({ line, head, pts, n: pts.length - 1, t0: path.t0, t1: path.t1, flow: !!rt.flow, rt: rt.rt, i });
    }));
  }
  const putHead = (r, f) => { // a point a fraction f of the way along the trail
    const x = Math.min(r.n - 0.0001, f * r.n), k = Math.floor(x);
    r.head.position.copy(r.pts[k]).lerp(r.pts[k + 1], x - k); r.head.visible = true;
  };
  function updateTrails(y, t) {
    for (const r of live) {
      let f, headF = null;
      if (r.flow) { // a trade that kept going: the whole route while it lasted, with markers flowing along it
        const on = y >= r.rt[0] && y <= r.rt[1];
        f = y < r.rt[0] ? 0 : 1; r.line.material.opacity = on ? 0.8 : 0.35;
        if (on) headF = (t * 0.1 + r.i * 0.23) % 1;
      } else {
        f = r.t1 > r.t0 ? Math.min(1, Math.max(0, (y - r.t0) / (r.t1 - r.t0))) : y >= r.t0 ? 1 : 0;
        r.line.material.opacity = f >= 1 ? 0.55 : 0.95;
        headF = f > 0 && f < 1 ? f : null;
      }
      r.line.geometry.instanceCount = Math.floor(f * r.n);
      r.line.visible = f > 0;
      if (headF === null) r.head.visible = false; else putHead(r, headF);
    }
  }
  addEventListener('resize', () => lineMats.forEach((m) => m.resolution.set(innerWidth, innerHeight)));

  function update(E, dt, t) {
    const a = ago(E);
    const key = stageOf(a);
    if (key !== current) { current = key; look(key); }
    const void_ = key === 'void';
    solRoot.visible = isSol() && !void_; // before the Sun was born there is nothing to see but the dark
    moon.holder.visible = !void_ && a < 4.51e9; // the Moon forms later
    if (labels) labels.style.display = void_ ? 'none' : '';
    backdrop.visible = isSol() && a < 13.6e9; // no stars until the first ones light up
    // the Sun grows into a red giant, then shrinks to a white dwarf
    const f = -a; // years from now
    let s = 1, col = null;
    if (f > 4.6e9) {
      if (f < 5.0e9) s = 1 + 0.6 * ((f - 4.6e9) / 0.4e9);
      else if (f < 7.4e9) s = 1.6 + 10 * ((f - 5.0e9) / 2.4e9);
      else if (f < 7.7e9) s = 11.6 - 11.4 * ((f - 7.4e9) / 0.3e9);
      else s = 0.2;
      col = f < 7.4e9 ? new THREE.Color(1.8, 0.7, 0.3) : new THREE.Color(0.9, 1.1, 1.8);
    }
    sun.mesh.scale.setScalar(s);
    sunMat.color.copy(col || sunColour);
    // the Big Bang glow, and the first light
    const bb = (13.8e9 - a) / 0.25e9; // 0 at the Big Bang
    flash = bb < 1 ? 1 - Math.max(0, bb) : 0;
    veil.style.opacity = String(flash * 0.95);
    const yr = 2000 + E / YEAR;
    bordersOn = isSol() && yr > -12000 && yr < 2300; // today's borders only make sense near our own time
    borders.visible = bordersOn && !!geo;
    updateTrails(yr, t);
    if (key === 'modern') mat.emissiveIntensity = home.emI * Math.min(1, Math.max(0, (yr - 1880) / 90)); // no city lights before electric light
    // pulse the pins
    if (landParts) { // drop in from above, flare the column when it touches down, then settle into a gentle glow
      if (landBorn < 0) landBorn = t; const a = t - landBorn, d = Math.min(1, a / 1.4), e = 1 - Math.pow(1 - d, 3), { machine, beam, ring, k } = landParts;
      machine.position.z = (1 - e) * 9 * k; machine.rotation.x = (1 - e) * 0.6;
      const hit = Math.max(0, a - 1.4), flare = hit < 1.2 ? Math.exp(-hit * 2.2) : 0;
      beam.material.uniforms.uK.value = 0.5 + 0.2 * Math.sin(t * 3) + flare * 1.6 + (1 - e) * 0.6;
      ring.material.opacity = hit > 0 && hit < 1.6 ? 0.9 * (1 - hit / 1.6) : 0; ring.scale.setScalar(1 + hit * 5);
    }
    lab.visible = isSol() && yr > 1950 && yr < 2300;   // the lab stands in our own time
    if (lab.visible) { // the tag follows the lab on screen while it faces us
      labBlink.visible = Math.sin(t * 5) > 0;
      earth.mesh.updateWorldMatrix(true, false); labV.copy(place(LAB.lat, LAB.lon, 1.0)).applyMatrix4(earth.mesh.matrixWorld); earth.mesh.getWorldPosition(labC);
      labN.copy(labV).sub(labC).normalize(); const facing = labN.dot(camera.position.clone().sub(labV).normalize()) > 0.15;
      const sp = labV.clone().project(camera), on = facing && sp.z < 1 && Math.abs(sp.x) < 1.1 && Math.abs(sp.y) < 1.1 && camera.position.distanceTo(labC) < earth.r * 14;
      labTag.style.display = on ? '' : 'none'; if (on) labTag.style.transform = `translate(${((sp.x * 0.5 + 0.5) * innerWidth).toFixed(0)}px, ${((-sp.y * 0.5 + 0.5) * innerHeight - 26).toFixed(0)}px) translate(-50%, -100%)`;
    } else labTag.style.display = 'none';
    pins.children.forEach((m, i) => { const r = m.children[1]; if (r) { const k = (t * 0.9 + i * 0.3) % 1; r.scale.setScalar(1 + k * 2.2); r.material.opacity = 0.9 * (1 - k); } });
  }
  return { update, setPins, setLanding, pickLab, lab: LAB, worldDir, pick, setCountry, setRoutes, geoReady, countryAt: (lat, lon) => (geo ? geo.find(lat, lon) : null), stageOf: (E) => stageOf(ago(E)) };
}
