"""The Dustrunner: one spiked wheel with a rider hung inside it and a nail gun on either side."""
import numpy as np

from crew import CLOTH, DRAPE, NECK, WAIST, body, cape, ease, hooded, paint, stand_up, track
from flesh import vec
from kit import Kit
from motor import TAU, machine_pose
from rig import about, turn_x, turn_y, turn_z

RIM, SPIKES = 0.74, 18
STRIDE = (RIM + 0.05) * TAU / SPIKES * 4
AXLE = vec(0, 0, RIM + 0.05)
SEAT = vec(-0.10, 0, 0.42)


def ring_box(kit, a, radius, half, kind, bone, y=0.0):
    kit.box(vec(np.cos(a) * radius, y, np.sin(a) * radius), half, kind, bone, turn_y(-a))


def wheel(kit):
    kit.lift = 0.7
    for k in range(36):
        a = k / 36 * TAU
        ring_box(kit, a, RIM - 0.030, (0.034, 0.105, RIM * np.pi / 36 * 1.02), 'team' if k % 9 in (0, 1) else 'rust' if k % 3 else 'iron', 'rim')
        for y in (-0.110, 0.110):
            ring_box(kit, a, RIM - 0.035, (0.052, 0.013, RIM * np.pi / 36 * 1.02), 'iron', 'rim', y)
    for k in range(SPIKES):
        a = (k + 0.5) / SPIKES * TAU
        for y in (-0.055, 0.055):
            way = vec(np.cos(a), 0, np.sin(a))
            kit.drum(way * RIM + vec(0, y, 0), way * (RIM + 0.095) + vec(0, y * 1.2, 0), 0.030, 0.003, 'hull', 'rim', 7)


def cradle(kit):
    """Everything that hangs still inside the wheel, seen from the axle."""
    kit.lift = 0.7
    ring = [vec(np.cos(a) * (RIM - 0.115), 0, np.sin(a) * (RIM - 0.115)) for a in np.linspace(0, TAU, 29)]
    for y in (-0.080, 0.080):
        kit.rail([p + vec(0, y, 0) for p in ring], 'iron', 'cradle', 0.017)
    for a in np.arange(5) / 5 * TAU + 0.5:
        kit.drum(vec(np.cos(a) * (RIM - 0.10), -0.095, np.sin(a) * (RIM - 0.10)), vec(np.cos(a) * (RIM - 0.10), 0.095, np.sin(a) * (RIM - 0.10)), 0.038, 0.038, 'brass', 'cradle', 10)
    low = -AXLE[2]
    kit.box(vec(-0.10, 0, 0.30 + low), (0.30, 0.095, 0.085), 'iron', 'cradle', taper=(0.9, 0.9))
    kit.box(vec(-0.14, 0, 0.42 + low), (0.17, 0.090, 0.028), 'wood', 'cradle', turn_y(0.10))
    kit.drum(vec(0.10, -0.125, 0.28 + low), vec(0.10, 0.125, 0.28 + low), 0.085, 0.085, 'rust', 'cradle', 14)
    kit.rail([vec(0.16, 0, 0.36 + low), vec(0.30, 0, 0.70 + low)], 'iron', 'cradle', 0.022)
    kit.rail([vec(0.29, -0.17, 0.72 + low), vec(0.29, 0.17, 0.72 + low)], 'iron', 'cradle', 0.017)
    for side in (-1, 1):
        kit.rail([vec(0.05, side * 0.10, 0.34 + low), vec(0.08, side * 0.33, 0.44 + low)], 'iron', 'cradle', 0.022)
        kit.rail([vec(0.14, side * 0.10, 0.24 + low), vec(0.20, side * 0.22, 0.22 + low)], 'iron', 'cradle', 0.018)
        name = 'gunL' if side > 0 else 'gunR'
        kit.box(vec(0.06, side * 0.36, 0.47 + low), (0.135, 0.048, 0.052), 'team', name)
        kit.box(vec(0.06, side * 0.36, 0.53 + low), (0.090, 0.034, 0.012), 'iron', name)
        kit.box(vec(0.05, side * 0.36, 0.375 + low), (0.075, 0.030, 0.050), 'rust', name)
        for z in (0.45, 0.49):
            kit.drum(vec(0.19, side * 0.36, z + low), vec(0.38, side * 0.36, z + low), 0.017, 0.015, 'iron', name, 8)
        for k in range(6):
            kit.drum(vec(0.0 + 0.022 * k, side * 0.395, 0.33 + low), vec(0.0 + 0.022 * k, side * 0.395, 0.42 + low), 0.007, 0.007, 'hull', name, 6)
    for y in (-0.045, 0.045):
        kit.drum(vec(-0.30, y * 3.2, 0.36 + low), vec(-0.46, y * 3.6, 0.80 + low), 0.034, 0.030, 'rust', 'cradle', 10)
        kit.drum(vec(-0.46, y * 3.6, 0.80 + low), vec(-0.58, y * 3.7, 0.90 + low), 0.040, 0.046, 'iron', 'cradle', 10, 'soot')


def ride():
    kit = Kit()
    wheel(kit)
    cradle(kit)
    return kit.merged()


RIDE = ride()


def skins():
    return body(hooded())


def straddle(root, spin, lean, kick, sway, flow, thrown=None, wheel_at=None):
    """root moves the whole machine; thrown gives the rider a separate path."""
    seat = root if thrown is None else thrown
    loose = 0.0 if thrown is None else 1.0
    hips = about(vec(0, 0, 0.57), turn_y(0.10 * (1 - loose)), SEAT - vec(0, 0, 0.57) + vec(0, 0, 0.10))
    chest = about(WAIST, turn_y(0.42 + lean))
    feet = {'legL': (vec(0.22, 0.20, 0.30), 0.0), 'legR': (vec(0.22, -0.20, 0.30), 0.0)}
    hands = {'armL': (vec(0.34, 0.15, 0.80), (1, 0, 0)), 'armR': (vec(0.34, -0.15, 0.80), (1, 0, 0))}
    if thrown is not None:
        feet = {'legL': (vec(0.05, 0.22, 0.02), 0.6), 'legR': (vec(-0.12, -0.20, 0.10), 0.9)}
        hands = {'armL': (vec(0.30, 0.42, 1.10), (1, 0.5, 0.5)), 'armR': (vec(0.10, -0.52, 1.10), (1, -0.5, 0.5))}
    bones = stand_up(seat, hips, chest, about(NECK, turn_y(-0.45 - 0.8 * lean)), feet, hands)
    hub = root @ about(vec(0, 0, 0), np.eye(3), AXLE)
    bones['cradle'] = hub @ about(vec(0, 0, 0), turn_y(0.4 * lean))
    bones['rim'] = (hub if wheel_at is None else wheel_at) @ about(vec(0, 0, 0), turn_y(TAU * spin / SPIKES))
    for name, late in (('gunL', 0.0), ('gunR', 0.5)):
        bones[name] = bones['cradle'] @ about(vec(0, 0, 0), np.eye(3), (-0.06 * kick * (1 if late == 0 else 0.6), 0, 0))
    return machine_pose(RIDE, bones, [cape(bones, sway, flow, 0.85)])


def run(t):
    a = TAU * t
    return straddle(about(vec(0, 0, 0), turn_x(0.035 * np.sin(a)), (0, 0, 0.012 * np.abs(np.sin(a)))), 4 * t, 0.10 + 0.02 * np.sin(2 * a), 0.0, t, 1.0)


def idle(t):
    a = TAU * t
    return straddle(about(vec(0, 0, 0), turn_x(0.10 + 0.012 * np.sin(a))), 0.25 * np.sin(a), 0.0, 0.0, t, 0.12)


def attack(t):
    kick = 0.5 + 0.5 * np.sin(TAU * 3 * t - np.pi / 2)
    return straddle(about(vec(0, 0, 0), turn_x(0.05)), -0.3 * kick, 0.08 - 0.05 * kick, kick, t, 0.25)


def death(t):
    """The wheel goes on without its rider, wobbles, and rattles flat."""
    flat = float(track(t, (0, 0), (0.25, 0.25), (0.62, 1.42), (0.74, 1.30), (1, 1.40)))
    root = about(vec(0, 0, 0.02), turn_z(0.5 * float(ease(t))) @ turn_x(-flat), (0.35 * float(ease(t / 0.6)), -0.05, 0.10 * float(ease(t))))
    fly = float(ease(t / 0.55))
    up = 0.42 * np.sin(np.pi * min(1.0, t / 0.55)) - 0.18 * fly
    thrown = about(vec(-0.10, 0, 0.55), turn_z(-0.35 * fly) @ turn_y(1.30 * fly), (0.55 * fly, 0.42 * fly, up))
    return straddle(root, 5 * t * (1 - 0.5 * t), 0.0, 0.0, t, 0.6 * (1 - t), thrown)


CLIPS = {'run': (run, 8, True), 'idle': (idle, 4, True), 'attack': (attack, 6, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
