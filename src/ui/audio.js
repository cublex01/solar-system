// Ambient space soundtrack (generated live with the Web Audio API) and a natural female narrator.
const CHORDS = [
  [110, 164.81, 220, 277.18, 329.63], // A major add9
  [87.31, 130.81, 174.61, 220, 261.63], // F major 7
  [98, 146.83, 196, 246.94, 293.66], // G major 7
  [73.42, 110, 146.83, 220, 277.18], // D major 6
];

// chord sets for the Origins journeys
export const MOODS = {
  science: [[55, 82.41, 123.47, 164.81, 246.94], [58.27, 87.31, 130.81, 174.61, 261.63], [49, 73.42, 110, 146.83, 220], [55, 82.41, 110, 164.81, 329.63]],
  genesis: [[130.81, 196, 261.63, 329.63, 392], [110, 164.81, 220, 277.18, 329.63], [98, 146.83, 196, 246.94, 392], [130.81, 196, 246.94, 329.63, 392]],
  future: [[49, 73.42, 110, 164.81, 220], [43.65, 65.41, 98, 146.83, 196], [51.91, 77.78, 116.54, 155.56, 233.08], [49, 73.42, 98, 146.83, 246.94]],
  hindu: [[73.42, 110, 146.83, 220, 293.66], [73.42, 110, 138.59, 220, 277.18], [65.41, 98, 130.81, 196, 261.63], [73.42, 110, 146.83, 196, 293.66]],
  maori: [[98, 146.83, 196, 293.66, 392], [87.31, 130.81, 174.61, 261.63, 349.23], [110, 164.81, 220, 329.63, 440], [98, 146.83, 196, 246.94, 392]],
  norse: [[55, 82.41, 110, 164.81, 196], [51.91, 77.78, 103.83, 155.56, 207.65], [58.27, 87.31, 116.54, 174.61, 220], [55, 82.41, 110, 146.83, 220]],
  egypt: [[73.42, 110, 146.83, 155.56, 220], [65.41, 98, 130.81, 138.59, 196], [73.42, 110, 146.83, 174.61, 220], [82.41, 123.47, 164.81, 174.61, 246.94]],
  babylon: [[55, 82.41, 110, 130.81, 164.81], [49, 73.42, 98, 123.47, 146.83], [58.27, 87.31, 116.54, 138.59, 174.61], [55, 82.41, 110, 123.47, 164.81]],
  dreaming: [[65.41, 98, 130.81, 196, 261.63], [73.42, 110, 146.83, 220, 293.66], [61.74, 92.5, 123.47, 185, 246.94], [65.41, 98, 130.81, 196, 392]],
  apollo: [[98, 146.83, 196, 246.94, 392], [87.31, 130.81, 174.61, 220, 349.23], [110, 164.81, 220, 277.18, 440], [98, 146.83, 196, 293.66, 392]],
  voyager: [[55, 82.41, 123.47, 164.81, 246.94], [61.74, 92.5, 123.47, 185, 246.94], [49, 73.42, 110, 164.81, 220], [55, 82.41, 110, 164.81, 329.63]],
  cassini: [[65.41, 98, 130.81, 164.81, 261.63], [58.27, 87.31, 116.54, 146.83, 233.08], [73.42, 110, 146.83, 185, 293.66], [65.41, 98, 130.81, 196, 261.63]],
  mars: [[73.42, 110, 146.83, 220, 293.66], [65.41, 98, 130.81, 196, 261.63], [82.41, 123.47, 164.81, 246.94, 329.63], [73.42, 110, 146.83, 196, 293.66]],
  newhorizons: [[55, 82.41, 110, 164.81, 220], [49, 73.42, 98, 146.83, 196], [61.74, 92.5, 123.47, 185, 246.94], [55, 82.41, 110, 164.81, 261.63]],
  jwst: [[110, 164.81, 220, 277.18, 329.63], [98, 146.83, 196, 246.94, 392], [123.47, 185, 246.94, 311.13, 370], [110, 164.81, 220, 329.63, 440]],
  artemis: [[98, 146.83, 196, 246.94, 392], [87.31, 130.81, 174.61, 220, 349.23], [110, 164.81, 220, 277.18, 440], [98, 146.83, 196, 293.66, 392]],
  scale: [[55, 82.41, 110, 164.81, 246.94], [49, 73.42, 110, 146.83, 220], [58.27, 87.31, 116.54, 174.61, 233.08], [55, 82.41, 123.47, 164.81, 220]],
  star: [[55, 82.41, 110, 164.81, 220], [58.27, 87.31, 130.81, 174.61, 233.08], [49, 73.42, 98, 146.83, 196], [55, 82.41, 123.47, 164.81, 246.94]],
  exo: [[110, 164.81, 220, 277.18, 329.63], [98, 146.83, 196, 246.94, 369.99], [87.31, 130.81, 174.61, 233.08, 349.23], [110, 164.81, 220, 293.66, 392]],
  quran: [[73.42, 110, 146.83, 174.61, 220], [73.42, 110, 138.59, 174.61, 220], [65.41, 98, 146.83, 196, 233.08], [73.42, 110, 146.83, 185, 220]],
};

export function createAmbient(opts = {}) {
  const CH = opts.chords || CHORDS;
  let ctx = null, master, oscs = [], timer = null, chordIdx = 0, on = false, ducked = false;
  const level = () => (ducked ? 0.16 : (opts.level || 0.55));

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.Q.value = 0.4;

    // gentle echo
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.62;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    delay.connect(fb).connect(delay);
    lp.connect(master);
    lp.connect(delay);
    delay.connect(wet).connect(master);
    master.connect(ctx.destination);

    // slow filter sweep
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.045;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 380;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();

    // pad voices: two slightly detuned oscillators per chord note
    for (let i = 0; i < 5; i++) {
      for (const detune of [-6, 7]) {
        const o = ctx.createOscillator();
        o.type = i % 2 ? 'sine' : 'triangle';
        o.frequency.value = CH[0][i];
        o.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = 0.07 / (1 + i * 0.25);
        const trem = ctx.createOscillator();
        trem.frequency.value = 0.05 + Math.random() * 0.09;
        const tg = ctx.createGain();
        tg.gain.value = g.gain.value * 0.55;
        trem.connect(tg).connect(g.gain);
        trem.start();
        o.connect(g).connect(lp);
        o.start();
        oscs.push({ o, i });
      }
    }

    // faint deep rumble (brown noise)
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = 0.05;
    noise.connect(ng).connect(master);
    noise.start();
  }

  function nextChord() {
    chordIdx = (chordIdx + 1) % CH.length;
    const c = CH[chordIdx];
    for (const { o, i } of oscs) o.frequency.setTargetAtTime(c[i], ctx.currentTime, 3.5);
  }

  return {
    get on() { return on; },
    next: () => ctx && nextChord(),
    async start() {
      if (!ctx) init();
      await ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(level(), ctx.currentTime, 1.8);
      clearInterval(timer);
      timer = setInterval(nextChord, 14000);
      on = true;
    },
    stop() {
      if (!ctx) return;
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
      clearInterval(timer);
      on = false;
    },
    // lower the music while someone is speaking
    duck(v) {
      ducked = v;
      if (ctx && on) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.4);
    },
  };
}

// The sound of the holy garden: a soft choir of "ah" voices on a bright chord, a high shimmer and running water.
// prime() must be called from a click or key press; then set(level) fades it in and out (0 to 1).
export function holySound() {
  let ctx = null, master = null;
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    const delay = ctx.createDelay(2), fb = ctx.createGain(), wet = ctx.createGain();
    delay.delayTime.value = 0.9; fb.gain.value = 0.5; wet.gain.value = 0.55;
    delay.connect(fb).connect(delay); delay.connect(wet).connect(master);
    master.connect(ctx.destination);
    // the choir: buzzing voices shaped by the formants of an open "ah"
    const voice = ctx.createGain(); voice.gain.value = 1;
    const formants = [[730, 0.5], [1090, 0.28], [2440, 0.12]].map(([f, g]) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 9;
      const gg = ctx.createGain(); gg.gain.value = g; voice.connect(bp).connect(gg); gg.connect(master); gg.connect(delay);
      return bp;
    });
    void formants;
    const NOTES = [130.81, 196, 261.63, 329.63, 392, 523.25]; // C major, open and bright
    for (const f of NOTES) for (const detune of [-8, 0, 9]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = detune;
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 4.6 + Math.random() * 0.8; vg.gain.value = f * 0.004;
      vib.connect(vg).connect(o.frequency); vib.start();
      const g = ctx.createGain(); g.gain.value = 0.012;
      const swell = ctx.createOscillator(), sg = ctx.createGain(); swell.frequency.value = 0.04 + Math.random() * 0.06; sg.gain.value = 0.008;
      swell.connect(sg).connect(g.gain); swell.start();
      o.connect(g).connect(voice); o.start();
    }
    // a high shimmer, like small bells far off
    for (const f of [1046.5, 1318.5, 1568]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.frequency.value = f; g.gain.value = 0; lfo.frequency.value = 0.07 + Math.random() * 0.08; lg.gain.value = 0.006;
      lfo.connect(lg).connect(g.gain); lfo.start(); o.connect(g); g.connect(delay); g.connect(master); o.start();
    }
    // running water: soft noise, filtered and gently moving
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.6;
    const wg = ctx.createGain(); wg.gain.value = 0.035;
    const ripple = ctx.createOscillator(), rg = ctx.createGain(); ripple.frequency.value = 0.3; rg.gain.value = 500;
    ripple.connect(rg).connect(bp.frequency); ripple.start();
    src.connect(bp).connect(wg).connect(master); src.start();
  }
  let level = -1;
  return {
    prime() { try { if (!ctx) init(); ctx.resume(); } catch (e) { ctx = null; } },
    set(v) {
      if (!ctx || Math.abs(v - level) < 0.01) return;
      level = v;
      master.gain.setTargetAtTime(v * 0.6, ctx.currentTime, 0.5);
    },
    stop() { if (ctx) { level = 0; master.gain.setTargetAtTime(0, ctx.currentTime, 0.3); } },
  };
}

// A short whoosh for the wormhole trip: rushing noise that rises into a sweep, then a deep boom as you emerge.
// arrive: seconds until you come out at the other end
export function warpSound(arrive = 4.7) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(0.45, now + arrive * 0.55);
    out.gain.linearRampToValueAtTime(0.0001, now + arrive + 1);
    out.connect(ctx.destination);
    const len = Math.ceil(ctx.sampleRate * (arrive + 1.3));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(160, now);
    bp.frequency.exponentialRampToValueAtTime(2600, now + arrive);
    noise.connect(bp).connect(out);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(38, now);
    o.frequency.exponentialRampToValueAtTime(220, now + arrive);
    const og = ctx.createGain();
    og.gain.value = 0.1;
    o.connect(og).connect(out);
    const b = ctx.createOscillator();
    b.type = 'sine';
    b.frequency.setValueAtTime(95, now + arrive);
    b.frequency.exponentialRampToValueAtTime(30, now + arrive + 1.1);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, now + arrive - 0.1);
    bg.gain.exponentialRampToValueAtTime(0.5, now + arrive + 0.1);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + arrive + 1.2);
    b.connect(bg).connect(ctx.destination);
    noise.start(now);
    o.start(now);
    o.stop(now + arrive + 1);
    b.start(now + arrive - 0.1);
    b.stop(now + arrive + 1.25);
    setTimeout(() => ctx.close().catch(() => {}), (arrive + 2.3) * 1000);
  } catch { /* no audio available */ }
}

// A quick rising swoosh for a fold jump between worlds.
export function jumpSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(0.32, now + 0.45);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    out.connect(ctx.destination);
    const len = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, now);
    bp.frequency.exponentialRampToValueAtTime(4200, now + 1.1);
    noise.connect(bp).connect(out);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, now);
    o.frequency.exponentialRampToValueAtTime(700, now + 1.1);
    const og = ctx.createGain();
    og.gain.value = 0.08;
    o.connect(og).connect(out);
    noise.start(now);
    o.start(now);
    o.stop(now + 1.5);
    setTimeout(() => ctx.close().catch(() => {}), 2500);
  } catch { /* no audio available */ }
}

// Short cinematic sound effects for the Origins scenes: a deep boom, a rising shimmer, a low rumble, a wordless choir.
let _sfx = null;
export function originsSfx(kind) {
  try {
    _sfx = _sfx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = _sfx, now = ctx.currentTime;
    ctx.resume();
    const out = ctx.createGain(); out.connect(ctx.destination);
    const noise = (dur) => { const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; return s; };
    if (kind === 'boom') {
      out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(0.7, now + 0.05); out.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(90, now); o.frequency.exponentialRampToValueAtTime(26, now + 2.6); o.connect(out); o.start(now); o.stop(now + 3.3);
      const n = noise(1.5), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, now); lp.frequency.exponentialRampToValueAtTime(120, now + 1.4); n.connect(lp).connect(out); n.start(now);
    } else if (kind === 'shimmer') {
      out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(0.16, now + 0.8); out.gain.exponentialRampToValueAtTime(0.0001, now + 4.5);
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, now + i * 0.18); g.gain.exponentialRampToValueAtTime(0.5 / (1 + i * 0.4), now + i * 0.18 + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, now + 4.2); o.connect(g).connect(out); o.start(now + i * 0.18); o.stop(now + 4.5); });
    } else if (kind === 'choir') {
      // soft voices singing one long "ah": slightly detuned saw waves through two vowel filters, kept under the narration
      out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(0.2, now + 2.2); out.gain.setValueAtTime(0.2, now + 5); out.gain.exponentialRampToValueAtTime(0.0001, now + 9.5);
      const vowels = [[760, 5, 1], [1180, 7, 0.6], [2700, 9, 0.12]].map(([f, q, v]) => { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = ctx.createGain(); g.gain.value = v; bp.connect(g).connect(out); return bp; });
      const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 5.1; depth.gain.value = 5; lfo.connect(depth); lfo.start(now); lfo.stop(now + 9.6);
      [130.81, 261.63, 329.63, 392, 523.25, 587.33].forEach((f, i) => [-7, 0, 8].forEach((cents) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents + i; depth.connect(o.detune); const g = ctx.createGain(); g.gain.value = 0.2 / (1 + i * 0.25); o.connect(g); vowels.forEach((v) => g.connect(v)); o.start(now + i * 0.12); o.stop(now + 9.6); }));
    } else {
      out.gain.setValueAtTime(0.0001, now); out.gain.exponentialRampToValueAtTime(0.4, now + 1); out.gain.exponentialRampToValueAtTime(0.0001, now + 4);
      const n = noise(4), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; n.connect(lp).connect(out); n.start(now);
    }
  } catch { /* no audio */ }
}

// ---------- narration ----------
// Each world's story is a pre-recorded clip (audio/<id>.mp3) spoken by a natural neural female voice, so it starts
// instantly, plays smoothly and works offline. If a clip is missing, the best female English voice installed in the
// browser reads the same text instead.

// the exact text that is recorded (tools/make-narration.html) and read as a fallback
export const narrationText = (d) => `${d.name}. ${d.tagline}. ${d.about} ${d.fact}`;

const FEMALE = /aria|jenny|sonia|libby|maisie|natasha|clara|michelle|ava|emma|olivia|amy|joanna|salli|kimberly|ivy|samantha|allison|serena|karen|moira|tessa|fiona|victoria|susan|hazel|zira|heather|catherine|linda|jane|female|nova|eva|sara|nancy|elsa|kate|stephanie|siri/i;
const MALE = /\b(david|mark|george|guy|ryan|alex|daniel|fred|james|thomas|ralph|oliver|eric|brian|davis|jason|tony|christopher|roger|steffan|liam|andrew|brandon|bruce|junior|rishi|aaron|arthur|gordon|lee|male)\b/i;

function scoreVoice(v) {
  if (!/^en/i.test(v.lang)) return -1000;
  const n = v.name;
  let s = 0;
  if (/en[-_]US/i.test(v.lang)) s += 4;
  else if (/en[-_]GB/i.test(v.lang)) s += 3;
  else if (/en[-_](AU|CA|IE|IN)/i.test(v.lang)) s += 1;
  if (/natural|neural|premium|enhanced|online/i.test(n)) s += 40;
  if (/google/i.test(n)) s += 12;
  if (/female/i.test(n)) s += 30;
  else if (FEMALE.test(n)) s += 25;
  if (MALE.test(n) && !/female/i.test(n)) s -= 70;
  if (v.localService === false) s += 3;
  if (/espeak|compact|novelty|whisper|bad|good news|bells|cellos|organ|trinoids|zarvox|boing|bubbles/i.test(n)) s -= 80;
  return s;
}

// speak units out loud instead of letting a voice mumble symbols
function speakable(t) {
  return t
    .replace(/&amp;/g, 'and')
    .replace(/(\d)\s?°\s?C\b/g, '$1 degrees Celsius')
    .replace(/(\d)\s?°/g, '$1 degrees')
    .replace(/−/g, 'minus ')
    .replace(/(\d)\s?km\/s/g, '$1 kilometres per second')
    .replace(/(\d)\s?km\b/g, '$1 kilometres')
    .replace(/(\d)\s?AU\b/g, '$1 astronomical units')
    .replace(/(\d)×/g, '$1 times')
    .replace(/(\d+)\s?–\s?(\d+)/g, '$1 to $2')
    .replace(/\bISS\b/g, 'the I S S')
    .replace(/\bJWST\b/g, 'J W S T')
    .replace(/\bRTG\b/g, 'R T G')
    .replace(/\s+/g, ' ')
    .trim();
}
export const sentences = (t) => speakable(t).split(/(?<=[.!?])\s+/).filter(Boolean);

let _token = 0;
let _audio = null;
let _voice = null;
let _voices = null;

function bestVoice() {
  if (typeof speechSynthesis === 'undefined') return Promise.resolve(null);
  if (_voices) return _voices;
  _voices = new Promise((resolve) => {
    const pick = () => {
      const list = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)).sort((a, b) => scoreVoice(b) - scoreVoice(a));
      if (!list.length) return false;
      _voice = list[0];
      resolve(_voice);
      return true;
    };
    if (pick()) return;
    speechSynthesis.addEventListener('voiceschanged', () => pick(), { once: true });
    setTimeout(() => { if (!_voice) { pick() || resolve(null); } }, 2500);
  });
  return _voices;
}

export const narrator = {
  supported: true,
  onSpeaking: null,
  muted: false,
  // mute without stopping, so timing carries on and unmuting picks up where the voice is
  setMuted(v) { this.muted = v; if (_audio) _audio.muted = v; },

  // speak a body's story: the recorded clip if there is one, otherwise the device voice
  async speakBody(def, onend) {
    this.stop();
    const me = _token;
    const done = () => { this.onSpeaking && this.onSpeaking(false); onend && onend(); };
    this.onSpeaking && this.onSpeaking(true);
    const text = narrationText(def);

    const played = await new Promise((resolve) => {
      const a = new Audio(`audio/${def.id}.mp3`);
      _audio = a;
      a.preload = 'auto';
      a.muted = this.muted;
      a.onended = () => resolve('ended');
      a.onerror = () => resolve('missing');
      a.play().catch(() => resolve('missing'));
    });
    if (me !== _token) return;
    if (played === 'ended') { _audio = null; done(); return; }
    _audio = null;
    this._speakDevice(sentences(text), me, done);
  },

  // speak arbitrary text (used for short messages)
  speak(text, onend) {
    this.stop();
    const me = _token;
    this.onSpeaking && this.onSpeaking(true);
    this._speakDevice(sentences(text), me, () => { this.onSpeaking && this.onSpeaking(false); onend && onend(); });
  },

  async _speakDevice(parts, me, done) {
    if (typeof speechSynthesis === 'undefined') { setTimeout(done, 600); return; }
    await bestVoice();
    if (me !== _token) return;
    speechSynthesis.cancel();
    let i = 0;
    const next = () => {
      if (me !== _token) return;
      if (i >= parts.length) { done(); return; }
      const u = new SpeechSynthesisUtterance(parts[i++]);
      if (_voice) { u.voice = _voice; u.lang = _voice.lang; }
      u.volume = this.muted ? 0 : 1;
      u.rate = 0.93;
      u.pitch = 1.04;
      u.onend = () => setTimeout(next, 170);
      u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') return; next(); };
      speechSynthesis.speak(u);
    };
    setTimeout(next, 80);
  },

  pause() { if (_audio) _audio.pause(); else if (typeof speechSynthesis !== 'undefined') speechSynthesis.pause(); },
  resume() { if (_audio) _audio.play().catch(() => {}); else if (typeof speechSynthesis !== 'undefined') speechSynthesis.resume(); },

  stop() {
    _token++;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    if (_audio) { _audio.onended = null; _audio.onerror = null; try { _audio.pause(); } catch { /* ignore */ } _audio = null; }
    this.onSpeaking && this.onSpeaking(false);
  },
};
