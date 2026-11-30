// The sky over the cities of Nibiru: the amber star, two moons, the galaxy's band, thin clouds, the northern lights and
// the city ring, seen from the ground. Each country tints it its own way.
import * as THREE from 'three';

// elevation and direction of the star, colours, light strength, and how far into the evening it is
export const HOURS = {
  day: { sun: [0.72, 0.55], zenith: [0.035, 0.085, 0.36], horizon: [0.56, 0.5, 0.74], under: [0.2, 0.15, 0.14], sunCol: [1.0, 0.8, 0.58], light: 2.9, sky: 0xc4c0f4, ground: 0x8a6a58, amb: 0.6, env: 0.78, fog: [0.4, 0.37, 0.6], stars: 0.0, lamps: 0.15, aurora: 0 },
  sunset: { sun: [0.11, 0.75], zenith: [0.03, 0.028, 0.15], horizon: [1.0, 0.34, 0.22], under: [0.09, 0.045, 0.05], sunCol: [1.0, 0.45, 0.22], light: 2.3, sky: 0x9a74c8, ground: 0x6a3a30, amb: 0.8, env: 0.95, fog: [0.42, 0.19, 0.24], stars: 0.35, lamps: 0.68, aurora: 0 },
  night: { sun: [-0.35, 0.7], zenith: [0.0025, 0.0035, 0.016], horizon: [0.03, 0.028, 0.085], under: [0.008, 0.007, 0.014], sunCol: [0.4, 0.5, 0.82], light: 0.5, sky: 0x4a5496, ground: 0x241a24, amb: 0.6, env: 1.0, fog: [0.016, 0.016, 0.046], stars: 1.0, lamps: 1.0, aurora: 0 },
};
export const MOON_DIR = new THREE.Vector3(-0.55, 0.5, -0.67);

export function skyDome() {
  const u = {
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uUnder: { value: new THREE.Color() },
    uSunCol: { value: new THREE.Color() }, uStars: { value: 0 }, uTime: { value: 0 }, uAurora: { value: 0 }, uMoon: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uSun, uZenith, uHorizon, uUnder, uSunCol; uniform float uStars, uTime, uAurora, uMoon; varying vec3 vD;
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fbm(vec3 p){ return n(p) * 0.5 + n(p * 2.1 + 3.0) * 0.26 + n(p * 4.3 + 7.0) * 0.15 + n(p * 8.7) * 0.09; }
      // a moon: a lit ball seen from far off
      vec3 moon(vec3 d, vec3 base, vec3 dir, float size, vec3 tint){
        vec3 m = normalize(dir); vec3 q = (d - m * dot(d, m)) / size; float r = length(q);
        if (dot(d, m) < 0.0 || r > 1.0) return base;
        vec3 nn = normalize(q - m * sqrt(max(1.0 - r * r, 0.0)));
        float lit = smoothstep(-0.1, 0.35, dot(nn, normalize(uSun + vec3(0.0, 0.25, 0.0))));
        vec3 face = tint * (0.55 + 0.7 * fbm(nn * 6.0)) * lit * 0.8;
        return mix(base, base * 0.35 + face, smoothstep(1.0, 0.96, r));
      }
      void main(){
        vec3 d = normalize(vD); float up = max(d.y, 0.0);
        vec3 s = normalize(uSun);
        vec3 col = mix(uHorizon, uZenith, pow(up, 0.5));
        float near = max(dot(d, s), 0.0);
        col += uSunCol * (pow(near, 6.0) * 0.22 + pow(near, 80.0) * 0.45) * smoothstep(-0.25, 0.15, s.y);
        // the galaxy's glowing band and the stars
        float band = exp(-pow(dot(d, normalize(vec3(0.5, 0.35, -0.8))) * 3.4, 2.0));
        col += (vec3(0.14, 0.05, 0.3) * fbm(d * 7.0) + vec3(0.02, 0.16, 0.18) * fbm(d * 12.0 + 9.0)) * band * uStars * smoothstep(0.0, 0.25, d.y) * 1.3;
        vec3 q = d * 260.0, c = floor(q); float r = h(c);
        if (r > 0.986) col += vec3(0.9, 0.93, 1.0) * smoothstep(0.45, 0.05, length(fract(q) - 0.5)) * uStars * (r - 0.986) * 110.0 * smoothstep(0.0, 0.12, d.y);
        // curtains of northern lights
        if (uAurora > 0.0 && d.y > 0.02) {
          vec2 a = d.xz / (d.y + 0.28);
          for (int k = 0; k < 3; k++) {
            float fk = float(k);
            float path = a.y * 1.4 + sin(a.x * (1.3 + fk * 0.5) + uTime * (0.07 + fk * 0.03) + fk * 2.0) * 0.6 + n(vec3(a * 1.7, fk + uTime * 0.05)) * 0.9 + 1.5 - fk * 1.1;
            float curtain = exp(-path * path * 9.0) * (0.45 + 0.8 * n(vec3(a.x * 22.0, fk * 5.0, uTime * 0.4)));
            col += mix(vec3(0.08, 0.85, 0.45), vec3(0.45, 0.18, 0.9), clamp(d.y * 1.5 - 0.15 + fk * 0.15, 0.0, 1.0)) * curtain * uAurora * 0.42 * smoothstep(0.02, 0.22, d.y);
          }
        }
        col = moon(d, col, vec3(-0.55, 0.5, -0.67), 0.052 * uMoon, vec3(0.62, 0.72, 0.95));
        col = moon(d, col, vec3(-0.18, 0.3, -0.94), 0.026, vec3(0.9, 0.55, 0.4));
        // high thin clouds
        float cl = smoothstep(0.52, 0.82, fbm(vec3(d.x / (up + 0.12) * 1.3 + uTime * 0.004, d.z / (up + 0.12) * 3.4, 1.0)));
        col = mix(col, uHorizon * 1.15 + uSunCol * pow(near, 3.0) * 0.5, cl * smoothstep(0.02, 0.2, d.y) * smoothstep(0.75, 0.25, d.y) * 0.5);
        // the amber star itself, larger than our Sun
        float disc = smoothstep(0.99925, 0.9995, dot(d, s));
        col = mix(col, uSunCol * (5.0 + 1.5 * fbm(d * 220.0)), disc * smoothstep(-0.02, 0.02, d.y));
        // the city ring, seen from below: a thin arch of lights from horizon to horizon
        vec3 axis = normalize(vec3(0.0, 0.42, 0.91));
        float off = dot(d, axis) - 0.06, arc = exp(-pow(off / 0.0042, 2.0)) * smoothstep(-0.02, 0.1, d.y);
        vec3 along = normalize(d - axis * dot(d, axis));
        float lights = step(0.62, h(floor(along * 190.0)));
        col = mix(col, vec3(0.5, 0.55, 0.65) * (0.25 + 0.75 * max(s.y, 0.0)) + uHorizon * 0.25, arc * 0.8);
        col += vec3(1.0, 0.75, 0.42) * arc * lights * (0.25 + uStars);
        col = mix(col, uUnder, smoothstep(0.0, -0.16, d.y)); // what the glass towers mirror below the horizon
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3600, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, u, mat };
}
