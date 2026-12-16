// The character lab: where you stand while My look is open. A round room with a lit pod in the middle, a scanner ring
// that runs up and down you, and a camera that keeps you in the part of the screen the panel leaves free.
import * as THREE from 'three';

function wallArt() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#050b16'); sky.addColorStop(1, '#0d1d33');
  g.fillStyle = sky; g.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 8; i++) {
    const x = i * 256;
    g.strokeStyle = 'rgba(111,242,255,0.28)'; g.lineWidth = 3; g.strokeRect(x + 22, 70, 212, 370);
    g.fillStyle = 'rgba(111,242,255,0.05)'; g.fillRect(x + 22, 70, 212, 370);
    g.fillStyle = '#6ff2ff'; g.fillRect(x + 252, 40, 8, 432);
    g.fillStyle = 'rgba(143,217,230,0.55)';
    if (i % 2) for (let n = 0; n < 9; n++) g.fillRect(x + 48, 120 + n * 32, 60 + ((n * 47 + i * 31) % 110), 10);
    else {
      g.strokeStyle = 'rgba(111,242,255,0.55)';
      for (const r of [42, 68, 92]) { g.beginPath(); g.arc(x + 128, 250, r, i + r, i + r + 4.6); g.stroke(); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping;
  return t;
}
function sign() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "700 92px 'Space Grotesk', Arial, sans-serif";
  g.shadowColor = '#00d0ff'; g.shadowBlur = 34; g.fillStyle = '#bff6ff'; g.fillText('CHARACTER LAB', 512, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStudio(environment) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050b16); scene.fog = new THREE.Fog(0x050b16, 7, 15);
  scene.environment = environment; scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m; };
  const metal = (color, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.8 });
  const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending });
  const flat = (m) => { m.rotation.x = -Math.PI / 2; return m; };

  const wall = add(new THREE.CylinderGeometry(6.4, 6.4, 5, 96, 1, true), new THREE.MeshBasicMaterial({ map: wallArt(), side: THREE.BackSide }), 0, 2.5);
  wall.rotation.y = Math.PI / 8;
  add(new THREE.PlaneGeometry(3.3, 0.52), new THREE.MeshBasicMaterial({ map: sign(), transparent: true, depthWrite: false, fog: false }), 0, 2.42, -4.2);
  flat(add(new THREE.CircleGeometry(6.4, 96), metal(0x0b1524, 0.28)));
  for (const r of [1.5, 2.6, 4.1]) flat(add(new THREE.RingGeometry(r, r + 0.025, 128), glow(0x35e6ff, 0.5), 0, 0.004));
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, l = add(new THREE.BoxGeometry(0.025, 0.006, 2.3), glow(0x35e6ff, 0.22), Math.sin(a) * 2.8, 0.006, Math.cos(a) * 2.8); l.rotation.y = a; }

  // the pod: a low platform under your feet and a ring of light over your head
  add(new THREE.CylinderGeometry(0.82, 0.95, 0.14, 72), metal(0x1b2a40), 0, 0.07);
  flat(add(new THREE.CircleGeometry(0.76, 72), glow(0x1a9fc0, 0.35), 0, 0.146));
  flat(add(new THREE.RingGeometry(0.76, 0.82, 96), glow(0x6ff2ff), 0, 0.147));
  add(new THREE.CylinderGeometry(1.0, 0.86, 0.14, 72), metal(0x1b2a40), 0, 2.78);
  flat(add(new THREE.RingGeometry(0.62, 0.84, 96), glow(0xbff6ff), 0, 2.705));
  const beam = add(new THREE.CylinderGeometry(0.78, 0.78, 2.56, 72, 1, true), glow(0x35e6ff, 0.055), 0, 1.43);
  const scan = flat(add(new THREE.RingGeometry(0.66, 0.78, 96), glow(0x6ff2ff, 0.75)));
  const orbit = [0, 1].map((i) => add(new THREE.TorusGeometry(1.15 + i * 0.16, 0.008, 6, 128), glow(i ? 0xff3ad0 : 0x35e6ff, 0.5), 0, 1.25));
  const N = 160, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = 0.3 + Math.random() * 2.6; pos.set([Math.cos(a) * r, Math.random() * 2.7, Math.sin(a) * r], i * 3); }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9fe8ff, size: 0.018, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x1a2434, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(2.5, 4, 4); scene.add(key);
  const rimA = new THREE.DirectionalLight(0x35e6ff, 1.6); rimA.position.set(-4, 2.5, -3); scene.add(rimA);
  const rimB = new THREE.DirectionalLight(0xff3ad0, 0.9); rimB.position.set(4, 1.5, -3); scene.add(rimB);

  let spin = 0, idle = 0;
  return {
    turn(by) { spin += by; idle = 2.5; },
    reset() { spin = 0; idle = 1.2; },
    // draws `person` standing in the pod, then puts them back where they were. covered: pixels of the right hand side under the panel
    render(renderer, person, dt, t, w, h, covered) {
      if (idle > 0) idle -= dt; else spin += dt * 0.55;
      scan.position.y = 0.2 + (0.5 + 0.5 * Math.sin(t * 1.3)) * 2.3;
      beam.material.opacity = 0.045 + 0.02 * Math.sin(t * 2.1);
      orbit.forEach((o, i) => { o.rotation.set(Math.PI / 2 + 0.28 * Math.sin(t * 0.7 + i * 2), 0.28 * Math.cos(t * 0.6 + i), 0); });
      dust.rotation.y = t * 0.05;
      const free = Math.max(0.35, (w - covered) / w);
      camera.aspect = w / h;
      const back = Math.max(5.3, 1.25 / (Math.tan(THREE.MathUtils.degToRad(17)) * camera.aspect * free));
      camera.position.set(0, 1.55, back); camera.lookAt(0, 1.2, 0);
      camera.setViewOffset(w, h, covered / 2, 0, w, h);
      camera.updateProjectionMatrix();
      scene.fog.near = back + 1.5; scene.fog.far = back + 10;
      const was = { parent: person.parent, at: person.position.clone(), turn: person.rotation.clone(), seen: person.visible };
      scene.add(person);
      person.position.set(0, 0.15, 0); person.rotation.set(0, spin, 0); person.visible = true;
      try { renderer.render(scene, camera); } finally {
        if (was.parent) was.parent.add(person); else person.removeFromParent();
        person.position.copy(was.at); person.rotation.copy(was.turn); person.visible = was.seen;
      }
    },
  };
}
