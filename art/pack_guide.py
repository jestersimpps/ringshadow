"""Packs painted action sheets into aligned frame atlases for the field guide: python3 art/pack_guide.py [unit ...]"""
import json
import pathlib
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image
from scipy import ndimage

from concepts import FACTIONS, ROOT, UNITS
from cut_concepts import OUT as CUT, REACH, matte
from stage_concepts import FLYING, HEIGHT

PROJECT = pathlib.Path(__file__).parent.parent
TARGET = PROJECT / 'public' / 'guide'
MANIFEST = PROJECT / 'src' / 'guide' / 'frames.json'
COLUMNS, ROWS = 4, 2
STILL = 420
LIMIT = 540
ORE = 360
PURE = 0.72
PAD = 4
SHRINK = 4


def clean(rgba):
    red, green, blue, alpha = np.moveaxis(rgba, -1, 0)
    leak = np.clip(np.minimum(red, blue) - green, 0, None) * np.clip((0.92 - alpha) / 0.3, 0, 1)
    red, blue = red - leak, blue - leak
    return np.stack([red, green, blue, alpha], axis=-1)


def warm(rgba):
    red, green, blue, alpha = np.moveaxis(rgba, -1, 0)
    pink = (red > 0.72) & (red - green > 0.15) & (blue > green * 0.8)
    return np.stack([red, green, np.where(pink, green * 0.55, blue), alpha], axis=-1)


def places(shape):
    rows = np.minimum(np.arange(shape[0]) * ROWS // shape[0], ROWS - 1)
    columns = np.minimum(np.arange(shape[1]) * COLUMNS // shape[1], COLUMNS - 1)
    return rows[:, None] * COLUMNS + columns[None, :]


def claim(owner, mask, reach, grid):
    labels, total = ndimage.label(ndimage.binary_dilation(mask, iterations=reach) if reach else mask)
    labels = labels * mask
    share = np.zeros((total + 1, COLUMNS * ROWS))
    np.add.at(share, (labels[mask], grid[mask]), 1)
    size = share.sum(axis=1)
    single = (size > 0) & (share.max(axis=1) >= size * PURE)
    settled = single[labels] & mask
    owner[settled] = share.argmax(axis=1)[labels[settled]]
    return mask & ~settled


def frames(rgba):
    grid = places(rgba.shape[:2])
    owner = np.full(grid.shape, -1)
    rest = rgba[..., 3] > 0.25
    for reach in (REACH, 3, 0):
        rest = claim(owner, rest, reach, grid)
    owner[rest] = grid[rest]
    seen = owner >= 0
    nearest = ndimage.distance_transform_edt(~seen, return_distances=False, return_indices=True)
    owner = owner[tuple(nearest)]
    for index in range(COLUMNS * ROWS):
        part = rgba.copy()
        part[..., 3] *= owner == index
        yield part


def shift(base, other):
    def thumb(frame):
        small = frame[::SHRINK, ::SHRINK]
        return (small[..., :3].mean(axis=2) + 0.4) * small[..., 3]
    a, b = thumb(base), thumb(other)
    room = [n * 2 for n in a.shape]
    score = np.fft.irfft2(np.fft.rfft2(a, room) * np.conj(np.fft.rfft2(b, room)), room)
    y, x = np.unravel_index(np.argmax(score), score.shape)
    y, x = (v - n if v > n / 2 else v for v, n in zip((y, x), score.shape))
    return np.array([-y * SHRINK, -x * SHRINK])


def bounds(frame):
    ys, xs = np.nonzero(frame[..., 3] > 0.05)
    return ys.min(), ys.max(), xs.min(), xs.max()


def anchors(parts, flying):
    top, bottom, _, _ = bounds(parts[0])
    centre = ndimage.center_of_mass(parts[0][..., 3])
    first = np.array([bottom - (bottom - top) * 0.05, centre[1]])
    walk = [first + shift(parts[0], p) for p in parts[1:4]]
    ready = first + shift(parts[0], parts[4])
    strike = ready + shift(parts[4], parts[5])
    rest = [np.array([ready[0], ndimage.center_of_mass(p[..., 3])[1]]) for p in parts[6:]]
    floor = bounds(parts[7])[1] - 6
    rest[1][0] = floor
    if not flying:
        head, foot, _, _ = bounds(parts[6])
        rest[0][0] = foot - (foot - head) * 0.05
    return [first, *walk, ready, strike, *rest]


def pack(name):
    key = FACTIONS[UNITS[name]]['key']
    rgba = matte(Image.open(ROOT / f'act_{name}.png'), key)
    rgba = clean(rgba) if 'magenta' in key else rgba
    parts = list(frames(warm(rgba) if UNITS[name] == 'lamplighter' else rgba))
    points = np.round(anchors(parts, name in FLYING)).astype(int)
    boxes = [bounds(p) for p in parts]
    up = max(y - b[0] for (y, _), b in zip(points, boxes)) + PAD
    down = max(b[1] - y for (y, _), b in zip(points, boxes)) + PAD
    left = max(x - b[2] for (_, x), b in zip(points, boxes)) + PAD
    right = max(b[3] - x for (_, x), b in zip(points, boxes)) + PAD
    atlas = np.zeros(((up + down) * ROWS, (left + right) * COLUMNS, 4), dtype=np.float32)
    for i, (part, (y, x), (y0, y1, x0, x1)) in enumerate(zip(parts, points, boxes)):
        row, column = divmod(i, COLUMNS)
        oy, ox = row * (up + down) + up - y, column * (left + right) + left - x
        atlas[oy + y0:oy + y1 + 1, ox + x0:ox + x1 + 1] = part[y0:y1 + 1, x0:x1 + 1]
    image = Image.fromarray((atlas * 255).astype(np.uint8), 'RGBA')
    scale = min(1, LIMIT / max(up + down, left + right))
    cell = (round((left + right) * scale), round((up + down) * scale))
    image.resize((cell[0] * COLUMNS, cell[1] * ROWS), Image.LANCZOS).save(TARGET / 'act' / f'{name}.webp', quality=86, method=5)
    y0, y1, x0, _ = boxes[5]
    body = parts[5][y0:round(y0 + (y1 - y0) * 0.8), ..., 3] > 0.5
    ys, xs = np.nonzero(body)
    tip = xs.argmin()
    muzzle = [round((xs[tip] - points[5][1]) * scale), round((ys[tip] + y0 - points[5][0]) * scale)]
    tall = boxes[1][1] - boxes[1][0]
    still = Image.open(CUT / f'{name}.png')
    still.thumbnail((STILL, STILL), Image.LANCZOS)
    still.save(TARGET / 'still' / f'{name}.webp', quality=86, method=5)
    return name, {'cell': cell, 'anchor': [round(left * scale), round(up * scale)], 'tall': round(tall * scale), 'muzzle': muzzle, 'size': HEIGHT[name], 'still': still.size}


def pack_ore():
    rgba = clean(matte(Image.open(ROOT / 'unit_ore.png'), 'magenta'))
    y0, y1, x0, x1 = bounds(rgba)
    image = Image.fromarray((rgba[y0:y1 + 1, x0:x1 + 1] * 255).astype(np.uint8), 'RGBA')
    image.thumbnail((ORE, ORE), Image.LANCZOS)
    image.save(TARGET / 'act' / 'ore.webp', quality=86, method=5)
    width, height = image.size
    return {'cell': [width, height], 'anchor': [width // 2, round(height * 0.88)], 'tall': height, 'muzzle': [0, 0], 'size': 84, 'still': [width, height]}


if __name__ == '__main__':
    for folder in ('act', 'still'):
        (TARGET / folder).mkdir(parents=True, exist_ok=True)
    known = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    names = sys.argv[1:] or [n for n in UNITS if (ROOT / f'act_{n}.png').exists()]
    with ProcessPoolExecutor(3) as pool:
        known.update(pool.map(pack, names))
    known['ore'] = pack_ore()
    MANIFEST.write_text(json.dumps(known, separators=(',', ':')))
    print(len(names), 'packed', sum(f.stat().st_size for f in TARGET.rglob('*.webp')) // 1024, 'KB')
