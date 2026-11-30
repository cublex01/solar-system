// Small ships using a wormhole, both ways. Those coming out rise from the light deep in the funnel, small and far away,
// circle out with the cloud, swing off to one side and shrink into the distance. Those going in arrive from the
// distance, circle down with the cloud and dwindle until the hole swallows them. They belong to the funnel itself, so they use the hole from
// wherever you are looking.
import * as THREE from 'three';
import { buildShip, animateShip, FLAME } from './models.js';

// every second one is going in
const KINDS = [['shuttle', 0.3, 'cyan'], ['courier', 0.42, 'violet'], ['freighter', 0.5, 'gold'], ['shuttle', 0.27, 'gold'], ['courier', 0.36, 'cyan'], ['freighter', 0.44, 'violet'],
  ['clipper', 0.34, 'gold'], ['shuttle', 0.28, 'violet'], ['courier', 0.38, 'gold']];
const TRAIL = 24;
const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
const clamp = THREE.MathUtils.clamp, soft = THREE.MathUtils.smoothstep;
const turn = new THREE.Matrix4(), now = new THREE.Vector3(), next = new THREE.Vector3();

// funnel: the wormhole mesh (its units: bright cloud at radius 1, the hole about -0.8 along y); dot: a round glow picture
export function createGateTraffic(funnel, dot) {
  const root = new THREE.Group();
  funnel.add(root);
  const glow = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size);
    return s;
  };
  const ships = KINDS.map(([kind, length, flame], i) => {
    const hull = new THREE.Group();
    buildShip(hull, kind, length, flame);
    const engine = glow(FLAME[flame], length * 0.3);
    engine.position.z = -0.45 * length;
    hull.add(engine);
    const flash = glow(new THREE.Color(1.6, 1.4, 1.1), 0.1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    const trail = new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    trail.frustumCulled = hull.frustumCulled = false;
    root.add(hull, flash, trail);
    const s = { hull, flash, trail, color: FLAME[flame], inward: i % 2 === 1, p: (i * 0.618) % 1, path: null };
    route(s);
    return s;
  });
  // their lights are painted over the cloud, not under it
  root.traverse((o) => { if (o.material && o.material.transparent) o.renderOrder = 5; });

  // a new way out: from the bottom of the funnel, up over the rim and away to one side (now and then behind)
  function route(s) {
    const side = Math.random() < 0.5 ? 0 : Math.PI, a = side + (Math.random() - 0.5) * 1.9;
    const x = Math.cos(a), z = Math.sin(a), far = 3.4 + Math.random() * 1.6, high = 0.5 + Math.random() * 0.9;
    s.path = new THREE.CubicBezierCurve3(
      new THREE.Vector3((Math.random() - 0.5) * 0.06, -1.05, 0),
      new THREE.Vector3(x * 0.6, 0.05 + Math.random() * 0.3, z * 0.6),
      new THREE.Vector3(x * 1.5, high * 1.1, z * 1.3),
      new THREE.Vector3(x * far, high, z * far * 0.7));
    s.time = 7 + Math.random() * 5;
  }

  const along = (s, p, squash, out) => {
    s.path.getPoint(clamp(p, 0, 1), out);
    if (out.y < 0) out.y *= squash; // seen from far off, the funnel is drawn shallower
    // near the hole it goes round and round, the same way as the cloud
    const near = 1 - soft(p, 0, 0.75);
    return out.applyAxisAngle(UP, (s.inward ? -3.8 : 3.8) * near * near);
  };

  return {
    root,
    // far: how many funnel sizes away the camera is
    update(t, dt, far) {
      const squash = Math.min(1, 5.8 / Math.max(far, 1e-3));
      for (const s of ships) {
        s.p += dt / s.time;
        if (s.p >= 1) { s.p %= 1; route(s); }
        // one path, flown either way: out of the depths slowly and then quicker, or in quickly and then slowing
        const way = s.inward ? -1 : 1, e = Math.pow(s.inward ? 1 - s.p : s.p, 1.25);
        along(s, e, squash, now);
        along(s, e + way * 0.012, squash, next);
        s.hull.position.copy(now);
        s.hull.quaternion.setFromRotationMatrix(turn.lookAt(next.sub(now), ZERO, UP));
        // it grows as it comes up, and dwindles as it leaves
        // going in, it dwindles to nothing in the light; coming in from far off, it grows out of a speck
        const size = (0.12 + 0.88 * soft(e, 0, 0.42)) * (1 - soft(e, 0.78, 1)) * (s.inward ? soft(e, 0, 0.1) : 1);
        s.hull.scale.setScalar(Math.max(size, 1e-3));
        animateShip(s.hull, t, dt);
        // a flash where it breaks out of the light, or where the light takes it
        const burst = s.inward ? soft(s.p, 0.82, 0.96) * (1 - soft(s.p, 0.96, 1)) : (1 - soft(s.p, 0.02, 0.22)) * soft(s.p, 0, 0.03);
        s.flash.position.copy(now);
        s.flash.scale.setScalar(0.08 + burst * 0.26);
        s.flash.material.opacity = burst * 0.22;
        const pos = s.trail.geometry.attributes.position, col = s.trail.geometry.attributes.color;
        for (let j = 0; j < TRAIL; j++) {
          const back = e - way * j * 0.019; // long enough to lead the eye down into the hole
          along(s, back, squash, next);
          pos.setXYZ(j, next.x, next.y, next.z);
          const f = back < 0 || back > 1 ? 0 : Math.pow(1 - j / TRAIL, 1.6) * (s.inward ? 1 - soft(s.p, 0.9, 1) : 1 - soft(s.p, 0.8, 1)) * soft(next.y, -0.62, -0.2) * 0.75;
          col.setXYZ(j, s.color.r * f, s.color.g * f, s.color.b * f);
        }
        pos.needsUpdate = col.needsUpdate = true;
      }
    },
  };
}

// Ships that come through with you: they overtake from just behind and race off ahead.
export function createEscort(scene, dot) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const ships = [['courier', 'cyan', -1.15, -0.55, 0], ['shuttle', 'gold', 1.35, -0.35, 0.55], ['shuttle', 'violet', -0.35, 0.8, 1.3]].map(([kind, flame, x, y, wait]) => {
    const hull = new THREE.Group();
    buildShip(hull, kind, 0.5, flame);
    const engine = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: FLAME[flame], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    engine.scale.setScalar(0.1);
    engine.position.z = -0.24;
    hull.add(engine);
    root.add(hull);
    return { hull, x, y, wait };
  });
  const ahead = new THREE.Vector3();
  return {
    hide() { root.visible = false; },
    // since: seconds since you started to come out; size: the size of the wormhole you come out of
    update(camera, since, size, t, dt) {
      root.visible = true;
      for (const s of ships) {
        const k = clamp((since - s.wait) / 3.6, 0, 1);
        s.hull.visible = k > 0 && k < 1;
        if (!s.hull.visible) continue;
        // placed relative to the viewer: from beside and behind to far in front
        const depth = size * (0.2 - 1.2 * k - 16 * k * k * k);
        s.hull.position.set(s.x * size * (0.55 - 0.3 * k), s.y * size * (0.55 - 0.3 * k), depth).applyQuaternion(camera.quaternion).add(camera.position);
        ahead.set(0, 0, -1).applyQuaternion(camera.quaternion).add(s.hull.position);
        s.hull.lookAt(ahead);
        s.hull.scale.setScalar(size * 0.7 * (1 - soft(k, 0.85, 1)));
        animateShip(s.hull, t, dt);
      }
    },
  };
}
