"""The Lighthouse's crawler: rolls on four treads, and breaks its back when it dies."""
import numpy as np

from flesh import vec
from lighthouse import PODS, crawler, treads
from kit import place
from rig import Pose, about, turn_x, turn_y, turn_z
from skitter_moves import ease, track


def standing(roll=0.0):
    pose = Pose({name: np.eye(4) for name in ('base', *PODS)})
    pose.roll = roll
    return pose


def run(t):
    pose = standing(t)
    for i, (name, spot) in enumerate(PODS.items()):
        pose.bones[name] = about(spot + vec(0, 0, 0.31), turn_y(0.018 * np.sin(2 * np.pi * (t + i * 0.27))))
    return pose


def death(t):
    pose = standing()
    drop = float(track(t, (0, 0), (0.12, 0.05), (0.45, -0.17), (0.6, -0.13), (1, -0.16)))
    lean = float(track(t, (0, 0), (0.12, 0.04), (0.5, 0.13), (1, 0.11)))
    pose.bones['base'] = about(vec(0, 0, 0.5), turn_x(lean) @ turn_y(lean * 0.6), (0, 0, drop))
    k = float(ease(t / 0.5))
    for name, (out, tip, twist) in {'podFL': (0.10, 0.36, 0.22), 'podFR': (0.05, -0.12, -0.10), 'podRL': (0.07, 0.20, -0.16), 'podRR': (0.13, -0.42, 0.20)}.items():
        spot = PODS[name]
        side = np.sign(spot[1])
        pose.bones[name] = about(spot + vec(0, side * 0.2, 0.02), turn_z(twist * k) @ turn_x(-tip * k), (0, side * out * k, 0))
    return pose


CLIPS = {'run': (run, 4, True), 'death': (death, 7, False)}
BODY = crawler()


def skins():
    return []


def soft(pose):
    return place([*BODY, *treads(pose.roll)], pose.bones)
