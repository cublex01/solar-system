// The containment around the lab's imaginary wormhole: armoured walls, an energy dome, watching cameras and one blast
// door that scans you before it opens. blocks(x, z) is what nobody can pass; update() runs the scanner and the door.
import * as THREE from 'three';
import { HOME_GATE } from './moon.js';

const X0 = 5.2, X1 = 17.6, Z0 = 20.2, Z1 = 33.8, T = 0.6, H = 3.1, DZ = HOME_GATE.z, HALF = 1.6;
const walls = [
  [X0, X1, Z0, Z0 + T], [X0, X1, Z1 - T, Z1], [X1 - T, X1, Z0, Z1],
  [X0, X0 + T, Z0, DZ - HALF], [X0, X0 + T, DZ + HALF, Z1],
  [X0 - 0.75, X0, DZ - HALF - 0.55, DZ - HALF], [X0 - 0.75, X0, DZ + HALF, DZ + HALF + 0.55],   // the scanner's two posts
];
const inside = (x, z, [a, b, c, d], m = 0) => x > a - m && x < b + m && z > c - m && z < d + m;

export function createVault({ sfx }) {
  const group = new THREE.Group();
  const std = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const lit = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const air = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const armour = std(0x3b4452, 0.55, 0.75), dark = std(0x161e2b, 0.4, 0.8), steel = std(0x78879b, 0.3, 0.92), cyan = lit(0x5ff4ff), lamp = lit(0xff4040);
  const add = (geo, mat, x, y, z, par = group) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); par.add(o); return o; };
  const slab = (w, h, d, mat, x, y, z, par) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, par);

  // ----- walls, each with a plinth, a coping and a line of light on both faces
  for (const [a, b, c, d] of walls.slice(0, 5)) {
    const w = b - a, l = d - c, x = (a + b) / 2, z = (c + d) / 2, alongX = w > l;
    slab(w, H, l, armour, x, H / 2, z);
    slab(w + 0.12, 0.35, l + 0.12, dark, x, 0.175, z);
    slab(w + 0.16, 0.18, l + 0.16, steel, x, H + 0.09, z);
    for (const y of [0.75, 2.55]) slab(alongX ? w - 0.5 : w + 0.04, 0.06, alongX ? l + 0.04 : l - 0.5, cyan, x, y, z);
    const n = Math.round(Math.max(w, l) / 2.1);
    for (let i = 1; i < n; i++) slab(alongX ? 0.14 : w + 0.14, H - 0.4, alongX ? l + 0.14 : 0.14, dark, alongX ? a + w * i / n : x, H / 2, alongX ? z : c + l * i / n);
  }

  // ----- the floor, a path of light from the door to the wormhole, and hazard marks at the door
  const floor = add(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), std(0x232b37, 0.6, 0.6), (X0 + X1) / 2, 0.03, (Z0 + Z1) / 2); floor.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) slab(HOME_GATE.x - X0 - 2.4, 0.03, 0.08, cyan, (X0 + HOME_GATE.x - 1.6) / 2, 0.05, DZ + s * 1.25);
  for (const [r0, r1] of [[2.5, 2.62], [3.5, 3.56]]) add(new THREE.RingGeometry(r0, r1, 72), cyan, HOME_GATE.x, 0.05, DZ).rotation.x = -Math.PI / 2;
  const hz = document.createElement('canvas'); hz.width = 256; hz.height = 32; {
    const g = hz.getContext('2d'); g.fillStyle = '#e8b417'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#15171b';
    for (let i = -32; i < 288; i += 42) { g.beginPath(); g.moveTo(i, 32); g.lineTo(i + 21, 32); g.lineTo(i + 53, 0); g.lineTo(i + 32, 0); g.fill(); }
  }
  const ht = new THREE.CanvasTexture(hz); ht.colorSpace = THREE.SRGBColorSpace;
  const mark = add(new THREE.PlaneGeometry(HALF * 2, 0.4), new THREE.MeshStandardMaterial({ map: ht, roughness: 0.9 }), X0 - 0.25, 0.045, DZ); mark.rotation.set(-Math.PI / 2, 0, Math.PI / 2);

  // ----- corner towers: an emitter for the dome on top, and a camera that follows whoever is near
  const eyes = [], orbs = [];
  for (const [x, z] of [[X0 + 0.3, Z0 + 0.3], [X0 + 0.3, Z1 - 0.3], [X1 - 0.3, Z0 + 0.3], [X1 - 0.3, Z1 - 0.3]]) {
    add(new THREE.CylinderGeometry(0.46, 0.58, 4.4, 8), dark, x, 2.2, z);
    add(new THREE.TorusGeometry(0.5, 0.05, 6, 32), cyan, x, 3.7, z).rotation.x = Math.PI / 2;
    orbs.push(add(new THREE.IcosahedronGeometry(0.3, 2), air(0xbffcff, 0.9), x, 4.85, z));
    const out = [Math.sign(x - (X0 + X1) / 2), Math.sign(z - (Z0 + Z1) / 2)];
    const cam = new THREE.Group(); cam.position.set(x + out[0] * 0.6, 3.3, z + out[1] * 0.6); group.add(cam);
    slab(0.22, 0.2, 0.5, steel, 0, 0, 0, cam);
    add(new THREE.SphereGeometry(0.055, 10, 8), lit(0xff3030), 0, 0, 0.28, cam);
    eyes.push(cam);
  }

  // ----- the energy dome: a honeycomb you can see through, with a slow pulse running up it
  const dome = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float hex(vec2 p) { vec2 r = vec2(1.0, 1.732); vec2 a = mod(p, r) - r * 0.5; vec2 b = mod(p - r * 0.5, r) - r * 0.5; vec2 g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); return max(dot(g, normalize(r)), g.x); }
      void main() {
        float line = smoothstep(0.445, 0.495, hex(vUv * vec2(38.0, 12.0)));
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float pulse = pow(0.5 + 0.5 * sin(vUv.y * 14.0 - uT * 1.6), 6.0);
        gl_FragColor = vec4(0.37, 0.93, 1.0, (line * (0.13 + 0.3 * pulse) + rim * 0.22 + 0.015) * (1.0 - smoothstep(0.93, 1.0, vUv.y)));
      }` });
  const shell = add(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), dome, (X0 + X1) / 2, H, (Z0 + Z1) / 2);
  shell.scale.set((X1 - X0) * 0.66, 4.6, (Z1 - Z0) * 0.66);
  const glow = new THREE.PointLight(0x8fe9ff, 26, 17, 1.6); glow.position.set(9, 4.2, DZ); group.add(glow);

  // ----- the blast door, and the scanner in front of it
  slab(T + 0.1, 0.75, HALF * 2 + 0.3, dark, X0 + T / 2, H - 0.375, DZ);
  const leaves = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(X0 + T / 2, 0, DZ + s * HALF / 2); group.add(g);
    slab(0.34, H - 0.75, HALF, steel, 0, (H - 0.75) / 2, 0, g);
    slab(0.38, H - 0.75, 0.07, cyan, 0, (H - 0.75) / 2, -s * (HALF / 2 - 0.04), g);
    for (const y of [0.6, 1.2, 1.8]) slab(0.4, 0.1, HALF - 0.3, dark, 0, y, 0, g);
    return { g, s };
  });
  for (const s of [-1, 1]) { slab(0.75, 2.75, 0.55, dark, X0 - 0.375, 1.375, DZ + s * (HALF + 0.275)); slab(0.5, 2.3, 0.04, cyan, X0 - 0.375, 1.3, DZ + s * (HALF - 0.01)); }
  slab(0.75, 0.3, HALF * 2 + 1.1, dark, X0 - 0.375, 2.9, DZ);
  const beam = slab(0.05, 0.03, HALF * 2, air(0x6fffb0, 0.75), X0 - 0.4, 1, DZ);
  add(new THREE.SphereGeometry(0.11, 12, 8), lamp, X0 - 0.55, 3.18, DZ);
  const face = document.createElement('canvas'); face.width = 640; face.height = 200;
  const tex = new THREE.CanvasTexture(face); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const board = add(new THREE.PlaneGeometry(3.1, 0.97), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), X0 - 0.05, H + 0.75, DZ); board.rotation.y = -Math.PI / 2;
  let wrote = '';
  function write(line, colour) {
    if (wrote === line) return; wrote = line;
    const g = face.getContext('2d');
    g.fillStyle = '#0b1622'; g.fillRect(0, 0, 640, 200); g.strokeStyle = colour; g.lineWidth = 8; g.strokeRect(4, 4, 632, 192);
    g.textAlign = 'center'; g.fillStyle = '#eafaff'; g.font = "700 46px 'Space Grotesk', Arial"; g.fillText('WORMHOLE CONTAINMENT', 320, 72);
    g.fillStyle = colour; g.font = "700 50px 'Space Grotesk', Arial"; g.fillText(line, 320, 140);
    g.fillStyle = 'rgba(234,250,255,0.6)'; g.font = "500 27px 'Space Grotesk', Arial"; g.fillText('imaginary', 320, 180);
    tex.needsUpdate = true;
  }
  write('RESTRICTED', '#ff5a5a');

  let open = 0, scan = 0, hold = 0, was = false;
  return {
    group,
    door: [X0 - 1.6, DZ],
    within: (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1,
    // for the camera: the doorway counts as wall too, unless you are standing in it, or the lintel fills the screen
    wall: (x, z, p) => walls.some((b) => inside(x, z, b)) || (inside(x, z, [X0, X0 + T, DZ - HALF, DZ + HALF]) && (open < 0.8 || !inside(p.x, p.z, [X0, X0 + T, DZ - HALF, DZ + HALF], 0.35))),
    blocks(x, z) { return walls.some((b) => inside(x, z, b, 0.28)) || (open < 0.8 && inside(x, z, [X0, X0 + T, DZ - HALF, DZ + HALF], 0.28)); },
    get open() { return open; },
    update(dt, t, me, { walking, carrying }) {
      const z = Math.abs(me.z - DZ), out = walking && me.x > X0 - 3.3 && me.x < X0 && z < 2.2, within = walking && me.x >= X0 && me.x < X0 + T + 2.5 && z < 2.4;
      if (within) { hold = 1.4; scan = 1; }
      else if (out && !carrying) { if (scan === 0) sfx.play('scan'); scan = Math.min(1, scan + dt / 1.3); if (scan >= 1) hold = 1.4; }
      else { hold -= dt; if (hold <= 0) scan = 0; }
      const up = hold > 0;
      if (up !== was) { was = up; sfx.play('door', up); if (up && out) sfx.play('beep'); }
      open = Math.max(0, Math.min(1, open + (up ? dt / 0.8 : -dt / 1.1)));
      const k = open * open * (3 - 2 * open);
      for (const l of leaves) l.g.position.z = DZ + l.s * (HALF / 2 + k * (HALF - 0.04));
      if (out && carrying) write('ACCESS DENIED', '#ff5a5a');
      else if (up) write('ACCESS GRANTED', '#45ff8a');
      else if (scan > 0) write('SCANNING…', '#ffc94a');
      else write('RESTRICTED', '#ff5a5a');
      lamp.color.setHex(up ? 0x45ff8a : scan > 0 ? 0xffc94a : 0xff4040);
      beam.visible = out && !up && !carrying; beam.position.y = 0.2 + 2.3 * (0.5 - 0.5 * Math.cos(scan * Math.PI * 3));
      dome.uniforms.uT.value = t;
      orbs.forEach((o, i) => o.scale.setScalar(1 + 0.12 * Math.sin(t * 2.6 + i * 1.6)));
      eyes.forEach((e, i) => { if (Math.hypot(me.x - e.position.x, me.z - e.position.z) < 16) e.lookAt(me.x, 1.4, me.z); else e.rotation.set(0.4, i * 1.57 + Math.sin(t * 0.5 + i) * 0.7, 0); });
    },
  };
}
