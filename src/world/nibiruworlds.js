// The other worlds of the Nibiru system, drawn to look real from space, each after a kind of world known from our own
// solar system: Embera with a black crust cracked over molten rock and glowing lava lakes (as on Io), Ossa with dark
// plains, canyons, volcanoes, craters, ice caps and dust storms (as on Mars), Titanos with belts, jet streams, turning
// storms and lightning (as on Jupiter), the dark cratered Cinder, the cracked ice of Lumen (as on Europa), the geysers
// of Gala (as on Enceladus), the rusty and sooty little moons, and the boiling face of the orange star. The maps are
// painted once by the graphics card while the app loads.
import * as THREE from 'three';

const NOISE = `
uniform int uOct; // always 0: it keeps the loops from being unrolled, which keeps the programs quick to prepare
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p, int layers){ float s = 0.0, a = 0.5, t = 0.0; for (int i = 0; i < layers + uOct; i++) { s += a * n(p); t += a; p = p * 2.07 + vec3(1.7, 9.2, 3.1); a *= 0.52; } return s / t; }
`;
// where each point of the flat map lies on the globe
const MAP = `
varying vec2 vU; uniform float uPass; uniform vec3 uSeed;
vec3 globe(){ float phi = vU.x * 6.2831853, th = (1.0 - vU.y) * 3.14159265; return vec3(-cos(phi) * sin(th), cos(th), sin(phi) * sin(th)); }
`;
// craters of one size: x = change of height, y = bright thrown-out rock, z = inside the floor
const CRATERS = `
vec3 craters(vec3 x, float often){
  vec3 i = floor(x - 0.5), sum = vec3(0.0);
  for (int k = 0; k < 8 + uOct; k++) {
    vec3 c = i + vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2)), pick = h3(c + 7.0);
    if (pick.x > often) continue;
    vec3 v = x - (c + 0.25 + 0.5 * h3(c));
    float size = 0.14 + 0.32 * pick.y * pick.y, d = length(v) / size * (1.0 + 0.22 * (n(x * 7.0) - 0.5));
    if (d > 2.8) continue;
    float bowl = d < 1.0 ? (d * d - 1.0) * 0.75 : 0.0, rim = exp(-pow((d - 1.02) / 0.2, 2.0)) * 0.34, spread = d > 1.0 ? exp(-(d - 1.0) * 2.6) * 0.13 : 0.0;
    sum.x += (bowl + rim + spread) * size;
    float young = step(0.84, pick.z);
    sum.y += young * (rim * 1.8 + smoothstep(0.5, 0.82, n(normalize(v) * 8.0 + c)) * exp(-max(d - 1.0, 0.0) * 1.15) * step(0.9, d)) + rim * 0.35;
    sum.z = max(sum.z, 1.0 - smoothstep(0.55, 0.9, d));
  }
  return sum;
}`;

// rocky and icy worlds: surface = colour and shine; extra = (unused, unused, height, haze)
const ROCKY = `${NOISE}${MAP}${CRATERS}
uniform vec3 uDark, uLight, uFrost, uLine; uniform float uMaria, uPits, uFrosted, uLines, uStripes;
void main(){
  vec3 p = globe(), q = p + uSeed;
  vec3 bend = vec3(fbm(q * 2.1, 4), fbm(q * 2.1 + 5.0, 4), fbm(q * 2.1 + 11.0, 4)) - 0.5;
  float tone = fbm(q * 3.1 + bend * 1.6, 6), grain = fbm(q * 46.0, 4);
  vec3 col = mix(uDark, uLight, smoothstep(0.34, 0.7, tone));
  float sea = smoothstep(0.55, 0.62, fbm(q * 1.5 + bend, 5)) * uMaria;          // old dark plains of lava or smooth ice
  col = mix(col, uDark * 0.72, sea);
  vec3 a = craters(q * 3.0, 0.5 * uPits), b = craters(q * 7.0 + bend, 0.7 * uPits), c = craters(q * 17.0, 0.8 * uPits), d = craters(q * 42.0, 0.75 * uPits);
  float quiet = 1.0 - sea * 0.65;
  float height = (a.x * 0.55 + b.x * 0.32 + c.x * 0.16 + d.x * 0.08) * quiet + (tone - 0.5) * 0.14 + (grain - 0.5) * 0.045;
  float thrown = (a.y * 0.5 + b.y * 0.42 + c.y * 0.28) * quiet;
  col = mix(col, uLight * 1.25, clamp(thrown, 0.0, 0.85));
  col *= 1.0 - 0.2 * max(a.z, b.z) * quiet;
  // long cracks with raised edges, stained along their sides
  float crack = 0.0;
  if (uLines > 0.0) {
    for (int i = 0; i < 4 + uOct; i++) {
      float f = float(i), k = 2.2 + f * 1.9;
      float path = abs(n(q * k + bend * (2.2 + f) + f * 17.0) - 0.5), wide = 0.022 - f * 0.0036;
      float line = smoothstep(wide, wide * 0.25, path) * smoothstep(0.35, 0.55, n(q * (k * 0.6) + 31.0 + f));
      float edge = smoothstep(wide * 2.6, wide, path) - line;
      crack = max(crack, line);
      height += (edge * 0.035 - line * 0.02) * uLines;
    }
    col = mix(col, uLine, crack * uLines);
  }
  // parallel warm furrows round the south pole, the sources of the geysers
  if (uStripes > 0.0) {
    float cap = smoothstep(-0.7, -0.84, p.y);
    float furrow = smoothstep(0.82, 0.98, abs(sin((p.x + 0.25 * p.z + (bend.x) * 0.16) * 27.0))) * cap * uStripes;
    col = mix(col, vec3(0.2, 0.55, 0.66), furrow); height -= furrow * 0.05;
  }
  float frost = clamp(smoothstep(0.68, 0.92, abs(p.y) + (tone - 0.5) * 0.45) + max(b.z, c.z) * smoothstep(0.45, 0.7, tone) * 0.8, 0.0, 1.0) * uFrosted;
  col = mix(col, uFrost * (0.86 + 0.28 * grain), frost);
  col *= 0.82 + 0.36 * grain;
  gl_FragColor = uPass < 0.5 ? vec4(col, clamp(frost + sea * uLines, 0.0, 1.0)) : vec4(0.0, 0.0, 0.5 + height, 0.0);
}`;

// a cold desert world; extra = (unused, unused, height, dust in the air)
const DESERT = `${NOISE}${MAP}${CRATERS}
void main(){
  vec3 p = globe(), q = p + uSeed; float lat = abs(p.y), lon = atan(p.z, p.x);
  vec3 bend = vec3(fbm(q * 1.8, 5), fbm(q * 1.8 + 5.0, 5), fbm(q * 1.8 + 11.0, 5)) - 0.5;
  float tone = fbm(q * 2.4 + bend * 2.4, 7), grain = fbm(q * 52.0, 4);
  vec3 col = mix(vec3(0.74, 0.47, 0.27), vec3(0.87, 0.66, 0.42), smoothstep(0.38, 0.66, fbm(q * 5.5 + bend, 5)));
  float patchy = fbm(q * 9.0 + bend * 5.0 + 3.0, 6);
  float dusky = smoothstep(0.45, 0.66, tone + (patchy - 0.5) * 0.42) * (1.0 - smoothstep(0.6, 0.85, lat)); // the dark plains
  col = mix(col, mix(vec3(0.42, 0.23, 0.16), vec3(0.62, 0.4, 0.26), smoothstep(0.35, 0.68, patchy)), dusky * 0.9);
  col *= 0.9 + 0.2 * fbm(q * 21.0 + bend * 7.0, 4);
  // streaks of dust blown by the wind
  col = mix(col, vec3(0.86, 0.62, 0.4), smoothstep(0.6, 0.78, fbm(q * vec3(7.0, 30.0, 7.0) + bend * 9.0, 5)) * 0.4);
  vec3 a = craters(q * 4.0, 0.42), b = craters(q * 11.0, 0.55), c = craters(q * 30.0, 0.6);
  float height = a.x * 0.34 + b.x * 0.18 + c.x * 0.08 + (tone - 0.5) * 0.22 + (grain - 0.5) * 0.05;
  col = mix(col, vec3(0.93, 0.74, 0.52), clamp(a.y * 0.42 + b.y * 0.36 + c.y * 0.18, 0.0, 0.7));
  col *= (1.0 - 0.18 * max(a.z, b.z)) * (1.0 + clamp(a.x, -0.1, 0.1) * 0.9 + clamp(b.x, -0.08, 0.08) * 0.8);
  // a canyon system a quarter of the way round the world, with side branches
  float along = smoothstep(1.5, 0.9, abs(lon - 0.4));
  float course = p.y + 0.1 - 0.08 * sin(lon * 2.3) - (fbm(q * 6.0, 4) - 0.5) * 0.13;
  float main_ = smoothstep(0.034, 0.008, abs(course)) * along;
  float side = smoothstep(0.016, 0.003, abs(fbm(q * 11.0 + bend * 3.0, 5) - 0.5)) * smoothstep(0.17, 0.03, abs(course)) * along;
  float gorge = max(main_, side * 0.75);
  col = mix(col, mix(vec3(0.34, 0.15, 0.1), vec3(0.62, 0.34, 0.2), n(vec3(course * 340.0, lon * 7.0, 2.0))), gorge);
  height -= gorge * 0.16;
  // great shield volcanoes
  for (int i = 0; i < 4 + uOct; i++) {
    vec3 at = normalize(i == 0 ? vec3(-0.82, 0.3, 0.48) : i == 1 ? vec3(-0.92, 0.02, 0.2) : i == 2 ? vec3(-0.78, -0.24, 0.55) : vec3(0.2, 0.52, -0.84));
    float size = i == 0 ? 0.2 : 0.12, d = acos(clamp(dot(p, at), -1.0, 1.0)) / size * (1.0 + 0.2 * (n(q * 22.0) - 0.5));
    if (d < 1.4) {
      float hill = smoothstep(1.25, 0.15, d), pit = smoothstep(0.17, 0.11, d);
      height += hill * size * 1.5 - pit * 0.08;
      col = mix(col, vec3(0.57, 0.31, 0.2) * (0.85 + 0.3 * n(normalize(p - at * dot(p, at)) * 26.0)), hill * 0.75);
      col = mix(col, vec3(0.31, 0.17, 0.12), pit);
    }
  }
  // ice caps with spiral valleys
  float cap = smoothstep(0.865, 0.9, lat + (fbm(q * 8.0, 5) - 0.5) * 0.13);
  float swirl = smoothstep(0.72, 0.95, sin(lon * 3.0 + lat * 105.0 + fbm(q * 9.0, 3) * 4.0));
  col = mix(col, mix(vec3(0.95, 0.94, 0.93), vec3(0.76, 0.56, 0.42), swirl * 0.75), cap);
  height += cap * 0.045;
  col *= (0.86 + 0.28 * grain) * 0.93;
  // dust storms and thin clouds
  vec3 w = vec3(fbm(q * 2.0 + 41.0, 4), fbm(q * 2.0 + 51.0, 4), fbm(q * 2.0 + 61.0, 4)) - 0.5;
  float storm = smoothstep(0.58, 0.8, fbm(p * vec3(2.4, 4.6, 2.4) + w * 3.4, 6)) * smoothstep(0.55, 0.75, fbm(p * 1.3 + 77.0, 3));
  float wisp = smoothstep(0.6, 0.82, fbm(p * vec3(5.0, 15.0, 5.0) + w * 5.0, 5)) * 0.32;
  gl_FragColor = uPass < 0.5 ? vec4(col, cap) : vec4(0.0, 0.0, 0.5 + height, clamp(storm * 0.85 + wisp, 0.0, 1.0));
}`;

// the lava world; extra = (heat, flicker, height, ash)
const LAVA = `${NOISE}${MAP}${CRATERS}
vec2 cells(vec3 x){ vec3 i = floor(x), f = fract(x); float a = 8.0, b = 8.0;
  for (int k = 0; k < 27 + uOct; k++) { vec3 g = vec3(float(k % 3), float((k / 3) % 3), float(k / 9)) - 1.0; vec3 r = g + h3(i + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(vec2(a, b)); }
void main(){
  vec3 p = globe(), q = p + uSeed;
  vec3 bend = vec3(fbm(q * 2.6, 5), fbm(q * 2.6 + 5.0, 5), fbm(q * 2.6 + 11.0, 5)) - 0.5;
  float tone = fbm(q * 4.0 + bend * 2.0, 6), grain = fbm(q * 55.0, 4);
  float hot = fbm(q * 1.7 + bend, 5);                                   // where the heat rises from below
  vec2 big = cells(q * 5.5 + bend * 2.2), small = cells(q * 16.0 + bend * 4.0);
  float wide = (big.y - big.x), fine = (small.y - small.x);
  float crack = smoothstep(0.13 * smoothstep(0.34, 0.68, hot) + 0.012, 0.0, wide);
  float vein = smoothstep(0.09 * smoothstep(0.44, 0.7, hot), 0.0, fine) * smoothstep(0.42, 0.62, hot);
  // lava lakes: a thick dark skin broken into plates, white hot where it meets the shore
  float shore = fbm(q * 3.3 + bend * 1.8 + 23.0, 6);
  float lake = smoothstep(0.62, 0.64, shore);
  float rim = smoothstep(0.612, 0.627, shore) * smoothstep(0.668, 0.636, shore);
  vec2 skin = cells(q * 30.0 + bend * 9.0);
  float plates = smoothstep(0.16, 0.0, skin.y - skin.x);
  float heat = max(crack * (0.55 + 0.45 * smoothstep(0.4, 0.7, hot)), vein * 0.6);
  heat = mix(heat, 0.12 + 0.62 * plates + 0.14 * n(q * 60.0), lake);
  heat = max(heat, rim);
  heat += exp(-wide * 9.0) * 0.14 * smoothstep(0.42, 0.68, hot) * (1.0 - lake);          // the ground glowing beside the cracks
  vec3 col = mix(vec3(0.075, 0.06, 0.058), vec3(0.25, 0.18, 0.14), smoothstep(0.36, 0.72, tone));
  float sulfur = smoothstep(0.57, 0.7, fbm(q * 6.0 + bend * 3.0 + 51.0, 5)) * (1.0 - smoothstep(0.45, 0.62, hot));
  col = mix(col, mix(vec3(0.62, 0.43, 0.12), vec3(0.78, 0.68, 0.34), grain), sulfur * 0.85);   // yellow crusts of sulfur
  vec3 v = craters(q * 6.0, 0.22);                                                              // volcano mouths
  col = mix(col, vec3(0.5, 0.18, 0.06), clamp(v.y * 0.5, 0.0, 0.7));
  heat = max(heat, v.z * step(0.55, hot) * (0.55 + 0.4 * n(q * 40.0)));
  float height = (tone - 0.5) * 0.3 + (grain - 0.5) * 0.08 + v.x * 0.35 - crack * 0.07 - lake * 0.08 + smoothstep(0.0, 0.35, wide) * 0.05;
  col *= (0.78 + 0.44 * grain) * (1.0 - lake * 0.55);
  float ash = smoothstep(0.6, 0.82, fbm(p * vec3(2.6, 4.2, 2.6) + bend * 4.0 + 71.0, 6)) * 0.6;
  gl_FragColor = uPass < 0.5 ? vec4(col, lake) : vec4(clamp(heat, 0.0, 1.0), n(q * 9.0), 0.5 + height, ash);
}`;

// the gas giant; extra = (storm brightness, unused, flat, high haze)
const GAS = `${NOISE}${MAP}
void main(){
  vec3 p = globe(), q = p; float bright = 0.0;
  // storms wind the cloud bands into spirals
  for (int i = 0; i < 16 + uOct; i++) {
    float f = float(i), y = (h(vec3(f, 1.0, 3.0)) - 0.5) * 1.35, a = f * 2.39996;
    vec3 c = normalize(vec3(cos(a) * sqrt(1.0 - y * y), y, sin(a) * sqrt(1.0 - y * y)));
    float size = i < 3 ? 0.26 : 0.07 + 0.08 * h(vec3(f, 5.0, 9.0));
    vec3 off = p - c; off.y *= 1.75;
    float d = length(off) / size;
    if (d < 1.0) {
      float turn = (1.0 - d) * (1.0 - d) * 6.5 * sign(c.y + 0.01), ca = cos(turn), sa = sin(turn);
      q = q * ca + cross(c, q) * sa + c * dot(c, q) * (1.0 - ca);
      bright += smoothstep(0.75, 0.1, d) * step(0.55, h(vec3(f, 8.0, 2.0)));
    }
  }
  // the winds shear the bands, most where two of them meet
  float edge = abs(sin(p.y * 21.0));
  float t1 = fbm(q * vec3(3.5, 9.0, 3.5), 6) - 0.5, t2 = fbm(q * vec3(11.0, 27.0, 11.0) + t1 * 5.0 + 9.0, 6) - 0.5, t3 = fbm(q * vec3(30.0, 70.0, 30.0) + t2 * 6.0, 4) - 0.5;
  float y = q.y + t1 * (0.045 + 0.07 * (1.0 - edge)) + t2 * 0.028 + t3 * 0.006;
  vec3 col = mix(vec3(0.07, 0.36, 0.40), vec3(0.45, 0.82, 0.76), smoothstep(0.32, 0.68, n(vec3(y * 9.0, 1.3, 2.7))));
  col = mix(col, vec3(0.86, 0.95, 0.86), smoothstep(0.6, 0.82, n(vec3(y * 21.0, 5.1, 0.3))));
  col = mix(col, vec3(0.035, 0.2, 0.31), smoothstep(0.6, 0.8, n(vec3(y * 14.0, 8.7, 4.4))));
  col = mix(col, vec3(0.66, 0.74, 0.5), smoothstep(0.66, 0.84, n(vec3(y * 31.0, 2.2, 7.9))) * 0.75);
  col *= 0.9 + 0.2 * fbm(q * vec3(8.0, 90.0, 8.0) + t2 * 8.0, 4) + t2 * 0.22;
  col = mix(col, vec3(0.9, 0.97, 0.92), clamp(bright, 0.0, 1.0) * (0.55 + t3 * 1.4));
  // the Green Eye: a storm wider than worlds
  vec3 eyeAt = normalize(vec3(0.62, -0.36, -0.7)), east = normalize(vec3(eyeAt.z, 0.0, -eyeAt.x)), north = cross(eyeAt, east);
  vec2 e = vec2(dot(p - eyeAt, east) / 0.27, dot(p - eyeAt, north) / 0.145);
  float r = length(e) * (1.0 + t1 * 0.3);
  if (dot(p, eyeAt) > 0.0 && r < 1.6) {
    float spin = atan(e.y, e.x) + r * 6.5 + t2 * 4.0;
    vec3 eye = mix(vec3(0.05, 0.42, 0.28), vec3(0.45, 0.98, 0.55), 0.5 + 0.5 * sin(spin * 3.0 + r * 9.0) * (0.6 + t3 * 2.0));
    eye = mix(eye, vec3(0.82, 1.0, 0.7), smoothstep(0.34, 0.0, r));
    col = mix(col, vec3(0.8, 0.93, 0.84), smoothstep(1.55, 1.15, r) * 0.8);
    col = mix(col, eye, smoothstep(1.1, 0.88, r));
  }
  float pole = smoothstep(0.66, 0.9, abs(p.y) + t1 * 0.2);
  col = mix(col, mix(vec3(0.03, 0.14, 0.24), vec3(0.2, 0.44, 0.5), smoothstep(0.4, 0.66, fbm(q * 19.0 + t1 * 4.0, 5))), pole);
  gl_FragColor = uPass < 0.5 ? vec4(col, 0.0) : vec4(clamp(bright, 0.0, 1.0), 0.0, 0.5, smoothstep(0.6, 0.85, fbm(q * vec3(5.0, 22.0, 5.0) + 40.0, 5)) * 0.3);
}`;

// paints both maps of a world with one program
function painter(renderer) {
  const geo = new THREE.PlaneGeometry(2, 2), quad = new THREE.Mesh(geo), scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), made = new Map();
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    paint(fragment, width, uniforms) {
      let m = made.get(fragment);
      if (!m) made.set(fragment, m = new THREE.ShaderMaterial({ uniforms: { uOct: { value: 0 }, uPass: { value: 0 }, uSeed: { value: new THREE.Vector3() } }, fragmentShader: fragment, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' }));
      for (const [key, value] of Object.entries(uniforms)) (m.uniforms[key] ||= {}).value = value;
      quad.material = m;
      return [0, 1].map((pass) => {
        const target = new THREE.WebGLRenderTarget(width, width / 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
        target.texture.wrapS = THREE.RepeatWrapping;
        target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        m.uniforms.uPass.value = pass;
        renderer.setRenderTarget(target);
        renderer.render(scene, eye);
        renderer.setRenderTarget(null);
        return target.texture;
      });
    },
    done() { geo.dispose(); made.forEach((m) => m.dispose()); },
  };
}

const VERTEX = `varying vec2 vU; varying vec3 vP, vW, vSun;
void main(){
  vU = uv; vP = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vSun = normalize(transpose(mat3(modelMatrix)) * -w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SKINNED = `
uniform sampler2D uSurface, uExtra; uniform float uTime, uBump, uShine, uAirAmount, uGas, uLava, uRadius;
uniform vec3 uAir, uDusk, uCloud, uRing; uniform vec2 uTexel; uniform mat4 modelMatrix;
varying vec2 vU; varying vec3 vP, vW, vSun;
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec3 p = normalize(vP);
  vec3 east = normalize(vec3(p.z, 0.0, -p.x) + vec3(1e-5, 0.0, 0.0)), north = cross(p, east);
  vec2 uv = vU;
  uv.x += uGas * (0.0022 * sin(uTime * 0.06 + vU.y * 52.0) + 0.0009 * sin(uTime * 0.17 + vU.y * 150.0));   // the jet streams
  vec4 map = texture2D(uSurface, uv), more = texture2D(uExtra, uv);
  float sx = texture2D(uExtra, uv + vec2(uTexel.x, 0.0)).b - texture2D(uExtra, uv - vec2(uTexel.x, 0.0)).b;
  float sy = texture2D(uExtra, uv + vec2(0.0, uTexel.y)).b - texture2D(uExtra, uv - vec2(0.0, uTexel.y)).b;
  vec3 bumped = normalize(p - (east * sx / sqrt(max(1.0 - p.y * p.y, 0.0625)) * 0.5 + north * sy) * uBump);
  mat3 turn = mat3(modelMatrix);
  vec3 N = normalize(turn * p), B = normalize(turn * bumped), L = normalize(-vW), V = normalize(cameraPosition - vW);
  float facing = dot(N, L), face = clamp(dot(N, V), 0.0, 1.0);
  float day = smoothstep(-0.12, 0.2, facing);
  vec3 star = mix(uDusk, vec3(1.0, 0.86, 0.72), smoothstep(-0.02, 0.42, facing)) * 1.8;
  vec3 ground = pow(max(map.rgb, vec3(0.0)), vec3(2.2));
  float lit = max(dot(B, L), 0.0) * day;
  if (uGas > 0.5) lit = pow(clamp(facing, 0.0, 1.0), 0.8) * day * (0.5 + 0.5 * pow(face, 0.45));        // soft darkening to the edge
  // the shadow of a ring across the globe: uRing = inner edge, outer edge, strength
  float shade = 1.0;
  if (uRing.z > 0.0) {
    float t = -p.y * uRadius / (abs(vSun.y) < 1e-4 ? 1e-4 : vSun.y);
    if (t > 0.0) { float d = length(p.xz * uRadius + vSun.xz * t); shade -= uRing.z * smoothstep(uRing.x, uRing.x * 1.05, d) * smoothstep(uRing.y, uRing.y * 0.96, d) * (0.62 + 0.38 * sin(d / uRadius * 38.0) * sin(d / uRadius * 91.0)); }
  }
  vec3 col = ground * (star * lit * shade + vec3(0.011, 0.01, 0.022));
  vec3 H = normalize(L + V);
  col += star * uShine * map.a * day * pow(clamp(dot(B, H), 0.0, 1.0), 70.0) * 0.4;
  // clouds, dust or ash drifting over it
  float cloud = texture2D(uExtra, uv + vec2(uTime * 0.0021, 0.0)).a;
  col = mix(col, uCloud * star * (clamp(facing * 0.85 + 0.1, 0.0, 1.0) * day) * 0.46 + uCloud * 0.004, cloud * 0.9);
  if (uLava > 0.5) { // molten rock shines by itself, brightest at night
    float heat = more.r * (0.84 + 0.16 * sin(uTime * 0.8 + more.g * 38.0 + p.x * 17.0 + p.z * 11.0)) * (1.0 - cloud * 0.7);
    vec3 fire = mix(vec3(0.42, 0.018, 0.0), vec3(1.0, 0.24, 0.012), smoothstep(0.16, 0.55, heat));
    fire = mix(fire, vec3(1.0, 0.72, 0.22), smoothstep(0.58, 0.96, heat));
    col += fire * smoothstep(0.03, 0.8, heat) * (1.35 + 0.9 * (1.0 - day));
  }
  if (uGas > 0.5) { // lightning in the night clouds
    float night = 1.0 - smoothstep(-0.15, 0.1, facing);
    vec2 g = vU * vec2(34.0, 17.0); float beat = floor(uTime * 2.4);
    vec3 cellId = vec3(floor(g), beat);
    vec2 spot = vec2(h(cellId + 3.0), h(cellId + 7.0)) * 0.6 + 0.2;
    float flash = step(0.985, h(cellId)) * exp(-fract(uTime * 2.4) * 5.0) * exp(-dot(fract(g) - spot, fract(g) - spot) * 40.0);
    col += vec3(0.55, 1.0, 0.72) * flash * night * 1.8;
    col += ground * vec3(0.12, 0.4, 0.36) * night * 0.016;
  }
  float rimAir = pow(1.0 - face, 2.6);
  col = mix(col, uAir * (0.12 + 0.88 * max(facing, 0.0)) * 1.1, clamp(rimAir * uAirAmount, 0.0, 0.82) * smoothstep(-0.16, 0.3, facing));
  gl_FragColor = vec4(col, 1.0);
}`;

// a thin shell of air round a world, brightest when the star is behind it
function halo(radius, top, color, dusk, strength) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: top }, uColor: { value: new THREE.Color(...color) }, uDusk: { value: new THREE.Color(...dusk) }, uStrength: { value: strength } },
    vertexShader: 'varying vec3 vW, vC; varying float vR; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = modelMatrix[3].xyz; vR = length(position * length(modelMatrix[0].xyz)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTop, uStrength; uniform vec3 uColor, uDusk; varying vec3 vW, vC; varying float vR;
      void main(){
        vec3 ray = normalize(vW - cameraPosition), toMid = vC - cameraPosition;
        vec3 near = cameraPosition + ray * max(dot(toMid, ray), 0.0) - vC;
        float ground = vR / uTop, high = (length(near) - ground) / max(vR - ground, 1e-4);
        if (high < -0.12) discard;
        float air = exp(-max(high, 0.0) * 4.2) * smoothstep(1.0, 0.62, high) * smoothstep(-0.12, 0.0, high);
        vec3 L = normalize(-vC), up = normalize(near);
        float sun = dot(up, L), behind = pow(clamp(dot(ray, L), 0.0, 1.0), 6.0);
        vec3 col = mix(uDusk, uColor, smoothstep(-0.05, 0.42, sun));
        gl_FragColor = vec4(col * air * smoothstep(-0.28, 0.35, sun) * (1.0 + behind * 2.0) * uStrength, 1.0);
      }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  return { geometry: new THREE.SphereGeometry(radius * top, 96, 64), material };
}

// fountains of ice from the south pole of a moon
function geysers(body, radius, time) {
  const n = 900, pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
  let s = 71;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const jet = i % 6, a = (jet / 6) * Math.PI * 2 + 0.5, lean = 0.16 + (jet % 3) * 0.1;
    const dir = new THREE.Vector3(Math.sin(a) * lean, -1, Math.cos(a) * lean).normalize();
    pos.set([dir.x * radius, dir.y * radius, dir.z * radius], i * 3);
    seed.set([r(), r() - 0.5, r() - 0.5], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: time, uRadius: { value: radius } },
    vertexShader: `uniform float uTime, uRadius; attribute vec3 aSeed; varying float vFade;
      void main(){
        float k = fract(aSeed.x + uTime * 0.09);
        vec3 out_ = normalize(position);
        vec3 p = position + out_ * k * uRadius * 0.85 + vec3(aSeed.y, 0.0, aSeed.z) * uRadius * (0.04 + 0.5 * k * k);
        vec4 w = modelMatrix * vec4(p, 1.0), v = viewMatrix * w;
        vFade = (1.0 - k) * (1.0 - k) * (0.35 + 0.65 * smoothstep(-0.2, 0.5, dot(normalize(mat3(modelMatrix) * out_), normalize(-w.xyz)) + 0.5));
        gl_PointSize = clamp(uRadius * length(modelMatrix[0].xyz) * (60.0 + 260.0 * k) / max(-v.z, 0.01), 1.0, 40.0);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: 'varying float vFade; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.62, 0.84, 1.0), smoothstep(1.0, 0.0, d) * vFade * 0.2); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  points.frustumCulled = false;
  body.mesh.add(points);
}

// the boiling face of the orange giant: cells of rising gas, dark spots, darker towards the edge
function boil(body, time) {
  body.mesh.material = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uOct: { value: 0 } },
    vertexShader: 'varying vec3 vP, vW, vN; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uTime; ${NOISE} varying vec3 vP, vW, vN;
      void main(){
        vec3 p = normalize(vP), V = normalize(cameraPosition - vW);
        float t = uTime * 0.045;
        vec3 w = vec3(fbm(p * 3.0 + t * 0.4, 3), fbm(p * 3.0 + 5.0 - t * 0.3, 3), fbm(p * 3.0 + 9.0 + t * 0.2, 3)) - 0.5;
        float cells = fbm(p * 8.0 + w * 3.0 + vec3(0.0, t, 0.0), 5), grain = fbm(p * 34.0 + w * 4.0 - vec3(t * 2.2, 0.0, t), 4);
        float web = 1.0 - abs(2.0 * fbm(p * 15.0 + w * 5.0 + t, 4) - 1.0);
        float heat = smoothstep(0.3, 0.72, cells) * 0.62 + grain * 0.5 + pow(web, 4.0) * 0.3 - 0.18;
        vec3 col = mix(vec3(0.3, 0.028, 0.002), vec3(0.86, 0.19, 0.012), smoothstep(0.12, 0.6, heat));
        col = mix(col, vec3(1.0, 0.55, 0.14), smoothstep(0.6, 1.0, heat));
        float field = fbm(p * 2.4 + w + 17.0 + t * 0.08, 5) * smoothstep(0.85, 0.4, abs(p.y));
        float spot = smoothstep(0.61, 0.66, field), ring = smoothstep(0.575, 0.61, field) - spot;
        col = mix(col, col * 0.45, ring); col = mix(col, vec3(0.09, 0.012, 0.004), spot);
        col += vec3(0.5, 0.25, 0.08) * smoothstep(0.53, 0.575, field) * (1.0 - smoothstep(0.575, 0.6, field)) * grain;
        float mu = clamp(dot(normalize(vN), V), 0.0, 1.0);
        col *= 0.34 + 0.66 * pow(mu, 0.55);
        col = mix(vec3(0.9, 0.12, 0.02) * (0.6 + grain), col, smoothstep(0.0, 0.34, mu));
        gl_FragColor = vec4(col * 1.3, 1.0);
      }`,
  });
}

// the bright ring of Titanos, with the shadow of the planet across it
function lightRing(body, radius) {
  const map = body.ring.material.map;
  body.ring.material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uRadius: { value: radius } },
    vertexShader: 'varying vec2 vU; varying vec3 vW, vC; varying float vS; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = modelMatrix[3].xyz; vS = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMap; uniform float uRadius; varying vec2 vU; varying vec3 vW, vC; varying float vS;
      void main(){
        vec4 c = texture2D(uMap, vU);
        vec3 L = normalize(-vW), d = vC - vW; float t = dot(d, L), shade = 1.0;
        if (t > 0.0) shade = 0.06 + 0.94 * smoothstep(uRadius * vS * 0.985, uRadius * vS * 1.015, length(d - L * t));
        float glow = pow(clamp(dot(normalize(vW - cameraPosition), L), 0.0, 1.0), 5.0);
        float fine = 0.84 + 0.16 * sin(vU.x * 420.0) * sin(vU.x * 133.0);
        gl_FragColor = vec4(c.rgb * fine * (vec3(1.0, 0.87, 0.74) * 0.95 * shade + vec3(0.02, 0.03, 0.05)) * (1.0 + glow * 1.6 * shade), c.a);
      }`,
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
  });
}

const rgb = (r, g, b) => new THREE.Vector3(r, g, b);
// uniforms for painting a rocky or icy moon
const rock = (seed, dark, light, o = {}) => ({ uSeed: rgb(seed, seed * 1.7, seed * 0.6), uDark: rgb(...dark), uLight: rgb(...light), uFrost: rgb(...(o.frost || [1, 1, 1])), uLine: rgb(...(o.line || [0, 0, 0])), uMaria: o.maria ?? 0.8, uPits: o.pits ?? 1, uFrosted: o.frosted ?? 0, uLines: o.lines ?? 0, uStripes: o.stripes ?? 0 });

const WORLDS = {
  embera: { paint: LAVA, wide: 1, seed: { uSeed: rgb(3, 8, 1) }, bump: 1.5, lava: 1, cloud: [0.3, 0.2, 0.17], air: [0.9, 0.36, 0.16], dusk: [1.0, 0.4, 0.2], airAmount: 0.45, halo: [1.07, 0.7] },
  ossa: { paint: DESERT, wide: 1, seed: { uSeed: rgb(12, 2, 5) }, bump: 3.2, cloud: [0.9, 0.66, 0.44], air: [0.9, 0.62, 0.42], dusk: [0.45, 0.6, 1.0], airAmount: 0.6, halo: [1.06, 0.75] },
  titanos: { paint: GAS, wide: 1, seed: {}, bump: 0, gas: 1, cloud: [0.8, 0.95, 0.9], air: [0.4, 0.9, 0.84], dusk: [0.7, 0.8, 0.5], airAmount: 0.65, halo: [1.045, 0.8] },
  cinder: { paint: ROCKY, wide: 0.5, seed: rock(61, [0.1, 0.085, 0.13], [0.34, 0.29, 0.4], { frost: [0.62, 0.52, 0.86], frosted: 0.9, maria: 0.7 }), bump: 2.6, shine: 0.7 },
  lumen: { paint: ROCKY, wide: 0.5, seed: rock(51, [0.52, 0.62, 0.78], [0.86, 0.91, 0.98], { frost: [0.94, 0.97, 1], frosted: 0.35, maria: 0.7, pits: 0.35, lines: 0.9, line: [0.5, 0.3, 0.24] }), bump: 2.0, shine: 1 },
  vesper: { paint: ROCKY, wide: 0.5, seed: rock(57, [0.3, 0.14, 0.1], [0.74, 0.46, 0.32], { frost: [0.86, 0.7, 0.58], frosted: 0.15 }), bump: 2.6 },
  gala: { paint: ROCKY, wide: 0.5, seed: rock(77, [0.7, 0.86, 0.86], [0.94, 0.99, 0.98], { frost: [1, 1, 1], frosted: 0.4, maria: 0.4, pits: 0.55, lines: 0.5, line: [0.36, 0.66, 0.7], stripes: 1 }), bump: 1.8, shine: 1, geysers: true },
  murk: { paint: ROCKY, wide: 0.5, seed: rock(83, [0.055, 0.045, 0.07], [0.19, 0.16, 0.21], { maria: 0.6, pits: 0.9 }), bump: 2.4 },
};

// the maps sculpted in Blender (tools/blender/make_worlds.py) for the rocky worlds: colour in a jpg, height (red) and dust (blue) in a png.
// They are laid over the painted worlds as soon as they have loaded; a world whose files are missing simply keeps its painted surface.
const BAKED = ['cinder', 'lumen', 'vesper', 'gala', 'murk', 'ossa'];
const fetchImage = (url) => new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = url; });
async function upgrade(id, material) {
  const [color, height] = await Promise.all([fetchImage(`textures/nibiru/${id}_color.jpg`), fetchImage(`textures/nibiru/${id}_height.png`)]);
  if (!color || !height) return;
  const w = height.width, h = height.height, canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(height, 0, 0);
  const px = ctx.getImageData(0, 0, w, h).data, data = new Uint16Array(w * h * 4), zero = THREE.DataUtils.toHalfFloat(0);
  const half = new Uint16Array(256).map((_, i) => THREE.DataUtils.toHalfFloat(i / 255));
  for (let r = 0; r < h; r++) {            // the picture starts at the north pole, the texture at the south
    for (let x = 0; x < w; x++) {
      const from = (r * w + x) * 4, to = ((h - 1 - r) * w + x) * 4;
      data[to] = zero; data[to + 1] = zero; data[to + 2] = half[px[from]]; data[to + 3] = half[px[from + 2]];
    }
  }
  const surface = new THREE.Texture(color), extra = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  surface.wrapS = extra.wrapS = THREE.RepeatWrapping; surface.anisotropy = 8; surface.needsUpdate = true;
  extra.minFilter = extra.magFilter = THREE.LinearFilter; extra.needsUpdate = true;
  const u = material.uniforms, finer = w / (1 / (u.uTexel.value.x / 1.2));   // the painted map was narrower, so the bump is read closer together, and made stronger to match
  u.uSurface.value.dispose(); u.uExtra.value.dispose();
  u.uSurface.value = surface; u.uExtra.value = extra;
  u.uTexel.value.set(1.2 / w, 2.4 / w); u.uBump.value *= finer; u.uShine.value *= 0.45;   // the colour map has no gloss mask, so the gloss is eased
}

// the maps of the two big worlds baked in Blender (tools/blender/make_giants.py): the cloud bands of Titanos (colour only; the app keeps its own
// jet streams, haze and lightning) and the crust of Embera with a heat map (R heat, G ash, B height) for the glowing cracks and lakes.
async function upgradeGiant(id, material) {
  const heat = id === 'embera';
  const [color, extraImg] = await Promise.all([fetchImage(`textures/nibiru/${id}_color.jpg`), heat ? fetchImage(`textures/nibiru/${id}_heat.png`) : null]);
  if (!color || (heat && !extraImg)) return;
  const u = material.uniforms, surface = new THREE.Texture(color);
  surface.wrapS = THREE.RepeatWrapping; surface.anisotropy = 8; surface.needsUpdate = true;
  if (heat) {
    const w = extraImg.width, h = extraImg.height, canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(extraImg, 0, 0);
    const px = ctx.getImageData(0, 0, w, h).data, data = new Uint16Array(w * h * 4), half = new Uint16Array(256).map((_, i) => THREE.DataUtils.toHalfFloat(i / 255));
    for (let r = 0; r < h; r++) {
      for (let x = 0; x < w; x++) {
        const from = (r * w + x) * 4, to = ((h - 1 - r) * w + x) * 4;
        data[to] = half[px[from]]; data[to + 1] = half[px[from + 1]]; data[to + 2] = half[px[from + 2]]; data[to + 3] = half[px[from + 1]];   // red heat, green ash (also the flicker phase), blue height
      }
    }
    const extra = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    extra.wrapS = THREE.RepeatWrapping; extra.minFilter = extra.magFilter = THREE.LinearFilter; extra.needsUpdate = true;
    u.uExtra.value.dispose(); u.uExtra.value = extra;
    u.uTexel.value.set(1.2 / w, 2.4 / w); u.uBump.value *= w / (innerWidth > 900 ? 2048 : 1024);   // the painted map was narrower on small screens, so the bump is read closer together
  }
  u.uSurface.value.dispose(); u.uSurface.value = surface;
}

// dresses every world of the Nibiru system that is not Nibiru itself; returns the clock their weather runs on
export function dressWorlds(renderer, byId) {
  const full = Math.min(renderer.capabilities.maxTextureSize, innerWidth > 900 ? 2048 : 1024);
  const uTime = { value: 0 }, paints = painter(renderer);
  for (const [id, o] of Object.entries(WORLDS)) {
    const body = byId[id];
    if (!body) continue;
    const wide = full * o.wide, radius = body.def.radius;
    const [surface, extra] = paints.paint(o.paint, wide, o.seed);
    const ring = body.def.rings;
    body.mesh.material = new THREE.ShaderMaterial({
      uniforms: {
        uSurface: { value: surface }, uExtra: { value: extra }, uTime, uTexel: { value: new THREE.Vector2(1.2 / wide, 2.4 / wide) },
        uBump: { value: o.bump }, uShine: { value: o.shine || 0 }, uAirAmount: { value: o.airAmount || 0 }, uGas: { value: o.gas || 0 }, uLava: { value: o.lava || 0 }, uRadius: { value: radius },
        uAir: { value: new THREE.Color(...(o.air || [0, 0, 0])) }, uDusk: { value: new THREE.Color(...(o.dusk || [1.0, 0.66, 0.5])) }, uCloud: { value: new THREE.Color(...(o.cloud || [0, 0, 0])) },
        uRing: { value: ring ? rgb(ring.inner * radius, ring.outer * radius, 0.75) : rgb(0, 0, 0) },
      },
      vertexShader: VERTEX,
      fragmentShader: SKINNED,
    });
    if (BAKED.includes(id)) upgrade(id, body.mesh.material).catch((e) => console.warn('baked world', id, e));
    if (id === 'titanos' || id === 'embera') upgradeGiant(id, body.mesh.material).catch((e) => console.warn('baked giant', id, e));
    if (o.halo) {
      const air = halo(radius, o.halo[0], o.air, o.dusk, o.halo[1]);
      if (body.atmos) { body.atmos.geometry.dispose(); body.atmos.geometry = air.geometry; body.atmos.material = air.material; }
      else { body.atmos = new THREE.Mesh(air.geometry, air.material); body.holder.add(body.atmos); }
    }
    if (body.ring) lightRing(body, radius);
    if (o.geysers) geysers(body, radius, uTime);
  }
  paints.done();
  if (byId['nibiru-star']) boil(byId['nibiru-star'], uTime);
  return { uTime };
}
