// The space station, imaginary but built the way the real one is: a long truss carrying big solar wings and white
// radiators, round modules joined end to end, a docking port at each end. createStation() gives the outside, for the
// view from space; createCabin() gives the inside, where you float weightless between the two ways home.
import * as THREE from 'three';
import { createDetail } from './stationdetail.js';

const std = (color, roughness, metalness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const adder = (parent) => (geo, mat, x = 0, y = 0, z = 0, par = parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
const label = (title, sub, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ toneMapped: false, map: picture(512, Math.round(512 * h / w), (g, W, H) => {
  g.fillStyle = '#07131f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#5ff4ff'; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, H - 12);
  g.fillStyle = '#8ef6ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(H * 0.3)}px 'Space Grotesk', Arial, sans-serif`; g.fillText(title, W / 2, H * 0.37);
  g.fillStyle = '#dff9ff'; g.font = `500 ${Math.round(H * 0.2)}px 'Space Grotesk', Arial, sans-serif`; g.fillText(sub, W / 2, H * 0.73);
}) }));

export function createStation() {
  const group = new THREE.Group(), add = adder(group), BIG = 1.5;
  group.scale.setScalar(BIG);
  const hull = std(0xdfe3e8, 0.55, 0.35, { emissive: 0x20242b }), grey = std(0x8b939e, 0.45, 0.7), dark = std(0x2a2f38, 0.5, 0.6), gold = std(0xc99a3e, 0.35, 0.9);
  const cells = picture(128, 512, (g, W, H) => {
    g.fillStyle = '#6b4a1c'; g.fillRect(0, 0, W, H);
    for (let y = 4; y < H; y += 16) for (let x = 4; x < W; x += 20) { g.fillStyle = (x + y) % 3 ? '#8a5f22' : '#a8772c'; g.fillRect(x, y, 17, 13); }
    g.fillStyle = '#d8b46a'; g.fillRect(W / 2 - 2, 0, 4, H);
  });
  const wing = std(0xffffff, 0.4, 0.55, { map: cells, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: cells, emissiveIntensity: 0.22 });
  const tube = (r, len, z, mat = hull) => { add(new THREE.CylinderGeometry(r, r, len, 32), mat, 0, 0, z).rotation.x = Math.PI / 2; for (const e of [-len / 2, len / 2]) add(new THREE.TorusGeometry(r, 0.09, 8, 32), grey, 0, 0, z + e); };
  // the modules, end to end, with a docking port at both ends
  tube(1.7, 4.6, -5.2); tube(2.1, 4.8, 0); tube(1.7, 4.6, 5.2);
  for (const s of [-1, 1]) { tube(0.9, 1.4, s * 8.1, grey); add(new THREE.TorusGeometry(0.95, 0.16, 10, 32), gold, 0, 0, s * 8.85); }
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(1.1, 1.1, 3.6, 24), hull, s * 3.4, 0, 0).rotation.z = Math.PI / 2; add(new THREE.SphereGeometry(1.1, 24, 16), grey, s * 5.2, 0, 0); }
  add(new THREE.CylinderGeometry(0.9, 0.55, 0.7, 6), dark, 0, -2.3, 3);   // the window dome
  for (let z = -6; z <= 6; z += 1.5) for (const a of [0.7, 2.4, 3.9, 5.6]) add(new THREE.BoxGeometry(0.34, 0.2, 0.5), grey, Math.cos(a) * (Math.abs(z) < 2.4 ? 2.14 : 1.74), Math.sin(a) * (Math.abs(z) < 2.4 ? 2.14 : 1.74), z);
  // the truss across the top, with eight solar wings and the radiators
  const beam = (a, b, r) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), m = add(new THREE.CylinderGeometry(r, r, v.length(), 6), grey, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); };
  for (const [y, z] of [[2.7, -0.6], [2.7, 0.6], [3.7, 0]]) beam([-21, y, z], [21, y, z], 0.11);
  for (let x = -21; x < 21; x += 2) { beam([x, 2.7, -0.6], [x + 1, 3.7, 0], 0.05); beam([x + 1, 3.7, 0], [x + 2, 2.7, 0.6], 0.05); beam([x, 2.7, -0.6], [x, 2.7, 0.6], 0.05); }
  beam([0, 1.9, 0], [0, 2.7, 0], 0.4);
  const wings = [];
  for (const x of [-19.5, -13.5, 13.5, 19.5]) {
    const arm = new THREE.Group(); arm.position.set(x, 3.1, 0); group.add(arm); wings.push(arm);
    add(new THREE.CylinderGeometry(0.16, 0.16, 25, 10), dark, 0, 0, 0, arm).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) add(new THREE.PlaneGeometry(4.2, 11), wing, 0, 0, s * 7, arm).rotation.x = -Math.PI / 2;
  }
  for (const x of [-7.5, 7.5]) for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(1.5, 6, 0.08), std(0xf4f6f8, 0.6, 0.2, { emissive: 0x30343c }), x + (i - 1) * 1.7, -0.6, -1.4);
  const lamps = [[-21, 3.7, 0, 0xff4040], [21, 3.7, 0, 0x45ff8a], [0, -2.8, 3, 0xffffff]].map(([x, y, z, c]) => add(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), x, y, z));
  return {
    group,
    portShip: 8.9 * BIG, portCapsule: -8.9 * BIG,   // where a craft's hatch touches, along z
    update(t) { wings.forEach((w, i) => { w.rotation.z = Math.sin(t * 0.06 + i) * 0.25 + 0.3; }); lamps.forEach((l, i) => { l.visible = (t * 1.4 + i * 0.33) % 1 < 0.6; }); },
  };
}

export function createCabin(env) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000); scene.environment = env; scene.environmentIntensity = 0.35;
  const add = adder(scene), R = 3.6, LEN = 28, END = LEN / 2;
  // the eight walls as his body feels them: which way each faces, and how far the middle of him may go toward it
  // (floor, lower right, right, upper right, ceiling, upper left, left, lower left; racks and shelves take up room)
  const NORM = Array.from({ length: 8 }, (_, k) => [Math.sin(k * Math.PI / 4), -Math.cos(k * Math.PI / 4)]);
  const REACH = [2.5, 2.78, 2.48, 2.78, 2.55, 2.78, 2.4, 2.78], REACH_OBJ = [3.0, 3.25, 2.55, 3.25, 2.95, 3.25, 2.5, 3.25];
  scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x39404e, 1.5));
  for (const z of [-11, -5.5, 0, 5.5, 11]) { const l = new THREE.PointLight(0xfff1dd, 9, 11, 1.5); l.position.set(0, 2.1, z); scene.add(l); }
  const panel = picture(256, 256, (g, W) => {
    g.fillStyle = '#d9d6cc'; g.fillRect(0, 0, W, W); g.strokeStyle = '#9b978b'; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, W - 12);
    g.strokeStyle = 'rgba(90,86,76,0.5)'; g.lineWidth = 2; g.strokeRect(22, 22, W - 44, W * 0.4);
    g.fillStyle = '#2f3b52'; g.fillRect(30, W * 0.58, W * 0.34, 40); g.fillStyle = '#b8b3a4'; for (let i = 0; i < 5; i++) g.fillRect(W * 0.52 + i * 20, W * 0.6, 12, 30);
    for (const [x, y] of [[16, 16], [W - 16, 16], [16, W - 16], [W - 16, W - 16]]) { g.fillStyle = '#77736a'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  });
  const wall = std(0xffffff, 0.8, 0.1, { map: panel, side: THREE.DoubleSide }), plain = std(0xd4d1c7, 0.8, 0.1, { side: THREE.DoubleSide }), frame = std(0x8f96a3, 0.4, 0.8), white = std(0xe9ecef, 0.6, 0.15);
  const blue = std(0x2a57a8, 0.6, 0.2), dark = std(0x232a36, 0.6, 0.4), gold = std(0xd7a640, 0.3, 1), orange = std(0xff7a2a, 0.6, 0.1), green = std(0x49a54a, 0.75, 0), skin = std(0x9fd3ff, 0.08, 0.2, { transparent: true, opacity: 0.62 });
  const lit = (color, o = 1) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: o < 1, opacity: o, side: THREE.DoubleSide });
  const strip = lit(0xfff4dc);
  const box = (w, h, d, mat, x, y, z, par) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, par);
  const ball = (r, mat, x, y, z, par) => add(new THREE.SphereGeometry(r, 24, 16), mat, x, y, z, par);
  const can = (r0, r1, h, mat, x, y, z, par) => add(new THREE.CylinderGeometry(r0, r1, h, 24), mat, x, y, z, par);
  const rod = (a, b, r, mat) => { const from = new THREE.Vector3(...a), along = new THREE.Vector3(...b).sub(from), m = can(r, r, along.length(), mat, 0, 0, 0); m.position.copy(from).addScaledVector(along, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()); return m; };
  const sign = (title, sub, x, y, z, ry, w = 1.7) => { const s = label(title, sub, w, w * 0.32); s.position.set(x, y, z); s.rotation.y = ry; scene.add(s); return s; };
  const turn = new THREE.Matrix4(), round = new THREE.Vector3(), ALONG = new THREE.Vector3(0, 0, 1), out = new THREE.Vector3();
  // ----- eight flat walls of panels, with windows left open low on both sides and a big round one underfoot
  const wide = 2 * R * Math.tan(Math.PI / 8), windows = new Set([1, 7].flatMap((s) => [2, 4, 9, 11].map((i) => `${s},${i}`)));
  const panelShape = new THREE.Shape([[-wide / 2, -1], [wide / 2, -1], [wide / 2, 1], [-wide / 2, 1]].map(([a, b]) => new THREE.Vector2(a, b)));
  panelShape.holes.push(new THREE.Path().absarc(0, 0, 0.8, 0, Math.PI * 2, true));
  const pierced = new THREE.ShapeGeometry(panelShape, 40);
  for (let side = 0; side < 8; side++) for (let i = 0; i < LEN / 2; i++) {
    const a = side / 8 * Math.PI * 2, z = -END + 1 + i * 2, x = Math.sin(a) * R, y = -Math.cos(a) * R;
    if (side === 0 && (i === 6 || i === 7)) continue;
    if (windows.has(`${side},${i}`)) { add(new THREE.TorusGeometry(0.8, 0.14, 12, 40), frame, x, y, z).lookAt(0, 0, z); add(pierced, plain, x, y, z).quaternion.setFromRotationMatrix(turn.makeBasis(round.set(Math.cos(a), Math.sin(a), 0), ALONG, out.set(Math.sin(a), -Math.cos(a), 0))); continue; }
    // laid flat along the module: its width goes round the ring, its height along the length
    add(new THREE.PlaneGeometry(wide, 2), wall, x, y, z).quaternion.setFromRotationMatrix(turn.makeBasis(round.set(Math.cos(a), Math.sin(a), 0), ALONG, out.set(Math.sin(a), -Math.cos(a), 0)));
    if (i % 3 === 1 && (side === 3 || side === 5)) { const rail = can(0.04, 0.04, 1.1, blue, x * 0.92, y * 0.92, z); rail.rotation.x = Math.PI / 2; for (const e of [-0.55, 0.55]) ball(0.07, frame, x * 0.945, y * 0.945, z + e); }
  }
  {   // the dome window: a floor plate with a round hole, ringed, with six spokes
    const flat = new THREE.Shape(); flat.moveTo(-wide / 2, -2); flat.lineTo(wide / 2, -2); flat.lineTo(wide / 2, 2); flat.lineTo(-wide / 2, 2); flat.closePath();
    const hole = new THREE.Path(); hole.absarc(0, 0, 1.38, 0, Math.PI * 2, true); flat.holes.push(hole);
    add(new THREE.ShapeGeometry(flat, 48), plain, 0, -R, 0).rotation.x = -Math.PI / 2;
    for (const [r, t] of [[1.4, 0.13], [0.55, 0.05]]) add(new THREE.TorusGeometry(r, t, 12, 48), frame, 0, -R + 0.05, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; rod([Math.cos(a) * 0.55, -R + 0.05, Math.sin(a) * 0.55], [Math.cos(a) * 1.4, -R + 0.05, Math.sin(a) * 1.4], 0.04, frame); }
  }
  for (const a of [Math.PI * 0.75, Math.PI * 1.25]) box(0.3, 0.05, LEN - 1, strip, Math.sin(a) * (R - 0.04), -Math.cos(a) * (R - 0.04), 0).rotation.z = a;
  // where one module is bolted to the next
  for (const z of [-7, -2.2, 2.2, 7]) add(new THREE.TorusGeometry(R * 1.07, 0.14, 6, 8), frame, 0, 0, z).rotation.z = Math.PI / 8;
  // the two hatches
  for (const [s, title, sub] of [[1, 'CAPSULE', 'back to Earth'], [-1, 'SECRET LAB SHIP', 'to the Moon']]) {
    const end = s * END;
    add(new THREE.CircleGeometry(R * 1.1, 8, Math.PI / 8), std(0x9aa0ab, 0.6, 0.4, { side: THREE.DoubleSide }), 0, 0, end);
    add(new THREE.TorusGeometry(1.15, 0.18, 14, 40), frame, 0, -0.15, end - s * 0.08);
    add(new THREE.CircleGeometry(1.1, 40), std(0x3c4452, 0.45, 0.8, { side: THREE.DoubleSide }), 0, -0.15, end - s * 0.05);
    add(new THREE.TorusGeometry(0.38, 0.06, 10, 28), gold, 0, -0.15, end - s * 0.16);
    sign(title, sub, 0, 1.7, end - s * 0.1, s > 0 ? Math.PI : 0, 2.3);
  }

  const live = [];   // things that move by themselves or when used
  const detail = createDetail({ scene, picture, std, R, END, windows, live });
  // ----- the gym: a running belt with cords to hold you down, and a cycle on the wall
  const belt = picture(64, 128, (g, W, H) => { g.fillStyle = '#1b222d'; g.fillRect(0, 0, W, H); g.fillStyle = '#3a4658'; for (let y = 0; y < H; y += 16) g.fillRect(0, y, W, 6); });
  belt.wrapS = belt.wrapT = THREE.RepeatWrapping;
  const RUN = { y: -2.72, z: 9 };
  box(1.15, 0.16, 2.2, white, 0, RUN.y - 0.14, RUN.z); box(0.85, 0.02, 1.9, std(0xffffff, 0.8, 0.2, { map: belt }), 0, RUN.y - 0.05, RUN.z);
  for (const x of [-0.6, 0.6]) { rod([x, -R, RUN.z - 0.8], [x, RUN.y - 0.2, RUN.z - 0.8], 0.07, frame); rod([x, RUN.y, RUN.z - 0.9], [x, RUN.y + 1.2, RUN.z - 1.0], 0.04, frame); }
  const cords = [-1, 1].map((s) => { const m = rod([s * 0.55, RUN.y, RUN.z], [s * 0.2, RUN.y + 0.95, RUN.z], 0.018, orange); m.visible = false; return m; });
  rod([0, RUN.y - 0.1, RUN.z - 1.06], [0, RUN.y + 1.25, RUN.z - 1.06], 0.04, frame);
  const readout = box(0.6, 0.34, 0.05, lit(0x1fd6e8), 0, RUN.y + 1.25, RUN.z - 1.02);
  const bike = new THREE.Group(); bike.position.set(R - 0.75, -0.7, 10.2); bike.rotation.y = -Math.PI / 2; scene.add(bike);
  box(0.9, 0.12, 0.16, frame, 0, 0, 0, bike); box(0.34, 0.1, 0.18, dark, -0.35, 0.32, 0, bike); rod([0, 0, 0], [0, 0, 0], 0.001, frame);
  for (const [x, h] of [[-0.35, 0.32], [0.4, 0.55]]) can(0.035, 0.035, h, frame, x, h / 2, 0, bike);
  box(0.06, 0.06, 0.5, dark, 0.4, 0.56, 0, bike);
  const wheel = new THREE.Group(); wheel.position.set(0.1, -0.05, 0); bike.add(wheel);
  add(new THREE.TorusGeometry(0.24, 0.04, 10, 32), orange, 0, 0, 0, wheel); box(0.46, 0.04, 0.04, frame, 0, 0, 0, wheel); box(0.04, 0.46, 0.04, frame, 0, 0, 0, wheel);
  sign('GYM', '2 hours of exercise a day', -R + 0.06, 0.9, 9.5, Math.PI / 2);
  // ----- the kitchen: a table of food pouches on one side, the water tap on the other
  box(0.12, 1.1, 2.4, white, R - 0.55, -0.55, 4.5); rod([R - 0.5, -0.55, 4.5], [R, -0.55, 4.5], 0.07, frame);
  const food = [0xd9534f, 0xf0ad4e, 0x5cb85c, 0x5bc0de, 0xe9d8a6, 0xb07ad8].map((c, i) => box(0.09, 0.28, 0.36, std(c, 0.5, 0.2), R - 0.66, -0.25 - (i % 2) * 0.5, 3.6 + Math.floor(i / 2) * 0.8));
  const tortilla = can(0.24, 0.24, 0.025, std(0xe8c98a, 0.9, 0), R - 1.2, 0.35, 4.6);
  live.push((t) => { tortilla.rotation.set(t * 0.9, 0, 1.2 + Math.sin(t * 0.4) * 0.3); tortilla.position.y = 0.35 + Math.sin(t * 0.7) * 0.12; });
  box(0.3, 1.4, 1.0, std(0x9aa4b2, 0.4, 0.7), -R + 0.2, -0.3, 4.6); can(0.07, 0.07, 0.3, frame, -R + 0.45, -0.15, 4.6).rotation.z = Math.PI / 2; box(0.03, 0.14, 0.5, lit(0x58d6ff), -R + 0.37, 0.2, 4.6);
  const blob = ball(0.17, skin, -R + 0.85, -0.15, 4.6);
  sign('KITCHEN', 'no crumbs, no open cups', R - 0.06, 0.9, 4.5, -Math.PI / 2);
  // ----- the laboratory: a sealed glove box and racks of screens on one side, a lettuce garden on the other
  box(0.9, 0.9, 1.5, white, R - 0.5, -0.45, -3.6); box(0.04, 0.55, 1.15, lit(0x9fe8ff, 0.35), R - 0.98, -0.3, -3.6);
  for (const z of [-3.95, -3.25]) add(new THREE.TorusGeometry(0.17, 0.05, 10, 24), dark, R - 0.99, -0.55, z).rotation.y = Math.PI / 2;
  const sample = add(new THREE.IcosahedronGeometry(0.16, 0), std(0x9d7bff, 0.3, 0.3, { emissive: 0x3d2a80 }), R - 0.9, -0.25, -3.6);
  const screens = [];
  for (let i = 0; i < 6; i++) { const z = -5.6 + (i % 3) * 2.0, y = 0.65 + Math.floor(i / 3) * 0.62; box(0.08, 0.52, 0.8, dark, R - 0.12, y, z); screens.push(box(0.02, 0.4, 0.68, lit(i % 2 ? 0x1c6f8a : 0x2a4f9a), R - 0.17, y, z)); for (let k = 0; k < 3; k++) box(0.01, 0.03, 0.45 - k * 0.09, lit(0xbff6ff), R - 0.19, y + 0.1 - k * 0.1, z - 0.05); }
  live.push((t) => { sample.rotation.set(t * 0.6, t * 0.8, 0); });
  const leaves = [];
  for (let shelf = 0; shelf < 2; shelf++) {
    const y = -1.1 + shelf * 1.05;
    box(0.7, 0.12, 2.6, white, -R + 0.38, y, -4.2); box(0.62, 0.04, 2.5, std(0x5a4030, 1, 0), -R + 0.38, y + 0.08, -4.2);
    box(0.5, 0.04, 2.5, lit(0xff6ad5), -R + 0.34, y + 0.78, -4.2);
    for (let i = 0; i < 6; i++) { const head = new THREE.Group(); head.position.set(-R + 0.42, y + 0.1, -5.25 + i * 0.42); scene.add(head); leaves.push(head);
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; ball(0.1, green, Math.cos(a) * 0.11, 0.09 + (k % 2) * 0.05, Math.sin(a) * 0.11, head).scale.set(1, 0.55, 1); } ball(0.09, std(0x8fd66a, 0.7, 0), 0, 0.17, 0, head); }
  }
  sign('PLANT LAB', 'lettuce grown in space', -R + 0.06, 1.12, -4.2, Math.PI / 2);
  // ----- where you sleep: two padded crew stations, each a niche with a quilted sleeping bag tied to the wall, a curtain
  // and a reading light. One crew member is asleep; the other bag is empty with its mouth open. (Nobody needs a bed in
  // weightless space, but a bag is tied down so they do not drift about in the night.)
  const quilt = picture(256, 256, (g, W) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, W, W);
    const puff = g.createRadialGradient(W / 2, W / 2, 6, W / 2, W / 2, W * 0.5); puff.addColorStop(0, '#ffffff'); puff.addColorStop(1, '#6e6e6e'); g.fillStyle = puff; g.fillRect(0, 0, W, W);
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, W); g.moveTo(W, 0); g.lineTo(0, W); g.moveTo(W / 2, 0); g.lineTo(W, W / 2); g.lineTo(W / 2, W); g.lineTo(0, W / 2); g.closePath(); g.stroke();
  });
  quilt.wrapS = quilt.wrapT = THREE.RepeatWrapping; quilt.repeat.set(5, 4);
  const profile = new THREE.SplineCurve([[0.02, -0.98], [0.17, -0.94], [0.28, -0.84], [0.335, -0.62], [0.355, -0.2], [0.375, 0.25], [0.4, 0.6], [0.37, 0.79], [0.27, 0.9]].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(56);
  const across = (y) => { let k = 1; while (k < profile.length - 1 && profile[k].y < y) k++; const a = profile[k - 1], b = profile[k], f = (y - a.y) / Math.max(1e-4, b.y - a.y); return a.x + (b.x - a.x) * Math.min(1, Math.max(0, f)); };
  const FLAT = 0.62, wake = [], sleepers = [];
  const net = picture(128, 128, (g, W) => { g.clearRect(0, 0, W, W); g.strokeStyle = 'rgba(30,30,34,0.9)'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * W / 8, 0); g.lineTo(i * W / 8, W); g.moveTo(0, i * W / 8); g.lineTo(W, i * W / 8); g.stroke(); } });
  for (let i = 0; i < 2; i++) {
    const z = -8.6 - i * 2.0, cub = new THREE.Group(); cub.position.set(R - 0.1, -0.2, z); cub.rotation.y = -Math.PI / 2; cub.scale.setScalar(1.2);   // roomy enough for anyone, cape and kit and all
    scene.add(cub);   // its +z points out into the room
    const shell = std(0x56647a, 0.8, 0.1), pad = std(0xcfd3da, 0.95, 0), cloth = std(i ? 0x2a57a8 : 0x2f7d6a, 0.92, 0, { map: quilt, bumpMap: quilt, bumpScale: 1.4, side: THREE.DoubleSide }), inner = std(i ? 0x14284f : 0x123a30, 1, 0, { side: THREE.DoubleSide }), web = std(0x1f2430, 0.9, 0), steel = std(0xc3c9d2, 0.3, 0.9);
    box(1.45, 2.3, 0.16, shell, 0, 0, 0.0, cub); box(1.45, 0.08, 0.6, pad, 0, 1.1, 0.27, cub); box(1.45, 0.08, 0.6, pad, 0, -1.1, 0.27, cub);   // back, roof, floor
    for (const e of [-0.75, 0.75]) box(0.08, 2.2, 0.55, white, e, 0, 0.27, cub);   // the dividers
    for (const e of [-0.7, 0.7]) box(0.04, 2.0, 0.5, pad, e * 0.98, 0, 0.27, cub);   // padded inside the dividers
    // the bag
    const bag = new THREE.Group(); bag.position.set(0, -0.07, 0.3); cub.add(bag);
    const body = add(new THREE.LatheGeometry(profile, 40), cloth, 0, 0, 0, bag); body.scale.set(1, 1, FLAT);
    add(new THREE.CircleGeometry(0.27, 32), inner, 0, 0.86, 0, bag).rotation.x = -Math.PI / 2;   // dark inside the open mouth
    add(new THREE.TorusGeometry(0.28, 0.028, 10, 36), white, 0, 0.9, 0, bag).scale.set(1, 1, 1);   // the rolled edge of the opening
    bag.children[bag.children.length - 1].rotation.x = Math.PI / 2; bag.children[bag.children.length - 1].scale.set(1, FLAT * 1.1, 1);
    // zip down the front, with its pull
    const zipPts = []; for (let y = -0.8; y <= 0.82; y += 0.1) zipPts.push(new THREE.Vector3(0, y, across(y) * FLAT + 0.006));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zipPts), 28, 0.009, 6, false), web, 0, 0, 0, bag);
    box(0.03, 0.07, 0.014, steel, 0, i ? -0.1 : 0.7, across(i ? -0.1 : 0.7) * FLAT + 0.012, bag);
    // webbing round it, with a buckle each, and straps to hooks on the wall
    for (const y of [-0.55, 0.0, 0.5]) {
      const band = add(new THREE.TorusGeometry(across(y) + 0.012, 0.022, 6, 40), web, 0, y, 0, bag); band.rotation.x = Math.PI / 2; band.scale.set(1, FLAT, 1);
      box(0.07, 0.055, 0.018, steel, 0.0, y, across(y) * FLAT + 0.022, bag);
      for (const s of [-1, 1]) { const len = 0.34; box(0.04, 0.012, len, web, s * (across(y) + 0.02), y, -len / 2 - 0.02, bag); can(0.025, 0.025, 0.03, gold, s * (across(y) + 0.02), y, -len - 0.04, bag).rotation.x = Math.PI / 2; }
    }
    // the person, or not
    if (!i) {
      const head = new THREE.Group(); head.position.set(0, 0.98, -0.01); head.rotation.set(-0.2, 0.25, 0.08); bag.add(head);
      const hide = std(0xd9a47c, 0.55, 0), hair = std(0x2b1d14, 0.8, 0);
      add(new THREE.SphereGeometry(0.125, 28, 20), hide, 0, 0, 0, head).scale.set(0.93, 1.1, 1);
      add(new THREE.SphereGeometry(0.133, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.012, -0.01, head).scale.set(0.95, 1.1, 1.02);
      add(new THREE.CylinderGeometry(0.131, 0.131, 0.05, 28, 1, true), std(0x1d2d4a, 0.8, 0, { side: THREE.DoubleSide }), 0, 0.01, 0, head);   // the sleep mask's band
      const patch = add(new THREE.SphereGeometry(0.128, 20, 10, -0.75, 1.5, 1.35, 0.38), std(0x1d2d4a, 0.8, 0), 0, 0, 0.004, head); patch.scale.set(1, 1, 1.005);
      add(new THREE.SphereGeometry(0.018, 10, 8), hide, 0, -0.025, 0.13, head).scale.set(1, 1.3, 1.1);   // a nose
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.026, 10, 8), hide, s * 0.118, -0.005, 0, head).scale.set(0.5, 1.2, 0.8);   // ears
      const neck = add(new THREE.TorusGeometry(0.135, 0.045, 10, 28, Math.PI * 1.5), std(0x4a5568, 0.9, 0), 0, 0.82, 0, bag); neck.rotation.x = Math.PI / 2; neck.rotation.z = Math.PI * 0.75; neck.scale.set(1, FLAT * 1.4, 1);   // a U-shaped neck pillow
      // arms floated out of the armholes, loose in the zero gravity
      const sleeve = std(0x3a5a8c, 0.85, 0), arms = [];
      for (const s of [-1, 1]) {
        const arm = new THREE.Group(); arm.position.set(s * 0.37, 0.52, 0.02); bag.add(arm); arms.push([arm, s]);
        add(new THREE.CapsuleGeometry(0.05, 0.3, 6, 12), sleeve, 0, 0.17, 0, arm); const fore = new THREE.Group(); fore.position.set(0, 0.34, 0); arm.add(fore);
        add(new THREE.CapsuleGeometry(0.043, 0.26, 6, 12), sleeve, 0, 0.14, 0, fore); add(new THREE.SphereGeometry(0.045, 12, 10), hide, 0, 0.3, 0, fore).scale.set(0.9, 1.15, 0.7);
        arm.rotation.z = -s * 1.0; fore.rotation.z = s * 0.85; fore.userData.base = s * 0.85;
      }
      sleepers.push({ bag, body, head, arms });
    } else {
      const mask = new THREE.Group(); mask.position.set(0.12, 0.35, 0.5); cub.add(mask);   // the sleep mask has floated off
      const m = add(new THREE.SphereGeometry(0.07, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), std(0x1d2d4a, 0.8, 0), 0, 0, 0, mask); m.scale.set(1.5, 0.5, 1); m.rotation.x = -0.4;
      add(new THREE.TorusGeometry(0.1, 0.008, 6, 24, Math.PI), web, 0, 0.01, -0.02, mask).rotation.x = 0.4;
      wake.push(mask);
    }
    // a privacy curtain on a rail, gathered to one side
    const gather = new THREE.PlaneGeometry(0.34, 2.05, 26, 1), gp = gather.attributes.position;
    for (let k = 0; k < gp.count; k++) gp.setZ(k, Math.sin(gp.getX(k) * 36) * 0.035);
    gather.computeVertexNormals();
    add(gather, std(i ? 0x5b6c8a : 0x4d6d63, 0.95, 0, { side: THREE.DoubleSide }), i ? -0.57 : 0.57, -0.02, 0.56, cub);
    add(new THREE.CylinderGeometry(0.014, 0.014, 1.4, 8), steel, 0, 1.05, 0.56, cub).rotation.z = Math.PI / 2;
    // a reading light and a bag-net pocket on the back, and a card from home
    box(0.2, 0.05, 0.06, white, 0.5, 0.96, 0.12, cub); box(0.16, 0.012, 0.045, lit(0xffe2a8), 0.5, 0.934, 0.12, cub);
    add(new THREE.PlaneGeometry(0.34, 0.3), new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide }), -0.5, -0.15, 0.09, cub);
    box(0.34, 0.34, 0.01, std(0x2b2f3a, 0.8, 0), -0.5, -0.15, 0.085, cub);
    const card = add(new THREE.PlaneGeometry(0.17, 0.12), new THREE.MeshBasicMaterial({ map: picture(170, 120, (g, W, H) => { const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#5fa8e8'); sky.addColorStop(1, '#bfe3ff'); g.fillStyle = sky; g.fillRect(0, 0, W, H); g.fillStyle = '#4c9a3c'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.7); g.quadraticCurveTo(W * 0.4, H * 0.5, W, H * 0.75); g.lineTo(W, H); g.fill(); g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(W * 0.78, H * 0.26, 14, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(0, 0, W, H); }), toneMapped: false }), 0.1, 0.55, 0.09, cub);
    card.rotation.z = i ? 0.08 : -0.06;
  }
  live.push((t) => {
    for (const s of sleepers) {   // a slow breath, the arms drifting and the head nodding a little
      const b = 1 + 0.014 * Math.sin(t * 1.15); s.body.scale.set(b, 1, FLAT * (1 + 0.02 * Math.sin(t * 1.15)));
      s.head.rotation.z = 0.08 + 0.05 * Math.sin(t * 0.37); s.head.rotation.x = -0.2 + 0.03 * Math.sin(t * 0.29);
      s.arms.forEach(([arm, side], k) => { arm.rotation.z = -side * (1.0 + 0.1 * Math.sin(t * 0.5 + k * 2)); arm.rotation.x = 0.1 * Math.sin(t * 0.43 + k); arm.children[1].rotation.z = arm.children[1].userData.base + 0.15 * Math.sin(t * 0.61 + k); });
    }
    wake.forEach((m) => { m.position.y = 0.35 + 0.05 * Math.sin(t * 0.7); m.position.x = 0.12 + 0.04 * Math.sin(t * 0.45); m.rotation.set(t * 0.2, t * 0.3, 0); });
  });
  sign('SLEEP', 'bags tied to the wall', R - 0.08, 1.36, -9.6, -Math.PI / 2, 1.1);
  for (let i = 0; i < 2; i++) {
    const suit = new THREE.Group(); suit.position.set(-R + 0.55, -0.35, -8.6 - i * 1.8); suit.rotation.y = Math.PI / 2; scene.add(suit);
    add(new THREE.CapsuleGeometry(0.34, 0.5, 8, 20), white, 0, 0.15, 0, suit); ball(0.27, white, 0, 0.88, 0, suit); ball(0.2, std(0xc99a3e, 0.08, 1), 0, 0.88, 0.12, suit);
    box(0.5, 0.62, 0.24, std(0xc3c9d2, 0.5, 0.3), 0, 0.22, -0.34, suit); box(0.26, 0.18, 0.06, dark, 0, 0.2, 0.34, suit);
    for (const s of [-1, 1]) { const arm = add(new THREE.CapsuleGeometry(0.12, 0.55, 6, 14), white, s * 0.47, 0.12, 0, suit); arm.rotation.z = s * 0.3; add(new THREE.CapsuleGeometry(0.15, 0.6, 6, 14), white, s * 0.18, -0.72, 0, suit); add(new THREE.TorusGeometry(0.13, 0.03, 8, 20), orange, s * 0.555, -0.14, 0, suit).rotation.x = Math.PI / 2; }
  }
  sign('SPACEWALK SUITS', 'a spacecraft you wear', -R + 0.06, 1.14, -9.5, Math.PI / 2);
  // ----- cargo bags strapped overhead, and cables
  for (let i = 0; i < 16; i++) { const z = -12 + i * 1.6, s = i % 2 ? 1 : -1; if (Math.abs(z) < 2) continue; const bag = box(0.75, 0.42, 0.62, i % 3 ? white : std(0xc9b48a, 0.9, 0), s * 0.95, R - 0.3, z); bag.rotation.y = i * 0.3; box(0.77, 0.04, 0.1, blue, 0, -0.2, 0, bag); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) rod([s * 2.45, 2.45, -13 + i * 4.4], [s * 2.3, 2.2, -10.8 + i * 4.4], 0.035, i % 2 ? dark : gold);
  // ----- the helper robot, a floating ball with a face
  const robot = new THREE.Group(); robot.position.set(-1.2, 0.8, 1.9); scene.add(robot);
  ball(0.27, white, 0, 0, 0, robot); add(new THREE.CircleGeometry(0.17, 32), dark, 0, 0, 0.268, robot);
  const eyes = [-0.06, 0.06].map((x) => add(new THREE.CircleGeometry(0.028, 16), lit(0x6ff2ff), x, 0.03, 0.272, robot));
  add(new THREE.TorusGeometry(0.29, 0.02, 8, 40), blue, 0, 0, 0, robot).rotation.x = Math.PI / 2;
  // ----- little things that drift about, because nothing falls here
  const mesh = (geo, mat) => new THREE.Mesh(geo, mat);
  const duck = new THREE.Group();
  { const yel = std(0xffd23a, 0.5, 0), bill = std(0xff8a2a, 0.5, 0); ball(0.11, yel, 0, 0, 0, duck).scale.set(1, 0.8, 1.25); ball(0.07, yel, 0, 0.1, 0.1, duck); box(0.07, 0.02, 0.05, bill, 0, 0.09, 0.19, duck); ball(0.012, dark, 0.035, 0.12, 0.15, duck); ball(0.012, dark, -0.035, 0.12, 0.15, duck); }
  const drift = (m, at, r) => { m.position.set(...at); scene.add(m); const k = () => (Math.random() - 0.5); return { m, p: m.position.clone(), v: new THREE.Vector3(k() * 0.3, k() * 0.3, k() * 0.3), w: new THREE.Vector3(k() * 1.4, k() * 1.4, k() * 1.4), r }; };
  const loose = [
    drift(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 12), std(0x3fa9ff, 0.2, 0.3)), [-1.6, 0.9, 6.2], 0.16),
    drift(mesh(new THREE.BoxGeometry(0.34, 0.24, 0.03), std(0x161b25, 0.3, 0.6, { emissive: 0x1d6a80 })), [1.7, 0.5, -1.4], 0.2),
    drift(mesh(new THREE.SphereGeometry(0.11, 16, 12), orange), [1.4, 1.4, 6.0], 0.11),
    drift(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), std(0xe8e8ee, 0.3, 0.8)), [-1.5, -0.6, -2.6], 0.13),
    drift(mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), std(0xc9cdd6, 0.3, 0.9)), [-1.9, -0.2, -6.3], 0.13),
    drift(duck, [0.6, 1.3, -6.8], 0.15),
    drift(mesh(new THREE.BoxGeometry(0.3, 0.025, 0.22), std(0xf1ede2, 0.8, 0)), [-0.8, -0.4, 7.4], 0.18),
    drift(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), std(0x2a57a8, 0.3, 0.6)), [1.2, -0.5, 1.0], 0.1),
    drift(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), std(0xd9534f, 0.3, 0.6)), [-0.3, 1.5, -9.0], 0.1),
    drift(mesh(new THREE.SphereGeometry(0.09, 20, 14), skin), [0.3, 0.6, -2.0], 0.09),   // drops of water, each a wobbling ball
    drift(mesh(new THREE.SphereGeometry(0.06, 20, 14), skin), [-0.9, 1.2, 3.4], 0.06),
    drift(mesh(new THREE.SphereGeometry(0.12, 20, 14), skin), [1.0, -0.1, 8.0], 0.12),
    drift(mesh(new THREE.BoxGeometry(0.14, 0.2, 0.05), std(0xe9d8a6, 0.5, 0.2)), [-1.4, 0.4, -11.0], 0.12),   // a food pouch
  ];
  // the Earth going by outside
  const loader = new THREE.TextureLoader(), map = (f) => { const t = loader.load(f); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const earth = add(new THREE.SphereGeometry(200, 128, 96), new THREE.MeshBasicMaterial({ map: map('textures/earth.jpg'), color: 0xc4d6ff }), 0, -230, 0);
  earth.add(new THREE.Mesh(new THREE.SphereGeometry(201.5, 128, 96), new THREE.MeshBasicMaterial({ alphaMap: loader.load('textures/earth_clouds.jpg'), transparent: true, opacity: 0.9, depthWrite: false })));
  earth.rotation.z = 1.2;

  // ----- the things you can do: where to float to, what the button says, and what you learn
  const spot = (id, x, y, z, prompt) => ({ id, at: new THREE.Vector3(x, y, z), prompt });
  const things = [
    spot('run', 0, -1.8, 9, 'Run on the belt'), spot('bike', 2.0, -0.5, 10.2, 'Spin the cycle'),
    spot('eat', 2.1, -0.4, 4.5, 'Have a meal'), spot('drink', -2.1, -0.2, 4.6, 'Get some water'),
    spot('look', 0, -2.0, 0, 'Look down at the Earth'), spot('talk', -1.2, 0.8, 1.9, 'Ask the robot'),
    spot('lab', 2.0, -0.3, -3.6, 'Run the experiment'), spot('plants', -2.1, -0.2, -4.2, 'Water the plants'),
    spot('sleep', 2.0, -0.2, -9.6, 'Rest in a sleeping bag'), spot('suit', -2.0, -0.2, -9.5, 'Suit up for a spacewalk'),
  ];
  const facts = [
    'The real station circles the Earth about every 90 minutes, so its crew sees around 16 sunrises a day.',
    'People have lived on the International Space Station without a break since November 2000.',
    'It is about as long as a football pitch, and was built piece by piece in orbit.',
    'You are not beyond gravity up here. You and the station are falling round the Earth together.',
  ];
  let kickT = 0, told = 0, watered = 0, grown = 0.75, doing = null, spun = 0, mouth = null, said = '', saidFor = 0, near = null;
  const at = new THREE.Vector3(), vel = new THREE.Vector3(), mid = new THREE.Vector3();
  // lean: how far he has tipped over to travel head first; heading: which way his head leads
  const pose = { lean: 0.35, heading: 0, go: 0, rest: 0, bagTop: 0.8, spin: 0, spinV: 0, flip: 0, flipV: 0, bank: 0, push: 0, kick: 0, fov: 0, shake: 0 }, eye = new THREE.Vector3(), follow = new THREE.Vector3(), look = new THREE.Quaternion(), down = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0, 'YXZ'));
  const say = (text, secs = 7) => { said = text; saidFor = secs; };
  // the loose things: shoved when he flies through them, drifting on, bouncing off the walls
  function driftThings(dt, t) {
    mid.set(at.x, at.y + 0.9, at.z);
    loose.forEach((o, i) => {
      const dx = o.p.x - mid.x, dy = o.p.y - mid.y, dz = o.p.z - mid.z, d = Math.hypot(dx, dy, dz), touch = o.r + 0.5;
      if (d < touch && d > 1e-3) {
        const nx = dx / d, ny = dy / d, nz = dz / d, into = Math.max(0, vel.x * nx + vel.y * ny + vel.z * nz) * 1.15 + (touch - d) * 2.5, calm = Math.min(1, dt * 8);
        o.v.x += nx * into; o.v.y += ny * into; o.v.z += nz * into;
        o.w.x += (Math.random() - 0.5) * into * calm * 2; o.w.y += (Math.random() - 0.5) * into * calm * 2; o.w.z += (Math.random() - 0.5) * into * calm * 2;
      }
      o.v.clampLength(0, 5); o.v.multiplyScalar(Math.exp(-0.02 * dt)); o.p.addScaledVector(o.v, dt);
      for (let k = 0; k < 8; k++) {
        const [nx, ny] = NORM[k], over = o.p.x * nx + o.p.y * ny - (REACH_OBJ[k] - o.r);
        if (over > 0) { o.p.x -= nx * over; o.p.y -= ny * over; const vn = o.v.x * nx + o.v.y * ny; if (vn > 0) { o.v.x -= 1.6 * vn * nx; o.v.y -= 1.6 * vn * ny; } }
      }
      if (Math.abs(o.p.z) > END - 1.2) { o.p.z = Math.sign(o.p.z) * (END - 1.2); o.v.z *= -0.6; }
      o.m.position.copy(o.p); o.m.rotation.x += o.w.x * dt; o.m.rotation.y += o.w.y * dt; o.m.rotation.z += o.w.z * dt;
      if (o.m.material === skin) o.m.scale.set(1 + 0.09 * Math.sin(t * 5.1 + i), 1 + 0.09 * Math.sin(t * 6.3 + i * 2), 1 + 0.09 * Math.sin(t * 4.4 + i * 3));
    });
  }
  return {
    scene, at, pose, things,
    // in through the hatch you docked at
    enter(me, by = 'ship') { const end = by === 'capsule' ? 1 : -1; at.set(0, -0.9, (END - 3) * end); vel.set(0, 0, 0); me.yaw = by === 'capsule' ? 0 : Math.PI; me.pitch = -0.08; eye.set(0, 1, (END - 0.6) * end); Object.assign(pose, { lean: 0.35, heading: 0, go: 0, rest: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, bank: 0, push: 0, kick: 0, fov: 0, shake: 0 }); doing = near = null; saidFor = 0; kickT = 0; },
    // back in from a spacewalk, beside the suits
    back(me) { at.set(-1.2, -0.9, -8.4); vel.set(0, 0, 0); me.yaw = Math.PI / 2; me.pitch = -0.05; eye.set(1.6, 0.8, -8.4); Object.assign(pose, { lean: 0.12, heading: -Math.PI / 2, go: 0, rest: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, bank: 0, push: 0, kick: 0, fov: 0, shake: 0 }); doing = near = null; kickT = 0; say('Back inside. The airlock is sealed and the suit is hung up again.'); },
    // the E key beside something
    use() {
      if (doing) { doing = null; say('You push off again.', 2); return true; }
      if (!near) return false;
      const id = near.id; vel.set(0, 0, 0);
      if (id === 'run' || id === 'sleep' || id === 'look') doing = { id, t: 0 };
      if (id === 'run') say('Cords pull you down onto the belt, so your legs and bones have work to do. Move to stop.', 9);
      else if (id === 'sleep') say('Crews sleep in bags tied to the wall, so they do not drift about in the night. Move to get up.', 9);
      else if (id === 'look') say('The dome window. The real station’s one was added in 2010, for watching the Earth and the robot arm.', 9);
      else if (id === 'bike') { spun = 6; say('A cycle with no saddle needed: your feet clip to the pedals and you hold on.'); }
      else if (id === 'eat') { mouth = { m: food[told % food.length], t: 0 }; say('Tortillas instead of bread: crumbs would float into the machines.'); }
      else if (id === 'drink') { mouth = { m: blob, t: 0 }; say('Water floats as a ball. The station recycles nearly all of it, even the moisture you breathe out.'); }
      else if (id === 'talk') { say(facts[told++ % facts.length]); }
      else if (id === 'lab') { spun = Math.max(spun, 0.01); screens.forEach((s, i) => s.material.color.setHex((i + told) % 2 ? 0x1f9a7a : 0x6a3fb0)); told++; say('Sample checked. Without weight, crystals and flames behave differently, so scientists study them up here.'); }
      else if (id === 'plants') { watered++; grown = Math.min(1.5, grown + 0.25); say(grown >= 1.5 ? 'A full crop. Astronauts first ate lettuce grown on the real station in 2015.' : 'Watered. The pink light is the red and blue that leaves like best.'); }
      else if (id === 'suit') return 'walk';   // out through the airlock: journey.js takes it from here
      return true;
    },
    // drift about: a push gets you moving, and you keep going until you catch something. Look up or down to climb or dive
    step(dt, t, me, fx, fz, camera, fy = 0) {
      const c = Math.cos(me.yaw), s = Math.sin(me.yaw), moving = Math.hypot(fx, fz) > 0.3 || !!fy;
      if (doing && moving && doing.t > 0.4) doing = null;
      const up = Math.sin(me.pitch), ahead = Math.cos(me.pitch);
      let hit = 0, thrust = 0, wall = null;
      kickT = Math.max(0, kickT - dt);
      if (!doing) {
        const level = Math.max(ahead, 0.75);   // looking right down or up, you still get along
        const ax = fx * c + fz * s * level, az = -fx * s + fz * c * level, ay = fy - fz * up;
        thrust = Math.min(1.2, Math.hypot(ax, ay, az));
        vel.x += ax * 5 * dt; vel.y += ay * 5 * dt; vel.z += az * 5 * dt;
        const top = vel.length(); if (top > 4.6) vel.multiplyScalar(4.6 / top);
        at.addScaledVector(vel, dt);
        // the walls are real: he can reach them, bounce off them (and tumble), and kick off from them
        for (let k = 0; k < 8; k++) {
          const [nx, ny] = NORM[k], over = at.x * nx + (at.y + 0.9) * ny - REACH[k];
          if (over > -0.07) wall = NORM[k];
          if (over > 0) {
            at.x -= nx * over; at.y -= ny * over;
            const vn = vel.x * nx + vel.y * ny;
            if (vn > 0) { vel.x -= 1.3 * vn * nx; vel.y -= 1.3 * vn * ny; vel.z *= 0.92; hit = Math.max(hit, vn); }
          }
        }
        if (wall && kickT <= 0 && thrust > 0.3 && -(ax * wall[0] + ay * wall[1]) > 0.45 * thrust && vel.x * wall[0] + vel.y * wall[1] < 1) {
          vel.x -= wall[0] * 2.4; vel.y -= wall[1] * 2.4; kickT = 0.45; pose.kick = 1; hit = Math.max(hit, 0.55);   // legs bent, then a shove off the wall
        }
        vel.multiplyScalar(Math.exp(-(thrust > 0.15 ? 0.1 : wall ? 1.7 : 0.62) * dt));   // coasting: it takes a while to stop, unless he grabs hold
        if (Math.abs(at.z) > END - 1) { at.z = Math.sign(at.z) * (END - 1); vel.z = 0; }
      } else {
        doing.t += dt; vel.set(0, 0, 0);
        const to = doing.id === 'run' ? mid.set(0, RUN.y, RUN.z) : doing.id === 'sleep' ? mid.set(R - 0.46, -0.5, -10.6) : mid.set(0, -1.7, 1.9);
        at.lerp(to, Math.min(1, dt * 4));
      }
      const speed = Math.hypot(vel.x, vel.y, vel.z), flat = Math.hypot(vel.x, vel.z);
      // only going forward or sideways does he stretch out head first; backing away he stays facing the way you look
      const onward = -(vel.x * s + vel.z * c), back = onward < -0.25;
      // even the gentlest drift tips him over head first; floating still he is curled and tilted, never standing on air
      pose.go += ((back ? 0 : Math.min(1, speed / 0.55)) - pose.go) * Math.min(1, dt * 4.5);
      pose.rest += ((doing?.id === 'sleep' ? 1 : 0) - pose.rest) * Math.min(1, dt * 3);   // 1 when he is zipped into the bag
      pose.lean = (0.3 + 1.12 * pose.go - (speed > 0.2 ? Math.atan2(vel.y, flat + 0.001) * 0.7 * pose.go : 0) + Math.sin(t * 0.9) * 0.04) * (1 - pose.rest);
      const want = pose.rest > 0.05 ? -Math.PI / 2 : flat > 0.25 && !back ? Math.atan2(vel.x, vel.z) : me.yaw + Math.PI;   // asleep, he faces out into the room
      // a knock sets him turning end over end, and he settles again with a little wobble; he banks into turns
      if (hit > 0.5) { pose.spinV += (Math.random() < 0.5 ? -1 : 1) * Math.min(4.5, hit * 1.7); pose.flipV += (Math.random() - 0.3) * Math.min(3.2, hit * 1.2); }
      pose.spinV += (-pose.spin * 3 - pose.spinV * 1.3) * dt; pose.spin += pose.spinV * dt;
      pose.flipV += (-pose.flip * 3.4 - pose.flipV * 1.8) * dt; pose.flip += pose.flipV * dt;
      const turnBy = Math.atan2(Math.sin(want - pose.heading), Math.cos(want - pose.heading));
      pose.bank += (Math.max(-0.5, Math.min(0.5, -turnBy * 0.35 * pose.go)) + Math.sin(t * 0.37) * 0.05 * (1 - pose.go) - pose.bank) * Math.min(1, dt * 4);
      pose.push += ((thrust > 0.15 ? Math.min(1, thrust) : 0) - pose.push) * Math.min(1, dt * 6);
      pose.kick = Math.max(0, pose.kick - dt * 2.2);
      pose.fov += (Math.min(13, speed * 2.8) - pose.fov) * Math.min(1, dt * 4);
      pose.shake = Math.max(hit > 0.5 ? Math.min(0.07, hit * 0.022) : 0, pose.shake - dt * 0.35);
      pose.heading += Math.atan2(Math.sin(want - pose.heading), Math.cos(want - pose.heading)) * Math.min(1, dt * 4);
      // the view: trailing behind him, so it never jerks
      const far = 2.9 + Math.min(0.9, speed * 0.2), inside = (v, m) => Math.max(-m, Math.min(m, v));
      follow.set(inside(at.x + s * far * ahead + c * 0.35, 2.7), inside(at.y + 1.9 - up * far, 2.6), inside(at.z + c * far * ahead - s * 0.35, END - 0.3));
      if (doing?.id === 'run') follow.set(2.5, -0.6, RUN.z + 2.2); else if (doing?.id === 'sleep') follow.set(-0.5, 0.1, -8.5); else if (doing?.id === 'look') follow.set(0, -R + 0.3, 0);   // nose to the glass
      const wide2 = Math.hypot(follow.x, follow.y); if (wide2 > 2.9 && doing?.id !== 'look') { follow.x *= 2.9 / wide2; follow.y *= 2.9 / wide2; }   // never out through a wall
      eye.lerp(follow, 1 - Math.exp(-dt * (doing ? 3 : 7 - Math.min(3, speed * 0.7)))); camera.position.copy(eye);
      camera.rotation.set(me.pitch, me.yaw, doing ? 0 : pose.bank * 0.4);
      if (doing) {
        look.copy(camera.quaternion);
        if (doing.id === 'look') camera.quaternion.copy(down); else camera.lookAt(mid.set(at.x, at.y + 0.9, at.z));
        camera.quaternion.slerpQuaternions(look, camera.quaternion.clone(), Math.min(1, doing.t / 1.2));
      }
      // what is within reach
      mid.set(at.x, at.y + 0.9, at.z); near = null; let best = 1.7;
      for (const thing of things) { const d = thing.at.distanceTo(mid); if (d < best) { best = d; near = thing; } }
      // everything that moves
      for (const f of live) f(t);
      driftThings(dt, t); detail.stir(dt, mid.set(at.x, at.y + 0.9, at.z), vel);
      for (const m of cords) m.visible = doing?.id === 'run';
      if (doing?.id === 'run') belt.offset.y -= dt * 1.6;
      readout.material.color.setHex(doing?.id === 'run' ? 0x5dff9a : 0x1fd6e8);
      spun = Math.max(0, spun - dt); wheel.rotation.z -= dt * (spun > 0 ? 9 : 0.2);
      robot.position.y = 0.8 + Math.sin(t * 1.3) * 0.12; robot.lookAt(mid); eyes.forEach((e) => { e.scale.y = (t % 3.4) < 0.15 ? 0.15 : 1; });
      blob.scale.set(1 + 0.09 * Math.sin(t * 5.1), 1 + 0.09 * Math.sin(t * 6.3 + 2), 1 + 0.09 * Math.sin(t * 4.4 + 4));
      if (mouth) {   // the food or the water floats over to your mouth, and another takes its place
        const m = mouth.m; mouth.home = mouth.home || m.position.clone(); mouth.t += dt;
        m.position.lerpVectors(mouth.home, mid.set(at.x, at.y + 1.55, at.z), Math.min(1, mouth.t / 1.6));
        if (mouth.t > 2.4) { m.position.copy(mouth.home); mouth = null; }
      }
      for (const [i, head] of leaves.entries()) head.scale.setScalar(head.scale.x + (grown * (0.9 + (i % 3) * 0.08) - head.scale.x) * Math.min(1, dt * 1.5));
      earth.rotation.y = t * 0.02;
      // with your nose to the dome, the whole round Earth is what you see
      const whole = doing?.id === 'look' ? Math.min(1, Math.max(0, (doing.t - 0.4) / 1.4)) : 0, k = whole * whole * (3 - 2 * whole);
      earth.scale.setScalar(1 - 0.8 * k); earth.position.y = -230 + 163 * k;
      saidFor = Math.max(0, saidFor - dt);
      const hatch = !doing && at.z > END - 2.1 ? 'earth' : !doing && at.z < -END + 2.1 ? 'moon' : null;
      return { hit, shake: pose.shake, fov: pose.fov, choice: hatch, doing: doing?.id || null, prompt: doing ? 'Stop' : near?.prompt || '', line: saidFor > 0 ? said : '', dim: doing?.id === 'sleep' ? Math.min(0.55, Math.max(0, doing.t - 1.5) * 0.25) : 0 };
    },
  };
}
