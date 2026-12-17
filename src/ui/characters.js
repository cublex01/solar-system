// Other bodies to play as, in models/characters/. They are free models from Sketchfab (CC BY 4.0, so their artists are
// credited in My look). None of them is animated here: each one copies, bone for bone, what the built-in character's
// joints are doing, so walking, running, jumping and falling are the same for all of them.
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';
import { createCloth } from './cloak.js';

const site = 'https://sketchfab.com/3d-models/';
export const CHARACTERS = [
  { id: 'sophia', name: 'Sophia', flap: 0.3, hangs: [{ top: 1.2, bottom: 0.88, much: 0.75 }, { hair: true, back: -0.05, top: 1.58, bottom: 1.2, much: 0.8 }], helmet: 0.205, trim: 0xe0609a, bind: true, fingers: true, by: 'Renderpeople', link: site + 'dc448c3be0e74f96a55fb475a13433cf' },
  { id: 'business', name: 'Business man', skull: 0.1, flap: 0.55, hangs: [{ top: 1.1, bottom: 0.78, much: 0.8 }], helmet: 0.2, trim: 0x8fa0b8, fingers: true, flat: true, by: 'manoeldarochadeoliveira', link: site + 'b6f6740f883b4749abac47af0045a9dd' },
  { id: 'cool-girl', name: 'Cool girl', skull: 0.085, flap: 0.3, skirt: { top: 1.02, bottom: 0.42 }, hangs: [{ top: 1.02, bottom: 0.48, much: 1.25 }, { hair: true, back: -0.06, top: 1.6, bottom: 0.98, much: 1.1 }], helmet: 0.215, trim: 0xc9a86a, bind: true, flat: true, fingers: true, by: 'Rotmill', link: site + '779942ef230c4c05ae7e658a2937c11d' },
  { id: 'caine', name: 'Caine', flap: 0.5, helmet: 0.225, trim: 0xb89468, one: true, cloak: 'xmaterial_17524c844247a0c', by: 'FoFLaFe', link: site + '7b20bbdf9d19412583e888062715edfa' },
  { id: 'soldier', name: 'Blue soldier', flap: 0, helmet: 0.215, trim: 0x4aa8ff, by: 'fabip', link: site + 'ff6076ce837740f9af7a8bcf3f329e40' },
  { id: 'astronaut', name: 'Astronaut', flap: 0.1, trim: 0x2a4fd0, ownSuit: true, fingers: true, by: 'Muko_Art', link: site + 'c8daa753952e454eb3c6195446751e88' },
  { id: 'detective', name: 'Cyber detective', skull: 0.085, flap: 0.45, hangs: [{ top: 0.98, bottom: 0.34, much: 1.3 }], helmet: 0.225, trim: 0x3fd8e0, by: 'NiloJoe', link: site + '14b7052dad544a529b6a0f6487558fd8' },
  { id: 'nasa', name: 'NASA astronaut', flap: 0.06, pelvis: 'Center_', ownSuit: true, pack: false, fingers: true, trim: 0xd03a2a, by: 'LasquetiSpice', link: site + '8fe5c8d3365e4d87bb7bc253d53a64e1' },
  { id: 'explorer', name: 'Space explorer', flap: 0.1, ownSuit: true, pack: false, wear: [['Helmet', 'head_']], fingers: true, trim: 0xe07a20, by: 'tnnv', link: site + 'da7b5c14bc634f8283e2d21343afa7cc' },
];

// the space suit each of them changes into on the Moon: models of their own, downloaded the first time they are needed
const suit = (who, name, by, uid, more = {}) => ({ id: `suit-${who}`, for: who, name, by, link: site + uid, flap: 0, ownSuit: true, pack: false, fingers: true, ...more });
export const MOON_SUITS = [
  suit('sophia', 'Dark Astronaut', 'Charles Cloutier', '1b2d325edc814d068e920add2ecc8a32'),
  suit('business', 'astronaut', 'Antropik', '482bf87662fd4b378bcb3a2931d59ca3', { pelvis: '_rootJoint', fingers: false, toes: { L: 'toeL_', R: 'toeR_' } }),
  suit('cool-girl', 'To the Stars', 'dark_igorek', '9c55bc97e009454cb768e3c9c84dbac4', { glass: ['sg_glass_ball_mat', 'sg_reflect_mat'] }),
  suit('caine', 'Rust Space Suit', 'Homeless_Models', 'c9b05b4878d64c68945ba8858c523a68', { fingers: false }),
  suit('soldier', 'SCI-FI Super-Soldier 02', 'SihaGames', 'c3cd080ad182475bac1d2c5e12bed07b'),
  suit('detective', 'Free Mixamo retextured Model', 'JonnyMANSON', '62990b050faf48dd8590d5d15872857c'),
];

// which bone does the job of which joint, by the names each model uses (three.js drops dots and colons from them)
const side = (l, r) => ({ L: l, R: r });
const BONES = {
  astronaut: (s) => { const S = side('Left', 'Right')[s]; return { hip: `${S}UpLeg_`, knee: `${S}Leg_`, foot: `${S}Foot_`, arm: `${S}Arm_`, fore: `${S}ForeArm_`, hand: `${S}Hand_` }; },
  soldier: (s) => { const S = side('Left', 'Right')[s]; return { hip: `${S}UpLeg_`, knee: `${S}Leg_`, foot: `${S}Foot_`, arm: `${S}Arm_`, fore: `${S}ForeArm_`, hand: `${S}Hand_` }; },
  business: (s) => ({ hip: `Upper_Leg_${s}_`, knee: `Lower_Leg_${s}_`, foot: `Foot_${s}_`, arm: `Upper_Arm_${s}_`, fore: `Lower_Arm_${s}_`, hand: `Hand_${s}_` }),
  caine: (s) => { const S = side('Left', 'Right')[s]; return { hip: `${S}UpLeg_`, knee: `${S}Leg_`, foot: `${S}Foot_`, arm: `${S}Arm_`, fore: `${S}ForeArm_`, hand: `${S}Hand_` }; },
  'cool-girl': (s) => { const k = s.toLowerCase(); return { hip: `thigh_${k}_`, knee: `calf_${k}_`, foot: `foot_${k}_`, arm: `upperarm_${k}_`, fore: `lowerarm_${k}_`, hand: `hand_${k}_` }; },
  sophia: (s) => { const k = s.toLowerCase(); return { hip: `upperleg_${k}_`, knee: `lowerleg_${k}_`, foot: `foot_${k}_`, arm: `upperarm_${k}_`, fore: `lowerarm_${k}_`, hand: `hand_${k}_` }; },
};
BONES.detective = BONES.soldier;
BONES.explorer = BONES['cool-girl'];
BONES.nasa = (s) => ({ hip: `${s}_Thigh_`, knee: `${s}_Knee_`, foot: `${s}_Ankle_`, arm: `${s}_Arm_`, fore: `${s}_Elbow_`, hand: `${s}_Wrist_` });
for (const id of ['suit-sophia', 'suit-caine', 'suit-soldier', 'suit-detective']) BONES[id] = BONES.soldier;
BONES['suit-business'] = (s) => ({ hip: `thigh${s}_`, knee: `shin${s}_`, foot: `foot${s}_`, arm: `upper_arm${s}_`, fore: `forearm${s}_`, hand: `hand${s}_` });
BONES['suit-cool-girl'] = (s) => { const k = s.toLowerCase(); return { hip: `thigh_stretch${k}_`, knee: `leg_stretch${k}_`, foot: `foot${k}_`, arm: `arm_stretch${k}_`, fore: `forearm_stretch${k}_`, hand: `hand${k}_` }; };
const MIDDLE = {
  'suit-sophia': ['Spine1_', 'Head_'], 'suit-caine': ['Spine1_', 'Head_'], 'suit-soldier': ['Spine1_', 'Head_'], 'suit-detective': ['Spine1_', 'Head_'],
  'suit-business': ['spine003_', 'spine006_'], 'suit-cool-girl': ['spine_02x_', 'headx_'],
  detective: ['Spine1_', 'Head_'], nasa: ['Spine_2_', 'head_'], explorer: ['spine_02_', 'head_'],
  astronaut: ['Spine1_', 'Head_'], soldier: ['Spine01_', 'Head_'], business: ['Spine_1_', 'Head_'], caine: ['Spine01_', 'Head_'],
  'cool-girl': ['spine_02_', 'head_'], sophia: ['spine_02_', 'head_'],
};
const HEAD_HEIGHT = 1.5;   // how high a head bone sits above the floor, to match the built-in character

function find(root, part) {
  const want = part.toLowerCase(); let hit = null;
  root.traverse((o) => {
    if (hit || !o.name || /(^|_)ik_/i.test(o.name)) return;   // helper bones have nearly the same names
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

// inside a space suit only what is in the helmet shows: the face and hair, cut off at the glass and the neck ring
function tintable(material, inside) {
  const m = material.clone(), u = { uHue: { value: 0 }, uLight: { value: 1 } };
  if (m.transparent) { m.transparent = false; m.depthWrite = true; m.alphaTest = 0.12; }   // skin and hair marked see-through draw in the wrong order
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, inside);
    sh.vertexShader = 'varying vec3 vSuitAt;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vSuitAt = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = 'uniform float uHue, uLight, uSuit, uBallR;\nuniform vec3 uBall, uBallUp;\nvarying vec3 vSuitAt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if (uSuit > 0.5) { vec3 d = vSuitAt - uBall; if (length(d) > uBallR || dot(d, uBallUp) < -uBallR * 0.64) discard; }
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
      if (def.wear) {   // loose pieces that the file leaves beside the body, like a helmet: put them on their bone
        model.updateMatrixWorld(true);
        for (const [what, on] of def.wear) { const o = model.getObjectByName(what), b = find(model, on); if (o && b) b.attach(o); }
      }
      const parts = new Map(), made = new Map(), followers = [];
      const inside = { uSuit: { value: 0 }, uBall: { value: new THREE.Vector3() }, uBallUp: { value: new THREE.Vector3(0, 1, 0) }, uBallR: { value: 0.205 } };
      let cape = null;
      model.traverse((o) => {
        if (!o.isMesh) return;
        if (def.cloak && o.material.name === def.cloak) cape = o;
        let worn = o.isSkinnedMesh; for (let p = o.parent; p && !worn; p = p.parent) worn = p.isBone;
        if (!worn) { o.visible = false; return; }   // some files carry an extra copy of the character, standing frozen beside it
        o.frustumCulled = false;
        const name = def.one ? 'body' : o.material.name || 'body';   // one: dozens of materials, coloured together
        const skin = def.one ? o.material.uuid : name;
        if (def.flat) { o.material.normalMap = null; o.material.aoMap = null; }   // these files' shading layers turn cuffs black or hands white
        if (!made.has(skin)) { const p = tintable(o.material, inside); made.set(skin, p); if (!parts.has(name)) parts.set(name, p); else followers.push([name, p]); }
        o.material = made.get(skin).material;
        if (def.glass?.includes(name)) Object.assign(o.material, { transparent: true, opacity: 0.16, depthWrite: false, alphaTest: 0 });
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
      if (def.toes) for (const s of ['L', 'R']) bones[s].foot.attach(get(def.toes[s]));   // toes left on a control bone stay behind when the leg moves
      // a file can hold a second copy of the character on bones of its own: only keep what hangs on the bones we move
      const pelvis = def.pelvis ? get(def.pelvis) : bones.L.hip.parent;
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
      // fingers as they hang when you are not using them: side by side, curled a little toward the leg
      function relax(hand, x) {
        const digit = /index|middle|ring|pinky/i, roots = [], thumbs = [];
        hand.traverse((o) => {
          if (o === hand || /metacarpal/i.test(o.name)) return;
          const top = o.parent === hand || /metacarpal/i.test(o.parent.name);
          if (top && digit.test(o.name)) roots.push(o); else if (top && /thumb/i.test(o.name)) thumbs.push(o);
        });
        if (!roots.length) return;
        holder.updateMatrixWorld(true);
        const along = (b) => at(b.children[0]).sub(at(b)).normalize();
        const mean = roots.reduce((v, b) => v.add(along(b)), new THREE.Vector3()).normalize();
        const palm = new THREE.Vector3(-x, 0, 0), R = new THREE.Quaternion();
        const spin = (b, q) => {
          want.copy(q).multiply(facing(b));
          b.quaternion.copy(facing(b.parent, above).invert().multiply(want));
          holder.updateMatrixWorld(true);
        };
        const chain = (b, bends) => {
          for (const a of bends) {
            if (!b || !b.children.length) return;
            const d = along(b), axis = d.clone().cross(palm);
            if (axis.lengthSq() > 1e-6) spin(b, R.setFromAxisAngle(axis.normalize(), a));
            b = b.children[0];
          }
        };
        for (const b of roots) {
          if (!b.children.length) continue;
          const d = along(b);
          spin(b, new THREE.Quaternion().slerp(R.setFromUnitVectors(d, mean), 0.8));
          chain(b, [0.22, 0.38, 0.28]);
        }
        for (const b of thumbs) {
          if (!b.children.length) continue;
          spin(b, new THREE.Quaternion().slerp(R.setFromUnitVectors(along(b), mean), 0.35));
          chain(b, [0.05, 0.18, 0.15]);
        }
      }
      for (const [s, x] of [['L', 1], ['R', -1]]) {
        const b = bones[s];
        aim(b.arm, b.fore, new THREE.Vector3((def.spread || 0.14) * x, -1, 0)); aim(b.fore, b.hand, new THREE.Vector3((def.spread || 0.1) * x, -1, 0.06));
        aim(b.hip, b.knee, new THREE.Vector3(0.015 * x, -1, 0)); aim(b.knee, b.foot, new THREE.Vector3(0, -1, -0.02));
      }
      holder.updateMatrixWorld(true);
      if (def.fingers) for (const [s, x] of [['L', 1], ['R', -1]]) relax(bones[s].hand, x);
      holder.updateMatrixWorld(true);
      // for the Moon: a glass helmet round their own head and an air pack on their own back
      const kit = [];
      {
        const hp = at(head), std = (color, roughness, metalness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
        const shell = std(0xeef0f3, 0.35, 0.2), grey = std(0x9aa3ad, 0.28, 0.95), trim = std(def.trim || 0x2a6fd0, 0.4, 0.4);
        const piece = (bone, parts, x, y, z) => {
          const g = new THREE.Group(); g.position.set(x, y, z);
          for (const [geo, mat, px, py, pz, rx = 0, rz = 0] of parts) { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); if (mat.transparent) m.renderOrder = 2; g.add(m); }
          holder.add(g); holder.updateMatrixWorld(true); bone.attach(g); g.visible = false; kit.push(g);
        };
        const r = def.helmet;
        if (r) piece(head, [
          [new THREE.SphereGeometry(r, 48, 32), std(0xcfeaff, 0.02, 1, { transparent: true, opacity: 0.15, depthWrite: false, envMapIntensity: 6 }), 0, 0, 0],
          [new THREE.TorusGeometry(r * 0.76, 0.028, 10, 48), grey, 0, -r * 0.7, 0, Math.PI / 2],
          [new THREE.TorusGeometry(r * 0.8, 0.012, 8, 48), trim, 0, -r * 0.6, 0, Math.PI / 2],
          [new THREE.CylinderGeometry(0.04, 0.045, 0.04, 20), shell, r, -r * 0.1, 0, 0, Math.PI / 2],
          [new THREE.CylinderGeometry(0.04, 0.045, 0.04, 20), shell, -r, -r * 0.1, 0, 0, Math.PI / 2],
        ], hp.x, hp.y + r * 0.58, hp.z + 0.025);
        if (def.pack !== false) piece(spine, [
          [new THREE.BoxGeometry(0.3, 0.42, 0.15), shell, 0, 0, 0],
          [new THREE.BoxGeometry(0.31, 0.05, 0.16), trim, 0, 0.12, 0],
          [new THREE.CylinderGeometry(0.04, 0.04, 0.34, 20), grey, 0.08, -0.02, -0.11],
          [new THREE.CylinderGeometry(0.04, 0.04, 0.34, 20), grey, -0.08, -0.02, -0.11],
        ], hp.x, hp.y - 0.34, hp.z - (def.id === 'astronaut' ? 0.22 : 0.25));
      }
      const links = [[spine, 'Spine'], [head, 'HeadPivot'],
        [bones.L.arm, 'ShoulderL'], [bones.L.fore, 'ElbowL'], [bones.R.arm, 'ShoulderR'], [bones.R.fore, 'ElbowR'],
        [bones.L.hip, 'HipL'], [bones.L.knee, 'KneeL'], [bones.R.hip, 'HipR'], [bones.R.knee, 'KneeR'],
      ].map(([bone, joint]) => ({ bone, joint, rest: facing(bone) }));
      // a skirt skinned to the thighs tears in two when the legs part: hang it from the hips instead, leaving the legs inside it alone
      if (def.skirt) model.traverse((o) => {
        if (!o.isSkinnedMesh || !o.visible) return;
        const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, hipAt = o.skeleton.bones.indexOf(pelvis);
        if (hipAt < 0) return;
        const leg = o.skeleton.bones.map((b) => { for (let p = b; p; p = p.parent) if (p === bones.L.hip || p === bones.R.hip) return true; return false; });
        const axes = ['L', 'R'].map((s) => at(bones[s].knee)), toHolder = holder.matrixWorld.clone().invert().multiply(o.matrixWorld), v = new THREE.Vector3();
        const ni = new Uint16Array(si.count * 4), nw = new Float32Array(si.count * 4);
        for (let i = 0; i < si.count; i++) {
          const ix = [0, 1, 2, 3].map((c) => si.getComponent(i, c)), w = [0, 1, 2, 3].map((c) => sw.getComponent(i, c));
          o.getVertexPosition(i, v); v.applyMatrix4(toHolder);
          if (v.y < def.skirt.top && v.y > def.skirt.bottom) {
            const off = Math.min(...axes.map((a) => Math.hypot(v.x - a.x, v.z - a.z))), k = 0.88 * THREE.MathUtils.smoothstep(off, 0.075, 0.125);
            let moved = 0;
            for (let c = 0; c < 4; c++) if (leg[ix[c]]) { moved += w[c] * k; w[c] *= 1 - k; }
            if (moved > 0) {
              let slot = ix.indexOf(hipAt);
              if (slot < 0) {   // make room in the lightest place
                slot = w.indexOf(Math.min(...w));
                const spare = w[slot]; w[slot] = 0; w[w.indexOf(Math.max(...w))] += spare; ix[slot] = hipAt;
              }
              w[slot] += moved;
            }
          }
          ni.set(ix, i * 4); nw.set(w, i * 4);
        }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4));
      });
      // how freely the cloth on each part of the body moves: not at all on the head, hands and feet
      const worn = [], gives = new Map([[pelvis, 0.6], [spine, 0.7], [head, 0]]);
      for (const s of ['L', 'R']) { const b = bones[s]; gives.set(b.hip, 0.55).set(b.knee, 0.8).set(b.foot, 0).set(b.arm, 0.75).set(b.fore, 0.6).set(b.hand, 0); }
      model.traverse((o) => { if (o.isSkinnedMesh && o.visible) worn.push(o); });
      const cloth = createCloth(worn, holder, (bone) => { for (let p = bone; p; p = p.parent) if (gives.has(p)) return gives.get(p); return 0; },
        (bone) => { for (let p = bone; p; p = p.parent) { if (p === head) return 'head'; if (p === bones.L.arm || p === bones.R.arm) return 'arm'; } return 'body'; }, cape, def.flap, def.hangs);
      const turn = new THREE.Quaternion();
      const headSize = head.scale.clone();
      // where the middle of their head is, to set it in the middle of the suit's helmet
      holder.updateMatrixWorld(true);
      const skull = at(head); skull.y += def.skull ?? 0.12; skull.z += 0.025;
      head.worldToLocal(holder.localToWorld(skull));
      const helmetAt = new THREE.Vector3(), headAt = new THREE.Vector3();
      let dressed = false, size = 1;
      function intoSuit() {
        const h = joints.HeadPivot; if (!h) return;
        h.updateWorldMatrix(true, false);
        h.localToWorld(inside.uBall.value.set(0, 0.14, 0.012));
        inside.uBallUp.value.setFromMatrixColumn(h.matrixWorld, 1).normalize();
        head.updateWorldMatrix(true, false);
        group.worldToLocal(helmetAt.copy(inside.uBall.value));
        group.worldToLocal(head.localToWorld(headAt.copy(skull)));
        holder.position.add(helmetAt.sub(headAt));
      }
      group.add(holder);
      done({
        id: def.id, holder, parts,
        show(on) { holder.visible = on; },
        get dressed() { return dressed; },
        suit(on) {
          dressed = on && !def.ownSuit; inside.uSuit.value = dressed ? 1 : 0;
          for (const g of kit) g.visible = on && !dressed;
          if (!dressed) holder.position.set(0, 0, 0);
          holder.scale.setScalar(dressed ? def.fit || 1 : size);
          cloth.airless(on);
        },
        blow(pull) { cloth.blow(pull); },
        // where their hips really are and how long their legs are, for sitting them on things
        legs(out) {
          const p = (o, v) => o.getWorldPosition(v), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
          p(bones.L.hip, a); p(bones.L.knee, b); p(bones.L.foot, c);
          out.thigh = a.distanceTo(b); out.shin = b.distanceTo(c);
          out.hips.copy(a).add(p(bones.R.hip, b)).multiplyScalar(0.5);
          return out;
        },
        head(on) { head.scale.copy(headSize).multiplyScalar(on ? 1 : 0.001); },
        style(look) {
          size = look.size || 1; holder.scale.setScalar(dressed ? def.fit || 1 : size);
          for (const [name, p] of [...parts, ...followers]) { const c = (look.parts || {})[name] || {}; p.u.uHue.value = c.hue || 0; p.u.uLight.value = c.light || 1; }
        },
        sync() {
          if (!holder.visible) return;
          for (const l of links) {
            const j = joints[l.joint]; if (!j) continue;
            turn.identity(); for (let p = j; p && p !== group; p = p.parent) turn.premultiply(p.quaternion);
            want.copy(turn).multiply(l.rest);
            l.bone.quaternion.copy(facing(l.bone.parent, above).invert().multiply(want));
          }
          if (dressed) intoSuit();
          cloth.update();
        },
      });
    } catch (err) { failed(err); }
  }, undefined, failed);
}
