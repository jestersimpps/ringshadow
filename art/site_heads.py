"""Fits the painted turret heads onto their bases: python3 art/site_heads.py <turret> ... [look=<folder>]

Reads concepts/sites/<turret>_{whole,stand,heads}.png and writes source/<turret>_top/ with eight directions. Run site_sprites.py first: it uses the base alone for the standing turret."""
import json
import math
import pathlib
import sys
from dataclasses import dataclass

import numpy as np
from PIL import Image
from scipy import ndimage

from concepts import FACTIONS
from cut_concepts import matte
from paint_sites import FACTION_OF, OUT as PAINTED
from site_sprites import HERE, PX, bounds, cut_out, frame_of, settled, signs

COLUMNS, WAYS = 6, 8
SEEN = (6, 7, 0, 1, 2, 3, 4, 5)
KICK = (0.0, 0.09, 0.05, 0.02)
IDLE = (0.0,)
SQUASH = math.sin(0.96)
MOUNTS = pathlib.Path(__file__).parent.parent / 'src' / 'render' / 'flat' / 'turret-mounts.json'


@dataclass(frozen=True)
class Joint:
    """Shares of the pictures: where the base carries the head, where each view stands on it, the muzzle on the view that points left, and how much of the building's height the head takes."""
    seat: tuple[float, float]
    feet: tuple[tuple[float, float], ...]
    muzzle: tuple[float, float]
    tall: float


JOINTS = {
    'floodlamp': Joint((0.500, 0.305), ((0.124, 0.269), (0.379, 0.261), (0.647, 0.284), (0.884, 0.284), (0.124, 0.774), (0.353, 0.774), (0.579, 0.758), (0.832, 0.758)), (0.489, 0.276), 0.60),
    'stalk': Joint((0.500, 0.430), ((0.126, 0.292), (0.377, 0.295), (0.660, 0.300), (0.642, 0.806), (0.124, 0.806), (0.358, 0.806), (0.595, 0.806), (0.858, 0.800)), (0.521, 0.281), 0.55),
    'totem': Joint((0.500, 0.463), ((0.132, 0.390), (0.376, 0.390), (0.626, 0.387), (0.868, 0.387), (0.129, 0.877), (0.371, 0.877), (0.621, 0.877), (0.865, 0.877)), (0.553, 0.308), 0.47),
}
# The painter sometimes repeats a direction; its mirror image on the other side stands in.
MIRRORED = {'stalk': {3: 5}}


def views(name):
    """The eight views, each with the point it stands on."""
    rgba = matte(Image.open(PAINTED / f'{name}_heads.png'), FACTIONS[FACTION_OF[name]]['key'])
    high, wide = rgba.shape[:2]
    mask = rgba[..., 3] > 0.25
    labels, _ = ndimage.label(ndimage.binary_dilation(mask, iterations=5))
    centre = [((0.25 + 0.5 * (way // 4)) * high, (0.125 + 0.25 * (way % 4)) * wide) for way in range(WAYS)]
    owners = {}
    for piece in range(1, labels.max() + 1):
        y, x = ndimage.center_of_mass(labels == piece)
        owners[piece] = int(np.argmin([math.hypot(y - cy, (x - cx) * 0.8) for cy, cx in centre]))
    for way, (u, v) in enumerate(JOINTS[name].feet):
        source = MIRRORED.get(name, {}).get(way, way)
        view = rgba.copy()
        view[..., 3] *= np.isin(labels, [piece for piece, owner in owners.items() if owner == source])
        yield view if source == way else view[:, ::-1], (u * wide, v * high)


def laid(view, scale, pivot, to, side):
    solid = np.dstack([view[..., :3] * view[..., 3:], view[..., 3]])
    if scale < 1:
        solid = ndimage.gaussian_filter(solid, (0.42 / scale, 0.42 / scale, 0))
    rows, cols = np.mgrid[0:side, 0:side].astype(np.float32)
    at = [(rows - to[1]) / scale + pivot[1], (cols - to[0]) / scale + pivot[0]]
    small = np.dstack([ndimage.map_coordinates(solid[..., i], at, order=1, cval=0) for i in range(4)])
    return np.dstack([small[..., :3] / np.maximum(small[..., 3:], 1e-3), small[..., 3]])


def make(name, look=None):
    faction = FACTION_OF[name]
    frame = frame_of(name)
    seen = list(views(name))
    joint = JOINTS[name]
    top, foot = bounds(cut_out(name, 'whole')[..., 3])[2:]
    front = bounds(seen[0][0][..., 3])
    scale = frame.scale * joint.tall * (foot - top) / (front[3] - front[2])
    side_px = Image.open(PAINTED / f'{name}_whole.png').size
    pivot = (frame.across(joint.seat[0] * side_px[0]), frame.down(joint.seat[1] * side_px[1]))
    folder = HERE / 'source' / f'{name}_top'
    folder.mkdir(parents=True, exist_ok=True)
    side, rows = frame.side, math.ceil(WAYS / COLUMNS)
    strip = Image.new('RGB', (side * WAYS, side * 2), (58, 60, 76))
    for clip, kicks in (('idle', IDLE), ('attack', KICK)):
        for i, kick in enumerate(kicks):
            colour, marks = (np.zeros((side * rows, side * COLUMNS, n), np.float32) for n in (4, 3))
            for way in range(WAYS):
                a = way / WAYS * math.tau
                back = (pivot[0] - math.cos(a) * kick * PX, pivot[1] - math.sin(a) * kick * PX * SQUASH)
                view, foot = seen[SEEN[way]]
                flat = np.clip(laid(view, scale, foot, back, side), 0, 1)
                team, glow = signs(flat[..., :3], flat[..., 3], faction)
                grey = flat[..., :3].max(-1, keepdims=True) ** 1.5 * 0.80
                paint = settled(flat[..., :3]) * (1 - team[..., None]) + grey * team[..., None]
                window = (slice(way // COLUMNS * side, (way // COLUMNS + 1) * side), slice(way % COLUMNS * side, (way % COLUMNS + 1) * side))
                colour[window] = np.dstack([paint, flat[..., 3]])
                marks[window] = np.dstack([flat[..., 3], team, glow])
                if clip == 'idle' or i == 1:
                    tile = Image.fromarray((np.dstack([paint, flat[..., 3]]) * 255).astype(np.uint8), 'RGBA')
                    strip.paste(tile, (way * side, side * (clip == 'attack')), tile)
            Image.fromarray((colour * 255).astype(np.uint8), 'RGBA').save(folder / f'{clip}_{i:02d}.png')
            Image.fromarray((marks * 255).astype(np.uint8)).save(folder / f'{clip}_{i:02d}_marks_0001.png')
            np.save(folder / f'{clip}_{i:02d}.npy', np.pad(np.full((WAYS, 4, 4), 12, np.uint8), ((0, 0), (34, 34), (34, 34))))
    high, wide = seen[0][0].shape[:2]
    left_foot = joint.feet[2]
    mounts = json.loads(MOUNTS.read_text()) if MOUNTS.exists() else {}
    mounts[name] = {
        'across': round((pivot[0] - side / 2) / PX, 3),
        'up': round((side / 2 - pivot[1] + (left_foot[1] - joint.muzzle[1]) * high * scale) / PX, 3),
        'ahead': round((left_foot[0] - joint.muzzle[0]) * wide * scale / PX, 3),
    }
    MOUNTS.write_text(json.dumps(mounts, indent=2) + '\n')
    print(name, mounts[name], 'scale', round(scale, 3), flush=True)
    if look:
        strip.thumbnail((2400, 1200))
        strip.save(pathlib.Path(look) / f'{name}_top.jpg', quality=90)


if __name__ == '__main__':
    options = dict(a.split('=') for a in sys.argv[1:] if '=' in a)
    for turret in [a for a in sys.argv[1:] if '=' not in a]:
        make(turret, options.get('look'))
