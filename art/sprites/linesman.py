"""The Linesman: a masked scavenger with a home-made coil rifle and a lantern on the pack. x is forward, y is left, z is up."""
import numpy as np

from flesh import Blob, Box, Cone, Noise, grow, unit, vec
from rig import bend, turn_x, turn_y, turn_z

HIPS = {'legL': vec(0, 0.095, 0.57), 'legR': vec(0, -0.095, 0.57)}
FEET = {'legL': vec(0.05, 0.13, 0.075), 'legR': vec(-0.03, -0.13, 0.075)}
SHOULDERS = {'armL': vec(0.0, 0.18, 0.93), 'armR': vec(-0.01, -0.18, 0.93)}
HANDS = {'armL': vec(0.33, -0.02, 0.795), 'armR': vec(0.09, -0.10, 0.785)}
THIGH, SHIN, UPPER, FORE = 0.27, 0.265, 0.215, 0.215
ELBOWS = {'armL': vec(0.1, 0.8, -0.8), 'armR': vec(-0.4, -0.8, -0.7)}
KNEES = vec(1, 0, 0.05)
GUN_Y, GUN_Z = -0.075, 0.86

noise = Noise(23)


def leg(name):
    hip, foot = HIPS[name], FEET[name]
    knee, ankle, _ = bend(hip, foot, THIGH, SHIN, KNEES)
    side = np.sign(hip[1])
    top, low, boot = f'{name}.0', f'{name}.1', f'{name}.2'
    cloth = [
        Blob(hip, vec(0.10, 0.095, 0.09), top, 'cloth', 0.05),
        Cone(hip, knee, 0.094, 0.078, top, 'cloth', 0.03),
        Cone(knee, knee * 0.25 + ankle * 0.75, 0.080, 0.074, low, 'cloth', 0.03),
    ]
    leather = [
        Cone(knee * 0.35 + ankle * 0.65, ankle, 0.070, 0.062, low, 'leather', 0.02),
        Box(foot + vec(0.045, 0, -0.030), vec(0.115, 0.058, 0.044), boot, 'leather', 0.03, 0.035),
        Box(foot + vec(0.045, 0, -0.062), vec(0.125, 0.064, 0.013), boot, 'sole', 0.004, 0.006),
        Box(knee * 0.2 + ankle * 0.8 + vec(0, side * 0.01, 0), vec(0.075, 0.070, 0.012), low, 'strap', 0.004, 0.006),
    ]
    metal = [Blob(knee + vec(0.055, 0, 0.005), vec(0.040, 0.066, 0.076), top, 'hull', 0.006)] if name == 'legL' else []
    return cloth, leather, metal


def arm(name):
    shoulder, hand = SHOULDERS[name], HANDS[name]
    elbow, wrist, _ = bend(shoulder, hand, UPPER, FORE, ELBOWS[name])
    side = np.sign(shoulder[1])
    top, low, glove = f'{name}.0', f'{name}.1', f'{name}.2'
    cloth = [Blob(shoulder, vec(0.085, 0.08, 0.085), top, 'cloth', 0.04), Cone(shoulder, elbow, 0.072, 0.060, top, 'cloth', 0.025), Cone(elbow, elbow * 0.3 + wrist * 0.7, 0.062, 0.055, low, 'cloth', 0.02)]
    leather = [Cone(elbow * 0.45 + wrist * 0.55, wrist, 0.060, 0.048, low, 'leather', 0.012), Blob(wrist, vec(0.052, 0.048, 0.046), glove, 'leather', 0.02)]
    tilt = turn_x(-side * 0.42)
    pad = shoulder + vec(0, side * 0.045, 0.048)
    metal = [
        Blob(pad, vec(0.115, 0.095, 0.062), top, 'team', 0.004, tilt.astype(np.float32)),
        Box(pad + vec(0, side * 0.055, -0.045), vec(0.098, 0.018, 0.034), top, 'hull', 0.004, 0.008, tilt.astype(np.float32)),
        Cone(pad + vec(0.05, side * 0.01, 0.052), pad + vec(0.05, side * 0.012, 0.068), 0.013, 0.011, top, 'iron', 0.002),
        Cone(pad + vec(-0.05, side * 0.01, 0.052), pad + vec(-0.05, side * 0.012, 0.068), 0.013, 0.011, top, 'iron', 0.002),
    ]
    return cloth, leather, metal


def torso():
    cloth = [
        Cone(vec(0, 0, 0.60), vec(-0.005, 0, 0.90), 0.128, 0.158, 'chest', 'cloth', 0.05),
        Blob(vec(0, 0, 0.58), vec(0.125, 0.145, 0.09), 'pelvis', 'cloth', 0.05),
    ]
    for k in range(10):
        a, b = (k / 10 * np.pi * 2, (k + 1) / 10 * np.pi * 2)
        ring = [vec(0.02 + 0.115 * np.cos(x), 0.125 * np.sin(x), 0.985 + 0.02 * np.cos(x * 3)) for x in (a, b)]
        cloth.append(Cone(ring[0], ring[1], 0.050, 0.050, 'chest', 'rag', 0.02))
    leather = [Box(vec(0, 0, 0.625), vec(0.145, 0.158, 0.021), 'pelvis', 'strap', 0.004, 0.014)]
    for x, y, r in ((0.13, 0.075, 0.1), (0.13, -0.085, -0.1), (0.02, 0.165, 1.57), (0.01, -0.165, 1.57), (-0.12, 0.10, 3.0)):
        leather.append(Box(vec(x, y, 0.565), vec(0.032, 0.044, 0.050), 'pelvis', 'leather', 0.006, 0.012, turn_z(r).astype(np.float32)))
    metal = [Box(vec(0.128, 0, 0.80), vec(0.026, 0.105, 0.098), 'chest', 'hull', 0.004, 0.012, turn_y(-0.12).astype(np.float32)), Box(vec(0.155, 0.035, 0.83), vec(0.010, 0.040, 0.030), 'chest', 'rust', 0.003, 0.004)]
    return cloth, leather, metal


def head():
    cloth = [Blob(vec(-0.045, 0, 1.135), vec(0.150, 0.146, 0.152), 'head', 'rag', 0.03), Cone(vec(-0.10, 0, 1.15), vec(-0.20, 0, 1.06), 0.09, 0.035, 'head', 'rag', 0.04), Blob(vec(-0.035, 0, 1.215), vec(0.150, 0.138, 0.105), 'head', 'iron', 0.006),
        Cone(vec(0.085, -0.120, 1.205), vec(0.085, 0.120, 1.205), 0.030, 0.030, 'head', 'leather', 0.006),
        Cone(vec(-0.150, -0.085, 1.200), vec(0.080, -0.128, 1.205), 0.024, 0.024, 'head', 'leather', 0.006),
        Cone(vec(-0.150, 0.085, 1.200), vec(0.080, 0.128, 1.205), 0.024, 0.024, 'head', 'leather', 0.006),
        Box(vec(-0.045, 0, 1.322), vec(0.125, 0.017, 0.050), 'head', 'team', 0.004, 0.008),
        Cone(vec(0.100, -0.058, 1.245), vec(0.140, -0.062, 1.272), 0.052, 0.050, 'head', 'rust', 0.003),
        Cone(vec(0.100, 0.058, 1.245), vec(0.140, 0.062, 1.272), 0.052, 0.050, 'head', 'rust', 0.003),
        Cone(vec(0.138, -0.062, 1.271), vec(0.152, -0.063, 1.280), 0.040, 0.038, 'head', 'lens', 0.001),
        Cone(vec(0.138, 0.062, 1.271), vec(0.152, 0.063, 1.280), 0.040, 0.038, 'head', 'lens', 0.001)]
    leather = [Blob(vec(0.055, 0, 1.105), vec(0.105, 0.098, 0.105), 'head', 'leather', 0.01)]
    metal = [Cone(vec(0.12, 0, 1.065), vec(0.205, 0, 1.035), 0.050, 0.040, 'head', 'iron', 0.01), Cone(vec(0.205, 0, 1.035), vec(0.225, 0, 1.028), 0.032, 0.030, 'head', 'soot', 0.002)]
    for side in (-1, 1):
        metal += [
            Cone(vec(0.16, side * 0.035, 1.035), vec(0.175, side * 0.092, 1.005), 0.030, 0.036, 'head', 'rust', 0.004),
            Cone(vec(0.105, side * 0.054, 1.150), vec(0.172, side * 0.060, 1.168), 0.054, 0.053, 'head', 'iron', 0.004),
            Cone(vec(0.170, side * 0.060, 1.168), vec(0.186, side * 0.061, 1.172), 0.043, 0.040, 'head', 'lens', 0.001),
        ]
    return cloth, leather, metal


def pack():
    metal = [
        Box(vec(-0.235, 0, 0.86), vec(0.090, 0.145, 0.165), 'chest', 'rust', 0.004, 0.016),
        Box(vec(-0.322, 0.0, 0.885), vec(0.016, 0.100, 0.080), 'chest', 'team', 0.002, 0.006),
        Box(vec(-0.322, -0.03, 0.755), vec(0.014, 0.060, 0.030), 'chest', 'iron', 0.002, 0.004),
        Box(vec(-0.322, 0.075, 0.755), vec(0.014, 0.024, 0.026), 'chest', 'lens', 0.002, 0.003),
        Box(vec(-0.235, 0, 1.030), vec(0.070, 0.115, 0.016), 'chest', 'team', 0.002, 0.006),
        Cone(vec(-0.235, -0.175, 0.76), vec(-0.235, -0.175, 0.95), 0.046, 0.046, 'chest', 'iron', 0.004),
        Box(vec(-0.235, 0.168, 0.84), vec(0.060, 0.030, 0.090), 'chest', 'iron', 0.004, 0.010),
        Cone(vec(-0.20, 0.085, 1.03), vec(-0.20, 0.085, 1.085), 0.030, 0.024, 'chest', 'iron', 0.004),
    ]
    for z in (0.76, 0.86, 0.96):
        metal.append(Box(vec(-0.235, 0, z), vec(0.097, 0.152, 0.008), 'chest', 'iron', 0.002, 0.003))
    return metal


def rifle():
    def at(x, y=0.0, z=0.0):
        return vec(x, GUN_Y + y, GUN_Z + z)

    metal = [
        Box(at(0.13), vec(0.150, 0.040, 0.054), 'gun', 'iron', 0.003, 0.010),
        Box(at(-0.065, 0, -0.015), vec(0.075, 0.028, 0.044), 'gun', 'leather', 0.004, 0.012),
        Box(at(0.10, 0, 0.066), vec(0.070, 0.018, 0.016), 'gun', 'rust', 0.002, 0.004),
        Box(at(0.19, 0, -0.085), vec(0.040, 0.030, 0.048), 'gun', 'rust', 0.003, 0.008),
        Cone(at(0.26), at(0.80), 0.030, 0.028, 'gun', 'soot', 0.002),
        Box(at(0.47, 0, 0.056), vec(0.200, 0.016, 0.012), 'gun', 'iron', 0.002, 0.004),
        Box(at(0.47, 0, -0.056), vec(0.200, 0.018, 0.013), 'gun', 'iron', 0.002, 0.004),
        Box(at(0.29), vec(0.022, 0.050, 0.062), 'gun', 'rust', 0.002, 0.008),
        Box(at(0.665), vec(0.022, 0.050, 0.062), 'gun', 'rust', 0.002, 0.008),
        Box(at(0.815), vec(0.055, 0.046, 0.050), 'gun', 'iron', 0.003, 0.008),
        Cone(at(0.868), at(0.874), 0.026, 0.026, 'gun', 'soot', 0.001),
    ]
    metal += [Cone(at(x), at(x + 0.022), 0.050, 0.050, 'gun', 'lens', 0.002) for x in (0.340, 0.424, 0.508, 0.592)]
    return metal


PAINT = {
    'cloth': vec(0.088, 0.078, 0.070), 'rag': vec(0.40, 0.29, 0.18), 'leather': vec(0.070, 0.036, 0.022), 'strap': vec(0.050, 0.030, 0.020), 'sole': vec(0.022, 0.017, 0.015),
    'hull': vec(0.62, 0.57, 0.48), 'iron': vec(0.105, 0.088, 0.080), 'rust': vec(0.30, 0.095, 0.035), 'soot': vec(0.022, 0.020, 0.022), 'team': vec(0.62, 0.62, 0.62), 'lens': vec(0.03, 0.46, 0.62),
}
GLOSS = {'cloth': 0.88, 'rag': 0.85, 'leather': 0.5, 'strap': 0.55, 'sole': 0.8, 'hull': 0.45, 'iron': 0.34, 'rust': 0.6, 'soot': 0.4, 'team': 0.42, 'lens': 0.12}
HARD = ('hull', 'iron', 'rust', 'team')


def paint(skin):
    p = skin.points
    none = np.zeros(len(p), dtype=np.float32)
    part = {name: skin.shares.get(name, none) for name in PAINT}
    color = sum(PAINT[name] * w[:, None] for name, w in part.items())
    gloss = sum(GLOSS[name] * w for name, w in part.items())
    hard = sum(part[name] for name in HARD)
    mottle = np.clip(noise.layers(p, 8, 3), -1, 1)
    color = color * (1 + mottle * 0.30 * (1 - part['lens']))[:, None]
    chips = np.clip(noise.layers(p + 5, 30, 2) * 2.0 - 1.05, 0, 1) * hard * (1 - part['iron'])
    color = color * (1 - chips[:, None]) + chips[:, None] * vec(0.13, 0.055, 0.028)
    hollow = np.clip(1.2 - skin.cavity * 1.35, 0, 1) * (1 - part['lens'])
    color = color * (1 - hollow * 0.82)[:, None]
    worn = np.clip(skin.cavity * 2.2 - 1.75, 0, 1) * (part['iron'] + part['rust'] + part['hull'] * 0.4)
    color = color + worn[:, None] * vec(0.16, 0.13, 0.11)
    dust = np.clip(1 - p[:, 2] / 0.30, 0, 1) * 0.45
    color = color * (1 - dust[:, None]) + dust[:, None] * vec(0.33, 0.22, 0.13)
    team = np.clip(part['team'] * 1.1 - chips * 0.9 - hollow * 0.3, 0, 1)
    return np.clip(color, 0, 1), np.clip(gloss + mottle * 0.08, 0.08, 1), team.astype(np.float32), np.clip(part['lens'], 0, 1).astype(np.float32)


def folds(p):
    ridges = 0.5 - np.abs(noise.layers(p * vec(1, 1, 0.55), 11, 2))
    creases = 0.5 - np.abs(noise.layers(p * vec(1, 1.4, 0.8) + 4, 23, 2))
    return -ridges * 0.024 - creases * 0.009 + noise.at(p, 48) * 0.0016


def build():
    groups = [leg('legL'), leg('legR'), arm('armL'), arm('armR'), torso(), head()]
    cloth, leather, metal = ([s for g in groups for s in g[i]] for i in range(3))
    face = Blob(vec(0.140, 0, 1.105), vec(0.135, 0.118, 0.130), 'head', 'rag', 0.02)
    return [grow(cloth, [face], step=0.0095, wrinkle=folds), grow(leather, step=0.008, wrinkle=lambda p: folds(p) * 0.25), grow([*metal, *pack()], step=0.0062, soften=0.004), grow(rifle(), step=0.0058, soften=0.003)]
