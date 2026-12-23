"""The Gullet: a squat toad-thing whose neck is a mortar. The bulge you see climbing its throat is what lands on you."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, grow, unit, vec
from rig import Pose, about, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 0.86
PATH = [vec(-0.72, 0, 0.36), vec(-0.48, 0, 0.48), vec(-0.16, 0, 0.54), vec(0.14, 0, 0.52), vec(0.30, 0, 0.44)]
GIRTH = (0.14, 0.25, 0.33, 0.34, 0.27)
NECK = [vec(0.14, 0, 0.56), vec(0.24, 0, 0.84), vec(0.34, 0, 1.12), vec(0.43, 0, 1.36)]
WAY = unit(NECK[-1] - NECK[-2])
MOUTH = NECK[-1] + WAY * 0.05
LEGS = {'foreL': (vec(0.14, 0.28, 0.46), vec(0.34, 0.58, 0), 0.32, 0.33, 2.2), 'foreR': (vec(0.14, -0.28, 0.46), vec(0.34, -0.58, 0), 0.32, 0.33, 2.2), 'hindL': (vec(-0.48, 0.20, 0.42), vec(-0.60, 0.50, 0), 0.33, 0.33, 2.0), 'hindR': (vec(-0.48, -0.20, 0.42), vec(-0.60, -0.50, 0), 0.33, 0.33, 2.0)}
BEATS = {'foreL': 0.0, 'hindR': 0.25, 'foreR': 0.5, 'hindL': 0.75}
LIMBS = b.limbs_of(LEGS)
JOINTS = ('neck0', 'neck1', 'neck2')


def build():
    lips, hole, gut = b.throat(MOUTH, WAY, 0.215, 'neck2', 2.2)
    neck = []
    for i, bone in enumerate(JOINTS):
        neck += b.chain(NECK[i:i + 2], ((0.300, 0.265, 0.235, 0.225)[i], (0.300, 0.265, 0.235, 0.225)[i + 1]), bone, 'flesh', 0.06, 0.10)
    folds = [Blob(NECK[i] * (1 - k) + NECK[i + 1] * k, vec(0.300 - 0.022 * (i + k), 0.305 - 0.022 * (i + k), 0.030), JOINTS[i], 'flesh', 0.02, turn_y(0.36).astype(np.float32)) for i in range(3) for k in (0.15, 0.50, 0.85)]
    bile = [Blob(NECK[i] * (1 - k) + NECK[i + 1] * k + vec(0.215 - 0.018 * (i + k), side * 0.085, -0.03), vec(1, 0.95, 1) * r * 1.12, JOINTS[i], 'sac', 0.006) for i, k, side, r in ((0, 0.25, 1, 0.110), (0, 0.65, -1, 0.120), (1, 0.05, 1, 0.105), (1, 0.45, -1, 0.100), (1, 0.85, 1, 0.090), (2, 0.25, -1, 0.080), (2, 0.55, 1, 0.066))]
    glands = b.sacs([(-0.42, 0.245, 0.54, 0.130), (-0.62, 0.17, 0.48, 0.100), (-0.18, 0.325, 0.52, 0.115), (0.10, 0.32, 0.46, 0.095), (-0.30, 0.29, 0.36, 0.080)])
    body = [*b.chain(PATH, GIRTH, blend=0.08), Blob(vec(0.20, 0, 0.36), vec(0.24, 0.26, 0.20), 'trunk', 'flesh', 0.06), *neck, *folds, *bile, *glands, *b.armour(PATH, GIRTH, 5, 12, 1.65, 0.75, span=(0.0, 0.74)), *lips, *b.paws(LEGS)]
    spikes = [s for i, at in enumerate(NECK[1:]) for s in b.armour([at - vec(0.30, 0, 0.12), at - vec(0.10, 0, -0.02)], (0.05, 0.05), 1, 20 + i, 1.1, 0.9, JOINTS[i])]
    return [grow([*body, *spikes], [hole], step=0.0125, wrinkle=lambda p: wrinkles(p * 0.75) * 1.3, soften=0.014), grow(gut, step=0.016), grow(b.maw(MOUTH, WAY, 0.215, 'neck2', 0.13, 2, 18), step=0.0078)]


def squat(trunk, bends, bulges, feet, curl=0.0):
    bones, m = {'trunk': trunk}, trunk
    for bone, at, turn, fat in zip(JOINTS, NECK, bends, bulges):
        m = m @ about(at, turn)
        bones[bone] = m @ b.swell(at, (fat, fat, 1.0))
    return Pose(bones | b.step(LIMBS, feet, {name: trunk for name in LEGS}, curl))


BACK = vec(-0.1, 0, 0.45)


def run(t):
    a = TAU * t
    trunk = about(BACK, turn_x(0.06 * np.sin(a)) @ turn_y(0.035 * np.sin(2 * a)), (0, 0.025 * np.sin(a), 0.020 * np.cos(2 * a)))
    return squat(trunk, [turn_x(-0.05 * np.sin(a - k * 0.6)) @ turn_y(0.05 * np.sin(2 * a - k)) for k in range(3)], [1 + 0.03 * np.sin(2 * a - k) for k in range(3)], b.gait(t, LEGS, BEATS, STRIDE, 0.60, 0.12))


def idle(t):
    a = TAU * t
    return squat(about(BACK, np.eye(3), (0, 0, 0.012 * np.sin(a))), [turn_z(0.05 * np.sin(a)) @ turn_y(0.03 * np.sin(a - k)) for k in range(3)], [1 + 0.06 * np.sin(a - k * 1.2) for k in range(3)], b.home(LEGS))


def attack(t):
    """The bulge climbs, the neck whips back, and everything comes out."""
    bulge = [1 + 0.36 * float(np.exp(-((t - at) / 0.085) ** 2)) for at in (0.10, 0.24, 0.38)]
    whip = float(track(t, (0, 0), (0.30, -0.20), (0.40, -0.26), (0.50, 0.26), (0.72, 0.10), (1, 0)))
    squash = float(track(t, (0, 0), (0.30, -0.05), (0.40, -0.09), (0.50, 0.04), (0.75, 0.0), (1, 0)))
    gape = float(track(t, (0, 0), (0.42, 0.0), (0.50, 0.22), (0.72, 0.10), (1, 0)))
    bulge[2] += gape
    return squat(about(BACK, turn_y(0.25 * whip), (0, 0, squash)), [turn_y(whip * k) for k in (0.55, 0.80, 0.95)], bulge, b.home(LEGS))


def death(t):
    """The neck goes limp and swings round to the side, still leaking."""
    limp = float(ease((t - 0.08) / 0.65))
    spasm = 0.10 * np.sin(TAU * 2.2 * t) * (1 - limp)
    trunk = about(BACK, turn_x(float(track(t, (0, 0), (0.6, 0.30), (1, 0.26)))), (0, 0, -0.20 * limp))
    pose = squat(trunk, [turn_x(0.62 * limp + spasm) @ turn_y(0.30 * limp), turn_x(0.62 * limp) @ turn_y(0.12 * limp), turn_x(0.34 * limp) @ turn_y(0.16 * limp)], [1 - 0.16 * limp, 1 - 0.22 * limp, 1 - 0.20 * limp], b.home(LEGS))
    feet = {name: (spec[1].astype(float) * vec(1 + 0.12 * limp, 1 + 0.22 * limp, 1), 0.2 * limp) for name, spec in LEGS.items()}
    return Pose({**pose.bones, **b.step(LIMBS, feet, {name: trunk for name in LEGS})})


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 11, False), 'death': (death, 9, False)}
skins = build


def soft(pose):
    return []
