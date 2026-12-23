"""The Warren: a lung of stretched skin over a knot of tunnels. The young crawl out of the front mouth; the rest reach out of the sides."""
import numpy as np

import beast as b
from beast import TAU, track
from flesh import Blob, Cone, grow, unit, vec
from nest import bruised as paint
from nest import burst, heave, ribs, roots, spine, sprout, tendons
from rig import Pose, about, move, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
CORE, SPAN = vec(-0.10, 0, 0.30), vec(1.06, 1.00, 1.02)
GATE, OUT = vec(0.98, 0, 0.50), vec(0.92, 0, 0.42)
HOLES = [
    (vec(0.56, 0.72, 0.70), vec(0.55, 0.8, 0.40), 0.20), (vec(0.54, -0.76, 0.62), vec(0.55, -0.85, 0.36), 0.22), (vec(0.46, 0.20, 1.12), vec(0.55, 0.2, 0.85), 0.17),
    (vec(-0.16, -0.62, 1.12), vec(-0.05, -0.6, 0.8), 0.19), (vec(-0.30, 0.66, 1.06), vec(-0.2, 0.7, 0.75), 0.17), (vec(-0.74, 0.02, 1.08), vec(-0.6, 0.0, 0.8), 0.18),
]
ARMS = (0, 1, 2, 3, 5)
SACS = [(0.74, 0.40, 0.88, 0.12), (0.62, 0.50, 1.00, 0.09), (0.10, -0.94, 0.56, 0.17), (0.26, -0.98, 0.44, 0.11), (0.08, 0.96, 0.52, 0.16), (-0.08, 0.98, 0.66, 0.10), (-0.58, -0.60, 0.98, 0.14)]


def teeth(centre, way, radius, count, seed):
    """Thin uneven needles raking inward, some broken off short."""
    side, lift = b.basis(way)
    rng = np.random.default_rng(seed)
    shapes = []
    for row in range(3):
        for k in range(count - row * 3):
            a = (k + rng.uniform(-0.3, 0.3)) / (count - row * 3) * TAU
            out = side * np.cos(a) + lift * np.sin(a)
            root = centre + out * radius * (1.02 - 0.20 * row) - way * radius * 0.42 * row
            long = radius * rng.choice((0.34, 0.62, 0.80, 0.95))
            bent = root + way * long * 0.40 - out * long * 0.22
            shapes += [Cone(root, bent, 0.026, 0.017, 'mouth', 'tooth', 0.006), Cone(bent, root + way * long * 0.50 - out * long * 0.80, 0.017, 0.002, 'mouth', 'tooth', 0.004)]
    return shapes


def build():
    hill = [Blob(CORE, SPAN * 0.95, 'body', 'flesh', 0.10), Blob(vec(0.60, 0, 0.36), vec(0.54, 0.62, 0.56), 'body', 'flesh', 0.24), Blob(vec(-0.42, 0.40, 0.62), vec(0.56, 0.50, 0.62), 'body', 'flesh', 0.24), Blob(vec(-0.30, -0.42, 0.70), vec(0.56, 0.50, 0.66), 'body', 'flesh', 0.24)]
    hill += tendons(CORE, SPAN, 26, 'body', 12) + roots(13, 0.92, 1.56, 'body', 9)
    cage = ribs(CORE, SPAN, (0.72, 1.30, 1.95, 2.60, -0.72, -1.30, -1.95, -2.60), 'body', fat=0.080, top=0.84, lift=0.11, hook=0.62)
    lips, holes, guts = [], [], []
    for at, way, r in HOLES:
        rim, hole, gut = b.throat(at, unit(way), r, 'body', 2.0)
        lips += rim
        holes.append(hole)
        guts += gut
    rim, hole, gut = b.throat(GATE, unit(OUT), 0.40, 'mouth', 1.9)
    fangs = [s for a, long in ((2.45, 0.44), (0.69, 0.44), (1.57, 0.34)) for s in spine(GATE + vec(0.05, np.cos(a) * 0.46, np.sin(a) * 0.44), vec(0.75, -np.cos(a) * 0.35, 0.15), long, 0.060, 'mouth', 'plate', -0.5)]
    body = [*hill, *lips, *rim, *cage, *fangs, *b.sacs(SACS, 'body', mirror=False)]
    return [grow(body, [*holes, hole], step=0.0135, wrinkle=lambda p: wrinkles(p * 0.55) * 2.3, soften=0.018), grow([*guts, *gut], step=0.018), grow(teeth(GATE, unit(OUT), 0.38, 21, 5), step=0.0085)]


def nest(body, mouth, beat, reach=1.0, arms=1.0):
    pose = Pose({'body': body, 'mouth': body @ mouth})
    for i, k in enumerate(ARMS):
        at, way, r = HOLES[k]
        way = unit(way)
        grope = arms * (0.62 + 0.38 * np.sin(TAU * (beat * reach + i * 0.37)))
        root = move(body, at - way * r * 1.0)
        curve = b.writhe(root, way, max(0.02, (0.34 + r * 2.1) * grope), beat, i, 12, 0.12, 0.42, 0.34)
        pose.whips.append(b.tentacle(curve, r * 0.46 * max(0.05, min(1.0, arms)), 0.30, claw=0.26, sides=9))
        side = unit(np.cross(way, vec(0, 0, 1) + 0.01))
        for finger in (-1, 0, 1):
            end = curve[-2]
            ahead = unit(curve[-1] - curve[-3])
            out = unit(ahead + side * 0.75 * finger + vec(0, 0, 0.35 if finger == 0 else -0.15))
            claw = np.array([end + out * s * r * 1.05 * arms - vec(0, 0, 0.55 * r * s * s * arms) for s in np.linspace(0, 1, 6)])
            claw[:, 2] = np.maximum(claw[:, 2], 0.015)
            pose.whips.append(b.tentacle(claw, r * 0.17 * max(0.05, min(1.0, arms)), 0.08, claw=0.55, sides=6))
    return pose


def idle(t):
    return nest(heave(t), b.swell(GATE, 1 + 0.03 * np.sin(TAU * t)), t)


def work(t):
    """Something is on its way out: the hill heaves and the mouth gapes."""
    gape = float(track(t, (0, 0), (0.45, 1), (0.70, 0.75), (1, 0)))
    ripple = heave(t, 0.075)
    return nest(ripple, b.swell(GATE, (1 + 0.10 * gape, 1 + 0.17 * gape, 1 + 0.20 * gape), turn_y(-0.10 * gape), (0.05 * gape, 0, 0)), t, 2.0)


def build_up(t):
    return nest(sprout(0.05 + 0.95 * t), b.swell(GATE, 0.35 + 0.65 * t), t * 0.8, 1.0, float(np.clip(t * 1.8 - 0.8, 0.01, 1)))


def death(t):
    limp = float(np.clip(1.15 - t * 1.6, 0.35, 1))
    return nest(burst(t), about(GATE, turn_y(0.55 * min(1.0, t * 1.5)) @ turn_z(0.2 * t)), 0.2 + t * 0.4, 1.0, limp)


CLIPS = {'idle': (idle, 6, True), 'work': (work, 8, True), 'build': (build_up, 8, False), 'death': (death, 9, False)}
skins = build


def soft(pose):
    return pose.whips
