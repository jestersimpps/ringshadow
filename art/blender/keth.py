"""The Keth: herons at a festival, dressed for a hunt that never ended."""
import math

from kit import CARGO, Mat, Model, idle, spin, strike, walk, work

CLOTH = Mat(0xD8D8D8, 'cloak', team=1)
CLOTH_D = Mat(0x8A8A8A, 'cloak', team=1)
LINEN = Mat(0xE6D9BC, 'cloak')
LACQUER = Mat(0x1F6E70, 'lacquer', wear=0.5)
LACQUER_S = Mat(0x1F6E70, 'smooth', wear=0.5)
GOLD = Mat(0xD9A441, 'smooth', metal=0.8, wear=0.4)
MASK = Mat(0xF1E9D8, 'bone', wear=0.1)
SKIN = Mat(0x3B3036, 'hide')
SHANK = Mat(0x80603A, 'smooth', wear=0.3)
LEATHER = Mat(0x5A3524, 'fabric')
LACQ_WOOD = Mat(0x3A1F1C, 'smooth', wear=0.4)
JADE = Mat(0x2DB888, 'smooth', glow=0.35, wear=0.9)
SPIRIT = Mat(0x1CC996, 'smooth', glow=1.3)
PELT = Mat(0xD9CBB2, 'hide')
TALON = Mat(0x2A2226, 'smooth', wear=0.3)


def talon_foot(m, foot, r, spread=0.13):
    x, y, z = foot
    for a, k in ((0, 1.0), (38, 0.85), (-38, 0.85), (180, 0.6)):
        dx, dy = math.cos(math.radians(a)) * spread * k, math.sin(math.radians(a)) * spread * k
        m.tube([(x, y, z), (x + dx * 0.6, y + dy * 0.6, z * 0.62), (x + dx, y + dy, 0.012)], [r, r * 0.85, r * 0.3], TALON, sides=6)
        m.horn([(x + dx * 0.9, y + dy * 0.9, 0.024), (x + dx * 1.2, y + dy * 1.2, 0.02), (x + dx * 1.4, y + dy * 1.4, 0.0)], r * 0.6, GOLD, sides=5)


def wader_leg(m, name, parent, hip, knee, foot, phase, r, lift, stride, thigh=PELT):
    m.leg(name, parent, hip, knee, foot, phase, lift=lift, stride=stride)
    mid = tuple((a + b) / 2 for a, b in zip(hip, knee))
    m.on(f'{name}_a').tube([hip, mid, knee], [r * 2.6, r * 2.1, r * 0.95], thigh, sides=9)
    m.on(f'{name}_b').ball(r * 1.15, SHANK, at=knee)
    m.tube([knee, foot], [r * 0.85, r * 0.7], SHANK, sides=8)
    for t in (0.25, 0.75):
        p = tuple(a + (b - a) * t for a, b in zip(knee, foot))
        q = tuple(a + (b - a) * (t + 0.07) for a, b in zip(knee, foot))
        m.tube([p, q], [r * 1.12, r * 1.12], GOLD, sides=8)
    m.on(f'{name}_c')
    talon_foot(m, foot, r * 0.8, spread=r * 4.4)


def beak_mask(m, at, s=1.0, crest=True):
    """Bone crescent mask: a smooth brow running into one long down-curved beak, no eyes."""
    x, y, z = at
    p = lambda a, b, c: (x + a * s, y + b * s, z + c * s)
    m.tube([p(-0.11, 0, 0.01), p(-0.04, 0, 0.045), p(0.06, 0, 0.035), p(0.17, 0, -0.01), p(0.27, 0, -0.085), p(0.33, 0, -0.17)], [0.055 * s, 0.092 * s, 0.085 * s, 0.05 * s, 0.026 * s, 0.002], MASK, sides=12, steps=18, flat=1.05)
    m.tube([p(-0.03, 0, 0.142), p(0.08, 0, 0.122), p(0.18, 0, 0.047), p(0.26, 0, -0.045)], [0.012 * s, 0.014 * s, 0.01 * s, 0.003], GOLD, sides=6, steps=10)
    for side in (1, -1):
        m.tube([p(0.1, 0.066 * side, 0.02), p(0.0, 0.09 * side, 0.01), p(-0.08, 0.07 * side, 0.03)], [0.006 * s, 0.013 * s, 0.006 * s], LACQUER_S, sides=6)
    m.ball(0.085 * s, SKIN, at=p(-0.06, 0, -0.005), scale=(1.0, 0.95, 0.95))
    if crest:
        for i, (a, l) in enumerate(((0, 0.36), (16, 0.31), (-16, 0.31), (32, 0.24), (-32, 0.24))):
            m.feather(l * s, 0.07 * s, CLOTH if i % 2 == 0 else CLOTH_D, at=p(-0.08, 0.04 * math.copysign(1, a) if a else 0, 0.07), rot=(a, 62 + abs(a) * 0.3, 0), curl=-0.35, thick=0.008)


def feather_skirt(m, center, radius, length, rows=2, span=(60, 300), per=9, mats=(CLOTH, CLOTH_D), flare=14, width=0.13):
    x, y, z = center
    for r in range(rows):
        n = per - r
        for i in range(n):
            t = (i + 0.5 * (r % 2)) / max(1, n - 1)
            a = span[0] + (span[1] - span[0]) * min(1, t)
            rad = math.radians(a)
            k = 1 + 0.06 * r
            m.feather(length * (0.72 + 0.28 * abs(math.sin(rad / 2))) * (1 - 0.2 * r), width, mats[(i + r) % len(mats)],
                      at=(x + math.cos(rad) * radius * k, y + math.sin(rad) * radius * k, z + 0.05 * r), rot=(0, flare + 4 * r, a + 180), curl=0.16)


def hunter(name, seed=1, cloak=0.62, stride=0.62):
    """Digitigrade figure with cuirass, layered cloak, hoop and mask; leaves the torso bone current."""
    m = Model(name, 1.7, seed=seed, dust=0.2)
    m.bone('hips', 'root', (0, 0, 0.82), idle(move=(0, 0, 0.012), speed=1.2), walk(move=(0.0, 0, 0.03), speed=2, phase=1.0), walk(rot=(0, 0, 8)), strike(move=(0.08, 0, -0.05)))
    m.ball(0.125, LEATHER, at=(0, 0, 0.84), scale=(0.9, 1.0, 0.8))
    for s, phase in ((1, 0.0), (-1, 0.5)):
        n = 'l' if s > 0 else 'r'
        wader_leg(m, n, 'hips', (0.0, 0.08 * s, 0.82), (-0.13, 0.115 * s, 0.44), (0.02, 0.125 * s, 0.05), phase, 0.03, 0.2, stride, thigh=SKIN)
    m.on('hips')
    m.lathe([(0.12, -0.035), (0.15, -0.02), (0.15, 0.02), (0.12, 0.035)], GOLD, at=(0, 0, 0.92), sides=16, scale=(0.9, 1, 1))
    for a in (-58, -24, 24, 58, 95, -95):
        rad = math.radians(a)
        m.box((0.022, 0.1, 0.24), LACQUER, at=(math.cos(rad) * 0.145, math.sin(rad) * 0.15, 0.79), rot=(0, -10, a), bevel=0.008, taper=(1, 0.8))
    m.feather(0.5, 0.13, LINEN, at=(0.155, 0, 0.92), rot=(0, -8, 180), curl=0.05, thick=0.01, tip=0.8)
    m.bone('skirt', 'hips', (-0.02, 0, 0.92), idle(rot=(1.5, 2.5, 0), speed=1.7), walk(rot=(3, 0, 0)), walk(rot=(0, 5, 0), speed=2))
    feather_skirt(m, (-0.02, 0, 0.92), 0.13, cloak, rows=2, span=(78, 282), per=9, width=0.14, flare=16)
    m.bone('torso', 'hips', (0, 0, 0.94), idle(rot=(0, 2, 0), speed=1.2, phase=0.5), walk(rot=(0, 0, -12)), strike(rot=(0, 14, 0)))
    m.loft([(0.9, 0.095, 0.085, 0.0), (1.0, 0.105, 0.09, 0.0), (1.13, 0.155, 0.115, 0.012), (1.24, 0.165, 0.105, 0.005), (1.3, 0.07, 0.065, 0.0)], LEATHER, sides=14, axis='z', steps=2)
    m.loft([(0.95, 0.108, 0.1, 0.0), (1.08, 0.142, 0.125, 0.0), (1.2, 0.172, 0.132, 0.01), (1.265, 0.15, 0.115, 0.01)], LACQUER, sides=12, start=20, end=160, axis='z', thick=0.018, bevel=0.005, steps=1)
    m.tube([(0.118, 0.1, 1.24), (0.148, 0, 1.14), (0.118, -0.1, 1.24)], [0.013, 0.02, 0.013], GOLD, sides=6)
    m.ball(0.034, SPIRIT, at=(0.15, 0, 1.13), detail=2)
    m.lathe([(0.21, -0.012), (0.225, 0.0), (0.21, 0.012), (0.198, 0.0), (0.21, -0.012)], GOLD, at=(-0.13, 0, 1.34), rot=(0, 78, 0), sides=28)
    m.tube([(0, 0, 1.26), (-0.015, 0, 1.37), (0.02, 0, 1.47)], [0.056, 0.042, 0.045], SKIN, sides=10)
    m.lathe([(0.066, -0.014), (0.076, 0), (0.066, 0.014)], GOLD, at=(0, 0, 1.31), sides=14)
    for s in (1, -1):
        for i, (dy, dz, l) in enumerate(((0.12, 0.02, 0.26), (0.16, -0.005, 0.3), (0.19, -0.04, 0.27))):
            m.feather(l, 0.12, (CLOTH, CLOTH_D, CLOTH)[i], at=(-0.01, dy * s, 1.275 + dz), rot=(46 * s - i * 6 * s, 6, 0), curl=0.12)
        m.ball(0.07, LACQUER_S, at=(0.01, 0.17 * s, 1.24), scale=(1, 0.9, 0.8))
    m.bone('mantle', 'torso', (-0.08, 0, 1.28), idle(rot=(1.5, 3, 0), speed=1.5, phase=1), walk(rot=(0, 6, 0), speed=2, phase=0.5))
    feather_skirt(m, (-0.045, 0, 1.27), 0.1, 0.5, rows=2, span=(105, 255), per=6, width=0.13, flare=14)
    m.bone('head', 'torso', (0.02, 0, 1.46), idle(rot=(0, 3, 10), speed=0.7), walk(rot=(0, -4, 0), speed=2), strike(rot=(0, -10, 0)))
    beak_mask(m, (0.05, 0, 1.5), 1.0)
    m.on('torso')
    return m


def keth_arm(m, side, elbow, hand):
    m.tube([(0.0, 0.17 * side, 1.23), elbow], [0.043, 0.034], SKIN, sides=8)
    m.tube([elbow, hand], [0.034, 0.026], SKIN, sides=8)
    a = tuple(e + (h - e) * 0.35 for e, h in zip(elbow, hand))
    b = tuple(e + (h - e) * 0.85 for e, h in zip(elbow, hand))
    m.tube([a, b], [0.047, 0.04], LACQUER_S, sides=8)
    m.tube([b, tuple(e + (h - e) * 0.93 for e, h in zip(elbow, hand))], [0.045, 0.045], GOLD, sides=8)
    m.ball(0.036, SKIN, at=hand)


def crescent(m, base, size, mat=JADE, thick=0.026, plane='xz'):
    """A single-edged moon blade rising from its base and hooking forward."""
    outer = [(0.0, 0.0), (-0.09, 0.2), (-0.08, 0.42), (0.02, 0.62), (0.2, 0.78), (0.42, 0.84)]
    inner = [(0.26, 0.7), (0.13, 0.55), (0.07, 0.38), (0.08, 0.2), (0.1, 0.02)]
    m.sheet([(a * size, b * size) for a, b in outer + inner], thick, mat, bevel=0.009, at=base, plane=plane, smooth=20)


def glaive():
    m = hunter('glaive', seed=7)
    m.bone('arms', 'torso', (0.02, -0.08, 1.18), idle(rot=(0, 3, 0), phase=2), walk(rot=(0, 4, 3)), strike(rot=(0, 78, -34), move=(0.2, 0.06, -0.02)))
    keth_arm(m, -1, (0.05, -0.33, 1.05), (0.235, -0.2, 1.13))
    keth_arm(m, 1, (0.14, 0.25, 1.0), (0.2, -0.13, 0.9))
    shaft = [(0.13, -0.06, 0.52), (0.2, -0.13, 0.9), (0.245, -0.19, 1.2), (0.3, -0.25, 1.58)]
    m.tube(shaft, [0.021, 0.021], LACQ_WOOD, sides=8)
    m.tube([shaft[2], (0.26, -0.205, 1.29)], [0.028, 0.028], GOLD, sides=8)
    m.horn([shaft[0], (0.115, -0.045, 0.42), (0.1, -0.03, 0.34)], 0.03, JADE, sides=5)
    m.ball(0.04, GOLD, at=(0.3, -0.25, 1.58), scale=(1.2, 0.8, 1.1))
    m.horn([(0.3, -0.25, 1.56), (0.22, -0.25, 1.62), (0.17, -0.25, 1.72)], 0.026, GOLD, sides=6)
    crescent(m, (0.27, -0.25, 1.6), 0.78)
    for i, l in enumerate((0.2, 0.27)):
        m.feather(l, 0.05, CLOTH, at=(0.29, -0.25 - 0.012 * i, 1.55), rot=(0, 18 + 14 * i, 0), curl=0.2, thick=0.007)
    return m


def beast(m, name, x0, x1, z, w, h, pelt=PELT):
    """Deep-chested antelope barrel between the withers (x1) and the croup (x0)."""
    span = x1 - x0
    m.loft([(x0 - span * 0.12, w * 0.35, h * 0.4, z + h * 0.15), (x0 + span * 0.05, w * 0.82, h * 0.8, z + h * 0.06), (x0 + span * 0.4, w * 0.86, h * 0.8, z),
            (x0 + span * 0.78, w, h, z), (x1, w * 0.8, h * 0.86, z + h * 0.1), (x1 + span * 0.1, w * 0.4, h * 0.5, z + h * 0.3)], pelt, sides=14, steps=2)


def barding(m, x0, x1, z, w, h, rows=3, mat=LACQUER):
    step = (x1 - x0) / rows
    for i in range(rows):
        a = x0 + step * i
        m.loft([(a - step * 0.28, w * 1.12, h * 1.12, z), (a + step * 0.4, w * 1.09, h * 1.1, z), (a + step, w * 1.05, h * 1.06, z)], mat, sides=12, start=12, end=168, thick=0.022, bevel=0.006)
        m.loft([(a - step * 0.3, w * 1.14, h * 1.14, z), (a - step * 0.2, w * 1.14, h * 1.14, z)], GOLD, sides=12, start=11, end=169, thick=0.012)


def saddle_cloth(m, x, z, w, length, width):
    for s in (1, -1):
        m.feather(length, width, LINEN, at=(x, w * s, z), rot=(4 * s, 0, 90 * s), curl=0.04, thick=0.012, tip=0.9)
        m.feather(length * 0.8, width * 0.36, CLOTH, at=(x, (w + 0.012) * s, z), rot=(4 * s, 0, 90 * s), curl=0.04, thick=0.014, tip=0.9)


def tail_plumes(m, at, length, count=7, width=0.13, spread=70):
    x, y, z = at
    for i in range(count):
        a = -spread / 2 + spread * i / (count - 1)
        m.feather(length * (1 - 0.3 * abs(a) / spread), width, (CLOTH, CLOTH_D, LINEN)[i % 3], at=(x, y + a * 0.0012, z), rot=(0, 46 - abs(a) * 0.12, a), curl=0.3, thick=0.01)


def tassel(m, at, length=0.16):
    x, y, z = at
    m.tube([(x, y, z), (x, y, z - length * 0.4)], [0.006, 0.006], GOLD, sides=5, steps=1)
    m.horn([(x, y, z - length * 0.35), (x, y, z - length * 0.7), (x, y, z - length)], 0.018, JADE, sides=5)


def neck_and_mask(m, base, throat, head, r, s, collar=True):
    m.tube([base, throat, head], [r * 1.7, r * 1.15, r * 0.85], PELT, sides=10, steps=8)
    if collar:
        c = tuple(a + (b - a) * 0.45 for a, b in zip(base, throat))
        for i in range(8):
            m.feather(r * 3.6, r * 1.5, CLOTH if i % 2 else CLOTH_D, at=(c[0] - r * 0.4, c[1] + math.sin(i * 0.785) * r * 1.2, c[2] + math.cos(i * 0.785) * r * 0.9), rot=(math.degrees(i * 0.785) * -1, 38, 0), curl=0.15, thick=0.01)
    beak_mask(m, (head[0] + 0.05 * s, head[1], head[2] + 0.02), s)


def bearer():
    m = Model('bearer', 1.05, seed=31, dust=0.25)
    m.bone('body', 'root', (0, 0, 0.55), idle(move=(0, 0, 0.012), speed=1.5), walk(move=(0, 0, 0.022), speed=2), walk(rot=(3, 0, 3)))
    beast(m, 'b', -0.26, 0.22, 0.56, 0.155, 0.15)
    for i, x in enumerate((0.2, -0.24)):
        for s in (1, -1):
            wader_leg(m, f"{'l' if s > 0 else 'r'}{i}", 'body', (x, 0.1 * s, 0.52), (x - 0.09, 0.125 * s, 0.29), (x + 0.02, 0.13 * s, 0.035), (0.5 if s < 0 else 0) + i * 0.25, 0.021, 0.13, 0.4)
    m.on('body')
    barding(m, -0.28, 0.16, 0.56, 0.155, 0.15, rows=3)
    saddle_cloth(m, -0.05, 0.66, 0.175, 0.3, 0.2)
    tail_plumes(m, (-0.3, 0, 0.62), 0.42, count=5, width=0.1)
    m.box((0.52, 0.36, 0.035), LACQ_WOOD, at=(-0.07, 0, 0.75), bevel=0.01)
    for s in (1, -1):
        m.tube([(-0.36, 0.185 * s, 0.765), (0.22, 0.185 * s, 0.765)], [0.014, 0.014], GOLD, sides=6, steps=1)
        for x in (-0.31, 0.17):
            m.tube([(x, 0.155 * s, 0.75), (x, 0.155 * s, 1.03)], [0.012, 0.012], LACQ_WOOD, sides=6, steps=1)
            tassel(m, (x * 1.2, 0.2 * s, 1.03), 0.13)
    roof = [(0.0, 0.2), (0.12, 0.13), (0.26, 0.045), (0.34, 0.03)]
    m.lathe([(r * 1.0, z) for r, z in reversed(roof)], LACQUER, at=(-0.07, 0, 1.0), rot=(0, 0, 45), sides=4, scale=(1.08, 0.82, 1), smooth=20)
    m.lathe([(0.335, 0.0), (0.352, 0.012), (0.335, 0.03)], GOLD, at=(-0.07, 0, 1.005), rot=(0, 0, 45), sides=4, scale=(1.08, 0.82, 1), smooth=20)
    m.ball(0.03, GOLD, at=(-0.07, 0, 1.215), scale=(1, 1, 1.5))
    m.bone('cargo', 'body', (-0.07, 0, 0.77), CARGO)
    for i, (x, y, r) in enumerate(((-0.17, 0.05, 0.085), (0.0, -0.05, 0.09), (-0.05, 0.08, 0.07), (-0.2, -0.08, 0.06))):
        m.rock(r, Mat(0x8FA6C4, 'stone', metal=0.4), at=(x, y, 0.81), seed=i + 3)
    m.rock(0.045, JADE, at=(-0.09, 0.0, 0.89), seed=9, detail=1)
    m.bone('head', 'body', (0.24, 0, 0.62), idle(rot=(0, 4, 7), speed=1.0), walk(rot=(0, 7, 0), speed=2), work(rot=(0, 42, 0), speed=5), strike(rot=(0, 24, 0)))
    neck_and_mask(m, (0.2, 0, 0.6), (0.36, 0, 0.78), (0.4, 0, 0.95), 0.05, 0.62)
    tassel(m, (0.45, 0.06, 0.92), 0.14)
    tassel(m, (0.45, -0.06, 0.92), 0.14)
    return m


def longbow():
    m = hunter('longbow', seed=8, cloak=0.56)
    m.tube([(-0.13, 0.1, 0.92), (-0.21, -0.03, 1.2)], [0.055, 0.062], LEATHER, sides=9, steps=1)
    m.tube([(-0.2, -0.015, 1.17), (-0.213, -0.035, 1.21)], [0.068, 0.068], GOLD, sides=9, steps=1)
    for i, (dx, dy) in enumerate(((0, 0), (0.026, 0.02), (-0.026, 0.02), (0.02, -0.03), (-0.02, -0.03))):
        m.horn([(-0.21 + dx, -0.03 + dy, 1.2), (-0.225 + dx, -0.05 + dy, 1.27), (-0.24 + dx, -0.08 + dy, 1.36)], 0.02, JADE, sides=5)
    m.bone('bow', 'torso', (0.0, 0.1, 1.2), idle(rot=(0, 2, 2), phase=2), walk(rot=(0, 3, 0)), strike(rot=(0, -4, 5), move=(-0.03, 0, 0)))
    grip = (0.52, 0.2, 1.22)
    keth_arm(m, 1, (0.26, 0.24, 1.2), grip)
    curve = [(0.27, 0.2, 0.42), (0.37, 0.2, 0.6), (0.5, 0.2, 0.9), (0.53, 0.2, 1.22), (0.5, 0.2, 1.54), (0.37, 0.2, 1.84), (0.27, 0.2, 2.02)]
    m.tube(curve, [0.008, 0.019, 0.024, 0.03, 0.024, 0.019, 0.008], LACQ_WOOD, sides=8, steps=24)
    for a, b, c in ((1, 2, 1), (5, 4, -1)):
        p, q = curve[a], curve[b]
        m.sheet([(0, 0), (0.05, 0.12 * c), (0.03, 0.27 * c), (-0.012, 0.29 * c), (-0.012, 0)], 0.018, JADE, bevel=0.005, at=(p[0] + 0.012, 0.2, p[2]), rot=(0, 18 * c, 0))
    for z in (1.1, 1.34):
        m.lathe([(0.03, -0.018), (0.038, 0), (0.03, 0.018)], GOLD, at=(0.525, 0.2, z), sides=10)
    m.bone('draw', 'torso', (0.0, -0.1, 1.2), strike(move=(0.14, 0.03, 0), rot=(0, 0, 9)))
    keth_arm(m, -1, (-0.13, -0.34, 1.23), (0.08, -0.03, 1.26))
    m.tube([(0.08, -0.01, 1.25), (0.52, 0.175, 1.25)], [0.009, 0.009], LACQ_WOOD, sides=6, steps=1)
    m.horn([(0.52, 0.175, 1.25), (0.57, 0.196, 1.25), (0.68, 0.242, 1.25)], 0.03, JADE, sides=5)
    for z0, z1 in ((0.43, 1.25), (2.01, 1.25)):
        m.tube([(0.275, 0.2, z0), (0.085, -0.01, z1)], [0.004, 0.004], LINEN, sides=4, steps=1)
    return m


def caller():
    m = hunter('caller', seed=9, cloak=0.76, stride=0.5)
    feather_skirt(m.on('skirt'), (-0.02, 0, 0.98), 0.15, 0.8, rows=1, span=(60, 300), per=8, mats=(LINEN, CLOTH), width=0.17, flare=20)
    m.bone('staff', 'torso', (0.05, -0.14, 1.12), idle(rot=(0, 2, 2), phase=2, speed=1.1), walk(rot=(0, 7, 0)), strike(rot=(0, 16, 0), move=(0.06, 0, 0.12)))
    keth_arm(m, -1, (0.08, -0.33, 1.06), (0.28, -0.26, 1.12))
    m.tube([(0.28, -0.26, 0.05), (0.28, -0.26, 1.7)], [0.019, 0.022], LACQ_WOOD, sides=8, steps=3)
    m.horn([(0.28, -0.26, 0.12), (0.28, -0.26, 0.06), (0.28, -0.26, 0.0)], 0.03, GOLD, sides=6)
    for z in (0.98, 1.27, 1.68):
        m.lathe([(0.024, -0.02), (0.034, 0), (0.024, 0.02)], GOLD, at=(0.28, -0.26, z), sides=10)
    m.lathe([(0.19, -0.018), (0.208, 0), (0.19, 0.018), (0.172, 0), (0.19, -0.018)], GOLD, at=(0.28, -0.26, 1.9), rot=(90, 0, 35), sides=26)
    for k in range(6):
        a = math.radians(60 * k + 30)
        m.ball(0.022, GOLD, at=(0.28 + math.cos(a) * 0.2 * 0.82, -0.26 + math.cos(a) * 0.2 * 0.57, 1.9 + math.sin(a) * 0.2), detail=1)
    for i, l in enumerate((0.42, 0.34, 0.28)):
        m.feather(l, 0.06, (CLOTH, LINEN, CLOTH_D)[i], at=(0.27, -0.27 + 0.012 * i, 1.69), rot=(0, 12 + 13 * i, 0), curl=0.22, thick=0.008)
    m.bone('gem', 'staff', (0.28, -0.26, 1.9), idle(move=(0, 0, 0.022), speed=2.0), spin((0, 0, 1), 1.6))
    m.lathe([(0, -0.11), (0.055, 0.0), (0, 0.11)], SPIRIT, at=(0.28, -0.26, 1.9), sides=5, smooth=10)
    m.bone('hand', 'torso', (0.02, 0.17, 1.22), idle(rot=(0, 5, 3), phase=1, speed=1.3), strike(rot=(0, -30, 12)))
    keth_arm(m, 1, (0.13, 0.34, 1.06), (0.36, 0.33, 1.16))
    for i in range(4):
        m.horn([(0.38, 0.3 + i * 0.02, 1.17), (0.43, 0.29 + i * 0.03, 1.19), (0.47, 0.285 + i * 0.036, 1.225)], 0.012, SKIN, sides=5)
    m.feather(0.42, 0.24, LINEN, at=(0.17, 0.35, 1.07), rot=(0, 10, 60), curl=0.1, thick=0.01, tip=0.7)
    for i in range(3):
        a = 2.1 * i
        m.lathe([(0, -0.03), (0.016, 0), (0, 0.03)], SPIRIT, at=(0.4 + math.cos(a) * 0.05, 0.33 + math.sin(a) * 0.05, 1.29 + 0.03 * i), sides=5, smooth=10)
    return m


def harrow():
    m = Model('harrow', 1.9, seed=33, dust=0.25)
    m.bone('body', 'root', (0, 0, 0.95), idle(move=(0, 0, 0.018), speed=1.3), walk(move=(0, 0, 0.035), speed=2), walk(rot=(2, 0, 2)), strike(move=(-0.09, 0, -0.03), rot=(0, -4, 0)))
    beast(m, 'h', -0.62, 0.48, 0.95, 0.25, 0.27)
    for i, x in enumerate((0.46, -0.06, -0.6)):
        for s in (1, -1):
            wader_leg(m, f"{'l' if s > 0 else 'r'}{i}", 'body', (x, 0.17 * s, 0.86), (x - 0.15, 0.22 * s, 0.48), (x + 0.03, 0.24 * s, 0.055), (0.5 if s < 0 else 0) + i * 0.33, 0.034, 0.2, 0.62)
    m.on('body')
    barding(m, -0.62, 0.4, 0.95, 0.25, 0.27, rows=4)
    saddle_cloth(m, 0.16, 1.1, 0.29, 0.52, 0.26)
    saddle_cloth(m, -0.36, 1.08, 0.28, 0.44, 0.22)
    tail_plumes(m, (-0.72, 0, 1.06), 0.8, count=7, width=0.16)
    for s in (1, -1):
        for i in range(5):
            m.feather(0.36 - 0.02 * i, 0.14, (CLOTH, CLOTH_D)[i % 2], at=(0.46 - 0.21 * i, 0.27 * s, 1.0), rot=(10 * s, 18, 90 * s), curl=0.12, thick=0.01)
    m.bone('head', 'body', (0.5, 0, 1.08), idle(rot=(0, 3, 6), speed=0.8), walk(rot=(0, 5, 0), speed=2), strike(rot=(0, 9, 0)))
    neck_and_mask(m, (0.44, 0, 1.05), (0.74, 0, 1.32), (0.8, 0, 1.62), 0.085, 0.95)
    for s in (1, -1):
        m.horn([(0.8, 0.07 * s, 1.74), (0.68, 0.15 * s, 1.98), (0.5, 0.2 * s, 2.16), (0.36, 0.17 * s, 2.36)], 0.045, LACQ_WOOD, sides=8)
        for t, (x, y, z) in enumerate(((0.76, 0.1, 1.83), (0.68, 0.15, 1.98), (0.58, 0.18, 2.08))):
            m.lathe([(0.03, -0.01), (0.045 - t * 0.005, 0), (0.03, 0.01)], GOLD, at=(x, y * s, z), rot=(0, -36, 0), sides=8)
        tassel(m, (0.88, 0.09 * s, 1.58), 0.24)
    m.on('body')
    for x in (-0.34, 0.12):
        for s in (1, -1):
            m.tube([(x, 0.2 * s, 1.16), (x, 0.06 * s, 1.42)], [0.024, 0.024], LACQ_WOOD, sides=6, steps=1)
        m.box((0.09, 0.44, 0.04), GOLD, at=(x, 0, 1.23), bevel=0.01)
    m.bone('ballista', 'body', (-0.1, 0, 1.45), idle(rot=(0, 1, 2), speed=0.7), strike(move=(-0.16, 0, 0.02), rot=(0, -5, 0)))
    m.box((1.24, 0.11, 0.09), LACQ_WOOD, at=(-0.08, 0, 1.46), rot=(0, -5, 0), bevel=0.014)
    m.box((0.95, 0.045, 0.04), GOLD, at=(-0.05, 0, 1.52), rot=(0, -5, 0), bevel=0.008)
    for s in (1, -1):
        m.tube([(0.46, 0.04 * s, 1.52), (0.42, 0.34 * s, 1.53), (0.2, 0.62 * s, 1.5)], [0.045, 0.034, 0.014], LACQ_WOOD, sides=8)
        m.sheet([(0, 0), (0.12, 0.04), (0.2, 0.2), (0.12, 0.3), (0.04, 0.16)], 0.022, JADE, bevel=0.006, plane='xy', at=(0.4, 0.3 * s, 1.53), scale=(1, s, 1), rot=(0, 0, 24 * s))
        m.tube([(0.2, 0.62 * s, 1.5), (-0.42, 0.0, 1.5)], [0.007, 0.007], LINEN, sides=4, steps=1)
        m.lathe([(0, -0.03), (0.07, -0.03), (0.08, 0), (0.07, 0.03), (0, 0.03)], GOLD, at=(-0.55, 0.09 * s, 1.42), rot=(90, 0, 0), sides=12)
    m.lathe([(0.055, -0.03), (0.075, 0), (0.055, 0.03)], GOLD, at=(0.47, 0, 1.51), rot=(0, 85, 0), sides=12)
    m.tube([(-0.4, 0, 1.55), (0.6, 0, 1.64)], [0.02, 0.02], LACQ_WOOD, sides=7, steps=1)
    m.lathe([(0, 0.34), (0.03, 0.2), (0.075, 0.0), (0, -0.05)], JADE, at=(0.62, 0, 1.64), rot=(0, 85, 0), sides=5, smooth=10)
    return m


def shrike():
    m = Model('shrike', 0.9, seed=35, dust=0)
    m.bone('body', 'root', (0, 0, 0.42), idle(move=(0, 0, 0.05), speed=1.5), idle(rot=(5, 0, 0), speed=0.9), walk(rot=(0, 2, 0)), strike(rot=(0, 14, 0), move=(0.18, 0, -0.1)))
    m.loft([(-0.5, 0.06, 0.05, 0.44), (-0.25, 0.1, 0.08, 0.44), (0.02, 0.12, 0.1, 0.45), (0.2, 0.15, 0.11, 0.46), (0.34, 0.07, 0.06, 0.48)], LEATHER, sides=12, steps=2)
    barding(m, -0.3, 0.28, 0.44, 0.118, 0.1, rows=4)
    m.tube([(0.3, 0, 0.47), (0.4, 0, 0.53)], [0.055, 0.05], SKIN, sides=9)
    m.lathe([(0.17, -0.012), (0.184, 0), (0.17, 0.012), (0.158, 0), (0.17, -0.012)], GOLD, at=(0.12, 0, 0.58), rot=(0, 62, 0), sides=24)
    for s in (1, -1):
        m.tube([(-0.44, 0.05 * s, 0.44), (-0.72, 0.09 * s, 0.42), (-0.95, 0.07 * s, 0.46)], [0.04, 0.028, 0.02], SKIN, sides=7)
        m.horn([(-0.93, 0.07 * s, 0.46), (-1.04, 0.07 * s, 0.44), (-1.1, 0.07 * s, 0.38)], 0.02, TALON, sides=5)
        m.tube([(0.24, 0.13 * s, 0.45), (0.36, 0.22 * s, 0.38), (0.56, 0.1 * s, 0.34)], [0.036, 0.03, 0.026], SKIN, sides=7)
        m.tube([(0.4, 0.2 * s, 0.37), (0.52, 0.13 * s, 0.35)], [0.038, 0.034], LACQUER_S, sides=7, steps=1)
    m.bone('head', 'body', (0.4, 0, 0.53), idle(rot=(0, 3, 6), speed=1.1))
    beak_mask(m, (0.46, 0, 0.56), 0.8)
    m.bone('lance', 'body', (0.3, 0, 0.33), strike(move=(0.2, 0, -0.02)))
    m.tube([(-0.1, 0, 0.34), (0.95, 0, 0.31)], [0.018, 0.018], LACQ_WOOD, sides=7, steps=1)
    m.lathe([(0, 0.4), (0.035, 0.22), (0.07, 0.04), (0, -0.04)], JADE, at=(0.95, 0, 0.31), rot=(0, 92, 0), sides=5, smooth=10)
    m.lathe([(0.02, -0.03), (0.036, 0), (0.02, 0.03)], GOLD, at=(0.9, 0, 0.312), rot=(0, 90, 0), sides=9)
    for s in (1, -1):
        m.bone(f'wing{s}', 'body', (0.12, 0.1 * s, 0.48), idle(rot=(7 * s, 0, 0), speed=1.5, phase=0.6), walk(rot=(5 * s, 0, 0), speed=1.4), strike(rot=(26 * s, 0, -12 * s)))
        spar = [(0.2, 0.1 * s, 0.5), (0.34, 0.42 * s, 0.6), (0.2, 0.86 * s, 0.62), (-0.18, 1.3 * s, 0.52)]
        m.tube(spar, [0.034, 0.028, 0.022, 0.008], LACQ_WOOD, sides=8, steps=14)
        m.sheet([(0.0, 0.0), (0.11, 0.1), (0.1, 0.34), (-0.1, 0.62), (-0.42, 0.84), (-0.2, 0.55), (-0.03, 0.28)], 0.022, JADE, bevel=0.006, plane='xy', at=(0.18, 0.84 * s, 0.622), scale=(1, s, 1), rot=(-9 * s, 0, 0))
        for i in range(9):
            t = i / 8
            y = 0.14 + 0.86 * t
            x = 0.24 + 0.2 * math.sin(t * 2.6) - 0.24 * t * t
            m.feather(0.56 - 0.18 * t, 0.17, (CLOTH, CLOTH, LINEN)[i % 3], at=(x, y * s, 0.5 + 0.13 * math.sin(t * 2.4)), rot=(0, 84, 14 * t * -s), curl=0.05, thick=0.01)
        for i in range(6):
            t = i / 5
            m.box((0.17, 0.12, 0.018), LACQUER, at=(0.2 + 0.09 * math.sin(t * 2.7) - 0.05 * t, (0.18 + 0.52 * t) * s, 0.545 + 0.08 * math.sin(t * 2.2)), rot=(-8 * s, 4, 0), bevel=0.006)
    m.on('body')
    m.bone('tail', 'body', (-0.4, 0, 0.44), idle(rot=(0, 5, 5), speed=1.8), strike(rot=(0, -10, 0)))
    for i, (a, l) in enumerate(((-20, 0.74), (20, 0.74), (-7, 0.92), (7, 0.92))):
        m.feather(l, 0.1, (CLOTH_D, CLOTH_D, CLOTH, CLOTH)[i], at=(-0.4, 0, 0.47), rot=(0, 86, a), curl=0.08, thick=0.01, tip=0.5)
    return m


def huntmaster():
    m = Model('huntmaster', 3.4, seed=37, dust=0.2)
    m.bone('body', 'root', (0, 0, 1.75), idle(move=(0, 0, 0.03), speed=1.0), walk(move=(0, 0, 0.06), speed=2), walk(rot=(2.5, 0, 3)), strike(rot=(0, -4, 0), move=(-0.06, 0, 0)))
    beast(m, 'h', -0.55, 0.42, 1.78, 0.33, 0.36)
    for i, x in enumerate((0.36, -0.52)):
        for s in (1, -1):
            wader_leg(m, f"{'l' if s > 0 else 'r'}{i}", 'body', (x, 0.22 * s, 1.68), (x - 0.24 + 0.06 * i, 0.34 * s, 0.92), (x + 0.12 - 0.12 * i, 0.44 * s, 0.075), (0.5 if s < 0 else 0) + i * 0.25, 0.05, 0.42, 1.15)
    m.on('body')
    barding(m, -0.58, 0.32, 1.78, 0.33, 0.36, rows=4)
    saddle_cloth(m, 0.0, 1.98, 0.37, 0.86, 0.36)
    tail_plumes(m, (-0.66, 0, 1.95), 1.25, count=9, width=0.24, spread=90)
    for s in (1, -1):
        for i in range(5):
            m.feather(0.62 - 0.05 * i, 0.22, (CLOTH, CLOTH_D)[i % 2], at=(0.4 - 0.24 * i, 0.34 * s, 1.85), rot=(10 * s, 16, 90 * s), curl=0.14, thick=0.014)
    m.bone('neck', 'body', (0.44, 0, 1.95), idle(rot=(0, 3, 5), speed=0.7), walk(rot=(0, 5, 0), speed=2), strike(rot=(0, 12, 0)))
    neck_and_mask(m, (0.38, 0, 1.92), (0.82, 0, 2.18), (0.92, 0, 2.62), 0.11, 1.25)
    for s in (1, -1):
        tassel(m, (1.02, 0.12 * s, 2.56), 0.34)
        tassel(m, (0.96, 0.13 * s, 2.5), 0.27)
    m.on('body')
    m.box((0.5, 0.4, 0.08), LEATHER, at=(-0.1, 0, 2.17), bevel=0.03)
    m.tube([(-0.36, -0.2, 2.2), (-0.36, 0, 2.38), (-0.36, 0.2, 2.2)], [0.03, 0.04, 0.03], GOLD, sides=8)
    m.bone('rider', 'body', (-0.08, 0, 2.2), idle(rot=(0, 2.5, 4), speed=0.9), walk(rot=(0, 3, 0), speed=2, phase=1), strike(rot=(0, 10, -10)))
    lift = lambda p: (p[0] - 0.08, p[1], p[2] + 1.3)
    for s in (1, -1):
        m.tube([lift((0, 0.08 * s, 0.93)), lift((0.2, 0.26 * s, 0.86)), lift((0.14, 0.38 * s, 0.56))], [0.07, 0.056, 0.036], LACQUER_S, sides=8)
        m.tube([lift((0.14, 0.38 * s, 0.6)), lift((0.2, 0.4 * s, 0.5))], [0.038, 0.02], TALON, sides=6)
    m.loft([(2.2, 0.12, 0.1, -0.08), (2.35, 0.13, 0.11, -0.08), (2.5, 0.19, 0.14, -0.068), (2.64, 0.2, 0.125, -0.075), (2.71, 0.08, 0.075, -0.08)], LEATHER, sides=14, axis='z', steps=2)
    m.loft([(2.26, 0.135, 0.125, -0.08), (2.42, 0.175, 0.15, -0.08), (2.56, 0.21, 0.158, -0.07), (2.65, 0.18, 0.138, -0.07)], LACQUER, sides=12, start=20, end=160, axis='z', thick=0.022, bevel=0.006)
    m.ball(0.045, SPIRIT, at=(0.1, 0, 2.5))
    m.lathe([(0.3, -0.016), (0.32, 0), (0.3, 0.016), (0.284, 0), (0.3, -0.016)], GOLD, at=(-0.26, 0, 2.8), rot=(0, 78, 0), sides=30)
    feather_skirt(m, (-0.13, 0, 2.66), 0.14, 0.92, rows=3, span=(100, 260), per=8, width=0.2, flare=26, mats=(CLOTH, CLOTH_D, LINEN))
    for s in (1, -1):
        for i in range(3):
            m.feather(0.36, 0.15, (CLOTH, LINEN, CLOTH_D)[i], at=(-0.09, (0.14 + 0.04 * i) * s, 2.68 - 0.03 * i), rot=((48 - i * 7) * s, 6, 0), curl=0.12)
    m.tube([(-0.08, 0, 2.66), (-0.06, 0, 2.9)], [0.062, 0.052], SKIN, sides=9)
    m.tube([(-0.05, 0.19, 2.62), (0.08, 0.32, 2.42), (0.3, 0.26, 2.46)], [0.05, 0.042, 0.03], SKIN, sides=8)
    m.tube([(0.12, 0.31, 2.43), (0.26, 0.27, 2.45)], [0.055, 0.045], LACQUER_S, sides=8, steps=1)
    m.bone('mask', 'rider', (-0.05, 0, 2.9), idle(rot=(0, 3, 9), speed=0.7))
    beak_mask(m, (0.0, 0, 2.94), 1.12)
    m.bone('spear', 'rider', (0.0, -0.2, 2.6), idle(rot=(0, 2, 0), speed=1), strike(rot=(0, 52, 8), move=(0.12, 0, 0)))
    m.tube([(-0.05, -0.19, 2.62), (0.05, -0.38, 2.44), (0.2, -0.34, 2.6)], [0.05, 0.042, 0.03], SKIN, sides=8)
    m.tube([(0.07, -0.39, 2.45), (0.17, -0.35, 2.57)], [0.055, 0.045], LACQUER_S, sides=8, steps=1)
    m.tube([(0.06, -0.34, 1.95), (0.36, -0.34, 3.2)], [0.025, 0.025], LACQ_WOOD, sides=8, steps=2)
    m.lathe([(0.03, -0.03), (0.05, 0), (0.03, 0.03)], GOLD, at=(0.355, -0.34, 3.18), rot=(0, 13, 0), sides=10)
    m.lathe([(0, 0.55), (0.05, 0.3), (0.1, 0.06), (0, -0.05)], SPIRIT, at=(0.36, -0.34, 3.2), rot=(0, 13, 0), sides=5, smooth=10, scale=(1, 0.5, 1))
    m.bone('banner', 'body', (-0.42, 0, 2.1), idle(rot=(2, 2, 0), speed=1.2), walk(rot=(0, 4, 0), speed=2))
    for s in (1, -1):
        m.tube([(-0.44, 0.24 * s, 2.0), (-0.54, 0.3 * s, 3.15)], [0.024, 0.018], LACQ_WOOD, sides=7, steps=2)
        m.lathe([(0, 0.1), (0.03, 0.03), (0.02, 0), (0, 0)], GOLD, at=(-0.54, 0.3 * s, 3.15), sides=8)
        m.feather(0.86, 0.3, CLOTH if s > 0 else LINEN, at=(-0.55, 0.3 * s, 3.08), rot=(0, 10, 0), curl=0.16, thick=0.012, tip=0.9, segments=7)
        m.box((0.03, 0.34, 0.03), GOLD, at=(-0.54, 0.3 * s, 3.09), bevel=0.006)
    return m


PAVING = Mat(0x9C9486, 'stone', wear=0.2)
SLATE = Mat(0x6B6A70, 'stone', wear=0.3)
PHOS = Mat(0x10C468, 'smooth', glow=1.0)
COPPER = Mat(0xB8683A, 'smooth', metal=0.75, wear=0.4)


def terrace(m, r, h, sides=8, turn=22.5, at=(0, 0, 0), mat=PAVING):
    m.lathe([(0, h), (r * 0.95, h), (r, h * 0.8), (r * 1.02, 0)], mat, at=at, rot=(0, 0, turn), sides=sides, smooth=20)
    m.lathe([(r * 0.86, h), (r * 0.87, h + 0.012), (r * 0.905, h + 0.012), (r * 0.915, h)], GOLD, at=at, rot=(0, 0, turn), sides=sides, smooth=20)


def pavilion(m, at, r, h, sides=8, turn=22.5, mats=(CLOTH, LINEN), sag=0.16, trim=GOLD):
    """Sagging cloth roof in alternating panels with a scalloped feather hem."""
    import bmesh
    x, y, z = at
    for k in range(sides):
        a0, a1 = (math.radians(turn + 360 / sides * (k + d)) for d in (0, 1))
        bm = bmesh.new()
        rows = []
        for i in range(7):
            t = i / 6
            q = t * r
            zz = h * (1 - t) ** 1.5
            row = []
            for j in range(5):
                a = a0 + (a1 - a0) * j / 4
                dip = math.sin(j / 4 * math.pi) * sag * t * h * 0.5
                flat = math.cos((a1 - a0) / 2) / math.cos(a - (a0 + a1) / 2)
                row.append(bm.verts.new((x + math.cos(a) * q * flat, y + math.sin(a) * q * flat, z + zz - dip)) if q > 0 else None)
            rows.append(row)
        top = bm.verts.new((x, y, z + h))
        for i in range(6):
            for j in range(4):
                a, b, c, d = rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]
                bm.faces.new((top, d, c) if i == 0 else (a, d, c, b))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.z for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.03)
        m._emit(bm, mats[k % len(mats)], smooth=40)
        m.tube([(x + math.cos(a0) * r * t, y + math.sin(a0) * r * t, z + h * max(0, 1 - t) ** 1.5 + 0.015) for t in (0.0, 0.25, 0.5, 0.75, 1.04)], [0.026, 0.022], trim, sides=6, steps=10)
        n = max(2, round(r * 2.2))
        for j in range(n):
            a = a0 + (a1 - a0) * (j + 0.5) / n
            flat = math.cos((a1 - a0) / 2) / math.cos(a - (a0 + a1) / 2)
            m.feather(0.13 + r * 0.1, r * 0.75 / n, mats[(k + 1) % len(mats)], at=(x + math.cos(a) * r * flat * 0.995, y + math.sin(a) * r * flat * 0.995, z - math.sin((j + 0.5) / n * math.pi) * sag * h * 0.5 + 0.02), rot=(0, -6, math.degrees(a) + 180), curl=-0.12, thick=0.01, segments=3)


def finial(m, at, s=1.0):
    x, y, z = at
    m.lathe([(0.07 * s, 0), (0.09 * s, 0.04 * s), (0.03 * s, 0.1 * s), (0.05 * s, 0.16 * s), (0.02 * s, 0.22 * s), (0, 0.42 * s)], GOLD, at=at, sides=12)


def hoop(m, at, r, w=0.03, turn=0, tilt=0):
    m.lathe([(r - w, -w * 0.7), (r, -w), (r + w, 0), (r, w), (r - w, w * 0.7), (r - w, -w * 0.7)], GOLD, at=at, rot=(90, tilt, turn), sides=36)


def standard(m, name, at, h, mat=CLOTH, length=0.8, width=0.3, phase=0.0):
    x, y, z = at
    m.on('root').tube([(x, y, z), (x, y, z + h)], [0.032, 0.022], LACQ_WOOD, sides=7, steps=1)
    finial(m, (x, y, z + h), 0.55)
    m.box((0.035, width * 1.15, 0.03), GOLD, at=(x, y, z + h - 0.06), bevel=0.006)
    m.bone(name, 'root', (x, y, z + h - 0.06), idle(rot=(1, 7, 0), speed=1.5, phase=phase))
    m.feather(length, width, mat, at=(x + 0.02, y, z + h - 0.07), rot=(0, 5, 0), curl=0.1, thick=0.012, tip=0.95, segments=7)
    m.on('root')


def brazier(m, at, s=1.0):
    x, y, z = at
    for k in range(3):
        a = k * 2.094
        m.tube([(x + math.cos(a) * 0.12 * s, y + math.sin(a) * 0.12 * s, z), (x + math.cos(a) * 0.05 * s, y + math.sin(a) * 0.05 * s, z + 0.3 * s)], [0.014 * s, 0.014 * s], GOLD, sides=5, steps=1)
    m.lathe([(0, 0.28 * s), (0.08 * s, 0.3 * s), (0.14 * s, 0.4 * s), (0.12 * s, 0.4 * s), (0.0, 0.36 * s)], GOLD, at=at, sides=12)
    m.lathe([(0.1 * s, 0.38 * s), (0.07 * s, 0.48 * s), (0, 0.62 * s)], SPIRIT, at=at, sides=6, smooth=10)


def steps_front(m, x, w, h, n=3):
    for i in range(n):
        m.box((0.22, w, h * (n - i) / (n + 0.3)), PAVING, at=(x + 0.11 + i * 0.2, 0, h * (n - i) / (n + 0.3) / 2), bevel=0.015)


def post(m, at, h, r=0.05):
    x, y, z = at
    m.tube([(x, y, z), (x, y, z + h)], [r, r * 0.85], LACQ_WOOD, sides=9, steps=1)
    m.lathe([(r * 1.5, 0), (r * 1.6, 0.05), (r, 0.1)], GOLD, at=(x, y, z), sides=9)
    m.lathe([(r * 0.95, 0), (r * 1.4, 0.03), (r * 0.95, 0.06)], GOLD, at=(x, y, z + h * 0.8), sides=9)


def highcamp():
    m = Model('highcamp', 4.2, seed=71, dust=0.3)
    terrace(m, 2.4, 0.2)
    terrace(m, 1.95, 0.2, at=(0, 0, 0.2))
    steps_front(m, 1.86, 1.1, 0.38, 3)
    for k in range(8):
        a = math.radians(45 * k + 22.5)
        post(m, (math.cos(a) * 1.55, math.sin(a) * 1.55, 0.4), 1.05, 0.06)
    for k in range(1, 8):
        a = 45 * k
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.box((0.05, 1.0, 0.85), LACQUER if k % 2 else LINEN, at=(c * 1.36, s * 1.36, 0.84), rot=(0, 0, a), bevel=0.015)
    pavilion(m, (0, 0, 1.42), 1.98, 0.85)
    for k in range(8):
        a = math.radians(45 * k + 22.5)
        post(m, (math.cos(a) * 0.82, math.sin(a) * 0.82, 1.85), 0.52, 0.04)
        m.box((0.03, 0.5, 0.4), LACQUER, at=(math.cos(a + 0.39) * 0.74, math.sin(a + 0.39) * 0.74, 2.06), rot=(0, 0, 45 * k + 45), bevel=0.01)
    pavilion(m, (0, 0, 2.36), 1.16, 0.7, mats=(LINEN, CLOTH))
    m.tube([(0, 0, 2.9), (0, 0, 3.45)], [0.06, 0.045], LACQ_WOOD, sides=9, steps=1)
    finial(m, (0, 0, 3.0), 0.7)
    m.bone('hoop', 'root', (0, 0, 3.72), spin((0, 0, 1), 0.5))
    hoop(m, (0, 0, 3.72), 0.38, 0.035)
    m.lathe([(0, -0.22), (0.1, 0), (0, 0.22)], SPIRIT, at=(0, 0, 3.72), sides=6, smooth=10)
    m.on('root')
    beak_mask(m, (1.52, 0, 1.52), 1.25)
    for i, a in enumerate((35, -35, 125, -125)):
        r = math.radians(a)
        standard(m, f'flag{i}', (math.cos(r) * 2.1, math.sin(r) * 2.1, 0.2), 1.85, CLOTH if i % 2 else LINEN, 1.05, 0.34, i)
    for s in (1, -1):
        brazier(m, (1.82, 0.78 * s, 0.4), 1.1)
    for i, (x, y) in enumerate(((-1.7, 0.5), (-1.55, -0.75), (-0.6, 1.72))):
        m.lathe([(0, 0.3), (0.05, 0.3), (0.06, 0.26), (0.12, 0.2), (0.13, 0.08), (0.08, 0)], (COPPER, LACQUER_S, COPPER)[i], at=(x, y, 0.4), sides=12, smooth=50)
    return m


def cairn():
    m = Model('cairn', 1.9, seed=72, dust=0.35)
    terrace(m, 0.92, 0.12)
    z = 0.1
    for i, (r, k, dx, dy) in enumerate(((0.55, 0.52, 0, 0), (0.44, 0.55, 0.05, -0.03), (0.34, 0.6, -0.04, 0.04), (0.25, 0.66, 0.03, 0.0), (0.17, 0.75, -0.02, 0.02))):
        m.rock(r, (SLATE, PAVING)[i % 2], at=(dx, dy, z + r * k * 0.86), scale=(1.1, 1.0, k), seed=i + 20, detail=3)
        z += r * k * 1.62
    m.lathe([(0, 0), (0.07, 0.14), (0, 0.34)], SPIRIT, at=(0, 0, z - 0.02), sides=5, smooth=10)
    m.tube([(0.5 * math.cos(a), 0.47 * math.sin(a), 0.62 + 0.03 * math.sin(a * 3)) for a in (i * 0.628 for i in range(11))], [0.022, 0.022], CLOTH, sides=6, steps=30)
    for i in range(6):
        a = i * 1.047 + 0.3
        m.bone(f'ribbon{i}', 'root', (0.5 * math.cos(a), 0.47 * math.sin(a), 0.62), idle(rot=(6, 6, 0), speed=1.7, phase=i))
        m.feather(0.36, 0.1, (CLOTH, LINEN)[i % 2], at=(0.52 * math.cos(a), 0.49 * math.sin(a), 0.62), rot=(0, 10, math.degrees(a) + 180), curl=0.15, thick=0.008)
    m.on('root')
    for a in (0.6, 2.7, 4.5):
        m.rock(0.13, SLATE, at=(math.cos(a) * 0.75, math.sin(a) * 0.75, 0.16), scale=(1.1, 1, 0.7), seed=int(a * 10))
    brazier(m, (0.68, -0.05, 0.12), 0.7)
    return m


def ring():
    m = Model('ring', 2.3, seed=73, dust=0.3)
    terrace(m, 1.42, 0.16, sides=12, turn=0)
    m.lathe([(0, 0.0), (0.8, 0.0), (0.8, 0.02), (0, 0.02)], Mat(0xC9A877, 'hide'), at=(0, 0, 0.165), sides=24)
    m.lathe([(0.8, 0.165), (0.82, 0.21), (0.9, 0.21), (0.92, 0.165)], JADE, sides=24)
    for k in range(9):
        a = math.radians(40 * k + 60)
        if abs((40 * k + 60 + 180) % 360 - 180) < 25:
            continue
        x, y = math.cos(a) * 1.14, math.sin(a) * 1.14
        h = 0.78 + 0.2 * (k % 2)
        m.box((0.24, 0.32, h), SLATE, at=(x, y, 0.16 + h / 2), rot=(0, 0, math.degrees(a)), bevel=0.04, taper=(0.72, 0.72))
        m.box((0.03, 0.1, h * 0.5), JADE, at=(x - math.cos(a) * 0.115, y - math.sin(a) * 0.115, 0.2 + h * 0.45), rot=(0, 0, math.degrees(a)), bevel=0.0)
        m.feather(0.42, 0.2, CLOTH if k % 2 else LINEN, at=(x + math.cos(a) * 0.13, y + math.sin(a) * 0.13, 0.14 + h), rot=(0, -6, math.degrees(a) + 180), curl=-0.05, thick=0.012, tip=0.9)
    m.bone('gate', 'root', (-0.35, 0, 1.3), idle(move=(0, 0, 0.02), speed=1.2))
    hoop(m, (-0.35, 0, 1.28), 0.86, 0.055, turn=90)
    m.lathe([(0.74, -0.012), (0.76, 0), (0.74, 0.012)], SPIRIT, at=(-0.35, 0, 1.28), rot=(90, 0, 90), sides=36)
    for k in range(5):
        a = math.radians(30 + 30 * k)
        m.horn([(-0.35, math.cos(a) * 0.9, 1.28 + math.sin(a) * 0.9), (-0.38, math.cos(a) * 1.02, 1.28 + math.sin(a) * 1.02), (-0.44, math.cos(a) * 1.2, 1.28 + math.sin(a) * 1.2)], 0.05, JADE, sides=5)
    m.on('root')
    for s in (1, -1):
        m.box((0.36, 0.3, 0.42), SLATE, at=(-0.35, 0.8 * s, 0.36), bevel=0.05, taper=(0.8, 0.8))
        m.tube([(0.35, 0.62 * s, 0.18), (0.35, 0.62 * s, 1.1)], [0.018, 0.018], LACQ_WOOD, sides=6, steps=1)
        crescent(m, (0.33, 0.62 * s, 1.08), 0.42)
        brazier(m, (1.12, 0.36 * s, 0.16), 0.9)
    return m


def still():
    m = Model('still', 2.3, seed=74, dust=0.3)
    terrace(m, 1.4, 0.14)
    m.lathe([(0.62, 0.0), (0.66, 0.1), (0.5, 0.2)], SLATE, at=(0, 0, 0.14), sides=14)
    m.lathe([(0, 0.0), (0.46, 0.04), (0.58, 0.3), (0.5, 0.62), (0.26, 0.84), (0.15, 1.1), (0.2, 1.22), (0.12, 1.36), (0, 1.4)], COPPER, at=(0, 0, 0.3), sides=22, smooth=55)
    for z, r in ((0.5, 0.56), (0.86, 0.55), (1.16, 0.24), (1.5, 0.21)):
        m.lathe([(r, -0.025), (r + 0.04, 0), (r, 0.025)], GOLD, at=(0, 0, z), sides=22)
    for k in range(6):
        a = math.radians(60 * k)
        m.cyl(0.09, 0.09, 0.05, PHOS, at=(math.cos(a) * 0.57, math.sin(a) * 0.57, 0.68), rot=(0, 90, 60 * k), sides=12, bevel=0)
        m.lathe([(0.09, -0.02), (0.115, 0), (0.09, 0.02)], GOLD, at=(math.cos(a) * 0.585, math.sin(a) * 0.585, 0.68), rot=(0, 90, 60 * k), sides=12)
    m.tube([(0, 0, 1.66), (0.2, 0.1, 1.86), (0.6, 0.35, 1.74), (0.82, 0.55, 1.3)], [0.1, 0.075, 0.055, 0.045], COPPER, sides=9, steps=14)
    coil = [(0.82 + math.cos(t * 0.9) * 0.17, 0.55 + math.sin(t * 0.9) * 0.17, 1.3 - t * 0.032) for t in range(0, 26)]
    m.tube(coil, [0.03, 0.03], COPPER, sides=6, steps=70)
    m.lathe([(0, 0), (0.2, 0.02), (0.24, 0.14), (0.16, 0.28), (0.08, 0.34), (0.1, 0.4)], PHOS, at=(0.82, 0.55, 0.14), sides=14, smooth=60)
    for i, (x, y, r) in enumerate(((-0.85, 0.5, 0.17), (-0.55, 0.86, 0.13), (0.3, -0.98, 0.15), (-0.1, -1.02, 0.12))):
        m.lathe([(0, 0), (r, 0.03), (r * 1.1, r), (r * 0.5, r * 1.9), (r * 0.4, r * 2.3), (r * 0.55, r * 2.4), (0, r * 2.4)], PHOS if i % 2 else LACQUER_S, at=(x, y, 0.14), sides=12, smooth=60)
        m.lathe([(r * 0.45, -0.015), (r * 0.62, 0), (r * 0.45, 0.015)], GOLD, at=(x, y, 0.14 + r * 2.1), sides=12)
    for a in (150, 210, -60):
        r = math.radians(a)
        post(m, (math.cos(r) * 1.12, math.sin(r) * 1.12, 0.14), 1.5, 0.04)
    m.bone('awning', 'root', (-0.6, -0.2, 1.7), idle(rot=(1.5, 1.5, 0), speed=1.1))
    pavilion(m, (-0.42, -0.24, 1.6), 0.98, 0.42, sides=6, turn=30, mats=(CLOTH, LINEN))
    finial(m, (-0.42, -0.24, 1.98), 0.5)
    m.on('root')
    return m


def kennel():
    m = Model('kennel', 2.9, seed=75, dust=0.35)
    terrace(m, 1.92, 0.14, sides=8)
    m.lathe([(0, 0), (1.05, 0), (1.05, 0.015), (0, 0.015)], Mat(0xB79A6A, 'hide'), at=(0.45, 0, 0.145), sides=20)
    for k in range(11):
        a = math.radians(-125 + 25 * k)
        if abs(-125 + 25 * k) < 20:
            continue
        x, y = math.cos(a) * 1.6 + 0.06, math.sin(a) * 1.6
        m.tube([(x, y, 0.12), (x * 1.02, y * 1.02, 0.86)], [0.045, 0.035], LACQ_WOOD, sides=7, steps=1)
        m.horn([(x * 1.02, y * 1.02, 0.84), (x * 1.05, y * 1.05, 1.0), (x * 0.98, y * 0.98, 1.14)], 0.04, MASK, sides=6)
    for z in (0.42, 0.7):
        for lo, hi in ((-125, -25), (25, 125)):
            m.tube([(math.cos(math.radians(a)) * 1.61 + 0.06, math.sin(math.radians(a)) * 1.61, z) for a in range(lo, hi + 1, 20)], [0.026, 0.026], LACQ_WOOD, sides=6, steps=12)
    m.box((1.1, 2.1, 0.95), LACQUER, at=(-1.0, 0, 0.6), bevel=0.05)
    m.box((1.16, 2.16, 0.14), GOLD, at=(-1.0, 0, 0.2), bevel=0.03)
    for y in (-0.62, 0, 0.62):
        m.sheet([(-0.24, 0), (0.24, 0), (0.24, 0.42), (0.13, 0.6), (0, 0.66), (-0.13, 0.6), (-0.24, 0.42)], 0.04, Mat(0x1A1518, 'smooth'), plane='yz', at=(-0.44, y, 0.15))
        m.tube([(-0.42, y - 0.25, 0.15), (-0.42, y - 0.25, 0.55), (-0.42, y, 0.84), (-0.42, y + 0.25, 0.55), (-0.42, y + 0.25, 0.15)], [0.03, 0.03], GOLD, sides=6, steps=14)
    pavilion(m, (-0.98, 0, 1.08), 1.3, 0.62, sides=6, turn=0, mats=(CLOTH, LINEN))
    for s in (1, -1):
        post(m, (-0.95, 0.42 * s, 1.35), 1.15, 0.05)
    m.box((0.5, 1.3, 0.07), LACQ_WOOD, at=(-0.95, 0, 2.42), bevel=0.02)
    for x in (-1.15, -0.75):
        m.tube([(x, -0.62, 2.62), (x, 0.62, 2.62)], [0.02, 0.02], GOLD, sides=6, steps=1)
    m.bone('perch', 'root', (-0.95, 0, 2.6), idle(rot=(3, 2, 0), speed=1.3))
    for s in (1, -1):
        for i in range(5):
            m.feather(0.72 - 0.08 * i, 0.15, (CLOTH, CLOTH_D, LINEN)[i % 3], at=(-0.95 - 0.07 * i, 0.1 * s, 2.72), rot=(68 * s, 0, -10 * i * s), curl=0.05, thick=0.01)
    m.loft([(-1.35, 0.03, 0.03, 2.7), (-0.95, 0.09, 0.08, 2.72), (-0.6, 0.04, 0.04, 2.74)], LACQUER_S, sides=9, steps=2)
    m.on('root')
    m.lathe([(0, 0.02), (0.2, 0.02), (0.26, 0.16), (0.22, 0.17), (0.18, 0.06)], COPPER, at=(0.6, 0.5, 0.15), sides=14)
    beak_mask(m, (-0.34, 0, 1.14), 0.8)
    for s in (1, -1):
        m.horn([(-0.4, 0.12 * s, 1.24), (-0.36, 0.4 * s, 1.44), (-0.42, 0.46 * s, 1.78)], 0.05, LACQ_WOOD, sides=7)
        brazier(m, (1.55, 0.72 * s, 0.13), 0.9)
    return m


def totem():
    m = Model('totem', 3.3, seed=76, dust=0.3)
    terrace(m, 0.9, 0.16)
    m.lathe([(0.42, 0), (0.44, 0.2), (0.3, 0.3)], SLATE, at=(0, 0, 0.16), sides=8, smooth=20)
    m.tube([(0, 0, 0.3), (0, 0, 2.3)], [0.17, 0.12], LACQ_WOOD, sides=10, steps=3)
    for i, z in enumerate((0.62, 1.12, 1.62)):
        beak_mask(m, (0.12, 0, z), 0.78 - i * 0.08, crest=False)
        m.lathe([(0.15, -0.03), (0.21, 0), (0.15, 0.03)], GOLD, at=(0, 0, z + 0.24), sides=12)
        for s in (1, -1):
            for j in range(3):
                m.feather(0.34 - 0.05 * j, 0.12, (CLOTH, CLOTH_D, LINEN)[j], at=(-0.04, 0.12 * s, z + 0.12 - 0.02 * j), rot=((74 - 22 * j) * s, 0, 0), curl=0.08, thick=0.01)
    m.bone('eye', 'root', (0, 0, 2.62), idle(move=(0, 0, 0.03), speed=1.5), strike(move=(-0.08, 0, 0)))
    hoop(m, (0, 0, 2.66), 0.4, 0.045, turn=90)
    m.ball(0.23, MASK, at=(0, 0, 2.66), detail=3)
    m.ball(0.15, LACQUER_S, at=(0.12, 0, 2.66), detail=3)
    m.ball(0.095, SPIRIT, at=(0.2, 0, 2.66), detail=2)
    for k in range(6):
        a = math.radians(60 * k)
        m.tube([(0, math.cos(a) * 0.2, 2.66 + math.sin(a) * 0.2), (0, math.cos(a) * 0.4, 2.66 + math.sin(a) * 0.4)], [0.02, 0.02], GOLD, sides=5, steps=1)
    for k in range(5):
        a = math.radians(30 + 30 * k)
        m.horn([(0, math.cos(a) * 0.42, 2.66 + math.sin(a) * 0.42), (-0.02, math.cos(a) * 0.52, 2.66 + math.sin(a) * 0.52), (-0.08, math.cos(a) * 0.68, 2.66 + math.sin(a) * 0.68)], 0.04, JADE, sides=5)
    m.on('root')
    m.lathe([(0.12, 0), (0.18, 0.05), (0.08, 0.12)], GOLD, at=(0, 0, 2.2), sides=12)
    for k in range(3):
        a = k * 2.094 + 1.047
        m.rock(0.14, SLATE, at=(math.cos(a) * 0.66, math.sin(a) * 0.66, 0.2), scale=(1, 1, 0.8), seed=k + 40)
    return m


def reliquary():
    m = Model('reliquary', 2.5, seed=77, dust=0.3)
    terrace(m, 1.42, 0.16)
    terrace(m, 1.12, 0.16, at=(0, 0, 0.16))
    steps_front(m, 1.05, 0.7, 0.3, 2)
    m.box((1.1, 1.1, 0.9), LACQUER, at=(-0.05, 0, 0.77), bevel=0.04)
    for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        post(m, (-0.05 + 0.72 * a, 0.72 * b, 0.32), 1.0, 0.05)
    m.sheet([(-0.2, 0), (0.2, 0), (0.2, 0.42), (0, 0.6), (-0.2, 0.42)], 0.05, SPIRIT, plane='yz', at=(0.5, 0, 0.34))
    m.tube([(0.52, -0.22, 0.34), (0.52, -0.22, 0.76), (0.52, 0, 0.97), (0.52, 0.22, 0.76), (0.52, 0.22, 0.34)], [0.03, 0.03], GOLD, sides=6, steps=14)
    pavilion(m, (-0.05, 0, 1.32), 1.2, 0.5, sides=4, turn=45, mats=(LACQUER,), sag=0.06)
    m.box((0.5, 0.5, 0.3), LACQUER, at=(-0.05, 0, 1.78), bevel=0.03)
    pavilion(m, (-0.05, 0, 1.92), 0.62, 0.36, sides=4, turn=45, mats=(CLOTH,), sag=0.06)
    finial(m, (-0.05, 0, 2.24), 0.7)
    for s in (1, -1):
        beak_mask(m, (0.46, 0.4 * s, 1.0), 0.5, crest=False)
        m.lathe([(0.0, 0.0), (0.12, 0.05), (0.1, 0.4), (0, 0.44)], JADE, at=(0.95, 0.75 * s, 0.32), sides=6, smooth=10)
        m.lathe([(0.16, 0), (0.17, 0.06), (0.1, 0.1)], GOLD, at=(0.95, 0.75 * s, 0.32), sides=8)
        for x in (-0.35, 0.1):
            m.lathe([(0, -0.02), (0.13, -0.015), (0.13, 0.015), (0, 0.02)], GOLD, at=(x, 0.565 * s, 0.86), rot=(90, 0, 0), sides=16)
            m.ball(0.06, SPIRIT, at=(x, 0.58 * s, 0.86), scale=(1, 0.4, 1))
    standard(m, 'flag', (-1.05, 0.85, 0.16), 1.6, CLOTH, 0.8, 0.28)
    return m


BUILDINGS = [highcamp, cairn, ring, still, kennel, totem, reliquary]
UNITS = [bearer, glaive, longbow, caller, harrow, shrike, huntmaster]
