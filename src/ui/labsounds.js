// The sounds of the walk-in lab, all made on the spot with the Web Audio API: footsteps, sliding doors, the ID drawer,
// the officer's scanner and the small beeps and chimes. One button mutes them all, and the choice is remembered.
export function createSounds(given = null) {
  let ctx = given, out = null, hiss = null;
  const played = {};
  let muted = false;
  try { muted = !given && localStorage.getItem('lab-muted') === '1'; } catch (e) { /* fine */ }

  function ready() {
    if (muted) return false;
    try {
      if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC(); }
      if (!given && ctx.state !== 'running') { ctx.resume(); if (ctx.state !== 'running') return false; }   // never let sounds queue up
      if (!out) {
        out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
        hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      return true;
    } catch (e) { return false; }   // no sound is fine
  }
  const env = (at, peak, attack, length) => {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(out); return g;
  };
  // filtered noise: scuffs, clicks, motors and rushing air
  function noise(at, length, peak, type, from, to = from, q = 1, attack = 0.004) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    src.buffer = hiss; src.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + length);
    src.connect(f).connect(env(at, peak, attack, length)); src.start(at, Math.random()); src.stop(at + length + 0.05);
  }
  function tone(at, length, peak, from, to = from, type = 'sine', attack = 0.008) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(env(at, peak, attack, length)); o.start(at); o.stop(at + length + 0.05);
  }

  const SOUNDS = {
    // a heel on the floor: indoors a firm tap with a little body, outside a soft crunch of sand
    step(t, sand, run) {
      const k = (run ? 1.3 : 1) * (0.85 + Math.random() * 0.3), v = 0.9 + Math.random() * 0.2;
      if (sand) { noise(t, 0.16, 0.09 * k, 'bandpass', 1500 * v, 500 * v, 0.7, 0.02); return; }
      noise(t, 0.06, 0.11 * k, 'lowpass', 1400 * v, 300 * v); tone(t, 0.09, 0.09 * k, 130 * v, 60);
      noise(t + 0.07, 0.1, 0.012 * k, 'bandpass', 900 * v, 700 * v, 2);   // the room answering
    },
    door(t, opening) {
      noise(t, 0.6, 0.11, 'bandpass', opening ? 500 : 1500, opening ? 1800 : 450, 0.9, 0.12);
      tone(t, 0.55, 0.025, opening ? 90 : 130, opening ? 140 : 80, 'sawtooth', 0.1);
      noise(t + 0.55, 0.09, 0.1, 'lowpass', 500, 200); tone(t + 0.55, 0.12, 0.07, 90, 50);
    },
    drawer(t) {
      noise(t, 0.95, 0.06, 'bandpass', 2600, 2200, 3, 0.1); tone(t, 0.95, 0.02, 210, 240, 'sawtooth', 0.1);
      noise(t + 0.96, 0.07, 0.14, 'lowpass', 900, 250); tone(t + 0.96, 0.1, 0.06, 160, 90);
    },
    tap(t) { noise(t, 0.035, 0.12, 'highpass', 2200); tone(t, 0.05, 0.05, 420, 300); },
    scan(t) { for (let i = 0; i < 6; i++) tone(t + i * 0.21, 0.09, 0.05, 1250 + i * 90, 1250 + i * 90, 'triangle'); tone(t + 1.3, 0.22, 0.07, 1900); },
    beep(t) { tone(t, 0.09, 0.06, 1320, 1320, 'triangle'); tone(t + 0.13, 0.12, 0.06, 1760, 1760, 'triangle'); },
    granted(t) { [659, 831, 988, 1319].forEach((f, i) => tone(t + i * 0.11, 0.5, 0.07, f)); },
    refused(t) { for (const at of [0, 0.22]) tone(t + at, 0.17, 0.08, 165, 150, 'square'); },
    pick(t) { [880, 1175, 1760].forEach((f, i) => tone(t + i * 0.07, 0.35, 0.06, f)); },
    click(t) { noise(t, 0.03, 0.2, 'bandpass', 3200, 3200, 2); noise(t + 0.06, 0.03, 0.1, 'bandpass', 1800, 1800, 2); },
  };

  return {
    play(name, ...args) {
      if (!ready()) return false;
      try { SOUNDS[name](ctx.currentTime + 0.01, ...args); played[name] = (played[name] || 0) + 1; return true; } catch (e) { return false; }
    },
    unlock() { ready(); },
    names: Object.keys(SOUNDS),
    played,   // for tests: how often each has sounded
    get muted() { return muted; },
    setMuted(v) { muted = v; try { localStorage.setItem('lab-muted', v ? '1' : '0'); } catch (e) { /* fine */ } if (out) out.gain.value = v ? 0 : 1; },
  };
}
