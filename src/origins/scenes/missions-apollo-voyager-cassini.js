// Space missions: Apollo 11, Voyager and Cassini. Stylised, not to scale: the facts are real, the geometry is schematic.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, col, glow, raySprite, puff, cloud, unitDir, skyDome, sea, planet, fbm2, figure, photoTex, skin } from '../kit.js';
import { SCENE_BUILDERS as SCENES } from './science-genesis-quran.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
function stars(scene, n = 1500, R = 300) {
  const r = rng(7);
  const s = cloud(n, (i, o) => { unitDir(r, o); const k = R * (0.8 + r() * 0.2); o.x *= k; o.y *= k; o.z *= k; const b = 0.5 + r() * 0.8; o.r = b; o.g = b; o.b = b; }, { size: 2.2, vc: true });
  s.material.sizeAttenuation = false;
  scene.add(s);
  return s;
}
const sunLight = (scene, k = 2.6) => { const d = new THREE.DirectionalLight(0xfff4e0, k); d.position.set(-30, 12, 18); scene.add(d, new THREE.AmbientLight(0x202838, 0.5)); return d; };

// ---------- shared pieces ----------
function bandTexture(stops, seed, spot) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'), r = rng(seed);
  for (let y = 0; y < 256; y++) {
    const t = y / 255, n = fbm2(t * 9, seed, 3), k = Math.min(stops.length - 1, Math.floor((n * 0.9 + t * 0.4) * stops.length) % stops.length);
    x.fillStyle = stops[k]; x.fillRect(0, y, 512, 1);
  }
  x.globalAlpha = 0.35;
  for (let i = 0; i < 260; i++) { x.fillStyle = stops[(r() * stops.length) | 0]; x.fillRect(r() * 512, r() * 256, 30 + r() * 90, 1 + r() * 3); }
  x.globalAlpha = 1;
  if (spot) { const g = x.createRadialGradient(360, 150, 2, 360, 150, 26); g.addColorStop(0, spot); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(360, 150, 34, 18, 0, 0, 6.3); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function gasGiant(r, stops, seed, spot, photo) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.MeshStandardMaterial({ map: bandTexture(stops, seed, spot), roughness: 1, metalness: 0 }));
  g.add(m);
  if (photo) photoTex(`${photo}.jpg`).then((t) => { if (t) { m.material.map = t; m.material.needsUpdate = true; } });
  const atm = new THREE.Mesh(new THREE.SphereGeometry(r * 1.025, 48, 32), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { uC: { value: col(0xffe8c0, 0.7) } }, vertexShader: 'varying vec3 vN,vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform vec3 uC; varying vec3 vN,vV; void main(){ float f=pow(1.-max(dot(normalize(vN),normalize(vV)),0.),3.); gl_FragColor=vec4(uC*f,f*.6); }' }));
  g.add(atm);
  return { g, mesh: m };
}
function ringMesh(inner, outer, photo) {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 160, 1), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uRi: { value: inner / outer }, uTex: { value: null }, uPhoto: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uRi,uPhoto; uniform sampler2D uTex; varying vec2 vU; void main(){ float r=length(vU-.5)*2.; float t=(r-uRi)/(1.-uRi); if(uPhoto>.5){ if(t<0.||t>1.) discard; vec4 s=texture2D(uTex,vec2(t,.5)); gl_FragColor=vec4(s.rgb*1.1,s.a); return; } float b=.5+.5*sin(t*70.)*sin(t*27.+1.2); float gap=smoothstep(.0,.03,abs(t-.62)-.03); float a=smoothstep(0.,.05,t)*smoothstep(1.,.93,t)*(.35+.6*b)*(.25+.75*gap); vec3 c=mix(vec3(.62,.55,.42),vec3(.9,.82,.66),b); gl_FragColor=vec4(c,a*.85); }',
  }));
  m.rotation.x = -Math.PI / 2;
  if (photo) photoTex('saturn_ring.png').then((t) => { if (t) { m.material.uniforms.uTex.value = t; m.material.uniforms.uPhoto.value = 1; } });
  return m;
}
function probe(scale = 1) {
  const g = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ color: 0xd8b060, roughness: 0.4, metalness: 0.7, emissive: 0x201408 }), white = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.5, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.45, 10), foil); g.add(body);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), white); dish.scale.set(0.9, 0.5, 0.9); dish.position.y = 0.3; g.add(dish);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), white); feed.position.y = 0.6; g.add(feed);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.2, 4), white); boom.rotation.z = Math.PI / 2; boom.position.set(1.2, -0.1, 0); g.add(boom);
  const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 8), foil); rtg.rotation.z = Math.PI / 2; rtg.position.set(-0.9, -0.15, 0.2); g.add(rtg);
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.3), white); cam.position.set(2.3, -0.1, 0); g.add(cam);
  g.scale.setScalar(scale);
  return g;
}
function lunarTerrain(seed = 4, size = 120, color = 0x8a8884) {
  const geo = new THREE.PlaneGeometry(size, size, 140, 140); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, r = rng(seed), cr = Array.from({ length: 34 }, () => ({ x: (r() - 0.5) * size, z: (r() - 0.5) * size, rad: 2 + r() * 9, d: 0.5 + r() * 1.3 }));
  const hf = (x, z) => { let h = (fbm2(x * 0.06, z * 0.06, seed) - 0.5) * 3.5 + (fbm2(x * 0.4, z * 0.4, seed + 3) - 0.5) * 0.35; for (const c of cr) { const d = Math.hypot(x - c.x, z - c.z) / c.rad; if (d < 1.25) h -= c.d * (d < 1 ? (1 - d * d) : 0) - (d > 0.85 && d < 1.25 ? c.d * 0.25 * (1 - Math.abs(d - 1.05) / 0.2 > 0 ? 1 - Math.abs(d - 1.05) / 0.2 : 0) : 0); } return h; };
  for (let i = 0; i < p.count; i++) p.setY(i, hf(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  return { mesh, hf };
}
function lander(scale = 1) {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8a848, roughness: 0.45, metalness: 0.7, emissive: 0x2a1a06 }), grey = new THREE.MeshStandardMaterial({ color: 0xb8b8bc, roughness: 0.6, metalness: 0.4 });
  const desc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 1.3, 8), gold); desc.position.y = 1.5; g.add(desc);
  const asc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.5, 8), grey); asc.position.y = 3; g.add(asc);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), grey); leg.position.set(Math.cos(a) * 1.9, 0.9, Math.sin(a) * 1.9); leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(leg); const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.07, 10), grey); pad.position.set(Math.cos(a) * 2.5, 0.04, Math.sin(a) * 2.5); g.add(pad); }
  g.scale.setScalar(scale);
  return g;
}

// ================= APOLLO 11 =================
SCENES.apolloLaunch = (c) => {
  const { scene, camera } = c;
  const sky = skyDome(); scene.add(sky.mesh);
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a3020, 0.9), sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(30, 40, 20); scene.add(hemi, sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshStandardMaterial({ color: 0x4a6a3a, roughness: 1 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f4, roughness: 0.5 }), black = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.6 });
  const rocket = new THREE.Group();
  const s1 = new THREE.Group(); const b1 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 11, 24), white); b1.position.y = 5.5; s1.add(b1);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 1.6), black); const a = i * Math.PI / 2; f.position.set(Math.cos(a) * 1.7, 1.2, Math.sin(a) * 1.7); f.rotation.y = -a; s1.add(f); }
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.51, 1.51, 2, 24), black); band.position.y = 8.5; s1.add(band);
  rocket.add(s1);
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 6, 24), white); s2.position.y = 14; rocket.add(s2);
  const s3 = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 4, 24), white); s3.position.y = 19; rocket.add(s3);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 20), white); cap.position.y = 22.3; rocket.add(cap);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.6, 5), black); tower.position.y = 25; rocket.add(tower);
  scene.add(rocket);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: col(0xffa040, 1.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); flame.rotation.x = Math.PI; scene.add(flame);
  const fg = glow(0xffc070, 12, 0.9, 2); scene.add(fg);
  const smoke = []; const r = rng(5); for (let i = 0; i < 40; i++) { const s = puff(0xe8e8ec, 10 + r() * 8, 0); s.userData = { a: r() * 6.28, o: r() }; smoke.push(s); scene.add(s); }
  const sepS1 = new THREE.Group(); let sepDone = false;
  let sh = false;
  return (p, t) => {
    const alt = Math.pow(sstep(0.04, 1, p), 1.9) * 380;
    const lift = alt * 1.0;
    rocket.position.set(0, lift, 0); rocket.rotation.z = -sstep(0.45, 1, p) * 0.45;
    const sep = p > 0.58;
    s1.visible = !sep;
    if (sep && !sepDone) { sepDone = true; c.sfx('boom'); }
    flame.position.set(rocket.position.x, lift - 4.5, 0); flame.scale.set(1 + Math.sin(t * 40) * 0.05, 1 + Math.sin(t * 33) * 0.1, 1);
    const burn = p > 0.03; flame.visible = burn && !sep; fg.visible = burn; fg.position.set(0, lift - (sep ? -3 : 1), 0); fg.material.opacity = sep ? 0.5 : 0.95;
    if (!sh && p > 0.04) { sh = true; c.sfx('rumble'); }
    smoke.forEach((s) => { const u = s.userData, k = (u.o + t * 0.25) % 1, early = 1 - sstep(0, 0.35, p); s.position.set(Math.cos(u.a) * (3 + k * 30) * (0.4 + early), 1 + k * 8 * early, Math.sin(u.a) * (3 + k * 30) * (0.4 + early)); s.material.opacity = (1 - k) * 0.5 * early * sstep(0.02, 0.08, p); });
    const h = clamp(alt / 300);
    sky.u.uTop.value.copy(C(0x2a5fb0)).lerp(C(0x000000), h); sky.u.uMid.value.copy(C(0x9cc4ee)).lerp(C(0x02030a), Math.min(1, h * 1.3)); sky.u.uBot.value.copy(sky.u.uMid.value).multiplyScalar(0.7);
    sky.u.uSunCol.value.copy(col(0xffe2b0)); sky.u.uStars.value = sstep(0.55, 1, p); sky.u.uTime.value = t;
    sky.mesh.position.copy(camera.position);
    camera.position.set(28 - sstep(0.4, 1, p) * 10, 4 + lift * 0.55 + 4, 38 + lift * 0.1); camera.lookAt(0, lift + 4, 0);
    ground.visible = alt < 340;
  };
};

SCENES.apolloTrans = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); stars(scene); sunLight(scene);
  const E = planet(3.4, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.3, 0.6); E.root.position.set(-15, 0, 0); scene.add(E.root);
  const M = planet(1.0, { mode: 1, seed: 2, base: 0x9a9690, photo: 'moon' }); M.atm.visible = false; M.sun.set(-1, 0.3, 0.6); M.root.position.set(17, 1, -3); scene.add(M.root);
  const curve = new THREE.CatmullRomCurve3([V(-11.5, 0, 0), V(-4, 3.5, 2), V(8, 3, 2), V(17, 3.4, 1), V(20, 0.4, -4), V(14, -3.4, -6), V(2, -3, -2), V(-9, -0.5, 1)]);
  const lp = curve.getPoints(220), line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending })); scene.add(line);
  const ship = glow(0xfff0c0, 1.3, 1, 2), trail = cloud(70, () => {}, { size: 0.2, color: 0xffe0a0, op: 0.7 }); scene.add(ship, trail);
  const sun = glow(0xffe2b0, 60, 0.7, 1.4); sun.position.set(-70, 10, 20); scene.add(sun);
  let sh = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.1; E.u.uTime.value = t;
    const u = 0.5 * Math.min(1, p * 1.05);                    // out to the Moon (the return leg comes after)
    const pt = curve.getPoint(clamp(u * 0.98 + 0.01)); ship.position.copy(pt);
    const tp = trail.geometry.attributes.position; for (let i = 0; i < 70; i++) { const q = curve.getPoint(clamp(u - i * 0.0016 + 0.01)); tp.setXYZ(i, q.x, q.y, q.z); } tp.needsUpdate = true;
    line.material.opacity = 0.2 + 0.3 * sstep(0, 0.6, p);
    if (!sh && p > 0.04) { sh = true; c.sfx('shimmer'); }
    const zk = camera.aspect < 1 ? 1.9 : 1; camera.position.set((Math.sin(p * 0.6) * 5 + 2) * zk, (12 - p * 3) * zk, 30 * zk); camera.lookAt(1, 0, 0);
  };
};

SCENES.apolloLanding = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x000000); stars(scene, 1800, 400);
  const d = new THREE.DirectionalLight(0xfff4e0, 3.2); d.position.set(30, 18, 10); scene.add(d, new THREE.AmbientLight(0x303848, 0.35));
  const L = lunarTerrain(4); scene.add(L.mesh);
  const E = planet(4, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.2, 0.8); E.root.position.set(-60, 55, -150); scene.add(E.root);
  const lm = lander(1); scene.add(lm);
  const flame = glow(0xfff0c0, 6, 0, 2), plume = new THREE.Mesh(new THREE.ConeGeometry(0.5, 4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe8c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); plume.rotation.x = Math.PI; scene.add(flame, plume);
  const dust = cloud(300, () => {}, { size: 0.35, color: 0xb8b4ac, op: 0.5 }); scene.add(dust);
  const r = rng(9), dd = Array.from({ length: 300 }, () => ({ a: r() * 6.283, rr: 1 + r() * 7, h: r() * 1.6, s: 0.5 + r() }));
  const gy = L.hf(0, 0);
  let sh = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.02;
    const k = ease(sstep(0.05, 0.88, p)), y = gy + 0.6 + (1 - k) * 26 + Math.sin(t * 2) * 0.03 * (1 - k);
    lm.position.set((1 - k) * 8, y, 0); lm.rotation.z = (1 - k) * 0.12;
    const burn = p < 0.9;
    flame.position.set(lm.position.x, y - 0.4, 0); flame.material.opacity = burn ? 0.85 * (0.85 + 0.15 * Math.sin(t * 30)) : 0; plume.position.set(lm.position.x, y - 2.6, 0); plume.material.opacity = burn ? 0.5 : 0;
    const dk = sstep(0.55, 0.92, p) * (1 - sstep(0.94, 1, p) * 0.6), dp = dust.geometry.attributes.position;
    for (let i = 0; i < 300; i++) { const q = dd[i], rr = q.rr * (0.4 + dk * 1.6) + ((t * q.s) % 2); dp.setXYZ(i, Math.cos(q.a) * rr, gy + 0.2 + q.h * dk, Math.sin(q.a) * rr); }
    dp.needsUpdate = true; dust.material.opacity = dk * 0.5;
    if (!sh && p > 0.88) { sh = true; c.sfx('rumble'); }
    camera.position.set(Math.sin(p * 0.6) * 5 - 12, gy + 4 + (1 - k) * 6, 22); camera.lookAt(0, gy + 3 + (1 - k) * 8, 0);
  };
};

SCENES.apolloHome = (c) => {
  const { scene, camera } = c;
  const A = new THREE.Group(), B = new THREE.Group(); scene.add(A, B);
  scene.background = C(0x000000);
  A.add(stars(scene, 1500, 400));
  const d = new THREE.DirectionalLight(0xfff4e0, 3.2); d.position.set(26, 14, 14); A.add(d, new THREE.AmbientLight(0x303848, 0.4));
  const L = lunarTerrain(11); A.add(L.mesh);
  const E = planet(4, { seed: 6, photo: 'earth', lights: true }); E.sun.set(-1, 0.2, 0.8); E.root.position.set(-55, 45, -130); A.add(E.root);
  const lm = lander(1); lm.position.set(-6, L.hf(-6, -4), -4); A.add(lm);
  const fy = L.hf(4, 2);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 5), new THREE.MeshStandardMaterial({ color: 0xcccccc })); pole.position.set(4, fy + 1.3, 2); A.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshStandardMaterial({ color: 0xe8e8f4, side: THREE.DoubleSide, emissive: 0x303040 })); flag.position.set(4.8, fy + 2.1, 2); A.add(flag);
  const sm = new THREE.MeshStandardMaterial({ color: 0xf2f2f6, roughness: 0.6 }), ast = figure(sm, 1.8); ast.root.position.set(2.4, L.hf(2.4, 3), 3); ast.root.rotation.y = -0.6; ast.armR.rotation.x = -0.4; A.add(ast.root);
  const asc = glow(0xfff0c0, 5, 0, 2); A.add(asc);
  // splashdown
  const sky = skyDome(); B.add(sky.mesh);
  const w = sea(); B.add(w.mesh); B.add(new THREE.HemisphereLight(0xbfd8ff, 0x203040, 1), new THREE.DirectionalLight(0xfff0d8, 2));
  const capsule = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.6, 24), new THREE.MeshStandardMaterial({ color: 0xc8c8d0, roughness: 0.5, metalness: 0.5 })); B.add(capsule);
  const chutes = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: i === 1 ? 0xffffff : 0xff7a3a, side: THREE.DoubleSide, roughness: 0.9 })); B.add(m); return m; });
  const splash = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; B.add(m); return m; });
  let sh = false;
  return (p, t) => {
    const moon = p < 0.55; A.visible = moon; B.visible = !moon;
    c.veil(Math.sin(clamp((p - 0.5) / 0.1) * Math.PI) * 0.98 * (p > 0.5 && p < 0.6 ? 1 : 0));
    if (moon) {
      const k = p / 0.55;
      ast.armL.rotation.x = Math.sin(t * 1.4) * 0.3; ast.legL.rotation.x = Math.sin(t * 1.4) * 0.35; ast.legR.rotation.x = -Math.sin(t * 1.4) * 0.35;
      ast.root.position.x = 2.4 + Math.sin(t * 0.3) * 0.6;
      flag.rotation.y = 0.05 * Math.sin(t);
      const lift = sstep(0.8, 1, k); asc.material.opacity = lift * 0.9; asc.position.set(-6, L.hf(-6, -4) + 3 + lift * 20, -4);
      camera.position.set(Math.sin(k * 0.5) * 5 - 3, L.hf(0, 0) + 3.2, 16); camera.lookAt(1, fy + 2, 2);
    } else {
      const k = (p - 0.55) / 0.45;
      w.u.uTime.value = t; w.u.uCam.value.copy(camera.position); sky.mesh.position.copy(camera.position); sky.u.uTime.value = t;
      sky.u.uTop.value.copy(C(0x2a5fb0)); sky.u.uMid.value.copy(C(0x9cc4ee)); sky.u.uSunDir.value.set(0.3, 0.45, -1); w.u.uSunDir.value.set(0.3, 0.45, -1);
      const y = 3 + (1 - ease(clamp(k / 0.85))) * 90; capsule.position.set(0, y, -20); capsule.rotation.z = Math.sin(t * 1.2) * 0.12;
      chutes.forEach((m, i) => { m.position.set((i - 1) * 5.5, y + 8 + (i === 1 ? 2 : 0), -20); m.visible = k < 0.9; });
      if (!sh && k > 0.85) { sh = true; c.sfx('boom'); }
      splash.forEach((m, i) => { const q = clamp((k - 0.85 - i * 0.03) / 0.15); m.position.set(0, 0.1, -20); m.scale.setScalar(1 + q * 14); m.material.opacity = (1 - q) * 0.7 * (k > 0.85 ? 1 : 0); });
      camera.position.set(0, 4, 8); camera.lookAt(0, 6 + y * 0.35, -20);
    }
  };
};

// ================= VOYAGER =================
SCENES.voyGrand = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); stars(scene, 1200, 400);
  const sun = glow(0xffe2b0, 5, 1, 2), sunRays = raySprite(0xffe8b0, 18, 0.5); scene.add(sun, sunRays);
  const planets = [['Earth', 5, 0x4a8aff, 0.35], ['Mars', 7.5, 0xff7a4a, 0.3], ['Jupiter', 12, 0xe8b888, 1.0], ['Saturn', 17, 0xe8d49a, 0.9], ['Uranus', 22, 0x9ae8f0, 0.6], ['Neptune', 27, 0x5a7aff, 0.6]];
  const ang = [3.0, 4.4, 5.3, 0.2, 1.1, 2.0];
  const ring = (rr) => { const pts = []; for (let i = 0; i <= 160; i++) pts.push(Math.cos(i / 160 * 6.283) * rr, 0, Math.sin(i / 160 * 6.283) * rr); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x6a80d8, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending })); };
  const dots = planets.map(([n, rr, cc, s], i) => { scene.add(ring(rr)); const g = glow(cc, 1.0 + s * 1.4, 0.95, 1.5); g.position.set(Math.cos(ang[i]) * rr, 0, Math.sin(ang[i]) * rr); scene.add(g); return g; });
  // Voyager 2's path past Jupiter, Saturn, Uranus and Neptune (schematic)
  const route = new THREE.CatmullRomCurve3([V(Math.cos(3.0) * 5, 0, Math.sin(3.0) * 5), V(Math.cos(5.3) * 12, 0.6, Math.sin(5.3) * 12), V(Math.cos(0.2) * 17, 1.4, Math.sin(0.2) * 17), V(Math.cos(1.1) * 22, 0.6, Math.sin(1.1) * 22), V(Math.cos(2.0) * 27, -1.6, Math.sin(2.0) * 27), V(Math.cos(2.4) * 40, -4, Math.sin(2.4) * 40)]);
  const rl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(route.getPoints(300)), new THREE.LineBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending })); scene.add(rl);
  const ship = glow(0xffffff, 1.5, 1, 2.4), trail = cloud(80, () => {}, { size: 0.28, color: 0xffd890, op: 0.7 }); scene.add(ship, trail);
  let sh = false;
  return (p, t) => {
    sunRays.material.rotation = t * 0.03;
    const u = clamp(p * 1.05);
    ship.position.copy(route.getPoint(u)); ship.position.y += 0.2;
    const tp = trail.geometry.attributes.position; for (let i = 0; i < 80; i++) { const q = route.getPoint(clamp(u - i * 0.0035)); tp.setXYZ(i, q.x, q.y, q.z); } tp.needsUpdate = true;
    if (!sh && p > 0.05) { sh = true; c.sfx('shimmer'); }
    const zk = camera.aspect < 1 ? 1.6 : 1; camera.position.set(Math.sin(p * 0.5) * 12 * zk, (38 - p * 6) * zk, (34 - p * 8) * zk); camera.lookAt(6, 0, 4);
  };
};

SCENES.voyGiants = (c) => {
  const { scene, camera } = c;
  const J = new THREE.Group(), S = new THREE.Group(); scene.add(J, S);
  scene.background = C(0x010208); J.add(stars(scene, 1400, 400));
  sunLight(scene, 3);
  const jup = gasGiant(8, ['#d9b48a', '#f4e2c4', '#b8825a', '#e9cfa6', '#c89a70', '#8a5a3a'], 3, 'rgba(190,70,40,0.85)', 'jupiter'); jup.g.position.set(-3, 0, -6); J.add(jup.g);
  const io = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 24), new THREE.MeshStandardMaterial({ color: 0xe8d078, roughness: 1, emissive: 0x2a2008 })); J.add(io); skin(io, 'moon', 0xf0d870, 2.4);
  const volc = glow(0xa8c8ff, 1.6, 0, 1.8); J.add(volc);
  const sat = gasGiant(6.5, ['#e6d29c', '#f2e6c2', '#c8b078', '#d8c48a'], 8, null, 'saturn'); S.add(sat.g); const rg = ringMesh(8.2, 15, true); rg.rotation.x = -Math.PI / 2 + 0.45; S.add(rg); S.position.set(0, 0, 0);
  const ship = probe(0.9); scene.add(ship);
  let sh = false;
  return (p, t) => {
    const first = p < 0.5; J.visible = first; S.visible = !first;
    c.veil(Math.sin(clamp((p - 0.45) / 0.1) * Math.PI) * 0.98 * (p > 0.45 && p < 0.55 ? 1 : 0));
    jup.mesh.rotation.y = t * 0.06; sat.mesh.rotation.y = t * 0.05; rg.rotation.z = t * 0.01;
    const a = t * 0.5; io.position.set(-3 + Math.cos(a) * 15, Math.sin(a * 0.7) * 1.4, -6 + Math.sin(a) * 15); volc.position.copy(io.position).add(V(0, 1.2, 0)); volc.material.opacity = 0.5 + 0.4 * Math.sin(t * 3);
    const k = first ? p / 0.5 : (p - 0.5) / 0.5;
    ship.position.set(lerp(-26, 14, ease(k)), lerp(5, -3, ease(k)), lerp(10, 12, k)); ship.rotation.set(0.3, 0.8 + k * 0.4, 0.15);
    if (!sh && p > 0.52) { sh = true; c.sfx('shimmer'); }
    if (first) { camera.position.set(0, 3, 24); camera.lookAt(-2, 0, -4); }
    else { camera.position.set(Math.sin(k * 0.4) * 6, 8, 30); camera.lookAt(0, 0, 0); }
  };
};

SCENES.voyDot = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x000004); stars(scene, 1000, 400);
  const beam = raySprite(0xffe8b0, 90, 0.25); beam.position.set(8, 3, -40); beam.material.rotation = 0.6; scene.add(beam);
  const sheen = glow(0xffe0a0, 40, 0.12, 1.2); sheen.position.copy(beam.position); scene.add(sheen);
  const dot = glow(0x9ad0ff, 0.5, 0, 3.2); dot.position.set(8, 3, -40); scene.add(dot);
  const halo = glow(0x6a9aff, 1.2, 0, 1.4); halo.position.copy(dot.position); scene.add(halo);
  const ship = probe(0.55); ship.position.set(-6.5, -3.2, -2); ship.rotation.set(0.1, -0.6, 0.1); scene.add(ship);
  scene.add(new THREE.DirectionalLight(0xfff0d8, 2.4), new THREE.AmbientLight(0x303848, 0.6));
  return (p, t) => {
    const k = sstep(0.25, 0.65, p);
    dot.material.opacity = k * (0.8 + 0.2 * Math.sin(t * 2)); halo.material.opacity = k * 0.5;
    beam.material.opacity = 0.1 + 0.15 * sstep(0, 0.4, p); beam.material.rotation = 0.6 + t * 0.002;
    ship.rotation.y = -0.6 + Math.sin(t * 0.3) * 0.05;
    camera.position.set(0, 0, 8 - p * 1.5); camera.lookAt(2 + p * 4, 1 + p, -40);
  };
};

SCENES.voyInter = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); stars(scene, 1600, 400);
  scene.add(new THREE.DirectionalLight(0xfff0d8, 2.2), new THREE.AmbientLight(0x303848, 0.6));
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.MeshBasicMaterial({ color: 0x6a80ff, transparent: true, opacity: 0.08, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })); bubble.position.set(-38, 0, 0); scene.add(bubble);
  const edge = new THREE.Mesh(new THREE.RingGeometry(39.6, 40.4, 96), new THREE.MeshBasicMaterial({ color: 0x9ab0ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); edge.position.set(2, 0, 0); edge.rotation.y = Math.PI / 2; scene.add(edge);
  const sun = glow(0xffe2b0, 14, 0.9, 1.8); sun.position.set(-78, 0, 0); scene.add(sun);
  const ship = probe(1.1); scene.add(ship);
  const rec = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.06, 40), new THREE.MeshStandardMaterial({ color: 0xe8c060, metalness: 0.9, roughness: 0.25, emissive: 0x3a2a08 })); rec.position.set(6, -5, 8); scene.add(rec);
  const recG = glow(0xffd070, 6, 0.35, 1.2); recG.position.copy(rec.position); scene.add(recG);
  let sh = false;
  return (p, t) => {
    const x = lerp(-12, 10, ease(p));
    ship.position.set(x, Math.sin(t * 0.4) * 0.2, 0); ship.rotation.set(0.1, -1.2 + Math.sin(t * 0.3) * 0.05, 0.1);
    edge.material.opacity = 0.2 + 0.5 * Math.sin(clamp((p - 0.25) / 0.5) * Math.PI); bubble.material.opacity = 0.1 * (1 - sstep(0.4, 0.8, p) * 0.7);
    rec.rotation.set(0.9, t * 0.8, 0.2);
    if (!sh && p > 0.48) { sh = true; c.sfx('shimmer'); }
    camera.position.set(x * 0.4 + 2, 3.5, 17); camera.lookAt(x + 3, 0, 0);
  };
};

// ================= CASSINI =================
SCENES.casSaturn = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); stars(scene, 1500, 400); sunLight(scene, 3);
  const sat = gasGiant(8, ['#e6d29c', '#f2e6c2', '#c8b078', '#d8c48a', '#b89c64'], 8, null, 'saturn'); sat.g.rotation.z = 0.45; scene.add(sat.g);
  const rg = ringMesh(10.5, 19, true); rg.rotation.x = -Math.PI / 2 + 0.45; scene.add(rg);
  const ship = probe(0.8); scene.add(ship);
  const burn = glow(0xaee0ff, 1.8, 0, 2); scene.add(burn);
  const path = new THREE.CatmullRomCurve3([V(-60, 10, 40), V(-30, 6, 24), V(-14, 3, 14), V(-2, 8, 12), V(12, 5, -2), V(4, -3, -14), V(-10, -2, -4), V(-2, 4, 8)]);
  let sh = false;
  return (p, t) => {
    sat.mesh.rotation.y = t * 0.04;
    const u = clamp(p * 0.9), pt = path.getPoint(clamp(u * 0.98));
    ship.position.copy(pt); ship.lookAt(path.getPoint(clamp(u * 0.98 + 0.01))); ship.rotateY(Math.PI / 2);
    const b = sstep(0.55, 0.65, p) * (1 - sstep(0.68, 0.76, p)); burn.position.copy(pt); burn.material.opacity = b;
    if (!sh && p > 0.6) { sh = true; c.sfx('shimmer'); }
    const zk = camera.aspect < 1 ? 1.5 : 1; camera.position.set((Math.sin(p * 0.7) * 6 + 10) * zk, 10 * zk, (38 - p * 6) * zk); camera.lookAt(0, 0, 0);
  };
};

SCENES.casTitan = (c) => {
  const { scene, camera } = c;
  scene.background = C(0xc87a30); scene.fog = new THREE.FogExp2(0xc87a30, 0.016);
  scene.add(new THREE.HemisphereLight(0xffc888, 0x4a2a10, 1.1));
  const geo = new THREE.PlaneGeometry(200, 200, 100, 100); geo.rotateX(-Math.PI / 2);
  const gp = geo.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); const ch = Math.abs(fbm2(x * 0.03 + 4, z * 0.03, 5) - 0.5); gp.setY(i, (fbm2(x * 0.03, z * 0.03, 2) - 0.5) * 8 - (ch < 0.03 ? 1.6 : 0)); }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 1 })); ground.position.y = -40; scene.add(ground);
  const hz = []; const r = rng(3); for (let i = 0; i < 30; i++) { const s = puff(0xe8a050, 90, 0.35); s.position.set((r() - 0.5) * 240, 10 + r() * 60, (r() - 0.5) * 240 - 40); hz.push(s); scene.add(s); }
  const pr = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.5, metalness: 0.4 })); cap.scale.set(1, 0.5, 1); cap.rotation.x = Math.PI; pr.add(cap);
  const chute = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.9 })); chute.position.y = 12; pr.add(chute);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 12.5, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); ln.position.set(Math.cos(a) * 3.2, 6, Math.sin(a) * 3.2); ln.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); pr.add(ln); }
  const lamp = new THREE.PointLight(0xfff0d0, 0, 60, 1.4); pr.add(lamp); scene.add(pr);
  const dust = glow(0xe8a860, 8, 0, 1.4); scene.add(dust);
  let sh = false;
  return (p, t) => {
    const k = ease(sstep(0.02, 0.88, p)), y = lerp(70, -34, k);
    pr.position.set(Math.sin(t * 0.5) * 1.5, y, -10); pr.rotation.z = Math.sin(t * 0.8) * 0.1; chute.visible = p < 0.9;
    lamp.intensity = 20 * sstep(0.5, 0.9, p);
    scene.fog.density = lerp(0.03, 0.012, sstep(0.1, 0.8, p));
    hz.forEach((s) => { s.material.opacity = 0.35 * (1 - sstep(0.6, 1, p) * 0.5); });
    dust.position.set(0, -34, -10); dust.material.opacity = sstep(0.88, 0.97, p) * 0.5;
    if (!sh && p > 0.88) { sh = true; c.sfx('rumble'); }
    camera.position.set(6 + Math.sin(p) * 2, Math.max(y + 1, -30), 8); camera.lookAt(0, y - 2, -10);
  };
};

SCENES.casEnceladus = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); stars(scene, 1500, 400); sunLight(scene, 3.2);
  const E = planet(5, { mode: 1, seed: 12, base: 0xf0f6ff }); E.atm.visible = false; E.sun.set(-30, 12, 18); E.mesh.rotation.x = 0.2; scene.add(E.root);
  const jets = cloud(900, () => {}, { size: 0.16, color: 0xcfeaff, op: 0.85 }); scene.add(jets);
  const r = rng(7), jd = Array.from({ length: 900 }, () => ({ o: r(), a: r() * 6.283, sp: 4 + r() * 8, sp2: 0.4 + r() * 0.6, s: 0.5 + r() * 0.8 }));
  const glowSouth = glow(0xcfeaff, 7, 0.4, 1.4); glowSouth.position.set(0, -5.1, 0); scene.add(glowSouth);
  const ship = probe(0.8); scene.add(ship);
  let sh = false;
  return (p, t) => {
    E.mesh.rotation.y = t * 0.03;
    const jp = jets.geometry.attributes.position;
    for (let i = 0; i < 900; i++) { const d = jd[i], q = (d.o + t * 0.12 * d.s) % 1, a = d.a, spread = q * (1.2 + d.sp2 * 3); jp.setXYZ(i, Math.cos(a) * spread * 0.8, -5.1 - q * d.sp * 1.6 + q * q * 3, Math.sin(a) * spread * 0.8); }
    jp.needsUpdate = true; jets.material.opacity = 0.85 * (0.4 + 0.6 * sstep(0.1, 0.5, p));
    const x = lerp(-22, 22, ease(p)); ship.position.set(x, -9 + Math.sin(p * 3) * 0.6, 6); ship.rotation.set(0.2, 0.9, 0.1);
    if (!sh && p > 0.45) { sh = true; c.sfx('shimmer'); }
    camera.position.set(Math.sin(p * 0.5) * 4, -4, 24); camera.lookAt(0, -6, 0);
  };
};

SCENES.casFinale = (c) => {
  const { scene, camera } = c;
  scene.background = C(0x010208); stars(scene, 1500, 400); sunLight(scene, 3);
  const sat = gasGiant(12, ['#e6d29c', '#f2e6c2', '#c8b078', '#d8c48a', '#b89c64'], 8, null, 'saturn'); scene.add(sat.g);
  const rg = ringMesh(15, 29, true); scene.add(rg);
  sat.g.rotation.z = 0.0; rg.rotation.x = -Math.PI / 2;
  const ship = probe(0.7); scene.add(ship);
  const heat = glow(0xff8a40, 2.4, 0, 2.2); scene.add(heat);
  const flash = glow(0xffffff, 12, 0, 2); scene.add(flash);
  const path = new THREE.CatmullRomCurve3([V(-34, 12, 26), V(-20, 4, 18), V(-9, 0.6, 14.5), V(0, -0.4, 13.2), V(6, -1.5, 12.3), V(10, -5, 8), V(8, -9, 2)]);
  let sh = false;
  return (p, t) => {
    sat.mesh.rotation.y = t * 0.05;
    const u = ease(clamp(p / 0.86)), pt = path.getPoint(clamp(u * 0.99));
    ship.position.copy(pt); ship.lookAt(path.getPoint(clamp(u * 0.99 + 0.01))); ship.rotateY(Math.PI / 2);
    const entry = sstep(0.72, 0.9, p), end = sstep(0.88, 0.96, p);
    heat.position.copy(pt); heat.material.opacity = entry * 0.95 * (1 - end); heat.scale.setScalar(2.4 + entry * 5);
    flash.position.copy(pt); flash.material.opacity = Math.sin(clamp((p - 0.88) / 0.1) * Math.PI) * 0.6;
    ship.visible = end < 0.99;
    if (!sh && p > 0.72) { sh = true; c.sfx('boom'); }
    camera.position.set(lerp(-6, 16, ease(p)), 6 - p * 4, 34 - p * 8); camera.lookAt(pt.x * 0.6, pt.y * 0.4, 6);
  };
};

export { gasGiant, ringMesh, probe, lunarTerrain, lander, stars as starfield };
