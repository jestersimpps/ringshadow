"""The Quillback: a low stalker with a rasping snout, throwing the spines it grows out of holes in its back."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, grow, unit, vec
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 1.30
PATH = [vec(-0.62, 0, 0.44), vec(-0.40, 0, 0.52), vec(-0.12, 0, 0.58), vec(0.16, 0, 0.58), vec(0.36, 0, 0.50)]
GIRTH = (0.085, 0.165, 0.215, 0.215, 0.160)
SNOUT, AHEAD = vec(0.66, 0, 0.27), unit(vec(0.80, 0, -0.60))
LEGS = {'foreL': (vec(0.20, 0.17, 0.48), vec(0.46, 0.42, 0), 0.34, 0.36, 1.62), 'foreR': (vec(0.20, -0.17, 0.48), vec(0.46, -0.42, 0), 0.34, 0.36, 1.62), 'hindL': (vec(-0.40, 0.13, 0.44), vec(-0.50, 0.37, 0), 0.33, 0.35, 1.50), 'hindR': (vec(-0.40, -0.13, 0.44), vec(-0.50, -0.37, 0), 0.33, 0.35, 1.50)}
BEATS = {'foreL': 0.0, 'hindR': 0.10, 'foreR': 0.5, 'hindL': 0.60}
STOPS = [('hind', -0.34), ('chest', -0.02), ('chest2', 0.22), ('head', 0.40)]
LIMBS = b.limbs_of(LEGS)
QUILLS = [(x, y, long) for x, long in ((0.20, 0.42), (0.04, 0.58), (-0.13, 0.66), (-0.30, 0.52)) for y in (-0.085, 0.085)] + [(0.12, 0.0, 0.52), (-0.21, 0.0, 0.72)]


def quill_seat(x, y):
    g = np.interp(x, [p[0] for p in PATH], GIRTH)
    return vec(x, y, np.interp(x, [p[0] for p in PATH], [p[2] for p in PATH]) + np.sqrt(max(g * g - y * y, 0.001)) + 0.01)


def build():
    lips, hole, gut = b.throat(SNOUT, AHEAD, 0.082, 'trunk')
    neck = b.chain([vec(0.34, 0, 0.51), vec(0.50, 0, 0.42), SNOUT - AHEAD * 0.02], (0.150, 0.118, 0.092), skin='flesh', blend=0.03, sinew=0.0)
    rings = [Blob(vec(x, 0, z), vec(0.030, r, r), 'trunk', 'flesh', 0.014, turn_y(0.62).astype(np.float32)) for x, z, r in ((0.42, 0.465, 0.150), (0.49, 0.420, 0.132), (0.55, 0.373, 0.118), (0.605, 0.325, 0.106))]
    glands = b.sacs([(0.04, 0.195, 0.58, 0.112), (-0.17, 0.185, 0.57, 0.100), (-0.34, 0.140, 0.52, 0.072), (0.19, 0.190, 0.50, 0.062), (-0.08, 0.190, 0.44, 0.062)])
    tail = b.chain([PATH[0], vec(-0.76, 0, 0.42), vec(-0.90, 0, 0.47)], (0.070, 0.034, 0.012), blend=0.03)
    rims = b.pits([(quill_seat(x, y), unit(vec(-0.25, y * 2, 1.0)), 0.045) for x, y, _ in QUILLS])
    body = [*b.chain(PATH, GIRTH), *neck, *rings, *glands, *tail, *rims, *b.armour(PATH, GIRTH, 5, 4, 0.62, 0.22, span=(0.02, 0.90), bare=0.35), *lips, *b.paws(LEGS)]
    skins = [grow(body, [hole], step=0.0094, wrinkle=wrinkles), grow(gut, step=0.012), grow(b.maw(SNOUT, AHEAD, 0.080, 'trunk', 0.105, 2, 12), step=0.0062)]
    return [b.split(skin, STOPS) for skin in skins]


def prowl(chest, hind, head, feet, quills, curl=0.0, bow=0.0):
    front = chest @ about(WITHERS, turn_y(bow))
    bones = {'chest': chest, 'chest2': front, 'hind': chest @ hind, 'head': front @ head}
    roots = {name: bones['chest'] if name.startswith('fore') else bones['hind'] for name in LEGS}
    pose = Pose(bones | b.step(LIMBS, feet, roots, curl))
    pose.whips = quills
    return pose


def spines(chest, flare=0.0, size=None, shiver=0.0, bow=0.0):
    out = []
    front = chest @ about(WITHERS, turn_y(bow))
    for i, (x, y, long) in enumerate(QUILLS):
        way = vec(-0.62 + 0.45 * flare + 0.03 * shiver * np.sin(i * 2.1), y * (2.0 + 2.2 * flare), 1.0)
        grown = 1.0 if size is None else size[i]
        root = front if x > WITHERS[0] else chest
        out.append(b.quill(move(root, quill_seat(x, y) - vec(0, 0, 0.05)), root[:3, :3] @ way, long * max(grown, 0.05), 0.0165))
    return out


WAIST, BACK, NAPE, WITHERS = vec(-0.20, 0, 0.52), vec(0, 0, 0.52), vec(0.34, 0, 0.50), vec(0.10, 0, 0.48)
READY = 0.50


def tucked(ball, hop):
    """The feet step in under the belly as it rolls up."""
    return {name: (spec[1] * vec(1 - 0.68 * ball, 1 - 0.50 * ball, 1) + vec(-0.02 * ball, 0, 0.05 * hop), 0.0) for name, spec in LEGS.items()}


def run(t):
    a = TAU * t
    chest = about(BACK, turn_z(0.05 * np.sin(a)) @ turn_y(0.05 * np.sin(2 * a)), (0, 0.012 * np.sin(a), -0.03 + 0.022 * np.cos(2 * a)))
    return prowl(chest, about(WAIST, turn_z(-0.10 * np.sin(a))), about(NAPE, turn_z(-0.08 * np.sin(a)) @ turn_y(-0.05 * np.sin(2 * a + 1))), b.gait(t, LEGS, BEATS, STRIDE, 0.46, 0.16), spines(chest, 0.0, None, np.sin(2 * a)))


def idle(t):
    a = TAU * t
    chest = about(BACK, np.eye(3), (0, 0, -0.03 + 0.012 * np.sin(a)))
    return prowl(chest, about(WAIST, np.eye(3)), about(NAPE, turn_z(0.24 * np.sin(a)) @ turn_y(0.05 * np.sin(2 * a))), b.home(LEGS), spines(chest, 0.10 + 0.10 * np.sin(a)))


def attack(t):
    """Rolls into a ball, snout and rump tucked in and back towards the target. The fan leaves, the ball rocks back, and it stays half rolled up."""
    ball = float(track(t, (0, READY), (0.26, 1), (0.36, 1.04), (0.52, 0.94), (0.86, READY), (1, READY)))
    kick = float(track(t, (0, 0), (0.33, 0), (0.40, 1), (0.62, 0.25), (0.85, 0), (1, 0)))
    flare = float(track(t, (0, 0.35), (0.25, 1.0), (0.35, 1.15), (0.50, 0.6), (1, 0.35)))
    hop = float(track(t, (0, 0), (0.10, 1), (0.22, 0), (0.62, 0), (0.74, 0.7), (0.86, 0), (1, 0)))
    gone = [float(np.interp(t, (0, 0.32, 0.35, 0.55, 1), (1, 1, 0.05, 0.12, 0.90))) if i % 2 == 0 or i > 7 else 1.0 for i in range(len(QUILLS))]
    bow = 0.80 * ball
    chest = about(BACK, turn_y(0.42 * ball - 0.22 * kick), (-0.04 * ball - 0.10 * kick, 0, -0.20 * ball - 0.03 * kick))
    return prowl(chest, about(WAIST, turn_y(-2.05 * ball)), about(NAPE, turn_y(1.45 * ball)), tucked(ball, hop), spines(chest, flare, gone, bow=bow), bow=bow)


def death(t):
    roll = float(track(t, (0, 0), (0.12, -0.18), (0.55, 1.55), (0.70, 1.40), (1, 1.48)))
    chest = about(BACK, turn_z(0.35 * t) @ turn_x(roll), (-0.05 * t, -0.05 * t, float(track(t, (0, 0), (0.15, 0.05), (0.6, -0.30), (1, -0.32)))))
    hind, head = about(WAIST, turn_z(0.35 * float(ease(t)))), about(NAPE, turn_z(0.45 * float(ease(t))) @ turn_y(0.3 * t))
    roots = {name: chest if name.startswith('fore') else chest @ hind for name in LEGS}
    return prowl(chest, hind, head, b.curled(t, LEGS, roots, 0.30), spines(chest, 0.6 * t, [1 - 0.5 * float(ease(t)) * (i % 3 == 0) for i in range(len(QUILLS))]), float(ease(t / 0.6)))


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 12, False), 'death': (death, 8, False)}
skins = build


def soft(pose):
    return pose.whips
