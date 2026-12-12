// What wakes up in the lab hall with the lights: a hologram of the solar system over the time machine, a reactor turning
// under the dome with its beam, a circuit floor with pulses running out across it, curved data walls and light racing up
// the dome's ribs. Everything is in the hall's own coordinates and fades in with update(t, dt, power, spool).
import * as THREE from 'three';

const CYAN = 0x5ff4ff;
const RIB = [[13.35, 0.3], [13.35, 7], [13.2, 8.2], [12.8, 9], [12, 10.3], [10.6, 12.1], [8.4, 13.7], [5.4, 14.9], [2.6, 15.6]];   // as in tools/blender/make_lab.py

export function createHallTech() {
  const group = new THREE.Group();
  const faded = [];   // [material, its full opacity]: all of them follow the lights
  const glow = (color, opacity = 1, extra = {}) => {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...extra });
    faded.push([m, opacity]); return m;
  };
  const add = (geo, mat, x = 0, y = 0, z = 0, par = group) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); par.add(o); return o; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const circle = (radius, mat, par, y = 0) => {
    const pts = Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.cos(i / 96 * Math.PI * 2) * radius, y, Math.sin(i / 96 * Math.PI * 2) * radius));
    const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat); par.add(l); return l;
  };

  // ----- the solar system, as a hologram
  const orrery = new THREE.Group(); orrery.position.y = 8.3; group.add(orrery);
  add(new THREE.SphereGeometry(0.55, 24, 16), glow(0xffc25a, 0.95), 0, 0, 0, orrery);
  add(new THREE.SphereGeometry(0.85, 24, 16), glow(0xff9a30, 0.22), 0, 0, 0, orrery);
  const orbitMat = new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); faded.push([orbitMat, 0.4]);
  const planets = [[1.3, 0.09, 0xc9c2b8, 1.6], [1.8, 0.14, 0xffd9a0, 1.17], [2.35, 0.15, 0x4fa8ff, 1], [2.9, 0.11, 0xff7a55, 0.8], [3.75, 0.34, 0xe8bd93, 0.44], [4.55, 0.28, 0xf0d9a0, 0.33], [5.2, 0.2, 0x9fe8ee, 0.23], [5.8, 0.19, 0x5f86ff, 0.18]].map(([r, size, color, speed], i) => {
    circle(r, orbitMat, orrery);
    const p = add(new THREE.SphereGeometry(size, 16, 12), glow(color, 0.95), 0, 0, 0, orrery);
    if (i === 5) add(new THREE.RingGeometry(size * 1.4, size * 2.1, 32), glow(0xf0d9a0, 0.6, { side: THREE.DoubleSide }), 0, 0, 0, p).rotation.x = -1.25;
    return { p, r, speed, a: i * 2.2 };
  });

  // ----- the reactor under the dome: three rings turning on different axes round a bright heart, and its beam down to the machine
  const reactor = new THREE.Group(); reactor.position.y = 12.6; group.add(reactor);
  const rings = [2.6, 2.05, 1.5].map((r, i) => {
    const g = new THREE.Group(); reactor.add(g);
    add(new THREE.TorusGeometry(r, 0.07, 10, 80), glow(i === 1 ? 0xffa040 : CYAN, 0.9), 0, 0, 0, g);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, b = add(new THREE.BoxGeometry(0.16, 0.16, 0.3), glow(0xffffff, 0.8), Math.cos(a) * r, Math.sin(a) * r, 0, g); b.rotation.z = a; }
    return g;
  });
  const heart = add(new THREE.IcosahedronGeometry(0.6, 1), glow(0xbffcff, 0.95), 0, 0, 0, reactor);
  add(new THREE.IcosahedronGeometry(0.95, 1), glow(CYAN, 0.35, { wireframe: true }), 0, 0, 0, heart);
  const beamMat = glow(CYAN, 0.1, { side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(0.28, 0.85, 7.4, 32, 1, true), beamMat, 0, 8.8, 0);
  const falling = Array.from({ length: 7 }, (_, i) => { const r = add(new THREE.TorusGeometry(0.6, 0.025, 6, 40), glow(CYAN, 0.7)); r.rotation.x = Math.PI / 2; return { r, ph: i / 7 }; });

  // ----- the floor: circuit traces, and rings of light that run out across them
  const circuit = canvasTex(1024, 1024, (c, W) => {
    const m = W / 2; c.translate(m, m); c.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2, r0 = 150 + (i * 37) % 120, r1 = 340 + (i * 53) % 150, turn = ((i % 2) * 2 - 1) * 0.07;
      c.strokeStyle = `rgba(95,244,255,${i % 4 ? 0.34 : 0.7})`; c.lineWidth = i % 4 ? 2 : 4;
      c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * (r0 + 80), Math.sin(a) * (r0 + 80)); c.lineTo(Math.cos(a + turn) * (r0 + 120), Math.sin(a + turn) * (r0 + 120)); c.lineTo(Math.cos(a + turn) * r1, Math.sin(a + turn) * r1); c.stroke();
      c.fillStyle = i % 5 ? 'rgba(95,244,255,0.85)' : 'rgba(255,170,70,0.95)'; c.beginPath(); c.arc(Math.cos(a + turn) * r1, Math.sin(a + turn) * r1, 6, 0, 7); c.fill();
    }
    c.strokeStyle = 'rgba(95,244,255,0.5)'; c.lineWidth = 3; c.setLineDash([26, 14]); c.beginPath(); c.arc(0, 0, 492, 0, 7); c.stroke();
    c.setLineDash([4, 12]); c.beginPath(); c.arc(0, 0, 318, 0, 7); c.stroke();
  });
  add(new THREE.CircleGeometry(12.6, 96), glow(0xffffff, 0.75, { map: circuit }), 0, 0.02, 0).rotation.x = -Math.PI / 2;
  const waves = Array.from({ length: 3 }, (_, i) => { const w = add(new THREE.RingGeometry(0.975, 1, 96), glow(CYAN, 0.6, { side: THREE.DoubleSide }), 0, 0.03, 0); w.rotation.x = -Math.PI / 2; return { w, ph: i / 3, mat: w.material }; });

  // ----- curved data walls on the two sides
  const walls = [[Math.PI / 2 + 0.02, 'TEMPORAL FLUX'], [Math.PI * 1.5 + 0.02, 'TIMELINE']].map(([mid, title], n) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1;   // read from inside the curve
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, side: THREE.BackSide, depthWrite: false, toneMapped: false }); faded.push([m, 0.92]);
    add(new THREE.CylinderGeometry(12.85, 12.85, 3.4, 48, 1, true, mid - 0.4, 0.8), m, 0, 4.1, 0);
    for (const y of [2.33, 5.87]) add(new THREE.CylinderGeometry(12.83, 12.83, 0.07, 48, 1, true, mid - 0.41, 0.82), glow(CYAN, 0.9, { side: THREE.BackSide }), 0, y, 0);
    return { c: c.getContext('2d'), tex, title, n, next: 0 };
  });
  function drawWall(s, t) {
    const c = s.c, W = 1024, H = 320; c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(6,24,38,0.82)'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#eafcff'; c.font = "700 46px 'Space Grotesk', Arial, sans-serif"; c.textAlign = 'left'; c.fillText(s.title, 34, 62);
    c.fillStyle = '#ffa040'; c.fillRect(34, 80, 120, 5);
    c.strokeStyle = 'rgba(95,244,255,0.18)'; c.lineWidth = 1; for (let y = 110; y < H; y += 36) { c.beginPath(); c.moveTo(30, y); c.lineTo(W - 30, y); c.stroke(); }
    if (s.n === 0) {
      for (const [amp, speed, color] of [[62, 2.2, '#5ff4ff'], [40, -1.5, 'rgba(255,170,70,0.9)']]) {
        c.strokeStyle = color; c.lineWidth = 4; c.beginPath();
        for (let x = 30; x <= 690; x += 8) { const y = 205 + Math.sin(x * 0.022 + t * speed) * amp * Math.sin(x * 0.006 + 0.6); x > 30 ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
      }
      for (let k = 0; k < 9; k++) { const h = 30 + 140 * Math.abs(Math.sin(t * 1.3 + k * 0.8)); c.fillStyle = '#5ff4ff'; c.fillRect(730 + k * 29, 285 - h, 18, h); }
    } else {
      c.strokeStyle = '#5ff4ff'; c.lineWidth = 4; c.beginPath(); c.moveTo(50, 200); c.lineTo(W - 50, 200); c.stroke();
      ['BIG BANG', 'DINOSAURS', 'PYRAMIDS', 'TODAY', 'FAR FUTURE'].forEach((name, i) => {
        const x = 90 + i * 210; c.fillStyle = i === 3 ? '#ffa040' : '#5ff4ff'; c.beginPath(); c.arc(x, 200, i === 3 ? 15 : 10, 0, 7); c.fill();
        c.fillStyle = 'rgba(223,249,255,0.85)'; c.font = "600 24px 'Space Grotesk', Arial, sans-serif"; c.textAlign = 'center'; c.fillText(name, x, i % 2 ? 252 : 160);
      });
      const x = 50 + ((t * 90) % (W - 100)); c.fillStyle = 'rgba(234,252,255,0.9)'; c.fillRect(x - 2, 120, 4, 160);
    }
    s.tex.needsUpdate = true;
  }

  // ----- light racing up the dome ribs
  const paths = [];
  for (let i = 0; i < 36; i += 2) {
    const a = (i + 0.5) / 36 * Math.PI * 2; if (Math.min(a, Math.PI * 2 - a) < 0.27) continue;   // not over the door
    paths.push(RIB.map(([r, y]) => new THREE.Vector3(Math.sin(a) * (r - 0.24), y, Math.cos(a) * (r - 0.24))));
  }
  const beadMat = glow(0xbffcff, 1);
  const beads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.7), beadMat, paths.length * 2); beads.frustumCulled = false; group.add(beads);
  const lengths = RIB.slice(1).map(([r, y], i) => Math.hypot(r - RIB[i][0], y - RIB[i][1])), total = lengths.reduce((a, b) => a + b, 0);
  const dummy = new THREE.Object3D();
  function moveBeads(t) {
    paths.forEach((path, i) => {
      for (let k = 0; k < 2; k++) {
        let d = ((t * 0.2 + k / 2 + i * 0.07) % 1) * total, s = 0;
        while (s < lengths.length - 1 && d > lengths[s]) d -= lengths[s++];
        dummy.position.lerpVectors(path[s], path[s + 1], d / lengths[s]); dummy.lookAt(path[s + 1]); dummy.updateMatrix(); beads.setMatrixAt(i * 2 + k, dummy.matrix);
      }
    });
    beads.instanceMatrix.needsUpdate = true;
  }

  let clock = 0, shown = -1;
  function update(t, dt, power, spool = 0) {
    group.visible = power > 0.04;
    if (!group.visible) return;
    clock += Math.max(0, dt) * (1 + spool * 3);   // everything hurries when the machine spools up
    if (Math.abs(power - shown) > 0.002) { shown = power; for (const [m, o] of faded) m.opacity = o * power; }
    for (const p of planets) { const a = p.a + clock * p.speed * 0.5; p.p.position.set(Math.cos(a) * p.r, 0, -Math.sin(a) * p.r); }
    orrery.rotation.x = 0.16; orrery.rotation.y = clock * 0.04;
    rings[0].rotation.set(clock * 0.5, clock * 0.3, 0); rings[1].rotation.set(clock * -0.4, 0, clock * 0.7); rings[2].rotation.set(0, clock * 0.9, clock * -0.5);
    heart.rotation.set(clock * 0.6, clock * 0.8, 0); heart.scale.setScalar(1 + 0.08 * Math.sin(clock * 4) + spool * 0.3);
    beamMat.opacity = power * (0.08 + 0.03 * Math.sin(clock * 6) + spool * 0.1);
    for (const f of falling) { const k = (clock * 0.3 + f.ph) % 1; f.r.position.y = 12 - k * 6.6; f.r.scale.setScalar(0.55 + k * 0.85); }
    for (const w of waves) { const k = (clock * 0.22 + w.ph) % 1; w.w.scale.setScalar(2 + k * 10.6); w.mat.opacity = power * 0.6 * (1 - k); }
    for (const s of walls) if (t > s.next) { s.next = t + 0.08; drawWall(s, t); }
    moveBeads(clock);
  }
  update(0, 0, 0);
  return { group, update };
}
