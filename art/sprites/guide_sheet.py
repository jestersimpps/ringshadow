"""Turns large sculpt photographs into a field guide sheet. Usage: guide_sheet.py <unit> <shots folder> <way> <cell metres> <walk,walk,walk,walk,ready,strike,special,end> <still> [buried=<frame>]"""
import json
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

PROJECT = pathlib.Path(__file__).parent.parent.parent
MANIFEST = PROJECT / 'src' / 'guide' / 'frames.json'
TARGET = PROJECT / 'public' / 'guide'
TEAM = np.array([0.93, 0.36, 0.06])
WAYS, ROW = 12, 6
GUIDE_METRE = 70
COLUMNS, STILL, PAD = 4, 420, 4
LOOK_HEIGHT, PITCH = 0.3, 0.96


def view(folder, name, way):
    def cut(path, mode):
        image = Image.open(path).convert(mode)
        side = image.size[0] // ROW
        x, y = way % ROW * side, way // ROW * side
        return np.asarray(image.crop((x, y, x + side, y + side))).astype(float) / 255
    paint, marks = cut(folder / f'{name}.png', 'RGBA'), cut(next(folder.glob(f'{name}_marks_*')), 'RGB')
    team, grey = marks[..., 1:2], paint[..., :3].mean(axis=-1, keepdims=True)
    return np.concatenate([paint[..., :3] * (1 - team) + np.clip(grey * TEAM * 1.75, 0, 1) * team, paint[..., 3:]], axis=-1)


def mound(frame, metre):
    """Loose sand heaped against whatever sticks out: grainy, lit from the left, ragged at the rim, covering the lower edges."""
    side = frame.shape[0]
    solid = ndimage.binary_opening(frame[..., 3] > 0.4, iterations=max(1, round(metre * 0.012)))
    noise = np.random.default_rng(5).random((side, side))
    rough = ndimage.gaussian_filter(noise, metre * 0.035)
    rough = (rough - rough.min()) / (rough.max() - rough.min())
    grains = ndimage.gaussian_filter(noise, 1.1)
    grains = (grains - 0.5) * 3.2
    far = ndimage.distance_transform_edt(~ndimage.shift(solid, (metre * 0.07, 0), order=0), sampling=(1.7, 1.0)) / metre
    height = 1 - far / 0.34 + (rough - 0.5) * 0.45
    slope = np.gradient(ndimage.gaussian_filter(height, metre * 0.02), axis=1) * metre
    light = 0.84 + np.clip(slope * 0.09, -0.24, 0.18) + grains * 0.16 + (rough - 0.5) * 0.2
    sand = np.clip(np.array([0.68, 0.65, 0.58]) * light[..., None], 0, 1)
    alpha = np.clip(height * 5 + grains * 0.5, 0, 1)[..., None]
    inner = ndimage.shift(ndimage.gaussian_filter(solid.astype(float), metre * 0.025), (-metre * 0.10, 0), order=1)
    over = frame[..., 3:] * solid[..., None] * np.clip(inner * 4 - 1.4 + (rough - 0.5) * 1.2, 0, 1)[..., None]
    out = alpha + over - alpha * over
    rgb = frame[..., :3] * over + sand * alpha * (1 - over)
    return np.concatenate([rgb / np.maximum(out, 1e-6), out], axis=-1)


def bounds(frames):
    seen = np.max([f[..., 3] for f in frames], axis=0) > 0.05
    ys, xs = np.nonzero(seen)
    return max(0, ys.min() - PAD), ys.max() + PAD, max(0, xs.min() - PAD), xs.max() + PAD


def picture(frame):
    return Image.fromarray((np.clip(frame, 0, 1) * 255).astype(np.uint8), 'RGBA')


def main():
    unit, folder, way, metres = sys.argv[1], pathlib.Path(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4])
    names, buried = sys.argv[5].split(','), [a.split('=')[1] for a in sys.argv if a.startswith('buried=')]
    shots = {name: view(folder, name, way) for name in {*names, sys.argv[6]}}
    side = next(iter(shots.values())).shape[0]
    metre = side / metres
    frames = [mound(shots[n], metre) if n in buried else shots[n] for n in names]
    y0, y1, x0, x1 = bounds(frames)
    cell = (int(x1 - x0), int(y1 - y0))
    sheet = Image.new('RGBA', (cell[0] * COLUMNS, cell[1] * 2))
    for i, frame in enumerate(frames):
        sheet.paste(picture(frame[y0:y1, x0:x1]), (i % COLUMNS * cell[0], i // COLUMNS * cell[1]))
    sheet.save(TARGET / 'act' / f'{unit}.webp', quality=86, method=5)
    a, b, c, d = bounds([shots[sys.argv[6]]])
    still = picture(shots[sys.argv[6]][a:b, c:d])
    still.thumbnail((STILL, STILL), Image.LANCZOS)
    still.save(TARGET / 'still' / f'{unit}.webp', quality=88, method=5)
    ys, xs = np.nonzero(frames[4][..., 3] > 0.5)
    tall = int(np.ptp(np.nonzero(frames[1][..., 3] > 0.05)[0]))
    centre, floor = side / 2, side / 2 + LOOK_HEIGHT * np.cos(PITCH) * metre
    entry = {'cell': cell, 'anchor': [round(centre - x0), round(floor - y0)], 'tall': tall, 'muzzle': [round(float(xs.min() - centre)), round(float(ys[xs.argmin()] - floor))], 'size': round(tall * GUIDE_METRE / metre), 'still': still.size}
    manifest = json.loads(MANIFEST.read_text())
    manifest[unit] = entry
    MANIFEST.write_text(json.dumps(manifest, separators=(',', ':')))
    print(unit, entry)


if __name__ == '__main__':
    main()
