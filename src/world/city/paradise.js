// Dilmun, the holy garden inside the gate of the Great Ziggurat. Outside the gate the capital is a city; step through and it
// becomes a paradise: flowering trees with golden fruit, carpets of flowers, two streams of light running to the temple,
// light falling down the terraces like water, lotus on the pools, white birds round the summit, beams of light, petals
// in the air and a sky that turns to gold. In the Sumerian story of Enki and Ninhursag, Dilmun is a pure, bright land
// where no one grows old; this garden is our own picture of it, in an imaginary world.
import * as THREE from 'three';
import { TAU, V, soft, chance, city, SMALL, halo } from './kit.js';
import { plantHolyTrees } from './holytrees.js';
import { buildMeadow, nearBrook } from './meadow.js';

const GOLD = new THREE.Color(1.0, 0.78, 0.42);
const additive = (extra) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...extra });

// how far inside the holy ground a point is: 1 well inside, 0 outside
export const holyAt = (x, z, y = 0) => (1 - soft(Math.hypot(x, z), 178, 194)) * (1 - soft(y, 170, 330));

export function buildParadise(at, { templeFloor, top, ring = [] }) {
  const { group, walls, ticks } = at;
  const r = chance(777);
  const U = { uTime: city.uTime, uK: { value: 0 }, uNight: { value: 0 }, uEye: { value: city.eye } };

  // ---------- the garden ----------
  // is there room for a tree here: off the temple, its stairs and pools, the processional way, the court and the pictures
  const free = (x, z, room) => {
    if (Math.abs(x) < 20 && z > 0) return false;
    if (Math.abs(x) < 26 && z > 178) return false;
    if (nearBrook(x, z, room * 0.6 + 2.5)) return false;
    for (const [dx, dz] of [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]]) {
      if (walls.hit(x + dx, z + dz) || templeFloor(x + dx, z + dz) > 0.05) return false;
    }
    return true;
  };
  // the trees: jewel trees near the temple, pink and green blossom trees and a few great old trees through the meadow,
  // cypresses standing round the edge, and date palms along the way
  const cherries = [], leafy = [], grand = [], cypresses = [], jewels = [], dates = [], beds = [], all = [];
  const PINKS = [0xffb4d0, 0xff9ec4, 0xffc6dc, 0xf590b8, 0xffd8e6], WHITES = [0xffffff, 0xfff4f0, 0xffecd8];
  const spaced = (x, z, gap) => !all.some(([px, pz]) => Math.hypot(px - x, pz - z) < gap);
  const add = (list, x, z, k, tint, bed = 3.6) => { list.push([x, z, k, tint]); all.push([x, z]); beds.push([x, z, bed]); walls.round(x, z, list === grand ? 1.1 : 0.7); };
  const blossom = (x, z, k) => (r() < 0.55 ? add(cherries, x, z, k, PINKS[Math.floor(r() * PINKS.length)]) : add(leafy, x, z, k, WHITES[Math.floor(r() * WHITES.length)]));
  // a grove of jewel trees on both sides of the great stair, where the garden is holiest
  for (const [x, z] of [[30, 78], [31, 97], [33, 116], [44, 134], [76, 74], [80, 100], [72, 124]]) for (const s of [-1, 1]) {
    if (free(s * x, z, 3) && spaced(s * x, z, 8)) add(jewels, s * x, z, 1 + r() * 0.15, undefined, 4.2);
  }
  // great old trees standing alone in the meadow
  for (let i = 0; i < 1500 && grand.length < 10; i++) {
    const a = r() * TAU, d = 104 + r() * 76, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (free(x, z, 8) && spaced(x, z, 20)) add(grand, x, z, 1.25 + r() * 0.35, undefined, 6);
  }
  for (let i = 0; i < 3000 && all.length < (SMALL ? 120 : 190); i++) {
    const a = r() * TAU, d = 66 + Math.sqrt(r()) * 120, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (!free(x, z, 5) || !spaced(x, z, 10)) continue;
    if (d < 100) add(jewels, x, z, 0.85 + r() * 0.3); else blossom(x, z, 0.85 + r() * 0.4);
  }
  // the garden ring round the square, which the city would otherwise plant with ordinary trees
  for (const [x, z, k] of ring) if (spaced(x, z, 9) && !nearBrook(x, z, 4) && !walls.hit(x, z)) blossom(x, z, 0.8 + k * 0.35);
  // cypresses round the edge of the garden, open toward the gate
  for (let a = 0; a < TAU; a += 8.5 / 192) {
    const x = Math.sin(a) * 192, z = Math.cos(a) * 192;
    if ((z > 0 && Math.abs(x) < 36) || walls.hit(x, z) || nearBrook(x, z, 4)) continue;
    cypresses.push([x, z, 0.9 + r() * 0.3]); walls.round(x, z, 0.6);
  }
  for (const s of [-1, 1]) for (const [x, z] of [[29, 183], [35, 179]]) cypresses.push([s * x, z, 1]);
  // date palms along the way, slim enough that the pictures stay in view
  for (let z = 126; z < 180; z += 9) for (const s of [-1, 1]) {
    const x = s * (21.8 + r() * 0.8);
    if (!free(x, z, 1.5)) continue;
    dates.push([x, z, 0.85 + r() * 0.2]); beds.push([x, z, 2.2]); walls.round(x, z, 0.6);
  }
  // borders of flowers along both streams, from the gate to the stairs
  for (let z = 123; z < 186; z += 2.6) for (const s of [-1, 1]) beds.push([s * 19.2, z, 1.7]);
  const treeGlow = plantHolyTrees(group, { cherries, leafy, grand, cypresses, jewels, dates });

  // a carpet of small flowers under the trees
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(1, 1, 1), up = V(0, 1, 0);
  const flowerGeo = new THREE.CircleGeometry(0.16, 5).rotateX(-Math.PI / 2);
  const FLOWERS = [0xffffff, 0xfff0a8, 0xffc8e4, 0xffd27a, 0xd8c8ff, 0xffe8f0].map((c) => new THREE.Color(c));
  const nFlowers = SMALL ? 4500 : 9000;
  const flowers = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({ roughness: 0.7, emissive: 0x2a2010, side: THREE.DoubleSide }), nFlowers);
  for (let i = 0; i < nFlowers; i++) {
    const [x, z, rad] = beds[i % beds.length], a = r() * TAU, d = Math.sqrt(r()) * rad * 0.95;
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.7, r() * TAU, (r() - 0.5) * 0.7));
    m4.compose(V(x + Math.cos(a) * d, 0.1 + r() * 0.28, z + Math.sin(a) * d), q, sc.setScalar(0.7 + r() * 0.8));
    flowers.setMatrixAt(i, m4); flowers.setColorAt(i, FLOWERS[Math.floor(r() * FLOWERS.length)]);
  }
  group.add(flowers);

  // the meadow: tall flowers, the brooks and butterflies
  const onPath = (x, z) => {
    const d = Math.hypot(x, z), a = Math.atan2(x, z);
    return Math.abs(d - 112) < 3.4 || Math.abs(d - 150) < 3.1 || Math.abs(d - 174 - Math.sin(a * 14) * 7) < 3.2 || (Math.abs(x) < 17 && z > 0) || Math.max(Math.abs(x), Math.abs(z)) < 73;
  };
  const meadow = buildMeadow(group, { U, ok: (x, z) => Math.hypot(x, z) < 197 && !onPath(x, z) && !walls.hit(x, z) && !nearBrook(x, z, 2.2) && !(Math.abs(x) < 26 && z > 178) });

  // lotus flowers and pads on the two reflecting pools
  const padGeo = new THREE.CircleGeometry(0.75, 18, 0.35, TAU - 0.5).rotateX(-Math.PI / 2);
  const lotusGeo = new THREE.ConeGeometry(0.42, 0.5, 8, 1, true).rotateX(Math.PI).translate(0, 0.25, 0);
  const pads = new THREE.InstancedMesh(padGeo, new THREE.MeshStandardMaterial({ color: 0x3f7a2c, roughness: 0.8, side: THREE.DoubleSide }), 80);
  const lotus = new THREE.InstancedMesh(lotusGeo, new THREE.MeshStandardMaterial({ color: 0xffeef4, roughness: 0.6, emissive: 0x3a2028, side: THREE.DoubleSide }), 40);
  for (let i = 0; i < 80; i++) {
    const s = i % 2 ? 1 : -1, x = s * 53 + (r() - 0.5) * 21, z = 109 + (r() - 0.5) * 31;
    m4.compose(V(x, 0.36, z), q.setFromAxisAngle(up, r() * TAU), sc.setScalar(0.7 + r() * 0.7)); pads.setMatrixAt(i, m4);
    if (i < 40) { m4.compose(V(x, 0.38, z), q.identity(), sc.setScalar(0.8 + r() * 0.5)); lotus.setMatrixAt(i, m4); lotus.setColorAt(i, new THREE.Color(r() < 0.5 ? 0xfff4f6 : 0xffc6dc)); }
  }
  group.add(pads, lotus);

  // ---------- light ----------
  // two streams of light set in the floor beside the way, flowing to the temple
  const stream = additive({
    uniforms: U,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uK, uNight; varying vec2 vU;
      void main(){
        float across = clamp(1.0 - abs(vU.x * 2.0 - 1.0), 0.0, 1.0); // never below 0: pow() of a negative is not a number
        float flow = 0.55 + 0.45 * sin(vU.y * 140.0 + uTime * 3.0) * sin(vU.y * 37.0 + uTime * 1.3);
        float a = pow(across, 1.6) * flow * smoothstep(0.0, 0.03, vU.y) * smoothstep(1.0, 0.97, vU.y);
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * a * (0.35 + 0.65 * uK) * (0.7 + 0.6 * uNight), 1.0);
      }`,
  });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 64).rotateX(-Math.PI / 2), stream);
    m.position.set(s * 16.7, 0.05, 154); group.add(m);
  }

  // light falling down the fronts of the upper terraces, like water
  const fall = additive({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uK, uNight; varying vec2 vU;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){
        float streak = n(vec2(vU.x * 22.0, vU.y * 4.0 + uTime * 1.6)) * 0.6 + n(vec2(vU.x * 9.0, vU.y * 9.0 + uTime * 2.6)) * 0.4;
        float edge = smoothstep(0.0, 0.3, vU.x) * smoothstep(1.0, 0.7, vU.x);
        float a = edge * (0.25 + streak * streak * 1.4) * (0.55 + 0.45 * smoothstep(0.0, 0.25, vU.y));
        gl_FragColor = vec4(vec3(1.0, 0.85, 0.55) * a * (0.3 + 0.7 * uK) * (0.8 + 0.5 * uNight), 1.0);
      }`,
  });
  const S = 60, W = [1.9, 1.45, 1.08], H = [0.46, 0.34, 0.28];
  let base = H[0] * S;
  for (let i = 1; i < 3; i++) {
    const foot = (W[i] * S) / 2, lip = ((W[i] - H[i] * 0.28) * S) / 2, rise = H[i] * S;
    for (const x of i === 1 ? [-30, -16, 16, 30] : [-22, -12, 12, 22]) {
      const g = new THREE.PlaneGeometry(3.4, Math.hypot(foot - lip, rise));
      g.rotateX(-Math.atan2(foot - lip, rise));
      const m = new THREE.Mesh(g, fall);
      m.position.set(x, base + rise / 2, (foot + lip) / 2 + 0.35); group.add(m);
      halo(group, x, base + 0.6, foot + 1.2, 5, 0xffd080, 0.35);
    }
    base += rise;
  }

  // beams of light pouring down on the stairs and the garden
  const beamMat = additive({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vY = uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uK, uTime; varying vec3 vN, vV; varying float vY;
      void main(){
        float face = pow(abs(dot(normalize(vN), normalize(vV))), 2.5);
        float a = face * smoothstep(0.0, 0.12, vY) * smoothstep(1.0, 0.35, vY) * (0.85 + 0.15 * sin(uTime * 0.6 + vY * 9.0));
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.62) * a * 0.16 * uK, 1.0);
      }`,
  });
  const beams = [[0, 14, 92, 14], [-38, 0, 140, 10], [38, 0, 140, 10], [-74, 0, 92, 11], [74, 0, 92, 11], [0, 80, 0, 20]].map(([x, y, z, w], i) => {
    const from = V(x * 0.4 + (i % 2 ? 40 : -40), 520, z - 260), to = V(x, y, z), len = from.distanceTo(to);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 1.8, w, len, 24, 1, true), beamMat);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, from.clone().sub(to).normalize());
    m.renderOrder = 2; group.add(m);
    return m;
  });

  // a great halo behind the summit, and a warm light over all the garden
  const crown = halo(group, 0, top + 46, -20, 340, 0xffd690, 0);
  crown.material.fog = false;
  const warmth = new THREE.HemisphereLight(0xffe2a8, 0x6a5030, 0);
  group.add(warmth);

  // the sky turns to gold: a faint dome of light round the visitor, brightest toward the temple
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), additive({
    uniforms: U, side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK, uNight; uniform vec3 uEye; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD), toTemple = normalize(vec3(-uEye.x, 140.0 - uEye.y, -uEye.z));
        float horizon = pow(1.0 - abs(d.y), 3.0), glow = pow(max(dot(d, toTemple), 0.0), 5.0), high = smoothstep(0.0, 0.9, d.y);
        vec3 c = vec3(1.0, 0.72, 0.4) * (0.1 + 0.3 * horizon) + vec3(1.0, 0.9, 0.7) * glow * 0.55 + vec3(0.95, 0.75, 0.5) * high * 0.12;
        gl_FragColor = vec4(c * uK * (0.75 + 0.2 * uNight), 1.0);
      }`,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; group.add(sky);

  // ---------- life in the air ----------
  // petals drifting down round the visitor
  const nPetals = SMALL ? 700 : 1500, petalAt = new Float32Array(nPetals * 3), petalSeed = new Float32Array(nPetals);
  for (let i = 0; i < nPetals; i++) { petalAt.set([r(), r(), r()], i * 3); petalSeed[i] = r(); }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(petalAt, 3)); pg.setAttribute('aSeed', new THREE.BufferAttribute(petalSeed, 1));
  const petals = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: false,
    vertexShader: `uniform float uTime, uK; uniform vec3 uEye; attribute float aSeed; varying float vSeed, vFade;
      void main(){
        vec3 box = vec3(90.0, 40.0, 90.0);
        vec3 p = position * box + vec3(sin(uTime * 0.3 + aSeed * 20.0) * 3.0 + uTime * 0.8, -uTime * (0.9 + aSeed * 0.7), cos(uTime * 0.25 + aSeed * 13.0) * 3.0);
        p = mod(p - uEye + box * 0.5, box) - box * 0.5 + uEye;
        p.y = max(p.y, 0.2);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vSeed = aSeed; vFade = uK * smoothstep(45.0, 18.0, length(p.xz - uEye.xz)) * smoothstep(3.0, 7.0, -mv.z);
        gl_PointSize = min((2.2 + aSeed * 2.0) * 60.0 / -mv.z, 18.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime; varying float vSeed, vFade;
      void main(){
        float a = uTime * (0.8 + vSeed) + vSeed * 30.0;
        vec2 p = gl_PointCoord - 0.5; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
        float shape = smoothstep(0.5, 0.35, length(p * vec2(1.0, 2.3)));
        vec3 c = vSeed < 0.4 ? vec3(1.0, 0.97, 0.93) : vSeed < 0.75 ? vec3(1.0, 0.82, 0.9) : vec3(1.0, 0.85, 0.45);
        gl_FragColor = vec4(c, shape * vFade * 0.9);
        if (gl_FragColor.a < 0.02) discard;
      }`,
  }));
  petals.frustumCulled = false; group.add(petals);

  // sparks of light rising slowly from the garden
  const nSparks = SMALL ? 500 : 1100, sparkAt = new Float32Array(nSparks * 3);
  for (let i = 0; i < nSparks; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 180; sparkAt.set([Math.sin(a) * d, r(), Math.cos(a) * d], i * 3); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sparkAt, 3));
  const sparks = new THREE.Points(sg, additive({
    uniforms: U,
    vertexShader: `uniform float uTime, uK; varying float vA;
      void main(){
        float k = fract(position.y + uTime * 0.025);
        vec3 p = vec3(position.x + sin(uTime * 0.5 + position.y * 40.0) * 1.5, k * 46.0, position.z);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = uK * sin(k * 3.14159) * (0.6 + 0.4 * sin(uTime * 3.0 + position.y * 90.0));
        gl_PointSize = 5.0 * 80.0 / -mv.z + 1.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.85, 0.5) * smoothstep(0.5, 0.0, d) * vA, 1.0); }',
  }));
  sparks.frustumCulled = false; group.add(sparks);

  // white birds circling the summit
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0x403830, side: THREE.DoubleSide });
  const wing = new THREE.BufferGeometry().setFromPoints([V(0, 0, -0.35), V(1.5, 0.1, 0.1), V(0, 0, 0.45)]);
  wing.computeVertexNormals();
  const body = new THREE.SphereGeometry(0.22, 8, 6).scale(1, 0.8, 2.4);
  const birds = Array.from({ length: 16 }, (_, i) => {
    const g = new THREE.Group(), L = new THREE.Mesh(wing, birdMat), R = new THREE.Mesh(wing, birdMat);
    R.scale.x = -1; g.add(new THREE.Mesh(body, birdMat), L, R); g.scale.setScalar(1.6); group.add(g);
    return { g, L, R, rad: 34 + r() * 46, h: top + 6 + r() * 40, w: (0.12 + r() * 0.1) * (i % 3 ? 1 : -1), ph: r() * TAU, flap: 5 + r() * 3 };
  });

  // ---------- each frame ----------
  let k = 0;
  const fogBase = new THREE.Color(), fogGold = new THREE.Color(0.62, 0.46, 0.28);
  ticks.push((t, dt) => {
    const target = holyAt(city.eye.x, city.eye.z, city.eye.y);
    k += (target - k) * (1 - Math.exp(-(dt || 0.016) * 1.6));
    U.uK.value = k;
    const night = U.uNight.value;
    warmth.intensity = k * (0.55 + 0.8 * night);
    crown.material.opacity = k * (0.22 + 0.2 * night);
    sky.position.copy(city.eye);
    treeGlow(k);
    meadow(k, t);
    const fog = group.parent?.fog;
    if (fog) fog.color.copy(fogBase).lerp(fogGold, k * (0.3 + 0.1 * night));
    beams.forEach((b) => { b.visible = k > 0.01; });
    for (const b of birds) {
      const a = b.ph + t * b.w;
      b.g.position.set(Math.cos(a) * b.rad, b.h + Math.sin(t * 0.4 + b.ph) * 3, Math.sin(a) * b.rad);
      const sw = Math.sign(b.w); b.g.rotation.set(0, Math.atan2(-Math.sin(a) * sw, Math.cos(a) * sw), sw * 0.3);
      const f = Math.sin(t * b.flap + b.ph) * 0.7;
      b.L.rotation.z = f; b.R.rotation.z = -f;
    }
  });

  return {
    get k() { return k; },
    setMood(mood) { U.uNight.value = mood.stars; fogBase.setRGB(...mood.fog); },
  };
}
