// The building blocks of the cities on Nibiru: towers with real-looking windows, paving, water, trees, people, flying
// cabs, magnet trains and glass domes. One unit is one metre. Everything is drawn in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const TAU = Math.PI * 2;
export const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, soft = THREE.MathUtils.smoothstep;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const chance = (seed) => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
export function noise(x, z) {
  const h = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}
export const rough = (x, z) => noise(x, z) * 0.55 + noise(x * 2.13, z * 2.13) * 0.28 + noise(x * 4.7, z * 4.7) * 0.17;

export function canvasTexture(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// phones and tablets get lighter shapes, so the cities stay smooth there
export const SMALL = matchMedia('(pointer: coarse)').matches;
// the clock and "how far into the evening it is", shared by every shader in the cities
export const city = { uTime: { value: 0 }, uLamps: { value: 0.15 }, eye: new THREE.Vector3() }; // eye: where the visitor looks from
const cached = new Map();
export const once = (key, make) => { if (!cached.has(key)) cached.set(key, make()); return cached.get(key); };

// ---------- towers ----------
// A tower shape one unit wide and tall: a rounded outline (n = 2 is a circle, bigger is squarer) that can narrow
// (shape) and turn (twist) on the way up. Instances stretch it to any size.
export function tower({ n = 7, rows = 1, segs = 48, shape = () => 1, twist = 0 } = {}) {
  const fine = [], run = [0], N = 480;
  for (let k = 0; k <= N; k++) {
    // round off the tiny leftovers of cos and sin at the quarter turns: raised to a small power they would
    // otherwise open a notch (on square shapes, a real gap) in the middle of a side
    const a = (k / N) * TAU, c0 = Math.cos(a), s0 = Math.sin(a), c = Math.abs(c0) < 1e-9 ? 0 : c0, s = Math.abs(s0) < 1e-9 ? 0 : s0;
    fine.push([Math.sign(c) * Math.abs(c) ** (2 / n) / 2, Math.sign(s) * Math.abs(s) ** (2 / n) / 2]);
    if (k) run.push(run[k - 1] + Math.hypot(fine[k][0] - fine[k - 1][0], fine[k][1] - fine[k - 1][1]));
  }
  const length = run[N], ring = [];
  for (let i = 0, k = 0; i <= segs; i++) { // points spaced evenly along the outline, each with its outward direction
    const want = (i / segs) * length;
    while (k < N - 1 && run[k + 1] < want) k++;
    const f = clamp((want - run[k]) / Math.max(run[k + 1] - run[k], 1e-9), 0, 1);
    const x = lerp(fine[k][0], fine[k + 1][0], f), z = lerp(fine[k][1], fine[k + 1][1], f);
    const at = Math.round(k + f) % N, p = fine[(at + N - 1) % N], q = fine[(at + 1) % N];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    ring.push([x, z, (q[1] - p[1]) / l, -(q[0] - p[0]) / l]);
  }
  const pos = [], normal = [], wall = [], index = [], per = length / 2;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, s = shape(t), slope = (shape(Math.min(1, t + 0.004)) - shape(Math.max(0, t - 0.004))) / (Math.min(1, t + 0.004) - Math.max(0, t - 0.004));
    const c = Math.cos(twist * t), q = Math.sin(twist * t);
    ring.forEach(([x, z, nx, nz], i) => {
      pos.push((x * c - z * q) * s, t, (x * q + z * c) * s);
      const ny = -slope * (x * nx + z * nz), l = Math.hypot(nx, ny, nz) || 1;
      normal.push((nx * c - nz * q) / l, ny / l, (nx * q + nz * c) / l);
      wall.push(i / segs, t, per);
    });
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < segs; i++) { const a = j * (segs + 1) + i, b = a + segs + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const mid = pos.length / 3, top = rows * (segs + 1); // the roof
  pos.push(0, 1, 0); normal.push(0, 1, 0); wall.push(0, 1, per);
  for (let i = 0; i <= segs; i++) { pos.push(pos[(top + i) * 3], 1, pos[(top + i) * 3 + 2]); normal.push(0, 1, 0); wall.push(i / segs, 1, per); }
  for (let i = 0; i < segs; i++) index.push(mid, mid + 2 + i, mid + 1 + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('aWall', new THREE.Float32BufferAttribute(wall, 3));
  g.setIndex(index);
  return g;
}

export const shapes = () => once('shapes', () => {
  const segs = SMALL ? 32 : 48, make = (o) => tower({ segs, ...o });
  return {
    block: make({ n: 7 }),
    round: make({ n: 2 }),
    oval: make({ n: 3.2 }),
    taper: make({ n: 3, rows: 8, shape: (t) => 1 - 0.46 * t * t }),
    twist: make({ n: 4.5, rows: 22, twist: 1.35, shape: (t) => 1 - 0.18 * t }),
    bullet: make({ n: 2.3, rows: 18, shape: (t) => (t < 0.62 ? 1 : Math.max(0.04, Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.39) ** 2)))) }),
    vase: make({ n: 2, rows: 18, shape: (t) => 0.78 + 0.22 * Math.cos(t * 5.2) - 0.18 * t }),
    needle: tower({ n: 2, rows: 4, segs: 16, shape: (t) => 1 - 0.94 * t }),
    mound: make({ n: 2, rows: 12, shape: (t) => Math.max(0.05, Math.sqrt(Math.max(0, 1 - t * t * 0.995))) }),
  };
});

const LOOKS = {
  ivory: { frame: 0xd8d0be, glass: 0x6f93aa, accent: 0xffc66e, bay: 3.4, floor: 3.6, edge: [0.28, 0.3], garden: 0.07 },
  glass: { frame: 0xc7d6e4, glass: 0x8cc0e4, accent: 0x6fe4ff, bay: 2.4, floor: 3.9, edge: [0.05, 0.09], garden: 0 },
  garden: { frame: 0xeeeadf, glass: 0x7cb4a8, accent: 0x8dffc0, bay: 4.2, floor: 3.6, edge: [0.07, 0.22], garden: 0.36 },
  gold: { frame: 0xefd9a8, glass: 0xd8a85c, accent: 0xffb347, bay: 2.2, floor: 4.2, edge: [0.09, 0.07], garden: 0 },
  night: { frame: 0x9aa8c4, glass: 0x4a6aa4, accent: 0xa98cff, bay: 2.6, floor: 3.9, edge: [0.06, 0.12], garden: 0 },
  clay: { frame: 0xeadabc, glass: 0x6f9ea4, accent: 0xffd27a, bay: 3.8, floor: 3.6, edge: [0.46, 0.42], garden: 0.05 },
  ice: { frame: 0xdce8f6, glass: 0x5c86c8, accent: 0x7ad8ff, bay: 2.8, floor: 3.8, edge: [0.08, 0.14], garden: 0 },
  temple: { frame: 0xd9c096, glass: 0xa87430, accent: 0xffc55c, bay: 4.6, floor: 6.9, edge: [0.64, 0.2], garden: 0, stoneRoof: 1 },
};

// keeps a mirrored star from becoming so bright that it blooms over the buildings
const NO_GLARE = 'outgoingLight = min(outgoingLight, vec3(1.9));\n#include <opaque_fragment>';
const NOISE_GLSL = `
float cH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cH(i), cH(i + vec2(1.0, 0.0)), f.x), mix(cH(i + vec2(0.0, 1.0)), cH(i + vec2(1.0, 1.0)), f.x), f.y); }
`;

// The face of a building, worked out for every point on the screen: frames and floors, glass that mirrors the sky,
// furnished rooms behind the windows (with true depth as you move), hanging gardens, lights after dusk, and roofs.
export function facade(name) {
  return once('facade-' + name, () => {
    const L = LOOKS[name];
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.5 });
    const u = {
      uFrame: { value: new THREE.Color(L.frame) }, uGlass: { value: new THREE.Color(L.glass) }, uAccent: { value: new THREE.Color(L.accent) },
      uGrid: { value: new THREE.Vector4(L.bay, L.floor, L.edge[0], L.edge[1]) }, uGarden: { value: L.garden }, uStone: { value: L.stoneRoof || 0 },
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, { uLamps: city.uLamps });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 aWall; varying vec2 vOn; varying vec3 vSize; varying vec3 vAt; varying float vRoof;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            mat4 spot = modelMatrix;
            #ifdef USE_INSTANCING
              spot = modelMatrix * instanceMatrix;
            #endif
            vec3 size = vec3(length(spot[0].xyz), length(spot[1].xyz), length(spot[2].xyz));
            float girth = aWall.z * (size.x + size.z);
            vOn = vec2(aWall.x * girth, aWall.y * size.y);
            vSize = vec3(girth, size.y, fract(sin(dot(floor(spot[3].xz), vec2(12.9898, 78.233))) * 43758.5453));
            vAt = (spot * vec4(transformed, 1.0)).xyz;
            vRoof = step(0.72, normal.y);
          }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uFrame, uGlass, uAccent; uniform vec4 uGrid; uniform float uGarden, uStone, uLamps;
          varying vec2 vOn; varying vec3 vSize; varying vec3 vAt; varying float vRoof;
          ${NOISE_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float fRough, fMetal; vec3 fGlow = vec3(0.0);
          {
            vec3 tint = diffuseColor.rgb;
            float girth = vSize.x, tall = vSize.y, seed = vSize.z;
            float bays = max(floor(girth / uGrid.x + 0.5), 4.0), floors = max(floor(tall / uGrid.y + 0.5), 1.0);
            vec2 bay = vec2(girth / bays, tall / floors);
            vec2 grid = vOn / bay, id = floor(grid), f = grid - id;
            vec2 w = max(fwidth(vOn) / bay, vec2(1e-4));
            float away = smoothstep(0.3, 0.85, max(w.x, w.y));
            float gx = clamp((f.x - uGrid.z * 0.5) / w.x + 0.5, 0.0, 1.0) * clamp((1.0 - uGrid.z * 0.5 - f.x) / w.x + 0.5, 0.0, 1.0);
            float gy = clamp((f.y - uGrid.w) / w.y + 0.5, 0.0, 1.0);
            float pane = mix(gx * gy, (1.0 - uGrid.z) * (1.0 - uGrid.w), away);
            float share = mix(0.1, 0.42, uLamps);
            vec3 room = vec3(0.5, 0.39, 0.27);
            // far away, windows are lit in groups that grow with the distance, so they never shimmer
            float lod = clamp(log2(max(w.x, w.y) * 2.6), 0.0, 2.2), s0 = exp2(floor(lod));
            float litFar = mix(step(1.0 - share, cH(floor(grid / s0) * 1.37 + seed * 13.1)), step(1.0 - share, cH(floor(grid / (s0 * 2.0)) * 1.37 + seed * 13.1)), fract(lod));
            float lit = litFar;
            vec3 dp1 = dFdx(vAt), dp2 = dFdy(vAt); vec2 d1 = dFdx(vOn), d2 = dFdy(vOn);
            if (away < 0.999) {
              float det = d1.x * d2.y - d2.x * d1.y;
              vec3 along = dp1 * d2.y - dp2 * d1.y;
              along = dot(along, along) > 1e-22 ? normalize(along) * sign(det) : vec3(1.0, 0.0, 0.0);
              vec3 facing = cross(dp1, dp2);
              facing = dot(facing, facing) > 1e-22 ? normalize(facing) : vec3(0.0, 0.0, 1.0);
              vec3 eye = normalize(vAt - cameraPosition);
              vec3 p = vec3(f * 2.0 - 1.0, 0.0);
              vec3 d = vec3(dot(eye, along) * 2.0 / bay.x, eye.y * 2.0 / bay.y, max(abs(dot(eye, facing)), 0.06) * 0.4);
              d += step(abs(d), vec3(1e-4)) * 2e-4;
              vec3 tt = (vec3(sign(d.x), sign(d.y), 2.0) - p) / d;
              float t = min(min(tt.x, tt.y), tt.z);
              vec3 hit = p + d * t;
              float pick = cH(id + seed * 91.7);
              vec3 wall = pick > 0.78 ? vec3(0.5, 0.68, 0.95) : pick > 0.42 ? vec3(0.95, 0.72, 0.46) : vec3(0.88, 0.82, 0.72);
              vec3 c;
              if (t == tt.y) c = d.y > 0.0 ? wall * (0.8 + 1.1 * step(abs(hit.x), 0.5) * step(abs(hit.z - 1.0), 0.4)) : wall * vec3(0.36, 0.27, 0.2);
              else if (t == tt.z) {
                c = wall * 0.66;
                if (hit.y < -0.34 && abs(hit.x - (cH(id.yx + seed) - 0.5)) < 0.46) c *= 0.26;
                if (abs(hit.x + 0.62) < 0.12 && hit.y < 0.38) c *= 0.5;
                if (abs(hit.x - 0.42) < 0.24 && abs(hit.y - 0.22) < 0.2 && pick > 0.3) c = mix(c, vec3(0.2, 0.45, 0.55), 0.7);
              } else c = wall * 0.46;
              c *= 1.0 - 0.17 * clamp(hit.z, 0.0, 2.0);
              if (cH(id * 3.1 + seed) > 0.8 && f.y > 0.42 + 0.45 * cH(id + 5.0)) c = wall * (0.6 + 0.12 * step(0.5, fract(f.y * 19.0)));
              float on = step(1.0 - share, cH(id * 1.37 + seed * 13.1));
              room = mix(c, room, away); lit = mix(on, litFar, away);
            }
            float vary = 0.9 + 0.2 * cH(id + seed * 7.0);
            vec3 col = mix(uFrame * tint, uGlass * tint * mix(vary, 1.0, away), pane);
            fRough = mix(0.48, 0.11, pane); fMetal = mix(0.12, 0.88, pane);
            float leaf = 0.0;
            if (uGarden > 0.0 && cH(vec2(id.y, seed * 57.0)) < uGarden) {
              float clump = cN(vOn * vec2(1.1, 1.7) + seed * 40.0) * 0.65 + cN(vOn * 4.3) * 0.35;
              float hang = 0.12 + 0.5 * cN(vec2(vOn.x * 0.5 + seed * 9.0, id.y * 3.1));
              leaf = mix(step(f.y, hang) * smoothstep(0.24, 0.34, clump), 0.22, away);
              col = mix(col, mix(vec3(0.015, 0.07, 0.012), vec3(0.16, 0.34, 0.06), clump * clump), leaf);
              fRough = mix(fRough, 0.95, leaf); fMetal = mix(fMetal, 0.0, leaf);
            }
            float lobby = 1.0 - smoothstep(5.4, 5.6, vOn.y);
            fGlow = room * (lit * uLamps * uLamps * 1.25 + 0.06 * (1.0 - 0.7 * away) * (1.0 - uLamps)) * pane * (1.0 - leaf);
            fGlow += vec3(1.0, 0.78, 0.5) * lobby * pane * (0.08 + 0.9 * uLamps);
            float crown = step(tall - 0.9, vOn.y) * step(7.0, tall);
            fGlow += uAccent * crown * (0.3 + 1.6 * uLamps);
            if (fract(seed * 3.7) > 0.6 && tall > 30.0) {
              float k = abs(fract(vOn.x / girth * 4.0 + 0.5) - 0.5) * girth * 0.25;
              float fin = clamp((0.22 - k) / max(fwidth(vOn.x), 0.01) + 0.5, 0.0, 1.0);
              fGlow += uAccent * fin * (0.05 + 1.35 * uLamps);
              col = mix(col, uFrame * tint, fin);
            }
            if (vRoof > 0.5) {
              vec2 q = vAt.xz; float far = smoothstep(0.12, 0.6, length(fwidth(q)));
              if (uStone > 0.5) {
                vec2 s = q / 3.0; vec2 sf = fract(s);
                col = uFrame * (0.62 + 0.14 * mix(cH(floor(s)), 0.5, far)) * (1.0 - 0.25 * (1.0 - far) * step(min(sf.x, sf.y), 0.025));
                fRough = 0.8; fMetal = 0.0;
              } else if (fract(seed * 7.31) < 0.55 || uGarden > 0.1) {
                float g = mix(cN(q * 0.55) * 0.6 + cN(q * 2.3) * 0.4, 0.5, far);
                col = mix(vec3(0.02, 0.08, 0.018), vec3(0.17, 0.32, 0.08), g);
                fRough = 0.95; fMetal = 0.0;
              } else {
                vec2 s = q / vec2(2.6, 1.7); vec2 sf = fract(s);
                float line = mix(step(min(sf.x, sf.y), 0.07), 0.1, far);
                col = mix(vec3(0.02, 0.04, 0.11), uFrame * 0.6, line);
                fRough = 0.2; fMetal = 0.65;
              }
              fGlow = vec3(0.0);
            }
            diffuseColor.rgb = col;
          }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = fGlow;')
        .replace('#include <opaque_fragment>', NO_GLARE);
    };
    m.customProgramCacheKey = () => 'city-facade';
    return m;
  });
}

// ---------- plain materials ----------
export const matte = (color, roughness = 0.85, metalness = 0) => once(`m${color}-${roughness}-${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
// a light that is soft by day and bright after dusk
export function lamp(color, day = 0.5, night = 2) {
  return once(`l${color}-${day}-${night}`, () => {
    const m = new THREE.MeshBasicMaterial({ color });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uLamps: city.uLamps, uDay: { value: day }, uNight: { value: night } });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamps, uDay, uNight;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(uDay, uNight, uLamps);');
    };
    m.customProgramCacheKey = () => 'city-lamp';
    m.userData.cast = false;
    return m;
  });
}
export const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); // stands on its base
export const BALL = new THREE.SphereGeometry(0.5, 12, 9);
export const POST = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0);

// ---------- many copies drawn at once ----------
export function lots(parent) {
  const bins = new Map(), turnBy = new THREE.Quaternion(), up = V(0, 1, 0), white = new THREE.Color(1, 1, 1);
  const put = (geo, mat, matrix, color) => {
    const key = geo.uuid + mat.uuid;
    let bin = bins.get(key);
    if (!bin) bins.set(key, bin = { geo, mat, list: [], colors: [] });
    bin.list.push(matrix); bin.colors.push(color);
  };
  return {
    add(geo, mat, x, y, z, w, h, d, turn = 0, color) { put(geo, mat, new THREE.Matrix4().compose(V(x, y, z), turnBy.setFromAxisAngle(up, turn), V(w, h, d)), color); },
    put,
    build() {
      for (const bin of bins.values()) {
        const mesh = new THREE.InstancedMesh(bin.geo, bin.mat, bin.list.length);
        bin.list.forEach((mx, i) => mesh.setMatrixAt(i, mx));
        if (bin.colors.some(Boolean)) bin.colors.forEach((c, i) => mesh.setColorAt(i, c || white));
        mesh.castShadow = bin.mat.userData.cast !== false && !bin.mat.transparent;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        parent.add(mesh);
      }
      bins.clear();
    },
  };
}

// ---------- what you cannot walk through ----------
export function blockers() {
  const grid = new Map(), SIZE = 40, key = (i, j) => i * 4096 + j;
  const insert = (x, z, reach, item) => {
    for (let i = Math.floor((x - reach) / SIZE); i <= Math.floor((x + reach) / SIZE); i++) {
      for (let j = Math.floor((z - reach) / SIZE); j <= Math.floor((z + reach) / SIZE); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(item); }
    }
  };
  return {
    box(x, z, hw, hd, a = 0) { insert(x, z, Math.hypot(hw, hd), [x, z, hw, hd, Math.cos(a), Math.sin(a)]); },
    round(x, z, r) { insert(x, z, r, [x, z, r]); },
    hit(x, z) {
      const list = grid.get(key(Math.floor(x / SIZE), Math.floor(z / SIZE)));
      return !!list && list.some((s) => {
        const dx = x - s[0], dz = z - s[1];
        if (s.length === 3) return dx * dx + dz * dz < s[2] * s[2];
        return Math.abs(dx * s[4] - dz * s[5]) < s[2] && Math.abs(dx * s[5] + dz * s[4]) < s[3];
      });
    },
  };
}

// one place being built: its group, its walls, its copies and the things that move
export function site() {
  const group = new THREE.Group(), walls = blockers(), put = lots(group), ticks = [], picks = []; // picks: things to tap
  return {
    group, walls, put, ticks, picks,
    // a building standing on the ground that cannot be walked through
    build(geo, look, x, z, w, h, d, { y = 0, turn = 0, tint, solid = true } = {}) {
      put.add(shapes()[geo], facade(look), x, y, z, w, h, d, turn, tint);
      if (solid) { if (geo === 'block') walls.box(x, z, w / 2 + 0.5, d / 2 + 0.5, turn); else walls.round(x, z, Math.max(w, d) / 2 + 0.5); }
    },
    done(place) { put.build(); return { group, update: (t, dt) => ticks.forEach((f) => f(t, dt)), ...place, pickables: [...picks, ...(place.pickables || [])] }; },
  };
}

// ---------- the ground ----------
// A ground surface painted by a small shader: paint(at, col, rough, glow) decides what is at each spot.
export function groundMaterial(key, glsl, vertexColors = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, vertexColors });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uLamps: city.uLamps, uTime: city.uTime });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vAt; uniform float uLamps, uTime;
        ${NOISE_GLSL}
        float gN(vec2 p){ return cN(p); }
        // how much of a stripe of half-width w covers this point, d metres from its middle
        float gBand(float d, float w){ float f = max(fwidth(d), 1e-3); return clamp((w - abs(d)) / f + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / f + 0.15); }
        // paving slabs: x = how much joint, y = this slab's shade
        vec2 gSlab(vec2 p, vec2 size){
          vec2 q = p / size; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q), w = fwidth(p / size);
          float far = smoothstep(0.15, 0.6, max(w.x, w.y));
          vec2 e = min(f, 1.0 - f) * size;
          float joint = 1.0 - smoothstep(0.02, 0.02 + max(fwidth(p.x), fwidth(p.y)) * 1.2, min(e.x, e.y));
          return vec2(mix(joint, 0.04, far), mix(cH(floor(q)), 0.5, far));
        }
        float gGrain(vec2 p){ float far = smoothstep(0.1, 0.9, length(fwidth(p))); return mix(cN(p * 2.3) * 0.5 + cN(p * 9.0) * 0.5, 0.5, far) ; }
        ${glsl}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gRough = 0.9; vec3 gGlow = vec3(0.0);
        paint(vAt, diffuseColor.rgb, gRough, gGlow);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = gGlow;');
  };
  m.customProgramCacheKey = () => 'city-ground-' + key;
  return m;
}
// land shaped by height(x, z) and coloured by tint(x, z, y, colour)
export function terrain(parent, material, height, tint, size = 5200, cuts = 340) {
  const g = new THREE.PlaneGeometry(size, size, cuts, cuts);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = height(x, z);
    p.setY(i, y);
    tint(x, z, y, c);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// ---------- water ----------
export function water(parent, geometry, sky, { deep = [0.008, 0.045, 0.075], glow = [0, 0, 0] } = {}) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: city.uTime, uLamps: city.uLamps, uSun: sky.uSun, uZenith: sky.uZenith, uHorizon: sky.uHorizon, uSunCol: sky.uSunCol, uDeep: { value: new THREE.Color(...deep) }, uGlow: { value: new THREE.Color(...glow) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uLamps; uniform vec3 uSun, uZenith, uHorizon, uSunCol, uDeep, uGlow; varying vec3 vW;
      ${NOISE_GLSL}
      float swell(vec2 p){ return cN(p * 0.11 + vec2(uTime * 0.23, uTime * 0.11)) + 0.5 * cN(p * 0.29 - vec2(uTime * 0.31, -uTime * 0.19)) + 0.25 * cN(p * 0.83 + uTime * 0.5); }
      void main(){
        vec2 p = vW.xz;
        float dist = distance(cameraPosition, vW), calm = 1.0 / (1.0 + dist * 0.012);
        float h = swell(p);
        vec3 n = normalize(vec3((h - swell(p + vec2(0.6, 0.0))) * 0.5 * calm, 1.0, (h - swell(p + vec2(0.0, 0.6))) * 0.5 * calm));
        vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n); r.y = abs(r.y);
        vec3 skyCol = mix(uHorizon, uZenith, pow(clamp(r.y, 0.0, 1.0), 0.5));
        float fres = 0.04 + 0.96 * pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 5.0);
        vec3 col = mix(uDeep, skyCol, fres) + uSunCol * pow(max(dot(r, normalize(uSun)), 0.0), 260.0) * 3.0 * smoothstep(-0.02, 0.1, uSun.y);
        // living reefs that shine through the water
        float reef = smoothstep(0.62, 0.84, cN(p * 0.021) * 0.7 + cN(p * 0.09) * 0.3) * (0.35 + 0.65 * cN(p * 0.5 + h));
        col += uGlow * reef * (0.1 + uLamps * 0.9) * (1.0 - fres) * calm * 2.0;
        col = mix(col, uHorizon * 0.8, smoothstep(700.0, 2600.0, dist));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// ---------- trees and bushes ----------
const leafMap = () => once('leaf', () => canvasTexture(256, (x, n) => {
  const r = chance(31);
  x.clearRect(0, 0, n, n);
  for (let i = 0; i < 230; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * n * 0.44, v = 150 + r() * 105;
    x.save(); x.translate(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d); x.rotate(r() * TAU);
    x.fillStyle = `rgb(${v * 0.86},${v},${v * 0.74})`; x.beginPath(); x.ellipse(0, 0, 13 + r() * 8, 5 + r() * 4, 0, 0, TAU); x.fill();
    x.restore();
  }
}));
// a crown made of many small sprays of leaves
function foliage(rx, ry, y, count, size, seed) {
  const r = chance(seed), pos = [], normal = [], uv = [], index = [];
  if (SMALL) { count = Math.round(count * 0.55); size *= 1.3; }
  const corner = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), out = V(s * Math.cos(a), u, s * Math.sin(a));
    const at = V(out.x * rx, y + out.y * ry, out.z * rx).multiplyScalar(1).addScaledVector(out, -r() * rx * 0.35);
    const t = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(out).normalize(), b = out.clone().cross(t).normalize().addScaledVector(out, (r() - 0.5) * 0.9).normalize();
    const lit = out.clone().add(V(0, 0.55, 0)).normalize();
    for (const flip of [false, true]) {
      const base = pos.length / 3;
      for (const [cx, cy, tx, ty] of corner) { const p = at.clone().addScaledVector(t, cx * size / 2).addScaledVector(b, cy * size / 2); pos.push(p.x, p.y, p.z); normal.push(lit.x, lit.y, lit.z); uv.push(tx, ty); }
      index.push(...(flip ? [base, base + 2, base + 1, base, base + 3, base + 2] : [base, base + 1, base + 2, base, base + 2, base + 3]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
// trees modelled in Blender (tools/blender/make_trees.py): real limbs and a crown of leaf sprays; they replace the drawn ones once loaded
const MODELLED = {};
for (const kind of ['round', 'tall', 'bush']) {
  new GLTFLoader().load(`models/tree-${kind}.glb`, (gltf) => {
    gltf.scene.updateMatrixWorld(true);
    const bark = [], leaf = [];
    gltf.scene.traverse((m) => {
      if (!m.isMesh) return;
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
      for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
      if (m.name.startsWith('Leaf')) leaf.push(g); else { g.deleteAttribute('uv'); bark.push(g); }
    });
    if (!leaf.length) return;
    const crown = mergeGeometries(leaf), c = new THREE.Vector3(), p = crown.attributes.position, n = crown.attributes.normal;
    crown.computeBoundingBox(); crown.boundingBox.getCenter(c);
    for (let i = 0; i < p.count; i++) { // lit as one soft mass, as the drawn crowns are
      const out = V(p.getX(i) - c.x, p.getY(i) - c.y, p.getZ(i) - c.z).normalize().add(V(0, 0.55, 0)).normalize();
      n.setXYZ(i, out.x, out.y, out.z);
    }
    MODELLED[kind] = { crown, trunk: bark.length ? mergeGeometries(bark) : null };
  }, undefined, () => {});
}
const KINDS = {
  round: () => MODELLED.round || ({ crown: foliage(3.3, 2.6, 6.3, 52, 2.7, 3), trunk: new THREE.CylinderGeometry(0.2, 0.36, 5.2, 7).translate(0, 2.6, 0) }),
  tall: () => MODELLED.tall || ({ crown: foliage(1.5, 4.6, 6.2, 46, 2.1, 5), trunk: new THREE.CylinderGeometry(0.15, 0.26, 3, 7).translate(0, 1.5, 0) }),
  bush: () => MODELLED.bush || ({ crown: foliage(1.2, 0.75, 0.65, 18, 1.1, 8), trunk: null }),
};
export const LEAVES = [0x5f9a3c, 0x78ac44, 0x4a8446, 0x8cb050];
// spots: [x, y, z, size]
export function trees(parent, spots, kind = 'round', colors = LEAVES) {
  if (!spots.length) return;
  const geo = once('tree-' + kind, KINDS[kind]);
  const leaves = once('leafmat', () => new THREE.MeshStandardMaterial({ map: leafMap(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, emissive: 0x0b1608 }));
  const put = lots(parent), r = chance(spots.length + kind.length), c = new THREE.Color(), up = V(0, 1, 0);
  for (const [x, y, z, k = 1] of spots) {
    const mx = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, r() * TAU), V(k, k * (0.85 + r() * 0.3), k));
    put.put(geo.crown, leaves, mx, c.setHex(colors[Math.floor(r() * colors.length)]).clone().multiplyScalar(0.85 + r() * 0.35));
    if (geo.trunk) put.put(geo.trunk, matte(0x6a4c34, 1), mx);
  }
  put.build();
}
export function palms(parent, spots) {
  if (!spots.length) return;
  const geo = once('palm', () => {
    const trunk = new THREE.CylinderGeometry(0.24, 0.46, 10, 8, 8);
    const tp = trunk.attributes.position;
    for (let i = 0; i < tp.count; i++) { const k = (tp.getY(i) + 5) / 10, ridge = 1 + 0.12 * Math.sin(k * 60); tp.setX(i, tp.getX(i) * ridge + k * k * 1.3); tp.setZ(i, tp.getZ(i) * ridge); }
    trunk.translate(0, 5, 0);
    trunk.computeVertexNormals();
    const fronds = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(2.6, 6.8, 2, 8);
      g.translate(0, 3.2, 0);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { const k = p.getY(j) / 6.8, lift = [1, 0.55, 0.15][i % 3]; p.setXYZ(j, p.getX(j), p.getY(j) * 0.5 * lift + Math.sin(k * 2.2) * 1.9 - k * k * 2.9 - Math.abs(p.getX(j)) * 0.28, p.getY(j) * 0.84); }
      g.rotateY((i / 9) * TAU + (i % 2) * 0.2);
      g.translate(1.3, 10, 0);
      fronds.push(g.toNonIndexed());
    }
    const crown = mergeGeometries(fronds);
    crown.computeVertexNormals();
    return { trunk, crown };
  });
  const frond = once('frondmat', () => new THREE.MeshStandardMaterial({ map: canvasTexture(256, (x, n) => {
    x.clearRect(0, 0, n, n);
    x.lineCap = 'round';
    for (let i = 0; i < 17; i++) { const t = (i + 0.3) / 17, len = 104 * Math.sin(Math.PI * (0.14 + t * 0.82)); x.lineWidth = 6.5 - t * 3.5; x.strokeStyle = i % 2 ? '#6f9e55' : '#58874a'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(n / 2, n - t * n); x.quadraticCurveTo(n / 2 + s * len * 0.55, n - t * n - 14, n / 2 + s * len, n - t * n - 40); x.stroke(); } }
    x.strokeStyle = '#7a6a3a'; x.lineWidth = 5; x.beginPath(); x.moveTo(n / 2, n); x.lineTo(n / 2, 6); x.stroke();
  }), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.85, emissive: 0x142810 }));
  const put = lots(parent), r = chance(spots.length), up = V(0, 1, 0);
  for (const [x, y, z, k = 1] of spots) {
    const mx = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, r() * TAU), V(k, k, k));
    put.put(geo.trunk, matte(0x6a4a32, 1), mx); put.put(geo.crown, frond, mx);
  }
  put.build();
}

// ---------- cabs, boats and sleds ----------
// lanes: { ring: [x, z, radius] } or { line: [x0, y0, z0, x1, y1, z1] }, with y, n (how many), speed (m/s), size
export function traffic(parent, lanes, light = 0x7fe8ff) {
  const parts = once('cab', () => [
    [new THREE.SphereGeometry(1, 20, 12).scale(1.5, 0.62, 3.4), matte(0xe8ecf2, 0.25, 0.7)],
    [new THREE.SphereGeometry(1, 16, 10).scale(1.05, 0.55, 1.7).translate(0, 0.42, 0.7), matte(0x152238, 0.08, 0.9)],
  ]);
  const pods = once('cabpods', () => mergeGeometries([-1, 1].flatMap((s) => [new THREE.CapsuleGeometry(0.42, 2.1, 4, 10).rotateX(Math.PI / 2).translate(s * 2.05, -0.1, -1.1), new THREE.BoxGeometry(1.1, 0.12, 0.9).translate(s * 1.5, -0.1, -1.1)])));
  const glow = [mergeGeometries([new THREE.BoxGeometry(1.6, 0.16, 0.4).translate(0, -0.05, -3.3), ...[-1, 1].map((s) => new THREE.SphereGeometry(0.3, 8, 6).translate(s * 2.05, -0.1, -2.6))]), lamp(light, 1, 3)];
  const cabs = [];
  lanes.forEach((lane, j) => { for (let i = 0; i < lane.n; i++) cabs.push({ lane, ph: i / lane.n + j * 0.137 }); });
  const meshes = [...parts, [pods, matte(0x3a465c, 0.35, 0.8)], glow].map(([g, mat]) => { const m = new THREE.InstancedMesh(g, mat, cabs.length); m.frustumCulled = false; parent.add(m); return m; });
  meshes[0].castShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), at = V(0, 0, 0), size = V(1, 1, 1);
  return (t) => {
    cabs.forEach(({ lane, ph }, i) => {
      let yaw;
      if (lane.ring) {
        const [x, z, rad] = lane.ring, a = ph * TAU + (t * lane.speed) / rad, d = Math.sign(lane.speed) || 1;
        at.set(x + Math.sin(a) * rad, lane.y, z + Math.cos(a) * rad);
        yaw = Math.atan2(Math.cos(a) * d, -Math.sin(a) * d);
      } else {
        const l = lane.line, len = Math.hypot(l[3] - l[0], l[4] - l[1], l[5] - l[2]), k = (((ph + (t * lane.speed) / len) % 1) + 1) % 1, d = Math.sign(lane.speed) || 1;
        at.set(lerp(l[0], l[3], k), lerp(l[1], l[4], k), lerp(l[2], l[5], k));
        yaw = Math.atan2((l[3] - l[0]) * d, (l[5] - l[2]) * d);
      }
      m.compose(at, q.setFromAxisAngle(up, yaw), size.setScalar(lane.size || 1));
      for (const mesh of meshes) mesh.setMatrixAt(i, m);
    });
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  };
}

// a magnet train on a raised ring
export function maglev(parent, put, { r, y, trains = 2, speed = 38, color = 0x6fe4ff }) {
  const beam = new THREE.Mesh(new THREE.TorusGeometry(r, 0.9, 8, 420).rotateX(Math.PI / 2), matte(0xdfe3ea, 0.4, 0.5));
  beam.position.y = y; beam.castShadow = true;
  const line = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 6, 420).rotateX(Math.PI / 2), lamp(color, 0.6, 2.4));
  line.position.y = y - 1.05;
  parent.add(beam, line);
  for (let i = 0, n = Math.floor((TAU * r) / 46); i < n; i++) { const a = ((i + 0.5) / n) * TAU; put.add(shapes().taper, matte(0xdfe3ea, 0.45, 0.4), Math.sin(a) * r, 0, Math.cos(a) * r, 1.9, y, 1.9, a); }
  const car = new THREE.CapsuleGeometry(1.55, 9, 6, 16).rotateX(Math.PI / 2).scale(1, 0.92, 1);
  const glass = new THREE.CylinderGeometry(1.6, 1.6, 8.4, 20, 1, true).rotateX(Math.PI / 2).scale(1.0, 0.34, 1).translate(0, 0.35, 0);
  const cars = [];
  for (let j = 0; j < trains; j++) {
    for (let k = 0; k < 6; k++) {
      const g = new THREE.Group(), shell = new THREE.Mesh(car, matte(0xf2f4f8, 0.22, 0.65));
      shell.castShadow = true;
      g.add(shell, new THREE.Mesh(glass, lamp(0xffe2ae, 0.35, 1.6)));
      parent.add(g);
      cars.push({ g, ph: (j / trains) * TAU, back: (k * 12.2) / r });
    }
  }
  return (t) => {
    for (const c of cars) { const a = c.ph + (t * speed) / r - c.back; c.g.position.set(Math.sin(a) * r, y + 2.3, Math.cos(a) * r); c.g.rotation.y = a + Math.PI / 2; }
  };
}

// a glass dome with a fine lattice
export function dome(parent, x, y, z, r, color = 0xbfe6ff, squash = 1) {
  const shell = once('dome', () => new THREE.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2));
  const lattice = once('lattice', () => {
    const e = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 4), 0.1), p = e.attributes.position.array, keep = [];
    for (let i = 0; i < p.length; i += 6) if (p[i + 1] >= -0.01 && p[i + 4] >= -0.01) keep.push(...p.slice(i, i + 6));
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  });
  const glass = once('domeglass' + color, () => {
    const m = new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.16, transparent: true, opacity: 0.15, depthWrite: false });
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', NO_GLARE); };
    m.customProgramCacheKey = () => 'city-dome';
    return m;
  });
  const frame = once('domeframe', () => new THREE.LineBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.45 }));
  const a = new THREE.Mesh(shell, glass), b = new THREE.LineSegments(lattice, frame);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(0.35, r * 0.012), 8, 96).rotateX(Math.PI / 2), matte(0xe4e8ee, 0.35, 0.6));
  for (const o of [a, b]) { o.position.set(x, y, z); o.scale.set(r, r * squash, r); }
  a.renderOrder = 2;
  rim.position.set(x, y + 0.2, z);
  parent.add(a, b, rim);
}

// a soft glow in the air
export const haloMap = () => once('halo', () => canvasTexture(128, (x, n) => {
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
}));
export function halo(parent, x, y, z, size, color, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.position.set(x, y, z); s.scale.setScalar(size);
  parent.add(s);
  return s;
}
