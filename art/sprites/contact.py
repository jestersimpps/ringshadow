"""Lays out preview frames with the team colour applied. Usage: contact.py <shots folder> <out.jpg> [columns]"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw

GROUND, TEAM = np.array([185, 143, 98.0]), np.array([0.93, 0.36, 0.06])


def frame(path):
    paint = np.asarray(Image.open(path).convert('RGBA')).astype(float)
    marks = next(path.parent.glob(f'{path.stem}_marks_*'))
    team = np.asarray(Image.open(marks).convert('RGB')).astype(float)[..., 1:2] / 255
    rgb, a = paint[..., :3], paint[..., 3:] / 255
    grey = rgb.mean(axis=-1, keepdims=True)
    rgb = rgb * (1 - team) + np.clip(grey * TEAM * 1.75, 0, 255) * team
    return Image.fromarray(np.clip(rgb * a + GROUND * (1 - a), 0, 255).astype(np.uint8))


shots, out, columns = pathlib.Path(sys.argv[1]), sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 1
paths = [p for p in sorted(shots.glob('*.png')) if 'marks' not in p.name]
tiles = [frame(p) for p in paths]
w, h = tiles[0].size
sheet = Image.new('RGB', (w * columns, h * -(-len(tiles) // columns)))
for i, (p, tile) in enumerate(zip(paths, tiles)):
    ImageDraw.Draw(tile).text((6, 4), p.stem, fill=(40, 20, 10))
    sheet.paste(tile, (i % columns * w, i // columns * h))
sheet.save(out, quality=88)
print(sheet.size)
