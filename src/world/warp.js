// The passage through a wormhole, drawn over the finished picture. You fly down a smooth tunnel of whirling dust whose
// walls turn slowly, past other galaxies that come out of the distance and sweep by, while a light waits at the far
// end. It opens into the real place you are going to, and grows until the passage is gone.
import * as THREE from 'three';
import { SKY_GLSL } from './models.js';

const FRAG = `
varying vec2 vQ;
uniform float uFlow, uTime, uOpen, uAlpha, uSway, uGalaxies, uSeed, uExit;
uniform vec3 uOuter, uMiddle, uThread, uGlow;
${SKY_GLSL}
mat2 rot(float a){ return mat2(cos(a), -sin(a), sin(a), cos(a)); }
// galaxies passing by: each starts as a speck near the far end, grows as it comes, slides off the screen and is
// replaced by another with its own place, shape, tilt and colour
vec3 passing(vec2 q){
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 11; i++) {
    float fi = float(i);
    float run = uFlow * 0.13 + fi / 11.0, turnNo = floor(run), t = fract(run);
    vec3 id = vec3(fi * 7.0 + uSeed, turnNo * 3.0, 1.0);
    float h1 = h(id), h2 = h(id + 17.0), h3 = h(id + 31.0), h4 = h(id + 47.0), h5 = h(id + 61.0);
    float grow = 1.0 / ((1.0 - t) * 3.0 + 0.16);
    float where = fi * 2.4 + turnNo * 1.9 + h1 * 1.6;           // spread round the tunnel
    vec2 c = vec2(cos(where), sin(where)) * (0.36 + 0.4 * h2) * grow;
    float size = (0.16 + 0.13 * h3) * grow;
    vec2 p = rot(h4 * 6.283) * (q - c) / size;
    p.y /= 0.34 + 0.6 * h5;                                    // seen at a slant
    float r = length(p);
    if (r > 1.7) continue;
    float see = smoothstep(0.0, 0.22, t) * smoothstep(1.0, 0.86, t) * smoothstep(1.7, 1.0, r);
    vec3 outer = h2 < 0.34 ? vec3(0.45, 0.62, 1.0) : (h2 < 0.67 ? vec3(0.8, 0.45, 1.0) : vec3(0.35, 0.95, 0.85));
    float light;
    if (h3 < 0.22) light = exp(-r * 3.2) * 1.1;                // a smooth oval galaxy
    else {                                                     // a spiral: two arms, turning slowly
      float arm = pow(0.5 + 0.5 * cos(2.0 * atan(p.y, p.x + 1e-5) - 7.5 * log(r + 0.08) + uTime * 0.5 + h1 * 6.0), 3.0);
      light = exp(-r * 2.3) * (0.16 + arm * 1.25) * (0.5 + n(vec3(p * 6.0, h4 * 20.0)));
    }
    vec3 g = outer * light * 1.15 + vec3(1.0, 0.86, 0.62) * (exp(-r * r * 30.0) * 1.5 + exp(-r * 9.0) * 0.25);
    g += vec3(0.95, 0.97, 1.0) * stars(vec3(p * 9.0, h5 * 30.0), 1.0, 0.88) * exp(-r * 1.8) * 0.8;
    sum += g * see;
  }
  return sum;
}
void main(){
  // the view sways gently, and the far end of the tunnel with it
  vec2 q = vQ - vec2(sin(uTime * 0.9), cos(uTime * 0.7)) * 0.07 * uSway;
  float r = length(q);
  vec2 dir = q / max(r, 1e-4);
  vec3 col = vec3(0.0);
  float s = r / max(uOpen, 1e-3);
  if (s > 0.6 || uExit < 0.5) {
    // the walls are the same whirl of dust as the funnel outside: depth grows towards the middle, and the streaks
    // wind round while everything slides towards you
    float z = 0.62 / (r + 0.09);
    vec2 turn = rot(z * 1.15 + uTime * 0.16) * dir;
    float broad = fbm(vec3(turn * 1.4, z * 1.6 + uFlow * 0.55));
    float streak = fbm(vec3(turn * 2.4 + broad, z * 3.8 + uFlow * 1.0));
    float fine = fbm(vec3(turn * 5.0 + streak * 1.6, z * 7.5 + uFlow * 1.7));
    col = mix(uOuter * 0.2, uOuter * 1.25, smoothstep(0.32, 0.8, streak));
    col = mix(col, uMiddle * (0.4 + 1.2 * fine), smoothstep(0.36, 0.72, broad));
    col += uThread * pow(smoothstep(0.55, 0.84, fbm(vec3(turn * 3.2 + fine, z * 5.2 + uFlow * 1.2 + 11.0))), 2.0) * 0.6;
    col += vec3(0.55, 0.62, 0.8) * pow(smoothstep(0.58, 0.86, fine), 3.0) * 0.4;
    col *= 1.0 - 0.6 * smoothstep(0.55, 0.76, fbm(vec3(turn * 1.9, z * 2.4 + uFlow * 0.7 + 31.0)));
    col = mix(col, uGlow * (0.35 + 0.8 * streak), exp(-r * r * 6.0) * 0.85);
    col += vec3(0.9, 0.95, 1.0) * (stars(vec3(turn * 11.0, z * 2.0 + uFlow * 2.2), 1.0, 0.9)) * smoothstep(0.1, 0.7, r) * 0.9;
    col *= 0.55 + 0.45 * smoothstep(1.4, 0.3, r);
    col += uGlow * exp(-max(r - uOpen, 0.0) * 5.0) * 0.45;                       // light spilling from the far end
    col *= 1.0 - 0.4 * smoothstep(1.0, 2.3, r);
    col = pow(max(col, 0.0), vec3(2.05)) * 0.92;      // the same deep colours as the funnel outside
    if (uGalaxies > 0.01) col = col * (1.0 - 0.3 * uGalaxies) + passing(q) * uGalaxies * 1.1 * smoothstep(uOpen * 0.98, uOpen * 1.35, r) * (1.0 - smoothstep(0.7, 2.0, uOpen));
  }
  // the far end: first a distant light, then, as it grows, a hole through which you see the real place you are coming
  // to, with a warm bright edge. Nothing painted stands in for it.
  float clear = 0.0;
  if (uExit > 0.5) {
    float ring = exp(-pow((s - 0.98) / 0.1, 2.0)) * (0.6 + 0.35 * n(vec3(dir * 6.0, uTime * 0.4)));
    vec3 light = pow(uGlow * 0.8, vec3(2.05));
    float inside = 1.0 - smoothstep(0.62, 1.04, s);
    clear = inside * smoothstep(0.16, 0.62, uOpen);
    col = mix(col, light, inside);
    col += pow(uGlow * 0.75, vec3(2.05)) * ring * 1.15 * (1.0 - 0.6 * smoothstep(0.9, 2.2, uOpen));
  }
  gl_FragColor = vec4(col, uAlpha * (1.0 - clear));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createWarp(renderer) {
  const u = {
    uAspect: { value: 1 }, uFlow: { value: 0 }, uTime: { value: 0 }, uOpen: { value: 0.2 }, uAlpha: { value: 0 }, uSway: { value: 0 }, uGalaxies: { value: 1 }, uSeed: { value: 0 }, uExit: { value: 1 },
    uOuter: { value: new THREE.Color() }, uMiddle: { value: new THREE.Color() }, uThread: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: u, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
    // screen position with the middle at 0 and the top and bottom edges at 1 and -1
    vertexShader: 'uniform float uAspect; varying vec2 vQ; void main(){ vQ = position.xy * vec2(uAspect, 1.0); gl_Position = vec4(position.xy, 0.0, 1.0); }',
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(quad);
  return {
    u,
    compile() { renderer.compile(scene, camera); },
    // draw over whatever is on the screen; does nothing while invisible
    render() {
      if (u.uAlpha.value <= 0.002) return;
      u.uAspect.value = innerWidth / innerHeight;
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = clear;
    },
  };
}
