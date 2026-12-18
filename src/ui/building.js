// The secret lab as a real building you can walk into (imaginary): out on the desert at night, a lit road leads to a glass-fronted entrance,
// through sliding doors into a lobby where an officer checks you and hands you an access key, through the locked gate, down a corridor and into the round futuristic lab hall where the time machine stands.
// First person: WASD / arrows to walk, Shift to run, drag or mouse to look, E (or tap the prompt) to use the time machine. Phones: left side walks, the rest looks.
import * as THREE from 'three';
import { loadModel, loads } from '../world/glb.js';
import { createAutoQuality } from './autoquality.js';
import { createCoach, buzz } from './coach.js';
import { createMissions } from './missions.js';
import { createArrow } from './arrow.js';
import { createResume } from './resume.js';
import { createRace } from './race.js';
import { createChase } from './chase.js';
import { count } from './stats.js';
import { CHARACTERS, MOON_SUITS } from './characters.js';
import { createStudio } from './studio.js';
import { ICON } from './icons.js';
import { createLab } from './lab.js';
import { createLightPanel } from './lightpanel.js';
import { createHallTech } from './halltech.js';
import { createOutside } from './outside.js';
import { createLobbyTech } from './features.js';
import { surfaces, reflections, contactShadow, wallShadow, forecourt, makeGlow } from './realism.js';
import { createHandover } from './handover.js';
import { createSounds } from './labsounds.js';
import { createOfficerVoice } from './officervoice.js';
import { createParking } from './parking.js';
import { createVault } from './vault.js';
import { createRange } from './range.js';
import { createMoon, createGate, HOME_GATE } from './moon.js';
import { createJourney } from './journey.js';
import { createLanding } from './landing.js';
import { createPhoto } from './photo.js';
import { DECK } from './ship.js';
const UP = new THREE.Vector3(0, 0, 1), turnAbout = new THREE.Quaternion();   // rolling about his own length
import { createGear } from './gear.js';
import { createCar } from './car.js';
import { createBuggy } from './buggy.js';
import { createMoonRace } from './moonrace.js';
import { createPlayer, SKINS, JACKETS, HEADS, BAGS, BAG_STYLES } from './player.js';
import { createCheckpoint, createPrison, createZap, crackle, siren, SCAN_Z, ITEM_HOME, BIN, CELL } from './security.js';

const HALL = { x: 0, z: -36 };
const EYE = 1.7;

export function createBuilding(M) {   // M: the time machine's own controls (jump, home, yearText, yearNow, parseYear, jumps, openRoom)
  const root = document.createElement('div');
  root.className = 'walk hidden';
  root.innerHTML = '<canvas></canvas><div class="walk-top"><div class="walk-hint">Click to look around · W A S D walk · Shift run · E use · F car · C camera</div><button class="walk-exit" type="button">✕ Leave</button></div><div class="walk-place"></div><button class="walk-use hidden" type="button"></button><div class="walk-cross hidden"></div><div class="walk-score hidden"></div><button class="walk-fire hidden" type="button">FIRE</button><button class="walk-fire walk-jump hidden" type="button">JUMP</button><div class="walk-console hidden"></div><div class="walk-flash"></div><div class="walk-stick hidden"><i></i><small>RUN</small></div><div class="walk-fly"><button type="button" data-fly="Space" aria-label="Fly up">▲</button><button type="button" data-fly="KeyQ" aria-label="Fly down">▼</button></div><div class="walk-load hidden"><div class="wl-orb"></div><b>Landing at the secret lab…</b><div class="wl-bar"><i></i></div><span>0%</span><button type="button">✕ Cancel</button></div>';
  document.body.appendChild(root);
  const canvas = root.querySelector('canvas'), placeEl = root.querySelector('.walk-place'), useBtn = root.querySelector('.walk-use'), stickEl = root.querySelector('.walk-stick'), consoleEl = root.querySelector('.walk-console'), flashEl = root.querySelector('.walk-flash');

  let renderer, scene, camera, built = false, running = false, last = 0, clock = 0;
  const me = { x: 0, z: 48, yaw: 0, pitch: 0, bob: 0 };
  const keys = {}; let stick = null, look = null, sprint = false, opening = false, loadTimer = 0;
  const coach = createCoach(root);
  const loadEl = root.querySelector('.walk-load'), fast = () => !!(keys.ShiftLeft || keys.ShiftRight || stick?.run);
  function restStick() {   // the joystick waits in its corner on a touch screen, and comes to the thumb when touched
    stickEl.classList.toggle('hidden', !matchMedia('(pointer: coarse)').matches); stickEl.classList.add('idle'); stickEl.classList.remove('run');
    stickEl.style.left = stickEl.style.top = ''; stickEl.firstElementChild.style.transform = '';
  }
  const tick = [];     // things that animate: (t, dt) => void
  let labLights = [], lab = null, machine = null, doorL, doorR, doorK = 0, placeName = '';
  const machineParts = { spinX: [], spinZ: [] };
  let hallGlowM = null, powered = false, pw = 0, consoleOpen = false, year = 0, warp = -1, warpAct = null, hl, hl2, emer, domeMat, lightPanel, hallTech, outside, lobbyTech, hint = '', hintT = 0;
  const SW = { x: HALL.x + 4.6, z: HALL.z + 12.75 };
  // reception: the officer asks one question before handing over the access key that opens the gate to the corridor (kept until the page reloads)
  const DESK = { x: -6.5, z: -3.9 };
  const CHECKS = [
    ['Which planet do you live on?', ['Mars', 'Earth', 'Venus'], 1],
    ['Which is the largest planet?', ['Jupiter', 'Saturn', 'Neptune'], 0],
    ['What is the star at the centre of our solar system?', ['Polaris', 'Sirius', 'The Sun'], 2],
    ['Which planet is closest to the Sun?', ['Mercury', 'Venus', 'Mars'], 0],
    ['Which planet is famous for its rings?', ['Mars', 'Saturn', 'Mercury'], 1],
  ];
  let accessKey = '', talking = null, checkN = Math.floor(Math.random() * CHECKS.length), officerHead = null, gateK = 0, gate = null;
  const talkEl = document.createElement('div'); talkEl.className = 'walk-console walk-talk hidden'; root.appendChild(talkEl);
  const keyEl = document.createElement('div'); keyEl.className = 'walk-key hidden'; root.appendChild(keyEl);

  // ----- security: nothing from outside may come in. Walking the crystal through the scanner ends in the detention cell
  let check = null, prison = null, zap = null, carrying = false, alarm = -1, jail = -1, helped = false, asked = false, wake = 0, zapped = false;
  const calm = () => document.body.classList.contains('reduce-motion');
  const itemAt = { ...ITEM_HOME }, hold = new THREE.Vector3();
  const alertEl = document.createElement('div'); alertEl.className = 'walk-alert hidden'; root.appendChild(alertEl);
  const cellEl = document.createElement('div'); cellEl.className = 'walk-console walk-talk hidden'; root.appendChild(cellEl);
  const warn = (t, icon) => { alertEl.textContent = t; if (icon) alertEl.insertAdjacentHTML('afterbegin', ICON[icon] + ' '); alertEl.classList.toggle('hidden', !t); };
  const nearItem = () => !carrying && Math.hypot(me.x - itemAt.x, me.z - itemAt.z) < 2.3;
  const nearBin = () => carrying && Math.hypot(me.x - BIN.x, me.z - BIN.z) < 1.8;
  // ----- sound: footsteps, doors, the drawer and scanner, beeps and chimes (the button under "My look" mutes them)
  const sfx = createSounds();
  // ----- a camera you can pull out anywhere (the button, or C)
  const photo = createPhoto(root, sfx);
  const hop = { y: 0, v: 0, ask: false };   // jumping, back on Earth (on the Moon the Moon works it out)
  let photoWas = false;
  const canPhoto = () => running && !!player && !buggy?.busy && warp < 0 && !suck && alarm < 0 && wake <= 0 && !stow && !don && !handover?.active && !consoleOpen && !talking && !landing?.state.active;
  let stepAt = 0, doorOpen = false, gateOpen = false, shownT = 0;
  addEventListener('pointerdown', () => { if (running) sfx.unlock(); }); addEventListener('keydown', () => { if (running) sfx.unlock(); });
  // ----- field gear: the table outside. Take something with E, put it back with E at the same place
  let promptT = 0, promptWas = '', driveT = 0;
  let chase = null, helpT = 0;   // helpT: how long you have been playing; the instructions go after a while
  let car = null, carCam = null, gear = null, don = null, raised = false, gunUp = 0, drawRaise = () => {};
  // ----- the shooting range: hold the mouse button, Space or FIRE; R reloads
  let range = null, trigger = false, button = false, pulled = false, kick = 0, atRange = false, useText = '';
  const fireBtn = root.querySelector('.walk-fire'), crossEl = root.querySelector('.walk-cross'), scoreEl = root.querySelector('.walk-score'), muzzleAt = new THREE.Vector3();
  const reload = () => { const kind = range && gear?.gun(); if (kind && range.reload(kind)) sfx.play('reload'); };
  fireBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); button = true; sfx.unlock(); try { fireBtn.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) fireBtn.addEventListener(type, () => { button = false; });
  addEventListener('pointerup', () => { trigger = false; });
  // ----- the Moon: a gate in the desert takes you there and back
  let breathT = 2, buggy = null, buggyH, turboBtn = false, moonRace = null;
  function lookAround() {   // Tranquility Base tells you about itself as you come up to each thing
    const got = moon.apollo.visit(me.x, me.z);
    if (!got) return;
    say(got.done ? `${got.text} That’s everything at Tranquility Base.` : got.text); hintT = 11; sfx.play(got.done ? 'granted' : 'radio');
  }
  const buggyEl = document.createElement('div'); buggyEl.className = 'walk-car hidden';
  buggyEl.innerHTML = '<button type="button" data-turbo>Turbo<small>Shift</small></button><button type="button" data-jets>Jets<small>X</small></button><button type="button" data-lights>Lights<small>L</small></button>';
  root.appendChild(buggyEl);
  buggyEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); e.preventDefault();
    const b = e.target.closest('button'); if (!b || !buggy) return;
    if ('turbo' in b.dataset) { turboBtn = true; try { b.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } }
    else if ('jets' in b.dataset) buggy.hop(); else buggy.lights();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) buggyEl.addEventListener(type, (e) => { e.stopPropagation(); turboBtn = false; });
  addEventListener('keydown', (e) => {
    if (!running || e.repeat || !onMoon || buggy?.state.mode !== 'driving' || photo.state.on || e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyX') buggy.hop(); else if (e.code === 'KeyL') buggy.lights();
  });
  function buggyBar(on) {
    if (buggyEl.classList.contains('hidden') === on) { buggyEl.classList.toggle('hidden', !on); turboBtn = false; }
    if (on) buggyEl.lastElementChild.classList.toggle('on', buggy.state.lights);
  }
  let moon = null, onMoon = false, homeGate = null, leftAt = null, jumpBtn = false, landing = null, puff = 0;
  const pilot = new THREE.Vector3();
  // ----- flights between the lab, the space station and the Moon (journey.js), and what you can walk on back on Earth
  let journey = null, warmed = false, deck = 0;   // deck: how high the ramp or cabin floor under your feet is
  const jumpEl = root.querySelector('.walk-jump');
  jumpEl.addEventListener('pointerdown', (e) => { e.preventDefault(); jumpBtn = true; sfx.unlock(); try { jumpEl.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) jumpEl.addEventListener(type, () => { jumpBtn = false; });
  const nearMoonGate = () => !onMoon && jail < 0 && me.x < HOME_GATE.x && Math.hypot(me.x - HOME_GATE.x, me.z - HOME_GATE.z) < 2.4;
  const onTouch = matchMedia('(pointer: coarse)');
  // what is written for a keyboard, said for thumbs
  const thumbs = (t) => (!t || !onTouch.matches ? t : t.replace(/hold the mouse button or W to fly/gi, 'drag on the left to fly').replace(/ · Space up · Q down/g, ' · ▲ ▼ for up and down').replace(/, Space or the mouse button/g, '').replace(/Space or /g, '').replace(/ R reloads\./, '').replace(/Press E to/g, 'Tap the button to').replace(/,? or press E,?/g, '').replace(/ \((E|F|W)\)/g, ''));
  function setPrompt(prompt) {
    if (prompt === useText) return; useText = prompt;
    const text = document.createElement('span'), cap = document.createElement('kbd');
    if (onTouch.matches) cap.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 0 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>';
    else cap.textContent = prompt.match(/\((E|F)\)/)?.[1] || 'E';
    text.textContent = onTouch.matches ? thumbs(prompt) : prompt.replace(/ \((E|F)\)/, ''); useBtn.replaceChildren(cap, text);
  }
  function toMoon() {
    buzz([40, 60, 60, 60, 120]);
    if (onMoon || !player) return;
    hop.y = hop.v = 0; photo.close(); settle(); journey?.hide(); deck = 0;
    if (!moon) { moon = createMoon(scene.environment); moon.scene.environment = scene.environment; moon.scene.environmentIntensity = 0.3; }
    buggy = buggy || createBuggy({ moon, player: () => player, sfx, say: (t) => { say(t); hintT = 4; } });
    moonRace = moonRace || createMoonRace({ moon, root, sfx, buzz, canvas: moon.canvas, say: (t) => { say(t); hintT = 6; } });
    const took = gear.surrender(player); drawRaise(); closeLook();
    leftAt = { x: HOME_GATE.x - 4.6, z: HOME_GATE.z, yaw: Math.PI / 2, pitch: -0.05 };
    onMoon = true; moon.reset(); buggy.reset(); moonRace.cancel(); moon.ship.stopRunning(); Object.assign(me, moon.doorstep);
    landing = landing || createLanding(moon); landing.start(); puff = 0; player.reset(landing.heading); player.spacesuit(true); gear.hide(true);
    for (const el of [fireBtn, crossEl, scoreEl]) el.classList.add('hidden'); atRange = false; useText = ''; scoreEl.classList.add('up');
    sfx.play('radio'); jumpEl.textContent = 'THRUST'; jumpEl.classList.add('thrust'); useBtn.classList.add('hidden');
    say(took ? 'You are flying the ship; your weapons stayed on Earth. Hold Space or THRUST to slow down.' : 'You are flying the ship. Hold Space or THRUST to slow down and set her down softly.');
  }
  let emerge = -1, emergeAt = null, fade = 0;
  function stepOut() {   // start just in front of the gate, in the white, and walk out of it as the light goes
    me.x += Math.sin(me.yaw) * 2.3; me.z += Math.cos(me.yaw) * 2.3;
    emerge = 0; emergeAt = { x: me.x, z: me.z }; fade = 1; flashEl.style.opacity = '1';
  }
  function throughToMoon() {   // by wormhole you step out beside the one on the Moon; only flying there means landing the ship
    toMoon();
    if (!onMoon || !landing?.state.active) return;
    landing.stop(); jumpEl.textContent = 'JUMP'; jumpEl.classList.remove('thrust'); scoreEl.classList.remove('up');
    Object.assign(me, { x: moon.gateAt.x, z: moon.gateAt.z - 4.6, yaw: 0, pitch: -0.08 }); moon.you.y = moon.floorAt(me.x, me.z);
    stepOut(); moon.you.y = moon.floorAt(me.x, me.z);
    player.reset(Math.PI); if (shade) shade.visible = true;
    say('You are on the Moon. The buggy ahead of you is yours to drive; the wormhole behind you takes you back to the lab.');
  }
  function fromMoon() {
    if (onMoon && running) buzz([40, 60, 60, 60, 120]);
    if (!onMoon) return;
    photo.close();
    landing?.stop(); jumpEl.textContent = 'JUMP'; jumpEl.classList.remove('thrust'); scoreEl.classList.remove('up'); moon.ship.stopRunning();
    moonRace?.cancel();
    if (buggy) { if (buggy.busy) { buggy.reset(); buggy.unpose(); root.classList.remove('in-car'); } buggyBar(false); buggy.silence(); }
    onMoon = false; jumpBtn = false; settle(); player.spacesuit(false); gear.hide(false); Object.assign(me, leftAt); player.reset(-Math.PI / 2); stepOut();
    jumpEl.classList.add('hidden'); scoreEl.classList.add('hidden'); useText = ''; placeName = ''; camD = 3.2; sfx.play('radio'); say('Back at the lab.');
  }
  // the rush of light as the time machine or a gate carries you off
  function warping(dt) {
    if (warp < 0) { if (fade > 0) { fade = Math.max(0, fade - Math.min(dt, 0.05)); flashEl.style.opacity = String(fade * fade); } return; }
    warp += dt;
    const k = Math.min(1, warp / 1.7);
    if (!suck) { camera.fov = baseFov() + 75 * k * k; camera.updateProjectionMatrix(); }   // through a wormhole the view closes in instead: see lens()
    if (!suck) { camera.position.x += (Math.random() - 0.5) * 0.09 * k; camera.position.y += (Math.random() - 0.5) * 0.09 * k; }
    flashEl.style.opacity = String(Math.max(0, (k - 0.55) / 0.45));
    if (warp > 1.8) { const act = warpAct; warp = -1; warpAct = null; resize(); flashEl.style.opacity = '0'; act && act(); }
  }
  function drawMoon(dt) {
    if (glow) { glow.render(moon.scene); slow = Math.max(0, slow + (dt > 0.034 ? dt : -dt * 2)); if (slow > 3) glow = null; } else renderer.render(moon.scene, camera);
  }
  // the camera has the last word on where we look from; `floor` is the height under his feet
  function photoView(dt, shown, floor, open) {
    if (photo.state.on && !canPhoto()) photo.close();
    if (photo.state.on) {
      if (player.group.parent !== shown) shown.add(player.group);
      photo.pose(player, me.yaw + Math.PI);
      photo.view(camera, { me, floor, eye: EYE, fov: baseFov(), scene: shown, player, open }, dt);
    } else if (photoWas) { camera.fov = baseFov(); camera.updateProjectionMatrix(); player.head(true); }
    photoWas = photo.state.on;
  }
  // off the Moon: from here journey.js flies the ship to the space station
  function toStation() {
    fromMoon(); gear.hide(true); journey.leaveMoon(); beginTrip();
  }
  // off the pad on Earth
  // the ship cannot climb out of Earth's pull by herself: that takes the rocket
  function liftOff() { say('She needs a rocket to leave Earth. Use the launch pad across the road.'); hintT = 6; sfx.play('radio'); }
  function boardRocket() {
    if (suck || warp >= 0 || alarm >= 0) return;
    if (carrying) return say('Put the crystal back before you fly.');
    photo.close(); settle(); const took = gear.surrender(player); drawRaise(); closeLook(); closeTalk(); gear.hide(true); atRange = false; journey.launch(); beginTrip();
    if (took) say('Your weapons stay on Earth.');
    sfx.play('door', false); sfx.play('radio');
  }
  function beginTrip() {
    hop.y = hop.v = deck = 0; hintT = 0; useText = ''; jumpBtn = false; keys.Space = false;
    flashEl.style.transition = 'none'; flashEl.style.background = '#000';
  }
  function tripFrame(dt, fx, fz) {
    const got = journey.step(dt, clock, me, { fx, fz, fy: (keys.Space ? 1 : 0) - (keys.KeyQ ? 1 : 0) }, camera, pilot), at = journey.state;
    const lens = baseFov() + (got.fov || 0);
    if (Math.abs(camera.fov - lens) > 0.05) { camera.fov = lens; camera.updateProjectionMatrix(); }
    if (got.hit > 0.5) sfx.play('thud');
    if (got.done === 'moon') { player.group.rotation.set(0, 0, 0); player.group.rotation.order = 'XYZ'; flashEl.style.background = ''; flashEl.style.opacity = '0'; scoreEl.classList.add('hidden'); toMoon(); return; }
    if (got.shake && !calm()) { camera.position.x += (Math.random() - 0.5) * got.shake; camera.position.y += (Math.random() - 0.5) * got.shake; }
    const home = got.shown || got.scene === scene ? got.scene : scene;   // never into open space, where he is not seen
    if (player.group.parent !== home) home.add(player.group);
    player.update(dt, clock, pilot.x, pilot.z, got.walk?.[0] || 0, got.walk?.[1] || 0, got.heading ?? journey.face, false);
    player.spacesuit(!!got.suit);
    if (got.shown && !got.float) { player.group.position.y = pilot.y; player.group.rotation.set(0, got.heading ?? journey.face, 0); player.head(true); }
    player.group.rotation.order = got.float ? 'YXZ' : 'XYZ';
    if (got.float) {   // tipped over about his middle, so that travelling he goes head first
      const { lean, heading, go, rest = 0, bank = 0, spin = 0, flip = 0, push = 0, kick = 0 } = got.pose || journey.cabin.pose, free = 1 - rest, pitch = lean + flip * free, back = 0.9 * Math.sin(pitch);
      if (rest < 0.3) player.glide(go, clock, push, kick);
      player.head(true);
      player.group.position.set(pilot.x - Math.sin(heading) * back, pilot.y + 0.9 - 0.9 * Math.cos(pitch), pilot.z - Math.cos(heading) * back);
      player.group.rotation.set(pitch, heading, rest ? 0 : bank + 0.04 * Math.sin(clock * 0.7));
      if (spin) player.group.quaternion.multiply(turnAbout.setFromAxisAngle(UP, spin * free));   // end over end, then rolling about his own length
    }
    player.group.visible = true; if (!got.shown) player.group.position.y = -200;
    if (shade) shade.visible = false;
    if (['count', 'ascent', 'stage', 'burn', 'entry', 'touch'].includes(at.phase) && got.shake) { puff -= dt; if (puff <= 0) { puff = 0.25; sfx.play('rumble', 0.7); } }
    if (got.clunk) { sfx.play('thud'); sfx.play('radio'); }
    if (got.touched) { sfx.play('thud'); sfx.play('radio'); }
    if (got.opening) sfx.play('door', true);
    flashEl.style.opacity = String(got.fade);
    const prompt = got.prompt || (at.phase !== 'aboard' && at.phase !== 'walk' && at.phase !== 'drogue' && at.phase !== 'mains' && at.phase !== 'touch' && at.phase !== 'hatch' ? 'Skip ahead (E)' : '');
    useBtn.classList.toggle('hidden', !prompt); if (prompt) setPrompt(prompt);
    for (const el of [jumpEl, fireBtn, crossEl]) el.classList.add('hidden');
    scoreEl.classList.remove('hidden'); scoreEl.classList.add('up'); if (scoreEl.textContent !== thumbs(got.line)) scoreEl.textContent = thumbs(got.line);
    placeEl.textContent = got.place;
    if (got.scene === scene) outside?.update(clock);
    journey.walk.update(clock, dt);
    if (got.done === 'earth') {   // over to you, in the capsule's doorway
      hop.ask = false; keys.Space = false; jumpBtn = false;
      player.group.rotation.set(0, journey.face, 0); Object.assign(me, journey.capsule.world(0, 1.75), { yaw: journey.face + Math.PI, pitch: -0.12 }); deck = 0.75; player.reset(journey.face); if (shade) shade.visible = true;
      scoreEl.classList.add('hidden'); scoreEl.classList.remove('up'); flashEl.style.background = ''; flashEl.style.opacity = '0'; useBtn.classList.add('hidden'); useText = ''; placeName = ''; camD = 3.2; gear.hide(false);
      say('You are home. Step out: your ship has flown itself back to its pad.'); hintT = 7;
    }
    if (got.scene === scene && glow) glow.render(scene); else renderer.render(got.scene, camera);
  }
  // from the flight deck: shut the door and go
  function takeOff() {
    if (suck) return;
    photo.close(); moon.ship.stopRunning(); landing.launch(); puff = 0; jumpBtn = false; keys.Space = false; player.reset(landing.heading);
    jumpEl.textContent = 'THRUST'; jumpEl.classList.add('thrust'); useText = ''; sfx.play('door', false);
    say('Door closing. Hold Space or THRUST to take off.');
  }
  // coming down in the ship; once the door is down he walks out on his own feet
  function landFrame(dt) {
    const at = landing.state, flying = at.phase === 'fly' || at.phase === 'climb', thrust = ((at.phase === 'fly' && at.after < 0) || at.phase === 'climb') && (!!keys.Space || jumpBtn);
    const got = landing.step(dt, clock, thrust, camera, pilot);
    if (camera.fov !== baseFov()) { camera.fov = baseFov(); camera.updateProjectionMatrix(); }
    if (player.group.parent !== moon.scene) moon.scene.add(player.group);
    player.update(dt, clock, pilot.x, pilot.z, 0, 0, landing.heading, false); player.aimBody(landing.heading);
    player.group.position.y += got.shown ? pilot.y : -200; player.group.visible = true;
    if (shade) shade.visible = false;
    if (thrust) { puff -= dt; if (puff <= 0) { puff = 0.25; sfx.play('rumble', 0.7); } }
    if (got.touched) { sfx.play('thud'); sfx.play('radio'); }
    if (got.opening) sfx.play('door', true);
    if (flying) {
      const jolt = at.phase === 'fly' && at.after >= 0 ? Math.max(0, 1 - at.after / 0.6) * at.hit * 0.09 : thrust ? 0.012 : 0;
      if (jolt && !calm()) { camera.position.x += (Math.random() - 0.5) * jolt; camera.position.y += (Math.random() - 0.5) * jolt; }
    }
    moon.update(clock, dt);
    const offer = at.phase === 'climb' && !at.flown ? 'Stay, and open the door (E)' : at.phase === 'climb' && at.high ? 'Fly to the space station (E)' : '';
    useBtn.classList.toggle('hidden', !offer); if (offer) setPrompt(offer);
    jumpEl.classList.toggle('hidden', !(at.phase === 'climb' || (at.phase === 'fly' && at.after < 0))); scoreEl.classList.remove('hidden');
    const line = at.phase === 'door' ? 'The door is coming down…' : at.phase === 'close' ? 'The door is closing…' : at.phase === 'home' ? 'Flying to the space station…'
      : at.phase === 'climb' ? (!at.flown && at.y <= 0.01 ? 'Ready · hold Space or THRUST to take off' : at.high ? 'High above the Moon · fly to the station, or let go to come down' : `Height ${Math.ceil(at.y)} m · hold Space or THRUST to climb, let go to come down`)
      : at.after < 0 ? `Height ${Math.ceil(at.y)} m · ${at.v.toFixed(1)} m/s · hold Space or THRUST to slow` : at.hit <= 1.2 ? 'Touchdown · a soft landing' : 'Touchdown · safe, but a bit firm';
    if (scoreEl.textContent !== thumbs(line)) scoreEl.textContent = thumbs(line);
    placeEl.textContent = at.phase === 'fly' || at.phase === 'door' ? 'Landing on the Moon · imaginary visit' : 'Flying the Secret Lab ship · imaginary';
    if (got.done) {   // over to you
      landing.stop(); jumpEl.textContent = 'JUMP'; jumpEl.classList.remove('thrust'); Object.assign(me, moon.doorstep); player.reset(me.yaw + Math.PI); if (shade) shade.visible = true;
      moon.you.y = moon.ground(moon.landerAt.x, moon.landerAt.z) + DECK; moon.you.held = true;
      say('The door is down: walk out. Come back in any time to use the lab, map, radio and treadmill.'); hintT = 7;
    }
    if (got.home) return toStation();
    warping(dt);
    drawMoon(dt);
  }
  function buggyFrame(dt, fx, fz) {
    const held = moonRace.counting;
    if (suck || photo.state.on || held) fx = fz = 0;
    const st = buggy.state, got = buggy.update(dt, clock, me, { fx, fz, brake: !!keys.Space || jumpBtn || held, boost: !held && (fast() || turboBtn) }), driving = st.mode === 'driving';
    if (moonRace.update(dt, clock, driving ? buggy : null)) { me.x = st.x; me.z = st.z; me.yaw = st.h + Math.PI; me.pitch = -0.16; buggyH = st.h; }
    if (driving && !moonRace.active) lookAround();
    buggyBar(driving);
    hop.ask = false; root.classList.toggle('in-car', buggy.busy);
    if (got.rider) {
      const r = got.rider;
      player.update(dt, clock, r.x, r.z, r.walking ? r.x - me.x : 0, r.walking ? r.z - me.z : 0, got.face, false);
      if (!driving) { me.x = r.x; me.z = r.z; }
      buggy.pose(got);
    }
    moon.you.y = driving ? st.y : moon.floorAt(me.x, me.z);
    if (got.crash) buzz(60); if (got.landed) buzz(35);
    if (got.done === 'in') { me.yaw = st.h + Math.PI; me.pitch = -0.2; say(onTouch.matches ? 'Drive with the stick. BRAKE stops you. Tap Get off to leave.' : 'W drive · S reverse · A D steer · Shift turbo · X jump jets · L lights · F get off'); hintT = 8; }
    if (got.done === 'out') {
      buggy.unpose(); me.x = got.spot.x; me.z = got.spot.z; moon.you.y = moon.floorAt(me.x, me.z); Object.assign(moon.you, { vx: 0, vz: 0, vy: 0, air: false, lope: 0, lopeU: -1 });
      me.yaw = st.h + Math.PI; me.pitch = -0.1; player.reset(st.h); camD = 3.2; say('Parked. Walk up to it and press F to drive again.'); hintT = 4;
    }
    if (driving) for (const n of moon.samples) if (!n.taken && Math.hypot(me.x - n.x, me.z - n.z) < 2) { n.taken = true; n.g.visible = false; sfx.play('pick'); say(moon.found() === 5 ? 'All five samples found. Well done, moonwalker!' : `Rock sample ${moon.found()} of 5.`); hintT = 4; }
    if (player.group.parent !== moon.scene) moon.scene.add(player.group);
    player.group.visible = third || !driving;
    if (shade) shade.visible = false;
    // the view stays where you turn it, and comes round with the buggy through a corner
    if (driving && buggyH !== undefined) me.yaw += Math.atan2(Math.sin(st.h - buggyH), Math.cos(st.h - buggyH));
    buggyH = driving ? st.h : undefined;
    if (driving && !third) {
      const eye = buggy.world(0.36, -0.05); camera.position.set(eye.x, st.y + 1.65, eye.z); camera.rotation.set(me.pitch, me.yaw, 0);
    } else {
      let yaw = me.yaw, pitch = me.pitch, far = 6.6 + Math.hypot(st.vx, st.vz) * 0.08;
      if (!driving) { yaw = st.h + st.side * 1.25; pitch = -0.2; far = 5; }
      const x = st.x + Math.sin(yaw) * Math.cos(pitch) * far, z = st.z + Math.cos(yaw) * Math.cos(pitch) * far;
      camera.position.set(x, Math.max(moon.ground(x, z) + 0.4, st.y + 1.5 - Math.sin(pitch) * far), z);
      camera.lookAt(st.x, st.y + 1.1, st.z);
    }
    breathT -= dt;
    if (breathT <= 0) { sfx.play('breath', false); breathT = 4.4; }
    moon.update(clock, dt, false);
    warping(dt);
    if (!onMoon) return;
    useBtn.classList.toggle('hidden', !driving); if (driving) setPrompt('Get off (F)');
    jumpEl.classList.toggle('hidden', !driving); if (jumpEl.textContent !== 'BRAKE') jumpEl.textContent = 'BRAKE';
    scoreEl.classList.remove('hidden');
    const line = `Rock samples ${moon.found()} / 5 · ${Math.round(Math.hypot(st.vx, st.vz) * 3.6)} km/h${st.air ? ` · flying ${st.flew.toFixed(1)} s` : st.best ? ` · longest flight ${st.best.toFixed(1)} s` : ''}`;
    if (scoreEl.textContent !== thumbs(line)) scoreEl.textContent = thumbs(line);
    if (hintT > 0) { hintT -= dt; placeEl.textContent = hint; } else placeEl.textContent = 'On the Moon · imaginary visit';
    lens(); quake(); drawMoon(dt);
  }
  function moonFrame(dt, fx, fz, m) {
    if (landing?.state.active) return landFrame(dt);
    if (buggy?.busy) return buggyFrame(dt, fx, fz);
    if (root.classList.contains('in-car')) root.classList.remove('in-car');
    moonRace?.update(dt, clock, null); lookAround();
    if (suck) fx = fz = 0;
    if (moon.ship.running && (fx || fz)) moon.ship.stopRunning();
    const run = fast(), did = moon.step(dt, me, { fx, fz, run, jump: warp < 0 && !suck && !photo.state.on && !moon.ship.running && (!!keys.Space || jumpBtn) }), you = moon.you;
    drawn(dt, moon.gate, moon.gateAt, 'z', moon.free, fromMoon, emerge < 0 && (warp < 0 || !!suck));
    if (did.jumped) buzz(15); if (did.landed) buzz(25);
    if (did.jumped) sfx.play('thud', true); if (did.landed) sfx.play('thud'); else if (did.step) sfx.play('thud', true);
    if (did.sample) { sfx.play('pick'); say(moon.found() === 5 ? 'All five samples found. Well done, moonwalker!' : `Rock sample ${moon.found()} of 5.`); }
    const thing = moon.ship.near(me, you.y);
    if (moon.ship.running && thing?.id === 'run') {   // running on the spot: the belt goes by under him
      const spot = moon.ship.spot(thing); me.x += (spot.x - me.x) * Math.min(1, dt * 6); me.z += (spot.z - me.z) * Math.min(1, dt * 6);
      const step = Math.max(0.6, moon.ship.pace) * dt; player.update(dt, clock, me.x, me.z, Math.sin(spot.heading) * step, Math.cos(spot.heading) * step, spot.heading, false);
    } else player.update(dt, clock, me.x, me.z, you.air ? 0 : did.dx, you.air ? 0 : did.dz, me.yaw + Math.PI, false);
    if (you.air) player.float(Math.min(1, (you.y - moon.floorAt(me.x, me.z)) * 2));
    // a loping walk: each step carries you up a little
    if (!you.air && !moon.ship.running) player.bound(you.lopeU, you.lopeSide);
    player.group.position.y += you.y + (you.air ? 0 : you.lopeU >= 0 ? you.lope : Math.abs(Math.sin(player.gait)) * 0.07 * Math.min(1, m));
    breathT -= dt;
    if (breathT <= 0 && !photo.state.on && warp < 0) { const hard = you.air || you.lopeU >= 0; sfx.play('breath', hard); breathT = hard ? 2.5 : 4.4; }
    if (player.group.parent !== moon.scene) moon.scene.add(player.group);
    blown();
    const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw), cp = Math.cos(me.pitch), sp = Math.sin(me.pitch);
    camera.rotation.set(me.pitch, me.yaw, 0);
    if (third || suck) {
      const side = camera.aspect < 0.8 ? 0.2 : 0.55, far = 3.8, x = me.x + cy * side + sy * cp * far, z = me.z - sy * side + cy * cp * far;
      camera.position.set(x, Math.max(moon.ground(x, z) + 0.35, you.y + you.lope * 0.6 + 1.75 - sp * far), z);
    } else camera.position.set(me.x, you.y + you.lope + EYE, me.z);
    if (third && !suck) moon.ship.camera(camera, me, you.y);
    player.group.visible = (third || !!suck) && !(suck && suck.gone);
    if (shade) { if (shade.parent !== moon.scene) moon.scene.add(shade); const floor = moon.floorAt(me.x, me.z); shade.position.set(me.x, floor + 0.04, me.z); shade.scale.setScalar(1 / (1 + 0.35 * (you.y - floor))); }
    const heard = moon.update(clock, dt, !!keys.Space || jumpBtn);
    if (heard) { say(heard); hintT = 7; sfx.play(heard.startsWith('Earth') ? 'radio' : 'pick'); }
    const jumpWord = moon.ship.running ? 'BOOST' : 'JUMP'; if (jumpEl.textContent !== jumpWord) jumpEl.textContent = jumpWord;
    warping(dt);
    if (!onMoon) return;          // just stepped back through
    const atGate = moon.nearGate(me) && warp < 0 && !suck;
    const ride = !thing && !atGate && !you.air && warp < 0 && !suck && !!buggy?.near(me.x, me.z, you.y);
    useBtn.classList.toggle('hidden', !atGate && !thing && !ride); setPrompt(ride ? 'Drive the Moon buggy (F)' : thing ? `${thing.id === 'run' && moon.ship.running ? 'Stop running' : thing.prompt} (E)` : 'Walk in, or press E, to go home (E)');
    jumpEl.classList.remove('hidden'); scoreEl.classList.remove('hidden');
    const line = `Rock samples ${moon.found()} / 5${you.air ? ` · up ${Math.max(0, you.high).toFixed(1)} m` : you.best ? ` · best jump ${you.best.toFixed(1)} m` : ''}`;
    if (scoreEl.textContent !== thumbs(line)) scoreEl.textContent = thumbs(line);
    if (hintT > 0) { hintT -= dt; placeEl.textContent = hint; } else placeEl.textContent = 'On the Moon · imaginary visit';
    lens(); quake();
    photoView(dt, moon.scene, you.y, moon.free); drawMoon(dt); photo.take(canvas);
  }
  // ----- a wormhole draws in whoever comes near: it drags you, your clothes stream toward it, and walking in takes you
  let suck = null, suck0 = 0, pullK = 0, gust = 0, warned = false, lensed = false, beside = 0, armed = false;
  const baseFov = () => (root.clientWidth / root.clientHeight < 0.8 ? 84 : 72), mouth = new THREE.Vector3(), aimAt = new THREE.Vector3(), lookM = new THREE.Matrix4(), turnTo = new THREE.Quaternion();
  const PULL = 4.2, tow = new THREE.Vector3();
  // g: where the gate is; across: the way its faces look ('x' or 'z'); act: where it takes you; open: may you go now
  function drawn(dt, gate, g, across, free, act, open) {
    const along = across === 'x' ? g.x - me.x : g.z - me.z, side = across === 'x' ? me.z - g.z : me.x - g.x, d = Math.hypot(along, side);
    const NEAR = 2.5, close = open && armed && along >= 0 && d < NEAR;   // standing next to it or in front is enough; behind it, nothing happens
    if (d > NEAR + 0.6) armed = true;   // but not the moment you step out of one: walk clear of it first
    const want = suck ? 1 : open && ((along > 0 && Math.abs(side) < Math.abs(along) * 1.3 + 1) || close) ? Math.max(0, Math.min(1, (1 - d / 4.5) * 1.6)) : 0;
    beside = close && !suck && warp < 0 ? beside + dt : 0;
    pullK += (want - pullK) * Math.min(1, dt * 2.6); if (pullK < 0.01 && !want) pullK = 0;
    if (gate) { gate.pull = pullK; gate.gulp = suck ? Math.min(1, 0.35 + suck.t / 0.9) : 0; }
    mouth.set(g.x, 1.75, g.z);
    tow.set(g.x - me.x, 0, g.z - me.z); if (tow.lengthSq() < 0.01) tow.set(Math.sin(me.yaw + Math.PI), 0, Math.cos(me.yaw + Math.PI));
    tow.setLength(pullK);
    if (pullK > 0.05 && warp < 0) { gust -= dt; if (gust <= 0) { gust = 0.28; sfx.play('wind', pullK); sfx.play('rumble', pullK); } }
    const inside = along > 0 && along < 0.75 && Math.abs(side) < 0.8;
    if (!open) { if (inside && carrying && !warned) { warned = true; say('Leave the crystal behind before you go through the gate.'); } if (!inside) warned = false; }
    if (suck) {   // gone: lifted off your feet and down the middle of it
      suck.t += dt;
      const k = Math.min(1, suck.t / 0.9), e = suck.lead * k * (1 - k) * (1 - k) + k * k, turn = Math.atan2(suck.from.x - g.x, suck.from.z - g.z);
      const c0 = Math.min(1, suck.t / 0.4), mid = c0 * c0 * (3 - 2 * c0);
      me.x = suck.from.x + (g.x - suck.from.x) * (across === 'x' ? e : mid); me.z = suck.from.z + (g.z - suck.from.z) * (across === 'x' ? mid : e);
      me.yaw += Math.atan2(Math.sin(turn - me.yaw), Math.cos(turn - me.yaw)) * Math.min(1, dt * 5);
      if (k >= 1 && !suck.gone) { suck.gone = true; if (warp < 0) startWarp(act); }
    } else if (open && along >= 0 && d < PULL && pullK > 0.05 && warp < 0) {
      if ((inside || beside > 0.9) && (sfx.play('warp'), true)) suck = { t: 0, from: { x: me.x, z: me.z }, face: Math.atan2(g.x - me.x, g.z - me.z), gate: { x: g.x, z: g.z }, across, gone: false, lead: Math.min(3, (suck0 * 0.9) / Math.max(0.3, d)) };
      else {   // dragged: first into line with the mouth, then in
        const hard = 1 - d / PULL, step = (suck0 = (0.55 + 2.8 * hard * hard) * Math.min(1, pullK * 3)) * dt, to = tow.clone().set(g.x - me.x, 0, g.z - me.z);
        if (across === 'x') to.z *= 1.8; else to.x *= 1.8;
        to.setLength(step);
        if (free(me.x + to.x, me.z + to.z)) { me.x += to.x; me.z += to.z; } else if (free(me.x + to.x, me.z)) me.x += to.x; else if (free(me.x, me.z + to.z)) me.z += to.z;
      }
    }
  }
  // what the pull does to the body; call once the walk has been posed
  function blown() {
    player.wind(tow, clock);
    gear?.wind(tow.x * Math.sin(player.group.rotation.y) + tow.z * Math.cos(player.group.rotation.y) >= 0 ? 1 : -1, pullK, clock);
    const body = player.group;
    body.rotation.order = 'YXZ'; body.rotation.z = 0;
    if (!suck) { body.rotation.x = 0; body.scale.setScalar(1); return; }
    // taken: he turns to the mouth and dives in head first, arms out ahead and feet trailing. No spinning
    const e = Math.min(1, suck.t / 0.9) ** 2, q = Math.min(1, suck.t / 0.55), dive = q * q * (3 - 2 * q), turn = Math.min(1, suck.t / 0.3);
    if (suck.h0 === undefined) suck.h0 = body.rotation.y;
    const heading = suck.h0 + Math.atan2(Math.sin(suck.face - suck.h0), Math.cos(suck.face - suck.h0)) * turn * turn * (3 - 2 * turn);
    player.aimBody(heading);
    for (const [name, to] of [['ShoulderL', -2.85], ['ShoulderR', -2.85], ['ElbowL', -0.08], ['ElbowR', -0.08], ['HipL', 0.12], ['HipR', -0.04], ['KneeL', 0.22], ['KneeR', 0.1], ['HeadPivot', -0.6]]) {
      const joint = player.joint(name); if (joint) joint.rotation.x += (to - joint.rotation.x) * dive;
    }
    const size = 1 - 0.88 * e, a = 1.3 * dive, mid = 0.95 * size;   // tip him about his middle, not his feet
    body.scale.setScalar(size); body.rotation.x = a;
    body.position.x -= Math.sin(heading) * Math.sin(a) * mid; body.position.z -= Math.cos(heading) * Math.sin(a) * mid;
    body.position.y += mid * (1 - Math.cos(a)) + dive * (1.75 - mid);   // up to the middle of the mouth
  }
  // the view closes in on whoever is being taken, and follows them into the mouth
  function lens() {
    if (pullK < 0.01 || calm()) { if (lensed) { lensed = false; camera.fov = baseFov(); camera.updateProjectionMatrix(); } return; }
    lensed = true;
    const q = suck ? Math.min(1, suck.t / 0.9) : 0, s = q * q * (3 - 2 * q), w = warp < 0 ? 0 : Math.min(1, warp / 1.7);
    camera.fov = baseFov() - 22 * pullK - 8 * s - 8 * w; camera.updateProjectionMatrix();
    if (!player?.group.visible && !suck) return;   // through your own eyes: only the zoom
    if (suck) {   // round behind him on the line through the middle of the gate, and hold him in the centre of the picture
      const c = Math.min(1, suck.t / 0.45), over = c * c * (3 - 2 * c), back = 3.7, g = suck.gate;
      camera.position.x += ((suck.across === 'x' ? g.x - back : g.x) - camera.position.x) * over;
      camera.position.z += ((suck.across === 'x' ? g.z : g.z - back) - camera.position.z) * over;
      camera.position.y += (1.85 - camera.position.y) * over;
      const size = player.group.scale.y;
      aimAt.set(me.x, player.group.position.y + 0.95 * size * Math.cos(player.group.rotation.x), me.z).lerp(mouth, suck.gone ? 1 : 0);
      camera.quaternion.slerp(turnTo.setFromRotationMatrix(lookM.lookAt(camera.position, aimAt, camera.up)), Math.min(1, suck.t / 0.3 + pullK * 0.6));
      return;
    }
    aimAt.set(me.x, player.group.position.y + 1.15 * player.group.scale.y, me.z);
    camera.quaternion.slerp(turnTo.setFromRotationMatrix(lookM.lookAt(camera.position, aimAt, camera.up)), Math.min(1, pullK * 0.75));
  }
  // the earthquake: the whole view rolls and jolts. Call last, once the camera is in its place
  function quake() {
    if (pullK < 0.04 || calm()) return;
    const k = pullK * pullK;
    camera.rotation.z = (0.035 * Math.sin(clock * 5.3) + 0.012 * Math.sin(clock * 9.1)) * k;
    camera.position.x += 0.028 * Math.sin(clock * 11.3) * k; camera.position.y += (0.03 * Math.sin(clock * 13.7) + 0.012 * Math.sin(clock * 8.2)) * k; camera.position.z += 0.022 * Math.sin(clock * 9.9 + 1) * k;
  }
  function settle() { suck = null; pullK = 0; beside = 0; armed = false; tow.set(0, 0, 0); for (const gt of [homeGate, moon?.gate]) if (gt) gt.pull = gt.gulp = 0; if (lensed && camera) { lensed = false; camera.fov = baseFov(); camera.updateProjectionMatrix(); } if (player) { player.wind(tow, 0); player.group.scale.setScalar(1); player.group.rotation.x = player.group.rotation.z = 0; } gear?.wind(1, 0, 0); }
  function shoot(dt) {
    kick *= Math.exp(-dt * 16);
    const kind = gear?.gun(), held = !photo.state.on && (trigger || button || !!keys.Space);
    if (!held) { pulled = false; return; }
    if (!kind || !raised || gunUp < 0.85 || don || stow || consoleOpen || talking || (pulled && !range.spec(kind).auto)) return;
    if (!atRange) { if (!pulled) say('Guns only fire at the shooting range, to the left of the field gear.'); pulled = true; return; }
    const done = range.fire(kind, camera, gear.muzzle(muzzleAt));
    if (!done) return;
    pulled = true;
    if (done === 'empty') { sfx.play('reload'); return; }
    sfx.play('shot', kind === 'pistol'); buzz(kind === 'pistol' ? 25 : 35); if (done !== 'miss') sfx.play('ding', done === 'bull');
    kick = 1; me.pitch = Math.min(1.3, me.pitch + 0.004);
  }
  const DON = 1.6;
  const nearGear = () => (gear && jail < 0 ? gear.nearest(me.x, me.z) : null);
  const gearPrompt = (i) => (player && gear.worn(i, player) ? `Put the ${i.name} back (E)` : `${i.out ? 'Pick up' : i.verb} the ${i.name} (E)`);
  function useGear(item) {
    const dx = item.x - me.x, dz = item.z - me.z, d = Math.hypot(dx, dz) || 1, from = { x: me.x, z: me.z };
    const off = Math.max(0, d - 0.85); let spot = { x: me.x + (dx / d) * off, z: me.z + (dz / d) * off };
    if (!ok(spot.x, spot.z)) spot = from;
    don = { item, from, spot, face: Math.atan2(dx, dz), t: 0, done: false }; for (const k in keys) keys[k] = false; raised = false;
    player.face(don.face);
  }
  function swapGear(item) {
    if (gear.worn(item, player)) { gear.giveBack(item.id, player); sfx.play('tap'); say(`You put the ${item.name} back.`); }
    else { gear.take(item.id, player); sfx.play('wear'); say(item.bag !== undefined ? `You are wearing the ${item.name}.` : item.forbidden ? `You have the ${item.name}. It is not allowed past the scanner.` : `You have put on the ${item.name}.`); }
    drawRaise();
  }
  function handInWeapons() { if (gear.surrender(player)) { sfx.play('granted'); say('Handed in. Thank you, you may walk through the scanner.'); drawRaise(); } }
  const nearBinArmed = () => !!gear && gear.forbidden() && Math.hypot(me.x - BIN.x, me.z - BIN.z) < 1.8;

  // with a backpack on, what you pick up goes into it (you watch him do it); without one it stays in your hand
  const STOW = 2.6;
  let stow = null;
  function startStow(way, at, then) {   // way 1: put it in; -1: take it out
    const dx = at.x - me.x, dz = at.z - me.z, d = Math.hypot(dx, dz) || 1, from = { x: me.x, z: me.z };
    let spot = way > 0 ? { x: at.x - (dx / d) * 0.6, z: at.z - (dz / d) * 0.6 } : from;
    if (!ok(spot.x, spot.z)) spot = from;
    stow = { way, at: { x: at.x, z: at.z }, from, spot, face: Math.atan2(dx, dz), t: 0, then };
    for (const k in keys) keys[k] = false;
    player.face(stow.face);
  }
  // With more than one thing in reach, the one you are closest to and facing wins. The button's words and what E does both ask here.
  function reachFor() {
    const g = nearGear(), c = nearItem();
    if (g && handsFull()) return c ? { crystal: true } : null;
    if (!g || !c) return g ? { gear: g } : c ? { crystal: true } : null;
    const score = (o) => { const dx = o.x - me.x, dz = o.z - me.z, d = Math.hypot(dx, dz); return d + (d > 0.05 ? 0.5 * (1 + (dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw)) / d) : 0); };
    return score(itemAt) < score(g) ? { crystal: true } : { gear: g };
  }
  const handsFull = () => carrying && !player?.hasBag;
  const carRight = () => jail < 0 && !handsFull() && !suck && !!player && !!car?.near(me.x, me.z);
  // a clear spot on the ground to put something: in front if there is room, otherwise round to the side, never under your feet
  function freeSpot() {
    for (const r of [0.9, 1.25, 0.65]) for (const a of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      const x = me.x - Math.sin(me.yaw + a) * r, z = me.z - Math.cos(me.yaw + a) * r;
      if (ok(x, z)) return { x, z };
    }
    return { x: me.x, z: me.z };
  }
  function pickUp() {
    raised = false; drawRaise();
    carrying = true; buzz([20, 50, 35]); say('You picked up a strange crystal. Nothing from outside is allowed in.');
    if (player?.hasBag) startStow(1, itemAt, () => say('The crystal is in your backpack.')); else { sfx.play('pick'); say('No backpack, so you carry the crystal in your hands. Press E to put it down.'); }
  }
  function putDown() {
    const at = freeSpot();
    const done = () => { carrying = false; Object.assign(itemAt, at); sfx.play('tap'); say('You put the crystal down.'); };
    if (player?.hasBag) startStow(-1, at, done); else done();
  }
  function handIn() {
    const done = () => { carrying = false; Object.assign(itemAt, ITEM_HOME); sfx.play('granted'); say('Handed in. Thank you, you may walk through the scanner.'); };
    if (player?.hasBag) startStow(-1, BIN, done); else done();
  }
  function raiseAlarm() {
    stow = null; don = null; raised = false; alarm = 0; zapped = false; closeConsole(); closeTalk(); if (document.exitPointerLock) document.exitPointerLock();
    warn('ALARM · forbidden item detected', 'warning'); if (!sfx.muted) siren(1.6);
  }
  function toCell() {
    alarm = -1; jail = 30; wake = 4.2; player && player.reset(Math.PI); if (gear && player) gear.surrender(player); drawRaise(); carrying = false; helped = asked = false; accessKey = ''; keyEl.classList.add('hidden'); Object.assign(itemAt, ITEM_HOME);
    Object.assign(me, { x: CELL.x, z: CELL.z, yaw: 0, pitch: 0.02 });
    warn(''); flashEl.style.background = ''; flashEl.style.transition = 'opacity 1.4s ease'; flashEl.style.opacity = '0';
    say('You come round in a cell. Your access pass has been cancelled.');
  }
  function release() {
    jail = -1; cellEl.classList.add('hidden'); warn('');
    Object.assign(me, { x: 0, z: 20, yaw: 0, pitch: 0 });
    say('You are free. Leave outside things outside, then see reception for a new pass.');
  }
  function cellTalk(html) { cellEl.innerHTML = `<div class="wc-head"><b>Guard drone</b><button data-x aria-label="Close">×</button></div>${html}`; cellEl.classList.remove('hidden'); if (document.exitPointerLock) document.exitPointerLock(); }
  function askGuard() {
    if (!cellEl.classList.contains('hidden')) { cellEl.classList.add('hidden'); return; }
    if (helped) return cellTalk('<p>You have had your one chance. Wait for the clock.</p>');
    asked = true;
    cellTalk('<p>Answer well and I will halve your time. What should you do with something you found outside?</p><div class="wc-go"><button data-r="0">Hide it in a pocket</button><button data-r="1">Put it in the hand-in box</button><button data-r="0">Run through the scanner</button></div>');
  }
  cellEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) return cellEl.classList.add('hidden');
    if (b.dataset.r === undefined || !asked) return;
    asked = false; helped = true;
    if (b.dataset.r === '1') { jail /= 2; cellTalk('<p>Correct. Your time is cut in half.</p>'); } else cellTalk('<p>No. Your time stays as it is.</p>');
  });

  // ----- you: third person, as in an open-world game, with the camera over your shoulder (V for your own eyes)
  let player = null, third = true, camD = 3.2;
  const handAt = new THREE.Vector3(), mouthAt = new THREE.Vector3();
  const tools = document.createElement('div'); tools.className = 'walk-tools';
  tools.innerHTML = '<button type="button" data-view>View (V)</button><button type="button" data-look>My look</button><button type="button" data-emote>Emote (B)</button><button type="button" class="hidden" data-drop>Drop (G)</button><button type="button" data-camera>Camera (C)</button><button type="button" data-sound></button><button type="button" class="hidden" data-raise>Raise (F)</button>'; root.appendChild(tools);
  const raiseBtn = tools.querySelector('[data-raise]');
  drawRaise = () => { const armed = !!gear?.hasGun(); if (!armed) raised = false; raiseBtn.classList.toggle('hidden', !armed); raiseBtn.textContent = thumbs(raised ? 'Lower (F)' : 'Raise (F)').replace(' (F)', onTouch.matches ? '' : ' (F)'); };
  const toggleRaise = () => { if (!gear?.hasGun() || don || stow) return; raised = !raised; sfx.play('tap'); drawRaise(); };
  raiseBtn.addEventListener('click', () => { toggleRaise(); raiseBtn.blur(); });
  addEventListener('keydown', (e) => { if (running && !e.repeat && e.code === 'KeyF' && e.target.tagName !== 'INPUT' && !carKey()) toggleRaise(); });
  const soundBtn = tools.querySelector('[data-sound]'), soundLabel = () => {   // five little level bars: standing tall when sound is on, flat when it is off
    soundBtn.innerHTML = `<svg viewBox="0 0 20 14" aria-hidden="true">${(sfx.muted ? [2, 2, 2, 2, 2] : [6, 11, 14, 9, 5]).map((h, i) => `<rect x="${i * 4 + 1}" y="${7 - h / 2}" width="2" height="${h}" rx="1"/>`).join('')}</svg>Sound ${sfx.muted ? 'off' : 'on'}`;
    soundBtn.setAttribute('aria-pressed', String(!sfx.muted));
  };
  soundBtn.addEventListener('click', () => { sfx.setMuted(!sfx.muted); soundLabel(); sfx.play('beep'); soundBtn.blur(); });
  soundLabel();
  const missions = createMissions(root, tools, (kind) => { sfx.play('granted'); buzz(kind === 'all' ? [40, 60, 40, 60, 160] : [25, 50, 40]); }, { race: () => race.begin(), card: () => race.card(), board: () => race.board() });
  const race = createRace(root, {
    restart() { resume.hide(); closeLook(); photo.close(); start(true); },
    open: () => { if (!running) open(); },
    ready: () => running && !opening && loadEl.classList.contains('hidden') && !!player,
    cheer() { sfx.play('granted'); buzz([40, 60, 40, 60, 160]); },
    allDone: () => ['key', 'machine', 'moon', 'rocks', 'spacewalk'].every((id) => !missions.todo(id)),
    portrait: (w, h) => portrait(w, h),
  });
  function portrait(w, h) {   // him in his spacesuit, drawn on his own for the card to share
    if (!player || !renderer) return null;
    const g = player.group, was = { parent: g.parent, at: g.position.clone(), turn: g.rotation.clone(), seen: g.visible, size: g.scale.clone(), ratio: renderer.getPixelRatio() };
    const stage = new THREE.Scene(); stage.background = new THREE.Color(0x0a1630); stage.environment = scene.environment; stage.environmentIntensity = 0.5;
    stage.add(new THREE.HemisphereLight(0xcfe6ff, 0x2a2018, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 4, 3); stage.add(key);
    const eye = new THREE.PerspectiveCamera(30, w / h, 0.1, 20); eye.position.set(0, 1.05, 4.6); eye.lookAt(0, 0.95, 0);
    stage.add(g); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); g.visible = true;
    player.reset(0); player.spacesuit(true); player.head(true);
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    try {
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(stage, eye);
      out.getContext('2d').drawImage(canvas, 0, 0, w, h);
    } finally {
      player.spacesuit(onMoon || (!!journey?.state.active && journey.state.phase === 'walk'));
      if (was.parent) was.parent.add(g); else g.removeFromParent();
      g.position.copy(was.at); g.rotation.copy(was.turn); g.scale.copy(was.size); g.visible = was.seen;
      renderer.setPixelRatio(was.ratio); resize();
    }
    return out;
  }
  // the way to the next mission: where to head from wherever you are standing
  const arrow = createArrow(root, missions);
  function heading() {
    if (onMoon && moon && buggy?.state.mode === 'driving' && !landing?.state.active && !race.active && !photo.state.on && warp < 0 && (moonRace.active || !missions.todo('rocks'))) {
      const to = moonRace.target(); return { x: to.x, z: to.z, y: moon.ground(to.x, to.z) + 3, label: to.label, from: me };
    }
    let id = race.active ? (onMoon ? 'rocks' : 'moon') : missions.next();
    // something that can be done right where you are comes before the order of the list
    if (id && onMoon && missions.todo('rocks')) id = 'rocks';
    if (id && journey?.state.active && missions.todo('spacewalk')) id = 'spacewalk';
    if (!id || jail >= 0 || alarm >= 0 || warp >= 0 || suck || talking || consoleOpen || photo.state.on || resume.asking || !loadEl.classList.contains('hidden') || !player) return null;
    const to = (x, z, label, y = 1.7) => ({ x, y, z, label, from: me });
    if (journey?.state.active) {
      if (id !== 'spacewalk') return null;
      if (journey.state.phase === 'aboard') return { x: -2, y: -0.2, z: -9.5, label: 'Spacesuit', from: journey.cabin.at };
      if (journey.state.phase !== 'walk') return null;
      const from = journey.spacewalk.at; let best = null, d = Infinity;
      for (const j of journey.spacewalk.jobs) { const k = j.fixed ? Infinity : j.at.distanceTo(from); if (k < d) { d = k; best = j; } }
      return best ? { x: best.at.x, y: best.at.y, z: best.at.z, label: 'Repair', from } : null;
    }
    if (onMoon) {
      if (!moon || landing?.state.active) return null;
      const up = (x, z, label) => to(x, z, label, moon.ground(x, z) + 1.2);
      if (moon.ship.inside(me.x, me.z, moon.you.y)) { const w = moon.ship.world(0, 7); return up(w.x, w.z, 'Way out'); }
      if (id === 'rocks' || id === 'moon') {
        let best = null, d = Infinity;
        for (const n of moon.samples) { const k = n.taken ? Infinity : Math.hypot(n.x - me.x, n.z - me.z); if (k < d) { d = k; best = n; } }
        if (best) return up(best.x, best.z, 'Moon rock');
        const site = moon.apollo.next(me.x, me.z);
        return site ? up(site.x, site.z, 'Apollo 11') : null;
      }
      return up(moon.gateAt.x, moon.gateAt.z, 'Way home');
    }
    const [a, b] = rel(me.x, me.z), hall = Math.hypot(a, b) < 14.5, lobby = !hall && Math.abs(me.x) < 12.6 && me.z < 10.4 && me.z > -7.6, corridor = !hall && Math.abs(me.x) < 3 && me.z <= -7.6 && me.z > -23.5;
    if (id === 'key' || (id === 'machine' && !accessKey)) return lobby ? to(DESK.x, DESK.z + 0.8, 'Reception') : to(0, 10.3, 'Lab door');
    if (id === 'machine') {
      if (hall) return powered ? to(HALL.x, HALL.z, 'Time machine', 3) : to(SW.x, SW.z, 'Light switch');
      if (corridor) return to(0, -24, 'Lab hall');
      return lobby ? to(0, -7.5, 'Gate') : to(0, 10.3, 'Lab door');
    }
    if (hall) return to(0, -22, 'Way out');
    if (corridor) return to(0, -6.5, 'Way out');
    if (lobby) return to(0, 10.8, 'Way out');
    if (id === 'spacewalk') { const f = journey.rocket.foot; return to(f.x, f.z, 'Rocket', 3); }
    if (vault && !vault.within(me.x, me.z)) return to(vault.door[0], vault.door[1], 'Moon gate', 1.5);
    return to(HOME_GATE.x, HOME_GATE.z, 'Moon gate', 3);
  }
  // where you had got to, kept on this device, so that coming back you can carry on from there
  const resume = createResume(root, {
    snapshot() {
      if (!player || race.active || jail >= 0 || alarm >= 0 || warp >= 0 || suck || carrying) return null;
      const key = accessKey;
      if (journey?.state.active) return ['aboard', 'walk'].includes(journey.state.phase) ? { place: 'station', key } : null;
      if (onMoon) {
        if (!moon) return null;
        if (landing?.state.active) return landing.state.phase === 'fly' || landing.state.phase === 'door' ? { place: 'moon', key, fresh: true } : null;
        return { place: 'moon', key, x: me.x, z: me.z, yaw: me.yaw, y: moon.you.y, rocks: moon.samples.map((n) => n.taken) };
      }
      if (deck > 0.05 || (!key && Math.hypot(me.x, me.z - 27) < 7)) return null;   // still on the road where everybody starts
      return { place: 'earth', key, powered, x: me.x, z: me.z, yaw: me.yaw };
    },
    restore(s) {
      accessKey = typeof s.key === 'string' ? s.key.slice(0, 12) : '';
      if (accessKey) { keyEl.innerHTML = KEY_ART; keyEl.querySelector('b').textContent = accessKey; keyEl.classList.remove('hidden'); }
      const num = (v) => Number.isFinite(v);
      if (s.place === 'station') {
        gear.hide(true); journey.launch(); beginTrip();
        journey.state.phase = 'aboard'; journey.state.t = 0; journey.cabin.enter(me, 'capsule');
      } else if (s.place === 'moon') {
        toMoon();
        if (onMoon && !s.fresh && num(s.x) && num(s.z) && num(s.y)) {
          landing.stop(); jumpEl.textContent = 'JUMP'; jumpEl.classList.remove('thrust'); Object.assign(me, moon.doorstep); player.reset(me.yaw + Math.PI); if (shade) shade.visible = true;
          (s.rocks || []).forEach((got, i) => { const n = moon.samples[i]; if (n && got) { n.taken = true; n.g.visible = false; } });
          Object.assign(me, { x: s.x, z: s.z, yaw: num(s.yaw) ? s.yaw : 0 }); Object.assign(moon.you, { y: s.y, held: true });
        }
      } else if (num(s.x) && num(s.z)) {
        powered = !!s.powered;
        if (ok(s.x, s.z)) Object.assign(me, { x: s.x, z: s.z, yaw: num(s.yaw) ? s.yaw : 0 });
      }
      say('Welcome back.');
    },
    where(s) {
      if (s.place === 'station') return 'At the space station';
      if (s.place === 'moon') { const n = (s.rocks || []).filter(Boolean).length; return n ? `On the Moon · ${n} of 5 rocks found` : 'On the Moon'; }
      if (Math.hypot(s.x - HALL.x, s.z - HALL.z) < 14.5) return 'In the lab hall, by the time machine';
      if (Math.abs(s.x) < 12.6 && s.z < 10.4 && s.z > -23.5) return 'Inside the secret lab';
      return s.key ? 'Outside the lab, with your access key' : 'Outside the lab';
    },
    fresh() { accessKey = ''; keyEl.classList.add('hidden'); powered = false; },
  });
  addEventListener('pagehide', () => { if (running) resume.save(); });
  document.addEventListener('visibilitychange', () => { if (running && document.hidden) resume.save(); });
  const lookEl = document.createElement('div'); lookEl.className = 'walk-console walk-look hidden'; root.appendChild(lookEl);
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  function drawLook() {
    const l = player.look, dots = (part, list) => list.map((c, i) => `<button class="dot${l[part] === i ? ' on' : ''}" data-${part}="${i}" style="background:${hex(c)}" aria-label="${part} ${i + 1}"></button>`).join('');
    const own = !l.char, st = player.bodyState(), mine = player.bodyStyle(), parts = player.bodyParts();
    const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const slide = (label, key, min, max, value, part) => `<label class="wl-slide"><span>${label}</span><input type="range" min="${min}" max="${max}" step="0.01" value="${value}" data-key="${key}"${part === undefined ? '' : ` data-part="${esc(part)}"`}></label>`;
    const custom = own ? '' : st === 'failed' ? '<p>This character could not be loaded. Check your internet and pick it again.</p>' : st !== 'ready' ? '<p>Getting this character…</p>'
      : slide('Height', 'size', 0.8, 1.2, mine.size || 1) + parts.map((n, i) => `${parts.length > 1 ? `<p>${esc(n.replace(/[_\d]+/g, ' ').trim() || `Part ${i + 1}`)}</p>` : ''}${slide('Colour', 'hue', 0, 1, mine.parts?.[n]?.hue || 0, n)}${slide('Brightness', 'light', 0.4, 1.8, mine.parts?.[n]?.light || 1, n)}`).join('') + '<div class="wc-go"><button data-plain>Back to how it came</button></div>';
    const who = `<p>Character</p><div class="wc-go wl-who"><button class="${own ? 'on' : ''}" data-char="">Original</button>${CHARACTERS.map((c) => `<button class="${l.char === c.id ? 'on' : ''}" data-char="${c.id}">${c.name}</button>`).join('')}</div>`;
    const credit = `<p class="walk-credit">Characters from Sketchfab: ${[...CHARACTERS, ...MOON_SUITS].map((c) => `<a href="${c.link}" target="_blank" rel="noopener">${c.name}</a> by ${c.by}`).join(', ')}. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, resized and re-animated for this app.</p>`;
    lookEl.innerHTML = `<div class="wc-head"><b>${picking ? 'Choose your character' : 'My look'}</b><button data-x aria-label="Close">×</button></div>${picking ? '<button class="wl-play" data-play>Play</button>' : ''}${who}${custom}${!own ? credit : `<p>Skin</p><div class="wc-go">${dots('skin', SKINS)}</div><p>Head</p><div class="wc-go">${HEADS.map((h) => `<button class="${l.head === h ? 'on' : ''}" data-head="${h}">${{ bald: 'Bald', hair: 'Short hair', cap: 'Cap' }[h]}</button>`).join('')}</div><p>Bag</p><div class="wc-go">${BAG_STYLES.map((n, i) => `<button class="${l.bag >= 0 && l.bagStyle === i ? 'on' : ''}" data-style="${i}">${n}</button>`).join('')}<button class="${l.bag < 0 ? 'on' : ''}" data-bag="-1">None</button></div><p>Bag colour</p><div class="wc-go">${dots('bag', BAGS)}</div><p>Jacket</p><div class="wc-go">${dots('jacket', JACKETS)}</div><p class="walk-credit">Models: <a href="https://sketchfab.com/3d-models/8cab1cbeb82c4396a154f9fc8771417b" target="_blank" rel="noopener">Low-Poly M4a1</a> and <a href="https://sketchfab.com/3d-models/117f542d21954ae0a59afaedadcff338" target="_blank" rel="noopener">Low-Poly M1911</a> by TastyTony, <a href="https://sketchfab.com/3d-models/007f62827476419aa9ff3fc680e63bf9" target="_blank" rel="noopener">Olive Tactical Backpack</a> by dr3wgazmik. <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, resized for this app.</p>${credit}`}`;
  }
  // emotes: a small menu, on the Emote button or B
  const EMOTE_LIST = [['wave', 'Wave'], ['dance', 'Dance'], ['salute', 'Salute'], ['sit', 'Sit']];
  const emoteEl = document.createElement('div'); emoteEl.className = 'walk-emotes hidden';
  emoteEl.innerHTML = EMOTE_LIST.map(([id, name], i) => `<button type="button" data-do="${id}">${name} <small>${i + 1}</small></button>`).join('');
  root.appendChild(emoteEl);
  const closeEmotes = () => emoteEl.classList.add('hidden');
  const canEmote = () => running && !!player && !car?.busy && !buggy?.busy && jail < 0 && alarm < 0 && warp < 0 && wake <= 0 && !suck && !stow && !don && !carrying && !talking && !consoleOpen && !inStudio && !photo.state.on && !handover?.active && !journey?.state.active && !landing?.state.active && loadEl.classList.contains('hidden');
  function toggleEmotes() {
    if (!emoteEl.classList.contains('hidden')) return closeEmotes();
    if (!canEmote()) return;
    closeLook(); if (document.exitPointerLock) document.exitPointerLock(); emoteEl.classList.remove('hidden');
  }
  function doEmote(id) {
    closeEmotes();
    if (!canEmote()) return;
    third = true; sfx.play('emote'); player.emote(id, me.yaw);
  }
  emoteEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { b.blur(); doEmote(b.dataset.do); } });
  for (const type of ['pointerdown', 'pointerup']) emoteEl.addEventListener(type, (e) => e.stopPropagation());
  // dropping: whatever you took from the field gear can be left wherever you stand. G or the Drop button
  const dropEl = document.createElement('div'); dropEl.className = 'walk-emotes walk-drops hidden'; root.appendChild(dropEl);
  const closeDrops = () => dropEl.classList.add('hidden');
  const canDrop = () => canEmote() && !onMoon && !!gear;
  const droppable = () => (gear && player ? gear.items.filter((i) => gear.worn(i, player)) : []);
  function toggleDrops() {
    if (!dropEl.classList.contains('hidden')) return closeDrops();
    const list = canDrop() ? droppable() : [];
    if (!list.length) return;
    closeEmotes(); closeLook();
    if (list.length === 1) return dropIt(list[0].id);
    if (document.exitPointerLock) document.exitPointerLock();
    dropEl.innerHTML = list.map((i, n) => `<button type="button" data-id="${i.id}">${i.name[0].toUpperCase() + i.name.slice(1)} <small>${n + 1}</small></button>`).join('');
    dropEl.classList.remove('hidden');
  }
  function dropIt(id) {
    closeDrops();
    const item = droppable().find((i) => i.id === id);
    if (!item || !canDrop()) return;
    let x = me.x, z = me.z;   // a step in front of you, or nearer if something is in the way
    for (const far of [0.8, 0.45]) { const fx = me.x - Math.sin(me.yaw) * far, fz = me.z - Math.cos(me.yaw) * far; if (ok(fx, fz)) { x = fx; z = fz; break; } }
    gear.drop(id, player, x, z, deck, me.yaw); raised = false; drawRaise(); sfx.play('tap'); say(`You dropped the ${item.name}.`);
  }
  dropEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { b.blur(); dropIt(b.dataset.id); } });
  for (const type of ['pointerdown', 'pointerup']) dropEl.addEventListener(type, (e) => e.stopPropagation());
  // in the car: siren and horn
  carCam = { shake: 0 };
  const carEl = document.createElement('div'); carEl.className = 'walk-car hidden';
  carEl.innerHTML = '<button type="button" data-siren>Siren<small>L</small></button><button type="button" data-horn>Horn<small>H</small></button><button type="button" data-chase>Chase<small>T</small></button>';
  carEl.querySelector('[data-chase]').addEventListener('click', () => { if (chase && !chase.active) chase.begin(); });
  root.appendChild(carEl);
  function carBar(on) {
    carEl.querySelector('[data-chase]').classList.toggle('hidden', !!chase?.active);
    if (carEl.classList.contains('hidden') === on) carEl.classList.toggle('hidden', !on);
    if (on) carEl.firstElementChild.classList.toggle('on', car.state.siren);
  }
  carEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); const b = e.target.closest('button'); if (!b || !car) return;
    if ('siren' in b.dataset) car.toggleSiren(); else { car.horn(true); try { b.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) carEl.addEventListener(type, (e) => { e.stopPropagation(); car?.horn(false); });
  addEventListener('keyup', (e) => { if (e.code === 'KeyH') car?.horn(false); });
  let picking = false;   // the first visit: you choose who to be before you set off
  const closeLook = () => {
    lookEl.classList.add('hidden');
    if (picking) { picking = false; try { localStorage.setItem('lab-picked', '1'); } catch (e) { /* asked again next time */ } }
  };
  function offerCharacters() {
    try { if (localStorage.getItem('lab-picked')) return; } catch (e) { return; }
    if (!player || resume.asking || race.waiting || race.active || onMoon) return;
    picking = true; third = true; if (document.exitPointerLock) document.exitPointerLock();
    player.onBody(drawLook); drawLook(); lookEl.scrollTop = 0; lookEl.classList.remove('hidden');
  }
  let studio = null, inStudio = false, studioDrag = null;
  function studioNow() {   // My look takes you to the character lab, unless you are somewhere you cannot just step out of
    const on = !lookEl.classList.contains('hidden') && !!player && !onMoon && !journey?.state.active && jail < 0 && alarm < 0 && warp < 0 && !suck;
    if (on !== inStudio) {
      inStudio = on; studioDrag = null; root.classList.toggle('studio', on);
      if (on) { studio ||= createStudio(scene.environment); studio.reset(); player.head(true); }
    }
    return on;
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) root.addEventListener(type, (e) => {
    if (!inStudio || (e.target !== canvas && !studioDrag)) return;
    if (lookEl.contains(e.target) && !studioDrag) return;
    e.stopPropagation();
    const x = touchAt(e).x;
    if (type === 'pointerdown') { studioDrag = { id: e.pointerId, x }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } }
    else if (type === 'pointermove') { if (studioDrag?.id === e.pointerId) { studio.turn((x - studioDrag.x) * 0.012); studioDrag.x = x; } }
    else studioDrag = null;
  }, true);
  canvas.addEventListener('click', (e) => { if (inStudio) e.stopImmediatePropagation(); }, true);
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !player || 'sound' in b.dataset || 'raise' in b.dataset) return; b.blur();
    if ('emote' in b.dataset) { closeDrops(); return toggleEmotes(); }
    if ('drop' in b.dataset) return toggleDrops();
    closeEmotes(); closeDrops();
    if ('missions' in b.dataset) return closeLook();
    if ('view' in b.dataset) third = !third;
    else if ('camera' in b.dataset) { if (photo.state.on) photo.close(); else if (canPhoto()) { closeLook(); photo.open(); } }
    else if (lookEl.classList.contains('hidden')) { if (document.exitPointerLock) document.exitPointerLock(); third = true; drawLook(); lookEl.classList.remove('hidden'); } else closeLook();
  });
  lookEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if ('x' in d || 'play' in d) return closeLook();
    if ('plain' in d) player.restyle(null);
    else if (d.char !== undefined) { player.onBody(drawLook); player.set('char', d.char); }
    else if (d.skin !== undefined) player.set('skin', Number(d.skin)); else if (d.jacket !== undefined) player.set('jacket', Number(d.jacket)); else if (d.head) player.set('head', d.head); else if (d.bag !== undefined) player.set('bag', Number(d.bag)); else if (d.style !== undefined) { player.set('bagStyle', Number(d.style)); if (player.look.bag < 0) player.set('bag', 0); }
    drawLook();
  });
  lookEl.addEventListener('input', (e) => {
    const t = e.target; if (!t.dataset?.key) return;
    player.restyle(t.dataset.part === undefined ? { key: t.dataset.key, value: Number(t.value) } : { part: t.dataset.part, key: t.dataset.key, value: Number(t.value) });
  });
  for (const type of ['keydown', 'pointerdown']) lookEl.addEventListener(type, (e) => e.stopPropagation());
  // where the camera may be: inside the same rooms you can be in, so it never looks through a wall
  function roomFor(x, z) {
    if (jail >= 0) return x > -2.8 && x < 2.8 && z > -1.5 && z < 2.75;
    if (vault?.wall(x, z, me)) return false;
    if (Math.abs(x) < 12.1 && z > -7.9 && z < 10.05) return true;          // the lobby
    if (Math.abs(x) < 1.6 && z >= 10.05 && z <= 11) return true;          // the doorway
    if (Math.abs(x) < 2.35 && z > -24.5 && z <= -7.9) return true;        // the corridor
    const d = Math.hypot(...rel(x, z));
    if (d < 13.8) return true;                                            // the hall
    return d > 14.6 && (z > 10.9 || Math.abs(x) > 12.8 || z < -23.4 || (z < -8.6 && Math.abs(x) > 3.6));     // outdoors
  }
  function placeCamera(dt) {
    const jailed = jail >= 0, aiming = atRange && raised, far = jailed ? 1.7 : stow || don ? 2.3 : aiming ? 1.9 : 3.2, narrow = camera.aspect < 0.8;
    const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw), cp = Math.cos(me.pitch), sp = Math.sin(me.pitch);
    // over the right shoulder, if there is room for that
    let side = narrow ? (aiming ? 0.34 : 0.2) : aiming ? 0.85 : 0.5;
    if (!roomFor(me.x + cy * side, me.z - sy * side)) side = 0;
    const px = me.x + cy * side, pz = me.z - sy * side;
    let d = 0.3;
    while (d < far && roomFor(px + sy * cp * (d + 0.25), pz + cy * cp * (d + 0.25))) d += 0.1;
    camD = d < camD ? d : camD + (d - camD) * Math.min(1, dt * 5);   // come in at once, drift out gently
    camera.position.set(px + sy * cp * camD, Math.max(0.35, Math.min(jailed ? 3.2 : 6, 1.72 - sp * camD)), pz + cy * cp * camD);
  }

  // the glow round the lights costs some speed: it is left off on touch screens, and switched off if the frames drag
  let glow = null, slow = 0, shade = null;
  // on a phone that cannot keep up, the picture is drawn at a lower resolution, a step at a time
  const auto = createAutoQuality(4, (level) => { renderer.setPixelRatio(Math.min(devicePixelRatio, [2, 1.6, 1.35, 1.15][level])); resize(); });

  // handing your ID over: the officer's moving arm, and the camera swinging round to watch
  let handover = null, officerArm = null, officerGrip = null;
  const armRest = new THREE.Vector3(), gripAt = new THREE.Vector3(), mineAt = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const armTurn = new THREE.Quaternion(), camWant = new THREE.Quaternion(), camMat = new THREE.Matrix4();
  function playHandover(h, dt) {
    // you step up to the drawer and face the glass
    me.x = h.from.x + (h.spot.x - h.from.x) * h.walk; me.z = h.from.z + (h.spot.z - h.from.z) * h.walk;
    me.yaw = h.from.yaw * (1 - h.walk); me.pitch += (-0.12 - me.pitch) * Math.min(1, dt * 3);
  }
  function poseHandover(h) {
    if (player) { player.reach(handover.myTarget(tmpA), h.mine); }
    if (officerArm && officerGrip) {
      // turn and stretch his arm from the shoulder so that his hand arrives where it is wanted
      const shoulder = officerArm.getWorldPosition(tmpA), rest = tmpB.copy(armRest);
      const want = handover.hisTarget(gripAt, h.lift).sub(shoulder), len = want.length();
      armTurn.setFromUnitVectors(rest.clone().normalize(), want.normalize());
      officerArm.quaternion.identity().slerp(armTurn, h.his);
      officerArm.scale.setScalar(1 + (Math.max(0.85, Math.min(1.25, len / rest.length())) - 1) * h.his);
      officerArm.updateMatrixWorld(true);
    }
    if (officerHead) officerHead.rotation.x = 0.42 * h.look;
    handover.place(h.t, player?.hand(mineAt), officerGrip?.getWorldPosition(gripAt));
    if (h.cam > 0) {
      camMat.lookAt(handover.view, handover.aim, camera.up); camWant.setFromRotationMatrix(camMat);
      camera.position.lerp(handover.view, h.cam); camera.quaternion.slerp(camWant, h.cam);
    }
  }

  // ---------------------------------------------------------------- where you may stand
  const R = (x, z, x0, x1, z0, z1, m) => x > x0 + m && x < x1 - m && z > z0 + m && z < z1 - m;   // inside a rectangle, kept m away from its edges
  const rel = (x, z) => [x - HALL.x, z - HALL.z];
  function blocked(x, z) {   // lab furniture, in the hall's own coordinates
    const [a, b] = rel(x, z);
    if (R(a, b, -7.0, 7.4, -2.1, 2.1, -0.3)) return true;                            // the time machine
    if (R(a, b, -11, 6, -13, -2.6, -0.3)) return true;                                  // the starship gantry
    if (Math.hypot(a - 7.6, b + 8.6) < 3.4) return true;                                // the portal ring
    if (Math.hypot(a - 10.8, b + 5) < 1.4) return true;
    for (const [tx, tz] of [[-9.4, -2.6], [9.6, -3.0], [-6.5, 7.8]]) if (Math.hypot(a - tx, b - tz) < 1.9) return true;   // blueprint tables
    return false;
  }
  const lumps = [];   // the desert's rocks and dunes, as [x, z, half width, half depth]
  // solid things, measured off what is drawn. Boxes: [x from, x to, z from, z to]; posts: [x, z, radius]
  const BOXES = [
    [14.9, 16.9, -2.9, -1.9], [15.4, 17.4, 3.6, 4.6], [14.4, 15.9, 9.9, 10.9], [-15.4, -14.4, 9.1, 12.4],   // the units beside the lab
    [-9.4, -6.4, 1.05, 1.95], [6.6, 8.1, 5.2, 6.8],                                                           // the benches in the lobby
  ];
  const POSTS = [[-3, 14.35, 0.5], [3, 14.35, 0.5], [9, -6, 0.88], [-9, 6, 0.88], [9, 6, 0.88]];              // the canopy's pillars, the lobby's
  const ENGINES = [[20.5, 24.6, 48.6, 51.4], [20.5, 24.6, 52.6, 55.4]];                                       // the back of the parked ship
  const CAR_ONLY = [[-17.4, -14.4, 58.9, 61.1]], CAR_SHIP = [[8, 20.6, 46.6, 57.4], [20, 24.7, 48.4, 55.6]];  // the lift's foot; the ship, ramp and all
  const inBox = (x, z, list) => list.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  let parking = null, vault = null;
  function ok(x, z) {
    if (parking?.blocks(x, z) || vault?.blocks(x, z)) return false;
    if (jail >= 0) return prison.ok(x, z);
    if (journey?.walk.blocks(x, z, deck)) return false;
    if (Math.abs(z - SCAN_Z) < 0.45 && Math.abs(x) > 1.85 && Math.abs(x) < 12.6) return false;   // the scanner is the only way in
    if (gear && gear.solid(x, z)) return false;
    if (car && car.blocks(x, z)) return false;
    if (range && range.solid(x, z)) return false;
    if (inBox(x, z, BOXES) || POSTS.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r)) return false;
    if (journey?.state.parked && deck < 0.5 && inBox(x, z, ENGINES)) return false;
    if (x > HOME_GATE.x - 0.02 && x < HOME_GATE.x + 0.5 && Math.abs(z - HOME_GATE.z) < 1.3) return false;   // and its sealed back
    if (Math.abs(x - HOME_GATE.x) < 0.6 && Math.abs(z - HOME_GATE.z) > 0.4 && Math.abs(z - HOME_GATE.z) < 2.0) return false;   // the gate's frame
    if (check && check.solids.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)) return false;
    if (!accessKey && z < -6.6 && z > -25 && Math.abs(x) < 3) return false;           // the gate to the corridor is locked
    if (lobbyTech && lobbyTech.solids.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)) return false;
    if (R(x, z, -12.3, 12.3, -8, 10, 0.4)) return !(Math.abs(x - 5) < 1.1 && Math.abs(z) < 1.1) && !R(x, z, -10, -3, -8, -3.6, -0.22);   // the lobby (minus the globe and the glassed-in security desk)
    if (R(x, z, -1.8, 1.8, 9, 11.6, 0.4)) return true;                                  // the doorway
    if (R(x, z, -2.6, 2.6, -25, -6, 0.4)) return true;                                // the corridor
    const [a, b] = rel(x, z); if (Math.hypot(a, b) < 13.1) return !blocked(x, z);       // the lab hall
    if (R(x, z, -12.6, 12.6, -8.2, 10.6, -0.4) || R(x, z, -2.9, 2.9, -25, -8, -0.4) || Math.hypot(a, b) < 14.5) return false;   // the building from the outside: lobby, corridor, hall
    if (R(x, z, -4.5, 4.5, 11, 15, -0.2)) return true;   // under the canopy (its pillars are among the posts)
    if (outside && (outside.onPad(x, z) || outside.solids.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r))) return false;
    if (lumps.some(([lx, lz, rx, rz]) => ((x - lx) / rx) ** 2 + ((z - lz) / rz) ** 2 < 1)) return false;   // rocks and dunes
    return Math.abs(x) < 170 && z < 170 && z > -170;
  }
  // where the car may roll: anywhere you could walk, but not into the lab, the wormhole or the ship
  function carClear(x, z, theirs = false) {
    if (theirs && Math.hypot(x - car.state.x, z - car.state.z) < 2.4) return false;
    const [a, b] = rel(x, z);
    if (Math.hypot(a, b) < 14.6 || R(x, z, -12.9, 12.9, -8.6, 10.9, 0) || R(x, z, -3.5, 3.5, -25, -8, 0)) return false;   // the lab: lobby, corridor, hall
    if (inBox(x, z, CAR_ONLY) || (journey?.state.parked && inBox(x, z, CAR_SHIP))) return false;
    if (vault?.within(x, z)) return false;                                                                                 // the wormhole's containment is on foot only
    if (!theirs && chase?.blocks(x, z)) return false;
    if (car.blocks(x, z)) return true;
    return ok(x, z);
  }
  // a change of camera is a move, not a cut: remember where it was and glide from there
  let ease = null;
  function easeFrom() { ease = { p: camera.position.clone(), q: camera.quaternion.clone(), t: 0 }; }
  function easeCam(dt) {
    if (!ease) return;
    ease.t += dt;
    const k = Math.min(1, ease.t / 0.9), e = k * k * (3 - 2 * k);
    if (k >= 1) { ease = null; return; }
    camera.position.lerpVectors(ease.p, camera.position.clone(), e);
    const to = camera.quaternion.clone(); camera.quaternion.copy(ease.q).slerp(to, e);
  }
  function driveFrame(dt, fx, fz) {
    const st = car.state, driving = st.mode === 'driving';
    if (chase?.counting) fx = fz = 0;
    const got = car.update(dt, clock, me, { fx, fz, brake: !!keys.Space || jumpBtn });
    chase?.update(dt);
    parking?.update(dt, me, car); vault?.update(dt, clock, me, { walking: false });
    deck = 0; hop.y = hop.v = 0; root.classList.toggle('in-car', car.busy);
    if (driving) { me.x = st.x; me.z = st.z; if (got.crash) { buzz(60); carCam.shake = Math.min(0.5, got.crash * 0.025); } }
    else if (got.pose) {
      me.x = got.x; me.z = got.z;
      player.update(dt, clock, me.x, me.z, got.pose.sit > 0.2 ? 0 : got.dx, got.pose.sit > 0.2 ? 0 : got.dz, got.face, false);
      player.aimBody(got.face); car.pose(got.pose);
      player.group.visible = got.pose.shown;
      gear?.pose(player, 0, false, 0);
      if (got.done === 'out') { player.group.visible = true; me.yaw = got.face + Math.PI; me.pitch = -0.1; camD = 3.2; say('Parked. Walk up to it and press F to get back in.'); }
    }
    if (got.done) easeFrom();
    if (got.done === 'in') { me.yaw = st.h + Math.PI; me.pitch = -0.16; say(onTouch.matches ? 'Drive with the stick. BRAKE stops you. Tap Get out to leave.' : 'W drive · S brake and reverse · A D steer · Space handbrake · L siren · H horn · F get out'); hintT = 8; }
    if (driving) player.group.visible = false;
    if (shade) { shade.visible = !driving && !!got.pose?.shown && got.pose.sit < 0.6; shade.position.set(me.x, 0.045, me.z); }
    // the camera stays wherever you turn it, and swings round with the car so that view holds through a corner
    if (driving && carCam.h !== undefined) me.yaw += Math.atan2(Math.sin(st.h - carCam.h), Math.cos(st.h - carCam.h));
    carCam.h = driving ? st.h : undefined;
    car.cockpit(driving && !third);
    if (driving && !third) {
      const eye = car.world(0.485, 0.05); camera.position.set(eye.x, 1.25, eye.z); camera.rotation.set(me.pitch, me.yaw, 0);
    } else {
      let yaw = me.yaw, pitch = me.pitch, far = 7.6 + Math.abs(st.v) * 0.05, up = 1.5;
      if (!driving) { yaw = st.h + Math.PI / 2 + 0.95; pitch = -0.16; far = 4.1; up = 1.05; }
      const tx = driving ? st.x : car.world(1.2, -0.2).x, tz = driving ? st.z : car.world(1.2, -0.2).z;
      camera.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * far, Math.max(0.5, up - Math.sin(pitch) * far), tz + Math.cos(yaw) * Math.cos(pitch) * far);
      camera.lookAt(tx, up, tz);
    }
    if (carCam.shake > 0.002) { carCam.shake *= Math.exp(-dt * 7); if (!calm()) { camera.position.x += (Math.random() - 0.5) * carCam.shake; camera.position.y += (Math.random() - 0.5) * carCam.shake; } }
    const fov = baseFov() + (driving ? Math.abs(st.v) * 0.28 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
    if (got.done === 'out') { camera.fov = baseFov(); camera.updateProjectionMatrix(); }
    if (outside) outside.update(clock);
    journey?.walk.update(clock, dt);
    tick.forEach((f) => f(clock, dt));
    for (const el of [fireBtn, crossEl, scoreEl]) el.classList.add('hidden');
    jumpEl.classList.toggle('hidden', !driving); if (driving && jumpEl.textContent !== 'BRAKE') jumpEl.textContent = 'BRAKE';
    tools.querySelector('[data-drop]').classList.add('hidden');
    useBtn.classList.toggle('hidden', !driving); if (driving) setPrompt('Get out (F)');
    carBar(driving);
    const line = driving ? `${Math.round(Math.abs(st.v) * 3.6)} km/h${st.v < -0.5 ? ' · reverse' : ''}` : '';
    if (hintT > 0) { hintT -= dt; placeEl.textContent = hint; } else if (placeEl.textContent !== line) placeEl.textContent = line;
    placeName = '';
    if (!car.busy) carBar(false);
    easeCam(dt);
    if (glow) { glow.render(scene); slow = Math.max(0, slow + (dt > 0.034 ? dt : -dt * 2)); if (slow > 3) glow = null; } else renderer.render(scene, camera);
    photo.take(canvas);
  }
  function where() {
    if (jail >= 0) return 'Detention cell';
    const { x, z } = me;
    if (z > 10.6 || Math.abs(x) > 12.6 || z < -23) { const [a, b] = rel(x, z); return Math.hypot(a, b) < 14.5 ? 'The lab hall' : range?.inZone(x, z) ? 'Shooting range' : 'Outside, in the desert'; }
    if (z > 9) return 'The entrance';
    if (z > -8) return 'The lobby';
    return z > -23 ? 'The corridor' : 'The lab hall';
  }

  // ---------------------------------------------------------------- little canvas helpers
  const tex = (w, h, draw, rep, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const sign = (title, sub, w, h, color = '#6ff2ff') => {
    const t = tex(1024, Math.round(1024 * h / w), (c, W, H) => {
      c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H); c.strokeStyle = color; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20);
      c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${Math.round(H * (sub ? 0.34 : 0.42))}px 'Space Grotesk', Arial, sans-serif`; c.fillText(title, W / 2, sub ? H * 0.38 : H / 2);
      if (sub) { c.font = `500 ${Math.round(H * 0.17)}px 'Space Grotesk', Arial, sans-serif`; c.fillStyle = 'rgba(223,249,255,0.8)'; c.fillText(sub, W / 2, H * 0.74); }
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  };

  function build() {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, coarse.matches ? 2 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1226); scene.fog = new THREE.FogExp2(0x0e1730, 0.0105);
    camera = new THREE.PerspectiveCamera(72, 1, 0.1, 900); camera.rotation.order = 'YXZ';
    const real = surfaces(), env = reflections(renderer);
    scene.environment = env; scene.environmentIntensity = 0.14; renderer.toneMappingExposure = 0.95;
    if (!('ontouchstart' in window)) glow = makeGlow(renderer, scene, camera);

    // ----- night sky, stars and moon
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.MeshBasicMaterial({ fog: false, side: THREE.BackSide, map: tex(4, 256, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02040c'); g.addColorStop(0.5, '#0a1430'); g.addColorStop(0.78, '#25365e'); g.addColorStop(0.92, '#6a5a6a'); g.addColorStop(1, '#8a6a58'); c.fillStyle = g; c.fillRect(0, 0, W, H); }) }));
    scene.add(sky);
    const sp = new Float32Array(2400 * 3); for (let i = 0; i < 2400; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), y = Math.abs(u) * 0.95 + 0.05; sp[i * 3] = Math.cos(a) * r * 480; sp[i * 3 + 1] = y * 480; sp[i * 3 + 2] = Math.sin(a) * r * 480; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));
    const moon = new THREE.Mesh(new THREE.CircleGeometry(16, 40), new THREE.MeshBasicMaterial({ color: 0xf4f0e0, fog: false })); moon.position.set(-190, 230, -260); moon.lookAt(0, 0, 0); scene.add(moon);
    const sun = new THREE.DirectionalLight(0x9fb6ff, 0.95); sun.position.set(-60, 90, 40); scene.add(sun);
    scene.add(new THREE.HemisphereLight(0x7f96d8, 0x3a2c20, 0.85));

    // ----- ground: sand, dunes, rocks, the lit road
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ ...real.sand, roughness: 1, envMapIntensity: 0.25 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
    lumps.length = 0;
    const duneMat = new THREE.MeshStandardMaterial({ color: 0x8a7050, roughness: 1 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + Math.random() * 0.3, r = 120 + Math.random() * 90; const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), duneMat); d.scale.set(40 + Math.random() * 40, 7 + Math.random() * 9, 28 + Math.random() * 25); d.position.set(Math.cos(a) * r, -2, Math.sin(a) * r - 20); while (Math.hypot((d.position.x + 5) / d.scale.x, (d.position.z - 80) / d.scale.z) < 1.7) { d.position.x += Math.cos(a) * 10; d.position.z += Math.sin(a) * 10; } scene.add(d);   /* none in front of the launch pad */ lumps.push([d.position.x, d.position.z, d.scale.x * 0.95, d.scale.z * 0.95]); }
    const rockGeo = new THREE.DodecahedronGeometry(1, 0), rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 1, flatShading: true }), 90), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 90; i++) {
      let x, z; do { x = (Math.random() - 0.5) * 260; z = (Math.random() - 0.5) * 260 - 20; } while ((Math.abs(x) < 34 && z > -62 && z < 70) || (x > 0 && x < 56 && z > 60 && z < 98));   // keep the building, the hall and the road clear
      const s = 0.4 + Math.random() * Math.random() * 3.2; e.set(Math.random() * 3, Math.random() * 6, Math.random() * 3); q.setFromEuler(e);
      mx.compose(new THREE.Vector3(x, s * 0.3, z), q, new THREE.Vector3(s * 1.3, s, s * 1.1)); rocks.setMatrixAt(i, mx);
      if (s > 0.5) {   // as wide as this rock really is, the way it happens to be lying
        let rx = 0, rz = 0; const pt = new THREE.Vector3(), verts = rockGeo.attributes.position;
        for (let k = 0; k < verts.count; k++) { pt.fromBufferAttribute(verts, k).applyMatrix4(mx); rx = Math.max(rx, Math.abs(pt.x - x)); rz = Math.max(rz, Math.abs(pt.z - z)); }
        lumps.push([x, z, rx * 0.93, rz * 0.93]);
      }
    } scene.add(rocks);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 150), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1, map: tex(64, 256, (c, W, H) => { c.fillStyle = '#4a5260'; c.fillRect(0, 0, W, H); c.fillStyle = '#6ff2ff'; for (let y = 0; y < H; y += 64) c.fillRect(W / 2 - 2, y + 8, 4, 30); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(2, 0, 2, H); c.fillRect(W - 4, 0, 2, H); }, [1, 30]) }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 89); scene.add(road);
    road.material.normalMap = real.asphalt.normalMap; road.material.roughnessMap = real.asphalt.roughnessMap; road.material.roughness = 1;
    scene.add(forecourt(real.paving));
    outside = createOutside(); scene.add(outside.group);
    parking = createParking({ sfx }); scene.add(parking.group);
    vault = createVault({ sfx }); scene.add(vault.group);
    journey = createJourney(env, scene);

    // ----- the building
    const wallTex = tex(256, 256, (c, W, H) => { c.fillStyle = '#d7dde3'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(80,95,110,0.55)'; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2); c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(90,100,110,${Math.random() * 0.06})`; c.fillRect(Math.random() * W, Math.random() * H, 8, 8); } }, [1, 1]);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a222e, metalness: 0.8, roughness: 0.4 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a97a8, metalness: 0.9, roughness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.26, metalness: 0.9, roughness: 0.08, depthWrite: false });
    const cyanM = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false }), orangeM = new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }), lightM = new THREE.MeshBasicMaterial({ color: 0xf2fbff, toneMapped: false });
    const box = (w, h, d, x, y, z, m, par = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); par.add(o); return o; };
    // the walls, floors, beams and furniture are one Blender model (tools/blender/make_lab.py); here are its glass panes
    box(10.8, 4.0, 0.2, -7.2, 3.2, 10.3, glass); box(10.8, 4.0, 0.2, 7.2, 3.2, 10.3, glass);
    // the security booth: armoured glass on the counter and down both sides to the back wall, so nobody gets behind the officer
    const armour = new THREE.MeshStandardMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.13, metalness: 0.95, roughness: 0.04, depthWrite: false });
    const edge = new THREE.MeshBasicMaterial({ color: 0x5ff4ff, toneMapped: false }), rail = new THREE.MeshStandardMaterial({ color: 0x6b7a90, metalness: 0.92, roughness: 0.28 });
    const pane = (x0, z0, x1, z1, y0) => {
      const g = new THREE.Group(), len = Math.hypot(x1 - x0, z1 - z0), top = 2.75;
      g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); g.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); scene.add(g);
      box(len - 0.04, top - y0, 0.04, 0, (top + y0) / 2, 0, armour, g);
      box(len, 0.09, 0.11, 0, top, 0, rail, g); box(len, 0.018, 0.12, 0, top - 0.06, 0, edge, g); box(len, 0.06, 0.1, 0, y0 + 0.03, 0, rail, g);
      box(0.07, top - y0, 0.09, -len / 2, (top + y0) / 2, 0, rail, g); box(0.07, top - y0, 0.09, len / 2, (top + y0) / 2, 0, rail, g);
    };
    const arc = (a) => [-6.5 + Math.sin(a) * 4.66, -8.5 + Math.cos(a) * 4.66];
    for (let i = 0; i < 5; i++) pane(...arc(-0.69 + i * 0.276), ...arc(-0.69 + (i + 1) * 0.276), 1.09);
    for (const [a, x] of [[-0.69, -9.95], [0.69, -3.05]]) { const [ex, ez] = arc(a); pane(ex, ez, x, ez, 0); pane(x, ez, x, -7.66, 0); }
    const grille = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 36), rail); grille.position.set(-5.55, 1.42, -3.9); scene.add(grille);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j <= 4) box(0.022, 0.022, 0.015, -5.55 + i * 0.045, 1.42 + j * 0.045, -3.91, edge);
    const secure = sign('SECURE AREA · NO ENTRY', null, 1.9, 0.24, '#ffa040'); secure.position.set(-6.5, 2.99, -3.8); scene.add(secure);

    // doors: two panels that slide apart when somebody comes close
    doorL = box(1.8, 3.8, 0.12, -0.9, 1.9, 10.3, glass); doorR = box(1.8, 3.8, 0.12, 0.9, 1.9, 10.3, glass);
    for (const d of [doorL, doorR]) { box(1.8, 0.1, 0.16, 0, 1.85, 0, cyanM, d); box(1.8, 0.1, 0.16, 0, -1.85, 0, steel, d); }
    const sg1 = sign('SECRET LAB', 'time machine workshop · imaginary', 8.4, 1.66); sg1.position.set(0, 9.35, 10.72); scene.add(sg1);
    const gl = new THREE.PointLight(0x9fe8ff, 6, 16, 1.6); gl.position.set(0, 3.8, 13); scene.add(gl);
    for (const x of [-9, 9]) { const fl = new THREE.PointLight(0xdff4ff, 40, 30, 1.3); fl.position.set(x, 6, 18); scene.add(fl); }   // floodlights so the front shows from the road
    // an antenna tower on the roof with a blinking beacon, and a few roof units
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false })); beacon.position.set(9.5, 16.4, -3); scene.add(beacon);
    tick.push((t) => { beacon.visible = (t % 1.4) < 0.7; });
    // corridor
    player = createPlayer(); scene.add(player.group);
    lobbyTech = createLobbyTech(); scene.add(lobbyTech.group);   // halo light, scanner arch, floor lanes, holograms, helper drone, window displays
    check = createCheckpoint(sign); scene.add(check.group);
    zap = createZap(); scene.add(zap.group);
    handover = createHandover(); scene.add(handover.group);
    gear = createGear(); scene.add(gear.group);
    car = createCar({ scene, get player() { return player; }, clear: carClear, walkable: ok, sfx, say: (t) => { say(t); hintT = 4; } });
    chase = createChase(root, { scene, get car() { return car; }, clear: (x, z) => carClear(x, z, true), sfx, say: (t) => { say(t); hintT = 4; }, buzz });
    range = createRange(); scene.add(range.group);
    homeGate = createGate('MOON GATE', env, 'electric'); homeGate.group.position.set(HOME_GATE.x, 0, HOME_GATE.z); homeGate.group.rotation.y = -Math.PI / 2; scene.add(homeGate.group); tick.push((t) => homeGate.update(t));
    prison = createPrison(sign); prison.scene.environment = env; prison.scene.environmentIntensity = 0.1;
    const sg2 = sign('LAB HALL  ▸', 'starships · portals · the time machine', 4.6, 0.9); sg2.position.set(0, 4.9, -7.32); sg2.rotation.y = 0; scene.add(sg2);
    // floor arrows leading the way
    for (let z = 8; z > -22; z -= 3) { const a = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.7), new THREE.Vector2(0.55, 0), new THREE.Vector2(0.28, 0), new THREE.Vector2(0, 0.32), new THREE.Vector2(-0.28, 0), new THREE.Vector2(-0.55, 0)])), new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false, transparent: true, opacity: 0.4 })); a.rotation.x = -Math.PI / 2; a.position.set(0, 0.03, z); scene.add(a); tick.push((t) => { a.material.opacity = 0.12 + 0.3 * Math.max(0, Math.sin(t * 4 - z * 0.5)); }); }
    // lobby furniture: reception desk, a hologram globe, pillars, screens, benches
    box(2.8, 1.1, 0.08, -6.5, 2.95, -7.56, new THREE.MeshBasicMaterial({ map: tex(512, 200, (c, W, H) => { c.fillStyle = '#05202c'; c.fillRect(0, 0, W, H); c.fillStyle = '#6ff2ff'; c.font = '700 54px Arial'; c.textAlign = 'center'; c.fillText('RECEPTION', W / 2, 90); c.font = '28px Arial'; c.fillStyle = '#dff9ff'; c.fillText('Welcome · visitors this way', W / 2, 150); }), toneMapped: false }));
    const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.9, 28), dark); gp.position.set(5, 0.45, 0); scene.add(gp); const gr = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 6, 40), cyanM); gr.rotation.x = Math.PI / 2; gr.position.set(5, 0.92, 0); scene.add(gr);
    const globe = new THREE.Group(); globe.position.set(5, 2.2, 0); scene.add(globe);
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0x4fd8ff, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false })));
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshBasicMaterial({ color: 0x1b6fd8, transparent: true, opacity: 0.55, toneMapped: false })));
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.025, 6, 64), orangeM); globe.add(ring2);
    tick.push((t, dt) => { globe.rotation.y += dt * 0.5; ring2.rotation.x = 1.2 + Math.sin(t * 0.7) * 0.3; ring2.rotation.y += dt * 0.6; });
    const gLight = new THREE.PointLight(0x6ad8ff, 5, 12, 1.6); gLight.position.set(5, 2.4, 0); scene.add(gLight);
    for (const [x, z] of [[-9, 6], [9, 6], [-9, -6], [9, -6]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 7, 20), new THREE.MeshStandardMaterial({ color: 0xb8e6ff, transparent: true, opacity: 0.28, metalness: 0.8, roughness: 0.1, depthWrite: false })); p.position.set(x, 3.5, z); scene.add(p); const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.6, 8), cyanM); core.position.set(x, 3.5, z); scene.add(core); }
    const screenArt = (lines, color) => new THREE.MeshBasicMaterial({ toneMapped: false, map: tex(1024, 512, (c, W, H) => { c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H); c.strokeStyle = color; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20); c.fillStyle = color; c.font = '700 64px Arial'; c.textAlign = 'left'; c.fillText(lines[0], 50, 110); c.fillStyle = '#dff9ff'; c.font = '38px Arial'; lines.slice(1).forEach((l, i) => c.fillText(l, 50, 190 + i * 62)); }) });
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), screenArt(['NOW BUILDING', '▸ Starship  ·  Dock 1', '▸ Portal ring  ·  Bay 2', '▸ Time machine  ·  Hall centre', '(an imaginary lab)'], '#6ff2ff')); s1.position.set(-11.95, 3.6, 2); s1.rotation.y = Math.PI / 2; scene.add(s1);
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), screenArt(['LAB MAP', '▸ Reception  ·  get your access key', '▸ Corridor  ·  behind the gate', '▸ Hall  ·  walk straight ahead', 'Press E at the machine'], '#ffa040')); s2.position.set(11.95, 3.6, 2); s2.rotation.y = -Math.PI / 2; scene.add(s2);
    for (const [x, z] of [[-4, 3], [4, -5], [0, 1]]) { const pl = new THREE.PointLight(0xe8f6ff, 9, 22, 1.4); pl.position.set(x, 6.2, z); scene.add(pl); }
    for (const z of [-12, -19]) { const pl = new THREE.PointLight(0xcfeeff, 5, 11, 1.5); pl.position.set(0, 3.5, z); scene.add(pl); }

    // ----- the lab hall: a round shell with a doorway, a dome, the whole workshop and the time machine
    const hallMat = new THREE.MeshStandardMaterial({ color: 0x8a97a8, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
    const hall = new THREE.Group(); hall.position.set(HALL.x, 0.02, HALL.z); scene.add(hall);   // a hair above the sand so the hall floor shows
    const hg = 0.2;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 14.2, 9, 72, 1, true, hg, Math.PI * 2 - hg * 2), hallMat); shell.position.y = 4.5; hall.add(shell);
    const domeTex = tex(512, 256, (c, W, H) => { c.fillStyle = '#0c141e'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(111,242,255,0.55)'; c.lineWidth = 3; for (let i = 0; i <= 16; i++) { c.beginPath(); c.moveTo(i * W / 16, 0); c.lineTo(i * W / 16, H); c.stroke(); } for (let j = 1; j < 6; j++) { c.beginPath(); c.moveTo(0, j * H / 6); c.lineTo(W, j * H / 6); c.stroke(); } });
    domeMat = new THREE.MeshStandardMaterial({ map: domeTex, emissiveMap: domeTex, emissive: 0xffffff, emissiveIntensity: 0, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(14.2, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.scale.y = 0.5; dome.position.y = 9; hall.add(dome);
    hl = new THREE.PointLight(0xbfe8ff, 9, 44, 1.2); hl.position.set(0, 8.4, 0); hall.add(hl);
    hl2 = new THREE.PointLight(0xffd8a0, 5, 30, 1.4); hl2.position.set(0, 4, 9); hall.add(hl2);
    emer = new THREE.PointLight(0xff3a3a, 4, 22, 1.5); emer.position.set(0, 6, 7); hall.add(emer);
    lab = createLab(hall, { door: true, floor: false }); lab.group.visible = false;   // the workshop wakes up when somebody turns the lights on
    // its lamps stay in the hall, dark until the switch is on: a light appearing would make every surface in the game rebuild its shader
    labLights = []; lab.group.traverse((o) => { if (o.isLight) labLights.push(o); }); labLights.forEach((l) => hall.attach(l));
    hallTech = createHallTech(); hall.add(hallTech.group);
    // the light control on the hall wall by the door
    lightPanel = createLightPanel(); lightPanel.group.position.set(4.5, 1.65, 12.5); lightPanel.group.lookAt(0, 1.65, 0); hall.add(lightPanel.group);
    const sg3 = sign('TIME MACHINE', 'switch the lights on first →', 3.6, 0.8); sg3.position.set(0, 7.8, 13.4); sg3.rotation.y = Math.PI; hall.add(sg3);

    // shadows where the furniture, posts and walls meet the floor
    for (let i = 0; i <= 8; i++) { const a = -0.72 + i * 0.18; contactShadow(scene, -6.5 + Math.sin(a) * 4.6, -8.5 + Math.cos(a) * 4.6, 1.9, 1.9, 0.4); }   // the desk
    contactShadow(scene, -6.5, -4.75, 1.5, 1.5, 0.55);                                                            // the officer's chair
    for (const [x, z, w] of [[5, 0, 3.4], [8.8, -3.4, 2.6], [-9.4, 4.4, 2.6], [-9, 6, 2], [9, 6, 2], [-9, -6, 2], [9, -6, 2], [-2.35, 7.6, 1.3], [2.35, 7.6, 1.3], [-3.4, 8.75, 1.7]]) contactShadow(scene, x, z, w, w, 0.55);
    wallShadow(scene, -12, -7.9, -12, 10.2, 1, 0, 1.1); wallShadow(scene, 12, -7.9, 12, 10.2, -1, 0, 1.1);
    wallShadow(scene, -12, -7.6, -2.6, -7.6, 0, 1, 1); wallShadow(scene, 2.6, -7.6, 12, -7.6, 0, 1, 1);
    wallShadow(scene, -2.55, -23, -2.55, -8, 1, 0, 0.6, 0.5); wallShadow(scene, 2.55, -23, 2.55, -8, -1, 0, 0.6, 0.5);
    contactShadow(hall, 0.2, 0, 17, 6.4, 0.6, 0.03);                                                                   // the time machine
    shade = contactShadow(scene, 0, 27, 1, 1, 0.55, 0.045);                                                           // and you

    // the building itself: each material gets its look by the name the model gives it, shaded by the corner shadows baked into it
    const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    const glowM = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
    hallGlowM = glowM(0x6ff2ff);
    const skins = {
      Wall: std({ ...real.wall, roughness: 1, metalness: 0.08 }), Concrete: std({ ...real.concrete, roughness: 1, metalness: 0.02 }),
      Trim: std({ ...real.metal, color: 0x8a97a8, metalness: 0.9, roughness: 0.8 }), Dark: std({ ...real.metal, color: 0x2a3442, metalness: 0.75, roughness: 0.9 }),
      Floor: std({ ...real.floor, roughness: 0.95, metalness: 0.18 }), HallSteel: std({ ...real.metal, color: 0x8c9aac, metalness: 0.85, roughness: 0.75 }),
      HallFloor: std({ ...real.floor, color: 0x35465c, metalness: 0.45, roughness: 0.9 }), Glow: glowM(0x6ff2ff), Warm: glowM(0xffa040), Lamp: glowM(0xf2fbff), HallGlow: hallGlowM,
    };
    loadModel('models/lab.glb', (gltf) => {
      gltf.scene.traverse((o) => { if (o.isMesh && skins[o.material.name]) o.material = skins[o.material.name]; });
      gltf.scene.position.y = 0.012;   // a hair above the sand
      scene.add(gltf.scene);
    }, undefined, (err) => console.warn('The lab building model could not be loaded.', err));

    loadModel('models/lab-officer.glb', (gltf) => {
      const officer = gltf.scene; officer.position.set(DESK.x, 0.012, DESK.z - 0.82); scene.add(officer);
      officerHead = officer.getObjectByName('HeadPivot');
      officerArm = officer.getObjectByName('ReachArm'); officerGrip = officer.getObjectByName('ReachHand');
      if (officerGrip) armRest.copy(officerGrip.position);
    }, undefined, (err) => console.warn('The officer could not be loaded.', err));
    // the security gate across the corridor mouth: two leaves that draw back into the frame for someone carrying a key
    const gateGlass = new THREE.MeshStandardMaterial({ color: 0x2a3b52, metalness: 0.9, roughness: 0.15, transparent: true, opacity: 0.72, depthWrite: false });
    const bar = new THREE.MeshBasicMaterial({ color: 0xff4040, toneMapped: false });
    gate = { bar, leaves: [-1, 1].map((sx) => {
      const g = new THREE.Group(); g.position.set(sx * 1.27, 0, -7.55); scene.add(g);
      box(2.54, 3.9, 0.08, 0, 1.97, 0, gateGlass, g);
      for (const y of [0.9, 1.45, 2.0]) box(2.54, 0.05, 0.1, 0, y, 0, bar, g);
      box(0.07, 3.9, 0.12, -sx * 1.24, 1.97, 0, steel, g);
      return { g, sx };
    }) };

    loadModel('models/time-machine.glb', (gltf) => {
      try {
        machine = gltf.scene; machine.position.set(1, 0, 0);
        machine.traverse((o) => { if (/^SpinX/.test(o.name)) machineParts.spinX.push(o); if (/^SpinZ/.test(o.name)) machineParts.spinZ.push(o); if (o.isMesh && o.material && o.material.name === 'Plasma') o.material.toneMapped = false; });
        hall.add(machine);
        const pad = new THREE.Mesh(new THREE.RingGeometry(9.2, 9.6, 64), cyanM); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.02; hall.add(pad);
      } catch (err) { console.warn('The time machine could not be placed in the hall.', err); }
    }, undefined, () => {});
    built = true;
    resize();
  }

  // ---------------------------------------------------------------- input
  function resize() { if (!renderer) return; const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 84 : 72; camera.updateProjectionMatrix(); glow && glow.resize(w, h); }
  addEventListener('resize', resize);
  // on a phone the lab is played sideways. Where the browser will not turn the screen for us (an iPhone, the browser
  // inside Instagram) and the phone is upright, the whole view is drawn turned a quarter, and touches are turned with it
  const coarse = matchMedia('(pointer: coarse)');
  let turned = false, locked = false;
  function layout() {
    turned = (running || opening) && coarse.matches && innerHeight > innerWidth;
    root.classList.toggle('touch', coarse.matches);
    if (coarse.matches) { tools.querySelector('[data-emote]').textContent = 'Emote'; tools.querySelector('[data-drop]').textContent = 'Drop'; tools.querySelector('[data-view]').textContent = 'View'; tools.querySelector('[data-camera]').textContent = 'Camera'; }
    root.classList.toggle('turned', turned);
    root.style.setProperty('--walk-w', innerHeight + 'px'); root.style.setProperty('--walk-h', innerWidth + 'px');
    resize();
  }
  addEventListener('resize', () => { if (running || opening) layout(); });
  const touchAt = (e) => (turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
  const leftSide = (e) => e.pointerType === 'touch' && touchAt(e).x < root.clientWidth * 0.4;
  async function sideways() {
    if (!coarse.matches) return;
    try {
      if (!document.fullscreenElement) { await document.documentElement.requestFullscreen(); locked = true; }
      await screen.orientation.lock('landscape');
    } catch (err) {   // not allowed here: give back full screen, and layout() turns the view instead
      if (locked && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      locked = false;
    }
    if (running || opening) layout();
  }
  function upright() {
    try { screen.orientation.unlock(); } catch (err) { /* was never locked */ }
    if (locked && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    locked = false;
  }
  const chamberOpen = () => !!document.querySelector('#chamber:not(.hidden)');
  addEventListener('keydown', (e) => {
    if (!running || chamberOpen()) return;
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    keys[e.code] = true;
    if (e.code === 'Space' && !e.repeat) hop.ask = true;   // a quick tap must not be missed between two frames
    if (e.code === 'Escape' && (photo.hidePrint() || photo.close())) return;
    if (e.code === 'KeyC' && !e.repeat && !car?.busy && !buggy?.busy) { if (photo.state.on) { photo.close(); if (document.exitPointerLock) document.exitPointerLock(); } else if (canPhoto()) { closeLook(); photo.open(); } }
    if (photo.state.on && !e.repeat && e.code === 'KeyX') photo.flip();
    if (photo.state.on && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { photo.snap(); e.preventDefault(); }
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyR' && !e.repeat) reload();
    if (e.code === 'KeyV' && !e.repeat) third = !third;
    if (e.code === 'KeyB' && !e.repeat) { closeDrops(); toggleEmotes(); }
    if (e.code === 'KeyG' && !e.repeat) toggleDrops();
    if (e.code === 'KeyL' && !e.repeat) car?.toggleSiren();
    if (e.code === 'KeyT' && !e.repeat && chase && !chase.active) chase.begin();
    if (e.code === 'KeyH' && !e.repeat) car?.horn(true);
    if (!dropEl.classList.contains('hidden') && /^(Digit|Numpad)[1-9]$/.test(e.code)) { const b = dropEl.children[Number(e.code.slice(-1)) - 1]; if (b) dropIt(b.dataset.id); }
    if (!emoteEl.classList.contains('hidden') && /^(Digit|Numpad)[1-4]$/.test(e.code)) doEmote(EMOTE_LIST[Number(e.code.slice(-1)) - 1][0]);
    if (talking === 'ask' && /^(Digit|Numpad)[123]$/.test(e.code)) answer(Number(e.code.slice(-1)) - 1);
    if (e.code === 'Escape') close();
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  // weightless, holding the mouse button flies you where you look. It must not need the pointer lock (some browsers
  // refuse it): without it, holding still starts you off and dragging then steers, while a plain drag only looks
  let held = null;
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && !leftSide(e)) held = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, fly: false }; });
  addEventListener('pointermove', (e) => { if (held && !held.fly && e.pointerId === held.id && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10) held.moved = true; });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (held && e.pointerId === held.id) held = null; });
  addEventListener('blur', () => { held = null; for (const k in keys) keys[k] = false; });
  let tap = null;
  const aim = new THREE.Raycaster(), at = new THREE.Vector2();
  function tapScene(e) {   // a tap or click on the machine itself opens the room where you see it close up
    if (!running || onMoon || photo.state.on || chamberOpen() || warp >= 0 || consoleOpen || talking || !machine || jail >= 0 || alarm >= 0) return;
    if (document.pointerLockElement === canvas) at.set(0, 0);
    else { const p = touchAt(e); at.set((p.x / root.clientWidth) * 2 - 1, -(p.y / root.clientHeight) * 2 + 1); }
    aim.setFromCamera(at, camera);
    const hit = aim.intersectObject(machine, true)[0];
    if (!hit || hit.distance > 20 + (third ? camD : 0)) return;
    if (!powered) { say('Switch the lights on first: the switch is on the wall by the door.'); return; }
    if (document.exitPointerLock) document.exitPointerLock();
    for (const k in keys) keys[k] = false;
    M.openRoom && M.openRoom();
  }
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && document.pointerLockElement === canvas) { if (photo.state.on) photo.snap(); else trigger = true; } });
  canvas.addEventListener('wheel', (e) => { if (photo.state.on) { e.preventDefault(); photo.zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => { tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => { if (tap && tap.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && performance.now() - tap.t < 500 && !journey?.state.active) tapScene(e); tap = null; });
  canvas.addEventListener('click', () => { if (running && !chamberOpen() && canvas.requestPointerLock && !('ontouchstart' in window)) try { canvas.requestPointerLock(); } catch (err) { /* dragging still works */ } });
  document.addEventListener('mousemove', (e) => { if (!running || document.pointerLockElement !== canvas) return; me.yaw -= e.movementX * 0.0022; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - e.movementY * 0.0022)); });
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const p = touchAt(e);
    if (leftSide(e)) { stick = { id: e.pointerId, x: p.x, y: p.y, dx: 0, dy: 0 }; stickEl.classList.remove('hidden', 'idle'); stickEl.style.left = p.x - 45 + 'px'; stickEl.style.top = p.y - 45 + 'px'; stickEl.firstElementChild && (stickEl.firstElementChild.style.transform = ''); }
    else look = { id: e.pointerId, x: p.x, y: p.y };
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = touchAt(e);
    if (stick && e.pointerId === stick.id) {   // the knob follows the thumb; pushed well past the rim, you run
      const x = (p.x - stick.x) / 45, y = (p.y - stick.y) / 45, far = Math.hypot(x, y), k = far > 1 ? 1 / far : 1;
      stick.dx = x * k; stick.dy = y * k; if (far > 0.6) coach.did('walk'); stick.run = far > (stick.run ? 1.25 : 1.5);
      stickEl.classList.toggle('run', stick.run); stickEl.firstElementChild.style.transform = `translate(${stick.dx * 38}px, ${stick.dy * 38}px)`;
    }
    else if (look && e.pointerId === look.id && document.pointerLockElement !== canvas) { coach.did('look', Math.hypot(p.x - look.x, p.y - look.y)); me.yaw -= (p.x - look.x) * 0.005; me.pitch = Math.max(-1.3, Math.min(1.3, me.pitch - (p.y - look.y) * 0.005)); look.x = p.x; look.y = p.y; }
  });
  const up = (e) => { if (stick && e.pointerId === stick.id) { stick = null; restStick(); } if (look && e.pointerId === look.id) look = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  root.querySelector('.walk-exit').onclick = () => close();
  useBtn.onclick = () => { coach.did('use'); buzz(12); if ((car?.busy || buggy?.busy || /\(F\)/.test(useText)) && carKey()) return; useMachine(); };

  function nearMachine() { const [a, b] = rel(me.x, me.z); return machine && Math.hypot(a, b) < 10.5; }
  function nearSwitch() { return Math.hypot(me.x - SW.x, me.z - SW.z) < 3.4; }
  const say = (t) => { hint = thumbs(t); hintT = 3.5; };
  function nearOfficer() { return Math.hypot(me.x - DESK.x, me.z - DESK.z) < 3.3; }
  function nearGate() { return !accessKey && Math.abs(me.x) < 2.6 && me.z < -5.4 && me.z > -7.6; }
  // your visitor ID: the name you type stays on this device, the number is made up for each visit
  const PURPOSES = ['To see the time machine', 'To see the starships and portals', 'Just to look around', 'To take something from the lab'];
  const visitorNo = 'VIS-' + String(1000 + Math.floor(Math.random() * 9000));
  let visitor = '', purpose = 0;
  try { visitor = localStorage.getItem('lab-name') || ''; } catch (e) { /* the name is just not remembered */ }
  const safe = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const face = () => '#' + (SKINS[player?.look.skin] ?? SKINS[3]).toString(16).padStart(6, '0');
  const idCard = () => `<div class="wc-id"><svg viewBox="0 0 44 52" aria-hidden="true"><rect width="44" height="52" rx="5" fill="#1b2b40"/><path d="M6 52c0-12 8-17 16-17s16 5 16 17z" fill="#252a33"/><circle cx="22" cy="22" r="11" fill="${face()}"/><path d="M11 20c0-15 22-15 22 0-6-6-16-6-22 0z" fill="#17120f"/></svg><div><small>Visitor ID · imaginary</small><input type="text" maxlength="24" placeholder="Type your name" aria-label="Your name" value="${safe(visitor)}" autocomplete="off"><span>${visitorNo}</span></div></div>`;
  function showId() {
    visitor = (talkEl.querySelector('input').value || '').trim().slice(0, 24);
    if (!visitor) { talking = 'noname'; sfx.play('refused'); return drawTalk(); }
    try { localStorage.setItem('lab-name', visitor); } catch (e) { /* fine */ }
    if (!handover) { talking = 'why'; drawTalk(); return; }
    talking = 'hand'; talkEl.classList.add('hidden'); for (const k in keys) keys[k] = false;
    if (document.exitPointerLock) document.exitPointerLock();
    handover.start(visitor, visitorNo, face(), me, () => { talking = 'why'; drawTalk(); talkEl.classList.remove('hidden'); });
  }
  let officerVoice = null;
  const officer = () => officerVoice || (officerVoice = createOfficerVoice(root, { sfx, at: DESK }));
  function openTalk() { talking = accessKey ? 'done' : 'hello'; if (document.exitPointerLock) document.exitPointerLock(); drawTalk(); talkEl.classList.remove('hidden'); }
  function closeTalk() { officerVoice?.hush(); talking = null; talkEl.classList.add('hidden'); handover?.cancel(); if (officerArm) { officerArm.quaternion.identity(); officerArm.scale.setScalar(1); } if (officerHead) officerHead.rotation.x = 0; }
  function drawTalk() {
    const [q, answers] = CHECKS[checkN];
    const text = {
      hello: 'Welcome to the lab. This area is restricted. May I see your ID, please?',
      id: 'Put your name on your visitor ID, then hand it to me.' + idCard(),
      noname: 'There is no name on this card. I cannot accept it.' + idCard(),
      why: `Thank you, <b>${safe(visitor)}</b>. ${visitorNo} checks out. Why are you coming to the lab today?`,
      refused: 'I cannot let anybody in for that. Nothing leaves this lab. Why are you really here?',
      ask: `${['A time machine visit', 'Starships and portals', 'A look around'][purpose] || 'Very well'}, understood. One last check: ${q}`, wrong: 'That does not match. Let us try another one.',
      scan: 'Thank you. Scanning… please stand still.',
      done: `You are verified, <b>${safe(visitor)}</b>. Your access key is <b>${accessKey}</b>. The gate is open to you.`,
    }[talking];
    const reasons = PURPOSES.map((p, i) => `<button data-why="${i}">${p}</button>`).join('');
    const buttons = talking === 'hello' ? '<button data-start>Get my ID out</button>' : talking === 'id' || talking === 'noname' ? '<button data-show>Hand over ID</button>' : talking === 'why' || talking === 'refused' ? reasons : talking === 'ask' ? answers.map((a, i) => `<button data-a="${i}">${i + 1}. ${a}</button>`).join('') : talking === 'wrong' ? '<button data-go>Try again</button>' : talking === 'done' ? '<button data-x>Thank you</button>' : '';
    officer().hush(); officer().speak(text);
    talkEl.innerHTML = `<div class="wc-head"><b>Security officer</b><button data-x aria-label="Close">×</button></div><p>${text}</p><div class="wc-go">${buttons}</div>`;
  }
  function answer(i) {
    if (talking !== 'ask') return;
    if (i !== CHECKS[checkN][2]) { sfx.play('refused'); talking = 'wrong'; checkN = (checkN + 1) % CHECKS.length; return drawTalk(); }
    talking = 'scan'; sfx.play('scan'); drawTalk();
    setTimeout(() => {
      if (talking !== 'scan') return;
      accessKey = 'LAB-' + Math.random().toString(36).slice(2, 6).toUpperCase(); talking = 'done'; drawTalk();
      // an access pass with a chip and contactless waves, in the lab's own light-blue
      keyEl.innerHTML = KEY_ART;
      keyEl.querySelector('b').textContent = accessKey; keyEl.classList.remove('hidden');
      sfx.play('granted'); say('Access granted. Walk to the gate.');
    }, 1400);
  }
  talkEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) return closeTalk();
    if (b.dataset.a !== undefined) return answer(Number(b.dataset.a));
    if ('start' in b.dataset) { talking = 'id'; return drawTalk(); }
    if ('show' in b.dataset) return showId();
    if (b.dataset.why !== undefined) { purpose = Number(b.dataset.why); talking = purpose === PURPOSES.length - 1 ? 'refused' : 'ask'; sfx.play(talking === 'refused' ? 'refused' : 'tap'); return drawTalk(); }
    if ('go' in b.dataset) { talking = 'ask'; drawTalk(); }
  });
  talkEl.addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') return; e.stopPropagation(); if (e.key === 'Enter') showId(); });
  function interact() {
    if (!running || chamberOpen() || warp >= 0 || alarm >= 0 || handover?.active || stow || don) return;
    if (jail >= 0) return askGuard();
    if (car?.busy || buggy?.busy) return;
    if (journey?.state.active) { const did = journey.press(me); if (did === 'skip') sfx.play('tap'); else if (did) sfx.play('door', false); return; }
    if (!onMoon && jail < 0 && journey?.walk.atDeck(me, deck)) return liftOff();
    if (!onMoon && jail < 0 && journey?.walk.atLift(me)) return boardRocket();
    if (onMoon) {
      if (landing?.state.active) {
        const did = landing.press(); if (did === 'stay') sfx.play('door', true); else if (did === 'home') sfx.play('rumble', 1);
        return;
      }
      const thing = moon.ship.near(me, moon.you.y);
      if (thing?.id === 'fly') return takeOff();
      if (thing) { say(moon.ship.use(thing, moon.found())); hintT = 6; sfx.play(thing.id === 'radio' ? 'radio' : 'tap'); }
      else if (moon.nearGate(me)) startWarp(fromMoon);
      return;
    }
    if (nearMoonGate()) { if (carrying) say('Leave the crystal behind before you go through the gate.'); else startWarp(throughToMoon); return; }
    if (nearBin()) return handIn();
    if (nearBinArmed()) return handInWeapons();
    const pick = player && reachFor();
    if (pick?.gear) return useGear(pick.gear);
    if (pick?.crystal) return pickUp();
    if (nearOfficer()) { talking ? closeTalk() : openTalk(); return; }
    if (nearGate()) { say('The gate is locked. Ask the officer at reception for an access key.'); return; }
    if (nearSwitch()) { sfx.play('click'); powered = !powered; say(powered ? 'The lights are on.' : 'Lights off.'); if (!powered) closeConsole(); return; }
    if (carrying) return putDown();
    if (!nearMachine()) return;
    if (!powered) { say('Switch the lights on first: the switch is on the wall by the door.'); return; }
    consoleOpen ? closeConsole() : openConsole();
  }
  const useMachine = interact;
  function carKey() {   // F: in and out of the car
    if (car?.busy) { car.leave(me); return true; }
    if (buggy?.busy) { buggy.leave(); return true; }
    if (onMoon && buggy && !landing?.state.active && warp < 0 && !suck && !photo.state.on && !moon.ship.running && !moon.you.air && buggy.near(me.x, me.z, moon.you.y)) { closeLook(); player.emoting && player.emote(player.emoting); return buggy.enter(me); }
    if (onMoon || journey?.state.active || warp >= 0 || alarm >= 0 || wake > 0 || stow || don || handover?.active || talking || consoleOpen || (atRange && raised) || !carRight()) return false;
    closeLook(); raised = false; hop.y = hop.v = 0; easeFrom(); car.enter(me); return true;
  }

  // ---------------------------------------------------------------- the machine's console, used right here while you walk about
  const QUICK = (M.jumps || []).slice(0, 14);
  function openConsole() { year = M.yearNow(); consoleOpen = true; if (document.exitPointerLock) document.exitPointerLock(); drawConsole(); consoleEl.classList.remove('hidden'); }
  function closeConsole() { consoleOpen = false; consoleEl.classList.add('hidden'); }
  function drawConsole() {
    const steps = [-1000, -100, -10, -1, 1, 10, 100, 1000];
    consoleEl.innerHTML = `<div class="wc-head"><b>Time machine</b><button data-x aria-label="Close">×</button></div>
      <div class="wc-year">${M.yearText(year)}</div>
      <div class="wc-steps">${steps.map((v) => `<button data-s="${v}">${v < 0 ? '◀ ' + -v : v + ' ▶'}</button>`).join('')}</div>
      <div class="wc-set"><input type="text" placeholder="a year, e.g. 1914, 44 BC, 66 million years ago" aria-label="Year"><button data-set>Set</button></div>
      <div class="wc-quick">${QUICK.map(([n], i) => `<button data-q="${i}">${n}</button>`).join('')}</div>
      <div class="wc-go"><button class="wc-travel" data-go>▶ Travel</button><button data-home>↺ Back to today</button><button data-room>${ICON.gear} Machine room</button></div>`;
  }
  consoleEl.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if ('x' in d) return closeConsole();
    if (d.s) { year = Math.max(-13.8e9, Math.min(1e9, year + Number(d.s))); return redraw(); }
    if (d.q !== undefined) { const y = QUICK[Number(d.q)][1]; year = y === null ? M.now : y; return redraw(); }
    if ('set' in d) { const v = M.parseYear(consoleEl.querySelector('input').value); if (v !== null && v !== undefined && !Number.isNaN(v)) { year = v; redraw(); } else say('I did not understand that year.'); return; }
    if ('go' in d) return startWarp(() => M.jump(year));
    if ('home' in d) return startWarp(() => M.home());
    if ('room' in d) { closeConsole(); M.openRoom && M.openRoom(); }
  });
  consoleEl.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') consoleEl.querySelector('[data-set]').click(); });
  function redraw() { const had = consoleEl.querySelector('input')?.value || ''; drawConsole(); consoleEl.querySelector('input').value = had; }
  function startWarp(act) { if (warp >= 0) return; closeConsole(); warp = 0; warpAct = act; flashEl.style.opacity = '0'; }

  // ---------------------------------------------------------------- the loop
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    missions.tick({
      key: !!accessKey, machine: consoleOpen || chamberOpen(), moon: !!(onMoon && landing && !landing.state.active),
      rocks: onMoon && moon ? moon.found() : 0, jobs: journey?.state.active && journey.state.phase === 'walk' ? journey.spacewalk.jobs.filter((j) => j.fixed).length : 0,
    });
    if (loadEl.classList.contains('hidden')) resume.tick();
    race.tick({ rocks: onMoon && moon && !landing?.state.active ? moon.found() : 0, off: !!journey?.state.active || jail >= 0 });
    arrow.tick(chamberOpen() || studioNow() ? null : heading(), camera, root);
    if (chamberOpen()) return;          // the time machine room is open on top: wait
    if (loadEl.classList.contains('hidden')) auto.tick();
    const trip = !!journey?.state.active, floating = trip && (journey.state.phase === 'aboard' || journey.state.phase === 'walk'), riding = (trip && !floating) || !!(onMoon && landing?.state.active);
    root.classList.toggle('floating', floating); root.classList.toggle('riding', riding);
    coach.tick(!resume.asking && !floating && !riding && loadEl.classList.contains('hidden') && !talking && !consoleOpen && !photo.state.on, !useBtn.classList.contains('hidden'));
    clock += dt;
    if (loadEl.classList.contains('hidden') && !resume.asking) helpT += Math.min(dt, 0.1);
    promptT = useBtn.classList.contains('hidden') || useText !== promptWas ? 0 : promptT + Math.min(dt, 0.1); promptWas = useText;
    driveT = car?.state.mode === 'driving' ? driveT + Math.min(dt, 0.1) : 0;
    root.classList.toggle('no-prompt', !onTouch.matches && promptT > 5); root.classList.toggle('no-carbar', !onTouch.matches && driveT > 8);
    root.classList.toggle('quiet', helpT > 12); placeEl.classList.toggle('idle', !(hintT > 0) && !car?.busy);
    let fx = 0, fz = 0;
    if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1; if (keys.KeyA) fx -= 1; if (keys.KeyD) fx += 1;
    if (keys.ArrowLeft) me.yaw += dt * 1.9; if (keys.ArrowRight) me.yaw -= dt * 1.9;
    if (stick) { fx += stick.dx; fz += stick.dy; }
    if (warp >= 0 || alarm >= 0 || wake > 0 || handover?.active || stow || don || suck || race.counting || inStudio) { fx = fz = 0; }
    if (emerge >= 0) { emerge += Math.min(dt, 0.05); fx = 0; fz = emerge > 0.3 ? -0.6 : 0; if (emerge > 2.5 || Math.hypot(me.x - emergeAt.x, me.z - emergeAt.z) > 2.8) emerge = -1; }   /* until you are clear of its pull */
    const m = Math.hypot(fx, fz); if (m > 1) { fx /= m; fz /= m; }
    const sp = (fast() ? 8.5 : 4.4) * dt, c = Math.cos(me.yaw), s = Math.sin(me.yaw);
    if (journey?.state.active) {
      if (held && !held.fly && (document.pointerLockElement === canvas || (!held.moved && performance.now() - held.t > 220))) held.fly = true;
      if ((journey.state.phase === 'aboard' || journey.state.phase === 'walk') && held?.fly && !fz) fz = -1;
      return tripFrame(dt, fx, fz);
    }
    if (onMoon) return moonFrame(dt, fx, fz, m);
    if (car?.busy) return driveFrame(dt, fx, fz);
    car?.update(dt, clock, me, {}); chase?.update(dt); carBar(false);
    // a jump: Space, or JUMP on a touch screen. At the firing line Space is the trigger instead
    const mayHop = jail < 0 && alarm < 0 && wake <= 0 && warp < 0 && !suck && !stow && !don && !handover?.active && !consoleOpen && !talking && !photo.state.on && !(atRange && raised);
    const asked = hop.ask || keys.Space || jumpBtn; hop.ask = false;
    if (mayHop && !hop.y && asked) { hop.v = 4.4; hop.y = 0.001; buzz(15); sfx.play('step', me.z > 14.6); }
    if (hop.y) { hop.v -= 11 * dt; hop.y = Math.max(0, hop.y + hop.v * dt); if (!hop.y) { hop.v = 0; sfx.play('step', me.z > 14.6, true); } }
    jumpEl.classList.toggle('hidden', !mayHop); if (jumpEl.textContent !== 'JUMP') jumpEl.textContent = 'JUMP';
    const wasX = me.x, wasZ = me.z;
    const nx = me.x + (fx * c + fz * s) * sp, nz = me.z + (-fx * s + fz * c) * sp;
    if (ok(nx, nz)) { me.x = nx; me.z = nz; } else if (ok(nx, me.z)) me.x = nx; else if (ok(me.x, nz)) me.z = nz;
    if (m > 0.05) me.bob += dt * 9;
    let movedX = m > 0 ? me.x - wasX : 0, movedZ = m > 0 ? me.z - wasZ : 0;
    deck += ((jail < 0 ? journey?.walk.floor(me.x, me.z, deck) ?? 0 : 0) - deck) * Math.min(1, dt * 18);
    journey?.walk.update(clock, dt);
    drawn(dt, homeGate, HOME_GATE, 'x', ok, throughToMoon, emerge < 0 && jail < 0 && !carrying && alarm < 0 && !stow && !don && !handover?.active && (warp < 0 || !!suck));
    if (stow) {   // walk up to it, turning the view so you can watch over his right shoulder
      const before = stow.t; stow.t += dt;
      const walk = Math.min(1, stow.t / 0.6), px = me.x, pz = me.z;
      me.x = stow.from.x + (stow.spot.x - stow.from.x) * walk; me.z = stow.from.z + (stow.spot.z - stow.from.z) * walk;
      movedX = me.x - px; movedZ = me.z - pz;
      const turnTo = stow.face + Math.PI - 0.6; me.yaw += Math.atan2(Math.sin(turnTo - me.yaw), Math.cos(turnTo - me.yaw)) * Math.min(1, dt * 4);
      me.pitch += (-0.22 - me.pitch) * Math.min(1, dt * 4);
      const at = stow.way > 0 ? stow.t : STOW - stow.t, was = stow.way > 0 ? before : STOW - before;
      for (const [mark, name] of [[0.95, 'pick'], [1.85, 'tap']]) if ((was - mark) * (at - mark) < 0) sfx.play(name);
    }
    if (jail < 0 && !carrying && !gear?.forbidden() && (wasZ - SCAN_Z) * (me.z - SCAN_Z) < 0 && Math.abs(me.x) < 2.3) sfx.play('beep');
    if (don) {   // step up to the table, lean over, and it is yours (or back on the table)
      don.t += dt; const walk = Math.min(1, don.t / 0.5), px = me.x, pz = me.z;
      me.x = don.from.x + (don.spot.x - don.from.x) * walk; me.z = don.from.z + (don.spot.z - don.from.z) * walk;
      movedX = me.x - px; movedZ = me.z - pz;
      const turnTo = don.face + Math.PI - 0.6; me.yaw += Math.atan2(Math.sin(turnTo - me.yaw), Math.cos(turnTo - me.yaw)) * Math.min(1, dt * 4);
      me.pitch += (-0.22 - me.pitch) * Math.min(1, dt * 4);
      if (!don.done && don.t >= 0.9) { don.done = true; swapGear(don.item); }
    }
    // the scanner catches the crystal: alarm, an electric shock, you collapse, and you come round in the cell
    if ((carrying || gear?.forbidden()) && alarm < 0 && jail < 0 && Math.abs(me.z - SCAN_Z) < 0.6 && Math.abs(me.x) < 2.3) raiseAlarm();
    if (alarm >= 0) {
      alarm += dt;
      me.pitch += (-0.3 - me.pitch) * Math.min(1, dt * 3);
      if (!zapped && alarm > 0.7) { zapped = true; warn('ELECTRIC SHOCK', 'bolt'); if (!sfx.muted) crackle(1.7); }
      if (alarm > 3.8) { warn('You are unconscious…'); flashEl.style.transition = 'none'; flashEl.style.background = '#000'; flashEl.style.opacity = String(Math.min(1, (alarm - 3.8) / 1.3)); }
      if (alarm > 5.4) toCell();
    }
    // coming round: eyes open on the ceiling, then down at yourself, then ahead as you get up
    if (wake > 0) { wake -= dt; me.pitch += ((wake > 3 ? 0.85 : wake > 1.4 ? -0.5 : 0) - me.pitch) * Math.min(1, dt * 2.4); if (wake <= 0) camD = 0.1; }
    // the shock dies away while the legs give, so one movement runs into the next
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const shock = alarm > 0.7 && alarm < 2.9 ? clamp((alarm - 0.7) / 0.15) * clamp((2.9 - alarm) / 0.7) : 0;
    const down = alarm >= 0 ? clamp((alarm - 2.2) / 1.5) : clamp(wake / 2.4);
    if (zap) zap.update(clock, alarm > 0.7 && alarm < 2.4, me.x, me.z);
    if (jail >= 0) { jail -= dt; if (jail <= 0) release(); }
    const hand = handover ? handover.update(dt) : null;
    // the handover's sounds, each as its moment passes: card down, drawer through, picked up, scanned, and home again
    if (hand) { for (const [at, name] of [[1.65, 'tap'], [1.9, 'drawer'], [3.2, 'tap'], [3.6, 'scan'], [5.7, 'drawer'], [7.05, 'tap']]) if (shownT < at && hand.t >= at) sfx.play(name); }
    shownT = hand ? hand.t : 0;
    if (hand) playHandover(hand, dt);
    camera.position.set(me.x, EYE + Math.sin(me.bob) * 0.012 * Math.min(1, m), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    if (player) {
      const home = jail >= 0 ? prison.scene : scene;
      if (player.group.parent !== home) home.add(player.group);
      // being thrown out walks you backwards while you still face the lab
      // stepping up to the drawer is walked, not slid
      const stepX = hand && hand.walk < 1 ? (hand.spot.x - hand.from.x) * dt * 1.6 : movedX, stepZ = hand && hand.walk < 1 ? (hand.spot.z - hand.from.z) * dt * 1.6 : hand ? -0.0001 : movedZ;
      player.update(dt, clock, me.x, me.z, alarm >= 0 || hop.y ? 0 : stepX, alarm >= 0 || hop.y ? 0 : stepZ,   /* no striding in mid-air */ stow ? stow.face : don ? don.face : me.yaw + Math.PI, carrying && !player.hasBag, shock, down);
      if (third && !inStudio && !lookEl.classList.contains('hidden') && !down) player.aimBody(clock * 0.8);   // turning round, so you can see what you are choosing
      if (don) {
        player.face(don.face);
        const s = (a, b) => { const q = Math.max(0, Math.min(1, (don.t - a) / (b - a))); return q * q * (3 - 2 * q); };
        player.stoop(s(0.45, 0.9) * (1 - s(0.95, DON)), hold.set(don.item.x, 0.86, don.item.z));
        if (don.t >= DON) don = null;
      }
      if (gear) { gear.showBags(player); tools.querySelector('[data-drop]').classList.toggle('hidden', !(canDrop() && droppable().length)); gunUp += ((raised ? 1 : 0) - gunUp) * Math.min(1, dt * 9); gear.pose(player, gunUp, alarm < 0 && wake <= 0 && !stow && !hand && !(don && don.t < 1.1), kick); }
      if (stow) { player.face(stow.face); player.stow(stow.way > 0 ? stow.t : STOW - stow.t, hold.set(stow.at.x, 0.5, stow.at.z)); }
      if (hop.y) { player.float(Math.min(1, hop.y * 2)); player.group.position.y += hop.y; }
      player.group.position.y += deck;
      // a footstep each time a foot comes down
      if (jail < 0) blown();
      const stride = Math.floor(player.gait / Math.PI + 0.5);
      if (stride !== stepAt) { if (Math.abs(stride - stepAt) === 1 && alarm < 0) sfx.play('step', jail < 0 && me.z > 14.6, m > 0 && fast()); stepAt = stride; }
      // the shock is always shown from outside; coming round in the cell is always through your own eyes
      const waking = jail >= 0 && wake > 0, seen = !waking && (third || alarm >= 0 || !!stow || !!don || !!suck);
      if (seen) placeCamera(dt);
      camera.position.y += hop.y * (seen ? 0.6 : 1) + deck;
      if (seen) journey?.walk.camera(camera, me, deck);
      player.head(!waking);
      if (waking) player.eyes(camera.position, down);
      if (shock && !calm()) { camera.position.x += (Math.random() - 0.5) * 0.05 * shock; camera.position.y += (Math.random() - 0.5) * 0.05 * shock; }
      player.group.visible = waking || (seen && camD > 0.75 && !(suck && suck.gone)) || !!hand;   // backed against a wall: do not fill the screen with your own head
    }
    if (!(jail >= 0 && wake > 0)) camera.position.y -= (EYE - 0.35) * down * down * (3 - 2 * down);   // seen through your own eyes, you go down with the body
    alertEl.classList.toggle('flash', alarm >= 0 && Math.sin(clock * 14) > 0);
    if (check) {   // the crystal: in its crater, or in your hand
      const it = check.item, bagged = !!player?.hasBag;
      it.visible = true;
      if (stow) {   // on the ground, then in his hand, then down into the bag (or the other way about)
        const t = stow.way > 0 ? stow.t : STOW - stow.t, mix = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
        const lying = hold.set(stow.at.x, 0.55, stow.at.z), inHand = player.hand(handAt);
        it.position.copy(lying).lerp(inHand, mix(0.75, 0.95)); it.scale.setScalar(1 - 0.64 * mix(0.75, 0.95));
        if (t > 1.6) { it.position.lerp(player.bagMouth(mouthAt, mix(1.9, 2.1)), mix(1.6, 1.9)); it.scale.setScalar(0.36 * (1 - 0.6 * mix(1.9, 2.1))); }
        it.visible = t < 2.1;
        if (stow.t >= STOW) { const then = stow.then; stow = null; then(); }
      }
      else if (carrying && bagged) it.visible = false;
      else if (carrying) { if (!(third && player && player.hand(it.position))) it.position.copy(hold.set(camera.aspect < 0.8 ? 0.2 : 0.42, -0.34, -0.85).applyQuaternion(camera.quaternion).add(camera.position)); it.scale.setScalar(third ? 0.36 : 0.42); }
      else { it.position.set(itemAt.x, 0.55 + 0.08 * Math.sin(clock * 2), itemAt.z); it.scale.setScalar(1); }
      check.gem.rotation.y = clock * 1.4; check.halo.scale.setScalar(1 + 0.12 * Math.sin(clock * 4)); check.halo.visible = !carrying;
      check.tag.visible = !carrying && itemAt.x === ITEM_HOME.x && itemAt.z === ITEM_HOME.z; check.tag.lookAt(camera.position.x, check.tag.position.y, camera.position.z);
    }
    // the lights: the hall starts dark with one red emergency lamp; the switch brings the workshop up
    pw += ((powered ? 1 : 0) - pw) * Math.min(1, dt * 2.2);
    const flick = powered && pw < 0.92 ? 0.7 + 0.3 * Math.sin(clock * 53) : 1;
    if (hl) { hl.intensity = 9 * pw * flick; hl2.intensity = 0.8 + 4.2 * pw; emer.intensity = (1 - pw) * (2.5 + 1.5 * Math.sin(clock * 3)); domeMat.emissiveIntensity = 0.5 * pw; }
    if (hallGlowM) hallGlowM.color.setHex(0x6ff2ff).multiplyScalar(0.06 + 0.94 * pw * flick);
    if (lab) lab.group.visible = pw > 0.12;
    if (lightPanel) lightPanel.update(clock, powered, pw);
    // using the machine: the engine spools up while the console is open, and the jump is a short rush of light
    const spool = warp >= 0 ? 1 : consoleOpen ? 0.5 : 0;
    warping(dt);
    if (consoleOpen && (!nearMachine() || !powered)) closeConsole();
    // doors slide open for people
    const dd = Math.hypot(me.x, me.z - 10.3); if ((dd < 6) !== doorOpen) { doorOpen = dd < 6; if (jail < 0 && dd < 14) sfx.play('door', doorOpen); }
    doorK += ((dd < 6 ? 1 : 0) - doorK) * Math.min(1, dt * 5); doorL.position.x = -0.9 - doorK * 1.7; doorR.position.x = 0.9 + doorK * 1.7;
    if (officerHead) { const want = Math.hypot(me.x - DESK.x, me.z - DESK.z) < 9 ? Math.max(-1, Math.min(1, Math.atan2(me.x - DESK.x, me.z - DESK.z + 0.82))) : 0; officerHead.rotation.y += (want - officerHead.rotation.y) * Math.min(1, dt * 4); }
    parking?.update(dt, me, car); vault?.update(dt, clock, me, { walking: jail < 0 && alarm < 0, carrying: !!carrying });
    officer().update(dt, me, camera, { free: !onMoon && jail < 0 && alarm < 0 && warp < 0 && wake <= 0 && !suck && !photo.state.on && !car?.busy && loadEl.classList.contains('hidden') && !resume.asking, talking: !!talking, key: !!accessKey, name: visitor, contraband: carrying });
    if (talking && talking !== 'hand' && !nearOfficer()) closeTalk();
    if (gate) {
      const through = !!accessKey && Math.hypot(me.x, me.z + 7.55) < 4.5;
      if (through !== gateOpen) { gateOpen = through; if (jail < 0) sfx.play('door', through); }
      gateK += ((accessKey && Math.hypot(me.x, me.z + 7.55) < 4.5 ? 1 : 0) - gateK) * Math.min(1, dt * 4);
      gate.bar.color.setHex(accessKey ? 0x45ff8a : 0xff4040);
      for (const { g, sx } of gate.leaves) { g.scale.x = 1 - 0.97 * gateK; g.position.x = sx * (1.27 + 1.27 * gateK); }
    }
    if (outside) outside.update(clock);
    if (lobbyTech) lobbyTech.update(clock, dt, me, alarm >= 0);
    tick.forEach((f) => f(clock, dt));
    if (lab) { lab.update(dt, 0.55 + 0.25 * Math.sin(clock * 0.5)); if (pw <= 0.12) for (const l of labLights) l.intensity = 0; }
    if (hallTech) hallTech.update(clock, dt, pw, spool);
    for (const o of machineParts.spinX) o.rotation.x += dt * (1 + 24 * spool); for (const o of machineParts.spinZ) o.rotation.z += dt * (0.4 + 6 * spool);
    if (shade) {   // your own shadow, longer when you lie down
      const home = jail >= 0 ? prison.scene : scene; if (shade.parent !== home) home.add(shade);
      const lying = player ? Math.min(1, Math.abs(player.group.rotation.x) / 1.4) : 0;
      const small = 1 / (1 + 0.5 * hop.y); shade.position.set(me.x, 0.045 + deck, me.z + 0.85 * lying); shade.scale.set(small, (1 + 1.4 * lying) * small, 1);
    }
    const p = journey?.walk.inside(me.x, me.z, deck) ? 'Inside the Secret Lab ship' : where(); if (p !== placeName) { placeName = p; placeEl.textContent = p === 'Outside, in the desert' && me.z > 14 ? thumbs('Walk forward (W) to the glowing door') : p; }
    const free = jail < 0;
    // at the firing line the gun comes up by itself, and goes down again as you leave
    const there = free && !!range?.inZone(me.x, me.z), armed = !!gear?.hasGun();
    if (there !== atRange) { atRange = there; raised = there && armed; drawRaise(); if (there) say(armed ? 'Aim with the middle of the screen. Hold FIRE, Space or the mouse button. R reloads.' : 'Take the rifle or pistol from the field gear table to shoot here.'); }
    if (atRange && raised && player) player.face(me.yaw + Math.PI);
    range?.update(dt, clock); shoot(dt);
    fireBtn.classList.toggle('hidden', !(armed && atRange)); crossEl.classList.toggle('hidden', !(armed && atRange && raised));
    scoreEl.classList.toggle('hidden', !(armed && atRange)); if (armed && atRange) { const line = range.hud(gear.gun()); if (scoreEl.textContent !== thumbs(line)) scoreEl.textContent = thumbs(line); }
    const pick = free ? reachFor() : null, atGear = pick?.gear || null, armedBin = free && nearBinArmed();
    const atSwitch = free && nearSwitch(), atMachine = free && nearMachine();
    const atOfficer = free && nearOfficer(), atGate = free && nearGate(), atItem = !!pick?.crystal, atBin = free && nearBin();
    const atCar = !atGear && !atItem && !atOfficer && !atGate && carRight();
    const atDeck = free && !!journey?.walk.atDeck(me, deck), atLift = free && !!journey?.walk.atLift(me);
    useBtn.classList.toggle('hidden', !(!free || atDeck || atLift || atGear || atCar || armedBin || carrying || atItem || atSwitch || atMachine || atOfficer || atGate || nearMoonGate()) || consoleOpen || !!talking || warp >= 0 || alarm >= 0 || !!stow || !!don || !cellEl.classList.contains('hidden'));
    const prompt = !free ? 'Speak to the guard (E)' : atDeck ? 'Take off (E)' : atLift ? 'Ride the lift to the rocket (E)' : nearMoonGate() ? 'Walk in, or press E, for the Moon (E)' : atBin ? 'Hand it in (E)' : armedBin ? 'Hand in your weapons (E)' : atGear ? gearPrompt(atGear) : atCar ? 'Get in the car (F)' : atItem ? 'Pick up the crystal (E)' : carrying ? (player?.hasBag ? 'Take the crystal out (E)' : 'Put the crystal down (E)') : atOfficer ? 'Talk to the officer (E)' : atGate ? 'Locked · see reception (E)' : atSwitch ? (powered ? 'Turn the lights off (E)' : 'Turn the lights on (E)') : (powered ? 'Use the time machine (E) · click it to see it' : 'Use the time machine (E) · lights are off');
    setPrompt(prompt);
    if (hintT > 0) { hintT -= dt; placeEl.textContent = hint; if (hintT <= 0) placeEl.textContent = placeName; }
    else if (placeEl.textContent !== placeName && !(placeName === 'Outside, in the desert' && me.z > 14)) placeEl.textContent = placeName;
    if (hand) poseHandover(hand);
    if (jail >= 0) prison.update(clock, jail);
    lens(); quake();
    const shown = jail >= 0 ? prison.scene : scene;
    easeCam(dt);
    photoView(dt, shown, deck, roomFor);
    if (!loadEl.classList.contains('hidden')) { /* nobody can see it yet, and drawing it now would build every shader one at a time */ }
    else if (inStudio) studio.render(renderer, player.group, dt, clock, root.clientWidth, root.clientHeight, lookEl.offsetWidth + 14);
    else if (glow) { glow.render(shown); slow = Math.max(0, slow + (dt > 0.034 ? dt : -dt * 2)); if (slow > 3) glow = null; } else renderer.render(shown, camera);
    photo.take(canvas);
  }

  async function prepare() {   // get everything ready behind the loading screen, the dark workshop too, so nothing is left to build later
    if (!renderer || !lab) return;
    let was = lab.group.visible;
    lab.group.visible = true;
    try {   // the shaders first, all at once and off the main thread where the browser can
      const into = glow ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
      renderer.setRenderTarget(into);
      const built = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null); lab.group.visible = was;
      await Promise.race([built, new Promise((go) => setTimeout(go, 15000))]);
      into?.dispose();
    } catch (err) { console.warn('The shaders could not be built early.', err); }
    was = lab.group.visible; lab.group.visible = true;
    const culled = [];
    scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    try { if (glow) glow.render(scene); else renderer.render(scene, camera); } catch (err) { console.warn('The workshop could not be prepared early.', err); }
    for (const o of culled) o.frustumCulled = true;
    lab.group.visible = was; slow = 0;
  }
  function loading(from) {   // the models arrive over the network: show how far along they are, then lift the curtain
    const bar = loadEl.querySelector('.wl-bar i'), num = loadEl.querySelector('span'), since = performance.now(); let ready = 0;
    clearInterval(loadTimer);
    loadTimer = setInterval(() => {
      const all = loads.total - from.total, got = loads.done - from.done, k = all ? Math.min(1, got / all) : 1, now = performance.now();
      const pc = Math.round(10 + 90 * k); bar.style.width = pc + '%'; num.textContent = pc + '%';
      if (k >= 1 && !ready) ready = now;
      if ((ready && now - ready > 700) || now - since > 30000) {
        clearInterval(loadTimer);
        prepare().then(() => {
          if (!running || loadEl.classList.contains('hidden')) return;
          loadEl.classList.add('hidden');
          say(coarse.matches ? 'You have landed at the secret lab. Drag on the left to walk, on the right to look.' : 'You have landed at the secret lab. Walk forward (W) to the door.');
          offerCharacters();
        });
      }
    }, 150);
  }
  loadEl.querySelector('button').onclick = () => close();
  for (const b of root.querySelectorAll('[data-fly]')) {   // weightless on a phone: up and down, where a keyboard has Space and Q
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[b.dataset.fly] = true; try { b.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => { keys[b.dataset.fly] = false; });
  }
  function open() {
    if (opening) return;
    root.classList.remove('hidden'); restStick();
    if (!built) {   // the first time: put the loading screen up and let it be painted before the heavy work starts
      opening = true; loadEl.classList.remove('hidden'); loadEl.querySelector('.wl-bar i').style.width = '4%'; loadEl.querySelector('span').textContent = '4%';
      layout(); sideways();
      setTimeout(() => { if (!opening) return; opening = false; const from = { ...loads }; build(); start(); loading(from); }, 120);
    } else start();
  }
  const KEY_ART = '<svg viewBox="0 0 36 26" aria-hidden="true"><rect class="card" x="1" y="1" width="34" height="24" rx="5"/><rect class="chip" x="6" y="8" width="10" height="10" rx="2"/><path class="trace" d="M11 8v10M6 13h10"/><path class="wave" d="M21 10q2.6 3 0 6M25 8q4 5 0 10M29 6q5.4 7 0 14"/></svg><span><small>Access pass</small><b></b></span>';
  function start(again = false) {
    count('lab');
    fromMoon(); settle(); chase?.cancel(); helpT = 0; car?.reset(); journey.reset(); player?.spacesuit(false); gear?.hide(false); deck = 0; scoreEl.classList.remove('up'); flashEl.style.background = ''; hop.y = hop.v = 0; stow = don = null; raised = false; gunUp = 0; if (gear && player) gear.reset(player); drawRaise(); doorOpen = gateOpen = false; sfx.unlock(); closeConsole(); closeTalk(); Object.assign(me, { x: 0, z: 27, yaw: 0, pitch: -0.03 }); placeName = '';
    range?.reset(); trigger = button = pulled = atRange = false; kick = 0; carrying = false; alarm = jail = -1; wake = 0; camD = 3.2; player && player.reset(Math.PI); closeLook(); Object.assign(itemAt, ITEM_HOME); warn(''); cellEl.classList.add('hidden'); flashEl.style.background = '';
    resize(); if (!warmed) { warmed = true; setTimeout(() => { if (running && !journey.state.active) journey.warm(renderer, camera, player?.group, !!glow); }, 6000); }
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    layout(); if (!again) sideways();
    // arriving: the machine drops you on the road in front of the lab, in a fading flash of light
    flashEl.style.transition = 'none'; flashEl.style.opacity = '1'; void flashEl.offsetWidth; flashEl.style.transition = 'opacity 1.6s ease'; flashEl.style.opacity = '0';
    say(coarse.matches ? 'You have landed at the secret lab. Drag on the left to walk, on the right to look.' : 'You have landed at the secret lab. Walk forward (W) to the door.');
    if (!again && !race.waiting) resume.offer();
  }
  function close() { chase?.cancel(); car?.silence(); race.cancel(); if (running) resume.save(); resume.hide(); arrow.hide(); opening = false; clearInterval(loadTimer); loadEl.classList.add('hidden'); photo.close(); photo.hidePrint(); running = false; trigger = button = jumpBtn = false; closeConsole(); closeTalk(); warp = -1; warpAct = null; flashEl.style.opacity = '0'; powered = false; pw = 0; if (camera) { camera.fov = 72; camera.updateProjectionMatrix(); } root.classList.add('hidden'); upright(); if (document.exitPointerLock) document.exitPointerLock(); for (const k in keys) keys[k] = false; stick = look = null; }
  document.addEventListener('timemachine:jump', () => { if (running) close(); });
  // what you are doing or standing at right now, in the order the game itself gives them priority. Read only: the filming code panel (codepanel.js) follows it
  function doing() {
    if (!running) return null;
    if (picking || inStudio) return 'studio';
    if (jail >= 0) return 'jail';
    if (alarm >= 0) return 'alarm';
    if (warp >= 0) return 'timewarp';
    if (suck) return 'wormhole';
    if (consoleOpen) return 'console';
    if (chase?.active) return 'chase';
    if (race.active) return 'race';
    if (car?.busy) return 'car';
    if (moonRace?.active) return 'moonrace';
    if (buggy?.busy) return 'buggy';
    if (landing?.state.active) return 'landing';
    if (journey?.state.active) return 'journey';
    if (photo.state.on) return 'camera';
    if (handover?.active) return 'handover';
    if (talking) return 'officer';
    if (atRange && raised) return 'range';
    if (stow || don) return 'gear';
    if (onMoon) {
      const thing = moon.ship.near(me, moon.you.y);
      if (thing) return 'moon:' + thing.id;
      if (moon.nearGate(me)) return 'moongate';
      if (buggy?.near(me.x, me.z, moon.you.y)) return 'buggynear';
      return 'person';
    }
    if (nearMoonGate()) return 'moongate';
    if (journey?.walk.atDeck(me, deck)) return 'deck';
    if (journey?.walk.atLift(me)) return 'lift';
    if (nearBin() || nearBinArmed()) return 'bin';
    const pick = player && reachFor();
    if (pick?.gear) return 'gear';
    if (pick?.crystal) return 'crystal';
    if (nearOfficer()) return 'officer';
    if (nearGate()) return 'gate';
    if (vault && (vault.within(me.x, me.z) || vault.open > 0.02 || Math.hypot(me.x - vault.door[0], me.z - vault.door[1]) < 3)) return 'vault';
    if (nearSwitch()) return 'switch';
    if (nearMachine()) return 'machine';
    if (carRight()) return 'carnear';
    if (doorOpen) return 'labdoor';
    if (gateOpen) return 'gate';
    if (atRange) return 'range';
    return 'person';
  }
  const live = () => ({ doing: doing(), phase: journey?.state.phase });
  return { open, close, live, isOpen: () => running, me, car: () => car, chase: () => chase, journey: () => journey, range: () => range, moon: () => (onMoon ? moon : null), landing: () => (onMoon && landing ? landing.state : null), camera: () => camera, player: () => player, state: () => ({ talking, hand: !!handover?.active, carrying, alarm, jail, wake, accessKey, third, camD, gear: gear ? [...gear.have] : [], raised, don: don ? don.t : null, stow: stow ? stow.t : null, sounds: { ...sfx.played }, muted: sfx.muted }) };   // me, state: for tests
}
