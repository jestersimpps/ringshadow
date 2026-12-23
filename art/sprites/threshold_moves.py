"""The Threshold: a door that walks. Two ceramic horns hold a mirror of night between them on four legs."""
import numpy as np

from craft import TAU, at, banner, leg, pose_of, scatter, slab, void
from flesh import vec
from gem import bow, leaf, orb, put, shard
from rig import move, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 1.10
GROUNDED = 0.62
HIPS = [(side_x * 0.20, side * 0.24) for side_x in (1, -1) for side in (1, -1)]
FEET = [(x * 2.6, y * 2.3) for x, y in HIPS]
BEATS = (0.0, 0.5, 0.75, 0.25)
CENTRE = 1.36
TALL, WIDE = 0.78, 0.43


def frame_parts(gate, beat, bright, parting):
    parts = []
    lens, quads, look = void(1.0, beat, bright)
    parts.append(((lens * vec(1, WIDE * 0.90, TALL * 0.90), quads, look), gate))
    a = np.linspace(0, TAU, 41)
    rim = np.stack([a * 0 + 0.03, np.cos(a) * WIDE * 0.93, np.sin(a) * TALL * 0.93], axis=1)
    parts.append((shard(rim, 0.022, 0.024, vec(1, 0, 0), 'jade'), gate))
    for side in (-1, 1):
        for start, end, wide, kind, out in ((-1.42, 0.62, 0.150, 'ceramic', 1.12), (0.30, 1.50, 0.125, 'ceramic', 1.17), (-1.25, 0.10, 0.060, 'glass', 1.34), (0.20, 1.30, 0.045, 'gold', 1.36)):
            b = np.linspace(start, end, 13)
            curve = np.stack([b * 0, side * np.cos(b) * WIDE * out + side * parting, np.sin(b) * TALL * out], axis=1)
            parts.append((shard(curve, leaf(13, 0.9, 0.55, 0.45) * wide, 0.055, vec(0.35, side, 0), kind), gate))
        parts.append((orb(0.045, sides=10, bands=7), at(gate, 0.075, side * (WIDE * 1.14 + parting), 0.12)))
    parts.append((orb(0.075, sides=12, bands=8), at(gate, 0.05, 0, TALL * 1.13)))
    parts.append((slab(0.34, 0.115, 0.05, 0.03), at(gate, 0.03, 0, -TALL * 0.98, turn_y(np.pi / 2))))
    for k in range(5):
        parts.append((slab(0.30, 0.050, 0.030, 0.05, 'gold' if k % 2 else 'ceramic'), at(gate, -0.02, (k - 2) * 0.075, TALL * 1.06, turn_x((k - 2) * -0.28) @ turn_y(-np.pi / 2 - 0.4))))
    return parts


def streamers(gate, beat, flow, droop=0.0):
    return [put(banner(vec(-0.05, (k - 1.5) * 0.09, TALL * 1.18), vec(-1.0, (k - 1.5) * 0.34, 0.15 - 0.75 * (1 - flow) - 0.10 * abs(k - 1.5) - droop), vec(0.5, 0, 1), 1.05 - 0.10 * abs(k - 1.5), 0.105, beat + k * 0.2, 0.09), gate) for k in range(4)]


def standing(feet, beat, high=0.0, tilt=None, bright=1.0, parting=0.0, flow=0.4):
    gate = at(np.eye(4), 0, 0, CENTRE + high, tilt)
    pieces = [put(piece, m) for piece, m in frame_parts(gate, beat, bright, parting)] + streamers(gate, beat, flow)
    for (x, y), foot in zip(HIPS, feet):
        pieces += leg(move(gate, vec(x, y, -TALL * 0.92)), foot, 0.34, 0.50, vec(x * 2.4, y * 2.2, 1.0), 0.105, 0.13)
    return pose_of(*pieces)


def grounded():
    return [vec(x, y, 0.12).astype(float) for x, y in FEET]


def run(t):
    feet, half = [], STRIDE * GROUNDED / 2
    for (x, y), beat in zip(FEET, BEATS):
        k = (t - beat) % 1
        q = max(0.0, (k - GROUNDED) / (1 - GROUNDED))
        ahead = half - STRIDE * k if k < GROUNDED else -half + 2 * half * float(ease(q))
        feet.append(vec(x + ahead, y, 0.12 + 0.20 * np.sin(np.pi * q)).astype(float))
    a = TAU * t
    return standing(feet, t, 0.018 * np.cos(2 * a), turn_x(0.045 * np.sin(a)) @ turn_y(0.05), 0.8, 0, 0.75)


def idle(t):
    a = TAU * t
    return standing(grounded(), t, 0.014 * np.sin(a), None, 0.9 + 0.1 * np.sin(a), 0, 0.35)


def attack(t):
    """The horns part and the night inside turns quickly and brightly."""
    wide = float(track(t, (0, 0), (0.35, 1), (0.70, 1), (1, 0)))
    return standing(grounded(), 2 * t, 0.05 * wide, turn_y(-0.05 * wide), 0.9 + 1.3 * wide, 0.09 * wide, 0.4 + 0.5 * wide)


def death(t):
    fall = float(track(t, (0, 0), (0.18, -0.08), (0.62, 1.42), (0.74, 1.34), (1, 1.42)))
    drop = float(ease((t - 0.1) / 0.55))
    gate = at(np.eye(4), 0.10 + 0.62 * drop, 0, CENTRE * (1 - drop) + 0.16 * drop, turn_y(fall))
    apart = float(ease((t - 0.45) / 0.5))
    pieces = [put(piece, scatter(m, i, apart * (i > 1), 0.35, 0.16) if apart else m) for i, (piece, m) in enumerate(frame_parts(gate, 0.4 * t, max(0.0, 1 - 1.5 * t), 0.10 * apart))]
    pieces += streamers(gate, 0.3, 0.6, 0.5 * drop)
    for (x, y), (fx, fy) in zip(HIPS, FEET):
        pieces += leg(move(gate, vec(x, y, -TALL * 0.92)) * vec(1, 1, 1) + vec(0, 0, 0.02), vec(fx - 0.25 * drop, fy * (1 + 0.2 * drop), 0.08), 0.34, 0.50, vec(x * 2.4, y * 2.2, 1.0), 0.105, 0.13)
    return pose_of(*pieces)


CLIPS = {'run': (run, 12, True), 'idle': (idle, 8, True), 'attack': (attack, 9, False), 'death': (death, 9, False)}


def skins():
    return []


def soft(pose):
    return pose.whips
