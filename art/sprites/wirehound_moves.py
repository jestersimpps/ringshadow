"""The Wirehound: a hound of struts and pistons with a listening dish where a rider would sit."""
import numpy as np

from beast import gait
from crew import hose, stretch
from flesh import vec
from kit import Kit, awning
from motor import TAU, ease, machine_pose, track
from rig import about, frame, move, turn_x, turn_y, turn_z

STRIDE = 1.55
HIGH, LOW = 0.30, 0.33
LEGS = {'foreL': (vec(0.28, 0.17, 0.60), vec(0.32, 0.18, 0.06)), 'foreR': (vec(0.28, -0.17, 0.60), vec(0.32, -0.18, 0.06)), 'hindL': (vec(-0.34, 0.16, 0.60), vec(-0.40, 0.18, 0.06)), 'hindR': (vec(-0.34, -0.16, 0.60), vec(-0.40, -0.18, 0.06))}
BEATS = {'foreL': 0.0, 'foreR': 0.12, 'hindL': 0.50, 'hindR': 0.62}
BACK, NAPE, RUMP = vec(0, 0, 0.62), vec(0.40, 0, 0.70), vec(-0.46, 0, 0.70)
DISH = vec(0.04, 0.06, 0.80)
TAIL = 8


def frame_work(kit):
    kit.box(vec(0.20, 0, 0.62), (0.22, 0.125, 0.115), 'iron', 'chest', taper=(0.95, 0.86))
    kit.box(vec(-0.12, 0, 0.64), (0.16, 0.085, 0.075), 'rust', 'chest')
    kit.box(vec(-0.36, 0, 0.62), (0.13, 0.115, 0.095), 'iron', 'chest', taper=(0.9, 0.86))
    for side in (-1, 1):
        kit.box(vec(0.19, side * 0.135, 0.63), (0.155, 0.014, 0.090), 'team', 'chest', turn_x(side * 0.12))
        kit.box(vec(-0.37, side * 0.125, 0.64), (0.095, 0.012, 0.070), 'hull', 'chest', turn_x(side * 0.12))
        kit.drum(vec(-0.28, side * 0.075, 0.55), vec(0.05, side * 0.095, 0.55), 0.020, 0.020, 'brass', 'chest', 8)
    kit.box(vec(-0.16, 0.0, 0.745), (0.15, 0.080, 0.035), 'iron', 'chest')
    kit.box(vec(-0.36, 0.0, 0.755), (0.080, 0.085, 0.045), 'team', 'chest')
    kit.drum(vec(-0.24, -0.045, 0.80), vec(-0.06, -0.045, 0.80), 0.030, 0.030, 'lens', 'chest', 10)
    for x in (-0.25, -0.05):
        kit.drum(vec(x - 0.012, -0.045, 0.80), vec(x + 0.012, -0.045, 0.80), 0.040, 0.040, 'iron', 'chest', 10)
    kit.rail([vec(-0.20, 0.07, 0.78), vec(-0.23, 0.08, 1.12)], 'iron', 'chest', 0.007)
    kit.drum(vec(0.04, 0.06, 0.72), DISH + vec(0, 0, 0.10), 0.030, 0.022, 'iron', 'chest', 10)


def muzzle(kit):
    kit.drum(vec(0.36, 0, 0.68), vec(0.50, 0, 0.72), 0.075, 0.062, 'soot', 'head', 12)
    kit.box(vec(0.56, 0, 0.745), (0.100, 0.078, 0.068), 'hull', 'head', turn_y(0.18), taper=(0.86, 0.88))
    kit.box(vec(0.685, 0, 0.700), (0.070, 0.050, 0.036), 'iron', 'head', turn_y(0.25), taper=(0.9, 0.9))
    for y, z, r, kind in ((0.034, 0.775, 0.036, 'lens'), (-0.040, 0.765, 0.028, 'lens'), (-0.008, 0.728, 0.022, 'lamp')):
        kit.drum(vec(0.63, y, z), vec(0.676, y, z - 0.008), r * 1.25, r * 1.2, 'iron', 'head', 12)
        kit.drum(vec(0.674, y, z - 0.008), vec(0.684, y, z - 0.010), r, r, kind, 'head', 12)
    for side in (-1, 1):
        kit.box(vec(0.52, side * 0.070, 0.835), (0.024, 0.010, 0.050), 'team', 'head', turn_y(-0.45), taper=(0.4, 1))
        for k in range(4):
            kit.box(vec(0.665 + 0.024 * k, side * 0.034, 0.655), (0.006, 0.005, 0.022), 'hull', 'head', turn_y(0.25), taper=(1.0, 1.0))
            kit.box(vec(0.655 + 0.024 * k, side * 0.030, 0.635), (0.006, 0.005, 0.022), 'hull', 'jaw', turn_y(0.25))
    kit.box(vec(0.655, 0, 0.605), (0.085, 0.040, 0.018), 'iron', 'jaw', turn_y(0.25))
    kit.box(vec(0.64, 0, 0.622), (0.055, 0.024, 0.006), 'ember', 'jaw', turn_y(0.25))


def limbs(kit):
    kit.lift = 0.4
    for name in LEGS:
        team = name.startswith('fore')
        kit.drum(vec(0, -0.050, 0), vec(0, 0.050, 0), 0.066, 0.066, 'rust', f'{name}.0', 12)
        kit.box(vec(HIGH / 2, 0, 0), (HIGH / 2 - 0.03, 0.028, 0.042), 'hull', f'{name}.0', taper=(0.95, 0.9))
        kit.drum(vec(0.05, 0, -0.055), vec(HIGH - 0.04, 0, -0.042), 0.014, 0.014, 'brass', f'{name}.0', 7)
        kit.drum(vec(0, -0.040, 0), vec(0, 0.040, 0), 0.046, 0.046, 'iron', f'{name}.1', 12)
        kit.box(vec(LOW / 2, 0, 0), (LOW / 2 - 0.02, 0.023, 0.028), 'iron', f'{name}.1')
        kit.box(vec(LOW * 0.40, 0, 0.032), (0.085, 0.026, 0.010), 'team' if team else 'rust', f'{name}.1')
        for y in (-0.030, 0.0, 0.030):
            kit.box(vec(0.038, y, -0.030), (0.045, 0.011, 0.018), 'hull', f'{name}.2', taper=(0.75, 1), shear=-0.01)
        kit.drum(vec(-0.01, -0.030, -0.005), vec(-0.01, 0.030, -0.005), 0.032, 0.032, 'iron', f'{name}.2', 10)


def dish(kit):
    kit.lift = 1.0
    kit.drum(vec(0, 0, 0.0), vec(0.055, 0, 0), 0.035, 0.105, 'hull', 'dish', 18)
    kit.drum(vec(0.055, 0, 0), vec(0.095, 0, 0), 0.105, 0.145, 'hull', 'dish', 18, 'rust')
    kit.rail([vec(0.04, 0, 0), vec(0.19, 0, 0)], 'iron', 'dish', 0.008)
    kit.drum(vec(0.18, 0, 0), vec(0.205, 0, 0), 0.018, 0.014, 'lens', 'dish', 8)


def hound():
    kit = Kit()
    frame_work(kit)
    muzzle(kit)
    limbs(kit)
    dish(kit)
    for k in range(TAIL):
        kit.drum(vec(0, 0, 0), vec(0.075, 0, 0), 0.030 - 0.0022 * k, 0.026 - 0.0022 * k, 'iron' if k % 2 else 'rust', f'tail{k}', 9)
    kit.drum(vec(0.07, 0, 0), vec(0.135, 0, 0), 0.022, 0.016, 'lens', f'tail{TAIL - 1}', 9)
    return kit.merged()


HOUND = hound()
STANCE = {name: (None, foot) for name, (_, foot) in LEGS.items()}


def skins():
    return []


def trot(chest, head, jaw, feet, tail, dish_turn, sway):
    """tail: (first bend, curl per link, sideways)."""
    bones = {'chest': chest, 'head': chest @ head}
    bones['jaw'] = bones['head'] @ about(vec(0.58, 0, 0.64), turn_y(jaw))
    for name, (hip, _) in LEGS.items():
        fore = name.startswith('fore')
        spot, pitch = feet[name]
        high, low, end = stretch(move(chest, hip), spot, HIGH, LOW, chest[:3, :3] @ vec(-1.0 if fore else 1.0, 0, 0.1))
        bones |= {f'{name}.0': high, f'{name}.1': low, f'{name}.2': frame(end, chest[:3, :3] @ vec(np.cos(pitch), 0, -np.sin(pitch)), chest[:3, :3] @ vec(0, 0, 1))}
    bones['dish'] = chest @ about(vec(0, 0, 0), turn_z(dish_turn) @ turn_y(-0.45), DISH + vec(0, 0, 0.12))
    m = chest @ about(vec(0, 0, 0), turn_z(np.pi) @ turn_y(-tail[0]), RUMP)
    for k in range(TAIL):
        bones[f'tail{k}'] = m
        m = m @ about(vec(0, 0, 0), turn_z(tail[2] * np.cos(k * 0.8)) @ turn_y(-tail[1] if k < 5 else tail[1] * 1.6), vec(0.072, 0, 0))
    lift = 0.02 * np.sin(TAU * sway)
    scarf = awning([move(chest, p) for p in (vec(0.38, 0.10, 0.77), vec(0.38, -0.10, 0.77), vec(0.02, -0.15, 0.73 + lift), vec(0.02, 0.15, 0.73 - lift))], -0.030, seed=2, across=14, along=10, tears=0.03)
    cable = hose([move(bones['head'], vec(0.50, 0.05, 0.68)), move(chest, vec(0.43, 0.10, 0.60)), move(chest, vec(0.34, 0.13, 0.56))], 0.015)
    return machine_pose(HOUND, bones, [scarf, cable])


def planted(low=0.0):
    return {name: (foot + vec(0, np.sign(foot[1]) * 0.04 * low, 0), 0.0) for name, (_, foot) in LEGS.items()}


def run(t):
    a = TAU * t
    chest = about(BACK, turn_y(0.13 * np.sin(a + 0.6)), (0, 0, -0.045 + 0.045 * np.sin(a - 0.6)))
    feet = {name: (spot + vec(0, 0, 0.06 if spot[2] < 0.06 else 0.0), pitch) for name, (spot, pitch) in gait(t, STANCE, BEATS, STRIDE, 0.34, 0.24).items()}
    return trot(chest, about(NAPE, turn_y(-0.12 * np.sin(a + 0.6) + 0.10)), 0.15, feet, (0.55 + 0.2 * np.sin(a), 0.16, 0.06 * np.sin(a)), 0.3 * np.sin(a), t)


def idle(t):
    a = TAU * t
    return trot(about(BACK, np.eye(3), (0, 0, -0.03 + 0.006 * np.sin(a))), about(NAPE, turn_z(0.40 * np.sin(a)) @ turn_y(0.12 * np.cos(a))), 0.05, planted(), (0.80, 0.24, 0.14 * np.sin(a)), a, t)


def attack(t):
    """Lunges off its back legs, clamps, and shakes."""
    leap = float(track(t, (0, 0), (0.20, -0.4), (0.42, 1), (0.74, 0.8), (1, 0)))
    f = max(0.0, leap)
    shake = 0.28 * np.sin(TAU * 3 * t) * float(ease((t - 0.42) / 0.1) * (1 - ease((t - 0.74) / 0.15)))
    jaw = float(track(t, (0, 0.05), (0.32, 0.85), (0.44, 0.10), (1, 0.05)))
    chest = about(vec(-0.34, 0, 0.55), turn_y(-0.20 * f), (0.22 * leap, 0, -0.05 - 0.05 * (leap < 0)))
    feet = planted(1.0)
    for name in ('foreL', 'foreR'):
        feet[name] = (feet[name][0] + vec(0.30 * f, 0, 0.20 * f), -0.4 * f)
    return trot(chest, about(NAPE, turn_z(shake) @ turn_y(0.20 * f)), jaw, feet, (0.95, 0.20, 0.10), 0.0, t)


def death(t):
    """Legs lock, it keels over and the tail light goes out last."""
    roll = float(track(t, (0, 0), (0.18, -0.12), (0.62, 1.50), (0.74, 1.38), (1, 1.46)))
    drop = float(track(t, (0, 0), (0.18, 0.02), (0.62, -0.46), (0.74, -0.42), (1, -0.46)))
    chest = about(BACK, turn_z(0.2 * t) @ turn_x(roll), (0, -0.10 * t, drop))
    k = float(ease(t / 0.6))
    feet = {name: (foot * (1 - k) + move(chest, foot + vec(0.10 if name.startswith('fore') else -0.10, 0, 0.06)) * k, 0.3 * k) for name, (_, foot) in LEGS.items()}
    for name, (spot, pitch) in feet.items():
        spot[2] = max(spot[2], 0.05)
    return trot(chest, about(NAPE, turn_z(0.35 * k) @ turn_y(0.25 * k)), 0.5 * k, feet, (0.80 - 0.7 * k, 0.24 * (1 - k), 0.1), 0.8 * k, t)


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 9, False), 'death': (death, 8, False)}


def soft(pose):
    return pose.whips
