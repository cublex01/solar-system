// The field-gear table outside the lab: armour, clothes and (imaginary) weapons to pick up, put on and put back.
// Each thing is built once and moved between the table and your body. Body sizes are player.glb's own metres
// (feet at 0, facing +z). Weapons and the shield are not allowed past the scanner; clothes are.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createBackpack, BAGS, BAG_STYLES } from './backpack.js';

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
// armour vest: front and back plates, shoulder straps, magazine pouches and a radio (hangs on the Spine; y from 1.03)
function vest() {
  const g = new THREE.Group(), cloth = std(0x5b6145, 0.85), dark = std(0x2b2e24, 0.8), black = std(0x14171a, 0.55, 0.4);
  wrap(g, 0.212, 0.165, 0.29, -1.2, 1.2, cloth, 0.22);
  wrap(g, 0.212, 0.152, 0.33, Math.PI - 1.2, Math.PI + 1.2, cloth, 0.23);
  for (const s of [-1, 1]) {
    wrap(g, 0.206, 0.153, 0.11, s > 0 ? 1.2 : -Math.PI + 1.2, s > 0 ? Math.PI - 1.2 : -1.2, dark, 0.13);
    tube(g, [[s * 0.11, 0.36, 0.142], [s * 0.115, 0.47, 0.09], [s * 0.12, 0.505, -0.01], [s * 0.115, 0.48, -0.09], [s * 0.11, 0.39, -0.133]], 0.022, dark);
  }
  for (const [x, a] of [[-0.085, -0.42], [0, 0], [0.085, 0.42]]) { box(g, 0.072, 0.11, 0.035, dark, x, 0.15, 0.175 - Math.abs(x) * 0.22, 0, a); box(g, 0.05, 0.035, 0.02, black, x, 0.215, 0.173 - Math.abs(x) * 0.22, 0, a); }
  for (const y of [0.262, 0.292]) wrap(g, 0.215, 0.168, 0.012, -0.8, 0.8, dark, y);
  put(g, label('LAB GUARD', 0.11, 0.032, '#1d2118', '#cdd6b0', 76), 0, 0.335, 0.167);
  box(g, 0.05, 0.085, 0.032, black, 0.125, 0.31, 0.14, 0, 0.6); cyl(g, 0.004, 0.005, 0.12, black, 0.135, 0.41, 0.135, 0, 0, -0.12);
  return g;
}
// helmet with ear cups and a mount for night goggles (hangs on the head; y from 1.56)
function helmet() {
  const g = new THREE.Group(), shell = std(0x4a503a, 0.6, 0.25), black = std(0x14171a, 0.5, 0.4), lens = std(0x1a5c4a, 0.1, 0.8, { emissive: 0x0b3a2c });
  const dome = put(g, new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.54), shell), 0, 0.155, -0.004, -0.16); dome.scale.set(0.102, 0.108, 0.122);
  const rim = put(g, new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 48), black), 0, 0.142, -0.006, Math.PI / 2 - 0.16); rim.scale.set(0.101, 0.121, 0.11);
  for (const s of [-1, 1]) {
    box(g, 0.012, 0.022, 0.09, black, s * 0.103, 0.165, -0.008, -0.16);
    cyl(g, 0.034, 0.034, 0.028, black, s * 0.096, 0.11, -0.006, 0, 0, Math.PI / 2);
    tube(g, [[s * 0.094, 0.12, 0.02], [s * 0.068, 0.04, 0.065], [s * 0.028, 0.005, 0.092], [0, 0, 0.096]], 0.004, black);
    cyl(g, 0.019, 0.022, 0.06, black, s * 0.028, 0.265, 0.095, 1.05); cyl(g, 0.016, 0.016, 0.004, lens, s * 0.028, 0.295, 0.147, 1.05);
  }
  box(g, 0.05, 0.035, 0.022, black, 0, 0.225, 0.112, -0.5);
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
// the rifle: barrel along +z, built about its middle
function rifle() {
  const g = new THREE.Group(), metal = std(0x22262b, 0.4, 0.8), poly = std(0x1b1e22, 0.65, 0.2), tan = std(0x6e6146, 0.6, 0.2), glass = std(0x1a3a55, 0.05, 0.9);
  box(g, 0.045, 0.085, 0.24, metal, 0, 0, -0.04);                                  // receiver
  box(g, 0.05, 0.062, 0.2, tan, 0, 0.004, 0.18); for (let i = 0; i < 5; i++) box(g, 0.053, 0.008, 0.012, poly, 0, -0.004, 0.11 + i * 0.035);
  cyl(g, 0.011, 0.011, 0.17, metal, 0, 0.008, 0.36, Math.PI / 2); cyl(g, 0.017, 0.017, 0.05, metal, 0, 0.008, 0.455, Math.PI / 2);
  box(g, 0.03, 0.035, 0.11, tan, 0, 0.004, -0.21); box(g, 0.038, 0.11, 0.06, tan, 0, -0.022, -0.29); box(g, 0.042, 0.12, 0.016, poly, 0, -0.022, -0.325);
  box(g, 0.03, 0.085, 0.036, poly, 0, -0.072, -0.1, 0.35);                          // grip
  box(g, 0.028, 0.13, 0.058, poly, 0, -0.095, 0.035, -0.22);                        // magazine
  tube(g, [[0, -0.045, -0.075], [0, -0.07, -0.05], [0, -0.045, -0.02]], 0.004, metal);
  box(g, 0.022, 0.012, 0.22, metal, 0, 0.049, 0.02);                                // rail and sight
  cyl(g, 0.022, 0.022, 0.085, poly, 0, 0.085, -0.02, Math.PI / 2); cyl(g, 0.018, 0.018, 0.003, glass, 0, 0.085, 0.024, Math.PI / 2); box(g, 0.016, 0.028, 0.04, poly, 0, 0.062, -0.02);
  box(g, 0.006, 0.035, 0.012, metal, 0, 0.055, 0.26);
  return g;
}
function pistol() {
  const g = new THREE.Group(), slide = std(0x2b3036, 0.35, 0.85), poly = std(0x17191d, 0.7, 0.15);
  box(g, 0.028, 0.034, 0.17, slide, 0, 0.012, 0.015); box(g, 0.025, 0.018, 0.14, poly, 0, -0.012, 0.005);
  box(g, 0.027, 0.095, 0.042, poly, 0, -0.06, -0.045, 0.28);
  tube(g, [[0, -0.022, 0.035], [0, -0.042, 0.015], [0, -0.028, -0.012]], 0.0032, poly);
  for (const z of [-0.055, 0.09]) box(g, 0.006, 0.009, 0.008, slide, 0, 0.033, z);
  cyl(g, 0.006, 0.006, 0.004, poly, 0, 0.012, 0.101, Math.PI / 2);
  return g;
}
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
BAG_STYLES.forEach((_, n) => LIST.push({ id: 'bag' + n, bag: n, name: NAMES[n], verb: 'Wear', rest: [0.21 + (n === 2 ? 0.03 : 0), 0, Math.PI, 0], build: () => { const b = createBackpack(), g = new THREE.Group(); b.style(n); b.color(BAGS[n]); g.add(b.loose()); return g; } }));
const TOP = 0.78, ROWS = [19, 23, 27], XS = [-7.2, -8.9, -10.6, -12.3];
// where the hands go on what they hold
const GRIP = { rifleR: V(0, -0.075, -0.105), rifleL: V(0, -0.04, 0.19), pistolR: V(0, -0.055, -0.045), shieldL: V(0, 0.02, -0.06) };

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
    return { ...spec, x, z, thing };
  });
  function lay(item) {   // back on the table
    const [dy, rx, ry, rz] = item.rest;
    item.thing.position.set(item.x, TOP + dy, item.z); item.thing.rotation.set(rx, ry, rz, 'XYZ'); item.thing.visible = true; group.add(item.thing);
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
    extras.uniform.push(['Spine', belt]);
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
    player.helmet(have.has('helmet'));
  }
  function take(id, player) {
    const item = get(id);
    if (item.bag !== undefined) { player.set('bagStyle', item.bag); if (player.look.bag < 0) player.set('bag', 0); return; }
    for (const other of item.outfit ? ['uniform', 'coat'] : id === 'rifle' ? ['shield'] : id === 'shield' ? ['rifle'] : []) if (other !== id && have.has(other)) giveBack(other, player);
    have.add(id);
    if (item.outfit) item.thing.visible = false;
    else { item.thing.removeFromParent(); item.thing.rotation.set(0, 0, 0, 'XYZ'); item.thing.position.set(...(item.at || [0, 0, 0])); player.attach(item.on || 'Spine', item.thing); }
    if (id === 'pistol') {
      if (!holster) { holster = new THREE.Group(); const leather = std(0x1c1e22, 0.7, 0.2); box(holster, 0.045, 0.13, 0.062, leather, -0.085, -0.2, 0.03); box(holster, 0.1, 0.025, 0.075, leather, -0.04, -0.1, 0.0); }
      player.attach('HipR', holster);
    }
    dress(player);
  }
  function giveBack(id, player) {
    if (get(id).bag !== undefined) { player.set('bag', -1); return; }
    have.delete(id); lay(get(id));
    if (id === 'pistol') holster?.removeFromParent();
    dress(player);
  }

  const tmp = V(0, 0, 0);
  return {
    group, items, have,
    solid: (x, z) => x > -13.35 && x < -6.15 && ROWS.some((r) => Math.abs(z - r) < 0.55),
    nearest(x, z) { let best = null, d = 1.5; for (const i of items) { const k = Math.hypot(x - i.x, z - i.z); if (k < d) { d = k; best = i; } } return best; },
    take, giveBack, worn,
    // the bag you are wearing is not also lying on the table
    showBags(player) { for (const i of items) if (i.bag !== undefined) i.thing.visible = !worn(i, player); },
    reset(player) { for (const id of [...have]) giveBack(id, player); },
    // weapons and the shield go back to the table (handed in, or taken off you)
    surrender(player) { const gone = items.filter((i) => i.forbidden && have.has(i.id)); for (const i of gone) giveBack(i.id, player); return gone.length; },
    forbidden: () => items.some((i) => i.forbidden && have.has(i.id)),
    hasGun: () => have.has('rifle') || have.has('pistol'),
    // after the walk has posed you: put your hands to what you hold. aim: 0 carried, 1 raised. free: your arms are not busy
    pose(player, aim, free) {
      const spine = player.joint('Spine'); if (!spine) return;
      const mix = (a, b) => a + (b - a) * aim;
      const hold = (thing, grip, side) => { spine.updateWorldMatrix(true, false); thing.updateWorldMatrix(false, false); player.reach(thing.localToWorld(tmp.copy(grip)), 1, side); };
      if (have.has('rifle')) {
        const r = get('rifle').thing;
        r.position.set(mix(-0.04, -0.11), mix(0.16, 0.37), mix(0.245, 0.3)); r.rotation.set(mix(0.42, 0), mix(0.62, 0.04), 0, 'YXZ');
        if (free) { hold(r, GRIP.rifleR, 'R'); hold(r, GRIP.rifleL, 'L'); }
      }
      if (have.has('pistol')) {
        const p = get('pistol').thing;
        if (aim > 0.02 && free && !have.has('rifle')) {
          if (p.parent !== spine) spine.add(p);
          p.position.set(mix(-0.2, -0.12), mix(-0.1, 0.37), mix(0.14, 0.52)); p.rotation.set(mix(1.2, 0), 0, 0, 'YXZ');
          hold(p, GRIP.pistolR, 'R');
        } else {
          const hip = player.joint('HipR'); if (p.parent !== hip) hip.add(p);
          p.position.set(-0.088, -0.16, 0.034); p.rotation.set(Math.PI / 2, 0, 0, 'YXZ');
        }
      }
      if (have.has('shield')) {
        const s = get('shield').thing;
        s.position.set(0.2, 0.08, 0.34); s.rotation.set(0, 0.12, 0);
        if (free) hold(s, GRIP.shieldL, 'L');
      }
    },
  };
}
