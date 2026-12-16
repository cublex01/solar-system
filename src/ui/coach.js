// The first visit to the lab on a phone: three hints (walk, look, tap), each gone for good once it has been done.
const phone = matchMedia('(pointer: coarse)');

// a short buzz for actions. Android has it; an iPhone does not let a web page vibrate, so there it does nothing
export function buzz(pattern) {
  if (!phone.matches || !navigator.vibrate) return;
  try { navigator.vibrate(pattern); } catch (err) { /* not allowed here */ }
}

const STEPS = { walk: 'Drag here to walk', look: 'Drag over here to look around', use: 'Tap the hand to use things' };
const KEY = 'lab-coach';

export function createCoach(root) {
  let done = new Set(), looked = 0;
  try { done = new Set((localStorage.getItem(KEY) || '').split(',').filter(Boolean)); } catch (err) { /* private mode */ }
  const tags = Object.entries(STEPS).map(([id, text]) => {
    const el = document.createElement('div'); el.className = 'walk-coach'; el.dataset.step = id;
    el.innerHTML = '<i></i><span></span>'; el.lastChild.textContent = text; root.appendChild(el); return el;
  });
  return {
    tick(free, canUse) {
      for (const el of tags) { const id = el.dataset.step; el.classList.toggle('on', phone.matches && free && !done.has(id) && (id !== 'use' || canUse)); }
    },
    did(id, amount) {
      if (done.has(id) || !phone.matches) return;
      if (id === 'look' && (looked += amount) < 60) return;
      done.add(id);
      try { localStorage.setItem(KEY, [...done].join(',')); } catch (err) { /* private mode */ }
    },
  };
}
