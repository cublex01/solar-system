// The launch pad: a rocket standing on its mount, a tower with a lift, and a walkway across to the capsule on top.
// It is laid out the way real crewed launches are (strap-on boosters, a first stage, a second stage, the capsule and
// its escape mast), with the sizes squeezed to fit the desert. Imaginary, like the lab that runs it.
import * as THREE from 'three';

export const CAB = 26.3;   // how high the walkway is

export function createRocketSite(env, at) {
  const group = new THREE.Group(); group.position.set(at.x, 0, at.z);   // the pad and the tower, which stay
  const stack = new THREE.Group(), core = new THREE.Group(), upper = new THREE.Group(); stack.add(core, upper);   // the rocket, which goes
  group.add(stack);
  const std = (color, roughness, metalness, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: 0.7, fog: false, ...more });
  const white = std(0xeef1f5, 0.4, 0.2), black = std(0x17191d, 0.55, 0.3), steel = std(0x8a94a3, 0.4, 0.85), dark = std(0x39414d, 0.7, 0.4);
  const orange = std(0xff6a1f, 0.5, 0.2), concrete = std(0x6e6a64, 0.95, 0), red = std(0xc2452f, 0.55, 0.35), glass = std(0x0c1a2c, 0.1, 0.9);
  const glow = (color, o = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, toneMapped: false, fog: false, depthWrite: o >= 1, blending: o < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const tube = (parent, r0, r1, y0, y1, mat, x = 0, z = 0) => add(parent, new THREE.CylinderGeometry(r1, r0, y1 - y0, 40), mat, x, (y0 + y1) / 2, z);
  const box = (parent, w, h, d, mat, x, y, z) => add(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const beam = (parent, a, b, r, mat) => {
    const from = new THREE.Vector3(...a), along = new THREE.Vector3(...b).sub(from), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, along.length(), 8), mat);
    m.position.copy(from).addScaledVector(along, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()); parent.add(m); return m;
  };
  const bellShape = [[0.62, 0], [0.55, 0.3], [0.4, 0.75], [0.26, 1.05], [0.3, 1.2]].map(([r, y]) => new THREE.Vector2(r, y)), bellGeo = new THREE.LatheGeometry(bellShape, 28);
  const bellMat = std(0x4b4038, 0.35, 0.9, { side: THREE.DoubleSide });
  const bell = (parent, x, y, z, k = 1) => { const m = add(parent, bellGeo, bellMat, x, y, z); m.scale.setScalar(k); return m; };
  const flame = (parent, x, y, z, r, long) => {
    const f = new THREE.Group(); f.position.set(x, y, z); f.visible = false; parent.add(f);
    for (const [wide, h, color, o] of [[1, 1, 0xff8a2a, 0.45], [0.66, 0.72, 0xffc766, 0.6], [0.36, 0.42, 0xfff6e0, 0.95]]) add(f, new THREE.ConeGeometry(r * wide, long * h, 24, 1, true), glow(color, o), 0, -long * h / 2, 0).rotation.x = Math.PI;
    return f;
  };
  const words = (text, w, h, ink, back) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
    const g = c.getContext('2d'); g.fillStyle = back; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(c.height * 0.55)}px sans-serif`; g.fillText(text, c.width / 2, c.height / 2, c.width - 16);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  };

  // ----- the first stage and its five engines, with the black band where it lets go of the second
  tube(core, 1.6, 1.6, 2.4, 19.4, white); tube(core, 1.63, 1.63, 2.4, 3.6, black); tube(core, 1.63, 1.63, 19.4, 20.6, black);
  for (const y of [7.5, 14]) tube(core, 1.62, 1.62, y, y + 0.18, steel);
  for (const [x, z] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) bell(core, x, 1.2, z, 0.75);
  {   // the name runs up the side, wrapped to the curve of the stage
    const c = document.createElement('canvas'); c.width = 96; c.height = 640;
    const g = c.getContext('2d'); g.translate(48, 320); g.rotate(-Math.PI / 2); g.fillStyle = '#14233a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 64px sans-serif'; g.fillText('SECRET LAB', 0, 0, 620);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    add(core, new THREE.CylinderGeometry(1.625, 1.625, 7, 12, 1, true, Math.PI / 2 - 0.33, 0.66), std(0xffffff, 0.45, 0.1, { map: t, transparent: true, depthWrite: false }), 0, 11.3, 0);
  }
  const coreFire = flame(core, 0, 1.3, 0, 1.5, 9);
  // ----- two boosters strapped to its sides
  const boosters = [-1, 1].map((s) => {
    const b = new THREE.Group(); stack.add(b);
    tube(b, 0.75, 0.75, 2.4, 15.6, white, 0, s * 2.35); add(b, new THREE.ConeGeometry(0.75, 2.2, 32), orange, 0, 16.7, s * 2.35);
    tube(b, 0.77, 0.77, 2.4, 3.3, black, 0, s * 2.35); tube(b, 0.77, 0.77, 12, 12.5, orange, 0, s * 2.35);
    for (const y of [4.4, 14.4]) box(b, 0.3, 0.3, 0.7, steel, 0, y, s * 1.65);
    bell(b, 0, 1.2, s * 2.35, 1); b.fire = flame(b, 0, 1.3, s * 2.35, 0.85, 7.5); b.side = s;
    return b;
  });
  // ----- the second stage, the capsule with its hatch, and the escape mast on top
  tube(upper, 1.6, 1.6, 20.6, 26.2, white); tube(upper, 1.62, 1.62, 23, 23.2, steel); bell(upper, 0, 19.5, 0, 1.3);
  const capsule = new THREE.Group(); upper.add(capsule);
  add(capsule, new THREE.LatheGeometry([[1.6, 0], [1.6, 0.25], [1.42, 0.9], [0.9, 2.2], [0.55, 2.75], [0, 2.95]].map(([r, y]) => new THREE.Vector2(r, y)), 48), white, 0, 26.2, 0);
  const hatch = box(capsule, 0.12, 1.3, 0.85, dark, 1.33, 27.05, 0); hatch.rotation.z = 0.27;
  for (const z of [-0.85, 0.85]) add(capsule, new THREE.CircleGeometry(0.2, 20), glass, 1.02, 27.8, z * 0.75).rotation.set(0, Math.PI / 2 - z * 0.55, 0);
  const mast = new THREE.Group(); upper.add(mast);
  beam(mast, [0, 29, 0], [0, 31.6, 0], 0.12, red); tube(mast, 0.34, 0.24, 31, 32.4, white); add(mast, new THREE.ConeGeometry(0.24, 0.7, 20), red, 0, 32.75, 0);
  for (const [x, z] of [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) beam(mast, [x, 28.6, z], [0, 30.4, 0], 0.045, steel);
  const upperFire = flame(upper, 0, 19.6, 0, 1.2, 6);

  // ----- the pad: concrete, a scorched flame hole, the mount the rocket stands on, and lightning masts
  add(group, new THREE.CylinderGeometry(9.2, 9.6, 0.12, 48), concrete, 0, 0.06, 0);
  add(group, new THREE.CircleGeometry(3.6, 40), black, 0, 0.13, 0).rotation.x = -Math.PI / 2;
  for (const [r0, r1] of [[8.7, 8.95], [4.6, 4.75]]) add(group, new THREE.RingGeometry(r0, r1, 64), glow(0xffb13d), 0, 0.14, 0).rotation.x = -Math.PI / 2;
  for (const [x, z] of [[1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9]]) { beam(group, [x * 1.45, 0, z * 1.45], [x * 0.82, 2.4, z * 0.82], 0.28, dark); box(group, 0.8, 0.3, 0.8, steel, x * 0.82, 2.4, z * 0.82); }
  for (const [x, z] of [[-7.6, -5], [-7.6, 5]]) { beam(group, [x, 0, z], [x, 36, z], 0.11, steel); add(group, new THREE.SphereGeometry(0.22, 10, 8), glow(0xff5a5a), x, 36.2, z); }
  for (const z of [-1, 1]) { add(group, new THREE.SphereGeometry(1.7, 32, 20), white, -6, 2.2, z * 9.5); for (const x of [-7, -5]) beam(group, [x, 0, z * 9.5], [x, 1.6, z * 9.5], 0.16, dark); beam(group, [-4.4, 1.4, z * 9.3], [-1.9, 1.4, z * 2.4], 0.14, steel); }

  // ----- the tower: four legs, cross braces on its two open sides, a floor every few metres
  const TX = 4.9, H = 31;
  for (const x of [TX - 0.8, TX + 0.8]) for (const z of [-0.95, 0.95]) beam(group, [x, 0, z], [x, H, z], 0.11, red);
  for (let y = 0; y < H - 1; y += 3.9) for (const z of [-0.95, 0.95]) { beam(group, [TX - 0.8, y, z], [TX + 0.8, y + 3.9, z], 0.05, red); beam(group, [TX + 0.8, y, z], [TX - 0.8, y + 3.9, z], 0.05, red); beam(group, [TX - 0.8, y + 3.9, z], [TX + 0.8, y + 3.9, z], 0.06, red); }
  add(group, new THREE.SphereGeometry(0.2, 10, 8), glow(0xff5a5a), TX, H + 0.4, 0);
  box(group, 1.9, 0.18, 2.2, dark, TX, CAB - 0.12, 0);
  const title = words('LAUNCH PAD · imaginary', 5.2, 0.8, '#6ff2ff', '#0b1622'); title.position.set(TX + 2.55, 6, 0); title.rotation.y = Math.PI / 2; group.add(title);
  // the lift: a lit cage that runs up the face of the tower
  const car = new THREE.Group(); group.add(car);
  const CX = TX + 1.75;
  box(car, 1.7, 0.16, 1.7, dark, CX, 0, 0); box(car, 1.8, 0.16, 1.8, orange, CX, 2.55, 0);
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) beam(car, [CX + x, 0, z], [CX + x, 2.55, z], 0.045, steel);
  for (const z of [-0.8, 0.8]) beam(car, [CX - 0.8, 1.05, z], [CX + 0.8, 1.05, z], 0.03, steel);
  add(car, new THREE.CircleGeometry(0.3, 24), glow(0xbfe8ff), CX, 2.46, 0).rotation.x = Math.PI / 2;
  // the walkway, which swings clear before the engines start
  const arm = new THREE.Group(); arm.position.set(TX - 0.8, CAB, -0.95); group.add(arm);
  const reach = TX - 0.8 - 1.4;
  box(arm, reach, 0.12, 1.3, dark, -reach / 2, -0.06, 0.95);
  for (const z of [0.3, 1.6]) { beam(arm, [0, 1.05, z], [-reach, 1.05, z], 0.04, white); for (let i = 0; i <= 3; i++) beam(arm, [-reach * i / 3, 0, z], [-reach * i / 3, 1.05, z], 0.03, white); }

  // ----- white vapour off the cold tanks, and the great clouds when the engines light
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; {
    const g = dot.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.6, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }
  const soft = new THREE.CanvasTexture(dot);
  const cloud = (n, size, color) => {
    const pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: soft, color, size, transparent: true, opacity: 0, depthWrite: false, fog: false })); points.frustumCulled = false; group.add(points);
    return { points, pos, seeds: Array.from({ length: n }, () => [Math.random() * 6.283, Math.random(), 0.5 + Math.random(), Math.random()]) };
  };
  const smoke = cloud(420, 4.2, 0xcfc8c0), vapour = cloud(90, 1.1, 0xeef6ff);

  const site = {
    group, stack, core, upper, capsule, mast, boosters, at,
    foot: { x: at.x + CX, z: at.z },                // where you board the lift
    door: { x: at.x + 1.75, z: at.z },              // where you stand at the hatch
    lift(y) { car.position.y = y; },
    swing(k) { arm.rotation.y = -k * 1.7; },        // 0 against the capsule, 1 swung away
    // which engines are burning: the first stage and boosters, or the second stage
    fire(low, high = false, t = 0) {
      for (const f of [coreFire, ...boosters.map((b) => b.fire)]) { f.visible = low; f.scale.y = 0.85 + 0.3 * Math.random(); }
      upperFire.visible = high; upperFire.scale.y = 0.85 + 0.3 * Math.random();
    },
    clouds(t, big, faint = 0) {
      smoke.points.visible = big > 0.01; smoke.points.material.opacity = Math.min(0.75, big);
      if (smoke.points.visible) {
        smoke.seeds.forEach(([a, off, speed, high], i) => { const q = (off + t * speed * 0.28) % 1, r = 1.5 + q * (9 + high * 13); smoke.pos.set([Math.cos(a) * r, 0.6 + q * q * (2 + high * 7), Math.sin(a) * r], i * 3); });
        smoke.points.geometry.attributes.position.needsUpdate = true;
      }
      vapour.points.visible = faint > 0.01; vapour.points.material.opacity = faint * 0.45;
      if (vapour.points.visible) {
        vapour.seeds.forEach(([a, off, speed, high], i) => { const q = (off + t * speed * 0.16) % 1, r = 1.7 + q * 2.2; vapour.pos.set([Math.cos(a) * r, 4 + high * 15 - q * 3.5, Math.sin(a) * r], i * 3); });
        vapour.points.geometry.attributes.position.needsUpdate = true;
      }
    },
    // standing on the pad, ready
    reset() {
      group.add(stack); stack.position.set(0, 0, 0); stack.rotation.set(0, 0, 0);
      for (const part of [core, upper, mast, ...boosters]) { part.position.set(0, 0, 0); part.rotation.set(0, 0, 0); part.visible = true; }
      site.lift(0.2); site.swing(0); site.fire(false); site.clouds(0, 0);
    },
    blocks(x, z) {
      const dx = x - at.x, dz = z - at.z, ax = -5.5, az = -8.8, bx = -2, bz = -2.4;   // and the two arms out to the tanks
      const s = Math.max(0, Math.min(1, ((dx - ax) * (bx - ax) + (-Math.abs(dz) - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
      if (Math.hypot(dx - ax - s * (bx - ax), -Math.abs(dz) - az - s * (bz - az)) < 0.45) return true;
      return Math.hypot(dx, dz) < 4.2 || (Math.abs(dx - TX) < 1.1 && Math.abs(dz) < 1.3) || Math.hypot(dx + 6, Math.abs(dz) - 9.5) < 2 || (Math.abs(dx + 7.6) < 0.4 && Math.abs(Math.abs(dz) - 5) < 0.4); },
    atLift(me) { return Math.hypot(me.x - (at.x + CX), me.z - at.z) < 2.2; },
  };
  site.reset();
  return site;
}
