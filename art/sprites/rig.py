"""Turns joint positions into bone matrices and bends a skinned mesh with them."""
from dataclasses import dataclass, field

import numpy as np

from flesh import unit, vec


def turn_x(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def turn_y(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def turn_z(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def about(pivot, turn, shift=(0, 0, 0)):
    m = np.eye(4)
    m[:3, :3] = turn
    m[:3, 3] = pivot - turn @ pivot + np.asarray(shift, dtype=float)
    return m


def move(m, p):
    return p @ m[:3, :3].T + m[:3, 3]


def swing(axis, a):
    k = unit(np.asarray(axis, dtype=float))
    skew = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * skew + (1 - np.cos(a)) * skew @ skew


def bend(hip, ankle, upper, lower, up):
    reach = ankle - hip
    length = np.clip(np.linalg.norm(reach), abs(upper - lower) + 0.02, (upper + lower) * 0.995)
    along = unit(reach)
    lift = unit(up - along * (up @ along))
    a = (upper ** 2 - lower ** 2 + length ** 2) / (2 * length)
    knee = hip + along * a + lift * np.sqrt(max(upper ** 2 - a ** 2, 0))
    return knee, hip + along * length, lift


def frame(origin, ahead, pole):
    x = unit(ahead)
    y = unit(np.cross(pole, x))
    m = np.eye(4)
    m[:3, :3] = np.stack([x, y, np.cross(x, y)], axis=1)
    m[:3, 3] = origin
    return m


@dataclass
class Limb:
    hip: np.ndarray
    foot: np.ndarray
    upper: float
    lower: float
    ankle: float

    def frames(self, hip, foot, toes, up):
        knee, ankle, lift = bend(hip, foot + up * self.ankle, self.upper, self.lower, up)
        return [frame(hip, knee - hip, lift), frame(knee, ankle - knee, lift), frame(ankle, toes, up)]

    def rest_way(self):
        return unit(vec(self.foot[0] - self.hip[0], self.foot[1] - self.hip[1], 0))

    def pose(self, hip, foot, toes, up):
        rest = self.frames(self.hip, self.foot, self.rest_way(), vec(0, 0, 1))
        return [a @ np.linalg.inv(b) for a, b in zip(self.frames(hip, foot, toes, up), rest)]


def strut(start, end, upper, lower, pole, tip):
    joint, stop, lift = bend(start, end, upper, lower, pole)
    return [frame(start, joint - start, lift), frame(joint, stop - joint, lift), frame(stop, tip, pole)]


def carry(now, rest):
    return [a @ np.linalg.inv(b) for a, b in zip(now, rest)]


@dataclass
class Pose:
    bones: dict = field(default_factory=dict)
    whips: list = field(default_factory=list)


def deform(skin, bones):
    home = np.hstack([skin.points, np.ones((len(skin.points), 1), dtype=np.float32)])
    out = np.zeros((len(home), 3))
    for name, w in skin.weights.items():
        out += w[:, None] * (home @ bones[name][:3].T)
    return out.astype(np.float32)
