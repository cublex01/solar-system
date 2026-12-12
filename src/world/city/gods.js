// The gods who live in the cities of Nibiru, sculpted the way the art of ancient Mesopotamia shows them: far taller
// than people, with crowns of stacked horns, long layered and fringed robes, curled beards, big shining eyes, gold and
// lapis jewellery and a glow around them (the texts call it melammu), and beside them the winged sages, some with an
// eagle's head, who carry a small bucket and a cone. The great gods sit enthroned (see thrones.js). Each figure is
// drawn in code, in a fine form for close by and a light one for far off.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadModel } from '../glb.js';
import { TAU, V, lerp, soft, clamp, chance, once, city, canvasTexture, halo, SMALL } from './kit.js';
import { buildThrone, DAIS } from './thrones.js';

const UP = V(0, 1, 0), AHEAD = V(0, 0, 1);
// a look: [colour, roughness, metal, own glow, fringed cloth]
const cloth = (c, tuft = 0) => [c, 0.84, 0, 0, tuft];
const skin = (c) => [c, 0.6, 0, 0, 0];
const hair = (c) => [c, 0.48, 0.12, 0, 0];
const GOLD = [0xe0a836, 0.28, 0.95, 0.04, 0], SILVER = [0xdfe6f2, 0.22, 0.95, 0.05, 0], LAPIS = [0x1c3fae, 0.25, 0.35, 0.08, 0];

// a surface drawn through points: u goes round (or across), v goes along
function surface(nu, nv, at, closed = true) {
  const pos = [], index = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (closed) { // join the shading where the two edges meet
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1), b = a + nu, m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z);
    }
  }
  return g;
}
// a tube that follows points and changes thickness on the way
function sweep(points, radius, nu = 10, nv = 20) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), frames = curve.computeFrenetFrames(nv, false);
  return surface(nu, nv, (u, v) => {
    const j = Math.round(v * nv), p = curve.getPointAt(v), r = radius(v), a = u * TAU;
    return [p.x + (frames.normals[j].x * Math.cos(a) + frames.binormals[j].x * Math.sin(a)) * r, p.y + (frames.normals[j].y * Math.cos(a) + frames.binormals[j].y * Math.sin(a)) * r, p.z + (frames.normals[j].z * Math.cos(a) + frames.binormals[j].z * Math.sin(a)) * r];
  });
}

// gathers the pieces of one figure
function maker(fine) {
  const pieces = [], c = new THREE.Color();
  // look: one look for the whole piece, or a function of the point; part: which limb moves it
  function add(g, look, part = 0) {
    g.deleteAttribute('uv');
    const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), surf = new Float32Array(n * 3), move = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const s = typeof look === 'function' ? look(p.getX(i), p.getY(i), p.getZ(i), i) : look;
      c.setHex(s[0]);
      col.set([c.r, c.g, c.b], i * 3); surf.set([s[1], s[2], s[3]], i * 3); move.set([part, s[4]], i * 2);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 3));
    g.setAttribute('aMove', new THREE.BufferAttribute(move, 2));
    pieces.push(g);
  }
  const seg = (a, b) => (fine ? a : b);
  const ball = (x, y, z, rx, ry, rz, look, part = 0, turn) => {
    const small = Math.max(rx, ry, rz) < 0.022;
    const g = new THREE.SphereGeometry(1, small ? seg(7, 5) : seg(12, 7), small ? seg(5, 3) : seg(9, 5)).scale(rx, ry, rz);
    if (turn) g.applyQuaternion(turn);
    add(g.translate(x, y, z), look, part);
  };
  const hoop = (at, dir, r, thick, look, part = 0) => add(new THREE.TorusGeometry(r, thick, seg(8, 4), seg(28, 10)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(AHEAD, V(...dir).normalize())).translate(...at), look, part);
  const rod = (points, radius, look, part = 0, nu = 10, nv = 20) => add(sweep(points, radius, seg(nu, 5), seg(nv, 6)), look, part);
  // moves every piece made since the mark
  const shift = (mark, y, z = 0) => { for (let i = mark; i < pieces.length; i++) pieces[i].translate(0, y, z); };
  return { fine, add, seg, ball, hoop, rod, shift, mark: () => pieces.length, done: () => mergeGeometries(pieces) };
}

// ---------- the head ----------
const HEAD = { y: 2.38, z: 0.008, rx: 0.122, ry: 0.165, rz: 0.138 };
const bump = (x, y, cx, cy, wx, wy) => Math.exp(-(((x - cx) / wx) ** 2 + ((y - cy) / wy) ** 2));
// how far the face stands out beyond a plain oval, X across and Y up from the middle of the head
function face(X, Y) {
  const ax = Math.abs(X);
  const down = clamp((0.05 - Y) / 0.095, 0, 1) * (Y > -0.047 ? 1 : Math.exp(-(((Y + 0.047) / 0.012) ** 2))); // the nose grows downwards
  return 0.043 * down * Math.exp(-((X / (0.011 + 0.012 * down)) ** 2))
    - 0.019 * bump(ax, Y, 0.047, 0.022, 0.026, 0.017) + 0.013 * Math.exp(-(((Y - 0.056) / 0.013) ** 2)) * soft(ax, 0.105, 0.065)
    + 0.01 * bump(ax, Y, 0.07, -0.028, 0.03, 0.028) + 0.012 * bump(X, Y, 0, -0.085, 0.032, 0.008) + 0.01 * bump(X, Y, 0, -0.106, 0.028, 0.008)
    + 0.012 * bump(X, Y, 0, -0.14, 0.035, 0.02);
}
const headZ = (X, Y) => HEAD.z + HEAD.rz * Math.sqrt(Math.max(0, 1 - (X / (HEAD.rx * (1 - 0.23 * soft(-Y, 0, HEAD.ry)))) ** 2 - (Y / HEAD.ry) ** 2)) + face(X, Y);

function head(m, o) {
  const { y: cy } = HEAD;
  m.add(surface(m.seg(64, 18), m.seg(52, 14), (u, v) => {
    let ph = (u - 0.5) * TAU; ph -= 0.55 * Math.sin(ph);
    let th = v * Math.PI; th += 0.2 * Math.sin(2 * th);
    const Y = -Math.cos(th) * HEAD.ry, narrow = 1 - 0.23 * soft(-Y, 0, HEAD.ry);
    const X = Math.sin(th) * Math.sin(ph) * HEAD.rx * narrow;
    let z = HEAD.z + Math.sin(th) * Math.cos(ph) * HEAD.rz;
    if (Math.cos(ph) > 0) z += face(X, Y) * soft(Math.cos(ph), 0, 0.4);
    return [X, cy + Y, z];
  }), skin(o.skin));
  const line = (pts, thick, look) => m.rod(pts.map(([X, Y, out = 0.001]) => [X, cy + Y, headZ(X, Y) + out]), thick, look, 0, 8, 20);
  const lip = skin(o.female ? 0xa4382e : 0x8e4a3c), swell = (k) => (t) => k * Math.sin(Math.PI * (0.07 + t * 0.86));
  line([[-0.031, -0.095, -0.003], [-0.013, -0.0875], [0, -0.0905], [0.013, -0.0875], [0.031, -0.095, -0.003]], swell(0.0052), lip);
  line([[-0.027, -0.0975, -0.004], [-0.011, -0.1045, 0], [0.011, -0.1045, 0], [0.027, -0.0975, -0.004]], swell(0.0064), lip);
  for (const s of [-1, 1]) {
    const X = s * 0.047, Y = cy + 0.022, z = headZ(0.047, 0.022);
    line([[s * 0.011, 0.05], [s * 0.034, 0.062], [s * 0.064, 0.063], [s * 0.094, 0.047, -0.002]], (t) => 0.0056 * (1 - t * 0.62), hair(o.hair)); // the joined brows of the statues
    m.ball(X, Y, z - 0.0055, 0.019, 0.0104, 0.0105, [0xf0eadc, 0.22, 0, 0.1, 0]);
    m.ball(X, Y, z + 0.0034, 0.0082, 0.0082, 0.0036, [o.iris, 0.1, 0.2, 0.9, 0]);
    m.ball(X, Y, z + 0.0068, 0.0034, 0.0034, 0.002, [0x050304, 0.1, 0, 0, 0]);
    m.ball(X + 0.0028, Y + 0.0028, z + 0.0082, 0.0013, 0.0013, 0.001, [0xffffff, 0.1, 0, 1.2, 0]);
    m.rod([[X - s * 0.024, Y + 0.0005, z - 0.001], [X - s * 0.004, Y + 0.0112, z + 0.0058], [X + s * 0.018, Y + 0.0085, z + 0.0028], [X + s * 0.032, Y + 0.002, z - 0.007]], () => 0.0027, hair(0x180e0a), 0, 6, 16);
    m.rod([[X - s * 0.022, Y - 0.001, z - 0.002], [X, Y - 0.0102, z + 0.0038], [X + s * 0.026, Y, z - 0.005]], () => 0.0019, skin(0x5a3022), 0, 6, 12);
    m.ball(s * 0.121, cy - 0.008, -0.004, 0.015, 0.034, 0.022, skin(o.skin));
    m.hoop([s * 0.132, cy - 0.062, 0.002], [1, 0, 0.3], 0.021, 0.0045, GOLD);
    m.ball(s * 0.134, cy - 0.095, 0.004, 0.009, 0.012, 0.009, LAPIS);
  }
  m.add(new THREE.CylinderGeometry(0.058, 0.072, 0.17, m.seg(20, 8), 1, true).translate(0, 2.19, -0.004), skin(o.skin));
}

// rows of tight curls, as the sculptors carved them
const curls = (a, Y, size) => size * Math.abs(Math.sin((Y / 0.033) * Math.PI)) * (0.5 + 0.5 * Math.sin(a * 27 + Math.floor(Y / 0.033) * 2.1));
function beard(m, o) {
  const { y: cy } = HEAD, len = o.beard;
  const point = (u, t) => {
    const a = (u - 0.5) * 3.4, top = lerp(-0.116, 0.0, soft(Math.abs(a), 0.3, 1.2)), end = -len + 0.035 * (a / 1.7) ** 2;
    const Y = lerp(top, end, t), c = m.fine ? curls(a, Y, 0.0115) : 0.004;
    const wide = 0.122 + 0.016 * Math.sin(Math.PI * Math.min(1, t * 1.3)) - 0.016 * t;
    const deep = 0.106 + 0.034 * soft(t, 0, 0.3) - 0.034 * soft(t, 0.45, 1);
    return [Math.sin(a) * (wide + c), cy + Y, Math.cos(a) * (deep + c) + 0.03 * t];
  };
  const shade = (x, y, z) => hair(m.fine && Math.abs(Math.sin(((y - cy) / 0.033) * Math.PI)) > 0.82 ? o.hairLit : o.hair);
  m.add(surface(m.seg(70, 16), m.seg(48, 10), point, false), shade);
  m.add(surface(m.seg(70, 16), 1, (u, v) => { const p = point(u, 1); return [lerp(p[0], 0, v), p[1] + 0.012 * v, lerp(p[2], -0.01, v)]; }, false), hair(o.hair));
  const z = headZ(0, -0.07);
  for (const s of [-1, 1]) m.rod([[0, cy - 0.07, z + 0.006], [s * 0.034, cy - 0.079, z + 0.004], [s * 0.066, cy - 0.104, z - 0.022], [s * 0.074, cy - 0.15, z - 0.04]], (t) => 0.012 * (1 - t * 0.85) + 0.001, hair(o.hair), 0, 8, 16);
}
function locks(m, o) {
  const { y: cy } = HEAD, long = o.female ? 0.62 : 0.29;
  m.add(surface(m.seg(60, 14), m.seg(40, 10), (u, v) => {
    const a = Math.PI + (u - 0.5) * 4.15, Y = 0.135 - v * (0.135 + long);
    const bunch = o.female ? 0.052 * soft(v, 0.25, 0.65) - 0.03 * soft(v, 0.78, 1) : 0.078 * soft(v, 0.45, 0.85) - 0.035 * soft(v, 0.88, 1);
    const crown = Math.sqrt(Math.max(0.12, 1 - Math.max(0, Y - 0.04) ** 2 / 0.0125));
    const r = (0.131 + bunch) * crown + (m.fine ? curls(a, Y, 0.007 + 0.01 * soft(v, 0.4, 0.8)) : 0.006);
    return [Math.sin(a) * r, cy + Y, Math.cos(a) * r * 0.97];
  }, false), (x, y) => hair(m.fine && Math.abs(Math.sin(((y - cy) / 0.033) * Math.PI)) > 0.84 ? o.hairLit : o.hair));
  if (o.female) for (const s of [-1, 1]) m.rod([[s * 0.1, cy + 0.02, 0.07], [s * 0.15, cy - 0.16, 0.07], [s * 0.14, cy - 0.34, 0.13], [s * 0.16, cy - 0.5, 0.15]], (t) => 0.024 + 0.006 * Math.sin(t * 40) - 0.012 * t, hair(o.hair), 0, 10, 40);
}

// the crown of the gods: a tall cap ringed with pairs of horns, one above another
function crown(m, o) {
  const { y: cy } = HEAD, pairs = o.horns, tall = 0.12 + pairs * 0.036, low = cy + 0.092;
  const wide = (v) => lerp(0.134, 0.097, v) * (v > 0.82 ? Math.sqrt(Math.max(0.04, 1 - ((v - 0.82) / 0.185) ** 2)) : 1);
  m.add(surface(m.seg(40, 12), m.seg(26, 7), (u, v) => [Math.sin(u * TAU) * wide(v), low + v * tall, Math.cos(u * TAU) * wide(v)]), (x, y) => (y - low < 0.024 ? GOLD : o.cap));
  for (let i = 0; i < pairs; i++) {
    const h = 0.022 + (i / pairs) * (tall * 0.74), r = wide(h / tall) + 0.012;
    for (const s of [-1, 1]) m.rod([[0, low + h, r], [s * Math.sin(0.7) * r, low + h + 0.003, Math.cos(0.7) * r], [s * Math.sin(1.45) * (r + 0.004), low + h + 0.016, Math.cos(1.45) * r], [s * (r + 0.016), low + h + 0.07, -0.012]], (t) => 0.0125 * (1 - t) ** 0.7 + 0.0012, GOLD, 0, 8, 18);
  }
  m.hoop([0, low + 0.03, wide(0.1) + 0.014], [0, 0, 1], 0.017, 0.0055, GOLD);
  m.ball(0, low + 0.03, wide(0.1) + 0.016, 0.011, 0.011, 0.008, LAPIS);
  m.ball(0, low + tall + 0.012, 0, 0.022, 0.026, 0.022, GOLD);
  return low + tall;
}

// an eagle's head, for the winged sages
function eagle(m, o) {
  const { y: cy } = HEAD;
  m.add(surface(m.seg(40, 12), m.seg(30, 9), (u, v) => {
    const th = v * Math.PI, ph = (u - 0.5) * TAU, ruffle = m.fine ? 0.006 * Math.abs(Math.sin(u * 90) * Math.sin(v * 55)) : 0;
    return [Math.sin(th) * Math.sin(ph) * (0.134 + ruffle), cy - Math.cos(th) * 0.16, Math.sin(th) * Math.cos(ph) * (0.16 + ruffle)];
  }), (x, y, z) => skin(z > 0.07 && y < cy + 0.07 ? 0xe8dcc4 : y > cy + 0.03 ? 0x7a4c24 : 0xb58a54));
  m.rod([[0, cy + 0.008, 0.128], [0, cy + 0.008, 0.232], [0, cy - 0.04, 0.29], [0, cy - 0.115, 0.27]], (t) => 0.068 * (1 - t) ** 0.75 + 0.001, [0xe8b43c, 0.35, 0.35, 0.05, 0], 0, 12, 22);
  m.rod([[0, cy - 0.058, 0.12], [0, cy - 0.076, 0.2], [0, cy - 0.086, 0.236]], (t) => 0.038 * (1 - t) + 0.001, [0xc8902c, 0.4, 0.3, 0, 0], 0, 10, 12);
  for (const s of [-1, 1]) {
    m.hoop([s * 0.093, cy + 0.032, 0.121], [s * 0.62, 0.05, 0.78], 0.027, 0.007, hair(0x1a100a));
    m.ball(s * 0.093, cy + 0.032, 0.121, 0.025, 0.025, 0.014, [0xffc83c, 0.15, 0.3, 0.9, 0]);
    m.ball(s * 0.1, cy + 0.032, 0.132, 0.0095, 0.0095, 0.006, [0x050304, 0.1, 0, 0, 0]);
  }
  for (let i = 0; i < (m.fine ? 11 : 5); i++) { const k = i / (m.fine ? 11 : 5); m.rod([[0, cy + 0.13 - k * 0.1, 0.05 - k * 0.16], [0, cy + 0.19 - k * 0.12, -0.02 - k * 0.18], [0, cy + 0.19 - k * 0.17, -0.1 - k * 0.2]], (t) => 0.017 * (1 - t) + 0.001, skin(i % 2 ? 0x8a5a2a : 0xc89a5a), 0, 6, 8); }
  m.add(new THREE.CylinderGeometry(0.075, 0.1, 0.2, m.seg(18, 8), 1, true).translate(0, 2.19, -0.004), skin(0xa8804c));
}

// ---------- the body and its robe ----------
// height, half width, half depth
const FRAME = [[0.08, 0.34, 0.27], [0.55, 0.3, 0.225], [0.95, 0.255, 0.185], [1.28, 0.25, 0.17], [1.5, 0.187, 0.132], [1.7, 0.225, 0.152], [1.86, 0.285, 0.172], [2.0, 0.318, 0.158], [2.08, 0.268, 0.128], [2.13, 0.145, 0.102], [2.175, 0.068, 0.066]];
function frameAt(y) {
  let i = 0;
  while (i < FRAME.length - 2 && FRAME[i + 1][0] < y) i++;
  const a = FRAME[Math.max(0, i - 1)], b = FRAME[i], c = FRAME[i + 1], d = FRAME[Math.min(FRAME.length - 1, i + 2)], t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1);
  return [1, 2].map((k) => { const m0 = (c[k] - a[k]) * 0.35, m1 = (d[k] - b[k]) * 0.35, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; });
}
function robe(m, o) {
  const hem = o.seated ? 1.27 : o.sage ? 0.62 : 0.1, step = 0.27;
  m.add(surface(m.seg(92, 22), m.seg(120, 28), (u, v) => {
    const a = (u - 0.5) * TAU;
    let y = hem + v * (2.175 - hem);
    let [rx, rz] = frameAt(y);
    if (o.female) { const top = soft(y, 1.55, 2.0); rx *= 1 - 0.13 * top; rx *= 1 + 0.07 * Math.exp(-(((y - 1.22) / 0.18) ** 2)); rz *= 1 + 0.17 * Math.exp(-(((y - 1.76) / 0.09) ** 2)) * Math.max(0, Math.cos(a)); }
    const loose = clamp((1.45 - y) / 1.1, 0, 1);
    let r = 1 + 0.045 * loose * Math.sin(a * 15 + Math.sin(y * 5) * 1.6);
    if (o.tiers && y < 1.44) { // the layered robe: each layer flares out over the one below
      const k = (y - hem) / step, f = k - Math.floor(k);
      r += 0.11 * (1 - f) ** 1.7;
      if (f < 0.2) y -= 0.026 * Math.abs(Math.sin(a * 23)) * (1 - f / 0.2);
    }
    return [Math.sin(a) * rx * r, y, Math.cos(a) * rz * r];
  }), (x, y, z) => {
    if (y > 2.112) return skin(o.skin);
    if (y > 2.092) return GOLD; // the collar
    if (y > 1.43 && y < 1.515) return Math.abs(Math.sin(Math.atan2(x, z) * 18)) > 0.9 ? LAPIS : GOLD; // the belt
    const sash = x * 0.95 + (y - 1.79);
    if (y > 1.515) return Math.abs(sash) < 0.022 ? GOLD : cloth(sash > 0 ? o.shawl : o.robe, sash > 0 ? 0.45 : 0.2);
    if (o.tiers) {
      const k = (y - hem + 0.026) / step, f = k - Math.floor(k);
      if (f < 0.07 && y > hem + 0.02) return GOLD;
      return cloth(Math.floor(k) % 2 ? o.robe2 : o.robe, 1);
    }
    if (y < hem + 0.11) return y < hem + 0.05 ? cloth(o.shawl, 1) : GOLD;
    return Math.abs(x) < 0.028 && z > 0 ? GOLD : cloth(o.robe, 0.35);
  });
  // the necklaces
  m.hoop([0, 2.095, 0.012], [0, 0.94, 0.34], 0.1, 0.014, GOLD);
  for (let row = 0; row < (m.fine ? (o.female ? 3 : 1) : 0); row++) {
    const n = 19;
    for (let i = 0; i <= n; i++) {
      const k = i / n - 0.5, y = 2.065 - row * 0.062 - (1 - 4 * k * k) * (0.05 + row * 0.015), [rx, rz] = frameAt(y), a = k * (1.9 + row * 0.25);
      m.ball(Math.sin(a) * rx * 0.93, y, Math.cos(a) * rz * 1.04 + (o.female && y < 1.84 ? 0.018 : 0), 0.0145, 0.017, 0.012, (i + row) % 2 ? GOLD : LAPIS);
    }
  }
  for (const s of o.seated ? [] : [-1, 1]) { // tassels hanging from the belt
    m.rod([[s * 0.035, 1.45, 0.145], [s * 0.06, 1.2, 0.215], [s * 0.075, 0.96, 0.24]], () => 0.0095, cloth(o.shawl), 0, 6, 14);
    m.add(new THREE.ConeGeometry(0.03, 0.1, m.seg(12, 6), 1, true).translate(s * 0.076, 0.91, 0.242), GOLD);
  }
}

const POSES = { // shoulder, elbow, wrist for the right side; the left is its mirror
  hang: [[0.285, 1.985, 0], [0.4, 1.57, -0.012], [0.415, 1.17, 0.06]],
  clasp: [[0.285, 1.985, 0], [0.368, 1.57, 0.035], [0.062, 1.47, 0.235]],
  raise: [[0.285, 1.985, 0], [0.41, 1.62, 0.09], [0.37, 1.73, 0.385]],
  rest: [[0.285, 1.985, 0], [0.37, 1.57, 0.05], [0.18, 1.365, 0.37]], // a seated god's hand laid on the knee
};
function arm(m, o, s, pose) {
  const [sh, el, wr] = POSES[pose].map(([x, y, z]) => [x * s, y, z]), part = pose === 'clasp' || o.seated ? 0 : s > 0 ? 1 : 2;
  const start = [sh[0] * 0.66, 2.005, 0];
  m.rod([start, sh, el, wr], (t) => (t < 0.62 ? lerp(0.088, 0.057, t / 0.62) : lerp(0.057, 0.036, (t - 0.62) / 0.38) + 0.008 * Math.sin(Math.PI * (t - 0.62) / 0.38)), (x, y, z) => {
    const near = Math.hypot(x - start[0], y - start[1], z - start[2]);
    return near < 0.3 ? cloth(o.shawl, 0.5) : near < 0.33 ? GOLD : skin(o.skin);
  }, part, 14, 34);
  const along = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]).normalize();
  const at = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const upper = V(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]).normalize();
  m.hoop(at(sh, el, 0.62), upper.toArray(), 0.07, 0.012, GOLD, part);
  const w = at(el, wr, 0.9);
  m.hoop(w, along.toArray(), 0.044, 0.011, GOLD, part);
  m.ball(w[0] + s * 0.048, w[1], w[2] + 0.008, 0.012, 0.022, 0.022, GOLD, part); // a rosette on the bracelet
  // the hand
  const palm = V(...wr).addScaledVector(along, 0.045), turn = new THREE.Quaternion().setFromUnitVectors(UP, along);
  m.ball(palm.x, palm.y, palm.z, 0.026, 0.052, 0.042, skin(o.skin), part, turn);
  if (m.fine) {
    const across = V(0, 0, 1).cross(along).normalize();
    const side = pose === 'clasp' ? UP.clone() : V(0, 0, 1);
    for (let k = 0; k < 4; k++) {
      const base = palm.clone().addScaledVector(along, 0.035).addScaledVector(side, (k - 1.5) * 0.019), mid = base.clone().addScaledVector(along, 0.035), tip = mid.clone().addScaledVector(along, 0.025).addScaledVector(across, -s * 0.014);
      m.rod([base.toArray(), mid.toArray(), tip.toArray()], (t) => 0.0095 * (1 - t * 0.4), skin(o.skin), part, 6, 8);
    }
    const t0 = palm.clone().addScaledVector(side, 0.038), t1 = t0.clone().addScaledVector(along, 0.04).addScaledVector(side, 0.016);
    m.rod([t0.toArray(), t1.toArray()], (t) => 0.011 * (1 - t * 0.35), skin(o.skin), part, 6, 6);
  }
  return { hand: V(...wr).addScaledVector(along, 0.07), part };
}
function feet(m, o) {
  for (const s of [-1, 1]) {
    const part = s > 0 ? 3 : 4, x = s * 0.125;
    m.ball(x, 0.012, 0.075, 0.074, 0.016, 0.15, [0x8a1c12, 0.7, 0, 0, 0], part); // red soles
    m.ball(x, 0.033, 0.075, 0.07, 0.012, 0.145, [0x14100e, 0.6, 0, 0, 0], part);
    m.ball(x, 0.062, 0.055, 0.054, 0.04, 0.115, skin(o.skin), part);
    for (let k = 0; k < (m.fine ? 4 : 0); k++) m.ball(x + (k - 1.5) * 0.025, 0.052, 0.168, 0.013, 0.014, 0.022, skin(o.skin), part);
    m.hoop([x, 0.065, 0.085], [0, 0.2, 1], 0.052, 0.008, [0x14100e, 0.6, 0, 0, 0], part);
    if (o.sage) m.rod([[x * 0.85, 0.7, 0], [x, 0.4, 0.012], [x, 0.07, 0.01]], (t) => lerp(0.092, 0.042, t) + 0.016 * Math.exp(-(((t - 0.66) / 0.14) ** 2)), skin(o.skin), part, 14, 22);
  }
}

// how far a seated god's body comes down from where it would stand
const SIT = 0.31;
// the skirt of a seated god: from the waist, over the lap to the knees and down to the footstool: [y, z, half width, half depth]
const LAP = [[0.975, -0.02, 0.252, 0.172], [0.875, 0.01, 0.305, 0.19], [0.84, 0.24, 0.295, 0.135], [0.83, 0.46, 0.275, 0.132], [0.73, 0.57, 0.262, 0.14], [0.5, 0.58, 0.272, 0.15], [0.265, 0.57, 0.315, 0.185]];
function lap(m, o) {
  const path = new THREE.CatmullRomCurve3(LAP.map(([y, z]) => V(0, y, z))), long = path.getLength(), step = 0.2, across = V(1, 0, 0);
  const nu = m.seg(92, 22), nv = m.seg(110, 26);
  const sized = (t, k) => { const at = path.getUtoTmapping(t) * (LAP.length - 1), i = Math.min(LAP.length - 2, Math.floor(at)); return lerp(LAP[i][k], LAP[i + 1][k], at - i); };
  const g = surface(nu, nv, (u, v) => {
    const t = 1 - v, a = (u - 0.5) * TAU, c = path.getPointAt(t), along = path.getTangentAt(t), out = along.clone().cross(across).normalize();
    const k = ((1 - t) * long) / step, f = k - Math.floor(k);
    let r = 1 + 0.025 * t * Math.sin(a * 15);
    r += 0.09 * (1 - f) ** 1.7;                                   // each layer flares over the one below
    if (f < 0.2) c.addScaledVector(along, 0.022 * Math.abs(Math.sin(a * 23)) * (1 - f / 0.2));
    const x = Math.sin(a) * sized(t, 2) * r, d = Math.cos(a) * sized(t, 3) * r;
    return [c.x + x, c.y + out.y * d, c.z + out.z * d];
  });
  m.add(g, (x, y, z, i) => {
    const t = 1 - Math.floor(i / (nu + 1)) / nv, k = ((1 - t) * long) / step, f = k - Math.floor(k);
    if (f < 0.09) return GOLD;
    return cloth(Math.floor(k) % 2 ? o.robe2 : o.robe, 1);
  });
}

// a feather lying along +y
function feather(m, len, wide, tone, tip) {
  return surface(m.seg(4, 2), m.seg(10, 4), (u, v) => {
    const a = (u - 0.5) * 2, w = wide * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.07)) ** 0.55;
    return [a * w, v * len, -0.012 * a * a + 0.016 * Math.sin(v * Math.PI)];
  }, false);
}
function wings(m, o) {
  const [deep, mid, bright] = o.wing;
  for (const s of [-1, 1]) {
    const part = s > 0 ? 5 : 6, root = V(s * 0.13, 1.9, -0.17);
    const set = (tip, from, to, long, grow, tone, edge, count, z) => {
      for (let i = 0; i < count; i++) {
        const k = i / (count - 1), at = root.clone().lerp(V(s * tip[0], tip[1], tip[2]), k), dir = V(s * lerp(from[0], to[0], k), lerp(from[1], to[1], k), -0.06).normalize(), len = long + grow * k;
        const g = feather(m, len, 0.045 + 0.012 * (1 - k), tone, edge).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir)).translate(at.x, at.y, at.z + z - i * 0.0012);
        m.add(g, (x, y, pz) => { const d = Math.hypot(x - at.x, y - at.y) / len; return [d > 0.72 ? edge : d < 0.12 ? GOLD[0] : tone, 0.55, 0.25, 0.03, 0]; }, part);
      }
    };
    const n = m.fine ? 17 : 7;
    set([0.78, 2.62, -0.26], [0.12, -1], [0.95, 0.5], 0.56, 0.5, deep, mid, n, 0); // the raised wing
    set([0.66, 2.5, -0.23], [0.1, -1], [0.85, 0.25], 0.27, 0.24, mid, bright, n, 0.022);
    set([0.52, 2.34, -0.2], [0.1, -1], [0.75, 0.1], 0.13, 0.1, bright, GOLD[0], n, 0.04);
    set([0.5, 1.62, -0.24], [0.1, -1], [0.55, -0.82], 0.6, 0.34, deep, mid, m.fine ? 12 : 5, -0.012); // the lower wing
    set([0.4, 1.68, -0.2], [0.1, -1], [0.45, -0.8], 0.28, 0.16, mid, bright, m.fine ? 12 : 5, 0.012);
    m.rod([[s * 0.1, 1.9, -0.16], [s * 0.36, 2.2, -0.2], [s * 0.78, 2.62, -0.26]], (t) => 0.045 * (1 - t) + 0.008, GOLD, part, 8, 14);
  }
}

// ---------- the whole figure ----------
function sculpt(o, fine) {
  const m = maker(fine);
  const held = {};
  const upper = m.mark();
  if (o.bird) eagle(m, o);
  else { head(m, o); locks(m, o); if (o.beard) beard(m, o); }
  const top = o.bird ? HEAD.y + 0.14 : crown(m, o);
  if (o.bird) m.hoop([0, HEAD.y + 0.085, -0.004], [0, 1, 0.16], 0.098, 0.013, GOLD);
  robe(m, o);
  for (const s of [-1, 1]) { const pose = o.arms[s > 0 ? 1 : 0]; held[s] = arm(m, o, s, o.seated && pose === 'hang' ? 'rest' : pose); }
  if (!o.seated) feet(m, o);
  if (o.sage) { // a long fringed cloak, wings, the bucket and the cone
    m.add(surface(m.seg(40, 10), m.seg(50, 10), (u, v) => {
      const a = Math.PI + (u - 0.5) * 2.5, y = 0.16 + v * 1.86, [rx, rz] = frameAt(y), out = 1.16 + 0.16 * (1 - v) + 0.04 * Math.sin(a * 17) * (1 - v);
      return [Math.sin(a) * rx * out, y - (v < 0.02 ? 0.03 * Math.abs(Math.sin(a * 30)) : 0), Math.cos(a) * rz * out];
    }, false), (x, y) => (y < 0.24 || y > 1.98 ? GOLD : cloth(o.cloak, 1)));
    wings(m, o);
    const bucket = held[1].hand, b = held[1].part;
    m.add(new THREE.CylinderGeometry(0.075, 0.055, 0.12, m.seg(20, 8)).translate(bucket.x + 0.02, bucket.y - 0.12, bucket.z), GOLD, b);
    m.hoop([bucket.x + 0.02, bucket.y - 0.045, bucket.z], [0, 0, 1], 0.07, 0.007, GOLD, b);
    const cone = held[-1].hand, c = held[-1].part;
    m.add(surface(m.seg(24, 8), m.seg(20, 6), (u, v) => { const r = 0.05 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.08)) * (1 - 0.35 * v) * (1 + (m.fine ? 0.2 * Math.abs(Math.sin(u * 28) * Math.sin(v * 24)) : 0)); return [cone.x + Math.sin(u * TAU) * r, cone.y + v * 0.15 - 0.02, cone.z + Math.cos(u * TAU) * r]; }), [0x9a6a28, 0.5, 0.4, 0, 0], c);
  }
  // what a great god holds or carries
  if (o.rodRing) {
    const h = held[-1].hand;
    m.rod([[h.x, h.y - 0.2, h.z], [h.x, h.y + 0.62, h.z]], () => 0.016, GOLD, held[-1].part, 8, 8);
    m.ball(h.x, h.y + 0.65, h.z, 0.032, 0.045, 0.032, LAPIS, held[-1].part);
    m.hoop([h.x, h.y + 0.12, h.z + 0.02], [0, 0, 1], 0.085, 0.014, GOLD, held[-1].part);
  }
  if (o.saw) {
    const h = held[-1].hand, part = held[-1].part;
    m.rod([[h.x, h.y - 0.1, h.z], [h.x, h.y + 0.08, h.z]], () => 0.022, hair(0x3a2210), part, 8, 6);
    m.rod([[h.x, h.y + 0.08, h.z], [h.x - 0.03, h.y + 0.4, h.z], [h.x - 0.02, h.y + 0.74, h.z]], (t) => 0.026 * (1 - t * 0.7), GOLD, part, 8, 20);
    for (let i = 0; i < 12; i++) m.add(new THREE.ConeGeometry(0.019, 0.05, 6).rotateZ(-Math.PI / 2).translate(h.x + 0.012 - 0.025 * Math.sin((i / 12) * Math.PI * 0.8), h.y + 0.13 + i * 0.046, h.z), GOLD, part);
  }
  if (o.dates) { const h = held[1].hand, r = chance(3); for (let i = 0; i < 22; i++) m.ball(h.x + (r() - 0.5) * 0.09, h.y - 0.03 - r() * 0.16, h.z + (r() - 0.5) * 0.07, 0.019, 0.028, 0.019, skin(r() < 0.5 ? 0x8a3a12 : 0xb8701c), held[1].part); }
  if (o.weapons) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { // maces and quivers rising behind the shoulders
    const from = V(s * 0.17, 1.98, -0.17), to = V(s * (0.34 + k * 0.2), 2.86 - k * 0.2, -0.19);
    m.rod([from.toArray(), to.toArray()], () => 0.017, hair(0x4a2a12), 0, 8, 6);
    if (k === 1) m.add(new THREE.ConeGeometry(0.045, 0.14, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize())).translate(to.x, to.y, to.z), SILVER);
    else m.ball(to.x, to.y, to.z, 0.065, 0.065, 0.065, GOLD);
  }
  if (o.sprigs) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { // green shoots above the shoulders
    const from = [s * 0.18, 1.99, -0.16], to = [s * (0.32 + k * 0.13), 2.72 - k * 0.15, -0.19];
    m.rod([from, [s * (0.28 + k * 0.07), 2.38 - k * 0.05, -0.2], to], () => 0.01, skin(0x4a6a22), 0, 6, 12);
    for (let i = 0; i < 5; i++) { const t = 0.45 + i * 0.13, x = lerp(from[0], to[0], t), y = lerp(from[1], to[1], t) + 0.06 * Math.sin(t * Math.PI); for (const q of [-1, 1]) m.ball(x + q * 0.035, y + 0.02, -0.19, 0.036, 0.014, 0.008, [0x6aa838, 0.6, 0, 0.04, 0], 0, new THREE.Quaternion().setFromAxisAngle(AHEAD, q * 0.7)); }
  }
  if (o.moonCrown) m.rod([[-0.17, top + 0.2, 0.03], [-0.13, top + 0.055, 0.03], [0, top + 0.015, 0.03], [0.13, top + 0.055, 0.03], [0.17, top + 0.2, 0.03]], (t) => 0.028 * Math.sin(Math.PI * (0.04 + t * 0.92)) + 0.001, [0xe8f2ff, 0.2, 0.6, 1.3, 0], 0, 10, 40);
  if (o.starCrown) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; m.rod([[0, top + 0.14, 0.02], [Math.sin(a) * (i % 2 ? 0.09 : 0.14), top + 0.14 + Math.cos(a) * (i % 2 ? 0.09 : 0.14), 0.02]], (t) => 0.021 * (1 - t) + 0.0008, [0xffe0a0, 0.2, 0.8, 0.9, 0], 0, 6, 6); }
  if (o.vase) { // the jar that never stops flowing, held before the breast
    const y = 1.48, z = 0.32;
    m.add(surface(m.seg(28, 10), m.seg(24, 8), (u, v) => { const r = 0.028 + 0.05 * Math.sin(Math.PI * Math.min(1, v * 1.35)) ** 0.8 * (v < 0.74 ? 1 : 0) + (v > 0.9 ? (v - 0.9) * 0.35 : 0); return [Math.sin(u * TAU) * r, y - 0.07 + v * 0.17, z + Math.cos(u * TAU) * r]; }), GOLD);
    m.ball(0, y + 0.1, z, 0.03, 0.012, 0.03, [0x8affff, 0.1, 0.2, 1.4, 0]);
  }
  if (o.seated) { m.shift(upper, -SIT); lap(m, o); const low = m.mark(); feet(m, o); m.shift(low, 0.2, 0.62); }
  return m.done();
}

// the lightest form, for those seen far off: the layered robe, the head, the crown and the wings
function sketch(o) {
  const m = maker(false);
  m.add(surface(8, 14, (u, v) => {
    const a = (u - 0.5) * TAU, y = (o.sage ? 0.62 : 0.1) + v * (2.12 - (o.sage ? 0.62 : 0.1)), [rx, rz] = frameAt(y);
    return [Math.sin(a) * rx * 1.04, y, Math.cos(a) * rz * 1.04];
  }), (x, y) => (y > 1.52 ? cloth(o.shawl) : o.tiers ? cloth(Math.floor((y + 0.05) / 0.3) % 2 ? o.robe2 : o.robe) : cloth(o.robe)));
  m.add(new THREE.SphereGeometry(1, 7, 5).scale(0.12, 0.17, 0.13).translate(0, HEAD.y, 0), skin(o.bird ? 0xb58a54 : o.skin));
  if (!o.bird) m.add(new THREE.SphereGeometry(1, 7, 5).scale(0.17, o.female ? 0.3 : 0.19, 0.12).translate(0, HEAD.y - (o.female ? 0.16 : 0.08), o.female ? -0.05 : -0.03), hair(o.hair));
  if (o.beard) m.add(new THREE.ConeGeometry(0.11, o.beard, 7).rotateX(Math.PI).translate(0, HEAD.y - 0.1 - o.beard / 2, 0.1), hair(o.hair));
  if (!o.bird) m.add(new THREE.CylinderGeometry(0.09, 0.13, 0.2, 8).translate(0, HEAD.y + 0.2, 0), o.cap);
  for (const s of [-1, 1]) {
    m.add(new THREE.CylinderGeometry(0.06, 0.04, 0.85, 5).rotateZ(s * 0.13).translate(s * 0.36, 1.6, 0), skin(o.skin), s > 0 ? 1 : 2);
    if (o.sage) {
      m.add(new THREE.CylinderGeometry(0.08, 0.045, 0.66, 5).translate(s * 0.12, 0.34, 0), skin(o.skin), s > 0 ? 3 : 4);
      m.add(surface(3, 5, (u, v) => { const k = u, wide = 0.55 * (1 - 0.45 * k); return [s * (0.13 + k * 0.85), 1.9 + k * 0.75 - v * wide - k * k * 0.1, -0.2 - 0.05 * k]; }, false), (x, y) => skin(o.wing[Math.abs(x) > 0.6 ? 0 : 1]), s > 0 ? 5 : 6);
      m.add(surface(2, 4, (u, v) => [s * (0.13 + u * 0.55 * (1 - 0.5 * v)), 1.85 - v * 1.0, -0.22], false), skin(o.wing[0]), s > 0 ? 5 : 6);
    }
  }
  return m.done();
}

// ---------- the guards of the Skyport ----------
// A soldier in armour of the future: a helmet with a crest and a glowing visor, plated chest and shoulders, a short
// skirt of plates, armoured legs and boots, and a tall staff of light (or, for an officer, a long cape).
function soldier(o, fine) {
  const m = maker(fine), A = [o.armor, 0.24, 0.6, 0, 0], T = GOLD, S = [o.suit, 0.6, 0.25, 0, 0], VIS = [o.visor, 0.08, 0.3, 1.7, 0], BOOT = [0x15181e, 0.35, 0.55, 0, 0];
  // the helmet
  m.ball(0, 2.39, -0.005, 0.15, 0.175, 0.162, A);
  m.ball(0, 2.375, 0.075, 0.128, 0.052, 0.098, VIS);                    // the visor
  m.ball(0, 2.275, 0.055, 0.105, 0.06, 0.095, A);                        // the chin guard
  m.rod([[0, 2.47, 0.15], [0, 2.6, 0.02], [0, 2.56, -0.12], [0, 2.43, -0.19]], (t) => 0.028 * (1 - 0.4 * t), T, 0, 8, 18); // the crest
  for (const s of [-1, 1]) m.ball(s * 0.148, 2.38, 0, 0.022, 0.05, 0.05, VIS);  // lights at the ears
  m.rod([[0, 2.1, 0], [0, 2.26, 0.01]], () => 0.065, S, 0, 10, 4);          // the neck
  // the chest and back: armour plates over the suit, with a gold belt and a chevron of light
  m.add(surface(m.seg(64, 18), m.seg(48, 14), (u, v) => {
    const a = (u - 0.5) * TAU, y = 1.26 + v * (2.13 - 1.26), [rx, rz] = frameAt(y);
    const plate = y > 1.52 ? 1.09 + 0.05 * Math.max(0, Math.cos(a)) * soft(y, 1.6, 1.85) : 1.03 + 0.03 * (Math.abs(Math.sin((y - 1.26) * 38)) > 0.85 ? 1 : 0);
    return [Math.sin(a) * rx * plate * (o.broad || 1), y, Math.cos(a) * rz * plate];
  }), (x, y, z) => {
    if (y > 1.43 && y < 1.52) return T;                                            // the belt
    if (y < 1.43) return Math.abs(Math.sin((y - 1.26) * 38)) > 0.85 ? T : S;         // plates over the belly
    if (z > 0 && y > 1.58 && y < 1.92 && Math.abs(Math.abs(x) * 0.9 - (y - 1.6)) < 0.016) return VIS; // the chevron
    if (y > 2.07) return T;                                                         // the gorget
    return Math.abs(x) < 0.012 && z > 0 ? T : A;
  });
  // the skirt of plates over the hips
  m.add(surface(m.seg(48, 12), m.seg(10, 4), (u, v) => {
    const a = (u - 0.5) * TAU, y = 1.02 + v * 0.3, [rx, rz] = frameAt(y), out = 1.12 + 0.12 * (1 - v);
    return [Math.sin(a) * rx * out, y, Math.cos(a) * rz * out];
  }), (x, y, z) => (y < 1.06 ? T : Math.abs(Math.sin(Math.atan2(x, z) * 6)) < 0.08 ? S : A));
  // the legs, in armour, with knee guards and boots
  for (const s of [-1, 1]) {
    const x = s * 0.128;
    m.rod([[x * 0.9, 1.18, 0], [x, 0.64, 0.015], [x, 0.14, 0]], (t) => lerp(0.105, 0.062, t), S, 0, 12, 18);
    m.ball(x * 1.05, 0.93, 0.025, 0.1, 0.19, 0.1, A);                       // the thigh plate
    m.ball(x, 0.63, 0.075, 0.068, 0.075, 0.055, T);                         // the knee guard
    m.rod([[x, 0.56, 0.055], [x, 0.36, 0.06], [x, 0.19, 0.05]], (t) => 0.058 - 0.01 * t, A, 0, 10, 8); // the shin guard
    m.ball(x, 0.075, 0.045, 0.078, 0.075, 0.155, BOOT);                     // the boot
    m.ball(x, 0.02, 0.05, 0.082, 0.02, 0.16, T);                            // its gold sole
  }
  // the shoulders and arms
  const held = {};
  for (const s of [-1, 1]) {
    m.ball(s * 0.3, 2.0, -0.005, 0.135, 0.095, 0.135, A);
    m.hoop([s * 0.3, 1.94, -0.005], [0, 1, 0], 0.125, 0.012, T);
    const staffArm = o.staff && s > 0;
    const [sh, el, wr] = (staffArm ? [[0.285, 1.985, 0], [0.37, 1.6, 0.1], [0.3, 1.43, 0.3]] : POSES.hang).map(([x, y, z]) => [x * s, y, z]);
    const part = staffArm ? 0 : s > 0 ? 1 : 2;
    m.rod([[sh[0] * 0.66, 2.005, 0], sh, el, wr], (t) => lerp(0.082, 0.048, t), S, part, 12, 24);
    m.rod([[sh[0] * 1.02, sh[1] - 0.06, sh[2]], [lerp(sh[0], el[0], 0.85), lerp(sh[1], el[1], 0.85), lerp(sh[2], el[2], 0.85)]], (t) => 0.078 - 0.016 * t, A, part, 10, 6); // the upper-arm plate
    m.ball(el[0], el[1], el[2] + 0.01, 0.06, 0.055, 0.06, T, part); // the elbow guard
    const fore = V(wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]);
    m.rod([el, [el[0] + fore.x * 0.85, el[1] + fore.y * 0.85, el[2] + fore.z * 0.85]], (t) => 0.06 - 0.008 * t, A, part, 10, 6); // the vambrace
    const hand = V(...wr).addScaledVector(fore.normalize(), 0.05);
    m.ball(hand.x, hand.y, hand.z, 0.045, 0.06, 0.05, BOOT, part);       // the glove
    held[s] = hand;
  }
  if (o.staff) { // a tall staff with a blade of light
    const h = held[1];
    m.rod([[h.x, 0.04, h.z], [h.x, 3.05, h.z]], () => 0.02, [0x2a2f3a, 0.3, 0.8, 0, 0], 0, 8, 6);
    m.hoop([h.x, 2.9, h.z], [0, 1, 0], 0.045, 0.014, T);
    m.add(new THREE.ConeGeometry(0.05, 0.42, m.seg(12, 6)).scale(1, 1, 0.35).translate(h.x, 3.26, h.z), VIS);
  }
  if (o.cape) m.add(surface(m.seg(40, 10), m.seg(40, 10), (u, v) => { // a long cape from the shoulders
    const a = Math.PI + (u - 0.5) * 2.3, y = 0.22 + v * 1.84, [rx, rz] = frameAt(Math.max(y, 1.0)), out = 1.25 + 0.22 * (1 - v) + 0.04 * Math.sin(a * 13) * (1 - v);
    return [Math.sin(a) * rx * out, y, Math.cos(a) * rz * out - 0.02];
  }, false), (x, y) => (y > 1.98 || y < 0.27 ? T : [o.cape, 0.75, 0.05, 0, 0]));
  return m.done();
}
// the light form of a guard, for far off
function soldierSketch(o) {
  const m = maker(false), A = [o.armor, 0.3, 0.5, 0, 0];
  m.add(surface(8, 12, (u, v) => { const a = (u - 0.5) * TAU, y = 1.02 + v * 1.1, [rx, rz] = frameAt(y); return [Math.sin(a) * rx * 1.1, y, Math.cos(a) * rz * 1.1]; }), A);
  m.add(new THREE.SphereGeometry(1, 7, 5).scale(0.15, 0.18, 0.16).translate(0, 2.39, 0), A);
  m.add(new THREE.SphereGeometry(1, 6, 4).scale(0.12, 0.05, 0.1).translate(0, 2.375, 0.075), [o.visor, 0.1, 0.3, 1.7, 0]);
  for (const s of [-1, 1]) {
    m.add(new THREE.CylinderGeometry(0.09, 0.06, 1.0, 5).translate(s * 0.13, 0.55, 0), [o.suit, 0.6, 0.2, 0, 0]);
    m.add(new THREE.CylinderGeometry(0.06, 0.045, 0.8, 5).rotateZ(s * 0.1).translate(s * 0.36, 1.62, 0), [o.suit, 0.6, 0.2, 0, 0], s > 0 ? 1 : 2);
  }
  if (o.staff) m.add(new THREE.CylinderGeometry(0.02, 0.02, 3.0, 4).translate(0.3, 1.55, 0.3), [0x2a2f3a, 0.3, 0.8, 0, 0]);
  if (o.cape) m.add(surface(3, 4, (u, v) => { const a = Math.PI + (u - 0.5) * 2.3, y = 0.25 + v * 1.8; return [Math.sin(a) * 0.36, y, Math.cos(a) * 0.24 - 0.02]; }, false), [o.cape, 0.8, 0, 0, 0]);
  return m.done();
}

const SKIN = 0xb97c52;
const base = { skin: SKIN, hair: 0x15100d, hairLit: 0x3a2a20, iris: 0x7a4a14, cap: GOLD, horns: 3, tiers: true, beard: 0, arms: ['hang', 'hang'] };
// arms: [left side drawn at -x, right side at +x]
const KINDS = {
  god1: { robe: 0x1c3a86, robe2: 0x2a50a8, shawl: 0xd8c8a4, horns: 3, beard: 0.45 },
  god2: { robe: 0x8c2418, robe2: 0xaa3c1e, shawl: 0x1d3562, horns: 2, beard: 0.4, arms: ['clasp', 'clasp'] },
  god3: { robe: 0xded2b8, robe2: 0xc6b48c, shawl: 0x8c2a20, horns: 4, beard: 0.5, tiers: false, cap: cloth(0xe8e0d0) },
  goddess1: { female: true, robe: 0x7c1e3c, robe2: 0xa03052, shawl: 0xe4d2a8, horns: 2, arms: ['clasp', 'clasp'], iris: 0x1e5a8a },
  goddess2: { female: true, robe: 0x12606a, robe2: 0x1e848c, shawl: 0xd8c492, horns: 2, hair: 0x1c100c },
  goddess3: { female: true, robe: 0xe2dac8, robe2: 0xcabc9c, shawl: 0x26367e, horns: 3, arms: ['clasp', 'clasp'], iris: 0x2a6a4a },
  sage: { sage: true, tiers: false, robe: 0x8a2418, robe2: 0x8a2418, shawl: 0xd8c8a4, cloak: 0x1c3a86, wing: [0x163478, 0x1f7a8a, 0xb8d8d0], horns: 3, beard: 0.38, arms: ['raise', 'hang'] },
  // the guards of the Skyport (soldier: drawn by soldier() instead of as a god)
  guard: { soldier: true, armor: 0xeef1f5, suit: 0x18243e, visor: 0x7fe8ff, staff: true },
  guard2: { soldier: true, armor: 0x5a626e, suit: 0x101418, visor: 0xffb347, staff: true, broad: 1.06 },
  officer: { soldier: true, armor: 0xf4efe2, suit: 0x1a2a52, visor: 0x9ad0ff, cape: 0x8a1c22 },
  eagle: { sage: true, bird: true, tiers: false, robe: 0xd8caa8, robe2: 0xd8caa8, shawl: 0x8c2a20, cloak: 0x5a1c16, wing: [0x4a2c14, 0x9a6a2c, 0xe8d0a0], arms: ['raise', 'hang'] },
};
const CROWD = ['god1', 'god2', 'god3', 'goddess1', 'goddess2', 'goddess3', 'sage', 'eagle'];
const CROWD_SHARE = [0.15, 0.14, 0.13, 0.15, 0.14, 0.13, 0.09, 0.07];

// one material for every figure: it moves the limbs and gives each god a soft radiance
function flesh(holy = false, walk = null) {
  return once('godflesh' + holy + (walk ? 'w' + walk.tex.uuid : ''), () => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTime: city.uTime, uLamps: city.uLamps });
      if (walk) Object.assign(sh.uniforms, { uWalk: { value: walk.tex }, uWalkN: { value: new THREE.Vector2(walk.frames, walk.W) } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 aSurf; attribute vec2 aMove; uniform float uTime;
          ${walk ? 'attribute float aVid; uniform sampler2D uWalk; uniform vec2 uWalkN;' : ''}
          #ifdef USE_INSTANCING
            attribute vec2 aStep; // how far through the step, and how much it is walking
          #endif
          varying vec3 vSurf; varying vec3 vOwn; varying float vTuft;
          vec2 spin(vec2 q, float a){ return vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y); }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vSurf = aSurf; vOwn = position; vTuft = aMove.y;
          {
            vec2 gait = vec2(0.0);
            #ifdef USE_INSTANCING
              gait = aStep;
            #endif
            ${walk ? `
            // the walk cycle made in Blender: blend between the two nearest frames, and from standing to walking as the stride picks up
            int N = int(uWalkN.x), W = int(uWalkN.y);
            float fr = fract(gait.x / 6.2831853) * uWalkN.x, k = fract(fr);
            int f0 = int(floor(fr)) % N, f1 = (f0 + 1) % N, base = int(aVid + 0.5) * N;
            int t0 = base + f0, t1 = base + f1;
            vec3 d0 = texelFetch(uWalk, ivec2(t0 % W, t0 / W), 0).xyz, d1 = texelFetch(uWalk, ivec2(t1 % W, t1 / W), 0).xyz;
            transformed += mix(d0, d1, k) * gait.y;
            transformed.z += sin(uTime * 1.4 + gait.x) * 0.004 * smoothstep(1.5, 1.9, transformed.y) * (1.0 - smoothstep(2.1, 2.3, transformed.y)) * (1.0 - gait.y); // breathing when standing
            ` : `            float part = aMove.x, ph = gait.x, go = gait.y, s = sin(ph);
            if (part > 4.5) { float side = part < 5.5 ? 1.0 : -1.0; vec2 pivot = vec2(side * 0.13, -0.17); transformed.xz = spin(transformed.xz - pivot, side * (0.05 + 0.11 * sin(uTime * 1.1 + ph * 0.2))) + pivot; }
            else if (part > 2.5) { float side = part < 3.5 ? 1.0 : -1.0; transformed.z += s * side * 0.22 * go; transformed.y += max(0.0, cos(ph) * side) * 0.08 * go; }
            else if (part > 0.5) { float side = part < 1.5 ? 1.0 : -1.0; transformed.yz = spin(transformed.yz - vec2(1.99, 0.0), s * side * 0.2 * go + sin(uTime * 0.8 + ph) * 0.016) + vec2(1.99, 0.0); }
            else {
              float low = 1.0 - smoothstep(0.12, 1.3, transformed.y), leg = smoothstep(0.02, 0.17, abs(transformed.x)) * sign(transformed.x);
              transformed.z += max(0.0, s * leg) * 0.13 * low * go;
              transformed.x += s * 0.014 * low * go;
              transformed.z += sin(uTime * 1.4 + ph) * 0.004 * smoothstep(1.5, 1.9, transformed.y) * (1.0 - smoothstep(2.1, 2.3, transformed.y)); // breathing
            }`}
          }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uLamps; varying vec3 vSurf; varying vec3 vOwn; varying float vTuft;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vTuft > 0.01) { // the locks of wool on the robes
            float turn = atan(vOwn.x, vOwn.z) * 46.0 + sin(vOwn.y * 55.0) * 0.5;
            float away = smoothstep(0.6, 2.2, fwidth(vOwn.y * 120.0) + fwidth(vOwn.x * 90.0));
            float lock = abs(fract(turn / 6.2831853 * 3.0) - 0.5) * 2.0;
            float weave = 0.5 + 0.5 * sin(vOwn.y * 190.0 + lock * 3.0);
            diffuseColor.rgb *= 1.0 + vTuft * (1.0 - away) * (lock * 0.5 - 0.27 + (weave - 0.5) * 0.14);
          }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vSurf.x;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vSurf.y;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {
            float rim = pow(clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 3.2);
            totalEmissiveRadiance = diffuseColor.rgb * (vSurf.z * (0.55 + 0.75 * uLamps) + 0.035) + vec3(1.0, 0.74, 0.36) * rim * (0.2 + 0.42 * uLamps);
            ${holy ? `// light from above and before them, as from the shrine itself
            float lit = 0.55 + 0.45 * max(dot(normal, normalize(vec3(0.25, 0.7, 0.65))), 0.0);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.9, 0.72) * lit * (0.08 + 0.62 * uLamps);` : ''}
          }`);
    };
    mat.customProgramCacheKey = () => 'city-god' + holy + (walk ? 'w' : '');
    return mat;
  });
}
// ---------- figures modelled in Blender (tools/blender/make_citizens.py) ----------
// Each file is joined into one shape carrying the same per-point data the drawn figures carry, so the walking and the glow still work.
const MODELLED = {}, FAR = {}; // the full figure for those close by, a thinned copy of it for the rest
function adopt(scene) {
  scene.updateMatrixWorld(true);
  const parts = [], walk = [];
  let total = 0, frames = 0;
  scene.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld), n = g.attributes.position.count, mt = Array.isArray(m.material) ? m.material[0] : m.material;
    const morphs = g.morphAttributes.position || [];
    if (morphs.length) frames = morphs.length;
    walk.push({ morphs, n, at: total });
    g.morphAttributes = {};
    const own = g.attributes.color; // the painted detail: lips and brows, strands of hair, shade in the folds
    for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
    const col = new Float32Array(n * 3), surf = new Float32Array(n * 3), move = new Float32Array(n * 2), vid = new Float32Array(n);
    const glow = mt.emissive && mt.emissive.r + mt.emissive.g + mt.emissive.b > 0.01 ? 0.5 : mt.name.startsWith('Skin') ? 0.16 : mt.name.startsWith('Hair') ? 0.1 : 0.05; // skin and hair keep a soft glow so faces never go black at night
    const tuft = mt.name.startsWith('Wool') ? 0.5 : 0;
    for (let i = 0; i < n; i++) { col.set([mt.color.r * (own ? own.getX(i) : 1), mt.color.g * (own ? own.getY(i) : 1), mt.color.b * (own ? own.getZ(i) : 1)], i * 3); surf.set([mt.roughness, mt.metalness, glow], i * 3); move.set([0, tuft], i * 2); vid[i] = total + i; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 3));
    g.setAttribute('aMove', new THREE.BufferAttribute(move, 2));
    g.setAttribute('aVid', new THREE.BufferAttribute(vid, 1));
    parts.push(g);
    total += n;
  });
  const geo = mergeGeometries(parts);
  if (frames) { // every vertex of every frame of the walk, as offsets from the standing pose, in one texture: texel (vertex * frames + frame)
    const W = 2048, H = Math.ceil((total * frames) / W), data = new Uint16Array(W * H * 4);
    for (const { morphs, n, at } of walk) {
      morphs.forEach((attr, f) => {
        for (let i = 0; i < n; i++) {
          const o = ((at + i) * frames + f) * 4;
          data[o] = THREE.DataUtils.toHalfFloat(attr.getX(i)); data[o + 1] = THREE.DataUtils.toHalfFloat(attr.getY(i)); data[o + 2] = THREE.DataUtils.toHalfFloat(attr.getZ(i));
        }
      });
    }
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
    geo.userData.walk = { tex, frames, W };
  }
  return geo;
}
for (const name of ['god1', 'god2', 'god3', 'goddess1', 'goddess2', 'goddess3', 'sage', 'eagle']) {
  for (const [into, tail] of [[MODELLED, ''], [FAR, '-far']]) loadModel(`models/citizen-${name}${tail}.glb`, (gltf) => { try { into[name] = adopt(gltf.scene); } catch (e) { console.warn('citizen model', name, e); } }, undefined, () => {});
}
// level: 0 fine, 1 light, 2 sketch
const figure = (name, level) => once(`god-${name}-${level}`, () => {
  if (level > 0 && FAR[name]) return FAR[name];
  if (level < 2 && MODELLED[name]) return MODELLED[name];
  const o = { ...base, ...KINDS[name] };
  if (o.soldier) return level === 2 ? soldierSketch(o) : soldier(o, level === 0);
  return level === 2 ? sketch(o) : sculpt(o, level === 0);
});

// ---------- the gods walking in the streets ----------
// paths: [x0, z0, x1, z1, floor height, stand]; each walks to and fro along one, and some stand and watch (stand: 1 to
// stand still facing from the start towards the end). kinds and share: who they are, and how many of each.
export function people(parent, paths, COMMON = CROWD, SHARE = CROWD_SHARE) {
  const r = chance(97), mat = flesh();
  const walkers = paths.map((p) => {
    let k = r(), kind = 0;
    while (kind < COMMON.length - 1 && k > SHARE[kind]) k -= SHARE[kind++];
    const stands = p[5] || r() < 0.14;
    return { p, kind, len: Math.hypot(p[2] - p[0], p[3] - p[1]) || 1, ph: r(), speed: stands ? 0 : 1.0 + r() * 0.55, size: 1.14 + r() * 0.14, x: 0, y: 0, z: 0, yaw: 0, step: 0, go: 0, ox: 0, oz: 0, vx: 0, vz: 0, px: 0, pz: 0, extra: 0 };
  });
  // three sets of copies for every kind: fine for those close by, light further off, a sketch in the distance
  const sets = COMMON.map((name, kind) => {
    const n = walkers.filter((w) => w.kind === kind).length;
    return !n ? null : [0, 1, 2].map((level) => {
      const shape = figure(name, level), own = new THREE.BufferGeometry();
      for (const [key, attr] of Object.entries(shape.attributes)) own.setAttribute(key, attr);
      own.setIndex(shape.index);
      const step = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
      own.setAttribute('aStep', step);
      const walk = shape.userData.walk, mesh = new THREE.InstancedMesh(own, walk ? flesh(false, walk) : mat, n); // figures from Blender carry their own walk
      mesh.frustumCulled = false; mesh.castShadow = level < 2; mesh.receiveShadow = level === 0;
      parent.add(mesh);
      return { mesh, step };
    });
  });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = V(0, 0, 0), size = V(1, 1, 1), used = COMMON.map(() => [0, 0, 0]);
  let last = 0;
  const live = [];
  return (t) => {
    for (const u of used) u.fill(0);
    const dt = clamp(t - last, 0, 0.05); last = t;
    live.length = 0;
    // where each one's own path has them now
    for (const w of walkers) {
      let step, go = 0, yaw;
      const dx = w.p[2] - w.p[0], dz = w.p[3] - w.p[1];
      if (w.speed) {
        // each leg of the walk eases in and out, so they slow, turn round gradually and set off again; the stride follows the ground covered
        const s = w.ph * 2 + (t * w.speed) / w.len, n = Math.floor(s), fr = s - n, K = 0.9;
        const e = fr - (K * Math.sin(TAU * fr)) / TAU, rate = 1 - K * Math.cos(TAU * fr);
        const f = n % 2 === 0 ? e : 1 - e;
        go = clamp(rate * 0.8, 0, 1);
        step = (n + e) * w.len * (TAU / 1.8) + w.ph * 20;
        const tw = Math.min(0.14, 1.6 / w.len), sm = (x) => x * x * (3 - 2 * x);
        const turned = fr > 1 - tw ? 0.5 * sm((fr - 1 + tw) / tw) : fr < tw ? -0.5 * (1 - sm(fr / tw)) : 0;
        yaw = Math.atan2(dx, dz) + n * Math.PI + Math.PI * turned;
        at.set(lerp(w.p[0], w.p[2], f), (w.p[4] || 0) + 0.015 * (1 - Math.cos(2 * step)) * go, lerp(w.p[1], w.p[3], f));
      } else { // those who stand: where they were set along the path, facing along it (or back, for some)
        const s = (w.ph * 2) % 2, f = s < 1 ? s : 2 - s;
        step = w.ph * 20;
        yaw = Math.atan2(dx, dz) + (w.p[5] || s < 1 ? 0 : Math.PI);
        at.set(lerp(w.p[0], w.p[2], f), w.p[4] || 0, lerp(w.p[1], w.p[3], f));
      }
      keepOut(at);
      if (at.distanceTo(city.eye) > 280) continue;
      w.x = at.x; w.y = at.y; w.z = at.z; w.yaw = yaw; w.step = step; w.go = go; w.px = w.pz = 0;
      live.push(w);
    }
    steer(dt);
    for (const w of live) {
      at.set(w.x + w.ox, w.y, w.z + w.oz);
      keepOut(at);
      const away = at.distanceTo(city.eye), aside = w.vz * Math.sin(w.yaw) - w.vx * Math.cos(w.yaw), pace = Math.hypot(w.vx, w.vz);
      w.extra += w.speed ? 0 : pace * dt * (TAU / 1.8); // someone standing takes real steps to move aside
      q.setFromAxisAngle(UP, w.yaw - clamp(aside * 0.3, -0.45, 0.45));
      m.compose(at, q, size.setScalar(w.size));
      const level = away < (SMALL ? 12 : 20) ? 0 : away < (SMALL ? 34 : 55) ? 1 : 2, i = used[w.kind][level]++, copy = sets[w.kind][level];
      copy.mesh.setMatrixAt(i, m);
      copy.step.setXY(i, w.step + w.extra, w.speed ? w.go : clamp(pace, 0, 1));
    }
    sets.forEach((set, kind) => set?.forEach((copy, level) => { copy.mesh.count = used[kind][level]; copy.mesh.instanceMatrix.needsUpdate = true; copy.step.needsUpdate = true; }));
  };

  function keepOut(pos) {
    for (const [kx, kz, kr] of parent.userData.keepOut || []) {
      const ox = pos.x - kx, oz = pos.z - kz, d = Math.hypot(ox, oz);
      if (d < kr) { pos.x = kx + (ox / Math.max(d, 0.01)) * kr; pos.z = kz + (oz / Math.max(d, 0.01)) * kr; }
    }
  }

  // nobody walks through anybody: each keeps a step aside from their own path (ox, oz), moves over to their right for
  // someone ahead, is pushed off by anyone too close, and drifts back to the path once the way is clear
  function steer(dt) {
    const LOOK = 3.6;
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j], dx = b.x + b.ox - a.x - a.ox, dz = b.z + b.oz - a.z - a.oz;
        if (Math.abs(dx) > LOOK || Math.abs(dz) > LOOK || Math.abs(a.y - b.y) > 1) continue;
        let d = Math.hypot(dx, dz);
        if (d > LOOK) continue;
        const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, room = 0.66 * (a.size + b.size);
        d = Math.max(d, 0.01);
        for (const [w, other, sx, sz] of [[a, b, nx, nz], [b, a, -nx, -nz]]) {
          if (!w.speed && other.speed) continue; // those standing are walked round
          if (d < room) { w.px -= sx * (room - d) * 2.6; w.pz -= sz * (room - d) * 2.6; }
          if (d < 1.05) { const give = (1.05 - d) * Math.min(1, dt * 4); w.ox -= sx * give; w.oz -= sz * give; } // shoulder to shoulder: ease apart at once
          const hx = Math.sin(w.yaw), hz = Math.cos(w.yaw);
          if (w.speed && hx * sx + hz * sz > 0.3) { const k = (LOOK - d) / LOOK; w.px -= hz * k * 1.6; w.pz += hx * k * 1.6; }
        }
      }
    }
    const blocked = parent.userData.blocked, follow = Math.min(1, dt * 7);
    for (const w of live) {
      const clear = !w.px && !w.pz;
      let vx = clear ? -w.ox * 0.6 : w.px, vz = clear ? -w.oz * 0.6 : w.pz;
      const fast = Math.hypot(vx, vz);
      if (fast > 1.8) { vx *= 1.8 / fast; vz *= 1.8 / fast; }
      w.vx += (vx - w.vx) * follow; w.vz += (vz - w.vz) * follow;
      let ox = w.ox + w.vx * dt, oz = w.oz + w.vz * dt;
      const far = Math.hypot(ox, oz);
      if (far > 2.2) { ox *= 2.2 / far; oz *= 2.2 / far; }
      if (blocked && blocked(w.x + ox, w.z + oz) && !blocked(w.x + w.ox, w.z + w.oz)) { w.vx = w.vz = 0; continue; } // not into a wall
      w.ox = ox; w.oz = oz;
    }
  }
}

// ---------- the great gods ----------
const GREAT = {
  anu: { robe: 0xece4d4, robe2: 0xd8c8a0, shawl: 0x1c2f78, horns: 7, beard: 0.56, hair: 0xb8b8c4, hairLit: 0xe8e8f0, rodRing: true, arms: ['raise', 'hang'], cap: cloth(0xf0eadc), glow: 0xfff0c8 },
  enlil: { robe: 0x1f5a9a, robe2: 0x2a76b8, shawl: 0xe0d4b4, horns: 6, beard: 0.54, rodRing: true, arms: ['raise', 'hang'], glow: 0x9ad0ff },
  enki: { robe: 0x0e6a6a, robe2: 0x148a82, shawl: 0xd8c492, horns: 5, beard: 0.58, arms: ['clasp', 'clasp'], water: true, vase: true, glow: 0x6af0e0 },
  ninhursag: { female: true, robe: 0x2f6a24, robe2: 0x4a8a30, shawl: 0xe4c878, horns: 4, sprigs: true, arms: ['clasp', 'clasp'], iris: 0x2a6a2a, glow: 0xb8ff9a },
  inanna: { female: true, robe: 0xa01c2c, robe2: 0xc8402c, shawl: 0xf0c860, horns: 4, weapons: true, starCrown: true, dates: true, sage: false, winged: true, wing: [0x5a1a5a, 0xb83a6a, 0xffc8a0], arms: ['hang', 'raise'], iris: 0x6a2a8a, glow: 0xff8ac8 },
  utu: { robe: 0xb8601a, robe2: 0xd8882a, shawl: 0x8c2418, horns: 4, beard: 0.52, saw: true, rays: true, arms: ['raise', 'hang'], iris: 0xc87a10, glow: 0xffc45a },
  nanna: { robe: 0xc8d4ec, robe2: 0x8a9ccc, shawl: 0x26367e, horns: 4, beard: 0.6, hair: 0x14286a, hairLit: 0x3a62c8, moonCrown: true, rodRing: true, arms: ['raise', 'hang'], iris: 0x4a8ae0, cap: SILVER, glow: 0xa8c4ff },
};
const label = (name) => canvasTexture(512, (x, n) => {
  x.clearRect(0, 0, n, n);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(14,10,24,0.78)'; x.strokeStyle = 'rgba(255,220,160,0.8)'; x.lineWidth = 3;
  x.beginPath(); x.roundRect(86, 168, n - 172, 176, 44); x.fill(); x.stroke();
  x.fillStyle = '#ffe6b4'; x.font = '700 82px serif'; x.fillText(name, n / 2, n / 2 - 30, n - 200);
  x.fillStyle = '#fff'; x.font = '600 36px sans-serif'; x.fillText('tap to meet', n / 2, n / 2 + 48);
});

// a great god enthroned in a city: at is the site being built, face the way they look; sages: who stands at each side
export function greatGod(at, id, name, x, z, face, floor = 0, size = 1.85, sages = [-1, 1]) {
  const o = { ...base, ...GREAT[id], seated: true }, whole = new THREE.Group(), ticks = [];
  whole.position.set(x, floor, z); whole.rotation.y = face; whole.scale.setScalar(size);
  const throne = buildThrone(id, o.glow, sweep);
  whole.add(throne.group); ticks.push(...throne.ticks);
  const seat = new THREE.Group(); seat.position.y = DAIS; whole.add(seat);     // the god, feet on the footstool
  const g = new THREE.Group(); g.position.y = -SIT; seat.add(g);                // what goes with the upper body
  const geo = once('great-' + id, () => {
    const body = sculpt(o, true);
    if (!o.winged) return body;
    const m = maker(true); wings(m, o);
    return mergeGeometries([body, m.done()]);
  });
  const body = new THREE.Mesh(geo, flesh(true));
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  seat.add(body);
  halo(g, 0, 2.3, -0.5, 2.6, o.glow, 0.2);
  for (const s of sages) { // winged sages stand in service at the sides
    const guard = new THREE.Mesh(figure(s < 0 ? 'eagle' : 'sage', 0), flesh(true)); // always the fine form: their wings are seen close
    guard.position.set(s * 2.05, 0, 0.1); guard.rotation.y = -s * 0.42; guard.scale.setScalar(0.74);
    guard.castShadow = guard.receiveShadow = true; guard.frustumCulled = false;
    whole.add(guard);
  }
  const shine = (color, strength) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  if (o.water) { // two streams pour from the shoulders, with fish swimming in them
    const flow = new THREE.ShaderMaterial({
      uniforms: { uTime: city.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP; varying float vT; attribute float aT; void main(){ vP = position; vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uTime; varying vec3 vP; varying float vT; void main(){ float w = sin(vT * 60.0 - uTime * 6.0 + vP.x * 30.0) * 0.5 + 0.5; float w2 = sin(vT * 23.0 - uTime * 3.4 + vP.z * 40.0) * 0.5 + 0.5; vec3 c = mix(vec3(0.02, 0.35, 0.6), vec3(0.6, 1.0, 1.0), w * w2); gl_FragColor = vec4(c * 1.15, (0.42 + 0.4 * w * w2) * smoothstep(1.0, 0.86, vT)); }',
    });
    for (const s of [-1, 1]) {
      const path = [[s * 0.22, 2.02, -0.02], [s * 0.52, 2.19, 0.08], [s * 0.7, 1.75, 0.24], [s * 0.58, 1.2, 0.44], [s * 0.7, 0.76, 0.62], [s * 0.55, SIT + 0.02, 0.8]]; // down into the water round the throne
      const tube = sweep(path, (t) => 0.03 + 0.055 * t, 14, 70), along = new Float32Array(tube.attributes.position.count);
      for (let i = 0; i < along.length; i++) along[i] = Math.floor(i / 15) / 70;
      tube.setAttribute('aT', new THREE.BufferAttribute(along, 1));
      const stream = new THREE.Mesh(tube, flow);
      stream.renderOrder = 7; // seen through the clouds
      g.add(stream);
      const curve = new THREE.CatmullRomCurve3(path.map((p) => V(...p)));
      const fishGeo = once('fish', () => mergeGeometries([new THREE.SphereGeometry(1, 10, 8).scale(0.022, 0.032, 0.085), new THREE.ConeGeometry(0.04, 0.06, 4).scale(0.25, 1, 1).rotateX(Math.PI / 2).translate(0, 0, -0.1)]));
      for (let i = 0; i < 4; i++) {
        const fish = new THREE.Mesh(fishGeo, new THREE.MeshStandardMaterial({ color: 0xd8e8e0, metalness: 0.8, roughness: 0.25, emissive: 0x1a5a5a }));
        g.add(fish);
        ticks.push((t) => { const k = 1 - ((t * 0.11 + i / 4) % 1); curve.getPointAt(k * 0.92 + 0.03, fish.position); fish.position.z += 0.06 + 0.03 * k; fish.lookAt(fish.getWorldPosition(V(0, 0, 0)).add(curve.getTangentAt(k * 0.92 + 0.03).negate().applyQuaternion(whole.quaternion))); });
      }
    }
  }
  if (o.rays) { // rays of light rising from the shoulders
    const mat = shine(0xff9a24, 1.45);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
      const a = 0.25 + k * 0.3, pts = Array.from({ length: 9 }, (_, i) => { const d = i * (0.13 - k * 0.006), wig = Math.sin(i * 2.2) * 0.02; return [s * (0.24 + Math.sin(a) * d + Math.cos(a) * wig), 2.02 + Math.cos(a) * d - Math.sin(a) * wig, -0.2]; });
      const ray = new THREE.Mesh(sweep(pts, (t) => 0.026 * (1 - t) + 0.002, 8, 40), mat);
      g.add(ray);
      ticks.push((t) => ray.scale.setScalar(1 + 0.035 * Math.sin(t * 3 + k * 1.7 + s)));
    }
    const disc = new THREE.Group();
    disc.position.set(0, 2.62, -0.34);
    disc.add(new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.018, 8, 64), mat), new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.008, 8, 64), mat));
    g.add(disc);
    ticks.push((t) => { disc.rotation.z = t * 0.25; });
  }
  if (id === 'nanna') {
    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 10, 72, Math.PI * 1.25), shine(0x9ac0ff, 1.7));
    moon.position.set(0, 2.45, -0.4); moon.rotation.z = -Math.PI * 1.125; g.add(moon);
  }
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(name), transparent: true, depthWrite: false, fog: false }));
  tag.scale.set(0.9, 0.9, 1); tag.position.set(0, o.rays || o.weapons || o.moonCrown ? 3.12 : 2.95, -0.25);
  tag.renderOrder = 8; // the name is never lost in the clouds
  seat.add(tag);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.6, 12).rotateY(0.13).translate(0, 1.8, 0.2), new THREE.MeshBasicMaterial({ visible: false }));
  hit.userData.god = id;
  whole.add(hit);
  at.group.add(whole);
  const wide = (sages.length ? 2.2 : 1.75) * size;
  // the people in the street walk round the throne and leave the sight of it open
  (at.group.userData.keepOut ||= []).push([x, z, wide], [x + Math.sin(face) * 2.9 * size, z + Math.cos(face) * 2.9 * size, 1.5 * size]);
  at.walls.round(x, z, 1.45 * size);
  at.picks.push(hit);
  at.ticks.push((t) => { whole.updateMatrixWorld(); ticks.forEach((f) => f(t)); });
}
