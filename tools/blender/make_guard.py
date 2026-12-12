# The officer at the lab's reception desk (an imaginary person): feet at y = 0, facing +Z, exported as models/lab-officer.glb.
# Run:  blender --background --python tools/blender/make_guard.py
# "HeadPivot" is the node the app turns so the officer looks at the visitor.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'lab-officer.glb')
reset()
skin = mat('OfficerSkin', 0xb9805c, 0.0, 0.55); hair = mat('OfficerHair', 0x1d140f, 0.05, 0.5); lip = mat('OfficerLip', 0x8c4f45, 0, 0.45)
suit = mat('OfficerSuit', 0x22406a, 0.25, 0.55); dark = mat('OfficerDark', 0x121a28, 0.4, 0.45); trim = mat('OfficerTrim', 0x6ff2ff, 0.2, 0.3, 1.2)
white = mat('OfficerWhite', 0xf2f2ee, 0, 0.3); iris = mat('OfficerIris', 0x2a1a10, 0, 0.15); shirt = mat('OfficerShirt', 0xdfe6ee, 0, 0.6)

# legs and shoes
for s in (-1, 1):
    limb('Leg', [(s * 0.1, 0.98, 0), (s * 0.11, 0.54, 0.01), (s * 0.11, 0.09, 0)], [0.085, 0.062, 0.048], dark, 16)
    blob('Shoe', (s * 0.11, 0.05, 0.05), (0.062, 0.052, 0.13), dark, 0, 16)
# hips, jacket, collar and belt
turned_y('Jacket', [(0.001, 0.93), (0.15, 0.95), (0.145, 1.06), (0.135, 1.14), (0.17, 1.3), (0.19, 1.4), (0.175, 1.47), (0.09, 1.53), (0.05, 1.55), (0.001, 1.55)], suit, (0, 0, 0), 32, (1, 0.68))
turned_y('Belt', [(0.152, 1.0), (0.155, 1.05), (0.148, 1.055)], dark, (0, 0, 0), 32, (1, 0.7))
box('Buckle', (0.06, 0.045, 0.02), (0, 1.028, 0.108), trim, bevel=0.006)
turned_y('Collar', [(0.062, 1.52), (0.056, 1.575), (0.05, 1.575)], shirt, (0, 0, 0), 24, (1, 0.9))
box('Zip', (0.012, 0.33, 0.012), (0, 1.3, 0.128), trim, rot=(-0.14, 0, 0))
box('Badge', (0.07, 0.085, 0.012), (-0.085, 1.34, 0.122), white, rot=(0, -0.3, 0), bevel=0.006)
box('BadgeBar', (0.05, 0.014, 0.008), (-0.086, 1.36, 0.13), trim, rot=(0, -0.3, 0))
# arms bent forward, hands resting on the counter
for s in (-1, 1):
    blob('Shoulder', (s * 0.19, 1.43, 0), (0.07, 0.065, 0.07), suit, 0, 16)
    limb('Arm', [(s * 0.2, 1.43, 0), (s * 0.27, 1.19, 0.06), (s * 0.19, 1.13, 0.3)], [0.056, 0.044, 0.032], suit, 16)
    limb('Cuff', [(s * 0.197, 1.134, 0.282), (s * 0.19, 1.13, 0.305)], [0.038, 0.038], trim, 16, False)
    blob('Hand', (s * 0.182, 1.125, 0.36), (0.035, 0.022, 0.056), skin, 0, 14)
    for k in range(4):
        x = s * (0.162 + k * 0.014)
        limb('Finger', [(x, 1.125, 0.39), (x - s * 0.004, 1.112, 0.44)], [0.0085, 0.007], skin, 8)
    limb('Thumb', [(s * 0.16, 1.12, 0.35), (s * 0.13, 1.108, 0.39)], [0.012, 0.009], skin, 8)
limb('Neck', [(0, 1.53, 0), (0, 1.62, 0.005)], [0.046, 0.044], skin, 16, False)

# the head, in one group
before = set(bpy.context.collection.objects)
blob('Skull', (0, 1.72, 0), (0.096, 0.122, 0.106), skin, 0, 32)
blob('Jaw', (0, 1.668, 0.018), (0.07, 0.062, 0.078), skin, 0, 24)
blob('Nose', (0, 1.705, 0.104), (0.016, 0.028, 0.022), skin, 0, 12)
box('Lips', (0.044, 0.011, 0.012), (0, 1.657, 0.093), lip, bevel=0.004)
for s in (-1, 1):
    blob('EyeWhite', (s * 0.035, 1.735, 0.092), (0.018, 0.011, 0.011), white, 0, 12)
    blob('Iris', (s * 0.035, 1.735, 0.102), (0.0085, 0.0085, 0.004), iris, 0, 10)
    box('Brow', (0.042, 0.008, 0.012), (s * 0.036, 1.765, 0.099), hair, rot=(0, 0, s * -0.1), bevel=0.003)
    blob('Ear', (s * 0.096, 1.715, 0), (0.014, 0.028, 0.018), skin, 0, 10)
blob('HairTop', (0, 1.775, -0.014), (0.106, 0.082, 0.112), hair, 0, 32)
blob('HairBack', (0, 1.72, -0.042), (0.101, 0.11, 0.082), hair, 0, 24)
blob('Bun', (0, 1.7, -0.13), (0.05, 0.05, 0.046), hair, 0, 20)
# headset with a microphone
limb('Band', [(-0.104, 1.72, -0.005), (-0.085, 1.82, -0.005), (0, 1.862, -0.005), (0.085, 1.82, -0.005), (0.104, 1.72, -0.005)], [0.007] * 5, dark, 8)
blob('Cup', (-0.108, 1.715, -0.002), (0.018, 0.036, 0.032), dark, 0, 14)
limb('Boom', [(-0.112, 1.705, 0.01), (-0.09, 1.655, 0.08), (-0.045, 1.65, 0.11)], [0.005] * 3, dark, 8)
blob('Mic', (-0.04, 1.65, 0.112), (0.012, 0.01, 0.01), trim, 0, 10)
head = [o for o in bpy.context.collection.objects if o not in before]
pivot = empty('HeadPivot', (0, 1.62, 0))
bpy.context.view_layer.update()
for o in head:
    o.parent = pivot; o.matrix_parent_inverse = pivot.matrix_world.inverted()

export(OUT)
