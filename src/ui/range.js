// The shooting range left of the lab: three lanes, targets that fall when hit and stand up again, and a score board.
// It is imaginary and only here are the guns allowed to fire. You shoot where the middle of the screen points.
import * as THREE from 'three';

const AT = -19.5, LINE = 15, END = -3;   // middle of the range, the firing line and the back wall
const GUNS = { rifle: { mag: 30, gap: 0.11, auto: true }, pistol: { mag: 12, gap: 0.22, auto: false } };
const RELOAD = 1.5, BEST = 'lab-best';
const std = (color, roughness = 0.8, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const lit = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { g: c.getContext('2d'), t, w, h };
}
function words(c, text, y, size, color) { c.g.fillStyle = color; c.g.font = `700 ${size}px 'Space Grotesk', Arial`; c.g.textAlign = 'center'; c.g.textBaseline = 'middle'; c.g.fillText(text, c.w / 2, y); }

function face() {   // the round target: rings and a gold middle
  const c = canvas(256, 256);
  [['#f2f4f6', 128], ['#1b2430', 96], ['#2f9fd8', 70], ['#e5484d', 46], ['#ffc46e', 22]].forEach(([color, r]) => { c.g.fillStyle = color; c.g.beginPath(); c.g.arc(128, 128, r, 0, 7); c.g.fill(); });
  return new THREE.MeshBasicMaterial({ map: c.t, side: THREE.DoubleSide });
}

export function createRange() {
  const group = new THREE.Group();
  const add = (geo, mat, x, y, z, par = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); par.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, par) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, par);
  const dark = std(0x222b36, 0.6, 0.4), steel = std(0x8c98a6, 0.4, 0.85), sand = std(0x8a7050, 1, 0), mat = std(0x33402f, 0.9), glow = lit(0x5ff4ff), amber = lit(0xffc46e);

  // the floor, the low side walls and the back wall with sand heaped against it
  add(new THREE.PlaneGeometry(8.6, LINE - END), std(0x3a3f47, 0.95), AT, 0.015, (LINE + END) / 2).rotation.x = -Math.PI / 2;
  const solids = [];
  for (const s of [-1, 1]) { solids.push(box(0.3, 1.1, LINE - END, dark, AT + s * 4.3, 0.55, (LINE + END) / 2)); box(0.32, 0.04, LINE - END, glow, AT + s * 4.3, 1.12, (LINE + END) / 2); }
  solids.push(box(8.9, 3.2, 0.4, dark, AT, 1.6, END));
  solids.push(box(8.6, 0.8, 1.2, sand, AT, 0.3, END + 0.75));
  // the firing line: a bench across, a mat in each bay
  box(8.6, 0.09, 0.45, dark, AT, 0.98, LINE); box(8.6, 0.02, 0.03, amber, AT, 1.03, LINE + 0.22);
  for (const x of [-4.2, -1.3, 1.3, 4.2]) box(0.09, 0.98, 0.09, steel, AT + x, 0.49, LINE);
  for (const x of [2.5, 0, -2.5]) add(new THREE.PlaneGeometry(1.5, 1.7), mat, AT + x, 0.02, LINE + 1.2).rotation.x = -Math.PI / 2;

  // targets: near on the right, a moving one in the middle, far on the left
  const skin = face();
  const targets = [{ x: AT + 2.5, z: 8, r: 0.42, times: 1, sweep: 0 }, { x: AT, z: 3.5, r: 0.45, times: 2, sweep: 1 }, { x: AT - 2.5, z: -0.5, r: 0.5, times: 3, sweep: 0 }].map((t) => {
    const hinge = new THREE.Group(); hinge.position.set(t.x, 0.75, t.z); group.add(hinge);
    box(0.07, 0.75, 0.07, steel, 0, 0.3, -0.03, hinge);
    const disc = add(new THREE.CircleGeometry(t.r, 48), skin, 0, 0.72, 0.02, hinge);
    add(new THREE.TorusGeometry(t.r, 0.018, 8, 48), steel, 0, 0.72, 0.01, hinge);
    box(0.34, 0.75, 0.34, dark, t.x, 0.375, t.z - 0.22);
    const mark = canvas(128, 64); mark.g.fillStyle = '#0b1622'; mark.g.fillRect(0, 0, 128, 64); words(mark, `×${t.times}`, 34, 42, '#ffc46e');
    add(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ map: mark.t }), t.x, 0.45, t.z - 0.045);
    return { ...t, hinge, disc, down: 0 };
  });

  // the sign and the score board
  const sign = canvas(1024, 160); sign.g.fillStyle = '#0b1622'; sign.g.fillRect(0, 0, 1024, 160); words(sign, 'SHOOTING RANGE · imaginary', 84, 66, '#ffc46e');
  add(new THREE.PlaneGeometry(4.6, 0.72), new THREE.MeshBasicMaterial({ map: sign.t, toneMapped: false, side: THREE.DoubleSide }), AT, 3.15, LINE - 0.1);
  for (const x of [-4.3, 4.3]) box(0.1, 3.5, 0.1, steel, AT + x, 1.75, LINE - 0.15);
  box(8.7, 0.08, 0.08, steel, AT, 3.53, LINE - 0.15);
  const board = canvas(512, 320);
  add(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: board.t, toneMapped: false }), AT + 1.6, 2.35, END + 0.22);
  const lamp = new THREE.PointLight(0xdfeeff, 40, 18, 1.5); lamp.position.set(AT, 4, 7); group.add(lamp);
  const lamp2 = new THREE.PointLight(0xffe2b8, 16, 10, 1.6); lamp2.position.set(AT, 3, 17); group.add(lamp2);

  // the flash at the muzzle, the streak of the shot and the spark where it lands
  const flash = add(new THREE.IcosahedronGeometry(0.045, 0), lit(0xffd27a), 0, -9, 0), flashLight = new THREE.PointLight(0xffb85c, 0, 6, 2);
  group.add(flashLight);
  const streak = add(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), lit(0xfff0b0), 0, -9, 0);
  const spark = add(new THREE.IcosahedronGeometry(0.06, 0), lit(0xffffff), 0, -9, 0);

  let best = 0, score = 0, shots = 0, hits = 0, wait = 0, reloading = 0, flashT = 0, sparkT = 0, last = '', lastT = 0;
  try { best = Number(localStorage.getItem(BEST)) || 0; } catch (e) { /* not remembered */ }
  const ammo = { rifle: GUNS.rifle.mag, pistol: GUNS.pistol.mag };
  function draw() {
    const g = board.g; g.fillStyle = '#0b1622'; g.fillRect(0, 0, 512, 320); g.strokeStyle = '#5ff4ff'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 314);
    words(board, 'SCORE', 50, 34, '#6ff2ff'); words(board, String(score), 130, 104, '#ffffff');
    words(board, `${hits} hits · ${shots} shots`, 220, 36, '#dff9ff'); words(board, `best ${best}`, 278, 34, '#ffc46e');
    board.t.needsUpdate = true;
  }
  draw();

  const ray = new THREE.Raycaster(), middle = new THREE.Vector2(), tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    group,
    solid: (x, z) => x > AT - 4.75 && x < AT + 4.75 && z > END - 0.4 && z < LINE + 0.55,
    inZone: (x, z) => x > AT - 4.6 && x < AT + 4.6 && z >= LINE && z < LINE + 5,
    spec: (kind) => GUNS[kind],
    reload(kind) { if (!kind || reloading > 0 || ammo[kind] === GUNS[kind].mag) return false; reloading = RELOAD; return kind; },
    // one pull of the trigger. Returns what happened: null (not ready), 'empty', 'miss', 'hit' or 'bull'
    fire(kind, camera, muzzle) {
      if (wait > 0 || reloading > 0) return null;
      if (ammo[kind] <= 0) { reloading = RELOAD; return 'empty'; }
      ammo[kind]--; shots++; wait = GUNS[kind].gap;
      camera.updateMatrixWorld(); group.updateMatrixWorld(true); ray.setFromCamera(middle, camera);
      const hit = ray.intersectObjects([...targets.filter((t) => t.down <= 0).map((t) => t.disc), ...solids], false)[0];
      const end = hit ? hit.point : ray.ray.at(40, tmp);
      let result = 'miss'; last = '';
      const t = hit && targets.find((q) => q.disc === hit.object);
      if (t) {
        const off = t.disc.worldToLocal(hit.point.clone()).length() / t.r;
        const points = (off < 0.18 ? 10 : off < 0.37 ? 7 : off < 0.55 ? 5 : off < 0.76 ? 3 : 1) * t.times;
        score += points; hits++; t.down = 2.2; result = off < 0.18 ? 'bull' : 'hit'; last = `+${points}${result === 'bull' ? ' bullseye' : ''}`; lastT = 1.2;
        if (score > best) { best = score; try { localStorage.setItem(BEST, String(best)); } catch (e) { /* fine */ } }
      }
      flash.position.copy(muzzle); flashLight.position.copy(muzzle); flashT = 0.05;
      const length = muzzle.distanceTo(end);
      streak.position.copy(muzzle).lerp(end, 0.5); streak.scale.set(1, length, 1); streak.quaternion.setFromUnitVectors(up, tmp.copy(end).sub(muzzle).normalize());
      if (hit) { spark.position.copy(hit.point); sparkT = 0.12; }
      draw();
      return result;
    },
    update(dt, t) {
      wait -= dt; flashT -= dt; sparkT -= dt; lastT -= dt;
      if (reloading > 0) { reloading -= dt; if (reloading <= 0) { ammo.rifle = GUNS.rifle.mag; ammo.pistol = GUNS.pistol.mag; } }
      flash.visible = streak.visible = flashT > 0; flash.rotation.z = t * 40; flashLight.intensity = flashT > 0 ? 8 : 0; spark.visible = sparkT > 0;
      for (const q of targets) {
        if (q.sweep) q.hinge.position.x = q.x + Math.sin(t * 0.9) * 1.5;
        if (q.down > 0) q.down -= dt;
        const want = q.down > 0 ? -1.45 : 0; q.hinge.rotation.x += (want - q.hinge.rotation.x) * Math.min(1, dt * (want ? 16 : 5));
      }
    },
    // the line at the top of the screen while you stand at the firing line
    hud: (kind) => `${kind === 'rifle' ? 'Rifle' : 'Pistol'} · ${reloading > 0 ? 'reloading…' : `${ammo[kind]} / ${GUNS[kind].mag}`} · score ${score}${lastT > 0 && last ? ` · ${last}` : ''}`,
    reset() { score = shots = hits = 0; wait = reloading = 0; ammo.rifle = GUNS.rifle.mag; ammo.pistol = GUNS.pistol.mag; last = ''; for (const q of targets) { q.down = 0; q.hinge.rotation.x = 0; } draw(); },
    stats: () => ({ score, shots, hits, ammo: { ...ammo } }),   // for tests
    targets: () => targets.map((q) => q.disc.getWorldPosition(new THREE.Vector3())),
  };
}
