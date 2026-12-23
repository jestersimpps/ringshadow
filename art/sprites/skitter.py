"""The Skitter: a five-legged burrower whose ribcage is its mouth. x is forward, y is left, z is up, in game units."""
import numpy as np

from flesh import Blob, Cone, Noise, grow, unit, vec
from rig import bend, turn_x, turn_y

SPINE = [vec(-0.50, 0, 0.30), vec(-0.35, 0, 0.40), vec(-0.15, 0, 0.49), vec(0.03, 0, 0.54), vec(0.17, 0, 0.56)]
HINGE = (vec(-0.24, 0, 0.53), vec(0.15, 0, 0.62))
LEGS = {
    'front': (vec(0.15, 0.0, 0.31), vec(0.66, 0.0, 0), 0.38, 0.47, 1.36),
    'midL': (vec(0.02, 0.13, 0.38), vec(0.24, 0.51, 0), 0.35, 0.44, 1.18),
    'midR': (vec(0.02, -0.13, 0.38), vec(0.24, -0.51, 0), 0.35, 0.44, 1.18),
    'rearL': (vec(-0.32, 0.10, 0.36), vec(-0.44, 0.46, 0), 0.35, 0.44, 1.34),
    'rearR': (vec(-0.32, -0.10, 0.36), vec(-0.44, -0.46, 0), 0.35, 0.44, 1.34),
}
ANKLE = 0.085

noise = Noise(11)


def stature(bulk):
    """Heavy paws are taller as well as wider."""
    return max(1.0, bulk * 0.62)


def leg_shapes(name):
    return limb_shapes(name, *LEGS[name])


def limb_shapes(name, hip, foot, upper, lower, bulk):
    tall = stature(bulk)
    knee, ankle, lift = bend(hip, foot + vec(0, 0, ANKLE * tall), upper, lower, vec(0, 0, 1))
    ahead = unit(vec(foot[0] - hip[0], foot[1] - hip[1], 0))
    across = vec(-ahead[1], ahead[0], 0)
    thigh, shin, toe = f'{name}.upper', f'{name}.lower', f'{name}.foot'
    along = unit(knee - hip)
    down = unit(ankle - knee)
    back = unit(np.cross(across, down))
    bulge = hip + (knee - hip) * 0.36
    calf = knee + (ankle - knee) * 0.27
    shapes = [
        Blob(hip, vec(0.082, 0.074, 0.078) * bulk, thigh, 'flesh', 0.05),
        Cone(hip, bulge, 0.052 * bulk, 0.066 * bulk, thigh, 'sinew', 0.03, 0.30),
        Cone(bulge, knee, 0.064 * bulk, 0.026 * bulk, thigh, 'sinew', 0.02, 0.30),
        Blob(knee, vec(0.034, 0.034, 0.034) * bulk, thigh, 'knuckle', 0.012),
        Cone(knee - down * 0.01, knee + unit(lift * 0.9 - ahead * 0.55) * 0.125 * bulk, 0.026 * bulk, 0.003, thigh, 'claw', 0.012),
        Cone(knee, calf - back * 0.008, 0.028 * bulk, 0.043 * bulk, shin, 'sinew', 0.018, 0.30),
        Cone(calf - back * 0.008, ankle, 0.041 * bulk, 0.0165 * bulk, shin, 'sinew', 0.016, 0.26),
        Cone(calf + back * 0.034, ankle + back * 0.017, 0.012 * bulk, 0.009 * bulk, shin, 'rib', 0.009),
        Blob(ankle, vec(0.024, 0.024, 0.024) * bulk, shin, 'knuckle', 0.012),
        Cone(ankle, foot + ahead * 0.03 + vec(0, 0, 0.04 * tall), 0.022 * bulk, 0.03 * bulk, toe, 'sinew', 0.015, 0.2),
    ]
    for k in range(3):
        at = hip + (knee - hip) * (0.30 + 0.23 * k) + lift * (0.052 - 0.011 * k) * bulk
        shapes.append(Cone(at, at + along * 0.085 * bulk + lift * 0.022, (0.034 - 0.006 * k) * bulk, 0.010, thigh, 'plate', 0.007))
    for angle, long in ((-0.62, 1.0), (0.0, 1.28), (0.62, 1.0), (2.9, 0.62)):
        way = ahead * np.cos(angle) + across * np.sin(angle)
        root = foot + ahead * 0.026 + way * 0.018 + vec(0, 0, 0.042 * tall)
        joint = root + way * 0.062 * long * bulk + vec(0, 0, 0.034 * tall)
        tip = joint + way * 0.098 * long * bulk + vec(0, 0, -0.074 * tall)
        shapes += [Cone(root, joint, 0.019 * bulk, 0.0165 * bulk, toe, 'knuckle', 0.012), Cone(joint, tip, 0.0205 * bulk, 0.002, toe, 'claw', 0.004)]
    return shapes


def trunk_shapes():
    thick = (0.075, 0.150, 0.178, 0.155, 0.10)
    shapes = [Cone(a, b, ra, rb, 'trunk', 'sinew', 0.05, 0.13) for a, b, ra, rb in zip(SPINE, SPINE[1:], thick, thick[1:])]
    shapes += [
        Cone(SPINE[0] + vec(0.04, 0, 0), SPINE[0] + vec(-0.13, 0, -0.01), 0.052, 0.03, 'trunk', 'sinew', 0.04, 0.2),
        Cone(SPINE[0] + vec(-0.12, 0, -0.01), SPINE[0] + vec(-0.30, 0, 0.07), 0.03, 0.004, 'trunk', 'claw', 0.015),
        Blob(vec(-0.17, 0, 0.38), vec(0.2, 0.13, 0.12), 'trunk', 'flesh', 0.05),
    ]
    rng = np.random.default_rng(5)
    rows = 8
    for i in range(rows):
        t = i / (rows - 1)
        x = -0.46 + 0.60 * t
        z = np.interp(x, [p[0] for p in SPINE], [p[2] for p in SPINE])
        girth = np.interp(x, [p[0] for p in SPINE], thick)
        at = vec(x, 0, z)
        for side in (-1, 1):
            size = 0.86 + 0.34 * rng.random()
            tilt = turn_x(-side * 0.72) @ turn_y(0.34)
            spot = at + vec(0, side * girth * 0.66, girth * 0.72)
            shapes.append(Blob(spot, vec(0.082, 0.092, 0.024) * size, 'trunk', 'plate', 0.006, tilt.astype(np.float32)))
            lower = at + vec(-0.015, side * girth * 1.02, girth * 0.24)
            shapes.append(Blob(lower, vec(0.078, 0.080, 0.022) * size, 'trunk', 'plate', 0.006, (turn_x(-side * 1.28) @ turn_y(0.34)).astype(np.float32)))
            barb = spot + vec(-0.05, side * 0.045, -0.01)
            shapes.append(Cone(barb, barb + vec(-0.055, side * 0.052, 0.022) * size, 0.017, 0.002, 'trunk', 'plate', 0.008))
        height = 0.105 + 0.085 * np.sin(np.pi * (0.12 + 0.8 * t)) + 0.03 * rng.random()
        top = at + vec(0, 0, girth)
        shapes.append(Cone(top - vec(0, 0, 0.02), top + vec(-0.095, 0, height), 0.056, 0.006, 'trunk', 'crest', 0.012))
    return shapes


SACS = [(-0.40, 0.095, 0.35, 0.036), (-0.29, 0.145, 0.43, 0.05), (-0.18, 0.165, 0.38, 0.042), (-0.27, 0.13, 0.33, 0.036), (-0.09, 0.16, 0.34, 0.038)]


def sac_shapes():
    return [Blob(vec(x, y * side, z), vec(r, r * 0.9, r), 'trunk', 'sac', 0.006) for x, y, z, r in SACS for side in (-1, 1)]


def rib_path(t, side):
    start = HINGE[0] * (1 - t) + HINGE[1] * t
    wide = np.interp(t, [0, 0.5, 1], [0.20, 0.255, 0.262])
    deep = np.interp(t, [0, 0.5, 1], [0.29, 0.38, 0.43])
    ahead = np.interp(t, [0, 0.5, 1], [0.02, 0.13, 0.33])
    return [start + vec(ahead * np.sin(a * 0.55), side * wide * np.sin(a) ** 0.8, -deep * (1 - np.cos(a)) / 2) for a in np.linspace(0, np.pi * 0.92, 10)]


def shell_shapes(side):
    bone = 'ribL' if side > 0 else 'ribR'
    ribs = [rib_path(t, side) for t in np.linspace(0.02, 1, 6)]
    shapes = []
    for i, path in enumerate(ribs):
        lip = i == len(ribs) - 1
        for j, (a, b) in enumerate(zip(path, path[1:])):
            fat = 0.030 if lip else 0.0235
            shapes.append(Cone(a, b, fat * (1 - j * 0.055), fat * (0.945 - j * 0.055), bone, 'lip' if lip else 'rib', 0.010))
        if not lip:
            end = path[-1]
            shapes.append(Cone(end, end + vec(0.05, -side * 0.012, -0.05), 0.012, 0.002, bone, 'claw', 0.006))
    for near, far in zip(ribs, ribs[1:]):
        for (a, b), (c, d) in zip(zip(near, near[1:]), zip(far, far[1:])):
            inset = vec(1, 0.93, 1)
            for k in (0.25, 0.5, 0.75):
                shapes.append(Cone((a * (1 - k) + c * k) * inset, (b * (1 - k) + d * k) * inset, 0.009, 0.009, bone, 'web', 0.012))
    return shapes


def teeth(side):
    bone = 'ribL' if side > 0 else 'ribR'
    rng = np.random.default_rng(3 if side > 0 else 4)
    shapes = []
    for path, low, high, count, size in ((rib_path(1.0, side), 0.9, 8.9, 13, 1.0), (rib_path(0.8, side), 1.5, 8.2, 8, 0.8)):
        for j in np.linspace(low, high, count):
            i = min(int(j), len(path) - 2)
            root = path[i] + (path[i + 1] - path[i]) * (j - i)
            long = (0.075 + 0.095 * rng.random() ** 1.6) * size
            splay = rng.normal(0, 0.22, 3)
            inward = unit(vec(0.55 + splay[0], -side * (1.0 + splay[1]), (0.40 - root[2]) * 1.2 + splay[2]))
            bent = root + inward * long * 0.55 + vec(0.018, 0, 0.006)
            tip = root + inward * long + vec(-0.022, 0, 0.0)
            fat = 0.0165 * size * (0.8 + long * 3)
            shapes += [Cone(root + inward * 0.006, bent, fat, fat * 0.62, bone, 'tooth', 0.004), Cone(bent, tip, fat * 0.62, 0.0015, bone, 'tooth', 0.004)]
    return shapes


def wrinkles(p):
    ridges = 0.5 - np.abs(noise.layers(p * vec(1.5, 1, 1), 19, 2))
    calm = np.clip((p[:, 2] - 0.03) / 0.09, 0.12, 1)
    return (-ridges * 0.0085 + noise.at(p, 52) * 0.0022) * calm


PAINT = {
    'flesh': vec(0.38, 0.185, 0.165), 'sinew': vec(0.46, 0.245, 0.205), 'knuckle': vec(0.50, 0.33, 0.27), 'rib': vec(0.38, 0.215, 0.175), 'web': vec(0.20, 0.022, 0.034), 'lip': vec(0.30, 0.035, 0.04),
    'plate': vec(0.034, 0.024, 0.050), 'crest': vec(0.62, 0.62, 0.62), 'claw': vec(0.040, 0.026, 0.026), 'tooth': vec(0.80, 0.70, 0.48), 'sac': vec(0.62, 0.72, 0.05), 'gut': vec(0.16, 0.006, 0.014), 'feeler': vec(0.42, 0.10, 0.10), 'bone': vec(0.36, 0.30, 0.25),
}
GLOSS = {'flesh': 0.34, 'sinew': 0.36, 'knuckle': 0.4, 'rib': 0.36, 'web': 0.16, 'lip': 0.16, 'plate': 0.40, 'crest': 0.5, 'claw': 0.34, 'tooth': 0.28, 'sac': 0.12, 'gut': 0.12, 'feeler': 0.22, 'bone': 0.6}
SOFT = ('flesh', 'sinew', 'knuckle', 'rib', 'web', 'lip')


def paint(skin):
    p = skin.points
    none = np.zeros(len(p), dtype=np.float32)
    part = {name: skin.shares.get(name, none) for name in PAINT}
    color = sum(PAINT[name] * w[:, None] for name, w in part.items())
    gloss = sum(GLOSS[name] * w for name, w in part.items())
    soft = sum(part[name] for name in SOFT)
    bruise = np.clip(noise.layers(p, 6, 3), -1, 1)
    color = color * (1 + (bruise * 0.55 * soft)[:, None] * vec(0.7, 1.0, 0.8))
    vein = np.clip(1 - np.abs(noise.layers(p + 3.1, 13, 2)) * 7, 0, 1)
    color = color * (1 - (vein * 0.62 * soft)[:, None] * vec(0.55, 0.95, 0.70))
    hollow = np.clip(1.25 - skin.cavity * 1.45, 0, 1)
    color = color * (1 - hollow[:, None] * vec(0.70, 0.94, 0.88))
    belly = np.clip(-skin.normals[:, 2], 0, 1) * soft
    color = color * (1 - belly * 0.35)[:, None]
    grime = np.clip(1 - p[:, 2] / 0.16, 0, 1) * soft * 0.55
    color = color * (1 - grime[:, None]) + grime[:, None] * vec(0.20, 0.125, 0.075)
    edge = np.clip(noise.layers(p, 30, 2) - 0.25, 0, 1) * (part['plate'] + part['claw'])
    color = color + edge[:, None] * vec(0.19, 0.12, 0.20)
    team = np.clip(part['crest'], 0, 1)
    glow = np.clip(part['sac'] * (0.72 + 0.5 * noise.layers(p, 24, 2)), 0, 1) * np.clip(skin.cavity * 1.3, 0, 1)
    return np.clip(color, 0, 1), np.clip(gloss + bruise * 0.08 * soft, 0.08, 1), team.astype(np.float32), glow.astype(np.float32)


def build():
    gut = [Blob(vec(0.10, 0, 0.45), vec(0.17, 0.12, 0.16), 'trunk', 'gut', 0.03), Cone(vec(0.14, 0, 0.34), vec(0.36, 0, 0.26), 0.055, 0.03, 'trunk', 'gut', 0.03)]
    body = [*trunk_shapes(), *sac_shapes(), *(s for name in LEGS for s in leg_shapes(name))]
    parts = {'body': grow(body, step=0.008, wrinkle=wrinkles), 'gut': grow(gut, step=0.011, wrinkle=lambda p: noise.layers(p, 20, 2) * 0.016)}
    for side, name in ((1, 'L'), (-1, 'R')):
        parts[f'shell{name}'] = grow(shell_shapes(side), step=0.0072, wrinkle=lambda p: wrinkles(p) * 0.45)
        parts[f'teeth{name}'] = grow(teeth(side), step=0.0055)
    return parts
