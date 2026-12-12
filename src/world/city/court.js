// The holy court before the Great Ziggurat, where the Council of Anu sits: a raised white terrace, walls of glazed blue
// brick as at Babylon's Ishtar Gate with an arched niche behind each throne, a tall gate in the middle through which the
// temple stairs are seen, a path of lapis and gold, and flames burning along it. Everything is mirrored left to right.
import * as THREE from 'three';
import { TAU, city, canvasTexture, halo, matte } from './kit.js';
import { emblemTexture } from '../models.js';

const HIGH = 0.6;                       // the height of the terrace
const BACK = 188.4, FRONT = 204, WIDE = 23; // where the wall stands, where the steps begin, half the width
const GATE = 4.9;                       // half the distance between the gate's two towers

// the gods sit in one straight row before the wall: how far each pair is out from the middle line
export const ROW = 192.6, SEATS = [9.1, 16.7];
const RING = Math.hypot(WIDE, BACK);    // the garden wall runs on from the ends of the court's back wall, all the way round
export const inGarden = (x, z) => Math.hypot(x, z) < RING - 0.8;
export const GATE_FRONT = { x: 0, z: BACK + 9, yaw: 0, pitch: 0.1 };   // standing before the door, looking in

// how high the floor is on the court and its steps (0 elsewhere)
export function courtFloor(x, z) {
  if (Math.abs(x) > WIDE || z < BACK - 1 || z > FRONT + 2.4) return 0;
  return z <= FRONT ? HIGH : z <= FRONT + 1.2 ? HIGH * 0.66 : HIGH * 0.33;
}
// the ground the court takes up, which the strollers leave free
export const inCourt = (x, z) => Math.abs(x) < WIDE + 2 && z > BACK - 4 && z < FRONT + 8;

// the same drawing twice: its colours, and only its gold for the glow after dusk
function painted(w, h, paint) {
  const make = (glow) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    paint(x, glow);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const mat = new THREE.MeshStandardMaterial({ map: make(false), emissiveMap: make(true), emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.38, metalness: 0.25 });
  return mat;
}

// an eight-pointed star in a ring, the sign of heaven
function star(x, cx, cy, r, gold, middle) {
  x.fillStyle = gold;
  x.beginPath();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? r * 0.34 : i % 4 ? r * 0.68 : r; x[i ? 'lineTo' : 'moveTo'](cx + Math.sin(a) * d, cy - Math.cos(a) * d); }
  x.closePath(); x.fill();
  x.strokeStyle = gold; x.lineWidth = Math.max(2, r * 0.07);
  x.beginPath(); x.arc(cx, cy, r * 1.16, 0, TAU); x.stroke();
  x.fillStyle = middle; x.beginPath(); x.arc(cx, cy, r * 0.2, 0, TAU); x.fill();
}

// one wing of the wall, w by h metres, with niches where the gods sit (given as metres from the wing's left end)
function brickWall(w, h, niches) {
  const S = 80, W = Math.round(w * S), H = Math.round(h * S);
  return painted(W, H, (x, glow) => {
    const gold = glow ? '#c98f2a' : '#e8b84a';
    x.fillStyle = glow ? '#000000' : '#12265e'; x.fillRect(0, 0, W, H);
    let s = 5;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const bw = 46, bh = 22;
    if (!glow) for (let j = 0; j * bh < H; j++) for (let i = -1; i * bw < W; i++) { // glazed bricks, each its own blue
      const k = r();
      x.fillStyle = `rgb(${Math.round(14 + 16 * k)},${Math.round(40 + 34 * k)},${Math.round(104 + 62 * k)})`;
      x.fillRect(i * bw + (j % 2) * (bw / 2) + 1.5, j * bh + 1.5, bw - 3, bh - 3);
    }
    // bands of rosettes top and bottom
    for (const y of [46, H - 52]) {
      x.fillStyle = glow ? '#000000' : '#efe3c4'; x.fillRect(0, y - 30, W, 60);
      x.fillStyle = gold; x.fillRect(0, y - 36, W, 7); x.fillRect(0, y + 29, W, 7);
      for (let px = 40; px < W; px += 74) {
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; x.fillStyle = gold; x.beginPath(); x.ellipse(px + Math.sin(a) * 13, y - Math.cos(a) * 13, 6, 12, a, 0, TAU); x.fill(); }
        x.fillStyle = glow ? '#000000' : '#1c3fae'; x.beginPath(); x.arc(px, y, 7, 0, TAU); x.fill();
      }
    }
    // an arched niche behind each throne, deep blue and framed in gold
    for (const at of niches) {
      const cx = at * S, half = 3.15 * S, foot = H - 88, spring = H - 6.2 * S;
      const arch = (grow) => { x.beginPath(); x.moveTo(cx - half - grow, foot); x.lineTo(cx - half - grow, spring); x.arc(cx, spring, half + grow, Math.PI, TAU); x.lineTo(cx + half + grow, foot); };
      const sky = x.createRadialGradient(cx, spring + 40, 10, cx, spring + 60, half * 1.5);
      sky.addColorStop(0, glow ? '#a47c38' : '#4a72d8'); sky.addColorStop(0.55, glow ? '#3a2a14' : '#1a2f78'); sky.addColorStop(1, glow ? '#0c0a18' : '#0a1238');
      arch(0); x.closePath(); x.fillStyle = sky; x.fill();
      x.strokeStyle = gold;
      for (const [grow, line] of [[4, 14], [26, 5], [-16, 3]]) { x.lineWidth = line; arch(grow); x.stroke(); }
      x.fillStyle = gold;
      for (let i = 1; i < 18; i++) { const a = Math.PI + (i / 18) * Math.PI; x.beginPath(); x.arc(cx + Math.cos(a) * (half + 15), spring + Math.sin(a) * (half + 15), 5, 0, TAU); x.fill(); }
    }
    // stars in the spaces between
    const edges = [0, ...niches.flatMap((a) => [a - 3.5, a + 3.5]).sort((a, b) => a - b), w];
    for (let i = 0; i < edges.length; i += 2) {
      const from = edges[i], to = edges[i + 1];
      if (to - from < 1.4) continue;
      const size = Math.min(0.62, (to - from) * 0.32) * S;
      for (const y of [0.3, 0.52, 0.74]) star(x, ((from + to) / 2) * S, y * H, size, gold, glow ? '#000000' : '#1c3fae');
    }
  });
}

// the lapis path with its golden borders, w by h metres
const pathway = (w, h) => painted(Math.round(w * 64), Math.round(h * 64), (x, glow) => {
  const W = w * 64, H = h * 64, gold = glow ? '#b07a1e' : '#e2ae42';
  x.fillStyle = glow ? '#000000' : '#172f74'; x.fillRect(0, 0, W, H);
  x.fillStyle = gold;
  for (const px of [6, 34, W - 46, W - 18]) x.fillRect(px, 0, px < 20 || px > W - 30 ? 12 : 12, H);
  for (let y = 56; y < H; y += 112) star(x, W / 2, y, 34, gold, glow ? '#000000' : '#172f74');
});

// the great round seal set in the floor where the path crosses the court
const seal = () => painted(1024, 1024, (x, glow) => {
  const gold = glow ? '#a06c18' : '#e6b246', c = 512;
  x.fillStyle = glow ? '#000000' : '#101f55'; x.beginPath(); x.arc(c, c, 506, 0, TAU); x.fill();
  x.strokeStyle = gold;
  for (const [r, line] of [[498, 22], [452, 8], [362, 14], [150, 8]]) { x.lineWidth = line; x.beginPath(); x.arc(c, c, r, 0, TAU); x.stroke(); }
  x.fillStyle = gold;
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; x.beginPath(); x.ellipse(c + Math.sin(a) * 407, c - Math.cos(a) * 407, 12, 33, a, 0, TAU); x.fill(); }
  star(x, c, c, 296, gold, glow ? '#000000' : '#101f55');
});

export function buildCourt(at) {
  const { group, walls, ticks } = at;
  const stone = matte(0xeee6d4, 0.62, 0.05), gold = new THREE.MeshStandardMaterial({ color: 0xe0a836, metalness: 0.9, roughness: 0.3, emissive: 0x3a2400 });
  const glowing = [gold];
  const box = (mat, x, y, z, w, h, d, cast = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
  const lie = (mat, x, y, z, geo) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), mat); m.position.set(x, y, z); m.receiveShadow = true; group.add(m); return m; };

  // the terrace and its two steps, edged in gold
  const deep = FRONT - (BACK - 0.8);
  box(stone, 0, 0, FRONT - deep / 2, WIDE * 2, HIGH, deep, false);
  [[0, HIGH * 0.66], [1.2, HIGH * 0.33]].forEach(([d, h]) => box(stone, 0, 0, FRONT + d + 0.6, WIDE * 2, h, 1.2, false));
  [[FRONT, HIGH], [FRONT + 1.2, HIGH * 0.66], [FRONT + 2.4, HIGH * 0.33]].forEach(([z, y]) => box(gold, 0, y - 0.05, z, WIDE * 2 + 0.1, 0.07, 0.1, false));
  for (const s of [-1, 1]) box(gold, s * WIDE, HIGH - 0.05, FRONT - deep / 2, 0.1, 0.07, deep, false);
  // the path from the steps to the gate, and the seal upon it
  const walk = pathway(5.2, deep), mark = seal();
  for (const m of [walk, mark]) { m.roughness = 0.75; m.metalness = 0.05; }
  lie(walk, 0, HIGH + 0.012, FRONT - deep / 2, new THREE.PlaneGeometry(5.2, deep));
  lie(mark, 0, HIGH + 0.025, 197.5, new THREE.CircleGeometry(4.3, 72));
  glowing.push(walk, mark);

  // a stepped battlement along the top of a wall
  const crown = (x0, x1, y, z, d) => {
    box(gold, (x0 + x1) / 2, y, z, x1 - x0 + 0.2, 0.22, d + 0.24);
    const n = Math.max(1, Math.floor((x1 - x0) / 1.7));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
      [[1.2, 0.22], [0.78, 0.52], [0.36, 0.82]].forEach(([w, up]) => box(stone, x, y + up, z, w, 0.3, d * 0.72));
    }
  };
  // the two wings of blue brick, a niche behind each throne
  const from = GATE + 0.9, to = WIDE - 0.4, long = to - from, tall = 9.6, mid = (from + to) / 2;
  const faces = [-1, 1].map((s) => brickWall(long, tall, SEATS.map((x) => (s > 0 ? x - from : to - x))));
  const plain = brickWall(9, 6, []), rear = brickWall(long, tall, []); // and the same blue brick on the side that faces the temple
  glowing.push(...faces, plain, rear);
  [-1, 1].forEach((s, i) => {
    const wall = box(stone, s * mid, HIGH, BACK, long, tall, 1.1);
    wall.material = [stone, stone, stone, stone, faces[i], rear];
    crown(s * mid - long / 2, s * mid + long / 2, HIGH + tall, BACK, 1.1);
    walls.box(s * mid, BACK, long / 2, 0.75);
    // the short wall that closes the side of the court
    const side = box(stone, s * (WIDE - 0.35), HIGH, BACK + 5, 0.7, 6, 9);
    side.material = [plain, plain, stone, stone, plain, plain];
    box(gold, s * (WIDE - 0.35), HIGH + 6, BACK + 5, 0.9, 0.2, 9.2);
    walls.box(s * (WIDE - 0.35), BACK + 5, 0.5, 4.6);
  });
  // the wall round the holy garden: white stone below, lapis blue above, a gold coping, and a buttress at every joint
  const lapis = matte(0x23408f, 0.38, 0.25), start = Math.asin(WIDE / RING), parts = 96, each = (Math.PI * 2 - start * 2) / parts;
  const block = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const rows = [[stone, 0, 3.6, 0.9], [lapis, 3.6, 1.7, 0.96], [gold, 5.3, 0.22, 1.2], [stone, 5.52, 0.55, 0.8]];
  const ring = rows.map(([mat]) => new THREE.InstancedMesh(block, mat, parts)), posts = [new THREE.InstancedMesh(block, stone, parts + 1), new THREE.InstancedMesh(block, gold, parts + 1)];
  const at4 = new THREE.Matrix4(), turn = new THREE.Quaternion(), pos = new THREE.Vector3(), size = new THREE.Vector3(), upAxis = new THREE.Vector3(0, 1, 0);
  const place = (mesh, i, a, y, w, h, d) => { turn.setFromAxisAngle(upAxis, a); mesh.setMatrixAt(i, at4.compose(pos.set(Math.sin(a) * RING, y, Math.cos(a) * RING), turn, size.set(w, h, d))); };
  for (let i = 0; i <= parts; i++) {
    const joint = start + i * each;
    place(posts[0], i, joint, 0, 1.5, 6.4, 1.5); place(posts[1], i, joint, 6.4, 1.8, 0.3, 1.8);
    if (i === parts) break;
    const a = joint + each / 2, long = 2 * RING * Math.sin(each / 2) + 0.2;
    rows.forEach(([, y, h, d], k) => place(ring[k], i, a, y, long, h, d));
    walls.box(Math.sin(a) * RING, Math.cos(a) * RING, long / 2 + 0.3, 0.8, a);
  }
  for (const m of [...ring, ...posts]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); }

  // the holy gate: two towers and a beam over the way, with the winged disc above
  const towerFace = brickWall(1.9, 13.4, []);
  glowing.push(towerFace);
  for (const s of [-1, 1]) {
    const t = box(stone, s * GATE, HIGH, BACK + 0.2, 1.9, 13.4, 2);
    t.material = [stone, stone, stone, stone, towerFace, towerFace];
    crown(s * GATE - 0.95, s * GATE + 0.95, HIGH + 13.4, BACK + 0.2, 2);
    for (const q of [-1, 1]) box(gold, s * GATE + q * 0.96, HIGH, BACK + 1.22, 0.12, 13.4, 0.08);
    walls.box(s * GATE, BACK + 0.2, 1.1, 1.2);
  }
  box(stone, 0, HIGH + 11, BACK + 0.2, GATE * 2 - 1.9, 1.7, 1.5);
  for (const y of [HIGH + 10.9, HIGH + 12.62]) for (const z of [BACK + 0.97, BACK - 0.57]) box(gold, 0, y, z, GATE * 2 - 1.9, 0.18, 0.12);
  const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.6, 1.25, 0.7), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  disc.scale.setScalar(5.4); disc.position.set(0, HIGH + 12.15, BACK + 1.3); group.add(disc);

  // flames on tall stands, in pairs along the path and at the front corners
  const flames = [];
  const stand = new THREE.CylinderGeometry(0.09, 0.2, 2.1, 10), bowl = new THREE.CylinderGeometry(0.5, 0.18, 0.4, 16);
  for (const [x, z] of [[4.6, 192], [4.6, 202.6], [WIDE - 1.4, FRONT - 1.4]]) {
    for (const s of [-1, 1]) {
      for (const [geo, y] of [[stand, 1.05], [bowl, 2.25]]) { const m = new THREE.Mesh(geo, gold); m.position.set(s * x, HIGH + y, z); m.castShadow = true; group.add(m); }
      flames.push([halo(group, s * x, HIGH + 2.75, z, 1.2, 0xff9a34, 0.9), 1.2], [halo(group, s * x, HIGH + 3.05, z, 0.7, 0xfff0c0, 0.85), 0.7]);
      walls.round(s * x, z, 0.5);
    }
  }
  ticks.push((t) => {
    const lit = city.uLamps.value;
    glowing.forEach((m) => { m.emissiveIntensity = m === gold ? 1 + 3.5 * lit : 0.04 + 0.75 * lit; });
    flames.forEach(([f, size], i) => { const k = 1 + 0.16 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i); f.scale.set(size * k, size * (2 - k) * 1.15, 1); });
    disc.material.opacity = 0.75 + 0.25 * Math.sin(t * 0.8);
  });
}
