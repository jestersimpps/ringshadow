"""The Harrow: a six-legged walking weapon with no head. Rings slide along the lance of light on its back."""
import numpy as np

from craft import TAU, UP, at, hoop, leg, pose_of, scatter, slab
from flesh import vec
from gem import bow, feather, leaf, orb, put, shard
from rig import about, move, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 1.70
GROUNDED = 0.58
HIPS = [(x, side * 0.24) for x in (0.52, 0.0, -0.52) for side in (1, -1)]
FEET = [(x * 1.50, y * 3.0) for x, y in HIPS]
BEATS = (0.0, 0.5, 0.5, 0.0, 0.0, 0.5)
HIGH = 0.86
RINGS = ((0.98, 0.130), (0.62, 0.250), (0.28, 0.340), (-0.02, 0.240), (-0.30, 0.180), (-0.56, 0.270), (-0.84, 0.150), (-1.02, 0.095))


def back(body):
    pieces = []
    pieces.append(put(slab(1.55, 0.20, 0.13, 0.05, 'glass', 0.7, 0.5), at(body, -0.80, 0, 0.02)))
    for i, x in enumerate((0.56, 0.10, -0.38)):
        size = (0.86, 1.0, 0.84)[i]
        for side in (-1, 1):
            root, tip = vec(x + 0.20, side * 0.05, 0.20 * size), vec(x - 0.46, side * 0.34 * size, 0.02)
            pieces.append(put(shard(bow(root, tip, vec(0.04, side * 0.09, 0.10 * size), 9), leaf(9, 1.0, 0.45, 0.35) * 0.130 * size, 0.020, vec(0.25, side * 0.45, -0.85)), body))
        pieces.append(put(slab(0.52 * size, 0.060 * size, 0.036, 0.05, tip=1.0, root=0.3), at(body, x - 0.34, 0, 0.225 * size)))
        pieces.append(put(orb(0.165 * size, vec(0.06, 0.035, 0.05), 0.4, 0.0, 12, 8), at(body, x - 0.04, 0, 0.02)))
        pieces.append(put(orb(0.040, sides=8, bands=6), at(body, x - 0.03, 0.0, -0.13)))
    for side in (-1, 1):
        for k in range(4):
            pieces.append(put(feather(vec(-0.62 - 0.03 * k, side * (0.05 + 0.055 * k), 0.12 - 0.03 * k), vec(-1.0, side * (0.10 + 0.16 * k), 0.10 - 0.16 * k), vec(0, 0, 1), 0.58 - 0.05 * k, 0.075, tone=0.7 + 0.2 * (k % 2)), body))
            pieces.append(put(feather(vec(0.42 - 0.26 * k, side * 0.24, 0.13), vec(-0.7, side * 0.75, -0.45), vec(0, side * 0.6, 1), 0.36, 0.085, tone=0.75 + 0.2 * (k % 2)), body))
    pieces.append(put(slab(0.36, 0.115, 0.055, 0.05), at(body, 0.58, 0, 0.07, turn_y(0.42))))
    for side in (-1, 1):
        pieces.append(put(slab(0.20, 0.022, 0.016, 0, 'jade'), at(body, 0.66, side * 0.065, 0.055, turn_y(0.42) @ turn_z(side * 0.2))))
    return pieces


def lance(body, beat, squeeze=0.0, charge=0.35, kick=0.0):
    m = at(body, -0.10 - 0.22 * kick, 0, 0.62, turn_y(-0.10))
    long = 1.0 + 0.35 * charge
    t = np.linspace(-1.05, 1.15 * long, 13)
    beam = np.stack([t, t * 0, t * 0], axis=1)
    pieces = [put(shard(beam, np.interp(t, (-1.05, -0.8, 0.9, 1.15 * long), (0.004, 0.022, 0.030, 0.003)) * (0.6 + 1.1 * charge), 0.020 * (0.6 + 1.1 * charge), UP, 'jade'), m)]
    for k, (x, r) in enumerate(RINGS):
        near = x * (1 - 0.42 * squeeze) - 0.30 * squeeze - 0.10 * kick * (k % 3)
        tilt = turn_y(0.05 * np.sin(TAU * beat + k)) @ turn_x(TAU * beat / 8 * (1 if k % 2 else -1))
        pieces.append(hoop(at(m, near, 0, 0, tilt), r * (1 - 0.10 * squeeze), 0.020 + 0.012 * (k % 2), 0.013, 'gold', 32))
    for x in (0.34, -0.42):
        pieces.append(put(slab(0.30, 0.055, 0.03, 0, 'ceramic'), at(m, x, 0, -0.10, turn_y(np.pi / 2 + 0.2))))
    return pieces


def stance(body, feet, beat, **gun):
    pieces = back(body) + lance(body, beat, **gun)
    for (x, y), foot in zip(HIPS, feet):
        hip = move(body, vec(x, y, 0.02))
        pieces += leg(hip, foot, 0.50, 0.66, vec(x * 0.25, np.sign(y) * 0.55, 1.0), 0.120, 0.15)
    return pose_of(*pieces)


def grounded(shift=0.0):
    return [vec(x + shift, y, 0.14).astype(float) for x, y in FEET]


def body_at(x=0.0, z=0.0, turn=None):
    return at(np.eye(4), x, 0, HIGH + z, turn)


def run(t):
    feet = []
    half = STRIDE * GROUNDED / 2
    for (x, y), beat in zip(FEET, BEATS):
        k = (t - beat) % 1
        if k < GROUNDED:
            feet.append(vec(x + half - STRIDE * k, y, 0.14).astype(float))
            continue
        q = (k - GROUNDED) / (1 - GROUNDED)
        feet.append(vec(x - half + 2 * half * float(ease(q)), y, 0.14 + 0.24 * np.sin(np.pi * q)).astype(float))
    a = 2 * TAU * t
    return stance(body_at(0, 0.02 * np.cos(a), turn_x(0.03 * np.sin(TAU * t)) @ turn_y(0.02 * np.sin(a))), feet, t)


def idle(t):
    a = TAU * t
    return stance(body_at(0, 0.018 * np.sin(a)), grounded(), t, squeeze=0.10 + 0.10 * np.sin(a), charge=0.35 + 0.08 * np.sin(a))


def attack(t):
    """The rings bunch up, the light swells, and the whole animal rocks back as it leaves."""
    squeeze = float(track(t, (0, 0.1), (0.36, 1.0), (0.44, 1.0), (0.52, -0.35), (0.75, 0.15), (1, 0.1)))
    charge = float(track(t, (0, 0.35), (0.40, 1.5), (0.45, 1.6), (0.52, 0.0), (0.80, 0.10), (1, 0.35)))
    kick = float(track(t, (0, 0), (0.44, 0), (0.53, 1.0), (0.80, 0.25), (1, 0)))
    return stance(body_at(-0.18 * kick, -0.06 * squeeze - 0.05 * kick, turn_y(-0.16 * kick)), grounded(), t, squeeze=squeeze, charge=charge, kick=kick)


def death(t):
    """The light goes out first; then the legs fold and the rings roll away."""
    sink = float(track(t, (0, 0), (0.15, 0.05), (0.55, 0.62), (0.68, 0.56), (1, 0.62)))
    roll = float(track(t, (0, 0), (0.2, -0.08), (0.6, 0.34), (1, 0.30)))
    body = body_at(0.04, -sink, turn_x(roll) @ turn_y(0.10 * float(ease(t))))
    spread = float(ease((t - 0.15) / 0.5))
    feet = [vec(x * (1 + 0.16 * spread), y * (1 + 0.28 * spread), 0.10).astype(float) for x, y in FEET]
    pieces = back(body)
    gun = lance(body, 0.2, charge=-0.52)
    pieces.append(gun[0])
    m = at(body, -0.10, 0, 0.62, turn_y(-0.10))
    for k, (x, r) in enumerate(RINGS):
        pieces.append(hoop(scatter(at(m, x, 0, 0), k, float(ease(t)), 0.55, 0.05), r, 0.020 + 0.012 * (k % 2), 0.013, 'gold', 32))
    pieces += gun[-2:]
    for (x, y), foot in zip(HIPS, feet):
        pieces += leg(move(body, vec(x, y, 0.02)), foot, 0.50, 0.66, vec(x * 0.25, np.sign(y) * (0.55 + spread), 1.0 - 0.4 * spread), 0.120, 0.15)
    return pose_of(*pieces)


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 11, False), 'death': (death, 8, False)}


def skins():
    return []


def soft(pose):
    return pose.whips
