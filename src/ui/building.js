// The secret lab as a real building you can walk into (imaginary): out on the desert at night, a lit road leads to a glass-fronted entrance,
// through sliding doors into a lobby, down a corridor and into the round futuristic lab hall where the time machine stands.
// First person: WASD / arrows to walk, Shift to run, drag or mouse to look, E (or tap the prompt) to use the time machine. Phones: left side walks, the rest looks.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createLab } from './lab.js';

const HALL = { x: 0, z: -36 };
const EYE = 1.7;

export function createBuilding(onMachine) {
  const root = document.createElement('div');
  root.className = 'walk hidden';
  root.innerHTML = '<canvas></canvas><div class="walk-top"><div class="walk-hint">Click to look around · W A S D walk · Shift run · E use</div><button class="walk-exit" type="button">✕ Leave</button></div><div class="walk-place"></div><button class="walk-use hidden" type="button">Use the time machine (E)</button><div class="walk-stick hidden"></div>';
  document.body.appendChild(root);
  const canvas = root.querySelector('canvas'), placeEl = root.querySelector('.walk-place'), useBtn = root.querySelector('.walk-use'), stickEl = root.querySelector('.walk-stick');

  let renderer, scene, camera, built = false, running = false, last = 0, clock = 0;
  const me = { x: 0, z: 48, yaw: 0, pitch: 0, bob: 0 };
  const keys = {}; let stick = null, look = null, sprint = false;
  const tick = [];     // things that animate: (t, dt) => void
  let lab = null, machine = null, doorL, doorR, doorK = 0, placeName = '';
  const machineParts = { spinX: [], spinZ: [] };

  // ---------------------------------------------------------------- where you may stand
  const R = (x, z, x0, x1, z0, z1, m) => x > x0 + m && x < x1 - m && z > z0 + m && z < z1 - m;   // inside a rectangle, kept m away from its edges
  const rel = (x, z) => [x - HALL.x, z - HALL.z];
  function blocked(x, z) {   // lab furniture, in the hall's own coordinates
    const [a, b] = rel(x, z);
    if (R(a, b, -7.8, 7.8, -2.7, 2.7, -0.35)) return true;                            // the time machine
    if (R(a, b, -11, 6, -13, -2.6, -0.3)) return true;                                  // the starship gantry
    if (Math.hypot(a - 7.6, b + 8.6) < 3.4) return true;                                // the portal ring
    if (Math.hypot(a - 10.8, b + 5) < 1.4) return true;
    for (const [tx, tz] of [[-9.4, -2.6], [9.6, -3.0], [-6.5, 7.8]]) if (Math.hypot(a - tx, b - tz) < 1.9) return true;   // blueprint tables
    return false;
  }
  function ok(x, z) {
    if (R(x, z, -12.3, 12.3, -8, 10, 0.4)) return !(Math.abs(x - 5) < 1.1 && Math.abs(z) < 1.1) && !R(x, z, -9.5, -3.5, -5.6, -3.4, -0.2);   // the lobby (minus the globe and the desk)
    if (R(x, z, -1.8, 1.8, 9, 11.6, 0.4)) return true;                                  // the doorway
    if (R(x, z, -2.6, 2.6, -25, -7.5, 0.4)) return true;                                // the corridor
    const [a, b] = rel(x, z); if (Math.hypot(a, b) < 13.1) return !blocked(x, z);       // the lab hall
    if (R(x, z, -12.6, 12.6, -23, 10.6, -0.4) || Math.hypot(a, b) < 14.5) return false;   // the building from the outside
    if (R(x, z, -4.5, 4.5, 11, 15, -0.2)) return !(Math.abs(x) > 2.4 && Math.abs(x) < 3.6 && z > 13);   // under the canopy
    return Math.abs(x) < 170 && z < 170 && z > -170;
  }
  function where() {
    const { x, z } = me;
    if (z > 10.6 || Math.abs(x) > 12.6 || z < -23) { const [a, b] = rel(x, z); return Math.hypot(a, b) < 14.5 ? 'The lab hall' : 'Outside, in the desert'; }
    if (z > 9) return 'The entrance';
    if (z > -8) return 'The lobby';
    return z > -23 ? 'The corridor' : 'The lab hall';
  }

  // ---------------------------------------------------------------- little canvas helpers
  const tex = (w, h, draw, rep, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const sign = (title, sub, w, h, color = '#6ff2ff') => {
    const t = tex(1024, Math.round(1024 * h / w), (c, W, H) => {
      c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H); c.strokeStyle = color; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20);
      c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${Math.round(H * (sub ? 0.34 : 0.42))}px 'Space Grotesk', Arial, sans-serif`; c.fillText(title, W / 2, sub ? H * 0.38 : H / 2);
      if (sub) { c.font = `500 ${Math.round(H * 0.17)}px 'Space Grotesk', Arial, sans-serif`; c.fillStyle = 'rgba(223,249,255,0.8)'; c.fillText(sub, W / 2, H * 0.74); }
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  };

  function build() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1226); scene.fog = new THREE.FogExp2(0x0e1730, 0.0105);
    camera = new THREE.PerspectiveCamera(72, 1, 0.1, 900); camera.rotation.order = 'YXZ';

    // ----- night sky, stars and moon
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.MeshBasicMaterial({ fog: false, side: THREE.BackSide, map: tex(4, 256, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02040c'); g.addColorStop(0.5, '#0a1430'); g.addColorStop(0.78, '#25365e'); g.addColorStop(0.92, '#6a5a6a'); g.addColorStop(1, '#8a6a58'); c.fillStyle = g; c.fillRect(0, 0, W, H); }) }));
    scene.add(sky);
    const sp = new Float32Array(2400 * 3); for (let i = 0; i < 2400; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), y = Math.abs(u) * 0.95 + 0.05; sp[i * 3] = Math.cos(a) * r * 480; sp[i * 3 + 1] = y * 480; sp[i * 3 + 2] = Math.sin(a) * r * 480; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));
    const moon = new THREE.Mesh(new THREE.CircleGeometry(16, 40), new THREE.MeshBasicMaterial({ color: 0xf4f0e0, fog: false })); moon.position.set(-190, 230, -260); moon.lookAt(0, 0, 0); scene.add(moon);
    const sun = new THREE.DirectionalLight(0x9fb6ff, 0.95); sun.position.set(-60, 90, 40); scene.add(sun);
    scene.add(new THREE.HemisphereLight(0x7f96d8, 0x3a2c20, 0.85));

    // ----- ground: sand, dunes, rocks, the lit road
    const sand = tex(256, 256, (c, W, H) => { c.fillStyle = '#9a8060'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5000; i++) { const v = 100 + Math.random() * 70; c.fillStyle = `rgba(${v + 30},${v + 8},${v - 30},0.25)`; c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 1 + Math.random() * 2); } }, [90, 90]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: sand, roughness: 1 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
    const duneMat = new THREE.MeshStandardMaterial({ color: 0x8a7050, roughness: 1 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.random() * 0.3, r = 120 + Math.random() * 90; const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), duneMat); d.scale.set(40 + Math.random() * 40, 7 + Math.random() * 9, 28 + Math.random() * 25); d.position.set(Math.cos(a) * r, -2, Math.sin(a) * r - 20); scene.add(d); }
    const rockGeo = new THREE.DodecahedronGeometry(1, 0), rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 1, flatShading: true }), 90), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 90; i++) {
      let x, z; do { x = (Math.random() - 0.5) * 260; z = (Math.random() - 0.5) * 260 - 20; } while (Math.abs(x) < 22 && z > -58 && z < 70);   // keep the building, the hall and the road clear
      const s = 0.4 + Math.random() * Math.random() * 3.2; e.set(Math.random() * 3, Math.random() * 6, Math.random() * 3); q.setFromEuler(e);
      mx.compose(new THREE.Vector3(x, s * 0.3, z), q, new THREE.Vector3(s * 1.3, s, s * 1.1)); rocks.setMatrixAt(i, mx);
    } scene.add(rocks);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 150), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1, map: tex(64, 256, (c, W, H) => { c.fillStyle = '#4a5260'; c.fillRect(0, 0, W, H); c.fillStyle = '#6ff2ff'; for (let y = 0; y < H; y += 64) c.fillRect(W / 2 - 2, y + 8, 4, 30); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(2, 0, 2, H); c.fillRect(W - 4, 0, 2, H); }, [1, 30]) }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 89); scene.add(road);
    const lampPost = new THREE.MeshStandardMaterial({ color: 0x59626f, metalness: 0.8, roughness: 0.4 }), lampHead = new THREE.MeshBasicMaterial({ color: 0xbff6ff, toneMapped: false });
    for (let z = 16; z < 100; z += 9) for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 8), lampPost); p.position.set(sx * 3.9, 2.1, z); scene.add(p); const h = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), lampHead); h.position.set(sx * 3.9, 4.3, z); scene.add(h); }

    // ----- the building
    const wallTex = tex(256, 256, (c, W, H) => { c.fillStyle = '#d7dde3'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(80,95,110,0.55)'; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2); c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(90,100,110,${Math.random() * 0.06})`; c.fillRect(Math.random() * W, Math.random() * H, 8, 8); } }, [1, 1]);
    const wallM = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.55, metalness: 0.25 });
    const inner = new THREE.MeshStandardMaterial({ color: 0xcfd8e2, roughness: 0.5, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a222e, metalness: 0.8, roughness: 0.4 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a97a8, metalness: 0.9, roughness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.26, metalness: 0.9, roughness: 0.08, depthWrite: false });
    const cyanM = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false }), orangeM = new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }), lightM = new THREE.MeshBasicMaterial({ color: 0xf2fbff, toneMapped: false });
    const box = (w, h, d, x, y, z, m = wallM, par = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); par.add(o); return o; };
    const tile = tex(256, 256, (c, W, H) => { c.fillStyle = '#e4eaf0'; c.fillRect(0, 0, W, H); c.fillStyle = '#c9d2dc'; c.fillRect(0, 0, W / 2, H / 2); c.fillRect(W / 2, H / 2, W / 2, H / 2); }, [11, 9]);
    const floorM = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.18, metalness: 0.35 });
    const f1 = box(24, 0.1, 18.6, 0, 0.0, 1, floorM); f1.position.y = -0.03;
    // lobby shell: front wall with a glass front and a doorway, side walls, a back wall with the corridor opening, roof
    box(10.8, 1.2, 0.6, -7.2, 0.6, 10.3); box(10.8, 1.2, 0.6, 7.2, 0.6, 10.3);
    box(10.8, 4.0, 0.2, -7.2, 3.2, 10.3, glass); box(10.8, 4.0, 0.2, 7.2, 3.2, 10.3, glass);
    box(10.8, 1.8, 0.6, -7.2, 6.1, 10.3); box(10.8, 1.8, 0.6, 7.2, 6.1, 10.3); box(3.6, 3.2, 0.6, 0, 5.4, 10.3);
    for (const x of [-12.5, -1.9, 1.9, 12.5]) box(0.5, 7, 0.7, x, 3.5, 10.35, steel);
    box(0.6, 7, 18.6, -12.3, 3.5, 1, wallM); box(0.6, 7, 18.6, 12.3, 3.5, 1, wallM);
    box(10.2, 7, 0.6, -7.5, 3.5, -8, wallM); box(10.2, 7, 0.6, 7.5, 3.5, -8, wallM); box(5.2, 3, 0.6, 0, 5.5, -8, wallM);
    box(25.2, 0.5, 19.4, 0, 7.25, 1, dark);
    const ceil = box(24, 0.1, 18.6, 0, 6.97, 1, inner);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) box(3.2, 0.06, 1.2, -7.5 + i * 7.5, 6.9, 6 - j * 4.2, lightM);
    // doors: two panels that slide apart when somebody comes close
    doorL = box(1.8, 3.8, 0.12, -0.9, 1.9, 10.3, glass); doorR = box(1.8, 3.8, 0.12, 0.9, 1.9, 10.3, glass);
    for (const d of [doorL, doorR]) { box(1.8, 0.1, 0.16, 0, 1.85, 0, cyanM, d); box(1.8, 0.1, 0.16, 0, -1.85, 0, steel, d); }
    // canopy over the entrance and the sign
    box(10, 0.4, 4.2, 0, 4.6, 12.6, dark); box(10, 0.07, 4, 0, 4.38, 12.6, lightM);
    for (const x of [-3, 3]) box(0.4, 4.4, 0.4, x, 2.2, 14.4, steel);
    const sg1 = sign('SECRET LAB', 'time machine workshop · imaginary', 7.6, 1.5); sg1.position.set(0, 5.95, 10.64); scene.add(sg1);
    const gl = new THREE.PointLight(0x9fe8ff, 6, 16, 1.6); gl.position.set(0, 3.8, 13); scene.add(gl);
    // an antenna tower on the roof with a blinking beacon, and a few roof units
    box(1.2, 9, 1.2, 9.5, 11.5, -3, steel); const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false })); beacon.position.set(9.5, 16.4, -3); scene.add(beacon);
    tick.push((t) => { beacon.visible = (t % 1.4) < 0.7; });
    for (const [x, z] of [[-6, 2], [-6, -4], [3, -5]]) { box(3.2, 1.2, 2.4, x, 7.9, z, dark); box(3.2, 0.08, 2.4, x, 8.54, z, cyanM); }
    // corridor
    box(5.2, 0.1, 17, 0, -0.03, -15.6, floorM); box(0.6, 4, 17, -2.9, 2, -15.6, wallM); box(0.6, 4, 17, 2.9, 2, -15.6, wallM); box(6.4, 0.5, 17, 0, 4.25, -15.6, dark); box(5.2, 0.1, 17, 0, 3.95, -15.6, inner);
    for (let z = -9; z > -24; z -= 3) { box(3.6, 0.05, 0.5, 0, 3.9, z, lightM); for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.7), new THREE.MeshBasicMaterial({ color: (z / 3) % 2 ? 0xffa040 : 0x6ff2ff, transparent: true, opacity: 0.55, toneMapped: false })); w.position.set(sx * 2.57, 2, z - 1.5); w.rotation.y = -sx * Math.PI / 2; scene.add(w); } }
    const sg2 = sign('LAB HALL  ▸', 'starships · portals · the time machine', 4.6, 0.9); sg2.position.set(0, 3.2, -7.66); sg2.rotation.y = 0; scene.add(sg2);
    // floor arrows leading the way
    for (let z = 8; z > -22; z -= 3) { const a = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.7), new THREE.Vector2(0.55, 0), new THREE.Vector2(0.28, 0), new THREE.Vector2(0, 0.32), new THREE.Vector2(-0.28, 0), new THREE.Vector2(-0.55, 0)])), new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false, transparent: true, opacity: 0.8 })); a.rotation.x = -Math.PI / 2; a.position.set(0, 0.03, z); scene.add(a); tick.push((t) => { a.material.opacity = 0.35 + 0.55 * Math.max(0, Math.sin(t * 4 - z * 0.5)); }); }
    // lobby furniture: reception desk, a hologram globe, pillars, screens, benches
    box(6, 1.1, 1.4, -6.5, 0.55, -4.5, dark); box(6.1, 0.08, 1.5, -6.5, 1.12, -4.5, cyanM); box(2.2, 0.9, 0.08, -6.5, 1.9, -4.9, new THREE.MeshBasicMaterial({ map: tex(512, 200, (c, W, H) => { c.fillStyle = '#05202c'; c.fillRect(0, 0, W, H); c.fillStyle = '#6ff2ff'; c.font = '700 54px Arial'; c.textAlign = 'center'; c.fillText('RECEPTION', W / 2, 90); c.font = '28px Arial'; c.fillStyle = '#dff9ff'; c.fillText('Welcome · visitors this way', W / 2, 150); }), toneMapped: false }));
    const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.9, 28), dark); gp.position.set(5, 0.45, 0); scene.add(gp); const gr = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 6, 40), cyanM); gr.rotation.x = Math.PI / 2; gr.position.set(5, 0.92, 0); scene.add(gr);
    const globe = new THREE.Group(); globe.position.set(5, 2.2, 0); scene.add(globe);
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x4fd8ff, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false })));
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshBasicMaterial({ color: 0x1b6fd8, transparent: true, opacity: 0.55, toneMapped: false })));
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.025, 6, 64), orangeM); globe.add(ring2);
    tick.push((t, dt) => { globe.rotation.y += dt * 0.5; ring2.rotation.x = 1.2 + Math.sin(t * 0.7) * 0.3; ring2.rotation.y += dt * 0.6; });
    const gLight = new THREE.PointLight(0x6ad8ff, 5, 12, 1.6); gLight.position.set(5, 2.4, 0); scene.add(gLight);
    for (const [x, z] of [[-9, 6], [9, 6], [-9, -6], [9, -6]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 7, 20), new THREE.MeshStandardMaterial({ color: 0xb8e6ff, transparent: true, opacity: 0.28, metalness: 0.8, roughness: 0.1, depthWrite: false })); p.position.set(x, 3.5, z); scene.add(p); const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.6, 8), cyanM); core.position.set(x, 3.5, z); scene.add(core); }
    for (const [x, z, ry] of [[-8, 1.5, 0], [8, 6.5, Math.PI]]) { const b = box(3, 0.45, 0.8, x, 0.25, z, dark); b.rotation.y = ry; box(3, 0.1, 0.9, 0, 0.28, 0, cyanM, b); }
    const screenArt = (lines, color) => new THREE.MeshBasicMaterial({ toneMapped: false, map: tex(1024, 512, (c, W, H) => { c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H); c.strokeStyle = color; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20); c.fillStyle = color; c.font = '700 64px Arial'; c.textAlign = 'left'; c.fillText(lines[0], 50, 110); c.fillStyle = '#dff9ff'; c.font = '38px Arial'; lines.slice(1).forEach((l, i) => c.fillText(l, 50, 190 + i * 62)); }) });
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), screenArt(['NOW BUILDING', '▸ Starship  ·  Dock 1', '▸ Portal ring  ·  Bay 2', '▸ Time machine  ·  Hall centre', '(an imaginary lab)'], '#6ff2ff')); s1.position.set(-11.95, 3.6, 2); s1.rotation.y = Math.PI / 2; scene.add(s1);
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), screenArt(['LAB MAP', '▸ Lobby  ·  here', '▸ Corridor  ·  workshop windows', '▸ Hall  ·  walk straight ahead', 'Press E at the machine'], '#ffa040')); s2.position.set(11.95, 3.6, 2); s2.rotation.y = -Math.PI / 2; scene.add(s2);
    for (const [x, z] of [[-4, 3], [4, -5], [0, 1]]) { const pl = new THREE.PointLight(0xe8f6ff, 9, 22, 1.4); pl.position.set(x, 6.2, z); scene.add(pl); }
    for (const z of [-12, -19]) { const pl = new THREE.PointLight(0xcfeeff, 5, 11, 1.5); pl.position.set(0, 3.5, z); scene.add(pl); }

    // ----- the lab hall: a round shell with a doorway, a dome, the whole workshop and the time machine
    const hallMat = new THREE.MeshStandardMaterial({ color: 0x8a97a8, metalness: 0.85, roughness: 0.35, side: THREE.FrontSide });
    const hall = new THREE.Group(); hall.position.set(HALL.x, 0.06, HALL.z); scene.add(hall);   // a hair above the sand so the hall floor shows
    const hg = 0.2;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 14.2, 9, 72, 1, true, hg, Math.PI * 2 - hg * 2), hallMat); shell.position.y = 4.5; hall.add(shell);
    const domeTex = tex(512, 256, (c, W, H) => { c.fillStyle = '#0c141e'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(111,242,255,0.55)'; c.lineWidth = 3; for (let i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i * W / 16, 0); c.lineTo(i * W / 16, H); c.stroke(); } for (let j = 1; j < 6; j++) { c.beginPath(); c.moveTo(0, j * H / 6); c.lineTo(W, j * H / 6); c.stroke(); } });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(14.2, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: domeTex, emissiveMap: domeTex, emissive: 0xffffff, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide })); dome.scale.y = 0.5; dome.position.y = 9; hall.add(dome);
    const hallFloor = new THREE.Mesh(new THREE.RingGeometry(0, 14.2, 72), new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.6, metalness: 0.5 })); hallFloor.rotation.x = -Math.PI / 2; hallFloor.position.y = -0.04; hall.add(hallFloor);
    const hl = new THREE.PointLight(0xbfe8ff, 9, 44, 1.2); hl.position.set(0, 8.4, 0); hall.add(hl);
    const hl2 = new THREE.PointLight(0xffd8a0, 5, 30, 1.4); hl2.position.set(0, 4, 9); hall.add(hl2);
    lab = createLab(hall, { door: true });
    const sg3 = sign('TIME MACHINE', 'press E near it', 3.6, 0.8); sg3.position.set(0, 7.8, 13.4); sg3.rotation.y = Math.PI; hall.add(sg3);

    new GLTFLoader().load('models/time-machine.glb', (gltf) => {
      try {
        machine = gltf.scene; machine.position.set(1, 0, 0);
        machine.traverse((o) => { if (/^SpinX/.test(o.name)) machineParts.spinX.push(o); if (/^SpinZ/.test(o.name)) machineParts.spinZ.push(o); if (o.isMesh && o.material && o.material.name === 'Plasma') o.material.toneMapped = false; });
        hall.add(machine);
        const pad = new THREE.Mesh(new THREE.RingGeometry(9.2, 9.6, 64), cyanM); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.02; hall.add(pad);
      } catch (err) { console.warn('The time machine could not be placed in the hall.', err); }
    }, undefined, () => {});
    built = true;
    resize();
  }

  // ---------------------------------------------------------------- input
  function resize() { if (!renderer) return; const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 84 : 72; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);
  const chamberOpen = () => !!document.querySelector('#chamber:not(.hidden)');
  addEventListener('keydown', (e) => {
    if (!running || chamberOpen()) return;
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    keys[e.code] = true;
    if (e.code === 'KeyE') useMachine();
    if (e.code === 'Escape') close();
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  canvas.addEventListener('click', () => { if (running && canvas.requestPointerLock && !('ontouchstart' in window)) try { canvas.requestPointerLock(); } catch (err) { /* dragging still works */ } });
  document.addEventListener('mousemove', (e) => { if (!running || document.pointerLockElement !== canvas) return; me.yaw -= e.movementX * 0.0022; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - e.movementY * 0.0022)); });
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.4) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; stickEl.classList.remove('hidden'); stickEl.style.left = e.clientX - 45 + 'px'; stickEl.style.top = e.clientY - 45 + 'px'; stickEl.firstElementChild && (stickEl.firstElementChild.style.transform = ''); }
    else look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (stick && e.pointerId === stick.id) { stick.dx = Math.max(-1, Math.min(1, (e.clientX - stick.x) / 45)); stick.dy = Math.max(-1, Math.min(1, (e.clientY - stick.y) / 45)); }
    else if (look && e.pointerId === look.id && document.pointerLockElement !== canvas) { me.yaw -= (e.clientX - look.x) * 0.005; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - (e.clientY - look.y) * 0.005)); look.x = e.clientX; look.y = e.clientY; }
  });
  const up = (e) => { if (stick && e.pointerId === stick.id) { stick = null; stickEl.classList.add('hidden'); } if (look && e.pointerId === look.id) look = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  root.querySelector('.walk-exit').onclick = () => close();
  useBtn.onclick = () => useMachine();

  function nearMachine() { const [a, b] = rel(me.x, me.z); return machine && Math.hypot(a, b) < 10.5; }
  function useMachine() { if (!running || !nearMachine() || chamberOpen()) return; if (document.exitPointerLock) document.exitPointerLock(); onMachine && onMachine(); }

  // ---------------------------------------------------------------- the loop
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (chamberOpen()) return;          // the time machine room is open on top: wait
    clock += dt;
    let fx = 0, fz = 0;
    if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1; if (keys.KeyA) fx -= 1; if (keys.KeyD) fx += 1;
    if (keys.ArrowLeft) me.yaw += dt * 1.9; if (keys.ArrowRight) me.yaw -= dt * 1.9;
    if (stick) { fx += stick.dx; fz += stick.dy; }
    const m = Math.hypot(fx, fz); if (m > 1) { fx /= m; fz /= m; }
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 8.5 : 4.4) * dt, c = Math.cos(me.yaw), s = Math.sin(me.yaw);
    const nx = me.x + (fx * c + fz * s) * sp, nz = me.z + (-fx * s + fz * c) * sp;
    if (ok(nx, nz)) { me.x = nx; me.z = nz; } else if (ok(nx, me.z)) me.x = nx; else if (ok(me.x, nz)) me.z = nz;
    if (m > 0.05) me.bob += dt * 9;
    camera.position.set(me.x, EYE + Math.sin(me.bob) * 0.035 * Math.min(1, m), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    // doors slide open for people
    const dd = Math.hypot(me.x, me.z - 10.3); doorK += ((dd < 6 ? 1 : 0) - doorK) * Math.min(1, dt * 5); doorL.position.x = -0.9 - doorK * 1.7; doorR.position.x = 0.9 + doorK * 1.7;
    tick.forEach((f) => f(clock, dt));
    if (lab) lab.update(dt, 0.55 + 0.25 * Math.sin(clock * 0.5));
    for (const o of machineParts.spinX) o.rotation.x += dt * 5; for (const o of machineParts.spinZ) o.rotation.z += dt * 1.6;
    const p = where(); if (p !== placeName) { placeName = p; placeEl.textContent = p; }
    useBtn.classList.toggle('hidden', !nearMachine());
    renderer.render(scene, camera);
  }

  function open() {
    root.classList.remove('hidden');
    if (!built) build();
    Object.assign(me, { x: 0, z: 48, yaw: 0, pitch: -0.03 }); placeName = '';
    resize(); running = true; last = performance.now(); requestAnimationFrame(frame);
  }
  function close() { running = false; root.classList.add('hidden'); if (document.exitPointerLock) document.exitPointerLock(); for (const k in keys) keys[k] = false; stick = look = null; }
  document.addEventListener('timemachine:jump', () => { if (running) close(); });
  return { open, close, isOpen: () => running };
}
