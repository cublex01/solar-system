// Arriving on the Moon: you come out of the wormhole aboard the ship, high up, and bring it down yourself. The first part
// is seen from inside and the last metres from outside; then the door folds down and you walk out. It never crashes.
import * as THREE from 'three';
import { DECK } from './ship.js';

const TOP = 40, OUTSIDE = 12;   // where the descent starts, and where the view moves outside
const lit = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });

export function createLanding(moon) {
  const ship = moon.ship, at = moon.landerAt, face = moon.shipFace, floor = moon.ground(at.x, at.z);
  // the flames under the four engines
  const flames = new THREE.Group(); flames.visible = false; ship.group.add(flames);
  for (const x of [-1.6, 1.6]) for (const z of [-2.6, 1.6]) {
    for (const [r, h, color, o] of [[0.42, 1.8, 0x5aa8ff, 0.4], [0.24, 1.25, 0xfff2d0, 0.85]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 20, 1, true), lit(color, { transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = Math.PI; m.position.set(x, -h / 2, z); flames.add(m);
    }
  }
  flames.position.y = 0.34;
  // dust thrown out across the ground, flat and fast since there is no air to hold it up
  const N = 1100, seeds = Array.from({ length: N }, () => [Math.random() * Math.PI * 2, Math.random(), 0.5 + Math.random(), Math.random()]);
  const pos = new Float32Array(N * 3), cloud = new THREE.BufferGeometry(); cloud.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xb9b9bd, size: 0.11, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(cloud, dustMat); dust.frustumCulled = false; dust.visible = false; moon.scene.add(dust);

  const state = { active: false, phase: 'fly', y: 0, v: 0, after: -1, hit: 0, open: 0 };
  let blast = 0, heading = face + Math.PI;
  const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  // a point measured from the ship, wherever it is
  const by = (out, x, y, z) => { const p = ship.world(x, z); return out.set(p.x, ship.group.position.y + y, p.z); };
  return {
    state,
    get heading() { return heading; },
    start() { Object.assign(state, { active: true, phase: 'fly', y: TOP, v: 6, after: -1, hit: 0, open: 0 }); blast = 0; heading = face + Math.PI; ship.door(0); ship.group.position.y = floor + TOP; },
    stop() { state.active = false; flames.visible = dust.visible = false; ship.group.position.y = floor; ship.door(1); },
    // moves the ship on and places the camera. Returns what happened; `pilot` is where to stand him
    step(dt, t, thrust, camera, pilot) {
      const out = {};
      if (state.phase === 'fly') {
        if (state.after < 0) {
          state.v += (thrust ? -3.2 : 1.62) * dt;
          state.v = Math.max(0.9, Math.min(state.v, Math.min(6, 1.6 + state.y * 0.25)));   // the autopilot will not let it fall too fast
          state.y -= state.v * dt;
          if (state.y <= 0) { state.y = 0; state.after = 0; state.hit = state.v; out.touched = true; }
        } else { state.after += dt; if (state.after > 1.2) { state.phase = 'door'; state.after = 0; out.opening = true; } }
      } else {
        state.after += dt;
        const k = Math.max(0, Math.min(1, (state.after - 0.3) / 2)); state.open = k * k * (3 - 2 * k); ship.door(state.open);
        out.done = state.after > 3.4;
      }
      ship.group.position.y = floor + state.y;
      const firing = state.phase === 'fly' && state.after < 0 && (thrust || state.y < 9);
      blast += ((firing ? 1 : 0) - blast) * Math.min(1, dt * (firing ? 8 : 2.5));
      flames.visible = blast > 0.05; flames.scale.set(1, blast * (thrust ? 1.25 : 0.75) * (0.9 + 0.2 * Math.random()), 1);
      const low = Math.max(0, 1 - state.y / 9) * blast;
      dust.visible = low > 0.02; dustMat.opacity = Math.min(1, low * 1.6) * 0.7;
      if (dust.visible) {
        for (let i = 0; i < N; i++) {
          const [a, off, speed, high] = seeds[i], k = (off + t * speed * 0.8) % 1, r = 2.5 + k * 13;
          const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
          pos[i * 3] = x; pos[i * 3 + 1] = moon.ground(x, z) + 0.05 + Math.sin(k * Math.PI) * high; pos[i * 3 + 2] = z;
        }
        cloud.attributes.position.needsUpdate = true;
      }
      const inside = state.phase === 'fly' && state.y > OUTSIDE;
      if (state.phase === 'door') {   // face on to the door as it comes down, with him standing in the doorway
        heading = face; by(pilot, 0, DECK, 3.55);
        camera.position.copy(by(eye, 3.2, 2.7, 13.5)); camera.lookAt(by(aim, 0, 2.1, 4.4));
      } else {
        by(pilot, -0.1, DECK, -3.6);
        if (inside) { camera.position.copy(by(eye, 1.3, DECK + 2.35, -0.7)); camera.lookAt(by(aim, -0.3, DECK + 0.9, -6)); }
        else { const x = at.x + Math.sin(face + 0.8) * 19, z = at.z + Math.cos(face + 0.8) * 19; camera.position.set(x, moon.ground(x, z) + 2.6, z); camera.lookAt(aim.set(at.x, floor + state.y * 0.75 + 3, at.z)); }
      }
      out.shown = inside || state.phase === 'door';
      return out;
    },
  };
}
