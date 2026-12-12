# Shared helpers for the Blender build scripts. Positions are in the app's units (x right, y up, z towards the viewer);
# T() turns them into Blender's Z-up. Exported with export_yup, the models come back out in the app's own axes.
import bpy, bmesh, math, random
from mathutils import Vector

T = lambda x, y, z: (x, -z, y)
hexc = lambda h: tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))
def lin(c): return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)

def reset():
    if bpy.app.background:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    else:   # running inside someone's open Blender: build in a scratch scene of its own, never touching their file's scene
        old = bpy.context.window.scene
        if old.name.startswith('Build'):
            for o in list(old.objects): bpy.data.objects.remove(o, do_unlink=True)
            bpy.data.scenes.remove(old)
        sc = bpy.data.scenes.new('Build'); bpy.context.window.scene = sc
        for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures):
            for d in list(blk):
                if d.users == 0: blk.remove(d)

def mat(name, h, metal=0.0, rough=0.5, glow=0.0, alpha=1.0, trans=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c = lin(hexc(h))
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if glow:
        b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = glow
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        if hasattr(m, 'blend_method'): m.blend_method = 'BLEND'
    if trans:
        b.inputs['Transmission Weight'].default_value = trans
    return m

def _link(name, verts, faces, m, smooth=True, bevel=0.0, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([T(*v) for v in verts], [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if bevel:
        bv = o.modifiers.new('bev', 'BEVEL'); bv.width = bevel; bv.segments = 2; bv.limit_method = 'ANGLE'
    if parent: o.parent = parent
    return o

def turned(name, profile, m, at=(0, 0, 0), seg=40, squash=(1, 1), parent=None):
    """A surface of revolution about the z axis: profile is [(radius, z), ...]."""
    verts, faces = [], []
    for r, z in profile:
        for i in range(seg):
            a = i / seg * math.tau
            verts.append((at[0] + math.cos(a) * r * squash[0], at[1] + math.sin(a) * r * squash[1], at[2] + z))
    n = len(profile)
    for j in range(n - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    return _link(name, verts, faces, m, True, 0.0, parent)

def box(name, size, loc, m, rot=(0, 0, 0), bevel=0.0, parent=None):
    sx, sy, sz = (s / 2 for s in size)
    v = [(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz), (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz)]
    cx, cy, cz = (math.cos(a) for a in rot); sx_, sy_, sz_ = (math.sin(a) for a in rot)
    def R(p):
        x, y, z = p
        y, z = y * cx - z * sx_, y * sx_ + z * cx
        x, z = x * cy + z * sy_, -x * sy_ + z * cy
        x, y = x * cz - y * sz_, x * sz_ + y * cz
        return (x + loc[0], y + loc[1], z + loc[2])
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
    return _link(name, [R(p) for p in v], f, m, False, bevel, parent)

def rod(name, p0, p1, r, m, seg=10, parent=None):
    a, b = Vector(p0), Vector(p1); d = b - a; ln = d.length
    if ln < 1e-6: return None
    # build along z in app space, then rotate to the direction
    up = d.normalized(); ref = Vector((0, 1, 0)) if abs(up.y) < 0.9 else Vector((1, 0, 0))
    u = up.cross(ref).normalized(); w = up.cross(u)
    verts, faces = [], []
    for k, t in enumerate((0.0, 1.0)):
        for i in range(seg):
            ang = i / seg * math.tau
            verts.append(a + d * t + (u * math.cos(ang) + w * math.sin(ang)) * r)
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, j + seg, i + seg))
    return _link(name, [tuple(v) for v in verts], faces, m, True, 0.0, parent)

def ball(name, r, loc, m, scale=(1, 1, 1), seg=20, parent=None):
    prof = [(math.sin(t) * r, loc[2] + math.cos(t) * r) for t in [i / 12 * math.pi for i in range(13)]]
    prof[0] = (0.0005, prof[0][1]); prof[-1] = (0.0005, prof[-1][1])
    return turned(name, [(p[0], p[1] - loc[2]) for p in prof], m, loc, seg, (scale[0], scale[1]), parent) if scale[2] == 1 else \
        turned(name, [(p[0], (p[1] - loc[2]) * scale[2]) for p in prof], m, loc, seg, (scale[0], scale[1]), parent)

def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o)
    o.location = T(*loc)
    if parent: o.parent = parent
    return o

def export(path, morph=False):
    import os, sys
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_active_scene=True, export_apply=True, export_yup=True, export_cameras=False, export_lights=False, export_morph=morph, export_morph_normal=False, export_morph_tangent=False, export_animations=False)
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    import shrink
    print('wrote', path, os.path.getsize(path), 'small copy', shrink.pack(path)[1])


def turned_y(name, profile, m, at=(0, 0, 0), seg=32, squash=(1, 1), smooth=True, parent=None):
    """A surface of revolution about the up (y) axis: profile is [(radius, y), ...]."""
    verts, faces = [], []
    for r, y in profile:
        for i in range(seg):
            a = i / seg * math.tau
            verts.append((at[0] + math.cos(a) * r * squash[0], at[1] + y, at[2] + math.sin(a) * r * squash[1]))
    n = len(profile)
    for j in range(n - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    return _link(name, verts, faces, m, smooth, 0.0, parent)

def blob(name, c, radii, m, tilt=0.0, seg=20, smooth=True, parent=None):
    """An ellipsoid centred on c; tilt turns it about the z axis."""
    rx, ry, rz = radii
    prof = [(math.sin(t) * ry, math.cos(t) * ry) for t in [i / 10 * math.pi for i in range(11)]]
    prof[0] = (0.0005, prof[0][1]); prof[-1] = (0.0005, prof[-1][1])
    o = turned_y(name, [(p[0], p[1]) for p in prof], m, (0, 0, 0), seg, (rx / ry, rz / ry), smooth, parent)
    # tilt: rotate the vertices about z (app) then move to c
    ct, st = math.cos(tilt), math.sin(tilt)
    for v in o.data.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y   # back to app axes (x, y, z) from blender (x, -z, y)
        x, y = x * ct - y * st, x * st + y * ct
        v.co = T(x + c[0], y + c[1], z + c[2])
    return o

def limb(name, pts, radii, m, seg=12, joints=True, parent=None):
    """A chain of tapered rods through pts, with a rounded joint at every point."""
    for i in range(len(pts) - 1):
        a, b = Vector(pts[i]), Vector(pts[i + 1]); d = b - a
        up = d.normalized(); ref = Vector((0, 1, 0)) if abs(up.y) < 0.9 else Vector((1, 0, 0))
        u = up.cross(ref).normalized(); w = up.cross(u)
        verts, faces = [], []
        for t, rad in ((0.0, radii[i]), (1.0, radii[i + 1])):
            for k in range(seg):
                ang = k / seg * math.tau
                verts.append(tuple(a + d * t + (u * math.cos(ang) + w * math.sin(ang)) * rad))
        for k in range(seg):
            j = (k + 1) % seg
            faces.append((k, j, j + seg, k + seg))
        _link(name, verts, faces, m, True, 0.0, parent)
    if joints:
        for p, r in zip(pts, radii):
            blob(name + 'Joint', p, (r, r, r), m, 0.0, 12, True, parent)


def lathe(name, profile, m, axis='z', at=(0, 0, 0), seg=32, squash=(1, 1), smooth=True, parent=None):
    """A surface of revolution about the x, y or z axis through `at`: profile is [(radius, distance along the axis), ...]."""
    verts, faces = [], []
    for r, t in profile:
        for i in range(seg):
            a = i / seg * math.tau; u, v = math.cos(a) * r * squash[0], math.sin(a) * r * squash[1]
            p = {'z': (u, v, t), 'x': (t, u, v), 'y': (u, t, v)}[axis]
            verts.append((at[0] + p[0], at[1] + p[1], at[2] + p[2]))
    n = len(profile)
    for j in range(n - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    return _link(name, verts, faces, m, smooth, 0.0, parent)
