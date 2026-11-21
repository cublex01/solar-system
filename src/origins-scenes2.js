// Genesis, day six, in four clear scenes: the animals, man formed from the dust, the Garden of Eden, and Eve.
// Figures are faceless silhouettes and God is only ever light.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, glow, cloud, unitDir, animal, glowMat, figure } from './origins-kit.js';
import { SCENE_BUILDERS as SCENES, sunSprite, landscape, tick } from './origins-scenes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const beamMesh = (r0, r1, h) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
const ringSet = (scene, x, y, z) => Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.1, z); scene.add(m); return m; });
const pulse = (rings, k0, p) => rings.forEach((m, i) => { const k = clamp((sstep(k0, 1, p) * 3 - i * 0.6) / 1.6, 0, 1); m.scale.setScalar(0.4 + k * 9); m.material.opacity = (1 - k) * 0.5 * (p > k0 ? 1 : 0); });

SCENES.animalsday = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { mount: 0.35, seed: 2, clearing: 16 });
  const sunS = sunSprite(w, scene), dir = V(-0.4, 0.4, -1); w.setSun(dir, 1, 0);
  const cols = [[0xb98a56, 1.1, 0.5], [0xd0c8b0, 1.0, 0.9], [0x8a6a44, 1.3, 0.4], [0xc8a070, 0.9, 0.55], [0xe0d8c0, 0.7, 0.3], [0x9a7048, 1.0, 0.5], [0xa8794a, 1.2, 0.6], [0xd8b888, 0.8, 0.4]];
  const an = cols.map(([cc, s, l], i) => { const a = animal(cc, s * 1.5, l); scene.add(a.root); const q = { a, ang: i / cols.length * 6.283 + 0.4, rr: 5 + (i % 3) * 3.2, at: 0.06 + i * 0.085, puff: glow(0xd8b878, 5, 0, 1.2) }; scene.add(q.puff); return q; });
  const beam = beamMesh(0.6, 6, 50); beam.position.y = 25; scene.add(beam);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.65);
    an.forEach((q) => {
      const k = ease(sstep(q.at, q.at + 0.14, p)), a = q.ang + t * 0.03;
      const x = Math.cos(a) * q.rr, z = Math.sin(a) * q.rr * 0.8 - 1, gy = w.terr.hf(x, z);
      q.a.root.visible = k > 0.01; q.a.root.position.set(x, gy - (1 - k) * 1.8, z); q.a.root.scale.setScalar(Math.max(k, 0.01));
      q.a.root.rotation.y = -a - Math.PI / 2; q.a.walk(t * k);
      q.puff.position.set(x, gy + 0.4, z); q.puff.material.opacity = Math.sin(clamp((p - q.at) / 0.12) * Math.PI) * 0.6;
    });
    if (!sh && p > 0.07) { sh = true; c.sfx('rumble'); }
    beam.material.opacity = Math.sin(sstep(0.55, 1, p) * Math.PI) * 0.12 + 0.03;
    const a = p * 0.7 + 0.4;
    camera.position.set(Math.sin(a) * 13, 7, Math.cos(a) * 13); camera.lookAt(0, 1.5, -1);
  };
};

// Genesis 2:7: formed from the dust of the ground, then the breath of life
SCENES.dustman = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { mount: 0.3, seed: 2, clearing: 16 });
  const sunS = sunSprite(w, scene), dir = V(0.3, 0.1, -1);
  const y0 = w.terr.hf(0, 0);
  w.setSun(dir, 0.85, 0);
  const clay = new THREE.MeshStandardMaterial({ color: 0x80502e, roughness: 0.95, transparent: true });
  const gm = glowMat(0xffd89a, 1.1); gm.uniforms.uOp.value = 0;
  const G = new THREE.Group(), fa = figure(clay, 1.8), fb = figure(gm, 1.8);
  G.add(fa.root, fb.root); G.position.set(0, y0, 0); scene.add(G);
  const r = rng(211), N = 1100;
  const dust = cloud(N, () => {}, { size: 0.12, color: 0xc29058, op: 0.9 });
  const dd = Array.from({ length: N }, (_, i) => { const v = {}; unitDir(r, v); return { x: v.x * (3 + r() * 6), y: Math.abs(v.y) * 5 + 0.2, z: v.z * (3 + r() * 6) - 1, a: r() * 6.28, f: i / N }; });
  scene.add(dust);
  const beam = beamMesh(0.25, 2.2, 30); beam.position.set(0, y0 + 15, -1.6); scene.add(beam);
  const breath = glow(0xfff2cc, 3, 0, 1.6), aura = glow(0xffd070, 10, 0, 1.1); scene.add(breath, aura);
  const rings = ringSet(scene, 0, y0, -0.5);
  let s1 = false, s2 = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.4);
    // 1. dust gathers into the shape of a man lying on the ground
    const gather = ease(sstep(0.04, 0.3, p));
    const pos = dust.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      const d = dd[i], a = d.a + t * (1.4 - gather);
      const tx = Math.sin(d.f * 40) * 0.25, tz = -d.f * 1.85, ty = 0.22 + Math.abs(Math.sin(d.f * 25)) * 0.12;
      pos.setXYZ(i, lerp(d.x * Math.cos(a * 0.3) + Math.sin(a) * 0.6, tx, gather), y0 + lerp(d.y, ty, gather), lerp(d.z + Math.cos(a) * 0.6, tz, gather));
    }
    pos.needsUpdate = true;
    dust.material.opacity = 0.9 * (1 - sstep(0.3, 0.42, p));
    // 2. a figure of clay lies on the earth; 3. the breath of life turns clay to golden light
    const cl = sstep(0.26, 0.4, p), br = sstep(0.42, 0.62, p), turn = ease(sstep(0.5, 0.78, p));
    if (!s1 && p > 0.42) { s1 = true; c.sfx('shimmer'); }
    beam.material.opacity = Math.sin(clamp((p - 0.4) / 0.4) * Math.PI) * 0.28;
    breath.position.set(0, y0 + 0.5, -1.55); breath.material.opacity = Math.sin(clamp((p - 0.42) / 0.3) * Math.PI) * 0.9; breath.scale.setScalar(2 + br * 2);
    clay.opacity = cl * (1 - turn); gm.uniforms.uOp.value = turn; fa.root.visible = clay.opacity > 0.01; fb.root.visible = turn > 0.01;
    // 4. he sits up, then stands, alive
    const up = ease(sstep(0.74, 0.97, p));
    G.rotation.x = -Math.PI / 2 * (1 - up); G.position.y = y0 + 0.2 * (1 - up) + 0.02;
    const bend = -0.45 * Math.sin(up * Math.PI);
    fa.upper.rotation.x = fb.upper.rotation.x = bend;
    const arm = 0.1 + 0.3 * Math.sin(up * Math.PI);
    [fa, fb].forEach((f) => { f.armL.rotation.z = arm; f.armR.rotation.z = -arm; });
    if (!s2 && p > 0.8) { s2 = true; c.sfx('shimmer'); }
    aura.position.set(0, y0 + 1.1, 0); aura.material.opacity = turn * 0.5 * (0.85 + 0.15 * Math.sin(t * 2));
    pulse(rings, 0.78, p);
    const a = 0.55 + p * 0.5, rd = 5.5 + up * 2;
    camera.position.set(Math.sin(a) * rd, y0 + 1.6 + up * 0.6, -0.9 + Math.cos(a) * rd); camera.lookAt(0, y0 + 0.6 + up * 0.9, -0.9 * (1 - up));
  };
};

// Genesis 2:8-17: the garden, its rivers and its two trees
SCENES.garden = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { mount: 0.35, seed: 2, clearing: 15 });
  const sunS = sunSprite(w, scene), dir = V(-0.4, 0.38, -1);
  w.setSun(dir, 1, 0);
  const y0 = w.terr.hf(0, 0);
  const mkTree = (x, z, crownCol, emis, gl, s) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 1 })); trunk.position.y = 1.7; t.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 2), new THREE.MeshStandardMaterial({ color: crownCol, emissive: emis, emissiveIntensity: 1.1, roughness: 0.8 })); crown.position.y = 4.6; t.add(crown);
    const g = glow(gl, 16, 0.5, 1.3); g.position.y = 4.6; t.add(g);
    t.position.set(x, w.terr.hf(x, z), z); t.scale.setScalar(s); scene.add(t);
    return { t, crown };
  };
  const life = mkTree(-1.5, -7, 0xffd070, 0xc8841a, 0xffd070, 1.1);  // the tree of life
  const know = mkTree(9, -3, 0x4a8a4a, 0x7a2a2a, 0xff8a70, 0.8);     // the tree of the knowledge of good and evil
  const rivers = [];
  for (let k = 0; k < 4; k++) {
    const pts = [], ang = k * 1.57 + 0.5;
    for (let i = 0; i <= 50; i++) { const d = i / 50 * 34, a = ang + Math.sin(d * 0.18 + k) * 0.25, x = -1.5 + Math.cos(a) * d, z = -7 + Math.sin(a) * d; pts.push(x, w.terr.hf(x, z) + 0.15, z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8ad8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending })));
    const ln = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8ad8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending }));
    ln.position.y = 0.04; scene.add(ln); rivers.push(ln);
  }
  const r = rng(221), sp = cloud(160, () => {}, { size: 0.12, color: 0xffe0a0 }); life.t.add(sp);
  const sd = Array.from({ length: 160 }, () => ({ o: r(), a: r() * 6.28, rr: r() * 2.6, sp: 0.2 + r() * 0.3 }));
  const an = [[0xb98a56, 1.1, 0.5], [0xd0c8b0, 1.0, 0.9], [0x8a6a44, 1.3, 0.4], [0xc8a070, 0.9, 0.55], [0xe0d8c0, 0.7, 0.3]].map(([cc, s, l], i) => { const a = animal(cc, s * 1.4, l); scene.add(a.root); return { a, ph: i * 1.3, rr: 8 + i * 1.6, sp: 0.03 + i * 0.006 }; });
  const gmat = glowMat(0xffd89a, 1.1), adam = figure(gmat, 1.85); scene.add(adam.root);
  const beam = beamMesh(0.4, 3, 40); beam.material.opacity = 0.08; beam.position.set(-1.5, y0 + 20, -7); scene.add(beam);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.65);
    life.t.scale.setScalar((0.4 + ease(sstep(0, 0.25, p)) * 0.7)); know.t.scale.setScalar(0.3 + ease(sstep(0.2, 0.5, p)) * 0.5);
    life.crown.material.emissiveIntensity = 1 + Math.sin(t * 1.4) * 0.25; know.crown.material.emissiveIntensity = 0.7 + Math.sin(t * 1.1 + 1) * 0.2;
    if (!sh && p > 0.05) { sh = true; c.sfx('shimmer'); }
    const spp = sp.geometry.attributes.position;
    for (let i = 0; i < 160; i++) { const d = sd[i], k = (d.o + t * d.sp) % 1; spp.setXYZ(i, Math.cos(d.a + t * 0.2) * d.rr, 3 + k * 5, Math.sin(d.a + t * 0.2) * d.rr); }
    spp.needsUpdate = true;
    rivers.forEach((ln) => { ln.material.opacity = 0.5 + 0.5 * sstep(0.1, 0.5, p); });
    an.forEach((q) => { const a = q.ph + t * q.sp, x = Math.cos(a) * q.rr, z = Math.sin(a) * q.rr * 0.8 - 2; q.a.root.position.set(x, w.terr.hf(x, z), z); q.a.root.rotation.y = -a - Math.PI / 2; q.a.walk(t); });
    // Adam walks the garden, tending it
    const aa = t * 0.12 + 1, ax = Math.cos(aa) * 5, az = Math.sin(aa) * 4 - 1;
    adam.root.position.set(ax, w.terr.hf(ax, az), az); adam.root.rotation.y = -aa - 0.2;
    adam.legL.rotation.x = Math.sin(t * 1.6) * 0.35; adam.legR.rotation.x = -Math.sin(t * 1.6) * 0.35; adam.armL.rotation.z = 0.1; adam.armR.rotation.z = -0.1;
    gmat.uniforms.uOp.value = ease(sstep(0.04, 0.22, p));
    const a = p * 0.5 + 0.2;
    camera.position.set(Math.sin(a) * 11, y0 + 4.4, Math.cos(a) * 11 + 2); camera.lookAt(-1, y0 + 2.2, -4);
  };
};

// Genesis 2:21-23: a deep sleep, and a companion
SCENES.eve = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { mount: 0.35, seed: 2, clearing: 15 });
  const sunS = sunSprite(w, scene), dir = V(0.5, 0.2, -1);
  const y0 = w.terr.hf(0, 0);
  w.setSun(dir, 0.7, 0);
  const gA = glowMat(0xffd89a, 1.1), gE = glowMat(0xffe4d0, 1.1); gE.uniforms.uOp.value = 0;
  const adam = figure(gA, 1.85), eve = figure(gE, 1.7);
  scene.add(adam.root, eve.root); eve.root.visible = false;
  const rib = glow(0xfff0c8, 1.4, 0, 2); scene.add(rib);
  const trail = cloud(80, () => {}, { size: 0.14, color: 0xffe2a0 }); scene.add(trail);
  const beam = beamMesh(0.4, 3, 40); beam.position.set(0, y0 + 20, 0); scene.add(beam);
  const zz = glow(0xbfd0ff, 1.2, 0, 1.2); scene.add(zz);
  const rings = ringSet(scene, 0.2, y0, 0);
  let s1 = false, s2 = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.35);
    // Adam lies asleep, then wakes and stands
    const lie = ease(sstep(0, 0.14, p)) * (1 - ease(sstep(0.78, 0.96, p)));
    adam.root.rotation.x = -Math.PI / 2 * lie; adam.root.position.set(-1.2, y0 + 0.17 * lie, 0.9 * lie);
    adam.armL.rotation.z = 0.1; adam.armR.rotation.z = -0.1;
    // the light is drawn from his side and forms a companion
    const draw = ease(sstep(0.28, 0.52, p)), form = ease(sstep(0.5, 0.78, p));
    if (!s1 && p > 0.3) { s1 = true; c.sfx('shimmer'); }
    const from = V(-0.85, y0 + 0.5, 0.2), to = V(1.6, y0 + 1.0, 0.2);
    rib.position.copy(from).lerp(to, draw); rib.position.y += Math.sin(draw * Math.PI) * 1.4;
    rib.material.opacity = Math.sin(clamp((p - 0.26) / 0.34) * Math.PI) * 0.9; rib.scale.setScalar(1.2 + Math.sin(t * 6) * 0.15);
    const tp = trail.geometry.attributes.position;
    for (let i = 0; i < 80; i++) { const k = clamp(draw - i * 0.006, 0, 1); tp.setXYZ(i, lerp(from.x, to.x, k) + Math.sin(i + t * 3) * 0.08, y0 + 0.5 + k * 0.5 + Math.sin(k * Math.PI) * 1.4, 0.2 + Math.cos(i + t * 3) * 0.08); }
    tp.needsUpdate = true; trail.material.opacity = Math.sin(clamp((p - 0.28) / 0.3) * Math.PI);
    eve.root.visible = form > 0.01; gE.uniforms.uOp.value = form; eve.root.position.set(1.6, y0, 0.2); eve.root.rotation.y = -0.8;
    eve.armL.rotation.z = 0.1; eve.armR.rotation.z = -0.1;
    beam.material.opacity = Math.sin(clamp((p - 0.15) / 0.55) * Math.PI) * 0.16;
    zz.position.set(-1.2, y0 + 1.1, 0.9 * lie); zz.material.opacity = lie * 0.3 * (0.8 + 0.2 * Math.sin(t * 1.4));
    if (!s2 && p > 0.8) { s2 = true; c.sfx('shimmer'); }
    pulse(rings, 0.8, p);
    const a = -0.5 + p * 0.55;
    camera.position.set(0.2 + Math.sin(a) * 8, y0 + 2.2, Math.cos(a) * 8); camera.lookAt(0.2, y0 + 0.9, 0.2);
  };
};
