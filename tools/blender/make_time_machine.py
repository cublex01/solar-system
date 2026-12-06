# Builds the time machine model and exports it as models/time-machine.glb.
# Run:  blender --background --python tools/blender/make_time_machine.py
# Positions are written in the app's own units (x right, y up, z towards the viewer); T() turns them into Blender's Z-up.
# Parts the app moves or reads are named: Wheel, Crystal, SpinZ* (parts that turn), LampA/LampB (amber lights), LeverGo, LeverToday, Console, ReadoutPlane, ScreenPlane, WheelFace.
# Design: a steampunk glass drum on a brass plate, full of copper machinery and amber lamps, with spoked wheels, chimneys, a dial on a stand, a lever console and a big screen.
import bpy, bmesh, math, os, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'time-machine.glb')
os.makedirs(os.path.dirname(OUT), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
T = lambda x, y, z: (x, -z, y)

def mat(name, color, metal=0.0, rough=0.5, emit=None, strength=0.0, alpha=1.0, trans=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        if hasattr(m, 'blend_method'): m.blend_method = 'BLEND'
    if trans: b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = 1.5
    return m

hexc = lambda h: tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))
def lin(c): return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)
M = {
    'gun': mat('Gunmetal', lin(hexc(0x26354c)), 0.9, 0.32),
    'chrome': mat('Chrome', lin(hexc(0xeaf2ff)), 1.0, 0.14),
    'dark': mat('DarkPanel', lin(hexc(0x0a0e18)), 0.6, 0.4),
    'leather': mat('Leather', lin(hexc(0x141c28)), 0.1, 0.42),
    'cyan': mat('GlowCyan', lin(hexc(0x35e6ff)), 0, 0.4, lin(hexc(0x35e6ff)), 1.6),
    'pink': mat('GlowPink', lin(hexc(0xff3ad0)), 0, 0.4, lin(hexc(0xff3ad0)), 1.6),
    'glass': mat('Glass', lin(hexc(0xcfeeff)), 0, 0.04, lin(hexc(0x16a8d8)), 0.12, alpha=0.35, trans=0.85),
    'crystal': mat('CrystalMat', lin(hexc(0xbff6ff)), 0.1, 0.1, lin(hexc(0x35e6ff)), 1.4),
    'brass': mat('Brass', lin(hexc(0xb8893a)), 1.0, 0.28),
    'copper': mat('Copper', lin(hexc(0xc27a45)), 1.0, 0.24),
    'amber': mat('GlowAmber', lin(hexc(0xff8a2a)), 0, 0.4, lin(hexc(0xff8a2a)), 2.4),
    'plasma': mat('Plasma', lin(hexc(0x9fe8ff)), 0, 0.3, lin(hexc(0x6ad8ff)), 5.0),
    'white': mat('Ceramic', lin(hexc(0xdfe6ee)), 0.2, 0.28),
}

def finish(o, m, smooth=True, bevel=0.0, seg=3):
    o.data.materials.append(M[m])
    if bevel:
        bv = o.modifiers.new('bev', 'BEVEL'); bv.width = bevel; bv.segments = seg; bv.limit_method = 'ANGLE'
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o

def place(o, name, loc, parent=None, rot=None, scale=None):
    o.name = name; o.location = T(*loc)
    if rot: o.rotation_euler = rot
    if scale: o.scale = scale
    if parent: o.parent = parent
    return o

def box(name, size, loc, m, parent=None, bevel=0.015, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object; o.scale = (size[0], size[2], size[1])  # app (x, y, z) -> Blender (x, z, y)
    bpy.ops.object.transform_apply(scale=True)
    place(o, name, loc, parent, rot); return finish(o, m, True, bevel)

def cyl(name, r, h, loc, m, parent=None, axis='y', verts=40, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h)
    o = bpy.context.active_object
    rot = {'y': (0, 0, 0), 'x': (0, math.radians(90), 0), 'z': (math.radians(90), 0, 0)}[axis]
    place(o, name, loc, parent, rot); return finish(o, m, True, bevel)

def sphere(name, r, loc, m, parent=None, scale=None, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2)
    o = bpy.context.active_object
    place(o, name, loc, parent, None, scale); return finish(o, m)

def torus(name, R, r, loc, m, parent=None, axis='z'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=96, minor_segments=20)
    o = bpy.context.active_object
    rot = {'y': (0, 0, 0), 'z': (math.radians(90), 0, 0), 'x': (0, math.radians(90), 0)}[axis]
    place(o, name, loc, parent, rot); return finish(o, m)

def empty(name, loc, parent=None, rot=None):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o)
    o.location = T(*loc)
    if rot: o.rotation_euler = rot
    if parent: o.parent = parent
    return o



CX, CY, RR = -0.7, 1.45, 0.85   # the drum's centre and radius; it lies along x

def spoked(name, r, loc, m, parent, n=8, rim=0.04, holes=True):
    """A spoked wheel in the x-y plane (it turns about the app's z axis)."""
    torus(name + 'Rim', r, rim, (0, 0, 0), m, parent, axis='z')
    if holes: torus(name + 'Inner', r * 0.62, rim * 0.6, (0, 0, 0), 'brass', parent, axis='z')
    cyl(name + 'Hub', r * 0.2, 0.1, (0, 0, 0), 'brass', parent, axis='z', verts=32)
    sphere(name + 'Cap', r * 0.1, (0, 0, 0.07), 'chrome', parent, seg=12)
    for i in range(n):
        a = i / n * math.pi * 2
        b = box(name + 'Spoke', (r * 0.07, r * 0.86, 0.04), (math.sin(a) * r * 0.45, math.cos(a) * r * 0.45, 0), m, parent, bevel=0.004)
        b.rotation_euler = (0, a, 0)

# ---- the brass base plate with a glowing amber edge, bolts and brackets
box('Plate', (6.4, 0.22, 2.3), (0.3, 0.11, 0), 'brass', bevel=0.04)
box('PlateTop', (6.1, 0.05, 2.05), (0.3, 0.235, 0), 'dark', bevel=0.01)
box('PlateGlowFront', (6.0, 0.02, 0.03), (0.3, 0.1, 1.16), 'amber', bevel=0.004)
box('PlateGlowBack', (6.0, 0.02, 0.03), (0.3, 0.1, -1.16), 'amber', bevel=0.004)
for i in range(11):
    sphere('PlateBolt', 0.035, (-2.6 + i * 0.58, 0.26, 1.0), 'chrome', seg=10)
    sphere('PlateBolt', 0.035, (-2.6 + i * 0.58, 0.26, -1.0), 'chrome', seg=10)
for x in (-1.55, 0.15):  # cradle brackets under the drum
    box('Bracket', (0.34, 0.62, 1.1), (CX + (x + 0.7), 0.6, 0), 'dark', bevel=0.03)
    box('BracketCap', (0.46, 0.08, 1.2), (CX + (x + 0.7), 0.94, 0), 'copper', bevel=0.02)

# ---- the glass drum: a tube with domed ends, copper collars and a brass band, like an old pressure vessel
L = 1.4
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=RR, depth=2 * L, end_fill_type='NOTHING')
tube = bpy.context.active_object; place(tube, 'DrumGlass', (CX, CY, 0), rot=(0, math.radians(90), 0)); finish(tube, 'glass')
for sgn in (1, -1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=RR)
    d = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(d.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    bm.to_mesh(d.data); bm.free()
    place(d, 'DrumDome', (CX + sgn * L, CY, 0), scale=(0.55, 1, 1))
    if sgn < 0: d.rotation_euler = (0, 0, math.pi)
    finish(d, 'glass')
    cyl('Collar', RR + 0.05, 0.3, (CX + sgn * L, CY, 0), 'copper', axis='x', verts=64, bevel=0.015)
    torus('CollarRing', RR + 0.05, 0.04, (CX + sgn * (L - 0.17), CY, 0), 'brass', axis='x')
    torus('CollarRing', RR + 0.05, 0.04, (CX + sgn * (L + 0.17), CY, 0), 'brass', axis='x')
    for k in range(16):
        a = k / 16 * math.pi * 2
        sphere('Rivet', 0.03, (CX + sgn * (L + 0.17), CY + math.sin(a) * (RR + 0.07), math.cos(a) * (RR + 0.07)), 'chrome', seg=8)
    sphere('EndLamp', 0.17, (CX + sgn * (L + 0.5), CY, 0), 'amber', scale=(0.7, 1, 1), seg=20)
    cyl('EndCap', 0.2, 0.08, (CX + sgn * (L + 0.43), CY, 0), 'copper', axis='x', verts=32)
    sphere('EndKnob', 0.07, (CX + sgn * (L + 0.72), CY - 0.4, 0.45), 'brass', seg=12)
cyl('MidBand', RR + 0.04, 0.2, (CX + 0.55, CY, 0), 'brass', axis='x', verts=64, bevel=0.01)
cyl('MidBand', RR + 0.04, 0.1, (CX - 0.7, CY, 0), 'copper', axis='x', verts=64)

# ribs along the glass, a glowing flux ring and fluting on the big chimney
for k in range(9):
    torus('Hoop', RR + 0.012, 0.018, (CX - 1.12 + k * 0.28, CY, 0), 'brass', axis='x')
torus('FluxRing', RR + 0.1, 0.03, (CX + 0.0, CY, 0), 'cyan', axis='x')
torus('FluxRingB', RR + 0.1, 0.012, (CX + 0.07, CY, 0), 'chrome', axis='x')
torus('FluxRingB', RR + 0.1, 0.012, (CX - 0.07, CY, 0), 'chrome', axis='x')
for i in range(16):
    a = i / 16 * math.pi * 2
    cyl('Flute', 0.014, 0.5, (CX + 0.95 + math.cos(a) * 0.262, CY + RR - 0.05 + 0.25, math.sin(a) * 0.262), 'brass', verts=8)
for i in range(18):   # a grating of brass bars along the front of the plate
    box('Grate', (0.05, 0.03, 0.42), (-2.45 + i * 0.3, 0.26, 0.82), 'brass', bevel=0.004)

# ---- chimneys, a hat-shaped dome and a lamp tower on top
def stack(x, y0, parts):
    y = y0
    for r, h in parts:
        cyl('Stack', r, h, (x, y + h / 2, 0), 'copper', verts=40, bevel=0.01); y += h
    cyl('StackRim', parts[-1][0] + 0.03, 0.05, (x, y, 0), 'brass', verts=40)
stack(CX + 0.95, CY + RR - 0.05, [(0.26, 0.5), (0.2, 0.55)])
stack(CX + 0.4, CY + RR - 0.05, [(0.2, 0.28), (0.14, 0.3)])
cyl('HatBrim', 0.34, 0.05, (CX - 0.8, CY + RR + 0.12, 0), 'copper', verts=48)
sphere('HatDome', 0.25, (CX - 0.8, CY + RR + 0.14, 0), 'copper', scale=(1, 1, 0.7), seg=32)
cyl('HatBase', 0.12, 0.2, (CX - 0.8, CY + RR + 0.04, 0), 'brass', verts=24)
cyl('LampTower', 0.05, 0.4, (CX - 0.1, CY + RR + 0.15, 0), 'chrome', verts=16)
sphere('LampTop', 0.09, (CX - 0.1, CY + RR + 0.4, 0), 'amber', seg=14)

# ---- the machinery inside: a boiler, gauge, pipes, valves, a flywheel and gears
cyl('Boiler', 0.26, 1.2, (CX - 0.35, 0.98, 0.0), 'copper', axis='x', verts=40, bevel=0.01)
for k in range(5):
    torus('BoilerBand', 0.27, 0.025, (CX - 0.85 + k * 0.28, 0.98, 0), 'brass', axis='x')
cyl('PistonRod', 0.1, 0.8, (CX + 0.55, 0.95, 0.15), 'chrome', axis='x', verts=24)
cyl('PistonBlock', 0.2, 0.3, (CX + 0.25, 0.95, 0.15), 'gun', axis='x', verts=24)
cyl('GaugeBody', 0.2, 0.1, (CX + 0.2, 1.4, 0.55), 'copper', axis='z', verts=32)
cyl('GaugeFace', 0.17, 0.02, (CX + 0.2, 1.4, 0.61), 'white', axis='z', verts=32)
box('GaugeNeedle', (0.012, 0.15, 0.01), (CX + 0.22, 1.43, 0.63), 'dark', bevel=0.002, rot=(0, math.radians(-30), 0))
torus('GaugeRing', 0.2, 0.02, (CX + 0.2, 1.4, 0.6), 'brass', axis='z')
for y, z, ln in ((1.25, -0.4, 2.2), (1.55, 0.3, 2.0), (0.8, -0.35, 2.0), (1.8, -0.45, 1.6)):
    cyl('Pipe', 0.035, ln, (CX, y, z), 'copper', axis='x', verts=14)
    for fx in (-ln / 2 + 0.05, ln / 2 - 0.05): torus('Flange', 0.05, 0.016, (CX + fx, y, z), 'brass', axis='x')
    for k in range(1, 4): torus('Clamp', 0.042, 0.012, (CX - ln / 2 + ln * k / 4, y, z), 'chrome', axis='x')
for x, z in ((CX - 0.9, 0.0), (CX + 0.9, -0.1), (CX + 0.0, -0.25)):
    cyl('RiserPipe', 0.04, 1.0, (x, 1.1, z), 'copper', verts=14)
    sphere('Valve', 0.08, (x, 1.62, z), 'brass', seg=12)
    cyl('ValveWheel', 0.1, 0.02, (x, 1.74, z), 'amber', verts=20)
# the flywheel and two gears turn when you spin the dial
fly = empty('SpinZ1', (CX + 0.4, 1.78, -0.1)); spoked('Fly', 0.38, (0, 0, 0), 'copper', fly, n=8, rim=0.04)
g2 = empty('SpinZ2', (CX - 0.55, 1.7, 0.1)); spoked('GearA', 0.26, (0, 0, 0), 'brass', g2, n=6, rim=0.03)
g3 = empty('SpinZ3', (CX - 0.08, 1.68, 0.1)); spoked('GearB', 0.2, (0, 0, 0), 'copper', g3, n=6, rim=0.03, holes=False)
def teeth(parent, r, n, h, m, w=None):
    """real gear teeth round a wheel of radius r"""
    for i in range(n):
        a = i / n * math.pi * 2
        t = box('Tooth', (w or r * 6.28 / n * 0.42, h, 0.075), (math.sin(a) * (r + h * 0.4), math.cos(a) * (r + h * 0.4), 0), m, parent, bevel=0.004)
        t.rotation_euler = (0, a, 0)
teeth(fly, 0.38, 26, 0.07, 'copper'); teeth(g2, 0.26, 18, 0.06, 'brass'); teeth(g3, 0.2, 14, 0.055, 'copper')
# the glowing crystal in the middle, and two amber lamps with their own light
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.17)
cr = bpy.context.active_object; place(cr, 'Crystal', (CX, 1.55, 0.1), scale=(1, 1, 1.5)); cr.data.materials.append(M['crystal'])
cyl('TeslaCoil', 0.085, 0.26, (CX, 1.37, 0.1), 'copper', verts=24)  # a coil under the crystal, where the electric arcs start
for k in range(8):
    torus('TeslaBand', 0.092, 0.012, (CX, 1.26 + k * 0.035, 0.1), 'brass', axis='y')
cyl('TeslaBase', 0.14, 0.05, (CX, 1.25, 0.1), 'chrome', verts=24)
sphere('TeslaTop', 0.05, (CX, 1.52, 0.1), 'chrome', seg=12)
for nm, x in (('LampA', CX - 0.95), ('LampB', CX + 1.0)):
    lamp = empty(nm, (x, 1.2, 0.0))
    sphere(nm + 'Glow', 0.14, (x, 1.2, 0.0), 'amber', seg=20)
    cyl(nm + 'Cage', 0.17, 0.4, (x, 1.2, 0.0), 'brass', verts=8).display_type = 'WIRE'

# ---- two big spoked wheels at the front, and a rail
for sx in (-1.2, 1.15):
    w = empty('SpinZ%d' % (4 if sx < 0 else 5), (CX + sx, 0.78, 1.0))
    spoked('RollWheel', 0.55, (0, 0, 0), 'copper', w, n=10, rim=0.06)
    cyl('WheelAxle', 0.05, 0.3, (CX + sx, 0.78, 0.85), 'chrome', axis='z', verts=16)

# ---- the dial: a big wheel on a stand, to the right of the drum (the app turns it)
W = (2.45, 2.15, -0.1)
wheel = empty('Wheel', W); wheel.empty_display_type = 'PLAIN_AXES'
torus('WheelRim', 0.93, 0.05, (0, 0, 0), 'cyan', wheel, axis='z')
torus('WheelOuter', 1.0, 0.035, (0, 0, -0.01), 'copper', wheel, axis='z')
torus('WheelBrass', 1.08, 0.022, (0, 0, -0.02), 'brass', wheel, axis='z')
for i in range(12):
    a = i / 12 * math.pi * 2
    sphere('WheelStud', 0.034, (math.sin(a) * 0.93, math.cos(a) * 0.93, 0.07), 'white', wheel, seg=10)
for i in range(60):
    a = i / 60 * math.pi * 2
    b = box('WheelTick', (0.012, 0.05, 0.02), (math.sin(a) * 1.03, math.cos(a) * 1.03, 0.0), 'chrome', wheel, bevel=0.003)
    b.rotation_euler = (0, a, 0)
cyl('WheelHub', 0.25, 0.1, (0, 0, 0.06), 'gun', wheel, axis='z', verts=48, bevel=0.01)
torus('WheelHubRing', 0.25, 0.015, (0, 0, 0.115), 'amber', wheel, axis='z')
empty('WheelFace', (0, 0, 0), wheel)
# the back of the dial: a copper plate with rings and a hub, so it looks finished from behind
cyl('WheelBack', 0.97, 0.03, (0, 0, -0.045), 'copper', wheel, axis='z', verts=96, bevel=0.005)
torus('WheelBackRing', 0.6, 0.02, (0, 0, -0.07), 'brass', wheel, axis='z')
torus('WheelBackRing', 0.3, 0.02, (0, 0, -0.07), 'brass', wheel, axis='z')
cyl('WheelBackHub', 0.16, 0.08, (0, 0, -0.09), 'brass', wheel, axis='z', verts=32)
for i in range(8):
    a = i / 8 * math.pi * 2
    b = box('WheelBackSpoke', (0.03, 0.62, 0.02), (math.sin(a) * 0.46, math.cos(a) * 0.46, -0.075), 'copper', wheel, bevel=0.004)
    b.rotation_euler = (0, a, 0)
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.08, radius2=0.0, depth=0.22)
pin = bpy.context.active_object
place(pin, 'Pointer', (W[0], W[1] + 1.42, W[2] + 0.12), rot=(math.radians(180), 0, 0)); finish(pin, 'pink', False)
cyl('Axle', 0.08, 0.34, (W[0], W[1], W[2] - 0.12), 'copper', axis='z', verts=24)
box('Stand', (0.22, 1.9, 0.16), (W[0], 1.2, W[2] - 0.2), 'copper', bevel=0.03)
cyl('StandFoot', 0.5, 0.1, (W[0], 0.29, W[2] - 0.1), 'gun', verts=48, bevel=0.015)
for dx in (-1, 1):
    box('Brace', (0.07, 1.1, 0.06), (W[0] + dx * 0.4, 0.95, W[2] - 0.2), 'brass', bevel=0.01, rot=(0, math.radians(-dx * 14), 0))

# ---- the console in front of the dial, with two levers
con = empty('Console', (2.45, 0.78, 0.9), rot=(-0.55, 0, 0))
cyl('ConsoleColumn', 0.3, 0.5, (2.45, 0.5, 0.82), 'gun', verts=32, bevel=0.01)
box('ConsoleBody', (1.7, 0.5, 0.1), (0, 0, 0), 'copper', con, bevel=0.03)
box('ReadoutBezel', (1.58, 0.36, 0.02), (0, 0.1, 0.05), 'dark', con, bevel=0.01)
empty('ReadoutPlane', (0, 0.1, 0.057), con)
for sx in (-0.5, 0.5):
    box('PlateBezel', (0.54, 0.16, 0.014), (sx, -0.17, 0.052), 'dark', con, bevel=0.004)
for sx, name, m in ((-0.5, 'LeverGo', 'cyan'), (0.5, 'LeverToday', 'pink')):
    piv = empty(name, (sx, 0, 0.05), con)
    cyl(name + 'Base', 0.07, 0.1, (0, 0, 0), 'brass', piv, axis='x', verts=24)
    cyl(name + 'Stick', 0.022, 0.62, (0, 0.3, 0), 'chrome', piv, verts=16)
    sphere(name + 'Knob', 0.08, (0, 0.65, 0), m, piv, seg=20)
for i in range(5):
    box('Button', (0.07, 0.035, 0.02), (-0.2 + i * 0.1, -0.12, 0.056), 'amber' if i % 2 == 0 else 'white', con, bevel=0.006)

# ---- cables
def cable(points, name):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.02; cu.bevel_resolution = 4
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points) - 1)
    for p, c in zip(sp.bezier_points, points):
        p.co = T(*c); p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target='MESH'); o = bpy.context.active_object
    o.data.materials.append(M['dark']); return o
cable([(2.2, 0.3, 0.7), (1.4, 0.32, 0.95), (0.4, 0.3, 0.9), (CX + 1.0, 0.4, 0.6)], 'CableA')
cable([(2.8, 0.3, 0.7), (3.1, 0.3, 0.2), (2.8, 0.3, -0.5), (2.5, 0.4, -0.3)], 'CableB')

# ---- the big screen, on two posts
scr = empty('Screen', (0.3, 4.5, -1.5)); scr.scale = (0.78, 0.78, 0.78)
box('ScreenFrame', (4.46, 2.66, 0.16), (0, 0, -0.02), 'copper', scr, bevel=0.06)
box('ScreenInner', (4.2, 2.4, 0.02), (0, 0, 0.065), 'dark', scr, bevel=0.01)
empty('ScreenPlane', (0, 0, 0.075), scr)
# a thin amber line round the front edge, and a finished back: panel, ribs, bolts and a vent grille
for sy in (-1.27, 1.27):
    box('ScreenEdge', (4.4, 0.03, 0.02), (0, sy, 0.065), 'amber', scr, bevel=0.004)
for sx in (-2.17, 2.17):
    box('ScreenEdge', (0.03, 2.5, 0.02), (sx, 0, 0.065), 'amber', scr, bevel=0.004)
box('ScreenBack', (4.2, 2.4, 0.05), (0, 0, -0.13), 'gun', scr, bevel=0.015)
for sx in (-1.4, 0, 1.4):
    box('ScreenRib', (0.08, 2.3, 0.05), (sx, 0, -0.17), 'copper', scr, bevel=0.01)
box('ScreenRib', (4.1, 0.08, 0.05), (0, 0, -0.17), 'copper', scr, bevel=0.01)
for i in range(7):
    box('ScreenVent', (0.5, 0.03, 0.02), (1.2, 0.45 + i * 0.1, -0.2), 'dark', scr, bevel=0.004)
for sx in (-1.95, 1.95):
    for sy in (-1.05, 1.05):
        sphere('ScreenBolt', 0.05, (sx, sy, -0.17), 'chrome', scr, seg=10)
for x in (-1.4, 2.0):
    cyl('ScreenPost', 0.06, 3.3, (x, 1.75, -1.55), 'brass', verts=20)
    cyl('ScreenPostFoot', 0.22, 0.12, (x, 0.08, -1.55), 'copper', verts=32, bevel=0.01)


# ---- the big engine behind the drum: a jet-style turbine with a finned cowl, a flared nozzle, glowing plasma and a fan that spins (SpinX*)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bl as _bl
def lathe_x(name, prof, m, x0=0.0):
    o = _bl.lathe(name, [(r, t) for r, t in prof], M[m], 'x', (x0, CY, 0), 48)
    return o
box('PlateEngine', (3.2, 0.22, 2.7), (-4.2, 0.11, 0), 'brass', bevel=0.04)
box('PlateEngineTop', (2.95, 0.05, 2.45), (-4.2, 0.235, 0), 'dark', bevel=0.01)
for sz in (-1.36, 1.36): box('PlateEngineGlow', (3.0, 0.02, 0.03), (-4.2, 0.1, sz), 'amber', bevel=0.004)
for i in range(6):
    sphere('PlateBolt', 0.035, (-5.5 + i * 0.52, 0.26, 1.2), 'chrome', seg=10); sphere('PlateBolt', 0.035, (-5.5 + i * 0.52, 0.26, -1.2), 'chrome', seg=10)
for x in (-3.7, -5.0):
    box('EngineCradle', (0.4, 0.8, 1.9), (x, 0.62, 0), 'dark', bevel=0.03)
    box('EngineCradleCap', (0.56, 0.08, 2.0), (x, 1.05, 0), 'copper', bevel=0.02)
cyl('Coupling', 0.5, 0.8, (-2.75, CY, 0), 'gun', axis='x', verts=48, bevel=0.01)
torus('CouplingRing', 0.52, 0.045, (-2.5, CY, 0), 'brass', axis='x'); torus('CouplingRing', 0.52, 0.045, (-3.0, CY, 0), 'brass', axis='x')
lathe_x('EngineAdapter', [(0.55, -2.95), (0.8, -3.15), (1.15, -3.4), (1.28, -3.6)], 'copper')
lathe_x('EngineCowl', [(1.28, -3.6), (1.34, -3.7), (1.34, -4.9), (1.28, -5.05)], 'copper')
for x in (-3.8, -4.15, -4.5, -4.85): torus('CowlBand', 1.355, 0.05, (x, CY, 0), 'brass', axis='x')
for x in (-3.98, -4.68): torus('CowlGlow', 1.36, 0.028, (x, CY, 0), 'cyan', axis='x')
for i in range(22):   # cooling fins round the cowl
    a = i / 22 * math.pi * 2
    f = box('CowlFin', (1.0, 0.2, 0.035), (-4.3, CY + math.cos(a) * 1.42, math.sin(a) * 1.42), 'copper', bevel=0.006)
    f.rotation_euler = (a, 0, 0)
lathe_x('NozzleOuter', [(1.28, -5.05), (1.05, -5.25), (0.9, -5.55), (1.02, -6.0), (1.22, -6.4)], 'gun')
lathe_x('NozzleLip', [(1.22, -6.4), (1.26, -6.42), (1.26, -6.5), (1.2, -6.5)], 'brass')
lathe_x('NozzleInner', [(0.0, -5.4), (0.86, -5.4), (0.9, -5.6), (1.0, -6.0), (1.16, -6.38)], 'chrome')
lathe_x('PlasmaCore', [(0.0, -5.45), (0.82, -5.45)], 'plasma')
torus('NozzleGlowRing', 1.0, 0.045, (-5.52, CY, 0), 'amber', axis='x')
fan = empty('SpinX0', (-5.62, CY, 0))
for i in range(14):
    a = i / 14 * math.pi * 2
    b = box('FanBlade', (0.05, 0.62, 0.2), (0, math.cos(a) * 0.43, math.sin(a) * 0.43), 'chrome', fan, bevel=0.006); b.rotation_euler = (a + 0.35, 0, 0)
torus('FanRing', 0.78, 0.035, (0, 0, 0), 'chrome', fan, axis='x')
cyl('FanHub', 0.16, 0.2, (0, 0, 0), 'brass', fan, axis='x', verts=24)
sphere('FanCone', 0.15, (-0.12, 0, 0), 'chrome', fan, scale=(1.4, 1, 1), seg=16)
empty('Nozzle', (-6.5, CY, 0))
for z, y in ((-0.7, CY + 1.45), (0.7, CY + 1.45), (-1.25, CY + 0.2), (1.25, CY + 0.2)):   # exhaust stubs with glowing mouths
    cyl('ExhaustStack', 0.1, 0.5, (-4.55, y - 0.15 if abs(z) < 1 else y, z), 'chrome', verts=18)
    cyl('ExhaustMouth', 0.075, 0.03, (-4.55, (y + 0.1) if abs(z) < 1 else y, z), 'amber', verts=18)
for y in (CY + 0.6, CY - 0.6):  # two big pipes joining the engine to the drum
    cyl('EnginePipe', 0.075, 1.4, (-2.0 - 0.35, y, 0.85 if y > CY else -0.85), 'copper', axis='x', verts=16)
    torus('EnginePipeFlange', 0.1, 0.02, (-3.05, y, 0.85 if y > CY else -0.85), 'brass', axis='x')
for k in range(3):  # an intake ring of lamps round the adapter
    for j in range(8):
        a = j / 8 * math.pi * 2 + k * 0.2
        sphere('EngineLamp', 0.045, (-3.28 - k * 0.0, CY + math.cos(a) * 0.95, math.sin(a) * 0.95), 'amber' if j % 2 else 'cyan', seg=8)
    break

# ---- export
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', export_apply=True, export_yup=True,
                          export_cameras=False, export_lights=False, export_extras=False, export_materials='EXPORT')
print('exported', os.path.abspath(OUT), os.path.getsize(OUT), 'bytes')
