"""The Jammer: a hooded signal thief with a keyboard on one arm, a thicket of aerials and two junk drones for company."""
import numpy as np

from crew import TAU, about, body, braced, cape, crew_pose, ease, fall_apart, hooded, jogging, paint, place, stand_up, standing, topple, track
from flesh import vec
from kit import Kit
from rig import move, turn_x, turn_y, turn_z

STRIDE = 1.16
DRONES = ('droneL', 'droneR')
SLATE = vec(0.30, 0.03, 0.80)


def gear():
    kit = Kit()
    kit.box(vec(-0.24, 0, 0.88), (0.080, 0.135, 0.165), 'rust', 'chest', taper=(0.94, 0.92))
    kit.box(vec(-0.325, 0.045, 0.95), (0.010, 0.050, 0.050), 'lens', 'chest')
    kit.box(vec(-0.325, -0.060, 0.93), (0.010, 0.040, 0.080), 'team', 'chest')
    kit.box(vec(-0.325, 0.02, 0.80), (0.010, 0.095, 0.030), 'iron', 'chest')
    kit.box(vec(-0.24, 0, 1.055), (0.088, 0.145, 0.014), 'team', 'chest')
    r = np.random.default_rng(4)
    for x, y, tall in ((-0.20, 0.10, 0.52), (-0.28, 0.05, 0.70), (-0.21, -0.02, 0.44), (-0.28, -0.06, 0.62), (-0.20, -0.11, 0.56), (-0.30, 0.12, 0.34)):
        top = vec(x + r.uniform(-0.05, 0.02), y * 1.6, 1.06 + tall)
        kit.rail([vec(x, y, 1.05), top], 'iron', 'chest', 0.009)
        for k in range(1, 3):
            at = vec(x, y, 1.05) * (1 - k * 0.32) + top * k * 0.32
            kit.rail([at - vec(0, 0.055, 0), at + vec(0, 0.055, 0)], 'brass', 'chest', 0.007)
    for a in np.arange(10) / 10 * TAU:
        spot = lambda q: vec(-0.31, 0.08 + 0.085 * np.cos(q), 1.76 + 0.085 * np.sin(q))
        kit.rail([spot(a), spot(a + TAU / 10)], 'iron', 'chest', 0.009)
    kit.rail([vec(-0.31, 0.0, 1.76), vec(-0.31, 0.16, 1.76)], 'iron', 'chest', 0.007)
    kit.box(SLATE, (0.075, 0.125, 0.014), 'iron', 'slate')
    kit.box(SLATE + vec(-0.004, 0, 0.015), (0.056, 0.105, 0.005), 'lens', 'slate')
    for k in range(3):
        kit.box(SLATE + vec(-0.040 + 0.036 * k, 0, 0.021), (0.003, 0.105, 0.003), 'soot', 'slate')
    kit.box(SLATE + vec(0.080, 0, 0.012), (0.010, 0.125, 0.026), 'team', 'slate')
    fly = Kit(lift=1.0)
    for name in DRONES:
        fly.drum(vec(-0.055, 0, 0), vec(0.050, 0, 0), 0.066, 0.072, 'hull', name, 14)
        fly.drum(vec(0.050, 0, 0), vec(0.074, 0, 0), 0.050, 0.044, 'iron', name, 14)
        fly.drum(vec(0.072, 0, 0), vec(0.080, 0, 0), 0.032, 0.030, 'lens', name, 12)
        fly.box(vec(-0.02, 0, 0.078), (0.060, 0.105, 0.008), 'team', name)
        fly.drum(vec(-0.01, 0, -0.065), vec(-0.01, 0, -0.105), 0.030, 0.038, 'iron', name, 10)
        fly.drum(vec(-0.01, 0, -0.104), vec(-0.01, 0, -0.150), 0.028, 0.004, 'flame', name, 10)
        fly.rail([vec(-0.04, 0.03, 0.08), vec(-0.10, 0.05, 0.22)], 'iron', name, 0.006)
    return [*kit.merged(), *fly.merged()]


GEAR = gear()


def skins():
    return body(hooded(True))


def hack(base, right, drones, sway, flow, slate=None, left=None):
    hands = {'armL': (SLATE + vec(-0.02, 0.02, -0.050), (0.3, -1, 0)) if left is None else left, 'armR': right}
    bones = stand_up(*base, hands)
    bones['slate'] = bones['chest'] @ (np.eye(4) if slate is None else slate)
    for name, m in zip(DRONES, drones):
        bones[name] = m
    return crew_pose(bones, place(GEAR, bones), [cape(bones, sway, flow)])


def hover(a, ahead=0.0, spread=0.52, drop=0.0):
    """The drones float beside the hood, or dart ahead."""
    out = []
    for i, side in enumerate((1, -1)):
        q = a + i * 2.2
        spot = vec(-0.05 + ahead + 0.03 * np.sin(q), side * (spread + 0.03 * np.cos(q)), max(0.10, 1.22 + 0.045 * np.sin(q + 1) - drop))
        out.append(about(vec(0, 0, 0), turn_z(-side * 0.25 * (1 - min(1, ahead))) @ turn_y(0.10 + 0.25 * ahead) @ turn_x(0.10 * np.sin(q) + drop * side * 0.6), spot))
    return out


def tapping(a):
    return vec(0.26 + 0.015 * np.sin(a * 3), -0.05 + 0.05 * np.sin(a * 2), 0.875 + 0.014 * np.abs(np.sin(a * 5))), (0.8, 0.5, -0.4)


def run(t):
    a = TAU * t
    return hack(jogging(t), tapping(a), hover(a), t * 2 % 1, 0.8 + 0.1 * np.sin(2 * a))


def idle(t):
    a = TAU * t
    return hack(standing(t, 0.10, 0.2), tapping(a), hover(a), t, 0.10 + 0.06 * np.sin(a))


def attack(t):
    """Throws an arm out; the drones rush ahead and spit."""
    throw = float(track(t, (0, 0), (0.18, -0.15), (0.36, 1), (0.66, 0.9), (1, 0)))
    f = max(0.0, throw)
    spot, way = tapping(0.0)
    return hack(braced(0.06, 0.10 + 0.08 * f, 0.10 + 0.20 * f), (spot * (1 - f) + vec(0.42, -0.14, 1.04) * f, (1, 0, 0.1)), hover(TAU * t, 0.62 * throw, 0.52 - 0.22 * f), t, 0.15 + 0.3 * f)


def death(t):
    root, hips, chest, neck, feet, loose = topple(t)
    flung = fall_apart(('armL', 'armR'), loose)
    drop = 1.2 * float(ease((t - 0.30) / 0.35))
    return hack((root, hips, chest, neck, feet), flung['armR'], hover(0.0, 0.0, 0.52 + 0.12 * drop, drop), t, 0.2 + 0.3 * (1 - t), about(SLATE, turn_y(0.7 * loose) @ turn_x(-0.6 * loose), vec(0.10, 0.44, 0.06) * loose), flung['armL'])


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 9, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
