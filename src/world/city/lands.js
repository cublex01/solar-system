// The other countries of Nibiru, each with its own city: Eridu on the sea, Uruk in its gardens, Nippur in the
// mountains, Sippar in the sun desert and Ur under the northern lights. The names are those of real ancient cities of
// Mesopotamia and each place takes its idea from the god who was honoured there; the cities themselves are imaginary.
import * as THREE from 'three';
import { TAU, V, lerp, soft, clamp, chance, noise, rough, canvasTexture, site, shapes, tower, facade, matte, lamp, once, city, BOX, BALL, groundMaterial, terrain, water, trees, palms, traffic, maglev, dome, halo, haloMap } from './kit.js';
import { people, greatGod } from './gods.js';

const pickFrom = (r) => (list) => list[Math.floor(r() * list.length)];
const ring = (parent, rad, tube, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, Math.max(48, Math.round(rad * 2))).rotateX(Math.PI / 2), mat); m.position.set(x, y, z); parent.add(m); return m; };
const people_ = (at, list) => { at.group.userData.blocked = at.walls.hit; at.ticks.push(people(at.group, list)); };
// a few more along the way ahead of where visitors arrive (z), keeping to its sides
const walkersNear = (r, z, n) => Array.from({ length: n }, (_, i) => { const x = (i % 2 ? 1 : -1) * (2.4 + r() * 4.6), from = z - 12 - r() * 46; return [x, from, x + (r() - 0.5) * 2, from - 8 - r() * 16, 0.08]; });
// walkers going round a circle in short straight pieces
const strollers = (r, cx, cz, rad, n, floor = 0.08) => Array.from({ length: n }, () => { const a = r() * TAU, b = a + (8 + r() * 14) / rad; return [cx + Math.sin(a) * rad, cz + Math.cos(a) * rad, cx + Math.sin(b) * rad, cz + Math.cos(b) * rad, floor]; });

// wind towers whose blades turn
function turbines(at, spots) {
  const white = matte(0xeef2f8, 0.35, 0.4);
  const blade = once('blade', () => new THREE.ConeGeometry(0.5, 1, 6).scale(1, 1, 0.18).translate(0, 0.5, 0));
  const wheels = spots.map(([x, y, z, h, turn = 0], i) => {
    at.put.add(shapes().needle, white, x, y, z, h * 0.07, h, h * 0.07);
    const w = new THREE.Group();
    w.position.set(x, y + h, z); w.rotation.y = turn;
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(blade, white); m.scale.set(h * 0.07, h * 0.46, h * 0.07); m.rotation.z = (k / 3) * TAU; w.add(m); }
    w.add(new THREE.Mesh(new THREE.SphereGeometry(h * 0.028, 10, 8), white));
    at.group.add(w);
    return { w, ph: i };
  });
  at.ticks.push((t) => wheels.forEach(({ w, ph }) => { w.rotation.z = t * 0.7 + ph; }));
}

// a rough mass of rock in layers: wide at the foot, `top` wide at the head (1 = the foot)
const rockShape = (seed, top = 0.64) => once(`rock${seed}-${top}`, () => {
  const g = new THREE.CylinderGeometry(0.78 * top, 0.78, 1, 30, 22).translate(0, 0.5, 0);
  const p = g.attributes.position, tone = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const crag = rough(Math.sin(a) * 2.6 + seed * 7 + y * 2, Math.cos(a) * 2.6 + y * 6.5);
    const ledge = noise(y * 13 + seed * 3, seed * 5);
    const k = y > 0.985 ? 1 : 0.56 + 0.62 * crag + 0.2 * ledge;
    p.setXYZ(i, x * k, y + (y > 0.985 || y < 0.015 ? 0 : (crag - 0.5) * 0.035), z * k);
    const v = 0.62 + 0.55 * noise(y * 21 + seed, crag * 2) + 0.2 * crag;
    tone.set([v * (1 + 0.1 * ledge), v, v * (1.06 - 0.12 * ledge)], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  g.computeVertexNormals();
  return g;
});
const rock = (color) => once('stone' + color, () => new THREE.MeshStandardMaterial({ color, roughness: 0.96, vertexColors: true, flatShading: true, side: THREE.DoubleSide }));

// ====================== Eridu: the city on the sea ======================
const SEA = -2.6, HEX = 62, APOTHEM = HEX * Math.cos(Math.PI / 6), STEP = APOTHEM * 2 + 17;
const NORMALS = [Math.PI / 6, Math.PI / 2, (Math.PI * 5) / 6].map((a) => [Math.sin(a), Math.cos(a)]);
const hexDist = (x, z) => Math.max(...NORMALS.map(([nx, nz]) => Math.abs(x * nx + z * nz)));

function buildEridu({ sky }) {
  const at = site(), { group, walls, put, ticks } = at;
  const r = chance(402), pick = pickFrom(r);
  const white = matte(0xe8edf2, 0.4, 0.3), hull = matte(0xdfe6ee, 0.5, 0.2), aqua = lamp(0x63f0dc, 0.7, 2.3), warm = lamp(0xffe0b0, 0.5, 2.2);
  water(group, new THREE.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2).translate(0, SEA, 0), sky, { deep: [0.003, 0.055, 0.09], glow: [0.04, 0.42, 0.38] });

  const deck = groundMaterial('eridu', `
    void paint(vec3 at, inout vec3 col, inout float rough, inout vec3 glow){
      vec2 p = at.xz; float step_ = ${STEP.toFixed(4)};
      // which island this is, and where on it
      float fq = p.y / (step_ * 0.8660254), fr = p.x / step_ - fq * 0.5;
      vec3 cube = vec3(fq, fr, -fq - fr), near_ = floor(cube + 0.5), off = abs(near_ - cube);
      if (off.x > off.y && off.x > off.z) near_.x = -near_.y - near_.z; else if (off.y > off.z) near_.y = -near_.x - near_.z;
      vec2 mid = vec2(near_.x * 0.5 + near_.y, near_.x * 0.8660254) * step_;
      vec2 q = p - mid;
      float hex = max(max(abs(dot(q, vec2(0.5, 0.8660254))), abs(q.x)), abs(dot(q, vec2(0.5, -0.8660254))));
      float grain = gGrain(p), a = atan(q.x, q.y), rad = length(q), kind = cH(near_.xy + 3.0);
      vec2 plank = gSlab(p, vec2(5.0, 0.55));
      vec3 c = vec3(0.34, 0.21, 0.12) * (0.75 + 0.5 * plank.y) * (1.0 - 0.45 * plank.x); rough = 0.62;
      vec2 s = gSlab(p, vec2(2.0, 2.0));
      float stone = gBand(rad - 30.0, 5.5);
      c = mix(c, vec3(0.52, 0.52, 0.5) * (0.88 + 0.24 * s.y) * (1.0 - 0.35 * s.x), stone);
      float landing = step(abs(near_.x - 2.0), 0.5) * step(abs(near_.y), 0.5);
      float green = (1.0 - smoothstep(22.0, 24.0, rad)) * step(0.3, kind) * (1.0 - landing);
      vec2 big = gSlab(p, vec2(3.4, 3.4));
      c = mix(c, vec3(0.34, 0.36, 0.38) * (0.84 + 0.3 * big.y) * (1.0 - 0.4 * big.x), landing * (1.0 - smoothstep(24.2, 24.5, rad)));
      c = mix(c, mix(vec3(0.02, 0.09, 0.03), vec3(0.11, 0.24, 0.07), grain), green); rough = mix(rough, 0.95, green);
      float rim = smoothstep(${(APOTHEM - 3.2).toFixed(2)}, ${(APOTHEM - 2.9).toFixed(2)}, hex);
      c = mix(c, vec3(0.62, 0.66, 0.7), rim); rough = mix(rough, 0.35, rim);
      float light = max(gBand(hex - ${(APOTHEM - 1.4).toFixed(2)}, 0.2), gBand(rad - 36.0, 0.14));
      light = max(light, landing * max(gBand(rad - 12.0, 0.2), gBand(rad - 24.4, 0.25)));
      glow += vec3(0.3, 0.95, 0.85) * light * (0.2 + 1.6 * uLamps);
      col = c;
    }`);

  const cells = [];
  for (let q = -3; q <= 3; q++) {
    for (let s = -3; s <= 3; s++) {
      const far = Math.max(Math.abs(q), Math.abs(s), Math.abs(q + s));
      if (far > 3 || (far === 3 && r() < 0.25)) continue;
      cells.push({ q, s, far, x: (q * 0.5 + s) * STEP, z: q * 0.8660254 * STEP });
    }
  }
  const slab = new THREE.CylinderGeometry(HEX, HEX * 0.93, 3.6, 6).translate(0, -1.8, 0);
  const walks = [], links = [];
  const KINDS = ['homes', 'farm', 'tower', 'homes', 'park', 'tower', 'homes'];
  cells.forEach((c, n) => {
    const m = new THREE.Mesh(slab, [hull, deck, hull]);
    m.position.set(c.x, 0, c.z); m.receiveShadow = true; group.add(m);
    ring(group, HEX * 0.96, 0.25, aqua, c.x, SEA + 0.35, c.z);
    // bridges to the neighbours on three sides
    for (const [dq, ds] of [[1, 0], [0, 1], [1, -1]]) {
      const other = cells.find((o) => o.q === c.q + dq && o.s === c.s + ds);
      if (!other) continue;
      const x = (c.x + other.x) / 2, z = (c.z + other.z) / 2, a = Math.atan2(other.x - c.x, other.z - c.z);
      links.push([x, z, a]);
      put.add(BOX, hull, x, -0.7, z, 10, 0.72, 22, a);
      for (const side of [-1, 1]) { put.add(BOX, aqua, x + Math.cos(a) * side * 4.8, 0, z - Math.sin(a) * side * 4.8, 0.2, 0.9, 19, a); }
    }
    const arrival = c.q === 2 && c.s === 0, kind = c.far === 0 ? 'pearl' : arrival ? 'plaza' : KINDS[(n * 3 + c.far) % KINDS.length];
    const greens = [], bushes = [];
    const spot = (rad, a) => [c.x + Math.sin(a) * rad, c.z + Math.cos(a) * rad];
    if (kind === 'pearl') {
      at.build('vase', 'glass', c.x, c.z, 30, 128, 30);
      const orb = new THREE.Mesh(once('orb', () => tower({ n: 2, rows: 40, segs: 72, shape: (t) => Math.max(0.03, 2 * Math.sqrt(Math.max(0, t * (1 - t)))) })), facade('ice'));
      orb.position.set(c.x, 118, c.z); orb.scale.setScalar(66); orb.castShadow = true; group.add(orb);
      [[44, 151, aqua], [52, 140, warm], [20, 190, aqua]].forEach(([rad, y, mat]) => ring(group, rad, 0.7, mat, c.x, y, c.z));
      put.add(shapes().needle, white, c.x, 183, c.z, 5, 52, 5);
      halo(group, c.x, 238, c.z, 34, 0x9ffff0, 0.9);
      for (let i = 0; i < 6; i++) { const [x, z] = spot(42, (i / 6) * TAU); at.build('oval', 'ivory', x, z, 12, 9 + (i % 2) * 6, 12, { turn: (i / 6) * TAU }); }
    } else if (kind === 'homes') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU, [x, z] = spot(38, a), w = 14 + r() * 7, h = 12 + r() * 34;
        at.build(pick(['oval', 'round', 'block']), pick(['garden', 'ivory', 'garden']), x, z, w, h, w, { turn: a });
        for (let k = 0; k < 6; k++) bushes.push([x + Math.sin(k) * w * 0.34, h, z + Math.cos(k) * w * 0.34, 1 + r() * 0.5]);
      }
      for (let i = 0; i < 12; i++) { const [x, z] = spot(8 + r() * 12, r() * TAU); greens.push([x, 0, z, 0.6 + r() * 0.5]); }
    } else if (kind === 'tower') {
      const h = 62 + r() * 96, w = 24 + r() * 8;
      at.build(pick(['twist', 'taper', 'bullet', 'vase']), pick(['glass', 'glass', 'ice']), c.x, c.z, w, h, w, { turn: r() * 3 });
      ring(group, w * 0.8, 0.35, aqua, c.x, 8, c.z);
      for (let i = 0; i < 6; i++) { const [x, z] = spot(43, (i / 6) * TAU); at.build('round', 'ivory', x, z, 11, 6 + r() * 6, 11); }
    } else if (kind === 'farm') {
      dome(group, c.x, 0, c.z, 27, 0xcff0e0, 0.75);
      for (let i = -4; i <= 4; i++) for (let k = -9; k <= 9; k++) { const x = c.x + i * 5, z = c.z + k * 2.4; if (Math.hypot(x - c.x, z - c.z) < 24 && i !== 0) bushes.push([x, 0, z, 0.75]); }
      for (const i of [0, 2, 3, 5]) { const [x, z] = spot(43, (i / 6) * TAU); at.build('block', 'garden', x, z, 12, 10, 12, { turn: (i / 6) * TAU }); }
    } else {
      const open = kind === 'plaza';
      for (let i = 0; i < (open ? 12 : 34); i++) { const [x, z] = spot(open ? 40 + r() * 8 : 6 + r() * 42, open ? Math.floor(i / 2) * (TAU / 6) + (i % 2 ? 0.14 : -0.14) : r() * TAU); greens.push([x, 0, z, 0.7 + r() * 0.6]); }
      for (let i = 0; i < 12; i++) { const [x, z] = spot(25, (i / 12) * TAU); put.add(shapes().taper, white, x, 0, z, 0.55, 4, 0.55); put.add(BALL, warm, x, 4.2, z, 0.75, 0.75, 0.75); walls.round(x, z, 0.5); }
    }
    palms(group, greens.filter((_, i) => i % 2));
    trees(group, greens.filter((_, i) => !(i % 2)));
    trees(group, bushes, 'bush');
    for (const [x, , z] of greens) walls.round(x, z, 0.55);
    if (c.far < 3 && kind !== 'farm') walks.push(...strollers(r, c.x, c.z, 30, 4));
  });
  const land = [STEP + 11, 0.8660254 * 2 * STEP + 19]; // where visitors arrive
  greatGod(at, 'enki', 'Enki', STEP - 0.5, 0.8660254 * 2 * STEP + 9, Math.atan2(land[0] - (STEP - 0.5), land[1] - (0.8660254 * 2 * STEP + 9)));
  people_(at, [...walks, ...strollers(r, STEP, 0.8660254 * 2 * STEP, 19, 7), ...strollers(r, STEP, 0.8660254 * 2 * STEP, 44, 6)]);

  // boats, cabs and the sea train
  const out = STEP * 3 + 110;
  ticks.push(traffic(group, [
    { ring: [0, 0, out], y: SEA + 0.7, n: 16, speed: 17, size: 1.9 }, { ring: [0, 0, out + 150], y: SEA + 0.7, n: 12, speed: -23, size: 2.4 },
    { ring: [0, 0, STEP * 1.5], y: 66, n: 14, speed: 26 }, { ring: [0, 0, STEP * 2.7], y: 112, n: 24, speed: -36 },
  ], 0x7affe0));
  ticks.push(maglev(group, put, { r: out - 52, y: 15, trains: 2, color: 0x63f0dc }));
  turbines(at, Array.from({ length: 22 }, (_, i) => { const a = 1.7 + (i / 22) * 3.6, d = 720 + (i % 3) * 110; return [Math.sin(a) * d, SEA, Math.cos(a) * d, 74 + (i % 4) * 8, a]; }));
  // green islands on the horizon
  for (let i = 0; i < 16; i++) {
    const a = r() * TAU, d = 1500 + r() * 900, h = 90 + r() * 230, w = 240 + r() * 380;
    const m = new THREE.Mesh(rockShape(i % 4, 0.08), rock(i % 3 ? 0x35604a : 0x56665e));
    m.position.set(Math.sin(a) * d, SEA - 4, Math.cos(a) * d); m.scale.set(w, h, w); m.rotation.y = r() * TAU; group.add(m);
  }

  const onLink = (x, z) => links.some(([bx, bz, a]) => { const dx = x - bx, dz = z - bz; return Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < 11.5 && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 4.4; });
  const onDeck = (x, z) => cells.some((c) => Math.abs(x - c.x) < HEX && Math.abs(z - c.z) < HEX && hexDist(x - c.x, z - c.z) < APOTHEM - 0.6) || onLink(x, z);
  return at.done({
    limit: 900, fog: [500, 3300],
    arrive: { x: STEP + 11, z: 0.8660254 * 2 * STEP + 19, yaw: Math.PI / 6, pitch: 0.22 },
    sky: { day: { zenith: [0.03, 0.13, 0.4], horizon: [0.52, 0.74, 0.86], under: [0.02, 0.08, 0.1], sunCol: [1.0, 0.9, 0.74], sky: 0xbfe0ff, ground: 0x2a6a70, fog: [0.36, 0.56, 0.7] } },
    floor: (x, z) => (onDeck(x, z) ? 0 : SEA),
    blocked: (x, z) => !onDeck(x, z) || walls.hit(x, z),
  });
}

// ====================== Uruk: the garden city ======================
const LAKE = { x: -190, z: -90, r: 96 };
function buildUruk({ sky }) {
  const at = site(), { group, walls, put, ticks } = at;
  const r = chance(517), pick = pickFrom(r);
  const inLake = (x, z, extra = 0) => Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.25) < LAKE.r + extra;
  const height = (x, z) => {
    const d = Math.hypot(x, z);
    let h = soft(d, 430, 800) * (rough(x * 0.006 + 3, z * 0.006) - 0.35) * 62 + soft(d, 950, 1800) * Math.pow(rough(x * 0.0021, z * 0.0021 + 5), 1.5) * 330;
    return lerp(h, -5, 1 - soft(Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.25), LAKE.r - 16, LAKE.r + 8));
  };
  const paving = groundMaterial('uruk', `
    void paint(vec3 at, inout vec3 col, inout float rough, inout vec3 glow){
      vec2 p = at.xz; float r = length(p), a = atan(p.x, p.y), grain = gGrain(p);
      float wide = gN(p * 0.035);
      vec3 c = mix(vec3(0.012, 0.06, 0.015), vec3(0.12, 0.25, 0.06), grain * 0.7 + wide * 0.5);
      c = mix(c, col * (0.5 + 0.6 * grain), smoothstep(420.0, 560.0, r)); rough = 0.96;
      // winding walks, round and outward
      float rings = min(min(abs(r - 62.0 - sin(a * 5.0) * 5.0), abs(r - 148.0 - sin(a * 7.0 + 1.0) * 9.0)), abs(r - 268.0 - sin(a * 9.0) * 12.0));
      float spokes = r > 62.0 && r < 330.0 ? abs(r * sin(a * 3.0 + sin(r * 0.025) * 0.22) / 3.0) : 1e4;
      float path = max(gBand(rings, 4.2), gBand(spokes, 3.4));
      float court = 1.0 - smoothstep(46.0, 46.6, r);
      path = max(path, court);
      vec2 s = gSlab(p, vec2(1.6, 1.6));
      vec3 stone = vec3(0.55, 0.47, 0.4) * (0.85 + 0.3 * s.y) * (1.0 - 0.35 * s.x);
      float edge = max(gBand(rings - 4.4, 0.18), gBand(spokes - 3.6, 0.16)) * (1.0 - court);
      c = mix(c, stone, path); rough = mix(rough, 0.6, path);
      glow = mix(vec3(1.0, 0.4, 0.75), vec3(0.35, 1.0, 0.75), step(150.0, r)) * (edge + gBand(r - 40.0, 0.25)) * (0.08 + 1.4 * uLamps) * (1.0 - smoothstep(330.0, 345.0, r));
      col = c;
    }`, true);
  terrain(group, paving, height, (x, z, y, c) => { c.set(0x2e5a30).lerp(new THREE.Color(0x4a6a4a), soft(rough(x * 0.01, z * 0.01), 0.35, 0.7)).lerp(new THREE.Color(0x5a6a72), soft(y, 90, 230)); });
  water(group, new THREE.CircleGeometry(LAKE.r + 16, 64).rotateX(-Math.PI / 2).scale(1, 1, 0.8).translate(LAKE.x, -1.1, LAKE.z), sky, { deep: [0.004, 0.06, 0.055], glow: [0.2, 0.15, 0.35] });

  // the great canopy trees: towers of gardens that open into a crown
  const bark = matte(0xcfc4d8, 0.5, 0.45), pink = lamp(0xff6fc0, 0.55, 2.2), mint = lamp(0x62f2c0, 0.55, 2.2);
  const crownGeo = (() => {
    const bits = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU, reach = i % 2 ? 0.5 : 0.38, lift = i % 2 ? 1 : 0.94;
      const curve = new THREE.QuadraticBezierCurve3(V(Math.sin(a) * 0.05, 0.6, Math.cos(a) * 0.05), V(Math.sin(a + 0.25) * 0.1, 0.94, Math.cos(a + 0.25) * 0.1), V(Math.sin(a) * reach, lift, Math.cos(a) * reach));
      bits.push(new THREE.TubeGeometry(curve, 14, 0.011, 6));
      bits.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(curve.getPoint(0.55), V(Math.sin(a + 0.2) * reach * 0.8, lift * 0.97, Math.cos(a + 0.2) * reach * 0.8), V(Math.sin(a + 0.17) * reach, lift * 0.99, Math.cos(a + 0.17) * reach)), 8, 0.006, 5));
    }
    return bits;
  })();
  const merged = (() => { const pos = [], nor = []; for (const g of crownGeo) { const n = g.toNonIndexed(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); } return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); })();
  const climbers = [];
  const supertree = (x, z, h, glowMat) => {
    const spread = h * 0.62;
    put.add(once('stem', () => tower({ n: 2, rows: 18, segs: 32, shape: (t) => 0.5 + 0.5 * (1 - t) ** 4 + 0.2 * t ** 5 })), bark, x, 0, z, h * 0.15, h * 0.72, h * 0.15);
    put.add(merged, bark, x, 0, z, spread * 1.6, h, spread * 1.6, r() * TAU);
    ring(group, spread * 0.8, h * 0.006, glowMat, x, h, z); ring(group, spread * 0.6, h * 0.004, glowMat, x, h * 0.965, z);
    ring(group, h * 0.05, h * 0.005, glowMat, x, h * 0.72, z);
    halo(group, x, h * 0.86, z, h * 0.34, glowMat === pink ? 0xff7ac8 : 0x6affc8, 0.45);
    for (let i = 0; i < h * 0.9; i++) { const k = (i / (h * 0.9)) * 0.55, a = i * 2.4, rad = h * 0.075 * (0.5 + 0.5 * (1 - k / 0.72) ** 4 + 0.2 * (k / 0.72) ** 5) + 0.2; climbers.push([x + Math.sin(a) * rad, h * k, z + Math.cos(a) * rad, 0.9 + r() * 0.8]); }
    walls.round(x, z, h * 0.078);
  };
  supertree(0, 0, 132, pink);
  [[118, -70, 78], [-96, -128, 66], [168, 52, 56], [-150, 74, 62], [96, 112, 44], [-90, 150, 40], [40, -190, 90], [-210, -210, 58], [238, -150, 70], [-262, 34, 50], [210, 188, 42], [-20, -300, 74], [300, 20, 48]].forEach(([x, z, h], i) => supertree(x, z, h, i % 2 ? mint : pink));
  // a walkway high round the great tree, and Inanna's eight-pointed star above it
  ring(group, 52, 1.1, matte(0xe8e0ee, 0.4, 0.4), 0, 31, 0); ring(group, 53.4, 0.18, mint, 0, 32.4, 0);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; put.add(shapes().needle, bark, Math.sin(a) * 52, 0, Math.cos(a) * 52, 1.6, 31.5, 1.6); walls.round(Math.sin(a) * 52, Math.cos(a) * 52, 0.8); }
  const starMap = canvasTexture(256, (c, n) => {
    c.translate(n / 2, n / 2); c.strokeStyle = '#ffd9f0'; c.shadowColor = '#ff6fc0'; c.shadowBlur = 14; c.lineWidth = 4;
    c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? 42 : 110; c[i ? 'lineTo' : 'moveTo'](Math.sin(a) * d, -Math.cos(a) * d); } c.stroke();
    c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.stroke();
  });
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starMap, color: new THREE.Color(1.8, 1.4, 1.7), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  star.scale.setScalar(46); star.position.y = 172; group.add(star);

  const clear = (x, z, room) => !inLake(x, z, room) && !walls.hit(x, z);
  const nearPath = (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(x, z); return d < 50 || [62 + Math.sin(a * 5) * 5, 148 + Math.sin(a * 7 + 1) * 9, 268 + Math.sin(a * 9) * 12].some((q) => Math.abs(d - q) < 7) || (d > 62 && d < 330 && Math.abs((d * Math.sin(a * 3 + Math.sin(d * 0.025) * 0.22)) / 3) < 6); };
  // terraced houses, each step a garden
  const roofs = [];
  for (let i = 0, made = 0; i < 900 && made < 46; i++) {
    const a = r() * TAU, d = 90 + r() * 330, x = Math.sin(a) * d, z = Math.cos(a) * d;
    const size = 20 + r() * 16;
    if ((z > 90 && Math.abs(x) < 52) || !clear(x, z, 26) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => { const b = (k / 8) * TAU, px = x + Math.sin(b) * size * 0.7, pz = z + Math.cos(b) * size * 0.7; return walls.hit(px, pz) || nearPath(px, pz); }) || nearPath(x, z)) continue;
    made++;
    let base = 0, w = size;
    const levels = 2 + Math.floor(r() * 4), shape = pick(['block', 'oval', 'round']);
    for (let k = 0; k < levels; k++) {
      const h = 7.2;
      at.build(shape, k % 2 ? 'ivory' : 'garden', x, z, w, h, w * 0.86, { y: base, turn: a, solid: k === 0 });
      base += h;
      for (let q = 0; q < 12; q++) { const b = (q / 12) * TAU; roofs.push([x + Math.sin(b) * w * 0.4, base, z + Math.cos(b) * w * 0.36, 0.8 + r() * 0.8]); }
      w *= 0.8;
    }
  }
  // tall garden towers further out
  for (let i = 0; i < 130; i++) {
    const a = r() * TAU, d = 360 + r() * 520, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (!clear(x, z, 30)) continue;
    const w = 18 + r() * 14, h = 36 + r() ** 2 * 150;
    at.build(pick(['round', 'oval', 'vase', 'taper', 'bullet']), pick(['garden', 'garden', 'ivory', 'glass']), x, z, w, h, w, { y: Math.max(-2, height(x, z)) - 2, turn: a });
  }
  dome(group, 175, 0, -95, 46, 0xd6f6e6, 0.85);
  const inside = [];
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 38; inside.push([175 + Math.sin(a) * d, 0, -95 + Math.cos(a) * d, 0.7 + r() * 0.8]); }
  palms(group, inside);
  // the forest, with blossom
  const round = [], blossom = [], tall = [], bushes = [];
  for (let i = 0; i < 4200 && round.length + blossom.length + tall.length < 1900; i++) {
    const a = r() * TAU, d = 54 + Math.sqrt(r()) * 760, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (nearPath(x, z) || !clear(x, z, 7) || (z > 150 && z < 300 && Math.abs(x) < 16) || Math.hypot(x - 175, z + 95) < 50) continue;
    const spot = [x, height(x, z) - 0.2, z, 0.7 + r() * (d > 330 ? 1.3 : 0.7)];
    (r() < 0.2 ? blossom : r() < 0.28 ? tall : round).push(spot);
    walls.round(x, z, 0.55);
  }
  for (let i = 0; i < 1500; i++) { const a = r() * TAU, d = 50 + r() * 260, x = Math.sin(a) * d, z = Math.cos(a) * d; if (!nearPath(x, z) && clear(x, z, 3)) bushes.push([x, 0, z, 0.5 + r() * 0.8]); }
  trees(group, round); trees(group, tall, 'tall'); trees(group, blossom, 'round', [0xf0a0c8, 0xff88b8, 0xd89af0, 0xfff0f4]);
  trees(group, bushes, 'bush', [0x5f9a3c, 0xd86a9a, 0x4a8446, 0xe8b84a]); trees(group, climbers, 'bush', [0x5f9a3c, 0x78ac44, 0xc9689a, 0x8a6ad8]); trees(group, roofs, 'bush');

  ticks.push(traffic(group, [{ ring: [0, 0, 205], y: 58, n: 16, speed: 22 }, { ring: [0, 0, 340], y: 150, n: 22, speed: -34 }, { ring: [60, -40, 520], y: 190, n: 22, speed: 40 }], 0xff9ad8));
  greatGod(at, 'inanna', 'Inanna', -4.6, 215, Math.atan2(7.6, 17));
  people_(at, [...strollers(r, 0, 0, 62, 26), ...strollers(r, 0, 0, 30, 14), ...walkersNear(r, 232, 12)]);
  ticks.push((t) => { star.material.rotation = t * 0.05; star.position.y = 172 + Math.sin(t * 0.6) * 2; });

  return at.done({
    limit: 700, fog: [380, 2600],
    arrive: { x: 3, z: 232, yaw: 0, pitch: 0.24 },
    sky: { day: { zenith: [0.035, 0.15, 0.36], horizon: [0.68, 0.78, 0.66], under: [0.04, 0.1, 0.05], sunCol: [1.0, 0.86, 0.6], sky: 0xcfe8ff, ground: 0x3a6a38, fog: [0.42, 0.56, 0.48] } },
    floor: (x, z) => Math.max(0, height(x, z)),
    blocked: (x, z) => inLake(x, z, 3) || walls.hit(x, z),
  });
}

// ====================== Nippur: the city in the mountains ======================
const EDGE = 188, DEEP = -92;
function buildNippur() {
  const at = site(), { group, walls, put, ticks } = at;
  const r = chance(633), pick = pickFrom(r);
  const white = matte(0xe8eef8, 0.35, 0.45), blue = lamp(0x8ac8ff, 0.7, 2.3), gold = lamp(0xffd089, 0.5, 2.2);
  const height = (x, z) => {
    const d = Math.hypot(x, z);
    return lerp(0, DEEP + (rough(x * 0.02, z * 0.02) - 0.5) * 26, soft(d, EDGE + 2, EDGE + 40)) + soft(d, 620, 1500) * Math.pow(rough(x * 0.0026 + 2, z * 0.0026), 1.5) * 760 * (1 - soft(d, 2250, 2560));
  };
  const paving = groundMaterial('nippur', `
    void paint(vec3 at, inout vec3 col, inout float rough, inout vec3 glow){
      vec2 p = at.xz; float r = length(p), a = atan(p.x, p.y), grain = gGrain(p);
      // bare rock and snow, laid in ledges
      float ledge = gN(vec2(at.y * 0.35, (p.x + p.y) * 0.02));
      vec3 wild = col * (0.62 + 0.5 * grain + 0.35 * ledge); rough = 0.95;
      vec2 s = gSlab(p, vec2(3.2, 3.2));
      vec3 c = vec3(0.43, 0.45, 0.49) * (0.85 + 0.28 * s.y) * (1.0 - 0.4 * s.x);
      // a wind rose in the stone
      float petals = r < 120.0 ? smoothstep(0.02, 0.0, abs(fract((a / 6.28318531) * 8.0 + r * 0.006) - 0.5) - 0.06) * step(48.0, r) : 0.0;
      c = mix(c, vec3(0.2, 0.3, 0.5), petals);
      float ringsD = min(min(abs(r - 48.0), abs(r - 120.0)), abs(r - 178.0));
      float inlay = gBand(ringsD, 0.35);
      c = mix(c, vec3(0.65, 0.72, 0.85), inlay);
      float garden = gBand(r - 151.0, 13.0) * smoothstep(9.0, 11.0, abs(r * sin(a * 4.0) / 4.0));
      c = mix(c, mix(vec3(0.03, 0.09, 0.04), vec3(0.13, 0.24, 0.1), grain), garden);
      glow = vec3(0.45, 0.72, 1.0) * inlay * (0.1 + 1.3 * uLamps);
      float town = 1.0 - smoothstep(${EDGE}.0, ${EDGE + 3}.0, r);
      col = mix(wild, c, town); rough = mix(rough, mix(0.45, 0.95, garden), town); glow *= town;
    }`, true);
  terrain(group, paving, height, (x, z, y, c) => {
    const patch = rough(x * 0.011, z * 0.011);
    c.set(0x5a5c6a).lerp(new THREE.Color(0x3e5a4a), soft(-y, 20, 80) * soft(patch, 0.4, 0.65)).lerp(new THREE.Color(0xe8eefa), soft(y + (patch - 0.5) * 140, 130, 210));
  }, 5200, 400);

  // Ekur, the "mountain house": a tower of terraces like a peak
  {
    let y = 0, w = 66;
    const steps = [[22, 'ivory'], [24, 'glass'], [26, 'ivory'], [30, 'glass'], [34, 'ice']];
    steps.forEach(([h, look], i) => {
      at.build('block', look, 0, -46, w, h, w, { y, turn: i * 0.26, solid: i === 0 });
      y += h;
      ring(group, w * 0.56, 0.5, i % 2 ? gold : blue, 0, y + 0.2, -46);
      w *= 0.76;
    });
    put.add(shapes().needle, white, 0, y, -46, 12, 92, 12);
    ring(group, 22, 0.6, blue, 0, y + 34, -46); ring(group, 13, 0.45, gold, 0, y + 58, -46);
    halo(group, 0, y + 94, -46, 44, 0xbfe4ff, 0.9);
    walls.round(0, -46, 40);
  }
  const roofs = [];
  for (let i = 0; i < 26; i++) {
    const a = ((i + 0.5) / 26) * TAU, d = i % 2 ? 100 : 140, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (Math.cos(a) > 0.82 || Math.hypot(x, z + 46) < 62) continue;
    const w = 13 + r() * 9, h = 24 + r() * (Math.cos(a) < 0 ? 120 : 60);
    at.build(pick(['taper', 'bullet', 'round', 'twist']), pick(['ice', 'glass', 'ivory']), x, z, w, h, w, { turn: a });
    if (h > 70) ring(group, w * 0.62, 0.3, blue, x, h * 0.8, z);
  }
  // a glass rail round the edge, open where the bridges leave
  const SPANS = [0.62, 1.75, 2.7, 3.55, 4.5, 5.66].map((a, i) => ({ a, out: 285 + (i % 3) * 42 }));
  const spanAt = (x, z) => SPANS.find(({ a, out }) => { const along = x * Math.sin(a) + z * Math.cos(a), side = x * Math.cos(a) - z * Math.sin(a); return along > EDGE - 8 && along < out && Math.abs(side) < 4.6; });
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * TAU, x = Math.sin(a) * EDGE, z = Math.cos(a) * EDGE;
    if (spanAt(x, z)) continue;
    put.add(BOX, matte(0xbcd4ee, 0.08, 0.85), x, 0, z, 4.8, 1.15, 0.16, a);
    put.add(BOX, blue, x, 1.15, z, 4.8, 0.09, 0.22, a);
  }
  // pillars of rock with towers, reached by bridges
  const pillar = (x, z, topY, wide, i) => {
    const m = new THREE.Mesh(rockShape(i % 5), rock(i % 2 ? 0x6e6874 : 0x605c64));
    m.position.set(x, DEEP - 24, z); m.scale.set(wide, topY - DEEP + 24, wide); m.rotation.y = r() * TAU; m.castShadow = m.receiveShadow = true; group.add(m);
  };
  SPANS.forEach(({ a, out }, i) => {
    const mid = (EDGE - 6 + out) / 2, len = out - EDGE + 6, x = Math.sin(a) * mid, z = Math.cos(a) * mid;
    put.add(BOX, matte(0x97a3b8, 0.86, 0.05), x, -1, z, 10, 1.02, len, a);
    for (const s of [-1, 1]) put.add(BOX, blue, x + Math.cos(a) * s * 4.9, 0, z - Math.sin(a) * s * 4.9, 0.18, 1.1, len, a);
    const px = Math.sin(a) * (out + 18), pz = Math.cos(a) * (out + 18);
    pillar(px, pz, -0.9, 62, i);
    put.add(shapes().round, white, px, -1.4, pz, 50, 1.42, 50);
    ring(group, 25, 0.25, gold, px, 0.1, pz);
    const tx = Math.sin(a) * (out + 30), tz = Math.cos(a) * (out + 30);
    at.build(pick(['bullet', 'taper', 'vase']), pick(['ice', 'ivory', 'glass']), tx, tz, 17, 44 + r() * 50, 17);
    for (let k = 0; k < 6; k++) { const b = (k / 6) * TAU; roofs.push([px + Math.sin(b) * 20, 0, pz + Math.cos(b) * 20, 1 + r()]); }
  });
  for (let i = 0; i < 24; i++) {
    const a = r() * TAU, d = 300 + r() * 300, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (SPANS.some((s) => Math.hypot(x - Math.sin(s.a) * (s.out + 18), z - Math.cos(s.a) * (s.out + 18)) < 80)) continue;
    const topY = -40 + r() * 90, w = 34 + r() * 38;
    pillar(x, z, topY, w, i);
    at.build(pick(['bullet', 'taper', 'round', 'needle']), pick(['ice', 'ivory', 'glass']), x, z, w * 0.3, 30 + r() * 70, w * 0.3, { y: topY - 1, solid: false });
  }
  // islands that float
  const floats = [];
  [[-150, 128, -190, 34], [170, 96, -250, 44], [-300, 180, 60, 30], [260, 160, 110, 26], [40, 230, -360, 52], [-60, 150, 330, 22]].forEach(([x, y, z, rad], i) => {
    const g = new THREE.Group();
    const under = new THREE.Mesh(rockShape(i % 5, 0.12), rock(0x74685e)); under.scale.set(rad * 1.62, -rad * 1.6, rad * 1.62);
    const top = new THREE.Mesh(shapes().round, matte(0x3f6a48, 0.95)); top.scale.set(rad * 1.96, 1.6, rad * 1.96);
    const house = new THREE.Mesh(shapes().bullet, facade('ice')); house.scale.set(rad * 0.4, rad * 1.7, rad * 0.4);
    g.add(under, top, house);
    ring(g, rad * 0.55, rad * 0.028, blue, 0, -rad * 0.75, 0); ring(g, rad * 0.99, 0.35, gold, 0, 1.7, 0);
    for (let k = 0; k < 5; k++) { const b = (k / 5) * TAU, h = new THREE.Mesh(shapes().round, facade('ivory')); h.position.set(Math.sin(b) * rad * 0.62, 1.4, Math.cos(b) * rad * 0.62); h.scale.set(rad * 0.22, rad * (0.24 + 0.1 * (k % 2)), rad * 0.22); g.add(h); }
    g.position.set(x, y, z); group.add(g);
    floats.push({ g, y, ph: i * 1.7 });
  });
  turbines(at, Array.from({ length: 18 }, (_, i) => { const a = 2.1 + (i / 18) * 4.4, d = 700 + (i % 3) * 70; return [Math.sin(a) * d, height(Math.sin(a) * d, Math.cos(a) * d) - 3, Math.cos(a) * d, 100, a]; }));
  // clouds lying in the valley
  const clouds = Array.from({ length: 90 }, () => {
    const a = r() * TAU, d = 290 + r() * 520, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap(), color: 0xeaf2ff, transparent: true, opacity: 0.16 + r() * 0.2, depthWrite: false }));
    s.scale.set(130 + r() * 180, 36 + r() * 40, 1); group.add(s);
    return { s, a, d, y: DEEP + 18 + r() * 34, sp: 0.002 + r() * 0.004 };
  });
  const greens = [];
  for (let i = 0; i < 700 && greens.length < 190; i++) {
    const a = r() * TAU, d = 140 + r() * 22, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (Math.abs((d * Math.sin(a * 4)) / 4) < 13 || walls.hit(x, z) || spanAt(x, z)) continue;
    greens.push([x, 0, z, 0.55 + r() * 0.5]); walls.round(x, z, 0.5);
  }
  trees(group, greens, 'tall', [0x3f7a56, 0x5a9468, 0x2f6a50]);
  trees(group, roofs, 'bush', [0x3f7a56, 0x78a45c]);
  ticks.push(traffic(group, [{ ring: [0, 0, 245], y: 36, n: 16, speed: 24 }, { ring: [0, 0, 400], y: 118, n: 20, speed: -36 }, { ring: [40, -100, 560], y: 230, n: 18, speed: 48 }], 0x9ad4ff));
  greatGod(at, 'enlil', 'Enlil', -4.4, 148, Math.atan2(10.4, 16));
  people_(at, [...strollers(r, 0, 0, 120, 30), ...strollers(r, 0, 0, 178, 20), ...strollers(r, 0, 0, 60, 8), ...walkersNear(r, 164, 10)]);
  ticks.push((t) => {
    floats.forEach((f) => { f.g.position.y = f.y + Math.sin(t * 0.28 + f.ph) * 5; f.g.rotation.y = t * 0.012 + f.ph; });
    clouds.forEach((c) => { const a = c.a + t * c.sp; c.s.position.set(Math.sin(a) * c.d, c.y, Math.cos(a) * c.d); });
  });

  const onPad = (x, z) => SPANS.some((s) => Math.hypot(x - Math.sin(s.a) * (s.out + 18), z - Math.cos(s.a) * (s.out + 18)) < 23.5);
  const onTop = (x, z) => Math.hypot(x, z) < EDGE - 0.8 || !!spanAt(x, z) || onPad(x, z);
  return at.done({
    limit: 760, fog: [450, 3000],
    arrive: { x: 6, z: 164, yaw: 0.03, pitch: 0.28 },
    sky: { day: { zenith: [0.015, 0.075, 0.38], horizon: [0.54, 0.68, 0.98], under: [0.1, 0.12, 0.18], sunCol: [1.0, 0.9, 0.78], light: 3.4, sky: 0xc8dcff, ground: 0x5a6280, fog: [0.42, 0.54, 0.82] } },
    floor: (x, z) => (onTop(x, z) ? 0 : height(x, z)),
    blocked: (x, z) => !onTop(x, z) || walls.hit(x, z),
  });
}

// ====================== Sippar: the city of the sun ======================
function buildSippar() {
  const at = site(), { group, walls, put, ticks } = at;
  const r = chance(745), pick = pickFrom(r);
  const white = matte(0xf4ead6, 0.45, 0.2), amber = lamp(0xffb347, 0.7, 2.2), teal = lamp(0x4ad8d0, 0.5, 2.2);
  const height = (x, z) => {
    const d = Math.hypot(x, z), warp = rough(x * 0.004, z * 0.004) * 9;
    return soft(d, 760, 1150) * Math.pow(Math.abs(Math.sin(x * 0.011 + z * 0.0045 + warp)), 1.7) * 30 + soft(d, 1500, 2100) * soft(rough(x * 0.0019 + 4, z * 0.0019), 0.5, 0.62) * 210 * (1 - soft(d, 2300, 2560));
  };
  const paving = groundMaterial('sippar', `
    void paint(vec3 at, inout vec3 col, inout float rough, inout vec3 glow){
      vec2 p = at.xz; float r = length(p), a = atan(p.x, p.y), grain = gGrain(p);
      float ripple = sin(p.x * 1.1 + p.y * 0.42 + gN(p * 0.09) * 7.0);
      float soft_ = 1.0 - smoothstep(0.3, 1.2, length(fwidth(p)));
      vec3 sand = col * (0.82 + 0.3 * grain + 0.1 * ripple * soft_); rough = 0.97;
      vec2 s = gSlab(p, vec2(2.8, 2.8));
      vec3 c = vec3(0.6, 0.48, 0.33) * (0.87 + 0.24 * s.y) * (1.0 - 0.35 * s.x); float cr = 0.68;
      // sunbeams set in the stone
      float rays = gBand(r * sin(a * 8.0) / 8.0, 0.5) * step(36.0, r) * (1.0 - step(92.0, r));
      float disc = max(gBand(r - 36.0, 0.9), gBand(r - 94.0, 0.6));
      c = mix(c, vec3(0.85, 0.55, 0.18), max(rays, disc)); cr = mix(cr, 0.3, max(rays, disc));
      glow = vec3(1.0, 0.65, 0.25) * max(rays, disc) * (0.04 + 1.2 * uLamps);
      // channels of water
      float chan = r > 44.0 && r < 262.0 ? abs(r * sin((a - 0.7853982) * 2.0) / 2.0) : 1e4;
      float wet = max(gBand(chan, 3.2), gBand(r - 104.0, 3.0));
      float kerb = max(gBand(chan - 3.7, 0.5), gBand(abs(r - 104.0) - 3.5, 0.5)) * (1.0 - wet);
      c = mix(c, vec3(0.78, 0.72, 0.6), kerb);
      float wave = gN(p * 0.5 + vec2(uTime * 0.35, -uTime * 0.28));
      c = mix(c, mix(vec3(0.008, 0.09, 0.11), vec3(0.03, 0.2, 0.22), wave), wet); cr = mix(cr, 0.06, wet);
      glow = mix(glow, vec3(0.1, 0.55, 0.55) * wave * (0.04 + 0.6 * uLamps), wet);
      float lawn = gBand(r - 124.0, 11.0) * (1.0 - wet) * smoothstep(8.0, 10.0, abs(r * sin(a * 2.0) / 2.0));
      c = mix(c, mix(vec3(0.05, 0.11, 0.025), vec3(0.2, 0.3, 0.07), grain), lawn); cr = mix(cr, 0.95, lawn);
      float town = 1.0 - smoothstep(268.0, 276.0, r);
      col = mix(sand, c, town); rough = mix(rough, cr, town); glow *= town;
    }`, true);
  terrain(group, paving, height, (x, z, y, c) => { c.set(0xc08a52).lerp(new THREE.Color(0xd8a868), soft(y, 6, 26)).lerp(new THREE.Color(0x9a5a42), soft(y, 70, 150)); }, 5200, 420);

  // the Sun Tower and the field of mirrors that feeds it
  const TOP = 236;
  at.build('taper', 'gold', 0, 0, 30, TOP - 18, 30);
  put.add(shapes().needle, white, 0, TOP - 20, 0, 12, 20, 12);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(12, 3), lamp(0xffe6b0, 2.6, 3));
  orb.position.y = TOP + 6; group.add(orb);
  const flare = halo(group, 0, TOP + 6, 0, 130, 0xffc46a, 0.75);
  const hoops = [20, 27].map((rad, i) => ring(group, rad, 0.55, i ? amber : white, 0, TOP + 6, 0));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; put.add(shapes().needle, white, Math.sin(a) * 24, 0, Math.cos(a) * 24, 4, 62, 4); walls.round(Math.sin(a) * 24, Math.cos(a) * 24, 2); }
  const sun = V(Math.sin(0.55) * Math.cos(0.72), Math.sin(0.72), Math.cos(0.55) * Math.cos(0.72)).normalize();
  const mirror = matte(0xf2f6ff, 0.04, 1), post = matte(0x9a8a78, 0.7, 0.4), beams = [], up = V(0, 1, 0);
  for (let k = 0; k < 8; k++) {
    const rad = 330 + k * 46, n = Math.floor((TAU * rad) / 17);
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) * 0.5) / n) * TAU, x = Math.sin(a) * rad, z = Math.cos(a) * rad;
      if (Math.abs((rad * Math.sin(a * 4)) / 4) < 16) continue; // roads through the field
      const facing = sun.clone().add(V(-x, TOP - 3, -z).normalize()).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(up, facing);
      put.put(BOX, mirror, new THREE.Matrix4().compose(V(x, 3.4, z), q, V(9.5, 0.18, 6.4)));
      put.add(BOX, post, x, 0, z, 0.5, 3.4, 0.5);
      walls.round(x, z, 3);
      if (r() < 0.022) beams.push(x, 3.6, z, 0, TOP + 6, 0);
    }
  }
  const rays = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(beams, 3)), new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.6), transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(rays);

  const onChannel = (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(x, z); return (d > 44 && d < 262 && Math.abs((d * Math.sin((a - Math.PI / 4) * 2)) / 2) < 7) || Math.abs(d - 104) < 7; };
  const roofs = [];
  const BIO = [[-168, -52], [172, -46], [4, -188]];
  for (let band = 0; band < 4; band++) {
    const rad = [74, 156, 196, 238][band], n = Math.floor((TAU * rad) / 31);
    for (let i = 0; i < n; i++) {
      const a = ((i + (band % 2) * 0.5) / n) * TAU, x = Math.sin(a) * rad, z = Math.cos(a) * rad;
      if ((Math.cos(a) > 0.86) || onChannel(x, z) || Math.abs((rad * Math.sin(a * 2)) / 2) < 15 || BIO.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 52)) continue;
      const type = r();
      if (type < 0.36) { const w = 17 + r() * 9; at.build('mound', 'clay', x, z, w, w * (0.55 + r() * 0.35), w, { turn: a }); }
      else if (type < 0.68) { const w = 13 + r() * 8, h = 14 + r() * (band > 1 ? 52 : 18); at.build(pick(['round', 'vase', 'oval']), 'clay', x, z, w, h, w, { turn: a }); put.add(shapes().mound, white, x, h, z, w * 0.82, w * 0.34, w * 0.82); }
      else { const w = 15 + r() * 8, h = 8 + r() * 14; at.build('block', 'clay', x, z, w, h, w * 0.8, { turn: a }); for (let k = 0; k < 5; k++) roofs.push([x + (r() - 0.5) * w * 0.6, h, z + (r() - 0.5) * w * 0.5, 0.7 + r() * 0.5]); }
    }
  }
  // glass gardens
  const fronds = [];
  for (const [x, z] of BIO) {
    dome(group, x, 0, z, 40, 0xd8f2ff, 0.82);
    for (let i = 0; i < 34; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 33; fronds.push([x + Math.sin(a) * d, 0, z + Math.cos(a) * d, 0.7 + r() * 0.9]); roofs.push([x + Math.cos(a) * d * 0.9, 0, z - Math.sin(a) * d * 0.9, 1 + r()]); }
  }
  // sails of cloth for shade
  const cloth = [0xf2e6cc, 0xe8a05a, 0x4aa8a0].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.06 }));
  for (let i = 0; i < 34; i++) {
    const a = r() * TAU, d = 52 + (i % 2) * 124 + r() * 14, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (walls.hit(x, z) || onChannel(x, z)) continue;
    const pts = [0, 1, 2].map((k) => { const b = a + (k / 3) * TAU; return V(x + Math.sin(b) * 9, 6 + (k % 3) * 1.6, z + Math.cos(b) * 9); });
    const g = new THREE.BufferGeometry().setFromPoints(pts); g.computeVertexNormals();
    const sail = new THREE.Mesh(g, cloth[i % 3]); sail.castShadow = true; group.add(sail);
    for (const p of pts) { put.add(BOX, post, p.x, 0, p.z, 0.22, p.y, 0.22); walls.round(p.x, p.z, 0.35); }
  }
  for (let i = 0; i < 1100 && fronds.length < 560; i++) {
    const a = r() * TAU, d = 40 + r() * 240, off = (r() < 0.5 ? -1 : 1) * 8.2;
    const k = Math.floor(r() * 4), c = (k * Math.PI) / 2 + Math.PI / 4;
    const [x, z] = r() < 0.55 ? [Math.sin(c) * d + Math.cos(c) * off, Math.cos(c) * d - Math.sin(c) * off] : [Math.sin(a) * (104 + off * 1.1), Math.cos(a) * (104 + off * 1.1)];
    if (walls.hit(x, z) || onChannel(x, z) || (z > 0 && Math.abs(x) < 15)) continue;
    fronds.push([x, 0, z, 0.65 + r() * 0.55]); walls.round(x, z, 0.5);
  }
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const x = s * 17, z = 60 + i * 13; if (!walls.hit(x, z)) { fronds.push([x, 0, z, 0.9]); walls.round(x, z, 0.5); } }
  palms(group, fronds);
  trees(group, roofs, 'bush', [0x6a9a3c, 0x98ac44, 0xd8708a]);

  ticks.push(maglev(group, put, { r: 292, y: 14, trains: 2, color: 0xffb347 }));
  ticks.push(traffic(group, [{ ring: [0, 0, 720], y: 1.2, n: 20, speed: 34, size: 1.2 }, { ring: [0, 0, 180], y: 66, n: 14, speed: -24 }, { ring: [0, 0, 460], y: 130, n: 24, speed: 40 }], 0xffc46a));
  greatGod(at, 'utu', 'Utu', -4.8, 233, Math.atan2(8.8, 17));
  people_(at, [...strollers(r, 0, 0, 60, 22), ...strollers(r, 0, 0, 94, 22), ...strollers(r, 0, 0, 176, 18), ...strollers(r, 0, 0, 218, 14), ...walkersNear(r, 250, 10)]);
  ticks.push((t) => { orb.rotation.y = t * 0.3; hoops.forEach((m, i) => m.rotation.set(Math.sin(t * 0.3 + i) * 0.5, t * 0.2 * (i ? -1 : 1), Math.cos(t * 0.23 + i * 2) * 0.4)); flare.material.opacity = 0.62 + 0.12 * Math.sin(t * 1.4); });

  return at.done({
    limit: 760, fog: [500, 2900],
    arrive: { x: 4, z: 250, yaw: 0.01, pitch: 0.3 },
    sky: { day: { zenith: [0.06, 0.13, 0.42], horizon: [1.0, 0.72, 0.46], under: [0.32, 0.19, 0.09], sunCol: [1.0, 0.84, 0.56], light: 3.7, sky: 0xe8d8c8, ground: 0xb07a44, amb: 0.7, fog: [0.8, 0.56, 0.36] } },
    floor: (x, z) => height(x, z),
    blocked: (x, z) => walls.hit(x, z),
    setMood: (mood) => { rays.material.opacity = 0.09 * (1 - Math.min(1, mood.lamps * 1.2)); },
  });
}

// ====================== Ur: the city of the moon ======================
function buildUr() {
  const at = site(), { group, walls, put, ticks } = at;
  const r = chance(857), pick = pickFrom(r);
  const white = matte(0xdce8f8, 0.25, 0.55), ice = matte(0x9cc4ee, 0.08, 0.75), moonlight = lamp(0xbfe0ff, 0.62, 1.5), teal = lamp(0x5af0d0, 0.6, 2), warm = lamp(0xffc880, 0.8, 2);
  const height = (x, z) => {
    const d = Math.hypot(x, z);
    return soft(d, 520, 860) * (rough(x * 0.007, z * 0.007) - 0.3) * 66 + soft(d, 1000, 1800) * Math.pow(rough(x * 0.0024 + 9, z * 0.0024), 1.8) * 640 * (1 - soft(d, 2300, 2560));
  };
  const DOMES = [[-118, 66, 46], [124, 40, 52], [-172, -92, 56], [158, -128, 44], [-66, -228, 40], [96, -244, 48], [-250, 50, 34], [250, 130, 38], [-140, 220, 30]];
  const paving = groundMaterial('ur', `
    void paint(vec3 at, inout vec3 col, inout float rough, inout vec3 glow){
      vec2 p = at.xz; float r = length(p), a = atan(p.x, p.y), grain = gGrain(p);
      vec3 snow = col * (0.9 + 0.18 * grain + 0.08 * gN(p * 0.07)); rough = 0.75;
      // frozen lakes
      float lake = smoothstep(0.66, 0.7, gN(p * 0.0085 + 4.0)) * smoothstep(300.0, 360.0, r);
      snow = mix(snow, vec3(0.04, 0.09, 0.17) * (0.8 + 0.4 * gN(p * 0.2)), lake); rough = mix(rough, 0.08, lake);
      float rings = min(min(abs(r - 62.0), abs(r - 150.0)), abs(r - 292.0));
      float spokes = r > 62.0 && r < 292.0 ? abs(r * sin(a * 4.0) / 4.0) : 1e4;
      float road = max(gBand(rings, 5.5), gBand(spokes, 5.0));
      float court = 1.0 - smoothstep(58.0, 58.6, r); road = max(road, court);
      vec2 s = gSlab(p, vec2(2.2, 2.2));
      vec3 stone = vec3(0.12, 0.16, 0.26) * (0.8 + 0.4 * s.y) * (1.0 - 0.4 * s.x);
      float edge = max(gBand(rings - 5.7, 0.2) * (1.0 - gBand(spokes, 5.0)), gBand(spokes - 5.2, 0.18) * (1.0 - gBand(rings, 5.5))) * (1.0 - court);
      float star_ = max(gBand(r - 57.0, 0.35), gBand(r - 40.0, 0.2));
      col = mix(snow, stone, road); rough = mix(rough, 0.28, road);
      glow = vec3(0.3, 0.92, 0.85) * (edge + star_) * (0.2 + 1.4 * uLamps);
      // the sparkle of fresh snow
      float glint = step(0.9965, cH(floor(p * 5.0))) * (1.0 - smoothstep(0.1, 0.4, length(fwidth(p))));
      glow += vec3(0.8, 0.9, 1.0) * glint * (1.0 - road) * 0.7;
    }`, true);
  terrain(group, paving, height, (x, z, y, c) => { c.set(0xb4c6e8).lerp(new THREE.Color(0xdfe8fa), soft(rough(x * 0.012, z * 0.012), 0.35, 0.7)).lerp(new THREE.Color(0x5a6a9a), soft(y, 80, 200) * (1 - soft(rough(x * 0.006, z * 0.006), 0.45, 0.6))); }, 5200, 400);

  // the moon temple: three terraces and the crescent of Nanna
  {
    let y = 0, w = 54;
    [8, 9, 11].forEach((h, i) => {
      at.build('block', i === 2 ? 'night' : 'ice', 0, -8, w, h, w * 0.78, { y, solid: i === 0 });
      y += h;
      ring(group, w * 0.36, 0.3, teal, 0, y + 0.2, -8);
      w *= 0.72;
    });
    const arc = Math.PI * 1.34;
    const moonArc = new THREE.Mesh(once('crescent', () => {
      const g = new THREE.TorusGeometry(1, 0.16, 20, 120, arc), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { // thin at the horns
        const x = p.getX(i), yy = p.getY(i), a = (Math.atan2(yy, x) + TAU) % TAU, k = Math.max(0.04, Math.sin(Math.PI * clamp(a / arc, 0, 1)));
        const cx = Math.cos(a), cy = Math.sin(a);
        p.setXYZ(i, cx + (x - cx) * k, cy + (yy - cy) * k, p.getZ(i) * k);
      }
      g.computeVertexNormals();
      return g;
    }), moonlight);
    moonArc.scale.setScalar(30); moonArc.position.set(0, y + 36, -8); moonArc.rotation.z = -Math.PI / 2 - arc / 2; group.add(moonArc);
    halo(group, 0, y + 36, -8, 100, 0x8abaff, 0.2);
    put.add(shapes().needle, white, 0, y, -8, 3, 8, 3);
  }
  // towns under glass, warm inside
  const roofs = [], pines = [];
  DOMES.forEach(([x, z, rad]) => {
    dome(group, x, 0, z, rad, 0xbfdcff, 0.78);
    ring(group, rad + 1.2, 0.4, warm, x, 0.5, z);
    halo(group, x, rad * 0.2, z, rad * 2.3, 0xffb870, 0.2);
    for (let i = 0; i < rad * 0.42; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * rad * 0.68, w = 7 + r() * 7, hx = x + Math.sin(a) * d, hz = z + Math.cos(a) * d;
      if (walls.hit(hx, hz)) continue;
      const h = Math.min(6 + r() * rad * 0.34, Math.sqrt(Math.max(1, rad * rad - d * d)) * 0.62);
      at.build(pick(['round', 'oval', 'mound', 'block']), pick(['clay', 'ivory', 'clay', 'gold']), hx, hz, w, h, w, { turn: a });
    }
    for (let i = 0; i < rad * 0.5; i++) { const a = r() * TAU, d = Math.sqrt(r()) * rad * 0.86, tx = x + Math.sin(a) * d, tz = z + Math.cos(a) * d; if (!walls.hit(tx, tz)) { roofs.push([tx, 0, tz, 0.8 + r()]); } }
  });
  const open = (x, z, room) => !walls.hit(x, z) && DOMES.every(([dx, dz, dr]) => Math.hypot(x - dx, z - dz) > dr + room);
  const offRoad = (x, z, room) => { const d = Math.hypot(x, z), a = Math.atan2(x, z); return [62, 150, 292].every((q) => Math.abs(d - q) > 6 + room) && !(d > 55 && d < 295 && Math.abs((d * Math.sin(a * 4)) / 4) < 6 + room) && d > 66; };
  for (let i = 0, made = 0; i < 700 && made < 96; i++) {
    const a = r() * TAU, d = 190 + r() * 330, x = Math.sin(a) * d, z = Math.cos(a) * d, w = 14 + r() * 14;
    if ((z > 60 && Math.abs(x) < 60 + z * 0.12) || !open(x, z, w) || !offRoad(x, z, w * 0.6)) continue;
    made++;
    const h = 24 + r() ** 1.7 * (Math.cos(a) < 0 ? 170 : 80);
    at.build(pick(['taper', 'twist', 'bullet', 'needle', 'block']), pick(['ice', 'night', 'ice', 'glass']), x, z, w, h, w, { turn: a });
    if (h > 90) ring(group, w * 0.55, 0.35, r() < 0.5 ? teal : moonlight, x, h * 0.74, z);
  }
  // crystals of ice and snow pines
  const crystal = once('crystal', () => new THREE.OctahedronGeometry(0.5, 0).translate(0, 0.35, 0));
  for (let i = 0; i < 900; i++) {
    const a = r() * TAU, d = 70 + r() * 700, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (!open(x, z, 4) || !offRoad(x, z, 3)) continue;
    if (r() < 0.45) { const s = 0.8 + r() ** 2 * 6; put.put(crystal, ice, new THREE.Matrix4().compose(V(x, height(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5)), V(s * 0.7, s * 2.2, s * 0.7))); if (s > 1.4) walls.round(x, z, s * 0.3); }
    else { pines.push([x, height(x, z) - 0.2, z, 0.6 + r() * 0.8]); walls.round(x, z, 0.5); }
  }
  trees(group, pines, 'tall', [0x9ac0d0, 0x6a98a8, 0xcfe0ee]);
  trees(group, roofs, 'bush', [0x5f9a3c, 0x78ac44, 0xd89a4a]);
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const x = s * 8.6, z = 70 + i * 13; put.add(shapes().taper, white, x, 0, z, 0.5, 3.6, 0.5); put.add(BALL, warm, x, 3.85, z, 0.7, 0.7, 0.7); walls.round(x, z, 0.5); }
  // falling snow, all round the visitor
  const flakes = new Float32Array(2600 * 3);
  for (let i = 0; i < flakes.length; i++) flakes[i] = r() * 90;
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(flakes, 3)), new THREE.ShaderMaterial({
    uniforms: { uTime: city.uTime }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; varying float vFade;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.7 + position.y) * 1.2, -uTime * (1.1 + mod(position.x, 1.0)), cos(uTime * 0.5 + position.x) * 1.2);
        p = mod(p - cameraPosition + 45.0, 90.0) - 45.0 + cameraPosition;
        vec4 v = viewMatrix * vec4(p, 1.0);
        vFade = 1.0 - smoothstep(25.0, 44.0, length(v.xyz));
        gl_PointSize = clamp(90.0 / max(-v.z, 1.0), 1.0, 6.0);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: 'varying float vFade; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.85, 0.92, 1.0), smoothstep(0.5, 0.15, d) * vFade * 0.75); }',
  }));
  snow.frustumCulled = false;
  group.add(snow);

  ticks.push(maglev(group, put, { r: 330, y: 17, trains: 2, color: 0x5af0d0 }));
  ticks.push(traffic(group, [{ ring: [0, 0, 292], y: 1, n: 16, speed: 18, size: 0.8 }, { ring: [0, 0, 220], y: 74, n: 14, speed: -26 }, { ring: [0, 0, 460], y: 160, n: 20, speed: 40 }], 0x8affe8));
  greatGod(at, 'nanna', 'Nanna', -4.4, 198, Math.atan2(7.4, 17));
  people_(at, [...strollers(r, 0, 0, 62, 24), ...strollers(r, 0, 0, 150, 20), ...walkersNear(r, 215, 10)]);

  const dim = { zenith: [0.01, 0.02, 0.085], horizon: [0.2, 0.28, 0.56], under: [0.07, 0.09, 0.16], sunCol: [0.72, 0.76, 1.0], sun: [0.16, 0.9], light: 1.05, sky: 0x7088d0, ground: 0x3a4468, amb: 0.7, env: 0.85, fog: [0.065, 0.095, 0.22], stars: 0.7, lamps: 0.72, aurora: 0.85 };
  return at.done({
    limit: 760, fog: [420, 2900],
    arrive: { x: 3, z: 215, yaw: 0, pitch: 0.27 },
    sky: { all: { moon: 2.3 }, day: dim, sunset: { ...dim, zenith: [0.012, 0.012, 0.07], horizon: [0.48, 0.2, 0.46], sunCol: [1.0, 0.56, 0.7], sun: [0.07, 0.9], fog: [0.2, 0.1, 0.26], lamps: 0.82, aurora: 0.7 }, night: { aurora: 1.25, light: 0.62, amb: 0.75, lamps: 1.0 } },
    floor: (x, z) => height(x, z),
    blocked: (x, z) => walls.hit(x, z),
  });
}

export const LANDS = { eridu: buildEridu, uruk: buildUruk, nippur: buildNippur, sippar: buildSippar, ur: buildUr };
