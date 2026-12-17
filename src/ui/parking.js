// The car park east of the road: "Parking lot" by Veterock (see models/CREDITS.md), with barrier arms that lift for a
// person or a car and drop again behind them. blocks(x, z) is what nobody can pass; update() runs the barriers.
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';

const S = 1.15, CX = 30, CZ = 82;                       // a little larger than modelled, so the cruiser fits a bay
const at = (bx, by) => [CX - bx * S, CZ + by * S];      // from the model's own plan (Blender x, y) to the world
const box = (x0, x1, y0, y1) => { const [a, c] = at(x1, y0), [b, d] = at(x0, y1); return [a, b, c, d]; };
const SOLID = [
  box(-18, 18, -8.65, -8.15), box(-18, 18, 8.15, 8.65), box(-18, -17.4, -8.65, 8.65),   // the fences
  box(17.25, 18, -6.2, -2.27), box(17.25, 18, 4.05, 8.65),                              // the wall either side of the way in, with the barrier posts
  box(16.3, 18.1, -8.65, -6.1),                                                         // the booth and the sign
];
const ARMS = box(17.25, 18, -2.27, 4.05);
const DOOR = at(17.6, 0.9);
const inside = (x, z, [a, b, c, d]) => x > a && x < b && z > c && z < d;

export function createParking({ sfx }) {
  const group = new THREE.Group(), arms = [];
  let open = 0, hold = 0, ready = false;

  // a driveway from the road to the barriers
  const drive = new THREE.Mesh(new THREE.PlaneGeometry(DOOR[0] - 3.1, 7.4), new THREE.MeshStandardMaterial({ color: 0x25272b, roughness: 0.95 }));
  drive.rotation.x = -Math.PI / 2; drive.position.set((DOOR[0] + 3.1) / 2, 0.025, DOOR[1]); group.add(drive);

  loadModel('models/parking-lot.glb', (gltf) => {
    const lot = gltf.scene;
    lot.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m.name === 'base_m' && m.map) {   // the driveway is laid in the lot's own asphalt
        const map = m.map.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, 2); map.needsUpdate = true;
        drive.material.map = map; drive.material.color.set(0xffffff); drive.material.needsUpdate = true;
      }
      if (m.name === 'fencemesh_mat') { m.transparent = false; m.alphaTest = 0.3; m.depthWrite = true; m.side = THREE.DoubleSide; }
      if (m.name === 'GLASS_Inst') { m.transparent = true; m.opacity = 0.16; m.depthWrite = false; m.roughness = 0.08; }
      if (/^(Lights_m|white_light_m|white_light2_m)$/.test(m.name)) { m.emissive.set(0xffe6a6); m.emissiveIntensity = 4; m.toneMapped = false; }
      if (/^(base_m|marks_m)$/.test(m.name)) { m.polygonOffset = true; m.polygonOffsetFactor = m.name === 'marks_m' ? -2 : -1; m.polygonOffsetUnits = m.polygonOffsetFactor; }
    });
    lot.updateMatrixWorld(true);
    // each arm turns about the top of its own post
    for (const [name, x, y, z, up] of [['gate1_movable', 17.76, 0.95, 2.45, 1], ['gate2_movable', 17.4, 0.95, -4.23, -1]]) {
      const part = lot.getObjectByName(name); if (!part) continue;
      const hinge = new THREE.Group(); hinge.position.set(x, y, z); lot.add(hinge); hinge.updateMatrixWorld(true); hinge.attach(part);
      arms.push({ hinge, up });
    }
    const holder = new THREE.Group(); holder.add(lot);
    // wider for the cruiser, but booth, fence and lamps keep their real heights
    holder.scale.set(S, 1, S); holder.rotation.y = Math.PI; holder.position.set(CX, 0.06, CZ);
    group.add(holder); ready = true;
  }, undefined, (e) => console.warn('The car park could not be loaded.', e));

  // the three street lamps: real light, and the pool each one throws on the asphalt
  const pool = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,226,160,0.55)'); r.addColorStop(0.5, 'rgba(255,214,140,0.2)'); r.addColorStop(1, 'rgba(255,210,130,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  })();
  for (const bx of [-17.23, -0.66, 15.73]) {
    const [x, z] = at(bx, 5.2);
    const l = new THREE.PointLight(0xffdf9e, 75, 26, 1.5); l.position.set(x, 6.4, z); group.add(l);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), pool); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.09, z - 1.5); group.add(p);
  }

  return {
    group,
    blocks(x, z) { return SOLID.some((b) => inside(x, z, b)) || (open < 0.8 && inside(x, z, ARMS)); },
    get open() { return open; },
    update(dt, me, car) {
      const d = (p) => Math.hypot(p.x - DOOR[0], p.z - DOOR[1]);
      const driving = car?.state.mode === 'driving';
      let near = false;
      if (driving) {   // in front of it, close, and coming at it (or stopped facing it): driving past on the road is not a reason
        const c = car.state, ahead = DOOR[0] - c.x, moving = Math.abs(c.v) > 0.8, going = Math.sin(c.h) * (moving ? Math.sign(c.v) : 1) * Math.sign(ahead);
        near = Math.abs(c.z - DOOR[1]) < 4.5 && going > 0.5 && Math.abs(ahead) < 7.2 + (moving ? Math.abs(c.v) * 0.65 : 0);
      } else near = Math.abs(me.x - DOOR[0]) < 2.8 && Math.abs(me.z - DOOR[1]) < 4;
      if (open > 0 && car && d(car.state) < 4.8) near = true;   // once it is up, it never comes down on the car
      if (near) { if (hold <= 0 && open < 0.05 && ready) sfx.play('click'); hold = 1.6; } else hold -= dt;
      open = Math.max(0, Math.min(1, open + (hold > 0 ? dt / 0.65 : -dt / 1.3)));
      const k = open * open * (3 - 2 * open);
      for (const a of arms) a.hinge.rotation.x = a.up * 1.45 * k;
    },
  };
}
