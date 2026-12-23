"""The Gloam: trilobite, pill-bug, stag beetle and ash moth, grown into a nest that walks."""
import math

from kit import CARGO, Mat, Model, idle, spin, strike, walk, work

SHELL = Mat(0x3A5563, 'chitin', wear=0.9)
SHELL_D = Mat(0x2B3346, 'chitin', wear=0.9)
SHELL_V = Mat(0x43395A, 'chitin', wear=0.9)
LIP = Mat(0x8C8FA0, 'smooth', wear=0.4)
RIM = Mat(0xDADADA, 'smooth', team=1, wear=0.2)
FLESH = Mat(0x8A2F6B, 'flesh')
MEAT = Mat(0x5C2550, 'flesh')
SEAM = Mat(0xFF4FC4, 'smooth', glow=1.3)
EYE = Mat(0xFF7ADB, 'smooth', glow=3.0)
IVORY = Mat(0xE2D3B2, 'bone', wear=0.2)
LIMB = Mat(0x4A4152, 'chitin', wear=0.5)
SILK = Mat(0xB9A9C4, 'cloak')


def flank(m, a, b, w, h, lift, power, side, reach=66, depth=0.62, profile=((0, 1.17, 1.15), (0.16, 1.15, 1.135), (0.55, 1.02, 1.02), (1, 0.84, 0.86))):
    """Team colour as a claw mark: broad at the hem of the shell, tapering as it climbs the side."""
    def at(t, angle):
        for (t0, w0, h0), (t1, w1, h1) in zip(profile, profile[1:]):
            if t <= t1:
                k = (t - t0) / (t1 - t0)
                kw, kh = w0 + (w1 - w0) * k, h0 + (h1 - h0) * k
                break
        c, s = math.cos(angle), math.sin(angle)
        return (a + (b - a) * t, side * math.copysign(abs(c) ** (2 / power), c) * w * kw * 1.012, math.copysign(abs(s) ** (2 / power), s) * h * kh * 1.012 + lift)
    rows = []
    for i in range(9):
        k = i / 8
        angle = math.radians(-2 + reach * k)
        lead = 0.03 + 0.1 * k * k
        rows.append((at(lead, angle), at(lead + depth * (1 - k) ** 0.75 + 0.012, angle)))
    m.marking(rows, RIM)


def plates(m, x0, x1, count, width, height, lift, mat=SHELL, overlap=1.5, taper=lambda t: 1.0, rim=True, arc=(-6, 186), bone=None, sides=16, spines=0.0, crest=0.0, power=2.3, tone=None):
    """Overlapping dorsal tergites from tail (x0) to neck (x1): flared hems, side points and a dorsal crest."""
    step = (x1 - x0) / count
    for i in range(count):
        t = (i + 0.5) / count
        k = taper(t)
        w, h = width * k, height * k
        a = x0 + step * i - step * (overlap - 1)
        b = x0 + step * (i + 1)
        if bone:
            m.on(bone(i))
        shell = tone(i) if tone else mat
        m.loft([(a, w * 1.17, h * 1.15, lift, power), (a + (b - a) * 0.16, w * 1.15, h * 1.135, lift, power), (a + (b - a) * 0.55, w * 1.02, h * 1.02, lift, power), (b, w * 0.84, h * 0.86, lift, power)],
               shell, sides=sides, start=arc[0], end=arc[1], thick=0.014 + width * 0.035, bevel=0.005, smooth=48)
        if rim:
            m.loft([(a - 0.004, w * 1.18, h * 1.16, lift, power), (a + step * 0.09, w * 1.172, h * 1.15, lift, power)], LIP, sides=sides, start=arc[0], end=arc[1], thick=0.008, smooth=60)
            for s in (1, -1):
                flank(m, a, b, w, h, lift, power, s)
        for s in (1, -1):
            if spines:
                y = w * 1.12 * s
                m.horn([(a + step * 0.7, y * 0.93, lift + h * 0.12), (a + step * 0.2, y * 1.16, lift + h * 0.02), (a - step * 0.55, y * 1.3, lift - h * 0.08)], spines * k, IVORY, sides=6)
        if crest:
            z = lift + h * 1.06
            m.horn([(a + step * 0.75, 0, z - 0.02), (a + step * 0.3, 0, z + crest * k * 0.9), (a - step * 0.5, 0, z + crest * k * 1.5)], crest * 0.24 * k + 0.006, IVORY, sides=6)


def limb(m, name, parent, hip, knee, foot, phase, r, lift, stride, mat=LIMB):
    m.leg(name, parent, hip, knee, foot, phase, lift=lift, stride=stride)
    crown = tuple(a * 0.45 + b * 0.55 + c for a, b, c in zip(hip, knee, (0, 0, r * 0.7)))
    m.on(f'{name}_a').tube([hip, crown, knee], [r * 1.0, r * 1.45, r * 0.7], mat, sides=8, flat=1.2)
    m.on(f'{name}_b').ball(r * 0.82, MEAT, at=knee, detail=1)
    mid = tuple(a + (b - a) * 0.28 for a, b in zip(knee, foot))
    low = tuple(a + (b - a) * 0.66 for a, b in zip(knee, foot))
    m.tube([knee, mid, low], [r * 0.7, r * 1.3, r * 0.7], mat, sides=8, flat=1.2)
    m.tube([tuple(a + (b - a) * 0.58 for a, b in zip(knee, foot)), low, foot], [r * 0.5, r * 0.72, 0.002], IVORY, sides=7)
    m.horn([mid, tuple(a + b for a, b in zip(mid, (-r * 0.9, 0, r * 1.1))), tuple(a + b for a, b in zip(mid, (-r * 2.4, 0, r * 1.6)))], r * 0.42, IVORY, sides=5)


def fangs(m, x, y, z, length, r, droop=0.32, spread=0.42):
    for s in (1, -1):
        m.horn([(x, y * s, z), (x + length * 0.5, (y + length * spread) * s, z - length * 0.08), (x + length * 0.9, (y + length * spread * 0.55) * s, z - length * droop * 0.7), (x + length * 1.02, y * 0.3 * s, z - length * droop)], r, IVORY, sides=8)


def eyes(m, x, y, z, r):
    for s in (1, -1):
        for dx, dy, dz, k in ((0, 0, 0, 1), (-0.9, 0.9, 0.8, 0.7), (-0.4, 1.3, -0.5, 0.6), (0.5, -0.8, 0.9, 0.55)):
            m.ball(r * k, EYE, at=(x + dx * r, (y + dy * r) * s, z + dz * r), detail=1)


def gills(m, xs, y, z, r):
    for x in xs:
        for s in (1, -1):
            m.ball(r, SEAM, at=(x, y * s, z), scale=(1.5, 0.5, 0.7), detail=1)


def dome(t, peak=0.62, low=0.5):
    """Width along the body, 0 at the tail and 1 at the neck, fullest at `peak`."""
    k = t / peak if t < peak else 1 - (t - peak) / (1 - peak) * 0.35
    return low + (1 - low) * math.sin(min(1, max(0, k)) * math.pi / 2)


def feelers(m, at, length, spread=0.5, r=0.009):
    x, y, z = at
    for s in (1, -1):
        m.tube([(x, y * s, z), (x + length * 0.4, (y + length * spread * 0.6) * s, z + length * 0.45), (x + length, (y + length * spread) * s, z + length * 0.4)], [r, r * 0.7, r * 0.3], LIMB, sides=5)


def gnaw():
    m = Model('gnaw', 0.62, seed=21)
    m.bone('body', 'root', (0, 0, 0.22), idle(move=(0, 0, 0.012), speed=2.4), walk(move=(0, 0, 0.018), speed=2), walk(rot=(4, 0, 4)), work(rot=(0, 9, 0), speed=9), strike(move=(0.1, 0, 0.02), rot=(0, 10, 0)))
    m.loft([(-0.42, 0.05, 0.05, 0.22), (-0.28, 0.17, 0.13, 0.22), (-0.04, 0.215, 0.15, 0.23), (0.16, 0.18, 0.12, 0.22), (0.27, 0.1, 0.07, 0.2)], FLESH, sides=14, steps=2)
    plates(m, -0.42, 0.15, 4, 0.225, 0.235, 0.22, taper=lambda t: dome(t, 0.6, 0.55), spines=0.02, tone=lambda i: SHELL_V if i % 2 else SHELL)
    gills(m, (-0.22, -0.06, 0.1), 0.215, 0.17, 0.024)
    for n, (x, reach) in enumerate(((0.13, 0.13), (-0.04, 0.0), (-0.21, -0.15))):
        for s in (1, -1):
            limb(m, f"{'l' if s > 0 else 'r'}{n}", 'body', (x, 0.14 * s, 0.17), (x + reach * 0.6, 0.31 * s, 0.25), (x + reach * 1.3, 0.38 * s, 0.0), n * 0.5 + (0.5 if s < 0 else 0), 0.036, 0.08, 0.28)
    m.bone('sac', 'body', (-0.2, 0, 0.36), CARGO, idle(move=(0, 0, 0.01), speed=4))
    m.ball(0.13, Mat(0xC96BFF, 'flesh', glow=0.35), at=(-0.2, 0.09, 0.44), scale=(1, 0.9, 0.85))
    m.ball(0.11, Mat(0xC96BFF, 'flesh', glow=0.35), at=(-0.09, -0.09, 0.45), scale=(1, 0.9, 0.85))
    m.rock(0.07, Mat(0x8FA6C4, 'stone', metal=0.4), at=(-0.16, -0.02, 0.53), seed=3)
    m.bone('head', 'body', (0.17, 0, 0.23), idle(rot=(0, 5, 7), speed=1.9), work(rot=(0, 24, 0), speed=9), strike(rot=(0, -16, 0)))
    m.loft([(0.1, 0.155, 0.12, 0.215), (0.24, 0.165, 0.11, 0.21), (0.36, 0.1, 0.065, 0.19)], MEAT, sides=12, steps=2)
    m.loft([(0.07, 0.2, 0.185, 0.21), (0.24, 0.195, 0.17, 0.21), (0.36, 0.12, 0.1, 0.2), (0.41, 0.04, 0.03, 0.2)], SHELL_V, sides=14, start=0, end=180, thick=0.022, bevel=0.005)
    eyes(m, 0.375, 0.075, 0.245, 0.02)
    m.tube([(0.1, 0, 0.392), (0.24, 0, 0.385), (0.37, 0, 0.3)], [0.016, 0.022, 0.008], LIP, sides=6)
    for s in (1, -1):
        m.bone(f'jaw{s}', 'head', (0.32, 0.08 * s, 0.15), work(rot=(0, 0, 26 * s), speed=9), strike(rot=(0, 0, 24 * s)))
        m.sheet([(0, -0.03), (0.13, -0.085), (0.27, -0.055), (0.31, 0.02), (0.22, 0.0), (0.12, 0.03), (0.0, 0.045)], 0.04, IVORY, bevel=0.01, plane='xy', at=(0.32, 0.1 * s, 0.13), scale=(1, -s, 1), rot=(0, 10, 0))
    feelers(m.on('head'), (0.33, 0.04, 0.27), 0.22)
    return m


def skitter():
    m = Model('skitter', 0.6, seed=4)
    m.bone('body', 'root', (0, 0, 0.22), idle(move=(0, 0, 0.012), speed=3), walk(move=(0, 0, 0.02), speed=2), walk(rot=(4, 0, 6)), strike(move=(0.22, 0, 0.09), rot=(0, 16, 0)))
    m.loft([(-0.38, 0.03, 0.03, 0.21), (-0.2, 0.11, 0.08, 0.21), (0.04, 0.16, 0.1, 0.22), (0.2, 0.12, 0.08, 0.22)], MEAT, sides=12, steps=2)
    plates(m, -0.4, 0.2, 5, 0.205, 0.165, 0.215, taper=lambda t: dome(t, 0.75, 0.34), spines=0.018, crest=0.075, tone=lambda i: SHELL if i % 2 else SHELL_D)
    gills(m, (-0.12, 0.0, 0.12), 0.15, 0.16, 0.017)
    for n, (x, reach) in enumerate(((0.05, 0.05), (-0.07, -0.08), (-0.18, -0.2))):
        for s in (1, -1):
            limb(m, f"{'l' if s > 0 else 'r'}{n}", 'body', (x, 0.1 * s, 0.19), (x + reach * 0.7, 0.29 * s, 0.33), (x + reach * 1.5, 0.39 * s, 0.0), n * 0.5 + (0.5 if s < 0 else 0), 0.029, 0.11, 0.42)
    m.bone('head', 'body', (0.2, 0, 0.23), idle(rot=(0, 5, 8), speed=2.2), strike(rot=(0, -26, 0)))
    m.loft([(0.13, 0.13, 0.1, 0.21), (0.25, 0.135, 0.095, 0.21), (0.36, 0.075, 0.05, 0.195)], MEAT, sides=12, steps=2)
    m.loft([(0.1, 0.2, 0.155, 0.21, 2.0), (0.2, 0.19, 0.15, 0.21, 2.0), (0.32, 0.115, 0.095, 0.21, 2.0), (0.4, 0.03, 0.03, 0.2, 2.0)], SHELL_V, sides=14, start=0, end=180, thick=0.02, bevel=0.005)
    for s in (1, -1):
        m.horn([(0.12, 0.17 * s, 0.24), (0.04, 0.25 * s, 0.28), (-0.08, 0.3 * s, 0.32)], 0.03, IVORY)
        m.bone(f'scythe{s}', 'body', (0.17, 0.11 * s, 0.2), idle(rot=(0, 5, 0), speed=2.6, phase=s), walk(rot=(0, 9, 0), phase=s), strike(rot=(0, 58, -16 * s)))
        m.tube([(0.17, 0.11 * s, 0.2), (0.25, 0.24 * s, 0.33), (0.38, 0.25 * s, 0.4)], [0.032, 0.042, 0.026], LIMB, sides=8)
        m.horn([(0.37, 0.25 * s, 0.4), (0.52, 0.235 * s, 0.37), (0.58, 0.21 * s, 0.24), (0.56, 0.18 * s, 0.1)], 0.036, IVORY, sides=7, flat=1.5)
        m.on('head')
    eyes(m, 0.355, 0.05, 0.23, 0.02)
    fangs(m, 0.33, 0.045, 0.17, 0.11, 0.018)
    feelers(m, (0.35, 0.03, 0.26), 0.2, r=0.007)
    return m


def quillback():
    m = Model('quillback', 0.95, seed=8)
    m.bone('body', 'root', (0, 0, 0.3), idle(move=(0, 0, 0.012), speed=2), walk(move=(0, 0, 0.02), speed=2), walk(rot=(3, 0, 4)), strike(move=(-0.07, 0, -0.04), rot=(0, -10, 0)))
    m.loft([(-0.5, 0.05, 0.05, 0.28), (-0.28, 0.18, 0.13, 0.29), (0.02, 0.25, 0.17, 0.3), (0.26, 0.19, 0.13, 0.29), (0.36, 0.1, 0.08, 0.27)], FLESH, sides=14, steps=2)
    plates(m, -0.52, 0.24, 5, 0.3, 0.27, 0.28, taper=lambda t: dome(t, 0.7, 0.42), spines=0.028, tone=lambda i: SHELL if i % 2 else SHELL_D)
    gills(m, (-0.2, -0.04, 0.12), 0.265, 0.21, 0.028)
    for n, (x, reach) in enumerate(((0.2, 0.17), (0.05, 0.03), (-0.1, -0.1), (-0.25, -0.24))):
        for s in (1, -1):
            limb(m, f"{'l' if s > 0 else 'r'}{n}", 'body', (x, 0.17 * s, 0.24), (x + reach * 0.6, 0.38 * s, 0.38), (x + reach * 1.3, 0.48 * s, 0.0), n * 0.5 + (0.5 if s < 0 else 0), 0.04, 0.11, 0.34)
    m.bone('fan', 'body', (-0.16, 0, 0.5), idle(rot=(0, 3.5, 0), speed=2.1), walk(rot=(0, 4, 0), speed=2), strike(rot=(0, 34, 0)))
    spike = Mat(0xE9DCC0, 'bone', wear=0.1)
    tip = Mat(0xFF62CF, 'smooth', glow=0.8)
    for row, (count, x, length, lean, wide) in enumerate(((7, -0.02, 0.62, 20, 74), (7, -0.12, 0.6, 38, 70), (6, -0.22, 0.52, 54, 62), (5, -0.32, 0.42, 70, 54))):
        for i in range(count):
            a = math.radians(-wide + 2 * wide * i / (count - 1))
            l = length * (1 - 0.32 * abs(i / (count - 1) * 2 - 1) ** 1.6)
            tilt = math.radians(lean)
            d = (-math.sin(tilt), math.sin(a) * math.cos(tilt), math.cos(a) * math.cos(tilt))
            base = (x, math.sin(a) * 0.2, 0.31 + math.cos(a) * 0.19)
            at = lambda k, back=0.0: (base[0] + d[0] * l * k - back, base[1] + d[1] * l * k, base[2] + d[2] * l * k)
            m.tube([at(0), at(0.5, 0.0), at(0.86, 0.045)], [0.026, 0.02, 0.012], spike, sides=6, steps=5)
            m.tube([at(0.84, 0.043), at(1.0, 0.085)], [0.0125, 0.001], tip, sides=6, steps=2)
    m.bone('head', 'body', (0.26, 0, 0.3), idle(rot=(0, 4, 8), speed=1.4), strike(rot=(0, 10, 0)))
    m.loft([(0.18, 0.19, 0.14, 0.28), (0.36, 0.17, 0.12, 0.27), (0.5, 0.09, 0.06, 0.25)], MEAT, sides=12, steps=2)
    m.loft([(0.12, 0.29, 0.31, 0.27, 1.9), (0.28, 0.27, 0.26, 0.27, 1.9), (0.44, 0.16, 0.14, 0.27, 2.0), (0.54, 0.04, 0.035, 0.26, 2.0)], SHELL_V, sides=16, start=0, end=180, thick=0.03, bevel=0.007)
    m.loft([(0.112, 0.302, 0.325, 0.27, 1.9), (0.135, 0.298, 0.32, 0.27, 1.9)], LIP, sides=16, start=2, end=178, thick=0.01)
    m.horn([(0.34, 0, 0.5), (0.42, 0, 0.62), (0.44, 0, 0.76)], 0.045, IVORY, sides=7)
    for y in (0.15, -0.15):
        m.horn([(0.24, y, 0.5), (0.27, y * 1.25, 0.6), (0.24, y * 1.35, 0.7)], 0.034, IVORY, sides=6)
    eyes(m, 0.49, 0.07, 0.285, 0.026)
    fangs(m, 0.45, 0.07, 0.22, 0.17, 0.026)
    feelers(m, (0.5, 0.04, 0.32), 0.25)
    return m


def dirge():
    m = Model('dirge', 1.35, seed=5, dust=0)
    m.bone('body', 'root', (0, 0, 0.95), idle(move=(0, 0, 0.055), speed=1.5), idle(rot=(4, 3, 0), speed=1.0, phase=1), walk(rot=(0, 0, 4)), strike(rot=(0, -14, 0), move=(0, 0, 0.06)))
    m.loft([(-0.32, 0.08, 0.06, 0.92), (-0.12, 0.26, 0.15, 0.93), (0.12, 0.28, 0.16, 0.94), (0.32, 0.13, 0.09, 0.92)], FLESH, sides=14, steps=2)
    m.ball(0.24, Mat(0xFF58CC, 'flesh', glow=0.9), at=(0, 0, 0.86), scale=(1.05, 1.0, 0.62), detail=3)
    m.lathe([(0.27, 0.0), (0.31, -0.05), (0.33, -0.12), (0.3, -0.15), (0.24, -0.08)], MEAT, at=(0, 0, 0.93), sides=18, scale=(1.05, 1, 1))
    plates(m, -0.42, 0.28, 5, 0.37, 0.25, 0.92, taper=lambda t: dome(t, 0.6, 0.55), spines=0.03, crest=0.12, tone=lambda i: SHELL if i % 2 else SHELL_V)
    m.loft([(0.2, 0.36, 0.26, 0.92, 2.0), (0.34, 0.29, 0.2, 0.92, 2.0), (0.46, 0.15, 0.1, 0.91, 2.0), (0.52, 0.03, 0.03, 0.9, 2.0)], SHELL_V, sides=16, start=0, end=180, thick=0.03, bevel=0.007)
    eyes(m, 0.44, 0.08, 0.92, 0.028)
    feelers(m, (0.46, 0.05, 0.97), 0.3)
    strand = Mat(0xC02A98, 'smooth', glow=0.5)
    for i in range(9):
        a = math.radians(40 * i + 10)
        c, s = math.cos(a), math.sin(a)
        r = 0.2 if i % 3 else 0.09
        n, length = f't{i}', (0.36, 0.28, 0.32)[i % 3]
        x, y = c * r, s * r
        m.bone(f'{n}a', 'body', (x, y, 0.84), idle(rot=(9 * s, 9 * c, 0), speed=1.7, phase=i * 0.8), walk(rot=(0, 5, 0), speed=1, phase=i), strike(rot=(-16 * s, 16 * c, 0)))
        m.tube([(x, y, 0.86), (x * 1.18, y * 1.18, 0.72), (x * 1.2, y * 1.2, 0.84 - length)], [0.032, 0.024, 0.018], MEAT if i % 2 else FLESH, sides=7)
        m.bone(f'{n}b', f'{n}a', (x * 1.2, y * 1.2, 0.84 - length), idle(rot=(16 * s, 16 * c, 0), speed=1.7, phase=i * 0.8 - 1.0), walk(rot=(0, 12, 0), speed=1, phase=i - 1))
        m.tube([(x * 1.2, y * 1.2, 0.85 - length), (x * 1.12, y * 1.12, 0.68 - length), (x * 1.3, y * 1.3, 0.84 - length * 1.95)], [0.018, 0.012, 0.002], strand, sides=6)
    return m


def breaker():
    m = Model('breaker', 1.35, seed=14)
    m.bone('body', 'root', (0, 0, 0.48), idle(move=(0, 0, 0.015), speed=1.3), walk(move=(0, 0, 0.03), speed=2), walk(rot=(3, 0, 3)), strike(move=(0.3, 0, 0.02), rot=(0, 7, 0)))
    m.loft([(-0.85, 0.1, 0.08, 0.42), (-0.55, 0.34, 0.24, 0.45), (-0.05, 0.47, 0.3, 0.48), (0.38, 0.42, 0.26, 0.47), (0.55, 0.28, 0.18, 0.45)], FLESH, sides=16, steps=2)
    plates(m, -0.9, 0.36, 5, 0.6, 0.56, 0.42, taper=lambda t: dome(t, 0.75, 0.44), spines=0.052, crest=0.15, power=2.4, sides=18, tone=lambda i: SHELL if i % 2 else SHELL_D)
    gills(m, (-0.4, -0.14, 0.12), 0.5, 0.33, 0.05)
    for n, (x, reach) in enumerate(((0.3, 0.22), (-0.05, 0.0), (-0.42, -0.26))):
        for s in (1, -1):
            limb(m, f"{'l' if s > 0 else 'r'}{n}", 'body', (x, 0.36 * s, 0.38), (x + reach * 0.6, 0.74 * s, 0.55), (x + reach * 1.2, 0.84 * s, 0.0), n * 0.5 + (0.5 if s < 0 else 0), 0.085, 0.16, 0.44)
    m.bone('head', 'body', (0.4, 0, 0.46), idle(rot=(0, 3, 4), speed=0.9), walk(rot=(0, 4, 0), speed=2), strike(rot=(0, 30, 0), move=(0.08, 0, 0)))
    m.loft([(0.3, 0.38, 0.24, 0.44), (0.55, 0.33, 0.2, 0.41), (0.72, 0.2, 0.12, 0.36)], MEAT, sides=14, steps=2)
    m.loft([(0.26, 0.62, 0.66, 0.36, 2.6), (0.46, 0.68, 0.6, 0.35, 2.8), (0.72, 0.62, 0.4, 0.31, 2.8), (0.92, 0.42, 0.18, 0.26, 2.6), (1.0, 0.24, 0.05, 0.24, 2.4)], SHELL_V, sides=18, start=4, end=176, thick=0.08, bevel=0.016)
    m.loft([(0.245, 0.632, 0.675, 0.36, 2.6), (0.29, 0.64, 0.665, 0.36, 2.6)], LIP, sides=18, start=4, end=176, thick=0.03)
    for s in (1, -1):
        flank(m, 0.3, 0.72, 1.0, 1.0, 0.34, 2.7, s, reach=74, depth=0.8, profile=((0, 0.645, 0.66), (0.45, 0.685, 0.58), (1, 0.63, 0.4)))
    m.sheet([(0.62, 0.52), (0.86, 0.42), (1.04, 0.2), (1.1, 0.0), (1.04, -0.2), (0.86, -0.42), (0.62, -0.52), (0.8, -0.3), (0.92, 0.0), (0.8, 0.3)], 0.1, IVORY, bevel=0.025, plane='xy', at=(0, 0, 0.24), rot=(0, 4, 0))
    m.tube([(0.3, 0, 1.0), (0.5, 0, 0.94), (0.74, 0, 0.71), (0.94, 0, 0.43)], [0.04, 0.055, 0.045, 0.015], LIP, sides=7)
    for s in (1, -1):
        m.horn([(0.5, 0.56 * s, 0.6), (0.68, 0.76 * s, 0.68), (0.94, 0.78 * s, 0.6), (1.12, 0.68 * s, 0.46)], 0.09, IVORY, sides=8)
        for x, y, z, l in ((0.42, 0.24, 0.93, 0.2), (0.62, 0.18, 0.76, 0.17)):
            m.horn([(x, y * s, z), (x - 0.02, y * 1.15 * s, z + l * 0.6), (x - 0.12, y * 1.2 * s, z + l)], 0.05, IVORY, sides=7)
    eyes(m, 0.78, 0.13, 0.3, 0.034)
    fangs(m, 0.7, 0.14, 0.26, 0.24, 0.045)
    return m


def wing(m, name, parent, root, outline, side, flap, phase, veins, spots, band):
    x, y, z = root
    m.bone(name, parent, root, idle(rot=(flap * side, 0, 0), speed=13, phase=phase), strike(rot=(-24 * side, 10, 0)))
    m.sheet(outline, 0.012, SILK, plane='xy', at=root, scale=(1, side, 1))
    m.sheet(band, 0.018, RIM, plane='xy', at=root, scale=(1, side, 1))
    for v in veins:
        m.tube([(x + a, y + b * side, z + 0.004) for a, b in v], [0.024, 0.014, 0.004], LIMB, sides=6)
    for (a, b), r in spots:
        m.ball(r * 1.55, SHELL_D, at=(x + a, y + b * side, z), scale=(1, 1, 0.1))
        m.ball(r, SEAM, at=(x + a, y + b * side, z), scale=(1, 1, 0.24))


def duskwing():
    m = Model('duskwing', 0.9, seed=17, dust=0)
    m.bone('body', 'root', (0, 0, 0.42), idle(move=(0, 0, 0.07), speed=2.6), idle(rot=(0, 3, 0), speed=1.3), strike(rot=(0, -16, 0), move=(-0.06, 0, 0.04)))
    m.loft([(-0.85, 0.03, 0.03, 0.3), (-0.6, 0.1, 0.09, 0.32), (-0.3, 0.16, 0.14, 0.38), (0.0, 0.18, 0.17, 0.43), (0.22, 0.13, 0.12, 0.44)], FLESH, sides=14, steps=2)
    plates(m, -0.88, -0.1, 6, 0.16, 0.16, 0.37, taper=lambda t: dome(t, 0.9, 0.24), spines=0.018, tone=lambda i: SHELL if i % 2 else SHELL_D)
    ruff = Mat(0xD9CFDD, 'cloak', wear=0.1)
    for ring, (x, r, l) in enumerate(((-0.06, 0.12, 0.2), (0.06, 0.12, 0.19), (0.16, 0.1, 0.16))):
        for i in range(12):
            a = i * 30 + ring * 15
            m.feather(l, 0.085, ruff, at=(x, math.sin(math.radians(a)) * r, 0.44 + math.cos(math.radians(a)) * r), rot=(-a, -62, 0), curl=-0.1, thick=0.01, segments=3)
    m.loft([(-0.14, 0.17, 0.16, 0.42), (-0.04, 0.22, 0.2, 0.435), (0.08, 0.21, 0.2, 0.445), (0.2, 0.14, 0.14, 0.45)], ruff, sides=14, steps=2)
    m.bone('head', 'body', (0.22, 0, 0.45), idle(rot=(0, 5, 10), speed=1.1), strike(rot=(0, -14, 0)))
    m.ball(0.12, SHELL_V, at=(0.29, 0, 0.45), scale=(1.15, 0.95, 0.85))
    eyes(m, 0.37, 0.065, 0.47, 0.03)
    fangs(m, 0.36, 0.045, 0.4, 0.14, 0.02)
    for s in (1, -1):
        m.tube([(0.3, 0.05 * s, 0.54), (0.42, 0.13 * s, 0.7), (0.5, 0.24 * s, 0.82)], [0.012, 0.008, 0.003], LIMB, sides=5)
        for i in range(6):
            t = 0.2 + i * 0.14
            p = (0.3 + 0.21 * t, 0.05 * s + 0.19 * t * s, 0.54 + 0.29 * t)
            for d in (1, -1):
                m.tube([p, (p[0] + 0.05 * d, p[1] - 0.015 * s, p[2] + 0.055)], [0.007, 0.002], ruff, sides=4, steps=1)
        for x in (0.1, -0.02, -0.14):
            m.on('body').tube([(x, 0.1 * s, 0.34), (x - 0.02, 0.21 * s, 0.24), (x - 0.12, 0.15 * s, 0.12)], [0.02, 0.018, 0.004], LIMB, sides=6)
        fore = [(0.1, 0), (0.3, 0.38), (0.42, 0.8), (0.38, 1.12), (0.26, 1.22), (0.2, 1.08), (0.08, 1.12), (0.06, 0.94), (-0.08, 0.9), (-0.1, 0.72), (-0.22, 0.6), (-0.18, 0.4), (-0.14, 0)]
        band = [(0.2, 0.52), (0.36, 0.78), (0.35, 0.92), (0.16, 0.76), (-0.06, 0.66), (-0.12, 0.54), (0.05, 0.56)]
        wing(m, f'fore{s}', 'body', (0.04, 0.1 * s, 0.52), fore, s, 30, 0, [[(0.08, 0), (0.29, 0.42), (0.38, 1.06)], [(0.02, 0), (0.12, 0.5), (0.1, 1.02)], [(-0.06, 0), (-0.06, 0.4), (-0.12, 0.7)]], [((0.17, 0.4), 0.06)], band)
        hind = [(0.08, 0), (0.06, 0.4), (0.0, 0.7), (-0.14, 0.82), (-0.24, 0.7), (-0.36, 0.72), (-0.4, 0.54), (-0.56, 0.48), (-0.54, 0.28), (-0.34, 0.08), (-0.16, 0)]
        band = [(0.02, 0.44), (-0.03, 0.62), (-0.2, 0.56), (-0.4, 0.42), (-0.48, 0.32), (-0.36, 0.3), (-0.16, 0.42)]
        wing(m, f'hind{s}', 'body', (-0.14, 0.1 * s, 0.49), hind, s, 24, -0.7, [[(0.0, 0), (0.0, 0.4), (-0.12, 0.76)], [(-0.08, 0), (-0.26, 0.3), (-0.46, 0.46)]], [((-0.2, 0.25), 0.045)], band)
    return m


def hunger():
    m = Model('hunger', 2.0, seed=19)
    count = 8
    gap = 0.47
    front = 0.72
    names = []
    for i in range(count):
        x = front - i * gap
        parent = names[-1] if names else 'root'
        name = f's{i}'
        pivot = (x + gap / 2, 0, 0.8)
        lead = [walk(move=(0, 0, 0.04), speed=2), idle(move=(0, 0, 0.02), speed=1.1), strike(move=(0.25, 0, 0.12), rot=(0, -9, 0))] if i == 0 else [strike(rot=(0, 3, 0))]
        m.bone(name, parent, pivot, *lead, walk(rot=(0, 0, 7 if i else 4), phase=-i * 0.75), idle(rot=(0, 0, 3), speed=0.7, phase=-i * 0.6), idle(rot=(0, 0.9, 0), speed=1.1, phase=-i * 0.5))
        names.append(name)
    size = lambda i: (0.94, 1.04, 1.0, 0.92, 0.8, 0.66, 0.5, 0.34)[i]
    for i, name in enumerate(names):
        x, k = front - i * gap, size(i)
        z = 0.42 + 0.34 * k
        m.on(name)
        m.loft([(x - gap * 0.62, 0.4 * k, 0.28 * k, z - 0.05), (x, 0.52 * k, 0.36 * k, z - 0.04), (x + gap * 0.62, 0.42 * k, 0.3 * k, z - 0.05)], FLESH, sides=14, steps=2)
        for part, (dx, w) in enumerate(((0.0, 1.0), (gap * 0.5, 0.97))):
            tone = (SHELL, SHELL_D, SHELL_V)[(i * 2 + part) % 3]
            a = x - gap * 0.62 + dx
            plates(m, a, a + gap * 0.62, 1, 0.68 * k * w, 0.72 * k * w, z - 0.12, mat=tone, overlap=1.35, spines=0.06 * k, crest=0.3 * k if part == 0 else 0.0, power=2.4, sides=18)
        gills(m, (x - 0.1, x + 0.12), 0.56 * k, z - 0.2, 0.05 * k)
        if i < 7:
            for s in (1, -1):
                reach = 0.12 - i * 0.05
                limb(m, f"{'l' if s > 0 else 'r'}{i}", name, (x, 0.4 * k * s, z - 0.12), (x + reach * 0.5, (0.42 * k + 0.44) * s, z + 0.16 * k), (x + reach, (0.42 * k + 0.62) * s, 0.0), i * 0.5 + (0.5 if s < 0 else 0) - i * 0.12, 0.05 + 0.045 * k, 0.2, 0.52)
    tail = front - count * gap
    m.on(names[-1]).horn([(tail + 0.2, 0, 0.55), (tail - 0.1, 0, 0.62), (tail - 0.34, 0, 0.86), (tail - 0.36, 0, 1.1)], 0.11, IVORY, sides=8)
    m.bone('head', 's0', (1.0, 0, 0.78), idle(rot=(0, 3, 6), speed=0.8), walk(rot=(0, 3, 0), speed=2), strike(rot=(0, 26, 0)))
    m.loft([(0.86, 0.42, 0.32, 0.72), (1.15, 0.42, 0.28, 0.68), (1.42, 0.24, 0.16, 0.6)], MEAT, sides=14, steps=2)
    m.loft([(0.78, 0.72, 0.74, 0.64, 2.2), (1.05, 0.7, 0.68, 0.64, 2.2), (1.34, 0.5, 0.44, 0.63, 2.2), (1.56, 0.2, 0.18, 0.6, 2.1)], SHELL_V, sides=18, start=0, end=180, thick=0.07, bevel=0.015)
    m.loft([(0.76, 0.735, 0.755, 0.64, 2.2), (0.8, 0.733, 0.75, 0.64, 2.2)], LIP, sides=18, start=2, end=178, thick=0.02)
    m.tube([(0.8, 0, 1.4), (1.05, 0, 1.34), (1.34, 0, 1.09), (1.54, 0, 0.79)], [0.04, 0.06, 0.05, 0.015], LIP, sides=7)
    for s in (1, -1):
        flank(m, 0.82, 1.3, 1.0, 1.0, 0.64, 2.2, s, reach=78, depth=0.8, profile=((0, 0.74, 0.74), (0.5, 0.71, 0.68), (1, 0.55, 0.48)))
    for s in (1, -1):
        m.horn([(0.95, 0.4 * s, 1.18), (0.84, 0.52 * s, 1.52), (0.58, 0.58 * s, 1.8), (0.3, 0.56 * s, 1.92)], 0.12, IVORY, sides=8)
        m.horn([(1.18, 0.56 * s, 0.86), (1.12, 0.8 * s, 1.0), (0.9, 0.96 * s, 1.12)], 0.09, IVORY, sides=7)
        m.bone(f'tusk{s}', 'head', (1.3, 0.34 * s, 0.52), idle(rot=(0, 0, 4 * s), speed=1.3), strike(rot=(0, 10, 24 * s)))
        m.horn([(1.25, 0.34 * s, 0.54), (1.56, 0.66 * s, 0.5), (1.96, 0.56 * s, 0.36), (2.12, 0.2 * s, 0.24)], 0.12, IVORY, sides=9)
        for r, (x, y, z) in ((0.05, (1.45, 0.16, 0.42)), (0.04, (1.4, 0.07, 0.4))):
            m.on('head').horn([(x, y * s, z), (x + 0.12, y * 1.1 * s, z - 0.12), (x + 0.1, y * 0.7 * s, z - 0.26)], r, IVORY, sides=6)
    eyes(m, 1.47, 0.18, 0.68, 0.05)
    eyes(m, 1.36, 0.3, 0.8, 0.035)
    feelers(m, (1.45, 0.1, 0.78), 0.6, r=0.018)
    return m


NEST = Mat(0x4F4256, 'flesh', wear=0.1)
NEST_D = Mat(0x352B3D, 'flesh', wear=0.1)
EGG = Mat(0x9A5190, 'flesh', glow=0.1)
YOLK = Mat(0xF0309E, 'smooth', glow=1.0)
PHOS = Mat(0x10C468, 'smooth', glow=1.1)
ACID = Mat(0xC8FF4A, 'smooth', glow=1.2)
PIT = Mat(0x9A1868, 'flesh', glow=0.7)


def mound(m, r, h, mat=NEST, seed=1, at=(0, 0, 0), hollow=0.0, lobes=5, sides=32, rough=0.1):
    """Uneven grown earthwork: lobed rim, creased flanks, optionally sunk in the middle."""
    import bmesh
    rng = m.rng
    phases = [rng.uniform(0, 6.28) for _ in range(4)]
    prof = [(1.0, 0.0), (0.93, 0.1), (0.82, 0.3), (0.7, 0.58), (0.58, 0.82), (0.47, 0.97), (0.38, 1.0)]
    prof += [(0.3, 0.9 - hollow * 0.5), (0.2, 0.8 - hollow * 0.8), (0.0, 0.78 - hollow)] if hollow else [(0.2, 1.05), (0.0, 1.07)]
    bm = bmesh.new()
    rings = []
    for q, z in prof:
        if q == 0:
            rings.append([bm.verts.new((at[0], at[1], at[2] + z * h))] * sides)
            continue
        ring = []
        for i in range(sides):
            a = 2 * math.pi * i / sides
            wob = 1 + rough * (math.sin(a * lobes + phases[0]) * 0.6 + math.sin(a * (lobes * 2 + 1) + phases[1]) * 0.35) * (0.4 + q)
            ring.append(bm.verts.new((at[0] + math.cos(a) * r * q * wob, at[1] + math.sin(a) * r * q * wob, at[2] + z * h * (1 + 0.08 * math.sin(a * 3 + phases[2])))))
        rings.append(ring)
    m._skin(bm, rings, True)
    m._emit(bm, mat, smooth=60)


def root(m, a, r0, r1, thick, z=0.3, bend=0.3, mat=NEST_D):
    c, s = math.cos(a), math.sin(a)
    c2, s2 = math.cos(a + bend), math.sin(a + bend)
    m.tube([(c * r0, s * r0, z), (c * (r0 + r1) / 2, s * (r0 + r1) / 2, z * 0.85), (c2 * r1 * 0.88, s2 * r1 * 0.88, 0.08), (c2 * r1, s2 * r1, -0.05)], [thick, thick * 0.85, thick * 0.5, thick * 0.15], mat, sides=8)


def rib(m, a, r, h, thick, lean=0.55, twist=0.0, mat=IVORY, base=0.0):
    c, s = math.cos(a), math.sin(a)
    ct, st = math.cos(a + twist), math.sin(a + twist)
    m.horn([(c * r, s * r, base), (c * r * 1.1, s * r * 1.1, base + h * 0.42), (ct * r * 0.94, st * r * 0.94, base + h * 0.8), (ct * r * (1 - lean), st * r * (1 - lean), base + h)], thick, mat, sides=8)


def scute(m, a, r, w, h, z=0.0, mat=SHELL, tilt=52, team=True):
    """One big shell plate leaning against the nest, hem painted for its owner."""
    deg = math.degrees(a)
    outline = [(-w * 0.5, 0), (-w * 0.56, h * 0.3), (-w * 0.42, h * 0.7), (-w * 0.16, h * 0.97), (0, h * 1.06), (w * 0.16, h * 0.97), (w * 0.42, h * 0.7), (w * 0.56, h * 0.3), (w * 0.5, 0)]
    at = (math.cos(a) * r, math.sin(a) * r, z)
    m.sheet(outline, w * 0.09, mat, plane='yz', at=at, rot=(0, tilt - 90, deg), bevel=w * 0.03, smooth=30)
    if team:
        k = 1.02
        hem = [(-w * 0.5 * k, 0.0), (-w * 0.565 * k, h * 0.3), (-w * 0.42 * k, h * 0.42), (0, h * 0.2), (w * 0.42 * k, h * 0.42), (w * 0.565 * k, h * 0.3), (w * 0.5 * k, 0.0)]
        m.sheet(hem, w * 0.125, RIM, plane='yz', at=at, rot=(0, tilt - 90, deg), smooth=30)
    m.horn([(at[0] + math.cos(a) * w * 0.04, at[1] + math.sin(a) * w * 0.04, z + h * 0.42), (at[0] + math.cos(a) * w * 0.3, at[1] + math.sin(a) * w * 0.3, z + h * 0.52), (at[0] + math.cos(a) * w * 0.42, at[1] + math.sin(a) * w * 0.42, z + h * 0.8)], w * 0.08, IVORY, sides=6)


SLOPE = [(1.0, 0.0), (0.93, 0.1), (0.82, 0.3), (0.7, 0.58), (0.58, 0.82), (0.47, 0.97)]


def shingle(m, a, r, h, q, w, tall, mat=SHELL, team=True):
    """A scute lying on the flank of a mound of radius r and height h, its foot at fraction q."""
    for (q1, z1), (q0, z0) in zip(SLOPE, SLOPE[1:]):
        if q >= q0:
            z = z0 + (z1 - z0) * (q - q0) / (q1 - q0)
            break
    slope = math.degrees(math.atan2(0.87 * h, 0.46 * r))
    scute(m, a, r * q * 1.09 + 0.03, w, tall, z * h + 0.02, mat, tilt=slope + 7, team=team)


def egg(m, name, at, r, phase):
    x, y, z = at
    m.bone(name, 'root', (x, y, z), idle(move=(0, 0, r * 0.05), speed=2.0, phase=phase), idle(rot=(2, 2, 0), speed=1.4, phase=phase))
    m.ball(r, EGG, at=(x, y, z + r * 0.75), scale=(0.86, 0.86, 1.15), detail=2)
    m.ball(r * 0.55, YOLK, at=(x + r * 0.3, y, z + r * 0.95), scale=(0.9, 0.9, 1.1), detail=2)
    for k in range(4):
        a = phase + k * 1.57
        m.tube([(x + math.cos(a) * r * 0.86, y + math.sin(a) * r * 0.86, z), (x + math.cos(a) * r * 0.88, y + math.sin(a) * r * 0.88, z + r * 0.6), (x + math.cos(a) * r * 0.45, y + math.sin(a) * r * 0.45, z + r * 1.7)], [r * 0.14, r * 0.1, r * 0.03], NEST_D, sides=6)


def burrow(m, a, r, size):
    """Tunnel mouth ringed with teeth, opening outward."""
    c, s = math.cos(a), math.sin(a)
    deg = math.degrees(a)
    at = (c * r, s * r, size * 0.45)
    m.lathe([(size * 0.5, -0.4 * size), (size * 0.72, -0.1 * size), (size * 0.7, 0.12 * size), (size * 0.5, 0.18 * size), (size * 0.42, 0.0), (size * 0.36, -0.36 * size), (0, -0.4 * size)], NEST_D, at=at, rot=(0, 78, deg), sides=16, smooth=60)
    m.ball(size * 0.36, PIT, at=(at[0] - c * size * 0.22, at[1] - s * size * 0.22, at[2]), scale=(0.4, 1, 1), rot=(0, 0, deg), detail=2)
    for k in range(7):
        b = math.radians(-20 + 220 * k / 6)
        y, z = math.cos(b) * size * 0.62, math.sin(b) * size * 0.62
        base = (at[0] + c * size * 0.1 - s * y, at[1] + s * size * 0.1 + c * y, at[2] + z)
        tip = (at[0] + c * size * 0.42 - s * y * 0.5, at[1] + s * size * 0.42 + c * y * 0.5, at[2] + z * 0.5)
        mid = tuple((p + q) / 2 + (c * size * 0.12, s * size * 0.12, 0)[i] for i, (p, q) in enumerate(zip(base, tip)))
        m.horn([base, mid, tip], size * 0.075, IVORY, sides=6)


def hollow():
    m = Model('hollow', 2.7, seed=61, dust=0.45)
    mound(m, 2.45, 1.15, hollow=0.75, lobes=7)
    for k in range(9):
        root(m, k * 0.698 + 0.2, 1.4, 2.55, 0.17, z=0.62, bend=0.25 if k % 2 else -0.2)
    m.bone('pit', 'root', (0, 0, 0.6), idle(move=(0, 0, 0.05), speed=1.1))
    m.lathe([(0, 0.52), (0.5, 0.56), (0.86, 0.72)], PIT, sides=20)
    for i, (x, y, r) in enumerate(((0.2, 0.1, 0.22), (-0.25, 0.2, 0.18), (0.0, -0.3, 0.2), (0.4, -0.2, 0.13))):
        m.ball(r, YOLK, at=(x, y, 0.62), scale=(1, 1, 0.7), detail=2)
    for k in range(9):
        a = k * 0.698 + 0.35
        m.bone(f'rib{k}', 'root', (math.cos(a) * 1.15, math.sin(a) * 1.15, 0.9), idle(rot=(2.2 * math.sin(a), -2.2 * math.cos(a), 0), speed=0.9, phase=k * 0.7))
        rib(m, a, 1.18, 2.0 - 0.35 * (k % 2), 0.17, lean=0.5, twist=0.12, base=0.75)
    m.on('root')
    for k in range(9):
        shingle(m, k * 0.698 + 0.35, 2.45, 1.15, 0.72, 0.86, 0.62, (SHELL_V, SHELL)[k % 2], team=False)
    for k in range(9):
        shingle(m, k * 0.698, 2.45, 1.15, 0.94, 1.12, 0.92, (SHELL, SHELL_D, SHELL_V)[k % 3])
    burrow(m, 0.0, 2.06, 0.62)
    burrow(m, 2.25, 2.0, 0.46)
    burrow(m, -2.0, 2.0, 0.46)
    return m


def clutch():
    m = Model('clutch', 1.1, seed=62, dust=0.4)
    mound(m, 0.95, 0.3, hollow=0.3, lobes=5)
    for k in range(7):
        root(m, k * 0.9, 0.5, 1.0, 0.07, z=0.2, bend=0.3)
    for i, (x, y, r) in enumerate(((0.0, 0.0, 0.32), (0.38, 0.2, 0.24), (-0.12, 0.42, 0.25), (-0.42, 0.04, 0.23), (-0.16, -0.4, 0.26), (0.32, -0.3, 0.22), (0.5, -0.04, 0.15))):
        egg(m, f'e{i}', (x, y, 0.16), r, i * 1.1)
    m.on('root')
    for k in range(6):
        rib(m, k * 1.047 + 0.4, 0.8, 0.85, 0.07, lean=0.42, twist=0.15)
    for k in range(4):
        shingle(m, k * 1.571 + 0.9, 0.95, 0.42, 0.96, 0.66, 0.46, (SHELL, SHELL_V)[k % 2])
    return m


def warren():
    m = Model('warren', 1.8, seed=63, dust=0.45)
    mound(m, 1.42, 1.15, lobes=5, rough=0.12)
    for k in range(3):
        burrow(m, k * 2.094, 1.02, 0.62)
    for k in range(6):
        root(m, k * 1.047 + 0.5, 0.8, 1.5, 0.12, z=0.5, bend=0.25)
    for k in range(3):
        a = k * 2.094 + 1.047
        shingle(m, a, 1.42, 1.15, 0.7, 0.8, 0.62, (SHELL_V, SHELL, SHELL_D)[k], team=False)
        for d in (-0.36, 0.36):
            shingle(m, a + d, 1.42, 1.15, 0.94, 0.8, 0.8, (SHELL, SHELL_D, SHELL_V)[k])
    for k in range(5):
        m.bone(f'spire{k}', 'root', (0, 0, 1.0), idle(rot=(2, 2, 0), speed=1.0, phase=k))
        a = k * 1.257
        m.horn([(math.cos(a) * 0.2, math.sin(a) * 0.2, 1.05), (math.cos(a) * 0.4, math.sin(a) * 0.4, 1.4), (math.cos(a + 0.3) * 0.42, math.sin(a + 0.3) * 0.42, 1.9 - 0.1 * (k % 2))], 0.1, IVORY, sides=8)
    m.on('root').ball(0.24, YOLK, at=(0, 0, 1.2), scale=(1, 1, 0.7))
    return m


def glowroot():
    m = Model('glowroot', 2.2, seed=64, dust=0.4)
    mound(m, 1.2, 0.34, lobes=6, rough=0.12)
    for k in range(9):
        root(m, k * 0.698, 0.25, 1.45, 0.12, z=0.62, bend=0.45 if k % 2 else -0.35)
    m.tube([(0, 0, 0.1), (0.08, 0.04, 0.7), (-0.05, -0.04, 1.2), (0.02, 0, 1.6)], [0.42, 0.24, 0.17, 0.2], NEST, sides=14, steps=14)
    for k in range(5):
        a = k * 1.257
        m.tube([(math.cos(a) * 0.36, math.sin(a) * 0.36, 0.15), (math.cos(a + 0.6) * 0.24, math.sin(a + 0.6) * 0.24, 0.8), (math.cos(a + 1.3) * 0.17, math.sin(a + 1.3) * 0.17, 1.4)], [0.05, 0.045, 0.02], PHOS, sides=6, steps=12)
    m.bone('crown', 'root', (0, 0, 1.55), idle(rot=(3, 3, 0), speed=1.0), idle(move=(0, 0, 0.03), speed=1.6))
    m.ball(0.33, Mat(0x14B862, 'flesh', glow=0.8), at=(0.02, 0, 1.78), scale=(1, 1, 1.05), detail=3)
    for k in range(6):
        a = k * 1.047
        c, s = math.cos(a), math.sin(a)
        m.tube([(c * 0.16, s * 0.16, 1.5), (c * 0.4, s * 0.4, 1.68), (c * 0.38, s * 0.38, 1.95), (c * 0.16, s * 0.16, 2.2)], [0.06, 0.055, 0.04, 0.01], NEST_D, sides=7)
    for k in range(3):
        a = k * 2.094 + 0.5
        x, y = math.cos(a) * 0.86, math.sin(a) * 0.86
        m.bone(f'bulb{k}', 'root', (x, y, 0.3), idle(rot=(4, 4, 0), speed=1.3, phase=k * 2))
        m.tube([(x * 0.7, y * 0.7, 0.2), (x, y, 0.6), (x * 1.08, y * 1.08, 0.86)], [0.09, 0.06, 0.07], NEST, sides=8)
        m.ball(0.17, PHOS, at=(x * 1.08, y * 1.08, 1.0), scale=(1, 1, 1.15))
        for j in range(4):
            b = j * 1.571
            m.horn([(x * 1.08 + math.cos(b) * 0.1, y * 1.08 + math.sin(b) * 0.1, 0.84), (x * 1.08 + math.cos(b) * 0.22, y * 1.08 + math.sin(b) * 0.22, 1.0), (x * 1.08 + math.cos(b) * 0.13, y * 1.08 + math.sin(b) * 0.13, 1.24)], 0.03, IVORY, sides=5)
    m.on('root')
    for k in range(3):
        shingle(m, k * 2.094 - 0.55, 1.2, 0.5, 0.98, 0.84, 0.62, (SHELL, SHELL_V, SHELL_D)[k])
    return m


def chasm():
    m = Model('chasm', 2.0, seed=65, dust=0.45)
    for s in (1, -1):
        m.loft([(-1.75, 0.1, 0.12, 0.0), (-1.2, 0.5, 0.55, 0.0), (-0.3, 0.62, 0.8, 0.0), (0.6, 0.6, 0.72, 0.0), (1.3, 0.46, 0.5, 0.0), (1.8, 0.1, 0.12, 0.0)], NEST, sides=14, steps=3, start=0, end=180, at=(0, 1.12 * s, 0))
        for k in range(6):
            x = -1.3 + k * 0.52
            m.bone(f'tooth{s}{k}', 'root', (x, 0.8 * s, 0.4), idle(rot=(4 * s, 0, 0), speed=1.0, phase=k * 0.6 + s))
            h = 1.15 + 0.5 * math.sin((k + 0.5) / 6 * math.pi)
            m.horn([(x, 0.92 * s, 0.35), (x + 0.05, 0.98 * s, 0.35 + h * 0.5), (x + 0.02, 0.62 * s, 0.35 + h * 0.85), (x - 0.05, 0.18 * s, 0.35 + h)], 0.14, IVORY, sides=8)
        m.on('root')
        for k in range(5):
            x = -1.25 + k * 0.62
            tilt = 64
            w, h = 0.72, 0.85 + 0.2 * math.sin((k + 0.5) / 5 * math.pi)
            outline = [(-w * 0.5, 0), (-w * 0.56, h * 0.3), (-w * 0.42, h * 0.7), (0, h * 1.05), (w * 0.42, h * 0.7), (w * 0.56, h * 0.3), (w * 0.5, 0)]
            m.sheet(outline, 0.07, (SHELL, SHELL_D, SHELL_V)[k % 3], plane='yz', at=(x, (1.74 + 0.12 * math.sin((k + 0.5) / 5 * math.pi)) * s, 0.03), rot=(0, tilt - 90, 90 * s), bevel=0.02, smooth=30)
            hem = [(-w * 0.51, 0), (-w * 0.575, h * 0.3), (-w * 0.43, h * 0.44), (0, h * 0.2), (w * 0.43, h * 0.44), (w * 0.575, h * 0.3), (w * 0.51, 0)]
            m.sheet(hem, 0.095, RIM, plane='yz', at=(x, (1.74 + 0.12 * math.sin((k + 0.5) / 5 * math.pi)) * s, 0.03), rot=(0, tilt - 90, 90 * s), smooth=30)
        for k in range(4):
            x = -1.2 + k * 0.8
            m.tube([(x, 1.1 * s, 0.6), (x + 0.1, 1.55 * s, 0.4), (x + 0.2, 1.95 * s, -0.04)], [0.11, 0.09, 0.03], NEST_D, sides=7)
    m.box((3.1, 1.3, 0.1), PIT, at=(0, 0, 0.06), bevel=0.0)
    for i, x in enumerate((-1.1, -0.5, 0.15, 0.8, 1.2)):
        m.bone(f'glow{i}', 'root', (x, 0, 0.1), idle(move=(0, 0, 0.07), speed=1.4, phase=i * 1.3))
        m.ball(0.2 + 0.05 * (i % 2), YOLK, at=(x, 0.12 * (-1) ** i, 0.1), scale=(1.1, 1, 0.6))
    m.on('root')
    for x in (-1.75, 1.75):
        k = 1 if x > 0 else -1
        for y in (-0.4, 0, 0.4):
            m.horn([(x, y, 0.0), (x + 0.12 * k, y, 0.5), (x - 0.15 * k, y * 0.8, 0.85), (x - 0.5 * k, y * 0.6, 1.0)], 0.1, IVORY, sides=7)
    return m


def stalk():
    m = Model('stalk', 2.4, seed=66, dust=0.35)
    mound(m, 0.86, 0.36, lobes=5)
    for k in range(6):
        root(m, k * 1.047 + 0.2, 0.3, 0.98, 0.1, z=0.32, bend=0.35)
    m.bone('neck', 'root', (0, 0, 0.3), idle(rot=(2, 4, 0), speed=1.1), strike(rot=(0, 9, 0)))
    m.tube([(0, 0, 0.2), (-0.2, 0, 0.8), (-0.14, 0, 1.35), (0.04, 0, 1.72)], [0.32, 0.2, 0.17, 0.19], NEST, sides=12, steps=12)
    for i, (x, z, r) in enumerate(((-0.12, 0.62, 0.27), (-0.21, 0.88, 0.235), (-0.2, 1.13, 0.22), (-0.12, 1.36, 0.215))):
        m.lathe([(r * 0.92, 0.12), (r * 1.18, -0.06), (r * 1.08, -0.1), (r * 0.85, 0.06), (r * 0.92, 0.12)], (SHELL, SHELL_V)[i % 2], at=(x, 0, z), rot=(0, -8 + i * 9, 0), sides=14)
        m.horn([(x - r, 0, z), (x - r * 1.6, 0, z + 0.06), (x - r * 2.1, 0, z + 0.2)], 0.05, IVORY, sides=6)
    m.bone('head', 'neck', (0.02, 0, 1.72), idle(rot=(0, 4, 9), speed=0.9), strike(rot=(0, -20, 0), move=(-0.08, 0, 0.02)))
    m.ball(0.3, FLESH, at=(0.1, 0, 1.86), scale=(1.15, 0.95, 0.85))
    m.ball(0.2, ACID, at=(-0.08, 0, 1.82), scale=(1, 1.35, 0.9))
    m.loft([(-0.26, 0.3, 0.3, 1.84, 2.0), (0.05, 0.37, 0.35, 1.86, 2.0), (0.32, 0.27, 0.23, 1.88, 2.0), (0.52, 0.1, 0.09, 1.86, 2.0)], SHELL_V, sides=14, start=0, end=180, thick=0.035, bevel=0.008)
    for s in (1, -1):
        flank(m, -0.24, 0.26, 1, 1, 1.84, 2.0, s, reach=70, depth=0.8, profile=((0, 0.31, 0.31), (0.6, 0.385, 0.365), (1, 0.34, 0.32)))
        m.horn([(0.0, 0.3 * s, 2.02), (-0.14, 0.42 * s, 2.2), (-0.36, 0.44 * s, 2.36)], 0.065, IVORY, sides=7)
    m.tube([(0.3, 0, 1.78), (0.5, 0, 1.76), (0.62, 0, 1.78)], [0.12, 0.085, 0.1], MEAT, sides=10)
    m.ball(0.07, ACID, at=(0.62, 0, 1.78))
    fangs(m, 0.4, 0.1, 1.72, 0.24, 0.03)
    eyes(m, 0.44, 0.1, 1.9, 0.032)
    m.on('root')
    for k in range(4):
        shingle(m, k * 1.571 + 0.785, 0.86, 0.45, 0.98, 0.68, 0.5, (SHELL, SHELL_D)[k % 2])
    return m


def marrow():
    m = Model('marrow', 1.5, seed=67, dust=0.45)
    mound(m, 1.42, 0.72, hollow=0.7, lobes=6)
    m.lathe([(0, 0.2), (0.34, 0.24), (0.56, 0.4)], ACID, sides=18)
    for k in range(7):
        root(m, k * 0.898, 0.9, 1.5, 0.1, z=0.42, bend=0.25)
    m.bone('mill', 'root', (0, 0, 0.4), spin((0, 0, 1), 0.7))
    for k in range(3):
        a = k * 2.094
        c, s = math.cos(a), math.sin(a)
        m.horn([(0, 0, 0.35), (c * 0.25, s * 0.25, 0.72), (c * 0.55, s * 0.55, 0.66), (c * 0.62, s * 0.62, 0.36)], 0.12, IVORY, sides=8)
    m.ball(0.16, SHELL_V, at=(0, 0, 0.56), scale=(1, 1, 0.8))
    for k in range(6):
        a = k * 1.047 + 0.3
        m.bone(f'jaw{k}', 'root', (math.cos(a) * 0.85, math.sin(a) * 0.85, 0.5), idle(rot=(9 * math.sin(a), -9 * math.cos(a), 0), speed=1.6, phase=k * 1.05))
        rib(m, a, 0.88, 1.0, 0.11, lean=0.55, base=0.42)
    m.on('root')
    for k in range(5):
        shingle(m, k * 1.257 + 0.6, 1.42, 0.72, 0.95, 0.98, 0.7, (SHELL, SHELL_D, SHELL_V)[k % 3])
    for i, (x, y, t) in enumerate(((1.15, 0.7, 30), (1.0, 0.95, 80), (-0.95, 1.0, 150))):
        m.loft([(-0.16, 0.12, 0.1, 0, 2), (0, 0.16, 0.13, 0, 2), (0.16, 0.12, 0.1, 0, 2)], (SHELL_D, SHELL, SHELL_V)[i], sides=10, start=0, end=180, thick=0.02, at=(x, y, 0.05), rot=(0, 0, t))
    return m


BUILDINGS = [hollow, clutch, warren, glowroot, chasm, stalk, marrow]
UNITS = [gnaw, skitter, quillback, dirge, breaker, duskwing, hunger]
