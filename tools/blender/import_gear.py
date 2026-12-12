# Fits the downloaded Sketchfab models (CC Attribution, see models/CREDITS.md) to the app:
#   blender -b -P tools/blender/import_gear.py -- <folder with rifle.glb, pistol.glb, pack.glb>
# Guns come out with the barrel along +z at their real length; the backpack with its outer face to -z.
import bpy, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
import shrink

SRC = sys.argv[sys.argv.index('--') + 1]
OUT = os.path.join(HERE, '..', '..', 'models')


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name + '.glb'))
    # the guns come rigged: keep each mesh as it looks, and leave the bones (and their Icosphere marker) behind
    bpy.context.view_layer.update()
    seen = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('Icosphere')]
    shaped = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(seen)), o.matrix_world.copy()) for o in meshes]
    for o, mesh, world in shaped:
        o.modifiers.clear(); o.data = mesh; o.parent = None; o.matrix_world = world
    for o in list(bpy.context.scene.objects):
        if o not in meshes: bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1: bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


# the app's axes: x right, y up, z forward. Blender holds them as (x, -z, y)
def app(v): return Vector((v.x, v.z, -v.y))
def put(v, p): v.co = (p.x, -p.z, p.y)


def gun(name, length, muzzle_z, barrel_y):
    obj = load(name); verts = obj.data.vertices
    pts = [app(v.co) for v in verts]
    pts = [Vector((-p.z, p.y, p.x)) for p in pts]          # the muzzle was along +x: turn it to +z
    lo = min(p.z for p in pts); hi = max(p.z for p in pts); k = length / (hi - lo)
    tip = [p for p in pts if p.z > hi - (hi - lo) * 0.004]
    ty = (max(p.y for p in tip) + min(p.y for p in tip)) / 2
    tx = (max(p.x for p in pts) + min(p.x for p in pts)) / 2
    for v, p in zip(verts, pts): put(v, Vector(((p.x - tx) * k, (p.y - ty) * k + barrel_y, (p.z - hi) * k + muzzle_z)))
    save(name, obj)


def pack():
    obj = load('pack'); verts = obj.data.vertices
    for v in verts:
        p = app(v.co); put(v, Vector((-p.x, p.y, -p.z)))   # outer face to the back
    for image in bpy.data.images:
        if image.size[0] > 1024: image.scale(1024, 1024)
    save('pack', obj)


def save(name, obj):
    obj.name = name
    path = os.path.join(OUT, 'gear_' + name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_active_scene=True, export_apply=True, export_yup=True, export_cameras=False, export_lights=False, export_animations=False, export_image_format='JPEG', export_image_quality=85)
    print('wrote', path, os.path.getsize(path), 'small copy', shrink.pack(path)[1])


gun('rifle', 0.84, 0.48, 0.008)
gun('pistol', 0.205, 0.105, 0.012)
pack()
