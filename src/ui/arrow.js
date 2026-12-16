// A glowing pointer to the next mission: over the place when you can see it, at the edge of the screen when you cannot.
import * as THREE from 'three';

export function createArrow(root) {
  const el = document.createElement('div'); el.className = 'walk-arrow hidden';
  el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12 5 3l4 9-4 9z" fill="#ffc46e" stroke="#2a1a06" stroke-width="1.2" stroke-linejoin="round"/></svg><span></span>';
  root.appendChild(el);
  const icon = el.firstElementChild, text = el.lastElementChild, p = new THREE.Vector3();
  const hide = () => el.classList.add('hidden');
  return {
    hide,
    tick(to, camera, box) {
      if (!to || !camera) return hide();
      const away = Math.hypot(to.x - to.from.x, to.z - to.from.z);
      if (away < 2.4) return hide();
      const w = box.clientWidth, h = box.clientHeight;
      p.set(to.x, to.y, to.z).applyMatrix4(camera.matrixWorldInverse);
      const ahead = p.z < -0.1, vx = p.x, vy = p.y;
      p.applyMatrix4(camera.projectionMatrix);
      let x, y, turn;
      if (ahead && Math.abs(p.x) < 0.78 && p.y < 0.62 && p.y > -0.66) {
        x = (p.x + 1) / 2 * w; y = (1 - p.y) / 2 * h - 26 + Math.sin(performance.now() / 260) * 6; turn = 90;
      } else {
        const a = Math.hypot(vx, vy) < 1e-4 ? -Math.PI / 2 : Math.atan2(vy, vx), rx = w / 2 - 92, ry = h / 2 - 92;
        const k = 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / ry);
        x = w / 2 + Math.cos(a) * k; y = h / 2 - Math.sin(a) * k; turn = -a * 180 / Math.PI;
      }
      el.classList.remove('hidden'); el.classList.toggle('below', y < 110);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      icon.style.transform = `rotate(${Math.round(turn)}deg)`;
      const words = `${to.label} · ${Math.round(away)} m`;
      if (text.textContent !== words) text.textContent = words;
    },
  };
}
