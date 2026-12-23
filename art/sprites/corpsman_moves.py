"""The Corpsman: two surgical arms on the back do the stitching while the medic's own hands hold the flare."""
import numpy as np

from crew import TAU, about, body, braced, cape, crew_pose, ease, fall_apart, hooded, jogging, paint, place, stand_up, standing, stretch, topple, track
from flesh import unit, vec
from kit import Kit
from rig import frame, move, turn_x, turn_y, turn_z

STRIDE = 1.16
MOUNTS = {'left': vec(-0.27, 0.11, 1.08), 'right': vec(-0.27, -0.11, 1.08)}
HIGH, FAR = 0.36, 0.38


def gear():
    kit = Kit()
    kit.box(vec(-0.25, 0, 0.90), (0.075, 0.140, 0.150), 'iron', 'chest', taper=(0.95, 0.92))
    kit.box(vec(-0.25, 0, 1.06), (0.085, 0.155, 0.018), 'team', 'chest')
    kit.box(vec(-0.25, 0, 0.745), (0.085, 0.150, 0.016), 'rust', 'chest')
    for y in (-0.095, 0.0, 0.095):
        kit.drum(vec(-0.345, y, 0.77), vec(-0.345, y, 1.00), 0.038, 0.038, 'lens', 'chest', 12)
        for z in (0.76, 0.885, 1.01):
            kit.drum(vec(-0.345, y, z - 0.012), vec(-0.345, y, z + 0.012), 0.046, 0.046, 'iron', 'chest', 12)
    for k in range(6):
        s = k / 5
        at = vec(0.165 - 0.04 * abs(s - 0.5), 0.13 - 0.25 * s, 0.92 - 0.24 * s)
        kit.drum(at - vec(0, 0.012, 0.050), at + vec(0, 0.012, 0.030), 0.024, 0.024, 'team', 'chest', 9)
        kit.drum(at + vec(0, 0.012, 0.030), at + vec(0, 0.016, 0.046), 0.018, 0.014, 'ember', 'chest', 8)
    kit.drum(vec(0.09, -0.10, 0.70), vec(0.09, -0.10, 0.90), 0.019, 0.019, 'team', 'armR.2', 9)
    kit.drum(vec(0.09, -0.10, 0.90), vec(0.09, -0.10, 0.95), 0.026, 0.038, 'ember', 'armR.2', 10)
    limb = Kit(lift=1.0)
    for name in MOUNTS:
        limb.drum(vec(0, -0.045, 0), vec(0, 0.045, 0), 0.052, 0.052, 'rust', f'{name}.0', 12)
        limb.box(vec(HIGH / 2, 0, 0), (HIGH / 2 - 0.02, 0.022, 0.026), 'hull', f'{name}.0')
        limb.box(vec(HIGH / 2, 0, 0.030), (0.085, 0.017, 0.010), 'team', f'{name}.0')
        limb.drum(vec(0.05, 0, -0.040), vec(HIGH - 0.05, 0, -0.034), 0.012, 0.012, 'iron', f'{name}.0', 7)
        limb.drum(vec(0, -0.040, 0), vec(0, 0.040, 0), 0.044, 0.044, 'brass', f'{name}.1', 12)
        limb.box(vec(FAR / 2, 0, 0), (FAR / 2 - 0.02, 0.017, 0.020), 'iron', f'{name}.1')
        limb.box(vec(0.12, 0, 0.022), (0.050, 0.013, 0.006), 'lens', f'{name}.1')
        limb.drum(vec(0, -0.026, 0), vec(0, 0.026, 0), 0.032, 0.032, 'rust', f'{name}.2', 10)
    limb.box(vec(0.085, 0, 0), (0.075, 0.006, 0.020), 'hull', 'left.2', taper=(0.2, 1), shear=0.05)
    for y in (-1, 1):
        limb.box(vec(0.05, y * 0.026, 0), (0.045, 0.008, 0.014), 'hull', 'right.2', turn_z(y * 0.45))
        limb.box(vec(0.115, y * 0.034, 0), (0.035, 0.007, 0.012), 'hull', 'right.2', turn_z(-y * 0.42))
    return [*kit.merged(), *limb.merged()]


GEAR = gear()
REST = {'left': vec(0.16, 0.40, 1.42), 'right': vec(0.14, -0.44, 1.40)}


def skins():
    return body(hooded())


def tend(base, hands, tips, tilt, sway, flow):
    """tips: where the surgical arms reach, seen from the chest. tilt: how far their tools point down."""
    bones = stand_up(*base, hands)
    trunk = bones['chest']
    for name, mount in MOUNTS.items():
        high, far, end = stretch(move(trunk, mount), move(trunk, tips[name]), HIGH, FAR, trunk[:3, :3] @ vec(-0.35, 0.35 * np.sign(mount[1]), 1.0))
        bones |= {f'{name}.0': high, f'{name}.1': far, f'{name}.2': frame(end, trunk[:3, :3] @ unit(vec(np.cos(tilt), 0, -np.sin(tilt))), trunk[:3, :3] @ vec(0, 0, 1))}
    return crew_pose(bones, place(GEAR, bones), [cape(bones, sway, flow, 0.9)])


def swayed(a, size=0.03):
    return {name: at + vec(0.5 * np.sin(a + i * 2), np.cos(a + i), np.sin(a + 1 + i)) * size for i, (name, at) in enumerate(REST.items())}


def run(t):
    a = TAU * t
    hands = {'armL': (vec(0.18 - 0.16 * np.sin(a), 0.22, 0.76), (1, 0, 0.2)), 'armR': (vec(0.24 + 0.10 * np.sin(a), -0.28, 0.90), (1, 0, 0.1))}
    return tend(jogging(t), hands, swayed(2 * a, 0.035), 0.7, t * 2 % 1, 0.8 + 0.1 * np.sin(2 * a))


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.14, 0.24, 0.70), (1, 0, -0.4)), 'armR': (vec(0.24, -0.26, 0.88 + 0.01 * np.sin(a)), (1, 0, 0.1))}
    return tend(standing(t), hands, swayed(a), 0.8, t, 0.10 + 0.06 * np.sin(a))


def attack(t):
    """Both surgical arms dive over the shoulders and stitch."""
    reach = float(track(t, (0, 0), (0.28, 1), (0.78, 1), (1, 0)))
    busy = TAU * 3 * t
    tips = {name: REST[name] * (1 - reach) + vec(0.50 + 0.05 * np.sin(busy + i * 2.4), (0.10 - 0.20 * i) + 0.04 * np.cos(busy + i), 0.98 + 0.06 * np.sin(busy * 1.0 + i * 3.1)) * reach for i, name in enumerate(MOUNTS)}
    hands = {'armL': (vec(0.30, 0.08, 0.72), (1, 0, 0)), 'armR': (vec(0.20, -0.28, 0.88) + vec(0.0, 0, 0.32) * reach, (0.6, 0, 0.7))}
    return tend(braced(0.06 + 0.05 * reach, 0.10 + 0.14 * reach), hands, tips, 0.7 + 0.35 * reach, t, 0.15)


def death(t):
    root, hips, chest, neck, feet, loose = topple(t)
    tips = {name: at * (1 - loose) + vec(0.05, 0.62 * np.sign(at[1]), 1.30) * loose for name, at in REST.items()}
    return tend((root, hips, chest, neck, feet), fall_apart(('armL', 'armR'), loose), tips, 0.8, t, 0.2 + 0.3 * (1 - t))


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 10, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
