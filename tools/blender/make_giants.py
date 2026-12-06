# Bakes the two big worlds of the Nibiru system that are not rocky: Titanos, the gas giant (4096 x 2048 colour map of sheared cloud bands, spiral storms and
# the Green Eye) and Embera, the lava world (colour of the crust, plus a heat map for the glowing cracks and lakes).
#   textures/nibiru/titanos_color.jpg
#   textures/nibiru/embera_color.jpg, embera_heat.png   (R = heat, G = ash in the air, B = height; no alpha, since a browser would premultiply it)
# The app lays them over its painted worlds when they load (see upgradeGiant in src/world/nibiruworlds.js) and keeps the painted ones if they are missing.
#   blender --background --python tools/blender/make_giants.py            (both)
#   GIANTS=titanos blender --background --python tools/blender/make_giants.py
import os, sys, math, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_worlds as mw
from make_worlds import hsh, vnoise, fbm, sstep, mix, rgb, f32

OUT = mw.OUT

def v1(a, b=0.0, c=0.0, s=0):
    """one noise value from an array"""
    return vnoise(a, b + 0 * a, c + 0 * a, s)

def cells(P, k, s):
    """distance to the nearest and second nearest point of a scattered 3D grid (Worley), as the lava world's plates and cracks need"""
    x, y, z = P[0] * k, P[1] * k, P[2] * k
    ix, iy, iz = np.floor(x), np.floor(y), np.floor(z)
    fx, fy, fz = x - ix, y - iy, z - iz
    a = np.full(x.shape, 8.0, f32); b = np.full(x.shape, 8.0, f32)
    for gx in (-1, 0, 1):
        for gy in (-1, 0, 1):
            for gz in (-1, 0, 1):
                rx = gx + hsh(ix + gx, iy + gy, iz + gz, s + 1) - fx
                ry = gy + hsh(ix + gx, iy + gy, iz + gz, s + 2) - fy
                rz = gz + hsh(ix + gx, iy + gy, iz + gz, s + 3) - fz
                d = rx * rx + ry * ry + rz * rz
                nb = d < a
                b = np.where(nb, a, np.minimum(b, d)); a = np.where(nb, d, a)
    return np.sqrt(a), np.sqrt(b)

# ---------------------------------------------------------------- the gas giant
def gas(P):
    x, y, z = P; rng = np.random.default_rng(3)
    q = [x.copy(), y.copy(), z.copy()]; bright = np.zeros_like(x)
    for i in range(22):                       # storms wind the cloud bands into spirals
        cy = (rng.random() - 0.5) * 1.35; a = i * 2.39996; r = math.sqrt(1 - cy * cy)
        c = np.array([math.cos(a) * r, cy, math.sin(a) * r], f32)
        size = 0.26 if i < 3 else 0.07 + 0.08 * rng.random(); flag = rng.random() > 0.45
        d = np.sqrt((x - c[0]) ** 2 + ((y - c[1]) * 1.75) ** 2 + (z - c[2]) ** 2) / size
        m = d < 1
        turn = np.where(m, (1 - d) ** 2 * 6.5 * (1 if cy + 0.01 >= 0 else -1), 0)
        ca, sa = np.cos(turn), np.sin(turn); dot = q[0] * c[0] + q[1] * c[1] + q[2] * c[2]
        cr = (c[1] * q[2] - c[2] * q[1], c[2] * q[0] - c[0] * q[2], c[0] * q[1] - c[1] * q[0])
        q = [q[k] * ca + cr[k] * sa + c[k] * dot * (1 - ca) for k in range(3)]
        if flag: bright += sstep(0.75, 0.1, d) * m
    edge = np.abs(np.sin(y * 21))
    def w(k0, k1, add, s, octs=6, off=0.0): return fbm((q[0] * k0 + add, q[1] * k1 + add, q[2] * k0 + add), 1, octs, s, (off,) * 3) - 0.5
    t1 = w(3.5, 9, 0, 700); t2 = fbm((q[0] * 11 + t1 * 5 + 9, q[1] * 27 + t1 * 5 + 9, q[2] * 11 + t1 * 5 + 9), 1, 7, 710) - 0.5
    t3 = fbm((q[0] * 30 + t2 * 6, q[1] * 70 + t2 * 6, q[2] * 30 + t2 * 6), 1, 5, 720) - 0.5
    t4 = fbm((q[0] * 90 + t3 * 6, q[1] * 260 + t3 * 6, q[2] * 90 + t3 * 6), 1, 4, 730) - 0.5     # the finest streaks, which the painted map had no room for
    yb = q[1] + t1 * (0.045 + 0.07 * (1 - edge)) + t2 * 0.028 + t3 * 0.006
    col = mix(rgb(0.07, 0.36, 0.40), rgb(0.45, 0.82, 0.76), sstep(0.32, 0.68, v1(yb * 9, 1.3, 2.7, 1)))
    col = mix(col, rgb(0.86, 0.95, 0.86), sstep(0.6, 0.82, v1(yb * 21, 5.1, 0.3, 2)))
    col = mix(col, rgb(0.035, 0.2, 0.31), sstep(0.6, 0.8, v1(yb * 14, 8.7, 4.4, 3)))
    col = mix(col, rgb(0.66, 0.74, 0.5), sstep(0.66, 0.84, v1(yb * 31, 2.2, 7.9, 4)) * 0.75)
    streak = fbm((q[0] * 8 + t2 * 8, q[1] * 90 + t2 * 8, q[2] * 8 + t2 * 8), 1, 5, 740)
    col = col * (0.9 + 0.2 * streak + t2 * 0.22 + t4 * 0.16)[..., None]
    col = mix(col, rgb(0.9, 0.97, 0.92), np.clip(bright, 0, 1) * (0.55 + t3 * 1.4))
    # the Green Eye: a storm wider than worlds
    ea = np.array([0.62, -0.36, -0.7], f32); ea /= np.linalg.norm(ea)
    east = np.array([ea[2], 0, -ea[0]], f32); east /= np.linalg.norm(east); north = np.cross(ea, east)
    dx, dy, dz = x - ea[0], y - ea[1], z - ea[2]
    ex = (dx * east[0] + dy * east[1] + dz * east[2]) / 0.27; ey = (dx * north[0] + dy * north[1] + dz * north[2]) / 0.145
    r = np.sqrt(ex * ex + ey * ey) * (1 + t1 * 0.3)
    front = (x * ea[0] + y * ea[1] + z * ea[2]) > 0
    spin = np.arctan2(ey, ex) + r * 6.5 + t2 * 4
    eye = mix(rgb(0.05, 0.42, 0.28), rgb(0.45, 0.98, 0.55), 0.5 + 0.5 * np.sin(spin * 3 + r * 9) * (0.6 + t3 * 2))
    eye = mix(eye, rgb(0.82, 1.0, 0.7), sstep(0.34, 0, r))
    col = mix(col, rgb(0.8, 0.93, 0.84), sstep(1.55, 1.15, r) * 0.8 * front)
    col = mix(col, eye, sstep(1.1, 0.88, r) * front)
    pole = sstep(0.66, 0.9, np.abs(y) + t1 * 0.2)
    col = mix(col, mix(rgb(0.03, 0.14, 0.24), rgb(0.2, 0.44, 0.5), sstep(0.4, 0.66, fbm((q[0] * 19 + t1 * 4, q[1] * 19 + t1 * 4, q[2] * 19 + t1 * 4), 1, 5, 750))), pole)
    return col

# ---------------------------------------------------------------- the lava world
def lava(P):
    s0 = np.array([3.0, 8.0, 1.0], f32)
    x, y, z = P; q = (x + s0[0], y + s0[1], z + s0[2])
    bend = [fbm(q, 2.6, 5, 800 + 10 * i, (5.0 * i,) * 3) - 0.5 for i in range(3)]
    tone = fbm((q[0] + 0 * x, q[1], q[2]), 4, 6, 830, (0, 0, 0)); grain = fbm(q, 55, 4, 840); fine = fbm(q, 220, 3, 845)
    hot = fbm((q[0] + bend[0], q[1] + bend[1], q[2] + bend[2]), 1.7, 5, 850)
    qb = lambda k, m: (q[0] * k + bend[0] * m, q[1] * k + bend[1] * m, q[2] * k + bend[2] * m)
    bx, by = cells(qb(5.5, 2.2) if False else (q[0] + bend[0] * 0.4, q[1] + bend[1] * 0.4, q[2] + bend[2] * 0.4), 5.5, 860)
    sx, sy = cells((q[0] + bend[0] * 0.25, q[1] + bend[1] * 0.25, q[2] + bend[2] * 0.25), 16, 870)
    wide = by - bx; fin = sy - sx
    crack = sstep(0.13 * sstep(0.34, 0.68, hot) + 0.012, 0.0, wide)
    vein = sstep(0.09 * sstep(0.44, 0.7, hot) + 1e-4, 0.0, fin) * sstep(0.42, 0.62, hot)
    shore = fbm((q[0] + bend[0] * 0.55 + 23, q[1] + bend[1] * 0.55 + 23, q[2] + bend[2] * 0.55 + 23), 3.3, 6, 880)
    lake = sstep(0.62, 0.64, shore)
    rim = sstep(0.612, 0.627, shore) * sstep(0.668, 0.636, shore)
    kx, ky = cells((q[0] + bend[0] * 0.3, q[1] + bend[1] * 0.3, q[2] + bend[2] * 0.3), 30, 890)
    plates = sstep(0.16, 0.0, ky - kx)
    heat = np.maximum(crack * (0.55 + 0.45 * sstep(0.4, 0.7, hot)), vein * 0.6)
    heat = heat * (1 - lake) + (0.12 + 0.62 * plates + 0.14 * fbm(q, 60, 2, 895)) * lake
    heat = np.maximum(heat, rim)
    heat = heat + np.exp(-wide * 9) * 0.14 * sstep(0.42, 0.68, hot) * (1 - lake)
    col = mix(rgb(0.075, 0.06, 0.058), rgb(0.25, 0.18, 0.14), sstep(0.36, 0.72, tone))
    sulfur = sstep(0.64, 0.76, fbm((q[0] + bend[0] * 0.3 + 51, q[1] + bend[1] * 0.3 + 51, q[2] + bend[2] * 0.3 + 51), 6, 5, 900)) * (1 - sstep(0.45, 0.62, hot))
    col = mix(col, mix(rgb(0.62, 0.43, 0.12), rgb(0.78, 0.68, 0.34), grain), sulfur * 0.85)
    ht, br, fl = mw.craters(q, 6, 0.22, 910, peaks=False)          # volcano mouths
    col = mix(col, rgb(0.5, 0.18, 0.06), np.clip(br * 0.5, 0, 0.7))
    heat = np.maximum(heat, fl * (hot > 0.55) * (0.55 + 0.4 * fbm(q, 40, 2, 915)))
    height = (tone - 0.5) * 0.3 + (grain - 0.5) * 0.08 + (fine - 0.5) * 0.03 + ht * 0.35 - crack * 0.07 - lake * 0.08 + sstep(0, 0.35, wide) * 0.05
    col = col * ((0.78 + 0.44 * grain) * (1 - lake * 0.55) * (1 + np.clip(ht, -0.1, 0.1)))[..., None]
    ash = sstep(0.6, 0.82, fbm((x * 2.6 + bend[0] * 4 + 71, y * 4.2 + bend[1] * 4 + 71, z * 2.6 + bend[2] * 4 + 71), 1, 6, 920)) * 0.6
    flick = fbm(q, 9, 2, 925)
    return col, np.clip(heat, 0, 1), flick, height, ash

def save4(path, rgba, fmt):
    """rgba: H x W x 4 uint8, row 0 = north"""
    import bpy
    H, W = rgba.shape[:2]
    img = bpy.data.images.new('w', W, H, alpha=True, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.flipud(rgba.astype(f32) / 255.0).ravel())
    img.file_format = fmt; img.filepath_raw = path
    if fmt == 'JPEG': img.save(quality=92) if False else img.save()
    else: img.save()
    bpy.data.images.remove(img)

def u8(a): return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    want = [w for w in os.environ.get('GIANTS', '').split(',') if w] or ['titanos', 'embera']
    if 'titanos' in want:
        t = time.time(); mw.W, mw.H = 4096, 2048
        P = mw.sphere(); col = gas(P)
        save4(os.path.join(OUT, 'titanos_color.jpg'), np.concatenate([u8(col), np.full(col.shape[:2] + (1,), 255, np.uint8)], -1), 'JPEG')
        print('baked titanos', round(time.time() - t, 1), 's')
    if 'embera' in want:
        t = time.time(); mw.W, mw.H = 2048, 1024
        P = mw.sphere(); col, heat, flick, height, ash = lava(P)
        save4(os.path.join(OUT, 'embera_color.jpg'), np.concatenate([u8(col), np.full(col.shape[:2] + (1,), 255, np.uint8)], -1), 'JPEG')
        dither = np.random.default_rng(5).random(height.shape, dtype=f32)
        hv = np.floor(np.clip(0.5 + height, 0, 1) * 255 + dither).clip(0, 255).astype(np.uint8)
        save4(os.path.join(OUT, 'embera_heat.png'), np.stack([u8(heat), u8(ash), hv, np.full(hv.shape, 255, np.uint8)], -1), 'PNG')
        print('baked embera', round(time.time() - t, 1), 's')
