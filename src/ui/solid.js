// What you can bump into out in space: every visible surface of the things given, as triangles sorted into small cells,
// so that a ball can be pushed back out of whatever it touches.
import * as THREE from 'three';

const CELL = 1.2;
const key = (i, j, k) => ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);

export function createSolid(roots) {
  const points = [], cells = new Map();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverseVisible((m) => {
      if (!m.isMesh) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mat.blending === THREE.AdditiveBlending) return;                       // glows and flames are only light
      const pos = m.geometry.attributes.position, index = m.geometry.index, count = index ? index.count : pos.count;
      for (let i = 0; i + 2 < count; i += 3) {
        for (let n = 0; n < 3; n++) v[n].fromBufferAttribute(pos, index ? index.getX(i + n) : i + n).applyMatrix4(m.matrixWorld);
        const id = points.length / 9;
        for (const p of v) points.push(p.x, p.y, p.z);
        const span = (axis) => [Math.floor(Math.min(v[0][axis], v[1][axis], v[2][axis]) / CELL), Math.floor(Math.max(v[0][axis], v[1][axis], v[2][axis]) / CELL)];
        const [x0, x1] = span('x'), [y0, y1] = span('y'), [z0, z1] = span('z');
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
          const k = key(x, y, z), list = cells.get(k);
          if (list) list.push(id); else cells.set(k, [id]);
        }
      }
    });
  }
  const tris = Float32Array.from(points), seen = new Int32Array(tris.length / 9);
  const tri = new THREE.Triangle(), hit = new THREE.Vector3(), away = new THREE.Vector3();
  let stamp = 0;
  // call `visit` for each triangle near p; stop as soon as it says true
  function near(p, r, visit) {
    stamp++;
    for (let x = Math.floor((p.x - r) / CELL); x <= Math.floor((p.x + r) / CELL); x++)
      for (let y = Math.floor((p.y - r) / CELL); y <= Math.floor((p.y + r) / CELL); y++)
        for (let z = Math.floor((p.z - r) / CELL); z <= Math.floor((p.z + r) / CELL); z++)
          for (const id of cells.get(key(x, y, z)) || []) {
            if (seen[id] === stamp) continue;
            seen[id] = stamp;
            tri.a.fromArray(tris, id * 9); tri.b.fromArray(tris, id * 9 + 3); tri.c.fromArray(tris, id * 9 + 6);
            tri.closestPointToPoint(p, hit);
            if (visit()) return true;
          }
    return false;
  }
  const touching = (p, r) => near(p, r, () => hit.distanceToSquared(p) < r * r);
  return {
    count: tris.length / 9,
    touching,
    // move a ball of radius r out of everything it is in; says whether it had to
    push(p, r) {
      let moved = false;
      near(p, r, () => {
        const d = away.subVectors(p, hit).length();
        if (d < r && d > 1e-6) { p.addScaledVector(away, (r - d) / d); moved = true; }
        return false;
      });
      return moved;
    },
    // is the straight way from a to b free for something r thick?
    clear(a, b, r) {
      const p = new THREE.Vector3(), steps = Math.max(1, Math.ceil(a.distanceTo(b) / (r * 1.6)));
      for (let i = 0; i <= steps; i++) if (touching(p.lerpVectors(a, b, i / steps), r)) return false;
      return true;
    },
  };
}
