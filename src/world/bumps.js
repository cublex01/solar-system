// What the destroyer cannot pass through: worlds, spacecraft, comets and Saturn's rings stop her; the rocks of the
// asteroid belt are light enough that she shoves them out of her way, and they tumble off. She is tested as a row of balls down her length, so that her nose and arms are as solid as her middle.
import * as THREE from 'three';

// [how far along her from the middle, how wide there], in her own units (nose first)
const BALLS = [[-21, 1.7], [-18, 2.2], [-14, 2.6], [-10.5, 2.2], [-6, 4.4], [-2, 2.8], [2, 3.0], [6, 6.4], [10, 4.2], [14, 3.0], [18, 2.8]];
const CELL = 2;
// a rock's weight next to a middling one: twice as wide is eight times as heavy
const weigh = (size) => (size / 0.09) ** 3;

export function createBumps(scale) {
  const balls = BALLS.map(([z, r]) => ({ z: z * scale, r: r * scale, at: new THREE.Vector3() }));
  let solids = [], rings = [], rocks = null, grid = null, list = [];
  let drag = 0;   // how much the rocks she has just hit hold her back
  const loose = new Set(), spin = new THREE.Quaternion(), axis = new THREE.Vector3(), size = new THREE.Vector3();
  const v = new THREE.Vector3(), n = new THREE.Vector3(), lo = new THREE.Vector3(), box = new THREE.Box3(), part = new THREE.Box3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
  const key = (x, y, z) => `${x},${y},${z}`;

  // how big a made thing is (a spacecraft, a station): a ball round its solid parts, leaving out glows and lines
  function sizeOf(root) {
    root.updateWorldMatrix(true, true); box.makeEmpty();
    root.traverse((o) => { if (o.isMesh && o.visible && !o.material.transparent) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } });
    return box.isEmpty() ? 0 : box.getSize(v).length() * 0.33;
  }

  function load(bodies, belt) {
    solids = []; rings = [];
    for (const b of bodies) {
      const kind = b.def.kind;
      if (kind === 'region') continue;
      const made = kind === 'craft' || kind === 'station' || kind === 'gate';
      const radius = made ? Math.min(sizeOf(b.tilt) || b.r, 6) : b.r * (kind === 'star' ? 1.5 : kind === 'portal' ? 0.8 : 1.05);
      if (radius > 0) solids.push({ b, radius, at: new THREE.Vector3() });
      if (b.def.rings) rings.push({ b, inner: b.def.rings.inner, outer: b.def.rings.outer });
    }
    rocks = belt || null;
    if (rocks && !grid) {
      grid = new Map(); list = [];
      for (let i = 0; i < rocks.count; i++) {
        rocks.getMatrixAt(i, m); m.decompose(v, q, s);
        const rock = { i, at: v.clone(), home: v.clone(), turn: q.clone(), start: q.clone(), size: s.x, speed: new THREE.Vector3(), cell: '' };
        list.push(rock); file(rock);
      }
    }
  }

  // keeps a rock in the right square of the map as it moves
  function file(rock) {
    const k = key(Math.floor(rock.at.x / CELL), Math.floor(rock.at.y / CELL), Math.floor(rock.at.z / CELL));
    if (k === rock.cell) return;
    if (rock.cell) { const old = grid.get(rock.cell); old.splice(old.indexOf(rock), 1); }
    if (!grid.has(k)) grid.set(k, [rock]); else grid.get(k).push(rock);
    rock.cell = k;
  }
  function draw(rock) { rocks.setMatrixAt(rock.i, m.compose(rock.at, rock.turn, size.setScalar(rock.size))); rocks.instanceMatrix.needsUpdate = true; }

  // the rocks she has knocked drift off, tumbling, and slow down
  function drift(dt) {
    for (const rock of loose) {
      const fast = rock.speed.length();
      rock.at.addScaledVector(rock.speed, dt);
      rock.turn.premultiply(spin.setFromAxisAngle(axis.set(rock.speed.z, rock.speed.x, rock.speed.y).normalize(), Math.min(fast * 2, 6) * dt));
      rock.speed.multiplyScalar(Math.exp(-dt * 0.7));
      file(rock); clash(rock); draw(rock);
      if (fast < 0.04) loose.delete(rock);
    }
  }

  // a flying rock that meets another passes on some of its push: the lighter of the two comes off faster
  function clash(rock) {
    const cx = Math.floor(rock.at.x / CELL), cy = Math.floor(rock.at.y / CELL), cz = Math.floor(rock.at.z / CELL), met = [];
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
      for (const other of grid.get(key(x, y, z)) || []) if (other !== rock && rock.at.distanceToSquared(other.at) < (rock.size + other.size) ** 2) met.push(other);
    }
    for (const other of met) {
      n.copy(other.at).sub(rock.at); if (n.lengthSq() < 1e-8) n.set(0, 1, 0); n.normalize();
      const a = weigh(rock.size), b = weigh(other.size), closing = v.copy(rock.speed).sub(other.speed).dot(n);
      other.at.copy(rock.at).addScaledVector(n, rock.size + other.size + 0.005); file(other); draw(other);
      if (closing <= 0) continue;
      const hard = 1.7 * closing / (a + b);
      rock.speed.addScaledVector(n, -hard * b); other.speed.addScaledVector(n, hard * a);
      loose.add(other);
    }
  }

  // puts the belt back as it was
  function settle() {
    for (const rock of list) if (!rock.at.equals(rock.home)) { rock.at.copy(rock.home); rock.turn.copy(rock.start); rock.speed.set(0, 0, 0); file(rock); draw(rock); }
    loose.clear();
  }

  // once a frame: where everything is now
  function look() {
    for (const o of solids) o.b.holder.getWorldPosition(o.at);
    if (rocks) rocks.updateWorldMatrix(true, false);
  }

  // moves `pos` until no part of her is inside anything solid, and knocks loose rocks aside; true if she was stopped.
  // `force` is how hard she is going
  function push(pos, quaternion, force = 0) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
      for (const ball of balls) {
        ball.at.set(0, 0, ball.z).applyQuaternion(quaternion).add(pos);
        const out = (centre, keep) => {
          const d = ball.at.distanceTo(centre);
          if (d >= keep || d < 1e-6) return;
          n.copy(ball.at).sub(centre).multiplyScalar((keep - d) / d); pos.add(n); ball.at.add(n); hit = true;
        };
        for (const o of solids) if (o.b.holder.visible && o.at.distanceToSquared(ball.at) < (o.radius + ball.r) ** 2) out(o.at, o.radius + ball.r);
        for (const { b, inner, outer } of rings) {
          b.tilt.updateWorldMatrix(true, false);
          b.tilt.worldToLocal(lo.copy(ball.at));
          const from = Math.hypot(lo.x, lo.z), thick = ball.r + 0.06;
          if (from < inner * b.r - ball.r || from > outer * b.r + ball.r || Math.abs(lo.y) >= thick) continue;
          lo.y = lo.y < 0 ? -thick : thick; b.tilt.localToWorld(lo); n.copy(lo).sub(ball.at); pos.add(n); ball.at.add(n); hit = true;
        }
        if (rocks && rocks.visible) {
          rocks.worldToLocal(lo.copy(ball.at));
          const cx = Math.floor(lo.x / CELL), cy = Math.floor(lo.y / CELL), cz = Math.floor(lo.z / CELL), found = [];
          for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
            for (const rock of grid.get(key(x, y, z)) || []) if (lo.distanceToSquared(rock.at) < (rock.size + ball.r) ** 2) found.push(rock);
          }
          for (const rock of found) {
            n.copy(rock.at).sub(lo); if (n.lengthSq() < 1e-8) n.set(0, 1, 0); n.normalize();
            rock.at.copy(lo).addScaledVector(n, rock.size + ball.r + 0.01);
            const heavy = weigh(rock.size);
            if (!loose.has(rock)) drag += Math.min(0.3, heavy * 0.025);
            rock.speed.addScaledVector(n, (0.6 + force * 0.5) / (1 + heavy * 0.35)).clampLength(0, 12);
            loose.add(rock); file(rock); draw(rock);
          }
        }
      }
    }
    return hit;
  }

  // the hold-back since last asked
  function takeDrag() { const d = drag; drag = 0; return d; }

  // keeps the eye from going inside a world
  function clear(eye) {
    for (const o of solids) {
      const d = eye.distanceTo(o.at), keep = o.radius + 0.15;
      if (o.b.holder.visible && d < keep && d > 1e-6) eye.sub(o.at).setLength(keep).add(o.at);
    }
  }

  return { load, look, push, drift, settle, takeDrag, clear, balls, get solids() { return solids; }, get rocks() { return list; } };
}
