"""The Slagbarge: a flying foundry on four engines, dragging its crane and dropping what it melts."""
import numpy as np

from flesh import vec
from kit import Kit, awning
from motor import TAU, burning, ease, engine, jet, machine_pose, scatter, track
from rig import about, move, turn_x, turn_y, turn_z

STRIDE = 1.4
MID = vec(0, 0, 0.90)
ENGINES = {'enFL': vec(0.36, 0.92, 1.02), 'enFR': vec(0.36, -0.92, 1.02), 'enRL': vec(-0.72, 0.84, 1.10), 'enRR': vec(-0.72, -0.84, 1.10)}
VATS = {f'vat{i}': vec(0.24 - 0.30 * i, 0, 0.44) for i in range(4)}
JIB = vec(-0.62, 0.0, 1.32)
SIZES = {'F': (0.56, 0.150), 'R': (0.48, 0.128)}


def barge(kit):
    kit.box(vec(-0.16, 0, 0.94), (0.76, 0.36, 0.17), 'hull', 'body', taper=(0.96, 0.90))
    kit.box(vec(0.76, 0, 0.90), (0.22, 0.27, 0.15), 'hull', 'body', taper=(0.70, 0.84), shear=-0.05)
    kit.box(vec(0.945, 0, 0.90), (0.012, 0.20, 0.090), 'glass', 'body', turn_y(-0.42))
    for side in (-1, 1):
        kit.box(vec(0.76, side * 0.258, 0.92), (0.13, 0.010, 0.070), 'glass', 'body', turn_x(side * 0.18))
        kit.drum(vec(0.96, side * 0.15, 0.76), vec(1.01, side * 0.15, 0.75), 0.050, 0.056, 'iron', 'body', 12)
        kit.drum(vec(1.005, side * 0.15, 0.75), vec(1.016, side * 0.15, 0.75), 0.043, 0.043, 'lamp', 'body', 12)
        kit.box(vec(0.12, side * 0.362, 0.95), (0.24, 0.012, 0.10), 'team', 'body', turn_x(side * 0.20))
        kit.patches(vec(-0.90, side * 0.366, 0.80), vec(0.72, 0, 0), vec(0, 0, 0.26), 0.006 * side, 'body', 8 + side, 5, ('rust', 'iron', 'hull'))
        kit.box(vec(0.36, side * 0.60, 1.02), (0.11, 0.24, 0.026), 'rust', 'body', turn_x(side * 0.06))
        kit.box(vec(-0.72, side * 0.56, 1.08), (0.10, 0.22, 0.024), 'iron', 'body', turn_x(side * 0.10))
        kit.box(vec(0.36, side * 0.58, 1.052), (0.060, 0.18, 0.008), 'team', 'body', turn_x(side * 0.06))
        kit.rail([vec(0.50, side * 0.24, 0.80), vec(0.50, side * 0.26, 0.24), vec(-0.86, side * 0.26, 0.24), vec(-0.86, side * 0.24, 0.80)], 'iron', 'body', 0.020)
        for x in (0.16, -0.18, -0.52):
            kit.rail([vec(x, side * 0.24, 0.80), vec(x, side * 0.26, 0.24)], 'iron', 'body', 0.014)
        kit.fence([(-0.88, side * 0.31), (0.46, side * 0.31)], 1.10, 'body', 0.12, 0.2)
    kit.box(vec(-0.16, 0, 1.115), (0.72, 0.31, 0.014), 'wood', 'body')
    kit.box(vec(0.16, 0, 1.19), (0.18, 0.17, 0.075), 'iron', 'body', taper=(0.9, 0.88))
    kit.box(vec(0.16, 0, 1.274), (0.12, 0.11, 0.010), 'team', 'body')
    kit.box(vec(-0.22, 0.10, 1.18), (0.12, 0.10, 0.065), 'rust', 'body')
    kit.box(vec(-0.20, -0.14, 1.17), (0.09, 0.08, 0.055), 'wood', 'body')
    for x, y, h in ((0.30, 0.10, 0.34), (0.22, -0.11, 0.46), (0.05, 0.13, 0.26)):
        kit.rail([vec(x, y, 1.26), vec(x - 0.02, y, 1.26 + h)], 'iron', 'body', 0.009)
    kit.drum(vec(-0.62, 0, 1.12), vec(-0.62, 0, 1.30), 0.13, 0.11, 'rust', 'body', 16)


def crane(kit):
    kit.box(vec(0, 0, 0.05), (0.10, 0.085, 0.085), 'iron', 'jib')
    kit.box(vec(-0.17, 0, 0.23), (0.030, 0.045, 0.24), 'team', 'jib', turn_y(-0.72))
    kit.box(vec(-0.50, 0, 0.36), (0.20, 0.034, 0.034), 'hull', 'jib', turn_y(0.14))
    kit.drum(vec(-0.10, 0, 0.12), vec(-0.32, 0, 0.32), 0.020, 0.018, 'brass', 'jib', 8)
    kit.drum(vec(-0.69, -0.035, 0.33), vec(-0.69, 0.035, 0.33), 0.044, 0.044, 'iron', 'jib', 12)
    kit.rail([vec(0, 0, 0), vec(0, 0, -0.26)], 'iron', 'hook', 0.010)
    kit.drum(vec(0, 0, -0.26), vec(0, 0, -0.30), 0.030, 0.062, 'iron', 'hook', 10)
    kit.drum(vec(0, 0, -0.30), vec(0, 0, -0.43), 0.058, 0.058, 'ember', 'hook', 12)
    kit.drum(vec(0, 0, -0.43), vec(0, 0, -0.46), 0.066, 0.050, 'iron', 'hook', 12)
    for a in np.arange(5) / 5 * TAU:
        kit.rail([vec(np.cos(a) * 0.066, np.sin(a) * 0.066, -0.29), vec(np.cos(a) * 0.066, np.sin(a) * 0.066, -0.44)], 'iron', 'hook', 0.008)


def vats(kit):
    for name in VATS:
        kit.drum(vec(0, 0, -0.17), vec(0, 0, -0.12), 0.100, 0.130, 'iron', name, 14)
        kit.drum(vec(0, 0, -0.12), vec(0, 0, 0.10), 0.118, 0.118, 'ember', name, 14)
        kit.drum(vec(0, 0, 0.10), vec(0, 0, 0.17), 0.132, 0.080, 'iron', name, 14)
        for a in np.arange(7) / 7 * TAU:
            kit.box(vec(np.cos(a) * 0.124, np.sin(a) * 0.124, -0.01), (0.010, 0.016, 0.12), 'iron', name, turn_z(a))


def foundry():
    kit = Kit(lift=2.0)
    barge(kit)
    crane(kit)
    vats(kit)
    for name in ENGINES:
        engine(kit, name, *SIZES[name[2]])
        jet(kit, name, SIZES[name[2]][1])
    return kit.merged()


BARGE = foundry()


def skins():
    return []


def haul(body, push, swing_, slew=0.0, dropped=0.0, pods=None, sway=0.0):
    bones = {'body': body, 'jib': body @ about(vec(0, 0, 0), turn_z(slew), JIB)}
    bones['hook'] = bones['jib'] @ about(vec(0, 0, 0), turn_y(swing_), vec(-0.69, 0, 0.30))
    for name, spot in VATS.items():
        m = body @ about(vec(0, 0, 0), np.eye(3), spot)
        if name == 'vat1' and dropped:
            m = m @ about(vec(0, 0, 0), np.eye(3) * max(0.01, 1 - 1.02 * float(ease((dropped - 0.45) / 0.3))), (0, 0, -0.30 * dropped))
        bones[name] = m
    for i, (name, spot) in enumerate(ENGINES.items()):
        bones[name] = body @ about(vec(0, 0, 0), turn_y(-0.10), spot) if pods is None else pods[name]
        bones[f'{name}.jet'] = burning(bones[name], SIZES[name[2]][0], max(0.02, push * (1 + 0.18 * np.sin(TAU * sway * 2 + i * 1.7))))
    lift = 0.02 * np.sin(TAU * sway)
    tarp = awning([move(body, p) for p in (vec(0.44, 0.20, 1.13), vec(0.44, -0.20, 1.13), vec(0.60, -0.29, 0.88 + lift), vec(0.60, 0.29, 0.88 + lift))], 0.01, seed=6, across=14, along=10, tears=0.05)
    return machine_pose(BARGE, bones, [tarp])


def run(t):
    a = TAU * t
    return haul(about(MID, turn_y(0.07) @ turn_x(0.015 * np.sin(a)), (0, 0, 0.012 * np.sin(a))), 1.15, 0.30 + 0.05 * np.sin(a), 0.05 * np.sin(a), sway=t)


def idle(t):
    a = TAU * t
    return haul(about(MID, turn_x(0.020 * np.sin(a)), (0, 0, 0.022 * np.sin(a))), 0.45, 0.14 * np.sin(a), 0.12 * np.sin(a), sway=t)


def attack(t):
    """The cage opens, a vat goes, and the barge bobs up without the weight."""
    bob = float(track(t, (0, 0), (0.25, -0.02), (0.45, 0.06), (0.75, -0.01), (1, 0)))
    gone = float(np.interp(t, (0, 0.12, 0.45, 0.85, 0.86, 1), (0, 0, 1, 1, 0, 0)))
    return haul(about(MID, turn_y(-0.03 * bob * 10), (0, 0, bob)), 0.55, 0.2 * np.sin(TAU * t), 0.0, gone, sway=t)


def death(t):
    """Engines go out one by one; it lands on its own load."""
    fall = float(track(t, (0, 0), (0.62, 1), (0.70, 0.95), (1, 1)))
    k = float(ease(t / 0.65))
    body = about(MID, turn_z(0.35 * k) @ turn_x(0.30 * np.sin(np.pi * 0.62 * fall)) @ turn_y(0.22 * np.sin(np.pi * fall) + 0.06 * fall), (0, 0, -0.50 * fall))
    pods = {}
    for i, (name, spot) in enumerate(ENGINES.items()):
        home = body @ about(vec(0, 0, 0), turn_y(-0.10), spot)
        pods[name] = home if i in (1, 2) else scatter(home, i + 4, float(ease((t - 0.15) / 0.7)), 0.45, 0.16)
    return haul(body, 0.8 * (1 - fall), 0.8 * fall, 0.9 * k, 0.0, pods, t)


CLIPS = {'run': (run, 6, True), 'idle': (idle, 6, True), 'attack': (attack, 8, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
