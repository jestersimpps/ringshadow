"""Shared anatomy of the living buildings: roots that hold them to the soil, crusted spines, and how a nest swells up and bursts."""
import numpy as np

import beast as b
from beast import TAU
from flesh import Cone, unit, vec
from motor import ease
from rig import about


def roots(count, inner, outer, bone, seed=4, thick=0.15, high=0.34, squash=1.0):
    """Sinews that run from the body down into the ground all round."""
    rng = np.random.default_rng(seed)
    shapes = []
    for k in range(count):
        a = (k + rng.uniform(-0.22, 0.22)) / count * TAU
        bend = a + rng.uniform(-0.30, 0.30)
        far = outer * rng.uniform(0.88, 1.08)
        path = [vec(np.cos(a) * inner, np.sin(a) * inner * squash, high), vec(np.cos(a) * (inner + far) * 0.52, np.sin(a) * (inner + far) * 0.52 * squash, high * 0.50), vec(np.cos(bend) * far * 0.86, np.sin(bend) * far * 0.86 * squash, 0.08), vec(np.cos(bend) * far, np.sin(bend) * far * squash, 0.012)]
        fat = thick * rng.uniform(0.8, 1.2)
        shapes += [Cone(p, q, fat * r0, fat * r1, bone, 'sinew', 0.09, 0.16) for p, q, r0, r1 in zip(path, path[1:], (1.0, 0.72, 0.42), (0.72, 0.42, 0.10))]
    return shapes


def spine(root, way, long, fat, bone, skin='crest', hook=0.45):
    """A hooked thorn of iron crust."""
    way = unit(np.asarray(way, dtype=np.float32))
    bent = root + way * long * 0.58
    tip = bent + unit(way + vec(-hook, 0, 0.12)) * long * 0.46
    return [Cone(root - way * fat * 0.6, bent, fat, fat * 0.60, bone, skin, 0.016), Cone(bent, tip, fat * 0.60, 0.006, bone, skin, 0.010)]


def heave(t, size=0.03, late=0.0):
    """Breathing: up and in, down and out."""
    s = np.sin(TAU * (t - late))
    return b.swell(vec(0, 0, 0), (1 - size * 0.4 * s, 1 - size * 0.4 * s, 1 + size * s))


def sprout(t):
    """A nest pushes up out of the ground and overshoots a little."""
    k = float(ease(np.clip(t, 0, 1)))
    wide = 0.30 + 0.70 * float(ease(np.clip(t * 1.5, 0, 1)))
    tall = max(0.04, k * (1 + 0.10 * np.sin(np.pi * np.clip(t * 1.6 - 0.6, 0, 1))))
    return b.swell(vec(0, 0, 0), (wide, wide, tall))


def burst(t):
    """It strains, splits and sags into a wide empty skin."""
    strain = 0.12 * np.sin(np.pi * np.clip(t / 0.22, 0, 1))
    sag = float(ease(np.clip((t - 0.18) / 0.55, 0, 1)))
    return about(vec(0, 0, 0), np.diag([1 + strain * 0.5 + 0.13 * sag, 1 + strain * 0.5 + 0.13 * sag, 1 + strain - 0.74 * sag]))


def on_dome(centre, radii, a, h, off=0.0):
    """A point on a dome: a is the way round, h runs from 0 at the ground to 1 at the crown."""
    flat = np.sqrt(max(0.0, 1 - h * h))
    return centre * vec(1, 1, 0) + vec(np.cos(a) * flat, np.sin(a) * flat, h) * (radii + off) + vec(0, 0, centre[2] * h)


def tendons(centre, radii, count, bone, seed, thick=(0.045, 0.085), high=(0.70, 0.98)):
    """Strands of muscle stretched from the crown to the ground, each with its own twist."""
    rng = np.random.default_rng(seed)
    shapes = []
    for k in range(count):
        a, twist, top = (k + rng.uniform(-0.35, 0.35)) / count * TAU, rng.uniform(-0.55, 0.55), rng.uniform(*high)
        fat = rng.uniform(*thick)
        path = [on_dome(centre, radii, a + twist * (1 - s), top * s, 0.02) for s in np.linspace(1, 0.03, 9)]
        girth = [fat * (0.45 + 0.75 * np.sin(np.pi * s) + 0.4 * s) for s in np.linspace(0.08, 0.95, 9)]
        shapes += b.chain(path, girth, bone, 'sinew' if k % 3 else 'flesh', 0.045, 0.22)
    return shapes


def ribs(centre, radii, angles, bone, seed=3, fat=0.085, top=0.80, lift=0.07, hook=0.30):
    """Iron-crusted ribs clamped over a dome, each ending in a free hook. A thin raised edge carries the owner's colour."""
    rng = np.random.default_rng(seed)
    shapes = []
    for a in angles:
        lean, high = rng.uniform(-0.12, 0.12), top * rng.uniform(0.88, 1.08)
        path = [on_dome(centre, radii, a + lean * s, high * s, lift * (0.35 + 1.5 * s) + 0.05 * np.sin(np.pi * s)) for s in np.linspace(0.0, 1.0, 8)]
        way = unit(path[-1] - path[-2])
        path.append(path[-1] + (way + vec(0, 0, 0.8)) * hook * 0.55)
        path.append(path[-1] + (way * 0.5 + vec(0, 0, 1)) * hook * 0.45)
        girth = fat * np.array([1.25, 1.2, 1.12, 1.05, 0.98, 0.90, 0.80, 0.66, 0.40, 0.06])
        shapes += b.chain(path, girth, bone, 'plate', 0.012, 0.0)
        out = [p + unit(p - centre * vec(1, 1, 0.4)) * g * 0.80 for p, g in zip(path, girth)]
        shapes += b.chain(out[1:9], girth[1:9] * 0.34, bone, 'crest', 0.006, 0.0)
    return shapes


def bruised(skin, dark=0.62):
    """The swarm's hide, older and dirtier: dark in the folds and near the soil, blotched with rot."""
    color, gloss, team, glow = b.paint(skin)
    p = skin.points
    soft = sum(skin.shares.get(name, 0.0) for name in ('flesh', 'sinew'))
    rot = np.clip(b.noise.layers(p + 4.4, 2.3, 3) * 1.5, 0, 1)
    fold = np.clip(1.15 - skin.cavity, 0, 1)
    low = np.clip(1 - p[:, 2] / 0.75, 0, 1)
    shade = dark * (1 - 0.40 * rot) * (1 - 0.45 * fold) * (1 - 0.40 * low)
    tint = vec(1, 1, 1) * (1 - rot[:, None]) + vec(0.86, 0.80, 0.98) * rot[:, None]
    color = color * (1 + soft[:, None] * (shade[:, None] * tint - 1)) if isinstance(soft, np.ndarray) else color
    raw = skin.shares.get('lip', 0.0) + skin.shares.get('gut', 0.0)
    if isinstance(raw, np.ndarray):
        color = color * (1 - raw[:, None] * vec(0.42, 0.55, 0.50))
    tooth = skin.shares.get('tooth')
    if tooth is not None:
        color = color * (1 - tooth[:, None] * (0.35 + 0.35 * rot[:, None]) * vec(0.6, 0.9, 1.0))
    return np.clip(color, 0, 1), gloss, team, glow
