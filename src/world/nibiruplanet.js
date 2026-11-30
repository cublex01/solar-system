// Planet Nibiru, drawn to look like a real living world seen from space: continents and mountain chains, rivers, coasts
// with shallow seas, polar ice, weather with turning storms that cast shadows, the glint of the star on the ocean,
// reddened light along the line between day and night, city lights and glowing reefs after dark, the shadow of the
// orbiting ring, and a thin atmosphere that glows round the edge. The maps are painted once by the graphics card while
// the app loads, in far finer detail than before.
import * as THREE from 'three';

const NOISE = `
uniform int uOct; // the number of layers is not fixed in the program, which keeps it quick to prepare
float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p, int layers){ float s = 0.0, a = 0.5, t = 0.0; for (int i = 0; i < layers + uOct; i++) { s += a * n(p); t += a; p = p * 2.07 + vec3(1.7, 9.2, 3.1); a *= 0.52; } return s / t; }
`;

// where each point of the flat map lies on the globe (matching the sphere the map is wrapped round)
const MAP = `
varying vec2 vU;
const vec3 CAPITAL = vec3(0.321, 0.342, -0.883);   // the Great Ziggurat stands here, so there must be land
vec3 globe(){ float phi = vU.x * 6.2831853, th = (1.0 - vU.y) * 3.14159265; return vec3(-cos(phi) * sin(th), cos(th), sin(phi) * sin(th)); }
// the lie of the land: x = height above or below the sea, y = how mountainous, z = the bend used for detail
vec3 land(vec3 p){
  vec3 w = vec3(fbm(p * 1.6 + 4.0, 4), fbm(p * 1.6 + 11.0, 4), fbm(p * 1.6 + 23.0, 4)) - 0.5;
  float c = fbm(p * 1.45 + w * 1.7, 7) + (fbm(p * 7.0 + w * 3.0, 5) - 0.5) * 0.16;
  c += 0.2 * smoothstep(0.9, 0.995, dot(p, CAPITAL));
  float above = c - 0.525;
  float ridge = 1.0 - abs(2.0 * fbm(p * 5.2 + w * 3.5 + 7.0, 6) - 1.0);
  float range = smoothstep(0.47, 0.66, fbm(p * 2.1 + w + 31.0, 4));
  return vec3(above, pow(ridge, 4.0) * range * smoothstep(0.0, 0.05, above), w.x + w.y);
}`;

const SURFACE = `${NOISE}${MAP}
void main(){
  vec3 p = globe(), L = land(p);
  float above = L.x, peak = L.y, lat = abs(p.y);
  float fine = fbm(p * 42.0, 4), grain = fbm(p * 160.0, 3);
  vec3 col; float water = 0.0;
  if (above < 0.0) {
    water = 1.0;
    float deep = clamp(-above / 0.13 + (fine - 0.5) * 0.12, 0.0, 1.0);
    col = mix(vec3(0.17, 0.46, 0.58), vec3(0.07, 0.17, 0.40), smoothstep(0.0, 0.2, deep));
    col = mix(col, vec3(0.040, 0.045, 0.19), smoothstep(0.2, 0.85, deep));
    col *= 0.93 + 0.14 * fbm(p * 11.0 + L.z * 2.0, 4);       // currents
  } else {
    float high = clamp(above / 0.17, 0.0, 1.0) * 0.4 + peak * 0.75;
    float wet = fbm(p * 3.1 + L.z + 51.0, 5) + (fine - 0.5) * 0.22;
    float dry = smoothstep(0.52, 0.4, wet) * smoothstep(0.75, 0.3, lat);
    vec3 forest = mix(vec3(0.115, 0.17, 0.165), vec3(0.22, 0.13, 0.25), smoothstep(0.35, 0.65, fbm(p * 9.0, 4)));   // plum and teal woods
    vec3 meadow = mix(vec3(0.34, 0.27, 0.33), vec3(0.30, 0.34, 0.27), smoothstep(0.4, 0.62, fbm(p * 17.0 + 3.0, 3)));
    col = mix(meadow, forest, smoothstep(0.45, 0.58, wet));
    col = mix(col, mix(vec3(0.62, 0.46, 0.33), vec3(0.50, 0.29, 0.23), smoothstep(0.35, 0.65, fbm(p * 21.0 + L.z * 4.0, 4))), dry);
    col = mix(vec3(0.70, 0.62, 0.52), col, smoothstep(0.0, 0.008, above));                  // beaches
    col = mix(col, mix(vec3(0.30, 0.25, 0.25), vec3(0.52, 0.45, 0.42), grain), smoothstep(0.24, 0.52, high));  // bare rock
    float snow = smoothstep(0.64, 0.82, high + lat * 0.28 + (fine - 0.5) * 0.34);
    col = mix(col, vec3(0.88, 0.90, 0.95), snow);
    float river = smoothstep(0.011, 0.0, abs(fbm(p * 12.0 + L.z * 5.0, 5) - 0.5)) * smoothstep(0.11, 0.02, above) * smoothstep(0.4, 0.55, wet) * (1.0 - snow);
    col = mix(col, vec3(0.10, 0.24, 0.42), river * 0.85);
    water = river * 0.5;
    col *= 0.84 + 0.32 * grain;
  }
  float ice = smoothstep(0.885, 0.925, lat + (fbm(p * 7.0 + 5.0, 5) - 0.5) * 0.17);
  col = mix(col, vec3(0.84, 0.89, 0.96) * (0.86 + 0.2 * grain) - vec3(0.12, 0.06, 0.0) * smoothstep(0.02, 0.0, abs(fbm(p * 26.0, 4) - 0.5)), ice);
  gl_FragColor = vec4(col, water * (1.0 - ice));
}`;

// r: city lights, g: glowing reefs, b: height (for the shading of the land), a: clouds
const EXTRA = `${NOISE}${MAP}
void main(){
  vec3 p = globe(), L = land(p);
  float above = L.x, lat = abs(p.y);
  float height = clamp(above, 0.0, 0.2) * 1.6 + L.y * 0.62 + (above > 0.0 ? (fbm(p * 60.0, 4) - 0.5) * 0.07 : 0.0);
  // cities gather on low ground near the coasts, strung together by roads
  float low = smoothstep(0.0, 0.004, above) * smoothstep(0.3, 0.12, height) * smoothstep(0.86, 0.7, lat);
  float where = smoothstep(0.5, 0.68, fbm(p * 7.0 + 3.0, 4)) * (0.35 + 0.65 * smoothstep(0.07, 0.01, above)) + smoothstep(0.955, 0.998, dot(p, CAPITAL));
  float blocks = smoothstep(0.6, 0.82, n(p * 230.0)) * (0.5 + n(p * 90.0));
  float roads = smoothstep(0.02, 0.0, abs(fbm(p * 34.0 + 17.0, 4) - 0.5)) * smoothstep(0.55, 0.8, n(p * 300.0) + 0.2);
  float core = smoothstep(0.68, 0.82, fbm(p * 26.0 + 41.0, 3));
  float city = clamp(low * where * (blocks * 0.9 + roads * 0.8 + core * 0.55), 0.0, 1.0);
  float reef = above < 0.0 ? smoothstep(-0.022, -0.003, above) * smoothstep(0.56, 0.68, fbm(p * 48.0, 3)) : 0.0;
  // weather: bands of cloud, wound up into storms that turn one way in the north and the other in the south
  vec3 q = p; float thick = 0.0, eye = 1.0;
  for (int i = 0; i < 7 + uOct; i++) {
    float f = float(i);
    vec3 c = normalize(vec3(sin(f * 2.4 + 0.7), sin(f * 1.7 + 2.0) * 0.75, cos(f * 3.1 + 0.2)));
    float size = 0.34 + 0.22 * h(vec3(f, 3.0, 7.0)), d = acos(clamp(dot(p, c), -1.0, 1.0)) / size;
    if (d < 1.0) {
      float a = (1.0 - d) * (1.0 - d) * 5.2 * sign(c.y + 0.01), ca = cos(a), sa = sin(a);
      q = q * ca + cross(c, q) * sa + c * dot(c, q) * (1.0 - ca);
      thick += smoothstep(1.0, 0.1, d) * 0.17;
      eye *= smoothstep(0.015, 0.06, d);
    }
  }
  vec3 w = vec3(fbm(q * 2.3 + 61.0, 4), fbm(q * 2.3 + 71.0, 4), fbm(q * 2.3 + 83.0, 4)) - 0.5;
  float cover = fbm(q * vec3(2.4, 4.8, 2.4) + w * 2.2, 7) + thick * 0.75 + 0.045 * cos(p.y * 10.5) - 0.02;
  float cloud = smoothstep(0.52, 0.76, cover) * (0.55 + 0.75 * fbm(q * 15.0 + w * 3.0, 5));
  cloud += smoothstep(0.6, 0.78, fbm(q * vec3(7.0, 18.0, 7.0) + w * 5.0 + 90.0, 5)) * 0.28;   // thin high streaks
  cloud *= 0.5 + 1.0 * smoothstep(0.32, 0.68, fbm(p * 38.0 + w * 4.0, 5));                     // broken into puffs and lanes
  gl_FragColor = vec4(city, reef, height, clamp(cloud * eye, 0.0, 1.0));
}`;

function paint(renderer, fragment, width, height) {
  const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  target.texture.wrapS = THREE.RepeatWrapping;
  target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const material = new THREE.ShaderMaterial({ uniforms: { uOct: { value: 0 } }, fragmentShader: fragment, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' });
  const geo = new THREE.PlaneGeometry(2, 2), quad = new THREE.Mesh(geo, material), scene = new THREE.Scene();
  quad.frustumCulled = false;
  scene.add(quad);
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(null);
  geo.dispose();
  material.dispose();
  return target.texture;
}

const WORLD_VERTEX = `varying vec2 vU; varying vec3 vP, vW, vSun;
void main(){
  vU = uv; vP = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vSun = normalize(transpose(mat3(modelMatrix)) * -w.xyz);   // towards the star (at the centre), as the planet sees it
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// radius: of the planet; ring: radius of the city ring circling its equator
export function dressNibiru(renderer, body, radius, ring = 2.9) {
  const wide = Math.min(renderer.capabilities.maxTextureSize, innerWidth > 900 ? 4096 : 2048);
  const surface = paint(renderer, SURFACE, wide, wide / 2), extra = paint(renderer, EXTRA, wide / 2, wide / 4);
  const u = { uSurface: { value: surface }, uExtra: { value: extra }, uTime: { value: 0 }, uRadius: { value: radius }, uRing: { value: ring }, uTexel: { value: new THREE.Vector2(2 / wide, 4 / wide) } };
  body.mesh.material = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: WORLD_VERTEX,
    fragmentShader: `
      uniform sampler2D uSurface, uExtra; uniform float uTime, uRadius, uRing; uniform vec2 uTexel;
      uniform mat4 modelMatrix;
      varying vec2 vU; varying vec3 vP, vW, vSun;
      void main(){
        vec3 p = normalize(vP);
        vec3 east = normalize(vec3(p.z, 0.0, -p.x) + vec3(1e-5, 0.0, 0.0)), north = cross(p, east);
        vec4 map = texture2D(uSurface, vU), more = texture2D(uExtra, vU);
        float water = map.a;
        // slopes of the land, from the heights next door
        float sx = texture2D(uExtra, vU + vec2(uTexel.x, 0.0)).b - texture2D(uExtra, vU - vec2(uTexel.x, 0.0)).b;
        float sy = texture2D(uExtra, vU + vec2(0.0, uTexel.y)).b - texture2D(uExtra, vU - vec2(0.0, uTexel.y)).b;
        vec3 bumped = normalize(p - (east * sx / sqrt(max(1.0 - p.y * p.y, 0.0625)) * 0.5 + north * sy) * 2.6 * (1.0 - water));
        mat3 turn = mat3(modelMatrix);
        vec3 N = normalize(turn * p), B = normalize(turn * bumped), L = normalize(-vW), V = normalize(cameraPosition - vW);
        float facing = dot(N, L), day = smoothstep(-0.12, 0.22, facing);
        // starlight turns copper where it skims the air along the edge of night
        vec3 star = mix(vec3(1.0, 0.36, 0.22), vec3(1.0, 0.86, 0.72), smoothstep(-0.02, 0.42, facing)) * 1.8;
        // clouds drift slowly over the ground; their shadows fall away from the star
        vec2 drift = vec2(uTime * 0.0016, 0.0);
        float cloud = texture2D(uExtra, vU + drift).a;
        vec2 toward = vec2(dot(vSun, east) / sqrt(max(1.0 - p.y * p.y, 0.0625)) * 0.5, dot(vSun, north)) * 0.007;
        float shade = texture2D(uExtra, vU + drift + toward).a;
        // the shadow of the city ring across the equator
        float t = -p.y * uRadius / (abs(vSun.y) < 1e-4 ? 1e-4 : vSun.y), ringed = 0.0;
        if (t > 0.0) ringed = smoothstep(0.075, 0.015, abs(length(p.xz * uRadius + vSun.xz * t) - uRing));
        vec3 ground = pow(map.rgb, vec3(2.2));
        float lit = max(dot(B, L), 0.0) * day;
        vec3 col = ground * (star * lit * (1.0 - 0.62 * shade) * (1.0 - 0.6 * ringed) + vec3(0.012, 0.010, 0.026));
        // the sea mirrors the star: a tight bright spot inside a broad soft sheen
        vec3 H = normalize(L + V);
        float nh = clamp(dot(N, H), 0.0, 1.0), fres = 0.02 + 0.98 * pow(clamp(1.0 - dot(V, H), 0.0, 1.0), 5.0);
        col += star * water * day * (pow(nh, 420.0) * 0.55 + pow(nh, 60.0) * 0.07 + fres * pow(nh, 12.0) * 0.28) * (1.0 - cloud) * (1.0 - 0.7 * shade);
        // clouds
        float thick = smoothstep(0.02, 0.95, cloud);
        vec3 white = star * (clamp(facing * 0.85 + 0.12, 0.0, 1.0) * day) * (0.34 + 0.2 * cloud) * (1.0 - 0.45 * ringed) + vec3(0.006, 0.006, 0.016);
        col = mix(col, white, thick * 0.94);
        // night: the cities and the reefs
        float night = 1.0 - smoothstep(-0.2, 0.1, facing);
        col += (vec3(1.0, 0.66, 0.30) * pow(max(more.r, 0.0), 1.4) * 2.6 + vec3(0.16, 0.85, 0.80) * more.g * 0.55) * night * (1.0 - 0.82 * thick);
        // the air thickens towards the edge of the globe
        float rim = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 2.6);
        vec3 air = mix(vec3(0.85, 0.3, 0.28), vec3(0.34, 0.40, 1.0), smoothstep(0.0, 0.4, facing));
        col = mix(col, air * (0.15 + 0.85 * max(facing, 0.0)) * 1.1, clamp(rim * 0.7 + 0.02, 0.0, 0.8) * smoothstep(-0.16, 0.3, facing));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  if (!body.atmos) return u;
  // the halo of air outside the globe, thinning quickly with height, brightest when the star is behind it
  const top = 1.09;
  body.atmos.geometry.dispose();
  body.atmos.geometry = new THREE.SphereGeometry(radius * top, 96, 64);
  body.atmos.material = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: top } },
    vertexShader: 'varying vec3 vW, vC; varying float vR; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = modelMatrix[3].xyz; vR = length(position * length(modelMatrix[0].xyz)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uTop; varying vec3 vW, vC; varying float vR;
      void main(){
        vec3 ray = normalize(vW - cameraPosition), toMid = vC - cameraPosition;
        vec3 near = cameraPosition + ray * max(dot(toMid, ray), 0.0) - vC;   // the closest this line of sight comes
        float ground = vR / uTop, high = (length(near) - ground) / (vR - ground);
        if (high < -0.12) discard;
        float air = exp(-max(high, 0.0) * 4.2) * smoothstep(1.0, 0.62, high) * smoothstep(-0.12, 0.0, high);
        vec3 L = normalize(-vC), up = normalize(near);
        float sun = dot(up, L), behind = pow(clamp(dot(ray, L), 0.0, 1.0), 6.0);
        vec3 col = mix(vec3(1.0, 0.36, 0.2), vec3(0.32, 0.42, 1.0), smoothstep(-0.05, 0.42, sun));
        col = mix(col, vec3(0.62, 0.72, 1.0), exp(-max(high, 0.0) * 14.0) * smoothstep(0.1, 0.6, sun));
        float lit = smoothstep(-0.28, 0.35, sun);
        gl_FragColor = vec4(col * air * lit * (1.15 + behind * 2.2), 1.0);
      }`,
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  return u;
}
