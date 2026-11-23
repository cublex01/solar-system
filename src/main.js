import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ROOTS, DOCK_IDS, KIND_LABEL } from './data.js';
import { WORMHOLE, NUB_ROOTS, NUB_DOCK } from './nibiru.js';
import { FACTS } from './facts.js';
import { buildTextures, makeRingTexture, makeGlowTexture } from './textures.js';
import { noise3 } from './noise.js';
import { sunGeo, moonGeo, moonNode, moonPhase, earthRotation } from './astro.js';
import { buildConstellations, alignMilkyWay } from './sky.js';
import { initTools, earthClock } from './ui.js';
import { warpSound, jumpSound } from './audio.js';

const $ = (s) => document.querySelector(s);
const DEG = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);
const SPEEDS = [0.1, 0.5, 1, 2, 5, 10, 30, 100, 365, 1000, 3650];
const HOME_DIR = new THREE.Vector3(0, 0.46, 0.89).normalize();
const clamp = THREE.MathUtils.clamp;
const lerpLog = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : Math.exp(Math.log(a) * (1 - k) + Math.log(b) * k));
const smooth = (t) => t * t * (3 - 2 * t);
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrapPi = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
const AU_UNITS = 149.6; // 1 AU in "true" units (1 unit = 1 million km)
const BELT_TRUE_RATIO = { asteroid: 404 / 44, kuiper: 6000 / 166 };
const SPIN_MAX = 1.6; // rad/s: where fast spins saturate

// ---------- state ----------
let speedIdx = 4;
let paused = false;
let rate = SPEEDS[speedIdx]; // eased time rate (days per second)
let T = (Date.now() - J2000) / 864e5; // days since J2000
let timeTween = null;
let focus = null;
let flight = null;
let surface = null;
let showOrbits = true, showLabels = true, showBelts = true, showCons = false;
let kRaw = 0, kDir = 0, kScale = 0; // 0 = compressed "visual" scale, 1 = true scale
let TEX, wantShot = false;
let dtS = 1 / 60; // smoothed frame time
let logZoom = 0;
const all = [];
const byId = {};
const hits = [];
const lastFp = new THREE.Vector3();
const api = { all, byId };
window.__solar = { api }; // handy for debugging in the browser console

// ---------- renderer ----------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio, 2);
let maxPixelRatio = pixelRatio;
const deviceMaxPR = pixelRatio;
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
// two separate places: our solar system, and the imaginary Nibiru galaxy reached through the wormhole
const solRoot = new THREE.Group();
const nibRoot = new THREE.Group();
nibRoot.visible = false;
scene.add(solRoot, nibRoot);
let realm = 'sol';
const rootFor = (def) => (def.realm === 'nibiru' ? nibRoot : solRoot);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 150000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.rotateSpeed = 0.6;
controls.enableZoom = false; // zoom is handled below so it eases smoothly
controls.enablePan = false;
controls.maxDistance = 1500;
controls.minDistance = 20;
controls.addEventListener('start', () => { flight = null; });

const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 })
);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.65, 1.2);
composer.addPass(bloom);
composer.addPass(new OutputPass());

let sizeW = 0, sizeH = 0;
const sizeTmp = new THREE.Vector2();
function resize() {
  const w = innerWidth, h = innerHeight;
  sizeW = w; sizeH = h;
  renderer.setPixelRatio(pixelRatio);
  composer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- orbital math ----------
function solveKepler(M, e) {
  let E = e > 0.8 ? Math.PI : M + e * Math.sin(M);
  for (let i = 0; i < (e > 0.8 ? 40 : 6); i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}
function posOnOrbit(def, E, out, a) {
  const e = def.e || 0;
  const x = a * (Math.cos(E) - e);
  const z = -a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = (def.peri || 0) * DEG;
  return out.set(x * Math.cos(w) + z * Math.sin(w), 0, -x * Math.sin(w) + z * Math.cos(w));
}
const meanAnomaly = (def, t) => (def.M0 + (360 * t) / def.period) * DEG;

// Real AU -> compressed scene units (keeps the planets' visual spacing); blended to true scale by kScale.
const AU_PTS = [[0, 0], [0.387, 14], [0.723, 20], [1, 27], [1.524, 34], [5.2, 55], [9.54, 80], [19.2, 104], [30.07, 126], [39.5, 142], [67.8, 184]];
function visFromAU(au) {
  for (let i = 1; i < AU_PTS.length; i++) {
    if (au <= AU_PTS[i][0]) {
      const [a0, v0] = AU_PTS[i - 1], [a1, v1] = AU_PTS[i];
      return v0 + ((au - a0) / (a1 - a0)) * (v1 - v0);
    }
  }
  return 184 + (au - 67.8) * 1.1;
}
function mapR(au) {
  const v = visFromAU(au), t = au * AU_UNITS;
  return kScale <= 0 ? v : kScale >= 1 ? t : lerpLog(Math.max(v, 1e-4), Math.max(t, 1e-4), kScale);
}
const dirVec = (lon, lat, out) => out.set(Math.cos(lat * DEG) * Math.cos(lon * DEG), Math.sin(lat * DEG), -Math.cos(lat * DEG) * Math.sin(lon * DEG));

// comets: heliocentric ecliptic position from orbital elements (AU), mapped into the scene
function cometAt(def, E, out) {
  const el = def.el, w = el.w * DEG, O = el.node * DEG, i = el.incl * DEG;
  const xo = el.a * (Math.cos(E) - el.e), yo = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), ci = Math.cos(i), si = Math.sin(i);
  const x = xo * (cw * cO - sw * sO * ci) - yo * (sw * cO + cw * sO * ci);
  const y = xo * (cw * sO + sw * cO * ci) + yo * (cw * cO * ci - sw * sO);
  const z = xo * (sw * si) + yo * (cw * si);
  const r = Math.hypot(xo, yo);
  out.set(x, z, -y).multiplyScalar(mapR(r) / r);
  return r;
}
function cometPos(def, t, out) {
  const el = def.el;
  let M = (2 * Math.PI * (t - el.tp)) / el.period;
  M = wrapPi(M);
  return cometAt(def, solveKepler(M, el.e), out);
}

function voyagerAU(def, t) {
  const w = def.way;
  if (t < w[0][0]) return null;
  for (let i = 1; i < w.length; i++) {
    if (t <= w[i][0]) return w[i - 1][1] + ((t - w[i - 1][0]) / (w[i][0] - w[i - 1][0])) * (w[i][1] - w[i - 1][1]);
  }
  const l = w[w.length - 1];
  return l[1] + ((t - l[0]) / 365.25) * def.rate;
}
function voyagerDir(def, t, out) {
  const s = smooth(clamp((t - def.t0) / (def.way[2][0] - def.t0), 0, 1));
  return dirVec(def.startLon + (def.lon - def.startLon) * s, def.lat * s, out);
}

// ---------- shaders / materials ----------
function atmosphereMaterial({ color, power = 3, strength = 1 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color[0], color[1], color[2]) },
      power: { value: power },
      strength: { value: strength },
      sunPos: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vW;
      void main(){
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float power; uniform float strength; uniform vec3 sunPos;
      varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 n = normalize(vN);
        float vd = max(dot(n, normalize(cameraPosition - vW)), 0.0);
        float f = pow(1.0 - vd, power) * smoothstep(0.0, 0.28, vd);
        float lit = smoothstep(-0.3, 0.55, dot(n, normalize(sunPos - vW)));
        float a = f * strength * (0.12 + 0.88 * lit);
        gl_FragColor = vec4(color * a, a);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

// Shared GLSL patches for lit materials: night-side lights and analytic eclipse / ring shadows (the Sun is at the origin).
const NIGHT_GLSL = `
  vec3 sunV = normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition);
  float dayAmt = smoothstep(-0.08, 0.2, dot(normalize(normal), sunV));
  totalEmissiveRadiance *= (1.0 - dayAmt);`;
const SHADOW_GLSL = {
  moonOnEarth: {
    decl: 'uniform vec3 uMoonPos; uniform float uMoonR;',
    body: `{ vec3 Ls = normalize(-vSWP); vec3 toM = uMoonPos - vSWP; float tm = dot(toM, Ls);
      if (tm > 0.0) { float dm = length(toM - Ls * tm); float sh = 1.0 - smoothstep(uMoonR * 0.12, uMoonR * 2.1, dm); outgoingLight *= 1.0 - 0.9 * sh; } }`,
  },
  earthOnMoon: {
    decl: 'uniform vec3 uEarthPos; uniform float uEarthR;',
    body: `{ vec3 Ls = normalize(-vSWP); vec3 toE = uEarthPos - vSWP; float te = dot(toE, Ls);
      if (te > 0.0) { float de = length(toE - Ls * te); float R = uEarthR;
        float pen = 1.0 - smoothstep(R * 0.72, R * 1.30, de);
        float um = 1.0 - smoothstep(R * 0.60, R * 0.80, de);
        outgoingLight *= 1.0 - 0.45 * pen;
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.9, 0.22, 0.08) + vec3(0.05, 0.010, 0.003), um); } }`,
  },
  ringsOnPlanet: {
    decl: 'uniform vec3 uRingC; uniform vec3 uRingN; uniform float uRingIn; uniform float uRingOut; uniform sampler2D uRingMap;',
    body: `{ vec3 Ls = normalize(-vSWP); float dn = dot(Ls, uRingN);
      if (abs(dn) > 1e-4) { float tt = dot(uRingC - vSWP, uRingN) / dn;
        if (tt > 0.0) { vec3 Q = vSWP + Ls * tt; float dd = length(Q - uRingC);
          if (dd > uRingIn && dd < uRingOut) { float al = texture2D(uRingMap, vec2((dd - uRingIn) / (uRingOut - uRingIn), 0.5)).a; outgoingLight *= 1.0 - 0.88 * al; } } } }`,
  },
  planetOnRings: {
    decl: 'uniform vec3 uPlanetC; uniform float uPlanetR;',
    body: `{ vec3 Ls = normalize(-vSWP); vec3 toP = uPlanetC - vSWP; float tp = dot(toP, Ls);
      if (tp > 0.0) { float dp = length(toP - Ls * tp); outgoingLight *= 1.0 - 0.92 * (1.0 - smoothstep(uPlanetR * 0.99, uPlanetR * 1.012, dp)); } }`,
  },
};
function patchMaterial(mat, { night = false, shadows = [], uniforms = {} }) {
  const decl = shadows.map((s) => SHADOW_GLSL[s].decl).join('\n');
  const body = shadows.map((s) => SHADOW_GLSL[s].body).join('\n');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSWP;\n${decl}`);
    if (night) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${NIGHT_GLSL}`);
    if (body) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `${body}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `p${night}${shadows.join('+')}`;
}

// ---------- scene content ----------
const wp = new THREE.Vector3();
const unitHitGeo = new THREE.SphereGeometry(1, 8, 6);
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
let dotTex;
let glowSprites = [];
let asteroidGroup, asteroids, asteroidDust, kuiper, beltGroup, backdrop, skyMesh, cons;
const starMats = [];
let prominences = [];

function attachCommon(b, { hit = true, label = true, marker = true } = {}) {
  const def = b.def;
  b.realm = def.realm || 'sol';
  if (hit) {
    b.hit = new THREE.Mesh(unitHitGeo, hitMat);
    b.hit.userData.b = b;
    b.holder.add(b.hit);
    hits.push(b.hit);
  }
  if (marker) {
    b.marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: def.color, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    b.marker.scale.setScalar(def.kind === 'craft' || def.kind === 'comet' ? 0.02 : 0.017);
    b.holder.add(b.marker);
  }
  if (label) {
    b.label = document.createElement('button');
    b.label.className = 'label ' + def.kind;
    b.label.innerHTML = `<i style="background:${def.color};color:${def.color}"></i>${def.name}`;
    b.label.addEventListener('click', () => focusOn(b));
    $('#labels').appendChild(b.label);
  }
  all.push(b);
  byId[def.id] = b;
}

function lumpify(geo, amt) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise3(v.x * 2.2 + 9, v.y * 2.2, v.z * 2.2);
    const n2 = noise3(v.x * 5 + 3, v.y * 5, v.z * 5);
    const s = 1 + amt * ((n - 0.5) * 1.4 + (n2 - 0.5) * 0.35);
    v.multiplyScalar(s);
    v.x *= 1 + amt * 0.45;
    v.z *= 1 - amt * 0.22;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
}

function build(def, parent) {
  if (def.kind === 'craft' || def.kind === 'comet' || def.kind === 'region' || def.kind === 'portal' || def.kind === 'station' || def.kind === 'gate') return buildSpecial(def, parent);
  const b = { def, parent, children: [], id: def.id };
  def.M0 = def.M0 ?? ((def.L0 ?? Math.random() * 360) - (def.peri || 0));
  const fact = FACTS[def.id]; // imaginary worlds have no real-world numbers, so they keep their drawn size
  b.rTrue = fact ? fact.r / 1e6 : def.radius;
  b.aTrue = fact ? fact.a / 1e6 : def.a;
  b.r = def.radius;
  b.a = def.a || 0;
  b.spin = Math.random() * 6.28;
  b.earthW = 0;
  const isMoonOfEarth = def.id === 'moon';
  b.pivot = new THREE.Group();
  b.pivot.rotation.order = 'YXZ';
  if (!isMoonOfEarth) b.pivot.rotation.set((def.incl || 0) * DEG, (def.node || 0) * DEG, 0);
  (parent ? parent.holder : rootFor(def)).add(b.pivot);
  b.holder = new THREE.Group();
  b.pivot.add(b.holder);
  b.tilt = new THREE.Group();
  if (def.tiltAxis === 'x') b.tilt.rotation.x = -(def.tilt || 0) * DEG; // north pole leans away from +Z: correct seasons for Earth
  else b.tilt.rotation.z = (def.tilt || 0) * DEG;
  b.holder.add(b.tilt);

  const r = def.radius;
  const tx = TEX[def.tex];
  let geo;
  if (def.lumpy) {
    geo = new THREE.SphereGeometry(r, 48, 32);
    lumpify(geo, def.lumpy);
  } else geo = new THREE.SphereGeometry(r, r >= 1 ? 96 : 48, r >= 1 ? 64 : 32);
  let mat;
  if (def.kind === 'star') {
    mat = new THREE.MeshBasicMaterial({ map: tx.map, color: new THREE.Color(1.7, 1.5, 1.3) });
  } else {
    mat = new THREE.MeshStandardMaterial({
      map: tx.map,
      bumpMap: tx.bump || null,
      bumpScale: (def.bump ?? 1) * (tx.photo ? 0.3 : 1),
      roughness: 0.92,
      metalness: 0,
    });
    if (tx.rough) { mat.roughnessMap = tx.rough; mat.roughness = 1; }
    if (tx.lights) {
      mat.emissiveMap = tx.lights;
      mat.emissive = new THREE.Color(1, 1, 1);
      mat.emissiveIntensity = 1.6;
    }
    const shadows = [];
    const uniforms = {};
    if (def.id === 'earth') {
      shadows.push('moonOnEarth');
      b.shadowU = { uMoonPos: { value: new THREE.Vector3() }, uMoonR: { value: 0.38 } };
      Object.assign(uniforms, b.shadowU);
    } else if (def.id === 'moon') {
      shadows.push('earthOnMoon');
      b.shadowU = { uEarthPos: { value: new THREE.Vector3() }, uEarthR: { value: 1.4 } };
      Object.assign(uniforms, b.shadowU);
    } else if (def.rings && def.rings.type === 'saturn') {
      shadows.push('ringsOnPlanet');
      b.shadowU = {
        uRingC: { value: new THREE.Vector3() }, uRingN: { value: new THREE.Vector3(0, 1, 0) },
        uRingIn: { value: 1 }, uRingOut: { value: 2 }, uRingMap: { value: null },
      };
      Object.assign(uniforms, b.shadowU);
    }
    if (tx.lights || shadows.length) patchMaterial(mat, { night: !!tx.lights && !def.glow, shadows, uniforms }); // def.glow: lava shines by day too
  }
  b.mesh = new THREE.Mesh(geo, mat);
  b.tilt.add(b.mesh);

  if (def.clouds) {
    const cm = TEX.earthClouds.alphaMap
      ? new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: TEX.earthClouds.alphaMap, transparent: true, opacity: 0.95, roughness: 1, depthWrite: false })
      : new THREE.MeshStandardMaterial({ map: TEX.earthClouds.map, transparent: true, roughness: 1, depthWrite: false });
    b.clouds = new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, 96, 64), cm);
    b.tilt.add(b.clouds);
  }
  if (def.atmos) {
    b.atmos = new THREE.Mesh(new THREE.SphereGeometry(r * (def.atmos.scale || 1.05), 64, 48), atmosphereMaterial(def.atmos));
    b.holder.add(b.atmos);
  }
  if (def.rings) {
    const { inner, outer, type } = def.rings;
    const rg = new THREE.RingGeometry(r * inner, r * outer, 160, 1);
    const pos = rg.attributes.position, uv = rg.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (d - r * inner) / (r * (outer - inner)), 0.5);
    }
    const ringTex = type === 'saturn' && TEX.saturnRing ? TEX.saturnRing : makeRingTexture(type);
    const rm = new THREE.MeshStandardMaterial({ map: ringTex, transparent: true, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
    if (type === 'saturn') {
      b.ringU = { uPlanetC: { value: new THREE.Vector3() }, uPlanetR: { value: r } };
      patchMaterial(rm, { shadows: ['planetOnRings'], uniforms: b.ringU });
      b.shadowU.uRingMap.value = ringTex;
    }
    b.ring = new THREE.Mesh(rg, rm);
    b.ring.rotation.x = -Math.PI / 2;
    b.tilt.add(b.ring);
  }

  if (def.a) {
    const pts = [];
    const v = new THREE.Vector3();
    for (let i = 0; i <= 256; i++) pts.push(posOnOrbit(def, (i / 256) * Math.PI * 2, v, def.a).clone());
    b.line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: def.color, transparent: true, opacity: parent ? 0.35 : 0.22, depthWrite: false })
    );
    if (isMoonOfEarth) {
      b.line.rotation.order = 'YXZ';
      b.line.rotation.x = 5.145 * DEG;
    }
    b.pivot.add(b.line);
  }

  attachCommon(b);
  (def.moons || []).forEach((m) => b.children.push(build(m, b)));
  return b;
}

// ---------- Nibiran ship and structure models (all drawn in code) ----------
const sharedMats = {};
const shared = (key, make) => (sharedMats[key] ||= make());
let _emblemTex;

// a glowing winged disc, the old Mesopotamian symbol, used as the Nibirans' emblem
function emblemTexture() {
  if (_emblemTex) return _emblemTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.translate(128, 120);
  x.lineCap = 'round';
  x.strokeStyle = 'rgba(255,236,190,1)';
  x.shadowColor = 'rgba(255,190,100,0.95)';
  x.shadowBlur = 10;
  x.lineWidth = 4;
  x.beginPath(); x.arc(0, 0, 21, 0, 6.2832); x.stroke();
  x.lineWidth = 2.5;
  x.beginPath(); x.arc(0, 0, 11, 0, 6.2832); x.stroke();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      x.lineWidth = 3.2 - i * 0.25;
      x.beginPath();
      x.moveTo(side * 24, -3 + i * 4.2);
      x.quadraticCurveTo(side * (62 + i * 6), -22 + i * 9, side * (112 - i * 3), -6 + i * 12);
      x.stroke();
    }
  }
  x.lineWidth = 3;
  for (const d of [-1, 0, 1]) { x.beginPath(); x.moveTo(d * 7, 24); x.lineTo(d * 16, 58); x.stroke(); }
  _emblemTex = new THREE.CanvasTexture(c);
  _emblemTex.colorSpace = THREE.SRGBColorSpace;
  return _emblemTex;
}

const FLAME = { cyan: new THREE.Color(0.35, 1.1, 1.7), gold: new THREE.Color(1.7, 1.1, 0.45), violet: new THREE.Color(1.1, 0.6, 1.8) };

// Builds a ship into group g. L = length (nose toward +Z). cls: cruiser | shuttle | courier | freighter | clipper
function buildShip(g, cls, L, flame = 'cyan') {
  const hull = shared('hull', () => new THREE.MeshStandardMaterial({ color: 0xd6dcf2, metalness: 0.85, roughness: 0.28, emissive: 0x1c2450, emissiveIntensity: 0.6 }));
  const gold = shared('goldhull', () => new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: 0.9, roughness: 0.3, emissive: 0x4a3410, emissiveIntensity: 0.6 }));
  const dark = shared('darkhull', () => new THREE.MeshStandardMaterial({ color: 0x3a3f66, metalness: 0.7, roughness: 0.45, emissive: 0x121634 }));
  const cyanWin = shared('cwin', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.6, 1.8) }));
  const amberWin = shared('awin', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.3, 0.6) }));
  const flameMat = shared('flame' + flame, () => new THREE.MeshBasicMaterial({ color: FLAME[flame], transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const anim = (g.userData.anim = { flames: [], blink: [], spin: [] });
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, ry = 0, rz = 0) => add(new THREE.BoxGeometry(w * L, h * L, d * L), mat, x * L, y * L, z * L, 0, ry, rz);
  const nozzle = (x, y, z, r, len) => {
    add(new THREE.CylinderGeometry(r * L, r * 1.25 * L, 0.05 * L, 10), dark, x * L, y * L, z * L, Math.PI / 2, 0, 0);
    const fg = new THREE.ConeGeometry(r * 0.95 * L, len * L, 10, 1, true);
    fg.translate(0, (len * L) / 2, 0);
    const f = new THREE.Mesh(fg, flameMat);
    f.position.set(x * L, y * L, (z - 0.03) * L);
    f.rotation.x = -Math.PI / 2;
    f.userData = { ph: Math.random() * 6, base: 1 };
    g.add(f);
    anim.flames.push(f);
  };
  const light = (x, y, z, color) => {
    const mat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2) });
    add(new THREE.SphereGeometry(0.012 * L, 6, 4), mat, x * L, y * L, z * L);
    anim.blink.push({ mat, base: color.clone().multiplyScalar(2), ph: Math.random() * 6, rate: 3 + Math.random() * 3 });
  };
  const nose = (r, len, z, mat) => add(new THREE.ConeGeometry(r * L, len * L, 12), mat, 0, 0, z * L, Math.PI / 2, 0, 0);

  if (cls === 'cruiser') {
    // a stepped, ziggurat-like hull: wide base, three narrowing tiers on top
    box(0.22, 0.1, 0.78, hull, 0, 0, 0);
    nose(0.11, 0.3, 0.52, hull);
    box(0.16, 0.04, 0.52, gold, 0, 0.07, -0.04);
    box(0.11, 0.04, 0.34, hull, 0, 0.11, -0.04);
    box(0.06, 0.04, 0.17, gold, 0, 0.15, -0.04);
    box(0.28, 0.12, 0.13, dark, 0, 0, -0.45);
    box(0.012, 0.012, 0.6, cyanWin, 0.112, 0.012, 0.02);
    box(0.012, 0.012, 0.6, cyanWin, -0.112, 0.012, 0.02);
    box(0.012, 0.012, 0.42, amberWin, 0.112, -0.022, 0.0);
    box(0.012, 0.012, 0.42, amberWin, -0.112, -0.022, 0.0);
    for (const s of [-1, 1]) {
      box(0.2, 0.014, 0.3, gold, s * 0.2, -0.01, -0.22, s * 0.45);
      box(0.006, 0.05, 0.26, cyanWin, s * 0.27, -0.01, -0.3, s * 0.45);
    }
    nozzle(-0.085, 0, -0.52, 0.034, 0.3);
    nozzle(0, 0, -0.52, 0.04, 0.38);
    nozzle(0.085, 0, -0.52, 0.034, 0.3);
    const ring = add(new THREE.TorusGeometry(0.1 * L, 0.006 * L, 6, 28), gold, 0, 0, 0.2 * L);
    anim.spin.push({ obj: ring, speed: 0.9 });
    light(-0.225, 0, -0.05, new THREE.Color(1, 0.1, 0.1));
    light(0.225, 0, -0.05, new THREE.Color(0.1, 1, 0.2));
    light(0, 0.17, -0.1, new THREE.Color(1, 1, 1));
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.6, 1.3, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(0.2 * L);
    em.position.set(0, 0.27 * L, -0.04 * L);
    g.add(em);
  } else if (cls === 'shuttle') {
    box(0.3, 0.12, 0.56, hull, 0, 0, -0.05);
    nose(0.13, 0.3, 0.38, hull);
    box(0.2, 0.04, 0.2, cyanWin, 0, 0.06, 0.1);
    box(0.5, 0.02, 0.16, gold, 0, -0.02, -0.2);
    nozzle(-0.08, 0, -0.34, 0.05, 0.4);
    nozzle(0.08, 0, -0.34, 0.05, 0.4);
    light(-0.3, 0, -0.15, new THREE.Color(1, 0.1, 0.1));
    light(0.3, 0, -0.15, new THREE.Color(0.1, 1, 0.2));
  } else if (cls === 'courier') {
    nose(0.07, 0.55, 0.28, hull);
    box(0.12, 0.08, 0.52, hull, 0, 0, -0.2);
    for (const s of [-1, 1]) { box(0.22, 0.012, 0.22, gold, s * 0.14, 0, -0.32, s * 0.6); box(0.012, 0.1, 0.2, hull, s * 0.07, 0.06, -0.38); }
    box(0.014, 0.014, 0.4, cyanWin, 0, 0.045, -0.15);
    nozzle(0, 0, -0.47, 0.05, 0.55);
    light(0, 0.1, -0.4, new THREE.Color(1, 0.3, 0.3));
  } else if (cls === 'freighter') {
    box(0.12, 0.12, 1, dark, 0, 0, 0);
    nose(0.08, 0.2, 0.58, hull);
    const tint = [0x8fa6ff, 0xc99aff, 0xffc98a, 0x9be8d6];
    for (let i = 0; i < 5; i++) {
      const cm = shared('cont' + (i % 4), () => new THREE.MeshStandardMaterial({ color: tint[i % 4], metalness: 0.5, roughness: 0.5, emissive: tint[i % 4], emissiveIntensity: 0.18 }));
      box(0.3, 0.2, 0.14, cm, 0, 0, -0.34 + i * 0.17);
    }
    box(0.34, 0.24, 0.1, dark, 0, 0, -0.5);
    nozzle(-0.09, 0.04, -0.57, 0.045, 0.34);
    nozzle(0.09, 0.04, -0.57, 0.045, 0.34);
    nozzle(0, -0.07, -0.57, 0.045, 0.34);
    light(-0.17, 0.1, 0.0, new THREE.Color(1, 0.1, 0.1));
    light(0.17, 0.1, 0.0, new THREE.Color(0.1, 1, 0.2));
  } else if (cls === 'clipper') {
    // a slim hull trailing a big golden solar sail
    box(0.1, 0.1, 0.6, hull, 0, 0, 0.1);
    nose(0.06, 0.24, 0.52, gold);
    add(new THREE.CylinderGeometry(0.008 * L, 0.008 * L, 0.7 * L, 6), gold, 0, 0.18 * L, -0.12 * L);
    const sailMat = shared('sail', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 0.5), transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    add(new THREE.PlaneGeometry(0.9 * L, 0.62 * L), sailMat, 0, 0.17 * L, -0.22 * L, 0, 0, 0);
    nozzle(0, 0, -0.22, 0.035, 0.22);
    light(0, 0.07, 0.3, new THREE.Color(1, 1, 1));
  }
  return g;
}

function animateShip(g, t, dt) {
  const a = g.userData.anim;
  if (!a) return;
  for (const f of a.flames) f.scale.y = f.userData.base * (0.78 + 0.28 * Math.sin(t * 38 + f.userData.ph) + 0.1 * Math.sin(t * 93 + f.userData.ph * 2));
  for (const b of a.blink) b.mat.color.copy(b.base).multiplyScalar(Math.sin(t * b.rate + b.ph) > 0.55 ? 1 : 0.18);
  for (const s of a.spin) s.obj.rotation.z += s.speed * dt;
  if (a.timeU) a.timeU.value = t;
  if (a.spark) a.spark.material.opacity = 0.35 + 0.65 * Math.random();
  if (a.pulse) a.pulse.material.opacity = 0.35 + 0.15 * Math.sin(t * 2.2);
}

// spacecraft, comets and region markers
function makeCraftModel(def) {
  const g = new THREE.Group();
  const R = def.radius;
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, metalness: 0.8, roughness: 0.35, emissive: 0x3a2a0a });
  const white = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.55, emissive: 0x2a2a2a, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18305f, metalness: 0.4, roughness: 0.4, emissive: 0x0a1630 });
  const add = (geo, mat, p, rot) => {
    const m = new THREE.Mesh(geo, mat);
    if (p) m.position.set(...p);
    if (rot) m.rotation.set(...rot);
    g.add(m);
    return m;
  };
  if (def.model === 'voyager') {
    add(new THREE.SphereGeometry(R * 0.95, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), white, [0, 0, R * 0.4], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.7, R * 0.4, R * 0.7), gold, [0, 0, -R * 0.1]);
    add(new THREE.CylinderGeometry(R * 0.025, R * 0.025, R * 2.4, 6), white, [R * 1.0, 0, -R * 0.3], [0, 0, Math.PI / 2]);
    add(new THREE.BoxGeometry(R * 0.3, R * 0.2, R * 0.3), gold, [R * 2.1, 0, -R * 0.3]);
    add(new THREE.CylinderGeometry(R * 0.02, R * 0.02, R * 2.6, 6), white, [-R * 1.2, 0, -R * 0.2], [0, 0, Math.PI / 2]);
  } else if (def.model === 'iss') {
    add(new THREE.BoxGeometry(R * 3.4, R * 0.1, R * 0.1), white);
    for (const x of [-1.5, -0.7, 0.7, 1.5]) add(new THREE.BoxGeometry(R * 0.55, R * 0.03, R * 1.1), dark, [x * R, 0, 0]);
    add(new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 1.4, 10), white, [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.3, R * 0.3), gold, [0, R * 0.2, 0]);
  } else if (def.model === 'jwst') {
    add(new THREE.CylinderGeometry(R * 0.62, R * 0.62, R * 0.06, 6), gold, [0, R * 0.25, 0]);
    add(new THREE.BoxGeometry(R * 1.9, R * 0.03, R * 1.1), new THREE.MeshStandardMaterial({ color: 0xb8c0d8, metalness: 0.5, roughness: 0.4, emissive: 0x1a1e2c, side: THREE.DoubleSide }), [0, -R * 0.12, 0]);
    add(new THREE.CylinderGeometry(R * 0.04, R * 0.04, R * 0.5, 6), white, [0, R * 0.0, 0]);
  } else if (def.model === 'nibship') {
    buildShip(g, 'cruiser', R * 5.2, 'cyan'); // the flagship Solace
  } else if (def.model === 'nibzig') {
    // the Great Ziggurat: seven glowing tiers, a base ring of lights, a guiding beam and the winged-disc emblem
    const stone = shared('zig', () => new THREE.MeshStandardMaterial({ color: 0xe8c98c, roughness: 0.8, emissive: 0x7a4a14, emissiveIntensity: 0.9 }));
    const edge = shared('zigedge', () => new THREE.LineBasicMaterial({ color: new THREE.Color(2, 1.35, 0.6) }));
    const h = R * 0.26;
    for (let i = 0; i < 7; i++) {
      const w = R * 2 * (1 - 0.115 * i);
      const geo = new THREE.BoxGeometry(w, h, w);
      const m = add(geo, stone, [0, i * h + h / 2, 0]);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge);
      e.position.copy(m.position);
      g.add(e);
    }
    const n = 28, lp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) lp.set([Math.cos((i / n) * 6.2832) * R * 1.4, 0.02, Math.sin((i / n) * 6.2832) * R * 1.4], i * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    const ring = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(2, 1.5, 0.8), size: 2.6, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.frustumCulled = false;
    g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.035, R * 0.05, R * 8, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.2, 0.5), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 7 * h + R * 4;
    g.add(beam);
    g.userData.anim = { flames: [], blink: [], spin: [], pulse: beam };
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.8, 1.4, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 2.6);
    em.position.y = 7 * h + R * 1.5;
    g.add(em);
  } else if (def.model === 'nibyard') {
    // an open gantry with a half-built cruiser inside, ringed by work lights and sparks
    const beamM = shared('beam', () => new THREE.MeshStandardMaterial({ color: 0x9aa6d6, metalness: 0.8, roughness: 0.4, emissive: 0x20284e }));
    const lit = shared('yardlit', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.25, 0.6) }));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(new THREE.BoxGeometry(R * 0.07, R * 0.07, R * 6), beamM, [sx * R * 0.95, sy * R * 0.65, 0]);
    for (const z of [-2.6, -1.3, 0, 1.3, 2.6]) {
      add(new THREE.BoxGeometry(R * 1.95, R * 0.05, R * 0.05), beamM, [0, R * 0.65, z * R]);
      add(new THREE.BoxGeometry(R * 1.95, R * 0.05, R * 0.05), beamM, [0, -R * 0.65, z * R]);
      add(new THREE.BoxGeometry(R * 0.05, R * 1.35, R * 0.05), beamM, [R * 0.95, 0, z * R]);
      add(new THREE.BoxGeometry(R * 0.05, R * 1.35, R * 0.05), beamM, [-R * 0.95, 0, z * R]);
      add(new THREE.SphereGeometry(R * 0.04, 6, 4), lit, [R * 0.95, R * 0.65, z * R]);
      add(new THREE.SphereGeometry(R * 0.04, 6, 4), lit, [-R * 0.95, -R * 0.65, z * R]);
    }
    const ship = new THREE.Group();
    buildShip(ship, 'cruiser', R * 3.6, 'gold');
    ship.position.z = -R * 0.3;
    g.add(ship);
    const n = 40, sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) sp.set([(Math.random() - 0.5) * R * 1.8, (Math.random() - 0.5) * R * 1.2, (Math.random() - 0.5) * R * 5.2], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(2.2, 1.6, 0.8), size: 2.4, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false;
    g.add(sparks);
    g.userData.anim = ship.userData.anim;
    g.userData.anim.spark = sparks;
  } else if (def.model === 'nibgate') {
    // a ring gate: metal ring with fins, a spinning inner ring, a shimmering throat and blinking lights
    const metal = shared('gatemetal', () => new THREE.MeshStandardMaterial({ color: 0xc9d4ff, metalness: 0.9, roughness: 0.25, emissive: 0x233a7a, emissiveIntensity: 0.7 }));
    const goldG = shared('gategold', () => new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: 0.9, roughness: 0.3, emissive: 0x4a3410, emissiveIntensity: 0.6 }));
    const anim = (g.userData.anim = { flames: [], blink: [], spin: [] });
    add(new THREE.TorusGeometry(R, R * 0.09, 10, 56), metal);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(new THREE.BoxGeometry(R * 0.16, R * 0.16, R * 0.34), goldG, [Math.cos(a) * R, Math.sin(a) * R, 0], [0, 0, a]);
    }
    const inner = add(new THREE.TorusGeometry(R * 0.8, R * 0.025, 6, 44), goldG);
    anim.spin.push({ obj: inner, speed: 0.7 });
    const u = { uTime: { value: 0 }, uC1: { value: new THREE.Color(0.08, 0.25, 0.9) }, uC2: { value: new THREE.Color(0.3, 0.95, 1.0) } };
    const throat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), portalMaterial(u));
    throat.material.side = THREE.DoubleSide;
    throat.scale.setScalar(R * 0.74 * 1.6);
    g.add(throat);
    anim.timeU = u.uTime;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      const base = new THREE.Color(0.4, 1.4, 1.7);
      const mat = new THREE.MeshBasicMaterial({ color: base.clone() });
      add(new THREE.SphereGeometry(R * 0.035, 6, 4), mat, [Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02, R * 0.1]);
      anim.blink.push({ mat, base, ph: i * 0.55, rate: 2.2 });
    }
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 1.1);
    em.position.set(0, R * 1.7, 0);
    g.add(em);
  } else if (def.model === 'nibark') {
    // the Ark: a city on a spine, with a stepped prow, three spinning habitat rings, golden sails and seven engines
    const hullA = shared('arkhull', () => new THREE.MeshStandardMaterial({ color: 0xd6dcf2, metalness: 0.85, roughness: 0.3, emissive: 0x1c2450, emissiveIntensity: 0.6 }));
    const goldA = shared('arkgold', () => new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: 0.9, roughness: 0.3, emissive: 0x4a3410, emissiveIntensity: 0.6 }));
    const darkA = shared('arkdark', () => new THREE.MeshStandardMaterial({ color: 0x3a3f66, metalness: 0.7, roughness: 0.45, emissive: 0x121634 }));
    const flameA = shared('flamecyan', () => new THREE.MeshBasicMaterial({ color: FLAME.cyan, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    const sailA = shared('sail', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 0.5), transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    const anim = (g.userData.anim = { flames: [], blink: [], spin: [] });
    add(new THREE.CylinderGeometry(R * 0.16, R * 0.2, R * 4.6, 16), hullA, [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.95, R * 0.55, R * 1.3), goldA, [0, 0, R * 1.95]);
    add(new THREE.BoxGeometry(R * 0.72, R * 0.3, R * 0.95), hullA, [0, R * 0.42, R * 1.95]);
    add(new THREE.BoxGeometry(R * 0.46, R * 0.3, R * 0.6), goldA, [0, R * 0.72, R * 1.95]);
    add(new THREE.BoxGeometry(R * 0.24, R * 0.3, R * 0.3), hullA, [0, R * 1.02, R * 1.95]);
    add(new THREE.ConeGeometry(R * 0.4, R * 0.8, 12), hullA, [0, 0, R * 2.85], [Math.PI / 2, 0, 0]);
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 1.9);
    em.position.set(0, R * 1.95, R * 1.95);
    g.add(em);
    for (const [rad, z, spd] of [[1.15, 0.7, 0.35], [1.45, -0.3, -0.28], [0.95, -1.2, 0.4]]) {
      const ringG = new THREE.Group();
      ringG.position.z = z * R;
      const tor = new THREE.Mesh(new THREE.TorusGeometry(rad * R, R * 0.07, 8, 64), goldA);
      ringG.add(tor);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.018, R * 0.018, rad * R, 5), hullA);
        strut.position.set(Math.cos(a) * rad * R * 0.5, Math.sin(a) * rad * R * 0.5, 0);
        strut.rotation.z = a + Math.PI / 2;
        ringG.add(strut);
      }
      const n = 90, wp = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) wp.set([Math.cos((i / n) * 6.2832) * rad * R, Math.sin((i / n) * 6.2832) * rad * R, (i % 2 ? 1 : -1) * R * 0.05], i * 3);
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.BufferAttribute(wp, 3));
      const wins = new THREE.Points(wg, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.4, 0.9), size: 2.3, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      wins.frustumCulled = false;
      ringG.add(wins);
      g.add(ringG);
      anim.spin.push({ obj: ringG, speed: spd });
    }
    add(new THREE.BoxGeometry(R * 1.2, R * 1.0, R * 0.8), darkA, [0, 0, -R * 2.2]);
    const pts = [[0, 0]];
    for (let i = 0; i < 6; i++) pts.push([Math.cos((i / 6) * 6.2832) * R * 0.36, Math.sin((i / 6) * 6.2832) * R * 0.36]);
    for (const [x, y] of pts) {
      add(new THREE.CylinderGeometry(R * 0.13, R * 0.16, R * 0.12, 10), darkA, [x, y, -R * 2.62], [Math.PI / 2, 0, 0]);
      const fg = new THREE.ConeGeometry(R * 0.15, R * 2.2, 10, 1, true);
      fg.translate(0, R * 1.1, 0);
      const f = new THREE.Mesh(fg, flameA);
      f.position.set(x, y, -R * 2.68);
      f.rotation.x = -Math.PI / 2;
      f.userData = { ph: Math.random() * 6, base: 1 };
      g.add(f);
      anim.flames.push(f);
    }
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(R * 0.03, R * 0.03, R * 1.8, 6), goldA, [s * R * 0.9, 0, -R * 0.3], [0, 0, Math.PI / 2]);
      add(new THREE.PlaneGeometry(R * 2.4, R * 1.5), sailA, [s * R * 2.1, 0, -R * 0.3], [-Math.PI / 2, 0, 0]);
    }
    for (const [x, y, z, c] of [[-0.62, 0, 1.95, new THREE.Color(1, 0.1, 0.1)], [0.62, 0, 1.95, new THREE.Color(0.1, 1, 0.2)], [0, 1.15, 1.95, new THREE.Color(1, 1, 1)], [0, 0.55, -2.6, new THREE.Color(1, 1, 1)]]) {
      const base = c.clone().multiplyScalar(2);
      const mat = new THREE.MeshBasicMaterial({ color: base.clone() });
      add(new THREE.SphereGeometry(R * 0.05, 6, 4), mat, [x * R, y * R, z * R]);
      anim.blink.push({ mat, base, ph: Math.random() * 6, rate: 2.5 });
    }
  } else if (def.model === 'nibhub') {
    // a hub on the orbital ring: a lit habitat block with dock arms
    const body = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, metalness: 0.6, roughness: 0.35, emissive: 0x1a5a7a });
    const lights = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.5, 1.7) });
    add(new THREE.BoxGeometry(R * 1.6, R * 0.5, R * 1.6), body);
    add(new THREE.CylinderGeometry(R * 0.25, R * 0.25, R * 1.9, 10), body, [0, R * 0.5, 0]);
    for (const a of [0, 1, 2, 3]) add(new THREE.BoxGeometry(R * 0.12, R * 0.12, R * 1.1), body, [Math.cos(a * 1.571) * R * 1.2, 0, Math.sin(a * 1.571) * R * 1.2], [0, -a * 1.571 + 1.571, 0]);
    add(new THREE.SphereGeometry(R * 0.2, 10, 8), lights, [0, R * 1.5, 0]);
  } else if (def.model === 'nibtip') {
    // the elevator's top station: a counterweight sphere with a ring and a launch spar
    const body = new THREE.MeshStandardMaterial({ color: 0xffe3b8, metalness: 0.6, roughness: 0.35, emissive: 0x7a5a2a });
    const lights = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 0.8) });
    add(new THREE.SphereGeometry(R * 0.8, 20, 14), body);
    add(new THREE.TorusGeometry(R * 1.2, R * 0.1, 8, 36), body, [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 3, 6), body, [R * 1.5, 0, 0], [0, 0, Math.PI / 2]);
    add(new THREE.SphereGeometry(R * 0.18, 8, 6), lights, [R * 3, 0, 0]);
  }
  return g;
}

function makeTail(color, n, spread, size) {
  // soft, fading particles: dense and bright at the head, thinning to nothing along the tail
  const pos = new Float32Array(n * 3), cols = new Float32Array(n * 3), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) {
    const s = Math.pow(Math.random(), 1.5);
    const sp = spread * (0.05 + s * 0.95);
    const fade = 0.4 * Math.pow(1 - s, 1.25);
    pos.set([(Math.random() + Math.random() - 1) * sp, (Math.random() + Math.random() - 1) * sp, s], i * 3);
    cols.set([c.r * fade, c.g * fade, c.b * fade], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ map: dotTex, vertexColors: true, size, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
}

function buildSpecial(def, parent) {
  const b = { def, parent, children: [], id: def.id, special: true };
  b.pivot = new THREE.Group();
  b.pivot.rotation.order = 'YXZ';
  if (def.incl) b.pivot.rotation.x = def.incl * DEG;
  const host = !parent ? rootFor(def) : def.attach === 'tilt' ? parent.tilt : def.attach === 'mesh' ? parent.mesh : parent.holder;
  host.add(b.pivot);
  b.holder = new THREE.Group();
  b.pivot.add(b.holder);
  b.tilt = new THREE.Group();
  b.holder.add(b.tilt);
  b.rTrue = def.rTrue ?? 1;
  b.r = def.radius;
  b.phase = Math.random() * 6;
  if (def.local) b.holder.position.set(...def.local); // fixed spot on a parent (the elevator's top station)

  if (def.local && def.align) b.tilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...def.local).normalize()); // stand upright on the planet's surface
  if (def.kind === 'station' || def.kind === 'gate') {
    b.rTrue = def.radius;
    b.model = makeCraftModel(def);
    b.tilt.add(b.model);
  }
  if (def.kind === 'craft') {
    b.model = makeCraftModel(def);
    b.tilt.add(b.model);
    if (def.model === 'voyager') {
      b.trailN = 140;
      b.trailPos = new Float32Array(b.trailN * 3);
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(b.trailPos, 3));
      b.trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: def.color, transparent: true, opacity: 0.55, depthWrite: false }));
      b.trail.frustumCulled = false;
      b.pivot.add(b.trail);
    }
    if (def.a) {
      b.a = def.a;
      b.aTrue = def.aTrue;
      const pts = [];
      for (let i = 0; i <= 128; i++) pts.push(new THREE.Vector3(Math.cos((i / 128) * 6.2832) * def.a, 0, -Math.sin((i / 128) * 6.2832) * def.a));
      b.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: def.color, transparent: true, opacity: 0.35, depthWrite: false }));
      b.pivot.add(b.line);
    }
  } else if (def.kind === 'comet') {
    // an irregular, potato-shaped nucleus (smooth, lit, never pure black)
    const ng = new THREE.IcosahedronGeometry(def.radius, 4), np = ng.attributes.position, rr = def.radius;
    for (let i = 0; i < np.count; i++) {
      const x = np.getX(i) / rr, y = np.getY(i) / rr, z = np.getZ(i) / rr;
      const k = 1 + 0.16 * Math.sin(x * 7.3 + 1.1) * Math.cos(y * 5.9) + 0.1 * Math.sin(z * 11.7 + x * 3) + 0.06 * Math.sin((x + y + z) * 17);
      np.setXYZ(i, x * rr * k * 1.55, y * rr * k * 0.85, z * rr * k * 0.85);
    }
    ng.computeVertexNormals();
    b.tilt.add(new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ map: TEX.rockmoon.map, color: 0x8a8078, roughness: 1, emissive: 0x3a3126, emissiveIntensity: 1.2 })));
    b.tail = new THREE.Group();
    b.dust = makeTail(0xffe9c8, 12000, 0.22, 5);
    b.ion = makeTail(0x7ec8ff, 9000, 0.04, 5);
    b.tail.add(b.dust, b.ion);
    b.holder.add(b.tail);
    const coma = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xcfe9ff, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
    coma.scale.setScalar(0.05);
    b.holder.add(coma);
    b.coma = coma;
    // orbit line (rebuilt when the scale mode changes)
    b.lineN = 480;
    b.linePos = new Float32Array((b.lineN + 1) * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(b.linePos, 3));
    b.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: def.color, transparent: true, opacity: 0.3, depthWrite: false }));
    b.line.frustumCulled = false;
    b.pivot.add(b.line);
    b.rebuildLine = () => {
      const v = new THREE.Vector3();
      for (let i = 0; i <= b.lineN; i++) {
        cometAt(def, (i / b.lineN) * Math.PI * 2, v);
        b.linePos.set([v.x, v.y, v.z], i * 3);
      }
      b.line.geometry.attributes.position.needsUpdate = true;
    };
    b.rebuildLine();
  }

  if (def.kind === 'portal') {
    // a glowing wormhole mouth: a flat shader disc that always faces the camera
    b.rTrue = def.radius * 30; // grows with the rest of the solar system in true-scale mode
    b.portalU = { uTime: { value: 0 }, uC1: { value: new THREE.Color(...def.colors.c1) }, uC2: { value: new THREE.Color(...def.colors.c2) } };
    b.portalMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), portalMaterial(b.portalU));
    b.portalMesh.scale.setScalar(def.radius * 1.6);
    b.portalMesh.frustumCulled = false;
    b.tilt.add(b.portalMesh);
    // the winged-disc emblem of the Nibirans glows above the gate
    b.emblem = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    b.emblem.scale.setScalar(def.radius * 1.9);
    b.emblem.position.y = def.radius * 2.15;
    b.tilt.add(b.emblem);
    b.holder.position.set(...def.pos);
  }

  if (def.kind === 'region') attachCommon(b, { hit: false, label: false, marker: false });
  else attachCommon(b);
  return b;
}

function portalMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform vec3 uC1; uniform vec3 uC2;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        float rr = length(p) * 1.6;            // distance in mouth radii; the plane reaches 1.6
        if (rr > 1.6) discard;
        float a = atan(p.y, p.x);
        vec3 col = vec3(0.0); float alpha = 0.0;
        if (rr < 1.0) {                        // the throat: a swirling tunnel
          float d = 0.28 / (rr + 0.04);
          float sw = a * 0.9 + d * 1.6 - uTime * 0.7;
          float bands = n(vec2(sw * 2.0, d * 2.2 - uTime * 1.4));
          float arms = 0.5 + 0.5 * sin(sw * 3.0 + n(vec2(d * 3.0, a * 2.0)) * 4.0);
          float core = smoothstep(0.7, 0.0, rr);
          col = mix(uC1, uC2, bands) * (0.06 + 0.5 * arms * bands) + uC2 * core * core * 0.3;
          vec2 sp = vec2(a * 5.0, d * 4.0 - uTime * 2.2);
          col += vec3(step(0.982, h(floor(sp * 7.0)))) * (0.4 + core) * 0.9;   // stars streaming past
          alpha = 1.0;
        }
        float rim = exp(-pow((rr - 1.04) / 0.1, 2.0)) * (0.7 + 0.5 * n(vec2(a * 5.0 + uTime * 1.2, uTime * 0.5)));
        float halo = exp(-max(rr - 1.0, 0.0) * 3.2) * 0.16;
        col += uC2 * (rim * 1.1 + halo) + uC1 * halo * 0.7;
        alpha = max(alpha, clamp(rim + halo * 0.9, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }`,
    transparent: true,
    depthWrite: false,
  });
}

function buildSun(b) {
  solRoot.add(new THREE.PointLight(0xfff0dc, 3.1, 0, 0));
  solRoot.add(new THREE.AmbientLight(0x6b7fb5, 0.3));
  const glow1 = makeGlowTexture([[0, 'rgba(255,236,170,1)'], [0.16, 'rgba(255,190,90,0.6)'], [0.45, 'rgba(255,120,30,0.14)'], [1, 'rgba(0,0,0,0)']]);
  const glow2 = makeGlowTexture([[0, 'rgba(255,200,120,0.5)'], [0.3, 'rgba(255,140,50,0.12)'], [1, 'rgba(0,0,0,0)']]);
  const mk = (tex, size, op) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
    s.scale.setScalar(size);
    b.holder.add(s);
    glowSprites.push({ s, size });
  };
  mk(glow1, 34, 1);
  mk(glow2, 110, 0.38);

  // solar prominences: glowing magnetic loops that grow, hang and fade
  const R = 8;
  const rnd = () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const group = new THREE.Group();
  b.mesh.add(group);
  const spawn = (arc) => {
    const A = rnd();
    const axis = rnd().cross(A).normalize();
    const B = A.clone().applyAxisAngle(axis, 0.14 + Math.random() * 0.26);
    const mid = A.clone().add(B).normalize().multiplyScalar(R * (1.55 + Math.random() * 0.55));
    const curve = new THREE.CubicBezierCurve3(A.clone().multiplyScalar(R * 0.985), mid.clone().lerp(A.clone().multiplyScalar(R * 1.6), 0.35), mid.clone().lerp(B.clone().multiplyScalar(R * 1.6), 0.35), B.clone().multiplyScalar(R * 0.985));
    if (arc.mesh.geometry) arc.mesh.geometry.dispose();
    arc.mesh.geometry = new THREE.TubeGeometry(curve, 36, 0.09 + Math.random() * 0.09, 6, false);
    arc.life = 0;
    arc.dur = 9 + Math.random() * 10;
  };
  for (let i = 0; i < 7; i++) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.62, 0.16), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.frustumCulled = false;
    group.add(mesh);
    const arc = { mesh };
    spawn(arc);
    arc.life = Math.random() * arc.dur; // stagger
    arc.respawn = () => spawn(arc);
    prominences.push(arc);
  }
}

function updateProminences(dt) {
  for (const a of prominences) {
    a.life += dt;
    if (a.life >= a.dur) a.respawn();
    const p = a.life / a.dur;
    const grow = smooth(clamp(p / 0.35, 0, 1));
    const fade = 1 - smooth(clamp((p - 0.62) / 0.38, 0, 1));
    a.mesh.material.opacity = 0.85 * fade * Math.min(1, p * 7);
    if (a.mesh.geometry.index) a.mesh.geometry.setDrawRange(0, Math.max(0, Math.floor(grow * 36)) * 6 * 6);
  }
}

let nibBackdrop, galaxy;
const nibGlow = [];
let travel = null; // the wormhole trip in progress, if any

function makeStars(n, size, opacity, tint) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 3500;
    pos.set([R * s * Math.cos(a), R * u, R * s * Math.sin(a)], i * 3);
    const t = Math.random();
    c.setRGB(0.7 + 0.3 * t, 0.8 + 0.1 * t, 1 - 0.35 * t).multiplyScalar(0.35 + 0.65 * Math.pow(Math.random(), 2));
    if (tint) c.multiply(tint);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, transparent: true, opacity, depthWrite: false });
  starMats.push({ m, base: opacity });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

function buildBackdrop() {
  backdrop = new THREE.Group();
  backdrop.add(makeStars(7000, 1.3, 0.9), makeStars(500, 2.4, 1));
  skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4200, 48, 32),
    new THREE.MeshBasicMaterial({ map: TEX.sky.map, side: THREE.BackSide, depthWrite: false, transparent: true, color: new THREE.Color(0.75, 0.8, 0.95) })
  );
  alignMilkyWay(skyMesh);
  skyMesh.frustumCulled = false;
  starMats.push({ m: skyMesh.material, base: 1 });
  backdrop.add(skyMesh);
  cons = buildConstellations(backdrop, $('#labels'));
  // the backdrop is centred on the camera, so it would otherwise sort as "nearest" and paint over every other transparent object
  backdrop.traverse((o) => { o.renderOrder = -9; });
  skyMesh.renderOrder = -10;
  scene.add(backdrop);
}

function buildBelts() {
  beltGroup = new THREE.Group();
  solRoot.add(beltGroup);
  asteroidGroup = new THREE.Group();
  beltGroup.add(asteroidGroup);

  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const p = rockGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = 0.65 + 0.7 * noise3(p.getX(i) * 2.1 + 7, p.getY(i) * 2.1, p.getZ(i) * 2.1);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s);
  }
  rockGeo.computeVertexNormals();
  const COUNT = 4500;
  asteroids = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), COUNT);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const dustPos = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const rr = 44 + (Math.random() + Math.random() - 1) * 6.5;
    const a = Math.random() * Math.PI * 2;
    pos.set(Math.cos(a) * rr, (Math.random() + Math.random() - 1) * 1.5, -Math.sin(a) * rr);
    dustPos.set([pos.x, pos.y, pos.z], i * 3);
    e.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    q.setFromEuler(e);
    const s = 0.04 + Math.pow(Math.random(), 3) * 0.17;
    sc.set(s, s, s);
    m.compose(pos, q, sc);
    asteroids.setMatrixAt(i, m);
    const tone = 0.32 + Math.random() * 0.4;
    col.setRGB(tone * 1.05, tone * 0.95, tone * 0.82);
    asteroids.setColorAt(i, col);
  }
  asteroidGroup.add(asteroids);
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  asteroidDust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xc9b9a3, size: 1.2, sizeAttenuation: false, transparent: true, opacity: 0.7, depthWrite: false }));
  asteroidDust.frustumCulled = false;
  asteroidDust.visible = false;
  asteroidGroup.add(asteroidDust);

  const N = 7000;
  const kp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const rr = 166 + (Math.random() + Math.random() - 1) * 22;
    const a = Math.random() * Math.PI * 2;
    kp.set([Math.cos(a) * rr, (Math.random() + Math.random() - 1) * 7, -Math.sin(a) * rr], i * 3);
  }
  const kg = new THREE.BufferGeometry();
  kg.setAttribute('position', new THREE.BufferAttribute(kp, 3));
  kuiper = new THREE.Points(kg, new THREE.PointsMaterial({ color: 0x8fb0d8, size: 1.1, sizeAttenuation: false, transparent: true, opacity: 0.55, depthWrite: false }));
  kuiper.frustumCulled = false;
  beltGroup.add(kuiper);
}

// ---------- scale (visual <-> true) ----------
function applyScale() {
  for (const b of all) {
    const r = lerpLog(b.def.radius, b.rTrue, kScale);
    b.r = r;
    const s = r / b.def.radius;
    b.tilt.scale.setScalar(s);
    if (b.atmos) b.atmos.scale.setScalar(s);
    if (b.line && b.def.a && b.aTrue) {
      b.a = lerpLog(b.def.a, b.aTrue, kScale);
      b.line.scale.setScalar(b.a / b.def.a);
    }
    if (b.rebuildLine) b.rebuildLine();
  }
  if (asteroidGroup) {
    asteroidGroup.scale.setScalar(lerpLog(1, BELT_TRUE_RATIO.asteroid, kScale));
    kuiper.scale.setScalar(lerpLog(1, BELT_TRUE_RATIO.kuiper, kScale));
    asteroids.visible = kScale < 0.5;
    asteroidDust.visible = kScale >= 0.5;
  }
}
function setTrueScale(on) {
  kDir = on ? 1 : 0;
  if (surface) return;
  focusOn(focus, 3.4, true);
}

// ---------- camera flights ----------
const tmpV = new THREE.Vector3();
const ease = (t) => smoother(clamp(t, 0, 1));

function startFlight(toDir, toDist, dur) {
  const fromDir = camera.position.clone().sub(controls.target);
  const fromDist = Math.max(fromDir.length(), 1e-12);
  fromDir.normalize();
  flight = {
    t: 0, dur,
    fromT: controls.target.clone(), fromDir, fromDist, toDir, toDist,
    q: new THREE.Quaternion().setFromUnitVectors(fromDir, toDir),
  };
}

function viewDist(b, k) {
  const d = b.def;
  if (d.kind === 'region') return d.galaxy || d.follow ? d.view : d.view * lerpLog(1, BELT_TRUE_RATIO[d.belt], k);
  return d.view * (lerpLog(d.radius, b.rTrue, k) / d.radius);
}

function focusOn(b, dur = 2.4, fromTour = false, opts = {}) {
  if (travel) return; // the wormhole trip has the camera
  if (b && b.realm !== realm) return;
  if (surface) exitSurface(true);
  if (!fromTour && api.stopTour) api.stopTour();
  focus = b;
  let dir, dist;
  if (b) {
    b.holder.getWorldPosition(tmpV);
    if (opts.dirFn) dir = opts.dirFn(b);
    else if (b.def.align && b.parent) {
      // a structure standing on a planet: look at it from the side and a little above, with the planet behind
      const c = b.parent.holder.getWorldPosition(new THREE.Vector3());
      const n = tmpV.clone().sub(c).normalize();
      const side = new THREE.Vector3().crossVectors(n, UP).normalize();
      dir = n.multiplyScalar(0.45).addScaledVector(side, 0.85).add(new THREE.Vector3(0, 0.28, 0)).normalize();
    }
    else if (b.def.kind === 'region') dir = new THREE.Vector3(0.1, 0.9, 0.45).normalize();
    else {
      dir = tmpV.lengthSq() < 1e-12 ? new THREE.Vector3(0.3, 0.25, 1) : tmpV.clone().normalize().negate();
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.95);
      dir.y += 0.3;
      dir.normalize();
    }
    dist = viewDist(b, kDir) * (camera.aspect < 0.8 ? 1.6 : 1);
    history.replaceState(null, '', '#' + b.id);
  } else {
    dir = HOME_DIR.clone();
    dist = realm === 'nibiru' ? 250 : lerpLog(330, 9500, kDir);
    history.replaceState(null, '', location.pathname + location.search);
  }
  // in the Nibiran system, moving between worlds is a quick fold jump instead of a slow flight
  if (realm === 'nibiru' && b && !fromTour && !opts.noJump && camera.position.distanceTo(tmpV) > 25) {
    startFold();
    dur = Math.min(dur, 1.6);
  }
  startFlight(dir, dist, dur);
  updateUI();
  api.onFocus && api.onFocus(b);
}

function updateCamera(dt) {
  const fp = focus ? focus.holder.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  controls.minDistance = focus ? focus.r * 1.25 : lerpLog(20, 400, kScale);
  controls.maxDistance = realm === 'nibiru' ? 9500 : lerpLog(1500, 42000, kScale);
  if (flight) {
    flight.t += dt / flight.dur;
    const k = ease(flight.t);
    controls.target.lerpVectors(flight.fromT, fp, k);
    const dist = Math.exp(Math.log(flight.fromDist) * (1 - k) + Math.log(flight.toDist) * k);
    const qk = new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), flight.q, k);
    const dir = flight.fromDir.clone().applyQuaternion(qk);
    camera.position.copy(controls.target).addScaledVector(dir, dist);
    if (flight.t >= 1) flight = null;
  } else if (focus) {
    const delta = fp.clone().sub(lastFp);
    controls.target.add(delta);
    camera.position.add(delta);
  }
  lastFp.copy(fp);
  // eased mouse-wheel zoom
  if (Math.abs(logZoom) > 1e-5) {
    const step = logZoom * (1 - Math.exp(-dt * 11));
    logZoom -= step;
    const off = camera.position.clone().sub(controls.target);
    const len = off.length();
    off.setLength(clamp(len * Math.exp(step), controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(off);
  }
}

// Slide the 3D view while the info panel is open so the focused world stays visible.
let panelOpen = false; // the info panel can be closed without leaving the world you are looking at
let viewShift = 0;
let shiftIsY = false;
function updateViewShift(dt) {
  const phone = innerWidth <= 760;
  const want = focus && !surface && panelOpen ? (phone ? innerHeight * 0.2 : 195) : 0;
  if (viewShift === want && shiftIsY === phone) return;
  viewShift += (want - viewShift) * (1 - Math.exp(-dt * 5));
  if (Math.abs(want - viewShift) < 0.3) viewShift = want;
  shiftIsY = phone;
  if (viewShift === 0) camera.clearViewOffset();
  else camera.setViewOffset(innerWidth, innerHeight, phone ? 0 : viewShift, phone ? viewShift : 0, innerWidth, innerHeight);
}

// ---------- surface view ("land" on a world) ----------
const skyTint = $('#skyTint');
const hud = $('#surfaceHud');
let fovTarget = 50;
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

function surfacePose(s, outPos, outQuat) {
  const b = s.b;
  b.mesh.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(Math.cos(s.lat) * Math.cos(s.lon), Math.sin(s.lat), -Math.cos(s.lat) * Math.sin(s.lon));
  const pos = b.mesh.localToWorld(p.multiplyScalar(b.def.radius * 1.004));
  const center = b.holder.getWorldPosition(new THREE.Vector3());
  const up = pos.clone().sub(center).normalize();
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(b.tilt.getWorldQuaternion(_q));
  let east = new THREE.Vector3().crossVectors(axis, up);
  if (east.lengthSq() < 1e-8) east.set(1, 0, 0);
  east.normalize();
  const north = new THREE.Vector3().crossVectors(up, east);
  const dirH = north.clone().multiplyScalar(Math.cos(s.yaw)).addScaledVector(east, Math.sin(s.yaw));
  const dir = dirH.multiplyScalar(Math.cos(s.pitch)).addScaledVector(up, Math.sin(s.pitch));
  outQuat.setFromRotationMatrix(_m.lookAt(new THREE.Vector3(), dir, up));
  outPos.copy(pos);
  return { up, east, north, dir, center };
}

function canLand(b) {
  return !!b && !b.special && b.def.kind !== 'star' && !!b.mesh;
}

function enterSurface(b) {
  if (!canLand(b)) return;
  api.stopTour && api.stopTour();
  const center = b.holder.getWorldPosition(new THREE.Vector3());
  const dirW = camera.position.clone().sub(center).normalize();
  const l = dirW.applyQuaternion(b.mesh.getWorldQuaternion(new THREE.Quaternion()).invert());
  surface = {
    b, lat: Math.asin(clamp(l.y, -1, 1)) * 0.85, lon: Math.atan2(-l.z, l.x), yaw: 0, pitch: 0.12,
    landing: { t: 0, dur: 2.6, fromPos: camera.position.clone(), fromQuat: camera.quaternion.clone() },
    prevIdx: speedIdx, prevFocusKind: focus,
  };
  // face the Sun to begin with
  const p0 = new THREE.Vector3();
  const pose = surfacePose(surface, p0, new THREE.Quaternion());
  const sunDir = p0.clone().negate().normalize();
  surface.yaw = Math.atan2(sunDir.dot(pose.east), sunDir.dot(pose.north));
  flight = null;
  controls.enabled = false;
  fovTarget = 72;
  // the sky is only honest at true scale (the Sun is half a degree wide), so switch to it while standing here
  surface.prevScale = kDir;
  if (kDir !== 1) { kDir = 1; syncScaleToggle(true); }
  // slow the clock so a day lasts about 8 seconds
  const want = Math.max(0.1, b.def.rotDays / 8);
  let idx = 0;
  SPEEDS.forEach((v, i) => { if (v <= want) idx = i; });
  speedIdx = idx;
  paused = false;
  updateTimeUI();
  $('#panel').classList.add('hidden');
  hud.classList.remove('hidden');
  $('#hudName').textContent = b.def.name;
}

function exitSurface(quick = false) {
  if (!surface) return;
  const s = surface;
  const pose = surfacePose(s, new THREE.Vector3(), new THREE.Quaternion());
  surface = null;
  if (s.prevScale === 0) { kDir = 0; syncScaleToggle(false); }
  controls.enabled = true;
  fovTarget = 50;
  camera.up.set(0, 1, 0);
  hud.classList.add('hidden');
  skyTint.style.opacity = 0;
  starMats.forEach(({ m, base }) => { m.opacity = base; });
  speedIdx = s.prevIdx;
  updateTimeUI();
  if (quick) {
    camera.fov = 50;
    camera.updateProjectionMatrix();
    return;
  }
  focus = s.b;
  // look where we were looking, then glide out and recentre on the world
  controls.target.copy(camera.position).addScaledVector(pose.dir, s.b.r * 0.6);
  const dir = camera.position.clone().sub(pose.center).normalize();
  dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.6);
  startFlight(dir.normalize(), viewDist(s.b, kDir) * (camera.aspect < 0.8 ? 1.6 : 1), 2.8);
  updateUI();
}

const _pos = new THREE.Vector3(), _quat = new THREE.Quaternion();
function updateSurface(dt) {
  const s = surface;
  const pose = surfacePose(s, _pos, _quat);
  camera.up.copy(pose.up);
  camera.near = clamp(s.b.r * 0.0008, 1e-9, 0.02);
  if (s.landing) {
    s.landing.t += dt / s.landing.dur;
    const k = ease(s.landing.t);
    camera.position.lerpVectors(s.landing.fromPos, _pos, k);
    camera.quaternion.slerpQuaternions(s.landing.fromQuat, _quat, k);
    if (s.landing.t >= 1) s.landing = null;
  } else {
    camera.position.copy(_pos);
    camera.quaternion.copy(_quat);
  }
  camera.fov += (fovTarget - camera.fov) * (1 - Math.exp(-dt * 7));
  camera.updateProjectionMatrix();

  // sky colour and star visibility follow the Sun's height above the horizon
  const toSun = new THREE.Vector3().sub(_pos).normalize();
  const sinE = toSun.dot(pose.up);
  const elev = Math.asin(clamp(sinE, -1, 1));
  const sky = s.b.def.sky;
  const k = s.landing ? ease(s.landing.t) : 1;
  if (sky) {
    const day = smooth(clamp((sinE + 0.12) / 0.3, 0, 1));
    const tw = Math.exp(-Math.pow(elev / 0.16, 2)) * (1 - 0.3 * day);
    const a = sky.alpha * day * k;
    const horizon = sky.day.map((v, i) => Math.round(v + (sky.dusk[i] - v) * clamp(tw * 1.3, 0, 1)));
    const top = sky.day.map((v, i) => Math.round(v * (0.55 + 0.45 * (1 - tw * 0.6)) + 0));
    const hy = innerHeight / 2 + (Math.tan(s.pitch) / Math.tan(camera.fov * DEG / 2)) * (innerHeight / 2);
    skyTint.style.background = `linear-gradient(to bottom, rgb(${top.join(',')}) 0%, rgb(${horizon.join(',')}) ${Math.max(hy, 40)}px)`;
    const mask = `linear-gradient(to bottom, #000 ${hy - 2}px, transparent ${hy + 26}px)`;
    skyTint.style.webkitMaskImage = mask;
    skyTint.style.maskImage = mask;
    skyTint.style.opacity = a;
    const starFade = 1 - clamp(day * sky.alpha * 1.1 + tw * 0.45, 0, 1) * k;
    starMats.forEach(({ m, base }) => { m.opacity = base * starFade; });
  }
  if ((frameN & 7) === 0) {
    const lat = (s.lat / DEG), lon = ((s.lon / DEG + 540) % 360) - 180;
    const az = ((s.yaw / DEG) % 360 + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    $('#hudInfo').textContent = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}  ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}  ·  facing ${dirs[Math.round(az / 45) % 8]}  ·  Sun ${(elev / DEG).toFixed(0)}° ${elev >= 0 ? 'above' : 'below'} the horizon`;
  }
}

// ---------- UI ----------
const panel = $('#panel');
const dock = $('#dock');

function buildDock() {
  dock.innerHTML = '';
  const add = (html, cls, fn) => {
    const el = document.createElement('button');
    el.className = cls;
    el.innerHTML = html;
    el.onclick = fn;
    dock.appendChild(el);
    return el;
  };
  const sep = () => { const s = document.createElement('span'); s.className = 'sep'; dock.appendChild(s); };
  const home = add('<i style="--c:#ffffff"></i>Overview', 'chip', () => focusOn(null));
  home.dataset.id = 'home';
  home.title = 'Back to overview (Esc)';
  sep();
  for (const id of realm === 'nibiru' ? NUB_DOCK : DOCK_IDS) {
    if (id === '|') { sep(); continue; }
    const b = byId[id];
    if (!b) continue;
    const el = add(`<i style="--c:${b.def.color}"></i>${b.def.name}`, 'chip', () => focusOn(b));
    el.dataset.id = id;
    el.style.setProperty('--c', b.def.color);
  }
}

function liveHtml(b) {
  const d = b.def;
  if (b.id === 'earth') return earthClock(T);
  if (b.id === 'moon') {
    const p = moonPhase(T), g = moonGeo(T);
    return `<div class="livebox"><span>Moon phase now</span><b>${p.name}</b><small>${(p.lit * 100).toFixed(0)}% lit · day ${p.age.toFixed(1)} of 29.5 · ${Math.round(g.dist).toLocaleString('en-US')} km from Earth</small></div>`;
  }
  if (d.model === 'voyager') {
    const au = voyagerAU(d, T);
    if (au == null) return '<div class="livebox"><span>Status</span><b>Not launched yet</b><small>Move the date forward to watch the launch.</small></div>';
    return `<div class="livebox"><span>Distance from the Sun now</span><b>${au.toFixed(1)} AU</b><small>${(au * 0.1496).toFixed(1)} billion km · a radio signal takes ${((au * 8.317) / 60).toFixed(1)} hours</small></div>`;
  }
  if (d.kind === 'comet') {
    const r = cometPos(d, T, tmpV);
    const near = r < 3;
    return `<div class="livebox"><span>Distance from the Sun now</span><b>${r.toFixed(2)} AU</b><small>${(r * 149.6).toFixed(0)} million km · ${near ? 'close enough to grow a bright tail' : 'far out, so the tail is faint'}</small></div>`;
  }
  return '';
}
function updateLive() {
  const el = $('#live');
  if (!el || !focus) return;
  const html = liveHtml(focus);
  if (el._last !== html) { el.innerHTML = html; el._last = html; }
}

const ICON = {
  speaker: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  compare: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
  land: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11M7 10l5 5 5-5M4 20h16"/></svg>',
  eclipse: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M16 5.5a8 8 0 0 0 0 13"/></svg>',
};

function updateUI() {
  dock.querySelectorAll('.chip').forEach((c) => {
    const id = c.dataset.id;
    const on = focus ? id === focus.id || (focus.def.kind === 'moon' && id === focus.parent.id) : id === 'home';
    c.classList.toggle('active', on);
  });
  all.forEach((b) => b.label && b.label.classList.toggle('active', b === focus));
  const act = dock.querySelector('.chip.active');
  if (act) act.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  if (!focus || surface) {
    panelOpen = false;
    panel.classList.add('hidden');
    return;
  }
  const d = focus.def;
  const sat = (d.kind === 'moon' || ((d.kind === 'craft' || d.kind === 'station' || d.kind === 'gate') && focus.parent)) && focus.parent;
  const mixed = focus.children.some((c) => c.def.kind !== 'moon');
  const kids = focus.children.length
    ? `<h3>${mixed ? 'Moons &amp; more' : focus.children.length === 1 ? 'Moon' : 'Moons'} shown here</h3><div class="moons">${focus.children
        .map((c) => `<button data-id="${c.id}" style="--c:${c.def.color}"><i></i>${c.def.name}</button>`)
        .join('')}</div>`
    : '';
  const parentBtn = sat
    ? `<h3>${d.kind === 'moon' ? 'Orbits' : 'Near'}</h3><div class="moons"><button class="parent-btn" data-id="${focus.parent.id}" style="--c:${focus.parent.def.color}"><i></i>${focus.parent.def.name}</button></div>`
    : '';
  const canCompare = !!FACTS[focus.id];
  const eclipseBtn = focus.id === 'earth' || focus.id === 'moon'
    ? `<button data-act="eclipses" aria-label="Eclipses" title="Find eclipses">${ICON.eclipse}</button>` : '';
  panel.style.setProperty('--accent', d.color);
  panel.innerHTML = `
    <div class="p-top">
      <div class="kind">${d.fictional ? 'Imaginary · ' : ''}${d.kindLabel || KIND_LABEL[d.kind]}${sat ? ' · ' + focus.parent.def.name : ''}</div>
      <div class="p-nav">
        ${canLand(focus) ? `<button data-act="land" aria-label="Stand on the surface" title="Stand on the surface">${ICON.land}</button>` : ''}
        ${eclipseBtn}
        <button data-act="listen" aria-label="Read aloud" title="Read aloud">${ICON.speaker}</button>
        ${canCompare ? `<button data-act="compare" aria-label="Compare" title="Compare with another world">${ICON.compare}</button>` : ''}
        ${sat ? '' : '<button data-nav="-1" aria-label="Previous" title="Previous (←)">‹</button><button data-nav="1" aria-label="Next" title="Next (→)">›</button>'}
        <button data-nav="0" aria-label="Close" title="Close (Esc)">×</button>
      </div>
    </div>
    <h2>${d.name}</h2>
    <p class="tag">${d.tagline}</p>
    ${focus.id === 'earth' ? '<button class="enter-btn origins-btn" data-act="origins">Origins: how it all began →</button>' : ''}
    ${d.kind === 'gate' ? '<button class="enter-btn" data-act="gates">Open the gate network map</button>' : ''}
    ${d.kind === 'portal' ? `<button class="enter-btn" data-act="enter">${d.destination === 'nibiru' ? 'Enter the wormhole to Nibiru' : 'Go back through the gate'} →</button><div class="enter-note">or click the ${d.destination === 'nibiru' ? 'wormhole' : 'gate'} itself</div>` : ''}
    <div class="stats">${d.stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <div id="live" class="live"></div>
    <h3>About</h3>
    <p class="about">${d.about}</p>
    <div class="fact"><span>Did you know?</span>${d.fact}</div>
    ${kids}${parentBtn}`;
  panel.scrollTop = 0;
  panelOpen = true;
  panel.classList.remove('hidden');
  updateLive();
}

panel.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.id) return focusOn(byId[btn.dataset.id]);
  if (btn.dataset.act === 'listen') return focus && api.listen && api.listen(focus);
  if (btn.dataset.act === 'compare') return api.openCompare && api.openCompare(focus.id);
  if (btn.dataset.act === 'eclipses') return api.openEclipses && api.openEclipses();
  if (btn.dataset.act === 'land') return enterSurface(focus);
  if (btn.dataset.act === 'enter') return enterPortal(focus);
  if (btn.dataset.act === 'gates') return api.openGates && api.openGates();
  if (btn.dataset.act === 'origins') return api.openOrigins && api.openOrigins();
  if (btn.dataset.nav !== undefined) {
    const n = Number(btn.dataset.nav);
    if (n === 0) return closePanel(); // × only closes the panel; use Overview to zoom back out
    stepFocus(n);
  }
});
$('#hudExit').onclick = () => exitSurface();

function closePanel() {
  panelOpen = false;
  panel.classList.add('hidden');
}

function stepFocus(n) {
  const ids = (realm === 'nibiru' ? NUB_DOCK : DOCK_IDS).filter((x) => x !== '|' && byId[x]);
  const cur = focus ? (focus.def.kind === 'moon' ? focus.parent.id : focus.id) : null;
  const i = cur ? ids.indexOf(cur) : -1;
  focusOn(byId[ids[(i + n + ids.length) % ids.length]]);
}

// time controls
const playBtn = $('#btnPlay');
const ICON_PAUSE = '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>';
function speedText(v) {
  if (v >= 365) return `${+(v / 365).toFixed(1)} yr${v / 365 > 1 ? 's' : ''} / sec`;
  return `${v} day${v === 1 ? '' : 's'} / sec`;
}
function updateTimeUI() {
  playBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
  playBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
  $('#speedLabel').textContent = timeTween ? 'Time travel…' : paused ? 'Paused' : speedText(SPEEDS[speedIdx]);
}
function setSpeed(d) {
  speedIdx = Math.max(0, Math.min(SPEEDS.length - 1, speedIdx + d));
  paused = false;
  updateTimeUI();
}
$('#btnSlower').onclick = () => setSpeed(-1);
$('#btnFaster').onclick = () => setSpeed(1);
playBtn.onclick = () => { paused = !paused; updateTimeUI(); };
$('#btnNow').onclick = () => tweenTime((Date.now() - J2000) / 864e5, 1.6);

// Smoothly travel to another date (the clock glides, it does not jump)
function tweenTime(target, dur = 2, onDone) {
  const span = Math.abs(target - T);
  const d = clamp(dur * (0.6 + 0.4 * Math.min(1, Math.log10(1 + span) / 3)), 0.6, 4);
  timeTween = { from: T, to: target, t: 0, dur: d, onDone };
  updateTimeUI();
}

// toggles: any element with data-toggle="name" is kept in sync
const toggles = {};
function registerToggle(name, initial, fn) {
  toggles[name] = { v: initial, fn };
  document.querySelectorAll(`[data-toggle="${name}"]`).forEach((el) => {
    el.classList.toggle('on', initial);
    el.addEventListener('click', (e) => { e.stopPropagation(); setToggle(name, !toggles[name].v); });
  });
}
function setToggle(name, v) {
  const t = toggles[name];
  if (!t) return;
  t.v = v;
  document.querySelectorAll(`[data-toggle="${name}"]`).forEach((el) => el.classList.toggle('on', v));
  t.fn && t.fn(v);
}
function syncScaleToggle(v) {
  toggles.scale.v = v;
  document.querySelectorAll('[data-toggle="scale"]').forEach((el) => el.classList.toggle('on', v));
}
api.registerToggle = registerToggle;
api.setToggle = setToggle;
api.focusOn = focusOn;
api.getFocus = () => focus;
api.getT = () => T;
api.getSpeed = () => ({ idx: speedIdx, paused });
api.tweenTime = tweenTime;
api.setT = (t) => { timeTween = null; T = t; updateTimeUI(); };
api.setPaused = (v) => { paused = v; updateTimeUI(); };
api.setSpeedIdx = (i) => { speedIdx = clamp(i, 0, SPEEDS.length - 1); paused = false; updateTimeUI(); };
api.screenshot = () => { wantShot = true; };
api.J2000 = J2000;
api.enterSurface = (b) => enterSurface(b || focus);
api.moonPos = () => ({ moon: byId.moon, earth: byId.earth });
api.viewDir = { solar: (b) => { b.holder.getWorldPosition(tmpV); return tmpV.clone().negate().normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.5).setY(0.22).normalize(); },
  lunar: (b) => { const e = byId.earth.holder.getWorldPosition(new THREE.Vector3()); const m = b.holder.getWorldPosition(new THREE.Vector3()); return e.sub(m).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.35).setY(0.15).normalize(); } };

// share link: #body?t=2027-03-14T10:00&s=5&scale=1
api.buildShareUrl = () => {
  const d = new Date(J2000 + T * 864e5);
  const q = new URLSearchParams({ t: d.toISOString().slice(0, 16), s: String(SPEEDS[speedIdx]) });
  if (toggles.scale.v) q.set('scale', '1');
  if (paused) q.set('p', '1');
  return `${location.origin}${location.pathname}#${focus ? focus.id : 'overview'}?${q}`;
};
function parseHash() {
  const raw = location.hash.slice(1);
  const [id, qs] = raw.split('?');
  const q = new URLSearchParams(qs || '');
  return { id, q };
}

addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  if (e.metaKey || e.ctrlKey || e.altKey || travel) return;
  if (e.key === 'Enter' && focus && focus.def.kind === 'portal') { enterPortal(focus); return; }
  if (e.code === 'Space') { e.preventDefault(); paused = !paused; updateTimeUI(); }
  else if (e.key === ']' || e.key === '+' || e.key === '=') setSpeed(1);
  else if (e.key === '[' || e.key === '-') setSpeed(-1);
  else if (e.key === 'Escape' || e.key === 'h') {
    if (surface) exitSurface();
    else if (e.key === 'Escape' && panelOpen) closePanel(); // Esc closes the panel first; press again for the overview
    else focusOn(null);
  }
  else if (e.key === 'ArrowRight') stepFocus(1);
  else if (e.key === 'ArrowLeft') stepFocus(-1);
  else if (e.key === 'o') setToggle('orbits', !toggles.orbits.v);
  else if (e.key === 'l') setToggle('labels', !toggles.labels.v);
  else if (e.key === 'b') setToggle('belts', !toggles.belts.v);
  else if (e.key === 's') setToggle('scale', !toggles.scale.v);
  else if (e.key === 'c') setToggle('cons', !toggles.cons.v);
});

// ---------- input: picking, surface look, wheel & pinch zoom ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null;
const pointers = new Map();
let pinchD = 0;
function moonShown(b) {
  return !!focus && (focus === b || focus === b.parent || (focus.parent && focus.parent === b.parent));
}
function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const list = ray.intersectObjects(hits, false);
  for (const h of list) {
    const b = h.object.userData.b;
    if (b.realm !== realm || !b.holder.visible) continue;
    if (!b.parent || moonShown(b)) return b;
  }
  return null;
}
addEventListener('wheel', (e) => {
  if (e.target !== canvas) return;
  e.preventDefault();
  e.stopPropagation();
  const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 100 : e.deltaY;
  if (surface) fovTarget = clamp(fovTarget * Math.exp(dy * 0.0012), 18, 95);
  else {
    flight = null;
    logZoom += clamp(dy, -240, 240) * 0.0012;
  }
}, { capture: true, passive: false });

canvas.addEventListener('pointerdown', (e) => {
  if (travel) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); down = null; }
  else down = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (surface) canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', (e) => {
  pointers.delete(e.pointerId);
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 600;
  down = null;
  if (!surface && moved < 6 && quick) {
    const b = pick(e);
    if (b && b.def.kind === 'portal' && b === focus) enterPortal(b); // click the wormhole or gate you are already at to go through
    else if (b && b !== focus) focusOn(b);
    else if (b && !panelOpen) updateUI(); // click the world you are already at to bring its panel back
  }
});
canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); });
let hoverT = 0;
canvas.addEventListener('pointermove', (e) => {
  const prev = pointers.get(e.pointerId);
  if (prev) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchD > 0) {
      if (surface) fovTarget = clamp(fovTarget * (pinchD / d), 18, 95);
      else { flight = null; logZoom += Math.log(pinchD / d); }
    }
    pinchD = d;
    return;
  }
  if (surface && prev && e.buttons) {
    surface.yaw -= (e.clientX - prev.x) * 0.0042 * (camera.fov / 70);
    surface.pitch = clamp(surface.pitch + (e.clientY - prev.y) * 0.0042 * (camera.fov / 70), -0.35, 1.5);
    return;
  }
  const now = performance.now();
  if (now - hoverT < 60 || e.buttons || surface) return;
  hoverT = now;
  canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
});

// ---------- per-frame updates ----------
const proj = new THREE.Vector3();
const tanHalf = () => Math.tan((camera.fov * DEG) / 2);
function updateLabels() {
  const w = innerWidth, h = innerHeight, th = tanHalf();
  for (const b of all) {
    if (b.realm !== realm) {
      if (b.label) b.label.classList.remove('on');
      if (b.marker) b.marker.visible = false;
      continue;
    }
    if (b.def.kind === 'region') continue;
    const shown = !b.parent || moonShown(b);
    if (!b.holder.visible || surface) {
      if (b.label) b.label.classList.remove('on');
      if (b.marker) b.marker.visible = false;
      continue;
    }
    b.holder.getWorldPosition(wp);
    const dist = Math.max(camera.position.distanceTo(wp), 1e-12);
    const rpx = (b.r / (dist * th)) * (h / 2);
    // keep the click target at least ~15px wide so tiny or distant bodies stay clickable
    if (b.hit) b.hit.scale.setScalar(Math.max(b.r * (b.def.kind === 'portal' ? 1.75 : 1.15), (dist * th * 15) / (h / 2))); // a portal's click target covers its whole glowing disc
    if (b.marker) {
      b.marker.visible = shown && b !== focus;
      b.marker.material.opacity = clamp(1 - rpx / 6, 0, 1) * 0.95;
    }
    let vis = showLabels && shown && b !== focus;
    if (vis) {
      proj.copy(wp).project(camera);
      if (proj.z > 1 || Math.abs(proj.x) > 1.15 || Math.abs(proj.y) > 1.15 || rpx > h * 0.55) vis = false;
      else {
        const x = (proj.x * 0.5 + 0.5) * w;
        const y = (-proj.y * 0.5 + 0.5) * h + Math.min(rpx, 90) + 9;
        b.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
      }
    }
    b.label.classList.toggle('on', vis);
  }
  // constellation labels
  if (cons) {
    const on = showCons && !surface;
    for (const it of cons.items) {
      let vis = false;
      if (on) {
        wp.copy(it.pos).add(camera.position);
        proj.copy(wp).project(camera);
        if (proj.z < 1 && Math.abs(proj.x) < 1.05 && Math.abs(proj.y) < 1.05) {
          vis = true;
          it.el.style.transform = `translate(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%, -50%)`;
        }
      }
      it.el.classList.toggle('on', vis);
    }
  }
}

function updateTrail(b) {
  const d = b.def, n = b.trailN, v = tmpV;
  const t0 = d.t0;
  for (let i = 0; i < n; i++) {
    const t = t0 + ((T - t0) * i) / (n - 1);
    const au = voyagerAU(d, t) ?? 1;
    voyagerDir(d, t, v).multiplyScalar(mapR(au));
    b.trailPos[i * 3] = v.x;
    b.trailPos[i * 3 + 1] = v.y;
    b.trailPos[i * 3 + 2] = v.z;
  }
  b.trail.geometry.attributes.position.needsUpdate = true;
}

const sunDirTmp = new THREE.Vector3();
function updateSpecial(b, dt) {
  const d = b.def;
  if (b.model && b.model.userData.anim) animateShip(b.model, t0, dt);
  if (d.kind === 'craft') {
    if (d.model === 'voyager') {
      const au = voyagerAU(d, T);
      const on = au != null;
      b.holder.visible = on;
      b.trail.visible = on && showOrbits && !surface;
      if (on) {
        voyagerDir(d, T, b.holder.position).multiplyScalar(mapR(au));
        updateTrail(b);
        b.tilt.rotation.y += 0.5 * dt;
      }
    } else if (d.id === 'iss') {
      b.holder.visible = T >= d.since;
      if (!paused) b.phase += SPIN_MAX * 0.7 * Math.tanh(((2 * Math.PI * rate) / d.period) / (SPIN_MAX * 0.7)) * dt;
      b.holder.position.set(Math.cos(b.phase) * b.a, 0, -Math.sin(b.phase) * b.a);
      b.tilt.rotation.y = b.phase + Math.PI / 2;
    } else if (d.id === 'ark') {
      // the Ark drifts slowly around the star, nose forward
      b.phase += 0.012 * dt;
      const R = 58;
      b.holder.position.set(Math.cos(b.phase) * R, 2.5 * Math.sin(b.phase * 3), -Math.sin(b.phase) * R);
      _P2.set(b.holder.position.x - Math.sin(b.phase), b.holder.position.y, b.holder.position.z - Math.cos(b.phase));
      b.tilt.lookAt(_P2);
    } else if (d.id === 'jwst') {
      b.holder.visible = T >= d.since;
      sunDirTmp.copy(b.parent.holder.position).normalize();
      b.holder.position.copy(sunDirTmp).multiplyScalar(lerpLog(d.l2.vis, d.l2.tru, kScale));
      b.tilt.rotation.y += 0.25 * dt;
    }
  } else if (d.kind === 'comet') {
    const r = cometPos(d, T, b.holder.position);
    sunDirTmp.copy(b.holder.position).normalize();
    b.tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), sunDirTmp);
    const act = clamp(1.7 / Math.pow(r, 1.1), 0, 1.6); // tail strength grows near the Sun
    const len = Math.min(act, 1.3) * 11 * (mapR(1) / 27);
    b.tail.scale.setScalar(Math.max(len, 1e-6));
    b.tail.visible = act > 0.06;
    // many additive particles piled into a few pixels blow out to white, so fade the tail by how big it looks on screen
    b.holder.getWorldPosition(wp);
    const cdist = Math.max(camera.position.distanceTo(wp), 1e-9);
    const lenPx = (len / (cdist * tanHalf())) * (innerHeight / 2);
    const fit = clamp(lenPx / 220, 0.08, 1);
    b.dust.material.opacity = clamp(act, 0, 0.85) * fit;
    b.ion.material.opacity = clamp(act * 1.1, 0, 0.9) * fit;
    b.coma.material.opacity = clamp(act * 0.4, 0.1, 0.5) * (0.35 + 0.65 * fit);
    b.coma.scale.setScalar(0.028 + 0.03 * Math.min(act, 1.3));
    b.tilt.rotation.y += 0.4 * dt;
    if (b.line) b.line.visible = showOrbits && !surface;
  } else if (d.kind === 'region' && d.follow) {
    byId[d.follow].holder.getWorldPosition(b.holder.position); // the civilization card travels with its planet
  } else if (d.kind === 'gate') {
    // a ring gate circles its planet and always faces the star
    b.phase += 0.08 * dt;
    b.holder.position.set(Math.cos(b.phase) * d.orbitR, 0, -Math.sin(b.phase) * d.orbitR);
    b.tilt.lookAt(0, 0, 0);
  } else if (d.kind === 'station' && d.model === 'nibyard') {
    // the shipyard slowly orbits Nibiru, a little above the equator
    b.phase += 0.05 * dt;
    b.holder.position.set(Math.cos(b.phase) * 5.5, 0.5 * Math.sin(b.phase * 2), -Math.sin(b.phase) * 5.5);
    b.tilt.rotation.y = b.phase;
  } else if (d.kind === 'station' && d.model === 'nibhub') {
    // the ring hub circles the planet above the equator
    b.phase += 0.16 * dt;
    const R = 2.9;
    b.holder.position.set(Math.cos(b.phase) * R, 0, -Math.sin(b.phase) * R);
    b.tilt.rotation.y = b.phase + Math.PI / 2;
  } else if (d.kind === 'portal') {
    b.holder.position.set(...d.pos).multiplyScalar(lerpLog(1, 30, kScale));
    b.portalMesh.quaternion.copy(camera.quaternion); // always face the viewer
    b.portalU.uTime.value = t0;
  }
}

function updateBodies(dt) {
  for (const b of all) {
    const d = b.def;
    if (b.realm !== realm) continue; // only the place we are in is animated
    if (b.special) { if (d.kind !== 'region' || d.follow) updateSpecial(b, dt); continue; }
    if (d.id === 'earth') {
      // real position of Earth from the Sun's apparent motion
      const sg = sunGeo(T);
      dirVec(sg.lon + 180, 0, b.holder.position).multiplyScalar(b.a * sg.R);
    } else if (d.id === 'moon') {
      const g = moonGeo(T);
      dirVec(g.lon, g.lat, b.holder.position).multiplyScalar((b.a * g.dist) / 384400);
      b.line.rotation.y = moonNode(T) * DEG;
    } else if (d.a) {
      const E = solveKepler(meanAnomaly(d, T), d.e || 0);
      posOnOrbit(d, E, b.holder.position, b.a);
    }
    if (d.kind === 'moon') {
      // tidally locked: the near side faces the parent
      const p = b.holder.position;
      b.mesh.rotation.y = Math.atan2(p.z, -p.x);
      if (b.clouds) b.clouds.rotation.y = b.mesh.rotation.y;
    } else {
      const real = (2 * Math.PI * rate) / d.rotDays;
      b.spin += SPIN_MAX * Math.tanh(real / SPIN_MAX) * dt; // smooth saturation: never flickers at high time speeds
      if (d.id === 'earth') {
        // at slow time rates, lock Earth's rotation to the real date so day and night match the calendar
        const want = Math.abs(rate) <= 0.45 ? 1 : 0;
        b.earthW += (want - b.earthW) * (1 - Math.exp(-dt * 3));
        const era = earthRotation(T);
        b.mesh.rotation.y = b.spin + wrapPi(era - b.spin) * smooth(b.earthW);
        b.cloudDrift = (b.cloudDrift || 0) + 0.012 * dt;
        if (b.clouds) b.clouds.rotation.y = b.mesh.rotation.y + b.cloudDrift;
      } else {
        b.mesh.rotation.y = b.spin;
        if (b.clouds) b.clouds.rotation.y = b.spin * 1.04;
      }
    }
    if (b.line) {
      const isMoon = d.kind === 'moon';
      b.line.visible = showOrbits && !surface && (!isMoon || moonShown(b));
      const on = focus === b || (focus && focus.parent === b);
      b.line.material.opacity = on ? 0.7 : isMoon ? 0.4 : d.kind === 'dwarf' ? 0.13 : 0.22;
    }
  }
  const iss = byId.iss;
  if (iss) iss.line.visible = showOrbits && !surface && moonShown(iss) && iss.holder.visible;
  if (asteroidGroup) {
    asteroidGroup.rotation.y = -T * ((2 * Math.PI) / 1682);
    kuiper.rotation.y = -T * ((2 * Math.PI) / 110000);
  }
}

// uniforms for eclipse and ring shadows
function updateShadows() {
  const earth = byId.earth, moon = byId.moon;
  if (earth && moon) {
    earth.shadowU.uMoonPos.value.copy(moon.holder.getWorldPosition(wp));
    earth.shadowU.uMoonR.value = moon.r;
    moon.shadowU.uEarthPos.value.copy(earth.holder.getWorldPosition(wp));
    moon.shadowU.uEarthR.value = earth.r;
  }
  const sat = byId.saturn;
  if (sat && sat.ring) {
    sat.ring.getWorldPosition(sat.shadowU.uRingC.value);
    sat.ring.getWorldQuaternion(_q);
    sat.shadowU.uRingN.value.set(0, 0, 1).applyQuaternion(_q);
    sat.shadowU.uRingIn.value = sat.r * sat.def.rings.inner;
    sat.shadowU.uRingOut.value = sat.r * sat.def.rings.outer;
    sat.ringU.uPlanetC.value.copy(sat.shadowU.uRingC.value);
    sat.ringU.uPlanetR.value = sat.r;
  }
}

function updateDate() {
  const d = new Date(J2000 + T * 864e5);
  $('#dateLabel').textContent = isNaN(d) ? '—' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  api.onDate && api.onDate(T);
}

let last = performance.now();
let t0 = 0;
let frameN = 0;
let perfAcc = 0, perfN = 0, perfCool = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // a window or pane resize can be missed (or arrive late); never let the 3D view stay at the wrong size
  renderer.getSize(sizeTmp);
  if (innerWidth !== sizeW || innerHeight !== sizeH || sizeTmp.x !== innerWidth || sizeTmp.y !== innerHeight) resize();
  if (api.hold) { last = now; return; } // Origins is playing: leave the whole GPU to it
  const raw = Math.min((now - last) / 1000, 0.1);
  last = now;
  dtS += (raw - dtS) * 0.22; // low-pass the frame time so tiny hitches do not show as motion jitter
  const dt = dtS;
  t0 += dt;
  controls.dampingFactor = 1 - Math.exp(-dt * 4.4);

  if (kRaw !== kDir) {
    kRaw = kDir > kRaw ? Math.min(kDir, kRaw + dt / 3.4) : Math.max(kDir, kRaw - dt / 3.4);
    kScale = smoother(kRaw);
    applyScale();
  }
  // the time rate eases toward its target, so pausing or changing speed never jerks
  const target = paused ? 0 : SPEEDS[speedIdx];
  rate += (target - rate) * (1 - Math.exp(-dt * 6));
  if (Math.abs(target - rate) < 1e-4) rate = target;
  if (timeTween) {
    timeTween.t += dt / timeTween.dur;
    T = timeTween.from + (timeTween.to - timeTween.from) * ease(timeTween.t);
    if (timeTween.t >= 1) {
      T = timeTween.to;
      const done = timeTween.onDone;
      timeTween = null;
      updateTimeUI();
      done && done();
    }
  } else T += rate * dt;

  updateBodies(dt);
  if (realm === 'nibiru') updateFleet(dt);
  if (!travel) updateFold(dt);
  if (travel) updateTravel(dt);
  else if (surface) updateSurface(dt);
  else {
    updateCamera(dt);
    updateViewShift(dt);
    controls.update();
    if (Math.abs(camera.fov - fovTarget) > 0.01) {
      camera.fov += (fovTarget - camera.fov) * (1 - Math.exp(-dt * 7));
      camera.updateProjectionMatrix();
    }
    // adapt the near plane to how close we are to the target (needed for true-scale zooms)
    const nd = clamp(camera.position.distanceTo(controls.target) * 0.008, 1e-8, 0.5);
    if (Math.abs(nd - camera.near) / camera.near > 0.05) { camera.near = nd; camera.updateProjectionMatrix(); }
  }
  backdrop.position.copy(camera.position);
  nibBackdrop.position.copy(camera.position);
  backdrop.visible = realm === 'sol';
  nibBackdrop.visible = realm === 'nibiru';
  cons.group.visible = showCons && realm === 'sol';
  updateShadows();
  updateLabels();
  updateProminences(dt);
  const sunS = byId.sun.r / 8;
  const pulse = 1 + 0.025 * Math.sin(t0 * 1.3);
  glowSprites.forEach((g) => g.s.scale.setScalar(g.size * pulse * sunS));
  const nibS = byId['nibiru-star'].r / 9;
  nibGlow.forEach((g) => g.s.scale.setScalar(g.size * pulse * nibS));
  if (++frameN % 6 === 0) updateDate();
  if (!api.hold) composer.render();

  // adaptive resolution: trade pixels for a steady frame rate on slower GPUs
  perfAcc += raw; perfN++;
  const slow = perfAcc / perfN > 0.09; // very slow: react after a handful of frames instead of waiting for 90
  if (perfN >= (slow ? 6 : 90)) {
    const avg = perfAcc / perfN;
    perfAcc = 0; perfN = 0;
    if (perfCool > 0 && !slow) perfCool--;
    else if (avg > 0.028 && pixelRatio > 0.4) { pixelRatio = Math.max(0.4, pixelRatio * (slow ? 0.7 : 0.85)); resize(); perfCool = slow ? 0 : 2; }
    else if (avg < 0.0145 && pixelRatio < maxPixelRatio) { pixelRatio = Math.min(maxPixelRatio, pixelRatio + 0.25); resize(); perfCool = 4; }
  }

  if (wantShot) {
    wantShot = false;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `solar-system-${focus ? focus.id : 'overview'}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
  }
}

// ---------- the imaginary Nibiru galaxy ----------
function buildNibiruRealm() {
  nibRoot.add(new THREE.PointLight(0xffb08a, 3.3, 0, 0));
  nibRoot.add(new THREE.AmbientLight(0x7a6ad0, 0.34));

  // the amber star's glow
  const star = byId['nibiru-star'];
  const g1 = makeGlowTexture([[0, 'rgba(255,224,190,1)'], [0.16, 'rgba(255,150,100,0.6)'], [0.45, 'rgba(255,90,60,0.14)'], [1, 'rgba(0,0,0,0)']]);
  const g2 = makeGlowTexture([[0, 'rgba(255,170,130,0.5)'], [0.3, 'rgba(255,100,70,0.12)'], [1, 'rgba(0,0,0,0)']]);
  for (const [tex, size, op] of [[g1, 38, 1], [g2, 120, 0.4]]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
    s.scale.setScalar(size);
    star.holder.add(s);
    nibGlow.push({ s, size });
  }

  // the spiral galaxy: ninety thousand stars in three arms around a golden core
  galaxy = new THREE.Group();
  nibRoot.add(galaxy);
  const R = 2400, TWIST = 4.2, N = 90000;
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const c = new THREE.Color();
  const armPoint = (arm, t, spread, out) => {
    const ang = arm * ((Math.PI * 2) / 3) + t * TWIST + gauss() * spread * (1 - 0.35 * t);
    const r = R * t;
    return out.set(Math.cos(ang) * r, gauss() * R * 0.014 * (1.2 - 0.6 * t), Math.sin(ang) * r);
  };
  const p = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    if (Math.random() < 0.2) {
      // the bright, round bulge
      const r = Math.pow(Math.random(), 1.6) * R * 0.17;
      const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1);
      p.set(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.55, r * Math.sin(ph) * Math.sin(th));
      c.setRGB(1, 0.78 + 0.15 * Math.random(), 0.5 + 0.2 * Math.random()).multiplyScalar(0.3 + 0.35 * Math.random());
    } else {
      const t = 0.06 + 0.94 * Math.pow(Math.random(), 0.75);
      armPoint(Math.floor(Math.random() * 3), t, 0.3, p);
      const k = clamp(t * 1.25, 0, 1);
      c.setRGB(0.3 + 0.45 * k, 0.88 - 0.46 * k, 1).multiplyScalar(0.35 + 0.65 * Math.pow(Math.random(), 1.6));
      if (Math.random() < 0.06) c.setRGB(1, 0.45, 0.8).multiplyScalar(0.9); // pink star-forming regions
    }
    pos.set([p.x, p.y, p.z], i * 3);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(gg, new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  stars.frustumCulled = false;
  galaxy.add(stars);
  // soft glowing gas clouds along the arms, and the core's golden haze
  const soft = makeGlowTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
  const addGlow = (position, size, color, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
    s.position.copy(position);
    s.scale.setScalar(size);
    galaxy.add(s);
  };
  addGlow(new THREE.Vector3(), 820, new THREE.Color(1, 0.74, 0.42), 0.42);
  const q = new THREE.Vector3();
  for (let i = 0; i < 70; i++) {
    armPoint(i % 3, 0.15 + 0.8 * Math.random(), 0.12, q);
    addGlow(q, 200 + Math.random() * 360, i % 2 ? new THREE.Color(0.25, 0.8, 0.95) : new THREE.Color(0.7, 0.4, 0.95), 0.05 + Math.random() * 0.06);
  }
  galaxy.rotation.set(0.95, 0, 0.25);
  // put the Nibiru system (the origin of this place) on an outer arm
  const local = new THREE.Vector3(Math.cos(0.55 * TWIST) * R * 0.55, 0, Math.sin(0.55 * TWIST) * R * 0.55);
  galaxy.position.copy(local.applyEuler(galaxy.rotation)).negate();

  // the galaxy's own sky seen from inside: violet and teal stars and a nebula band
  nibBackdrop = new THREE.Group();
  nibBackdrop.add(makeStars(6000, 1.3, 0.9, new THREE.Color(0.85, 0.9, 1.15)), makeStars(500, 2.4, 1, new THREE.Color(1, 0.85, 1.1)));
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(4200, 48, 32),
    new THREE.MeshBasicMaterial({ map: TEX.nubSky.map, side: THREE.BackSide, depthWrite: false, transparent: true, color: new THREE.Color(0.8, 0.85, 1) })
  );
  sky.rotation.set(0.7, 1.1, 0.2);
  sky.frustumCulled = false;
  starMats.push({ m: sky.material, base: 1 });
  nibBackdrop.add(sky);
  nibBackdrop.traverse((o) => { o.renderOrder = -9; });
  sky.renderOrder = -10;
  nibBackdrop.visible = false;
  scene.add(nibBackdrop);

  // the galaxy as a place you can fly out to look at
  byId['nibiru-galaxy'].holder.position.copy(galaxy.position);
}

// ---------- the Nibiran civilization: ring city, elevator and starship traffic ----------
const fleet = [];
const TRAIL_N = 22;
let fleetTrail, fleetGlow, ringLights, climbers;
const swarmSpin = [];
let civNodes = [];
const _A = new THREE.Vector3(), _B = new THREE.Vector3(), _D = new THREE.Vector3(), _S = new THREE.Vector3(), _E = new THREE.Vector3(), _P2 = new THREE.Vector3(), _side = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const nodePos = (node, out) => node.holder.getWorldPosition(out);

function pickRoute(s) {
  s.from = s.to || civNodes[Math.floor(Math.random() * civNodes.length)];
  let to = s.from;
  while (to === s.from) to = civNodes[Math.floor(Math.random() * civNodes.length)];
  s.to = to;
  nodePos(s.from, _A);
  nodePos(s.to, _B);
  const dist = _A.distanceTo(_B);
  s.dur = s.hero ? clamp(dist / 9, 6, 22) : clamp(dist / s.speed, 1.8, 8);
  s.side = Math.random() < 0.5 ? -1 : 1;
  s.p = 0;
}

// where a ship is at progress p along its lane (a smooth arc between two moving worlds)
function shipAt(s, p, out) {
  nodePos(s.from, _A);
  nodePos(s.to, _B);
  _D.copy(_B).sub(_A);
  const dist = _D.length();
  _D.multiplyScalar(1 / Math.max(dist, 1e-6));
  _S.copy(_A).addScaledVector(_D, Math.max(s.from.r * 1.5, 0.6));
  _E.copy(_B).addScaledVector(_D, -Math.max(s.to.r * 1.5, 0.6));
  const k = smooth(clamp(p, 0, 1));
  _side.crossVectors(_D, UP);
  if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
  _side.normalize().multiplyScalar(s.side * 0.16 * _S.distanceTo(_E) * Math.sin(Math.PI * k));
  return out.copy(_S).lerp(_E, k).add(_side);
}

function makeShip(hero) {
  const s = { hero, speed: 24 + Math.random() * 40, p: Math.random(), dwell: 0, pos: new THREE.Vector3(), hist: new Float32Array(TRAIL_N * 3), acc: 0, init: false, color: new THREE.Color(), t: Math.random() * 6 };
  s.color.set([0x8ff0ff, 0xb79cff, 0xffd9a0, 0xff8fc8][Math.floor(Math.random() * 4)]);
  if (hero) s.color.set(0x9ad8ff);
  pickRoute(s);
  if (!hero) s.p = Math.random();
  return s;
}

function buildCivilization() {
  const nib = byId.nibiru;
  civNodes = ['embera', 'nibiru', 'ossa', 'titanos', 'cinder', 'lumen', 'vesper', 'gala', 'murk', 'returngate', 'aurora-ring', 'sky-elevator', 'shipyard', 'great-ziggurat', 'ark', 'gate-embera', 'gate-nibiru', 'gate-ossa', 'gate-titanos', 'gate-cinder'].map((id) => byId[id]).filter(Boolean);

  // the orbital ring around Nibiru, with a string of lights that slowly turns
  const ringMesh = new THREE.Mesh(
    new THREE.TorusGeometry(2.9, 0.035, 8, 220),
    new THREE.MeshStandardMaterial({ color: 0xbfe8ff, metalness: 0.7, roughness: 0.35, emissive: 0x1d6a8a, emissiveIntensity: 0.9 })
  );
  ringMesh.rotation.x = Math.PI / 2;
  nib.tilt.add(ringMesh);
  const n = 240, lp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) lp.set([Math.cos((i / n) * 6.2832) * 2.9, 0.05, -Math.sin((i / n) * 6.2832) * 2.9], i * 3);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  ringLights = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(0.7, 1.6, 1.8), size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  ringLights.frustumCulled = false;
  nib.tilt.add(ringLights);

  // the sky elevator: a glowing cable from the equator to the top station, with cars climbing it
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.9, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 0.75) }));
  cable.position.set(2.95, 0, 0);
  cable.rotation.z = Math.PI / 2;
  nib.mesh.add(cable);
  const cp = new Float32Array(8 * 3);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  climbers = new THREE.Points(cg, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.6, 1.8), size: 3, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  climbers.frustumCulled = false;
  nib.mesh.add(climbers);

  // traffic: the flagship Solace plus thirty-odd ships hopping between worlds
  const hero = makeShip(true);
  hero.body = byId.solace;
  fleet.push(hero);
  // a mixed fleet: shuttles, couriers, freighters and solar-sail clippers
  for (const [cls, L, flame, count] of [['shuttle', 0.3, 'cyan', 14], ['courier', 0.42, 'violet', 8], ['freighter', 0.75, 'gold', 6], ['clipper', 0.55, 'gold', 6]]) {
    for (let i = 0; i < count; i++) {
      const s = makeShip(false);
      s.color.copy(FLAME[flame]).multiplyScalar(0.55);
      s.mesh = new THREE.Group();
      buildShip(s.mesh, cls, L, flame);
      const eng = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: FLAME[flame], sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      eng.scale.setScalar(0.016);
      eng.position.z = -0.4 * L;
      s.mesh.add(eng);
      nibRoot.add(s.mesh);
      fleet.push(s);
    }
  }
  // soft glowing ribbons behind every ship: points between the line samples
  const gn = fleet.length * TRAIL_N * 2;
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(gn * 3), 3));
  gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gn * 3), 3));
  fleetGlow = new THREE.Points(gg, new THREE.PointsMaterial({ size: 3.4, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  fleetGlow.frustumCulled = false;
  nibRoot.add(fleetGlow);
  buildSwarm();
  const segs = fleet.length * (TRAIL_N - 1) * 2;
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 3), 3));
  tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segs * 3), 3));
  fleetTrail = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  fleetTrail.frustumCulled = false;
  nibRoot.add(fleetTrail);
}

// a swarm of mirror sails circling the star (a "Dyson swarm"), in three tilted bands
function buildSwarm() {
  const mirrorGeo = new THREE.PlaneGeometry(0.34, 0.34);
  const mirrorMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.9), side: THREE.DoubleSide });
  const dummy = new THREE.Object3D();
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  [[0.0, 0.0, 0.03], [0.95, 0.4, -0.022], [-0.8, -0.6, 0.017]].forEach(([tx, tz, speed]) => {
    const tilt = new THREE.Group();
    tilt.rotation.set(tx, 0, tz);
    nibRoot.add(tilt);
    const spin = new THREE.Group();
    tilt.add(spin);
    swarmSpin.push({ g: spin, speed });
    const nP = 760, nM = 190;
    const pp = new Float32Array(nP * 3);
    const inst = new THREE.InstancedMesh(mirrorGeo, mirrorMat, nM);
    for (let i = 0; i < nP; i++) {
      const a = Math.random() * 6.2832, r = 11.8 + Math.random() * 1.9;
      pp.set([Math.cos(a) * r, gauss() * 0.55, Math.sin(a) * r], i * 3);
      if (i < nM) {
        dummy.position.set(Math.cos(a) * r, gauss() * 0.4, Math.sin(a) * r);
        dummy.lookAt(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(2.2, 1.6, 0.8), size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    inst.frustumCulled = false;
    spin.add(pts, inst);
  });
}

function updateFleet(dt) {
  if (!fleetTrail) return;
  const run = !paused;
  for (const s of fleet) {
    s.t += dt;
    if (run) {
      if (s.dwell > 0) {
        s.dwell -= dt;
        // the flagship hovers in a slow circle at its destination
        nodePos(s.to, _B);
        const rr = Math.max(s.to.r * 2.4, 1.2);
        s.pos.set(_B.x + Math.cos(s.t * 0.5) * rr, _B.y + rr * 0.25, _B.z + Math.sin(s.t * 0.5) * rr);
        if (s.dwell <= 0) pickRoute(s);
      } else {
        s.p += dt / s.dur;
        if (s.p >= 1) {
          s.p = 1;
          if (s.hero) s.dwell = 4 + Math.random() * 3; // the flagship lingers, then picks its next world
          else pickRoute(s); // pickRoute starts the next leg from where this one ended
        }
        shipAt(s, s.p, s.pos);
      }
    }
    // orientation and mesh placement
    if (s.dwell <= 0) shipAt(s, Math.min(s.p + 0.02, 1.02), _P2);
    else _P2.set(s.pos.x + Math.sin(s.t * 0.5), s.pos.y, s.pos.z - Math.cos(s.t * 0.5));
    if (s.mesh) { s.mesh.position.copy(s.pos); s.mesh.lookAt(_P2); animateShip(s.mesh, t0 + s.t, dt); }
    if (s.body) { s.body.holder.position.copy(s.pos); s.body.tilt.lookAt(_P2); }
    // trail history
    if (!s.init) { for (let i = 0; i < TRAIL_N; i++) s.hist.set([s.pos.x, s.pos.y, s.pos.z], i * 3); s.init = true; }
    s.acc += dt;
    if (s.acc > 0.035) {
      s.acc = 0;
      s.hist.copyWithin(3, 0, (TRAIL_N - 1) * 3);
      s.hist.set([s.pos.x, s.pos.y, s.pos.z], 0);
    }
  }
  const pa = fleetTrail.geometry.attributes.position, ca = fleetTrail.geometry.attributes.color;
  let o = 0;
  for (const s of fleet) {
    for (let j = 0; j < TRAIL_N - 1; j++) {
      const f0 = Math.pow(1 - j / (TRAIL_N - 1), 1.7), f1 = Math.pow(1 - (j + 1) / (TRAIL_N - 1), 1.7);
      pa.array.set([s.hist[j * 3], s.hist[j * 3 + 1], s.hist[j * 3 + 2], s.hist[j * 3 + 3], s.hist[j * 3 + 4], s.hist[j * 3 + 5]], o);
      ca.array.set([s.color.r * f0, s.color.g * f0, s.color.b * f0, s.color.r * f1, s.color.g * f1, s.color.b * f1], o);
      o += 6;
    }
  }
  pa.needsUpdate = true;
  ca.needsUpdate = true;
  const ga = fleetGlow.geometry.attributes.position, gc = fleetGlow.geometry.attributes.color;
  let q = 0;
  for (const s of fleet) {
    for (let j = 0; j < TRAIL_N; j++) {
      const jn = Math.min(j + 1, TRAIL_N - 1);
      const f = Math.pow(1 - j / TRAIL_N, 1.5);
      for (let h = 0; h < 2; h++) {
        const mx = h ? (s.hist[j * 3] + s.hist[jn * 3]) / 2 : s.hist[j * 3];
        const my = h ? (s.hist[j * 3 + 1] + s.hist[jn * 3 + 1]) / 2 : s.hist[j * 3 + 1];
        const mz = h ? (s.hist[j * 3 + 2] + s.hist[jn * 3 + 2]) / 2 : s.hist[j * 3 + 2];
        ga.array[q * 3] = mx; ga.array[q * 3 + 1] = my; ga.array[q * 3 + 2] = mz;
        gc.array[q * 3] = s.color.r * f; gc.array[q * 3 + 1] = s.color.g * f; gc.array[q * 3 + 2] = s.color.b * f;
        q++;
      }
    }
  }
  ga.needsUpdate = true;
  gc.needsUpdate = true;
  for (const sp of swarmSpin) sp.g.rotation.y += sp.speed * dt;
  // the ring's lights turn, and little cars climb the elevator cable
  ringLights.rotation.y += 0.16 * dt;
  const cp = climbers.geometry.attributes.position;
  for (let i = 0; i < 8; i++) cp.array.set([2.05 + ((t0 * 0.07 + i / 8) % 1) * 1.8, 0.0, 0.0], i * 3);
  cp.needsUpdate = true;
}

// quick "fold jump" streak when hopping between worlds in the Nibiran system
let fold = null;
function startFold() {
  warpCanvas.width = innerWidth;
  warpCanvas.height = innerHeight;
  if (!warpStars.length) warpStars = Array.from({ length: 280 }, () => ({ a: Math.random() * 6.283, z: 0.08 + Math.random() * 0.92, hue: Math.random() }));
  fold = { t: 0, dur: 1.35 };
  jumpSound();
}
function updateFold(dt) {
  if (!fold) return;
  fold.t += dt;
  const k = clamp(fold.t / fold.dur, 0, 1);
  warpCanvas.style.opacity = Math.sin(Math.PI * k) * 0.85;
  drawWarp(0.25 + 0.75 * k, 'nibiru');
  if (k >= 1) {
    fold = null;
    warpCanvas.style.opacity = 0;
    warpCtx.clearRect(0, 0, warpCanvas.width, warpCanvas.height);
  }
}

// ---------- wormhole travel ----------
const warpCanvas = $('#warp'), warpCtx = warpCanvas.getContext('2d');
const flashEl = $('#flash'), bannerEl = $('#banner');
let warpStars = [];
const WARP_COLORS = { nibiru: [[120, 255, 230], [190, 130, 255]], sol: [[150, 190, 255], [255, 235, 170]] };

function setRealm(r) {
  realm = r;
  solRoot.visible = r === 'sol';
  nibRoot.visible = r === 'nibiru';
  if (kDir !== 0) { kRaw = kDir = 0; kScale = 0; syncScaleToggle(false); applyScale(); } // the sky of an imaginary place is drawn at one scale
  focus = null;
  flight = null;
  viewShift = 0;
  camera.clearViewOffset();
  buildDock();
  panel.classList.add('hidden');
  all.forEach((b) => b.label && b.label.classList.remove('on'));
  history.replaceState(null, '', location.pathname + location.search);
}

function enterPortal(b) {
  if (travel || !b || b.def.kind !== 'portal' || b.realm !== realm) return;
  if (surface) exitSurface(true);
  api.stopTour && api.stopTour();
  api.narrator && api.narrator.stop();
  const portalPos = b.holder.getWorldPosition(new THREE.Vector3());
  travel = { b, dest: b.def.destination, phase: 'approach', t: 0, startPos: camera.position.clone(), portalPos, startFov: camera.fov, dir: camera.position.clone().sub(portalPos).normalize() };
  if (travel.dir.lengthSq() < 0.5) travel.dir.set(0, 0.2, 1).normalize();
  controls.enabled = false;
  flight = null;
  focus = b;
  panel.classList.add('hidden');
  document.body.classList.add('warping');
  warpCanvas.width = innerWidth;
  warpCanvas.height = innerHeight;
  warpStars = Array.from({ length: 280 }, () => ({ a: Math.random() * 6.283, z: 0.08 + Math.random() * 0.92, hue: Math.random() }));
  warpSound(travel.dest);
}

function drawWarp(t01, dest) {
  const w = warpCanvas.width, h = warpCanvas.height, cx = w / 2, cy = h / 2, diag = Math.hypot(cx, cy);
  const [c1, c2] = WARP_COLORS[dest];
  warpCtx.globalCompositeOperation = 'source-over';
  warpCtx.fillStyle = 'rgba(3,4,16,0.3)';
  warpCtx.fillRect(0, 0, w, h);
  warpCtx.globalCompositeOperation = 'lighter';
  warpCtx.lineCap = 'round';
  const speed = 0.3 + 3.4 * t01 * t01;
  for (const s of warpStars) {
    const v = 0.6 + s.hue;
    const zPrev = s.z;
    s.z -= speed * 0.011 * v;
    if (s.z <= 0.03) { s.z = 1; s.a = Math.random() * 6.283; continue; }
    const r0 = (0.05 / s.z) * diag * 0.34, r1 = (0.05 / (zPrev + speed * 0.012 * v)) * diag * 0.34;
    const ca = Math.cos(s.a), sa = Math.sin(s.a);
    const mixc = (i) => Math.round(c1[i] + (c2[i] - c1[i]) * s.hue);
    warpCtx.strokeStyle = `rgba(${mixc(0)},${mixc(1)},${mixc(2)},${Math.min(1, (1 - s.z) * 1.5)})`;
    warpCtx.lineWidth = 0.6 + (1 - s.z) * 2.6;
    warpCtx.beginPath();
    warpCtx.moveTo(cx + ca * r1, cy + sa * r1);
    warpCtx.lineTo(cx + ca * r0, cy + sa * r0);
    warpCtx.stroke();
  }
  const g = warpCtx.createRadialGradient(cx, cy, 0, cx, cy, diag * 0.55);
  g.addColorStop(0, `rgba(${c2[0]},${c2[1]},${c2[2]},${0.3 + 0.55 * t01})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  warpCtx.fillStyle = g;
  warpCtx.fillRect(0, 0, w, h);
}

const T_APPROACH = 2.6, T_TUNNEL = 2.2, T_FLASH = 0.4, T_EMERGE = 1.6;
function updateTravel(dt) {
  const tr = travel;
  tr.t += dt;
  const portalR = tr.b.r;
  if (tr.phase === 'approach') {
    const k = Math.pow(clamp(tr.t / T_APPROACH, 0, 1), 2.2);
    const end = tr.portalPos.clone().addScaledVector(tr.dir, portalR * 0.35);
    camera.position.lerpVectors(tr.startPos, end, k);
    controls.target.copy(tr.portalPos);
    camera.lookAt(tr.portalPos);
    camera.fov = tr.startFov + (95 - tr.startFov) * k;
    warpCanvas.style.opacity = clamp((tr.t / T_APPROACH - 0.7) / 0.3, 0, 1) * 0.9;
    if (tr.t >= T_APPROACH) { tr.phase = 'tunnel'; tr.t = 0; }
  } else if (tr.phase === 'tunnel') {
    const k = clamp(tr.t / T_TUNNEL, 0, 1);
    camera.position.lerp(tr.portalPos, 0.03);
    camera.lookAt(tr.portalPos);
    camera.fov = 95 + 20 * k;
    warpCanvas.style.opacity = 1;
    drawWarp(k, tr.dest);
    if (tr.t >= T_TUNNEL) { tr.phase = 'flash'; tr.t = 0; }
  } else if (tr.phase === 'flash') {
    const k = clamp(tr.t / T_FLASH, 0, 1);
    flashEl.style.opacity = k;
    drawWarp(1, tr.dest);
    if (tr.t >= T_FLASH) {
      // everything is white: swap places now
      setRealm(tr.dest);
      warpCanvas.style.opacity = 0;
      if (tr.dest === 'nibiru') {
        // arrive far out so the whole spiral galaxy is in view
        const c = galaxy.position.clone();
        controls.target.copy(c);
        camera.position.copy(c).addScaledVector(new THREE.Vector3(0.25, 0.55, 0.8).normalize(), 5400);
      } else {
        const w = byId.wormhole.holder.getWorldPosition(new THREE.Vector3());
        controls.target.copy(w);
        camera.position.copy(w).add(new THREE.Vector3(w.x, 0, w.z).normalize().multiplyScalar(45)).add(new THREE.Vector3(0, 14, 0));
      }
      camera.lookAt(controls.target);
      camera.fov = 90;
      showBanner(tr.dest);
      tr.phase = 'emerge';
      tr.t = 0;
    }
  } else if (tr.phase === 'emerge') {
    const k = clamp(tr.t / T_EMERGE, 0, 1);
    flashEl.style.opacity = 1 - smooth(k);
    camera.fov = 90 + (50 - 90) * smooth(k);
    camera.near = clamp(camera.position.distanceTo(controls.target) * 0.008, 1e-3, 0.5);
    if (tr.t >= T_EMERGE) {
      const dest = tr.dest;
      travel = null;
      flashEl.style.opacity = 0;
      document.body.classList.remove('warping');
      controls.enabled = true;
      camera.fov = 50;
      fovTarget = 50;
      lastFp.copy(controls.target);
      // after a breath, glide in: to the planet Nibiru, or back to the solar system overview
      setTimeout(() => { if (dest === 'nibiru') focusOn(byId.nibiru, 7.5, true); else focusOn(null, 4.5, true); }, 1500);
    }
  }
  camera.updateProjectionMatrix();
  if (tr.phase !== 'emerge') camera.near = clamp(camera.position.distanceTo(tr.portalPos) * 0.008, 1e-3, 0.5);
}

function showBanner(dest) {
  bannerEl.innerHTML = dest === 'nibiru'
    ? '<b>Welcome to the Nibiru galaxy</b><span>An imaginary galaxy, a wormhole away from home</span>'
    : '<b>Back in the solar system</b><span>The wormhole closes behind you</span>';
  bannerEl.classList.add('show');
  setTimeout(() => bannerEl.classList.remove('show'), 5200);
}
api.travel = () => enterPortal(realm === 'sol' ? byId.wormhole : byId.returngate);
api.travelState = () => ({ phase: travel ? travel.phase : null, realm });
api.realm = () => realm;
api.setQuality = (pr) => { pixelRatio = pr; resize(); };
// the Settings panel caps how many pixels the main scene may render
api.setMaxQuality = (cap) => { maxPixelRatio = Math.min(deviceMaxPR, cap); pixelRatio = Math.min(pixelRatio, maxPixelRatio); resize(); };

// ---------- boot ----------
async function boot() {
  const bar = $('#barFill'), txt = $('#loaderText');
  TEX = await buildTextures((p, label) => {
    bar.style.width = Math.round(p * 100) + '%';
    txt.textContent = label + '…';
  });
  console.info(`[solar] textures ready after ${Math.round(performance.now())} ms`);
  dotTex = makeGlowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
  Object.assign(window.__solar, { camera, controls, scene, renderer });
  buildBackdrop();
  [...ROOTS, WORMHOLE, ...NUB_ROOTS].forEach((d) => build(d, null));
  buildSun(byId.sun);
  buildBelts();
  buildNibiruRealm();
  buildCivilization();
  buildDock();
  applyScale();
  updateTimeUI();
  updateDate();

  registerToggle('orbits', true, (v) => { showOrbits = v; });
  registerToggle('labels', true, (v) => { showLabels = v; });
  registerToggle('belts', true, (v) => { showBelts = v; beltGroup.visible = v; });
  registerToggle('scale', false, (v) => setTrueScale(v));
  registerToggle('cons', false, (v) => { showCons = v; });
  initTools(api);

  // open a shared link (#body?t=…&s=…&scale=1&p=1)
  const { id: hashId, q } = parseHash();
  if (q.get('t')) {
    const ms = Date.parse(q.get('t') + 'Z');
    if (!isNaN(ms)) T = (ms - J2000) / 864e5;
  }
  if (q.get('s')) { const i = SPEEDS.indexOf(Number(q.get('s'))); if (i >= 0) { speedIdx = i; rate = SPEEDS[i]; } }
  if (q.get('p') === '1') { paused = true; rate = 0; }
  if (q.get('scale') === '1') { kRaw = kDir = 1; kScale = 1; setToggle('scale', true); applyScale(); }
  updateTimeUI();
  updateBodies(0);

  // pre-upload every texture and compile shaders now, so nothing hitches the first time a world appears
  txt.textContent = 'Warming up the graphics…';
  Object.values(TEX).forEach((o) => {
    if (!o) return;
    if (o.isTexture) renderer.initTexture(o);
    else Object.values(o).forEach((t) => t && t.isTexture && renderer.initTexture(t));
  });
  nibRoot.visible = nibBackdrop.visible = true; // compile the Nibiru materials now too, so the trip never hitches
  renderer.compile(scene, camera);
  nibRoot.visible = nibBackdrop.visible = false;

  camera.position.copy(HOME_DIR).multiplyScalar(lerpLog(1300, 22000, kDir));
  controls.target.set(0, 0, 0);
  startFlight(HOME_DIR.clone(), lerpLog(330, 9500, kDir), 5.5);
  updateUI();

  $('#loader').classList.add('done');
  requestAnimationFrame((t) => { last = t; frame(t); });
  setInterval(updateLive, 400);
  setTimeout(() => $('#hint').classList.add('gone'), 9000);

  if (byId[hashId]) setTimeout(() => focusOn(byId[hashId]), 1200);
}
addEventListener('hashchange', () => {
  const { id } = parseHash();
  if (byId[id] && byId[id] !== focus) focusOn(byId[id]);
});
boot().catch((err) => {
  console.error(err);
  $('#loaderText').textContent = 'Something went wrong: ' + err.message;
});
