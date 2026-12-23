"""The Muster Hall: a cargo hold of the Patient Ada on its side. The loading ramp is the door and the roof is the drill deck."""
import numpy as np

from flesh import vec
from kit import Kit, awning
from motor import TAU, ease, machine_pose
from rig import about, move, turn_x, turn_y, turn_z
from yard import arrive, barrel, crash, hose, jack, panel, rest, rib

FLOOR = 0.24
BACK, MOUTH = -1.28, 0.84
LEFT = [(0.98, FLOOR), (1.04, 0.86), (0.86, 1.28), (0.46, 1.50)]
RIGHT = [(-y, z) for y, z in LEFT]
RIBS = (-1.26, -0.74, -0.22, 0.30, 0.82)
DECK = 1.54
POST = vec(-0.42, -0.06, DECK + 0.03)
FAN = vec(-1.00, 0.52, DECK + 0.08)
MAST = vec(-1.12, -0.62, DECK)
LANTERN = vec(-0.86, -0.62, DECK + 0.98)
RAMP = vec(MOUTH, 0, FLOOR)


def footing(kit):
    for x in (-1.05, -0.20, 0.66):
        for y in (-0.90, 0.90):
            jack(kit, (x, y), FLOOR + 0.02, 'feet')
    for y in (-0.62, 0.0, 0.62):
        kit.box(vec(-0.22, y, FLOOR - 0.055), (1.06, 0.05, 0.045), 'iron', 'feet')


def inside(kit):
    kit.box(vec(-0.22, 0, FLOOR), (1.06, 0.97, 0.022), 'iron', 'inside')
    kit.box(vec(BACK + 0.02, 0, 0.84), (0.03, 0.95, 0.60), 'hull', 'inside', taper=(1, 0.62))
    kit.box(vec(0.08, 0, 0.84), (0.02, 0.90, 0.58), 'soot', 'inside', taper=(1, 0.66))
    for k in range(5):
        y = -0.46 + 0.22 * k
        kit.box(vec(0.20, y, 0.58), (0.10, 0.10, 0.32), ('hull', 'rust', 'hull', 'team', 'hull')[k], 'inside')
        kit.box(vec(0.305, y, 0.74), (0.006, 0.055, 0.020), 'soot', 'inside')
    kit.box(vec(0.56, 0.88, 0.66), (0.26, 0.03, 0.26), 'wood', 'inside')
    for k in range(5):
        x = 0.36 + 0.10 * k
        kit.rail([vec(x, 0.80, FLOOR + 0.05), vec(x + 0.03, 0.82, 0.92)], 'iron', 'inside', 0.017)
        kit.box(vec(x, 0.79, 0.40), (0.018, 0.022, 0.09), 'wood', 'inside')
        kit.box(vec(x + 0.016, 0.795, 0.66), (0.014, 0.024, 0.05), 'lens', 'inside')
    kit.box(vec(0.56, -0.74, 0.42), (0.24, 0.12, 0.022), 'wood', 'inside')
    for x, kind in ((0.44, 'team'), (0.56, 'brass'), (0.68, 'rag')):
        kit.drum(vec(x, -0.74, 0.44), vec(x, -0.74, 0.50 + 0.02 * (kind == 'rag')), 0.045, 0.040, kind, 'inside', 12)
    for x in (0.38, 0.74):
        kit.box(vec(x, -0.74, 0.32), (0.025, 0.09, 0.07), 'iron', 'inside')
    kit.box(vec(0.135, 0, 1.22), (0.018, 0.42, 0.030), 'lamp', 'inside')
    for k in range(4):
        kit.box(vec(0.62, -0.36 + 0.24 * k, FLOOR + 0.03), (0.16, 0.085, 0.012), 'rag' if k % 2 else 'team', 'inside', turn_z(0.06 * k))


def walls(kit):
    for side, profile in (('sideL', LEFT), ('sideR', RIGHT)):
        for i, (x0, x1) in enumerate(zip(RIBS, RIBS[1:])):
            for j, (a, b) in enumerate(zip(profile, profile[1:])):
                if i == 3 and j:
                    continue
                kind = 'team' if i == 2 else ('rust' if (i * 3 + j) % 7 == 4 else 'hull')
                panel(kit, a, b, x0, x1, kind, side)
        for x in RIBS:
            rib(kit, profile, x, side)
        s = 1 if side == 'sideL' else -1
        kit.box(vec(-0.48, s * 1.035, 0.74), (0.13, 0.02, 0.10), 'iron', side)
        kit.box(vec(-0.48, s * 1.055, 0.74), (0.10, 0.012, 0.072), 'lens', side)
        kit.patches(vec(-1.2, s * 1.03, 0.34), vec(0.9, 0, 0), vec(0, 0, 0.4), 0.018 * s, side, 31 + s, 4, ('rust', 'iron', 'hull'))
        kit.box(vec(MOUTH + 0.03, s * 0.99, 0.62), (0.05, 0.06, 0.38), 'rust', side)
        kit.drum(vec(MOUTH + 0.06, s * 1.02, 1.02), vec(MOUTH + 0.13, s * 1.02, 1.02), 0.052, 0.046, 'lamp', side, 12)
    kit.ladder(vec(-0.95, -1.16, 0.03), vec(-0.95, -0.90, DECK + 0.12), vec(0.10, 0, 0), 'sideR', 10)


def roof(kit):
    for i, (x0, x1) in enumerate(zip(RIBS[:-1], RIBS[1:-1])):
        panel(kit, (-0.47, 1.50), (0.47, 1.50), x0, x1, 'team' if i == 2 else 'hull', 'roof')
    for x in RIBS:
        kit.box(vec(x, 0, 1.50), (0.035, 0.48, 0.045), 'iron', 'roof')
    kit.box(vec(MOUTH + 0.05, 0, 1.44), (0.06, 0.56, 0.085), 'rust', 'roof')
    for y in np.linspace(-0.44, 0.44, 7):
        kit.box(vec(MOUTH + 0.115, y, 1.44), (0.006, 0.034, 0.06), 'team', 'roof', turn_x(0.5))
    for k in range(10):
        kit.box(vec(-1.18 + k * 0.155, 0, DECK + 0.012), (0.070, 0.76, 0.014), 'wood' if k % 4 else 'rust', 'deck')
    for y in (-0.72, 0.72):
        kit.box(vec(-0.48, y, DECK - 0.03), (0.78, 0.03, 0.04), 'iron', 'deck')
    corners = [(-1.24, -0.74), (0.28, -0.74), (0.28, 0.74), (-1.24, 0.74), (-1.24, -0.74)]
    for (x0, y0), (x1, y1) in zip(corners, corners[1:]):
        kit.rail([vec(x0, y0, DECK), vec(x0, y0, DECK + 0.27)], 'iron', 'deck', 0.018)
        ropes = np.linspace(0, 1, 9)
        for high in (0.24, 0.14):
            kit.rail([vec(x0 + (x1 - x0) * s, y0 + (y1 - y0) * s, DECK + high - 0.05 * np.sin(np.pi * s)) for s in ropes], 'rag', 'deck', 0.013)
    for x, y, s, kind in ((0.10, 0.56, 0.105, 'wood'), (0.12, 0.33, 0.080, 'rust'), (0.12, -0.58, 0.095, 'hull')):
        kit.box(vec(x, y, DECK + 0.03 + s), (s, s, s), kind, 'deck', turn_z(x * y * 4))
    kit.rail([MAST, MAST + vec(0, 0, 1.10)], 'iron', 'mast', 0.026, 8)
    kit.rail([MAST + vec(0, 0, 1.06), LANTERN + vec(0, 0, 0.08)], 'iron', 'mast', 0.018, 8)
    kit.rail([MAST + vec(0, 0, 0.72), MAST + vec(0.20, 0, 1.06)], 'iron', 'mast', 0.012)
    kit.drum(MAST + vec(0.02, 0.05, 0.60), MAST + vec(0.20, 0.14, 0.62), 0.030, 0.095, 'brass', 'mast', 14, 'soot')


def clutter(kit):
    for spot, kind in (((-1.02, 1.30), 'rust'), ((-0.78, 1.38), 'team'), ((-0.92, 1.30, 0.30), 'hull')):
        barrel(kit, spot, 'yard', kind)
    for x, y, s, kind in ((0.10, 1.34, 0.15, 'wood'), (0.42, 1.36, 0.11, 'hull'), (0.14, 1.32, 0.10, 'rust')):
        kit.box(vec(x, y, s + (0.30 if kind == 'rust' else 0)), (s, s, s), kind, 'yard', turn_z(x * 5))
    for x, y, z, a in ((1.02, -1.18, 0.05, 0.1), (1.22, -1.02, 0.05, 0.9), (1.30, -0.78, 0.05, 1.5), (1.12, -1.11, 0.14, 0.5), (1.27, -0.90, 0.14, 1.2)):
        kit.box(vec(x, y, z), (0.125, 0.070, 0.042), 'rag', 'yard', turn_z(a), taper=(0.85, 0.8))
    kit.drum(vec(-0.62, -0.46, DECK - 0.05), vec(-0.62, -0.46, DECK + 0.46), 0.058, 0.050, 'rust', 'deck', 12)
    kit.drum(vec(-0.62, -0.46, DECK + 0.45), vec(-0.62, -0.46, DECK + 0.52), 0.088, 0.040, 'iron', 'deck', 12)
    kit.drum(vec(-1.02, -0.08, DECK + 0.19), vec(-0.78, -0.08, DECK + 0.19), 0.15, 0.15, 'hull', 'deck', 16, 'rust')
    for x in (-0.98, -0.82):
        kit.box(vec(x, -0.08, DECK + 0.05), (0.02, 0.13, 0.05), 'iron', 'deck')
    hose(kit, [vec(-0.90, 0.06, DECK + 0.10), vec(-0.90, 0.80, DECK + 0.02), vec(-0.90, 1.05, 1.0), vec(-0.90, 1.10, 0.30)], 'brass', 'deck', 0.024)
    hose(kit, [MAST + vec(0, 0, 0.94), vec(0.28, -0.74, DECK + 0.26), vec(0.80, -0.88, 1.24)], 'rubber', 'mast', 0.011, 0.12)
    hose(kit, [vec(0.82, -0.70, 1.36), vec(0.82, 0.0, 1.52), vec(0.82, 0.70, 1.36)], 'rubber', 'roof', 0.012, 0.09)
    for y in (-0.52, -0.18, 0.18, 0.52):
        kit.drum(vec(0.84, y, 1.36), vec(0.84, y, 1.42), 0.030, 0.018, 'lamp', 'roof', 8)
    for s in (-1, 1):
        for high in (0.44, 0.56):
            hose(kit, [vec(-1.22, s * 1.075, high), vec(0.24, s * 1.075, high)], 'brass' if high < 0.5 else 'iron', 'sideL' if s > 0 else 'sideR', 0.020)
    kit.rail([vec(-0.10, 0.60, DECK), vec(-0.10, 0.60, DECK + 0.74)], 'iron', 'deck', 0.012)
    for k in range(4):
        kit.rail([vec(-0.10, 0.60 - 0.15 + 0.02 * k, DECK + 0.44 + 0.09 * k), vec(-0.10, 0.60 + 0.15 - 0.02 * k, DECK + 0.44 + 0.09 * k)], 'iron', 'deck', 0.008)


def movers(kit):
    """The turning parts, each round its own origin."""
    kit.lift = DECK
    kit.drum(vec(0, 0, 0), vec(0, 0, 0.06), 0.15, 0.13, 'iron', 'post', 16)
    kit.drum(vec(0, 0, 0.05), vec(0, 0, 0.62), 0.050, 0.042, 'hull', 'post', 12)
    for k, high in enumerate((0.24, 0.38, 0.52)):
        a = k * TAU / 3
        way = vec(np.cos(a), np.sin(a), 0)
        kit.rail([way * 0.03 + vec(0, 0, high), way * 0.40 + vec(0, 0, high)], 'iron', 'post', 0.018)
        kit.drum(way * 0.26 + vec(0, 0, high), way * 0.46 + vec(0, 0, high), 0.062, 0.062, 'team' if k == 1 else 'rag', 'post', 12)
    for k in range(5):
        kit.box(vec(0.10 * np.cos(k * TAU / 5), 0.10 * np.sin(k * TAU / 5), 0.03), (0.075, 0.034, 0.006), 'iron', 'fan', turn_z(k * TAU / 5) @ turn_x(0.45))
    kit.drum(vec(0, 0, 0), vec(0, 0, 0.05), 0.030, 0.026, 'brass', 'fan', 10)
    kit.drum(vec(0, 0, -0.07), vec(0, 0, 0.07), 0.058, 0.058, 'lamp', 'lantern', 12)
    for z in (-0.085, 0.085):
        kit.drum(vec(0, 0, z - 0.014), vec(0, 0, z + 0.014), 0.080, 0.072, 'iron', 'lantern', 12)
    for k in range(5):
        a = k * TAU / 5
        kit.rail([vec(0.068 * np.cos(a), 0.068 * np.sin(a), -0.08), vec(0.068 * np.cos(a), 0.068 * np.sin(a), 0.08)], 'iron', 'lantern', 0.008)
    kit.lift = 0
    long = 0.66
    kit.box(vec(long / 2, 0, 0), (long / 2, 0.80, 0.026), 'iron', 'ramp')
    for i, y in enumerate((-0.60, -0.30, 0.0, 0.30, 0.60)):
        kit.box(vec(long / 2, y, 0.030), (long / 2 - 0.02, 0.135, 0.010), 'team' if i == 2 else 'hull', 'ramp')
    for k in range(6):
        kit.box(vec(0.08 + 0.10 * k, 0, 0.046), (0.012, 0.74, 0.007), 'rust', 'ramp')


def housing(kit):
    kit.drum(FAN - vec(0, 0, 0.06), FAN + vec(0, 0, 0.0), 0.17, 0.17, 'rust', 'deck', 18, 'soot')


def parts():
    kit = Kit()
    for piece in (footing, inside, walls, roof, housing, clutter, movers):
        piece(kit)
    return kit.merged()


PARTS = parts()
SLOPE = float(np.arcsin((FLOOR - 0.03) / 0.66))


def hall(beat, drill=0.0, bright=0.0, moved=None, ramp=1.0, cloth=1.0, settled=False):
    """beat runs 0 to 1 over a loop, drill turns the post, moved puts a matrix in front of any part."""
    swing = 0.10 * np.sin(TAU * beat)
    bones = dict.fromkeys(('feet', 'inside', 'sideL', 'sideR', 'roof', 'deck', 'mast', 'yard'), np.eye(4)) | {
        'post': about(vec(0, 0, 0), turn_z(drill * TAU), POST),
        'fan': about(vec(0, 0, 0), turn_z(beat * TAU * (2 if bright else 1) / 5), FAN),
        'lantern': about(vec(0, 0, 0.12), turn_y(swing) @ turn_x(swing * 0.6), LANTERN - vec(0, 0, 0.10)),
        'ramp': about(vec(0, 0, 0), turn_y(SLOPE * ramp - 1.45 * (1 - ramp)), RAMP),
    }
    for name, m in (moved or {}).items():
        bones[name] = m @ bones[name]
    if settled:
        bones = rest(PARTS, bones)
    lift = 0.03 * np.sin(TAU * beat)
    shed = [vec(-1.28, -0.70, 1.36), vec(-1.28, 0.62, 1.36), vec(-1.72, 0.66, 0.86 + lift), vec(-1.72, -0.74, 0.90 - lift)]
    side = [vec(0.28, -0.90, 1.22), vec(-0.34, -0.90, 1.22), vec(-0.36, -1.46, 0.86 + lift), vec(0.30, -1.46, 0.84 - lift)]
    tarps = [awning([move(bones['roof'], p) for p in corners], 0.05, seed=seed, tears=0.05) for corners, seed in ((shed, 3), (side, 8))]
    return machine_pose(PARTS, bones, [(points * cloth, quads, look) for points, quads, look in tarps])


def idle(t):
    return hall(t)


def work(t):
    return hall(t, drill=t / 3, bright=1.0)


ORDER = {'feet': 0.0, 'yard': 0.08, 'ramp': 0.12, 'inside': 0.20, 'sideL': 0.34, 'sideR': 0.44, 'roof': 0.56, 'deck': 0.66, 'post': 0.74, 'fan': 0.76, 'mast': 0.78, 'lantern': 0.78}


def build(t):
    return hall(0.0, moved={name: arrive(t, start - 0.04 if start else -0.3, 0.2, 0.7) for name, start in ORDER.items()}, cloth=float(t > 0.95))


def death(t):
    sag = float(ease(t / 0.5))
    moved = {
        'sideL': crash(t, 0.10, vec(0, 0.98, FLOOR), (-1.05, 0, 0), (0, 0.05, -0.12)),
        'sideR': crash(t, 0.22, vec(0, -0.98, FLOOR), (0.72, 0, 0.05), (0, -0.05, -0.12)),
        'roof': crash(t, 0.16, vec(-1.2, 0, 1.4), (0.12, 0.36, 0.05), (0, 0.05, -0.92)),
        'deck': crash(t, 0.18, vec(-1.2, 0, 1.4), (-0.10, 0.42, -0.12), (0.06, 0, -0.86)),
        'post': crash(t, 0.14, POST, (0.5, 1.2, 0.8), (0.62, 0.36, -1.12)),
        'fan': crash(t, 0.10, FAN, (0.8, 0.3, 2.0), (-0.40, 0.90, -1.52)),
        'mast': crash(t, 0.08, MAST, (0.95, 0.30, 0.2), (0.0, -0.40, -1.05)),
        'lantern': crash(t, 0.08, LANTERN, (0.9, 0.2, 0.4), (0.20, -1.10, -2.30)),
        'ramp': crash(t, 0.05, RAMP, (0.10, 0.08, 0.25), (0.22, 0.05, -0.10)),
        'inside': about(vec(0, 0, 0), turn_x(0.03 * sag), (0, 0, -0.05 * sag)),
        'feet': about(vec(0, 0, 0), turn_x(-0.04 * sag), (0, 0, -0.08 * sag)),
    }
    return hall(t, moved=moved, cloth=float(t < 0.2), settled=True)


CLIPS = {'idle': (idle, 8, True), 'work': (work, 8, True), 'build': (build, 8, False), 'death': (death, 9, False)}


def skins():
    return []


def soft(pose):
    return pose.whips
