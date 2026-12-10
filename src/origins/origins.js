// Origins: a cinematic player for three accounts of how it all began (science, Genesis, the Quran).
// It renders into its own canvas, so the main solar-system scene is left untouched underneath.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { JOURNEYS } from '../data/origins-data.js';
import { SCENE_BUILDERS } from './scenes/science-genesis-quran.js';
import './scenes/genesis-day-six.js';
import './scenes/earth-future.js';
import './scenes/creation-hindu-maori-norse.js';
import './scenes/creation-egypt-babylon-dreaming.js';
import './scenes/missions-apollo-voyager-cassini.js';
import './scenes/missions-mars-pluto-webb-artemis.js';
import './scenes/powers-of-ten.js';
import './scenes/life-of-a-star.js';
import './scenes/exoplanets.js';
import { disposeScene, sstep, preloadPhotos } from './kit.js';
import { createAmbient, MOODS, originsSfx, narrator } from '../ui/audio.js';

const DUR = 28; // seconds per chapter (a chapter also waits for its narration to finish)
const RESTART_AFTER = 4; // Back restarts a chapter that has played longer than this; sooner, it goes to the one before
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NEUTRAL = 'People understand the beginning in different ways, and many hold more than one view. Each story here is told on its own terms.';

export function initOrigins(api) {
  const root = document.getElementById('origins');
  if (!root) return;
  let ren = null, comp = null, rpass = null, bloom = null, cam = null, scene = null, upd = null;
  let J = null, idx = 0, t = 0, paused = false, open = false, raf = 0, last = 0, leaving = null, narrDone = true;
  let sceneVeil = 0, music = null, mainWasOn = false, titleTimer = 0, speakTimer = 0, ended = false, capParts = [];
  let prevSpeaking = null;
  let pr = 0, prMax = 1.6, prCap = 1.6, dtS = 0.016, rate = 1, warm = 0, perfAcc = 0, perfN = 0;
  let muted = false, needVoice = false; // needVoice: narration still to start once playing resumes

  root.innerHTML = `
    <canvas id="oCanvas"></canvas>
    <div id="oVeil" class="o-veil"></div>
    <div class="o-bar top"><span id="oJourney" class="o-journey"></span><span id="oWhen" class="o-when"></span><button id="oClose" class="o-x" aria-label="Close Origins" title="Close (Esc)">×</button></div>
    <div id="oTitle" class="o-title"></div>
    <div class="o-bar bot">
      <div id="oScale" class="o-scale"></div>
      <p id="oCap" class="o-cap" aria-live="polite"></p>
      <div class="o-ctl">
        <button id="oPrev" aria-label="Back" title="Back: restart this chapter, press again for the one before (←)">‹</button>
        <button id="oPlay" aria-label="Pause" title="Pause / play (Space)"></button>
        <button id="oNext" aria-label="Next chapter" title="Next (→)">›</button>
        <div id="oSegs" class="o-segs"></div>
        <button id="oMute" class="o-mute" aria-label="Mute the narrator" aria-pressed="false" title="Mute the narrator (M)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path class="w" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path class="x" d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
      </div>
    </div>
    <div id="oMenu" class="o-menu hidden"></div>
    <div id="oEnd" class="o-end hidden"></div>`;
  const $ = (s) => root.querySelector(s);
  const scaleEl = $('#oScale'), canvas = $('#oCanvas'), veilEl = $('#oVeil'), titleEl = $('#oTitle'), capEl = $('#oCap'), segs = $('#oSegs'), menu = $('#oMenu'), endEl = $('#oEnd');

  // ---------- renderer ----------
  function ensureRenderer() {
    if (ren) return;
    ren = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    ren.toneMapping = THREE.ACESFilmicToneMapping;
    ren.toneMappingExposure = 1.05;
    cam = new THREE.PerspectiveCamera(50, 1, 0.1, 2400);
    scene = new THREE.Scene();
    rpass = new RenderPass(scene, cam);
    comp = new EffectComposer(ren, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.7, 0.65, 0.9);
    comp.addPass(rpass); comp.addPass(bloom); comp.addPass(new OutputPass());
    resize();
  }
  function resize() {
    if (!ren) return;
    const w = innerWidth, h = innerHeight;
    prMax = Math.min(devicePixelRatio || 1, prCap); pr = Math.min(pr || prMax, prMax);
    ren.setPixelRatio(pr); ren.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  // ---------- chapters ----------
  const ch = () => J.chapters[idx];
  function sfx(kind) { if (open && !paused) originsSfx(kind); }
  function speak() { speakTimer = 0; needVoice = false; narrDone = false; narrator.speakBody(ch(), () => { narrDone = true; }); }
  function cancelSpeak() { clearTimeout(speakTimer); speakTimer = 0; needVoice = false; }
  function loadChapter(i) {
    idx = i; t = 0; ended = false; leaving = null; narrDone = false;
    clearTimeout(titleTimer); cancelSpeak();
    narrator.stop();
    if (scene) disposeScene(scene);
    scene = new THREE.Scene();
    rpass.scene = scene;
    cam.fov = cam.aspect < 1 ? 68 : 50; cam.near = 0.1; cam.far = 2400; cam.up.set(0, 1, 0); cam.position.set(0, 2, 10); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    bloom.strength = 0.7; bloom.threshold = 0.9;
    const c = ch();
    scaleEl.textContent = '';
    warm = 3; // a few frames to compile shaders and upload geometry while the screen is still black
    try { upd = SCENE_BUILDERS[c.scene]({ scene, camera: cam, bloom, sfx, veil: (v) => { sceneVeil = Math.max(sceneVeil, v); }, label: (txt) => { if (scaleEl.textContent !== txt) scaleEl.textContent = txt; } }); }
    catch (e) { console.error('Origins scene failed', c.scene, e); upd = null; }
    try { ren.compile(scene, cam); } catch { /* compile is only a warm-up */ }
    // chrome
    $('#oJourney').textContent = J.name;
    $('#oWhen').textContent = c.tagline;
    titleEl.innerHTML = `<small>${esc(J.title)} · ${i + 1} of ${J.chapters.length}</small><h2>${esc(c.name)}</h2><p>${esc(c.tagline)}</p>`;
    titleEl.classList.remove('show'); void titleEl.offsetWidth;
    titleTimer = setTimeout(() => titleEl.classList.add('show'), 700);
    setTimeout(() => titleEl.classList.remove('show'), 700 + 5200);
    capParts = c.about.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) || [c.about];
    capEl.textContent = '';
    renderSegs();
    if (music && i > 0) music.next();
    if (paused) { t = 2; needVoice = true; } // jumped while paused: show the opening frame and caption, speak on play
    else speakTimer = setTimeout(speak, 1900);
  }
  function renderSegs(at = idx) {
    segs.innerHTML = J.chapters.map((c, i) => `<button class="o-seg${i < at ? ' done' : ''}${i === at ? ' cur' : ''}" data-i="${i}" title="${i + 1}. ${esc(c.name)}"><i></i>${c.short ? `<em>${esc(c.short)}</em>` : ''}</button>`).join('');
  }
  // every press counts: while paused it jumps at once; during a fade it simply changes where the fade is heading
  function go(i) {
    if (!J || menuMode || ended) return;
    if (i < 0) i = 0;
    if (i >= J.chapters.length) return finish();
    if (paused) return loadChapter(i);
    if (leaving) leaving.to = i;
    else { leaving = { to: i, k: 0 }; cancelSpeak(); narrator.stop(); }
    renderSegs(i); // the progress line moves straight away
  }
  // first press restarts this chapter; press again (or press early) to go back one, down to the first
  function stepBack() { go(leaving ? leaving.to - 1 : t > RESTART_AFTER ? idx : idx - 1); }
  function stepNext() { go((leaving ? leaving.to : idx) + 1); }
  function finish() {
    ended = true; leaving = null; narrator.stop(); cancelSpeak();
    const others = Object.values(JOURNEYS).filter((j) => j.id !== J.id && j.group === J.group);
    endEl.innerHTML = `<div class="o-end-card"><small>${esc(J.title)}</small><h2>${J.id === 'science' ? 'And here we are.' : J.id === 'future' ? 'The long view.' : 'The story continues.'}</h2>
      <p>${esc(J.id === 'future' ? 'These are scientific projections. The further ahead they look, the less certain they are.' : NEUTRAL)}</p>
      <div class="o-end-btns"><button class="o-btn primary" data-do="earth">Back to Earth today</button><button class="o-btn" data-do="replay">Play again</button><button class="o-btn" data-do="menu">Another story</button></div>
      <div class="o-end-more">${others.map((j) => `<button data-j="${j.id}" style="--c:${j.color}"><i></i>${esc(j.name)}</button>`).join('')}</div></div>`;
    endEl.classList.remove('hidden');
  }

  // ---------- loop ----------
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (ren && (innerWidth !== canvas.clientWidth || innerHeight !== canvas.clientHeight)) resize();
    const raw = Math.min((now - last) / 1000, 0.1); last = now;
    dtS += (raw - dtS) * 0.2; // low-pass the frame time so a single slow frame never shows as a jump
    let dt = Math.min(dtS, 0.05);
    if (!open || !J || !scene) return;
    if (warm > 0) { warm--; dt = 0; }
    // pause and play ease the motion to a stop and back up instead of freezing it in one frame
    rate += ((paused || ended ? 0 : 1) - rate) * Math.min(1, dt * 5);
    if (rate < 0.002 && (paused || ended)) rate = 0;
    if (!ended) t += dt * rate;
    if (!paused && !ended) {
      if (leaving) { leaving.k += dt / 0.8; if (leaving.k >= 1) loadChapter(leaving.to); }
      else if (t >= DUR && narrDone) go(idx + 1);
      else if (t > DUR + 30) go(idx + 1);
    }
    sceneVeil = 0;
    const p = Math.min(t / DUR, 1);
    if (upd) { try { upd(p, t, dt * rate); } catch (e) { console.error('Origins update', e); upd = null; } }
    const fadeIn = menuMode ? 0 : 1 - sstep(0, 1.3, t), fadeOut = menuMode ? 0 : leaving ? leaving.k : ended ? 0.92 : 0;
    veilEl.style.opacity = Math.max(menuMode ? 0.35 : sceneVeil, fadeIn, fadeOut).toFixed(3);
    // captions follow the narration
    if (capParts.length && !menuMode && !ended) {
      const total = capParts.reduce((a, s) => a + s.length, 0);
      const x = (t - 2) / (DUR - 4) * total;
      let acc = 0, k = 0;
      for (; k < capParts.length - 1; k++) { acc += capParts[k].length; if (x < acc) break; }
      const txt = t < 1.8 ? '' : capParts[k];
      if (capEl.dataset.k !== String(k) + (t < 1.8 ? 'x' : '')) { capEl.dataset.k = String(k) + (t < 1.8 ? 'x' : ''); capEl.textContent = txt; capEl.classList.remove('in'); void capEl.offsetWidth; capEl.classList.add('in'); }
    }
    const cur = segs.querySelector('.cur i');
    if (cur) cur.style.width = leaving ? '0%' : (Math.min(t / DUR, 1) * 100).toFixed(1) + '%';
    comp.render();
    // adaptive resolution: trade pixels for a steady frame rate on slower machines
    perfAcc += raw; perfN++;
    if (perfN >= (perfAcc / perfN > 0.07 ? 8 : 60)) {
      const avg = perfAcc / perfN;
      if (avg > 0.034 && pr > 0.7) { pr = Math.max(0.7, pr - 0.2); resize(); }
      else if (avg < 0.019 && pr < prMax) { pr = Math.min(prMax, pr + 0.1); resize(); }
      perfAcc = 0; perfN = 0;
    }
  }

  // ---------- open / close ----------
  function begin() {
    if (open || (api.planetariumOpen && api.planetariumOpen())) return;
    ensureRenderer();
    preloadPhotos();
    open = true;
    api.hold = true;
    root.classList.remove('hidden');
    document.body.classList.add('in-origins');
    mainWasOn = !!(api.ambient && api.ambient.on);
    if (mainWasOn) api.ambient.stop();
    prevSpeaking = narrator.onSpeaking;
    narrator.onSpeaking = (v) => { music && music.duck(v); };
    narrator.setMuted(muted);
    last = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function start(jid, i = 0) {
    begin();
    menuMode = false;
    J = JOURNEYS[jid];
    menu.classList.add('hidden'); endEl.classList.add('hidden');
    root.classList.add('playing');
    if (music) music.stop();
    music = createAmbient({ chords: MOODS[jid], level: 0.5 });
    music.start().catch(() => {});
    paused = false; updatePlayBtn();
    loadChapter(i);
  }
  function close() {
    if (!open) return;
    open = false; paused = false;
    cancelAnimationFrame(raf);
    cancelSpeak(); clearTimeout(titleTimer);
    narrator.stop(); narrator.onSpeaking = prevSpeaking; narrator.setMuted(false); // muting belongs to Origins only
    if (music) { music.stop(); music = null; }
    if (scene) { disposeScene(scene); }
    root.classList.add('hidden'); root.classList.remove('playing');
    document.body.classList.remove('in-origins');
    api.hold = false;
    if (mainWasOn && api.ambient) api.ambient.start().catch(() => {});
    endEl.classList.add('hidden'); menu.classList.add('hidden');
  }
  function showMenu() {
    begin(); inSub = false;
    root.classList.remove('playing');
    if (music) { music.stop(); music = null; }
    narrator.stop(); cancelSpeak();
    endEl.classList.add('hidden');
    paused = true;
    const card = (j) => `<article class="o-card" style="--c:${j.color}"><div class="o-card-art ${j.id}"></div><div class="o-card-body"><small>${esc(j.title)}</small><h3>${esc(j.name)}</h3><p>${esc(j.blurb)}</p><button class="o-btn primary" data-j="${j.id}">Begin</button></div></article>`;
    const moreCard = `<article class="o-card" style="--c:#c9a8ff"><div class="o-card-art more"></div><div class="o-card-body"><small>Other traditions</small><h3>More creation stories</h3><p>How the world began in Hindu, Māori, Norse, Egyptian, Babylonian and Aboriginal Australian tradition.</p><button class="o-btn primary" data-more="more">Explore</button></div></article>`;
    const missionsCard = `<article class="o-card" style="--c:#9ad0ff"><div class="o-card-art missions"></div><div class="o-card-body"><small>Exploration</small><h3>Space missions</h3><p>Apollo 11, Voyager, Cassini, the Mars rovers, New Horizons, James Webb and Artemis, as narrated journeys. Schematic, not to scale.</p><button class="o-btn primary" data-more="missions">Explore</button></div></article>`;
    menu.innerHTML = `<div class="o-menu-in"><button class="o-x" data-do="close" aria-label="Close">×</button><small class="o-kicker">Origins</small><h2>How did it all begin?</h2>
      <p class="o-lead">Travel back to the beginning of the Earth, as told by science and by two scriptures, or forward to where it is headed. Each chapter is about thirty seconds, with a spoken narration.</p>
      <div class="o-cards">${Object.values(JOURNEYS).filter((j) => !j.group).map(card).join('')}${moreCard}${missionsCard}</div>
      <p class="o-note">${esc(NEUTRAL)} In the Quran’s account, Adam and the angels are shown only as light, following Islamic practice.</p></div>`;
    menu.classList.remove('hidden');
    paused = true;
    menuMode = true;
    // a calm drifting cosmos behind the menu
    if (scene) disposeScene(scene);
    scene = new THREE.Scene(); rpass.scene = scene;
    cam.fov = 50; cam.up.set(0, 1, 0);
    const bgScene = SCENE_BUILDERS.firststars({ scene, camera: cam, sfx: () => {}, veil: () => {} });
    let tt = 0;
    upd = () => { tt += 0.016; bgScene(0.3 + Math.sin(tt * 0.04) * 0.08, tt); };
    ended = false; leaving = null; capEl.textContent = ''; titleEl.classList.remove('show');
    if (!J) J = JOURNEYS.science;
  }
  function showMore(group = 'more') {
    if (!open || root.classList.contains('playing') || !menuMode) showMenu();
    const card = (j) => `<article class="o-card" style="--c:${j.color}"><div class="o-card-art ${j.id}"></div><div class="o-card-body"><small>${esc(j.title)}</small><h3>${esc(j.name)}</h3><p>${esc(j.blurb)}</p><button class="o-btn primary" data-j="${j.id}">Begin</button></div></article>`;
    menu.innerHTML = `<div class="o-menu-in"><button class="o-x" data-do="close" aria-label="Close">×</button><small class="o-kicker">${group === 'missions' ? 'Space missions' : 'More creation stories'}</small><h2>${group === 'missions' ? 'Missions that changed what we know' : 'Other traditions'}</h2>
      <p class="o-lead">${group === 'missions' ? 'Seven real missions, told in short narrated chapters. The facts are real; the paths and sizes are schematic, not to scale.' : 'Short retellings from other traditions. Each is told as that tradition tells it, drawn from its own texts and storytellers, with gods and ancestors shown only as light and symbols.'}</p>
      <div class="o-cards three">${Object.values(JOURNEYS).filter((j) => j.group === group).map(card).join('')}</div>
      <p class="o-note"><button class="o-btn" data-do="back">← All stories</button></p></div>`;
    root.classList.remove('playing'); endEl.classList.add('hidden'); menu.classList.remove('hidden');
    paused = true; menuMode = true; inSub = true;
  }
  let menuMode = false, inSub = false;

  // ---------- controls ----------
  function updatePlayBtn() { const b = $('#oPlay'); b.classList.toggle('paused', paused); b.setAttribute('aria-label', paused ? 'Play' : 'Pause'); }
  function togglePause() {
    if (!J || menuMode || ended) return;
    paused = !paused;
    if (paused) {
      if (leaving) loadChapter(leaving.to); // paused during a fade: finish the jump
      else if (speakTimer) { clearTimeout(speakTimer); speakTimer = 0; needVoice = true; }
      else narrator.pause();
    } else if (needVoice) { needVoice = false; speakTimer = setTimeout(speak, 500); }
    else narrator.resume();
    updatePlayBtn();
  }
  function toggleMute() {
    muted = !muted;
    narrator.setMuted(muted); // only the narrator: it carries on silently, so unmuting is still in step
    const b = $('#oMute'); b.classList.toggle('muted', muted); b.setAttribute('aria-pressed', String(muted));
    b.title = muted ? 'Narrator is muted: press to unmute (M)' : 'Mute the narrator (M)';
  }
  $('#oMute').onclick = toggleMute;
  $('#oPlay').onclick = togglePause;
  $('#oPrev').onclick = stepBack;
  $('#oNext').onclick = stepNext;
  // × and Esc step back: from a journey to the menu you came from, and from the menu out of Origins
  function back() {
    if (root.classList.contains('playing') && !menuMode) { (J && J.group) ? showMore(J.group) : showMenu(); }
    else if (inSub) showMenu();
    else close();
  }
  $('#oClose').onclick = back;
  segs.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) go(Number(b.dataset.i)); });
  root.addEventListener('click', (e) => {
    const mb = e.target.closest('[data-more]'); if (mb) return showMore(mb.dataset.more);
    const j = e.target.closest('[data-j]');
    if (j) { menuMode = false; inSub = false; return start(j.dataset.j); }
    const d = e.target.closest('[data-do]');
    if (!d) return;
    if (d.dataset.do === 'earth') close();
    if (d.dataset.do === 'close') back();
    if (d.dataset.do === 'replay') { menuMode = false; start(J.id); }
    if (d.dataset.do === 'menu') (J && J.group ? showMore(J.group) : showMenu());
    if (d.dataset.do === 'back') showMenu();
  });
  addEventListener('keydown', (e) => {
    if (!open || e.target.closest?.('#codepanel') || (e.key.toLowerCase() === 'x' && document.getElementById('codepanel'))) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { back(); e.preventDefault(); }
    else if (e.key === ' ') { e.preventDefault(); togglePause(); }
    else if (e.key === 'ArrowRight') stepNext();
    else if (e.key === 'ArrowLeft') stepBack();
    else if (e.key === 'm' || e.key === 'M') toggleMute();
  }, true);

  api.openOrigins = (jid, chapter = 0) => {
    if (api.getFocus && api.getFocus() !== api.byId.earth && api.focusOn) api.focusOn(api.byId.earth);
    menuMode = !jid;
    if (jid && JOURNEYS[jid]) start(jid, chapter); else showMenu();
  };
  api.originsSeek = (sec) => { t = sec; }; // used for testing
  api.originsTime = () => t; // used for testing
  api.originsOpen = () => open;
  api.setOriginsCap = (cap) => { prCap = cap; pr = 0; resize(); };
}
