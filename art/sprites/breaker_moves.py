"""The Breaker: a living battering ram. Its face is a wedge of dead bone and iron, and its forelegs do the work of a team of oxen."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, Cone, grow, vec
from rig import Pose, about, turn_x, turn_y, turn_z
from skitter import noise, wrinkles

FLESHY = True
STRIDE = 1.55
PATH = [vec(-0.98, 0, 0.58), vec(-0.70, 0, 0.72), vec(-0.30, 0, 0.88), vec(0.12, 0, 0.98), vec(0.46, 0, 0.90)]
GIRTH = (0.16, 0.30, 0.40, 0.44, 0.33)
LEGS = {'foreL': (vec(0.28, 0.36, 0.86), vec(0.56, 0.72, 0), 0.52, 0.56, 3.1), 'foreR': (vec(0.28, -0.36, 0.86), vec(0.56, -0.72, 0), 0.52, 0.56, 3.1), 'hindL': (vec(-0.66, 0.22, 0.66), vec(-0.80, 0.54, 0), 0.42, 0.46, 2.3), 'hindR': (vec(-0.66, -0.22, 0.66), vec(-0.80, -0.54, 0), 0.42, 0.46, 2.3)}
BEATS = {'foreL': 0.0, 'hindR': 0.22, 'foreR': 0.5, 'hindL': 0.72}
STOPS = [('hind', -0.58), ('chest', -0.05), ('chest2', 0.30), ('head', 0.58)]
LIMBS = b.limbs_of(LEGS)
WAIST, BACK, NAPE = vec(-0.36, 0, 0.82), vec(0, 0, 0.86), vec(0.40, 0, 0.88)


def ram():
    """A cracked wedge of dead bone with a keel, brow horns and an iron-crusted point."""
    bone = 'head'
    path = [vec(0.36, 0, 0.92), vec(0.60, 0, 0.82), vec(0.82, 0, 0.64), vec(1.00, 0, 0.44), vec(1.14, 0, 0.27)]
    shapes = b.chain(path[:4], (0.33, 0.315, 0.255, 0.175), bone, 'bone', 0.03, 0.0)
    shapes.append(Cone(path[2] * 0.15 + path[3] * 0.85, path[4], 0.192, 0.030, bone, 'crest', 0.03))
    for i in range(3):
        a, z = path[i], path[i + 1]
        lift = vec(0.04, 0, (0.285, 0.265, 0.205)[i])
        shapes.append(Cone(a + lift, z + lift * 0.80, 0.075 - 0.014 * i, 0.055 - 0.012 * i, bone, 'bone', 0.02))
        for side in (-1, 1):
            root = a * 0.4 + z * 0.6 + vec(0, side * (0.285 - 0.050 * i), 0.08)
            shapes.append(Cone(root, root + vec(-0.17, side * 0.17, 0.12) * (1 - 0.18 * i), 0.070 - 0.012 * i, 0.006, bone, 'bone', 0.02))
            hook = a * 0.3 + z * 0.7 + vec(0.02, side * (0.21 - 0.045 * i), -0.18 + 0.02 * i)
            shapes.append(Cone(hook, hook + vec(0.06, side * 0.02, -0.15), 0.036, 0.004, bone, 'tooth', 0.008))
    return shapes


def build():
    glands = b.sacs([(-0.54, 0.29, 0.86, 0.170), (-0.80, 0.22, 0.76, 0.130), (-0.26, 0.40, 0.88, 0.120), (-0.40, 0.36, 0.68, 0.110), (-0.66, 0.26, 0.60, 0.095)])
    hump = [Blob(vec(0.18, side * 0.22, 0.98), vec(0.26, 0.22, 0.21), 'trunk', 'flesh', 0.06) for side in (-1, 1)]
    body = [*b.chain(PATH, GIRTH, blend=0.08), *hump, *glands, *b.armour(PATH, GIRTH, 7, 6, 1.85, 0.9, span=(0.0, 0.90)), *b.paws(LEGS)]
    skull = [Blob(vec(0.46, 0, 0.80), vec(0.20, 0.30, 0.25), 'head', 'flesh', 0.05), *ram()]
    coarse = lambda p: wrinkles(p * 0.62) * 1.5
    return [b.split(skin, STOPS) for skin in (grow(body, step=0.0145, wrinkle=coarse, soften=0.016), grow(skull, step=0.0125, wrinkle=lambda p: -np.clip(0.5 - np.abs(noise.layers(p, 7, 2)) * 5, 0, 1) * 0.020, soften=0.012))]


def stomp(chest, hind, head, feet, curl=0.0):
    bones = {'chest': chest, 'chest2': chest, 'hind': chest @ hind, 'head': chest @ head}
    roots = {name: chest if name.startswith('fore') else bones['hind'] for name in LEGS}
    return Pose(bones | b.step(LIMBS, feet, roots, curl))


def run(t):
    a = TAU * t
    chest = about(BACK, turn_x(0.05 * np.sin(a)) @ turn_z(0.05 * np.sin(a)) @ turn_y(0.035 * np.sin(2 * a)), (0, 0.03 * np.sin(a), -0.05 + 0.030 * np.cos(2 * a)))
    return stomp(chest, about(WAIST, turn_z(-0.09 * np.sin(a))), about(NAPE, turn_y(0.05 * np.sin(2 * a + 1.4))), b.gait(t, LEGS, BEATS, STRIDE, 0.56, 0.20))


def idle(t):
    a = TAU * t
    return stomp(about(BACK, np.eye(3), (0, 0, -0.04 + 0.018 * np.sin(a))), about(WAIST, np.eye(3)), about(NAPE, turn_z(0.14 * np.sin(a)) @ turn_y(0.03 * np.sin(a + 1))), b.home(LEGS))


def attack(t):
    """Rears off its forelegs and drops the wedge through whatever stands there."""
    rear = float(track(t, (0, 0), (0.26, 1), (0.34, 1), (0.48, -0.42), (0.66, -0.30), (1, 0)))
    push = float(track(t, (0, 0), (0.26, -0.12), (0.48, 0.34), (0.70, 0.22), (1, 0)))
    chest = about(vec(-0.70, 0, 0.55), turn_y(-0.34 * rear), (push, 0, -0.03 * (rear < 0)))
    feet = b.home(LEGS)
    for name in ('foreL', 'foreR'):
        up = max(0.0, rear)
        feet[name] = (feet[name][0] + vec(0.10 * up + push * 0.6, 0, 0.36 * up), 0.5 * up)
    return stomp(chest, about(WAIST, turn_y(0.16 * rear)), about(NAPE, turn_y(-0.20 * rear)), feet)


def death(t):
    """Knees first, then the wedge ploughs in and the back rolls over it."""
    roll = float(track(t, (0, 0), (0.30, 0.10), (0.70, 1.22), (0.82, 1.10), (1, 1.16)))
    nose = float(track(t, (0, 0), (0.30, 0.34), (0.7, 0.08), (1, 0.05)))
    sink = float(track(t, (0, 0), (0.30, -0.28), (0.70, -0.44), (0.82, -0.40), (1, -0.43)))
    chest = about(BACK, turn_z(0.20 * t) @ turn_x(roll) @ turn_y(nose), (0.08 * t, -0.14 * t, sink))
    hind = about(WAIST, turn_z(0.22 * float(ease(t))))
    roots = {name: chest if name.startswith('fore') else chest @ hind for name in LEGS}
    return stomp(chest, hind, about(NAPE, turn_z(0.30 * float(ease(t))) @ turn_y(-0.15 * t)), b.curled(t, LEGS, roots, 0.52), float(ease(t / 0.8)) * 0.8)


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 10, False), 'death': (death, 9, False)}
skins = build


def soft(pose):
    return []
