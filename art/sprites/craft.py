"""Rigid hunter machines: limbs of floating ceramic between moving joints, and wings of loose shards."""
import numpy as np

from flesh import unit, vec
from gem import DARK, bow, feather, leaf, merge, orb, put, ring, shard
from hunter import at
from rig import Pose, bend, frame, turn_x, turn_y, turn_z

TAU = np.pi * 2
UP = vec(0, 0, 1)


def pose_of(*pieces):
    return Pose({}, [merge(list(pieces))])


def slab(long, wide, thick, bulge=0.0, kind='ceramic', tip=0.75, root=0.5, belly=0.4, links=8):
    """A plate along x, its flat side up."""
    return shard(bow((0, 0, 0), (long, 0, 0), (0, 0, bulge), links), leaf(links, tip, root, belly) * wide, thick, vec(0, 1, 0), kind)


def between(a, b, pole):
    return frame(np.asarray(a, dtype=float), np.asarray(b, dtype=float) - a, pole)


def leg(hip, foot, upper, lower, pole, wide=0.13, claw=0.26):
    """Two plated bones with dark sinew inside, a jade knee and a spike or talon at the end."""
    knee, ankle, lift = bend(np.asarray(hip, dtype=float), np.asarray(foot, dtype=float), upper, lower, pole)
    high, low = between(hip, knee, lift), between(knee, ankle, lift)
    dark = lambda long, r: shard(np.linspace(vec(0, 0, 0), vec(long, 0, 0), 4), r, r, vec(0, 1, 0), 'glass')
    return [
        put(dark(upper, wide * 0.34), high), put(dark(lower, wide * 0.26), low),
        put(slab(upper * 1.05, wide, wide * 0.36, wide * 0.30), at(high, 0, 0, wide * 0.34)),
        put(slab(lower * 0.92, wide * 0.92, wide * 0.32, wide * 0.42, tip=0.9), at(low, -0.06 * lower, 0, wide * 0.30)),
        put(orb(wide * 0.36, sides=10, bands=7), at(low, 0, 0, 0)),
        put(slab(claw, wide * 0.30, wide * 0.24, 0, 'gold', tip=0.9, root=0.8, belly=0.1), between(ankle, np.asarray(ankle) + unit(foot - knee) * claw, pole)),
    ]


def banner(root, way, face, long, wide, beat, flutter=0.10, links=14, team=0.95):
    """A long feather that ripples."""
    points, quads, look = feather(root, way, face, long, wide, 0.0, team, links)
    t = np.repeat(np.linspace(0, 1, links), 5)
    face = unit(np.asarray(face, dtype=float))
    return points + face * (np.sin(TAU * beat - t * 5.0) * t * flutter * long)[:, None], quads, look


def scatter(m, i, t, out=0.8, floor=0.09):
    """Where a loose piece ends up when nothing holds it any more."""
    rng = np.random.default_rng(i + 11)
    a, far, spin = rng.uniform(0, TAU), rng.uniform(0.25, 1.0) * out, rng.uniform(-2.2, 2.2, 3)
    fall = np.clip(t * 1.35 - rng.uniform(0, 0.25), 0, 1) ** 2
    here = np.eye(4)
    here[:3, :3] = turn_z(spin[0] * fall) @ turn_x(spin[1] * fall * 0.10) @ m[:3, :3] @ turn_y(spin[2] * fall * 0.08)
    home = m[:3, 3]
    here[:3, 3] = (home[0] + np.cos(a) * far * t, home[1] + np.sin(a) * far * t, max(floor, home[2] * (1 - fall) + floor * fall))
    return here


def void(radius, beat, bright=1.0):
    """A disc of night with light circling in it, facing x."""
    rows, sides = 9, 30
    r, a = np.meshgrid(np.linspace(0.02, 1, rows), np.arange(sides) / sides * TAU, indexing='ij')
    points = np.stack([0.05 * radius * (1 - r ** 2), np.cos(a) * r * radius, np.sin(a) * r * radius], axis=-1).reshape(-1, 3)
    quads = np.array([[i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides] for i in range(rows - 1) for j in range(sides)])
    arms = np.clip(np.sin(2 * a - 7.5 * r + TAU * beat), 0, 1) ** 3 * np.clip(1.15 - r, 0, 1)
    core = np.exp(-(r / 0.16) ** 2)
    tint = DARK * 0.35 + arms[..., None] * vec(0.62, 0.50, 0.95) * bright + core[..., None] * vec(1.0, 0.86, 0.66) * bright
    glow = np.clip(arms + core, 0, 1).reshape(-1) * 0.9
    count = len(points)
    return points.astype(np.float32), quads, (np.clip(tint, 0, 1).reshape(-1, 3).astype(np.float32), np.full(count, 0.12, np.float32), np.zeros(count, np.float32), glow.astype(np.float32))


def hoop(m, radius, wide, thick, kind='gold', sides=40, gaps=0):
    return put(ring(radius, wide, thick, kind, gaps, sides=sides), m)
