// The helm: fly the imaginary destroyer 3I/ATLAS among the worlds. Keys, or drag to steer and hold the buttons on a phone.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildDestroyer, LENGTH } from '../world/destroyer.js';
import { createBumps } from '../world/bumps.js';

const SIZE = 2.4 / LENGTH;                      // she is a little shorter than the Earth is wide
const CRUISE = 7, BOOST = 28, BACK = -3;        // scene units a second
// ways of looking at her: [round from behind, up, how far]
const VIEWS = [['Behind', 0, 0.2, 1], ['Side', Math.PI / 2, 0.08, 1.15], ['Above', 0, 1.35, 1.2], ['Front', Math.PI, 0.14, 1.1], ['Below', 0.6, -0.9, 1.1]];
const FLIGHT = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyV', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space', 'Escape'];
const clamp = THREE.MathUtils.clamp;

export function createHelm({ renderer, camera, onExit }) {
  let ship = null, active = false, worlds = [], view = 0, zoom = 1, speed = 0, yaw = 0, pitch = 0, yawRate = 0, pitchRate = 0, roll = 0;
  const pos = new THREE.Vector3(), seen = new THREE.Quaternion(), aim = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const fwd = new THREE.Vector3(), tmp = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  const keys = new Set(), held = new Set(), pointers = new Map(), drag = { x: 0, y: 0 };

  // the screen over the sky while you fly: drag anywhere to steer
  const el = document.createElement('div');
  el.className = 'helm hidden';
  el.innerHTML = `<div class="helm-pad"></div>
    <div class="helm-top"><div><b>3I/ATLAS</b><span class="helm-info"></span></div><button class="helm-view">View: Behind</button><button class="helm-exit">Leave the helm</button></div>
    <p class="helm-tip">W/S forward and back · A/D turn · ↑/↓ nose up and down · Q/E roll · Shift boost · Space stop · V view · drag to steer · scroll to zoom</p>
    <div class="helm-btns"><button data-hold="KeyS">Back</button><button data-hold="Space">Stop</button><button data-hold="KeyW">Forward</button><button data-hold="ShiftLeft">Boost</button></div>`;
  document.body.appendChild(el);
  const pad = el.querySelector('.helm-pad'), info = el.querySelector('.helm-info'), viewBtn = el.querySelector('.helm-view'), tip = el.querySelector('.helm-tip');

  const nextView = () => { view = (view + 1) % VIEWS.length; viewBtn.textContent = `View: ${VIEWS[view][0]}`; viewBtn.blur(); };
  viewBtn.addEventListener('click', nextView);
  el.querySelector('.helm-exit').addEventListener('click', () => stop());
  for (const b of el.querySelectorAll('[data-hold]')) {
    const code = b.dataset.hold, off = () => { held.delete(code); b.classList.remove('on'); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); held.add(code); if (code === 'ShiftLeft') held.add('KeyW'); b.classList.add('on'); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { off(); if (code === 'ShiftLeft') held.delete('KeyW'); });
  }
  pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x0: e.clientX, y0: e.clientY }); });
  pad.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (p) { drag.x = clamp((e.clientX - p.x0) / 130, -1, 1); drag.y = clamp((e.clientY - p.y0) / 130, -1, 1); }
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, (e) => { pointers.delete(e.pointerId); if (!pointers.size) drag.x = drag.y = 0; });
  pad.addEventListener('wheel', (e) => { e.preventDefault(); zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.55, 3); }, { passive: false });

  // the flying keys are ours alone while at the helm, so they do not also work the sky's controls
  addEventListener('keydown', (e) => {
    if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    if (!FLIGHT.includes(e.code)) return;
    e.preventDefault();
    if (e.code === 'Escape') stop();
    else if (e.code === 'KeyV') { if (!e.repeat) nextView(); } else keys.add(e.code);
  }, true);
  addEventListener('keyup', (e) => keys.delete(e.code), true);
  addEventListener('blur', () => { keys.clear(); held.clear(); });

  const bumps = createBumps(SIZE), turned = new THREE.Quaternion();

  const down = (...codes) => codes.some((c) => keys.has(c) || held.has(c));

  // root: the realm she flies in; bodies: its worlds; near: the world to start beside
  function start(root, bodies, near, rocks) {
    if (!ship) {
      const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
      ship = buildDestroyer(env); ship.group.scale.setScalar(SIZE);
    }
    root.add(ship.group); ship.group.visible = true;
    worlds = bodies; bumps.load(bodies, rocks); bumps.look();
    active = true; speed = yawRate = pitchRate = roll = 0; view = 0; zoom = 1; viewBtn.textContent = 'View: Behind';
    keys.clear(); held.clear(); pointers.clear(); drag.x = drag.y = 0;
    // start on the sunny side of the world, looking at it, so that the Sun lights her from behind you
    const at = near.holder.getWorldPosition(new THREE.Vector3()), out = at.lengthSq() > 1 ? at.clone().normalize() : new THREE.Vector3(0, 0, 1);
    pos.copy(at).addScaledVector(out, -(near.r * 3 + 6)); pos.y += near.r * 0.6 + 0.8;
    tmp.copy(at).sub(pos).normalize();
    yaw = Math.atan2(-tmp.x, -tmp.z) + 0.28; pitch = Math.asin(tmp.y) * 0.5;
    seen.setFromEuler(euler.set(pitch, yaw, 0));
    bumps.push(pos, turned.setFromEuler(euler.set(pitch, yaw, 0)));   // never start inside anything
    camera.near = 0.02; camera.fov = 55; camera.up.set(0, 1, 0); camera.clearViewOffset(); camera.updateProjectionMatrix();
    el.classList.remove('hidden'); document.body.classList.add('helming'); tip.classList.remove('gone');
    setTimeout(() => tip.classList.add('gone'), 12000);
    place(1);
  }

  function stop() {
    if (!active) return;
    active = false; ship.group.visible = false; keys.clear(); held.clear(); bumps.settle();
    el.classList.add('hidden'); document.body.classList.remove('helming');
    onExit();
  }

  function place(k) {
    ship.group.position.copy(pos);
    ship.group.quaternion.setFromEuler(euler.set(pitch, yaw, roll));
    seen.slerp(aim.setFromEuler(euler.set(pitch, yaw, 0)), k);
    const [, round, up, far] = VIEWS[view], dist = 3.1 * far * zoom * (camera.aspect < 0.8 ? 1.7 : 1);
    eye.set(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up)).multiplyScalar(dist).applyQuaternion(seen);
    camera.position.copy(pos).add(eye); bumps.clear(camera.position);
    // from behind, look past her to where you are going
    look.set(0, view === 0 ? 0.45 : 0, view === 0 ? -1.2 : 0).applyQuaternion(seen).add(pos);
    camera.up.set(0, 1, 0); if (view === 2) camera.up.set(0, 0, -1).applyQuaternion(seen);
    camera.lookAt(look);
  }

  function update(dt, t) {
    const boost = down('ShiftLeft', 'ShiftRight');
    const want = down('KeyW') ? (boost ? BOOST : CRUISE) : down('KeyS') ? BACK : 0;
    speed += (want - speed) * (1 - Math.exp(-dt * (down('Space') ? 3.5 : want ? 1.4 : 0.5)));
    const turn = (down('KeyA', 'ArrowLeft') ? 1 : 0) - (down('KeyD', 'ArrowRight') ? 1 : 0) - drag.x;
    const climb = (down('ArrowUp') ? 1 : 0) - (down('ArrowDown') ? 1 : 0) - drag.y;
    const ease = 1 - Math.exp(-dt * 3);
    yawRate += (clamp(turn, -1, 1) * 1.0 - yawRate) * ease;
    pitchRate += (clamp(climb, -1, 1) * 0.8 - pitchRate) * ease;
    yaw += yawRate * dt; pitch = clamp(pitch + pitchRate * dt, -1.35, 1.35);
    // Q and E roll her; let go and she settles level again, banking into her turns
    const spin = (down('KeyQ') ? 1 : 0) - (down('KeyE') ? 1 : 0);
    if (spin) roll += spin * 1.4 * dt; else roll += Math.atan2(Math.sin(yawRate * 0.3 - roll), Math.cos(yawRate * 0.3 - roll)) * (1 - Math.exp(-dt * 1.8));
    fwd.set(0, 0, -1).applyEuler(euler.set(pitch, yaw, 0));
    // she cannot pass through anything: move in small steps, so that even at full boost nothing is skipped over
    bumps.look();
    turned.setFromEuler(euler.set(pitch, yaw, roll));
    const steps = Math.max(1, Math.ceil(Math.abs(speed) * dt / 0.1));
    let hit = false;
    for (let i = 0; i < steps; i++) { pos.addScaledVector(fwd, speed * dt / steps); hit = bumps.push(pos, turned, Math.abs(speed)) || hit; }
    bumps.drift(dt);
    speed *= Math.exp(-bumps.takeDrag());   // ploughing through rock costs her some way
    if (hit) speed *= Math.exp(-dt * 3);
    if (pos.length() > 700) pos.setLength(700);   // the edge of the map
    let near = null, gap = Infinity;
    for (const b of worlds) {
      if (!b.holder.visible || !b.r || b.def.kind === 'craft') continue;
      const d = pos.distanceTo(b.holder.getWorldPosition(tmp)) - b.r;
      if (d < gap) { gap = d; near = b; }
    }
    ship.update(t, dt, Math.abs(speed) / CRUISE);
    place(1 - Math.exp(-dt * 5));
    const text = `${speed > CRUISE + 1 ? 'Boost' : Math.abs(speed) < 0.15 ? 'Drifting' : speed < 0 ? 'Going back' : 'Under way'} · ${Math.round(Math.abs(speed) / BOOST * 100)}%${near ? ` · nearest: ${near.def.name}` : ''} · an imaginary ship`;
    if (info.textContent !== text) info.textContent = text;
  }

  return { start, stop, update, get active() { return active; }, get state() { return { pos, speed, yaw, pitch, view }; }, bumps };
}
