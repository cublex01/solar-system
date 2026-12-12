"""The walk-in lab building: walls, floors, beams, ribs and furniture, with soft corner shadows baked into the vertices.

    blender --background --python tools/blender/make_lab.py     # writes models/lab.glb

The sizes match the walking limits in src/ui/building.js (lobby, corridor, round hall), so move them together.
Doors, glass, signs, screens and everything that moves stay in the app; the app gives each material its look by name."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bl
from bl import T

random.seed(7)
bl.reset()
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'lab.glb')
NAMES = {'Wall': 0xd5dce4, 'Trim': 0x8a97a8, 'Dark': 0x1b2430, 'Floor': 0xdfe6ee, 'Concrete': 0xc9cdd1,
         'HallSteel': 0x7d8a9b, 'HallFloor': 0x2a3442, 'Glow': 0x6ff2ff, 'Warm': 0xffa040, 'Lamp': 0xf2fbff, 'HallGlow': 0x6ff2ff}
M = {n: bl.mat(n, h, rough=0.5) for n, h in NAMES.items()}
HALL_Z = -36.0


def box(w, h, d, x, y, z, m, ry=0.0, bevel=0.035):
    """A bevelled block, sized and placed in the app's axes (x right, y up, z towards the door), turned by ry about y."""
    c, s = math.cos(ry), math.sin(ry)
    v = []
    for dy in (-h / 2, h / 2):
        for dx, dz in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)):
            v.append((x + dx * c + dz * s, y + dy, z - dx * s + dz * c))
    f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    small = min(w, h, d)
    return bl._link('b', v, f, M[m], False, min(bevel, small * 0.3) if bevel and small > 0.13 else 0.0)


def rod(a, b, r, m, seg=10):
    """A round bar from a to b."""
    a, b = Vector(a), Vector(b); axis = (b - a).normalized()
    side = axis.orthogonal().normalized(); other = axis.cross(side)
    v = [tuple(p + (side * math.cos(i / seg * math.tau) + other * math.sin(i / seg * math.tau)) * r) for p in (a, b) for i in range(seg)]
    f = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
    f += [tuple(range(seg - 1, -1, -1)), tuple(range(seg, 2 * seg))]
    return bl._link('r', v, f, M[m], True)


def sweep(points, w, h, m):
    """A rectangular beam following a path that stays in one upright plane."""
    pts = [Vector(p) for p in points]
    normal = (pts[1] - pts[0]).cross(pts[-1] - pts[0])
    if normal.length < 1e-6: normal = Vector((0, 0, 1))
    normal.normalize(); v = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        u = t.cross(normal).normalized()
        for su, sn in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v.append(tuple(p + u * su * h / 2 + normal * sn * w / 2))
    f = []
    for i in range(len(pts) - 1):
        for k in range(4): f.append((i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k))
    f += [(3, 2, 1, 0), tuple((len(pts) - 1) * 4 + k for k in range(4))]
    return bl._link('s', v, f, M[m], False)


def tiles(x0, x1, z0, z1, size, m, y=0.0):
    """A floor of separate bevelled slabs, so the joints catch the light."""
    nx, nz = max(1, round((x1 - x0) / size)), max(1, round((z1 - z0) / size))
    w, d = (x1 - x0) / nx, (z1 - z0) / nz
    for i in range(nx):
        for j in range(nz):
            box(w - 0.03, 0.14, d - 0.03, x0 + (i + 0.5) * w, y - 0.07, z0 + (j + 0.5) * d, m, bevel=0.015)
    box(x1 - x0, 0.04, z1 - z0, (x0 + x1) / 2, y - 0.12, (z0 + z1) / 2, 'Dark', bevel=0)


# ------------------------------------------------------------------ the front of the building
for sx in (-1, 1):
    cx = sx * 7.2
    box(10.8, 1.2, 0.6, cx, 0.6, 10.3, 'Concrete')                     # plinth under the glass
    box(10.9, 0.14, 0.78, cx, 1.24, 10.3, 'Trim')
    box(10.8, 1.8, 0.6, cx, 6.1, 10.3, 'Concrete')                     # band above it
    box(10.9, 0.14, 0.78, cx, 5.2, 10.3, 'Trim')
    for k in range(1, 4): box(0.09, 4.0, 0.3, sx * (1.8 + k * 2.7), 3.2, 10.3, 'Trim', bevel=0.02)     # mullions
    box(10.8, 0.09, 0.3, cx, 3.6, 10.3, 'Trim', bevel=0.02)
    for k in range(9): box(0.9, 0.5, 0.08, sx * (2.6 + k * 1.15), 0.55, 10.64, 'Dark')                  # vents in the plinth
box(3.6, 3.2, 0.6, 0, 5.4, 10.3, 'Concrete')
for x in (-12.5, -1.95, 1.95, 12.5):                                     # pilasters with feet, capitals and a light slot
    box(0.5, 7.0, 0.85, x, 3.5, 10.4, 'Trim', bevel=0.08)
    box(0.72, 0.4, 1.05, x, 0.2, 10.4, 'Dark'); box(0.72, 0.3, 1.05, x, 6.9, 10.4, 'Dark')
    box(0.07, 5.2, 0.05, x, 3.4, 10.85, 'Glow', bevel=0)
box(3.5, 0.18, 0.9, 0, 3.92, 10.35, 'Dark')                              # the door head and track
box(25.6, 0.45, 19.8, 0, 7.25, 1, 'Dark', bevel=0.1)                     # roof slab and parapet
for z in (10.75, -8.75): box(25.9, 0.55, 0.35, 0, 7.6, z, 'Concrete', bevel=0.08)
for x in (-12.75, 12.75): box(0.35, 0.55, 19.8, x, 7.6, 1, 'Concrete', bevel=0.08)
# canopy: a tapered slab hung on angled struts
box(10.4, 0.28, 4.4, 0, 4.66, 12.7, 'Dark', bevel=0.1)
box(10.0, 0.1, 4.0, 0, 4.47, 12.7, 'Trim')
for x in (-3.6, -1.2, 1.2, 3.6): box(0.22, 0.05, 3.5, x, 4.40, 12.7, 'Lamp', bevel=0)
box(10.4, 0.07, 0.06, 0, 4.66, 14.93, 'Glow', bevel=0)
for x in (-3, 3):
    rod((x, 0, 14.4), (x, 4.5, 14.4), 0.14, 'Trim', 16); rod((x, 0, 14.4), (x, 0.35, 14.4), 0.26, 'Dark', 16)
    rod((x * 1.6, 4.7, 14.6), (x * 1.6, 6.9, 10.65), 0.05, 'Trim')
# side walls outside: buttresses and pipes
for sx in (-1, 1):
    box(0.6, 7.0, 18.6, sx * 12.3, 3.5, 1, 'Wall', bevel=0.02)
    for z in (-7.2, -3, 1.2, 5.4, 9.4):
        box(0.42, 6.6, 0.55, sx * 12.75, 3.3, z, 'Concrete', bevel=0.08)
        box(0.12, 0.9, 1.6, sx * 12.65, 4.6, z - 2.1 if z > -7 else z + 2.1, 'Glow', bevel=0.03)
    rod((sx * 12.78, 1.6, -8), (sx * 12.78, 1.6, 10), 0.1, 'Trim'); rod((sx * 12.78, 1.95, -8), (sx * 12.78, 1.95, 10), 0.06, 'Trim')
# roof: antenna mast with cross braces, a dish, and plant boxes
for dx in (-0.5, 0.5):
    for dz in (-0.5, 0.5): rod((9.5 + dx, 7.4, -3 + dz), (9.5 + dx * 0.3, 16.1, -3 + dz * 0.3), 0.07, 'Trim', 8)
for k in range(6):
    y0, y1 = 7.6 + k * 1.4, 7.6 + (k + 1) * 1.4; a = 0.5 - 0.35 * k / 6; b = 0.5 - 0.35 * (k + 1) / 6
    for dz in (-1, 1):
        rod((9.5 - a, y0, -3 + dz * a), (9.5 + b, y1, -3 + dz * b), 0.03, 'Trim', 6); rod((9.5 - b, y1, -3 + dz * b), (9.5 + b, y1, -3 + dz * b), 0.03, 'Trim', 6)
for x, z in ((-6, 2), (-6, -4), (3, -5)):
    box(3.2, 1.2, 2.4, x, 8.05, z, 'Trim', bevel=0.18)
    for k in range(5): box(0.34, 0.06, 2.0, x - 1.2 + k * 0.6, 8.68, z, 'Dark')
    rod((x + 1.6, 7.9, z), (x + 3.0, 7.9, z), 0.16, 'Dark')

# swept blades that rise past the roof at the corners, and an arched crown over the entrance
for sx in (-1, 1):
    for x0, lean, top, z in ((12.9, 2.4, 11.6, 10.4), (13.2, 3.6, 9.4, 4.0), (13.2, 3.0, 8.2, -2.4)):
        path = [(sx * (x0 + lean), 0.0, z), (sx * (x0 + lean * 0.55), 2.6, z), (sx * (x0 + 0.35), 5.6, z), (sx * x0, 7.6, z), (sx * (x0 - 0.7), top - 1.4, z), (sx * (x0 - 2.1), top, z)]
        sweep(path, 0.42, 0.62, 'Trim')
        sweep([(px + sx * 0.34, py, pz) for px, py, pz in path], 0.12, 0.07, 'Glow')
        box(1.3, 0.5, 1.0, sx * (x0 + lean), 0.25, z, 'Dark', bevel=0.14)
for dz, r, m, w, h in ((10.3, 7.2, 'Trim', 0.55, 0.7), (10.75, 6.6, 'Glow', 0.08, 0.1), (9.4, 6.0, 'Dark', 0.4, 0.5)):
    path = [(math.cos(math.pi - i / 20 * math.pi) * r, 7.5 + math.sin(i / 20 * math.pi) * r * 0.56, dz) for i in range(21)]
    sweep(path, w, h, m)
for k in (-2, -1, 0, 1, 2):                                                # struts that carry the crown
    a = math.pi / 2 + k * 0.42; x, y = math.cos(a) * 7.0, 7.5 + math.sin(a) * 7.0 * 0.56
    rod((x, 7.4, 10.0), (x, y, 10.3), 0.09, 'Trim')

# ------------------------------------------------------------------ the lobby
tiles(-12.0, 12.0, -7.9, 10.3, 1.5, 'Floor')
for x in (-7.5, 7.5): box(10.2, 7.0, 0.6, x, 3.5, -8, 'Wall', bevel=0.02)
box(5.2, 3.0, 0.6, 0, 5.5, -8, 'Wall', bevel=0.02)
for sx in (-1, 1):                                                        # raised wall panels with skirting and a light cove
    x = sx * 11.96
    for k in range(7):
        z = -7.9 + 1.2 + k * 2.55
        box(0.09, 4.3, 2.3, x - sx * 0.02, 2.85, z, 'Wall', bevel=0.05)
        box(0.09, 0.9, 2.3, x - sx * 0.02, 5.75, z, 'Trim', bevel=0.05)
    for z in (-7.9 + k * 2.55 - 0.05 for k in range(1, 7)): box(0.2, 6.6, 0.16, x - sx * 0.05, 3.3, z, 'Trim', bevel=0.04)
    box(0.16, 0.36, 17.8, x - sx * 0.04, 0.18, 1.1, 'Dark'); box(0.05, 0.05, 17.8, x - sx * 0.14, 0.4, 1.1, 'Glow', bevel=0)
    box(0.5, 0.18, 17.8, x - sx * 0.2, 6.45, 1.1, 'Dark'); box(0.07, 0.05, 17.6, x - sx * 0.4, 6.35, 1.1, 'Lamp', bevel=0)
for x in (-7.5, 7.5):
    for k in range(4):
        px = x - 3.75 + k * 2.5
        box(2.3, 4.3, 0.09, px, 2.85, -7.67, 'Wall', bevel=0.05); box(2.3, 0.9, 0.09, px, 5.75, -7.67, 'Trim', bevel=0.05)
    box(9.0, 0.36, 0.16, x, 0.18, -7.66, 'Dark')
for x in (-2.75, 2.75):                                                    # the frame round the corridor mouth
    box(0.45, 4.2, 0.5, x, 2.1, -7.62, 'Trim', bevel=0.12); box(0.06, 3.7, 0.04, x, 2.05, -7.35, 'Glow', bevel=0)
box(5.95, 0.45, 0.5, 0, 4.2, -7.62, 'Trim', bevel=0.12)
# ceiling: a flat lid crossed by beams, with framed light panels between them
box(24.0, 0.1, 18.4, 0, 7.0, 1.1, 'Wall', bevel=0)
for z in (8.1, 3.9, -0.3, -4.5):
    box(23.8, 0.35, 0.3, 0, 6.8, z, 'Trim', bevel=0.06)
for x in (-11.0, -3.75, 3.75, 11.0): box(0.3, 0.28, 18.2, x, 6.84, 1.1, 'Trim', bevel=0.06)
for i in range(3):
    for j in range(4):
        x, z = -7.5 + i * 7.5, 6 - j * 4.2
        box(3.6, 0.16, 1.6, x, 6.9, z, 'Dark'); box(3.2, 0.04, 1.2, x, 6.81, z, 'Lamp', bevel=0)
# reception desk: a curved counter that bulges towards the visitor and wraps round whoever stands behind it
for k in range(9):
    a = -0.62 + k * 0.155
    nx, nz = math.sin(a), math.cos(a)
    x, z = -6.5 + nx * 4.6, -8.5 + nz * 4.6
    box(0.74, 1.0, 0.55, x, 0.5, z, 'Dark', ry=a, bevel=0.06)
    box(0.76, 0.08, 0.78, x + nx * 0.04, 1.05, z + nz * 0.04, 'Trim', ry=a, bevel=0.03)
    box(0.7, 0.05, 0.04, x + nx * 0.3, 0.72, z + nz * 0.3, 'Glow', ry=a, bevel=0)
    box(0.74, 0.1, 0.45, x, 0.05, z, 'Trim', ry=a)
# benches
for x, z in ((-8, 1.5), (8, 6.5)):
    box(3.0, 0.14, 0.85, x, 0.47, z, 'Trim', bevel=0.06)
    for dx in (-1.2, 1.2): box(0.18, 0.4, 0.7, x + dx, 0.2, z, 'Dark', bevel=0.05)
    box(2.6, 0.04, 0.05, x, 0.37, z, 'Glow', bevel=0)
# collars for the glass columns
for x, z in ((-9, 6), (9, 6), (-9, -6), (9, -6)):
    for y, h, r in ((0.14, 0.28, 0.8), (0.34, 0.12, 0.66), (6.66, 0.12, 0.66), (6.88, 0.28, 0.8)):
        rod((x, y - h / 2, z), (x, y + h / 2, z), r, 'Dark' if h > 0.2 else 'Trim', 28)

# ------------------------------------------------------------------ the corridor
tiles(-2.6, 2.6, -23.4, -7.9, 1.3, 'Floor')
for sx in (-1, 1):
    box(0.6, 4.0, 15.6, sx * 2.9, 2, -15.7, 'Wall', bevel=0.02)
    box(0.14, 0.34, 15.4, sx * 2.55, 0.17, -15.7, 'Dark'); box(0.04, 0.04, 15.4, sx * 2.47, 0.38, -15.7, 'Glow', bevel=0)
    rod((sx * 2.42, 3.42, -8), (sx * 2.42, 3.42, -23.3), 0.07, 'Trim'); rod((sx * 2.46, 3.22, -8), (sx * 2.46, 3.22, -23.3), 0.04, 'Dark')
    for z in (-9, -12, -15, -18, -21):                                     # window frames (the glowing panes are in the app)
        wz = z - 1.5
        for y in (1.1, 2.9): box(0.12, 0.12, 2.3, sx * 2.56, y, wz, 'Trim', bevel=0.03)
        for dz in (-1.1, 0, 1.1): box(0.1, 1.8, 0.07 if dz == 0 else 0.12, sx * 2.56, 2, wz + dz, 'Trim', bevel=0.02)
box(6.4, 0.5, 15.6, 0, 4.3, -15.7, 'Dark', bevel=0.06)
box(5.2, 0.08, 15.6, 0, 4.02, -15.7, 'Wall', bevel=0)
for z in (-8.6, -11.6, -14.6, -17.6, -20.6, -23.0):                         # arched ribs
    path = [(-2.46, 0.0, z), (-2.46, 2.6, z)] + [(-2.46 + 1.35 - 1.35 * math.cos(t), 2.6 + 1.25 * math.sin(t), z) for t in (0.35, 0.7, 1.05, 1.4, math.pi / 2)]
    path += [(-x, y, zz) for x, y, zz in reversed(path)]
    sweep(path, 0.3, 0.22, 'Trim')
for z in (-10.1, -13.1, -16.1, -19.1, -21.9): box(1.9, 0.06, 0.42, 0, 3.95, z, 'Lamp', bevel=0)

# ------------------------------------------------------------------ the round hall (centre at z = -36)
GAP = 0.2
seg_n = 36
for r0, r1, n in ((0.0, 2.6, 1), (2.6, 5.6, 12), (5.6, 9.0, 24), (9.0, 11.8, 30), (11.8, 14.0, 36)):   # floor in rings of plates
    for i in range(n):
        a0, a1 = i / n * math.tau, (i + 1) / n * math.tau
        g = 0.0 if n == 1 else 0.018 / max(r0, 1)
        steps = 64 if n == 1 else max(2, int(48 / n))
        outer = [(math.sin(a0 + g + (a1 - a0 - 2 * g) * k / steps) * (r1 - 0.02), math.cos(a0 + g + (a1 - a0 - 2 * g) * k / steps) * (r1 - 0.02)) for k in range(steps + 1)]
        inner = [] if n == 1 else [(math.sin(a0 + g + (a1 - a0 - 2 * g) * k / steps) * (r0 + 0.02), math.cos(a0 + g + (a1 - a0 - 2 * g) * k / steps) * (r0 + 0.02)) for k in range(steps, -1, -1)]
        ring = outer[:-1] if n == 1 else outer + inner
        v = [(x, -0.006, HALL_Z + z) for x, z in ring]   # a little under the corridor tiles where they overlap, or the two flicker
        bl._link('plate', v, [tuple(range(len(v)))], M['HallFloor'], False)
for r in (2.6, 9.0):
    for i in range(48):
        a = i / 48 * math.tau
        box(2 * r * math.sin(math.pi / 48) * 0.7, 0.012, 0.06, math.sin(a) * r, 0.012, HALL_Z + math.cos(a) * r, 'HallGlow', ry=a, bevel=0)
for i in range(seg_n):                                                      # wall ribs, feet and the lit rail between them
    a = (i + 0.5) / seg_n * math.tau
    if min(a, math.tau - a) < GAP + 0.06: continue
    sa, ca = math.sin(a), math.cos(a)
    if i % 2 == 0:
        path = [(sa * r, y, HALL_Z + ca * r) for r, y in ((13.35, 0.0), (13.35, 7.0), (13.2, 8.2), (12.8, 9.0), (12.0, 10.3), (10.6, 12.1), (8.4, 13.7), (5.4, 14.9), (2.6, 15.6))]
        sweep(path, 0.26, 0.34, 'HallSteel')
        box(0.62, 0.55, 0.5, sa * 13.3, 0.27, HALL_Z + ca * 13.3, 'Dark', ry=a, bevel=0.1)
        box(0.07, 3.2, 0.05, sa * 13.14, 2.6, HALL_Z + ca * 13.14, 'HallGlow', ry=a, bevel=0)
    chord = 2 * 13.4 * math.sin(math.pi / seg_n)
    box(chord, 0.3, 0.12, sa * 13.42, 0.55, HALL_Z + ca * 13.42, 'HallSteel', ry=a)
    box(chord, 0.14, 0.9, sa * 13.05, 7.3, HALL_Z + ca * 13.05, 'Dark', ry=a)                              # catwalk
    box(chord, 0.07, 0.07, sa * 12.62, 8.25, HALL_Z + ca * 12.62, 'HallSteel', ry=a, bevel=0.015)         # handrail
    box(chord, 0.03, 0.03, sa * 12.62, 7.34, HALL_Z + ca * 12.6, 'HallGlow', ry=a, bevel=0)
    rod((sa * 12.62, 7.3, HALL_Z + ca * 12.62), (sa * 12.62, 8.25, HALL_Z + ca * 12.62), 0.035, 'HallSteel', 6)
for r, y, w in ((12.0, 10.3, 0.22), (8.4, 13.7, 0.22), (2.6, 15.6, 0.45)):   # hoops that tie the dome ribs together
    for i in range(48):
        a = (i + 0.5) / 48 * math.tau
        box(2 * r * math.sin(math.pi / 48) * 1.02, w, w, math.sin(a) * r, y, HALL_Z + math.cos(a) * r, 'HallSteel', ry=a, bevel=0.04)
for sx in (-1, 1):                                                          # the doorway into the hall
    a = sx * (GAP + 0.03); x, z = math.sin(a) * 13.45, HALL_Z + math.cos(a) * 13.45
    box(0.55, 5.0, 0.8, x, 2.5, z, 'HallSteel', ry=a, bevel=0.14); box(0.07, 4.4, 0.05, x - sx * 0.3, 2.4, z - 0.42, 'HallGlow', ry=a, bevel=0)
box(6.3, 0.55, 0.8, 0, 5.05, HALL_Z + 13.3, 'HallSteel', bevel=0.14)


# ------------------------------------------------------------------ join by material, then bake the shadows
def collect():
    dg = bpy.context.evaluated_depsgraph_get()
    groups = {}
    for o in list(bpy.context.collection.objects):
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        bm = groups.setdefault(o.data.materials[0].name, bmesh.new())
        bm.from_mesh(me); ev.to_mesh_clear()
    return groups


groups = collect()
for o in list(bpy.context.collection.objects): bpy.data.objects.remove(o, do_unlink=True)

# shadows fall only where there are vertices to hold them, so cut long edges
for bm in groups.values():
    for _ in range(6):
        long = [e for e in bm.edges if e.calc_length() > 1.6]
        if not long: break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

# the hall floor plates are single faces, which the recalculation above can turn either way: make every one face up
bm = groups['HallFloor']; bm.normal_update()
bmesh.ops.reverse_faces(bm, faces=[f for f in bm.faces if f.normal.z < 0])

verts, polys = [], []
for bm in groups.values():
    base = len(verts); bm.verts.index_update()
    verts += [v.co.copy() for v in bm.verts]
    polys += [[base + v.index for v in f.verts] for f in bm.faces]
tree = BVHTree.FromPolygons(verts, polys)

rays = []
for i in range(28):                                                          # an even, cosine-weighted spread over a half sphere
    u = (i + 0.5) / 28; phi = i * 2.399963; r = math.sqrt(u)
    rays.append((r * math.cos(phi), r * math.sin(phi), math.sqrt(1 - u)))

total = 0
for name, bm in groups.items():
    bm.normal_update()
    me = bpy.data.meshes.new(name); bm.to_mesh(me)
    glow = name in ('Glow', 'Warm', 'Lamp', 'HallGlow')
    shade = []
    loops_n = [Vector(n.vector) for n in me.corner_normals]
    cache = {}
    for li, loop in enumerate(me.loops):
        v = me.vertices[loop.vertex_index]; n = loops_n[li]
        key = (loop.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key not in cache:
            if glow: cache[key] = 1.0
            else:
                side = n.orthogonal().normalized(); other = n.cross(side); p = v.co + n * 0.02; hit = 0.0
                for rx, ry, rz in rays:
                    h = tree.ray_cast(p, side * rx + other * ry + n * rz, 1.3)
                    if h[0] is not None: hit += 1.0 - h[3] / 1.3 * 0.6
                cache[key] = max(0.28, 1.0 - 0.95 * hit / len(rays))
        shade.append(cache[key])
    col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    for i, s in enumerate(shade): col.data[i].color = (s, s, s, 1.0)
    # box-mapped coordinates in metres / 2, for the textures the app puts on
    uv = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        n = poly.normal; ax = max(range(3), key=lambda k: abs(n[k]))
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            a, b = [(co.y, co.z), (co.x, co.z), (co.x, co.y)][ax]
            uv.data[li].uv = (a / 2.0, b / 2.0)
    me.materials.clear(); me.materials.append(M[name])
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    total += len(me.vertices)
    bm.free()

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=True,
                          export_vertex_color='ACTIVE', export_tangents=False, export_cameras=False, export_lights=False)
print('LAB verts', total, 'bytes', os.path.getsize(OUT))
