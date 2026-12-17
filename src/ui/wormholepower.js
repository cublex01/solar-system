// What stands in for the broken ground when a wormhole is indoors: a power floor feeding current into the ring,
// soft ribbons of energy flowing round the frame and sparks hanging in the air. update(flow, drawing, surge) is driven by the gate.
import * as THREE from 'three';

const MID = 1.75, RIM = 1.78;

export function createWormholePower() {
  const group = new THREE.Group();
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };

  // ----- the floor: traces running in under the ring, with charge travelling along them
  const u = { uFlow: { value: 0 }, uHard: { value: 0.3 } };
  const plate = new THREE.Mesh(new THREE.CircleGeometry(4.4, 96), new THREE.ShaderMaterial({ ...glow, uniforms: u, polygonOffset: true, polygonOffsetFactor: -3,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uFlow; uniform float uHard; varying vec2 vP;
      float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x) / 6.2831853 + 0.5;
        float lane = a * 28.0, id = floor(lane), off = abs(fract(lane) - 0.5) * r / 4.46;
        float wire = 1.0 - smoothstep(0.008, 0.03, off);
        float run = fract(r * 0.33 + uFlow * (0.28 + 0.22 * hash(id)) + hash(id + 7.0));
        float charge = pow(run, 7.0);
        float ring = 1.0 - smoothstep(0.012, 0.045, abs(fract(r * 0.9) - 0.5));
        float fade = (1.0 - smoothstep(2.4, 4.4, r)) * smoothstep(0.25, 0.8, r);
        float v = wire * (0.09 + charge * (0.6 + 1.8 * uHard)) + ring * 0.035 * (1.0 + 2.0 * uHard) + 0.035 * uHard;
        gl_FragColor = vec4(mix(vec3(0.15, 0.55, 1.0), vec3(0.75, 0.97, 1.0), charge * wire), v * fade);
      }` }));
  plate.rotation.x = -Math.PI / 2; plate.position.y = 0.065; group.add(plate);

  // ----- ribbons of energy: smooth curves that sway, swell and fade out before they move on. Nothing jumps or flickers
  const ARCS = 12, STEPS = 28, make = (color, opacity) => {
    const geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARCS * (STEPS + 1) * 4 * 3), 3));
    for (let a = 0; a < ARCS; a++) for (let k = 0; k < STEPS; k++) for (const p of [0, 2]) {
      const i = (a * (STEPS + 1) + k) * 4 + p;
      idx.push(i, i + 1, i + 4, i + 1, i + 5, i + 4);
    }
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...glow, color, opacity, side: THREE.DoubleSide }));
    m.frustumCulled = false; group.add(m); return geo.attributes.position;
  };
  const core = make(0xbfeeff, 0.6), halo = make(0x3f9dff, 0.16);
  const P = new THREE.Vector3();
  const clamp = (i, out, r = RIM) => { const t = Math.PI / 2 + (i / 9) * Math.PI * 2; return out.set(Math.cos(t) * r, MID + Math.sin(t) * r, 0.31); };
  const arcs = Array.from({ length: ARCS }, () => ({ A: new THREE.Vector3(), B: new THREE.Vector3(), life: Math.random(), rate: 0, seed: 0 }));
  function aim(arc) {
    const kind = Math.random(), i = Math.floor(Math.random() * 9);
    clamp(i, arc.A);
    if (kind < 0.6) clamp(i + (Math.random() < 0.7 ? 1 : 2), arc.B);                               // clamp to clamp
    else if (kind < 0.82) { const g = Math.random() * Math.PI; arc.B.set(Math.cos(g) * (1.2 + Math.random() * 1.6), 0.07, 0.4 + Math.sin(g) * (0.6 + Math.random() * 1.6)); }   // down to the floor
    else { clamp(i, arc.B, 0.35 + Math.random() * 0.7); arc.B.z = 0.12; }                           // curling in over the mouth
    arc.rate = 0.22 + Math.random() * 0.2; arc.seed = Math.random() * 6.283;
  }
  arcs.forEach(aim);
  function weave(dt, t, hard) {
    arcs.forEach((arc, a) => {
      arc.life += dt * arc.rate;
      if (arc.life >= 1) { arc.life = 0; aim(arc); }
      const swell = Math.sin(arc.life * Math.PI) ** 2, sway = 0.03 + arc.A.distanceTo(arc.B) * 0.07, thick = (0.007 + 0.011 * hard) * swell;
      for (let k = 0; k <= STEPS; k++) {
        const s = k / STEPS, belly = Math.sin(s * Math.PI), wild = belly * sway;
        P.lerpVectors(arc.A, arc.B, s);
        P.x += wild * (Math.sin(s * 7 + t * 1.3 + arc.seed) + 0.5 * Math.sin(s * 13 - t * 1.9 + arc.seed * 2));
        P.y = Math.max(0.07, P.y + wild * (Math.cos(s * 6 + t * 1.1 + arc.seed) + 0.5 * Math.sin(s * 11 + t * 1.6)));
        P.z += belly * (0.12 + sway * (1 + Math.sin(s * 5 + t + arc.seed)));
        const at = (a * (STEPS + 1) + k) * 4, taper = 0.35 + 0.65 * belly;
        for (const [buf, w] of [[core, thick * taper], [halo, thick * taper * 5]]) {   // two ribbons crossed, so it has width from any side
          buf.setXYZ(at, P.x - w, P.y, P.z); buf.setXYZ(at + 1, P.x + w, P.y, P.z);
          buf.setXYZ(at + 2, P.x, P.y - w, P.z + w); buf.setXYZ(at + 3, P.x, P.y + w, P.z - w);
        }
      }
    });
    core.needsUpdate = halo.needsUpdate = true;
  }

  // ----- sparks: drifting round the ring, and drawn into the mouth as it pulls
  const N = 260, seeds = [], pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) seeds.push({ a: Math.random() * 6.283, r: 0.9 + Math.random() * 2.7, y: 0.15 + Math.random() * 2.9, off: Math.random(), rate: 0.1 + Math.random() * 0.2, bob: Math.random() * 6.283 });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; {
    const g = dot.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(150,225,255,0.75)'); r.addColorStop(1, 'rgba(60,150,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ ...glow, map: new THREE.CanvasTexture(dot), size: 0.09, opacity: 0.9 }));
  sparks.frustumCulled = false; group.add(sparks);

  const light = new THREE.PointLight(0x66c8ff, 6, 9, 1.6); light.position.set(0, 1.6, 1.3); group.add(light);

  let t = 0, ease = 0, stamp = performance.now();
  return {
    group,
    update(flow, drawing, surge) {
      const now = performance.now(), dt = Math.min(0.05, (now - stamp) / 1000); stamp = now;
      ease += (Math.min(1, 0.75 * drawing + surge) - ease) * Math.min(1, dt * 3);   // it builds up and dies down gently
      const hard = ease;
      t += dt * (1 + 0.9 * hard);
      weave(dt * (1 + 0.6 * hard), t, hard);
      u.uFlow.value = flow; u.uHard.value = hard;
      for (let i = 0; i < N; i++) {
        const s = seeds[i], drift = s.a + flow * s.rate * 0.9;
        const k = (s.off + flow * s.rate) % 1, q = i < N * (0.12 + 0.88 * hard) ? k * k * k : 0;
        const x = Math.cos(drift) * s.r, z = 1.2 + Math.sin(drift) * s.r * 0.75, y = s.y + 0.14 * Math.sin(flow * 0.9 + s.bob);
        pos[i * 3] = x * (1 - q); pos[i * 3 + 1] = y + (MID - y) * q; pos[i * 3 + 2] = Math.max(-0.6, z) * (1 - q) + 0.05 * q;
      }
      geo.attributes.position.needsUpdate = true;
      light.intensity = 6 + 12 * hard + 1.2 * Math.sin(t * 1.3);
    },
  };
}
