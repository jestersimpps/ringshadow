"""Hunter craft: ceramic shards, gold rings, jade light and feathers. Each piece is (points, quads, look) in its own space, placed by a matrix."""
import numpy as np

from flesh import Noise, unit, vec
from rig import move

noise = Noise(67)
CERAMIC, GOLD, JADE = vec(0.74, 0.64, 0.55), vec(0.60, 0.29, 0.07), vec(0.10, 0.95, 0.62)
DARK, GLASS, CLAW = vec(0.060, 0.034, 0.048), vec(0.10, 0.13, 0.20), vec(0.70, 0.24, 0.05)
STONE = vec(0.16, 0.19, 0.24)


def surface(points, tint, gloss, team=0.0, glow=0.0, rough=0.16):
    count = len(points)
    tint = np.broadcast_to(np.asarray(tint, dtype=float), (count, 3)) * (1 + rough * np.clip(noise.layers(points.astype(np.float32), 9, 3), -1, 1))[:, None]
    return np.clip(tint, 0, 1).astype(np.float32), *(np.broadcast_to(np.asarray(v, dtype=np.float32), count).copy() for v in (gloss, team, glow))


def hard(points, quads):
    """Gives every face its own corners, so edges stay crisp."""
    return points[quads].reshape(-1, 3), np.arange(quads.size).reshape(-1, 4)


def loft(curve, wide, thick, across):
    """A blade along a curve: diamond in section, `across` is the direction of its width."""
    curve, across = np.asarray(curve, dtype=float), unit(np.asarray(across, dtype=float))
    ahead = unit(np.gradient(curve, axis=0))
    side = unit(across - ahead * (ahead @ across)[:, None])
    lift = np.cross(ahead, side)
    w, h = (np.broadcast_to(np.asarray(v, dtype=float), len(curve))[:, None] for v in (wide, thick))
    ring = np.stack([curve + side * w, curve + side * w * 0.45 + lift * h, curve - side * w * 0.45 + lift * h, curve - side * w, curve - side * w * 0.45 - lift * h, curve + side * w * 0.45 - lift * h], axis=1)
    n, s = len(curve), 6
    quads = np.array([[k * s + i, k * s + (i + 1) % s, (k + 1) * s + (i + 1) % s, (k + 1) * s + i] for k in range(n - 1) for i in range(s)] + [[0, 3, 2, 1], [0, 5, 4, 3]] + [[(n - 1) * s + i for i in f] for f in ((0, 1, 2, 3), (0, 3, 4, 5))])
    faces = np.tile(np.arange(s), n - 1).tolist() + [6] * 4
    return ring.reshape(-1, 3), quads, np.array(faces)


def bow(a, b, sag, links=9):
    """A curve from a to b that bulges by the vector sag."""
    t = np.linspace(0, 1, links)[:, None]
    return np.asarray(a, dtype=float) * (1 - t) + np.asarray(b, dtype=float) * t + np.asarray(sag, dtype=float) * 4 * t * (1 - t)


def leaf(links, tip=1.0, root=0.35, belly=0.38):
    t = np.linspace(0, 1, links)
    grow = np.where(t < belly, root + (1 - root) * np.sin(np.clip(t / belly, 0, 1) * np.pi / 2), np.cos(np.clip((t - belly) / (1 - belly), 0, 1) * np.pi / 2) ** tip)
    return np.maximum(grow, 0.03)


def shard(curve, wide, thick, across, kind='ceramic', team=0.0):
    points, quads, faces = loft(curve, wide, thick, across)
    if kind == 'ceramic':
        return edged(points, quads, faces, team)
    corners, quads = hard(points, quads)
    face = np.repeat(faces, 4)
    if kind == 'jade':
        return corners, quads, surface(corners, JADE * (0.75 + 0.25 * (face % 3 == 1))[:, None], 0.12, 0.0, 0.85, 0.08)
    if kind == 'glass':
        return corners, quads, surface(corners, GLASS, 0.10, 0.0, 0.0, 0.3)
    if kind == 'team':
        return corners, quads, surface(corners, vec(0.6, 0.6, 0.6), 0.4, 0.95)
    return corners, quads, surface(corners, GOLD, 0.24)


def edged(points, quads, faces, team):
    """Ceramic with a gold rim: every face is split so its outer strip can be gilded."""
    c = points[quads]
    outer = {0: (0, 3), 2: (1, 2), 3: (0, 3), 5: (1, 2)}
    out, gilt = [], []
    for q, face in zip(c, faces):
        if face not in outer:
            out.append(q)
            gilt.append(0.0)
            continue
        a, b = (q[0], q[1]), (q[3], q[2])
        k = 0.42 if outer[face] == (0, 3) else 0.58
        mid0, mid1 = a[0] * (1 - k) + a[1] * k, b[0] * (1 - k) + b[1] * k
        first = outer[face] == (0, 3)
        out += [np.stack([a[0], mid0, mid1, b[0]]), np.stack([mid0, a[1], b[1], mid1])]
        gilt += [1.0, 0.0] if first else [0.0, 1.0]
    corners = np.concatenate(out)
    gold = np.repeat(gilt, 4)
    veins = np.exp(-(noise.layers(corners.astype(np.float32) + 3, 5, 1) / 0.05) ** 2)
    gold = np.clip(gold + 0.7 * veins, 0, 1)[:, None]
    return corners, np.arange(len(corners)).reshape(-1, 4), surface(corners, CERAMIC * (1 - gold) + GOLD * gold, 0.28, team)


def ring(radius, wide, thick, kind='gold', gaps=0, share=0.86, sides=48):
    """A band around the x axis, whole or broken into floating pieces."""
    pieces = max(1, gaps)
    span = 2 * np.pi / pieces * (share if gaps else 1.0)
    links = max(4, sides // pieces + 1)
    x = np.array([1.0, 0, 0])
    parts = []
    for k in range(pieces):
        a = k * 2 * np.pi / pieces + np.linspace(0, span, links)
        way = np.stack([np.zeros(links), np.cos(a), np.sin(a)], axis=1)
        band = np.stack([way * (radius + thick) - x * wide, way * (radius + thick) + x * wide, way * (radius - thick) + x * wide, way * (radius - thick) - x * wide], axis=1).reshape(-1, 3)
        quads = [[j * 4 + i, j * 4 + (i + 1) % 4, (j + 1) * 4 + (i + 1) % 4, (j + 1) * 4 + i] for j in range(links - 1) for i in range(4)] + [[0, 3, 2, 1], [(links - 1) * 4 + i for i in range(4)]]
        parts.append((band, np.array(quads)))
    points, quads = stack(parts)
    corners, quads = hard(points, quads)
    if kind == 'jade':
        return corners, quads, surface(corners, JADE, 0.1, 0.0, 1.0, 0.05)
    if kind == 'team':
        return corners, quads, surface(corners, vec(0.6, 0.6, 0.6), 0.35, 0.95)
    return corners, quads, surface(corners, CERAMIC if kind == 'ceramic' else GOLD, 0.25)


def stack(parts):
    starts = np.cumsum([0] + [len(p[0]) for p in parts[:-1]])
    return np.concatenate([p[0] for p in parts]), np.concatenate([p[1] + s for p, s in zip(parts, starts)])


def orb(radius, tint=JADE, gloss=0.1, glow=1.0, sides=18, bands=11, swirl=0.0, team=0.0):
    a, b = np.meshgrid(np.linspace(0.03, np.pi - 0.03, bands), np.arange(sides) / sides * 2 * np.pi, indexing='ij')
    points = np.stack([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)], axis=-1).reshape(-1, 3) * radius
    quads = np.array([[i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides] for i in range(bands - 1) for j in range(sides)])
    tint = np.broadcast_to(np.asarray(tint, dtype=float), (len(points), 3))
    if swirl:
        arms = np.clip(np.sin(3 * b + 7 * a).reshape(-1), 0, 1) ** 2
        tint = tint * 0.15 + arms[:, None] * vec(0.95, 0.50, 0.75) * swirl
    return points, quads, surface(points, tint, gloss, team, glow, 0.05)


def rock(radius, seed, tint=STONE):
    points, quads, _ = orb(1.0, sides=8, bands=6)
    rng = np.random.default_rng(seed)
    points = points * radius * rng.uniform(0.72, 1.12, len(points))[:, None]
    corners, quads = hard(points, quads)
    glint = np.repeat(rng.uniform(0.6, 1.7, len(quads)), 4)
    return corners, quads, surface(corners, tint * glint[:, None], 0.28)


def hexagon(radius, thick):
    """A six-sided tile facing x, with a raised jewel."""
    a = np.arange(6) / 6 * 2 * np.pi + np.pi / 6
    rim = np.stack([np.zeros(6), np.cos(a), np.sin(a)], axis=1) * radius
    out = np.array([thick, 0, 0])
    points = np.concatenate([rim - out, rim + out * 0.4, rim * 0.80 + out, rim * 0.30 + out, rim * 0.26 + out * 1.6])
    quads = [[r * 6 + i, r * 6 + (i + 1) % 6, (r + 1) * 6 + (i + 1) % 6, (r + 1) * 6 + i] for r in range(4) for i in range(6)] + [[24, 25, 26, 27], [24, 27, 28, 29], [3, 2, 1, 0], [5, 4, 3, 0]]
    corners, quads = hard(points, np.array(quads))
    band = np.repeat(np.array([0] * 6 + [1] * 6 + [2] * 6 + [3] * 6 + [3, 3, 0, 0]), 4)
    tint = np.where((band == 1)[:, None], GOLD, np.where((band == 3)[:, None], JADE, CERAMIC))
    return corners, quads, surface(corners, tint, 0.28, 0.0, (band == 3) * 0.9)


def feather(root, way, face, long, wide, curl=0.0, team=0.95, links=8, tone=1.0):
    """A soft leaf with a dark quill, growing from root towards way, its flat side facing `face`."""
    way = unit(np.asarray(way, dtype=float))
    face = unit(np.asarray(face, dtype=float) - way * (way @ np.asarray(face, dtype=float)))
    side = np.cross(face, way)
    t = np.linspace(0, 1, links)
    spine = np.asarray(root, dtype=float) + way * (t * long)[:, None] + face * (curl * long * t ** 2)[:, None]
    w = leaf(links, 0.8, 0.30, 0.45)[:, None] * wide
    rows = np.stack([spine - side * w - face * w * 0.22, spine - side * w * 0.5, spine + face * w * 0.12, spine + side * w * 0.5, spine + side * w - face * w * 0.22], axis=1)
    quads = np.array([[k * 5 + i, k * 5 + i + 1, (k + 1) * 5 + i + 1, (k + 1) * 5 + i] for k in range(links - 1) for i in range(4)])
    value = np.tile(np.array([0.24, 0.58, 0.10, 0.70, 0.32]), links) * np.repeat(0.40 + 0.72 * t, 5) * tone
    points = rows.reshape(-1, 3)
    return points, quads, (np.repeat(value[:, None], 3, axis=1).astype(np.float32), np.full(len(points), 0.55, np.float32), np.full(len(points), team, np.float32), np.zeros(len(points), np.float32))


def put(piece, *turns):
    """Moves a piece by one or more matrices, last one first."""
    points = piece[0]
    for m in reversed(turns):
        points = move(m, points)
    return points.astype(np.float32), piece[1], piece[2]


def merge(pieces):
    points, quads = stack(pieces)
    return points.astype(np.float32), quads, tuple(np.concatenate([p[2][i] for p in pieces]) for i in range(4))
