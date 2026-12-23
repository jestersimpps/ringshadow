"""The Pall: a drifting sheet of living skin. Bladders along its spine hold it up, and everything it eats is caught in the strings below."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, Cone, grow, vec
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 1.6
MID = vec(0, 0, 0.98)
PATH = [vec(-0.92, 0, 0.92), vec(-0.55, 0, 0.99), vec(-0.10, 0, 1.03), vec(0.36, 0, 1.01), vec(0.70, 0, 0.94)]
GIRTH = (0.045, 0.085, 0.120, 0.115, 0.070)
STOPS = [('p0', -0.75), ('p1', -0.30), ('p2', 0.15), ('p3', 0.60)]
HOLES = ((0.16, 0.80, 0.09), (0.34, 0.93, 0.11), (0.52, 0.70, 0.07), (0.66, 0.92, 0.10), (0.86, 0.78, 0.09), (0.44, 0.45, 0.05))
ROWS, COLS, STRINGS = 25, 13, 12


def build():
    glands = [Blob(vec(x, y, np.interp(x, [p[0] for p in PATH], [p[2] for p in PATH]) + 0.075), vec(r, r * 0.95, r * 1.05), 'trunk', 'sac', 0.008) for x, y, r in ((0.42, 0.0, 0.130), (0.17, 0.075, 0.145), (0.13, -0.095, 0.125), (-0.12, -0.04, 0.150), (-0.17, 0.12, 0.100), (-0.38, 0.045, 0.125), (-0.43, -0.09, 0.090), (-0.62, 0.0, 0.095), (0.60, 0.05, 0.075))]
    horns = [Cone(vec(0.64, side * 0.05, 0.94), vec(0.94, side * 0.20, 0.90), 0.050, 0.005, 'trunk', 'crest', 0.02) for side in (-1, 1)]
    ridge = [Cone(vec(x, side * 0.10, 1.03), vec(x - 0.10, side * 0.21, 1.15), 0.034, 0.004, 'trunk', 'crest', 0.01) for x in (0.45, 0.22, -0.02, -0.28, -0.52) for side in (-1, 1)]
    lips, hole, gut = b.throat(vec(0.30, 0, 0.90), vec(0.25, 0, -1), 0.10, 'trunk')
    skins = [grow([*b.chain(PATH, GIRTH), *glands, *horns, *ridge, *lips], [hole], step=0.0105, wrinkle=wrinkles), grow(gut, step=0.013)]
    return [b.split(skin, STOPS) for skin in skins]


def spine(beat, size):
    return [about(vec(x, 0, 0.98), turn_y(0.10 * size * np.cos(TAU * beat - i * 1.0)), (0, 0, 0.055 * size * np.sin(TAU * beat - i * 1.0))) for i, (_, x) in enumerate(STOPS)]


def sheet(root, beat, size, side, droop, crumple):
    """One half of the skin; the wave runs from front to back and grows toward the hem."""
    u, v = np.meshgrid(np.linspace(0, 1, ROWS), np.linspace(0, 1, COLS), indexing='ij')
    x = 0.72 - 1.64 * u
    wide = (0.30 + 0.86 * np.sin(np.pi * np.clip(u * 0.90 + 0.10, 0, 1)) ** 0.8) * (1 + 0.07 * np.sin(u * 37) * v)
    sag = 0.98 + 0.05 * (1 - v) - droop * v ** 1.6
    wave = size * 0.19 * v ** 1.2 * np.sin(TAU * beat - u * 5.2)
    y = v * wide * (1 - 0.30 * crumple * v)
    folds = crumple * 0.07 * v * np.sin(v * 21 + u * 13)
    grid = np.stack([x - 0.16 * v * v, side * y, sag + wave + folds], axis=-1)
    return (grid.reshape(-1, 3) @ root[:3, :3].T + root[:3, 3]).reshape(ROWS, COLS, 3)


def drift(root, beat, size=1.0, droop=0.10, reach=1.0, gather=0.0, crumple=0.0, limp=0.0):
    bones = {name: root @ m for (name, _), m in zip(STOPS, spine(beat, size))}
    pose = Pose(bones)
    halves = [sheet(root, beat, size, side, droop, crumple) for side in (-1, 1)]
    pose.whips = [b.membrane(half, HOLES if side < 0 else tuple((a, c, r) for a, c, r in ((0.24, 0.90, 0.10), (0.45, 0.76, 0.08), (0.60, 0.95, 0.09), (0.78, 0.82, 0.10), (0.90, 0.55, 0.06))), 0.07, 0.30) for side, half in zip((-1, 1), halves)]
    pose.whips += [b.tentacle(half[k], 0.020, 0.12, claw=0, sides=6) for half in halves for k in (3, 7, 11, 15, 19)]
    for k in range(STRINGS):
        x, y = 0.48 - 0.092 * k, (0.12 + 0.13 * (k % 3)) * (-1) ** k
        start = move(root, vec(x, y, 0.93 - droop * 0.3))
        way = vec(-0.25 + 0.10 * np.sin(k), y * 0.3 * (1 - gather) - y * 1.6 * gather, -1.0 + 0.9 * limp)
        curve = b.writhe(start, way, (0.52 + 0.11 * (k % 4)) * reach, beat + k * 0.11, k, 13, 0, 0.0 + 0.8 * limp, 0.30 * (1 - limp), 0.03)
        pose.whips.append(b.tentacle(curve, 0.020, 0.25, vec(0.40, 0.09, 0.09), claw=0.18, sides=6))
    return pose


def run(t):
    return drift(about(MID, turn_y(0.07), (0, 0, 0.03 * np.sin(TAU * t))), t, 1.0, 0.14)


def idle(t):
    return drift(about(MID, np.eye(3), (0, 0, 0.04 * np.sin(TAU * t))), t, 0.72, 0.20)


def attack(t):
    """Sinks, cups its hem and closes the strings like a purse."""
    grab = float(track(t, (0, 0), (0.20, -0.15), (0.45, 1), (0.72, 0.9), (1, 0)))
    g = max(0.0, grab)
    return drift(about(MID, turn_y(0.10 * g), (0, 0, -0.10 * grab)), t, 0.72 * (1 - 0.5 * g), 0.20 + 0.36 * g, 1.0 + 0.10 * g, g)


def death(t):
    fall = float(track(t, (0, 0), (0.62, 1), (1, 1)))
    root = about(MID, turn_z(0.7 * fall) @ turn_x(0.35 * np.sin(np.pi * fall)) @ turn_y(0.25 * np.sin(np.pi * fall)), (0, 0, -0.84 * fall))
    return drift(root, t, 0.8 * (1 - fall), 0.14 + 0.45 * np.sin(np.pi * fall) * 0.6, 1.0 - 0.45 * fall, 0.0, fall, fall)


CLIPS = {'run': (run, 10, True), 'idle': (idle, 10, True), 'attack': (attack, 9, False), 'death': (death, 9, False)}
skins = build


def soft(pose):
    return pose.whips
