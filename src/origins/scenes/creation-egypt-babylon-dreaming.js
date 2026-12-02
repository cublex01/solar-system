// More creation stories, pass two: Egyptian, Babylonian and Aboriginal Australian (the Dreaming).
// Deities and ancestral beings appear only as light, symbols and the shapes of the land.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, raySprite, puff, cloud, unitDir, column, fbm2, skin } from '../kit.js';
import { SCENE_BUILDERS as SCENES, sunSprite, landscape, tick, world } from './science-genesis-quran.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
function stars(scene, n = 1200, R = 300) {
  const r = rng(7);
  const s = cloud(n, (i, o) => { unitDir(r, o); const k = R * (0.8 + r() * 0.2); o.x *= k; o.y *= k; o.z *= k; const b = 0.5 + r() * 0.8; o.r = b; o.g = b; o.b = b; }, { size: 2.2, vc: true });
  s.material.sizeAttenuation = false;
  scene.add(s);
  return s;
}
function rings(scene, x, z, color = 0xffe6b0, y = 0.06) {
  return Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m; });
}
const runRings = (rs, t, k, speed = 0.18, grow = 26) => rs.forEach((m, i) => { const q = ((t * speed + i / rs.length) % 1); m.scale.setScalar(1 + q * grow); m.material.opacity = (1 - q) * 0.35 * k; });
function darkSea(w, tint = [0.01, 0.014, 0.03]) {
  w.sky.u.uTop.value.set(0.002, 0.003, 0.012); w.sky.u.uMid.value.set(...tint); w.sky.u.uBot.value.set(0.003, 0.004, 0.01); w.sky.u.uSunCol.value.set(0, 0, 0);
  w.water.u.uDeep.value.set(0.003, 0.012, 0.03); w.water.u.uSky.value.set(0.02, 0.03, 0.06); w.water.u.uHaze.value.set(...tint); w.water.u.uSunCol.value.set(0, 0, 0);
}
const follow = (w, camera, t) => { w.sky.mesh.position.copy(camera.position); w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.water.u.uCam.value.copy(camera.position); };

// ================= EGYPTIAN =================
SCENES.nun = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false });
  scene.fog = new THREE.FogExp2(0x04060e, 0.006);
  const seeds = cloud(260, (i, o) => { const r = rng(i + 5); o.x = (r() - 0.5) * 70; o.y = -1 - r() * 5; o.z = -r() * 70; o.r = 1; o.g = 0.8; o.b = 0.4; }, { size: 0.4, vc: true, op: 0.6 });
  const sb = Float32Array.from(seeds.geometry.attributes.position.array); scene.add(seeds);
  const rs = rings(scene, 0, -30);
  const mist = new THREE.Group(); const r = rng(3); for (let i = 0; i < 26; i++) { const s = puff(0x4a5a7a, 36, 0.12); s.position.set((r() - 0.5) * 120, 1 + r() * 4, -10 - r() * 80); mist.add(s); } scene.add(mist);
  return (p, t) => {
    w.setSun(V(0, -0.5, -1), 0, 0); darkSea(w, [0.05, 0.07, 0.13]); w.sky.u.uTop.value.set(0.006, 0.01, 0.03); w.water.u.uSky.value.set(0.08, 0.11, 0.2); w.water.u.uDeep.value.set(0.006, 0.02, 0.05); w.water.u.uAmp.value = 0.3; w.sky.u.uStars.value = 0.35 + 0.4 * sstep(0.5, 1, p); follow(w, camera, t);
    const sp = seeds.geometry.attributes.position;
    for (let i = 0; i < 260; i++) sp.setXYZ(i, sb[i * 3] + Math.sin(t * 0.2 + i) * 0.8, sb[i * 3 + 1] + Math.sin(t * 0.3 + i * 2) * 0.5 + sstep(0.3, 1, p) * 1.2, sb[i * 3 + 2]);
    sp.needsUpdate = true; seeds.material.opacity = 0.45 + 0.5 * sstep(0.1, 0.6, p);
    runRings(rs, t, sstep(0.2, 0.6, p), 0.08, 40);
    camera.position.set(Math.sin(p * 0.5) * 3, 2.6, 6 - p * 3); camera.lookAt(0, 3, -30);
  };
};

SCENES.benben = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false });
  scene.fog = new THREE.FogExp2(0x1a1420, 0.004);
  const sunS = sunSprite(w, scene);
  const mound = new THREE.Mesh(new THREE.ConeGeometry(5, 6, 4), new THREE.MeshStandardMaterial({ color: 0xd8b070, roughness: 0.8, emissive: 0x6a4a1a, emissiveIntensity: 0.5 }));
  mound.rotation.y = Math.PI / 4; mound.position.set(0, -6, -22); scene.add(mound);
  const cap = glow(0xffe0a0, 6, 0, 1.8); scene.add(cap);
  scene.add(new THREE.HemisphereLight(0xffd8a0, 0x201820, 0.6));
  const rs = rings(scene, 0, -22, 0xffe0a0);
  let sh = false;
  return (p, t) => {
    const up = ease(sstep(0.12, 0.55, p)), dawn = sstep(0.45, 0.95, p);
    const dir = V(0.05, lerp(-0.2, 0.22, ease(dawn)), -1);
    w.setSun(dir, 0.15 + 0.7 * dawn, 0.4 * (1 - dawn)); w.water.u.uAmp.value = 0.4; follow(w, camera, t);
    w.sky.u.uMid.value.lerp(col(0xffb070), dawn * 0.4); w.water.u.uHaze.value.copy(w.sky.u.uMid.value);
    sunS.place(dir, dawn);
    mound.position.y = -6 + up * 6.4; mound.visible = up > 0.01;
    cap.position.set(0, mound.position.y + 3.4, -22); cap.material.opacity = up * 0.8 * (0.8 + 0.2 * Math.sin(t * 2));
    runRings(rs, t, up * 0.8, 0.12, 20);
    if (!sh && p > 0.15) { sh = true; c.sfx('rumble'); }
    if (p > 0.6 && !c.__s) { c.__s = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.5) * 4, 2.8, 6); camera.lookAt(0, 4 + dawn * 2, -22);
  };
};

SCENES.atumgods = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x03040c); stars(scene, 900, 300);
  scene.add(new THREE.HemisphereLight(0xffe0b0, 0x2a3a20, 0.9));
  const key = new THREE.DirectionalLight(0xffe0b0, 1.6); key.position.set(6, 12, 10); scene.add(key);
  const geb = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 1.6, 64), new THREE.MeshStandardMaterial({ color: 0x4a6a2a, roughness: 1 })); geb.position.y = -0.8; scene.add(geb);
  const nile = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 30), new THREE.MeshBasicMaterial({ color: 0x4aa8d8, transparent: true, opacity: 0.9 })); nile.rotation.x = -Math.PI / 2; nile.position.y = 0.03; scene.add(nile);
  const nut = new THREE.Group();
  const arc = new THREE.Mesh(new THREE.TorusGeometry(14, 0.9, 16, 100, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1a2a6a, emissive: 0x2a3a9a, emissiveIntensity: 0.8, roughness: 0.6 })); nut.add(arc);
  const r = rng(11), sp = cloud(220, (i, o) => { const a = r() * Math.PI, rr = 14 + (r() - 0.5) * 1.4; o.x = Math.cos(a) * rr; o.y = Math.sin(a) * rr; o.z = (r() - 0.5) * 1.6; }, { size: 0.28, color: 0xffe8b0 }); nut.add(sp);
  nut.position.set(0, -2, 0); scene.add(nut);
  const shu = column(0xfff0c0, 8, 0.7, 1.1); shu.root.position.set(0, 0, 0); scene.add(shu.root);
  const sun = glow(0xffd070, 5, 1, 2); scene.add(sun);
  let sh = false;
  return (p, t) => {
    const lift = ease(sstep(0.1, 0.65, p));
    nut.position.y = -2 + lift * 14 - (1 - lift) * 0; nut.rotation.x = 0;
    shu.mat.uniforms.uTime.value = t; shu.setOp(sstep(0.05, 0.3, p) * (1 - sstep(0.85, 1, p) * 0.5)); shu.root.scale.set(1, 0.4 + lift * 1.2, 1);
    if (!sh && p > 0.15) { sh = true; c.sfx('shimmer'); }
    const a = lerp(Math.PI * 0.95, Math.PI * 0.05, sstep(0.5, 1, p));
    sun.position.set(Math.cos(a) * 14, nut.position.y + Math.sin(a) * 14 + 0.2, 0); sun.material.opacity = sstep(0.45, 0.7, p);
    const zz = camera.aspect < 1 ? 1.5 : 1; camera.position.set(Math.sin(p * 0.4) * 8 * zz, 12 * zz, 46 * zz); camera.lookAt(0, 12 + lift * 3, 0);
  };
};

// ================= BABYLONIAN =================
SCENES.apsutiamat = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x02040a);
  const r = rng(41), N = 2400, base = [];
  const mix = cloud(N, (i, o) => { const fresh = i % 2 === 0; base.push({ fresh, a: r() * 6.283, rr: 1 + r() * 9, y: (r() - 0.5) * 3, s: 0.6 + r() * 0.8 }); o.x = o.y = o.z = 0; if (fresh) { o.r = 0.6; o.g = 0.9; o.b = 1; } else { o.r = 0.1; o.g = 0.55; o.b = 0.6; } }, { size: 0.16, vc: true });
  scene.add(mix);
  const A = glow(0x9ad8ff, 12, 0.55, 1.3), T = glow(0x1a9a9a, 12, 0.55, 1.3); scene.add(A, T);
  const gods = Array.from({ length: 9 }, (_, i) => { const g = glow(new THREE.Color().setHSL(0.1 + i * 0.08, 0.7, 0.7).getHex(), 1.2, 0, 1.6); scene.add(g); return { g, at: 0.35 + i * 0.05, a: r() * 6.28 }; });
  const pulses = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); scene.add(m); return m; });
  const pos = mix.geometry.attributes.position;
  let sh = false;
  return (p, t) => {
    const join = ease(sstep(0.05, 0.5, p));
    for (let i = 0; i < N; i++) { const b = base[i], a = b.a + t * 0.25 * b.s * (b.fresh ? 1 : -1), off = (b.fresh ? -6 : 6) * (1 - join), rr = b.rr * (1.1 - join * 0.35); pos.setXYZ(i, off + Math.cos(a) * rr, b.y + Math.sin(a * 0.5) * 0.6, Math.sin(a) * rr * 0.6); }
    pos.needsUpdate = true;
    A.position.set(-6 * (1 - join), 0, 0); T.position.set(6 * (1 - join), 0, 0); A.scale.setScalar(12 - join * 6); T.scale.setScalar(12 - join * 6);
    if (!sh && p > 0.36) { sh = true; c.sfx('shimmer'); }
    gods.forEach((q, i) => { const k = sstep(q.at, q.at + 0.12, p), a = q.a + t * 0.4; q.g.material.opacity = k * 0.95; q.g.position.set(Math.cos(a) * (2 + i * 0.45), 1 + Math.sin(t + i) * 0.6, Math.sin(a) * (1.5 + i * 0.3)); });
    pulses.forEach((m, i) => { const q = ((t * 0.35 + i / 3) % 1); m.scale.setScalar(2 + q * 18); m.material.opacity = (1 - q) * 0.3 * sstep(0.45, 0.8, p); m.lookAt(camera.position); });
    camera.position.set(Math.sin(p * 0.6) * 4, 4, 17); camera.lookAt(0, 0, 0);
  };
};

SCENES.marduk = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x05040c);
  scene.add(new THREE.HemisphereLight(0x6a5a9a, 0x1a1020, 0.4));
  const r = rng(43), T = new THREE.Group(); scene.add(T);
  const parts = [];
  for (let i = 0; i < 90; i++) { const v = {}; unitDir(r, v); const s = puff(i % 3 ? 0x4a2a5a : 0x7a2a3a, 10 + r() * 8, 0.35); s.position.set(v.x * 6, v.y * 3.5, v.z * 5); s.userData = { b: s.position.clone(), top: v.y > 0, a: r() * 6 }; T.add(s); parts.push(s); }
  const wind = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); wind.frustumCulled = false; scene.add(wind);
  const WN = 260, wp = new Float32Array(WN * 6), wd = Array.from({ length: WN }, () => ({ y: (r() - 0.5) * 14, z: (r() - 0.5) * 16, o: r(), s: 0.6 + r() * 0.8 })); wind.geometry.setAttribute('position', new THREE.BufferAttribute(wp, 3));
  const m = glow(0xffd070, 2.4, 0.95, 2), mGlow = glow(0xffe8b0, 9, 0.35, 1.2); scene.add(m, mGlow);
  const net = new THREE.Mesh(new THREE.IcosahedronGeometry(7, 1), new THREE.MeshBasicMaterial({ color: 0xffd890, wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(net);
  const flash = glow(0xcfd8ff, 60, 0, 2); scene.add(flash);
  let sh = false;
  return (p, t) => {
    const split = ease(sstep(0.7, 0.96, p));
    parts.forEach((s) => { const u = s.userData; s.position.set(u.b.x + Math.sin(t * 0.4 + u.a) * 0.6, u.b.y + (u.top ? 1 : -1) * split * 7, u.b.z); s.material.opacity = 0.35 * (1 - sstep(0.6, 1, p) * 0.2); });
    for (let i = 0; i < WN; i++) { const d = wd[i], k = (d.o + t * 0.45 * d.s) % 1, x = -20 + k * 40; wp[i * 6] = x; wp[i * 6 + 1] = d.y + Math.sin(k * 9) * 0.8; wp[i * 6 + 2] = d.z; wp[i * 6 + 3] = x - 2.2; wp[i * 6 + 4] = d.y + Math.sin(k * 9 - 0.3) * 0.8; wp[i * 6 + 5] = d.z; }
    wind.geometry.attributes.position.needsUpdate = true; wind.material.opacity = 0.15 + 0.3 * sstep(0.2, 0.6, p);
    const ap = ease(sstep(0.1, 0.5, p)), a = -t * 0.5;
    m.position.set(lerp(-14, -4 + Math.cos(a) * 3, ap), lerp(6, Math.sin(a) * 2, ap), 3); mGlow.position.copy(m.position);
    net.position.set(0, 0, 0); net.rotation.y = t * 0.2; net.material.opacity = Math.sin(sstep(0.45, 0.85, p) * Math.PI) * 0.5; net.scale.setScalar(1.4 - sstep(0.45, 0.8, p) * 0.5);
    const fk = (t * 1.3) % 3.2; flash.material.opacity = (fk < 0.15 ? 0.35 : 0) * sstep(0.1, 0.4, p); flash.position.set(Math.sin(t) * 6, 3, -8);
    if (!sh && p > 0.7) { sh = true; c.sfx('boom'); }
    camera.position.set(Math.sin(p * 0.5) * 3, 1.5, 22); camera.lookAt(0, 0, 0);
  };
};

SCENES.tiamatsky = (c) => {
  const { scene, camera } = c;
  const { w, F } = landscape(c, { mount: 1.0, seed: 8 });
  const sunS = sunSprite(w, scene);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xe8efff, fog: false })), mg = glow(0xdfe8ff, 34, 0.5, 1.4); scene.add(moon, mg);
  skin(moon, 'moon', 0xffffff, 2.2);
  const r = rng(47), sky = stars(scene, 800, 400);
  let sh = false;
  return (p, t) => {
    const dir = V(0.5, 0.1 - 0.2 * sstep(0.2, 1, p), -1), night = 0.3 + 0.6 * sstep(0.1, 0.8, p);
    w.setSun(dir, 0.25, night);
    w.sky.mesh.position.copy(camera.position); w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.water.u.uCam.value.copy(camera.position);
    sunS.place(dir, 0.3);
    const rise = ease(sstep(0, 0.45, p));
    w.terr.mesh.scale.y = 0.02 + rise * 0.98; w.terr.setGreen(sstep(0.4, 0.9, p)); F.setGrow(sstep(0.55, 1, p));
    if (!sh && p > 0.04) { sh = true; c.sfx('rumble'); }
    const k = sstep(0.4, 0.8, p);
    moon.position.set(-90, 70, -260); mg.position.copy(moon.position); moon.visible = k > 0.02; mg.material.opacity = k * 0.6; moon.scale.setScalar(0.4 + k * 0.6);
    sky.material.opacity = sstep(0.2, 0.7, p);
    camera.position.set(lerp(-24, 10, ease(p)), 15, lerp(32, 16, p)); camera.lookAt(0, 4 + p * 3, -10);
  };
};

// ================= ABORIGINAL AUSTRALIAN (general, respectful) =================
function ochreLand(c) {
  const out = landscape(c, { mount: 0.55, seed: 12 });
  out.F.setGrow(0.0);
  return out;
}
SCENES.dreamland = (c) => {
  const { scene, camera } = c;
  const { w, F } = ochreLand(c);
  w.terr.setGreen(0);
  const sunS = sunSprite(w, scene);
  // soft rising streaks of light from the ground, like ancestors stirring
  const beams = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.2, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.05 + i * 0.03, 0.8, 0.65), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); const x = (i - 3) * 6 + (i % 2) * 2, z = -6 - (i % 3) * 7; m.position.set(x, w.terr.hf(x, z) + 15, z); scene.add(m); return m; });
  const dots = cloud(520, (i, o) => { const ring = Math.floor(i / 52), a = (i % 52) / 52 * 6.283, rr = 1.5 + ring * 1.7; o.x = Math.cos(a) * rr; o.y = 0; o.z = Math.sin(a) * rr; }, { size: 0.35, color: 0xffd8a0, op: 0 });
  const db = Float32Array.from(dots.geometry.attributes.position.array); scene.add(dots);
  let sh = false;
  return (p, t) => {
    const dir = V(-0.3, 0.06 + sstep(0.2, 1, p) * 0.12, -1); w.setSun(dir, 0.45 + 0.4 * sstep(0, 1, p), 0.5 * (1 - sstep(0, 0.6, p)));
    w.sky.u.uMid.value.lerp(col(0xff8a50), 0.45); w.water.u.uHaze.value.copy(w.sky.u.uMid.value); scene.fog.color.copy(w.sky.u.uMid.value);
    follow(w, camera, t); sunS.place(dir, 0.8);
    beams.forEach((m, i) => { const k = ease(sstep(0.2 + i * 0.05, 0.5 + i * 0.05, p)); m.material.opacity = k * 0.22 * (0.8 + 0.2 * Math.sin(t + i)); m.scale.set(1, 0.4 + k * 0.6, 1); });
    if (!sh && p > 0.25) { sh = true; c.sfx('shimmer'); }
    const dp = dots.geometry.attributes.position, h = w.terr.hf(0, -14) + 0.2;
    for (let i = 0; i < 520; i++) dp.setXYZ(i, db[i * 3], h, db[i * 3 + 2] - 14);
    dp.needsUpdate = true; dots.material.opacity = sstep(0.5, 0.9, p) * 0.9;
    camera.position.set(Math.sin(p * 0.5) * 8, 7, 24); camera.lookAt(0, 5, -10);
  };
};

SCENES.songlines = (c) => {
  const { scene, camera } = c;
  const { w, F } = ochreLand(c);
  const sunS = sunSprite(w, scene), dir = V(-0.3, 0.2, -1);
  // glowing paths between waterholes, and a rainbow ribbon of light carving the land
  const holes = [[-14, -6], [-4, -14], [8, -10], [14, 2], [2, 8], [-10, 6]].map(([x, z]) => V(x, w.terr.hf(x, z) + 0.3, z));
  const curve = new THREE.CatmullRomCurve3(holes.concat([holes[0]]), true);
  const pts = curve.getPoints(300), lg = new THREE.BufferGeometry().setFromPoints(pts);
  const path = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0, blending: THREE.AdditiveBlending })); path.position.y = 0.2; scene.add(path);
  const holeG = holes.map((h) => { const g = glow(0x8ad8ff, 3, 0, 1.4); g.position.copy(h).add(V(0, 0.4, 0)); scene.add(g); return g; });
  const ribbon = []; const RN = 120;
  const rib = cloud(RN, () => {}, { size: 0.9, vc: true, op: 0.8 }); scene.add(rib);
  const rc = rib.geometry.attributes.color, rp = rib.geometry.attributes.position;
  let sh = false;
  return (p, t) => {
    w.setSun(dir, 0.7, 0); follow(w, camera, t); sunS.place(dir, 0.7);
    w.terr.mesh.scale.y = 1; w.terr.setGreen(sstep(0.5, 1, p) * 0.6); F.setGrow(sstep(0.6, 1, p) * 0.7);
    const k = sstep(0.15, 0.85, p);
    path.material.opacity = k * 0.8; holeG.forEach((g, i) => { g.material.opacity = sstep(0.2 + i * 0.08, 0.4 + i * 0.08, p) * 0.9; });
    const head = k * 0.98;
    for (let i = 0; i < RN; i++) { const u = clamp(head - i * 0.004, 0, 1), pt = curve.getPoint(u), hh = new THREE.Color().setHSL((i / RN + t * 0.05) % 1, 0.85, 0.6); rp.setXYZ(i, pt.x, pt.y + 1.2 + Math.sin(u * 40 + t * 2) * 0.5, pt.z); rc.setXYZ(i, hh.r * 1.5, hh.g * 1.5, hh.b * 1.5); }
    rp.needsUpdate = rc.needsUpdate = true; rib.material.opacity = 0.2 + 0.7 * sstep(0.1, 0.4, p);
    if (!sh && p > 0.2) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.6) * 10, 16, 24); camera.lookAt(0, 0, -4);
  };
};

SCENES.dreamliving = (c) => {
  const { scene, camera } = c;
  const { w, F } = ochreLand(c);
  w.terr.setGreen(0.6); F.setGrow(0.7);
  const sunS = sunSprite(w, scene);
  const r = rng(61), N = 360;
  const dots = cloud(N, () => {}, { size: 0.5, color: 0xffd8a0, op: 0.9 }); scene.add(dots);
  const dd = Array.from({ length: N }, (_, i) => ({ ring: i % 6, a: r() * 6.283, o: r() }));
  const cen = [[-12, -6], [6, -12], [14, 4]];
  const sp = cloud(180, () => {}, { size: 0.16, color: 0xfff0c0, op: 0.7 }); scene.add(sp);
  let sh = false;
  return (p, t) => {
    const a = lerp(0.12, -0.04, p), dir = V(-0.4, a, -1);
    w.setSun(dir, Math.max(0.42, clamp(a * 5 + 0.3)), sstep(0.3, 1, p) * 0.7);
    w.sky.u.uMid.value.lerp(col(0xff8a50), 0.35); w.water.u.uHaze.value.copy(w.sky.u.uMid.value); scene.fog.color.copy(w.sky.u.uMid.value);
    follow(w, camera, t); sunS.place(dir, clamp(a * 6 + 0.5));
    const dp = dots.geometry.attributes.position;
    for (let i = 0; i < N; i++) { const d = dd[i], c0 = cen[i % 3], rr = 1.2 + d.ring * 1.3 + Math.sin(t * 0.8 - d.ring * 0.7) * 0.25, an = d.a + i; dp.setXYZ(i, c0[0] + Math.cos(an) * rr, w.terr.hf(c0[0], c0[1]) + 0.25, c0[1] + Math.sin(an) * rr); }
    dp.needsUpdate = true; dots.material.opacity = sstep(0.05, 0.4, p) * 0.9;
    const spp = sp.geometry.attributes.position;
    for (let i = 0; i < 180; i++) { const q = (i / 180 + t * 0.03) % 1, x = lerp(-18, 18, q), z = -10 + Math.sin(q * 9) * 8; spp.setXYZ(i, x, w.terr.hf(x, z) + 0.8 + Math.sin(t * 2 + i) * 0.2, z); }
    spp.needsUpdate = true; sp.material.opacity = 0.7 * sstep(0.2, 0.6, p);
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.5) * 8, 12 + p * 14, 26 - p * 4); camera.lookAt(0, 0, -8);
  };
};
