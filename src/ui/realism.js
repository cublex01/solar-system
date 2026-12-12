// What makes the walk-in lab look like a real place: surfaces with grain and relief, soft reflections, shadows where
// things meet the floor, a paved forecourt at the door, and a gentle glow round the lights.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ------------------------------------------------------------------ surfaces: colour, relief and shine, drawn on canvases
const canvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const texture = (c, repeat, srgb) => {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(repeat[0], repeat[1]); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
function speckle(c, n, lo, hi, alpha, w, h) {
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { const v = Math.round(lo + Math.random() * (hi - lo)); g.fillStyle = `rgba(${v},${v},${v},${alpha})`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 1 + Math.random() * w, 1 + Math.random() * h); }
}
function cloud(c, n, r, alpha, light = 255, dark = 0) {   // broad patches, so no surface is one flat tone
  const g = c.getContext('2d'), N = c.width;
  for (let i = 0; i < n; i++) {
    const x = Math.random() * N, y = Math.random() * N, s = r * (0.4 + Math.random()), v = Math.random() < 0.5 ? light : dark;
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {   // wrapped, so the tile has no seam
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); gr.addColorStop(0, `rgba(${v},${v},${v},${alpha})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr; g.fillRect(x + dx - s, y + dy - s, s * 2, s * 2);
    }
  }
}
function normals(height, strength) {   // turn a height drawing into the relief the light sees
  const N = height.width, src = height.getContext('2d').getImageData(0, 0, N, N).data, out = canvas(N), g = out.getContext('2d'), img = g.createImageData(N, N);
  const h = (x, y) => src[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (h(x - 1, y) - h(x + 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength, len = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    img.data[i] = (dx / len * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / len * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return out;
}
function surface({ base, grooves = 0, grain = 2500, patches = 40, rough = 180, roughSpread = 0.14, bump = 2.2, repeat = [1, 1], mottle = 0.05, N = 512 }) {
  const a = canvas(N), h = canvas(N), r = canvas(N), ag = a.getContext('2d'), hg = h.getContext('2d'), rg = r.getContext('2d');
  ag.fillStyle = base; ag.fillRect(0, 0, N, N); hg.fillStyle = '#808080'; hg.fillRect(0, 0, N, N); rg.fillStyle = `rgb(${rough},${rough},${rough})`; rg.fillRect(0, 0, N, N);
  cloud(a, patches, N / 6, mottle); speckle(a, grain, 60, 220, 0.16, 2, 2);
  speckle(h, grain * 3, 90, 170, 0.35, 2, 2);
  cloud(r, patches * 2, N / 8, roughSpread);   // smudges and worn patches change how it shines
  if (grooves) {
    const lines = [0, N / 2];
    for (const p of lines) {
      for (const [g, w, col] of [[hg, 7, '#202020'], [ag, 3, 'rgba(40,48,58,0.55)'], [rg, 6, '#e6e6e6']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p + 1, 0); g.lineTo(p + 1, N); g.moveTo(0, p + 1); g.lineTo(N, p + 1); g.stroke(); }
    }
  }
  return { map: texture(a, repeat, true), normalMap: texture(normals(h, bump), repeat, false), roughnessMap: texture(r, repeat, false) };
}

export function surfaces() {
  return {
    floor: surface({ base: '#878f9a', mottle: 0.04, grain: 5000, patches: 60, rough: 70, roughSpread: 0.2, bump: 0.7 }),
    wall: surface({ base: '#a7aeb7', mottle: 0.018, grooves: 1, grain: 1800, rough: 165, bump: 2.4 }),
    concrete: surface({ base: '#8d939a', mottle: 0.04, grain: 7000, patches: 90, rough: 215, bump: 3.2 }),
    metal: surface({ base: '#d8dce2', mottle: 0.025, grain: 900, patches: 50, rough: 130, roughSpread: 0.22, bump: 0.8 }),
    sand: surface({ base: '#8f7656', grain: 11000, patches: 80, rough: 245, roughSpread: 0.04, bump: 4, repeat: [240, 240] }),
    paving: surface({ base: '#6f757d', grooves: 1, grain: 7000, patches: 70, rough: 200, bump: 3 }),
    asphalt: surface({ base: '#3f4550', grain: 12000, patches: 60, rough: 215, bump: 4, repeat: [3, 70] }),
  };
}

// ------------------------------------------------------------------ soft reflections of a lit room on everything shiny
export function reflections(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); return tex;
}

// ------------------------------------------------------------------ shadows where things meet the floor
let blobTex = null, edgeTex = null;
function blob() {
  if (blobTex) return blobTex;
  const c = canvas(128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.62)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (blobTex = new THREE.CanvasTexture(c));
}
function edge() {
  if (edgeTex) return edgeTex;
  const c = canvas(64), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (edgeTex = new THREE.CanvasTexture(c));
}
function decal(w, d, map, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = -1; return m;
}
export function contactShadow(parent, x, z, w, d = w, opacity = 0.5, y = 0.026) { const m = decal(w, d, blob(), opacity); m.position.set(x, y, z); parent.add(m); return m; }
// along the foot of a wall from (x0, z0) to (x1, z1); the shade fades towards the side (nx, nz)
export function wallShadow(parent, x0, z0, x1, z1, nx, nz, depth = 0.8, opacity = 0.42) {
  const len = Math.hypot(x1 - x0, z1 - z0), m = decal(len, depth, edge(), opacity);
  m.rotation.z = Math.atan2(nx, nz) + Math.PI; m.position.set((x0 + x1) / 2 + nx * depth / 2, 0.024, (z0 + z1) / 2 + nz * depth / 2); parent.add(m); return m;
}

// ------------------------------------------------------------------ the paved forecourt between the road and the door
export function forecourt(paving) {
  const g = new THREE.Group();
  const stone = (x0, x1, z0, z1, y) => {
    const w = x1 - x0, d = z1 - z0, geo = new THREE.PlaneGeometry(w, d), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i) * d / 2);   // a slab every metre
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ ...paving, roughness: 1, metalness: 0.05 }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); g.add(m);
  };
  stone(-13.4, 13.4, 10.36, 14.6, 0.03);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a96a6, metalness: 0.9, roughness: 0.35 }), kerb = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.85 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false });
  const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
  box(5.6, 0.02, 0.5, 0, 0.035, 10.62, steel);                                      // the threshold plate
  for (let x = -2.5; x <= 2.5; x += 0.25) box(0.05, 0.006, 0.4, x, 0.048, 10.62, kerb);
  for (const s of [-1, 1]) {
    box(10.2, 0.09, 0.22, s * 8.3, 0.045, 14.6, kerb);                              // kerbs either side of where the road arrives
    box(0.08, 0.012, 3.5, s * 3.25, 0.038, 12.6, glow);                             // guide lights to the door
    box(0.22, 0.09, 4.24, s * 13.4, 0.045, 12.48, kerb);
  }
  return g;
}

// ------------------------------------------------------------------ the glow round bright things (left off where it would be too slow)
export function makeGlow(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio();
  const target = new THREE.WebGLRenderTarget(size.x * ratio, size.y * ratio, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target), pass = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.16, 0.35, 0.96);
  composer.addPass(pass); composer.addPass(bloom); composer.addPass(new OutputPass());
  return {
    resize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); },
    render(s) { pass.scene = s; composer.render(); },
  };
}
