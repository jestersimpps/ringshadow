"""The Duskwing: four rotten sails, a pair of jaws, and a tail of bile it spits from."""
import numpy as np

import beast as b
from beast import TAU, ease, paint, track
from flesh import Blob, Cone, grow, unit, vec
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter import wrinkles

FLESHY = True
STRIDE = 2.2
MID = vec(0, 0, 0.72)
PATH = [vec(-0.20, 0, 0.70), vec(-0.02, 0, 0.75), vec(0.18, 0, 0.75), vec(0.30, 0, 0.71)]
GIRTH = (0.085, 0.125, 0.125, 0.085)
WINGS = {'fore': (vec(0.13, 0.07, 0.81), 0.98, 0.46, 0.42), 'hind': (vec(-0.10, 0.07, 0.79), 0.76, 0.40, -0.34)}
HOLES = {'fore': ((0.42, 0.72, 0.13), (0.70, 0.55, 0.10), (0.86, 0.90, 0.16), (0.22, 0.95, 0.12)), 'hind': ((0.55, 0.62, 0.13), (0.30, 0.92, 0.15), (0.84, 0.85, 0.18))}
TAIL = 7


def build():
    head = [Blob(vec(0.38, 0, 0.71), vec(0.105, 0.095, 0.082), 'head', 'flesh', 0.03)]
    for side in (-1, 1):
        root = vec(0.44, side * 0.055, 0.69)
        head += [Cone(root, root + vec(0.105, side * 0.060, -0.015), 0.034, 0.025, 'jaw' + ('L' if side > 0 else 'R'), 'plate', 0.012), Cone(root + vec(0.105, side * 0.060, -0.015), root + vec(0.215, side * 0.004, -0.045), 0.026, 0.003, 'jaw' + ('L' if side > 0 else 'R'), 'claw', 0.008)]
        head += [Cone(vec(0.40, side * 0.05, 0.77), vec(0.30, side * 0.12, 0.87), 0.026, 0.004, 'head', 'crest', 0.008)]
        for k in range(3):
            hook = vec(0.14 - 0.12 * k, side * 0.09, 0.66)
            head += [Cone(hook, hook + vec(0.03, side * 0.09, -0.07), 0.020, 0.015, 'trunk', 'sinew', 0.012, 0.2), Cone(hook + vec(0.03, side * 0.09, -0.07), hook + vec(0.00, side * 0.07, -0.18), 0.015, 0.003, 'trunk', 'claw', 0.006)]
    tail = []
    for k in range(TAIL):
        at = vec(-0.27 - 0.115 * k, 0, 0.665)
        r = 0.092 * (1 - 0.085 * k)
        tail += [Blob(at, vec(r * 0.95, r, r), f'tail{k}', 'sac', 0.012), Cone(at + vec(0, 0, r * 0.7), at + vec(-0.05, 0, r + 0.06), 0.028, 0.004, f'tail{k}', 'crest', 0.008), Blob(at + vec(0.055, 0, 0), vec(0.024, r * 0.72, r * 0.72), f'tail{k}', 'flesh', 0.010)]
    end = vec(-0.27 - 0.115 * TAIL, 0, 0.665)
    tail += [Cone(end + vec(0.06, 0, 0), end + vec(-0.12, 0, 0.03), 0.030, 0.003, f'tail{TAIL - 1}', 'claw', 0.01)]
    return [grow([*b.chain(PATH, GIRTH), *head, *tail, *b.armour(PATH, GIRTH, 4, 3, 0.78, 0.8, span=(0.0, 0.95))], step=0.0088, wrinkle=wrinkles)]


def wing(m, pair, side, flap, fold=0.0):
    root, span, chord, sweep = WINGS[pair]
    s, t = np.meshgrid(np.linspace(0, 1, 17), np.linspace(0, 1, 9), indexing='ij')
    rise = flap * (0.55 + 0.75 * s) + 0.16
    out = s * span * (1 - 0.62 * fold)
    bone = np.stack([sweep * s * (1.0 - 0.5 * s) * span - 0.75 * fold * s * span, side * out * np.cos(rise), out * np.sin(rise) + 0.05 * np.sin(np.pi * s)], axis=-1)
    width = chord * (0.42 + 1.25 * s * (1 - s) + 0.30 * (1 - s)) * (1 + 0.16 * np.sin(s * 23 + (1.3 if pair == 'fore' else 0.2)) * t)
    hang = np.stack([-width * t, side * 0.04 * t, -0.10 * t ** 2 * (1 + flap) - 0.03 * np.sin(np.pi * t * 2 + s * 5)], axis=-1)
    local = bone + hang + (root * vec(1, side, 1))[None, None]
    grid = local.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
    spar = b.tentacle(grid.reshape(17, 9, 3)[:, 0], 0.030, 0.22, claw=0.10, stripe=True, sides=7)
    ribs = [b.tentacle(grid.reshape(17, 9, 3)[k], 0.012, 0.15, claw=0, sides=6) for k in (4, 8, 12)]
    return [b.membrane(grid.reshape(17, 9, 3), HOLES[pair]), spar, *ribs]


def fly(trunk, head, jaws, tail, flaps, fold=0.0):
    bones = {'trunk': trunk, 'head': trunk @ head}
    for name, side in (('jawL', 1), ('jawR', -1)):
        bones[name] = bones['head'] @ about(vec(0.44, side * 0.055, 0.69), turn_z(side * jaws))
    m = trunk
    for k in range(TAIL):
        m = m @ about(vec(-0.22 - 0.115 * k, 0, 0.665), turn_y(-tail[0](k)) @ turn_z(tail[1](k)))
        bones[f'tail{k}'] = m
    pose = Pose(bones)
    pose.whips = [piece for (pair, side), flap in flaps.items() for piece in wing(trunk, pair, side, flap, fold)]
    return pose


def beats(a, size, lift=0.10):
    return {('fore', 1): lift + size * np.sin(a), ('fore', -1): lift + size * np.sin(a), ('hind', 1): lift + size * np.sin(a - 1.1), ('hind', -1): lift + size * np.sin(a - 1.1)}


def droop(a, hang, sway=0.10):
    return (lambda k: hang + 0.07 * np.sin(a - k * 0.7), lambda k: sway * np.sin(a - k * 0.6))


def run(t):
    a = TAU * t
    return fly(about(MID, turn_y(0.12), (0, 0, -0.035 * np.sin(a))), about(PATH[-1], turn_y(-0.08)), 0.08, droop(a, 0.05), beats(a, 0.58))


def idle(t):
    a = TAU * t
    return fly(about(MID, turn_y(-0.10), (0, 0, -0.045 * np.sin(a))), about(PATH[-1], turn_y(0.12)), 0.12 + 0.08 * np.sin(a), droop(a, 0.17), beats(a, 0.50, 0.14))


def attack(t):
    """The tail curls under, the sacs squeeze, the jaws fly open."""
    curl = float(track(t, (0, 0.10), (0.30, 0.34), (0.45, 0.40), (0.60, 0.05), (1, 0.12)))
    jab = float(track(t, (0, 0), (0.34, 0.02), (0.48, -0.10), (1, 0)))
    gape = float(track(t, (0, 0.1), (0.34, 0.2), (0.46, 0.80), (0.70, 0.55), (1, 0.1)))
    a = TAU * t * 1.0
    return fly(about(MID, turn_y(-0.22 - 0.5 * jab), (jab, 0, -0.03 * np.sin(a))), about(PATH[-1], turn_y(0.18)), gape, droop(a, curl, 0.03), beats(a, 0.45, 0.22))


def death(t):
    """Folds up, spins down and lands in its own bile."""
    fall = float(track(t, (0, 0), (0.60, 1), (0.70, 0.93), (1, 1)))
    trunk = about(MID, turn_z(1.6 * float(ease(t / 0.7))) @ turn_x(0.45 * fall) @ turn_y(0.28 * np.sin(np.pi * fall)), (0, 0, -0.565 * fall))
    flap = {('fore', 1): 0.9 - 0.98 * fall, ('fore', -1): 0.5 - 0.50 * fall, ('hind', 1): 0.8 - 0.90 * fall, ('hind', -1): 0.4 - 0.42 * fall}
    return fly(trunk, about(PATH[-1], turn_y(0.2 * fall) @ turn_z(0.5 * fall)), 0.5 * fall, (lambda k: 0.16 * (1 - fall), lambda k: 0.24 * fall), flap, 0.45 * float(np.sin(np.pi * min(1, t / 0.75))) + 0.18 * fall)


CLIPS = {'run': (run, 8, True), 'idle': (idle, 8, True), 'attack': (attack, 8, False), 'death': (death, 9, False)}
skins = build


def soft(pose):
    return pose.whips
