# Builds the three alien statues of the skyport as real 3D figures (feet at y = 0, facing +Z) and exports
# models/alien-grey.glb, alien-nordic.glb and alien-reptilian.glb.   Run:  blender --background --python tools/blender/make_people.py
# They are imaginary: shaped from how the stories describe them, not from any real being.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bl import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models')

def grey():
    skin = mat('GreySkin', 0x9aa5a8, 0.0, 0.42); eye = mat('GreyEye', 0x020305, 0.2, 0.04); dark = mat('GreyMouth', 0x4a5558, 0, 0.6)
    # head: a large smooth pear shape, narrow at the chin
    turned_y('Head', [(0.001, 1.04), (0.07, 1.06), (0.14, 1.14), (0.185, 1.25), (0.17, 1.37), (0.1, 1.44), (0.001, 1.47)], skin, (0, 0, 0), 40, (1, 0.9))
    for s in (-1, 1):
        blob('Eye', (s * 0.082, 1.2, 0.135), (0.075, 0.034, 0.02), eye, s * 0.55, 20)
        blob('Nostril', (s * 0.012, 1.1, 0.158), (0.004, 0.006, 0.004), dark, 0, 6)
    box('Mouth', (0.04, 0.004, 0.006), (0, 1.065, 0.148), dark)
    limb('Neck', [(0, 1.04, 0), (0, 0.92, 0)], [0.026, 0.034], skin)
    turned_y('Torso', [(0.001, 0.58), (0.06, 0.6), (0.075, 0.7), (0.07, 0.82), (0.085, 0.9), (0.07, 0.96), (0.001, 0.98)], skin, (0, 0, 0), 28, (1, 0.7))
    for s in (-1, 1):
        limb('Arm', [(s * 0.08, 0.93, 0), (s * 0.16, 0.74, 0.02), (s * 0.19, 0.52, 0.06), (s * 0.19, 0.36, 0.1)], [0.022, 0.017, 0.014, 0.012], skin)
        for k in range(4):  # four long fingers
            limb('Finger', [(s * 0.19, 0.36, 0.1), (s * (0.2 + (k - 1.5) * 0.012), 0.3, 0.12 + (k - 1.5) * 0.012)], [0.007, 0.004], skin, 6, False)
        limb('Leg', [(s * 0.045, 0.6, 0), (s * 0.06, 0.34, 0.02), (s * 0.06, 0.07, 0)], [0.036, 0.026, 0.018], skin)
        blob('Foot', (s * 0.06, 0.03, 0.04), (0.03, 0.03, 0.07), skin, 0, 12)
    return

def nordic():
    skin = mat('NordicSkin', 0xedc9a8, 0.0, 0.5); hair = mat('NordicHair', 0xeedfa8, 0.1, 0.38)
    robe = mat('NordicRobe', 0xf1f1ec, 0.05, 0.6); trim = mat('NordicGold', 0xe0b04a, 1.0, 0.28)
    eye = mat('NordicEye', 0x7fc8f0, 0, 0.1, 0.6); white = mat('Sclera', 0xf2f2ee, 0, 0.3); lip = mat('NordicLip', 0xb4655a, 0, 0.45)
    # head, a little long, with a nose, brows, eyes and lips
    blob('Head', (0, 1.93, 0), (0.1, 0.135, 0.115), skin, 0, 32)
    blob('Jaw', (0, 1.85, 0.02), (0.075, 0.07, 0.08), skin, 0, 20)
    blob('Nose', (0, 1.91, 0.108), (0.014, 0.03, 0.025), skin, 0.0, 10)
    for s in (-1, 1):
        blob('EyeWhite', (s * 0.04, 1.95, 0.098), (0.017, 0.011, 0.01), white, 0, 10)
        blob('Iris', (s * 0.04, 1.95, 0.107), (0.009, 0.009, 0.004), eye, 0, 8)
        box('Brow', (0.04, 0.006, 0.01), (s * 0.04, 1.985, 0.104), hair, rot=(0, 0, s * -0.12))
    box('Lips', (0.036, 0.008, 0.01), (0, 1.855, 0.106), lip, bevel=0.002)
    limb('Neck', [(0, 1.84, 0), (0, 1.72, 0)], [0.04, 0.05], skin)
    # long fair hair: a cap and falling locks
    turned_y('HairCap', [(0.001, 2.1), (0.08, 2.08), (0.115, 2.0), (0.125, 1.9)], hair, (0, 0.005, -0.012), 28, (1, 1.05))
    for k in range(13):
        a = (k / 13 - 0.5) * 2.5; x, z = math.sin(a) * 0.115, -math.cos(a) * 0.1
        limb('Lock', [(x, 1.97, z), (x * 1.1, 1.8, z - 0.02), (x * 1.0, 1.55 - abs(a) * 0.1, z - 0.04)], [0.02, 0.026, 0.004], hair, 8, False)
    # a long white robe with a gold collar, belt and hem
    turned_y('Robe', [(0.001, 1.74), (0.12, 1.73), (0.19, 1.62), (0.2, 1.4), (0.17, 1.2), (0.19, 0.9), (0.27, 0.5), (0.34, 0.12), (0.35, 0.02)], robe, (0, 0, 0), 40, (1, 0.82))
    turned_y('Belt', [(0.178, 1.2), (0.18, 1.14)], trim, (0, 0, 0), 32, (1, 0.82))
    turned_y('Collar', [(0.125, 1.75), (0.19, 1.62)], trim, (0, 0, 0), 32, (1, 0.8), smooth=False)
    turned_y('Hem', [(0.35, 0.05), (0.352, 0.0)], trim, (0, 0, 0), 40, (1, 0.82))
    for s in (-1, 1):
        limb('Arm', [(s * 0.19, 1.66, 0), (s * 0.28, 1.42, 0.06), (s * 0.3, 1.2, 0.2), (s * 0.18, 1.14, 0.34)], [0.052, 0.046, 0.04, 0.03], robe)
        limb('Sleeve', [(s * 0.3, 1.2, 0.2), (s * 0.18, 1.14, 0.34)], [0.065, 0.075], robe, 12, False)
        blob('Hand', (s * 0.15, 1.13, 0.39), (0.028, 0.02, 0.045), skin, 0, 12)
        blob('Foot', (s * 0.1, 0.03, 0.2), (0.045, 0.03, 0.09), skin, 0, 12)

def reptilian():
    skin = mat('ReptileSkin', 0x4f7d3c, 0.15, 0.4); belly = mat('ReptileBelly', 0xb6b46a, 0.1, 0.5)
    eye = mat('ReptileEye', 0xf2b81c, 0.3, 0.1, 0.8); slit = mat('Slit', 0x050505, 0, 0.2); horn = mat('ReptileHorn', 0x2c3a24, 0.3, 0.45)
    claw = mat('ReptileClaw', 0xd8d2b4, 0.2, 0.35)
    def part(name, fn, *a, **k):
        o = fn(name, *a, **k)
        return o
    # head: a long snout with brow ridges, nostrils and yellow slit-pupil eyes
    blob('Skull', (0, 2.06, 0.0), (0.13, 0.13, 0.17), skin, 0, 14, False)
    blob('Snout', (0, 2.0, 0.17), (0.085, 0.07, 0.17), skin, 0, 14, False)
    blob('Jaw', (0, 1.94, 0.15), (0.07, 0.035, 0.15), belly, 0, 12, False)
    for s in (-1, 1):
        blob('Eye', (s * 0.085, 2.1, 0.1), (0.032, 0.026, 0.026), eye, s * 0.3, 12)
        blob('Pupil', (s * 0.105, 2.1, 0.115), (0.005, 0.022, 0.012), slit, 0, 6)
        blob('Brow', (s * 0.085, 2.14, 0.1), (0.045, 0.014, 0.04), skin, s * 0.3, 8, False)
        blob('Nostril', (s * 0.025, 2.03, 0.33), (0.008, 0.008, 0.008), slit, 0, 6)
        limb('Horn', [(s * 0.06, 2.17, -0.03), (s * 0.1, 2.28, -0.12), (s * 0.12, 2.3, -0.24)], [0.026, 0.018, 0.003], horn, 8, False)
    for k in range(6): box('Tooth', (0.006, 0.02, 0.006), ((k - 2.5) * 0.02, 1.965, 0.22 + (0.05 if k in (0, 5) else 0)), claw)
    limb('Neck', [(0, 2.0, -0.04), (0, 1.84, -0.06), (0, 1.72, -0.04)], [0.07, 0.1, 0.13], skin, 10, False)
    # a broad chest, narrowing to a waist, with a pale belly
    turned_y('Chest', [(0.001, 1.0), (0.2, 1.05), (0.26, 1.3), (0.31, 1.5), (0.3, 1.68), (0.17, 1.8), (0.001, 1.82)], skin, (0, 0, 0), 14, (1, 0.7), False)
    box('Belly', (0.2, 0.7, 0.04), (0, 1.38, 0.2), belly, rot=(0.1, 0, 0), bevel=0.01)
    for k in range(7): box('Plate', (0.2 - k * 0.006, 0.012, 0.05), (0, 1.12 + k * 0.1, 0.22 - k * 0.004), belly, bevel=0.003)
    # spines down the back and a thick tail
    for k in range(10):
        y = 1.76 - k * 0.08; z = -0.2 + k * 0.0
        limb('Spine', [(0, y, -0.2 - (0.15 if k < 5 else 0.05)), (0, y + 0.1 - k * 0.006, -0.28 - (0.15 if k < 5 else 0.05))], [0.02, 0.003], horn, 6, False)
    limb('Tail', [(0, 1.05, -0.1), (0, 0.8, -0.45), (0, 0.45, -0.95), (0.1, 0.22, -1.5), (0.0, 0.1, -2.0), (-0.15, 0.04, -2.45)], [0.15, 0.16, 0.12, 0.08, 0.045, 0.004], skin, 12, True)
    for s in (-1, 1):
        # arms, hands with long claws
        limb('Arm', [(s * 0.33, 1.7, 0), (s * 0.5, 1.5, 0.05), (s * 0.55, 1.26, 0.22), (s * 0.5, 1.12, 0.38)], [0.085, 0.07, 0.055, 0.04], skin)
        blob('Hand', (s * 0.5, 1.08, 0.42), (0.045, 0.04, 0.06), skin, 0, 10, False)
        for k in range(3):
            limb('Claw', [(s * (0.5 + (k - 1) * 0.025), 1.07, 0.46), (s * (0.5 + (k - 1) * 0.035), 1.03, 0.55)], [0.012, 0.002], claw, 6, False)
        # legs bend backward at the knee, with a long foot
        limb('Leg', [(s * 0.17, 1.05, 0), (s * 0.2, 0.68, 0.16), (s * 0.19, 0.3, -0.04), (s * 0.19, 0.05, 0.12)], [0.13, 0.095, 0.06, 0.05], skin)
        blob('Foot', (s * 0.19, 0.03, 0.2), (0.07, 0.03, 0.14), skin, 0, 10, False)
        for k in range(3):
            limb('Toe', [(s * (0.19 + (k - 1) * 0.04), 0.03, 0.3), (s * (0.19 + (k - 1) * 0.05), 0.02, 0.4)], [0.014, 0.003], claw, 6, False)

for key, fn in (('grey', grey), ('nordic', nordic), ('reptilian', reptilian)):
    reset()
    fn()
    export(os.path.join(OUT, 'alien-%s.glb' % key))
