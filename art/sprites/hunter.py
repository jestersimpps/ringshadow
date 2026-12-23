"""The body most hunters share: lean, bird-legged, masked, with plates that hang around it and a mantle of feathers. x is forward, y is left, z is up."""
from dataclasses import dataclass

import numpy as np

from flesh import Blob, Cone, Noise, grow, unit, vec
from gem import CERAMIC, CLAW, DARK, GOLD, JADE, bow, feather, leaf, merge, put, shard
from rig import Pose, about, bend, carry, move, strut, turn_x, turn_y, turn_z
from skitter_moves import ease, track

noise = Noise(31)
TAU = np.pi * 2
AHEAD, UP = vec(1, 0, 0), vec(0, 0, 1)
HIPS = {'legL': vec(0, 0.085, 0.80), 'legR': vec(0, -0.085, 0.80)}
TOES = {'legL': vec(0.10, 0.125, 0.03), 'legR': vec(-0.02, -0.125, 0.03)}
HEEL = vec(-0.12, 0, 0.25)
SHOULDERS = {'armL': vec(-0.01, 0.170, 1.205), 'armR': vec(-0.01, -0.170, 1.205)}
REST = {'armL': vec(0.20, 0.27, 0.86), 'armR': vec(0.20, -0.27, 0.86)}
THIGH, SHIN, UPPER, FORE = 0.35, 0.36, 0.265, 0.265
KNEES = vec(1, 0, 0.15)
ELBOWS = {'armL': vec(-0.7, 0.7, -0.3), 'armR': vec(-0.7, -0.7, -0.3)}
WAIST, NECK, LOIN = vec(0, 0, 0.88), vec(0.01, 0, 1.28), vec(0, 0, 0.80)
STRIDE = 1.46
GROUNDED = 0.36


@dataclass
class Build:
    mantle: int = 16
    plume: float = 0.50
    skirt: int = 6
    hem: float = 0.40
    flare: float = 0.12
    broad: float = 1.0
    crest: float = 1.0
    halo: bool = True


def leg(name):
    hip, toe = HIPS[name], TOES[name]
    knee, ankle, _ = bend(hip, toe + HEEL, THIGH, SHIN, KNEES)
    top, low, foot = f'{name}.0', f'{name}.1', f'{name}.2'
    shapes = [
        Cone(hip, knee, 0.080, 0.050, top, 'suit', 0.03, 0.12), Cone(knee, ankle, 0.050, 0.030, low, 'suit', 0.02, 0.12), Cone(ankle, toe + vec(-0.01, 0, 0.012), 0.032, 0.030, foot, 'suit', 0.02),
        Cone(ankle + vec(-0.012, 0, 0.018), ankle + vec(-0.075, 0, 0.075), 0.024, 0.004, low, 'plate', 0.004),
    ]
    for spread, long in ((-0.55, 0.115), (0.0, 0.145), (0.55, 0.115)):
        way = vec(np.cos(spread), np.sin(spread), 0)
        mid = toe + way * long * 0.6 + vec(0, 0, 0.018)
        shapes += [Cone(toe, mid, 0.026, 0.020, foot, 'suit', 0.012), Cone(mid, toe + way * long * 1.25 + vec(0, 0, -0.016), 0.019, 0.003, foot, 'claw', 0.004)]
    return shapes


def arm(name):
    shoulder, hand = SHOULDERS[name], REST[name]
    elbow, wrist, _ = bend(shoulder, hand, UPPER, FORE, ELBOWS[name])
    top, low, palm = f'{name}.0', f'{name}.1', f'{name}.2'
    side = np.sign(shoulder[1])
    shapes = [
        Blob(shoulder, vec(0.062, 0.062, 0.062), top, 'suit', 0.03), Cone(shoulder, elbow, 0.050, 0.038, top, 'suit', 0.02, 0.1), Cone(elbow, wrist, 0.038, 0.027, low, 'suit', 0.02, 0.1),
        Blob(wrist + vec(0.03, 0, 0), vec(0.042, 0.022, 0.032), palm, 'suit', 0.015),
    ]
    for k in (-1, 0, 1):
        root = wrist + vec(0.055, 0, k * 0.017)
        shapes.append(Cone(root, root + vec(0.062, -side * 0.012, k * 0.010 - 0.010), 0.011, 0.005, palm, 'suit', 0.008))
    return shapes


def plates(b):
    """Loose armour that floats just off the limbs: (bone, piece at rest)."""
    out = []

    def slab(bone, a, z, away, wide, bulge=0.030, thick=0.018):
        curve = bow(a + away * 0.8, z + away, unit(away) * bulge, 7)
        out.append((bone, shard(curve, leaf(7, 0.7, 0.55, 0.4) * wide, thick, np.cross(z - a, away))))

    for name, hip in HIPS.items():
        toe, side = TOES[name], np.sign(hip[1])
        knee, ankle, _ = bend(hip, toe + HEEL, THIGH, SHIN, KNEES)
        slab(f'{name}.0', hip * 0.80 + knee * 0.20, knee + vec(0.02, 0, 0.01), vec(0.052, side * 0.030, 0.045), 0.082)
        slab(f'{name}.1', knee + vec(0.03, 0, 0.075), knee * 0.12 + ankle * 0.88, vec(0.052, side * 0.010, -0.020), 0.070, 0.040)
    for name, shoulder in SHOULDERS.items():
        side = np.sign(shoulder[1])
        elbow, wrist, _ = bend(shoulder, REST[name], UPPER, FORE, ELBOWS[name])
        slab(f'{name}.0', shoulder + vec(0, side * 0.01, 0.055), shoulder * 0.25 + elbow * 0.75, vec(0, side * 0.062, 0.030), 0.090 * b.broad, 0.045)
        slab(f'{name}.0', shoulder + vec(0, side * 0.035, 0.050), shoulder + vec(-0.06, side * 0.160, 0.110), vec(0, side * 0.01, 0.030), 0.040 * b.broad, 0.012, 0.012)
        slab(f'{name}.1', wrist * 0.95 + elbow * 0.05, elbow + (elbow - wrist) * 0.22, vec(0, side * 0.042, 0.018), 0.058, 0.022)
    return out


def trunk(b):
    w = b.broad
    return [
        Blob(LOIN, vec(0.085, 0.115 * w, 0.075), 'pelvis', 'suit', 0.04), Cone(vec(0, 0, 0.84), vec(0.005, 0, 1.00), 0.066 * w, 0.080 * w, 'chest', 'suit', 0.04, 0.10),
        Blob(vec(0, 0, 1.11), vec(0.100 * w, 0.155 * w, 0.130), 'chest', 'suit', 0.04), Cone(vec(0, 0, 1.20), vec(0.02, 0, 1.335), 0.050, 0.040, 'chest', 'suit', 0.03),
        Blob(vec(0.080 * w, 0.056 * w, 1.130), vec(0.040, 0.066 * w, 0.082), 'chest', 'plate', 0.006, turn_z(0.42).astype(np.float32)),
        Blob(vec(0.080 * w, -0.056 * w, 1.130), vec(0.040, 0.066 * w, 0.082), 'chest', 'plate', 0.006, turn_z(-0.42).astype(np.float32)),
        Blob(vec(0.082, 0, 0.985), vec(0.026, 0.040, 0.075), 'chest', 'plate', 0.004), Blob(vec(0.115 * w, 0, 1.100), vec(0.018, 0.018, 0.026), 'chest', 'jade', 0.002),
        Blob(vec(0.075, 0, 0.815), vec(0.036, 0.062, 0.042), 'pelvis', 'plate', 0.004),
    ]


def head(b):
    shapes = [
        Blob(vec(0.025, 0, 1.385), vec(0.076, 0.062, 0.085), 'head', 'suit', 0.02),
        Blob(vec(0.068, 0, 1.395), vec(0.062, 0.066, 0.112), 'head', 'plate', 0.004, turn_y(0.30).astype(np.float32)),
        Cone(vec(0.095, 0, 1.33), vec(0.125, 0, 1.250), 0.034, 0.010, 'head', 'plate', 0.012),
    ]
    spine = bow(vec(0.085, 0, 1.450), vec(-0.13, 0, 1.450 + 0.205 * b.crest), vec(0.075, 0, 0.055), 7).astype(np.float32)
    for i in range(6):
        shapes.append(Cone(spine[i], spine[i + 1], 0.046 * (1 - i / 6.4), 0.046 * (1 - (i + 1) / 6.4), 'head', 'plate', 0.010))
    for side in (-1, 1):
        shapes += [Cone(vec(0.128, side * 0.012, 1.392), vec(0.092, side * 0.060, 1.412), 0.010, 0.007, 'head', 'jade', 0.002), Cone(vec(0.02, side * 0.052, 1.43), vec(-0.10, side * 0.075, 1.515), 0.024, 0.004, 'head', 'plate', 0.008)]
    return shapes


def paint(skin):
    p = skin.points
    none = np.zeros(len(p), dtype=np.float32)
    suit, plate, claw, jade = (skin.shares.get(k, none) for k in ('suit', 'plate', 'claw', 'jade'))
    mottle = np.clip(noise.layers(p, 11, 3), -1, 1)
    veins = np.exp(-(noise.layers(p + 9, 10, 1) / 0.045) ** 2) * plate * 0.7
    trim = np.clip(6 * plate * (1 - plate) - 0.15, 0, 1) * (1 - jade)
    circuit = np.exp(-(noise.layers(p * vec(1, 1, 0.6) + 2, 9, 1) / 0.035) ** 2) * suit * 0.55
    color = DARK * suit[:, None] + CERAMIC * plate[:, None] + CLAW * claw[:, None] + JADE * jade[:, None]
    color = color * (1 + mottle * 0.16)[:, None]
    gold = np.clip(veins + trim, 0, 1)[:, None]
    color = color * (1 - gold) + GOLD * gold
    color = color * (1 - circuit[:, None]) + JADE * 0.55 * circuit[:, None]
    hollow = np.clip(1.15 - skin.cavity * 1.3, 0, 1) * (1 - jade)
    color = color * (1 - hollow * 0.70)[:, None]
    gloss = 0.42 * suit + 0.30 * plate + 0.28 * claw + 0.1 * jade - trim * 0.05 + mottle * 0.05
    return np.clip(color, 0, 1), np.clip(gloss, 0.08, 1), none, np.clip(jade + circuit * 0.7, 0, 1).astype(np.float32)


def build(b):
    shapes = [s for name in HIPS for s in leg(name)] + [s for name in SHOULDERS for s in arm(name)] + trunk(b) + head(b)
    return [grow(shapes, step=0.0072, soften=0.005)]


def halo(skull, beat):
    pieces = []
    for k in range(9):
        a = 0.25 + k * 0.335
        out = vec(np.cos(a), 0, np.sin(a))
        at = vec(-0.085, 0, 1.52) + out * (0.165 + 0.006 * np.sin(TAU * beat + k * 1.3))
        curve = at + vec(-np.sin(a), 0, np.cos(a)) * np.linspace(-0.022, 0.022, 3)[:, None]
        pieces.append(put(shard(curve, 0.010, 0.008, out, 'gold'), skull))
    return pieces


def mantle(b, chest, sway, flow):
    pieces = []
    hang = chest[:3, :3].T @ vec(-0.62 * flow, 0, -1)
    hang = vec(min(hang[0], 0.0), hang[1], min(hang[2], -0.6))
    for row, long, high in ((0, 1.0, 0.0), (1, 0.70, 0.035), (2, 0.44, 0.065)):
        count = b.mantle - row * 2
        for k in range(count):
            u = (k + 0.5) / count * 2 - 1
            a = np.pi + u * 1.50
            root = vec(np.cos(a) * 0.095 - 0.02, np.sin(a) * 0.175 * b.broad, 1.235 + high - 0.045 * u ** 2)
            wave = np.sin(TAU * sway + u * 2.4 + row) * 0.10
            out = vec(np.cos(a) * 0.30, np.sin(a) * 0.34, 0)
            tone = 0.55 + 0.20 * row + 0.22 * (k % 2)
            way = out + hang * vec(1, 0.5, 1) + vec(-0.12, wave * 0.5, wave * flow)
            pieces.append(put(feather(root, way, out + UP * 0.35, b.plume * long * (1 - 0.22 * abs(u)), 0.052, 0.04 + 0.10 * flow, tone=tone), chest))
    return pieces


def skirt(b, pelvis, feet, sway, flow):
    pieces = []
    for k in range(b.skirt):
        a = (k + 0.5) / b.skirt * TAU
        way = vec(np.cos(a), np.sin(a), 0)
        push = sum(max(0.0, float(way @ vec(f[0], f[1] * 1.5, 0))) * 0.55 * max(0.0, np.cos(a - np.arctan2(f[1], f[0] + 1e-3))) for f in feet)
        root = vec(way[0] * 0.085, way[1] * 0.115 * b.broad, 0.845)
        drop = vec(-0.35 * flow, 0.05 * np.sin(TAU * sway + k), -1) + way * (b.flare + min(0.7, push))
        end = root + unit(drop) * b.hem * (1.0 if k % 2 else 0.88)
        wide = leaf(7, 0.75, 0.55, 0.5) * 0.255 * b.hem * (6 / b.skirt) ** 0.55
        pieces.append(put(shard(bow(root, end, way * 0.035, 7), wide, 0.010, np.cross(UP, way)), pelvis))
    return pieces


def skeleton(b, root, hips, chest, neck, feet, hands, sway, flow, props=()):
    pelvis = root @ hips
    torso = pelvis @ chest
    skull = torso @ neck
    bones = {'pelvis': pelvis, 'chest': torso, 'head': skull}
    turn = root[:3, :3]
    for name, hip in HIPS.items():
        toe, pitch = feet[name]
        rest = strut(hip, TOES[name] + HEEL, THIGH, SHIN, KNEES, -HEEL)
        lean = turn_y(pitch)
        now = strut(move(pelvis, hip), move(root, toe + lean @ HEEL), THIGH, SHIN, turn @ KNEES, turn @ (lean @ -HEEL))
        for i, m in enumerate(carry(now, rest)):
            bones[f'{name}.{i}'] = m
    for name, shoulder in SHOULDERS.items():
        hand, reach = hands[name]
        rest = strut(shoulder, REST[name], UPPER, FORE, ELBOWS[name], AHEAD)
        now = strut(move(torso, shoulder), move(torso, hand), UPPER, FORE, torso[:3, :3] @ ELBOWS[name], torso[:3, :3] @ unit(np.asarray(reach, dtype=float)))
        for i, m in enumerate(carry(now, rest)):
            bones[f'{name}.{i}'] = m
    pose = Pose(bones)
    soft = [put(piece, bones[bone]) for bone, piece in plates(b)] + mantle(b, torso, sway, flow) + skirt(b, pelvis, [f[0] for f in feet.values()], sway, flow)
    if b.halo:
        soft += halo(skull, sway)
    pose.whips = [merge(soft)] + ([merge(list(props))] if len(props) else [])
    return pose


def palm(pose, name):
    """The frame of a hand: origin at the grip, x along the fingers."""
    grip = np.eye(4)
    grip[:3, 3] = REST[name] + vec(0.05, 0, 0)
    return pose.bones[f'{name}.2'] @ grip


def paces(t, stride=STRIDE, lift=0.24, wide=0.075):
    half = stride * GROUNDED / 2
    feet = {}
    for name, beat in (('legL', 0.0), ('legR', 0.5)):
        k = (t - beat) % 1
        home = vec(0, np.sign(HIPS[name][1]) * wide, 0.03).astype(float)
        if k < GROUNDED:
            home[0] = half - stride * k
            feet[name] = (home, 0.75 * float(ease((k / GROUNDED - 0.5) / 0.5)))
            continue
        q = (k - GROUNDED) / (1 - GROUNDED)
        home[0] = -half + 2 * half * float(ease(q))
        home[2] += lift * np.sin(np.pi * q ** 0.85) ** 1.2
        feet[name] = (home, float(track(q, (0, 0.75), (0.35, 1.15), (0.85, -0.25), (1, 0.0))))
    return feet


def planted(left, right, lean=0.0):
    return {'legL': (vec(*left).astype(float), lean), 'legR': (vec(*right).astype(float), lean)}


def lope(t, crouch=0.10, tilt=0.42):
    """Body of a run: root, hips, chest and head matrices."""
    a = TAU * t
    hips = about(LOIN, turn_z(-0.20 * np.sin(a + 0.4)) @ turn_x(0.06 * np.sin(a)), (0.02, 0, -crouch + 0.045 * np.cos(2 * a - 1.2)))
    chest = about(WAIST, turn_z(0.30 * np.sin(a + 0.4)) @ turn_y(tilt))
    return np.eye(4), hips, chest, about(NECK, turn_z(-0.12 * np.sin(a + 0.4)) @ turn_y(-tilt * 0.75))


def stand(t, crouch=0.06, tilt=0.10):
    a = TAU * t
    return np.eye(4), about(LOIN, np.eye(3), (0, 0.010 * np.sin(a), -crouch + 0.007 * np.sin(a))), about(WAIST, turn_y(tilt + 0.02 * np.sin(a))), about(NECK, turn_z(0.30 * np.sin(a)) @ turn_y(-tilt * 0.6))


def crumple(t):
    """Drops to its knees, then forward onto the mask."""
    drop = float(track(t, (0, 0), (0.30, 0.34), (0.45, 0.33), (0.80, 0.52), (1, 0.50)))
    fall = float(track(t, (0, 0), (0.12, -0.22), (0.35, 0.10), (0.78, 1.42), (0.88, 1.34), (1, 1.38)))
    settle = float(ease(t))
    root = about(vec(0.05, 0, 0.12), turn_z(0.25 * settle) @ turn_y(fall * 0.92), (0.06 * t, 0, 0.02 + 0.05 * settle))
    hips = about(LOIN, turn_x(0.30 * settle), (0, 0, -drop * (1 - 0.72 * float(ease((t - 0.35) / 0.4)))))
    chest = about(WAIST, turn_z(0.35 * settle) @ turn_y(float(track(t, (0, 0), (0.15, -0.35), (0.6, 0.25), (1, 0.12)))))
    loose = float(ease((t - 0.25) / 0.5))
    feet = {'legL': (TOES['legL'] * (1 - loose) + vec(-0.05, 0.20, 0.06) * loose, 0.9 * loose), 'legR': (TOES['legR'] * (1 - loose) + vec(0.06, -0.17, 0.04) * loose, 1.1 * loose)}
    return root, hips, chest, about(NECK, turn_x(0.45 * loose) @ turn_y(-0.2 * loose)), feet, loose


def at(m, x, y, z, turn=None, size=1.0):
    """A frame hung from m at (x, y, z)."""
    local = np.eye(4)
    local[:3, :3] = (np.eye(3) if turn is None else turn) * size
    local[:3, 3] = (x, y, z)
    return m @ local


def swinging(t, out=0.27, high=0.92):
    a = TAU * t
    return {'armL': (vec(0.10 + 0.22 * np.sin(a), out, high + 0.05 * np.cos(a)), (1, 0, 0.1)), 'armR': (vec(0.10 - 0.22 * np.sin(a), -out, high - 0.05 * np.cos(a)), (1, 0, 0.1))}


def limp(loose):
    return {'armL': (vec(0.18, 0.27 + 0.18 * loose, 0.86 + 0.2 * loose), (1, 0.3, 0)), 'armR': (vec(0.16, -0.27 - 0.17 * loose, 0.86 + 0.2 * loose), (1, -0.3, 0))}
