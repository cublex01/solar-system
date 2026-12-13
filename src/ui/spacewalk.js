// A spacewalk outside the station: you float in your suit on a safety line, with the Earth below, and put right three
// things that have gone wrong. Imaginary jobs, but real crews do go out to do work like this, always tied on.
import * as THREE from 'three';
import { createSolid } from './solid.js';

const LOCK = new THREE.Vector3(9.7, 0, 0), LINE = 28;   // the airlock, and how long your safety line is
const std = (color, roughness, metalness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const lit = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export function createSpacewalk(space, solids) {
  const group = new THREE.Group(); group.visible = false; space.add(group);
  const add = (geo, mat, x, y, z, par = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  const metal = std(0xc9ced6, 0.35, 0.85), dark = std(0x252b36, 0.55, 0.5), gold = std(0xd7a640, 0.3, 1), white = std(0xe9ecef, 0.6, 0.15);
  // the airlock hatch you came out of, with its handrails and a lamp
  const hatch = new THREE.Group(); hatch.position.copy(LOCK); hatch.rotation.y = Math.PI / 2; group.add(hatch);
  add(new THREE.TorusGeometry(0.95, 0.14, 12, 48), metal, 0, 0, 0, hatch); add(new THREE.CircleGeometry(0.95, 48), dark, 0, 0, -0.03, hatch);
  add(new THREE.TorusGeometry(0.35, 0.05, 10, 32), gold, 0, 0, 0.08, hatch);
  add(new THREE.TorusGeometry(1.2, 0.035, 8, 48), lit(0x5ff4ff), 0, 0, -0.02, hatch);

  // the three jobs: where each one is, what is wrong, and the part that sits crooked until you fix it
  const jobs = [
    { at: [19, 6.6, 1.6], prompt: 'Fix the solar wing cable', done: 'Power is back. The real station’s solar wings make enough electricity for dozens of homes.', part: (g) => { add(new THREE.BoxGeometry(0.9, 0.5, 0.5), dark, 0, 0, 0, g); add(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 12), gold, 0.9, -0.2, 0, g).rotation.z = 1.2; } },
    { at: [1.8, -4.3, 4.6], prompt: 'Replace the camera', done: 'New camera in. Sunlit metal up here reaches about 120°C, and in the shade it drops below −150°C.', part: (g) => { add(new THREE.BoxGeometry(0.55, 0.45, 0.7), white, 0, 0, 0, g); add(new THREE.CylinderGeometry(0.18, 0.2, 0.25, 20), dark, 0, 0, 0.45, g).rotation.x = Math.PI / 2; } },
    { at: [-3.4, 1.0, -7.8], prompt: 'Patch the little hole', done: 'Sealed. A speck of rock or metal in orbit can hit many times faster than a bullet, so the walls have shields.', part: (g) => { add(new THREE.BoxGeometry(0.12, 1.0, 1.0), metal, 0, 0, 0, g); for (const y of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) add(new THREE.SphereGeometry(0.05, 8, 6), dark, -0.08, y, z, g); } },
  ].map((j) => {
    const at = new THREE.Vector3(...j.at), holder = new THREE.Group(); holder.position.copy(at); group.add(holder);
    const part = new THREE.Group(); holder.add(part); j.part(part);
    const ring = add(new THREE.TorusGeometry(0.95, 0.045, 8, 56), lit(0xff9a3c), 0, 0, 0, holder);
    const spark = add(new THREE.SphereGeometry(0.09, 10, 8), lit(0xfff0a0), 0.3, 0.35, 0.2, holder);
    return { ...j, at, part, ring, spark, fixed: false };
  });

  // the safety line. It pays out along the way you went and pulls tight wherever the way is free, so it catches on
  // corners and wraps round things instead of cutting through them
  const START = LOCK.clone().add(new THREE.Vector3(0.45, 0, 0)), UP = new THREE.Vector3(0, 1, 0);
  const cord = new THREE.CylinderGeometry(0.035, 0.035, 1, 6), yellow = lit(0xf2c14e), links = [], crumbs = [START.clone()];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), slack = new THREE.Vector3();
  let solid = null, check = 1;
  function pay(end) {
    const last = crumbs[crumbs.length - 1];
    if (last.distanceTo(end) > 0.35) { const c = end.clone(); solid.push(c, 0.12); crumbs.push(c); }
    for (let budget = 14; budget > 0 && crumbs.length > 1; budget--) {      // a few corners looked at each time
      if (check >= crumbs.length) check = 1;
      if (solid.clear(crumbs[check - 1], crumbs[check + 1] || end, 0.1)) crumbs.splice(check, 1); else check++;
    }
  }
  const paid = (end) => crumbs.reduce((sum, c, i) => sum + c.distanceTo(crumbs[i + 1] || end), 0);
  function line(end, t) {
    let path = [...crumbs, end];
    if (crumbs.length === 1) {   // nothing in the way: let it hang in a lazy curve, if the curve is free too
      const loose = Math.max(0.5, (LINE - START.distanceTo(end)) * 0.12);
      slack.copy(START).add(end).multiplyScalar(0.5); slack.y -= loose + Math.sin(t * 0.8) * 0.3; slack.x += 1.2;
      const hang = Array.from({ length: 25 }, (_, i) => { const k = i / 24; return new THREE.Vector3().copy(START).multiplyScalar((1 - k) * (1 - k)).addScaledVector(slack, 2 * k * (1 - k)).addScaledVector(end, k * k); });
      if (hang.every((h) => !solid.touching(h, 0.1))) path = hang;
    }
    while (links.length < path.length - 1) links.push(add(cord, yellow, 0, 0, 0));
    links.forEach((m, i) => {
      m.visible = i < path.length - 1; if (!m.visible) return;
      a.copy(path[i]); const d = b.subVectors(path[i + 1], a), long = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = Math.max(long, 0.001); m.quaternion.setFromUnitVectors(UP, d.normalize());
    });
  }

  // you, roughly: a ball at the chest and one each towards head and feet, pushed out of anything they touch
  const axis = new THREE.Vector3(), probe = new THREE.Vector3(), shove = new THREE.Vector3();
  function bump(p) {
    for (let again = 0; again < 2; again++) for (const k of [0, 0.62, -0.62]) {
      probe.copy(p).addScaledVector(axis, k);
      shove.copy(probe);
      if (!solid.push(probe, 0.42)) continue;
      shove.subVectors(probe, shove); p.add(shove);
      shove.normalize(); const into = vel.dot(shove); if (into < 0) vel.addScaledVector(shove, -into);
    }
  }
  // the view must not sink into anything either: bring it in as far as the way from you is free
  const seen = new THREE.Vector3();
  function sight(from, to, out) {
    const steps = Math.ceil(from.distanceTo(to) / 0.25);
    let good = 0;
    for (let i = 1; i <= steps; i++) { if (solid.touching(seen.lerpVectors(from, to, i / steps), 0.3)) break; good = i / steps; }
    return out.lerpVectors(from, to, good);
  }

  const at = new THREE.Vector3(), vel = new THREE.Vector3(), mid = new THREE.Vector3(), eye = new THREE.Vector3(), follow = new THREE.Vector3();
  const pose = { lean: 0.12, heading: 0, go: 0 };
  let said = '', saidFor = 0, near = null;
  const say = (text, secs = 8) => { said = text; saidFor = secs; };
  const left = () => jobs.filter((j) => !j.fixed).length;
  return {
    group, at, pose, jobs, crumbs,
    get solid() { return solid; },
    enter(me) {
      group.visible = true; at.set(12.6, -0.9, 2.4); vel.set(0, 0, 0); me.yaw = 1.25; me.pitch = -0.1; near = null;
      for (const j of jobs) { j.fixed = false; j.ring.material.color.setHex(0xff9a3c); }
      eye.set(18, 1.2, 4.6); crumbs.length = 1; Object.assign(pose, { lean: 0.12, heading: me.yaw + Math.PI, go: 0 });
      say('Three jobs are marked in orange. Your yellow safety line keeps you tied to the station, as a real spacewalker’s does.', 9);
    },
    leave() { group.visible = false; },
    // E: fix what is in front of you, or go back in. Says which
    use() {
      if (!near) return null;
      if (near === 'lock') return 'in';
      near.fixed = true; near.ring.material.color.setHex(0x5dff9a);
      say(left() ? near.done : `${near.done} All three jobs done: head back to the airlock.`, 9);
      near = null; return 'fix';
    },
    step(dt, t, me, fx, fz, camera, fy = 0) {
      const c = Math.cos(me.yaw), s = Math.sin(me.yaw), up = Math.sin(me.pitch), ahead = Math.cos(me.pitch);
      const level = Math.max(ahead, 0.75);   // looking right down or up, you still get along
        vel.x += (fx * c + fz * s * level) * 12 * dt; vel.z += (-fx * s + fz * c * level) * 12 * dt; vel.y += (fy - fz * up) * 12 * dt;
      vel.multiplyScalar(Math.max(0, 1 - 2.2 * dt));
      solid ||= createSolid(solids());
      mid.copy(at); mid.y += 0.9;
      axis.set(Math.sin(pose.lean) * Math.sin(pose.heading), Math.cos(pose.lean), Math.sin(pose.lean) * Math.cos(pose.heading));
      const bits = Math.max(1, Math.ceil(vel.length() * dt / 0.15));
      for (let i = 0; i < bits; i++) { mid.addScaledVector(vel, dt / bits); bump(mid); }
      // the line has run out: it holds you, back towards the last thing it is caught on
      const over = paid(mid) - LINE;
      if (over > 0) {
        const hold = crumbs[crumbs.length - 1];
        shove.subVectors(hold, mid); const d = shove.length();
        if (d > 0.01) { shove.divideScalar(d); mid.addScaledVector(shove, Math.min(over, d)); const out = vel.dot(shove); if (out < 0) vel.addScaledVector(shove, -out); bump(mid); }
      }
      pay(mid);
      at.copy(mid); at.y -= 0.9;
      const speed = vel.length(), flat = Math.hypot(vel.x, vel.z), onward = -(vel.x * s + vel.z * c), back = onward < -0.3;
      pose.go += ((back ? 0 : Math.min(1, speed / 3)) - pose.go) * Math.min(1, dt * 3.5);
      pose.lean = 0.12 + 1.3 * pose.go - (speed > 0.3 ? Math.atan2(vel.y, flat + 0.001) * 0.7 * pose.go : 0) + Math.sin(t * 0.8) * 0.05;
      const want = flat > 0.3 && !back ? Math.atan2(vel.x, vel.z) : me.yaw + Math.PI;
      pose.heading += Math.atan2(Math.sin(want - pose.heading), Math.cos(want - pose.heading)) * Math.min(1, dt * 4);
      // the view trails behind him
      follow.set(mid.x + s * ahead * 5 + c * 0.6, mid.y + 0.9 - up * 5, mid.z + c * ahead * 5 - s * 0.6);
      eye.lerp(follow, 1 - Math.exp(-dt * 6)); sight(mid, eye, camera.position); camera.rotation.set(me.pitch, me.yaw, 0);
      line(mid, t);
      near = null; let best = 3.2;
      for (const j of jobs) {
        const d = j.at.distanceTo(mid); if (!j.fixed && d < best) { best = d; near = j; }
        j.part.rotation.set(j.fixed ? 0 : 0.5 + Math.sin(t * 2) * 0.12, j.fixed ? 0 : 0.35, j.fixed ? 0 : -0.3);
        j.spark.visible = !j.fixed && (t * 5) % 1 < 0.3;
        j.ring.lookAt(camera.position); j.ring.scale.setScalar(j.fixed ? 1 : 1 + 0.08 * Math.sin(t * 4));
      }
      if (!near && mid.distanceTo(LOCK) < 2.6) near = 'lock';
      saidFor = Math.max(0, saidFor - dt);
      const count = left();
      return {
        prompt: near === 'lock' ? 'Go back inside' : near ? near.prompt : '',
        line: saidFor > 0 ? said : count ? `Spacewalk · ${count} ${count === 1 ? 'job' : 'jobs'} left · hold the mouse button or W to fly · Space up · Q down` : 'All done · fly back to the blue airlock',
      };
    },
  };
}
