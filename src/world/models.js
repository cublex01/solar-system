// Ship, spacecraft and structure models, all drawn in code: the Nibiran fleet, the ISS, JWST, Voyager,
// the Great Ziggurat, the shipyard, ring gates and the Ark. Also the wormhole shader used by the gates and the wormhole.
import * as THREE from 'three';
import { buildShip as shipShape, craft } from './ships.js';
import { STATIONS } from './stations.js';

const sharedMats = {};
const shared = (key, make) => (sharedMats[key] ||= make());
let _emblemTex;

// a glowing winged disc, the old Mesopotamian symbol, used as the Nibirans' emblem
export function emblemTexture() {
  if (_emblemTex) return _emblemTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.translate(128, 120);
  x.lineCap = 'round';
  x.strokeStyle = 'rgba(255,236,190,1)';
  x.shadowColor = 'rgba(255,190,100,0.95)';
  x.shadowBlur = 10;
  x.lineWidth = 4;
  x.beginPath(); x.arc(0, 0, 21, 0, 6.2832); x.stroke();
  x.lineWidth = 2.5;
  x.beginPath(); x.arc(0, 0, 11, 0, 6.2832); x.stroke();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      x.lineWidth = 3.2 - i * 0.25;
      x.beginPath();
      x.moveTo(side * 24, -3 + i * 4.2);
      x.quadraticCurveTo(side * (62 + i * 6), -22 + i * 9, side * (112 - i * 3), -6 + i * 12);
      x.stroke();
    }
  }
  x.lineWidth = 3;
  for (const d of [-1, 0, 1]) { x.beginPath(); x.moveTo(d * 7, 24); x.lineTo(d * 16, 58); x.stroke(); }
  _emblemTex = new THREE.CanvasTexture(c);
  _emblemTex.colorSpace = THREE.SRGBColorSpace;
  return _emblemTex;
}

export const FLAME = { cyan: new THREE.Color(0.35, 1.1, 1.7), gold: new THREE.Color(1.7, 1.1, 0.45), violet: new THREE.Color(1.1, 0.6, 1.8) };

// Builds a ship into group g (nose toward +Z), L long. The shapes live in ships.js.
export function buildShip(g, cls, L, flame = 'cyan') {
  const out = shipShape(g, cls, L, FLAME[flame]);
  if (cls === 'cruiser') { // the flagship carries the Nibirans' emblem
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.6, 1.3, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(0.16 * L);
    em.position.set(0, 0.3 * L, -0.04 * L);
    g.add(em);
  }
  return out;
}

export function animateShip(g, t, dt) {
  const a = g.userData.anim;
  if (!a) return;
  for (const f of a.flames) f.scale.y = f.userData.base * (0.78 + 0.28 * Math.sin(t * 38 + f.userData.ph) + 0.1 * Math.sin(t * 93 + f.userData.ph * 2));
  for (const b of a.blink) b.mat.color.copy(b.base).multiplyScalar(Math.sin(t * b.rate + b.ph) > 0.55 ? 1 : 0.18);
  for (const s of a.spin) s.obj.rotation.z += s.speed * dt;
  if (a.timeU) a.timeU.value = t;
  if (a.spark) a.spark.material.opacity = 0.35 + 0.65 * Math.random();
  if (a.pulse) a.pulse.material.opacity = 0.35 + 0.15 * Math.sin(t * 2.2);
}

// spacecraft and Nibiran structures, picked by def.model
export function makeCraftModel(def) {
  const g = new THREE.Group();
  const R = def.radius;
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b25f, metalness: 0.8, roughness: 0.35, emissive: 0x3a2a0a });
  const white = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.55, emissive: 0x2a2a2a, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18305f, metalness: 0.4, roughness: 0.4, emissive: 0x0a1630 });
  const add = (geo, mat, p, rot) => {
    const m = new THREE.Mesh(geo, mat);
    if (p) m.position.set(...p);
    if (rot) m.rotation.set(...rot);
    g.add(m);
    return m;
  };
  if (def.model === 'voyager') {
    add(new THREE.SphereGeometry(R * 0.95, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.32), white, [0, 0, R * 0.4], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.7, R * 0.4, R * 0.7), gold, [0, 0, -R * 0.1]);
    add(new THREE.CylinderGeometry(R * 0.025, R * 0.025, R * 2.4, 6), white, [R * 1.0, 0, -R * 0.3], [0, 0, Math.PI / 2]);
    add(new THREE.BoxGeometry(R * 0.3, R * 0.2, R * 0.3), gold, [R * 2.1, 0, -R * 0.3]);
    add(new THREE.CylinderGeometry(R * 0.02, R * 0.02, R * 2.6, 6), white, [-R * 1.2, 0, -R * 0.2], [0, 0, Math.PI / 2]);
  } else if (def.model === 'iss') {
    add(new THREE.BoxGeometry(R * 3.4, R * 0.1, R * 0.1), white);
    for (const x of [-1.5, -0.7, 0.7, 1.5]) add(new THREE.BoxGeometry(R * 0.55, R * 0.03, R * 1.1), dark, [x * R, 0, 0]);
    add(new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 1.4, 10), white, [0, 0, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.BoxGeometry(R * 0.5, R * 0.3, R * 0.3), gold, [0, R * 0.2, 0]);
  } else if (def.model === 'jwst') {
    add(new THREE.CylinderGeometry(R * 0.62, R * 0.62, R * 0.06, 6), gold, [0, R * 0.25, 0]);
    add(new THREE.BoxGeometry(R * 1.9, R * 0.03, R * 1.1), new THREE.MeshStandardMaterial({ color: 0xb8c0d8, metalness: 0.5, roughness: 0.4, emissive: 0x1a1e2c, side: THREE.DoubleSide }), [0, -R * 0.12, 0]);
    add(new THREE.CylinderGeometry(R * 0.04, R * 0.04, R * 0.5, 6), white, [0, R * 0.0, 0]);
  } else if (def.model === 'nibship') {
    buildShip(g, 'cruiser', R * 5.2, 'cyan'); // the flagship Solace
  } else if (def.model === 'nibzig') {
    // the Great Ziggurat and its city, a guiding beam and the winged-disc emblem; the ground curves away under it
    craft(g, 'ziggurat', R, STATIONS.ziggurat(R / 4));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.025, R * 0.04, R * 8, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.2, 0.5), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = R * 5.7;
    g.add(beam);
    g.userData.anim.pulse = beam;
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.5, 1.18, 0.68), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 2);
    em.position.y = R * 3.1;
    g.add(em);
  } else if (def.model === 'nibyard') {
    // an open gantry with a half-built cruiser inside, robot arms at work and sparks flying
    const ship = new THREE.Group();
    buildShip(ship, 'cruiser', R * 3.6, 'gold');
    ship.position.z = -R * 0.3;
    craft(g, 'yard', R, STATIONS.yard);
    g.add(ship);
    const n = 40, sp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) sp.set([(Math.random() - 0.5) * R * 1.4, (Math.random() - 0.5) * R * 1.2, (Math.random() - 0.5) * R * 4.6], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color(2.2, 1.6, 0.8), size: 2.4, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false;
    g.add(sparks);
    for (const key of ['flames', 'blink', 'spin']) g.userData.anim[key].push(...ship.userData.anim[key]);
    g.userData.anim.spark = sparks;
  } else if (def.model === 'nibgate') {
    // a ring gate: its machinery, a shimmering throat and the emblem above
    craft(g, 'gate', R, STATIONS.gate);
    const u = { uTime: { value: 0 }, uC1: { value: new THREE.Color(0.08, 0.25, 0.9) }, uC2: { value: new THREE.Color(0.3, 0.95, 1.0) } };
    const throat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), portalMaterial(u));
    throat.material.side = THREE.DoubleSide;
    throat.scale.setScalar(R * 0.74 * 1.6);
    g.add(throat);
    g.userData.anim.timeU = u.uTime;
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 1.1);
    em.position.set(0, R * 1.9, 0);
    g.add(em);
  } else if (def.model === 'nibark') {
    // the Ark: a travelling city on a spine
    craft(g, 'ark', R, STATIONS.ark, FLAME.cyan);
    const em = new THREE.Sprite(new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.7, 1.35, 0.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    em.scale.setScalar(R * 1.4);
    em.position.set(0, R * 2.1, R * 1.95);
    g.add(em);
  } else if (def.model === 'nibhub') {
    // a docking hub on the orbital ring
    craft(g, 'hub', R * 0.95, STATIONS.hub, FLAME.cyan);
  } else if (def.model === 'nibtip') {
    // the elevator's upper station and counterweight; the cable runs outwards along x
    const along = new THREE.Group();
    along.rotation.y = Math.PI / 2;
    craft(along, 'tip', R * 0.85, STATIONS.tip);
    g.add(along);
    g.userData.anim = along.userData.anim;
  }
  return g;
}

// the city ring that circles Nibiru, radius across
export function cityRing(radius) {
  return craft(new THREE.Group(), 'cityring', 1, STATIONS.cityring(radius));
}

// noise, stars and the sky on the other side of a wormhole, shared by the mouth and the passage through it
export const SKY_GLSL = `
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
// a round star in some of the cells of a grid in space
float stars(vec3 d, float scale, float rare){
  vec3 q = d * scale, c = floor(q); float r = h(c);
  if (r < rare) return 0.0;
  vec3 o = vec3(h(c + 11.0), h(c + 23.0), h(c + 37.0)) * 0.5 + 0.25;
  return smoothstep(0.3, 0.03, length(fract(q) - o)) * (0.35 + 0.65 * (r - rare) / (1.0 - rare));
}
// the sky on the other side: clouds of gas, a tilted spiral galaxy and many stars
vec3 sky(vec3 d, vec3 uC1, vec3 uC2, float uTime){
  vec3 col = vec3(0.004, 0.006, 0.02);
  float a = fbm(d * 2.3), b = fbm(d * 4.6 + 7.0);
  col += uC1 * smoothstep(0.4, 0.82, a) * 0.42 + uC2 * smoothstep(0.52, 0.86, b) * 0.22;
  vec3 g = normalize(vec3(0.16, 0.1, 1.0)), gx = normalize(cross(vec3(0.35, 1.0, 0.0), g)), gy = cross(g, gx);
  if (dot(d, g) > 0.0) {
    vec2 q = vec2(dot(d, gx), dot(d, gy) / 0.46);
    float r = length(q), ang = atan(q.y, q.x + 1e-5);
    float arms = pow(0.5 + 0.5 * cos(2.0 * ang - 10.0 * log(r + 0.06) - uTime * 0.12), 2.2); // two whole arms
    col += mix(uC2, uC1 * 1.4, smoothstep(0.08, 0.5, r)) * (0.22 + arms) * exp(-r * 3.4) * (0.45 + 1.1 * fbm(d * 15.0)) * 1.25;
    col += vec3(1.0, 0.84, 0.56) * (exp(-r * r * 110.0) * 1.35 + exp(-r * 13.0) * 0.3);
  }
  col += vec3(0.92, 0.95, 1.0) * stars(d, 34.0, 0.86) * 1.5 + vec3(1.0, 0.9, 0.75) * stars(d, 74.0, 0.9) * 0.8;
  return col;
}
`;

// A wormhole mouth as physics pictures it (James, von Tunzelmann, Franklin and Thorne, 2015): not a flat swirl but a
// sphere, like a crystal ball, showing the sky on the other side. Light from there is bent: it is squeezed towards the
// edge into a bright ring, and the stars just outside are smeared into arcs. Everything is worked out from directions,
// never from an angle that jumps from one end to the other, so there is no seam across it.
export function portalMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform vec3 uC1; uniform vec3 uC2;
      ${SKY_GLSL}
      void main(){
        vec2 p = vUv * 2.0 - 1.0;
        float len = length(p), rr = len * 1.6;      // distance in mouth radii; the plane reaches 1.6
        if (rr > 1.6) discard;
        vec2 dir = p / max(len, 1e-4);
        float near = exp(-pow((rr - 0.982) / 0.02, 2.0));
        float ring = near * (0.7 + 0.45 * n(vec3(dir * 6.0, uTime * 0.3)));
        vec3 ringCol = mix(vec3(0.9, 0.96, 1.0), uC2, 0.4);
        // outside: a soft glow, and background stars drawn out into arcs around the sphere
        float out1 = max(rr - 1.0, 0.0);
        float band = out1 * 20.0, k = floor(band), side = mod(k, 2.0) * 2.0 - 1.0;
        float thin = smoothstep(0.3, 0.0, abs(fract(band) - 0.5));
        float arcs = thin * smoothstep(0.66, 0.86, n(vec3(dir * (3.0 + k * 0.7), k * 7.3 + uTime * 0.1 * side)))
                   * smoothstep(1.015, 1.06, rr) * smoothstep(1.55, 1.1, rr);
        float halo = exp(-out1 * 7.0) * 0.34 * smoothstep(1.6, 1.35, rr);
        float oa = clamp(halo + arcs * 0.75 + ring, 0.0, 1.0);
        vec3 outCol = mix(mix(uC1, uC2, 0.7), vec3(0.95, 0.97, 1.0), clamp(arcs * 1.5, 0.0, 1.0)) + ringCol * ring * 0.7;
        // inside: the other sky, bent more and more towards the edge, where it repeats in thin rings
        vec3 col = outCol; float alpha = oa;
        if (rr < 1.008) {
          float s = min(rr, 0.999);
          float th = s * 0.95 + 0.17 * s * s * s * s / (1.035 - s);
          vec3 d = vec3(sin(th) * dir, cos(th));
          float yaw = 0.2 * sin(uTime * 0.11), pitch = 0.1 * sin(uTime * 0.083);   // the view drifts slowly
          d.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * d.xz;
          d.yz = mat2(cos(pitch), -sin(pitch), sin(pitch), cos(pitch)) * d.yz;
          vec3 inside = sky(d, uC1, uC2, uTime) * (1.0 - 0.45 * smoothstep(0.86, 0.985, s)) + ringCol * (ring * 1.15 + pow(s, 14.0) * 0.12);
          float m = smoothstep(0.992, 1.008, rr);
          col = mix(inside, outCol, m); alpha = mix(1.0, oa, m);
        }
        gl_FragColor = vec4(col, alpha);
      }`,
    transparent: true,
    depthWrite: false,
  });
}

// The two great wormholes are drawn as a wide, bright cloud that whirls down into a deep hole, with a faint glassy neck
// fading away below, towards the other galaxy. The colours of the passage are given for the place the wormhole leads to
// (outer, middle, bright threads and the light at the end, as they should look on screen).
export const FUNNEL_PALETTES = {
  nibiru: { outer: [0.07, 0.15, 0.4], middle: [0.2, 0.45, 0.9], thread: [0.5, 0.75, 1.0], glow: [1.35, 1.45, 1.6] },
  sol: { outer: [0.06, 0.2, 0.38], middle: [0.2, 0.55, 0.85], thread: [0.75, 0.86, 1.0], glow: [1.5, 1.45, 1.4] },
};
export const FUNNEL_TILT = 0.62; // how far the rim is tipped towards the viewer, in radians (about 35 degrees)

// the shape of the whirl, from the edge of the hole out to the rim of the cloud: [distance from the axis, depth], in wormhole sizes
const BOWL = [[0.36, -0.82], [0.46, -0.68], [0.6, -0.52], [0.8, -0.34], [1.05, -0.18], [1.35, -0.07], [1.75, -0.015], [2.3, 0]];
// the neck that fades away under the hole
const NECK = [[0.36, -0.82], [0.27, -0.97], [0.23, -1.12], [0.26, -1.28], [0.36, -1.43]];
const HOLE = BOWL[0], OUTER = BOWL[BOWL.length - 1][0];
// how the cloud moves: how tightly its arms are wound, and how fast it turns (radians a second)
const WIND = 3.2, TURN = 0.22;

// seen from far away the shape keeps the look it has from close by
const SEEN = `
  vec4 seenFrom(vec3 place){
    vec4 mv = modelViewMatrix * vec4(place, 1.0), mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float size = length(modelViewMatrix[0].xyz), far = -mid.z / size, close = 6.5; // distances in wormhole sizes
    if (far > close) {
      vec3 rel = (mv.xyz - mid.xyz) / size;
      vec2 seen = mid.xy / -mid.z + rel.xy / (close - rel.z) * (close / far);
      mv.xy = mix(mv.xy, seen * -mv.z, smoothstep(close, close * 1.3, far));
    }
    return mv;
  }`;

// a surface of rings following a profile: u goes round, v along the profile from its first point to its last
function turned(profile, round, along) {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const pos = [], t = [], index = [];
  for (let i = 0; i <= along; i++) {
    const p = curve.getPointAt(i / along);
    for (let j = 0; j <= round; j++) { const a = (j / round) * Math.PI * 2; pos.push(Math.cos(a) * p.x, p.y, Math.sin(a) * p.x); t.push(i / along); }
  }
  // ring after ring in order, so the cloud is painted from the deepest ring outwards and its near lip covers the hole
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < round; j++) { const p = i * (round + 1) + j, q = p + round + 1; index.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// the whole wormhole. What is drawn first lies deepest: the neck, then the dark of the hole, the cloud and the sparks
export function funnelMesh(u, palette) {
  Object.assign(u, { uElev: { value: FUNNEL_TILT } });
  const glass = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute float aT; varying float vT; varying vec3 vP, vN, vV;
      ${SEEN}
      void main(){
        vT = aT; vP = position;
        vN = normalize(normalMatrix * normal);
        vV = -(modelViewMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * seenFrom(position);
      }`,
    fragmentShader: `
      uniform float uTime; varying float vT; varying vec3 vP, vN, vV;
      ${SKY_GLSL}
      void main(){
        vec2 dir = vP.xz / max(length(vP.xz), 1e-4);
        vec3 nn = normalize(vN), v = normalize(vV);
        float outside = dot(nn, v);
        if (outside < 0.0) nn = -nn;
        float edge = pow(clamp(1.0 - abs(outside), 0.001, 1.0), 2.4);
        vec3 col = vec3(0.03, 0.04, 0.07) * (0.5 + 0.5 * n(vec3(dir * 2.5, vP.y * 3.0 + uTime * 0.25)));
        col += mix(vec3(0.75, 0.72, 0.9), vec3(0.35, 0.6, 1.0), vT) * edge * 0.4;
        // light sliding down the neck
        col += vec3(0.55, 0.7, 1.0) * pow(clamp(sin(vT * 14.0 - uTime * 2.2 + dir.x * 1.5), 0.001, 1.0), 8.0) * 0.12 * (1.0 - edge);
        col *= smoothstep(0.0, 0.22, vT) * (1.0 - smoothstep(0.22, 1.0, vT));   // it rises out of the dark and melts away again
        if (outside < 0.0) col *= 0.12;                       // the inside, seen through the glass, is faint
        // a stray impossible value at a grazing angle would bloom into a white square, so it is held in bounds
        gl_FragColor = vec4(clamp(col, 0.0, 4.0), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(turned(NECK, 96, 40), glass);
  mesh.renderOrder = 2;
  mesh.add(darkHole(u), cloud(u), infall(u), ...beyond(palette));
  return mesh;
}

// the wide whirl of cloud: bright arms that turn and drain down into the hole, darker the deeper they go
function cloud(u) {
  const whirl = new THREE.Mesh(turned(BOWL, 200, 90), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vP;
      ${SEEN}
      void main(){ vP = position; gl_Position = projectionMatrix * seenFrom(position); }`,
    fragmentShader: `
      uniform float uTime; varying vec3 vP;
      ${SKY_GLSL}
      // one layer of cloud, wound into a spiral, turning and sliding inwards. Only the cosine and sine of the angle are
      // used, so there is no seam; l is the logarithm of the distance from the axis
      float layer(float a, float l, float wind, float turn, float drain, float across, float deep){
        float s = a + wind * l - turn * uTime;
        vec3 p = vec3(cos(s) * across, sin(s) * across, l * deep + drain * uTime);
        p.xy += (n(p * 1.6 + 3.1) - 0.5) * 0.7;                 // curls
        return fbm(p);
      }
      float ring(float r, float at, float w){ return exp(-pow((r - at) / w, 2.0)); }
      void main(){
        float r = max(length(vP.xz), 0.05), l = log(r);
        vec2 dir = vP.xz / r;
        float a = atan(dir.y, dir.x);
        float wide = layer(a, l, ${WIND.toFixed(2)}, ${TURN.toFixed(2)}, 0.14, 2.1, 1.5);
        float inner = layer(a + 2.1, l, ${(WIND + 1).toFixed(2)}, ${(TURN * 2.4).toFixed(2)}, 0.34, 2.8, 2.0);   // faster near the hole
        float fine = layer(a + 4.4, l, ${WIND.toFixed(2)}, ${TURN.toFixed(2)}, 0.3, 7.5, 2.4);
        float m = mix(wide, inner, smoothstep(1.35, 0.65, r));
        float arms = 0.5 + 0.5 * cos(3.0 * (a + ${WIND.toFixed(2)} * l - ${TURN.toFixed(2)} * uTime) + (m - 0.5) * 5.0);
        float thick = clamp(smoothstep(0.24, 0.74, m) * 0.7 + arms * 0.3, 0.0, 1.0);
        float streak = smoothstep(0.42, 0.78, fine);
        // the colours from the hole outwards: deep slate, lavender, pearl, warm cream, rose grey, night blue
        vec3 col = mix(vec3(0.035, 0.04, 0.1), vec3(0.27, 0.31, 0.55), smoothstep(0.46, 0.76, r));
        col = mix(col, vec3(0.66, 0.66, 0.8), smoothstep(0.72, 1.02, r));
        col = mix(col, vec3(1.02, 0.82, 0.57), smoothstep(1.0, 1.28, r));
        col = mix(col, vec3(0.42, 0.33, 0.36), smoothstep(1.34, 1.72, r));
        col = mix(col, vec3(0.1, 0.15, 0.34), smoothstep(1.66, 2.1, r));
        // light falls strongest on the far right side, and a little on the near lip
        float lit = 0.72 + 0.62 * pow(max(dot(dir, vec2(0.62, -0.78)), 0.0), 2.0) + 0.22 * pow(max(dot(dir, vec2(-0.5, 0.87)), 0.0), 3.0);
        col *= (0.36 + 1.05 * thick) * (0.8 + 0.45 * streak) * lit;
        // white wisps along the bright part, and thin threads of light winding down into the dark
        col += vec3(1.0, 0.95, 0.88) * pow(smoothstep(0.44, 0.82, m), 2.0) * ring(r, 1.17, 0.34) * 0.75 * lit;
        col += vec3(0.7, 0.76, 1.0) * pow(smoothstep(0.52, 0.8, inner), 2.0) * ring(r, 0.74, 0.2) * 0.4;
        // a breath of blue round the outside, with two fine rings
        col += vec3(0.04, 0.16, 0.75) * ring(r, 1.86, 0.2) * (0.25 + 0.75 * thick);
        col += vec3(0.3, 0.6, 1.0) * (ring(r, 1.82, 0.012) * 0.17 + ring(r, 2.03, 0.008) * 0.1) * (0.4 + 0.9 * wide);
        col *= smoothstep(${(HOLE[0] + 0.02).toFixed(2)}, 0.7, r);                            // swallowed by the dark
        // solid cloud inside, ragged and thinning at the edge, where the stars show through
        float fade = smoothstep(${OUTER.toFixed(2)}, 1.45, r + (0.5 - m) * 0.75) * smoothstep(${OUTER.toFixed(2)}, 2.1, r);
        float solid = fade * mix(0.5 + 0.6 * thick, 1.0, smoothstep(1.5, 1.12, r));
        col *= fade;
        if (!gl_FrontFacing) { col *= 0.4; solid *= 0.45; }     // from underneath it is only a veil
        gl_FragColor = vec4(clamp(col, 0.0, 4.0), clamp(solid, 0.0, 1.0));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  whirl.renderOrder = 4;
  return whirl;
}

// the dark at the bottom. Looking straight down into it you begin to see the sky of the other side
function darkHole(u) {
  const wide = HOLE[0] + 0.03;
  const hole = new THREE.Mesh(new THREE.CircleGeometry(wide, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vP; varying float vAhead;
      ${SEEN}
      void main(){
        vP = position;
        vec4 mv = seenFrom(position);
        vAhead = dot(normalize(normalMatrix * vec3(0.0, 1.0, 0.0)), normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime, uElev; uniform vec3 uC1, uC2; varying vec3 vP; varying float vAhead;
      ${SKY_GLSL}
      void main(){
        vec2 p = vP.xz; float r = length(p), rr = min(r / ${wide.toFixed(2)}, 0.999);
        float tip = max(smoothstep(${FUNNEL_TILT.toFixed(2)}, 1.5, uElev), smoothstep(0.78, 0.99, vAhead));
        vec3 col = vec3(0.0);
        if (tip > 0.001) {
          float th = rr * 0.95 + 0.15 * rr * rr * rr * rr / (1.04 - rr);
          vec3 d = vec3(sin(th) * p / max(r, 1e-4), cos(th));
          col = sky(d, uC1, uC2, uTime) * (1.0 - smoothstep(0.55, 1.0, rr)) * tip;
        }
        gl_FragColor = vec4(col, 1.0 - smoothstep(0.96, 1.0, rr));
      }`,
    transparent: true, // it keeps its depth, so the lights of ships that have gone down into it are hidden
  }));
  hole.position.y = HOLE[1] - 0.004;
  hole.renderOrder = 3;
  return hole;
}

// a faint blue haze where the neck fades away, the light of the other side
function beyond(palette) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.3, 'rgba(255,255,255,0.18)'); g.addColorStop(0.65, 'rgba(255,255,255,0.04)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color().setRGB(...palette.middle), opacity: 0.14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  haze.position.set(0, -1.45, 0); haze.scale.setScalar(1.4); haze.renderOrder = 2;
  return [haze];
}

// sparks of light that circle in with the cloud, ever faster, and drop into the hole
function infall(u) {
  const n = 520, seed = new Float32Array(n * 4);
  let s = 19;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < seed.length; i++) seed[i] = r();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: u.uTime, uBowl: { value: BOWL.map(([a, b]) => new THREE.Vector2(a, b)) } },
    vertexShader: `uniform float uTime; uniform vec2 uBowl[${BOWL.length}]; attribute vec4 aSeed; varying vec3 vC;
      ${SEEN}
      void main(){
        float run = fract(aSeed.x + uTime * (0.02 + 0.035 * aSeed.y));
        float r = mix(2.2, 0.42, pow(run, 1.1));
        float y = uBowl[0].y;
        for (int i = 0; i < ${BOWL.length - 1}; i++) if (r >= uBowl[i].x) y = mix(uBowl[i].y, uBowl[i + 1].y, clamp((r - uBowl[i].x) / (uBowl[i + 1].x - uBowl[i].x), 0.0, 1.0));
        float a = aSeed.z * 6.2831853 - ${WIND.toFixed(2)} * log(r) + ${TURN.toFixed(2)} * uTime + run * run * run * 6.0;
        vec4 mv = seenFrom(vec3(cos(a) * r, y + 0.015, sin(a) * r));
        vC = mix(vec3(1.0, 0.86, 0.66), vec3(0.8, 0.88, 1.0), aSeed.w) * smoothstep(0.0, 0.14, run) * smoothstep(0.45, 0.75, r) * (0.25 + 0.75 * aSeed.y);
        gl_PointSize = clamp(length(modelViewMatrix[0].xyz) * (8.0 + 16.0 * aSeed.y * aSeed.y) / max(-mv.z, 0.01), 1.0, 4.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC, smoothstep(1.0, 0.1, d)); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = 5;
  return points;
}
