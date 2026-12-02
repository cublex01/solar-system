// Exoplanets: six scenes. Pictures are artist's impressions; the sizes, orbits and facts are what astronomers have measured.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, raySprite, cloud, unitDir, planet, skin } from '../kit.js';
import { SCENE_BUILDERS as SCENES } from './science-genesis-quran.js';
import { gasGiant, starfield } from './missions-apollo-voyager-cassini.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const zk = (camera, k = 1.7) => (camera.aspect < 1 ? k : 1);
const star = (rad, base, seed = 5) => { const s = planet(rad, { mode: 1, seed, base, photo: 'sun' }); s.u.uLava.value = 1; s.atm.visible = false; s.sun.set(0, 0, 1); return s; };
const AI = 'Artist’s impression';

SCENES.transit = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 900, 500);
  const S = star(3.2, 0xffd890); scene.add(S.root);
  const g = glow(0xffe0a0, 14, 0.6, 1.6); g.position.z = -0.5; scene.add(g);
  const pl = new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 24), new THREE.MeshBasicMaterial({ color: 0x000000 })); pl.position.z = 3.4; scene.add(pl);
  // the light curve, drawn as the planet crosses
  const N = 160, pts = [];
  const dip = (u) => 1 - 0.12 * sstep(0.08, 0.14, u) * (1 - sstep(0.86, 0.92, u));
  for (let i = 0; i < N; i++) { const u = i / (N - 1); pts.push(V(-9 + 18 * u, -8 + dip(u) * 2.6, 0)); }
  const lg = new THREE.BufferGeometry().setFromPoints(pts);
  const curve = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x7ee0c8 })); scene.add(curve);
  const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(-9, -8.4, 0), V(9, -8.4, 0)]), new THREE.LineBasicMaterial({ color: 0x4a5a8a, transparent: true, opacity: 0.6 })); scene.add(axis);
  const dot = glow(0x7ee0c8, 0.9, 1, 1.8); scene.add(dot);
  let sh = false;
  return (p, t) => {
    S.mesh.rotation.y = t * 0.05; S.u.uTime.value = t;
    const u = clamp((p - 0.06) / 0.88); pl.position.x = lerp(-7, 7, u); pl.position.y = lerp(0.6, -0.4, u) + 0.2;
    const n = Math.max(2, Math.floor(u * N)); lg.setDrawRange(0, n);
    const i = Math.min(N - 1, n - 1); dot.position.copy(pts[i]);
    g.material.opacity = 0.55 - 0.1 * Math.abs(Math.sin(u * 3)) * (dip(u) < 1 ? 1 : 0);
    c.label('The star dims a little as the planet passes in front');
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera); camera.position.set(0, -1.5, 19 * k); camera.lookAt(0, -2.2, 0);
  };
};

SCENES.proxima = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 500);
  scene.add(new THREE.AmbientLight(0x181c28, 0.5));
  const S = star(5, 0xff5a30, 3); S.root.position.set(-14, 2, -8); scene.add(S.root);
  const sg = glow(0xff6a40, 26, 0.55, 1.5); sg.position.copy(S.root.position); scene.add(sg);
  const P = planet(1.6, { seed: 8 }); P.u.uOcean.value = 0.5; P.u.uGreen.value = 0.1; P.u.uCloud.value = 0.3; P.sun.set(-1, 0.2, 0.3); P.atm.material.uniforms.uColor.value.set(1, 0.6, 0.4); scene.add(P.root);
  const flares = Array.from({ length: 3 }, () => { const f = glow(0xffb070, 1, 0, 2.2); scene.add(f); return f; });
  const arcs = cloud(220, () => {}, { size: 0.35, color: 0xff9a60, op: 0.8 }); scene.add(arcs);
  const r = rng(4), ad = Array.from({ length: 220 }, () => ({ o: r(), a: r() * 6.28 }));
  let sh = false;
  return (p, t) => {
    S.mesh.rotation.y = t * 0.03; S.u.uTime.value = t;
    const a = 3.4 + t * 0.35; P.root.position.set(6 + Math.cos(a) * 3, -0.6, Math.sin(a) * 3 - 2); P.mesh.rotation.y = 0.6; P.u.uTime.value = t;
    // flares leap off the star now and then
    const ph = (t * 0.22) % 1; const fl = Math.sin(clamp(ph / 0.5) * Math.PI);
    flares.forEach((f, i) => { const ang = i * 2.1 + Math.floor(t * 0.22) * 1.3; f.position.set(S.root.position.x + Math.cos(ang) * 5.2, S.root.position.y + Math.sin(ang) * 5.2, S.root.position.z + 1); f.material.opacity = fl * 0.9; f.scale.setScalar(2 + fl * 7); });
    const ap = arcs.geometry.attributes.position; for (let i = 0; i < 220; i++) { const q = ad[i], k = (q.o + t * 0.15) % 1, ang = q.a; ap.setXYZ(i, S.root.position.x + Math.cos(ang) * (5 + k * 9 * fl), S.root.position.y + Math.sin(ang) * (5 + k * 9 * fl), S.root.position.z + 1); } ap.needsUpdate = true; arcs.material.opacity = 0.7 * fl;
    c.label(AI + ': Proxima b orbits every 11 days');
    if (!sh && p > 0.2) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera); camera.position.set((Math.sin(p * 0.6) * 3) * k, 4 * k, 24 * k); camera.lookAt(-2, 0, -2);
  };
};

SCENES.trappist = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 500);
  scene.add(new THREE.AmbientLight(0x202838, 0.5)); const L = new THREE.PointLight(0xff7a50, 60, 80, 1.2); scene.add(L);
  const S = star(1.6, 0xff4a28, 6); scene.add(S.root); const sg = glow(0xff5a30, 12, 0.6, 1.5); scene.add(sg);
  const cols = [0xc89a78, 0xd8b890, 0x7aa0d0, 0x9ac088, 0x8aa8e0, 0xc8d8f0, 0xa89090];
  const rad = [2.8, 3.8, 5.4, 7.0, 9.2, 11.6, 15.5], sz = [0.5, 0.5, 0.42, 0.55, 0.6, 0.65, 0.4];
  const orb = (rr, op) => { const pts = []; for (let i = 0; i <= 120; i++) pts.push(Math.cos(i / 120 * 6.283) * rr, 0, Math.sin(i / 120 * 6.283) * rr); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x6a80d8, transparent: true, opacity: op, blending: THREE.AdditiveBlending })); };
  const worlds = rad.map((rr, i) => { scene.add(orb(rr, 0.28)); const m = new THREE.Mesh(new THREE.SphereGeometry(sz[i], 28, 20), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.9 })); scene.add(m); skin(m, ['moon', 'venus', 'mercury', 'moon', 'venus', 'mercury', 'moon'][i], cols[i], 1.7); return { m, rr, w: 1.1 / Math.pow(rr, 1.5) * 5, a: i * 1.3 }; });
  const merc = orb(20, 0.55); merc.material.color.set(0xffd890); scene.add(merc);
  const mg = glow(0xffd890, 1.2, 0, 1.4); mg.position.set(20, 0, 0); scene.add(mg);
  let sh = false;
  return (p, t) => {
    S.mesh.rotation.y = t * 0.05; S.u.uTime.value = t;
    worlds.forEach((w) => { const a = w.a + t * w.w; w.m.position.set(Math.cos(a) * w.rr, 0, Math.sin(a) * w.rr); });
    merc.material.opacity = 0.2 + 0.4 * sstep(0.3, 0.7, p); mg.material.opacity = sstep(0.3, 0.7, p) * 0.9;
    c.label(p < 0.4 ? AI + ': seven worlds around one dim star' : 'All seven orbits fit inside Mercury’s orbit (gold ring)');
    if (!sh && p > 0.1) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera, 1.4); camera.position.set(Math.sin(p * 0.5) * 8 * k, (20 - p * 3) * k, (24 - p * 4) * k); camera.lookAt(0, 0, 0);
  };
};

SCENES.kepler452 = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1200, 500);
  const L = new THREE.DirectionalLight(0xfff0d8, 3); L.position.set(-20, 6, 12); scene.add(L, new THREE.AmbientLight(0x202838, 0.5));
  const sg = glow(0xffe8b8, 60, 0.6, 1.6); sg.position.set(-40, 6, -30); scene.add(sg);
  const E = planet(2, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.3, 0.5); E.root.position.set(-5, 0, 0); scene.add(E.root);
  const K = planet(3.2, { seed: 17 }); K.u.uOcean.value = 0.35; K.u.uGreen.value = 0.15; K.u.uCloud.value = 0.55; K.sun.set(-1, 0.3, 0.5); K.atm.material.uniforms.uColor.value.set(0.7, 0.8, 1); K.root.position.set(5.5, 0, 0); scene.add(K.root);
  let sh = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.08; K.mesh.rotation.y = t * 0.06; E.u.uTime.value = K.u.uTime.value = t;
    const reveal = ease(sstep(0.15, 0.55, p)); K.root.scale.setScalar(0.4 + reveal * 0.6); K.root.position.x = lerp(14, 5.5, reveal);
    c.label(p < 0.3 ? 'Earth' : AI + ': Kepler-452b, about 1.6 times wider than Earth');
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera); camera.position.set(Math.sin(p * 0.4) * 2, 1.5, 18 * k); camera.lookAt(0, 0, 0);
  };
};

SCENES.hotjupiter = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1400, 600);
  scene.add(new THREE.AmbientLight(0x303848, 0.6));
  // 1. a hot Jupiter, glowing on its star-facing side
  const A = new THREE.Group(); A.position.x = -42; scene.add(A);
  const sA = glow(0xfff0d0, 50, 0.7, 1.8); sA.position.set(-14, 2, -8); A.add(sA);
  const hj = gasGiant(5, ['#e8a070', '#ffd0a0', '#c86a3a', '#f0b080', '#a04a28'], 5); A.add(hj.g); skin(hj.mesh, 'jupiter', 0xff9a6a, 1.2); const hglow = glow(0xff6a30, 15, 0.45, 1.6); A.add(hglow);
  const dl = new THREE.DirectionalLight(0xfff0d8, 3); dl.position.set(-20, 4, 6); scene.add(dl);
  // 2. a lava world
  const B = new THREE.Group(); B.position.x = 0; scene.add(B);
  const lv = planet(3.4, { seed: 31 }); lv.u.uLava.value = 1; lv.u.uCloud.value = 0; lv.atm.material.uniforms.uColor.value.set(1, 0.4, 0.15); lv.sun.set(-1, 0.2, 0.4); B.add(lv.root);
  const lr = new THREE.PointLight(0xff6a20, 25, 40); B.add(lr);
  // 3. a planet circling two suns
  const Cg = new THREE.Group(); Cg.position.x = 42; scene.add(Cg);
  const s1 = glow(0xffe0a0, 9, 1, 2.2), s2 = glow(0xff9a60, 6, 1, 2); Cg.add(s1, s2);
  const cp = planet(1.4, { seed: 44 }); cp.u.uOcean.value = 0.6; cp.u.uGreen.value = 0.2; cp.sun.set(-1, 0.2, 0.5); Cg.add(cp.root);
  let sh = false;
  const labels = [AI + ': a hot Jupiter, a giant planet circling in days', AI + ': a lava world', AI + ': a planet with two suns'];
  return (p, t) => {
    hj.mesh.rotation.y = t * 0.1; lv.mesh.rotation.y = t * 0.05; lv.u.uTime.value = t; cp.u.uTime.value = t;
    const a = t * 0.9; s1.position.set(Math.cos(a) * 2.4, Math.sin(a) * 0.5, -6 + Math.sin(a) * 2); s2.position.set(-Math.cos(a) * 4.4, -Math.sin(a) * 0.9, -6 - Math.sin(a) * 3.5);
    cp.root.position.set(Math.cos(t * 0.35) * 7, 0, Math.sin(t * 0.35) * 7 - 6);
    hglow.material.opacity = 0.4 + 0.1 * Math.sin(t * 2);
    const seg = p < 0.34 ? 0 : p < 0.67 ? 1 : 2; c.label(labels[seg]);
    const x = lerp(-42, 42, ease(sstep(0.0, 1, p))) ;
    const tx = [-42, 0, 42][seg]; camera.userData.x = (camera.userData.x ?? tx); camera.userData.x += (tx - camera.userData.x) * 0.045;
    if (!sh && p > 0.02) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera, 1.5); camera.position.set(camera.userData.x + Math.sin(t * 0.1) * 2, 3 * k, 18 * k); camera.lookAt(camera.userData.x, 0, 0);
  };
};

// a transit spectrum: starlight through an atmosphere, with gases carving dark lines
SCENES.exospectrum = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); starfield(scene, 1000, 500);
  const S = star(5, 0xffd890, 9); S.root.position.set(0, 4, -6); scene.add(S.root);
  const sg = glow(0xffe0a0, 24, 0.55, 1.5); sg.position.copy(S.root.position); scene.add(sg);
  const pl = new THREE.Mesh(new THREE.SphereGeometry(1.9, 40, 28), new THREE.MeshBasicMaterial({ color: 0x000000 })); pl.position.set(0, 4, -2); scene.add(pl);
  const rim = new THREE.Mesh(new THREE.SphereGeometry(2.1, 40, 28), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { uC: { value: col(0xaad0ff, 1.5) } }, vertexShader: 'varying vec3 vN,vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform vec3 uC; varying vec3 vN,vV; void main(){ float f=pow(1.-max(dot(normalize(vN),normalize(vV)),0.),2.2); gl_FragColor=vec4(uC*f,f); }' })); rim.position.copy(pl.position); scene.add(rim);
  const spec = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.8), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uK,uT; varying vec2 vU; vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }\nfloat line(float x,float c,float w){ return exp(-pow((x-c)/w,2.)); }\nvoid main(){ vec3 c=hue(.78*(1.-vU.x)); float d=0.; d+=line(vU.x,.22,.006)*.9; d+=line(vU.x,.31,.008)*.7; d+=line(vU.x,.47,.006)*.8; d+=line(vU.x,.58,.01)*.6; d+=line(vU.x,.74,.007)*.9; d+=line(vU.x,.83,.009)*.6; c*= (1.-clamp(d*uK,0.,1.)*.95); c*=.85+.15*sin(uT*2.+vU.x*40.); gl_FragColor=vec4(c*1.2,1.); }' }));
  spec.position.set(0, -4.2, 0); scene.add(spec);
  const frame = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(-8, -3.3, 0), V(8, -3.3, 0), V(8, -5.1, 0), V(-8, -5.1, 0), V(-8, -3.3, 0)]), new THREE.LineBasicMaterial({ color: 0x7ee0c8, transparent: true, opacity: 0.5 })); scene.add(frame);
  const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 2.2, -2), V(0, -3.3, 0)]), new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending })); scene.add(beam);
  let sh = false;
  return (p, t) => {
    S.mesh.rotation.y = t * 0.04; S.u.uTime.value = t;
    spec.material.uniforms.uK.value = ease(sstep(0.25, 0.75, p)); spec.material.uniforms.uT.value = t;
    rim.material.uniforms.uC.value.setRGB(0.4 + 0.2 * Math.sin(t), 0.7, 1);
    c.label(p < 0.3 ? 'Starlight passes through the planet’s thin atmosphere' : 'Dark lines show which gases are there');
    if (!sh && p > 0.3) { sh = true; c.sfx('shimmer'); }
    const k = zk(camera, 1.5); camera.position.set(Math.sin(p * 0.4) * 1.5, 0, 17 * k); camera.lookAt(0, 0, 0);
  };
};
