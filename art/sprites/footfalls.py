"""Finds where and when every foot comes down in a unit's walk, for footprints and dust. Run with: blender -b --python art/sprites/footfalls.py -- <out.json> <unit> [unit ...]"""
import importlib
import json
import pathlib
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
sys.dont_write_bytecode = True
from rig import deform

TOUCHING = 0.04
APART = 0.13
FEWEST = 4


def bodies(moves, count, act):
    skins = moves.skins()
    for i in range(count):
        pose = act(i / count)
        yield np.concatenate([deform(skin, pose.bones) for skin in skins] + [flesh for flesh, _, _ in moves.soft(pose)])


def spots(points):
    """Groups the points on the ground into feet: (middle, size) each."""
    left, found = points[points[:, 2] < TOUCHING][:, :2], []
    while len(left):
        seed, grown = left[:1], None
        while grown is None or len(seed) > grown:
            grown = len(seed)
            low, high = seed.min(axis=0) - APART / 2, seed.max(axis=0) + APART / 2
            seed = left[((left >= low) & (left <= high)).all(axis=1)]
        if len(seed) >= FEWEST:
            found.append(((seed.min(axis=0) + seed.max(axis=0)) / 2, float(np.ptp(seed, axis=0).max())))
        inside = ((left >= seed.min(axis=0)) & (left <= seed.max(axis=0))).all(axis=1)
        left = left[~inside]
    return found


def footfalls(unit):
    moves = importlib.import_module(f'{unit}_moves')
    # Low bellies and trailing toes confuse the ground scan. For the
    # runners, sample each ankle at its actual planted beat instead.
    if unit in ('wirehound', 'quillback', 'skitter'):
        falls = []
        skitter = unit == 'skitter'
        beats = moves.BEAT if skitter else moves.BEATS
        stance = moves.GROUNDED if skitter else (0.34 if unit == 'wirehound' else 0.46)
        for leg, beat in beats.items():
            x, y, _ = moves.LEGS[leg][1]
            if skitter:
                x += 0.02 if leg == 'front' else 0.03 if leg.startswith('mid') else 0.05
                y *= 0.92
            size = 0.14 if unit == 'wirehound' else 0.22
            falls.append([beat, round(float(x + moves.STRIDE * stance / 2), 2), round(float(y), 2), size])
        return falls
    act, count, _ = moves.CLIPS['run']
    frames = [spots(points) for points in bodies(moves, count, act)]
    falls = []
    for i, feet in enumerate(frames):
        before = [middle for middle, _ in frames[i - 1]]
        for middle, size in feet:
            carried = any(abs(middle[1] - b[1]) < 0.09 and -0.05 < b[0] - middle[0] < 0.30 for b in before)
            if not carried:
                falls.append([round(i / count, 3), round(float(middle[0]), 2), round(float(middle[1]), 2), round(max(0.06, size), 2)])
    return falls


out, units = pathlib.Path(sys.argv[sys.argv.index('--') + 1]), sys.argv[sys.argv.index('--') + 2:]
found = {}
for unit in units:
    found[unit] = footfalls(unit)
    print('FEET', unit, len(found[unit]), found[unit], flush=True)
out.write_text(json.dumps(found))
