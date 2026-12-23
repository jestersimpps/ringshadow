"""Cuts painted concepts out of their key colour: python3 art/cut_concepts.py <sheet_or_unit_or_turn.png> ..."""
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

from building_designs import DESIGNS
from concepts import FACTIONS, GROUPS, ROOT, UNITS

OUT = ROOT / 'cut'
SOLID, CLEAR = 0.10, 0.82
REACH = 11
PAD = 6


def matte(image, key):
    rgb = np.asarray(image.convert('RGB'), dtype=np.float32) / 255
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    magenta = 'magenta' in key
    spill = np.minimum(r, b) - g if magenta else b - np.maximum(r, g)
    alpha = 1 - np.clip((spill - SOLID) / (CLEAR - SOLID), 0, 1)
    backdrop = np.array([1, 0, 1] if magenta else [0, 0, 1], dtype=np.float32)
    solid = np.clip(alpha, 0.05, 1)[..., None]
    color = np.clip((rgb - (1 - solid) * backdrop) / solid, 0, 1)
    if magenta:
        excess = np.clip(np.minimum(color[..., 0], color[..., 2]) - color[..., 1] - SOLID, 0, 1)
        color[..., 0] -= excess
        color[..., 2] -= excess
    else:
        limit = np.maximum(color[..., 0], color[..., 1]) + SOLID
        color[..., 2] = np.minimum(color[..., 2], limit)
    return np.dstack([color, alpha])


def pieces(rgba, count):
    mask = rgba[..., 3] > 0.25
    labels, total = ndimage.label(ndimage.binary_dilation(mask, iterations=REACH))
    sizes = ndimage.sum(mask, labels, range(1, total + 1))
    main = [int(i) + 1 for i in np.argsort(sizes)[::-1][:count]]
    distance = np.stack([ndimage.distance_transform_edt(labels != i) for i in main])
    owner = np.where(mask | (rgba[..., 3] > 0.02), np.argmin(distance, axis=0), -1)
    for index in range(len(main)):
        ys, xs = np.nonzero((owner == index) & mask)
        top, left = max(ys.min() - PAD, 0), max(xs.min() - PAD, 0)
        window = (slice(top, ys.max() + PAD), slice(left, xs.max() + PAD))
        part = rgba[window].copy()
        part[..., 3] *= owner[window] == index
        yield (ys.mean(), xs.mean()), part


def reading_order(found, rows, height):
    return [p for _, p in sorted(found, key=lambda f: (int(f[0][0] // (height / rows)), f[0][1]))]


def cut(path):
    kind, name = path.stem.split('_', 1)
    faction = name if kind in (*GROUPS, 'base') else UNITS[name]
    names = {'sheet': list(FACTIONS[faction]['units']), 'more': list(FACTIONS[faction]['recruits']), 'base': [f'site_{building}' for building in DESIGNS[faction]], 'unit': [name], 'turn': [f'{name}_{i}' for i in range(8)]}[kind]
    rgba = matte(Image.open(path), FACTIONS[faction]['key'])
    parts = reading_order(list(pieces(rgba, len(names))), 1 if kind == 'unit' else 2, rgba.shape[0])
    for label, part in zip(names, parts):
        Image.fromarray((part * 255).astype(np.uint8), 'RGBA').save(OUT / f'{label}.png')
        print(label, part.shape[1], 'x', part.shape[0])


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for source in sys.argv[1:]:
        cut(pathlib.Path(source))
