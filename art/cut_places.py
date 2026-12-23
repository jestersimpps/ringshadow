"""Cuts the painted object sheets into trimmed pictures at game size: python3 art/cut_places.py [sheet ...]"""
import json
import pathlib
import re
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

from blockouts import SIN
from place_designs import DECALS, SHEETS

ROOT = pathlib.Path(__file__).parent
PAINTED = ROOT / 'biomes' / 'places'
OUT = ROOT / 'packed' / 'places'
DENSITY = {'giants': 104, 'small': 100, 'flat': 84, 'deposits': 104}
FEET = {'giants': 0.2, 'small': 0.15, 'deposits': 0.36}
DEPOSITS = {'iron': ('deposits', 1.6), 'vent': ('deposits', 2.6)}
SOURCE = (ROOT.parent / 'src/render/flat/places.ts').read_text()


def species():
    """Reads the usual widths from the game, so art and placement cannot drift apart."""
    sizes = dict(DEPOSITS)
    for kind, body in re.findall(r'(giants|small|flat): \{([^}]*)\}', SOURCE):
        for name, wide in re.findall(r'(\w+): ([\d.]+)', body):
            sizes[name] = (kind, float(wide))
    return sizes


def opened(rgba):
    """Some sheets come back on white paper instead of transparent; only paper connected to the border goes."""
    if (rgba[..., 3] < 0.35).mean() > 0.2:
        return rgba
    white = rgba[..., :3].min(-1)
    labels, _ = ndimage.label(white > 0.86)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    paper = np.isin(labels, border[border > 0])
    near = ndimage.binary_dilation(paper, iterations=2)
    alpha = np.where(paper, 0, np.where(near, np.clip((0.92 - white) / 0.35, 0, 1), 1))
    colour = np.clip((rgba[..., :3] - (1 - alpha[..., None])) / np.maximum(alpha[..., None], 0.05), 0, 1)
    return np.dstack([np.where(near[..., None], colour, rgba[..., :3]), alpha]).astype(np.float32)


def turned(picture, quarter, wide):
    """Turns a flat detail on the ground, then tilts it the way the game camera sees it."""
    image = [Image.fromarray(picture[..., k]).rotate(quarter * 90 + 20, Image.BICUBIC, expand=True) for k in range(4)]
    size = max(8, round(image[0].width * wide / picture.shape[1])), max(8, round(image[0].height * wide / picture.shape[1] * SIN))
    return [np.asarray(layer.resize(size, Image.LANCZOS)) for layer in image]


def saved(layers, path):
    soft = np.clip(layers[3], 0, 1)
    colour = np.clip(np.dstack(layers[:3]) / np.maximum(soft, 0.02)[..., None], 0, 1)
    Image.fromarray((np.dstack([colour, soft]) * 255).round().astype(np.uint8), 'RGBA').save(path)


def cells(alpha, columns, rows):
    """Gives every painted island to the cell that holds its centre."""
    labels, count = ndimage.label(ndimage.binary_dilation(alpha > 0.35, iterations=3))
    tall, wide = alpha.shape
    owner = np.full(count + 1, -1)
    for i, (y, x) in enumerate(ndimage.center_of_mass(alpha > 0.35, labels, range(1, count + 1)), 1):
        if np.count_nonzero((labels == i) & (alpha > 0.35)) > 24:
            owner[i] = min(rows - 1, int(y / tall * rows)) * columns + min(columns - 1, int(x / wide * columns))
    return owner[labels]


def cut(sheet, sizes, index):
    decals = sheet in DECALS
    _, (columns, rows), objects = (DECALS if decals else SHEETS)[sheet]
    rgba = opened(np.asarray(Image.open(PAINTED / f'{sheet}.png').convert('RGBA'), dtype=np.float32) / 255)
    alpha = np.clip((rgba[..., 3] - (0.6 if decals else 0.42)) / (0.38 if decals else 0.5), 0, 1)
    owner = cells(alpha, columns, rows)
    if decals:
        if sheet == 'wild_decals':
            alpha = alpha * np.clip((0.56 - ndimage.gaussian_filter(rgba[..., :3].min(-1), 1.5)) / 0.12, 0, 1)
        inner = ndimage.binary_erosion(alpha > 0.5, iterations=15)
        nearest = ndimage.distance_transform_edt(~inner, return_distances=False, return_indices=True)
        rgba[..., :3] = rgba[..., :3][nearest[0], nearest[1]]
        solid = ndimage.binary_erosion(alpha > 0.5, iterations=7)
        alpha = np.clip(ndimage.gaussian_filter(solid.astype(np.float32), 5) * 1.15, 0, 1) * alpha
    for i, name in enumerate(objects):
        if name not in sizes:
            continue
        kind, wide = sizes[name]
        mine = alpha * (owner == i)
        ys, xs = np.nonzero(mine > 0.3)
        if len(ys) < 400:
            print('MISSING', sheet, name)
            continue
        box = slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)
        a = mine[box]
        picture = np.dstack([rgba[box][..., :3] * a[..., None], a])
        if decals:
            for quarter in range(4):
                saved(turned(picture, quarter, wide * DENSITY[kind]), OUT / f'{name}_{quarter}.png')
            index[name] = {'kind': kind, 'pivot': 0, 'wide': round(wide * DENSITY[kind])}
            continue
        share = min(1.0, wide * DENSITY[kind] / a.shape[1])
        size = max(8, round(a.shape[1] * share)), max(8, round(a.shape[0] * share))
        layers = [np.asarray(Image.fromarray(picture[..., k]).resize(size, Image.LANCZOS)) for k in range(4)]
        saved(layers, OUT / f'{name}.png')
        tall = size[1] / size[0]
        index[name] = {'kind': kind, 'pivot': round(tall / 2 if kind == 'flat' else min(FEET[kind], tall * 0.4), 3)}


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    listing = OUT / 'index.json'
    index = json.loads(listing.read_text()) if sys.argv[1:] and listing.exists() else {}
    for sheet in sys.argv[1:] or [*SHEETS, *DECALS]:
        if (PAINTED / f'{sheet}.png').exists():
            cut(sheet, species(), index)
        else:
            print('not painted yet', sheet)
    listing.write_text(json.dumps(index, indent=1))
    print(len(index), 'objects')
