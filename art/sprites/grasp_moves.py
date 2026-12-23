"""The Grasp: a blind blood-bag that lies buried with two long arms out, springs onto a passing back, winds itself round and drinks."""
import numpy as np

import beast as b
from beast import TAU, ease, track
from flesh import Blob, Cone, grow, vec
from rig import Pose, about, move, turn_x, turn_y, turn_z
from skitter import noise, wrinkles

FLESHY = True
STRIDE = 1.00
ARMS = 5
GRAPPLES, HOOKS, TAIL = (0, 1), (2, 3), 4
ANGLES = (0.40, -0.40, 1.62, -1.62, np.pi)
LONG = (1.40, 1.40, 0.70, 0.70, 0.62)
THICK = (0.088, 0.088, 0.062, 0.062, 0.070)
MUSCLE = vec(0.36, 0.13, 0.105)
BLOOD, MEMBRANE, VEIN = vec(0.20, 0.012, 0.014), vec(0.47, 0.20, 0.155), vec(0.085, 0.006, 0.020)
LINKS = 26
NECK = vec(0.06, 0, 0.26)
WAIST = 0.225


def paint(skin):
    """Swarm hide, but the bag is full of blood: dark where it is deep, stretched and pale over the swellings."""
    color, gloss, team, glow = b.paint(skin)
    sac = skin.shares.get('sac')
    if sac is None:
        return color, gloss, team, glow
    p = skin.points
    thin = np.clip(0.35 + 0.8 * noise.layers(p + 3.1, 6, 3), 0, 1)
    vein = np.clip(1 - np.abs(noise.layers(p * vec(0.7, 1, 1) + 6.3, 7, 2)) * 8, 0, 1)
    skin_color = BLOOD * (1 - thin)[:, None] + MEMBRANE * thin[:, None]
    skin_color = skin_color * (1 - vein)[:, None] + VEIN * vein[:, None]
    skin_color = skin_color * np.clip(0.40 + skin.cavity * 0.70, 0, 1)[:, None]
    share = np.clip(sac * 1.4 - 0.2, 0, 1)[:, None]
    return np.clip(color * (1 - share) + skin_color * share, 0, 1), gloss * (1 - 0.35 * share[:, 0]), team, (glow * 0.25).astype(np.float32)


def build():
    """Ringed like a leech and swollen like a tick; the rasping mouth sits low at the front, between the arms."""
    down = vec(0.84, 0, -0.54)
    lips, hole, gut = b.throat(vec(0.235, 0, 0.225), down, 0.092, 'collar', 1.3)
    rings = [(-0.02, 0.330, 0.190), (-0.15, 0.365, 0.235), (-0.30, 0.375, 0.255), (-0.45, 0.345, 0.225), (-0.57, 0.290, 0.160)]
    bag = [Blob(vec(x, 0, z), vec(0.125, r * 1.04, r * 0.92), 'bag', 'sac', 0.035) for x, z, r in rings]
    bag += [Blob(vec(x, side * r * 0.62, z + 0.05), vec(0.088, 0.082, 0.080), 'bag', 'sac', 0.022) for (x, z, r), side in zip(rings[1:4] * 2, (1, -1, 1, -1, 1, -1))]
    collar = [Blob(NECK, vec(0.170, 0.175, 0.125), 'collar', 'flesh', 0.04), Blob(vec(0.17, 0, 0.245), vec(0.105, 0.120, 0.100), 'collar', 'sinew', 0.04), *lips]
    back = []
    for i, (x, z, high) in enumerate(((0.12, 0.350, 0.09), (0.0, 0.480, 0.15), (-0.13, 0.565, 0.19), (-0.27, 0.590, 0.19), (-0.41, 0.540, 0.15))):
        bone = 'collar' if i < 2 else 'bag'
        back.append(Cone(vec(x, 0, z - 0.02), vec(x - 0.10, 0, z + high), 0.042, 0.004, bone, 'crest', 0.012))
        for side in (-1, 1):
            back.append(Blob(vec(x, side * 0.085, z - 0.030), vec(0.082, 0.066, 0.024), bone, 'plate', 0.008, (turn_x(-side * 0.60) @ turn_y(0.16 * (i - 2))).astype(np.float32)))
    fangs = [Cone(vec(0.17, side * 0.105, 0.29), vec(0.37, side * 0.075, 0.13), 0.030, 0.003, 'collar', 'claw', 0.008) for side in (-1, 1)]
    return [grow([*bag, *collar, *back, *fangs], [hole], step=0.0094, wrinkle=lambda p: wrinkles(p) * 0.7), grow(gut, step=0.012), grow(b.maw(vec(0.230, 0, 0.230), down, 0.090, 'collar', 0.095, 2, 11), step=0.0055)]


def host():
    """Someone standing where the victim stands, so that the arms really go round them."""
    legs = [Cone(vec(0, side * 0.10, 0.02), vec(0, side * 0.09, 0.58), 0.070, 0.095, 'host', 'flesh', 0.02) for side in (-1, 1)]
    return grow([*legs, Cone(vec(0, 0, 0.58), vec(0, 0, 0.92), 0.135, 0.165, 'host', 'flesh', 0.03), Cone(vec(0, -0.15, 0.93), vec(0, 0.15, 0.93), 0.085, 0.085, 'host', 'flesh', 0.03), Blob(vec(0, 0, 1.12), vec(0.115, 0.105, 0.130), 'host', 'flesh', 0.02)], step=0.02)


def sand():
    return grow([Blob(vec(0, 0, -0.03), vec(1.35, 1.35, 0.03), 'sand', 'flesh', 0.0)], step=0.02)


def arm(k, curve):
    """One boneless arm with an iron hook. Only the two long ones carry the owner's colour."""
    pieces = [b.tentacle(curve, THICK[k], 0.26, MUSCLE, stripe=k in GRAPPLES, claw=0.10, sides=10)]
    tip = curve[-1]
    way = curve[-1] - curve[-3]
    way = way / (np.linalg.norm(way) + 1e-6)
    big = 1.35 if k in GRAPPLES else 0.9
    bent = tip + np.array([way * -0.02, way * 0.055 + vec(0, 0, 0.012), way * 0.105 - vec(0, 0, 0.010), way * 0.125 - vec(0, 0, 0.055)]) * big
    pieces.append(b.tentacle(bent, 0.030 * big, 0.05, vec(0.10, 0.075, 0.06), claw=0.9, sides=7))
    return pieces


def bezier(points, floor=0.022, links=LINKS):
    s = np.linspace(0, 1, links)[:, None]
    now = [np.broadcast_to(np.asarray(p, dtype=float), (links, 3)) for p in points]
    while len(now) > 1:
        now = [p * (1 - s) + q * s for p, q in zip(now, now[1:])]
    curve = now[0].copy()
    curve[:, 2] = np.maximum(curve[:, 2], floor)
    return curve


def outward(k, lean=0.0):
    a = ANGLES[k] + lean
    return vec(np.cos(a), np.sin(a), 0)


def root_of(body, k):
    return move(body, NECK + outward(k) * vec(0.13, 0.15, 0) - vec(0, 0, 0.04))


def planted(body, k, foot, high):
    start = root_of(body, k)
    out = np.asarray(foot, dtype=float) - start
    return arm(k, bezier((start, start + out * 0.30 + vec(0, 0, high), start + out * 0.85 + vec(0, 0, high * 0.70), foot)))


def dragged(body, sway):
    start = root_of(body, TAIL) - vec(0.42, 0, 0)
    return arm(TAIL, bezier((start, start + vec(-0.24, 0.10 * sway, -0.10), start + vec(-0.40, -0.18 * sway, -0.24), start + vec(-0.62, 0.20 * sway, -0.24))))


def hold(bag, collar, arms):
    pose = Pose({'bag': collar @ bag, 'collar': collar})
    pose.whips = [piece for group in arms for piece in group]
    return pose


def swollen(size, tilt=0.0, turn=0.0):
    return b.swell(vec(-0.02, 0, 0.30), size, turn_z(turn) @ turn_y(tilt))


def run(t):
    """Hauls its own weight hand over hand; the bag slops along behind."""
    a = TAU * t
    pull = np.sin(2 * a)
    body = about(NECK, turn_z(0.15 * np.sin(a)) @ turn_y(-0.10 + 0.09 * pull), (0.05 * pull, 0.03 * np.sin(a), -0.035 + 0.030 * np.cos(2 * a)))
    arms = []
    for k in (*GRAPPLES, *HOOKS):
        far, back, high = (1.02, 0.40, 0.30) if k in GRAPPLES else (0.56, 0.0, 0.30)
        u = (t + (0.5 if k in (1, 2) else 0.0)) % 1
        q = float(ease((u - 0.60) / 0.40))
        along = 0.27 - 0.54 * u / 0.60 if u < 0.60 else -0.27 + 0.54 * q
        up = np.sin(np.pi * q) if u >= 0.60 else 0.0
        foot = outward(k) * far + vec(along - back * 0.25, 0, 0.03 + (0.34 if k in GRAPPLES else 0.18) * up)
        arms.append(planted(body, k, foot, high + 0.20 * up))
    arms.append(dragged(body, np.sin(a - 1.2)))
    return hold(swollen((1 + 0.07 * pull, 1 - 0.03 * pull, 1 - 0.06 * pull), 0.07 * np.sin(2 * a + 1.4), -0.20 * np.sin(a - 0.7)), body, arms)


def idle(t):
    """Dug in to the crest. Only the two long arms lie out on the sand, tips lifted, waiting to be stepped over."""
    a = TAU * t
    body = about(NECK, turn_y(0.06), (0, 0, -0.40 + 0.016 * np.sin(a)))
    arms = []
    for k in GRAPPLES:
        side = 1 if k == 0 else -1
        start, feel = root_of(body, k), 0.07 * np.sin(a + k * 2.1)
        arms.append(arm(k, bezier((start, start + vec(0.30, side * 0.30, 0.30), start + vec(0.75, side * (0.62 + feel), 0.14), start + vec(1.02, side * (0.10 + feel), 0.20), start + vec(1.02 + feel, side * (0.22 - feel), 0.62 + feel)), floor=-0.5)))
    for k in HOOKS:
        start, out = root_of(body, k), outward(k)
        arms.append(arm(k, bezier((start, start + out * 0.26 + vec(0, 0, 0.12), start + out * 0.42 + vec(0.10, 0, 0.24), start + out * 0.36 + vec(0.34, 0, 0.02)), floor=-0.5)))
    arms.append(arm(TAIL, bezier((root_of(body, TAIL), root_of(body, TAIL) - vec(0.3, 0, 0.1), root_of(body, TAIL) - vec(0.5, 0, 0.1)), floor=-0.5)))
    return hold(swollen(1 + 0.035 * np.sin(a)), body, arms)


def attack(t):
    """In the air: rears to show the mouth, both long arms thrown forward, then they snap shut."""
    wide = float(track(t, (0, 0.30), (0.22, 1.0), (0.55, 0.9), (0.85, 0.0), (1, 0.0)))
    pitch = float(track(t, (0, 0.05), (0.22, -0.62), (0.60, -0.90), (1, -0.70)))
    lift = float(track(t, (0, -0.10), (0.22, 0.14), (0.7, 0.24), (1, 0.18)))
    body = about(NECK, turn_y(pitch), (0.05 + 0.12 * t, 0, lift))
    arms = []
    for k in GRAPPLES:
        side = 1 if k == 0 else -1
        start = root_of(body, k)
        arms.append(arm(k, bezier((start, start + vec(0.30, side * (0.30 + 0.35 * wide), 0.30 * wide), start + vec(0.85, side * (0.42 + 0.62 * wide), 0.22 + 0.30 * wide), start + vec(0.80 + 0.45 * wide, side * (0.70 * wide - 0.18), 0.02 + 0.42 * wide)))))
    for k in HOOKS:
        side = 1 if k == HOOKS[0] else -1
        start = root_of(body, k)
        arms.append(arm(k, bezier((start, start + vec(0.05, side * 0.34, -0.02), start + vec(0.34, side * (0.44 * wide + 0.12), -0.16), start + vec(0.50, side * (0.34 * wide - 0.06), -0.12)))))
    start = root_of(body, TAIL) - vec(0.30, 0, 0.18)
    arms.append(arm(TAIL, bezier((start, start + vec(-0.22, 0, -0.10), start + vec(-0.38, 0.12, -0.02), start + vec(-0.52, -0.05, 0.10 * wide)))))
    return hold(swollen((1.08, 0.95, 0.95), 0.18 * wide), body, arms)


def round_host(k, a, squeeze):
    """(side, turns, start height, end height): the long arms cross the chest, the hooks lock round the thighs."""
    side, wraps, high, low = {0: (1, 1.45, 0.74, 0.60), 1: (-1, 1.30, 0.64, 0.82), 2: (1, 0.95, 0.42, 0.30), 3: (-1, 0.95, 0.38, 0.22)}[k]
    s = np.linspace(0, 1, LINKS)
    turn = np.pi - side * (0.30 + s * wraps * np.pi)
    wide = (WAIST + 0.03 * (1 - s) + (0.02 if k in GRAPPLES else -0.01)) * squeeze
    return np.stack([np.cos(turn) * wide * 0.92, np.sin(turn) * wide, high + (low - high) * s + 0.012 * np.sin(s * 9 + a)], axis=-1)


def cling(t):
    """On someone's back: arms round their chest and thighs, mouth at the shoulder blades, the bag filling with every gulp."""
    a = TAU * t
    gulp = max(0.0, float(np.sin(a))) ** 2
    squeeze = 1 - 0.06 * max(0.0, np.sin(a + 0.8))
    body = about(NECK, turn_z(0.05 * np.sin(a)) @ turn_y(-0.98 + 0.06 * np.sin(a)), (-0.40, 0, 0.44 + 0.02 * np.sin(a)))
    s = np.linspace(0, 1, LINKS)
    blend = np.asarray(ease(s / 0.26))[:, None]
    arms = []
    for k in (*GRAPPLES, *HOOKS):
        start, ring = root_of(body, k), round_host(k, a, squeeze)
        arms.append(arm(k, (start + (ring[7] - start) * np.minimum(s[:, None] * 3.6, 1)) * (1 - blend) + ring * blend))
    swing = 0.10 * np.sin(a)
    start = vec(-0.36, 0, 0.26)
    arms.append(arm(TAIL, bezier((start, start + vec(-0.14, swing, -0.10), start + vec(-0.06, -swing, -0.22), start + vec(-0.26, swing * 1.6, -0.23)))))
    full = 1.0 + 0.10 * gulp
    return hold(swollen((1.02 * full, 1.06 * full + 0.03 * gulp, 1.06 * full), 0.10), body, arms)


def death(t):
    """Knocked over on its side; the arms draw in and the bag empties itself."""
    curl = float(ease(t / 0.7))
    flat = float(ease((t - 0.25) / 0.6))
    flail = 0.24 * (1 - float(ease((t - 0.35) / 0.4)))
    body = about(NECK, turn_z(0.5 * t) @ turn_x(1.15 * curl), (-0.05 * curl, 0.08 * curl, -0.09 * curl))
    arms = []
    for k in range(ARMS):
        start, out = root_of(body, k), outward(k, 0.5 * t)
        if k == TAIL:
            start = move(body, vec(-0.52, 0, 0.24))
        side = vec(-out[1], out[0], 0)
        whip = flail * np.sin(TAU * 2 * t + k * 1.9)
        far = LONG[k] * (0.70 - 0.26 * curl)
        arms.append(arm(k, bezier((start, start + out * far * 0.6 + vec(0, 0, 0.26 * (1 - curl) + abs(whip)), start + out * far + side * 0.42 * curl + vec(0, 0, 0.12 + whip), start + out * far * (1 - 0.75 * curl) + side * 0.46 * curl + vec(0, 0, 0.05), start + out * far * (1 - 0.95 * curl) + side * 0.12 * curl + vec(0, 0, 0.02 + abs(whip) * 0.5)))))
    return hold(swollen((1 + 0.16 * flat, 1 - 0.38 * flat, 1 + 0.10 * flat)), body, arms)


CLIPS = {'run': (run, 10, True), 'idle': (idle, 6, True), 'attack': (attack, 9, False), 'cling': (cling, 8, True), 'death': (death, 9, False)}
COVERS = {'cling': host, 'idle': sand}
SUNK = ('idle',)
skins = build


def soft(pose):
    return pose.whips
