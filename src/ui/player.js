// You in the walk-in lab: the person the camera follows (models/player.glb, built by tools/blender/make_player.py),
// with a walk and run made here by swinging its joints, and a look you can change (skin, hair, jacket).
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';

export const SKINS = [0xf1c7a5, 0xd8a178, 0xb27a52, 0x8d5a3b, 0x6b4128, 0x472a1a];
export const JACKETS = [0x252a33, 0x1f3a5f, 0x5c1f26, 0x2f4a33, 0xb5651d, 0xd9d9d4];
export const HEADS = ['bald', 'hair', 'cap'];
const KEY = 'lab-look';

export function createPlayer() {
  const group = new THREE.Group(); group.rotation.order = 'YXZ';
  const look = { skin: 3, head: 'hair', jacket: 0 };
  try { Object.assign(look, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* the look is just not remembered */ }
  const joints = {}, mats = {};
  let ready = false, phase = 0, amp = 0, heading = null, carry = 0;
  const fill = new THREE.PointLight(0xdfeaff, 2.2, 4.5, 1.6); fill.position.set(0.5, 2.1, 1.1); group.add(fill);   // so you can be seen out in the night

  function paint() {
    if (!ready) return;
    if (mats.Skin) mats.Skin.color.setHex(SKINS[look.skin] ?? SKINS[3]);
    if (mats.Jacket) mats.Jacket.color.setHex(JACKETS[look.jacket] ?? JACKETS[0]);
    if (joints.Hair) joints.Hair.visible = look.head === 'hair';
    if (joints.Cap) joints.Cap.visible = look.head === 'cap';
  }
  loadModel('models/player.glb', (gltf) => {
    gltf.scene.traverse((o) => {
      if (o.name) joints[o.name] = o;
      if (o.isMesh && o.material) mats[o.material.name] = o.material;
    });
    group.add(gltf.scene); ready = true; paint();
  }, undefined, (err) => console.warn('Your character could not be loaded.', err));

  const turn = (name, x, z = 0) => { const j = joints[name]; if (j) j.rotation.set(x, 0, z); };
  return {
    group, look,
    set(part, value) { look[part] = value; paint(); try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) { /* fine */ } },
    reset(h) { heading = h; phase = amp = carry = 0; },
    get gait() { return phase; },   // where the walk is in its cycle, for the footsteps
    // x, z: where you stand; dx, dz: how far you moved this frame; face: which way the camera looks (used when you have not moved yet)
    update(dt, t, x, z, dx, dz, face, holding, shock = 0, down = 0) {
      const dist = Math.hypot(dx, dz), speed = dt > 0 ? dist / dt : 0, run = speed > 6;
      if (heading === null) heading = face;
      if (speed > 0.4) { const want = Math.atan2(dx, dz); heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 12); }
      phase += Math.min(dist, 1) * (run ? 2.0 : 3.3);
      amp += (Math.min(1, speed / 4) - amp) * Math.min(1, dt * 8);
      carry += ((holding ? 1 : 0) - carry) * Math.min(1, dt * 8);
      const s = Math.sin(phase), c = Math.cos(phase), leg = (run ? 0.85 : 0.52) * amp, breathe = Math.sin(t * 1.7) * 0.012;
      // the pose, built in layers: walking or standing, then the shock over it, then going limp over that.
      // A negative turn about x swings a limb forward; knees only bend back, elbows only forward.
      const elbow = -0.14 - (run ? 1.1 : 0.22) * amp;
      const pose = {
        HipL: [-s * leg, 0], HipR: [s * leg, 0],
        KneeL: [Math.max(0, c) * leg * (run ? 2.0 : 1.5) + 0.04, 0], KneeR: [Math.max(0, -c) * leg * (run ? 2.0 : 1.5) + 0.04, 0],
        ShoulderL: [s * leg * 0.75 + breathe, 0.06], ShoulderR: [(-s * leg * 0.75 + breathe) * (1 - carry) - 0.35 * carry, -0.06],
        ElbowL: [elbow, 0], ElbowR: [elbow * (1 - carry) - 1.1 * carry, 0],
        Spine: [(run ? 0.2 : 0.05) * amp + breathe * 0.5, 0], HeadPivot: [0, 0],
      };
      const blend = (name, x2, z2, k) => { const p = pose[name]; p[0] += (x2 - p[0]) * k; p[1] += (z2 - p[1]) * k; };
      const j = () => (Math.random() - 0.5) * 0.3;
      if (shock > 0) {   // rigid and shaking: arms thrown out, head back
        blend('ShoulderL', -0.35 + j(), 0.75 + j(), shock); blend('ShoulderR', -0.35 + j(), -0.75 + j(), shock);
        blend('ElbowL', -0.7 + j(), 0, shock); blend('ElbowR', -0.7 + j(), 0, shock);
        blend('HipL', j() * 0.5, 0.08, shock); blend('HipR', j() * 0.5, -0.08, shock);
        blend('KneeL', 0.15 + j() * 0.6, 0, shock); blend('KneeR', 0.15 + j() * 0.6, 0, shock);
        blend('Spine', -0.2 + j() * 0.5, 0, shock); blend('HeadPivot', -0.35 + j(), 0, shock);
      }
      // falling: the knees buckle first, the body tips back gathering speed, meets the floor with a small bounce and settles
      const ease = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
      const tip = down < 0.84 ? Math.pow(Math.max(0, down - 0.08) / 0.76, 2) : 1 - Math.sin((down - 0.84) / 0.16 * Math.PI) * 0.04;
      const buckle = Math.sin(Math.PI * ease(down / 0.8)), limp = ease(down / 0.7);
      if (down > 0) {
        blend('ShoulderL', -0.2 - 0.5 * buckle, 0.45, limp); blend('ShoulderR', -0.2 - 0.35 * buckle, -0.45, limp);
        blend('ElbowL', -0.35, 0, limp); blend('ElbowR', -0.35, 0, limp);
        blend('HipL', -0.55 * buckle, 0.07, limp); blend('HipR', -0.4 * buckle, -0.07, limp);
        blend('KneeL', 1.05 * buckle, 0, limp); blend('KneeR', 0.85 * buckle, 0, limp);
        blend('Spine', 0.12 * buckle, 0, limp); blend('HeadPivot', 0.3 * buckle - 0.1, 0, limp);
      }
      for (const name in pose) turn(name, pose[name][0], pose[name][1]);
      if (joints.Spine) joints.Spine.rotation.y = s * 0.07 * amp;
      if (joints.HeadPivot) joints.HeadPivot.rotation.y = -s * 0.05 * amp;
      group.position.set(x + (shock > 0 ? j() * 0.12 * shock : 0), 0.012 + Math.abs(c) * (run ? 0.06 : 0.028) * amp - 0.14 * buckle + 0.13 * tip, z);
      group.rotation.y = heading;
      group.rotation.x = -tip * Math.PI / 2;
    },
    // your own eyes: where they are on the body, and the head out of the way while you look through them
    // down: how flat you are lying; then the view sits a little over the chest, so you do not look into your own collar
    eyes(out, down = 0) { const h = joints.HeadPivot; if (!h) return null; group.updateMatrixWorld(true); return h.localToWorld(out.set(0, 0.13 - 0.23 * down, 0.09 + 0.24 * down)); },
    head(on) { if (joints.HeadPivot) joints.HeadPivot.visible = on; },
    // stretch the right arm so the hand goes to a point: two bones, so the elbow bends as far as the distance asks
    reach(target, w) {
      const sh = joints.ShoulderR, el = joints.ElbowR;
      if (!sh || !el || w <= 0) return;
      group.updateMatrixWorld(true);
      const a = el.position.length(), b = 0.37;   // shoulder to elbow, elbow to the middle of the hand
      const local = sh.parent.worldToLocal(target.clone()).sub(sh.position);
      const d = Math.max(Math.abs(a - b) + 0.02, Math.min(a + b - 0.005, local.length()));
      const bend = Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b)), off = Math.acos((a * a + d * d - b * b) / (2 * a * d));
      const rest = el.position.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(rest, local.normalize());
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), off));
      sh.quaternion.slerp(q, w);
      el.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -bend), w);
    },
    hand(out) { const h = joints.HandR; if (!h) return null; group.updateMatrixWorld(true); return h.getWorldPosition(out); },
  };
}
