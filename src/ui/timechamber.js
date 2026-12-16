// The time machine room: a 3D machine in the style H. G. Wells described in 1895 (brass, nickel, ivory, rock crystal,
// a saddle, two levers). Turn the big brass wheel to choose a time; a screen above the machine shows a picture from
// that time while you turn it, and the lever sends the real clock there.
import { createAutoQuality } from './autoquality.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadModel } from '../world/glb.js';
import { WIKI } from '../data/wiki.js';
import { createLab } from './lab.js';
import { createRoomTech } from './features.js';

const ARC = Math.PI * 1.7; // how far round the wheel the whole of time goes
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// what each age looked like, for the screen when there is no event (and the colours of the wheel's rim)
const ERAS = [
  [-13.0e9, 'The beginning', '#000000', '#fff2d0', 'The first moments of the universe. There is no Earth, no Sun and no stars yet.'],
  [-4.57e9, 'Before the Earth', '#05061a', '#5a4aa8', 'Stars are being born and dying. The Sun and the Earth do not exist yet.'],
  [-4.0e9, 'A molten Earth', '#220500', '#ff7a2a', 'A ball of glowing rock, hit by space debris. No ocean and no life.'],
  [-2.5e9, 'An ocean world', '#031a38', '#2a7ad0', 'Oceans cover the planet. Life is only microscopic, and there is no oxygen to breathe.'],
  [-541e6, 'Barren continents', '#2a2210', '#c9a45a', 'Continents drift on the planet, but the land is still bare rock and sand.'],
  [-252e6, 'Life in the seas', '#06283a', '#3fae8a', 'Animals fill the seas. Plants and forests spread onto the land for the first time.'],
  [-66e6, 'The age of dinosaurs', '#0a2a12', '#6fcf4a', 'Pangaea breaks apart and dinosaurs rule the land.'],
  [-2.6e6, 'The age of mammals', '#12301a', '#9fd07a', 'Mammals and birds spread across a green Earth.'],
  [-12000, 'The ice ages', '#10243a', '#cfeaff', 'Great ice sheets cover the north. Humans live as hunters and gatherers.'],
  [3000, 'Human history', '#0a1a30', '#4a9aff', 'Farming, cities, writing, empires and the whole story of people.'],
  [1.0e8, 'The future', '#021a22', '#2fe0e0', 'Predicted. This has not happened; it is what scientists expect.'],
  [6.0e9, 'The Sun swells', '#2a0a00', '#ff6a2a', 'Predicted: the Sun becomes a red giant and the Earth is scorched.'],
  [1e12, 'A dead cinder', '#050505', '#8a9ab0', 'Predicted: a cold, lifeless cinder circling a tiny white dwarf.'],
];
const eraOf = (y) => ERAS.find((e) => y <= e[0]) || ERAS[ERAS.length - 1];

// a picture for a title from Wikipedia (the title is the only thing sent); the page it came from is shown as the credit
const pics = new Map();
function wikiPic(title) {
  if (pics.has(title)) return pics.get(title);
  const load = (src, name, url) => new Promise((res) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => res({ img: im, title: name, url });
    im.onerror = () => res(null);
    im.src = src;
  });
  const page = WIKI[title];
  const p = (page // a page chosen for this event
    ? fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(page.replace(/ /g, '_'))).then((r) => r.json())
      .then((j) => (j.thumbnail ? load(j.thumbnail.source.replace(/\/\d+px-/, '/960px-'), j.title, (j.content_urls && j.content_urls.desktop.page) || 'https://en.wikipedia.org/') : null))
    : fetch('https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent(title)
      + '&gsrlimit=4&prop=pageimages|info&inprop=url&piprop=thumbnail&pithumbsize=720&format=json&origin=*').then((r) => r.json()).then((j) => {
      const pages = Object.values((j.query && j.query.pages) || {}).filter((x) => x.thumbnail).sort((a, b) => a.index - b.index);
      return pages[0] ? load(pages[0].thumbnail.source, pages[0].title, pages[0].fullurl) : null;
    })).catch(() => { pics.delete(title); return null; });
  pics.set(title, p);
  return p;
}

export function createChamber(ctx) {
  const { ALL, JUMPS, NOW, MIN_Y, MAX_Y, posOf, yearOf, parseYear, yearText, rangeText } = ctx;
  let year = NOW, pos = posOf(NOW), built = false, openState = false, raf = 0, selected = null;
  let energy = 0, wheelRot = 0, wheelTarget = 0, lastPos = pos, shownKey = '', shown = null, lever = [0, 0], leverGo = [-1, -1];
  let fx = null, hubCtx, hubTex, hubMesh, zoomK = 1, gyros = null, numShown = false, plateMat, faceMesh, procParts, composer, bloom, field, renderer, scene, camera, controls, rig, wheel, crystal, light, stars, starPos, ring, readout, readCtx, readTex, screenCv, screenCtx, screenTex;
  let roomTech = null, labFx = null, descent = 0, descOff = 0, cave = null, caveMats = [], spinX = [], plasmaMats = [], flame = null, flameLight = null, warpT = -1, warpK = 0, flash = null, curPic = null, hits = [], wheelRim, dialDrag = null, picTimer = 0, picToken = 0, staticUntil = 0, clock = 0;
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let warm = 'no', modelIn = Promise.resolve();   // 'no', 'busy' while the shaders are being built, then 'yes'
  async function warmUp() {   // the first time: build the shaders in the background, instead of freezing on the first picture
    warm = 'busy';
    const note = document.createElement('div'); note.className = 'ch-wait'; note.setAttribute('role', 'status'); note.textContent = 'Starting the time machine…'; root.appendChild(note);
    const wait = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
    try {
      await wait(modelIn, 12000);
      renderer.setRenderTarget(composer.readBuffer);   // compiled for the target the composer draws into
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await wait(ready, 20000);
    } catch (err) { console.warn('The time machine room could not be prepared early.', err); }
    note.remove(); warm = 'yes';
  }

  // ----- the page around the machine
  const root = document.createElement('div');
  root.id = 'chamber'; root.className = 'chamber hidden'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Time machine room');
  root.innerHTML = `<canvas id="chCanvas"></canvas>
    <div class="ch-top"><b>Time machine</b><span>① Choose a time with the glowing wheel or the controls below. ② Press Travel (or pull the lever).</span><button id="chWalk" class="ch-full" title="Leave the machine and walk through the lab building"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px"><path d="M2 14V6.5L8 2l6 4.5V14"/><path d="M6 14V9.5h4V14"/><path d="M1 14h14"/></svg>Walk the lab</button><button id="chFull" class="ch-full" title="Hide the panels to see the whole machine, bigger">⤢ Full view</button><button id="chClose" aria-label="Close the time machine room" title="Close the time machine room">×</button></div>
    <div class="ch-info">
      <div id="chYear" class="ch-year"></div>
      <div id="chEra" class="ch-era"></div>
      <h3 id="chTitle"></h3>
      <p id="chText"></p>
      <div id="chEvents" class="ch-evs"></div>
      <small id="chCredit"></small>
    </div>
    <div class="ch-bottom">
      <section class="ch-card">
        <h4><i>1</i> Choose a time <small>Drag the glowing wheel, scroll over it, or use these</small></h4>
        <div class="ch-row"><input id="chYearIn" type="text" autocomplete="off" placeholder="Type a year, e.g. 1914, 44 BC, 66 million years ago" aria-label="Type a year" /><button id="chSet" class="ch-btn" title="Move the wheel to the year you typed">Set year</button></div>
        <div class="ch-lbl">Step through time</div>
        <div class="ch-row ch-steps" id="chSteps"><button data-s="-1000" title="1000 years earlier">◀ 1000 yrs</button><button data-s="-100" title="100 years earlier">◀ 100</button><button data-s="-10" title="10 years earlier">◀ 10</button><button data-s="-1" title="1 year earlier">◀ 1</button><button data-s="1" title="1 year later">1 ▶</button><button data-s="10" title="10 years later">10 ▶</button><button data-s="100" title="100 years later">100 ▶</button><button data-s="1000" title="1000 years later">1000 yrs ▶</button></div>
        <input id="chRange" type="range" min="0" max="1000" step="1" aria-label="Time, from the Big Bang (left) to the far future (right)" />
        <div class="ch-lbl">Quick trips</div>
        <div class="ch-row ch-jumps" id="chJumps">${JUMPS.map(([n], i) => `<button data-j="${i}">${esc(n)}</button>`).join('')}</div>
      </section>
      <section class="ch-card ch-act">
        <h4><i>2</i> Go there</h4>
        <button id="chGo" class="ch-big"><b>▶ Travel to <span id="chGoYear"></span></b><small>Pulls the lever: the solar system's clock jumps to this date</small></button>
        <button id="chList" class="ch-alt"><b>☰ Show what happened</b><small>Opens the list of events near this date</small></button>
        <button id="chToday" class="ch-alt"><b>⟲ Back to today</b><small>Returns the clock to the present day</small></button>
      </section>
    </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); else if (e.target.tagName !== 'INPUT') { const s = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (s) { e.preventDefault(); setYear(year + s * (e.shiftKey ? 10 : e.ctrlKey ? 100 : 1)); } } });
  $('#chClose').onclick = () => close();
  $('#chWalk').onclick = () => document.dispatchEvent(new CustomEvent('lab:walk'));
  $('#chFull').onclick = () => { const f = root.classList.toggle('full'); $('#chFull').textContent = f ? '☰ Show controls' : '⤢ Full view'; zoomK = 1; if (built) resize(); };

  // ----- build the machine (once, the first time the room opens)
  function build() {
    built = true;
    const canvas = $('#chCanvas');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    composer = new EffectComposer(renderer);
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060d); scene.fog = new THREE.FogExp2(0x05060d, 0.014);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.9;
    camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100); camera.position.set(4.5, 5.0, 11);
    controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 2.6, 0); controls.enablePan = false; controls.enableZoom = false; controls.rotateSpeed = 0.8; controls.enableDamping = true;
    controls.minPolarAngle = 0.2; controls.maxPolarAngle = 1.62; // all the way round, from above to just over the floor
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.16, 0.6, 0.96); composer.addPass(bloom); composer.addPass(new OutputPass());
    rig = new THREE.Group(); scene.add(rig);

    // ----- the lab is a real building: a domed ceiling with light panels, white pillars, bright cool lighting
    cave = new THREE.Group(); scene.add(cave); caveMats = [];
    const domeCv = document.createElement('canvas'); domeCv.width = 1024; domeCv.height = 512; { const g = domeCv.getContext('2d'); g.fillStyle = '#16202c'; g.fillRect(0, 0, 1024, 512);
      g.strokeStyle = 'rgba(111,242,255,0.7)'; g.lineWidth = 4; for (let k = 0; k <= 24; k++) { g.beginPath(); g.moveTo(k * 1024 / 24, 0); g.lineTo(k * 1024 / 24, 512); g.stroke(); } for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(0, k * 64); g.lineTo(1024, k * 64); g.stroke(); }
      for (let k = 0; k < 24; k++) for (let m = 1; m < 8; m += 2) { g.fillStyle = 'rgba(235,248,255,0.85)'; g.fillRect(k * 1024 / 24 + 8, m * 64 + 14, 1024 / 24 - 16, 36); } }
    const domeTex = new THREE.CanvasTexture(domeCv); domeTex.colorSpace = THREE.SRGBColorSpace; domeTex.anisotropy = 4;
    const domeM = new THREE.MeshStandardMaterial({ map: domeTex, emissiveMap: domeTex, emissive: 0xffffff, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.5, side: THREE.BackSide }); caveMats.push(domeM);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(14.4, 56, 20, 0, Math.PI * 2, 0, Math.PI / 2), domeM); dome.scale.y = 0.62; dome.position.y = 9; cave.add(dome);
    const steelM = new THREE.MeshStandardMaterial({ color: 0xc9d4df, metalness: 0.6, roughness: 0.35 }); caveMats.push(steelM);
    const ringM = new THREE.MeshBasicMaterial({ color: 0xf2fbff, toneMapped: false }); caveMats.push(ringM);
    const amberM = new THREE.MeshBasicMaterial({ color: 0x6ff2ff, toneMapped: false }); caveMats.push(amberM);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.2, x = Math.cos(a) * 8.3, z = Math.sin(a) * 8.3; if (z > 1.5) continue;   // none in front, so they never hide the machine
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 9, 14), steelM); col.position.set(x, 4.5, z); cave.add(col);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 7, 0.1), amberM); lamp.position.set(x * 0.955, 4.5, z * 0.955); cave.add(lamp);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 20), amberM); cap.rotation.x = Math.PI / 2; cap.position.set(x, 1.0, z); cave.add(cap); }
    const lampRing = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.22, 8, 72), ringM); lampRing.rotation.x = Math.PI / 2; lampRing.position.y = 8.9; cave.add(lampRing);   // a ring of ceiling light over the machine
    const lampRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.16, 8, 48), ringM); lampRing2.rotation.x = Math.PI / 2; lampRing2.position.y = 9.6; cave.add(lampRing2);
    const lampL = new THREE.PointLight(0xe6f4ff, 40, 44, 1.2); lampL.position.set(0, 8.2, 0); cave.add(lampL);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, pl = new THREE.PointLight(0xdff0ff, 14, 26, 1.4); pl.position.set(Math.cos(a) * 8, 7.5, Math.sin(a) * 8); cave.add(pl); }
    try { labFx = createLab(scene, { crate: false }); } catch (err) { console.warn('The workshop could not be built.', err); }   // the busy futuristic workshop round the machine

    try { roomTech = createRoomTech(); scene.add(roomTech.group); } catch (err) { console.warn('The room fittings could not be built.', err); }

    const brass = new THREE.MeshStandardMaterial({ color: 0x1b2638, metalness: 0.95, roughness: 0.28 });
    const neon = new THREE.MeshStandardMaterial({ color: 0x35e6ff, emissive: 0x35e6ff, emissiveIntensity: 0.9, roughness: 0.4 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xff3ad0, emissive: 0xff3ad0, emissiveIntensity: 0.9, roughness: 0.4 });
    const nickel = new THREE.MeshStandardMaterial({ color: 0xeaf2ff, metalness: 1, roughness: 0.18 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x070a12, metalness: 0.7, roughness: 0.4 });
    const ivory = new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: 0x2ad0ff, emissiveIntensity: 0.5, metalness: 0, roughness: 0.3 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x0e1520, metalness: 0.3, roughness: 0.35 });
    const quartz = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, metalness: 0, roughness: 0.04, transmission: 0.9, thickness: 0.4, ior: 1.5, transparent: true, opacity: 0.9, emissive: 0x16a8d8, emissiveIntensity: 0.18 });
    const proc = []; // the built-in machine, hidden once the Blender model has loaded
    const add = (g, m, x, y, z, parent = rig) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); if (parent === rig) proc.push(o); return o; };

    // the floor, with brass rings
    add(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x0a0e18, metalness: 0.35, roughness: 0.55 }), 0, 0, 0).rotation.x = -Math.PI / 2;
    for (const r of [3.7, 4.0, 5.3]) { const m = add(new THREE.RingGeometry(r, r + 0.03, 96), new THREE.MeshBasicMaterial({ color: 0x35e6ff, transparent: true, opacity: 0.3 }), 0, 0.004, 0); m.rotation.x = -Math.PI / 2; }
    ring = add(new THREE.RingGeometry(3.4, 3.6, 96), new THREE.MeshBasicMaterial({ color: 0xff3ad0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.006, 0); ring.rotation.x = -Math.PI / 2;

    proc.length = 0;
    // the sled: two curved runners, the deck, and a rail round it
    for (const z of [-0.78, 0.78]) {
      add(new THREE.CapsuleGeometry(0.1, 3.2, 8, 16), nickel, 0, 0.14, z).rotation.z = Math.PI / 2;
      for (const x of [-1.2, 0, 1.2]) add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), brass, x, 0.3, z * 0.95);
    }
    add(new RoundedBoxGeometry(3.0, 0.16, 1.6, 4, 0.05), brass, 0, 0.46, 0);
    add(new RoundedBoxGeometry(2.7, 0.06, 1.34, 3, 0.02), dark, 0, 0.56, 0);
    for (let i = 0; i < 9; i++) add(new THREE.SphereGeometry(0.03, 10, 8), nickel, -1.2 + i * 0.3, 0.6, 0.62); // rivets

    // the four rock-crystal rods with brass caps and ivory joints, joined at the top by a frame
    const corners = [[-1.2, -0.62], [1.2, -0.62], [-1.2, 0.62], [1.2, 0.62]];
    for (const [x, z] of corners) {
      add(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 24), quartz, x, 1.45, z);
      add(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 20), brass, x, 0.62, z);
      add(new THREE.SphereGeometry(0.09, 20, 16), ivory, x, 2.33, z);
      add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20), nickel, x, 2.26, z);
    }
    for (const z of [-0.62, 0.62]) add(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 10), nickel, 0, 2.33, z).rotation.z = Math.PI / 2;
    for (const x of [-1.2, 1.2]) add(new THREE.CylinderGeometry(0.025, 0.025, 1.24, 10), nickel, x, 2.33, 0).rotation.x = Math.PI / 2;

    // the saddle, on a post, with a low back
    add(new THREE.CylinderGeometry(0.07, 0.1, 0.4, 16), brass, -0.62, 0.8, 0.05);
    const seat = add(new THREE.SphereGeometry(0.42, 32, 20), leather, -0.62, 1.05, 0.05); seat.scale.set(1.15, 0.3, 0.62);
    const back = add(new THREE.SphereGeometry(0.3, 24, 16), leather, -0.62, 1.32, -0.28); back.scale.set(1.1, 0.8, 0.28);

    // the big brass wheel: the whole of time round its rim, with a pointer at the top
    wheel = new THREE.Group(); wheel.position.set(0.35, 1.62, -0.55); rig.add(wheel); proc.push(wheel);
    const faceCv = wheelTexture();
    const faceTex = new THREE.CanvasTexture(faceCv); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;
    const face = add(new THREE.CircleGeometry(0.9, 128), new THREE.MeshStandardMaterial({ map: faceTex, emissiveMap: faceTex, emissive: 0xffffff, emissiveIntensity: 0.32, metalness: 0.6, roughness: 0.45 }), 0, 0, 0, wheel);
    wheelRim = add(new THREE.TorusGeometry(0.93, 0.045, 20, 128), neon, 0, 0, 0.0, wheel);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(new THREE.SphereGeometry(0.035, 10, 8), ivory, Math.sin(a) * 0.92, Math.cos(a) * 0.92, 0.055, wheel); }
    hits.push(face, wheelRim); faceMesh = face;
    const pin = add(new THREE.ConeGeometry(0.07, 0.2, 4), new THREE.MeshBasicMaterial({ color: 0xff3ad0 }), 0.35, 1.62 + 1.1, -0.45); pin.rotation.x = Math.PI; // pointer (does not turn)
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 20), brass, 0.35, 1.62, -0.64).rotation.x = Math.PI / 2; // the axle, behind
    // the glowing crystal at the hub
    crystal = add(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: 0x35e6ff, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.92 }), 0.35, 1.62, -0.36);
    light = new THREE.PointLight(0x35e6ff, 4, 7, 1.8); light.position.set(0.35, 1.62, -0.2); rig.add(light);
    const key = new THREE.DirectionalLight(0xfff4e6, 2.2); key.position.set(4, 8, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -3, near: 1, far: 25 }); scene.add(key);
    const rimL = new THREE.DirectionalLight(0x6ab8ff, 1.0); rimL.position.set(-5, 4, -4); scene.add(rimL);
    scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x2a3442, 1.0));

    // a readout plate on the console, and the two levers
    const rc = document.createElement('canvas'); rc.width = 640; rc.height = 160; readCtx = rc.getContext('2d');
    { const hc = document.createElement('canvas'); hc.width = hc.height = 256; hubCtx = hc.getContext('2d'); hubTex = new THREE.CanvasTexture(hc); hubTex.colorSpace = THREE.SRGBColorSpace; }
    readTex = new THREE.CanvasTexture(rc); readTex.colorSpace = THREE.SRGBColorSpace;
    const cons = new THREE.Group(); cons.position.set(0.55, 0.78, 0.5); cons.rotation.x = -0.55; rig.add(cons); proc.push(cons);
    add(new RoundedBoxGeometry(1.7, 0.5, 0.1, 3, 0.03), brass, 0, 0, 0, cons);
    readout = add(new THREE.PlaneGeometry(1.5, 0.3), new THREE.MeshBasicMaterial({ map: readTex, toneMapped: false }), 0, 0.1, 0.056, cons);
    plateMat = (txt) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#04101a'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#6ff2ff'; g.font = '700 25px "Courier New", monospace'; g.textAlign = 'center'; g.fillText(txt, 128, 40); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, toneMapped: false}); };
    const plate = (txt, x) => add(new THREE.PlaneGeometry(0.5, 0.12), plateMat(txt), x, -0.17, 0.056, cons);
    plate('GO TO DATE', -0.5); plate('BACK TO TODAY', 0.5);
    const lev = (x, color, k) => {
      const pivot = new THREE.Group(); pivot.position.set(x, 0, 0.05); cons.add(pivot);
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 18), nickel, 0, 0, 0, pivot).rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 12), nickel, 0, 0.3, 0, pivot);
      add(new THREE.SphereGeometry(0.075, 20, 16), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.3 }), 0, 0.64, 0, pivot);
      const h = add(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, 0.36, 0, pivot);
      h.userData.lever = k; hits.push(h);
      return pivot;
    };
    rig.userData.levers = [lev(-0.5, 0x35e6ff, 0), lev(0.5, 0xff3ad0, 1)];
    for (const l of rig.userData.levers) l.rotation.x = -0.45;

    // the screen above the machine: pictures from the time you are turning to
    screenCv = document.createElement('canvas'); screenCv.width = 1024; screenCv.height = 576; screenCtx = screenCv.getContext('2d');
    screenTex = new THREE.CanvasTexture(screenCv); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 4;
    const scr = new THREE.Group(); scr.position.set(0, 3.9, -0.7); rig.add(scr); proc.push(scr);
    add(new RoundedBoxGeometry(3.76, 2.26, 0.1, 4, 0.06), neon, 0, 0, -0.07, scr);
    add(new RoundedBoxGeometry(3.7, 2.2, 0.16, 4, 0.05), brass, 0, 0, -0.02, scr);
    add(new THREE.PlaneGeometry(3.4, 1.9125), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), 0, 0, 0.07, scr);
    for (const x of [-1.5, 1.5]) add(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 10), nickel, x * 0.9, -1.8, -0.05, scr);

    rig.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = true; o.receiveShadow = true; } });
    procParts = proc;
    // hologram rings turning round the machine
    field = new THREE.Group(); field.position.set(0, 1.4, 0); rig.add(field);
    for (const [r, col, tilt] of [[2.1, 0x35e6ff, 0.0], [2.45, 0xff3ad0, 0.5]]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
      t.rotation.x = Math.PI / 2 + tilt; field.add(t);
    }

    // streaks of light rushing past, faster the faster the wheel turns
    const N = 420; starPos = new Float32Array(N * 6);
    const seeds = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 9; seeds[i * 3] = Math.cos(a) * r; seeds[i * 3 + 1] = 0.2 + Math.random() * 8; seeds[i * 3 + 2] = -22 + Math.random() * 30; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    stars = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xaac4ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    stars.frustumCulled = false; stars.userData.seeds = seeds; scene.add(stars);

    // pointer: turn the wheel, pull a lever, or look around
    canvas.addEventListener('pointerdown', (e) => {
      const h = pick(e);
      if (h && h.object.userData.lever !== undefined) { pull(h.object.userData.lever); return; }
      if (h) { // the wheel
        const c = wheelCenter(), a = Math.atan2(e.clientY - c.y, e.clientX - c.x);
        dialDrag = { a, id: e.pointerId }; controls.enabled = false; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (dialDrag) {
        const c = wheelCenter(), a = Math.atan2(e.clientY - c.y, e.clientX - c.x);
        let d = a - dialDrag.a; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        dialDrag.a = a;
        const np = Math.min(1, Math.max(0, pos - (d / ARC) * (e.shiftKey ? 0.1 : 1)));
        setYear(yearOf(np), np);
      } else canvas.style.cursor = pick(e) ? 'grab' : '';
    });
    const end = () => { if (dialDrag) { dialDrag = null; controls.enabled = true; canvas.style.cursor = ''; } };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => { // over the wheel: turn it; anywhere else: come closer or go back
      e.preventDefault();
      const h = pick(e);
      if (h && h.object.userData.lever === undefined) {
        const s = Math.sign(e.deltaY), step = Math.max(1, Math.abs(year - NOW) * 0.005);
        setYear(year + s * step);
      } else { zoomK = Math.min(1.3, Math.max(0.4, zoomK * Math.exp(e.deltaY * 0.001))); applyDist(); }
    }, { passive: false });
    addEventListener('resize', () => open_ && layout());
    layout();
    modelIn = new Promise((done) => loadModel('models/time-machine.glb', (gltf) => { try { useModel(gltf); } catch (e) { console.warn('The time machine model could not be used; keeping the built-in machine.', e); } done(); }, undefined, done));
  }
  let open_ = false;
  // on a phone that cannot keep up: lower resolution first, then no glow, then shadows that stay still
  const auto = createAutoQuality(4, (level) => {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [2, 1.6, 1.35, 1.15][level])); composer.setPixelRatio(renderer.getPixelRatio());
    bloom.enabled = level < 2; renderer.shadowMap.autoUpdate = level < 3; renderer.shadowMap.needsUpdate = true; resize();
  });
  // on a phone the room is used sideways, like the lab: held upright, it is drawn turned a quarter and touches are turned with it
  const coarse = matchMedia('(pointer: coarse)');
  let turned = false;
  function layout() {
    const phone = coarse.matches && Math.min(innerWidth, innerHeight) < 600;
    turned = phone && innerHeight > innerWidth;
    root.classList.toggle('phone', phone); root.classList.toggle('turned', turned);
    root.style.setProperty('--ch-w', innerHeight + 'px'); root.style.setProperty('--ch-h', innerWidth + 'px');
    resize();
  }
  const box = () => (turned ? { left: 0, top: 0, width: root.clientWidth, height: root.clientHeight } : renderer.domElement.getBoundingClientRect());
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) document.addEventListener(type, (e) => {
    if (!turned || !open_ || !renderer || e.target !== renderer.domElement) return;
    const x = e.clientY, y = innerWidth - e.clientX;   // before the wheel or the camera controls see it
    Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y }, pageX: { value: x }, pageY: { value: y } });
  }, true);

  // ----- the engine: electric arcs inside the drum, arcs across the dial, a moving piston, and steam from the chimneys
  const DRUM = { x: -0.7, y: 1.45, r: 0.78, len: 1.3 };
  function makeBolt(color) {
    const N = 22, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.frustumCulled = false; l.userData = { N, life: 0 }; rig.add(l); return l;
  }
  function setBolt(l, a, b, amp) { // a jagged line from a to b
    const p = l.geometry.attributes.position, N = l.userData.N, d = b.clone().sub(a);
    const u = d.clone().cross(Math.abs(d.y) > 0.9 * d.length() ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), v = d.clone().cross(u).normalize();
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), env = Math.sin(Math.PI * t), o1 = (Math.random() - 0.5) * 2 * amp * env, o2 = (Math.random() - 0.5) * 2 * amp * env;
      p.setXYZ(i, a.x + d.x * t + u.x * o1 + v.x * o2, a.y + d.y * t + u.y * o1 + v.y * o2, a.z + d.z * t + u.z * o1 + v.z * o2);
    }
    p.needsUpdate = true;
  }
  function makeEngineFx(m, by, W) {
    const puff = document.createElement('canvas'); puff.width = puff.height = 64; const g = puff.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(puff);
    const tops = [new THREE.Vector3(DRUM.x + 0.95, 3.3, 0), new THREE.Vector3(DRUM.x + 0.4, 2.83, 0)];
    const steam = Array.from({ length: 30 }, (_, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xe6eef6, transparent: true, opacity: 0, depthWrite: false })); rig.add(sp);
      sp.userData = { age: Math.random() * 2, life: 1.6 + Math.random() * 0.6, from: tops[i % 2], vx: 0.05 + Math.random() * 0.08, vy: 0.4 + Math.random() * 0.2, ox: (Math.random() - 0.5) * 0.12 };
      return sp;
    });
    fx = {
      t: 0, core: crystal.position, steam, rod: by('PistonRod'), rodX: by('PistonRod') ? by('PistonRod').position.x : 0,
      bolts: [makeBolt(0x9fe8ff), makeBolt(0xffffff), makeBolt(0x6ad0ff), makeBolt(0xffc27a)],
      dial: [makeBolt(0x6ff2ff), makeBolt(0xff7be0)], dialC: W.position.clone(), fly: by('SpinZ1') ? by('SpinZ1').position : null, lit: 0,
    };
  }
  function fxUpdate(dt) {
    const f = fx; f.t += dt; f.lit = 0;
    if (f.rod) f.rod.position.x = f.rodX + Math.sin(f.t * (7 + energy * 28)) * 0.11; // the piston pumps
    // arcs from the crystal to the glass, and from the flywheel to the crystal
    const chance = 0.3 + energy * 0.7;
    f.bolts.forEach((b, i) => {
      b.userData.life -= dt;
      if (b.userData.life <= 0) {
        if (Math.random() < chance * dt * 12) {
          const ang = Math.random() * Math.PI * 2, x = DRUM.x + (Math.random() - 0.5) * 2 * DRUM.len;
          const end = i === 3 && f.fly ? f.fly.clone() : new THREE.Vector3(x, DRUM.y + Math.cos(ang) * DRUM.r, Math.sin(ang) * DRUM.r);
          b.userData.end = end; b.userData.life = 0.05 + Math.random() * 0.12;
        } else { b.material.opacity = 0; return; }
      }
      setBolt(b, f.core, b.userData.end, 0.1); b.material.opacity = 0.6 + Math.random() * 0.4; f.lit++;
    });
    // arcs jumping across the dial while the wheel is turning
    f.dial.forEach((b, i) => {
      b.userData.life -= dt;
      if (energy > 0.25) {
        if (b.userData.life <= 0) {
          const a1 = Math.random() * Math.PI * 2, a2 = a1 + 1.2 + Math.random() * 2, R2 = 1.2;
          b.userData.a = new THREE.Vector3(f.dialC.x + Math.sin(a1) * R2, f.dialC.y + Math.cos(a1) * R2, f.dialC.z + 0.2);
          b.userData.b = new THREE.Vector3(f.dialC.x + Math.sin(a2) * R2, f.dialC.y + Math.cos(a2) * R2, f.dialC.z + 0.2); b.userData.life = 0.05 + Math.random() * 0.1;
        }
        setBolt(b, b.userData.a, b.userData.b, 0.12); b.material.opacity = 0.5 + Math.random() * 0.5; f.lit++;
      } else b.material.opacity = 0;
    });
    // steam puffs rise from the chimneys and fade out
    f.steam.forEach((sp) => {
      const u = sp.userData; u.age += dt * (1 + energy * 1.5); if (u.age > u.life) { u.age = 0; }
      const k = u.age / u.life;
      sp.position.set(u.from.x + u.ox + u.vx * u.age, u.from.y + u.vy * u.age, u.from.z);
      sp.scale.setScalar(0.15 + k * 0.5); sp.material.opacity = Math.sin(Math.PI * k) * (0.28 + energy * 0.3);
    });
    light.intensity += f.lit * 1.6;
  }

  // swap in the model made in Blender (tools/blender/make_time_machine.py): the same named parts do the same jobs
  function useModel(gltf) {
    const m = gltf.scene, by = (n) => m.getObjectByName(n);
    const W = by('Wheel'), C = by('Crystal'), L0 = by('LeverGo'), L1 = by('LeverToday'), con = by('Console'), RP = by('ReadoutPlane'), SP = by('ScreenPlane');
    if (!(W && C && L0 && L1 && con && RP && SP)) throw new Error('a named part is missing');
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      if (o.material.name === 'Glass') { // real glass: it bends and reflects what is behind it
        o.material = new THREE.MeshPhysicalMaterial({ color: 0xe4f6ff, metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.15, ior: 1.45, envMapIntensity: 1.8, clearcoat: 1, clearcoatRoughness: 0.03, attenuationColor: new THREE.Color(0xbfe8ff), attenuationDistance: 4, side: THREE.DoubleSide });
        o.castShadow = false;
      }
    });
    procParts.forEach((o) => { o.visible = false; });
    rig.add(m); field.visible = false;
    spinX = []; plasmaMats = []; m.traverse((o) => { if (/^SpinX/.test(o.name)) spinX.push(o); if (o.isMesh && o.material && o.material.name === 'Plasma') { o.material.toneMapped = false; plasmaMats.push(o.material); } });
    const nz = by('Nozzle');
    if (nz) { // the engine's exhaust: a cone of plasma that grows with the machine's energy
      const geo = new THREE.CylinderGeometry(0.12, 0.92, 1, 40, 1, true); geo.translate(0, 0.5, 0); geo.rotateZ(Math.PI / 2);
      flame = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        uniforms: { uK: { value: 0.2 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uK, uTime; varying vec2 vUv;
          void main(){ float along = vUv.y, flick = 0.75 + 0.25 * sin(uTime * 38.0 + vUv.x * 20.0 + along * 14.0) * sin(uTime * 23.0 - along * 9.0);
            vec3 hot = mix(vec3(0.75, 0.95, 1.0), vec3(0.15, 0.45, 1.0), pow(along, 0.6));
            float a = pow(1.0 - along, 1.4) * flick * uK; gl_FragColor = vec4(hot * (1.0 + (1.0 - along) * 1.5), a); }`,
      }));
      flame.frustumCulled = false; flame.position.copy(nz.getWorldPosition(new THREE.Vector3())); rig.add(flame);
      flameLight = new THREE.PointLight(0x6ad8ff, 2, 9, 1.6); flameLight.position.copy(flame.position).add(new THREE.Vector3(-0.8, 0, 0)); rig.add(flameLight);
    }
    gyros = []; m.traverse((o) => { if (/^SpinZ/.test(o.name)) gyros.push(o); });
    ['LampA', 'LampB'].forEach((n) => { const L = by(n); if (L) { const pl = new THREE.PointLight(0xff9040, 2.2, 4.5, 1.8); pl.position.copy(L.position); rig.add(pl); } });
    W.scale.setScalar(1.15); // a bigger dial, so it can be read
    hubMesh = new THREE.Mesh(new THREE.CircleGeometry(0.27, 48), new THREE.MeshBasicMaterial({ map: hubTex, toneMapped: false, transparent: true }));
    hubMesh.position.set(W.position.x, W.position.y, W.position.z + 0.155); rig.add(hubMesh); drawHub();
    wheel = W; faceMesh.removeFromParent(); faceMesh.position.set(0, 0, 0); W.add(faceMesh);
    hits = [faceMesh]; W.traverse((o) => { if (o.isMesh) hits.push(o); });
    crystal = C; C.material = new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: 0x35e6ff, emissiveIntensity: 1.0, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.92 });
    light.position.set(C.position.x, C.position.y, C.position.z + 0.2);
    const invisible = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    [L0, L1].forEach((L, k) => {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 8), invisible); h.position.set(0, 0.36, 0); h.userData.lever = k; L.add(h); hits.push(h);
      L.rotation.x = -0.45; L.userData.fired = false;
    });
    rig.userData.levers = [L0, L1];
    makeEngineFx(m, by, W);
    RP.add(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.3), new THREE.MeshBasicMaterial({ map: readTex, toneMapped: false })).translateY(0));
    [['GO TO DATE', -0.5], ['BACK TO TODAY', 0.5]].forEach(([t, x]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), plateMat(t)); p.position.set(x, -0.17, 0.059); con.add(p); });
    SP.add(new THREE.Mesh(new THREE.PlaneGeometry(4.12, 2.318), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })));
  }

  // the wheel's face: era colours round the rim, ticks, labels and a dot for every recorded event
  function wheelTexture() {
    const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = S / 2;
    g.fillStyle = '#050a14'; g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.fill();
    const ang = (p) => (p - 0.5) * ARC; // clockwise from the top
    const band = (y0, y1, col) => { g.strokeStyle = col; g.lineWidth = 90; g.beginPath(); g.arc(R, R, R - 100, ang(posOf(y0)) - Math.PI / 2, ang(posOf(y1)) - Math.PI / 2); g.stroke(); };
    let prev = MIN_Y; for (const e of ERAS) { const hi = Math.min(e[0], MAX_Y); if (hi > prev) { band(prev, hi, e[3]); prev = hi; } }
    g.globalAlpha = 0.35; g.strokeStyle = '#000'; g.lineWidth = 90; g.beginPath(); g.arc(R, R, R - 100, ang(0) - Math.PI / 2, ang(1) - Math.PI / 2); g.stroke(); g.globalAlpha = 1;
    g.save(); g.translate(R, R);
    for (let i = 0; i <= 200; i++) { const p = i / 200, a = ang(p); g.save(); g.rotate(a); g.fillStyle = '#8feaff'; g.fillRect(-2, -R + 20, i % 10 === 0 ? 6 : 3, i % 10 === 0 ? 46 : 22); g.restore(); }
    g.fillStyle = '#ffffff';
    for (const e of ALL) { const a = ang(posOf(e.year)); g.save(); g.rotate(a); g.beginPath(); g.arc(0, -R + 175, 6, 0, Math.PI * 2); g.fill(); g.restore(); }
    const labels = [['Big Bang', -13.8e9], ['Earth forms', -4.5e9], ['Dinosaurs', -200e6], ['First people', -300000], ['History', -3000], ['Today', NOW], ['Sun dies', 5e9]];
    g.font = '700 72px "Space Grotesk", Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.shadowColor = '#00c8ff'; g.shadowBlur = 14;
    labels.forEach(([n, y], i) => { g.save(); g.rotate(ang(posOf(y))); g.fillText(n, 0, -R + [520, 400, 290][i % 3]); g.restore(); });
    g.shadowBlur = 0; g.restore();
    g.fillStyle = '#35e6ff'; g.font = '700 100px "Space Grotesk", Arial, sans-serif'; g.textAlign = 'center';
    g.fillText('◀ PAST', R - 480, R + 700); g.fillText('FUTURE ▶', R + 480, R + 700);
    g.strokeStyle = '#35e6ff'; g.lineWidth = 10; g.beginPath(); g.arc(R, R, 250, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#06222e'; g.beginPath(); g.arc(R, R, 240, 0, Math.PI * 2); g.fill();
    return c;
  }
  const wheelCenter = () => { const v = wheel.getWorldPosition(new THREE.Vector3()).project(camera), r = box(); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height }; };
  function pick(e) {
    const r = box();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    return ray.intersectObjects(hits, false)[0] || null;
  }
  function pull(k) {
    if (leverGo[k] >= 0 || warpT >= 0) return;
    leverGo[k] = 0;
  }
  const RIG_X = 1.0;   // the engine makes the machine longer to the left, so the whole is shifted back to the middle
  function applyDist() { // far enough that the whole machine fits in the space the panels leave free (the full view uses the whole screen)
    const a = camera.aspect, w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight, full = root.classList.contains('full');
    const off = camera.position.clone().sub(controls.target).normalize();
    controls.target.y = a < 0.9 ? 1.2 : 2.3; // on a phone the machine sits high, above the controls
    let d = 10.2; // fits the machine and the (smaller) screen above it, as close as it will go
    if (!full && w >= 1000) d = Math.max(d, 6.8 / (0.728 * ((w - 600) / h)));
    else if (a < 1.3) d = Math.max(d, 8.2 / (0.728 * a));
    camera.position.copy(controls.target).addScaledVector(off, d * zoomK);
  }
  function resize() {
    const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight, a = w / h;
    renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = a;
    if (root.classList.contains('phone') && !root.classList.contains('full')) camera.setViewOffset(w, h, 125, 0, w, h); else camera.clearViewOffset();   // on a phone the controls are down the right, so the machine moves left
    camera.updateProjectionMatrix();
    const wide = a > 1.35;
    rig.position.x = RIG_X;
    applyDist();
  }

  // ----- the chosen time
  function setYear(y, p) {
    year = Math.min(MAX_Y, Math.max(MIN_Y, y));
    if (Math.abs(year - NOW) < 12000) year = Math.round(year);
    pos = p === undefined ? posOf(year) : p;
    if (selected && Math.abs(selected.year - year) > Math.max(2, Math.abs(year - NOW) * 0.05)) selected = null;
    refresh(false);
  }
  const nearItems = (y) => { const w = Math.max(2, Math.abs(y - NOW) * 0.05); return ALL.filter((e) => (e.end ? e.year <= y + w && e.end >= y - w : Math.abs(e.year - y) <= w)).sort((a, b) => Math.abs(a.year - y) - Math.abs(b.year - y)); };
  function refresh(now) {
    const era = eraOf(year), items = nearItems(year).slice(0, 5), ev = selected || items[0] || null;
    $('#chYear').textContent = yearText(year); $('#chGoYear').textContent = yearText(year);
    $('#chEra').textContent = era[1];
    $('#chRange').value = String(Math.round(pos * 1000));
    wheelTarget = (pos - 0.5) * ARC;
    drawReadout(); light.color.set(era[3]); crystal.material.emissive.set(era[3]);
    scene.fog.color.set(era[2]).lerp(new THREE.Color(0x05060d), 0.6); scene.background.copy(scene.fog.color);
    stars.material.color.set(era[3]).lerp(new THREE.Color(0xffffff), 0.4);
    const key = ev ? `e${ALL.indexOf(ev)}` : `era${ERAS.indexOf(era)}`;
    $('#chEvents').innerHTML = items.map((e) => `<button data-id="${ALL.indexOf(e)}" class="${e === ev ? 'on' : ''}">${esc(e.title)}</button>`).join('');
    $('#chTitle').textContent = ev ? ev.title : era[1];
    $('#chText').textContent = ev ? (ev.text.length > 330 ? ev.text.slice(0, 327) + '…' : ev.text) : era[4];
    if (key !== shownKey) { // a new picture: the year in big numbers, then the picture once it has arrived
      shownKey = key; shown = ev; curPic = null; staticUntil = performance.now() + 250; clearTimeout(picTimer); const tok = ++picToken;
      $('#chCredit').textContent = ev ? 'Looking for a picture…' : '';
      drawNumbers();
      picTimer = setTimeout(async () => {
        const r = ev ? await wikiPic(ev.title) : null;
        if (tok !== picToken) return;
        curPic = r; if (!staticUntil) drawScreen(r, ev, era);
        $('#chCredit').innerHTML = r ? `Picture: <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)} · Wikipedia</a>` : (ev ? 'No picture found for this one.' : '');
      }, now ? 0 : 260);
    } else if (!staticUntil && !numShown) drawScreen(curPic, shown, era);
  }
  function drawReadout() {
    const g = readCtx; g.fillStyle = '#0a0604'; g.fillRect(0, 0, 640, 160);
    const t = yearText(year); g.font = `700 ${t.length > 16 ? 44 : 64}px "Courier New", monospace`; g.textAlign = 'center'; g.fillStyle = '#6ff2ff'; g.shadowColor = '#00d0ff'; g.shadowBlur = 22; g.fillText(t, 320, 98); g.shadowBlur = 0;
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 160; y += 4) g.fillRect(0, y, 640, 1);
    readTex.needsUpdate = true;
    drawHub();
  }
  function drawHub() { // the chosen year, written in the middle of the dial where it does not turn
    const g = hubCtx; if (!g) return;
    g.clearRect(0, 0, 256, 256); g.fillStyle = '#031019'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
    const t = yearText(year), words = t.split(' '), lines = t.length > 8 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [t];
    g.textAlign = 'center'; g.fillStyle = '#6ff2ff'; g.shadowColor = '#00d0ff'; g.shadowBlur = 12;
    let size = lines.length > 1 ? 44 : 72; g.font = `700 ${size}px "Courier New", monospace`;
    while (Math.max(...lines.map((l) => g.measureText(l).width)) > 200 && size > 18) { size -= 3; g.font = `700 ${size}px "Courier New", monospace`; }
    lines.forEach((l, i) => g.fillText(l, 128, 128 + size * 0.3 + (i - (lines.length - 1) / 2) * size * 1.05));
    g.shadowBlur = 0; hubTex.needsUpdate = true;
  }
  function drawScreen(r, ev, era) {
    const g = screenCtx, W = 1024, H = 576;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    if (r && r.img) { // cover-fit the picture
      const k = Math.max(W / r.img.width, H / r.img.height), w = r.img.width * k, h = r.img.height * k;
      g.drawImage(r.img, (W - w) / 2, (H - h) / 2, w, h);
    } else { // no picture: a painted sky of that age
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, era[2]); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const rg = g.createRadialGradient(W / 2, H * 0.72, 10, W / 2, H * 0.72, 330); rg.addColorStop(0, era[3]); rg.addColorStop(0.5, era[3] + '55'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      g.fillStyle = era[3]; g.beginPath(); g.arc(W / 2, H * 0.78, 190, Math.PI, 0); g.fill();
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`; g.fillRect(Math.random() * W, Math.random() * H * 0.6, 2, 2); }
    }
    const v = g.createLinearGradient(0, H - 190, 0, H); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = v; g.fillRect(0, H - 190, W, 190);
    const yt = yearText(year); g.font = `700 ${yt.length > 12 ? 52 : 84}px "Courier New", monospace`; const tw = g.measureText(yt).width;
    g.fillStyle = 'rgba(2,10,16,0.62)'; g.fillRect(20, 18, tw + 44, yt.length > 12 ? 74 : 104);
    g.textAlign = 'left'; g.fillStyle = '#6ff2ff'; g.shadowColor = '#00d0ff'; g.shadowBlur = 22; g.fillText(yt, 42, yt.length > 12 ? 72 : 100); g.shadowBlur = 0;
    g.textAlign = 'left'; g.fillStyle = '#ffe9b8'; g.shadowColor = '#000'; g.shadowBlur = 8;
    g.font = '600 30px "Space Grotesk", Arial, sans-serif'; g.fillText(yearText(year), 36, H - 92);
    g.font = '700 44px "Space Grotesk", Arial, sans-serif';
    let title = ev ? ev.title : era[1]; while (g.measureText(title).width > W - 72 && title.length > 4) title = title.slice(0, -2);
    g.fillText(title + (ev && title !== ev.title ? '…' : ''), 36, H - 38); g.shadowBlur = 0;
    screenTex.needsUpdate = true;
  }
  function drawNumbers() { // the year in big glowing digits, shown while the wheel turns
    const g = screenCtx, W = 1024, H = 576, era = eraOf(year);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#02070d'); gr.addColorStop(1, era[2]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(53,230,255,0.12)'; g.lineWidth = 1;
    for (let x = 0; x <= W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const t = yearText(year); let size = 200; g.font = `700 ${size}px "Courier New", monospace`;
    while (g.measureText(t).width > W - 90 && size > 40) { size -= 6; g.font = `700 ${size}px "Courier New", monospace`; }
    g.textAlign = 'center'; g.fillStyle = '#6ff2ff'; g.shadowColor = '#00d0ff'; g.shadowBlur = 34; g.fillText(t, W / 2, H / 2 + size * 0.3); g.shadowBlur = 0;
    g.font = '600 36px "Space Grotesk", Arial, sans-serif'; g.fillStyle = '#ff7be0'; g.fillText(era[1].toUpperCase(), W / 2, H - 56);
    g.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    screenTex.needsUpdate = true;
  }

  // ----- every frame
  let last = 0;
  function frame(ts) {
    if (!open_) return;
    raf = requestAnimationFrame(frame);
    if (warm !== 'yes') { if (warm === 'no') warmUp(); last = ts; return; }
    auto.tick();
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts; clock += dt;
    // the wheel follows the chosen time, and the faster it turns the more energy the machine has
    const before = wheelRot; wheelRot += (wheelTarget - wheelRot) * Math.min(1, dt * 9); wheel.rotation.z = wheelRot;
    const speed = Math.abs(wheelRot - before) / Math.max(dt, 1e-3);
    energy += (Math.min(1, speed * 0.9) - energy) * Math.min(1, dt * (speed * 0.9 > energy ? 12 : 2.5));
    if (gyros) { gyros.forEach((g, i) => { g.rotation.z += dt * (i % 2 ? -1 : 1) * (1.0 + 0.2 * (i % 3)) * (1 + energy * 9); }); }
    const wp = warpT >= 0 ? Math.min(1, warpT / 1.9) : 0, warpE = wp * wp;
    spinX.forEach((g) => { g.rotation.x += dt * (4 + energy * 40 + warpE * 80); });
    plasmaMats.forEach((pm) => { pm.emissiveIntensity = 3.5 + energy * 5 + warpE * 8 + Math.sin(clock * 9) * 0.4; });
    if (flame) { flame.material.uniforms.uTime.value = clock; flame.material.uniforms.uK.value = 0.18 + energy * 0.7 + warpE; flame.scale.set(1.2 + energy * 3.2 + warpE * 11, 1 + warpE * 0.9, 1 + warpE * 0.9); flameLight.intensity = 2 + energy * 9 + warpE * 25; }
    if (warpT >= 0) warpFrame(dt, wp);
    if (labFx) { labFx.group.visible = wp < 0.55; if (labFx.group.visible) labFx.update(dt, energy); }
    if (roomTech) { roomTech.group.visible = wp < 0.55; if (roomTech.group.visible) roomTech.update(dt, energy); }
    if (cave) { const fade = 1 - Math.min(1, wp * 1.6); cave.visible = fade > 0.02; caveMats.forEach((m) => { m.transparent = fade < 1; m.opacity = fade; }); }
    crystal.rotation.y += dt * (0.6 + energy * 9); crystal.rotation.x = Math.sin(clock * 0.7) * 0.2;
    crystal.material.emissiveIntensity = 0.7 + energy * 1.6 + Math.sin(clock * 3) * 0.1;
    light.intensity = 3 + energy * 7 + Math.sin(clock * 5) * 0.4;
    ring.material.opacity = 0.08 + energy * 0.3 + Math.sin(clock * 2) * 0.02; ring.rotation.z += dt * (0.1 + energy * 3);
    // starlight streaks
    const seeds = stars.userData.seeds, n = seeds.length / 3, len = 0.1 + energy * 3.5 + warpE * 22, v = (2 + energy * 38 + warpE * 160) * dt;
    for (let i = 0; i < n; i++) {
      let z = seeds[i * 3 + 2] + v; if (z > 8) z = -22; seeds[i * 3 + 2] = z;
      starPos.set([seeds[i * 3], seeds[i * 3 + 1], z, seeds[i * 3], seeds[i * 3 + 1], z - len], i * 6);
    }
    stars.geometry.attributes.position.needsUpdate = true;
    // levers pulled: forward, hold a moment, then act
    for (let k = 0; k < 2; k++) {
      const L = rig.userData.levers[k];
      if (leverGo[k] >= 0) {
        leverGo[k] += dt; const t = leverGo[k];
        L.rotation.x = -0.45 + 1.1 * Math.min(1, t / 0.35) - (t > 0.6 ? 1.1 * Math.min(1, (t - 0.6) / 0.4) : 0);
        if (t > 0.45 && !L.userData.fired) { L.userData.fired = true; fire(k); }
        if (t > 1) { leverGo[k] = -1; L.userData.fired = false; L.rotation.x = -0.45; }
      }
    }
    if (fx) fxUpdate(dt);
    const turning = energy > 0.35 || performance.now() < staticUntil;
    if (turning) { drawNumbers(); numShown = true; } else if (numShown || staticUntil) { staticUntil = 0; numShown = false; drawScreen(curPic, shown, eraOf(year)); }
    // arriving through the lab's shaft: the view drops from high above, down through the rock, and settles beside the machine
    camera.position.y -= descOff;
    if (descent > 0) { descent = Math.max(0, descent - dt); const k = descent / 2.6, e = k * k * (3 - 2 * k); descOff = e * 17; if (flash && !(warpT >= 0)) { flash.style.background = '#000'; flash.style.opacity = String(Math.max(0, (k - 0.7) * 2)); } } else descOff = 0;
    controls.update();
    camera.position.y += descOff;
    field.rotation.y += dt * (0.2 + energy * 2); field.children[1].rotation.z += dt * 0.3;
    composer.render();
  }
  function fire(k) { // lever 0: travel to the chosen time; lever 1: back to today. First the engine goes to full power and the machine leaps away at super speed.
    if (warpT >= 0) return;
    warpK = k; warpT = 0; controls.enabled = false; descent = 0;
    if (!flash) { flash = document.createElement('div'); flash.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:50'; root.appendChild(flash); }
    flash.style.opacity = '0'; flash.style.background = '#fff';
  }
  function warpFrame(dt, p) {
    warpT += dt; energy = 1;
    camera.fov = 40 + 62 * p * p; camera.updateProjectionMatrix();
    bloom.strength = 0.16 + 1.5 * p;
    const sh = 0.04 * p; camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh;
    rig.position.x -= dt * 30 * p * p * p;                     // the machine tears away down its own axis
    if (flash) flash.style.opacity = String(Math.max(0, (p - 0.72) / 0.28));
    if (warpT >= 2.0) {
      const k = warpK; endWarp();
      if (k === 0) ctx.onTravel(year, selected || (nearItems(year)[0] && Math.abs(nearItems(year)[0].year - year) < 1 ? nearItems(year)[0] : null));
      else ctx.onToday();
      close();
    }
  }
  function endWarp() { warpT = -1; camera.fov = 40; camera.updateProjectionMatrix(); bloom.strength = 0.16; rig.position.x = RIG_X; controls.enabled = true; if (flash) flash.style.opacity = '0'; }

  // ----- the controls under the machine
  $('#chRange').addEventListener('input', (e) => { const p = Number(e.target.value) / 1000; setYear(yearOf(p), p); });
  const submit = () => { const y = parseYear($('#chYearIn').value); const b = $('#chYearIn'); if (y === null) { b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 700); return; } selected = null; setYear(y); b.blur(); };
  $('#chSet').onclick = submit;
  $('#chYearIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  $('#chSteps').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (b) { selected = null; setYear(year + Number(b.dataset.s)); } });
  $('#chJumps').addEventListener('click', (e) => { const b = e.target.closest('[data-j]'); if (!b) return; const [, y] = JUMPS[Number(b.dataset.j)]; selected = null; setYear(y === null ? NOW : y); });
  $('#chEvents').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b) return; selected = ALL[Number(b.dataset.id)]; setYear(selected.year); });
  $('#chGo').onclick = () => pull(0);
  $('#chToday').onclick = () => pull(1);
  $('#chList').onclick = () => { close(); ctx.onList(year); };

  function open(y, opts) {
    if (!built) build();
    descent = opts && opts.descend ? 2.6 : 0; descOff = 0;
    if (descent && !flash) { flash = document.createElement('div'); flash.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;z-index:50'; root.appendChild(flash); }
    root.classList.remove('hidden'); open_ = true; selected = null; shownKey = '';
    layout();
    const yy = Math.min(MAX_Y, Math.max(MIN_Y, y === undefined ? NOW : y));
    year = Math.abs(yy - NOW) < 12000 ? Math.floor(yy) : yy; pos = posOf(year); wheelRot = (pos - 0.5) * ARC; wheelTarget = wheelRot; refresh(true);
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    if (!coarse.matches) setTimeout(() => $('#chGo').focus({ preventScroll: true }), 50);
  }
  function close() { if (warpT >= 0) endWarp(); open_ = false; cancelAnimationFrame(raf); root.classList.add('hidden'); if (dialDrag) { dialDrag = null; controls.enabled = true; } }
  return { open, close, isOpen: () => open_ };
}
