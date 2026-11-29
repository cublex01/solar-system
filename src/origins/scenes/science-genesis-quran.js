// The Origins scenes. Each builder gets a context { scene, camera, sfx, veil } and returns update(p, t, dt):
// p = progress through the chapter (0..1), t = seconds. Everything is drawn in code.
import * as THREE from 'three';
import {
  clamp, sstep, lerp, ease, rng, col, glow, raySprite, puff, cloud, unitDir, skyDome, sea, terrain, forest, animal,
  glowMat, figure, column, planet, fbm2, softBeam,
} from '../kit.js';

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
  const sky = skyDome();
  const water = sea();
  scene.add(sky.mesh, water.mesh);
  const L = lights(scene);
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
    L.d.position.copy(sunDir).multiplyScalar(60);
    L.d.intensity = 2.4 * clamp(dayK * 1.6 + (dir.y > -0.05 ? 0.05 : 0));
    L.d.color.copy(col(0xfff0d8)).lerp(col(0xffa860), dusk);
    L.a.intensity = 0.15 + 0.85 * dayK;
  };
  return { sky, water, terr, lights: L, apply, setSun, sunDir };
}
const tick = (w, t, cam) => { w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.apply(cam); };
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
  const E = planet(2.5, { seed: 6 }); E.u.uCity.value = 1; E.sun.set(-1, 0.3, 0.6); S.add(E.root); S.add(stars(S, 1500, 280));
  const Mo = planet(0.55, { mode: 1, seed: 2, base: 0x9a9690 }); Mo.atm.visible = false; Mo.sun.set(-1, 0.3, 0.6); Mo.root.position.set(8, 1.2, -4); S.add(Mo.root);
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
  const w = world(c, { land: false });
  w.water.u.uAmp.value = 0.55;
  w.setSun(V(0, -0.4, -1), 0, 0.0);
  scene.fog = new THREE.FogExp2(0x03060e, 0.006);
  const spirit = glow(0xffe6a8, 10, 0, 1.8), halo = glow(0xfff2cc, 40, 0, 1.2);
  scene.add(spirit, halo);
  const rip = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  rip.rotation.x = -Math.PI / 2; scene.add(rip);
  const mist = mistLayer(scene, 36, 1, 7, 90, 0x6a7a96, 40, 0.1, 3);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    if (!sh && p > 0.35) { sh = true; c.sfx('shimmer'); }
    const k = sstep(0.12, 0.7, p);
    const x = lerp(-16, 12, ease(p)), y = 9 + Math.sin(t * 0.5) * 1;
    spirit.position.set(x, y, -34); halo.position.set(x, y, -34);
    spirit.material.opacity = k * 0.95; halo.material.opacity = k * 0.5 * (0.85 + 0.15 * Math.sin(t * 1.3));
    rip.position.set(x, 0.05, -34); rip.scale.setScalar(2 + (t * 3 % 14) + k * 5); rip.material.opacity = k * 0.25 * (1 - ((t * 3 % 14) / 14));
    w.water.u.uSunDir.value.set(x * 0.02, 0.12, -1); w.water.u.uSunCol.value.set(1, 0.8, 0.5).multiplyScalar(k * 0.6);
    camera.position.set(Math.sin(p * 0.8) * 2, 3.2, 8 - p * 6); camera.lookAt(x * 0.6, 4 + k * 2, -34);
  };
};

SCENES.lightday = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false });
  w.water.u.uAmp.value = 0.6;
  const sunS = sunSprite(w, scene);
  const flash = glow(0xffffff, 400, 0, 2); scene.add(flash);
  let boomed = false;
  return (p, t) => {
    tick(w, t, camera);
    const a = ease(sstep(0.12, 0.85, p));
    const dir = V(-0.25, lerp(-0.12, 0.34, a), -1);
    w.setSun(dir, sstep(0.14, 0.7, p), 0);
    sunS.place(dir, sstep(0.12, 0.4, p));
    if (!boomed && p > 0.13) { boomed = true; c.sfx('shimmer'); }
    flash.position.copy(camera.position).add(V(0, 0, -20)); flash.material.opacity = Math.sin(clamp((p - 0.1) / 0.22) * Math.PI) * 0.5;
    camera.position.set(0, 2.6, 6); camera.lookAt(-8 + p * 8, 4 + p * 3, -40);
  };
};

SCENES.skyday = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false });
  w.water.u.uAmp.value = 0.8;
  const sunS = sunSprite(w, scene);
  const low = mistLayer(scene, 34, 1.5, 6, 100, 0xe8f0fa, 38, 0.4, 5);
  const high = mistLayer(scene, 46, 34, 52, 130, 0xffffff, 56, 0.55, 6);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const dir = V(-0.4, 0.3, -1); w.setSun(dir, 0.55 + 0.45 * sstep(0.2, 0.9, p), 0); sunS.place(dir, 0.6);
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    const lift = ease(sstep(0.05, 0.8, p));
    low.children.forEach((s) => { s.position.y = s.userData.b.y + lift * 28 * (0.5 + s.userData.s * 0.08); s.material.opacity = 0.4 * (1 - lift * 0.6); s.position.x = s.userData.b.x + t * 0.5; });
    high.children.forEach((s) => { s.position.x = s.userData.b.x + t * 0.6; s.material.opacity = 0.55 * sstep(0, 0.5, p); });
    camera.position.set(0, 3 + lift * 2, 8); camera.lookAt(0, 3 + lift * 26, -60);
  };
};

SCENES.landday = (c) => {
  const { scene, camera } = c;
  const w = world(c, { terrain: { mount: 1.1, seed: 3 } });
  w.water.u.uAmp.value = 0.8;
  const F = forest(w.terr, { n: 320, seed: 5 }); scene.add(F.group);
  const sunS = sunSprite(w, scene);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const dir = V(-0.5, 0.42, -1); w.setSun(dir, 1, 0); sunS.place(dir, 0.7);
    const rise = ease(sstep(0.0, 0.5, p));
    w.terr.mesh.scale.y = 0.02 + rise * 0.98;
    w.terr.setGreen(sstep(0.45, 0.8, p));
    F.setGrow(sstep(0.55, 1, p));
    if (!sh && p > 0.1) { sh = true; c.sfx('rumble'); }
    camera.position.set(lerp(-26, 10, ease(p)), 17 + Math.sin(p * 2) * 2, lerp(34, 6, p)); camera.lookAt(0, 1 + rise * 2, -8);
  };
};

// a fully grown landscape with a time-of-day, shared by the fourth and seventh days
function landscape(c, opts = {}) {
  const w = world(c, { terrain: { mount: opts.mount ?? 0.8, seed: opts.seed ?? 3, clearing: opts.clearing || 0 } });
  w.water.u.uAmp.value = 0.5;
  w.terr.setGreen(1);
  const F = forest(w.terr, { n: 300, seed: 5, skip: opts.clearing ? opts.clearing * 0.9 : 0 }); F.setGrow(1); c.scene.add(F.group);
  return { w, F };
}

SCENES.lightsday = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c);
  const sunS = sunSprite(w, scene);
  const moon = glow(0xe8efff, 26, 0, 1.6), moonDisc = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: 0xdde6f2 }));
  scene.add(moon, moonDisc);
  const sh = { d: false };
  return (p, t) => {
    tick(w, t, camera);
    const a = lerp(0.12, 0.12 + Math.PI * 2 * 1.02, p);
    const dir = V(Math.cos(a) * 0.9, Math.sin(a) * 0.62 + 0.03, -0.55);
    const day = clamp(dir.y * 3 + 0.35), night = 1 - clamp(dir.y * 3.2 + 0.7);
    w.setSun(dir, day, night);
    sunS.place(dir, clamp(dir.y * 6 + 1));
    const md = dir.clone().multiplyScalar(-1); md.y = Math.abs(md.y) * 0.9 + 0.1;
    moonDisc.position.copy(md).normalize().multiplyScalar(480); moon.position.copy(moonDisc.position);
    const mv = clamp(-dir.y * 4 + 0.2); moon.material.opacity = mv * 0.5; moonDisc.visible = mv > 0.02; moonDisc.material.color.setScalar(0.6 + mv * 0.4);
    camera.position.set(Math.sin(p * 0.7) * 4, 7, 24); camera.lookAt(0, 7 + Math.sin(p * 0.7) * 1, -40);
  };
};

SCENES.horizon = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false });
  w.water.u.uAmp.value = 0.9;
  const sunS = sunSprite(w, scene);
  const r = rng(91);
  const fm = new THREE.MeshStandardMaterial({ color: 0xd8e2ec, roughness: 0.25, metalness: 0.5 });
  const fish = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), fm); m.scale.set(2, 0.6, 0.6); const rp = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); rp.rotation.x = -Math.PI / 2; scene.add(m, rp); return { m, rp, x: (r() - 0.5) * 30, z: -10 - r() * 22, at: 0.05 + i * 0.1, dir: r() > 0.5 ? 1 : -1 }; });
  const bm = new THREE.MeshBasicMaterial({ color: 0x120c08, side: THREE.DoubleSide });
  const birds = [];
  for (let i = 0; i < 28; i++) {
    const g = new THREE.Group(); const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), bm), wr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), bm);
    wl.position.x = -0.45; wr.position.x = 0.45; const pl = new THREE.Group(), pr = new THREE.Group(); pl.add(wl); pr.add(wr); g.add(pl, pr);
    scene.add(g); birds.push({ g, pl, pr, k: i, o: r() * 3, y: 9 + r() * 10, z: -24 - r() * 20 });
  }
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const dir = V(0.15, 0.1 + p * 0.05, -1); w.setSun(dir, 0.75, 0); sunS.place(dir, 0.9);
    w.sky.u.uMid.value.lerp(col(0xffb070), 0.5); w.water.u.uHaze.value.copy(w.sky.u.uMid.value);
    fish.forEach((f) => { const k = ((p - f.at) / 0.13); const on = k > 0 && k < 1; f.m.visible = on; f.rp.material.opacity = on || (k >= 1 && k < 1.8) ? (1 - clamp((k - 0.3) / 1.2)) * 0.5 : 0; f.rp.position.set(f.x + f.dir * 2.2 * clamp(k), 0.06, f.z); f.rp.scale.setScalar(0.4 + clamp(k - 0.4, 0, 2) * 3);
      if (on) { f.m.position.set(f.x + f.dir * 2.2 * k, Math.sin(k * Math.PI) * 2.8 + 0.1, f.z); f.m.rotation.z = Math.cos(k * Math.PI) * -0.9 * f.dir; f.m.rotation.y = f.dir > 0 ? 0 : Math.PI; } });
    birds.forEach((b) => { const k = ((p * 1.0 + b.o * 0.02) * 1.2 + b.k * 0.012); const x = lerp(-60, 60, (k % 1)), row = (b.k % 7); b.g.position.set(x + Math.floor(b.k / 7) * -3, b.y + Math.sin(t + b.k) * 0.4, b.z + row * 1.2); b.g.rotation.y = -Math.PI / 2; const fl = Math.sin(t * 6 + b.k) * 0.6; b.pl.rotation.z = fl; b.pr.rotation.z = -fl; });
    if (!sh && p > 0.1) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p) * 3, 1.8, 10); camera.lookAt(0, 4.5 + p * 1.5, -40);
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
  const { w } = landscape(c, { mount: 0.8, seed: 3 });
  const sunS = sunSprite(w, scene);
  const fl = cloud(120, (i, o) => { const r = rng(i + 3); o.x = (r() - 0.5) * 50; o.y = 1 + r() * 7; o.z = (r() - 0.5) * 40 - 4; }, { size: 0.28, color: 0xffe9a0 });
  const fb = Float32Array.from(fl.geometry.attributes.position.array); scene.add(fl);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const a = lerp(0.16, -0.02, p);
    const dir = V(-0.55, a, -1); const day = clamp(a * 5 + 0.2);
    w.setSun(dir, day, sstep(0.3, 1, p) * 0.9); sunS.place(dir, 0.9);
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
  const E = planet(0.9, { seed: 9 }); E.sun.set(-1, 0.3, 0.6); E.u.uCloud.value = 0.5; E.root.visible = false; scene.add(E.root);
  const flash = glow(0xffffff, 60, 0, 2); scene.add(flash);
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
    flash.material.opacity = (p >= SPLIT ? 1 - sstep(0, 0.18, k) : 0) * 0.5;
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
  scene.background = C(0x03030c);
  stars(scene, 1100, 280);
  const r = rng(121), smoke = new THREE.Group();
  for (let i = 0; i < 220; i++) { const v = {}; unitDir(r, v); const rr = 4 + r() * 8; const s = puff(i % 3 ? 0x8a7ac0 : 0xc8a8a0, 8 + r() * 10, 0.22); s.position.set(v.x * rr, v.y * rr * 0.7, v.z * rr); s.userData = { b: s.position.clone(), a: r() * 6 }; smoke.add(s); }
  scene.add(smoke);
  const E = planet(0.9, { seed: 4 }); E.sun.set(-1, 0.3, 0.6); scene.add(E.root);
  const shells = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(2 + i * 1.05, 40, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.6 + i * 0.05, 0.6, 0.6).multiplyScalar(0.9), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide })); const ring = new THREE.Mesh(new THREE.TorusGeometry(2 + i * 1.05, 0.016, 8, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.1 + i * 0.1, 0.7, 0.7).multiplyScalar(1.8), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = Math.PI / 2 + i * 0.12; g.add(m, ring); scene.add(g); return { g, m, ring, at: 0.32 + i * 0.07 }; });
  const sun = glow(0xffd070, 1.6, 1, 2), moon = glow(0xdfe8ff, 0.9, 1, 1.5), orbit = (rr) => { const pts = []; for (let i = 0; i <= 120; i++) pts.push(Math.cos(i / 120 * 6.283) * rr, 0, Math.sin(i / 120 * 6.283) * rr); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8aa0ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending })); };
  const o1 = orbit(5.2), o2 = orbit(3.2); o1.rotation.z = 0.3; o2.rotation.z = -0.25;
  const pivA = new THREE.Group(), pivB = new THREE.Group(); pivA.rotation.z = 0.3; pivB.rotation.z = -0.25; sun.position.set(5.2, 0, 0); moon.position.set(3.2, 0, 0); pivA.add(sun); pivB.add(moon); scene.add(o1, o2, pivA, pivB);
  let sh = false;
  return (p, t) => {
    const th = 1 - sstep(0.3, 0.85, p);
    smoke.children.forEach((s) => { const a = t * 0.05 + s.userData.a; s.position.set(s.userData.b.x * Math.cos(a * 0.4) - s.userData.b.z * Math.sin(a * 0.4), s.userData.b.y, s.userData.b.x * Math.sin(a * 0.4) + s.userData.b.z * Math.cos(a * 0.4)); s.material.opacity = 0.05 + 0.2 * th; s.scale.setScalar((8 + (s.userData.a % 3) * 4) * (0.5 + th * 0.8)); });
    shells.forEach((s, i) => { const k = ease(sstep(s.at, s.at + 0.1, p)); s.m.material.opacity = k * 0.05; s.ring.material.opacity = k * 0.7; s.ring.rotation.z = t * 0.12 * (i + 1); s.g.visible = k > 0.01; });
    if (!sh && p > 0.34) { sh = true; c.sfx('shimmer'); }
    E.mesh.rotation.y = t * 0.2; E.u.uTime.value = t;
    const sk = sstep(0.55, 0.8, p); sun.material.opacity = moon.material.opacity = sk; o1.material.opacity = o2.material.opacity = sk * 0.25;
    pivA.rotation.y = t * 0.3; pivB.rotation.y = t * 0.55;
    camera.position.set(Math.sin(p * 0.9) * 12, 5 + p * 2, 17 - p * 2 + Math.cos(p * 0.9) * 3); camera.lookAt(0, 0, 0);
  };
};

SCENES.earthready = (c) => {
  const { scene, camera } = c;
  const w = world(c, { terrain: { mount: 1.5, seed: 5 } });
  w.water.mesh.position.y = -3; w.water.u.uAmp.value = 0.6;
  const F = forest(w.terr, { n: 340, seed: 6 }); scene.add(F.group);
  const sunS = sunSprite(w, scene);
  const clouds = mistLayer(scene, 30, 30, 44, 110, 0x9aa6bc, 30, 0.32, 8); scene.fog.density = 0.0042;
  const RN = 1400, rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const r = rng(131), rd = Array.from({ length: RN }, () => ({ x: (r() - 0.5) * 80, z: (r() - 0.5) * 80 - 10, o: r(), sp: 0.7 + r() * 0.5 }));
  const rp = new Float32Array(RN * 6); rain.geometry.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rain.frustumCulled = false; scene.add(rain);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const dayK = 0.75 + 0.25 * sstep(0.5, 1, p), dir = V(-0.5, 0.4, -1); w.setSun(dir, dayK, 0); sunS.place(dir, 0.5 * sstep(0.5, 1, p) + 0.2);
    const rise = ease(sstep(0, 0.38, p));
    w.terr.mesh.scale.y = 0.05 + rise * 0.95;
    if (!sh && p > 0.05) { sh = true; c.sfx('rumble'); }
    w.water.mesh.position.y = lerp(-4, -1.8, sstep(0.4, 0.9, p)); w.water.u.uSunCol.value.multiplyScalar(0.35);
    w.terr.setGreen(sstep(0.5, 0.95, p)); F.setGrow(sstep(0.58, 1, p));
    const rk = Math.sin(sstep(0.32, 0.9, p) * Math.PI);
    rain.material.opacity = rk * 0.2;
    for (let i = 0; i < RN; i++) { const d = rain.userData.d || (rain.userData.d = rd), q = d[i], k = (q.o + t * q.sp * 0.9) % 1, y = 30 - k * 34; rp[i * 6] = q.x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = q.z; rp[i * 6 + 3] = q.x - 0.2; rp[i * 6 + 4] = y - 1.5; rp[i * 6 + 5] = q.z; }
    rain.geometry.attributes.position.needsUpdate = true;
    clouds.children.forEach((s) => { s.position.x = s.userData.b.x + t * 0.8; s.material.opacity = 0.32 * (0.3 + rk * 0.7); });
    camera.position.set(lerp(-14, 8, ease(p)), 13 + Math.sin(p * 3) * 1.2, lerp(34, 22, p)); camera.lookAt(0, 3 + p * 2, -12);
  };
};

// Adam in the Quran is shown only as light
SCENES.clay = (c) => {
  const { scene, camera } = c;
  const sky = skyDome(); sky.u.uTop.value.set(0.01, 0.006, 0.004); sky.u.uMid.value.set(0.06, 0.035, 0.02); sky.u.uBot.value.set(0.02, 0.012, 0.008); sky.u.uSunCol.value.set(0, 0, 0);
  scene.add(sky.mesh);
  scene.fog = new THREE.FogExp2(0x1a0e08, 0.012); c.bloom.strength = 0.5;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const geo = new THREE.SphereGeometry(1, 72, 48), base = Float32Array.from(geo.attributes.position.array);
  const cc = new Float32Array(geo.attributes.position.count * 3), c1 = new THREE.Color(0x4e2c18), c2 = new THREE.Color(0x9a6238), ct = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) { const n = fbm2(base[i * 3] * 3.1 + 2, base[i * 3 + 1] * 3.1 + base[i * 3 + 2] * 2.3, 7); ct.copy(c1).lerp(c2, n * n * 1.6); cc.set([ct.r, ct.g, ct.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82, emissive: 0xffa030, emissiveIntensity: 0, transparent: true });
  const lump = new THREE.Mesh(geo, mat); scene.add(lump);
  const key = new THREE.DirectionalLight(0xffe2b0, 2.4); key.position.set(-6, 12, 5); scene.add(key, new THREE.HemisphereLight(0x6a5040, 0x1a0e08, 0.6));
  const beam = softBeam(0.5, 4, 40, 0xffe8c0);
  beam.position.y = 20; scene.add(beam);
  const col1 = column(0xfff0c0, 4.4, 0.55, 1.1); scene.add(col1.root); col1.setOp(0);
  const r = rng(141), motes = cloud(260, (i, o) => { o.x = (r() - 0.5) * 14; o.y = r() * 10; o.z = (r() - 0.5) * 14; }, { size: 0.08, color: 0xffd8a0, op: 0.6 }); scene.add(motes);
  const mb = Float32Array.from(motes.geometry.attributes.position.array);
  const pos = geo.attributes.position; let sh = false;
  return (p, t) => {
    sky.mesh.position.copy(camera.position); sky.u.uTime.value = t; col1.mat.uniforms.uTime.value = t;
    const stretch = ease(sstep(0.1, 0.62, p)), smooth = 1 - ease(sstep(0.1, 0.55, p)) * 0.85;
    for (let i = 0; i < pos.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]; const n = (fbm2(x * 1.7 + 4, y * 1.7 + z * 1.2, 3) - 0.5) * 0.7 * smooth + (fbm2(x * 5 + 1, y * 5 + z * 4, 9) - 0.5) * 0.16 * smooth; const k = 1 + n; pos.setXYZ(i, x * k * (1.25 - stretch * 0.45), (y * k * (0.8 + stretch * 1.0)) + (0.8 + stretch * 0.9) , z * k * (1.1 - stretch * 0.35)); }
    pos.needsUpdate = true; geo.computeVertexNormals();
    const pk = sstep(0.5, 0.78, p);
    mat.emissiveIntensity = pk * 1.6; mat.opacity = 1 - sstep(0.74, 0.92, p);
    lump.visible = mat.opacity > 0.01; lump.rotation.y = t * 0.15;
    if (!sh && p > 0.7) { sh = true; c.sfx('shimmer'); }
    beam.material.opacity = sstep(0.4, 0.8, p) * 0.1;
    const ck = ease(sstep(0.72, 0.95, p)); col1.setOp(ck); col1.root.scale.set(1, 0.3 + ck * 0.7, 1);
    const mp = motes.geometry.attributes.position; for (let i = 0; i < 260; i++) mp.setXYZ(i, mb[i * 3] + Math.sin(t * 0.3 + i) * 0.5, (mb[i * 3 + 1] + t * 0.15) % 10, mb[i * 3 + 2]); mp.needsUpdate = true;
    camera.position.set(Math.sin(p * 0.9) * 6.5, 2.2 + p * 0.8, Math.cos(p * 0.9) * 6.5); camera.lookAt(0, 1.8, 0);
  };
};

SCENES.angels = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x02030c); scene.add(stars(scene, 1200, 280, 0xcfd8ff)); c.bloom.strength = 0.36; c.bloom.threshold = 1.05;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshBasicMaterial({ color: 0x1a1a30, transparent: true, opacity: 0.5 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const rim = new THREE.Mesh(new THREE.RingGeometry(5.8, 6, 96), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.02; scene.add(rim);
  const centre = column(0xffe2a0, 4.2, 0.55, 1.3); scene.add(centre.root);
  const rays = raySprite(0xfff0c0, 22, 0.1); rays.position.set(0, 6, 0); scene.add(rays);
  const ang = Array.from({ length: 12 }, (_, i) => { const cl = column(i % 2 ? 0xbfd8ff : 0xdff0ff, 5.2, 0.34, 1); const a = i / 12 * 6.283; const pv = new THREE.Group(); pv.add(cl.root); cl.root.position.set(6, 0, 0); pv.rotation.y = a; scene.add(pv); return { cl, pv, a }; });
  // the one who refuses is a dim wisp of smoke, set apart
  const wisp = new THREE.Group(); for (let i = 0; i < 10; i++) { const s = puff(0x6a2a3a, 4 + i * 0.4, 0.3); s.position.set((i % 2) * 0.3, i * 0.45, 0); wisp.add(s); } wisp.position.set(-10, 0, -6); scene.add(wisp);
  let sh = false;
  return (p, t) => {
    centre.mat.uniforms.uTime.value = t; centre.setOp(ease(sstep(0, 0.2, p))); centre.core.material.opacity = 0.16 + Math.sin(t * 1.5) * 0.03;
    if (!sh && p > 0.36) { sh = true; c.sfx('shimmer'); }
    const bow = Math.sin(sstep(0.34, 0.5, p) * Math.PI * 0.5) * (1 - sstep(0.8, 0.96, p) * 0.0), hold = sstep(0.34, 0.5, p) * (1 - sstep(0.86, 1, p));
    ang.forEach((q, i) => { q.cl.mat.uniforms.uTime.value = t; q.cl.setOp(ease(sstep(0.05 + i * 0.012, 0.25 + i * 0.012, p))); q.pv.rotation.y = q.a + t * 0.04; q.cl.root.rotation.z = hold * 0.5; q.cl.root.position.y = -hold * 0.35 * 0; });
    wisp.position.x = lerp(-9, -15, sstep(0.45, 1, p)); wisp.children.forEach((s, i) => { s.material.opacity = (0.3 - sstep(0.5, 1, p) * 0.22) * (0.8 + Math.sin(t + i) * 0.2); s.position.x = Math.sin(t * 0.8 + i) * 0.4; });
    rim.material.opacity = 0.35 + hold * 0.4; rays.material.opacity = 0.08 + hold * 0.12; rays.material.rotation = t * 0.04;
    camera.position.set(Math.sin(p * 0.5) * 3, 3.2 + p * 1.2, 15 - p * 2); camera.lookAt(0, 2.4, 0);
  };
};

SCENES.gardenq = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { mount: 0.35, seed: 4, clearing: 15 });
  const sunS = sunSprite(w, scene); const dir = V(0.5, 0.34, -1); w.setSun(dir, 1, 0); c.bloom.strength = 0.5;
  const y0 = w.terr.hf(0, 0);
  // a river of light between the trees
  const rp = []; for (let i = 0; i <= 60; i++) { const k = i / 60; rp.push(-20 + k * 40, y0 + 0.12, -9 + Math.sin(k * 7) * 3); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  const river = new THREE.Line(rg, new THREE.LineBasicMaterial({ color: 0x8ad8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })); scene.add(river);
  const rglow = cloud(60, (i, o) => { o.x = rp[i * 3]; o.y = rp[i * 3 + 1] + 0.05; o.z = rp[i * 3 + 2]; }, { size: 1.2, color: 0x6ac8ff, op: 0.4 }); scene.add(rglow);
  // the tree they were told not to approach: a soft glow in the distance
  const tr = new THREE.Group(), trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 3, 8), new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 1 })); trunk.position.y = 1.5; tr.add(trunk);
  const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 2), new THREE.MeshStandardMaterial({ color: 0x4a9a50, emissive: 0x2a7a3a, emissiveIntensity: 0.7, roughness: 0.8 })); cr.position.y = 4; tr.add(cr);
  const tg = glow(0x9affb0, 12, 0.45, 1.2); tg.position.y = 4; tr.add(tg); tr.position.set(9, w.terr.hf(9, -9), -9); scene.add(tr);
  const A = column(0xffe6b0, 2.2, 0.28, 1), B = column(0xfff0d8, 2.0, 0.26, 1);
  scene.add(A.root, B.root);
  const smoke = new THREE.Group(); for (let i = 0; i < 12; i++) { const s = puff(0x3a2a5a, 3, 0.35); s.userData.i = i; smoke.add(s); } scene.add(smoke);
  const r = rng(151), pet = cloud(120, (i, o) => { o.x = (r() - 0.5) * 30; o.y = 2 + r() * 8; o.z = (r() - 0.5) * 20 - 4; }, { size: 0.18, color: 0xfff0c0, op: 0.5 }); const pb = Float32Array.from(pet.geometry.attributes.position.array); scene.add(pet);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.6);
    const a = lerp(-8, 5, ease(p));
    A.root.position.set(a, w.terr.hf(a, 1.5), 1.5); B.root.position.set(a + 1.6, w.terr.hf(a + 1.6, 1.9), 1.9);
    A.mat.uniforms.uTime.value = t; B.mat.uniforms.uTime.value = t; A.setOp(ease(sstep(0, 0.14, p))); B.setOp(ease(sstep(0.06, 0.2, p)));
    const k = sstep(0.55, 0.8, p);
    smoke.children.forEach((s) => { const i = s.userData.i; s.position.set(lerp(18, 9.5, k) + Math.sin(t + i) * 0.4, 4 + i * 0.25 + Math.sin(t * 0.7 + i) * 0.3, lerp(-14, -8, k)); s.material.opacity = k * 0.3 * (1 - sstep(0.88, 1, p)); });
    if (!sh && p > 0.6) { sh = true; c.sfx('rumble'); }
    tg.material.opacity = 0.35 + Math.sin(t * 2) * 0.1 + k * 0.2;
    const pp = pet.geometry.attributes.position; for (let i = 0; i < 120; i++) pp.setXYZ(i, pb[i * 3] + Math.sin(t * 0.3 + i), pb[i * 3 + 1] - ((t * 0.3 + i * 0.1) % 8) + 4, pb[i * 3 + 2]); pp.needsUpdate = true;
    camera.position.set(a * 0.5 - 4, y0 + 3.2, 11); camera.lookAt(a * 0.6 + 2, y0 + 2, -2);
  };
};

SCENES.descent = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { mount: 0.6, seed: 6, clearing: 12 });
  const sunS = sunSprite(w, scene); const dir = V(-0.3, 0.12, -1);
  const hill = w.terr.hf(0, 0);
  const A = column(0xffe6b0, 2.2, 0.28, 1.1), B = column(0xfff0d8, 2.0, 0.26, 1.1); scene.add(A.root, B.root);
  const cl = mistLayer(scene, 40, 18, 60, 90, 0xfff0d8, 34, 0.3, 12); c.bloom.strength = 0.5;
  const r = rng(161), pet = cloud(260, (i, o) => { o.x = (r() - 0.5) * 20; o.y = r() * 60; o.z = (r() - 0.5) * 20; }, { size: 0.2, color: 0xffe0a0, op: 0.8 }); const pb = Float32Array.from(pet.geometry.attributes.position.array); scene.add(pet);
  const rings = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; });
  const heart = glow(0xffd8a0, 18, 0, 1.4); scene.add(heart);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera);
    const day = 0.35 + 0.6 * sstep(0.35, 1, p); w.setSun(V(-0.3, 0.06 + sstep(0.3, 1, p) * 0.18, -1), day, 0.2 * (1 - sstep(0.2, 0.7, p))); sunS.place(dir, 0.3 + 0.6 * sstep(0.3, 1, p));
    const d = ease(clamp(p / 0.72)), y = lerp(58, hill, d);
    A.root.position.set(-0.8, y, 0); B.root.position.set(0.8, y, 0.2);
    A.mat.uniforms.uTime.value = t; B.mat.uniforms.uTime.value = t; A.setOp(1); B.setOp(1);
    if (!sh && p > 0.74) { sh = true; c.sfx('shimmer'); }
    cl.children.forEach((s) => { s.position.x = s.userData.b.x + t * 0.5; s.material.opacity = 0.3 * (1 - sstep(0.4, 0.8, p)); });
    const pp = pet.geometry.attributes.position; for (let i = 0; i < 260; i++) pp.setXYZ(i, pb[i * 3] + Math.sin(t * 0.4 + i) * 0.6, ((pb[i * 3 + 1] - t * 2.4 + 600) % 60) + (hill - 1) * 0.3, pb[i * 3 + 2]); pp.needsUpdate = true;
    const m = sstep(0.74, 1, p);
    rings.forEach((q, i) => { const k = clamp(((m * 3) - i * 0.5) / 1.5, 0, 1); q.position.set(0, hill + 0.1, 0); q.scale.setScalar(0.5 + k * 12); q.material.opacity = (1 - k) * 0.55 * (m > 0 ? 1 : 0); });
    heart.position.set(0, hill + 2, 0); heart.material.opacity = m * 0.5;
    const cy = lerp(y + 4, hill + 3.4, d);
    camera.position.set(Math.sin(p * 0.6) * 9, cy + 1, 14 - 2 * p); camera.lookAt(0, y + 1.6 - 0.2 * (1 - d), 0);
  };
};

export const SCENE_BUILDERS = SCENES;
export { sunSprite, landscape, tick, world, mistLayer };
export const _helpers = { tick, lookAt, driftMist };
