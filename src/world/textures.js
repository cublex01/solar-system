// Procedural textures: every planet surface, rings, the sun glow and the Milky Way are painted in code.
import * as THREE from 'three';
import { noise3, fbm, craters } from './noise.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (o, c1, c2, t) => {
  o[0] = c1[0] + (c2[0] - c1[0]) * t;
  o[1] = c1[1] + (c2[1] - c1[1]) * t;
  o[2] = c1[2] + (c2[2] - c1[2]) * t;
};
function grad(o, stops, t) {
  if (t <= stops[0][0]) return mix(o, stops[0][1], stops[0][1], 0);
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const a = stops[i - 1], b = stops[i];
      return mix(o, a[1], b[1], (t - a[0]) / (b[0] - a[0]));
    }
  }
  const l = stops[stops.length - 1][1];
  mix(o, l, l, 0);
}
const wrapPi = (a) => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const tick = () => new Promise((r) => setTimeout(r, 0));

const asTexture = (canvas, srgb) => {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

async function makeTex(w, h, fn, opt = {}) {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    return { c, ctx, img, d: img.data };
  };
  const col = mk();
  const bump = opt.bump ? mk() : null;
  const lights = opt.lights ? mk() : null;
  const o = [0, 0, 0, 1, 0];
  for (let y = 0; y < h; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < w; x++) {
      const lon = ((x + 0.5) / w) * Math.PI * 2;
      o[4] = 0;
      fn(cl * Math.cos(lon), sl, cl * Math.sin(lon), lat, lon, o);
      const i = (y * w + x) * 4;
      col.d[i] = o[0] * 255;
      col.d[i + 1] = o[1] * 255;
      col.d[i + 2] = o[2] * 255;
      col.d[i + 3] = opt.alpha ? o[3] * 255 : 255;
      if (bump) {
        const v = o[3] * 255;
        bump.d[i] = bump.d[i + 1] = bump.d[i + 2] = v;
        bump.d[i + 3] = 255;
      }
      if (lights) {
        const lt = opt.lightTint || [1, 0.8, 0.51];
        lights.d[i] = o[4] * 255 * lt[0];
        lights.d[i + 1] = o[4] * 255 * lt[1];
        lights.d[i + 2] = o[4] * 255 * lt[2];
        lights.d[i + 3] = 255;
      }
    }
    if ((y & 15) === 15) await tick();
  }
  col.ctx.putImageData(col.img, 0, 0);
  const res = { map: asTexture(col.c, true) };
  if (bump) {
    bump.ctx.putImageData(bump.img, 0, 0);
    res.bump = asTexture(bump.c, false);
  }
  if (lights) {
    lights.ctx.putImageData(lights.img, 0, 0);
    res.lights = asTexture(lights.c, true);
  }
  return res;
}

// ---------- surface generators ----------
function rocky({ c1, c2, seed = 0, cs = 6, cp = 0.4, cr = 1, contrast = 1 }) {
  return (x, y, z, lat, lon, o) => {
    const n = fbm(x * 2.6 + seed, y * 2.6 + seed * 0.6, z * 2.6 + seed * 1.4, 5);
    const c = craters(x, y, z, cs, cp, 0.18, 0.44) + 0.7 * craters(x + 1.7, y - 0.9, z + 0.4, cs * 2.4, cp, 0.18, 0.44);
    const t = clamp((n - 0.5) * contrast * 1.6 + 0.5 + c * 0.22 * cr);
    mix(o, c1, c2, t);
    const rim = Math.max(0, c) * 0.35;
    o[0] += rim; o[1] += rim; o[2] += rim;
    o[3] = clamp(0.5 + c * 0.45 * cr + (n - 0.5) * 0.5);
  };
}

const GEN = {
  sun(x, y, z, lat, lon, o) {
    const wx = fbm(x * 2 + 3, y * 2, z * 2, 3);
    const wy = fbm(x * 2, y * 2 + 7, z * 2, 3);
    const wz = fbm(x * 2, y * 2, z * 2 + 11, 3);
    const n = fbm(x * 5 + wx * 2, y * 5 + wy * 2, z * 5 + wz * 2, 5);
    const g = fbm(x * 22, y * 22, z * 22, 2);
    const t = clamp(n * 1.25 + (g - 0.5) * 0.4 - 0.12);
    grad(o, [[0, [0.7, 0.14, 0.0]], [0.45, [1, 0.42, 0.03]], [0.72, [1, 0.7, 0.16]], [1, [1, 0.95, 0.62]]], t);
    const sp = sstep(0.74, 0.8, fbm(x * 5 + 20, y * 5, z * 5, 3)) * (Math.abs(lat) < 0.5 ? 1 : 0);
    const k = 1 - 0.5 * sp;
    o[0] *= k; o[1] *= k; o[2] *= k;
  },

  venus(x, y, z, lat, lon, o) {
    const w = fbm(x * 2, y * 2, z * 2, 3);
    const t = fbm(x * 1.5 + w * 1.8, y * 5 + w, z * 1.5 + w * 1.8, 5);
    grad(o, [[0, [0.6, 0.42, 0.22]], [0.5, [0.86, 0.68, 0.4]], [1, [0.98, 0.9, 0.68]]], clamp((t - 0.25) * 1.9));
  },

  earth(x, y, z, lat, lon, o) {
    const el = fbm(x * 1.7 + 4, y * 1.7, z * 1.7, 6);
    const ridge = fbm(x * 6, y * 6 + 2, z * 6, 4);
    const moist = fbm(x * 3 + 9, y * 3, z * 3, 4);
    const al = Math.abs(lat) / (Math.PI / 2);
    const sea = 0.565;
    let h;
    if (el < sea) {
      const d = clamp((sea - el) / 0.22);
      grad(o, [[0, [0.1, 0.4, 0.62]], [0.25, [0.04, 0.24, 0.5]], [1, [0.01, 0.07, 0.26]]], d);
      h = 0.3 * (1 - d);
    } else {
      const e = clamp((el - sea) / 0.25);
      const desert = sstep(0.5, 0.38, moist) * (1 - sstep(0.3, 0.55, al)) * 0.85;
      const green = [0.12 + 0.12 * (1 - moist), 0.33 - 0.05 * e, 0.1];
      mix(o, green, [0.78, 0.66, 0.4], desert);
      mix(o, o.slice(0, 3), [0.45, 0.4, 0.34], sstep(0.5, 0.9, e + (ridge - 0.5) * 0.4));
      h = 0.45 + e * 0.5 + (ridge - 0.5) * 0.2;
      if (e > 0.55) mix(o, o.slice(0, 3), [0.95, 0.95, 0.97], sstep(0.6, 0.9, e));
      // city lights
      const pop = sstep(0.5, 0.65, fbm(x * 4 + 3, y * 4, z * 4, 3)) * (1 - sstep(0.6, 0.85, al));
      o[4] = pop * sstep(0.58, 0.72, fbm(x * 45, y * 45, z * 45, 2)) * (1 - desert * 0.7);
    }
    const ice = sstep(0.8, 0.88, al + (fbm(x * 7, y * 7, z * 7, 3) - 0.5) * 0.12);
    if (ice > 0) {
      mix(o, o.slice(0, 3), [0.94, 0.97, 1], ice);
      h = 0.6 * ice + h * (1 - ice);
      o[4] *= 1 - ice;
    }
    o[3] = h;
  },

  earthClouds(x, y, z, lat, lon, o) {
    const w = fbm(x * 2, y * 2, z * 2, 3);
    const n = fbm(x * 3.2 + w, y * 4.5 + w, z * 3.2 + w, 5);
    o[0] = o[1] = o[2] = 1;
    o[3] = sstep(0.5, 0.74, n) * 0.92;
  },

  mars(x, y, z, lat, lon, o) {
    const n = fbm(x * 2.5 + 9, y * 2.5, z * 2.5, 6);
    const cr = craters(x, y, z, 7, 0.3, 0.15, 0.4);
    mix(o, [0.7, 0.34, 0.18], [0.85, 0.56, 0.34], clamp((n - 0.3) * 1.6 + cr * 0.15));
    const dark = sstep(0.52, 0.64, fbm(x * 2 + 40, y * 2, z * 2, 4));
    mix(o, o.slice(0, 3), [0.3, 0.18, 0.15], dark * 0.8);
    const cap = sstep(0.8, 0.88, Math.abs(lat) / (Math.PI / 2) + (fbm(x * 8, y * 8, z * 8, 3) - 0.5) * 0.1);
    mix(o, o.slice(0, 3), [0.97, 0.97, 0.98], cap);
    o[3] = clamp(0.5 + cr * 0.4 + (n - 0.5) * 0.7);
  },

  jupiter(x, y, z, lat, lon, o) {
    const warp = fbm(x * 3, y * 3 + 1, z * 3, 4) - 0.5;
    const turb = fbm(x * 6, y * 22, z * 6, 4);
    const l = lat + warp * 0.2;
    const t = clamp(0.5 + 0.28 * Math.sin(l * 17) + (turb - 0.5) * 0.7);
    grad(o, [[0, [0.36, 0.21, 0.14]], [0.25, [0.62, 0.38, 0.24]], [0.5, [0.86, 0.71, 0.53]], [0.75, [0.94, 0.87, 0.75]], [1, [0.98, 0.95, 0.9]]], t);
    const dl = wrapPi(lon - 4.2);
    const ex = (dl * Math.cos(lat)) / 0.22, ey = (lat + 0.4) / 0.09;
    const r2 = ex * ex + ey * ey;
    if (r2 < 1.7) {
      const sw = 0.5 + 0.5 * Math.sin(Math.atan2(ey, ex) * 2 + r2 * 5);
      mix(o, o.slice(0, 3), [0.72 + 0.1 * sw, 0.28, 0.17], sstep(1.7, 0.6, r2));
    }
  },

  saturn(x, y, z, lat, lon, o) {
    const warp = fbm(x * 3, y * 3 + 1, z * 3, 3) - 0.5;
    const turb = fbm(x * 5, y * 26, z * 5, 3);
    const t = clamp(0.5 + 0.2 * Math.sin((lat + warp * 0.1) * 26) + (turb - 0.5) * 0.4);
    grad(o, [[0, [0.66, 0.55, 0.38]], [0.5, [0.84, 0.74, 0.54]], [1, [0.94, 0.88, 0.7]]], t);
  },

  uranus(x, y, z, lat, lon, o) {
    const t = clamp(0.5 + 0.12 * Math.sin(lat * 22) + (fbm(x * 3, y * 12, z * 3, 3) - 0.5) * 0.35);
    grad(o, [[0, [0.52, 0.78, 0.84]], [1, [0.72, 0.92, 0.92]]], t);
  },

  neptune(x, y, z, lat, lon, o) {
    const warp = fbm(x * 2, y * 2, z * 2, 3) - 0.5;
    const t = clamp(0.5 + 0.2 * Math.sin((lat + warp * 0.2) * 20) + (fbm(x * 3, y * 12, z * 3, 3) - 0.5) * 0.5);
    grad(o, [[0, [0.08, 0.17, 0.62]], [0.6, [0.17, 0.34, 0.86]], [1, [0.3, 0.5, 0.96]]], t);
    mix(o, o.slice(0, 3), [0.85, 0.92, 1], sstep(0.68, 0.82, fbm(x * 4, y * 16, z * 4, 4)) * 0.5);
    const dl = wrapPi(lon - 2.0);
    const ex = (dl * Math.cos(lat)) / 0.3, ey = (lat + 0.35) / 0.14;
    const r2 = ex * ex + ey * ey;
    if (r2 < 1) mix(o, o.slice(0, 3), [0.03, 0.07, 0.35], sstep(1, 0.3, r2) * 0.85);
  },

  pluto(x, y, z, lat, lon, o) {
    const n = fbm(x * 2.4 + 5, y * 2.4, z * 2.4, 5);
    const cr = craters(x, y, z, 6, 0.25, 0.15, 0.4);
    mix(o, [0.5, 0.33, 0.24], [0.9, 0.82, 0.7], sstep(0.42, 0.62, n));
    // bright "heart" plain
    const dl = wrapPi(lon - 3.2);
    const hx = dl / 0.5, hy = (lat - 0.1) / 0.35;
    mix(o, o.slice(0, 3), [0.95, 0.9, 0.82], sstep(1, 0.4, hx * hx + hy * hy) * 0.8);
    o[3] = clamp(0.5 + cr * 0.3 + (n - 0.5) * 0.5);
  },

  io(x, y, z, lat, lon, o) {
    const n = fbm(x * 3 + 2, y * 3, z * 3, 5);
    mix(o, [0.92, 0.82, 0.3], [0.88, 0.5, 0.16], sstep(0.4, 0.65, n));
    const spots = sstep(0.62, 0.7, fbm(x * 8 + 11, y * 8, z * 8, 3));
    mix(o, o.slice(0, 3), [0.18, 0.13, 0.1], spots * 0.85);
    o[3] = 0.5;
  },

  europa(x, y, z, lat, lon, o) {
    const n = fbm(x * 3, y * 3, z * 3, 4);
    mix(o, [0.82, 0.8, 0.74], [0.95, 0.93, 0.88], n);
    const crack = 1 - sstep(0, 0.035, Math.abs(fbm(x * 5 + 1, y * 5, z * 5, 3) - 0.5));
    const crack2 = 1 - sstep(0, 0.03, Math.abs(fbm(x * 9 + 6, y * 9, z * 9, 3) - 0.5));
    mix(o, o.slice(0, 3), [0.55, 0.36, 0.25], Math.max(crack, crack2 * 0.7) * 0.8);
    o[3] = 0.5;
  },

  titan(x, y, z, lat, lon, o) {
    const n = fbm(x * 2 + 4, y * 4, z * 2, 4);
    mix(o, [0.78, 0.5, 0.17], [0.94, 0.75, 0.38], n);
    o[3] = 0.5;
  },

  triton(x, y, z, lat, lon, o) {
    const n = fbm(x * 3, y * 3, z * 3, 5);
    mix(o, [0.82, 0.72, 0.7], [0.95, 0.9, 0.88], n);
    mix(o, o.slice(0, 3), [0.35, 0.25, 0.25], sstep(0.62, 0.7, fbm(x * 12, y * 12, z * 12, 2)) * 0.5);
    o[3] = clamp(0.5 + (n - 0.5) * 0.4);
  },

  haumea(x, y, z, lat, lon, o) {
    const n = fbm(x * 3, y * 3, z * 3, 4);
    mix(o, [0.82, 0.83, 0.86], [0.97, 0.97, 0.98], n);
    mix(o, o.slice(0, 3), [0.62, 0.3, 0.26], sstep(0.66, 0.74, fbm(x * 5 + 3, y * 5, z * 5, 3)) * 0.7);
    o[3] = 0.5;
  },

  stripe(x, y, z, lat, lon, o) {
    const n = fbm(x * 2.6, y * 2.6, z * 2.6, 5);
    const c = craters(x, y, z, 6, 0.4, 0.18, 0.44);
    const half = sstep(-0.3, 0.3, Math.sin(lon - 0.4));
    mix(o, [0.78, 0.76, 0.72], [0.12, 0.1, 0.09], half);
    const k = 1 + c * 0.15 + (n - 0.5) * 0.3;
    o[0] *= k; o[1] *= k; o[2] *= k;
    o[3] = clamp(0.5 + c * 0.4);
  },

  // ----- the imaginary Nibiru system -----
  nubStar(x, y, z, lat, lon, o) {
    const wx = fbm(x * 2 + 3, y * 2, z * 2, 3);
    const wy = fbm(x * 2, y * 2 + 7, z * 2, 3);
    const wz = fbm(x * 2, y * 2, z * 2 + 11, 3);
    const n = fbm(x * 5 + wx * 2, y * 5 + wy * 2, z * 5 + wz * 2, 5);
    const g = fbm(x * 22, y * 22, z * 22, 2);
    const t = clamp(n * 1.25 + (g - 0.5) * 0.4 - 0.12);
    grad(o, [[0, [0.5, 0.05, 0.03]], [0.45, [0.92, 0.28, 0.1]], [0.72, [1, 0.56, 0.28]], [1, [1, 0.8, 0.6]]], t);
    const sp = sstep(0.72, 0.78, fbm(x * 4 + 30, y * 4, z * 4, 3)) * (Math.abs(lat) < 0.6 ? 1 : 0);
    const k = 1 - 0.5 * sp;
    o[0] *= k; o[1] *= k; o[2] *= k;
  },

  nubLava(x, y, z, lat, lon, o) {
    const n = fbm(x * 2.2 + 1, y * 2.2, z * 2.2, 5);
    const crack = 1 - sstep(0, 0.05, Math.abs(fbm(x * 3.4 + 7, y * 3.4, z * 3.4, 4) - 0.5));
    const crack2 = 1 - sstep(0, 0.04, Math.abs(fbm(x * 7 + 2, y * 7, z * 7, 3) - 0.5));
    const c = clamp(Math.max(crack, crack2 * 0.7));
    mix(o, [0.05, 0.035, 0.04], [0.2, 0.14, 0.13], n);
    mix(o, o.slice(0, 3), [1, 0.42 + 0.2 * n, 0.08], c);
    o[3] = clamp(0.5 + (n - 0.5) * 0.6 - c * 0.2);
    o[4] = c; // glows by itself
  },

  nubOcean(x, y, z, lat, lon, o) {
    const el = fbm(x * 1.8 + 13, y * 1.8, z * 1.8, 6);
    const al = Math.abs(lat) / (Math.PI / 2);
    const sea = 0.56;
    let h;
    if (el < sea) {
      const d = clamp((sea - el) / 0.2);
      grad(o, [[0, [0.1, 0.58, 0.72]], [0.25, [0.1, 0.26, 0.68]], [1, [0.04, 0.02, 0.28]]], d);
      h = 0.3 * (1 - d);
      // glowing coral reefs along the shallow coasts
      const reef = sstep(0.55, 0.62, fbm(x * 26, y * 26, z * 26, 2)) * sstep(0.45, 0.8, 1 - d);
      o[4] = reef;
    } else {
      const e = clamp((el - sea) / 0.22);
      mix(o, [0.62, 0.44, 0.78], [0.92, 0.8, 0.96], e);
      h = 0.45 + e * 0.5;
      // the Nibirans' bright cities on the land
      const pop = sstep(0.5, 0.66, fbm(x * 5 + 3, y * 5, z * 5, 3)) * (1 - sstep(0.62, 0.86, al));
      o[4] = pop * sstep(0.56, 0.7, fbm(x * 44, y * 44, z * 44, 2));
    }
    const ice = sstep(0.8, 0.88, al + (fbm(x * 7, y * 7, z * 7, 3) - 0.5) * 0.12);
    if (ice > 0) { mix(o, o.slice(0, 3), [0.9, 0.95, 1], ice); o[4] *= 1 - ice; h = 0.6; }
    o[3] = h;
  },

  nubDesert(x, y, z, lat, lon, o) {
    const n = fbm(x * 2.2 + 5, y * 3, z * 2.2, 6);
    const dunes = 0.5 + 0.5 * Math.sin(x * 9 + z * 6 + n * 7);
    const t = clamp(n * 0.9 + dunes * 0.22);
    grad(o, [[0, [0.5, 0.28, 0.14]], [0.5, [0.82, 0.58, 0.34]], [1, [0.96, 0.82, 0.58]]], t);
    const cap = sstep(0.82, 0.9, Math.abs(lat) / (Math.PI / 2) + (fbm(x * 8, y * 8, z * 8, 3) - 0.5) * 0.1);
    mix(o, o.slice(0, 3), [0.82, 0.92, 1], cap);
    o[3] = t;
  },

  nubGas(x, y, z, lat, lon, o) {
    const warp = fbm(x * 3, y * 3 + 1, z * 3, 4) - 0.5;
    const turb = fbm(x * 6, y * 20, z * 6, 4);
    const t = clamp(0.5 + 0.28 * Math.sin((lat + warp * 0.2) * 15) + (turb - 0.5) * 0.7);
    grad(o, [[0, [0.04, 0.22, 0.3]], [0.3, [0.1, 0.52, 0.54]], [0.6, [0.38, 0.86, 0.78]], [1, [0.85, 0.98, 0.9]]], t);
    // the "Green Eye" storm
    const dl = wrapPi(lon - 2.6);
    const ex = (dl * Math.cos(lat)) / 0.3, ey = (lat + 0.32) / 0.13;
    const r2 = ex * ex + ey * ey;
    if (r2 < 1.5) mix(o, o.slice(0, 3), [0.5 + 0.3 * Math.sin(r2 * 6), 1, 0.55], sstep(1.5, 0.4, r2) * 0.85);
  },
};

const RK = {
  nubDark: rocky({ c1: [0.1, 0.08, 0.14], c2: [0.42, 0.36, 0.5], seed: 61, cs: 6, cp: 0.5 }),
  nubMoon: rocky({ c1: [0.5, 0.58, 0.78], c2: [0.92, 0.95, 1], seed: 51, cs: 5, cp: 0.3, contrast: 0.9 }),
  nubMoon2: rocky({ c1: [0.28, 0.14, 0.11], c2: [0.74, 0.46, 0.36], seed: 57, cs: 6, cp: 0.45 }),
  mercury: rocky({ c1: [0.3, 0.28, 0.27], c2: [0.7, 0.65, 0.6], seed: 3, cs: 6, cp: 0.45, contrast: 1.2 }),
  moon: rocky({ c1: [0.34, 0.34, 0.34], c2: [0.8, 0.79, 0.77], seed: 8, cs: 6, cp: 0.4, contrast: 1.2 }),
  ceres: rocky({ c1: [0.26, 0.25, 0.24], c2: [0.58, 0.56, 0.52], seed: 5, cs: 7, cp: 0.5 }),
  ganymede: rocky({ c1: [0.3, 0.26, 0.23], c2: [0.7, 0.66, 0.6], seed: 12, cs: 5, cp: 0.4, contrast: 1.4 }),
  callisto: rocky({ c1: [0.16, 0.14, 0.12], c2: [0.46, 0.42, 0.37], seed: 17, cs: 8, cp: 0.65 }),
  rhea: rocky({ c1: [0.5, 0.5, 0.5], c2: [0.9, 0.9, 0.88], seed: 21, cs: 7, cp: 0.55 }),
  charon: rocky({ c1: [0.38, 0.37, 0.37], c2: [0.7, 0.68, 0.66], seed: 25, cs: 6, cp: 0.4 }),
  rockmoon: rocky({ c1: [0.25, 0.23, 0.21], c2: [0.55, 0.5, 0.45], seed: 31, cs: 4, cp: 0.5, contrast: 1.5 }),
  makemake: rocky({ c1: [0.5, 0.28, 0.2], c2: [0.82, 0.55, 0.4], seed: 35, cs: 4, cp: 0.2 }),
  eris: rocky({ c1: [0.8, 0.8, 0.78], c2: [0.97, 0.97, 0.96], seed: 41, cs: 4, cp: 0.2, contrast: 0.6 }),
};

// key, width, height, generator, options
const JOBS = [
  ['sun', 1024, 512, GEN.sun, {}, 'Igniting the Sun'],
  ['mercury', 512, 256, RK.mercury, { bump: true }, 'Cratering Mercury'],
  ['venus', 512, 256, GEN.venus, {}, 'Brewing Venus’s clouds'],
  ['earth', 1024, 512, GEN.earth, { bump: true, lights: true }, 'Raising continents on Earth'],
  ['earthClouds', 1024, 512, GEN.earthClouds, { alpha: true }, 'Drifting clouds across Earth'],
  ['moon', 512, 256, RK.moon, { bump: true }, 'Shaping the Moon'],
  ['mars', 512, 256, GEN.mars, { bump: true }, 'Dusting Mars'],
  ['jupiter', 1024, 512, GEN.jupiter, {}, 'Stirring Jupiter’s storms'],
  ['saturn', 1024, 512, GEN.saturn, {}, 'Banding Saturn'],
  ['uranus', 512, 256, GEN.uranus, {}, 'Chilling Uranus'],
  ['neptune', 512, 256, GEN.neptune, {}, 'Whipping up Neptune’s winds'],
  ['ceres', 512, 256, RK.ceres, { bump: true }, 'Pitting Ceres'],
  ['pluto', 512, 256, GEN.pluto, { bump: true }, 'Freezing Pluto'],
  ['haumea', 256, 128, GEN.haumea, {}, 'Spinning Haumea'],
  ['makemake', 256, 128, RK.makemake, { bump: true }, 'Tinting Makemake'],
  ['eris', 256, 128, RK.eris, { bump: true }, 'Icing Eris'],
  ['io', 512, 256, GEN.io, {}, 'Erupting Io'],
  ['europa', 512, 256, GEN.europa, {}, 'Cracking Europa'],
  ['ganymede', 512, 256, RK.ganymede, { bump: true }, 'Carving Ganymede'],
  ['callisto', 512, 256, RK.callisto, { bump: true }, 'Scarring Callisto'],
  ['titan', 512, 256, GEN.titan, {}, 'Hazing Titan'],
  ['triton', 256, 128, GEN.triton, { bump: true }, 'Freezing Triton'],
  ['rhea', 256, 128, RK.rhea, { bump: true }, 'Chilling Rhea'],
  ['iapetus', 256, 128, GEN.stripe, { bump: true }, 'Painting Iapetus'],
  ['charon', 256, 128, RK.charon, { bump: true }, 'Cooling Charon'],
  ['rockmoon', 256, 128, RK.rockmoon, { bump: true }, 'Chipping small moons'],
  ['sky', 1024, 512, skyGen, {}, 'Scattering the Milky Way'],
  ['nubStar', 1024, 512, GEN.nubStar, {}, 'Kindling Nibiru Prime'],
  ['nubLava', 512, 256, GEN.nubLava, { lights: true, lightTint: [1, 0.55, 0.18] }, 'Melting Embera'],
  ['nubOcean', 1024, 512, GEN.nubOcean, { lights: true, lightTint: [0.4, 0.95, 1] }, 'Flooding Nibiru with violet seas'],
  ['nubDesert', 512, 256, GEN.nubDesert, {}, 'Dusting Ossa'],
  ['nubGas', 1024, 512, GEN.nubGas, {}, 'Swirling Titanos'],
  ['nubDark', 256, 128, RK.nubDark, { bump: true }, 'Freezing Cinder'],
  ['nubMoon', 256, 128, RK.nubMoon, { bump: true }, 'Shaping Lumen and Gala'],
  ['nubMoon2', 256, 128, RK.nubMoon2, { bump: true }, 'Rusting Vesper and Murk'],
  ['nubSky', 1024, 512, nubSkyGen, {}, 'Painting the Nibiru sky'],
];

// the Nibiru sky: a teal and violet nebula band, a different part of the galaxy
function nubSkyGen(x, y, z, lat, lon, o) {
  const band = Math.exp(-Math.pow((lat - 0.1 * Math.sin(lon * 2)) / 0.26, 2));
  const n = fbm(x * 3 + 8, y * 3, z * 3 + 4, 5);
  const dust = fbm(x * 8, y * 12 + 9, z * 8, 4);
  const haze = fbm(x * 2 + 40, y * 2, z * 2, 4);
  const v = band * (0.35 + 1.0 * n) * (1 - 0.7 * sstep(0.52, 0.7, dust) * band) + 0.1 * sstep(0.45, 0.75, haze);
  mix(o, [0.15, 0.7, 0.8], [0.7, 0.35, 0.9], clamp(n * 1.2 + haze * 0.4));
  o[0] *= v * 0.6; o[1] *= v * 0.6; o[2] *= v * 0.6;
}

function skyGen(x, y, z, lat, lon, o) {
  const band = Math.exp(-Math.pow(lat / 0.2, 2));
  const n = fbm(x * 3, y * 3 + 2, z * 3, 5);
  const dust = fbm(x * 7 + 5, y * 14, z * 7, 4);
  const haze = fbm(x * 2 + 30, y * 2, z * 2, 4);
  let v = band * (0.3 + 0.9 * n) * (1 - 0.75 * sstep(0.5, 0.68, dust) * band) + 0.07 * sstep(0.45, 0.75, haze);
  const core = Math.exp(-Math.pow(wrapPi(lon - 1) / 0.9, 2)) * band;
  mix(o, [0.3, 0.38, 0.65], [0.95, 0.68, 0.5], clamp(core * 1.3 + n * 0.3));
  o[0] *= v * 0.55; o[1] *= v * 0.55; o[2] *= v * 0.55;
}

// ---------- photo-real maps (optional: any missing file falls back to the painted texture) ----------
// Maps by Solar System Scope (solarsystemscope.com/textures), CC BY 4.0, derived from NASA data.
const PHOTO = {
  sun: 'sun.jpg', mercury: 'mercury.jpg', venus: 'venus.jpg', moon: 'moon.jpg', mars: 'mars.jpg',
  jupiter: 'jupiter.jpg', saturn: 'saturn.jpg', uranus: 'uranus.jpg', neptune: 'neptune.jpg',
  pluto: 'pluto.jpg', // NASA New Horizons colour mosaic (public domain); the south, never seen by the probe, is filled in smoothly
};
const PHOTO_LABEL = {
  sun: 'the Sun', mercury: 'Mercury', venus: 'Venus', moon: 'the Moon', mars: 'Mars', jupiter: 'Jupiter',
  saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune', pluto: 'Pluto', earth: 'Earth', earthClouds: 'Earth’s clouds',
};
const BUMPY = new Set(['mercury', 'moon', 'mars']);
const loadImage = (url) => new Promise((res) => {
  const img = new Image();
  img.onload = () => res(img);
  img.onerror = () => res(null);
  img.src = url;
});
async function photoTexture(file, srgb = true) {
  const img = await loadImage('textures/' + file);
  if (!img) return null;
  const t = new THREE.Texture(img);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
// ocean = shiny, land = rough, derived from the colours of the day map
function oceanRoughness(img) {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const r = d.data[i], g = d.data[i + 1], b = d.data[i + 2];
    const ocean = b > r * 1.25 && b > g * 1.02 ? 1 : 0;
    const v = ocean ? 56 : 235;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
  }
  ctx.putImageData(d, 0, 0);
  ctx.filter = 'blur(2px)';
  ctx.drawImage(c, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// The ring map is a thin strip (2048 x 125): radial detail along x, with an alpha channel. Re-draw its middle rows
// onto a small canvas, keep the real transparency and tint it the colour of Saturn's rings.
function ringFromPhoto(img) {
  if (!img) return null;
  const w = 2048, h = 8;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const mid = Math.max(0, Math.floor(img.height / 2) - 2);
  ctx.drawImage(img, 0, mid, img.width, 4, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 765;
    const k = clamp(0.5 + lum * 2.0, 0, 1.15);
    d.data[i] = 222 * k;
    d.data[i + 1] = 196 * k;
    d.data[i + 2] = 156 * k;
  }
  ctx.putImageData(d, 0, 0);
  return asTexture(c, true);
}

export async function buildTextures(onProgress) {
  const out = {};
  for (let i = 0; i < JOBS.length; i++) {
    const [key, w, h, fn, opt, label] = JOBS[i];
    const photoName = PHOTO_LABEL[key];
    onProgress(i / JOBS.length, photoName ? `Loading ${photoName}` : label);
    await tick();
    let done = false;
    if (key === 'earth') {
      const [day, night] = await Promise.all([photoTexture('earth.jpg'), photoTexture('earth_night.jpg')]);
      if (day) {
        out.earth = { map: day, photo: true, lights: night, rough: oceanRoughness(day.image) };
        done = true;
      }
    } else if (key === 'earthClouds') {
      const c = await photoTexture('earth_clouds.jpg', false);
      if (c) {
        out.earthClouds = { alphaMap: c, photo: true };
        done = true;
      }
    } else if (PHOTO[key]) {
      const t = await photoTexture(PHOTO[key]);
      if (t) {
        out[key] = { map: t, photo: true, bump: BUMPY.has(key) ? t : null };
        done = true;
      }
    }
    if (!done) out[key] = await makeTex(w, h, fn, opt);
  }
  out.saturnRing = ringFromPhoto(await loadImage('textures/saturn_ring.png'));
  onProgress(1, 'Ready');
  return out;
}

// ---------- rings ----------
export function makeRingTexture(kind) {
  const w = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = 4;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, 4);
  for (let i = 0; i < w; i++) {
    const t = i / (w - 1);
    let a = 0, br = 1;
    const ripple = 0.72 + 0.28 * noise3(t * 150, 1.3, 0) + 0.12 * Math.sin(t * 700);
    if (kind === 'saturn' || kind === 'titanos') {
      const r = 1.24 + t * (2.32 - 1.24);
      const band = (a0, a1, v, feather = 0.015) => v * sstep(a0 - feather, a0 + feather, r) * (1 - sstep(a1 - feather, a1 + feather, r));
      a += band(1.24, 1.53, 0.2, 0.03);
      a += band(1.53, 1.95, 0.88, 0.02) * (0.85 + 0.15 * Math.sin(r * 90));
      a += band(1.95, 2.03, 0.07);
      a += band(2.03, 2.27, 0.62) * (1 - 0.85 * band(2.205, 2.222, 1, 0.004));
      a += band(2.285, 2.3, 0.35, 0.004);
      br = r < 1.53 ? 0.7 : r < 1.95 ? 1 : 0.88;
      a *= ripple;
    } else if (kind === 'jupiter') {
      // faint halo, main ring and the gossamer rings (r in planet radii: 1.28 .. 1.82)
      const r = 1.28 + t * 0.54;
      a = 0.035 * (1 - sstep(1.28, 1.7, r)) + 0.13 * sstep(1.68, 1.72, r) * (1 - sstep(1.79, 1.82, r));
      br = 0.55;
    } else {
      const r = 1.6 + t * 0.5;
      for (const [p, wd, v] of [[1.64, 0.008, 0.3], [1.72, 0.01, 0.35], [1.8, 0.008, 0.3], [1.88, 0.01, 0.4], [1.94, 0.008, 0.35], [2.0, 0.018, 0.55]]) {
        a += v * Math.exp(-Math.pow((r - p) / wd, 2));
      }
      br = 0.85;
    }
    for (let j = 0; j < 4; j++) {
      const k = (j * w + i) * 4;
      const tint = kind === 'titanos' ? [165, 232, 224] : [215, 195, 160];
      img.data[k] = tint[0] * br;
      img.data[k + 1] = tint[1] * br;
      img.data[k + 2] = tint[2] * br;
      img.data[k + 3] = clamp(a) * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return asTexture(c, true);
}

export function makeGlowTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [p, col] of stops) g.addColorStop(p, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
