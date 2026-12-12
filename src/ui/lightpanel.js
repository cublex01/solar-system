// The lab hall's light control: a slim wall console with a touch screen, a turning halo round its power button
// and light strips that run from red (standby) to cyan (lights on). It faces +z and is centred on its own origin.
import * as THREE from 'three';

const OFF = new THREE.Color(0xff4d5a), ON = new THREE.Color(0x5ff4ff);
const W = 540, H = 810, BTN_Y = 390;   // the screen's canvas, and where its power button sits

function rounded(w, h, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

export function createLightPanel() {
  const group = new THREE.Group();
  const slab = (w, h, r, depth, z, mat) => {
    const geo = new THREE.ExtrudeGeometry(rounded(w, h, r), { depth, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 3, curveSegments: 10 });
    const m = new THREE.Mesh(geo, mat); m.position.z = z; group.add(m); return m;
  };
  slab(1.36, 1.92, 0.16, 0.05, -0.08, new THREE.MeshStandardMaterial({ color: 0x59667a, metalness: 0.95, roughness: 0.28 }));
  slab(1.22, 1.78, 0.12, 0.04, -0.015, new THREE.MeshStandardMaterial({ color: 0x070b12, metalness: 0.7, roughness: 0.16 }));

  const glow = new THREE.MeshBasicMaterial({ color: OFF.clone(), toneMapped: false });
  const outline = rounded(1.3, 1.86, 0.14); outline.holes.push(rounded(1.265, 1.825, 0.125, new THREE.Path()));
  const trim = new THREE.Mesh(new THREE.ShapeGeometry(outline, 12), glow); trim.position.z = 0.012; group.add(trim);
  for (const sx of [-1, 1]) {   // wing lights either side
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.25, 0.05), glow); fin.position.set(sx * 0.8, 0, -0.03); group.add(fin);
    for (const y of [-0.5, 0.5]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.03), trimSteel()); arm.position.set(sx * 0.73, y, -0.045); group.add(arm); }
  }
  function trimSteel() { return new THREE.MeshStandardMaterial({ color: 0x3a4658, metalness: 0.9, roughness: 0.35 }); }

  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.65), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  screen.position.z = 0.047; group.add(screen);

  // the halo: two broken rings turning opposite ways in front of the button
  const buttonY = (0.5 - BTN_Y / H) * 1.65;
  const arcs = [[0.305, 0.318, 3, 1], [0.345, 0.352, 2, -1]].map(([r0, r1, n, dir]) => {
    const g = new THREE.Group(); g.position.set(0, buttonY, 0.085); group.add(g);
    for (let i = 0; i < n; i++) g.add(new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40, 1, (i / n) * Math.PI * 2, (Math.PI * 2 / n) * 0.62), glow));
    return { g, dir };
  });

  const light = new THREE.PointLight(0xff4d5a, 1.5, 6, 1.6); light.position.set(0, 0.1, 0.7); group.add(light);

  let drawn = '';
  function draw(on, level) {
    const c = canvas.getContext('2d'), hue = on ? '#5ff4ff' : '#ff4d5a', soft = (a) => (on ? `rgba(95,244,255,${a})` : `rgba(255,77,90,${a})`);
    const font = (weight, size) => `${weight} ${size}px 'Space Grotesk', Arial, sans-serif`;
    c.clearRect(0, 0, W, H);
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d1826'); bg.addColorStop(1, '#05090f');
    c.fillStyle = bg; c.beginPath(); c.roundRect(0, 0, W, H, 46); c.fill();
    c.strokeStyle = 'rgba(160,200,230,0.07)'; c.lineWidth = 1;
    for (let x = 30; x < W; x += 30) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 30; y < H; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#eafcff'; c.font = font(700, 54); c.fillText('MAIN LIGHTS', W / 2, 86);
    c.fillStyle = 'rgba(190,220,240,0.6)'; c.font = font(500, 24); c.fillText('LAB HALL  ·  POWER CONTROL', W / 2, 138);
    c.fillStyle = soft(0.6); c.fillRect(70, 170, W - 140, 2);
    // the power button
    const halo = c.createRadialGradient(W / 2, BTN_Y, 40, W / 2, BTN_Y, 190); halo.addColorStop(0, soft(on ? 0.55 : 0.3)); halo.addColorStop(1, soft(0));
    c.fillStyle = halo; c.fillRect(0, BTN_Y - 200, W, 400);
    c.beginPath(); c.arc(W / 2, BTN_Y, 118, 0, Math.PI * 2); c.fillStyle = on ? '#0c3a44' : '#1b0d14'; c.fill(); c.lineWidth = 5; c.strokeStyle = hue; c.stroke();
    c.lineWidth = 16; c.lineCap = 'round'; c.strokeStyle = on ? '#eaffff' : '#ff8a92';
    c.beginPath(); c.arc(W / 2, BTN_Y + 6, 56, -Math.PI / 2 + 0.62, -Math.PI / 2 - 0.62 + Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(W / 2, BTN_Y - 74); c.lineTo(W / 2, BTN_Y - 4); c.stroke();
    // status, and how far the lights have come up
    c.beginPath(); c.roundRect(W / 2 - 130, 566, 260, 62, 31); c.fillStyle = soft(0.16); c.fill(); c.lineWidth = 2; c.strokeStyle = hue; c.stroke();
    c.fillStyle = hue; c.font = font(700, 30); c.fillText(on ? '●  ONLINE' : '●  STANDBY', W / 2, 598);
    for (let i = 0; i < 12; i++) { c.fillStyle = i < level ? hue : 'rgba(150,180,200,0.16)'; c.fillRect(72 + i * 33.4, 664, 26, 30); }
    c.fillStyle = 'rgba(223,249,255,0.75)'; c.font = font(500, 25); c.fillText(on ? 'Press E to switch off' : 'Press E to switch on', W / 2, 746);
    tex.needsUpdate = true;
  }

  function update(t, on, pw) {
    const level = Math.round(pw * 12), key = `${on}${level}`;
    if (key !== drawn) { drawn = key; draw(on, level); }
    const breathe = on ? 1 : 0.65 + 0.35 * Math.sin(t * 2.6);
    glow.color.copy(on ? ON : OFF).multiplyScalar(breathe);
    light.color.copy(on ? ON : OFF); light.intensity = 1.6 * breathe;
    for (const { g, dir } of arcs) g.rotation.z = t * dir * (on ? 1.4 : 0.5);
  }
  update(0, false, 0);
  return { group, update };
}
