// The Nibiru galaxy as it is seen from far outside: three arms of cloud, dust and stars wound round a golden heart,
// crowned with rings of gold, with rays of light and a pillar of light rising from the middle. All of it is imaginary.
// It fades in as you leave the star system, so the sky inside the system stays as it is.
import * as THREE from 'three';
import { SKY_GLSL, emblemTexture } from './models.js';

const SMALL = matchMedia('(pointer: coarse)').matches; // phones get fewer stars
const TAU = Math.PI * 2;

// R: how far the arms reach; TWIST: how far they turn on the way out (the same as the rest of the galaxy);
// home: where the Nibiru star system lies in the galaxy
export function createHolyGalaxy(R, TWIST, home) {
  const root = new THREE.Group();
  const u = { uTime: { value: 0 }, uFar: { value: 0 }, uWhole: { value: 1 }, uPix: { value: 1 }, uCrowd: { value: 1 }, uSmall: { value: 1 } };
  let s = 71;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); // the same galaxy every time
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;

  const add = (mesh, order) => { mesh.renderOrder = order; mesh.frustumCulled = false; root.add(mesh); return mesh; };
  const light = (options) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...options });
  const flat = (size) => new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
  const PLACE = 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

  // ---------- the stars ----------
  function points(n, make, material, order) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), what = new Float32Array(n * 2);
    const p = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const size = make(p, c, i);
      pos.set([p.x, p.y, p.z], i * 3);
      col.set([c.r, c.g, c.b], i * 3);
      what.set([size, rand()], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aWhat', new THREE.BufferAttribute(what, 2));
    return add(new THREE.Points(g, material), order);
  }
  const starry = (fragment, swing) => light({
    vertexShader: `uniform float uTime, uFar, uPix, uCrowd; attribute vec3 aColor; attribute vec2 aWhat; varying vec3 vC;
      void main(){
        float twinkle = 1.0 - ${swing.toFixed(2)} + ${swing.toFixed(2)} * sin(uTime * (0.7 + 2.2 * aWhat.y) + aWhat.y * 60.0);
        vC = aColor * twinkle * uFar * uCrowd;
        gl_PointSize = aWhat.x * uPix * (0.85 + 0.15 * twinkle);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; ${fragment} }`,
  });
  const onArm = (t, spread, out) => {
    const a = Math.floor(rand() * 3) * (TAU / 3) + t * TWIST + gauss() * spread * (1 - 0.3 * t);
    return out.set(Math.cos(a) * R * t, gauss() * R * 0.016 * (1.2 - 0.6 * t), Math.sin(a) * R * t);
  };
  const GOLD = [1, 0.8, 0.48], PEARL = [1, 0.95, 0.88], SKY = [0.55, 0.78, 1], VIOLET = [0.72, 0.52, 1], ROSE = [1, 0.5, 0.72];

  // the countless small ones: gold in the heart, blue and violet out in the arms
  points(SMALL ? 36000 : 80000, (p, c) => {
    const kind = rand();
    if (kind < 0.2) { // the round heart
      const r = Math.pow(rand(), 1.7) * R * 0.2, th = rand() * TAU, ph = Math.acos(2 * rand() - 1);
      p.set(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.5, r * Math.sin(ph) * Math.sin(th));
      c.setRGB(...(rand() < 0.6 ? GOLD : PEARL)).multiplyScalar(0.16 + 0.32 * rand());
    } else {
      const t = 0.05 + 1.02 * Math.pow(rand(), 0.85);
      if (kind < 0.3) { const a = rand() * TAU; p.set(Math.cos(a) * R * t, gauss() * R * 0.03, Math.sin(a) * R * t); } // between the arms
      else onArm(t, 0.34, p);
      const tone = rand();
      c.setRGB(...(t < 0.3 ? (tone < 0.6 ? GOLD : PEARL) : tone < 0.4 ? SKY : tone < 0.72 ? VIOLET : tone < 0.86 ? PEARL : tone < 0.94 ? GOLD : ROSE));
      c.multiplyScalar((0.18 + 0.75 * Math.pow(rand(), 2.4)) * (kind < 0.3 ? 0.55 : 1) * (1 - 0.35 * t));
    }
    return 1 + 1.7 * Math.pow(rand(), 4);
  }, starry('gl_FragColor = vec4(vC, smoothstep(0.5, 0.12, length(d)));', 0.22), 1);

  // a faint round halo of old stars about it all
  points(SMALL ? 1500 : 3500, (p, c) => {
    const r = R * (0.25 + 1.2 * Math.pow(rand(), 1.5)), th = rand() * TAU, ph = Math.acos(2 * rand() - 1);
    p.set(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.55, r * Math.sin(ph) * Math.sin(th));
    c.setRGB(...(rand() < 0.5 ? GOLD : PEARL)).multiplyScalar(0.12 + 0.35 * rand());
    return 1 + rand();
  }, starry('gl_FragColor = vec4(vC, smoothstep(0.5, 0.12, length(d)));', 0.3), 1);

  // ---------- the clouds, the dark lanes of dust and the golden heart ----------
  add(new THREE.Mesh(flat(R * 2.7), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec2 vP; varying float vFlat;
      void main(){
        vP = position.xz;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFlat = abs(dot(normalize(mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0)), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime, uFar, uWhole; varying vec2 vP; varying float vFlat;
      ${SKY_GLSL}
      void main(){
        vec2 p = vP / ${R.toFixed(1)};
        float r = length(p);
        if (r > 1.32) discard;
        float a = atan(p.y, p.x + 1e-6), turned = a - ${TWIST.toFixed(2)} * r;
        vec2 q = vec2(cos(turned), sin(turned));                 // goes round with the arms, so there is no seam
        float bend = fbm(vec3(q * 1.7, r * 3.2)) - 0.47;
        float phase = 3.0 * (turned + bend * 0.75 * smoothstep(0.04, 0.3, r));
        float wave = 0.5 + 0.5 * cos(phase);
        float ridge = pow(wave, 3.5), broad = pow(wave, 1.4);
        float cloud = fbm(vec3(q * (3.2 + r * 2.0), r * 9.0 - uTime * 0.025));
        float fine = fbm(vec3(q * 10.0 + 4.0, r * 27.0));
        float thick = (ridge * 0.85 + broad * 0.28) * (0.25 + 1.55 * smoothstep(0.24, 0.74, cloud)) * (0.6 + 0.8 * fine) + 0.07;
        // gold at the heart, then rose, violet and teal
        vec3 col = mix(vec3(1.0, 0.7, 0.34), vec3(0.92, 0.42, 0.6), smoothstep(0.13, 0.34, r));
        col = mix(col, vec3(0.42, 0.26, 0.95), smoothstep(0.3, 0.56, r));
        col = mix(col, vec3(0.08, 0.5, 0.78), smoothstep(0.6, 0.98, r));
        col *= thick * exp(-r * 1.55) * 2.05 * smoothstep(1.28, 0.74, r);
        // threads of gold along the arms, and bright nurseries of new stars
        col += vec3(1.0, 0.76, 0.36) * pow(ridge, 3.0) * smoothstep(0.46, 0.76, fine) * smoothstep(0.1, 0.22, r) * smoothstep(0.95, 0.45, r) * 0.55;
        float knot = fbm(vec3(p * 17.0, 2.0)), other = fbm(vec3(p * 21.0 + 31.0, 7.0));
        float where = broad * smoothstep(0.18, 0.4, r) * smoothstep(1.05, 0.7, r);
        col += vec3(1.0, 0.3, 0.55) * smoothstep(0.63, 0.82, knot) * where * 0.65;
        col += vec3(0.45, 0.95, 1.0) * smoothstep(0.65, 0.84, other) * where * 0.5;
        // dark lanes of dust along the inner side of each arm: they hide the stars behind them
        float lane = pow(0.5 + 0.5 * cos(phase - 1.45), 5.0) * smoothstep(0.36, 0.66, fbm(vec3(q * 6.5, r * 15.0 + 3.0)))
                   * smoothstep(0.08, 0.2, r) * smoothstep(1.05, 0.68, r);
        col *= 1.0 - 0.82 * lane;
        col += vec3(0.04, 0.014, 0.012) * lane;
        // the golden heart
        col += vec3(1.0, 0.72, 0.34) * (exp(-r * r * 70.0) * 0.62 + exp(-r * 11.0) * 0.45) * (1.0 - 0.35 * lane) * (0.45 + 0.55 * uWhole);
        col += vec3(1.0, 0.93, 0.76) * exp(-r * r * 1100.0) * 2.3 * (0.35 + 0.65 * uWhole);
        col *= (0.7 + 0.3 * uWhole) * (0.35 + 0.65 * smoothstep(0.0, 0.4, vFlat));
        gl_FragColor = vec4(clamp(col, 0.0, 4.0) * uFar, lane * 0.8 * uFar);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  })), 2);

  // a few great stars that flash with a cross of light
  points(SMALL ? 150 : 320, (p, c) => {
    const t = 0.08 + 0.95 * Math.pow(rand(), 0.8);
    onArm(t, 0.3, p);
    c.setRGB(...[GOLD, PEARL, SKY, PEARL, ROSE][Math.floor(rand() * 5)]).multiplyScalar(0.5 + 0.8 * rand());
    return 7 + 22 * Math.pow(rand(), 3);
  }, starry(`float r = length(d) * 2.0;
      float cross = exp(-abs(d.y) * 42.0) * exp(-abs(d.x) * 7.0) + exp(-abs(d.x) * 42.0) * exp(-abs(d.y) * 7.0);
      gl_FragColor = vec4(vC * (exp(-r * r * 60.0) * 1.5 + exp(-r * 7.0) * 0.25 + cross * 0.75) * smoothstep(1.0, 0.7, r), 1.0);`, 0.45), 3);

  // ---------- the crown: rings of gold round the whole galaxy, with twelve jewels of light ----------
  add(new THREE.Mesh(flat(R * 3.3), light({
    side: THREE.DoubleSide,
    vertexShader: PLACE,
    fragmentShader: `uniform float uTime, uFar; varying vec2 vP;
      float line(float d, float w){ float f = max(fwidth(d), 1e-5); return clamp((w + f - abs(d)) / (2.0 * f), 0.0, 1.0) * min(1.0, 1.6 * w / f + 0.2); }
      float soft(float d, float w){ return exp(-pow(d / w, 2.0)); }
      void main(){
        float r = length(vP) / ${R.toFixed(1)};
        if (r < 1.12 || r > 1.6) discard;
        float a = atan(vP.y, vP.x + 1e-6);
        float k = a / 6.2831853;
        float glow = 0.72 + 0.28 * sin(a * 3.0 - uTime * 0.5);
        float rim = line(r - 1.27, 0.0022) + 0.6 * line(r - 1.345, 0.0012) + 0.35 * line(r - 1.47, 0.001);
        // fine marks between the two inner rings, and long dashes on the outer one, turning slowly
        float marks = smoothstep(0.3, 0.12, abs(fract((k + uTime * 0.0016) * 180.0) - 0.5)) * smoothstep(1.285, 1.292, r) * smoothstep(1.327, 1.32, r);
        float dashes = line(r - 1.43, 0.0016) * smoothstep(0.34, 0.28, abs(fract((k - uTime * 0.0022) * 36.0) - 0.5));
        // twelve jewels
        float at = (fract((k - uTime * 0.0016) * 12.0) - 0.5) / 12.0 * 6.2831853 * 1.345;
        vec2 j = vec2(at, r - 1.345);
        float jewel = exp(-dot(j, j) * 9000.0) * 1.8 + exp(-length(j) * 75.0) * 0.45 + soft(j.y, 0.0016) * soft(j.x, 0.05) * 0.8;
        vec3 col = vec3(1.0, 0.74, 0.36) * ((rim * 0.75 + marks * 0.17 + dashes * 0.4) * glow + soft(r - 1.31, 0.06) * 0.05)
                 + vec3(1.0, 0.9, 0.66) * jewel;
        gl_FragColor = vec4(col * uFar, 1.0);
      }`,
  })), 3);

  // ---------- rays of light streaming from the heart, always turned to the viewer ----------
  add(new THREE.Mesh(new THREE.PlaneGeometry(R * 3.8, R * 3.8), light({
    vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy; gl_Position = projectionMatrix * mv; }',
    depthTest: false,
    fragmentShader: `uniform float uTime, uFar, uWhole, uSmall; varying vec2 vP;
      ${SKY_GLSL}
      void main(){
        float r = length(vP);
        if (r > 1.0) discard;
        vec2 d = vP / max(r, 1e-4);
        float one = n(vec3(d * 9.0, uTime * 0.09)), two = n(vec3(d * 23.0, 5.0 - uTime * 0.07));
        float rays = pow(clamp(one, 0.001, 1.0), 4.0) * 1.3 + pow(clamp(two, 0.001, 1.0), 5.0) * 0.9;
        float reach = exp(-r * 3.4) * smoothstep(0.015, 0.16, r) * smoothstep(1.0, 0.55, r);
        vec3 col = vec3(1.0, 0.8, 0.46) * (rays * reach * 0.56 + exp(-r * 26.0) * 0.5 + exp(-r * 6.0) * 0.06);
        col += vec3(1.0, 0.86, 0.6) * exp(-pow((r - 0.71) / 0.012, 2.0)) * 0.035;     // a faint halo of light
        gl_FragColor = vec4(col * uFar * (0.28 + 0.72 * uWhole) * uSmall, 1.0);
      }`,
  })), 4);

  // ---------- the pillar of light through the heart ----------
  const high = R * 1.35, wide = R * 0.34;
  add(new THREE.Mesh(new THREE.PlaneGeometry(wide, high * 2, 1, 24), light({
    side: THREE.DoubleSide, depthTest: false,
    vertexShader: `varying vec2 vP; varying float vSide;
      void main(){
        vP = uv * 2.0 - 1.0;
        vec4 mv = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0);
        vec3 axis = normalize(mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0));
        vec3 across = cross(axis, normalize(-mv.xyz));
        vSide = length(across);                              // looking along the pillar there is nothing to see
        mv.xyz += across / max(vSide, 1e-3) * position.x;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime, uFar; varying vec2 vP; varying float vSide;
      void main(){
        float x = vP.x, y = abs(vP.y);
        float beam = exp(-x * x * 900.0) * 1.25 + exp(-x * x * 70.0) * 0.28 + exp(-x * x * 9.0) * 0.045;
        float reach = exp(-y * 2.3) * smoothstep(1.0, 0.7, y);
        float flow = 0.8 + 0.2 * sin(y * 34.0 - uTime * 2.4) * sin(y * 13.0 - uTime * 1.1 + 1.7);
        vec3 col = mix(vec3(1.0, 0.92, 0.72), vec3(0.72, 0.66, 1.0), smoothstep(0.1, 0.75, y));
        gl_FragColor = vec4(col * beam * reach * flow * smoothstep(0.08, 0.45, vSide) * smoothstep(1.0, 0.8, abs(x)) * uFar, 1.0);
      }`,
  })), 5);

  // motes of light rising from the heart
  points(SMALL ? 350 : 700, (p, c) => {
    const a = rand() * TAU, r = Math.abs(gauss()) * R * 0.26;
    p.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    c.setRGB(...(rand() < 0.7 ? GOLD : PEARL)).multiplyScalar(0.35 + 0.65 * rand());
    return 1.5 + 2.5 * Math.pow(rand(), 3);
  }, light({
    vertexShader: `uniform float uTime, uFar, uPix; attribute vec3 aColor; attribute vec2 aWhat; varying vec3 vC;
      void main(){
        float up = fract(aWhat.y + uTime * (0.012 + 0.02 * fract(aWhat.y * 7.0)));
        vec3 at = position * (1.0 - 0.5 * up);
        at.y = up * ${(R * 0.95).toFixed(1)};
        vC = aColor * sin(3.14159 * up) * uFar;
        gl_PointSize = aWhat.x * uPix;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, smoothstep(0.5, 0.08, length(gl_PointCoord - 0.5))); }',
  }), 5);

  // the winged disc of Nibiru, high on the pillar
  const emblemMat = new THREE.SpriteMaterial({ map: emblemTexture(), color: new THREE.Color(1.5, 1.15, 0.66), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const emblem = new THREE.Sprite(emblemMat);
  emblem.position.y = R * 0.82;
  emblem.scale.setScalar(R * 0.42);
  add(emblem, 6);

  // a small golden beacon where home is
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  // a soft shade under it, so that the gold stands out even over the brightest arm
  g.addColorStop(0, 'rgba(14,8,30,0.85)'); g.addColorStop(0.55, 'rgba(14,8,30,0.7)'); g.addColorStop(1, 'rgba(14,8,30,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#ffd27a'; x.lineWidth = 6;
  x.beginPath(); x.arc(64, 64, 34, 0, TAU); x.stroke();
  x.fillStyle = '#fff3d6';
  x.beginPath(); x.arc(64, 64, 12, 0, TAU); x.fill();
  const face = new THREE.CanvasTexture(c);
  face.colorSpace = THREE.SRGBColorSpace;
  const beaconMat = new THREE.SpriteMaterial({ map: face, transparent: true, depthWrite: false, depthTest: false });
  const beacon = new THREE.Sprite(beaconMat);
  beacon.position.copy(home);
  add(beacon, 6);

  return {
    root,
    // far: 0 inside the star system, 1 out where the galaxy is seen; distance: from the viewer to its heart;
    // perUnit: pixels that one unit covers at a distance of one; ratio: the screen's sharpness
    update(t, far, distance, perUnit, ratio) {
      u.uWhole.value = THREE.MathUtils.smoothstep(distance, R * 0.6, R * 2.4);
      const size = THREE.MathUtils.clamp((R * perUnit) / distance / 215, 0.35, 1.25); // 1: as on a computer screen
      u.uPix.value = ratio * THREE.MathUtils.clamp(size, 0.65, 1.15);
      u.uCrowd.value = Math.min(1, size * size * 1.05);
      u.uSmall.value = Math.min(1, 0.3 + 0.7 * size);
      root.visible = far > 0.001;
      u.uTime.value = t;
      u.uFar.value = far;
      emblemMat.opacity = far * (0.85 + 0.15 * Math.sin(t * 0.8));
      beaconMat.opacity = far;
      beacon.scale.setScalar(R * (0.095 + 0.008 * Math.sin(t * 2.2)));
    },
  };
}
