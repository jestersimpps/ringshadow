"""Exact plans of the map centrepieces, 32 metres wide, with every step, wall and channel square to the grid."""
import pathlib

import numpy as np
from PIL import Image

from blockouts import BACK, COS, SIN, box, draw, drum

SIZE = (1672, 941)
METRES = 32
GROUND = box(0, 0, 40, 27.4, 0.01, base=-0.01)


def stairs(x, z, wide, high, toward, count=6, tread=0.42):
    """Steps that go down towards the viewer ('south') or sideways ('east', 'west')."""
    faces = []
    for i in range(count):
        rise = high * (count - i) / (count + 1)
        run = (i + 0.5) * tread
        if toward == 'south':
            faces += box(x, z + run, wide, tread, rise)
        else:
            faces += box(x + run * (1 if toward == 'east' else -1), z, tread, wide, rise)
    return faces


def channel(x, z, wide, deep, wall=0.45, high=0.35):
    """A straight water channel between two low walls that run across the picture."""
    return box(x, z - deep / 2, wide, wall, high) + box(x, z + deep / 2, wide, wall, high)


def crossing():
    roads = sum((box(9 * x, 9 * z, 18, 2.2, 0.02, 0, turn) for x, z, turn in ((0, 1, 1.5708), (-0.866, -0.5, 0.5236), (0.866, -0.5, -0.5236))), [])
    return roads + drum(0, 0, 5.2, 0.08, sides=64) + drum(0, 0, 0.8, 0.16, sides=32)


def orrery():
    dial = drum(0, 0, 6.9, 0.05, sides=72) + drum(0, 0, 4.6, 0.08, sides=64) + drum(0, 0, 2.2, 0.11, sides=48)
    upper = box(-13, -10.6, 14, 3.4, 1.5) + stairs(-11.5, -8.9, 5, 1.5, 'south')
    lower = box(-15.5, 8.6, 7, 6, 1.3) + stairs(-12, 8.6, 4.6, 1.3, 'east')
    wheels = drum(8.2, -8.6, 3.5, 0.3, sides=48) + drum(8.2, -8.6, 0.7, 0.6) + drum(13.4, -7.8, 2.2, 0.4, sides=40) + drum(13.4, -7.8, 0.5, 0.7)
    column = box(-4.2, -9.3, 4.4, 1.2, 1.0)
    return dial + upper + lower + wheels + column + channel(11.5, 8.4, 13, 2.2)


def tide():
    wheel = drum(0, -7.0, 3.9, 0.12, sides=64) + drum(0, -7.0, 0.8, 0.24, sides=32)
    reliefs = box(-10.8, -8.4, 7.6, 3.6, 0.5) + box(10.6, 8.2, 7.6, 3.6, 0.5)
    left = box(-16.6, -5.2, 5, 5, 1.2) + stairs(-14.1, -5.2, 4, 1.2, 'east', 4)
    right = box(16.6, 4.6, 5, 5, 1.2) + stairs(14.1, 4.6, 4, 1.2, 'west', 4)
    gears = drum(13.6, -7.4, 1.6, 0.4, sides=36) + drum(-13.6, 7.6, 1.9, 0.4, sides=36)
    return wheel + reliefs + left + right + gears + channel(8.2, -9.2, 7, 1.8) + channel(-7.2, 8.8, 9, 1.8)


def drydock():
    dial = drum(0, 0, 5.8, 0.05, sides=72) + drum(0, 0, 1.2, 0.1, sides=40)
    upper = box(-12.5, -10.6, 15, 3.4, 1.6) + stairs(-11, -8.9, 5, 1.6, 'south')
    lower = box(-15.5, 8.8, 7, 6, 1.4) + stairs(-12, 8.8, 4.6, 1.4, 'east')
    posts = sum((drum(x, z, 0.4, 0.7, base) for x, z, base in ((-7, -9.6, 1.6), (-15, -9.6, 1.6), (-14.5, 6.6, 1.4))), [])
    blades = sum((box(8.4 + dx, -7.9 + dz, wide, deep, 0.7) for dx, dz, wide, deep in ((2.3, 0, 3.2, 1.7), (-2.3, 0, 3.2, 1.7), (0, 2.0, 1.7, 2.6), (0, -2.0, 1.7, 2.6))), [])
    return dial + upper + lower + posts + blades + drum(8.4, -7.9, 1.0, 1.2, sides=32) + channel(10.5, 8.2, 15, 2.4)


PLANS = {'cinder': crossing, 'orrery': orrery, 'tide': tide, 'drydock': drydock}


def plan(name, path):
    """Draws a plan; higher things are lighter so that flat tops stand out from the ground."""
    wide, tall = SIZE
    canvas = np.zeros((tall, wide, 3), np.float32) + BACK
    depth = np.full((tall, wide), -1e9)
    scale = wide / METRES
    draw(canvas, depth, GROUND + PLANS[name](), wide / 2, tall / 2, scale, 0)
    down = (np.arange(tall)[:, None] - tall / 2) / scale
    height = np.clip(depth * SIN - down * COS, 0, 1.6)
    canvas *= (0.58 + 0.26 * np.clip(height / 0.05, 0, 1) + 0.16 * height / 1.6)[..., None]
    Image.fromarray(canvas.clip(0, 255).astype(np.uint8)).save(pathlib.Path(path))
