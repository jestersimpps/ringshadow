"""The Tangle: no body at all, only worms knotted round their own eggs. It moves by crawling through itself."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, grow, vec
from rig import Pose, about, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 0.70
WORMS, LINKS, SPAN = 8, 40, 0.185
FEELERS = 7
TINTS = (vec(0.46, 0.17, 0.115), vec(0.40, 0.21, 0.16))


def knot(u, wide, tall, loose):
    """One closed scribble that every worm lies on."""
    a, tilt = TAU * u * 5, 1.18 * np.sin(TAU * u * 3)
    r = wide * (1 + 0.16 * np.cos(TAU * u * 7) + loose * 0.55 * np.cos(TAU * u * 4 + 1))
    out = np.stack([np.cos(a) * np.cos(tilt) * r, np.sin(a) * np.cos(tilt) * r, 0.10 + tall * (1 + np.sin(tilt) * 1.05)], axis=-1)
    out[:, 2] = np.maximum(out[:, 2], 0.055)
    return out


def worms(beat, wide=0.33, tall=0.27, loose=0.0, lean=(0, 0)):
    pieces = []
    for j in range(WORMS):
        u = (j + beat) / WORMS + np.linspace(0, SPAN, LINKS)
        curve = knot(u, wide, tall, loose)
        curve[:, 0] += lean[0] * curve[:, 2]
        curve[:, 1] += lean[1] * curve[:, 2]
        s = np.linspace(0, 1, LINKS)
        body = b.tentacle(curve, 0.058, 0.9, TINTS[0], claw=0.07, sides=8)
        thin = np.clip(np.minimum(s, 1 - s) * 9, 0.12, 1)
        points = body[0].reshape(LINKS, 8, 3)
        points = curve[:, None] + (points - curve[:, None]) * thin[:, None, None]
        pieces.append((points.reshape(-1, 3), *body[1:]))
    return pieces


def feelers(beat, reach=1.0, forward=0.0, limp=0.0):
    """Frayed ends. forward gathers them into one lash."""
    pieces = []
    for k in range(FEELERS):
        a = (k + 0.5) / FEELERS * TAU
        toward = (a + np.pi) % TAU - np.pi
        a = toward * (1 - 0.80 * forward)
        long = (0.36 + 0.09 * (k % 3)) * (reach + 1.25 * forward)
        high = 0.20 + 0.20 * (k % 2) + 0.12 * forward
        curve = b.writhe(vec(np.cos(a) * 0.24, np.sin(a) * 0.24, high), vec(np.cos(a), np.sin(a), 0.55 * (1 - forward) * (1 - limp)), long, beat + k * 0.17, k, 14, 0.25 * (-1) ** k * (1 - forward), 0.55 + limp, 0.62 * (1 - 0.6 * forward) * (1 - 0.7 * limp), 0.028)
        pieces.append(b.tentacle(curve, 0.034, 0.12, TINTS[1], stripe=True, claw=0.12, sides=8))
    return pieces


def build():
    rng = np.random.default_rng(3)
    eggs = [Blob(vec(0, 0, 0.30), vec(0.24, 0.24, 0.22), 'eggs', 'sac', 0.03)]
    for k in range(16):
        a, h = k * 2.399, -0.6 + 1.5 * k / 16
        way = vec(np.cos(a) * np.sqrt(max(0, 1 - h * h)), np.sin(a) * np.sqrt(max(0, 1 - h * h)), h)
        eggs.append(Blob(vec(0, 0, 0.32) + way * vec(0.215, 0.215, 0.20), vec(1, 1, 1.15) * rng.uniform(0.066, 0.098), 'eggs', 'plate' if k % 3 == 0 else 'sac', 0.006))
    return [grow(eggs, step=0.0095)]


def pose(eggs, *pieces):
    p = Pose({'eggs': eggs})
    p.whips = [piece for group in pieces for piece in group]
    return p


def run(t):
    a = TAU * t
    return pose(b.swell(vec(0, 0, 0.05), (1 + 0.05 * np.sin(2 * a), 1, 1 - 0.05 * np.sin(2 * a)), turn_z(0.10 * np.sin(a)), (0.03 * np.sin(2 * a), 0, 0)), worms(t, 0.34, 0.26, 0.10, (0.12 * np.sin(2 * a), 0.10 * np.sin(a))), feelers(t, 1.0, 0.20 + 0.14 * np.sin(2 * a)))


def idle(t):
    s = 0.03 * np.sin(TAU * t)
    return pose(b.swell(vec(0, 0, 0.05), 1 + s), worms(t, 0.33 + s * 0.3, 0.27 + s * 0.2), feelers(t, 1.0))


def attack(t):
    throw = float(track(t, (0, 0), (0.18, -0.10), (0.42, 1), (0.74, 0.85), (1, 0)))
    f = max(0.0, throw)
    return pose(about(vec(0, 0, 0.1), np.eye(3), (0.05 * throw, 0, 0)), worms(t, 0.33 - 0.03 * f, 0.27, 0.05 * f, (0.28 * throw, 0)), feelers(t, 1.0, f))


def death(t):
    slack = float(ease(t / 0.85))
    return pose(b.swell(vec(0, 0, 0.02), (1 + 0.40 * slack, 1 + 0.40 * slack, 1 - 0.68 * slack), turn_z(0.4 * slack)), worms(0.6 * t, 0.33 + 0.22 * slack, 0.27 - 0.225 * slack, 0.75 * slack), feelers(0.6 * t, 1.0 + 0.3 * slack, 0.0, slack))


CLIPS = {'run': (run, 10, True), 'idle': (idle, 8, True), 'attack': (attack, 9, False), 'death': (death, 7, False)}
skins = build


def soft(p):
    return p.whips
