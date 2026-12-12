# You, as you appear in the walk-in lab: a person of real proportions (1.8 m), feet at y = 0, facing +Z,
# exported as models/player.glb.    Run:  blender --background --python tools/blender/make_player.py
# Joints the app swings: HipL/R, KneeL/R, ShoulderL/R, ElbowL/R, Spine, HeadPivot; HandR holds things.
# "Hair" and "Cap" can be shown or hidden. Materials the app recolours: Skin, Jacket, Tee, Jeans, Shoe.
# Skin vertex colours are shades of white (lips, brows, stubble), so the app's skin colour tints the whole face.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
from bl import _link
from mathutils import noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'player.glb')
reset()


def painted(name, h, metal=0.0, rough=0.6):   # a material whose vertex colours multiply its own colour
    m = mat(name, h, metal, rough)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1.0
    mix.inputs[6].default_value = (*lin(hexc(h)), 1)
    nt.links.new(vc.outputs['Color'], mix.inputs[7]); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m


skin = painted('Skin', 0x8d5a3b, 0.0, 0.55)
jacket = painted('Jacket', 0x252a33, 0.05, 0.82); tee = painted('Tee', 0xe8e6e0, 0.0, 0.9)
jeans = painted('Jeans', 0x2f4a6e, 0.0, 0.85); shoe = painted('Shoe', 0xe9e9e6, 0.05, 0.45)
sole = painted('Sole', 0x8a8c8e, 0.0, 0.7); leather = painted('Belt', 0x2a1c14, 0.2, 0.45); metal = painted('Metal', 0xb9c2cc, 0.9, 0.3)
eyes = painted('Eyes', 0xffffff, 0.0, 0.12); hairm = painted('HairMat', 0x1d1611, 0.0, 0.62); capm = painted('CapMat', 0x16181d, 0.05, 0.7)


def paint(o, fn=None, grain=0.0, scale=60):
    """Vertex colour = fn(position) (default white), mottled a little so nothing looks like plastic."""
    me = o.data
    col = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        p = (v.co.x, v.co.z, -v.co.y)   # app axes
        c = fn(p) if fn else (1, 1, 1)
        k = 1 + grain * noise.noise(Vector((p[0] * scale, p[1] * scale, p[2] * scale)))
        col.data[i].color = (min(1, c[0] * k), min(1, c[1] * k), min(1, c[2] * k), 1)
    return o


def loft(name, rings, m, seg=40, wrinkle=0.0, caps=True, pw=1.0, pick=None, grain=0.06, fn=None, snap=None):
    """Elliptical cross-sections up the body: rings are (y, centre x, centre z, half width, half depth)."""
    # sample smoothly between the given rings so the outline flows
    pts = []
    n = len(rings)
    for j in range(n - 1):
        p0, p1, p2, p3 = rings[max(j - 1, 0)], rings[j], rings[j + 1], rings[min(j + 2, n - 1)]
        for s in range(5):
            t = s / 5
            pts.append(tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in range(5)))
    pts.append(rings[-1])
    verts, faces = [], []
    for y, cx, cz, rx, rz in pts:
        for i in range(seg):
            a = i / seg * math.tau; c, s = math.cos(a), math.sin(a)
            c, s = math.copysign(abs(c) ** pw, c), math.copysign(abs(s) ** pw, s)
            w = 1 + wrinkle * noise.noise(Vector((c * 2.2, y * 38, s * 2.2)))
            vx, vz = cx + c * rx * w, cz + s * rz * w
            if snap and vz > 0.02 and abs(abs(vx) - snap(y)) < 0.012: vx = math.copysign(snap(y), vx)
            verts.append((vx, y, vz))
    R = len(pts)
    for j in range(R - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    if caps:
        faces.append(tuple(range(seg))); faces.append(tuple((R - 1) * seg + i for i in range(seg)))
    o = _link(name, verts, faces, m, True)
    if pick:   # a second material for some of the faces
        other, test = pick
        o.data.materials.append(other)
        for p in o.data.polygons:
            c = p.center
            if len(p.vertices) == 4 and test((c.x, c.z, -c.y)): p.material_index = 1
    return paint(o, fn, grain)


def tube(name, pts, radii, m, seg=10, grain=0.05):
    before = set(bpy.context.collection.objects)
    limb(name, pts, radii, m, seg)
    for o in [o for o in bpy.context.collection.objects if o not in before]: paint(o, None, grain)


def orb(name, c, r, m, seg=16, fn=None, grain=0.0, tilt=0.0):
    return paint(blob(name, c, r, m, tilt, seg), fn, grain)


def group_of(make):
    before = set(bpy.context.collection.objects)
    make()
    return [o for o in bpy.context.collection.objects if o not in before]


def hang(objs, pivot):
    meshes = [o for o in objs if o.type == 'MESH']
    if len(meshes) > 1:   # one mesh per joint keeps the drawing cheap
        for o in bpy.context.selected_objects: o.select_set(False)
        for o in meshes: o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        bpy.ops.object.convert(target='MESH')
        bpy.ops.object.join()
        objs = [meshes[0]] + [o for o in objs if o not in meshes]
    bpy.context.view_layer.update()
    for o in objs:
        o.parent = pivot; o.matrix_parent_inverse = pivot.matrix_world.inverted()


# ------------------------------------------------------------------ joints
root = empty('Player', (0, 0, 0))
def joint(name, at, parent):
    o = empty(name, at); hang([o], parent); return o
hips = joint('Hips', (0, 0.95, 0), root)
spine = joint('Spine', (0, 1.03, 0), root)
head_pivot = joint('HeadPivot', (0, 1.56, 0.0), spine)

# ------------------------------------------------------------------ pelvis, belt
def pelvis():
    loft('Pelvis', [(0.875, 0, -0.012, 0.03, 0.05), (0.9, 0, -0.012, 0.12, 0.088), (0.96, 0, -0.01, 0.165, 0.115), (1.04, 0, 0, 0.15, 0.1)], jeans, wrinkle=0.03)
    loft('BeltBand', [(1.015, 0, 0, 0.156, 0.107), (1.055, 0, 0, 0.154, 0.106)], leather, caps=False)
    paint(box('Buckle', (0.05, 0.035, 0.012), (0, 1.035, 0.11), metal, bevel=0.005))
hang(group_of(pelvis), hips)

# ------------------------------------------------------------------ torso: an open jacket over a T-shirt
def torso():
    opening = lambda y: 0.028 + max(0, y - 1.08) * 0.19
    front = lambda c: c[2] > 0.02 and abs(c[0]) < opening(c[1])
    loft('Torso', [(1.0, 0, 0, 0.162, 0.115), (1.08, 0, 0.002, 0.15, 0.108), (1.18, 0, 0.006, 0.162, 0.118), (1.3, 0, 0.008, 0.19, 0.132),
                   (1.4, 0, 0.0, 0.205, 0.128), (1.465, 0, -0.006, 0.19, 0.105), (1.505, 0, -0.008, 0.12, 0.078), (1.53, 0, -0.006, 0.062, 0.06)],
         jacket, seg=72, wrinkle=0.022, pw=0.86, pick=(tee, front), snap=opening)
    for s in (-1, 1):   # the jacket's edges and its zip
        tube('Zip', [(s * 0.03, 1.03, 0.119), (s * 0.036, 1.15, 0.122), (s * 0.062, 1.28, 0.14), (s * 0.085, 1.4, 0.13), (s * 0.066, 1.49, 0.075), (s * 0.052, 1.525, 0.042)], [0.0045] * 6, jacket, 8)
        tube('Pocket', [(s * 0.075, 1.14, 0.111), (s * 0.135, 1.11, 0.085)], [0.005, 0.005], jacket, 8)
        orb('Trapezius', (s * 0.085, 1.475, -0.012), (0.085, 0.042, 0.062), jacket, 20, tilt=-s * 0.3)
    loft('Hem', [(0.995, 0, 0, 0.167, 0.12), (1.03, 0, 0, 0.162, 0.116)], jacket, caps=False, pw=0.86)
    loft('Hood', [(1.36, 0, -0.105, 0.06, 0.03), (1.43, 0, -0.118, 0.11, 0.045), (1.49, 0, -0.095, 0.112, 0.05), (1.52, 0, -0.07, 0.085, 0.035)], jacket, wrinkle=0.05)
    loft('CollarBand', [(1.5, 0, -0.008, 0.075, 0.072), (1.535, 0, -0.008, 0.068, 0.066)], jacket, caps=False)
    loft('Neck', [(1.48, 0, -0.008, 0.072, 0.066), (1.525, 0, -0.004, 0.057, 0.057), (1.57, 0, 0.0, 0.053, 0.056), (1.62, 0, -0.002, 0.056, 0.06)], skin, seg=36, grain=0.05,
         fn=lambda p: (1.0, 0.95, 0.94) if p[2] < 0.02 or p[1] < 1.545 else (0.86, 0.8, 0.79))
hang(group_of(torso), spine)

# ------------------------------------------------------------------ the head: one sculpted surface
HY = 1.68   # middle of the head
def bump(p, c, r):
    return math.exp(-sum(((p[i] - c[i]) / r[i]) ** 2 for i in range(3)))
def smooth(a, b, v):
    t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t)

def shape(u, v, w):   # a direction on the unit sphere -> a point of the head, relative to its middle
    k = 0.82 if v > 0 else 1.0                                  # a rounder, fuller crown
    u, w = (u, w) if v <= 0 else (u * (1 + 0.1 * v * (1 - v) * 2.2), w * (1 + 0.1 * v * (1 - v) * 2.2))
    x, y, z = u * 0.079, math.copysign(abs(v) ** k, v) * 0.111, w * 0.098
    if w < 0: z *= 1.04; y *= 1.0 if v > 0 else 0.86
    low = smooth(0.0, -0.11, y)
    x *= 1 - 0.3 * low * low                                   # the face narrows to the chin
    if w > 0: z *= 1 - 0.07 * smooth(-0.02, -0.11, y)
    p = (x, y, z)
    fr = max(0.0, w) ** 0.5
    z += fr * 0.014 * bump(p, (0, -0.094, 0.075), (0.026, 0.018, 0.05))       # chin
    x += math.copysign(0.006 * bump((abs(x), y, z), (0.062, -0.06, 0.02), (0.03, 0.024, 0.05)), x)   # jaw corners
    x += math.copysign(0.0045 * bump((abs(x), y, z), (0.06, -0.012, 0.055), (0.022, 0.018, 0.035)), x)   # cheekbones
    z -= fr * 0.0125 * bump((abs(x), y, z), (0.031, 0.008, 0.09), (0.017, 0.012, 0.05))   # eye sockets
    z += fr * 0.0065 * bump((abs(x), y, z), (0.028, 0.032, 0.09), (0.028, 0.009, 0.05))   # brow ridge
    if w > 0:
        ridge = smooth(0.028, 0.008, y) * smooth(-0.04, -0.028, y)          # nose: from the bridge down to the tip
        z += ridge * (0.006 + 0.0125 * smooth(0.012, -0.026, y)) * math.exp(-(x / (0.0085 + 0.004 * smooth(-0.005, -0.03, y))) ** 2)
        z += 0.0085 * bump((abs(x), y, z), (0.013, -0.028, z), (0.0075, 0.0065, 1))       # nostrils
        z -= 0.004 * bump(p, (0, -0.041, z), (0.012, 0.004, 1))
        z += 0.0058 * math.exp(-(x / 0.019) ** 4) * (math.exp(-((y + 0.0495) / 0.0042) ** 2) + 1.1 * math.exp(-((y + 0.0615) / 0.0048) ** 2))   # lips
        z -= 0.0042 * math.exp(-(x / 0.023) ** 6) * math.exp(-((y + 0.0555) / 0.0018) ** 2)   # where they meet
        z -= 0.0025 * math.exp(-(x / 0.022) ** 4) * math.exp(-((y + 0.0735) / 0.006) ** 2)    # dip under the lip
    return (x, y, z)

def head_colour(p):
    x, y, z = p[0], p[1] - HY, p[2]
    r = g = b = 1.0
    def toward(c, k):
        nonlocal r, g, b
        r += (c[0] - r) * k; g += (c[1] - g) * k; b += (c[2] - b) * k
    ax = abs(x)
    toward((1.08, 0.86, 0.84), 0.55 * bump((ax, y, z), (0.045, -0.02, 0.07), (0.022, 0.02, 0.05)))   # warm cheeks
    toward((1.05, 0.88, 0.86), 0.5 * bump((ax, y, z), (0.0, -0.028, 0.11), (0.016, 0.012, 0.04)))     # and nose tip
    toward((0.72, 0.62, 0.62), 0.5 * bump((ax, y, z), (0.031, 0.008, 0.085), (0.019, 0.013, 0.05)))   # shade round the eyes
    lips = math.exp(-(ax / 0.022) ** 6) * math.exp(-((y + 0.0555) / 0.0095) ** 4) * (1 if z > 0.05 else 0)
    toward((0.92, 0.55, 0.55), 0.9 * lips)
    toward((0.3, 0.16, 0.15), 0.8 * math.exp(-(ax / 0.023) ** 6) * math.exp(-((y + 0.0555) / 0.0017) ** 2) * (1 if z > 0.05 else 0))
    brow_y = 0.031 + 0.006 * math.sin(max(0, min(1, (ax - 0.012) / 0.042)) * math.pi)
    brow = math.exp(-((y - brow_y) / 0.0048) ** 4) * smooth(0.009, 0.018, ax) * smooth(0.058, 0.046, ax) * (1 if z > 0.04 else 0)
    toward((0.16, 0.13, 0.12), 0.85 * brow * (0.8 + 0.4 * noise.noise(Vector((x * 900, y * 900, z * 900)))))
    stubble = smooth(-0.032, -0.052, y) * smooth(-0.02, 0.03, z) * (1 - lips)
    stubble = max(stubble, bump((ax, y, z), (0.0, -0.044, 0.1), (0.028, 0.006, 0.05)) * 0.8)
    toward((0.56, 0.53, 0.52), 0.55 * stubble * (0.75 + 0.5 * noise.noise(Vector((x * 700, y * 700, z * 700)))))
    hairline = 0.062 - max(0, -z) * 1.25 - max(0, ax - 0.04) * 0.5 if z < 0.05 else 0.075
    scalp = smooth(hairline - 0.008, hairline + 0.012, y)
    toward((0.58, 0.54, 0.53), 0.7 * scalp * (0.8 + 0.4 * noise.noise(Vector((x * 600, y * 600, z * 600)))))   # a close shave
    return (r, g, b)

def head_mesh(name, m, lift=0.0, keep=None, colour=None, seg=128, rows=110):
    verts, faces = [], []
    for j in range(rows + 1):
        t = j / rows * math.pi
        for i in range(seg):
            a = i / seg * math.tau
            u, v, w = math.sin(t) * math.sin(a), math.cos(t), math.sin(t) * math.cos(a)
            x, y, z = shape(u, v, w)
            k = 1 + (lift((x, y, z)) if callable(lift) else lift) / max(1e-4, math.sqrt(x * x + y * y + z * z))
            verts.append((x * k, HY + y * k, z * k))
    for j in range(rows):
        for i in range(seg):
            f = (j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i)
            if keep is None or keep(tuple(sum(verts[q][c] for q in f) / 4 for c in range(3))): faces.append(f)
    o = _link(name, verts, faces, m, True)
    return paint(o, colour, 0.07 if m is skin else 0.25, 230 if m is skin else 420)

def face():
    head_mesh('Head', skin, colour=head_colour)
    for s in (-1, 1):
        ex, ey, ez = s * 0.0305, HY + 0.0085, 0.0731
        def eye(p, ex=ex, ey=ey):
            d = math.hypot(p[0] - ex, p[1] - ey)
            if d < 0.0026: return (0.01, 0.008, 0.006)
            if d < 0.0058: return (0.11, 0.055, 0.025)
            if d < 0.0066: return (0.04, 0.02, 0.012)
            return (0.62, 0.58, 0.55)
        paint(turned_y('Eye', [(max(0.0004, math.sin(i / 28 * math.pi) * 0.0118), math.cos(i / 28 * math.pi) * 0.0118) for i in range(29)], eyes, (ex, ey, ez), 56), eye)
        def lid(top, ex=ex, ey=ey, ez=ez):
            verts, faces = [], []
            N, M = 20, 10
            for i in range(N + 1):
                k = i / N * 2 - 1
                edge = (0.0058 if top else -0.0054) * (1 - k * k)             # where the lid ends
                far = 0.0112 if top else -0.0105
                for j in range(M + 1):
                    dx, dy = k * 0.0122, edge + (far - edge) * j / M
                    r = 0.01245
                    dz = math.sqrt(max(0.0, r * r - dx * dx - dy * dy))
                    verts.append((ex + dx, ey + dy, ez + dz))
            for i in range(N):
                for j in range(M):
                    a0 = i * (M + 1) + j
                    faces.append((a0, a0 + M + 1, a0 + M + 2, a0 + 1))
            paint(_link('Lid', verts, faces, skin, True), lambda p: (0.94, 0.86, 0.85), 0.04)
        lid(True); lid(False)
        lash = [(ex + k * 0.0115, ey + 0.0058 * (1 - k * k), ez + math.sqrt(max(0.0, 0.0126 ** 2 - (k * 0.0115) ** 2 - (0.0058 * (1 - k * k)) ** 2))) for k in (-1, -0.66, -0.33, 0, 0.33, 0.66, 1)]
        before = set(bpy.context.collection.objects)
        limb('Lash', lash, [0.00075] * 7, hairm, 6)
        for o in [o for o in bpy.context.collection.objects if o not in before]: paint(o)
        # ears: a solid shell with a soft rim and a shaded hollow
        orb('EarShell', (s * 0.0765, HY - 0.002, -0.004), (0.0065, 0.028, 0.0175), skin, 24, lambda p: (0.98, 0.9, 0.88))
        pts = [(s * 0.0815, HY + dy, dz) for dy, dz in ((-0.016, 0.008), (-0.004, 0.011), (0.01, 0.0105), (0.021, 0.004), (0.0245, -0.006), (0.019, -0.015), (0.007, -0.0195), (-0.007, -0.017), (-0.019, -0.009))]
        fine = []
        for j in range(len(pts) - 1):
            p0, p1, p2, p3 = pts[max(j - 1, 0)], pts[j], pts[j + 1], pts[min(j + 2, len(pts) - 1)]
            for q in range(4):
                t = q / 4
                fine.append(tuple(0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t ** 3) for c in range(3)))
        fine.append(pts[-1])
        tube('EarRim', fine, [0.0028] * len(fine), skin, 8)
        orb('EarHollow', (s * 0.0828, HY - 0.003, 0.001), (0.0012, 0.0105, 0.0065), skin, 16, lambda p: (0.62, 0.46, 0.44))
        orb('Lobe', (s * 0.0775, HY - 0.026, 0.001), (0.0055, 0.0085, 0.0075), skin, 12)

def hair():   # a short, full cut: thick and tufted on top, faded down the sides to the nape
    def edge(x, z):   # how low the hair comes at this place round the head
        side = smooth(0.05, 0.072, abs(x))
        front = 0.066 - 0.008 * (abs(x) / 0.06) ** 4                     # the hairline across the forehead
        if z > 0.045: return front
        if z > 0.012: return front - (front - 0.03) * side * smooth(0.045, 0.012, z)   # down past the temple
        return 0.03 - 0.085 * smooth(0.005, -0.075, z)                   # over the ear and down the back
    def thick(p):
        x, y, z = p
        over = y - edge(x, z)
        grow = smooth(0.0, 0.028, over)                                   # thin at the edge
        top = smooth(0.03, 0.095, y)
        tuft = noise.noise(Vector((x * 190, y * 190, z * 190)))
        fine = noise.noise(Vector((x * 560, y * 430, z * 560)))
        return -0.0022 + 0.004 * smooth(-0.004, 0.004, over) + grow * (0.006 + 0.014 * top + 0.0065 * top * tuft + 0.0028 * fine)
    def strands(p):   # streaks of lighter and darker hair
        k = 1.0 + 0.9 * noise.noise(Vector((p[0] * 420, (p[1] - HY) * 120, p[2] * 420)))
        k = max(0.4, min(1.0, k - 0.25))
        return (k, k * 0.94, k * 0.9)
    o = head_mesh('HairTop', hairm, thick, lambda c: c[1] - HY > edge(c[0], c[2]) - 0.007, strands, seg=170, rows=130)

def cap():
    head_mesh('CapCrown', capm, 0.013, lambda c: c[1] - HY > 0.047 - max(0, -c[2]) * 0.3, seg=72, rows=56)
    verts, faces = [], []
    N = 24
    for row, (d, drop) in enumerate(((0.0, 0.0), (0.045, -0.006), (0.075, -0.014))):
        for i in range(N + 1):
            a = (i / N - 0.5) * 2.0
            verts.append((math.sin(a) * 0.078 * (1 + d * 1.5), HY + 0.052 + drop - 0.012 * abs(math.sin(a)) * row, math.cos(a) * 0.094 + d * math.cos(a)))
    for row in range(2):
        for i in range(N):
            a = row * (N + 1) + i
            faces.append((a, a + 1, a + N + 2, a + N + 1))
    o = _link('Peak', verts, faces, capm, True)
    so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = 0.005; so.offset = 0
    paint(o)

face_parts = group_of(face)
hang(face_parts, head_pivot)
for name, make in (('Hair', hair), ('Cap', cap)):
    holder = joint(name, (0, HY, 0), head_pivot)
    hang(group_of(make), holder)

# ------------------------------------------------------------------ arms and hands
for s, side in ((1, 'L'), (-1, 'R')):
    shoulder = joint('Shoulder' + side, (s * 0.195, 1.435, -0.008), spine)
    elbow = joint('Elbow' + side, (s * 0.232, 1.145, -0.012), shoulder)
    def upper(s=s):
        loft('UpperArm', [(1.125, s * 0.234, -0.012, 0.042, 0.042), (1.18, s * 0.231, -0.012, 0.045, 0.047), (1.3, s * 0.222, -0.008, 0.053, 0.056),
                          (1.39, s * 0.212, -0.008, 0.062, 0.063), (1.45, s * 0.19, -0.008, 0.058, 0.06), (1.478, s * 0.165, -0.008, 0.028, 0.032)], jacket, seg=28, wrinkle=0.07)
    hang(group_of(upper), shoulder)
    def fore(s=s):
        loft('ForeArm', [(0.905, s * 0.245, 0.006, 0.032, 0.031), (0.99, s * 0.242, 0.0, 0.038, 0.039), (1.09, s * 0.236, -0.01, 0.045, 0.047), (1.16, s * 0.232, -0.012, 0.043, 0.044)], jacket, seg=24, wrinkle=0.09)
        loft('Cuff', [(0.893, s * 0.245, 0.007, 0.035, 0.033), (0.918, s * 0.245, 0.006, 0.036, 0.034)], jacket, seg=24, caps=False)
        loft('Wrist', [(0.862, s * 0.247, 0.009, 0.021, 0.03), (0.9, s * 0.245, 0.007, 0.022, 0.028)], skin, seg=20, grain=0.06)
        loft('Palm', [(0.79, s * 0.248, 0.014, 0.014, 0.037), (0.815, s * 0.248, 0.013, 0.018, 0.043), (0.85, s * 0.247, 0.01, 0.02, 0.036), (0.87, s * 0.247, 0.009, 0.018, 0.028)], skin, seg=24, pw=0.8, grain=0.06)
        for k, (dz, ln) in enumerate(((0.038, 0.066), (0.014, 0.076), (-0.01, 0.072), (-0.031, 0.056))):
            tube('Finger', [(s * 0.248, 0.797, dz), (s * 0.243, 0.797 - ln * 0.55, dz * 1.04 + 0.002), (s * 0.232, 0.797 - ln, dz * 1.06 + 0.004)], [0.0098, 0.0088, 0.0072], skin, 10)
        tube('Thumb', [(s * 0.243, 0.846, 0.038), (s * 0.233, 0.815, 0.062), (s * 0.227, 0.786, 0.068)], [0.015, 0.011, 0.0085], skin, 10)
    hang(group_of(fore), elbow)
    joint('Hand' + side, (s * 0.23, 0.79, 0.03), elbow)

# ------------------------------------------------------------------ legs and sneakers
for s, side in ((1, 'L'), (-1, 'R')):
    hip = joint('Hip' + side, (s * 0.092, 0.94, -0.006), root)
    knee = joint('Knee' + side, (s * 0.097, 0.505, 0.0), hip)
    def thigh(s=s):
        loft('Thigh', [(0.47, s * 0.097, 0.001, 0.0545, 0.0565), (0.56, s * 0.097, 0.0, 0.058, 0.061), (0.7, s * 0.095, -0.002, 0.07, 0.076),
                       (0.84, s * 0.092, -0.008, 0.084, 0.092), (0.93, s * 0.086, -0.012, 0.079, 0.088), (0.985, s * 0.075, -0.012, 0.055, 0.055)], jeans, seg=32, wrinkle=0.045)
    hang(group_of(thigh), hip)
    def shin(s=s):
        loft('Shin', [(0.095, s * 0.099, 0.0, 0.052, 0.058), (0.14, s * 0.099, 0.0, 0.048, 0.053), (0.25, s * 0.099, -0.006, 0.05, 0.054), (0.36, s * 0.098, -0.012, 0.057, 0.064),
                      (0.47, s * 0.097, 0.0, 0.055, 0.057), (0.515, s * 0.097, 0.0, 0.047, 0.049)], jeans, seg=32, wrinkle=0.06)
        loft('Ankle', [(0.07, s * 0.099, -0.004, 0.038, 0.044), (0.11, s * 0.099, 0.0, 0.036, 0.04)], tee, seg=20, caps=False)
        loft('Sole', [(0.0, s * 0.1, 0.048, 0.058, 0.138), (0.012, s * 0.1, 0.048, 0.064, 0.146), (0.035, s * 0.1, 0.048, 0.063, 0.144)], sole, seg=36, pw=0.82, grain=0.04)
        loft('Sneaker', [(0.032, s * 0.1, 0.048, 0.059, 0.139), (0.058, s * 0.1, 0.045, 0.058, 0.134), (0.078, s * 0.1, 0.025, 0.054, 0.108), (0.1, s * 0.1, 0.002, 0.05, 0.074), (0.125, s * 0.1, -0.006, 0.046, 0.056)], shoe, seg=36, pw=0.88, grain=0.04)
        for k in range(4):
            tube('Lace', [(s * 0.1 - 0.024, 0.104 - k * 0.008, 0.062 + k * 0.02), (s * 0.1 + 0.024, 0.104 - k * 0.008, 0.062 + k * 0.02)], [0.0035, 0.0035], tee, 6)
    hang(group_of(shin), knee)

export(OUT)
