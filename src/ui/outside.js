// The desert outside the walk-in lab: light pylons and running road lights, energy arches, a spire above the dome,
// searchlights, two landing pads with ships hovering over them, patrol drones, an aurora and a ringed planet.
// update(t, me) animates it; solids lists what a walker cannot pass through, as [x, z, radius].
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';

const CYAN = 0x5ff4ff, AMBER = 0xffa040;
const PADS = [[-25, 30], [25, 30]];
const DOME_Z = -36;

export function createOutside() {
  const group = new THREE.Group(), live = [], solids = [];
  const lit = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const air = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, ...extra });
  const steel = new THREE.MeshStandardMaterial({ color: 0x5b697c, metalness: 0.92, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x161e2b, metalness: 0.8, roughness: 0.4 });
  const add = (geo, mat, x = 0, y = 0, z = 0, par = group) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); par.add(o); return o; };
  const flat = (o) => { o.rotation.x = -Math.PI / 2; return o; };
  const cyan = lit(CYAN), amber = lit(AMBER), white = lit(0xeafcff);

  // ----- curved light pylons along the road, each with a ring floating round its tip
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.18, 1.7, 0], [0.12, 3.3, 0], [-0.3, 4.4, 0], [-1.0, 4.9, 0]].map((p) => new THREE.Vector3(...p)));
  const mast = new THREE.TubeGeometry(curve, 24, 0.11, 8), strip = new THREE.TubeGeometry(curve, 24, 0.028, 6), halo = new THREE.TorusGeometry(0.3, 0.025, 6, 28);
  const halos = [];
  for (let z = 17; z < 104; z += 10) for (const sx of [-1, 1]) {
    if (sx === 1 && z === 27) continue;   // the way into the wormhole's containment
    const g = new THREE.Group(); g.position.set(sx * 4.3, 0, z); g.scale.x = sx; group.add(g);
    add(mast, dark, 0, 0, 0, g); add(strip, cyan, -0.115, 0, 0, g); solids.push([sx * 4.3, z, 0.43]);
    add(new THREE.CylinderGeometry(0.3, 0.42, 0.22, 16), dark, 0, 0.11, 0, g);
    add(new THREE.SphereGeometry(0.13, 12, 8), white, -1.0, 4.9, 0, g);
    halos.push(add(halo, cyan, -1.0, 4.9, 0, g));
  }
  live.push((t) => halos.forEach((h, i) => { h.rotation.set(Math.PI / 2 + Math.sin(t * 1.4 + i) * 0.45, Math.cos(t * 1.1 + i) * 0.45, 0); }));

  // ----- runway lights set in the road edges, a wave running towards the door
  const N = 64, run = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.05, 0.75), lit(0xffffff), N * 2), m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) run.setMatrixAt(i * 2 + s, m4.makeTranslation((s ? 1 : -1) * 3.05, 0.05, 15 + i * 1.6));
  run.frustumCulled = false; group.add(run);
  live.push((t) => {
    for (let i = 0; i < N; i++) { const k = Math.pow(0.5 + 0.5 * Math.sin(i * 0.55 + t * 6), 6); col.setHex(CYAN).multiplyScalar(0.12 + 0.88 * k); run.setColorAt(i * 2, col); run.setColorAt(i * 2 + 1, col); }
    run.instanceColor.needsUpdate = true;
  });

  // ----- two energy arches over the road
  for (const [z, colour] of [[38, CYAN], [66, AMBER]]) {
    add(new THREE.TorusGeometry(5.6, 0.22, 10, 72, Math.PI), steel, 0, 0, z);
    add(new THREE.TorusGeometry(5.3, 0.05, 8, 72, Math.PI), lit(colour), 0, 0, z);
    add(new THREE.RingGeometry(5.3, 5.62, 72, 1, 0, Math.PI), air(colour, 0.12), 0, 0, z);
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(0.9, 0.7, 0.9), dark, sx * 5.6, 0.35, z); solids.push([sx * 5.6, z, 0.56]); }
    const nodes = Array.from({ length: 3 }, () => add(new THREE.SphereGeometry(0.14, 12, 8), white, 0, 0, z));
    live.push((t) => nodes.forEach((n, i) => { const a = ((t * 0.22 + i / 3) % 1) * Math.PI; n.position.set(Math.cos(a) * 5.6, Math.sin(a) * 5.6, z); }));
  }

  // ----- the dome behind the building, lined with light, and the spire on top of it
  const domeAt = (a, e) => new THREE.Vector3(Math.sin(a) * Math.cos(e) * 14.32, 9.02 + Math.sin(e) * 7.16, DOME_Z + Math.cos(a) * Math.cos(e) * 14.32);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + 0.26;
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => domeAt(a, k / 8 * 1.46))), 24, 0.055, 6), cyan);
  }
  for (const [e, colour] of [[0.02, CYAN], [0.55, AMBER]]) add(new THREE.TorusGeometry(Math.cos(e) * 14.34, 0.09, 8, 96), lit(colour), 0, 9.02 + Math.sin(e) * 7.16, DOME_Z).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.25, 1.5, 9, 16), steel, 0, 20.4, DOME_Z);
  add(new THREE.CylinderGeometry(0.07, 0.07, 9.2, 8), cyan, 0, 29.4, DOME_Z);
  const orb = add(new THREE.IcosahedronGeometry(1.25, 2), air(0xbffcff, 0.9, { fog: false }), 0, 26.4, DOME_Z);
  add(new THREE.IcosahedronGeometry(1.9, 1), air(CYAN, 0.35, { wireframe: true, fog: false }), 0, 0, 0, orb);
  const hoops = [5.2, 4.0, 2.9].map((r, i) => add(new THREE.TorusGeometry(r, 0.09, 8, 96), air(i === 1 ? AMBER : CYAN, 0.9, { fog: false }), 0, 26.4, DOME_Z));
  add(new THREE.CylinderGeometry(0.2, 0.9, 130, 16, 1, true), air(CYAN, 0.13, { fog: false }), 0, 97, DOME_Z);
  live.push((t) => {
    orb.rotation.y = t * 0.5; orb.scale.setScalar(1 + 0.07 * Math.sin(t * 2.4));
    hoops.forEach((h, i) => h.rotation.set(Math.PI / 2 + Math.sin(t * (0.3 + i * 0.13) + i) * 0.5, Math.cos(t * (0.25 + i * 0.1) + i * 2) * 0.5, 0));
  });

  // ----- searchlights behind the building, sweeping the sky
  const cone = new THREE.CylinderGeometry(3.2, 0.25, 80, 24, 1, true); cone.translate(0, 40, 0);
  [[-19, -12], [19, -12], [-21, -52], [21, -52]].forEach(([x, z], i) => {
    add(new THREE.CylinderGeometry(1.0, 1.4, 1.2, 16), dark, x, 0.6, z); solids.push([x, z, 1.42]);
    const beam = add(cone, air(0x9fd8ff, 0.055), x, 1.2, z);
    live.push((t) => beam.rotation.set(Math.sin(t * 0.27 + i * 1.7) * 0.42, 0, Math.cos(t * 0.21 + i * 2.3) * 0.5));
  });

  // ----- landing pads, each with a ship hovering over it
  PADS.forEach(([x, z], i) => {
    add(new THREE.CylinderGeometry(6.2, 6.8, 0.5, 8), dark, x, 0.25, z);
    for (const [r0, r1, m] of [[5.4, 5.65, cyan], [3.2, 3.32, amber], [1.1, 1.3, cyan]]) flat(add(new THREE.RingGeometry(r0, r1, 8), m, x, 0.52, z));
    const lamps = Array.from({ length: 8 }, (_, k) => add(new THREE.BoxGeometry(0.3, 0.3, 0.3), amber, x + Math.cos(k / 8 * 6.283) * 6.1, 0.6, z + Math.sin(k / 8 * 6.283) * 6.1));
    const up = new THREE.PointLight(0xcfeeff, 34, 18, 1.4); up.position.set(x, 8, z + 4); group.add(up);   // lights the ship so its plating shows
    const lift = [0, 1, 2].map(() => flat(add(new THREE.RingGeometry(2.3, 2.45, 48), air(CYAN, 0.6), x, 0.7, z)));
    const ship = new THREE.Group(); ship.position.set(x, 4, z); ship.rotation.y = i ? -0.7 : 0.7; group.add(ship);
    loadModel(i ? 'models/ship-courier.glb' : 'models/ship-cruiser.glb', (gltf) => {
      const model = gltf.scene, size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()), k = 10 / Math.max(size.x, size.y, size.z);
      model.scale.setScalar(k); model.position.copy(new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3())).negate(); ship.add(model);
    }, undefined, () => {});
    live.push((t) => {
      ship.position.y = 4 + Math.sin(t * 0.9 + i * 2) * 0.45;
      lift.forEach((r, k) => { const p = (t * 0.5 + k / 3) % 1; r.position.y = 0.6 + p * (ship.position.y - 2); r.scale.setScalar(1 - p * 0.55); r.material.opacity = 0.6 * (1 - p); });
      lamps.forEach((l, k) => { l.visible = ((t * 6 + k) % 8) < 5; });
    });
  });

  // ----- patrol drones with their searching beams
  const look = new THREE.ConeGeometry(1.5, 6, 20, 1, true); look.translate(0, -3, 0);
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Group(); group.add(d);
    add(new THREE.SphereGeometry(0.45, 16, 10), steel, 0, 0, 0, d).scale.y = 0.55;
    add(new THREE.TorusGeometry(0.75, 0.05, 6, 32), i % 2 ? amber : cyan, 0, 0, 0, d).rotation.x = Math.PI / 2;
    add(look, air(i % 2 ? AMBER : CYAN, 0.07), 0, -0.2, 0, d);
    live.push((t) => { const a = t * (0.13 + i * 0.025) + i * 1.57; d.position.set(Math.cos(a) * (20 + i * 3), 7.5 + Math.sin(t + i) * 0.6, 8 + Math.sin(a) * (24 + i * 2)); d.rotation.y = -a; });
  }

  // ----- the sky: slow curtains of aurora and a ringed planet
  const aurora = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; varying vec2 vUv;
      void main() {
        float a = vUv.x * 6.28318;
        float wave = 0.36 + 0.14 * sin(a * 3.0 + uT * 0.11) + 0.08 * sin(a * 7.0 - uT * 0.17);
        float band = smoothstep(wave - 0.07, wave, vUv.y) * (1.0 - smoothstep(wave, wave + 0.45, vUv.y));
        float rays = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(a * 41.0 + sin(a * 9.0 + uT * 0.3) * 3.0), 2.0);
        vec3 c = mix(vec3(0.1, 0.9, 0.62), vec3(0.42, 0.3, 0.95), smoothstep(wave, wave + 0.36, vUv.y));
        gl_FragColor = vec4(c, band * rays * 0.42 * (0.6 + 0.4 * sin(a * 2.0 + uT * 0.07)));
      }` });
  add(new THREE.CylinderGeometry(440, 440, 260, 96, 1, true), aurora, 0, 100, 0);
  live.push((t) => { aurora.uniforms.uT.value = t; });
  const planet = new THREE.Group(); planet.position.set(230, 150, -330); planet.rotation.set(0.45, 0, 0.3); group.add(planet);
  const bands = document.createElement('canvas'); bands.width = 8; bands.height = 256; {
    const c = bands.getContext('2d');
    for (let y = 0; y < 256; y += 6) { c.fillStyle = `hsl(${24 + ((y * 7) % 26)}, ${42 + ((y * 3) % 20)}%, ${38 + ((y * 11) % 26)}%)`; c.fillRect(0, y, 8, 7); }
  }
  const skin = new THREE.CanvasTexture(bands); skin.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.SphereGeometry(34, 48, 32), new THREE.MeshBasicMaterial({ map: skin, color: 0xb9b3ad, fog: false }), 0, 0, 0, planet);
  add(new THREE.RingGeometry(44, 66, 96), new THREE.MeshBasicMaterial({ color: 0xc9b89a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, fog: false }), 0, 0, 0, planet).rotation.x = -Math.PI / 2;

  // the pads are eight-sided, so they are tested as eight flat edges and not as a circle round them
  const onPad = (x, z) => PADS.some(([px, pz]) => Array.from({ length: 8 }, (_, k) => (k + 0.5) * Math.PI / 4).every((a) => (x - px) * Math.sin(a) + (z - pz) * Math.cos(a) < 6.2));
  return { group, solids, onPad, update: (t) => live.forEach((f) => f(t)) };
}
