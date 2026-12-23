"""The Lighthouse: a crawling scrap fortress. The crawler carries a turning upper works with twin guns and a beacon. x is forward, y is left, z is up."""
import numpy as np

from flesh import vec
from kit import Kit, awning
from rig import turn_x, turn_y, turn_z

PODS = {'podFL': vec(0.88, 0.78, 0), 'podFR': vec(0.88, -0.78, 0), 'podRL': vec(-0.88, 0.78, 0), 'podRR': vec(-0.88, -0.78, 0)}
TREAD_LONG, TREAD_TALL, TREAD_WIDE = 1.24, 0.60, 0.50
LINKS = 30
SLEW = 0.92
GUNS = {'gunL': 0.23, 'gunR': -0.23}
TRUNNION = vec(0.86, 0, 1.36)
TOWER_FOOT = vec(-0.18, 0, 1.92)
LAMP = vec(-0.18, 0, 2.80)
STACKS = {'stackL': vec(-0.88, 0.27, 1.55), 'stackR': vec(-0.88, -0.05, 1.55)}


def loop(s):
    """A point and heading on the tread path, s from 0 to 1."""
    r = TREAD_TALL / 2
    flat = TREAD_LONG - 2 * r
    round_ = np.pi * r
    d = (s % 1) * 2 * (flat + round_)
    if d < flat:
        return flat / 2 - d, 0.0, np.pi
    d -= flat
    if d < round_:
        a = d / r
        return -flat / 2 - np.sin(a) * r, r - np.cos(a) * r, np.pi - a
    d -= round_
    if d < flat:
        return -flat / 2 + d, TREAD_TALL, 0.0
    a = (d - flat) / r
    return flat / 2 + np.sin(a) * r, r + np.cos(a) * r, -a


def treads(roll):
    kit = Kit()
    for name, spot in PODS.items():
        for k in range(LINKS):
            x, z, a = loop((k + roll) / LINKS)
            turn = turn_y(-a)
            kit.count = k
            kit.box(spot + vec(x, 0, z + 0.012), (0.050, TREAD_WIDE / 2, 0.020), 'iron' if k % 5 else 'rust', name, turn)
            kit.box(spot + vec(x, 0, z + 0.012) + turn @ vec(0, 0, 0.026), (0.016, TREAD_WIDE / 2 - 0.01, 0.014), 'iron', name, turn)
    return kit.merged()


def pods(kit):
    for i, (name, spot) in enumerate(PODS.items()):
        side = np.sign(spot[1])
        kit.box(spot + vec(0, 0, 0.31), (0.46, 0.17, 0.19), 'soot', name)
        kit.box(spot + vec(0, side * 0.265, 0.40), (0.34, 0.014, 0.11), 'hull' if i % 2 else 'team', name, taper=(0.86, 1))
        kit.box(spot + vec(0, side * 0.15, 0.665), (0.30, 0.13, 0.018), 'rust', name)
        for x in (-0.32, 0.32):
            kit.drum(spot + vec(x, side * 0.12, 0.31), spot + vec(x, side * 0.275, 0.31), 0.215, 0.200, 'iron', name, 18, 'rust')
            kit.drum(spot + vec(x, side * 0.27, 0.31), spot + vec(x, side * 0.305, 0.31), 0.066, 0.054, 'brass', name, 10)
        for x in (-0.15, 0.0, 0.15):
            kit.drum(spot + vec(x, side * 0.15, 0.13), spot + vec(x, side * 0.272, 0.13), 0.080, 0.075, 'iron', name, 12, 'hull')
        kit.box(spot + vec(0, -side * 0.22, 0.42), (0.18, 0.16, 0.10), 'iron', name)


def chassis(kit):
    kit.box(vec(0, 0, 0.56), (1.18, 0.44, 0.17), 'iron', 'base', taper=(1.04, 1.1))
    kit.box(vec(1.20, 0, 0.55), (0.10, 0.40, 0.19), 'hull', 'base', turn_y(0.25))
    kit.box(vec(-1.22, 0, 0.55), (0.09, 0.40, 0.18), 'rust', 'base', turn_y(-0.2))
    for y in (-0.24, 0.0, 0.24):
        kit.box(vec(1.30, y, 0.50), (0.035, 0.055, 0.17), 'team' if y == 0 else 'rust', 'base', turn_y(0.25))
        kit.drum(vec(1.27, y * 1.4, 0.36), vec(1.47, y * 1.5, 0.30), 0.028, 0.006, 'iron', 'base', 8)
    kit.box(vec(0, 0, 0.765), (1.36, 0.80, 0.030), 'wood', 'base')
    for k in range(17):
        kit.box(vec(-1.28 + k * 0.16, 0, 0.80), (0.070, 0.83, 0.012), 'wood' if k % 4 else 'rust', 'base')
    for side in (-1, 1):
        kit.box(vec(0, side * 0.83, 0.765), (1.38, 0.022, 0.055), 'iron', 'base')
        kit.box(vec(0.0, side * 0.60, 0.50), (0.34, 0.16, 0.20), 'rust' if side > 0 else 'hull', 'base')
        kit.patches(vec(-0.32, side * 0.77, 0.36), vec(0.64, 0, 0), vec(0, 0, 0.30 * 1.0), 0.004 * side, 'base', 3 + side, 6)
        kit.box(vec(0.0, side * 0.775, 0.46), (0.22, 0.012, 0.13), 'team', 'base')
        kit.fence([(-1.34, side * 0.80), (-0.50, side * 0.80)], 0.80, 'base')
        kit.fence([(0.50, side * 0.80), (1.34, side * 0.80)], 0.80, 'base')
        kit.ladder(vec(0.40, side * 0.90, 0.10), vec(0.40, side * 0.86, 0.95), vec(0.085, 0, 0), 'base')
    kit.fence([(1.34, -0.80), (1.34, 0.80)], 0.80, 'base')
    kit.fence([(-1.34, -0.80), (-1.34, 0.80)], 0.80, 'base')
    r = np.random.default_rng(5)
    for x, y in ((1.14, 0.60), (1.18, -0.58), (-1.18, 0.62), (-1.10, -0.60), (-1.20, 0.36), (1.18, 0.34)):
        s = r.uniform(0.075, 0.12)
        kit.box(vec(x, y, 0.81 + s), (s, s * r.uniform(0.7, 1.1), s), r.choice(['wood', 'rust', 'hull', 'iron']), 'base', turn_z(r.uniform(-0.5, 0.5)))
    for x, y in ((-1.16, -0.32), (0.98, 0.66)):
        kit.drum(vec(x, y, 0.81), vec(x, y, 1.02), 0.075, 0.075, 'rust', 'base', 14)
    kit.drum(vec(0, 0, 0.80), vec(0, 0, SLEW), 0.66, 0.62, 'iron', 'base', 36)


def crawler():
    kit = Kit()
    pods(kit)
    chassis(kit)
    return kit.merged()


def guns(kit):
    for name, y in GUNS.items():
        kit.drum(vec(0.78, y, 1.36), vec(1.10, y, 1.37), 0.125, 0.115, 'iron', name, 18)
        kit.drum(vec(1.06, y, 1.37), vec(1.78, y, 1.40), 0.080, 0.070, 'hull', name, 18)
        kit.drum(vec(1.30, y, 1.38), vec(1.36, y, 1.383), 0.094, 0.094, 'team', name, 18)
        kit.drum(vec(1.70, y, 1.397), vec(1.93, y, 1.407), 0.108, 0.104, 'iron', name, 18, 'soot')
        kit.drum(vec(1.925, y, 1.4065), vec(1.934, y, 1.407), 0.066, 0.066, 'soot', name, 14)
        kit.drum(vec(0.98, y, 1.50), vec(1.42, y, 1.505), 0.028, 0.028, 'brass', name, 10)


def gunhouse(kit):
    kit.box(vec(0.50, 0, 1.33), (0.42, 0.53, 0.30), 'hull', 'top', taper=(0.86, 0.90), shear=-0.05)
    kit.box(vec(0.93, 0, 1.30), (0.030, 0.50, 0.24), 'rust', 'top', turn_y(-0.20))
    kit.box(vec(0.44, 0.0, 1.645), (0.24, 0.30, 0.020), 'iron', 'top')
    kit.drum(vec(0.38, 0.14, 1.64), vec(0.38, 0.14, 1.73), 0.115, 0.095, 'rust', 'top', 16)
    kit.box(vec(0.52, -0.20, 1.72), (0.085, 0.07, 0.065), 'iron', 'top')
    kit.box(vec(0.607, -0.20, 1.73), (0.006, 0.045, 0.028), 'lens', 'top')
    for side in (-1, 1):
        kit.box(vec(0.50, side * 0.532, 1.36), (0.25, 0.016, 0.17), 'team', 'top', turn_x(side * 0.09))
        kit.patches(vec(0.12, side * 0.540, 1.08), vec(0.76, 0, 0), vec(0, -side * 0.05, 0.50), 0.010 * side, 'top', 11 + side, 5, ('hull', 'rust', 'iron'))
    kit.patches(vec(0.10, -0.44, 1.655), vec(0.66, 0, 0), vec(0, 0.88, 0), 0.010, 'top', 17, 7, ('hull', 'rust', 'team', 'hull'))


def keep(kit):
    kit.box(vec(-0.05, 0, 0.965), (1.02, 0.72, 0.045), 'iron', 'top')
    for k in range(12):
        kit.box(vec(-1.00 + k * 0.175, 0, 1.014), (0.078, 0.74, 0.010), 'wood' if k % 3 else 'iron', 'top')
    kit.box(vec(-0.22, 0, 1.42), (0.36, 0.50, 0.42), 'hull', 'top', taper=(0.94, 0.92))
    kit.box(vec(-0.22, 0, 1.86), (0.41, 0.53, 0.028), 'iron', 'top')
    for side in (-1, 1):
        kit.patches(vec(-0.55, side * 0.508, 1.05), vec(0.66, 0, 0), vec(0, -side * 0.03, 0.76), 0.008 * side, 'top', 23 + side, 9)
        kit.box(vec(-0.24, side * 0.512, 1.62), (0.20, 0.010, 0.022), 'lens', 'top')
        kit.box(vec(-0.38, side * 0.515, 1.22), (0.075, 0.012, 0.13), 'iron', 'top')
        kit.ladder(vec(0.02, side * 0.56, 1.02), vec(0.02, side * 0.52, 1.90), vec(0.065, 0, 0), 'top', 9)
        kit.fence([(-0.60, side * 0.52), (0.18, side * 0.52)], 1.88, 'top', 0.14, 0.2)
        kit.fence([(-1.05, side * 0.71), (0.10, side * 0.71)], 1.01, 'top', 0.16, 0.23)
    kit.box(vec(-0.80, 0.10, 1.29), (0.24, 0.44, 0.27), 'rust', 'top', taper=(0.92, 0.94))
    kit.patches(vec(-1.045, -0.30, 1.06), vec(0, 0.80, 0), vec(0, 0, 0.46), -0.006, 'top', 31, 7)
    kit.box(vec(-1.05, 0.10, 1.26), (0.012, 0.16, 0.10), 'soot', 'top')
    for k in range(5):
        kit.box(vec(-1.066, 0.10, 1.18 + k * 0.04), (0.010, 0.15, 0.010), 'iron', 'top')
    kit.drum(vec(-0.86, -0.46, 1.06), vec(-0.40, -0.60, 1.06), 0.088, 0.088, 'brass', 'top', 14)
    for x, y, h in ((0.05, 0.62, 1.9), (0.05, -0.62, 1.8), (-0.62, 0.66, 1.75), (-0.62, -0.66, 1.62)):
        kit.rail([vec(x, y, 1.0), vec(x, y, h)], 'iron', 'top', 0.016)


def tower(kit):
    x = TOWER_FOOT[0]
    kit.box(vec(x, 0, 2.09), (0.27, 0.31, 0.21), 'hull', 'tower', taper=(0.88, 0.88))
    for side in (-1, 1):
        kit.box(vec(x, side * 0.300, 2.12), (0.15, 0.010, 0.030), 'lens', 'tower', turn_x(side * 0.09))
        kit.patches(vec(x - 0.24, side * 0.304, 1.92), vec(0.48, 0, 0), vec(0, -side * 0.035, 0.36), 0.008 * side, 'tower', 41 + side, 4)
    kit.box(vec(x + 0.262, 0, 2.12), (0.010, 0.18, 0.032), 'lens', 'tower', turn_y(-0.075))
    kit.box(vec(x + 0.275, 0, 1.99), (0.014, 0.20, 0.050), 'team', 'tower')
    kit.box(vec(x, 0, 2.33), (0.35, 0.38, 0.022), 'iron', 'tower')
    kit.fence([(x - 0.33, -0.36), (x + 0.33, -0.36), (x + 0.33, 0.36), (x - 0.33, 0.36), (x - 0.33, -0.36)], 2.35, 'tower', 0.13, 0.17)
    kit.drum(vec(x, 0, 2.35), vec(x, 0, 2.52), 0.22, 0.17, 'rust', 'tower', 18)
    kit.drum(vec(x, 0, 2.52), vec(x, 0, 2.56), 0.235, 0.235, 'iron', 'tower', 20)
    kit.drum(vec(x, 0, 2.56), vec(x, 0, 2.93), 0.170, 0.170, 'lamp', 'tower', 20)
    for k in range(8):
        a = k / 8 * 2 * np.pi
        kit.rail([vec(x + 0.205 * np.cos(a), 0.205 * np.sin(a), 2.56), vec(x + 0.205 * np.cos(a), 0.205 * np.sin(a), 2.93)], 'iron', 'tower', 0.013)
    kit.drum(vec(x, 0, 2.93), vec(x, 0, 2.97), 0.245, 0.235, 'iron', 'tower', 20)
    kit.drum(vec(x, 0, 2.97), vec(x, 0, 3.10), 0.21, 0.06, 'team', 'tower', 20)
    kit.rail([vec(x, 0, 3.08), vec(x, 0, 3.24)], 'iron', 'tower', 0.014)
    kit.rail([vec(x - 0.28, 0.30, 2.35), vec(x - 0.34, 0.36, 2.98)], 'iron', 'tower', 0.012)
    kit.rail([vec(x + 0.24, -0.33, 2.35), vec(x + 0.26, -0.40, 2.82)], 'iron', 'tower', 0.012)
    kit.drum(vec(x - 0.30, -0.28, 2.50), vec(x - 0.36, -0.36, 2.58), 0.02, 0.13, 'hull', 'tower', 16)


def stacks(kit):
    for name, foot in STACKS.items():
        kit.drum(foot, foot + vec(0, 0, 0.80), 0.082, 0.070, 'iron', name, 16)
        kit.drum(foot + vec(0, 0, 0.72), foot + vec(0, 0, 0.90), 0.092, 0.098, 'soot', name, 16)
        for z in (0.12, 0.42):
            kit.drum(foot + vec(0, 0, z), foot + vec(0, 0, z + 0.045), 0.094, 0.094, 'rust', name, 16)


def upper_works():
    kit = Kit()
    keep(kit)
    gunhouse(kit)
    guns(kit)
    tower(kit)
    stacks(kit)
    return kit.merged()


def rags(sway):
    lift = 0.02 * np.sin(sway * 2 * np.pi)
    return [
        ('top', awning((vec(-0.60, 0.50, 1.84), vec(0.05, 0.50, 1.86), vec(0.10, 0.86, 1.40 + lift), vec(-0.68, 0.88, 1.36 - lift)), 0.10, seed=1, tears=0.05)),
        ('top', awning((vec(-0.58, -0.50, 1.80), vec(0.02, -0.50, 1.84), vec(0.02, -0.90, 1.32 - lift), vec(-0.70, -0.86, 1.36 + lift)), 0.12, seed=4, tears=0.07)),
        ('tower', awning((vec(-0.52, 0.36, 2.97), vec(-0.515, 0.355, 2.80), vec(-0.86, 0.44 + 2 * lift, 2.76), vec(-0.86, 0.44 + 2 * lift, 2.94)), 0.03, 'team', 2, 12, 10)),
    ]
