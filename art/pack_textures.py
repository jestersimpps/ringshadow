"""Turns the painted sources into the strips the game samples: python3 art/pack_textures.py"""
import pathlib
import subprocess
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).parent
SKINS = ROOT.parent / 'src' / 'ui' / 'skins'
SOURCE = ROOT / 'source'
OUT = ROOT.parent / 'public' / 'art'
MATERIALS = ['plate', 'steel', 'fabric', 'chitin', 'flesh', 'bone', 'lacquer', 'cloak', 'hide', 'stone', 'deck']
STRENGTH = {'plate': 2.4, 'chitin': 2.2, 'lacquer': 2.2, 'stone': 2.8, 'bone': 1.6}


def load(name, size):
    return Image.open(SOURCE / f'{name}.png').convert('RGB').resize((size, size), Image.LANCZOS)


def blur(channel, radius):
    size = channel.shape[0]
    tiled = np.tile(channel, (3, 3))
    image = Image.fromarray(np.clip(tiled * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(image, dtype=np.float32)[size:2 * size, size:2 * size] / 255


def normals(height, strength):
    dx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * strength
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * strength
    length = np.sqrt(dx * dx + dy * dy + 1)
    return dx / length, dy / length


def grey(image):
    return np.asarray(image.convert('L'), dtype=np.float32) / 255


def write(rows, name, quality):
    path = OUT / f'{name}.png'
    Image.fromarray(np.concatenate(rows, axis=0)).save(path)
    subprocess.run(['magick', str(path), '-quality', str(quality), '-define', 'webp:method=6', str(OUT / f'{name}.webp')], check=True)
    path.unlink()


def materials(size=512):
    rows = []
    for name in MATERIALS:
        tone = grey(load(name, size))
        flat = tone - blur(tone, size / 6) + 0.5
        spread = max(0.05, float(flat.std()))
        detail = np.clip(0.5 + (flat - flat.mean()) * min(2.2, 0.15 / spread), 0, 1)
        nx, ny = normals(blur(detail, 0.8), STRENGTH.get(name, 2.0))
        rows.append((np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, detail], -1) * 255 + 0.5).astype(np.uint8))
    flat = np.zeros((size, size, 3), np.uint8)
    flat[:] = (128, 128, 128)
    rows.append(flat)
    write(rows, 'materials', 92)


GRADE = {
    'dune': ((0.60, 0.47, 0.33), (0.55, 0.42, 0.30), (0.50, 0.34, 0.25)),
    'ash': ((0.47, 0.48, 0.45), (0.44, 0.45, 0.44), (0.33, 0.35, 0.37)),
    'rust': ((0.47, 0.31, 0.25), (0.43, 0.28, 0.23), (0.36, 0.22, 0.20)),
}
CONTRAST = {'ground': 0.62, 'rough': 0.46, 'cliff': 0.72}


def terrain(theme, size=1024):
    colour, relief = [], []
    for i, layer in enumerate(('ground', 'rough', 'cliff')):
        image = load(f'{theme}_{layer}', size)
        rgb = np.asarray(image, dtype=np.float32) / 255
        low = np.stack([blur(rgb[..., c], size / 5) for c in range(3)], -1)
        rgb = np.clip(rgb - (low - low.mean((0, 1))) * 0.8, 0, 1)
        tone = rgb.mean(-1)
        mean = np.array(GRADE[theme][i], dtype=np.float32)
        muted = (rgb - rgb.mean((0, 1))) * 0.45 + (tone - tone.mean())[..., None] * 0.55
        graded = np.clip(mean + muted * CONTRAST[layer], 0, 1)
        colour.append((graded * 255 + 0.5).astype(np.uint8))
        nx, ny = normals(blur(tone, 1.2), 3.2)
        relief.append((np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, tone], -1) * 255 + 0.5).astype(np.uint8))
    write(colour, theme, 84)
    write(relief, f'{theme}_relief', 84)


CONSOLES = {'lamplighter': ('plate', (47, 49, 34), 0.9), 'gloam': ('chitin', (45, 35, 58), 0.62), 'keth': ('lacquer', (17, 54, 55), 0.6)}


def consoles(size=512):
    for faction, (name, tint, strength) in CONSOLES.items():
        tone = np.asarray(load(name, size), dtype=np.float32).mean(-1) / 255
        tone = np.clip(1 + (tone - np.median(tone)) * 1.7 * strength, 0.35, 1.55)
        shade = np.clip(np.array(tint, dtype=np.float32) * tone[..., None], 0, 255)
        Image.fromarray(shade.astype(np.uint8)).save(SKINS / f'{faction}.webp', quality=80, method=6)


if __name__ == '__main__':
    for name, faction in (('corps', 'lamplighter'), ('gloam', 'gloam'), ('keth', 'keth')):
        painting = Image.open(SOURCE / f'key_{name}.png').convert('RGB')
        painting.thumbnail((1100, 1100), Image.LANCZOS)
        painting.save(OUT / f'key_{faction}.webp', quality=84, method=6)
    consoles()
    with ProcessPoolExecutor(2) as pool:
        jobs = [pool.submit(materials), *(pool.submit(terrain, theme) for theme in GRADE)]
        for job in jobs:
            job.result()
