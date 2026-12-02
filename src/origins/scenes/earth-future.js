// Earth's future: six scenes of what scientists project for our planet, the Sun and the galaxy.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, raySprite, cloud, unitDir, planet, skin } from '../kit.js';
import { SCENE_BUILDERS as SCENES, sunSprite, landscape, tick } from './science-genesis-quran.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
function starfield(scene, n = 1500, R = 300) {
  const r = rng(7);
  const s = cloud(n, (i, o) => { unitDir(r, o); const k = R * (0.8 + r() * 0.2); o.x *= k; o.y *= k; o.z *= k; const b = 0.5 + r() * 0.8; o.r = b; o.g = b; o.b = b; }, { size: 2.2, vc: true });
  s.material.sizeAttenuation = false;
  scene.add(s);
}
function circleLine(rad, color, op, segs = 160) {
  const pts = [];
  for (let i = 0; i <= segs; i++) pts.push(Math.cos(i / segs * 6.283) * rad, 0, Math.sin(i / segs * 6.283) * rad);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending }));
}

// the Moon recedes (about 3.8 cm a year), so it slowly looks smaller
SCENES.moonaway = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene);
  const E = planet(1.7, { seed: 6, photo: 'earth' }); E.sun.set(-1, 0.25, 0.7); scene.add(E.root);
  const M = planet(0.46, { mode: 1, seed: 2, base: 0x9a9690, photo: 'moon' }); M.atm.visible = false; M.sun.set(-1, 0.25, 0.7); scene.add(M.root);
  const now = circleLine(5, 0x8aa0ff, 0.3), later = circleLine(5, 0xffc98a, 0.5); scene.add(now, later);
  const sun = glow(0xffe2b0, 40, 0.85, 1.4); sun.position.set(-70, 8, 30); scene.add(sun);
  const trail = cloud(60, () => {}, { size: 0.16, color: 0xffc98a, op: 0.6 }); scene.add(trail);
  let ang = 0, last = 0;
  return (p, t) => {
    const R = 5 + 8 * ease(p), w = 0.5 / Math.pow(R / 5, 1.5);
    ang += w * Math.max(t - last, 0); last = t;
    M.root.position.set(Math.cos(ang) * R, 0, Math.sin(ang) * R); M.mesh.rotation.y = ang;
    E.mesh.rotation.y = t * 0.18; E.u.uTime.value = t;
    later.scale.setScalar(R / 5); later.material.opacity = 0.15 + 0.4 * sstep(0.05, 0.4, p);
    const tp = trail.geometry.attributes.position;
    for (let i = 0; i < 60; i++) { const k = i / 60, a = ang - k * 0.45, rr = 5 + 8 * ease(clamp(p - k * 0.02)); tp.setXYZ(i, Math.cos(a) * rr, 0, Math.sin(a) * rr); }
    tp.needsUpdate = true;
    camera.position.set(Math.sin(p * 0.6) * 4, 11 + p * 4, 15 + p * 7); camera.lookAt(0, 0, 0);
  };
};

// a brighter Sun: the planet warms and the oceans begin to evaporate
SCENES.warmsun = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene);
  const E = planet(2.1, { seed: 6, photo: 'earth' }); E.sun.set(-1, 0.2, 0.6); E.u.uCloud.value = 0.5; scene.add(E.root);
  const sun = glow(0xfff0d0, 60, 1, 1.8), rays = raySprite(0xffe8b0, 150, 0.4); sun.position.set(-55, 6, 25); rays.position.copy(sun.position); scene.add(sun, rays);
  let sh = false;
  return (p, t) => {
    const k = ease(sstep(0.1, 0.95, p));
    sun.scale.setScalar(60 + k * 70); sun.material.color.copy(col(0xfff0d0)).lerp(col(0xffa860), k).multiplyScalar(1.8); rays.scale.setScalar(150 + k * 120); rays.material.rotation = t * 0.02; rays.material.opacity = 0.3 + k * 0.4;
    E.u.uOcean.value = 1 - sstep(0.35, 1, p) * 0.75; E.u.uGreen.value = 1 - sstep(0.4, 1, p) * 0.7; E.u.uCloud.value = 0.5 + sstep(0.3, 0.9, p) * 0.45; E.u.uDust.value = sstep(0.6, 1, p) * 0.25;
    E.atm.material.uniforms.uColor.value.set(0.37, 0.64, 1).lerp(C(0xff9a50), k);
    if (!sh && p > 0.4) { sh = true; c.sfx('rumble'); }
    E.mesh.rotation.y = 1 + t * 0.07; E.u.uTime.value = t;
    camera.position.set(Math.sin(p * 0.5 + 0.3) * 3, 1.2, 9.5 - p * 1.2); camera.lookAt(0, 0, 0);
  };
};

// the last oceans: the sea retreats, the land turns to desert under a huge Sun
SCENES.dryearth = (c) => {
  const { scene, camera } = c;
  const { w, F } = landscape(c, { mount: 0.8, seed: 3 });
  const sunS = sunSprite(w, scene), dir = V(-0.35, 0.22, -1);
  const shimmer = glow(0xffa860, 26, 0, 1.3); scene.add(shimmer);
  const dust = cloud(180, (i, o) => { const r = rng(i + 4); o.x = (r() - 0.5) * 60; o.y = 1 + r() * 8; o.z = (r() - 0.5) * 50 - 6; }, { size: 0.35, color: 0xd8a070, op: 0.25 });
  const db = Float32Array.from(dust.geometry.attributes.position.array); scene.add(dust);
  let sh = false;
  return (p, t) => {
    w.setSun(dir, 0.8, 0);
    w.sky.u.uTop.value.lerp(col(0x7a3a2a), p * 0.7); w.sky.u.uMid.value.lerp(col(0xff9a58), 0.35 + p * 0.55);
    w.sky.u.uBot.value.copy(w.sky.u.uMid.value).multiplyScalar(0.6); w.water.u.uHaze.value.copy(w.sky.u.uMid.value); w.water.u.uSky.value.copy(w.sky.u.uMid.value);
    w.scene = null;
    scene.fog.color.copy(w.sky.u.uMid.value);
    w.sky.mesh.position.copy(camera.position); w.sky.u.uTime.value = t; w.water.u.uTime.value = t; w.water.u.uCam.value.copy(camera.position);
    sunS.g.scale.setScalar(1.4 + p * 1.8); sunS.place(dir, 1);
    w.terr.setGreen(1 - sstep(0, 0.6, p)); F.setGrow(1 - sstep(0.1, 0.75, p));
    w.water.mesh.position.y = -7.5 * ease(sstep(0.05, 0.95, p)); w.terr.mesh.scale.y = 1;
    if (!sh && p > 0.3) { sh = true; c.sfx('rumble'); }
    shimmer.position.set(0, 3, -30); shimmer.material.opacity = 0.2 + 0.2 * p;
    const dp = dust.geometry.attributes.position; for (let i = 0; i < 180; i++) dp.setXYZ(i, db[i * 3] + ((t * 1.2 + i) % 12) - 6, db[i * 3 + 1] + Math.sin(t + i) * 0.4, db[i * 3 + 2]); dp.needsUpdate = true; dust.material.opacity = 0.1 + 0.3 * p;
    camera.position.set(Math.sin(p * 0.7) * 6, 9 - p * 2, 24); camera.lookAt(-6, 5, -30);
  };
};

function spiralCloud(n, seed, size, tint) {
  const r = rng(seed), g = new THREE.Group();
  g.add(cloud(n, (i, o) => { const rr = Math.pow(r(), 0.7) * 9, th = rr * 0.85 + (i % 2) * Math.PI + (r() - 0.5) * (0.5 + rr * 0.06); o.x = Math.cos(th) * rr; o.z = Math.sin(th) * rr; o.y = (r() - 0.5) * 0.7 * (1 - rr / 11); const k = Math.min(1, rr / 9); o.r = lerp(1, tint[0], k); o.g = lerp(0.85, tint[1], k); o.b = lerp(0.55, tint[2], k); }, { size, vc: true }));
  g.add(glow(0xfff0c8, 5, 0.9, 1.3));
  return g;
}
SCENES.andromeda = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x01010a); starfield(scene, 900, 300);
  const A = spiralCloud(6000, 31, 0.13, [0.5, 0.65, 1]), B = spiralCloud(6000, 77, 0.13, [1, 0.6, 0.5]);
  A.scale.setScalar(0.9); B.scale.setScalar(0.8);
  A.rotation.set(0.9, 0, 0.3); B.rotation.set(-0.5, 0, -0.4);
  scene.add(A, B);
  const merge = glow(0xffe0b0, 1, 0, 2); scene.add(merge);
  let sh = false;
  return (p, t) => {
    const k = ease(sstep(0.05, 0.9, p));
    A.position.set(lerp(-17, -1.5, k), lerp(0, 0.5, k), lerp(0, 0, k)); B.position.set(lerp(18, 1.5, k), lerp(3, -0.5, k), lerp(-8, 0, k));
    A.rotation.y = t * 0.1; B.rotation.y = -t * 0.12;
    merge.scale.setScalar(4 + 10 * sstep(0.7, 1, p)); merge.material.opacity = 0.7 * sstep(0.65, 1, p);
    if (!sh && p > 0.62) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.9) * 8, 9 - p * 2, 26 - p * 4); camera.lookAt(0, 0, -2);
  };
};

// the red giant: the Sun swells and swallows the inner planets
SCENES.redgiant = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010104); starfield(scene);
  const S = planet(1, { mode: 1, seed: 5, base: 0xff7a30, photo: 'sun' }); S.u.uLava.value = 1; S.atm.visible = false; S.sun.set(0, 0, 1); scene.add(S.root);
  const halo = glow(0xff5a20, 1, 0.8, 1.4), corona = glow(0xff9a50, 1, 0.5, 1.2); scene.add(halo, corona);
  const lamp = new THREE.PointLight(0xff8a50, 0, 200, 1.1); scene.add(lamp);
  const planets = [[6, 0.35, 0x9a8a7a, 0.9], [9, 0.55, 0xd8b890, 0.7], [13, 0.6, 0x3a7ad0, 0.55]].map(([rr, s, cc, w], i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 24, 16), new THREE.MeshStandardMaterial({ color: cc, roughness: 0.9, emissive: 0x000000 })); scene.add(m); skin(m, ['mercury', 'venus', 'earth'][i]); const ln = circleLine(rr, 0x8aa0ff, 0.18); scene.add(ln); return { m, rr, w, a: i * 2.1 }; });
  let boomed = false;
  return (p, t) => {
    const R = 1 + 11.2 * Math.pow(ease(sstep(0.08, 0.92, p)), 1.3);
    S.root.scale.setScalar(R); S.mesh.rotation.y = t * 0.06; S.u.uTime.value = t;
    halo.scale.setScalar(R * 3.4); corona.scale.setScalar(R * 2.3); halo.material.opacity = 0.35 + 0.1 * Math.sin(t * 1.3);
    lamp.intensity = 70 + R * 12;
    planets.forEach((q, i) => {
      const a = q.a + t * q.w * 0.35; q.m.position.set(Math.cos(a) * q.rr, 0, Math.sin(a) * q.rr);
      const gone = R > q.rr - 0.2; q.m.visible = !gone;
      const heat = clamp((R - q.rr * 0.5) / (q.rr * 0.6)); q.m.material.emissive.setRGB(heat * 0.9, heat * 0.2, 0);
      if (!q.engulfed && gone) { q.engulfed = true; c.sfx('boom'); }
    });
    camera.position.set(Math.sin(p * 0.8) * 8, 8 + R * 0.5, 22 + R * 1.6); camera.lookAt(0, 0, 0);
  };
};

// a quiet end: a glowing shell of gas and a small white dwarf
SCENES.whitedwarf = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene);
  const r = rng(91), N = 7000, base = [];
  const shell = cloud(N, (i, o) => {
    const kind = i % 3, v = {}; unitDir(r, v);
    let x = v.x, y = v.y, z = v.z, f = 1;
    if (kind === 1) { f = 0.62; y *= 1.5; }
    if (kind === 2) { const a = r() * 6.283; x = Math.cos(a); z = Math.sin(a); y = (r() - 0.5) * 0.25; f = 0.9; }
    base.push({ x: x * f, y: y * f, z: z * f, w: 0.6 + r() * 0.6 });
    const m = r(); o.x = o.y = o.z = 0;
    if (kind === 0) { o.r = 0.2 + m * 0.3; o.g = 0.7; o.b = 0.9; } else if (kind === 1) { o.r = 0.9; o.g = 0.3 + m * 0.3; o.b = 0.6; } else { o.r = 1; o.g = 0.6; o.b = 0.3; }
  }, { size: 0.22, vc: true, op: 0.8 });
  scene.add(shell);
  const core = glow(0xcfe4ff, 2.4, 1, 2.2), rays = raySprite(0xbfd8ff, 8, 0.6); scene.add(core, rays);
  const red = glow(0xff5a20, 30, 0.6, 1.2); scene.add(red);
  const pos = shell.geometry.attributes.position;
  let sh = false;
  return (p, t) => {
    const k = ease(sstep(0.04, 1, p)), R = 1 + 16 * k;
    for (let i = 0; i < N; i++) { const b = base[i]; pos.setXYZ(i, b.x * R * b.w, b.y * R * b.w, b.z * R * b.w); }
    pos.needsUpdate = true;
    red.material.opacity = 0.6 * (1 - sstep(0.05, 0.45, p)); red.scale.setScalar(30 * (1 - sstep(0, 0.5, p)) + 4);
    core.scale.setScalar(2.2 + sstep(0.25, 0.6, p) * 1.4 + Math.sin(t * 2) * 0.1); rays.scale.setScalar(8 + 6 * sstep(0.3, 0.8, p)); rays.material.rotation = t * 0.05; rays.material.opacity = 0.2 + 0.5 * sstep(0.3, 0.8, p);
    shell.material.opacity = 0.8 * (1 - sstep(0.8, 1, p) * 0.4);
    if (!sh && p > 0.35) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.9) * 10, 4 + p * 3, 24 + p * 5); camera.lookAt(0, 0, 0);
  };
};
