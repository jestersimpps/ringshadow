"""Shared parts of the scrap machines: wheels, tracks, engines, and how they come apart."""
import numpy as np

from craft import scatter
from flesh import vec
from kit import Kit, place
from rig import Pose, about, turn_x, turn_y, turn_z
from skitter_moves import ease, track

TAU = np.pi * 2
LUGS = 14


def wheel(kit, name, radius, wide, side, hub='rust'):
    """A lugged tyre round the origin, its axle along y."""
    kit.drum(vec(0, -wide / 2, 0), vec(0, wide / 2, 0), radius * 0.93, radius * 0.93, 'rubber', name, 22)
    for k in range(LUGS):
        a = k / LUGS * TAU
        for lane in (-1, 1):
            kit.box(vec(np.cos(a + lane * 0.10) * radius * 0.95, lane * wide * 0.25, np.sin(a + lane * 0.10) * radius * 0.95), (radius * 0.055, wide * 0.22, radius * 0.10), 'rubber', name, turn_y(-a) @ turn_x(lane * 0.35))
    kit.drum(vec(0, side * wide * 0.48, 0), vec(0, side * wide * 0.56, 0), radius * 0.60, radius * 0.52, hub, name, 16)
    kit.drum(vec(0, side * wide * 0.54, 0), vec(0, side * wide * 0.68, 0), radius * 0.20, radius * 0.16, 'brass', name, 10)
    for k in range(5):
        a = k / 5 * TAU
        kit.drum(vec(np.cos(a) * radius * 0.38, side * wide * 0.52, np.sin(a) * radius * 0.38), vec(np.cos(a) * radius * 0.38, side * wide * 0.62, np.sin(a) * radius * 0.38), radius * 0.06, radius * 0.05, 'iron', name, 6)


def rolled(turns, spot, tilt=None):
    """A wheel's matrix after some lugs have gone by."""
    m = about(vec(0, 0, 0), (np.eye(3) if tilt is None else tilt) @ turn_y(turns * TAU / LUGS), spot)
    return m


def engine(kit, name, long, radius, team=True):
    """A jet pod along x, its flame pointing back."""
    kit.drum(vec(-long * 0.5, 0, 0), vec(long * 0.42, 0, 0), radius * 0.86, radius, 'team' if team else 'hull', name, 18)
    kit.drum(vec(long * 0.40, 0, 0), vec(long * 0.54, 0, 0), radius * 1.10, radius * 1.02, 'iron', name, 18, 'soot')
    kit.drum(vec(long * 0.10, 0, 0), vec(long * 0.17, 0, 0), radius * 1.06, radius * 1.06, 'iron', name, 18)
    kit.drum(vec(-long * 0.32, 0, 0), vec(-long * 0.25, 0, 0), radius * 0.98, radius * 0.98, 'rust', name, 18)
    kit.drum(vec(-long * 0.5, 0, 0), vec(-long * 0.66, 0, 0), radius * 0.72, radius * 0.86, 'iron', name, 18, 'soot')


def jet(kit, name, radius):
    """Flame behind an engine, pointing back from its own origin."""
    kit.drum(vec(0, 0, 0), vec(-0.30, 0, 0), radius * 0.62, radius * 0.06, 'flame', f'{name}.jet', 12)


def burning(engine_at, long, push):
    """Where a flame sits; push stretches it."""
    m = np.eye(4)
    m[:3, :3] = np.diag([push, min(1.0, push * 3), min(1.0, push * 3)])
    m[0, 3] = -long * 0.64
    return engine_at @ m


def machine_pose(parts, bones, extra=()):
    pose = Pose(bones)
    pose.whips = [*place(parts, bones), *extra]
    return pose


def belt(kit, name, long, tall, wide, roll, links=26):
    """Track plates round an oval, its lower run on the ground."""
    r = tall / 2
    flat = long - tall
    total = 2 * flat + TAU * r
    for k in range(links):
        d = ((k + roll) / links * total) % total
        if d < flat:
            x, z, a = flat / 2 - d, 0.0, np.pi
        elif d < flat + np.pi * r:
            q = (d - flat) / r
            x, z, a = -flat / 2 - np.sin(q) * r, r - np.cos(q) * r, np.pi - q
        elif d < 2 * flat + np.pi * r:
            x, z, a = -flat / 2 + d - flat - np.pi * r, tall, 0.0
        else:
            q = (d - 2 * flat - np.pi * r) / r
            x, z, a = flat / 2 + np.sin(q) * r, r + np.cos(q) * r, -q
        kit.count = k
        kit.box(vec(x, 0, z + 0.014), (total / links * 0.44, wide / 2, 0.018), 'iron' if k % 4 else 'rust', name, turn_y(-a))
        kit.box(vec(x, 0, z + 0.014) + turn_y(-a) @ vec(0, 0, 0.024), (0.013, wide / 2 - 0.008, 0.012), 'soot', name, turn_y(-a))
