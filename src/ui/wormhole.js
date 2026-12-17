// The wormhole gate: a ring of machined metal with a tunnel through space inside it. The tunnel is worked out for each
// pixel from where you stand, so it has real depth and shifts as you walk past, from either side.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createWormholePower } from './wormholepower.js';

const R = 1.36, MID = 1.75;   // the mouth's radius and the height of its middle

// fine scratches running round the ring, as turned metal has
function brushed() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 60 + Math.random() * 160; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 190, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

const vertex = `
  varying vec3 vLocal; varying vec3 vEye;
  void main() {
    vLocal = position;
    vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragment = `
  uniform float time; uniform float power; varying vec3 vLocal; varying vec3 vEye;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p, float wrap) {   // joins up round the tube
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float x0 = mod(i.x, wrap), x1 = mod(i.x + 1.0, wrap);
    return mix(mix(hash(vec2(x0, i.y)), hash(vec2(x1, i.y)), f.x), mix(hash(vec2(x0, i.y + 1.0)), hash(vec2(x1, i.y + 1.0)), f.x), f.y);
  }
  float clouds(vec2 p) { float v = 0.0, a = 0.5, w = 8.0; for (int i = 0; i < 4; i++) { v += a * noise(p, w); p *= 2.0; w *= 2.0; a *= 0.5; } return v; }
  void main() {
    vec3 d = normalize(vLocal - vEye);
    float R = ${R.toFixed(2)};
    vec2 p = vLocal.xy, q = d.xy;
    float a = max(dot(q, q), 1e-5), b = dot(p, q), c = dot(p, p) - R * R;
    float t = (-b + sqrt(max(b * b - a * c, 0.0))) / a;         // where the look hits the wall of the tube
    float depth = min(t * abs(d.z), 40.0);
    vec2 hit = p + q * t;
    hit += vec2(sin(depth * 0.35 - time * 0.9), cos(depth * 0.27 - time * 0.7)) * min(depth * 0.09, 0.8);   // the throat bends
    float ang = atan(hit.y, hit.x) / 6.2831853 + 0.5;
    float twist = ang + depth * 0.055 - time * 0.035;
    float gas = clouds(vec2(twist * 8.0, depth * 0.75 - time * 1.6));
    float wisps = pow(clouds(vec2((ang - depth * 0.03) * 8.0 + 3.0, depth * 1.7 - time * 3.4)), 3.0);
    float streak = pow(noise(vec2(twist * 64.0, depth * 0.5 - time * 7.0), 64.0), 9.0);
    vec3 col = mix(vec3(0.005, 0.01, 0.06), vec3(0.06, 0.2, 0.75), smoothstep(0.25, 0.7, gas));
    col = mix(col, vec3(0.45, 0.16, 0.8), smoothstep(0.45, 0.8, clouds(vec2(twist * 8.0 + 5.0, depth * 0.3 - time * 0.6))) * 0.8);
    col += vec3(0.35, 0.85, 1.0) * wisps * 3.2 + vec3(1.0) * streak * 2.2;
    float far = smoothstep(2.5, 22.0, depth);
    col = mix(col, vec3(0.75, 0.93, 1.0) * 1.5, far);           // the light at the other end
    float rim = smoothstep(R - 0.22, R, length(vLocal.xy));
    col += vec3(0.3, 0.8, 1.0) * rim * rim * 1.6;               // light bunching up at the mouth
    col = col * (1.0 + power * 0.18) + vec3(0.5, 0.8, 1.0) * power * 0.05;   // flaring as it swallows
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

// env: the reflections that make the metal shine
// soil: the colour of the ground it stands on, or 'electric' for one standing on a powered floor
export function createWormholeGate(env, soil = 0x8d765a) {
  const group = new THREE.Group(), rough = brushed();
  const metal = (color, r, o = {}) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: r, envMap: env, envMapIntensity: 0.9, ...o });
  const steel = metal(0x8d99a8, 0.38, { roughnessMap: rough, clearcoat: 0.6, clearcoatRoughness: 0.12 }), gunmetal = metal(0x3a424d, 0.45, { roughnessMap: rough }), chrome = metal(0xf2f5f8, 0.12), brass = metal(0xd6a95a, 0.3);
  const lit = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const add = (geo, mat, x, y, z, parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const ring = new THREE.Group(); ring.position.y = MID; group.add(ring);
  // a solid ring cut with flat faces and bevels, not a round tube
  const turn = (profile, mat) => { const m = add(new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 96), mat, 0, 0, 0, ring); m.rotation.x = Math.PI / 2; return m; };
  const flat = (points, mat) => { for (let i = 0; i < points.length - 1; i++) turn([points[i], points[i + 1]], mat); };   // one piece a face keeps the edges crisp
  flat([[1.38, -0.16], [1.43, -0.22], [1.68, -0.22], [1.76, -0.14], [1.76, 0.14], [1.68, 0.22], [1.43, 0.22], [1.38, 0.16], [1.38, -0.16]], steel);
  for (const s of [-1, 1]) {
    add(new THREE.TorusGeometry(1.4, 0.035, 16, 128), chrome, 0, 0, s * 0.19, ring);
    add(new THREE.TorusGeometry(1.69, 0.028, 16, 128), chrome, 0, 0, s * 0.215, ring);
    add(new THREE.TorusGeometry(1.475, 0.016, 8, 128), lit(0x7ff3ff), 0, 0, s * 0.226, ring);
    for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; add(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 10), brass, Math.cos(a) * 1.635, Math.sin(a) * 1.635, s * 0.232, ring).rotation.x = Math.PI / 2; }
  }
  const lamps = [];
  for (let i = 0; i < 9; i++) {   // the clamps round it, each with a light that chases
    const a = Math.PI / 2 + (i / 9) * Math.PI * 2, c = new THREE.Group(); c.position.set(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0); c.rotation.z = a - Math.PI / 2; ring.add(c);
    add(new RoundedBoxGeometry(0.34, 0.26, 0.6, 3, 0.04), gunmetal, 0, 0.04, 0, c);
    add(new RoundedBoxGeometry(0.22, 0.34, 0.5, 3, 0.035), steel, 0, -0.08, 0, c);
    const lamp = lit(0x1d4a57);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.15, 0.07, 0.015), lamp, 0, 0.06, s * 0.305, c);
    lamps.push(lamp);
  }
  // the frame it stands in
  for (const s of [-1, 1]) {
    add(new RoundedBoxGeometry(0.62, 0.16, 1.1, 3, 0.04), gunmetal, s * 1.3, 0.08, 0);
    const brace = add(new RoundedBoxGeometry(0.26, 0.85, 0.34, 3, 0.05), steel, s * 1.34, 0.5, 0); brace.rotation.z = s * 0.55;
    for (const z of [-0.36, 0.36]) {   // rams that steady it
      const from = new THREE.Vector3(s * 1.55, 0.14, z * 1.25), to = new THREE.Vector3(s * 1.45, 1.0, z * 0.55), d = to.clone().sub(from), len = d.length();
      for (const [r, at, l, mat] of [[0.055, 0.3, 0.6, gunmetal], [0.033, 0.72, 0.56, chrome]]) {
        const rod = add(new THREE.CylinderGeometry(r, r, len * l, 20), mat, 0, 0, 0); rod.position.copy(from).addScaledVector(d, at); rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      }
    }
  }
  const time = { value: 0 }, power = { value: 0 };
  add(new THREE.CircleGeometry(R + 0.03, 96), new THREE.ShaderMaterial({ uniforms: { time, power }, vertexShader: vertex, fragmentShader: fragment }), 0, 0, 0, ring);
  // one way in: the back is a sealed bulkhead of the same metal
  add(new THREE.CircleGeometry(R + 0.03, 96), gunmetal, 0, 0, -0.02, ring).rotation.y = Math.PI;
  for (const r of [0.42, 0.86, 1.2]) add(new THREE.TorusGeometry(r, 0.03, 12, 96), steel, 0, 0, -0.05, ring);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(new THREE.BoxGeometry(0.9, 0.09, 0.07), steel, Math.cos(a) * 0.82, Math.sin(a) * 0.82, -0.055, ring).rotation.z = a; }
  add(new THREE.CylinderGeometry(0.3, 0.36, 0.14, 24), steel, 0, 0, -0.08, ring).rotation.x = -Math.PI / 2;
  add(new THREE.TorusGeometry(0.19, 0.012, 8, 48), lit(0x7ff3ff), 0, 0, -0.155, ring);
  // dust being drawn in
  const N = 500, seeds = [], pos = new Float32Array(N * 3), dust = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) seeds.push([Math.random() * Math.PI * 2, Math.random(), Math.random() - 0.5, 0.25 + Math.random() * 0.45]);
  dust.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0x9fdcff, size: 0.028, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.frustumCulled = false; ring.add(motes);
  // streaks of light and grit rush in from the air around them
  const S = 160, from = [], line = new Float32Array(S * 6), air = new THREE.BufferGeometry();
  for (let i = 0; i < S; i++) from.push([(Math.random() - 0.5) * 6, Math.random() * 3.4, 0.6 + Math.random() * 4, Math.random(), 0.5 + Math.random() * 0.8]);
  air.setAttribute('position', new THREE.BufferAttribute(line, 3));
  const rushMat = new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const rush = new THREE.LineSegments(air, rushMat); rush.frustumCulled = false; group.add(rush);
  // rings of light thrown off while it swallows something big
  const waves = [0, 1, 2].map(() => add(new THREE.RingGeometry(R, R + 0.11, 96), new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0, 0, ring));
  // the ground round it is always broken and trembling: slabs round the mouth heave and tip toward it, and loose stones jump
  const power2 = soil === 'electric' ? createWormholePower() : null;
  if (power2) group.add(power2.group);
  const slabMat = new THREE.MeshStandardMaterial({ color: power2 ? 0 : soil, roughness: 1, flatShading: true }), slabs = [];
  const heave = new THREE.Group(); group.add(heave); heave.visible = !power2;
  for (let i = 0; i < 26; i++) {
    const x = (Math.random() - 0.5) * 6, z = 0.45 + Math.random() * 3.8, r = 0.22 + Math.random() * 0.34;
    const m = add(new THREE.CylinderGeometry(r, r * 0.8, 0.14, 5 + (i % 3)), slabMat, x, -0.08, z, heave);
    m.rotation.y = Math.random() * 6; slabs.push({ m, x, z, r, turn: m.rotation.y, beat: Math.random() * 6.3, quick: 9 + Math.random() * 9 });
  }
  // cracks running out from under the gate, with the wormhole's light in them
  const split = document.createElement('canvas'); split.width = split.height = 512;
  const g = split.getContext('2d'); g.lineCap = 'round';
  const crack = (x, y, a, width, len) => {
    for (let n = 0; n < len; n++) {
      const nx = x + Math.cos(a) * 16, ny = y + Math.sin(a) * 16;
      for (const [w, ink] of [[width * 3.2, 'rgba(20,12,6,0.75)'], [width, 'rgba(120,225,255,0.95)']]) { g.strokeStyle = ink; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); }
      x = nx; y = ny; a += (Math.random() - 0.5) * 1.1; width *= 0.91;
      if (width > 1 && Math.random() < 0.16) crack(x, y, a + (Math.random() < 0.5 ? 1 : -1), width * 0.7, len - n - 1);
    }
  };
  for (let i = 0; i < 11; i++) crack(256, 4, 0.12 + i * 0.27 + Math.random() * 0.2, 4.5, 15);
  const splitMap = new THREE.CanvasTexture(split); splitMap.colorSpace = THREE.SRGBColorSpace;
  const splitMat = new THREE.MeshBasicMaterial({ map: splitMap, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 });
  add(new THREE.PlaneGeometry(8, 5.5), splitMat, 0, 0.025, 2.75, heave).rotation.x = -Math.PI / 2;
  const stones = Array.from({ length: 70 }, () => {
    const x = (Math.random() - 0.5) * 6.5, z = Math.random() * 4.5, m = add(new THREE.DodecahedronGeometry(0.03 + Math.random() * 0.06, 0), slabMat, x, 0, z, heave);
    return { m, x, z, beat: Math.random() * 6.3, quick: 5 + Math.random() * 8, off: Math.random(), rate: 0.16 + Math.random() * 0.22 };
  });
  let last = 0, flow = 0, surge = 0;
  return {
    group,
    pull: 0,   // how hard it is drawing someone in, 0 to 1. Only the +Z face is open
    gulp: 0,   // 0 to 1 while it swallows something big
    // it never rests; drawing someone in drives it harder, and swallowing them harder still
    update(t) {
      const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
      const drawing = Math.min(1, this.pull);
      surge = Math.max(this.gulp, surge - dt * 0.8);
      const hard = 0.3 + 0.7 * drawing + 0.6 * surge;
      flow += dt * (1 + 1.2 * drawing + 2.6 * surge);   // everything in it runs on this clock, so it all speeds up together
      time.value = flow; power.value = surge + drawing * 0.15;
      power2?.update(flow, drawing, surge);
      rushMat.opacity = Math.min(1, 0.25 + 0.55 * drawing + 0.4 * surge);
      splitMat.opacity = Math.min(1, 0.15 + hard) * (0.85 + 0.15 * Math.sin(flow * 13));
      for (const s of slabs) {
        const near = Math.max(0, 1 - Math.hypot(s.x, s.z) / 5), a = hard * (0.35 + near), shake = Math.sin(flow * s.quick + s.beat);
        s.m.position.y = -0.095 + 0.08 * Math.min(1, hard * 3) + a * (0.016 + 0.016 * shake);
        // tipped up at the far edge, as if the mouth were dragging it in
        s.m.rotation.set(a * (0.13 + 0.07 * shake), s.turn, a * 0.2 * Math.sin(flow * s.quick * 0.7 + s.beat), 'XZY');
        s.m.position.x = s.x + 0.02 * a * Math.sin(flow * 31 + s.beat);
      }
      // loose stones: some lift off and go in, more of them the harder it pulls; the rest jump where they lie
      const flying = 14 + 40 * drawing + 16 * Math.min(1, surge);
      stones.forEach((p, i) => {
        if (i < flying) {
          const k = (p.off + flow * p.rate) % 1, q = k * k * k, swirl = q * 3.5 + p.beat;
          p.m.position.set(p.x * (1 - q) + Math.cos(swirl) * q * (1 - q) * 1.6, 0.03 + (MID - 0.03) * q + Math.sin(swirl) * q * (1 - q) * 1.6, p.z * (1 - q));
          p.m.scale.setScalar(1 - 0.85 * q); p.m.rotation.set(k * 9, k * 7, 0);
        } else { p.m.position.set(p.x, 0.03 + Math.abs(Math.sin(flow * p.quick + p.beat)) * hard * 0.3, p.z); p.m.scale.setScalar(1); }
      });
      waves.forEach((m, i) => {
        const k = (flow * 0.5 + i / 3) % 1;
        m.visible = surge > 0.03; m.scale.setScalar(0.75 + k * 1.3); m.material.opacity = Math.min(1, surge) * (1 - k) * 0.45;
      });
      for (let i = 0; i < S; i++) {
          const [x, y, z, off, speed] = from[i], k = (off + flow * speed * 0.9) % 1;
          for (const [end, q] of [[0, k * k], [1, Math.max(0, k - 0.07) ** 2]]) {
            const turn = q * q * 2.2, hx = x * (1 - q), hy = (y - MID) * (1 - q);
            line.set([hx * Math.cos(turn) - hy * Math.sin(turn), MID + hx * Math.sin(turn) + hy * Math.cos(turn), z * (1 - q)], i * 6 + end * 3);
          }
      }
      air.attributes.position.needsUpdate = true;
      for (let i = 0; i < lamps.length; i++) lamps[i].color.setHex((flow * 7 - i + 90) % 9 < 2 ? 0x9ffaff : 0x1d4a57);
      for (let i = 0; i < N; i++) {
        const [a, off, z, speed] = seeds[i], k = (off + flow * speed * 0.45) % 1, r = 1.3 * (1 - k * k) + 0.05, th = a + k * 5.5;
        pos[i * 3] = Math.cos(th) * r; pos[i * 3 + 1] = Math.sin(th) * r; pos[i * 3 + 2] = (z + 0.5) * 1.6 * (1 - k) + 0.02;
      }
      dust.attributes.position.needsUpdate = true;
    },
  };
}
