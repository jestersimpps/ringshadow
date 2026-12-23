"""Places cut concepts on a rendered battlefield at game size: python3 art/stage_concepts.py first|second <terrain.png> <out.png>"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from concepts import ROOT

CUT = ROOT / 'cut'
VIEW = 1600
HEIGHT = {
    'sapper': 80, 'linesman': 88, 'torchbearer': 100, 'corpsman': 88, 'longlight': 165, 'kestrel': 128, 'lighthouse': 265,
    'gnaw': 72, 'skitter': 72, 'quillback': 92, 'dirge': 116, 'breaker': 128, 'duskwing': 132, 'hunger': 275,
    'bearer': 92, 'glaive': 94, 'longbow': 94, 'caller': 98, 'harrow': 148, 'shrike': 100, 'huntmaster': 290,
    'wirehound': 74, 'dustrunner': 112, 'skyhook': 98, 'jammer': 104, 'bulwark': 168, 'slagbarge': 205,
    'blister': 78, 'grasp': 104, 'tangle': 84, 'gullet': 160, 'matron': 190, 'pall': 215,
    'mote': 62, 'echo': 92, 'warden': 102, 'lodestar': 116, 'threshold': 185, 'eclipse': 225,
}
FLYING = {'kestrel', 'duskwing', 'shrike', 'slagbarge', 'pall', 'mote', 'eclipse'}
SHADOW = (24, 12, 20)
FIRST = [
    ('lighthouse', 235, 430, True), ('longlight', 110, 640, True), ('kestrel', 470, 215, True), ('torchbearer', 560, 560, True), ('torchbearer', 470, 690, True),
    ('corpsman', 390, 610, True), ('sapper', 80, 350, True), ('sapper', 60, 800, True),
    ('linesman_6', 520, 460, False), ('linesman_7', 440, 510, False), ('linesman_6', 590, 660, False), ('linesman_5', 540, 780, False), ('linesman_6', 420, 790, False), ('linesman_5', 330, 720, False),
    ('hunger', 1360, 560, False), ('breaker', 1130, 520, False), ('dirge', 1480, 720, False), ('quillback', 1210, 700, False), ('quillback', 1290, 800, False), ('duskwing', 1040, 250, False), ('gnaw', 1530, 850, False),
    ('skitter_2', 760, 620, False), ('skitter_1', 870, 700, False), ('skitter_2', 700, 730, False), ('skitter_3', 940, 610, False), ('skitter_1', 990, 760, False), ('skitter_2', 850, 830, False), ('skitter_1', 1090, 640, False), ('skitter_2', 1080, 850, False),
    ('huntmaster', 830, 300, False), ('harrow', 1080, 150, False), ('shrike', 640, 120, False), ('glaive_0', 760, 440, False), ('glaive_7', 900, 480, False), ('glaive_1', 650, 370, False), ('longbow', 690, 260, False), ('caller', 960, 350, False), ('longbow', 1000, 250, False), ('bearer', 1240, 270, False),
]
FIRST_SHOTS = [((561, 411), (752, 398), (60, 200, 230), 1.4), ((630, 611), (742, 588), (60, 200, 230), 1.4), ((571, 709), (668, 700), (60, 200, 230), 1.4), ((744, 68), (540, 168), (60, 230, 160), 2.2), ((659, 209), (462, 462), (60, 230, 160), 1.2)]
SECOND = [
    ('bulwark', 420, 560, True), ('slagbarge', 250, 270, True), ('skyhook', 330, 640, True), ('skyhook', 210, 480, True), ('jammer', 250, 760, True), ('dustrunner', 560, 760, True), ('dustrunner', 440, 850, True),
    ('wirehound', 600, 620, True), ('wirehound', 640, 850, True), ('linesman_6', 340, 480, False), ('linesman_6', 400, 730, False), ('linesman_7', 130, 620, False), ('torchbearer', 520, 480, True), ('longlight', 110, 850, True),
    ('matron', 1470, 640, False), ('gullet', 1330, 810, False), ('pall', 1330, 330, False), ('grasp', 1010, 620, False), ('grasp', 870, 800, False), ('blister', 800, 660, False), ('blister', 760, 740, False), ('blister', 900, 700, False),
    ('tangle', 1100, 780, False), ('tangle', 1000, 870, False), ('skitter_2', 1130, 660, False), ('skitter_1', 1200, 720, False), ('skitter_2', 1190, 870, False), ('breaker', 1240, 580, False), ('gnaw', 1540, 860, False),
    ('eclipse', 800, 235, False), ('threshold', 1060, 330, False), ('warden', 690, 400, False), ('warden', 840, 430, False), ('lodestar', 940, 380, False), ('echo', 740, 510, False), ('echo', 930, 510, False), ('mote', 560, 200, False), ('mote', 620, 300, False), ('glaive_0', 1050, 440, False),
]
SECOND_SHOTS = [((905, 285), (1240, 235), (60, 230, 160), 1.6)]
SCENES = {'first': (FIRST, FIRST_SHOTS), 'second': (SECOND, SECOND_SHOTS)}


def sprite(name, mirrored, zoom):
    image = Image.open(CUT / f'{name}.png')
    height = round(HEIGHT[name.split('_')[0]] * zoom)
    image = image.resize((round(image.width * height / image.height), height), Image.LANCZOS)
    return image.transpose(Image.FLIP_LEFT_RIGHT) if mirrored else image


def shadow(image, lift, zoom):
    w, h = image.size
    room = round(h * 0.7)
    squash, lean = 0.3, 0.6
    flat = image.getchannel('A').transform((w + room, round(h * squash)), Image.AFFINE, (1, lean, -lean * h * squash, 0, 1 / squash, 0), Image.BILINEAR)
    soft = flat.filter(ImageFilter.GaussianBlur((3.5 if lift else 1.6) * zoom))
    layer = Image.new('RGBA', soft.size, (*SHADOW, 0))
    layer.putalpha(soft.point(lambda a: int(a * (0.34 if lift else 0.56))))
    return layer


def beam(size, start, end, color, width, zoom):
    layer = Image.new('RGB', size)
    ImageDraw.Draw(layer).line([tuple(v * zoom for v in start), tuple(v * zoom for v in end)], fill=color, width=round(width * zoom))
    wide = np.asarray(layer.filter(ImageFilter.GaussianBlur(5 * zoom)), dtype=np.float32) * 2.2
    core = np.asarray(layer.filter(ImageFilter.GaussianBlur(0.8 * zoom)), dtype=np.float32)
    return wide + core * 1.2


def stage(scene, terrain, out):
    cast, shots = SCENES[scene]
    field = Image.open(terrain).convert('RGBA')
    zoom = field.width / VIEW
    placed = [(name, x, y, sprite(name, mirrored, zoom)) for name, x, y, mirrored in cast]
    for name, x, y, image in placed:
        lift = 46 if name in FLYING else 0
        shade = shadow(image, lift, zoom)
        left = round(x * zoom - image.width / 2 + lift * 0.8 * zoom)
        field.alpha_composite(shade, (max(left, 0), max(round((y + lift) * zoom - shade.height), 0)))
    for name, x, y, image in sorted(placed, key=lambda p: (p[0] in FLYING, p[2])):
        left, top = round(x * zoom - image.width / 2), round(y * zoom - image.height)
        field.alpha_composite(image, (max(left, 0), max(top, 0)), (max(-left, 0), max(-top, 0)))
    light = np.asarray(field.convert('RGB'), dtype=np.float32)
    for start, end, color, width in shots:
        light += beam(field.size, start, end, color, width, zoom)
    Image.fromarray(np.clip(light, 0, 255).astype(np.uint8)).save(out)


if __name__ == '__main__':
    stage(*sys.argv[1:])
