"""The Gnaw: a fat grub, all mouth in front and bile behind, on six stub legs."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, grow, unit, vec
from rig import Pose, about, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 0.66
PATH = [vec(-0.50, 0, 0.24), vec(-0.34, 0, 0.31), vec(-0.12, 0, 0.35), vec(0.10, 0, 0.34), vec(0.30, 0, 0.29), vec(0.42, 0, 0.26)]
GIRTH = (0.12, 0.24, 0.285, 0.265, 0.215, 0.185)
FACE, AHEAD = vec(0.50, 0, 0.25), unit(vec(1, 0, -0.16))
LEGS = {f'{row}{side}': (vec(x, y * 0.17, 0.20), vec(x + lean, y * 0.36, 0), 0.155, 0.150, 1.15) for row, x, lean in (('a', 0.27, 0.10), ('b', 0.03, 0.02), ('c', -0.24, -0.05)) for side, y in (('L', 1), ('R', -1))}
BEATS = {'cL': 0.0, 'bL': 0.16, 'aL': 0.32, 'cR': 0.5, 'bR': 0.66, 'aR': 0.82}
STOPS = [('tail', -0.42), ('back', -0.14), ('mid', 0.14), ('head', 0.38)]
LIMBS = b.limbs_of(LEGS)


def build():
    lips, hole, gut = b.throat(FACE, AHEAD, 0.135, 'trunk')
    rolls = [Blob(vec(x, 0, np.interp(x, [p[0] for p in PATH], [p[2] for p in PATH])), vec(0.075, g, g), 'trunk', 'flesh', 0.03) for x, g in ((-0.40, 0.205), (-0.25, 0.268), (-0.09, 0.298), (0.07, 0.285), (0.22, 0.250), (0.36, 0.208))]
    glands = b.sacs([(-0.40, 0.150, 0.38, 0.118), (-0.22, 0.215, 0.43, 0.142), (-0.01, 0.225, 0.43, 0.134), (0.18, 0.190, 0.39, 0.100), (-0.31, 0.21, 0.24, 0.088), (-0.10, 0.250, 0.25, 0.094)]) + b.sacs([(-0.56, 0, 0.29, 0.135)], mirror=False)
    body = [*b.chain(PATH, GIRTH), *rolls, *glands, *b.armour(PATH, GIRTH, 5, 9, 1.05, 0.62, span=(0.24, 0.90)), *lips, *b.paws(LEGS)]
    skins = [grow(body, [hole], step=0.0088, wrinkle=wrinkles), grow(gut, step=0.012), grow(b.maw(FACE, AHEAD, 0.135, 'trunk', 0.115, 3, 14), step=0.0062)]
    return [b.split(skin, STOPS) for skin in skins]


def crawl(segments, feet, curl=0.0):
    bones = dict(zip(('tail', 'back', 'mid', 'head'), segments))
    roots = {name: bones[{'a': 'mid', 'b': 'mid', 'c': 'back'}[name[0]]] for name in LEGS}
    return Pose(bones | b.step(LIMBS, feet, roots, curl))


def inch(beat, deep=1.0, head=None):
    """A squeeze that travels from tail to head."""
    out = []
    for i, (_, x) in enumerate(STOPS):
        a = TAU * beat - i * 1.15
        fat = 1 + 0.075 * deep * np.sin(a)
        m = b.swell(vec(x, 0, 0.12), (1 - 0.10 * deep * np.sin(a), fat, fat), turn_z(0.05 * deep * np.sin(a + 1)), (0.030 * deep * np.cos(a), 0.012 * deep * np.sin(a), 0.012 * deep * np.sin(a)))
        out.append(m if head is None or i < 3 else m @ head)
    return out


def run(t):
    return crawl(inch(t), b.gait(t, LEGS, BEATS, STRIDE, 0.56, 0.085))


def idle(t):
    return crawl(inch(t, 0.45, about(vec(0.30, 0, 0.28), turn_z(0.10 * np.sin(TAU * t)))), b.home(LEGS))


def attack(t):
    """Draws its head in, punches it out and grinds."""
    lunge = float(track(t, (0, 0), (0.22, -0.09), (0.38, 0.17), (0.72, 0.12), (1, 0)))
    grind = 0.55 * np.sin(TAU * 2 * t) * float(ease((t - 0.3) / 0.1) * (1 - ease((t - 0.7) / 0.2)))
    head = about(vec(0.30, 0, 0.28), turn_x(grind) @ turn_y(-0.16 * lunge * 5 * (1 - t)), (lunge, 0, 0.02 + 0.10 * abs(lunge)))
    segments = inch(t, 0.4, head)
    segments[2] = segments[2] @ about(vec(0.1, 0, 0.3), np.eye(3), (lunge * 0.45, 0, 0))
    return crawl(segments, b.home(LEGS))


def death(t):
    """Splits, empties and goes flat."""
    puff = float(track(t, (0, 1), (0.16, 1.16), (0.34, 0.95), (1, 0.42)))
    wide = float(track(t, (0, 1), (0.16, 1.10), (1, 1.32)))
    roll = turn_x(float(track(t, (0, 0), (0.2, -0.12), (0.7, 0.55), (1, 0.48))))
    segments = [b.swell(vec(x, 0, 0.02), (1.04, wide, puff * (1 - 0.10 * i * t)), roll @ turn_z(0.22 * t * (i - 1.5)), (0, -0.05 * t, 0)) for i, (_, x) in enumerate(STOPS)]
    pose = crawl(segments, b.home(LEGS))
    roots = {name: segments[2] if name[0] != 'c' else segments[1] for name in LEGS}
    return Pose({**pose.bones, **b.step(LIMBS, b.curled(t, LEGS, roots, 0.16), roots, float(ease(t)) * 0.5)})


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 8, False), 'death': (death, 8, False)}
skins = build


def soft(pose):
    return []
