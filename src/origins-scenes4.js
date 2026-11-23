// More creation stories, pass one: Hindu, Māori and Norse. Gods and ancestors appear only as light and symbols.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, raySprite, puff, cloud, unitDir, glowMat, figure, column } from './origins-kit.js';
import { SCENE_BUILDERS as SCENES, sunSprite, landscape, tick, world, mistLayer } from './origins-scenes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
function stars(scene, n = 1200, R = 300) {
  const r = rng(7);
  const s = cloud(n, (i, o) => { unitDir(r, o); const k = R * (0.8 + r() * 0.2); o.x *= k; o.y *= k; o.z *= k; const b = 0.5 + r() * 0.8; o.r = b; o.g = b; o.b = b; }, { size: 2.2, vc: true });
  s.material.sizeAttenuation = false;
  scene.add(s);
  return s;
}
function ripples(scene, x, z, color = 0xffe6b0) {
  return Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z); scene.add(m); return m; });
}
const runRipples = (rs, t, k) => rs.forEach((m, i) => { const q = ((t * 0.18 + i / rs.length) % 1); m.scale.setScalar(1 + q * 26); m.material.opacity = (1 - q) * 0.35 * k; });
const darkSea = (w) => { w.sky.u.uTop.value.set(0.002, 0.003, 0.012); w.sky.u.uMid.value.set(0.01, 0.014, 0.03); w.sky.u.uBot.value.set(0.003, 0.004, 0.01); w.sky.u.uSunCol.value.set(0, 0, 0); w.water.u.uDeep.value.set(0.003, 0.012, 0.03); w.water.u.uSky.value.set(0.02, 0.03, 0.06); w.water.u.uHaze.value.set(0.01, 0.014, 0.03); w.water.u.uSunCol.value.set(0, 0, 0); w.scene = null; };

// ================= HINDU =================
SCENES.cosmicwaters = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false });
  scene.fog = new THREE.FogExp2(0x03060e, 0.005);
  const breath = glow(0xffd890, 6, 0, 1.7), halo = glow(0xffe8b8, 30, 0, 1.1); breath.position.set(0, 7, -26); halo.position.copy(breath.position); scene.add(breath, halo);
  const rs = ripples(scene, 0, -26);
  const mist = new THREE.Group(); const r = rng(5); for (let i = 0; i < 30; i++) { const s = puff(0x3a4a6a, 34, 0.12); s.position.set((r() - 0.5) * 120, 1 + r() * 5, -10 - r() * 80); mist.add(s); } scene.add(mist);
  let sh = false;
  return (p, t) => {
    w.setSun(V(0, -0.5, -1), 0, 0); darkSea(w); w.water.u.uAmp.value = 0.3;
    w.sky.u.uStars.value = sstep(0.55, 1, p) * 0.7;
    w.sky.mesh.position.copy(camera.position); w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.water.u.uCam.value.copy(camera.position);
    const k = sstep(0.1, 0.5, p), br = 0.5 + 0.5 * Math.sin(t * 0.9);
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    breath.material.opacity = k * (0.5 + br * 0.5); breath.scale.setScalar(5 + br * 2); halo.material.opacity = k * 0.35 * (0.6 + br * 0.4);
    runRipples(rs, t, k);
    mist.children.forEach((s, i) => { s.position.x += Math.sin(t * 0.05 + i) * 0.01; });
    camera.position.set(Math.sin(p * 0.6) * 3, 3 + p, 6); camera.lookAt(0, 6, -26);
  };
};

SCENES.goldenegg = (c) => {
  const { scene, camera } = c;
  const w = world(c, { land: false });
  scene.fog = new THREE.FogExp2(0x03060e, 0.004);
  const gm = glowMat(0xffc860, 1.5), gm2 = glowMat(0xffc860, 1.5);
  const top = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), gm), bot = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gm2);
  const egg = new THREE.Group(); egg.add(top, bot); egg.scale.set(2.2, 2.9, 2.2); scene.add(egg);
  const core = glow(0xfff0c0, 9, 0.7, 2), burst = raySprite(0xffe8b0, 36, 0); scene.add(core, burst);
  const sky = stars(scene, 1400, 280); sky.visible = false;
  const rs = ripples(scene, 0, -8);
  const sparks = cloud(300, (i, o) => { o.x = o.y = o.z = 0; }, { size: 0.16, color: 0xffd890, op: 0.8 }); scene.add(sparks);
  const r = rng(9), sd = Array.from({ length: 300 }, () => { const v = {}; unitDir(r, v); return { x: v.x, y: v.y, z: v.z, s: 0.5 + r() * 1.3 }; });
  let sh = false;
  return (p, t) => {
    w.setSun(V(0, -0.5, -1), 0, 0); darkSea(w); w.water.u.uAmp.value = 0.35;
    w.sky.mesh.position.copy(camera.position); w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.water.u.uCam.value.copy(camera.position);
    const split = ease(sstep(0.42, 0.72, p)), y = 4.2 + Math.sin(t * 0.8) * 0.25;
    egg.position.set(0, y, -8);
    top.position.y = split * 7; top.scale.setScalar(1 + split * 3.5); top.rotation.x = split * 0.2; gm.uniforms.uOp.value = 1 - split * 0.8;
    bot.position.y = -split * 1.2; bot.scale.set(1 + split * 2.6, 1 - split * 0.5, 1 + split * 2.6); gm2.uniforms.uOp.value = 1 - split * 0.5;
    core.position.set(0, y + split * 2, -8); core.scale.setScalar(9 + split * 9); core.material.opacity = 0.45 - split * 0.15;
    burst.position.copy(core.position); burst.material.opacity = Math.sin(clamp((p - 0.4) / 0.4) * Math.PI) * 0.28; burst.material.rotation = t * 0.08;
    if (!sh && p > 0.44) { sh = true; c.sfx('boom'); }
    sky.visible = p > 0.5; sky.material.opacity = sstep(0.5, 0.8, p);
    w.sky.u.uStars.value = sstep(0.5, 0.9, p);
    runRipples(rs, t, 1);
    const sp = sparks.geometry.attributes.position, k = sstep(0.42, 1, p);
    for (let i = 0; i < 300; i++) { const d = sd[i]; sp.setXYZ(i, d.x * k * 14 * d.s, y + d.y * k * 12 * d.s, -8 + d.z * k * 14 * d.s); }
    sp.needsUpdate = true; sparks.material.opacity = 0.6 * (1 - sstep(0.85, 1, p));
    camera.position.set(Math.sin(p * 0.7) * 4, 3.5, 9); camera.lookAt(0, 5.5, -8);
  };
};

SCENES.cosmiccycle = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x02020a); stars(scene, 800, 280);
  const wheel = new THREE.Group();
  [[5, 0xffc860, 0.0], [7, 0x6ab0ff, 0.5], [9, 0xe0b8ff, 1.0]].forEach(([rr, cc, tilt], i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.04, 8, 180), new THREE.MeshBasicMaterial({ color: col(cc, 1.6), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.set(Math.PI / 2 + tilt * 0.3, 0, tilt); m.userData.sp = 0.1 + i * 0.05; wheel.add(m); });
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 9, 4), new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); sp.rotation.z = a; sp.rotation.x = Math.PI / 2; wheel.add(sp); }
  scene.add(wheel);
  const r = rng(21), N = 3200, base = [];
  const uni = cloud(N, (i, o) => { unitDir(r, o); base.push({ x: o.x, y: o.y, z: o.z, s: 0.4 + r() * 0.6 }); o.x = o.y = o.z = 0; o.r = 1; o.g = 0.8; o.b = 0.5; }, { size: 0.12, vc: true });
  scene.add(uni);
  const core = glow(0xfff0c0, 3, 1, 2); scene.add(core);
  const gods = [[0xffc860, 0], [0x6ab0ff, 1], [0xe8d0ff, 2]].map(([cc, i]) => { const g = glow(cc, 2, 0.8, 1.6); scene.add(g); return { g, i }; });
  const pos = uni.geometry.attributes.position, colr = uni.geometry.attributes.color;
  let s1 = false, s2 = false;
  return (p, t) => {
    // expand (creation), hold (preservation), collapse (dissolution), then the waters and a new beginning
    const R = 0.4 + 7 * ease(sstep(0, 0.4, p)) * (1 - ease(sstep(0.66, 0.92, p))) + 0.5 * sstep(0.92, 1, p) * 3;
    for (let i = 0; i < N; i++) { const b = base[i], a = t * 0.12 * b.s; pos.setXYZ(i, (b.x * Math.cos(a) - b.z * Math.sin(a)) * R * b.s, b.y * R * b.s, (b.x * Math.sin(a) + b.z * Math.cos(a)) * R * b.s); const k = clamp(p * 1.1); colr.setXYZ(i, lerp(1, 0.5, k), lerp(0.8, 0.7, k), lerp(0.5, 1, k)); }
    pos.needsUpdate = colr.needsUpdate = true;
    if (!s1 && p > 0.05) { s1 = true; c.sfx('shimmer'); }
    if (!s2 && p > 0.9) { s2 = true; c.sfx('boom'); }
    core.scale.setScalar(3 + R * 0.7 + Math.sin(t * 2) * 0.2);
    wheel.children.forEach((m) => { if (m.userData.sp) { if (m.userData.z0 === undefined) m.userData.z0 = m.rotation.z; m.rotation.z = m.userData.z0 + t * m.userData.sp * 0.6; } }); wheel.rotation.y = t * 0.05;
    const ph = [sstep(0, 0.35, p) * (1 - sstep(0.4, 0.6, p)), sstep(0.35, 0.55, p) * (1 - sstep(0.62, 0.8, p)), sstep(0.62, 0.8, p) * (1 - sstep(0.9, 1, p))];
    gods.forEach((g, k) => { const a = t * 0.3 + k * 2.09, rr = 7 + k * 2; g.g.position.set(Math.cos(a) * rr, Math.sin(a * 0.7) * 1.2, Math.sin(a) * rr); g.g.material.opacity = 0.2 + ph[k] * 0.8; g.g.scale.setScalar(1.6 + ph[k] * 2.4); });
    camera.position.set(Math.sin(p * 0.8) * 4, 8 - p * 2, 20); camera.lookAt(0, 0, 0);
  };
};

// ================= MĀORI =================
SCENES.tekore = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x000000);
  const r = rng(3), N = 700;
  const dust = cloud(N, (i, o) => { o.x = (r() - 0.5) * 60; o.y = (r() - 0.5) * 30; o.z = (r() - 0.5) * 60 - 10; o.r = 0.3; o.g = 0.5; o.b = 0.6; }, { size: 0.12, vc: true, op: 0.5 });
  const b = Float32Array.from(dust.geometry.attributes.position.array); scene.add(dust);
  const sky = new THREE.Mesh(new THREE.CircleGeometry(15, 64), new THREE.MeshBasicMaterial({ color: 0x6a8ac8, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  const earth = new THREE.Mesh(new THREE.CircleGeometry(15, 64), new THREE.MeshStandardMaterial({ color: 0x2a4a2a, roughness: 1, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  sky.rotation.x = Math.PI / 2; earth.rotation.x = -Math.PI / 2; sky.position.y = 0.25; earth.position.y = -0.25; scene.add(sky, earth);
  scene.add(new THREE.HemisphereLight(0x6a8ac8, 0x2a3a2a, 0.6));
  const seam = glow(0xffe0b0, 6, 0, 1.4); scene.add(seam);
  let sh = false;
  return (p, t) => {
    const pp = dust.geometry.attributes.position;
    for (let i = 0; i < N; i++) pp.setXYZ(i, b[i * 3] + Math.sin(t * 0.1 + i) * 1.2, b[i * 3 + 1] + Math.cos(t * 0.08 + i * 2) * 0.8, b[i * 3 + 2]);
    pp.needsUpdate = true; dust.material.opacity = 0.2 + 0.4 * sstep(0.1, 0.6, p);
    const k = ease(sstep(0.5, 0.95, p));
    sky.material.opacity = k * 0.35; earth.material.opacity = k; seam.material.opacity = k * 0.6 * (0.8 + 0.2 * Math.sin(t * 2));
    if (!sh && p > 0.55) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.5) * 6, 3 + p * 1.2, 20 - p * 4); camera.lookAt(0, 0, 0);
  };
};

SCENES.embrace = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010204);
  scene.add(new THREE.HemisphereLight(0x8ab0ff, 0x203020, 0.5));
  const sunL = new THREE.DirectionalLight(0xfff0d0, 0); sunL.position.set(8, 6, 14); scene.add(sunL);
  const skyM = new THREE.MeshStandardMaterial({ color: 0x8ab0e8, emissive: 0x3a5aa8, emissiveIntensity: 0.9, roughness: 0.9, side: THREE.DoubleSide });
  const earthM = new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 1, emissive: 0x0a1a0a, emissiveIntensity: 0.6, side: THREE.DoubleSide });
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 1.2, 64), skyM), earth = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 1.2, 64), earthM);
  scene.add(sky, earth);
  const r = rng(13), kids = Array.from({ length: 14 }, (_, i) => { const g = glow(new THREE.Color().setHSL(0.08 + r() * 0.5, 0.6, 0.7).getHex(), 2.2, 0.8, 1.6); g.userData = { a: r() * 6.28, rr: 1 + r() * 8, ph: r() * 6 }; scene.add(g); return g; });
  const tane = glow(0xfff0c0, 2.4, 0, 2); scene.add(tane);
  const flood = raySprite(0xfff0c8, 40, 0); flood.position.set(0, 0, 0); scene.add(flood);
  let sh = false;
  return (p, t) => {
    const gap = 0.25 + 15 * ease(sstep(0.3, 0.82, p));
    sky.position.y = gap + 0.6; earth.position.y = -0.6;
    earthM.color.copy(C(0x3a4a2a)).lerp(C(0x4fa04a), sstep(0.5, 1, p));
    kids.forEach((g, i) => { const u = g.userData; const sq = 1 - clamp(gap / 3); g.position.set(Math.cos(u.a + t * 0.05) * u.rr, 0.35 + gap * (0.35 + 0.3 * Math.sin(u.ph + t * 0.6)) * (1 - sq * 0.0), Math.sin(u.a + t * 0.05) * u.rr * 0.8); g.material.opacity = 0.8; });
    const push = sstep(0.2, 0.5, p);
    tane.position.set(0, 0.5 + gap * 0.5, 4); tane.material.opacity = push * 0.9; tane.scale.setScalar(2.4 + Math.sin(t * 4) * 0.2);
    if (!sh && p > 0.32) { sh = true; c.sfx('rumble'); }
    sunL.intensity = 3 * sstep(0.35, 0.8, p); flood.scale.setScalar(30 + gap * 3); flood.material.opacity = sstep(0.4, 0.8, p) * 0.35; flood.position.set(0, gap * 0.5, 0); flood.material.rotation = t * 0.05;
    scene.background.copy(C(0x010204)).lerp(C(0x4a6aa0), sstep(0.5, 1, p) * 0.5);
    camera.position.set(Math.sin(p * 0.6) * 10, 5 + gap * 0.3, 26); camera.lookAt(0, gap * 0.45, 0);
  };
};

SCENES.rangipapa = (c) => {
  const { scene, camera } = c;
  const { w, F } = landscape(c, { mount: 0.9, seed: 4 });
  const sunS = sunSprite(w, scene), dir = V(-0.4, 0.3, -1);
  const cloudTop = mistLayer(scene, 40, 34, 46, 110, 0xaebdd2, 52, 0.5, 14);
  const mist = mistLayer(scene, 36, 0.8, 5, 70, 0xe6efe8, 22, 0.3, 15);
  const RN = 1200, rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  const r = rng(17), rd = Array.from({ length: RN }, () => ({ x: (r() - 0.5) * 70, z: (r() - 0.5) * 60 - 10, o: r(), sp: 0.7 + r() * 0.5 }));
  const rp = new Float32Array(RN * 6); rain.geometry.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rain.frustumCulled = false; scene.add(rain);
  return (p, t) => {
    tick(w, t, camera); w.setSun(dir, 0.55 + 0.4 * sstep(0, 0.6, p), 0); sunS.place(dir, 0.7);
    F.setGrow(1);
    cloudTop.children.forEach((s) => { s.position.x = s.userData.b.x + t * 0.5; });
    mist.children.forEach((s) => { s.position.y = s.userData.b.y + (t * 0.25 + s.userData.s) % 5 * 0.5; s.material.opacity = 0.3 * (0.4 + 0.6 * sstep(0.2, 0.7, p)); });
    rain.material.opacity = 0.45 * (1 - sstep(0.6, 1, p) * 0.7);
    for (let i = 0; i < RN; i++) { const q = rd[i], k = (q.o + t * q.sp * 0.8) % 1, y = 34 - k * 36; rp[i * 6] = q.x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = q.z; rp[i * 6 + 3] = q.x - 0.15; rp[i * 6 + 4] = y - 1.4; rp[i * 6 + 5] = q.z; }
    rain.geometry.attributes.position.needsUpdate = true;
    camera.position.set(lerp(-18, 12, ease(p)), 9 + Math.sin(p * 3), lerp(30, 18, p)); camera.lookAt(0, 5, -8);
  };
};

// ================= NORSE =================
SCENES.ginnungagap = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208);
  const r = rng(23);
  const ice = cloud(1600, (i, o) => { o.x = -4 - r() * 30; o.y = (r() - 0.5) * 20; o.z = (r() - 0.5) * 24 - 8; o.r = 0.7; o.g = 0.9; o.b = 1; }, { size: 0.22, vc: true, op: 0.6 });
  const fire = cloud(1600, (i, o) => { o.x = 4 + r() * 30; o.y = (r() - 0.5) * 16; o.z = (r() - 0.5) * 24 - 8; o.r = 1; o.g = 0.45 + r() * 0.3; o.b = 0.1; }, { size: 0.2, vc: true, op: 0.7 });
  scene.add(ice, fire);
  const ib = Float32Array.from(ice.geometry.attributes.position.array), fb = Float32Array.from(fire.geometry.attributes.position.array);
  const iceG = glow(0x8ad0ff, 40, 0.5, 1.1), fireG = glow(0xff6a20, 40, 0.5, 1.2); iceG.position.set(-22, 0, -10); fireG.position.set(22, 0, -10); scene.add(iceG, fireG);
  const steam = []; for (let i = 0; i < 40; i++) { const s = puff(i % 2 ? 0xcfe2ff : 0xffd8c0, 7 + r() * 9, 0.1); s.userData = { a: r() * 6.28, h: r(), sx: 3 + r() * 9 }; steam.push(s); scene.add(s); }
  const drips = cloud(160, () => {}, { size: 0.2, color: 0xaee4ff, op: 0.8 }); scene.add(drips);
  const dd = Array.from({ length: 160 }, () => ({ o: r(), x: (r() - 0.5) * 8, z: (r() - 0.5) * 6 - 8, s: 0.5 + r() * 0.5 }));
  let sh = false;
  return (p, t) => {
    const ip = ice.geometry.attributes.position, fp = fire.geometry.attributes.position, k = sstep(0, 0.7, p);
    for (let i = 0; i < 1600; i++) {
      ip.setXYZ(i, ib[i * 3] + k * 12 + Math.sin(t * 0.3 + i) * 0.6, ib[i * 3 + 1] + Math.cos(t * 0.2 + i) * 0.4, ib[i * 3 + 2]);
      fp.setXYZ(i, fb[i * 3] - k * 12 + Math.cos(t * 0.3 + i) * 0.6, fb[i * 3 + 1] + ((t * 0.8 + i * 0.01) % 6) * 0.3, fb[i * 3 + 2]);
    }
    ip.needsUpdate = fp.needsUpdate = true;
    steam.forEach((s) => { const u = s.userData, k = (t * 0.05 + u.h) % 1; s.position.set(Math.sin(t * 0.15 + u.a) * u.sx, -5 + k * 10, -8 + Math.cos(u.a) * 4); s.material.opacity = 0.11 * sstep(0.2, 0.7, p) * Math.sin(k * Math.PI); });
    const dp = drips.geometry.attributes.position;
    for (let i = 0; i < 160; i++) { const d = dd[i], q = (d.o + t * 0.3 * d.s) % 1; dp.setXYZ(i, d.x, 6 - q * 12, d.z); }
    dp.needsUpdate = true; drips.material.opacity = sstep(0.4, 0.8, p);
    if (!sh && p > 0.5) { sh = true; c.sfx('rumble'); }
    camera.position.set(Math.sin(p * 0.5) * 4, 1, 22); camera.lookAt(0, 0, -8);
  };
};

SCENES.fireice = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x02040c);
  scene.add(new THREE.HemisphereLight(0x8ab0ff, 0x201008, 0.5));
  const fl = new THREE.PointLight(0xff7a30, 40, 60, 1.4); fl.position.set(18, 3, 2); scene.add(fl);
  const block = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 4), new THREE.MeshStandardMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.1, emissive: 0x16304a, emissiveIntensity: 0.4 }));
  block.position.set(0, 3, 0); scene.add(block);
  const crystals = [[-3.6, 0, 1.2, 0.9], [3.8, 0, -0.6, 1.1], [-2, 0, -2.8, 0.7], [2.6, 0, 2.6, 0.8]].map(([x, y, z, k]) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.6 * k, 0), block.material); m.scale.y = 2.2; m.position.set(x, 1.6 * k * 1.1, z); m.rotation.y = x; scene.add(m); return m; });
  const inner = glow(0xfff0c0, 6, 0, 2); inner.position.set(0, 3, 0); scene.add(inner);
  const gm = glowMat(0xaee4ff, 1.0), ymir = figure(gm, 1.8), YG = new THREE.Group(); YG.add(ymir.root); YG.scale.setScalar(5); YG.position.set(-14, 0, -12); scene.add(YG);
  const heat = glow(0xff6a20, 40, 0.5, 1.4); heat.position.set(22, 4, -4); scene.add(heat);
  const drips = cloud(120, () => {}, { size: 0.16, color: 0xaee4ff, op: 0.9 }); scene.add(drips);
  const r = rng(25), dd = Array.from({ length: 120 }, () => ({ o: r(), x: (r() - 0.5) * 4, z: (r() - 0.5) * 3, s: 0.5 + r() * 0.7 }));
  const bro = [0, 1, 2].map((i) => { const g = glow(0xfff0c0, 1.4, 0, 1.8); scene.add(g); return g; });
  let sh = false;
  return (p, t) => {
    block.scale.setScalar(1 - sstep(0.1, 0.9, p) * 0.35); block.position.y = 3 * block.scale.y; block.material.emissiveIntensity = 0.3 + 0.5 * sstep(0.3, 0.6, p);
    const dp = drips.geometry.attributes.position;
    for (let i = 0; i < 120; i++) { const d = dd[i], q = (d.o + t * 0.35 * d.s) % 1; dp.setXYZ(i, d.x, 6.5 * block.scale.y - q * 6.5, d.z); }
    dp.needsUpdate = true;
    const g = ease(sstep(0.08, 0.4, p)), fall = ease(sstep(0.78, 0.97, p));
    gm.uniforms.uOp.value = g * (1 - fall * 0.7); YG.rotation.z = -fall * 1.45; YG.position.y = fall * 0.9;
    const bk = sstep(0.45, 0.65, p) * (1 - sstep(0.7, 0.8, p));
    inner.material.opacity = bk * 0.9; inner.position.set(0, 3 + sstep(0.5, 0.75, p) * 4, 0); inner.scale.setScalar(5 + bk * 3);
    if (!sh && p > 0.46) { sh = true; c.sfx('shimmer'); }
    bro.forEach((b, i) => { const k = sstep(0.62, 0.9, p); b.material.opacity = k * 0.9; b.position.set(lerp(2 + i, -10 + i, k) , 4 + Math.sin(t * 2 + i) * 0.5 - i * 0.4, lerp(3, -9 + i * 0.8, k)); });
    heat.material.opacity = 0.35 + 0.15 * Math.sin(t * 1.4);
    camera.position.set(Math.sin(p * 0.4) * 4, 5, 20); camera.lookAt(-2, 3.5, -4);
  };
};

SCENES.ymirworld = (c) => {
  const { scene, camera } = c;
  const { w, F } = landscape(c, { mount: 1.3, seed: 6 });
  const sunS = sunSprite(w, scene);
  const r = rng(31), sparks = cloud(260, () => {}, { size: 0.4, color: 0xffa050, op: 0.9 }); scene.add(sparks);
  const sd = Array.from({ length: 260 }, () => ({ a: r() * 6.28, rr: 10 + r() * 30, o: r(), s: 0.4 + r() * 0.8 }));
  let sh = false;
  return (p, t) => {
    const a = lerp(-0.1, 0.9, ease(sstep(0.3, 1, p))), dir = V(-0.6, a * 0.5, -1);
    const day = 0.1 + 0.7 * sstep(0.45, 1, p);
    w.setSun(dir, day, 0.9 - sstep(0.4, 1, p) * 0.5);
    w.water.u.uDeep.value.copy(C(0x5a0808)).lerp(w.water.u.uDeep.value, sstep(0.35, 0.9, p));
    w.sky.mesh.position.copy(camera.position); w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.water.u.uCam.value.copy(camera.position);
    sunS.place(dir, sstep(0.45, 0.9, p));
    const rise = ease(sstep(0, 0.55, p));
    w.terr.mesh.scale.y = 0.02 + rise * 0.98; w.terr.setGreen(sstep(0.55, 0.95, p)); F.setGrow(sstep(0.65, 1, p));
    if (!sh && p > 0.05) { sh = true; c.sfx('rumble'); }
    const sp = sparks.geometry.attributes.position;
    for (let i = 0; i < 260; i++) { const d = sd[i], q = (d.o + t * 0.06 * d.s) % 1; sp.setXYZ(i, Math.cos(d.a) * d.rr * (1 - q * 0.3), 4 + q * 70 + Math.sin(q * 6) * 4, -20 + Math.sin(d.a) * d.rr * 0.6); }
    sp.needsUpdate = true; sparks.material.opacity = 0.9 * sstep(0.3, 0.6, p);
    camera.position.set(lerp(-26, 8, ease(p)), 16, lerp(34, 14, p)); camera.lookAt(0, 3, -8);
  };
};

SCENES.yggdrasil = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x02040c); stars(scene, 1400, 300);
  scene.add(new THREE.HemisphereLight(0x6ab0a0, 0x102018, 0.8));
  const tm = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1, emissive: 0x103a30, emissiveIntensity: 0.6 });
  const tree = new THREE.Group(); scene.add(tree);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.0, 22, 12), tm); trunk.position.y = 11; tree.add(trunk);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, rt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.7, 9, 6), tm); rt.position.set(Math.cos(a) * 2.6, -1.2, Math.sin(a) * 2.6); rt.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); tree.add(rt); }
  const cm = new THREE.MeshStandardMaterial({ color: 0x2f8a6a, emissive: 0x1a8a6a, emissiveIntensity: 0.9, roughness: 0.8 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 * 2.3, h = 14 + (i % 3) * 4, b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.4, 9, 6), tm); b.position.set(Math.cos(a) * 3.4, h, Math.sin(a) * 3.4); b.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); tree.add(b); const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(3 + (i % 3) * 0.6, 1), cm); cr.position.set(Math.cos(a) * 7.5, h + 2, Math.sin(a) * 7.5); tree.add(cr); }
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(6, 2), cm); top.position.y = 25; tree.add(top);
  const tg = glow(0x6affc8, 30, 0.25, 1.1); tg.position.y = 22; tree.add(tg);
  const worlds = [0xffe08a, 0x9ad8ff, 0xff8a70, 0x8aff9a, 0xd0a0ff, 0xffb0d0, 0xa0ffff, 0xffc060, 0xc0c0ff].map((cc, i) => { const g = glow(cc, 2.2, 0.95, 1.8); g.userData = { a: i * 0.7, rr: 9 + (i % 3) * 2.5, h: 6 + i * 2.6 }; scene.add(g); return g; });
  const A = column(0xffe6b0, 2.2, 0.28, 1.1), E = column(0xffeed8, 2.0, 0.26, 1.1); A.root.position.set(-4, 0, 7); E.root.position.set(-2.4, 0, 7.4); scene.add(A.root, E.root);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: 0x1a2a22, roughness: 1 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  let sh = false;
  return (p, t) => {
    A.mat.uniforms.uTime.value = E.mat.uniforms.uTime.value = t; A.setOp(ease(sstep(0.04, 0.3, p))); E.setOp(ease(sstep(0.16, 0.42, p)));
    if (!sh && p > 0.06) { sh = true; c.sfx('shimmer'); }
    const k = ease(sstep(0.35, 0.8, p));
    tree.scale.setScalar(0.65 + k * 0.35); cm.emissiveIntensity = 0.5 + k * 0.7; tg.material.opacity = 0.1 + k * 0.3;
    worlds.forEach((g, i) => { const u = g.userData, a = u.a + t * 0.12 * (1 + (i % 3) * 0.3); g.position.set(Math.cos(a) * u.rr, u.h * (0.6 + k * 0.4), Math.sin(a) * u.rr); g.material.opacity = k * 0.95; });
    const a = p * 0.5 + 0.3;
    camera.position.set(Math.sin(a) * 52, 10 + p * 8, Math.cos(a) * 52); camera.lookAt(0, 14 + p * 3, 0);
  };
};
