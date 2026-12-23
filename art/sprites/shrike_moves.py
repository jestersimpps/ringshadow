"""The Shrike: a dart of shards flying in formation around nothing at all."""
import numpy as np

from craft import TAU, at, pose_of, scatter, slab
from gem import orb, put
from rig import turn_x, turn_y, turn_z
from skitter_moves import track

STRIDE = 2.4
HIGH = 0.62
WING = ((0.02, 0.20, 0.72, 0.120, 'ceramic', 0.42), (-0.26, 0.40, 0.78, 0.110, 'glass', 0.62), (-0.18, 0.66, 0.70, 0.085, 'ceramic', 0.86), (-0.62, 0.50, 0.44, 0.060, 'team', 0.70), (-0.70, 0.84, 0.36, 0.045, 'glass', 1.00))


def flight(beat, sweep=0.0, spread=1.0, bank=0.0, pitch=0.0, lunge=0.0, apart=0.0):
    body = at(np.eye(4), lunge, 0, HIGH + 0.025 * np.sin(TAU * beat), turn_x(bank) @ turn_y(pitch))
    parts = [(slab(1.30, 0.110, 0.070, 0.0, tip=1.0, root=0.25, belly=0.35), at(body, -0.42, 0, 0)),
             (slab(0.74, 0.062, 0.050, 0.02, 'glass', 1.0, 0.3), at(body, -0.30, 0, 0.085)),
             (slab(0.60, 0.030, 0.030, 0.0, 'jade', 1.0, 0.3), at(body, 0.05, 0, -0.045)),
             (orb(0.060, sides=10, bands=7), at(body, -0.12, 0, 0.125)),
             (slab(0.58, 0.075, 0.026, 0.02, 'team', 0.9, 0.4), at(body, -0.98, 0, 0.03, turn_y(-0.12)))]
    for side in (-1, 1):
        for k, (x, y, long, wide, kind, angle) in enumerate(WING):
            hover = 0.016 * np.sin(TAU * beat + k * 1.4 + side)
            turn = turn_z(side * (np.pi - 0.55 - angle * 0.55 + sweep)) @ turn_x(side * 0.15)
            m = at(body, x + 0.34, side * (y * spread * 0.52 + 0.02), 0.02 - 0.035 * k + hover, turn)
            parts.append((slab(long, wide, 0.026, 0.03, kind, 0.95, 0.35, 0.3), m))
            if kind == 'ceramic':
                parts.append((slab(long * 0.7, wide * 0.22, 0.012, 0.0, 'jade', 0.9, 0.4), at(m, long * 0.1, 0, -0.035)))
    return pose_of(*[put(piece, scatter(m, i, apart, 0.85) if apart else m) for i, (piece, m) in enumerate(parts)])


def run(t):
    a = TAU * t
    return flight(t, -0.10 + 0.05 * np.sin(a), 0.92, 0.05 * np.sin(a), 0.04)


def idle(t):
    a = TAU * t
    return flight(t, 0.16 + 0.06 * np.sin(a), 1.12, 0.03 * np.sin(a), -0.05)


def attack(t):
    """Folds its wings, holds still, and snaps them open as the edges leave. The throw pushes it back."""
    fold = float(track(t, (0, 0.0), (0.28, 1.0), (0.44, 1.0), (0.60, -0.9), (1, 0.0)))
    lunge = float(track(t, (0, 0.0), (0.40, 0.02), (0.52, -0.09), (1, 0.0)))
    return flight(t, -0.30 * fold, 1 - 0.34 * fold, 0.0, 0.10 * fold, lunge)


def death(t):
    return flight(0.2, 0.1, 1.1, 0.5 * t, 0.3 * t, 0.12 * t, max(t, 0.001))


CLIPS = {'run': (run, 6, True), 'idle': (idle, 6, True), 'attack': (attack, 8, False), 'death': (death, 9, False)}


def skins():
    return []


def soft(pose):
    return pose.whips
