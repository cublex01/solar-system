# Builds the Nibiran structures and exports models/station-<key>.glb: hub, tip, yard, ark, gate and ziggurat.
# Each follows the layout of its drawn version in src/world/stations.js (same axes and sizes); nodes named SpinWheel0.. are turned by the app.
# Run:  blender --background --python tools/blender/make_stations.py
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
from bl import _link

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')
TAU = math.tau

def materials():
    return {
        'hull': mat('Hull', 0xb9c0cc, 0.65, 0.38), 'dark': mat('DarkHull', 0x1b1f2b, 0.7, 0.42), 'gold': mat('GoldFoil', 0xd9b25f, 1.0, 0.3),
        'rad': mat('Radiator', 0x242836, 0.6, 0.5), 'cyan': mat('WindowCyan', 0x5ae6ff, 0, 0.3, 2.2), 'amber': mat('WindowAmber', 0xffb04a, 0, 0.3, 2.2),
        'warm': mat('Lamp', 0xffc870, 0, 0.4, 2.6), 'solar': mat('SolarCells', 0x16275a, 0.7, 0.3), 'frame': mat('SolarFrame', 0x8c8f98, 0.8, 0.4),
        'rock': mat('Rock', 0x6a625a, 0.0, 1.0), 'bell': mat('EngineBell', 0x3a3d4a, 0.9, 0.3), 'brick': mat('Brick', 0xb59868, 0.0, 0.92),
        'plaster': mat('Plaster', 0xd9c7a4, 0.0, 0.9), 'paving': mat('Paving', 0x8a8070, 0.0, 0.9), 'leaf': mat('Leaf', 0x4a7a30, 0.0, 0.85),
        'stone': mat('Stone', 0xc2a574, 0.0, 0.92),
    }

def drum(M, r, z0, z1, m='hull', seed=3, axis='z', at=(0, 0, 0)):
    """a pressurised drum with gold collars, rows of lit windows and fittings"""
    ln = z1 - z0
    lathe('Drum', [(r * 0.92, z0), (r, z0 + ln * 0.03), (r, z1 - ln * 0.03), (r * 0.92, z1)], M[m], axis, at, 32)
    for z in (z0, z1): lathe('Collar', [(r * 1.08, z - ln * 0.02), (r * 1.08, z + ln * 0.02)], M['gold'], axis, at, 32)
    around = max(12, round(r * 60))
    for i in range(3):
        for j in range(around):
            if (i * 5 + j * 3 + seed) % 4 == 0: continue
            a = j / around * TAU; z = z0 + ln * (0.28 + i * 0.22)
            u, v = math.cos(a) * r * 1.004, math.sin(a) * r * 1.004
            p = {'z': (u, v, z), 'x': (z, u, v), 'y': (u, z, v)}[axis]
            sz = {'z': (r * 0.1, r * 0.04, ln * 0.055), 'x': (ln * 0.055, r * 0.1, r * 0.04), 'y': (r * 0.1, ln * 0.055, r * 0.04)}[axis]
            box('Win', sz, (at[0] + p[0], at[1] + p[1], at[2] + p[2]), M['amber' if (i + j + seed) % 5 else 'cyan'], rot=(0, 0, a - math.pi / 2) if axis == 'z' else (0, 0, 0))

def truss(M, z0, z1, r, bays, at=(0, 0), axis='z'):
    for s in (-1, 1):
        for c in (-1, 1):
            rod('TrussRail', (at[0] + s * r, at[1] + c * r, z0), (at[0] + s * r, at[1] + c * r, z1), r * 0.06, M['hull'], 6)
    for i in range(bays + 1):
        z = z0 + (z1 - z0) * i / bays
        for a, b in (((-r, -r), (r, -r)), ((r, -r), (r, r)), ((r, r), (-r, r)), ((-r, r), (-r, -r))):
            rod('TrussRing', (at[0] + a[0], at[1] + a[1], z), (at[0] + b[0], at[1] + b[1], z), r * 0.04, M['hull'], 6)
        if i < bays:
            z2 = z0 + (z1 - z0) * (i + 1) / bays
            rod('TrussBrace', (at[0] - r, at[1] - r, z), (at[0] + r, at[1] - r, z2), r * 0.03, M['dark'], 6)
            rod('TrussBrace', (at[0] + r, at[1] + r, z), (at[0] - r, at[1] + r, z2), r * 0.03, M['dark'], 6)

def port(M, x, y, z, r):
    lathe('Port', [(r * 1.22, z - r * 0.22), (r * 1.22, z + r * 0.22), (r * 0.78, z + r * 0.22), (r * 0.78, z - r * 0.22), (r * 1.22, z - r * 0.22)], M['hull'], 'z', (x, y, 0), 24)
    lathe('PortHole', [(r * 0.7, z - r * 0.75), (r * 0.7, z)], M['dark'], 'z', (x, y, 0), 16)

def solar(M, size, loc, rot=(0, 0, 0)):
    """a solar array: frame, cells and ribs; size is (width, height, thickness)"""
    w, h, d = size
    box('SolarFrame', (w + 0.012, h + 0.012, d * 0.7), loc, M['frame'], rot=rot, bevel=0.002)
    box('SolarCells', (w, h, d), (loc[0], loc[1], loc[2] + d * 0.1), M['solar'], rot=rot)

def dish(M, x, y, z, r, tilt):
    d = lathe('Dish', [(0.001, 0.0), (r * 0.5, -r * 0.08), (r, -r * 0.3)], M['hull'], 'z', (0, 0, 0), 24)
    d.rotation_euler = (math.radians(-90) + tilt, 0, 0); d.location = T(x, y, z)
    rod('DishMast', (x, y - r * 0.5, z), (x, y, z), r * 0.07, M['dark'], 6)

def engine(M, x, y, z, r, ln):
    lathe('EngineBell', [(0.0005, 0.0), (r * 0.5, 0.0), (r * 0.42, -ln * 0.12), (r * 0.62, -ln * 0.4), (r * 0.9, -ln * 0.7), (r * 1.18, -ln * 0.9), (r * 1.24, -ln * 1.0)], M['bell'], 'z', (x, y, z), 28)

def fittings(M, r, z0, z1, n, seed):
    rnd = random.Random(seed)
    for i in range(n):
        a = rnd.random() * TAU; z = z0 + rnd.random() * (z1 - z0); s = 0.006 + rnd.random() * 0.012
        box('Fitting', (s * 1.4, s, s * 1.8), (math.cos(a) * r, math.sin(a) * r, z), M['hull' if rnd.random() < 0.7 else 'dark'], rot=(0, 0, a))

def wheel(M, name, radius, tube, spokes, z, seed=1):
    w = empty(name, (0, 0, z))
    n = 72
    verts, faces, sg = [], [], 14
    for i in range(n):
        a = i / n * TAU
        for j in range(sg):
            b = j / sg * TAU; rr = radius + math.cos(b) * tube
            verts.append((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * tube))
    for i in range(n):
        for j in range(sg):
            a, b = i * sg + j, i * sg + (j + 1) % sg
            c, d = ((i + 1) % n) * sg + j, ((i + 1) % n) * sg + (j + 1) % sg
            faces.append((a, b, d, c))
    _link(name + 'Ring', verts, faces, M['hull'], True, 0.0, w)
    cnt = round(radius * 60)
    for i in range(cnt):
        a = i / cnt * TAU
        if i % 8 == 0: box('Block', (tube * 2.5, tube * 0.6, tube * 2.5), (math.cos(a) * radius, math.sin(a) * radius, 0), M['gold'], rot=(0, 0, a - math.pi / 2), parent=w)
        for side in (-1, 1):
            if (i * 3 + side + seed) % 5:
                box('Port', (tube * 0.38, tube * 0.28, tube * 0.16), (math.cos(a) * (radius - tube * 0.15), math.sin(a) * (radius - tube * 0.15), side * tube * 0.98), M['amber' if i % 4 else 'cyan'], rot=(0, 0, a - math.pi / 2), parent=w)
    for i in range(spokes):
        a = i / spokes * TAU
        rod('Spoke', (0, 0, 0), (math.cos(a) * radius, math.sin(a) * radius, 0), tube * 0.24, M['hull'], 8, w)
    lathe('HubGold', [(radius * 0.17, -tube * 0.5), (radius * 0.17, tube * 0.5)], M['gold'], 'z', (0, 0, 0), 16, parent=w)
    return w

# ------------------------------------------------------------------ the structures
def hub(M):
    drum(M, 0.46, -0.95, 0.95, 'hull', 3, 'x'); drum(M, 0.3, 0.95, 1.35, 'gold', 7, 'x'); drum(M, 0.3, -1.35, -0.95, 'gold', 9, 'x')
    for s in (-1, 1):
        lathe('Port', [(0.2, s * 1.5 - 0.04), (0.2, s * 1.5 + 0.04), (0.14, s * 1.5 + 0.04), (0.14, s * 1.5 - 0.04), (0.2, s * 1.5 - 0.04)], M['hull'], 'x', (0, 0, 0), 20)
    for s in (-1, 1):  # arms for visiting ships run along +-z
        truss(M, min(s * 0.45, s * 1.75), max(s * 0.45, s * 1.75), 0.09, 6)
        drum(M, 0.17, 0, 0.25, 'hull', 11, 'z', (0, 0, s * 1.75))
        port(M, 0, 0, s * 2.14, 0.13)
        lathe('Dock', [(0.001, -0.42), (0.11, -0.36), (0.13, 0.1), (0.07, 0.34), (0.001, 0.42)], M['hull'], 'x', (s * 0.45, -0.28, s * 2.14), 20)
    rod('Mast', (0, 0.45, 0), (0, 1.55, 0), 0.045, M['hull'], 10)
    for s in (-1, 1):
        for y in (0.98, 1.4):
            solar(M, (1.15, 0.012, 0.34), (s * 0.7, y, 0), (0.0, 0, 0)); rod('Boom', (0, y, 0), (s * 1.28, y, 0), 0.012, M['dark'], 6)
        box('Radiator', (0.62, 0.72, 0.012), (s * 0.42, -0.9, 0), M['rad'])
    rod('LowMast', (0, -0.45, 0), (0, -1.3, 0), 0.035, M['hull'], 8)
    blob('Cupola', (0.5, 0.42, 0), (0.17, 0.17, 0.17), M['cyan'], 0, 20)
    lathe('CupolaRing', [(0.19, 0.0), (0.19, 0.04)], M['gold'], 'y', (0.5, 0.41, 0), 24)
    dish(M, -0.5, 0.82, 0.1, 0.24, -0.5)

def tip(M):
    rod('Cable', (0, 0, -2.6), (0, 0, 2.5), 0.018, M['hull'], 8)
    for x, y in ((0.3, 0.3), (-0.3, 0.3), (0.3, -0.3), (-0.3, -0.3)): rod('Guide', (x, y, -1.15), (x, y, -0.62), 0.022, M['dark'], 8)
    for z in (-1.15, -0.88, -0.62): lathe('Hoop', [(0.442, z - 0.022), (0.442, z + 0.022), (0.398, z + 0.022), (0.398, z - 0.022), (0.442, z - 0.022)], M['hull'], 'z', (0, 0, 0), 32)
    box('Cab', (0.26, 0.26, 0.2), (0, 0, -1.0), M['gold'], bevel=0.01)
    drum(M, 0.34, -0.62, -0.2, 'hull', 5); drum(M, 0.24, -0.2, 0.32, 'gold', 8); drum(M, 0.34, 0.32, 0.68, 'hull', 2)
    wheel(M, 'SpinWheel0', 1.0, 0.085, 4, 0.06, 2)
    for s in (-1, 1):
        rod('Boom', (0, 0, 0.84), (s * 1.55, 0, 0.84), 0.016, M['hull'], 8)
        solar(M, (1.15, 0.36, 0.012), (s * 0.92, 0, 0.84), (0.5 * s, 0, 0))
        box('Radiator', (0.012, 0.62, 0.3), (0, s * 0.62, 0.5), M['rad'])
        port(M, s * 0.5, 0, -0.42, 0.09)
    truss(M, 0.7, 1.65, 0.075, 5)
    # the counterweight: a captured rock wrapped in straps
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=0.52)
    rk = bpy.context.active_object; rk.name = 'Rock'
    rnd = random.Random(2)
    for v in rk.data.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y
        k = 1 + 0.17 * math.sin(x * 7 + y * 3) * math.sin(y * 9 - z * 4) + 0.11 * math.sin(z * 15 + x * 11) + rnd.uniform(-0.02, 0.02)
        v.co = T(x * k, y * k, z * k * 0.82 + 2.05)
    rk.data.materials.append(M['rock'])
    for p in rk.data.polygons: p.use_smooth = True
    for turn in (0, 1):
        lathe('Strap', [(0.6, 0.0), (0.6, 0.0)], M['gold'], 'z', (0, 0, 2.05), 6) if False else None
    for ang in (0, math.pi / 2):
        n = 48; verts = []; faces = []; sg = 6
        for i in range(n):
            a = i / n * TAU
            for j in range(sg):
                b = j / sg * TAU; rr = 0.6 + math.cos(b) * 0.014
                p = (math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * 0.014)
                x, y, z = p; x, z = x * math.cos(ang) + z * math.sin(ang) * 0, z
                verts.append((p[0] if ang == 0 else p[2], p[1], (p[2] if ang == 0 else p[0]) + 2.05))
        for i in range(n):
            for j in range(sg):
                a, b = i * sg + j, i * sg + (j + 1) % sg; c, d = ((i + 1) % n) * sg + j, ((i + 1) % n) * sg + (j + 1) % sg
                faces.append((a, b, d, c))
        _link('Strap', verts, faces, M['gold'], True)
    rod('Skyhook', (0, 0.34, 0.5), (0, 2.15, 0.5), 0.028, M['hull'], 8)
    rod('Stay', (0, 0.34, 0.2), (0, 1.6, 0.5), 0.008, M['dark'], 6); rod('Stay', (0, 0.34, 0.9), (0, 1.6, 0.5), 0.008, M['dark'], 6)
    blob('Hook', (0, 2.28, 0.5), (0.1, 0.03, 0.1), M['gold'], 0, 16)
    dish(M, 0.28, 0.42, -0.3, 0.16, -0.7)

def yard(M):
    W, H = 1.08, 0.9; rnd = random.Random(29)
    for x in (-W, W):
        for y in (-H, H): truss(M, -3, 3, 0.065, 30, (x, y))
    for z in range(-3, 4):
        for y in (-H, H):
            rod('Beam', (-W, y, z), (W, y, z), 0.022, M['hull'], 6)
        for x in (-W, W): rod('Beam', (x, -H, z), (x, H, z), 0.022, M['hull'], 6)
        for x, y in ((-W, H), (W, -H)):
            box('Floodlight', (0.12, 0.07, 0.1), (x * 0.93, y * 0.93, z), M['dark'], bevel=0.005)
            box('FloodLamp', (0.07, 0.018, 0.055), (x * 0.885, y * 0.885, z), M['warm'])
    for x, y, z in ((-W, 0.25, -1.7), (W, -0.15, -0.6), (-W, -0.4, 0.9), (W, 0.45, 1.8), (0.3, H, 0.2), (-0.35, -H, -2.2)):
        base = (x, y, z); tipp = (x * 0.5 + (rnd.random() - 0.5) * 0.15, y * 0.5 + (rnd.random() - 0.5) * 0.15, z + (rnd.random() - 0.5) * 0.5)
        elbow = ((base[0] + tipp[0]) / 2 + (0.3 if abs(x) < 0.5 else 0), (base[1] + tipp[1]) / 2 + (0 if abs(x) < 0.5 else 0.32), (base[2] + tipp[2]) / 2 + 0.18)
        box('ArmBase', (0.17, 0.17, 0.2), base, M['gold'], bevel=0.01)
        limb('ArmSeg', [base, elbow, tipp], [0.034, 0.03, 0.022], M['hull'], 10, True)
        rod('Claw', tipp, (tipp[0] * 0.82, tipp[1] * 0.82, tipp[2] + 0.07), 0.009, M['dark'], 6); rod('Claw', tipp, (tipp[0] * 0.82, tipp[1] * 0.82, tipp[2] - 0.07), 0.009, M['dark'], 6)
    box('Crane', (2.3, 0.07, 0.16), (0, H + 0.1, -0.35), M['gold'], bevel=0.01); box('Trolley', (0.22, 0.16, 0.22), (0.4, H + 0.04, -0.35), M['hull'], bevel=0.01)
    drum(M, 0.27, -0.9, 0.7, 'hull', 13, 'z', (-0.35, H + 0.38, 0.6)); drum(M, 0.17, 0.7, 1.1, 'gold', 15, 'z', (-0.35, H + 0.38, 0.6))
    for i in range(5):
        for x in (-0.42, 0.42):
            blob('Store', (x, -H - 0.34, -1.9 + i * 0.62), (0.26, 0.26, 0.26), M['gold' if (i + (x > 0)) % 2 else 'hull'], 0, 20)
            rod('StoreArm', (x, -H - 0.1, -1.9 + i * 0.62), (x, -H, -1.9 + i * 0.62), 0.04, M['dark'], 8)
    for s in (-1, 1):
        for z in (-1.9, 1.6):
            rod('Boom', (s * W, 0, z), (s * (W + 1.55), 0, z), 0.022, M['hull'], 6)
            solar(M, (1.25, 0.012, 0.62), (s * (W + 0.95), 0, z), (0.0, 0, 0))
        box('Radiator', (0.7, 0.012, 0.9), (s * (W + 0.45), -0.3, -0.15), M['rad'])

def ark(M):
    truss(M, -2.15, 1.35, 0.15, 22)
    drum(M, 0.11, -1.9, 1.35, 'dark', 4)
    for i, (w, h, d, y) in enumerate(((0.95, 0.5, 1.3, 0), (0.72, 0.26, 0.98, 0.38), (0.5, 0.24, 0.68, 0.63), (0.28, 0.22, 0.36, 0.86))):
        box('Tier', (w, h, d), (0, y, 1.95), M['hull' if i % 2 else 'gold'], bevel=0.01)
        for j in range(round(d * 22)):
            for s in (-1, 1):
                for lv in ((0,) if i else (-0.12, 0.08)):
                    if (j + i + (s > 0)) % 4: box('Win', (0.006, 0.035, 0.022), (s * (w / 2 + 0.003), y + lv, 1.95 - d / 2 + (j + 0.7) / 22), M['amber' if j % 5 else 'cyan'])
        for j in range(round(w * 18)):
            if (j + i) % 3: box('Win', (0.022, 0.03, 0.006), (-w / 2 + (j + 0.7) / 18, y, 1.95 + d / 2 + 0.003), M['amber'])
    lathe('Prow', [(0.42, 2.58), (0.34, 2.88), (0.18, 3.2), (0.05, 3.44), (0.001, 3.48)], M['hull'], 'z', (0, 0, 0), 32, (0.62, 1.12))
    dish(M, 0, 1.18, 1.85, 0.2, -0.4); rod('Mast', (0, 0, 3.4), (0, 0, 4.0), 0.012, M['hull'], 6)
    for i, (radius, z, speed) in enumerate(((1.15, 0.75, 0.35), (1.45, -0.3, -0.28), (0.95, -1.25, 0.4))):
        wheel(M, 'SpinWheel%d' % i, radius, 0.095, 6, z, i + 1)
        drum(M, 0.22, z - 0.14, z + 0.14, 'hull', round(radius * 5))
    for z in (-1.75, 0.22):
        for i in range(4):
            a = math.pi / 4 + i * math.pi / 2; blob('Store', (math.cos(a) * 0.34, math.sin(a) * 0.34, z), (0.19, 0.19, 0.19), M['gold' if i % 2 else 'hull'], 0, 18)
    for s in (-1, 1):
        rod('Boom', (s * 0.15, 0, -0.75), (s * 2.75, 0, -0.75), 0.028, M['hull'], 8)
        for z in (-0.98, -0.52): solar(M, (1.55, 0.014, 0.38), (s * 1.9, 0, z), (0.0, 0, 0))
        box('Radiator', (0.012, 0.85, 0.6), (0, s * 0.62, -1.75), M['rad'])
    lathe('Skirt', [(0.55, -2.56), (0.62, -2.35), (0.62, -2.14), (0.55, -2.14)], M['dark'], 'z', (0, 0, 0), 32)
    lathe('SkirtGold', [(0.64, -2.23), (0.64, -2.17)], M['gold'], 'z', (0, 0, 0), 32)
    fittings(M, 0.58, -2.5, -2.22, 120, 41)
    engine(M, 0, 0, -2.6, 0.17, 2.1)
    for i in range(6):
        a = i / 6 * TAU; engine(M, math.cos(a) * 0.39, math.sin(a) * 0.39, -2.58, 0.12, 1.5)

def gate(M):
    for r, t, z, m in ((1.0, 0.055, 0, 'dark'), (1.12, 0.018, 0.07, 'hull'), (1.12, 0.018, -0.07, 'hull'), (0.9, 0.022, 0.05, 'hull'), (0.9, 0.022, -0.05, 'hull')):
        n, sg = 96, 10; verts = []; faces = []
        for i in range(n):
            a = i / n * TAU
            for j in range(sg):
                b = j / sg * TAU; rr = r + math.cos(b) * t
                verts.append((math.cos(a) * rr, math.sin(a) * rr, z + math.sin(b) * t))
        for i in range(n):
            for j in range(sg):
                a, b = i * sg + j, i * sg + (j + 1) % sg; c, d = ((i + 1) % n) * sg + j, ((i + 1) % n) * sg + (j + 1) % sg
                faces.append((a, b, d, c))
        _link('Hoop', verts, faces, M[m], True)
    for i in range(40):
        a = i / 40 * TAU; c, s = math.cos(a), math.sin(a); q = a - math.pi / 2
        box('Coil', (0.09, 0.15, 0.15), (c, s, 0), M['gold' if i % 5 == 0 else 'hull'], rot=(0, 0, q), bevel=0.006)
        for z in (-0.079, 0.079): box('Lamp', (0.028, 0.016, 0.006), (c * 1.04, s * 1.04, z), M['cyan' if i % 3 else 'amber'], rot=(0, 0, q))
    for i in range(8):
        a = i / 8 * TAU; c, s = math.cos(a), math.sin(a); q = a - math.pi / 2
        box('Housing', (0.2, 0.17, 0.3), (c * 1.18, s * 1.18, 0), M['hull'], rot=(0, 0, q), bevel=0.01)
        box('Power', (0.13, 0.09, 0.36), (c * 1.27, s * 1.27, 0), M['gold'], rot=(0, 0, q), bevel=0.008)
        for z in (-0.12, 0, 0.12): box('Fin', (0.008, 0.17, 0.07), (c * 1.39, s * 1.39, z), M['rad'], rot=(0, 0, q))
    w = empty('SpinWheel0', (0, 0, 0))
    n, sg = 80, 8; verts = []; faces = []
    for i in range(n):
        a = i / n * TAU
        for j in range(sg):
            b = j / sg * TAU; rr = 0.8 + math.cos(b) * 0.022
            verts.append((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * 0.022))
    for i in range(n):
        for j in range(sg):
            a, b = i * sg + j, i * sg + (j + 1) % sg; c, d = ((i + 1) % n) * sg + j, ((i + 1) % n) * sg + (j + 1) % sg
            faces.append((a, b, d, c))
    _link('Emitter', verts, faces, M['gold'], True, 0.0, w)
    for i in range(24):
        a = i / 24 * TAU; q = a - math.pi / 2
        box('Node', (0.05, 0.085, 0.06), (math.cos(a) * 0.8, math.sin(a) * 0.8, 0), M['dark'], rot=(0, 0, q), parent=w)
        box('Glow', (0.018, 0.012, 0.018), (math.cos(a) * 0.745, math.sin(a) * 0.745, 0), M['cyan'], rot=(0, 0, q), parent=w)

def ziggurat(M, curve=0.05):
    rnd = random.Random(43)
    widths = [1.9, 1.45, 1.08, 0.76]; heights = [0.46, 0.34, 0.28, 0.24]
    y = 0
    for i, w in enumerate(widths):
        h = heights[i]; top = w - h * 0.28
        lathe('Terrace', [(w * math.sqrt(0.5), y), ((w - h * 0.28) * math.sqrt(0.5), y + h)], M['stone'], 'y', (0, 0, 0), 4, smooth=False).rotation_euler = (0, 0, math.pi / 4)
        box('Paving', (top * 1.02, 0.016, top * 1.02), (0, y + h + 0.006, 0), M['paving'])
        n = round(w * 6)
        for j in range(n):
            u = -w / 2 + (j + 0.5) * w / n
            for px, pz, rx, rz in ((u, w / 2 - h * 0.07, -0.14, 0), (u, -w / 2 + h * 0.07, 0.14, 0), (w / 2 - h * 0.07, u, 0, 0.14), (-w / 2 + h * 0.07, u, 0, -0.14)):
                if i == 0 and pz > 0.5 and abs(px) < 0.62: continue
                box('Buttress', (0.03 if rz else w / n * 0.36, h * 0.96, w / n * 0.36 if rz else 0.03), (px * (1 if rz else 0.96), y + h / 2, pz * (0.96 if rz else 1)), M['brick'], rot=(rx, 0, rz))
        for side in (-1, 1):
            box('Parapet', (top, 0.035, 0.016), (0, y + h + 0.03, side * top / 2), M['brick']); box('Parapet', (0.016, 0.035, top), (side * top / 2, y + h + 0.03, 0), M['brick'])
        if i < 3:
            for j in range(26):
                a = rnd.random() * TAU; e = top / 2 - 0.06 - rnd.random() * 0.05; qx, qz = math.cos(a), math.sin(a); m_ = max(abs(qx), abs(qz))
                if not (qz / m_ > 0.9 and abs(qx / m_) < 0.4): blob('Shrub', ((qx / m_) * e, y + h + 0.035, (qz / m_) * e), (0.03, 0.03, 0.03), M['leaf'], 0, 8)
        for sx in (-1, 1):
            for sz in (-1, 1):
                box('Post', (0.025, 0.07, 0.025), (sx * top / 2, y + h + 0.035, sz * top / 2), M['dark']); box('Lantern', (0.02, 0.026, 0.02), (sx * top / 2, y + h + 0.083, sz * top / 2), M['warm'])
        y += h
    first = heights[0]
    def stair(frm, to, n, wide, along):
        for i in range(n):
            t = (i + 0.5) / n; p = (frm[0] + (to[0] - frm[0]) * t, frm[2] + (to[2] - frm[2]) * t); hh = frm[1] + (to[1] - frm[1]) * ((i + 1) / n)
            run = abs((to[0] - frm[0]) if along else (to[2] - frm[2])) / n
            box('Step', (run * 1.05 if along else wide, hh, wide if along else run * 1.05), (p[0], hh / 2, p[1]), M['brick'])
    stair((0, 0, 1.95), (0, first, 0.9), 20, 0.24, False)
    for s in (-1, 1): stair((s * 0.98, 0, 1.04), (s * 0.17, first, 1.04), 18, 0.16, True)
    for s in (-1, 1): box('Gatehouse', (0.14, 0.24, 0.16), (s * 0.19, first + 0.12, 0.86), M['brick'], bevel=0.004)
    box('Lintel', (0.52, 0.07, 0.17), (0, first + 0.27, 0.86), M['brick'])
    z, h = 0.82, first
    for i in range(1, len(widths)):
        nxt = h + heights[i]; zn = widths[i] / 2 - heights[i] * 0.14
        for j in range(12):
            t = (j + 0.5) / 12; box('Step', (0.17, (nxt - h) * ((j + 1) / 12), (z - zn) / 12 + 0.004), (0, h + (nxt - h) * (j + 1) / 24, z + (zn - z) * t), M['brick'])
        z = zn - 0.06; h = nxt
    box('Shrine', (0.38, 0.18, 0.3), (0, y + 0.09, 0), M['brick'], bevel=0.004)
    box('Roof', (0.44, 0.03, 0.36), (0, y + 0.195, 0), M['gold'], bevel=0.004); box('Roof2', (0.24, 0.09, 0.2), (0, y + 0.255, 0), M['gold'], bevel=0.004); box('Roof3', (0.29, 0.02, 0.25), (0, y + 0.31, 0), M['gold'], bevel=0.004)
    for i in range(6): lathe('Column', [(0.012, y + 0.0), (0.014, y + 0.18)], M['gold'], 'y', (-0.17 + i * 0.068, 0, 0.175), 8)
    for i in range(300):
        a = rnd.random() * TAU; d = 1.52 + (rnd.random() ** 1.2) * 0.66; px, pz = math.cos(a) * d, math.sin(a) * d
        if (abs(px) < 0.34 and pz > 0) or (abs(px) < 1.15 and 0 < pz < 2.05): continue
        if abs(((a / TAU) * 8) % 1 - 0.5) < 0.07: continue
        w = 0.045 + rnd.random() * 0.085; hh = 0.022 + (rnd.random() ** 2) * 0.1; dd = 0.045 + rnd.random() * 0.075; down = -d * d * curve; turn = -a + (rnd.random() - 0.5) * 0.3
        box('House', (w, hh + 0.12, dd), (px, down + hh / 2 - 0.06, pz), M['plaster'], rot=(0, turn, 0))
        if rnd.random() < 0.4: box('Roof', (w * 0.8, 0.012, dd * 0.8), (px, down + hh + 0.006, pz), M['paving'], rot=(0, turn, 0))
        if rnd.random() < 0.1: blob('Dome', (px, down + hh + 0.01, pz), (w * 0.32, w * 0.2, w * 0.32), M['gold'], 0, 10)
        if rnd.random() < 0.3: blob('Tree', (px + 0.1, down + 0.02, pz + 0.06), (0.03, 0.03, 0.03), M['leaf'], 0, 8)
        if rnd.random() < 0.55: box('Lamp', (0.014, 0.014, 0.014), (px - math.cos(a) * 0.1, down + 0.02, pz - math.sin(a) * 0.1), M['warm'])
    for i in range(90):
        a = i / 90 * TAU; box('Wall', (0.11, 0.22, 0.035), (math.cos(a) * 1.42, -0.06, math.sin(a) * 1.42), M['brick'], rot=(0, -a + math.pi / 2, 0))

for key, fn in (('hub', hub), ('tip', tip), ('yard', yard), ('ark', ark), ('gate', gate), ('ziggurat', ziggurat)):
    reset()
    fn(materials())
    export(os.path.join(OUT, 'station-%s.glb' % key))
