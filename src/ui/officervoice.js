// The officer at reception talks: a spoken line in the device's own voice, with the words in a bubble over their head.
import * as THREE from 'three';

const MALE = /david|guy|daniel|george|ryan|mark|james|alex|fred|male/i, FEMALE = /female|zira|samantha|susan|hazel|aria|jenny|karen|sonia/i;
const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html; d.querySelectorAll('.wc-id').forEach((n) => n.remove()); return d.textContent.trim(); };

export function createOfficerVoice(root, { sfx, at }) {
  const el = document.createElement('div'); el.className = 'walk-bubble hidden'; el.setAttribute('role', 'status'); root.appendChild(el);
  const can = typeof speechSynthesis !== 'undefined';
  let voice = null, left = 0, mine = null, away = true, last = '', tried = 0;
  const pick = () => {
    const en = can ? speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang) && v.localService !== false) : [];
    voice = en.find((v) => MALE.test(v.name) && !FEMALE.test(v.name)) || en[0] || null;
  };
  const head = new THREE.Vector3();
  function speak(html) {
    const text = plain(html); if (!text) return;
    last = text;
    if (!can || sfx.muted) return;
    if (!voice) pick();
    speechSynthesis.cancel();
    mine = new SpeechSynthesisUtterance(text);
    if (voice) { mine.voice = voice; mine.lang = voice.lang; }
    mine.rate = 0.98; mine.pitch = 0.85;
    speechSynthesis.speak(mine);
  }
  function hush() {
    left = 0; el.classList.add('hidden');
    if (mine && can) speechSynthesis.cancel();
    mine = null;
  }
  function greeting({ key, name, contraband }) {
    if (contraband) return 'Stop there, please. You cannot bring that inside. Put it in the hand-in box first.';
    if (key) return name ? `Welcome back, ${name}. You are all clear. Go on through.` : 'Welcome back. You are all clear. Go on through.';
    const lines = ['Hello there. Welcome to the lab. Do you need an access key?', 'Good evening. This is a secure area. Come and show me your ID.', 'Hi. Nobody goes past me without a pass. Can I see your ID?'];
    return lines[tried++ % lines.length];
  }
  return {
    speak, hush,
    get text() { return last; },
    update(dt, me, camera, { free, talking, ...who }) {
      const d = Math.hypot(me.x - at.x, me.z - at.z);
      if (d > 6) away = true;
      if (away && free && !talking && d < 3.3 && me.z > at.z - 0.3) {
        away = false;
        const line = greeting(who);
        speak(line); el.textContent = line; left = 3 + line.length * 0.055; el.classList.remove('hidden');
      }
      if (left <= 0) return;
      left -= dt;
      if (left <= 0 || talking || !free || d > 6) { el.classList.add('hidden'); left = 0; return; }
      head.set(at.x, 2.05, at.z - 0.82).project(camera);
      const w = root.clientWidth, h = root.clientHeight, x = (head.x + 1) / 2 * w, y = (1 - head.y) / 2 * h;
      el.style.visibility = head.z > 1 ? 'hidden' : 'visible';
      el.style.left = Math.max(140, Math.min(w - 140, x)) + 'px';
      el.style.top = Math.max(el.offsetHeight + 60, Math.min(h - 120, y)) + 'px';
    },
  };
}
