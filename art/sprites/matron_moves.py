"""The Matron: a shell on stilts with the brood swinging underneath, dropping live young as she walks."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, Cone, grow, vec
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 1.10
PATH = [vec(-0.66, 0, 1.02), vec(-0.42, 0, 1.24), vec(-0.08, 0, 1.34), vec(0.24, 0, 1.24), vec(0.44, 0, 1.04)]
GIRTH = (0.12, 0.24, 0.30, 0.26, 0.17)
LEGS = {f'{row}{side}': (vec(x, y * 0.20, 1.10), vec(x * 1.9 + lean, y * wide, 0), 0.78, 0.86, 1.55) for row, x, lean, wide in (('a', 0.26, 0.16, 0.62), ('b', -0.06, 0.02, 0.80), ('c', -0.38, -0.08, 0.64)) for side, y in (('L', 1), ('R', -1))}
BEATS = {'aL': 0.0, 'cL': 0.08, 'bR': 0.04, 'aR': 0.5, 'cR': 0.58, 'bL': 0.54}
LIMBS = b.limbs_of(LEGS)
BACK, BAG = vec(-0.05, 0, 1.18), vec(-0.30, 0, 1.08)


def build():
    rng = np.random.default_rng(8)
    brood = [Blob(vec(-0.50, 0, 0.90), vec(0.340, 0.285, 0.290), 'bag', 'sac', 0.03)]
    for k in range(20):
        a, h = k * 2.399, -0.92 + 1.5 * k / 20
        way = vec(np.cos(a) * np.sqrt(max(0, 1 - h * h)), np.sin(a) * np.sqrt(max(0, 1 - h * h)), h)
        brood.append(Blob(vec(-0.50, 0, 0.90) + way * vec(0.310, 0.265, 0.270), vec(1, 1, 1.1) * rng.uniform(0.085, 0.130), 'bag', 'sac', 0.007))
    slings = []
    for k in range(5):
        x = -0.76 + 0.13 * k
        slings += b.chain([vec(x, np.sin(p) * 0.330, 0.92 - np.cos(p) * 0.330) for p in np.linspace(-1.9, 1.9, 9)], np.full(9, 0.020), 'bag', 'flesh', 0.012, 0.0)
    spikes = []
    for i, t in enumerate(np.linspace(0.05, 0.90, 6)):
        x = PATH[0][0] + (PATH[-1][0] - PATH[0][0]) * t
        z, g = np.interp(x, [p[0] for p in PATH], [p[2] for p in PATH]), np.interp(x, [p[0] for p in PATH], GIRTH)
        for y in ((0,) if i % 2 else (-0.45, 0.45)):
            root = vec(x, y * g, z + g * 0.86)
            spikes.append(Cone(root, root + vec(-0.30, y * 0.22, 0.20 + 0.03 * i), 0.056, 0.005, 'trunk', 'crest', 0.014))
    veil = [Blob(vec(0.53, 0, 0.98), vec(0.115, 0.125, 0.125), 'head', 'flesh', 0.04), Cone(vec(0.40, 0, 1.08), vec(0.54, 0, 0.99), 0.14, 0.11, 'head', 'sinew', 0.04, 0.12)]
    body = [*b.chain(PATH, GIRTH, blend=0.07), *veil, *brood, *slings, *b.armour(PATH, GIRTH, 6, 17, 1.45, 0.0, low=False, span=(0.20, 0.92)), *spikes, *b.paws(LEGS)]
    lips, hole, gut = b.throat(vec(0.60, 0, 0.93), vec(0.8, 0, -0.5), 0.070, 'head')
    return [grow([*body, *lips], [hole], step=0.0125, wrinkle=lambda p: wrinkles(p * 0.8) * 1.2, soften=0.014), grow(gut, step=0.013), grow(b.maw(vec(0.60, 0, 0.93), vec(0.8, 0, -0.5), 0.068, 'head', 0.10, 2, 11), step=0.0065)]


def stalk(trunk, bag, head, feet, curl=0.0):
    pose = Pose({'trunk': trunk, 'bag': trunk @ bag, 'head': trunk @ head} | b.step(LIMBS, feet, {name: trunk for name in LEGS}, curl))
    pose.whips = [b.tentacle(b.writhe(move(pose.bones['head'], vec(0.55, y, 0.92)), pose.bones['head'][:3, :3] @ vec(0.35, y * 2, -1), 0.34 + 0.06 * (i % 2), i * 0.21, i, 10, 0.1, 0.5, 0.25, 0.03), 0.017, 0.15, claw=0, sides=7) for i, y in enumerate((-0.09, -0.045, 0.0, 0.045, 0.09))]
    return pose


def run(t):
    a = TAU * t
    trunk = about(BACK, turn_x(0.035 * np.sin(a)) @ turn_y(0.025 * np.sin(2 * a)), (0, 0.02 * np.sin(a), 0.025 * np.cos(2 * a)))
    return stalk(trunk, about(BAG, turn_x(-0.10 * np.sin(a - 0.7)) @ turn_y(-0.06 * np.sin(2 * a - 0.6))), about(PATH[-1], turn_y(0.06 * np.sin(2 * a + 1))), b.gait(t, LEGS, BEATS, STRIDE, 0.56, 0.24))


def idle(t):
    a = TAU * t
    return stalk(about(BACK, np.eye(3), (0, 0, 0.016 * np.sin(a))), b.swell(BAG, 1 + 0.035 * np.sin(a + 0.8)), about(PATH[-1], turn_z(0.18 * np.sin(a))), b.home(LEGS))


def attack(t):
    """Birth: she sinks, the bag strains and empties."""
    low = float(track(t, (0, 0), (0.35, 1), (0.62, 1), (1, 0)))
    push = float(track(t, (0, 1), (0.28, 0.90), (0.48, 1.22), (0.60, 0.78), (1, 1)))
    return stalk(about(BACK, turn_y(-0.10 * low), (0, 0, -0.24 * low)), b.swell(BAG, (1.0 / np.sqrt(push), 1.0 / np.sqrt(push), push)), about(PATH[-1], turn_y(-0.30 * low)), b.home(LEGS))


def death(t):
    """The stilts fold one side first and the bag bursts under her."""
    drop = float(track(t, (0, 0), (0.15, 0.05), (0.55, 1), (0.66, 0.94), (1, 1)))
    burst = float(track(t, (0, 1), (0.42, 1.05), (0.58, 0.62), (1, 0.40)))
    trunk = about(BACK, turn_z(0.3 * t) @ turn_x(0.62 * drop) @ turn_y(0.10 * drop), (0.05 * t, -0.12 * t, -0.86 * drop))
    feet = {}
    for i, (name, spec) in enumerate(LEGS.items()):
        late = float(ease((t - 0.10 - 0.05 * i) / 0.5))
        spot = spec[1].astype(float) * vec(1 + 0.10 * late, 1 + 0.30 * late, 1)
        spot[2] = 0.16 * np.sin(np.pi * late)
        feet[name] = (spot, 0.5 * late)
    return stalk(trunk, b.swell(BAG, (2 - burst, 2 - burst, burst), None, (0, 0, 0.0)), about(PATH[-1], turn_y(0.35 * drop) @ turn_z(0.4 * drop)), feet)


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 9, False), 'death': (death, 9, False)}
skins = build


def soft(pose):
    return pose.whips
