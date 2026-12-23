"""Shared pieces of the floating buildings: turned dishes, dark iron hoops, and how the field lifts them up or lets them drop."""
import numpy as np

from craft import TAU, scatter
from flesh import vec
from gem import noise, ring, surface
from motor import ease
from rig import about

IRON = vec(0.085, 0.080, 0.092)


def turned(profile, tint, gloss, sides=72, team=0.0, glow=0.0, rough=0.16, start=0.0, share=1.0):
    """A shape on a potter's wheel from (radius, height) points. share below 1 leaves a gap in the circle."""
    a = start + np.linspace(0, TAU * share, sides + 1)
    r, z = (np.array(v, dtype=float) for v in zip(*profile))
    points = np.stack([r[:, None] * np.cos(a), r[:, None] * np.sin(a), np.repeat(z[:, None], sides + 1, axis=1)], axis=-1).reshape(-1, 3)
    n = sides + 1
    quads = np.array([[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(len(profile) - 1) for j in range(sides)])
    return points, quads, surface(points, tint, gloss, team, glow, rough)


def raked_sand(radius, z, rows=34, sides=72):
    """Black iron sand, raked in circles by the field."""
    profile = [(max(0.004, radius * k / (rows - 1)), z + 0.012 * np.sin(k * 1.55) * (k < rows - 2)) for k in range(rows)]
    points, quads, _ = turned(profile, IRON, 0.5, sides)
    k = np.repeat(np.arange(rows), sides + 1)
    grit = np.clip(noise.layers(points.astype(np.float32), 26, 2), -1, 1)
    tint = vec(0.050, 0.046, 0.056) * (1 + 0.9 * np.clip(np.sin(k * 1.55), 0, 1) + 0.5 * grit)[:, None]
    return points, quads, surface(points, tint, 0.42)


def iron_ring(radius, wide, thick, gaps=0, share=0.9, sides=56):
    points, quads, _ = ring(radius, wide, thick, 'gold', gaps, share, sides)
    wear = np.clip(noise.layers(points.astype(np.float32) + 9, 12, 2) - 0.2, 0, 1)[:, None]
    return points, quads, surface(points, IRON * (1 - wear) + vec(0.36, 0.30, 0.26) * wear, 0.20)


def lifted(m, i, t, count):
    """During construction the pieces lie about in the dust and rise into place one after another."""
    k = float(ease(np.clip((t * 1.35 - 0.35 * i / max(1, count)) / 0.9, 0, 1)))
    return scatter(m, i, 1 - k, 0.75, 0.07) if k < 1 else m


def dropped(m, i, t):
    """The field fails: every piece falls where it is and rolls a little."""
    return scatter(m, i, float(np.clip(t * 1.25, 0, 1)), 0.42, 0.07)


def bob(beat, i=0, size=0.03):
    return about(vec(0, 0, 0), np.eye(3), (0, 0, size * np.sin(TAU * beat + i * 1.7)))
