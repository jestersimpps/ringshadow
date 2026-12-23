"""The Longlight: an eight-wheeled truck that is mostly gun. The coils charge from the breech to the muzzle."""
import numpy as np

from flesh import vec
from kit import Kit, awning
from motor import LUGS, TAU, ease, machine_pose, rolled, scatter, track, wheel
from rig import about, move, turn_x, turn_y, turn_z

RADIUS = 0.255
STRIDE = RADIUS * TAU / LUGS * 4
WHEELS = {f'w{i}{side}': vec(x, y * 0.42, RADIUS) for i, x in enumerate((0.92, 0.38, -0.46, -1.00)) for side, y in (('L', 1), ('R', -1))}
FEET = {f'jack{i}{side}': vec(x, y * 0.40, 0.46) for i, x in enumerate((-0.04, -1.30)) for side, y in (('L', 1), ('R', -1))}
CRADLE = vec(-0.42, 0, 1.08)
COILS = (0.36, 0.50, 0.64, 0.78, 0.92, 1.06)


def hull(kit):
    kit.box(vec(-0.10, 0, 0.44), (1.28, 0.22, 0.085), 'iron', 'hull')
    kit.box(vec(0.95, 0, 0.66), (0.33, 0.36, 0.17), 'hull', 'hull', taper=(0.94, 0.96))
    kit.box(vec(0.88, 0, 0.94), (0.24, 0.33, 0.125), 'hull', 'hull', taper=(0.78, 0.84), shear=-0.04)
    kit.box(vec(1.085, 0, 0.945), (0.012, 0.250, 0.060), 'glass', 'hull', turn_y(-0.30))
    for side in (-1, 1):
        kit.box(vec(0.90, side * 0.318, 0.95), (0.13, 0.010, 0.060), 'glass', 'hull', turn_x(side * 0.18))
        kit.box(vec(0.92, side * 0.365, 0.66), (0.16, 0.012, 0.10), 'team', 'hull')
        kit.box(vec(0.92, side * 0.46, 0.545), (0.30, 0.115, 0.014), 'rust', 'hull')
        kit.box(vec(0.38, side * 0.46, 0.545), (0.24, 0.115, 0.014), 'hull', 'hull')
        kit.box(vec(-0.73, side * 0.46, 0.545), (0.58, 0.115, 0.014), 'rust', 'hull')
        kit.drum(vec(1.27, side * 0.23, 0.56), vec(1.31, side * 0.23, 0.56), 0.058, 0.062, 'iron', 'hull', 12)
        kit.drum(vec(1.305, side * 0.23, 0.56), vec(1.315, side * 0.23, 0.56), 0.046, 0.046, 'lamp', 'hull', 12)
        kit.box(vec(0.17, side * 0.37, 0.70), (0.24, 0.075, 0.13), 'team' if side > 0 else 'rust', 'hull')
        kit.box(vec(-0.92, side * 0.31, 0.72), (0.40, 0.10, 0.15), 'hull', 'hull', taper=(0.96, 0.9))
        kit.box(vec(-0.92, side * 0.415, 0.72), (0.22, 0.010, 0.095), 'team', 'hull')
        kit.patches(vec(-1.28, side * 0.413, 0.60), vec(0.72, 0, 0), vec(0, 0, 0.24), 0.006 * side, 'hull', 5 + side, 4, ('rust', 'iron', 'hull'))
    kit.box(vec(1.29, 0, 0.62), (0.022, 0.15, 0.09), 'soot', 'hull')
    for k in range(5):
        kit.box(vec(1.312, -0.12 + 0.06 * k, 0.62), (0.012, 0.012, 0.09), 'iron', 'hull')
    kit.box(vec(1.33, 0, 0.42), (0.045, 0.40, 0.050), 'iron', 'hull', turn_y(0.2))
    kit.box(vec(-0.36, 0, 0.60), (0.92, 0.33, 0.035), 'wood', 'hull')
    kit.box(vec(-0.42, 0, 0.76), (0.26, 0.22, 0.14), 'iron', 'hull', taper=(0.80, 0.86))
    kit.box(vec(0.86, 0.05, 1.085), (0.12, 0.11, 0.022), 'rust', 'hull')
    kit.rail([vec(0.72, -0.24, 1.06), vec(0.66, -0.27, 1.62)], 'iron', 'hull', 0.010)
    for y in (-0.10, 0.10):
        kit.drum(vec(-1.36, y, 0.66), vec(-1.36, y, 1.02), 0.046, 0.040, 'iron', 'hull', 12, 'soot')


def cannon(kit):
    """Built round the cradle, barrel along x."""
    kit.lift = 1.0
    kit.box(vec(0.0, 0, 0.02), (0.30, 0.145, 0.120), 'hull', 'gun', taper=(0.92, 0.84))
    for side in (-1, 1):
        kit.box(vec(0.0, side * 0.140, 0.02), (0.19, 0.012, 0.072), 'team', 'gun', turn_x(side * 0.10))
        kit.drum(vec(-0.06, side * 0.135, -0.05), vec(-0.06, side * 0.205, -0.05), 0.105, 0.095, 'rust', 'gun', 16)
    kit.box(vec(-0.42, 0, 0.02), (0.14, 0.120, 0.105), 'iron', 'gun')
    for k in range(7):
        kit.box(vec(-0.60 + 0.055 * k, 0, 0.155), (0.012, 0.130, 0.125), 'rust' if k % 3 == 0 else 'iron', 'gun', taper=(1, 0.82))
    kit.drum(vec(0.26, 0, 0.02), vec(1.30, 0, 0.02), 0.060, 0.052, 'soot', 'barrel', 14)
    for x in COILS:
        kit.drum(vec(x - 0.040, 0, 0.02), vec(x + 0.040, 0, 0.02), 0.082, 0.082, 'lens', 'barrel', 16)
        kit.drum(vec(x + 0.044, 0, 0.02), vec(x + 0.068, 0, 0.02), 0.100, 0.100, 'iron', 'barrel', 16)
    for z in (-0.085, 0.125):
        kit.box(vec(0.76, 0, z), (0.50, 0.026, 0.018), 'hull', 'barrel')
    for y in (-0.105, 0.105):
        kit.box(vec(0.76, y, 0.02), (0.50, 0.014, 0.022), 'rust', 'barrel')
    kit.box(vec(1.36, 0, 0.02), (0.11, 0.095, 0.095), 'iron', 'barrel', taper=(1, 0.9))
    kit.box(vec(1.475, 0, 0.02), (0.006, 0.056, 0.056), 'soot', 'barrel')
    kit.box(vec(1.35, 0, 0.122), (0.070, 0.060, 0.012), 'team', 'barrel')
    kit.box(vec(0.12, 0.10, 0.185), (0.070, 0.030, 0.035), 'iron', 'gun')
    kit.box(vec(0.193, 0.10, 0.187), (0.005, 0.022, 0.024), 'lens', 'gun')


def truck():
    kit = Kit()
    hull(kit)
    kit.lift = 0.24
    for name, spot in WHEELS.items():
        wheel(kit, name, RADIUS, 0.20, np.sign(spot[1]), 'rust' if name[1] in '02' else 'hull')
    kit.lift = 0.3
    for name, spot in FEET.items():
        side = np.sign(spot[1])
        kit.box(vec(0, side * 0.09, 0), (0.035, 0.11, 0.040), 'iron', name)
        kit.drum(vec(0, side * 0.19, 0.06), vec(0, side * 0.19, -0.20), 0.036, 0.036, 'hull', name, 10)
        kit.drum(vec(0, side * 0.19, -0.20), vec(0, side * 0.19, -0.225), 0.085, 0.095, 'iron', name, 12)
    cannon(kit)
    return kit.merged()


TRUCK = truck()


def skins():
    return []


def drive(base, roll, aim, recoil=0.0, jacks=0.0, wheels=None, gun=None, lift=0.0):
    bones = {'hull': base}
    for name, spot in WHEELS.items():
        bones[name] = rolled(roll, spot) if wheels is None else wheels[name]
    for name, spot in FEET.items():
        bones[name] = base @ about(vec(0, 0, 0), np.eye(3), spot + vec(0, np.sign(spot[1]) * 0.12 * jacks, -0.225 * jacks))
    bones['gun'] = base @ about(vec(0, 0, 0), turn_y(-aim), CRADLE) if gun is None else gun
    bones['barrel'] = bones['gun'] @ about(vec(0, 0, 0), np.eye(3), (-0.26 * recoil, 0, 0))
    tarp = awning([move(base, p) for p in (vec(-0.66, 0.36, 0.90), vec(-1.26, 0.36, 0.90), vec(-1.32, 0.46, 0.66 + lift), vec(-0.70, 0.47, 0.62 + lift))], 0.02, seed=5, across=16, along=10, tears=0.05)
    return machine_pose(TRUCK, bones, [tarp])


def rocking(t, size=1.0):
    a = TAU * t
    return about(vec(0, 0, 0.3), turn_x(0.010 * size * np.sin(a)) @ turn_y(0.008 * size * np.sin(2 * a + 1)), (0, 0, 0.007 * size * np.sin(2 * a)))


def run(t):
    return drive(rocking(t), 4 * t, 0.05)


def idle(t):
    return drive(rocking(t, 0.15), 0.0, 0.06 + 0.012 * np.sin(TAU * t))


def attack(t):
    """Sits down on its jacks, throws the barrel back, and rocks."""
    kick = float(track(t, (0, 0), (0.10, 1), (0.30, 0.55), (0.75, 0), (1, 0)))
    rock = float(track(t, (0, 0), (0.14, 1), (0.34, -0.35), (0.55, 0.12), (1, 0)))
    return drive(about(vec(-1.0, 0, 0.3), turn_y(-0.050 * rock), (-0.05 * kick, 0, 0.02)), 0.0, 0.18 + 0.04 * rock, kick, 1.0)


def death(t):
    """The capacitors go: the gun is thrown off its cradle and the axles splay."""
    pop = float(track(t, (0, 0), (0.15, 0.10), (0.35, 0.05), (0.55, -0.10), (1, -0.13)))
    k = float(ease(t / 0.55))
    base = about(vec(0, 0, 0.3), turn_x(0.13 * k) @ turn_y(0.05 * k), (0, 0, pop))
    wheels = {}
    for i, (name, spot) in enumerate(WHEELS.items()):
        side = np.sign(spot[1])
        flat = float(ease((t - 0.05 * i) / 0.5)) * (1.0 if i in (0, 5) else 0.35)
        wheels[name] = rolled(2 * t, spot + vec(0.10 * flat * (-1) ** i, side * 0.22 * flat, -0.10 * flat), turn_x(-side * 1.25 * flat))
    up = float(track(t, (0, 0), (0.28, 0.55), (0.60, -0.10), (1, -0.12)))
    gun = about(vec(0, 0, 0), turn_z(0.42 * k) @ turn_x(0.35 * k) @ turn_y(0.10 * k), CRADLE + vec(-0.05 * k, 0.10 * k, up))
    return drive(base, 0.0, 0.0, 0.25 * k, 0.0, wheels, gun, -0.05 * k)


CLIPS = {'run': (run, 8, True), 'idle': (idle, 4, True), 'attack': (attack, 10, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
