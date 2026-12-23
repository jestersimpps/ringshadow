"""The Blister: a bag of bile that has grown just enough leg to reach you."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, Cone, grow, unit, vec
from rig import Pose, about, turn_x, turn_y, turn_z
from skitter import noise, wrinkles

FLESHY = True
STRIDE = 0.80
LEGS = {'legL': (vec(0.02, 0.17, 0.30), vec(0.10, 0.23, 0), 0.165, 0.165, 1.9), 'legR': (vec(0.02, -0.17, 0.30), vec(0.10, -0.23, 0), 0.165, 0.165, 1.9)}
LIMBS = b.limbs_of(LEGS)
CORE = vec(-0.03, 0, 0.62)
MOUTH, WAY = vec(0.345, 0, 0.42), unit(vec(1, 0, -0.35))


def build():
    lips, hole, gut = b.throat(MOUTH, WAY, 0.062, 'bag')
    rng = np.random.default_rng(4)
    bubbles = [Blob(CORE, vec(0.360, 0.375, 0.385), 'bag', 'sac', 0.02)]
    for k in range(17):
        a, h = k * 2.399, -0.55 + 1.05 * k / 17
        way = vec(np.cos(a) * np.sqrt(1 - h * h), np.sin(a) * np.sqrt(1 - h * h), h)
        bubbles.append(Blob(CORE + way * vec(0.30, 0.31, 0.32), vec(1, 1, 1) * rng.uniform(0.085, 0.150), 'bag', 'sac', 0.010))
    straps = []
    for k in range(9):
        a = k / 9 * TAU + 0.2
        path = [CORE + vec(np.cos(a + 0.35 * np.sin(p * 2 + k)) * np.sin(p), np.sin(a + 0.35 * np.sin(p * 2 + k)) * np.sin(p), np.cos(p)) * vec(0.402, 0.418, 0.420) for p in np.linspace(0.35, 2.75, 9)]
        straps += b.chain(path, np.linspace(0.042, 0.026, 9), 'bag', 'flesh', 0.018, 0.0)
    cap = [Blob(CORE + vec(np.cos(a) * 0.17, np.sin(a) * 0.17, 0.335), vec(0.150, 0.125, 0.036), 'bag', 'plate', 0.01, (turn_z(a) @ turn_y(0.45)).astype(np.float32)) for a in np.linspace(0, TAU, 7)[:-1]]
    peaks = [Cone(CORE + vec(np.cos(a) * r, np.sin(a) * r, 0.42 - r * 0.45), CORE + vec(np.cos(a) * r * 1.55 - 0.03, np.sin(a) * r * 1.55, 0.555 - r * 0.55), 0.050, 0.006, 'bag', 'crest', 0.012) for a, r in [(0, 0.0)] + [(k * TAU / 6, 0.18) for k in range(6)]]
    body = [*bubbles, *straps, *cap, *peaks, *lips, Blob(vec(0, 0, 0.34), vec(0.18, 0.22, 0.10), 'bag', 'flesh', 0.05), *b.paws(LEGS)]
    return [grow(body, [hole], step=0.0098, wrinkle=lambda p: wrinkles(p) * 0.6, soften=0.010), grow(gut, step=0.012), grow(b.maw(MOUTH, WAY, 0.060, 'bag', 0.070, 2, 9), step=0.0055)]


def waddle(bag, feet, root=None):
    m = np.eye(4) if root is None else root
    return Pose({'bag': bag} | b.step(LIMBS, feet, {name: m for name in LEGS}))


def run(t):
    a = TAU * t
    lean = np.sin(a + 0.5)
    wobble = 0.045 * np.sin(2 * a + 0.8)
    bag = b.swell(vec(0, 0, 0.30), (1 + wobble, 1 + wobble, 1 - wobble), turn_x(-0.13 * lean) @ turn_z(0.10 * lean), (0.02, 0.045 * lean, 0.025 * np.cos(2 * a)))
    return waddle(bag, b.gait(t, LEGS, {'legL': 0.0, 'legR': 0.5}, STRIDE, 0.56, 0.11))


def idle(t):
    a = TAU * t
    s = 0.030 * np.sin(a)
    return waddle(b.swell(vec(0, 0, 0.30), (1 + s, 1 + s, 1 + s * 0.6), turn_x(0.03 * np.sin(a))), b.home(LEGS))


def attack(t):
    """Swells until the straps creak."""
    s = 0.30 * float(ease(t)) + 0.03 * np.sin(TAU * 4 * t) * t
    return waddle(b.swell(vec(0, 0, 0.30), 1 + s, turn_y(0.10 * t), (0.05 * t, 0, 0)), b.home(LEGS))


def death(t):
    """One breath in, then nothing left but a skin. The splash itself is drawn by the game."""
    tall = float(track(t, (0, 1.05), (0.12, 1.32), (0.24, 0.62), (0.45, 0.22), (1, 0.12)))
    wide = float(track(t, (0, 1.05), (0.12, 1.30), (0.24, 1.55), (0.45, 1.42), (1, 1.34)))
    fold = float(ease((t - 0.15) / 0.4))
    feet = {name: (spec[1].astype(float) + vec(-0.05, np.sign(spec[1][1]) * 0.22, 0) * fold, 0.6 * fold) for name, spec in LEGS.items()}
    return waddle(b.swell(vec(0, 0, 0.02), (wide, wide, tall), turn_z(0.3 * t), (0, 0, -0.03 * fold)), feet, about(vec(0, 0, 0.3), np.eye(3), (0, 0, -0.19 * fold)))


CLIPS = {'run': (run, 10, True), 'idle': (idle, 6, True), 'attack': (attack, 6, False), 'death': (death, 7, False)}
skins = build


def soft(pose):
    return []
