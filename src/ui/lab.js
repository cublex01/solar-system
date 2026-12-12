// The secret lab under the desert, as a busy futuristic workshop: a starship and a portal ring being built on gantries by robot arms,
// welding sparks, conveyor belts carrying parts, holographic blueprints, drones, an overhead crane, energy columns and wall screens.
// Everything is drawn from simple shapes and animated by update(dt, energy); it all sits behind and around the time machine.
import * as THREE from 'three';

export function createLab(parent, opts = {}) {   // opts.door: leave a doorway in the wall on the +z side so people can walk in
  const g = new THREE.Group(); parent.add(g);
  const steel = new THREE.MeshStandardMaterial({ color: 0x77869a, metalness: 0.9, roughness: 0.34 });
  const white = new THREE.MeshStandardMaterial({ color: 0xdde6ef, metalness: 0.45, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141b26, metalness: 0.75, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b04a, metalness: 1, roughness: 0.25, emissive: 0x3a2808, emissiveIntensity: 0.5 });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false }), orange = new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false });
  const holo = (c = 0x6ff2ff, o = 0.5, wire = true) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, wireframe: wire, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const add = (geo, mat, x, y, z, parent2 = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent2.add(m); return m; };
  const live = []; // things that move: each is a function (t, dt, energy)

  // ----- the hangar: a ring of panelled wall with light strips, and a floor with a grid
  const panel = document.createElement('canvas'); panel.width = 1024; panel.height = 256; {
    const c = panel.getContext('2d'); c.fillStyle = '#0d141d'; c.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#131c28' : '#101823'; c.fillRect(i * 64 + 2, 4, 60, 248); c.fillStyle = 'rgba(111,242,255,0.65)'; c.fillRect(i * 64 + 2, 120, 60, 3); c.fillStyle = 'rgba(255,160,64,0.8)'; c.fillRect(i * 64 + 8, 200, 12, 6); }
    c.fillStyle = 'rgba(111,242,255,0.35)'; c.fillRect(0, 20, 1024, 3); c.fillRect(0, 236, 1024, 3);
  }
  const panelTex = new THREE.CanvasTexture(panel); panelTex.wrapS = THREE.RepeatWrapping; panelTex.repeat.set(3, 1); panelTex.colorSpace = THREE.SRGBColorSpace;
  const gap = opts.door ? 0.2 : 0;
  add(new THREE.CylinderGeometry(13.6, 13.6, 9, 72, 1, true, gap, Math.PI * 2 - gap * 2), new THREE.MeshStandardMaterial({ map: panelTex, emissiveMap: panelTex, emissive: 0xffffff, emissiveIntensity: 0.55, metalness: 0.7, roughness: 0.5, side: THREE.BackSide }), 0, 4.5, 0);
  const grid = document.createElement('canvas'); grid.width = grid.height = 512; {
    const c = grid.getContext('2d'); c.fillStyle = '#0a1018'; c.fillRect(0, 0, 512, 512); c.strokeStyle = 'rgba(111,242,255,0.35)'; c.lineWidth = 2;
    for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 512); c.moveTo(0, i * 64); c.lineTo(512, i * 64); c.stroke(); }
  }
  const gridTex = new THREE.CanvasTexture(grid); gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping; gridTex.repeat.set(10, 10); gridTex.colorSpace = THREE.SRGBColorSpace; gridTex.anisotropy = 4;
  if (opts.floor !== false) { const floor = add(new THREE.CircleGeometry(13.5, 72), new THREE.MeshStandardMaterial({ map: gridTex, metalness: 0.6, roughness: 0.5 }), 0, -0.012, 0); floor.rotation.x = -Math.PI / 2; }
  add(new THREE.TorusGeometry(13.4, 0.12, 8, 96), cyan, 0, 0.1, 0).rotation.x = Math.PI / 2;
  for (const y of [8.6]) add(new THREE.TorusGeometry(13.3, 0.2, 8, 96), steel, 0, y, 0).rotation.x = Math.PI / 2;

  // ----- robot arms: base, shoulder, elbow and a glowing tool that welds; they feed the sparks
  const arms = [];
  function arm(x, z, ry, s = 1, ph = 0) {
    const root = new THREE.Group(); root.position.set(x, 0, z); root.rotation.y = ry; g.add(root);
    add(new THREE.CylinderGeometry(0.55 * s, 0.7 * s, 0.5 * s, 20), dark, 0, 0.25 * s, 0, root); add(new THREE.TorusGeometry(0.55 * s, 0.05 * s, 6, 24), cyan, 0, 0.52 * s, 0, root).rotation.x = Math.PI / 2;
    const sh = new THREE.Group(); sh.position.y = 0.55 * s; root.add(sh);
    add(new THREE.SphereGeometry(0.36 * s, 16, 12), white, 0, 0, 0, sh);
    add(new THREE.BoxGeometry(0.34 * s, 2.3 * s, 0.34 * s), white, 0, 1.15 * s, 0, sh);
    const el = new THREE.Group(); el.position.y = 2.3 * s; sh.add(el);
    add(new THREE.SphereGeometry(0.3 * s, 16, 12), steel, 0, 0, 0, el);
    add(new THREE.BoxGeometry(0.26 * s, 2.0 * s, 0.26 * s), white, 0, 1.0 * s, 0, el);
    add(new THREE.CylinderGeometry(0.06 * s, 0.1 * s, 0.5 * s, 10), steel, 0, 2.2 * s, 0, el);
    const tip = new THREE.Object3D(); tip.position.y = 2.5 * s; el.add(tip); add(new THREE.SphereGeometry(0.1 * s, 10, 8), orange, 0, 0, 0, tip);
    const a = { root, sh, el, tip, ph, s }; arms.push(a); return a;
  }
  live.push((t, dt, e) => arms.forEach((a) => { const k = 1 + e * 2.5; a.sh.rotation.z = (0.55 + 0.35 * Math.sin(t * 0.9 * k + a.ph)); a.sh.rotation.x = 0.25 * Math.sin(t * 0.6 * k + a.ph * 2); a.el.rotation.z = -1.1 + 0.55 * Math.sin(t * 1.5 * k + a.ph); a.root.rotation.y += Math.sin(t * 0.4 + a.ph) * dt * 0.25; }));

  // ----- the starship being built on a gantry: bare ribs at the back, plated hull at the front, a scanner ring sweeping along it
  const ship = new THREE.Group(); ship.position.set(-4.2, 3.2, -9.2); g.add(ship);
  const hull = add(new THREE.CapsuleGeometry(1.5, 4.6, 8, 28), white, 2.6, 0, 0, ship); hull.rotation.z = Math.PI / 2; hull.scale.set(1, 1, 1);
  add(new THREE.ConeGeometry(1.5, 2.2, 28), white, 6.4, 0, 0, ship).rotation.z = -Math.PI / 2;
  for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(1.48 - i * 0.03, 0.05, 6, 28), i % 2 ? steel : gold, -0.2 - i * 0.62, 0, 0, ship).rotation.y = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = add(new THREE.CylinderGeometry(0.035, 0.035, 5, 6), steel, -2.5, Math.cos(a) * 1.46, Math.sin(a) * 1.46, ship); r.rotation.z = Math.PI / 2; }
  add(new THREE.CylinderGeometry(1.1, 1.5, 0.9, 24, 1, true), holo(0x6ff2ff, 0.3), -5.5, 0, 0, ship).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { const w = add(new THREE.BoxGeometry(2.6, 0.12, 1.6), white, 1.4, -0.35, s * 2.1, ship); w.rotation.y = s * 0.35; }
  for (const s of [-1, 1]) {   // lit windows and light lines along the finished hull, and twin engines
    for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.26, 0.17, 0.05), cyan, 0.7 + i * 0.47, 0.42, s * 1.45, ship).rotation.x = -s * 0.29;
    add(new THREE.BoxGeometry(4.7, 0.05, 0.04), cyan, 2.6, -0.3, s * 1.475, ship); add(new THREE.BoxGeometry(4.7, 0.09, 0.04), orange, 2.6, -0.5, s * 1.42, ship);
    add(new THREE.CylinderGeometry(0.34, 0.5, 1.3, 20, 1, true), dark, -4.6, -0.6, s * 0.75, ship).rotation.z = Math.PI / 2;
    add(new THREE.TorusGeometry(0.47, 0.06, 8, 24), orange, -5.25, -0.6, s * 0.75, ship).rotation.y = Math.PI / 2;
    add(new THREE.BoxGeometry(2.7, 0.04, 0.06), cyan, 1.4, -0.28, s * 2.88, ship).rotation.y = s * 0.35;
  }
  const scan = add(new THREE.TorusGeometry(1.7, 0.04, 6, 40), cyan, 0, 0, 0, ship); scan.rotation.y = Math.PI / 2;
  live.push((t) => { scan.position.x = -5.4 + ((t * 1.1) % 1) * 11.8; });
  const flame = add(new THREE.ConeGeometry(0.9, 2.4, 20, 1, true), holo(0x6ad8ff, 0.5, false), 7.4, 0, 0, ship); flame.visible = false;
  for (const x of [-6.6, 2.0, 8.6]) { // the gantry: pillars and cross beams round the hull
    for (const z of [-3, 3]) add(new THREE.BoxGeometry(0.4, 7.4, 0.4), steel, x - 4.2 + 4.2, -0.1, z, ship).position.x = x - 1.4;
    add(new THREE.BoxGeometry(0.35, 0.35, 6.4), steel, x - 1.4, 3.5, 0, ship); add(new THREE.BoxGeometry(0.2, 0.2, 6.6), orange, x - 1.4, 3.62, 0, ship);
  }
  add(new THREE.BoxGeometry(16.5, 0.35, 0.35), steel, 1.0, 3.5, -3, ship); add(new THREE.BoxGeometry(16.5, 0.35, 0.35), steel, 1.0, 3.5, 3, ship);
  arm(-9.2, -6.6, 0.5, 1.15, 0); arm(-0.4, -6.4, -0.4, 1.15, 2); arm(-4.4, -12.4, 0.2, 1.3, 4);

  // ----- a portal ring being assembled: a gold arc, a ghost of the part still to come, and arms placing it
  const portal = new THREE.Group(); portal.position.set(7.6, 3.6, -8.6); portal.rotation.y = -0.5; g.add(portal);
  add(new THREE.TorusGeometry(2.7, 0.22, 14, 64, Math.PI * 1.55), gold, 0, 0, 0, portal);
  const ghost = add(new THREE.TorusGeometry(2.7, 0.22, 14, 40, Math.PI * 0.45), holo(0x6ff2ff, 0.55), 0, 0, 0, portal); ghost.rotation.z = Math.PI * 1.55;
  const vortex = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; varying vec2 vP;
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x);
        float arms = pow(0.5 + 0.5 * sin(a * 3.0 + r * 13.0 - uT * 3.2), 3.0), fine = pow(0.5 + 0.5 * sin(a * 7.0 - r * 21.0 + uT * 5.0), 5.0);
        float fade = smoothstep(1.0, 0.72, r);
        vec3 col = mix(vec3(0.1, 0.35, 0.9), vec3(0.45, 0.95, 1.0), arms) * (0.2 + 0.8 * arms + 0.5 * fine) + vec3(1.0, 0.95, 0.85) * smoothstep(0.34, 0.0, r);
        gl_FragColor = vec4(col, fade * 0.85);
      }` });
  add(new THREE.CircleGeometry(2.1, 64), vortex, 0, 0, 0, portal);
  add(new THREE.TorusGeometry(2.1, 0.05, 6, 64), cyan, 0, 0, 0, portal);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.3, 4.3 + i * 0.3, 0.3), steel, 0, -2.4 - i * 0.2, -0.9 + i * 0.9, portal);
  live.push((t) => { ghost.material.opacity = 0.25 + 0.3 * Math.abs(Math.sin(t * 1.4)); vortex.uniforms.uT.value = t; portal.rotation.z = 0.04 * Math.sin(t * 0.5); });
  arm(10.8, -5.0, -0.9, 1.1, 1); arm(4.4, -6.2, 0.7, 1.0, 3);

  // ----- conveyor belts with parts riding along them
  const cargo = [];
  for (const [z, dirn] of [[-4.6, 1], [-11.2, -1]]) {
    add(new THREE.BoxGeometry(17, 0.35, 1.3), dark, 0, 0.55, z); add(new THREE.BoxGeometry(17, 0.06, 0.1), cyan, 0, 0.74, z + 0.62); add(new THREE.BoxGeometry(17, 0.06, 0.1), cyan, 0, 0.74, z - 0.62);
    for (const x of [-8, 0, 8]) add(new THREE.BoxGeometry(0.3, 0.5, 1.1), steel, x, 0.25, z);
    for (let i = 0; i < 7; i++) { const part = add(i % 3 === 0 ? new THREE.CylinderGeometry(0.32, 0.32, 0.5, 14) : i % 3 === 1 ? new THREE.BoxGeometry(0.6, 0.45, 0.6) : new THREE.SphereGeometry(0.33, 14, 10), i % 2 ? gold : white, 0, 1.0, z); cargo.push({ m: part, x0: i * 2.4 - 8.4, dir: dirn }); }
  }
  live.push((t, dt, e) => cargo.forEach((c) => { c.x0 += c.dir * dt * (0.8 + e * 2.5); if (c.x0 > 8.5) c.x0 = -8.5; if (c.x0 < -8.5) c.x0 = 8.5; c.m.position.x = c.x0; c.m.rotation.y += dt * 0.5; }));

  // ----- holographic blueprint tables, with a model turning above each
  const tables = [];
  for (const [x, z, kind] of [[-9.4, -2.6, 0], [9.6, -3.0, 1], [-6.5, 7.8, 2]]) {
    add(new THREE.CylinderGeometry(1.1, 1.3, 1.0, 28), dark, x, 0.5, z); add(new THREE.TorusGeometry(1.1, 0.05, 6, 40), cyan, x, 1.02, z).rotation.x = Math.PI / 2;
    const beam = add(new THREE.CylinderGeometry(1.0, 1.1, 2.4, 28, 1, true), holo(0x6ff2ff, 0.12, false), x, 2.25, z);
    const geo = kind === 0 ? new THREE.IcosahedronGeometry(0.85, 1) : kind === 1 ? new THREE.TorusKnotGeometry(0.55, 0.18, 80, 10) : new THREE.OctahedronGeometry(0.9, 1);
    const model = add(geo, holo(0x9ff4ff, 0.7), x, 2.25, z); tables.push({ model, beam });
  }
  live.push((t, dt) => tables.forEach((b, i) => { b.model.rotation.y += dt * (0.7 + i * 0.2); b.model.rotation.x += dt * 0.3; b.beam.material.opacity = 0.1 + 0.05 * Math.sin(t * 3 + i); }));

  // ----- drones flying round the hangar
  const drones = [];
  for (let i = 0; i < 7; i++) {
    const d = new THREE.Group(); g.add(d); add(new THREE.SphereGeometry(0.18, 12, 8), white, 0, 0, 0, d); add(new THREE.TorusGeometry(0.3, 0.025, 6, 20), cyan, 0, 0, 0, d).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.06, 8, 6), i % 2 ? orange : cyan, 0, -0.14, 0.12, d);
    drones.push({ d, r: 5.5 + (i % 4) * 1.6, h: 3.2 + (i % 3) * 1.8, sp: 0.18 + i * 0.03, ph: i * 1.1 });
  }
  live.push((t, dt, e) => drones.forEach((o) => { const a = t * o.sp * (1 + e) + o.ph; o.d.position.set(Math.cos(a) * o.r, o.h + Math.sin(t * 1.3 + o.ph) * 0.35, Math.sin(a * 1.3) * o.r * 0.9 - 2); o.d.rotation.y = -a; o.d.rotation.z = Math.sin(t * 2 + o.ph) * 0.15; }));

  // ----- an overhead crane: rail, trolley, cable, hook and a crate
  add(new THREE.BoxGeometry(0.4, 0.4, 24), steel, -10, 8.0, 0); add(new THREE.BoxGeometry(0.4, 0.4, 24), steel, 10, 8.0, 0);
  const bridge = new THREE.Group(); bridge.position.set(0, 8.0, -6); g.add(bridge);
  add(new THREE.BoxGeometry(20.6, 0.5, 0.6), steel, 0, 0, 0, bridge); add(new THREE.BoxGeometry(20.6, 0.08, 0.1), orange, 0, -0.3, 0.32, bridge);
  const trolley = new THREE.Group(); bridge.add(trolley); add(new THREE.BoxGeometry(1.2, 0.6, 1.0), dark, 0, -0.5, 0, trolley);
  const rope = add(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), steel, 0, 0, 0, trolley), crate = new THREE.Group(); trolley.add(crate);
  add(new THREE.BoxGeometry(1.1, 0.8, 1.1), gold, 0, -0.4, 0, crate); add(new THREE.BoxGeometry(1.14, 0.1, 1.14), cyan, 0, -0.4, 0, crate); add(new THREE.TorusGeometry(0.2, 0.04, 6, 14), steel, 0, 0.1, 0, crate);
  if (opts.crate === false) { crate.visible = false; rope.visible = false; }   // where it would swing in front of a screen
  live.push((t, dt, e) => { bridge.position.z = -6 + Math.sin(t * 0.22 * (1 + e)) * 5; trolley.position.x = Math.sin(t * 0.31 * (1 + e) + 1) * 8; const drop = 2.4 + 1.6 * Math.sin(t * 0.5); crate.position.y = -1.3 - drop; rope.scale.y = drop + 1.0; rope.position.y = -1.0 - drop / 2 + 0.2; });

  // ----- energy columns round the wall, with light rings rising up them
  const rings = [];
  for (let i = 0; i < 6; i++) {
    if (opts.door && i === 1) continue;   // that one would stand in the doorway
    const a = i / 6 * Math.PI * 2 + 0.5, x = Math.cos(a) * 12.4, z = Math.sin(a) * 12.4;
    add(new THREE.CylinderGeometry(0.55, 0.55, 8.4, 20, 1, true), holo(0x6ff2ff, 0.18, false), x, 4.2, z); add(new THREE.CylinderGeometry(0.2, 0.2, 8.4, 10), steel, x, 4.2, z);
    add(new THREE.CylinderGeometry(0.8, 0.9, 0.4, 20), dark, x, 0.2, z);
    for (let k = 0; k < 4; k++) { const r = add(new THREE.TorusGeometry(0.58, 0.03, 6, 24), cyan, x, 0, z); r.rotation.x = Math.PI / 2; rings.push({ r, ph: k / 4 + i * 0.13 }); }
  }
  live.push((t, dt, e) => rings.forEach((o) => { o.r.position.y = 0.6 + (((t * 0.22 * (1 + e) + o.ph) % 1) * 7.4); }));

  // ----- wall screens that keep redrawing their plans and numbers
  const screens = [];
  for (let i = 0; i < 6; i++) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 144; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const a = Math.PI + 0.45 + i * 0.42, m = add(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), Math.cos(a) * 13.35, 5.6, Math.sin(a) * 13.35); m.lookAt(0, 5.6, 0);
    add(new THREE.BoxGeometry(3.4, 2.0, 0.08), steel, Math.cos(a) * 13.4, 5.6, Math.sin(a) * 13.4).lookAt(0, 5.6, 0);
    screens.push({ cv, c: cv.getContext('2d'), tex, i, next: 0 });
  }
  function drawScreen(s, t) {
    const c = s.c, W = 256, H = 144; c.fillStyle = '#04101a'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(111,242,255,0.8)'; c.fillStyle = 'rgba(111,242,255,0.8)'; c.lineWidth = 1.5;
    if (s.i % 3 === 0) { c.beginPath(); c.ellipse(70, 72, 52, 24, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(18, 72); c.lineTo(122, 72); c.moveTo(70, 40); c.lineTo(70, 104); c.stroke(); for (let k = 0; k < 6; k++) c.fillRect(150, 22 + k * 18, 20 + Math.random() * 80, 8); }
    else if (s.i % 3 === 1) { for (let k = 0; k < 24; k++) { const h = 10 + Math.random() * 90; c.fillRect(14 + k * 10, H - 14 - h, 6, h); } }
    else { c.beginPath(); for (let k = 0; k < 40; k++) { const x = 8 + k * 6, y = 72 + Math.sin(k * 0.4 + t * 2) * 36 * Math.sin(k * 0.13 + 1); k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.fillText('TIME FLUX ' + (Math.random() * 99).toFixed(2), 10, 14); }
    c.fillStyle = '#ffa040'; c.fillRect(0, 0, W, 3); s.tex.needsUpdate = true;
  }
  live.push((t) => screens.forEach((s) => { if (t > s.next) { s.next = t + 0.35 + s.i * 0.05; drawScreen(s, t); } }));

  // ----- welding sparks from the tips of the arms
  const N = 160, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N); let cursor = 0;
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffc070, size: 0.13, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sparks.frustumCulled = false; g.add(sparks);
  const wp = new THREE.Vector3();
  live.push((t, dt, e) => {
    arms.forEach((a) => { if (Math.random() < dt * (14 + e * 40)) { a.tip.getWorldPosition(wp); g.worldToLocal(wp); const i = cursor++ % N; pos.set([wp.x, wp.y, wp.z], i * 3); vel.set([(Math.random() - 0.5) * 3.2, 1 + Math.random() * 2.4, (Math.random() - 0.5) * 3.2], i * 3); life[i] = 0.5 + Math.random() * 0.5; } });
    for (let i = 0; i < N; i++) { if (life[i] <= 0) { pos[i * 3 + 1] = -50; continue; } life[i] -= dt; vel[i * 3 + 1] -= 7 * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; if (pos[i * 3 + 1] < 0.05) { pos[i * 3 + 1] = 0.05; vel[i * 3 + 1] *= -0.3; } }
    sparkGeo.attributes.position.needsUpdate = true;
  });

  // ----- lights that move with the work
  const weld = new THREE.PointLight(0xffa860, 6, 14, 1.8); weld.position.set(-4, 4, -8); g.add(weld);
  const blue = new THREE.PointLight(0x6ad8ff, 5, 16, 1.6); blue.position.set(7, 4, -8); g.add(blue);
  live.push((t) => { weld.intensity = 4 + 3 * Math.abs(Math.sin(t * 9)) * Math.random(); blue.intensity = 4 + Math.sin(t * 1.6); });

  let clock = 0;
  return { group: g, update(dt, energy) { clock += dt; live.forEach((f) => f(clock, dt, energy || 0)); } };
}
