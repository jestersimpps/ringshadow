"""Shapes that are redrawn every frame instead of bent by bones: whips, cloth, hanging things."""
import math

import numpy as np

from flesh import unit


def tube(curve, radius, sides=7):
    ahead = unit(np.gradient(curve, axis=0))
    side = unit(np.cross(ahead, np.array([0.13, 0.31, 0.94])))
    lift = np.cross(side, ahead)
    angles = np.arange(sides) / sides * math.tau
    ring = np.cos(angles)[None, :, None] * side[:, None] + np.sin(angles)[None, :, None] * lift[:, None]
    return (curve[:, None] + ring * np.broadcast_to(radius, len(curve))[:, None, None]).reshape(-1, 3)


def tube_quads(links, sides=7):
    return np.array([[k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i] for k in range(links - 1) for i in range(sides)])


def look(tint, gloss, team=0.0, glow=0.0):
    count = len(tint)
    return tint.astype(np.float32), *(np.broadcast_to(np.asarray(v, dtype=np.float32), count).copy() for v in (gloss, team, glow))
