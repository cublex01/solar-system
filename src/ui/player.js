// You in the walk-in lab: the person the camera follows (models/player.glb, built by tools/blender/make_player.py),
// with a walk and run made here by swinging its joints, and a look you can change (skin, hair, jacket).
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';
import { createBackpack, BAGS, BAG_STYLES } from './backpack.js';

export const SKINS = [0xf1c7a5, 0xd8a178, 0xb27a52, 0x8d5a3b, 0x6b4128, 0x472a1a];
export const JACKETS = [0x252a33, 0x1f3a5f, 0x5c1f26, 0x2f4a33, 0xb5651d, 0xd9d9d4];
export const HEADS = ['bald', 'hair', 'cap'];
export { BAGS, BAG_STYLES };
const KEY = 'lab-look';

export function createPlayer() {
  const group = new THREE.Group(); group.rotation.order = 'YXZ';
  const look = { skin: 3, head: 'hair', jacket: 0, bag: 0, bagStyle: 0 };   // bag: a colour of BAGS, or -1 for none
  const pack = createBackpack();
  try { Object.assign(look, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* the look is just not remembered */ }
  const joints = {}, mats = {};
  let outfit = null, capped = false, ready = false, phase = 0, amp = 0, heading = null, carry = 0;
  const fill = new THREE.PointLight(0xdfeaff, 2.2, 4.5, 1.6); fill.position.set(0.5, 2.1, 1.1); group.add(fill);   // so you can be seen out in the night

  const hands = [], glove = new THREE.MeshStandardMaterial({ color: 0x2b2e25, roughness: 0.8, metalness: 0.1 });
  function paint() {
    if (!ready) return;
    for (const [mesh, skin] of hands) mesh.material = outfit === 'uniform' ? glove : skin;   // the uniform comes with gloves
    if (mats.Skin) mats.Skin.color.setHex(SKINS[look.skin] ?? SKINS[3]);
    const wear = { uniform: { Jacket: 0x555a47, Tee: 0x4a4f3c, Jeans: 0x4c513f, Shoe: 0x2e2a22 }, coat: { Jacket: 0xeef2f4 } }[outfit] || {};
    for (const [name, plain] of [['Jacket', JACKETS[look.jacket] ?? JACKETS[0]], ['Tee', 0xe8e6e0], ['Jeans', 0x2f4a6e], ['Shoe', 0xe9e9e6]]) mats[name]?.color.setHex(wear[name] ?? plain);
    if (joints.Hair) joints.Hair.visible = !capped && look.head === 'hair';   // a helmet covers it
    if (joints.Cap) joints.Cap.visible = !capped && look.head === 'cap';
    pack.group.visible = look.bag >= 0; if (look.bag >= 0) pack.color(BAGS[look.bag] ?? BAGS[0]);
    pack.style(BAG_STYLES[look.bagStyle] ? look.bagStyle : 0);
  }
  loadModel('models/player.glb', (gltf) => {
    gltf.scene.traverse((o) => {
      if (o.name) joints[o.name] = o;
      if (o.isMesh && o.material) mats[o.material.name] = o.material;
    });
    for (const h of [joints.HandL, joints.HandR]) h?.traverse((o) => { if (o.isMesh && o.material.name === 'Skin') hands.push([o, o.material]); });
    group.add(gltf.scene); joints.Spine?.add(pack.group); ready = true; paint();
  }, undefined, (err) => console.warn('Your character could not be loaded.', err));

  const turn = (name, x, z = 0) => { const j = joints[name]; if (j) j.rotation.set(x, 0, z); };
  return {
    group, look,
    set(part, value) { look[part] = value; paint(); try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) { /* fine */ } },
    reset(h) { heading = h; phase = amp = carry = 0; pack.open(0); },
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
      pack.squash(tip); if (look.bag >= 0) group.position.y += 0.05 * tip;   // lying on your bag
    },
    // your own eyes: where they are on the body, and the head out of the way while you look through them
    // down: how flat you are lying; then the view sits a little over the chest, so you do not look into your own collar
    eyes(out, down = 0) { const h = joints.HeadPivot; if (!h) return null; group.updateMatrixWorld(true); return h.localToWorld(out.set(0, 0.13 - 0.23 * down, 0.09 + 0.24 * down)); },
    head(on) { if (joints.HeadPivot) joints.HeadPivot.visible = on; },
    // stretch the right arm so the hand goes to a point: two bones, so the elbow bends as far as the distance asks
    reach(target, w, side = 'R') {
      const sh = joints['Shoulder' + side], el = joints['Elbow' + side];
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
    face(h) { heading = h; },
    joint: (name) => joints[name],
    attach(name, thing) { joints[name]?.add(thing); },
    outfit(name) { if (outfit !== name) { outfit = name; paint(); } },
    helmet(on) { if (capped !== on) { capped = on; paint(); } },
    // leaning over the table for something: call after update()
    stoop(k, target) {
      const lean = (name, x) => { if (joints[name]) joints[name].rotation.x += x * k; };
      lean('Spine', 0.3); lean('HeadPivot', 0.18); lean('KneeL', 0.2); lean('KneeR', 0.2); lean('HipL', -0.1); lean('HipR', -0.1);
      if (k > 0) this.reach(target, k);
    },
    get hasBag() { return ready && look.bag >= 0; },
    bagMouth: (out, depth) => pack.mouth(out, depth),
    // putting something away (t runs forwards) or taking it out (backwards): stoop for it, then lift it over your
    // shoulder into the open bag. Call after update(); ground is where the thing lies.
    stow(t, ground) {
      const ease = (a, b) => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); };
      const low = ease(0.45, 0.95) * (1 - ease(1.0, 1.55)), high = ease(1.0, 1.7) * (1 - ease(2.1, 2.6));
      const lean = (name, x) => { if (joints[name]) joints[name].rotation.x += x * low; };
      lean('Spine', 0.62); lean('HipL', -0.5); lean('HipR', -0.5); lean('KneeL', 0.95); lean('KneeR', 0.95); lean('HeadPivot', 0.15);
      group.position.y -= 0.1 * low;
      if (low > 0) this.reach(ground, low);
      const sh = joints.ShoulderR, el = joints.ElbowR, q = new THREE.Quaternion(), e = new THREE.Euler();
      if (sh && el && high > 0) {   // elbow up, forearm back over the shoulder
        sh.quaternion.slerp(q.setFromEuler(e.set(-2.7, 0, 0.3)), high);
        el.quaternion.slerp(q.setFromEuler(e.set(-2.5, 0, 0)), high);
        if (joints.HeadPivot) joints.HeadPivot.rotation.y -= 0.4 * high;
      }
      pack.open(ease(1.15, 1.6) * (1 - ease(2.1, 2.45)));
    },
    aimBody(h) { heading = h; group.rotation.y = h; },
    // the hand goes to target, the elbow toward pole (in chest space), the thumb along thumb (world direction)
    grip(side, target, thumb, pole, w = 1) {
      const sp = joints.Spine, sh = joints['Shoulder' + side], el = joints['Elbow' + side], hd = joints['Hand' + side];
      if (!sp || !sh || !el || !hd || w <= 0) return;
      group.updateMatrixWorld(true);
      const a = el.position.length(), b = hd.position.length(), v = sp.worldToLocal(target.clone()).sub(sh.position);
      const d = Math.max(Math.abs(a - b) + 0.02, Math.min(a + b - 0.02, v.length())), n = v.normalize();
      const cos = (a * a + d * d - b * b) / (2 * a * d), out = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
      const upper = n.clone().multiplyScalar(cos).addScaledVector(out, Math.sqrt(Math.max(0, 1 - cos * cos)));
      const fore = n.clone().multiplyScalar(d).addScaledVector(upper, -a).normalize();
      const basis = (x, hint) => { const y = hint.clone().addScaledVector(x, -hint.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
      const front = new THREE.Vector3(0, 0, 1);
      const qs = basis(upper, fore).multiply(basis(el.position.clone().normalize(), front).invert());
      const back = qs.clone().invert(), chest = sp.getWorldQuaternion(new THREE.Quaternion()).invert();
      const qe = basis(fore.clone().applyQuaternion(back), thumb.clone().applyQuaternion(chest).applyQuaternion(back)).multiply(basis(hd.position.clone().normalize(), front).invert());
      sh.quaternion.slerp(qs, w); el.quaternion.slerp(qe, w);
    },
    hand(out) { const h = joints.HandR; if (!h) return null; group.updateMatrixWorld(true); return h.getWorldPosition(out); },
  };
}
