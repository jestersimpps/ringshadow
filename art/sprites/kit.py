"""Hard-edged building blocks for machines: plates, drums, rails and rags, with worn edges and grime painted per vertex."""
from dataclasses import dataclass, field

import numpy as np

from flesh import Noise, unit, vec
from rig import move

noise = Noise(41)
GRAIN = 0.045
PAINT = {
    'hull': vec(0.50, 0.42, 0.31), 'rust': vec(0.27, 0.085, 0.032), 'iron': vec(0.105, 0.088, 0.078), 'soot': vec(0.024, 0.021, 0.022), 'team': vec(0.60, 0.60, 0.60),
    'wood': vec(0.20, 0.115, 0.06), 'rag': vec(0.42, 0.30, 0.17), 'lens': vec(0.03, 0.46, 0.62), 'lamp': vec(1.0, 0.50, 0.10), 'brass': vec(0.42, 0.24, 0.07),
    'ore': vec(0.17, 0.215, 0.29), 'rubber': vec(0.036, 0.030, 0.028), 'glass': vec(0.055, 0.075, 0.085), 'ember': vec(1.0, 0.27, 0.03), 'flame': vec(0.25, 0.55, 1.0),
}
LIT = ('lens', 'lamp', 'ember', 'flame')
GLOSS = {'hull': 0.5, 'rust': 0.65, 'iron': 0.36, 'soot': 0.5, 'team': 0.45, 'wood': 0.8, 'rag': 0.9, 'lens': 0.12, 'lamp': 0.2, 'brass': 0.3, 'ore': 0.42, 'rubber': 0.85, 'glass': 0.08, 'ember': 0.2, 'flame': 0.2}
WORN = {'hull': 0.7, 'rust': 0.6, 'iron': 1.0, 'soot': 0.4, 'team': 0.8, 'wood': 0.3, 'brass': 0.9}


@dataclass
class Part:
    points: np.ndarray
    quads: np.ndarray
    look: tuple
    bone: str


def face_grid(corner, u, v):
    nu, nv = (max(2, min(24, int(np.linalg.norm(a) / GRAIN) + 2)) for a in (u, v))
    s, t = (a.reshape(-1) for a in np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'))
    points = corner + s[:, None] * u + t[:, None] * v
    rim = np.minimum(np.minimum(s, 1 - s) * np.linalg.norm(u), np.minimum(t, 1 - t) * np.linalg.norm(v))
    i, j = (a.reshape(-1) for a in np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'))
    at = i * nv + j
    return points, np.stack([at, at + nv, at + nv + 1, at + 1], axis=1), rim


def coat(points, rim, kind, shift, lift=0.0):
    p = points + shift
    mottle = np.clip(noise.layers(p, 6, 3), -1, 1)
    streak = np.clip(noise.layers(p * vec(1, 1, 0.16), 13, 2), 0, 1)
    color = PAINT[kind] * (1 + 0.26 * mottle)[:, None] * (1 - 0.45 * streak * (kind in WORN))[:, None]
    metal = WORN.get(kind, 0.0)
    chips = np.clip(noise.layers(p + 5, 21, 2) * 2.2 - 1.05, 0, 1) * metal * (kind not in ('iron', 'soot'))
    color = color * (1 - chips[:, None]) + chips[:, None] * vec(0.15, 0.06, 0.028)
    edge = np.exp(-(rim / 0.013) ** 2) * metal * np.clip(0.75 + mottle, 0.2, 1)
    color = color + edge[:, None] * vec(0.22, 0.185, 0.15)
    dust = np.clip(1 - (points[:, 2] + lift) / 0.55, 0, 1) * 0.42 * (kind not in LIT)
    color = color * (1 - dust[:, None]) + dust[:, None] * vec(0.33, 0.22, 0.13)
    glow = np.full(len(points), float(kind in LIT), dtype=np.float32)
    team = np.clip((kind == 'team') * (1.08 - chips * 0.9 - edge * 0.35 - dust * 0.6), 0, 1).astype(np.float32)
    return np.clip(color, 0, 1).astype(np.float32), np.clip(GLOSS[kind] + 0.1 * mottle, 0.08, 1).astype(np.float32), team, glow


@dataclass
class Kit:
    """lift is how high above the ground the parts will end up, for the dust on them."""
    parts: list = field(default_factory=list)
    count: int = 0
    lift: float = 0.0

    def add(self, faces, kind, bone):
        points, quads, rims, start = [], [], [], 0
        for p, q, r in faces:
            points.append(p)
            quads.append(q + start)
            rims.append(r)
            start += len(p)
        points = np.concatenate(points).astype(np.float32)
        self.count += 1
        self.parts.append(Part(points, np.concatenate(quads), coat(points, np.concatenate(rims), kind, vec(self.count * 0.37 % 5, self.count * 0.61 % 5, 0), self.lift), bone))

    def box(self, centre, half, kind, bone, turn=None, taper=(1.0, 1.0), shear=0.0):
        """taper shrinks the top in x and y, shear slides the top along x."""
        hx, hy, hz = half
        turn = np.eye(3) if turn is None else turn
        low = [np.array([x * hx, y * hy, -hz]) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        top = [np.array([x * hx * taper[0] + shear, y * hy * taper[1], hz]) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        c = np.array([turn @ p + np.asarray(centre, dtype=float) for p in low + top])
        faces = [self.patch(c[0], c[1], c[5], c[4]), self.patch(c[1], c[2], c[6], c[5]), self.patch(c[2], c[3], c[7], c[6]), self.patch(c[3], c[0], c[4], c[7]), self.patch(c[4], c[5], c[6], c[7]), self.patch(c[3], c[2], c[1], c[0])]
        self.add(faces, kind, bone)

    @staticmethod
    def patch(a, b, c, d):
        points, quads, rim = face_grid(np.zeros(3), np.array([np.linalg.norm(b - a), 0, 0]), np.array([0, max(np.linalg.norm(d - a), 1e-4), 0]))
        s, t = points[:, 0:1] / max(np.linalg.norm(b - a), 1e-6), points[:, 1:2] / max(np.linalg.norm(d - a), 1e-4)
        return a * (1 - s) * (1 - t) + b * s * (1 - t) + c * s * t + d * (1 - s) * t, quads, rim

    def drum(self, a, b, ra, rb, kind, bone, sides=18, cap=None):
        a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
        axis = unit(b - a)
        side = unit(np.cross(axis, vec(0.13, 0.31, 0.94) if abs(axis[2]) < 0.9 else vec(1, 0.1, 0)))
        lift = np.cross(axis, side)
        long = np.linalg.norm(b - a)
        rows = max(2, min(20, int(long / GRAIN) + 2))
        angles = np.arange(sides) / sides * 2 * np.pi
        ring = np.cos(angles)[:, None] * side + np.sin(angles)[:, None] * lift
        t = np.linspace(0, 1, rows)
        body = (a + axis * long * t[:, None])[:, None] + ring[None] * (ra + (rb - ra) * t)[:, None, None]
        i, j = (g.reshape(-1) for g in np.meshgrid(np.arange(rows - 1), np.arange(sides), indexing='ij'))
        quads = np.stack([i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j], axis=1)
        self.add([(body.reshape(-1, 3), quads, np.repeat(np.minimum(t, 1 - t) * long, sides))], kind, bone)
        for spot, r, flip in ((a, ra, True), (b, rb, False)):
            if r > 0.012:
                rim = spot + ring * r
                disc = np.concatenate([spot + ring * r * 0.5, rim])
                k = np.arange(sides)
                belt = np.stack([k, (k + 1) % sides, (k + 1) % sides + sides, k + sides], axis=1)
                centre = np.stack([k[:sides // 2], sides - 1 - k[:sides // 2], sides - 2 - k[:sides // 2], k[:sides // 2] + 1], axis=1)[:sides // 2 - 1]
                faces = np.concatenate([belt, centre])
                self.add([(disc, faces[:, ::-1] if flip else faces, np.concatenate([np.full(sides, r * 0.5), np.zeros(sides)]))], cap or kind, bone)

    def rock(self, centre, size, seed, kind, bone, rows=13, sides=20):
        """A boulder with flat broken faces."""
        rng = np.random.default_rng(seed)
        planes = unit(rng.normal(size=(15, 3)))
        depth = rng.uniform(0.74, 1.0, 15)
        a, b = np.meshgrid(np.linspace(0.02, np.pi - 0.02, rows), np.arange(sides) / sides * 2 * np.pi, indexing='ij')
        ways = np.stack([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)], axis=-1).reshape(-1, 3)
        reach = np.min(depth / np.maximum(ways @ planes.T, 0.05), axis=1).clip(0, 1.25)
        i, j = (g.reshape(-1) for g in np.meshgrid(np.arange(rows - 1), np.arange(sides), indexing='ij'))
        quads = np.stack([i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides], axis=1)
        self.add([(np.asarray(centre) + ways * reach[:, None] * np.asarray(size), quads, np.full(len(ways), 1.0))], kind, bone)

    def rail(self, points, kind, bone, radius=0.012, sides=6):
        for a, b in zip(points, points[1:]):
            self.drum(a, b, radius, radius, kind, bone, sides)

    def fence(self, path, z, bone, tall=0.17, gap=0.22):
        """A railing along a path of (x, y) corners."""
        for (x0, y0), (x1, y1) in zip(path, path[1:]):
            count = max(1, round(np.hypot(x1 - x0, y1 - y0) / gap))
            for h in (tall, tall * 0.55):
                self.rail([vec(x0, y0, z + h), vec(x1, y1, z + h)], 'iron', bone, 0.011)
            for k in range(count + 1):
                x, y = x0 + (x1 - x0) * k / count, y0 + (y1 - y0) * k / count
                self.rail([vec(x, y, z), vec(x, y, z + tall)], 'iron', bone, 0.012)

    def ladder(self, foot, top, across, bone, rungs=8):
        foot, top, across = (np.asarray(v, dtype=float) for v in (foot, top, across))
        for side in (-1, 1):
            self.rail([foot + across * side, top + across * side], 'iron', bone, 0.014)
        for k in range(rungs):
            at = foot + (top - foot) * (k + 0.5) / rungs
            self.rail([at - across, at + across], 'iron', bone, 0.011)

    def patches(self, corner, u, v, out, bone, seed, count, kinds=('hull', 'rust', 'team', 'iron')):
        """Bolts odd scrap plates onto a wall."""
        r = np.random.default_rng(seed)
        corner, u, v = (np.asarray(a, dtype=float) for a in (corner, u, v))
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        turn = np.stack([u / lu, v / lv, np.cross(u / lu, v / lv)], axis=1)
        for _ in range(count):
            w, h = r.uniform(0.07, 0.20), r.uniform(0.06, 0.16)
            s, t = r.uniform(w / lu, 1 - w / lu) if w * 2 < lu else 0.5, r.uniform(h / lv, 1 - h / lv) if h * 2 < lv else 0.5
            tilt = r.normal(0, 0.05)
            spin = np.array([[np.cos(tilt), -np.sin(tilt), 0], [np.sin(tilt), np.cos(tilt), 0], [0, 0, 1]])
            self.box(corner + u * s + v * t + turn[:, 2] * out, (min(w, lu / 2), min(h, lv / 2), 0.012 + r.uniform(0, 0.012)), r.choice(kinds), bone, turn @ spin)

    def merged(self):
        bones = sorted({p.bone for p in self.parts})
        out = []
        for bone in bones:
            mine = [p for p in self.parts if p.bone == bone]
            starts = np.cumsum([0] + [len(p.points) for p in mine[:-1]])
            out.append(Part(np.concatenate([p.points for p in mine]), np.concatenate([p.quads + s for p, s in zip(mine, starts)]), tuple(np.concatenate([p.look[i] for p in mine]) for i in range(4)), bone))
        return out


def place(parts, bones):
    return [(move(bones[part.bone], part.points).astype(np.float32), part.quads, part.look) for part in parts]


def awning(corners, sag, kind='rag', seed=0, across=22, along=16, tears=0.0):
    """Cloth hung between four corners, drooping in the middle."""
    a, b, c, d = (np.asarray(p, dtype=float) for p in corners)
    s, t = (g.reshape(-1, 1) for g in np.meshgrid(np.linspace(0, 1, across), np.linspace(0, 1, along), indexing='ij'))
    points = a * (1 - s) * (1 - t) + b * s * (1 - t) + c * s * t + d * (1 - s) * t
    fold = np.sin(s * 19 + seed) * 0.018 * t + np.sin(t * 13 + seed * 2) * 0.012
    points[:, 2:] -= sag * 4 * s * (1 - s) * (0.35 + 0.65 * t) + fold + tears * np.abs(np.sin(s * 23 + seed)) * t ** 6
    quads = np.array([[i * along + j, (i + 1) * along + j, (i + 1) * along + j + 1, i * along + j + 1] for i in range(across - 1) for j in range(along - 1)])
    color, gloss, _, glow = coat(points.astype(np.float32), np.full(len(points), 1.0), kind, vec(seed, seed * 0.7, 0))
    shade = 0.80 + 0.20 * np.cos(s[:, 0] * 19 + seed)
    band = ((t[:, 0] > 0.70) & (t[:, 0] < 0.88)).astype(np.float32) if kind == 'rag' else np.ones(len(points), dtype=np.float32)
    return points.astype(np.float32), quads, (color * shade[:, None] * (1 - band[:, None] * 0.0), gloss, band * 0.92, glow)
