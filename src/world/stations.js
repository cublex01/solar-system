// The Nibirans' structures, drawn from the same kinds of parts real station studies use. The city ring and the habitat
// wheels follow the 1975 Stanford torus idea (a spinning ring, spokes, a hub for docking, radiators and arrays); the
// elevator has a climber dock, a station and a captured rock as counterweight; the shipyard is a truss gantry with
// robot arms; the temple-city follows the Great Ziggurat of Ur: brick terraces with buttressed, leaning walls, three
// stairways to the first terrace, one stair on upwards and a shrine on top. Each function draws into a parts kit.
import * as THREE from 'three';
import { kit } from './ships.js';

const RED = new THREE.Color(1, 0.08, 0.05), GREEN = new THREE.Color(0.08, 1, 0.25), WHITE = new THREE.Color(1, 1, 1), AMBER = new THREE.Color(1, 0.65, 0.25), CYAN = new THREE.Color(0.35, 0.9, 1);
const TAU = Math.PI * 2;
const chance = (seed) => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// draw something along the ship's own axis (z), then turn and move it into place
function placed(k, draw, turn = [0, 0, 0], at = [0, 0, 0], into = k.parts) {
  const t = kit();
  draw(t);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn));
  for (const [mat, list] of Object.entries(t.parts)) {
    for (const g of list) { g.applyQuaternion(q); g.translate(...at); (into[mat] ||= []).push(g); }
  }
  for (const l of t.lamps) {
    const v = new THREE.Vector3(l.x, l.y, l.z).applyQuaternion(q);
    k.lamp(v.x + at[0], v.y + at[1], v.z + at[2], l.color, l.size);
  }
}
// a pressurised drum along z: collars at both ends, rows of windows and fittings
function drum(k, r, z0, z1, mat = 'hull', seed = 3) {
  k.tube(mat, r, r, z1 - z0, 0, 0, (z0 + z1) / 2, 28);
  for (const z of [z0, z1]) k.tube('gold', r * 1.08, r * 1.08, (z1 - z0) * 0.045, 0, 0, z, 28);
  const around = Math.max(14, Math.round(r * 150));
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < around; j++) {
      if ((i * 5 + j * 3 + seed) % 4 === 0) continue;
      const a = (j / around) * TAU, z = z0 + (z1 - z0) * (0.28 + i * 0.22);
      k.put((i + j + seed) % 5 ? 'amber' : 'cyan', new THREE.BoxGeometry(r * 0.1, r * 0.04, (z1 - z0) * 0.055), Math.cos(a) * r * 1.005, Math.sin(a) * r * 1.005, z, 0, 0, a - Math.PI / 2);
    }
  }
  k.fittings(r, z0 + (z1 - z0) * 0.06, z0 + (z1 - z0) * 0.2, Math.round(r * 90), seed);
}
// a docking port: a ring, a collar and approach lights
function port(k, x, y, z, r) {
  k.put('hull', new THREE.TorusGeometry(r, r * 0.22, 8, 24), x, y, z);
  k.tube('dark', r * 0.7, r * 0.7, r * 0.5, x, y, z - r * 0.25, 16);
  k.lamp(x + r * 1.25, y, z, GREEN, r * 9); k.lamp(x - r * 1.25, y, z, RED, r * 9);
}
// a habitat wheel around the z axis: ring, collars, windows on its rim, spokes and a small hub
function wheel(k, radius, tube, spokes, seed = 1) {
  const parts = {};
  const put = (mat, geo, x = 0, y = 0, z = 0, rz = 0) => k.put(mat, geo, x, y, z, 0, 0, rz, parts);
  put('hull', new THREE.TorusGeometry(radius, tube, 16, 120));
  put('dark', new THREE.TorusGeometry(radius + tube * 0.55, tube * 0.5, 8, 120));
  const n = Math.round(radius * 100);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
    if (i % 8 === 0) put('gold', new THREE.BoxGeometry(tube * 2.5, tube * 0.6, tube * 2.5), c * radius, s * radius, 0, a - Math.PI / 2);
    for (const side of [-1, 1]) if ((i * 3 + side + seed) % 5) put(i % 4 ? 'amber' : 'cyan', new THREE.BoxGeometry(tube * 0.38, tube * 0.28, tube * 0.16), c * (radius - tube * 0.15), s * (radius - tube * 0.15), side * tube * 0.98, a - Math.PI / 2);
    if (i % 3) put('amber', new THREE.BoxGeometry(tube * 0.32, tube * 0.14, tube * 0.3), c * (radius + tube * 1.06), s * (radius + tube * 1.06), (i % 2 ? 1 : -1) * tube * 0.3, a - Math.PI / 2);
  }
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    put('hull', new THREE.CylinderGeometry(tube * 0.24, tube * 0.24, radius, 8), Math.cos(a) * radius * 0.5, Math.sin(a) * radius * 0.5, 0, a - Math.PI / 2);
    for (const d of [-1, 1]) put('dark', new THREE.CylinderGeometry(tube * 0.07, tube * 0.07, radius, 5), Math.cos(a + d * 0.05) * radius * 0.5, Math.sin(a + d * 0.05) * radius * 0.5, tube * 0.45 * d, a - Math.PI / 2);
  }
  put('gold', new THREE.TorusGeometry(radius * 0.17, tube * 0.5, 10, 36));
  return parts;
}

export const STATIONS = {
  // the city that circles the planet (drawn full size, around the y axis, radius R)
  cityring: (R = 2.9) => (k) => {
    const N = 132, step = (TAU * R) / N, r = chance(17);
    for (const y of [-0.034, 0.034]) { const g = new THREE.TorusGeometry(R, 0.0055, 6, 400); g.rotateX(Math.PI / 2); k.put('hull', g, 0, y, 0); }
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, c = Math.cos(a), s = Math.sin(a), kind = i % 6;
      // local axes of this piece: x outwards, y up, z along the ring
      const at = (mat, geo, out = 0, up = 0, along = 0) => k.put(mat, geo, c * (R + out) - s * along, up, -s * (R + out) - c * along, 0, a, 0);
      if (kind < 4) { // houses: a long rounded block with lit floors
        const h = 0.044 + r() * 0.026, w = 0.062 + r() * 0.026;
        at(kind === 2 ? 'gold' : 'hull', new THREE.BoxGeometry(w, h, step * 0.86));
        at('dark', new THREE.BoxGeometry(w * 0.7, 0.012, step * 0.6), 0, h / 2 + 0.006);
        for (let j = 0; j < 7; j++) for (const lv of [-0.28, 0.12]) if (r() < 0.72) at(r() < 0.75 ? 'amber' : 'cyan', new THREE.BoxGeometry(0.0035, 0.0075, 0.008), w / 2 + 0.001, h * lv, step * (-0.37 + j * 0.12));
        for (let j = 0; j < 5; j++) if (r() < 0.6) at('amber', new THREE.BoxGeometry(0.008, 0.0025, 0.007), (r() - 0.5) * w * 0.6, h / 2 + 0.013, step * (-0.24 + j * 0.12));
        if (r() < 0.35) at('hull', new THREE.CylinderGeometry(0.014, 0.018, 0.03, 10), (r() - 0.5) * 0.02, h / 2 + 0.024);
        if (r() < 0.2) at('cyan', new THREE.SphereGeometry(0.011, 10, 6, 0, TAU, 0, Math.PI / 2), 0, h / 2 + 0.012);
      } else if (kind === 4) { // a joint between neighbourhoods
        at('dark', new THREE.CylinderGeometry(0.026, 0.026, step * 0.8, 10).rotateX(Math.PI / 2));
        at('hull', new THREE.CylinderGeometry(0.003, 0.003, 0.12, 5), 0, 0.07);
      } else { // power: arrays on a mast, and a radiator hanging below
        at('hull', new THREE.BoxGeometry(0.05, 0.04, step * 0.7));
        at('hull', new THREE.CylinderGeometry(0.004, 0.004, 0.24, 5).rotateZ(Math.PI / 2), 0.14);
        if (i % 12 === 5) for (const along of [-0.045, 0.045]) at('solar', new THREE.BoxGeometry(0.19, 0.0035, 0.075), 0.17, 0, along);
        else at('radiator', new THREE.BoxGeometry(0.006, 0.1, step * 0.75), 0, -0.075);
      }
      if (i % 22 === 9) { // docking spars reach outwards, with a ship berthed on some
        at('dark', new THREE.CylinderGeometry(0.006, 0.006, 0.34, 6).rotateZ(Math.PI / 2), 0.2, -0.015);
        at('hull', new THREE.SphereGeometry(0.019, 10, 8), 0.37, -0.015);
        at('hull', new THREE.CylinderGeometry(0.012, 0.016, 0.075, 10).rotateX(Math.PI / 2), 0.37, -0.048);
        at(i % 44 === 9 ? 'cyan' : 'warm', new THREE.BoxGeometry(0.01, 0.01, 0.01), 0.39, 0.008);
      }
    }
  },

  // a docking hub on the ring: x runs along the ring, y is up, z points away from the planet
  hub: (k) => {
    placed(k, (t) => { drum(t, 0.46, -0.95, 0.95); drum(t, 0.3, 0.95, 1.35, 'gold', 7); drum(t, 0.3, -1.35, -0.95, 'gold', 9); port(t, 0, 0, 1.5, 0.17); }, [0, Math.PI / 2, 0]);
    placed(k, (t) => { port(t, 0, 0, -1.5, 0.17); }, [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) { // arms for visiting ships
      placed(k, (t) => { t.truss(0.45, 1.75, 0.09, 6); drum(t, 0.17, 1.75, 2.0, 'hull', 11); port(t, 0, 0, 2.14, 0.13); }, [0, s > 0 ? 0 : Math.PI, 0]);
      placed(k, (t) => { t.turned('hull', [[0.001, -0.42], [0.11, -0.36], [0.13, 0.1], [0.07, 0.34], [0.001, 0.42]]); t.engine(0, 0, -0.42, 0.05, 0.01); }, [0, Math.PI / 2, 0], [s * 0.45, -0.28, s * 2.14]);
    }
    k.rod('hull', [0, 0.45, 0], [0, 1.55, 0], 0.045);
    for (const s of [-1, 1]) {
      for (const y of [0.98, 1.4]) { k.box('solar', 1.15, 0.012, 0.34, s * 0.7, y, 0, 0.45, 0, 0); k.rod('dark', [0, y, 0], [s * 1.28, y, 0], 0.012); }
      k.box('radiator', 0.62, 0.72, 0.012, s * 0.42, -0.9, 0);
    }
    k.rod('hull', [0, -0.45, 0], [0, -1.3, 0], 0.035);
    k.put('cyan', new THREE.SphereGeometry(0.17, 20, 10, 0, TAU, 0, Math.PI / 2), 0.5, 0.42, 0);
    k.put('gold', new THREE.TorusGeometry(0.18, 0.02, 8, 24), 0.5, 0.43, 0, Math.PI / 2);
    k.dish(-0.5, 0.82, 0.1, 0.24, -0.5);
    k.lamp(0, 1.62, 0, WHITE, 3); k.lamp(0, -1.36, 0, RED, 3);
  },

  // the elevator's upper station: z runs outwards along the cable
  tip: (k) => {
    k.rod('hull', [0, 0, -2.6], [0, 0, 2.5], 0.018);
    // where the climbers arrive
    for (const [x, y] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) k.rod('dark', [x, y, -1.15], [x, y, -0.62], 0.022);
    for (const z of [-1.15, -0.88, -0.62]) k.put('hull', new THREE.TorusGeometry(0.42, 0.022, 6, 28), 0, 0, z);
    k.box('gold', 0.26, 0.26, 0.2, 0, 0, -1.0); k.windows('amber', 0.19, -1.08, -0.92, 2, 16);
    drum(k, 0.34, -0.62, -0.2, 'hull', 5); drum(k, 0.24, -0.2, 0.32, 'gold', 8); drum(k, 0.34, 0.32, 0.68, 'hull', 2);
    k.spinners.push({ parts: wheel(k, 1.0, 0.085, 4, 2), z: 0.06, speed: 0.32 });
    for (const s of [-1, 1]) {
      k.rod('hull', [0, 0, 0.84], [s * 1.55, 0, 0.84], 0.016);
      k.box('solar', 1.15, 0.36, 0.012, s * 0.92, 0, 0.84, 0.5 * s, 0, 0);
      k.box('radiator', 0.012, 0.62, 0.3, 0, s * 0.62, 0.5);
      port(k, s * 0.5, 0, -0.42, 0.09);
    }
    k.truss(0.7, 1.65, 0.075, 5);
    // the counterweight: a captured rock wrapped in straps
    const rock = new THREE.IcosahedronGeometry(0.52, 4), p = rock.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const bump = 1 + 0.17 * Math.sin(v.x * 7 + v.y * 3) * Math.sin(v.y * 9 - v.z * 4) + 0.11 * Math.sin(v.z * 15 + v.x * 11);
      v.multiplyScalar(bump);
      p.setXYZ(i, v.x, v.y, v.z * 0.82);
    }
    rock.computeVertexNormals();
    k.put('rock', rock, 0, 0, 2.05);
    for (const turn of [0, Math.PI / 2]) k.put('gold', new THREE.TorusGeometry(0.6, 0.014, 6, 40), 0, 0, 2.05, 0, Math.PI / 2, turn);
    // the skyhook boom that flings ships onward
    k.rod('hull', [0, 0.34, 0.5], [0, 2.15, 0.5], 0.028); k.rod('dark', [0, 0.34, 0.2], [0, 1.6, 0.5], 0.008); k.rod('dark', [0, 0.34, 0.9], [0, 1.6, 0.5], 0.008);
    k.put('gold', new THREE.TorusGeometry(0.13, 0.025, 8, 20, Math.PI * 1.5), 0, 2.28, 0.5, 0, Math.PI / 2, 0);
    k.dish(0.28, 0.42, -0.3, 0.16, -0.7);
    k.lamp(0, 2.44, 0.5, AMBER, 5); k.lamp(0, 0, 2.7, RED, 5); k.lamp(0, 0, -2.62, WHITE, 4);
  },

  // the shipyard: a long open gantry (along z) with rails, robot arms, floodlights, quarters and stores
  yard: (k) => {
    const W = 1.08, H = 0.9, r = chance(29);
    for (const x of [-W, W]) for (const y of [-H, H]) placed(k, (t) => t.truss(-3, 3, 0.065, 30), [0, 0, 0], [x, y, 0]);
    for (let z = -3; z <= 3.01; z += 1) {
      for (const y of [-H, H]) { k.rod('hull', [-W, y, z], [W, y, z], 0.022); if (z < 3) k.rod('dark', [-W, y, z], [W, y, z + 1], 0.009); }
      for (const x of [-W, W]) { k.rod('hull', [x, -H, z], [x, H, z], 0.022); if (z < 3) k.rod('dark', [x, -H, z], [x, H, z + 1], 0.009); }
      for (const [x, y] of [[-W, H], [W, -H]]) { k.box('dark', 0.12, 0.07, 0.1, x * 0.93, y * 0.93, z); k.box('warm', 0.07, 0.018, 0.055, x * 0.885, y * 0.885, z); }
    }
    // jointed robot arms reaching in from the frame towards the ship
    for (const [x, y, z] of [[-W, 0.25, -1.7], [W, -0.15, -0.6], [-W, -0.4, 0.9], [W, 0.45, 1.8], [0.3, H, 0.2], [-0.35, -H, -2.2]]) {
      const base = [x, y, z], tip = [x * 0.5 + (r() - 0.5) * 0.15, y * 0.5 + (r() - 0.5) * 0.15, z + (r() - 0.5) * 0.5];
      const elbow = [(base[0] + tip[0]) / 2 + (Math.abs(x) < 0.5 ? 0.3 : 0), (base[1] + tip[1]) / 2 + (Math.abs(x) < 0.5 ? 0 : 0.32), (base[2] + tip[2]) / 2 + 0.18];
      k.box('gold', 0.17, 0.17, 0.2, ...base);
      k.rod('hull', base, elbow, 0.034); k.rod('hull', elbow, tip, 0.024);
      k.ball('dark', 0.055, ...elbow); k.ball('dark', 0.04, ...tip);
      k.rod('dark', tip, [tip[0] * 0.82, tip[1] * 0.82, tip[2] + 0.07], 0.009); k.rod('dark', tip, [tip[0] * 0.82, tip[1] * 0.82, tip[2] - 0.07], 0.009);
      k.lamp(tip[0] * 0.8, tip[1] * 0.8, tip[2], r() < 0.5 ? CYAN : WHITE, 3.5);
    }
    // a travelling crane across the top, quarters, stores and power
    k.box('gold', 2.3, 0.07, 0.16, 0, H + 0.1, -0.35); k.box('hull', 0.22, 0.16, 0.22, 0.4, H + 0.04, -0.35);
    placed(k, (t) => { drum(t, 0.27, -0.9, 0.7, 'hull', 13); drum(t, 0.17, 0.7, 1.1, 'gold', 15); port(t, 0, 0, 1.25, 0.11); k.lamp(0, H + 0.75, 1.9, GREEN, 4); }, [0, 0, 0], [-0.35, H + 0.38, 0.6]);
    for (let i = 0; i < 5; i++) for (const x of [-0.42, 0.42]) { k.ball((i + (x > 0)) % 2 ? 'gold' : 'hull', 0.26, x, -H - 0.34, -1.9 + i * 0.62); k.rod('dark', [x, -H - 0.1, -1.9 + i * 0.62], [x, -H, -1.9 + i * 0.62], 0.04); }
    for (const s of [-1, 1]) {
      for (const z of [-1.9, 1.6]) { k.rod('hull', [s * W, 0, z], [s * (W + 1.55), 0, z], 0.022); k.box('solar', 1.25, 0.012, 0.62, s * (W + 0.95), 0, z, 0.35, 0, 0); }
      k.box('radiator', 0.7, 0.012, 0.9, s * (W + 0.45), -0.3, -0.15);
    }
    for (const x of [-W, W]) for (const y of [-H, H]) { k.lamp(x, y, 3.08, x > 0 ? GREEN : RED, 5); k.lamp(x, y, -3.08, WHITE, 4); }
  },

  // the Ark: a travelling city on a spine, with a stepped prow, three habitat wheels, stores and seven engines
  ark: (k) => {
    k.truss(-2.15, 1.35, 0.15, 22);
    drum(k, 0.11, -1.9, 1.35, 'dark', 4);
    // the city in the prow, stepped like the temple at home
    [[0.95, 0.5, 1.3, 0], [0.72, 0.26, 0.98, 0.38], [0.5, 0.24, 0.68, 0.63], [0.28, 0.22, 0.36, 0.86]].forEach(([w, h, d, y], i) => {
      k.box(i % 2 ? 'hull' : 'gold', w, h, d, 0, y, 1.95);
      for (let j = 0; j < Math.round(d * 22); j++) for (const s of [-1, 1]) for (const lv of i ? [0] : [-0.12, 0.08]) if ((j + i + (s > 0)) % 4) k.box(j % 5 ? 'amber' : 'cyan', 0.006, 0.035, 0.022, s * (w / 2 + 0.003), y + lv, 1.95 - d / 2 + (j + 0.7) / 22);
      for (let j = 0; j < Math.round(w * 18); j++) if ((j + i) % 3) k.box('amber', 0.022, 0.03, 0.006, -w / 2 + (j + 0.7) / 18, y, 1.95 + d / 2 + 0.003);
    });
    k.turned('hull', [[0.42, 0], [0.34, 0.3], [0.18, 0.62], [0.05, 0.86], [0.001, 0.9]], 0, 0, 2.58, 0.62, 1.12);
    k.dish(0, 1.18, 1.85, 0.2, -0.4); k.rod('hull', [0, 0, 3.4], [0, 0, 4.0], 0.012);
    for (const [radius, z, speed] of [[1.15, 0.75, 0.35], [1.45, -0.3, -0.28], [0.95, -1.25, 0.4]]) {
      k.spinners.push({ parts: wheel(k, radius, 0.095, 6, Math.round(radius * 7)), z, speed });
      drum(k, 0.22, z - 0.14, z + 0.14, 'hull', Math.round(radius * 5));
    }
    // stores, heat panels and power
    for (const z of [-1.75, 0.22]) for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; k.ball(i % 2 ? 'gold' : 'hull', 0.19, Math.cos(a) * 0.34, Math.sin(a) * 0.34, z); }
    for (const s of [-1, 1]) {
      k.rod('hull', [s * 0.15, 0, -0.75], [s * 2.75, 0, -0.75], 0.028);
      for (const z of [-0.98, -0.52]) k.box('solar', 1.55, 0.014, 0.38, s * 1.9, 0, z, 0.3, 0, 0);
      k.box('radiator', 0.012, 0.85, 0.6, 0, s * 0.62, -1.75);
      k.lamp(s * 2.8, 0, -0.75, s > 0 ? GREEN : RED, 6);
    }
    k.tube('dark', 0.55, 0.62, 0.42, 0, 0, -2.35, 24); k.tube('gold', 0.64, 0.64, 0.06, 0, 0, -2.2, 24);
    k.fittings(0.58, -2.5, -2.22, 120, 41);
    k.engine(0, 0, -2.6, 0.17, 2.1);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.engine(Math.cos(a) * 0.39, Math.sin(a) * 0.39, -2.58, 0.12, 1.5); }
    k.lamp(0, 1.2, 1.95, WHITE, 6); k.lamp(0, 0, 4.02, WHITE, 5);
  },

  // a ring gate's machinery (the ring faces z): coil segments, power housings, conduits and a turning emitter ring
  gate: (k) => {
    for (const [r, t, z, mat] of [[1.0, 0.055, 0, 'dark'], [1.12, 0.018, 0.07, 'hull'], [1.12, 0.018, -0.07, 'hull'], [0.9, 0.022, 0.05, 'hull'], [0.9, 0.022, -0.05, 'hull']]) k.put(mat, new THREE.TorusGeometry(r, t, 10, 96), 0, 0, z);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU, c = Math.cos(a), s = Math.sin(a), q = a - Math.PI / 2;
      k.put(i % 5 === 0 ? 'gold' : 'hull', new THREE.BoxGeometry(0.09, 0.15, 0.15), c, s, 0, 0, 0, q);
      for (const d of [-0.026, 0.026]) k.put('gold', new THREE.TorusGeometry(0.095, 0.012, 6, 16), c * 1.0 + -s * d, s * 1.0 + c * d, 0, Math.PI / 2, 0, q);
      for (const z of [-0.079, 0.079]) k.put(i % 3 ? 'cyan' : 'amber', new THREE.BoxGeometry(0.028, 0.016, 0.006), c * 1.04, s * 1.04, z, 0, 0, q);
      k.rod('dark', [c * 1.0, s * 1.0, 0.06], [Math.cos(a + 0.079) * 1.12, Math.sin(a + 0.079) * 1.12, 0.07], 0.008);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a), q = a - Math.PI / 2;
      k.put('hull', new THREE.BoxGeometry(0.2, 0.17, 0.3), c * 1.18, s * 1.18, 0, 0, 0, q);
      k.put('gold', new THREE.BoxGeometry(0.13, 0.09, 0.36), c * 1.27, s * 1.27, 0, 0, 0, q);
      for (const z of [-0.12, 0, 0.12]) k.put('radiator', new THREE.BoxGeometry(0.008, 0.17, 0.07), c * 1.39, s * 1.39, z, 0, 0, q);
      k.lamp(c * 1.3, s * 1.3, 0.21, CYAN, 3.2);
    }
    const parts = {};
    k.put('gold', new THREE.TorusGeometry(0.8, 0.022, 8, 80), 0, 0, 0, 0, 0, 0, parts);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, q = a - Math.PI / 2;
      k.put('dark', new THREE.BoxGeometry(0.05, 0.085, 0.06), Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0, 0, 0, q, parts);
      k.put('cyan', new THREE.BoxGeometry(0.018, 0.012, 0.018), Math.cos(a) * 0.745, Math.sin(a) * 0.745, 0, 0, 0, q, parts);
    }
    k.spinners.push({ parts, z: 0, speed: 0.7 });
  },

  // the temple-city (stands on the ground: y is up, the great stairs face +z). curve: how the ground falls away
  ziggurat: (curve, town = true) => (k) => {
    const r = chance(43), step = 0.26;
    const terrace = (w, y, h, mat = 'stone') => { const g = new THREE.CylinderGeometry((w - h * 0.28) * Math.SQRT1_2, w * Math.SQRT1_2, h, 4, 1); g.rotateY(Math.PI / 4); const flat = g.toNonIndexed(); flat.computeVertexNormals(); k.put(mat, flat, 0, y + h / 2, 0); };
    const widths = [1.9, 1.45, 1.08, 0.76], heights = [0.46, 0.34, 0.28, 0.24];
    let y = 0;
    widths.forEach((w, i) => {
      terrace(w, y, heights[i]);
      const top = w - heights[i] * 0.28;
      k.box('paving', top * 1.02, 0.016, top * 1.02, 0, y + heights[i] + 0.006, 0);
      // buttresses down the walls, a low parapet, planting and lamps
      const n = Math.round(w * 6);
      for (let j = 0; j < n; j++) {
        const u = -w / 2 + ((j + 0.5) * w) / n;
        for (const [px, pz, rx, rz] of [[u, w / 2 - heights[i] * 0.07, -0.14, 0], [u, -w / 2 + heights[i] * 0.07, 0.14, 0], [w / 2 - heights[i] * 0.07, u, 0, 0.14], [-w / 2 + heights[i] * 0.07, u, 0, -0.14]]) {
          if (i === 0 && pz > 0.5 && Math.abs(px) < 0.62) continue; // the stairs are here
          k.box('brick', rz ? 0.03 : w / n * 0.36, heights[i] * 0.96, rz ? w / n * 0.36 : 0.03, px * (rz ? 1 : 0.96), y + heights[i] / 2, pz * (rz ? 0.96 : 1), rx, 0, rz);
        }
      }
      const wall = town ? 0.035 : 0.012; // on the ground, low enough to look over
      for (const side of [-1, 1]) { k.box('brick', top, wall, 0.016, 0, y + heights[i] + wall / 2 + 0.012, side * (top / 2)); k.box('brick', 0.016, wall, top, side * (top / 2), y + heights[i] + wall / 2 + 0.012, 0); }
      if (i < 3) for (let j = 0; j < 26; j++) { const a = r() * TAU, e = top / 2 - 0.06 - r() * 0.05, qx = Math.cos(a), qz = Math.sin(a), m = Math.max(Math.abs(qx), Math.abs(qz)); if (!(qz / m > 0.9 && Math.abs(qx / m) < 0.4)) k.ball('leaf', 0.018 + r() * 0.026, (qx / m) * e, y + heights[i] + 0.035, (qz / m) * e); }
      const post = town ? 1 : 0.45;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.box('dark', 0.025 * post * post, 0.07 * post, 0.025 * post * post, sx * top / 2, y + heights[i] + 0.07 * post, sz * top / 2); k.box('warm', 0.02 * post, 0.026 * post, 0.02 * post, sx * top / 2, y + heights[i] + 0.115 * post, sz * top / 2); }
      y += heights[i];
    });
    // three great stairs to the first terrace: one straight out in front, two hugging the front wall
    const first = heights[0];
    const stair = (from, to, n, wide, along) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, p = [from[0] + (to[0] - from[0]) * t, from[2] + (to[2] - from[2]) * t], h = from[1] + (to[1] - from[1]) * ((i + 1) / n);
        const run = Math.abs(along ? to[0] - from[0] : to[2] - from[2]) / n;
        k.box('brick', along ? run * 1.05 : wide, h, along ? wide : run * 1.05, p[0], h / 2, p[1]);
      }
    };
    stair([0, 0, 1.95], [0, first, 0.9], 20, 0.24, false);
    for (const s of [-1, 1]) {
      stair([s * 0.98, 0, 1.04], [s * 0.17, first, 1.04], 18, 0.16, true);
      for (let i = 0; i <= 10; i++) { const t = i / 10; k.box('brick', 0.03, first * t + 0.07, 0.03, s * 0.15, (first * t + 0.07) / 2, 1.95 - 1.05 * t); }
    }
    // the gatehouse where they meet, and the single stair on upwards
    for (const s of [-1, 1]) k.box('brick', 0.14, 0.24, 0.16, s * 0.19, first + 0.12, 0.86);
    k.box('brick', 0.52, 0.07, 0.17, 0, first + 0.27, 0.86); k.box('warm', 0.15, 0.17, 0.01, 0, first + 0.09, 0.82);
    let z = 0.82, h = first;
    for (let i = 1; i < widths.length; i++) {
      const next = h + heights[i], zn = widths[i] / 2 - heights[i] * 0.14;
      for (let j = 0; j < 12; j++) { const t = (j + 0.5) / 12; k.box('brick', 0.17, (next - h) * ((j + 1) / 12), (z - zn) / 12 + 0.004, 0, h + ((next - h) * (j + 1)) / 24, z + (zn - z) * t); }
      z = zn - 0.06; h = next;
    }
    // the shrine
    k.box('brick', 0.38, 0.18, 0.3, 0, y + 0.09, 0);
    k.box('gold', 0.44, 0.03, 0.36, 0, y + 0.195, 0); k.box('gold', 0.24, 0.09, 0.2, 0, y + 0.255, 0); k.box('gold', 0.29, 0.02, 0.25, 0, y + 0.31, 0);
    for (let i = 0; i < 6; i++) k.put('gold', new THREE.CylinderGeometry(0.012, 0.014, 0.18, 8), -0.17 + i * 0.068, y + 0.09, 0.175);
    k.box('warm', 0.07, 0.11, 0.008, 0, y + 0.055, 0.153);
    if (!town) return; // on the ground the city is built full size, street by street
    // the city round about: houses, courtyards, streets lit at night
    for (let i = 0; i < 300; i++) {
      const a = r() * TAU, d = 1.52 + Math.pow(r(), 1.2) * 0.66, px = Math.cos(a) * d, pz = Math.sin(a) * d;
      if ((Math.abs(px) < 0.34 && pz > 0) || (Math.abs(px) < 1.15 && pz > 0 && pz < 2.05)) continue; // the processional way and the stairs
      if (Math.abs(((a / TAU) * 8) % 1 - 0.5) < 0.07) continue; // streets
      const w = 0.045 + r() * 0.085, hh = 0.022 + Math.pow(r(), 2) * 0.1, dd = 0.045 + r() * 0.075, down = -d * d * curve, turn = -a + (r() - 0.5) * 0.3;
      k.box('plaster', w, hh + 0.12, dd, px, down + hh / 2 - 0.06, pz, 0, turn, 0);
      if (r() < 0.4) k.box('paving', w * 0.8, 0.012, dd * 0.8, px, down + hh + 0.006, pz, 0, turn, 0);
      if (r() < 0.1) k.put('gold', new THREE.SphereGeometry(w * 0.32, 10, 6, 0, TAU, 0, Math.PI / 2), px, down + hh + 0.01, pz);
      if (r() < 0.3) k.ball('leaf', 0.02 + r() * 0.025, px + 0.1, down + 0.02, pz + 0.06);
      if (r() < 0.55) k.box('warm', 0.014, 0.014, 0.014, px - Math.cos(a) * 0.1, down + 0.02, pz - Math.sin(a) * 0.1); // street lamps
    }
    for (let i = 0; i < 6; i++) { const zz = 2.02 + i * 0.065; for (const s of [-1, 1]) { k.box('warm', 0.012, 0.012, 0.012, s * 0.26, -zz * zz * curve + 0.05, zz); k.box('dark', 0.008, 0.05, 0.008, s * 0.26, -zz * zz * curve + 0.025, zz); } }
    for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU; k.box('brick', 0.11, 0.22, 0.035, Math.cos(a) * 1.42, -0.06, Math.sin(a) * 1.42, 0, -a + Math.PI / 2, 0); }
  },
};
