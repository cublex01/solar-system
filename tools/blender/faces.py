# Lifelike heads, hair, beards and draped cloth for the people of the cities (used by make_citizens.py).
# Every mesh carries a "Col" vertex colour that multiplies its material's colour: lips, brows and stubble on the skin,
# strands in the hair, shade in the folds of the robes. Positions are in the app's axes (x right, y up, z to the viewer).
import bpy, math
from mathutils import Vector, noise
from bl import mat, blob, limb, turned_y, lin, hexc, _link

S = 1.36          # the citizens are built large: this is how much bigger their heads are than a 1.8 m person's
HY = 2.372        # middle of the head
HZ = 0.006


def painted(name, h, metal=0.0, rough=0.6):
    m = mat(name, h, metal, rough)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1.0
    mix.inputs[6].default_value = (*lin(hexc(h)), 1)
    nt.links.new(vc.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m


def paint(o, fn=None, grain=0.0, scale=60):
    me = o.data
    col = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        p = (v.co.x, v.co.z, -v.co.y)
        c = fn(p) if fn else (1, 1, 1)
        k = 1 + grain * noise.noise(Vector((p[0] * scale, p[1] * scale, p[2] * scale)))
        col.data[i].color = (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1)
    return o


def made(make, fn=None, grain=0.0):
    """paint whatever `make` adds"""
    before = set(bpy.context.collection.objects)
    make()
    for o in [o for o in bpy.context.collection.objects if o not in before]: paint(o, fn, grain)


def bump(p, c, r):
    return math.exp(-sum(((p[i] - c[i]) / r[i]) ** 2 for i in range(3)))


def smooth(a, b, v):
    t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t)


def shape(u, v, w, female):   # a direction on the unit sphere -> a point of a life-size head, relative to its middle
    k = 0.82 if v > 0 else 1.0
    if v > 0:
        f = 1 + 0.22 * v * (1 - v); u, w = u * f, w * f
    x, y, z = u * 0.079, math.copysign(abs(v) ** k, v) * 0.111, w * 0.098
    if w < 0:
        z *= 1.04
        if v <= 0: y *= 0.86
    low = smooth(0.0, -0.11, y)
    x *= 1 - (0.36 if female else 0.27) * low * low
    if w > 0: z *= 1 - 0.07 * smooth(-0.02, -0.11, y)
    p = (x, y, z)
    fr = max(0.0, w) ** 0.5
    z += fr * (0.011 if female else 0.015) * bump(p, (0, -0.094, 0.075), (0.026, 0.018, 0.05))
    x += math.copysign((0.003 if female else 0.007) * bump((abs(x), y, z), (0.062, -0.06, 0.02), (0.03, 0.024, 0.05)), x)
    x += math.copysign(0.0048 * bump((abs(x), y, z), (0.06, -0.012, 0.055), (0.022, 0.018, 0.035)), x)
    z -= fr * 0.0125 * bump((abs(x), y, z), (0.031, 0.008, 0.09), (0.017, 0.012, 0.05))
    z += fr * (0.004 if female else 0.0072) * bump((abs(x), y, z), (0.028, 0.032, 0.09), (0.028, 0.009, 0.05))
    if w > 0:
        ridge = smooth(0.028, 0.008, y) * smooth(-0.04, -0.028, y)
        z += ridge * (0.006 + (0.0112 if female else 0.014) * smooth(0.012, -0.026, y)) * math.exp(-(x / (0.0085 + 0.004 * smooth(-0.005, -0.03, y))) ** 2)
        z += 0.0085 * bump((abs(x), y, z), (0.013, -0.028, z), (0.0075, 0.0065, 1))
        z -= 0.004 * bump(p, (0, -0.041, z), (0.012, 0.004, 1))
        z += (0.0068 if female else 0.0055) * math.exp(-(x / 0.019) ** 4) * (math.exp(-((y + 0.0495) / 0.0042) ** 2) + 1.1 * math.exp(-((y + 0.0615) / 0.0048) ** 2))
        z -= 0.0042 * math.exp(-(x / 0.023) ** 6) * math.exp(-((y + 0.0555) / 0.0018) ** 2)
        z -= 0.0025 * math.exp(-(x / 0.022) ** 4) * math.exp(-((y + 0.0735) / 0.006) ** 2)
    return (x, y, z)


def head_colour(female, hair_shade):
    def fn(q):
        x, y, z = q[0] / S, (q[1] - HY) / S, (q[2] - HZ) / S
        c = [1.0, 1.0, 1.0]
        def toward(t, k):
            for i in range(3): c[i] += (t[i] - c[i]) * k
        ax = abs(x)
        toward((1.1, 0.84, 0.82), (0.75 if female else 0.5) * bump((ax, y, z), (0.045, -0.02, 0.07), (0.022, 0.02, 0.05)))
        toward((1.05, 0.88, 0.86), 0.5 * bump((ax, y, z), (0.0, -0.028, 0.11), (0.016, 0.012, 0.04)))
        toward((0.7, 0.58, 0.58) if female else (0.72, 0.62, 0.62), 0.55 * bump((ax, y, z), (0.031, 0.01, 0.085), (0.019, 0.013, 0.05)))
        lips = math.exp(-(ax / 0.022) ** 6) * math.exp(-((y + 0.0555) / 0.0095) ** 4) * (1 if z > 0.05 else 0)
        toward((0.95, 0.42, 0.45) if female else (0.86, 0.55, 0.55), 0.95 * lips)
        toward((0.3, 0.16, 0.15), 0.8 * math.exp(-(ax / 0.023) ** 6) * math.exp(-((y + 0.0555) / 0.0017) ** 2) * (1 if z > 0.05 else 0))
        brow_y = 0.031 + 0.006 * math.sin(max(0, min(1, (ax - 0.012) / 0.042)) * math.pi)
        brow = math.exp(-((y - brow_y) / (0.0038 if female else 0.0054)) ** 4) * smooth(0.009, 0.018, ax) * smooth(0.058, 0.046, ax) * (1 if z > 0.04 else 0)
        toward((hair_shade, hair_shade * 0.85, hair_shade * 0.8), 0.9 * brow)
        hairline = 0.062 - max(0, -z) * 1.25 - max(0, ax - 0.04) * 0.5 if z < 0.05 else 0.068
        toward((0.4, 0.36, 0.34), 0.8 * smooth(hairline - 0.008, hairline + 0.012, y))
        return c
    return fn


def head_mesh(name, m, female=False, lift=0.0, keep=None, colour=None, seg=56, rows=48, grain=0.06, scale=230):
    verts, faces = [], []
    for j in range(rows + 1):
        t = j / rows * math.pi
        t += 0.2 * math.sin(2 * t)                                    # finer round the eyes, nose and mouth
        for i in range(seg):
            a = i / seg * math.tau
            a -= 0.55 * math.sin(a)                                    # and across the face
            x, y, z = shape(math.sin(t) * math.sin(a), math.cos(t), math.sin(t) * math.cos(a), female)
            k = 1 + (lift((x, y, z)) if callable(lift) else lift) / max(1e-4, math.sqrt(x * x + y * y + z * z))
            verts.append((x * k * S, HY + y * k * S, HZ + z * k * S))
    for j in range(rows):
        for i in range(seg):
            f = (j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i)
            mid = tuple(sum(verts[q][c] for q in f) / 4 for c in range(3))
            if keep is None or keep((mid[0] / S, (mid[1] - HY) / S, (mid[2] - HZ) / S)): faces.append(f)
    used = sorted({i for f in faces for i in f}); at = {v: n for n, v in enumerate(used)}
    o = _link(name, [verts[i] for i in used], [tuple(at[i] for i in f) for f in faces], m, True)
    return paint(o, colour, grain, scale)


def face(skin, hairm, female, iris_hex, hair_shade):
    head_mesh('FaceHead', skin, female, colour=head_colour(female, hair_shade))
    white = mat('Sclera', 0xd9d2c8, 0, 0.18); iris = mat('Iris', iris_hex, 0.0, 0.12); pupil = mat('Pupil', 0x070504, 0, 0.1)
    for s in (-1, 1):
        ex, ey, ez = s * 0.0305 * S, HY + 0.0085 * S, HZ + 0.0731 * S
        blob('FaceEye', (ex, ey, ez), (0.0118 * S,) * 3, white, 0, 18)
        blob('FaceIris', (ex, ey, ez + 0.0107 * S), (0.0058 * S, 0.0058 * S, 0.0021 * S), iris, 0, 16)
        blob('FacePupil', (ex, ey, ez + 0.0127 * S), (0.0025 * S, 0.0025 * S, 0.0006 * S), pupil, 0, 10)

        def lid(top):
            verts, faces = [], []
            N, M = 12, 6
            for i in range(N + 1):
                k = i / N * 2 - 1
                edge = (0.0054 if top else -0.0052) * (1 - k * k)
                far = 0.0114 if top else -0.0108
                for j in range(M + 1):
                    dx, dy = k * 0.0128, edge + (far - edge) * j / M
                    r = 0.0136
                    dz = math.sqrt(max(0.0, r * r - dx * dx - dy * dy))
                    verts.append((ex + dx * S, ey + dy * S, ez + dz * S))
            for i in range(N):
                for j in range(M):
                    a = i * (M + 1) + j
                    faces.append((a, a + M + 1, a + M + 2, a + 1))
            paint(_link('FaceLid', verts, faces, skin, True), lambda p: (0.9, 0.8, 0.79), 0.04)
        lid(True); lid(False)
        lash = [(ex + k * 0.012 * S, ey + 0.0054 * (1 - k * k) * S, ez + math.sqrt(max(0.0, 0.0139 ** 2 - (k * 0.012) ** 2 - (0.0054 * (1 - k * k)) ** 2)) * S) for k in (-1, -0.5, 0, 0.5, 1)]
        made(lambda: limb('FaceLash', lash, [(0.0012 if female else 0.0008) * S] * 5, hairm, 5, False))
        made(lambda: blob('FaceEar', (s * 0.0765 * S, HY - 0.002 * S, HZ - 0.004 * S), (0.0068 * S, 0.028 * S, 0.0175 * S), skin, 0, 14), lambda p: (0.96, 0.86, 0.84))
        made(lambda: blob('FaceEarring', (s * 0.079 * S, HY - 0.034 * S, HZ), (0.009, 0.012, 0.009), mat('Gold2', 0xe0a836, 0.95, 0.28), 0, 10) if female else None)


def strands(seed=0.0):
    def fn(p):
        k = 1.0 + 0.8 * noise.noise(Vector((p[0] * 210 + seed, p[1] * 40, p[2] * 210)))
        k = max(0.45, min(1.0, k - 0.18))
        return (k, k * 0.96, k * 0.92)
    return fn


def hair(hairm, female):
    """the hair on the head, thick at the crown and thinning to a clean hairline"""
    def edge(x, z):
        side = smooth(0.05, 0.072, abs(x))
        front = 0.066 - 0.008 * (abs(x) / 0.06) ** 4
        if female: front -= 0.012 * smooth(0.004, 0.05, abs(x))                 # parted in the middle
        if z > 0.045: return front
        if z > 0.012: return front - (front - 0.02) * side * smooth(0.045, 0.012, z)
        return 0.02 - 0.08 * smooth(0.005, -0.075, z)
    def thick(p):
        x, y, z = p
        over = y - edge(x, z)
        grow = smooth(0.0, 0.028, over)
        wave = math.sin(math.atan2(x, z) * 26 + y * 130)
        return -0.0022 + 0.0042 * smooth(-0.004, 0.004, over) + grow * (0.009 + 0.0022 * wave + 0.003 * noise.noise(Vector((x * 190, y * 190, z * 190))))
    head_mesh('FaceHair', hairm, female, thick, lambda p: p[1] > edge(p[0], p[2]) - 0.007, strands(), 48, 36, 0.25, 420)


def sheet(name, rings, m, a0, a1, cols, wave, waves, colour, wrap=False, hem=0.0):
    """rings: (y, half width, half depth, centre z). A surface swept round from angle a0 to a1 (0 = front), rippled."""
    pts = []
    n = len(rings)
    for j in range(n - 1):
        p0, p1, p2, p3 = rings[max(j - 1, 0)], rings[j], rings[j + 1], rings[min(j + 2, n - 1)]
        for q in range(3):
            t = q / 3
            pts.append(tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in range(4)))
    pts.append(rings[-1])
    R, C = len(pts), cols if wrap else cols + 1
    verts, faces, shade = [], [], []
    for j, (y, rx, rz, cz) in enumerate(pts):
        down = j / (R - 1)
        for i in range(C):
            a = a0 + (a1 - a0) * i / cols
            fold = 0.72 * math.sin(a * waves + 1.7 * noise.noise(Vector((math.sin(a) * 2, y * 1.6, math.cos(a) * 2)))) + 0.28 * math.sin(a * waves * 2.3 + y * 5)
            k = 1 + wave(down) * fold
            yy = y + (hem * fold * down ** 4)
            verts.append((math.sin(a) * rx * k, yy, cz + math.cos(a) * rz * k))
            shade.append(colour(fold, down))
    for j in range(R - 1):
        for i in range(cols):
            a, b = j * C + i, j * C + (i + 1) % C
            faces.append((a, b, b + C, a + C))
    o = _link(name, verts, faces, m, True)
    o.data.materials[0].use_backface_culling = False
    col = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(shade): col.data[i].color = (c, c, c, 1)
    return o


def drape(name, rings, m, folds=16, depth=0.05, grow=True, seg=72, hem=0.012, sharp=0.2):
    """a robe: rings are (y, half width, half depth[, centre z]); the folds deepen towards the hem and their hollows are shaded"""
    full = [r if len(r) == 4 else (*r, 0.0) for r in rings]
    return sheet(name, full, m, 0.0, math.tau, seg, (lambda d: depth * (0.2 + 0.8 * d)) if grow else (lambda d: depth), folds,
                 lambda f, d: min(1.0, 0.86 + sharp * f), True, hem)


def long_hair(hairm, female):
    rings = [(2.49, 0.095, 0.1, -0.012), (2.42, 0.126, 0.138, -0.018), (2.32, 0.132, 0.14, -0.034), (2.2, 0.134, 0.112, -0.062), (2.08, 0.15, 0.115, -0.1)]
    rings += [(1.93, 0.165, 0.095, -0.165), (1.8, 0.15, 0.07, -0.2), (1.7, 0.1, 0.04, -0.222)] if female else [(2.0, 0.13, 0.085, -0.13)]
    shine = lambda f, d: max(0.45, min(1.0, 0.75 + 0.3 * f - 0.1 * d))
    half = 1.82
    sheet('Locks', rings, hairm, math.pi - half, math.pi + half, 34, lambda d: 0.03 + 0.05 * d, 19, shine, False, 0.035)


def beard(hairm, female_shape=False, length=1.0):
    def line(x):   # where the beard begins: under the lip in front, up to the ear at the sides
        return -0.068 + 0.07 * smooth(0.02, 0.07, abs(x))
    def moustache(p):
        x, y, z = p
        return z > 0.06 and abs(x) < 0.029 and abs(y - (-0.0445 - 0.009 * (abs(x) / 0.029) ** 2)) < 0.0052
    def region(p):
        return (p[1] < line(p[0]) + 0.006 and p[2] > -0.016) or moustache(p)
    def thick(p):
        x, y, z = p
        if moustache(p): return 0.0038
        over = min(line(x) - y, (z + 0.012) * 0.6)
        grow = smooth(0.0, 0.02, over)
        curl = math.sin(x * 620) * math.sin(y * 560)
        return -0.0024 + 0.0042 * smooth(-0.004, 0.004, over) + grow * (0.0075 + 0.0032 * curl + 0.002 * noise.noise(Vector((x * 300, y * 300, z * 300))))
    head_mesh('FaceBeard', hairm, False, thick, region, strands(7), 72, 56, 0.3, 520)
    tip = lambda y: 2.265 - (2.265 - y) * length
    rings = [(2.262, 0.07, 0.05, 0.084), (tip(2.205), 0.092, 0.056, 0.092), (tip(2.13), 0.088, 0.05, 0.11), (tip(2.06), 0.066, 0.036, 0.128), (tip(2.01), 0.02, 0.012, 0.135)]
    fine = []
    for i in range(len(rings) - 1):
        for q in range(3):
            y, rx, rz, cz = (rings[i][k] + (rings[i + 1][k] - rings[i][k]) * q / 3 for k in range(4))
            ripple = (0.91, 1.05, 1.0)[q]
            fine.append((y, rx * ripple, rz * ripple, cz))
    sheet('BeardFall', fine + [rings[-1]], hairm, 0.0, math.tau, 44, lambda d: 0.07, 17, lambda f, d: max(0.4, min(1.0, 0.72 + 0.35 * f + 0.14 * math.sin(d * 42))), True, 0.02)


def crown(gold, horns):
    """a rounded cap of gold with pairs of horns curving up round the front of it"""
    top = 2.565 + 0.03 * horns
    drape('FaceCap', [(2.455, 0.119, 0.132), (2.5, 0.124, 0.136), (2.55, 0.112, 0.122), (top, 0.072, 0.078), (top + 0.03, 0.012, 0.012)], gold, 24, 0.012, False, 48, 0.0, 0.14)
    blob('FaceCapKnob', (0, top + 0.052, 0.0), (0.02, 0.024, 0.02), gold, 0, 12)
    for k in range(horns):
        y = 2.466 + 0.03 * k
        f = 1.0 - 0.055 * k
        pts, radii = [], []
        for i in range(17):
            t = i / 16 * 2 - 1
            a = t * 2.0
            r = 1.0 + 0.04 * abs(t) ** 3
            pts.append((math.sin(a) * 0.126 * f * r, y + 0.052 * abs(t) ** 5, math.cos(a) * 0.14 * f * r))
            radii.append(0.0105 * (1 - 0.86 * abs(t) ** 3))
        limb('FaceHorn', pts, radii, gold, 8, False)
