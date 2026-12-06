// The Origins scenes. Each builder gets a context { scene, camera, sfx, veil } and returns update(p, t, dt):
// p = progress through the chapter (0..1), t = seconds. Everything is drawn in code.
import * as THREE from 'three';
import {
  clamp, sstep, lerp, ease, rng, col, glow, raySprite, puff, cloud, unitDir, skyDome, sea, terrain, forest, animal,
  glowMat, figure, column, planet, fbm2, softBeam, skin,
} from '../kit.js';
import { genesisSky, genesisSea, leafyForest, meadow, greatTree, river, bird, swimmer, splash, aura, blend, arc } from './genesis-look.js';
import { spaceSky, heavensVolume, geometricFloor, peak, springs, datePalm, crackedGround, mudPool, nearPath } from './quran-look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mix3 = (a, b, k) => a.clone().lerp(b, k);
const C = (h) => new THREE.Color(h);

function stars(scene, n = 1800, R = 300, tint = 0xffffff) {
  const r = rng(7);
  const s = cloud(n, (i, o) => { unitDir(r, o); const k = R * (0.8 + r() * 0.2); o.x *= k; o.y *= k; o.z *= k; const b = 0.5 + r() * 0.8; o.r = b; o.g = b; o.b = b; }, { size: 1.4, vc: true, color: tint });
  s.material.sizeAttenuation = false; s.material.size = 2.2;
  scene.add(s);
  return s;
}
function lights(scene, { sun = 0xfff0d8, ambient = 0x405070, k = 1 } = {}) {
  const a = new THREE.HemisphereLight(0xbfd8ff, 0x3a3020, 0.8 * k);
  const d = new THREE.DirectionalLight(sun, 2.2 * k);
  d.position.set(30, 40, -20);
  scene.add(a, d);
  return { a, d };
}
// the common "land, sea and sky" set for ground scenes
function world(c, o = {}) {
  const { scene } = c;
  if (c.bloom) { c.bloom.threshold = 1.15; c.bloom.strength = 0.45; } // bright daylight skies should not bloom into haze
  const sky = o.look ? genesisSky() : skyDome();
  const water = o.look ? genesisSea() : sea();
  scene.add(sky.mesh, water.mesh);
  const L = lights(scene);
  if (o.look) { L.f = new THREE.DirectionalLight(0xffe8d0, 0); L.f.position.set(12, 22, 40); scene.add(L.f); }
  const terr = o.land === false ? null : terrain({ mount: 1, ...(o.terrain || {}) });
  if (terr) scene.add(terr.mesh);
  scene.fog = new THREE.FogExp2(0x9ac0e8, 0.0075);
  const sunDir = V(0, 0.3, -1);
  const apply = (cam) => {
    sky.mesh.position.copy(cam.position);
    water.u.uCam.value.copy(cam.position);
  };
  // set the whole look from a time-of-day number (elevation of the sun, -1..1)
  const setSun = (dir, dayK, stars = 0) => {
    sunDir.copy(dir).normalize();
    sky.u.uSunDir.value.copy(sunDir); water.u.uSunDir.value.copy(sunDir);
    const dusk = clamp(1 - Math.abs(dir.y) * 3.2) * clamp(dayK * 4);
    const top = mix3(col(0x02040c), col(0x2a5fb0), dayK).lerp(col(0x4a3a72), dusk * 0.5);
    const mid = mix3(col(0x070a16), col(0x9cc4ee), dayK).lerp(col(0xff9a58), dusk * 0.75);
    sky.u.uTop.value.copy(top); sky.u.uMid.value.copy(mid); sky.u.uBot.value.copy(mid).multiplyScalar(0.6);
    sky.u.uSunCol.value.copy(col(0xffe2b0)).lerp(col(0xff8a3a), dusk).multiplyScalar(clamp(dayK * 3 + 0.2));
    sky.u.uStars.value = stars;
    water.u.uSky.value.copy(top).lerp(mid, 0.5); water.u.uHaze.value.copy(mid);
    water.u.uDeep.value.copy(mix3(col(0x010510), col(0x07304f), dayK));
    water.u.uSunCol.value.copy(sky.u.uSunCol.value);
    scene.fog.color.copy(mid);
    if (L.f) L.f.intensity = 1.05 * dayK;
    if (sky.u.uCloudLit) {
      sky.u.uCloudLit.value.copy(blend(0x161d33, 0xffffff, dayK * 1.25).lerp(col(0xffb98a), dusk * 0.8));
      sky.u.uCloudDark.value.copy(blend(0x060914, 0x8ba4c8, dayK * 1.25).lerp(col(0x7a4a6a), dusk * 0.75));
    }
    L.d.position.copy(sunDir).multiplyScalar(60);
    L.d.intensity = 2.4 * clamp(dayK * 1.6 + (dir.y > -0.05 ? 0.05 : 0));
    L.d.color.copy(col(0xfff0d8)).lerp(col(0xffa860), dusk);
    L.a.intensity = 0.15 + 0.85 * dayK;
  };
  return { sky, water, terr, lights: L, apply, setSun, sunDir };
}
const tick = (w, t, cam) => { w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.anim?.(t); w.apply(cam); };
function lookAt(cam, pos, target) { cam.position.copy(pos); cam.lookAt(target); }

// ---------- ground-level pieces ----------


function sunSprite(w, scene) {
  const g = new THREE.Group();
  const rays = raySprite(0xfff0c0, 90, 0);
  const halo = glow(0xffd28a, 70, 0.0);
  g.add(rays, halo);
  scene.add(g);
  return { g, rays, halo, place(dir, op) { g.position.copy(dir).normalize().multiplyScalar(500); rays.material.opacity = op * 0.8; halo.material.opacity = op * 0.7; rays.material.rotation = performance.now() * 0.00005; } };
}
function mistLayer(scene, n, y0, y1, spread, color = 0xdfe8f5, size = 30, op = 0.35, seed = 9) {
  const r = rng(seed), g = new THREE.Group();
  for (let i = 0; i < n; i++) { const s = puff(color, size * (0.6 + r()), op); s.position.set((r() * 2 - 1) * spread, lerp(y0, y1, r()), (r() * 2 - 1) * spread); s.userData = { b: s.position.clone(), s: r() * 6 }; g.add(s); }
  scene.add(g);
  return g;
}
function driftMist(g, t, amp = 3, op = 1) { g.children.forEach((s) => { s.position.x = s.userData.b.x + Math.sin(t * 0.07 + s.userData.s) * amp * 4; s.material.opacity = s.userData.op ??= s.material.opacity; }); g.userData.op = op; }

const SCENES = {};

// ================= SCIENCE =================
SCENES.bigbang = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x000000);
  const r = rng(21), N = 9000, d = new Float32Array(N * 4);
  const pts = cloud(N, (i, o) => { unitDir(r, o); d[i * 4] = o.x; d[i * 4 + 1] = o.y; d[i * 4 + 2] = o.z; d[i * 4 + 3] = 0.25 + Math.pow(r(), 0.55) * 1.15; o.x = o.y = o.z = 0; o.r = o.g = o.b = 1; }, { size: 0.16, vc: true });
  scene.add(pts);
  const core = glow(0xffffff, 10, 1, 2), wash = glow(0xffffff, 140, 1, 2);
  scene.add(core, wash);
  const seeds = [];
  for (let i = 0; i < 70; i++) { const g = glow(i % 3 ? 0x9bb8ff : 0xffcf9a, 0.9 + r() * 1.5, 0, 1.2); const v = {}; unitDir(r, v); const k = 6 + r() * 13; g.position.set(v.x * k, v.y * k * 0.6, v.z * k); seeds.push(g); scene.add(g); }
  const pos = pts.geometry.attributes.position, colr = pts.geometry.attributes.color;
  const hot = C(0xffffff), warm = C(0xffa04a), cool = C(0x7a2a1a), tmp = C(0);
  let boomed = false;
  return (p, t) => {
    if (!boomed && t > 0.3) { boomed = true; c.sfx('boom'); }
    const R = 0.15 + 20 * (1 - Math.pow(1 - clamp(p * 1.15), 2.6));
    tmp.copy(hot).lerp(warm, sstep(0.02, 0.35, p)).lerp(cool, sstep(0.3, 0.9, p));
    for (let i = 0; i < N; i++) {
      const k = R * d[i * 4 + 3];
      pos.setXYZ(i, d[i * 4] * k, d[i * 4 + 1] * k, d[i * 4 + 2] * k);
      const f = 0.5 + 0.7 * d[i * 4 + 3] / 1.4;
      colr.setXYZ(i, tmp.r * f, tmp.g * f, tmp.b * f);
    }
    pos.needsUpdate = colr.needsUpdate = true;
    pts.material.opacity = 1 - sstep(0.55, 1, p) * 0.55;
    core.scale.setScalar(12 * (1 - sstep(0, 0.5, p)) + 2); core.material.opacity = 1 - sstep(0.1, 0.7, p);
    wash.material.opacity = 1 - sstep(0.0, 0.1, p);
    seeds.forEach((g, i) => { g.material.opacity = sstep(0.62 + (i % 10) * 0.025, 0.9, p) * 0.9; });
    camera.position.set(Math.sin(p * 0.9) * 6, 1.5 + p * 4, 5 + p * 24);
    camera.lookAt(0, 0, 0);
  };
};

SCENES.firststars = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x01020a);
  scene.add(stars(scene, 600, 260, 0x8aa0ff));
  const r = rng(33), nodes = [];
  for (let i = 0; i < 70; i++) nodes.push(V((r() * 2 - 1) * 34, (r() * 2 - 1) * 14, (r() * 2 - 1) * 34 - 6));
  const edges = [];
  nodes.forEach((a, i) => { nodes.map((b, j) => ({ j, d: a.distanceTo(b) })).filter((e) => e.j !== i).sort((x, y) => x.d - y.d).slice(0, 2).forEach((e) => edges.push([i, e.j])); });
  const lp = [];
  edges.forEach(([i, j]) => lp.push(nodes[i].x, nodes[i].y, nodes[i].z, nodes[j].x, nodes[j].y, nodes[j].z));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2f4fb8, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(lines);
  const dust = cloud(edges.length * 22, (i, o) => { const e = edges[(i / 22) | 0], k = r(), a = nodes[e[0]], b = nodes[e[1]]; o.x = lerp(a.x, b.x, k) + (r() - 0.5) * 1.6; o.y = lerp(a.y, b.y, k) + (r() - 0.5) * 1.6; o.z = lerp(a.z, b.z, k) + (r() - 0.5) * 1.6; const v = 0.35 + r() * 0.5; o.r = v * 0.6; o.g = v * 0.7; o.b = v; }, { size: 0.22, vc: true, op: 0.8 });
  scene.add(dust);
  const sp = nodes.map((n, i) => { const g = glow(i % 4 ? 0xbcd6ff : 0xffe2b8, 1.6 + r() * 2.4, 0, 1.4); g.position.copy(n); scene.add(g); return { g, at: 0.08 + r() * 0.62 }; });
  // a young spiral galaxy swims into view at the end
  const gal = new THREE.Group();
  const spiral = cloud(7000, (i, o) => { const rr = Math.pow(r(), 0.7) * 9, arm = i % 2, th = rr * 0.85 + arm * Math.PI + (r() - 0.5) * (0.5 + rr * 0.06); o.x = Math.cos(th) * rr; o.z = Math.sin(th) * rr; o.y = (r() - 0.5) * 0.7 * (1 - rr / 11); const k = clamp(rr / 9); o.r = lerp(1, 0.45, k); o.g = lerp(0.85, 0.6, k); o.b = lerp(0.55, 1, k); }, { size: 0.12, vc: true });
  gal.add(spiral, glow(0xfff0c8, 5, 0.9, 1.3));
  gal.rotation.set(1.05, 0, 0.3); gal.position.set(0, 0, -4);
  scene.add(gal);
  return (p, t) => {
    sp.forEach((s) => { s.g.material.opacity = sstep(s.at, s.at + 0.1, p) * (0.65 + 0.35 * Math.sin(t * 1.5 + s.at * 30)); });
    dust.material.opacity = 0.2 + 0.7 * sstep(0.05, 0.5, p);
    lines.material.opacity = 0.05 + 0.3 * sstep(0.1, 0.6, p);
    const gk = sstep(0.55, 0.9, p);
    gal.scale.setScalar(0.05 + gk * 1.1); gal.visible = gk > 0.01; gal.rotation.y = t * 0.12;
    spiral.material.opacity = gk;
    camera.position.set(Math.sin(p * 1.4) * 10, 3 + Math.sin(p * 2) * 2, 36 - p * 28);
    camera.lookAt(0, 0, -4);
  };
};

SCENES.solarbirth = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208);
  stars(scene, 1500, 280);
  const r = rng(44), N = 8000, base = [];
  const disc = cloud(N, (i, o) => {
    const rr = 1.6 + Math.pow(r(), 0.8) * 13, th = r() * Math.PI * 2, y = (r() - 0.5) * 0.5 * (rr * 0.06);
    const v = {}; unitDir(r, v); const cr = 6 + r() * 10;
    base.push({ rr, th, y, cx: v.x * cr, cy: v.y * cr, cz: v.z * cr, w: 1.1 / Math.pow(rr, 1.5) * 9 });
    const k = clamp((rr - 1.6) / 13); o.r = lerp(1, 0.75, k); o.g = lerp(0.72, 0.65, k); o.b = lerp(0.4, 0.9, k);
  }, { size: 0.16, vc: true, op: 0.9 });
  scene.add(disc);
  const sun = glow(0xffd48a, 1, 0, 1.6), flash = glow(0xffffff, 1, 0, 2), core = new THREE.PointLight(0xffe0b0, 0, 100, 1.2);
  scene.add(sun, flash, core);
  const plan = [];
  [[3.2, 0.22, 0x9a8a7a], [4.8, 0.3, 0xd8b890], [6.5, 0.34, 0x3a7ad0], [8.2, 0.26, 0xc65a3a], [11, 0.75, 0xd8b088], [13.6, 0.6, 0xc8c0a0]].forEach(([rr, s, cc], i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 24, 16), new THREE.MeshStandardMaterial({ color: cc, roughness: 0.9 }));
    skin(m, ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn'][i]);
    scene.add(m); plan.push({ m, rr, th: r() * 6.28, w: 2.2 / Math.pow(rr, 1.5) * 3, at: 0.55 + i * 0.05 });
  });
  scene.add(new THREE.AmbientLight(0x222a40, 0.6));
  const pos = disc.geometry.attributes.position;
  let sfx = false;
  return (p, t) => {
    const fall = ease(sstep(0.02, 0.5, p));
    for (let i = 0; i < N; i++) {
      const b = base[i], th = b.th + t * b.w * 0.5 * (0.2 + fall);
      const dx = Math.cos(th) * b.rr, dz = Math.sin(th) * b.rr;
      pos.setXYZ(i, lerp(b.cx, dx, fall), lerp(b.cy, b.y, fall), lerp(b.cz, dz, fall));
    }
    pos.needsUpdate = true;
    const ign = sstep(0.32, 0.46, p);
    if (!sfx && p > 0.34) { sfx = true; c.sfx('shimmer'); }
    sun.scale.setScalar(1.2 + ign * 4 + Math.sin(t * 2) * 0.1); sun.material.opacity = 0.2 + ign * 0.8;
    flash.scale.setScalar(18 * (1 - sstep(0.34, 0.5, p)) + 1); flash.material.opacity = Math.sin(clamp((p - 0.32) / 0.2) * Math.PI) * 0.9;
    core.intensity = ign * 90;
    disc.material.opacity = 0.9 - sstep(0.62, 1, p) * 0.45;
    plan.forEach((q) => { const k = ease(sstep(q.at, q.at + 0.12, p)); q.m.scale.setScalar(Math.max(k, 0.001)); q.m.position.set(Math.cos(q.th + t * q.w) * q.rr, 0, Math.sin(q.th + t * q.w) * q.rr); });
    const a = p * 0.9;
    camera.position.set(Math.sin(a) * 15, 8 + p * 3, Math.cos(a) * 19 + 8); camera.lookAt(0, 0, 0);
  };
};

SCENES.moltenearth = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010104);
  stars(scene, 1400, 280);
  const E = planet(2.2, { seed: 4 });
  E.u.uLava.value = 1; E.u.uOcean.value = 0; E.u.uCloud.value = 0; E.u.uGreen.value = 0;
  E.atm.material.uniforms.uColor.value.set(1, 0.4, 0.1);
  E.sun.set(-1, 0.2, 0.7);
  scene.add(E.root);
  const lava = new THREE.PointLight(0xff6a20, 20, 30, 1.6); scene.add(lava);
  const T = planet(1.1, { mode: 1, seed: 7, base: 0x6a5a50 }); T.u.uLava.value = 0.7; T.atm.visible = false; T.sun.set(-1, 0.2, 0.7);
  scene.add(T.root);
  const Mn = planet(0.62, { mode: 1, seed: 2, base: 0x9a9690 }); Mn.atm.visible = false; Mn.sun.set(-1, 0.2, 0.7);
  scene.add(Mn.root);
  const r = rng(51), N = 3200, deb = [];
  const dust = cloud(N, (i, o) => { const v = {}; unitDir(r, v); deb.push({ vx: v.x, vy: v.y, vz: v.z, sp: 1.5 + r() * 5, rr: 3.4 + r() * 2.8, th: r() * 6.283, w: 0.4 + r() * 0.5, yy: (r() - 0.5) * 0.5 }); o.r = 1; o.g = 0.55 + r() * 0.3; o.b = 0.25; }, { size: 0.12, vc: true });
  scene.add(dust);
  const flash = glow(0xffd8a0, 10, 0, 2); scene.add(flash);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(ring);
  const pos = dust.geometry.attributes.position, IMP = 0.38;
  const from = V(15, 3, -5), hit = V(1.8, 0.5, 0.9);
  let boomed = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.05;
    E.u.uLava.value = 1 - sstep(0.55, 1, p) * 0.5;
    lava.intensity = 18 * E.u.uLava.value;
    // the impactor
    const ap = clamp(p / IMP);
    T.root.position.copy(from).lerp(hit, Math.pow(ap, 1.6)); T.root.rotation.y = t * 0.7;
    T.root.visible = p < IMP;
    if (!boomed && p >= IMP) { boomed = true; c.sfx('boom'); }
    const k = clamp((p - IMP) / (1 - IMP));
    flash.material.opacity = (1 - sstep(0, 0.18, k)) * (p >= IMP ? 1 : 0); flash.scale.setScalar(8 + k * 40);
    ring.material.opacity = (1 - sstep(0, 0.35, k)) * 0.8 * (p >= IMP ? 1 : 0); ring.scale.setScalar(2.4 + k * 30); ring.lookAt(camera.position);
    const burst = Math.min(k * 4, 1.6), settle = sstep(0.2, 0.7, k);
    for (let i = 0; i < N; i++) {
      const d = deb[i];
      const bx = hit.x + d.vx * d.sp * burst * 2.2, by = hit.y + d.vy * d.sp * burst * 2.2, bz = hit.z + d.vz * d.sp * burst * 2.2;
      const th = d.th + t * d.w, ox = Math.cos(th) * d.rr, oz = Math.sin(th) * d.rr;
      pos.setXYZ(i, lerp(bx, ox, settle), lerp(by, d.yy, settle), lerp(bz, oz, settle));
    }
    pos.needsUpdate = true;
    dust.visible = p >= IMP;
    dust.material.opacity = (1 - sstep(0.7, 1, k) * 0.8);
    // the Moon gathers from the ring
    const mk = sstep(0.55, 0.95, k);
    Mn.root.visible = mk > 0.01; Mn.root.scale.setScalar(Math.max(mk, 0.01));
    const ma = t * 0.5; Mn.root.position.set(Math.cos(ma) * 5.4, 0.3, Math.sin(ma) * 5.4);
    E.root.scale.setScalar(1 + Math.max(0, Math.sin(clamp(k * 6) * Math.PI)) * 0.05 * (p >= IMP ? 1 : 0));
    camera.position.set(Math.sin(p * 0.5) * 3, 2.5 + p * 1.5, 13 - p * 1.5); camera.lookAt(1.5, 0, 0);
  };
};

SCENES.oceanlife = (c) => {
  const { scene, camera } = c;
  const A = new THREE.Group(), B = new THREE.Group();
  scene.add(A, B);
  scene.background = C(0x010208);
  const st = stars(scene, 1000, 280); A.add(st);
  const E = planet(2.4, { seed: 4 }); E.sun.set(-1, 0.4, 0.8);
  E.u.uLava.value = 1; E.u.uOcean.value = 0; E.u.uGreen.value = 0; E.u.uCloud.value = 0.9; E.atm.material.uniforms.uColor.value.set(1, 0.5, 0.2);
  A.add(E.root, new THREE.PointLight(0xff7a30, 10, 30));
  // under the sea
  const bg = C(0x03243a);
  const seabed = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 40, 40), new THREE.MeshStandardMaterial({ color: 0x1a2530, roughness: 1 }));
  seabed.rotation.x = -Math.PI / 2; seabed.position.y = -6;
  const sp = seabed.geometry.attributes.position, r = rng(61);
  for (let i = 0; i < sp.count; i++) sp.setZ(i, sp.getZ(i) + (fbm2(sp.getX(i) * 0.12, sp.getY(i) * 0.12, 3) - 0.4) * 5);
  seabed.geometry.computeVertexNormals();
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 5, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 1 }));
  vent.position.set(0, -3.4, -4);
  const vh = glow(0xff7a2a, 3, 0.9, 1.6); vh.position.set(0, -0.8, -4);
  const plume = cloud(900, (i, o) => { o.x = o.y = o.z = 0; }, { size: 0.45, color: 0xff9a50, op: 0.5 });
  const pd = Array.from({ length: 900 }, () => ({ o: r(), x: (r() - 0.5) * 0.6, z: (r() - 0.5) * 0.6, sp: 0.4 + r() * 0.6 }));
  const micro = cloud(500, (i, o) => { o.x = (r() - 0.5) * 26; o.y = -6 + r() * 12; o.z = -4 + (r() - 0.5) * 18; o.r = 0.3; o.g = 1; o.b = 0.7; }, { size: 0.12, vc: true, op: 0.8 });
  const mb = Array.from({ length: 500 }, (_, i) => ({ p: micro.geometry.attributes.position.getXYZ ? null : null, s: r() * 6 }));
  const cells = [];
  for (let i = 0; i < 6; i++) { const a = glow(0x8affc8, 0.7, 0.9, 1.3), b = glow(0x8affc8, 0.7, 0.9, 1.3); const bx = (r() - 0.5) * 7, by = -3.2 + r() * 3, bz = -4 + (r() - 0.5) * 3; cells.push({ a, b, bx, by, bz, at: 0.65 + i * 0.05 }); B.add(a, b); }
  const rays = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 40), new THREE.MeshBasicMaterial({ color: 0x5fb8e8, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set((r() - 0.5) * 24, 6, (r() - 0.5) * 14 - 4); m.rotation.z = 0.25; m.rotation.y = r() * 3; rays.push(m); B.add(m); }
  B.add(seabed, vent, vh, plume, micro, new THREE.HemisphereLight(0x4a9ad0, 0x101820, 1.2));
  const mp = micro.geometry.attributes.position, mbase = Float32Array.from(mp.array);
  const pp = plume.geometry.attributes.position;
  let shimmered = false;
  return (p, t) => {
    const sw = sstep(0.5, 0.62, p);
    c.veil(Math.sin(clamp((p - 0.48) / 0.16) * Math.PI) * 0.98);
    A.visible = p < 0.56; B.visible = p >= 0.56;
    scene.fog = p >= 0.56 ? new THREE.FogExp2(0x03243a, 0.045) : null;
    scene.background = p >= 0.56 ? bg : C(0x010208);
    if (p < 0.56) {
      E.u.uLava.value = 1 - sstep(0, 0.34, p); E.u.uOcean.value = sstep(0.1, 0.4, p); E.u.uCloud.value = 0.95 - sstep(0.3, 0.55, p) * 0.45;
      E.u.uGreen.value = 0; E.mesh.rotation.y = t * 0.06; E.u.uTime.value = t;
      E.atm.material.uniforms.uColor.value.set(1, 0.5, 0.2).lerp(C(0x5fa4ff), sstep(0.2, 0.45, p));
      camera.position.set(0, 1, 10 - p * 6); camera.lookAt(0, 0, 0);
    } else {
      if (!shimmered) { shimmered = true; c.sfx('shimmer'); }
      const q = (p - 0.56) / 0.44;
      for (let i = 0; i < 900; i++) { const d = pd[i], k = (d.o + t * 0.12 * d.sp) % 1; pp.setXYZ(i, d.x * (1 + k * 3) + Math.sin(t + i) * 0.1 * k, -0.8 + k * 9, -4 + d.z * (1 + k * 3)); }
      pp.needsUpdate = true;
      for (let i = 0; i < 500; i++) mp.setXYZ(i, mbase[i * 3] + Math.sin(t * 0.4 + mb[i].s) * 0.6, mbase[i * 3 + 1] + Math.cos(t * 0.3 + mb[i].s) * 0.5, mbase[i * 3 + 2]);
      mp.needsUpdate = true;
      micro.material.opacity = 0.5 + 0.4 * Math.sin(t * 2);
      vh.scale.setScalar(3 + Math.sin(t * 3) * 0.3);
      cells.forEach((cc, i) => { const k = ease(sstep(cc.at - 0.2, cc.at, p)), dv = sstep(cc.at, cc.at + 0.18, p); const off = dv * 0.55; const y = cc.by + Math.sin(t * 0.7 + i) * 0.3 + q * 0.4; cc.a.position.set(cc.bx - off, y, cc.bz); cc.b.position.set(cc.bx + off, y, cc.bz); cc.a.material.opacity = cc.b.material.opacity = k * 0.95 * (0.7 + 0.3 * Math.sin(t * 2 + i)); cc.b.visible = dv > 0.02; });
      camera.position.set(Math.sin(q * 0.8) * 2.2, -1.2 + q * 0.6, 7 - q * 3.4); camera.lookAt(0, -2 + q, -4);
    }
  };
};

SCENES.cambrian = (c) => {
  const { scene, camera } = c;
  const murk = C(0x24503e), clear = C(0x0a6aa0), fogC = murk.clone();
  scene.background = fogC; scene.fog = new THREE.FogExp2(fogC, 0.04);
  const hemi = new THREE.HemisphereLight(0x9ad8ff, 0x302418, 1.4), sun = new THREE.DirectionalLight(0xdff4ff, 2.2); sun.position.set(6, 30, 4);
  scene.add(hemi, sun);
  const r = rng(71);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160, 60, 60), new THREE.MeshStandardMaterial({ color: 0xcdb98e, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -3;
  const fp = floor.geometry.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setZ(i, (fbm2(fp.getX(i) * 0.15, fp.getY(i) * 0.15, 9) - 0.4) * 2.4);
  floor.geometry.computeVertexNormals(); scene.add(floor);
  const kelp = [], leafM = new THREE.MeshStandardMaterial({ color: 0x3a8a4a, roughness: 0.8 });
  for (let i = 0; i < 38; i++) {
    const g = new THREE.Group(); g.position.set((r() - 0.5) * 50, -3.2, -r() * 40 + 4);
    let par = g; const segs = [];
    for (let s = 0; s < 6; s++) { const sg = new THREE.Group(); sg.position.y = s ? 0.9 : 0; const m = new THREE.Mesh(new THREE.BoxGeometry(0.14 - s * 0.012, 1, 0.04), leafM); m.position.y = 0.5; sg.add(m); par.add(sg); segs.push(sg); par = sg; }
    kelp.push({ g, segs, ph: r() * 6 }); scene.add(g);
  }
  // trilobites
  const triM = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.7 });
  const tri = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    for (let s = 0; s < 6; s++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), triM); const k = 1 - s * 0.1; m.scale.set(0.55 * k, 0.14, 0.22); m.position.x = -s * 0.32 + 0.4; g.add(m); }
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), triM); head.scale.set(0.38, 0.28, 0.5); head.rotation.z = -Math.PI / 2; head.position.x = 0.5; g.add(head);
    g.scale.setScalar(0.9 + r() * 0.6);
    tri.push({ g, x: (r() - 0.5) * 18, z: -r() * 16 - 2, a: r() * 6, at: 0.4 + r() * 0.35 }); scene.add(g);
  }
  // jellyfish
  const jelly = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff9ad0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    g.add(bell);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, t0 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xffb0e0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); t0.position.set(Math.cos(a) * 0.4, -0.8, Math.sin(a) * 0.4); g.add(t0); }
    const gl = glow(0xff80c0, 2.4, 0.5); gl.position.y = 0.1; g.add(gl);
    jelly.push({ g, bell, x: (r() - 0.5) * 22, y: 1 + r() * 4, z: -r() * 22 - 2, ph: r() * 6, at: 0.25 + r() * 0.4 }); scene.add(g);
  }
  // school of fish
  const FN = 90, fish = new THREE.InstancedMesh(new THREE.ConeGeometry(0.1, 0.5, 5), new THREE.MeshStandardMaterial({ color: 0xffc860, roughness: 0.4, metalness: 0.3, emissive: 0x4a3000 }), FN);
  scene.add(fish);
  const fd = Array.from({ length: FN }, () => ({ ph: r() * 6.283, rr: 3 + r() * 5, y: r() * 3, sp: 0.5 + r() * 0.4, at: 0.45 + r() * 0.4 }));
  const o = new THREE.Object3D(), vel = V(0, 0, 0), prev = V(0, 0, 0), cur = V(0, 0, 0);
  const bub = cloud(250, (i, ob) => { ob.x = (r() - 0.5) * 40; ob.y = -3 + r() * 16; ob.z = -r() * 36; }, { size: 0.16, color: 0xcfeaff, op: 0.5 });
  const bb = Float32Array.from(bub.geometry.attributes.position.array);
  scene.add(bub);
  return (p, t) => {
    fogC.copy(murk).lerp(clear, sstep(0.1, 0.55, p)); scene.fog.color.copy(fogC); scene.fog.density = lerp(0.055, 0.028, p);
    sun.intensity = 0.6 + 2 * p;
    kelp.forEach((k) => k.segs.forEach((s, i) => { s.rotation.z = Math.sin(t * 0.9 + k.ph + i * 0.5) * 0.12; s.rotation.x = Math.cos(t * 0.7 + k.ph + i * 0.4) * 0.08; }));
    tri.forEach((q, i) => { const k = ease(sstep(q.at, q.at + 0.12, p)); q.g.visible = k > 0.01; q.g.scale.y = Math.max(k, 0.01) * 0.9; const a = q.a + t * 0.05; q.g.position.set(q.x + Math.cos(a) * 1.5, -2.7 + fbm2(q.x * 0.15, q.z * 0.15, 9) * 0.0, q.z + Math.sin(a) * 1.5); q.g.rotation.y = -a + Math.PI; });
    jelly.forEach((q) => { const k = ease(sstep(q.at, q.at + 0.15, p)); q.g.visible = k > 0.01; q.g.scale.setScalar(Math.max(k, 0.01)); q.g.position.set(q.x + Math.sin(t * 0.2 + q.ph) * 2, q.y + Math.sin(t * 0.9 + q.ph) * 0.6, q.z); q.bell.scale.y = 0.85 + Math.sin(t * 2 + q.ph) * 0.15; });
    for (let i = 0; i < FN; i++) {
      const d = fd[i], a = d.ph + t * d.sp * 0.4, f = ease(sstep(d.at, d.at + 0.1, p));
      const cx = Math.sin(t * 0.15) * 4, cz = -12;
      const px = cx + Math.cos(a) * d.rr, pz = cz + Math.sin(a * 0.8) * d.rr * 0.7, py = 1 + d.y + Math.sin(a * 2) * 0.6;
      const a2 = a + 0.02, nx = cx + Math.cos(a2) * d.rr, nz = cz + Math.sin(a2 * 0.8) * d.rr * 0.7;
      o.position.set(px, py, pz);
      o.rotation.set(0, Math.atan2(-(nz - pz), nx - px) + Math.PI, -Math.PI / 2);
      o.scale.setScalar(Math.max(f, 0.001)); o.updateMatrix(); fish.setMatrixAt(i, o.matrix);
    }
    fish.instanceMatrix.needsUpdate = true;
    const bp = bub.geometry.attributes.position;
    for (let i = 0; i < 250; i++) bp.setXYZ(i, bb[i * 3] + Math.sin(t + i) * 0.2, -3 + ((bb[i * 3 + 1] + 3 + t * 0.8) % 16), bb[i * 3 + 2]);
    bp.needsUpdate = true;
    camera.position.set(Math.sin(p * 1.2) * 3, 0.2 + p * 1.6, 5 - p * 9); camera.lookAt(Math.sin(p * 1.2 + 0.4) * 2, 0.6, -14);
  };
};

SCENES.asteroid = (c) => {
  const { scene, camera } = c;
  const G = new THREE.Group(), S = new THREE.Group();
  scene.add(G, S);
  // ground view at dusk, dinosaurs in silhouette
  const w = world({ scene: G, camera, sfx: c.sfx }, { terrain: { mount: 0.35, seed: 8 } });
  G.add(w.sky.mesh, w.water.mesh, w.terr.mesh); // world() adds to scene; reparent
  w.terr.setGreen(1);
  w.setSun(V(0.35, 0.07, -1), 0.45, 0.1);
  const sunS = sunSprite(w, G);
  const dino = [];
  const dm = new THREE.MeshStandardMaterial({ color: 0x120a08, roughness: 1 });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), dm); body.scale.set(1.6, 0.9, 0.85); body.position.y = 2.1; g.add(body);
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 2.6, 4, 8), dm); neck.position.set(1.7, 3.5, 0); neck.rotation.z = -0.55; g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), dm); head.scale.set(1.5, 0.9, 0.9); head.position.set(2.7, 4.8, 0); g.add(head);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.2, 7), dm); tail.position.set(-2.8, 1.9, 0); tail.rotation.z = Math.PI / 2 + 0.2; g.add(tail);
    const legs = [];
    for (const [x, z] of [[0.9, 0.5], [0.9, -0.5], [-0.9, 0.5], [-0.9, -0.5]]) { const pv = new THREE.Group(); pv.position.set(x, 1.8, z); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.8, 6), dm); l.position.y = -0.9; pv.add(l); g.add(pv); legs.push(pv); }
    const s = 0.9 + i * 0.12; g.scale.setScalar(s);
    const x = -18 + i * 11, z = -26 - (i % 2) * 8; g.position.set(x, w.terr.hf(x, z), z); g.rotation.y = 0.3 + i * 0.4;
    dino.push({ g, legs }); G.add(g);
  }
  // the asteroid
  const ast = new THREE.Group();
  const head = glow(0xffd8a0, 8, 1, 2.4), tail = glow(0xff6a20, 20, 0.8, 1.4);
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x1a0e08 }));
  ast.add(tail, head, rock);
  G.add(ast);
  const trail = cloud(260, (i, o) => { o.x = o.y = o.z = 0; }, { size: 3, color: 0xff7a30, op: 0.5 });
  G.add(trail);
  // space view of the strike
  const E = planet(2.5, { seed: 6 }); E.u.uCity.value = 0; E.sun.set(-1, 0.4, 0.8); S.add(E.root);
  S.add(stars(S, 1200, 280));
  const hitDir = V(0.2, 0.15, 1).normalize();
  const flash = glow(0xffd8a0, 4, 0, 2.2); flash.position.copy(hitDir).multiplyScalar(2.55); S.add(flash);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffa050, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  ring.position.copy(hitDir).multiplyScalar(2.56); ring.lookAt(0, 0, 0); ring.rotateY(Math.PI); S.add(ring);
  const streak = glow(0xffe8c0, 1.4, 0, 2); S.add(streak);
  let boomed = false;
  scene.fog = null;
  const trailPos = trail.geometry.attributes.position;
  return (p, t, dt) => {
    const ground = p < 0.46;
    G.visible = ground; S.visible = !ground;
    if (ground) {
      tick(w, t, camera);
      const a = sstep(0.05, 0.44, p), pos = V(lerp(-70, -8, a * a), lerp(95, 22, a * a), lerp(-220, -90, a * a));
      ast.position.copy(pos); ast.scale.setScalar(0.5 + a * 4); head.scale.setScalar(6 + a * 40); tail.scale.setScalar(14 + a * 90);
      for (let i = 0; i < 260; i++) { const k = i / 260; trailPos.setXYZ(i, pos.x - (70 + (a * 100)) * k * (0.9), pos.y + (95) * k * (0.55 + a * 0.3), pos.z - 120 * k + 0); }
      trailPos.needsUpdate = true; trail.material.opacity = 0.2 + a * 0.5;
      w.setSun(V(0.35, 0.07 + a * 0.05, -1), 0.45 + a * 0.4, 0.1);
      sunS.place(V(0.35, 0.07, -1), 1 - a * 0.4);
      dino.forEach((d, i) => { d.legs.forEach((l, j) => { l.rotation.z = Math.sin(t * 1.4 + j * 1.7 + i) * 0.22; }); d.g.position.x += dt * 0.35; });
      camera.position.set(Math.sin(p * 1.2) * 1.5, 3.2, 14); camera.lookAt(-3 + p * 4, 11 + a * 4, -60);
      c.veil(sstep(0.4, 0.46, p) * 0.98);
    } else {
      const k = (p - 0.46) / 0.54;
      c.veil(1 - sstep(0.0, 0.06, k) > 0 ? (1 - sstep(0, 0.06, k)) * 0.98 : 0);
      E.mesh.rotation.y = 0.2 + t * 0.03; E.u.uTime.value = t;
      const s = sstep(0.0, 0.18, k);
      streak.position.copy(hitDir).multiplyScalar(2.55 + (1 - s) * 14).add(V(-(1 - s) * 5, (1 - s) * 4, 0)); streak.material.opacity = (1 - s) * 1; streak.scale.setScalar(1.4 + (1 - s) * 1.2);
      if (!boomed && k > 0.18) { boomed = true; c.sfx('boom'); }
      const post = clamp((k - 0.18) / 0.82);
      flash.material.opacity = (k > 0.18 ? (1 - sstep(0, 0.3, post)) : 0) * 1; flash.scale.setScalar(4 + post * 14);
      ring.material.opacity = k > 0.18 ? (1 - sstep(0, 0.6, post)) * 0.9 : 0; ring.scale.setScalar(0.1 + post * 5.5);
      E.u.uDust.value = sstep(0.25, 1, k) * 0.9; E.u.uCloud.value = 0.6 - sstep(0.2, 1, k) * 0.2;
      E.atm.material.uniforms.uColor.value.set(0.37, 0.64, 1).lerp(C(0xff8a40), sstep(0.2, 0.7, k) * 0.6);
      camera.position.set(Math.sin(k * 0.7 + 0.4) * 2, 0.8, 9 - k * 1.8); camera.lookAt(0, 0, 0);
    }
  };
};

SCENES.humans = (c) => {
  const { scene, camera } = c;
  const G = new THREE.Group(), S = new THREE.Group();
  scene.add(G, S);
  const sky = skyDome(); sky.u.uTop.value.set(0.002, 0.004, 0.02); sky.u.uMid.value.set(0.015, 0.02, 0.05); sky.u.uBot.value.set(0.004, 0.004, 0.006); sky.u.uSunCol.value.set(0, 0, 0); sky.u.uStars.value = 1;
  G.add(sky.mesh);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; G.add(ground);
  const fire = new THREE.PointLight(0xff8a3a, 30, 30, 1.6); fire.position.set(0, 1, 0); G.add(fire);
  G.add(new THREE.HemisphereLight(0x1a2a4a, 0x0a0806, 0.5));
  const r = rng(81), FN = 420, fp = [];
  const flames = cloud(FN, () => {}, { size: 0.32, vc: true, op: 0.45 });
  const fc = flames.geometry.attributes.color, fpos = flames.geometry.attributes.position;
  for (let i = 0; i < FN; i++) fp.push({ o: r(), x: (r() - 0.5) * 0.7, z: (r() - 0.5) * 0.7, sp: 0.5 + r() * 0.8 });
  G.add(flames);
  const lg = new THREE.Group();
  [[0.6, 0.15, 0.3], [0.9, 0, 0.1]].forEach(([a, b, k], i) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 6), new THREE.MeshStandardMaterial({ color: 0x2a1a10 })); l.rotation.z = Math.PI / 2; l.rotation.y = i * 1.6; l.position.y = 0.12; lg.add(l); });
  G.add(lg);
  const people = [];
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a6a52, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const f = figure(mat, 1.55 + (i % 3) * 0.1); const a = i / 6 * 6.283 + 0.3, rr = 3.1 + (i % 2) * 0.4;
    f.root.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); f.root.rotation.y = -a - Math.PI / 2;
    f.armL.rotation.x = -0.4; f.armR.rotation.x = -0.3; if (i % 2) { f.legL.rotation.x = -1.3; f.legR.rotation.x = -1.3; f.upper.position.y = 0.8; f.root.position.y = -0.1; }
    people.push({ f, ph: r() * 6 }); G.add(f.root);
  }
  const sparks = cloud(120, (i, o) => { o.x = o.y = o.z = 0; }, { size: 0.09, color: 0xffb060 }); G.add(sparks);
  const sd = Array.from({ length: 120 }, () => ({ o: r(), x: (r() - 0.5), z: (r() - 0.5), sp: 0.3 + r() * 0.5 }));
  // Earth from orbit, with the lights of cities
  const E = planet(2.5, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.3, 0.6); S.add(E.root); S.add(stars(S, 1500, 280));
  const Mo = planet(0.55, { mode: 1, seed: 2, base: 0x9a9690, photo: 'moon' }); Mo.atm.visible = false; Mo.sun.set(-1, 0.3, 0.6); Mo.root.position.set(8, 1.2, -4); S.add(Mo.root);
  scene.fog = null;
  let shimmer = false;
  return (p, t) => {
    const g = p < 0.5; G.visible = g; S.visible = !g;
    c.veil(Math.sin(clamp((p - 0.44) / 0.12) * Math.PI) * 0.98 * (p > 0.44 && p < 0.56 ? 1 : 0));
    if (g) {
      sky.mesh.position.copy(camera.position); sky.u.uTime.value = t;
      fire.intensity = 14 + Math.sin(t * 17) * 2.5 + Math.sin(t * 7.3) * 3;
      for (let i = 0; i < FN; i++) { const d = fp[i], k = (d.o + t * 0.5 * d.sp) % 1; fpos.setXYZ(i, d.x * (1 - k) + Math.sin(t * 3 + i) * 0.06, 0.15 + k * 1.7, d.z * (1 - k)); fc.setXYZ(i, 1, 0.85 - k * 0.7, 0.35 - k * 0.3); }
      fpos.needsUpdate = fc.needsUpdate = true;
      const sp = sparks.geometry.attributes.position;
      for (let i = 0; i < 120; i++) { const d = sd[i], k = (d.o + t * 0.2 * d.sp) % 1; sp.setXYZ(i, d.x * 3 * k + Math.sin(t + i), 0.5 + k * 7, d.z * 3 * k); }
      sp.needsUpdate = true;
      people.forEach((q) => { q.f.armR.rotation.z = Math.sin(t * 0.8 + q.ph) * 0.06; });
      camera.position.set(Math.sin(p * 1.4) * 5.5, 1.5 + p * 1.2, Math.cos(p * 1.4) * 7.5); camera.lookAt(0, 1.3, 0);
    } else {
      if (!shimmer) { shimmer = true; c.sfx('shimmer'); }
      const k = (p - 0.5) / 0.5;
      E.mesh.rotation.y = 2.2 + t * 0.045; E.u.uTime.value = t;
      E.u.uCity.value = sstep(0.1, 0.5, k) * 1.1;
      Mo.root.position.set(Math.cos(t * 0.05 + 2) * 9, 1.2, Math.sin(t * 0.05 + 2) * 9);
      camera.position.set(Math.sin(k * 0.5 + 3.2) * 9, 2.5, Math.cos(k * 0.5 + 3.2) * 9 - k * 1.5); camera.lookAt(0, 0, 0);
    }
  };
};

// ================= GENESIS =================
SCENES.deepwaters = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false, look: true });
  w.water.u.uAmp.value = 1.5; w.water.u.uSoft.value = 1; // smooth swells: no square glints when paused
  w.setSun(V(0, -0.4, -1), 0, 0.0);
  w.sky.u.uTop.value.set(0x010206); w.sky.u.uMid.value.set(0x0a1226); w.water.u.uHaze.value.set(0x070d1c); w.water.u.uSky.value.set(0x0b1630); w.water.u.uDeep.value.set(0x01040c);
  w.sky.u.uCloudLit.value.set(0x1c2948); w.sky.u.uCloudDark.value.set(0x02040a); w.sky.u.uCloud.value = 0.62;
  scene.fog = new THREE.FogExp2(0x03060e, 0.006);
  // the Spirit over the waters: a living light that trails soft ribbons, never a figure
  const spirit = glow(0xffe6a8, 7, 0, 2.2), halo = aura(0xfff2cc, 30, 0, 0.9), heart = glow(0xffffff, 2.2, 0, 2.6);
  scene.add(spirit, halo, heart);
  const N = 900, r = rng(33), seeds = Array.from({ length: N }, (_, i) => ({ strand: i % 5, lag: r(), j: r() - 0.5, k: r() - 0.5 }));
  const trail = cloud(N, () => {}, { size: 0.34, color: 0xffd998, op: 0 }); scene.add(trail);
  const at = (tt, p) => V(lerp(-17, 11, ease(clamp(p))) + Math.sin(tt * 0.34) * 3, 6.6 + Math.sin(tt * 0.62) * 1.3, -32 + Math.cos(tt * 0.27) * 4);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    if (!sh && p > 0.35) { sh = true; c.sfx('shimmer'); }
    const k = sstep(0.12, 0.62, p), here = at(t, p);
    spirit.position.copy(here); halo.position.copy(here); heart.position.copy(here);
    spirit.material.opacity = k * 0.9; heart.material.opacity = k; halo.material.opacity = k * 0.34 * (0.85 + 0.15 * Math.sin(t * 1.3));
    const pos = trail.geometry.attributes.position;
    seeds.forEach((d, i) => {
      const lag = d.lag * 5, q = at(t - lag, p - lag / 90), a = (t - lag) * 1.7 + d.strand * 1.2566, wide = 0.25 + d.lag * 2.3;
      pos.setXYZ(i, q.x + Math.cos(a) * wide + d.j * 0.4 - d.lag * 17, q.y + Math.sin(a * 1.3) * wide * 0.6 + d.k * 0.4, q.z + Math.sin(a) * wide);
    });
    pos.needsUpdate = true; trail.material.opacity = k * 0.5;
    w.water.u.uLamp.value.copy(here); w.water.u.uLampCol.value.set(1, 0.78, 0.45).multiplyScalar(k * 1.5);
    w.sky.u.uSunDir.value.copy(here).sub(camera.position).normalize(); w.sky.u.uSunCol.value.set(1, 0.8, 0.5).multiplyScalar(k * 0.22); w.sky.u.uSunSize.value = 0;
    w.sky.u.uSunPow.value = 24;
    camera.position.set(Math.sin(p * 0.8) * 2, 3.4 + Math.sin(t * 0.8) * 0.22, 9 - p * 7); camera.lookAt(here.x * 0.5, 4.2 + k * 1.6, -32);
    camera.rotateZ(Math.sin(t * 0.55) * 0.012);
  };
};

SCENES.lightday = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false, look: true });
  w.water.u.uAmp.value = 0.9;
  if (c.bloom) c.bloom.strength = 0.6;
  const seed = glow(0xffffff, 1, 0, 3), burst = raySprite(0xfff0cc, 10, 0), burst2 = raySprite(0xffd890, 10, 0), soft = glow(0xffe8b8, 10, 0, 1.4);
  for (const s of [soft, burst, burst2, seed]) { s.material.depthTest = false; scene.add(s); }
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 128), new THREE.MeshBasicMaterial({ color: col(0xffe2a8, 1.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  wave.rotation.x = -Math.PI / 2; wave.position.set(0, 0.12, -46); scene.add(wave);
  const motes = cloud(700, () => {}, { size: 0.36, color: 0xfff0c8, op: 0 }); scene.add(motes);
  const r = rng(51), md = Array.from({ length: 700 }, () => { const v = {}; unitDir(r, v); return { ...v, s: 0.3 + r() }; });
  const from = V(0, 7, -46);
  let boomed = false, said = false;
  return (p, t) => {
    tick(w, t, camera);
    // darkness, then a single point that bursts into light
    const spark = sstep(0.05, 0.14, p), open = ease(sstep(0.13, 0.46, p)), split = ease(sstep(0.56, 0.78, p));
    const dir = V(lerp(0, 0.34, split), lerp(0.14, 0.2, split), -1);
    w.setSun(dir, open * 0.92, 0);
    w.sky.u.uCloud.value = 0.28 * open;
    if (open < 0.999) { w.sky.u.uSunCol.value.multiplyScalar(open); w.water.u.uSunCol.value.copy(w.sky.u.uSunCol.value); }
    if (!boomed && p > 0.13) { boomed = true; c.sfx('boom'); }
    const flare = arc((p - 0.11) / 0.34);
    seed.position.copy(from); seed.scale.setScalar(0.4 + spark * 0.8 + flare * 9); seed.material.opacity = spark * (1 - sstep(0.34, 0.52, p));
    for (const [b, k, spin] of [[burst, 1, 0.07], [burst2, 0.66, -0.11]]) { b.position.copy(from); b.scale.setScalar(2 + spark * 9 * k + open * 130 * k); b.material.opacity = flare * 0.85 * k + spark * (1 - open) * 0.75; b.material.rotation = t * spin; }
    soft.position.copy(from); soft.scale.setScalar(3 + open * 70); soft.material.opacity = flare * 0.55;
    const rk = sstep(0.14, 0.52, p); wave.scale.setScalar(0.5 + rk * 190); wave.material.opacity = arc(rk) * 0.5;
    const pos = motes.geometry.attributes.position, go = ease(sstep(0.13, 0.7, p));
    md.forEach((d, i) => pos.setXYZ(i, from.x + d.x * go * 44 * d.s, from.y + d.y * go * 20 * d.s, from.z + d.z * go * 26 * d.s));
    pos.needsUpdate = true; motes.material.opacity = arc((p - 0.13) / 0.56) * 0.8;
    // the light is separated from the darkness: night on one side, day on the other
    const edge = p < 0.54 ? -3 : lerp(-1.3, -0.12, split);
    w.sky.u.uSplit.value = w.water.u.uSplit.value = edge; w.sky.u.uSeam.value = arc((p - 0.56) / 0.5) * 0.8 + split * 0.25;
    if (!said && p > 0.62) { said = true; c.sfx('shimmer'); }
    camera.position.set(0, 3, 7); camera.lookAt(lerp(0, -2, split), 5.4, -40);
  };
};

SCENES.skyday = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false, look: true });
  w.water.u.uAmp.value = 1.2;
  const sunS = sunSprite(w, scene);
  // mist lying on the sea is drawn upward, and an open sky appears between the waters below and the waters above
  const r = rng(5), banks = new THREE.Group(); scene.add(banks);
  for (let i = 0; i < 90; i++) {
    const s = puff(i % 4 ? 0xdfe8f6 : 0xc4d2ea, 1, 0.5), wd = 16 + r() * 26;
    s.userData = { x: (r() * 2 - 1) * 90, y: 0.6 + r() * 9, z: -6 - r() * 100, sp: 0.4 + r() * 0.9, up: 0.5 + r() * 0.8, wd };
    banks.add(s);
  }
  const spray = cloud(900, () => {}, { size: 0.22, color: 0xd8ecff, op: 0 }); scene.add(spray);
  const sd = Array.from({ length: 900 }, () => ({ x: (r() * 2 - 1) * 40, z: -4 - r() * 60, o: r(), v: 0.5 + r() }));
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const lift = ease(sstep(0.08, 0.78, p));
    const dir = V(-0.4, 0.22 + lift * 0.14, -1); w.setSun(dir, 0.5 + 0.5 * sstep(0.2, 0.9, p), 0); sunS.place(dir, 0.35 + lift * 0.3);
    w.sky.u.uCloud.value = lerp(0.08, 0.62, sstep(0.18, 0.85, p));
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    banks.children.forEach((s) => {
      const d = s.userData;
      s.position.set(d.x + Math.sin(t * 0.08 * d.sp + d.z) * 6 + t * d.sp * 0.4, d.y + lift * 46 * d.up, d.z);
      s.material.opacity = 0.55 * (1 - sstep(0.35, 0.95, lift)) + 0.04;
      s.scale.set(d.wd * (1 + lift * 0.7), d.wd * 0.42 * (1 - lift * 0.25), 1);
    });
    const pos = spray.geometry.attributes.position;
    sd.forEach((d, i) => { const k = (d.o + t * 0.11 * d.v) % 1; pos.setXYZ(i, d.x + Math.sin(k * 6 + i) * 0.5, 0.2 + k * 18 * d.v, d.z); });
    pos.needsUpdate = true; spray.material.opacity = arc((p - 0.06) / 0.72) * 0.55;
    camera.position.set(0, 3 + lift * 2, 8); camera.lookAt(0, 4 + lift * 17, -60);
  };
};

SCENES.landday = (c) => {
  const { scene, camera } = c;
  const w = world(c, { look: true, terrain: { mount: 1.1, seed: 3 } });
  w.water.u.uAmp.value = 1;
  const F = leafyForest(w.terr, { n: 340, seed: 5 }); scene.add(F.group);
  const M = meadow(w.terr, { n: 5200, radius: 30, flowers: 520 }); scene.add(M.group);
  w.anim = M.update;
  const sunS = sunSprite(w, scene);
  // water streaming off the rising rock
  const foam = cloud(700, () => {}, { size: 0.5, color: 0xeef8ff, op: 0 }); scene.add(foam);
  const r = rng(63), shore = [];
  for (let tries = 0; shore.length < 700 && tries < 90000; tries++) { const x = (r() * 2 - 1) * 40, z = (r() * 2 - 1) * 40, h = w.terr.hf(x, z); if (h > -0.1 && h < 0.5) shore.push({ x, z, o: r() }); }
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const dir = V(-0.5, 0.42, -1); w.setSun(dir, 1, 0); sunS.place(dir, 0.55);
    const rise = ease(sstep(0.0, 0.46, p)), grown = sstep(0.6, 0.8, p);
    w.terr.mesh.scale.y = 0.02 + rise * 0.98;
    w.terr.setGreen(sstep(0.42, 0.74, p));
    F.setGrow(sstep(0.55, 1, p));
    M.group.visible = grown > 0.001; M.group.scale.y = Math.max(grown, 0.001); M.group.position.y = (1 - grown) * 0.05;
    const pos = foam.geometry.attributes.position;
    shore.forEach((s, i) => pos.setXYZ(i, s.x + Math.sin(t * 1.4 + i) * 0.25, 0.12 + Math.abs(Math.sin(t * 2 + s.o * 6.28)) * 0.5 * (1 - rise * 0.8), s.z + Math.cos(t * 1.2 + i) * 0.25));
    pos.needsUpdate = true; foam.material.opacity = arc(p / 0.62) * 0.65;
    if (!sh && p > 0.1) { sh = true; c.sfx('rumble'); }
    camera.position.set(lerp(-26, 10, ease(p)), 17 + Math.sin(p * 2) * 2, lerp(34, 8, p)); camera.lookAt(0, 1 + rise * 2, -8);
  };
};

// a fully grown landscape with a time-of-day, shared by the fourth and seventh days
function landscape(c, opts = {}) {
  const w = world(c, { look: opts.look, terrain: { mount: opts.mount ?? 0.8, seed: opts.seed ?? 3, clearing: opts.clearing || 0 } });
  w.water.u.uAmp.value = 0.5;
  w.terr.setGreen(1);
  const F = (opts.look ? leafyForest : forest)(w.terr, { n: 300, seed: 5, skip: opts.clearing ? opts.clearing * 0.9 : 0, avoid: opts.treeAvoid }); F.setGrow(1); c.scene.add(F.group);
  if (opts.look) { const M = meadow(w.terr, { radius: (opts.clearing || 14) + 9, avoid: opts.avoid }); c.scene.add(M.group); w.anim = M.update; }
  return { w, F };
}

SCENES.lightsday = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { look: true });
  w.water.u.uAmp.value = 0.8;
  const sunS = sunSprite(w, scene);
  const moon = glow(0xcfe0ff, 90, 0, 1), moonDisc = new THREE.Mesh(new THREE.SphereGeometry(13, 40, 28), new THREE.MeshBasicMaterial({ color: 0xdde6f2, fog: false }));
  scene.add(moon, moonDisc);
  skin(moonDisc, 'moon', 0xffffff, 1.5);
  // the stars that stand out, flaring into view as night falls, and now and then a falling one
  const r = rng(71), bright = Array.from({ length: 46 }, () => { const s = raySprite(r() > 0.5 ? 0xcfe0ff : 0xffe6c0, 7 + r() * 12, 0), a = (r() - 0.5) * 2.4; s.position.set(Math.sin(a) * 440, 40 + r() * 240, -Math.cos(a) * 440); s.userData = { o: r() * 6, at: r() }; scene.add(s); return s; });
  const shooter = cloud(60, () => {}, { size: 1.6, color: 0xffffff, op: 0 }); scene.add(shooter);
  return (p, t) => {
    tick(w, t, camera);
    const a = lerp(0.12, 0.12 + Math.PI * 2 * 1.02, p);
    const dir = V(Math.cos(a) * 0.9, Math.sin(a) * 0.62 + 0.03, -0.55);
    const day = clamp(dir.y * 3 + 0.35), night = 1 - clamp(dir.y * 3.2 + 0.7);
    w.setSun(dir, day, night);
    w.sky.u.uCloud.value = 0.36 - night * 0.2;
    sunS.place(dir, clamp(dir.y * 6 + 1));
    const md = V(-dir.x * 0.45, 0.18 + Math.abs(dir.y) * 0.16, -0.8).normalize(); // opposite the sun, kept in view
    moonDisc.position.copy(md).multiplyScalar(480); moon.position.copy(moonDisc.position);
    const mv = clamp(-dir.y * 4 + 0.2); moon.material.opacity = mv * 0.62; moonDisc.visible = mv > 0.02; moonDisc.material.color.setScalar((0.55 + mv * 0.45) * 1.5);
    if (night > 0.02) { // moonlight: the lesser light rules the night
      w.lights.d.position.copy(md).multiplyScalar(60); w.lights.d.color.set(0xa8c4ff); w.lights.d.intensity = 1.15 * night;
      w.lights.a.intensity = Math.max(w.lights.a.intensity, 0.5 * night);
      w.water.u.uSunDir.value.copy(md); w.water.u.uSunCol.value.set(0.55, 0.68, 1).multiplyScalar(night * 0.75);
      w.sky.u.uTop.value.lerp(col(0x050b22), night * 0.9); w.sky.u.uMid.value.lerp(col(0x16264e), night * 0.9); w.water.u.uHaze.value.copy(w.sky.u.uMid.value); scene.fog.color.copy(w.sky.u.uMid.value);
    }
    bright.forEach((s) => { s.material.opacity = sstep(s.userData.at * 0.6 + 0.2, 1, night) * (0.55 + 0.45 * Math.sin(t * 2.2 + s.userData.o)); s.material.rotation = s.userData.o; });
    const sk = (t % 5) / 1.1, pos = shooter.geometry.attributes.position;
    for (let i = 0; i < 60; i++) { const k = clamp(sk - i * 0.006); pos.setXYZ(i, 190 - k * 190, 210 - k * 75, -380); }
    pos.needsUpdate = true; shooter.material.opacity = sk < 1 ? arc(sk) * night : 0;
    camera.position.set(Math.sin(p * 0.7) * 4, 7, 24); camera.lookAt(0, 9 + Math.sin(p * 0.7) * 1, -40);
  };
};

SCENES.horizon = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false, look: true });
  w.water.u.uAmp.value = 1.15;
  const sunS = sunSprite(w, scene);
  w.lights.a.groundColor.set(0x243a58);
  const spray = splash(scene, 340, 81), spout = splash(scene, 200, 82), drops = Array.from({ length: 6 }, (_, i) => splash(scene, 70, 90 + i));
  const big = swimmer('whale', 9), far = swimmer('whale', 6); scene.add(big.g, far.g);
  const pod = Array.from({ length: 6 }, (_, i) => { const d = swimmer('dolphin', 2.6); scene.add(d.g); return { d, o: i * 0.27, x: -9 + i * 1.7, z: -9 - (i % 3) * 2.4 }; });
  // a school of fish flashing at the surface
  const r = rng(91), school = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0xd8e6f2, roughness: 0.2, metalness: 0.6 }), 90);
  const fd = Array.from({ length: 90 }, () => ({ o: r(), x: (r() - 0.5) * 7, z: (r() - 0.5) * 4, s: 0.7 + r() * 0.7 }));
  school.frustumCulled = false; scene.add(school);
  const birds = Array.from({ length: 25 }, (_, i) => { const b = bird(0x22160e, 0.62 + r() * 0.24); scene.add(b.g); const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; return { b, row, side, o: r() * 6 }; });
  const gulls = Array.from({ length: 5 }, (_, i) => { const b = bird(0xf4efe6, 0.9); scene.add(b.g); return { b, a: i * 1.3, rr: 5 + i * 1.4, y: 5 + i * 0.8 }; });
  const o = new THREE.Object3D();
  let sh = false, sp1 = false;
  return (p, t) => {
    tick(w, t, camera);
    const dir = V(0.2, 0.12 + p * 0.06, -1); w.setSun(dir, 0.75, 0); sunS.place(dir, 0.55);
    w.sky.u.uMid.value.lerp(col(0xffa860), 0.55); w.water.u.uHaze.value.copy(w.sky.u.uMid.value); w.water.u.uDeep.value.set(0x0a3050); w.sky.u.uCloud.value = 0.42;
    // the great whale rises out of the sea and falls back
    const k = (p - 0.34) / 0.34, on = k > 0 && k < 1;
    big.g.visible = on; big.swim(t);
    if (on) { big.g.position.set(lerp(-12, -4, k), -5 + Math.sin(k * Math.PI) * 6.4, -24); big.g.rotation.set(Math.sin(k * 3.14) * 0.5, 0, lerp(1.35, -1.15, k)); }
    spray(k < 0.5 ? -11 : -4.2, -24, k < 0.5 ? (p - 0.35) / 0.15 : (p - 0.61) / 0.17, k < 0.5 ? 1.5 : 2.6, 1.5);
    if (!sp1 && p > 0.62) { sp1 = true; c.sfx('rumble'); }
    // another surfaces further off and blows
    far.g.position.set(17 - p * 9, -0.55 + Math.sin(t * 0.7) * 0.3, -34); far.g.rotation.set(0, Math.PI, Math.sin(t * 0.7) * -0.06); far.swim(t);
    const blow = (t % 5.5) / 1.7; spout(17 - p * 9 - 2, -34, blow < 1 ? blow : 0, 1.5, 0.35);
    pod.forEach((q, i) => {
      const j = (t * 0.34 + q.o) % 1.5, up = j < 1, x = q.x + ((t * 1.5 + q.o * 9) % 22) - 6;
      q.d.g.visible = up; q.d.swim(t + i);
      if (up) { q.d.g.position.set(x, -0.7 + Math.sin(j * Math.PI) * 2.5, q.z); q.d.g.rotation.set(0, 0, lerp(0.95, -0.95, j)); }
      drops[i](x + (j > 0.5 ? 0.4 : -0.4), q.z, j > 0.78 ? (j - 0.78) / 0.5 : j < 0.4 ? j / 0.4 : 0, 0.55);
    });
    fd.forEach((f, i) => { const j = (t * 0.45 + f.o) % 1; o.position.set(7 + f.x * 1.3 + j * 1.8, Math.sin(j * Math.PI) * 0.9 * f.s - 0.35, -6 + f.z * 1.4); o.rotation.set(0, 0, -Math.PI / 2 + Math.cos(j * Math.PI) * 0.9); o.scale.setScalar(f.s); o.updateMatrix(); school.setMatrixAt(i, o.matrix); });
    school.instanceMatrix.needsUpdate = true;
    const lead = (p * 0.8 + 0.12) % 1;
    birds.forEach((q, i) => { q.b.g.position.set(lerp(-34, 30, lead) - q.row * 1.15, 11.5 + Math.sin(t * 0.8 + q.o) * 0.35 - q.row * 0.05, -28 + q.side * q.row * 0.95); q.b.flap(Math.sin(t * 5 + i * 0.5) * 0.55 + 0.1); });
    gulls.forEach((q, i) => { const a = q.a + t * (0.32 - i * 0.02); q.b.g.position.set(5 + Math.cos(a) * q.rr, q.y + Math.sin(a * 2) * 0.6, -14 + Math.sin(a) * q.rr * 0.5); q.b.g.rotation.set(0.28, -a - Math.PI / 2, 0); q.b.flap(Math.sin(t * 4 + i * 2) * 0.4 + 0.08); });
    if (!sh && p > 0.1) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p) * 3, 2.7, 11); camera.lookAt(-1, 4.2 + p * 0.8, -26);
  };
};

SCENES.garden = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { mount: 0.35, seed: 2, clearing: 15 });
  const sunS = sunSprite(w, scene);
  const dir = V(-0.4, 0.38, -1);
  w.setSun(dir, 1, 0);
  const y0 = w.terr.hf(0, 0);
  // the Tree of Life
  const tree = new THREE.Group(), tm = new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 1 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 3.4, 8), tm); trunk.position.y = 1.7; tree.add(trunk);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 2), new THREE.MeshStandardMaterial({ color: 0xffd070, emissive: 0xc8841a, emissiveIntensity: 1.2, roughness: 0.8 })); crown.position.y = 4.6; tree.add(crown);
  const tg = glow(0xffd070, 16, 0.55, 1.4); tg.position.y = 4.6; tree.add(tg);
  tree.position.set(-1, y0, -6); scene.add(tree);
  const sparks = cloud(160, (i, o) => { o.x = o.y = o.z = 0; }, { size: 0.12, color: 0xffe0a0 }); tree.add(sparks);
  const r = rng(101), sd = Array.from({ length: 160 }, () => ({ o: r(), a: r() * 6.28, rr: r() * 2.6, sp: 0.2 + r() * 0.3 }));
  // animals
  const an = [[0xb98a56, 1.1, 0.5], [0xd0c8b0, 1.0, 0.9], [0x8a6a44, 1.3, 0.4], [0xc8a070, 0.9, 0.55], [0xe0d8c0, 0.7, 0.3], [0x9a7048, 1.0, 0.5]].map(([cc, s, l], i) => { const a = animal(cc, s * 1.2, l); scene.add(a.root); return { a, ph: i * 1.1, rr: 6 + i * 1.8, sp: 0.04 + i * 0.006 }; });
  // the light of the Creator: a soft beam from above, never a figure
  const beam = softBeam(0.4, 3, 40);
  beam.position.set(3, y0 + 20, 2); scene.add(beam);
  const mat = glowMat(0xffd89a, 1.1), mat2 = glowMat(0xffe2c8, 1.1);
  const adam = figure(mat, 1.85), eve = figure(mat2, 1.7);
  adam.root.position.set(3, y0, 2); eve.root.position.set(5, y0, 2.3); adam.root.rotation.y = -0.5; eve.root.rotation.y = -0.9;
  scene.add(adam.root, eve.root);
  const swirl = cloud(900, () => {}, { size: 0.16, color: 0xe2b06a });
  const sw = Array.from({ length: 900 }, () => { const v = {}; unitDir(r, v); return { x: v.x * (3 + r() * 5), y: v.y * (2 + r() * 4) + 2, z: v.z * (3 + r() * 5), a: r() * 6.28 }; });
  scene.add(swirl);
  let s1 = false, s2 = false;
  return (p, t) => {
    tick(w, t, camera);
    sunS.place(dir, 0.65);
    tree.scale.setScalar(0.4 + ease(sstep(0, 0.3, p)) * 0.6);
    crown.material.emissiveIntensity = 1 + Math.sin(t * 1.4) * 0.25;
    const sp = sparks.geometry.attributes.position;
    for (let i = 0; i < 160; i++) { const d = sd[i], k = (d.o + t * d.sp) % 1; sp.setXYZ(i, Math.cos(d.a + t * 0.2) * d.rr, 3 + k * 5, Math.sin(d.a + t * 0.2) * d.rr); }
    sp.needsUpdate = true;
    an.forEach((q, i) => { const a = q.ph + t * q.sp; const x = Math.cos(a) * q.rr, z = Math.sin(a) * q.rr * 0.8 - 2; q.a.root.position.set(x, w.terr.hf(x, z), z); q.a.root.rotation.y = -a - Math.PI / 2 + (q.sp ? 0 : 0); q.a.walk(t); q.a.root.visible = sstep(0.0 + i * 0.03, 0.15 + i * 0.03, p) > 0.01; q.a.root.scale.setScalar(1.2 * ease(sstep(0 + i * 0.03, 0.15 + i * 0.03, p)) * 1 + 0.001); });
    // Adam forms from the dust of the ground, then breath of life
    const f = ease(sstep(0.2, 0.46, p)), g = ease(sstep(0.42, 0.6, p));
    if (!s1 && p > 0.22) { s1 = true; c.sfx('shimmer'); }
    const sp2 = swirl.geometry.attributes.position;
    for (let i = 0; i < 900; i++) { const d = sw[i], k = f; const tx = 3 + Math.cos(d.a + i) * 0.2, ty = y0 + 0.2 + (i / 900) * 1.8, tz = 2 + Math.sin(d.a + i) * 0.15; const a = d.a + t * (1.2 - k); sp2.setXYZ(i, lerp(3 + d.x * Math.cos(a) - d.z * Math.sin(a) * 0.0 + Math.sin(a) * 0.8, tx, k), lerp(y0 + d.y, ty, k), lerp(2 + d.z + Math.cos(a) * 0.8, tz, k)); }
    sp2.needsUpdate = true; swirl.material.opacity = 1 - g;
    mat.uniforms.uOp.value = g; adam.root.visible = g > 0.01;
    adam.armL.rotation.z = 0.12 + Math.sin(t * 0.8) * 0.02; adam.armR.rotation.z = -0.12;
    beam.material.opacity = Math.sin(clamp((p - 0.3) / 0.35) * Math.PI) * 0.22;
    const e = ease(sstep(0.62, 0.82, p));
    if (!s2 && p > 0.63) { s2 = true; c.sfx('shimmer'); }
    mat2.uniforms.uOp.value = e; eve.root.visible = e > 0.01; eve.armL.rotation.z = 0.1; eve.armR.rotation.z = -0.1;
    const a = p * 0.5 + 0.5;
    camera.position.set(3 + Math.sin(a) * 9, y0 + 2.4 + p, 2 + Math.cos(a) * 9); camera.lookAt(2.2, y0 + 2.2, -1);
  };
};

SCENES.rest = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { look: true, mount: 0.8, seed: 3 });
  const sunS = sunSprite(w, scene);
  const flock = Array.from({ length: 11 }, () => { const b = bird(0x2a1c14, 0.7); scene.add(b.g); return b; });
  const fl = cloud(120, (i, o) => { const r = rng(i + 3); o.x = (r() - 0.5) * 50; o.y = 1 + r() * 7; o.z = (r() - 0.5) * 40 - 4; }, { size: 0.28, color: 0xffe9a0 });
  const fb = Float32Array.from(fl.geometry.attributes.position.array); scene.add(fl);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const a = lerp(0.16, -0.02, p);
    const dir = V(-0.55, a, -1); const day = clamp(a * 5 + 0.2);
    w.setSun(dir, day, sstep(0.3, 1, p) * 0.9); sunS.place(dir, 0.75);
    flock.forEach((b, i) => { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; b.g.position.set(-44 + p * 62 - row * 1.5, 17 + Math.sin(t + i) * 0.3, -46 + side * row * 1.3); b.flap(Math.sin(t * 3.4 + i * 0.6) * 0.45); });
    if (!sh && p > 0.1) { sh = true; c.sfx('shimmer'); }
    const pos = fl.geometry.attributes.position;
    for (let i = 0; i < 120; i++) pos.setXYZ(i, fb[i * 3] + Math.sin(t * 0.5 + i) * 1.2, fb[i * 3 + 1] + Math.sin(t * 0.7 + i * 2) * 0.6, fb[i * 3 + 2] + Math.cos(t * 0.4 + i) * 1.2);
    pos.needsUpdate = true; fl.material.opacity = sstep(0.2, 0.7, p) * 0.9;
    camera.position.set(0, 6 + ease(p) * 13, 28 + p * 10); camera.lookAt(0, 4 + p * 3, -40);
  };
};

// ================= QURAN =================
SCENES.splitcosmos = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208);
  stars(scene, 1500, 280);
  const r = rng(111), N = 2600, dirs = [];
  const shell = cloud(N, (i, o) => { unitDir(r, o); dirs.push({ x: o.x, y: o.y, z: o.z }); o.x = o.y = o.z = 0; o.r = 0.7 + r() * 0.3; o.g = 0.6 + r() * 0.4; o.b = 1; }, { size: 0.13, vc: true });
  scene.add(shell);
  const orb = glow(0xfff2cc, 5, 1, 2), orb2 = glow(0xfff6e0, 2.4, 1, 3);
  scene.add(orb, orb2);
  const E = planet(0.9, { seed: 9, photo: 'earth' }); E.sun.set(-1, 0.3, 0.6); E.u.uCloud.value = 0.5; E.root.visible = false; scene.add(E.root);
  const flash = glow(0xffffff, 60, 0, 2); scene.add(flash);
  const sky = spaceSky(); sky.u.uStars.value = 0.55; scene.add(sky.mesh);
  const nr = rng(117), nebula = Array.from({ length: 46 }, (_, i) => { const v = {}; unitDir(nr, v); const q = puff([0x5a3a9a, 0x2a5aa8, 0xa84a6a, 0xc8804a][i % 4], 1, 0); q.material.blending = THREE.AdditiveBlending; q.userData = { x: v.x, y: v.y * 0.55, z: v.z, far: 7 + nr() * 17, wide: 6 + nr() * 11 }; scene.add(q); return q; });
  const burst = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 200), new THREE.MeshBasicMaterial({ color: col(0xffe6c0, 1.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); burst.rotation.x = -0.65; scene.add(burst);
  // six rings of one flat disc, one for each of the six periods, appearing one by one while the narration speaks of them
  const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];
  const disc = new THREE.Group(); disc.rotation.set(0.92, -0.03, 0); scene.add(disc);
  // inner and outer colour of each ring: warm near the young star, dusty further out, icy at the edge
  const TINT = [[0xfff0cf, 0xf2c882], [0xf4c47a, 0xd68f4c], [0xe8d2a8, 0xb4946f], [0xdc9a60, 0x9c5a36], [0xc07a55, 0x7a4436], [0xb9bccb, 0x66779a]];
  const rings = TINT.map(([inner, outer], i) => {
    const R = 2.6 + i * 1.5, w = [0.92, 1.08, 1.16, 1.08, 1.02, 0.94][i], rIn = R - w / 2, rOut = R + w / 2, spin = 2.4 / Math.pow(R, 1.5);
    const g = new THREE.Group(); disc.add(g);
    // the band itself: many fine ringlets with soft edges and grain that drifts round with the orbit
    const m = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 220, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uIn: { value: rIn }, uOut: { value: rOut }, uA: { value: col(inner) }, uB: { value: col(outer) }, uOp: { value: 0 }, uSweep: { value: 0 }, uTurn: { value: 0 }, uSeed: { value: i * 17.3 } },
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uIn,uOut,uOp,uSweep,uTurn,uSeed; uniform vec3 uA,uB; varying vec2 vP;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){
  float r=length(vP), u=(r-uIn)/(uOut-uIn);
  float edge=smoothstep(0.,.14,u)*smoothstep(1.,.8,u);
  float lanes=.28+.55*n(vec2(r*11.+uSeed,.5))+.5*n(vec2(r*34.+uSeed,2.5));
  lanes*=.45+.55*smoothstep(.28,.5,n(vec2(r*6.+uSeed*2.,7.5)));
  float c=cos(uTurn), s=sin(uTurn); vec2 q=mat2(c,s,-s,c)*vP;
  float grain=.62+.5*n(q*13.+uSeed)+.3*n(q*2.1+uSeed);
  float a=fract(atan(vP.y,vP.x)/6.28318+uSeed*.13);
  float shown=smoothstep(uSweep,uSweep-.07,a);
  float head=smoothstep(.07,0.,abs(a-uSweep+.04))*step(uSweep,1.04);
  vec3 col=mix(uA,uB,smoothstep(0.,1.,u))*(1.12-.3*u);
  float alpha=edge*lanes*grain*uOp;
  gl_FragColor=vec4(col*(1.+head*1.6),alpha*(shown+head*.5)*.82);
}`,
    }));
    // dust and small rocks riding in the band
    const rr = rng(200 + i), tone = col(inner);
    const dust = cloud(420 + i * 130, (k, o) => { const a = rr() * Math.PI * 2, d = rIn + (rOut - rIn) * (0.5 + (rr() - 0.5) * (rr() + 0.35)); o.x = Math.cos(a) * d; o.y = Math.sin(a) * d; o.z = (rr() - 0.5) * 0.14; const b = 0.35 + rr() * 0.75; o.r = tone.r * b; o.g = tone.g * b; o.b = tone.b * b; }, { size: 0.085, vc: true, op: 0 });
    // the young planet that sweeps the gap beside its ring, lit from the middle
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.13 + [0, 0.03, 0.02, 0.12, 0.09, 0.05][i], 24, 16), new THREE.ShaderMaterial({
      transparent: true, uniforms: { uC: { value: col(outer, 1.25) }, uOp: { value: 0 } },
      vertexShader: 'varying vec3 vN,vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: 'uniform vec3 uC; uniform float uOp; varying vec3 vN,vW; void main(){ float d=max(dot(normalize(vN),normalize(-vW)),0.); vec3 V=normalize(cameraPosition-vW); float rim=pow(1.-max(dot(normalize(vN),V),0.),3.); gl_FragColor=vec4(uC*(.12+1.15*d)+uC*rim*.45,uOp); }',
    }));
    const halo = glow(outer, 0.9, 0, 1.1); moon.add(halo); g.add(m, dust, moon);
    return { g, m, dust, moon, halo, R, orbit: rOut + 0.2, spin, at: 0.07 + i * 0.043 };
  });
  const SPLIT = 0.36; let boomed = false;
  return (p, t) => {
    const pre = p < SPLIT, k = clamp((p - SPLIT) / (1 - SPLIT));
    // while the disc forms, the star draws in so the rings can be seen; it swells again just before the burst
    const calm = sstep(0.03, 0.1, p) * (1 - sstep(0.29, SPLIT, p));
    if (c.bloom) { c.bloom.strength = pre ? lerp(0.7, 0.34, calm) : lerp(0.34, 0.7, sstep(0, 0.1, k)); c.bloom.threshold = 0.98; }
    orb.material.opacity = pre ? 1 : 1 - sstep(0, 0.25, k); orb.scale.setScalar(5 * (1 + Math.sin(t * 3) * 0.05) * (pre ? (0.6 + p * 1.2) * (1 - calm * 0.55) : 1 + k * 3)); orb2.material.opacity = orb.material.opacity;
    orb2.scale.setScalar((2.4 + Math.sin(t * 5) * 0.2) * (1 - calm * 0.35));
    if (!boomed && p >= SPLIT) { boomed = true; c.sfx('boom'); }
    flash.material.opacity = (p >= SPLIT ? 1 - sstep(0, 0.18, k) : 0) * 0.16;
    sky.mesh.position.copy(camera.position); sky.u.uTime.value = t;
    const out = pre ? 0 : 1 - Math.pow(1 - clamp(k / 0.75), 3);
    nebula.forEach((q, i) => { const d = q.userData, far = 1 + out * d.far; q.position.set(d.x * far, d.y * far, d.z * far); q.scale.set(1 + out * d.wide * 1.3, 1 + out * d.wide * 0.55, 1); q.material.opacity = Math.min(1, out * 3) * (0.13 - 0.06 * sstep(0.4, 1, k)); q.material.rotation = i + t * 0.02; });
    const bk = pre ? 0 : clamp(k / 0.35); burst.scale.setScalar(0.5 + bk * 26); burst.material.opacity = arc(bk) * 0.32;
    const pos = shell.geometry.attributes.position, rad = pre ? 0.9 + Math.sin(t * 4) * 0.05 : 0.9 + ease(sstep(0, 0.6, k)) * 15;
    for (let i = 0; i < N; i++) { const d = dirs[i]; pos.setXYZ(i, d.x * rad, d.y * rad, d.z * rad); }
    pos.needsUpdate = true;
    E.root.visible = !pre; E.root.position.set(lerp(0, -4, ease(sstep(0, 0.5, k))), 0, 0); E.root.scale.setScalar(0.3 + ease(sstep(0, 0.4, k))); E.mesh.rotation.y = t * 0.2; E.u.uTime.value = t;
    const dim = 1 - sstep(0.5, 0.8, p) * 0.7;
    rings.forEach((o, i) => {
      const q = ease(sstep(o.at, o.at + 0.04, p)), pulse = Math.sin(clamp((p - o.at) / 0.05) * Math.PI), u = o.m.material.uniforms;
      u.uOp.value = Math.min(1, q * 3) * (1 + pulse * 0.35) * dim; u.uSweep.value = sstep(o.at, o.at + 0.045, p) * 1.12; u.uTurn.value = t * o.spin;
      o.g.scale.setScalar(0.94 + q * 0.06); o.g.visible = p > o.at;
      o.dust.rotation.z = t * o.spin; o.dust.material.opacity = q * 0.8 * dim;
      const a = t * o.spin * 1.6 + i * 2.1; o.moon.position.set(Math.cos(a) * o.orbit, Math.sin(a) * o.orbit, 0); o.moon.material.uniforms.uOp.value = q * Math.max(dim, 0.55); o.halo.material.opacity = q * 0.28 * dim;
    });
    const idx = Math.floor((p - 0.07) / 0.043);
    c.label(p < 0.07 || p >= SPLIT + 0.02 ? '' : idx >= 6 ? 'Six periods' : `${ORD[Math.max(0, idx)]} period`);
    const zk = camera.aspect < 1 ? 1.5 : 1; camera.position.set(Math.sin(p * 1.1) * 3 * zk, (7 + p * 2) * zk, (19 + p * 5) * zk); camera.lookAt(0, 0, 0);
  };
};

SCENES.smoke7 = (c) => {
  const { scene, camera } = c;
  c.bloom.strength = 0.55; c.bloom.threshold = 0.95;
  const sky = spaceSky(); sky.u.uStars.value = 0.5; scene.add(sky.mesh);
  const smoke = heavensVolume(); scene.add(smoke.mesh);
  const E = planet(0.9, { seed: 4, photo: 'earth' }); E.sun.set(-1, 0.3, 0.6); scene.add(E.root);
  // the sun and the moon, each moving along its own course inside the lowest heaven
  const orbit = (rr, tilt, hex) => { const g = new THREE.Group(); g.rotation.set(0.25, 0, tilt); const line = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.008, 6, 160), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); line.rotation.x = Math.PI / 2; const body = new THREE.Group(); g.add(line, body); scene.add(g); return { line, body, rr }; };
  const sun = orbit(1.85, 0.3, 0xffd070), moon = orbit(1.45, -0.35, 0xb8d0ff);
  sun.body.add(glow(0xffd070, 1.1, 1, 2.2), glow(0xffffff, 0.35, 1, 2.5)); moon.body.add(glow(0xdfe8ff, 0.5, 1, 1.8));
  let sh = false;
  return (p, t) => {
    sky.mesh.position.copy(camera.position); sky.u.uTime.value = t; E.mesh.rotation.y = t * 0.2; E.u.uTime.value = t;
    const form = ease(sstep(0.28, 0.72, p)), cut = ease(sstep(0.46, 0.74, p));
    smoke.u.uTime.value = t; smoke.u.uForm.value = form; smoke.u.uCut.value = cut;
    if (!sh && p > 0.34) { sh = true; c.sfx('shimmer'); }
    const sk = sstep(0.55, 0.82, p);
    for (const [o, sp, ph] of [[sun, 0.42, 0.6], [moon, 0.75, 3.4]]) { const a = t * sp + ph; o.body.position.set(Math.cos(a) * o.rr, 0, Math.sin(a) * o.rr); o.body.visible = sk > 0.01; o.body.scale.setScalar(sk); o.line.material.opacity = sk * 0.4; }
    const a = lerp(-0.7, 0.18, ease(p)), d = lerp(13, camera.aspect < 1 ? 36 : 22.5, ease(sstep(0.1, 0.75, p)));
    camera.position.set(Math.sin(a) * d, d * lerp(0.1, 0.3, p), Math.cos(a) * d); camera.lookAt(0, 0, 0);
    // the opening faces a little to one side of the viewer, so the layers have depth
    smoke.u.uCutN.value.set(Math.sin(a + 0.95), 0.62, Math.cos(a + 0.95)).normalize();
  };
};

SCENES.earthready = (c) => {
  const { scene, camera } = c;
  const w = world(c, { look: true, terrain: { mount: 1.5, seed: 5 } });
  w.water.mesh.position.y = -3; w.water.u.uAmp.value = 0.7;
  const path = (p) => [lerp(-14, 8, ease(p)), lerp(34, 22, p)];
  const F = leafyForest(w.terr, { n: 340, seed: 6, avoid: nearPath(path, 6) }); scene.add(F.group);
  const M = meadow(w.terr, { n: 6000, radius: 32, flowers: 700, seed: 62 }); scene.add(M.group);
  const sunS = sunSprite(w, scene); scene.fog.density = 0.0042;
  // mountains set firm like pegs
  const peaks = [[-30, -40, 13, 19], [-8, -52, 17, 26], [19, -46, 12, 18], [36, -26, 11, 16], [-44, -14, 12, 15], [6, -70, 20, 24]].map(([x, z, rad, h], i) => { const m = peak(rad, h, 20 + i * 7); m.position.set(x, 0, z); scene.add(m); return { m, h, at: 0.04 + i * 0.045 }; });
  // water from the sky, then springs running down from the high ground
  const streams = springs(w.terr, 5); streams.forEach((q) => scene.add(q.mesh));
  const pr = rng(133), palms = [];
  for (let tries = 0; palms.length < 9 && tries < 3000; tries++) { const x = (pr() - 0.5) * 44, z = (pr() - 0.5) * 36 - 4, h = w.terr.hf(x, z); if (h < 0.5 || h > 3.2 || nearPath(path, 7)(x, z) || palms.some((q) => Math.hypot(q.x - x, q.z - z) < 4)) continue; const q = datePalm(3.6 + pr() * 2, 5 + palms.length); q.root.position.set(x, h - 0.1, z); scene.add(q.root); palms.push({ ...q, x, z, h }); }
  const RN = 2600, rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0, depthWrite: false }));
  const r = rng(131), rd = Array.from({ length: RN }, () => ({ x: (r() - 0.5) * 80, z: (r() - 0.5) * 80 - 4, o: r(), sp: 0.7 + r() * 0.5 }));
  const rp = new Float32Array(RN * 6); rain.geometry.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rain.frustumCulled = false; scene.add(rain);
  let sh = false;
  w.anim = M.update;
  return (p, t) => {
    tick(w, t, camera);
    const rk = Math.sin(sstep(0.3, 0.84, p) * Math.PI), dir = V(-0.5, 0.4, -1);
    w.setSun(dir, 0.75 + 0.25 * sstep(0.5, 1, p) - rk * 0.2, 0); sunS.place(dir, (0.5 * sstep(0.6, 1, p) + 0.2) * (1 - rk));
    // rain clouds gather, then clear
    w.sky.u.uCloud.value = 0.3 + rk * 0.55; w.sky.u.uCloudLit.value.lerp(col(0x8a96ac), rk * 0.8); w.sky.u.uCloudDark.value.lerp(col(0x333d52), rk * 0.85); w.sky.u.uSunCol.value.multiplyScalar(1 - rk * 0.75);
    const rise = ease(sstep(0, 0.38, p));
    w.terr.mesh.scale.y = 0.05 + rise * 0.95;
    peaks.forEach((q) => { const k = ease(sstep(q.at, q.at + 0.26, p)); q.m.position.y = lerp(-q.h * 0.62, q.h * 0.5 - 3.4, k); q.m.visible = k > 0.001; });
    if (!sh && p > 0.05) { sh = true; c.sfx('rumble'); }
    w.water.mesh.position.y = lerp(-4, -1.8, sstep(0.4, 0.9, p)); w.water.u.uSunCol.value.multiplyScalar(0.5);
    w.terr.setGreen(sstep(0.5, 0.86, p)); F.setGrow(sstep(0.58, 0.96, p));
    const green = sstep(0.55, 0.78, p); M.group.visible = green > 0.001; M.group.scale.y = Math.max(green, 0.001);
    palms.forEach((q, i) => { const k = ease(sstep(0.62 + i * 0.015, 0.8 + i * 0.015, p)); q.root.visible = k > 0.01; q.root.scale.setScalar(Math.max(k, 0.01)); q.sway(t); });
    streams.forEach((q, i) => { q.u.uTime.value = t + i * 4; q.u.uFlow.value = ease(sstep(0.5 + i * 0.025, 0.76 + i * 0.025, p)) * 1.14; q.mesh.visible = p > 0.5; });
    rain.material.opacity = rk * 0.34;
    for (let i = 0; i < RN; i++) { const q = rd[i], k = (q.o + t * q.sp * 0.9) % 1, y = 32 - k * 36; rp[i * 6] = q.x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = q.z; rp[i * 6 + 3] = q.x - 0.22; rp[i * 6 + 4] = y - 1.4; rp[i * 6 + 5] = q.z; }
    rain.geometry.attributes.position.needsUpdate = true;
    const [cx, cz] = path(p);
    camera.position.set(cx, 13 + Math.sin(p * 3) * 1.2, cz); camera.lookAt(0, 3 + p * 2, -12);
  };
};

// Adam in the Quran is shown only as light
SCENES.clay = (c) => {
  const { scene, camera } = c;
  c.bloom.strength = 0.55;
  const sky = genesisSky(); scene.add(sky.mesh);
  sky.u.uTop.value.set(0x0c0818); sky.u.uMid.value.set(0x7a3418); sky.u.uBot.value.set(0x140804); sky.u.uSunDir.value.set(0.18, 0.07, -1).normalize(); sky.u.uSunCol.value.set(1, 0.5, 0.2);
  sky.u.uStars.value = 0.5; sky.u.uCloud.value = 0.34; sky.u.uCloudLit.value.set(0xb86030); sky.u.uCloudDark.value.set(0x1a0a14);
  scene.fog = new THREE.FogExp2(0x3a180c, 0.014);
  scene.add(crackedGround(70));
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + 0.3, m = peak(11 + (i % 3) * 4, 5 + (i % 4) * 2.2, 40 + i); m.position.set(Math.sin(a) * 48, 1.6, Math.cos(a) * 48); m.material.color.set(0x9a5a3a); scene.add(m); }
  const pool = mudPool(3.6); scene.add(pool.mesh);
  const geo = new THREE.SphereGeometry(1, 96, 64), base = Float32Array.from(geo.attributes.position.array);
  const cc = new Float32Array(geo.attributes.position.count * 3), c1 = new THREE.Color(0x3a1c0c), c2 = new THREE.Color(0xa8663a), ct = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) { const n = fbm2(base[i * 3] * 3.1 + 2, base[i * 3 + 1] * 3.1 + base[i * 3 + 2] * 2.3, 7); ct.copy(c1).lerp(c2, n * n * 1.7); cc.set([ct.r, ct.g, ct.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.36, metalness: 0.08, emissive: 0xffa030, emissiveIntensity: 0, transparent: true });
  const lump = new THREE.Mesh(geo, mat); scene.add(lump);
  const key = new THREE.DirectionalLight(0xffc890, 2.6); key.position.set(-7, 9, 6);
  const rim = new THREE.DirectionalLight(0xff7830, 3); rim.position.set(3, 3, -10);
  scene.add(key, rim, new THREE.HemisphereLight(0x8a70a0, 0x2a1008, 0.7));
  // clay drawn up from the mud, then light coming down into it
  const r = rng(141), N = 700, dd = Array.from({ length: N }, () => ({ a: r() * 6.283, d: 0.6 + r() * 2.6, o: r(), v: 0.5 + r() }));
  const drops = cloud(N, () => {}, { size: 0.13, color: 0x9a5426, op: 0, additive: false }); scene.add(drops);
  const M = 600, ribbon = cloud(M, () => {}, { size: 0.16, color: 0xffeec0, op: 0 }); scene.add(ribbon);
  const motes = cloud(260, (i, o) => { o.x = (r() - 0.5) * 16; o.y = r() * 9; o.z = (r() - 0.5) * 16; }, { size: 0.07, color: 0xffc880, op: 0.7 }); scene.add(motes);
  const mb = Float32Array.from(motes.geometry.attributes.position.array);
  const beam = softBeam(0.5, 4, 40, 0xffe8c0); beam.position.y = 20; scene.add(beam);
  const col1 = column(0xfff0c0, 4.4, 0.55, 1.1); scene.add(col1.root); col1.setOp(0);
  const floor = geometricFloor(8); floor.u.uReach.value = 1.2; scene.add(floor.mesh);
  const pos = geo.attributes.position; let sh = false;
  return (p, t) => {
    sky.mesh.position.copy(camera.position); sky.u.uTime.value = t; col1.mat.uniforms.uTime.value = t; pool.u.uTime.value = t; floor.u.uTime.value = t;
    const born = ease(sstep(0.02, 0.2, p)), stretch = ease(sstep(0.14, 0.58, p)), smooth = 1 - ease(sstep(0.12, 0.54, p)) * 0.85;
    pool.u.uStir.value = 0.3 + arc(p / 0.6) * 1.2;
    for (let i = 0; i < pos.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]; const n = (fbm2(x * 1.7 + 4 + t * 0.07, y * 1.7 + z * 1.2, 3) - 0.5) * 0.7 * smooth + (fbm2(x * 5 + 1, y * 5 + z * 4 - t * 0.1, 9) - 0.5) * 0.16 * smooth; const k = 1 + n; pos.setXYZ(i, x * k * (1.25 - stretch * 0.5), y * k * (0.75 + stretch * 1.05) + (0.7 + stretch * 1.0), z * k * (1.1 - stretch * 0.4)); }
    pos.needsUpdate = true; geo.computeVertexNormals();
    lump.position.y = (born - 1) * 1.9; lump.rotation.y = t * 0.18;
    const pk = sstep(0.54, 0.78, p);
    mat.emissiveIntensity = pk * 0.3; mat.opacity = 1 - sstep(0.76, 0.93, p); lump.visible = mat.opacity > 0.01 && born > 0.001;
    const dp = drops.geometry.attributes.position;
    dd.forEach((q, i) => { const k = (q.o + t * 0.17 * q.v) % 1, a = q.a + k * 4.2 + t * 0.25, rr = q.d * (1 - k * 0.72); dp.setXYZ(i, Math.cos(a) * rr, Math.sin(k * Math.PI * 0.85) * 2.6 * q.v, Math.sin(a) * rr); });
    dp.needsUpdate = true; drops.material.opacity = arc((p - 0.04) / 0.56) * 0.95;
    const down = sstep(0.46, 0.8, p), rb = ribbon.geometry.attributes.position;
    for (let i = 0; i < M; i++) { const k = i / M, y = 15 - k * 15 * Math.min(1, down * 1.5), a = y * 0.85 - t * 1.6 + (i % 3) * 2.094, rr = 0.35 + Math.max(0, y - 1.5) * 0.2; rb.setXYZ(i, Math.cos(a) * rr, y, Math.sin(a) * rr); }
    rb.needsUpdate = true; ribbon.material.opacity = arc((p - 0.46) / 0.46) * 0.95;
    if (!sh && p > 0.7) { sh = true; c.sfx('shimmer'); }
    beam.material.opacity = sstep(0.4, 0.8, p) * 0.11;
    const ck = ease(sstep(0.74, 0.96, p)); col1.setOp(ck); col1.root.scale.set(1, 0.3 + ck * 0.7, 1);
    floor.u.uOp.value = ck * 0.34;
    const mp = motes.geometry.attributes.position; for (let i = 0; i < 260; i++) mp.setXYZ(i, mb[i * 3] + Math.sin(t * 0.3 + i) * 0.5, (mb[i * 3 + 1] + t * 0.18) % 9, mb[i * 3 + 2]); mp.needsUpdate = true;
    const a = p * 0.85 - 0.25, d = 8.6 - p * 1.4;
    camera.position.set(Math.sin(a) * d, 2.9 + p * 0.5, Math.cos(a) * d); camera.lookAt(0, 1.45, 0);
  };
};

SCENES.angels = (c) => {
  const { scene, camera } = c;
  c.bloom.strength = 0.42; c.bloom.threshold = 1.02;
  const sky = spaceSky(); sky.u.uStars.value = 0.6; scene.add(sky.mesh);
  const floor = geometricFloor(17); scene.add(floor.mesh);
  const centre = column(0xffe2a0, 4.2, 0.55, 1.3); scene.add(centre.root);
  const mirror = column(0xffe2a0, 4.2, 0.55, 0.45); mirror.root.scale.y = -1; scene.add(mirror.root);
  const crown = glow(0xfff0c0, 14, 0.12); crown.position.y = 6; scene.add(crown);
  const beam = softBeam(0.6, 6, 40, 0xffe8c0); beam.position.y = 20; scene.add(beam);
  // each angel is only a pillar of light, with its reflection and rising sparks
  const ang = Array.from({ length: 12 }, (_, i) => { const hue = i % 2 ? 0xbfd8ff : 0xdff0ff, cl = column(hue, 5.2, 0.3, 1), re = column(hue, 5.2, 0.3, 0.3); const a = i / 12 * 6.283; const pv = new THREE.Group(); re.root.scale.y = -1; pv.add(cl.root, re.root); cl.root.position.set(6.4, 0, 0); re.root.position.set(6.4, 0, 0); pv.rotation.y = a; scene.add(pv); return { cl, re, pv, a }; });
  const SN = 840, sparks = cloud(SN, () => {}, { size: 0.11, color: 0xdcecff, op: 0.85 }); scene.add(sparks);
  const r = rng(143), sd = Array.from({ length: SN }, (_, i) => ({ of: i % 12, o: r(), a: r() * 6.283, d: 0.15 + r() * 0.5, v: 0.5 + r() }));
  // the names of all things: many small coloured lights gathering to Adam
  const names = Array.from({ length: 70 }, (_, i) => { const q = glow([0xffd070, 0x80e0ff, 0xff9ac0, 0xa8ff9a, 0xd0a8ff, 0xffffff][i % 6], 0.34, 0, 1.8); scene.add(q); return { q, a: r() * 6.283, d: 2.2 + r() * 4.5, y: 0.6 + r() * 4.6, o: r() }; });
  // the one who refuses is a dim wisp of smoke, set apart
  const wisp = new THREE.Group(); for (let i = 0; i < 18; i++) { const q = puff(i % 3 ? 0x5a1a2a : 0x8a3020, 2.2 + i * 0.22, 0.3); wisp.add(q); } wisp.position.set(-10, 0, -6); scene.add(wisp);
  const embers = cloud(90, () => {}, { size: 0.12, color: 0xff6a30, op: 0.8 }); scene.add(embers);
  let sh = false;
  return (p, t) => {
    sky.mesh.position.copy(camera.position); sky.u.uTime.value = t; floor.u.uTime.value = t;
    const on0 = ease(sstep(0, 0.2, p));
    centre.mat.uniforms.uTime.value = mirror.mat.uniforms.uTime.value = t; centre.setOp(on0); mirror.setOp(on0); centre.core.material.opacity = 0.16 + Math.sin(t * 1.5) * 0.03;
    if (!sh && p > 0.36) { sh = true; c.sfx('shimmer'); }
    const hold = ease(sstep(0.36, 0.54, p)) * (1 - ease(sstep(0.86, 1, p)));
    floor.u.uReach.value = sstep(0.02, 0.4, p) * 1.25; floor.u.uOp.value = 0.24 + hold * 0.34;
    ang.forEach((q, i) => { const k = ease(sstep(0.05 + i * 0.012, 0.25 + i * 0.012, p)); q.cl.mat.uniforms.uTime.value = q.re.mat.uniforms.uTime.value = t; q.cl.setOp(k); q.re.setOp(k); q.pv.rotation.y = q.a + t * 0.04; q.cl.root.rotation.z = hold * 0.55; q.re.root.rotation.z = -hold * 0.55; });
    const sp = sparks.geometry.attributes.position;
    sd.forEach((d, i) => { const g = ang[d.of], k = (d.o + t * 0.16 * d.v) % 1, yaw = g.pv.rotation.y, tilt = hold * 0.55, h = k * 6.2, lx = 6.4 - Math.sin(tilt) * h + Math.cos(d.a + t) * d.d, lz = Math.sin(d.a + t) * d.d; sp.setXYZ(i, lx * Math.cos(yaw) + lz * Math.sin(yaw), Math.cos(tilt) * h, -lx * Math.sin(yaw) + lz * Math.cos(yaw)); });
    sp.needsUpdate = true; sparks.material.opacity = on0 * 0.8;
    names.forEach((n, i) => { const k = clamp((p - 0.08 - n.o * 0.16) / 0.2), a = n.a + t * 0.5 + k * 3, d = n.d * (1 - ease(k) * 0.93); n.q.position.set(Math.cos(a) * d, lerp(n.y, 2.4, ease(k)) + Math.sin(t * 2 + i) * 0.15, Math.sin(a) * d); n.q.material.opacity = arc(k) * 0.95; });
    const away = sstep(0.45, 1, p); wisp.position.x = lerp(-9.5, -15.5, away); wisp.position.z = lerp(-4, -8, away);
    wisp.children.forEach((q, i) => { q.material.opacity = (0.34 - sstep(0.5, 1, p) * 0.24) * (0.8 + Math.sin(t * 1.4 + i) * 0.2) * on0; q.position.set(Math.sin(t * 0.9 + i * 0.7) * (0.3 + i * 0.05), i * 0.3, Math.cos(t * 0.7 + i) * 0.3); });
    const ep = embers.geometry.attributes.position; for (let i = 0; i < 90; i++) { const k = (i * 0.137 + t * 0.22) % 1; ep.setXYZ(i, wisp.position.x + Math.sin(i * 2.3 + t) * (0.4 + k), k * 6.5, wisp.position.z + Math.cos(i * 1.7 + t) * (0.4 + k)); } ep.needsUpdate = true; embers.material.opacity = on0 * (0.8 - away * 0.55);
    crown.material.opacity = 0.09 + hold * 0.12; beam.material.opacity = 0.035 + hold * 0.07;
    const far = camera.aspect < 1 ? 1.45 : 1;
    camera.position.set(Math.sin(p * 0.5) * 3, (4.4 + p * 1.6) * far, (16.5 - p * 2.5) * far); camera.lookAt(0, 1.9, 0);
  };
};

SCENES.gardenq = (c) => {
  const { scene, camera } = c;
  // rivers running through the garden
  const courses = [[[-26, -13], [-16, -8], [-8, -10], [0, -6], [7, -4], [13, -2], [24, 3]], [[-4, -30], [-2, -20], [-7, -13], [-11, -4], [-17, 3], [-24, 12]], [[8, -28], [4, -18], [1, -11], [0, -6]]];
  const wet = courses.flatMap((c2) => c2.slice(0, -1).flatMap(([x, z], i) => [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((f) => [lerp(x, c2[i + 1][0], f), lerp(z, c2[i + 1][1], f)])));
  const walk = (p) => lerp(-8, 5, ease(p)), path = (p) => [walk(p) * 0.5 - 4, 11];
  const fruit = [[-7, -2.5, 0xff5a28], [6, -13, 0xffc838], [-13, -13, 0xb858e0], [13, 3, 0xff7a40], [-2, -16, 0xffd850]];
  const trunks = [...fruit.map(([x, z]) => [x, z]), [9, -9]];
  const avoid = (x, z) => wet.some(([a, b]) => Math.hypot(a - x, b - z) < 1.5) || trunks.some(([a, b]) => Math.hypot(a - x, b - z) < 1);
  const { w } = landscape(c, { look: true, mount: 0.35, seed: 4, clearing: 15, avoid, treeAvoid: nearPath(path, 4.5) });
  const sunS = sunSprite(w, scene), dir = V(0.5, 0.34, -1); w.setSun(dir, 1, 0); c.bloom.strength = 0.5;
  const y0 = w.terr.hf(0, 0);
  const rivers = courses.map((pts) => { const q = river(w.terr, pts, 0.8); q.u.uFlow.value = 1.14; scene.add(q.mesh); return q; });
  const stand = (o, x, z, s = 1) => { o.root.position.set(x, w.terr.hf(x, z) - 0.05, z); o.root.scale.setScalar(s); scene.add(o.root); return o; };
  const palms = [[-11.5, -7, 5.4], [-8, -16, 4.6], [12.5, -1.5, 5], [-15, 0, 4.4], [3, -15.5, 5.8], [14.5, -12, 5.2], [-4.5, -11.5, 3.8], [11, -17, 4.4]].map(([x, z, h], i) => stand(datePalm(h, 11 + i), x, z));
  const trees = fruit.map(([x, z, hex], i) => { const q = stand(greatTree({ leaves: [0x6cb03a, 0x4c9438, 0x86b83c][i % 3], fruit: hex, glowCol: hex, fruitN: 26, seed: 60 + i }), x, z, 0.5); q.light.material.opacity = 0.05; return q; });
  // the tree they were told not to approach stands apart, with its own soft light
  const tree = stand(greatTree({ leaves: 0x48c478, fruit: 0xe8ffb0, glowCol: 0x9affb0, fruitN: 44, seed: 53 }), 9, -9, 0.95);
  const A = column(0xffe6b0, 2.2, 0.28, 1), B = column(0xfff0d8, 2.0, 0.26, 1);
  scene.add(A.root, B.root);
  const trail = cloud(240, () => {}, { size: 0.12, color: 0xffeec0, op: 0.7 }); scene.add(trail);
  const smoke = new THREE.Group(); for (let i = 0; i < 18; i++) { const q = puff(i % 3 ? 0x2a1c48 : 0x45204a, 2.6, 0.35); q.userData.i = i; smoke.add(q); } scene.add(smoke);
  const r = rng(151), pet = cloud(260, () => {}, { size: 0.16, color: 0xffe4ee, op: 0.85, additive: false }); scene.add(pet);
  const pd = Array.from({ length: 260 }, () => ({ x: (r() - 0.5) * 30, z: (r() - 0.5) * 24 - 4, o: r(), v: 0.03 + r() * 0.05 }));
  let sh = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.5);
    const a = walk(p);
    A.root.position.set(a, w.terr.hf(a, 1.5), 1.5); B.root.position.set(a + 1.6, w.terr.hf(a + 1.6, 1.9), 1.9);
    A.mat.uniforms.uTime.value = t; B.mat.uniforms.uTime.value = t; A.setOp(ease(sstep(0, 0.14, p))); B.setOp(ease(sstep(0.06, 0.2, p)));
    const tp = trail.geometry.attributes.position;
    for (let i = 0; i < 240; i++) { const who = i % 2, back = (i / 240 + t * 0.09) % 1, x = a + who * 1.6 - back * 3.4, z = 1.5 + who * 0.4; tp.setXYZ(i, x, w.terr.hf(x, z) + 0.3 + Math.sin(i * 1.7 + t) * 0.28 + back * 1.2, z + Math.cos(i * 2.3 + t) * 0.35); }
    tp.needsUpdate = true; trail.material.opacity = sstep(0.1, 0.3, p) * 0.7;
    rivers.forEach((q, i) => { q.u.uTime.value = t + i * 5; });
    palms.forEach((q) => q.sway(t)); trees.forEach((q) => q.update(t)); tree.update(t);
    const k = sstep(0.55, 0.8, p);
    smoke.children.forEach((q) => { const i = q.userData.i, j = i / 18; q.position.set(lerp(19 - j * 5, 9.6 + Math.sin(t + i) * 1.6 * j, k), 2.6 + j * 4 + Math.sin(t * 0.8 + i) * 0.5, lerp(-18 + j * 3, -7.4 + Math.cos(t * 0.6 + i) * 1.4 * j, k)); q.scale.setScalar(1.6 + j * 2.2); q.material.opacity = k * 0.42 * (1 - sstep(0.9, 1, p)); });
    if (!sh && p > 0.6) { sh = true; c.sfx('rumble'); }
    tree.light.material.opacity = 0.1 + Math.sin(t * 2) * 0.03 + k * 0.1;
    const pp = pet.geometry.attributes.position; pd.forEach((d, i) => { const q = (d.o + t * d.v) % 1; pp.setXYZ(i, d.x + Math.sin(t * 0.7 + i) * 0.7, y0 + 7 * (1 - q), d.z + Math.cos(t * 0.5 + i) * 0.5); }); pp.needsUpdate = true;
    const [cx, cz] = path(p);
    camera.position.set(cx, y0 + 4.2, cz + 1.5); camera.lookAt(a * 0.6 + 2, y0 + 2.2, -4);
  };
};

SCENES.descent = (c) => {
  const { scene, camera } = c;
  const path = (p) => [Math.sin(p * 0.6) * 9, 14 - 2 * p];
  const { w } = landscape(c, { look: true, mount: 0.6, seed: 6, clearing: 12, treeAvoid: nearPath(path, 5) });
  const sunS = sunSprite(w, scene); const dir = V(-0.3, 0.12, -1);
  const hill = w.terr.hf(0, 0);
  const A = column(0xffe6b0, 2.2, 0.28, 1.1), B = column(0xfff0d8, 2.0, 0.26, 1.1); scene.add(A.root, B.root);
  const cl = mistLayer(scene, 40, 18, 60, 90, 0xfff0d8, 34, 0.3, 12); c.bloom.strength = 0.5;
  const r = rng(161), pet = cloud(420, (i, o) => { o.x = (r() - 0.5) * 24; o.y = r() * 60; o.z = (r() - 0.5) * 24; }, { size: 0.17, color: 0xffe0a0, op: 0.8 }); const pb = Float32Array.from(pet.geometry.attributes.position.array); scene.add(pet);
  // mercy coming down in broad shafts of light
  const shafts = [[-14, -16, 0.32], [-6, -24, 0.14], [5, -20, -0.12], [15, -12, -0.3], [0, -6, 0.04]].map(([x, z, tilt]) => { const q = softBeam(0.7, 5.5, 56, 0xffe6b8); q.position.set(x, 24, z); q.rotation.z = tilt; scene.add(q); return q; });
  const trail = cloud(300, () => {}, { size: 0.2, color: 0xfff0c8, op: 0.8 }); scene.add(trail);
  const floor = geometricFloor(11); floor.mesh.position.y = hill + 0.5; scene.add(floor.mesh);
  // flowers open outwards from where they arrive
  const FN = 700, spots = Array.from({ length: FN }, () => { const a = r() * 6.283, d = 1.2 + Math.sqrt(r()) * 13, x = Math.cos(a) * d, z = Math.sin(a) * d; return { x, z, d, y: w.terr.hf(x, z) + 0.34 }; });
  const bloomed = cloud(FN, (i, o) => { const h = [[1, 1, 1], [1, 0.85, 0.35], [1, 0.55, 0.72], [0.7, 0.75, 1]][i % 4]; [o.r, o.g, o.b] = h; }, { size: 0.3, vc: true, additive: false }); scene.add(bloomed);
  const heart = glow(0xffd8a0, 18, 0, 1.4); scene.add(heart);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera); floor.u.uTime.value = t;
    const day = 0.35 + 0.6 * sstep(0.35, 1, p); w.setSun(V(-0.3, 0.06 + sstep(0.3, 1, p) * 0.18, -1), day, 0.3 * (1 - sstep(0.2, 0.7, p))); sunS.place(dir, 0.25 + 0.5 * sstep(0.3, 1, p));
    w.sky.u.uCloud.value = lerp(0.62, 0.3, sstep(0.2, 0.9, p));
    const d = ease(clamp(p / 0.72)), y = lerp(58, hill, d);
    A.root.position.set(-0.8, y, 0); B.root.position.set(0.8, y, 0.2);
    A.mat.uniforms.uTime.value = t; B.mat.uniforms.uTime.value = t; A.setOp(1); B.setOp(1);
    const tp = trail.geometry.attributes.position;
    for (let i = 0; i < 300; i++) { const who = i % 2, k = (i / 300 + t * 0.21) % 1; tp.setXYZ(i, (who ? 0.8 : -0.8) + Math.sin(i * 1.3 + t * 2) * (0.15 + k * 0.7), y + 1 + k * 15 * (1 - d * 0.85), Math.cos(i * 2.1 + t * 2) * (0.15 + k * 0.7)); }
    tp.needsUpdate = true; trail.material.opacity = 0.8 * (1 - sstep(0.7, 0.92, p));
    if (!sh && p > 0.74) { sh = true; c.sfx('shimmer'); }
    cl.children.forEach((s) => { s.position.x = s.userData.b.x + t * 0.5; s.material.opacity = 0.26 * (1 - sstep(0.3, 0.7, p)); });
    shafts.forEach((q, i) => { q.material.opacity = sstep(0.3, 0.7, p) * (0.07 + Math.sin(t * 0.6 + i * 1.9) * 0.025); });
    const pp = pet.geometry.attributes.position; for (let i = 0; i < 420; i++) pp.setXYZ(i, pb[i * 3] + Math.sin(t * 0.4 + i) * 0.6, ((pb[i * 3 + 1] - t * 2.4 + 600) % 60) + (hill - 1) * 0.3, pb[i * 3 + 2]); pp.needsUpdate = true;
    const m = sstep(0.72, 0.98, p);
    floor.u.uReach.value = m * 1.25; floor.u.uOp.value = m * 0.3 * (1 - sstep(0.95, 1, p) * 0.3);
    const bp = bloomed.geometry.attributes.position;
    spots.forEach((q, i) => { const k = ease(clamp((m * 17 - q.d) / 2.5)); bp.setXYZ(i, q.x, k > 0 ? q.y - (1 - k) * 0.5 : -50, q.z); });
    bp.needsUpdate = true;
    heart.position.set(0, hill + 2, 0); heart.material.opacity = m * 0.36;
    const cy = lerp(y + 4, hill + 3.8, d), [cx, cz] = path(p);
    camera.position.set(cx, cy + 1, cz); camera.lookAt(0, y + 1.6 - 0.2 * (1 - d), 0);
  };
};

export const SCENE_BUILDERS = SCENES;
export { sunSprite, landscape, tick, world, mistLayer };
export const _helpers = { tick, lookAt, driftMist };
