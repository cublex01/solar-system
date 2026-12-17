// Flying between the lab, the space station and the Moon, in the order real crews do it. The big ship only goes as far
// as the station and the Moon. To come home you board the capsule: it backs away, drops its trunk, burns to slow down,
// falls through the air behind its heat shield, opens two small parachutes and then four big ones, and lands.
// (Real capsules like this one splash into the sea; this one finishes with braking rockets on the sand, as Soyuz does.)
// Times and distances are squeezed: the real trips take about a day and about three days.
import * as THREE from 'three';
import { createShip, DECK } from './ship.js';
import { flamesFor } from './landing.js';
import { createStation, createCabin } from './station.js';
import { createSpacewalk } from './spacewalk.js';
import { createCapsule } from './capsule.js';
import { createRocketSite, CAB } from './rocket.js';

const PARK = { x: 15, z: 52 }, FACE = -Math.PI / 2;   // the ship's pad, its door toward the road
const PAD = { x: 14, z: 66.5 };                         // where the capsule comes down: open ground between the ship and the car park
const PADR = { x: -22, z: 60 };                       // the launch pad, across the road
const LONG = { lift: 7, cross: 4, count: 8, ascent: 10, stage: 8, transfer: 8, dock: 8, depart: 9, undock: 6, burn: 6, entry: 8, drogue: 4, mains: 8 };
const ease = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };

export function createJourney(env, earthScene) {
  const ship = createShip(env, PARK, 0, FACE), body = ship.group, flames = flamesFor(body);
  const capsule = createCapsule(env, PAD, FACE), pod = capsule.group;
  const rocket = createRocketSite(env, PADR); earthScene.add(rocket.group);
  const station = createStation(), cabin = createCabin(env);
  let walkOut = null;   // made below, once there is a space to put it in

  // ----- out in space
  const space = new THREE.Scene(); space.background = new THREE.Color(0x000000); space.environment = env; space.environmentIntensity = 0.3;
  const loader = new THREE.TextureLoader(), map = (file) => { const t = loader.load(file); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(60, 40, 30); space.add(sun, new THREE.AmbientLight(0x35415c, 0.8));
  const sp = new Float32Array(1800 * 3);
  for (let i = 0; i < 1800; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(800); sp.set([v.x, v.y, v.z], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xe6ecff, size: 1.6, sizeAttenuation: false, transparent: true });
  space.add(new THREE.Points(sg, starMat));
  const globe = (r, file) => new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), new THREE.MeshStandardMaterial({ map: map(file), roughness: 0.95, metalness: 0 }));
  const earth = globe(40, 'textures/earth.jpg'), moon = globe(11, 'textures/moon.jpg');
  const air = (color, opacity, side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side, blending: THREE.AdditiveBlending, depthWrite: false });
  earth.add(new THREE.Mesh(new THREE.SphereGeometry(41.4, 64, 48), air(0x4f9bff, 0.3, THREE.BackSide)));
  earth.add(new THREE.Mesh(new THREE.SphereGeometry(40.25, 96, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: loader.load('textures/earth_clouds.jpg'), transparent: true, depthWrite: false })));
  space.add(earth, moon, station.group);
  walkOut = createSpacewalk(space, () => [station.group, body, pod]);

  // ----- the fire of re-entry: a glow ahead of the heat shield, tongues up the sides, sparks torn off it
  const plasma = new THREE.Group(); space.add(plasma);
  for (const [r, color, o, sink, flat] of [[2.4, 0xffe9b0, 0.5, -0.35, 0.18], [2.9, 0xff8a2a, 0.5, -0.5, 0.3], [3.6, 0xff3a10, 0.35, -0.4, 0.48]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), air(color, o)); m.scale.y = flat; m.position.y = sink; m.userData.o = o; plasma.add(m);
  }
  const tongues = Array.from({ length: 18 }, (_, i) => {
    const a = i / 18 * 6.283, m = new THREE.Mesh(new THREE.ConeGeometry(0.42, 4.4, 10, 1, true), air(i % 3 ? 0xff7a1f : 0xffc060, 0, THREE.DoubleSide));
    m.position.set(Math.cos(a) * 2.25, 1.9, Math.sin(a) * 2.25); m.rotation.set(Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14); plasma.add(m); return m;
  });
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; {
    const g = dot.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }
  const SPARKS = 420, seeds = Array.from({ length: SPARKS }, () => [Math.random() * 6.283, 0.8 + Math.random() * 2.4, Math.random(), 0.6 + Math.random()]);
  const sparkAt = new Float32Array(SPARKS * 3), sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkAt, 3));
  const sparkMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: 0xffa040, size: 0.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; plasma.add(sparks);
  // little puffs from the capsule's thrusters
  const puffs = new THREE.Group(); pod.add(puffs);
  for (const [x, z] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.5, 14, 1, true), air(0xbfdcff, 0.6, THREE.DoubleSide)); m.position.set(x, -0.55, z); m.rotation.x = Math.PI; puffs.add(m); }

  // ----- parachutes: two small ones first, then four big ones, orange and white
  const stripes = document.createElement('canvas'); stripes.width = 256; stripes.height = 8; {
    const g = stripes.getContext('2d');
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f2f2ee' : '#ff6a1f'; g.fillRect(i * 16, 0, 16, 8); }
  }
  const cloth = new THREE.CanvasTexture(stripes); cloth.colorSpace = THREE.SRGBColorSpace;
  const silk = new THREE.MeshBasicMaterial({ map: cloth, color: 0xc9c9c9, side: THREE.DoubleSide, transparent: true }), cord = new THREE.LineBasicMaterial({ color: 0xd8dde6, transparent: true });
  const canopy = (spots, r, high) => {
    const group = new THREE.Group(); pod.add(group);
    for (const [x, z] of spots) {
      const top = new THREE.Vector3(x, high, z), dome = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), silk); dome.position.copy(top).y -= r * 0.4; group.add(dome);
      const ends = [];
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; ends.push(new THREE.Vector3(0, 3.5, 0), new THREE.Vector3(x + Math.cos(a) * r * 0.97, high - r * 0.15, z + Math.sin(a) * r * 0.97)); }
      group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ends), cord));
    }
    return group;
  };
  const drogues = canopy([[-1.6, 0], [1.6, 0]], 1.2, 12), mains = canopy([[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]], 3.3, 14);

  // ----- the pads, and the dust the engines kick up
  const ring = (at, outer) => {
    const g = new THREE.Group(); g.position.set(at.x, 0.035, at.z); earthScene.add(g);
    for (const [r0, r1] of [[outer - 0.25, outer], [outer * 0.66, outer * 0.66 + 0.1]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), new THREE.MeshBasicMaterial({ color: 0x5ff4ff, toneMapped: false, transparent: true, opacity: 0.7 })); m.rotation.x = -Math.PI / 2; g.add(m); }
    return g;
  };
  const shipRing = ring(PARK, 7.85), podRing = ring(PAD, 5.2);
  const N = 700, grains = Array.from({ length: N }, () => [Math.random() * 6.283, Math.random(), 0.5 + Math.random(), Math.random()]);
  const dustAt = new Float32Array(N * 3), dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustAt, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xc2a67c, size: 0.2, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; earthScene.add(dust);
  function kick(where, t, low) {
    dust.visible = low > 0.02; dustMat.opacity = low * 0.6;
    if (!dust.visible) return;
    for (let i = 0; i < N; i++) { const [a, off, speed, high] = grains[i], q = (off + t * speed * 0.8) % 1, r = 2.5 + q * 11; dustAt.set([where.x + Math.cos(a) * r, 0.1 + Math.sin(q * Math.PI) * high * 1.8, where.z + Math.sin(a) * r], i * 3); }
    dustGeo.attributes.position.needsUpdate = true;
  }

  // parked: the ship is on its pad. landed: the capsule is on the sand
  const state = { active: false, parked: false, landed: false, phase: 'liftoff', t: 0, y: 0, v: 0, from: 'earth', choice: null };
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), tilt = new THREE.Vector3();
  const put = (thing, scene) => { if (thing.parent !== scene) scene.add(thing); };
  // the camera glides from one shot to the next instead of jumping; a fade to black hides the rest
  const from = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), scene: null, k: 1 }, last = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), scene: null, fade: 0 };
  const go = (phase) => { seen = null; state.phase = phase; state.t = 0; from.at.copy(last.at); from.turn.copy(last.turn); from.scene = last.fade < 0.5 ? last.scene : null; from.k = 0; };
  const atWant = new THREE.Vector3(), turnWant = new THREE.Quaternion();
  // during a flight the mouse swings your view round whatever the shot is watching
  let seen = null;
  const swing = new THREE.Quaternion(), tip = new THREE.Quaternion(), side = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function lookAround(me, camera, out) {
    seen = seen || { yaw: me.yaw, pitch: me.pitch };
    const yaw = me.yaw - seen.yaw, pitch = Math.max(-0.7, Math.min(0.7, me.pitch - seen.pitch));
    if (!yaw && !pitch) return;
    side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    swing.setFromAxisAngle(UP, yaw).multiply(tip.setFromAxisAngle(side, pitch));
    camera.position.sub(aim).applyQuaternion(swing).add(aim); camera.quaternion.premultiply(swing);
    if (out.scene === earthScene) camera.position.y = Math.max(1, camera.position.y);
  }
  function glideCamera(dt, camera, out) {
    if (from.k < 1 && from.scene === out.scene) {
      from.k = Math.min(1, from.k + dt / 1.6);
      atWant.copy(camera.position); turnWant.copy(camera.quaternion);
      camera.position.lerpVectors(from.at, atWant, ease(from.k)); camera.quaternion.slerpQuaternions(from.turn, turnWant, ease(from.k));
    }
    last.at.copy(camera.position); last.turn.copy(camera.quaternion); last.scene = out.scene; last.fade = out.fade;
  }
  const quiet = () => { walkOut.leave(); flames.visible = dust.visible = plasma.visible = puffs.visible = drogues.visible = mains.visible = false; };
  function parkShip() { state.parked = true; put(body, earthScene); body.position.set(PARK.x, 0, PARK.z); body.rotation.set(0, FACE, 0); ship.shade(true); ship.door(1); flames.visible = false; shipRing.visible = true; }
  // nothing of ours on Earth: you have left by the Moon gate
  function hide() { quiet(); Object.assign(state, { active: false, parked: false, landed: false }); body.removeFromParent(); pod.removeFromParent(); shipRing.visible = podRing.visible = false; }
  function reset() { hide(); parkShip(); rocket.reset(); }
  const scene_back = (thing, parent) => { if (parent) parent.add(thing); else thing.removeFromParent(); };
  reset();

  // the things you can walk on or bump into, back on Earth
  const here = () => [state.parked ? ship : null, state.landed ? capsule : null].filter(Boolean);
  const walk = {
    blocks: (x, z, yy) => rocket.blocks(x, z) || here().some((w) => w.blocks(x, z, yy)),
    atLift: (me) => rocket.atLift(me),
    floor: (x, z, yy) => { for (const w of here()) { const f = w.floor(x, z, yy); if (f !== null) return f; } return null; },
    camera: (camera, me, yy) => here().forEach((w) => w.camera(camera, me, yy)),
    inside: (x, z, yy) => state.parked && ship.inside(x, z, yy),
    atDeck: (me, yy) => state.parked && ship.near(me, yy)?.id === 'fly',
    update: (t, dt) => { if (state.parked) ship.update(t, dt, false); },
  };

  return {
    ship, capsule, rocket, state, walk, cabin, spacewalk: walkOut, face: FACE, park: PARK, pad: PAD,
    reset, hide,
    // get the station and the space around it ready in the background while you walk about, so the first flight does
    // not stop to think halfway
    warm(renderer, camera, him, glowing) {
      const homes = [body.parent, pod.parent], was = him?.parent;
      space.add(body); space.add(pod); space.add(rocket.stack); if (him) cabin.scene.add(him);   // with him aboard, so his light is counted
      for (const scene of [space, cabin.scene]) renderer.compileAsync(scene, camera).catch(() => {});
      if (him) { space.add(him); walkOut.group.visible = true; renderer.compileAsync(space, camera).catch(() => {}); walkOut.group.visible = false; cabin.scene.add(him); }
      // the flames, plasma and capsule on Earth too; with the glow on, that scene is drawn off screen first, so ready it that way
      const offScreen = glowing ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null;
      renderer.setRenderTarget(offScreen); renderer.compileAsync(earthScene, camera).catch(() => {}); renderer.setRenderTarget(null);
      offScreen?.dispose();
      [body, pod].forEach((m, i) => { if (homes[i]) homes[i].add(m); else m.removeFromParent(); });
      rocket.group.add(rocket.stack);
      if (him) { if (was) was.add(him); else him.removeFromParent(); }
      for (const m of [earth.material.map, moon.material.map]) if (m.image) renderer.initTexture(m);
    },
    // from the foot of the launch tower
    launch() { rocket.reset(); Object.assign(state, { active: true, from: 'earth', y: 0, v: 0 }); quiet(); last.scene = null; go('lift'); },
    // from high over the Moon
    leaveMoon() { hide(); Object.assign(state, { active: true, from: 'moon' }); last.scene = null; go('transfer'); ship.door(0); },
    // E: cut a long part short, or take the hatch you are floating by
    press(me) {
      if (!state.active) return null;
      if (state.phase === 'aboard') {
        if (!state.choice) {
          const did = cabin.use();
          if (did !== 'walk') return did ? 'skip' : null;
          walkOut.enter(me); go('walk'); return 'out';
        }
        go(state.choice === 'earth' ? 'undock' : 'depart'); return state.choice;
      }
      if (state.phase === 'walk') {
        const did = walkOut.use();
        if (did !== 'in') return did ? 'skip' : null;
        walkOut.leave(); cabin.back(me); go('aboard'); return 'in';
      }
      const next = { lift: 'cross', cross: 'count', count: 'ascent', ascent: 'stage', stage: 'transfer', transfer: 'dock', dock: 'aboard', depart: 'arrive', undock: 'entry', burn: 'entry', entry: 'drogue' }[state.phase];
      if (!next) return null;
      if (next === 'aboard') cabin.enter(me, state.from === 'moon' ? 'ship' : 'capsule');
      if (state.phase === 'stage') rocket.reset();
      go(next); return 'skip';
    },
    // moves the trip on and places the camera. Says which scene to draw and what to show
    step(dt, t, me, input, camera, pilot) {
      const out = this.shot(dt, t, me, input, camera, pilot);
      if (!out.done) { glideCamera(dt, camera, out); if (state.phase !== 'aboard' && state.phase !== 'walk') lookAround(me, camera, out); }
      return out;
    },
    shot(dt, t, me, input, camera, pilot) {
      state.t += dt;
      const p = state.phase, k = LONG[p] ? Math.min(1, state.t / LONG[p]) : 0;
      const walking = p === 'walk';
      const out = { scene: space, fade: 0, shown: false, float: false, line: '', prompt: '', shake: 0, place: 'Flying · imaginary trip' };
      if (walking) { flames.visible = dust.visible = plasma.visible = puffs.visible = drogues.visible = mains.visible = false; } else quiet();
      station.update(t);
      const inSpace = () => { put(body, space); put(pod, space); body.visible = true; ship.shade(false); ship.door(0); shipRing.visible = podRing.visible = false; station.group.visible = true; moon.visible = true; starMat.opacity = 1; space.background.setHex(0); earth.scale.setScalar(1); };
      // the Earth under the station, and the two docking places
      const orbit = () => { earth.position.set(-30, -118, -20); earth.scale.setScalar(2.4); earth.rotation.set(0.4, 1.0 + t * 0.012, 0.15); moon.position.set(-260, 80, 160); };
      const shipDocked = station.portShip + 8.1, podDocked = station.portCapsule - 3.5;
      const holdShip = (z) => { body.position.set(0, -DECK - 0.2, z); body.rotation.set(0, 0, 0); };
      const holdPod = (z) => { pod.position.set(0, 0, z); pod.rotation.set(Math.PI / 2, 0, 0); capsule.trunk.position.set(0, 0, 0); capsule.trunk.visible = true; capsule.door(0); };

      if (p === 'lift' || p === 'cross' || p === 'count' || p === 'ascent') {   // on the launch pad
        out.scene = earthScene; out.place = 'The launch pad';
        if (p === 'lift') {
          const y = 0.2 + (CAB - 0.2) * ease((state.t - 0.8) / (LONG.lift - 1.4));
          rocket.lift(y); rocket.swing(0); rocket.clouds(t, 0, 1);
          out.shown = true; pilot.set(rocket.foot.x, y + 0.08, rocket.foot.z); out.heading = -Math.PI / 2;
          camera.position.set(PADR.x + 21, y * 0.85 + 4, PADR.z + 15); camera.lookAt(aim.set(PADR.x + 3, y + 1, PADR.z));
          out.line = 'Riding the lift up the launch tower…';
          out.fade = 1 - ease(state.t / 0.6);
          if (k >= 1) go('cross');
        } else if (p === 'cross') {
          rocket.lift(CAB); rocket.swing(0); rocket.clouds(t, 0, 1);
          const far = rocket.foot.x - rocket.door.x, x = rocket.foot.x - far * ease(k / 0.92), was = rocket.foot.x - far * ease((k - dt / LONG.cross) / 0.92);
          out.shown = k < 0.95; pilot.set(x, CAB, PADR.z); out.heading = -Math.PI / 2; out.walk = [x - was, 0];
          camera.position.set(PADR.x + 8.5, CAB + 2.6, PADR.z + 9); camera.lookAt(aim.set(PADR.x + 2.8, CAB + 0.9, PADR.z));
          out.line = 'Across the walkway to the capsule';
          out.fade = ease((k - 0.93) / 0.07);
          if (k >= 1) go('count');
        } else if (p === 'count') {
          rocket.lift(CAB); rocket.swing(ease((state.t - 0.8) / 2.4));
          const lit = state.t > LONG.count - 1.6;
          rocket.fire(lit, false, t); rocket.clouds(t, lit ? ease((state.t - (LONG.count - 1.6)) / 1.2) : 0, 1);
          camera.position.set(PADR.x + 28, 9, PADR.z + 30); camera.lookAt(aim.set(PADR.x, 16, PADR.z));
          const left = Math.ceil(LONG.count - state.t);
          out.line = state.t < 2 ? 'Hatch closed · the walkway swings away' : lit ? 'Ignition…' : `T minus ${left}`;
          out.shake = lit ? 0.14 : 0; out.fade = 1 - ease(state.t / 0.7);
          if (k >= 1) go('ascent');
        } else {
          const s = state.t, y = 2.3 * s * s; state.y = y;
          rocket.swing(1); rocket.stack.position.set(-ease((s - 3) / 8) * 16, y, 0); rocket.stack.rotation.z = ease((s - 3) / 8) * 0.2;
          rocket.fire(true, false, t); rocket.clouds(t, 1 - ease((s - 3) / 7), 0);
          camera.position.set(PADR.x + 33, 6, PADR.z + 36); camera.lookAt(aim.set(PADR.x + rocket.stack.position.x, 16 + y * 0.95, PADR.z));
          out.line = `Lift-off · ${Math.round(y * 4).toLocaleString('en')} m and climbing`;
          out.shake = 0.16 * Math.max(0.15, 1 - s / 5); out.fade = ease((k - 0.9) / 0.1);
          if (k >= 1) go('stage');
        }
      } else if (p === 'stage') {
        // ----- high up: the boosters peel off, then the first stage, and the second stage carries you on
        inSpace(); body.removeFromParent(); pod.removeFromParent(); moon.visible = false; station.group.visible = false;
        earth.scale.setScalar(13); earth.position.set(0, -590, 0); earth.rotation.set(1.0 + k * 0.1, 0.6, 0);
        put(rocket.stack, space); rocket.stack.position.set(0, 0, 14); rocket.stack.rotation.set(-Math.PI / 2, 0, 0);
        const off = Math.max(0, state.t - 1.8), drop = Math.max(0, state.t - 4.6), burn = state.t > 5.3;
        for (const b of rocket.boosters) { b.position.set(0, -off * off * 1.1, b.side * off * 1.5); b.rotation.x = b.side * off * 0.09; b.fire.visible = false; }
        rocket.core.position.set(0, -drop * drop * 1.5, 0); rocket.core.rotation.x = drop * 0.05;
        rocket.mast.position.set(0, Math.max(0, state.t - 6.2) ** 2 * 6, 0);
        rocket.fire(drop === 0, burn, t); if (off > 0) for (const b of rocket.boosters) b.fire.visible = false;
        camera.position.set(31, 9, -1); camera.lookAt(aim.set(0, -2, -6));
        out.line = state.t < 1.8 ? 'Full thrust' : state.t < 4.6 ? 'Booster separation' : state.t < 6.2 ? 'First stage separation · second stage lights' : 'Escape mast away · into orbit';
        if ((state.t >= 1.8 && state.t - dt < 1.8) || (state.t >= 4.6 && state.t - dt < 4.6)) out.clunk = true;
        out.shake = state.t < 4.6 ? 0.07 : 0.02;
        out.fade = Math.max(1 - ease(state.t / 0.8), ease((k - 0.93) / 0.07));
        if (k >= 1) { rocket.reset(); go('transfer'); }
      } else if (p === 'transfer') {
        inSpace(); orbit(); state.parked = false;
        if (state.from === 'moon') {
          holdPod(podDocked); const z = 120 - (120 - 50) * ease(k); holdShip(z); moon.position.set(-18, 6, z + 70);
          camera.position.set(17, 6, z + 17); camera.lookAt(aim.set(-1, 0, z * 0.45));
          out.line = `Coasting from the Moon to the station · ${Math.round(384 - 383 * k)},000 km to go (about 3 days, shortened)`;
        } else {   // your capsule, fresh off the rocket; the big ship is already waiting at the other port
          holdShip(shipDocked); const z = -110 + 60 * ease(k); holdPod(z); puffs.visible = state.t % 2.6 < 0.5;
          camera.position.set(12, 4.5, z - 13); camera.lookAt(aim.set(-1, 0, z * 0.45));
          out.line = 'Catching up with the station · it circles at about 28,000 km/h (about a day, shortened)';
        }
        out.fade = 1 - ease(state.t / 0.8);
        if (k >= 1) go('dock');
      } else if (p === 'dock') {
        inSpace(); orbit(); const q = ease(Math.min(1, k / 0.85)), moonward = state.from === 'moon';
        const z = moonward ? 50 - (50 - shipDocked) * q : -50 + (50 + podDocked) * q, gap = Math.abs(z - (moonward ? shipDocked : podDocked));
        if (moonward) { holdPod(podDocked); holdShip(z); camera.position.set(52, 13, 44); camera.lookAt(aim.set(0, 0, 15)); }
        else { holdShip(shipDocked); holdPod(z); puffs.visible = k < 0.8 && state.t % 1.3 < 0.3; camera.position.set(31, 9, -48); camera.lookAt(aim.set(0, 0, -23)); }
        out.line = k < 0.86 ? `Docking · ${gap.toFixed(1)} m · slow and straight` : 'Contact · hooks closed · docked';
        if (state.t - dt < LONG.dock * 0.85 && state.t >= LONG.dock * 0.85) out.clunk = true;
        out.fade = ease((k - 0.94) / 0.06);
        if (k >= 1) { cabin.enter(me, moonward ? 'ship' : 'capsule'); go('aboard'); }
      } else if (p === 'aboard') {
        out.scene = cabin.scene; out.place = 'Aboard the space station · you are weightless';
        const room = cabin.step(dt, t, me, input.fx, input.fz, camera, input.fy); state.choice = room.choice;
        pilot.copy(cabin.at); out.shown = true; out.float = room.doing !== 'run'; out.hit = room.hit; out.shake = room.shake; out.fov = room.fov;
        if (room.doing === 'run') { out.heading = Math.PI; out.walk = [0, -dt * 3]; }
        if (room.doing === 'sleep') out.heading = -Math.PI / 2;
        if (room.doing === 'look') out.shown = false;
        out.line = room.line || 'Hold the mouse button or W to fly · Space up · Q down. Capsule hatch: Earth · other hatch: your ship and the Moon';
        out.prompt = state.choice === 'earth' ? 'Board the capsule for Earth (E)' : state.choice === 'moon' ? 'Fly the ship to the Moon (E)' : room.prompt ? `${room.prompt} (E)` : '';
        out.fade = Math.max(1 - ease(state.t / 0.8), room.dim);
      } else if (p === 'walk') {
        // ----- outside, on your safety line
        inSpace(); orbit(); holdShip(shipDocked); holdPod(podDocked); moon.scale.setScalar(1); state.choice = null;
        const got = walkOut.step(dt, t, me, input.fx, input.fz, camera, input.fy);
        pilot.copy(walkOut.at); out.shown = true; out.float = true; out.suit = true; out.pose = walkOut.pose;
        out.place = 'Outside the space station · spacewalk'; out.line = got.line; out.prompt = got.prompt ? `${got.prompt} (E)` : '';
        out.fade = 1 - ease(state.t / 1.2);
      } else if (p === 'depart') {
        inSpace(); orbit(); holdPod(podDocked);
        const z = shipDocked + 70 * k * k; holdShip(z); body.rotation.y = Math.PI * ease((k - 0.25) / 0.35);
        flames.visible = false;
        moon.position.set(-40, 8, 140 - 100 * ease((k - 0.35) / 0.65)); moon.scale.setScalar(1 + 2.2 * ease((k - 0.4) / 0.6));
        camera.position.set(24, 7, z - 10); camera.lookAt(aim.set(-6, 0, z + 8));
        out.line = k < 0.4 ? 'Undocking and backing away' : 'Heading for the Moon (about 3 days, shortened)';
        out.fade = ease((k - 0.88) / 0.12);
        if (k >= 1) go('arrive');
      } else if (p === 'arrive') {
        moon.scale.setScalar(1); out.done = 'moon'; out.fade = 1; hide();
      } else if (p === 'undock') {
        inSpace(); orbit(); holdShip(shipDocked); moon.scale.setScalar(1);
        const z = podDocked - 22 * k * k; holdPod(z); puffs.visible = k > 0.08 && k < 0.45;
        camera.position.set(30, 9, -38); camera.lookAt(aim.set(0, 0, -20));
        out.line = 'Hatch shut · the capsule lets go and backs away';
        out.fade = 1 - ease(state.t / 0.8);
        if (k >= 1) go('burn');
      } else if (p === 'burn') {
        inSpace(); orbit(); holdShip(shipDocked); station.group.visible = false; body.visible = false;
        pod.position.set(0, 0, -34); tilt.set(Math.PI / 2 * (1 - ease((k - 0.45) / 0.4)), 0, 0); pod.rotation.set(tilt.x, 0, 0); capsule.door(0);
        const gone = ease((k - 0.08) / 0.5); capsule.trunk.position.y = -gone * 9; capsule.trunk.rotation.z = gone * 0.5; capsule.trunk.visible = k < 0.75;
        puffs.visible = k > 0.55;
        camera.position.set(15, 3, -28); camera.lookAt(aim.set(0, -1, -34));
        out.line = k < 0.5 ? 'Dropping the trunk' : 'Burning the thrusters to slow down and fall out of orbit';
        out.fade = ease((k - 0.9) / 0.1);
        if (k >= 1) { body.visible = true; go('entry'); }
      } else if (p === 'entry') {
        inSpace(); body.visible = true; body.removeFromParent(); station.group.visible = false; moon.visible = false;
        plasma.visible = true;
        const heat = ease(k / 0.22) * (1 - ease((k - 0.72) / 0.28)), R = 520, high = 75 - 55 * ease(k);
        earth.scale.setScalar(R / 40); earth.position.set(0, -R - high, 0); earth.rotation.set(1.0 + k * 0.16, 0.6, 0);
        space.background.setRGB(0.02 * k, 0.08 * ease(k), 0.22 * ease(k), THREE.SRGBColorSpace); starMat.opacity = 1 - k * 0.8;
        pod.position.set(0, -1.2, 0); pod.rotation.set(Math.sin(t * 2.1) * 0.06 * heat, 0.5, Math.sin(t * 2.7) * 0.07 * heat); capsule.trunk.visible = false; capsule.door(0);
        plasma.position.y = -1.2;
        for (const m of plasma.children) if (m.userData.o) m.material.opacity = m.userData.o * heat * (0.8 + 0.2 * Math.random());
        for (const m of tongues) { m.material.opacity = heat * (0.14 + 0.22 * Math.random()); m.scale.y = 0.6 + 0.6 * Math.random(); }
        for (let i = 0; i < SPARKS; i++) { const [a, r, off, speed] = seeds[i], q = (off + t * speed * 1.3) % 1; sparkAt.set([Math.cos(a) * r * (1 + q), -0.3 + q * 11, Math.sin(a) * r * (1 + q)], i * 3); }
        sparkGeo.attributes.position.needsUpdate = true; sparkMat.opacity = heat;
        camera.position.set(9.5, 3.4, 6.5); camera.lookAt(aim.set(0, 0.2, 0));
        out.shake = heat * 0.22;
        const speed = Math.round((28000 - 27400 * ease(k)) / 100) * 100;
        out.line = `Re-entry · ${speed.toLocaleString('en')} km/h · ${k > 0.25 && k < 0.65 ? 'radio blackout in the plasma' : 'the heat shield takes the fire'}`;
        out.fade = Math.max(1 - ease(state.t / 0.8), ease((k - 0.9) / 0.1));
        if (k >= 1) go('drogue');
      } else {
        // ----- the last part, over the desert. The ship has flown itself back to its pad
        out.scene = earthScene; if (!state.parked) parkShip(); body.visible = true;
        put(pod, earthScene); podRing.visible = true; capsule.trunk.visible = false; pod.rotation.set(0, FACE, 0);
        out.fade = p === 'drogue' ? 1 - ease(state.t / 0.9) : 0;
        if (p === 'drogue') {
          state.y = 75 - 30 * k; drogues.visible = true; const open = 0.3 + 0.7 * ease(state.t / 0.9); drogues.scale.set(open, 1, open); silk.opacity = cord.opacity = 1;
          pod.rotation.set(Math.sin(t * 2.2) * 0.09, FACE, Math.sin(t * 2.9) * 0.09);
          out.line = `Two small drogue parachutes steady it · ${Math.ceil(state.y)} m`;
          if (k >= 1) go('mains');
        } else if (p === 'mains') {
          state.y = 45 - 39 * k; mains.visible = true; const open = 0.2 + 0.8 * ease(state.t / 2); mains.scale.set(open, 1, open); silk.opacity = cord.opacity = 1;
          pod.rotation.set(Math.sin(t * 1.1) * 0.04, FACE, Math.sin(t * 1.4) * 0.05);
          out.line = `Four main parachutes · ${Math.ceil(state.y)} m`;
          if (k >= 1) go('touch');
        } else if (p === 'touch') {
          state.v = Math.max(1.1, state.y * 0.9); state.y = Math.max(0, state.y - state.v * dt);
          mains.visible = true; mains.scale.set(1, 1, 1);
          puffs.visible = state.y < 2.5 && state.y > 0;
          out.line = state.y < 2.5 ? 'Braking rockets fire' : `Four main parachutes · ${Math.ceil(state.y)} m`;
          kick(PAD, t, state.y < 2.5 && state.y > 0 ? 1 - state.y / 3 : 0);
          if (state.y <= 0) { go('hatch'); out.touched = true; }
        } else {
          state.y = 0;
          mains.visible = state.t < 1.5; mains.position.set(state.t * 3, -state.t * 3.5, 0); silk.opacity = cord.opacity = Math.max(0, 1 - state.t / 1.5);
          kick(PAD, t, Math.max(0, 0.8 - state.t));
          capsule.door(ease((state.t - 1.6) / 1.8));
          out.line = state.t < 1.6 ? 'Touchdown · welcome home' : 'The hatch is opening…';
          if (state.t > 1.6 && state.t - dt <= 1.6) out.opening = true;
          if (state.t > 3.8) { out.done = 'earth'; mains.position.set(0, 0, 0); Object.assign(state, { active: false, landed: true }); }
        }
        pod.position.set(PAD.x, state.y, PAD.z);
        if (p === 'hatch') { const at = capsule.world(4.2, 9); camera.position.set(at.x, 2.8, at.z); camera.lookAt(aim.set(PAD.x, 1.5, PAD.z)); }
        else { const near = p === 'touch' ? 17 : 27; camera.position.set(PAD.x - near, 3 + state.y * 0.8, PAD.z + near * 0.7); camera.lookAt(aim.set(PAD.x, state.y + 2 + Math.min(5, state.y * 0.25), PAD.z)); out.shake = p === 'touch' && state.y < 2.5 ? 0.07 : 0; }
      }
      return out;
    },
  };
}
