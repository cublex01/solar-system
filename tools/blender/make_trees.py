# Builds the city trees: a real trunk with root flare and branching limbs, and a crown of leaf sprays set round the branch tips.
# Exports models/tree-round.glb, tree-tall.glb and tree-bush.glb. Meshes named Trunk* are bark; Leaf* are the leaf cards (with uvs).
# The app tints the leaves and gives them its leaf texture.   Run:  blender --background --python tools/blender/make_trees.py
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
from bl import _link

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')

def tree(kind):
    rnd = random.Random({'round': 11, 'tall': 23, 'bush': 5}[kind])
    bark = mat('Bark', 0x6a4c34, 0.0, 0.95); leaf = mat('Leaf', 0x5f9a3c, 0.0, 0.8)
    tips = []
    def branch(p, d, length, r, depth):
        """grow a limb from p along d; split near the end until depth runs out"""
        d = d.normalized(); mid = p + d * length * 0.5 + Vector((rnd.uniform(-1, 1), rnd.uniform(-0.3, 0.3), rnd.uniform(-1, 1))) * length * 0.1
        end = p + d * length
        limb('TrunkLimb', [tuple(p), tuple(mid), tuple(end)], [r, r * 0.8, r * 0.62], bark, 7, False)
        if depth == 0:
            tips.append(end); return
        n = 2 if depth > 1 else 3
        for k in range(n):
            a = rnd.uniform(0, math.tau); spread = rnd.uniform(0.35, 0.7)
            side = Vector((math.cos(a), 0, math.sin(a)))
            nd = (d + side * spread + Vector((0, 0.15, 0))).normalized()
            branch(end, nd, length * rnd.uniform(0.62, 0.8), r * 0.58, depth - 1)
    if kind == 'round':
        turned_y('Trunk', [(0.58, 0.0), (0.44, 0.35), (0.32, 0.9), (0.27, 2.0), (0.23, 3.4), (0.2, 4.4)], bark, (0, 0, 0), 12)
        for k in range(5):
            a = k / 5 * math.tau + rnd.uniform(-0.3, 0.3)
            limb('Root', [(math.cos(a) * 0.5, 0.0, math.sin(a) * 0.5), (math.cos(a) * 0.38, 0.35, math.sin(a) * 0.38)], [0.11, 0.08], bark, 6, False)
        for k in range(6):
            a = k / 6 * math.tau + rnd.uniform(-0.3, 0.3)
            branch(Vector((0, 3.9 + rnd.uniform(0, 0.8), 0)), Vector((math.cos(a) * 0.8, 1.0, math.sin(a) * 0.8)), 1.9, 0.14, 2)
        cx, cy, rx, ry, size, n = 0.0, 6.3, 3.3, 2.6, 2.7, 110
    elif kind == 'tall':
        turned_y('Trunk', [(0.4, 0.0), (0.3, 0.4), (0.2, 1.4), (0.15, 3.0), (0.13, 3.4)], bark, (0, 0, 0), 10)
        for k in range(7):
            a = k / 7 * math.tau
            branch(Vector((0, 2.6 + k * 0.45, 0)), Vector((math.cos(a) * 0.45, 1.0, math.sin(a) * 0.45)), 1.6 + k * 0.1, 0.07, 1)
        cx, cy, rx, ry, size, n = 0.0, 6.2, 1.5, 4.6, 2.1, 100
    else:
        for k in range(7):
            a = k / 7 * math.tau
            branch(Vector((0, 0, 0)), Vector((math.cos(a) * 0.55, 1.0, math.sin(a) * 0.55)), 0.6, 0.03, 1)
        cx, cy, rx, ry, size, n = 0.0, 0.65, 1.2, 0.75, 1.1, 34
    # leaf sprays: half set round the branch tips, the rest over the crown shell
    verts, faces, uvs = [], [], []
    def card(c, s):
        t = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))); t.normalize()
        out = Vector((c[0] - cx, c[1] - cy, c[2])).normalized() if (c[0] or c[2]) else Vector((0, 1, 0))
        u = t.cross(out).normalized() if t.cross(out).length > 0.01 else Vector((1, 0, 0)); v = out.cross(u).normalized()
        v = (v + out * rnd.uniform(-0.4, 0.4)).normalized()
        base = len(verts)
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            verts.append(tuple(Vector(c) + u * sx * s / 2 + v * sy * s / 2))
        faces.append((base, base + 1, base + 2, base + 3))
    for i in range(n):
        if kind != 'bush' and tips and i % 2 == 0:
            tip = tips[i // 2 % len(tips)]
            c = tuple(tip + Vector((rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.8), rnd.uniform(-1, 1))) * size * 0.28)
        else:
            u = rnd.uniform(-1, 1); a = rnd.uniform(0, math.tau); s = math.sqrt(1 - u * u); k = 1 - rnd.random() * 0.3
            c = (cx + s * math.cos(a) * rx * k, cy + u * ry * k, s * math.sin(a) * rx * k)
        card(c, size * rnd.uniform(0.85, 1.15))
    o = _link('Leaf', verts, faces, leaf, False)
    uv = o.data.uv_layers.new(name='UVMap')
    for poly in o.data.polygons:
        for li, (cu, cv) in zip(poly.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[li].uv = (cu, cv)

for kind in ('round', 'tall', 'bush'):
    reset()
    tree(kind)
    export(os.path.join(OUT, 'tree-%s.glb' % kind))
