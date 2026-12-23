"""Cuts the HUD portrait of each building from its painting: python3 art/site_portraits.py <building> ..."""
import pathlib
import sys

import numpy as np
from PIL import Image

from site_sprites import bounds, cut_out, settled

OUT = pathlib.Path(__file__).parent.parent / 'public' / 'art' / 'portraits'
SIDE = 320

for name in sys.argv[1:]:
    rgba = np.clip(cut_out(name, 'whole'), 0, 1)
    x0, x1, y0, y1 = bounds(rgba[..., 3])
    part = np.dstack([settled(rgba[..., :3]) ** 0.92, rgba[..., 3]])[y0:y1, x0:x1]
    picture = Image.fromarray((part * 255).astype(np.uint8), 'RGBA')
    picture.thumbnail((SIDE, SIDE), Image.LANCZOS)
    picture.save(OUT / f'{name}.png', optimize=True)
    print(name, picture.size)
