# A proper rigged human base for the people of the city: a smooth skinned body (Skin modifier + subdivision, so it is one clean
# surface, not stacked lumps) on a full armature (pelvis, three spine bones, chest, neck, head, clavicles, arms, forearms, hands,
# thighs, shins, feet, toes, and a wing bone each side). Positions are in the app's axes (x right, y up, z towards the viewer).
#   base = make_base(skin_mat, hi, arm_pts)   ->  (body object, armature object)
# The body is only the SKIN under the clothes (head, neck, torso, legs, feet); the cloth is built on top and takes its weights from
# the nearest body points (see transfer_weights), so everything follows the same skeleton.
import bpy, math
from mathutils import Vector, kdtree
from bl import T

BONE_NAMES = ['Pelvis', 'Spine1', 'Spine2', 'Chest', 'Neck', 'Head', 'ClavL', 'ClavR', 'UpperArmL', 'UpperArmR', 'ForearmL', 'ForearmR', 'HandL', 'HandR',
              'ThighL', 'ThighR', 'ShinL', 'ShinR', 'FootL', 'FootR', 'ToeL', 'ToeR', 'WingL', 'WingR']

def make_base(skin, hi=0.3, arm_pts=None, female=False):
    """arm_pts: {-1: [shoulder, mid, elbow, wrist], 1: [...]} so the skeleton follows the pose the sleeves are built in"""
    sc = bpy.context.scene
    ap = arm_pts or {s: [(s * (hi - 0.02), 1.96, 0), (s * (hi + 0.06), 1.72, 0.03), (s * (hi + 0.06), 1.46, 0.1), (s * (hi + 0.02), 1.3, 0.16)] for s in (-1, 1)}
    # ---- the skeleton (joint positions)
    J = {'pelvis': (0, 1.12, 0), 'spine1': (0, 1.3, 0), 'spine2': (0, 1.6, 0), 'chest': (0, 1.9, 0), 'neck': (0, 2.12, 0), 'head': (0, 2.24, 0), 'headtop': (0, 2.62, 0)}
    for s, n in ((-1, 'L'), (1, 'R')):
        sh, mid, el, wr = (Vector(p) for p in ap[s])
        d = (wr - el).normalized()
        J.update({'clav' + n: (s * 0.07, 2.02, 0.0), 'sh' + n: tuple(sh), 'el' + n: tuple(el), 'wr' + n: tuple(wr), 'hdend' + n: tuple(wr + d * 0.14),
                  'thigh' + n: (s * 0.1, 1.1, 0), 'knee' + n: (s * 0.1, 0.6, 0.01), 'ankle' + n: (s * 0.1, 0.09, -0.02), 'toe' + n: (s * 0.1, 0.035, 0.11), 'toeend' + n: (s * 0.1, 0.02, 0.2),
                  'wing' + n: (s * 0.18, 1.88, -0.17), 'wingend' + n: (s * 0.18, 2.3, -0.17)})
    bones = [('Pelvis', 'pelvis', 'spine1', None), ('Spine1', 'spine1', 'spine2', 'Pelvis'), ('Spine2', 'spine2', 'chest', 'Spine1'), ('Chest', 'chest', 'neck', 'Spine2'),
             ('Neck', 'neck', 'head', 'Chest'), ('Head', 'head', 'headtop', 'Neck')]
    for n in 'LR':
        bones += [('Clav' + n, 'chest', 'clav' + n, 'Chest'), ('UpperArm' + n, 'sh' + n, 'el' + n, 'Chest'), ('Forearm' + n, 'el' + n, 'wr' + n, 'UpperArm' + n), ('Hand' + n, 'wr' + n, 'hdend' + n, 'Forearm' + n),
                  ('Thigh' + n, 'thigh' + n, 'knee' + n, 'Pelvis'), ('Shin' + n, 'knee' + n, 'ankle' + n, 'Thigh' + n), ('Foot' + n, 'ankle' + n, 'toe' + n, 'Shin' + n), ('Toe' + n, 'toe' + n, 'toeend' + n, 'Foot' + n),
                  ('Wing' + n, 'wing' + n, 'wingend' + n, 'Chest')]
    ad = bpy.data.armatures.new('RigData'); arm = bpy.data.objects.new('Rig', ad); sc.collection.objects.link(arm)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    bpy.context.view_layer.objects.active = arm; arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); eb = ad.edit_bones
    for name, a, b, par in bones:
        e = eb.new(name); e.head = T(*J[a]); e.tail = T(*J[b])
        if par: e.parent = eb[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    # ---- the skin: a graph of joints with thickness, thickened and smoothed into one surface
    wd = 0.15 if female else 0.17
    P, E = {}, []
    def v(n, p, rx, ry): P[n] = (p, rx, ry)
    v('pelvis', (0, 1.15, 0), 0.18 if female else 0.16, 0.12); v('waist', (0, 1.4, 0), 0.13 if female else 0.15, 0.09); v('ribs', (0, 1.68, 0), wd, 0.1); v('chest', (0, 1.93, 0), hi * 0.62, 0.105)
    v('neck', (0, 2.13, 0), 0.05, 0.055); v('head', (0, 2.3, 0), 0.085, 0.09); v('crown', (0, 2.42, 0), 0.07, 0.08)
    E += [('pelvis', 'waist'), ('waist', 'ribs'), ('ribs', 'chest'), ('chest', 'neck'), ('neck', 'head'), ('head', 'crown')]
    for s, n in ((-1, 'L'), (1, 'R')):
        sh, mid, el, wr = (Vector(p) for p in ap[s])
        v('sh' + n, tuple(sh), 0.05, 0.05); v('mid' + n, tuple(mid), 0.04, 0.04); v('el' + n, tuple(el), 0.032, 0.032); v('wr' + n, tuple(wr), 0.022, 0.02)
        v('hip' + n, (s * 0.1, 1.08, 0), 0.085, 0.085); v('kn' + n, (s * 0.1, 0.6, 0.01), 0.055, 0.055); v('an' + n, (s * 0.1, 0.12, -0.02), 0.038, 0.038); v('ft' + n, (s * 0.1, 0.04, 0.1), 0.04, 0.035); v('tp' + n, (s * 0.1, 0.025, 0.19), 0.035, 0.018)
        E += [('chest', 'sh' + n), ('sh' + n, 'mid' + n), ('mid' + n, 'el' + n), ('el' + n, 'wr' + n), ('pelvis', 'hip' + n), ('hip' + n, 'kn' + n), ('kn' + n, 'an' + n), ('an' + n, 'ft' + n), ('ft' + n, 'tp' + n)]
    names = list(P); idx = {n: i for i, n in enumerate(names)}
    me = bpy.data.meshes.new('Base'); me.from_pydata([T(*P[n][0]) for n in names], [(idx[a], idx[b]) for a, b in E], []); me.update()
    body = bpy.data.objects.new('BaseBody', me); sc.collection.objects.link(body)
    bpy.context.view_layer.objects.active = body
    sk = body.modifiers.new('Skin', 'SKIN')
    for n in names: me.skin_vertices[0].data[idx[n]].radius = (P[n][1], P[n][2])
    me.skin_vertices[0].data[idx['pelvis']].use_root = True
    ss = body.modifiers.new('Sub', 'SUBSURF'); ss.levels = 2; ss.render_levels = 2
    bpy.ops.object.modifier_apply(modifier='Skin'); bpy.ops.object.modifier_apply(modifier='Sub')
    me.materials.append(skin)
    for p in me.polygons: p.use_smooth = True
    # weights for the skin from the bones (heat diffusion)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    body.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    body.parent = None; body.modifiers.clear() if hasattr(body.modifiers, 'clear') else None
    return body, arm

def tree_of(body):
    """a lookup of the skin's points, each with its weights, to hand weights to the cloth built over it"""
    kd = kdtree.KDTree(len(body.data.vertices)); W = []
    names = {g.index: g.name for g in body.vertex_groups}
    for v in body.data.vertices:
        kd.insert(v.co, v.index); W.append({names[g.group]: g.weight for g in v.groups})
    kd.balance()
    return kd, W

def transfer_weights(kd, W, co, k=8, only=None):
    """the weights at a point: the nearest skin points' weights, blended by closeness. `only` limits it to some bones (a sleeve or a
    hand never takes weight from the hip it hangs beside)"""
    out, tot = {}, 0.0
    for p, i, d in kd.find_n(co, k):
        w = 1.0 / (d + 0.015)
        for b, x in W[i].items():
            if only is None or b in only: out[b] = out.get(b, 0.0) + x * w; tot += x * w
    if tot < 1e-6: return {}
    return {b: x / tot for b, x in out.items()}

def axis_local(bone, world_axis):
    """the bone's own rotation axis that turns it about a world axis"""
    return bone.matrix_local.to_3x3().inverted() @ Vector(world_axis)

def turn(pb, world_axis, angle):
    ax = axis_local(pb.bone, world_axis)
    pb.rotation_mode = 'AXIS_ANGLE'; pb.rotation_axis_angle = (angle, ax.x, ax.y, ax.z)
