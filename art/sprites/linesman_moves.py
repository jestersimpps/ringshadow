"""How the Linesman moves: jog, stand ready, brace and fire, fall."""
import numpy as np

from flesh import unit, vec
from linesman import ELBOWS, FEET, FORE, GUN_Y, GUN_Z, HANDS, HIPS, KNEES, SHIN, SHOULDERS, THIGH, UPPER, build, noise, paint
from rig import Pose, about, carry, move, strut, turn_x, turn_y, turn_z
from skitter_moves import ease, track
from soft import look, tube, tube_quads

STRIDE = 1.16
GROUNDED = 0.40
TAU = np.pi * 2
WAIST = vec(0, 0, 0.64)
NECK = vec(-0.01, 0, 1.0)
GRIP = vec(0.06, GUN_Y, GUN_Z)
AHEAD, UP = vec(1, 0, 0), vec(0, 0, 1)
MAST = vec(-0.20, 0.085, 1.08)
ACROSS, DOWN = 61, 15


def skeleton(root, hips, chest, head, gun, feet, sway, flow, slack=0.0):
    pelvis = root @ hips
    torso = pelvis @ chest
    bones = {'pelvis': pelvis, 'chest': torso, 'head': torso @ head, 'gun': torso @ gun}
    ahead = root[:3, :3] @ AHEAD
    for name, hip in HIPS.items():
        foot, pitch = feet[name]
        spot = move(root, foot)
        toes = root[:3, :3] @ (turn_y(pitch) @ AHEAD)
        rest = strut(hip, FEET[name], THIGH, SHIN, KNEES, AHEAD)
        now = strut(move(pelvis, hip), spot, THIGH, SHIN, unit(ahead + 0.05 * UP), toes)
        for i, m in enumerate(carry(now, rest)):
            bones[f'{name}.{i}'] = m
    for name, shoulder in SHOULDERS.items():
        hand = move(torso @ gun, HANDS[name])
        if slack:
            flung = move(torso, vec(0.10, 0.62 * np.sign(shoulder[1]), 1.02))
            hand = hand * (1 - slack) + flung * slack
        rest = strut(shoulder, HANDS[name], UPPER, FORE, ELBOWS[name], AHEAD)
        now = strut(move(torso, shoulder), hand, UPPER, FORE, torso[:3, :3] @ ELBOWS[name], (torso @ gun)[:3, :3] @ AHEAD)
        for i, m in enumerate(carry(now, rest)):
            bones[f'{name}.{i}'] = m
    pose = Pose(bones)
    pose.whips = [mast(torso, sway)]
    pose.cloak = cloak(torso, sway, flow)
    return pose


def mast(torso, sway):
    a = TAU * sway
    points = [MAST]
    for k in range(1, 10):
        s = k / 9
        lean = s * 2.5
        way = vec(-np.cos(lean) * 0.18 - np.sin(lean) * 0.75, 0.10 + 0.10 * np.sin(a) * s, np.cos(lean) + 0.05 * np.cos(a) * s)
        points.append(points[-1] + unit(way) * 0.066)
    return np.array([move(torso, p) for p in points])


def cloak(torso, sway, flow):
    u = np.linspace(-1, 1, ACROSS)[:, None]
    v = np.linspace(0, 1, DOWN)[None, :]
    turn = np.pi + u * 1.75
    wave = np.sin(u * 5.5 + v * 3.2 - TAU * sway) * v
    wide = 0.165 + 0.185 * v ** 0.8 + 0.030 * wave + 0.022 * np.cos(u * 17 + v * 1.5) * v
    drop = 0.66 * v * (1 - 0.30 * flow * v) * RAGGED
    x = np.cos(turn) * wide - 0.02 - 0.36 * flow * v ** 1.6
    y = np.sin(turn) * wide * 1.12 + 0.04 * v * np.sin(TAU * sway + 1)
    z = np.broadcast_to(0.965 - drop, x.shape) + 0.045 * wave * flow
    return move(torso, np.stack([x, y, z], axis=-1).reshape(-1, 3))


def ragged():
    rng = np.random.default_rng(8)
    peaks = np.interp(np.linspace(0, 1, ACROSS), np.linspace(0, 1, 23), np.where(np.arange(23) % 2, rng.uniform(0.62, 0.86, 23), rng.uniform(0.92, 1.12, 23)))
    return peaks[:, None]


RAGGED = ragged()


def footing(name, lean=0.0):
    return FEET[name].astype(float) + vec(lean, 0, 0)


def ready(pitch, yaw, back=0.0, drop=0.0):
    return about(GRIP, turn_z(yaw) @ turn_y(pitch), (-back, 0, -drop))


def strides(t, stride=STRIDE, grounded=GROUNDED, high=0.27, apart=0.085):
    half = stride * grounded / 2
    feet = {}
    for name, beat in (('legL', 0.0), ('legR', 0.5)):
        k = (t - beat) % 1
        home = vec(0.0, np.sign(HIPS[name][1]) * apart, 0.075).astype(float)
        if k < grounded:
            home[0] = half - stride * k
            feet[name] = (home, 0.55 * float(ease((k / grounded - 0.55) / 0.45)))
            continue
        q = (k - grounded) / (1 - grounded)
        home[0] = -half + 2 * half * float(ease(q))
        home[2] += high * np.sin(np.pi * q ** 0.8) ** 1.2
        feet[name] = (home, float(track(q, (0, 0.55), (0.35, 0.95), (0.8, -0.35), (1, -0.15))))
    return feet


def run(t):
    a = TAU * t
    feet = strides(t)
    hips = about(vec(0, 0, 0.57), turn_z(-0.16 * np.sin(a + 0.4)) @ turn_x(0.05 * np.sin(a)), (0.02, 0, -0.045 + 0.035 * np.cos(2 * a - 1.4)))
    chest = about(WAIST, turn_z(0.26 * np.sin(a + 0.4)) @ turn_y(0.27))
    return skeleton(np.eye(4), hips, chest, about(NECK, turn_z(-0.10 * np.sin(a + 0.4)) @ turn_y(-0.20)), ready(0.20, 0.62, 0.02, 0.05 - 0.02 * np.cos(2 * a)), feet, t * 2 % 1, 0.8 + 0.1 * np.sin(2 * a))


def idle(t):
    a = TAU * t
    hips = about(vec(0, 0, 0.57), turn_z(0.0), (0, 0.012 * np.sin(a), -0.022 + 0.006 * np.sin(a)))
    chest = about(WAIST, turn_y(0.07 + 0.018 * np.sin(a)))
    feet = {'legL': (footing('legL', 0.03), 0.0), 'legR': (footing('legR', -0.05), 0.0)}
    return skeleton(np.eye(4), hips, chest, about(NECK, turn_z(0.32 * np.sin(a))), ready(0.36, 0.42, 0.02, 0.05 - 0.008 * np.sin(a)), feet, t, 0.10 + 0.06 * np.sin(a))


def attack(t):
    kick = float(track(t, (0, 0.0), (0.14, 1.0), (0.45, 0.25), (0.75, 0.0), (1, 0.0)))
    hips = about(vec(0, 0, 0.57), turn_z(-0.12), (-0.012 * kick, 0, -0.075))
    chest = about(WAIST, turn_z(0.12) @ turn_y(0.13 - 0.13 * kick))
    feet = {'legL': (vec(0.20, 0.13, 0.075), 0.0), 'legR': (vec(-0.21, -0.15, 0.075), 0.12)}
    return skeleton(np.eye(4), hips, chest, about(NECK, turn_x(-0.12) @ turn_y(0.02)), ready(-0.13 - 0.03 * kick, 0.0, 0.085 * kick, -0.02), feet, 0.2 + 0.35 * t, 0.12 + 0.25 * kick)


def bash(t):
    """Too close to aim: cocks the rifle back and drives the stock into whoever is there."""
    cock = float(track(t, (0, 0.2), (0.24, 1.0), (0.44, 0.0), (1, 0.0)))
    hit = float(track(t, (0, 0.0), (0.26, 0.0), (0.44, 1.0), (0.60, 0.9), (1, 0.0)))
    hips = about(vec(0, 0, 0.57), turn_z(-0.40 * cock + 0.45 * hit), (0.13 * hit - 0.06 * cock, 0, -0.07 - 0.03 * hit))
    chest = about(WAIST, turn_z(-0.50 * cock + 0.60 * hit) @ turn_y(0.05 - 0.14 * cock + 0.34 * hit))
    feet = {'legL': (vec(0.10 + 0.20 * hit, 0.13, 0.075), 0.0), 'legR': (vec(-0.21, -0.14, 0.075), 0.45 * hit)}
    return skeleton(np.eye(4), hips, chest, about(NECK, turn_z(0.40 * cock - 0.45 * hit)), ready(-0.13 - 1.00 * cock - 1.65 * hit, 0.0, 0.09 * cock - 0.20 * hit, -0.08 * cock - 0.10 * hit), feet, 0.3 + 0.5 * t, 0.15 + 0.45 * hit)


def topple(t):
    fall = float(track(t, (0, 0), (0.18, 0.16), (0.62, 1.50), (0.74, 1.40), (0.86, 1.52), (1, 1.50)))
    lift = float(track(t, (0, 0), (0.4, 0.0), (0.62, 0.24), (0.74, 0.29), (0.86, 0.25), (1, 0.25)))
    root = about(vec(-0.10, 0, 0.03), turn_z(0.18 * float(ease(t))) @ turn_y(-fall), (float(track(t, (0, 0), (0.6, 0.18), (1, 0.18))), 0, lift))
    hips = about(vec(0, 0, 0.57), turn_y(float(track(t, (0, 0), (0.2, -0.25), (1, 0.08)))))
    chest = about(WAIST, turn_z(0.25 * t) @ turn_y(float(track(t, (0, 0), (0.15, -0.35), (0.6, 0.18), (1, -0.04)))))
    loose = float(ease((t - 0.12) / 0.5))
    feet = {'legL': (footing('legL') * (1 - loose) + vec(0.23, 0.17, 0.20) * loose, 0.2 * loose), 'legR': (footing('legR') * (1 - loose) + vec(0.02, -0.21, 0.09) * loose, 0.5 * loose)}
    return root, hips, chest, about(NECK, turn_x(0.4 * loose) @ turn_y(-0.25 * loose)), feet, loose


def death(t):
    root, hips, chest, neck, feet, loose = topple(t)
    gun = ready(-0.2 - 1.25 * loose, -0.9 * loose, 0.0, 0.0) @ about(vec(0, 0, 0), np.eye(3), (0.0, -0.22 * loose, 0))
    return skeleton(root, hips, chest, neck, gun, feet, t, 0.2 + 0.3 * (1 - t), loose)


CLIPS = {'run': (run, 14, True), 'idle': (idle, 8, True), 'attack': (attack, 8, False), 'special': (bash, 8, False), 'death': (death, 11, False)}


def skins():
    return build()


def sheet_quads():
    return np.array([[i * DOWN + j, (i + 1) * DOWN + j, (i + 1) * DOWN + j + 1, i * DOWN + j + 1] for i in range(ACROSS - 1) for j in range(DOWN - 1)])


CLOTH = sheet_quads()


def drape():
    v = np.tile(np.linspace(0, 1, DOWN), ACROSS)
    u = np.repeat(np.linspace(-1, 1, ACROSS), DOWN)
    stain = noise.layers(np.stack([u, v, u * 0], axis=-1).astype(np.float32), 5, 3)
    tint = vec(0.37, 0.265, 0.165) * (1 - 0.50 * v + 0.26 * stain)[:, None] * (0.76 + 0.24 * np.cos(u * 17 + v * 1.5))[:, None]
    band = ((v > 0.56) & (v < 0.74)).astype(np.float32)
    return look(np.clip(tint * (1 - band[:, None]) + band[:, None] * (0.40 + 0.18 * np.cos(u * 17 + v * 1.5))[:, None], 0, 1), 0.9, band * 0.95)


DRAPE = drape()


def lamp(curve):
    top = curve[-1]
    rings = [(0.0, 0.008), (0.045, 0.010), (0.050, 0.050), (0.068, 0.054), (0.072, 0.038), (0.150, 0.040), (0.154, 0.054), (0.172, 0.046), (0.185, 0.006)]
    points = tube(np.array([top - vec(0, 0, d) for d, _ in rings]), np.array([r for _, r in rings]), 10)
    glass = np.repeat([0, 0, 0, 0, 1, 1, 0, 0, 0], 10).astype(np.float32)
    tint = glass[:, None] * vec(0.16, 0.80, 0.95) + (1 - glass[:, None]) * vec(0.13, 0.07, 0.04)
    return points, tube_quads(len(rings), 10), look(tint, 0.35, 0.0, glass)


def soft(pose):
    curve = pose.whips[0]
    pole = np.repeat(np.linspace(0, 1, len(curve)), 7)[:, None]
    return [(tube(curve, 0.017), tube_quads(len(curve)), look(np.broadcast_to(vec(0.16, 0.085, 0.05), (len(pole), 3)), 0.45)), lamp(curve), (pose.cloak, CLOTH, DRAPE)]
