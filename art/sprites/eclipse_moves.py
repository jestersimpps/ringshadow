"""The Eclipse: three crescents circle a hole in the sky. Long feathers stream behind it."""
import numpy as np

from craft import TAU, at, banner, hoop, pose_of, scatter, slab, void
from flesh import vec
from gem import leaf, orb, put, shard
from rig import turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 2.0
HIGH = 0.75
FLAT = turn_y(-np.pi / 2)


def crescent(m, size=1.0):
    b = np.linspace(-0.92, 0.92, 15)
    outer = np.stack([np.cos(b) * 0.92, np.sin(b) * 0.92, b * 0 + 0.02], axis=1)
    inner = np.stack([np.cos(b * 0.8) * 0.74, np.sin(b * 0.8) * 0.74, b * 0 - 0.05], axis=1)
    swell = np.cos(b / 0.92 * np.pi / 2) ** 0.75
    return [(shard(outer * size, swell * 0.200 + 0.004, 0.065, vec(1, 0, 0)), m), (shard(inner * size, swell * 0.075 + 0.003, 0.040, vec(1, 0, 0), 'glass'), m),
            (shard(np.stack([np.cos(b * 0.5) * 0.665, np.sin(b * 0.5) * 0.665, b * 0], axis=1) * size, 0.020, 0.018, vec(0, 0, 1), 'jade'), m),
            (slab(0.34, 0.030, 0.030, 0, 'jade'), at(m, 0.40, 0, -0.02)), (orb(0.052, sides=10, bands=7), at(m, 0.93, 0, 0.075))]


def hang(beat, open_=0.0, bright=1.0, tilt=None, spin=0.0, flow=0.6, high=0.0, apart=0.0):
    body = at(np.eye(4), 0, 0, HIGH + high + 0.030 * np.sin(TAU * beat), tilt)
    disc = at(body, 0, 0, 0, FLAT)
    lens, quads, look = void(0.46, beat, bright)
    parts = [((lens, quads, look), disc)]
    for k in range(3):
        m = at(body, 0, 0, 0, turn_z(spin + k * TAU / 3 + np.pi / 3))
        parts += [(piece, at(place, 0.16 * open_, 0, 0) if place is m else at(place, 0.10 * open_, 0, 0)) for piece, place in crescent(m)]
    for k in range(8):
        a = k * TAU / 8 + 0.2
        parts.append((slab(0.13, 0.016, 0.014, 0, 'gold'), at(body, np.cos(a) * 0.47, np.sin(a) * 0.47, 0, turn_z(a))))
    pieces = [put(piece, scatter(m, i, apart, 0.9, 0.13) if apart else m) for i, (piece, m) in enumerate(parts)]
    pieces.append(hoop(disc, 0.475, 0.022, 0.016, 'gold', 44))
    for k in range(5):
        side = k - 2
        pieces.append(put(banner(vec(-0.62, side * 0.17, 0.02), vec(-1.0, side * 0.17, 0.04 - 0.5 * (1 - flow)), vec(0, 0, 1), 1.05 - 0.13 * abs(side), 0.125, beat + k * 0.23, 0.07), body))
    return pose_of(*pieces)


def run(t):
    a = TAU * t
    return hang(t, 0.0, 0.9, turn_y(0.10) @ turn_x(0.04 * np.sin(a)), t * TAU / 3)


def idle(t):
    a = TAU * t
    return hang(t, 0.06 + 0.06 * np.sin(a), 0.9, turn_x(0.03 * np.sin(a)), t * TAU / 3, 0.45)


def attack(t):
    """The crescents draw apart, the hole opens and light spills over its edge."""
    wide = float(track(t, (0, 0), (0.42, 1), (0.60, 1), (0.72, -0.2), (1, 0)))
    return hang(2 * t, 1.3 * wide, 0.9 + 1.5 * max(0.0, wide), turn_y(0.06 * wide), t * TAU / 3, 0.5, 0.05 * wide)


def death(t):
    """Everything is pulled inward once, then dropped."""
    pull = float(track(t, (0, 0), (0.25, -1.9), (0.40, 1.0), (1, 1.4)))
    loose = float(ease((t - 0.32) / 0.68))
    return hang(t, pull, max(0.0, 1.8 * (0.42 - t) / 0.42), turn_x(0.35 * t) @ turn_y(0.25 * t), t, 0.5 * (1 - loose), -0.62 * loose, max(loose, 0.001))


CLIPS = {'run': (run, 8, True), 'idle': (idle, 8, True), 'attack': (attack, 9, False), 'death': (death, 9, False)}


def skins():
    return []


def soft(pose):
    return pose.whips
