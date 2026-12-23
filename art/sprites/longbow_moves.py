"""The Longbow: two horns of ceramic with no string between them, and a lance of light drawn through three rings."""
import numpy as np

import hunter as h
from flesh import vec
from gem import bow, leaf, merge, put, ring, shard
from hunter import TAU
from rig import about, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = h.STRIDE
BUILD = h.Build(mantle=13, plume=0.62, skirt=5, hem=0.32, flare=0.14)


def weapon(m, draw, shaft, beat, apart=0.0):
    """x points at the target. draw pulls the horns back, shaft (0 to 1) is how much of the arrow exists."""
    pieces = []
    for side in (-1, 1):
        root = vec(0.10 - 0.05 * draw, 0, side * (0.13 + apart))
        tip = vec(-0.16 - 0.20 * draw, 0, side * (0.70 - 0.07 * draw + apart))
        pieces.append(put(shard(bow(root, tip, vec(0.13, 0, side * 0.03), 11), leaf(11, 0.8, 0.55, 0.35) * 0.075, 0.024, vec(1, 0, 0)), m))
        pieces.append(put(shard(bow(root + vec(0.055, 0, 0), tip + vec(0.03, 0, -side * 0.10), vec(0.135, 0, side * 0.03), 9), leaf(9, 0.8, 0.5, 0.35) * 0.018, 0.012, vec(1, 0, 0), 'jade'), m))
    for k, (x, r) in enumerate(((0.10, 0.085), (0.32, 0.060), (-0.16, 0.050))):
        pieces.append(put(ring(r, 0.012, 0.009, 'gold', sides=20), h.at(m, x + 0.012 * np.sin(TAU * beat + k), 0, 0, turn_x(TAU * beat))))
    long = max(shaft, 0.02)
    t = np.linspace(0, 1, 9)[:, None]
    line = vec(-0.36 - 0.10 * draw, 0, 0) * long + vec(1.05, 0, 0) * long * t
    pieces.append(put(shard(line, np.interp(t[:, 0], (0, 0.8, 0.86, 1), (0.012, 0.012, 0.036, 0.002)) * min(1, long * 2), 0.012 * min(1, long * 2), vec(0, 0, 1), 'jade'), m))
    return merge(pieces)


def aiming(body, feet, hands, sway, flow, m, draw=0.0, shaft=0.0, apart=0.0):
    pose = h.skeleton(BUILD, *body, feet, hands, sway, flow)
    pose.whips.append(weapon(m(pose), draw, shaft, sway, apart))
    return pose


def run(t):
    a = TAU * t
    hands = h.swinging(t) | {'armL': (vec(0.06, 0.36, 0.90 + 0.02 * np.sin(2 * a)), (0.8, 0.3, -0.2))}
    return aiming(h.lope(t, 0.05, 0.40), h.paces(t), hands, t, 0.85 + 0.1 * np.sin(2 * a), lambda pose: h.at(h.palm(pose, 'armL'), 0.02, 0.05, 0, turn_y(0.95) @ turn_x(0.35)))


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.30, 0.28, 0.92 + 0.01 * np.sin(a)), (1, 0.2, 0)), 'armR': (vec(0.14, -0.25, 0.82), (1, 0, -0.6))}
    return aiming(h.stand(t, -0.04, 0.05), h.planted((0.13, 0.12, 0.03), (-0.12, -0.13, 0.03)), hands, t, 0.10 + 0.06 * np.sin(a), lambda pose: h.at(h.palm(pose, 'armL'), 0.04, 0.04, 0.02 * np.sin(a), turn_x(-0.30) @ turn_y(0.12)))


def attack(t):
    """Draws the light back out of the rings, looses it, and lets the horns ring."""
    draw = float(track(t, (0, 0.15), (0.40, 1.0), (0.48, 1.0), (0.56, -0.25), (0.72, 0.10), (1, 0.0)))
    shaft = float(np.interp(t, (0, 0.38, 0.50, 0.505, 1), (0.25, 1.0, 1.0, 0.0, 0.0)))
    kick = float(track(t, (0, 0), (0.50, 0), (0.58, 1), (1, 0)))
    body = (np.eye(4), about(h.LOIN, turn_z(-0.35), (-0.03 * kick, 0, -0.04)), about(h.WAIST, turn_z(-0.45) @ turn_x(-0.05)), about(h.NECK, turn_z(0.72)))
    turn = turn_z(0.80)
    hands = {'armL': (turn.T @ vec(0.50, -0.02, 0) * 0.98 + vec(0, 0.02, 1.16), turn.T @ vec(1, 0, 0)), 'armR': (turn.T @ vec(0.10 - 0.32 * max(0.0, draw), -0.06, 0) + vec(0, 0, 1.17), turn.T @ vec(1, 0, 0.1))}
    return aiming(body, h.planted((0.24, 0.12, 0.03), (-0.24, -0.15, 0.03)), hands, t, 0.12 + 0.30 * kick, lambda pose: h.at(np.eye(4), 0.42 - 0.05 * kick, 0.02, 1.07, turn_x(-0.22)), draw, shaft)


def death(t):
    root, hips, chest, neck, feet, loose = h.crumple(t)
    down = float(ease((t - 0.15) / 0.5)) ** 1.6
    return aiming((root, hips, chest, neck), feet, h.limp(loose), t, 0.15, lambda pose: h.at(np.eye(4), 0.45 + 0.20 * down, 0.30 + 0.20 * down, 0.95 - 0.90 * down, turn_z(0.6 * down) @ turn_x(-0.30 - 1.25 * down)), 0, 0, 0.16 * down)


CLIPS = {'run': (run, 14, True), 'idle': (idle, 6, True), 'attack': (attack, 11, False), 'death': (death, 8, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
