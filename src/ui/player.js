// You in the walk-in lab: the person the camera follows (models/player.glb, built by tools/blender/make_player.py),
// with a walk and run made here by swinging its joints, and a look you can change (skin, hair, jacket).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadModel } from '../world/glb.js';
import { createBackpack, BAGS, BAG_STYLES } from './backpack.js';
import { CHARACTERS, MOON_SUITS, loadCharacter } from './characters.js';

export const SKINS = [0xf1c7a5, 0xd8a178, 0xb27a52, 0x8d5a3b, 0x6b4128, 0x472a1a];
export const JACKETS = [0x252a33, 0x1f3a5f, 0x5c1f26, 0x2f4a33, 0xb5651d, 0xd9d9d4];
export const HEADS = ['bald', 'hair', 'cap'];
export { BAGS, BAG_STYLES };
const KEY = 'lab-look';
// what each character wears on the Moon. cloth, shell and two accent colours; bulk is how thick it is, smooth takes the
// padding rolls out of it, pack is what is on the back, and the rest are extras
const CLASSIC = { cloth: 0xe9ebee, shell: 0xeef0f3, a: 0xe8802a, b: 0x2a6fd0, glove: 0xc9ced6, boot: 0x848b94, bulk: 1, pack: 'tanks' };
const SUITS = {
  sophia: { cloth: 0xf1d9df, shell: 0xfbf3f5, a: 0xd9a441, b: 0xd1477f, glove: 0xd1477f, boot: 0xb8627f, bulk: 0.94, smooth: true, pack: 'slim' },
  business: { cloth: 0x24344f, shell: 0x2e4266, a: 0xd4a73c, b: 0xd4a73c, glove: 0x1a2435, boot: 0x151d2b, bulk: 0.97, smooth: true, pack: 'case', stripe: true },
  'cool-girl': { cloth: 0xb9a77c, shell: 0x6f7650, a: 0xc0392b, b: 0x3f4a2c, glove: 0x4b4e35, boot: 0x3c3f2b, bulk: 0.98, pack: 'slim', antenna: true },
  caine: { cloth: 0x26272b, shell: 0x3a3a3e, a: 0xb8864b, b: 0x8a6238, glove: 0x171719, boot: 0x141416, bulk: 1.04, pack: 'tanks', plates: true },
  soldier: { cloth: 0x2d5f9e, shell: 0x6fb2f2, a: 0x1c2735, b: 0x9fd4ff, glove: 0x1c2735, boot: 0x1c2735, bulk: 1.06, smooth: true, pack: 'case', plates: true, antenna: true },
  detective: { cloth: 0x14171d, shell: 0xe8edf0, a: 0x2fe6e6, b: 0x2fe6e6, glove: 0x0d0f13, boot: 0xd9dee2, bulk: 0.93, smooth: true, pack: 'slim', glow: true },
};

export function createPlayer() {
  const group = new THREE.Group(); group.rotation.order = 'YXZ';
  const look = { skin: 3, head: 'hair', jacket: 0, bag: 0, bagStyle: 0 };   // bag: a colour of BAGS, or -1 for none
  const pack = createBackpack();
  try { Object.assign(look, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* the look is just not remembered */ }
  if (look.char && !CHARACTERS.some((c) => c.id === look.char)) look.char = '';   // a character that has since been taken out
  const joints = {}, mats = {}, ownMeshes = [], bodies = {}, asked = {};
  let body = null, headOn = true, changed = () => {};
  function fetchBody(id) {   // a character is only downloaded once somebody picks it
    const def = CHARACTERS.find((c) => c.id === id) || MOON_SUITS.find((c) => c.id === id);
    if (!def || asked[id] || !ready) return;
    asked[id] = 'loading';
    loadCharacter(def, group, joints, (b) => { bodies[id] = b; asked[id] = 'ready'; b.show(false); paint(); changed(); },
      (err) => { asked[id] = 'failed'; console.warn('That character could not be loaded.', err); changed(); });
  }
  const redraw = group.updateMatrixWorld;   // after every pose is set and before anything is drawn, the chosen body copies it
  group.updateMatrixWorld = function (force) { if (body) body.sync(); redraw.call(this, force); };
  let act = null;   // an emote: { name, t, k (how far into it you are), off }
  const EMOTES = {
    // each gives [x, z] turns for some joints at time t, and may lift or drop the body and turn it
    wave: { last: 3.6, pose: (t) => ({ ShoulderR: [-0.15, -2.55], ElbowR: [0, -0.55 + 0.5 * Math.sin(t * 8)], HeadPivot: [0, -0.1], ShoulderL: [0, 0.1] }) },
    salute: { last: 3, pose: () => ({ ShoulderR: [-0.35, -1.72], ElbowR: [0, -2.4], Spine: [-0.06, 0], HeadPivot: [-0.06, 0], ShoulderL: [0, 0.05], ElbowL: [-0.05, 0] }) },
    dance: { last: Infinity, pose: (t) => { const b = Math.sin(t * 6.2), h = Math.sin(t * 3.1), u = Math.max(0, h), v = Math.max(0, -h); return {
      ShoulderL: [-0.5 - 0.4 * v, 0.5 + 2.0 * u], ShoulderR: [-0.5 - 0.4 * u, -0.5 - 2.0 * v],
      ElbowL: [-1.1 + 0.8 * u + 0.25 * b, 0], ElbowR: [-1.1 + 0.8 * v + 0.25 * b, 0],
      Spine: [0.08 + 0.07 * b, 0.16 * h], HeadPivot: [0.1 * b, -0.12 * h],
      HipL: [-0.3 - 0.18 * b - 0.25 * u, 0.1], HipR: [-0.3 - 0.18 * b - 0.25 * v, -0.1],
      KneeL: [0.6 + 0.35 * b + 0.45 * u, 0], KneeR: [0.6 + 0.35 * b + 0.45 * v, 0],
    }; }, lift: (t) => -0.07 - 0.04 * Math.sin(t * 6.2), turn: (t) => 0.45 * Math.sin(t * 1.55) },
    sit: { last: Infinity, pose: (t) => ({
      HipL: [-2.0, 0.13], HipR: [-2.0, -0.13], KneeL: [2.05, 0], KneeR: [2.05, 0], Spine: [0.16 + 0.015 * Math.sin(t * 1.7), 0], HeadPivot: [-0.08, 0],
      ShoulderL: [-0.85, 0.16], ShoulderR: [-0.85, -0.16], ElbowL: [-0.55, 0], ElbowR: [-0.55, 0],
    }), lift: () => -0.6 },
  };
  const suits = {};
  let outfit = null, capped = false, suited = false, ready = false, phase = 0, amp = 0, heading = null, carry = 0;
  const fill = new THREE.PointLight(0xdfeaff, 2.2, 4.5, 1.6); fill.position.set(0.5, 2.1, 1.1); group.add(fill);   // so you can be seen out in the night

  const hands = [], glove = new THREE.MeshStandardMaterial({ color: 0x2b2e25, roughness: 0.8, metalness: 0.1 });
  // how roomy each outfit is cut: the cloth is let out round its own middle (the body and hands stay as they are)
  const cloth = [], CUT = { uniform: 1.08, coat: 1.035 };
  let blown = false;
  function tailor(k, force = false) {
    for (const c of cloth) {
      if (c.k === k && !force) continue;
      c.k = k; const to = c.mesh.geometry.attributes.position;
      for (let i = 0; i < to.count; i++) to.setXYZ(i, c.x + (c.from[i * 3] - c.x) * k, c.from[i * 3 + 1], c.z + (c.from[i * 3 + 2] - c.z) * k);
      to.needsUpdate = true; c.mesh.geometry.computeBoundingSphere();
    }
  }
  function paint() {
    if (!ready) return;
    if (look.char && !asked[look.char]) fetchBody(look.char);
    body = bodies[look.char] || null;
    const space = suited && body && MOON_SUITS.find((s) => s.for === look.char);
    if (space) {   // their own space suit, once it has arrived; until then the one made here
      if (!asked[space.id]) fetchBody(space.id);
      body = bodies[space.id] || body;
    }
    body?.suit(suited);   // on the Moon they wear the same pressure suit as you, with their own face in the helmet
    const dressed = !!body?.dressed;
    const wearing = suited && (!body || dressed) ? (dressed && SUITS[body.id] ? body.id : 'classic') : null, style = SUITS[wearing] || CLASSIC;
    if (wearing) suits[wearing] ||= makeSuit(style);
    for (const id in suits) for (const g of suits[id]) g.visible = id === wearing;
    suitGlove.color.setHex(style.glove);
    for (const id in bodies) bodies[id].show(bodies[id] === body);
    if (body) { body.style((look.styles || {})[look.char] || {}); body.head(headOn); }
    for (const m of ownMeshes) {
      let onHead = false; for (let p = m.parent; p && !onHead; p = p.parent) onHead = p === joints.HeadPivot;
      m.visible = !body || (dressed && !onHead && (m.material.name !== 'Skin' || hands.some(([h]) => h === m)));   // not your neck under their face
    }
    tailor(suited ? 1 : CUT[outfit] ?? 1);
    for (const [mesh, skin] of hands) mesh.material = suited ? suitGlove : outfit === 'uniform' ? glove : skin;   // the uniform and the space suit come with gloves
    if (mats.Skin) mats.Skin.color.setHex(SKINS[look.skin] ?? SKINS[3]);
    const wear = suited ? { Jacket: style.cloth, Tee: style.cloth, Jeans: style.cloth, Shoe: style.boot } : { uniform: { Jacket: 0x555a47, Tee: 0x4a4f3c, Jeans: 0x4c513f, Shoe: 0x2e2a22 }, coat: { Jacket: 0xeef2f4 } }[outfit] || {};
    for (const [name, plain] of [['Jacket', JACKETS[look.jacket] ?? JACKETS[0]], ['Tee', 0xe8e6e0], ['Jeans', 0x2f4a6e], ['Shoe', 0xe9e9e6]]) mats[name]?.color.setHex(wear[name] ?? plain);
    if (joints.Hair) joints.Hair.visible = !body && !capped && look.head === 'hair';   // a helmet covers it
    if (joints.Cap) joints.Cap.visible = !body && !capped && !suited && look.head === 'cap';
    pack.group.visible = look.bag >= 0 && !suited && !body; if (look.bag >= 0) pack.color(BAGS[look.bag] ?? BAGS[0]);
    pack.style(BAG_STYLES[look.bagStyle] ? look.bagStyle : 0);
  }
  const suitGlove = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.7 });
  // the space suit: a puffy pressure suit over your clothes, ribbed at the joints, with helmet, pack and boots
  function makeSuit(st) {
    const std = (color, roughness = 0.55, metalness = 0.15, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
    const weave = document.createElement('canvas'); weave.width = weave.height = 256;
    const g2 = weave.getContext('2d'); g2.fillStyle = '#808080'; g2.fillRect(0, 0, 256, 256);
    for (let n = 0; n < 90; n++) { const x = Math.random() * 256, y = Math.random() * 256; g2.strokeStyle = n % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'; g2.lineWidth = 2 + Math.random() * 5; g2.beginPath(); g2.moveTo(x, y); g2.quadraticCurveTo(x + 20, y + 14, x + 44 + Math.random() * 30, y + (Math.random() - 0.5) * 22); g2.stroke(); }
    const creases = new THREE.CanvasTexture(weave); creases.wrapS = creases.wrapT = THREE.RepeatWrapping; creases.repeat.set(2, 1);
    const white = std(st.cloth, st.smooth ? 0.55 : 0.78, st.smooth ? 0.12 : 0.02, { bumpMap: creases, bumpScale: st.smooth ? 0.3 : 0.8 }), shell = std(st.shell, 0.35, 0.2), grey = std(0x9aa3ad, 0.28, 0.95), dark = std(0x3a3f47, 0.6, 0.4);
    const lit = (c) => (st.glow ? { emissive: c, emissiveIntensity: 1.4 } : {});
    const orange = std(st.a, 0.6, 0.15, lit(st.a)), blue = std(st.b, 0.45, 0.4, lit(st.b)), glass = std(0xcfeaff, 0.02, 1, { transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 6 });
    const parts = [], part = (joint) => { const g = new THREE.Group(); joints[joint]?.add(g); parts.push(g); return g; };
    const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    // a soft tube turned from [radius, height] pairs, smoothed, and a bit flatter front to back if asked
    const soft = (g, profile, mat, flat = 1, x = 0, z = 0) => {
      let up = profile[0][1] < profile[profile.length - 1][1] ? profile : [...profile].reverse();   // bottom to top, or it comes out inside out
      if (st.smooth) for (let pass = 0; pass < 2; pass++) up = up.map(([r, y], i) => (i === 0 || i === up.length - 1 || r < 0.01 || up[i - 1][0] < 0.01 || up[i + 1][0] < 0.01 ? [r, y] : [(up[i - 1][0] + 2 * r + up[i + 1][0]) / 4, y]));
      const pts = new THREE.SplineCurve(up.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(profile.length * 6);
      const m = add(g, new THREE.LatheGeometry(pts, 40), mat, x, 0, z); m.scale.z = flat; return m;
    };
    const ring = (g, r, tube, mat, y, flat = 1, x = 0) => { const m = add(g, new THREE.TorusGeometry(r, tube, 10, 40), mat, x, y, 0); m.rotation.x = Math.PI / 2; m.scale.y = flat; return m; };
    const spine = part('Spine');
    soft(spine, [[0.001, -0.07], [0.15, -0.055], [0.19, 0.03], [0.182, 0.12], [0.215, 0.24], [0.232, 0.34], [0.224, 0.41], [0.17, 0.475], [0.11, 0.5], [0.001, 0.505]], white, 0.78);
    ring(spine, 0.184, 0.017, dark, 0.02, 0.8);
    add(spine, new THREE.BoxGeometry(0.075, 0.05, 0.03), grey, 0, 0.02, 0.148);
    const head = part('HeadPivot');
    add(head, new THREE.SphereGeometry(0.212, 48, 32), glass, 0, 0.14, 0.012).renderOrder = 2;
    add(head, new THREE.SphereGeometry(0.218, 48, 24, Math.PI * 0.92, Math.PI * 1.16, 0.25, 1.9), shell, 0, 0.14, 0.008);   // the hard back of the helmet
    ring(head, 0.15, 0.032, grey, -0.012); ring(head, 0.158, 0.009, blue, 0.012);
    for (const s of [-1, 1]) add(head, new THREE.CylinderGeometry(0.052, 0.058, 0.05, 24), shell, s * 0.212, 0.13, -0.02).rotation.z = Math.PI / 2;
    // the life-support pack, chest controls and hoses
    if (st.pack === 'slim') {
      add(spine, new RoundedBoxGeometry(0.28, 0.42, 0.12, 4, 0.05), shell, 0, 0.24, -0.225);
      add(spine, new RoundedBoxGeometry(0.045, 0.32, 0.03, 2, 0.012), blue, 0, 0.24, -0.292);
    } else if (st.pack === 'case') {
      add(spine, new RoundedBoxGeometry(0.34, 0.46, 0.17, 3, 0.02), shell, 0, 0.23, -0.247);
      for (const y of [0.1, 0.36]) add(spine, new THREE.BoxGeometry(0.35, 0.028, 0.18), orange, 0, y, -0.247);
    } else {
      add(spine, new RoundedBoxGeometry(0.38, 0.52, 0.2, 4, 0.045), shell, 0, 0.23, -0.262);
      add(spine, new RoundedBoxGeometry(0.3, 0.1, 0.15, 3, 0.03), grey, 0, 0.53, -0.25);
      for (const s of [-1, 1]) add(spine, new THREE.CylinderGeometry(0.045, 0.045, 0.36, 24), grey, s * 0.1, 0.2, -0.375);
    }
    if (st.antenna) {
      add(spine, new THREE.CylinderGeometry(0.006, 0.009, 0.42, 10), grey, 0.13, 0.64, -0.26);
      add(spine, new THREE.SphereGeometry(0.022, 16, 12), orange, 0.13, 0.86, -0.26);
    }
    if (st.stripe) add(spine, new RoundedBoxGeometry(0.035, 0.34, 0.02, 2, 0.008), orange, 0, 0.3, 0.183).rotation.x = 0.06;
    add(spine, new RoundedBoxGeometry(0.19, 0.13, 0.07, 3, 0.015), grey, 0, 0.25, 0.185);
    for (const [x, mat] of [[-0.05, orange], [0, blue], [0.05, dark]]) add(spine, new THREE.CylinderGeometry(0.016, 0.016, 0.02, 20), mat, x, 0.262, 0.226).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.08, 0.2, 0.19), new THREE.Vector3(s * 0.21, 0.1, 0.12), new THREE.Vector3(s * 0.225, 0.09, -0.08), new THREE.Vector3(s * 0.15, 0.1, -0.23)]);
      add(spine, new THREE.TubeGeometry(hose, 32, 0.019, 12), s > 0 ? blue : orange);
    }
    for (const [S, s] of [['L', 1], ['R', -1]]) {
      const upper = part('Shoulder' + S);
      const a = soft(upper, [[0.001, 0.075], [0.066, 0.055], [0.09, -0.01], [0.072, -0.07], [0.083, -0.13], [0.07, -0.2], [0.078, -0.25], [0.062, -0.295]], white, 1, s * 0.022); a.rotation.z = s * 0.11;
      add(upper, new RoundedBoxGeometry(0.02, 0.06, 0.08, 2, 0.008), blue, s * 0.108, -0.06, 0);   // the shoulder patch
      if (st.plates) add(upper, new THREE.SphereGeometry(0.108, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), shell, s * 0.03, 0.005, 0).rotation.z = -s * 0.45;
      if (st.glow) add(upper, new THREE.BoxGeometry(0.012, 0.22, 0.02), orange, s * 0.098, -0.15, 0);
      const fore = part('Elbow' + S);
      soft(fore, [[0.064, 0.02], [0.077, -0.04], [0.064, -0.09], [0.074, -0.15], [0.06, -0.21], [0.05, -0.245]], white, 1, s * 0.008);
      ring(fore, 0.052, 0.017, grey, -0.25, 1, s * 0.013);
      soft(fore, [[0.046, -0.252], [0.058, -0.29], [0.044, -0.3]], shell, 1, s * 0.015, 0.006);   // the glove's cuff (your hands wear the gloves)
      const thigh = part('Hip' + S);
      soft(thigh, [[0.001, 0.07], [0.09, 0.045], [0.116, -0.05], [0.096, -0.13], [0.106, -0.22], [0.088, -0.3], [0.098, -0.37], [0.081, -0.45]], white);
      const shin = part('Knee' + S);
      soft(shin, [[0.08, 0.03], [0.096, -0.045], [0.077, -0.11], [0.09, -0.2], [0.076, -0.28], [0.082, -0.315]], white);
      if (st.plates) add(shin, new RoundedBoxGeometry(0.13, 0.15, 0.06, 3, 0.025), shell, 0, -0.01, 0.092);
      if (st.glow) add(shin, new THREE.BoxGeometry(0.012, 0.22, 0.02), orange, s * 0.089, -0.18, 0);
      ring(shin, 0.082, 0.017, grey, -0.32); ring(shin, 0.099, 0.008, orange, -0.04);
      soft(shin, [[0.078, -0.325], [0.094, -0.37], [0.09, -0.43]], shell);
      add(shin, new RoundedBoxGeometry(0.175, 0.095, 0.31, 4, 0.04), shell, 0, -0.447, 0.045);
      add(shin, new RoundedBoxGeometry(0.185, 0.032, 0.32, 2, 0.012), dark, 0, -0.493, 0.045);
    }
    // the pressure suit is far bulkier than anything else you wear
    for (const g of parts) { const at = g.parent; if (at !== joints.HeadPivot) g.scale.set((at === joints.Spine ? 1.09 : 1.16) * st.bulk, 1, (at === joints.Spine ? 1.09 : 1.14) * st.bulk); }
    return parts;
  }
  loadModel('models/player.glb', (gltf) => {
    gltf.scene.traverse((o) => {
      if (o.name) joints[o.name] = o;
      if (o.isMesh && o.material) { mats[o.material.name] = o.material; ownMeshes.push(o); }
    });
    for (const h of [joints.ElbowL, joints.ElbowR]) h?.traverse((o) => { if (o.isMesh && o.material.name === 'Skin') hands.push([o, o.material]); });
    gltf.scene.traverse((o) => {
      if (!o.isMesh || !/^(Jacket|Tee|Jeans)$/.test(o.material.name)) return;
      o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, at = o.geometry.attributes.position;
      const from = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) from.set([at.getX(i), at.getY(i), at.getZ(i)], i * 3);
      cloth.push({ mesh: o, from, top: b.max.y, bottom: b.min.y, x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, k: 1 });
    });
    group.add(gltf.scene); joints.Spine?.add(pack.group); pack.group.position.z -= 0.02; ready = true; paint();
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
      // the knees: a soft give as each foot takes the weight, and a deep bend as the leg lifts and swings through, straight again by the heel strike
      const load = (run ? 0.55 : 0.32) * amp, bend = (run ? 1.9 : 1.2) * amp, lift = (v) => Math.max(0, v) ** 1.3;
      const loadL = s > 0 && c < 0 ? -2 * s * c * load : 0, loadR = s < 0 && c > 0 ? -2 * s * c * load : 0;   // (s*c has the same sign for both feet, half a stride apart)
      const bendL = lift(Math.cos(phase + 0.35)) * bend, bendR = lift(-Math.cos(phase + 0.35)) * bend;
      const pose = {
        HipL: [-s * leg - loadL * 0.5, 0], HipR: [s * leg - loadR * 0.5, 0],
        KneeL: [0.06 + loadL + bendL, 0], KneeR: [0.06 + loadR + bendR, 0],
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
      if (act) {
        act.t += dt;
        const e = EMOTES[act.name];
        if (speed > 0.4 || holding || shock > 0 || down > 0 || act.t > e.last) act.off = true;
        act.k = Math.max(0, Math.min(1, act.k + dt * (act.off ? -5 : 3.5)));
        if (act.off && act.k <= 0) { act = null; return; }
        const q = act.k * act.k * (3 - 2 * act.k), to = e.pose(act.t);
        for (const name in to) {
          const jn = joints[name]; if (!jn) continue;
          jn.rotation.x += (to[name][0] - jn.rotation.x) * q; jn.rotation.z += (to[name][1] - jn.rotation.z) * q;
        }
        if (e.lift) group.position.y += e.lift(act.t) * q * (body ? body.holder.scale.y : 1);
        if (e.turn) group.rotation.y += e.turn(act.t) * q;
      }
    },
    // wave, salute, dance or sit, turned to face h. Walking off ends it, and so does asking for the same one again
    emote(name, h) {
      if (act && !act.off && act.name === name) { act.off = true; return; }
      if (!EMOTES[name]) return;
      act = { name, t: 0, k: 0, off: false }; if (h !== undefined) heading = h;
    },
    get emoting() { return act && !act.off ? act.name : null; },
    // your own eyes: where they are on the body, and the head out of the way while you look through them
    // down: how flat you are lying; then the view sits a little over the chest, so you do not look into your own collar
    eyes(out, down = 0) { const h = joints.HeadPivot; if (!h) return null; group.updateMatrixWorld(true); return h.localToWorld(out.set(0, 0.13 - 0.23 * down, 0.09 + 0.24 * down)); },
    head(on) { headOn = on; if (joints.HeadPivot) joints.HeadPivot.visible = on; body?.head(on); },
    // the other characters: which there are, how the chosen one is getting on, and its own colours and height
    onBody(fn) { changed = fn; },
    bodyState: () => (look.char ? asked[look.char] || 'loading' : 'ready'),
    bodyParts: () => (bodies[look.char] ? [...bodies[look.char].parts.keys()] : []),
    bodyStyle: () => (look.styles || {})[look.char] || {},
    restyle(change) {
      const all = look.styles || (look.styles = {}), mine = all[look.char] || (all[look.char] = {});
      if (change === null) delete all[look.char];
      else if (change.part !== undefined) { const p = (mine.parts || (mine.parts = {})); p[change.part] = { ...p[change.part], [change.key]: change.value }; }
      else mine[change.key] = change.value;
      this.set('styles', all);
    },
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
    // one bound of a low-gravity run, u from 0 (push-off) to 1 (landing), side says which leg is swinging through. Call after update()
    bound(u, side) {
      if (u < 0 || act) return;
      const e = u * u * (3 - 2 * u), air = Math.sin(Math.PI * u), give = 0.5 * (1 - air) ** 3;
      const [A, B, a, b] = side > 0 ? ['L', 'R', 'L', 'R'] : ['R', 'L', 'R', 'L'];
      turn('Hip' + A, 0.45 - 1.05 * e - give * 0.5); turn('Hip' + B, -0.6 + 1.05 * e - give * 0.5);
      turn('Knee' + A, 0.15 + 1.05 * air + give); turn('Knee' + B, 0.15 + 0.55 * air + give);
      const out = 0.22 + 0.3 * air, z = (s) => (s === 'L' ? out : -out);
      turn('Shoulder' + a, -0.5 + 0.95 * e, z(a)); turn('Shoulder' + b, 0.45 - 0.95 * e, z(b));
      turn('Elbow' + a, -0.55); turn('Elbow' + b, -0.55);
      if (joints.Spine) joints.Spine.rotation.x = 0.16 + 0.1 * give;
    },
    // folding into a car seat: hips and knees bend and the body drops, k from 0 (standing) to 1 (sat). Call after update()
    seated(k, duck = 0) {
      if (duck > 0) {   // head down and shoulders in, to get under the roof
        if (joints.Spine) joints.Spine.rotation.x += 0.6 * duck;
        if (joints.HeadPivot) joints.HeadPivot.rotation.x += 0.35 * duck;
      }
      if (k <= 0) return;
      const to = { HipL: -1.6, HipR: -1.6, KneeL: 1.7, KneeR: 1.7, Spine: 0.3, HeadPivot: 0.15, ShoulderL: -0.7, ShoulderR: -0.7, ElbowL: -0.6, ElbowR: -0.6 };
      for (const n in to) { const j = joints[n]; if (j) j.rotation.x += (to[n] - j.rotation.x) * k; }
      group.position.y -= 0.42 * k;
    },
    // caught in a wormhole's pull: the body gives to it and the clothes snap like flags. pull is a world direction
    // toward it, as long as it is strong (0 to 1). Call after update()
    wind(pull, t) {
      body?.blow(pull);
      const k = Math.min(1, pull.length());
      if (k < 0.02) {
        if (blown) { blown = false; for (const c of cloth) tailor(c.k, true); }
        return;
      }
      blown = true;
      const dir = pull.clone().normalize(), fwd = dir.x * Math.sin(group.rotation.y) + dir.z * Math.cos(group.rotation.y);
      const bend = (name, x, z = 0) => { const j = joints[name]; if (j) { j.rotation.x += x * k; j.rotation.z += z * k; } };
      bend('Spine', 0.2 * fwd); bend('HeadPivot', -0.12 * fwd);
      bend('ShoulderL', -1.0 * fwd + 0.09 * Math.sin(t * 6), 0.28 + 0.05 * Math.sin(t * 7.3)); bend('ShoulderR', -1.0 * fwd + 0.09 * Math.sin(t * 6.7 + 2), -0.28 - 0.05 * Math.sin(t * 8.1));
      bend('ElbowL', -0.25 + 0.06 * Math.sin(t * 8.7)); bend('ElbowR', -0.25 + 0.06 * Math.sin(t * 9.4 + 1));
      if (suited) return;   // a pressure suit does not flap
      group.updateMatrixWorld(true);
      const q = new THREE.Quaternion(), d = new THREE.Vector3();
      for (const c of cloth) {
        let seen = c.mesh; while (seen && seen.visible) seen = seen.parent;
        if (seen) continue;   // only what he has on: working out clothes nobody can see is what made it stutter
        d.copy(dir).applyQuaternion(c.mesh.getWorldQuaternion(q).invert());
        const to = c.mesh.geometry.attributes.position, tall = Math.max(0.05, c.top - c.bottom);
        for (let i = 0; i < to.count; i++) {
          const x = c.x + (c.from[i * 3] - c.x) * c.k, y = c.from[i * 3 + 1], z = c.z + (c.from[i * 3 + 2] - c.z) * c.k;
          const rx = x - c.x, rz = z - c.z, r = Math.hypot(rx, rz) || 1, ux = rx / r, uz = rz / r;
          const loose = 0.25 + 0.75 * (c.top - y) / tall;   // hems and cuffs fly most
          const ripple = Math.sin(y * 58 + Math.atan2(uz, ux) * 3 - t * 13) * (c.mesh.material.name.startsWith('Jeans') ? 0.0022 : 0.0062) * k * (0.4 + loose);
          const stream = k * loose * Math.max(0, ux * d.x + uz * d.z + 0.25) * (0.055 + 0.028 * Math.sin(t * 10 + y * 37 + ux * 9));
          to.setXYZ(i, x + ux * ripple + d.x * stream, y + d.y * stream, z + uz * ripple + d.z * stream);
        }
        to.needsUpdate = true;
      }
    },
    joint: (name) => joints[name],
    // the hips of whichever body is showing, in the world, and the lengths of its thigh and shin
    legs(out) {
      group.updateMatrixWorld(true);
      if (body) return body.legs(out);
      const a = joints.HipL, b = joints.KneeL; if (!a || !b) return null;
      out.thigh = out.shin = b.position.length();
      out.hips.setFromMatrixPosition(a.matrixWorld).add(new THREE.Vector3().setFromMatrixPosition(joints.HipR.matrixWorld)).multiplyScalar(0.5);
      return out;
    },
    attach(name, thing) { joints[name]?.add(thing); },
    outfit(name) { if (outfit !== name) { outfit = name; paint(); } },
    helmet(on) { if (capped !== on) { capped = on; paint(); } },
    // the space suit, for the Moon: put it on or take it off
    spacesuit(on) { if (!ready || suited === on) return; suited = on; paint(); },
    // hanging in the air on a jump: knees drawn up a little and arms out. Call after update()
    float(k) {
      const bend = (name, x, z = 0) => { const j = joints[name]; if (j) { j.rotation.x += x * k; j.rotation.z += z * k; } };
      bend('HipL', -0.35, 0.06); bend('HipR', -0.15, -0.06); bend('KneeL', 0.7); bend('KneeR', 0.4); bend('ShoulderL', -0.25, 0.5); bend('ShoulderR', -0.25, -0.5); bend('ElbowL', -0.3); bend('ElbowR', -0.3);
    },
    // weightless. Hanging still he is curled a little, arms drifting up and knees bent, as bodies are up there; k
    // takes him to head first, arms reaching on and legs trailing. The head only tips a little: the neck is part of
    // the body, so tipping it far back would stretch it. Call after update()
    // push is how hard he is thrusting (arms reach, body long), kick the moment he shoves off a wall (knees drawn up)
    glide(k, t, push = 0, kick = 0) {
      const bend = (name, x, z = 0) => { const j = joints[name]; if (j) { j.rotation.x += x; j.rotation.z += z; } };
      const mix = (still, going) => still + (going - still) * k;
      const sway = Math.sin(t * 1.1) * 0.06, flutter = Math.sin(t * 2.2) * 0.1 * k * (1 - push * 0.6);
      const streamline = k * (1 - push);   // coasting: arms back along the body, legs together
      bend('HeadPivot', mix(0.04, -0.34 + 0.12 * push)); bend('Spine', mix(0.1, -0.2 + 0.1 * push) + kick * 0.4);
      bend('ShoulderL', mix(-0.55 + sway, -2.55 + streamline * 1.15), mix(0.32, 0.18 - streamline * 0.12)); bend('ShoulderR', mix(-0.55 - sway, -2.55 + streamline * 1.15), mix(-0.32, -0.18 + streamline * 0.12));
      bend('ElbowL', mix(-0.75 + sway, -0.15 - 0.2 * kick)); bend('ElbowR', mix(-0.75 - sway, -0.15 - 0.2 * kick));
      bend('HipL', mix(-0.42 + sway, 0.08 + flutter) - kick * 1.0, 0.06 - streamline * 0.06); bend('HipR', mix(-0.22 - sway, 0.08 - flutter) - kick * 0.9, -0.06 + streamline * 0.06);
      bend('KneeL', mix(0.8, 0.22 + flutter) + kick * 1.3); bend('KneeR', mix(0.55, 0.22 - flutter) + kick * 1.2);
    },
    // leaning over the table for something: call after update()
    stoop(k, target) {
      const lean = (name, x) => { if (joints[name]) joints[name].rotation.x += x * k; };
      lean('Spine', 0.3); lean('HeadPivot', 0.18); lean('KneeL', 0.2); lean('KneeR', 0.2); lean('HipL', -0.1); lean('HipR', -0.1);
      if (k > 0) this.reach(target, k);
    },
    get hasBag() { return ready && pack.group.visible; },   // only a bag you can actually see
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
