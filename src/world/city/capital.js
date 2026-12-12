// The capital: the Great Ziggurat remade as a temple of light, in the middle of a clean, walkable city. Round it are
// gardens, a ring of magnet trains, avenues of towers with real windows, a river with bridges, air lanes, and far off
// the Anu Spire, one building that holds a whole town. The stairs of the temple can be climbed to the shrine.
import * as THREE from 'three';
import { TAU, V, lerp, soft, chance, rough, canvasTexture, site, shapes, tower, facade, matte, lamp, BOX, BALL, POST, groundMaterial, terrain, water, trees, palms, traffic, maglev, halo } from './kit.js';
import { people, greatGod } from './gods.js';
import { buildCourt, courtFloor, inCourt, inGarden, GATE_FRONT, ROW, SEATS } from './court.js';
import { buildParadise } from './paradise.js';
import { sacredWall } from './sacredwall.js';
import { fallMaterial, buildWaters } from './waterworks.js';
import { buildUfos } from './ufos.js';
import { buildShip, animateShip, emblemTexture } from '../models.js';
import { GALLERY } from '../../data/gallery.js';

const S = 60; // metres to one unit of the temple design
const WIDTHS = [1.9, 1.45, 1.08, 0.76], HEIGHTS = [0.46, 0.34, 0.28, 0.24];
const RINGS = [206, 302, 402, 522, 662, 822, 956]; // the ring roads
const BANDS = [[224, 290], [314, 390], [414, 510], [534, 650], [674, 810], [834, 940]]; // the blocks between them
const SECTORS = 16;
const parkBlock = (band, sector) => (band * 5 + sector * 3) % 11 === 0; // the ground shader uses the same rule

const riverZ = (x) => -330 + Math.sin(x * 0.006) * 55 + Math.sin(x * 0.017 + 2) * 18;
// the lie of the land: level under the city, a river bed through it, low hills and then mountains
function landHeight(x, z) {
  const d = Math.hypot(x, z), out = soft(d, 990, 1500);
  let h = out * (rough(x * 0.006, z * 0.006) - 0.35) * 48;
  h += soft(d, 1350, 2000) * Math.pow(rough(x * 0.0023 + 7, z * 0.0023), 1.7) * 460 * (1 - soft(d, 2300, 2550));
  return lerp(-4.5, h, soft(Math.abs(z - riverZ(x)), 24, 40));
}

// how high the floor is on the temple
export function templeFloor(x, z) {
  const u = x / S, v = z / S, au = Math.abs(u), av = Math.abs(v);
  const tops = [], half = [];
  let y = 0;
  WIDTHS.forEach((w, i) => { y += HEIGHTS[i]; tops.push(y); half.push((w - HEIGHTS[i] * 0.28) / 2); });
  let zFrom = 0.82, hFrom = HEIGHTS[0]; // the single stair from each terrace up to the next
  for (let i = 1; i < WIDTHS.length; i++) {
    const zTo = WIDTHS[i] / 2 - HEIGHTS[i] * 0.14, hTo = hFrom + HEIGHTS[i];
    if (au < 0.095 && v >= zTo && v <= zFrom) return lerp(hTo, hFrom, (v - zTo) / (zFrom - zTo)) * S;
    zFrom = zTo - 0.06; hFrom = hTo;
  }
  if (au < 0.19 && av < 0.15) return (tops[3] + 0.2) * S;               // the shrine's walls
  for (let i = WIDTHS.length - 1; i >= 0; i--) if (Math.max(au, av) <= half[i] + 0.004) return tops[i] * S;
  // the three great stairs
  if (au < 0.13 && v > half[0] - 0.01 && v <= 1.95) return THREE.MathUtils.clamp((1.95 - v) / (1.95 - 0.9), 0, 1) * HEIGHTS[0] * S;
  if (v >= half[0] - 0.01 && v <= 1.13 && au <= 0.99) return THREE.MathUtils.clamp((0.98 - au) / (0.98 - 0.17), 0, 1) * HEIGHTS[0] * S;
  if (Math.max(au, av) <= WIDTHS[0] / 2 + 0.01) return HEIGHTS[0] * S;  // the foot of the wall
  return 0;
}

// where each bridge crosses the river: the avenues behind the temple
const BRIDGES = [Math.PI, Math.PI * 0.75, Math.PI * 1.25].map((a) => {
  let r = 200;
  while (r < 700 && Math.cos(a) * r > riverZ(Math.sin(a) * r)) r += 1;
  return { a, x: Math.sin(a) * r, z: Math.cos(a) * r };
});
const onBridge = (x, z) => BRIDGES.some((b) => {
  const dx = x - b.x, dz = z - b.z;
  return Math.abs(dx * Math.sin(b.a) + dz * Math.cos(b.a)) < 66 && Math.abs(dx * Math.cos(b.a) - dz * Math.sin(b.a)) < 8;
});
const inPool = (x, z) => Math.abs(Math.abs(x) - 53) < 13 && z > 90 && z < 128;

const PAVING = `
  float riverZ(float x){ return -330.0 + sin(x * 0.006) * 55.0 + sin(x * 0.017 + 2.0) * 18.0; }
  void paint(vec3 at, inout vec3 col, inout float rough, inout vec3 glow){
    vec2 p = at.xz; float r = length(p), a = atan(p.x, p.y), grain = gGrain(p);
    vec3 wild = col * (0.65 + 0.7 * grain);
    vec3 grass = mix(vec3(0.018, 0.07, 0.016), vec3(0.09, 0.2, 0.05), grain) * (0.8 + 0.4 * gN(p * 0.13));
    vec3 gold = vec3(0.95, 0.62, 0.24), cyan = vec3(0.3, 0.82, 1.0);
    float lit = uLamps;
    // pale paving between everything
    vec2 s = gSlab(p, vec2(2.4, 2.4));
    vec3 c = vec3(0.27, 0.262, 0.262) * (0.84 + 0.32 * s.y) * (1.0 - 0.4 * s.x); rough = 0.72;
    // park blocks
    float band = -1.0;
    if (r > 224.0 && r < 290.0) band = 0.0; else if (r > 314.0 && r < 390.0) band = 1.0; else if (r > 414.0 && r < 510.0) band = 2.0;
    else if (r > 534.0 && r < 650.0) band = 3.0; else if (r > 674.0 && r < 810.0) band = 4.0; else if (r > 834.0 && r < 940.0) band = 5.0;
    float sector = floor(mod(a, 6.28318531) / 6.28318531 * 16.0);
    if (band >= 0.0 && mod(band * 5.0 + sector * 3.0, 11.0) < 0.5) { c = grass; rough = 0.95; }
    // the garden ring round the square, with a winding path
    // the holy garden's meadow: lush, bright grass, with darker and lighter drifts
    vec3 meadow = mix(vec3(0.07, 0.2, 0.035), vec3(0.2, 0.38, 0.07), grain) * (0.82 + 0.36 * gN(p * 0.06));
    meadow = mix(meadow, vec3(0.26, 0.4, 0.09), smoothstep(0.62, 0.8, gN(p * 0.021 + 7.0)) * 0.6);
    if (r > 152.0 && r < 197.0) {
      c = meadow; rough = 0.95;
      float path = gBand(r - 174.0 - sin(a * 14.0) * 7.0, 2.4);
      c = mix(c, vec3(0.56, 0.5, 0.41) * (0.9 + 0.2 * grain), path); rough = mix(rough, 0.7, path);
    }
    // the great square
    if (r <= 152.0) {
      vec2 b = gSlab(p, vec2(4.5, 4.5));
      c = vec3(0.34, 0.275, 0.205) * (0.82 + 0.34 * b.y) * (1.0 - 0.42 * b.x); rough = 0.4;
      float inlay = max(max(gBand(r - 78.0, 0.3), gBand(r - 112.0, 0.45)), gBand(r - 150.0, 0.7));
      inlay = max(inlay, gBand(r * sin(a * 8.0) / 8.0, 0.12) * step(78.0, r));
      c = mix(c, gold * 0.7, inlay); rough = mix(rough, 0.25, inlay); glow += gold * inlay * (0.06 + 1.1 * lit);
      // beyond the paving round the temple the square is meadow, crossed by two stone walks edged in gold
      float lawn = smoothstep(72.0, 77.0, max(abs(p.x), abs(p.y)));
      if (lawn > 0.0) {
        float walk = max(gBand(r - 112.0, 2.6), gBand(r - 150.0, 2.3));
        float rim = max(gBand(abs(r - 112.0) - 2.7, 0.22), gBand(abs(r - 150.0) - 2.4, 0.22));
        vec3 m = mix(meadow, vec3(0.56, 0.5, 0.41) * (0.9 + 0.2 * grain), walk);
        m = mix(m, gold * 0.75, rim);
        c = mix(c, m, lawn); rough = mix(rough, mix(0.95, 0.65, walk), lawn);
        glow = mix(glow, gold * rim * (0.06 + 1.1 * lit), lawn);
      }
    }
    // ring roads and avenues
    float ringD = 1e5;
    ringD = min(ringD, abs(r - 206.0)); ringD = min(ringD, abs(r - 302.0)); ringD = min(ringD, abs(r - 402.0)); ringD = min(ringD, abs(r - 522.0));
    ringD = min(ringD, abs(r - 662.0)); ringD = min(ringD, abs(r - 822.0)); ringD = min(ringD, abs(r - 956.0));
    float aveD = r > 197.0 ? abs(r * sin(a * 4.0) * 0.25) : 1e5;
    float road = max(gBand(ringD, 7.5), gBand(aveD, 9.0));
    if (road > 0.0) {
      vec3 deck = vec3(0.05, 0.058, 0.074) * (0.85 + 0.3 * grain);
      float edge = max(gBand(ringD - 6.8, 0.16) * (1.0 - gBand(aveD, 9.0)), gBand(aveD - 8.2, 0.16) * (1.0 - gBand(ringD, 7.5)));
      float mid = max(gBand(ringD, 0.18) * (1.0 - gBand(aveD, 9.0)), gBand(aveD, 0.22) * (1.0 - gBand(ringD, 7.5)));
      deck = mix(deck, vec3(0.5, 0.58, 0.66), edge); deck = mix(deck, cyan * 0.6, mid);
      c = mix(c, deck, road); rough = mix(rough, 0.38, road);
      glow += (cyan * mid * (0.15 + 1.5 * lit) + vec3(0.7, 0.85, 1.0) * edge * 0.55 * lit) * road;
    }
    // the processional way
    if (abs(p.x) < 15.5 && p.y > 0.0 && p.y < 346.0) {
      vec2 b = gSlab(p, vec2(3.0, 3.0));
      c = vec3(0.3, 0.235, 0.18) * (0.8 + 0.4 * b.y) * (1.0 - 0.45 * b.x); rough = 0.58;
      float line = max(gBand(abs(p.x) - 13.8, 0.24), gBand(p.x, 0.12));
      c = mix(c, gold * 0.75, line); glow = gold * line * (0.12 + 1.5 * lit);
    }
    // the river's green banks and walk
    float bank = abs(p.y - riverZ(p.x));
    if (bank < 54.0) {
      float walk = gBand(bank - 48.0, 4.5);
      vec3 shore = mix(grass, vec3(0.2, 0.16, 0.12), 1.0 - smoothstep(24.0, 33.0, bank));
      c = mix(shore, c, smoothstep(44.0, 54.0, bank)); c = mix(c, vec3(0.46, 0.43, 0.38), walk); rough = mix(0.92, 0.6, walk);
      glow = vec3(1.0, 0.75, 0.45) * gBand(bank - 43.8, 0.16) * (0.05 + 1.2 * lit);
    }
    // open land beyond the city
    float out_ = smoothstep(962.0, 990.0, r);
    col = mix(c, wild, out_); rough = mix(rough, 1.0, out_); glow *= 1.0 - out_;
  }`;

// one wall of a name plate
const plate = (text) => canvasTexture(512, (x, n) => {
  const w = 10, h = 2.2;
  x.fillStyle = '#0d111c'; x.fillRect(0, 0, n, n);
  x.fillStyle = '#ffe0ae'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.save(); x.scale(1, w / h); x.font = '600 40px sans-serif';
  const out = [''];
  for (const word of text.split(' ')) { const t = (out[out.length - 1] + ' ' + word).trim(); if (x.measureText(t).width > n - 40 && out[out.length - 1]) out.push(word); else out[out.length - 1] = t; }
  out.forEach((line, k) => x.fillText(line, n / 2, (n * h) / w / 2 + (k - (out.length - 1) / 2) * 50));
  x.restore();
});

export function buildCapital({ sky }) {
  const at = site(), { group, walls, put, ticks } = at;
  const r = chance(211), G = shapes();
  const ivory = matte(0xf0e8d6, 0.55, 0.12), white = matte(0xe6eaf2, 0.35, 0.55), dark = matte(0x10141f, 0.28, 0.7);
  const gold = lamp(0xffc45a, 0.62, 2.1), cyan = lamp(0x74e4ff, 0.6, 2.2), warm = lamp(0xffe3b0, 0.55, 2.4);
  const solidMesh = (geo, mat, x, y, z, w, h, d, turn = 0) => put.add(geo, mat, x, y, z, w, h, d, turn);

  // ---------- land and river ----------
  const wild = new THREE.Color(), sand = new THREE.Color(0x8f705c), green = new THREE.Color(0x40583f), plum = new THREE.Color(0x543850), stone = new THREE.Color(0x66565e), snow = new THREE.Color(0xd2c8d6);
  terrain(group, groundMaterial('anu', PAVING, true), landHeight, (x, z, y, c) => {
    const patch = rough(x * 0.012 + 3, z * 0.012);
    c.copy(green).lerp(plum, soft(patch, 0.5, 0.68)).lerp(sand, soft(patch, 0.3, 0.12));
    c.lerp(stone, soft(y, 55, 150));
    c.lerp(snow, soft(y + (patch - 0.5) * 80, 230, 310));
    wild.copy(c);
  }, 5200, 380);
  const river = new THREE.PlaneGeometry(5200, 150, 520, 6);
  river.rotateX(-Math.PI / 2);
  const rp = river.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i); rp.setZ(i, rp.getZ(i) * 0.62 + riverZ(x)); rp.setY(i, -1.4); }
  water(group, river, sky, { glow: [0.02, 0.2, 0.22] });
  for (const b of BRIDGES) {
    const along = (d, side) => [b.x + Math.sin(b.a) * d + Math.cos(b.a) * side, b.z + Math.cos(b.a) * d - Math.sin(b.a) * side];
    solidMesh(BOX, ivory, b.x, -0.75, b.z, 17, 1.05, 136, b.a);
    for (const s of [-1, 1]) {
      solidMesh(BOX, white, ...(([x, z]) => [x, 0.3, z])(along(0, s * 8.2)), 0.35, 1.0, 132, b.a);
      solidMesh(BOX, cyan, ...(([x, z]) => [x, 1.3, z])(along(0, s * 8.2)), 0.18, 0.14, 132, b.a);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(46, 0.8, 10, 80, Math.PI), white);
    arch.position.set(b.x, -4, b.z); arch.rotation.y = b.a + Math.PI / 2;
    for (const s of [-1, 1]) { const m = arch.clone(); m.position.x += Math.cos(b.a) * s * 9.4; m.position.z -= Math.sin(b.a) * s * 9.4; m.scale.y = 0.42; m.castShadow = true; group.add(m); }
  }

  // ---------- the temple of light ----------
  const half = []; let level = 0;
  WIDTHS.forEach((w, i) => {
    const base = w * S, topW = (w - HEIGHTS[i] * 0.28) * S, h = HEIGHTS[i] * S;
    half.push(topW / 2);
    const mesh = new THREE.Mesh(tower({ n: 40, segs: 96, shape: (t) => lerp(1, topW / base, t) }), sacredWall('brick'));
    mesh.position.y = level; mesh.scale.set(base, h, base);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    level += h;
    const edge = topW / 2 - 0.3;
    for (const s of [-1, 1]) {
      solidMesh(BOX, gold, 0, level, s * edge, topW, 0.22, 0.42);
      solidMesh(BOX, gold, s * edge, level, 0, 0.42, 0.22, topW);
      for (const q of [-1, 1]) { // a crystal pillar at every corner
        solidMesh(G.needle, white, s * (edge - 1.3), level, q * (edge - 1.3), 1.9, 8 - i, 1.9);
        solidMesh(BALL, warm, s * (edge - 1.3), level + 8.3 - i, q * (edge - 1.3), 0.7, 0.7, 0.7);
        walls.round(s * (edge - 1.3), q * (edge - 1.3), 1);
      }
    }
  });
  const top = level; // 79.2 m
  // hanging gardens round the rim of each terrace
  const rimGardens = [];
  let y = 0;
  WIDTHS.forEach((w, i) => {
    y += HEIGHTS[i] * S;
    const e = half[i] - 1.9;
    for (let k = -e + 4; k <= e - 4; k += 3.6) {
      if (Math.abs(k) > 13) rimGardens.push([k, y, e, 0.75 + r() * 0.5]);
      rimGardens.push([k, y, -e, 0.75 + r() * 0.5], [e, y, k, 0.75 + r() * 0.5], [-e, y, k, 0.75 + r() * 0.5]);
    }
  });
  trees(group, rimGardens, 'bush', [0x5f9a3c, 0x78ac44, 0x4a8446, 0xc9689a]);

  // stairs of white stone, matching the floor you walk on
  const stair = matte(0xf4ecda, 0.6, 0.05), rise = HEIGHTS[0] * S;
  for (let k = 0; k < 56; k++) { // the great front stair
    const dz = 63 / 56, z = 117 - (k + 0.5) * dz;
    solidMesh(BOX, stair, 0, 0, z, 15.6, ((k + 0.5) / 56) * rise, dz);
    if (k % 4 === 0) solidMesh(BOX, gold, 0, ((k + 0.5) / 56) * rise, z + dz * 0.45, 15.6, 0.07, 0.12);
    for (const s of [-1, 1]) { // the side stairs along the front wall
      const dx = 48.6 / 56, x = 58.8 - (k + 0.5) * dx, au = x / S;
      const h = THREE.MathUtils.clamp((0.98 - au) / 0.81, 0, 1) * rise;
      if (h > 0.05) solidMesh(BOX, stair, s * x, 0, 60.45, dx, h, 14.7);
    }
  }
  const slope = Math.atan2(rise, 63);
  for (const s of [-1, 1]) {
    solidMesh(BOX, stair, s * 9, 0, 60.4, 2.5, rise, 14.8);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, Math.hypot(63, rise)), gold);
    rail.position.set(s * 8.1, rise / 2 + 0.55, 85.5); rail.rotation.x = slope; group.add(rail);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, Math.hypot(63, rise)), ivory);
    cheek.position.set(s * 8.1, rise / 2 - 0.2, 85.5); cheek.rotation.x = slope; cheek.castShadow = true; group.add(cheek);
  }
  let zFrom = 0.82, hFrom = HEIGHTS[0];
  for (let i = 1; i < WIDTHS.length; i++) { // the upper stairs
    const zTo = WIDTHS[i] / 2 - HEIGHTS[i] * 0.14, hTo = hFrom + HEIGHTS[i], n = 26, dz = ((zFrom - zTo) * S) / n;
    for (let k = 0; k < n; k++) solidMesh(BOX, stair, 0, hFrom * S, zFrom * S - (k + 0.5) * dz, 11.4, ((k + 0.5) / n) * HEIGHTS[i] * S, dz);
    zFrom = zTo - 0.06; hFrom = hTo;
  }
  // water falling from the first terrace into clear pools with koi
  const falls = fallMaterial(), fall = falls.material, pools = [], sprays = [];
  const foot = (WIDTHS[0] * S) / 2, lip = half[0];
  const sheet = (x0, z0, x1, z1, yaw) => { // a falling sheet from the lip (x1, z1) to the foot (x0, z0)
    const g = new THREE.PlaneGeometry(13, Math.hypot(foot - lip, rise));
    g.rotateX(-Math.atan2(foot - lip, rise));
    const m = new THREE.Mesh(g, fall);
    m.position.set((x0 + x1) / 2, rise / 2, (z0 + z1) / 2); m.rotation.y = yaw; group.add(m);
  };
  const pool = (x, z, w, d, ring = null, koi = 5) => {
    pools.push({ x, z, w, d, ring, koi });
    for (const s of [-1, 1]) { solidMesh(BOX, ivory, x, 0, z + s * (d / 2 + 0.3), w + 1.2, 0.55, 0.6); solidMesh(BOX, ivory, x + s * (w / 2 + 0.3), 0, z, 0.6, 0.55, d); }
    walls.box(x, z, w / 2 + 0.6, d / 2 + 0.6);
  };
  for (const s of [-1, 1]) {
    for (const z of [-24, 24]) {
      sheet(s * (foot + 0.35), z, s * (lip + 0.35), z, s * Math.PI / 2); pool(s * (foot + 6.2), z, 9, 17, [s * (foot + 1.4), z]);
      sprays.push([s * (foot + 1.2), z, [0, 1], [s, 0]]);
    }
    sheet(s * 24, -(foot + 0.35), s * 24, -(lip + 0.35), Math.PI); pool(s * 24, -(foot + 6.2), 17, 9, [s * 24, -(foot + 1.4)]);
    sprays.push([s * 24, -(foot + 1.2), [1, 0], [0, -1]]);
  }
  // reflecting pools with fountains before the temple
  const jets = [];
  const spray = new THREE.MeshBasicMaterial({ color: 0xcdeeff, transparent: true, opacity: 0.34, depthWrite: false });
  for (const s of [-1, 1]) {
    pool(s * 53, 109, 24, 34, null, 18);
    for (let i = 0; i < 4; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.55, 1, 8, 1, true).translate(0, 0.5, 0), spray); j.position.set(s * 53, 0.3, 97 + i * 8); group.add(j); jets.push(j); }
  }
  const swimKoi = buildWaters(group, sky, pools, sprays);
  // the shrine: the house of the god on the summit, glazed lapis blue with golden buttresses, as the old writers
  // describe the high temple of Babylon; a golden door of light, and the horns of holiness on its corners
  const shrine = new THREE.Mesh(tower({ n: 40, segs: 96 }), sacredWall('shrine'));
  shrine.position.y = top; shrine.scale.set(22, 11, 18); shrine.castShadow = shrine.receiveShadow = true;
  const fineGold = new THREE.MeshStandardMaterial({ color: 0xffc860, metalness: 1, roughness: 0.28, emissive: 0xff9a2a, emissiveIntensity: 0.12 });
  solidMesh(BOX, fineGold, 0, top + 11, 0, 22.6, 0.7, 18.6); // a golden cornice
  solidMesh(BOX, fineGold, 0, top + 11.7, 0, 20.4, 0.5, 16.4);
  const hornGeo = new THREE.ConeGeometry(0.55, 4.2, 12).translate(0, 2.1, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, fineGold);
    horn.position.set(sx * 10.3 + side * 0.9 * sx, top + 12.2, sz * 8.3);
    horn.rotation.z = -sx * side * 0.42; horn.rotation.x = sz * 0.12; horn.castShadow = true; group.add(horn);
  }
  // the door: a tall arch of warm light in the front wall, framed in gold
  const door = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.4), lamp(0xffe2a0, 1.6, 2.6));
  door.position.set(0, top + 3.2, 9.04); group.add(door);
  const arch = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24, 0, Math.PI), lamp(0xffe2a0, 1.6, 2.6));
  arch.position.set(0, top + 6.4, 9.04); group.add(arch);
  solidMesh(BOX, fineGold, -2.15, top, 9.05, 0.5, 6.6, 0.3); solidMesh(BOX, fineGold, 2.15, top, 9.05, 0.5, 6.6, 0.3);
  const archFrame = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.25, 8, 24, Math.PI), fineGold);
  archFrame.position.set(0, top + 6.4, 9.05); group.add(archFrame);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(4.2, 2), lamp(0xfff0c8, 1.7, 3.4));
  core.position.y = top + 28;
  const gyro = [7.5, 9.6, 11.8].map((rad, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.28, 8, 96), i % 2 ? cyan : gold); m.position.y = top + 28; group.add(m); return m; });
  const halos = [[40, top + 19, 0.5, gold], [27, top + 46, 0.4, cyan]].map(([rad, h, tube, mat]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, tube, 8, 160), mat); m.position.y = h; m.rotation.x = Math.PI / 2; group.add(m); return m; });
  const emblem = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.3, 0.75), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  emblem.scale.setScalar(58); emblem.position.y = top + 66;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.8, 1100, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.05, 0.6), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.y = top + 580;
  const glow = halo(group, 0, top + 28, 0, 52, 0xffd28a, 0.6);
  group.add(shrine, core, emblem, beam);
  const lights = [[0, 16, 132], [-80, 40, 40], [80, 40, 40]].map(([x, h, z]) => { const l = new THREE.PointLight(0xffb060, 0, 190, 1.3); l.position.set(x, h, z); group.add(l); return l; });

  // ---------- the museum walk ----------
  const pylon = (x, z, h = 4.4) => {
    const base = templeFloor(x, z);
    solidMesh(G.taper, ivory, x, base, z, 0.62, h, 0.62);
    solidMesh(BALL, warm, x, base + h + 0.25, z, 0.8, 0.8, 0.8);
    walls.round(x, z, 0.6);
  };
  // the picture tablets stand along both sides of the processional way, turned to meet the visitor walking up it
  const tabletAt = (i) => { const side = i % 2 ? -1 : 1, first = i < 2; return { side, x: side * (first ? 31 : 29), z: first ? 220 : 204 - Math.floor(i / 2) * 34, turn: -side * (first ? 0.8 : 0.95) }; };
  const tablets = [];
  GALLERY.forEach((item, i) => {
    const t = tabletAt(i), g = new THREE.Group();
    g.position.set(t.x, 0, t.z); g.rotation.y = t.turn;
    const slab = new THREE.Mesh(BOX, dark);
    slab.scale.set(11.6, 12.6, 0.9); slab.castShadow = slab.receiveShadow = true;
    const pictureMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.85, 0.85), fog: false });
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pictureMat);
    picture.position.set(0, 7.1, 0.48); picture.scale.set(10, 8.6, 1);
    pictureMat.map = plate(item.title);
    const name = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.2), new THREE.MeshBasicMaterial({ map: plate(item.title), fog: false }));
    name.position.set(0, 1.5, 0.48);
    for (const [x, py, w, h] of [[0, 12.5, 11.7, 0.14], [0, 0.05, 11.7, 0.14], [-5.82, 0, 0.14, 12.6], [5.82, 0, 0.14, 12.6]]) { const edge = new THREE.Mesh(BOX, gold); edge.position.set(x, py, 0.42); edge.scale.set(w, h, 0.14); g.add(edge); }
    new THREE.TextureLoader().load(`textures/gallery/${item.id}.jpg`, (tex) => { // the real picture
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const shape = tex.image.width / tex.image.height, w = shape > 10 / 8.6 ? 10 : 8.6 * shape, h = w / shape;
      pictureMat.map = tex; pictureMat.needsUpdate = true; picture.scale.set(w, h, 1);
    }, undefined, () => {});
    picture.userData.item = slab.userData.item = i;
    g.add(slab, picture, name);
    group.add(g);
    tablets.push(picture, slab);
    walls.box(t.x, t.z, 6.3, 1.1, t.turn);
    pylon(t.x + t.side * Math.cos(t.turn) * 7.9, t.z - t.side * Math.sin(t.turn) * 7.9);
  });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) pylon(s * 17.5, 246 + i * 24);
  for (const s of [-1, 1]) pylon(s * 14, 121, 5);
  for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * TAU; if (Math.cos(a) < 0.93) pylon(Math.sin(a) * 132, Math.cos(a) * 132, 9); }

  // ---------- the city ----------
  const spire = { x: Math.sin(3.49) * 752, z: Math.cos(3.49) * 752 };
  const TINTS = [0xffffff, 0xfff0dc, 0xe2eeff, 0xeefff0].map((c) => new THREE.Color(c));
  const pickOne = (list) => list[Math.floor(r() * list.length)];
  const STYLE = [['ivory', 'garden', 'ivory', 'garden', 'glass'], ['garden', 'ivory', 'glass', 'glass', 'gold'], ['glass', 'glass', 'gold', 'garden', 'night'], ['glass', 'night', 'glass', 'gold', 'ivory'], ['ivory', 'glass', 'garden', 'night'], ['ivory', 'garden', 'glass']];
  const SHAPE = [['block', 'round', 'oval', 'block'], ['block', 'oval', 'vase', 'taper', 'round'], ['taper', 'twist', 'bullet', 'round', 'block', 'vase'], ['taper', 'twist', 'bullet', 'oval', 'block'], ['block', 'taper', 'round', 'bullet'], ['block', 'oval', 'round']];
  const TALL = [[20, 40], [30, 70], [48, 130], [75, 230], [55, 160], [28, 90]];
  const roofGardens = [], tallOnes = [];
  BANDS.forEach(([r0, r1], band) => {
    const rows = Math.max(1, Math.round((r1 - r0) / 42));
    for (let row = 0; row < rows; row++) {
      const rad = r0 + ((row + 0.5) * (r1 - r0)) / rows, n = Math.floor((TAU * rad) / 40);
      for (let i = 0; i < n; i++) {
        const a = ((i + (row % 2) * 0.5) / n) * TAU, x = Math.sin(a) * rad, z = Math.cos(a) * rad;
        const aveD = Math.abs((rad * Math.sin(a * 4)) / 4);
        if (aveD < 22 || (z > 0 && Math.abs(x) < 78 && rad < 440) || Math.abs(z - riverZ(x)) < 66) continue;
        if (Math.hypot(x - spire.x, z - spire.z) < 125) continue;
        if (parkBlock(band, Math.floor((((a % TAU) + TAU) % TAU) / TAU * SECTORS))) continue;
        if (r() < 0.07) continue;
        // the tallest towers gather behind the temple, so the view up the processional way has a skyline
        const behind = Math.max(0, Math.cos(a - 2.45)) ** 4 + Math.max(0, Math.cos(a - 3.9)) ** 4;
        let h = lerp(TALL[band][0], TALL[band][1], r() ** 1.6) * (0.75 + 0.6 * Math.min(1, behind));
        if (Math.cos(a) > 0.55) h *= 0.72;
        const slim = h > 120 ? 0.82 : 1, w = (18 + r() * 9) * slim, face = a + Math.PI;
        const look = pickOne(STYLE[band]), tint = pickOne(TINTS);
        if (band < 2 && r() < 0.24) { // a stepped house with gardens on every step
          let base = 0, size = w * 1.12;
          for (let k = 0; k < 3; k++) {
            const step = h * [0.45, 0.33, 0.22][k];
            at.build('block', 'garden', x, z, size, step, size, { y: base, turn: face, tint, solid: k === 0 });
            base += step;
            for (let q = 0; q < 8; q++) { const b = (q / 8) * TAU; roofGardens.push([x + Math.sin(b) * size * 0.43, base, z + Math.cos(b) * size * 0.43, 0.8 + r() * 0.5]); }
            size *= 0.7;
          }
          continue;
        }
        let shape = pickOne(SHAPE[band]);
        if (shape === 'twist' && h < 60) shape = 'block';
        const d = shape === 'twist' || shape === 'round' || shape === 'bullet' || shape === 'vase' ? w : w * (0.72 + r() * 0.34);
        at.build(shape, look, x, z, w, h, d, { turn: face, tint });
        if (h > 55 && r() < 0.55) at.build('block', 'ivory', x, z, w * 1.32, 7.2, d * 1.32, { turn: face });
        if (h > 150 && shape !== 'bullet' && shape !== 'vase') {
          const roofW = shape === 'taper' ? w * 0.54 : shape === 'twist' ? w * 0.82 : w;
          solidMesh(G.needle, white, x, h, z, Math.min(3, roofW * 0.2), h * 0.2, Math.min(3, roofW * 0.2));
          solidMesh(BALL, cyan, x, h * 1.2, z, 1.6, 1.6, 1.6);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(roofW * 0.62, 0.4, 6, 64).rotateX(Math.PI / 2), r() < 0.5 ? gold : cyan);
          ring.position.set(x, h * 0.93, z); group.add(ring);
        }
        if (h > 85) tallOnes.push([x, z, h, w]);
      }
    }
  });
  // glass bridges from tower to tower
  let bridges = 0;
  tallOnes.forEach(([x, z, h, w], i) => {
    if (bridges >= 34) return;
    const other = tallOnes.slice(i + 1).find(([x2, z2]) => { const d = Math.hypot(x2 - x, z2 - z); return d > 28 && d < 52; });
    if (!other) return;
    const [x2, z2, h2] = other, len = Math.hypot(x2 - x, z2 - z), high = Math.min(h, h2) * (0.42 + r() * 0.2);
    solidMesh(G.block, facade('glass'), (x + x2) / 2, high, (z + z2) / 2, len - w * 0.5, 3.9, 4.6, -Math.atan2(z2 - z, x2 - x));
    solidMesh(BOX, cyan, (x + x2) / 2, high - 0.2, (z + z2) / 2, len - w * 0.5, 0.18, 1.2, -Math.atan2(z2 - z, x2 - x));
    bridges++;
  });
  // the Anu Spire: one building that holds a town
  {
    const { x, z } = spire, narrow = (t) => (1 - 0.84 * t) * (1 + 0.07 * Math.sin(t * 40));
    const body = new THREE.Mesh(tower({ n: 2, rows: 90, segs: 72, shape: narrow }), facade('night'));
    body.position.set(x, 0, z); body.scale.set(140, 700, 140); body.castShadow = true; group.add(body);
    for (const t of [0.17, 0.33, 0.49, 0.65, 0.8]) {
      const rad = 70 * narrow(t) + 22, h = 700 * t;
      at.build('round', 'garden', x, z, rad * 2, 7.2, rad * 2, { y: h, solid: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad + 4, 1.3, 8, 120).rotateX(Math.PI / 2), t > 0.5 ? cyan : gold); ring.position.set(x, h + 3.6, z); group.add(ring);
      for (let q = 0; q < Math.floor(rad / 4); q++) { const b = (q / Math.floor(rad / 4)) * TAU; roofGardens.push([x + Math.sin(b) * rad * 0.86, h + 7.2, z + Math.cos(b) * rad * 0.86, 3]); }
    }
    for (let i = 0; i < 3; i++) { const b = (i / 3) * TAU + 0.4; at.build('needle', 'ivory', x + Math.sin(b) * 96, z + Math.cos(b) * 96, 30, 330, 30); }
    solidMesh(G.needle, white, x, 690, z, 9, 150, 9);
    halo(group, x, 842, z, 70, 0x9fe8ff, 0.9);
    walls.round(x, z, 74);
  }
  // the far skyline at the city's edge
  for (let i = 0; i < 260; i++) {
    const a = r() * TAU, rad = 990 + r() * 290, x = Math.sin(a) * rad, z = Math.cos(a) * rad;
    if (Math.abs(z - riverZ(x)) < 60 || Math.hypot(x - spire.x, z - spire.z) < 130) continue;
    const h = 30 + r() ** 2 * (Math.cos(a) < 0 ? 210 : 120), w = 20 + r() * 20;
    at.build(pickOne(['block', 'taper', 'round', 'bullet', 'oval']), pickOne(['glass', 'night', 'ivory', 'glass']), x, z, w, h + 6, w, { y: Math.min(landHeight(x, z), 30) - 6, turn: a, tint: pickOne(TINTS) });
  }
  trees(group, roofGardens, 'bush');

  // ---------- trees and gardens ----------
  const round = [], tall = [], blossom = [], fronds = [], holyRing = [];
  const clear = (x, z) => !walls.hit(x, z) && Math.abs(z - riverZ(x)) > 38 && !onBridge(x, z) && !inPool(x, z);
  for (let i = 0; i < 560; i++) { // the garden ring
    const a = r() * TAU, rad = 154 + r() * 41, x = Math.sin(a) * rad, z = Math.cos(a) * rad;
    if (Math.abs(rad - 174 - Math.sin(a * 14) * 7) < 5 || (z > 0 && Math.abs(x) < 46) || !clear(x, z)) continue;
    holyRing.push([x, z, r()]); // planted with the trees of the holy garden
  }
  for (let k = 0; k < 8; k++) { // along the avenues
    const a = (k / 8) * TAU;
    for (let d = 218; d < 945; d += 17) for (const s of [-1, 1]) {
      const x = Math.sin(a) * d + Math.cos(a) * s * 12.6, z = Math.cos(a) * d - Math.sin(a) * s * 12.6;
      if (RINGS.some((q) => Math.abs(Math.hypot(x, z) - q) < 10) || (k === 0 && d < 350) || !clear(x, z)) continue;
      tall.push([x, 0, z, 0.8]);
    }
  }
  BANDS.forEach(([r0, r1], band) => {
    for (let sector = 0; sector < SECTORS; sector++) {
      if (!parkBlock(band, sector)) continue;
      for (let i = 0; i < 70; i++) {
        const a = ((sector + r()) / SECTORS) * TAU, rad = r0 + r() * (r1 - r0), x = Math.sin(a) * rad, z = Math.cos(a) * rad;
        if (Math.abs((rad * Math.sin(a * 4)) / 4) < 13 || !clear(x, z)) continue;
        (r() < 0.14 ? blossom : round).push([x, 0, z, 0.8 + r() * 0.7]);
      }
    }
  });
  for (let i = 0; i < 260; i++) { const x = -940 + r() * 1880, z = riverZ(x) + (r() < 0.5 ? -1 : 1) * (55 + r() * 9); if (clear(x, z)) fronds.push([x, 0, z, 0.7 + r() * 0.5]); }
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) fronds.push([s * (37.5 + r() * 4), 0, 142 + i * 16 + r() * 4, 0.8 + r() * 0.3]);
  for (let i = 0; i < 380; i++) { const a = r() * TAU, d = 1000 + r() * 420, x = Math.sin(a) * d, z = Math.cos(a) * d; if (clear(x, z)) round.push([x, landHeight(x, z) - 0.4, z, 1.2 + r()]); }
  trees(group, round, 'round');
  trees(group, tall, 'tall');
  trees(group, blossom, 'round', [0xe58fb8, 0xf0a8c8, 0xc87fd8]);
  palms(group, fronds);
  for (const [x, , z] of [...round, ...tall, ...blossom, ...fronds]) walls.round(x, z, 0.55);

  // ---------- the Council of Anu sits in the holy court before the temple ----------
  buildCourt(at);
  // inside the gate: Dilmun, the holy garden
  const paradise = buildParadise(at, { templeFloor, top, ring: holyRing });
  const [near, far] = SEATS;
  [['enlil', 'Enlil', -near, []], ['anu', 'Anu', near, []], ['ninhursag', 'Ninhursag', -far, [-1]], ['enki', 'Enki', far, [1]]]
    .forEach(([id, name, x, sages]) => greatGod(at, id, name, x, ROW, 0, courtFloor(x, ROW), 1.7, sages));

  // ---------- life: trains, cabs and the gods in the streets ----------
  ticks.push(maglev(group, put, { r: 302, y: 19, trains: 3 }));
  ticks.push(traffic(group, [402, 522, 662].flatMap((q) => [
    { ring: [0, 0, q - 3.6], y: 0.95, n: Math.floor(q / 30), speed: 15, size: 0.75 },
    { ring: [0, 0, q + 3.6], y: 0.95, n: Math.floor(q / 30), speed: -15, size: 0.75 },
  ]), 0xffd9a0));
  ticks.push(traffic(group, [
    { ring: [0, 0, 254], y: 58, n: 18, speed: 28 }, { ring: [0, 0, 462], y: 122, n: 28, speed: -38 },
    { ring: [0, 0, 590], y: 205, n: 30, speed: 46 }, { ring: [0, 0, 744], y: 90, n: 30, speed: -40 },
    ...[1, 3, 5, 7].map((k, i) => { const a = (k / 8) * TAU; return { line: [Math.sin(a) * 210, 74 + i * 22, Math.cos(a) * 210, Math.sin(a) * 1100, 130 + i * 30, Math.cos(a) * 1100], n: 12, speed: i % 2 ? -44 : 44 }; }),
  ]));
  const walks = [];
  const walk = (x0, z0, x1, z1) => { for (let k = 0; k <= 6; k++) { const x = lerp(x0, x1, k / 6), z = lerp(z0, z1, k / 6); if (walls.hit(x, z) || templeFloor(x, z) > 0.1 || inPool(x, z) || inCourt(x, z) || (Math.abs(x) < 14 && z > 180 && z < 246)) return false; } walks.push([x0, z0, x1, z1, 0.08]); return true; };
  for (let i = 0; i < 400 && walks.length < 90; i++) { const a = r() * TAU, d = 80 + r() * 66, x = Math.sin(a) * d, z = Math.cos(a) * d, len = 10 + r() * 24; walk(x, z, x + Math.cos(a) * len, z - Math.sin(a) * len); }
  for (let i = 0; i < 80 && walks.length < 122; i++) { const x = -12 + r() * 24, z = 128 + r() * 190; walk(x, z, x + (r() - 0.5) * 3, z + 14 + r() * 26); }
  for (let i = 0; i < 200 && walks.length < 170; i++) { const a = r() * TAU, d = 215 + r() * 4, x = Math.sin(a) * d, z = Math.cos(a) * d; walk(x, z, x + Math.cos(a) * 18, z - Math.sin(a) * 18); }
  group.userData.blocked = walls.hit; // where nobody may step aside to
  ticks.push(people(group, walks));

  // ---------- the sky elevator on the horizon and starships ----------
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3, 3400, 6, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.76, 0.72), fog: false, transparent: true, opacity: 0.75 }));
  cable.position.set(1600, 1550, -1100); cable.rotation.z = -0.14;
  const climbers = Array.from({ length: 7 }, () => { const s = halo(group, 0, 0, 0, 16, 0xffdca0, 1); s.material.fog = false; return s; });
  group.add(cable);
  const ships = [['courier', 'violet', 26, 460, 300, 0.05], ['shuttle', 'cyan', 16, 340, 250, -0.07], ['freighter', 'gold', 55, 760, 420, 0.028], ['cruiser', 'cyan', 130, 1400, 760, 0.012], ['clipper', 'gold', 42, 980, 520, -0.019]].map(([cls, flame, size, rad, height, speed], i) => {
    const g = new THREE.Group();
    buildShip(g, cls, size, flame);
    group.add(g);
    return { g, rad, height, speed, ph: i * 1.31 };
  });

  buildUfos(at); // famous unidentified craft reported on Earth, flying over the city as a gallery

  ticks.push((t, dt) => {
    swimKoi(t);
    jets.forEach((j, i) => { j.scale.set(1, 3.2 + 1.8 * Math.sin(t * 1.7 + i * 0.9), 1); });
    core.rotation.y = t * 0.4;
    for (const w of ['brick', 'shrine']) sacredWall(w).userData.u.uHoly.value = paradise.k; // the holy light deepens the gold
    gyro.forEach((m, i) => { m.rotation.set(t * (0.31 + i * 0.12) + i, t * (0.22 - i * 0.05), i * 1.2); });
    halos.forEach((m, i) => { m.rotation.x = Math.PI / 2 + Math.sin(t * 0.21 + i * 2) * 0.07; m.rotation.y = Math.cos(t * 0.17 + i) * 0.07; });
    emblem.position.y = top + 66 + Math.sin(t * 0.7) * 1.6;
    glow.material.opacity = 0.45 + 0.1 * Math.sin(t * 1.3);
    climbers.forEach((s, i) => { const k = (t * 0.012 + i / climbers.length) % 1, h = k * 2900; s.position.set(1600 + Math.sin(0.14) * (h - 1550), h * Math.cos(0.14), -1100); });
    for (const sh of ships) {
      const a = sh.ph + t * sh.speed;
      sh.g.position.set(Math.cos(a) * sh.rad, sh.height + Math.sin(t * 0.3 + sh.ph) * 8, Math.sin(a) * sh.rad - 60);
      sh.g.lookAt(sh.g.position.x - Math.sin(a) * Math.sign(sh.speed), sh.g.position.y, sh.g.position.z + Math.cos(a) * Math.sign(sh.speed));
      animateShip(sh.g, t, dt);
    }
  });

  return at.done({
    limit: 1450,
    // facing the holy court; further back on a tall screen, so that the gods on both sides are in sight
    arrive: { x: 0, get z() { return innerHeight > innerWidth ? 238 : 216; }, yaw: 0, pitch: 0.22 },
    fog: [450, 3100],
    pickables: tablets,
    floor: (x, z) => {
      if (onBridge(x, z)) return 0.3;
      return Math.max(templeFloor(x, z), courtFloor(x, z), Math.hypot(x, z) > 960 ? landHeight(x, z) : 0);
    },
    blocked: (x, z) => (Math.abs(z - riverZ(x)) < 38 && !onBridge(x, z)) || walls.hit(x, z),
    holy: () => paradise.k,
    garden: { inside: inGarden, door: GATE_FRONT }, // walled: the gate is the only way in
    setMood: (mood) => {
      paradise.setMood(mood);
      falls.u.uBright.value = 0.12 + 0.88 * (1 - mood.stars * 0.9);
      spray.opacity = 0.34 - 0.2 * mood.stars;
      beam.material.opacity = 0.05 + 0.17 * mood.lamps;
      lights.forEach((l) => { l.intensity = 90 * Math.max(0, mood.lamps - 0.2); });
    },
  });
}
