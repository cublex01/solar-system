# Builds the five Nibiran ship hulls and exports models/ship-<class>.glb (nose towards +Z, about 1 long).
# Run:  blender --background --python tools/blender/make_ships.py
# The app adds the engine flames and blinking lamps itself. A node named SpinWheel is turned by the app.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')

def materials():
    return {
        'hull': mat('Hull', 0xb9c0cc, 0.65, 0.38), 'dark': mat('DarkHull', 0x1b1f2b, 0.7, 0.42),
        'gold': mat('GoldFoil', 0xd9b25f, 1.0, 0.3), 'rad': mat('Radiator', 0x242836, 0.6, 0.5),
        'cyan': mat('WindowCyan', 0x5ae6ff, 0, 0.3, 2.2), 'amber': mat('WindowAmber', 0xffb04a, 0, 0.3, 2.2),
        'red': mat('CargoRed', 0x9a3428, 0.3, 0.5), 'blue': mat('CargoBlue', 0x2a4a8c, 0.3, 0.5),
        'tan': mat('CargoTan', 0xb09468, 0.3, 0.5), 'green': mat('CargoGreen', 0x3a6a46, 0.3, 0.5),
        'sail': mat('Sail', 0xe8d8a0, 0.4, 0.3, 0.25, alpha=0.8), 'bell': mat('EngineBell', 0x3a3d4a, 0.9, 0.3),
    }

def windows(M, name, r, z0, z1, rows, per, a0, a1, kind='cyan'):
    for row in range(rows):
        for i in range(per):
            a = a0 + (a1 - a0) * (i + 0.5) / per
            z = z0 + (z1 - z0) * (row + 0.5) / rows
            if (i * 7 + row * 3) % 5 == 0: continue
            box(name, (0.006, 0.006, 0.004), (math.cos(a) * r, math.sin(a) * r, z), M[kind], rot=(0, 0, a - math.pi / 2))

def fittings(M, r, z0, z1, n, seed):
    rnd = random.Random(seed)
    for i in range(n):
        a = rnd.random() * math.tau; z = z0 + rnd.random() * (z1 - z0); s = 0.006 + rnd.random() * 0.012
        box('Fitting', (s * 1.4, s, s * 1.8), (math.cos(a) * r, math.sin(a) * r, z), M['hull' if rnd.random() < 0.7 else 'dark'], rot=(0, 0, a))

def truss(M, z0, z1, r, bays):
    for s in (-1, 1):
        for c in (-1, 1):
            rod('TrussRail', (s * r, c * r, z0), (s * r, c * r, z1), 0.0035, M['hull'], 6)
    for i in range(bays + 1):
        z = z0 + (z1 - z0) * i / bays
        for a, b in (((-r, -r), (r, -r)), ((r, -r), (r, r)), ((r, r), (-r, r)), ((-r, r), (-r, -r))):
            rod('TrussRing', (a[0], a[1], z), (b[0], b[1], z), 0.0025, M['hull'], 6)
        if i < bays:
            z2 = z0 + (z1 - z0) * (i + 1) / bays
            rod('TrussBrace', (-r, -r, z), (r, -r, z2), 0.002, M['dark'], 6)
            rod('TrussBrace', (r, r, z), (-r, r, z2), 0.002, M['dark'], 6)

def engine(M, x, y, z, r, ln):
    bell = [(0.0005, 0.0), (r * 0.5, 0.0), (r * 0.42, -ln * 0.12), (r * 0.62, -ln * 0.4), (r * 0.9, -ln * 0.7), (r * 1.18, -ln * 0.9), (r * 1.24, -ln * 1.0)]
    turned('EngineBell', bell, M['bell'], (x, y, z), 28)
    for k in range(3):
        turned('EngineRing', [(r * 0.5 + r * 0.04 * k + 0.002, -ln * 0.05 * k), (r * 0.5 + r * 0.04 * k + 0.0025, -ln * 0.05 * k - 0.004)], M['gold'], (x, y, z), 20)
    rod('EngineFeed', (x, y, z + 0.05), (x, y, z), r * 0.28, M['dark'], 10)

def dish(M, x, y, z, r, tilt):
    prof = [(0.001, 0.0), (r * 0.5, -r * 0.08), (r, -r * 0.3)]
    d = turned('Dish', prof, M['hull'], (0, 0, 0), 24)
    d.rotation_euler = (math.radians(-90) + tilt, 0, 0); d.location = T(x, y, z)
    rod('DishMast', (x, y - r * 0.5, z), (x, y, z), 0.003, M['dark'], 6)

def cruiser(M):
    turned('Head', [(0.001, 0.2), (0.05, 0.2), (0.072, 0.24), (0.072, 0.37), (0.05, 0.43), (0.02, 0.5), (0.001, 0.52)], M['hull'], (0, 0, 0), 48)
    windows(M, 'Win', 0.0735, 0.25, 0.36, 3, 22, -0.4, math.pi + 0.4)
    box('Bridge', (0.07, 0.012, 0.02), (0, 0.043, 0.41), M['cyan'], bevel=0.002)
    truss(M, -0.3, 0.2, 0.026, 9)
    for z in (-0.19, -0.07):
        for x, y in ((0.062, 0), (-0.062, 0), (0, 0.062), (0, -0.062)):
            ball('Tank', 0.044, (x, y, z), M['gold' if z < -0.1 else 'hull'], seg=20)
    for s in (-1, 1):
        box('Radiator', (0.24, 0.004, 0.2), (s * 0.185, 0, -0.16), M['rad'], rot=(0, s * -0.12, 0))
        rod('Boom', (s * 0.026, 0, -0.1), (s * 0.3, 0, -0.14), 0.006, M['hull'], 8)
        rod('Boom', (s * 0.026, 0, -0.22), (s * 0.3, 0, -0.18), 0.006, M['hull'], 8)
    turned('Skirt', [(0.06, -0.385), (0.075, -0.34), (0.075, -0.295), (0.06, -0.295)], M['dark'], (0, 0, 0), 32)
    fittings(M, 0.07, -0.37, -0.3, 40, 5); fittings(M, 0.07, 0.22, 0.36, 50, 9)
    engine(M, 0, 0, -0.39, 0.042, 0.55)
    for x, y in ((0.058, 0.03), (-0.058, 0.03), (0, -0.062)): engine(M, x, y, -0.385, 0.027, 0.36)
    dish(M, 0, 0.095, 0.24, 0.045, -0.5)
    rod('Mast', (0, 0, 0.5), (0, 0, 0.62), 0.003, M['hull'], 6)
    w = empty('SpinWheel', (0, 0, 0.075))
    rod_ring(M, w, 0.17, 0.026)
    for i in range(4):
        a = i / 4 * math.tau
        rod('Spoke', (0, 0, 0), (math.cos(a) * 0.17, math.sin(a) * 0.17, 0), 0.006, M['dark'], 8, w)
    for i in range(64):
        if i % 5 == 0: continue
        a = i / 64 * math.tau
        box('Port', (0.009, 0.004, 0.008), (math.cos(a) * 0.197, math.sin(a) * 0.197, 0), M['amber' if i % 3 else 'cyan'], rot=(0, 0, a - math.pi / 2), parent=w)

def rod_ring(M, parent, R, r):
    n = 72
    verts, faces, seg = [], [], 12
    for i in range(n):
        a = i / n * math.tau
        cx, cy = math.cos(a) * R, math.sin(a) * R
        for j in range(seg):
            b = j / seg * math.tau
            rr = R + math.cos(b) * r
            verts.append((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * r))
    for i in range(n):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            c, d = ((i + 1) % n) * seg + j, ((i + 1) % n) * seg + (j + 1) % seg
            faces.append((a, b, d, c))
    from bl import _link
    return _link('Wheel', verts, faces, M['hull'], True, 0.0, parent)

def shuttle(M):
    turned('Body', [(0.001, -0.3), (0.085, -0.28), (0.11, -0.16), (0.112, 0.06), (0.095, 0.2), (0.06, 0.34), (0.025, 0.43), (0.001, 0.46)], M['hull'], (0, 0, 0), 56, (1, 0.66))
    turned('Shield', [(0.001, -0.29), (0.086, -0.27), (0.108, -0.14), (0.108, 0.08), (0.085, 0.22), (0.04, 0.37), (0.001, 0.43)], M['dark'], (0, -0.016, 0), 56, (1, 0.62))
    turned('Canopy', [(0.001, 0.2), (0.036, 0.23), (0.036, 0.29), (0.001, 0.34)], M['cyan'], (0, 0.047, 0), 24, (1, 0.5))
    windows(M, 'Win', 0.0745, -0.08, 0.12, 1, 14, 0.15, 0.5, 'amber'); windows(M, 'Win', 0.0745, -0.08, 0.12, 1, 14, math.pi - 0.5, math.pi - 0.15, 'amber')
    for s in (-1, 1):
        box('Wing', (0.24, 0.012, 0.46), (s * 0.205, -0.01, -0.05), M['hull'], rot=(0, s * 0.0, 0), bevel=0.004)
        box('Winglet', (0.008, 0.11, 0.11), (s * 0.31, 0.04, -0.22), M['gold'], rot=(0, 0, s * -0.35), bevel=0.002)
        engine(M, s * 0.05, 0, -0.3, 0.036, 0.34)
    box('Fin', (0.008, 0.1, 0.12), (0, 0.1, -0.22), M['gold'], bevel=0.002)
    fittings(M, 0.07, -0.26, -0.12, 22, 13)

def courier(M):
    turned('Head', [(0.001, 0.24), (0.045, 0.25), (0.058, 0.31), (0.045, 0.42), (0.016, 0.5), (0.001, 0.51)], M['hull'])
    windows(M, 'Win', 0.0585, 0.28, 0.36, 2, 16, 0, math.pi)
    truss(M, -0.26, 0.24, 0.018, 10)
    ball('TankGold', 0.068, (0, 0, 0.12), M['gold']); ball('Tank', 0.058, (0, 0, -0.02), M['hull'])
    rod('Pipe', (0, 0.032, -0.03), (0, 0.032, 0.15), 0.012, M['dark'], 8)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        box('Fin', (0.15, 0.004, 0.2), (math.cos(a) * 0.105, math.sin(a) * 0.105, -0.2), M['rad'], rot=(0, 0, a))
    turned('Skirt', [(0.036, -0.35), (0.052, -0.31), (0.052, -0.27), (0.036, -0.27)], M['dark'], (0, 0, 0), 28)
    fittings(M, 0.044, -0.34, -0.28, 18, 21)
    engine(M, 0, 0, -0.36, 0.05, 0.6)
    dish(M, 0, 0.07, 0.27, 0.034, -0.3)

def freighter(M):
    box('Bridge', (0.13, 0.09, 0.1), (0, 0, 0.44), M['hull'], bevel=0.006)
    box('Visor', (0.1, 0.07, 0.04), (0, 0, 0.51), M['dark'], bevel=0.004)
    for i in range(9): box('Win', (0.008, 0.008, 0.004), (-0.044 + i * 0.011, 0.022, 0.532), M['amber' if i % 4 == 3 else 'cyan'])
    dish(M, 0.04, 0.08, 0.43, 0.03, -0.2)
    truss(M, -0.3, 0.39, 0.024, 14)
    cols = ['red', 'blue', 'tan', 'green', 'hull', 'dark']; n = 0
    for i in range(6):
        for x, y in ((0.062, 0), (-0.062, 0), (0, 0.062), (0, -0.062)):
            n = (n * 5 + 3 + i) % 17
            if n == 7: continue
            box('Cargo', (0.062 if x else 0.052, 0.052 if x else 0.062, 0.088), (x, y, 0.3 - i * 0.1), M[cols[n % 6]], bevel=0.003)
    for s in (-1, 1):
        ball('Tank', 0.056, (s * 0.058, 0, -0.34), M['gold'])
        box('Radiator', (0.16, 0.004, 0.14), (s * 0.19, 0, -0.38), M['rad'])
    turned('Skirt', [(0.062, -0.465), (0.078, -0.42), (0.078, -0.375), (0.062, -0.375)], M['dark'], (0, 0, 0), 32)
    fittings(M, 0.072, -0.46, -0.39, 36, 33)
    for x, y in ((0.044, 0.036), (-0.044, 0.036), (0, -0.048)): engine(M, x, y, -0.465, 0.034, 0.4)

def clipper(M):
    turned('Hull', [(0.001, -0.2), (0.03, -0.19), (0.045, -0.1), (0.045, 0.12), (0.03, 0.22), (0.001, 0.26)], M['hull'])
    windows(M, 'Win', 0.0465, -0.06, 0.12, 3, 14, 0, math.pi, 'amber')
    ball('Tank', 0.04, (0, 0, -0.23), M['gold'])
    engine(M, 0, 0, -0.27, 0.024, 0.2)
    R, z = 0.62, 0.34
    rod('Mast', (0, 0, 0.2), (0, 0, z + 0.05), 0.008, M['hull'], 8)
    for x, y in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        rod('Boom', (0, 0, z), (x * R, y * R, z - 0.03), 0.005, M['hull'], 8)
        rod('Stay', (x * R, y * R, z - 0.03), (0, 0, z + 0.05), 0.0016, M['dark'], 6)
    from bl import _link
    for i in range(4):
        a = i * math.pi / 2
        p = lambda r, t, dz: (math.cos(t) * r, math.sin(t) * r, z + dz)
        pts = [p(0.07, a + 0.05, 0.01), p(R, a + 0.015, -0.03), p(R, a + math.pi / 2 - 0.015, -0.03), p(0.07, a + math.pi / 2 - 0.05, 0.01)]
        o = _link('Sail', pts, [(0, 1, 2, 3)], M['sail'], False)
        o.data.materials[0].use_backface_culling = False

for key, fn in (('cruiser', cruiser), ('shuttle', shuttle), ('courier', courier), ('freighter', freighter), ('clipper', clipper)):
    reset()
    fn(materials())
    export(os.path.join(OUT, 'ship-%s.glb' % key))
