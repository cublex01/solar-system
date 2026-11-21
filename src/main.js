import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ROOTS, DOCK_IDS, KIND_LABEL } from './data.js';
import { FACTS } from './facts.js';
import { buildTextures, makeRingTexture, makeGlowTexture } from './textures.js';
import { noise3 } from './noise.js';
import { initTools, earthClock } from './ui.js';

const $ = (s) => document.querySelector(s);
const DEG = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);
const SPEEDS = [0.1, 0.5, 1, 2, 5, 10, 30, 100, 365, 1000, 3650];
const HOME_DIR = new THREE.Vector3(0, 0.46, 0.89).normalize();
const clamp = THREE.MathUtils.clamp;
const lerpLog = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : Math.exp(Math.log(a) * (1 - k) + Math.log(b) * k));
const smooth = (t) => t * t * (3 - 2 * t);
const AU_UNITS = 149.6; // 1 AU in "true" units (1 unit = 1 million km)
const BELT_TRUE_RATIO = { asteroid: 404 / 44, kuiper: 6000 / 166 };

// ---------- state ----------
let speedIdx = 4;
let paused = false;
let T = (Date.now() - J2000) / 864e5; // days since J2000
let focus = null;
let flight = null;
let showOrbits = true, showLabels = true, showBelts = true;
let kRaw = 0, kDir = 0, kScale = 0; // 0 = compressed "visual" scale, 1 = true scale
let TEX, wantShot = false;
const all = [];
const byId = {};
const hits = [];
const lastFp = new THREE.Vector3();
const api = { all, byId };

// ---------- renderer ----------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 150000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.rotateSpeed = 0.6;
controls.zoomSpeed = 0.9;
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

function resize() {
  const w = innerWidth, h = innerHeight;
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
  M = ((M + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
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

function patchNightLights(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       vec3 sunV = normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition);
       float dayAmt = smoothstep(-0.08, 0.2, dot(normalize(normal), sunV));
       totalEmissiveRadiance *= (1.0 - dayAmt);`
    );
  };
}

// ---------- scene content ----------
const wp = new THREE.Vector3();
const unitHitGeo = new THREE.SphereGeometry(1, 8, 6);
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
let dotTex;
let glowSprites = [];
let asteroidGroup, asteroids, asteroidDust, kuiper, beltGroup, backdrop;
let prominences = [];

function attachCommon(b, { hit = true, label = true, marker = true } = {}) {
  const def = b.def;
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

function build(def, parent) {
  if (def.kind === 'craft' || def.kind === 'comet' || def.kind === 'region') return buildSpecial(def, parent);
  const b = { def, parent, children: [], id: def.id };
  def.M0 = def.M0 ?? ((def.L0 ?? Math.random() * 360) - (def.peri || 0));
  b.rTrue = FACTS[def.id].r / 1e6;
  b.aTrue = FACTS[def.id].a / 1e6;
  b.r = def.radius;
  b.a = def.a || 0;
  b.pivot = new THREE.Group();
  b.pivot.rotation.order = 'YXZ';
  b.pivot.rotation.set((def.incl || 0) * DEG, (def.node || 0) * DEG, 0);
  (parent ? parent.holder : scene).add(b.pivot);
  b.holder = new THREE.Group();
  b.pivot.add(b.holder);
  b.tilt = new THREE.Group();
  b.tilt.rotation.z = (def.tilt || 0) * DEG;
  b.holder.add(b.tilt);

  const r = def.radius;
  const tx = TEX[def.tex];
  const geo = new THREE.SphereGeometry(r, r >= 1 ? 96 : 48, r >= 1 ? 64 : 32);
  let mat;
  if (def.kind === 'star') {
    mat = new THREE.MeshBasicMaterial({ map: tx.map, color: new THREE.Color(1.7, 1.5, 1.3) });
  } else {
    mat = new THREE.MeshStandardMaterial({ map: tx.map, bumpMap: tx.bump || null, bumpScale: def.bump ?? 1, roughness: 0.92, metalness: 0 });
    if (tx.lights) {
      mat.emissiveMap = tx.lights;
      mat.emissive = new THREE.Color(1, 1, 1);
      mat.emissiveIntensity = 1.6;
      patchNightLights(mat);
    }
  }
  b.mesh = new THREE.Mesh(geo, mat);
  b.tilt.add(b.mesh);

  if (def.clouds) {
    b.clouds = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.012, 96, 64),
      new THREE.MeshStandardMaterial({ map: TEX.earthClouds.map, transparent: true, roughness: 1, depthWrite: false })
    );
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
    const ring = new THREE.Mesh(
      rg,
      new THREE.MeshStandardMaterial({ map: makeRingTexture(type), transparent: true, side: THREE.DoubleSide, roughness: 1, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    b.tilt.add(ring);
  }

  if (def.a) {
    const pts = [];
    const v = new THREE.Vector3();
    for (let i = 0; i <= 256; i++) pts.push(posOnOrbit(def, (i / 256) * Math.PI * 2, v, def.a).clone());
    b.line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: def.color, transparent: true, opacity: parent ? 0.35 : 0.22, depthWrite: false })
    );
    b.pivot.add(b.line);
  }

  attachCommon(b);
  (def.moons || []).forEach((m) => b.children.push(build(m, b)));
  return b;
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
  }
  return g;
}

function makeTail(color, n, spread, size) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const s = Math.pow(Math.random(), 1.6);
    const sp = spread * s;
    pos.set([(Math.random() - 0.5) * sp, (Math.random() - 0.5) * sp, s], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
}

function buildSpecial(def, parent) {
  const b = { def, parent, children: [], id: def.id, special: true };
  b.pivot = new THREE.Group();
  b.pivot.rotation.order = 'YXZ';
  if (def.incl) b.pivot.rotation.x = def.incl * DEG;
  (parent ? (def.attach === 'tilt' ? parent.tilt : parent.holder) : scene).add(b.pivot);
  b.holder = new THREE.Group();
  b.pivot.add(b.holder);
  b.tilt = new THREE.Group();
  b.holder.add(b.tilt);
  b.rTrue = def.rTrue ?? 1;
  b.r = def.radius;
  b.phase = Math.random() * 6;

  if (def.kind === 'craft') {
    b.tilt.add(makeCraftModel(def));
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
    b.tilt.add(new THREE.Mesh(new THREE.IcosahedronGeometry(def.radius, 2), new THREE.MeshStandardMaterial({ map: TEX.rockmoon.map, color: 0x9a9088, roughness: 1, flatShading: true })));
    b.tail = new THREE.Group();
    b.dust = makeTail(0xffe9c8, 2600, 0.22, 1.7);
    b.ion = makeTail(0x7ec8ff, 1400, 0.06, 1.4);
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

  if (def.kind === 'region') attachCommon(b, { hit: false, label: false, marker: false });
  else attachCommon(b);
  return b;
}

function buildSun(b) {
  scene.add(new THREE.PointLight(0xfff0dc, 3.1, 0, 0));
  scene.add(new THREE.AmbientLight(0x6b7fb5, 0.3));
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
    const idx = a.mesh.geometry.index;
    if (idx) a.mesh.geometry.setDrawRange(0, Math.max(0, Math.floor(grow * 36)) * 6 * 6);
  }
}

function makeStars(n, size, opacity) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 3500;
    pos.set([R * s * Math.cos(a), R * u, R * s * Math.sin(a)], i * 3);
    const t = Math.random();
    c.setRGB(0.7 + 0.3 * t, 0.8 + 0.1 * t, 1 - 0.35 * t).multiplyScalar(0.35 + 0.65 * Math.pow(Math.random(), 2));
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, transparent: true, opacity, depthWrite: false }));
  p.frustumCulled = false;
  return p;
}

function buildBackdrop() {
  backdrop = new THREE.Group();
  backdrop.add(makeStars(7000, 1.3, 0.9), makeStars(500, 2.4, 1));
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(4200, 48, 32),
    new THREE.MeshBasicMaterial({ map: TEX.sky.map, side: THREE.BackSide, depthWrite: false, color: new THREE.Color(0.75, 0.8, 0.95) })
  );
  sky.rotation.set(0.5, 0.3, 0.35);
  sky.frustumCulled = false;
  backdrop.add(sky);
  scene.add(backdrop);
}

function buildBelts() {
  beltGroup = new THREE.Group();
  scene.add(beltGroup);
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
  asteroidDust.frustumCulled = false;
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
  focusOn(focus, 3.4, true);
}

// ---------- camera flights ----------
const tmpV = new THREE.Vector3();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function startFlight(toDir, toDist, dur) {
  const fromDir = camera.position.clone().sub(controls.target);
  const fromDist = Math.max(fromDir.length(), 1e-9);
  fromDir.normalize();
  flight = {
    t: 0, dur,
    fromT: controls.target.clone(), fromDir, fromDist, toDir, toDist,
    q: new THREE.Quaternion().setFromUnitVectors(fromDir, toDir),
  };
}

function viewDist(b, k) {
  const d = b.def;
  if (d.kind === 'region') return d.view * lerpLog(1, BELT_TRUE_RATIO[d.belt], k);
  return d.view * (lerpLog(d.radius, b.rTrue, k) / d.radius);
}

function focusOn(b, dur = 2.4, fromTour = false) {
  if (!fromTour && api.stopTour) api.stopTour();
  focus = b;
  let dir, dist;
  if (b) {
    b.holder.getWorldPosition(tmpV);
    if (b.def.kind === 'region') dir = new THREE.Vector3(0.1, 0.9, 0.45).normalize();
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
    dist = lerpLog(330, 9500, kDir);
    history.replaceState(null, '', location.pathname + location.search);
  }
  startFlight(dir, dist, dur);
  updateUI();
  api.onFocus && api.onFocus(b);
}

function updateCamera(dt) {
  const fp = focus ? focus.holder.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  controls.minDistance = focus ? focus.r * 1.25 : lerpLog(20, 400, kScale);
  controls.maxDistance = lerpLog(1500, 42000, kScale);
  if (flight) {
    flight.t += dt / flight.dur;
    const k = ease(Math.min(flight.t, 1));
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
}

// Slide the 3D view while the info panel is open so the focused world stays visible.
let viewShift = 0;
let shiftIsY = false;
function updateViewShift(dt) {
  const phone = innerWidth <= 760;
  const want = focus ? (phone ? innerHeight * 0.2 : 195) : 0;
  if (viewShift === want && shiftIsY === phone) return;
  viewShift += (want - viewShift) * (1 - Math.exp(-dt * 5));
  if (Math.abs(want - viewShift) < 0.3) viewShift = want;
  shiftIsY = phone;
  if (viewShift === 0) camera.clearViewOffset();
  else camera.setViewOffset(innerWidth, innerHeight, phone ? 0 : viewShift, phone ? viewShift : 0, innerWidth, innerHeight);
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
  for (const id of DOCK_IDS) {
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

function updateUI() {
  dock.querySelectorAll('.chip').forEach((c) => {
    const id = c.dataset.id;
    const on = focus ? id === focus.id || (focus.def.kind === 'moon' && id === focus.parent.id) : id === 'home';
    c.classList.toggle('active', on);
  });
  all.forEach((b) => b.label && b.label.classList.toggle('active', b === focus));
  const act = dock.querySelector('.chip.active');
  if (act) act.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  if (!focus) {
    panel.classList.add('hidden');
    return;
  }
  const d = focus.def;
  const sat = (d.kind === 'moon' || (d.kind === 'craft' && focus.parent)) && focus.parent;
  const mixed = focus.children.some((c) => c.def.kind === 'craft');
  const kids = focus.children.length
    ? `<h3>${mixed ? 'Moons &amp; spacecraft' : focus.children.length === 1 ? 'Moon' : 'Moons'} shown here</h3><div class="moons">${focus.children
        .map((c) => `<button data-id="${c.id}" style="--c:${c.def.color}"><i></i>${c.def.name}</button>`)
        .join('')}</div>`
    : '';
  const parentBtn = sat
    ? `<h3>${d.kind === 'moon' ? 'Orbits' : 'Near'}</h3><div class="moons"><button class="parent-btn" data-id="${focus.parent.id}" style="--c:${focus.parent.def.color}"><i></i>${focus.parent.def.name}</button></div>`
    : '';
  const canCompare = !!FACTS[focus.id];
  panel.style.setProperty('--accent', d.color);
  panel.innerHTML = `
    <div class="p-top">
      <div class="kind">${KIND_LABEL[d.kind]}${sat ? ' · ' + focus.parent.def.name : ''}</div>
      <div class="p-nav">
        <button data-act="listen" aria-label="Read aloud" title="Read aloud"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>
        ${canCompare ? '<button data-act="compare" aria-label="Compare" title="Compare with another world"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg></button>' : ''}
        ${sat ? '' : '<button data-nav="-1" aria-label="Previous" title="Previous (←)">‹</button><button data-nav="1" aria-label="Next" title="Next (→)">›</button>'}
        <button data-nav="0" aria-label="Close" title="Close (Esc)">×</button>
      </div>
    </div>
    <h2>${d.name}</h2>
    <p class="tag">${d.tagline}</p>
    <div class="stats">${d.stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <div id="live" class="live"></div>
    <h3>About</h3>
    <p class="about">${d.about}</p>
    <div class="fact"><span>Did you know?</span>${d.fact}</div>
    ${kids}${parentBtn}`;
  panel.scrollTop = 0;
  panel.classList.remove('hidden');
  updateLive();
}

panel.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.id) return focusOn(byId[btn.dataset.id]);
  if (btn.dataset.act === 'listen') return focus && api.listen && api.listen(focus);
  if (btn.dataset.act === 'compare') return api.openCompare && api.openCompare(focus.id);
  if (btn.dataset.nav !== undefined) {
    const n = Number(btn.dataset.nav);
    if (n === 0) return focusOn(null);
    stepFocus(n);
  }
});

function stepFocus(n) {
  const ids = DOCK_IDS.filter((x) => x !== '|' && byId[x]);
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
  $('#speedLabel').textContent = paused ? 'Paused' : speedText(SPEEDS[speedIdx]);
}
function setSpeed(d) {
  speedIdx = Math.max(0, Math.min(SPEEDS.length - 1, speedIdx + d));
  paused = false;
  updateTimeUI();
}
$('#btnSlower').onclick = () => setSpeed(-1);
$('#btnFaster').onclick = () => setSpeed(1);
playBtn.onclick = () => { paused = !paused; updateTimeUI(); };
$('#btnNow').onclick = () => { T = (Date.now() - J2000) / 864e5; };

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
api.registerToggle = registerToggle;
api.setToggle = setToggle;
api.focusOn = focusOn;
api.getFocus = () => focus;
api.screenshot = () => { wantShot = true; };

addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') { e.preventDefault(); paused = !paused; updateTimeUI(); }
  else if (e.key === ']' || e.key === '+' || e.key === '=') setSpeed(1);
  else if (e.key === '[' || e.key === '-') setSpeed(-1);
  else if (e.key === 'Escape' || e.key === 'h') focusOn(null);
  else if (e.key === 'ArrowRight') stepFocus(1);
  else if (e.key === 'ArrowLeft') stepFocus(-1);
  else if (e.key === 'o') setToggle('orbits', !toggles.orbits.v);
  else if (e.key === 'l') setToggle('labels', !toggles.labels.v);
  else if (e.key === 'b') setToggle('belts', !toggles.belts.v);
  else if (e.key === 's') setToggle('scale', !toggles.scale.v);
});

// picking
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null;
function moonShown(b) {
  return !!focus && (focus === b || focus === b.parent || (focus.parent && focus.parent === b.parent));
}
function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const list = ray.intersectObjects(hits, false);
  for (const h of list) {
    const b = h.object.userData.b;
    if (!b.holder.visible) continue;
    if (!b.parent || moonShown(b)) return b;
  }
  return null;
}
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 600;
  down = null;
  if (moved < 6 && quick) {
    const b = pick(e);
    if (b && b !== focus) focusOn(b);
  }
});
let hoverT = 0;
canvas.addEventListener('pointermove', (e) => {
  const now = performance.now();
  if (now - hoverT < 60 || e.buttons) return;
  hoverT = now;
  canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
});

// ---------- per-frame updates ----------
const proj = new THREE.Vector3();
const tanHalf = () => Math.tan((camera.fov * DEG) / 2);
function updateLabels() {
  const w = innerWidth, h = innerHeight, th = tanHalf();
  for (const b of all) {
    if (b.def.kind === 'region') continue;
    const shown = !b.parent || moonShown(b);
    if (!b.holder.visible) {
      if (b.label) b.label.style.display = 'none';
      if (b.marker) b.marker.visible = false;
      continue;
    }
    b.holder.getWorldPosition(wp);
    const dist = Math.max(camera.position.distanceTo(wp), 1e-12);
    const rpx = (b.r / (dist * th)) * (h / 2);
    // keep the click target at least ~15px wide so tiny or distant bodies stay clickable
    if (b.hit) b.hit.scale.setScalar(Math.max(b.r * 1.15, (dist * th * 15) / (h / 2)));
    if (b.marker) {
      b.marker.visible = shown && b !== focus;
      b.marker.material.opacity = clamp(1 - rpx / 6, 0, 1) * 0.95;
    }
    const vis = showLabels && shown && b !== focus;
    if (!vis) { b.label.style.display = 'none'; continue; }
    proj.copy(wp).project(camera);
    if (proj.z > 1 || Math.abs(proj.x) > 1.15 || Math.abs(proj.y) > 1.15) { b.label.style.display = 'none'; continue; }
    if (rpx > h * 0.55) { b.label.style.display = 'none'; continue; }
    const x = (proj.x * 0.5 + 0.5) * w;
    const y = (-proj.y * 0.5 + 0.5) * h + Math.min(rpx, 90) + 9;
    b.label.style.display = 'flex';
    b.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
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
function updateSpecial(b, dt, speed) {
  const d = b.def;
  if (d.kind === 'craft') {
    if (d.model === 'voyager') {
      const au = voyagerAU(d, T);
      const on = au != null;
      b.holder.visible = on;
      b.trail.visible = on && showOrbits;
      if (on) {
        voyagerDir(d, T, b.holder.position).multiplyScalar(mapR(au));
        updateTrail(b);
        b.tilt.rotation.y += 0.5 * dt;
      }
    } else if (d.id === 'iss') {
      if (!paused) b.phase += clamp((2 * Math.PI * speed) / d.period, -0.9, 0.9) * dt;
      b.holder.position.set(Math.cos(b.phase) * b.a, 0, -Math.sin(b.phase) * b.a);
      b.tilt.rotation.y = b.phase + Math.PI / 2;
    } else if (d.id === 'jwst') {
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
    b.dust.material.opacity = clamp(act, 0, 0.85);
    b.ion.material.opacity = clamp(act * 1.1, 0, 0.9);
    b.coma.material.opacity = clamp(act * 0.6, 0.12, 0.7);
    b.tilt.rotation.y += 0.4 * dt;
    if (b.line) b.line.visible = showOrbits;
  }
}

function updateBodies(dt) {
  const speed = SPEEDS[speedIdx];
  for (const b of all) {
    const d = b.def;
    if (b.special) { if (d.kind !== 'region') updateSpecial(b, dt, speed); continue; }
    if (d.a) {
      const E = solveKepler(meanAnomaly(d, T), d.e || 0);
      posOnOrbit(d, E, b.holder.position, b.a);
    }
    if (d.kind === 'moon') {
      b.mesh.rotation.y = meanAnomaly(d, T) + (d.peri || 0) * DEG; // tidally locked
    } else if (!paused) {
      const rate = clamp((2 * Math.PI * speed) / d.rotDays, -1.2, 1.2);
      b.mesh.rotation.y += rate * dt;
      if (b.clouds) b.clouds.rotation.y += rate * dt * 1.08;
    }
    if (b.line) {
      const isMoon = d.kind === 'moon';
      b.line.visible = showOrbits && (!isMoon || moonShown(b));
      const on = focus === b || (focus && focus.parent === b);
      b.line.material.opacity = on ? 0.7 : isMoon ? 0.4 : d.kind === 'dwarf' ? 0.13 : 0.22;
    }
  }
  // craft orbit lines (ISS) follow the same rule as moon orbits
  const iss = byId.iss;
  if (iss) iss.line.visible = showOrbits && moonShown(iss);
  if (asteroidGroup) {
    asteroidGroup.rotation.y = -T * ((2 * Math.PI) / 1682);
    kuiper.rotation.y = -T * ((2 * Math.PI) / 110000);
  }
}

function updateDate() {
  const d = new Date(J2000 + T * 864e5);
  $('#dateLabel').textContent = isNaN(d) ? '—' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

let last = performance.now();
let t0 = 0;
let frameN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  t0 += dt;
  if (kRaw !== kDir) {
    kRaw = kDir > kRaw ? Math.min(kDir, kRaw + dt / 3.4) : Math.max(kDir, kRaw - dt / 3.4);
    kScale = smooth(kRaw);
    applyScale();
  }
  T += paused ? 0 : SPEEDS[speedIdx] * dt;
  updateBodies(dt);
  updateCamera(dt);
  updateViewShift(dt);
  controls.update();
  backdrop.position.copy(camera.position);
  // adapt the near plane to how close we are to the target (needed for true-scale zooms)
  const nd = clamp(camera.position.distanceTo(controls.target) * 0.008, 1e-8, 0.5);
  if (Math.abs(nd - camera.near) / camera.near > 0.05) { camera.near = nd; camera.updateProjectionMatrix(); }
  updateLabels();
  updateProminences(dt);
  const sunS = byId.sun.r / 8;
  const pulse = 1 + 0.025 * Math.sin(t0 * 1.3);
  glowSprites.forEach((g) => g.s.scale.setScalar(g.size * pulse * sunS));
  if (++frameN % 6 === 0) updateDate();
  composer.render();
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

// ---------- boot ----------
async function boot() {
  const bar = $('#barFill'), txt = $('#loaderText');
  TEX = await buildTextures((p, label) => {
    bar.style.width = Math.round(p * 100) + '%';
    txt.textContent = label + '…';
  });
  console.info(`[solar] textures ready after ${Math.round(performance.now())} ms`);
  dotTex = makeGlowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
  buildBackdrop();
  ROOTS.forEach((d) => build(d, null));
  buildSun(byId.sun);
  buildBelts();
  buildDock();
  applyScale();
  updateTimeUI();
  updateDate();

  registerToggle('orbits', true, (v) => { showOrbits = v; });
  registerToggle('labels', true, (v) => { showLabels = v; });
  registerToggle('belts', true, (v) => { showBelts = v; beltGroup.visible = v; });
  registerToggle('scale', false, (v) => setTrueScale(v));
  initTools(api);

  camera.position.copy(HOME_DIR).multiplyScalar(1300);
  controls.target.set(0, 0, 0);
  startFlight(HOME_DIR.clone(), 330, 5.5);
  updateUI();

  $('#loader').classList.add('done');
  requestAnimationFrame((t) => { last = t; frame(t); });
  setInterval(updateLive, 400);
  setTimeout(() => $('#hint').classList.add('gone'), 9000);

  const fromHash = location.hash.slice(1);
  if (byId[fromHash]) setTimeout(() => focusOn(byId[fromHash]), 1200);
}
addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (byId[id] && byId[id] !== focus) focusOn(byId[id]);
});
boot().catch((err) => {
  console.error(err);
  $('#loaderText').textContent = 'Something went wrong: ' + err.message;
});
