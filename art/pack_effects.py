"""Draws the battlefield effects (shots, sparks, gore, explosions, smoke, flames, scorch marks, scrap) and packs them like a unit."""
import json
import pathlib
import sys

import numpy as np
from scipy import ndimage

from pack_sprites import Pages, bleed, row

PX = 104
SQUASH = 0.8192
rng = np.random.default_rng(12)


def grid(wide, tall):
    y, x = np.mgrid[0:round(tall * PX), 0:round(wide * PX)] / PX
    return x - wide / 2, tall / 2 - y


def cloud(shape, scale, seed):
    r = np.random.default_rng(seed)
    total = sum(ndimage.zoom(r.random((int(scale * 2 ** k) + 3,) * 2), [n / (int(scale * 2 ** k) + 3) for n in shape], order=1, grid_mode=True, mode='nearest')[:shape[0], :shape[1]] / 2 ** k for k in range(4))
    return (total - total.min()) / (total.max() - total.min())


def blobs(x, y, spots):
    total = np.zeros_like(x)
    for bx, by, r, stretch, a in spots:
        dx, dy = (x - bx) * np.cos(a) + (y - by) * np.sin(a), (y - by) * np.cos(a) - (x - bx) * np.sin(a)
        total = np.maximum(total, 1 - np.hypot(dx / stretch, dy) / r)
    return np.clip(total * 5, 0, 1)


def flash():
    for k in range(4):
        x, y = grid(1.3, 0.9)
        u = x + 0.5
        t = k / 3
        cone = np.clip(1 - np.abs(y) / (0.05 + u * 0.26 * (1 - t * 0.5) + 1e-3), 0, 1) * np.clip(1 - u / (0.95 - 0.4 * t), 0, 1) * (u > 0)
        core = np.clip(1 - np.hypot(u - 0.05, y) / (0.26 - 0.14 * t), 0, 1)
        heat = np.clip((cone ** 1.3 * (0.5 + cloud(x.shape, 7, k)) + core * 1.3) * (1 - t * 0.45), 0, 1)
        yield np.dstack([heat ** 2.2, heat ** 0.95, heat ** 0.55]), heat


def tracer():
    x, y = grid(0.9, 0.14)
    heat = np.clip(1 - np.abs(y) / 0.035, 0, 1) * np.clip((x + 0.45) / 0.8, 0, 1) ** 1.4 * np.clip((0.45 - x) / 0.05, 0, 1)
    yield np.dstack([heat ** 1.4, heat ** 0.7, heat ** 0.45]), heat


def spark():
    ways = [(a, 0.5 + 0.5 * rng.random()) for a in rng.uniform(0, 6.28, 9)]
    for k in range(5):
        x, y = grid(0.8, 0.8)
        t = (k + 0.6) / 5
        heat = np.clip(1 - np.hypot(x, y) / (0.17 * (1 - t) + 0.02), 0, 1)
        for a, far in ways:
            cx, cy = np.cos(a) * far * t * 0.36, np.sin(a) * far * t * 0.36
            dx, dy = (x - cx) * np.cos(a) + (y - cy) * np.sin(a), (y - cy) * np.cos(a) - (x - cx) * np.sin(a)
            heat = np.maximum(heat, np.clip(1 - np.hypot(dx / 5, dy) / 0.020, 0, 1) * (1 - t * 0.6))
        yield np.dstack([heat ** 0.5, heat ** 0.9, heat ** 1.8]), heat


def gore():
    drops = [(a, 0.35 + 0.65 * rng.random(), 0.018 + 0.035 * rng.random() ** 2, 0.5 + 0.7 * rng.random()) for a in rng.uniform(0, 6.28, 34)]
    for k in range(8):
        x, y = grid(1.7, 1.5)
        t = (k + 0.7) / 8
        spots = [(np.cos(a) * far * t * 0.75, np.sin(a) * far * t * 0.42 + rise * (t - t * t * 1.35) * 0.95, r * (1.35 - t * 0.7), 1.9 - t, a) for a, far, r, rise in drops]
        solid = blobs(x, y, spots)
        burst = np.clip((1 - np.hypot(x, y * 1.2) / (0.10 + 0.42 * t)) * 2.5, 0, 1) * (cloud(x.shape, 9, 40 + k) > 0.30 + t * 0.55)
        solid = np.maximum(solid, burst) * np.clip((1 - t) * 4, 0, 1)
        yield wet(solid, 60 + k), solid * 0.95


def stain():
    for k in range(4):
        x, y = grid(1.9, 1.15)
        r = np.random.default_rng(70 + k)
        spots = [(r.normal(0, 0.27), r.normal(0, 0.15), 0.05 + 0.17 * r.random() ** 2, 1.5, 0) for _ in range(26)]
        solid = np.clip(blobs(x, y, spots) * (1.25 - 0.8 * cloud(x.shape, 11, 80 + k)), 0, 1)
        yield wet(solid, 90 + k, 3.0), solid * 0.85


def dust():
    for k in range(8):
        x, y = grid(1.0, 0.8)
        t = k / 7
        puff = np.clip(1 - np.hypot(x, (y + 0.08 - 0.10 * t) * 1.35) / (0.15 + 0.30 * t), 0, 1)
        solid = np.clip(puff * 1.7 * (0.35 + cloud(x.shape, 6, 100 + k)) - 0.12, 0, 1) * (1 - t) ** 1.1 * 0.8
        yield np.dstack([0.55 + 0.45 * cloud(x.shape, 6, 120 + k)] * 3), solid


def ember(heat):
    return np.dstack([np.clip(heat * 1.9, 0, 1), np.clip(heat * 1.25 - 0.16, 0, 1), np.clip(heat * 1.1 - 0.52, 0, 1)])


def boom():
    lobes = [(a, 0.35 + 0.65 * rng.random(), 0.22 + 0.22 * rng.random()) for a in rng.uniform(0, 6.28, 15)]
    for k in range(12):
        x, y = grid(2.6, 2.4)
        t = (k + 0.5) / 12
        grow, rise = 1 - (1 - t) ** 2.6, 0.55 * t ** 1.3
        body = np.zeros_like(x)
        for a, far, r in lobes:
            cx, cy = np.cos(a) * far * grow * 0.72, np.sin(a) * far * grow * 0.46 + rise - 0.35
            body = np.maximum(body, 1 - np.hypot(x - cx, y - cy) / (r * (0.55 + 0.95 * grow)))
        turbulence = cloud(x.shape, 9, 200 + k // 2) * 0.55 + cloud(x.shape, 21, 230 + k // 2) * 0.45
        dense = np.clip(body, 0, 1) ** 0.6 + turbulence * 0.75 - 0.42 - 0.62 * t ** 1.6
        solid = np.clip(dense * 3.4, 0, 1) * np.clip((1 - t) * 3.2, 0, 1) * np.clip(body * 5, 0, 1)
        heat = np.clip(0.80 - t * 1.35 + (body - 0.45) * 0.55 + (turbulence - 0.5) * 2.1, 0, 1)
        lit = 0.45 + 0.55 * np.clip(0.55 - x * 0.35 + (y - rise) * 0.55 + (turbulence - 0.5), 0, 1)
        soot = np.dstack([0.19 * lit, 0.155 * lit, 0.135 * lit])
        fire = np.clip(heat * 2.3 - 0.55, 0, 1)[..., None]
        yield soot * (1 - fire) + ember(heat) * fire, solid


def smoke():
    for k in range(8):
        x, y = grid(1.1, 1.1)
        t = k / 7
        puff = np.clip(1 - np.hypot(x, y) / (0.16 + 0.34 * t), 0, 1)
        solid = np.clip(puff * 1.9 * (0.30 + cloud(x.shape, 5, 300 + k // 3)) - 0.16, 0, 1) * (1 - t) ** 0.9 * 0.85
        lit = 0.5 + 0.5 * np.clip(0.5 - x * 0.7 + y * 0.8, 0, 1) * (0.55 + 0.45 * cloud(x.shape, 7, 320))
        yield np.dstack([lit] * 3), solid


def flame():
    """A low fire: a wide yellow root and several uneven tongues that lean, split and tear off as they climb."""
    tall = 256
    big = cloud((tall, 96), 9, 340) * 0.55 + cloud((tall, 96), 20, 341) * 0.45
    fold = np.abs(np.linspace(-1, 1, tall))[:, None]
    big = big * (1 - fold) + np.roll(big, tall // 2, axis=0) * fold
    big = (big - big.min()) / (big.max() - big.min())
    tongues = [(-0.17, 0.52, 0.0, 0.13), (0.02, 0.95, 2.1, 0.15), (0.18, 0.66, 4.0, 0.12), (-0.07, 0.74, 5.2, 0.11)]
    for k in range(8):
        x, y = grid(0.92, 0.86)
        v = np.clip((y + 0.40) / 0.80, 0, 1)
        rows, cols = np.arange(x.shape[0])[:, None], np.arange(x.shape[1])[None, :]
        noise = big[(rows + k * tall // 8) % tall, cols % 96]
        phase = k * 0.785
        body = np.clip(1 - np.hypot(x / 0.34, (y + 0.31) / 0.12), 0, 1)
        for lean, top, beat, wide in tongues:
            high = top * (0.78 + 0.22 * np.sin(phase + beat))
            u = np.clip(v / high, 0, 1.2)
            spine = lean * (1 - 0.35 * u) + 0.10 * u * np.sin(u * 4.2 - phase + beat) + (noise - 0.5) * 0.10 * u
            half = wide * np.clip(1 - u, 0, 1) ** 0.75 * (0.75 + 0.5 * noise) + 1e-3
            body = np.maximum(body, np.clip(1 - np.abs(x - spine) / half, 0, 1) * np.clip((1.02 - u) * 3, 0, 1) * (1 - 0.45 * u))
        heat = np.clip(body - np.clip(noise - 0.45, 0, 1) * (0.25 + 1.1 * v), 0, 1) * np.clip((y + 0.42) * 16, 0, 1)
        yield ember(np.clip(heat * (0.95 - 0.55 * v) + 0.12, 0, 0.88)), np.clip(heat * 2.6, 0, 1) ** 1.1


def scorch():
    for k in range(3):
        x, y = grid(2.6, 1.7)
        reach = np.hypot(x / 1.18, y / 0.72)
        solid = np.clip(1.18 - reach - cloud(x.shape, 8, 360 + k) * 0.72, 0, 1) * 1.15
        yield np.dstack([0.055 + 0.07 * cloud(x.shape, 15, 370 + k)] * 3), np.clip(solid, 0, 0.82)


def scrap():
    corners = np.array([[-0.10, -0.045], [0.06, -0.065], [0.11, 0.03], [-0.03, 0.07], [-0.11, 0.035]])
    for k in range(8):
        x, y = grid(0.34, 0.34)
        a = k / 8 * 6.283
        flat = 0.30 + 0.70 * abs(np.cos(a * 1.0 + 0.4))
        p = np.stack([corners[:, 0] * np.cos(a) - corners[:, 1] * np.sin(a), (corners[:, 0] * np.sin(a) + corners[:, 1] * np.cos(a)) * flat], axis=1)
        inside = np.full(x.shape, 9.0)
        for (ax, ay), (bx, by) in zip(p, np.roll(p, -1, axis=0)):
            inside = np.minimum(inside, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / np.hypot(bx - ax, by - ay))
        tone = (0.35 + 0.65 * flat) * (0.75 + 0.5 * cloud(x.shape, 5, 390))
        edge = np.clip(1 - inside / 0.014, 0, 1)[..., None]
        yield np.dstack([0.52 * tone, 0.34 * tone, 0.24 * tone]) * (1 - edge * 0.35) + edge * 0.12, np.clip(inside * 90, 0, 1)


def dirt():
    clods = [(a, 0.3 + 0.7 * rng.random(), 0.5 + 0.9 * rng.random(), 0.018 + 0.030 * rng.random() ** 2) for a in rng.uniform(0, 6.28, 40)]
    for k in range(8):
        x, y = grid(2.4, 1.9)
        t = (k + 0.6) / 8
        spots = [(np.cos(a) * far * t * 1.0, np.sin(a) * far * t * 0.5 - 0.55 + jump * (t - t * t) * 3.4, r * (1.4 - t * 0.6), 1.3, a) for a, far, jump, r in clods]
        curtain = np.clip(1 - np.hypot(x / (0.35 + 0.65 * t), (y + 0.50 - 0.30 * t) / (0.30 + 0.35 * t)), 0, 1) * (0.35 + cloud(x.shape, 8, 410 + k)) * (1 - t) * 1.3
        solid = np.maximum(blobs(x, y, spots), np.clip(curtain, 0, 0.8)) * np.clip((1 - t) * 3.5, 0, 1)
        yield np.dstack([0.45 + 0.4 * cloud(x.shape, 13, 420 + k)] * 3), solid


def gleam():
    x, y = grid(2.4, 2.4)
    heat = np.clip(1 - np.hypot(x, y) / 1.2, 0, 1) ** 2.2
    yield np.dstack([heat, heat * 0.72, heat * 0.36]), heat


def wet(solid, seed, soft=2.2):
    """Shades a liquid shape as a thick film: lit from above left, dark in the folds, with small sharp highlights."""
    from scipy.ndimage import gaussian_filter
    deep = gaussian_filter(np.clip(solid, 0, 1), soft) + 0.10 * cloud(solid.shape, 16, seed)
    gy, gx = np.gradient(deep)
    tilt = (gy * 0.8 + gx * 0.6) * 9 * soft / 2.2
    shade = np.clip(0.40 + 0.55 * tilt - 0.16 * np.clip(deep - 0.7, 0, 1), 0.10, 0.80)
    shine = np.clip((tilt - 0.42) * 5, 0, 1) ** 2 * 0.65
    return np.dstack([np.clip(shade + shine, 0, 1)] * 3)


def glob():
    for k in range(4):
        x, y = grid(0.46, 0.34)
        a = k * 1.57
        body = 1 - np.hypot(x / (0.16 + 0.02 * np.cos(a)), y / (0.105 + 0.02 * np.sin(a)))
        tail = 1 - np.hypot((x + 0.13) / 0.11, (y - 0.03 * np.sin(a)) / 0.045)
        bead = 1 - np.hypot(x + 0.20, y + 0.05 * np.cos(a)) / 0.028
        solid = np.clip(np.maximum(np.maximum(body, tail), bead) * 5, 0, 1)
        yield wet(solid, 520 + k), solid


def splat():
    """A sack that bursts: strings of liquid thrown out from the middle that tear into drops."""
    drops = [(a, 0.4 + 0.6 * rng.random(), 0.018 + 0.045 * rng.random() ** 2, 0.4 + 0.6 * rng.random()) for a in rng.uniform(0, 6.28, 38)]
    for k in range(8):
        x, y = grid(2.0, 1.5)
        t = (k + 0.7) / 8
        spots = []
        for a, far, r, rise in drops:
            for back in range(5):
                u = max(0.0, t - back * 0.035)
                spots.append((np.cos(a) * far * u * 0.88, np.sin(a) * far * u * 0.42 - 0.25 + rise * (u - u * u) * 1.5, r * (1.4 - t * 0.7) * (1 - back * 0.17), 1.5, a))
        ragged = cloud(x.shape, 9, 500)
        pool = np.clip((1 - np.hypot(x / 0.72, (y + 0.28) / 0.34) / (0.30 + 0.60 * t) - (ragged - 0.45) * 0.9) * 3, 0, 1) * (ragged > 0.18 + t * 0.35)
        solid = np.clip(np.maximum(blobs(x, y, spots), pool), 0, 1)
        yield wet(solid, 530 + k), solid * np.clip((1 - t) * 3.2, 0, 1) * 0.94


def quill():
    """The same dark spine that stands on the Quillback's back: a wet root, a lit upper edge and a rusty point."""
    x, y = grid(0.72, 0.12)
    along = np.clip((x + 0.34) / 0.69, 0, 1)
    wide = 0.025 * np.clip(1 - along, 0, 1) ** 0.55 * np.clip(along / 0.05, 0.45, 1)
    solid = np.clip((wide - np.abs(y)) * 190, 0, 1) * (x > -0.34)
    lit = np.clip(0.55 + y / np.maximum(wide, 0.004) * 0.55, 0.15, 1)[..., None]
    shaft = np.array([0.30, 0.24, 0.29]) * (1 - along[..., None]) + np.array([0.62, 0.42, 0.32]) * along[..., None]
    root = np.clip(1 - along / 0.13, 0, 1)[..., None]
    yield np.clip((shaft * (1 - root) + np.array([0.80, 0.70, 0.42]) * root) * (0.45 + 0.95 * lit), 0, 1), solid


def dart():
    x, y = grid(0.95, 0.12)
    shaft = np.clip((0.014 - np.abs(y)) * 200, 0, 1) * (np.abs(x + 0.04) < 0.40)
    head = np.clip((0.045 * np.clip((0.46 - x) / 0.16, 0, 1) - np.abs(y)) * 160, 0, 1) * (x > 0.30)
    trail = np.clip(1 - np.abs(y) / 0.05, 0, 1) * np.clip((x + 0.47) / 0.7, 0, 1) ** 1.6 * (x < 0.34) * 0.75
    solid = np.clip(np.maximum(np.maximum(shaft, head), trail), 0, 1)
    yield np.dstack([0.45 + 0.55 * np.maximum(head, shaft * 0.7)] * 3), solid


def disc():
    for k in range(4):
        x, y = grid(0.62, 0.40)
        a = k / 4 * 2.09
        r, angle = np.hypot(x, y / 0.62), np.arctan2(y / 0.62, x)
        edge = 0.27 + 0.035 * np.abs(((angle - a) / 2.094) % 1 - 0.5) * 2
        ring = np.clip((edge - r) * 90, 0, 1) * np.clip((r - 0.155) * 90, 0, 1)
        lit = 0.45 + 0.35 * np.sin(angle * 3 - a * 3) + np.clip(1 - np.abs(r - edge + 0.02) / 0.02, 0, 1) * 0.6
        yield np.dstack([np.clip(lit, 0.2, 1)] * 3), ring


def cable():
    x, y = grid(1.0, 0.07)
    solid = np.clip((0.017 - np.abs(y + 0.004 * np.sin(x * 75))) * 180, 0, 1)
    yield np.dstack([(0.30 + 0.38 * (np.sin(x * 75 + y * 60) > 0)) * np.array(1.0)] * 3), solid


def ray():
    x, y = grid(1.0, 0.5)
    core, halo = np.clip(1 - np.abs(y) / 0.045, 0, 1), np.clip(1 - np.abs(y) / 0.24, 0, 1) ** 2.4
    yield np.dstack([np.clip(halo * 0.75 + core, 0, 1)] * 3), np.clip(core + halo * 0.8, 0, 1)


def arcs():
    for k in range(4):
        x, y = grid(1.0, 0.34)
        r = np.random.default_rng(600 + k)
        steps = np.concatenate([[0], r.uniform(-0.11, 0.11, 8), [0]])
        bolt = np.interp(x, np.linspace(-0.5, 0.5, 10), steps)
        heat = np.clip(1 - np.abs(y - bolt) / 0.018, 0, 1) + np.clip(1 - np.abs(y - bolt) / 0.09, 0, 1) ** 2 * 0.5
        yield np.dstack([np.clip(heat, 0, 1)] * 3), np.clip(heat, 0, 1)


def crackle():
    """A discharge that forks as it looks for the ground."""
    def bolt(r, heat, x, y, px, py, way, long, wide, depth):
        steps = max(3, round(long / 0.045))
        for _ in range(steps):
            way += r.normal(0, 0.55)
            qx, qy = px + np.cos(way) * long / steps, py + np.sin(way) * long / steps
            dx, dy = qx - px, qy - py
            u = np.clip(((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy), 0, 1)
            d = np.hypot(x - px - u * dx, y - py - u * dy)
            np.maximum(heat, np.clip(1 - d / wide, 0, 1) + np.clip(1 - d / (wide * 5), 0, 1) ** 2 * 0.30, out=heat)
            px, py = qx, qy
            if depth and r.random() < 0.28:
                bolt(r, heat, x, y, px, py, way + r.choice((-1, 1)) * r.uniform(0.5, 1.1), long * 0.45, wide * 0.6, depth - 1)
    for k in range(6):
        x, y = grid(1.3, 1.3)
        r = np.random.default_rng(750 + k)
        heat = np.zeros_like(x)
        for _ in range(2):
            a = r.uniform(0, 6.283)
            bolt(r, heat, x, y, np.cos(a) * 0.12, np.sin(a) * 0.12, a + r.normal(0, 0.5), r.uniform(0.30, 0.46), 0.011, 2)
        heat = np.clip(heat, 0, 1) * np.clip((0.62 - np.hypot(x, y)) * 9, 0, 1)
        yield np.dstack([heat] * 3), heat


def drum():
    for k in range(4):
        x, y = grid(0.62, 0.62)
        a = k * 0.785 + 0.3
        u, v = x * np.cos(a) + y * np.sin(a), y * np.cos(a) - x * np.sin(a)
        solid = np.clip((0.22 - np.abs(u)) * 90, 0, 1) * np.clip((0.155 - np.abs(v)) * 90, 0, 1)
        tone = 0.30 + 0.45 * np.clip(0.5 + v * 3.2, 0, 1) - 0.14 * (np.abs(np.abs(u) - 0.12) < 0.012)
        hot = (np.clip(1 - np.abs(u) / 0.05, 0, 1) * 0.9 + np.clip((np.abs(u) - 0.19) * 40, 0, 1))[..., None]
        yield np.dstack([tone * 0.95, tone * 0.70, tone * 0.52]) * (1 - hot) + hot * np.array([1.0, 0.62, 0.18]), solid


def print_shape(kind, x, y):
    """How deep the ground is pressed (0 to 1), walking towards +x."""
    oval = lambda cx, cy, rx, ry, a=0.0: np.clip((1 - np.hypot(((x - cx) * np.cos(a) + (y - cy) * np.sin(a)) / rx, ((y - cy) * np.cos(a) - (x - cx) * np.sin(a)) / ry)) * 5, 0, 1)
    if kind == 'boot':
        return np.maximum(oval(0.07, 0, 0.17, 0.088), oval(-0.17, 0, 0.075, 0.07)) * (0.72 + 0.28 * (np.sin(x * 105) > 0))
    if kind == 'claw':
        return np.max([oval(-0.10, 0, 0.11, 0.09)] + [oval(0.08 + 0.05 * (1 - abs(k)), 0.125 * k, 0.15, 0.030, 0.42 * k) for k in (-1, 0, 1)] + [oval(-0.23, 0.01, 0.06, 0.02)], axis=0)
    if kind == 'slim':
        return np.max([oval(0.09, 0.045, 0.15, 0.030, 0.12), oval(0.09, -0.045, 0.15, 0.030, -0.12), oval(-0.13, 0, 0.10, 0.030)], axis=0)
    if kind == 'point':
        return oval(0, 0, 0.17, 0.14)
    bar = np.clip((0.33 - np.abs(x)) * 30, 0, 1)
    if kind == 'tyre':
        return bar * np.clip((0.092 - np.abs(y)) * 60, 0, 1) * (0.55 + 0.45 * (np.sin((x + np.abs(y) * 0.9) * 78.5) > -0.1))
    if kind == 'tread':
        return bar * np.clip((0.135 - np.abs(y)) * 60, 0, 1) * (0.34 + 0.66 * (np.sin(x * 58.9) > 0.05))
    torn = cloud(x.shape, 7, 911)
    return np.clip((0.12 * (0.55 + torn) - np.abs(y + 0.03 * np.sin(x * 9))) * 18, 0, 1) * np.clip((0.36 - np.abs(x)) * 5, 0, 1) * (0.4 + 0.6 * (np.sin(y * 130 + torn * 5) > -0.2))


def footprint():
    """Pressed ground: a dark hollow, and loose grit pushed up on the side away from the light."""
    for k, kind in enumerate(('boot', 'claw', 'slim', 'point', 'tyre', 'tread', 'smear')):
        x, y = grid(0.86, 0.50)
        grit = cloud(x.shape, 24, 900 + k)
        deep = ndimage.gaussian_filter(print_shape(kind, x, y), 1.1) * (0.62 + 0.55 * grit)
        bank = np.clip(ndimage.gaussian_filter(deep, 3.4) * 1.9 - deep * 1.5, 0, 1) * (0.35 + 0.9 * grit)
        rut = kind in ('tyre', 'tread')
        lit = np.clip(np.roll(bank, (2, 1), (0, 1)) * (1.75 if rut else 1.1), 0, 1) * (np.clip((0.33 - np.abs(x)) * 30, 0, 1) if rut else 1)
        solid = np.clip(deep * (0.92 if rut else 0.80) + lit * 0.62, 0, 1)
        share = lit * 0.62 / np.maximum(solid, 1e-3)
        yield np.dstack([0.02 + share * 0.66, 0.018 + share * 0.57, 0.02 + share * 0.47]), solid


def filing():
    """One splinter of iron, dark with a lit edge."""
    for k in range(4):
        x, y = grid(0.34, 0.08)
        bend = y - 0.010 * np.sin(x * 13 + k * 1.7)
        wide = 0.0125 * np.clip(1 - np.abs(x + 0.02 * k - 0.03) / 0.145, 0, 1) ** 0.55
        solid = np.clip((wide - np.abs(bend)) * 190, 0, 1)
        yield np.dstack([np.clip(0.16 + 0.75 * np.clip(bend / 0.010, 0, 1), 0, 1)] * 3), solid


def ripple():
    """Where something struck the field: the dust there jumps outwards in broken rings."""
    for k in range(6):
        x, y = grid(1.5, 1.5)
        t = (k + 0.5) / 6
        r, grain, rough = np.hypot(x, y), cloud(x.shape, 40, 770 + k), cloud(x.shape, 7, 776)
        front = 0.10 + 0.58 * t ** 0.7
        rings = np.clip(1 - np.abs(r - front) / 0.040, 0, 1) ** 1.3 + 0.55 * np.clip(1 - np.abs(r - front * 0.64) / 0.030, 0, 1) ** 1.3 + 0.30 * np.clip(1 - np.abs(r - front * 0.36) / 0.022, 0, 1)
        core = np.clip(1 - r / (0.13 * (1 - t) + 0.01), 0, 1) * (1 - t)
        heat = np.clip((rings * np.clip(rough * 2.2 - 0.55, 0, 1) * (0.35 + grain) + core * 1.4) * (1 - t) ** 0.7, 0, 1)
        yield np.dstack([np.clip(0.30 + heat, 0, 1)] * 3), heat * 0.85


def wave():
    """Air pushed along the ground: a low, broken front of dust."""
    x, y = grid(2.4, 2.4 * SQUASH)
    r, angle = np.hypot(x, y / SQUASH), np.arctan2(y / SQUASH, x)
    big, small = cloud(x.shape, 7, 780), cloud(x.shape, 26, 781)
    r = r + 0.09 * (big - 0.5)
    front = np.clip((1.02 - r) / 0.055, 0, 1) * np.clip((r - 0.70) / 0.32, 0, 1) ** 1.7
    yield np.dstack([0.42 + 0.55 * small] * 3), np.clip(front * (0.15 + 1.1 * big) * (0.45 + 0.75 * small), 0, 1)


def spikes():
    """Iron dust standing up in thorns round something it is holding. The far side is hidden behind the legs."""
    for k in range(3):
        x, y = grid(1.7, 1.0)
        r = np.random.default_rng(790)
        shake = np.random.default_rng(795 + k)
        solid, light = np.zeros_like(x), np.zeros_like(x)
        for a in np.sort(r.uniform(-0.35, 3.49, 46)):
            bx, by = np.cos(a) * r.normal(0.60, 0.05), -0.12 - np.sin(a) * r.normal(0.60, 0.05) * 0.40
            tall, wide = r.uniform(0.10, 0.27), r.uniform(0.020, 0.036)
            lean = -np.cos(a) * 0.55 + shake.normal(0, 0.05)
            v = (y - by) / tall
            middle = bx + lean * np.clip(v, 0, 1) ** 1.3 * tall
            one = np.clip((wide * np.clip(1 - v, 0, 1) ** 1.25 - np.abs(x - middle)) * 130, 0, 1) * (v > -0.06)
            light = np.where(one > 0.4, np.clip((middle - x) / wide * 0.9 + 0.12, 0, 1) * (0.35 + 0.65 * np.clip(v, 0, 1)), light)
            solid = np.maximum(solid, one)
        pool = np.clip(1 - np.abs(np.hypot(x / 0.60, (y + 0.12) / 0.24) - 1) / 0.24, 0, 1) * (y < 0.02) * (0.5 + 0.5 * cloud(x.shape, 14, 799))
        yield np.dstack([0.05 + light * 0.60] * 3), np.clip(np.maximum(solid, pool * 0.62), 0, 1)


def ring():
    x, y = grid(2.2, 2.2 * SQUASH)
    r = np.hypot(x, y / SQUASH)
    heat = np.clip(1 - np.abs(r - 1.0) / 0.035, 0, 1) + np.clip(1 - np.abs(r - 0.97) / 0.16, 0, 1) ** 2 * 0.45 * (r < 1.03)
    yield np.dstack([np.clip(heat, 0, 1)] * 3), np.clip(heat, 0, 1)


def ticks():
    """A warning on the ground: a thin scored line with short notches, and a little lifted dust inside it."""
    x, y = grid(2.2, 2.2 * SQUASH)
    r, angle = np.hypot(x, y / SQUASH), np.arctan2(y / SQUASH, x)
    rough = cloud(x.shape, 18, 800)
    line = np.clip(1 - np.abs(r - 0.985) / 0.011, 0, 1) * (0.55 + 0.6 * rough)
    notch = np.clip(1 - np.abs(r - 0.955) / 0.028, 0, 1) * np.clip(1 - np.abs(((angle / 6.283 * 24) % 1) - 0.5) * 6.283 / 24 / 0.013, 0, 1)
    dusty = np.clip((r - 0.55) / 0.43, 0, 1) ** 2 * (r < 0.985) * 0.20 * rough
    heat = np.clip(np.maximum(line, notch) + dusty, 0, 1)
    yield np.dstack([heat] * 3), heat


def net():
    """Iron dust on the ground, combed along the lines of a field with two poles, thinning out to nothing."""
    r = np.random.default_rng(730)
    x, y = grid(2.3, 2.3)
    solid, light = np.zeros_like(x), np.zeros_like(x)
    poles = ((-0.34, 0.06, 1.0), (0.36, -0.10, -1.0))
    for _ in range(1500):
        a, far = r.uniform(0, 6.283), np.sqrt(r.random()) * 1.03
        cx, cy = np.cos(a) * far, np.sin(a) * far
        fx = sum(q * (cx - px) / max(0.02, np.hypot(cx - px, cy - py) ** 3) for px, py, q in poles)
        fy = sum(q * (cy - py) / max(0.02, np.hypot(cx - px, cy - py) ** 3) for px, py, q in poles)
        way, long, wide = np.arctan2(fy, fx) + r.normal(0, 0.10), r.uniform(0.022, 0.060), r.uniform(0.005, 0.010)
        if r.random() < np.clip((far - 0.62) * 1.9, 0, 0.86):
            continue
        i0, i1 = [int(np.clip((1.15 - cy + s * 0.08) * PX, 0, x.shape[0])) for s in (-1, 1)]
        j0, j1 = [int(np.clip((cx + 1.15 + s * 0.08) * PX, 0, x.shape[1])) for s in (-1, 1)]
        dx, dy = x[i0:i1, j0:j1] - cx, y[i0:i1, j0:j1] - cy
        u, v = dx * np.cos(way) + dy * np.sin(way), dy * np.cos(way) - dx * np.sin(way)
        one = np.clip((1 - np.hypot(u / long, v / wide)) * 2.4, 0, 1)
        solid[i0:i1, j0:j1] = np.maximum(solid[i0:i1, j0:j1], one)
        light[i0:i1, j0:j1] = np.maximum(light[i0:i1, j0:j1], one * (v > 0) * r.uniform(0.2, 0.9))
    stain = np.clip(1 - np.hypot(x, y) / 1.05, 0, 1) ** 0.8 * (0.10 + 0.30 * cloud(x.shape, 9, 731))
    yield np.dstack([0.05 + light * 0.40] * 3), np.clip(np.maximum(solid * 0.92, stain), 0, 1)


def pool():
    """Molten slag: a bright liquid with cooling plates drifting on it and a dark, ragged rim."""
    for k in range(4):
        x, y = grid(2.3, 2.3 * SQUASH)
        r = np.hypot(x, y / SQUASH) + (cloud(x.shape, 6, 640) - 0.5) * 0.42
        edge = np.clip((0.92 - r) * 9, 0, 1)
        plates = np.roll(cloud(x.shape, 8, 650), k * 6, axis=1) * 0.7 + cloud(x.shape, 17, 655) * 0.3
        crust = np.clip((plates - 0.60 + np.clip(r - 0.45, 0, 1) * 0.55) * 7, 0, 1)
        heat = np.clip(0.80 - r * 0.28 + (cloud(x.shape, 10, 660 + k) - 0.5) * 0.35, 0, 1)
        dark = np.dstack([0.20 + 0.12 * plates, 0.10 + 0.07 * plates, 0.07 + 0.05 * plates])
        yield ember(heat) * (1 - crust[..., None] * 0.88) + dark * crust[..., None] * 0.88, edge


def fog():
    for k in range(4):
        x, y = grid(2.6, 2.0)
        puff = np.clip(1 - np.hypot(x / 1.25, y / 0.92), 0, 1)
        solid = np.clip(puff * 2.1 * (0.22 + cloud(x.shape, 5, 670 + k)) - 0.22, 0, 1) * 0.92
        yield np.dstack([0.45 + 0.55 * np.clip(0.45 + y * 0.45 + (cloud(x.shape, 7, 680 + k) - 0.5) * 0.9, 0, 1)] * 3), solid


def mound():
    for k in range(4):
        x, y = grid(2.0, 1.2)
        lump = 1 - np.hypot(x / 0.92, (y + 0.18) / np.where(y > -0.18, 0.50, 0.30))
        crack = np.abs(cloud(x.shape, 7, 690 + k) - 0.5)
        lit = np.clip(0.55 + (y + 0.05) * 0.9 - x * 0.35 + (cloud(x.shape, 13, 700 + k) - 0.5) * 0.5, 0.1, 1) - 0.5 * np.clip(1 - crack / 0.035, 0, 1)
        yield np.dstack([np.clip(lit, 0.05, 1)] * 3), np.clip((lump + (cloud(x.shape, 9, 710) - 0.5) * 0.25) * 6, 0, 1)


def veil():
    """Air inside a strong magnetic field, seen edge on: dust thickens towards the rim and there is no line round it."""
    for k in range(3):
        x, y = grid(2.24, 2.10)
        thick, fine = cloud(x.shape, 5, 700 + k), cloud(x.shape, 22, 710 + k)
        r = np.where(y > 0, np.hypot(x, y / 0.957), np.hypot(x, y / 0.819)) + 0.022 * (thick - 0.5)
        limb = np.clip(0.17 / np.sqrt(np.clip(1 - r * r, 0, 1) + 0.022) - 0.20, 0, 1) * np.clip((1.0 - r) / 0.045, 0, 1)
        haze = limb * (0.30 + 0.75 * thick) * (0.62 + 0.55 * fine)
        yield np.dstack([np.clip(0.42 + 0.5 * fine, 0, 1)] * 3), np.clip(haze, 0, 1) * 0.72


def slash():
    """The path of a blade through dusty air: a hair of light at the edge and a torn wake behind it."""
    for k in range(5):
        x, y = grid(1.7, 1.2)
        t = (k + 0.8) / 5
        r, angle = np.hypot(x + 0.25, y * 1.35), np.arctan2(y * 1.35, x + 0.25)
        head = 1.35 * (2 * t - 1) + 0.55
        sweep = np.clip((head - angle) * 7, 0, 1) * np.clip((angle + 1.35) * 5, 0, 1) * np.clip(1 - (head - angle) / 1.5, 0, 1) ** 1.6
        taper = np.clip(1.35 - np.abs(angle), 0.08, 1)
        torn = cloud(x.shape, 15, 740 + k)
        edge = np.clip(1 - np.abs(r - 0.745) / (0.020 * taper), 0, 1)
        wake = np.clip(1 - np.abs(r - 0.66) / (0.13 * taper), 0, 1) ** 1.4 * np.clip(np.sin(r * 120 + torn * 5) * 0.5 + 0.55, 0, 1) * (0.25 + 0.6 * torn)
        heat = np.clip(edge + wake * 0.42, 0, 1) * sweep * (1.25 - t * 0.6)
        yield np.dstack([np.clip(0.35 + heat * 0.9, 0, 1)] * 3), np.clip(heat, 0, 1)


def mote():
    """A single hot or lit grain."""
    x, y = grid(0.24, 0.24)
    r = np.hypot(x, y * 1.15)
    heat = np.clip(1 - r / 0.030, 0, 1) ** 0.6 + np.clip(1 - r / 0.11, 0, 1) ** 3 * 0.42
    yield np.dstack([np.clip(heat, 0, 1)] * 3), np.clip(heat, 0, 1)


def shard():
    """Broken shell, tumbling: each face takes the light differently and the broken edge is bright."""
    for k in range(6):
        x, y = grid(0.34, 0.34)
        a, thin = k / 6 * 3.1416, 0.28 + 0.72 * abs(np.cos(k / 6 * 6.283))
        u, v = x * np.cos(a) + y * np.sin(a), (y * np.cos(a) - x * np.sin(a)) / thin
        inside = np.min([0.125 - u * 0.92 - v * 0.40, 0.085 + u * 0.55 - v * 0.85, 0.075 + v * 0.98 + u * 0.18, 0.13 + u * 0.98], axis=0)
        ridge = v - 0.18 * u
        face = np.where(ridge > 0.005, 0.62 - 0.30 * k / 6, 0.26 + 0.20 * k / 6) + 0.16 * cloud(x.shape, 9, 720 + k)
        edge = np.clip(1 - np.abs(inside - 0.006) / 0.007, 0, 1) * (ridge > -0.02)
        yield np.dstack([np.clip(face + edge * 0.6, 0.06, 1)] * 3), np.clip(inside * 95, 0, 1)


def larva():
    for k in range(6):
        x, y = grid(0.62, 0.40)
        solid, lit = np.zeros_like(x), np.zeros_like(x)
        for i in range(7):
            u = i / 6
            cx, cy = -0.21 + u * 0.40, 0.045 * np.sin(u * 5 + k * 1.047) - 0.02
            r = 0.055 + 0.040 * np.sin(u * 3.0)
            d = np.hypot(x - cx, y - cy) / r
            inside = np.clip((1 - d) * 8, 0, 1)
            shade = np.clip(0.62 + (y - cy) / r * 0.38 - 0.25 * (d > 0.75), 0.15, 1)
            lit = np.where(inside > 0, shade, lit)
            solid = np.maximum(solid, inside)
        jaw = np.clip(1 - np.abs(np.abs(y + 0.02) - 0.045 - 0.02 * np.sin(k * 1.05)) / 0.012, 0, 1) * (np.abs(x - 0.25) < 0.045)
        yield np.dstack([lit * 0.92 * (1 - jaw) + jaw * 0.25, lit * 0.72 * (1 - jaw) + jaw * 0.15, lit * 0.66 * (1 - jaw) + jaw * 0.12]), np.maximum(solid, jaw)


def gate():
    """A hole held open in the air: dark and deep in the middle, with iron dust dragged round the lip."""
    r0 = np.random.default_rng(760)
    grains = [(r0.uniform(0, 6.283), r0.normal(1.0, 0.075), r0.uniform(0.03, 0.09), r0.uniform(0.003, 0.0075), r0.uniform(0.15, 0.95) ** 1.3) for _ in range(150)]
    for k in range(6):
        x, y = grid(1.9, 2.5)
        X, Y = x / 0.72, (y - 0.05) / 1.05
        r, angle = np.hypot(X, Y), np.arctan2(Y, X)
        rough = cloud(x.shape, 6, 761)
        deep = np.clip((1.0 - r - 0.05 * rough) * 14, 0, 1)
        swirl = np.clip(np.sin(angle * 2 + r * 8 - k * 1.047 + rough * 3) - 0.35, 0, 1) * np.clip((r - 0.45) * 1.7, 0, 1) * deep
        light, solid = 0.01 + swirl * 0.16, deep * np.clip(0.80 + (1 - r) * 0.5, 0, 0.98)
        for a, far, long, wide, bright in grains:
            turn = a + k / 6 * 6.283 / 3
            off = np.arctan2(np.sin(angle - turn), np.cos(angle - turn)) * far
            one = np.clip((1 - np.hypot(off / long, (r - far) / (wide * 2.2))) * 2.2, 0, 1)
            solid, light = np.maximum(solid, one * 0.9), np.maximum(light, one * bright)
        lip = np.clip(1 - np.abs(r - 0.985) / 0.05, 0, 1) ** 2 * (0.20 + 0.65 * rough + 0.45 * np.clip(-Y, 0, 1))
        yield np.dstack([np.clip(np.maximum(light, lip), 0, 1)] * 3), np.clip(np.maximum(solid, lip), 0, 1)


def tapered(x, y, tail, nose, wide, point=0.35):
    """A long body from tail to nose, `wide` thick, sharpened over the last part."""
    u = (x - tail) / (nose - tail)
    half = wide * np.clip((1 - u) / point, 0, 1) ** 0.7 * np.clip(u * 14, 0, 1)
    return np.clip((half - np.abs(y)) * 170, 0, 1) * (u > 0) * (u < 1)


def rocket():
    for k in range(3):
        x, y = grid(0.95, 0.24)
        body = tapered(x, y, -0.10, 0.44, 0.042, 0.28)
        fins = np.clip((0.092 - np.abs(y)) * 120, 0, 1) * np.clip((0.02 - np.abs(x + 0.09 + np.abs(y) * 0.5)) * 90 + 0.6, 0, 1) * (np.abs(x + 0.10) < 0.07)
        tone = 0.42 + 0.42 * np.clip(0.5 + y * 11, 0, 1)
        paint = np.dstack([tone, tone * 0.86, tone * 0.70])
        band = ((np.abs(x - 0.20) < 0.030) | (x > 0.36))[..., None]
        paint = paint * (1 - band) + np.dstack([tone * 1.15, tone * 0.36, tone * 0.14]) * band
        reach = 0.30 + 0.05 * np.sin(k * 2.1)
        jet = np.clip(1 - np.abs(y) / (0.042 * np.clip((x + 0.12 + reach) / reach, 0, 1) + 1e-3), 0, 1) * (x < -0.11) * (x > -0.12 - reach)
        solid = np.maximum(body, fins)
        yield paint * solid[..., None] + ember(np.clip(jet * 1.2, 0, 1)) * (1 - solid[..., None]), np.maximum(solid, np.clip(jet * 1.6, 0, 1))


def spear():
    x, y = grid(0.90, 0.22)
    shaft = np.clip((0.017 - np.abs(y)) * 190, 0, 1) * (np.abs(x + 0.05) < 0.36)
    head = tapered(x, y, 0.20, 0.44, 0.052, 0.9)
    barbs = np.clip((0.013 - np.abs(np.abs(y) - (0.30 - x) * 0.52)) * 160, 0, 1) * (x > 0.13) * (x < 0.30)
    eye = np.clip(1 - np.abs(np.hypot(x + 0.41, y) - 0.030) / 0.013, 0, 1)
    solid = np.maximum.reduce([shaft, head, barbs, np.clip(eye * 2, 0, 1)])
    tone = 0.38 + 0.50 * np.clip(0.5 + y * 13, 0, 1)
    rust = 0.10 * (cloud(x.shape, 9, 800) > 0.55)
    yield np.dstack([tone + rust, tone * 0.93, tone * 0.86]), solid


def needle():
    x, y = grid(1.15, 0.12)
    glass = tapered(x, y, -0.34, 0.54, 0.022, 0.75)
    core = np.clip(1 - np.abs(y) / 0.007, 0, 1) * (x > -0.30) * (x < 0.50)
    wake = np.clip(1 - np.abs(y) / 0.020, 0, 1) ** 1.5 * np.clip((x + 0.56) / 0.5, 0, 1) * (x < -0.05) * 0.5
    yield np.dstack([np.clip(0.45 + 0.35 * (y > 0) + core, 0, 1)] * 3), np.clip(np.maximum(glass, wake), 0, 1)


def petal():
    """A feather made of glass, bent like a sickle."""
    x, y = grid(0.74, 0.34)
    bend = y - 0.34 * (0.10 - x * x) * 1.6
    u = np.clip((x + 0.33) / 0.66, 0, 1)
    half = 0.066 * np.sin(np.pi * u ** 0.75) ** 0.8
    solid = np.clip((half - np.abs(bend)) * 150, 0, 1) * (np.abs(x) < 0.33)
    edge = np.clip(1 - np.abs(np.abs(bend) - half) / 0.010, 0, 1)
    vane = 0.15 * np.sin((x * 46 + np.abs(bend) * 60))
    spine = np.clip(1 - np.abs(bend) / 0.008, 0, 1)
    yield np.dstack([np.clip(0.42 + vane + edge * 0.55 + spine * 0.4, 0.1, 1)] * 3), solid


def lance():
    for k in range(3):
        x, y = grid(1.35, 0.34)
        body = tapered(x, y, -0.50, 0.62, 0.050, 0.5)
        core = np.clip(1 - np.abs(y) / 0.016, 0, 1) * (np.abs(x) < 0.52)
        rings = np.zeros_like(x)
        for i in range(3):
            cx = -0.38 + ((i + k / 3) % 3) * 0.27
            rings = np.maximum(rings, np.clip(1 - np.abs(np.hypot((x - cx) / 0.36, y) - 0.115) / 0.022, 0, 1))
        halo = np.clip(1 - np.hypot(x / 0.66, y / 0.12), 0, 1) ** 1.4 * 0.55
        yield np.dstack([np.clip(0.40 + core + rings + halo * 0.4, 0, 1)] * 3), np.clip(np.maximum.reduce([body, rings, halo]), 0, 1)


def rod():
    """A short iron slug, nose first: white hot at the tip, dark metal behind it, ionised air left in its path."""
    x, y = grid(1.05, 0.13)
    nose = np.clip((0.49 - x) / 0.09, 0, 1) ** 0.5
    bar = np.clip((0.021 * nose - np.abs(y)) * 170, 0, 1) * (x > 0.30) * (x < 0.49)
    hot = np.clip((x - 0.33) / 0.13, 0, 1)
    metal = np.dstack([0.62 + 0.38 * hot, 0.50 + 0.46 * hot, 0.44 + 0.40 * hot]) * np.clip(0.82 + y * 9, 0.6, 1)[..., None]
    wake = np.clip(1 - np.abs(y) / (0.010 + 0.022 * np.clip((x + 0.5) / 0.8, 0, 1)), 0, 1) ** 1.2 * np.clip((x + 0.50) / 0.80, 0, 1) ** 2.4 * (x < 0.33)
    glow = np.clip(1 - np.hypot((x - 0.44) / 0.12, y / 0.050), 0, 1) ** 1.6 * 0.6
    yield np.clip(wake[..., None] * np.array([0.42, 0.78, 1.0]) + metal * bar[..., None] + glow[..., None] * (1 - bar[..., None]) * np.array([1.0, 0.72, 0.42]), 0, 1), np.clip(np.maximum(np.maximum(bar, wake * 0.8), glow), 0, 1)


def nail():
    x, y = grid(0.62, 0.08)
    pin = tapered(x, y, 0.08, 0.30, 0.017, 0.4)
    wake = np.clip(1 - np.abs(y) / 0.016, 0, 1) * np.clip((x + 0.30) / 0.40, 0, 1) ** 1.6 * (x < 0.10)
    yield np.clip(wake[..., None] * np.array([1.0, 0.66, 0.24]) + pin[..., None] * np.array([1.0, 0.92, 0.76]), 0, 1), np.clip(np.maximum(pin, wake), 0, 1)


def gob():
    """Thick bile in flight: a heavy front, a stretched neck and drops coming loose."""
    for k in range(4):
        x, y = grid(0.90, 0.32)
        a = k * 1.57
        front = 1 - np.hypot((x - 0.24) / (0.155 + 0.012 * np.cos(a)), y / (0.112 - 0.010 * np.cos(a)))
        neck = 1 - np.abs(y - 0.018 * np.sin(x * 16 + a)) / np.maximum(0.076 * np.clip((x + 0.30) / 0.46, 0, 1), 1e-3)
        body = np.maximum(front, np.where((x > -0.30) & (x < 0.24), neck, -1))
        for i in range(3):
            body = np.maximum(body, 1 - np.hypot(x + 0.26 + i * 0.075 + 0.02 * np.sin(a + i), y - 0.03 * np.sin(a * 1.3 + i * 2)) / (0.032 - i * 0.006))
        lit = np.clip(0.42 + y * 3.6, 0.16, 1) + np.clip(1 - np.hypot((x - 0.27) / 1.7, y - 0.052) / 0.026, 0, 1) * 0.8
        yield np.dstack([np.clip(lit, 0, 1)] * 3), np.clip(body * 7, 0, 1)


def muzzle():
    """Burning powder: a hard white throat, a torn orange cone and two side vents."""
    for k in range(6):
        x, y = grid(1.9, 1.3)
        u, t = x + 0.75, k / 5
        rough = cloud(x.shape, 9, 820 + k)
        cone = np.clip(1 - np.abs(y) / (0.06 + u * 0.30 + 1e-3), 0, 1) * np.clip(1 - u / (1.45 - 0.35 * t), 0, 1) * (u > 0)
        vents = np.zeros_like(x)
        for side in (-1, 1):
            a, b_ = u * 0.42 + side * y * 0.9, side * y * 0.42 - u * 0.9
            vents = np.maximum(vents, np.clip(1 - np.abs(b_ + 0.03) / (0.03 + a * 0.24), 0, 1) * np.clip(1 - a / 0.42, 0, 1) * (a > 0))
        heat = np.clip((cone * 1.35 + vents) * (0.45 + rough) * (1.15 - t * 1.0) + np.clip(1 - np.hypot(u, y) / (0.20 * (1 - t) + 0.01), 0, 1), 0, 1)
        yield ember(heat), np.clip(heat * 2.6 * (1 - t * 0.5), 0, 1)


def cone():
    """Hot metal thrown one way, falling as it goes."""
    r = np.random.default_rng(840)
    bits = [(r.normal(0, 0.30), 0.35 + 0.65 * r.random(), 0.010 + 0.012 * r.random(), r.random()) for _ in range(26)]
    for k in range(7):
        x, y = grid(1.9, 1.3)
        u, t = x + 0.85, (k + 0.6) / 7
        heat = np.clip(1 - np.hypot(u, y) / (0.17 * (1 - t) + 0.01), 0, 1)
        for a, far, thick, late in bits:
            d = far * (1 - (1 - t) ** 1.7) * 1.55
            cx, cy = np.cos(a) * d, np.sin(a) * d - 0.30 * t * t * (0.5 + late)
            way = np.arctan2(np.sin(a) * far - 0.6 * t * (0.5 + late), np.cos(a) * far)
            dx, dy = (u - cx) * np.cos(way) + (y - cy) * np.sin(way), (y - cy) * np.cos(way) - (u - cx) * np.sin(way)
            heat = np.maximum(heat, np.clip(1 - np.hypot(dx / (6.5 - 4 * t), dy) / thick, 0, 1) * np.clip(1.25 - t - late * 0.3, 0, 1))
        yield np.dstack([np.clip(heat * 1.7, 0, 1), np.clip(heat * 1.15, 0, 1) ** 1.2, np.clip(heat, 0, 1) ** 2.4]), np.clip(heat * 1.5, 0, 1)


def stream():
    """Burning fuel in the air: a yellow liquid core that wanders a little inside ragged orange flame. Tiles along x."""
    for k in range(6):
        x, y = grid(1.0, 0.62)
        rope = 0.014 * np.sin(x * 6.283 + k * 1.047)
        wide = cloud((x.shape[0], x.shape[1]), 11, 860 + k)
        blend = np.clip((np.abs(x) - 0.38) / 0.12, 0, 1)
        rough = wide * (1 - blend) + wide[:, ::-1] * blend * 0.5 + 0.25 * blend
        core = np.clip(1 - np.abs(y - rope) / 0.045, 0, 1) ** 0.8
        fire = np.clip(1 - np.abs(y - rope - 0.03) / (0.07 + 0.20 * rough), 0, 1)
        heat = np.clip(core * 0.55 + fire * (0.22 + 0.42 * rough), 0, 1)
        yield ember(np.clip(heat, 0, 0.92)), np.clip(core * 1.3 + np.clip(fire * 1.7 - 0.35, 0, 1), 0, 1)


def lens():
    """Bent light round something very heavy: a soft dark middle and dust spiralling in, no hard edge."""
    for k in range(6):
        x, y = grid(1.6, 1.6)
        r, angle = np.hypot(x, y), np.arctan2(y, x)
        rough = cloud(x.shape, 9, 870)
        arms = np.zeros_like(x)
        for turns, thin, speed in ((3, 0.55, 1), (5, 0.72, 2)):
            arms = np.maximum(arms, np.clip(np.sin(angle * turns + r * 15 - k * 1.047 * speed + rough * 1.6) - thin, 0, 1) / (1 - thin))
        arms *= np.clip((0.76 - r) / 0.42, 0, 1) * np.clip((r - 0.10) / 0.18, 0, 1) * (0.45 + 0.75 * rough)
        rim = np.clip(1 - np.abs(r - 0.36) / 0.10, 0, 1) ** 2 * (0.25 + 0.5 * rough)
        heat = np.clip(arms * 0.95 + rim, 0, 1)
        dark = np.clip(1 - r / 0.46, 0, 1) ** 0.7 * 0.62
        yield np.dstack([heat] * 3), np.clip(np.maximum(heat, dark), 0, 1)


def hole():
    x, y = grid(0.36, 0.36)
    r = np.hypot(x, y) + (cloud(x.shape, 7, 880) - 0.5) * 0.05
    rim = np.clip(1 - np.abs(r - 0.070) / 0.030, 0, 1)
    halo = np.clip(1 - r / 0.16, 0, 1) ** 2 * 0.5
    yield np.dstack([np.clip(rim + halo * 0.5, 0, 1)] * 3), np.clip(np.maximum((r < 0.072) * 0.95, rim + halo), 0, 1)


def seam():
    x, y = grid(0.80, 0.14)
    line = y - 0.018 * np.sin(x * 9)
    wide = 0.026 * np.clip(1 - np.abs(x) / 0.37, 0, 1) ** 0.6
    core, halo = np.clip((wide - np.abs(line)) * 90, 0, 1), np.clip(1 - np.abs(line) / 0.060, 0, 1) ** 2 * np.clip(1 - np.abs(x) / 0.39, 0, 1) * 0.6
    yield np.dstack([np.clip(core + halo * 0.6, 0, 1)] * 3), np.clip(core + halo, 0, 1)


def rag():
    """A torn strip, cloth or skin: ragged ends, a fold that catches the light, turning over as it falls."""
    for k in range(6):
        x, y = grid(0.30, 0.30)
        a = k / 6 * 6.283
        u, v = x * np.cos(a) + y * np.sin(a), y * np.cos(a) - x * np.sin(a)
        torn = cloud(x.shape, 7, 870 + k) - 0.5
        flat = 0.35 + 0.65 * abs(np.sin(a * 1.5 + 0.5))
        bend = v - 0.030 * np.sin(u * 22 + a)
        wide = (0.062 * flat + 0.012) * np.clip(1.15 - np.abs(u + 0.02) * 6.0, 0.15, 1)
        solid = np.clip((wide + torn * 0.045 - np.abs(bend)) * 80, 0, 1) * np.clip((0.115 + torn * 0.075 - np.abs(u)) * 80, 0, 1)
        fold = 0.52 + 0.30 * np.sin(u * 30 + a * 2) + bend * 3.0 + torn * 0.25
        yield np.dstack([np.clip(fold, 0.14, 1)] * 3), solid


def stone():
    corners = np.array([[-0.085, -0.055], [0.015, -0.085], [0.090, -0.020], [0.060, 0.070], [-0.050, 0.078]])
    for k in range(4):
        x, y = grid(0.28, 0.28)
        a = k * 0.8
        p = np.stack([corners[:, 0] * np.cos(a) - corners[:, 1] * np.sin(a), corners[:, 0] * np.sin(a) + corners[:, 1] * np.cos(a)], axis=1)
        inside = np.full(x.shape, 9.0)
        for (ax, ay), (bx, by) in zip(p, np.roll(p, -1, axis=0)):
            inside = np.minimum(inside, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / np.hypot(bx - ax, by - ay))
        yield np.dstack([np.clip(0.40 + y * 3.4 - x * 1.6 + 0.22 * cloud(x.shape, 6, 890), 0.1, 1)] * 3), np.clip(inside * 95, 0, 1)


def halo():
    x, y = grid(2.4, 2.4)
    heat = np.clip(1 - np.hypot(x, y) / 1.2, 0, 1) ** 2.6
    yield np.dstack([np.clip(heat * 1.1, 0, 1)] * 3), heat


def worm():
    for k in range(6):
        x, y = grid(0.50, 0.26)
        line = 0.050 * np.sin(x * 17 + k * 1.047) * np.clip(1.3 - np.abs(x) * 3, 0.3, 1)
        wide = 0.027 * np.clip((0.22 - np.abs(x)) / 0.12, 0, 1) ** 0.5
        solid = np.clip((wide - np.abs(y - line)) * 150, 0, 1) * (np.abs(x) < 0.22)
        lit = np.clip(0.55 + (y - line) * 14, 0.2, 1) * (0.85 + 0.15 * (np.sin(x * 130) > 0))
        yield np.dstack([lit * 0.86, lit * 0.42, lit * 0.36]), solid


def main(out):
    pages, clips, figures = Pages(), {}, []
    for name, draw, tinted in (('flash', flash, 0), ('tracer', tracer, 0), ('spark', spark, 0), ('gore', gore, 1), ('stain', stain, 1), ('dust', dust, 1), ('boom', boom, 0), ('smoke', smoke, 1), ('flame', flame, 0), ('scorch', scorch, 0), ('scrap', scrap, 0), ('dirt', dirt, 1), ('gleam', gleam, 0),
                               ('glob', glob, 1), ('splat', splat, 1), ('quill', quill, 0), ('dart', dart, 1), ('disc', disc, 1), ('cable', cable, 0), ('ray', ray, 1), ('arcs', arcs, 1), ('crackle', crackle, 1), ('drum', drum, 0),
                               ('ring', ring, 1), ('ticks', ticks, 1), ('net', net, 1), ('pool', pool, 0), ('fog', fog, 1), ('mound', mound, 1), ('veil', veil, 1), ('slash', slash, 1), ('mote', mote, 1), ('shard', shard, 1),
                               ('larva', larva, 0), ('gate', gate, 1), ('rocket', rocket, 0), ('spear', spear, 0), ('needle', needle, 1), ('petal', petal, 1), ('lance', lance, 1), ('rod', rod, 0), ('nail', nail, 0), ('gob', gob, 1),
                               ('muzzle', muzzle, 0), ('cone', cone, 0), ('stream', stream, 0), ('lens', lens, 1), ('hole', hole, 1), ('seam', seam, 1), ('rag', rag, 1), ('stone', stone, 1), ('worm', worm, 0), ('halo', halo, 1), ('print', footprint, 0),
                               ('filing', filing, 1), ('ripple', ripple, 1), ('wave', wave, 1), ('spikes', spikes, 1)):
        start = len(figures)
        for colour, solid in draw():
            alpha = (np.clip(solid, 0, 1) * 255).astype(np.uint8)
            paint = (np.clip(colour, 0, 1) * 255).astype(np.uint8)
            h, w = alpha.shape
            figures.append((pages.add(bleed(paint, alpha), np.dstack([alpha, np.full_like(alpha, 255 * tinted), alpha * 0])), -w / 2 / PX, -h / 2 / PX))
        clips[name] = {'start': start, 'frames': len(figures) - start}
    spots, count = pages.save(out, 'effects', exact=True)
    info = {'ways': 1, 'scale': PX, 'shadeScale': 1, 'pages': count, 'clips': clips, 'figures': [v for i, left, low in figures for v in row(spots, i, pages.tiles[i][0], left, low)], 'shades': []}
    (out / 'effects.json').write_text(json.dumps(info, separators=(',', ':')))
    print('effects pages', count, 'pictures', len(figures))


if __name__ == '__main__':
    main(pathlib.Path(sys.argv[1]))
