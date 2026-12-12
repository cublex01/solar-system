// Futuristic fittings indoors: createLobbyTech() dresses the walk-in lab's lobby and corridor, createRoomTech() the
// time machine room. Both return { group, update() }; the lobby also lists what a walker cannot pass through.
import * as THREE from 'three';
import { createHallTech } from './halltech.js';

const CYAN = 0x5ff4ff, AMBER = 0xffa040;

function kit(group) {   // the few things both rooms are made from
  const lit = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const air = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, ...extra });
  const add = (geo, mat, x = 0, y = 0, z = 0, par = group) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); par.add(o); return o; };
  const screen = (w, h, pw, ph) => {   // a canvas, its texture and a plane showing it
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
    return { g: c.getContext('2d'), tex, mesh, w, h };
  };
  const dark = new THREE.MeshStandardMaterial({ color: 0x151d2a, metalness: 0.85, roughness: 0.32 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x78869a, metalness: 0.92, roughness: 0.26 });
  return { lit, air, add, screen, dark, steel };
}

// what the corridor's windows and the wall displays show
function exhibit(s, kind, t) {
  const { g, w, h } = s, cx = w / 2, cy = h / 2 + 10;
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(4,20,34,0.92)'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(95,244,255,0.14)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const names = ['RINGED WORLD', 'ORBIT PLOT', 'HELIX SCAN', 'SPIRAL GALAXY', 'ROCKET STUDY', 'RADAR SWEEP'];
  g.fillStyle = '#eafcff'; g.font = "700 22px 'Space Grotesk', Arial, sans-serif"; g.textAlign = 'left'; g.fillText(names[kind], 14, 30);
  g.fillStyle = '#ffa040'; g.fillRect(14, 40, 46, 4);
  g.strokeStyle = '#5ff4ff'; g.fillStyle = '#5ff4ff'; g.lineWidth = 2.5;
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  if (kind === 0) {
    dot(cx, cy, 46, '#e8b57a'); g.fillStyle = 'rgba(120,70,40,0.55)'; for (let k = -30; k <= 30; k += 15) g.fillRect(cx - Math.sqrt(46 * 46 - k * k), cy + k, 2 * Math.sqrt(46 * 46 - k * k), 6);
    g.strokeStyle = '#f0d9a0'; g.lineWidth = 7; g.beginPath(); g.ellipse(cx, cy, 82, 22, -0.25, -0.35, Math.PI + 0.35); g.stroke();
    const a = t * 0.8; dot(cx + Math.cos(a) * 92, cy + Math.sin(a) * 40, 6, '#5ff4ff');
  } else if (kind === 1) {
    dot(cx, cy, 14, '#ffc25a');
    [30, 50, 72].forEach((r, i) => { g.strokeStyle = 'rgba(95,244,255,0.55)'; g.beginPath(); g.ellipse(cx, cy, r * 1.35, r * 0.7, 0, 0, 7); g.stroke(); const a = t * (1.4 - i * 0.4) + i * 2; dot(cx + Math.cos(a) * r * 1.35, cy + Math.sin(a) * r * 0.7, 6, ['#c9c2b8', '#4fa8ff', '#ff7a55'][i]); });
  } else if (kind === 2) {
    for (let i = 0; i < 16; i++) {
      const x = 20 + i * (w - 40) / 15, a = i * 0.55 + t * 2, y1 = cy + Math.sin(a) * 46, y2 = cy - Math.sin(a) * 46;
      g.strokeStyle = 'rgba(95,244,255,0.4)'; g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y2); g.stroke();
      dot(x, y1, 3.5 + Math.cos(a) * 1.5, '#5ff4ff'); dot(x, y2, 3.5 - Math.cos(a) * 1.5, '#ffa040');
    }
  } else if (kind === 3) {
    for (let i = 0; i < 190; i++) { const r = 4 + i * 0.45, a = r * 0.075 + (i % 3) * 2.09 + t * 0.25; dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55, i % 9 ? 1.6 : 3, i % 7 ? '#bfe9ff' : '#ffd9a0'); }
    dot(cx, cy, 9, '#fff2d0');
  } else if (kind === 4) {
    g.beginPath(); g.moveTo(cx - 76, cy - 18); g.lineTo(cx + 34, cy - 18); g.quadraticCurveTo(cx + 92, cy, cx + 34, cy + 18); g.lineTo(cx - 76, cy + 18); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(cx - 56, cy - 18); g.lineTo(cx - 88, cy - 46); g.lineTo(cx - 24, cy - 18); g.moveTo(cx - 56, cy + 18); g.lineTo(cx - 88, cy + 46); g.lineTo(cx - 24, cy + 18); g.stroke();
    for (const x of [-30, 0, 30]) { g.beginPath(); g.arc(cx + x, cy, 7, 0, 7); g.stroke(); }
    const f = 14 + 10 * Math.abs(Math.sin(t * 9)); g.strokeStyle = '#ffa040'; g.beginPath(); g.moveTo(cx - 78, cy - 10); g.lineTo(cx - 78 - f, cy); g.lineTo(cx - 78, cy + 10); g.stroke();
  } else {
    for (const r of [24, 48, 72]) { g.strokeStyle = 'rgba(95,244,255,0.45)'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    const a = t * 1.7; g.fillStyle = 'rgba(95,244,255,0.22)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 72, a - 0.6, a); g.fill();
    for (const [r, b] of [[40, 0.7], [58, 2.6], [30, 4.4], [66, 5.5]]) { const fade = 1 - (((a - b) % 6.283 + 6.283) % 6.283) / 6.283; dot(cx + Math.cos(b) * r, cy + Math.sin(b) * r, 4, `rgba(255,170,70,${fade.toFixed(2)})`); }
  }
  g.strokeStyle = '#5ff4ff'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  s.tex.needsUpdate = true;
}

export function createLobbyTech() {
  const group = new THREE.Group(), live = [], solids = [];
  const { lit, air, add, screen, dark, steel } = kit(group);
  const cyan = lit(CYAN), amber = lit(AMBER);

  // ----- a halo light hanging in the middle of the lobby
  const halo = new THREE.Group(); halo.position.set(0, 5.7, 1); group.add(halo);
  const loops = [[2.7, cyan], [2.0, amber], [1.3, cyan]].map(([r, m], i) => {
    const g = new THREE.Group(); halo.add(g);
    add(new THREE.TorusGeometry(r, 0.09, 10, 90), dark, 0, 0, 0, g).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(r, 0.035, 8, 90), m, 0, -0.09, 0, g).rotation.x = Math.PI / 2;
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; add(new THREE.BoxGeometry(0.22, 0.14, 0.22), steel, Math.cos(a) * r, 0, Math.sin(a) * r, g); }
    return g;
  });
  for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283; add(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 6), steel, Math.cos(a) * 2.7, 0.65, Math.sin(a) * 2.7, halo); }
  live.push((t) => loops.forEach((g, i) => { g.rotation.y = t * (i % 2 ? -0.35 : 0.25); g.position.y = Math.sin(t * 0.9 + i * 1.6) * 0.12; }));

  // ----- the scanner arch just inside the doors: a plane of light sweeps it, and turns green while somebody walks through
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.34, 3.6, 0.6), dark, sx * 2.35, 1.8, 7.6);
    add(new THREE.BoxGeometry(0.04, 3.3, 0.08), cyan, sx * 2.16, 1.8, 7.6);
    for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.05, 0.09, 0.3), amber, sx * 2.17, 0.6 + k * 0.55, 7.6);
    solids.push([sx * 2.35, 7.6, 0.45]);
  }
  add(new THREE.BoxGeometry(5.04, 0.36, 0.6), dark, 0, 3.75, 7.6); add(new THREE.BoxGeometry(4.3, 0.04, 0.08), cyan, 0, 3.54, 7.6);
  const scanMat = air(CYAN, 0.35), sweep = add(new THREE.PlaneGeometry(4.3, 0.06), scanMat, 0, 1, 7.6), veil = add(new THREE.PlaneGeometry(4.3, 3.45), air(CYAN, 0.035), 0, 1.8, 7.6);
  live.push((t, dt, me, alarm) => {
    const through = Math.abs(me.z - 7.6) < 1.3 && Math.abs(me.x) < 2.3, hue = alarm ? 0xff2a2a : through ? 0x45ff8a : CYAN;
    scanMat.color.setHex(hue); veil.material.color.setHex(hue);
    sweep.position.y = 0.2 + Math.abs(((t * (through ? 1.6 : 0.45)) % 2) - 1) * 3.2;
    veil.visible = Math.abs(me.z - 7.6) > 0.5; sweep.visible = veil.visible;   // never a sheet across the eyes
  });

  // ----- light lanes in the floor, with pulses that lead to reception, to the gate and on to the hall
  const lanes = [[[0, 9.6], [0, -7.4]], [[0, 5.6], [-3.2, 3.4], [-6.5, -2.4]], [[0, -8.4], [0, -23]]].map((p) => p.map(([x, z]) => new THREE.Vector3(x, 0.03, z)));
  for (const pts of lanes) for (let i = 1; i < pts.length; i++) for (const off of [-0.42, 0.42]) {
    const a = pts[i - 1], b = pts[i], d = b.clone().sub(a), side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(off);
    const bar = add(new THREE.BoxGeometry(0.05, 0.01, d.length()), air(CYAN, 0.55)); bar.position.copy(a).add(b).multiplyScalar(0.5).add(side); bar.rotation.y = Math.atan2(d.x, d.z);
  }
  lanes.forEach((pts) => {
    const curve = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) curve.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
    const beads = Array.from({ length: 5 }, () => add(new THREE.CircleGeometry(0.11, 16), air(0xffffff, 0.9)));
    live.push((t) => beads.forEach((b, i) => { curve.getPointAt(Math.abs(t * 2.4 / curve.getLength() + i / beads.length) % 1, b.position); b.rotation.x = -Math.PI / 2; }));
  });

  // ----- holograms on pedestals
  const pedestal = (x, z, shape) => {
    add(new THREE.CylinderGeometry(0.62, 0.8, 0.9, 28), dark, x, 0.45, z);
    add(new THREE.TorusGeometry(0.64, 0.035, 8, 40), cyan, x, 0.92, z).rotation.x = Math.PI / 2;
    const cone = add(new THREE.CylinderGeometry(0.9, 0.55, 1.6, 28, 1, true), air(CYAN, 0.07), x, 1.75, z);
    const holo = new THREE.Group(); holo.position.set(x, 1.95, z); group.add(holo); shape(holo);
    solids.push([x, z, 0.95]);
    live.push((t) => { holo.rotation.y = t * 0.6; holo.position.y = 1.95 + Math.sin(t * 1.3 + x) * 0.07; cone.material.opacity = 0.06 + 0.02 * Math.sin(t * 5 + z); });
  };
  pedestal(8.8, -3.4, (g) => {   // a ringed planet and its moon
    add(new THREE.SphereGeometry(0.48, 20, 14), air(0xffc98a, 0.75, { wireframe: true }), 0, 0, 0, g);
    add(new THREE.RingGeometry(0.66, 0.95, 48), air(0xf0d9a0, 0.5), 0, 0, 0, g).rotation.x = -1.2;
    add(new THREE.SphereGeometry(0.1, 12, 8), air(CYAN, 0.9), 1.05, 0.15, 0, g);
  });
  pedestal(-9.4, 4.4, (g) => {   // a rocket
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.85, 14, 3, true), air(CYAN, 0.8, { wireframe: true }), 0, 0, 0, g);
    add(new THREE.ConeGeometry(0.22, 0.42, 14, 2), air(CYAN, 0.8, { wireframe: true }), 0, 0.64, 0, g);
    for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283, f = add(new THREE.BoxGeometry(0.03, 0.3, 0.26), air(AMBER, 0.8), Math.sin(a) * 0.3, -0.34, Math.cos(a) * 0.3, g); f.rotation.y = a; }
    add(new THREE.ConeGeometry(0.16, 0.45, 12, 1, true), air(AMBER, 0.5), 0, -0.66, 0, g).rotation.x = Math.PI;
  });

  // ----- the helper drone: drifts about the lobby and turns its eye to you
  const bot = new THREE.Group(); group.add(bot);
  add(new THREE.SphereGeometry(0.3, 24, 18), new THREE.MeshStandardMaterial({ color: 0xe6eef6, metalness: 0.5, roughness: 0.22 }), 0, 0, 0, bot);
  add(new THREE.SphereGeometry(0.21, 24, 14, 0, Math.PI * 2, 0, 0.9), dark, 0, 0, 0.11, bot).rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(0.075, 24), lit(0x8ffcff), 0, 0, 0.325, bot);
  const ringA = add(new THREE.TorusGeometry(0.46, 0.022, 8, 48), cyan, 0, 0, 0, bot);
  add(new THREE.ConeGeometry(0.14, 0.4, 16, 1, true), air(CYAN, 0.35), 0, -0.5, 0, bot).rotation.x = Math.PI;
  live.push((t, dt, me) => {
    bot.position.set(3.4 + Math.sin(t * 0.33) * 2.2, 2.55 + Math.sin(t * 2.1) * 0.08, 3.2 + Math.cos(t * 0.27) * 2.4);
    bot.rotation.y = Math.atan2(me.x - bot.position.x, me.z - bot.position.z); ringA.rotation.set(Math.PI / 2 + Math.sin(t * 1.7) * 0.35, Math.cos(t * 1.3) * 0.35, 0);
  });

  // ----- live displays: one on the back wall, and one in every corridor window
  const panes = [];
  const wall = screen(384, 216, 4.2, 2.36); wall.mesh.position.set(7.3, 2.9, -7.55); group.add(wall.mesh); panes.push({ s: wall, kind: 1, z: -7.55, next: 0 });
  let n = 0;
  for (let z = -10.5; z > -24; z -= 3) for (const sx of [-1, 1]) {
    const s = screen(256, 208, 2.1, 1.7); s.mesh.position.set(sx * 2.495, 2, z); s.mesh.rotation.y = -sx * Math.PI / 2; group.add(s.mesh);
    panes.push({ s, kind: n++ % 6, z, next: 0 });
  }
  panes.forEach((p, i) => exhibit(p.s, p.kind, i));
  live.push((t, dt, me) => { for (const p of panes) if (t > p.next && Math.abs(me.z - p.z) < 16) { p.next = t + 0.09; exhibit(p.s, p.kind, t + p.z); } });

  // ----- rings of light inside the corridor's arches, pulsing on towards the hall
  const arch = new THREE.CurvePath();
  const side = [[-2.3, 0.05], [-2.3, 2.6], ...[0.35, 0.7, 1.05, 1.4, Math.PI / 2].map((a) => [-2.3 + 1.25 - 1.25 * Math.cos(a), 2.6 + 1.13 * Math.sin(a)])];
  const pts = [...side, ...side.slice().reverse().map(([x, y]) => [-x, y])];
  for (let i = 1; i < pts.length; i++) arch.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1], 0), new THREE.Vector3(...pts[i], 0)));
  const archGeo = new THREE.TubeGeometry(arch, 90, 0.03, 6);
  const arches = [-8.6, -11.6, -14.6, -17.6, -20.6, -23].map((z) => add(archGeo, lit(CYAN), 0, 0, z));
  live.push((t) => arches.forEach((a, i) => { const k = Math.pow(0.5 + 0.5 * Math.sin(t * 4 - i * 1.05), 3); a.material.color.setHex(CYAN).multiplyScalar(0.18 + 0.82 * k); }));

  // ----- drifting motes of light in the corridor
  const dust = new Float32Array(180 * 3); for (let i = 0; i < 180; i++) dust.set([(Math.random() - 0.5) * 4.4, 0.2 + Math.random() * 3.3, -8 - Math.random() * 15.2], i * 3);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  group.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: 0x8ff6ff, size: 0.035, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  live.push((t, dt) => { for (let i = 0; i < 180; i++) { dust[i * 3 + 2] -= dt * (0.5 + (i % 5) * 0.12); if (dust[i * 3 + 2] < -23.2) dust[i * 3 + 2] = -8; } dg.attributes.position.needsUpdate = true; });

  return { group, solids, update: (t, dt, me, alarm) => live.forEach((f) => f(t, dt, me, alarm)) };
}

export function createRoomTech() {
  const group = new THREE.Group(), live = [];
  const { lit, air, add, screen, dark, steel } = kit(group);
  const cyan = lit(CYAN), amber = lit(AMBER);

  // the hall's hologram, reactor, circuit floor, data walls and dome light, always running here
  const hall = createHallTech(); group.add(hall.group);

  // ----- a time gate standing behind the machine: a vortex inside two turning rings
  const gate = new THREE.Group(); gate.position.set(0, 3.0, -4.6); group.add(gate);
  const vortex = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uK; varying vec2 vP;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x);
        float arms = pow(0.5 + 0.5 * sin(a * 4.0 + r * 16.0 - uT * 3.0), 3.0);
        float edge = smoothstep(1.0, 0.92, r);
        vec3 col = mix(vec3(0.01, 0.04, 0.16), vec3(0.2, 0.75, 1.0), arms) + vec3(0.9, 0.97, 1.0) * smoothstep(0.3, 0.0, r);
        gl_FragColor = vec4(col * (0.8 + uK * 0.8), edge * 0.86);
      }` });
  add(new THREE.CircleGeometry(3.7, 72), vortex, 0, 0, 0, gate);
  add(new THREE.TorusGeometry(3.95, 0.24, 14, 100), dark, 0, 0, 0, gate);
  add(new THREE.TorusGeometry(3.7, 0.045, 8, 100), cyan, 0, 0, 0.1, gate);
  const teeth = new THREE.Group(); gate.add(teeth);
  for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283, b = add(new THREE.BoxGeometry(0.42, 0.62, 0.62), steel, Math.cos(a) * 4.05, Math.sin(a) * 4.05, 0, teeth); b.rotation.z = a; add(new THREE.BoxGeometry(0.06, 0.34, 0.66), k % 3 ? cyan : amber, 0.13, 0, 0, b); }

  // ----- a control console either side, each with a floating display
  const screens = [];
  for (const sx of [-1, 1]) {
    const c = new THREE.Group(); c.position.set(sx * 5.7 + 0.4, 0, -1.6); c.rotation.y = -sx * 0.6; group.add(c);
    add(new THREE.CylinderGeometry(0.34, 0.5, 1.05, 8), dark, 0, 0.52, 0, c);
    add(new THREE.BoxGeometry(1.5, 0.12, 0.7), steel, 0, 1.1, 0.08, c).rotation.x = 0.28;
    for (let k = 0; k < 8; k++) add(new THREE.BoxGeometry(0.11, 0.05, 0.11), k % 3 ? cyan : amber, -0.56 + k * 0.16, 1.2, 0.16, c);
    add(new THREE.TorusGeometry(0.52, 0.035, 8, 40), cyan, 0, 0.06, 0, c).rotation.x = Math.PI / 2;
    const s = screen(256, 208, 1.9, 1.54); s.mesh.position.set(0, 2.55, 0); c.add(s.mesh); screens.push({ s, kind: sx < 0 ? 5 : 3, next: 0, sx });
    add(new THREE.CylinderGeometry(0.75, 0.2, 0.7, 24, 1, true), air(CYAN, 0.1), 0, 1.5, 0, c);
    // a power conduit along the floor to the machine, with charge running down it
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 5.4 + 0.4, 0.06, -1.3), new THREE.Vector3(sx * 4.2 + 0.6, 0.06, 0.3), new THREE.Vector3(sx * 2.4 + 0.8, 0.06, 0.2)]);
    add(new THREE.TubeGeometry(path, 40, 0.07, 8), dark); add(new THREE.TubeGeometry(path, 40, 0.025, 6), cyan, 0, 0.065, 0);
    const beads = [0, 1, 2].map(() => add(new THREE.SphereGeometry(0.09, 12, 8), lit(0xffffff)));
    live.push((t) => beads.forEach((b, i) => { path.getPointAt((t * 0.6 + i / 3) % 1, b.position); b.position.y = 0.13; }));
  }

  let clock = 0;
  return {
    group,
    update(dt, energy = 0) {
      dt = Math.max(0, dt); clock += dt; hall.update(clock, dt, 1, energy);   // a first frame can report a step back in time
      vortex.uniforms.uT.value += dt * (1 + energy * 4); vortex.uniforms.uK.value = energy;
      teeth.rotation.z = clock * 0.12 + energy * Math.sin(clock * 9) * 0.02;
      for (const p of screens) { if (clock > p.next) { p.next = clock + 0.09; exhibit(p.s, p.kind, clock); } p.s.mesh.position.y = 2.55 + Math.sin(clock * 1.2 + p.sx) * 0.05; }
      live.forEach((f) => f(clock));
    },
  };
}
