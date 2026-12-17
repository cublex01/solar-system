// The sounds of the walk-in lab: footsteps, sliding doors, the ID drawer, the officer's scanner, the wormholes and the
// ship. Most are recordings by Kenney (kenney.nl, CC0) in sounds/lab/; the rest, and any recording that has not loaded
// yet, are made on the spot with the Web Audio API. One button mutes them all, and the choice is remembered.
export function createSounds(given = null) {
  let ctx = given, out = null, hiss = null;
  const played = {};
  let muted = false;
  // the recordings, fetched once the first sound is wanted
  const clips = {}, last = {};
  const FILES = 'step1 step2 step3 step4 door-open door-close latch wear1 wear2 tap switch beep granted refused pick emote scan ding thud thruster pull warp boom'.split(' ');
  function fetchClips() {
    for (const name of FILES) fetch(`sounds/lab/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((b) => { clips[name] = b; }).catch(() => { /* the made sound plays instead */ });
  }
  function clip(at, name, gain, rate = 1) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = clips[name]; src.playbackRate.value = rate; g.gain.value = gain;
    src.connect(g).connect(out); src.start(at);
  }
  const vary = () => 0.93 + Math.random() * 0.14;
  // for each sound: what to play instead once its recording is here. `gap` keeps long ones from piling up
  const RECORDED = {
    step: (sand, run) => (sand ? null : [[`step${1 + Math.floor(Math.random() * 4)}`, run ? 0.42 : 0.3, vary()]]),
    door: (opening) => [[opening ? 'door-open' : 'door-close', 0.4]],
    drawer: () => [['latch', 0.45, 1, 0], ['latch', 0.4, 0.85, 0.95]],
    tap: () => [['tap', 0.35]], click: () => [['switch', 0.5]], beep: () => [['beep', 0.3]],
    granted: () => [['granted', 0.4]], refused: () => [['refused', 0.35]], pick: () => [['pick', 0.38]],
    emote: () => [['emote', 0.3]], wear: () => [[Math.random() < 0.5 ? 'wear1' : 'wear2', 0.5]],
    scan: () => [['scan', 0.22]], ding: (bull) => [['ding', 0.4, bull ? 1.3 : 1]],
    thud: (soft) => (soft ? [['step1', 0.16, 0.6]] : [['thud', 0.55]]),
    rumble: (k) => [['thruster', 0.12 + 0.28 * k, 1, 0, 1.0]],
    wind: (k) => [['pull', 0.08 + 0.3 * k, 0.75 + 0.5 * k, 0, 0.55]],
    warp: () => [['warp', 0.55], ['boom', 0.45, 1, 0.5]],
    carOpen: () => [['latch', 0.6, 0.9]], carClose: () => [['thud', 0.5, 1.7], ['ding', 0.22, 0.55], ['latch', 0.4, 0.75, 0.03]],
  };
  try { muted = !given && localStorage.getItem('lab-muted') === '1'; } catch (e) { /* fine */ }

  function ready() {
    if (muted) return false;
    try {
      if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC(); }
      if (!given && ctx.state !== 'running') { ctx.resume(); if (ctx.state !== 'running') return false; }   // never let sounds queue up
      if (!out) {
        out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
        if (!given) fetchClips();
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
    emote(t) { [523, 784].forEach((f, i) => tone(t + i * 0.08, 0.2, 0.04, f)); },
    wear(t) { noise(t, 0.3, 0.07, 'bandpass', 1200, 700, 0.8, 0.05); },
    carOpen(t) { noise(t, 0.05, 0.16, 'bandpass', 2400, 1600, 2); noise(t + 0.08, 0.4, 0.04, 'bandpass', 700, 1100, 3, 0.08); },
    carClose(t) { noise(t, 0.16, 0.3, 'lowpass', 900, 160, 0.7, 0.003); tone(t, 0.2, 0.16, 120, 48, 'sine', 0.003); },
    carStart(t) { for (let i = 0; i < 4; i++) { noise(t + i * 0.13, 0.1, 0.07, 'bandpass', 600, 300, 1.5, 0.01); tone(t + i * 0.13, 0.11, 0.06, 95, 70, 'sawtooth', 0.01); } },
    warp(t) { noise(t, 0.9, 0.16, 'bandpass', 300, 2400, 0.9, 0.3); tone(t + 0.5, 0.7, 0.1, 110, 35, 'sine', 0.05); },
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
    shutter(t) { noise(t, 0.025, 0.2, 'highpass', 3000); noise(t + 0.09, 0.04, 0.16, 'highpass', 1600); },
    tap(t) { noise(t, 0.035, 0.12, 'highpass', 2200); tone(t, 0.05, 0.05, 420, 300); },
    scan(t) { for (let i = 0; i < 6; i++) tone(t + i * 0.21, 0.09, 0.05, 1250 + i * 90, 1250 + i * 90, 'triangle'); tone(t + 1.3, 0.22, 0.07, 1900); },
    beep(t) { tone(t, 0.09, 0.06, 1320, 1320, 'triangle'); tone(t + 0.13, 0.12, 0.06, 1760, 1760, 'triangle'); },
    granted(t) { [659, 831, 988, 1319].forEach((f, i) => tone(t + i * 0.11, 0.5, 0.07, f)); },
    refused(t) { for (const at of [0, 0.22]) tone(t + at, 0.17, 0.08, 165, 150, 'square'); },
    pick(t) { [880, 1175, 1760].forEach((f, i) => tone(t + i * 0.07, 0.35, 0.06, f)); },
    // the range: a crack with a thump under it, a plate ringing, and a magazine going home
    shot(t, small) { noise(t, small ? 0.13 : 0.18, small ? 0.22 : 0.28, 'lowpass', small ? 5200 : 3800, 300, 0.7, 0.002); tone(t, 0.1, 0.12, small ? 240 : 160, 45, 'triangle', 0.002); noise(t + 0.09, 0.22, 0.03, 'bandpass', 900, 400, 1, 0.02); },
    ding(t, bull) { tone(t, 0.35, 0.07, bull ? 1900 : 1450, bull ? 1880 : 1430, 'triangle', 0.003); tone(t, 0.25, 0.035, bull ? 2850 : 2170, bull ? 2830 : 2150, 'sine', 0.003); },
    reload(t) { noise(t, 0.05, 0.14, 'bandpass', 2400, 1800, 2); noise(t + 0.7, 0.07, 0.16, 'bandpass', 1500, 900, 2); noise(t + 1.3, 0.05, 0.18, 'bandpass', 3000, 2600, 3); },
    // on the Moon there is no air: you only hear what comes up through your own suit, and the radio
    thud(t, soft) { tone(t, 0.14, soft ? 0.05 : 0.11, 90, 45, 'sine', 0.004); noise(t, 0.08, soft ? 0.015 : 0.04, 'lowpass', 300, 120); },
    // your own breathing inside the helmet: air drawn in, a pause, and let out again
    breath(t, hard) {
      const k = hard ? 1.5 : 1, inT = hard ? 0.8 : 1.3, outT = hard ? 1 : 1.7;
      noise(t, inT, 0.028 * k, 'bandpass', 750, 1500, 1.1, inT * 0.55); noise(t + inT + 0.15, outT, 0.022 * k, 'bandpass', 1050, 420, 0.9, outT * 0.3);
    },
    radio(t) { noise(t, 0.09, 0.04, 'bandpass', 2000, 2000, 1); tone(t + 0.1, 0.12, 0.05, 1250); tone(t + 0.24, 0.14, 0.05, 1660); },
    rumble(t, k) { noise(t, 0.6, 0.06 + 0.2 * k, 'lowpass', 120, 55); tone(t, 0.45, 0.03 + 0.06 * k, 48, 33, 'sine', 0.05); },
    wind(t, k) { noise(t, 0.55, 0.015 + 0.075 * k, 'bandpass', 260 + 500 * k, 420 + 900 * k, 0.9); },
    click(t) { noise(t, 0.03, 0.2, 'bandpass', 3200, 3200, 2); noise(t + 0.06, 0.03, 0.1, 'bandpass', 1800, 1800, 2); },
  };

  return {
    play(name, ...args) {
      if (!ready()) return false;
      try {
        const t = ctx.currentTime + 0.01, parts = RECORDED[name]?.(...args);
        if (parts && parts.every((p) => clips[p[0]])) {
          for (const [id, gain, rate = 1, wait = 0, gap = 0] of parts) {
            if (gap && t - (last[id] ?? -9) < gap) continue;
            last[id] = t; clip(t + wait, id, gain, rate);
          }
        } else SOUNDS[name](t, ...args);
        played[name] = (played[name] || 0) + 1; return true; } catch (e) { return false; }
    },
    unlock() { ready(); },
    names: Object.keys(SOUNDS),
    loaded: () => Object.keys(clips).length,
    played,   // for tests: how often each has sounded
    get muted() { return muted; },
    setMuted(v) { muted = v; try { localStorage.setItem('lab-muted', v ? '1' : '0'); } catch (e) { /* fine */ } if (out) out.gain.value = v ? 0 : 1; },
  };
}
