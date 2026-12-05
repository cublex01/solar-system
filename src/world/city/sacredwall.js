// The walls of the Great Ziggurat, as the real temple towers of Mesopotamia were built: walls of fired brick in
// running bond, stepped buttresses with deep niches between them (the mark of a holy house), thin courses of reed
// and bitumen, a plinth of white stone, and at the top of every terrace a frieze of lapis-blue glazed brick with
// golden rosettes, like the glazed walls of Babylon. After dusk the gold glows and the walls are softly floodlit.
// It reads the same aWall attribute as the city facades, so it fits the tower() shapes.
import * as THREE from 'three';
import { city, once } from './kit.js';

const LOOKS = {
  // the terraces: honey-coloured fired brick
  brick: { brick: 0xd8b07c, recess: 0x8a6440, glaze: 0x1d3f9a, gold: 0xffc75a, plinth: 0xf1e8d6, bay: 8.5, frieze: 1 },
  // the shrine on the summit: walls glazed lapis blue with golden buttresses
  shrine: { brick: 0x2a4fb4, recess: 0x0f2160, glaze: 0x183a92, gold: 0xffcf66, plinth: 0xf4ead6, bay: 4.2, frieze: 1, glazed: 1 },
};

export function sacredWall(name) {
  return once('sacred-' + name, () => {
    const L = LOOKS[name];
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
    const u = {
      uBrick: { value: new THREE.Color(L.brick) }, uRecess: { value: new THREE.Color(L.recess) }, uGlaze: { value: new THREE.Color(L.glaze) },
      uGold: { value: new THREE.Color(L.gold) }, uPlinth: { value: new THREE.Color(L.plinth) },
      uBay: { value: L.bay }, uGlazed: { value: L.glazed || 0 }, uHoly: { value: 0 },
    };
    m.userData.u = u;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, { uLamps: city.uLamps });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 aWall; varying vec3 vOn; varying vec3 vSize; varying vec3 vAt; varying float vRoof;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            mat4 spot = modelMatrix;
            #ifdef USE_INSTANCING
              spot = modelMatrix * instanceMatrix;
            #endif
            vec3 size = vec3(length(spot[0].xyz), length(spot[1].xyz), length(spot[2].xyz));
            float girth = aWall.z * (size.x + size.z);
            // across: metres along the face, from the shape itself, so there is no seam where the outline closes
            vec2 lp = transformed.xz * size.xz;
            vOn = vec3(abs(lp.x) * size.z > abs(lp.y) * size.x ? lp.y : lp.x, aWall.y * size.y, 0.0);
            vSize = vec3(girth, size.y, 0.0);
            vAt = (spot * vec4(transformed, 1.0)).xyz;
            vRoof = step(0.72, normal.y);
          }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uBrick, uRecess, uGlaze, uGold, uPlinth; uniform float uBay, uGlazed, uHoly, uLamps;
          varying vec3 vOn; varying vec3 vSize; varying vec3 vAt; varying float vRoof;
          float sH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
          // a line of width w (in metres) at every whole step of x, softened by how big a pixel is there
          float sLine(float x, float w, float px){ float d = abs(fract(x + 0.5) - 0.5); return clamp((w * 0.5 - d) / max(px, 1e-4) + 0.5, 0.0, 1.0); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float fRough = 0.85, fMetal = 0.0; vec3 fGlow = vec3(0.0);
          {
            float girth = vSize.x, tall = vSize.y, y = vOn.y;
            float face = girth * 0.25;                          // one side of the square
            float x = vOn.x;                                    // metres from the middle of the side
            vec2 px = max(fwidth(vec2(vOn.x, y)), vec2(1e-4));
            float far = smoothstep(0.08, 0.5, max(px.x, px.y)); // fine detail fades with distance
            // buttresses and niches: an odd number of bays across each side, a buttress in the middle
            float bays = max(floor(face / uBay * 0.5) * 2.0 + 1.0, 3.0), bw = face / bays;
            float b = (x / bw) + 0.5, bi = floor(b), bf = b - bi;
            float inNiche = 0.0;
            float nx = abs(bf - 0.5) * bw;                      // metres from the middle of a bay
            float hw = bw * mix(0.27, 0.4, uGlazed);                            // half the width of a niche
            inNiche = clamp((hw - nx) / px.x + 0.5, 0.0, 1.0) * step(1.9, y) * step(y, tall - 3.6);
            // a stepped niche: a second, narrower recess inside the first
            float inner = clamp((hw * 0.55 - nx) / px.x + 0.5, 0.0, 1.0) * inNiche;
            // the sun-side edge of every niche casts a thin shadow
            float shadow = inNiche * smoothstep(hw * 0.55, hw, nx) * step(0.5, bf);
            // fired brick in running bond
            vec2 bs = vec2(1.15, 0.38), q = vec2(x, y) / bs;
            q.x += 0.5 * mod(floor(q.y), 2.0);
            vec2 id = floor(q);
            float joint = max(sLine(q.x, 0.08, px.x / bs.x), sLine(q.y, 0.14, px.y / bs.y)) * (1.0 - far);
            float tone = mix(0.84 + 0.28 * sH(id + bi * 7.1), 1.0, far);
            vec3 col = uBrick * tone;
            col = mix(col, uBrick * 0.58, joint * 0.75);
            // reed and bitumen courses every few metres, as at Ur and Babylon
            float course = sLine(y / 5.7, 0.2 / 5.7, px.y / 5.7) * step(2.2, y) * step(y, tall - 3.8);
            col = mix(col, vec3(0.16, 0.12, 0.09), course * 0.55 * (1.0 - inNiche * 0.5));
            // depth of the niches
            col = mix(col, mix(uRecess, uBrick * 0.6, 0.35) * tone, inNiche * 0.62);
            col = mix(col, uRecess * 0.8 * tone, inner * 0.55);
            col *= 1.0 - shadow * 0.35;
            // glazed walls (the shrine) shine like tile
            fRough = mix(0.86, 0.28, uGlazed); fMetal = 0.0;
            // golden caps on the buttresses of the shrine
            if (uGlazed > 0.5) {
              float post = 1.0 - inNiche;
              col = mix(col, uGold * (0.85 + 0.15 * tone), post * 0.8);
              fRough = mix(fRough, 0.3, post); fMetal = mix(fMetal, 0.9, post);
              fGlow += uGold * post * (0.04 + 0.5 * uLamps + 0.35 * uHoly);
            }
            // the plinth of white stone, in large blocks
            float plinth = 1.0 - smoothstep(1.75, 1.85, y);
            vec2 sb = vec2(x / 2.4 + 0.5 * mod(floor(y / 0.9), 2.0), y / 0.9);
            float sj = max(sLine(sb.x, 0.03, px.x / 2.4), sLine(sb.y, 0.05, px.y / 0.9)) * (1.0 - far);
            col = mix(col, uPlinth * (0.92 + 0.08 * sH(floor(sb))) * (1.0 - 0.22 * sj), plinth);
            fRough = mix(fRough, 0.6, plinth);
            // the frieze: a band of lapis glaze with golden rosettes between two gold lines
            float top0 = tall - 3.3, top1 = tall - 0.75;
            float band = smoothstep(top0 - 0.03, top0 + 0.03, y) * (1.0 - smoothstep(top1 - 0.03, top1 + 0.03, y));
            float rim = (smoothstep(top0 - 0.32, top0 - 0.26, y) - smoothstep(top0 - 0.04, top0 + 0.02, y))
                      + (smoothstep(top1 - 0.02, top1 + 0.04, y) - smoothstep(top1 + 0.26, top1 + 0.32, y));
            float tile = max(sLine(x / 0.6, 0.05, px.x / 0.6), sLine((y - top0) / 0.42, 0.06, px.y / 0.42)) * (1.0 - far);
            vec3 lapis = uGlaze * (0.85 + 0.3 * mix(sH(floor(vec2(x / 0.6, (y - top0) / 0.42))), 0.5, far)) * (1.0 - 0.35 * tile);
            // rosettes: eight petals round a golden heart
            float mid = (top0 + top1) * 0.5, rp = 2.3;
            vec2 rc = vec2((fract(x / rp + 0.5) - 0.5) * rp, y - mid);
            float rr = length(rc), ra = atan(rc.y, rc.x + 1e-5);
            float petal = 0.62 + 0.3 * cos(ra * 8.0);
            float rose = clamp((petal * 0.82 - rr) / max(px.x, 1e-3) + 0.5, 0.0, 1.0);
            float ring = clamp((0.95 - rr) / max(px.x, 1e-3) + 0.5, 0.0, 1.0) * (1.0 - clamp((0.85 - rr) / max(px.x, 1e-3) + 0.5, 0.0, 1.0));
            float gold = max(max(rose, ring), clamp(rim, 0.0, 1.0)) * mix(1.0, 0.7, far);
            vec3 frieze = mix(lapis, uGold, max(rose, ring) * mix(1.0, 0.7, far));
            col = mix(col, frieze, band);
            col = mix(col, uGold, clamp(rim, 0.0, 1.0));
            float shine = max(band, clamp(rim, 0.0, 1.0));
            fRough = mix(fRough, 0.22, shine); fMetal = mix(fMetal, 0.75, gold * shine);
            fGlow += uGold * gold * shine * (0.05 + 1.25 * uLamps + 0.6 * uHoly);
            fGlow += uGlaze * band * (1.0 - gold) * (0.02 + 0.25 * uLamps);
            // soft floodlight washing up the walls after dusk, warmer near the ground
            fGlow += vec3(1.0, 0.76, 0.46) * uBrick * (1.0 - 0.6 * smoothstep(0.0, tall, y)) * (0.34 + 0.16 * uHoly) * uLamps * (1.0 - inNiche * 0.6);
            if (vRoof > 0.5) { // the terrace floor: big pale paving stones
              vec2 s = vAt.xz / 3.0, sf = fract(s);
              float f2 = smoothstep(0.12, 0.6, length(fwidth(vAt.xz)));
              col = uPlinth * (0.7 + 0.14 * mix(sH(floor(s)), 0.5, f2)) * (1.0 - 0.25 * (1.0 - f2) * step(min(sf.x, sf.y), 0.025));
              fRough = 0.8; fMetal = 0.0; fGlow = vec3(0.0);
            }
            diffuseColor.rgb = col;
          }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = fGlow;')
        .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(1.9));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'sacred-wall';
    return m;
  });
}
