"""The Lighthouse's upper works: turns on its own, fires one barrel after the other, and topples."""
import numpy as np

from flesh import vec
from lighthouse import GUNS, LAMP, STACKS, TOWER_FOOT, TRUNNION, rags, upper_works
from lighthouse_moves import place
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter_moves import ease, track

BONES = ('top', 'tower', *GUNS, *STACKS)


def standing(sway=0.0):
    pose = Pose({name: np.eye(4) for name in BONES})
    pose.sway = sway
    return pose


def idle(t):
    return standing(t)


def attack(t):
    pose = standing(t * 0.5)
    rock = 0.0
    for name, start in (('gunL', 0.0), ('gunR', 0.42)):
        kick = float(track(t - start, (0, 0.0), (0.06, 1.0), (0.14, 0.9), (0.45, 0.0), (1, 0.0))) if t >= start else 0.0
        pose.bones[name] = about(TRUNNION, np.eye(3), (-0.24 * kick, 0, -0.008 * kick))
        rock = max(rock, kick)
    lean = about(vec(0, 0, 0.92), turn_y(-0.022 * rock), (-0.035 * rock, 0, 0))
    for name in BONES:
        pose.bones[name] = lean @ pose.bones[name]
    return pose


def death(t):
    pose = standing(t)
    drop = float(track(t, (0, 0), (0.12, 0.08), (0.45, -0.20), (0.6, -0.15), (1, -0.18)))
    lean = float(track(t, (0, 0), (0.12, 0.05), (0.5, 0.17), (1, 0.15)))
    top = about(vec(0, 0, 0.9), turn_x(lean) @ turn_y(lean * 0.5) @ turn_z(0.12 * float(ease(t))), (0, 0, drop))
    fall = float(track(t, (0, 0), (0.15, 0.06), (0.68, 1.42), (0.80, 1.28), (0.90, 1.37), (1, 1.35)))
    pose.bones['tower'] = top @ about(TOWER_FOOT + vec(-0.20, 0, 0), turn_z(-0.35 * float(ease(t))) @ turn_y(-fall), (0, 0, 0.05 * fall))
    for (name, foot), (tip, twist) in zip(STACKS.items(), ((0.95, 0.5), (0.45, -0.9))):
        pose.bones[name] = top @ about(foot, turn_z(twist) @ turn_y(-tip * float(ease((t - 0.1) / 0.5))) @ turn_z(-twist))
    for name, sag in (('gunL', 0.30), ('gunR', 0.17)):
        pose.bones[name] = top @ about(TRUNNION, turn_y(sag * float(ease((t - 0.15) / 0.4))))
    pose.bones['top'] = top
    return pose


CLIPS = {'idle': (idle, 2, True), 'attack': (attack, 7, False), 'death': (death, 8, False)}
BODY = upper_works()


def skins():
    return []


def soft(pose):
    return [place(part, pose.bones) for part in BODY] + [(move(pose.bones[bone], points).astype(np.float32), quads, look) for bone, (points, quads, look) in rags(pose.sway)]
