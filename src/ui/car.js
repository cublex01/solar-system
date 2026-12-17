// The police car in the desert: walk up, open the door by its handle, get in and drive. The model is "NCPD Villefort
// Police Cruiser" by valvetin (see models/CREDITS.md), split into body, driver's door, four wheels and four lamps.
// The car's own coordinates: +z is its nose, +x its left (the driver's) side, y 0 the ground.
import * as THREE from 'three';
import { loadModel } from '../world/glb.js';

const HOME = { x: 25.9, z: 88.45, h: -2.856 };   // in a bay of the car park
const HINGE = new THREE.Vector3(0.933, 0.616, 1.012), HANDLE = new THREE.Vector3(1.0, 0.83, -0.1), OPEN = -1.15;
const BASE = 3.2, TOP = 36, BACK = -9;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t, a, b) => { const q = clamp((t - a) / (b - a)); return q * q * (3 - 2 * q); };
const ENTER = 5.25, EXIT = 4.1;

export function createCar({ scene, player, clear, walkable, sfx, say }) {
  const group = new THREE.Group(), sprung = new THREE.Group(); group.add(sprung);
  const wheels = [], lamps = {}; let door = null, ready = false;
  const st = { mode: 'parked', t: 0, x: HOME.x, z: HOME.z, h: HOME.h, v: 0, steer: 0, roll: 0, pitch: 0, spin: 0, siren: false, horn: false, brake: false, from: null, last: 0 };
  scene.add(group);
  loadModel('models/police-car.glb', (gltf) => {
    for (const o of [...gltf.scene.children]) {
      o.traverse((n) => {
        if (!n.isMesh) return;
        for (const m of [].concat(n.material)) {
          if (m.name !== 'Hologram' && m.name !== 'Decals') { m.transparent = false; m.alphaTest = 0.2; m.depthWrite = true; }
          if (m.name.startsWith('lamp_')) lamps[m.name] = { m, color: m.emissive.clone(), map: m.emissiveMap };
        }
      });
      if (o.name.startsWith('wheel_')) { o.rotation.order = 'YXZ'; wheels.push(o); group.add(o); }
      else { if (o.name === 'door') door = o; sprung.add(o); }
    }
    ready = !!door;
    if (ready) buildCockpit();
  }, undefined, (err) => console.warn('The police car could not be loaded.', err));

  // ---------------------------------------------------------------- the driver's view: the model's own steering wheel, cut free so it turns,
  // two gloved hands on it and a speedometer on the dash
  let wheelAt = null, cockpit = null, dial = null, dialText = '', glass = [];
  const axis = new THREE.Vector3(), upRim = new THREE.Vector3(), hands = [];
  function buildCockpit() {
    const inBox = (v) => v.x > 0.272 && v.x < 0.698 && v.y > 0.693 && v.y < 1.09 && v.z > 0.528 && v.z < 0.748;
    const found = [];
    sprung.updateMatrixWorld(true);
    const inv = sprung.matrixWorld.clone().invert(), v = new THREE.Vector3();
    sprung.traverse((n) => { if (n.isMesh && n.material.name === 'PoliceInterior' && n.geometry.index) found.push(n); });
    wheelAt = new THREE.Group(); wheelAt.position.set(0.485, 0.892, 0.64);
    let top = [0, 0], low = [0, 0];
    for (const n of found) {
      if (door === n || door.getObjectById(n.id)) continue;
      const g = n.geometry, pos = g.attributes.position, ix = g.index.array, m = inv.clone().multiply(n.matrixWorld), keep = [], cut = [];
      const inside = new Uint8Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        if (inBox(v)) { inside[i] = 1; if (v.y > 1.03) { top[0] += v.z; top[1]++; } else if (v.y < 0.76) { low[0] += v.z; low[1]++; } }
      }
      for (let i = 0; i < ix.length; i += 3) (inside[ix[i]] && inside[ix[i + 1]] && inside[ix[i + 2]] ? cut : keep).push(ix[i], ix[i + 1], ix[i + 2]);
      if (!cut.length) continue;
      const free = g.clone(); free.setIndex(cut); free.applyMatrix4(m); free.translate(-0.485, -0.892, -0.64);
      free.computeBoundingSphere(); free.computeBoundingBox();
      g.setIndex(keep);
      wheelAt.add(new THREE.Mesh(free, n.material));
    }
    // and the windscreen, so it can be taken out of the way when you look through it
    const skins = []; sprung.traverse((n) => { if (n.isMesh && n.material.name === 'PoliceExterior' && n.geometry.index && n !== door && !door.getObjectById(n.id)) skins.push(n); });
    for (const n of skins) {
      const g = n.geometry, pos = g.attributes.position, ix = g.index.array, m = inv.clone().multiply(n.matrixWorld), keep = [], cut = [], inside = new Uint8Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        inside[i] = Math.abs(0.887 * v.y + 0.462 * v.z - 1.392) < 0.085 && Math.abs(v.x) < 0.97 && v.y > 0.93 && v.y < 1.42 ? 1 : 0;
      }
      for (let i = 0; i < ix.length; i += 3) (inside[ix[i]] && inside[ix[i + 1]] && inside[ix[i + 2]] ? cut : keep).push(ix[i], ix[i + 1], ix[i + 2]);
      if (!cut.length) continue;
      const pane = g.clone(); pane.setIndex(cut); g.setIndex(keep);
      const mesh = new THREE.Mesh(pane, n.material); mesh.position.copy(n.position); mesh.quaternion.copy(n.quaternion); mesh.scale.copy(n.scale);
      n.parent.add(mesh); glass.push(mesh);
    }
    const lean = top[1] && low[1] ? top[0] / top[1] - low[0] / low[1] : 0.14;
    upRim.set(0, 0.33, lean).normalize(); axis.set(0, -upRim.z, upRim.y);
    sprung.add(wheelAt);

    cockpit = new THREE.Group(); cockpit.visible = false; sprung.add(cockpit);
    const glove = new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.75 }), sleeve = new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 0.9 });
    for (const side of [1, -1]) {
      const hand = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.055, 4, 10), glove); palm.scale.z = 0.78; hand.add(palm);
      for (let f = 0; f < 4; f++) {
        const finger = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.011, 6, 12, Math.PI * 1.25), glove);
        finger.rotation.set(Math.PI / 2, 0, -0.4); finger.position.set(-side * 0.008, -0.036 + f * 0.024, 0.014); hand.add(finger);
      }
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.05, 1, 12), sleeve);
      cockpit.add(hand, arm);
      hands.push({ side, hand, arm, elbow: new THREE.Vector3(0.485 + side * 0.3, 0.74, 0.16) });
    }
    const c = document.createElement('canvas'); c.width = 512; c.height = 208;
    dial = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.102), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, toneMapped: false, depthWrite: false, depthTest: false }));
    dial.material.map.colorSpace = THREE.SRGBColorSpace;
    dial.position.set(0.485, 1.158, 0.8); dial.rotation.set(0.25, Math.PI, 0, 'YXZ'); dial.renderOrder = 2;
    cockpit.add(dial);
    const lampIn = new THREE.PointLight(0x9fc4ff, 0.35, 1.6, 1.5); lampIn.position.set(0.3, 1.28, 0.3); cockpit.add(lampIn);
  }
  const upY = new THREE.Vector3(0, 1, 0), grip = new THREE.Vector3(), span = new THREE.Vector3();
  function drive() {
    if (!wheelAt) return;
    const turn = st.steer * 3.4;
    wheelAt.quaternion.setFromAxisAngle(axis, turn);
    if (!cockpit.visible) return;
    const held = clamp(turn, -1.15, 1.15);   // past that the rim slides through your hands
    for (const h of hands) {
      grip.copy(upRim).multiplyScalar(0.178 * Math.cos(1.15)); grip.x += h.side * 0.178 * Math.sin(1.15);
      grip.applyAxisAngle(axis, held);
      h.hand.position.copy(grip).add(wheelAt.position).addScaledVector(axis, -0.012);
      h.hand.quaternion.setFromUnitVectors(upY, span.copy(grip).cross(axis).normalize().multiplyScalar(h.side));
      span.copy(h.hand.position).sub(h.elbow);
      const long = span.length();
      h.arm.scale.y = Math.max(0.05, long - 0.045);
      h.arm.quaternion.setFromUnitVectors(upY, span.normalize());
      h.arm.position.copy(h.elbow).addScaledVector(span, (long - 0.045) / 2);
    }
    const kmh = Math.round(Math.abs(st.v) * 3.6), gear = st.v < -0.5 ? 'R' : kmh < 2 ? 'P' : 'D', text = kmh + gear + (st.siren ? '!' : '');
    if (text === dialText) return; dialText = text;
    const c = dial.material.map.image, g = c.getContext('2d');
    g.clearRect(0, 0, 512, 208);
    g.fillStyle = 'rgba(3,12,22,0.82)'; g.beginPath(); g.roundRect(4, 4, 504, 200, 28); g.fill();
    g.strokeStyle = st.siren ? '#ff4a5a' : '#53e6ff'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#e9fbff'; g.textAlign = 'right'; g.font = '600 148px system-ui, sans-serif'; g.fillText(String(kmh), 318, 156);
    g.textAlign = 'left'; g.font = '500 44px system-ui, sans-serif'; g.fillStyle = '#7fb9c9'; g.fillText('km/h', 342, 156);
    g.font = '700 76px system-ui, sans-serif'; g.fillStyle = gear === 'R' ? '#ffb347' : '#53e6ff'; g.fillText(gear, 350, 96);
    g.fillStyle = 'rgba(83,230,255,0.18)'; g.fillRect(36, 174, 440, 12);
    g.fillStyle = kmh > 100 ? '#ff4a5a' : '#53e6ff'; g.fillRect(36, 174, 440 * Math.min(1, kmh / (TOP * 3.6)), 12);
    dial.material.map.needsUpdate = true;
  }

  // lights exist from the start and are only turned up and down, so nothing has to be rebuilt when they come on
  const beam = new THREE.SpotLight(0xfff0cf, 0, 55, 0.55, 0.6, 1.2);
  beam.position.set(0, 0.8, 2.7); beam.target.position.set(0, 0.1, 14); group.add(beam, beam.target);
  const red = new THREE.PointLight(0xff2030, 0, 22, 1.5), blue = new THREE.PointLight(0x2060ff, 0, 22, 1.5);
  red.position.set(0.45, 2, 0.2); blue.position.set(-0.45, 2, 0.2); group.add(red, blue);
  // the lamps themselves: a hot spot on each lens with a soft glare round it, so the light is seen to come from the car
  const glare = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 1], [0.12, 0.85], [0.3, 0.28], [0.6, 0.07], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const shine = (color, spots) => {
    const material = new THREE.SpriteMaterial({ map: glare, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
    for (const [x, y, z, size] of spots) { const s = new THREE.Sprite(material); s.position.set(x, y, z); s.scale.setScalar(size); s.renderOrder = 3; sprung.add(s); }
    material.visible = false; return material;
  };
  const heads = shine(0xfff1c8, [[-0.6, 0.72, 2.74, 0.95], [0.6, 0.72, 2.74, 0.95], [-0.28, 0.72, 2.78, 0.6], [0.28, 0.72, 2.78, 0.6]]);
  const tails = shine(0xff1a12, [[-0.78, 0.75, -2.72, 0.75], [0.78, 0.75, -2.72, 0.75], [-0.3, 0.75, -2.72, 0.5], [0.3, 0.75, -2.72, 0.5]]);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 6.3), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    g.filter = 'blur(9px)'; g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(14, 16, 36, 96); return new THREE.CanvasTexture(c);
  })() }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.035; group.add(shadow);

  // sand thrown up behind the back wheels
  const N = 260, dustAt = new Float32Array(N * 3), dustV = new Float32Array(N * 3), dustLife = new Float32Array(N), dustA = new Float32Array(N);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustAt, 3)); dustGeo.setAttribute('fade', new THREE.BufferAttribute(dustA, 1));
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute float fade; varying float vF; void main(){ vF = fade; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(220.0, (1.6 - fade) * 420.0 / -p.z); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float vF; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.72, 0.6, 0.43, smoothstep(0.5, 0.05, d) * vF * 0.32); }',
  }));
  dust.frustumCulled = false; scene.add(dust);
  let dustN = 0, dustDue = 0;
  function puffs(dt, hard) {
    dustDue += dt * hard;
    while (dustDue >= 1) {
      dustDue -= 1; const i = dustN++ % N, p = world(Math.random() < 0.5 ? 0.85 : -0.85, -1.9);
      dustAt.set([p.x, 0.15, p.z], i * 3);
      dustV.set([(Math.random() - 0.5) * 2.4 - Math.sin(st.h) * st.v * 0.12, 0.5 + Math.random() * 1.4, (Math.random() - 0.5) * 2.4 - Math.cos(st.h) * st.v * 0.12], i * 3);
      dustLife[i] = 1;
    }
    for (let i = 0; i < N; i++) {
      if (dustLife[i] <= 0) { dustA[i] = 0; continue; }
      dustLife[i] -= dt * 0.75; dustA[i] = Math.max(0, dustLife[i]);
      for (let k = 0; k < 3; k++) { dustAt[i * 3 + k] += dustV[i * 3 + k] * dt; dustV[i * 3 + k] *= 1 - dt * 1.6; }
    }
    dustGeo.attributes.position.needsUpdate = dustGeo.attributes.fade.needsUpdate = true;
  }

  const world = (lx, lz) => ({ x: st.x + lx * Math.cos(st.h) + lz * Math.sin(st.h), z: st.z - lx * Math.sin(st.h) + lz * Math.cos(st.h) });
  const local = (x, z) => [(x - st.x) * Math.cos(st.h) - (z - st.z) * Math.sin(st.h), (x - st.x) * Math.sin(st.h) + (z - st.z) * Math.cos(st.h)];
  const EDGE = [];   // points round the car's outline, close enough together that not even a lamp post slips between two
  for (let lz = -2.6; lz <= 2.75; lz += 0.535) EDGE.push([1.05, lz], [-1.05, lz]);
  for (const lx of [-0.525, 0, 0.525]) EDGE.push([lx, 2.78], [lx, -2.63]);
  const fits = () => EDGE.every(([lx, lz]) => { const p = world(lx, lz); return clear(p.x, p.z); });

  // ---------------------------------------------------------------- the engine, siren and horn
  let au = null;
  function audio() {
    if (au) { if (au.ctx.state !== 'running') au.ctx.resume(); return au; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ctx = new AC(), out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    const eng = ctx.createGain(); eng.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2.5; lp.connect(eng); eng.connect(out);
    const shape = ctx.createWaveShaper(), curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) curve[i] = Math.tanh((i / 128 - 1) * 2.6);
    shape.curve = curve; shape.connect(lp);
    const voices = [['sawtooth', 1, 0.5], ['square', 0.5, 0.42], ['sawtooth', 1.01, 0.35], ['triangle', 2, 0.16]].map(([type, mul, level]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = level; o.connect(g); g.connect(shape); o.start(); return { o, mul };
    });
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const tyre = ctx.createBufferSource(), tf = ctx.createBiquadFilter(), tg = ctx.createGain();
    tyre.buffer = noise; tyre.loop = true; tf.type = 'bandpass'; tf.frequency.value = 700; tf.Q.value = 0.6; tg.gain.value = 0; tyre.connect(tf); tf.connect(tg); tg.connect(out); tyre.start();
    const sir = ctx.createOscillator(), sg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), sf = ctx.createBiquadFilter();
    sir.type = 'sawtooth'; sir.frequency.value = 950; lfo.type = 'triangle'; lfo.frequency.value = 0.34; lg.gain.value = 340; lfo.connect(lg); lg.connect(sir.frequency);
    sf.type = 'lowpass'; sf.frequency.value = 2400; sg.gain.value = 0; sir.connect(sf); sf.connect(sg); sg.connect(out); sir.start(); lfo.start();
    const hg = ctx.createGain(), hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 2200; hg.gain.value = 0; hf.connect(hg); hg.connect(out);
    for (const f of [392, 494]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(hf); o.start(); }
    au = { ctx, out, eng, lp, voices, tg, sg, hg, rpm: 0, gear: 0 };
    return au;
  }
  function sound(dt, throttle) {
    if (!au) return;
    const running = st.mode === 'driving' || (st.mode === 'entering' && st.t > 4.7) || (st.mode === 'exiting' && st.t < 0.35), t = au.ctx.currentTime;
    const sp = Math.abs(st.v), GEARS = [0, 8, 16, 25, TOP + 2];
    let g = 0; while (g < 3 && sp > GEARS[g + 1]) g++;
    const inGear = (sp - GEARS[g]) / (GEARS[g + 1] - GEARS[g]);
    let want = running ? (g ? 0.38 : 0.08) + inGear * (g ? 0.6 : 0.85) : 0;
    if (running && st.mode === 'entering') want = 0.55 * Math.sin(clamp((st.t - 4.7) / 0.55) * Math.PI) + 0.08;   // it catches, flares and settles
    au.rpm += (want - au.rpm) * Math.min(1, dt * 7);
    const f = 42 + au.rpm * 118;
    for (const v of au.voices) v.o.frequency.setTargetAtTime(f * v.mul, t, 0.03);
    au.lp.frequency.setTargetAtTime(320 + au.rpm * 1500 + Math.abs(throttle) * 500, t, 0.05);
    au.eng.gain.setTargetAtTime(running ? 0.055 + au.rpm * 0.06 + Math.abs(throttle) * 0.03 : 0, t, 0.08);
    au.tg.gain.setTargetAtTime(running ? Math.min(0.09, sp * 0.0035) : 0, t, 0.1);
    au.sg.gain.setTargetAtTime(st.siren && st.mode === 'driving' ? 0.05 : 0, t, 0.06);
    au.hg.gain.setTargetAtTime(st.horn && st.mode === 'driving' ? 0.09 : 0, t, 0.015);
    au.out.gain.setTargetAtTime(sfx.muted ? 0 : 1, t, 0.03);
  }
  function silence() { if (au) { au.out.gain.value = 0; au.ctx.suspend(); } st.horn = false; }

  // ---------------------------------------------------------------- getting in and out
  const spotAt = (lx, lz) => world(lx, lz);
  function begin(mode, me) {
    st.mode = mode; st.t = 0; st.last = 0; st.v = 0; st.from = { x: me.x, z: me.z }; audio();
  }
  const cue = (at, name, ...args) => { if (st.last < at && st.t >= at) sfx.play(name, ...args); };
  const tmp = new THREE.Vector3();
  const handleNow = () => { door.updateWorldMatrix(true, false); return door.localToWorld(tmp.copy(HANDLE).sub(HINGE)); };
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const GRAB = [1.36, -0.36], BESIDE = [1.95, -0.85], SILL = [1.08, -0.22], EDGE_SEAT = [0.78, -0.2], SEAT = [0.5, -0.2], PUSH = [1.85, -0.55];
  const CAR_SIDE = -Math.PI / 2, OUTWARD = Math.PI / 2, AHEAD = 0;   // which way they face, from the car's own heading
  const turn = (a, b, k) => a + (b - a) * k, bump = (t, a, b) => Math.sin(clamp((t - a) / (b - a)) * Math.PI);
  // where they are (car coordinates), which way they face, and how far into each movement, t seconds in
  function script() {
    const t = st.t;
    if (st.mode === 'entering') {
      let p;
      if (t < 0.8) { const s = local(st.from.x, st.from.z), side = s[0] < 1.3 ? [2.3, s[1] < 0 ? -3.6 : 3.6] : null, k = ease(t, 0, 0.8); p = side ? (k < 0.55 ? mix(s, side, k / 0.55) : mix(side, GRAB, (k - 0.55) / 0.45)) : mix(s, GRAB, k); }
      else if (t < 1.25) p = GRAB;
      else if (t < 2.0) p = mix(GRAB, BESIDE, ease(t, 1.25, 2.0));   // step back as the door comes open
      else if (t < 2.6) p = mix(BESIDE, SILL, ease(t, 2.0, 2.6));    // round into the opening, turning their back to the seat
      else if (t < 3.3) p = mix(SILL, EDGE_SEAT, ease(t, 2.6, 3.3));  // duck and sit on the edge of it
      else p = mix(EDGE_SEAT, SEAT, ease(t, 3.3, 3.95));             // swing the legs in
      const face = t < 3.3 ? turn(CAR_SIDE, OUTWARD, ease(t, 2.05, 2.65)) : turn(OUTWARD, AHEAD, ease(t, 3.3, 3.95));
      return { p, face, door: ease(t, 1.25, 1.95) * (1 - ease(t, 4.05, 4.6)), hand: ease(t, 0.8, 1.2) * (1 - ease(t, 1.75, 2.05)), sit: ease(t, 2.6, 3.3), duck: bump(t, 2.5, 3.8), shown: true };
    }
    let p;
    if (t < 1.25) p = mix(SEAT, EDGE_SEAT, ease(t, 0.55, 1.25));      // swing the legs out
    else if (t < 1.95) p = mix(EDGE_SEAT, SILL, ease(t, 1.25, 1.95));  // duck and stand
    else if (t < 2.6) p = mix(SILL, BESIDE, ease(t, 1.95, 2.6));       // step clear of the door
    else p = mix(BESIDE, PUSH, ease(t, 2.6, 3.0));
    const face = t < 1.25 ? turn(AHEAD, OUTWARD, ease(t, 0.55, 1.25)) : turn(OUTWARD, Math.PI * 1.5, ease(t, 1.95, 2.65));
    return { p, face, door: ease(t, 0.05, 0.6) * (1 - ease(t, 3.2, 3.85)), hand: ease(t, 2.85, 3.2) * (1 - ease(t, 3.65, 4.0)), sit: 1 - ease(t, 1.25, 1.95), duck: bump(t, 0.7, 2.0), shown: true };
  }

  function enter(me) {
    if (!ready || st.mode !== 'parked') return false;
    begin('entering', me); return true;
  }
  function leave(me) {
    if (st.mode !== 'driving') return false;
    if (Math.abs(st.v) > 1.5) { st.v *= 0.5; say('Slow down to get out.'); return false; }
    const out = world(...PUSH);
    if (!walkable(out.x, out.z)) { say('No room to open the door here. Move the car a little.'); return false; }
    begin('exiting', me); st.siren = false; st.horn = false; return true;
  }

  // ---------------------------------------------------------------- every frame
  function update(dt, clock, me, input) {
    if (!ready) return null;
    let throttle = 0, out = { done: null };
    if (st.mode === 'driving') {
      const want = -input.fz, braking = input.brake || (want < 0 && st.v > 0.5) || (want > 0 && st.v < -0.5);
      st.brake = braking;
      if (braking) { const cut = (input.brake ? 17 : 24) * dt; st.v = Math.abs(st.v) <= cut ? 0 : st.v - Math.sign(st.v) * cut; }
      else if (want > 0) { throttle = want; st.v += want * 14 * (1 - (Math.max(0, st.v) / TOP) ** 2) * dt; }
      else if (want < 0) { throttle = want; st.v += want * 7 * (1 - (Math.min(0, st.v) / BACK) ** 2) * dt; }
      st.v -= st.v * (Math.abs(want) < 0.05 ? 0.55 : 0.06) * dt;
      const lock = 0.6 / (1 + Math.abs(st.v) * 0.055);
      st.steer += (-input.fx * lock - st.steer) * Math.min(1, dt * 6);
      const steps = Math.ceil(Math.abs(st.v) * dt / 0.25) || 1, d = dt / steps;
      for (let i = 0; i < steps; i++) {
        const was = { x: st.x, z: st.z, h: st.h };
        st.h += (st.v / BASE) * Math.tan(st.steer) * d; st.x += Math.sin(st.h) * st.v * d; st.z += Math.cos(st.h) * st.v * d;
        if (!fits()) {
          Object.assign(st, was);
          if (Math.abs(st.v) > 5) { sfx.play('thud'); out.crash = Math.abs(st.v); }
          st.v *= -0.22; if (Math.abs(st.v) < 0.6) st.v = 0; break;
        }
      }
    } else if (st.mode !== 'parked') {
      st.t += dt;
      const s = script(), at = spotAt(...s.p);
      out.x = at.x; out.z = at.z; out.dx = at.x - me.x; out.dz = at.z - me.z; out.pose = s;
      out.face = st.h + s.face;
      door.rotation.y = OPEN * s.door;
      if (st.mode === 'entering') {
        cue(1.2, 'carOpen'); cue(4.55, 'carClose'); cue(4.67, 'carStart');
        if (st.t >= ENTER) { st.mode = 'driving'; door.rotation.y = 0; out.done = 'in'; }
      } else {
        cue(0.05, 'carOpen'); cue(3.8, 'carClose');
        if (st.t >= EXIT) { st.mode = 'parked'; door.rotation.y = 0; out.done = 'out'; }
      }
      st.last = st.t;
    }
    // the body leans out of a corner, squats as it pulls away and dips as it brakes
    const acc = (st.v - (st.wasV ?? st.v)) / Math.max(dt, 1e-3); st.wasV = st.v;
    st.roll += (clamp(st.steer * st.v * Math.abs(st.v) * 0.0009, -0.07, 0.07) - st.roll) * Math.min(1, dt * 5);
    st.pitch += (clamp(-acc * 0.0022, -0.045, 0.045) - st.pitch) * Math.min(1, dt * 5);
    const sp = Math.abs(st.v), shake = st.mode === 'driving' ? Math.sin(clock * 31) * 0.0025 + Math.sin(clock * 9.7) * sp * 0.0005 : 0;
    sprung.rotation.set(st.pitch, 0, st.roll); sprung.position.y = shake;
    group.position.set(st.x, 0, st.z); group.rotation.y = st.h;
    st.spin += (st.v / 0.38) * dt;
    for (const w of wheels) { w.rotation.x = st.spin; w.rotation.y = w.name[6] === 'F' ? st.steer : 0; }
    puffs(dt, st.mode === 'driving' && sp > 3 ? sp * 2.4 : 0);
    const on = st.mode === 'driving' || (st.mode === 'entering' && st.t > 4.7);
    beam.intensity = on ? 160 : 0;
    const flash = st.siren ? (Math.sin(clock * 11) > 0 ? 1 : 2) : 0;
    red.intensity = flash === 1 ? 90 : 0; blue.intensity = flash === 2 ? 90 : 0;
    const glow = (name, lit, color, strong) => {
      const l = lamps[name]; if (!l) return;
      if (lit) { l.m.emissive.set(color); l.m.emissiveIntensity = strong; } else { l.m.emissive.copy(l.color); l.m.emissiveIntensity = strong; }
    };
    glow('lamp_left', flash === 1, 0xff2030, flash === 1 ? 6 : flash ? 0.15 : 0.6);
    glow('lamp_right', flash === 2, 0x2060ff, flash === 2 ? 6 : flash ? 0.15 : 0.6);
    glow('lamp_head', on, 0xfff3d0, on ? 5 : 0.4);
    glow('lamp_tail', on, 0xff1810, on ? (st.brake ? 7 : 2) : 0.4);
    heads.visible = tails.visible = on;
    tails.opacity = st.brake || st.v < -0.5 ? 1 : 0.5;
    drive();
    sound(dt, throttle);
    return out;
  }

  // the arm, after the walk has posed him
  function pose(s) {
    player.seated(Math.max(s.sit, 0.2 * s.hand), s.duck);   // a bend of the knees brings the handle within reach
    if (s.hand > 0.01) player.reach(handleNow(), s.hand, 'L');   // left hand: the handle is on that side of him
  }

  return {
    group, state: st, update, pose, enter, leave, silence, world,
    get ready() { return ready; },
    get busy() { return st.mode !== 'parked'; },
    near: (x, z) => { if (!ready || st.mode !== 'parked') return false; const [lx, lz] = local(x, z); return Math.abs(lx) < 2.9 && Math.abs(lz) < 4; },
    blocks: (x, z) => { if (!ready || st.mode !== 'parked') return false; const [lx, lz] = local(x, z); return Math.abs(lx) < 1.32 && lz > -2.95 && lz < 3.05; },
    toggleSiren() { if (st.mode === 'driving') { st.siren = !st.siren; sfx.play('tap'); } return st.siren; },
    horn(on) { st.horn = on; },
    cockpit(on) { if (cockpit) { cockpit.visible = on; for (const g of glass) g.visible = !on; } },
    reset() { Object.assign(st, { mode: 'parked', t: 0, ...HOME, v: 0, steer: 0, siren: false, horn: false, brake: false }); if (door) door.rotation.y = 0; },
  };
}
