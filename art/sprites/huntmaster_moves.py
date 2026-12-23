"""The Huntmaster: a robed marksman on a three-legged throne, with a crown of loose shards, long banners and three caged trophies."""
import numpy as np

import hunter as h
from craft import TAU, at, banner, hoop, leg, scatter, slab
from flesh import vec
from gem import CERAMIC, GOLD, merge, orb, put, rock, shard
from rig import about, move, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 1.90
GROUNDED = 0.60
BUILD = h.Build(mantle=14, plume=0.52, skirt=10, hem=0.70, flare=0.20, halo=False, crest=1.1)
HIGH = 1.62
SPOKES = [0.0, TAU / 3, -TAU / 3]
REACH = 1.02
HANDS = {'armL': (vec(0.14, 0.27, 0.88), (1, 0.2, -0.4)), 'armR': (vec(0.42, -0.14, 1.20), (1, 0, 0.1))}


def throne(seat, beat):
    pieces = [put(orb(0.27, vec(0.06, 0.035, 0.05), 0.4, 0.0, 16, 9), at(seat, 0, 0, -0.18)), hoop(at(seat, 0, 0, -0.02, turn_y(np.pi / 2)), 0.40, 0.045, 0.030, 'ceramic', 30), hoop(at(seat, 0, 0, 0.035, turn_y(np.pi / 2)), 0.33, 0.016, 0.060, 'gold', 30), hoop(at(seat, 0, 0, -0.16, turn_y(np.pi / 2)), 0.30, 0.020, 0.016, 'jade', 30)]
    for k in range(6):
        a = k * TAU / 6 + 0.52
        pieces.append(put(slab(0.40, 0.150, 0.050, 0.05), at(seat, np.cos(a) * 0.24, np.sin(a) * 0.24, 0.0, turn_z(a) @ turn_y(0.55))))
    for k in range(3):
        a = k * TAU / 3 + TAU / 6 + TAU * beat / 3
        spot = at(seat, np.cos(a) * 0.72, np.sin(a) * 0.72, 0.14 + 0.025 * np.sin(TAU * beat + k * 2))
        pieces += [put(rock(0.070, 31 + k, GOLD * 0.9), spot), hoop(at(spot, 0, 0, -0.095, turn_y(np.pi / 2)), 0.080, 0.016, 0.012, 'gold', 20), hoop(at(spot, 0, 0, 0, turn_z(a)), 0.120, 0.008, 0.006, 'jade', 24), hoop(at(spot, 0, 0, 0, turn_z(a + np.pi / 2)), 0.120, 0.008, 0.006, 'jade', 24)]
    return pieces


def crown(rider, beat, wide=1.0, loose=0.0):
    pieces = []
    for k in range(9):
        a = -0.62 + k * (np.pi + 1.24) / 8
        far = (0.46 + 0.05 * (k % 2) + 0.012 * np.sin(TAU * beat + k)) * wide
        m = at(rider, -0.20, np.cos(a) * far, 1.36 + np.sin(a) * far, turn_x(a - np.pi / 2) @ turn_y(-np.pi / 2))
        pieces.append(put(slab(0.27 if k % 2 else 0.20, 0.075, 0.018, 0.02, tip=0.95), scatter(m, k + 40, loose, 0.9) if loose else m))
    return pieces


def lance(m, glow=1.0, thrown=0.0):
    size = max(0.02, 1 - thrown)
    t = np.linspace(0, 1, 9)[:, None]
    beam = shard((vec(-0.30, 0, 0) + vec(1.45, 0, 0) * t) * size, np.interp(t[:, 0], (0, 0.25, 0.7, 1), (0.004, 0.030, 0.022, 0.002)) * glow * size, 0.022 * glow * size, vec(0, 0, 1), 'jade')
    return [put(beam, m), hoop(at(m, 0.02, 0, 0), 0.105, 0.016, 0.012, 'gold', 26), hoop(at(m, 0.16, 0, 0), 0.070, 0.012, 0.009, 'gold', 22)]


def riding(feet, beat, sway, seat, body, hands, flow, gun=None, legs=1.0, wide=1.0, loose=0.0, **shot):
    rider = seat @ about(vec(0, 0, 0), np.eye(3), (0, 0, 0.05))
    pose = h.skeleton(BUILD, *body, h.planted((0.03, 0.10, 0.03), (-0.03, -0.10, 0.03)), hands, sway, flow)
    pose.bones = {name: rider @ m for name, m in pose.bones.items()}
    pose.whips = [put(piece, rider) for piece in pose.whips]
    pieces = throne(seat, beat) + crown(rider, beat, wide, loose)
    grip = h.palm(pose, 'armR')[:3, 3]
    pieces += lance(at(np.eye(4), *grip, gun), **shot)
    for k in range(4):
        side = k - 1.5
        pieces.append(put(banner(vec(-0.10, side * 0.09, 1.20), vec(-1.0, side * 0.42, -0.42 - 0.12 * abs(side) + 0.25 * flow), vec(0.4, 0, 1), 1.55 - 0.12 * abs(side), 0.125, beat + k * 0.2, 0.07), rider))
    for a, foot in zip(SPOKES, feet):
        pieces += leg(move(seat, vec(np.cos(a) * 0.26, np.sin(a) * 0.26, -0.16)), foot, 0.78 * legs, 1.08 * legs, vec(np.cos(a) * 0.9, np.sin(a) * 0.9, 1.0), 0.165, 0.34)
    pose.whips.append(merge(pieces))
    return pose


def feet_at(spread=1.0):
    return [vec(np.cos(a) * REACH * spread, np.sin(a) * REACH * spread, 0.30).astype(float) for a in SPOKES]


def seat_at(x=0.0, z=0.0, turn=None):
    return at(np.eye(4), x, 0, HIGH + z, turn)


def run(t):
    feet, half = [], STRIDE * GROUNDED / 2
    for k, home in enumerate(feet_at()):
        q = (t - k / 3) % 1
        up = max(0.0, (q - GROUNDED) / (1 - GROUNDED))
        home[0] += half - STRIDE * q if q < GROUNDED else -half + 2 * half * float(ease(up))
        home[2] += 0.42 * np.sin(np.pi * up)
        feet.append(home)
    a = TAU * t
    return riding(feet, t, t, seat_at(0, 0.03 * np.cos(3 * a), turn_x(0.05 * np.sin(a)) @ turn_y(0.04 + 0.03 * np.cos(a))), h.stand(t, -0.08, 0.04), HANDS, 0.45, turn_y(-0.05))


def idle(t):
    a = TAU * t
    return riding(feet_at(), t, t, seat_at(0, 0.02 * np.sin(a)), h.stand(t, -0.08, 0.02), HANDS, 0.12 + 0.05 * np.sin(a), turn_y(-0.05 + 0.02 * np.sin(a)))


def attack(t):
    """The crown flares, the lance leaves the hand as light, the throne rocks back."""
    wind = float(track(t, (0, 0), (0.30, 1), (0.36, 1), (0.48, -0.4), (1, 0)))
    kick = float(track(t, (0, 0), (0.34, 0), (0.46, 1), (0.75, 0.2), (1, 0)))
    gone = float(np.interp(t, (0, 0.35, 0.40, 0.70, 1), (0, 0, 1, 1, 0)))
    body = (np.eye(4), about(h.LOIN, turn_z(-0.25 * wind), (0, 0, 0.08)), about(h.WAIST, turn_z(-0.45 * wind + 0.30 * kick) @ turn_y(0.10 * kick)), about(h.NECK, turn_z(0.55 * wind)))
    hands = {'armL': (vec(0.18, 0.30, 0.96 + 0.12 * wind), (1, 0.3, 0.2)), 'armR': (vec(0.36 - 0.26 * wind + 0.12 * kick, -0.20, 1.22 + 0.10 * wind), (1, 0, 0.1))}
    return riding(feet_at(), t, t, seat_at(-0.12 * kick, -0.04 * wind, turn_y(-0.10 * kick)), body, hands, 0.15 + 0.35 * kick, turn_y(-0.04 + 0.05 * wind), wide=1 + 0.24 * wind, glow=1 + 0.9 * max(0.0, wind), thrown=gone)


def death(t):
    """One leg gives way, the throne comes down on its side and the crown scatters."""
    drop = float(track(t, (0, 0), (0.18, 0.06), (0.62, 1.22), (0.72, 1.16), (1, 1.22)))
    tilt = float(track(t, (0, 0), (0.18, -0.06), (0.62, 0.72), (0.74, 0.64), (1, 0.70)))
    loose = float(ease((t - 0.25) / 0.6))
    root, hips, chest, neck = np.eye(4), about(h.LOIN, turn_y(0.35 * loose), (0, 0, 0.05 - 0.22 * loose)), about(h.WAIST, turn_y(0.75 * loose) @ turn_x(0.2 * loose)), about(h.NECK, turn_y(0.4 * loose))
    seat = seat_at(0.10 * loose, -drop, turn_x(-tilt * 0.45) @ turn_y(tilt))
    feet = [f + vec(np.cos(a), np.sin(a), 0) * 0.42 * loose - vec(0, 0, 0.14 * loose) for f, a in zip(feet_at(), SPOKES)]
    return riding(feet, 0.2, 0.2 * t, seat, (root, hips, chest, neck), h.limp(loose), 0.12, turn_y(0.6 * loose), 1.0, 1.0, max(loose, 0.001), glow=max(0.05, 1 - t), thrown=min(0.98, 1.5 * t))


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 10, False), 'death': (death, 9, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
