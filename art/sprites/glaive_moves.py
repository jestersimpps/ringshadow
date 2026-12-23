"""The Glaive: a stalker whose blade is pieces of jade held together by nothing."""
import numpy as np

import hunter as h
from flesh import unit, vec
from gem import merge, put, shard
from hunter import TAU
from rig import about, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = h.STRIDE
BUILD = h.Build(mantle=10, plume=0.42, skirt=5, hem=0.30, flare=0.16)
PIECES = ((0.05, 0.10, 0.030), (0.17, 0.12, 0.042), (0.31, 0.14, 0.054), (0.47, 0.42, 0.074))


def blade(grip, beat, spread=0.0):
    parts = []
    for i, (start, long, wide) in enumerate(PIECES):
        last = i == len(PIECES) - 1
        t = np.linspace(0, 1, 9 if last else 4)[:, None]
        sag = vec(0, 0, 0.055 if last else 0.012)
        curve = vec(start * (1 + spread * 0.55) + 0.02, 0, 0) + vec(long, 0, 0) * t + sag * 4 * t * (1 - t)
        width = (1 - t[:, 0] ** 2.2) * wide + 0.004 if last else wide * (0.8 + 0.4 * t[:, 0])
        sway = 0.010 * np.sin(TAU * beat + i * 1.1) + spread * 0.05 * np.sin(i * 2.1)
        parts.append(put(shard(curve, width, 0.012, vec(0, 0, 1), 'jade'), grip, about(vec(0, 0, 0), turn_x(sway * 4), (0, sway, sway * 0.6))))
    return merge(parts)


def armed(root, hips, chest, neck, feet, hands, sway, flow, way, spread=0.0):
    pose = h.skeleton(BUILD, root, hips, chest, neck, feet, hands, sway, flow)
    grip, torso = h.palm(pose, 'armR'), pose.bones['chest'][:3, :3]
    x = unit(torso @ np.asarray(way, dtype=float))
    y = unit(np.cross(torso @ vec(0, 0, 1), x))
    grip[:3, :3] = np.stack([x, y, np.cross(x, y)], axis=1)
    pose.whips.append(blade(grip, sway, spread))
    return pose


def run(t):
    a = TAU * t
    hands = {'armL': (vec(0.18 + 0.20 * np.sin(a), 0.24, 0.93 + 0.05 * np.cos(a)), (1, 0, 0.1)), 'armR': (vec(-0.16, -0.36, 0.93 + 0.03 * np.sin(2 * a)), (-0.6, -0.4, -0.2))}
    return armed(*h.lope(t, 0.07, 0.46), h.paces(t), hands, 2 * t, 0.85 + 0.1 * np.sin(2 * a), (-0.80, -0.42, 0.10))


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.17, 0.27, 0.84 + 0.01 * np.sin(a)), (1, 0, -0.5)), 'armR': (vec(0.14, -0.31, 0.80 + 0.012 * np.sin(a)), (1, 0, -0.4))}
    return armed(*h.stand(t, 0.04, 0.18), h.planted((0.15, 0.13, 0.03), (-0.13, -0.14, 0.03)), hands, t, 0.10 + 0.06 * np.sin(a), (0.86, -0.10, -0.42))


def attack(t):
    """Coils, sweeps the blade flat across the front with the pieces flung wide, recovers."""
    yaw = float(track(t, (0, -0.55), (0.18, -1.05), (0.42, 1.05), (0.62, 1.15), (1, -0.20)))
    dip = float(track(t, (0, 0.10), (0.18, 0.20), (0.42, 0.17), (1, 0.10)))
    step = float(track(t, (0, 0.0), (0.18, -0.05), (0.42, 0.20), (0.65, 0.20), (1, 0.0)))
    reach = float(track(t, (0, 0.2), (0.18, 0.1), (0.40, 1.0), (0.62, 0.8), (1, 0.0)))
    swept = 1.35 * float(ease((t - 0.18) / 0.24))
    hips = about(h.LOIN, turn_z(yaw * 0.35), (step * 0.8, 0, -dip))
    chest = about(h.WAIST, turn_z(yaw * 0.75) @ turn_y(0.34))
    neck = about(h.NECK, turn_z(-yaw * 0.95) @ turn_y(-0.22))
    hands = {'armL': (vec(0.05, 0.36, 0.98), (0.2, 1, 0.1)), 'armR': (vec(0.16 + 0.26 * reach, -0.26 + 0.16 * swept, 1.02), (1, 0, 0))}
    return armed(np.eye(4), hips, chest, neck, h.planted((0.24 + step * 0.7, 0.15, 0.03), (-0.26, -0.17, 0.03)), hands, t, 0.35, (1.0, -0.55 + 0.45 * swept, -0.05), reach)


def death(t):
    root, hips, chest, neck, feet, loose = h.crumple(t)
    hands = {'armL': (vec(0.18, 0.27 + 0.18 * loose, 0.84 + 0.2 * loose), (1, 0.3, 0)), 'armR': (vec(0.16, -0.30 - 0.14 * loose, 0.86 + 0.2 * loose), (1, -0.3, 0))}
    return armed(root, hips, chest, neck, feet, hands, t, 0.2 + 0.4 * t * (1 - t), (0.86, -0.3 - loose, -0.3 + 0.2 * loose), 1.6 * loose)


CLIPS = {'run': (run, 14, True), 'idle': (idle, 6, True), 'attack': (attack, 10, False), 'death': (death, 9, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
