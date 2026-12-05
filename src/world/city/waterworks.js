// Water at the foot of the Great Ziggurat: falls that pour like real water (a glassy lip, clear sheets that speed up
// and break into white streaks as they fall, churning foam at the bottom, spray and mist), and clear pools you can
// see into, with sunlight dancing on a pale stone floor, rings spreading from the falls, and koi swimming below.
import * as THREE from 'three';
import { city, chance, SMALL, V, TAU, once } from './kit.js';

const NOISE = `
float wH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float wN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wH(i), wH(i + vec2(1.0, 0.0)), f.x), mix(wH(i + vec2(0.0, 1.0)), wH(i + vec2(1.0, 1.0)), f.x), f.y); }`;

// ---------- the falls ----------
// vUv.y is 1 at the lip and 0 at the foot. Water falls faster the further it drops, so the pattern is read along
// sqrt(distance fallen): it starts slow and smooth and stretches into fast streaks lower down.
export function fallMaterial() {
  const u = { uTime: city.uTime, uLamps: city.uLamps, uBright: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uLamps, uBright; varying vec2 vUv;
      ${NOISE}
      void main(){
        float x = vUv.x, s = 1.0 - vUv.y, fall = sqrt(s), t = uTime;
        // ragged sides that wander as the water falls
        float wob = (wN(vec2(fall * 6.0 - t * 1.1, 3.0)) - 0.5) * 0.06 * s;
        float side = smoothstep(0.0, 0.05 + 0.05 * s, x + wob) * smoothstep(1.0, 0.95 - 0.05 * s, x + wob);
        // streaks: long threads of water, several layers at different speeds
        float a = wN(vec2(x * 34.0, fall * 6.0 - t * 1.5));
        float b = wN(vec2(x * 81.0 + 7.0, fall * 13.0 - t * 2.6));
        float c = wN(vec2(x * 170.0 + 3.0, fall * 26.0 - t * 4.1));
        float thread = a * 0.5 + b * 0.32 + c * 0.18;
        // the water takes in air as it falls and turns white
        float air = smoothstep(0.62 - 0.3 * s, 0.95 - 0.25 * s, thread);
        // the lip: a smooth glassy roll with a bright line of light
        float lip = 1.0 - smoothstep(0.0, 0.07, s);
        float glint = exp(-pow((s - 0.025) / 0.012, 2.0)) * (0.6 + 0.4 * wN(vec2(x * 60.0, t * 3.0)));
        // churning foam at the foot
        float churn = wN(vec2(x * 14.0, s * 7.0 + t * 0.8)) * 0.6 + wN(vec2(x * 33.0 - t * 0.6, s * 15.0 + t * 1.7)) * 0.4;
        float foam = smoothstep(0.78, 1.0, s) * smoothstep(0.25, 0.65, churn + (s - 0.85) * 2.0);
        // a few gaps where the sheet is thin and you see the wall through it
        float thin = smoothstep(0.32, 0.18, a + 0.1 * s) * (1.0 - lip) * (1.0 - foam);
        vec3 clear = mix(vec3(0.42, 0.62, 0.68), vec3(0.6, 0.78, 0.84), lip);
        vec3 white = vec3(0.93, 0.97, 1.0);
        vec3 col = mix(clear, white, max(air * 0.92, foam));
        col += vec3(1.0) * glint * 0.8 + white * pow(c, 6.0) * 0.5 * (1.0 - lip);   // sparkles where light catches drops
        float alpha = mix(0.38, 0.92, max(air, foam)) * mix(1.0, 0.82, lip) * (1.0 - thin * 0.75);
        alpha *= side;
        col *= uBright;
        col += vec3(0.55, 0.75, 1.0) * uLamps * (0.12 + 0.25 * max(air, foam));      // lit from below after dusk
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  return { material, u };
}

// ---------- mist and spray where the falls land ----------
function spray(group, spots) {
  const per = SMALL ? 40 : 90, n = spots.length * per, r = chance(77);
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
  spots.forEach(([x, z, along, out], k) => {
    for (let i = 0; i < per; i++) {
      const j = k * per + i;
      pos.set([x + along[0] * (r() - 0.5) * 12, 0.3, z + along[1] * (r() - 0.5) * 12], j * 3);
      seed.set([r(), r(), out[0], out[1]], j * 4);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: city.uTime, uLamps: city.uLamps }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; attribute vec4 aSeed; varying float vA;
      void main(){
        float life = fract(uTime * (0.22 + 0.2 * aSeed.y) + aSeed.x);
        vec3 p = position;
        p.y += life * (1.6 + 2.4 * aSeed.y);
        p.xz += aSeed.zw * life * (0.8 + 2.2 * aSeed.x);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min((0.9 + 1.8 * life) * 260.0 / -mv.z, 90.0);
        vA = sin(life * 3.14159) * (0.5 - 0.3 * aSeed.y) * smoothstep(1.5, 5.0, -mv.z);
      }`,
    fragmentShader: `uniform float uLamps; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * 0.42;
        gl_FragColor = vec4(mix(vec3(0.95, 0.98, 1.0), vec3(0.6, 0.78, 1.0), uLamps * 0.6), a); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  group.add(pts);
}

// ---------- clear pools ----------
// The surface mirrors the sky at a glancing angle and lets you see in when you look down; rings spread from the
// falls. Below it lies a floor of pale stone with sunlight dancing on it.
function poolSurface(sky, x, z, w, d, ring) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: city.uTime, uLamps: city.uLamps, uSun: sky.uSun, uZenith: sky.uZenith, uHorizon: sky.uHorizon, uSunCol: sky.uSunCol,
      uRing: { value: new THREE.Vector4(ring ? ring[0] : 0, ring ? ring[1] : 0, ring ? 1 : 0, 0) }, uBox: { value: new THREE.Vector4(x, z, w / 2, d / 2) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime, uLamps; uniform vec3 uSun, uZenith, uHorizon, uSunCol; uniform vec4 uRing, uBox; varying vec3 vW;
      ${NOISE}
      float hgt(vec2 p){
        float h = wN(p * 0.9 + vec2(uTime * 0.35, uTime * 0.2)) * 0.5 + wN(p * 2.3 - vec2(uTime * 0.5, -uTime * 0.3)) * 0.3 + wN(p * 5.1 + uTime * 0.8) * 0.12;
        if (uRing.z > 0.5) { float r = length(p - uRing.xy); h += sin(r * 7.0 - uTime * 6.0) * 0.22 * exp(-r * 0.32); }
        return h;
      }
      void main(){
        vec2 p = vW.xz;
        float h = hgt(p), e = 0.08;
        vec3 n = normalize(vec3((h - hgt(p + vec2(e, 0.0))) * 0.9, 1.0, (h - hgt(p + vec2(0.0, e))) * 0.9));
        vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n); r.y = abs(r.y);
        vec3 skyCol = mix(uHorizon, uZenith, pow(clamp(r.y, 0.0, 1.0), 0.5));
        float fres = 0.03 + 0.97 * pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 5.0);
        float sun = pow(max(dot(r, normalize(uSun)), 0.0), 220.0) * 3.0 * smoothstep(-0.02, 0.1, uSun.y);
        // near the rim the water looks deeper and greener
        vec2 q = abs(p - uBox.xy) - uBox.zw;
        float edge = smoothstep(-1.2, 0.0, max(q.x, q.y));
        vec3 tint = mix(vec3(0.05, 0.3, 0.33), vec3(0.03, 0.18, 0.2), edge);
        vec3 col = mix(tint, skyCol, fres) + uSunCol * sun;
        col += vec3(0.25, 0.55, 0.7) * uLamps * 0.12;
        gl_FragColor = vec4(col, clamp(0.34 + fres * 0.9 + sun + edge * 0.2, 0.0, 1.0));
      }`,
  });
}
// a well-known way to draw the dancing light under water
const floorMat = () => once('pool-floor', () => new THREE.ShaderMaterial({
  uniforms: { uTime: city.uTime, uLamps: city.uLamps },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uTime, uLamps; varying vec3 vW;
    ${NOISE}
    float caustic(vec2 uv, float t){
      vec2 p = mod(uv * 6.28318, 6.28318) - 250.0, i = p; float c = 1.0, inten = 0.005;
      for (int n = 0; n < 4; n++) {
        float tt = t * (1.0 - (3.5 / float(n + 1)));
        i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
        c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
      }
      c /= 4.0; c = 1.17 - pow(c, 1.4);
      return clamp(pow(abs(c), 8.0), 0.0, 1.0);
    }
    void main(){
      vec2 p = vW.xz;
      vec2 tile = p / 0.9, f = fract(tile);
      float joint = step(min(f.x, f.y), 0.04);
      vec3 stone = vec3(0.62, 0.72, 0.68) * (0.85 + 0.2 * wH(floor(tile))) * (1.0 - 0.3 * joint);
      stone = mix(stone, vec3(0.3, 0.42, 0.28), smoothstep(0.55, 0.8, wN(p * 0.6)) * 0.5); // a little green weed
      float light = caustic(p * 0.22, uTime * 0.5 + 23.0);
      vec3 col = stone * (0.55 + 0.25 * (1.0 - uLamps)) + vec3(0.9, 1.0, 0.95) * light * 0.55 * (1.0 - 0.8 * uLamps);
      col = mix(col, col * vec3(0.55, 0.85, 0.9), 0.5);
      gl_FragColor = vec4(col, 1.0);
    }`,
}));

// ---------- koi ----------
const koiTexture = (kind) => once('koi-' + kind, () => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'), r = chance(kind * 13 + 5);
  const base = kind === 1 ? '#f2b437' : '#f6f1e6';
  x.fillStyle = base; x.fillRect(0, 0, 256, 128);
  const blot = (col, n, big) => { x.fillStyle = col; for (let i = 0; i < n; i++) { x.beginPath(); x.ellipse(20 + r() * 216, 20 + r() * 88, big * (0.5 + r()), big * (0.4 + r() * 0.6), r() * TAU, 0, TAU); x.fill(); } };
  if (kind === 0) blot('#d8300c', 9, 34);                 // red and white
  if (kind === 1) { blot('#f8d071', 9, 18); blot('#e98a1a', 4, 14); } // all gold
  if (kind === 2) { blot('#d33a12', 7, 30); blot('#141110', 8, 16); } // red, white and black
  if (kind === 3) blot('#ff6a10', 12, 34);                // orange
  // scales
  x.globalAlpha = 0.12; x.strokeStyle = '#000';
  for (let yy = 0; yy < 128; yy += 7) for (let xx = (yy / 7) % 2 * 4; xx < 256; xx += 8) { x.beginPath(); x.arc(xx, yy, 4, 0, Math.PI); x.stroke(); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});
// one fish about 60 cm long, nose at +x; aTail rises toward the tail so only the back half sways
const koiGeometry = () => once('koi-geo', () => {
  const body = new THREE.SphereGeometry(0.5, 18, 10);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), taper = x < 0 ? 1 + x * 1.1 : 1 - x * x * 0.6; // slimmer toward the tail
    p.setXYZ(i, x * 0.62, p.getY(i) * 0.2 * taper, p.getZ(i) * 0.26 * taper);
  }
  body.computeVertexNormals();
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([-0.24, 0, 0, -0.44, 0.13, 0, -0.4, 0, 0, -0.24, 0, 0, -0.4, 0, 0, -0.44, -0.13, 0].map((v, i) => (i % 3 === 1 ? v : v)), 3));
  tail.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.5, 0, 0.9, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.1], 2));
  tail.computeVertexNormals();
  const fins = new THREE.BufferGeometry(); // two little side fins
  fins.setAttribute('position', new THREE.Float32BufferAttribute([0.1, -0.03, 0.1, 0.0, -0.04, 0.22, -0.02, -0.03, 0.08, 0.1, -0.03, -0.1, -0.02, -0.03, -0.08, 0.0, -0.04, -0.22], 3));
  fins.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 2));
  fins.computeVertexNormals();
  const parts = [body, tail, fins].map((g) => g.index ? g.toNonIndexed() : g);
  parts.forEach((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); });
  // merge by hand (all non-indexed)
  const merged = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const size = parts[0].attributes[k].itemSize, all = [];
    parts.forEach((g) => all.push(...g.attributes[k].array));
    merged.setAttribute(k, new THREE.Float32BufferAttribute(all, size));
  }
  return merged;
});
function koiMaterial(kind) {
  const m = new THREE.MeshStandardMaterial({ map: koiTexture(kind), roughness: 0.35, metalness: kind === 1 ? 0.45 : 0.05, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = city.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float phase = 0.0;
          #ifdef USE_INSTANCING
            phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
          #endif
          float back = clamp(-transformed.x / 0.44 + 0.15, 0.0, 1.0);
          transformed.z += sin(uTime * 7.0 + phase - transformed.x * 7.0) * 0.07 * back * back;
        }`);
  };
  m.customProgramCacheKey = () => 'koi';
  return m;
}
// koi wander round a pool on smooth looping paths, keeping clear of the rim
function koi(group, pools) {
  const r = chance(404), fish = [];
  pools.forEach(({ x, z, w, d, count }) => {
    for (let i = 0; i < count; i++) {
      fish.push({ x, z, hx: w / 2 - 0.9, hz: d / 2 - 0.9, a: r() * TAU, b: r() * TAU, fa: 0.05 + r() * 0.06, fb: 0.04 + r() * 0.05, kind: Math.floor(r() * 4),
        size: 1.05 + r() * 0.65, y: 0.13 + r() * 0.07 });
    }
  });
  const meshes = [0, 1, 2, 3].map((kind) => {
    const list = fish.filter((f) => f.kind === kind);
    const m = new THREE.InstancedMesh(koiGeometry(), koiMaterial(kind), Math.max(list.length, 1));
    m.count = list.length; m.frustumCulled = false; group.add(m);
    return { m, list };
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), sc = V(1, 1, 1), at = V(0, 0, 0);
  // two slow waves mixed on each axis, so the fish roam the whole pool instead of hugging the rim
  const where = (f, t) => [
    f.x + (Math.sin(f.a + t * f.fa * TAU) * 0.6 + Math.sin(f.b * 1.7 + t * f.fb * TAU * 1.9) * 0.4) * f.hx,
    f.z + (Math.sin(f.b + t * f.fb * TAU * 1.3) * 0.6 + Math.cos(f.a * 2.3 + t * f.fa * TAU * 0.7) * 0.4) * f.hz];
  return (t) => {
    for (const { m, list } of meshes) {
      list.forEach((f, i) => {
        const [x, z] = where(f, t), [x2, z2] = where(f, t + 0.15);
        q.setFromAxisAngle(up, Math.atan2(-(z2 - z), x2 - x));
        m.setMatrixAt(i, m4.compose(at.set(x, f.y, z), q, sc.setScalar(f.size)));
      });
      m.instanceMatrix.needsUpdate = true;
    }
  };
}

// Builds every pool: { x, z, w, d, ring: [x, z] where a fall lands, koi: how many fish }, and the spray of the falls.
export function buildWaters(group, sky, pools, falls) {
  for (const p of pools) {
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d).rotateX(-Math.PI / 2).translate(p.x, 0.32, p.z), poolSurface(sky, p.x, p.z, p.w, p.d, p.ring));
    surface.renderOrder = 2;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d).rotateX(-Math.PI / 2).translate(p.x, 0.05, p.z), floorMat());
    group.add(floor, surface);
  }
  spray(group, falls);
  const swim = koi(group, pools.map((p) => ({ ...p, count: SMALL ? Math.ceil(p.koi / 2) : p.koi })));
  return (t) => swim(t);
}
