// The space station, imaginary but built the way the real one is: a long truss carrying big solar wings and white
// radiators, round modules joined end to end, a docking port at each end. createStation() gives the outside, for the
// view from space; createCabin() gives the inside, where you float weightless between the two ways home.
import * as THREE from 'three';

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
  // ----- where you sleep, and the suits for going outside
  for (let i = 0; i < 2; i++) {
    const z = -8.6 - i * 1.9;
    box(0.16, 2.3, 1.45, std(0x56647a, 0.8, 0.1), R - 0.1, -0.2, z); for (const e of [-0.75, 0.75]) box(0.55, 2.2, 0.08, white, R - 0.35, -0.25, z + e);
    const bag = add(new THREE.CapsuleGeometry(0.34, 0.85, 8, 20), i ? blue : std(0x2f7d6a, 0.85, 0), R - 0.55, -0.47, z); bag.scale.x = 0.7;
    ball(0.17, white, R - 0.34, 0.5, z);   // a pillow; box(0.03, 0.16, 0.22, lit(0xffd58a), R - 0.2, 0.85, z + 0.45);
  }
  sign('SLEEP', 'bags tied to the wall', R - 0.06, 1.2, -9.5, -Math.PI / 2);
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
  const loose = [
    [new THREE.CylinderGeometry(0.07, 0.07, 0.3, 12), std(0x3fa9ff, 0.2, 0.3), [-1.6, 0.9, 6.2]],
    [new THREE.BoxGeometry(0.34, 0.24, 0.03), std(0x161b25, 0.3, 0.6, { emissive: 0x1d6a80 }), [1.7, 0.5, -1.4]],
    [new THREE.SphereGeometry(0.11, 16, 12), orange, [1.4, 1.4, 6.0]],
    [new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), std(0xe8e8ee, 0.3, 0.8), [-1.5, -0.6, -2.6]],
    [new THREE.TorusGeometry(0.1, 0.03, 8, 20), std(0xc9cdd6, 0.3, 0.9), [-1.9, -0.2, -6.3]],
  ].map(([geo, mat, at]) => ({ m: add(geo, mat, ...at), at }));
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
    spot('sleep', 2.0, -0.2, -9.5, 'Rest in a sleeping bag'), spot('suit', -2.0, -0.2, -9.5, 'Suit up for a spacewalk'),
  ];
  const facts = [
    'The real station circles the Earth about every 90 minutes, so its crew sees around 16 sunrises a day.',
    'People have lived on the International Space Station without a break since November 2000.',
    'It is about as long as a football pitch, and was built piece by piece in orbit.',
    'You are not beyond gravity up here. You and the station are falling round the Earth together.',
  ];
  let told = 0, watered = 0, grown = 0.75, doing = null, spun = 0, mouth = null, said = '', saidFor = 0, near = null;
  const at = new THREE.Vector3(), vel = new THREE.Vector3(), mid = new THREE.Vector3();
  // lean: how far he has tipped over to travel head first; heading: which way his head leads
  const pose = { lean: 0.35, heading: 0, go: 0 }, eye = new THREE.Vector3(), follow = new THREE.Vector3(), look = new THREE.Quaternion(), down = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0, 'YXZ'));
  const say = (text, secs = 7) => { said = text; saidFor = secs; };
  return {
    scene, at, pose, things,
    // in through the hatch you docked at
    enter(me, by = 'ship') { const end = by === 'capsule' ? 1 : -1; at.set(0, -0.9, (END - 3) * end); vel.set(0, 0, 0); me.yaw = by === 'capsule' ? 0 : Math.PI; me.pitch = -0.08; eye.set(0, 1, (END - 0.6) * end); Object.assign(pose, { lean: 0.35, heading: 0, go: 0 }); doing = near = null; saidFor = 0; },
    // back in from a spacewalk, beside the suits
    back(me) { at.set(-1.2, -0.9, -8.4); vel.set(0, 0, 0); me.yaw = Math.PI / 2; me.pitch = -0.05; eye.set(1.6, 0.8, -8.4); Object.assign(pose, { lean: 0.12, heading: -Math.PI / 2, go: 0 }); doing = near = null; say('Back inside. The airlock is sealed and the suit is hung up again.'); },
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
      if (!doing) {
        const level = Math.max(ahead, 0.75);   // looking right down or up, you still get along
        vel.x += (fx * c + fz * s * level) * 10 * dt; vel.z += (-fx * s + fz * c * level) * 10 * dt; vel.y += (fy - fz * up) * 10 * dt;
        vel.multiplyScalar(Math.max(0, 1 - 2.6 * dt));   // he answers quickly, and coasts only a little
        at.addScaledVector(vel, dt);
        const r = Math.hypot(at.x, at.y + 0.9), max = 2.4;
        if (r > max) {   // against a wall you slide along it: only the push into it is lost
          const nx = at.x / r, ny = (at.y + 0.9) / r, into = vel.x * nx + vel.y * ny;
          at.x = nx * max; at.y = ny * max - 0.9; if (into > 0) { vel.x -= nx * into; vel.y -= ny * into; }
        }
        if (Math.abs(at.z) > END - 1) { at.z = Math.sign(at.z) * (END - 1); vel.z = 0; }
      } else {
        doing.t += dt; vel.set(0, 0, 0);
        const to = doing.id === 'run' ? mid.set(0, RUN.y, RUN.z) : doing.id === 'sleep' ? mid.set(R - 0.62, -1.12, -8.6) : mid.set(0, -1.7, 1.9);
        at.lerp(to, Math.min(1, dt * 4));
      }
      const speed = Math.hypot(vel.x, vel.y, vel.z), flat = Math.hypot(vel.x, vel.z);
      // only going forward or sideways does he stretch out head first; backing away he stays facing the way you look
      const onward = -(vel.x * s + vel.z * c), back = onward < -0.25;
      pose.go += ((back ? 0 : Math.min(1, speed / 1.6)) - pose.go) * Math.min(1, dt * 3.5);
      pose.lean = 0.12 + 1.3 * pose.go - (speed > 0.2 ? Math.atan2(vel.y, flat + 0.001) * 0.7 * pose.go : 0) + Math.sin(t * 0.9) * 0.04;
      const want = flat > 0.25 && !back ? Math.atan2(vel.x, vel.z) : me.yaw + Math.PI;
      pose.heading += Math.atan2(Math.sin(want - pose.heading), Math.cos(want - pose.heading)) * Math.min(1, dt * 4);
      // the view: trailing behind him, so it never jerks
      const far = 2.9, inside = (v, m) => Math.max(-m, Math.min(m, v));
      follow.set(inside(at.x + s * far * ahead + c * 0.35, 2.7), inside(at.y + 1.9 - up * far, 2.6), inside(at.z + c * far * ahead - s * 0.35, END - 0.3));
      if (doing?.id === 'run') follow.set(2.5, -0.6, RUN.z + 2.2); else if (doing?.id === 'sleep') follow.set(-0.6, 0.3, -7.2); else if (doing?.id === 'look') follow.set(0, -R + 0.3, 0);   // nose to the glass
      const wide2 = Math.hypot(follow.x, follow.y); if (wide2 > 2.9 && doing?.id !== 'look') { follow.x *= 2.9 / wide2; follow.y *= 2.9 / wide2; }   // never out through a wall
      eye.lerp(follow, 1 - Math.exp(-dt * (doing ? 3 : 9))); camera.position.copy(eye);
      camera.rotation.set(me.pitch, me.yaw, 0);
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
      for (const [i, o] of loose.entries()) { o.m.position.set(o.at[0] + Math.sin(t * 0.23 + i) * 0.25, o.at[1] + Math.sin(t * 0.31 + i * 2) * 0.2, o.at[2] + Math.cos(t * 0.19 + i) * 0.3); o.m.rotation.set(t * 0.3 + i, t * 0.2 + i * 2, 0); }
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
      return { choice: hatch, doing: doing?.id || null, prompt: doing ? 'Stop' : near?.prompt || '', line: saidFor > 0 ? said : '', dim: doing?.id === 'sleep' ? Math.min(0.55, Math.max(0, doing.t - 1.5) * 0.25) : 0 };
    },
  };
}
