// 3I/ATLAS: an imaginary long destroyer, named after the real interstellar comet, you fly from the helm (ui/helm.js). Her own design, built from code: a forked
// prow, a narrow spine lit in red, swept fins, two side arms, a heavy stern and three engines. Nose toward -Z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const LENGTH = 42;   // from the tips of the prow to the end of the engines, in her own units

export function buildDestroyer(env) {
  const group = new THREE.Group();
  const panels = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); let n = 7;
    const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#b4b6bd'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 150; i++) { const x = Math.floor(rnd() * 16) * 32, y = Math.floor(rnd() * 16) * 32, w = (1 + Math.floor(rnd() * 4)) * 32, h = (1 + Math.floor(rnd() * 2)) * 32, v = 130 + Math.floor(rnd() * 90); g.fillStyle = `rgb(${v},${v},${v + 8})`; g.fillRect(x, y, w, h); g.strokeStyle = '#2b2d33'; g.lineWidth = 3; g.strokeRect(x, y, w, h); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  })();
  const metal = (color, roughness, metalness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: 0.7, flatShading: true, ...extra });
  const hull = metal(0x4a4d57, 0.42, 0.75, { map: panels, emissive: 0x0b0c11, side: THREE.DoubleSide });
  const trim = metal(0x767b87, 0.34, 0.85, { emissive: 0x0d0e12 }), dark = metal(0x1b1d23, 0.55, 0.7), rust = metal(0x8a2a18, 0.45, 0.55, { emissive: 0x1c0502 });
  // lamps brighter than white, so that the glow picks them out
  const lamp = (r, g, b) => { const m = new THREE.MeshBasicMaterial(); m.color.setRGB(r, g, b); return m; };
  const red = lamp(2.3, 0.02, 0.015), cyan = lamp(0.25, 1.9, 2.4), amber = lamp(3.0, 1.0, 0.15), core = lamp(2.6, 0.95, 0.25);

  const add = (geo, mat, x = 0, y = 0, z = 0, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const soft = (w, h, d, mat, x, y, z, r = 0.12, parent) => add(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, parent);
  const UP = new THREE.Vector3(0, 1, 0);
  const rod = (a, b, r, mat, tip = r) => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
    const m = add(new THREE.CylinderGeometry(tip, r, d.length(), 10), mat);
    m.position.copy(p).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
  };
  // a hull section through a row of cuts [z, half width, bottom, top], with the corners taken off
  const loft = (cuts, mat = hull, x = 0) => {
    const ring = ([z, w, lo, hi]) => { const cx = w * 0.38, cy = (hi - lo) * 0.3; return [[-w + cx, lo], [w - cx, lo], [w, lo + cy], [w, hi - cy], [w - cx, hi], [-w + cx, hi], [-w, hi - cy], [-w, lo + cy]].map(([px, py]) => [px + x, py, z]); };
    const rings = cuts.map(ring), at = [], uv = [];
    const tri = (...ps) => ps.forEach(([px, py, pz]) => { at.push(px, py, pz); uv.push((pz + px) / 7, (py + px) / 7); });
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < 8; j++) { const a = rings[i][j], b = rings[i][(j + 1) % 8], c = rings[i + 1][(j + 1) % 8], d = rings[i + 1][j]; tri(a, b, c); tri(a, c, d); }
    for (const r of [rings[0], rings[rings.length - 1]]) for (let j = 1; j < 7; j++) tri(r[0], r[j], r[j + 1]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    return add(geo, mat);
  };
  // a flat plate cut to shape, seen from above: points [x, z]
  const plate = (points, thick, mat, y) => {
    const m = add(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))), { depth: thick, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }), mat, 0, y + thick / 2, 0);
    m.rotation.x = Math.PI / 2; return m;
  };

  // ----- the forked prow and the head behind it
  for (const s of [-1, 1]) {
    loft([[-22, 0.14, -0.2, 0.2], [-19, 0.45, -0.55, 0.5], [-15.6, 0.7, -0.9, 0.85]], hull, s * 1.25);
    rod([s * 1.25, 0.5, -20.6], [s * 1.25, 0.95, -16], 0.06, red);
    rod([s * 1.95, 0.1, -16], [s * 3.1, 0.3, -18.6], 0.08, trim, 0.02);
  }
  rod([0, 0, -20.5], [0, 0, -15], 0.22, dark); add(new THREE.TorusGeometry(0.3, 0.08, 8, 20), amber, 0, 0, -20.5);
  loft([[-16.2, 1.7, -1.1, 1.0], [-14.6, 2.35, -1.55, 1.55], [-12.4, 2.2, -1.5, 1.5], [-11.4, 1.3, -0.9, 0.9]]);
  for (const s of [-1, 1]) { box(0.08, 0.16, 2.0, red, s * 2.34, 0.25, -13.5); box(0.6, 0.35, 1.2, rust, s * 1.5, 1.55, -13.6); }
  for (let i = 0; i < 5; i++) box(0.24, 0.1, 0.34, red, -1.0 + i * 0.5, 1.6, -14.3);
  // ----- the neck, with a comb of ribs, and the swept fins
  loft([[-11.6, 1.05, -0.8, 0.8], [-7.6, 1.15, -0.9, 0.9]]);
  for (let z = -11.2; z < -8; z += 0.55) { box(1.5, 0.55, 0.16, dark, 0, 1.0, z); box(0.5, 0.09, 0.1, red, 0, 1.31, z); }
  for (const s of [-1, 1]) {
    plate([[s * 0.9, -10.2], [s * 4.4, -4.6], [s * 3.6, -4.2], [s * 1.4, -5.4]], 0.34, hull, 0.1);
    rod([s * 0.95, 0.32, -10], [s * 4.3, 0.32, -4.7], 0.1, rust);
    rod([s * 4.35, 0.15, -4.6], [s * 4.9, 0.15, -2.6], 0.07, trim, 0.02); add(new THREE.SphereGeometry(0.11, 10, 8), red, s * 4.38, 0.35, -4.55);
  }
  // ----- the long spine: two rails with a lit trench between them
  loft([[-8, 1.5, -1.15, 1.0], [-4, 1.75, -1.35, 1.1], [2.4, 1.75, -1.35, 1.1], [4, 2.1, -1.6, 1.3]]);
  for (const s of [-1, 1]) {
    soft(0.55, 0.55, 10.4, hull, s * 1.05, 1.25, -2.8);
    soft(0.3, 0.18, 9.6, trim, s * 1.05, 1.58, -2.8, 0.06);
    box(0.07, 0.18, 7.4, rust, s * 1.78, 0.35, -2.6);
    for (let z = -7.2; z < 2; z += 1.55) { soft(0.5, 0.8, 0.9, dark, s * 1.85, -0.35, z); box(0.06, 0.12, 0.3, cyan, s * 2.12, -0.2, z); }
    rod([s * 1.6, -0.9, -6], [s * 1.6, -0.9, 3], 0.14, trim);
  }
  for (let z = -7.6; z < 1.6; z += 0.62) { box(1.35, 0.14, 0.34, dark, 0, 1.14, z); box(0.3, 0.1, 0.22, red, -0.32, 1.24, z); box(0.3, 0.1, 0.22, red, 0.32, 1.24, z); }
  // ----- the bridge, stepped, with a band of windows and a turret before it
  loft([[1.2, 1.0, 1.05, 1.7], [2.2, 1.55, 1.05, 2.5], [5.2, 1.55, 1.05, 2.6], [6.4, 1.1, 1.05, 2.0]]);
  loft([[2.8, 0.7, 2.5, 3.0], [3.4, 1.0, 2.5, 3.45], [4.6, 1.0, 2.5, 3.45], [5.2, 0.7, 2.5, 3.0]], trim);
  box(1.3, 0.16, 0.06, cyan, 0, 3.12, 2.98); for (const s of [-1, 1]) box(0.05, 0.16, 1.2, cyan, s * 1.02, 3.05, 4.0);
  rod([0.4, 3.4, 4.4], [0.4, 5.1, 4.9], 0.07, trim, 0.02); rod([-0.5, 3.4, 4.8], [-0.5, 4.4, 5.4], 0.05, trim, 0.02); add(new THREE.SphereGeometry(0.09, 8, 6), red, 0.4, 5.1, 4.9);
  const turret = (x, y, z, size) => {
    const t = new THREE.Group(); t.position.set(x, y, z); t.scale.setScalar(size); group.add(t);
    add(new THREE.CylinderGeometry(0.75, 0.9, 0.3, 6), trim, 0, 0, 0, t);
    soft(0.95, 0.5, 0.95, hull, 0, 0.35, 0, 0.15, t);
    for (const s of [-1, 1]) { const b = add(new THREE.CylinderGeometry(0.07, 0.09, 1.7, 8), dark, s * 0.24, 0.42, -1.1, t); b.rotation.x = Math.PI / 2; }
    add(new THREE.TorusGeometry(0.2, 0.04, 6, 18), red, 0, 0.64, 0, t).rotation.x = Math.PI / 2;
  };
  turret(0, 1.55, 0.3, 1.1); turret(0, 1.3, -9.3 + 3.2, 0.7); turret(0, 1.65, -12.8, 0.75);
  // ----- the side arms
  for (const s of [-1, 1]) {
    plate([[s * 1.6, 2.2], [s * 5.0, 4.6], [s * 5.0, 7.4], [s * 1.6, 8.6]], 0.6, hull, -0.1);
    loft([[3.6, 0.5, -0.8, 0.45], [4.6, 0.95, -1.1, 0.75], [7.6, 0.95, -1.1, 0.75], [8.6, 0.55, -0.7, 0.4]], hull, s * 5.3);
    soft(0.7, 0.3, 2.4, rust, s * 5.3, 0.85, 6.1);
    box(0.08, 0.2, 2.4, red, s * 6.28, -0.1, 6.1);
    for (const h of [-0.35, 0.2]) rod([s * 5.5, h, 4], [s * 5.5, h, 1.4], 0.09, trim, 0.06);
    turret(s * 5.3, 1.05, 6.6, 0.7);
    rod([s * 3.0, 0.45, 3.6], [s * 4.6, 0.45, 5.4], 0.16, trim);
  }
  // ----- the heavy stern, with chevrons of light on her back
  loft([[4, 2.1, -1.6, 1.3], [6, 3.0, -2.1, 1.7], [12.4, 3.0, -2.1, 1.7], [14.2, 2.0, -1.4, 1.2]]);
  soft(3.4, 0.4, 5.6, hull, 0, 1.85, 9.6);
  for (let z = 7.6; z < 11.8; z += 0.8) for (const s of [-1, 1]) { const c = box(0.95, 0.08, 0.2, red, s * 0.36, 2.1, z); c.rotation.y = s * 0.7; }
  for (const s of [-1, 1]) {
    soft(0.7, 1.7, 5.4, dark, s * 3.05, -0.1, 9.3, 0.18);
    for (let z = 7.2; z < 11.6; z += 0.9) box(0.06, 0.14, 0.5, z < 9 ? cyan : red, s * 3.43, 0.3, z);
    box(0.06, 0.5, 2.2, rust, s * 3.42, -0.5, 9.9);
    rod([s * 2.9, 0.9, 11], [s * 5.6, 2.0, 13.8], 0.1, trim, 0.02); rod([s * 2.8, -1.2, 9], [s * 4.8, -2.9, 12], 0.09, trim, 0.02);
    rod([s * 2.6, 1.4, 6.6], [s * 3.9, 2.9, 8.2], 0.07, trim, 0.02);
    turret(s * 1.9, 1.75, 12.2, 0.6);
  }
  // under her: a keel, hanging blisters and aerials
  loft([[-6, 0.4, -1.8, -1.2], [-1, 0.9, -2.4, -1.2], [8, 0.9, -2.8, -1.8], [11, 0.4, -2.4, -1.8]], dark);
  for (const z of [-3, 2.5, 8.5]) { soft(1.1, 0.5, 1.4, trim, 0, -2.45 - (z > 0 ? 0.35 : 0), z); box(0.5, 0.06, 0.6, cyan, 0, -2.75 - (z > 0 ? 0.35 : 0), z); }
  for (const [x, z] of [[0.7, -1], [-0.7, 4], [0, 9.5]]) rod([x, -2.4, z], [x * 2.2, -4.6, z + 0.9], 0.06, trim, 0.015);
  // ----- the engines
  loft([[14, 1.6, -1.1, 1.0], [16, 1.4, -1.0, 0.9]], dark);
  add(new THREE.TorusGeometry(1.5, 0.22, 8, 28), trim, 0, 0, 14.9);
  const flames = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, y, r] of [[0, 0.95, 0.85], [-1.45, -0.45, 0.95], [1.45, -0.45, 0.95]]) {
    const nozzle = add(new THREE.CylinderGeometry(r, r * 0.72, 3.2, 24, 1, true), metal(0x555a66, 0.3, 0.9, { side: THREE.DoubleSide, emissive: 0x1a0d06 }), x, y, 17.2); nozzle.rotation.x = Math.PI / 2;
    for (const [z, rr] of [[15.8, r * 0.76], [17.3, r * 0.88], [18.8, r]]) add(new THREE.TorusGeometry(rr, 0.1, 8, 28), dark, x, y, z);
    add(new THREE.CircleGeometry(r * 0.78, 28), core, x, y, 17.6);
    const flame = new THREE.Group(); flame.position.set(x, y, 17.8); group.add(flame); flames.push(flame);
    for (const [fr, len] of [[r * 0.82, 6], [r * 0.45, 9]]) { const c = add(new THREE.ConeGeometry(fr, len, 20, 1, true), flameMat, 0, 0, len / 2, flame); c.rotation.x = Math.PI / 2; }
  }
  // ----- hundreds of small fittings all over her, in one draw
  {
    let n = 11; const rnd = () => ((n = (n * 48271) % 2147483647) / 2147483647);
    const zones = [[-15.8, -12, 2.1, -1.5, 1.5], [-11.4, -8, 1.0, -0.8, 0.8], [-8, 3.8, 1.65, -1.25, 1.05], [6, 12.4, 2.9, -2.05, 1.65], [2.2, 5.2, 1.45, 1.1, 2.55]];
    const COUNT = 1100, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), metal(0xffffff, 0.45, 0.7, { emissive: 0x08090c }), COUNT), m = new THREE.Matrix4(), tone = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      const [z0, z1, w, lo, hi] = zones[i % zones.length], z = z0 + rnd() * (z1 - z0), face = Math.floor(rnd() * 4), s = rnd() < 0.5 ? -1 : 1;
      const long = 0.15 + rnd() * 0.75, wide = 0.08 + rnd() * 0.3, tall = 0.05 + rnd() * 0.16;
      let x, y, size;
      if (face < 2) { x = (rnd() * 2 - 1) * w * 0.6; y = face ? lo : hi; size = [wide, tall, long]; } else { x = s * w * 0.99; y = lo + (hi - lo) * (0.3 + rnd() * 0.4); size = [tall, wide, long]; }
      m.makeScale(...size).setPosition(x, y, z); bits.setMatrixAt(i, m);
      tone.setHex([0x5a5e69, 0x3a3d46, 0x23252c, 0x6c2416][Math.floor(rnd() * 4.2) % 4]); bits.setColorAt(i, tone);
    }
    group.add(bits);
  }

  let power = 0;
  return {
    group,
    // thrust: 0 drifting, 1 full power; more than 1 for a boost
    update(t, dt, thrust) {
      power += (thrust - power) * Math.min(1, dt * 4);
      flames.forEach((f, i) => { f.scale.set(1, 1, 0.12 + power * 0.75 + 0.05 * Math.sin(t * 37 + i * 2)); });
      flameMat.opacity = 0.2 + Math.min(1, power) * 0.4;
    },
  };
}
