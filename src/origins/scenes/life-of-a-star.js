// Life of a star: six scenes from a collapsing nebula to a supernova and its remnants. Real physics, schematic pictures.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, raySprite, cloud, unitDir, planet } from '../kit.js';
import { SCENE_BUILDERS as SCENES } from './science-genesis-quran.js';
import { starfield } from './missions-apollo-voyager-cassini.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const zk = (camera, k = 1.7) => (camera.aspect < 1 ? k : 1);

SCENES.nebulacollapse = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 500);
  const r = rng(17), N = 9000, base = [];
  const gas = cloud(N, (i, o) => {
    unitDir(r, o); const cr = 12 + r() * 22, th = r() * 6.283, rr = 0.6 + Math.pow(r(), 0.6) * 12;
    base.push({ sx: o.x * cr, sy: o.y * cr, sz: o.z * cr, th, rr, y: (r() - 0.5) * 0.9 * (rr * 0.06), w: 0.6 / Math.pow(rr, 0.8) });
    const k = r(); o.x = o.y = o.z = 0; o.r = lerp(0.9, 0.4, k); o.g = lerp(0.35, 0.55, k); o.b = lerp(0.7, 1, k);
  }, { size: 0.35, vc: true, op: 0.55 });
  scene.add(gas);
  const core = glow(0xffc890, 1, 0.0, 2), halo = glow(0xff7a50, 1, 0.0, 1.4); scene.add(core, halo);
  const pos = gas.geometry.attributes.position;
  return (p, t) => {
    const f = ease(sstep(0.02, 0.85, p));
    for (let i = 0; i < N; i++) { const b = base[i], a = b.th + t * b.w * (0.1 + f * 1.4); pos.setXYZ(i, lerp(b.sx, Math.cos(a) * b.rr, f), lerp(b.sy, b.y, f), lerp(b.sz, Math.sin(a) * b.rr, f)); }
    pos.needsUpdate = true; gas.material.opacity = 0.45 + 0.25 * f;
    core.scale.setScalar(1 + f * 5); core.material.opacity = sstep(0.3, 0.9, p) * 0.95; halo.scale.setScalar(2 + f * 14); halo.material.opacity = sstep(0.2, 0.9, p) * 0.45;
    const k = zk(camera); camera.position.set(Math.sin(p * 0.6) * 10 * k, (14 - f * 4) * k, 30 * k); camera.lookAt(0, 0, 0);
  };
};

SCENES.starignites = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 500);
  const star = planet(1, { mode: 1, seed: 9, base: 0xffd890, photo: 'sun' }); star.u.uLava.value = 1; star.atm.visible = false; star.sun.set(0, 0, 1); scene.add(star.root);
  const halo = glow(0xfff0d0, 1, 0, 2), rays = raySprite(0xffe8c0, 1, 0), flash = glow(0xffffff, 40, 0, 2.4); scene.add(halo, rays, flash);
  const r = rng(23), N = 3000, base = [];
  const disc = cloud(N, (i, o) => { const rr = 3 + Math.pow(r(), 0.7) * 16, th = r() * 6.283; base.push({ rr, th, y: (r() - 0.5) * 0.4, w: 0.9 / Math.pow(rr, 0.9), v: 0.5 + r() }); o.x = o.y = o.z = 0; o.r = 1; o.g = 0.7; o.b = 0.5; }, { size: 0.3, vc: true, op: 0.7 });
  scene.add(disc);
  const jets = cloud(500, () => {}, { size: 0.28, color: 0xaad0ff, op: 0.8 }); scene.add(jets);
  const jd = Array.from({ length: 500 }, () => ({ o: r(), s: r() < 0.5 ? 1 : -1, sp: 0.5 + r(), sx: (r() - 0.5) * 0.6 }));
  const pos = disc.geometry.attributes.position, jp = jets.geometry.attributes.position;
  let sh = false;
  return (p, t) => {
    const ign = ease(sstep(0.35, 0.55, p)), wind = sstep(0.5, 1, p);
    star.root.scale.setScalar(0.6 + ign * 0.9); star.mesh.rotation.y = t * 0.1; star.u.uTime.value = t;
    for (let i = 0; i < N; i++) { const b = base[i], a = b.th + t * b.w, rr = b.rr * (1 + wind * 1.6 * b.v * (b.rr / 19)); pos.setXYZ(i, Math.cos(a) * rr, b.y, Math.sin(a) * rr); }
    pos.needsUpdate = true; disc.material.opacity = 0.7 * (1 - wind * 0.45); disc.rotation.x = 0.35;
    for (let i = 0; i < 500; i++) { const d = jd[i], q = (d.o + t * 0.25 * d.sp) % 1; jp.setXYZ(i, d.sx * q * 2, d.s * (1 + q * 20), d.sx * q); }
    jp.needsUpdate = true; jets.material.opacity = sstep(0.1, 0.4, p) * (1 - ign * 0.6) * 0.8;
    halo.scale.setScalar(5 + ign * 12); halo.material.opacity = (0.25 + ign * 0.6) * (0.9 + 0.1 * Math.sin(t * 3)); rays.scale.setScalar(10 + ign * 26); rays.material.opacity = ign * 0.45; rays.material.rotation = t * 0.03;
    flash.material.opacity = Math.sin(clamp((p - 0.35) / 0.2) * Math.PI) * 0.7;
    if (!sh && p > 0.4) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera); camera.position.set(Math.sin(p * 0.5) * 9 * k, 9 * k, 24 * k); camera.lookAt(0, 0, 0);
  };
};

SCENES.mainsequence = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 500);
  const mk = (rad, base, x, tint, size) => { const s = planet(rad, { mode: 1, seed: 5 + x, base, photo: 'sun' }); s.u.uLava.value = 1; s.atm.visible = false; s.sun.set(0, 0, 1); s.root.position.set(x, 0, 0); scene.add(s.root); const g = glow(tint, size, 0.55, 1.4); g.position.set(x, 0, 0); scene.add(g); return { s, g }; };
  const dwarf = mk(1.2, 0xff6a3a, -18, 0xff5a30, 7), sun = mk(2.6, 0xffd070, 0, 0xffd890, 13), blue = mk(6.5, 0x9ac0ff, 22, 0x8ab8ff, 30);
  const labels = ['Red dwarf: lives for trillions of years', 'Sun-like star: about ten billion years', 'Massive star: only a few million years'];
  let sh = false;
  return (p, t) => {
    [dwarf, sun, blue].forEach((o, i) => { o.s.mesh.rotation.y = t * 0.08; o.s.u.uTime.value = t; o.g.material.opacity = 0.4 + 0.15 * Math.sin(t * 1.4 + i); });
    const seg = p < 0.34 ? 0 : p < 0.67 ? 1 : 2; c.label(labels[seg]);
    const tx = [-18, 0, 22][seg], tgt = lerp(0, 0, 0);
    camera.userData.x = (camera.userData.x ?? tx); camera.userData.x += (tx - camera.userData.x) * 0.04;
    const k = zk(camera, 1.5);
    camera.position.set(camera.userData.x * 0.9 + Math.sin(t * 0.1) * 3, 4 * k, (seg === 2 ? 34 : 26) * k); camera.lookAt(camera.userData.x, 0, 0);
    if (!sh && p > 0.02) { sh = true; c.sfx('shimmer'); }
  };
};

SCENES.giantstar = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010104); starfield(scene, 1200, 500);
  const S = planet(1, { mode: 1, seed: 5, base: 0xff6a30, photo: 'sun' }); S.u.uLava.value = 1; S.atm.visible = false; S.sun.set(0, 0, 1); scene.add(S.root);
  const halo = glow(0xff5a20, 1, 0.5, 1.4); scene.add(halo);
  const layers = [[1.0, 0xffe8c0, 'Iron'], [1.5, 0xffb060, 'Silicon and sulphur'], [2.0, 0xff7a40, 'Oxygen and neon'], [2.6, 0xe0445a, 'Carbon'], [3.3, 0xa03a9a, 'Helium'], [4.0, 0x4a5ac8, 'Hydrogen']].map(([rr, cc, name]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(rr, 40, 28), new THREE.MeshBasicMaterial({ color: col(cc, 0.9), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide })); scene.add(m); return { m, name, rr }; });
  const cut = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 })); cut.position.z = 0.05; scene.add(cut);
  let sh = false;
  return (p, t) => {
    const giant = ease(sstep(0.04, 0.5, p)), onion = ease(sstep(0.52, 0.92, p));
    const R = lerp(1, 9, giant) * (1 - onion * 0.55);
    S.root.scale.setScalar(R); S.mesh.rotation.y = t * 0.05; S.u.uTime.value = t; S.root.visible = onion < 0.98;
    halo.scale.setScalar(R * 3.2); halo.material.opacity = 0.3 + 0.1 * Math.sin(t) - onion * 0.25;
    layers.forEach((L, i) => { const k = sstep(0.55 + (5 - i) * 0.06, 0.7 + (5 - i) * 0.06, p); L.m.material.opacity = k * 0.4; L.m.scale.setScalar(lerp(0.2, 1, k)); L.m.rotation.y = t * 0.05 * (i + 1); L.m.visible = k > 0.01; });
    const idx = Math.min(5, Math.floor(sstep(0.55, 0.95, p) * 6));
    c.label(p > 0.55 ? `Layer: ${layers[5 - idx > 5 ? 5 : 5 - idx].name}` : (p > 0.08 ? 'The outer layers swell' : ''));
    if (!sh && p > 0.55) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera, 1.6); camera.position.set(Math.sin(p * 0.5) * 5 * k, 6 * k, (12 + R * 1.6) * k); camera.lookAt(0, 0, 0);
  };
};

SCENES.supernova = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010106); starfield(scene, 1500, 600);
  const core = glow(0xcfe0ff, 5, 1, 2.6); scene.add(core);
  const flash = glow(0xffffff, 120, 0, 3), wave = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: col(0xffd8a0, 1.6), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(flash, wave);
  const r = rng(29), N = 7000, d = [];
  const debris = cloud(N, (i, o) => { unitDir(r, o); d.push({ x: o.x, y: o.y, z: o.z, s: 0.3 + Math.pow(r(), 0.7) }); o.x = o.y = o.z = 0; const m = r(); o.r = lerp(1, 0.35, m); o.g = lerp(0.6, 0.45, m * m); o.b = lerp(0.3, 1, m); }, { size: 0.4, vc: true, op: 0.9 });
  scene.add(debris);
  const pos = debris.geometry.attributes.position; let boomed = false;
  return (p, t) => {
    const BANG = 0.3, k = clamp((p - BANG) / (1 - BANG));
    const pre = p < BANG; const shrink = pre ? 1 - ease(p / BANG) * 0.85 : 0;
    core.scale.setScalar(pre ? 2 + 8 * shrink + Math.sin(t * 20) * 0.1 * (1 - shrink) : 6 * (1 - sstep(0, 0.4, k))); core.material.opacity = pre ? 0.9 : 1 - sstep(0.15, 0.6, k);
    if (!boomed && p >= BANG) { boomed = true; c.sfx('boom'); }
    flash.material.opacity = p >= BANG ? Math.pow(1 - sstep(0, 0.25, k), 1.5) * 0.85 : 0;
    const R = Math.pow(k, 0.7) * 30;
    for (let i = 0; i < N; i++) { const q = d[i]; pos.setXYZ(i, q.x * R * q.s, q.y * R * q.s, q.z * R * q.s); }
    pos.needsUpdate = true; debris.visible = p >= BANG; debris.material.opacity = 0.9 * (1 - sstep(0.75, 1, k) * 0.4);
    wave.position.set(0, 0, 0); wave.scale.setScalar(0.1 + k * 34); wave.material.opacity = p >= BANG ? (1 - sstep(0, 0.6, k)) * 0.8 : 0; wave.lookAt(camera.position);
    const z = zk(camera); camera.position.set(Math.sin(p * 0.5) * 6 * z, 5 * z, (14 + k * 26) * z); camera.lookAt(0, 0, 0);
  };
};

function accretionMat() {
  return new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uT; varying vec2 vU; void main(){ vec2 q=vU-.5; float r=length(q)*2.; float a=atan(q.y,q.x); float t=smoothstep(.3,.36,r)*smoothstep(1.,.55,r); float swirl=.55+.45*sin(a*3.+uT*1.4-r*18.); float doppler=.6+.4*cos(a-.6); vec3 c=mix(vec3(1.,.95,.8),vec3(1.,.4,.1),smoothstep(.3,.9,r)); gl_FragColor=vec4(c*swirl*doppler*2.2*t,t); }' });
}
SCENES.blackhole = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x000004);
  const bg = starfield(scene, 2500, 500);
  const A = new THREE.Group(), B = new THREE.Group(); scene.add(A, B);
  // a neutron star with lighthouse beams
  const ns = glow(0xcfe4ff, 2.2, 1, 2.8); A.add(ns);
  const beams = [1, -1].map((s) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.5, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: col(0x9ac0ff, 1.5), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.y = s * 15; m.rotation.x = s > 0 ? Math.PI : 0; return m; });
  const pul = new THREE.Group(); beams.forEach((b) => pul.add(b)); pul.rotation.z = 0.5; A.add(pul);
  // a black hole with an accretion disc and a bent (lensed) disc
  const hole = new THREE.Mesh(new THREE.SphereGeometry(3, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000 })); B.add(hole);
  const mat = accretionMat(), mat2 = accretionMat();
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), mat); disc.rotation.x = -Math.PI / 2 + 0.12; B.add(disc);
  const lensed = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), mat2); lensed.rotation.set(0, 0, 0); lensed.position.z = -0.2; B.add(lensed);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.05, 3.22, 96), new THREE.MeshBasicMaterial({ color: col(0xffe8c0, 2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); B.add(ring);
  const rg = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.0, 96), new THREE.MeshBasicMaterial({ color: col(0xffc890, 1.4), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); B.add(rg);
  let sh = false;
  return (p, t) => {
    const first = p < 0.42; A.visible = first; B.visible = !first;
    c.veil(Math.sin(clamp((p - 0.38) / 0.1) * Math.PI) * 0.98 * (p > 0.38 && p < 0.48 ? 1 : 0));
    c.label(first ? 'Neutron star: a city-sized ball, as dense as an atomic nucleus' : 'Black hole: light cannot escape');
    const z = zk(camera, 1.5);
    if (first) {
      pul.rotation.y = t * 2.4; ns.scale.setScalar(2.2 + Math.sin(t * 12) * 0.12);
      camera.position.set(Math.sin(p) * 5 * z, 4 * z, 22 * z); camera.lookAt(0, 0, 0);
    } else {
      const k = (p - 0.42) / 0.58; mat.uniforms.uT.value = t; mat2.uniforms.uT.value = t;
      lensed.lookAt(camera.position); ring.lookAt(camera.position); rg.lookAt(camera.position);
      if (!sh) { sh = true; c.sfx('shimmer'); }
      camera.position.set(Math.sin(k * 0.8) * 4 * z, (3 + k * 2) * z, 22 * z); camera.lookAt(0, 0, 0);
    }
    bg.rotation.y = t * 0.002;
  };
};
