// Solar System 3D: the main 3D view. It builds the scene, runs the clock and the animation loop, and wires up input.
// Sections in this file (search for "// ---------- <name>"):
//   state            global flags: time rate, focus, scale, toggles
//   renderer         WebGL renderer, camera, bloom, resize
//   orbital math     Kepler orbits, AU-to-scene mapping, comets, Voyagers
//   shaders          atmosphere glow, night lights, eclipse and ring shadows
//   scene content    building planets, moons, spacecraft, the Sun, stars and belts
//   scale            switching between compressed and true scale
//   camera flights   flying to a world and following it
//   surface view     standing on a world and looking at its sky
//   UI               info panel, dock, time controls, toggles, share links
//   input            picking, hover, wheel and pinch zoom
//   per-frame        labels, trails, bodies, shadows and the frame() loop
//   Nibiru galaxy    the imaginary realm beyond the wormhole
//   civilization     Nibiran ring city, elevator, starship traffic, fold jumps
//   wormhole travel  the warp-tunnel trip between realms
//   boot             loads textures, builds everything, starts the loop
// Ship and spacecraft models are in world/models.js; data lives in data/.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ROOTS, DOCK_IDS, KIND_LABEL } from './data/data.js';
import { WORMHOLE, RETURN_GATE, NUB_ROOTS, NUB_DOCK } from './data/nibiru.js';
import { FACTS } from './data/facts.js';
import { buildTextures, makeRingTexture, makeGlowTexture } from './world/textures.js';
import { noise3 } from './world/noise.js';
import { sunGeo, moonGeo, moonNode, moonPhase, earthRotation } from './world/astro.js';
import { buildConstellations, alignMilkyWay } from './world/sky.js';
import { initTools, earthClock } from './ui/ui.js';
import { warpSound, jumpSound } from './ui/audio.js';
import { createHolyGalaxy } from './world/holygalaxy.js';
import { emblemTexture, FLAME, buildShip, animateShip, makeCraftModel, funnelMesh, FUNNEL_PALETTES, FUNNEL_TILT, cityRing } from './world/models.js';
import { createWarp } from './world/warp.js';
import { createGateTraffic, createEscort } from './world/gatetraffic.js';
import { dressNibiru } from './world/nibiruplanet.js';
import { dressWorlds } from './world/nibiruworlds.js';
import { createVisit } from './ui/visit.js';
import { createHelm } from './ui/helm.js';
import { epochLabel, ageText } from './data/history.js';
import { createEpochs } from './world/epochs.js';

const $ = (s) => document.querySelector(s);
const DEG = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);
// days per second. Negative rates run the clock backwards (the minus button goes back in time); the huge ones cross
// thousands, millions and billions of years a second, all the way to the Big Bang and the Sun's death
const FWD = [0.1, 0.5, 1, 2, 5, 10, 30, 100, 365, 1000, 3650, 3.65e4, 3.65e5, 3.65e6, 3.65e7, 3.65e8, 3.65e9, 3.65e10, 3.65e11, 3.65e12];
const SPEEDS = [...FWD.map((v) => -v).reverse(), ...FWD];
const DEFAULT_SPEED = 5; // days / second
const E_MIN = -13.8e9 * 365.2425, E_MAX = 10e9 * 365.2425; // the Big Bang ... a white-dwarf Sun
const E_SAFE = 3.65e6; // beyond +-10,000 years the planets' formulas are replaced by a looping sky
const HOME_DIR = new THREE.Vector3(0, 0.46, 0.89).normalize();
const clamp = THREE.MathUtils.clamp;
const portalTurn = new THREE.Quaternion(), portalEuler = new THREE.Euler();
let frameStep = 0; // seconds since the last picture
let nibSkin = null; // planet Nibiru's moving weather
let nibWorlds = null; // the moving weather, lava and star of the rest of that system
const lerpLog = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : Math.exp(Math.log(a) * (1 - k) + Math.log(b) * k));
const smooth = (t) => t * t * (3 - 2 * t);
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrapPi = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
const AU_UNITS = 149.6; // 1 AU in "true" units (1 unit = 1 million km)
const BELT_TRUE_RATIO = { asteroid: 404 / 44, kuiper: 6000 / 166 };
const SPIN_MAX = 1.6; // rad/s: where fast spins saturate

// ---------- state ----------
let speedIdx = SPEEDS.indexOf(DEFAULT_SPEED);
let paused = false;
let rate = SPEEDS[speedIdx]; // eased time rate (days per second)
let E = (Date.now() - J2000) / 864e5; // the clock: days since J2000, any time from the Big Bang to the far future
// the days the sky formulas can handle. Far outside them the planets whirl round a looping sky: in the past from a time
// before any spacecraft existed, in the future from just after today
const physT = (e) => (Math.abs(e) <= E_SAFE ? e : (e < 0 ? -100000 : 36525) + (((e % 36525) + 36525) % 36525));
let T = E; // days since J2000 used for the sky
let epochs = null; // how the Earth looks at the clock's date (world/epochs.js)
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
const minPixelRatio = matchMedia('(pointer: coarse)').matches ? Math.min(1.2, deviceMaxPR) : 0.4;   // a phone held close turns blurry long before a monitor does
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
const spacePass = new RenderPass(scene, camera);
composer.addPass(spacePass);
renderer.shadowMap.enabled = true; // only the visit on the ground casts shadows
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    // a wormhole: a whirl of cloud round a deep hole that always turns its open side to the viewer
    b.rTrue = def.radius * 30; // grows with the rest of the solar system in true-scale mode
    b.portalU = { uTime: { value: 0 }, uC1: { value: new THREE.Color(...def.colors.c1) }, uC2: { value: new THREE.Color(...def.colors.c2) } };
    b.portalMesh = funnelMesh(b.portalU, FUNNEL_PALETTES[def.destination]);
    b.portalMesh.scale.setScalar(def.radius * 0.92);
    b.portalMesh.frustumCulled = false;
    b.tilt.add(b.portalMesh);
    b.traffic = createGateTraffic(b.portalMesh, dotTex);
    b.hold = { q: new THREE.Quaternion(), slide: new THREE.Vector2(), spin: new THREE.Vector2(), held: false, home: false }; // how you have turned and moved it
    // the winged-disc emblem of the Nibirans glows above the gate
    b.emblem = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    b.emblem.scale.setScalar(def.radius * 1.05);
    b.emblem.position.y = def.radius * 1.72;
    b.tilt.add(b.emblem);
    b.holder.position.set(...def.pos);
  }

  if (def.kind === 'region') attachCommon(b, { hit: false, label: false, marker: false });
  else attachCommon(b);
  return b;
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

let nibBackdrop, galaxy, holyGalaxy;
const galaxyInside = []; // the galaxy as it looks from inside the star system: [material, its full strength]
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
  backdrop.name = 'backdrop'; // the sky stays on when a build clears everything else (ui/codepanel.js)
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
  if (b && b.hold) b.hold.home = true; // a wormhole you choose goes back to how it started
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
    else if (b.def.galaxy) {
      // a slanting view of the whole galaxy, in which its pillar of light stands upright
      const up = UP.clone().applyEuler(galaxy.rotation), down = up.clone().multiplyScalar(up.y).sub(UP).normalize();
      dir = up.multiplyScalar(Math.cos(1.0)).addScaledVector(down, Math.sin(1.0));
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
  controls.maxDistance = realm === 'nibiru' ? 18000 : lerpLog(1500, 42000, kScale); // far enough to see the galaxy whole on a tall screen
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
  // the upright filming layout (ui/codepanel.js) has the code underneath, like a phone
  const phone = innerWidth <= 760 || document.body.classList.contains('upright');
  let want = focus && !surface && panelOpen ? (phone ? innerHeight * 0.2 : 195) : 0;
  // filming (clean mode in ui/codepanel.js): the info card is hidden, so keep the world clear of the code panel instead
  if (document.body.classList.contains('clean') && !surface) want = window.__solar.cleanShift?.(phone) || 0;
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
  land: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="M12 7.5v6M9 10h6M10 18.5l2-5 2 5M3 21c5-3 13-3 18 0"/></svg>',
  eclipse: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M16 5.5a8 8 0 0 0 0 13"/></svg>',
  // for the big buttons on a card, in place of an arrow
  ziggurat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M5 20v-4h14v4M7.5 16v-4h9v4M10 12V8.5h4V12M12 8.5V4"/></svg>',
  wormhole: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12a1.6 1.6 0 1 1 1.6 1.6A3.6 3.6 0 1 1 15.2 8a5.8 5.8 0 1 1-8.7 1.4A8 8 0 1 1 4.3 17"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c.6 4.3 2.7 6.4 7 7-4.3.6-6.4 2.7-7 7-.6-4.3-2.7-6.4-7-7 4.3-.6 6.4-2.7 7-7zM19 16c.2 1.5 1 2.3 2.5 2.5-1.5.2-2.3 1-2.5 2.5-.2-1.5-1-2.3-2.5-2.5 1.5-.2 2.3-1 2.5-2.5z"/></svg>',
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
    ${focus.id === 'earth' ? `<button class="enter-btn origins-btn" data-act="origins">${ICON.sparkle}Origins: how it all began</button>` : ''}
    ${d.kind === 'gate' ? '<button class="enter-btn" data-act="gates">Open the gate network map</button>' : ''}
    ${d.id === 'great-ziggurat' || d.id === 'nibiru' ? `<button class="enter-btn" data-act="walk">${ICON.ziggurat}Land at the Great Ziggurat</button><div class="enter-note">walk the future city and travel to five more countries</div>` : ''}
    ${d.kind === 'portal' ? `<button class="enter-btn" data-act="enter">${ICON.wormhole}${d.destination === 'nibiru' ? 'Enter the wormhole to Nibiru' : 'Go back through the gate'}</button><div class="enter-note">or click the ${d.destination === 'nibiru' ? 'wormhole' : 'gate'} itself</div>` : ''}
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
  if (btn.dataset.act === 'walk') return startVisit();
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
  const a = Math.abs(v), way = v < 0 ? 'Back · ' : '';
  if (a >= 365) return `${way}${ageText(a / 365.2425).replace(' years', ' yr')} / sec`;
  return `${way}${a} day${a === 1 ? '' : 's'} / sec`;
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
// Today: back to the present, and back to the usual speed, playing
function goToday() {
  api.clearHistory && api.clearHistory();
  speedIdx = SPEEDS.indexOf(DEFAULT_SPEED); paused = false;
  tweenTime((Date.now() - J2000) / 864e5, 1.6);
}
$('#btnNow').onclick = goToday;
api.goToday = goToday;

// Smoothly travel to another date (the clock glides, it does not jump)
function tweenTime(target, dur = 2, onDone) {
  const span = Math.abs(target - E);
  const d = clamp(dur * (0.6 + 0.4 * Math.min(1, Math.log10(1 + span) / 3)), 0.6, 4);
  timeTween = { from: E, to: clamp(target, E_MIN, E_MAX), t: 0, dur: d, onDone };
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
api.getE = () => E;
api.getSpeed = () => ({ idx: speedIdx, paused });
api.tweenTime = tweenTime;
api.setT = (t) => { timeTween = null; E = clamp(t, E_MIN, E_MAX); T = physT(E); updateTimeUI(); };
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
  const q = new URLSearchParams({ s: String(SPEEDS[speedIdx]) });
  if (Math.abs(E) < 2e6) q.set('t', new Date(J2000 + E * 864e5).toISOString().slice(0, 16)); // only dates a calendar can hold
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
  if (e.metaKey || e.ctrlKey || e.altKey || travel || visit.active) return; // on the ground the keys walk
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

// ---------- on the ground at the Great Ziggurat ----------
let wasPaused = false;
const visit = createVisit({
  renderer,
  onLeave(wholePlanet) {
    spacePass.scene = scene;
    spacePass.camera = camera;
    controls.enabled = true;
    paused = wasPaused;
    if (wholePlanet) focusOn(byId.nibiru, 3, false, { noJump: true });
    else updateUI();
  },
});
// a short black fade covers building the city and changing places
function startVisit() {
  if (visit.active || travel || realm !== 'nibiru') return;
  if (surface) exitSurface(true);
  api.stopTour && api.stopTour();
  api.narrator && api.narrator.stop();
  const veil = document.createElement('div');
  veil.className = 'v-veil';
  veil.textContent = 'Landing at the Great Ziggurat…';
  document.body.appendChild(veil);
  setTimeout(() => {
    const world = visit.enter();
    spacePass.scene = world.scene;
    spacePass.camera = world.camera;
    controls.enabled = false;
    wasPaused = paused;
    requestAnimationFrame(() => requestAnimationFrame(() => { veil.classList.add('gone'); setTimeout(() => veil.remove(), 900); }));
  }, 450);
}
api.visit = () => startVisit();
api.visiting = () => visit;

// ---------- grabbing a wormhole: drag to turn it any way, right-drag (or two fingers) to move it ----------
const STILL = new THREE.Quaternion(), X_AXIS = new THREE.Vector3(1, 0, 0), holdShift = new THREE.Vector3(), nudge = new THREE.Quaternion(), grabAt = new THREE.Vector3();
let grab = null;
// turn it by so many radians to the right and downwards, as you see it
function spinHold(hold, right, down) {
  hold.q.premultiply(nudge.setFromAxisAngle(UP, right)).premultiply(nudge.setFromAxisAngle(X_AXIS, down)).normalize();
}
// it keeps turning a moment after you let go, and glides home when asked to
function easeHold(hold, dt) {
  if (hold.home) {
    const k = 1 - Math.exp(-dt * 5);
    hold.q.slerp(STILL, k); hold.slide.multiplyScalar(1 - k); hold.spin.set(0, 0);
    if (hold.q.angleTo(STILL) < 0.002 && hold.slide.length() < 0.002) { hold.q.copy(STILL); hold.slide.set(0, 0); hold.home = false; }
  } else if (!hold.held && hold.spin.lengthSq() > 1e-5) {
    spinHold(hold, hold.spin.x * dt, hold.spin.y * dt);
    hold.spin.multiplyScalar(Math.exp(-dt * 3.5));
  }
}
// how many pixels one wormhole size covers on the screen
const sizePx = (b) => (b.portalMesh.scale.x / (camera.position.distanceTo(b.portalMesh.getWorldPosition(grabAt)) * Math.tan((camera.fov * DEG) / 2))) * (innerHeight / 2);
// the wormhole under a point of the screen, if it is big enough there to be taken hold of
function portalAt(x, y) {
  const b = byId[realm === 'sol' ? 'wormhole' : 'returngate'];
  if (!b || surface || travel || visit.active) return null;
  const px = sizePx(b);
  if (px < (b === focus ? 12 : 30)) return null;
  const p = grabAt.project(camera);
  if (p.z > 1) return null;
  const dx = x - (p.x + 1) * 0.5 * innerWidth, dy = y - (1 - p.y) * 0.5 * innerHeight;
  return Math.hypot(dx, dy * 1.35) < px * 2.15 ? b : null;
}
const letGo = (e) => {
  if (!grab || !grab.ids.delete(e.pointerId) || grab.ids.size) return;
  grab.b.hold.held = false;
  if (performance.now() - grab.moved > 80) grab.b.hold.spin.set(0, 0); // held still before letting go: it stays put
  grab = null;
  if (!travel) controls.enabled = true;
  canvas.style.cursor = 'grab';
};

// ---------- at the helm of the destroyer ----------
let beforeHelm = null;
const helm = createHelm({
  renderer, camera,
  onExit() {   // put the sky back as it was
    const was = beforeHelm;
    beforeHelm = null;
    flight = null;
    camera.position.copy(was.position); controls.target.copy(was.target);
    camera.fov = 50; camera.near = was.near; camera.up.set(0, 1, 0); camera.updateProjectionMatrix();
    fovTarget = 50; controls.enabled = true; paused = was.paused;
    if (was.scale) setToggle('scale', true);
    updateTimeUI();
  },
});
api.helmState = () => (helm.active ? helm : null);   // for checking in the browser console
api.helm = () => {
  if (helm.active || travel || visit.active) return;
  if (surface) exitSurface(true);
  api.stopTour && api.stopTour();
  const scale = !!toggles.scale.v;
  if (scale) setToggle('scale', false);   // the worlds are only near enough to fly between on the compressed map
  kRaw = kDir = kScale = 0; applyScale();
  beforeHelm = { position: camera.position.clone(), target: controls.target.clone(), near: camera.near, paused, scale };
  paused = true; updateTimeUI();          // hold the worlds still while you fly round them
  flight = null; controls.enabled = false;
  $('#panel').classList.add('hidden');
  const near = byId[realm === 'sol' ? 'earth' : 'nibiru'];
  helm.start(realm === 'sol' ? solRoot : nibRoot, all.filter((b) => b.realm === realm), near, realm === 'sol' ? asteroids : null);
};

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

// heard before the camera controls, so that a drag on a wormhole turns the wormhole and not your view
canvas.addEventListener('pointerdown', (e) => {
  if (grab) { grab.ids.set(e.pointerId, { x: e.clientX, y: e.clientY }); return; }
  const b = portalAt(e.clientX, e.clientY);
  if (!b) return;
  controls.enabled = false;
  flight = null;
  b.hold.held = true; b.hold.home = false; b.hold.spin.set(0, 0);
  grab = { b, ids: new Map([[e.pointerId, { x: e.clientX, y: e.clientY }]]), move: e.button === 2 || e.shiftKey, moved: performance.now() };
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
}, { capture: true });
canvas.addEventListener('pointermove', (e) => {
  const was = grab && grab.ids.get(e.pointerId);
  if (!was) return;
  const dx = e.clientX - was.x, dy = e.clientY - was.y, now = performance.now(), hold = grab.b.hold;
  const dt = Math.max((now - grab.moved) / 1000, 0.008);
  grab.ids.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (grab.move || grab.ids.size > 1) { // move it about: two fingers share the movement between them
    const px = sizePx(grab.b) * grab.ids.size;
    hold.slide.set(clamp(hold.slide.x + dx / px, -6, 6), clamp(hold.slide.y - dy / px, -4, 4));
    hold.spin.set(0, 0);
  } else {
    spinHold(hold, dx * 0.008, dy * 0.008);
    hold.spin.set(clamp((dx * 0.008) / dt, -5, 5), clamp((dy * 0.008) / dt, -5, 5));
  }
  grab.moved = now;
});
canvas.addEventListener('pointerup', letGo);
canvas.addEventListener('pointercancel', letGo);
canvas.addEventListener('contextmenu', (e) => { if (grab || portalAt(e.clientX, e.clientY)) e.preventDefault(); });

canvas.addEventListener('pointerdown', (e) => {
  if (travel || e.button === 2) return;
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
  canvas.style.cursor = portalAt(e.clientX, e.clientY) ? 'grab' : pick(e) ? 'pointer' : 'grab';
});

// ---------- per-frame updates ----------
const proj = new THREE.Vector3();
const tanHalf = () => Math.tan((camera.fov * DEG) / 2);
function updateLabels() {
  const w = innerWidth, h = innerHeight, th = tanHalf();
  const away = outside() > 0.2;
  const home = byId['nibiru-star'];
  if (home.away !== away) {
    home.away = away;
    home.label.innerHTML = `<i style="background:${home.def.color};color:${home.def.color}"></i>${away ? 'Nibiru system · home' : home.def.name}`;
  }
  for (const b of all) {
    if (b.realm !== realm) {
      if (b.label) b.label.classList.remove('on');
      if (b.marker) b.marker.visible = false;
      continue;
    }
    if (b.def.kind === 'region') continue;
    const shown = !b.parent || moonShown(b);
    if (surface || (away ? b !== home : !b.holder.visible)) {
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
    // many additive particles piled into a few pixels blow out to a white square, so a tail that looks small on screen
    // is drawn with far fewer and finer particles, and fainter
    b.holder.getWorldPosition(wp);
    const cdist = Math.max(camera.position.distanceTo(wp), 1e-9);
    const lenPx = (len / (cdist * tanHalf())) * (innerHeight / 2);
    const fit = clamp(lenPx / 220, 0.08, 1);
    for (const [tail, full] of [[b.dust, 0.85], [b.ion, 0.9]]) {
      tail.geometry.setDrawRange(0, Math.ceil(tail.geometry.attributes.position.count * Math.pow(fit, 1.6)));
      tail.material.size = 5 * clamp(0.3 + 0.7 * fit, 0.4, 1);
      tail.material.opacity = clamp(act * (tail === b.ion ? 1.1 : 1), 0, full) * fit;
    }
    b.coma.material.opacity = clamp(act * 0.4, 0.1, 0.5) * (0.35 + 0.65 * fit);
    b.coma.scale.setScalar((0.028 + 0.03 * Math.min(act, 1.3)) * (0.5 + 0.5 * fit));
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
    // tipped towards the viewer with a slight lean; the lean goes as we tip over to dive straight in
    const tip = b.portalU.uElev.value, lean = 0.2 * clamp((1.57 - tip) / (1.57 - FUNNEL_TILT), 0, 1);
    const hold = b.hold;
    easeHold(hold, frameStep);
    b.portalMesh.quaternion.copy(camera.quaternion).multiply(hold.q).multiply(portalTurn.setFromEuler(portalEuler.set(tip, 0, lean, 'ZYX')));
    b.portalU.uTime.value = t0;
    // raised a little while you look from the side, so that the hole and the neck below it sit in the middle of the view
    b.portalMesh.position.set(0, 0.24 * clamp((1.57 - tip) / (1.57 - FUNNEL_TILT), 0, 1), 0).applyQuaternion(hold.q)
      .add(holdShift.set(hold.slide.x, hold.slide.y, 0)).multiplyScalar(b.portalMesh.scale.x).applyQuaternion(camera.quaternion);
    if (b.hit) b.hit.position.copy(b.portalMesh.position); // clicks follow it where you put it
    b.portalMesh.scale.setScalar(d.radius * 0.92 * clamp(camera.aspect + 0.34, 0.7, 1)); // a little smaller on tall screens
    b.traffic.root.visible = tip < 1; // none in the way while diving in
    if (b.realm === realm) b.traffic.update(t0, paused ? 0 : frameStep, camera.position.distanceTo(b.holder.position) / b.portalMesh.scale.x);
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
  $('#dateLabel').textContent = epochLabel(E, J2000);
  api.onDate && api.onDate(E);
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
    E = timeTween.from + (timeTween.to - timeTween.from) * ease(timeTween.t);
    if (timeTween.t >= 1) {
      E = timeTween.to;
      const done = timeTween.onDone;
      timeTween = null;
      updateTimeUI();
      done && done();
    }
  } else E = clamp(E + rate * dt, E_MIN, E_MAX);
  if (E <= E_MIN || E >= E_MAX) { if (!timeTween && rate !== 0 && Math.sign(rate) === Math.sign(E)) { paused = true; rate = 0; updateTimeUI(); } } // the end of time: stop there
  T = physT(E);

  frameStep = dt;
  if (nibSkin) nibSkin.uTime.value = t0;
  if (nibWorlds) nibWorlds.uTime.value = t0;
  updateBodies(dt);
  if (realm === 'nibiru') updateFleet(dt);
  if (!travel) updateFold(dt);
  if (travel) updateTravel(dt);
  else if (helm.active) helm.update(dt, t0);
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
  if (epochs) epochs.update(E, dt, t0); // the Earth and the sky as they were (or will be) at this date
  if (realm === 'nibiru') updateGalaxy(t0);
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
  if (visit.active) visit.update(dt, t0);
  if (!api.hold) { composer.render(); warp.render(); }

  // adaptive resolution: trade pixels for a steady frame rate on slower GPUs
  perfAcc += raw; perfN++;
  const slow = perfAcc / perfN > 0.09; // very slow: react after a handful of frames instead of waiting for 90
  if (perfN >= (slow ? 6 : 90)) {
    const avg = perfAcc / perfN;
    perfAcc = 0; perfN = 0;
    if (perfCool > 0 && !slow) perfCool--;
    else if (avg > 0.028 && pixelRatio > minPixelRatio) { pixelRatio = Math.max(minPixelRatio, pixelRatio * (slow ? 0.7 : 0.85)); resize(); perfCool = slow ? 0 : 2; }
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
  galaxyInside.push([stars.material, stars.material.opacity]);
  // soft glowing gas clouds along the arms, and the core's golden haze
  const soft = makeGlowTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
  const addGlow = (position, size, color, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
    s.position.copy(position);
    s.scale.setScalar(size);
    galaxy.add(s);
    galaxyInside.push([s.material, opacity]);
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
  // seen from far outside it is a grander thing, which takes over as you leave the system
  holyGalaxy = createHolyGalaxy(R, TWIST, local);
  galaxy.add(holyGalaxy.root);
  galaxy.position.copy(local.clone().applyEuler(galaxy.rotation)).negate();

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

// how far out of the star system you are: 0 among the planets, 1 where the galaxy is seen whole
const outside = () => (realm === 'nibiru' ? THREE.MathUtils.smoothstep(camera.position.length(), 450, 1300) : 0);
function updateGalaxy(t) {
  const far = outside();
  holyGalaxy.update(t, far, camera.position.distanceTo(galaxy.position), innerHeight / (2 * tanHalf()), renderer.getPixelRatio());
  for (const [m, full] of galaxyInside) { m.opacity = full * (1 - far); m.visible = far < 0.999; }
  // far out, the whole star system is smaller than a dot: its lights would only pile up into a white blot
  const tiny = far > 0.2;
  for (const o of nibRoot.children) {
    if (o === galaxy || o.isLight) continue;
    if (tiny) { if (o.userData.wasShown === undefined) o.userData.wasShown = o.visible; o.visible = false; }
    else if (o.userData.wasShown !== undefined) { o.visible = o.userData.wasShown; delete o.userData.wasShown; }
  }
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
  _S.copy(_A).addScaledVector(_D, isDoor(s.from) ? 0 : Math.max(s.from.r * 1.5, 0.6));
  _E.copy(_B).addScaledVector(_D, isDoor(s.to) ? 0 : -Math.max(s.to.r * 1.5, 0.6)); // right into a gate, not up to its side
  const k = smooth(clamp(p, 0, 1));
  _side.crossVectors(_D, UP);
  if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
  _side.normalize().multiplyScalar(s.side * 0.16 * _S.distanceTo(_E) * Math.sin(Math.PI * k));
  return out.copy(_S).lerp(_E, k).add(_side);
}

const isDoor = (node) => node.def.kind === 'portal' || node.def.kind === 'gate';
// how much of a ship shows: it dwindles to nothing as it passes into a gate, and grows again coming out of one
function through(s) {
  let size = 1;
  for (const end of [s.from, s.to]) if (isDoor(end)) size *= THREE.MathUtils.smoothstep(s.pos.distanceTo(nodePos(end, _door)), end.r * 0.15, end.r * 2.6 + 0.6);
  return size;
}
const _door = new THREE.Vector3();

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
  nib.tilt.add(cityRing(2.9));
  const n = 240, lp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) lp.set([Math.cos((i / n) * 6.2832) * 2.9, 0.05, -Math.sin((i / n) * 6.2832) * 2.9], i * 3);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  ringLights = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(0.7, 1.6, 1.8), size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  ringLights.frustumCulled = false;
  nib.tilt.add(ringLights);

  // the sky elevator: a glowing cable from the equator to the top station, with cars climbing it
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.9, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.72, 0.5) }));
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
  // thin six-sided mirrors: mostly dim metal, a few catching the light
  const mirrorGeo = new THREE.CircleGeometry(0.058, 6);
  const mirrorMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false });
  const dummy = new THREE.Object3D(), mirrorTint = new THREE.Color();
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
        dummy.rotateX((Math.random() - 0.5) * 0.9);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        const glint = Math.random() < 0.05 ? 1.0 : 0.07 + Math.random() * 0.2;
        inst.setColorAt(i, mirrorTint.setRGB(glint, glint * 0.74, glint * 0.46));
      }
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(1.1, 0.8, 0.45), size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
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
    if (s.mesh) { s.mesh.position.copy(s.pos); s.mesh.lookAt(_P2); s.mesh.scale.setScalar(Math.max(through(s), 1e-3)); animateShip(s.mesh, t0 + s.t, dt); }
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

// quick "fold jump" when hopping between worlds in the Nibiran system: a short, soft swirl of the same light
let fold = null;
function startFold() {
  if (calm()) return;
  setSky('nibiru');
  warp.u.uGalaxies.value = 0; // a short hop stays inside one galaxy,
  warp.u.uExit.value = 0;     // so there is no far sky at the end of it
  fold = { t: 0, dur: 1.5 };
  jumpSound();
}
function updateFold(dt) {
  if (!fold) return;
  fold.t += dt;
  const k = clamp(fold.t / fold.dur, 0, 1), swell = Math.sin(Math.PI * k);
  warp.u.uTime.value += dt;
  warp.u.uFlow.value += dt * (1 + 5 * swell);
  warp.u.uOpen.value = 0.12 + 0.2 * k;
  warp.u.uSway.value = 0;
  warp.u.uAlpha.value = swell * swell * 0.6;
  if (k >= 1) { fold = null; warp.u.uAlpha.value = 0; }
}

// ---------- wormhole travel ----------
const bannerEl = $('#banner');
const warp = createWarp(renderer);
const calm = () => document.body.classList.contains('reduce-motion');
function setSky(to) {
  const dust = FUNNEL_PALETTES[to];
  warp.u.uOuter.value.setRGB(...dust.outer); warp.u.uMiddle.value.setRGB(...dust.middle); warp.u.uThread.value.setRGB(...dust.thread); warp.u.uGlow.value.setRGB(...dust.glow);
}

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
  b.hold.home = true;
  const portalPos = b.holder.getWorldPosition(new THREE.Vector3());
  const dir = camera.position.clone().sub(portalPos);
  const far = Math.max(dir.length(), 1e-3);
  if (far < 0.5) dir.set(0, 0.2, 1);
  dir.normalize();
  const mouth = b.portalMesh.getWorldScale(new THREE.Vector3()).x; // size of the funnel
  travel = { b, dest: b.def.destination, phase: 'approach', t: 0, portalPos, dir, far, near: mouth * 0.5, startLook: controls.target.clone(), startFov: camera.fov, startShift: viewShift };
  controls.enabled = false;
  flight = null;
  fold = null;
  focus = b;
  panel.classList.add('hidden');
  document.body.classList.add('warping');
  setSky(travel.dest);
  warp.u.uTime.value = b.portalU.uTime.value; // the sky at the far end carries on from the one in the mouth
  warp.u.uFlow.value = 0;
  warp.u.uSway.value = 0;
  warp.u.uAlpha.value = 0;
  warp.u.uGalaxies.value = 1;
  warp.u.uExit.value = 1;
  warp.u.uSeed.value = Math.floor(Math.random() * 90); // different galaxies each trip
  escort ||= createEscort(scene, dotTex);
  warpSound(T_APPROACH + T_TUNNEL);
}

const T_APPROACH = 2.8, T_TUNNEL = 4.4, T_EMERGE = 6.2;
const T_OUT = T_TUNNEL * 0.52; // when, in the passage, you start to see where you are coming out
let escort = null;

// change places behind the passage, ready to come out of the wormhole at the other end
function comeThrough(tr) {
  tr.b.portalU.uElev.value = FUNNEL_TILT;
  for (const id of ['wormhole', 'returngate']) { const h = byId[id].hold; h.q.identity(); h.slide.set(0, 0); h.spin.set(0, 0); }
  setRealm(tr.dest);
  const gate = byId[tr.dest === 'nibiru' ? 'returngate' : 'wormhole'];
  const at = gate.holder.getWorldPosition(new THREE.Vector3());
  const ahead = at.clone().negate().normalize(); // from the wormhole, in towards the star
  // where you come to rest: the usual view of this wormhole
  const rest = ahead.clone().applyAxisAngle(UP, 0.95);
  rest.y += 0.3;
  rest.normalize();
  const out = ahead.clone();
  out.y += 0.3;
  out.normalize();
  const view = ahead.clone().applyAxisAngle(UP, tr.dest === 'nibiru' ? 0.36 : -0.2); // a little past the star, out of its glare
  view.y -= 0.06;
  view.normalize();
  const goal = tr.dest === 'nibiru' ? byId.nibiru : null; // in Nibiru you fly straight on to the planet
  tr.out = { gate, goal, at, ahead: view, from: out, turn: new THREE.Quaternion().setFromUnitVectors(out, rest), size: gate.portalMesh.scale.x, rest: viewDist(gate, kDir) * (camera.aspect < 0.8 ? 1.6 : 1), since: 0 };
}

// look somewhere between a direction (k = 0) and a place (k = 1), turning the shortest way round, never rolling
const facing = new THREE.Spherical(), toPlace = new THREE.Spherical(), seeing = new THREE.Vector3();
function lookBetween(cam, ahead, place, k) {
  facing.setFromVector3(ahead);
  toPlace.setFromVector3(seeing.copy(place).sub(cam.position));
  const swing = Math.atan2(Math.sin(toPlace.theta - facing.theta), Math.cos(toPlace.theta - facing.theta));
  seeing.setFromSphericalCoords(1, facing.phi + (toPlace.phi - facing.phi) * k, facing.theta + swing * k).add(cam.position);
  cam.lookAt(seeing);
}

// out of the wormhole and straight on to a world: the planet is ahead from the first moment, grows slowly, then fast,
// and the flight settles into the usual view of it, from the side the star lights
function flyToWorld(tr, dt) {
  const o = tr.out;
  o.since += dt;
  const k = clamp(o.since / (T_TUNNEL - T_OUT + T_EMERGE - 0.25), 0, 1), S = o.size;
  const P = o.goal.holder.getWorldPosition(new THREE.Vector3());
  const from = P.clone().sub(o.at).normalize().multiplyScalar(S * 2.5).add(o.at);
  from.y += S * 0.9;
  const first = from.clone().sub(P), d0 = first.length();
  first.divideScalar(d0);
  const sunward = (swing) => { const d = P.clone().negate().normalize().applyAxisAngle(UP, swing); d.y += 0.3; return d.normalize(); };
  // come to rest on a lit side where the shipyard is not in front of the planet
  if (o.swing === undefined) {
    const yard = byId.shipyard.holder.getWorldPosition(new THREE.Vector3()).sub(P).normalize();
    o.swing = [0.55, -0.55, 0.9, -0.9].reduce((best, a) => (sunward(a).angleTo(yard) > sunward(best).angleTo(yard) + 0.25 ? a : best), 0.55);
  }
  const last = sunward(o.swing);
  const far = viewDist(o.goal, kDir) * (camera.aspect < 0.8 ? 1.6 : 1);
  const e = 0.93 * gentle(k) + 0.07 * (1 - Math.pow(1 - k, 3));
  const away = Math.exp(THREE.MathUtils.lerp(Math.log(d0), Math.log(far), e));
  const dir = first.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(first, last), ramp(0.3, 0.95, k)));
  camera.position.copy(P).addScaledVector(dir, away);
  // rise over the star if the straight way would pass through it
  const along = P.clone().sub(from), t = clamp(-from.dot(along) / along.lengthSq(), 0, 1);
  const clearance = from.clone().addScaledVector(along, t).length();
  if (clearance < 24) camera.position.y += (30 - clearance) * Math.pow(Math.sin(Math.PI * e), 2);
  // look a little to one side of the planet at first, out of the star's glare
  const side = new THREE.Vector3().crossVectors(dir, UP).normalize();
  camera.lookAt(P.clone().addScaledVector(side, away * 0.17 * (1 - ramp(0.25, 0.75, k))));
  controls.target.copy(P);
  camera.fov = 78 - 28 * ramp(0.1, 0.82, k);
  camera.near = clamp(away * 0.008, 1e-3, 0.5);
  escort.update(camera, o.since - 0.5, S, performance.now() / 1000, dt);
}

// coming home: one unbroken glide, out of the wormhole, a little way in among the planets, then round and up into the
// overview of the whole solar system, ending exactly where the Overview button would put you
const SUN_AT = new THREE.Vector3();
function flyHome(tr, dt) {
  const o = tr.out;
  o.since += dt;
  const k = clamp(o.since / (T_TUNNEL - T_OUT + T_EMERGE), 0, 1), S = o.size;
  const from = o.at.clone().addScaledVector(o.from, S * 2.5), start = from.length(), first = from.clone().divideScalar(start);
  const e = gentle(k);
  const dir = first.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(first, HOME_DIR), ramp(0.08, 1, k)));
  // forwards at first, as you came out of the passage, then ever more slowly back to see everything
  const away = Math.exp(THREE.MathUtils.lerp(Math.log(start), Math.log(330), e)) * (1 - 1.5 * k * Math.pow(1 - k, 3));
  camera.position.copy(dir).multiplyScalar(away);
  controls.target.copy(SUN_AT);
  lookBetween(camera, o.ahead, SUN_AT, ramp(0, 0.6, k));
  camera.fov = 78 - 28 * ramp(0.06, 0.82, k);
  camera.near = 0.2;
  escort.update(camera, o.since - 0.5, S, performance.now() / 1000, dt);
}

// coming out of the wormhole: on to the planet in Nibiru, or home to the overview
function flyOut(tr, dt) {
  if (tr.out.goal) flyToWorld(tr, dt);
  else flyHome(tr, dt);
}
const gentle = (k) => k * k * k * (k * (k * 6 - 15) + 10); // starts and ends gently
const ramp = (a, b, k) => gentle(clamp((k - a) / (b - a), 0, 1));
function updateTravel(dt) {
  const tr = travel;
  tr.t += dt;
  const u = warp.u, quiet = calm();
  u.uTime.value += dt;
  if (tr.phase === 'approach') {
    // fall towards the mouth: equal steps feel equal, so the distance shrinks by ratios, not by lengths
    const k = clamp(tr.t / T_APPROACH, 0, 1), e = gentle(k);
    const d = tr.far * Math.pow(tr.near / tr.far, e);
    camera.position.copy(tr.portalPos).addScaledVector(tr.dir, d);
    camera.lookAt(tr.startLook.clone().lerp(tr.portalPos, ramp(0, 0.5, k)));
    controls.target.copy(tr.portalPos);
    camera.fov = tr.startFov + (72 - tr.startFov) * e;
    viewShift = tr.startShift * (1 - ramp(0, 0.6, k));
    if (viewShift < 0.5) camera.clearViewOffset();
    else camera.setViewOffset(innerWidth, innerHeight, innerWidth <= 760 ? 0 : viewShift, innerWidth <= 760 ? viewShift : 0, innerWidth, innerHeight);
    // tip over until we look straight down the throat, then the passage takes over from the light at the bottom
    tr.b.portalU.uElev.value = FUNNEL_TILT + (1.57 - FUNNEL_TILT) * ramp(0.08, 0.72, k);
    u.uAlpha.value = ramp(0.66, 1, k);
    u.uOpen.value = 0.05;
    u.uFlow.value += dt * 1.4 * k * k;
    if (tr.t >= T_APPROACH) { tr.phase = 'tunnel'; tr.t = 0; viewShift = 0; camera.clearViewOffset(); }
  } else if (tr.phase === 'tunnel') {
    const k = clamp(tr.t / T_TUNNEL, 0, 1);
    u.uAlpha.value = 1;
    // the far end starts as a distant light, then grows until it is all around
    tr.full = Math.hypot(1, innerWidth / innerHeight) * 1.1; // wide enough to cover the corners of the screen
    u.uOpen.value = 0.05 * Math.pow(tr.full / 0.05, Math.pow(ramp(0.14, 1, k), 1.3));
    u.uFlow.value += dt * (1.4 + (quiet ? 0.6 : 3.4) * Math.sin(Math.PI * k));
    u.uSway.value = quiet ? 0 : Math.sin(Math.PI * k);
    if (!tr.out && k > 0.06) comeThrough(tr);
    if (tr.out && tr.t >= T_OUT) flyOut(tr, dt);
    else if (tr.out) { camera.position.copy(tr.out.at).addScaledVector(tr.out.from, tr.out.size * 2.5); lookBetween(camera, tr.out.ahead, tr.out.at, 0); camera.fov = 78; camera.near = 0.1; }
    if (tr.t >= T_TUNNEL) {
      showBanner(tr.dest);
      tr.phase = 'emerge';
      tr.t = 0;
    }
  } else if (tr.phase === 'emerge') {
    const k = clamp(tr.t / T_EMERGE, 0, 1);
    // the last of the passage slips off the edges of the screen
    u.uAlpha.value = 1 - ramp(0, 0.14, k);
    u.uOpen.value = tr.full + 6 * k;
    u.uFlow.value += dt;
    flyOut(tr, dt);
    if (tr.t >= T_EMERGE) {
      travel = null;
      escort.hide();
      u.uAlpha.value = 0;
      document.body.classList.remove('warping');
      controls.enabled = true;
      camera.fov = 50;
      fovTarget = 50;
      focus = tr.out.goal; // the planet you flew to; at home there is none: you are at the overview
      lastFp.copy(controls.target);
      updateUI();
      if (tr.out.goal) history.replaceState(null, '', '#' + tr.out.goal.id);
      else { history.replaceState(null, '', location.pathname + location.search); api.onFocus && api.onFocus(null); }
    }
  }
  camera.updateProjectionMatrix();
  if (tr.phase === 'approach') camera.near = clamp(camera.position.distanceTo(tr.portalPos) * 0.008, 1e-3, 0.5);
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
  txt.textContent = 'Painting Nibiru’s lands and weather…';
  await new Promise((go) => setTimeout(go, 30));
  nibSkin = dressNibiru(renderer, byId.nibiru, byId.nibiru.def.radius);
  txt.textContent = 'Shaping the other worlds of Nibiru…';
  await new Promise((go) => setTimeout(go, 30));
  nibWorlds = dressWorlds(renderer, byId);
  buildCivilization();
  buildDock();
  applyScale();
  epochs = createEpochs({ byId, solRoot, backdrop, labels: $('#labels'), isSol: () => realm === 'sol', camera, dom: renderer.domElement });
  api.setPins = (p) => epochs.setPins(p);
  api.setLanding = (p) => epochs.setLanding(p);
  api.lab = epochs.lab;
  api.setRoutes = (r) => epochs.setRoutes(r);
  api.setCountry = (c) => epochs.setCountry(c);
  api.countryAt = (lat, lon) => epochs.countryAt(lat, lon);
  api.geoReady = epochs.geoReady;
  // swing the camera round so a place on the Earth faces us; span (degrees) pulls back to fit a long journey
  api.aimEarth = (lat, lon, span = 0) => {
    const dir = epochs.worldDir(lat, lon, new THREE.Vector3());
    let dist = camera.position.distanceTo(controls.target);
    if (span) dist = Math.max(dist, byId.earth.r * (2.2 + span / 28));
    camera.position.copy(controls.target).addScaledVector(dir, dist); controls.update();
  };
  // a tap (not a drag) on the Earth reports the country under it to the time machine
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || !api.earthClick || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 500) return;
    const hit = epochs.pick(e);
    if (hit) api.earthClick(hit);
  });
  api.earthStage = () => epochs.stageOf(E);
  api.body = (id) => byId[id];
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
    if (!isNaN(ms)) { E = (ms - J2000) / 864e5; T = physT(E); }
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
  warp.compile();
  // draw the other side once as well, so that nothing has to be prepared in the middle of a trip
  camera.position.copy(galaxy.position).addScaledVector(new THREE.Vector3(0.25, 0.55, 0.8).normalize(), 5400);
  camera.lookAt(galaxy.position);
  composer.render();
  camera.position.copy(byId.returngate.holder.position).multiplyScalar(0.8);
  camera.lookAt(0, 0, 0);
  composer.render();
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

// The lab's models are the long wait when you first go in, so fetch them quietly while the solar system is being looked at.
addEventListener('load', () => setTimeout(async () => {
  const net = navigator.connection;
  if (net && (net.saveData || /2g/.test(net.effectiveType || ''))) return;
  const names = ['player', 'lab', 'lab-officer', 'time-machine', 'gear_pack', 'gear_rifle', 'gear_pistol', 'ship-cruiser', 'ship-courier'];
  try { const id = JSON.parse(localStorage.getItem('lab-look'))?.char; if (id && /^[a-z-]+$/.test(id)) names.push(`characters/${id}`); } catch (e) { /* no character yet */ }
  for (const n of names) { try { await (await fetch(`models/${n}.glb.gz`, { priority: 'low' })).arrayBuffer(); } catch (e) { return; } }
}, 3500));
