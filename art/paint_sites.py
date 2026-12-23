"""Paints each building large and alone, then the same building half built and in ruins: python3 art/paint_sites.py whole|owner|half|ruin|stand|heads <building> ..."""
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

from blockouts import sheet as blockout
from building_designs import DESIGNS, STYLE
from concepts import FACTIONS, LIMIT, ROOT, RULES, WALKING
from site_blocks import SITE_BLOCKS

OUT = ROOT / 'sites'
TURNED = ROOT / 'sites_turned'
WORKERS = 5
FACTION_OF = {building: faction for faction, group in DESIGNS.items() for building in group}
SQUARE = 'SQUARE TO THE CAMERA: its front runs exactly horizontal across the picture and points straight at the bottom edge, left and right side walls are not visible. The orthographic camera looks steeply down from 55 degrees above the horizon, so roofs and top faces are LARGE and walls are short. '
VIEW = RULES.replace(WALKING, 'front straight towards the bottom edge, ').replace('Every unit', 'The building').replace('high three-quarter camera tilted down about 45 degrees', 'steep camera looking down 55 degrees') + SQUARE
GUIDE = (
    'The FIRST attached picture is a plain grey block model of this building made with the exact game camera. Paint the building over it: same camera, same outline, same width, same height, same place; the grey blocks and dark background must not show. '
    'The SECOND attached picture shows the design from a wrong, turned and too low angle: take its parts, materials, colours and detail, but not its angle. '
)
SAME = 'Keep the camera, the scale, the position in the picture, the light and the materials exactly as in the attached picture, so the two can be laid over each other. '
OWNER = {
    'lamplighter': 'OWNER COLOUR: broad worn stripes and panels of pure vivid orange paint on the hull, about a tenth of the building, easy to see from far away. ',
    'gloam': 'OWNER COLOUR: the stretched membranes between the folds along its crown and the swollen rims of its largest openings are stained pure vivid saturated orange, about an eighth of the building, easy to see from far away. The sacs stay yellow-green and the flesh stays pale pink. ',
    'keth': 'OWNER COLOUR: rows of long pure vivid orange feathers hanging from the rim and wide pure vivid orange enamel inlays in the ceramic, about an eighth of the building, easy to see from far away. ',
}
RISING = {
    'lamplighter': 'Bare frame of scrap girders on its feet, about half of the hull plates bolted on, the rest leaning in stacks beside it, ropes and a hand winch, no lamps lit.',
    'gloam': 'Still growing: a low wet bulge of raw stretched skin splitting open, half-formed parts of the finished building pushing out under a thin membrane, roots gripping the soil.',
    'keth': 'Still assembling: the lowest parts already float in place, the other parts hang apart around it at odd angles or lie on the ground, nothing lit yet.',
}
HEADS = {
    'floodlamp': ('the turning head on top of the platform: the armoured housing with its twin barrels and all five round lamps', 'the open platform with its railing and an empty round turntable in the middle'),
    'stalk': ('the bending neck with its round toothed mouth and the yellow sacs around it, from the point where the neck leaves the trunk', 'the clawed root and the trunk, ending in a wet open socket'),
    'totem': ('the round black lens inside its nested rings, with the ceramic beak and orange feather crest above it', 'the three lower floating segments, one above the other'),
}
VIEWS = (
    'One turnaround sheet, landscape 3:2, showing the SAME part eight times in a grid of four columns and two rows, identical design, proportions and size, wide empty gaps, nothing touching. '
    'The high camera never moves; the part turns in place by 45 degrees each time. Reading order, direction its front points: '
    '(1) straight towards the viewer, (2) lower left, (3) left, (4) upper left away from the viewer, (5) straight away showing its back, (6) upper right away from the viewer, (7) right, (8) lower right. '
)
UNARMED = {'workshop': 'A research workshop: the glass canopy of a ship cockpit used as a greenhouse roof over workbenches, with a dish, aerials and patched awnings on top. The test stand on the right is empty.'}
FALLEN = {
    'lamplighter': 'Collapsed and burnt out: buckled hull plates lying flat, broken girders, soot, torn cables, no flames, no smoke.',
    'gloam': 'Dead: burst, sunken and deflated skin, broken ribs sticking out, drained sacs, dark bile puddled inside its outline.',
    'keth': 'Its field has failed: every part has dropped where it hung, cracked ceramic lying in the dust, dull iron, nothing glowing, nothing floating.',
}


def prompt(state, name):
    faction = FACTION_OF[name]
    spec = FACTIONS[faction]
    background = f'The entire background is {spec["key"]}, perfectly even, and that colour appears nowhere on the building. '
    if state == 'whole':
        opening = f'One single building alone, centred, filling about 80 percent of a square image. Keep the design of the second picture, and push the detail and the material realism further. Realistic surfaces, no black outlines, no comic shading. It stands firmly on the ground with a flat base line. '
        return GUIDE + opening + VIEW + background + spec['look'] + STYLE[faction] + OWNER[faction] + 'BUILDING: ' + DESIGNS[faction][name]
    if state == 'owner':
        return f'The SAME building as in the attached picture with one change: add the owner colour. {OWNER[faction]}{SAME}{VIEW}{background}'
    if state == 'stand':
        return f'The SAME building as in the attached picture with one part taken away: {HEADS[name][0]}. What is left is {HEADS[name][1]}. {SAME}{VIEW}{background}'
    if state == 'heads':
        return f'{VIEWS}PART: only {HEADS[name][0]}, exactly as on the attached picture, cut off cleanly below, nothing else of the building. {VIEW}{background}'
    change = {'half': 'The SAME building as in the attached picture, halfway through construction. ' + RISING[faction], 'ruin': 'The SAME building as in the attached picture, destroyed. It is at most a third of its former height. ' + FALLEN[faction]}[state]
    return f'{change} {SAME}{VIEW}{background}BUILDING: {UNARMED.get(name, DESIGNS[faction][name])}'


def paint(state, name):
    target = OUT / f'{name}_{"whole" if state == "owner" else state}.png'
    start = time.time()
    sources = [OUT / f'{name}_whole.png']
    text = f'Use your built-in image generation tool (not the imagegen skill) to create ONE image, then copy the resulting PNG into the current directory as out.png. Do nothing else.\n\nImage: {prompt(state, name)}'
    with tempfile.TemporaryDirectory() as work:
        if state == 'whole':
            blocks = pathlib.Path(work) / 'blocks.png'
            blockout([SITE_BLOCKS[name]()], 1, 1, (1254, 1254), blocks, yaw=0)
            sources = [blocks, TURNED / f'{name}_whole.png']
        command = ['codex', 'exec', '--skip-git-repo-check', '--sandbox', 'workspace-write', '-c', 'model_reasoning_effort="low"', '-C', work, *(part for source in sources for part in ('-i', str(source))), '--', text]
        run = subprocess.run(command, capture_output=True, text=True, timeout=LIMIT, stdin=subprocess.DEVNULL)
        made = pathlib.Path(work) / 'out.png'
        if made.exists():
            shutil.copy(made, target)
        print(target.name, 'ok' if made.exists() else 'FAILED ' + (run.stdout + run.stderr)[-500:], round(time.time() - start), 's', flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    state, names = sys.argv[1], sys.argv[2:] or list(FACTION_OF)
    with ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(lambda n: paint(state, n), names))
