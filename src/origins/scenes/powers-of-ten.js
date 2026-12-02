// Powers of Ten: six scenes that zoom out from a world to the cosmic web, then in to an atom. Sizes are real, the pictures schematic.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, cloud, unitDir, planet } from '../kit.js';
import { SCENE_BUILDERS as SCENES } from './science-genesis-quran.js';
import { starfield } from './missions-apollo-voyager-cassini.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (n) => String(n).split('').map((ch) => SUP[ch] ?? ch).join('');
// the on-screen scale readout: how wide the view is right now, as a power of ten
const readout = (c, e) => c.label(`View width: about 10${sup(Math.round(e))} metres`);
const camAt = (camera, d, el = 0.35, az = 0) => { camera.position.set(Math.sin(az) * d, d * el, Math.cos(az) * d); camera.lookAt(0, 0, 0); };
const wide = (camera) => (camera.aspect < 1 ? 1.7 : 1);

SCENES.scEarth = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 600);
  const d = new THREE.DirectionalLight(0xfff4e0, 3); d.position.set(-30, 10, 20); scene.add(d, new THREE.AmbientLight(0x202838, 0.5));
  const E = planet(1, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.3, 0.6); scene.add(E.root);
  const Mo = planet(0.27, { mode: 1, seed: 2, base: 0x9a9690, photo: 'moon' }); Mo.atm.visible = false; Mo.sun.set(-1, 0.3, 0.6); scene.add(Mo.root);
  const pts = []; for (let i = 0; i <= 200; i++) pts.push(Math.cos(i / 200 * 6.283) * 30, 0, Math.sin(i / 200 * 6.283) * 30);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const orbit = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8aa0ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending })); scene.add(orbit);
  return (p, t) => {
    E.mesh.rotation.y = t * 0.1; E.u.uTime.value = t;
    const a = 1.2 + t * 0.02; Mo.root.position.set(Math.cos(a) * 30, 0, Math.sin(a) * 30);
    const dist = Math.pow(10, lerp(0.7, 2.0, ease(p))) * wide(camera); camAt(camera, dist, 0.4, 0.5);
    readout(c, lerp(7, 8.6, ease(p)));
  };
};

SCENES.scSolar = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 900);
  const sun = glow(0xffe2b0, 3, 1, 2.2), halo = glow(0xffb060, 9, 0.5, 1.4); scene.add(sun, halo);
  const P = [['Mercury', 3.9, 0x9a8a7a, 0.7], ['Venus', 7.2, 0xe0c090, 0.9], ['Earth', 10, 0x4a8aff, 0.9], ['Mars', 15.2, 0xff7a4a, 0.8], ['Jupiter', 52, 0xe8b888, 1.8], ['Saturn', 95, 0xe8d49a, 1.6], ['Uranus', 192, 0x9ae8f0, 1.3], ['Neptune', 301, 0x5a7aff, 1.3]];
  const dots = P.map(([n, rr, cc, s], i) => { const pts = []; for (let k = 0; k <= 200; k++) pts.push(Math.cos(k / 200 * 6.283) * rr, 0, Math.sin(k / 200 * 6.283) * rr); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x6a80d8, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending }))); const dot = glow(cc, s * 3, 0.95, 1.6); scene.add(dot); return { dot, rr, w: 1 / Math.pow(rr, 1.5), a: i * 1.7 }; });
  return (p, t) => {
    dots.forEach((q) => { const a = q.a + t * q.w * 12; q.dot.position.set(Math.cos(a) * q.rr, 0, Math.sin(a) * q.rr); });
    const k = ease(p); const dist = Math.pow(10, lerp(1.0, 2.75, k)) * wide(camera);
    sun.scale.setScalar(3 + dist * 0.01); halo.scale.setScalar(9 + dist * 0.03);
    dots.forEach((q) => { q.dot.scale.setScalar(Math.max(q.dot.scale.x * 0 + 1, 1) * (1 + dist * 0.02)); });
    camAt(camera, dist, 0.55, 0.3 + p * 0.5);
    readout(c, lerp(11, 13, k));
  };
};

SCENES.scStars = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x01010a);
  const r = rng(71);
  const field = cloud(420, (i, o) => { unitDir(r, o); const k = 3 + Math.pow(r(), 0.7) * 37; o.x *= k; o.y *= k * 0.8; o.z *= k; const m = 0.5 + r() * 0.5; o.r = m; o.g = m * (0.8 + r() * 0.2); o.b = lerp(1, 0.6, r()) * m; }, { size: 1.3, vc: true, op: 0.95 });
  scene.add(field);
  const sun = glow(0xffe2b0, 3, 1, 2.2); scene.add(sun);
  const pts = []; for (let i = 0; i <= 120; i++) pts.push(Math.cos(i / 120 * 6.283) * 40, 0, Math.sin(i / 120 * 6.283) * 40);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const ring = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8aa0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending })); scene.add(ring);
  const prox = glow(0xff8a60, 2.6, 0.95, 1.8); prox.position.set(14, 3, -10); scene.add(prox);
  const link = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), prox.position]), new THREE.LineBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending })); scene.add(link);
  return (p, t) => {
    const k = ease(p), dist = Math.pow(10, lerp(1.0, 2.0, k)) * wide(camera);
    sun.scale.setScalar(2 + dist * 0.04); prox.scale.setScalar(1 + dist * 0.025);
    field.material.size = 1.3 + dist * 0.02; field.rotation.y = t * 0.01;
    camAt(camera, dist, 0.45, 0.4 + p * 0.5);
    readout(c, lerp(16.4, 17.6, k));
  };
};

SCENES.scGalaxy = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x01010a); starfield(scene, 600, 900);
  const r = rng(13), N = 14000;
  const gal = cloud(N, (i, o) => { const rr = Math.pow(r(), 0.75) * 50, th = rr * 0.17 + (i % 2) * Math.PI + (r() - 0.5) * (0.35 + rr * 0.012); o.x = Math.cos(th) * rr; o.z = Math.sin(th) * rr; o.y = (r() - 0.5) * 1.6 * (1 - rr / 70); const k = Math.min(1, rr / 50); o.r = lerp(1, 0.5, k); o.g = lerp(0.85, 0.65, k); o.b = lerp(0.55, 1, k); }, { size: 0.28, vc: true, op: 0.9 });
  const bulge = glow(0xfff0c8, 26, 0.9, 1.6);
  const root = new THREE.Group(); root.add(gal, bulge); root.rotation.x = 0.95; scene.add(root);
  const marker = glow(0xffe2b0, 3, 1, 2.2); marker.position.set(13, 0, 0); root.add(marker);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.5, 48), new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.copy(marker.position); root.add(ring);
  return (p, t) => {
    root.rotation.y = t * 0.02;
    const k = ease(p), dist = Math.pow(10, lerp(1.4, 2.3, k)) * wide(camera);
    marker.scale.setScalar(2 + dist * 0.03); ring.scale.setScalar(0.6 + dist * 0.015);
    gal.material.size = 0.28 + dist * 0.004;
    camAt(camera, dist, 0.5, 0.2);
    readout(c, lerp(20.4, 21.5, k));
  };
};

SCENES.scWeb = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x01010a);
  const r = rng(91), nodes = [];
  for (let i = 0; i < 90; i++) nodes.push(V((r() - 0.5) * 140, (r() - 0.5) * 90, (r() - 0.5) * 140));
  const edges = []; nodes.forEach((a, i) => { nodes.map((b, j) => ({ j, d: a.distanceTo(b) })).filter((e) => e.j !== i).sort((x, y) => x.d - y.d).slice(0, 2).forEach((e) => edges.push([i, e.j])); });
  const lp = []; edges.forEach(([i, j]) => lp.push(nodes[i].x, nodes[i].y, nodes[i].z, nodes[j].x, nodes[j].y, nodes[j].z));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3050c8, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })));
  const gal = cloud(edges.length * 40, (i, o) => { const e = edges[(i / 40) | 0], k = r(), a = nodes[e[0]], b = nodes[e[1]]; o.x = lerp(a.x, b.x, k) + (r() - 0.5) * 3; o.y = lerp(a.y, b.y, k) + (r() - 0.5) * 3; o.z = lerp(a.z, b.z, k) + (r() - 0.5) * 3; const m = 0.4 + r() * 0.6; o.r = m; o.g = m * 0.85; o.b = m * (0.7 + r() * 0.3); }, { size: 0.6, vc: true, op: 0.9 });
  scene.add(gal);
  const clusters = nodes.map((n) => { const g = glow(0xffe0b0, 4, 0.7, 1.4); g.position.copy(n); scene.add(g); return g; });
  return (p, t) => {
    const k = ease(p), dist = Math.pow(10, lerp(1.4, 2.5, k)) * wide(camera);
    clusters.forEach((g) => g.scale.setScalar(2 + dist * 0.03)); gal.material.size = 0.6 + dist * 0.008;
    camAt(camera, dist, 0.35, t * 0.04);
    readout(c, lerp(24, 26.4, k));
  };
};

// zoom in: the atom
SCENES.scAtom = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208);
  scene.add(new THREE.HemisphereLight(0xaac8ff, 0x201828, 0.8)); const d = new THREE.DirectionalLight(0xfff4e0, 2.4); d.position.set(10, 14, 12); scene.add(d);
  const nuc = new THREE.Group(); const r = rng(5);
  for (let i = 0; i < 10; i++) { const v = {}; unitDir(r, v); const k = Math.pow(r(), 0.6) * 0.5; const m = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xe05a4a : 0x9aa0b4, roughness: 0.4, emissive: i % 2 ? 0x3a0a08 : 0x14161c })); m.position.set(v.x * k, v.y * k, v.z * k); nuc.add(m); }
  scene.add(nuc);
  const core = glow(0xff9a6a, 3, 0.6, 1.5); scene.add(core);
  const N = 2600, base = [];
  const cloudP = cloud(N, (i, o) => { unitDir(r, o); const rr = 4 + Math.pow(r(), 1.6) * 40; base.push({ x: o.x, y: o.y, z: o.z, rr, w: 0.3 + r() * 0.6 }); o.x = o.y = o.z = 0; }, { size: 0.35, color: 0x7ab8ff, op: 0.75 });
  scene.add(cloudP);
  const pos = cloudP.geometry.attributes.position;
  return (p, t) => {
    nuc.rotation.y = t * 0.3;
    for (let i = 0; i < N; i++) { const b = base[i], a = t * b.w; pos.setXYZ(i, (b.x * Math.cos(a) - b.z * Math.sin(a)) * b.rr, b.y * b.rr, (b.x * Math.sin(a) + b.z * Math.cos(a)) * b.rr); }
    pos.needsUpdate = true;
    const k = ease(p), dist = Math.pow(10, lerp(2.0, 0.65, k)) * wide(camera);
    core.scale.setScalar(3 + Math.sin(t * 2) * 0.2);
    camAt(camera, dist, 0.2, 0.3 + p * 0.5);
    readout(c, lerp(-9, -14, k));
  };
};
