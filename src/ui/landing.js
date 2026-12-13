// Arriving on the Moon: you come out of the wormhole aboard the ship, high up, and bring it down yourself. The first part
// is seen from inside and the last metres from outside; then the door folds down and you walk out. It never crashes.
// From the flight deck you can take off again: climb, come back down, or from high up fly home to Earth.
import * as THREE from 'three';
import { DECK } from './ship.js';

const TOP = 40, OUTSIDE = 12;   // where the descent starts, and where the view moves outside
const lit = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });

// the flames under the four engines, hidden until something lights them
export function flamesFor(group) {
  const flames = new THREE.Group(); flames.visible = false; group.add(flames);
  for (const x of [-1.6, 1.6]) for (const z of [-2.6, 1.6]) {
    for (const [r, h, color, o] of [[0.42, 1.8, 0x5aa8ff, 0.4], [0.24, 1.25, 0xfff2d0, 0.85]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 20, 1, true), lit(color, { transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = Math.PI; m.position.set(x, -h / 2, z); flames.add(m);
    }
  }
  flames.position.y = 0.34;
  return flames;
}

export function createLanding(moon) {
  const ship = moon.ship, at = moon.landerAt, face = moon.shipFace, floor = moon.ground(at.x, at.z);
  const flames = flamesFor(ship.group);
  // dust thrown out across the ground, flat and fast since there is no air to hold it up
  const N = 1100, seeds = Array.from({ length: N }, () => [Math.random() * Math.PI * 2, Math.random(), 0.5 + Math.random(), Math.random()]);
  const pos = new Float32Array(N * 3), cloud = new THREE.BufferGeometry(); cloud.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xb9b9bd, size: 0.11, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(cloud, dustMat); dust.frustumCulled = false; dust.visible = false; moon.scene.add(dust);

  // phases: 'fly' coming down, 'door' opening, then when you leave again 'close', 'climb' and 'home'
  const state = { active: false, phase: 'fly', y: 0, v: 0, after: -1, hit: 0, open: 0, flown: false, high: false };
  let blast = 0, heading = face + Math.PI;
  const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  // a point measured from the ship, wherever it is
  const by = (out, x, y, z) => { const p = ship.world(x, z); return out.set(p.x, ship.group.position.y + y, p.z); };
  return {
    state,
    get heading() { return heading; },
    start() { Object.assign(state, { active: true, phase: 'fly', y: TOP, v: 6, after: -1, hit: 0, open: 0 }); blast = 0; heading = face + Math.PI; ship.door(0); ship.group.position.y = floor + TOP; },
    // shut the door and get ready to leave
    launch() { Object.assign(state, { active: true, phase: 'close', y: 0, v: 0, after: 0, hit: 0, open: 1, flown: false, high: false }); blast = 0; heading = face + Math.PI; },
    // the E key or button while flying: get out again before leaving the ground, or head for home from high up
    press() {
      if (state.phase === 'climb' && !state.flown) { state.phase = 'door'; state.after = 0; return 'stay'; }
      if (state.phase === 'climb' && state.high) { state.phase = 'home';   /* off to the space station: journey.js takes over */ state.after = 0; state.v = 2; return 'home'; }
      return null;
    },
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
      } else if (state.phase === 'close') {
        state.after += dt;
        const k = Math.max(0, Math.min(1, (state.after - 0.3) / 4)); state.open = 1 - k * k * k * (k * (k * 6 - 15) + 10); ship.door(state.open);
        if (state.after > 4.7) { state.phase = 'climb'; state.after = 0; }
      } else if (state.phase === 'climb') {
        state.v += (thrust ? 3 : -1.62) * dt;
        state.v = Math.max(-Math.min(6, 1.6 + state.y * 0.25), Math.min(state.v, 6));
        state.y += state.v * dt;
        if (state.y > 1) state.flown = true;
        if (state.y >= TOP) { state.y = TOP; state.v = 0; }
        state.high = state.y > TOP - 6;
        if (state.y <= 0) {
          state.y = 0;
          if (state.flown) { state.phase = 'fly'; state.after = 0; state.hit = -state.v; out.touched = true; }   // back down: the same ending as arriving
          state.v = 0;
        }
      } else if (state.phase === 'home') {
        state.after += dt; state.v += 16 * dt; state.y += state.v * dt;
        out.home = state.after > 2.6;
      } else {
        state.after += dt;
        const k = Math.max(0, Math.min(1, (state.after - 0.4) / 4.2)); state.open = k * k * k * (k * (k * 6 - 15) + 10); ship.door(state.open);
        out.done = state.after > 5.4;
      }
      ship.group.position.y = floor + state.y;
      const firing = (state.phase === 'fly' && state.after < 0 && (thrust || state.y < 9)) || (state.phase === 'climb' && (thrust || (state.y > 0 && state.y < 9))) || state.phase === 'home';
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
      const inside = (state.phase === 'fly' && state.y > OUTSIDE) || (state.phase === 'climb' && state.y > 22);
      if (state.phase === 'door' || state.phase === 'close') {   // face on to the door as it moves
        if (state.phase === 'door') { heading = face; by(pilot, 0, DECK, 3.55); } else { heading = face + Math.PI; by(pilot, -0.1, DECK, -3.6); }
        camera.position.copy(by(eye, 7.4, 1.9, 11.9)); camera.lookAt(by(aim, 0, 1.35, 5.8));   // from the side, to see the whole swing
      } else {
        by(pilot, -0.1, DECK, -3.6);
        if (inside) { camera.position.copy(by(eye, 1.3, DECK + 2.35, -0.7)); camera.lookAt(by(aim, -0.3, DECK + 0.9, -6)); }
        else { const x = at.x + Math.sin(face + 0.8) * 19, z = at.z + Math.cos(face + 0.8) * 19; camera.position.set(x, moon.ground(x, z) + 2.6, z); camera.lookAt(aim.set(at.x, floor + Math.min(state.y, 90) * 0.75 + 3, at.z)); }
      }
      out.shown = inside || state.phase === 'door' || state.phase === 'close';
      return out;
    },
  };
}
