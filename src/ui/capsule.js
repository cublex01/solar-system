// The crew capsule, shaped like the ones people really ride: a white gumdrop with a black heat shield, little windows,
// a nose cap over its docking ring, and behind it a trunk with solar cells and fins that is dropped before coming home.
// Its hatch folds down into a step, so on the ground you can walk out. Local +z is the side the hatch is on.
import * as THREE from 'three';

const FLOOR = 0.75, RAMP = 3.6, GAP = 0.34;   // cabin floor height, how far the step reaches, half the doorway in radians
const std = (color, roughness, metalness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });

export function createCapsule(env, at, face) {
  const group = new THREE.Group(), body = new THREE.Group(), trunk = new THREE.Group(); group.add(body, trunk);
  const add = (geo, mat, x = 0, y = 0, z = 0, par = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  const metal = (c, r, m, o = {}) => std(c, r, m, { envMap: env, envMapIntensity: 0.9, ...o });
  const white = metal(0xeef0f3, 0.4, 0.25, { emissive: 0x2e333d, side: THREE.DoubleSide }), black = std(0x141416, 0.85, 0.2), dark = metal(0x2b313b, 0.5, 0.6), chrome = metal(0xdfe6ee, 0.18, 1);
  const glass = metal(0x0d2236, 0.05, 1), inside = std(0x3a424f, 0.8, 0.2, { emissive: 0x3d4654 });   // lit from within, without a lamp
  const lathe = (pts, mat, from = 0, len = Math.PI * 2) => add(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 56, from, len), mat);
  const radius = (h) => 2 - (h - 0.35) * 0.41;   // the slope of the side

  lathe([[0.01, 0], [0.9, 0.03], [1.6, 0.15], [2.02, 0.35]], black);                                       // heat shield
  lathe([[2.02, 0.35], [radius(FLOOR), FLOOR]], white);
  lathe([[radius(FLOOR), FLOOR], [radius(2.35), 2.35]], white, GAP, Math.PI * 2 - 2 * GAP);                  // walls, with the doorway left open
  lathe([[radius(2.35), 2.35], [radius(2.9), 2.9]], white);
  lathe([[radius(2.9), 2.9], [0.82, 3.18], [0.6, 3.4], [0.36, 3.52], [0.01, 3.55]], white);                   // nose cap
  add(new THREE.TorusGeometry(radius(2.9), 0.04, 8, 56), dark, 0, 2.9, 0).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(2.0, 0.05, 8, 56), chrome, 0, 0.4, 0).rotation.x = Math.PI / 2;
  // windows, and the four pairs of escape engines bulging from the sides
  for (const a of [-0.85, 0.85, 1.35]) { const w = add(new THREE.CircleGeometry(0.2, 4), glass, Math.sin(a) * (radius(1.8) + 0.015), 1.8, Math.cos(a) * (radius(1.8) + 0.015)); w.rotation.set(-0.38, a, Math.PI / 4, 'YXZ'); }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, pod = new THREE.Group(); pod.rotation.y = a; body.add(pod);
    add(new THREE.CapsuleGeometry(0.19, 0.85, 6, 16), white, 0, 1.15, radius(1.15) - 0.03, pod).rotation.x = -0.39;
    for (const x of [-0.09, 0.09]) add(new THREE.CircleGeometry(0.06, 12), black, x, 0.95, radius(0.95) + 0.18, pod);
  }
  // inside: a floor and two seats with their screens
  add(new THREE.CircleGeometry(radius(FLOOR) - 0.03, 40), inside, 0, FLOOR, 0).rotation.x = -Math.PI / 2;
  for (const x of [-0.62, 0.62]) {
    add(new THREE.BoxGeometry(0.62, 0.16, 0.6), dark, x, FLOOR + 0.42, -0.75); add(new THREE.BoxGeometry(0.62, 0.85, 0.14), dark, x, FLOOR + 0.9, -1.07);
    add(new THREE.PlaneGeometry(0.42, 0.26), new THREE.MeshBasicMaterial({ color: 0x46d8ff, toneMapped: false }), x, FLOOR + 1.15, -0.98);
  }
  // the hatch: a door when shut, a step down when open
  const hatch = new THREE.Group(); hatch.position.set(0, FLOOR, radius(FLOOR)); body.add(hatch);
  add(new THREE.BoxGeometry(1.24, 1.66, 0.09), white, 0, 0.83, 0, hatch);
  add(new THREE.CircleGeometry(0.2, 24), glass, 0, 1.05, 0.051, hatch);
  for (const h of [0.3, 0.6, 0.9, 1.2, 1.45]) add(new THREE.BoxGeometry(1.0, 0.04, 0.03), dark, 0, h, -0.06, hatch);
  // the trunk: half solar cells, half white radiator, with four fins
  add(new THREE.CylinderGeometry(1.98, 1.98, 2.3, 48, 1, true, 0, Math.PI), std(0x14233f, 0.3, 0.7, { envMap: env, side: THREE.DoubleSide }), 0, -1.2, 0, trunk);
  add(new THREE.CylinderGeometry(1.98, 1.98, 2.3, 48, 1, true, Math.PI, Math.PI), white, 0, -1.2, 0, trunk);
  for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(1.99, 0.015, 6, 56), chrome, 0, -0.15 - i * 0.3, 0, trunk).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; add(new THREE.BoxGeometry(0.06, 1.5, 0.75), white, Math.sin(a) * 2.3, -1.6, Math.cos(a) * 2.3, trunk).rotation.y = a; }

  const c = Math.cos(face), s = Math.sin(face);
  const local = (x, z) => [(x - at.x) * c - (z - at.z) * s, (x - at.x) * s + (z - at.z) * c];
  const world = (lx, lz) => ({ x: at.x + lx * c + lz * s, z: at.z - lx * s + lz * c });
  const onStep = (lx, lz) => Math.abs(lx) < 0.6 && lz > 1.45 && lz < RAMP;
  const stepY = (lz) => FLOOR * Math.max(0, Math.min(1, (RAMP - lz) / (RAMP - radius(FLOOR))));
  const inCabin = (lx, lz) => Math.hypot(lx, lz) < 1.5 && lz > -0.4;
  return {
    group, trunk, world, face, at,
    // 0 shut, 1 folded down to the ground
    door(k) { hatch.rotation.x = -0.39 + (2.0 + 0.39) * k; },
    blocks(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onStep(lx, lz)) return stepY(lz) - yy > 0.35;
      if (Math.hypot(lx, lz) > 2.3) return false;
      return yy > FLOOR - 0.35 ? !inCabin(lx, lz) : true;
    },
    floor(x, z, yy) {
      const [lx, lz] = local(x, z);
      if (onStep(lx, lz) && stepY(lz) - yy <= 0.35) return stepY(lz);
      return inCabin(lx, lz) && yy > FLOOR - 0.35 ? FLOOR : null;
    },
    // while he is in the doorway or on the step, watch from outside and to one side
    camera(camera, me, yy) {
      const [lx, lz] = local(me.x, me.z);
      if (yy < 0.15 || Math.hypot(lx, lz) > RAMP) return;
      const p = world(3.4, 5.6); camera.position.set(p.x, 2.5, p.z); camera.lookAt(me.x, yy + 1.1, me.z);
    },
  };
}
