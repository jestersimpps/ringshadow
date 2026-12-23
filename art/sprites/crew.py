"""The crew: the Linesman's clothes and boots under other gear, with rigid parts riding on the same bones."""
import numpy as np

from flesh import Blob, Box, Cone, grow, unit, vec
from kit import place
from linesman import ELBOWS, FEET, FORE, HANDS, HIPS, KNEES, SHIN, SHOULDERS, THIGH, UPPER, arm, folds, leg, paint, torso
from linesman_moves import CLOTH, DRAPE, NECK, WAIST, cloak, footing, strides, topple
from rig import Pose, about, bend, carry, frame, move, strut, turn_x, turn_y, turn_z
from skitter_moves import ease, track
from soft import look, tube, tube_quads

TAU = np.pi * 2
AHEAD, UP = vec(1, 0, 0), vec(0, 0, 1)
HIP = vec(0, 0, 0.57)
RIGID = np.array([1.0, 1.0, 1.0])


def goggles(size=0.054, kind='lens'):
    shapes = []
    for side in (-1, 1):
        shapes += [Cone(vec(0.105, side * 0.054, 1.150), vec(0.172, side * 0.060, 1.168), size, size - 0.001, 'head', 'iron', 0.004), Cone(vec(0.170, side * 0.060, 1.168), vec(0.186, side * 0.061, 1.172), size * 0.80, size * 0.74, 'head', kind, 0.001)]
    return shapes


def mask():
    shapes = [Cone(vec(0.12, 0, 1.065), vec(0.205, 0, 1.035), 0.050, 0.040, 'head', 'iron', 0.01), Cone(vec(0.205, 0, 1.035), vec(0.225, 0, 1.028), 0.032, 0.030, 'head', 'soot', 0.002)]
    return shapes + [Cone(vec(0.16, side * 0.035, 1.035), vec(0.175, side * 0.092, 1.005), 0.030, 0.036, 'head', 'rust', 0.004) for side in (-1, 1)]


def hooded(stripe=False):
    """A deep hood over goggles and a mask."""
    cloth = [Blob(vec(-0.045, 0, 1.150), vec(0.165, 0.160, 0.172), 'head', 'rag', 0.04), Cone(vec(-0.08, 0, 1.24), vec(-0.24, 0, 1.15), 0.095, 0.030, 'head', 'rag', 0.05), Cone(vec(0.04, -0.10, 1.27), vec(0.04, 0.10, 1.27), 0.050, 0.050, 'head', 'rag', 0.05)]
    if stripe:
        cloth += [Blob(vec(-0.045, 0, 1.185), vec(0.180, 0.052, 0.165), 'head', 'team', 0.006)]
    return cloth, [Blob(vec(0.055, 0, 1.110), vec(0.105, 0.098, 0.105), 'head', 'leather', 0.01)], [*goggles(), *mask()]


def domed(crest='hull'):
    """A riveted dome with nothing under it but dark."""
    cloth = [Blob(vec(-0.045, 0, 1.125), vec(0.150, 0.150, 0.145), 'head', 'rag', 0.03)]
    metal = [Blob(vec(-0.025, 0, 1.195), vec(0.172, 0.160, 0.142), 'head', crest, 0.006), Box(vec(-0.02, 0, 1.335), vec(0.13, 0.020, 0.020), 'head', 'iron', 0.004, 0.008)]
    metal += [Cone(vec(0.00, side * 0.150, 1.175), vec(0.00, side * 0.192, 1.175), 0.060, 0.054, 'head', 'rust', 0.004) for side in (-1, 1)]
    return cloth, [Blob(vec(0.055, 0, 1.105), vec(0.105, 0.098, 0.105), 'head', 'leather', 0.01)], metal


def body(head, arms=('armL', 'armR'), face=True, more=()):
    """more: extra (cloth, leather, metal) groups."""
    groups = [leg('legL'), leg('legR'), *(arm(name) for name in arms), torso(), head, *more]
    cloth, leather, metal = ([s for g in groups for s in g[i]] for i in range(3))
    holes = [Blob(vec(0.140, 0, 1.105), vec(0.135, 0.118, 0.130), 'head', 'rag', 0.02)] if face else []
    return [grow(cloth, holes, step=0.0100, wrinkle=folds), grow(leather, step=0.0082, wrinkle=lambda p: folds(p) * 0.25), grow(metal, step=0.0066, soften=0.004)]


def stand_up(root, hips, chest, head, feet, hands):
    """hands: arm -> (spot, way the palm points), both seen from the chest."""
    pelvis = root @ hips
    trunk = pelvis @ chest
    bones = {'pelvis': pelvis, 'chest': trunk, 'head': trunk @ head}
    ahead = root[:3, :3] @ AHEAD
    for name, hip in HIPS.items():
        foot, pitch = feet[name]
        now = strut(move(pelvis, hip), move(root, foot), THIGH, SHIN, unit(ahead + 0.05 * UP), root[:3, :3] @ (turn_y(pitch) @ AHEAD))
        for i, m in enumerate(carry(now, strut(hip, FEET[name], THIGH, SHIN, KNEES, AHEAD))):
            bones[f'{name}.{i}'] = m
    for name, shoulder in SHOULDERS.items():
        spot, way = hands.get(name, (HANDS[name], AHEAD))
        now = strut(move(trunk, shoulder), move(trunk, spot), UPPER, FORE, trunk[:3, :3] @ ELBOWS[name], trunk[:3, :3] @ unit(np.asarray(way, dtype=float)))
        for i, m in enumerate(carry(now, strut(shoulder, HANDS[name], UPPER, FORE, ELBOWS[name], AHEAD))):
            bones[f'{name}.{i}'] = m
    return bones


def stretch(start, end, upper, lower, pole):
    """Frames for a jointed machine arm: two links and the thing on its end, x along each."""
    joint, stop, lift = bend(np.asarray(start, dtype=float), np.asarray(end, dtype=float), upper, lower, np.asarray(pole, dtype=float))
    return frame(start, joint - start, lift), frame(joint, stop - joint, lift), stop


def fall_apart(names, hand):
    """Hands thrown wide by a falling body."""
    return {name: (HANDS[name] * (1 - hand) + vec(0.10, 0.62 * np.sign(SHOULDERS[name][1]), 1.02) * hand, AHEAD) for name in names}


def cape(bones, sway, flow, long=1.0):
    points = cloak(bones['chest'], sway, flow)
    if long != 1.0:
        top = np.repeat(points.reshape(61, 15, 3)[:, :1], 15, axis=1).reshape(-1, 3)
        points = top + (points - top) * long
    return points, CLOTH, DRAPE


def hose(points, thick, tint=vec(0.05, 0.035, 0.03), rings=34.0):
    """A ribbed pipe through a few points."""
    points = np.asarray(points, dtype=float)
    at = np.linspace(0, len(points) - 1, 14)
    smooth = np.stack([np.interp(at, np.arange(len(points)), points[:, i]) for i in range(3)], axis=1)
    smooth[1:-1] = (smooth[:-2] + smooth[1:-1] * 2 + smooth[2:]) / 4
    s = np.repeat(np.linspace(0, 1, 14), 7)
    return tube(smooth, thick * (1 + 0.12 * np.sin(np.linspace(0, 1, 14) * rings)), 7), tube_quads(14), look(tint * (1 + 0.5 * np.sin(s * rings * 2))[:, None], 0.5)


def jogging(t, stride=1.16, lean=0.27, bounce=0.035):
    a = TAU * t
    hips = about(HIP, turn_z(-0.16 * np.sin(a + 0.4)) @ turn_x(0.05 * np.sin(a)), (0.02, 0, -0.045 + bounce * np.cos(2 * a - 1.4)))
    chest = about(WAIST, turn_z(0.22 * np.sin(a + 0.4)) @ turn_y(lean))
    return np.eye(4), hips, chest, about(NECK, turn_z(-0.10 * np.sin(a + 0.4)) @ turn_y(-0.74 * lean)), strides(t, stride)


def standing(t, lean=0.07, look_round=0.32):
    a = TAU * t
    hips = about(HIP, turn_z(0.0), (0, 0.012 * np.sin(a), -0.022 + 0.006 * np.sin(a)))
    feet = {'legL': (footing('legL', 0.03), 0.0), 'legR': (footing('legR', -0.05), 0.0)}
    return np.eye(4), hips, about(WAIST, turn_y(lean + 0.018 * np.sin(a))), about(NECK, turn_z(look_round * np.sin(a))), feet


def braced(low=0.075, lean=0.13, twist=0.12, back=0.0):
    feet = {'legL': (vec(0.20, 0.13, 0.075), 0.0), 'legR': (vec(-0.21, -0.15, 0.075), 0.12)}
    return np.eye(4), about(HIP, turn_z(-twist), (-back, 0, -low)), about(WAIST, turn_z(twist) @ turn_y(lean)), about(NECK, turn_y(-0.5 * lean)), feet


def crew_pose(bones, *pieces):
    pose = Pose(bones)
    pose.whips = [p for group in pieces for p in group]
    return pose
