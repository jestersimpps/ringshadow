"""The Echo: a duelist with a short jade blade floating off each hand. Its light copies are drawn by the game, not here."""
import numpy as np

import hunter as h
from flesh import unit, vec
from gem import leaf, merge, put, ring, shard
from hunter import TAU
from rig import about, turn_x, turn_y, turn_z
from skitter_moves import track

STRIDE = 1.55
BUILD = h.Build(mantle=12, plume=0.58, skirt=4, hem=0.30, flare=0.18, crest=1.1)


def knives(pose, ways, beat):
    torso, pieces = pose.bones['chest'][:3, :3], []
    for name, way in ways.items():
        side = 1 if name == 'armL' else -1
        grip = h.palm(pose, name)
        x = unit(torso @ np.asarray(way, dtype=float))
        y = unit(np.cross(torso @ vec(0, 0, 1), x))
        grip[:3, :3] = np.stack([x, y, np.cross(x, y)], axis=1)
        grip = h.at(grip, 0, side * 0.012 * np.sin(TAU * beat), 0.010 * np.cos(TAU * beat))
        t = np.linspace(0, 1, 9)[:, None]
        pieces.append(put(shard(vec(0.06, 0, 0) + vec(0.50, 0, 0) * t + vec(0, 0, 0.05) * 4 * t * (1 - t), leaf(9, 0.8, 0.30, 0.42) * 0.078, 0.014, vec(0, 0, 1), 'jade'), grip))
        pieces.append(put(ring(0.040, 0.008, 0.007, 'gold', sides=16), h.at(grip, 0.045, 0, 0)))
    return merge(pieces)


def armed(body, feet, hands, sway, flow, left, right):
    pose = h.skeleton(BUILD, *body, feet, hands, sway, flow)
    pose.whips.append(knives(pose, {'armL': left, 'armR': right}, sway))
    return pose


def run(t):
    a = TAU * t
    hands = {'armL': (vec(-0.08 + 0.14 * np.sin(a), 0.36, 0.92), (-0.5, 0.3, -0.2)), 'armR': (vec(-0.08 - 0.14 * np.sin(a), -0.36, 0.92), (-0.5, -0.3, -0.2))}
    return armed(h.lope(t, 0.07, 0.50), h.paces(t, STRIDE, 0.26), hands, t, 0.9 + 0.1 * np.sin(2 * a), (-0.85, 0.35, 0.10), (-0.85, -0.35, 0.10))


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.24, 0.24, 0.94 + 0.012 * np.sin(a)), (1, 0, -0.2)), 'armR': (vec(0.10, -0.32, 0.84 + 0.012 * np.cos(a)), (1, -0.2, -0.4))}
    return armed(h.stand(t, 0.03, 0.16), h.planted((0.17, 0.13, 0.03), (-0.14, -0.14, 0.03)), hands, t, 0.10 + 0.06 * np.sin(a), (0.9, -0.25, 0.25), (0.85, -0.15, -0.45))


def attack(t):
    """A crossing cut with one hand, then the other."""
    yaw = float(track(t, (0, 0.2), (0.14, 0.75), (0.34, -0.75), (0.48, -0.85), (0.70, 0.85), (1, 0.15)))
    step = float(track(t, (0, 0), (0.34, 0.16), (0.70, 0.22), (1, 0)))
    first = float(track(t, (0, 0.3), (0.14, 0.0), (0.34, 1.0), (0.55, 0.5), (1, 0.2)))
    second = float(track(t, (0, 0.2), (0.44, 0.0), (0.66, 1.0), (1, 0.2)))
    body = (np.eye(4), about(h.LOIN, turn_z(yaw * 0.3), (step, 0, -0.07)), about(h.WAIST, turn_z(yaw * 0.8) @ turn_y(0.30)), about(h.NECK, turn_z(-yaw) @ turn_y(-0.2)))
    hands = {'armL': (vec(0.10 + 0.34 * first, 0.34 - 0.26 * first, 1.10 - 0.12 * first), (1, 0, 0)), 'armR': (vec(0.10 + 0.34 * second, -0.34 + 0.26 * second, 1.10 - 0.12 * second), (1, 0, 0))}
    return armed(body, h.planted((0.24 + step * 0.6, 0.14, 0.03), (-0.26 + step * 0.3, -0.16, 0.03)), hands, t, 0.40, (0.9, 0.55 - 1.1 * first, 0.30 - 0.40 * first), (0.9, -0.55 + 1.1 * second, 0.30 - 0.40 * second))


def death(t):
    root, hips, chest, neck, feet, loose = h.crumple(t)
    return armed((root, hips, chest, neck), feet, h.limp(loose), t, 0.15, (0.8, 0.4 + loose, -0.3 + 0.3 * loose), (0.8, -0.4 - loose, -0.3 + 0.3 * loose))


CLIPS = {'run': (run, 14, True), 'idle': (idle, 6, True), 'attack': (attack, 11, False), 'death': (death, 8, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
