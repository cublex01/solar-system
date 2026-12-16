// Watches the frame rate on a phone and turns the graphics down when it cannot keep up, and back up when there is room.
// apply(level) is called with 0 (best) up to steps - 1 (lightest).
export function createAutoQuality(steps, apply) {
  const phone = matchMedia('(pointer: coarse)');
  let level = 0, last = 0, time = 0, frames = 0, rest = 8000, good = 0, bad = 0, cameUp = false, ceiling = 0;
  return {
    get level() { return level; },
    tick() {
      if (!phone.matches) return;
      const now = performance.now(), gap = now - last; last = now;
      if (gap > 500) { time = frames = 0; return; }   // the page was away, or something loaded: that says nothing
      if (rest > 0) { rest -= gap; return; }
      time += gap; frames++;
      if (time < 2500) return;
      const fps = frames * 1000 / time; time = frames = 0;
      if (fps < 25 && level < steps - 1) {
        good = 0;
        if (++bad < 3) return;   // only when it stays slow: one stutter is not a slow phone
        if (cameUp) ceiling = level + 1;   // that step up was too much: don't try it again
        level++; cameUp = false; bad = 0; rest = 1500; apply(level);
      } else if (fps > 45 && level > ceiling) {
        bad = 0;
        if (++good >= 4) { level--; cameUp = true; good = 0; rest = 1500; apply(level); }
      } else good = bad = 0;
    },
  };
}
