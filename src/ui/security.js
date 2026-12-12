// Security at the lab (all imaginary): the glass barriers that make the scanner the only way in, a strange crystal lying
// outside that visitors are not allowed to bring in, the hand-in box, and the detention cell for those who try anyway.
import * as THREE from 'three';

export const SCAN_Z = 7.6, ITEM_HOME = { x: 5.5, z: 19 }, BIN = { x: -3.4, z: 8.75 };
export const CELL = { x: 0, z: 0.5 };   // where a prisoner starts, in the cell's own scene

const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const std = (color, metalness = 0.7, roughness = 0.4) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
function box(parent, w, h, d, x, y, z, m) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; }

// ------------------------------------------------------------------ at the lab: barriers, the crystal, the hand-in box
export function createCheckpoint(sign) {   // sign(title, sub, w, h, colour) makes a lettered plane
  const group = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.16, metalness: 0.95, roughness: 0.05, depthWrite: false });
  const rail = std(0x6b7a90, 0.92, 0.28), edge = basic(0x5ff4ff), dark = std(0x1a222e, 0.8, 0.4), amber = basic(0xffa040);
  for (const s of [-1, 1]) {   // from the scanner's posts to the side walls: no walking round it
    const x0 = 2.5, x1 = 12.3, mid = s * (x0 + x1) / 2, len = x1 - x0;
    box(group, len, 2.8, 0.05, mid, 1.4, SCAN_Z, glass);
    box(group, len, 0.1, 0.14, mid, 2.85, SCAN_Z, rail); box(group, len, 0.02, 0.15, mid, 2.78, SCAN_Z, edge); box(group, len, 0.1, 0.14, mid, 0.05, SCAN_Z, rail);
    for (let x = x0 + 0.04; x <= x1; x += (len - 0.08) / 5) box(group, 0.08, 2.85, 0.12, s * x, 1.42, SCAN_Z, rail);
    const way = sign(s < 0 ? 'ENTER THROUGH THE SCANNER  ▸' : '◂  ENTER THROUGH THE SCANNER', null, 3.4, 0.34); way.position.set(s * 4.5, 2.25, SCAN_Z + 0.09); group.add(way);
  }
  const rule = sign('NO ITEMS FROM OUTSIDE', 'every visitor is scanned · use the hand-in box', 3.8, 0.72, '#ffa040'); rule.position.set(0, 4.38, SCAN_Z + 0.32); group.add(rule);
  // the hand-in box
  box(group, 0.95, 1.05, 0.6, BIN.x, 0.53, BIN.z, dark); box(group, 1.0, 0.07, 0.65, BIN.x, 1.09, BIN.z, rail);
  box(group, 0.5, 0.012, 0.12, BIN.x, 1.132, BIN.z, amber); box(group, 0.97, 0.03, 0.62, BIN.x, 0.16, BIN.z, edge);
  const lbl = sign('HAND-IN BOX', null, 0.85, 0.24, '#ffa040'); lbl.position.set(BIN.x, 0.72, BIN.z + 0.31); group.add(lbl);

  // the crystal, in a small crater beside the road
  const crater = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 8, 28), std(0x4a3c30, 0.1, 1)); crater.rotation.x = -Math.PI / 2; crater.position.set(ITEM_HOME.x, 0.02, ITEM_HOME.z); group.add(crater);
  const item = new THREE.Group(); group.add(item);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), basic(0xc06bff)); gem.scale.y = 1.6; item.add(gem);
  for (const [x, y, z, r] of [[0.22, -0.16, 0.05, 0.11], [-0.2, -0.2, -0.04, 0.09]]) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), basic(0x7dffc8)); c.position.set(x, y, z); c.scale.y = 1.5; c.rotation.z = -x * 2; item.add(c); }
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 14), basic(0xc06bff, { transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); item.add(halo);
  const tag = sign('STRANGE CRYSTAL', null, 1.5, 0.28, '#c9a0ff'); tag.position.set(ITEM_HOME.x, 1.45, ITEM_HOME.z); group.add(tag);
  return { group, item, tag, halo, gem, solids: [[BIN.x, BIN.z, 0.62]] };
}

// ------------------------------------------------------------------ the detention cell, a little scene of its own
export function createPrison(sign) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070c);
  scene.add(new THREE.HemisphereLight(0x8fa8d0, 0x2a241c, 1.35));
  const lamp = new THREE.PointLight(0xdfe9ff, 22, 16, 1.4); lamp.position.set(0, 3.1, 0.6); scene.add(lamp);
  const red = new THREE.PointLight(0xff3a3a, 6, 9, 1.6); red.position.set(0, 2.6, -3.2); scene.add(red);
  const wall = std(0x6d7480, 0.25, 0.8), floor = std(0x343a44, 0.35, 0.55), iron = std(0x2b313c, 0.9, 0.35), bed = std(0x3d5a7a, 0.1, 0.8), edge = basic(0x5ff4ff), warn = basic(0xff4040);
  box(scene, 6.4, 0.2, 8, 0, -0.1, -0.8, floor); box(scene, 6.4, 0.2, 8, 0, 3.6, -0.8, wall);
  box(scene, 0.2, 3.5, 8, -3.1, 1.75, -0.8, wall); box(scene, 0.2, 3.5, 8, 3.1, 1.75, -0.8, wall);
  box(scene, 6.4, 3.5, 0.2, 0, 1.75, 3.1, wall); box(scene, 6.4, 3.5, 0.2, 0, 1.75, -4.8, wall);
  for (let y = 0.7; y < 3.4; y += 0.7) for (const x of [-2.99, 2.99]) box(scene, 0.02, 0.02, 7.8, x, y, -0.8, iron);
  for (let x = -2.8; x <= 2.81; x += 0.56) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 3.5, 10), iron); b.position.set(x, 1.75, -1.7); scene.add(b); }
  for (const y of [0.12, 1.0, 3.3]) box(scene, 6, 0.09, 0.1, 0, y, -1.7, iron);
  box(scene, 0.5, 0.14, 0.12, 1.4, 1.0, -1.68, warn);   // the lock
  box(scene, 1.1, 0.35, 2.1, -2.4, 0.3, 1.8, iron); box(scene, 1.0, 0.14, 2.0, -2.4, 0.54, 1.8, bed); box(scene, 0.8, 0.14, 0.45, -2.4, 0.66, 2.55, wall);
  box(scene, 0.5, 0.5, 0.9, 2.7, 0.25, 1.9, iron);   // a stool
  // a barred window with the night outside
  box(scene, 1.3, 0.8, 0.02, 0, 2.55, 2.99, basic(0x16254a));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), basic(0xf4f0e0)); moon.position.set(0.3, 2.68, 2.975); moon.rotation.y = Math.PI; scene.add(moon);
  for (let x = -0.45; x <= 0.46; x += 0.3) box(scene, 0.05, 0.84, 0.05, x, 2.55, 2.95, iron);
  box(scene, 1.5, 0.05, 0.05, 0, 3.02, 2.95, edge); box(scene, 1.5, 0.05, 0.05, 0, 2.08, 2.95, edge);
  const title = sign('LAB DETENTION', 'imaginary · you brought in a forbidden item', 3.6, 0.8, '#ff6b6b'); title.position.set(0, 2.65, -4.68); scene.add(title);
  // the time left, on the wall beyond the bars
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const c = cv.getContext('2d');
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const clockFace = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.79), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); clockFace.position.set(0, 1.65, -4.68); scene.add(clockFace);
  // a guard drone pacing outside the bars
  const drone = new THREE.Group(); scene.add(drone);
  drone.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), std(0xcfd8e4, 0.8, 0.25)));
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 10), warn); eye.position.z = 0.22; drone.add(eye);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.02, 8, 40), edge); ring.rotation.x = Math.PI / 2; drone.add(ring);
  let shown = -1;
  return {
    scene,
    ok: (x, z) => x > -2.65 && x < 2.65 && z > -1.35 && z < 2.7 && !(x < -1.6 && z > 0.5) && !(x > 2.2 && z > 1.2),
    update(t, left) {
      drone.position.set(Math.sin(t * 0.55) * 1.9, 1.65 + Math.sin(t * 2.1) * 0.06, -2.5);
      drone.rotation.y = Math.sin(t * 0.55) * -0.35; red.intensity = 4 + 2.5 * Math.sin(t * 2.4);
      const s = Math.max(0, Math.ceil(left)); if (s === shown) return; shown = s;
      c.fillStyle = '#12060a'; c.fillRect(0, 0, 512, 192); c.strokeStyle = '#ff6b6b'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 180);
      c.textAlign = 'center'; c.fillStyle = '#ffd0d0'; c.font = "600 34px 'Space Grotesk', Arial"; c.fillText('RELEASE IN', 256, 58);
      c.fillStyle = '#ff6b6b'; c.font = "700 100px 'Space Grotesk', Arial"; c.fillText('0:' + String(s).padStart(2, '0'), 256, 158); tx.needsUpdate = true;
    },
  };
}

// electric arcs that leap from the scanner's posts to whoever it catches
export function createZap() {
  const group = new THREE.Group(), arcs = [], from = new THREE.Vector3(), to = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const geo = new THREE.BoxGeometry(1, 1, 1), core = basic(0xeaffff), glow = basic(0x4fb8ff, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const parts = [];
    for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(geo, core), g = new THREE.Mesh(geo, glow); group.add(c, g); parts.push([c, g]); }
    arcs.push(parts);
  }
  const light = new THREE.PointLight(0x7fd4ff, 0, 9, 1.5); light.position.set(0, 1.6, SCAN_Z + 0.4); group.add(light);
  const lay = (m, p, q, w) => { m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(w, w, p.distanceTo(q)); m.lookAt(q); };
  const show = (on) => arcs.forEach((parts) => parts.forEach(([c, g]) => { c.visible = g.visible = on; }));
  let next = 0; show(false);
  return {
    group,
    // on: is the shock running; x, z: where the person stands
    update(t, on, x, z) {
      light.intensity = on ? 5 + 3 * Math.sin(t * 19) : 0;
      if (!on) { if (next) { next = 0; show(false); } return; }
      if (t < next) return; next = t + 0.07;
      show(true);
      arcs.forEach((parts, i) => {
        const side = i % 2 ? 1 : -1;
        from.set(side * 2.16, 0.4 + Math.random() * 2.9, SCAN_Z);
        to.set(x + (Math.random() - 0.5) * 0.45, 0.25 + Math.random() * 1.55, z + (Math.random() - 0.5) * 0.25);
        a.copy(from);
        parts.forEach(([c, g], k) => {
          const u = (k + 1) / parts.length, loose = k === parts.length - 1 ? 0 : 0.22;
          b.lerpVectors(from, to, u); b.x += (Math.random() - 0.5) * loose; b.y += (Math.random() - 0.5) * loose; b.z += (Math.random() - 0.5) * loose;
          lay(c, a, b, 0.012); lay(g, a, b, 0.05); a.copy(b);
        });
      });
    },
  };
}

// the crackle of the shock
export function crackle(seconds = 1.7) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = new AC(), buf = a.createBuffer(1, Math.ceil(a.sampleRate * seconds), a.sampleRate), d = buf.getChannelData(0);
    let hit = 0;
    for (let i = 0; i < d.length; i++) { if (Math.random() < 0.0015) hit = 1; hit *= 0.996; d[i] = (Math.random() * 2 - 1) * hit * 0.8 + (((i / a.sampleRate) * 100) % 1 < 0.5 ? 0.18 : -0.18); }
    const src = a.createBufferSource(), g = a.createGain(); src.buffer = buf;
    g.gain.setValueAtTime(0.09, a.currentTime); g.gain.linearRampToValueAtTime(0, a.currentTime + seconds);
    src.connect(g).connect(a.destination); src.start(); src.onended = () => a.close();
  } catch (e) { /* no sound is fine */ }
}

// a short two-tone alarm, made on the spot
export function siren(seconds = 2.4) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = new AC(), o = a.createOscillator(), g = a.createGain(); o.type = 'square';
    for (let i = 0; i < seconds / 0.3; i++) o.frequency.setValueAtTime(i % 2 ? 620 : 880, a.currentTime + i * 0.3);
    g.gain.setValueAtTime(0.05, a.currentTime); g.gain.linearRampToValueAtTime(0, a.currentTime + seconds);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + seconds); o.onended = () => a.close();
  } catch (e) { /* no sound is fine */ }
}
