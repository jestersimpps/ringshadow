"""Packs a baked unit into square pages for the flat renderer: colour pages, mask pages (alpha, team, glow) and a frame table.

Usage: python3 pack_sprites.py <source folder> <name> <out folder> <baked px> [to=<px>] [painted=1] [idle/2 attack/2 death/3]
A clip followed by /n keeps every nth direction; to= shrinks the pictures; painted=1 leaves their contrast alone."""
import json
import math
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

COLUMNS, PAD, PAGE = 6, 4, 2048
CLIPS = ('run', 'idle', 'attack', 'cling', 'death', 'special')
SITE_CLIPS = ('build', 'work')
SHADE_SCALE, SHADE_SHIFT = 72 / 2.6, (0.26, -0.17)


def bleed(colour, alpha):
    solid = alpha > 24
    if not solid.any():
        return colour
    far, nearest = ndimage.distance_transform_edt(~solid, return_indices=True)
    spread = colour[nearest[0], nearest[1]]
    spread[far > 9] = colour[solid].mean(axis=0).astype(np.uint8)
    return spread


def crisp(colour, alpha):
    c = colour.astype(np.float32) / 255
    cover = (alpha > 24).astype(np.float32)
    near = np.maximum(ndimage.gaussian_filter(cover, 1.1), 1e-3)
    soft = np.stack([ndimage.gaussian_filter(c[..., i] * cover, 1.1) / near for i in range(3)], axis=-1)
    c = np.clip(c + (c - soft) * 0.75, 0, 1)
    c = np.clip((c - 0.5) * 1.10 + 0.5, 0, 1)
    grey = c.mean(axis=-1, keepdims=True)
    c = np.clip(grey + (c - grey) * 1.16, 0, 1)
    inside = ndimage.distance_transform_edt(alpha > 110)
    rim = np.clip(1 - inside / 1.8, 0, 1)[..., None]
    return (np.clip(c * (1 - rim * 0.45), 0, 1) * 255).astype(np.uint8)


def shrink(picture, ratio):
    if ratio == 1:
        return picture
    h, w = picture.shape[:2]
    size = max(1, round(w * ratio)), max(1, round(h * ratio))
    flat = picture.astype(np.float32)
    solid = flat[..., 3:4] / 255
    layers = np.dstack([flat[..., :3] * solid, flat[..., 3:]])
    small = np.dstack([np.asarray(Image.fromarray(layers[..., i]).resize(size, Image.LANCZOS)) for i in range(layers.shape[-1])])
    cover = np.maximum(small[..., 3:4] / 255, 1e-3)
    return np.clip(np.dstack([small[..., :3] / cover, small[..., 3:]]), 0, 255).astype(np.uint8)


def cells(sheet, side, count):
    return [sheet[(n // COLUMNS) * side:(n // COLUMNS + 1) * side, (n % COLUMNS) * side:(n % COLUMNS + 1) * side] for n in range(count)]


class Pages:
    def __init__(self):
        self.tiles = []

    def add(self, colour, mask):
        self.tiles.append((colour, mask))
        return len(self.tiles) - 1

    def lay(self):
        def fit(n):
            return math.ceil((n + PAD * 2) / 4) * 4

        order = sorted(range(len(self.tiles)), key=lambda i: -self.tiles[i][0].shape[0])
        spots, page, x, y, tall = {}, 0, 0, 0, 0
        for i in order:
            h, w = self.tiles[i][0].shape[:2]
            w, h = fit(w), fit(h)
            if x + w > PAGE:
                x, y, tall = 0, y + tall, 0
            if y + h > PAGE:
                page, x, y, tall = page + 1, 0, 0, 0
            spots[i] = (page, x + PAD, y + PAD)
            x, tall = x + w, max(tall, h)
        return spots, page + 1

    def save(self, out, name, exact=False):
        spots, count = self.lay()
        colour, mask = (np.zeros((count, PAGE, PAGE, 3), np.uint8) for _ in range(2))
        for i, (page, x, y) in spots.items():
            c, m = self.tiles[i]
            h, w = c.shape[:2]
            colour[page, y - PAD:y + h + PAD, x - PAD:x + w + PAD] = np.pad(c, ((PAD, PAD), (PAD, PAD), (0, 0)), mode='edge')
            mask[page, y - PAD:y + h + PAD, x - PAD:x + w + PAD] = np.pad(m, ((PAD, PAD), (PAD, PAD), (0, 0)), mode='edge')
        for old in out.glob(f'{name}_*.webp'):
            old.unlink()
        for n in range(count):
            Image.fromarray(colour[n]).save(out / f'{name}_{n}.webp', quality=88, method=4)
            Image.fromarray(mask[n]).save(out / f'{name}_{n}_mask.webp', quality=90, method=4, lossless=exact)
        return spots, count


def row(spots, i, tile, left, low):
    page, x, y = spots[i]
    h, w = tile.shape[:2]
    return [page, x, y, w, h, round(float(left), 4), round(float(low), 4)]


def nearest(rows, ways):
    def pick(i):
        start, way = i - i % ways, i % ways
        for off in range(ways):
            for side in (way + off, way - off):
                if rows[start + side % ways]:
                    return rows[start + side % ways]

    return [row or pick(i) for i, row in enumerate(rows)]


def main(folder, name, out, px, to=None, steps={}, painted=False):
    out.mkdir(parents=True, exist_ok=True)
    pages, clips, figures, shades, cut_off, ratio = Pages(), {}, [], [], {}, (to or px) / px
    ways = len(np.load(next(folder.glob('*.npy'))))
    for clip in (*CLIPS, *SITE_CLIPS):
        frames = sorted(p.stem for p in folder.glob(f'{clip}_*.npy'))
        if clip in SITE_CLIPS and not frames:
            continue
        clips[clip] = {'start': len(figures) // ways, 'frames': len(frames)}
        for frame in frames:
            sheet = np.asarray(Image.open(folder / f'{frame}.png').convert('RGBA'))
            marks = np.asarray(Image.open(next(folder.glob(f'{frame}_marks_*.png'))).convert('RGB'))
            shade = np.load(folder / f'{frame}.npy')
            shade = (np.clip((shade / 255 - 0.08) * 1.25, 0, 1) * 255).astype(np.uint8)
            side = sheet.shape[1] // min(COLUMNS, ways)
            step = steps.get(clip, 1)
            for way, (picture, mark, dark) in enumerate(zip(cells(sheet, side, ways), cells(marks, side, ways), shade)):
                if way % step:
                    figures.append(None)
                    shades.append(None)
                    continue
                ys, xs = np.nonzero(picture[..., 3] > 6)
                x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
                if min(x0, y0) == 0 or max(x1, y1) == side:
                    cut_off[clip] = cut_off.get(clip, 0) + 1
                body = shrink(picture[y0:y1, x0:x1], ratio)
                alpha = body[..., 3]
                signs = np.dstack([np.asarray(Image.fromarray(mark[y0:y1, x0:x1, i]).resize(alpha.shape[::-1], Image.BILINEAR)) for i in (1, 2)])
                figures.append((pages.add(bleed(body[..., :3] if painted else crisp(body[..., :3], alpha), alpha), np.dstack([alpha, signs])), (x0 - side / 2) / px, (side / 2 - y1) / px))
                ys, xs = np.nonzero(dark > 5)
                if not len(xs):
                    ys = xs = np.array([dark.shape[0] // 2])
                a0, a1, b0, b1 = max(0, int(xs.min()) - 2), int(xs.max()) + 3, max(0, int(ys.min()) - 2), int(ys.max()) + 3
                cut = dark[b0:b1, a0:a1]
                unit, half = 1 / SHADE_SCALE, dark.shape[0] / 2
                shades.append((pages.add(np.zeros((*cut.shape, 3), np.uint8), np.dstack([cut, cut * 0, cut * 0])), (a0 - half) * unit + SHADE_SHIFT[0], (b1 - half) * unit + SHADE_SHIFT[1]))
    figures, shades = (nearest(rows, ways) for rows in (figures, shades))
    spots, count = pages.save(out, name)
    info = {
        'ways': ways, 'scale': to or px, 'shadeScale': SHADE_SCALE, 'pages': count, 'clips': clips,
        'figures': [v for i, left, low in figures for v in row(spots, i, pages.tiles[i][0], left, low)],
        'shades': [v for i, left, low in shades for v in row(spots, i, pages.tiles[i][0], left, low)],
    }
    (out / f'{name}.json').write_text(json.dumps(info, separators=(',', ':')))
    print(name, 'pages', count, 'pictures', len(pages.tiles), 'download MB', round(sum(p.stat().st_size for p in out.glob(f'{name}_*')) / 1e6, 1), f'CUT OFF {cut_off}' if cut_off else '')


if __name__ == '__main__':
    options = dict(o.split('=') for o in sys.argv[5:] if '=' in o)
    main(pathlib.Path(sys.argv[1]), sys.argv[2], pathlib.Path(sys.argv[3]), int(sys.argv[4]), int(options.get('to', sys.argv[4])), {c: int(n) for c, n in (o.split('/') for o in sys.argv[5:] if '/' in o)}, options.get('painted') == '1')
