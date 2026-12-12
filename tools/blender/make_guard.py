# The security officer at the lab's reception desk (an imaginary person), seated in a futuristic chair: feet end of the
# chair at y = 0, facing +Z, exported as models/lab-officer.glb.
# Run:  blender --background --python tools/blender/make_guard.py
# "HeadPivot" is the node the app turns so the officer looks at the visitor.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *
from bl import _link

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'lab-officer.glb')
reset()
skin = mat('OfficerSkin', 0xa9714f, 0.0, 0.55); hair = mat('OfficerHair', 0x14100d, 0.05, 0.55); lip = mat('OfficerLip', 0x7d463e, 0, 0.45)
suit = mat('OfficerSuit', 0x1b2740, 0.2, 0.6); vest = mat('OfficerVest', 0x0d1117, 0.35, 0.5); plate = mat('OfficerPlate', 0x3a4558, 0.85, 0.32)
boot = mat('OfficerBoot', 0x07090d, 0.4, 0.4); trim = mat('OfficerTrim', 0x6ff2ff, 0.2, 0.3, 1.4); amber = mat('OfficerAmber', 0xffa040, 0.2, 0.3, 1.0)
white = mat('OfficerWhite', 0xf2f2ee, 0, 0.3); iris = mat('OfficerIris', 0x1c110a, 0, 0.15); letters = mat('OfficerLetters', 0xf4fbff, 0, 0.4, 0.5)
shell = mat('ChairShell', 0xdbe4ee, 0.55, 0.22); frame = mat('ChairFrame', 0x222c3b, 0.9, 0.3); pad = mat('ChairPad', 0x10151e, 0.1, 0.65)


def text(body, size, at, m):
    c = bpy.data.curves.new('t', 'FONT'); c.body = body; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o)
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    verts = [(at[0] + v.co.x, at[1] + v.co.y, at[2]) for v in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(o, do_unlink=True)
    _link('Letters', verts, faces, m, False)


# ------------------------------------------------------------------ the chair: a high-backed pod on a single column
turned_y('Base', [(0.001, 0.0), (0.34, 0.0), (0.34, 0.035), (0.26, 0.07), (0.001, 0.07)], frame, (0, 0, -0.05), 40)
turned_y('BaseGlow', [(0.342, 0.012), (0.348, 0.024), (0.342, 0.036)], trim, (0, 0, -0.05), 48)
rod('Column', (0, 0.07, -0.05), (0, 0.66, -0.05), 0.06, frame, 20)
for y in (0.3, 0.36):
    turned_y('Collar', [(0.062, y), (0.082, y + 0.012), (0.062, y + 0.024)], trim, (0, 0, -0.05), 24)
turned_y('FootRing', [(0.27, 0.2), (0.295, 0.215), (0.27, 0.23), (0.245, 0.215), (0.27, 0.2)], plate, (0, 0, 0.14), 40, (1, 0.9))
rod('FootStrut', (0, 0.215, -0.05), (0, 0.215, 0.37), 0.022, frame, 10)
box('Seat', (0.56, 0.09, 0.5), (0, 0.67, 0.02), shell, bevel=0.035)
box('SeatPad', (0.46, 0.06, 0.42), (0, 0.735, 0.03), pad, bevel=0.028)
box('SeatGlow', (0.5, 0.014, 0.01), (0, 0.66, 0.272), trim)
# the back: one curved shell rising behind the head, narrow at the waist and crest, with light running down both edges
ROWS = [(0.72, 0.21, -0.23), (0.9, 0.24, -0.255), (1.12, 0.29, -0.275), (1.34, 0.32, -0.29), (1.55, 0.27, -0.295), (1.72, 0.2, -0.28), (1.82, 0.12, -0.265)]
COLS = 12
verts = []
for depth in (0.0, -0.055):
    for y, half, z in ROWS:
        for i in range(COLS + 1):
            u = i / COLS * 2 - 1
            verts.append((u * half, y, z + depth + 0.1 * u * u))     # the sides wrap forward
n, w = len(ROWS), COLS + 1
faces = []
for side in (0, 1):
    base = side * n * w
    faces += [(base + j * w + i, base + j * w + i + 1, base + (j + 1) * w + i + 1, base + (j + 1) * w + i) for j in range(n - 1) for i in range(COLS)]
rim = [i for i in range(w)] + [j * w + COLS for j in range(1, n)] + [(n - 1) * w + i for i in range(COLS - 1, -1, -1)] + [j * w for j in range(n - 2, 0, -1)]
faces += [(rim[k], rim[(k + 1) % len(rim)], rim[(k + 1) % len(rim)] + n * w, rim[k] + n * w) for k in range(len(rim))]
_link('Back', verts, faces, shell, True, 0.012)
for s in (-1, 1):
    edge = [(s * (half - 0.022), y, z + 0.1 + 0.004) for y, half, z in ROWS]
    for p0, p1 in zip(edge, edge[1:]):
        rod('Seam', p0, p1, 0.011, trim, 8)
box('Cushion', (0.34, 0.62, 0.05), (0, 1.14, -0.215), pad, bevel=0.022)
box('Crest', (0.2, 0.022, 0.014), (0, 1.83, -0.232), amber)
for s in (-1, 1):
    rod('ArmPost', (s * 0.33, 0.68, -0.08), (s * 0.34, 0.93, -0.08), 0.022, frame, 10)
    box('ArmRest', (0.09, 0.05, 0.36), (s * 0.34, 0.955, 0.02), shell, bevel=0.022)
    box('ArmGlow', (0.012, 0.014, 0.28), (s * 0.388, 0.955, 0.02), trim)

# ------------------------------------------------------------------ the officer, seated
# legs: thighs forward along the seat, shins down to the foot ring, tactical boots
for s in (-1, 1):
    limb('Leg', [(s * 0.11, 0.84, -0.03), (s * 0.13, 0.82, 0.36), (s * 0.13, 0.31, 0.38)], [0.095, 0.072, 0.052], suit, 16)
    box('KneePad', (0.11, 0.12, 0.05), (s * 0.13, 0.8, 0.43), plate, bevel=0.022)
    turned_y('BootLeg', [(0.06, 0.26), (0.068, 0.42), (0.058, 0.43)], boot, (s * 0.13, 0, 0.38), 20)
    box('Boot', (0.12, 0.085, 0.23), (s * 0.13, 0.275, 0.43), boot, bevel=0.035)
    box('Holster', (0.05, 0.16, 0.09), (s * 0.2, 0.82, 0.13), vest, rot=(1.35, 0, 0), bevel=0.018)
# torso, broad at the shoulders
turned_y('Torso', [(0.001, 0.79), (0.165, 0.81), (0.15, 0.93), (0.158, 1.04), (0.2, 1.18), (0.215, 1.27), (0.185, 1.34), (0.09, 1.39), (0.001, 1.4)], suit, (0, 0, -0.01), 32, (1, 0.66))
turned_y('Vest', [(0.166, 0.96), (0.178, 1.04), (0.214, 1.18), (0.228, 1.26), (0.196, 1.325), (0.13, 1.35)], vest, (0, 0, -0.008), 32, (1, 0.7))
turned_y('Belt', [(0.166, 0.855), (0.176, 0.87), (0.176, 0.93), (0.166, 0.945)], boot, (0, 0, -0.01), 32, (1, 0.72))
box('Buckle', (0.07, 0.05, 0.02), (0, 0.9, 0.122), amber, bevel=0.008)
for x in (-0.13, -0.065, 0.065, 0.13):
    box('Pouch', (0.055, 0.085, 0.045), (x, 1.0, 0.128 - abs(x) * 0.2), vest, bevel=0.016)
    box('PouchFlap', (0.058, 0.022, 0.048), (x, 1.035, 0.129 - abs(x) * 0.2), plate, bevel=0.006)
box('ChestPlate', (0.27, 0.085, 0.03), (0, 1.14, 0.147), plate, bevel=0.012)
text('SECURITY', 0.047, (0, 1.14, 0.1635), letters)
box('ChestGlow', (0.22, 0.008, 0.01), (0, 1.092, 0.158), trim)
# shield badge and shoulder radio
box('Badge', (0.05, 0.058, 0.014), (-0.09, 1.235, 0.15), amber, bevel=0.008)
box('BadgePoint', (0.032, 0.032, 0.012), (-0.09, 1.205, 0.149), amber, rot=(0, 0, math.pi / 4), bevel=0.004)
box('Radio', (0.055, 0.095, 0.04), (0.11, 1.245, 0.145), boot, bevel=0.012)
box('RadioLamp', (0.012, 0.012, 0.008), (0.125, 1.275, 0.168), trim)
rod('Aerial', (0.095, 1.29, 0.145), (0.095, 1.39, 0.13), 0.005, boot, 8)
turned_y('Collar', [(0.066, 1.38), (0.062, 1.43), (0.055, 1.432)], vest, (0, 0, 0), 24, (1, 0.9))
# armoured shoulders, arms forward, gloved hands on the counter
for s in (-1, 1):
    blob('Shoulder', (s * 0.22, 1.27, -0.005), (0.082, 0.072, 0.082), suit, 0, 18)
    box('Pauldron', (0.13, 0.05, 0.15), (s * 0.245, 1.335, -0.005), plate, rot=(0, 0, -s * 0.42), bevel=0.022)
    box('PauldronGlow', (0.09, 0.01, 0.012), (s * 0.255, 1.343, 0.074), trim, rot=(0, 0, -s * 0.42))
    before_arm = set(bpy.context.collection.objects)
    limb('Arm', [(s * 0.23, 1.27, 0), (s * 0.29, 1.11, 0.15), (s * 0.17, 1.13, 0.42)], [0.064, 0.05, 0.036], suit, 16)
    box('ArmPatch', (0.012, 0.055, 0.055), (s * 0.314, 1.2, 0.07), amber, rot=(0.7, 0, -s * 0.2), bevel=0.004)
    limb('Cuff', [(s * 0.185, 1.128, 0.39), (s * 0.168, 1.131, 0.43)], [0.043, 0.043], plate, 16, False)
    blob('Hand', (s * 0.155, 1.128, 0.485), (0.038, 0.025, 0.058), boot, 0, 14)
    for k in range(4):
        x = s * (0.134 + k * 0.015)
        limb('Finger', [(x, 1.128, 0.515), (x - s * 0.006, 1.112, 0.565)], [0.0095, 0.0075], boot, 8)
    limb('Thumb', [(s * 0.128, 1.122, 0.47), (s * 0.095, 1.11, 0.51)], [0.013, 0.01], boot, 8)
    if s > 0: reach = [o for o in bpy.context.collection.objects if o not in before_arm]   # the arm that takes your ID
limb('Neck', [(0, 1.37, 0), (0, 1.47, 0.005)], [0.056, 0.052], skin, 16, False)

# the head, in one group
before = set(bpy.context.collection.objects)
blob('Skull', (0, 1.57, 0), (0.096, 0.12, 0.106), skin, 0, 32)
blob('Jaw', (0, 1.52, 0.016), (0.08, 0.062, 0.08), skin, 0, 24)
blob('Stubble', (0, 1.502, 0.03), (0.066, 0.038, 0.07), mat('OfficerStubble', 0x6d4a38, 0, 0.8), 0, 20)
blob('Nose', (0, 1.555, 0.104), (0.017, 0.028, 0.022), skin, 0, 12)
box('Lips', (0.046, 0.01, 0.012), (0, 1.507, 0.097), lip, bevel=0.004)
for s in (-1, 1):
    blob('EyeWhite', (s * 0.035, 1.583, 0.092), (0.017, 0.009, 0.011), white, 0, 12)
    blob('Iris', (s * 0.035, 1.583, 0.102), (0.0075, 0.0075, 0.004), iris, 0, 10)
    box('Brow', (0.045, 0.01, 0.014), (s * 0.036, 1.607, 0.099), hair, rot=(0, 0, s * 0.12), bevel=0.003)
    blob('Ear', (s * 0.096, 1.565, 0), (0.014, 0.028, 0.018), skin, 0, 10)
blob('HairBack', (0, 1.565, -0.038), (0.1, 0.1, 0.08), hair, 0, 24)
# peaked security cap with a badge
turned_y('CapBand', [(0.103, 1.622), (0.108, 1.65), (0.106, 1.665)], vest, (0, 0, -0.004), 36, (1, 1.08))
turned_y('CapCrown', [(0.106, 1.665), (0.12, 1.695), (0.108, 1.718), (0.06, 1.73), (0.001, 1.732)], vest, (0, 0, -0.008), 36, (1, 1.08))
turned_y('CapLine', [(0.107, 1.642), (0.1105, 1.649), (0.108, 1.656)], trim, (0, 0, -0.004), 36, (1, 1.08))
box('Peak', (0.14, 0.014, 0.075), (0, 1.628, 0.128), boot, rot=(0.22, 0, 0), bevel=0.006)
box('CapBadge', (0.032, 0.034, 0.012), (0, 1.684, 0.121), amber, bevel=0.006)
# a head-up lens over one eye, and the headset with its microphone
box('Lens', (0.05, 0.028, 0.005), (0.038, 1.584, 0.117), mat('OfficerLens', 0x6ff2ff, 0, 0.1, 0.8, 0.35))
rod('LensArm', (0.064, 1.592, 0.115), (0.102, 1.592, 0.03), 0.005, boot, 8)
blob('Cup', (0.108, 1.565, -0.002), (0.02, 0.04, 0.035), boot, 0, 14)
blob('CupLamp', (0.128, 1.565, -0.002), (0.005, 0.012, 0.012), trim, 0, 10)
limb('Boom', [(0.112, 1.55, 0.012), (0.09, 1.502, 0.082), (0.045, 1.497, 0.112)], [0.005] * 3, boot, 8)
blob('Mic', (0.04, 1.497, 0.114), (0.012, 0.01, 0.01), trim, 0, 10)
head = [o for o in bpy.context.collection.objects if o not in before]
# sit the whole arrangement a little higher; the chair's base stays on the floor and its column stretches
LIFT = 0.09
for o in bpy.context.collection.objects:
    if o.type == 'MESH':
        for v in o.data.vertices:
            if v.co.z > 0.1: v.co.z += LIFT
pivot = empty('HeadPivot', (0, 1.47 + LIFT, 0))
bpy.context.view_layer.update()
for o in head:
    o.parent = pivot; o.matrix_parent_inverse = pivot.matrix_world.inverted()
# "ReachArm" turns at the shoulder; "ReachHand" marks where the hand holds things
arm = empty('ReachArm', (0.23, 1.27 + LIFT, 0))
grip = empty('ReachHand', (0.155, 1.128 + LIFT, 0.5))
bpy.context.view_layer.update()
for o in reach + [grip]:
    o.parent = arm; o.matrix_parent_inverse = arm.matrix_world.inverted()

export(OUT)
