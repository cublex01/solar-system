// "Unexplained skies": the most famous unidentified craft reported on Earth, flying over the capital as a gallery.
// Each is shaped, coloured and moved as the witnesses described it (see data/ufos.js for the stories); tap one to
// read what was seen and what is known. Nibiru is imaginary, and none of these has been shown to be an alien craft.
import * as THREE from 'three';
import { city, halo, TAU, V, SMALL } from './kit.js';
import { UFOS } from '../../data/ufos.js';

const smooth = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };
const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });

// polished, painted and glassy surfaces that mirror the sky (the scene has an environment map)
const MAT = {
  white: () => new THREE.MeshPhysicalMaterial({ color: 0xf3f5f7, roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06 }),
  seam: () => new THREE.MeshStandardMaterial({ color: 0xa9aeb5, roughness: 0.4, metalness: 0.3 }),
  chrome: () => new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.14, metalness: 1 }),
  alu: () => new THREE.MeshStandardMaterial({ color: 0xd4d8dc, roughness: 0.38, metalness: 0.7 }),
  gunmetal: () => new THREE.MeshStandardMaterial({ color: 0x33373e, roughness: 0.42, metalness: 0.75 }),
  matteBlack: () => new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.62, metalness: 0.25 }),
  blackGlass: () => new THREE.MeshPhysicalMaterial({ color: 0x040507, roughness: 0.04, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 }),
};
// a clear shell, seen mostly at its edges, like a soap bubble or a glass ball
function shell(color, strength = 0.8, additive = false) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: strength }, uTime: city.uTime },
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uColor; uniform float uK, uTime; varying vec3 vN, vV;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), vV)), 2.4);
        float spec = pow(max(dot(reflect(-vV, normalize(vN)), normalize(vec3(0.4, 0.8, 0.3))), 0.0), 60.0);
        gl_FragColor = vec4(uColor * (0.6 + 0.8 * f) + spec, clamp(0.06 + f * uK + spec, 0.0, 1.0)); }`,
  });
}
// a name that floats under each craft, the same size on screen at any distance
export function tag(text, size = 1) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 512; c.height = 96;
  x.font = '600 44px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const w = Math.min(500, x.measureText(text).width + 50);
  x.fillStyle = 'rgba(8, 10, 22, 0.62)'; x.beginPath(); x.roundRect(256 - w / 2, 14, w, 68, 34); x.fill();
  x.fillStyle = '#eef2ff'; x.fillText(text, 256, 49);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, sizeAttenuation: false }));
  s.scale.set(0.2 * size, 0.0375 * size, 1); s.renderOrder = 10;
  return s;
}

// ---------- the craft ----------
function ticTac() {
  const g = new THREE.Group();
  const body = new THREE.CapsuleGeometry(2.55, 7.1, 16, 40).rotateZ(Math.PI / 2); // 12.2 m long
  const hull = new THREE.Mesh(body, MAT.white()); hull.castShadow = true;
  const seam = new THREE.Mesh(body.clone().scale(1.006, 0.012, 1.006), MAT.seam()); // the line along its middle
  g.add(hull, seam);
  // pilots saw it white, so after dusk it keeps a faint pale sheen instead of going dark
  g.userData.anim = () => hull.material.emissive.setScalar(0.34 * city.uLamps.value);
  return g;
}
function cubeInSphere() {
  const g = new THREE.Group();
  const cube = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 2.1), MAT.gunmetal());
  const ball = new THREE.Mesh(new THREE.SphereGeometry(2.6, 48, 32), shell(0xcfe6ff, 0.75));
  ball.renderOrder = 3;
  g.add(cube, ball);
  g.userData.anim = (t) => cube.rotation.set(t * 0.21, t * 0.33, t * 0.17); // it turns slowly inside its shell
  return g;
}
function gimbal() {
  const g = new THREE.Group();
  const prof = [[0, -0.75], [1.4, -0.62], [3.4, -0.26], [4.3, 0], [3.5, 0.24], [1.8, 0.6], [1.1, 1.15], [0, 1.3]].map(([r, y]) => new THREE.Vector2(r, y));
  const lens = new THREE.LatheGeometry(prof, 48);
  const disc = new THREE.Mesh(lens, MAT.gunmetal()); disc.castShadow = true;
  const aura = new THREE.Mesh(lens.clone().scale(1.32, 1.7, 1.32), shell(0xd8eaff, 0.9, true)); // the glow seen in infrared
  aura.renderOrder = 3;
  g.add(disc, aura);
  g.userData.anim = () => {};
  return g;
}
function goFast() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.8, 24, 16).scale(1, 0.85, 1), MAT.gunmetal()));
  g.userData.anim = () => {};
  return g;
}
function saucer() {
  const g = new THREE.Group();
  const prof = [[0, 0], [3.6, 0.02], [4.55, 0.14], [4.6, 0.3], [3.4, 0.78], [1.6, 1.22], [1.05, 1.5], [0, 1.58]].map(([r, y]) => new THREE.Vector2(r, y));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), MAT.alu()); hull.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.55, 0.09, 8, 80).rotateX(Math.PI / 2).translate(0, 0.22, 0), MAT.chrome());
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.3, 8).translate(0, 0.65, 0), MAT.alu()); // the little post on top
  mast.position.set(0.55, 1.5, -0.2); mast.rotation.z = -0.32;
  g.add(hull, rim, mast);
  g.userData.anim = () => {};
  return g;
}
function crescent() {
  const s = new THREE.Shape(), R = 7.5;
  s.absarc(0, 0, R, Math.PI * 0.12, Math.PI * 0.88, false);                 // the leading edge
  s.lineTo(-R * 0.52, R * 0.26);                                             // the trailing wings
  s.lineTo(-0.9, R * 0.62); s.lineTo(0, R * 0.36); s.lineTo(0.9, R * 0.62);  // the small point at the back
  s.lineTo(R * 0.52, R * 0.26);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.3, bevelSegments: 3, curveSegments: 40 });
  geo.center(); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, MAT.chrome()); m.castShadow = true;
  const g = new THREE.Group(); g.add(m);
  return g;
}
function triangle() {
  const g = new THREE.Group(), side = 34, r = side / Math.sqrt(3);
  const s = new THREE.Shape();
  for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * TAU / 3; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 1.4, bevelSegments: 4 });
  geo.center(); geo.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(geo, MAT.matteBlack()));
  const lights = [];
  for (let i = 0; i < 3; i++) { // a white light under each corner
    const a = Math.PI / 2 + i * TAU / 3, x = Math.cos(a) * (r - 2.6), z = -Math.sin(a) * (r - 2.6);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), glow(0xffffff, 3));
    b.position.set(x, -1.6, z); g.add(b); lights.push(halo(g, x, -1.8, z, 9, 0xeaf2ff, 0.85));
  }
  const red = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), glow(0xff2a1a, 3)); red.position.y = -1.8; g.add(red);
  const glowRed = halo(g, 0, -2, 0, 12, 0xff3020, 0.8);
  g.userData.anim = (t) => { glowRed.material.opacity = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2.4)); };
  return g;
}
function phoenixV() {
  const g = new THREE.Group(), w = 150;
  const pts = [[-w / 2, -w * 0.42], [-w / 4, -w * 0.21], [0, 0], [w / 4, -w * 0.21], [w / 2, -w * 0.42]];
  const lights = pts.map(([x, z]) => {
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), glow(0xffb347, 2.6)); core.position.set(x, 0, z); g.add(core);
    return halo(g, x, 0, z, 22, 0xffa63c, 0.85);
  });
  // a dark chevron some witnesses said blotted out the stars between the lights
  const s = new THREE.Shape(); s.moveTo(0, 6); s.lineTo(w / 2 + 6, -w * 0.42); s.lineTo(w / 2 - 10, -w * 0.42 - 8); s.lineTo(0, -16); s.lineTo(-w / 2 + 10, -w * 0.42 - 8); s.lineTo(-w / 2 - 6, -w * 0.42); s.closePath();
  const body = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
  body.position.y = 1.5; g.add(body);
  g.userData.anim = (t) => lights.forEach((h, i) => { h.material.opacity = 0.7 + 0.15 * Math.sin(t * 0.7 + i); });
  return g;
}
function fooFighters() {
  const g = new THREE.Group();
  const balls = [0, 1, 2].map((i) => {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), glow(0xffb070, 3)));
    b.userData.h = halo(b, 0, 0, 0, 5, 0xff7a2a, 0.9);
    g.add(b);
    return b;
  });
  g.userData.anim = (t) => balls.forEach((b, i) => {
    const a = t * 0.9 + i * TAU / 3;
    b.position.set(Math.cos(a) * 2.6, Math.sin(t * 1.3 + i) * 0.8, Math.sin(a) * 2.6);
    b.userData.h.material.opacity = 0.65 + 0.3 * Math.sin(t * 5 + i * 2);
  });
  return g;
}
function rendlesham() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.2, 3, 1).translate(0, 1.1, 0), MAT.blackGlass()); body.castShadow = true;
  // a band of symbols round its lower edge, as Penniston described
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
  x.strokeStyle = '#9fb6ff'; x.lineWidth = 3;
  for (let i = 0; i < 14; i++) { const px = 18 + i * 35; x.beginPath(); x.arc(px, 32, 9, 0, Math.PI * (1 + (i % 3) * 0.3)); x.moveTo(px - 10, 48); x.lineTo(px + 10, 16 + (i % 2) * 8); x.stroke(); }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.62, 0.36, 3, 1, true).translate(0, 0.42, 0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), glow(0xff3a2a, 3)); top.position.y = 2.25;
  g.add(body, band, top);
  halo(g, 0, 2.25, 0, 2.2, 0xff4030, 0.8);
  const blues = [0, 1, 2].map((i) => { const a = i * TAU / 3 + Math.PI / 6; return halo(g, Math.cos(a) * 1.25, 0.15, Math.sin(a) * 1.25, 1.6, 0x6aa8ff, 0.9); });
  halo(g, 0, 0.05, 0, 6, 0xbfd4ff, 0.45);
  g.userData.anim = (t) => blues.forEach((h, i) => { h.material.opacity = 0.5 + 0.45 * Math.max(0, Math.sin(t * 3 - i * 2.1)); });
  return g;
}
// George Adamski's "scout ship" of 1952: a bell with a row of portholes, a flange and three balls underneath
function adamski() {
  const g = new THREE.Group();
  const prof = [[0, 0.2], [2.6, 0.2], [4.3, 0.05], [4.5, 0.35], [2.7, 0.9], [2.35, 1.0], [2.3, 2.15], [1.9, 2.3], [1.75, 2.5], [1.05, 3.1], [0, 3.3]].map(([r, y]) => new THREE.Vector2(r, y));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), MAT.chrome()); hull.castShadow = true;
  const ports = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 14, 10).scale(0.5, 1, 1), MAT.blackGlass(), 8);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ports.setMatrixAt(i, m.makeRotationY(-a).setPosition(Math.cos(a) * 2.3, 1.6, Math.sin(a) * 2.3)); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 8, 40).rotateX(Math.PI / 2).translate(0, 3.15, 0), MAT.chrome());
  g.add(hull, ports, ring);
  for (let i = 0; i < 3; i++) { // the three balls it was said to land on
    const a = (i / 3) * TAU, b = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), MAT.white());
    b.position.set(Math.cos(a) * 1.55, -0.38, Math.sin(a) * 1.55); g.add(b);
  }
  g.userData.anim = () => {};
  return g;
}
// the O'Hare airport disc of 2006: dark grey, metallic-looking, round and flat
function ohare() {
  const g = new THREE.Group();
  const prof = [[0, -0.5], [2.4, -0.42], [3.4, -0.12], [3.55, 0.05], [3.2, 0.32], [1.9, 0.62], [0, 0.72]].map(([r, y]) => new THREE.Vector2(r, y));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(prof, 56), new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.34, metalness: 0.8 }));
  hull.castShadow = true; g.add(hull);
  return g;
}
// the Hessdalen lights of Norway: floating balls of white, yellow or red light
function hessdalen() {
  const g = new THREE.Group(), cols = [0xffffff, 0xffe27a, 0xff6a4a, 0xfff2c8, 0xbfe0ff];
  const balls = cols.map((c, i) => {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), glow(c, 2.6)));
    b.userData.h = halo(b, 0, 0, 0, 11, c, 0.9);
    g.add(b);
    return b;
  });
  g.userData.anim = (t) => balls.forEach((b, i) => {
    b.position.set(Math.sin(t * 0.11 + i * 1.7) * 26, Math.sin(t * 0.23 + i) * 6 + i * 3, Math.cos(t * 0.08 + i * 2.3) * 22);
    b.userData.h.material.opacity = 0.55 + 0.35 * Math.sin(t * (0.6 + i * 0.25) + i);
  });
  return g;
}
// Arnold's crescents fly as a chain; on their own, each is one shiny crescent
function arnoldOne() { const g = crescent(); g.userData.anim = () => {}; return g; }

// every kind, so the Skyport can park them too
export const MODELS = { tictac: ticTac, cube: cubeInSphere, gimbal, gofast: goFast, saucer, triangle, phoenix: phoenixV, foo: fooFighters, rendlesham, arnold: arnoldOne, adamski, ohare, hessdalen };
// an invisible ball round a craft, so a tap anywhere near it opens its story
export function tapArea(id, radius) {
  const hit = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.userData = { ufo: id, reach: 720 };
  return hit;
}
export const tagText = (id) => `${UFOS[id].name} · ${UFOS[id].when.replace(/^.*(\d{4}).*$/, '$1')}`;

// ---------- where each flies over the capital, and how ----------
// The craft are drawn larger than life here (size) so they read clearly from the streets.
export function buildUfos(at) {
  const { group, ticks, picks } = at;
  const craft = [];
  const add = (id, g, radius, size, x, y, z, label = 'below') => {
    const c = { id, g, home: V(x, y, z) };
    const holder = new THREE.Group(); holder.position.set(x, y, z);
    g.scale.setScalar(size); holder.add(g);
    const hit = tapArea(id, radius); holder.add(hit); picks.push(hit);
    const t = tag(tagText(id)); t.position.y = label === 'below' ? -radius - 1.5 : radius + 1.5; holder.add(t);
    group.add(holder);
    c.g = holder; c.model = g; c.hit = hit; c.tag = t; craft.push(c);
    return c;
  };

  const tic = add('tictac', ticTac(), 15, 2.1, -58, 40, 118);
  const cube = add('cube', cubeInSphere(), 9, 3, 66, 26, 150);
  const gim = add('gimbal', gimbal(), 14, 2.5, -112, 68, 40);
  const gof = add('gofast', goFast(), 7, 4, 0, 20, 64);
  const sau = add('saucer', saucer(), 13, 2.5, 112, 52, 70);
  const tri = add('triangle', triangle(), 30, 1.4, -150, 100, -30);
  const pho = add('phoenix', phoenixV(), 100, 1.3, 60, 240, -330);
  const foo = add('foo', fooFighters(), 9, 2.4, 0, 30, 200);
  const ren = add('rendlesham', rendlesham(), 6, 2.5, -126, 0, 62, 'above');
  const chain = [];
  for (let i = 0; i < (SMALL ? 5 : 9); i++) { const m = crescent(); m.scale.setScalar(2); chain.push(m); } // Arnold's nine, in a long chain
  const arn = add('arnold', new THREE.Group(), 70, 1, 0, 150, 0);
  chain.forEach((m) => arn.model.add(m));

  // the Tic Tac hovers and wobbles, then darts to a new spot in a blink and stops dead
  const ticSpots = [V(-58, 40, 118), V(-20, 62, 150), V(-96, 34, 96), V(-40, 52, 70), V(-80, 46, 150)];
  ticks.push((t) => {
    for (const c of craft) c.model.userData.anim?.(t);
    const hop = 7.5, k = Math.floor(t / hop), f = (t % hop) / hop;
    const from = ticSpots[k % ticSpots.length], to = ticSpots[(k + 1) % ticSpots.length], dash = smooth((f - 0.9) / 0.045);
    tic.g.position.lerpVectors(from, to, dash).add(V(Math.sin(t * 1.7) * 0.4, Math.sin(t * 2.3) * 0.5, Math.cos(t * 1.3) * 0.4));
    tic.model.rotation.set(Math.sin(t * 0.9) * 0.06, Math.sin(t * 0.21) * 0.8, Math.sin(t * 1.4) * 0.05);

    // the cube in its sphere holds still in the wind
    cube.g.position.copy(cube.home).add(V(Math.sin(t * 0.3) * 0.6, Math.sin(t * 0.8) * 0.3, 0));

    // Gimbal drifts against the wind and slowly rolls onto its side and back
    gim.g.position.copy(gim.home).add(V(Math.sin(t * 0.05) * 30, 0, 0));
    gim.model.rotation.z = Math.sin(t * 0.25) * 0.9; gim.model.rotation.y = t * 0.05;

    // GoFast drifts slowly with the wind, as AARO found
    gof.g.position.set(((t * 2.2) % 360) - 180, 20 + Math.sin(t * 0.4) * 1.2, 64);

    // the saucer glides and tips like a coin
    sau.g.position.copy(sau.home).add(V(Math.sin(t * 0.13) * 22, Math.sin(t * 0.4) * 2, Math.cos(t * 0.11) * 18));
    sau.model.rotation.set(Math.sin(t * 0.5) * 0.18, t * 0.3, Math.cos(t * 0.37) * 0.12);

    // the black triangle drifts silently
    tri.g.position.copy(tri.home).add(V(Math.sin(t * 0.03) * 40, Math.sin(t * 0.2) * 2, Math.cos(t * 0.025) * 30));
    tri.model.rotation.y = t * 0.02;

    // the Phoenix V drifts slowly and silently across the sky
    pho.g.position.copy(pho.home).add(V(Math.sin(t * 0.012) * 260, 0, 0));
    pho.model.rotation.y = 0.3;

    // the foo fighters keep pace beside whoever is watching, a little behind and above
    const eye = city.eye;
    foo.g.position.lerp(V(eye.x + 22, Math.max(eye.y, 2) + 12, eye.z + 8), 0.015);

    // the Rendlesham craft hovers just over the meadow
    ren.g.position.y = Math.sin(t * 0.9) * 0.3 + 0.3; ren.model.rotation.y = t * 0.12;

    // Arnold's chain skips through the sky in a great loop, each one flashing as it tips to the sun
    const R = 300;
    chain.forEach((m, i) => {
      const a = t * 0.045 - i * 0.06;
      m.position.set(Math.cos(a) * R, Math.sin(a * 6 + i * 0.7) * 6 + i * 3, Math.sin(a) * R - 60);
      m.rotation.set(Math.sin(t * 1.6 + i) * 0.5, -a, Math.sin(t * 1.1 + i * 0.8) * 0.35);
    });
    // its tap area and name follow the head of the chain
    arn.hit.position.copy(chain[0].position); arn.tag.position.copy(chain[0].position).add(V(0, -18, 0));
  });
  return craft;
}
