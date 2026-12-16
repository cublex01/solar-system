// Other bodies to play as, in models/characters/. They are free models from Sketchfab (CC BY 4.0, so their artists are
// credited in My look). None of them is animated here: each one copies, bone for bone, what the built-in character's
// joints are doing, so walking, running, jumping and falling are the same for all of them.
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';

const site = 'https://sketchfab.com/3d-models/';
export const CHARACTERS = [
  { id: 'sophia', name: 'Sophia', bind: true, by: 'Renderpeople', link: site + 'dc448c3be0e74f96a55fb475a13433cf' },
  { id: 'business', name: 'Business man', by: 'manoeldarochadeoliveira', link: site + 'b6f6740f883b4749abac47af0045a9dd' },
  { id: 'cool-girl', name: 'Cool girl', bind: true, flat: true, by: 'Rotmill', link: site + '779942ef230c4c05ae7e658a2937c11d' },
  { id: 'traveler', name: 'Traveler', size: 0.8, spread: 0.55, by: 'maxpanysh', link: site + 'f86f5f2a779d496c95c9aca8ba13246f' },
  { id: 'soldier', name: 'Blue soldier', by: 'fabip', link: site + 'ff6076ce837740f9af7a8bcf3f329e40' },
  { id: 'astronaut', name: 'Astronaut', by: 'Muko_Art', link: site + 'c8daa753952e454eb3c6195446751e88' },
];

// which bone does the job of which joint, by the names each model uses (three.js drops dots and colons from them)
const side = (l, r) => ({ L: l, R: r });
const BONES = {
  astronaut: (s) => { const S = side('Left', 'Right')[s]; return { hip: `${S}UpLeg_`, knee: `${S}Leg_`, foot: `${S}Foot_`, arm: `${S}Arm_`, fore: `${S}ForeArm_`, hand: `${S}Hand_` }; },
  soldier: (s) => { const S = side('Left', 'Right')[s]; return { hip: `${S}UpLeg_`, knee: `${S}Leg_`, foot: `${S}Foot_`, arm: `${S}Arm_`, fore: `${S}ForeArm_`, hand: `${S}Hand_` }; },
  business: (s) => ({ hip: `Upper_Leg_${s}_`, knee: `Lower_Leg_${s}_`, foot: `Foot_${s}_`, arm: `Upper_Arm_${s}_`, fore: `Lower_Arm_${s}_`, hand: `Hand_${s}_` }),
  traveler: (s) => ({ hip: `thigh${s}_`, knee: `shin${s}_`, foot: `foot${s}_`, arm: `upper_arm${s}_`, fore: `forearm${s}_`, hand: `hand${s}_` }),
  'cool-girl': (s) => { const k = s.toLowerCase(); return { hip: `thigh_${k}_`, knee: `calf_${k}_`, foot: `foot_${k}_`, arm: `upperarm_${k}_`, fore: `lowerarm_${k}_`, hand: `hand_${k}_` }; },
  sophia: (s) => { const k = s.toLowerCase(); return { hip: `upperleg_${k}_`, knee: `lowerleg_${k}_`, foot: `foot_${k}_`, arm: `upperarm_${k}_`, fore: `lowerarm_${k}_`, hand: `hand_${k}_` }; },
};
const MIDDLE = {
  astronaut: ['Spine1_', 'Head_'], soldier: ['Spine01_', 'Head_'], business: ['Spine_1_', 'Head_'], traveler: ['spine002_', 'HEAD_'],
  'cool-girl': ['spine_02_', 'head_'], sophia: ['spine_02_', 'head_'],
};
const HEAD_HEIGHT = 1.5;   // how high a head bone sits above the floor, to match the built-in character

function find(root, part) {
  const want = part.toLowerCase(); let hit = null;
  root.traverse((o) => {
    if (hit || !o.name) return;
    const n = o.name.toLowerCase().replace(/ /g, '_'), i = n.indexOf(want);
    if (i >= 0 && (i === 0 || /[:_]|mixamorig|idling_/.test(n.slice(0, i).slice(-9))) && /^\d*$/.test(n.slice(i + want.length))) hit = o;
  });
  return hit;
}

// some files were saved in the middle of an animation, jaw open and fingers bent: put every bone back as it was modelled
function asModelled(model) {
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const { bones, boneInverses } = o.skeleton, index = new Map(bones.map((b, i) => [b, i]));
    bones.forEach((b, i) => {
      const up = index.get(b.parent);
      if (up === undefined) return;
      b.matrix.copy(boneInverses[up]).multiply(boneInverses[i].clone().invert());
      b.matrix.decompose(b.position, b.quaternion, b.scale);
    });
  });
}

function tintable(material) {
  const m = material.clone(), u = { uHue: { value: 0 }, uLight: { value: 1 } };
  if (m.transparent) { m.transparent = false; m.depthWrite = true; m.alphaTest = 0.12; }   // skin and hair marked see-through draw in the wrong order
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = 'uniform float uHue, uLight;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float a = uHue * 6.2831853; vec3 k = vec3(0.57735);
        vec3 c = diffuseColor.rgb, turned = c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
        diffuseColor.rgb = max(turned, 0.0) * uLight; }`);
  };
  m.customProgramCacheKey = () => 'character-tint';
  return { material: m, u };
}

export function loadCharacter(def, group, joints, done, failed) {
  loadModel(`models/characters/${def.id}.glb`, (gltf) => {
    try {
      const model = gltf.scene, holder = new THREE.Group(), fit = new THREE.Group();
      fit.add(model); holder.add(fit);
      if (def.bind) asModelled(model);
      const parts = new Map();
      model.traverse((o) => {
        if (!o.isMesh) return;
        let worn = o.isSkinnedMesh; for (let p = o.parent; p && !worn; p = p.parent) worn = p.isBone;
        if (!worn) { o.visible = false; return; }   // some files carry an extra copy of the character, standing frozen beside it
        o.frustumCulled = false;
        const name = o.material.name || 'body';
        if (def.flat) { o.material.normalMap = null; o.material.aoMap = null; }   // hers shade the cuffs black
        if (!parts.has(name)) parts.set(name, tintable(o.material));
        o.material = parts.get(name).material;
      });
      holder.updateMatrixWorld(true);
      const get = (part) => { const b = find(model, part); if (!b) throw new Error(`${def.id}: no bone called ${part}`); return b; };
      const L = BONES[def.id]('L'), R = BONES[def.id]('R');
      const bones = { L: {}, R: {} };
      for (const [s, names] of [['L', L], ['R', R]]) for (const k in names) bones[s][k] = get(names[k]);
      const spine = get(MIDDLE[def.id][0]), head = get(MIDDLE[def.id][1]);
      for (const s of ['L', 'R']) {   // some rigs hang the foot off a control bone: put it on the end of the leg
        for (const [end, on] of [['foot', 'knee'], ['hand', 'fore']]) {
          let p = bones[s][end]; while (p && p !== bones[s][on]) p = p.parent;
          if (!p) bones[s][on].attach(bones[s][end]);
        }
      }
      // a file can hold a second copy of the character on bones of its own: only keep what hangs on the bones we move
      const pelvis = bones.L.hip.parent;
      model.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const idx = o.geometry.attributes.skinIndex, w = o.geometry.attributes.skinWeight; if (!idx || !w) return;
        let ours = 0, seen = 0;
        for (let i = 0; i < idx.count; i += 7) {
          let best = 0, bw = -1;
          for (let c = 0; c < 4; c++) { const v = w.getComponent(i, c); if (v > bw) { bw = v; best = idx.getComponent(i, c); } }
          let p = o.skeleton.bones[best]; while (p && p !== pelvis) p = p.parent;
          seen++; if (p) ours++;
        }
        if (seen && ours < seen * 0.3) o.visible = false;
      });
      const at = (o) => holder.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
      // turn the model so its left is on our left, then stand it on the floor at the right height
      const across = at(bones.L.hip).sub(at(bones.R.hip));
      fit.rotation.y = Math.atan2(across.z, across.x);
      holder.updateMatrixWorld(true);
      const floor = Math.min(at(bones.L.foot).y, at(bones.R.foot).y);
      const k = (def.size || 1) * (HEAD_HEIGHT - 0.08) / Math.max(1e-6, at(head).y - floor);
      fit.scale.setScalar(k); holder.updateMatrixWorld(true);
      const mid = at(bones.L.foot).add(at(bones.R.foot)).multiplyScalar(0.5);
      fit.position.set(-mid.x, 0.08 - mid.y, -at(spine).z);
      holder.updateMatrixWorld(true);

      // orientation of anything, in the holder's space, from local turns alone
      const facing = (o, out = new THREE.Quaternion()) => { out.identity(); for (let p = o; p && p !== holder; p = p.parent) out.premultiply(p.quaternion); return out; };
      const above = new THREE.Quaternion(), want = new THREE.Quaternion();
      const aim = (bone, child, to) => {   // swing a bone so that it points the way the built-in character's does at rest
        holder.updateMatrixWorld(true);
        const dir = at(child).sub(at(bone)).normalize();
        want.setFromUnitVectors(dir, to.normalize()).multiply(facing(bone));
        bone.quaternion.copy(facing(bone.parent, above).invert().multiply(want));
      };
      for (const [s, x] of [['L', 1], ['R', -1]]) {
        const b = bones[s];
        aim(b.arm, b.fore, new THREE.Vector3((def.spread || 0.14) * x, -1, 0)); aim(b.fore, b.hand, new THREE.Vector3((def.spread || 0.1) * x, -1, 0.06));
        aim(b.hip, b.knee, new THREE.Vector3(0.015 * x, -1, 0)); aim(b.knee, b.foot, new THREE.Vector3(0, -1, -0.02));
      }
      holder.updateMatrixWorld(true);
      const links = [[spine, 'Spine'], [head, 'HeadPivot'],
        [bones.L.arm, 'ShoulderL'], [bones.L.fore, 'ElbowL'], [bones.R.arm, 'ShoulderR'], [bones.R.fore, 'ElbowR'],
        [bones.L.hip, 'HipL'], [bones.L.knee, 'KneeL'], [bones.R.hip, 'HipR'], [bones.R.knee, 'KneeR'],
      ].map(([bone, joint]) => ({ bone, joint, rest: facing(bone) }));
      const turn = new THREE.Quaternion();
      const headSize = head.scale.clone();
      group.add(holder);
      done({
        id: def.id, holder, parts,
        show(on) { holder.visible = on; },
        head(on) { head.scale.copy(headSize).multiplyScalar(on ? 1 : 0.001); },
        style(look) {
          holder.scale.setScalar(look.size || 1);
          for (const [name, p] of parts) { const c = (look.parts || {})[name] || {}; p.u.uHue.value = c.hue || 0; p.u.uLight.value = c.light || 1; }
        },
        sync() {
          if (!holder.visible) return;
          for (const l of links) {
            const j = joints[l.joint]; if (!j) continue;
            turn.identity(); for (let p = j; p && p !== group; p = p.parent) turn.premultiply(p.quaternion);
            want.copy(turn).multiply(l.rest);
            l.bone.quaternion.copy(facing(l.bone.parent, above).invert().multiply(want));
          }
        },
      });
    } catch (err) { failed(err); }
  }, undefined, failed);
}
