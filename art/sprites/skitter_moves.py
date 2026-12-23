"""How the Skitter moves. Every clip maps a moment (0 to 1) to a full skeleton pose."""
import numpy as np

from flesh import unit, vec
from rig import Limb, Pose, about, move, swing, turn_x, turn_y, turn_z
from skitter import ANKLE, HINGE, LEGS, PAINT, build, paint
from soft import look, tube, tube_quads

FLESHY = True
STRIDE = 1.32
GROUNDED = 0.40
TAU = np.pi * 2
CHEST = vec(-0.05, 0, 0.44)
WAIST = vec(-0.17, 0, 0.44)
UP = vec(0, 0, 1)
BEAT = {'front': 0.0, 'midR': 0.20, 'midL': 0.40, 'rearL': 0.62, 'rearR': 0.76}
REAR = ('rearL', 'rearR')
WHIPS = [(0.60, 0.20, 0.62), (0.25, 0.75, 0.50), (-0.25, -0.70, 0.54), (-0.55, -0.15, 0.70), (0.05, 0.05, 0.44)]
LINKS = 15
LIMBS = {name: Limb(hip, foot, upper, lower, ANKLE) for name, (hip, foot, upper, lower, _) in LEGS.items()}


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def track(t, *keys):
    times = [k[0] for k in keys]
    i = int(np.clip(np.searchsorted(times, t, side='right') - 1, 0, len(keys) - 2))
    (t0, a), (t1, b) = keys[i], keys[i + 1]
    k = ease((t - t0) / (t1 - t0))
    return np.asarray(a, dtype=float) * (1 - k) + np.asarray(b, dtype=float) * k


def skeleton(chest, flex, jaw, feet, whips, curl=0.0):
    hind = chest @ about(WAIST, turn_y(flex))
    bones = {'chest': chest, 'hind': hind}
    hinge = unit(HINGE[1] - HINGE[0])
    for name, side in (('ribL', 1), ('ribR', -1)):
        bones[name] = chest @ about(HINGE[0], swing(hinge, side * jaw))
    for name, limb in LIMBS.items():
        root = hind if name in REAR else chest
        up = unit(root[:3, :3] @ UP * curl + UP * (1 - curl) + 1e-4)
        hip = move(root, limb.hip)
        foot, pitch = feet[name]
        way = root[:3, :3] @ limb.rest_way()
        flat = unit(way - up * (way @ up))
        toes = swing(np.cross(up, flat), -pitch) @ flat
        for part, m in zip(('upper', 'lower', 'foot'), limb.pose(hip, foot, toes, up)):
            bones[f'{name}.{part}'] = m
    return Pose(bones, whips)


def lash(chest, beat, stream, reach=1.0, limp=0.0):
    curves = []
    for i, (back, side, long) in enumerate(WHIPS):
        spot = move(chest, vec(0.15, side * 0.10, 0.63))
        way = unit(chest[:3, :3] @ vec(0.35 - back * 0.5, side * 0.8, 1.0))
        points = [spot]
        for k in range(1, LINKS):
            s = k / (LINKS - 1)
            phase = TAU * beat - s * 4.6 + i * 1.9
            sway = vec(np.cos(phase * 1.0 + 1) * 0.35, np.sin(phase) * 0.75, np.cos(phase) * 0.35) * (0.25 + s)
            droop = vec(0, 0, -1) * (s * (0.75 + 1.4 * limp))
            wind = vec(-1, 0, 0) * stream * s * 1.5
            step = unit(way * (1.15 - 0.6 * s) + sway * (1 - limp * 0.8) + droop + wind)
            nxt = points[-1] + step * long * reach / (LINKS - 1)
            nxt[2] = max(nxt[2], 0.02)
            points.append(nxt)
        curves.append(np.array(points))
    return curves


def stand(name):
    return LEGS[name][1].astype(float).copy()


def run(t):
    a = TAU * t
    chest = about(CHEST, turn_z(0.05 * np.sin(a + 0.8)) @ turn_y(-0.02 + 0.15 * np.sin(a + 0.5)) @ turn_x(0.09 * np.sin(a + 2.0)), (0.03 * np.cos(a), 0.012 * np.sin(a), -0.035 + 0.048 * np.sin(a + 2.3)))
    feet = {}
    half = STRIDE * GROUNDED / 2
    for name, beat in BEAT.items():
        u = (t - beat) % 1
        home = stand(name)
        home[0] += {'front': 0.02, 'midL': 0.03, 'midR': 0.03}.get(name, 0.05)
        home[1] *= 0.92
        if u < GROUNDED:
            home[0] += half - STRIDE * u
            feet[name] = (home, 0.42 * ease((u / GROUNDED - 0.7) / 0.3))
            continue
        k = (u - GROUNDED) / (1 - GROUNDED)
        home[0] += -half + 2 * half * (ease(k) * 0.75 + k * 0.25) + 0.10 * np.sin(np.pi * k) ** 2
        home[1] *= 1 + 0.10 * np.sin(np.pi * k)
        home[2] = (0.27 if name == 'front' else 0.19) * np.sin(np.pi * k ** 0.85) ** 1.15
        feet[name] = (home, track(k, (0, 0.42), (0.3, 0.95), (0.8, -0.35), (1, 0.0)))
    return skeleton(chest, 0.20 * np.sin(a + 2.7), 0.10 + 0.13 * np.sin(a + 1.0), feet, lash(chest, t, 0.85))


def idle(t):
    a = TAU * t
    chest = about(CHEST, turn_z(0.035 * np.sin(a)) @ turn_y(0.03 * np.sin(a + 1.2)), (0.012 * np.sin(a), 0.014 * np.cos(a), -0.012 + 0.016 * np.sin(a)))
    feet = {name: (stand(name), 0.0) for name in LEGS}
    tap = np.sin(np.pi * np.clip((t - 0.55) / 0.3, 0, 1))
    feet['front'] = (stand('front') + vec(0.03 * tap, 0.02 * tap, 0.085 * tap), 0.35 * tap)
    return skeleton(chest, 0.03 * np.sin(a + 0.6), 0.09 + 0.13 * np.sin(a - 0.4), feet, lash(chest, t, 0.0))


def attack(t):
    shift = track(t, (0, (-0.03, 0, 0.0)), (0.08, (-0.07, 0, 0.05)), (0.20, (0.27, 0, 0.08)), (0.42, (0.24, 0, -0.09)), (0.68, (0.10, 0, -0.03)), (1, (0, 0, 0)))
    nose = track(t, (0, 0.05), (0.08, 0.40), (0.20, 0.06), (0.32, -0.30), (0.52, -0.18), (0.75, 0.10), (1, 0))
    shake = 0.26 * np.sin(TAU * 3 * (t - 0.24)) * ease((t - 0.22) / 0.08) * (1 - ease((t - 0.5) / 0.2))
    jaw = track(t, (0, 0.30), (0.10, 0.78), (0.17, 0.62), (0.25, -0.13), (0.55, -0.08), (0.72, 0.28), (1, 0.09))
    chest = about(CHEST, turn_z(shake) @ turn_y(-nose) @ turn_x(shake * 0.9), shift)
    feet = {name: (stand(name), 0.0) for name in LEGS}
    feet['front'] = (track(t, (0, (0.62, 0, 0.18)), (0.09, (0.70, 0.02, 0.66)), (0.22, (0.99, 0.0, 0.10)), (0.40, (0.84, 0, 0.0)), (0.60, (0.72, 0, 0.0)), (0.80, (0.70, 0, 0.10)), (1, tuple(stand('front')))), float(track(t, (0, 0.2), (0.09, -0.9), (0.22, 0.75), (0.45, 0.35), (1, 0))))
    for name, side in (('midL', 1), ('midR', -1)):
        home = tuple(stand(name))
        feet[name] = (track(t, (0, home), (0.10, (0.40, side * 0.50, 0.30)), (0.24, (0.70, side * 0.21, 0.24)), (0.55, (0.60, side * 0.24, 0.17)), (0.80, (0.34, side * 0.44, 0.12)), (1, home)), float(track(t, (0, 0), (0.10, -0.6), (0.24, 0.6), (0.55, 0.4), (1, 0))))
    return skeleton(chest, float(track(t, (0, 0), (0.08, -0.22), (0.22, 0.20), (0.6, 0.05), (1, 0))), float(jaw), feet, lash(chest, t * 2, float(track(t, (0, 0.2), (0.2, 1.1), (0.45, -0.5), (1, 0)))))


def death(t):
    roll = float(track(t, (0, 0), (0.12, -0.25), (0.50, 1.9), (0.66, 2.75), (0.80, 2.50), (1, 2.62)))
    height = float(track(t, (0, 0), (0.16, 0.16), (0.52, -0.02), (0.66, -0.19), (0.80, -0.14), (1, -0.185)))
    nose = float(track(t, (0, 0), (0.12, 0.45), (0.55, 0.1), (1, -0.10)))
    chest = about(CHEST, turn_z(float(track(t, (0, 0), (1, 0.5)))) @ turn_x(roll) @ turn_y(-nose), (float(track(t, (0, 0), (0.3, -0.12), (1, -0.16))), float(track(t, (0, 0), (1, -0.10))), height))
    flex = float(track(t, (0, 0), (0.2, -0.3), (1, 0.34)))
    hind = chest @ about(WAIST, turn_y(flex))
    curl = float(ease(t / 0.55))
    feet = {}
    for i, name in enumerate(LEGS):
        root = hind if name in REAR else chest
        hip = LEGS[name][0]
        late = float(ease((t - 0.06 * i) / 0.75))
        flail = 0.09 * np.sin(TAU * (t * 2.2 + i * 0.37)) * (1 - ease((t - 0.55) / 0.45))
        tucked = vec(hip[0] + (0.24 if name == 'front' else 0.06) + flail, hip[1] * 1.7 + np.sign(hip[1]) * 0.05, hip[2] - 0.34 + flail)
        spot = stand(name) * (1 - late) + move(root, tucked) * late
        spot[2] = max(spot[2], 0.0)
        feet[name] = (spot, 0.9 * late)
    return skeleton(chest, flex, float(track(t, (0, 0.2), (0.15, 0.85), (0.6, 0.35), (1, 0.62))), feet, lash(chest, t * 0.7, float(1 - t) * 0.5, 1.0, float(ease(t))), curl)


def cling(t):
    """Hangs on a steep wall that rises ahead of it, tearing with the ribs and one claw."""
    a = TAU * t
    wall = about(vec(0, 0, 0), turn_y(-0.92), (0.05, 0, 0.40))
    tug = np.sin(a)
    chest = wall @ about(CHEST, turn_z(0.20 * np.sin(2 * a)) @ turn_y(0.16 + 0.14 * tug) @ turn_x(0.16 * np.sin(2 * a + 0.8)), (0.05 * tug, 0, -0.085 + 0.03 * tug))
    feet = {name: (move(wall, stand(name) * vec(0.92, 0.95, 1)), 0.25) for name in LEGS}
    rip = np.sin(np.pi * np.clip((t - 0.15) / 0.5, 0, 1))
    feet['front'] = (move(wall, stand('front') + vec(0.14 * rip, 0.05 * tug, 0.24 * rip)), float(0.7 * rip))
    return skeleton(chest, 0.12 * np.sin(a + 1.4), float(track(t, (0, 0.62), (0.22, 0.75), (0.36, -0.10), (0.70, -0.04), (1, 0.62))), feet, lash(chest, t, 0.15), 0.9)


CLIPS = {'run': (run, 16, True), 'idle': (idle, 8, True), 'attack': (attack, 12, False), 'cling': (cling, 8, True), 'death': (death, 10, False)}


def waist(skin):
    weights = dict(skin.weights)
    trunk = weights.pop('trunk', None)
    if trunk is not None:
        k = ease((skin.points[:, 0] + 0.30) / 0.26)
        weights['chest'], weights['hind'] = trunk * k, trunk * (1 - k)
    skin.weights = weights
    return skin


def skins():
    return [waist(skin) for skin in build().values()]


def soft(pose):
    s = np.linspace(0, 1, LINKS)
    radius = 0.021 * (1 - s) ** 0.75 + 0.0035 + 0.007 * np.exp(-((s - 0.95) / 0.05) ** 2)
    ringed = np.repeat(s, 7)[:, None]
    tint = PAINT['feeler'] * (1 - ringed * 0.35) * (1 - (np.sin(ringed * 46) > 0.35) * 0.35)
    return [(tube(curve, radius), tube_quads(LINKS), look(tint, 0.24)) for curve in pose.whips]
