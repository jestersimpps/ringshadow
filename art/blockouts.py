"""Plain grey block models seen through the game's own camera. The painter paints over them, so walls and roofs keep the right proportions."""
import math
import pathlib

import numpy as np
from PIL import Image

PITCH = 0.96
SIN, COS = math.sin(PITCH), math.cos(PITCH)
SUN = np.array([-0.55, 0.72, 0.42]) / np.linalg.norm([-0.55, 0.72, 0.42])
BACK = (36, 38, 50)


def box(x, z, wide, deep, high, base=0.0, turn=0.0):
    w, d = wide / 2, deep / 2
    low = [(-w, base, -d), (w, base, -d), (w, base, d), (-w, base, d)]
    return hull(low, [(px, base + high, pz) for px, _, pz in low], x, z, turn)


def drum(x, z, radius, high, base=0.0, top=None, sides=28):
    ring = [(math.cos(a), math.sin(a)) for a in np.linspace(0, 2 * math.pi, sides, endpoint=False)]
    top = radius if top is None else top
    return hull([(c * radius, base, s * radius) for c, s in ring], [(c * top, base + high, s * top) for c, s in ring], x, z, 0)


def dome(x, z, radius, high, base=0.0, steps=6):
    faces = []
    for i in range(steps):
        a, b = (i / steps * math.pi / 2, (i + 1) / steps * math.pi / 2)
        faces += drum(x, z, radius * math.cos(a), high * (math.sin(b) - math.sin(a)), base + high * math.sin(a), max(0.01, radius * math.cos(b)))
    return faces


def gable(x, z, wide, deep, high, base=0.0, turn=0.0):
    w, d = wide / 2, deep / 2
    points = [(-w, base, -d), (w, base, -d), (w, base, d), (-w, base, d), (-w, base + high, 0), (w, base + high, 0)]
    placed = moved(points, x, z, turn)
    return [[placed[i] for i in face] for face in ((3, 2, 5, 4), (1, 0, 4, 5), (0, 3, 4), (2, 1, 5))]


def prism(plan, high, base=0.0, flare=1.0, lean=0.0, x=0.0, z=0.0, turn=0.0):
    """Raises a ground plan; the top may be wider and shifted, like a ship's bow."""
    return hull([(px, base, pz) for px, pz in plan], [(px * flare + lean, base + high, pz * flare) for px, pz in plan], x, z, turn)


def hull(low, high, x, z, turn):
    n = len(low)
    a, b = moved(low, x, z, turn), moved(high, x, z, turn)
    return [b[::-1]] + [[a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]] for i in range(n)]


def moved(points, x, z, turn):
    c, s = math.cos(turn), math.sin(turn)
    return [np.array([px * c - pz * s + x, py, px * s + pz * c + z]) for px, py, pz in points]


def view(faces, yaw):
    return [np.array(moved([tuple(p) for p in face], 0, 0, yaw)) for face in faces]


def draw(canvas, depth, faces, cx, cy, scale, yaw):
    faces = view(faces, yaw)
    flat = np.concatenate(faces)
    xs, ys = flat[:, 0], flat[:, 2] * SIN - flat[:, 1] * COS
    ox, oy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    for face in faces:
        normal = np.cross(face[1] - face[0], face[2] - face[0])
        normal = normal / max(1e-9, np.linalg.norm(normal))
        if normal[1] * SIN + normal[2] * COS < 0:
            normal = -normal
        tone = 70 + 150 * max(0.0, float(normal @ SUN))
        for i in range(1, len(face) - 1):
            triangle(canvas, depth, [face[0], face[i], face[i + 1]], cx - ox * scale, cy - oy * scale, scale, tone)


def triangle(canvas, depth, corners, cx, cy, scale, tone):
    p = [(cx + c[0] * scale, cy + (c[2] * SIN - c[1] * COS) * scale, c[1] * SIN + c[2] * COS) for c in corners]
    x0, x1 = max(0, int(min(q[0] for q in p))), min(canvas.shape[1] - 1, int(max(q[0] for q in p)) + 1)
    y0, y1 = max(0, int(min(q[1] for q in p))), min(canvas.shape[0] - 1, int(max(q[1] for q in p)) + 1)
    area = (p[1][1] - p[2][1]) * (p[0][0] - p[2][0]) + (p[2][0] - p[1][0]) * (p[0][1] - p[2][1])
    if abs(area) < 1e-6 or x1 <= x0 or y1 <= y0:
        return
    y, x = np.mgrid[y0:y1 + 1, x0:x1 + 1]
    u = ((p[1][1] - p[2][1]) * (x - p[2][0]) + (p[2][0] - p[1][0]) * (y - p[2][1])) / area
    v = ((p[2][1] - p[0][1]) * (x - p[2][0]) + (p[0][0] - p[2][0]) * (y - p[2][1])) / area
    inside = (u >= -0.002) & (v >= -0.002) & (u + v <= 1.002)
    z = u * p[0][2] + v * p[1][2] + (1 - u - v) * p[2][2]
    near = depth[y0:y1 + 1, x0:x1 + 1]
    seen = inside & (z > near + 1e-4)
    near[seen] = z[seen]
    canvas[y0:y1 + 1, x0:x1 + 1][seen] = (tone * 0.94, tone * 0.97, tone)


def sheet(models, columns, rows, size, path, yaw=0.6, fill=0.8):
    """Lays the models out in the same grid the painter has to use."""
    wide, tall = size
    canvas = np.zeros((tall, wide, 3), np.float32) + BACK
    depth = np.full((tall, wide), -1e9)
    cell_w, cell_h = wide / columns, tall / rows
    for i, faces in enumerate(models):
        flat = np.concatenate(view(faces, yaw))
        span_x = np.ptp(flat[:, 0])
        span_y = np.ptp(flat[:, 2] * SIN - flat[:, 1] * COS)
        scale = min(cell_w * fill / span_x, cell_h * fill / span_y)
        draw(canvas, depth, faces, (i % columns + 0.5) * cell_w, (i // columns + 0.5) * cell_h, scale, yaw)
    Image.fromarray(canvas.clip(0, 255).astype(np.uint8)).save(pathlib.Path(path))
