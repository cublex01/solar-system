// The inside of the station, finished off the way a real one is: equipment racks lining the slanted walls with their
// lights blinking, cable conduits in every corner, fans in the ceiling, live screens, proper hatches, and the dust that
// hangs in the air (it never settles up here, and it swirls when you fly through it).
import * as THREE from 'three';

const rng = (seed) => { let s = (seed * 9301 + 49297) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const FONT = "'Space Grotesk', Arial, sans-serif";
const W = 512, H = 296;   // a rack front

// one piece of kit on a rack: drawer, screen, vent, connectors, gauges or switches
function kit(g, x, y, w, h, r) {
  const k = Math.floor(r() * 6);
  g.fillStyle = '#b3b9c2'; g.fillRect(x, y, w, h); g.strokeStyle = '#7d848f'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  g.fillStyle = '#6a707a'; for (const [a, b] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]]) { g.beginPath(); g.arc(a, b, 3, 0, 7); g.fill(); }
  if (k === 0) {
    g.fillStyle = '#9aa1ab'; g.fillRect(x + 12, y + 14, w - 24, h - 28); g.fillStyle = '#2b3038'; g.fillRect(x + w / 2 - 22, y + h / 2 - 5, 44, 10);
    g.fillStyle = r() < 0.5 ? '#ff7a2a' : '#ffd24a'; g.fillRect(x + 12, y + 14, w - 24, 8);
  } else if (k === 1) {
    g.fillStyle = '#06141d'; g.fillRect(x + 10, y + 12, w - 20, h - 24);
    g.strokeStyle = '#37d6ff'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 12; i++) { const px = x + 14 + i * (w - 28) / 12, py = y + h * 0.62 - Math.sin(i * 1.3 + r() * 2) * h * 0.18 - r() * h * 0.1; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke(); g.fillStyle = '#8ef6ff'; for (let i = 0; i < 3; i++) g.fillRect(x + 16, y + 18 + i * 9, 20 + r() * (w * 0.4), 3);
  } else if (k === 2) {
    g.fillStyle = '#2b3038'; g.fillRect(x + 10, y + 12, w - 20, h - 24); g.fillStyle = '#868d98'; for (let yy = y + 18; yy < y + h - 16; yy += 9) g.fillRect(x + 14, yy, w - 28, 4);
  } else if (k === 3) {
    for (let a = 0; a < Math.floor((w - 20) / 26); a++) for (let b = 0; b < Math.floor((h - 20) / 26); b++) {
      const cx = x + 22 + a * 26, cy = y + 22 + b * 26;
      g.fillStyle = '#20252c'; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill(); g.strokeStyle = '#c9a85a'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.stroke();
      g.fillStyle = '#5a6068'; g.fillRect(cx - 1, cy - 5, 2, 10);
    }
  } else if (k === 4) {
    for (let a = 0; a < 2 && (a + 1) * 60 < w; a++) {
      const cx = x + 36 + a * 60, cy = y + h / 2, an = -2.2 + r() * 2.8;
      g.fillStyle = '#f2f2ee'; g.beginPath(); g.arc(cx, cy, 24, 0, 7); g.fill(); g.strokeStyle = '#20252c'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = '#d43a2a'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(an) * 19, cy + Math.sin(an) * 19); g.stroke();
    }
  } else {
    for (let a = 0; a < Math.floor((w - 24) / 22); a++) {
      const cx = x + 24 + a * 22; g.fillStyle = '#20252c'; g.fillRect(cx - 6, y + 20, 12, h - 40);
      g.fillStyle = ['#6bd66b', '#ffd24a', '#ff6a4a'][Math.floor(r() * 3)]; g.fillRect(cx - 5, y + 20 + (r() < 0.5 ? 0 : (h - 40) / 2), 10, (h - 40) / 2);
    }
  }
}

const LEDS = Array.from({ length: 20 }, (_, i) => [30 + i * 24, 25]);

function rackFace(picture, seed) {
  const r = rng(seed);
  return picture(W, H, (g) => {
    g.fillStyle = '#c4c8cf'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#9ea4ae'; g.fillRect(0, 0, W, 6); g.fillRect(0, H - 6, W, 6); g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
    g.fillStyle = '#2a2f38'; g.fillRect(14, 12, W - 28, 26);
    for (const [x, y] of LEDS) { g.fillStyle = '#10131a'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    for (let row = 0; row < 2; row++) {
      let x = 14; const y = 46 + row * 122;
      while (W - 14 - x > 40) {
        let w = [90, 130, 170, 100][Math.floor(r() * 4)]; if (x + w > W - 14 || W - 14 - (x + w) < 40) w = W - 14 - x;
        kit(g, x, y, w, 112, r); x += w + 6;
      }
    }
  });
}

// the lights on the racks: three layers that blink on their own beat
function ledLayer(picture, seed) {
  const r = rng(seed);
  return picture(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    for (const [x, y] of LEDS) {
      if (r() < 0.45) continue;
      const c = ['#5dff9a', '#5dff9a', '#ffc24a', '#58d6ff', '#ff5a4a'][Math.floor(r() * 5)];
      const glow = g.createRadialGradient(x, y, 0, x, y, 12); glow.addColorStop(0, c); glow.addColorStop(0.35, c); glow.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill();
    }
  });
}

// a screen that is always changing: where the station is, its power, its temperature, its air
function telemetry(g, w, h, t, k) {
  const m = k % 4;
  g.fillStyle = '#04121c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f7f96'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#8ef6ff'; g.font = `700 22px ${FONT}`; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillText(['ORBIT', 'POWER', 'THERMAL', 'LIFE SUPPORT'][m], 18, 14);
  g.fillStyle = '#5dff9a'; g.beginPath(); g.arc(w - 28, 26, 7, 0, 7); g.fill();
  g.strokeStyle = '#1b4d60'; g.lineWidth = 1; g.beginPath(); g.moveTo(14, 48); g.lineTo(w - 14, 48); g.stroke();
  g.font = `600 17px ${FONT}`;
  if (m === 0) {
    const cx = w * 0.33, cy = h * 0.6, a = t * 0.5;
    g.fillStyle = '#1b5fa8'; g.beginPath(); g.arc(cx, cy, 58, 0, 7); g.fill(); g.fillStyle = '#3f9a4f'; g.beginPath(); g.arc(cx - 12, cy - 8, 20, 0, 7); g.arc(cx + 22, cy + 18, 14, 0, 7); g.fill();
    g.strokeStyle = '#58d6ff'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, 98, 80, -0.35, 0, 7); g.stroke();
    const px = cx + Math.cos(a) * 98 * Math.cos(-0.35) - Math.sin(a) * 80 * Math.sin(-0.35), py = cy + Math.cos(a) * 98 * Math.sin(-0.35) + Math.sin(a) * 80 * Math.cos(-0.35);
    g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill();
    g.fillStyle = '#dff9ff'; g.fillText(`ALT  ${(408 + Math.sin(t * 0.3) * 4).toFixed(1)} km`, w * 0.62, 70); g.fillText(`VEL  ${(7.66 + Math.sin(t * 0.7) * 0.01).toFixed(3)} km/s`, w * 0.62, 100);
    g.fillText(`LAT  ${(Math.sin(a) * 51.6).toFixed(1)}°`, w * 0.62, 130); g.fillText(`ORBIT ${Math.floor(t / 90) + 41200}`, w * 0.62, 160);
  } else if (m === 1) {
    for (let i = 0; i < 8; i++) {
      const v = 0.45 + 0.4 * Math.sin(t * (0.6 + i * 0.13) + i * 1.7), x = 26 + i * ((w - 52) / 8), bw = (w - 52) / 8 - 10;
      g.fillStyle = '#0c2a38'; g.fillRect(x, 66, bw, h - 100); g.fillStyle = v > 0.8 ? '#ffc24a' : '#5dff9a'; g.fillRect(x, 66 + (h - 100) * (1 - v), bw, (h - 100) * v);
    }
    g.fillStyle = '#dff9ff'; g.fillText(`ARRAYS ${(84 + Math.sin(t) * 3).toFixed(1)} kW`, 20, h - 28);
  } else if (m === 2) {
    g.strokeStyle = '#ff9a4a'; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 60; i++) { const x = 20 + i * (w - 40) / 60, y = h * 0.62 - Math.sin(i * 0.3 + t * 1.2) * 22 - Math.sin(i * 0.11 - t * 0.4) * 30; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke(); g.strokeStyle = '#37d6ff'; g.beginPath();
    for (let i = 0; i <= 60; i++) { const x = 20 + i * (w - 40) / 60, y = h * 0.72 - Math.cos(i * 0.22 + t * 0.9) * 16; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke(); g.fillStyle = '#dff9ff'; g.fillText(`CABIN ${(22 + Math.sin(t * 0.2) * 0.4).toFixed(1)} °C`, 20, h - 28);
  } else {
    const rows = [['O₂', `${(20.9 + Math.sin(t * 0.4) * 0.05).toFixed(2)} %`], ['CO₂', `${(0.04 + Math.sin(t * 0.9) * 0.004).toFixed(3)} %`], ['PRESSURE', `${(101.3 + Math.sin(t * 0.3) * 0.1).toFixed(1)} kPa`], ['HUMIDITY', `${(46 + Math.sin(t * 0.25) * 1.5).toFixed(0)} %`], ['WATER', `${(92 - (t * 0.02) % 4).toFixed(1)} %`]];
    rows.forEach(([a, b], i) => { g.fillStyle = '#9fdcec'; g.textAlign = 'left'; g.fillText(a, 22, 62 + i * 36); g.fillStyle = '#5dff9a'; g.textAlign = 'right'; g.fillText(b, w - 24, 62 + i * 36); });
    g.textAlign = 'left';
  }
}

export function createDetail({ scene, picture, std, R, END, windows, live }) {
  const turn = new THREE.Matrix4(), alongV = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), m4 = new THREE.Matrix4();
  const metal = std(0x9aa0aa, 0.5, 0.6), conduit = std(0x8b939e, 0.4, 0.8);

  // ----- racks on the four slanted walls
  const spots = [];
  for (const side of [1, 3, 5, 7]) for (let i = 1; i <= 12; i++) {
    if (windows.has(`${side},${i}`) || ((side === 3 || side === 5) && i % 3 === 1)) continue;
    for (const off of [-0.8, 0.8]) spots.push({ side, i, off });
  }
  const place = (spot, inset) => {   // basis: x along the module, y round the ring (up the rack), z toward the room
    const a = spot.side / 8 * Math.PI * 2, out = new THREE.Vector3(Math.sin(a), -Math.cos(a), 0), across = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), s = across.y >= -1e-6 ? 1 : -1;
    turn.makeBasis(alongV.clone().multiplyScalar(s), across.clone().multiplyScalar(s), out.clone().negate());
    q.setFromRotationMatrix(turn);
    p.copy(out).multiplyScalar(R - inset).addScaledVector(across, spot.off); p.z = -END + 1 + spot.i * 2;
    return m4.compose(p, q, one);
  };
  const carcass = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.1, 0.3), metal, spots.length);
  spots.forEach((s, n) => carcass.setMatrixAt(n, place(s, 0.15)));
  scene.add(carcass);
  const plate = new THREE.PlaneGeometry(1.9, 1.1), kinds = 5, byKind = Array.from({ length: kinds }, () => []);
  spots.forEach((s, n) => { s.kind = (s.side * 7 + s.i * 3 + (s.off > 0 ? 1 : 0)) % kinds; byKind[s.kind].push(s); });
  byKind.forEach((list, k) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(plate, new THREE.MeshStandardMaterial({ map: rackFace(picture, 11 + k * 7), roughness: 0.55, metalness: 0.25 }), list.length);
    list.forEach((s, n) => mesh.setMatrixAt(n, place(s, 0.304))); scene.add(mesh);
  });
  const layers = [0, 1, 2].map((k) => {
    const mat = new THREE.MeshBasicMaterial({ map: ledLayer(picture, 101 + k * 13), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const mesh = new THREE.InstancedMesh(plate, mat, spots.length); spots.forEach((s, n) => mesh.setMatrixAt(n, place(s, 0.31 + k * 0.002))); scene.add(mesh); return mat;
  });
  // some racks carry a screen that is always changing
  const screens = [];
  spots.filter((s) => (s.side + s.i * 2 + (s.off > 0 ? 1 : 0)) % 6 === 0).slice(0, 8).forEach((s, n) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.78), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    place(s, 0.33).decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.position.addScaledVector(new THREE.Vector3(Math.sin(s.side / 8 * 6.2832), -Math.cos(s.side / 8 * 6.2832), 0), 0); scene.add(mesh);
    const screen = { g, tex, w: W, h: H, k: n }; screens.push(screen); telemetry(g, W, H, 0, n); tex.needsUpdate = true;
  });

  // ----- cable conduits in the eight corners, held by clamps
  const clamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.17, 0.12), metal, 8 * 13);
  const cableColours = [0xff7a2a, 0x58d6ff, 0xffd24a, 0x6bd66b, 0xff5a8a, 0xb07ad8, 0x58d6ff, 0xffd24a];
  let c = 0;
  for (let v = 0; v < 8; v++) {
    const ang = (v + 0.5) * Math.PI / 4, rr = R / Math.cos(Math.PI / 8) - 0.14, cx = Math.sin(ang) * rr, cy = -Math.cos(ang) * rr, tangent = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 26.6, 12), conduit); pipe.rotation.x = Math.PI / 2; pipe.position.set(cx, cy, 0); scene.add(pipe);
    for (const [d, col] of [[-0.12, cableColours[v]], [0.12, cableColours[(v + 3) % 8]]]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 26.6, 8), std(col, 0.6, 0.1)); cable.rotation.x = Math.PI / 2; cable.position.set(cx + tangent.x * d, cy + tangent.y * d, 0); scene.add(cable);
    }
    for (let i = 0; i < 13; i++) {
      p.set(cx, cy, -END + 1.2 + i * 2.05); q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang + Math.PI); clamps.setMatrixAt(c++, m4.compose(p, q, one));
    }
  }
  scene.add(clamps);

  // ----- fans in the ceiling that you can hear turn
  const fans = [];
  for (const z of [-11, -6.5, -2, 2, 6.5, 11]) {
    const y = R - 0.02, g = new THREE.Group(); g.position.set(0, y, z); scene.add(g);
    const dish = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), std(0x1a1e25, 0.7, 0.3)); dish.rotation.x = Math.PI / 2; g.add(dish);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 32), conduit); ring.rotation.x = Math.PI / 2; g.add(ring);
    const blades = new THREE.Group(); blades.position.y = -0.03; g.add(blades);
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.08), std(0x69717d, 0.5, 0.6)); b.position.x = 0.19; const pivot = new THREE.Group(); pivot.rotation.y = i * Math.PI / 3; b.rotation.x = 0.35; pivot.add(b); blades.add(pivot); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), conduit); blades.add(hub);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.012, 0.012), conduit); bar.position.y = -0.045; bar.rotation.y = a; g.add(bar); }
    fans.push(blades);
  }

  // ----- the hatches, with their hardware
  const stripe = picture(64, 16, (g, w, h) => { g.fillStyle = '#e8b82a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1c20'; for (let x = -16; x < w; x += 16) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 8, h); g.lineTo(x + 24, 0); g.lineTo(x + 16, 0); g.fill(); } });
  stripe.wrapS = THREE.RepeatWrapping; stripe.repeat.set(28, 1);
  const lamps = [];
  for (const s of [1, -1]) {
    const end = s * END, z = (d) => end - s * d;
    const hazard = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.07, 10, 64), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.6 })); hazard.position.set(0, -0.15, z(0.1)); scene.add(hazard);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), conduit); bolt.rotation.x = Math.PI / 2; bolt.position.set(Math.cos(a) * 0.9, -0.15 + Math.sin(a) * 0.9, z(0.08)); scene.add(bolt); }
    const wheel = new THREE.Group(); wheel.position.set(0, -0.15, z(0.24)); scene.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 8, 32), std(0xc9a14a, 0.35, 0.9)));
    for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.035, 0.035), std(0xc9a14a, 0.35, 0.9)); sp.rotation.z = k * Math.PI / 4; wheel.add(sp); }
    for (const [x, col] of [[-0.32, 0x5dff9a], [0, 0xffc24a], [0.32, 0xff5a4a]]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); lamp.position.set(x * s, 1.18, z(0.12)); scene.add(lamp); lamps.push({ lamp, col, k: x });
    }
    const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.34), new THREE.MeshBasicMaterial({ toneMapped: false, map: picture(288, 136, (g, w, h) => {
      g.fillStyle = '#04121c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f7f96'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
      g.textAlign = 'center'; g.fillStyle = '#8ef6ff'; g.font = `700 30px ${FONT}`; g.fillText('HATCH SEALED', w / 2, 46); g.fillStyle = '#5dff9a'; g.font = `600 26px ${FONT}`; g.fillText('101.3 kPa  ·  22 °C', w / 2, 96);
    }) }));
    gauge.position.set(1.95 * s, -0.15, z(0.1)); gauge.rotation.y = s > 0 ? Math.PI : 0; scene.add(gauge);
  }

  // ----- dust in the air: it never settles, and he stirs it
  const N = 320, P = new Float32Array(N * 3), V = new Float32Array(N * 3), D = new Float32Array(N * 3), geo = new THREE.BufferGeometry(), seed = rng(5);
  const home = (i) => { const a = seed() * 6.283, d = Math.sqrt(seed()) * 3.2; P[i * 3] = Math.cos(a) * d; P[i * 3 + 1] = Math.sin(a) * d; P[i * 3 + 2] = (seed() - 0.5) * 2 * (END - 1); };
  for (let i = 0; i < N; i++) { home(i); for (let k = 0; k < 3; k++) D[i * 3 + k] = (seed() - 0.5) * 0.09; V.set(D.subarray(i * 3, i * 3 + 3), i * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff6e6, size: 0.028, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); motes.frustumCulled = false; scene.add(motes);

  let nextScreen = 0;
  live.push((t) => {
    for (let k = 0; k < layers.length; k++) layers[k].opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * (1.7 + k * 1.3) + k * 2.1));
    const sc = screens[nextScreen++ % screens.length]; if (sc && (nextScreen % 3 === 0)) { telemetry(sc.g, sc.w, sc.h, t, sc.k); sc.tex.needsUpdate = true; }
    for (let i = 0; i < fans.length; i++) fans[i].rotation.y = t * (11 + i * 0.7);
    for (const l of lamps) l.lamp.visible = l.k !== 0 || Math.sin(t * 2.6) > -0.2;
  });
  return {
    // mid: the middle of his body; vel: how he is moving
    stir(dt, mid, vel) {
      for (let i = 0; i < N; i++) {
        const o = i * 3; let x = P[o], y = P[o + 1], z = P[o + 2];
        const dx = x - mid.x, dy = y - mid.y, dz = z - mid.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 2.6) { const f = (1 - d2 / 2.6) * dt * 2.2; V[o] += vel.x * f + dx * f * 0.5; V[o + 1] += vel.y * f + dy * f * 0.5; V[o + 2] += vel.z * f + dz * f * 0.5; }
        const relax = Math.min(1, dt * 0.5);
        V[o] += (D[o] - V[o]) * relax; V[o + 1] += (D[o + 1] - V[o + 1]) * relax; V[o + 2] += (D[o + 2] - V[o + 2]) * relax;
        x += V[o] * dt; y += V[o + 1] * dt; z += V[o + 2] * dt;
        if (x * x + y * y > 10.2 || Math.abs(z) > END - 0.5) { home(i); continue; }
        P[o] = x; P[o + 1] = y; P[o + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
