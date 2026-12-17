// Tranquility Base, recreated out on the far side of the walkable Moon: Eagle's descent stage, the flag, a bootprint and
// the two experiments. Walk or drive up to each thing and it tells you what it is. The facts are real.
import * as THREE from 'three';

export const SITE = { x: 58, z: -66 };

export function createApollo({ scene, ground, solids, words, canvas }) {
  const at = (dx, dz) => ({ x: SITE.x + dx, z: SITE.z + dz });
  const std = (color, roughness, metalness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const gold = std(0xd9a93e, 0.3, 0.95, { flatShading: true }), alu = std(0xc9ced4, 0.35, 0.9), dark = std(0x2b2e33, 0.7, 0.4);
  const add = (to, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
  const up = new THREE.Vector3(0, 1, 0);
  const rod = (to, a, b, r, mat) => {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), m = add(to, new THREE.CylinderGeometry(r, r, d.length(), 10), mat, 0, 0, 0);
    m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); return m;
  };
  const stand = (p) => { const g = new THREE.Group(); g.position.set(p.x, ground(p.x, p.z), p.z); scene.add(g); return g; };

  // ----- Eagle's lower half: an eight-sided box in gold foil on four legs, ladder to the front (+z)
  const lm = stand(SITE);
  const foil = new THREE.CylinderGeometry(2.15, 2.15, 1.65, 8, 4);
  const fp = foil.attributes.position;   // crumpled, as the foil was
  for (let i = 0; i < fp.count; i++) { const k = 1 + 0.025 * Math.sin(fp.getX(i) * 9 + fp.getY(i) * 13 + fp.getZ(i) * 7); fp.setX(i, fp.getX(i) * k); fp.setZ(i, fp.getZ(i) * k); }
  foil.computeVertexNormals();
  add(lm, foil, gold, 0, 2.25, 0).rotation.y = Math.PI / 8;
  add(lm, new THREE.CylinderGeometry(2.02, 2.02, 0.06, 8), dark, 0, 3.1, 0).rotation.y = Math.PI / 8;
  add(lm, new THREE.CylinderGeometry(0.42, 0.78, 0.95, 28, 1, true), std(0x55504a, 0.5, 0.9, { side: THREE.DoubleSide }), 0, 1.0, 0);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), out = (r, y) => [s * r, y, c * r];
    rod(lm, out(2.0, 2.75), out(4.1, 0.2), 0.11, gold);
    for (const t of [-1, 1]) rod(lm, [s * 2.0 + c * t * 0.8, 1.55, c * 2.0 - s * t * 0.8], out(3.35, 1.1), 0.055, alu);
    add(lm, new THREE.CylinderGeometry(0.48, 0.38, 0.14, 24), gold, s * 4.15, 0.08, c * 4.15);
    const p = at(s * 4.15, c * 4.15); solids.push([p.x, p.z, 0.55]);
  }
  solids.push([SITE.x, SITE.z, 2.35]);
  add(lm, new THREE.BoxGeometry(0.95, 0.07, 0.75), alu, 0, 2.95, 2.3);   // the porch
  for (const s of [-1, 1]) rod(lm, [s * 0.24, 2.9, 2.62], [s * 0.24, 0.85, 4.0], 0.028, alu);
  for (let i = 0; i < 9; i++) { const k = i / 8; rod(lm, [-0.24, 2.75 - k * 1.78, 2.72 + k * 1.2], [0.24, 2.75 - k * 1.78, 2.72 + k * 1.2], 0.022, alu); }
  const plaque = add(lm, new THREE.PlaneGeometry(0.62, 0.5), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvas(620, 500, (g, W, H) => {
    g.fillStyle = '#b9bec5'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6d737b'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
    g.fillStyle = '#1d2024'; g.textAlign = 'center'; g.font = "600 40px 'Space Grotesk', Arial";
    ['HERE MEN', 'FROM THE PLANET EARTH', 'FIRST SET FOOT UPON THE MOON', 'JULY 1969, A.D.', '', 'WE CAME IN PEACE', 'FOR ALL MANKIND'].forEach((l, i) => { g.font = `600 ${l.length > 24 ? 33 : 40}px 'Space Grotesk', Arial`; g.fillText(l, W / 2, 90 + i * 58); });
  }) }), 0, 1.95, 3.32);
  plaque.rotation.x = -0.6;

  // ----- the flag, held out by a rod along its top
  const F = at(-7, 6.5), flag = stand(F);
  rod(flag, [0, 0, 0], [0, 2.5, 0], 0.028, alu); rod(flag, [0, 2.46, 0], [1.3, 2.46, 0], 0.018, alu);
  const cloth = new THREE.PlaneGeometry(1.28, 0.78, 32, 1), cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, 0.05 * Math.sin(cp.getX(i) * 11));   // still creased from being folded up
  cloth.computeVertexNormals();
  add(flag, cloth, std(0xffffff, 0.85, 0, { side: THREE.DoubleSide, map: canvas(494, 260, (g, W, H) => {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f4f2' : '#b22234'; g.fillRect(0, i * H / 13, W, H / 13 + 1); }
    const cw = W * 0.4, ch = H * 7 / 13; g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#fff';
    for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { const x = (k * 2 + 1 + (r % 2)) * cw / 12, y = (r + 1) * ch / 10; g.beginPath(); for (let n = 0; n < 10; n++) { const a = n * Math.PI / 5 - Math.PI / 2, d = n % 2 ? 2.8 : 7; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.fill(); }
  }) }), 0.66, 2.06, 0);
  solids.push([F.x, F.z, 0.22]);

  // ----- a bootprint, with the ribbed sole of the overshoes they wore
  const B = at(1.1, 5.6);
  const sole = canvas(256, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(20,20,23,0.55)'; g.beginPath(); g.roundRect(30, 16, 196, 480, 96); g.fill();
    g.fillStyle = 'rgba(8,8,10,0.75)'; for (let y = 70; y < 450; y += 44) { g.beginPath(); g.roundRect(52, y, 152, 22, 10); g.fill(); }
  });
  const print = add(scene, new THREE.PlaneGeometry(0.19, 0.38).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }), B.x, ground(B.x, B.z) + 0.02, B.z);
  print.rotation.y = 0.3;
  const ring = add(scene, new THREE.RingGeometry(0.52, 0.58, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6ff2ff, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }), B.x, ground(B.x, B.z) + 0.03, B.z);

  // ----- the experiments: a seismometer with solar wings, and the laser mirror
  const S = at(8.5, 3.5), lab = stand(S);
  add(lab, new THREE.BoxGeometry(0.6, 0.36, 0.6), alu, 0, 0.3, 0);
  for (const s of [-1, 1]) add(lab, new THREE.BoxGeometry(1.0, 0.03, 0.62), std(0x1d3f8f, 0.3, 0.6), s * 0.82, 0.52, 0).rotation.z = s * 0.5;
  rod(lab, [0, 0.45, 0], [0, 1.1, 0], 0.015, alu);
  solids.push([S.x, S.z, 0.75, ground(S.x, S.z) + 0.65]);
  const M = at(8.5, 6.6), mirror = stand(M);
  const tray = add(mirror, new THREE.BoxGeometry(0.6, 0.08, 0.6), alu, 0, 0.32, 0); tray.rotation.x = 0.5;
  const eyes = canvas(256, 256, (g, W) => {
    g.fillStyle = '#8d949c'; g.fillRect(0, 0, W, W);
    for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) { const r = g.createRadialGradient(x * 25 + 14, y * 25 + 14, 1, x * 25 + 16, y * 25 + 16, 10); r.addColorStop(0, '#cfeaff'); r.addColorStop(1, '#101820'); g.fillStyle = r; g.beginPath(); g.arc(x * 25 + 16, y * 25 + 16, 10, 0, 7); g.fill(); }
  });
  add(tray, new THREE.PlaneGeometry(0.54, 0.54).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: eyes }), 0, 0.045, 0);
  solids.push([M.x, M.z, 0.42, ground(M.x, M.z) + 0.55]);

  // ----- a sign where you come in, and a light you can see from across the Moon
  const P = at(-5.5, 13), pole = stand(P);
  rod(pole, [0, 0, 0], [0, 1.2, 0], 0.04, alu);
  const sign = words('TRANQUILITY BASE', ['Apollo 11, 20 July 1969', 'recreated for your', 'imaginary visit']);
  sign.position.set(0, 1.75, 0); sign.rotation.y = -0.35; pole.add(sign);
  solids.push([P.x, P.z, 0.5, ground(P.x, P.z) + 2.3]);
  const beam = add(lm, new THREE.CylinderGeometry(0.12, 0.12, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc46e, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 23.2, 0);

  const spots = [
    { x: SITE.x, z: SITE.z, r: 5.6, text: 'This is Eagle’s lower half. Neil Armstrong and Buzz Aldrin landed in it on 20 July 1969, while Michael Collins circled above. They flew home in the top half and left this behind.' },
    { ...F, r: 2.6, text: 'There is no air to hold a flag out, so this one has a rod along the top. Aldrin saw theirs knocked over by the engine blast as they took off.' },
    { ...B, r: 1.5, text: 'Armstrong’s first step, 21 July 1969 at 02:56 UTC: “That’s one small step for [a] man, one giant leap for mankind.”' },
    { ...S, r: 2.3, text: 'A seismometer. It listened for moonquakes and radioed what it felt back to Earth, powered by these solar wings.' },
    { ...M, r: 1.9, text: 'A mirror of 100 glass prisms. Scientists still fire lasers at the real one today, to measure how far away the Moon is. It drifts about 3.8 cm further every year.' },
  ];
  const seen = new Set();
  return {
    get found() { return seen.size; },
    total: spots.length,
    reset() { seen.clear(); },
    // the next thing you have not looked at, for the arrow
    next(x, z) {
      let best = null, d = Infinity;
      spots.forEach((s, i) => { if (seen.has(i)) return; const k = Math.hypot(x - s.x, z - s.z); if (k < d) { d = k; best = s; } });
      return best;
    },
    // returns what to say, the first time you come up to something
    visit(x, z) {
      let hit = -1, d = Infinity;
      spots.forEach((s, i) => { if (seen.has(i)) return; const k = Math.hypot(x - s.x, z - s.z) / s.r; if (k < 1 && k < d) { d = k; hit = i; } });
      if (hit < 0) return null;
      seen.add(hit);
      return { text: spots[hit].text, found: seen.size, done: seen.size === spots.length };
    },
    update(t) { beam.material.opacity = 0.16 + 0.07 * Math.sin(t * 1.6); ring.material.opacity = 0.4 + 0.25 * Math.sin(t * 2.4); },
  };
}
