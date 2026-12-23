"""Turns the painted buildings into animated sprites: python3 art/site_sprites.py <building> ... [look=<folder for contact sheets>]

Reads concepts/sites/<building>_{whole,half,ruin}.png and writes source/<building>/ in the same form as the photographed units, ready for pack_sprites.py."""
import json
import math
import pathlib
import shutil
import sys
from dataclasses import dataclass

import numpy as np
from PIL import Image
from scipy import ndimage

from blockouts import COS, SIN
from concepts import FACTIONS
from cut_concepts import matte
from paint_sites import FACTION_OF, OUT as PAINTED
from site_blocks import SITE_BLOCKS
from site_motions import MOTIONS, Bob, Sway, Swell

HERE = pathlib.Path(__file__).parent
PX = 96
SHADE_SCALE, SHADE_SHIFT = 72 / 2.6, np.array([0.26, 0.17])
RISE, DEEP = math.cos(0.96), math.sin(0.96)
SLOPE = np.array([34 / 48, 22 / 48])
FRAMES = {'idle': 8, 'work': 8, 'build': 8, 'death': 9}
SIZES = json.loads((HERE / 'site_sizes.json').read_text())
@dataclass(frozen=True)
class Plot:
    """How large the block model of a building is on screen, in tiles, measured from the middle of its plot."""
    left: float
    right: float
    top: float
    foot: float

    @property
    def wide(self):
        return self.right - self.left


def plot_of(name):
    points = np.concatenate([np.array(face) for face in SITE_BLOCKS[name]()])
    down = points[:, 2] * SIN - points[:, 1] * COS
    return Plot(points[:, 0].min(), points[:, 0].max(), down.min(), down.max())


def cut_out(name, state):
    rgba = matte(Image.open(PAINTED / f'{name}_{state}.png'), FACTIONS[FACTION_OF[name]]['key'])
    labels, count = ndimage.label(ndimage.binary_dilation(rgba[..., 3] > 0.3, iterations=6))
    sizes = ndimage.sum(rgba[..., 3] > 0.3, labels, range(1, count + 1))
    dust = np.isin(labels, [i + 1 for i, size in enumerate(sizes) if size < 60])
    rgba[..., 3] *= ~dust
    return rgba


def bounds(alpha):
    ys, xs = np.nonzero(alpha > 0.3)
    return xs.min(), xs.max() + 1, ys.min(), ys.max() + 1


@dataclass(frozen=True)
class Frame:
    """How the painting is laid on the square cell."""
    side: int
    scale: float
    middle: float
    bottom: float
    foot: float

    def across(self, x):
        return (x - self.middle) * self.scale + self.side / 2

    def down(self, y):
        return (y - self.bottom) * self.scale + self.foot


def frame_of(name):
    plot = plot_of(name)
    x0, x1, y0, y1 = bounds(cut_out(name, 'whole')[..., 3])
    scale = plot.wide * PX / (x1 - x0)
    reach = max(plot.wide / 2 + abs(plot.left + plot.right) / 2, plot.foot, (y1 - y0) * scale / PX - plot.foot)
    side = math.ceil(reach + 0.35) * PX * 2
    return Frame(side, scale, (x0 + x1) / 2 - (plot.left + plot.right) / 2 * PX / scale, y1, side / 2 + plot.foot * PX)


def placed(rgba, frame):
    """Lays a painting on the square cell so it covers exactly the outline of its block model."""
    side, scale, middle, foot, y1 = frame.side, frame.scale, frame.middle, frame.foot, frame.bottom
    solid = np.dstack([rgba[..., :3] * rgba[..., 3:], rgba[..., 3]])
    if scale < 1:
        solid = ndimage.gaussian_filter(solid, (0.42 / scale, 0.42 / scale, 0))
    rows, cols = np.mgrid[0:side, 0:side].astype(np.float32)
    at = [(rows - foot) / scale + y1, (cols - side / 2) / scale + middle]
    small = np.dstack([ndimage.map_coordinates(solid[..., i], at, order=1, cval=0) for i in range(4)])
    return np.dstack([small[..., :3] / np.maximum(small[..., 3:], 1e-3), small[..., 3]])


def sampled(picture, rows, cols):
    solid = np.dstack([picture[..., :3] * picture[..., 3:4], picture[..., 3:]])
    moved = np.dstack([ndimage.map_coordinates(solid[..., i], [rows, cols], order=1, cval=0) for i in range(solid.shape[-1])])
    return np.dstack([moved[..., :3] / np.maximum(moved[..., 3:4], 1e-3), moved[..., 3:]])


def moved(picture, motions, t, heat, spot):
    """Bends the picture. Motions give places in the painting as shares of its width and height."""
    side = len(picture)
    rows, cols = np.mgrid[0:side, 0:side].astype(np.float32)
    dy, dx = np.zeros_like(rows), np.zeros_like(cols)
    for m in motions:
        cx, cy, reach = *spot(m.x, m.y), m.reach * spot.wide
        away_x, away_y = cols - cx, rows - cy
        beat = math.sin(math.tau * (t * m.beats + m.phase)) * (m.idle + (m.work - m.idle) * heat)
        if isinstance(m, Bob):
            ax, ay = m.along[0] * spot.wide, m.along[1] * spot.wide
            k = np.clip((away_x * ax + away_y * ay) / max(ax * ax + ay * ay, 1e-3), -1, 1)
            near = np.clip(2 - 2 * np.hypot(away_x - k * ax, away_y - k * ay) / reach, 0, 1)
            dy += near * near * (3 - 2 * near) * beat * spot.wide
            continue
        near = np.clip(1 - np.hypot(away_x, away_y) / reach, 0, 1)
        near = near * near * (3 - 2 * near)
        if isinstance(m, Swell):
            dx -= near * beat * away_x
            dy -= near * beat * away_y
        if isinstance(m, Sway):
            far = np.clip(np.hypot(away_x, away_y) / reach, 0, 1) * np.clip(4 * (1 - np.hypot(away_x, away_y) / reach), 0, 1)
            along = np.clip((away_x * m.toward[0] + away_y * m.toward[1]) / (np.hypot(away_x, away_y) + 1e-3), 0, 1)
            dx += far * along * beat * away_y
            dy -= far * along * beat * away_x
    return sampled(picture, rows + dy, cols + dx)


def shards(side, count, seed):
    """Splits the cell into irregular patches. Returns the patch of every pixel and the patch centres."""
    rng = np.random.default_rng(seed)
    centres = rng.uniform(0, side, (count, 2))
    rows, cols = np.mgrid[0:side, 0:side]
    wobble = ndimage.gaussian_filter(rng.standard_normal((2, side, side)), (0, 5, 5)) * 60
    spots = np.stack([rows + wobble[0], cols + wobble[1]], axis=-1)
    return np.argmin(((spots[:, :, None] - centres[None, None]) ** 2).sum(-1), axis=-1), centres, rng


def over(top, under):
    a = top[..., 3:4]
    alpha = a + under[..., 3:4] * (1 - a)
    share = a / np.maximum(alpha, 1e-3)
    return np.dstack([top[..., :3] * share + under[..., :3] * (1 - share), alpha, top[..., 4:] * share + under[..., 4:] * (1 - share)])


def shown(picture, keep):
    out = picture.copy()
    out[..., 3] *= keep
    return out


def risen(whole, half, t, patches, foot, high):
    """First the half-built stage comes up from the ground, then patch after patch of the finished one."""
    patch, centres, rng = patches
    lift = np.clip((foot - centres[:, 0]) / high, 0, 1)
    used = np.unique(patch[(whole[..., 3] > 0.3) | (half[..., 3] > 0.3)])
    rough = lift * 0.75 + rng.permuted(np.linspace(0, 0.25, len(centres)))
    order = np.full(len(centres), 1.0)
    order[used[np.argsort(rough[used])]] = np.linspace(0, 1, len(used))
    early, late = np.clip(t / 0.42, 0, 1), np.clip((t - 0.42) / 0.58, 0, 1)
    done = order[patch] <= late * 1.02 - 0.01
    first = shown(half, ((order[patch] <= 0.14 + early * 0.9) & ~done) * 1.0)
    return over(shown(whole, done * 1.0), first)


def broken(whole, ruin, t, patches, foot):
    """The standing building comes apart in patches that drop to the ground, and the ruin is left."""
    patch, centres, _ = patches
    side = len(whole)
    rng = np.random.default_rng(5)
    delay, push, spin = rng.uniform(0, 0.25, len(centres)), rng.uniform(-0.10, 0.10, len(centres)), rng.uniform(-0.9, 0.9, len(centres))
    out = shown(ruin, float(np.clip((t - 0.25) / 0.35, 0, 1)))
    rows, cols = np.mgrid[0:side, 0:side].astype(np.float32)
    solid = whole[..., 3] > 0.3
    low = np.where(solid.any(0), side - 1 - np.argmax(solid[::-1], axis=0), foot - side * 0.06)
    floor = ndimage.gaussian_filter1d(low.astype(np.float32), 9) + ndimage.gaussian_filter1d(rng.standard_normal(side), 2) * 5
    for i in np.argsort(-centres[:, 0]):
        cy, cx = centres[i]
        k = max(0.0, (t - delay[i]) / 0.62)
        if k >= 1 or not (patch == i).any():
            continue
        fall = min((k ** 2) * side * 0.55, max(0.0, foot - side * 0.05 - cy))
        a = spin[i] * k
        y, x = rows - (cy + fall), cols - (cx + push[i] * side * k)
        back_y, back_x = y * math.cos(a) - x * math.sin(a) + cy, y * math.sin(a) + x * math.cos(a) + cx
        here = ndimage.map_coordinates((patch == i).astype(np.float32), [back_y, back_x], order=1)
        piece = shown(sampled(whole, back_y, back_x), here * np.clip(floor[None] + 4 - rows, 0, 1) * min(1.0, (1 - k) * 3))
        out = over(piece, out)
    return out


def signs(rgb, alpha, faction):
    """Which pixels carry the owner's colour and which ones shine."""
    r, g, b = (rgb[..., i] for i in range(3))
    most, least = rgb.max(-1), rgb.min(-1)
    vivid = (most - least) / np.maximum(most, 0.05)
    hue = np.where(most == r, (g - b) / np.maximum(most - least, 1e-3), 9)
    team = np.clip((vivid - 0.70) * 7, 0, 1) * np.clip((most - 0.34) * 6, 0, 1) * np.clip(1 - abs(hue - 0.44) * 3.4, 0, 1)
    team = ndimage.gaussian_filter(ndimage.median_filter(team, 3), 0.6)
    if faction == 'gloam':
        glow = np.clip((np.minimum(r, g) - b - 0.22) * 2.6, 0, 1) * np.clip((most - 0.45) * 3, 0, 1)
    elif faction == 'keth':
        glow = np.clip((np.minimum(g, b) - r - 0.10) * 3.2, 0, 1)
    else:
        glow = np.maximum(np.clip((most - 0.93) * 12, 0, 1) * np.clip((r - b - 0.12) * 4, 0, 1), np.clip((np.minimum(g, b) - r - 0.14) * 3.2, 0, 1))
    return team * alpha, glow * alpha * (1 - team)


def settled(rgb):
    """Brings the studio light of the painting down to the light on the battlefield."""
    grey = rgb.mean(-1, keepdims=True)
    return np.clip((grey + (rgb - grey) * 0.90) ** 1.12 * 0.84, 0, 1)


def grown(clip, t):
    """How much of the footprint is covered: building starts at the front edge, and a ruin lies flat there."""
    if clip == 'death':
        return 1 - 0.55 * min(1.0, t / 0.6)
    return min(1.0, 0.15 + 0.85 * t / 0.6) if clip == 'build' else 1.0


def shadow(alpha, tall, tiles, covered=1.0):
    """Sweeps the outline away from the sun, slice by slice."""
    span = round((tiles * 2 + tall * 2 + 1.5) * SHADE_SCALE / 2) * 2
    ys, xs = np.nonzero(alpha > 0.3)
    if not len(ys):
        return np.zeros((1, span, span), np.uint8)
    top, foot, middle = ys.min(), ys.max(), alpha.shape[1] / 2
    dark, touch = np.zeros((span, span), np.float32), np.zeros((span, span), np.float32)
    north, east = np.mgrid[0:span, 0:span].astype(np.float32)
    north, east = (span / 2 - north) / SHADE_SCALE + SHADE_SHIFT[1], (east - span / 2) / SHADE_SCALE + SHADE_SHIFT[0]
    high = tall * (foot - top) / max(1, foot - top)
    for z in np.arange(0, high, 0.05):
        line = alpha[int(foot - (foot - top) * z / max(high, 1e-3))] > 0.3
        if not line.any():
            continue
        wide = np.flatnonzero(line)
        full = min(tiles * 0.46, (wide[-1] - wide[0]) / PX * 0.40)
        deep = full * covered
        x, y = east - z * SLOPE[0], north - z * SLOPE[1]
        inside = line[np.clip((x * PX + middle).astype(int), 0, len(line) - 1)] & (abs(x * PX) < middle - 1)
        centre = (wide[0] + wide[-1]) / 2 - middle
        half = max(8.0, (wide[-1] - wide[0]) / 2)
        round_ = np.sqrt(np.clip(1 - ((x * PX - centre) / (half * 1.04)) ** 2, 0, 1)) * deep
        cast = inside & (abs(y + full - deep) < round_)
        dark = np.maximum(dark, cast)
        if z < 0.3:
            touch = np.maximum(touch, cast)
    dark = np.maximum(ndimage.gaussian_filter(dark, 1.1), ndimage.gaussian_filter(touch, 4) * 0.75)
    return (np.clip(dark, 0, 1) * 255).astype(np.uint8)[None]


class Spot:
    """Finds a place given as a share of the painted building."""

    def __init__(self, alpha):
        self.left, right, self.top, self.foot = bounds(alpha)
        self.wide = right - self.left

    def __call__(self, x, y):
        return self.left + x * self.wide, self.top + y * (self.foot - self.top)


def make(name, look=None):
    size = SIZES[name]
    faction, tiles, tall = FACTION_OF[name], plot_of(name).wide, size['height']
    paintings = {state: cut_out(name, state) for state in ('whole', 'half', 'ruin')}
    frame = frame_of(name)
    side = frame.side
    states = {}
    for state, painting in paintings.items():
        flat = placed(painting, frame)
        states[state] = np.dstack([flat, *signs(flat[..., :3], flat[..., 3], faction)])
    spot = Spot(states['whole'][..., 3])
    standing = states['whole']
    if (PAINTED / f'{name}_stand.png').exists():
        flat = placed(cut_out(name, 'stand'), frame)
        standing = np.dstack([flat, *signs(flat[..., :3], flat[..., 3], faction)])
    patches = shards(side, 46, sum(map(ord, name)))
    folder = HERE / 'source' / name
    if folder.exists():
        old = HERE / 'source' / f'{name}_sculpt'
        if old.exists():
            for f in folder.iterdir():
                f.unlink()
        else:
            shutil.move(folder, old)
    folder.mkdir(parents=True, exist_ok=True)
    strip = []
    for clip, count in FRAMES.items():
        for i in range(count):
            t = i / count if clip in ('idle', 'work') else i / (count - 1)
            if clip == 'build':
                frame = risen(states['whole'], states['half'], t, patches, spot.foot, spot.foot - spot.top)
            elif clip == 'death':
                frame = broken(states['whole'], states['ruin'], t, patches, spot.foot)
            else:
                frame = moved(standing, MOTIONS.get(name, ()), t, float(clip == 'work'), spot)
            frame = np.clip(frame, 0, 1)
            stem = f'{clip}_{i:02d}'
            team = frame[..., 4:5]
            grey = frame[..., :3].max(-1, keepdims=True) ** 1.5 * 0.80
            colour = settled(frame[..., :3]) * (1 - team) + grey * team
            Image.fromarray((np.dstack([colour, frame[..., 3]]) * 255).astype(np.uint8), 'RGBA').save(folder / f'{stem}.png')
            marks = np.dstack([frame[..., 3], frame[..., 4], frame[..., 5]])
            Image.fromarray((marks * 255).astype(np.uint8)).save(folder / f'{stem}_marks_0001.png')
            filled = (frame[..., 3] > 0.3).any(1)
            share = np.count_nonzero(filled) / max(1, spot.foot - spot.top)
            np.save(folder / f'{stem}.npy', shadow(frame[..., 3], tall * min(1.0, share), tiles, grown(clip, t)))
            strip.append(np.dstack([frame[..., :3], frame[..., 3]]))
    print(name, side, 'px cell', len(strip), 'frames', flush=True)
    if look:
        sheet = Image.new('RGB', (side * 6, side * math.ceil(len(strip) / 6)), (58, 60, 76))
        for n, frame in enumerate(strip):
            tile = Image.fromarray((frame * 255).astype(np.uint8), 'RGBA')
            sheet.paste(tile, (n % 6 * side, n // 6 * side), tile)
        sheet.thumbnail((2400, 2400))
        sheet.save(pathlib.Path(look) / f'{name}_painted.jpg', quality=90)


if __name__ == '__main__':
    options = dict(a.split('=') for a in sys.argv[1:] if '=' in a)
    for building in [a for a in sys.argv[1:] if '=' not in a]:
        make(building, options.get('look'))
