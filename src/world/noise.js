// Small seeded 3D value-noise toolkit used by the procedural planet textures.
const perm = new Uint8Array(512);
(function init() {
  let s = 1337;
  const p = [...Array(256).keys()];
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
})();

const h3 = (x, y, z) => perm[perm[perm[x & 255] + (y & 255)] + (z & 255)] / 255;

export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  const a = h3(xi, yi, zi), b = h3(xi + 1, yi, zi);
  const c = h3(xi, yi + 1, zi), d = h3(xi + 1, yi + 1, zi);
  const e = h3(xi, yi, zi + 1), f = h3(xi + 1, yi, zi + 1);
  const g = h3(xi, yi + 1, zi + 1), h = h3(xi + 1, yi + 1, zi + 1);
  const x1 = a + (b - a) * u, x2 = c + (d - c) * u;
  const x3 = e + (f - e) * u, x4 = g + (h - g) * u;
  const y1 = x1 + (x2 - x1) * v, y2 = x3 + (x4 - x3) * v;
  return y1 + (y2 - y1) * w;
}

export function fbm(x, y, z, oct = 5) {
  let amp = 0.5, f = 1, sum = 0, tot = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise3(x * f, y * f, z * f);
    tot += amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return sum / tot;
}

// Impact craters on a sphere: negative inside the bowl, slightly positive on the rim.
export function craters(x, y, z, scale, prob, rmin, rmax) {
  const px = x * scale, py = y * scale, pz = z * scale;
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
  let h = 0;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cx = ix + dx, cy = iy + dy, cz = iz + dz;
        if (h3(cx, cy, cz) > prob) continue;
        const fx = cx + h3(cx + 101, cy, cz);
        const fy = cy + h3(cx, cy + 57, cz + 13);
        const fz = cz + h3(cx + 29, cy + 7, cz + 191);
        const r = rmin + (rmax - rmin) * h3(cx + 7, cy + 91, cz + 33);
        const ddx = px - fx, ddy = py - fy, ddz = pz - fz;
        const t = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) / r;
        if (t < 1) h -= (1 - t * t) * 0.9;
        else if (t < 1.35) h += 0.3 * (1 - (t - 1) / 0.35);
      }
    }
  }
  return h;
}
