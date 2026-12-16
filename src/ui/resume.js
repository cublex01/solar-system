// "Continue where you left off": keeps where the player has got to on this device, and offers it when they come back.
const KEY = 'lab-continue';

export function createResume(root, game) {
  const el = document.createElement('div'); el.className = 'walk-resume hidden';
  el.innerHTML = '<div role="dialog" aria-label="Continue where you left off"><b>Continue where you left off?</b><p></p><button type="button" data-go>Continue</button><button type="button" data-new>Start over</button></div>';
  root.appendChild(el);
  let asking = null, next = 0;
  const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && ['earth', 'moon', 'station'].includes(s.place) ? s : null; } catch (err) { return null; } };
  function save() {
    if (asking) return;
    const s = game.snapshot();
    if (s) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (err) { /* private mode */ }
  }
  function hide() { asking = null; el.classList.add('hidden'); }
  el.querySelector('[data-go]').onclick = () => { const s = asking; hide(); if (s) game.restore(s); };
  el.querySelector('[data-new]').onclick = () => { hide(); try { localStorage.removeItem(KEY); } catch (err) { /* private mode */ } game.fresh(); };
  return {
    save, hide,
    get asking() { return !!asking; },
    offer() {
      asking = read();
      if (!asking) return;
      el.querySelector('p').textContent = game.where(asking); el.classList.remove('hidden');
      if (document.exitPointerLock) document.exitPointerLock();
    },
    tick() { const now = performance.now(); if (now > next) { next = now + 1500; save(); } },
  };
}
