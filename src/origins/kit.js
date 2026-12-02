// Building blocks for the Origins scenes: glow sprites, particle clouds, sky dome, sea, terrain, trees, animals,
// glowing figures and columns of light, and a shader planet that can be molten, oceanic, green or city-lit.
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);

// ---------- 2D value noise (for terrain) ----------
function h2(x, y, s) { let n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
function vn2(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h2(xi, yi, s), h2(xi + 1, yi, s), u), lerp(h2(xi, yi + 1, s), h2(xi + 1, yi + 1, s), u), v);
}
export function fbm2(x, y, s = 1) {
  let a = 0.5, f = 1, sum = 0;
  for (let i = 0; i < 5; i++) { sum += a * vn2(x * f, y * f, s + i); f *= 2.03; a *= 0.5; }
  return sum;
}

// ---------- glow, particles ----------
let _glow;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.2, 'rgba(255,255,255,.55)');
  g.addColorStop(0.55, 'rgba(255,255,255,.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  _glow = new THREE.CanvasTexture(c);
  _glow.colorSpace = THREE.SRGBColorSpace;
  return _glow;
}
let _rays;
export function raysTex() {
  if (_rays) return _rays;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.translate(128, 128);
  const r = rng(11);
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, w = 0.01 + r() * 0.05, l = 60 + r() * 68;
    const g = x.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(Math.cos(a - w) * l, Math.sin(a - w) * l);
    x.lineTo(Math.cos(a + w) * l, Math.sin(a + w) * l);
    x.fill();
  }
  _rays = new THREE.CanvasTexture(c);
  _rays.colorSpace = THREE.SRGBColorSpace;
  return _rays;
}
let _cloud;
export function cloudTex() {
  if (_cloud) return _cloud;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const r = rng(5);
  for (let i = 0; i < 26; i++) {
    const px = 70 + r() * 116, py = 100 + r() * 60, rad = 30 + r() * 42;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(255,255,255,.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  }
  _cloud = new THREE.CanvasTexture(c);
  _cloud.colorSpace = THREE.SRGBColorSpace;
  return _cloud;
}
export function glow(color, size = 1, op = 1, k = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTex(), color: col(color, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op, fog: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}
export function raySprite(color, size, op = 1) {
  const m = new THREE.SpriteMaterial({ map: raysTex(), color: new THREE.Color(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op, fog: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}
export function puff(color, size, op = 0.5) {
  const m = new THREE.SpriteMaterial({ map: cloudTex(), color: new THREE.Color(color), transparent: true, depthWrite: false, opacity: op });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}
// n points; gen(i, o) fills o.x/y/z (and o.r/g/b when vc)
export function cloud(n, gen, { size = 0.1, color = 0xffffff, op = 1, vc = false, additive = true } = {}) {
  const pos = new Float32Array(n * 3), cols = vc ? new Float32Array(n * 3) : null;
  const o = { x: 0, y: 0, z: 0, r: 1, g: 1, b: 1 };
  for (let i = 0; i < n; i++) {
    gen(i, o);
    pos[i * 3] = o.x; pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = o.z;
    if (vc) { cols[i * 3] = o.r; cols[i * 3 + 1] = o.g; cols[i * 3 + 2] = o.b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (vc) g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.PointsMaterial({ map: glowTex(), size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, color, opacity: op, vertexColors: vc });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}
export function unitDir(r, out) {
  const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  out.x = s * Math.cos(a); out.y = u; out.z = s * Math.sin(a);
}

// ---------- sky dome ----------
export function skyDome() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: col(0x1a3a7a) }, uMid: { value: col(0x9ac0e8) }, uBot: { value: col(0x203040) },
      uSunDir: { value: new THREE.Vector3(0, 0.3, -1) }, uSunCol: { value: col(0xffe0a8) },
      uSunPow: { value: 60 }, uSunSize: { value: 0.0006 }, uStars: { value: 0 }, uTime: { value: 0 },
    },
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uTop,uMid,uBot,uSunDir,uSunCol; uniform float uSunPow,uSunSize,uStars,uTime; varying vec3 vD;
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
  vec3 d=normalize(vD); float y=d.y;
  vec3 c = y>0. ? mix(uMid,uTop,pow(y,.55)) : mix(uMid,uBot,pow(-y,.45));
  float s=max(dot(d,normalize(uSunDir)),0.);
  c+=uSunCol*(pow(s,uSunPow)*.9+pow(s,uSunPow*14.)*2.2+smoothstep(1.-uSunSize,1.-uSunSize*.4,s)*7.);
  vec3 q=d*170.; vec3 f=floor(q); float h=h31(f);
  vec3 jit=vec3(h31(f+1.),h31(f+2.),h31(f+3.))*.6+.2;
  float sd=length(fract(q)-jit);
  float star=step(.9955,h)*(1.-smoothstep(0.,.32,sd))*(.55+.45*sin(uTime*2.+h*80.));
  c+=vec3(1.,.96,.9)*star*uStars*smoothstep(-.05,.25,y)*2.2;
  gl_FragColor=vec4(c,1.);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, u: m.uniforms };
}

// ---------- sea ----------
export function sea(size = 1600) {
  const g = new THREE.PlaneGeometry(size, size, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uTime: { value: 0 }, uAmp: { value: 1 }, uGlow: { value: 0 },
      uDeep: { value: col(0x06223b) }, uSky: { value: col(0x6fa8e0) }, uHaze: { value: col(0x9ac0e8) },
      uSunDir: { value: new THREE.Vector3(0, 0.3, -1) }, uSunCol: { value: col(0xffd9a0) }, uCam: { value: new THREE.Vector3() },
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uTime,uAmp,uGlow; uniform vec3 uDeep,uSky,uHaze,uSunDir,uSunCol,uCam; varying vec3 vW;
vec2 wv(vec2 p){ vec2 g=vec2(0.);
  g+=vec2(.8,.3)*cos(dot(p,vec2(.8,.3))*1.3+uTime*1.1)*.9;
  g+=vec2(-.4,.9)*cos(dot(p,vec2(-.4,.9))*2.1+uTime*1.5)*.5;
  g+=vec2(.2,-.7)*cos(dot(p,vec2(.2,-.7))*4.3+uTime*2.1)*.25;
  g+=vec2(-.9,-.3)*cos(dot(p,vec2(-.9,-.3))*7.1+uTime*2.7)*.12;
  return g*uAmp*.045; }
void main(){
  vec3 V=normalize(uCam-vW); vec2 g=wv(vW.xz); vec3 n=normalize(vec3(-g.x,1.,-g.y));
  float fr=.03+.97*pow(1.-max(dot(n,V),0.),4.);
  vec3 R=reflect(-V,n); float ry=max(R.y,0.);
  vec3 refl=mix(uHaze,uSky,pow(ry,.5));
  vec3 sd=normalize(uSunDir); float sr=max(dot(R,sd),0.);
  vec3 c=mix(uDeep,refl,fr)+uSunCol*(pow(sr,200.)*3.+pow(sr,14.)*.4)+uSunCol*uGlow*.12;
  float dist=length(vW-uCam); c=mix(c,uHaze,1.-exp(-dist*.0032));
  gl_FragColor=vec4(c,1.);
}`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, u: m.uniforms };
}

// ---------- terrain ----------
export function terrain({ size = 90, seg = 130, seed = 3, mount = 1, clearing = 0, clearH = 1.1 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const hf = (x, z) => {
    const d = Math.hypot(x, z) / (size * 0.5);
    let h = (fbm2(x * 0.05, z * 0.05, seed) - 0.47) * 22 * mount + (0.55 - d) * 5;
    h = Math.max(h, -4 - d * 2);
    if (clearing) { const k = 1 - sstep(clearing * 0.6, clearing * 1.35, Math.hypot(x - 0, z - 0)); h = lerp(h, clearH, k); }
    return h;
  };
  const rock = new Float32Array(p.count * 3), green = new Float32Array(p.count * 3);
  const cA = new THREE.Color(), cB = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = hf(x, z);
    p.setY(i, h);
    const n = fbm2(x * 0.3, z * 0.3, seed + 9);
    // bare: sand/brown/grey; green: sand shore, grass, rocky tops, snow caps
    cA.setHex(h < 0.2 ? 0x6b5a44 : h < 7 ? 0x7c6a52 : 0x8a8580).multiplyScalar(0.8 + n * 0.45);
    if (h < 0.35) cB.setHex(h < -0.2 ? 0x4b4a3c : 0xcdbb8e);
    else if (h < 7) cB.setHex(0x3f7a30).lerp(new THREE.Color(0x6a9a3a), n);
    else if (h < 11) cB.setHex(0x7d786c);
    else cB.setHex(0xf0f3f6);
    cB.multiplyScalar(0.85 + n * 0.3);
    rock.set([cA.r, cA.g, cA.b], i * 3);
    green.set([cB.r, cB.g, cB.b], i * 3);
  }
  const cur = new Float32Array(rock);
  geo.setAttribute('color', new THREE.BufferAttribute(cur, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.receiveShadow = false;
  let lastG = -1;
  const setGreen = (g) => {
    g = clamp(g);
    if (Math.abs(g - lastG) < 0.004) return;
    lastG = g;
    for (let i = 0; i < cur.length; i++) cur[i] = rock[i] + (green[i] - rock[i]) * g;
    geo.attributes.color.needsUpdate = true;
  };
  return { mesh, hf, setGreen };
}

// ---------- trees ----------
export function forest(terr, { n = 300, seed = 5, minH = 0.7, maxH = 6.5, area = 38, skip = 0, round = 0.35 } = {}) {
  const r = rng(seed);
  const trunkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.13, 1, 5), new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 1 }), n);
  const pineM = new THREE.InstancedMesh(new THREE.ConeGeometry(0.62, 1.7, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), n);
  const ballM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.7, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), n);
  const items = [];
  const c = new THREE.Color();
  while (items.length < n) {
    const x = (r() * 2 - 1) * area, z = (r() * 2 - 1) * area;
    if (skip && Math.hypot(x, z) < skip) continue;
    const h = terr.hf(x, z);
    if (h < minH || h > maxH) continue;
    const isBall = r() < round;
    items.push({ x, y: h, z, s: 1.3 + r() * 1.7, d: r() * 0.6, ball: isBall });
    const i = items.length - 1;
    c.setHex(isBall ? 0x4c8a3a : 0x2a6a40).offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.1);
    (isBall ? ballM : pineM).setColorAt(i, c);
    (isBall ? pineM : ballM).setColorAt(i, c);
  }
  const group = new THREE.Group();
  group.add(trunkM, pineM, ballM);
  const o = new THREE.Object3D();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const setGrow = (g) => {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const k = sstep(it.d, it.d + 0.4, g);
      if (k <= 0) { trunkM.setMatrixAt(i, zero); pineM.setMatrixAt(i, zero); ballM.setMatrixAt(i, zero); continue; }
      const s = it.s * k;
      o.position.set(it.x, it.y + s * 0.5, it.z);
      o.scale.set(s * 0.8, s, s * 0.8);
      o.rotation.set(0, i, 0);
      o.updateMatrix();
      trunkM.setMatrixAt(i, o.matrix);
      o.position.y = it.y + s * (it.ball ? 1.3 : 1.45);
      o.scale.setScalar(s * (it.ball ? 1.1 : 1));
      o.updateMatrix();
      (it.ball ? ballM : pineM).setMatrixAt(i, o.matrix);
      (it.ball ? pineM : ballM).setMatrixAt(i, zero);
    }
    trunkM.instanceMatrix.needsUpdate = pineM.instanceMatrix.needsUpdate = ballM.instanceMatrix.needsUpdate = true;
  };
  setGrow(0);
  return { group, setGrow, items };
}

// ---------- animals (low-poly four-legged) ----------
export function animal(color = 0xb98a56, s = 1, long = 0.5) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.7, 4, 8), mat);
  body.rotation.z = Math.PI / 2; body.position.y = 0.78; g.add(body);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, long, 4, 6), mat);
  neck.position.set(0.55, 1.05 + long * 0.3, 0); neck.rotation.z = -0.55; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mat);
  head.scale.set(1.3, 1, 0.9); head.position.set(0.55 + long * 0.45, 1.15 + long * 0.78, 0); g.add(head);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.4, 5), mat);
  tail.position.set(-0.55, 0.82, 0); tail.rotation.z = 1.9; g.add(tail);
  const legs = [];
  for (const [x, z] of [[0.35, 0.13], [0.35, -0.13], [-0.35, 0.13], [-0.35, -0.13]]) {
    const pv = new THREE.Group();
    pv.position.set(x, 0.72, z);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.72, 5), mat);
    l.position.y = -0.36; pv.add(l); g.add(pv); legs.push(pv);
  }
  g.scale.setScalar(s);
  const walk = (t) => legs.forEach((l, i) => { l.rotation.z = Math.sin(t * 5 + (i % 2 ? 0 : Math.PI) + (i > 1 ? 1.2 : 0)) * 0.5; });
  return { root: g, walk };
}

// ---------- glowing figures and light columns ----------
export function glowMat(color = 0xffd28a, k = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    uniforms: { uColor: { value: col(color) }, uK: { value: k }, uOp: { value: 1 } },
    vertexShader: 'varying vec3 vN,vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uK,uOp; varying vec3 vN,vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(uColor*uK*(.7+f*2.2),(.3+pow(f,1.6)*.9)*uOp); }',
  });
}
// a faceless standing figure (no features, only a silhouette)
export function figure(mat, h = 1.8) {
  const root = new THREE.Group(), upper = new THREE.Group();
  upper.position.y = h * 0.5;
  root.add(upper);
  const part = (geo, x, y, z, parent = upper) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  part(new THREE.CapsuleGeometry(0.2, 0.46, 6, 12), 0, 0.42, 0);
  part(new THREE.SphereGeometry(0.15, 14, 12), 0, 0.98, 0);
  part(new THREE.CylinderGeometry(0.05, 0.07, 0.12, 8), 0, 0.82, 0);
  const arm = (sx) => {
    const pv = new THREE.Group(); pv.position.set(sx * 0.28, 0.7, 0); upper.add(pv);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.5, 4, 8), mat); m.position.y = -0.3; pv.add(m);
    return pv;
  };
  const leg = (sx) => {
    const pv = new THREE.Group(); pv.position.set(sx * 0.1, h * 0.5, 0); root.add(pv);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.6, 4, 8), mat); m.position.y = -0.4; pv.add(m);
    return pv;
  };
  return { root, upper, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), height: h };
}
// a soft column of light (used for beings the account describes without a face: angels, and Adam in the Quran)
export function column(color = 0xfff0c0, h = 3, r = 0.3, k = 1) {
  const g = new THREE.Group();
  const m = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: col(color) }, uK: { value: k }, uOp: { value: 1 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vU; varying vec3 vN,vV; void main(){ vU=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uK,uOp,uTime; varying vec2 vU; varying vec3 vN,vV; void main(){ float e=max(sin(vU.y*3.14159),0.); float f=max(abs(dot(normalize(vN),normalize(vV))),0.001); float a=pow(e+.0001,.8)*(.25+.75*pow(f,.7))*(.9+.1*sin(uTime*2.+vU.y*9.)); gl_FragColor=vec4(uColor*uK*(.55+.45*e),a*uOp*.8); }',
  });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r, h, 28, 1, true), m);
  cyl.position.y = h / 2;
  g.add(cyl);
  const core = glow(color, h * 0.8, 0.16 * k);
  core.position.y = h * 0.5;
  g.add(core);
  const base = glow(color, r * 5, 0.2 * k);
  base.position.y = 0.05;
  g.add(base);
  return { root: g, mat: m, core, base, setOp(v) { m.uniforms.uOp.value = v; core.material.opacity = 0.16 * v; base.material.opacity = 0.2 * v; g.visible = v > 0.01; } };
}

// ---------- the real photo maps (the same ones the 3D solar system uses) ----------
const PHOTOS = {};
const PHOTO_SETS = { earth: ['earth.jpg', 'earth_night.jpg', 'earth_clouds.jpg'], moon: ['moon.jpg'], mars: ['mars.jpg'], sun: ['sun.jpg'] };
// resolves to the texture, or null if the file is missing (the painted version then stays)
export function photoTex(file) {
  if (!PHOTOS[file]) {
    PHOTOS[file] = new Promise((resolve) => new THREE.TextureLoader().load(`textures/${file}`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; resolve(t);
    }, undefined, () => resolve(null)));
  }
  return PHOTOS[file];
}
export function preloadPhotos() { [...Object.values(PHOTO_SETS).flat(), 'mercury.jpg', 'venus.jpg', 'jupiter.jpg', 'saturn.jpg', 'saturn_ring.png'].forEach(photoTex); }
// lay a photo map over a plain sphere (tint colours it for worlds that have no photo of their own)
export function skin(mesh, file, tint = 0xffffff, bright = 1) {
  photoTex(`${file}.jpg`).then((t) => { if (!t) return; mesh.material.map = t; mesh.material.color.set(tint).multiplyScalar(bright); mesh.material.needsUpdate = true; });
  return mesh;
}

// ---------- shader planet ----------
const NOISE = `
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
// photo: 'earth', 'moon' or 'mars' draws the real map ('sun' is a star, coloured by base); lights shows the cities on the night side.
// Worlds with no photo are painted, with real cloud or crater maps laid over for texture.
export function planet(r = 1, { seed = 1, mode = 0, base = 0x8a8478, photo = null, lights = false } = {}) {
  const u = {
    uSun: { value: new THREE.Vector3(1, 0.3, 0.6) }, uLava: { value: 0 }, uOcean: { value: 1 }, uGreen: { value: 1 }, uCity: { value: 0 },
    uDust: { value: 0 }, uCloud: { value: 0.6 }, uTime: { value: 0 }, uMode: { value: photo === 'sun' ? 2 : photo && photo !== 'earth' ? 1 : mode }, uSeed: { value: seed }, uBase: { value: col(base) },
    uPhoto: { value: 0 }, uDay: { value: null }, uNight: { value: null }, uClouds: { value: null },
    uDetail: { value: 0 }, uDetailMap: { value: null },
  };
  if (lights) u.uCity.value = 1;
  if (photo) {
    Promise.all(PHOTO_SETS[photo].map(photoTex)).then((maps) => {
      if (maps.some((m) => !m)) return;
      [u.uDay.value, u.uNight.value, u.uClouds.value] = [maps[0], maps[1] || null, maps[2] || null];
      u.uPhoto.value = 1;
    });
  } else {
    photoTex(mode > 0.5 ? 'moon.jpg' : 'earth_clouds.jpg').then((t) => { if (t) { u.uDetailMap.value = t; u.uDetail.value = 1; } });
  }
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 vP,vN,vW; varying vec2 vU; void main(){ vP=position; vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uSun,uBase; uniform float uLava,uOcean,uGreen,uCity,uDust,uCloud,uTime,uMode,uSeed,uPhoto,uDetail; uniform sampler2D uDay,uNight,uClouds,uDetailMap; varying vec3 vP,vN,vW; varying vec2 vU;
${NOISE}
void main(){
  vec3 p=normalize(vP); vec3 N=normalize(vN);
  float dif=max(dot(N,normalize(uSun)),0.); float lit=dif*.95+.04;
  if(uPhoto>.5 && uMode>1.5){
    vec3 k=vec3(.3,.6,.1);
    float a=dot(texture2D(uDay,vec2(vU.x+uTime*.0025,vU.y)).rgb,k), b=dot(texture2D(uDay,vec2(vU.x*2.-uTime*.004,vU.y)).rgb,k);
    float g=a*.65+b*.35, limb=pow(max(dot(N,normalize(cameraPosition-vW)),0.),.45);
    gl_FragColor=vec4(uBase*(.22+g*g*5.5)*(.45+.75*limb),1.); return;
  }
  if(uPhoto>.5){
    vec3 L=normalize(uSun); float nd=dot(N,L), soft=smoothstep(-.12,.45,nd)*(.35+.65*max(nd,0.));
    vec3 day=texture2D(uDay,vU).rgb;
    if(uMode>.5){ gl_FragColor=vec4(day*(soft*1.25+.03),1.); return; }
    float water=smoothstep(.004,.035,day.b-max(day.r,day.g));
    // the far future: seas shrink to bare seabed, green turns to desert
    float dry=1.-uOcean, nz=fbm(p*5.+3.);
    float gone=water*smoothstep(nz-.07,nz+.07,dry*1.1);
    day=mix(day,mix(vec3(.2,.13,.07),vec3(.42,.3,.18),fbm(p*11.)),gone); water*=1.-gone;
    float lum=dot(day,vec3(.3,.6,.1));
    day=mix(day,vec3(.4,.25,.12)*(.55+lum*2.4),(1.-water)*(1.-uGreen)*.8);
    day=mix(day,vec3(.12,.09,.07),uDust*.85);
    vec3 c=day*(soft*1.3+.015);
    vec3 V=normalize(cameraPosition-vW);
    c+=vec3(1.,.95,.85)*pow(max(dot(reflect(-L,N),V),0.),70.)*water*max(nd,0.)*.75;
    float cl=texture2D(uClouds,vec2(vU.x+uTime*.0012,vU.y)).r*clamp(uCloud*1.5,0.,1.);
    cl=max(cl,smoothstep(.45,.75,fbm(p*3.+vec3(uTime*.015,0.,0.)))*clamp((uCloud-.62)*2.6,0.,.9));
    c=mix(c,vec3(1.)*(soft*1.15+.015),clamp(cl,0.,1.));
    c+=texture2D(uNight,vU).rgb*smoothstep(.1,-.15,nd)*uCity*1.7*(1.-cl*.75)*(1.-uDust);
    gl_FragColor=vec4(c,1.); return;
  }
  if(uMode>.5){
    float n=fbm(p*5.+uSeed), c=fbm(p*14.+uSeed*3.);
    vec3 cc=uBase*(.5+.7*n)*(.8+.4*c);
    if(uDetail>.5) cc*=.3+3.2*texture2D(uDetailMap,vU).g;
    float crack=pow(1.-abs(2.*fbm(p*4.+uSeed+9.)-1.),7.);
    vec3 lav=vec3(.05,.02,.015)+vec3(2.4,.7,.12)*(crack*1.1+.15);
    cc=mix(cc*lit,lav*(.5+.6*lit),uLava);
    gl_FragColor=vec4(cc,1.); return;
  }
  float n=fbm(p*2.2+uSeed), coast=smoothstep(.5,.54,n), lat=abs(p.y), h=fbm(p*6.+3.);
  vec3 rock=mix(vec3(.26,.19,.14),vec3(.5,.42,.32),h);
  vec3 grn=mix(vec3(.1,.27,.08),vec3(.2,.42,.12),h);
  grn=mix(vec3(.55,.45,.28),grn,smoothstep(.15,.5,fbm(p*3.+11.)+ (1.-lat)*.25));
  vec3 land=mix(rock,grn,uGreen);
  land=mix(land,vec3(.93),smoothstep(.82,.93,lat+h*.08)*uOcean);
  vec3 ocean=mix(vec3(.01,.06,.2),vec3(.03,.22,.44),smoothstep(.2,.5,n));
  ocean=mix(ocean,vec3(.9,.93,.97),smoothstep(.86,.95,lat));
  vec3 surf=mix(land,ocean,(1.-coast)*uOcean);
  surf=mix(surf,vec3(.12,.09,.07),uDust*.85);
  vec3 c=surf*lit;
  float cl=smoothstep(.52,.8,fbm(p*3.+vec3(uTime*.015,0.,0.)));
  if(uDetail>.5) cl=clamp(texture2D(uDetailMap,vec2(vU.x+uTime*.0012+uSeed*.137,vU.y)).r*1.35,0.,1.);
  c=mix(c,vec3(1.)*(lit*1.05+.03),cl*uCloud);
  float city=smoothstep(.7,.88,fbm(p*30.))*coast*smoothstep(.25,.0,dif)*uCity*(1.-cl*uCloud);
  c+=vec3(1.5,1.0,.5)*city*1.7;
  float crack=pow(1.-abs(2.*fbm(p*3.5+uSeed+2.)-1.),6.), basin=smoothstep(.45,.6,fbm(p*1.8+uSeed+5.));
  vec3 lav=mix(vec3(.04,.02,.015),vec3(.2,.07,.03),h)+vec3(2.6,.75,.12)*(crack*.9+basin*.45);
  c=mix(c,lav*(.55+.6*lit),uLava);
  gl_FragColor=vec4(c,1.);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), m);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(r * 1.045, 64, 48), new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
    uniforms: { uSun: u.uSun, uColor: { value: col(0x5fa4ff) }, uK: { value: 1 } },
    vertexShader: 'varying vec3 vN,vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uSun,uColor; uniform float uK; varying vec3 vN,vV; void main(){ vec3 n=normalize(vN); float f=pow(1.-max(dot(normalize(vN),normalize(vV)),0.),3.); float d=smoothstep(-.3,.6,dot(n,normalize(uSun))); gl_FragColor=vec4(uColor*uK*f*(.25+d),f*uK*.9); }',
  }));
  if (photo === 'earth') atm.material.uniforms.uK.value = 0.72;
  const root = new THREE.Group();
  root.add(mesh, atm);
  return { root, mesh, atm, u, sun: u.uSun.value };
}


// a soft beam of light: it fades toward the ground, toward its sides and at the top, so it never shows a hard edge
export function softBeam(r0, r1, h, color = 0xfff0c8) {
  const u = { uColor: { value: col(color) }, uOp: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vN,vV; varying float vH; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vH=position.y/' + h.toFixed(3) + '+.5; gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOp; varying vec3 vN,vV; varying float vH; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.8); float v=smoothstep(0.,.4,vH)*(0.3+0.7*smoothstep(1.,.4,vH)); gl_FragColor=vec4(uColor*(.6+.6*f),f*v*uOp*1.7); }',
  });
  Object.defineProperty(m, 'opacity', { get() { return u.uOp.value; }, set(v) { u.uOp.value = v; }, configurable: true });
  return new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 32, 1, true), m);
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
  scene.clear();
}
