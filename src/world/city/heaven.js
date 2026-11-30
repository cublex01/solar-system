// The clouds of heaven round a great god's throne: a low sea of soft billows with gold light under them, wisps rising
// at each side, a shaft of light coming down behind the god and sparks of gold drifting upwards. Ancient Mesopotamian
// art speaks of radiance rather than clouds; the clouds are our own picture of holiness. Sizes are in "god units",
// measured from the floor the throne stands on.
import * as THREE from 'three';
import { city, once, chance, SMALL } from './kit.js';

// a bank of billows: each a puff turned to the viewer, ragged at its edge, melting away at the floor and close to you.
// list: [x, y, z, size, strength]; day and night: [colour of the tops, colour underneath]
function bank(list, rand, { day, night, thick, glow = 0 }) {
  const n = list.length, g = new THREE.InstancedBufferGeometry(), quad = once('puff', () => new THREE.PlaneGeometry(2, 2));
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  const at = new Float32Array(n * 4), more = new Float32Array(n * 2);
  list.forEach(([x, y, z, size, strength = 1], i) => { at.set([x, y, z, size], i * 4); more.set([rand(), strength], i * 2); });
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
  g.setAttribute('aMore', new THREE.InstancedBufferAttribute(more, 2));
  g.instanceCount = n;
  const color = (c) => ({ value: new THREE.Color(...c) });
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: city.uTime, uLamps: city.uLamps, uDayTop: color(day[0]), uDayUnder: color(day[1]), uNightTop: color(night[0]), uNightUnder: color(night[1]), uThick: { value: thick }, uGlow: { value: glow } },
    vertexShader: `uniform float uTime; attribute vec4 aAt; attribute vec2 aMore; varying vec2 vP; varying float vSeed, vAlpha, vHigh, vFar;
      void main(){
        vP = position.xy; vSeed = aMore.x; vAlpha = aMore.y;
        float s = aMore.x * 6.283, t = uTime * 0.25;
        vec3 c = aAt.xyz + vec3(sin(t + s) * 0.09, sin(t * 1.3 + s * 2.0) * 0.045, cos(t * 0.8 + s) * 0.07);    // slow drifting
        float scale = length(modelMatrix[0].xyz);
        vec4 world = modelMatrix * vec4(c, 1.0), mv = viewMatrix * world;
        vec2 reach = position.xy * vec2(1.0, 0.68) * aAt.w * scale;
        mv.xy += reach;
        vHigh = world.y + reach.y - modelMatrix[3].y;          // height above the floor of the throne
        vFar = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime, uLamps, uThick, uGlow; uniform vec3 uDayTop, uDayUnder, uNightTop, uNightUnder; varying vec2 vP; varying float vSeed, vAlpha, vHigh, vFar;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){
        float out_ = length(vP);
        if (out_ > 1.4) discard;
        vec2 q = vP * 2.1 + vSeed * 40.0 + vec2(uTime * 0.05, 0.0);
        float f = n(q) * 0.55 + n(q * 2.1 + 5.0 - uTime * 0.03) * 0.28 + n(q * 4.3 + 9.0) * 0.17;
        float d = out_ + (0.5 - f) * 0.75;
        float a = smoothstep(1.0, 0.28, d) * uThick * vAlpha * smoothstep(0.0, 0.8, vHigh) * smoothstep(0.6, 3.5, vFar);
        if (a < 0.004) discard;
        float night = smoothstep(0.15, 0.9, uLamps);
        float lit = clamp(vP.y * 0.75 + 0.5 + (f - 0.5) * 0.9, 0.0, 1.0);
        vec3 col = mix(mix(uDayUnder, uNightUnder, night), mix(uDayTop, uNightTop, night), lit) * (1.0 + uGlow * (1.0 - lit) * night);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 6; // drawn after the radiance behind the throne
  return mesh;
}

// the shaft of light coming down from above
function shaft() {
  const mat = once('shaft', () => new THREE.ShaderMaterial({
    uniforms: { uTime: city.uTime, uLamps: city.uLamps },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uTime, uLamps; varying vec2 vUv; varying vec3 vN, vV;
      void main(){
        float face = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.001, 1.0), 2.2);
        float streak = 0.75 + 0.25 * sin(vUv.x * 150.796 + sin(vUv.x * 37.699) * 3.0 + uTime * 0.6);
        float fade = smoothstep(1.0, 0.35, vUv.y) * smoothstep(0.0, 0.12, vUv.y);
        float strength = mix(0.17, 0.3, smoothstep(0.15, 0.9, uLamps)) * (0.9 + 0.1 * sin(uTime * 0.7));
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.52) * face * streak * fade * strength, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  const mesh = new THREE.Mesh(once('shaftshape', () => new THREE.CylinderGeometry(0.4, 0.95, 11, 40, 1, true)), mat);
  mesh.position.set(0, 5.5, -1.45); // behind the god, so that the face stays clear
  mesh.renderOrder = 5;
  return mesh;
}

// sparks of gold drifting up
function sparks(n, rand) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = rand() * Math.PI * 2, r = 0.9 + rand() * 0.55; pos.set([Math.sin(a) * r * 1.5, rand() * 4.2, 0.15 + Math.cos(a) * r * 1.15], i * 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = once('sparks', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), glow = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, '#fff'); glow.addColorStop(0.25, 'rgba(255,255,255,0.7)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = glow; x.fillRect(0, 0, 64, 64);
    const m = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1.5, 1.15, 0.55), size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = city.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vRise;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRise = fract(position.y / 4.2 + uTime * (0.018 + 0.012 * fract(position.x * 7.3))); transformed.y = 0.2 + vRise * 4.2; transformed.x += sin(uTime * 0.5 + position.z * 9.0) * 0.07;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\ngl_PointSize = min(gl_PointSize * sin(3.14159 * vRise), 9.0); // never a great blot in front of you');
    };
    m.customProgramCacheKey = () => 'city-sparks';
    return m;
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false; points.renderOrder = 7;
  return points;
}

// everything heavenly round one throne; seed: so that each god's clouds are their own
export function heaven(seed) {
  const g = new THREE.Group(), rand = chance(seed * 977 + 7), few = SMALL ? 0.6 : 1, big = SMALL ? 1.18 : 1;
  // puffs spread round the foot of the dais (3 wide and 2.5 deep)
  const foot = (count, y, spread, from, to, front) => {
    const n = Math.round(count * few), list = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand() * 0.4, r = 0.86 + rand() * 0.5 * spread;
      const x = Math.sin(a) * 1.75 * r, z = 0.15 + Math.cos(a) * 1.4 * r * (Math.cos(a) > 0 ? front : 1);
      list.push([x, y * (0.4 + rand() * 0.9), z, (from + rand() * (to - from)) * big, Math.abs(x) < 1 && z > 0.9 ? 0.6 : 1]);
    }
    return list;
  };
  g.add(bank(foot(50, 0.28, 0.9, 0.45, 0.85, 1.05), rand, { day: [[1.0, 0.99, 0.98], [0.9, 0.68, 0.55]], night: [[0.86, 0.87, 1.0], [1.1, 0.68, 0.34]], thick: 0.82, glow: 0.3 }));
  g.add(bank(foot(26, 0.14, 1.7, 0.6, 1.05, 1.2), rand, { day: [[0.84, 0.88, 1.0], [0.66, 0.62, 0.76]], night: [[0.55, 0.62, 0.95], [0.65, 0.42, 0.34]], thick: 0.5 }));
  const sides = [];
  for (const side of [-1, 1]) for (let i = 0; i < 12; i++) sides.push([side * (1.55 + rand() * 0.45), 0.55 + i * 0.2 + rand() * 0.15, -1.15 - rand() * 0.2, 0.55 - i * 0.025, 0.85 - i * 0.05]);
  g.add(bank(sides, rand, { day: [[1.0, 0.98, 0.94], [0.95, 0.78, 0.55]], night: [[0.95, 0.9, 0.85], [0.9, 0.62, 0.38]], thick: 0.42 }));
  g.add(shaft(), sparks(SMALL ? 45 : 70, rand));
  return g;
}
