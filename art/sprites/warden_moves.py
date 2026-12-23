"""The Warden: a broad hunter who holds a curved wall of six-sided tiles in the air."""
import numpy as np

import hunter as h
from flesh import vec
from gem import hexagon, merge, put, ring
from hunter import TAU
from rig import about, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 1.15
BUILD = h.Build(mantle=20, plume=0.74, skirt=10, hem=0.58, flare=0.22, broad=1.32, crest=0.9)
REACH = 0.92
TILES = [(col * 0.285 + (row % 2) * 0.1425, row * 0.235) for row in range(-2, 3) for col in range(-2, 3) if abs(col * 0.285 + (row % 2) * 0.1425) < 0.62]


def wall(root, ahead, high, beat, loose=0.0, fallen=0.0, ripple=0.0):
    pieces = []
    for i, (side, up) in enumerate(TILES):
        a, b = side / REACH * 1.25, up / REACH * 1.05
        spin = np.sin(i * 2.4) * loose
        far = REACH - 0.62 + 0.020 * np.sin(TAU * beat + i * 0.9) + ripple * np.exp(-((side ** 2 + up ** 2) / 0.12))
        x, y, z = ahead + far * 0.3 + REACH * (np.cos(a) * np.cos(b) - 1) + 0.25 * spin, REACH * np.sin(a) * (1 + 0.35 * loose), high + REACH * np.sin(b) * (1 + 0.2 * loose)
        z = z * (1 - fallen) + (0.05 + 0.02 * (i % 3)) * fallen
        turn = turn_z(a + spin * 1.5) @ turn_y(-b + spin * 0.6 - 1.45 * fallen)
        pieces.append(put(hexagon(0.150, 0.026), h.at(root, x, y, z, turn)))
    return merge(pieces)


def holding(body, feet, hands, sway, flow, spot, **mood):
    pose = h.skeleton(BUILD, *body, feet, hands, sway, flow)
    pose.whips.append(wall(body[0], *spot, sway, **mood))
    pose.whips.append(merge([put(ring(0.060, 0.012, 0.009, 'jade', sides=18), h.at(h.palm(pose, name), 0.05, 0, 0)) for name in h.SHOULDERS]))
    return pose


PUSHING = {'armL': (vec(0.46, 0.20, 1.10), (1, 0, 0.9)), 'armR': (vec(0.44, -0.20, 0.98), (1, 0, 0.9))}


def run(t):
    a = TAU * t
    return holding(h.lope(t, 0.02, 0.22), h.paces(t, STRIDE, 0.14, 0.12), PUSHING, t, 0.42 + 0.08 * np.sin(2 * a), (0.92, 0.86 + 0.02 * np.sin(2 * a)))


def idle(t):
    a = TAU * t
    return holding(h.stand(t, -0.01, 0.10), h.planted((0.16, 0.18, 0.03), (-0.14, -0.19, 0.03)), PUSHING, t, 0.06 + 0.04 * np.sin(a), (0.88, 0.86 + 0.015 * np.sin(a)))


def attack(t):
    """Leans in and slams the whole wall forward."""
    push = float(track(t, (0, 0.0), (0.30, -0.16), (0.46, 0.34), (0.62, 0.30), (1, 0.0)))
    body = (np.eye(4), about(h.LOIN, np.eye(3), (0.5 * push, 0, -0.04)), about(h.WAIST, turn_y(0.12 + 0.5 * push)), about(h.NECK, turn_y(-0.10)))
    hands = {'armL': (vec(0.42 + 0.12 * push, 0.20, 1.10), (1, 0, 0.9)), 'armR': (vec(0.40 + 0.12 * push, -0.20, 1.00), (1, 0, 0.9))}
    return holding(body, h.planted((0.26, 0.18, 0.03), (-0.26, -0.20, 0.03)), hands, 2 * t, 0.12 + 0.3 * max(0.0, push), (0.88 + push, 0.86), ripple=0.4 * max(0.0, push))


def death(t):
    root, hips, chest, neck, feet, loose = h.crumple(t)
    down = float(ease((t - 0.12) / 0.5)) ** 1.8
    pose = h.skeleton(BUILD, root, hips, chest, neck, feet, h.limp(loose), t, 0.12)
    pose.whips.append(wall(np.eye(4), 0.95, 0.86, 0.4 * t, loose=0.9 * float(ease(t / 0.5)), fallen=down))
    pose.whips.append(merge([put(ring(0.060, 0.012, 0.009, 'jade', sides=18), h.at(h.palm(pose, name), 0.05, 0, 0)) for name in h.SHOULDERS]))
    return pose


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 8, False), 'death': (death, 8, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
