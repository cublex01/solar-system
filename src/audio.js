// Ambient space soundtrack, generated live with the Web Audio API (no audio files), plus read-aloud narration.
const CHORDS = [
  [110, 164.81, 220, 277.18, 329.63], // A major add9
  [87.31, 130.81, 174.61, 220, 261.63], // F major 7
  [98, 146.83, 196, 246.94, 293.66], // G major 7
  [73.42, 110, 146.83, 220, 277.18], // D major 6
];

export function createAmbient() {
  let ctx = null, master, oscs = [], timer = null, chordIdx = 0, on = false;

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
        o.frequency.value = CHORDS[0][i];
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
    chordIdx = (chordIdx + 1) % CHORDS.length;
    const c = CHORDS[chordIdx];
    for (const { o, i } of oscs) o.frequency.setTargetAtTime(c[i], ctx.currentTime, 3.5);
  }

  return {
    get on() { return on; },
    async start() {
      if (!ctx) init();
      await ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.55, ctx.currentTime, 1.8);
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
  };
}

// ---------- narration ----------
export const narrator = {
  supported: typeof speechSynthesis !== 'undefined',
  speak(text, onend) {
    if (!this.supported) { onend && setTimeout(onend, 600); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.97;
    u.pitch = 1;
    const v = speechSynthesis.getVoices().find((x) => /en[-_](US|GB)/i.test(x.lang));
    if (v) u.voice = v;
    let done = false;
    const fin = () => { if (!done) { done = true; onend && onend(); } };
    u.onend = fin;
    u.onerror = fin;
    speechSynthesis.speak(u);
  },
  stop() { if (this.supported) speechSynthesis.cancel(); },
};
