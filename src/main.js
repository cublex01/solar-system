import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ROOTS, KIND_LABEL } from './data.js';
import { buildTextures, makeRingTexture, makeGlowTexture } from './textures.js';
import { noise3 } from './noise.js';

const $ = (s) => document.querySelector(s);
const DEG = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);
const SPEEDS = [0.1, 0.5, 1, 2, 5, 10, 30, 100, 365, 1000, 3650];
const HOME_DIR = new THREE.Vector3(0, 0.46, 0.89).normalize();
const HOME_DIST = 330;

// ---------- state ----------
let speedIdx = 4;
let paused = false;
let T = (Date.now() - J2000) / 864e5; // days since J2000
let focus = null;
let flight = null;
let showOrbits = true, showLabels = true, showBelts = true;
let TEX;
const all = [];
const byId = {};
const hits = [];
const lastFp = new THREE.Vector3();

// ---------- renderer ----------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 9000);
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
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 5; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}
function posOnOrbit(def, E, out) {
  const e = def.e || 0;
  const x = def.a * (Math.cos(E) - e);
  const z = -def.a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = (def.peri || 0) * DEG;
  return out.set(x * Math.cos(w) + z * Math.sin(w), 0, -x * Math.sin(w) + z * Math.cos(w));
}
function meanAnomaly(def, t) {
  return (def.M0 + (360 * t) / def.period) * DEG;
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
let glowSprites = [];
let asteroids, kuiper, beltGroup;

function build(def, parent) {
  const b = { def, parent, children: [], id: def.id };
  def.M0 = def.M0 ?? ((def.L0 ?? Math.random() * 360) - (def.peri || 0));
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
    mat = new THREE.MeshStandardMaterial({
      map: tx.map,
      bumpMap: tx.bump || null,
      bumpScale: def.bump ?? 1,
      roughness: 0.92,
      metalness: 0,
    });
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
    b.holder.add(new THREE.Mesh(new THREE.SphereGeometry(r * (def.atmos.scale || 1.05), 64, 48), atmosphereMaterial(def.atmos)));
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

  // invisible, slightly oversized hit target so small bodies are easy to click
  b.hit = new THREE.Mesh(
    new THREE.SphereGeometry(Math.max(r * 1.15, def.kind === 'moon' ? 0.5 : 1.1), 8, 6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  b.hit.userData.b = b;
  b.holder.add(b.hit);
  hits.push(b.hit);

  // orbit line
  if (def.a) {
    const pts = [];
    const v = new THREE.Vector3();
    for (let i = 0; i <= 256; i++) pts.push(posOnOrbit(def, (i / 256) * Math.PI * 2, v).clone());
    b.line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: def.color, transparent: true, opacity: parent ? 0.35 : 0.22, depthWrite: false })
    );
    b.pivot.add(b.line);
  }

  // label
  b.label = document.createElement('button');
  b.label.className = 'label ' + def.kind;
  b.label.innerHTML = `<i style="background:${def.color};color:${def.color}"></i>${def.name}`;
  b.label.addEventListener('click', () => focusOn(b));
  $('#labels').appendChild(b.label);

  all.push(b);
  byId[def.id] = b;
  (def.moons || []).forEach((m) => b.children.push(build(m, b)));
  return b;
}

function buildSun(b) {
  const light = new THREE.PointLight(0xfff0dc, 3.1, 0, 0);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0x6b7fb5, 0.3));
  const glow1 = makeGlowTexture([[0, 'rgba(255,236,170,1)'], [0.16, 'rgba(255,190,90,0.6)'], [0.45, 'rgba(255,120,30,0.14)'], [1, 'rgba(0,0,0,0)']]);
  const glow2 = makeGlowTexture([[0, 'rgba(255,200,120,0.5)'], [0.3, 'rgba(255,140,50,0.12)'], [1, 'rgba(0,0,0,0)']]);
  const mk = (tex, size, op) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
    s.scale.setScalar(size);
    b.holder.add(s);
    glowSprites.push({ s, size, op });
  };
  mk(glow1, 34, 1);
  mk(glow2, 110, 0.38);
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
  return new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, transparent: true, opacity, depthWrite: false }));
}

function buildBackdrop() {
  scene.add(makeStars(7000, 1.3, 0.9), makeStars(500, 2.4, 1));
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(4200, 48, 32),
    new THREE.MeshBasicMaterial({ map: TEX.sky.map, side: THREE.BackSide, depthWrite: false, color: new THREE.Color(0.75, 0.8, 0.95) })
  );
  sky.rotation.set(0.5, 0.3, 0.35);
  scene.add(sky);
}

function buildBelts() {
  beltGroup = new THREE.Group();
  scene.add(beltGroup);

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
  for (let i = 0; i < COUNT; i++) {
    const rr = 44 + (Math.random() + Math.random() - 1) * 6.5;
    const a = Math.random() * Math.PI * 2;
    pos.set(Math.cos(a) * rr, (Math.random() + Math.random() - 1) * 1.5, -Math.sin(a) * rr);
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
  beltGroup.add(asteroids);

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
  beltGroup.add(kuiper);
}

// ---------- camera flights ----------
const tmpV = new THREE.Vector3();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function startFlight(toDir, toDist, dur) {
  const fromDir = camera.position.clone().sub(controls.target);
  const fromDist = fromDir.length();
  fromDir.normalize();
  flight = {
    t: 0, dur,
    fromT: controls.target.clone(), fromDir, fromDist, toDir, toDist,
    q: new THREE.Quaternion().setFromUnitVectors(fromDir, toDir),
  };
}

function focusOn(b, dur = 2.4) {
  focus = b;
  let dir, dist;
  if (b) {
    b.holder.getWorldPosition(tmpV);
    dir = tmpV.lengthSq() < 1 ? new THREE.Vector3(0.3, 0.25, 1) : tmpV.clone().normalize().negate();
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.95);
    dir.y += 0.3;
    dir.normalize();
    dist = b.def.view * (camera.aspect < 0.8 ? 1.6 : 1);
    controls.minDistance = b.def.radius * 1.25;
    history.replaceState(null, '', '#' + b.id);
  } else {
    dir = HOME_DIR.clone();
    dist = HOME_DIST;
    controls.minDistance = 20;
    history.replaceState(null, '', location.pathname + location.search);
  }
  startFlight(dir, dist, dur);
  updateUI();
}

function updateCamera(dt) {
  const fp = focus ? focus.holder.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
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

// Slide the 3D view left while the info panel is open so the focused world stays visible.
let viewShift = 0; // horizontal (desktop) or vertical (phone) shift in px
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
const ORDER = ROOTS.map((d) => d.id);

function buildDock() {
  dock.innerHTML = '';
  const add = (html, cls, fn, title) => {
    const el = document.createElement('button');
    el.className = cls;
    el.innerHTML = html;
    if (title) el.title = title;
    el.onclick = fn;
    dock.appendChild(el);
    return el;
  };
  add('<i style="--c:#ffffff"></i>Overview', 'chip', () => focusOn(null), 'Back to overview (Esc)').dataset.id = 'home';
  const sep = () => { const s = document.createElement('span'); s.className = 'sep'; dock.appendChild(s); };
  sep();
  ROOTS.forEach((d, i) => {
    if (d.kind === 'dwarf' && ROOTS[i - 1].kind !== 'dwarf') sep();
    const el = add(`<i style="--c:${d.color}"></i>${d.name}`, 'chip', () => focusOn(byId[d.id]));
    el.dataset.id = d.id;
    el.style.setProperty('--c', d.color);
  });
}

function updateUI() {
  dock.querySelectorAll('.chip').forEach((c) => {
    const rootId = focus ? (focus.parent || focus).id : 'home';
    c.classList.toggle('active', c.dataset.id === rootId);
  });
  all.forEach((b) => b.label.classList.toggle('active', b === focus));
  const act = dock.querySelector('.chip.active');
  if (act) act.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  if (!focus) {
    panel.classList.add('hidden');
    return;
  }
  const d = focus.def;
  const isMoon = d.kind === 'moon';
  panel.style.setProperty('--accent', d.color);
  const kids = focus.children.length
    ? `<h3>${focus.children.length === 1 ? 'Moon' : 'Moons'} shown here</h3><div class="moons">${focus.children
        .map((c) => `<button data-id="${c.id}" style="--c:${c.def.color}"><i></i>${c.def.name}</button>`)
        .join('')}</div>`
    : '';
  const parentBtn = isMoon
    ? `<h3>Orbits</h3><div class="moons"><button class="parent-btn" data-id="${focus.parent.id}" style="--c:${focus.parent.def.color}"><i></i>${focus.parent.def.name}</button></div>`
    : '';
  panel.innerHTML = `
    <div class="p-top">
      <div class="kind">${KIND_LABEL[d.kind]}${isMoon ? ' of ' + focus.parent.def.name : ''}</div>
      <div class="p-nav">
        ${isMoon ? '' : '<button data-nav="-1" aria-label="Previous" title="Previous (←)">‹</button><button data-nav="1" aria-label="Next" title="Next (→)">›</button>'}
        <button data-nav="0" aria-label="Close" title="Close (Esc)">×</button>
      </div>
    </div>
    <h2>${d.name}</h2>
    <p class="tag">${d.tagline}</p>
    <div class="stats">${d.stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <h3>About</h3>
    <p class="about">${d.about}</p>
    <div class="fact"><span>Did you know?</span>${d.fact}</div>
    ${kids}${parentBtn}`;
  panel.scrollTop = 0;
  panel.classList.remove('hidden');
}

panel.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.id) return focusOn(byId[btn.dataset.id]);
  if (btn.dataset.nav !== undefined) {
    const n = Number(btn.dataset.nav);
    if (n === 0) return focusOn(null);
    stepFocus(n);
  }
});

function stepFocus(n) {
  const root = focus ? (focus.parent || focus) : null;
  const i = root ? ORDER.indexOf(root.id) : -1;
  const next = ORDER[(i + n + ORDER.length) % ORDER.length];
  focusOn(byId[next]);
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

function toggle(id, get, set, after) {
  const el = $(id);
  const apply = () => { el.classList.toggle('on', get()); after && after(); };
  el.onclick = () => { set(!get()); apply(); };
  return () => { set(!get()); apply(); };
}
const togOrbits = toggle('#tgOrbits', () => showOrbits, (v) => (showOrbits = v));
const togLabels = toggle('#tgLabels', () => showLabels, (v) => (showLabels = v));
const togBelts = toggle('#tgBelts', () => showBelts, (v) => { showBelts = v; beltGroup.visible = v; });

addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.code === 'Space') { e.preventDefault(); paused = !paused; updateTimeUI(); }
  else if (e.key === ']' || e.key === '+' || e.key === '=') setSpeed(1);
  else if (e.key === '[' || e.key === '-') setSpeed(-1);
  else if (e.key === 'Escape' || e.key === 'h') focusOn(null);
  else if (e.key === 'ArrowRight') stepFocus(1);
  else if (e.key === 'ArrowLeft') stepFocus(-1);
  else if (e.key === 'o') togOrbits();
  else if (e.key === 'l') togLabels();
  else if (e.key === 'b') togBelts();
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
    const vis = showLabels && (!b.parent || moonShown(b)) && b !== focus;
    if (!vis) { b.label.style.display = 'none'; continue; }
    b.holder.getWorldPosition(wp);
    const dist = camera.position.distanceTo(wp);
    proj.copy(wp).project(camera);
    if (proj.z > 1 || Math.abs(proj.x) > 1.15 || Math.abs(proj.y) > 1.15) { b.label.style.display = 'none'; continue; }
    const rpx = (b.def.radius / (dist * th)) * (h / 2);
    if (rpx > h * 0.55) { b.label.style.display = 'none'; continue; }
    const x = (proj.x * 0.5 + 0.5) * w;
    const y = (-proj.y * 0.5 + 0.5) * h + Math.min(rpx, 90) + 8;
    b.label.style.display = 'flex';
    b.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
  }
}

function updateBodies(dt, dtDays) {
  const speed = SPEEDS[speedIdx];
  for (const b of all) {
    const d = b.def;
    if (d.a) {
      const E = solveKepler(meanAnomaly(d, T), d.e || 0);
      posOnOrbit(d, E, b.holder.position);
    }
    if (d.kind === 'moon') {
      b.mesh.rotation.y = meanAnomaly(d, T) + (d.peri || 0) * DEG; // tidally locked
    } else if (!paused) {
      const rate = THREE.MathUtils.clamp((2 * Math.PI * speed) / d.rotDays, -1.2, 1.2);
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
  if (beltGroup) {
    asteroids.rotation.y = -T * ((2 * Math.PI) / 1682);
    kuiper.rotation.y = -T * ((2 * Math.PI) / 110000);
  }
}

function updateDate() {
  const d = new Date(J2000 + T * 864e5);
  $('#dateLabel').textContent = isNaN(d) ? '—' : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

let last = performance.now();
let t0 = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  t0 += dt;
  const dtDays = paused ? 0 : SPEEDS[speedIdx] * dt;
  T += dtDays;
  updateBodies(dt, dtDays);
  updateCamera(dt);
  updateViewShift(dt);
  controls.update();
  updateLabels();
  const pulse = 1 + 0.025 * Math.sin(t0 * 1.3);
  glowSprites.forEach((g) => g.s.scale.setScalar(g.size * pulse));
  if ((frame.n = (frame.n || 0) + 1) % 6 === 0) updateDate();
  composer.render();
}

// ---------- boot ----------
async function boot() {
  const bar = $('#barFill'), txt = $('#loaderText');
  TEX = await buildTextures((p, label) => {
    bar.style.width = Math.round(p * 100) + '%';
    txt.textContent = label + '…';
  });
  console.info(`[solar] textures ready after ${Math.round(performance.now())} ms`);
  buildBackdrop();
  ROOTS.forEach((d) => build(d, null));
  buildSun(byId.sun);
  buildBelts();
  buildDock();
  updateTimeUI();
  updateDate();

  camera.position.copy(HOME_DIR).multiplyScalar(1300);
  controls.target.set(0, 0, 0);
  startFlight(HOME_DIR.clone(), HOME_DIST, 5.5);
  updateUI();

  $('#loader').classList.add('done');
  requestAnimationFrame((t) => { last = t; frame(t); });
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
