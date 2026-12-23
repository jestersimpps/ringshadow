"""The Bearer: carries ore in a broken ring that hangs in the air ahead of its hand."""
import numpy as np

import hunter as h
from flesh import vec
from gem import merge, put, ring, rock
from hunter import TAU
from rig import about, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 1.30
BUILD = h.Build(mantle=14, plume=0.50, skirt=7, hem=0.46, flare=0.12)
LUMPS = ((0.0, 0.0, 0.115), (0.150, 0.6, 0.060), (0.165, 2.5, 0.070), (0.155, 4.3, 0.052), (0.235, 5.3, 0.038))


def load(root, x, y, z, beat, spill=0.0):
    hoop = h.at(root, x, y, z, turn_z(0.35) @ turn_y(0.30 + 0.05 * np.sin(TAU * beat)))
    pieces = [put(ring(0.285, 0.032, 0.013, 'gold', gaps=9), hoop, about(vec(0, 0, 0), turn_x(TAU * beat / 9)))]
    for i, (far, a, size) in enumerate(LUMPS):
        turn = a + TAU * beat * (i > 0)
        spot = vec(0.02 * np.sin(TAU * beat + i), np.cos(turn) * far, np.sin(turn) * far) * (1 + spill)
        pieces.append(put(rock(size, i + 3), h.at(hoop, *spot, turn_z(i + 0.6 * np.sin(TAU * beat + i)))))
    return merge(pieces)


def carrying(body, feet, hands, sway, flow, spot, spill=0.0):
    pose = h.skeleton(BUILD, *body, feet, hands, sway, flow)
    pose.whips.append(load(body[0], *spot, sway, spill))
    return pose


def run(t):
    a = TAU * t
    hands = h.swinging(t) | {'armL': (vec(0.42, 0.16, 1.02 + 0.02 * np.sin(2 * a)), (1, 0, 0.3))}
    return carrying(h.lope(t, 0.0, 0.22), h.paces(t, STRIDE, 0.18), hands, t, 0.55 + 0.1 * np.sin(2 * a), (0.80, 0.16, 0.80 + 0.03 * np.sin(2 * a)))


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.40, 0.18, 1.04 + 0.015 * np.sin(a)), (1, 0, 0.3)), 'armR': (vec(0.10, -0.24, 0.80), (1, 0, -0.8))}
    return carrying(h.stand(t, -0.06, 0.04), h.planted((0.10, 0.11, 0.03), (-0.08, -0.12, 0.03)), hands, t, 0.08 + 0.05 * np.sin(a), (0.74, 0.16, 0.80 + 0.025 * np.sin(a)))


def attack(t):
    """Draws the ring close and throws it out at whoever is near, then calls it back."""
    push = float(track(t, (0, 0.0), (0.28, -0.22), (0.46, 0.42), (0.62, 0.36), (1, 0.0)))
    chest = about(h.WAIST, turn_z(-0.25 * push) @ turn_y(0.12 + 0.30 * push))
    hands = {'armL': (vec(0.38 + 0.12 * push, 0.16, 1.06), (1, 0, 0.2)), 'armR': (vec(0.36 + 0.14 * push, -0.12, 1.02), (1, 0, 0.2))}
    body = (np.eye(4), about(h.LOIN, np.eye(3), (0.14 * push, 0, -0.03)), chest, about(h.NECK, turn_y(-0.1)))
    return carrying(body, h.planted((0.20, 0.13, 0.03), (-0.20, -0.14, 0.03)), hands, 2 * t, 0.2, (0.74 + push, 0.08, 0.86))


def death(t):
    root, hips, chest, neck, feet, loose = h.crumple(t)
    down = float(ease((t - 0.2) / 0.5)) ** 2
    pose = h.skeleton(BUILD, root, hips, chest, neck, feet, h.limp(loose), t, 0.15)
    pose.whips.append(load(np.eye(4), 0.74 + 0.1 * down, 0.16, 0.80 - 0.66 * down, 0.3 * t, 0.8 * down))
    return pose


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 7, False), 'death': (death, 8, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
