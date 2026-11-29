// Genesis, day six, in four clear scenes: the animals, man formed from the dust, the Garden of Eden, and Eve.
// The man and the woman are lifelike bodies made of warm light (see human.js). God is only ever light.
import * as THREE from 'three';
import { clamp, sstep, lerp, ease, rng, glow, raySprite, cloud, softBeam, col } from '../kit.js';
import { aura, creature, greatTree, river, butterflies, bird } from './genesis-look.js';
import { humanBody, walking } from './human.js';
import { SCENE_BUILDERS as SCENES, sunSprite, landscape, tick } from './science-genesis-quran.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const beamMesh = (r0, r1, h) => softBeam(r0, r1, h);
// true near any point of a camera path (p 0..1 gives [x, z]): leafy crowns there would fill the view
const nearPath = (path, d = 4) => (x, z) => Array.from({ length: 21 }, (_, i) => path(i / 20)).some(([a, b]) => Math.hypot(a - x, b - z) < d);
const ringSet = (scene, x, y, z) => Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.1, z); scene.add(m); return m; });
const arc = (k) => Math.sin(clamp(k) * Math.PI);
// the soft shade under someone's feet
function footShade(scene) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6 }));
  scene.add(m); return m;
}
// a body of light with its own glow, and the light it throws on the ground
function person(scene, options) {
  const body = humanBody(options), around = aura(0xffb030, 2, 0, 0.8), light = new THREE.PointLight(0xffb038, 0, 3.6, 1.4), shade = footShade(scene);
  scene.add(body.mesh, around, light);
  const shine = (k, ground, t) => { const heart = body.point('chest'), hips = body.point('hips'); body.mesh.visible = k > 0.001; around.position.copy(heart); around.material.opacity = k * 0.22 * (0.9 + Math.sin(t * 2.2) * 0.1); light.position.copy(heart); light.intensity = k * 1.6; shade.position.set(hips.x, ground + 0.02, hips.z); shade.scale.setScalar(0.9); shade.material.opacity = k * clamp(1 - (hips.y - ground - 0.9) * 0.4); };
  return { ...body, shine };
}
const pulse = (rings, k0, p) => rings.forEach((m, i) => { const k = clamp((sstep(k0, 1, p) * 3 - i * 0.6) / 1.6, 0, 1); m.scale.setScalar(0.4 + k * 9); m.material.opacity = (1 - k) * 0.5 * (p > k0 ? 1 : 0); });

SCENES.animalsday = (c) => {
  const { scene, camera } = c;
  const path = (p) => { const a = p * 0.7 + 0.4; return [Math.sin(a) * 13.5, Math.cos(a) * 13.5]; };
  const { w } = landscape(c, { look: true, mount: 0.35, seed: 2, clearing: 16, treeAvoid: nearPath(path) });
  const sunS = sunSprite(w, scene), dir = V(-0.4, 0.4, -1); w.setSun(dir, 1, 0);
  // each kind appears in turn; some stroll, others stop to graze
  const kinds = [['elephant', 1.35], ['deer', 1.3], ['lion', 1.25], ['sheep', 1.3], ['giraffe', 1.2], ['horse', 1.3], ['ox', 1.2], ['rabbit', 1.5], ['deer', 1.0], ['sheep', 1.0]];
  const an = kinds.map(([kind, s], i) => { const a = creature(kind, s); scene.add(a.root); const q = { a, s, ang: i * 2.4 + 0.4, rr: 4.2 + (i % 4) * 2.4, grazes: ['sheep', 'deer', 'horse', 'ox', 'rabbit'].includes(kind) && i % 2 === 1, at: 0.05 + i * 0.07, puff: aura(0xd8b878, 5, 0, 1.1) }; scene.add(q.puff); return q; });
  const flutter = butterflies(scene, w.terr, 16, 10);
  const birds = Array.from({ length: 6 }, () => { const b = bird(0x30241c, 0.55); scene.add(b.g); return b; });
  const beam = beamMesh(0.6, 6, 50); beam.position.y = 25; scene.add(beam);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.55); flutter(t);
    an.forEach((q, i) => {
      const k = ease(sstep(q.at, q.at + 0.14, p)), a = q.ang + (q.grazes ? 0 : t * 0.035);
      const x = Math.cos(a) * q.rr, z = Math.sin(a) * q.rr * 0.8 - 1, gy = w.terr.hf(x, z);
      q.a.root.visible = k > 0.01; q.a.root.position.set(x, gy - (1 - k) * 1.8, z); q.a.root.scale.setScalar(Math.max(k, 0.01) * q.s);
      q.a.root.rotation.y = -a - Math.PI / 2;
      const graze = q.grazes ? sstep(-0.25, 0.35, Math.sin(t * 0.5 + i)) : 0;
      q.a.walk(t * k + i, graze, q.grazes ? 0.6 : 2.3);
      q.puff.position.set(x, gy + 0.4, z); q.puff.material.opacity = Math.sin(clamp((p - q.at) / 0.12) * Math.PI) * 0.45;
    });
    birds.forEach((b, i) => { const a = t * 0.22 + i * 1.05; b.g.position.set(Math.cos(a) * (7 + i), 5.2 + Math.sin(a * 2 + i) * 0.5 + i * 0.25, Math.sin(a) * (6 + i) - 3); b.g.rotation.y = -a - Math.PI / 2; b.flap(Math.sin(t * 6 + i * 2) * 0.5); });
    if (!sh && p > 0.07) { sh = true; c.sfx('rumble'); }
    beam.material.opacity = Math.sin(sstep(0.55, 1, p) * Math.PI) * 0.12 + 0.03;
    const [cx, cz] = path(p);
    camera.position.set(cx, 5.4 - p * 0.8, cz); camera.lookAt(0, 1.5, -1);
  };
};

// the bare soil he is taken from, fading into the grass
function soil(radius) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d'), r = rng(213);
  const g = x.createRadialGradient(256, 256, 40, 256, 256, 256);
  g.addColorStop(0, 'rgba(112,70,40,1)'); g.addColorStop(0.6, 'rgba(100,62,34,.95)'); g.addColorStop(1, 'rgba(90,60,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 4200; i++) { const v = r(); x.fillStyle = v > 0.55 ? `rgba(184,134,86,${0.15 + r() * 0.4})` : `rgba(44,24,12,${0.15 + r() * 0.4})`; x.beginPath(); x.arc(r() * 512, r() * 512, 0.5 + r() * r() * r() * 5, 0, 6.3); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const geo = new THREE.CircleGeometry(radius, 64);
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
}

// Genesis 2:7: formed from the dust of the ground, then the breath of life
SCENES.dustman = (c) => {
  const { scene, camera } = c;
  const bare = (x, z) => Math.hypot(x * 0.8, z) < 1.7;
  // no trees between him and the horizon, so the sky can open behind him
  const vista = (x, z) => { const bearing = Math.atan2(-x, -z); return z < 7 && bearing > -0.62 && bearing < 1.3; };
  const { w } = landscape(c, { look: true, mount: 0.3, seed: 2, clearing: 16, avoid: bare, treeAvoid: vista });
  const dir = V(0.14, 0.2, -1);
  c.bloom.strength = 0.5; c.bloom.threshold = 1.02;
  const y0 = w.terr.hf(0, 0);
  w.setSun(dir, 0.85, 0);
  // the highest ground near the middle, so the body never sinks into the grass
  let ground = y0; for (let x = -1.2; x <= 1.2; x += 0.2) for (let z = -0.5; z <= 0.5; z += 0.25) ground = Math.max(ground, w.terr.hf(x, z));
  const earth = soil(2.4); earth.position.y = ground + 0.004; earth.scale.x = 1.15; scene.add(earth);
  const man = humanBody(); scene.add(man.mesh);
  // where the dust has to arrive, and where the light will meet his hand
  man.pose('lying', 'lying', 0, 0, ground, 0);
  const N = 4200, target = man.surface(N, 214);
  man.pose('reach', 'reach', 0, 0, ground, 0);
  const finger = man.point('finger'), spark = finger.clone().add(V(0.085, 0.02, 0)), light = finger.clone().add(V(0.46, 0.17, -0.05));
  const r = rng(211);
  const grains = Array.from({ length: N }, () => ({ a: r() * 6.283, d: 0.3 + r() * 2.1, h: r(), o: r() }));
  const dust = cloud(N, (i, o) => { const k = 0.7 + r() * 0.8; o.r = k; o.g = k * 0.6; o.b = k * 0.2; }, { size: 0.06, vc: true, op: 0.95, additive: false }); scene.add(dust);
  // sparks of light that leave him once he lives
  const SN = 240, sparks = cloud(SN, () => {}, { size: 0.045, color: 0xffc048, op: 0 }); scene.add(sparks);
  const glints = cloud(500, () => {}, { size: 0.05, color: 0xffd890, op: 0 }); scene.add(glints);
  // contact shade under the body
  const shadeTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const shadeGeo = new THREE.PlaneGeometry(1, 1); shadeGeo.rotateX(-Math.PI / 2);
  const shades = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(shadeGeo, new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6 })); m.renderOrder = 1; scene.add(m); return m; });
  // God is only light: a radiance from above that reaches towards his hand
  const halo = aura(0xffe2a8, 1.3, 0, 1.0), core = glow(0xfff6dc, 0.3, 0, 2.6), rays = raySprite(0xffe8bc, 1.5, 0), touch = glow(0xfff4d8, 0.05, 0, 2.4);
  for (const s of [core, halo, rays, touch]) scene.add(s);
  const BN = 520, breath = cloud(BN, () => {}, { size: 0.03, color: 0xfff0c8, op: 0 }); scene.add(breath);
  const beam = beamMesh(0.12, 1.6, 26); scene.add(beam);
  const warm = new THREE.PointLight(0xffd890, 0, 6, 1.6); scene.add(warm);
  const own = new THREE.PointLight(0xffb038, 0, 4, 1.4); scene.add(own); // the ground catches his light
  const around = aura(0xffb030, 2.3, 0, 0.9); scene.add(around);
  const rings = ringSet(scene, 0, ground, 0);
  // shafts of light falling on him from the open heaven, slow motes descending, and a circle of light on the ground
  const shafts = [[0, 0, 0], [-1.5, 0.3, 1.7], [1.4, -0.2, 3.1], [-0.6, -0.9, 4.4], [0.7, 0.7, 5.6]].map(([x, z, ph]) => { const m = softBeam(0.16, 0.75, 1, 0xffdc98); scene.add(m); return { m, x, z, ph }; });
  const MN = 620, motes = cloud(MN, () => {}, { size: 0.034, color: 0xffdc8c, op: 0 }); scene.add(motes);
  const md = Array.from({ length: MN }, () => ({ a: r() * 6.283, d: Math.sqrt(r()) * 4.2, o: r(), v: 0.035 + r() * 0.05 }));
  const pool = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'), g = x.createRadialGradient(256, 256, 0, 256, 256, 256); g.addColorStop(0, 'rgba(255,214,130,.75)'); g.addColorStop(0.45, 'rgba(255,190,90,.22)'); g.addColorStop(1, 'rgba(255,180,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(255,230,170,.7)'; [[112, 2.5], [168, 1.5], [226, 3]].forEach(([rad, wd]) => { x.lineWidth = wd; x.beginPath(); x.arc(256, 256, rad, 0, 6.3); x.stroke(); }); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -8 })); m.position.y = ground + 0.016; scene.add(m); return m; })();
  // flowers open around him when he stands
  const FN = 420, spots = Array.from({ length: FN }, () => { const a = r() * 6.283, d = 0.8 + Math.sqrt(r()) * 4.2; return { x: Math.cos(a) * d * 1.15, z: Math.sin(a) * d, d }; });
  const flowers = cloud(FN, (i, o) => { [o.r, o.g, o.b] = [[1, 1, 1], [1, 0.82, 0.3], [1, 0.5, 0.68], [0.66, 0.72, 1]][i % 4]; }, { size: 0.11, vc: true, additive: false }); scene.add(flowers);
  let s1 = false, s2 = false, s3 = false, s4 = false, s5 = false;
  const up = V(0, 1, 0), heaven = V(0, 0, 0), endDir = V(-Math.sin(1.16), 0.36, -Math.cos(1.16)); // above and beside him, so his light stands against darker sky
  return (p, t) => {
    tick(w, t, camera);
    // the heavens open as the light comes near, and the glory settles behind him as he rises
    const turned = ease(sstep(0.74, 0.97, p)), glory = 0.2 + 0.55 * ease(sstep(0.28, 0.5, p)) + 0.05 * sstep(0.84, 0.97, p);
    heaven.copy(dir).lerp(endDir, turned).normalize();
    w.setSun(heaven, 0.34 + 0.2 * glory, 0.5 - 0.3 * glory);
    w.sky.u.uGlory.value = glory; w.sky.u.uGloryDir.value.copy(heaven); w.sky.u.uSunSize.value = 0; w.sky.u.uSunCol.value.multiplyScalar(0.5);
    w.sky.u.uTop.value.lerp(col(0x0c0830), 0.9); w.sky.u.uMid.value.lerp(col(0x6a3358), 0.82).lerp(col(0xa8581c), glory * 0.3); w.sky.u.uCloud.value = 0.54;
    w.sky.u.uCloudLit.value.copy(col(0x8a5a86)).lerp(col(0xc88048), glory * 0.5); w.sky.u.uCloudDark.value.copy(col(0x170f36));
    w.water.u.uHaze.value.copy(w.sky.u.uMid.value); w.water.u.uSunCol.value.set(1, 0.72, 0.34).multiplyScalar(glory); scene.fog.color.copy(w.sky.u.uMid.value);
    // the body: lying, then raised and reaching, then sitting, rising and standing
    const k = (a, b) => ease(sstep(a, b, p));
    if (p < 0.6) man.pose('lying', 'reach', k(0.5, 0.6), 0, ground, 0);
    else if (p < 0.74) man.pose('reach', 'reach', 0, 0, ground, 0);
    else if (p < 0.81) man.pose('reach', 'sit', k(0.74, 0.81), 0, ground, 0);
    else if (p < 0.86) man.pose('sit', 'kneel', k(0.81, 0.86), 0, ground, 0);
    else if (p < 0.92) man.pose('kneel', 'stand', k(0.86, 0.92), 0, ground, 0);
    else man.pose('stand', 'praise', k(0.925, 0.99), 0, ground, 0);
    const form = sstep(0.17, 0.36, p), life = ease(sstep(0.41, 0.58, p));
    man.u.uForm.value = form; man.u.uLife.value = life; man.u.uTime.value = t; man.mesh.visible = form > 0.001;
    // the dust of the ground lifts, swirls and settles into his shape
    const lift = ease(sstep(0.01, 0.12, p)), settle = sstep(0.1, 0.33, p), dp = dust.geometry.attributes.position;
    grains.forEach((g, i) => {
      const a = g.a + t * (1.7 - g.d * 0.45), rad = g.d * (1 - lift * 0.25), arrive = ease(clamp((settle - g.o * 0.45) / 0.55)), q = target[i];
      const sx = Math.cos(a) * rad * 1.25, sz = Math.sin(a) * rad * 0.75, sy = ground + 0.02 + lift * (0.1 + g.h * g.h * 1.5) * (0.7 + 0.3 * Math.sin(a * 2 + g.o * 6));
      dp.setXYZ(i, lerp(sx, q.x, arrive), lerp(sy, q.y, arrive) + Math.sin(arrive * Math.PI) * 0.22 * g.h, lerp(sz, q.z, arrive));
    });
    dp.needsUpdate = true; dust.material.opacity = 0.95 * (1 - sstep(0.31, 0.4, p)); dust.visible = dust.material.opacity > 0.01;
    const gp = glints.geometry.attributes.position;
    for (let i = 0; i < 500; i++) { const g = grains[i * 7], a = g.a * 1.7 + t * (1.2 - g.d * 0.3); gp.setXYZ(i, Math.cos(a) * g.d * 1.2, ground + 0.05 + ((g.h + t * 0.12 * (0.4 + g.o)) % 1) * 1.7, Math.sin(a) * g.d * 0.8); }
    gp.needsUpdate = true; glints.material.opacity = arc((p - 0.02) / 0.42) * 0.75;
    if (!s1 && p > 0.03) { s1 = true; c.sfx('rumble'); }
    // the light comes near
    const near = ease(sstep(0.36, 0.52, p)), gone = sstep(0.76, 0.9, p), high = V(0, 1.6, 0).multiplyScalar(1 - near + gone * 1.2);
    const here = light.clone().add(high);
    for (const s of [core, halo, rays]) s.position.copy(here);
    core.material.opacity = near * (1 - gone) * 0.4; core.scale.setScalar(0.18); halo.material.opacity = near * 0.2 * (1 - gone) * (0.88 + Math.sin(t * 1.7) * 0.12); rays.material.opacity = near * 0.22 * (1 - gone); rays.material.rotation = t * 0.06;
    beam.position.copy(here).add(V(0.5, 13, -0.4)); beam.rotation.z = -0.04; beam.material.opacity = near * 0.16 * (1 - gone * 0.5);
    warm.position.copy(here); warm.intensity = near * 5 * (1 - gone);
    // the breath of life: a stream of light from the radiance to his nostrils
    const nose = man.point('nose'), br = arc((p - 0.39) / 0.17), bp = breath.geometry.attributes.position;
    for (let i = 0; i < BN; i++) { const g = grains[i], q = (i / BN + t * 0.45) % 1, spread = Math.sin(q * Math.PI) * 0.12, a = g.a + q * 9 + t * 2; bp.setXYZ(i, lerp(here.x, nose.x, q) + Math.cos(a) * spread, lerp(here.y, nose.y, q) + Math.sin(q * Math.PI) * 0.35 + Math.sin(a) * spread, lerp(here.z, nose.z, q) + Math.sin(a * 1.3) * spread); }
    bp.needsUpdate = true; breath.material.opacity = br * 0.95; breath.visible = br > 0.01;
    if (!s2 && p > 0.42) { s2 = true; c.sfx('shimmer'); }
    // the hand reaches out, and a spark passes across the small gap
    const meet = sstep(0.6, 0.64, p) * (1 - sstep(0.72, 0.76, p));
    touch.position.copy(spark); touch.material.opacity = meet * (0.75 + Math.sin(t * 9) * 0.25); touch.scale.setScalar(0.025 + meet * 0.035 + Math.sin(t * 13) * 0.006);
    if (!s3 && p > 0.62) { s3 = true; c.sfx('shimmer'); }
    const heart = man.point('chest');
    own.position.copy(heart).y += 0.1; own.intensity = life * 2.2;
    around.position.copy(heart); around.material.opacity = life * 0.36 * (0.9 + Math.sin(t * 2.2) * 0.1);
    sparks.visible = life > 0.02;
    if (sparks.visible) { const sp = sparks.geometry.attributes.position; man.surface(SN, 217).forEach((q, i) => { const g = grains[i], up = (g.o + t * (0.12 + g.h * 0.14)) % 1; sp.setXYZ(i, q.x + Math.sin(t + g.a) * up * 0.16, q.y + up * 0.55, q.z + Math.cos(t * 0.8 + g.a) * up * 0.16); }); sp.needsUpdate = true; sparks.material.opacity = life * 0.75; }
    man.joints().forEach((j, i) => { const s = shades[i], above = j.y - ground, size = i < 2 ? 0.75 : 0.42; s.position.set(j.x, ground + 0.012, j.z); s.scale.set(size * (1 + above * 0.4), 1, size * (0.85 + above * 0.4)); s.material.opacity = form * clamp(0.75 - above * 0.75); });
    pulse(rings, 0.9, p);
    // shafts from the open heaven
    shafts.forEach((q) => { const from = V(heaven.x * 11 + q.x * 0.4, ground + 4.6, heaven.z * 11 * 0.5 + q.z * 0.4), to = V(q.x, ground, q.z), along = from.clone().sub(to); q.m.position.copy(to).addScaledVector(along, 0.5); q.m.scale.y = along.length(); q.m.quaternion.setFromUnitVectors(up, along.normalize()); q.m.material.opacity = glory * glory * (0.085 + 0.035 * Math.sin(t * 0.7 + q.ph)); });
    const mo = motes.geometry.attributes.position;
    md.forEach((d, i) => { const h = 1 - ((d.o + t * d.v) % 1), a = d.a + t * 0.08; mo.setXYZ(i, Math.cos(a) * d.d, ground + 0.05 + h * 3.6, Math.sin(a) * d.d); });
    mo.needsUpdate = true; motes.material.opacity = (glory - 0.15) * 0.9;
    pool.material.opacity = life * 0.5 * (0.88 + 0.12 * Math.sin(t * 1.6)); pool.scale.setScalar(3.1 + sstep(0.86, 1, p) * 1.2 + Math.sin(t * 0.9) * 0.06); pool.rotation.y = t * 0.05;
    if (!s4 && p > 0.36) { s4 = true; c.sfx('choir'); }
    if (!s5 && p > 0.88) { s5 = true; c.sfx('choir'); }
    const open = sstep(0.88, 1, p), fp = flowers.geometry.attributes.position;
    spots.forEach((q, i) => { const o = ease(clamp((open * 6 - q.d) / 1.4)); fp.setXYZ(i, q.x, o > 0 ? w.terr.hf(q.x, q.z) + 0.06 + o * 0.22 : -60, q.z); });
    fp.needsUpdate = true;
    // the camera: close to the ground beside him, then drawing back and round as he stands
    const rise = ease(sstep(0.76, 0.97, p)), close = ease(sstep(0.3, 0.56, p)), far = camera.aspect < 1 ? 1.5 : 1;
    // it opens on the sky and comes down to him; low to the ground, so heaven fills the upper half
    const a = lerp(-0.34, 0.06, sstep(0, 0.74, p)) + rise * 0.78, d = (lerp(3.9, 2.7, close) + rise * 1.05) * far, sky = 1 - ease(sstep(0.0, 0.16, p));
    const look = V(lerp(0, 0.2, close) * (1 - rise), ground + lerp(0.42, 0.6, close) + rise * 0.5 + sky * 1.5, 0);
    camera.position.set(look.x + Math.sin(a) * d, ground + lerp(1.12, 0.7, close) + rise * 0.06, Math.cos(a) * d);
    camera.lookAt(look);
  };
};

// Genesis 2:8-17: the garden, its rivers and its two trees
SCENES.garden = (c) => {
  const { scene, camera } = c;
  // four rivers leave Eden from beside the tree of life
  const courses = [0, 1, 2, 3].map((k) => Array.from({ length: 9 }, (_, i) => { const d = 1.4 + i / 8 * 30, a = k * 1.57 + 0.5 + Math.sin(d * 0.2 + k) * 0.28; return [-1.5 + Math.cos(a) * d, -7 + Math.sin(a) * d]; }));
  const wet = courses.flatMap((c2) => c2.slice(0, -1).flatMap(([x, z], i) => [0, 0.25, 0.5, 0.75].map((f) => [lerp(x, c2[i + 1][0], f), lerp(z, c2[i + 1][1], f)])));
  const avoid = (x, z) => Math.hypot(x + 1.5, z + 7) < 1.4 || Math.hypot(x - 9, z + 3) < 1 || wet.some(([a, b]) => Math.abs(a - x) < 1.2 && Math.abs(b - z) < 1.2);
  const path = (p) => { const a = p * 0.5 + 0.2; return [Math.sin(a) * 12, Math.cos(a) * 12 + 2]; };
  const { w } = landscape(c, { look: true, mount: 0.35, seed: 2, clearing: 15, avoid, treeAvoid: nearPath(path) });
  const sunS = sunSprite(w, scene), dir = V(-0.4, 0.38, -1);
  w.setSun(dir, 1, 0);
  const y0 = w.terr.hf(0, 0);
  const plant = (tree, x, z, s) => { tree.root.position.set(x, w.terr.hf(x, z), z); tree.root.scale.setScalar(s); scene.add(tree.root); return tree; };
  const life = plant(greatTree({ leaves: 0x9ac83c, fruit: 0xffcc40, glowCol: 0xffd070, fruitN: 64 }), -1.5, -7, 1.1); // the tree of life
  const know = plant(greatTree({ leaves: 0x3c7c34, fruit: 0xff4a30, glowCol: 0xff8a70, fruitN: 34, seed: 47 }), 9, -3, 0.8); // the tree of the knowledge of good and evil
  const rivers = courses.map((pts) => { const rv = river(w.terr, pts, 0.8); scene.add(rv.mesh); return rv; });
  const r = rng(221), sp = cloud(160, () => {}, { size: 0.12, color: 0xffe0a0 }); life.root.add(sp);
  const sd = Array.from({ length: 160 }, () => ({ o: r(), a: r() * 6.28, rr: r() * 2.8, sp: 0.2 + r() * 0.3 }));
  const an = [['deer', 1.2], ['sheep', 1.15], ['horse', 1.15], ['giraffe', 1.0], ['rabbit', 1.4], ['sheep', 0.9]].map(([kind, s], i) => { const a = creature(kind, s); scene.add(a.root); return { a, ph: i * 1.3 + 2.2, rr: 8 + i * 1.3, sp: i % 2 ? 0 : 0.03 + i * 0.004 }; });
  const flutter = butterflies(scene, w.terr, 18, 9, 77);
  const adam = person(scene);
  const beam = beamMesh(0.4, 3, 40); beam.material.opacity = 0.08; beam.position.set(-1.5, y0 + 20, -7); scene.add(beam);
  let sh = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.55); flutter(t); life.update(t); know.update(t);
    life.root.scale.setScalar(0.4 + ease(sstep(0, 0.25, p)) * 0.7); know.root.scale.setScalar(0.3 + ease(sstep(0.2, 0.5, p)) * 0.5);
    life.light.material.opacity = 0.13 + Math.sin(t * 1.4) * 0.035;
    if (!sh && p > 0.05) { sh = true; c.sfx('shimmer'); }
    const spp = sp.geometry.attributes.position;
    for (let i = 0; i < 160; i++) { const d = sd[i], k = (d.o + t * d.sp) % 1; spp.setXYZ(i, Math.cos(d.a + t * 0.2) * d.rr, 3 + k * 5, Math.sin(d.a + t * 0.2) * d.rr); }
    spp.needsUpdate = true;
    rivers.forEach((rv, i) => { rv.u.uTime.value = t + i * 3; rv.u.uFlow.value = ease(sstep(0.06 + i * 0.04, 0.4 + i * 0.04, p)) * 1.14; });
    an.forEach((q, i) => { const a = q.ph + t * q.sp, x = Math.cos(a) * q.rr, z = Math.sin(a) * q.rr * 0.8 - 2; q.a.root.position.set(x, w.terr.hf(x, z), z); q.a.root.rotation.y = -a - Math.PI / 2; q.a.walk(t + i, q.sp ? 0 : sstep(-0.25, 0.35, Math.sin(t * 0.45 + i)), q.sp ? 2.2 : 0.6); });
    // Adam walks the garden, tending it
    const aa = t * 0.12 + 1, ax = Math.cos(aa) * 5, az = Math.sin(aa) * 4 - 1, ground = w.terr.hf(ax, az);
    const vx = -Math.sin(aa) * 5, vz = Math.cos(aa) * 4, going = Math.hypot(vx, vz), here = ease(sstep(0.04, 0.2, p));
    adam.pose(walking(t * 2.75), walking(t * 2.75), 0, ax, ground, az, Math.atan2(vx, vz));
    adam.u.uForm.value = here; adam.u.uLife.value = 1; adam.u.uTime.value = t; adam.shine(here, ground, t);
    // the view of the whole garden, then close beside him for the middle of the chapter, and back
    const follow = ease(sstep(0.3, 0.46, p)) * (1 - ease(sstep(0.8, 0.95, p))), far = camera.aspect < 1 ? 1.35 : 1;
    const [cx, cz] = path(p), fx = vx / going, fz = vz / going;
    const beside = V(ax + (fx * 2.3 - fz * 2.1) * far, ground + 1.35, az + (fz * 2.3 + fx * 2.1) * far); // on the inner side of his path, where no animal stands
    camera.position.set(cx, y0 + 5.2, cz).lerp(beside, follow);
    camera.lookAt(V(-1, y0 + 2, -4).lerp(V(ax, ground + 0.95, az), follow));
  };
};

// Genesis 2:21-23: a deep sleep, and a companion
SCENES.eve = (c) => {
  const { scene, camera } = c;
  const { w } = landscape(c, { look: true, mount: 0.35, seed: 2, clearing: 15, avoid: (x, z) => Math.hypot((x + 0.4) * 0.68, z - 0.35) < 1.35 });
  const flutter = butterflies(c.scene, w.terr, 12, 7, 79);
  const petals = cloud(220, () => {}, { size: 0.13, color: 0xffd8e4, op: 0.75, additive: false }); c.scene.add(petals);
  const pr = rng(231), pd = Array.from({ length: 220 }, () => ({ x: (pr() - 0.5) * 18, z: (pr() - 0.5) * 14, o: pr(), v: 0.04 + pr() * 0.05 }));
  const sunS = sunSprite(w, scene), dir = V(0.5, 0.2, -1);
  const y0 = w.terr.hf(0, 0);
  w.setSun(dir, 0.7, 0);
  const adam = person(scene), eve = person(scene, { female: true });
  let ground = y0; for (let x = -1.8; x <= 1.4; x += 0.2) ground = Math.max(ground, w.terr.hf(x, 0.3));
  eve.pose('stand', 'stand', 0, 0.75, ground, 0.3, Math.PI);
  const TN = 1500, target = eve.surface(TN, 241), tr = rng(243), lag = Array.from({ length: TN }, () => ({ o: tr(), a: tr() * 6.283, d: tr() }));
  const rib = glow(0xfff0c8, 1.4, 0, 2); scene.add(rib);
  const trail = cloud(TN, () => {}, { size: 0.05, color: 0xffd070 }); scene.add(trail);
  const beam = beamMesh(0.4, 3, 40); beam.position.set(0, y0 + 20, 0); scene.add(beam);
  const zz = aura(0xbfd0ff, 1.2, 0, 1.2); scene.add(zz);
  const rings = ringSet(scene, 0.2, y0, 0);
  let s1 = false, s2 = false;
  return (p, t) => {
    tick(w, t, camera); sunS.place(dir, 0.35); flutter(t);
    const pp = petals.geometry.attributes.position;
    pd.forEach((d, i) => { const k = (d.o + t * d.v) % 1; pp.setXYZ(i, d.x + Math.sin(t * 0.8 + i) * 0.6 + k * 2, y0 + 5 * (1 - k) + 0.1, d.z + Math.cos(t * 0.6 + i) * 0.5); });
    pp.needsUpdate = true;
    // Adam lies down into a deep sleep, wakes, stands, and holds out his hand to her
    const step = (list) => { for (const [from, to, a, b] of list) if (p < b) return [from, to, ease(sstep(a, b, p))]; const end = list[list.length - 1]; return [end[1], end[1], 0]; };
    const [a1, a2, ak] = step([['stand', 'kneel', 0.03, 0.08], ['kneel', 'sit', 0.08, 0.12], ['sit', 'lying', 0.12, 0.17], ['lying', 'lying', 0.17, 0.76], ['lying', 'sit', 0.76, 0.82], ['sit', 'kneel', 0.82, 0.86], ['kneel', 'stand', 0.86, 0.91], ['stand', 'offerR', 0.92, 0.98]]);
    const ax = lerp(-0.95, -0.55, ease(sstep(0.86, 0.91, p)));
    adam.pose(a1, a2, ak, ax, ground, 0.3);
    adam.u.uForm.value = 1; adam.u.uLife.value = 1; adam.u.uTime.value = t; adam.shine(1, ground, t);
    // the light is drawn from his side and forms a companion
    const draw = sstep(0.28, 0.56, p), formed = sstep(0.42, 0.62, p), alive = ease(sstep(0.6, 0.74, p));
    if (!s1 && p > 0.3) { s1 = true; c.sfx('choir'); }
    const [e1, e2, ek] = step([['stand', 'stand', 0, 0.91], ['stand', 'offerL', 0.92, 0.98]]);
    eve.pose(e1, e2, ek, 0.75, ground, 0.3, Math.PI);
    eve.u.uForm.value = formed; eve.u.uLife.value = alive; eve.u.uTime.value = t; eve.shine(formed, ground, t);
    const from = adam.point('chest').clone();
    rib.position.copy(from).lerp(V(0.75, ground + 1.1, 0.3), ease(draw)); rib.position.y += Math.sin(draw * Math.PI) * 1.1;
    rib.material.opacity = arc((p - 0.26) / 0.36) * 0.85; rib.scale.setScalar(0.7 + Math.sin(t * 6) * 0.08);
    const tp = trail.geometry.attributes.position;
    lag.forEach((g, i) => { const k = ease(clamp((draw - g.o * 0.45) / 0.55)), q = target[i], swirl = Math.sin(k * Math.PI) * (0.15 + g.d * 0.5), a = g.a + t * 2 + k * 5; tp.setXYZ(i, lerp(from.x, q.x, k) + Math.cos(a) * swirl, lerp(from.y, q.y, k) + Math.sin(k * Math.PI) * 0.8 + Math.sin(a) * swirl * 0.5, lerp(from.z, q.z, k) + Math.sin(a) * swirl); });
    tp.needsUpdate = true; trail.material.opacity = sstep(0.28, 0.34, p) * (1 - sstep(0.6, 0.72, p));
    beam.material.opacity = Math.sin(clamp((p - 0.15) / 0.55) * Math.PI) * 0.16;
    const asleep = sstep(0.13, 0.19, p) * (1 - sstep(0.74, 0.8, p));
    zz.position.copy(adam.point('head')).y += 0.45; zz.material.opacity = asleep * 0.22 * (0.8 + 0.2 * Math.sin(t * 1.4));
    if (!s2 && p > 0.8) { s2 = true; c.sfx('shimmer'); }
    pulse(rings, 0.9, p);
    const meet = ease(sstep(0.7, 0.95, p)), a = lerp(-0.5, 0.12, sstep(0, 1, p)), d = lerp(5.2, 3.5, meet) * (camera.aspect < 1 ? 1.4 : 1);
    camera.position.set(0.05 + Math.sin(a) * d, ground + lerp(1.8, 1.25, meet), 0.3 + Math.cos(a) * d); camera.lookAt(0.05, ground + lerp(0.6, 0.98, meet), 0.3);
  };
};
