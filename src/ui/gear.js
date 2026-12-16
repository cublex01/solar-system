// The field-gear table outside the lab: armour, clothes and (imaginary) weapons to pick up, put on and put back.
// Each thing is built once and moved between the table and your body. Body sizes are player.glb's own metres
// (feet at 0, facing +z). Weapons and the shield are not allowed past the scanner; clothes are.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createBackpack, BAGS, BAG_STYLES } from './backpack.js';
import { loadModel } from '../world/glb.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, roughness = 0.7, metalness = 0.1, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...o });
const put = (par, mesh, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); par.add(mesh); return mesh; };
const box = (par, w, h, d, m, x, y, z, rx, ry, rz) => put(par, new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.28), m), x, y, z, rx, ry, rz);
const cyl = (par, r0, r1, h, m, x, y, z, rx, ry, rz, seg = 20) => put(par, new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m), x, y, z, rx, ry, rz);
const tube = (par, pts, r, m) => put(par, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), pts.length * 8, r, 8), m));
// part of the side of a round body: angles from the front (+z) towards your left (+x)
function wrap(par, rx, rz, h, from, to, m, y, x = 0, z = 0, flare = 1) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(1, flare, h, 40, 1, true, from, to - from), m); o.scale.set(rx, 1, rz); return put(par, o, x, y, z);
}
function label(text, w, h, bg, fg, font = 44) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w); const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.font = `700 ${font}px 'Space Grotesk', Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}

// ---------------------------------------------------------------- the things themselves
// plate carrier: front and back plates, webbing, four magazine pouches, side pouches and a radio (hangs on the Spine; y from 1.03)
function vest() {
  const g = new THREE.Group(), cloth = std(0x585d4b, 0.92), dark = std(0x444937, 0.9), strap = std(0x33372a, 0.85), black = std(0x14171a, 0.55, 0.4);
  wrap(g, 0.212, 0.166, 0.3, -1.2, 1.2, cloth, 0.22);
  wrap(g, 0.212, 0.152, 0.33, Math.PI - 1.2, Math.PI + 1.2, cloth, 0.23);
  for (const s of [-1, 1]) {
    wrap(g, 0.207, 0.154, 0.12, s > 0 ? 1.2 : -Math.PI + 1.2, s > 0 ? Math.PI - 1.2 : -1.2, dark, 0.14);   // cummerbund
    for (const y of [0.115, 0.14, 0.165]) wrap(g, 0.209, 0.156, 0.007, s > 0 ? 1.2 : -Math.PI + 1.2, s > 0 ? 1.95 : -1.2, strap, y);
    box(g, 0.05, 0.11, 0.075, dark, s * 0.205, 0.13, 0.03, 0, s * 0.12); box(g, 0.054, 0.028, 0.08, strap, s * 0.205, 0.19, 0.03, 0, s * 0.12);
    tube(g, [[s * 0.11, 0.36, 0.142], [s * 0.115, 0.47, 0.09], [s * 0.12, 0.505, -0.01], [s * 0.115, 0.48, -0.09], [s * 0.11, 0.39, -0.133]], 0.025, dark);
    box(g, 0.05, 0.05, 0.022, strap, s * 0.112, 0.39, 0.138, -0.35);
  }
  for (const [x, a] of [[-0.105, -0.55], [-0.035, -0.18], [0.035, 0.18], [0.105, 0.55]]) {   // the magazines
    const z = 0.181 - x * x * 3.2;
    box(g, 0.062, 0.115, 0.038, dark, x, 0.15, z, 0, a); box(g, 0.066, 0.034, 0.044, cloth, x, 0.205, z, 0, a); box(g, 0.014, 0.075, 0.006, strap, x + Math.sin(a) * 0.022, 0.175, z + Math.cos(a) * 0.022, 0, a);
  }
  for (const y of [0.253, 0.278, 0.303]) wrap(g, 0.215, 0.169, 0.011, -0.82, 0.82, strap, y);
  for (const y of [0.17, 0.205, 0.24, 0.275, 0.31]) wrap(g, 0.214, 0.155, 0.01, Math.PI - 0.9, Math.PI + 0.9, strap, y);
  put(g, label('LAB GUARD', 0.11, 0.032, '#262b1e', '#cdd6b0', 76), 0, 0.34, 0.172);
  box(g, 0.05, 0.085, 0.034, black, 0.135, 0.31, 0.135, 0, 0.65); cyl(g, 0.004, 0.005, 0.12, black, 0.145, 0.41, 0.13, 0, 0, -0.12);
  tube(g, [[0.135, 0.35, 0.145], [0.15, 0.43, 0.11], [0.1, 0.5, 0.05]], 0.003, black);
  return g;
}
// high-cut helmet with side rails, a front mount, and a headset with its microphone (hangs on the head; y from 1.56)
function helmet() {
  const g = new THREE.Group(), shell = std(0x565b48, 0.72, 0.15), black = std(0x17191c, 0.5, 0.4), cup = std(0x3c4133, 0.65, 0.25);
  const dome = put(g, new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.53), shell), 0, 0.165, -0.004, -0.17); dome.scale.set(0.104, 0.108, 0.124);
  const rim = put(g, new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 8, 48), black), 0, 0.156, -0.006, Math.PI / 2 - 0.17); rim.scale.set(0.102, 0.122, 0.11);
  for (const s of [-1, 1]) {
    box(g, 0.012, 0.018, 0.105, black, s * 0.104, 0.185, -0.012, -0.17);                                  // rail
    box(g, 0.036, 0.074, 0.056, cup, s * 0.098, 0.108, -0.012); box(g, 0.012, 0.05, 0.036, black, s * 0.118, 0.108, -0.012);   // ear cup
    tube(g, [[s * 0.09, 0.145, -0.01], [s * 0.104, 0.18, -0.012]], 0.006, black);
    tube(g, [[s * 0.092, 0.07, 0.008], [s * 0.066, 0.02, 0.066], [s * 0.028, -0.008, 0.09], [0, -0.012, 0.094]], 0.004, black);   // chin strap
    box(g, 0.022, 0.012, 0.038, cup, s * 0.045, 0.262, 0.035, -0.5, s * 0.3);
  }
  tube(g, [[0.114, 0.095, 0.008], [0.088, 0.058, 0.078], [0.035, 0.05, 0.11]], 0.0035, black); box(g, 0.024, 0.016, 0.016, black, 0.028, 0.05, 0.112);   // microphone
  box(g, 0.046, 0.052, 0.014, black, 0, 0.232, 0.108, -0.55); box(g, 0.026, 0.022, 0.02, cup, 0, 0.243, 0.112, -0.55);
  box(g, 0.05, 0.022, 0.03, black, 0, 0.215, -0.122, 0.55);
  return g;
}
// sunglasses (on the head)
function shades() {
  const g = new THREE.Group(), lens = std(0x1b2a3a, 0.05, 0.85, { transparent: true, opacity: 0.78 }), frame = std(0x14171a, 0.35, 0.6);
  for (const s of [-1, 1]) {   // two lenses, rimmed top and bottom, and the bridge over your nose
    const [a, b] = s > 0 ? [0.12, 0.6] : [-0.6, -0.12];
    wrap(g, 0.086, 0.111, 0.022, a, b, lens, 0.129);
    for (const y of [0.141, 0.117]) wrap(g, 0.0866, 0.1116, 0.0028, a, b, frame, y);
    for (const k of [a, b]) tube(g, [0.117, 0.129, 0.141].map((y) => [Math.sin(k) * 0.0866, y, Math.cos(k) * 0.1116]), 0.0016, frame);
  }
  tube(g, [[-0.0104, 0.137, 0.1108], [0, 0.141, 0.1135], [0.0104, 0.137, 0.1108]], 0.0018, frame);
  for (const s of [-1, 1]) tube(g, [[s * 0.057, 0.14, 0.083], [s * 0.084, 0.135, 0.045], [s * 0.086, 0.132, -0.005], [s * 0.082, 0.11, -0.022]], 0.0032, frame);
  return g;
}
// the rifle and pistol are downloaded models (see models/CREDITS.md), fitted by tools/blender/import_gear.py:
// barrel along +z, the rifle about its middle
function gunModel(name) {
  const g = new THREE.Group();
  loadModel(`models/gear_${name}.glb`, (gltf) => g.add(gltf.scene), undefined, (err) => console.warn(`The ${name} could not be loaded.`, err));
  return g;
}
const rifle = () => gunModel('rifle'), pistol = () => gunModel('pistol');
// a riot shield with a window, curved about you
function shield() {
  const g = new THREE.Group(), body = std(0x171a1f, 0.45, 0.35), edge = std(0x3a4048, 0.4, 0.7), clear = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  const R = 0.5, A = 0.45;   // curve radius and half angle
  const panel = (y, h, m, r = R) => wrap(g, r, r, h, -A, A, m, y, 0, -R);
  panel(-0.13, 0.46, body); panel(0.15, 0.1, clear); panel(0.245, 0.09, body);
  for (const y of [-0.362, 0.098, 0.2, 0.292]) panel(y, 0.012, edge, R + 0.003);
  for (const s of [-1, 1]) { tube(g, [-0.36, -0.1, 0.15, 0.29].map((y) => [s * Math.sin(A) * R, y, Math.cos(A) * R - R]), 0.008, edge); }
  put(g, label('SECURITY', 0.3, 0.07, '#171a1f', '#e8eef2', 76), 0, -0.04, 0.004);
  tube(g, [[-0.06, 0.02, -0.01], [-0.05, 0.02, -0.06], [0.05, 0.02, -0.06], [0.06, 0.02, -0.01]], 0.011, edge);
  return g;
}
// clothes lie folded on the table
function folded(top, under, mark) {
  const g = new THREE.Group(), a = std(top, 0.9, 0.02), b = std(under, 0.9, 0.02);
  box(g, 0.42, 0.05, 0.32, b, 0, 0.025, 0); box(g, 0.38, 0.06, 0.28, a, 0, 0.078, 0);
  for (const s of [-1, 1]) box(g, 0.09, 0.012, 0.24, b, s * 0.11, 0.112, 0, 0, s * 0.16);
  box(g, 0.1, 0.014, 0.05, std(mark, 0.6), 0, 0.114, 0.1);
  return g;
}

// ---------------------------------------------------------------- what is on the table
// on: the joint it goes on; at: where on that joint; rest: how it lies on the table [height above it, turn x, y, z]
const LIST = [
  { id: 'vest', name: 'armour vest', verb: 'Put on', build: vest, on: 'Spine', at: [0, 0, 0], rest: [-0.04, 0, 0, 0] },
  { id: 'helmet', name: 'helmet', verb: 'Put on', build: helmet, on: 'HeadPivot', at: [0, 0, 0], rest: [0.0, 0, 0.5, 0] },
  { id: 'shades', name: 'sunglasses', verb: 'Put on', build: shades, on: 'HeadPivot', at: [0, 0, 0], rest: [-0.11, 0, 0, 0] },
  { id: 'shield', name: 'shield', verb: 'Pick up', forbidden: true, build: shield, rest: [0.36, -0.14, 0, 0] },
  { id: 'uniform', name: 'field uniform', verb: 'Put on', outfit: true, build: () => folded(0x4b5232, 0x454c30, 0x2b2e24), rest: [0, 0, 0.2, 0] },
  { id: 'coat', name: 'lab coat', verb: 'Put on', outfit: true, build: () => folded(0xeef2f4, 0xdde3e7, 0x2a8fb0), rest: [0, 0, -0.2, 0] },
  { id: 'rifle', name: 'rifle', verb: 'Pick up', forbidden: true, gun: true, build: rifle, rest: [0.04, 0, Math.PI / 2, Math.PI / 2] },
  { id: 'pistol', name: 'pistol', verb: 'Pick up', forbidden: true, gun: true, build: pistol, rest: [0.02, 0, 0.7, Math.PI / 2] },
];
// spare bags, on their own table: wear one and it leaves the table, and the one you had comes back
const NAMES = ['field pack', 'daypack', 'hiking pack', 'tech pack'];
BAG_STYLES.forEach((_, n) => LIST.push({ id: 'bag' + n, bag: n, name: NAMES[n], verb: 'Wear', rest: [n === 0 ? 0.18 : 0.21 + (n === 2 ? 0.03 : 0), 0, Math.PI, 0], build: () => { const b = createBackpack(), g = new THREE.Group(); b.style(n); b.color(BAGS[n]); g.add(b.loose()); return g; } }));
const TOP = 0.78, ROWS = [19, 23, 27], XS = [-7.2, -8.9, -10.6, -12.3];
// where the hands go on what they hold: [point on the thing, way the thumb lies on it]; and where each elbow drops
const GRIP = {
  rifleR: [V(0, -0.082, -0.12), V(0, 1, 0.45)], rifleL: [V(0, -0.045, 0.18), V(0, 0.3, 1)],
  pistolR: [V(0.004, -0.045, -0.062), V(0, 1, 0.3)], pistolL: [V(0.012, -0.062, -0.054), V(0, 0.7, 0.8)],
  shieldL: [V(0, 0.02, -0.06), V(0, 1, 0)],
};
const ELBOW = { R: V(-0.62, -1, -0.3), L: V(0.62, -1, 0.05), shield: V(0.75, -1, -0.35) };
const MUZZLE = { rifle: V(0, 0.008, 0.485), pistol: V(0, 0.012, 0.108) };

export function createGear() {
  const group = new THREE.Group(), have = new Set();
  const steel = std(0x8c98a6, 0.4, 0.85), top = std(0x222b36, 0.6, 0.4), mat = std(0x33402f, 0.9, 0.02), glow = new THREE.MeshBasicMaterial({ color: 0x5ff4ff, toneMapped: false });
  for (const z of ROWS) {
    box(group, 6.7, 0.07, 0.8, top, -9.75, TOP - 0.04, z); box(group, 6.6, 0.008, 0.66, mat, -9.75, TOP, z); box(group, 6.7, 0.012, 0.012, glow, -9.75, TOP - 0.06, z + 0.405);
    for (const x of [-13, -9.75, -6.5]) for (const s of [-0.3, 0.3]) cyl(group, 0.03, 0.035, TOP - 0.07, steel, x, (TOP - 0.07) / 2, z + s);
  }
  const sign = label('FIELD GEAR · imaginary', 2.6, 0.42, '#0b1622', '#6ff2ff', 40); sign.material = new THREE.MeshBasicMaterial({ map: sign.material.map, toneMapped: false, side: THREE.DoubleSide });
  put(group, sign, -9.75, 2.1, 16.9); for (const x of [-11, -8.5]) cyl(group, 0.03, 0.03, 2.3, steel, x, 1.15, 16.86);
  const lamp = new THREE.PointLight(0xdfeeff, 14, 10, 1.6); lamp.position.set(-9.75, 3, 21); group.add(lamp);

  const items = LIST.map((spec, i) => {
    const x = XS[i % 4], z = ROWS[Math.floor(i / 4)], thing = spec.build();
    return { ...spec, x, z, home: { x, z }, out: false, thing };   // x, z: where it is now; out: left lying somewhere
  });
  function lay(item) {   // back on the table
    Object.assign(item, item.home, { out: false });
    const [dy, rx, ry, rz] = item.rest;
    item.thing.position.set(item.x, TOP + dy, item.z); item.thing.rotation.set(rx, ry, rz, 'XYZ'); item.thing.visible = true; item.thing.scale.set(1, 1, 1); group.add(item.thing);
    if (item.id === 'vest') item.thing.position.y = TOP - 0.06;
    if (item.id === 'helmet') item.thing.position.y = TOP - 0.09;
  }
  items.forEach(lay);
  const worn = (i, player) => (i.bag === undefined ? have.has(i.id) : player.look.bag >= 0 && player.look.bagStyle === i.bag);
  const get = (id) => items.find((i) => i.id === id);

  // extra pieces that come with an outfit
  const extras = { uniform: [], coat: [] };
  {
    const pad = std(0x23261c, 0.75, 0.2), pouch = std(0x3a3f2a, 0.85);
    for (const s of ['L', 'R']) { const k = new THREE.Group(); box(k, 0.1, 0.12, 0.035, pad, 0, -0.01, 0.062); wrap(k, 0.064, 0.068, 0.02, 1.2, Math.PI * 2 - 1.2, pad, -0.045); extras.uniform.push(['Knee' + s, k]); }
    const belt = new THREE.Group(); for (const x of [-0.12, 0.12]) { box(belt, 0.07, 0.085, 0.045, pouch, x, -0.01, 0.12, 0, x * 3); box(belt, 0.074, 0.025, 0.05, pad, x, 0.035, 0.12, 0, x * 3); }
    wrap(belt, 0.165, 0.128, 0.045, -Math.PI, Math.PI, pad, 0.012); box(belt, 0.045, 0.04, 0.014, std(0x8c929a, 0.4, 0.8), 0, 0.012, 0.13);
    extras.uniform.push(['Spine', belt]);
    // gloves, a drop pouch on the left thigh, boot tops, and shoulder patches
    const glove = std(0x2b2e25, 0.8, 0.1);
    for (const side of ['L', 'R']) { const g = new THREE.Group(); wrap(g, 0.036, 0.03, 0.05, -Math.PI, Math.PI, glove, -0.012); extras.uniform.push(['Hand' + side, g]); }
    const drop = new THREE.Group(); box(drop, 0.055, 0.13, 0.085, pouch, 0.098, -0.2, 0.0); box(drop, 0.06, 0.035, 0.09, pad, 0.098, -0.128, 0.0); wrap(drop, 0.09, 0.094, 0.022, -Math.PI, Math.PI, pad, -0.19);
    extras.uniform.push(['HipL', drop]);
    for (const side of ['L', 'R']) { const b = new THREE.Group(); wrap(b, 0.062, 0.064, 0.13, -Math.PI, Math.PI, std(0x2e2a22, 0.75, 0.15), -0.33); extras.uniform.push(['Knee' + side, b]); }
    const coat = std(0xeef2f4, 0.85, 0.02), pen = std(0x2a8fb0, 0.4, 0.3);
    for (const s of [1, -1]) { const tail = new THREE.Group(); wrap(tail, 0.108, 0.128, 0.46, s > 0 ? 0.08 : Math.PI + 0.08, s > 0 ? Math.PI - 0.08 : Math.PI * 2 - 0.08, coat, -0.17, 0, 0, 1.14); extras.coat.push([s > 0 ? 'HipL' : 'HipR', tail]); }
    const front = new THREE.Group(); wrap(front, 0.17, 0.126, 0.13, -Math.PI, Math.PI, coat, 0.0);
    put(front, label('VISITOR', 0.07, 0.04, '#dff6ff', '#0d2a40', 110), 0.09, 0.3, 0.143, 0, 0.3); box(front, 0.008, 0.05, 0.008, pen, 0.105, 0.34, 0.139);
    extras.coat.push(['Spine', front]);
  }

  let holster = null;
  function dress(player) {
    const outfit = have.has('uniform') ? 'uniform' : have.has('coat') ? 'coat' : null;
    player.outfit(outfit);
    for (const name in extras) for (const [joint, part] of extras[name]) { if (name === outfit) player.attach(joint, part); else part.removeFromParent(); }
    // cut to go over loose clothes (hands are as they were)
    for (const name in extras) for (const [joint, part] of extras[name]) if (!joint.startsWith('Hand')) part.scale.set(...(name === 'coat' ? (joint === 'Spine' ? [1.05, 1, 1.09] : [1.16, 1, 1.16]) : joint === 'Spine' ? [1.16, 1, 1.2] : [1.22, 1, 1.22]));
    player.helmet(have.has('helmet'));
  }
  function take(id, player) {
    const item = get(id);
    if (item.out) lay(item);
    if (item.bag !== undefined) { player.set('bagStyle', item.bag); if (player.look.bag < 0) player.set('bag', 0); return; }
    for (const other of item.outfit ? ['uniform', 'coat'] : id === 'rifle' ? ['shield'] : id === 'shield' ? ['rifle'] : []) if (other !== id && have.has(other)) giveBack(other, player);
    have.add(id);
    if (item.outfit) item.thing.visible = false;
    else { item.thing.removeFromParent(); item.thing.rotation.set(0, 0, 0, 'XYZ'); item.thing.position.set(...(item.at || [0, 0, 0])); player.attach(item.on || 'Spine', item.thing); if (id === 'vest') item.thing.scale.set(1.1, 1, 1.15); }
    if (id === 'pistol') {
      if (!holster) { holster = new THREE.Group(); const leather = std(0x1c1e22, 0.7, 0.2); box(holster, 0.045, 0.13, 0.062, leather, -0.085, -0.2, 0.03); box(holster, 0.1, 0.025, 0.075, leather, -0.04, -0.1, 0.0); }
      holster.scale.set(1.2, 1, 1.2); player.attach('HipR', holster);
    }
    dress(player);
  }
  // let go of it here (y: the floor). It lies where you leave it until you pick it up again
  const bounds = new THREE.Box3();
  function drop(id, player, x, z, y, turn) {
    const item = get(id);
    if (item.bag !== undefined) player.set('bag', -1);
    else { have.delete(id); if (id === 'pistol') holster?.removeFromParent(); }
    const [, rx, ry, rz] = id === 'shield' ? [0, -Math.PI / 2, 0, 0] : item.rest, t = item.thing;
    group.add(t); t.visible = true; t.scale.set(1, 1, 1); t.position.set(0, 0, 0); t.rotation.set(rx, ry, rz, 'XYZ');
    t.rotateOnWorldAxis(V(0, 1, 0), turn); t.updateMatrixWorld(true); bounds.setFromObject(t);
    t.position.set(x, y + (bounds.isEmpty() ? 0.05 : 0.01 - bounds.min.y), z);
    Object.assign(item, { x, z, out: true });
    if (item.bag === undefined) dress(player);
  }
  function giveBack(id, player) {
    if (get(id).bag !== undefined) { player.set('bag', -1); lay(get(id)); return; }
    have.delete(id); lay(get(id));
    if (id === 'pistol') holster?.removeFromParent();
    dress(player);
  }

  const tmp = V(0, 0, 0), dir = V(0, 0, 0), tmpGrip = V(0, 0, 0), quat = new THREE.Quaternion();
  return {
    group, items, have,
    solid: (x, z) => x > -13.35 && x < -6.15 && ROWS.some((r) => Math.abs(z - r) < 0.55),
    nearest(x, z) { let best = null, d = 1.5; for (const i of items) { const k = Math.hypot(x - i.x, z - i.z); if (k < d) { d = k; best = i; } } return best; },
    take, giveBack, worn, drop,
    // under a space suit nothing else you wear is seen
    hide(on) { for (const id of have) { const i = get(id); if (!i.outfit) i.thing.visible = !on; } for (const name in extras) for (const [, part] of extras[name]) part.visible = !on; if (holster) holster.visible = !on; },
    // the bag you are wearing is not also lying on the table
    // the coat's tails fly toward whatever is pulling (fwd: how far it is in front of you, k: how hard)
    wind(fwd, k, t) { extras.coat.forEach(([joint, part], i) => { if (joint !== 'Spine') part.rotation.x = -fwd * k * (0.75 + 0.3 * Math.sin(t * 19 + i * 2)); }); },
    showBags(player) { for (const i of items) if (i.bag !== undefined) { if (i.out && worn(i, player)) lay(i); i.thing.visible = !worn(i, player); } },
    reset(player) { for (const id of [...have]) giveBack(id, player); for (const i of items) if (i.out) lay(i); },
    // weapons and the shield go back to the table (handed in, or taken off you)
    surrender(player) { const gone = items.filter((i) => i.forbidden && have.has(i.id)); for (const i of gone) giveBack(i.id, player); return gone.length; },
    forbidden: () => items.some((i) => i.forbidden && have.has(i.id)),
    hasGun: () => have.has('rifle') || have.has('pistol'),
    // the gun in your hands (the pistol only when it is out): where its end is, and how fast it fires
    gun: () => (have.has('rifle') ? 'rifle' : have.has('pistol') ? 'pistol' : null),
    muzzle(out) { const id = have.has('rifle') ? 'rifle' : 'pistol', t = get(id).thing; t.updateWorldMatrix(true, false); return t.localToWorld(out.copy(MUZZLE[id])); },
    // after the walk has posed you: put your hands to what you hold. aim: 0 carried, 1 raised. free: your arms are
    // not busy. kick: the jolt of a shot just fired
    pose(player, aim, free, kick = 0) {
      const spine = player.joint('Spine'); if (!spine) return;
      const mix = (a, b) => a + (b - a) * aim;
      const hold = (thing, [point, thumb], side, pole = ELBOW[side]) => {
        spine.updateWorldMatrix(true, false); thing.updateWorldMatrix(false, false);
        player.grip(side, thing.localToWorld(tmp.copy(point)), dir.copy(thumb).applyQuaternion(thing.getWorldQuaternion(quat)).normalize(), pole);
      };
      const head = player.joint('HeadPivot'), tilt = () => { if (head) { head.rotation.x += 0.09 * aim; head.rotation.z += 0.09 * aim; } };
      if (have.has('rifle')) {
        const r = get('rifle').thing;   // carried across the body, muzzle low; raised, the stock is in your shoulder
        r.position.set(mix(0.02, -0.1), mix(0.2, 0.445), mix(0.34, 0.43) - 0.035 * kick); r.rotation.set(mix(0.5, 0) - 0.07 * kick, mix(0.6, 0), 0, 'YXZ');
        if (free) { hold(r, GRIP.rifleR, 'R'); tmpGrip.copy(GRIP.rifleL[0]).setZ(mix(0.18, 0.11)); hold(r, [tmpGrip, GRIP.rifleL[1]], 'L'); tilt(); }
      }
      if (have.has('pistol')) {
        const p = get('pistol').thing;
        if (aim > 0.02 && free && !have.has('rifle')) {
          if (p.parent !== spine) spine.add(p);
          p.position.set(mix(-0.2, -0.05), mix(-0.1, 0.46), mix(0.14, 0.52) - 0.035 * kick); p.rotation.set(mix(1.2, 0) - 0.18 * kick, 0, 0, 'YXZ');
          hold(p, GRIP.pistolR, 'R'); if (!have.has('shield')) hold(p, GRIP.pistolL, 'L'); tilt();
        } else {
          const hip = player.joint('HipR'); if (p.parent !== hip) hip.add(p);
          p.position.set(-0.088, -0.16, 0.034); p.rotation.set(Math.PI / 2, 0, 0, 'YXZ');
        }
      }
      if (have.has('shield')) {
        const s = get('shield').thing;
        s.position.set(0.2, 0.08, 0.34); s.rotation.set(0, 0.12, 0);
        if (free) hold(s, GRIP.shieldL, 'L', ELBOW.shield);
      }
    },
  };
}
