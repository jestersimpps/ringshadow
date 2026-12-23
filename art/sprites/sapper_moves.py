"""The Sapper: a miner whose right arm was traded for a drill. Digs, builds, welds, and drills whatever attacks it."""
import numpy as np

from crew import TAU, about, body, braced, cape, crew_pose, domed, ease, fall_apart, hose, jogging, paint, place, stand_up, standing, stretch, topple, track
from flesh import vec
from kit import Kit
from rig import move, turn_x, turn_y, turn_z

STRIDE = 1.05
SOCKET = vec(0.0, -0.245, 0.985)
UPPER, FORE = 0.34, 0.29


def basket(kit):
    low, high, x0, x1 = 0.84, 1.18, -0.52, -0.17
    kit.box(vec((x0 + x1) / 2, 0, low), (0.18, 0.21, 0.014), 'rust', 'chest')
    for x in (x0, x1):
        for z in (low + 0.02, (low + high) / 2, high):
            kit.box(vec(x, 0, z), (0.012, 0.225, 0.020), 'iron', 'chest')
        for y in (-0.21, -0.07, 0.07, 0.21):
            kit.box(vec(x, y, (low + high) / 2), (0.010, 0.013, 0.18), 'rust', 'chest')
    for y in (-0.215, 0.215):
        for z in (low + 0.02, (low + high) / 2, high):
            kit.box(vec((x0 + x1) / 2, y, z), (0.185, 0.012, 0.020), 'iron', 'chest')
        for x in (-0.43, -0.34, -0.26):
            kit.box(vec(x, y, (low + high) / 2), (0.013, 0.010, 0.18), 'rust', 'chest')
        kit.box(vec(-0.345, y * 1.05, 1.02), (0.10, 0.010, 0.075), 'team', 'chest')
    kit.box(vec(x0 - 0.012, 0, 1.03), (0.010, 0.12, 0.085), 'team', 'chest')
    for i, (x, y, z, s) in enumerate(((-0.43, -0.12, 1.17, 0.105), (-0.27, -0.13, 1.17, 0.098), (-0.41, 0.11, 1.18, 0.110), (-0.26, 0.12, 1.16, 0.094), (-0.35, 0.0, 1.27, 0.118), (-0.22, -0.01, 1.24, 0.078), (-0.47, 0.0, 1.22, 0.082))):
        kit.rock(vec(x, y, z), vec(s, s * 0.92, s * 0.84), i + 3, 'ore', 'chest')


def gear():
    kit = Kit()
    basket(kit)
    kit.box(vec(0.135, 0, 1.165), (0.055, 0.112, 0.105), 'hull', 'head', turn_y(0.05), taper=(0.85, 0.94))
    kit.box(vec(0.186, 0, 1.185), (0.010, 0.088, 0.036), 'iron', 'head', turn_y(0.05))
    kit.box(vec(0.196, 0, 1.186), (0.006, 0.072, 0.021), 'lamp', 'head', turn_y(0.05))
    kit.box(vec(0.155, 0, 1.065), (0.030, 0.050, 0.030), 'iron', 'head')
    kit.drum(vec(0.03, -0.17, 1.0), vec(-0.05, -0.30, 1.0), 0.090, 0.082, 'iron', 'chest', 14)
    arm = Kit(lift=1.0)
    arm.box(vec(0.16, 0, 0.0), (0.155, 0.060, 0.058), 'team', 'upper', taper=(0.95, 0.85))
    arm.box(vec(0.16, 0, -0.045), (0.170, 0.040, 0.030), 'iron', 'upper')
    for y in (-0.080, 0.080):
        arm.drum(vec(0.03, y, 0.045), vec(0.21, y, 0.045), 0.026, 0.026, 'iron', 'upper', 10)
        arm.drum(vec(0.19, y, 0.045), vec(0.33, y, 0.040), 0.015, 0.015, 'hull', 'upper', 8)
    arm.drum(vec(0, -0.10, 0), vec(0, 0.10, 0), 0.078, 0.078, 'rust', 'upper', 14)
    arm.drum(vec(0, -0.095, 0), vec(0, 0.095, 0), 0.070, 0.070, 'iron', 'fore', 14)
    arm.box(vec(0.13, 0, 0.0), (0.110, 0.074, 0.070), 'hull', 'fore', taper=(0.92, 0.90))
    arm.box(vec(0.13, 0, 0.076), (0.075, 0.048, 0.012), 'team', 'fore')
    arm.box(vec(0.13, 0.078, 0.0), (0.050, 0.010, 0.030), 'lens', 'fore')
    arm.drum(vec(0.21, 0, 0), vec(0.31, 0, 0), 0.112, 0.120, 'iron', 'fore', 18)
    arm.drum(vec(0.31, 0, 0), vec(0.345, 0, 0), 0.128, 0.120, 'brass', 'fore', 18)
    arm.drum(vec(0.0, 0, 0), vec(0.40, 0, 0), 0.098, 0.008, 'iron', 'bit', 16)
    for k in range(34):
        s = k / 33
        a, r = s * TAU * 3.6, 0.108 * (1 - s) + 0.012
        arm.box(vec(0.015 + 0.36 * s, np.cos(a) * r, np.sin(a) * r), (0.016, 0.020 * (1.1 - s), 0.020 * (1.1 - s)), 'hull', 'bit', turn_x(a) @ turn_z(0.35))
    return [*kit.merged(), *arm.merged()]


GEAR = gear()


def skins():
    return body(domed(), ('armL',), face=False)


def work(base, left, tip, spin, sway, limp=0.0):
    """tip: where the drill's mount sits, seen from the chest; the bit points on from the forearm."""
    root, hips, chest, neck, feet = base
    hands = left if isinstance(left, dict) else {'armL': left}
    bones = stand_up(root, hips, chest, neck, feet, hands)
    trunk = bones['chest']
    high, low, end = stretch(move(trunk, SOCKET), move(trunk, np.asarray(tip, dtype=float)), UPPER, FORE, trunk[:3, :3] @ vec(-0.75, -0.7, 0.45 * (1 - limp)))
    bones |= {'upper': high, 'fore': low, 'bit': low @ about(vec(0, 0, 0), turn_x(TAU * spin), (0.33, 0, 0))}
    pipe = hose([move(trunk, vec(-0.20, -0.20, 1.02)), move(trunk, vec(-0.22, -0.40, 0.96)), move(high, vec(0.16, -0.05, -0.12)), move(low, vec(0.06, 0, -0.08))], 0.022)
    snorkel = hose([move(bones['head'], vec(0.17, 0, 1.06)), move(trunk, vec(0.24, 0.06, 0.96)), move(trunk, vec(0.16, 0.13, 0.86)), move(trunk, vec(0.02, 0.18, 0.84))], 0.024)
    return crew_pose(bones, place(GEAR, bones), [pipe, snorkel, cape(bones, sway, 0.1 + 0.2 * (1 - limp), 0.72)])


def run(t):
    a = TAU * t
    return work(jogging(t, STRIDE, 0.30, 0.028), (vec(0.16 - 0.16 * np.sin(a), 0.27, 0.72), (1, 0, -0.3)), (0.24 + 0.05 * np.sin(a), -0.30, 0.55 + 0.03 * np.cos(2 * a)), t, t * 2 % 1)


def idle(t):
    a = TAU * t
    return work(standing(t, 0.12), (vec(0.10, 0.27, 0.68 + 0.01 * np.sin(a)), (1, 0, -0.5)), (0.20, -0.32, 0.52 + 0.012 * np.sin(a)), 0.0, t)


def attack(t):
    """Winds the arm back, then leans on it while the bit bites."""
    push = float(track(t, (0, 0), (0.20, -0.35), (0.38, 1), (0.76, 0.92), (1, 0)))
    rattle = 0.014 * np.sin(TAU * 6 * t) * (push > 0.6)
    return work(braced(0.09 + 0.02 * push, 0.16 + 0.16 * push, 0.10 + 0.26 * push), (vec(0.24, 0.12, 0.74), (1, -0.4, 0)), (0.26 + 0.30 * push, -0.22 + rattle, 0.66 + 0.02 * push + rattle), 3 * t, t)


def death(t):
    root, hips, chest, neck, feet, loose = topple(t)
    return work((root, hips, chest, neck, feet), fall_apart(('armL',), loose), vec(0.24, -0.32, 0.56) * (1 - loose) + vec(0.02, -0.72, 0.92) * loose, 0.4 * t, t, loose)


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 8, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
