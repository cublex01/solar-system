// The Skyport: a vast airport of light where every famous kind of UFO reported on Earth is parked, each on its own
// glowing pad, with a long runway, great hangars, a glass terminal and a control tower. Some of the craft take off,
// circle the field and land again. Every craft is shaped from what witnesses described (see data/ufos.js); Nibiru and
// its airport are imaginary, and none of these craft has been shown to be an alien craft.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TAU, V, soft, chance, rough, site, shapes, matte, lamp, halo, city, once, BOX as BOXG, groundMaterial, terrain, traffic, maglev, dome, SMALL } from './kit.js';
import { people } from './gods.js';
import { MODELS, tag, tagText, tapArea } from './ufos.js';
import { UFOS } from '../../data/ufos.js';

const smooth = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };
const RUNWAY = -560; // the runway runs east to west along this line
const R1 = 230, R2 = 400; // the ring of the great pads, and the parking ring

// ---------- the pads: a dark landing disc with animated rings of light ----------
const padShader = (color, seed) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  polygonOffset: true, polygonOffsetFactor: -2,
  uniforms: { uCol: { value: new THREE.Color(color) }, uSeed: { value: seed }, uTime: city.uTime, uLamps: city.uLamps },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uCol; uniform float uSeed, uTime, uLamps; varying vec2 vP;
    float band(float d, float w){ float f = max(fwidth(d), 1e-4); return clamp((w - abs(d)) / f + 0.5, 0.0, 1.0); }
    void main(){
      float r = length(vP), a = atan(vP.y, vP.x) / 6.2831853 + 0.5;
      float rim = band(r - 0.965, 0.018) + 0.55 * band(r - 0.8, 0.006) + 0.5 * band(r - 0.32, 0.01);
      float ticks = step(0.86, r) * step(r, 0.93) * step(0.55, fract(a * 72.0));
      float dash = step(0.7, r) * step(r, 0.74) * step(0.5, fract(a * 12.0 - uTime * 0.12 + uSeed));
      float sweep = pow(fract(a - uTime * 0.16 + uSeed), 16.0) * step(r, 0.95) * 0.55;
      float pulse = band(r - fract(uTime * 0.22 + uSeed), 0.015) * (1.0 - r) * 1.4;
      float cross = (band(vP.x, 0.012) + band(vP.y, 0.012)) * step(r, 0.26) * 0.7;
      float k = rim + ticks * 0.7 + dash * 0.8 + sweep + pulse + cross;
      gl_FragColor = vec4(uCol * k * (0.55 + 1.7 * uLamps), 1.0);
    }`,
});
// a faint column of light rising from each pad
const beamShader = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  uniforms: { uCol: { value: new THREE.Color(color) }, uTime: city.uTime, uLamps: city.uLamps },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uCol; uniform float uTime, uLamps; varying vec2 vUv;
    void main(){ float up = 1.0 - vUv.y; float lines = 0.6 + 0.4 * sin(vUv.y * 40.0 - uTime * 3.0);
      gl_FragColor = vec4(uCol * up * up * lines * (0.05 + 0.22 * uLamps), 1.0); }`,
});
// a floating glass panel beside a pad with the craft's name, date and place
function panel(id, color) {
  const u = UFOS[id], c = document.createElement('canvas'); c.width = 1024; c.height = 400;
  const x = c.getContext('2d'), col = '#' + new THREE.Color(color).getHexString();
  const g = x.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, 'rgba(10,30,60,0.78)'); g.addColorStop(1, 'rgba(4,10,24,0.62)');
  x.fillStyle = g; x.beginPath(); x.roundRect(8, 8, 1008, 384, 36); x.fill();
  x.strokeStyle = col; x.lineWidth = 6; x.stroke();
  x.fillStyle = col; x.fillRect(48, 70, 8, 92);
  x.fillStyle = '#ffffff'; x.font = '700 76px Inter, system-ui, sans-serif'; x.fillText(u.name, 80, 140);
  x.fillStyle = '#cfe6ff'; x.font = '500 44px Inter, system-ui, sans-serif'; x.fillText(u.when, 80, 232);
  x.fillStyle = '#9fb8d8'; x.font = '400 38px Inter, system-ui, sans-serif';
  const where = u.where.length > 44 ? u.where.slice(0, 42) + '…' : u.where; x.fillText(where, 80, 300);
  x.fillStyle = col; x.font = '600 32px Inter, system-ui, sans-serif'; x.fillText(u.claim ? 'A story from Earth · tap to read what is known' : 'Reported on Earth · tap the craft', 80, 356);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(15, 5.9), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  m.renderOrder = 4;
  return m;
}
// a big floating sign, drawn on canvas
function sign(text, sub, w, color = '#7fe8ff') {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d');
  x.textAlign = 'center'; x.shadowColor = color; x.shadowBlur = 40;
  x.fillStyle = '#ffffff'; x.font = '800 230px Inter, system-ui, sans-serif'; x.fillText(text, 1024, 270);
  x.shadowBlur = 20; x.fillStyle = color; x.font = '600 84px Inter, system-ui, sans-serif'; x.fillText(sub, 1024, 420);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  m.renderOrder = 5;
  return m;
}

// ---------- the crash stories: the "bodies" people said were found ----------
// its skin: mottled grey with fine wrinkles and faint veins, drawn once, used for colour and for bumps
const greySkin = () => once('grey-skin-maps', () => {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), r = chance(51);
  x.fillStyle = '#8f9693'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 900; i++) { // soft blotches
    const px = r() * n, py = r() * n, rad = 6 + r() * 34, g = x.createRadialGradient(px, py, 0, px, py, rad), k = r() < 0.5;
    g.addColorStop(0, k ? 'rgba(120,128,124,0.35)' : 'rgba(168,174,170,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  x.lineCap = 'round';
  for (let i = 0; i < 1400; i++) { // fine wrinkles
    const px = r() * n, py = r() * n, len = 3 + r() * 12, a = (r() - 0.5) * 0.6;
    x.strokeStyle = `rgba(70,76,74,${0.12 + r() * 0.2})`; x.lineWidth = 0.6 + r() * 0.8;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + len * 0.5, py + (r() - 0.5) * 3, px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke();
  }
  for (let i = 0; i < 26; i++) { // faint blue-green veins
    let px = r() * n, py = r() * n; x.strokeStyle = `rgba(90,110,118,${0.25 + r() * 0.2})`; x.lineWidth = 1 + r() * 1.4; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 7; k++) { px += (r() - 0.5) * 40; py += 8 + r() * 20; x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '60,64,62' : '190,196,192'},0.18)`; x.fillRect(r() * n, r() * n, 1, 1); } // pores
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const b = new THREE.CanvasTexture(c); b.wrapS = b.wrapT = THREE.RepeatWrapping; b.repeat.set(2, 2);
  return new THREE.MeshPhysicalMaterial({ map: t, bumpMap: b, bumpScale: 1.6, roughness: 0.52, metalness: 0, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xc8d4d0), clearcoat: 0.35, clearcoatRoughness: 0.45 });
});
// A small grey figure as the later stories describe one: about 1.2 m tall, a big bald head, large black almond eyes,
// a tiny mouth, thin limbs and long fingers. It is a model of a story; no such body has ever been shown.
function grey() {
  const g = new THREE.Group(), skin = greySkin();
  const eye = once('grey-eye', () => new THREE.MeshPhysicalMaterial({ color: 0x030405, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.0, reflectivity: 1, ior: 1.6 }));
  const lid = once('grey-lid', () => new THREE.MeshStandardMaterial({ color: 0x6a716e, roughness: 0.6 }));
  const put = (geo, x, y, z, mat = skin, rot) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // a smooth limb from a to b, thinner at the far end, with rounded joints
  const limb = (a, b, r0, r1) => {
    const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    const geo = new THREE.CylinderGeometry(r1, r0, len, 16, 4).translate(0, len / 2, 0);
    const m = put(geo, ...a); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    put(new THREE.SphereGeometry(r1 * 1.08, 14, 10), ...b);
    return m;
  };
  // the head: a high domed skull, narrowing to a small pointed chin
  const skull = new THREE.SphereGeometry(1, 48, 36), p = skull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const low = Math.max(0, -y);                     // the lower half narrows into the chin
    x *= 1 - 0.55 * low * low; z *= 1 - 0.3 * low;
    if (y < 0) y *= 1.25;
    z += 0.08 * Math.exp(-((y + 0.15) ** 2) * 6) * Math.max(0, z);               // cheekbones
    const temple = Math.exp(-((Math.abs(x) - 0.72) ** 2) * 40 - ((y - 0.15) ** 2) * 12) * 0.02; // the temple veins' bulge
    p.setXYZ(i, x * (1 + temple), y, z);
  }
  skull.computeVertexNormals();
  put(skull.scale(0.175, 0.2, 0.19), 0, 1.09, 0);
  for (const s of [-1, 1]) {
    const e = put(new THREE.SphereGeometry(1, 32, 20).scale(0.074, 0.036, 0.034), s * 0.07, 1.055, 0.148, eye);
    e.rotation.set(0.12, s * 0.5, s * 0.48);                                         // big, slanted, wet black eyes
    const l = put(new THREE.TorusGeometry(1, 0.08, 8, 32).scale(0.076, 0.038, 0.02), s * 0.07, 1.055, 0.15, lid);
    l.rotation.set(0.12, s * 0.5, s * 0.48);                                         // the rims of the lids
    put(new THREE.SphereGeometry(0.0045, 8, 6), s * 0.009, 0.975, 0.168, lid);       // the nostrils
  }
  put(new THREE.CapsuleGeometry(0.0025, 0.03, 4, 8).rotateZ(Math.PI / 2), 0, 0.935, 0.155, lid); // a lipless slit of a mouth
  // the neck, thin and ridged
  limb([0, 0.78, -0.005], [0, 0.95, 0.01], 0.034, 0.03);
  for (const s of [-1, 1]) limb([s * 0.015, 0.8, 0.02], [s * 0.04, 0.94, 0.05], 0.009, 0.007); // the neck tendons
  // the body: a narrow chest with the ribs showing, a small belly and a narrow pelvis
  const torso = new THREE.LatheGeometry([[0.001, 0.3], [0.075, 0.31], [0.1, 0.36], [0.088, 0.44], [0.09, 0.52], [0.11, 0.6], [0.118, 0.68], [0.11, 0.74], [0.075, 0.79], [0.001, 0.8]].map(([r, y]) => new THREE.Vector2(r, y)), 40);
  const tp = torso.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), front = Math.max(0, z / 0.12);
    const ribs = y > 0.56 && y < 0.74 ? 0.006 * Math.max(0, Math.sin((y - 0.56) * 110)) * (0.4 + front) : 0;
    const k = 1 + ribs / Math.max(Math.hypot(x, z), 0.01);
    tp.setXYZ(i, x * k, y, z * k * 0.78 + (y < 0.5 && y > 0.36 ? 0.008 * front : 0));
  }
  torso.computeVertexNormals();
  put(torso, 0, 0, 0);
  for (const s of [-1, 1]) {
    put(new THREE.SphereGeometry(1, 16, 12).scale(0.04, 0.035, 0.04), s * 0.12, 0.755, -0.005); // the shoulders
    // the arms hang long, past the hips; the hands have four long fingers
    const sh = [s * 0.135, 0.75, -0.005], el = [s * 0.165, 0.5, 0.0], wr = [s * 0.17, 0.27, 0.03];
    limb(sh, el, 0.026, 0.02); limb(el, wr, 0.02, 0.015);
    put(new THREE.SphereGeometry(1, 14, 10).scale(0.018, 0.035, 0.012), s * 0.172, 0.235, 0.032); // the palm
    for (let f = 0; f < 4; f++) {
      const fx = s * (0.168 + (f - 1.5) * 0.008), fz = 0.032 + (f - 1.5) * 0.009;
      const k1 = [fx, 0.205, fz], k2 = [fx + s * 0.004, 0.14 - (f === 1 || f === 2 ? 0.012 : 0), fz + 0.006], tip = [fx + s * 0.002, 0.095 - (f === 1 || f === 2 ? 0.016 : 0), fz + 0.012];
      limb(k1, k2, 0.0062, 0.0052); limb(k2, tip, 0.0052, 0.0035);
    }
    // the legs: thin, with knobbly knees, and long narrow feet
    const hip = [s * 0.055, 0.33, 0], knee = [s * 0.06, 0.17, 0.01], ankle = [s * 0.058, 0.025, -0.005];
    limb(hip, knee, 0.034, 0.024); limb(knee, ankle, 0.024, 0.016);
    put(new THREE.SphereGeometry(1, 12, 10).scale(0.026, 0.024, 0.02), knee[0], knee[1], knee[2] + 0.012);
    put(new THREE.SphereGeometry(1, 16, 10).scale(0.026, 0.014, 0.07), s * 0.058, 0.012, 0.035);
    for (let t = 0; t < 3; t++) limb([s * 0.058 + (t - 1) * 0.013, 0.01, 0.09], [s * 0.058 + (t - 1) * 0.016, 0.008, 0.12], 0.007, 0.005);
  }
  return g;
}
function crashExhibit(group, put, picks, ticks, X, Z) {
  dome(group, X, 0, Z, 30, 0xbfe6ff, 0.62);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(29.5, 29.5, 0.3, 96), matte(0x4a5466, 0.35, 0.5)); floor.position.set(X, 0.15, Z); floor.receiveShadow = true; group.add(floor);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(29.5, 0.18, 6, 160).rotateX(Math.PI / 2), lamp(0xff5a4a, 0.8, 2.6)); edge.position.set(X, 0.32, Z); group.add(edge);
  const title = sign('CRASH STORIES', 'Bodies people said were found · tap each one to read what is known', 34, '#ff8a6a'); title.position.set(X, 22, Z); group.add(title);
  const hold = (id, x, y, z, r) => { const h = tapArea(id, r); h.position.set(x, y, z); group.add(h); picks.push(h); const t = tag(tagText(id)); t.position.set(x, y + r + 0.8, z); group.add(t); };
  const info = (id, x, z, face) => { const p = panel(id, 0xff8a6a); p.scale.setScalar(0.5); p.position.set(x, 1.05, z); p.rotation.set(-0.95, face, 0, 'YXZ'); group.add(p); }; // a low plaque, tilted up to read
  // Roswell: a broken disc half sunk in the sand, and the scattered debris of foil, sticks and tape
  const wreck = MODELS.saucer(); wreck.scale.setScalar(1.25); wreck.position.set(X - 10, 1.9, Z - 6); wreck.rotation.set(0.32, 0.6, 0.14); // nose-down in the sand group.add(wreck);
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 0.5, 40), matte(0xc8a878, 0.95, 0)); sand.position.set(X - 10, 0.3, Z - 6); group.add(sand);
  const foil = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.25, metalness: 0.95, side: THREE.DoubleSide });
  const rr = chance(1947);
  for (let i = 0; i < 26; i++) {
    const a = rr() * TAU, d = 4 + rr() * 8, m = new THREE.Mesh(i % 3 ? new THREE.PlaneGeometry(0.4 + rr() * 0.9, 0.3 + rr() * 0.6) : new THREE.BoxGeometry(0.05, 0.05, 0.6 + rr() * 0.9), i % 3 ? foil : matte(0x9a7a52, 0.8, 0));
    m.position.set(X - 10 + Math.sin(a) * d, 0.58, Z - 6 + Math.cos(a) * d); m.rotation.set(-Math.PI / 2 + (rr() - 0.5) * 0.5, rr() * TAU, (rr() - 0.5) * 0.4); group.add(m);
  }
  hold('roswell', X - 10, 2.5, Z - 6, 7); info('roswell', X - 10, Z + 5, 0);
  // Area 51: three glass tubes of glowing liquid, each holding a grey figure
  const liquid = new THREE.MeshBasicMaterial({ color: 0x3affc8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xd8f4ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  const floaters = [];
  for (let i = 0; i < 3; i++) {
    const x = X + 6 + i * 6, z = Z - 12;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4.4, 40, 1, true), glass); tube.position.set(x, 2.8, z); tube.renderOrder = 3; group.add(tube);
    const fluid = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 4.3, 32), liquid); fluid.position.copy(tube.position); fluid.renderOrder = 4; group.add(fluid);
    for (const y of [0.3, 5.15]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.6, 40), matte(0x2a313c, 0.3, 0.8)); cap.position.set(x, y, z); group.add(cap); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.06, 6, 60).rotateX(Math.PI / 2), lamp(0x3affc8, 1, 2.6)); ring.position.set(x, y + (y < 1 ? 0.32 : -0.32), z); group.add(ring); }
    const body = grey(); body.scale.setScalar(1.45); body.position.set(x, 0.9, z); group.add(body); floaters.push(body);
    halo(group, x, 2.8, z, 7, 0x3affc8, 0.35);
  }
  hold('area51', X + 12, 2.8, Z - 12, 7); info('area51', X + 12, Z - 6, 0);
  // the "autopsy": a grey lying on a steel table under a ring of lights
  const T = V(X + 11, 0, Z + 9);
  for (const [dx, dz] of [[-0.65, -1.25], [0.65, -1.25], [-0.65, 1.25], [0.65, 1.25]]) put.add(BOXG, matte(0xc8ced6, 0.25, 0.9), T.x + dx, 0.3, T.z + dz, 0.09, 0.8, 0.09); // a steel table on four legs
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 2.9), matte(0xdfe4ea, 0.18, 0.95)); slab.position.set(T.x, 1.14, T.z); group.add(slab);
  const lying = grey(); lying.scale.setScalar(1.55); lying.rotation.x = -Math.PI / 2; lying.position.set(T.x, 1.3, T.z + 1.1); group.add(lying);
  const lamps = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 48).rotateX(Math.PI / 2), lamp(0xffffff, 1.6, 3)); lamps.position.set(T.x, 4.2, T.z); group.add(lamps);
  put.add(shapes().needle, matte(0x2a313c, 0.3, 0.8), T.x + 2.2, 0.3, T.z, 0.3, 4.2, 0.3);
  halo(group, T.x, 4.2, T.z, 6, 0xffffff, 0.5);
  hold('autopsy', T.x, 1.6, T.z, 3); info('autopsy', T.x - 5, T.z + 3, -0.6);
  ticks.push((t) => floaters.forEach((b, i) => { b.position.y = 0.9 + Math.sin(t * 0.6 + i * 2) * 0.12; b.rotation.y = Math.sin(t * 0.2 + i) * 0.3; }));
}

// ---------- the three kinds of alien in the stories ----------
// Each kind is built from lifelike pictures (textures/aliens). When they load, the plain background (dark, white or a
// grey checkerboard) is keyed out and the front picture is raised into a rounded 3D body: every point is pushed out by
// how far it lies inside the outline, so arms, legs, head and chest get round cross-sections. Where a turnaround sheet
// gives a side view, it sets how deep the body is at each height and how it leans (head forward, chest out); where it
// gives a back view, that is painted on the back. The statues turn slowly on their pedestals so the shape shows.
const loadImage = (url) => new Promise((done) => { const img = new Image(); img.onload = () => done(img); img.src = url; });

// key one picture (or a part of a sheet): returns the cropped figure with its background made clear, and its outline
function keyOut(img, rect) {
  const [rx, ry, w, h] = rect || [0, 0, img.naturalWidth, img.naturalHeight];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, rx, ry, w, h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), px = d.data, n = w * h;
  // a dark backdrop or a light one (white or a grey checkerboard): judged from the average of the edge
  let edgeSum = 0, edgeCount = 0;
  for (let i = 0; i < w; i += 4) for (const j of [0, h - 1]) { const k = (j * w + i) * 4; edgeSum += px[k] + px[k + 1] + px[k + 2]; edgeCount += 3; }
  const light = edgeSum / edgeCount > 128, step = light ? 4800 : 200;
  const plain = (k) => {
    const r = px[k * 4], g = px[k * 4 + 1], b = px[k * 4 + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    return (light ? lo > 205 : hi < 64) && hi - lo < 14;
  };
  // the background: everything reached from the edges through plain, colourless pixels (the figures are lit or tinted)
  const bg = new Uint8Array(n), queue = new Int32Array(n);
  let head = 0, tail = 0;
  for (let i = 0; i < w; i++) for (const j of [0, h - 1]) { const k = j * w + i; if (!bg[k] && plain(k)) { bg[k] = 1; queue[tail++] = k; } }
  for (let j = 0; j < h; j++) for (const i of [0, w - 1]) { const k = j * w + i; if (!bg[k] && plain(k)) { bg[k] = 1; queue[tail++] = k; } }
  while (head < tail) {
    const k = queue[head++], i = k % w, j = (k / w) | 0;
    for (const q of [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, j > 0 ? k - w : -1, j < h - 1 ? k + w : -1]) {
      if (q < 0 || bg[q] || !plain(q)) continue;
      const dr = px[q * 4] - px[k * 4], dg = px[q * 4 + 1] - px[k * 4 + 1], db = px[q * 4 + 2] - px[k * 4 + 2];
      if (dr * dr + dg * dg + db * db > step) continue; // a sharp change in colour: the edge of the figure
      bg[q] = 1; queue[tail++] = q;
    }
  }
  // on a light backdrop, peel off the pale fringe the outline leaves behind
  if (light) for (let pass = 0; pass < 2; pass++) {
    const drop = [];
    for (let k = 0; k < n; k++) {
      if (bg[k]) continue;
      const i = k % w, j = (k / w) | 0;
      const near = (i > 0 && bg[k - 1]) || (i < w - 1 && bg[k + 1]) || (j > 0 && bg[k - w]) || (j < h - 1 && bg[k + w]);
      if (near && Math.min(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]) > 150) drop.push(k);
    }
    for (const k of drop) bg[k] = 1;
  }
  let top = h, bottom = 0, left = w, right = 0, sr = 0, sg = 0, sb = 0, count = 0;
  for (let k = 0; k < n; k++) {
    const i = k % w, j = (k / w) | 0;
    if (bg[k]) { px[k * 4 + 3] = 0; continue; }
    px[k * 4 + 3] = 255; sr += px[k * 4]; sg += px[k * 4 + 1]; sb += px[k * 4 + 2]; count++;
    if (j < top) top = j; if (j > bottom) bottom = j; if (i < left) left = i; if (i > right) right = i;
  }
  x.putImageData(d, 0, 0);
  // crop to the figure, so its feet stand on the pedestal
  left = Math.max(0, left - 4); top = Math.max(0, top - 2);
  const cw = Math.min(w, right + 5) - left, ch = Math.min(h, bottom + 3) - top;
  const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
  canvas.getContext('2d').drawImage(c, left, top, cw, ch, 0, 0, cw, ch);
  const inside = (i, j) => { i = Math.round(i); j = Math.round(j); return i >= 0 && j >= 0 && i < cw && j < ch && !bg[(top + j) * w + left + i]; };
  const mean = count ? `rgb(${sr / count | 0},${sg / count | 0},${sb / count | 0})` : '#777';
  return { canvas, inside, cw, ch, mean };
}

// src: a picture's url, or { front: url, side: [url, rect], back: [url, rect] } for a turnaround sheet
function photoFigure(src, height) {
  const views = typeof src === 'string' ? { front: src } : src;
  const holder = new THREE.Group();
  const texture = (canvas) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  Promise.all([views.front, views.side?.[0], views.back?.[0]].map((u) => u && loadImage(u))).then(([fi, si, bi]) => {
    const F = keyOut(fi), S = si && keyOut(si, views.side[1]), B = bi && keyOut(bi, views.back[1]);
    const { cw, ch } = F, frontTex = texture(F.canvas);

    // a grid over the figure: inside or not, then the distance to the outline (in cells)
    const cell = 4, GW = Math.ceil(cw / cell), GH = Math.ceil(ch / cell), VW = GW + 1, VH = GH + 1;
    const dist = new Float32Array(VW * VH), BIG = 1e4;
    for (let vj = 0; vj < VH; vj++) for (let vi = 0; vi < VW; vi++) dist[vj * VW + vi] = F.inside(vi * cell, vj * cell) ? BIG : 0;
    const D = Math.SQRT2;
    for (let vj = 0; vj < VH; vj++) for (let vi = 0; vi < VW; vi++) {
      const k = vj * VW + vi; if (!dist[k]) continue;
      let m = dist[k];
      if (vi > 0) m = Math.min(m, dist[k - 1] + 1); else m = Math.min(m, 1);
      if (vj > 0) { m = Math.min(m, dist[k - VW] + 1); if (vi > 0) m = Math.min(m, dist[k - VW - 1] + D); if (vi < VW - 1) m = Math.min(m, dist[k - VW + 1] + D); } else m = Math.min(m, 1);
      dist[k] = m;
    }
    for (let vj = VH - 1; vj >= 0; vj--) for (let vi = VW - 1; vi >= 0; vi--) {
      const k = vj * VW + vi; if (!dist[k]) continue;
      let m = dist[k];
      if (vi < VW - 1) m = Math.min(m, dist[k + 1] + 1); else m = Math.min(m, 1);
      if (vj < VH - 1) { m = Math.min(m, dist[k + VW] + 1); if (vi < VW - 1) m = Math.min(m, dist[k + VW + 1] + D); if (vi > 0) m = Math.min(m, dist[k + VW - 1] + D); } else m = Math.min(m, 1);
      dist[k] = m;
    }
    // the local thickness: the deepest point nearby (a limb's middle), so each part gets a round cross-section
    const R = 6, tmp = new Float32Array(VW * VH), ridge = new Float32Array(VW * VH);
    for (let vj = 0; vj < VH; vj++) for (let vi = 0; vi < VW; vi++) { let m = 0; for (let a = Math.max(0, vi - R); a <= Math.min(VW - 1, vi + R); a++) m = Math.max(m, dist[vj * VW + a]); tmp[vj * VW + vi] = m; }
    for (let vj = 0; vj < VH; vj++) for (let vi = 0; vi < VW; vi++) { let m = 0; for (let b = Math.max(0, vj - R); b <= Math.min(VH - 1, vj + R); b++) m = Math.max(m, tmp[b * VW + vi]); ridge[vj * VW + vi] = m; }
    let depth = new Float32Array(VW * VH);
    for (let k = 0; k < VW * VH; k++) { const dd = dist[k], rr = Math.max(dd, ridge[k]); depth[k] = dd ? Math.sqrt(dd * (2 * rr - dd)) : 0; }
    // smooth it, keeping the outline at zero
    for (let pass = 0; pass < 3; pass++) {
      const nd = new Float32Array(VW * VH);
      for (let vj = 1; vj < VH - 1; vj++) for (let vi = 1; vi < VW - 1; vi++) {
        const k = vj * VW + vi; if (!dist[k]) continue;
        nd[k] = (depth[k] * 4 + depth[k - 1] + depth[k + 1] + depth[k - VW] + depth[k + VW]) / 8;
      }
      depth = nd;
    }

    // per row: how deep the body is (scale) and how far it leans forward or back (shift), from the side view
    const scale = new Float32Array(VH).fill(0.8), shift = new Float32Array(VH);
    if (S) {
      const centres = [];
      for (let vj = 0; vj < VH; vj++) {
        const sj = vj * cell / ch * S.ch; let a = -1, b = -1;
        for (let i = 0; i < S.cw; i++) if (S.inside(i, sj)) { if (a < 0) a = i; b = i; }
        let most = 0; for (let vi = 0; vi < VW; vi++) most = Math.max(most, depth[vj * VW + vi]);
        if (a < 0 || most <= 0) { centres.push(null); continue; }
        const k = ch / S.ch / cell; // side-view pixels to front-grid cells
        scale[vj] = Math.min(2.6, Math.max(0.35, (b - a + 1) * k / (2 * most)));
        centres.push((a + b) / 2 * k);
      }
      const known = centres.filter((v) => v !== null).sort((p, q) => p - q), mid = known[known.length >> 1] || 0;
      centres.forEach((v, vj) => { shift[vj] = v === null ? 0 : v - mid; }); // the side view faces right: right is forward
      for (const arr of [scale, shift]) for (let pass = 0; pass < 4; pass++) {
        const copy = arr.slice();
        for (let vj = 2; vj < VH - 2; vj++) arr[vj] = (copy[vj - 2] + copy[vj - 1] + copy[vj] + copy[vj + 1] + copy[vj + 2]) / 5;
      }
    }

    const unit = height / ch * cell;
    const VN = VW * VH, uv = new Float32Array(VN * 2), uvBack = new Float32Array(VN * 2), fpos = new Float32Array(VN * 3), bpos = new Float32Array(VN * 3);
    for (let vj = 0; vj < VH; vj++) for (let vi = 0; vi < VW; vi++) {
      const k = vj * VW + vi, X = (vi * cell - cw / 2) / ch * height, Y = height - vj * cell / ch * height;
      const z0 = shift[vj] * unit, dz = depth[k] * scale[vj] * unit;
      fpos.set([X, Y, z0 + dz], k * 3); bpos.set([X, Y, z0 - dz], k * 3);
      const U = Math.min(1, vi * cell / cw), V = 1 - Math.min(1, vj * cell / ch);
      uv.set([U, V], k * 2);
      // the back view is a mirror image: the figure's right is on the picture's right
      if (B) uvBack.set([(B.cw / 2 - X / height * B.ch) / B.cw, V], k * 2); else uvBack.set([U, V], k * 2);
    }
    const fIdx = [], bIdx = [];
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const a = j * VW + i, b = a + 1, cc = a + VW, dd = cc + 1;
      if (!dist[a] && !dist[b] && !dist[cc] && !dist[dd]) continue;
      fIdx.push(a, cc, b, b, cc, dd); bIdx.push(a, b, cc, b, dd, cc);
    }
    const skin = { alphaTest: 0.5, roughness: 0.62, metalness: 0.05 };
    const front = new THREE.MeshStandardMaterial({ ...skin, map: frontTex });
    let back;
    if (B) {
      // the back picture, with its gaps filled in skin colour; the outline still comes from the front
      const bc = document.createElement('canvas'); bc.width = B.cw; bc.height = B.ch;
      const g = bc.getContext('2d'); g.fillStyle = B.mean; g.fillRect(0, 0, B.cw, B.ch); g.drawImage(B.canvas, 0, 0);
      const mask = document.createElement('canvas'); mask.width = cw; mask.height = ch;
      const mg = mask.getContext('2d'); mg.fillStyle = '#000'; mg.fillRect(0, 0, cw, ch); mg.drawImage(F.canvas, 0, 0);
      mg.globalCompositeOperation = 'source-atop'; mg.fillStyle = '#fff'; mg.fillRect(0, 0, cw, ch);
      const alphaMap = new THREE.CanvasTexture(mask); alphaMap.channel = 1;
      back = new THREE.MeshStandardMaterial({ ...skin, map: texture(bc), alphaMap });
    } else back = new THREE.MeshStandardMaterial({ ...skin, map: frontTex, color: 0x8a8f96 });
    const make = (p, idx, uvs, mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setAttribute('uv1', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; holder.add(m);
    };
    make(fpos, fIdx, uv, front); make(bpos, bIdx, uvBack, back);
  });
  return holder;
}
// turnaround sheets: extra views (side and back) cut from one picture, as [x, y, width, height] in its pixels
const SHEET = 'textures/aliens/reptilian-turnaround.webp';
const SHEETS = { reptilian: { front: 'textures/aliens/reptilian.webp', side: [SHEET, [421, 4, 112, 530]], back: [SHEET, [686, 4, 204, 530]] } };
const MODEL_HEIGHT = { grey: 1.47, nordic: 2.1, reptilian: 2.32 };
function aliens(group, picks, ticks, X, Z) {
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(13, 13.6, 0.5, 80), matte(0x1a2230, 0.3, 0.6)); stage.position.set(X, 0.25, Z); stage.receiveShadow = true; group.add(stage);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(13.1, 0.16, 6, 140).rotateX(Math.PI / 2), lamp(0x9a7aff, 0.9, 2.6)); rim.position.set(X, 0.5, Z); group.add(rim);
  const title = sign('THE THREE KINDS', 'Aliens as the stories describe them: Greys, Nordics and Reptilians', 26, '#b8a0ff'); title.position.set(X, 15, Z - 6); group.add(title);
  const figures = [];
  // heights as the stories give them: Greys about 1.3 m, Nordics and Reptilians over 2 m
  [['greys', 'grey', 1.45, 0x9fd0ff], ['nordic', 'nordic', 2.15, 0xffe2a0], ['reptilian', 'reptilian', 2.25, 0x9aff8a]].forEach(([id, file, tall, color], i) => {
    const x = X + (i - 1) * 7.5, z = Z - 2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 1.0, 48), matte(0xe8edf3, 0.3, 0.4)); base.position.set(x, 1.0, z); group.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 6, 60).rotateX(Math.PI / 2), lamp(color, 1, 2.8)); ring.position.set(x, 1.5, z); group.add(ring);
    // a figure modelled in Blender (tools/blender/make_people.py) when it loads; the picture-built one stays if it cannot
    const fig = photoFigure(SHEETS[file] || `textures/aliens/${file}.webp`, tall); fig.position.set(x, 1.5, z); group.add(fig); figures.push(fig);
    fig.userData.full = !!SHEETS[file];
    new GLTFLoader().load(`models/alien-${file}.glb`, (gltf) => {
      const solid = new THREE.Group(); solid.position.copy(fig.position); solid.userData.full = true;
      gltf.scene.scale.setScalar(tall / MODEL_HEIGHT[file]);
      gltf.scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      solid.add(gltf.scene); group.add(solid);
      fig.visible = false; figures[figures.indexOf(fig)] = solid;
    }, undefined, () => {});
    halo(group, x, 1.2, z, 4, color, 0.2);
    const h = tapArea(id, 1.6); h.position.set(x, 1.5 + tall / 2, z); group.add(h); picks.push(h);
    const t = tag(UFOS[id].name); t.position.set(x, 2.3 + tall, z); group.add(t);
    const p = panel(id, color); p.scale.setScalar(0.4); p.position.set(x, 0.62, z + 3.4); p.rotation.x = -1.1; group.add(p); // a plaque on the stage
  });
  // each statue turns slowly to and fro on its pedestal, so its round 3D shape shows
  ticks.push((t) => figures.forEach((f, i) => { f.rotation.y = f.userData.full ? t * 0.3 : Math.sin(t * 0.35 + i * 2.1) * 0.5; })); // one with a back view turns all the way round
}

export function buildSkyport() {
  const at = site(), { group, walls, put, ticks, picks } = at;
  const r = chance(2024);
  const white = matte(0xeef2f6, 0.3, 0.35), steel = matte(0xc8ced6, 0.32, 0.75), deck = matte(0x232a36, 0.32, 0.6);
  const cyan = lamp(0x7fe8ff, 0.8, 2.6), amber = lamp(0xffb347, 0.7, 2.4);

  // ---------- the ground: a sea of pale concrete with lines of light, the runway and the meadows beyond ----------
  const height = (x, z) => { const d = Math.hypot(x, z * 1.3); return soft(d, 1250, 1900) * (rough(x * 0.0021, z * 0.0021) * 190 + 20); };
  const paving = groundMaterial('skyport', `
    void paint(vec3 at, inout vec3 col, inout float rough, inout vec3 glow){
      vec2 p = at.xz; float r = length(p), a = atan(p.x, p.y), grain = gGrain(p);
      vec3 grass = mix(vec3(0.06, 0.12, 0.04), vec3(0.16, 0.24, 0.07), grain) * (0.85 + 0.3 * col);
      vec2 s = gSlab(p, vec2(9.0, 9.0));
      vec3 c = vec3(0.3, 0.33, 0.37) * (0.88 + 0.18 * s.y) * (1.0 - 0.3 * s.x) * (0.94 + 0.08 * grain); float cr = 0.78;
      vec3 gl = vec3(0.0);
      // guide circles and spokes of light, with pulses running round them
      float rings = max(max(gBand(r - 150.0, 0.35), gBand(r - 315.0, 0.35)), gBand(r - 470.0, 0.35));
      float sp = mod(a + 0.3927, 0.7854) - 0.3927;
      float spokes = gBand(r * sin(sp), 0.3) * step(150.0, r) * step(r, 470.0) * step(abs(a), 2.9);
      float lines = max(rings, spokes);
      c = mix(c, vec3(0.5, 0.85, 1.0), lines * 0.8); cr = mix(cr, 0.3, lines);
      gl += vec3(0.2, 0.8, 1.0) * lines * (0.2 + 1.5 * uLamps);
      float pulse = pow(fract(a / 6.2831853 * 8.0 - uTime * 0.06), 10.0) + pow(fract(r / 80.0 - uTime * 0.3), 14.0) * spokes;
      gl += vec3(0.4, 0.95, 1.0) * lines * pulse * (0.8 + 2.2 * uLamps);
      // the paved areas: the field, the taxiways, the terminal apron and the hangar apron
      float field = 1.0 - smoothstep(525.0, 532.0, r);
      float tx = min(min(abs(p.x), abs(abs(p.x) - 320.0)), 1e4);
      float taxi = (1.0 - smoothstep(15.0, 16.0, tx)) * step(${RUNWAY + 30}.0, p.y) * step(p.y, -300.0);
      float term = step(470.0, p.x) * step(p.x, 790.0) * step(abs(p.y), 330.0);
      float hang = step(abs(p.x), 470.0) * step(${RUNWAY - 230}.0, p.y) * step(p.y, ${RUNWAY - 30}.0);
      float paved = max(max(field, taxi), max(term, hang));
      float tline = gBand(tx, 0.3) * taxi;
      c = mix(c, vec3(1.0, 0.86, 0.3), tline); gl += vec3(1.0, 0.8, 0.2) * tline * (0.15 + 1.4 * uLamps);
      col = mix(grass, c, paved); rough = mix(0.96, cr, paved); glow = gl * paved;
      // the runway: dark asphalt, white centre line, edges and threshold bars, and lights along both sides
      float rz = p.y - ${RUNWAY}.0, ax = abs(p.x);
      float onRun = (1.0 - smoothstep(35.0, 36.0, abs(rz))) * (1.0 - smoothstep(945.0, 950.0, ax));
      vec3 asphalt = vec3(0.06, 0.065, 0.075) * (0.85 + 0.3 * grain);
      float centre = gBand(rz, 0.6) * step(0.5, fract(p.x / 36.0));
      float edges = gBand(abs(rz) - 31.0, 0.7);
      float bars = step(860.0, ax) * step(ax, 910.0) * gBand((fract(rz / 5.0) - 0.5) * 5.0, 1.0) * step(abs(rz), 28.0);
      float mark = max(max(centre, edges), bars);
      vec3 run = mix(asphalt, vec3(0.92), mark);
      vec2 q = vec2(mod(p.x, 30.0) - 15.0, abs(rz) - 34.0);
      float lights = (1.0 - smoothstep(0.3, 0.65, length(q))) * step(ax, 950.0);
      col = mix(col, run, onRun); rough = mix(rough, 0.9, onRun); glow = mix(glow, vec3(0.0), onRun);
      glow += vec3(1.0, 0.93, 0.78) * lights * (0.6 + 4.0 * uLamps);
      // approach lights at both ends that race in towards the runway
      vec2 q2 = vec2(mod(ax, 15.0) - 7.5, rz);
      float app = (1.0 - smoothstep(0.35, 0.8, length(q2))) * step(950.0, ax) * step(ax, 1160.0);
      float run_ = pow(fract(uTime * 0.7 + ax / 210.0), 10.0);
      glow += vec3(1.0, 0.95, 0.85) * app * (0.25 + 3.0 * run_) * (0.4 + 2.0 * uLamps);
    }`, true);
  terrain(group, paving, height, (x, z, y, c) => { c.setScalar(0.85 + 0.3 * rough(x * 0.01, z * 0.01)); }, 5200, 300);

  // ---------- the great pads round the plaza: one of every kind ----------
  const craft = [];
  const park = (id, x, z, { size = 1, y = 6, pad = 16, color = 0x7fe8ff, label = true, info = true, turn = 0 } = {}) => {
    const holder = new THREE.Group(); holder.position.set(x, y, z);
    const model = MODELS[id](); model.scale.setScalar(size); model.rotation.y = turn; holder.add(model);
    const box = new THREE.Box3().setFromObject(model), reach = box.getSize(V(0, 0, 0)).length() * 0.55 + 2;
    const hit = tapArea(id, reach); holder.add(hit); picks.push(hit);
    if (label) { const t = tag(tagText(id), 1.05); t.position.y = box.max.y + 3; holder.add(t); }
    group.add(holder);
    if (pad > 1) addPad(x, z, pad, color);
    if (info) { // a glass panel at the edge of the pad, facing the plaza
      const p = panel(id, color), toC = Math.atan2(-x, -z), d = pad + 5;
      p.scale.setScalar(1.5); p.position.set(x + Math.sin(toC) * d, 8.5, z + Math.cos(toC) * d); p.rotation.y = toC; group.add(p);
      put.add(shapes().needle, white, p.position.x, 0, p.position.z, 0.7, 4.3, 0.7);
    }
    const c = { id, g: holder, model, home: V(x, y, z), y }; craft.push(c);
    return c;
  };
  // the pad itself
  function addPad(x, z, pad, color) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(pad, pad * 1.04, 0.36, 72), deck); base.position.set(x, 0.18, z); base.receiveShadow = true; group.add(base);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 72), padShader(color, r()));
    disc.rotation.x = -Math.PI / 2; disc.scale.set(pad, pad, 1); disc.position.set(x, 0.4, z); group.add(disc);
    const rimLight = new THREE.Mesh(new THREE.TorusGeometry(pad * 1.02, 0.14, 6, 96).rotateX(Math.PI / 2), lamp(color, 0.9, 2.8)); rimLight.position.set(x, 0.38, z); group.add(rimLight);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(pad * 0.8, pad * 0.86, 60, 48, 1, true).translate(0, 30, 0), beamShader(color)); beam.position.set(x, 0.4, z); group.add(beam);
    walls.round(x, z, Math.min(pad * 0.55, 9));
  }
  const colors = [0x7fe8ff, 0xa98cff, 0x6fffc8, 0xffc46a, 0xff8ab0, 0x8ab8ff, 0xffe27a, 0x7fe8ff, 0xc8a0ff, 0xff9a6a];
  // drawn larger than life, so each one is a landmark you can see from across the field
  const great = [
    ['tictac', { size: 3, y: 14, pad: 32 }], ['saucer', { size: 3.6, y: 10, pad: 32 }], ['adamski', { size: 3.8, y: 4.2, pad: 26 }],
    ['cube', { size: 4, y: 16, pad: 24 }], ['gimbal', { size: 3.4, y: 16, pad: 30 }], ['triangle', { size: 1.75, y: 16, pad: 46 }],
    ['rendlesham', { size: 4.4, y: 0.45, pad: 20 }], ['gofast', { size: 6, y: 10, pad: 18 }], ['arnold', { size: 2.3, y: 10, pad: 30 }], ['foo', { size: 4.6, y: 13, pad: 22 }],
  ];
  great.forEach(([id, o], i) => {
    const a = (28 + (i / (great.length - 1)) * 304) * Math.PI / 180, x = Math.sin(a) * R1, z = Math.cos(a) * R1;
    const c = park(id, x, z, { ...o, color: colors[i], turn: a });
    if (id === 'arnold') { // a little flight of three, stacked as if skipping across water
      for (const [dx, dy, dz] of [[-16, 9, 11], [16, 18, -11]]) { const m = MODELS.arnold(); m.scale.setScalar(2.3); m.position.set(dx, dy, dz); c.g.add(m); }
    }
  });

  // ---------- the parking ring: more of each kind, some of which fly ----------
  const kinds = ['tictac', 'saucer', 'adamski', 'cube', 'tictac', 'gofast', 'saucer', 'gimbal', 'adamski'];
  const sizes = { tictac: [2, 10, 22], saucer: [2.3, 7, 21], adamski: [2.4, 2.7, 17], cube: [2.6, 10, 16], gofast: [4, 7, 13], gimbal: [2.2, 11, 20] };
  const fliers = [];
  const n2 = SMALL ? 12 : 18;
  for (let i = 0; i < n2; i++) {
    const a = (22 + (i / (n2 - 1)) * 316) * Math.PI / 180, x = Math.sin(a) * R2, z = Math.cos(a) * R2, id = kinds[i % kinds.length];
    const [size, y, pad] = sizes[id];
    const c = park(id, x, z, { size, y, pad, color: colors[(i + 3) % colors.length], label: false, info: false, turn: a + r() });
    if (i % 3 === 1) fliers.push({ c, a, phase: i * 13.7 });
  }

  // ---------- the plaza: a hologram of the Earth over a white pylon, and the name of the port ----------
  put.add(shapes().needle, white, 0, 0, 0, 10, 34, 10);
  const globe = new THREE.Group(); globe.position.y = 50; group.add(globe);
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(15, 3)), new THREE.LineBasicMaterial({ color: new THREE.Color(0.5, 1.6, 2.2), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const core = new THREE.Mesh(new THREE.SphereGeometry(13.6, 48, 32), new THREE.MeshBasicMaterial({ color: 0x2a7fd0, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
  globe.add(wire, core); halo(globe, 0, 0, 0, 70, 0x7fe8ff, 0.5);
  const rings = [22, 27, 33].map((rad, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.35, 8, 160), i === 1 ? amber : cyan); globe.add(m); return m; });
  const title = sign('SKYPORT', 'UFOs reported on Earth · tap a craft to read its story', 90);
  title.position.set(0, 92, 0); group.add(title);
  walls.round(0, 0, 8);

  // ---------- a glass skyway on pillars, circling between the two rings of pads ----------
  const SKY = 315, deckMat = new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide });
  const skyDeck = new THREE.Mesh(new THREE.RingGeometry(SKY - 6, SKY + 6, 256, 1).rotateX(-Math.PI / 2), deckMat); skyDeck.position.y = 18; skyDeck.castShadow = true; group.add(skyDeck);
  const under = new THREE.Mesh(new THREE.RingGeometry(SKY - 5, SKY + 5, 256, 1).rotateX(Math.PI / 2), lamp(0x7fe8ff, 0.25, 1.4)); under.position.y = 17.9; group.add(under);
  for (const e of [-6, 6]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(SKY + e, 0.16, 6, 360).rotateX(Math.PI / 2), cyan); rail.position.y = 19.4; group.add(rail);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(SKY + e, SKY + e, 1.4, 256, 1, true), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, metalness: 0.9, roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    glass.position.y = 18.7; group.add(glass);
  }
  for (let i = 0; i < 40; i++) { const a = ((i + 0.5) / 40) * TAU, x = Math.sin(a) * SKY, z = Math.cos(a) * SKY; put.add(shapes().taper, white, x, 0, z, 2.6, 18, 2.6); walls.round(x, z, 1.8); }
  // tall pylons of light round the edge of the field
  const pylons = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, x = Math.sin(a) * 545, z = Math.cos(a) * 545;
    if (Math.abs(z - RUNWAY) < 60) continue;
    put.add(shapes().needle, white, x, 0, z, 3.2, 74, 3.2); walls.round(x, z, 2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.3, 6, 32).rotateX(Math.PI / 2), i % 2 ? amber : cyan); ring.position.set(x, 52, z); group.add(ring);
    pylons.push(halo(group, x, 74, z, 26, i % 2 ? 0xffc46a : 0x7fe8ff, 0.8));
  }
  // the skyline of the port city all round the field
  const looks = ['glass', 'night', 'glass', 'ivory'], forms = ['twist', 'bullet', 'taper', 'oval', 'round'];
  for (let i = 0; i < (SMALL ? 26 : 44); i++) {
    const a = r() * TAU, d = 960 + r() * 260, x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (Math.abs(z - RUNWAY) < 140 && Math.abs(x) > 700) continue; // keep the approach clear
    const w = 34 + r() * 30, h = 110 + r() * 260;
    at.build(forms[i % forms.length], looks[i % looks.length], x, z, w, h, w, { turn: r() * TAU });
  }

  // ---------- the terminal: a long glass hall under a sweeping white roof, with gates ----------
  const TX = 650;
  at.build('oval', 'glass', TX, 0, 110, 44, 560);
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 24), steel); roof.scale.set(84, 9, 340); roof.position.set(TX, 45, 0); roof.castShadow = true; group.add(roof);
  const eave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 160).rotateX(Math.PI / 2), cyan); eave.scale.set(84, 1, 340); eave.position.set(TX, 45, 0); group.add(eave);
  dome(group, TX, 50, 0, 52, 0xbfe6ff, 0.55);
  at.build('twist', 'glass', TX + 110, -230, 44, 190, 44);
  at.build('twist', 'glass', TX + 110, 230, 44, 160, 44);
  at.build('bullet', 'night', TX + 150, 0, 40, 140, 40);
  const gates = ['C-13', 'C-15', 'C-17', 'C-19', 'C-21'];
  gates.forEach((name, i) => {
    const z = -200 + i * 100;
    at.build('block', 'glass', TX - 88, z, 70, 14, 18);
    const s = sign(name, 'GATE', 20, '#ffc46a'); s.position.set(TX - 124, 20, z); s.rotation.y = -Math.PI / 2; group.add(s);
  });
  // the O'Hare disc hovers low over gate C-17, as the staff described
  park('ohare', TX - 128, 0, { size: 2.6, y: 40, pad: 0.01, info: false });

  // ---------- the control tower ----------
  const CT = V(-600, 0, 150);
  at.build('taper', 'glass', CT.x, CT.z, 24, 124, 24);
  at.build('round', 'glass', CT.x, CT.z, 42, 12, 42, { y: 120, solid: false });
  put.add(shapes().mound, white, CT.x, 132, CT.z, 46, 7, 46);
  put.add(shapes().needle, white, CT.x, 138, CT.z, 3, 46, 3);
  const towerRings = [30, 37].map((rad, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.45, 8, 120), i ? cyan : amber); m.position.set(CT.x, 150, CT.z); group.add(m); return m; });
  const dish = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 12, 0, TAU, 0, 0.9).rotateX(Math.PI / 2), matte(0xf4f6f8, 0.3, 0.4)); dish.material.side = THREE.DoubleSide;
  const radar = new THREE.Group(); radar.position.set(CT.x, 141, CT.z); dish.position.set(0, 4, 2); radar.add(dish); group.add(radar);
  halo(group, CT.x, 186, CT.z, 14, 0xff3a2a, 0.9);

  // ---------- the hangars beyond the runway, doors open and lit ----------
  const arch = new THREE.CylinderGeometry(40, 40, 92, 48, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
  const back = new THREE.CircleGeometry(40, 48, 0, Math.PI);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xd6dce4, roughness: 0.34, metalness: 0.7, side: THREE.DoubleSide });
  [[-300, 'triangle', 0.95, 12], [0, 'saucer', 2.6, 7], [300, 'adamski', 2.6, 2.6]].forEach(([x, id, size, y]) => {
    const z = RUNWAY - 140;
    const h = new THREE.Mesh(arch, shellMat); h.position.set(x, 0, z); h.castShadow = true; h.receiveShadow = true; group.add(h);
    const b = new THREE.Mesh(back, shellMat); b.position.set(x, 0, z - 46); group.add(b);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(40, 0.7, 8, 64, Math.PI), cyan); frame.position.set(x, 0, z + 46); group.add(frame);
    for (let k = 0; k < 4; k++) { const strip = new THREE.Mesh(new THREE.TorusGeometry(38.6, 0.25, 6, 64, Math.PI), lamp(0xeaf6ff, 1.2, 2.6)); strip.position.set(x, 0, z - 30 + k * 20); group.add(strip); }
    walls.box(x, z, 41, 47, 0);
    park(id, x, z + 4, { size, y, pad: 22, color: 0x7fe8ff, info: false });
  });

  // ---------- in the sky and over the meadows ----------
  const pho = park('phoenix', 200, -200, { size: 1.5, y: 330, pad: 0.01, info: false });
  const hes = park('hessdalen', -760, 360, { size: 1.4, y: 30, pad: 0.01, info: false });
  // a Tic Tac that patrols the runway, darting from spot to spot
  const tic = park('tictac', 0, RUNWAY, { size: 1.6, y: 40, pad: 0.01, info: false });
  const ticSpots = [V(-600, 40, RUNWAY), V(-150, 70, RUNWAY + 60), V(380, 34, RUNWAY - 40), V(800, 60, RUNWAY), V(200, 90, RUNWAY + 120)];

  // ---------- life: trains, air cabs and people ----------
  ticks.push(maglev(group, put, { r: 495, y: 16, trains: 2, color: 0x7fe8ff }));
  ticks.push(traffic(group, [{ ring: [0, 0, 720], y: 130, n: 22, speed: 42, size: 1.2 }, { ring: [0, 0, 560], y: 72, n: 14, speed: -30 }], 0x7fe8ff));
  const strollers = [];
  for (let i = 0; i < 46; i++) {
    const rad = [120, 175, 300, 340, 450][i % 5], a = r() * TAU, b = a + (10 + r() * 20) / rad;
    strollers.push([Math.sin(a) * rad, Math.cos(a) * rad, Math.sin(b) * rad, Math.cos(b) * rad, 0.05]);
  }
  for (let i = 0; i < 8; i++) { const x = (i % 2 ? 1 : -1) * (3 + r() * 5), z = 300 - r() * 60; strollers.push([x, z, x + (r() - 0.5) * 3, z - 20 - r() * 30, 0.05]); }
  // the crash stories, under a glass dome beside the plaza, with guards round it
  const EX = V(-105, 0, 55);
  crashExhibit(group, put, picks, ticks, EX.x, EX.z);
  aliens(group, picks, ticks, -52, 112);
  group.userData.keepOut = [[EX.x, EX.z, 33], [0, 0, 10], [-52, 112, 15]];
  // patrols, and two guards standing at every great pad, facing the plaza
  const posts = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, x = EX.x + Math.sin(a) * 33, z = EX.z + Math.cos(a) * 33; posts.push([x, z, x + Math.sin(a), z + Math.cos(a), 0.05, 1]); }
  for (const c of craft.slice(0, great.length)) {
    const toC = Math.atan2(-c.home.x, -c.home.z), pad = great.find(([id]) => id === c.id)[1].pad + 9;
    for (const side of [-1, 1]) {
      const a = toC + side * 0.42, x = c.home.x + Math.sin(a) * pad, z = c.home.z + Math.cos(a) * pad;
      posts.push([x, z, x + Math.sin(toC), z + Math.cos(toC), 0.05, 1]);
    }
  }
  // a line of guards at attention on each side of the way in
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) { const x = side * 11, z = 270 - i * 14; posts.push([x, z, x - side, z, 0.05, 1]); }
  ticks.push(people(group, [...strollers, ...posts], ['guard', 'guard2', 'officer'], [0.5, 0.32, 0.18]));

  // ---------- motion ----------
  ticks.push((t) => {
    for (const c of craft) c.model.userData.anim?.(t);
    // the great pads: each craft hovers and turns in its own way
    for (const c of craft) {
      if (c === tic || c === pho || c === hes || fliers.some((f) => f.c === c)) continue;
      const k = c.home.x * 0.013 + c.home.z * 0.007;
      c.g.position.y = c.y + (c.y > 1.5 ? Math.sin(t * 0.8 + k) * 0.6 : 0);
      if (c.id === 'saucer' || c.id === 'gimbal' || c.id === 'adamski' || c.id === 'ohare') c.g.rotation.y = t * 0.18 + k;
      if (c.id === 'gimbal') c.model.rotation.z = Math.sin(t * 0.3 + k) * 0.7;
      if (c.id === 'tictac') c.g.rotation.y = Math.sin(t * 0.2 + k) * 0.6;
      if (c.id === 'triangle') c.g.rotation.y = t * 0.04;
    }
    // the fliers lift off, circle the field high up, then come back down to their pads
    for (const f of fliers) {
      const { c, a } = f, u = ((t + f.phase) % 70) / 70, up = 90, o = (ang) => V(Math.sin(ang) * 640, 120 + Math.sin(ang * 3) * 10, Math.cos(ang) * 640);
      const hover = V(c.home.x, c.y, c.home.z), lift = V(c.home.x, up, c.home.z);
      let pos;
      if (u < 0.1) pos = hover.clone().lerp(lift, smooth(u / 0.1));
      else if (u < 0.2) pos = lift.clone().lerp(o(a), smooth((u - 0.1) / 0.1));
      else if (u < 0.8) pos = o(a + ((u - 0.2) / 0.6) * TAU);
      else if (u < 0.9) pos = o(a).lerp(lift, smooth((u - 0.8) / 0.1));
      else pos = lift.clone().lerp(hover, smooth((u - 0.9) / 0.1));
      c.g.position.copy(pos).add(V(0, Math.sin(t * 0.8 + a) * 0.5, 0));
      c.g.rotation.y = t * 0.3 + a;
    }
    // the patrolling Tic Tac: still, then gone in a blink
    const hop = 6.5, k = Math.floor(t / hop), f = (t % hop) / hop;
    tic.g.position.lerpVectors(ticSpots[k % ticSpots.length], ticSpots[(k + 1) % ticSpots.length], smooth((f - 0.9) / 0.04)).add(V(0, Math.sin(t * 2.1) * 0.5, 0));
    tic.g.rotation.y = Math.sin(t * 0.3) * 1.2;
    // the Phoenix V drifts across the whole sky
    pho.g.position.set(Math.sin(t * 0.01) * 700, 330, -200 + Math.cos(t * 0.013) * 200); pho.g.rotation.y = 0.4;
    // the plaza hologram, the tower's rings and radar
    globe.rotation.y = t * 0.12; wire.rotation.x = Math.sin(t * 0.1) * 0.1;
    rings.forEach((m, i) => m.rotation.set(Math.sin(t * 0.3 + i) * 1.2, t * (0.2 + i * 0.07) * (i % 2 ? -1 : 1), Math.cos(t * 0.25 + i * 2) * 0.6));
    towerRings.forEach((m, i) => m.rotation.set(Math.PI / 2 + Math.sin(t * 0.4 + i) * 0.25, 0, t * (i ? -0.3 : 0.4)));
    radar.rotation.y = t * 0.9;
    title.rotation.y = Math.sin(t * 0.1) * 0.25;
    pylons.forEach((h, i) => { h.material.opacity = 0.55 + 0.3 * Math.sin(t * 1.5 + i * 0.8); });
  });

  return at.done({
    limit: 1150, fog: [700, 3600],
    arrive: { x: 0, z: 300, yaw: 0, pitch: 0.12 },
    floor: (x, z) => height(x, z),
    blocked: (x, z) => walls.hit(x, z),
  });
}
