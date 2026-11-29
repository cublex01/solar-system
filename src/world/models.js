// Ship, spacecraft and structure models, all drawn in code: the Nibiran fleet, the ISS, JWST, Voyager,
// the Great Ziggurat, the shipyard, ring gates and the Ark. Also the swirling portal shader used by gates and the wormhole.
import * as THREE from 'three';

const sharedMats = {};
const shared = (key, make) => (sharedMats[key] ||= make());
let _emblemTex;

// a glowing winged disc, the old Mesopotamian symbol, used as the Nibirans' emblem
export function emblemTexture() {
  if (_emblemTex) return _emblemTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.translate(128, 120);
  x.lineCap = 'round';
  x.strokeStyle = 'rgba(255,236,190,1)';
  x.shadowColor = 'rgba(255,190,100,0.95)';
  x.shadowBlur = 10;
  x.lineWidth = 4;
  x.beginPath(); x.arc(0, 0, 21, 0, 6.2832); x.stroke();
  x.lineWidth = 2.5;
  x.beginPath(); x.arc(0, 0, 11, 0, 6.2832); x.stroke();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      x.lineWidth = 3.2 - i * 0.25;
      x.beginPath();
      x.moveTo(side * 24, -3 + i * 4.2);
      x.quadraticCurveTo(side * (62 + i * 6), -22 + i * 9, side * (112 - i * 3), -6 + i * 12);
      x.stroke();
    }
  }
  x.lineWidth = 3;
  for (const d of [-1, 0, 1]) { x.beginPath(); x.moveTo(d * 7, 24); x.lineTo(d * 16, 58); x.stroke(); }
  _emblemTex = new THREE.CanvasTexture(c);
  _emblemTex.colorSpace = THREE.SRGBColorSpace;
  return _emblemTex;
}

export const FLAME = { cyan: new THREE.Color(0.35, 1.1, 1.7), gold: new THREE.Color(1.7, 1.1, 0.45), violet: new THREE.Color(1.1, 0.6, 1.8) };

// Builds a ship into group g. L = length (nose toward +Z). cls: cruiser | shuttle | courier | freighter | clipper
export function buildShip(g, cls, L, flame = 'cyan') {
  const hull = shared('hull', () => new THREE.MeshStandardMaterial({ color: 0xd6dcf2, metalness: 0.85, roughness: 0.28, emissive: 0x1c2450, emissiveIntensity: 0.6 }));
  const gold = shared('goldhull', () => new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: 0.9, roughness: 0.3, emissive: 0x4a3410, emissiveIntensity: 0.6 }));
  const dark = shared('darkhull', () => new THREE.MeshStandardMaterial({ color: 0x3a3f66, metalness: 0.7, roughness: 0.45, emissive: 0x121634 }));
  const cyanWin = shared('cwin', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.6, 1.8) }));
  const amberWin = shared('awin', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.3, 0.6) }));
  const flameMat = shared('flame' + flame, () => new THREE.MeshBasicMaterial({ color: FLAME[flame], transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const anim = (g.userData.anim = { flames: [], blink: [], spin: [] });
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, ry = 0, rz = 0) => add(new THREE.BoxGeometry(w * L, h * L, d * L), mat, x * L, y * L, z * L, 0, ry, rz);
  const nozzle = (x, y, z, r, len) => {
    add(new THREE.CylinderGeometry(r * L, r * 1.25 * L, 0.05 * L, 10), dark, x * L, y * L, z * L, Math.PI / 2, 0, 0);
    const fg = new THREE.ConeGeometry(r * 0.95 * L, len * L, 10, 1, true);
    fg.translate(0, (len * L) / 2, 0);
    const f = new THREE.Mesh(fg, flameMat);
    f.position.set(x * L, y * L, (z - 0.03) * L);
    f.rotation.x = -Math.PI / 2;
    f.userData = { ph: Math.random() * 6, base: 1 };
    g.add(f);
    anim.flames.push(f);
  };
  const light = (x, y, z, color) => {
    const mat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2) });
    add(new THREE.SphereGeometry(0.012 * L, 6, 4), mat, x * L, y * L, z * L);
    anim.blink.push({ mat, base: color.clone().multiplyScalar(2), ph: Math.random() * 6, rate: 3 + Math.random() * 3 });
  };
  const nose = (r, len, z, mat) => add(new THREE.ConeGeometry(r * L, len * L, 12), mat, 0, 0, z * L, Math.PI / 2, 0, 0);

  if (cls === 'cruiser') {
    // a stepped, ziggurat-like hull: wide base, three narrowing tiers on top
    box(0.22, 0.1, 0.78, hull, 0, 0, 0);
    nose(0.11, 0.3, 0.52, hull);
    box(0.16, 0.04, 0.52, gold, 0, 0.07, -0.04);
    box(0.11, 0.04, 0.34, hull, 0, 0.11, -0.04);
    box(0.06, 0.04, 0.17, gold, 0, 0.15, -0.04);
    box(0.28, 0.12, 0.13, dark, 0, 0, -0.45);
    box(0.012, 0.012, 0.6, cyanWin, 0.112, 0.012, 0.02);
    box(0.012, 0.012, 0.6, cyanWin, -0.112, 0.012, 0.02);
    box(0.012, 0.012, 0.42, amberWin, 0.112, -0.022, 0.0);
    box(0.012, 0.012, 0.42, amberWin, -0.112, -0.022, 0.0);
    for (const s of [-1, 1]) {
      box(0.2, 0.014, 0.3, gold, s * 0.2, -0.01, -0.22, s * 0.45);
      box(0.006, 0.05, 0.26, cyanWin, s * 0.27, -0.01, -0.3, s * 0.45);
    }
    nozzle(-0.085, 0, -0.52, 0.034, 0.3);
    nozzle(0, 0, -0.52, 0.04, 0.38);
    nozzle(0.085, 0, -0.52, 0.034, 0.3);
    const ring = add(new THREE.TorusGeometry(0.1 * L, 0.006 * L, 6, 28), gold, 0, 0, 0.2 * L);
    anim.spin.push({ obj: ring, speed: 0.9 });
    light(-0.225, 0, -0.05, new THREE.Color(1, 0.1, 0.1));
    light(0.225, 0, -0.05, new THREE.Color(0.1, 1, 0.2));
    light(0, 0.17, -0.1, new THREE.Color(1, 1, 1));
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.6, 1.3, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(0.2 * L);
    em.position.set(0, 0.27 * L, -0.04 * L);
    g.add(em);
  } else if (cls === 'shuttle') {
    box(0.3, 0.12, 0.56, hull, 0, 0, -0.05);
    nose(0.13, 0.3, 0.38, hull);
    box(0.2, 0.04, 0.2, cyanWin, 0, 0.06, 0.1);
    box(0.5, 0.02, 0.16, gold, 0, -0.02, -0.2);
    nozzle(-0.08, 0, -0.34, 0.05, 0.4);
    nozzle(0.08, 0, -0.34, 0.05, 0.4);
    light(-0.3, 0, -0.15, new THREE.Color(1, 0.1, 0.1));
    light(0.3, 0, -0.15, new THREE.Color(0.1, 1, 0.2));
  } else if (cls === 'courier') {
    nose(0.07, 0.55, 0.28, hull);
    box(0.12, 0.08, 0.52, hull, 0, 0, -0.2);
    for (const s of [-1, 1]) { box(0.22, 0.012, 0.22, gold, s * 0.14, 0, -0.32, s * 0.6); box(0.012, 0.1, 0.2, hull, s * 0.07, 0.06, -0.38); }
    box(0.014, 0.014, 0.4, cyanWin, 0, 0.045, -0.15);
    nozzle(0, 0, -0.47, 0.05, 0.55);
    light(0, 0.1, -0.4, new THREE.Color(1, 0.3, 0.3));
  } else if (cls === 'freighter') {
    box(0.12, 0.12, 1, dark, 0, 0, 0);
    nose(0.08, 0.2, 0.58, hull);
    const tint = [0x8fa6ff, 0xc99aff, 0xffc98a, 0x9be8d6];
    for (let i = 0; i < 5; i++) {
      const cm = shared('cont' + (i % 4), () => new THREE.MeshStandardMaterial({ color: tint[i % 4], metalness: 0.5, roughness: 0.5, emissive: tint[i % 4], emissiveIntensity: 0.18 }));
      box(0.3, 0.2, 0.14, cm, 0, 0, -0.34 + i * 0.17);
    }
    box(0.34, 0.24, 0.1, dark, 0, 0, -0.5);
    nozzle(-0.09, 0.04, -0.57, 0.045, 0.34);
    nozzle(0.09, 0.04, -0.57, 0.045, 0.34);
    nozzle(0, -0.07, -0.57, 0.045, 0.34);
    light(-0.17, 0.1, 0.0, new THREE.Color(1, 0.1, 0.1));
    light(0.17, 0.1, 0.0, new THREE.Color(0.1, 1, 0.2));
  } else if (cls === 'clipper') {
    // a slim hull trailing a big golden solar sail
    box(0.1, 0.1, 0.6, hull, 0, 0, 0.1);
    nose(0.06, 0.24, 0.52, gold);
    add(new THREE.CylinderGeometry(0.008 * L, 0.008 * L, 0.7 * L, 6), gold, 0, 0.18 * L, -0.12 * L);
    const sailMat = shared('sail', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 0.5), transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    add(new THREE.PlaneGeometry(0.9 * L, 0.62 * L), sailMat, 0, 0.17 * L, -0.22 * L, 0, 0, 0);
    nozzle(0, 0, -0.22, 0.035, 0.22);
    light(0, 0.07, 0.3, new THREE.Color(1, 1, 1));
  }
  return g;
}

export function animateShip(g, t, dt) {
  const a = g.userData.anim;
  if (!a) return;
  for (const f of a.flames) f.scale.y = f.userData.base * (0.78 + 0.28 * Math.sin(t * 38 + f.userData.ph) + 0.1 * Math.sin(t * 93 + f.userData.ph * 2));
  for (const b of a.blink) b.mat.color.copy(b.base).multiplyScalar(Math.sin(t * b.rate + b.ph) > 0.55 ? 1 : 0.18);
  for (const s of a.spin) s.obj.rotation.z += s.speed * dt;
  if (a.timeU) a.timeU.value = t;
  if (a.spark) a.spark.material.opacity = 0.35 + 0.65 * Math.random();
  if (a.pulse) a.pulse.material.opacity = 0.35 + 0.15 * Math.sin(t * 2.2);
}

// spacecraft and Nibiran structures, picked by def.model
export function makeCraftModel(def) {
  const g = new THREE.Group();
  const R = def.radius;
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, metalness: 0.8, roughness: 0.35, emissive: 0x3a2a0a });
  const white = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.55, emissive: 0x2a2a2a, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18305f, metalness: 0.4, roughness: 0.4, emissive: 0x0a1630 });
  const add = (geo, mat, p, rot) => {
    const m = new THREE.Mesh(geo, mat);
    if (p) m.position.set(...p);
    if (rot) m.rotation.set(...rot);
    g.add(m);
    return m;
  };
  if (def.model === 'voyager') {
    add(new THREE.SphereGeometry(R * 0.95, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), white, [0, 0, R * 0.4], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.7, R * 0.4, R * 0.7), gold, [0, 0, -R * 0.1]);
    add(new THREE.CylinderGeometry(R * 0.025, R * 0.025, R * 2.4, 6), white, [R * 1.0, 0, -R * 0.3], [0, 0, Math.PI / 2]);
    add(new THREE.BoxGeometry(R * 0.3, R * 0.2, R * 0.3), gold, [R * 2.1, 0, -R * 0.3]);
    add(new THREE.CylinderGeometry(R * 0.02, R * 0.02, R * 2.6, 6), white, [-R * 1.2, 0, -R * 0.2], [0, 0, Math.PI / 2]);
  } else if (def.model === 'iss') {
    add(new THREE.BoxGeometry(R * 3.4, R * 0.1, R * 0.1), white);
    for (const x of [-1.5, -0.7, 0.7, 1.5]) add(new THREE.BoxGeometry(R * 0.55, R * 0.03, R * 1.1), dark, [x * R, 0, 0]);
    add(new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 1.4, 10), white, [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.3, R * 0.3), gold, [0, R * 0.2, 0]);
  } else if (def.model === 'jwst') {
    add(new THREE.CylinderGeometry(R * 0.62, R * 0.62, R * 0.06, 6), gold, [0, R * 0.25, 0]);
    add(new THREE.BoxGeometry(R * 1.9, R * 0.03, R * 1.1), new THREE.MeshStandardMaterial({ color: 0xb8c0d8, metalness: 0.5, roughness: 0.4, emissive: 0x1a1e2c, side: THREE.DoubleSide }), [0, -R * 0.12, 0]);
    add(new THREE.CylinderGeometry(R * 0.04, R * 0.04, R * 0.5, 6), white, [0, R * 0.0, 0]);
  } else if (def.model === 'nibship') {
    buildShip(g, 'cruiser', R * 5.2, 'cyan'); // the flagship Solace
  } else if (def.model === 'nibzig') {
    // the Great Ziggurat: seven glowing tiers, a base ring of lights, a guiding beam and the winged-disc emblem
    const stone = shared('zig', () => new THREE.MeshStandardMaterial({ color: 0xe8c98c, roughness: 0.8, emissive: 0x7a4a14, emissiveIntensity: 0.9 }));
    const edge = shared('zigedge', () => new THREE.LineBasicMaterial({ color: new THREE.Color(2, 1.35, 0.6) }));
    const h = R * 0.26;
    for (let i = 0; i < 7; i++) {
      const w = R * 2 * (1 - 0.115 * i);
      const geo = new THREE.BoxGeometry(w, h, w);
      const m = add(geo, stone, [0, i * h + h / 2, 0]);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge);
      e.position.copy(m.position);
      g.add(e);
    }
    const n = 28, lp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) lp.set([Math.cos((i / n) * 6.2832) * R * 1.4, 0.02, Math.sin((i / n) * 6.2832) * R * 1.4], i * 3);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    const ring = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(2, 1.5, 0.8), size: 2.6, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.frustumCulled = false;
    g.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.035, R * 0.05, R * 8, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.2, 0.5), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 7 * h + R * 4;
    g.add(beam);
    g.userData.anim = { flames: [], blink: [], spin: [], pulse: beam };
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.8, 1.4, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 2.6);
    em.position.y = 7 * h + R * 1.5;
    g.add(em);
  } else if (def.model === 'nibyard') {
    // an open gantry with a half-built cruiser inside, ringed by work lights and sparks
    const beamM = shared('beam', () => new THREE.MeshStandardMaterial({ color: 0x9aa6d6, metalness: 0.8, roughness: 0.4, emissive: 0x20284e }));
    const lit = shared('yardlit', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.25, 0.6) }));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(new THREE.BoxGeometry(R * 0.07, R * 0.07, R * 6), beamM, [sx * R * 0.95, sy * R * 0.65, 0]);
    for (const z of [-2.6, -1.3, 0, 1.3, 2.6]) {
      add(new THREE.BoxGeometry(R * 1.95, R * 0.05, R * 0.05), beamM, [0, R * 0.65, z * R]);
      add(new THREE.BoxGeometry(R * 1.95, R * 0.05, R * 0.05), beamM, [0, -R * 0.65, z * R]);
      add(new THREE.BoxGeometry(R * 0.05, R * 1.35, R * 0.05), beamM, [R * 0.95, 0, z * R]);
      add(new THREE.BoxGeometry(R * 0.05, R * 1.35, R * 0.05), beamM, [-R * 0.95, 0, z * R]);
      add(new THREE.SphereGeometry(R * 0.04, 6, 4), lit, [R * 0.95, R * 0.65, z * R]);
      add(new THREE.SphereGeometry(R * 0.04, 6, 4), lit, [-R * 0.95, -R * 0.65, z * R]);
    }
    const ship = new THREE.Group();
    buildShip(ship, 'cruiser', R * 3.6, 'gold');
    ship.position.z = -R * 0.3;
    g.add(ship);
    const n = 40, sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) sp.set([(Math.random() - 0.5) * R * 1.8, (Math.random() - 0.5) * R * 1.2, (Math.random() - 0.5) * R * 5.2], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(2.2, 1.6, 0.8), size: 2.4, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false;
    g.add(sparks);
    g.userData.anim = ship.userData.anim;
    g.userData.anim.spark = sparks;
  } else if (def.model === 'nibgate') {
    // a ring gate: metal ring with fins, a spinning inner ring, a shimmering throat and blinking lights
    const metal = shared('gatemetal', () => new THREE.MeshStandardMaterial({ color: 0xc9d4ff, metalness: 0.9, roughness: 0.25, emissive: 0x233a7a, emissiveIntensity: 0.7 }));
    const goldG = shared('gategold', () => new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: 0.9, roughness: 0.3, emissive: 0x4a3410, emissiveIntensity: 0.6 }));
    const anim = (g.userData.anim = { flames: [], blink: [], spin: [] });
    add(new THREE.TorusGeometry(R, R * 0.09, 10, 56), metal);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(new THREE.BoxGeometry(R * 0.16, R * 0.16, R * 0.34), goldG, [Math.cos(a) * R, Math.sin(a) * R, 0], [0, 0, a]);
    }
    const inner = add(new THREE.TorusGeometry(R * 0.8, R * 0.025, 6, 44), goldG);
    anim.spin.push({ obj: inner, speed: 0.7 });
    const u = { uTime: { value: 0 }, uC1: { value: new THREE.Color(0.08, 0.25, 0.9) }, uC2: { value: new THREE.Color(0.3, 0.95, 1.0) } };
    const throat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), portalMaterial(u));
    throat.material.side = THREE.DoubleSide;
    throat.scale.setScalar(R * 0.74 * 1.6);
    g.add(throat);
    anim.timeU = u.uTime;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      const base = new THREE.Color(0.4, 1.4, 1.7);
      const mat = new THREE.MeshBasicMaterial({ color: base.clone() });
      add(new THREE.SphereGeometry(R * 0.035, 6, 4), mat, [Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02, R * 0.1]);
      anim.blink.push({ mat, base, ph: i * 0.55, rate: 2.2 });
    }
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 1.1);
    em.position.set(0, R * 1.7, 0);
    g.add(em);
  } else if (def.model === 'nibark') {
    // the Ark: a city on a spine, with a stepped prow, three spinning habitat rings, golden sails and seven engines
    const hullA = shared('arkhull', () => new THREE.MeshStandardMaterial({ color: 0xd6dcf2, metalness: 0.85, roughness: 0.3, emissive: 0x1c2450, emissiveIntensity: 0.6 }));
    const goldA = shared('arkgold', () => new THREE.MeshStandardMaterial({ color: 0xe6c27a, metalness: 0.9, roughness: 0.3, emissive: 0x4a3410, emissiveIntensity: 0.6 }));
    const darkA = shared('arkdark', () => new THREE.MeshStandardMaterial({ color: 0x3a3f66, metalness: 0.7, roughness: 0.45, emissive: 0x121634 }));
    const flameA = shared('flamecyan', () => new THREE.MeshBasicMaterial({ color: FLAME.cyan, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    const sailA = shared('sail', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 0.5), transparent: true, opacity: 0.42, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    const anim = (g.userData.anim = { flames: [], blink: [], spin: [] });
    add(new THREE.CylinderGeometry(R * 0.16, R * 0.2, R * 4.6, 16), hullA, [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.95, R * 0.55, R * 1.3), goldA, [0, 0, R * 1.95]);
    add(new THREE.BoxGeometry(R * 0.72, R * 0.3, R * 0.95), hullA, [0, R * 0.42, R * 1.95]);
    add(new THREE.BoxGeometry(R * 0.46, R * 0.3, R * 0.6), goldA, [0, R * 0.72, R * 1.95]);
    add(new THREE.BoxGeometry(R * 0.24, R * 0.3, R * 0.3), hullA, [0, R * 1.02, R * 1.95]);
    add(new THREE.ConeGeometry(R * 0.4, R * 0.8, 12), hullA, [0, 0, R * 2.85], [Math.PI / 2, 0, 0]);
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 1.9);
    em.position.set(0, R * 1.95, R * 1.95);
    g.add(em);
    for (const [rad, z, spd] of [[1.15, 0.7, 0.35], [1.45, -0.3, -0.28], [0.95, -1.2, 0.4]]) {
      const ringG = new THREE.Group();
      ringG.position.z = z * R;
      const tor = new THREE.Mesh(new THREE.TorusGeometry(rad * R, R * 0.07, 8, 64), goldA);
      ringG.add(tor);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.018, R * 0.018, rad * R, 5), hullA);
        strut.position.set(Math.cos(a) * rad * R * 0.5, Math.sin(a) * rad * R * 0.5, 0);
        strut.rotation.z = a + Math.PI / 2;
        ringG.add(strut);
      }
      const n = 90, wp = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) wp.set([Math.cos((i / n) * 6.2832) * rad * R, Math.sin((i / n) * 6.2832) * rad * R, (i % 2 ? 1 : -1) * R * 0.05], i * 3);
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.BufferAttribute(wp, 3));
      const wins = new THREE.Points(wg, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 1.4, 0.9), size: 2.3, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      wins.frustumCulled = false;
      ringG.add(wins);
      g.add(ringG);
      anim.spin.push({ obj: ringG, speed: spd });
    }
    add(new THREE.BoxGeometry(R * 1.2, R * 1.0, R * 0.8), darkA, [0, 0, -R * 2.2]);
    const pts = [[0, 0]];
    for (let i = 0; i < 6; i++) pts.push([Math.cos((i / 6) * 6.2832) * R * 0.36, Math.sin((i / 6) * 6.2832) * R * 0.36]);
    for (const [x, y] of pts) {
      add(new THREE.CylinderGeometry(R * 0.13, R * 0.16, R * 0.12, 10), darkA, [x, y, -R * 2.62], [Math.PI / 2, 0, 0]);
      const fg = new THREE.ConeGeometry(R * 0.15, R * 2.2, 10, 1, true);
      fg.translate(0, R * 1.1, 0);
      const f = new THREE.Mesh(fg, flameA);
      f.position.set(x, y, -R * 2.68);
      f.rotation.x = -Math.PI / 2;
      f.userData = { ph: Math.random() * 6, base: 1 };
      g.add(f);
      anim.flames.push(f);
    }
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(R * 0.03, R * 0.03, R * 1.8, 6), goldA, [s * R * 0.9, 0, -R * 0.3], [0, 0, Math.PI / 2]);
      add(new THREE.PlaneGeometry(R * 2.4, R * 1.5), sailA, [s * R * 2.1, 0, -R * 0.3], [-Math.PI / 2, 0, 0]);
    }
    for (const [x, y, z, c] of [[-0.62, 0, 1.95, new THREE.Color(1, 0.1, 0.1)], [0.62, 0, 1.95, new THREE.Color(0.1, 1, 0.2)], [0, 1.15, 1.95, new THREE.Color(1, 1, 1)], [0, 0.55, -2.6, new THREE.Color(1, 1, 1)]]) {
      const base = c.clone().multiplyScalar(2);
      const mat = new THREE.MeshBasicMaterial({ color: base.clone() });
      add(new THREE.SphereGeometry(R * 0.05, 6, 4), mat, [x * R, y * R, z * R]);
      anim.blink.push({ mat, base, ph: Math.random() * 6, rate: 2.5 });
    }
  } else if (def.model === 'nibhub') {
    // a hub on the orbital ring: a lit habitat block with dock arms
    const body = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, metalness: 0.6, roughness: 0.35, emissive: 0x1a5a7a });
    const lights = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.5, 1.7) });
    add(new THREE.BoxGeometry(R * 1.6, R * 0.5, R * 1.6), body);
    add(new THREE.CylinderGeometry(R * 0.25, R * 0.25, R * 1.9, 10), body, [0, R * 0.5, 0]);
    for (const a of [0, 1, 2, 3]) add(new THREE.BoxGeometry(R * 0.12, R * 0.12, R * 1.1), body, [Math.cos(a * 1.571) * R * 1.2, 0, Math.sin(a * 1.571) * R * 1.2], [0, -a * 1.571 + 1.571, 0]);
    add(new THREE.SphereGeometry(R * 0.2, 10, 8), lights, [0, R * 1.5, 0]);
  } else if (def.model === 'nibtip') {
    // the elevator's top station: a counterweight sphere with a ring and a launch spar
    const body = new THREE.MeshStandardMaterial({ color: 0xffe3b8, metalness: 0.6, roughness: 0.35, emissive: 0x7a5a2a });
    const lights = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 0.8) });
    add(new THREE.SphereGeometry(R * 0.8, 20, 14), body);
    add(new THREE.TorusGeometry(R * 1.2, R * 0.1, 8, 36), body, [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(R * 0.06, R * 0.06, R * 3, 6), body, [R * 1.5, 0, 0], [0, 0, Math.PI / 2]);
    add(new THREE.SphereGeometry(R * 0.18, 8, 6), lights, [R * 3, 0, 0]);
  }
  return g;
}

export function portalMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform vec3 uC1; uniform vec3 uC2;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        float rr = length(p) * 1.6;            // distance in mouth radii; the plane reaches 1.6
        if (rr > 1.6) discard;
        float a = atan(p.y, p.x);
        vec3 col = vec3(0.0); float alpha = 0.0;
        if (rr < 1.0) {                        // the throat: a swirling tunnel
          float d = 0.28 / (rr + 0.04);
          float sw = a * 0.9 + d * 1.6 - uTime * 0.7;
          float bands = n(vec2(sw * 2.0, d * 2.2 - uTime * 1.4));
          float arms = 0.5 + 0.5 * sin(sw * 3.0 + n(vec2(d * 3.0, a * 2.0)) * 4.0);
          float core = smoothstep(0.7, 0.0, rr);
          col = mix(uC1, uC2, bands) * (0.06 + 0.5 * arms * bands) + uC2 * core * core * 0.3;
          vec2 sp = vec2(a * 5.0, d * 4.0 - uTime * 2.2);
          col += vec3(step(0.982, h(floor(sp * 7.0)))) * (0.4 + core) * 0.9;   // stars streaming past
          alpha = 1.0;
        }
        float rim = exp(-pow((rr - 1.04) / 0.1, 2.0)) * (0.7 + 0.5 * n(vec2(a * 5.0 + uTime * 1.2, uTime * 0.5)));
        float halo = exp(-max(rr - 1.0, 0.0) * 3.2) * 0.16;
        col += uC2 * (rim * 1.1 + halo) + uC1 * halo * 0.7;
        alpha = max(alpha, clamp(rim + halo * 0.9, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }`,
    transparent: true,
    depthWrite: false,
  });
}
