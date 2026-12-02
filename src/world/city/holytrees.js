// The trees of the holy garden, after what the old texts describe:
// - blossom trees: a watered garden in flower, as Dilmun is pictured in the story of Enki and Ninhursag; wide, layered
//   crowns of leaves and white, pink and peach blossom on a curving trunk, some with golden fruit;
// - jewel trees: in the Epic of Gilgamesh (tablet IX) the garden of the gods has trees whose fruit is carnelian and
//   whose leaves are lapis lazuli; here pale gold trunks, blue leaves flecked with gold and red-orange gems;
// - date palms with hanging golden dates, the tree most often seen in the sacred trees of Mesopotamian art.
// Each kind is grown a few ways, then planted many times. The crowns sway gently in the wind.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, V, chance, city, SMALL, palms } from './kit.js';

// ---------- what the leaves look like: cards painted with leaves and flowers ----------
function card(paint) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  paint(x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function leaf(x, r, colors, vein) {
  const a = r() * TAU, d = Math.sqrt(r()) * 100, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
  x.save(); x.translate(px, py); x.rotate(r() * TAU);
  const g = x.createLinearGradient(-24, 0, 24, 0);
  g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1 + Math.floor(r() * (colors.length - 1))]);
  x.fillStyle = g;
  x.beginPath(); x.moveTo(-26, 0); x.quadraticCurveTo(0, -13, 26, 0); x.quadraticCurveTo(0, 13, -26, 0); x.fill();
  if (vein) { x.strokeStyle = vein; x.lineWidth = 1.6; x.beginPath(); x.moveTo(-22, 0); x.lineTo(22, 0); x.stroke(); }
  x.restore();
}
const blossomCard = () => card((x) => {
  const r = chance(31);
  for (let i = 0; i < 30; i++) leaf(x, r, ['#3f7e2a', '#7cb84a', '#a6d062', '#5e9c3a']);
  for (let i = 0; i < 22; i++) { // five-petalled flowers, white so that each tree can tint them
    const a = r() * TAU, d = Math.sqrt(r()) * 104, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, s = 0.8 + r() * 0.6;
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * TAU + a;
      x.fillStyle = k % 2 ? '#ffffff' : '#fff4f6';
      x.beginPath(); x.ellipse(px + Math.cos(b) * 7 * s, py + Math.sin(b) * 7 * s, 7 * s, 5 * s, b, 0, TAU); x.fill();
    }
    x.fillStyle = '#ffd24a'; x.beginPath(); x.arc(px, py, 3 * s, 0, TAU); x.fill();
  }
});
const lapisCard = () => card((x) => {
  const r = chance(47);
  for (let i = 0; i < 34; i++) leaf(x, r, ['#0b2276', '#2a56e0', '#1a3cb0', '#4a7cff'], 'rgba(242,201,76,0.85)');
  for (let i = 0; i < 70; i++) { x.fillStyle = 'rgba(255,214,110,0.95)'; const a = r() * TAU, d = Math.sqrt(r()) * 100; x.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2, 2); }
});

// crowns so full of blossom that hardly a leaf shows, like a cherry or almond in spring (white, so it can be tinted)
const bloomCard = () => card((x) => {
  const r = chance(53);
  for (let i = 0; i < 9; i++) leaf(x, r, ['#3d7a2c', '#6aa444']);
  for (let i = 0; i < 60; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 108, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, s = 0.65 + r() * 0.7;
    const shade = ['#ffffff', '#fff2f6', '#ffe4ee', '#fbd8e6'][Math.floor(r() * 4)];
    for (let k = 0; k < 5; k++) { const b = (k / 5) * TAU + a; x.fillStyle = shade; x.beginPath(); x.ellipse(px + Math.cos(b) * 6.5 * s, py + Math.sin(b) * 6.5 * s, 6.5 * s, 5 * s, b, 0, TAU); x.fill(); }
    x.fillStyle = '#ffcf6a'; x.beginPath(); x.arc(px, py, 2.2 * s, 0, TAU); x.fill();
  }
});
// the close, dark sprays of a cypress
const cypressCard = () => card((x) => {
  const r = chance(61);
  x.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 100, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d, b = r() * TAU, len = 10 + r() * 16;
    x.strokeStyle = ['#1c4a1e', '#285e26', '#357030', '#1f5426'][Math.floor(r() * 4)]; x.lineWidth = 6 + r() * 5;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * len, py + Math.sin(b) * len); x.stroke();
  }
});

// ---------- growing one tree ----------
// a tapering limb along a curve
function limb(points, r0, r1, radial = 7, segs = 10) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false), p = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    const rad = (r0 + (r1 - r0) * (i / segs)) * (i === 0 ? 1.35 : 1);
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * rad, c.y + (p.getY(k) - c.y) * rad, c.z + (p.getZ(k) - c.z) * rad); }
  }
  g.computeVertexNormals();
  return g;
}

const strip = (list) => list.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; });

// returns geometries for the wood, the leaf cards, the dark heart of each clump (so no sky shows through) and the fruit
function grow(seed, { height, spread, branches, clump, cards, upright = 1, fruit = 0, fruitSize = 0.16, girth = 0.34, twist = 0 }) {
  const r = chance(seed);
  const lx = (r() - 0.5) * 0.7, lz = (r() - 0.5) * 0.7, top = V(lx, height, lz);
  const bend = [0.25, 0.5, 0.75].map((t, i) => V(lx * t + Math.cos(i * 2.1 + seed) * twist, height * t, lz * t + Math.sin(i * 2.1 + seed) * twist));
  const wood = [limb([V(0, 0, 0), ...bend, top], girth, girth * 0.55, 9, 14)];
  const tips = [];
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * TAU + r() * 0.7, out = spread * (0.7 + 0.35 * r()), rise = (1.2 + r() * 1.3) * upright;
    const end = V(lx + Math.cos(a) * out, height + rise, lz + Math.sin(a) * out);
    const mid = top.clone().lerp(end, 0.5); mid.y += 0.35 * upright;
    wood.push(limb([top.clone(), mid, end], 0.18, 0.07, 6, 8));
    tips.push([end, clump * (0.85 + 0.3 * r())]);
  }
  tips.push([V(lx, height + (2.2 + r()) * upright, lz), clump * 1.1]);

  const cardsGeo = [], hearts = [], gems = [];
  const plane = new THREE.PlaneGeometry(1, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), z = V(0, 0, 1);
  for (const [tip, R] of tips) {
    const c = tip.clone(); c.y += R * 0.3;
    const heart = new THREE.SphereGeometry(R * 0.72, 10, 8); heart.scale(1, 0.72, 1); heart.translate(c.x, c.y, c.z); hearts.push(heart);
    for (let i = 0; i < cards; i++) {
      const d = V(r() * 2 - 1, r() * 1.7 - 0.6, r() * 2 - 1).normalize();
      const at = c.clone().add(d.clone().multiply(V(R, R * 0.72, R)).multiplyScalar(0.62 + 0.42 * r()));
      const size = 1.35 + r() * 0.6;
      q.setFromUnitVectors(z, d); roll.setFromAxisAngle(z, r() * TAU); q.multiply(roll);
      m.compose(at, q, V(size, size, size));
      const g = plane.clone().applyMatrix4(m), n = g.attributes.normal, soft = d.clone().lerp(V(0, 1, 0), 0.35).normalize();
      for (let k = 0; k < n.count; k++) n.setXYZ(k, soft.x, soft.y, soft.z); // lit like a soft round crown, not flat cards
      cardsGeo.push(g);
    }
    for (let i = 0; i < fruit; i++) {
      const d = V(r() * 2 - 1, -0.15 - r() * 0.6, r() * 2 - 1).normalize();
      const g = new THREE.IcosahedronGeometry(fruitSize * (0.8 + 0.4 * r()), 1);
      g.scale(1, 1.15, 1);
      g.translate(c.x + d.x * R * 0.85, c.y + d.y * R * 0.6, c.z + d.z * R * 0.85);
      gems.push(g);
    }
  }
  return {
    wood: mergeGeometries(strip(wood)),
    leaves: mergeGeometries(strip(cardsGeo)),
    heart: mergeGeometries(strip(hearts)),
    fruit: gems.length ? mergeGeometries(strip(gems)) : null,
  };
}

// a tall, slim cypress: a column of dark sprays round a dark heart
function cypress(seed, { height = 11, width = 1.35, cards = 140 }) {
  const r = chance(seed);
  const prof = (t) => width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.97)), 0.75) * (1 - t * 0.3);
  const line = []; for (let i = 0; i <= 18; i++) { const t = i / 18; line.push(new THREE.Vector2(Math.max(0.01, prof(t) * 0.8), 0.9 + t * (height - 0.9))); }
  const plane = new THREE.PlaneGeometry(1, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), z = V(0, 0, 1), list = [];
  for (let i = 0; i < cards; i++) {
    const t = r(), a = r() * TAU, rad = prof(t) * (0.8 + 0.3 * r()), d = V(Math.cos(a), 0.2, Math.sin(a)).normalize();
    q.setFromUnitVectors(z, d); roll.setFromAxisAngle(z, r() * TAU); q.multiply(roll);
    const size = 0.9 + r() * 0.5;
    const g = plane.clone().applyMatrix4(m.compose(V(Math.cos(a) * rad, 0.9 + t * (height - 0.9), Math.sin(a) * rad), q, V(size, size * 1.3, size))), n = g.attributes.normal;
    for (let k = 0; k < n.count; k++) n.setXYZ(k, d.x, d.y, d.z);
    list.push(g);
  }
  return { wood: mergeGeometries(strip([limb([V(0, 0, 0), V(0, 0.6, 0), V(0, 1.4, 0)], 0.2, 0.15, 6, 3)])), heart: mergeGeometries(strip([new THREE.LatheGeometry(line, 10)])), leaves: mergeGeometries(strip(list)), fruit: null };
}

// the crowns sway a little, each tree in its own time
function sway(mat, amount = 0.03) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = city.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 tp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
        vec2 tp = vec2(0.0);
      #endif
      float bend = max(transformed.y - 2.5, 0.0) * ${amount.toFixed(3)};
      transformed.x += sin(uTime * 1.1 + tp.x * 0.37 + transformed.y * 0.5) * bend;
      transformed.z += cos(uTime * 0.85 + tp.y * 0.31 + transformed.x * 0.5) * bend;`);
  };
  mat.customProgramCacheKey = () => 'sway' + amount;
  return mat;
}

// ---------- planting ----------
// spots: [x, z, size, tint]; plants every variety of a kind among the spots
function plant(group, spots, forms, mats) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), r = chance(spots.length + 5), c = new THREE.Color();
  const placed = spots.map(([x, z, k]) => m4.compose(V(x, 0, z), q.setFromAxisAngle(up, r() * TAU), V(k, k * (0.92 + 0.16 * r()), k)).clone());
  forms.forEach((form, v) => {
    const mine = spots.map((s, i) => [s[3], placed[i]]).filter((_, i) => i % forms.length === v);
    if (!mine.length) return;
    for (const part of ['wood', 'heart', 'leaves', 'fruit']) {
      if (!form[part]) continue;
      const mesh = new THREE.InstancedMesh(form[part], mats[part], mine.length);
      mine.forEach(([tint, mx], i) => {
        mesh.setMatrixAt(i, mx);
        if (part === 'leaves' && tint !== undefined) mesh.setColorAt(i, c.set(tint));
      });
      mesh.castShadow = part === 'wood' || part === 'heart';
      mesh.receiveShadow = part !== 'leaves';
      group.add(mesh);
    }
  });
}

// cherries: pink blossom trees; leafy: green trees in flower; grand: a few great old trees; cypresses: tall and slim
export function plantHolyTrees(group, { cherries, leafy, grand, cypresses, jewels, dates }) {
  const few = SMALL ? 0.6 : 1, n = (k) => Math.round(k * few);
  const glowing = [];
  const leafMat = (map, rough = 0.8, glow = 0.05, night = 0.3, amount) => { const m = sway(new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: rough, emissive: 0xffffff, emissiveIntensity: glow }), amount); m.emissiveMap = map; glowing.push([m, glow, night]); return m; };
  const goldFruit = sway(new THREE.MeshStandardMaterial({ color: 0xf0b040, metalness: 0.55, roughness: 0.3, emissive: 0xff9a20, emissiveIntensity: 0.3 }));
  glowing.push([goldFruit, 0.25, 0.9]);
  const bark = new THREE.MeshStandardMaterial({ color: 0x6a4e3c, roughness: 0.9 });
  const green = sway(new THREE.MeshStandardMaterial({ color: 0x35682a, roughness: 1 }));
  const blush = sway(new THREE.MeshStandardMaterial({ color: 0xb8708a, roughness: 1 }));
  const leafyLeaves = leafMat(blossomCard());
  // pink blossom trees, crowns full of flowers
  plant(group, cherries, [
    grow(31, { height: 3.0, spread: 3.4, branches: 5, clump: 2.2, cards: n(70), twist: 0.35 }),
    grow(32, { height: 2.6, spread: 3.9, branches: 6, clump: 2.0, cards: n(66), upright: 0.8, twist: 0.5 }),
    grow(33, { height: 3.4, spread: 2.9, branches: 4, clump: 2.4, cards: n(74), upright: 1.15, twist: 0.3 }),
  ], { wood: bark, heart: blush, leaves: leafMat(bloomCard(), 0.75, 0.07, 0.35), fruit: goldFruit });
  // green trees in flower, some with golden fruit
  plant(group, leafy, [
    grow(11, { height: 3.2, spread: 3.1, branches: 4, clump: 2.2, cards: n(64), twist: 0.3 }),
    grow(12, { height: 2.7, spread: 3.6, branches: 5, clump: 2.0, cards: n(60), upright: 0.8, fruit: 5, twist: 0.45 }),
    grow(13, { height: 3.6, spread: 2.6, branches: 3, clump: 2.4, cards: n(66), upright: 1.2 }),
    grow(14, { height: 3.0, spread: 3.3, branches: 4, clump: 2.1, cards: n(64), fruit: 4, twist: 0.4 }),
  ], { wood: bark, heart: green, leaves: leafyLeaves, fruit: goldFruit });
  // great old trees with thick, turning trunks and broad crowns
  plant(group, grand, [
    grow(41, { height: 4.6, spread: 4.8, branches: 6, clump: 2.9, cards: n(110), girth: 0.75, twist: 0.9, upright: 1.1, fruit: 6 }),
    grow(42, { height: 5.2, spread: 4.2, branches: 7, clump: 2.7, cards: n(110), girth: 0.7, twist: 1.1, upright: 1.2 }),
  ], { wood: bark, heart: green, leaves: leafyLeaves, fruit: goldFruit });
  // cypresses, standing round the garden like a green wall
  plant(group, cypresses, [cypress(51, { cards: n(150) }), cypress(52, { height: 12.5, width: 1.25, cards: n(160) }), cypress(53, { height: 9.5, width: 1.45, cards: n(140) })],
    { wood: bark, heart: sway(new THREE.MeshStandardMaterial({ color: 0x1a3e1a, roughness: 1 }), 0.02), leaves: leafMat(cypressCard(), 0.9, 0.02, 0.15, 0.02) });

  // jewel trees: lapis leaves and carnelian fruit on pale gold wood
  const lapis = sway(new THREE.MeshStandardMaterial({ map: lapisCard(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.12 }), 0.02);
  lapis.emissiveMap = lapis.map; glowing.push([lapis, 0.12, 0.6]);
  const carnelian = sway(new THREE.MeshStandardMaterial({ color: 0xd8461c, metalness: 0.25, roughness: 0.12, emissive: 0xff4a14, emissiveIntensity: 0.4, flatShading: true }), 0.02);
  glowing.push([carnelian, 0.4, 1.4]);
  plant(group, jewels, [
    grow(21, { height: 3.4, spread: 2.4, branches: 5, clump: 1.9, cards: Math.round(50 * few), upright: 1.3, fruit: 9, fruitSize: 0.13 }),
    grow(22, { height: 3.0, spread: 2.8, branches: 4, clump: 2.0, cards: Math.round(50 * few), upright: 1.1, fruit: 8, fruitSize: 0.13 }),
  ], {
    wood: new THREE.MeshStandardMaterial({ color: 0xe8d29a, metalness: 0.7, roughness: 0.3, emissive: 0x3a2a08 }),
    heart: sway(new THREE.MeshStandardMaterial({ color: 0x0c1c5a, roughness: 0.6, metalness: 0.3 }), 0.02),
    leaves: lapis, fruit: carnelian,
  });

  // date palms with golden dates; palms() turns each tree the same way it is turned here
  palms(group, dates.map(([x, z, k]) => [x, 0, z, k]));
  const turn = chance(dates.length), dateGeo = new THREE.SphereGeometry(0.11, 6, 5).scale(1, 1.4, 1);
  const dateMat = new THREE.MeshStandardMaterial({ color: 0xe8a030, metalness: 0.5, roughness: 0.35, emissive: 0xc06010, emissiveIntensity: 0.3 });
  glowing.push([dateMat, 0.3, 1.0]);
  const perTree = 3 * 26, bunch = new THREE.InstancedMesh(dateGeo, dateMat, dates.length * perTree);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), r = chance(9);
  let at = 0;
  for (const [x, z, k] of dates) {
    const yaw = turn() * TAU;
    q.setFromAxisAngle(up, yaw);
    const crown = V(1.3, 9.55, 0).applyQuaternion(q).multiplyScalar(k).add(V(x, 0, z));
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * TAU + 0.4, hang = V(Math.cos(a) * 0.55 * k, -0.2 * k, Math.sin(a) * 0.55 * k);
      for (let i = 0; i < 26; i++) {
        const depth = r(), wide = (1 - depth) * 0.42 * k, s = r() * TAU;
        m4.compose(crown.clone().add(hang).add(V(Math.cos(s) * wide, -depth * 1.2 * k, Math.sin(s) * wide)), q, V(k, k, k));
        bunch.setMatrixAt(at++, m4);
      }
    }
  }
  group.add(bunch);

  // the gold and the blossom glow softly at dusk and in the holy light
  return (holy) => { const lit = city.uLamps.value; for (const [mat, day, night] of glowing) mat.emissiveIntensity = day + (night - day) * Math.max(lit, holy * 0.5); };
}
