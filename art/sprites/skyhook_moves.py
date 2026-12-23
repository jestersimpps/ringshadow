"""The Skyhook: a gunner under a four-barrelled harpoon box, with two drums of cable to reel the catch down."""
import numpy as np

from crew import TAU, about, body, braced, cape, crew_pose, ease, fall_apart, goggles, hose, jogging, mask, paint, place, stand_up, standing, topple, track
from flesh import Blob, Box, Cone, vec
from kit import Kit
from rig import move, turn_x, turn_y, turn_z

STRIDE = 1.02
SEAT = vec(-0.02, -0.17, 1.13)
BORES = ((0.062, 0.062), (0.062, -0.062), (-0.062, 0.062), (-0.062, -0.062))


def gear():
    kit = Kit(lift=1.0)
    kit.box(vec(0.18, 0, 0), (0.24, 0.135, 0.135), 'hull', 'gun', taper=(1, 0.94))
    kit.box(vec(0.40, 0, 0), (0.040, 0.150, 0.150), 'iron', 'gun')
    kit.box(vec(0.17, 0, 0.140), (0.17, 0.095, 0.010), 'team', 'gun')
    for y in (-1, 1):
        kit.box(vec(0.17, y * 0.140, 0), (0.16, 0.010, 0.085), 'team', 'gun')
    for i, (y, z) in enumerate(BORES):
        kit.drum(vec(0.43, y, z), vec(0.446, y, z), 0.048, 0.048, 'soot', 'gun', 12)
        kit.drum(vec(0.0, 0, 0), vec(0.13, 0, 0), 0.016, 0.016, 'iron', f'bolt{i}', 8)
        kit.drum(vec(0.11, 0, 0), vec(0.27, 0, 0), 0.040, 0.003, 'hull', f'bolt{i}', 6)
        for y2 in (-1, 1):
            kit.box(vec(0.11, y2 * 0.040, 0), (0.035, 0.006, 0.012), 'iron', f'bolt{i}', turn_z(y2 * 2.5))
    kit.drum(vec(-0.06, 0, 0), vec(-0.16, 0, 0), 0.100, 0.080, 'rust', 'gun', 14)
    kit.box(vec(-0.30, 0, 0.02), (0.20, 0.030, 0.030), 'iron', 'gun')
    kit.box(vec(0.10, -0.02, -0.17), (0.020, 0.020, 0.075), 'iron', 'gun')
    kit.box(vec(0.10, 0.09, 0.185), (0.060, 0.022, 0.028), 'iron', 'gun')
    kit.box(vec(0.163, 0.09, 0.187), (0.005, 0.016, 0.018), 'lens', 'gun')
    for name, x, z in (('reelA', -0.24, 0.085), ('reelB', -0.42, -0.045)):
        kit.drum(vec(0, -0.110, 0), vec(0, 0.110, 0), 0.090, 0.090, 'iron', name, 18)
        for k in range(8):
            kit.drum(vec(0, -0.092 + 0.025 * k, 0), vec(0, -0.080 + 0.025 * k, 0), 0.098, 0.098, 'hull', name, 16)
        for y in (-0.120, 0.120):
            kit.drum(vec(0, y - 0.010, 0), vec(0, y + 0.010, 0), 0.128, 0.128, 'team', name, 18)
            for q in (0, 1, 2):
                kit.box(vec(0, y * 1.09, 0), (0.108, 0.006, 0.012), 'iron', name, turn_y(q * np.pi / 3))
    low = Kit()
    for x, y, z, half in ((0.075, -0.095, 0.44, (0.030, 0.075, 0.10)), (0.085, -0.095, 0.26, (0.030, 0.070, 0.085))):
        low.box(vec(x, y, z), half, 'hull', 'legR.0' if z > 0.4 else 'legR.1')
    return [*kit.merged(), *low.merged()]


GEAR = gear()
SPOOLS = {'reelA': vec(-0.24, 0, 0.085), 'reelB': vec(-0.42, 0, -0.045)}


def helmet():
    cloth = [Blob(vec(-0.045, 0, 1.130), vec(0.150, 0.150, 0.150), 'head', 'rag', 0.03), Cone(vec(-0.10, 0, 1.15), vec(-0.20, 0, 1.06), 0.09, 0.035, 'head', 'rag', 0.04)]
    metal = [Blob(vec(-0.030, 0, 1.215), vec(0.158, 0.150, 0.118), 'head', 'hull', 0.006), Box(vec(-0.03, 0, 1.325), vec(0.10, 0.020, 0.014), 'head', 'iron', 0.003, 0.006), *goggles(0.058), *mask()]
    return cloth, [Blob(vec(0.055, 0, 1.105), vec(0.105, 0.098, 0.105), 'head', 'leather', 0.01)], metal


def skins():
    return body(helmet())


def shoulder(base, aim, back, spin, sway, flow, fired=0.0, loose=0.0):
    """aim: how far the barrels point up."""
    root, hips, chest, neck, feet = base
    seat = about(vec(0, 0, 0), turn_z(-0.5 * loose) @ turn_x(0.6 * loose) @ turn_y(-aim), SEAT + vec(-back, 0, 0) + vec(0.18, -0.34, 0.05) * loose)
    grips = {'armR': vec(0.10, -0.02, -0.21), 'armL': vec(0.27, 0.09, -0.16)}
    flung = fall_apart(('armL', 'armR'), 1.0)
    hands = {name: (move(seat, spot) * (1 - loose) + flung[name][0] * loose, seat[:3, :3] @ vec(1, 0, 0)) for name, spot in grips.items()}
    bones = stand_up(root, hips, chest, neck, feet, hands)
    gun = bones['chest'] @ seat
    bones['gun'] = gun
    for name, spot in SPOOLS.items():
        bones[name] = gun @ about(vec(0, 0, 0), turn_y(TAU * spin), spot)
    for i, (y, z) in enumerate(BORES):
        size = 1 - fired if i == 0 else 1.0
        m = np.eye(4)
        m[:3, :3] *= max(size, 0.01)
        m[:3, 3] = (0.41 - 0.10 * (1 - size), y, z)
        bones[f'bolt{i}'] = gun @ m
    cable = hose([move(gun, vec(-0.24, 0, 0.18)), move(gun, vec(-0.10, 0.02, 0.22)), move(gun, vec(0.05, 0.05, 0.18)), move(gun, vec(0.16, 0.06, 0.14))], 0.013)
    pipe = hose([move(gun, vec(-0.40, 0.11, -0.12)), move(bones['chest'], vec(-0.24, 0.02, 0.86)), move(bones['chest'], vec(-0.10, 0.15, 0.72))], 0.018)
    return crew_pose(bones, place(GEAR, bones), [cable, pipe, cape(bones, sway, flow)])


def run(t):
    a = TAU * t
    return shoulder(jogging(t, STRIDE, 0.22, 0.026), 0.10 + 0.04 * np.sin(2 * a), 0.0, 0.0, t * 2 % 1, 0.7 + 0.1 * np.sin(2 * a))


def idle(t):
    a = TAU * t
    return shoulder(standing(t, 0.05, 0.22), 0.16 + 0.03 * np.sin(a), 0.0, 0.0, t, 0.10 + 0.06 * np.sin(a))


def attack(t):
    """Kicks, then the drums spin the cable back in."""
    kick = float(track(t, (0, 0), (0.10, 1), (0.36, 0.2), (0.60, 0), (1, 0)))
    gone = float(np.interp(t, (0, 0.06, 0.10, 0.74, 1), (0, 0, 1, 1, 0)))
    return shoulder(braced(0.085, 0.06 - 0.16 * kick, 0.12, 0.03 * kick), 0.42 + 0.10 * kick, 0.10 * kick, 2.0 * float(ease((t - 0.1) / 0.8)), 0.2 + 0.35 * t, 0.12 + 0.30 * kick, gone)


def death(t):
    root, hips, chest, neck, feet, loose = topple(t)
    return shoulder((root, hips, chest, neck, feet), 0.2 * (1 - loose), 0.0, 0.6 * t, t, 0.2 + 0.3 * (1 - t), 0.0, loose)


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 10, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
