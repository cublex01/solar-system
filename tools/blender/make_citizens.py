# Builds the people of the Nibiran cities as 3D figures and exports models/citizen-<kind>.glb
# (feet at y = 0, facing +Z, shoulders at y = 1.99, like the figures drawn in code). Parts named ArmL* / ArmR* are swung by the app
# when the figure walks; materials named Wool* get the fringed-cloth look. Run:  blender --background --python tools/blender/make_citizens.py
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
from bl import _link
from rigbase import make_base, tree_of, transfer_weights, turn
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')
SKIN = 0xb97c52

KINDS = {
    'god1': dict(robe=0x1c3a86, robe2=0x2a50a8, shawl=0xd8c8a4, horns=3, beard=True, arms=('hang', 'hang')),
    'god2': dict(robe=0x8c2418, robe2=0xaa3c1e, shawl=0x1d3562, horns=2, beard=True, arms=('clasp', 'clasp')),
    'god3': dict(robe=0xded2b8, robe2=0xc6b48c, shawl=0x8c2a20, horns=4, beard=True, tiers=False, white=True, arms=('hang', 'hang')),
    'goddess1': dict(robe=0x7c1e3c, robe2=0xa03052, shawl=0xe4d2a8, horns=2, female=True, arms=('clasp', 'clasp')),
    'goddess2': dict(robe=0x12606a, robe2=0x1e848c, shawl=0xd8c492, horns=2, female=True, arms=('hang', 'hang'), hair=0x1c100c),
    'goddess3': dict(robe=0xe2dac8, robe2=0xcabc9c, shawl=0x26367e, horns=3, female=True, tiers=False, white=True, arms=('clasp', 'clasp')),
    'sage': dict(robe=0x8a2418, robe2=0x8a2418, shawl=0xd8c8a4, horns=3, beard=True, tiers=False, wing=(0x163478, 0x1f7a8a, 0xb8d8d0), cloak=0x1c3a86, arms=('raise', 'hang')),
    'eagle': dict(robe=0xd8caa8, robe2=0xd8caa8, shawl=0x8c2a20, tiers=False, bird=True, wing=(0x4a2c14, 0x9a6a2c, 0xe8d0a0), cloak=0x5a1c16, arms=('raise', 'hang')),
}


def feather(name, root, direction, length, width, m, curl=0.0):
    """a curved, pointed feather laid flat from root along direction (both in app axes)"""
    d = Vector(direction).normalized(); up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    side = d.cross(up).normalized(); n = 7; verts = []; faces = []
    for i in range(n + 1):
        t = i / n; w = width * math.sin(math.pi * min(1.0, 0.18 + t * 0.82)) * (1 - 0.35 * t)
        c = Vector(root) + d * length * t + Vector((0, 0, 1)) * (-curl * t * t * length)
        verts.append(tuple(c + side * w)); verts.append(tuple(c - side * w))
    for i in range(n):
        a = i * 2
        faces.append((a, a + 1, a + 3, a + 2))
    o = _link(name, verts, faces, m, True)
    return o

def back_depth(y):
    """how far behind the middle the robe's back surface is at height y"""
    if y > 1.15: return 0.22 * 0.68 + 0.02
    return (0.19 + (1.15 - y) * 0.27) * 0.82 + 0.015

def body_radius(y):
    """half-width of the robe at height y (the skirt tiers below the belt)"""
    if y > 1.15: return 0.3 if y > 1.8 else 0.19 + (y - 1.15) * 0.17
    return 0.2 + (1.15 - y) * 0.2

def ribbon(name, path, width, m, front=True, gold=None):
    """a flat band of cloth lying over the chest (or back) along the (x, y) path"""
    sgn = 1 if front else -1
    def z_at(x, y):
        rx = body_radius(y); zs = 0.7 if y > 1.15 else 0.82
        return sgn * (zs * math.sqrt(max(0.0, rx * rx - min(x * x, rx * rx * 0.98))) + 0.014)
    left, right = [], []
    for i, (x, y) in enumerate(path):
        a = path[max(0, i - 1)]; b = path[min(len(path) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]; ln = math.hypot(dx, dy) or 1.0
        px, py = -dy / ln * width / 2, dx / ln * width / 2
        for sd, store in ((1, left), (-1, right)):
            qx, qy = x + px * sd, y + py * sd
            store.append((qx, qy, z_at(qx, qy)))
    verts = left + right; n = len(path); faces = []
    for i in range(n - 1): faces.append((i, i + 1, n + i + 1, n + i))
    o = _link(name, verts, faces, m, True)
    o.data.materials[0].use_backface_culling = False
    if gold:
        for store in (left, right):
            for i in range(n - 1): rod(name + 'Edge', (store[i][0], store[i][1], store[i][2] + sgn * 0.003), (store[i + 1][0], store[i + 1][1], store[i + 1][2] + sgn * 0.003), 0.004, gold, 5)
    return o

def o_panel(o, a, b):
    return b

def oriented_blob(name, c, radii, ax, ay, az, m, seg=16):
    """an ellipsoid centred on c whose radii run along the unit vectors ax, ay, az"""
    o = blob(name, (0, 0, 0), (radii[0], radii[1], radii[2]), m, 0.0, seg)
    for v in o.data.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y          # local (across, along, thick) as the blob drew them
        w = Vector(c) + ax * x + ay * y + az * z
        v.co = T(w.x, w.y, w.z)
    return o

def fuse(names, newname, voxel=0.0042):
    """join the pieces and re-mesh them into one watertight, smoothed surface (no seams or lumps where parts overlap)"""
    objs = [bpy.data.objects[n] for n in names]
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    md = ob.modifiers.new('fuse', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = voxel; md.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier='fuse')
    sm = ob.modifiers.new('soft', 'SMOOTH'); sm.factor = 0.6; sm.iterations = 10
    bpy.ops.object.modifier_apply(modifier='soft')
    dm = ob.modifiers.new('lite', 'DECIMATE'); dm.ratio = 0.45
    bpy.ops.object.modifier_apply(modifier='lite')
    for p in ob.data.polygons: p.use_smooth = True
    ob.name = newname
    return ob

def hand(name, side, pose, elbow, wrist, skin):
    """a relaxed hand: a flattened palm with a wrist, four fingers of three joints that curl gently towards the palm, and a thumb"""
    d = (Vector(wrist) - Vector(elbow)).normalized()
    n = {'hang': Vector((-side, 0, 0)), 'clasp': Vector((-side, 0, 0.0)), 'raise': Vector((0, 0, 1))}[pose]     # which way the palm faces
    t = {'hang': Vector((0, 0, 1)), 'clasp': Vector((0, 1, 0)), 'raise': Vector((-side, 0, 0))}[pose]            # which way the thumb lies
    n = (n - d * n.dot(d)).normalized()
    u = (t - d * t.dot(d) - n * t.dot(n))
    u = u.normalized() if u.length > 1e-3 else d.cross(n).normalized()                                          # towards the thumb side, across the palm
    w = Vector(wrist); K = 1.3   # a hand reads better a little large on a figure this tall
    oriented_blob(name + 'Palm', w + d * 0.05 * K, (0.043 * K, 0.056 * K, 0.02 * K), u, d, n, skin, 18)
    oriented_blob(name + 'Heel', w + (d * 0.012 + u * 0.018) * K, (0.036 * K, 0.03 * K, 0.022 * K), u, d, n, skin, 12)
    oriented_blob(name + 'Thenar', w + (d * 0.04 + u * 0.034) * K, (0.022 * K, 0.04 * K, 0.018 * K), u, d, n, skin, 10)
    lengths = tuple(x * K for x in (0.074, 0.082, 0.077, 0.062))
    for k, ln in enumerate(lengths):
        base = w + (d * 0.1 + u * (0.033 - k * 0.0222)) * K
        curl0 = 0.04 + 0.05 * k
        pts = [base]; cur = base; ang = curl0
        for j, frac in enumerate((0.46, 0.3, 0.24)):
            ang += 0.1 + 0.07 * j
            dirv = d * math.cos(ang) + n * math.sin(ang)
            cur = cur + dirv * ln * frac; pts.append(cur)
        limb(name + 'Finger', [tuple(p) for p in pts], [(0.0105 - k * 0.0006) * K, (0.0092 - k * 0.0006) * K, (0.0078 - k * 0.0005) * K, (0.0058 - k * 0.0004) * K], skin, 8, True)
    # the thumb leaves the base of the palm to the side and lies a little over it
    tb = w + (d * 0.03 + u * 0.04) * K
    td1 = (u * 0.75 + d * 0.55 + n * 0.1).normalized(); td2 = (u * 0.35 + d * 0.8 + n * 0.45).normalized()
    p1 = tb + td1 * 0.04 * K; p2 = p1 + td2 * 0.034 * K; p3 = p2 + (td2 + n * 0.3).normalized() * 0.026 * K
    limb(name + 'Thumb', [tuple(tb), tuple(p1), tuple(p2), tuple(p3)], [0.0135 * K, 0.012 * K, 0.0105 * K, 0.0075 * K], skin, 8, True)

def arm_pts(hi, s, pose):
    """shoulder, upper arm, elbow, wrist of one arm in the pose it is built in (the skeleton is built through the same points)"""
    sh = (s * (hi - 0.02), 1.96, 0.0)
    if pose == 'clasp': return [sh, (s * (hi + 0.07), 1.7, 0.06), (s * 0.28, 1.55, 0.26), (s * 0.05, 1.5, 0.36)]
    if pose == 'raise': return [sh, (s * (hi + 0.1), 1.8, 0.1), (s * (hi + 0.14), 1.92, 0.3), (s * (hi + 0.08), 2.18, 0.36)]
    return [sh, (s * (hi + 0.06), 1.72, 0.03), (s * (hi + 0.06), 1.46, 0.1), (s * (hi + 0.02), 1.3, 0.16)]

def build(o):
    female = o.get('female'); tiers = o.get('tiers', True)
    skin = mat('Skin', SKIN, 0.0, 0.58); gold = mat('Gold', 0xe0a836, 0.95, 0.28)
    robe = mat('WoolRobe', o['robe'], 0.0, 0.85); cloth = mat('Robe', o['robe'], 0.0, 0.7); robe2 = mat('WoolRobe2', o['robe2'], 0.0, 0.85)
    shawl = mat('Shawl', o['shawl'], 0.0, 0.8); hair = mat('Hair', o.get('hair', 0x34231a), 0.1, 0.55)
    white = mat('Sclera', 0xf0eadc, 0, 0.25); iris = mat('Iris', 0x7a4a14, 0.2, 0.1, 0.5); lip = mat('Lip', 0x8e4a3c, 0, 0.5)
    hi = 0.26 if female else 0.3   # half-width of the shoulders
    # ---- the body, a bodice and a long skirt in tiers
    turned_y('Bodice', [(0.075, 2.17), (0.11, 2.14), (0.17, 2.1), (hi - 0.03, 2.04), (hi + 0.005, 1.94), (hi, 1.8), (hi - 0.05, 1.55), (0.19, 1.3), (0.19, 1.15)], cloth, (0, 0, 0), 40, (1, 0.7))
    for sd in (-1, 1): blob('Shoulder', (sd * (hi - 0.015), 1.97, 0.0), (0.085, 0.075, 0.08), cloth, 0, 16)
    turned_y('Collar', [(0.088, 2.2), (0.095, 2.17), (0.12, 2.12)], gold, (0, 0, 0), 28, (1, 0.9))
    turned_y('Belt', [(0.2, 1.2), (0.205, 1.12)], gold, (0, 0, 0), 36, (1, 0.7))
    if tiers:
        n = 4; top = 1.14
        for i in range(n):
            yt = top - i * 0.285; yb = yt - 0.3; rt = 0.2 + i * 0.075; rb = rt + 0.11
            turned_y('Tier', [(rt, yt), (rt + 0.03, yt - 0.04), (rb - 0.02, yb + 0.05), (rb, yb)], robe if i % 2 == 0 else robe2, (0, 0, 0), 40, (1, 0.82))
            turned_y('Fringe', [(rb - 0.01, yb + 0.02), (rb + 0.012, yb - 0.02)], gold, (0, 0, 0), 40, (1, 0.82))
            turned_y('TierEdge', [(rt, yt), (rt + 0.025, yt - 0.02)], gold, (0, 0, 0), 40, (1, 0.82))
    else:
        turned_y('Skirt', [(0.19, 1.15), (0.24, 0.8), (0.33, 0.4), (0.4, 0.06), (0.41, 0.0)], robe, (0, 0, 0), 40, (1, 0.82))
        turned_y('Hem', [(0.405, 0.1), (0.415, 0.0)], gold, (0, 0, 0), 40, (1, 0.82))
        def skirt_r(y): return 0.19 + (1.15 - y) * (0.21 / 0.35) if y > 0.8 else (0.24 + (0.8 - y) * (0.09 / 0.4) if y > 0.4 else 0.33 + (0.4 - y) * (0.07 / 0.34))
        for k in range(4):
            y = 0.95 - k * 0.22; r0 = skirt_r(y) + 0.006
            turned_y('Band', [(r0, y + 0.02), (r0 + 0.004, y), (r0, y - 0.02)], gold, (0, 0, 0), 40, (1, 0.82))
    # a shawl across the chest and down to the hip, with a tassel
    def sash(t): return (-hi + 0.06 + t * (hi + 0.18), 2.02 - t * 1.0)
    ribbon('Shawl', [sash(i / 10) for i in range(11)], 0.11, shawl, True, gold)
    limb('Tassel', [(0.12, 1.02, 0.19), (0.12, 0.84, 0.205)], [0.016, 0.01], gold, 8, False)
    # the shawl wraps round to the back, with a back panel, a knotted belt and gold pleat lines down the robe
    ribbon('ShawlBack', [(hi - 0.06 - i / 10 * (hi + 0.12), 2.02 - i / 10 * 0.95) for i in range(11)], 0.11, shawl, False, gold)
    if not o.get('wing'):  # a short mantle over the shoulders gives the back its own shape
        turned_y('Mantle', [(0.3, 2.02), (0.33, 1.8), (0.37, 1.45), (0.4, 1.22)], shawl, (0, -0.09, -0.07), 30, (1, 0.42))
        turned_y('MantleEdge', [(0.395, 1.24), (0.405, 1.2)], gold, (0, -0.09, -0.07), 30, (1, 0.42))
    blob('BeltKnot', (0, 1.17, -0.17), (0.07, 0.05, 0.04), gold, 0, 12)
    for sx in (-1, 1): limb('BeltTail', [(sx * 0.03, 1.15, -0.18), (sx * 0.06, 0.9, -0.24)], [0.02, 0.012], gold, 6, False)
    # ---- the arms
    def arm(s, pose):
        name = 'ArmL' if s < 0 else 'ArmR'
        pts = arm_pts(hi, s, pose)
        limb(name + 'Sleeve', pts[:3], [0.078, 0.07, 0.06], cloth, 12, True)
        before = set(bpy.data.objects.keys())
        limb(name + 'Fore', pts[2:], [0.045, 0.034], skin, 10, True)
        hand(name, s, pose, pts[2], pts[3], skin)
        fuse([n for n in bpy.data.objects.keys() if n not in before], name + 'Hand')   # forearm, palm, fingers and thumb become one smooth surface
        limb(name + 'Cuff', pts[2:3] + [tuple((a + b) / 2 for a, b in zip(pts[2], pts[3]))], [0.062, 0.055], gold, 10, False)
        return pts[3]
    held = {s: arm(s, o['arms'][1 if s > 0 else 0]) for s in (-1, 1)}
    if o['arms'][1] == 'raise':   # a golden vessel held up
        h = held[1]; blob('Cup', (h[0], h[1] + 0.07, h[2]), (0.07, 0.06, 0.07), gold, 0, 14)
    # ---- the head
    if o.get('bird'):
        eagle_head(o, skin, gold)
    else:
        blob('Head', (0, 2.38, 0.008), (0.115, 0.155, 0.13), skin, 0, 32)
        blob('Chin', (0, 2.27, 0.05), (0.07, 0.06, 0.07), skin, 0, 16)
        blob('Nose', (0, 2.34, 0.13), (0.017, 0.045, 0.034), skin, 0, 12)
        for s in (-1, 1):
            blob('EyeWhite', (s * 0.047, 2.4, 0.118), (0.021, 0.011, 0.011), white, 0, 10)
            blob('Iris', (s * 0.047, 2.4, 0.127), (0.011, 0.011, 0.005), iris, 0, 8)
            box('Brow', (0.055, 0.008, 0.012), (s * 0.048, 2.435, 0.118), hair, rot=(0, 0, s * -0.1))
            blob('Ear', (s * 0.116, 2.37, 0.0), (0.012, 0.04, 0.026), skin, 0, 8)
        box('Lips', (0.045, 0.01, 0.012), (0, 2.275, 0.128), lip, bevel=0.003)
        # hair: a smooth mass behind and above the face (nothing over the face itself), and a rounded beard with ridged tiers
        blob('HairMass', (0, 2.44, -0.045), (0.128, 0.14, 0.118), hair, 0, 28)
        blob('HairBack', (0, 2.3, -0.075), (0.12, 0.2, 0.1), hair, 0, 24)
        for sd in (-1, 1): blob('Sideburn', (sd * 0.108, 2.33, 0.03), (0.022, 0.085, 0.05), hair, 0, 12)
        if female:
            for k in range(12):
                a = math.pi + (k / 11 - 0.5) * 2.2
                limb('Lock', [(math.sin(a) * 0.12, 2.3, math.cos(a) * 0.12), (math.sin(a) * 0.16, 2.0, math.cos(a) * 0.16 - 0.03), (math.sin(a) * 0.17, 1.7, math.cos(a) * 0.15 - 0.06)], [0.03, 0.034, 0.012], hair, 8, False)
        if o.get('beard'):
            turned_y('Beard', [(0.001, 2.31), (0.075, 2.29), (0.092, 2.2), (0.08, 2.1), (0.04, 2.02), (0.001, 1.98)], hair, (0, 0, 0.065), 24, (1, 0.62))
            for r in range(4):
                y = 2.24 - r * 0.07; rr = 0.1 - r * 0.012
                turned_y('BeardTier', [(rr, y + 0.02), (rr + 0.012, y), (rr, y - 0.02)], hair, (0, 0, 0.068), 24, (1, 0.64))
            blob('Mustache', (0, 2.292, 0.128), (0.05, 0.013, 0.02), hair, 0, 10)
        # the tall gold cap with its stacked horns
        h = o.get('horns', 3); cap_top = 2.5 + 0.06 * h + 0.04
        turned_y('Cap', [(0.138, 2.46), (0.15, 2.5), (0.158, 2.56), (0.15, cap_top), (0.001, cap_top + 0.02)], gold, (0, 0, 0.0), 32)
        for k in range(h):
            y = 2.5 + 0.06 * k
            turned_y('HornBand', [(0.15 + 0.004 * k, y), (0.162 + 0.004 * k, y + 0.03), (0.15 + 0.004 * k, y + 0.06)], gold, (0, 0, 0), 32)
        blob('Knob', (0, cap_top + 0.045, 0), (0.026, 0.026, 0.026), gold, 0, 10)
    # ---- wings and cloaks of the sages
    if o.get('wing'):
        wm = [mat('Wing%d' % f, col, 0.1, 0.6) for f, col in enumerate(o['wing'])]
        for wmat in wm: wmat.use_backface_culling = False
        for sx in (-1, 1):
            root = (sx * 0.18, 1.88, -0.17)
            # three rows of feathers fanned out from the shoulder blade: long flight feathers, shorter coverts, then the small ones near the body
            for row, (ln, wd, col, spread) in enumerate(((0.95, 0.075, 0, 1.55), (0.62, 0.065, 1, 1.35), (0.34, 0.055, 2, 1.1))):
                nf = 9 - row * 2
                for k in range(nf):
                    t = k / (nf - 1)
                    ang = -0.25 + t * spread          # from pointing up-and-out to down-and-out
                    dirv = (sx * math.cos(ang) * 0.9, math.sin(ang) * -1.0 + 0.55, -0.35 - 0.25 * row)
                    feather('Feather', (root[0], root[1] - row * 0.02, root[2] - row * 0.012), dirv, ln * (1 - 0.25 * abs(t - 0.4)), wd, wm[col], 0.25)
            limb('WingBone', [root, (sx * 0.46, 2.12, -0.3), (sx * 0.7, 1.95, -0.42)], [0.035, 0.026, 0.016], mat('WingBone', o['wing'][0], 0.0, 0.6), 8, True)
        turned_y('Cloak', [(0.2, 1.98), (0.25, 1.7), (0.33, 1.2), (0.43, 0.5), (0.5, 0.06)], mat('WoolCloak', o['cloak'], 0, 0.85), (0, -0.09, -0.1), 28, (1, 0.45), smooth=True)

def eagle_head(o, skin, gold):
    fm = mat('EagleHead', 0xf2ece0, 0.0, 0.7); dark = mat('EagleDark', 0x5a3c20, 0.0, 0.7); beak = mat('Beak', 0xe3b32c, 0.2, 0.35)
    eye = mat('EagleEye', 0xf0b818, 0.2, 0.1, 0.6); pupil = mat('Pupil', 0x050505, 0, 0.2)
    # a neck of layered ruff feathers rising from the shoulders, then the head
    for i, (y0, r0) in enumerate(((2.1, 0.13), (2.18, 0.115), (2.26, 0.1), (2.33, 0.088))):
        turned_y('Ruff', [(r0, y0), (r0 + 0.012, y0 - 0.015), (r0 - 0.02, y0 + 0.1)], fm if i % 2 == 0 else dark, (0, 0, 0.0), 24)
    blob('Head', (0, 2.43, 0.02), (0.108, 0.125, 0.135), fm, 0, 26)
    blob('Crown', (0, 2.5, -0.01), (0.1, 0.07, 0.11), fm, 0, 16)
    for s_ in (-1, 1):
        blob('Brow', (s_ * 0.07, 2.47, 0.095), (0.04, 0.014, 0.045), dark, s_ * 0.35, 10)
        blob('Eye', (s_ * 0.078, 2.44, 0.1), (0.026, 0.026, 0.018), eye, 0, 12)
        blob('Pupil', (s_ * 0.088, 2.44, 0.113), (0.011, 0.011, 0.008), pupil, 0, 8)
        blob('Cheek', (s_ * 0.075, 2.38, 0.07), (0.04, 0.05, 0.05), fm, 0, 10)
    # a strong hooked beak, upper and lower
    limb('Beak', [(0, 2.41, 0.1), (0, 2.4, 0.2), (0, 2.37, 0.285), (0, 2.31, 0.315)], [0.055, 0.046, 0.032, 0.006], beak, 14, False)
    limb('BeakLow', [(0, 2.37, 0.1), (0, 2.36, 0.2), (0, 2.34, 0.26)], [0.04, 0.03, 0.012], beak, 10, False)
    for k in range(5):  # a crest of head feathers
        feather_f = (0, 2.52, -0.03 - k * 0.012)
        feather('Crest', feather_f, (0, 0.5 - k * 0.04, -0.7 - k * 0.1), 0.17 - k * 0.012, 0.022, dark, 0.4)
    turned_y('Halo', [(0.14, 2.58), (0.15, 2.6), (0.14, 2.62)], gold, (0, 0, 0.0), 28)


# ---------------------------------------------------------------- rig and walk cycle
# Every piece is joined into one mesh, weighted to a skeleton (hips, spine, head, thighs, shins, arms, wings) and walked through one full
# cycle in place. Each frame of the cycle is kept as a shape key, so the app can play the real deformed walk on a whole crowd.
FRAMES = 12
LOWER = ('Tier', 'TierEdge', 'Fringe', 'Skirt', 'Hem', 'Band', 'Cloak', 'Tassel', 'BeltTail')

def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))) if a != b else 0.0
    return t * t * (3 - 2 * t)

LEGS = {'R': 1, 'L': -1}

def lower_weights(name, ax, ay):
    """skirts, tiers and cloaks: mostly with the hips, the legs only gently move the cloth below the knee"""
    legw = sstep(1.2, 0.5, ay) * (0.2 if name.startswith('Cloak') else 0.38)
    r = sstep(-0.1, 0.1, ax); shin = sstep(0.85, 0.3, ay)
    return {'Pelvis': 1 - legw, 'ThighR': legw * r * (1 - shin), 'ShinR': legw * r * shin, 'ThighL': legw * (1 - r) * (1 - shin), 'ShinL': legw * (1 - r) * shin}

def rig_and_bake(o, arms):
    hi = 0.26 if o.get('female') else 0.3
    skin = bpy.data.materials['Skin']
    body, arm = make_base(skin, hi, {s: arm_pts(hi, s, arms[1 if s > 0 else 0]) for s in (-1, 1)}, bool(o.get('female')))
    kd, W = tree_of(body)
    WRIST, HANDDIR = {}, {}
    for s_, sd in ((-1, 'L'), (1, 'R')):
        pts = arm_pts(hi, s_, arms[1 if s_ > 0 else 0]); wr = Vector(T(*pts[3])); WRIST[sd] = wr
        HANDDIR[sd] = (Vector(T(*pts[3])) - Vector(T(*pts[2]))).normalized()
    objs = [x for x in bpy.context.scene.objects if x.type == 'MESH']
    for ob in objs:                                  # bake the bevels in, name the weights
        if ob is body: continue
        bpy.context.view_layer.objects.active = ob
        for md in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
        groups = {}
        for v in ob.data.vertices:
            ax, ay, az = v.co.x, v.co.z, -v.co.y
            if ob.name.startswith(('Feather', 'WingBone')): w = {('WingR' if ax > 0 else 'WingL'): 1.0}
            elif ob.name.startswith(LOWER): w = lower_weights(ob.name, ax, ay)
            elif ob.name.startswith(('ArmL', 'ArmR')):
                sd = 'L' if ob.name.startswith('ArmL') else 'R'
                w = transfer_weights(kd, W, v.co, 30, ('UpperArm' + sd, 'Forearm' + sd, 'Hand' + sd, 'Chest', 'Clav' + sd)) or {'Hand' + sd: 1.0}
                if ob.name.endswith('Hand') and not ob.name.endswith('SleeveHand'):   # the forearm, palm and fingers: whole to the forearm and hand, never to the upper arm
                    h = sstep(0.0, 0.1, (Vector(v.co) - Vector(WRIST[sd])).dot(Vector(HANDDIR[sd])))
                    w = {'Forearm' + sd: 1 - h, 'Hand' + sd: h}
            else: w = transfer_weights(kd, W, v.co)
            if sum(w.values()) < 1e-4: w = {'Pelvis': 1.0}
            for b, x in w.items():
                if x > 1e-4:
                    if b not in groups: groups[b] = ob.vertex_groups.new(name=b)
                    groups[b].add([v.index], x, 'REPLACE')
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    cit = bpy.context.active_object; cit.name = 'Citizen'
    cit.parent = arm
    md = cit.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    P = arm.pose.bones
    swing = {'hang': 0.4, 'clasp': 0.08, 'raise': 0.06}
    frames = []
    for f in range(FRAMES):
        a = f / FRAMES * math.tau
        for n, ph in (('R', 0.0), ('L', math.pi)):
            turn(P['Thigh' + n], (1, 0, 0), -0.42 * math.sin(a + ph))
            turn(P['Shin' + n], (1, 0, 0), 0.5 * max(0.0, math.cos(a + ph)) + 0.03)
            turn(P['Foot' + n], (1, 0, 0), -0.25 * max(0.0, math.cos(a + ph)) * 0.5)
            turn(P['UpperArm' + n], (1, 0, 0), 0.45 * swing[arms[1 if n == 'R' else 0]] * 2.2 * math.sin(a + ph))
            turn(P['Wing' + n], (0, 1, 0), (1 if n == 'R' else -1) * 0.12 * math.sin(2 * a + 1.0))
        P['Pelvis'].location = P['Pelvis'].bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, 0.018 * (1 - math.cos(2 * a)) * 0.5))
        turn(P['Pelvis'], (0, 0, 1), 0.05 * math.sin(a)); turn(P['Spine2'], (0, 0, 1), -0.07 * math.sin(a)); turn(P['Head'], (0, 0, 1), 0.03 * math.sin(a))
        bpy.context.view_layer.update()
        eo = cit.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = eo.to_mesh()
        frames.append([v.co.copy() for v in me.vertices]); eo.to_mesh_clear()
    # keep the frames as shape keys, drop the skeleton
    bpy.context.view_layer.objects.active = cit
    cit.modifiers.remove(cit.modifiers['Armature']); cit.parent = None
    bpy.data.objects.remove(arm)
    cit.shape_key_add(name='Rest', from_mix=False)
    for f, co in enumerate(frames):
        sk = cit.shape_key_add(name='Walk%02d' % f, from_mix=False); sk.value = 0.0
        for i, c in enumerate(co): sk.data[i].co = c
    print('verts', len(cit.data.vertices))

ONLY = [k for k in os.environ.get('CITIZENS', '').split(',') if k]   # e.g. CITIZENS=god1,sage to rebuild just those
for key, o in KINDS.items():
    if ONLY and key not in ONLY: continue
    reset()
    build(o)
    rig_and_bake(o, o['arms'])
    export(os.path.join(OUT, 'citizen-%s.glb' % key), True)
