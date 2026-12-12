// A camera you can pull out anywhere in the lab or on the Moon. He lifts it to his face and you look through it:
// zoom, take a selfie, take the picture, and save it if you like. Pictures stay in this tab only.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const UP = 0.6;   // seconds it takes to lift it to his eye

export function createPhoto(root, sfx) {
  const el = document.createElement('div'); el.className = 'walk-photo hidden';
  el.innerHTML = '<div class="wp-frame"><i></i><i></i><i></i><i></i></div><div class="wp-top"><b>● CAMERA</b><span data-zoomtext></span></div>'
    + '<div class="wp-keys">Space or click: take picture · scroll: zoom · X: selfie · C: put away</div>'
    + '<div class="wp-bar"><button type="button" data-out aria-label="Zoom out">−</button><button type="button" data-in aria-label="Zoom in">+</button><button type="button" class="wp-shutter" data-snap aria-label="Take picture"></button><button type="button" data-flip>Selfie</button><button type="button" data-close>Close</button></div>';
  const flash = document.createElement('div'); flash.className = 'wp-flash';
  const strip = document.createElement('div'); strip.className = 'wp-shots';
  const print = document.createElement('div'); print.className = 'wp-print hidden';
  print.innerHTML = '<img alt="Your photo"><div><a download>Save photo</a><button type="button">Close</button></div>';
  root.append(el, flash, strip, print);

  // the camera itself
  const prop = new THREE.Group(); prop.visible = false;
  const body = new THREE.MeshStandardMaterial({ color: 0x1c2433, roughness: 0.25, metalness: 0.85 }), ring = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.15, metalness: 1 }), neon = new THREE.MeshBasicMaterial({ color: 0x46e8ff, toneMapped: false });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); prop.add(m); return m; };
  add(new RoundedBoxGeometry(0.3, 0.17, 0.09, 3, 0.025), body, 0, 0, 0);
  add(new THREE.CylinderGeometry(0.062, 0.07, 0.08, 28), ring, 0, 0, 0.08).rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(0.045, 28), new THREE.MeshBasicMaterial({ color: 0x0b4a63 }), 0, 0, 0.121);
  add(new THREE.TorusGeometry(0.05, 0.006, 8, 32), neon, 0, 0, 0.122);
  add(new THREE.BoxGeometry(0.2, 0.012, 0.004), neon, 0, 0.062, 0.048);
  add(new THREE.PlaneGeometry(0.2, 0.11), new THREE.MeshBasicMaterial({ color: 0x1d7f9e, toneMapped: false }), 0, 0, -0.047).rotation.y = Math.PI;
  add(new THREE.BoxGeometry(0.05, 0.03, 0.05), ring, 0.09, 0.1, 0);

  const state = { on: false, t: 0, zoom: 1, selfie: false, want: false, shots: 0 };
  const zoomText = el.querySelector('[data-zoomtext]');
  const label = () => { zoomText.textContent = state.selfie ? 'SELFIE' : `${state.zoom.toFixed(1)}×`; el.querySelector('[data-flip]').textContent = state.selfie ? 'Look out' : 'Selfie'; };
  const eye = new THREE.Vector3(), shoulder = new THREE.Vector3(), aim = new THREE.Vector3(), from = new THREE.Quaternion(), look = new THREE.Matrix4();

  function open() { if (state.on) return; Object.assign(state, { on: true, t: 0, zoom: 1, selfie: false, want: false }); el.classList.remove('hidden'); root.classList.add('snapping'); print.classList.add('hidden'); sfx.play('pick'); label(); }
  function close() { if (!state.on) return false; state.on = false; state.want = false; prop.visible = false; el.classList.add('hidden'); root.classList.remove('snapping'); sfx.play('tap'); return true; }
  const zoomBy = (f) => { if (!state.on || state.selfie) return; state.zoom = Math.max(1, Math.min(5, state.zoom * f)); label(); };
  const flip = () => { if (!state.on) return; state.selfie = !state.selfie; state.zoom = 1; sfx.play('tap'); label(); };
  const snap = () => { if (state.on) state.want = true; };   // pressed early: it waits until the camera is up

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; b.blur();
    if ('snap' in b.dataset) snap(); else if ('flip' in b.dataset) flip(); else if ('close' in b.dataset) close(); else zoomBy('in' in b.dataset ? 1.35 : 1 / 1.35);
  });
  strip.addEventListener('click', (e) => {
    const img = e.target.closest('img'); if (!img) return;
    if (document.exitPointerLock) document.exitPointerLock();
    print.querySelector('img').src = img.src; const a = print.querySelector('a'); a.href = img.src; a.download = img.dataset.name; print.classList.remove('hidden');
  });
  print.querySelector('button').addEventListener('click', () => print.classList.add('hidden'));

  return {
    state, open, close, zoomBy, flip, snap,
    toggle: () => (state.on ? close() : open()),
    hidePrint() { if (print.classList.contains('hidden')) return false; print.classList.add('hidden'); return true; },
    // lift it: arms up, camera in front of his face
    pose(player, heading) {
      if (!state.on || state.selfie) return;
      const k = Math.min(1, state.t / (UP * 0.6));
      for (const [name, x] of [['ShoulderL', -1.05], ['ShoulderR', -1.05], ['ElbowL', -1.4], ['ElbowR', -1.4]]) { const j = player.joint(name); if (j) j.rotation.x += (x - j.rotation.x) * k; }
      player.aimBody(heading);
    },
    // place the real camera. at: {me, floor (height under his feet), eye, fov, scene, player, open(x, z)}
    view(camera, at, dt) {
      if (!state.on) return;
      state.t += dt;
      const { me } = at, fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), rx = -fz, rz = fx;
      if (prop.parent !== at.scene) at.scene.add(prop);
      // how far from him the camera may go before it meets a wall
      const reach = (dx, dz, want) => { for (let d = want; d > 0.55; d -= 0.1) if (at.open(me.x + dx * d, me.z + dz * d)) return d; return 0.55; };
      if (state.selfie) {
        const d = reach(fx, fz, 2.1);
        camera.position.set(me.x + fx * d + rx * 0.12, at.floor + 1.55 + Math.sin(me.pitch) * 1.2, me.z + fz * d + rz * 0.12);
        camera.lookAt(aim.set(me.x, at.floor + 1.3, me.z));
        prop.visible = false; at.player.group.visible = true; at.player.head(true);
      } else {
        const u = Math.min(1, state.t / UP), k = u * u * (3 - 2 * u), d = reach(-fx, -fz, 1.7);
        eye.set(me.x, at.floor + at.eye, me.z);
        shoulder.set(me.x - fx * d + rx * 0.6, at.floor + 1.85, me.z - fz * d + rz * 0.6);
        look.lookAt(shoulder, aim.set(me.x + fx * 0.4, at.floor + 1.4, me.z + fz * 0.4), camera.up); from.setFromRotationMatrix(look);
        camera.rotation.set(me.pitch, me.yaw, 0);
        camera.quaternion.slerp(from, 1 - k);
        camera.position.lerpVectors(shoulder, eye, k);
        const through = u > 0.45;   // close to his eye: take him out of the way before the view passes through his head
        prop.visible = !through; prop.position.set(me.x + fx * 0.42, at.floor + 1.55, me.z + fz * 0.42); prop.rotation.set(0, me.yaw + Math.PI, 0);
        at.player.group.visible = !through;
      }
      const fov = at.fov / state.zoom;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
    // call straight after drawing the frame, while the picture is still on the canvas
    take(canvas) {
      if (!state.want || (!state.selfie && state.t < UP)) return;
      state.want = false; state.shots++;
      const img = document.createElement('img');
      img.src = canvas.toDataURL('image/jpeg', 0.92); img.dataset.name = `secret-lab-photo-${state.shots}.jpg`; img.alt = `Photo ${state.shots}. Open it to save it.`;
      strip.prepend(img); while (strip.children.length > 4) strip.lastChild.remove();
      flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
      sfx.play('shutter');
    },
  };
}
