"""Grows soft bodies from blended distance fields and turns them into skinned, coloured meshes. Runs inside Blender."""
from dataclasses import dataclass, field

import numpy as np

LATTICE = 32
FAR = 1.0


def vec(*v):
    return np.array(v, dtype=np.float32)


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


class Noise:
    def __init__(self, seed):
        self.lattice = np.random.default_rng(seed).uniform(-1, 1, (LATTICE,) * 3).astype(np.float32)

    def at(self, p, scale):
        q = p * scale
        base = np.floor(q).astype(np.int32)
        f = q - base
        f = f * f * (3 - 2 * f)
        total = np.zeros(p.shape[:-1], dtype=np.float32)
        for corner in range(8):
            o = np.array([corner >> 2 & 1, corner >> 1 & 1, corner & 1])
            weight = np.prod(np.where(o, f, 1 - f), axis=-1)
            i = (base + o) % LATTICE
            total += weight * self.lattice[i[..., 0], i[..., 1], i[..., 2]]
        return total

    def layers(self, p, scale, count=3):
        return sum(self.at(p + 7.3 * i, scale * 2 ** i) / 2 ** i for i in range(count))


@dataclass
class Cone:
    a: np.ndarray
    b: np.ndarray
    ra: float
    rb: float
    bone: str
    skin: str
    blend: float = 0.03
    sinew: float = 0.0

    def distance(self, p):
        axis = self.b - self.a
        t = np.clip(((p - self.a) @ axis) / max(axis @ axis, 1e-9), 0, 1)
        off = p - self.a - t[..., None] * axis
        far = np.linalg.norm(off, axis=-1)
        radius = self.ra + (self.rb - self.ra) * t
        if self.sinew:
            side = unit(np.cross(axis, vec(0.31, 0.17, 0.93)))
            turn = np.arctan2(off @ unit(np.cross(axis, side)), off @ side)
            radius = radius * (1 - self.sinew * np.abs(np.sin(turn * 2.5 + t * 2.2)) ** 3)
        return far - radius

    def box(self):
        r = max(self.ra, self.rb)
        return np.minimum(self.a, self.b) - r, np.maximum(self.a, self.b) + r


@dataclass
class Blob:
    centre: np.ndarray
    radii: np.ndarray
    bone: str
    skin: str
    blend: float = 0.03
    turn: np.ndarray = field(default_factory=lambda: np.eye(3, dtype=np.float32))

    def distance(self, p):
        q = (p - self.centre) @ self.turn
        k0 = np.linalg.norm(q / self.radii, axis=-1)
        k1 = np.linalg.norm(q / self.radii ** 2, axis=-1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    def box(self):
        r = np.full(3, self.radii.max(), dtype=np.float32)
        return self.centre - r, self.centre + r


@dataclass
class Box:
    centre: np.ndarray
    half: np.ndarray
    bone: str
    skin: str
    blend: float = 0.004
    bevel: float = 0.008
    turn: np.ndarray = field(default_factory=lambda: np.eye(3, dtype=np.float32))

    def distance(self, p):
        q = np.abs((p - self.centre) @ self.turn) - self.half + self.bevel
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(axis=-1), 0) - self.bevel

    def box(self):
        r = np.full(3, np.linalg.norm(self.half), dtype=np.float32)
        return self.centre - r, self.centre + r


def melt(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


@dataclass
class Skin:
    points: np.ndarray
    quads: np.ndarray
    normals: np.ndarray
    cavity: np.ndarray
    shares: dict
    weights: dict


def grow(shapes, holes=(), step=0.009, wrinkle=None, soften=0.012):
    low = np.min([s.box()[0] for s in shapes], axis=0) - 0.06
    high = np.max([s.box()[1] for s in shapes], axis=0) + 0.06
    count = np.ceil((high - low) / step).astype(int)
    axes = [low[i] + np.arange(count[i], dtype=np.float32) * step for i in range(3)]
    solid = np.full(count, FAR, dtype=np.float32)

    def patch(shape, margin):
        a, b = shape.box()
        i0 = np.clip(((a - margin - low) / step).astype(int), 0, count)
        i1 = np.clip(((b + margin - low) / step).astype(int) + 2, 0, count)
        window = tuple(slice(x, y) for x, y in zip(i0, i1))
        grid = np.stack(np.meshgrid(*[axes[i][window[i]] for i in range(3)], indexing='ij'), axis=-1)
        return window, shape.distance(grid)

    for s in shapes:
        window, d = patch(s, 0.09 + s.blend)
        solid[window] = melt(solid[window], d, s.blend)
    for h in holes:
        window, d = patch(h, 0.05)
        solid[window] = -melt(-solid[window], d, h.blend)
    if wrinkle is not None:
        near = np.abs(solid) < 0.05
        where = np.argwhere(near)
        solid[near] += wrinkle(low + where.astype(np.float32) * step)
    import openvdb
    grid = openvdb.FloatGrid(FAR)
    grid.copyFromArray(solid)
    points, quads = grid.convertToQuads(isovalue=0.0)
    points = low + points.astype(np.float32) * step

    def sample(p):
        q = np.clip((p - low) / step, 0, np.array(count) - 1.001)
        i = q.astype(int)
        f = q - i
        value = np.zeros(len(p), dtype=np.float32)
        for corner in range(8):
            o = np.array([corner >> 2 & 1, corner >> 1 & 1, corner & 1])
            j = i + o
            value += np.prod(np.where(o, f, 1 - f), axis=-1) * solid[j[:, 0], j[:, 1], j[:, 2]]
        return value

    e = step * 1.2
    normals = unit(np.stack([sample(points + e * a) - sample(points - e * a) for a in np.eye(3, dtype=np.float32)], axis=-1))
    cavity = np.clip(sum(sample(points + normals * h) / h for h in (0.02, 0.045, 0.08)) / 3, 0, 1)
    return Skin(points, quads, normals, cavity, share(shapes, points, 'skin', soften * 0.5), share(shapes, points, 'bone', soften * 1.6))


def share(shapes, points, key, soften):
    nearest = {}
    for s in shapes:
        d = s.distance(points)
        name = getattr(s, key)
        nearest[name] = np.minimum(nearest[name], d) if name in nearest else d
    least = np.min(list(nearest.values()), axis=0)
    raw = {name: np.exp(-(d - least) / soften) for name, d in nearest.items()}
    total = sum(raw.values())
    return {name: w / total for name, w in raw.items()}
