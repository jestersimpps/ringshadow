"""The Mote: a scout bird of glass slivers around a green spark, with one real feather for a tail."""
import numpy as np

from craft import TAU, at, banner, hoop, pose_of, scatter, slab
from flesh import vec
from gem import orb, put
from rig import turn_x, turn_y, turn_z
from skitter_moves import track

STRIDE = 1.8
HIGH = 0.55
QUILLS = ((0.06, 0.13, 0.40, 0.095, 'ceramic'), (-0.02, 0.28, 0.46, 0.082, 'glass'), (-0.04, 0.45, 0.46, 0.078, 'ceramic'), (-0.12, 0.60, 0.42, 0.058, 'glass'), (-0.18, 0.76, 0.42, 0.056, 'ceramic'))


def flutter(beat, lift, spin=0.0, pitch=0.0, wide=1.0, bright=1.0, apart=0.0):
    body = at(np.eye(4), 0, 0, HIGH - 0.06 * lift, turn_y(pitch))
    parts = [(orb(0.105, sides=16, bands=10), at(body, 0, 0, 0, None, bright)),
             (slab(0.40, 0.070, 0.045, 0.0, tip=1.0), at(body, 0.07, 0, 0.035, turn_y(0.16))),
             (slab(0.18, 0.018, 0.016, 0.0, 'jade'), at(body, 0.16, 0, 0.075, turn_y(0.16))),
             (slab(0.30, 0.060, 0.030, 0.02, 'glass'), at(body, -0.10, 0, 0.12, turn_z(np.pi)))]
    for side in (-1, 1):
        for k, (x, y, long, thick, kind) in enumerate(QUILLS):
            rise = lift * (0.20 + 0.75 * y) + 0.05 * np.sin(TAU * beat - k * 0.8)
            m = at(body, x + 0.05, side * y * wide, y * rise * 1.05, turn_x(side * rise * 0.9) @ turn_z(side * (2.62 - 0.17 * k)))
            parts.append((slab(long, thick, 0.016, 0.02, kind, 0.95, 0.35, 0.35), m))
    pieces = [put(piece, scatter(m, i, apart, 0.6) if apart else m) for i, (piece, m) in enumerate(parts)]
    pieces += [hoop(at(body, 0, 0, 0, turn_z(TAU * spin) @ turn_y(0.6)), 0.165 * max(0.05, 1 - apart), 0.008, 0.005, 'gold', 28), hoop(at(body, 0, 0, 0, turn_z(-TAU * spin + 1) @ turn_y(-0.8)), 0.145 * max(0.05, 1 - apart), 0.006, 0.005, 'gold', 28)]
    tail = at(np.eye(4), 0, 0, 0) if not apart else scatter(np.eye(4), 77, apart, 0.4, 0.0)
    pieces.append(put(banner(vec(-0.16, 0, HIGH * (1 - apart) + 0.04), vec(-1, 0, 0.10 * (1 - apart)), vec(0, 0, 1), 0.66, 0.105, beat, 0.08 * (1 - apart)), tail))
    return pose_of(*pieces)


def run(t):
    a = TAU * t
    return flutter(t, 0.62 * np.cos(a), t, 0.10)


def idle(t):
    a = TAU * t
    return flutter(t, 0.22 + 0.42 * np.cos(a), t, -0.12, 1.02)


def attack(t):
    """Opens flat like an eye and lights up."""
    wide = float(track(t, (0, 0), (0.45, 1), (0.70, 1), (1, 0)))
    return flutter(t, 0.22 + 0.42 * (1 - wide), 2 * t, -0.12 - 0.5 * wide, 1 + 0.12 * wide, 1 + 0.75 * wide)


def death(t):
    return flutter(0.2, 0.4 * (1 - t), 0.5 * t, 0.2 * t, 1.0, max(0.05, 1 - 1.3 * t), max(t, 0.001))


CLIPS = {'run': (run, 8, True), 'idle': (idle, 8, True), 'attack': (attack, 7, False), 'death': (death, 7, False)}


def skins():
    return []


def soft(pose):
    return pose.whips
