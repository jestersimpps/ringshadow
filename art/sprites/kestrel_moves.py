"""The Kestrel: a cabin of cracked glass slung between two caged rotors, with a searchlight for a nose."""
import numpy as np

from flesh import vec
from kit import Kit
from motor import TAU, ease, machine_pose, track
from rig import about, turn_x, turn_y, turn_z

STRIDE = 2.4
MID = vec(0, 0, 0.66)
ROTORS = {'fanL': vec(0.10, 0.72, 0.80), 'fanR': vec(0.10, -0.72, 0.80)}
BLADES = 4


def cabin(kit):
    kit.drum(vec(-0.10, 0, 0.66), vec(0.36, 0, 0.65), 0.215, 0.200, 'hull', 'body', 16)
    kit.drum(vec(0.36, 0, 0.65), vec(0.56, 0, 0.62), 0.200, 0.135, 'glass', 'body', 12)
    kit.drum(vec(0.56, 0, 0.62), vec(0.68, 0, 0.59), 0.135, 0.085, 'hull', 'body', 12)
    for a in np.arange(6) / 6 * TAU + 0.3:
        kit.rail([vec(0.36, 0.206 * np.cos(a), 0.65 + 0.206 * np.sin(a)), vec(0.565, 0.140 * np.cos(a), 0.62 + 0.140 * np.sin(a))], 'iron', 'body', 0.012)
    kit.drum(vec(0.66, 0, 0.505), vec(0.76, 0, 0.485), 0.070, 0.082, 'iron', 'body', 14)
    kit.drum(vec(0.758, 0, 0.485), vec(0.768, 0, 0.483), 0.068, 0.068, 'lamp', 'body', 14)
    kit.drum(vec(-0.10, 0, 0.66), vec(-0.62, 0, 0.74), 0.200, 0.095, 'rust', 'body', 14)
    kit.drum(vec(-0.62, 0, 0.74), vec(-0.92, 0, 0.79), 0.095, 0.060, 'hull', 'body', 12)
    kit.box(vec(0.10, 0, 0.865), (0.24, 0.085, 0.022), 'team', 'body')
    kit.box(vec(-0.24, 0, 0.875), (0.11, 0.075, 0.045), 'iron', 'body', turn_y(-0.12))
    kit.box(vec(-0.90, 0, 0.99), (0.115, 0.014, 0.17), 'team', 'body', taper=(0.55, 1), shear=-0.12)
    for side in (-1, 1):
        kit.box(vec(-0.86, side * 0.17, 0.83), (0.095, 0.14, 0.012), 'hull', 'body', turn_z(side * 0.25) @ turn_x(side * 0.12), taper=(0.9, 1))
        kit.box(vec(0.10, side * 0.205, 0.66), (0.16, 0.014, 0.070), 'team', 'body')
        kit.box(vec(0.08, side * 0.36, 0.80), (0.075, 0.18, 0.024), 'iron', 'body', turn_x(side * 0.10))
        kit.drum(vec(0.02, side * 0.20, 0.70), vec(0.02, side * 0.52, 0.80), 0.026, 0.026, 'rust', 'body', 8)
        kit.rail([vec(0.35, side * 0.13, 0.46), vec(-0.28, side * 0.17, 0.44)], 'iron', 'body', 0.014)
        for x in (0.20, -0.14):
            kit.rail([vec(x, side * 0.15, 0.45), vec(x, side * 0.12, 0.56)], 'iron', 'body', 0.011)
    kit.patches(vec(-0.10, -0.16, 0.845), vec(0.36, 0, 0), vec(0, 0.32, 0), 0.016, 'body', 9, 3, ('rust', 'hull'))
    for x, y, h in ((-0.10, 0.05, 0.32), (-0.18, -0.04, 0.24)):
        kit.rail([vec(x, y, 0.86), vec(x - 0.04, y, 0.86 + h)], 'iron', 'body', 0.008)


def pods(kit):
    for name, side in (('podL', 1), ('podR', -1)):
        spot = vec(0.12, side * 0.40, 0.555)
        kit.box(spot, (0.145, 0.085, 0.070), 'wood', name)
        kit.box(spot + vec(0, 0, 0.085), (0.040, 0.030, 0.080), 'iron', name)
        for x in (-0.08, 0.08):
            kit.box(spot + vec(x, 0, 0), (0.014, 0.092, 0.077), 'iron', name)
        for y in (-0.050, 0.0, 0.050):
            for z in (-0.032, 0.032):
                kit.drum(spot + vec(0.10, y, z), spot + vec(0.20, y, z), 0.021, 0.021, 'hull', name, 8)
                kit.drum(spot + vec(0.20, y, z), spot + vec(0.262, y, z), 0.022, 0.003, 'team', name, 8)


def rotors(kit):
    for name, spot in ROTORS.items():
        cage = f'{name}.cage'
        for z, r in ((-0.045, 0.335), (0.045, 0.335)):
            ring = [vec(np.cos(a) * r, np.sin(a) * r, z) for a in np.linspace(0, TAU, 25)]
            kit.rail(ring, 'team' if z > 0 else 'iron', cage, 0.016)
        for a in np.arange(12) / 12 * TAU:
            kit.rail([vec(np.cos(a) * 0.335, np.sin(a) * 0.335, -0.045), vec(np.cos(a) * 0.335, np.sin(a) * 0.335, 0.045)], 'iron', cage, 0.009)
        for a in np.arange(4) / 4 * TAU + 0.4:
            kit.rail([vec(np.cos(a) * 0.05, np.sin(a) * 0.05, -0.04), vec(np.cos(a) * 0.335, np.sin(a) * 0.335, -0.045)], 'iron', cage, 0.010)
        kit.drum(vec(0, 0, -0.08), vec(0, 0, 0.07), 0.062, 0.045, 'rust', cage, 12)
        for k in range(BLADES):
            a = k / BLADES * TAU
            kit.box(vec(np.cos(a) * 0.17, np.sin(a) * 0.17, 0.025), (0.145, 0.034, 0.005), 'soot', name, turn_z(a) @ turn_x(0.35))


def craft():
    kit = Kit(lift=2.0)
    cabin(kit)
    pods(kit)
    rotors(kit)
    return kit.merged()


CRAFT = craft()


def skins():
    return []


def hang(body, spin, tilt=0.0, kick=0.0, cages=None):
    bones = {'body': body, 'podL': body @ about(vec(0, 0, 0), np.eye(3), (-0.06 * kick, 0, 0)), 'podR': body @ about(vec(0, 0, 0), np.eye(3), (-0.06 * kick, 0, 0))}
    for name, spot in ROTORS.items():
        side = np.sign(spot[1])
        cage = body @ about(vec(0, 0, 0), turn_y(tilt) @ turn_x(-side * 0.08), spot) if cages is None else cages[name]
        bones[f'{name}.cage'] = cage
        bones[name] = cage @ about(vec(0, 0, 0), turn_z(side * TAU / BLADES * spin))
    return machine_pose(CRAFT, bones)


def run(t):
    a = TAU * t
    return hang(about(MID, turn_y(0.16) @ turn_x(0.025 * np.sin(a)), (0, 0, 0.015 * np.sin(a))), 3 * t, 0.16)


def idle(t):
    a = TAU * t
    return hang(about(MID, turn_x(0.035 * np.sin(a)) @ turn_y(0.02 * np.cos(a)), (0, 0, 0.025 * np.sin(a))), 3 * t)


def attack(t):
    kick = float(track(t, (0, 0), (0.12, 1), (0.40, 0.3), (0.8, 0), (1, 0)))
    return hang(about(MID, turn_y(0.05 - 0.15 * kick), (-0.06 * kick, 0, 0.01 * kick)), 3 * t, 0.0, kick)


def death(t):
    """One rotor lets go; it corkscrews in and breaks its back."""
    fall = float(track(t, (0, 0), (0.62, 1), (0.70, 0.94), (1, 1)))
    spin = 2.4 * float(ease(t / 0.75))
    body = about(MID, turn_z(spin) @ turn_x(-0.26 * np.sin(np.pi * 0.5 * fall)) @ turn_y(0.30 * np.sin(np.pi * fall) + 0.10 * fall), (0, 0, -0.40 * fall))
    off = float(ease((t - 0.18) / 0.5))
    loose = about(vec(0, 0, 0), turn_z(spin * 1.5) @ turn_x(0.22 + 0.7 * np.sin(np.pi * off)), vec(0.35 * off, 0.72 + 0.32 * off, 0.80 + 0.35 * np.sin(np.pi * min(1, off * 1.4)) * (1 - off) - 0.62 * off))
    cages = {'fanL': loose, 'fanR': body @ about(vec(0, 0, 0), turn_x(0.20 * fall), ROTORS['fanR'])}
    return hang(body, 6 * t * (1 - 0.6 * t), 0.0, 0.0, cages)


CLIPS = {'run': (run, 6, True), 'idle': (idle, 6, True), 'attack': (attack, 7, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
