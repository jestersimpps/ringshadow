"""The Bulwark: a tracked hauler pushing a wall made of three airlock doors. Parked, the wall unfolds to three times its width."""
import numpy as np

from flesh import vec
from kit import Kit, awning
from motor import TAU, belt, ease, machine_pose, track
from rig import about, move, turn_x, turn_y, turn_z

LINKS = 24
STRIDE = 0.42
TRACKS = {'trackL': vec(-0.22, 0.56, 0), 'trackR': vec(-0.22, -0.56, 0)}
LONG, TALL, WIDE = 1.50, 0.46, 0.30
DOOR, HEIGHT = 0.40, 0.56
WALL = 0.92


def hauler(kit):
    kit.box(vec(-0.22, 0, 0.46), (0.80, 0.42, 0.16), 'iron', 'hull')
    kit.box(vec(-0.42, 0, 0.80), (0.54, 0.46, 0.20), 'hull', 'hull', taper=(0.95, 0.94))
    kit.box(vec(0.18, 0.0, 0.98), (0.24, 0.30, 0.22), 'hull', 'hull', taper=(0.86, 0.90), shear=-0.03)
    kit.box(vec(0.405, 0, 1.02), (0.012, 0.235, 0.085), 'glass', 'hull', turn_y(-0.12))
    kit.box(vec(0.16, 0, 1.215), (0.24, 0.30, 0.018), 'iron', 'hull')
    for side in (-1, 1):
        kit.box(vec(0.17, side * 0.292, 1.02), (0.13, 0.010, 0.075), 'glass', 'hull', turn_x(side * 0.10))
        kit.box(vec(-0.42, side * 0.462, 0.80), (0.24, 0.012, 0.13), 'team', 'hull', turn_x(side * 0.06))
        kit.patches(vec(-0.92, side * 0.462, 0.64), vec(1.0, 0, 0), vec(0, 0, 0.32), 0.008 * side, 'hull', 12 + side, 5, ('rust', 'iron', 'hull'))
        kit.box(vec(-0.22, side * 0.56, 0.52), (0.66, 0.17, 0.018), 'rust', 'hull')
        kit.box(vec(0.60, side * 0.30, 0.48), (0.30, 0.045, 0.055), 'iron', 'hull')
        kit.drum(vec(0.30, side * 0.36, 0.66), vec(0.84, side * 0.34, 0.86), 0.034, 0.030, 'brass', 'hull', 10)
    kit.box(vec(-0.42, 0.0, 1.01), (0.50, 0.42, 0.016), 'wood', 'hull')
    kit.fence([(-0.93, -0.42), (0.06, -0.42)], 1.02, 'hull', 0.15, 0.2)
    kit.fence([(-0.93, 0.42), (0.06, 0.42)], 1.02, 'hull', 0.15, 0.2)
    kit.fence([(-0.93, -0.42), (-0.93, 0.42)], 1.02, 'hull', 0.15, 0.2)
    for x, y, s, kind in ((-0.74, 0.22, 0.11, 'wood'), (-0.72, -0.20, 0.10, 'rust'), (-0.46, 0.26, 0.08, 'team')):
        kit.box(vec(x, y, 1.03 + s), (s, s, s), kind, 'hull', turn_z(x * 3))
    kit.drum(vec(-0.36, -0.24, 1.0), vec(-0.36, -0.24, 1.46), 0.058, 0.052, 'iron', 'hull', 12)
    kit.drum(vec(-0.36, -0.24, 1.44), vec(-0.36, -0.24, 1.56), 0.066, 0.070, 'soot', 'hull', 12)
    kit.drum(vec(0.14, 0.0, 1.23), vec(0.14, 0, 1.27), 0.080, 0.075, 'rust', 'hull', 12)
    kit.drum(vec(0.14, 0.0, 1.27), vec(0.14, 0, 1.38), 0.052, 0.052, 'lamp', 'hull', 12)
    for a in np.arange(5) / 5 * TAU:
        kit.rail([vec(0.14 + 0.068 * np.cos(a), 0.068 * np.sin(a), 1.27), vec(0.14 + 0.068 * np.cos(a), 0.068 * np.sin(a), 1.38)], 'iron', 'hull', 0.008)
    kit.drum(vec(0.14, 0, 1.38), vec(0.14, 0, 1.41), 0.080, 0.050, 'team', 'hull', 12)


def running_gear(kit):
    for name, spot in TRACKS.items():
        side = np.sign(spot[1])
        kit.box(vec(0, 0, TALL / 2), (0.50, WIDE * 0.34, 0.13), 'soot', name)
        for x in (-0.50, 0.50):
            kit.drum(vec(x, -WIDE * 0.30, TALL / 2), vec(x, side * WIDE * 0.56, TALL / 2), 0.165, 0.155, 'iron', name, 16, 'rust')
            kit.drum(vec(x, side * WIDE * 0.54, TALL / 2), vec(x, side * WIDE * 0.66, TALL / 2), 0.055, 0.045, 'brass', name, 10)
        for x in (-0.24, 0.0, 0.24):
            kit.drum(vec(x, 0, 0.14), vec(x, side * WIDE * 0.55, 0.14), 0.090, 0.085, 'iron', name, 12, 'hull')


def door(kit, name, i):
    """An airlock door, hung from its own middle, facing x."""
    kit.lift = 0.35
    kit.box(vec(0, 0, HEIGHT), (0.040, DOOR - 0.012, HEIGHT - 0.03), 'hull', name, taper=(1, 0.95))
    kit.box(vec(0.044, 0, HEIGHT * 1.62), (0.010, DOOR * 0.72, 0.060), 'iron', name)
    kit.box(vec(0.055, 0, HEIGHT * 1.62), (0.006, DOOR * 0.58, 0.028), 'lens', name)
    for y in (-1, 1):
        kit.box(vec(0.02, y * (DOOR - 0.035), HEIGHT), (0.052, 0.024, HEIGHT - 0.03), 'iron', name)
    for z in (0.10, HEIGHT * 1.88):
        kit.box(vec(0.02, 0, z), (0.054, DOOR - 0.03, 0.026), 'rust', name)
    kit.box(vec(0.046, 0.0, 0.36), (0.010, DOOR * 0.74, 0.115), 'team', name)
    for k in range(4):
        kit.box(vec(0.058, -0.21 + 0.14 * k, 0.36), (0.005, 0.026, 0.115), 'soot', name, turn_x(0.55))
    ring = [vec(0.075, np.cos(a) * 0.105, HEIGHT * 1.18 + np.sin(a) * 0.105) for a in np.linspace(0, TAU, 13)]
    kit.rail(ring, 'brass', name, 0.013)
    for a in (0.3, 0.3 + TAU / 3, 0.3 + 2 * TAU / 3):
        kit.rail([vec(0.075, 0, HEIGHT * 1.18), vec(0.075, np.cos(a) * 0.105, HEIGHT * 1.18 + np.sin(a) * 0.105)], 'brass', name, 0.010)
    kit.box(vec(-0.05, 0, HEIGHT), (0.024, DOOR * 0.5, 0.045), 'iron', name)
    kit.patches(vec(0.043, -DOOR * 0.8, 0.55), vec(0, DOOR * 1.6, 0), vec(0, 0, 0.45), 0.004, name, 20 + i, 2, ('rust', 'iron'))
    for y in (-0.22, 0.0, 0.22):
        kit.box(vec(0.11, y, 0.055), (0.090, 0.050, 0.020), 'iron', name, turn_y(0.28), taper=(0.6, 0.8), shear=0.03)


DOORS = ('doorL', 'doorM', 'doorR')
WINGS = ('wingL', 'wingR')


def hull_parts():
    kit = Kit()
    hauler(kit)
    kit.lift = 0
    running_gear(kit)
    for i, name in enumerate((*DOORS, *WINGS)):
        door(kit, name, i)
    return kit.merged()


HULL = hull_parts()


def treads(roll):
    kit = Kit()
    for name in TRACKS:
        belt(kit, name, LONG, TALL, WIDE, roll, LINKS)
    return kit.merged()


def skins():
    return []


def push(base, roll, wall, open_=0.0, fold=None, sway=0.0):
    """wall: how far the doors stand forward and tilt. open_: 0 a snowplough, 1 a straight wall with the spare doors swung out."""
    ahead, tilt = wall
    bones = {'hull': base} | {name: base @ about(vec(0, 0, 0), np.eye(3), spot) for name, spot in TRACKS.items()}
    front = base @ about(vec(0, 0, 0), turn_y(tilt), vec(WALL + ahead, 0, 0.03 * (1 - open_)))
    bend = 0.30 * (1 - open_)
    bones['doorM'] = front
    for name, side in (('doorL', 1), ('doorR', -1)):
        inner = front @ about(vec(0, 0, 0), turn_z(side * bend), vec(-0.005, side * DOOR, 0))
        bones[name] = inner @ about(vec(0, 0, 0), np.eye(3), (0, side * DOOR, 0))
        hinge = inner @ about(vec(0, 0, 0), np.eye(3), (0, side * 2 * DOOR, 0)) @ about(vec(0, 0, 0), turn_z(side * (np.pi - 0.06) * (1 - open_)), (-0.07 * (1 - open_), 0, 0))
        bones['wing' + name[-1]] = hinge @ about(vec(0, 0, 0), np.eye(3), (0, side * DOOR, 0))
    if fold is not None:
        for name, m in fold.items():
            bones[name] = m @ bones[name]
    lift = 0.02 * np.sin(TAU * sway)
    tarp = awning([move(base, p) for p in (vec(-0.10, 0.44, 1.16), vec(-0.62, 0.44, 1.16), vec(-0.66, 0.56, 0.80 + lift), vec(-0.08, 0.57, 0.84 + lift))], 0.03, seed=7, across=14, along=10, tears=0.05)
    return machine_pose([*HULL, *treads(roll)], bones, [tarp])


def shaking(t, size=1.0):
    a = TAU * t
    return about(vec(0, 0, 0.3), turn_y(0.008 * size * np.sin(a)) @ turn_x(0.006 * size * np.cos(a)), (0, 0, 0.006 * size * np.sin(2 * a)))


TURNS = STRIDE / ((2 * (LONG - TALL) + np.pi * TALL) / LINKS)


def run(t):
    return push(shaking(t), round(TURNS) * t, (0.0, 0.0), sway=t)


def idle(t):
    return push(shaking(t, 0.3), 0.0, (0.0, 0.0), sway=t)


def attack(t):
    """Leans into the load: nose down, doors pressed forward, tracks biting."""
    strain = shaking(t, 1.5) @ about(vec(0, 0, 0.3), turn_y(0.032), (0.02, 0, 0))
    return push(strain, round(TURNS) * t, (0.11, -0.045), sway=t)


def special(t):
    """The folded doors swing out into one long wall."""
    k = float(ease(t))
    return push(np.eye(4), 0.0, (0.06 * k, 0.0), k, sway=t)


def death(t):
    k = float(ease(t / 0.6))
    drop = float(track(t, (0, 0), (0.15, 0.04), (0.45, -0.12), (1, -0.13)))
    base = about(vec(0, 0, 0.3), turn_x(-0.10 * k) @ turn_y(-0.05 * k), (0, 0, drop * 0.6))
    flat = float(track(t, (0, 0), (0.25, 0.08), (0.62, 1.40), (0.72, 1.28), (1, 1.36)))
    pivot = vec(WALL, 0, 0.05)
    fold = {'doorM': about(pivot, turn_y(flat)), 'doorL': about(pivot + vec(0, 0.7, 0), turn_z(0.25 * k) @ turn_y(0.85 * flat)), 'doorR': about(pivot + vec(0, -0.7, 0), turn_z(-0.40 * k) @ turn_y(0.30 * k), (0.05 * k, -0.15 * k, 0)), 'wingL': about(pivot + vec(0, 0.7, 0), turn_z(0.25 * k) @ turn_y(0.85 * flat), (0, 0, 0.03)), 'wingR': about(pivot + vec(0, -0.7, 0), turn_z(-0.40 * k) @ turn_y(0.30 * k), (0.05 * k, -0.15 * k, 0)),
        'trackL': about(vec(0, 0.56, 0), turn_z(0.10 * k) @ turn_x(-0.16 * k), (0, 0.10 * k, 0))}
    return push(base, 0.0, (0.0, 0.0), 0.0, fold, t)


CLIPS = {'run': (run, 4, True), 'idle': (idle, 4, True), 'attack': (attack, 4, True), 'special': (special, 6, False), 'death': (death, 8, False)}


def soft(pose):
    return pose.whips
