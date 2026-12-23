"""Photographs a creature in every direction and moment. Run with: blender -b --python art/sprites/bake.py -- <out folder> unit=linesman [clips=run,idle px=96 cell=2.75 samples=72 shade=72 shadows=1 deep=-1 every=3 ways=1 points=600000]"""
import importlib
import math
import pathlib
import sys
import time

import bpy
import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
sys.dont_write_bytecode = True
import scene
from rig import deform

def option(name, fallback):
    given = [a.split('=')[1] for a in sys.argv if a.startswith(f'{name}=')]
    return type(fallback)(given[0]) if given else fallback


CELL = 2.75
RIGHT = np.array([1.0, 0, 0])
RISE = np.array([0, math.sin(scene.PITCH), math.cos(scene.PITCH)])
DEEP = np.array([0, math.cos(scene.PITCH), -math.sin(scene.PITCH)])


class Creature:
    def __init__(self, name):
        self.moves = importlib.import_module(f'{name}_moves')
        hide = scene.material(getattr(self.moves, 'FLESHY', False))
        self.skins = self.moves.skins()
        first = next(iter(self.moves.CLIPS.values()))[0](0.0)
        points, quads, looks, start = [], [], [], 0
        for flesh, faces, look in [(skin.points, skin.quads, self.moves.paint(skin)) for skin in self.skins] + self.moves.soft(first):
            points.append(flesh)
            quads.append(faces + start)
            looks.append(look)
            start += len(flesh)
        tint, gloss, team, glow = (np.concatenate([look[i] for look in looks]) for i in range(4))
        self.size = start
        self.quads = np.concatenate(quads)
        self.covers = {clip: scene.cutout(clip, cover()) for clip, cover in getattr(self.moves, 'COVERS', {}).items()}
        self.sunk = getattr(self.moves, 'SUNK', ())
        self.body = scene.mesh('creature', np.concatenate(points), np.concatenate(quads), tint, gloss, team, glow, hide)

    def pose(self, clip, i):
        act, count, loops = self.moves.CLIPS[clip]
        pose = act(i / count if loops else i / (count - 1))
        points = [deform(skin, pose.bones) for skin in self.skins] + [flesh for flesh, _, _ in self.moves.soft(pose)]
        flat = np.concatenate(points).astype(np.float32)
        if clip not in self.sunk:
            flat[:, 2] = np.maximum(flat[:, 2], 0.004)
        self.body.data.vertices.foreach_set('co', flat.ravel())
        self.body.data.update()
        return flat


def spread(body, columns, rows, cell, angles):
    twins = []
    for n, angle in enumerate(angles):
        o = bpy.data.objects.new(f'twin{n}', body.data)
        col, row = n % columns, n // columns
        spot = RIGHT * (col - (columns - 1) / 2) * cell + RISE * ((rows - 1) / 2 - row) * cell + DEEP * (n * 7.0 - len(angles) * 3.5) * option('deep', 1)
        o.location, o.rotation_euler = spot, (0, 0, angle)
        bpy.context.scene.collection.objects.link(o)
        twins.append(o)
    body.hide_render = True
    return twins


def photograph(path):
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


SHADE_PX = option('shade', 72)
SHADE_CELL, SHADE_SHIFT = SHADE_PX * 2.6 / 72, np.array([0.26, 0.17])
SHADE_SAMPLES = 40000


def blur(a, radius):
    k = np.exp(-np.arange(-3 * radius, 3 * radius + 1) ** 2 / (2 * radius ** 2))
    k /= k.sum()
    for axis in (0, 1):
        a = np.apply_along_axis(lambda row: np.convolve(row, k, mode='same'), axis, a)
    return a


def splat(x, y, wide):
    grid, _, _ = np.histogram2d(y, x, bins=SHADE_PX, range=[[-SHADE_CELL / 2, SHADE_CELL / 2]] * 2)
    return np.clip(blur(np.minimum(grid, 1.0), wide) * 1.5, 0, 1)


def scattered(count, points, quads):
    """Which quads to sample and where on them, so large flat walls throw a solid shadow."""
    a, b, c, d = (points[quads[:, i]] for i in range(4))
    area = np.linalg.norm(np.cross(c - a, d - b), axis=1)
    rng = np.random.default_rng(1)
    return quads[rng.choice(len(quads), count, p=area / area.sum())], rng.random((count, 1)), rng.random((count, 1))


def on_walls(points, spots):
    picked, s, t = spots
    a, b, c, d = (points[picked[:, i]] for i in range(4))
    return a * (1 - s) * (1 - t) + b * s * (1 - t) + c * s * t + d * (1 - s) * t


def shade(points, angle):
    c, s = math.cos(angle), math.sin(angle)
    x, y, z = points[:, 0] * c - points[:, 1] * s, points[:, 0] * s + points[:, 1] * c, np.maximum(points[:, 2], 0)
    slope = np.array(scene.SUN[:2]) / scene.SUN[2]
    cast = splat(x - z * slope[0] - SHADE_SHIFT[0], y - z * slope[1] - SHADE_SHIFT[1], 1)
    low = z < 0.34
    touch = splat(x[low] - SHADE_SHIFT[0], y[low] - SHADE_SHIFT[1], 3)
    return np.clip(np.maximum(cast, touch * 0.55), 0, 1)[::-1]


def main():
    out = pathlib.Path(sys.argv[sys.argv.index('--') + 1])
    out.mkdir(parents=True, exist_ok=True)
    ways, px, samples = option('ways', 24), option('px', 96), option('samples', 72)
    cell, columns = option('cell', CELL), min(6, ways)
    rows = math.ceil(ways / columns)
    side = round(cell * px)
    s = scene.reset(side * columns, side * rows, samples, cell * columns, (0, 0, 0))
    s.camera.data.clip_end = 600
    s.camera.location = [c - d * 250 for c, d in zip(s.camera.location, DEEP)]
    writer = scene.split_marks(out)
    creature = Creature(option('unit', 'skitter'))
    angles = [math.radians(option('turn', 0.0)) - n / ways * math.tau for n in range(ways)]
    spread(creature.body, columns, rows, cell, angles)
    covers = {clip: spread(cover, columns, rows, cell, angles) for clip, cover in creature.covers.items()}
    pick = np.random.default_rng(1).permutation(creature.size)[:SHADE_SAMPLES]
    dense = option('points', 0)
    started = time.time()
    wanted = option('clips', ','.join(creature.moves.CLIPS)).split(',')
    for clip, (_, count, _) in [c for c in creature.moves.CLIPS.items() if c[0] in wanted]:
        for covered, twins in covers.items():
            for twin in twins:
                twin.hide_render = clip != covered
        for i in range(0, count, option('every', 1)):
            name = f'{clip}_{i:02d}'
            if (out / f'{name}.npy').exists() and not option('shadows', 0):
                continue
            t0 = time.time()
            flat = creature.pose(clip, i)
            t1 = time.time()
            writer.file_slots[0].path = f'{name}_marks_'
            if not option('shadows', 0):
                photograph(out / f'{name}.png')
            t2 = time.time()
            solid = on_walls(flat, scattered(dense, flat, creature.quads)) if dense else flat[pick]
            np.save(out / f'{name}.npy', np.stack([(shade(solid, a) * 255).astype(np.uint8) for a in angles]))
            print('DONE', name, round(time.time() - started), 'pose %.1f photo %.1f shade %.1f' % (t1 - t0, t2 - t1, time.time() - t2), flush=True)


if __name__ == '__main__':
    main()
