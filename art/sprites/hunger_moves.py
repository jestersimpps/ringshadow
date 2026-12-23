"""The Old Hunger: so big that its mouth no longer fits its head, so it opens along the whole back."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, Cone, grow, vec
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 1.20
PATH = [vec(-1.42, 0, 0.42), vec(-1.05, 0, 0.60), vec(-0.55, 0, 0.74), vec(0.0, 0, 0.80), vec(0.55, 0, 0.78), vec(1.00, 0, 0.66), vec(1.32, 0, 0.46)]
GIRTH = (0.16, 0.34, 0.46, 0.52, 0.50, 0.40, 0.24)
STOPS = [('s0', -1.05), ('s1', -0.52), ('s2', 0.0), ('s3', 0.52), ('s4', 1.02)]
ROWS = (('a', 0.78, 's3', 0.22), ('b', 0.34, 's3', 0.10), ('c', -0.10, 's2', 0.0), ('d', -0.54, 's1', -0.10), ('e', -0.96, 's0', -0.20))
LEGS = {f'{row}{side}': (vec(x, y * 0.40, 0.58), vec(x + lean, y * 0.98, 0), 0.46, 0.50, 2.5) for row, x, _, lean in ROWS for side, y in (('L', 1), ('R', -1))}
HANGS = {f'{row}{side}': bone for row, _, bone, _ in ROWS for side in 'LR'}
BEATS = {f'{row}{side}': (i * 0.18 + (0.5 if side == 'R' else 0.0)) % 1 for i, (row, *_) in enumerate(ROWS) for side in 'LR'}
LIMBS = b.limbs_of(LEGS)


def top(x):
    xs = [p[0] for p in PATH]
    return np.interp(x, xs, [p[2] for p in PATH]) + np.interp(x, xs, GIRTH)


def gash(x):
    """Half width of the mouth at x."""
    return 0.225 * np.sqrt(np.clip(1 - ((x + 0.02) / 1.08) ** 2, 0, 1)) + 0.012


def fangs(side):
    rng = np.random.default_rng(30 + side)
    shapes = []
    for row, (count, size, inset, sink) in enumerate(((15, 0.27, 1.0, 0.0), (13, 0.17, 0.80, 0.09))):
        for k in range(count):
            x = -0.92 + 1.84 * (k + 0.5 * row + 0.3 * rng.random()) / count
            long = size * (0.75 + 0.5 * rng.random()) * (0.55 + 0.55 * np.sqrt(max(0, 1 - (x / 1.05) ** 2)))
            root = vec(x, side * gash(x) * inset * 1.05, top(x) - 0.035 - sink)
            bent = root + vec(0.02, side * 0.045, long * 0.55)
            tip = root + vec(0.05, -side * long * 0.42, long * 0.95)
            shapes += [Cone(root, bent, 0.040 * size / 0.24, 0.028 * size / 0.24, 'trunk', 'tooth', 0.006), Cone(bent, tip, 0.028 * size / 0.24, 0.002, 'trunk', 'tooth', 0.006)]
    return shapes


def build():
    xs = np.linspace(-0.98, 0.98, 12)
    holes = [Cone(vec(x0, 0, top(x0) - 0.03), vec(x1, 0, top(x1) - 0.03), gash(x0), gash(x1), 'trunk', 'gut', 0.03) for x0, x1 in zip(xs, xs[1:])]
    deep = [Cone(vec(x0, 0, top(x0) - 0.15), vec(x1, 0, top(x1) - 0.15), gash(x0) * 0.86, gash(x1) * 0.86, 'trunk', 'gut', 0.03) for x0, x1 in zip(xs, xs[1:])]
    lips = [Cone(vec(x0, side * gash(x0) * 1.12, top(x0) - 0.03), vec(x1, side * gash(x1) * 1.12, top(x1) - 0.03), 0.055, 0.055, 'trunk', 'lip', 0.03) for x0, x1 in zip(xs, xs[1:]) for side in (-1, 1)]
    rolls = [Blob(vec(x, 0, np.interp(x, [p[0] for p in PATH], [p[2] for p in PATH]) - 0.04), vec(0.13, np.interp(x, [p[0] for p in PATH], GIRTH) * 1.09, np.interp(x, [p[0] for p in PATH], GIRTH) * 1.02), 'trunk', 'flesh', 0.05) for x in np.linspace(-1.1, 1.05, 8)]
    glands = b.sacs([(0.56, 0.50, 0.72, 0.120), (0.12, 0.54, 0.74, 0.135), (-0.32, 0.51, 0.72, 0.130), (-0.74, 0.42, 0.66, 0.115), (0.34, 0.50, 0.56, 0.085), (-0.10, 0.52, 0.55, 0.090), (-0.52, 0.45, 0.52, 0.085), (0.88, 0.38, 0.60, 0.085)])
    plates = []
    for i, x in enumerate(np.linspace(-1.18, 1.10, 9)):
        z, g = np.interp(x, [p[0] for p in PATH], [p[2] for p in PATH]), np.interp(x, [p[0] for p in PATH], GIRTH)
        for side in (-1, 1):
            at = vec(x, side * max(g * 0.72, gash(x) + 0.12), z + g * 0.70)
            plates.append(Blob(at, vec(0.165, 0.130, 0.045), 'trunk', 'plate', 0.012, (turn_x(-side * 0.75) @ turn_y(0.30)).astype(np.float32)))
            plates.append(Cone(at + vec(-0.05, side * 0.05, 0.0), at + vec(-0.17, side * 0.20, 0.13), 0.050, 0.005, 'trunk', 'crest', 0.014))
    snout = [Cone(vec(1.26, side * 0.13, 0.42), vec(1.52, side * 0.10, 0.20), 0.055, 0.006, 'trunk', 'claw', 0.02) for side in (-1, 1)] + [Cone(vec(1.30, side * 0.06, 0.52), vec(1.62, side * 0.17, 0.46), 0.045, 0.005, 'trunk', 'crest', 0.02) for side in (-1, 1)]
    tail = [Cone(vec(-1.42, 0, 0.42), vec(-1.80, 0, 0.30), 0.14, 0.02, 'trunk', 'sinew', 0.05, 0.2)]
    rough = lambda p: wrinkles(p * 0.55) * 1.7
    body = grow([*b.chain(PATH, GIRTH, blend=0.09), *rolls, *lips, *glands, *plates, *snout, *tail, *b.paws(LEGS)], holes, step=0.0165, wrinkle=rough, soften=0.018)
    sides = []
    for side, prefix in ((1, 'L'), (-1, 'R')):
        sides.append(b.split(grow(fangs(side), step=0.0098), [(f'{prefix}{i}', x) for i, (_, x) in enumerate(STOPS)]))
    return [b.split(body, STOPS), b.split(grow(deep, step=0.018), STOPS), *sides]


def heave(segments, gape, feet, beat, curl=0.0, limp=0.0):
    bones = {name: m for (name, _), m in zip(STOPS, segments)}
    for i, (_, x) in enumerate(STOPS):
        for side, prefix in ((1, 'L'), (-1, 'R')):
            bones[f'{prefix}{i}'] = segments[i] @ about(vec(x, side * gash(x) * 1.1, top(x) - 0.06), turn_x(side * gape[i]))
    pose = Pose(bones | b.step(LIMBS, feet, {name: bones[HANGS[name]] for name in LEGS}, curl))
    pose.whips = []
    for k, (x, bone) in enumerate(((0.56, 's3'), (0.12, 's2'), (-0.32, 's1'), (-0.74, 's0'))):
        for side in (-1, 1):
            start = move(bones[bone], vec(x, side * 0.60, 0.70))
            way = bones[bone][:3, :3] @ vec(-0.2, side, 0.25)
            pose.whips.append(b.tentacle(b.writhe(start, way, 0.30, beat + k * 0.2, k + (side > 0), 10, 0.2, 0.7 + limp, 0.8 * (1 - limp), 0.03), 0.026, 0.3, vec(0.50, 0.30, 0.20), claw=0.1, sides=7))
    return pose


def wave(beat, size, lift=0.0):
    return [about(vec(x, 0, 0.45), turn_z(0.05 * size * np.sin(TAU * beat - i * 0.95)) @ turn_y(0.035 * size * np.sin(2 * TAU * beat - i * 0.95)), (0, 0.045 * size * np.sin(TAU * beat - i * 0.95), lift + 0.035 * size * np.cos(2 * TAU * beat - i * 0.95))) for i, (_, x) in enumerate(STOPS)]


def run(t):
    return heave(wave(t, 1.0), [0.10 * np.sin(TAU * t - i * 1.2) for i in range(5)], b.gait(t, LEGS, BEATS, STRIDE, 0.60, 0.20), t)


def idle(t):
    return heave(wave(t, 0.0, 0.016 * np.sin(TAU * t)), [0.05 - 0.22 * max(0.0, np.sin(TAU * t - i * 1.25)) for i in range(5)], b.home(LEGS), t)


def attack(t):
    """The front third lifts off the ground, gapes, and comes down on its prey."""
    rear = float(track(t, (0, 0), (0.34, 1), (0.42, 1), (0.56, -0.16), (0.72, -0.10), (1, 0)))
    gape = float(track(t, (0, 0), (0.30, -0.55), (0.44, -0.62), (0.56, 0.40), (0.74, 0.30), (1, 0)))
    push = float(track(t, (0, 0), (0.34, -0.12), (0.56, 0.26), (0.74, 0.20), (1, 0)))
    segments, m = [], about(vec(-1.05, 0, 0.3), np.eye(3), (push, 0, 0))
    for i, (_, x) in enumerate(STOPS):
        m = m @ about(vec(x - 0.26, 0, 0.45), turn_y(-rear * (0.0, 0.04, 0.16, 0.24, 0.20)[i]))
        segments.append(m)
    feet = b.home(LEGS, push)
    for name in ('aL', 'aR', 'bL', 'bR'):
        up = max(0.0, rear) * (0.62 if name[0] == 'a' else 0.34)
        feet[name] = (feet[name][0] + vec(0.10 * up, 0, up), 0.6 * up)
    return heave(segments, [gape * (0.35 + 0.16 * i) for i in range(5)], feet, t)


def death(t):
    """Rolls half over and deflates; the mouth stays open."""
    roll = float(track(t, (0, 0), (0.20, -0.16), (0.68, 0.98), (0.80, 0.90), (1, 0.94)))
    sink = float(track(t, (0, 0), (0.20, 0.04), (0.68, -0.20), (1, -0.27)))
    squash = 1 - 0.20 * float(ease((t - 0.5) / 0.5))
    segments = [b.swell(vec(x, 0, 0.45), (1, 1 + (1 - squash) * 0.5, squash), turn_z(0.16 * (i - 2) * float(ease(t))) @ turn_x(roll * (0.85 + 0.08 * i)), (0, -0.10 * t - 0.05 * abs(i - 2) * t, sink)) for i, (_, x) in enumerate(STOPS)]
    roots = {name: segments[int(HANGS[name][1])] for name in LEGS}
    return heave(segments, [-0.45 * float(ease(t))] * 5, b.curled(t, LEGS, roots, 0.40), t, 0.7 * float(ease(t)), float(ease(t)))


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 10, False), 'death': (death, 9, False)}
skins = build


def soft(pose):
    return pose.whips
