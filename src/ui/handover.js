// Handing your ID to the officer: you lay it in the drawer under the glass, the drawer slides through, he picks it up,
// looks it over and sends it back. Everything moves on eased curves, and the camera swings round so you can watch.
import * as THREE from 'three';

const OUT = -3.66, IN = -4.2, TRAY_Y = 1.13, X = -6.42;   // the drawer: its place on your side and on his
const END = 8.2;
const ease = (t, a, b) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };   // no jerk at either end
const hill = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));

export function createHandover() {
  const group = new THREE.Group();
  // the drawer and the frame it slides through
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa6b6, metalness: 0.92, roughness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x0c121b, metalness: 0.7, roughness: 0.5 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x5ff4ff, toneMapped: false });
  const box = (par, w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); par.add(o); return o; };
  const tray = new THREE.Group(); tray.position.set(X, TRAY_Y, OUT + 0.02); group.add(tray);
  box(tray, 0.36, 0.02, 0.3, 0, -0.012, 0, steel);
  for (const s of [-1, 1]) { box(tray, 0.015, 0.03, 0.3, s * 0.18, 0.004, 0, steel); }
  box(tray, 0.36, 0.03, 0.015, 0, 0.004, 0.15, steel); box(tray, 0.3, 0.006, 0.008, 0, 0.004, 0.16, glow);
  box(group, 0.46, 0.035, 0.07, X, 1.17, -3.84, dark); box(group, 0.4, 0.008, 0.075, X, 1.19, -3.84, glow);
  // the card
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), side = new THREE.MeshStandardMaterial({ color: 0xcfe9f2, roughness: 0.4 });
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.007), [side, side, side, side, face, face]); card.visible = false; group.add(card);
  const scan = box(card, 0.006, 0.125, 0.012, 0, 0, 0, glow); scan.visible = false;
  function draw(name, number, skin) {
    g.fillStyle = '#e9f6fb'; g.fillRect(0, 0, 512, 320); g.fillStyle = '#0d2a40'; g.fillRect(0, 0, 512, 64);
    g.fillStyle = '#6ff2ff'; g.font = "700 30px 'Space Grotesk', Arial"; g.textAlign = 'left'; g.fillText('VISITOR ID · IMAGINARY', 22, 43);
    g.fillStyle = '#1b2b40'; g.fillRect(22, 90, 150, 188);
    g.fillStyle = '#252a33'; g.beginPath(); g.ellipse(97, 278, 62, 64, 0, Math.PI, 0); g.fill();
    g.fillStyle = skin; g.beginPath(); g.ellipse(97, 172, 40, 50, 0, 0, 7); g.fill();
    g.fillStyle = '#17120f'; g.beginPath(); g.ellipse(97, 143, 43, 31, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#0d2a40'; let size = 44; do { g.font = `700 ${size}px 'Space Grotesk', Arial`; size -= 2; } while (g.measureText(name).width > 290 && size > 18); g.fillText(name, 196, 140);
    g.font = "600 28px 'Space Grotesk', Arial"; g.fillStyle = '#3b5b74'; g.fillText(number, 196, 190);
    g.fillStyle = '#ffb45c'; g.fillRect(196, 222, 62, 46); g.fillStyle = '#0d2a40'; for (let x = 290; x < 480; x += 7) g.fillRect(x, 222, 2 + (x % 3), 46);
    tex.needsUpdate = true;
  }

  let T = -1, done = null, from = null;
  const yours = new THREE.Vector3(), his = new THREE.Vector3(), lying = new THREE.Vector3(), pos = new THREE.Vector3();
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), held = new THREE.Quaternion(), read = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0.75, 0));
  // where you stand (facing the glass), and where the camera watches from
  const spot = { x: X - 0.2, z: -3.12 };
  const view = new THREE.Vector3(-5.5, 1.95, -2.6), aim = new THREE.Vector3(-6.52, 1.17, -4.05);
  return {
    group, spot, view, aim,
    get active() { return T >= 0; },
    start(name, number, skin, me, then) { draw(name, number, skin); T = 0; done = then; from = { x: me.x, z: me.z, yaw: me.yaw }; },
    cancel() { T = -1; done = null; card.visible = false; tray.position.z = OUT + 0.02; },
    // returns what everybody should be doing now, or null when nothing is going on
    update(dt) {
      if (T < 0) return null;
      T += dt;
      if (T >= END) { const then = done; this.cancel(); then && then(); return null; }
      tray.position.z = OUT + (IN - OUT) * hill(T, 1.9, 2.9, 5.7, 6.7);
      return {
        t: T,
        walk: ease(T, 0, 0.8), from, spot,
        mine: hill(T, 0.6, 1.5, 1.75, 2.5) + hill(T, 6.3, 7.1, 7.25, 8.0),                  // your arm
        his: hill(T, 2.5, 3.2, 5.5, 6.2), lift: hill(T, 3.3, 4.0, 4.8, 5.5),               // his arm, and lifting the card to read it
        look: hill(T, 2.6, 3.4, 5.2, 5.9),                                                  // his head
        cam: hill(T, 0.1, 1.3, 7.2, 8.2),
      };
    },
    // where your hand and his should be; the card follows whoever has it
    myTarget(out) { return out.set(X, TRAY_Y + 0.05, OUT + 0.06); },
    hisTarget(out, lift) { return out.set(X, TRAY_Y + 0.05, IN - 0.02).lerp(pos.set(X + 0.09, 1.47, -4.3), lift); },
    place(t, myHand, hisHand) {
      if (T < 0) return;
      lying.set(X, TRAY_Y + 0.008, tray.position.z);
      card.visible = t > 0.45 && t < 7.9;
      yours.copy(myHand || lying); yours.y += 0.035; yours.z -= 0.04; his.copy(hisHand || lying); his.y += 0.05; his.x += 0.02;
      held.setFromEuler(new THREE.Euler(-0.6, 0.6, 0));
      // hand to drawer, drawer to his hand, and the same way home, each pass a short glide
      const down = ease(t, 1.35, 1.7), up = ease(t, 3.0, 3.35), back = ease(t, 5.3, 5.65), home = ease(t, 6.95, 7.3);
      if (t < 2.9) { card.position.copy(yours).lerp(lying, down); card.quaternion.copy(held).slerp(flat, down); }
      else if (t < 5.2) { card.position.copy(lying).lerp(his, up); card.quaternion.copy(flat).slerp(read, up); }
      else if (t < 6.8) { card.position.copy(his).lerp(lying, back); card.quaternion.copy(read).slerp(flat, back); }
      else { card.position.copy(lying).lerp(yours, home); card.quaternion.copy(flat).slerp(held, home); }
      if (t > 7.4) card.scale.setScalar(1 - ease(t, 7.4, 7.9)); else card.scale.setScalar(ease(t, 0.45, 0.8));
      scan.visible = t > 3.6 && t < 5.0; scan.position.x = Math.sin((t - 3.6) * 4.4) * 0.085;
    },
  };
}
