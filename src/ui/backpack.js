// Your backpack: a field pack in woven nylon with a lid that opens, rows of webbing, a bulging lower pouch, a pouch on
// each side, cord zip pulls, a patch and two padded straps over your shoulders.
// Sizes are in the body's own metres (player.glb: feet at 0, facing +z), and it hangs on the Spine joint.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const BAGS = [0x9a8760, 0x525c38, 0x2b4a6e, 0x343941];   // sand, olive, navy, black
export const BAG_STYLES = ['Field', 'Daypack', 'Hiker', 'Tech'];
const SPINE_Y = 1.03, BACK = -0.118;   // where the Spine joint is, and the flat of your back

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// a smooth body from rows of [y, half width, half depth]: rounded-square cross-sections whose back stays flat at z = z0
function shell(rows, z0 = 0) {
  const curve = new THREE.CatmullRomCurve3(rows.map((r) => V(r[1], r[0], r[2])));
  const size = (y) => {   // half width and depth at a height
    let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < y) i++;
    const a = rows[i], b = rows[i + 1], k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  };
  const around = (hw, hd, y, a, out = 0) => {   // a = -PI/2 is the face that looks away from you
    const c = Math.cos(a), s = Math.sin(a), p = 0.62;
    return V(Math.sign(c) * Math.abs(c) ** p * (hw + out), y, z0 - hd + Math.sign(s) * Math.abs(s) ** p * (hd + out));
  };
  const SEG = 48, N = rows.length * 6, verts = [], uvs = [], faces = [];
  for (let j = 0; j <= N; j++) {
    const at = curve.getPoint(j / N);
    for (let i = 0; i <= SEG; i++) { const p = around(at.x, at.z, at.y, (i / SEG) * Math.PI * 2); verts.push(p.x, p.y, p.z); uvs.push(i / SEG, j / N); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1; faces.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(faces); g.computeVertexNormals();
  return { geometry: g, on: (y, a, out = 0.002) => { const [hw, hd] = size(y); return around(hw, hd, y, a, out); } };
}

const tube = (points, r, material, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), points.length * 6, r, 8, closed), material);

// a flat webbing strap along a smooth line; its width stays across the body, so it lies flat over the shoulder
function strap(points, width, thick, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(p[0], p[1] - SPINE_Y, p[2])));
  const N = 60, verts = [], faces = [], side = V(1, 0, 0), up = V(0, 0, 0), at = V(0, 0, 0), along = V(0, 0, 0);
  for (let i = 0; i <= N; i++) {
    curve.getPointAt(i / N, at); curve.getTangentAt(i / N, along);
    up.crossVectors(along, side).normalize();
    for (const [w, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) verts.push(at.x + w * width / 2, at.y + up.y * t * thick / 2, at.z + up.z * t * thick / 2);
    if (i < N) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); faces.push(a, b, b + 4, a, b + 4, a + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(faces);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose();
  return new THREE.Mesh(flat, material);
}

// a row of webbing stitched across a pocket: a band lying on its surface, with a bar of stitching every few centimetres
function webbing(surface, y, from, to, band, stitch) {
  const row = new THREE.Group(), N = 24, H = 0.017, verts = [], faces = [];
  for (let i = 0; i <= N; i++) {
    const a = from + (to - from) * (i / N);
    for (const dy of [-H / 2, H / 2]) { const p = surface.on(y + dy, a, 0.0038); verts.push(p.x, p.y, p.z); }
    if (i < N) { const k = i * 2; faces.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    if (i % 5 === 2) row.add(tube([-H / 2, 0, H / 2].map((dy) => surface.on(y + dy, a, 0.0048)), 0.0017, stitch));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(faces); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(verts.flatMap((_, i) => (i % 3 === 0 ? [verts[i] * 4, verts[i + 1] * 4] : [])), 2));
  row.add(new THREE.Mesh(g, band));
  return row;
}

// the weave of the cloth, as a bump map
function weave() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  for (let y = 0; y < 64; y += 4) for (let x = 0; x < 64; x += 4) { const v = ((x + y) / 4) % 2 ? 160 : 105; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); g.fillStyle = `rgba(255,255,255,${Math.random() * 0.2})`; g.fillRect(x, y, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 7); return t;
}
// the lab visitor's patch: a ringed planet stitched on leather
function patch() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 168; const g = c.getContext('2d');
  g.fillStyle = '#5a3a22'; g.beginPath(); g.roundRect(0, 0, 256, 168, 30); g.fill();
  g.strokeStyle = '#d9b98a'; g.lineWidth = 4; g.setLineDash([12, 9]); g.beginPath(); g.roundRect(12, 12, 232, 144, 22); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#f2ddb6'; g.beginPath(); g.arc(128, 70, 30, 0, 7); g.fill();
  g.strokeStyle = '#f2ddb6'; g.lineWidth = 7; g.beginPath(); g.ellipse(128, 70, 58, 14, -0.3, 0, 7); g.stroke();
  g.font = "700 30px 'Space Grotesk', Arial"; g.textAlign = 'center'; g.fillText('LAB VISITOR', 128, 142);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function createBackpack() {
  const group = new THREE.Group();
  const bump = weave(), std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
  const cloth = std({ roughness: 0.86, bumpMap: bump, bumpScale: 0.7 }), cloth2 = std({ roughness: 0.86, bumpMap: bump, bumpScale: 0.7 }), band = std({ roughness: 0.75, bumpMap: bump, bumpScale: 2 });
  const trim = std({ color: 0x1b1d1c, roughness: 0.72, bumpMap: bump, bumpScale: 0.8 }), zip = std({ color: 0x8d949c, roughness: 0.35, metalness: 0.85 }), seam = std({ roughness: 0.9 });
  const leather = std({ map: patch(), roughness: 0.6 }), inside = std({ color: 0x06070a, roughness: 1 });
  const shellMat = std({ roughness: 0.28, metalness: 0.55 });
  const tint = (hex) => { cloth.color.setHex(hex); cloth2.color.setHex(hex).multiplyScalar(0.8); band.color.setHex(hex).multiplyScalar(0.62); seam.color.setHex(hex).multiplyScalar(0.35); shellMat.color.setHex(hex); };
  tint(BAGS[0]);

  // the bag itself sits on its own pivot at your back, so it can flatten when you lie on it
  const bag = new THREE.Group(); bag.position.set(0, 1.27 - SPINE_Y, BACK); group.add(bag);
  // one group for each kind of bag, each with its own lid
  const kinds = BAG_STYLES.map(() => { const g = new THREE.Group(); bag.add(g); return g; }), lids = [];
  let cur = kinds[0];
  const add = (m, par = cur) => { par.add(m); return m; };
  const F = Math.PI;   // half turns round the bag: PI..2PI is the face you can see
  const body = shell([[-0.205, 0.095, 0.036], [-0.19, 0.126, 0.058], [-0.13, 0.136, 0.068], [-0.02, 0.134, 0.066], [0.07, 0.128, 0.06], [0.12, 0.12, 0.055], [0.14, 0.114, 0.051]]);
  add(new THREE.Mesh(body.geometry, cloth));
  const mouth = add(new THREE.Mesh(new THREE.CircleGeometry(1, 40), inside)); mouth.rotation.x = -Math.PI / 2; mouth.scale.set(0.108, 0.046, 1); mouth.position.set(0, 0.139, -0.051);
  // the lid: hinged along your back, with the carry handle on it
  const lid = new THREE.Group(); lid.position.set(0, 0.14, -0.004); cur.add(lid); lids.push(lid);
  const crown = shell([[0, 0.117, 0.053], [0.022, 0.108, 0.049], [0.038, 0.088, 0.04], [0.048, 0.052, 0.024], [0.052, 0.008, 0.005]], 0.002);
  add(new THREE.Mesh(crown.geometry, cloth2), lid);
  add(tube(Array.from({ length: 24 }, (_, i) => crown.on(0.003, (i / 24) * 2 * F)), 0.0045, seam, true), lid);
  const handle = add(new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 8, 24, Math.PI), band), lid); handle.position.set(0, 0.043, -0.024); handle.rotation.x = 0.3; handle.scale.z = 0.55;
  // the long zip round the main compartment, and the seams down the sides
  add(tube([[-0.14, 1.05], [-0.03, 1.04], [0.06, 1.05], [0.11, 1.12], [0.128, 1.3], [0.132, 1.5], [0.128, 1.7], [0.11, 1.88], [0.06, 1.95], [-0.03, 1.96], [-0.14, 1.95]].map(([y, a]) => body.on(y, a * F, 0.003)), 0.0034, zip));
  for (const a of [1.0 * F, 2.0 * F]) add(tube([-0.19, -0.1, 0, 0.08, 0.138].map((y) => body.on(y, a, 0.001)), 0.003, seam));
  // the top pocket with the patch, the middle panel with its webbing, and the bulging pouch at the bottom
  const top = shell([[0.068, 0.07, 0.01], [0.078, 0.09, 0.022], [0.108, 0.092, 0.025], [0.128, 0.078, 0.018], [0.136, 0.05, 0.008]], -0.096);
  add(new THREE.Mesh(top.geometry, cloth2));
  add(tube([1.14, 1.3, 1.5, 1.7, 1.86].map((a) => top.on(0.119, a * F, 0.002)), 0.0033, zip));
  const badge = add(new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.041), leather)); badge.position.set(0, 0.092, top.on(0.092, 1.5 * F, 0.0025).z); badge.rotation.y = Math.PI;
  const mid = shell([[-0.085, 0.08, 0.008], [-0.072, 0.106, 0.019], [-0.01, 0.11, 0.022], [0.045, 0.104, 0.019], [0.062, 0.072, 0.007]], -0.114);
  add(new THREE.Mesh(mid.geometry, cloth));
  add(tube([1.1, 1.3, 1.5, 1.7, 1.9].map((a) => mid.on(0.048, a * F, 0.002)), 0.0033, zip));
  for (const y of [0.022, -0.013, -0.048]) add(webbing(mid, y, 1.14 * F, 1.86 * F, band, seam));
  const low = shell([[-0.202, 0.075, 0.018], [-0.19, 0.104, 0.038], [-0.15, 0.112, 0.046], [-0.11, 0.104, 0.041], [-0.092, 0.078, 0.018]], -0.108);
  add(new THREE.Mesh(low.geometry, cloth2));
  add(tube([1.02, 1.2, 1.5, 1.8, 1.98].map((a) => low.on(-0.11, a * F, 0.002)), 0.0036, zip));
  for (const y of [-0.142, -0.172]) add(webbing(low, y, 1.16 * F, 1.84 * F, band, seam));
  // a pouch on each side, under a flap, held by a compression strap
  for (const s of [-1, 1]) {
    const side = shell([[-0.165, 0.02, 0.028], [-0.15, 0.029, 0.045], [-0.08, 0.031, 0.048], [-0.02, 0.028, 0.043], [-0.008, 0.016, 0.02]]);
    const pouch = new THREE.Group(); pouch.position.set(s * 0.152, 0, -0.022); cur.add(pouch);
    add(new THREE.Mesh(side.geometry, cloth), pouch);
    add(tube(Array.from({ length: 16 }, (_, i) => side.on(-0.038, (i / 16) * 2 * F, 0.002)), 0.004, seam, true), pouch);
    for (const y of [-0.072, 0.045]) add(tube([body.on(y, s > 0 ? 1.82 * F : 1.18 * F, 0.004), V(s * (y < 0 ? 0.187 : 0.14), y, -0.07), V(s * (y < 0 ? 0.188 : 0.135), y, -0.035)], 0.0055, trim));
    const clip = add(new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.026, 0.022, 2, 0.003), trim)); clip.position.set(s * 0.188, -0.072, -0.06);
  }
  // knotted cords on the zips
  for (const p of [body.on(-0.03, 1.04 * F, 0.006), body.on(-0.03, 1.96 * F, 0.006), mid.on(0.048, 1.72 * F, 0.006), low.on(-0.11, 1.28 * F, 0.006), top.on(0.119, 1.68 * F, 0.006)]) {
    add(tube([p, V(p.x - 0.007, p.y - 0.016, p.z - 0.004), V(p.x - 0.002, p.y - 0.03, p.z - 0.003), V(p.x + 0.006, p.y - 0.018, p.z - 0.002), p], 0.0018, trim));
    add(new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 6), trim)).position.set(p.x - 0.002, p.y - 0.031, p.z - 0.003);
  }

  const newLid = (rows, material, y = 0.14) => {   // a new bag's lid, hinged along your back
    const l = new THREE.Group(); l.position.set(0, y, -0.004); cur.add(l); lids.push(l);
    const top = shell(rows, 0.002); add(new THREE.Mesh(top.geometry, material), l);
    add(tube(Array.from({ length: 24 }, (_, i) => top.on(0.003, (i / 24) * 2 * F)), 0.004, seam, true), l);
    return l;
  };
  const opening = (w, d) => { const m = add(new THREE.Mesh(new THREE.CircleGeometry(1, 40), inside)); m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); m.position.set(0, 0.139, -d - 0.004); };
  // the daypack: soft and rounded, a half-moon front pocket
  cur = kinds[1];
  const day = shell([[-0.175, 0.085, 0.034], [-0.15, 0.122, 0.058], [-0.06, 0.13, 0.066], [0.05, 0.126, 0.062], [0.11, 0.11, 0.054], [0.14, 0.096, 0.047]]);
  add(new THREE.Mesh(day.geometry, cloth)); opening(0.09, 0.042);
  const dayLid = newLid([[0, 0.099, 0.049], [0.03, 0.082, 0.042], [0.048, 0.05, 0.026], [0.056, 0.008, 0.005]], cloth);
  const loop = add(new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 24, Math.PI), trim), dayLid); loop.position.set(0, 0.05, -0.04);
  const pouchFront = shell([[-0.145, 0.07, 0.01], [-0.12, 0.096, 0.026], [-0.05, 0.092, 0.027], [-0.005, 0.066, 0.016], [0.015, 0.03, 0.005]], -0.114);
  add(new THREE.Mesh(pouchFront.geometry, cloth2));
  add(tube([1.12, 1.3, 1.5, 1.7, 1.88].map((a) => pouchFront.on(-0.015, a * F, 0.003)), 0.0036, zip));
  add(tube([[-0.02, 1.05], [0.06, 1.08], [0.11, 1.24], [0.125, 1.5], [0.11, 1.76], [0.06, 1.92], [-0.02, 1.95]].map(([y, a]) => day.on(y, a * F, 0.003)), 0.0036, zip));
  const tag = add(new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.042), leather)); tag.position.set(0, -0.07, pouchFront.on(-0.07, 1.5 * F, 0.003).z); tag.rotation.y = Math.PI;
  // the hiking pack: tall, with a bed roll under the lid strap and a bottle at the side
  cur = kinds[2];
  const tall = shell([[-0.235, 0.085, 0.036], [-0.21, 0.118, 0.062], [-0.12, 0.128, 0.076], [0.02, 0.132, 0.072], [0.09, 0.122, 0.062], [0.14, 0.112, 0.052]]);
  add(new THREE.Mesh(tall.geometry, cloth)); opening(0.106, 0.046);
  const tallLid = newLid([[0, 0.118, 0.056], [0.03, 0.12, 0.062], [0.055, 0.094, 0.048], [0.066, 0.05, 0.022], [0.07, 0.008, 0.005]], cloth2);
  const roll = add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.27, 24), std({ color: 0x3d5a70, roughness: 0.95, bumpMap: bump, bumpScale: 1.5 })), tallLid); roll.rotation.z = Math.PI / 2; roll.position.set(0, 0.102, -0.058);
  for (const x of [-0.085, 0.085]) { const tie = add(new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.006, 8, 28), trim), tallLid); tie.rotation.y = Math.PI / 2; tie.position.set(x, 0.102, -0.058); }
  const bulge = shell([[-0.2, 0.066, 0.012], [-0.18, 0.092, 0.03], [-0.09, 0.094, 0.032], [-0.05, 0.07, 0.012]], -0.128);
  add(new THREE.Mesh(bulge.geometry, cloth2));
  add(tube([1.1, 1.3, 1.5, 1.7, 1.9].map((a) => bulge.on(-0.075, a * F, 0.003)), 0.0036, zip));
  for (const y of [-0.01, 0.065]) add(tube([1.02, 1.2, 1.5, 1.8, 1.98].map((a) => tall.on(y, a * F, 0.004)), 0.0055, trim));
  for (const x of [-0.04, 0.04]) add(new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.032, 0.012, 2, 0.004), trim)).position.set(x, 0.065, tall.on(0.065, 1.5 * F, 0.008).z);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 20), std({ color: 0x9fb4c4, roughness: 0.22, metalness: 0.95 }))).position.set(0.152, -0.11, -0.07);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.031, 0.09, 20, 1, true), trim)).position.set(0.152, -0.145, -0.07);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.028, 16), trim)).position.set(0.152, -0.021, -0.07);
  // the tech pack: a hard shell with light lines
  cur = kinds[3];
  const light = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false });
  const hard = shell([[-0.185, 0.088, 0.032], [-0.165, 0.12, 0.056], [-0.02, 0.128, 0.062], [0.1, 0.118, 0.056], [0.14, 0.104, 0.048]]);
  add(new THREE.Mesh(hard.geometry, shellMat)); opening(0.096, 0.042);
  newLid([[0, 0.107, 0.05], [0.026, 0.094, 0.044], [0.038, 0.05, 0.022], [0.042, 0.008, 0.005]], shellMat);
  const face = hard.on(0, 1.5 * F, 0.002).z;
  add(new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.2, 0.02, 3, 0.009), trim)).position.set(0, -0.035, face - 0.002);
  add(new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 10, 40), light)).position.set(0, 0.0, face - 0.014);
  add(new THREE.Mesh(new THREE.CircleGeometry(0.015, 28), light), cur).position.set(0, 0.0, face - 0.0135); cur.children[cur.children.length - 1].rotation.y = Math.PI;
  for (const s of [-1, 1]) {
    add(tube([-0.15, -0.06, 0.04, 0.115].map((y) => hard.on(y, s > 0 ? 1.76 * F : 1.24 * F, 0.002)), 0.0038, light));
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.17, 16), zip)).position.set(s * 0.138, -0.06, -0.05);
  }

  const straps = new THREE.Group(); group.add(straps);
  for (const s of [-1, 1]) {
    // over the shoulder, down the chest and round under the arm to the foot of the bag
    const line = [[s * 0.085, 1.39, -0.13], [s * 0.108, 1.515, -0.09], [s * 0.115, 1.531, -0.01], [s * 0.118, 1.487, 0.085], [s * 0.122, 1.39, 0.138],
      [s * 0.128, 1.27, 0.143], [s * 0.15, 1.18, 0.11], [s * 0.172, 1.13, 0.01], [s * 0.15, 1.12, -0.11], [s * 0.095, 1.11, -0.16]];
    straps.add(strap(line, 0.03, 0.012, trim), strap(line.slice(0, 6), 0.048, 0.016, cloth2));   // padded where it rests on you
    const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.028, 0.016, 2, 0.005), trim); buckle.position.set(s * 0.129, 1.25 - SPINE_Y, 0.149); straps.add(buckle);
  }
  // across the chest, on the two big bags
  const chest = tube([V(-0.122, 1.36 - SPINE_Y, 0.146), V(0, 1.355 - SPINE_Y, 0.15), V(0.122, 1.36 - SPINE_Y, 0.146)], 0.0055, trim);
  straps.add(chest);
  kinds.forEach((g, i) => { g.visible = i === 0; });
  return {
    group,
    color: tint,
    squash(k) { bag.scale.z = 1 - 0.6 * k; },
    open(k) { for (const l of lids) l.rotation.x = 1.15 * k; },
    style(n) { kinds.forEach((g, i) => { g.visible = i === n; }); chest.visible = n === 0 || n === 2; },
    // the bag on its own, about its own middle, for the table
    loose() { straps.visible = false; bag.position.set(0, 0, 0.07); return group; },
    mouth(out, depth = 0) { bag.updateWorldMatrix(true, false); return bag.localToWorld(out.set(-0.035, 0.19 - 0.12 * depth, -0.062)); },   // where things go in
  };
}
