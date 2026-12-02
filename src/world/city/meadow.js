// The meadow of the holy garden: tall flowers (sunflowers, pink dahlias, spires of lupin and delphinium), two clear
// brooks winding out from the temple pools with a little fall where each leaves its pool, stones along their banks,
// and butterflies. Everything here is drawn in code.
import * as THREE from 'three';
import { TAU, V, chance, city, SMALL } from './kit.js';

// the two brooks, mirrored left and right: from the outer end of each reflecting pool out through the meadow
const PATH = [[66.2, 112], [76, 124], [86, 131], [99, 126], [112, 136], [126, 141], [137, 152], [150, 157], [163, 166], [176, 174]];
export const BROOKS = [1, -1].map((s) => new THREE.CatmullRomCurve3(PATH.map(([x, z]) => V(s * x, 0.06, z))));
const brookDots = BROOKS.flatMap((c) => c.getSpacedPoints(120));
export const nearBrook = (x, z, room = 3.5) => brookDots.some((p) => Math.abs(p.x - x) < room && Math.abs(p.z - z) < room && Math.hypot(p.x - x, p.z - z) < room);
const brookWidth = (t) => 2.8 + 0.9 * Math.sin(t * 23) + 0.5 * Math.sin(t * 57);

// ---------- painted flower heads ----------
function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const sunflower = () => paint(256, 256, (x) => {
  for (const [n, len, col, off] of [[22, 118, '#f2a81c', 0], [22, 104, '#ffd23a', 0.14]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + off;
      x.save(); x.translate(128, 128); x.rotate(a);
      const g = x.createLinearGradient(40, 0, len, 0); g.addColorStop(0, '#e08a10'); g.addColorStop(0.35, col); g.addColorStop(1, '#ffe46a');
      x.fillStyle = g; x.beginPath(); x.moveTo(40, -9); x.quadraticCurveTo(len * 0.75, -16, len, 0); x.quadraticCurveTo(len * 0.75, 16, 40, 9); x.fill();
      x.restore();
    }
  }
  const g = x.createRadialGradient(128, 128, 4, 128, 128, 50); g.addColorStop(0, '#5a3010'); g.addColorStop(1, '#2a1406');
  x.fillStyle = g; x.beginPath(); x.arc(128, 128, 50, 0, TAU); x.fill();
  x.fillStyle = 'rgba(255,190,80,0.35)';
  for (let i = 0; i < 160; i++) { const a = i * 2.39996, d = Math.sqrt(i / 160) * 46; x.beginPath(); x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 1.6, 0, TAU); x.fill(); }
});
// a full, layered head, nearly white so that each flower can be tinted pink, coral, peach or left white
const dahlia = () => paint(256, 256, (x) => {
  for (const [n, rad, len, shade] of [[16, 60, 64, '#f3d6e0'], [16, 46, 58, '#f8e2ea'], [14, 32, 50, '#fceef2'], [12, 18, 38, '#ffffff'], [9, 6, 24, '#fff8f4']]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rad * 0.05;
      x.save(); x.translate(128, 128); x.rotate(a);
      const g = x.createLinearGradient(rad - 10, 0, rad + len, 0); g.addColorStop(0, '#d8a4b8'); g.addColorStop(0.5, shade); g.addColorStop(1, '#ffffff');
      x.fillStyle = g; x.beginPath(); x.ellipse(rad + len / 2 - 8, 0, len / 2, 12 - rad * 0.06, 0, 0, TAU); x.fill();
      x.restore();
    }
  }
  x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(128, 128, 7, 0, TAU); x.fill();
});
// a spire of small flowers, widest at the foot
const spire = () => paint(128, 512, (x) => {
  x.strokeStyle = '#3f7a2a'; x.lineWidth = 5; x.beginPath(); x.moveTo(64, 512); x.lineTo(64, 30); x.stroke();
  const r = chance(5);
  for (let i = 0; i < 150; i++) {
    const t = Math.pow(r(), 0.8), y = 500 - t * 470, wide = (1 - t) * 44 + 10, px = 64 + (r() * 2 - 1) * wide;
    x.fillStyle = ['#ffffff', '#f2f0ff', '#e8e4fa'][Math.floor(r() * 3)];
    x.beginPath(); x.ellipse(px, y, 9 - t * 3, 7 - t * 2, r() * TAU, 0, TAU); x.fill();
    x.fillStyle = 'rgba(120,100,180,0.35)'; x.beginPath(); x.arc(px, y, 2, 0, TAU); x.fill();
  }
  x.fillStyle = '#5e9c3a';
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; x.beginPath(); x.ellipse(64 + s * 26, 488 - i * 6, 28, 7, s * 0.5, 0, TAU); x.fill(); }
});
const wings = () => paint(256, 128, (x) => {
  for (const s of [-1, 1]) {
    x.save(); x.translate(128, 64); x.scale(s, 1);
    x.fillStyle = '#ffffff'; x.strokeStyle = '#3a2a2a'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(4, -4); x.bezierCurveTo(40, -70, 120, -66, 116, -20); x.bezierCurveTo(112, 4, 50, 8, 4, 2); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(4, 4); x.bezierCurveTo(30, 10, 92, 24, 80, 52); x.bezierCurveTo(66, 70, 22, 50, 4, 8); x.fill(); x.stroke();
    x.fillStyle = 'rgba(40,30,30,0.85)'; x.beginPath(); x.arc(96, -30, 8, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(96, -30, 3, 0, TAU); x.fill();
    x.restore();
  }
  x.fillStyle = '#2a1e1a'; x.fillRect(124, 30, 8, 70);
});

// flowers sway from the ground up, each plant in its own time
function swaying(mat, amount) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = city.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        vec2 tp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
        vec2 tp = vec2(0.0);
      #endif
      float bend = mvPosition.y * mvPosition.y * ${amount.toFixed(3)};
      mvPosition.x += sin(uTime * 1.3 + tp.x * 0.9 + tp.y * 0.3) * bend;
      mvPosition.z += cos(uTime * 1.05 + tp.y * 0.8) * bend * 0.7;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => 'flower' + amount;
  return mat;
}

// ok(x, z): may a flower grow here
export function buildMeadow(group, { ok, U }) {
  const r = chance(901), few = SMALL ? 0.55 : 1;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), c = new THREE.Color();

  // ---------- where the flowers grow: clumps of one kind each ----------
  const kinds = { sun: [], dahlia: [], spire: [] };
  const goal = { sun: 520 * few, dahlia: 760 * few, spire: 1700 * few };
  const beds = [];
  for (let tries = 0; tries < 6000; tries++) {
    const a = r() * TAU, d = 72 + Math.sqrt(r()) * 124, cx = Math.sin(a) * d, cz = Math.cos(a) * d;
    if (!ok(cx, cz)) continue;
    const pick = r(), kind = pick < 0.22 ? 'sun' : pick < 0.5 ? 'dahlia' : 'spire';
    if (kinds[kind].length >= goal[kind]) { if (Object.keys(goal).every((k) => kinds[k].length >= goal[k])) break; continue; }
    const rad = 1.4 + r() * 2.4, n = 5 + Math.floor(r() * 10), tint = kind === 'spire' ? [0x8a9cff, 0x6f7cf0, 0xf5a8d8, 0xffffff, 0xb8a0ff, 0xff8cc0][Math.floor(r() * 6)] : kind === 'dahlia' ? [0xff8fb8, 0xffb0cc, 0xff7a9c, 0xffffff, 0xffc8a8][Math.floor(r() * 5)] : 0xffffff;
    for (let i = 0; i < n; i++) {
      const b = r() * TAU, dd = Math.sqrt(r()) * rad, x = cx + Math.cos(b) * dd, z = cz + Math.sin(b) * dd;
      if (ok(x, z)) kinds[kind].push([x, z, tint]);
    }
    beds.push([cx, cz, rad + 1]);
  }

  // stems and heads
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.03, 1, 5, 1, true).translate(0, 0.5, 0);
  const stemMat = swaying(new THREE.MeshStandardMaterial({ color: 0x4a8a30, roughness: 0.9 }), 0.03);
  const head = new THREE.PlaneGeometry(1, 1);
  const headMat = (map, glow) => swaying(new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow }), 0.03);
  const grow = (list, mat, { h0, h1, s0, s1, tilt }) => {
    if (!list.length) return null;
    const stems = new THREE.InstancedMesh(stemGeo, stemMat, list.length), heads = new THREE.InstancedMesh(head, mat, list.length);
    list.forEach(([x, z, tint], i) => {
      const h = h0 + r() * (h1 - h0), s = s0 + r() * (s1 - s0), yaw = (r() - 0.5) * 1.6; // most face the way visitors come in
      m4.compose(V(x, 0, z), q.setFromAxisAngle(V(0, 1, 0), r() * TAU), V(1, h, 1)); stems.setMatrixAt(i, m4);
      e.set(-tilt - r() * 0.3, yaw, (r() - 0.5) * 0.4);
      m4.compose(V(x, h, z), q.setFromEuler(e), V(s, s, s)); heads.setMatrixAt(i, m4);
      heads.setColorAt(i, c.set(tint));
    });
    group.add(stems, heads);
    return heads;
  };
  const sunMat = headMat(sunflower(), 0.06), dahliaMat = headMat(dahlia(), 0.06);
  grow(kinds.sun, sunMat, { h0: 1.1, h1: 1.7, s0: 0.42, s1: 0.62, tilt: 0.25 });
  grow(kinds.dahlia, dahliaMat, { h0: 0.5, h1: 0.9, s0: 0.3, s1: 0.48, tilt: 0.7 });

  // spires: two crossed cards each
  const crossed = (() => { const a = new THREE.PlaneGeometry(0.42, 1).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2); const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], k === 'uv' ? 2 : 3)); g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + 4)]); return g; })();
  const spireMat = swaying(new THREE.MeshStandardMaterial({ map: spire(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.05 }), 0.035);
  spireMat.emissiveMap = spireMat.map;
  if (kinds.spire.length) {
    const sp = new THREE.InstancedMesh(crossed, spireMat, kinds.spire.length);
    kinds.spire.forEach(([x, z, tint], i) => { const h = 0.8 + r() * 0.6; m4.compose(V(x, 0, z), q.setFromAxisAngle(V(0, 1, 0), r() * TAU), V(h * 0.9, h, h * 0.9)); sp.setMatrixAt(i, m4); sp.setColorAt(i, c.set(tint)); });
    group.add(sp);
  }

  // ---------- the brooks ----------
  const water = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uNight; varying vec2 vU;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){
        float mid = 1.0 - abs(vU.x * 2.0 - 1.0);
        float flow = n(vec2(vU.x * 5.0, vU.y * 0.7 - uTime * 1.1)) * 0.6 + n(vec2(vU.x * 12.0, vU.y * 1.8 - uTime * 1.9)) * 0.4;
        vec3 c = mix(vec3(0.5, 0.95, 0.9), vec3(0.04, 0.5, 0.6), smoothstep(0.0, 0.7, mid));
        c = mix(c, vec3(0.95, 1.0, 1.0), smoothstep(0.6, 0.85, flow) * 0.65);
        c *= 1.0 - uNight * 0.55;
        c += vec3(0.1, 0.35, 0.38) * uNight * smoothstep(0.55, 0.8, flow);
        gl_FragColor = vec4(c, smoothstep(0.0, 0.16, mid) * 0.92);
      }`,
  });
  const stone = new THREE.MeshStandardMaterial({ color: 0xb8ad9a, roughness: 0.85, flatShading: true });
  const pebbles = [];
  for (const curve of BROOKS) {
    const N = 220, len = curve.getLength(), pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, p = curve.getPointAt(t), tan = curve.getTangentAt(t), side = V(-tan.z, 0, tan.x).normalize(), w = brookWidth(t) / 2;
      for (const s of [-1, 1]) { pos.push(p.x + side.x * w * s, 0.06, p.z + side.z * w * s); uv.push(s < 0 ? 0 : 1, t * len); }
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      if (i % 2 === 0) for (const s of [-1, 1]) if (r() < 0.7) pebbles.push([p.x + side.x * (w + 0.15) * s + (r() - 0.5) * 0.4, p.z + side.z * (w + 0.15) * s + (r() - 0.5) * 0.4, 0.2 + r() * 0.35]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    group.add(new THREE.Mesh(g, water));
  }
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, pebbles.length);
  pebbles.forEach(([x, z, s], i) => { e.set(r() * TAU, r() * TAU, 0); m4.compose(V(x, s * 0.2, z), q.setFromEuler(e), V(s * (1 + r() * 0.6), s * 0.55, s)); rocks.setMatrixAt(i, m4); });
  rocks.receiveShadow = true; group.add(rocks);
  // a little fall where each brook leaves its pool, over the pool's low rim
  const fallMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vU;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float s = h(vec2(floor(vU.x * 26.0), floor(vU.y * 6.0 + uTime * 9.0)));
        float edge = smoothstep(0.0, 0.2, vU.x) * smoothstep(1.0, 0.8, vU.x);
        gl_FragColor = vec4(mix(vec3(0.55, 0.95, 0.95), vec3(1.0), s), edge * (0.55 + 0.4 * s));
      }`,
  });
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.6), fallMat);
    f.position.set(s * 65.95, 0.33, 112); f.rotation.y = Math.PI / 2; group.add(f);
  }

  // ---------- butterflies ----------
  const nB = SMALL ? 40 : 80, wingMat = new THREE.MeshStandardMaterial({ map: wings(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.08 });
  wingMat.emissiveMap = wingMat.map;
  const half = (s) => { const g = new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2).translate(s * 0.25, 0, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5); return g; };
  const L = new THREE.InstancedMesh(half(-1), wingMat, nB), R = new THREE.InstancedMesh(half(1), wingMat, nB);
  const flutter = [];
  for (let i = 0; i < nB; i++) {
    const [x, z] = beds.length ? beds[Math.floor(r() * beds.length)] : [0, 120];
    flutter.push({ x, z, a: 0.3 + r() * 0.5, b: 0.4 + r() * 0.6, ph: r() * TAU, size: 0.35 + r() * 0.25, flap: 14 + r() * 8 });
    const tint = c.set([0xffe14a, 0xffffff, 0x7ac8ff, 0xffa040, 0xff9ad0][i % 5]);
    L.setColorAt(i, tint); R.setColorAt(i, tint);
  }
  L.frustumCulled = R.frustumCulled = false;
  group.add(L, R);
  const P = V(0, 0, 0), D = V(0, 0, 0), up = V(0, 1, 0), wq = new THREE.Quaternion(), zAxis = V(0, 0, 1);
  return (k, t) => {
    const show = k > 0.02;
    L.visible = R.visible = show;
    if (!show) return;
    flutter.forEach((b, i) => {
      const u = t * b.a + b.ph;
      P.set(b.x + Math.sin(u) * 3.2 + Math.sin(u * 2.3) * 0.8, 0.9 + Math.sin(t * b.b + b.ph) * 0.45 + Math.max(0, Math.sin(u * 0.5)) * 0.8, b.z + Math.cos(u * 0.8) * 3.2);
      D.set(Math.cos(u) * 3.2 * b.a, 0, -Math.sin(u * 0.8) * 2.56 * b.a);
      const yaw = Math.atan2(D.x, D.z), f = Math.sin(t * b.flap + b.ph) * 0.9 + 0.2;
      q.setFromAxisAngle(up, yaw);
      for (const [mesh, s] of [[L, 1], [R, -1]]) {
        wq.setFromAxisAngle(zAxis, s * f);
        m4.compose(P, q.clone().multiply(wq), V(b.size, b.size, b.size));
        mesh.setMatrixAt(i, m4);
      }
    });
    L.instanceMatrix.needsUpdate = R.instanceMatrix.needsUpdate = true;
  };
}
