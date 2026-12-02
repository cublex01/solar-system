// More space missions: Mars rovers, New Horizons, the James Webb Space Telescope and Artemis. Schematic, not to scale.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, raySprite, puff, cloud, unitDir, skyDome, sea, planet, fbm2, figure } from '../kit.js';
import { SCENE_BUILDERS as SCENES } from './science-genesis-quran.js';
import { gasGiant, probe, lunarTerrain, lander, starfield } from './missions-apollo-voyager-cassini.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const sunLight = (scene, k = 2.6, pos = [-30, 12, 18]) => { const d = new THREE.DirectionalLight(0xfff4e0, k); d.position.set(...pos); scene.add(d, new THREE.AmbientLight(0x202838, 0.5)); return d; };
const MARS = 0xc2663a;

function rover(scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0xd8d8dc, roughness: 0.5, metalness: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: 0x25272c, roughness: 0.8 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 1.7), body); b.position.y = 1.4; g.add(b);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), body); mast.position.set(0.9, 2.5, 0); g.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.7), dark); head.position.set(0.9, 3.4, 0); g.add(head);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 5), body); arm.rotation.z = Math.PI / 2.3; arm.position.set(1.7, 1.2, 0.6); g.add(arm);
  const wheels = [];
  for (const [x, z] of [[1.0, 1.1], [0, 1.2], [-1.0, 1.1], [1.0, -1.1], [0, -1.2], [-1.0, -1.1]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 14), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.45, z); g.add(w); wheels.push(w); }
  g.userData.wheels = wheels;
  g.scale.setScalar(scale);
  return g;
}
const marsSky = (scene, camera, tint = 0xe8b078) => { const s = skyDome(); s.u.uTop.value.copy(C(0x7a5a4a)); s.u.uMid.value.copy(C(tint)); s.u.uBot.value.copy(C(tint)).multiplyScalar(0.6); s.u.uSunCol.value.copy(col(0xcfe0ff)); s.u.uSunDir.value.set(0.4, 0.35, -1); scene.add(s.mesh); scene.fog = new THREE.FogExp2(tint, 0.009); return s; };

// ================= MARS =================
SCENES.marsEntry = (c) => {
  const { scene, camera } = c;
  const A = new THREE.Group(), B = new THREE.Group(); scene.add(A, B);
  scene.background = C(0x010208); A.add(starfield(A, 1400, 400)); sunLight(A, 3);
  const M = planet(7, { mode: 1, seed: 21, base: MARS, photo: 'mars' }); M.atm.visible = true; M.atm.material.uniforms.uColor.value.set(1, 0.55, 0.3); M.sun.set(-1, 0.4, 0.8); M.root.position.set(0, -6, -20); A.add(M.root);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.1, 16), new THREE.MeshStandardMaterial({ color: 0xb8b8c0, metalness: 0.5, roughness: 0.5 })); A.add(cap);
  const fire = glow(0xff9a40, 4, 0.9, 2.2), trail = cloud(90, () => {}, { size: 0.5, color: 0xff7a30, op: 0.7 }); A.add(fire, trail);
  // ground: the sky crane
  const L = lunarTerrain(3, 140, MARS); B.add(L.mesh); sunLight(B, 2.6, [20, 25, 10]);
  const sky = marsSky(B, camera); const gy = L.hf(0, 0);
  const rv = rover(1.1); B.add(rv);
  const crane = new THREE.Group(); const cb = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 3.4), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.5 })); crane.add(cb);
  const th = [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]].map(([x, z]) => { const g = glow(0xfff0c8, 2.2, 0.8, 2); g.position.set(x, -0.6, z); crane.add(g); return g; }); B.add(crane);
  const cables = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); B.add(l); return { l, x, z }; });
  const dust = cloud(200, () => {}, { size: 0.9, color: 0xd29a70, op: 0.4 }); B.add(dust);
  const r = rng(5), dd = Array.from({ length: 200 }, () => ({ a: r() * 6.283, rr: 1 + r() * 8, h: r() * 2, s: 0.5 + r() }));
  let sh = false;
  return (p, t) => {
    const space = p < 0.5; A.visible = space; B.visible = !space;
    c.veil(Math.sin(clamp((p - 0.45) / 0.1) * Math.PI) * 0.98 * (p > 0.45 && p < 0.55 ? 1 : 0));
    if (space) {
      const k = ease(p / 0.5), pos = V(lerp(-16, 2, k), lerp(12, 1.4, k), lerp(4, -12, k));
      cap.position.copy(pos); cap.rotation.z = 0.8 + k * 0.3; fire.position.copy(pos).add(V(-0.3, 0.3, 0)); fire.material.opacity = 0.2 + 0.8 * sstep(0.35, 0.8, k) * (0.8 + 0.2 * Math.sin(t * 25)); fire.scale.setScalar(2 + k * 4);
      const tp = trail.geometry.attributes.position; for (let i = 0; i < 90; i++) tp.setXYZ(i, pos.x - i * 0.35 * (1 - k * 0.3), pos.y + i * 0.2, pos.z + Math.sin(i) * 0.1); tp.needsUpdate = true; trail.material.opacity = 0.7 * sstep(0.3, 0.7, k);
      M.mesh.rotation.y = t * 0.02; M.u.uTime.value = t;
      camera.position.set(0, 2, 14); camera.lookAt(-2, 3, -8);
    } else {
      const k = (p - 0.5) / 0.5, d = ease(clamp(k / 0.85));
      sky.mesh.position.copy(camera.position); sky.u.uTime.value = t;
      const y = gy + 1.4 + (1 - d) * 40; crane.position.set(0, y + 6, -8); rv.position.set(0, y, -8); rv.rotation.y = Math.sin(t * 0.4) * 0.05;
      cables.forEach(({ l, x, z }) => { const len = 6, mid = V(x * 1.4, y + 3 + 0.5, -8 + z * 1.4); l.position.copy(mid); l.scale.y = len; });
      th.forEach((g) => { g.material.opacity = 0.9 * (0.8 + 0.2 * Math.sin(t * 40)); });
      const dk = sstep(0.55, 0.92, k) * (1 - sstep(0.95, 1, k) * 0.6), dp = dust.geometry.attributes.position;
      for (let i = 0; i < 200; i++) { const q = dd[i], rr = q.rr * (0.4 + dk * 1.6) + ((t * q.s) % 2); dp.setXYZ(i, Math.cos(q.a) * rr, gy + 0.4 + q.h * dk, -8 + Math.sin(q.a) * rr); }
      dp.needsUpdate = true; dust.material.opacity = dk * 0.45;
      if (!sh && k > 0.85) { sh = true; c.sfx('rumble'); }
      crane.position.y += (k > 0.88 ? (k - 0.88) * 120 : 0);
      camera.position.set(Math.sin(k * 0.6) * 6 - 4, gy + 5, 10); camera.lookAt(0, gy + 6 + (1 - d) * 8, -8);
    }
  };
};

SCENES.marsCuriosity = (c) => {
  const { scene, camera } = c;
  sunLight(scene, 2.8, [25, 22, 8]);
  const sky = marsSky(scene, camera);
  const L = lunarTerrain(14, 200, MARS); scene.add(L.mesh);
  // Mount Sharp: stacked, layered rock
  const sharp = new THREE.Group(); const cols = [0x9a5a3a, 0xb8744a, 0x8a4e32, 0xc48a5a, 0xa86a42, 0xd0a070];
  cols.forEach((cc, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(22 - i * 3.2, 25 - i * 3.2, 4.2, 28), new THREE.MeshStandardMaterial({ color: cc, roughness: 1 })); m.position.y = i * 4 + 2; sharp.add(m); });
  sharp.position.set(30, L.hf(30, -60) - 1, -80); scene.add(sharp);
  const rv = rover(1.3); scene.add(rv);
  const r = rng(8), dev = cloud(160, () => {}, { size: 0.8, color: 0xd29a70, op: 0.35 }); scene.add(dev);
  const dd = Array.from({ length: 160 }, () => ({ o: r(), a: r() * 6.28 }));
  let sh = false;
  return (p, t) => {
    sky.mesh.position.copy(camera.position); sky.u.uTime.value = t;
    const x = lerp(-18, 10, ease(p)), z = lerp(8, -22, ease(p)), y = L.hf(x, z);
    rv.position.set(x, y, z); rv.rotation.y = -Math.atan2(-14, 28) + Math.PI / 2 + 0.4; rv.userData.wheels.forEach((w) => { w.rotation.y = t * 1.8; });
    const dp = dev.geometry.attributes.position, cx = -28, cz = -30;
    for (let i = 0; i < 160; i++) { const q = dd[i], k = (q.o + t * 0.12) % 1; dp.setXYZ(i, cx + Math.cos(q.a + t * 2) * (0.5 + k * 3), L.hf(cx, cz) + k * 14, cz + Math.sin(q.a + t * 2) * (0.5 + k * 3)); }
    dp.needsUpdate = true;
    if (!sh && p > 0.1) { sh = true; c.sfx('shimmer'); }
    camera.position.set(x - 10, y + 5, z + 12); camera.lookAt(x + 4, y + 4 + p * 8, z - 12);
  };
};

SCENES.marsHeli = (c) => {
  const { scene, camera } = c;
  sunLight(scene, 2.8, [25, 22, 8]);
  const sky = marsSky(scene, camera);
  const L = lunarTerrain(5, 160, MARS); scene.add(L.mesh);
  const rv = rover(1.4), gy = L.hf(0, 0); rv.position.set(-5, L.hf(-5, 0), 0); rv.rotation.y = 0.4; scene.add(rv);
  const heli = new THREE.Group(), hb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: 0xe8e8ec, metalness: 0.4 })); heli.add(hb);
  const rotors = [0.55, 0.85].map((y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.02, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })); m.position.y = y; heli.add(m); const bl = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 0.12), new THREE.MeshStandardMaterial({ color: 0x222222 })); bl.position.y = y; heli.add(bl); return bl; });
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 4), new THREE.MeshStandardMaterial({ color: 0x888888 })); leg.position.y = -0.5; heli.add(leg);
  scene.add(heli);
  const tubes = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0xc8c8cc, emissive: 0x302000, metalness: 0.6 })); const x = 4 + i * 0.5, z = 3 + (i % 2) * 0.5; m.position.set(x, L.hf(x, z) + 0.15, z); m.rotation.z = Math.PI / 2; scene.add(m); return m; });
  const tg = tubes.map((m) => { const g = glow(0xffd890, 1.2, 0, 1.6); g.position.copy(m.position).add(V(0, 0.4, 0)); scene.add(g); return g; });
  const dust = cloud(120, () => {}, { size: 0.6, color: 0xd29a70, op: 0.4 }); scene.add(dust);
  const r = rng(9), dd = Array.from({ length: 120 }, () => ({ a: r() * 6.283, s: 0.5 + r() }));
  let sh = false;
  let rph = 0;
  return (p, t, dt) => {
    sky.mesh.position.copy(camera.position); sky.u.uTime.value = t;
    const hop = Math.sin(clamp((p - 0.12) / 0.5) * Math.PI), up = Math.pow(hop, 0.6) * 4.5, fly = sstep(0.12, 0.62, p);
    const hx = lerp(1, 14, fly), hz = Math.sin(fly * 3) * 2; heli.position.set(hx, L.hf(hx, hz) + 0.6 + up, hz); rph += dt * (48 * hop + 3); rotors.forEach((b, i) => { b.rotation.y = (i ? -1 : 1) * rph; });
    const dp = dust.geometry.attributes.position; for (let i = 0; i < 120; i++) { const q = dd[i], rr = 0.5 + ((t * q.s) % 1) * 5 * hop; dp.setXYZ(i, hx + Math.cos(q.a) * rr, L.hf(hx, hz) + 0.2, hz + Math.sin(q.a) * rr); } dp.needsUpdate = true; dust.material.opacity = 0.45 * hop;
    tg.forEach((g, i) => { g.material.opacity = sstep(0.62 + i * 0.05, 0.75 + i * 0.05, p) * 0.9; });
    if (!sh && p > 0.14) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.6) * 4 + 4, gy + 4, 16); camera.lookAt(5, gy + 2.5 + up * 0.4, 0);
  };
};

// ================= NEW HORIZONS =================
SCENES.nhLaunch = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1500, 400); sunLight(scene, 3);
  const E = planet(2.6, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.3, 0.6); E.root.position.set(-30, 0, 0); scene.add(E.root);
  const Mo = planet(0.7, { mode: 1, seed: 2, base: 0x9a9690, photo: 'moon' }); Mo.atm.visible = false; Mo.sun.set(-1, 0.3, 0.6); Mo.root.position.set(-18, 1, -4); scene.add(Mo.root);
  const J = gasGiant(6, ['#d9b48a', '#f4e2c4', '#b8825a', '#e9cfa6', '#c89a70'], 3, 'rgba(190,70,40,0.85)', 'jupiter'); J.g.position.set(8, 0, -6); scene.add(J.g);
  const P = planet(0.7, { mode: 1, seed: 33, base: 0xc8a888 }); P.atm.visible = false; P.sun.set(-1, 0.3, 0.6); P.root.position.set(34, 2, 2); scene.add(P.root);
  const path = new THREE.CatmullRomCurve3([V(-27, 1, 0), V(-14, 2.4, 2), V(0, 3.6, 3.5), V(10, 6.6, 3.4), V(18, 6.4, 0), V(28, 3.6, 0.5), V(34, 2.2, 1)]);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getPoints(200)), new THREE.LineBasicMaterial({ color: 0xd8c8a8, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending })); scene.add(line);
  const ship = probe(0.35); scene.add(ship);
  const trail = cloud(80, () => {}, { size: 0.2, color: 0xffd890, op: 0.7 }); scene.add(trail);
  let sh = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.08; E.u.uTime.value = t; J.mesh.rotation.y = t * 0.05;
    const u = clamp(p * 0.98 + 0.01), pt = path.getPoint(u); ship.position.copy(pt); ship.lookAt(path.getPoint(clamp(u + 0.01))); ship.rotateY(Math.PI / 2);
    const tp = trail.geometry.attributes.position; for (let i = 0; i < 80; i++) { const q = path.getPoint(clamp(u - i * 0.004)); tp.setXYZ(i, q.x, q.y, q.z); } tp.needsUpdate = true;
    if (!sh && p > 0.02) { sh = true; c.sfx('shimmer'); }
    const ax = lerp(-24, 18, ease(p)), zk = camera.aspect < 1 ? 1.7 : 1;
    camera.position.set(ax * 0.5 + 4, 12 * zk, 32 * zk); camera.lookAt(ax, 2, 0);
  };
};

function plutoMap() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), r = rng(12);
  x.fillStyle = '#a08468'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${90 + r() * 80},${70 + r() * 60},${50 + r() * 40},0.35)`; x.beginPath(); x.ellipse(r() * 512, r() * 256, 4 + r() * 24, 2 + r() * 10, 0, 0, 6.3); x.fill(); }
  x.fillStyle = '#f6efe2'; x.beginPath(); // the heart-shaped plain
  x.moveTo(300, 150); x.bezierCurveTo(250, 100, 270, 60, 320, 85); x.bezierCurveTo(350, 60, 395, 100, 345, 150); x.bezierCurveTo(335, 175, 315, 185, 300, 150); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
SCENES.nhPluto = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1500, 400); sunLight(scene, 3, [-10, 6, 30]);
  const pl = new THREE.Mesh(new THREE.SphereGeometry(5, 64, 48), new THREE.MeshStandardMaterial({ map: plutoMap(), roughness: 1 })); pl.rotation.y = -2.356; scene.add(pl);
  const haze = new THREE.Mesh(new THREE.SphereGeometry(5.25, 48, 32), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { uC: { value: col(0x6aa0ff, 1.2) } }, vertexShader: 'varying vec3 vN,vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform vec3 uC; varying vec3 vN,vV; void main(){ float f=pow(1.-max(dot(normalize(vN),normalize(vV)),0.),2.6); gl_FragColor=vec4(uC*f,f*.7); }' })); scene.add(haze);
  const ch = planet(2.4, { mode: 1, seed: 9, base: 0x8a8480 }); ch.atm.visible = false; ch.sun.set(-10, 6, 30); ch.root.position.set(-14, 3, -8); scene.add(ch.root);
  const ship = probe(0.7); scene.add(ship);
  let sh = false;
  return (p, t) => {
    pl.rotation.y = -2.356 + Math.sin(t * 0.12) * 0.28; ch.mesh.rotation.y = t * 0.03; c.label('The bright heart-shaped plain is mostly nitrogen ice');
    const x = lerp(-26, 24, ease(p)); ship.position.set(x, lerp(5, 3, p), 9); ship.rotation.set(0.1, 0.6, 0.1);
    if (!sh && p > 0.4) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.5) * 2, 1, 22); camera.lookAt(x * 0.15, 0, 0);
  };
};

SCENES.nhArrokoth = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1800, 400); sunLight(scene, 2.4, [-20, 8, 20]);
  const mat = new THREE.MeshStandardMaterial({ color: 0x9a5a40, roughness: 1 });
  const mk = (r, sx, sy, sz, seed) => { const g = new THREE.SphereGeometry(r, 64, 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + (fbm2(x * 0.5 + seed, y * 0.5 + z * 0.4, seed) - 0.5) * 0.28; p.setXYZ(i, x * n * sx, y * n * sy, z * n * sz); } g.computeVertexNormals(); return new THREE.Mesh(g, mat); };
  const body = new THREE.Group(); const a = mk(3.4, 1.15, 0.8, 0.9, 3), b = mk(2.5, 1.05, 0.7, 0.8, 8); a.position.x = -3.1; b.position.x = 2.9; body.add(a, b); scene.add(body);
  const ship = probe(0.6); scene.add(ship);
  const stars2 = glow(0xffe8c0, 1.0, 0.0, 1);
  return (p, t) => {
    body.rotation.y = t * 0.08 + 0.4; body.rotation.z = 0.25;
    const x = lerp(-22, 18, ease(p)); ship.position.set(x, lerp(5, -1, p), 12); ship.rotation.set(0.1, 0.7, 0.05);
    camera.position.set(Math.sin(p * 0.7) * 4, 2.4, 20); camera.lookAt(0, 0, 0);
  };
};

// ================= JAMES WEBB =================
function webb() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xf0c050, metalness: 1, roughness: 0.22, emissive: 0x3a2808 }), silver = new THREE.MeshStandardMaterial({ color: 0xd8dce8, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide, emissive: 0x181c28 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a2c34, roughness: 0.7 });
  const hexes = []; const pos = [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87], [2, 0], [-2, 0], [1.5, 0.87], [-1.5, 0.87], [1.5, -0.87], [-1.5, -0.87], [1, 1.73], [-1, 1.73], [1, -1.73], [-1, -1.73]];
  pos.filter(([x, y]) => !(x === 0 && y === 0)).slice(0, 18).forEach(([x, y]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 6), gold); m.rotation.x = Math.PI / 2; m.position.set(x * 1.1, y * 1.1 + 1.6, 0); g.add(m); hexes.push(m); });
  const boom = []; for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.3; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.6, 4), dark); b.position.set(Math.cos(a) * 0.9, 1.6 + Math.sin(a) * 0.9, 1.6); b.rotation.x = Math.PI / 2.4; b.rotation.y = Math.cos(a) * 0.2; g.add(b); }
  const sec = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), gold); sec.position.set(0, 1.6, 3.5); g.add(sec);
  const bus = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.4), dark); bus.position.set(0, -0.6, -0.6); g.add(bus);
  // five kite-shaped membranes with bright edges and a gap between each, like the real sunshield
  const kite = new THREE.Shape(); kite.moveTo(-7.2, 0.2); kite.lineTo(-1.2, -3.2); kite.lineTo(1.2, -3.2); kite.lineTo(7.2, 0.2); kite.lineTo(1.4, 3.5); kite.lineTo(-1.4, 3.5); kite.closePath();
  const kiteGeo = new THREE.ShapeGeometry(kite), edgePts = kite.getPoints().map((p) => new THREE.Vector3(p.x, p.y, 0.01));
  const shieldMat = (k) => new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.1, 0.25, 0.62 - k * 0.05), roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide, emissive: 0x1a1812, transparent: true, opacity: 0.92 });
  const layers = []; for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(kiteGeo, shieldMat(i)); s.rotation.x = Math.PI / 2; s.position.set(0, -1.4 - i * 0.28, -0.8); s.userData.i = i; s.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edgePts), new THREE.LineBasicMaterial({ color: 0xffe8b0 }))); g.add(s); layers.push(s); }
  for (const sx of [-1, 1]) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 6), dark); bar.rotation.z = Math.PI / 2; bar.position.set(sx * 3.6, -1.4, -0.8); bar.rotation.y = 0; bar.scale.set(1, 1, 1); g.add(bar); }
  g.userData = { layers, hexes };
  return g;
}
SCENES.jwstUnfold = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1500, 400); sunLight(scene, 3, [0, 30, 10]);
  const E = planet(5, { seed: 6, photo: 'earth', lights: true }); E.sun.set(0, 1, 0.4); E.root.position.set(-6, -22, -30); scene.add(E.root);
  const w = webb(); scene.add(w);
  const sun = glow(0xffe2b0, 40, 0.7, 1.4); sun.position.set(0, 60, 10); scene.add(sun);
  let sh = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.03; E.u.uTime.value = t;
    const sh1 = ease(sstep(0.05, 0.55, p)), mir = ease(sstep(0.5, 0.9, p));
    w.userData.layers.forEach((l, i) => { l.scale.set(0.12 + sh1 * 0.88, 0.2 + sh1 * 0.8, 1); l.position.y = -1.4 - i * (0.05 + sh1 * 0.23); });
    w.userData.hexes.forEach((h, i) => { const out = i < 6 ? 0 : mir; h.position.x = h.position.x; h.visible = i < 6 || mir > 0.02; h.scale.setScalar(i < 6 ? 1 : 0.2 + mir * 0.8); });
    w.rotation.set(0.15, Math.sin(t * 0.15) * 0.4 + 0.6, 0);
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    const zk = camera.aspect < 1 ? 1.5 : 1;
    camera.position.set(8 * zk, 4 * zk, 14 * zk); camera.lookAt(0, 0, 0);
  };
};

SCENES.jwstL2 = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1500, 400);
  const sun = glow(0xffe2b0, 24, 1, 2), sunR = raySprite(0xffe8b0, 60, 0.4); sun.position.set(-50, 0, 0); sunR.position.copy(sun.position); scene.add(sun, sunR);
  sunLight(scene, 3, [-30, 5, 10]);
  const E = planet(3, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0, 0.1); E.root.position.set(-12, 0, 0); scene.add(E.root);
  const Mo = planet(0.8, { mode: 1, seed: 2, base: 0x9a9690, photo: 'moon' }); Mo.atm.visible = false; Mo.sun.set(-1, 0, 0.1); Mo.root.position.set(-7, 0, 3); scene.add(Mo.root);
  const w = webb(); w.scale.setScalar(0.55); w.rotation.y = -Math.PI / 2; w.position.set(22, 0, 0); scene.add(w);
  const hot = glow(0xffa860, 12, 0.35, 1.4), cold = glow(0x4a8aff, 14, 0.4, 1.4); hot.position.set(19.5, 0, 0); cold.position.set(25, 0, 0); scene.add(hot, cold);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(-50, 0, 0), V(40, 0, 0)]), new THREE.LineBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending })); scene.add(line);
  const halo = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * 6.283; halo.push(V(22 + Math.cos(a) * 1.4, Math.sin(a) * 4.5, Math.sin(a * 2) * 2)); }
  const hl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(halo), new THREE.LineBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending })); scene.add(hl);
  let sh = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.1; E.u.uTime.value = t; sunR.material.rotation = t * 0.02;
    const k = ease(sstep(0.05, 0.8, p));
    const a = t * 0.5; w.position.set(22 + Math.cos(a) * 1.0 * k, Math.sin(a) * 3.6 * k, Math.sin(a * 2) * 1.6 * k);
    hot.position.set(w.position.x - 2.4, w.position.y, w.position.z); cold.position.set(w.position.x + 2.6, w.position.y, w.position.z);
    hot.material.opacity = 0.2 + 0.2 * k; cold.material.opacity = 0.15 + 0.35 * k;
    if (!sh && p > 0.35) { sh = true; c.sfx('shimmer'); }
    const zk = camera.aspect < 1 ? 1.6 : 1;
    camera.position.set((2 + Math.sin(p * 0.6) * 6) * zk, 10 * zk, 40 * zk); camera.lookAt(4, 0, 0);
  };
};

SCENES.jwstDeep = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010106);
  const r = rng(61), N = 420, gal = [];
  const tints = [0xfff0d0, 0xffd0a0, 0xa8c8ff, 0xffb090, 0xe8e0ff];
  for (let i = 0; i < N; i++) { const s = glow(tints[(r() * tints.length) | 0], 0.5 + Math.pow(r(), 3) * 3.6, 0.35 + r() * 0.65, 1.3); s.position.set((r() - 0.5) * 120, (r() - 0.5) * 70, -20 - r() * 130); s.material.rotation = r() * 6.28; s.scale.y = s.scale.x * (0.35 + r() * 0.5); scene.add(s); gal.push(s); }
  const spikes = []; for (let i = 0; i < 7; i++) { const s = raySprite(0xcfe0ff, 6 + r() * 4, 0.55); s.position.set((r() - 0.5) * 70, (r() - 0.5) * 36, -8 - r() * 10); scene.add(s); spikes.push(s); }
  // light bent by a cluster: arcs around a bright core
  const arcs = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(5 + i * 1.8, 0.07, 8, 80, 1.4 + i * 0.25), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.58 - i * 0.04, 0.7, 0.65).multiplyScalar(1.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(6, 2, -60); m.rotation.z = i * 1.3; scene.add(m); arcs.push(m); }
  const core = glow(0xffe8c0, 5, 0.9, 1.8); core.position.set(6, 2, -60); scene.add(core);
  return (p, t) => {
    gal.forEach((g, i) => { g.material.opacity = Math.min(1, g.material.opacity + 0.0); });
    spikes.forEach((s, i) => { s.material.opacity = 0.35 + 0.2 * Math.sin(t + i); });
    arcs.forEach((m, i) => { m.material.opacity = sstep(0.25 + i * 0.07, 0.5 + i * 0.07, p) * 0.7; });
    core.material.opacity = 0.5 + 0.4 * sstep(0.2, 0.6, p);
    camera.position.set(Math.sin(p * 0.5) * 3, Math.cos(p * 0.4) * 1.5, 30 - p * 20); camera.lookAt(5, 1.5, -60);
  };
};

// ================= ARTEMIS =================
SCENES.artLaunch = (c) => {
  const { scene, camera } = c;
  const sky = skyDome(); scene.add(sky.mesh);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x3a3020, 0.9)); const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(30, 40, 20); scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshStandardMaterial({ color: 0x4a6a3a, roughness: 1 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f4, roughness: 0.5 }), orange = new THREE.MeshStandardMaterial({ color: 0xd8742a, roughness: 0.7 });
  const rocket = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 22, 24), orange); core.position.y = 11; rocket.add(core);
  const boosters = [-2.2, 2.2].map((x) => { const b = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 16, 20), white); m.position.y = 8; const n = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 20), white); n.position.y = 17; b.add(m, n); b.position.x = x; rocket.add(b); return b; });
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.4, 5, 20), white); upper.position.y = 24.5; rocket.add(upper);
  const orion = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 20), white); orion.position.y = 28.1; rocket.add(orion);
  const les = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 5), white); les.position.y = 31; rocket.add(les);
  scene.add(rocket);
  const flames = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.ConeGeometry(1.0, 10, 14, 1, true), new THREE.MeshBasicMaterial({ color: col(0xffa040, 1.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = Math.PI; scene.add(m); return m; });
  const fg = glow(0xffc070, 14, 0.9, 2); scene.add(fg);
  const smoke = []; const r = rng(5); for (let i = 0; i < 44; i++) { const s = puff(0xe8e8ec, 12 + r() * 8, 0); s.userData = { a: r() * 6.28, o: r() }; smoke.push(s); scene.add(s); }
  let sh = false, sepDone = false;
  return (p, t) => {
    const alt = Math.pow(sstep(0.04, 1, p), 1.9) * 400;
    rocket.position.set(0, alt, 0); rocket.rotation.z = -sstep(0.45, 1, p) * 0.4;
    const sep = p > 0.56; boosters.forEach((b) => { b.visible = !sep; });
    if (sep && !sepDone) { sepDone = true; c.sfx('boom'); }
    const xs = [-2.2, 0, 2.2]; flames.forEach((f, i) => { f.position.set(xs[i], alt - 5, 0); f.scale.set(1 + Math.sin(t * 40 + i) * 0.05, 1 + Math.sin(t * 33 + i) * 0.1, 1); f.visible = p > 0.03 && (i === 1 || !sep); });
    fg.position.set(0, alt - 2, 0); fg.visible = p > 0.03; if (!sh && p > 0.04) { sh = true; c.sfx('rumble'); }
    smoke.forEach((s) => { const u = s.userData, k = (u.o + t * 0.25) % 1, early = 1 - sstep(0, 0.35, p); s.position.set(Math.cos(u.a) * (3 + k * 32) * (0.4 + early), 1 + k * 8 * early, Math.sin(u.a) * (3 + k * 32) * (0.4 + early)); s.material.opacity = (1 - k) * 0.5 * early * sstep(0.02, 0.08, p); });
    const h = clamp(alt / 320);
    sky.u.uTop.value.copy(C(0x2a5fb0)).lerp(C(0x000000), h); sky.u.uMid.value.copy(C(0x9cc4ee)).lerp(C(0x02030a), Math.min(1, h * 1.3)); sky.u.uBot.value.copy(sky.u.uMid.value).multiplyScalar(0.7);
    sky.u.uStars.value = sstep(0.55, 1, p); sky.u.uTime.value = t; sky.mesh.position.copy(camera.position);
    camera.position.set(34 - sstep(0.4, 1, p) * 10, 5 + alt * 0.55 + 5, 44 + alt * 0.1); camera.lookAt(0, alt + 6, 0);
    ground.visible = alt < 360;
  };
};

SCENES.artOrion = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1600, 400); sunLight(scene, 3, [-30, 12, 18]);
  const Mo = planet(5, { mode: 1, seed: 2, base: 0x9a9690, photo: 'moon' }); Mo.atm.visible = false; Mo.sun.set(-1, 0.3, 0.6); scene.add(Mo.root);
  const E = planet(2.2, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.3, 0.6); E.root.position.set(-40, 6, -50); scene.add(E.root);
  const orion = new THREE.Group();
  const cm = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 16), new THREE.MeshStandardMaterial({ color: 0xd8d8de, metalness: 0.5, roughness: 0.5 })), sm = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 16), new THREE.MeshStandardMaterial({ color: 0x9a9aa4, metalness: 0.6, roughness: 0.4 }));
  cm.position.y = 0.65; sm.position.y = 0; orion.add(cm, sm);
  const panelM = new THREE.MeshStandardMaterial({ color: 0x1a2a6a, emissive: 0x0a1a4a, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const pn = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.03, 0.55), panelM); pn.position.set(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4); pn.rotation.y = -a; orion.add(pn); }
  scene.add(orion); orion.scale.setScalar(1.2);
  const path = new THREE.CatmullRomCurve3([V(-26, 8, 18), V(-12, 6, 14), V(-2, 4, 9), V(8, 1, 7.5), V(10, -3, 2), V(8, -6, -6), V(-2, -4, -10), V(-14, 0, -8), V(-26, 6, -4)]);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getPoints(240)), new THREE.LineBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending })); scene.add(line);
  const trail = cloud(80, () => {}, { size: 0.16, color: 0xffe0a0, op: 0.7 }); scene.add(trail);
  let sh = false;
  return (p, t) => {
    Mo.mesh.rotation.y = t * 0.01; E.u.uTime.value = t; E.mesh.rotation.y = t * 0.05;
    const u = clamp(p * 0.98 + 0.01), pt = path.getPoint(u); orion.position.copy(pt); orion.lookAt(path.getPoint(clamp(u + 0.01))); orion.rotateX(Math.PI / 2); orion.rotateY(t * 0.4);
    const tp = trail.geometry.attributes.position; for (let i = 0; i < 80; i++) { const q = path.getPoint(clamp(u - i * 0.004)); tp.setXYZ(i, q.x, q.y, q.z); } tp.needsUpdate = true;
    if (!sh && p > 0.5) { sh = true; c.sfx('shimmer'); }
    const zk = camera.aspect < 1 ? 1.6 : 1;
    camera.position.set((8 + Math.sin(p * 0.6) * 6) * zk, 14 * zk, 30 * zk); camera.lookAt(-2, 0, 0);
  };
};

SCENES.artSouthPole = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x000000); starfield(scene, 1800, 400);
  const low = new THREE.DirectionalLight(0xfff0e0, 3.4); low.position.set(40, 3, 8); scene.add(low, new THREE.AmbientLight(0x202838, 0.35));
  const L = lunarTerrain(15, 130); scene.add(L.mesh);
  const E = planet(3, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.1, 0.8); E.root.position.set(-70, 14, -120); scene.add(E.root);
  const hab = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 5, 20), new THREE.MeshStandardMaterial({ color: 0xe0e0e6, metalness: 0.4, roughness: 0.5 })); cyl.rotation.z = Math.PI / 2; cyl.position.y = 1.8; hab.add(cyl);
  for (const sx of [-1, 1]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.8, 1.8), new THREE.MeshStandardMaterial({ color: 0x1a2a6a, emissive: 0x0a1a4a, metalness: 0.6 })); sp.position.set(sx * 3.4, 3.4, 0); hab.add(sp); }
  hab.position.set(6, L.hf(6, -6), -6); scene.add(hab);
  const lm = lander(0.9); lm.position.set(-4, L.hf(-4, -2), -2); scene.add(lm);
  const sm = new THREE.MeshStandardMaterial({ color: 0xf2f2f6, roughness: 0.6 }), ast = figure(sm, 1.8); ast.root.position.set(0, L.hf(0, 2), 2); scene.add(ast.root);
  const ice = glow(0xaee0ff, 6, 0, 1.8), ig = L.hf(-16, -14); ice.position.set(-16, ig + 0.6, -14); scene.add(ice);
  let sh = false;
  return (p, t) => {
    const k = ease(sstep(0.05, 0.8, p));
    ast.root.position.x = lerp(0, 3.4, k); ast.root.position.y = L.hf(ast.root.position.x, 2); ast.root.rotation.y = -1.2; ast.legL.rotation.x = Math.sin(t * 1.4) * 0.35 * (1 - k * 0.5); ast.legR.rotation.x = -Math.sin(t * 1.4) * 0.35 * (1 - k * 0.5);
    ice.material.opacity = sstep(0.4, 0.8, p) * (0.6 + 0.3 * Math.sin(t * 2));
    if (!sh && p > 0.45) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.6) * 5 - 6, L.hf(0, 0) + 3.4, 17); camera.lookAt(1, L.hf(0, 0) + 2.2, -4);
  };
};
