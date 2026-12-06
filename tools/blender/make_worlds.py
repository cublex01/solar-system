# Bakes the surfaces of the rocky worlds of the Nibiru system as 2048 x 1024 maps: textures/nibiru/<id>_color.jpg and <id>_height.png
# (R = height, dithered so slopes stay smooth in 8 bits; B = dust in the air). The app lays them over its painted worlds when they exist
# (see upgradeWorlds in src/world/nibiruworlds.js) and keeps the painted ones when they do not.
#   blender --background --python tools/blender/make_worlds.py            (all worlds)
#   WORLDS=cinder,lumen blender --background --python tools/blender/make_worlds.py
# The ground is sculpted on the sphere itself (3D noise, so the map has no seam or pinched poles): layered craters of nine sizes with
# rims, terraces, central peaks and thrown-out rays, ridged mountains, old dark plains, cracks of ice, canyons and shield volcanoes.
import os, sys, math, time
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'textures', 'nibiru')
W, H = 2048, 1024
f32 = np.float32

def sphere():
    """the point on the globe under every pixel, laid out exactly as the app's map shaders do (v = 1 is north)"""
    phi = ((np.arange(W) + 0.5) / W * math.tau).astype(f32)[None, :]
    th = ((np.arange(H) + 0.5) / H * math.pi).astype(f32)[:, None]
    return (-np.cos(phi) * np.sin(th)).astype(f32), np.broadcast_to(np.cos(th), (H, W)).copy(), (np.sin(phi) * np.sin(th)).astype(f32)

def hsh(ix, iy, iz, s):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + iz.astype(np.int64) * 1442695041 + s * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n ^= n >> 16
    return (n & 0xFFFFFF).astype(f32) / f32(16777216.0)

def vnoise(x, y, z, s=0):
    ix, iy, iz = np.floor(x), np.floor(y), np.floor(z)
    fx, fy, fz = x - ix, y - iy, z - iz
    fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    def c(a, b, d): return hsh(ix + a, iy + b, iz + d, s)
    return ((c(0, 0, 0) * (1 - fx) + c(1, 0, 0) * fx) * (1 - fy) + (c(0, 1, 0) * (1 - fx) + c(1, 1, 0) * fx) * fy) * (1 - fz) + \
           ((c(0, 0, 1) * (1 - fx) + c(1, 0, 1) * fx) * (1 - fy) + (c(0, 1, 1) * (1 - fx) + c(1, 1, 1) * fx) * fy) * fz

def fbm(P, k, octaves=6, s=0, off=(0, 0, 0)):
    x, y, z = P[0] * k + off[0], P[1] * k + off[1], P[2] * k + off[2]
    tot, a, norm = 0, 0.5, 0
    for o in range(octaves):
        tot = tot + a * vnoise(x, y, z, s + o); norm += a
        x, y, z = x * 2.07 + 1.7, y * 2.07 + 9.2, z * 2.07 + 3.1; a *= 0.52
    return (tot / norm).astype(f32)

def ridged(P, k, octaves=5, s=0):
    return (1 - np.abs(fbm(P, k, octaves, s) * 2 - 1)) ** 2

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def craters(P, k, often, seed, big=1.0, peaks=True):
    """craters of one size on the sphere: height change, bright thrown-out rock, inside of the floor"""
    x, y, z = P[0] * k, P[1] * k, P[2] * k
    ix, iy, iz = np.floor(x - 0.5), np.floor(y - 0.5), np.floor(z - 0.5)
    ht = np.zeros_like(x); br = np.zeros_like(x); fl = np.zeros_like(x); warp = (vnoise(x * 7, y * 7, z * 7, seed + 5) - 0.5) * 0.22
    for q in range(8):
        cx, cy, cz = ix + (q & 1), iy + ((q >> 1) & 1), iz + (q >> 2)
        pick = hsh(cx, cy, cz, seed + 7), hsh(cx, cy, cz, seed + 8), hsh(cx, cy, cz, seed + 9)
        on = pick[0] < often
        vx, vy, vz = x - (cx + 0.25 + 0.5 * hsh(cx, cy, cz, seed + 1)), y - (cy + 0.25 + 0.5 * hsh(cx, cy, cz, seed + 2)), z - (cz + 0.25 + 0.5 * hsh(cx, cy, cz, seed + 3))
        size = (0.14 + 0.32 * pick[1] ** 2) * big
        d = np.sqrt(vx * vx + vy * vy + vz * vz) / size * (1 + warp)
        live = on & (d < 2.8)
        bowl = np.where(d < 1, (d * d - 1) * 0.75, 0)
        rim = np.exp(-(((d - 1.02) / 0.2) ** 2)) * 0.34
        spread = np.where(d > 1, np.exp(-(d - 1) * 2.6) * 0.13, 0)
        terrace = np.where((d < 1) & (d > 0.7), np.sin(d * 38) * 0.012, 0) * (pick[1] > 0.6)
        peak = np.exp(-((d / 0.14) ** 2)) * 0.34 * (pick[1] > 0.55) if peaks else 0
        ht += np.where(live, (bowl + rim + spread + terrace + peak) * size, 0)
        young = pick[2] > 0.84
        ray = sstep(0.5, 0.82, vnoise(vx / (np.abs(d) * size + 1e-4) * 8, vy / (np.abs(d) * size + 1e-4) * 8, vz / (np.abs(d) * size + 1e-4) * 8, seed + 11))
        br += np.where(live, young * (rim * 1.8 + ray * np.exp(-np.maximum(d - 1, 0) * 1.15) * (d > 0.9)) + rim * 0.35, 0)
        fl = np.maximum(fl, np.where(live, 1 - sstep(0.55, 0.9, d), 0))
    return ht, br, fl

def mix(a, b, t):
    t = t[..., None] if np.ndim(t) == 2 else t
    return a * (1 - t) + b * t

def rgb(*c): return np.array(c, f32)

# ---------------------------------------------------------------- rocky and icy worlds
def rocky(P, o):
    s = o['seed']; p = P
    bend = [fbm(P, 2.1, 4, s + 10 * i, (5.0 * i,) * 3) - 0.5 for i in range(3)]
    q = tuple(P[i] + bend[i] * 0.3 for i in range(3))
    tone = fbm(q, 3.1, 6, s + 30); grain = fbm(P, 46, 4, s + 40); fine = fbm(P, 180, 3, s + 45)
    col = mix(o['dark'], o['light'], sstep(0.25, 0.8, tone))
    sea = sstep(0.55, 0.62, fbm(q, 1.5, 5, s + 50)) * o.get('maria', 0.7)
    col = mix(col, o['dark'] * 0.72, sea)
    height = (tone - 0.5) * 0.14 + (grain - 0.5) * 0.045 + (fine - 0.5) * 0.02
    thrown = np.zeros_like(tone); inside = np.zeros_like(tone)
    quiet = 1 - sea * 0.65
    relief = np.zeros_like(tone)
    for n, (k, often, wgt) in enumerate(((3, 0.55, 0.55), (6, 0.7, 0.4), (12, 0.8, 0.28), (24, 0.85, 0.18), (48, 0.85, 0.1), (110, 0.8, 0.05), (260, 0.7, 0.025))):
        ht, br, fl = craters(P if n == 0 else q, k, min(1.0, often * o.get('pits', 1) * 1.15), s + 100 + n * 13, peaks=n < 4)
        height += ht * wgt * quiet; thrown += br * wgt * 0.9 * quiet; relief += ht * wgt * quiet; inside = np.maximum(inside, fl) if n < 4 else inside
    for n in range(o.get('ranges', 0)):   # ridged mountain belts
        belt = sstep(0.55, 0.75, fbm(P, 1.4, 4, s + 200 + n)); height += ridged(q, 5 + 3 * n, 5, s + 210 + n) * belt * 0.11
    col = mix(col, o['light'] * 1.25, np.clip(thrown, 0, 0.85))
    col = col * (1 - 0.2 * inside * quiet)[..., None]
    col = col * (1 + np.clip(relief * 2.4, -0.4, 0.5))[..., None]     # bowls dark, rims bright
    crack = np.zeros_like(tone)
    if o.get('lines'):   # long cracks with raised edges, stained along their sides
        for i in range(5):
            k = 2.2 + i * 1.9; path = np.abs(fbm(P, k, 4, s + 300 + i, (17.0 * i,) * 3) - 0.5); wide = 0.022 - i * 0.0032
            line = (1 - sstep(wide * 0.25, wide, path)) * sstep(0.35, 0.55, fbm(P, k * 0.6, 3, s + 320 + i))
            edge = (1 - sstep(wide, wide * 2.6, path)) - line
            crack = np.maximum(crack, line); height += (edge * 0.035 - line * 0.02) * o['lines']
        col = mix(col, o['line'], crack * o['lines'])
    if o.get('stripes'):   # warm furrows round the south pole, the sources of geysers
        cap = sstep(-0.7, -0.84, P[1]); fur = sstep(0.82, 0.98, np.abs(np.sin((P[0] + 0.25 * P[2] + bend[0] * 0.16) * 27))) * cap
        col = mix(col, rgb(0.2, 0.55, 0.66), fur); height -= fur * 0.05
    frost = np.clip(sstep(0.68, 0.92, np.abs(P[1]) + (tone - 0.5) * 0.45) + np.maximum(inside, 0) * sstep(0.45, 0.7, tone) * 0.5, 0, 1) * o.get('frosted', 0)
    col = mix(col, o['frost'][None, None, :] * (0.86 + 0.28 * grain)[..., None], frost)
    col = col * (0.82 + 0.36 * grain + (fine - 0.5) * 0.25)[..., None]
    return col, height, np.zeros_like(tone)

def desert(P, o):
    s = o['seed']; x, y, z = P; lat = np.abs(y); lon = np.arctan2(z, x)
    bend = [fbm(P, 1.8, 5, s + 10 * i, (5.0 * i,) * 3) - 0.5 for i in range(3)]
    q = tuple(P[i] + bend[i] * 0.45 for i in range(3))
    tone = fbm(q, 2.4, 7, s + 30); grain = fbm(P, 52, 4, s + 40); fine = fbm(P, 200, 3, s + 45)
    col = mix(rgb(0.74, 0.47, 0.27), rgb(0.87, 0.66, 0.42), sstep(0.38, 0.66, fbm(q, 5.5, 5, s + 50)))
    patchy = fbm(q, 9, 6, s + 60)
    dusky = sstep(0.45, 0.66, tone + (patchy - 0.5) * 0.42) * (1 - sstep(0.6, 0.85, lat))
    col = mix(col, mix(rgb(0.42, 0.23, 0.16), rgb(0.62, 0.4, 0.26), sstep(0.35, 0.68, patchy)), dusky * 0.9)
    col = col * (0.9 + 0.2 * fbm(q, 21, 4, s + 70))[..., None]
    # dunes: ripples stretched along the wind
    dunes = fbm((P[0] * 0.3, P[1] * 4.0, P[2] * 0.3), 30, 5, s + 80); col = col * (0.94 + 0.12 * dunes)[..., None]
    height = (tone - 0.5) * 0.22 + (grain - 0.5) * 0.05 + (fine - 0.5) * 0.02 + (dunes - 0.5) * 0.03
    thrown = 0; inside = 0
    for n, (k, often, wgt) in enumerate(((4, 0.42, 0.34), (11, 0.55, 0.18), (30, 0.6, 0.08), (90, 0.6, 0.04), (240, 0.5, 0.02))):
        ht, br, fl = craters(P if n == 0 else q, k, often, s + 100 + n * 13, peaks=n < 2)
        height += ht * wgt; thrown = thrown + br * wgt * 0.8; inside = np.maximum(inside, fl) if n < 2 else inside
    col = mix(col, rgb(0.93, 0.74, 0.52), np.clip(thrown, 0, 0.7))
    col = col * ((1 - 0.18 * inside) * (1 + np.clip(height * 0.8, -0.12, 0.12)))[..., None]
    # a canyon system a quarter of the way round the world, with side branches
    along = sstep(1.5, 0.9, np.abs(lon - 0.4))
    course = y + 0.1 - 0.08 * np.sin(lon * 2.3) - (fbm(P, 6, 4, s + 90) - 0.5) * 0.13
    main = (1 - sstep(0.008, 0.034, np.abs(course))) * along
    side = (1 - sstep(0.003, 0.016, np.abs(fbm(q, 11, 5, s + 95) - 0.5))) * (1 - sstep(0.03, 0.17, np.abs(course))) * along
    gorge = np.maximum(main, side * 0.75)
    col = mix(col, mix(rgb(0.34, 0.15, 0.1), rgb(0.62, 0.34, 0.2), vnoise(course * 340, lon * 7, 2.0 + 0 * course, s)), gorge)
    height -= gorge * 0.16
    for i, (at, size) in enumerate((((-0.82, 0.3, 0.48), 0.2), ((-0.92, 0.02, 0.2), 0.12), ((-0.78, -0.24, 0.55), 0.12), ((0.2, 0.52, -0.84), 0.12))):   # shield volcanoes
        a = np.array(at, f32); a /= np.linalg.norm(a)
        d = np.arccos(np.clip(x * a[0] + y * a[1] + z * a[2], -1, 1)) / size * (1 + 0.2 * (fbm(P, 22, 3, s + 99 + i) - 0.5))
        hill = sstep(1.25, 0.15, d) * (d < 1.4); pit = sstep(0.17, 0.11, d) * (d < 1.4)
        height += hill * size * 1.5 - pit * 0.08
        col = mix(col, rgb(0.57, 0.31, 0.2) * (0.85 + 0.3 * fbm(P, 40, 3, s + 98))[..., None], hill * 0.75); col = mix(col, rgb(0.31, 0.17, 0.12), pit)
    cap = sstep(0.865, 0.9, lat + (fbm(P, 8, 5, s + 110) - 0.5) * 0.13)           # ice caps with spiral valleys
    swirl = sstep(0.72, 0.95, np.sin(lon * 3 + lat * 105 + fbm(P, 9, 3, s + 111) * 4))
    col = mix(col, mix(rgb(0.95, 0.94, 0.93), rgb(0.76, 0.56, 0.42), swirl * 0.75), cap); height += cap * 0.045
    col = col * ((0.86 + 0.28 * grain) * 0.93 + (fine - 0.5) * 0.2)[..., None]
    w = [fbm(P, 2, 4, s + 120 + i * 10, (10.0 * i,) * 3) - 0.5 for i in range(3)]
    storm = sstep(0.58, 0.8, fbm((P[0] * 2.4 + w[0] * 3.4, P[1] * 4.6 + w[1] * 3.4, P[2] * 2.4 + w[2] * 3.4), 1, 6, s + 130)) * sstep(0.55, 0.75, fbm(P, 1.3, 3, s + 140))
    wisp = sstep(0.6, 0.82, fbm((P[0] * 5 + w[0] * 5, P[1] * 15 + w[1] * 5, P[2] * 5 + w[2] * 5), 1, 5, s + 150)) * 0.32
    return col, height, np.clip(storm * 0.85 + wisp, 0, 1)

WORLDS = {
    'cinder': (rocky, dict(seed=61, dark=rgb(0.1, 0.085, 0.13), light=rgb(0.34, 0.29, 0.4), frost=rgb(0.62, 0.52, 0.86), frosted=0.9, maria=0.7, ranges=1)),
    'lumen': (rocky, dict(seed=51, dark=rgb(0.52, 0.62, 0.78), light=rgb(0.86, 0.91, 0.98), frost=rgb(0.94, 0.97, 1), frosted=0.35, maria=0.7, pits=0.35, lines=0.9, line=rgb(0.5, 0.3, 0.24))),
    'vesper': (rocky, dict(seed=57, dark=rgb(0.3, 0.14, 0.1), light=rgb(0.74, 0.46, 0.32), frost=rgb(0.86, 0.7, 0.58), frosted=0.15, ranges=2)),
    'gala': (rocky, dict(seed=77, dark=rgb(0.7, 0.86, 0.86), light=rgb(0.94, 0.99, 0.98), frost=rgb(1, 1, 1), frosted=0.4, maria=0.4, pits=0.55, lines=0.5, line=rgb(0.36, 0.66, 0.7), stripes=1)),
    'murk': (rocky, dict(seed=83, dark=rgb(0.055, 0.045, 0.07), light=rgb(0.19, 0.16, 0.21), frost=rgb(1, 1, 1), maria=0.6, pits=0.9, ranges=1)),
    'ossa': (desert, dict(seed=12)),
}

def save(path, arr, fmt):
    """arr: H x W x 3 uint8, row 0 = north"""
    import bpy
    img = bpy.data.images.new('w', W, H, alpha=True, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((H, W, 4), f32); rgba[..., :3] = arr.astype(f32) / 255.0
    img.pixels.foreach_set(np.flipud(rgba).ravel())          # Blender stores the bottom row first
    img.file_format = fmt; img.filepath_raw = path; img.save(); bpy.data.images.remove(img)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    P = sphere(); want = [w for w in os.environ.get('WORLDS', '').split(',') if w] or list(WORLDS)
    for name in want:
        t = time.time(); fn, o = WORLDS[name]
        col, height, dust = fn(P, o)
        col = np.clip(col, 0, 1)
        save(os.path.join(OUT, name + '_color.jpg'), (col * 255 + 0.5).astype(np.uint8), 'JPEG')
        dither = np.random.default_rng(5).random(height.shape, dtype=f32)
        hv = np.floor(np.clip(0.5 + height, 0, 1) * 255 + dither).clip(0, 255).astype(np.uint8)
        pack = np.stack([hv, np.zeros_like(hv), (np.clip(dust, 0, 1) * 255 + 0.5).astype(np.uint8)], -1)
        save(os.path.join(OUT, name + '_height.png'), pack, 'PNG')
        print('baked', name, round(time.time() - t, 1), 's', 'height', float(height.min()), float(height.max()))
