"""The Dirge: a walking stalk whose fist of claws holds one great glowing sac up to the air."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, Cone, grow, unit, vec
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 0.90
STALK = [vec(0, 0, 0.16), vec(-0.03, 0, 0.42), vec(-0.05, 0, 0.70), vec(-0.03, 0, 0.94)]
CUP = vec(0.02, 0, 1.20)
FINGERS = 7
ROOTS = 11


def finger(k):
    """One claw of the cup, as a curve from palm to tip."""
    a = (k + 0.5) / FINGERS * TAU + np.pi
    out = vec(np.cos(a), np.sin(a), 0)
    back = 0.75 + 0.45 * max(0.0, -np.cos(a))
    return a, [CUP + out * r + vec(0, 0, z * back) for r, z in ((0.09, -0.24), (0.215, -0.13), (0.262, 0.04), (0.225, 0.19), (0.120, 0.285))]


def build():
    stalk = b.chain(STALK, (0.150, 0.100, 0.088, 0.125), 'stalk', 'sinew', 0.05, 0.22)
    base = [Blob(vec(0, 0, 0.13), vec(0.20, 0.20, 0.11), 'stalk', 'flesh', 0.06)]
    palm = [Blob(CUP - vec(0.02, 0, 0.21), vec(0.19, 0.19, 0.11), 'cup', 'flesh', 0.05), Blob(CUP + vec(-0.17, 0, 0.02), vec(0.10, 0.20, 0.24), 'cup', 'flesh', 0.05)]
    ridge = [Cone(CUP + vec(-0.25, y, z), CUP + vec(-0.36, y * 1.7, z + 0.08), 0.045, 0.005, 'cup', 'crest', 0.012) for y, z in ((0, 0.20), (0, 0.06), (-0.10, 0.13), (0.10, 0.13), (-0.13, -0.03), (0.13, -0.03), (0, -0.10))]
    claws = []
    for k in range(FINGERS):
        _, path = finger(k)
        bone = f'finger{k}'
        claws += b.chain(path[:4], (0.062, 0.052, 0.042, 0.030), bone, 'sinew', 0.02, 0.15) + [Cone(path[3], path[4], 0.032, 0.003, bone, 'crest' if k % 2 else 'claw', 0.006), Blob(path[2], vec(0.050, 0.050, 0.050), bone, 'knuckle', 0.012)]
    small = [Blob(p, vec(1, 1, 1) * r, 'stalk', 'sac', 0.006) for p, r in ((vec(0.07, 0.06, 0.52), 0.045), (vec(0.05, -0.08, 0.66), 0.050), (vec(-0.10, 0.07, 0.36), 0.040), (vec(0.06, -0.05, 0.36), 0.036))]
    sac = [Blob(CUP + vec(0.02, 0, 0.03), vec(0.205, 0.205, 0.215), 'sac', 'sac', 0.02)] + [Blob(CUP + vec(0.02 + 0.15 * np.cos(a), 0.15 * np.sin(a), 0.03 + 0.11 * np.sin(a * 2.3)), vec(1, 1, 1) * 0.075, 'sac', 'sac', 0.02) for a in np.linspace(0, TAU, 8)[:-1]]
    return [grow([*stalk, *base, *palm, *ridge, *claws, *small], step=0.0088, wrinkle=wrinkles), grow(sac, step=0.0095)]


def roots(beat, forward, limp=0.0, reach=1.0):
    pieces = []
    for k in range(ROOTS):
        a = (k + 0.5) / ROOTS * TAU
        push = 0.55 * forward * np.sin(TAU * beat + k * 2.399)
        way = vec(np.cos(a) + push, np.sin(a), 0.10)
        curve = b.writhe(vec(np.cos(a) * 0.10, np.sin(a) * 0.10, 0.17), way, (0.50 + 0.10 * (k % 3)) * reach, beat + k * 0.13, k, 14, 0.5 * (-1) ** k, 0.95, 0.42 * (1 - 0.7 * limp), 0.022)
        pieces.append(b.tentacle(curve, 0.052, 0.10, claw=0.14, stripe=k % 3 == 0))
    return pieces


def sway(bend, twist, cup, open_, sac, beat, forward, limp=0.0, shift=(0, 0, 0)):
    stalk = about(vec(0, 0, 0.12), turn_z(twist) @ turn_y(bend), shift)
    head = stalk @ about(STALK[-1], turn_y(cup[0]) @ turn_x(cup[1]))
    bones = {'stalk': stalk, 'cup': head, 'sac': head @ b.swell(CUP, sac)}
    for k in range(FINGERS):
        a, path = finger(k)
        bones[f'finger{k}'] = head @ about(path[0], turn_z(a) @ turn_y(open_) @ turn_z(-a))
    pose = Pose(bones)
    pose.whips = roots(beat, forward, limp)
    return pose


def run(t):
    a = TAU * t
    return sway(0.13 + 0.05 * np.sin(2 * a), 0.05 * np.sin(a), (-0.08 + 0.05 * np.sin(2 * a + 1), 0.07 * np.sin(a)), 0.04 * np.sin(a), 1 + 0.03 * np.sin(2 * a), t, 1.0)


def idle(t):
    a = TAU * t
    return sway(0.03 * np.sin(a), 0.06 * np.sin(a), (0.04 * np.sin(a + 1), 0.05 * np.cos(a)), 0.05 + 0.06 * np.sin(a), 1 + 0.06 * np.sin(a), t, 0.25)


def attack(t):
    """Leans over its flock; the fist opens and the sac heaves."""
    wide = float(track(t, (0, 0), (0.38, 1), (0.62, 1), (1, 0)))
    pump = 1 + 0.24 * wide + 0.05 * np.sin(TAU * 3 * t) * wide
    return sway(0.20 * wide, 0.0, (0.10 * wide, 0.05 * np.sin(TAU * 2 * t) * wide), 0.55 * wide, pump, t, 0.2)


def death(t):
    fall = float(track(t, (0, 0), (0.15, -0.14), (0.62, 1.48), (0.74, 1.38), (1, 1.46)))
    burst = float(track(t, (0, 1), (0.40, 1.10), (0.62, 1.15), (0.74, 0.55), (1, 0.42)))
    return sway(fall, 0.35 * t, (0.15 * float(ease(t)), 0.3 * float(ease(t))), float(track(t, (0, 0), (0.55, 0.1), (1, 0.55))), burst, 0.35 * t, 0.2, float(ease(t)))


CLIPS = {'run': (run, 12, True), 'idle': (idle, 8, True), 'attack': (attack, 9, False), 'death': (death, 8, False)}
skins = build


def soft(pose):
    return pose.whips
