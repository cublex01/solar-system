// The Moon walk: an imaginary gate by the lab takes you to a patch of the Moon, where you walk and jump in a sixth of
// the Earth's gravity, leave footprints, pick up rock samples and look back at the Earth. The facts on the boards are real.
import * as THREE from 'three';
import { createShip, DECK } from './ship.js';
import { createWormholeGate } from './wormhole.js';
import { createApollo, SITE } from './apollo.js';

const G = 1.62, JUMP = 3, WALK = 2.3, RUN = 4.2, LOPE = { time: 1.05, high: 0.34 }, EDGE = 112;   // metres and seconds, as on the Moon
export const HOME_GATE = { x: 12.5, z: 27 };                    // where the gate stands outside the lab
const GATE = { x: 0, z: 12.5 }, LANDER = { x: -8, z: -13 };
const std = (color, roughness = 0.8, metalness = 0.1, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const lit = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
// the same scatter every visit
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function words(title, lines, w = 1.9, h = 1.1, behind = null) {
  const draw = (lines) => canvas(760, 440, (g, W, H) => {
    g.fillStyle = '#0b1622'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6ff2ff'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    g.textAlign = 'center'; g.fillStyle = '#6ff2ff'; g.font = "700 58px 'Space Grotesk', Arial"; g.fillText(title, W / 2, 100);
    g.fillStyle = '#eafaff'; g.font = "500 42px 'Space Grotesk', Arial"; lines.forEach((l, i) => g.fillText(l, W / 2, 196 + i * 66));
  });
  const map = draw(lines);
  // the same words on both faces, so they never read backwards
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(0xffffff, { map })), other = face.clone(), both = new THREE.Group();
  if (behind) other.material = lit(0xffffff, { map: draw(behind) });
  other.rotation.y = Math.PI; both.add(face, other); return both;
}

// a wormhole with its name over it
export function createGate(title, env, soil) {
  const gate = createWormholeGate(env, soil);
  const sign = words(title, ['imaginary wormhole', 'walk in, or press E'], 1.7, 0.98, ['the way in is', 'round the other side']); sign.position.set(0, 4.3, 0); gate.group.add(sign);
  return gate;
}

export function createMoon(env) {
  seed = 7;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); scene.add(m); return m; };

  // ----- the ground: flat where you arrive, craters further out
  const craters = [];
  while (craters.length < 70) {
    const x = (rand() - 0.5) * 190, z = (rand() - 0.5) * 190, r = 1.5 + rand() ** 3 * 12;
    if (Math.hypot(x, z) < 11 + r || Math.hypot(x - LANDER.x, z - LANDER.z) < 11 + r || Math.hypot(x - SITE.x, z - SITE.z) < 17 + r) continue;
    craters.push([x, z, r]);
  }
  function ground(x, z) {
    let y = 0.12 * Math.sin(x * 0.19) * Math.cos(z * 0.23) + 0.05 * Math.sin(x * 0.61 + z * 0.47);
    y *= Math.min(1, Math.max(0, (Math.hypot(x, z) - 7) / 8));
    for (const [cx, cz, r] of craters) {
      const k = Math.hypot(x - cx, z - cz) / r;
      if (k < 1) y += r * 0.13 * (k * k - 1) + r * 0.04 * k ** 4; else if (k < 1.6) y += r * 0.04 * ((1.6 - k) / 0.6) ** 2;
    }
    return y;
  }
  const speckle = canvas(512, 512, (g, W, H) => {
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26000; i++) { const v = 90 + rand() * 120; g.fillStyle = `rgba(${v},${v},${v},${0.25 + rand() * 0.4})`; const s = 1 + rand() ** 4 * 7; g.fillRect(rand() * W, rand() * H, s, s); }
  });
  speckle.wrapS = speckle.wrapT = THREE.RepeatWrapping; speckle.repeat.set(48, 48);
  const land = new THREE.PlaneGeometry(260, 260, 260, 260); land.rotateX(-Math.PI / 2);
  const p = land.attributes.position, shade = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, ground(x, z));
    const v = 0.62 + 0.1 * Math.sin(x * 0.07 + 2) * Math.sin(z * 0.05) + rand() * 0.05; shade.push(v, v, v * 0.99);
  }
  land.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); land.computeVertexNormals();
  add(new THREE.Mesh(land, std(0xffffff, 1, 0, { map: speckle, bumpMap: speckle, bumpScale: 1.6, vertexColors: true })));
  // beyond it the plain simply carries on to the horizon, so there is no end of the ground to see from the far edge
  const far = speckle.clone(); far.repeat.set(332, 332);
  add(new THREE.Mesh(new THREE.RingGeometry(128, 900, 72, 1).rotateX(-Math.PI / 2), std(0xffffff, 1, 0, { map: far, bumpMap: far, bumpScale: 1.6, color: new THREE.Color(0.63, 0.63, 0.624) })), 0, -0.35, 0);
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), std(0x6d6d6f, 1, 0, { flatShading: true }), 420), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const boulders = [];   // [x, z, radius, height of the top]: the ones big enough to stop you
  for (let i = 0; i < 420; i++) {
    let x, z; do { x = (rand() - 0.5) * 180; z = (rand() - 0.5) * 180; } while (Math.hypot(x, z) < 6 || Math.hypot(x - LANDER.x, z - LANDER.z) < 9.5 || Math.hypot(x - SITE.x, z - SITE.z) < 15);
    const s = 0.06 + rand() ** 4 * 1.1; e.set(rand() * 0.3, rand() * 6, rand() * 0.3);
    if (s > 0.16) boulders.push([x, z, s * 1.05, ground(x, z) + s * 0.9]);
    mx.compose(new THREE.Vector3(x, ground(x, z) + s * 0.2, z), q.setFromEuler(e), new THREE.Vector3(s * 1.25, s * 0.75, s)); stones.setMatrixAt(i, mx);
  }
  scene.add(stones);

  // ----- the sky: hard sunlight, steady stars and the Earth
  const sun = new THREE.DirectionalLight(0xfff6e8, 3.1); sun.position.set(60, 45, 25); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x6d86b8, 0x202022, 0.55));   // light off the ground and the Earth
  const stars = new Float32Array(3600 * 3);
  for (let i = 0; i < 3600; i++) { const u = rand() * 2 - 1, a = rand() * 6.283, r = Math.sqrt(1 - u * u); stars[i * 3] = Math.cos(a) * r * 500; stars[i * 3 + 1] = Math.abs(u) * 500; stars[i * 3 + 2] = Math.sin(a) * r * 500; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false })));
  const loader = new THREE.TextureLoader(), map = (file) => { const t = loader.load(file); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const earth = add(new THREE.Mesh(new THREE.SphereGeometry(17, 64, 48), std(0xffffff, 0.9, 0, { map: map('textures/earth.jpg') })), 85, 92, -290);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(17.25, 64, 48), std(0xffffff, 1, 0, { alphaMap: loader.load('textures/earth_clouds.jpg'), transparent: true, opacity: 0.85, depthWrite: false })); earth.add(clouds);
  earth.rotation.z = 0.4;

  // ----- what is out there
  const solids = [];
  // the big ship, its door toward the gate
  const shipFace = Math.atan2(GATE.x - LANDER.x, GATE.z - LANDER.z);
  const ship = createShip(env, LANDER, ground(LANDER.x, LANDER.z), shipFace); scene.add(ship.group); ship.door(1);
  const back = createGate('BACK TO THE LAB', env, 0x7c7c80); add(back.group, GATE.x, 0, GATE.z); back.group.rotation.y = Math.PI;   // its mouth faces the landing ground
  for (const s of [-1.55, -1.1, 1.1, 1.55]) solids.push([GATE.x + s, GATE.z, 0.42]);
  // the lab's own flag, held out on a rod since there is no wind to fly it
  const pole = std(0xcfd4da, 0.3, 0.9);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 10), pole), 4.5, 1.2, -8); solids.push([4.5, -8, 0.3, 2.4]);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 8), pole), 5.1, 2.34, -8).rotation.z = Math.PI / 2;
  add(new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.74), std(0xffffff, 0.8, 0, { side: THREE.DoubleSide, map: canvas(384, 256, (g) => { g.fillStyle = '#10243f'; g.fillRect(0, 0, 384, 256); g.fillStyle = '#ffc46e'; g.beginPath(); g.arc(192, 108, 46, 0, 7); g.fill(); g.strokeStyle = '#6ff2ff'; g.lineWidth = 10; g.beginPath(); g.ellipse(192, 108, 90, 22, -0.3, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = "700 40px 'Space Grotesk', Arial"; g.fillText('SECRET LAB', 192, 218); }) })), 5.12, 1.95, -8);
  for (const [x, z, ry, title, lines] of [
    [5.5, 1.5, -0.7, 'GRAVITY', ['About one sixth of Earth’s.', 'Jump, and see', 'how high you go.']],
    [-9, 5, 0.9, 'NO AIR', ['No wind and no sound.', 'Footprints can last for', 'millions of years.']],
    [2, -17, 0, 'THE EARTH', ['About 384,000 km away.', 'People first walked', 'on the Moon in 1969.']],
  ]) {
    const board = words(title, lines); add(board, x, ground(x, z) + 1.5, z).rotation.y = ry;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8), pole), x, ground(x, z) + 0.5, z); solids.push([x, z, 0.6, ground(x, z) + 2.05]);
  }

  const apollo = createApollo({ scene, ground, solids, words, canvas });

  // ----- five rock samples to find, each under a small light
  const samples = [[9, -6], [-15, 2], [3, -28], [-22, -24], [26, -14]].map(([x, z]) => {
    const g = new THREE.Group(), y = ground(x, z); add(g, x, y, z);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), std(0xb9a7ff, 0.35, 0.4, { emissive: 0x4a36a8, flatShading: true })); rock.position.y = 0.3; g.add(rock);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6, 8, 1, true), lit(0xb9a7ff, { transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })); beam.position.y = 3.4; g.add(beam);
    return { x, z, g, rock, taken: false };
  });

  // ----- footprints, the last 240 of them
  const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x17171a, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 240);
  prints.count = 0; prints.frustumCulled = false; scene.add(prints);
  let printN = 0;
  const flat = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function footprint(x, z, heading, side) {
    const px = x + Math.cos(heading) * side * 0.11, pz = z - Math.sin(heading) * side * 0.11;
    mx.compose(flat.set(px, ground(px, pz) + 0.015, pz), q.setFromAxisAngle(up, heading), new THREE.Vector3(0.075, 1, 0.16));
    prints.setMatrixAt(printN % 240, mx); printN++; prints.count = Math.min(240, printN); prints.instanceMatrix.needsUpdate = true;
  }

  // dust kicked up by boots and wheels. With no air to hold it, every grain flies a clean arc and drops straight back down, slowly
  const GRAINS = 500, grainAt = new Float32Array(GRAINS * 3).fill(-999), grainV = new Float32Array(GRAINS * 3), grainOn = new Uint8Array(GRAINS);
  const grainGeo = new THREE.BufferGeometry(); grainGeo.setAttribute('position', new THREE.BufferAttribute(grainAt, 3));
  const grains = new THREE.Points(grainGeo, new THREE.PointsMaterial({ color: 0xb9b9bc, size: 0.075, transparent: true, opacity: 0.85, depthWrite: false, map: canvas(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.55, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }) }));
  grains.frustumCulled = false; scene.add(grains);
  let grainN = 0, flying = 0;
  function kick(x, z, y, n, power, vx = 0, vz = 0) {
    for (let j = 0; j < n; j++) {
      const i = grainN++ % GRAINS, a = Math.random() * 6.283, out = (0.25 + Math.random() * 0.75) * power;
      grainAt.set([x + Math.cos(a) * 0.12, y + 0.03, z + Math.sin(a) * 0.12], i * 3);
      grainV.set([Math.cos(a) * out + vx, (0.35 + Math.random() * 0.9) * power, Math.sin(a) * out + vz], i * 3);
      if (!grainOn[i]) flying++; grainOn[i] = 1;
    }
  }
  function settleDust(dt) {
    if (!flying) return;
    for (let i = 0; i < GRAINS; i++) {
      if (!grainOn[i]) continue;
      const o = i * 3; grainV[o + 1] -= G * dt;
      for (let k = 0; k < 3; k++) grainAt[o + k] += grainV[o + k] * dt;
      if (grainV[o + 1] < 0 && grainAt[o + 1] < ground(grainAt[o], grainAt[o + 2])) { grainOn[i] = 0; flying--; grainAt[o + 1] = -999; }
    }
    grainGeo.attributes.position.needsUpdate = true;
  }

  const you = { y: 0, vy: 0, vx: 0, vz: 0, air: false, held: false, walked: 0, side: 1, high: 0, best: 0, lope: 0, lopeU: -1, lopeSide: 1 };
  const free = (x, z) => Math.hypot(x, z) < EDGE && !ship.blocks(x, z, you.y) && !(z > GATE.z - 0.02 && z < GATE.z + 0.5 && Math.abs(x - GATE.x) < 1.3) && !solids.some(([sx, sz, r, top = Infinity]) => top - you.y > 0.35 && Math.hypot(x - sx, z - sz) < r)
    && !boulders.some(([bx, bz, r, top]) => top - you.y > 0.35 && Math.hypot(x - bx, z - bz) < r + 0.22);
  // what is under your feet: the ground, or the top of a rock you have stepped or jumped onto
  const floorAt = (x, z) => ship.floor(x, z, you.y) ?? [...boulders, ...solids.filter((o) => o[3])].reduce((y, [bx, bz, r, top]) => (top > y && top - you.y <= 0.35 && Math.hypot(x - bx, z - bz) < r + 0.12 ? top : y), ground(x, z));
  return {
    scene, ground, floorAt, you, samples, ship, shipFace, landerAt: LANDER, kick, footprint, craters, boulders, solids, edge: EDGE, apollo, canvas,
    // where he stands when the door has come down: just inside it, looking out
    doorstep: { ...ship.world(0, 3.4), yaw: shipFace + Math.PI, pitch: -0.12 },
    reset() { Object.assign(you, { y: 0, vy: 0, vx: 0, vz: 0, air: false, held: true, walked: 0, high: 0, lope: 0, lopeU: -1 }); printN = 0; prints.count = 0; for (const s of samples) { s.taken = false; s.g.visible = true; } apollo.reset(); },
    // input: fx, fz (-1 to 1, along the view), run, jump. Moves me and returns what happened this frame
    step(dt, me, { fx, fz, run, jump }) {
      const c = Math.cos(me.yaw), s = Math.sin(me.yaw), speed = run ? RUN : WALK, out = {};
      // on your feet you turn and stop quickly; in flight you can only nudge yourself
      const k = Math.min(1, dt * (you.air ? 0.8 : 7));
      you.vx += ((fx * c + fz * s) * speed - you.vx) * k; you.vz += ((-fx * s + fz * c) * speed - you.vz) * k;
      const wasX = me.x, wasZ = me.z, nx = me.x + you.vx * dt, nz = me.z + you.vz * dt;
      if (free(nx, nz)) { me.x = nx; me.z = nz; } else if (free(nx, me.z)) me.x = nx; else if (free(me.x, nz)) me.z = nz; else you.vx = you.vz = 0;
      out.dx = me.x - wasX; out.dz = me.z - wasZ;
      const floor = floorAt(me.x, me.z);
      if (!you.air && you.y - floor > 0.25) { you.air = true; you.vy = 0; you.from = you.y; you.high = 0; }   // walked off a rock
      if (jump && !you.held && !you.air) { you.air = true; you.y += you.lope; you.vy = JUMP; you.from = floor; you.high = 0; out.jumped = true; kick(me.x, me.z, floor, 26, 0.9); }
      you.held = jump;
      if (you.air) {
        you.y += you.vy * dt - 0.5 * G * dt * dt; you.vy -= G * dt; you.high = Math.max(you.high, you.y - you.from);
        if (you.y <= floor && you.vy < 0) { you.air = false; you.y = floor; you.vy = 0; you.best = Math.max(you.best, you.high); out.landed = true; if (floor - ground(me.x, me.z) < 0.05) kick(me.x, me.z, floor, 60, 1.25); }
        you.lope = 0; you.lopeU = -1;
      } else {
        you.y = floor; you.walked += Math.hypot(out.dx, out.dz);
        const soil = floor - ground(me.x, me.z) < 0.05, moving = Math.hypot(out.dx, out.dz) > dt * 2.6, bounding = run && moving && !ship.inside(me.x, me.z, you.y);
        // running here is a string of long, slow bounds: each push-off carries you for a second
        if (you.lopeU < 0 && bounding) { you.lopeU = 0; you.lopeSide = -you.lopeSide; if (soil) kick(me.x, me.z, floor, 12, 0.7); }
        if (you.lopeU >= 0) {
          you.lopeU += dt / LOPE.time;
          if (you.lopeU >= 1) {
            out.step = true; you.walked = 0;
            if (soil) { footprint(me.x, me.z, me.yaw + Math.PI, you.lopeSide); kick(me.x, me.z, floor, 30, 0.95); }
            if (bounding) { you.lopeU -= 1; you.lopeSide = -you.lopeSide; } else you.lopeU = -1;
          }
          you.lope = you.lopeU < 0 ? 0 : LOPE.high * 4 * you.lopeU * (1 - you.lopeU);
        } else if (you.walked > 0.55 && soil) { you.walked = 0; you.side = -you.side; footprint(me.x, me.z, Math.atan2(out.dx, out.dz), you.side); kick(me.x, me.z, floor, 7, 0.45); out.step = true; }
      }
      if (you.air && you.vy > 0 && ship.inside(me.x, me.z, you.y) && you.y > ground(LANDER.x, LANDER.z) + DECK + 1.1) you.vy = 0;   // the cabin roof
      if (out.landed) for (const n of [-1, 1]) footprint(me.x, me.z, me.yaw + Math.PI, n);
      for (const n of samples) if (!n.taken && Math.hypot(me.x - n.x, me.z - n.z) < 1.3) { n.taken = true; n.g.visible = false; out.sample = true; }
      return out;
    },
    found: () => samples.filter((n) => n.taken).length,
    gate: back, gateAt: GATE, free,
    nearGate: (me) => me.z < GATE.z && Math.hypot(me.x - GATE.x, me.z - GATE.z) < 2.6,
    update(t, dt, boost) {
      const reply = ship.update(t, dt, boost); back.update(t); settleDust(Math.min(dt, 0.05)); apollo.update(t); earth.rotation.y += dt * 0.02; clouds.rotation.y += dt * 0.006;
      for (const n of samples) { n.rock.rotation.y = t * 1.2; n.rock.position.y = 0.32 + 0.06 * Math.sin(t * 2 + n.x); }
      return reply;
    },
  };
}
