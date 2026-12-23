"""The Proving Ring: a floating dish of black sand under turning iron arches. Two practice blades fight on their own until someone can beat them."""
import numpy as np

from craft import TAU, at, banner, pose_of, slab
from flesh import vec
from gem import CERAMIC, GOLD, bow, leaf, noise, put, shard, surface
from rig import move, turn_x, turn_y, turn_z
from shrine import IRON, bob, dropped, iron_ring, lifted, raked_sand, turned
from skitter_moves import ease

FLOAT = 0.80
SHELLS = 3
HOOP, LEAN = 1.46, 0.80
HORNS = ((1.80, 1.10), (2.44, 1.42), (3.14, 1.62), (3.84, 1.42), (4.48, 1.10))
STEPS = ((1.62, 0.50, 0.26), (1.86, 0.25, 0.22))
WALL = [(1.13, FLOAT + 0.012), (1.17, FLOAT + 0.075), (1.29, FLOAT + 0.085), (1.345, FLOAT + 0.035), (1.30, FLOAT - 0.10), (1.10, FLOAT - 0.29), (0.78, FLOAT - 0.42), (0.42, FLOAT - 0.47)]


def shell(k):
    """A third of the ceramic bowl, with a gilded lip and a thin inlay in the owner's colour."""
    sides, n = 26, 27
    points, quads, _ = turned(WALL, CERAMIC, 0.24, sides, start=k / SHELLS * TAU + 0.62, share=0.955 / SHELLS)
    row, col = np.repeat(np.arange(len(WALL)), n), np.tile(np.arange(n), len(WALL))
    p = points.astype(np.float32)
    vein = np.exp(-(noise.layers(p + 3, 3.2, 1) / 0.045) ** 2) * (row > 3)
    swirl = np.exp(-((np.hypot((col - 13) * 0.10, (row - 4.6) * 0.55) - 0.55) / 0.10) ** 2) * (row > 3)
    gold = np.clip(np.maximum(vein, swirl) + (row == 3), 0, 1)[:, None]
    team = (row == 1) * (abs(col - 13) < 7) * 0.9
    tint = np.where(team[:, None] > 0, vec(0.6, 0.6, 0.6), CERAMIC * (1 - gold) + GOLD * gold)
    return points, quads, surface(points, tint, 0.24, team, 0.0, 0.10)


def bowl():
    core = turned([(1.14, FLOAT - 0.02), (1.05, FLOAT - 0.20), (0.74, FLOAT - 0.34), (0.38, FLOAT - 0.42), (0.16, FLOAT - 0.58), (0.004, FLOAT - 0.66)], IRON, 0.24)
    return [core, raked_sand(1.15, FLOAT)]


def horn(a, tall):
    """A tall blade behind the arena, bending in over it. Returns the blade and where its feathers hang."""
    out = np.array([np.cos(a), np.sin(a), 0.0])
    s = np.linspace(0, 1, 13)
    curve = out * (1.42 + 0.36 * np.sin(np.pi * s) - 0.24 * s ** 2)[:, None] + np.array([0, 0, 1.0]) * (FLOAT - 0.30 + (tall + 0.30) * s)[:, None]
    across = np.array([-np.sin(a), np.cos(a), 0.0])
    blade_ = shard(curve, leaf(13, 0.9, 0.42, 0.40) * 0.22, 0.060, across)
    core = shard(curve[1:9] + out * 0.045, leaf(8, 0.9, 0.5, 0.4) * 0.085, 0.030, across, 'glass')
    return [blade_, core], [(curve[i] + out * 0.05, out * 0.45 + across * side * 0.62 - np.array([0, 0, 0.85])) for i in (3, 5, 7) for side in (-1, 1)]


def hoop():
    """A heavy iron hoop with three ceramic weights, lying in the x-y plane."""
    band = put(iron_ring(HOOP, 0.052, 0.030), at(np.eye(4), 0, 0, 0, turn_y(np.pi / 2)))
    weights = []
    for k in range(3):
        a = k / 3 * TAU + 0.5
        weights.append(put(slab(0.44, 0.105, 0.075, 0.0, 'ceramic', 0.9, 0.55, 0.5), at(np.eye(4), np.cos(a) * HOOP, np.sin(a) * HOOP, 0, turn_z(a + np.pi / 2)) @ at(np.eye(4), -0.22, 0, 0)))
    return [band, *weights]


BOWL, RIM, BAND = bowl(), [shell(k) for k in range(SHELLS)], hoop()
HORN = [horn(*h) for h in HORNS]


def blade():
    """A practice sword along x, its grip at the origin."""
    edge = shard(bow((0.10, 0, 0), (0.86, 0, 0.05), (0, 0, -0.045), 10), leaf(10, 0.7, 0.8, 0.3) * 0.055, 0.016, vec(0, 0, 1), 'jade')
    back = shard(bow((0.08, 0, 0.040), (0.66, 0, 0.070), (0, 0, -0.03), 9), leaf(9, 0.8, 0.8, 0.3) * 0.034, 0.020, vec(0, 0, 1), 'ceramic')
    guard = put(iron_ring(0.075, 0.016, 0.014, sides=20), at(np.eye(4), 0.07, 0, 0.01))
    grip = shard(np.linspace(vec(-0.20, 0, 0), vec(0.06, 0, 0), 4), 0.022, 0.022, vec(0, 1, 0), 'team')
    return [edge, back, guard, grip]


BLADE = blade()


def duel(beat, heat):
    """Where the two blades are. heat 0: they rest over the sand. heat 1: they circle, clash and part."""
    spots = []
    for i in range(2):
        phase = TAU * (beat * heat * 0.5 + i * 0.5) + 0.5
        clash = abs(np.sin(TAU * beat)) if heat else 0.0
        far = 0.40 - 0.13 * clash
        high = 1.02 + 0.05 * np.sin(TAU * beat + i * np.pi) + 0.10 * heat * np.sin(TAU * 2 * beat + i * 2.2)
        aim = phase + np.pi + (0.95 - 1.5 * clash * heat) + 0.25
        spots.append(at(np.eye(4), np.cos(phase) * far, np.sin(phase) * far, high, turn_z(aim) @ turn_y(-0.35 + 0.75 * clash * heat) @ turn_x(0.4 * heat * np.sin(TAU * beat + i))))
    return spots


def arena(beat, heat=0.0, field=None, flow=1.0, fallen=0.0):
    """field moves loose piece number i, for construction and collapse. fallen lays the hoops flat."""
    hover = bob(beat, size=0.022)
    spin = np.pi * beat * heat + 0.12 * np.sin(TAU * beat) * (1 - heat) + 0.45
    loose = [(BOWL, hover)] + [([p], hover @ bob(beat, k * 2.1, 0.012)) for k, p in enumerate(RIM)]
    loose += [(BAND, at(hover, 0, 0, FLOAT + 0.34, turn_z(spin + k * np.pi) @ turn_x(LEAN * (1 - fallen)))) for k in range(2)]
    loose += [(parts, hover @ bob(beat, k * 0.9, 0.016)) for k, (parts, _) in enumerate(HORN)]
    loose += [(BLADE, m) for m in duel(beat, heat)]
    for i, (x, z, wide) in enumerate(STEPS):
        step = put(slab(3.0 * wide, 0.13, 0.045, 0.0, 'ceramic', 0.35, 0.75, 0.5), at(np.eye(4), 0, -1.5 * wide, 0, turn_z(np.pi / 2)))
        loose.append(([step], at(bob(beat, i, 0.018), x, 0, z)))
    pieces, size = [], float(np.clip(flow, 0.0, 1.0))
    for i, (parts, m) in enumerate(loose):
        m = m if field is None else field(m, i, len(loose))
        placed = [put(p, m) for p in parts]
        sunk = max(0.0, 0.012 - min(float(p[0][:, 2].min()) for p in placed))
        m = at(np.eye(4), 0, 0, sunk) @ m
        pieces += [(points + np.float32([0, 0, sunk]), quads, look) for points, quads, look in placed]
        k = i - 1 - SHELLS - 2
        if 0 <= k < len(HORN):
            for j, (root, way) in enumerate(HORN[k][1]):
                points, quads, look = put(banner(root, way, way * [1, 1, 0] + [0, 0, 0.5], 0.58 - 0.05 * (j // 2), 0.072, beat + j * 0.13 + k * 0.2, 0.10, 8), m)
                home = move(m, root)
                pieces.append((home + (points - home) * size, quads, look))
    return pose_of(*pieces)


def idle(t):
    return arena(t)


def work(t):
    return arena(t, 1.0)


def build(t):
    return arena(0.0, field=lambda m, i, n: lifted(m, i, t, n), flow=float(ease((t - 0.7) / 0.3)), fallen=float(1 - ease(t / 0.8)))


def death(t):
    return arena(0.2 * (1 - t), field=lambda m, i, n: dropped(m, i, t), flow=float(1 - ease(t / 0.5)), fallen=float(ease(t / 0.45)))


CLIPS = {'idle': (idle, 8, True), 'work': (work, 12, True), 'build': (build, 8, False), 'death': (death, 9, False)}


def skins():
    return []


def soft(pose):
    return pose.whips
