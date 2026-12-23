"""Paints map objects, ground and centrepieces: python3 art/paint_places.py <sheet|ground|plate> ..."""
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

from blockouts import sheet as blockout
from place_blocks import BLOCKS
from plate_blocks import PLANS, plan
from place_designs import DECALS, GROUNDS, LOOK, PLATES, SHEETS

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / 'biomes' / 'places'
LIMIT = 540
CANVAS = {(4, 3): (1448, 1086), (3, 3): (1254, 1254), (2, 2): (1254, 1254)}
WORKERS = 3
GUIDE = (
    'The attached picture is a plain grey 3D block model made with the exact game camera, laid out in the exact grid. Paint every object over its own block: same camera, same angle, same proportions, same place. '
    'The camera looks down steeply, so ROOFS AND TOP FACES ARE LARGE and walls are short and foreshortened, exactly as in the blocks. Every structure stands SQUARE TO THE CAMERA like a building in a top-down factory game: its front wall runs exactly horizontal across the picture, its roof edges are horizontal and vertical, its left and right side walls are not visible at all. Do not turn anything towards the viewer and do not make the walls taller. The grey blocks and the dark background are only a guide and must not show. '
)
ORIGINAL = 'An original design for an original strategy game; it does not resemble any place, vehicle or character from a film, comic or other game. No people, no letters, no numbers, no readable signs, no watermark. '
STYLE = 'Painterly realistic pre-rendered game art, extremely detailed, rich worn materials, crisp readable silhouettes, warm light from the upper left, cool blue dusk in the shadows. Not a cartoon, no black outlines. '


def guided(name):
    return name in SHEETS and all(item in BLOCKS for item in SHEETS[name][2])


def prompt(name):
    if name in SHEETS:
        place, (columns, rows), objects = SHEETS[name]
        listed = ' '.join(f'({i}) {text}.' for i, text in enumerate(objects.values(), 1))
        shape = {(3, 2): 'landscape 3:2', (2, 1): 'landscape 3:2', (3, 3): 'square 1:1', (2, 2): 'square 1:1'}.get((columns, rows), 'landscape 4:3')
        return (
            f'A game sprite sheet, {shape}, with a fully transparent background (real alpha). Exactly {len(objects)} separate objects in an even grid of {columns} columns and {rows} rows, each centred in its own cell with wide empty gaps, nothing touching or crossing into another cell. '
            'Steep orthographic strategy-game camera looking down from 55 degrees above the horizon: we see roofs and tops first, then the front sides. No ground plane, no drop shadow, no grid lines. '
            f'{GUIDE if guided(name) else ""}{STYLE}{ORIGINAL}{"PLACE: " + LOOK[place] if place else ""}OBJECTS in reading order: {listed}'
        )
    if name in DECALS:
        place, (columns, rows), objects = DECALS[name]
        listed = ' '.join(f'({i}) {text}.' for i, text in enumerate(objects.values(), 1))
        return (
            f'A sheet of ground details for a game map, landscape 4:3, with a fully transparent background (real alpha). Exactly {len(objects)} separate details in an even grid of {columns} columns and {rows} rows, each centred in its own cell with wide empty gaps, nothing touching. '
            'Every one is COMPLETELY FLAT and seen from STRAIGHT ABOVE, like a photograph taken by a drone pointing directly down: circles are perfect circles, no side faces, no height, no steam, no drop shadow. Irregular soft edges that blend into any ground. Middle to dark tones, muted. '
            f'{STYLE}{ORIGINAL}{"PLACE: " + LOOK[place] if place else ""}DETAILS in reading order: {listed}'
        )
    if name in GROUNDS:
        (a, b), (c, d) = GROUNDS[name]
        view = 'seen straight on' if name == 'cliffs' else 'seen from straight above'
        return (
            f'One square texture atlas split exactly in the middle into 2 by 2 equal square textures, {view}, each filling its quarter edge to edge, no gaps, no frames, no text. Each quarter shows about 12 by 12 metres. '
            'Even diffuse light, middle to dark tones, low contrast so small units stay readable on top, very fine realistic painted detail, varied and irregular with no single eye-catching feature, no large or tall objects, no people. '
            f'{ORIGINAL}TOP LEFT: {a}. TOP RIGHT: {b}. BOTTOM LEFT: {c}. BOTTOM RIGHT: {d}.'
        )
    return (
        'One wide 16:9 painted ground plate for a strategy game battlefield, about 32 metres wide. Orthographic camera looking steeply down from 55 degrees above the horizon, no horizon, no sky, no perspective convergence. '
        f'No units, no interface, no frame. Edges fade into plain worn paving. {STYLE}{ORIGINAL}{PLATES[name]}'
    )


def paint(name):
    start = time.time()
    text = f'Use your built-in image generation tool (not the imagegen skill) to create ONE image, then copy the resulting PNG into the current directory as out.png. Do nothing else.\n\nImage: {prompt(name)}'
    with tempfile.TemporaryDirectory() as work:
        guide = []
        if guided(name):
            _, (columns, rows), objects = SHEETS[name]
            blockout([BLOCKS[item]() for item in objects], columns, rows, CANVAS.get((columns, rows), (1536, 1024)), pathlib.Path(work) / 'blocks.png', yaw=0)
            guide = ['-i', str(pathlib.Path(work) / 'blocks.png')]
            first = OUT / 'first' / f'{name}.png'
            if first.exists():
                guide += ['-i', str(first)]
                text += ' The second attached picture shows the same objects turned sideways. Take the designs, materials, colours and level of detail from it, but NOT its angle: rebuild each one over its grey block, square to the camera and seen steeply from above.'
        if name in PLANS:
            plan(name, pathlib.Path(work) / 'blocks.png')
            guide = ['-i', str(pathlib.Path(work) / 'blocks.png')]
            text += ' The first attached picture is an exact plan made with the game camera; lighter grey is higher. Paint over it and keep every outline exactly where it is. Circles on the ground are ellipses 82 percent as tall as they are wide, NOT flatter. Every step, wall, slab and channel runs exactly horizontal or vertical across the picture, square to its frame, never diagonal. The grey itself must not show. Do not lower or turn the camera.'
            first = OUT / 'first' / f'{name}.png'
            if first.exists() and name != 'cinder':
                guide += ['-i', str(first)]
                text += ' The second attached picture is an earlier painting of this place with its steps and walls turned diagonally. Take ONLY its materials, colours, light, plants and level of detail, and rebuild everything square on the plan.'
        command = ['codex', 'exec', '--skip-git-repo-check', '--sandbox', 'workspace-write', '-c', 'model_reasoning_effort="low"', '-C', work, *guide, '--', text]
        run = subprocess.run(command, capture_output=True, text=True, timeout=LIMIT, stdin=subprocess.DEVNULL)
        made = pathlib.Path(work) / 'out.png'
        if made.exists():
            shutil.copy(made, OUT / f'{name}.png')
        print(name, 'ok' if made.exists() else 'FAILED ' + (run.stdout + run.stderr)[-400:], round(time.time() - start), 's', flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or [*SHEETS, *DECALS, *GROUNDS, *PLATES]
    with ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(paint, names))
