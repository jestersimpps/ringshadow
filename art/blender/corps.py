"""The Lamplighter Corps: deep-sea divers who work a railway at the end of the world."""
import math

from kit import CARGO, Mat, Model, idle, roll, spin, strike, walk, work

CREAM = Mat(0xDCCFAE, 'plate', wear=0.3)
CREAM_S = Mat(0xDCCFAE, 'smooth', wear=0.3)
OLIVE = Mat(0x59603F, 'plate', wear=0.5)
OLIVE_S = Mat(0x59603F, 'smooth', wear=0.5)
TEAM = Mat(0xE8E8E8, 'plate', team=1, wear=0.35)
TEAM_S = Mat(0xE8E8E8, 'smooth', team=1, wear=0.35)
BRASS = Mat(0xC08A3E, 'smooth', metal=0.75, wear=0.5)
IRON = Mat(0x4A4A4E, 'steel', metal=0.55, wear=0.7)
IRON_S = Mat(0x55565C, 'smooth', metal=0.6, wear=0.7)
DARK = Mat(0x24252A, 'smooth', metal=0.3, wear=0.5)
CANVAS = Mat(0x6B6446, 'fabric', wear=0.1)
SUIT = Mat(0x4C4F38, 'fabric', wear=0.1)
LEATHER = Mat(0x5E3F28, 'fabric', wear=0.2)
RUBBER = Mat(0x2B2826, 'smooth', wear=0.3)
WOOD = Mat(0x6E4526, 'smooth', wear=0.25)
GLASS = Mat(0xFF9420, 'smooth', glow=0.75)
LAMP = Mat(0xFFC460, 'smooth', glow=2.4)
GREEN = Mat(0x18C872, 'smooth', glow=1.3)


def trooper(name, height, bulk=1.0, seed=1, pads=TEAM_S, stride=0.42):
    """Legs, pelvis, torso and helmet shared by every suited figure; leaves the torso bone current."""
    m = Model(name, 1.25 * height, seed=seed)
    b = bulk
    m.bone('hips', 'root', (0, 0, 0.52), idle(move=(0, 0, 0.008)), walk(move=(0, 0, 0.022), speed=2, phase=1.2), walk(rot=(0, 0, 7)), strike(move=(-0.02, 0, -0.01)))
    m.ball(0.145 * b, SUIT, at=(0, 0, 0.535), scale=(0.85, 1.12, 0.78))
    m.lathe([(0.155 * b, -0.035), (0.17 * b, -0.02), (0.17 * b, 0.02), (0.155 * b, 0.035)], LEATHER, at=(0, 0, 0.6), scale=(0.88, 1.05, 1))
    m.box((0.05, 0.07, 0.06), BRASS, at=(0.145 * b, 0, 0.6), bevel=0.01)
    for y, x in ((0.13, 0.08), (-0.13, 0.08), (0.155, -0.04), (-0.155, -0.04)):
        m.box((0.075, 0.06, 0.085), CANVAS, at=(x * b, y * b, 0.555), rot=(0, 0, 25 if y * x > 0 else -25), bevel=0.014)
    m.box((0.02, 0.13, 0.15), CREAM_S, at=(0.125 * b, 0, 0.5), rot=(0, 12, 0), bevel=0.01, taper=(1, 1.2))
    for side, phase in ((1, 0.0), (-1, 0.5)):
        n = 'l' if side > 0 else 'r'
        y = 0.095 * side * b
        m.leg(n, 'hips', (0, y, 0.5), (0.035, y * 1.12, 0.29), (-0.015, y * 1.18, 0.07), phase, lift=0.13, stride=stride)
        m.on(f'{n}_a').tube([(0, y, 0.52), (0.02, y * 1.06, 0.4), (0.035, y * 1.12, 0.29)], [0.092 * b, 0.086 * b, 0.066 * b], SUIT, sides=10)
        m.box((0.1, 0.035, 0.13), CREAM_S, at=(0.02, y * 1.1 + 0.075 * side * b, 0.42), rot=(6 * side, 8, 0), bevel=0.014)
        m.on(f'{n}_b').tube([(0.035, y * 1.12, 0.3), (0.01, y * 1.15, 0.2), (-0.015, y * 1.18, 0.09)], [0.064 * b, 0.07 * b, 0.056 * b], SUIT, sides=10)
        m.ball(0.074 * b, pads, at=(0.088, y * 1.12, 0.315), scale=(0.6, 1, 1.0), detail=2)
        m.lathe([(0.072 * b, -0.075), (0.09 * b, -0.06), (0.086 * b, 0.03), (0.07 * b, 0.045)], CREAM_S, at=(-0.002, y * 1.165, 0.17), sides=12, scale=(1.05, 0.95, 1), smooth=50)
        m.on(f'{n}_c').box((0.2, 0.115 * b, 0.085), LEATHER, at=(0.03, y * 1.18, 0.05), bevel=0.028, taper=(0.72, 0.85), shear=-0.03)
        m.box((0.225, 0.13 * b, 0.028), RUBBER, at=(0.032, y * 1.18, 0.014), bevel=0.008)
        m.box((0.085, 0.12 * b, 0.05), IRON_S, at=(0.1, y * 1.18, 0.048), bevel=0.02, taper=(0.6, 0.85), shear=-0.012)
    m.bone('torso', 'hips', (0, 0, 0.62), idle(rot=(0, 1.6, 0), phase=0.6), walk(rot=(0, 0, -11)), strike(rot=(0, -5, 0)))
    m.loft([(0.6, 0.135 * b, 0.11 * b, 0), (0.7, 0.165 * b, 0.13 * b, 0.0), (0.82, 0.19 * b, 0.145 * b, 0.005), (0.91, 0.165 * b, 0.12 * b, 0.0), (0.95, 0.1 * b, 0.09 * b, 0.0)], SUIT, sides=16, axis='z', power=2.4)
    m.loft([(0.665, 0.13 * b, 0.128 * b, 0.0), (0.74, 0.165 * b, 0.162 * b, 0.0), (0.85, 0.178 * b, 0.172 * b, 0.0), (0.915, 0.13 * b, 0.135 * b, 0.0)], CREAM, sides=12, start=22, end=158, axis='z', power=2.6, thick=0.02, bevel=0.006)
    m.box((0.024, 0.075, 0.2), TEAM_S, at=(0.178 * b, 0, 0.8), rot=(0, -3, 0), bevel=0.007)
    m.loft([(0.67, 0.13 * b, 0.12 * b, 0.0), (0.8, 0.17 * b, 0.155 * b, 0.0), (0.91, 0.135 * b, 0.13 * b, 0.0)], OLIVE, sides=12, start=205, end=335, axis='z', power=2.6, thick=0.02, bevel=0.006)
    m.lathe([(0.118 * b, -0.025), (0.142 * b, -0.012), (0.142 * b, 0.014), (0.118 * b, 0.026)], BRASS, at=(0.008, 0, 0.94), sides=18)
    m.bone('head', 'torso', (0, 0, 0.96), idle(rot=(0, 0, 9), speed=0.55), idle(rot=(0, 3, 0), speed=1.1), walk(rot=(0, 0, 5)))
    m.lathe([(0.096, -0.1), (0.118, -0.07), (0.13, -0.01), (0.122, 0.055), (0.095, 0.105), (0.05, 0.13), (0, 0.137)], CREAM_S, at=(0.012, 0, 1.055), sides=20, smooth=60)
    m.loft([(-0.052, 0.132, 0.132, 0), (0.052, 0.128, 0.128, 0)], GLASS, sides=12, start=32, end=148, thick=0.012, axis='z', at=(0.012, 0, 1.06))
    for z in (-0.062, 0.062):
        m.loft([(z - 0.012, 0.142, 0.142, 0), (z + 0.012, 0.142, 0.142, 0)], BRASS, sides=12, start=24, end=156, thick=0.018, axis='z', at=(0.012, 0, 1.06))
    for a in (1, -1):
        m.box((0.026, 0.02, 0.05), BRASS, at=(0.066, 0.119 * a, 1.06), rot=(0, 0, 62 * a), bevel=0.005)
        m.cyl(0.036, 0.03, 0.035, BRASS, at=(-0.01, 0.137 * a, 1.05), rot=(90, 0, 0), sides=12, bevel=0.006)
    m.box((0.19, 0.03, 0.022), TEAM_S, at=(-0.012, 0, 1.188), bevel=0.008)
    m.box((0.05, 0.075, 0.05), DARK, at=(0.125, 0, 0.965), bevel=0.012)
    for side in (1, -1):
        m.on('torso').ball(0.105 * b, pads, at=(0.0, 0.205 * side * b, 0.885), scale=(0.98, 0.86, 0.82), rot=(22 * side, 0, 0))
        m.lathe([(0.1 * b, -0.012), (0.112 * b, 0), (0.1 * b, 0.012)], BRASS, at=(0.0, 0.228 * side * b, 0.85), rot=(22 * side, 0, 0), sides=16, scale=(0.98, 0.86, 1))
    m.on('torso')
    return m


def arm(m, side, elbow, hand, b=1.0, parent='torso'):
    shoulder = (0.0, 0.2 * side * b, 0.86)
    m.tube([shoulder, elbow], [0.062 * b, 0.054 * b], SUIT, sides=9)
    m.tube([elbow, hand], [0.056 * b, 0.044 * b], SUIT, sides=9)
    mid = tuple(e + (h - e) * 0.45 for e, h in zip(elbow, hand))
    far = tuple(e + (h - e) * 0.85 for e, h in zip(elbow, hand))
    m.tube([mid, far], [0.06 * b, 0.066 * b], CREAM_S, sides=10, smooth=50)
    m.ball(0.05 * b, CREAM_S, at=elbow, scale=(1.1, 1, 1))
    m.ball(0.05 * b, LEATHER, at=hand, scale=(1.1, 0.95, 0.9))
    return m


def shoulder_lantern(m, at):
    x, y, z = at
    m.cyl(0.03, 0.036, 0.018, BRASS, at=(x, y, z - 0.055), sides=8, bevel=0.004)
    m.cyl(0.028, 0.028, 0.08, LAMP, at=(x, y, z), sides=8, bevel=0)
    m.cyl(0.042, 0.012, 0.035, BRASS, at=(x, y, z + 0.055), sides=8, bevel=0.004)
    for dx, dy in ((0.031, 0.031), (-0.031, 0.031), (0.031, -0.031), (-0.031, -0.031)):
        m.box((0.008, 0.008, 0.09), BRASS, at=(x + dx, y + dy, z), bevel=0)


def linesman():
    m = trooper('linesman', 1, seed=2)
    m.box((0.12, 0.23, 0.24), CANVAS, at=(-0.2, 0, 0.79), bevel=0.035)
    m.box((0.05, 0.17, 0.1), LEATHER, at=(-0.27, 0, 0.75), bevel=0.02)
    m.tube([(-0.2, -0.17, 0.945), (-0.2, 0.17, 0.945)], [0.052, 0.052], CREAM_S, sides=10)
    for y in (0.1, -0.1):
        m.tube([(-0.2, y - 0.012, 0.945), (-0.2, y + 0.012, 0.945)], [0.058, 0.058], LEATHER, sides=10)
    shoulder_lantern(m, (-0.05, 0.2, 1.03))
    m.tube([(0.15, 0.13, 0.9), (0.185, 0, 0.78), (0.14, -0.13, 0.66)], [0.022, 0.022], LEATHER, sides=6, flat=0.5)
    m.bone('gun', 'torso', (0.06, -0.12, 0.8), idle(rot=(0, 2, 0), phase=1.4), strike(move=(-0.075, 0, 0.008), rot=(0, -6, 0)))
    arm(m, -1, (0.06, -0.27, 0.7), (0.17, -0.115, 0.72))
    arm(m, 1, (0.19, 0.2, 0.7), (0.38, -0.02, 0.765))
    m.box((0.2, 0.042, 0.085), WOOD, at=(0.03, -0.105, 0.775), rot=(0, 8, 0), bevel=0.014, taper=(1, 0.8))
    m.box((0.24, 0.055, 0.075), IRON_S, at=(0.23, -0.09, 0.795), rot=(0, 0, 6), bevel=0.01)
    m.box((0.05, 0.036, 0.13), DARK, at=(0.25, -0.088, 0.715), rot=(0, -14, 6), bevel=0.008)
    m.box((0.2, 0.05, 0.045), WOOD, at=(0.42, -0.07, 0.79), rot=(0, 0, 6), bevel=0.012)
    m.tube([(0.32, -0.082, 0.812), (0.68, -0.043, 0.812)], [0.017, 0.017], IRON_S, sides=8)
    m.cyl(0.026, 0.026, 0.075, BRASS, at=(0.68, -0.043, 0.812), rot=(0, 90, 6), sides=8, bevel=0.005)
    m.box((0.1, 0.028, 0.034), BRASS, at=(0.22, -0.09, 0.85), rot=(0, 0, 6), bevel=0.006)
    m.box((0.03, 0.06, 0.05), TEAM_S, at=(0.33, -0.078, 0.8), rot=(0, 0, 6), bevel=0.006)
    return m


def sapper():
    m = trooper('sapper', 1, seed=1)
    m.box((0.2, 0.33, 0.34), WOOD, at=(-0.24, 0, 0.8), bevel=0.02)
    for z in (0.7, 0.8, 0.9):
        m.box((0.02, 0.27, 0.07), LEATHER, at=(-0.345, 0, z), bevel=0.008)
        m.ball(0.014, BRASS, at=(-0.362, 0, z), detail=1)
    for y in (-0.166, 0.166):
        m.box((0.21, 0.014, 0.35), TEAM_S, at=(-0.24, y, 0.8), bevel=0.005)
    m.tube([(-0.24, -0.13, 0.97), (-0.24, -0.11, 1.09), (-0.24, 0.11, 1.09), (-0.24, 0.13, 0.97)], [0.016, 0.016], IRON_S, sides=6)
    m.tube([(-0.2, 0.09, 0.98), (-0.2, 0.09, 1.2)], [0.016, 0.02], IRON_S, sides=6)
    m.box((0.05, 0.075, 0.05), IRON_S, at=(-0.2, 0.09, 1.21), bevel=0.01)
    m.tube([(-0.3, 0.17, 0.86), (-0.3, 0.23, 0.78), (-0.28, 0.23, 0.66), (-0.26, 0.17, 0.72)], [0.024, 0.024], RUBBER, sides=7)
    shoulder_lantern(m, (0.02, 0.2, 1.03))
    m.bone('gun', 'torso', (0.08, -0.12, 0.78), idle(rot=(0, 2, 0), phase=1.4), work(rot=(0, 9, 0), move=(0.07, 0, -0.03), speed=9), strike(move=(0.12, 0, 0), rot=(0, -4, 0)))
    arm(m, -1, (0.05, -0.28, 0.7), (0.17, -0.14, 0.72))
    arm(m, 1, (0.18, 0.21, 0.72), (0.34, 0.0, 0.8))
    m.cyl(0.075, 0.075, 0.2, IRON_S, at=(0.23, -0.08, 0.74), rot=(0, 98, 6), sides=12)
    m.cyl(0.09, 0.062, 0.1, BRASS, at=(0.38, -0.065, 0.72), rot=(0, 98, 6), sides=12)
    m.box((0.08, 0.04, 0.05), TEAM_S, at=(0.24, -0.08, 0.83), rot=(0, 8, 6), bevel=0.01)
    m.tube([(0.16, -0.1, 0.7), (0.0, -0.2, 0.56), (-0.2, -0.16, 0.68)], [0.022, 0.022], RUBBER, sides=7)
    m.bone('bit', 'gun', (0.43, -0.06, 0.713), {'src': 'work', 'rot': (720, 0, 0), 'speed': 2.2})
    m.cyl(0.062, 0.004, 0.26, IRON_S, at=(0.55, -0.047, 0.697), rot=(0, 98, 6), sides=8, bevel=0)
    for i in range(5):
        r = 0.076 - i * 0.013
        m.lathe([(r * 0.7, -0.01), (r, 0), (r * 0.7, 0.01)], IRON_S, at=(0.455 + i * 0.042, -0.057 + i * 0.004, 0.709 - i * 0.006), rot=(12, 98, 6), sides=10)
    m.bone('cargo', 'torso', (-0.24, 0, 1.0), CARGO)
    ore = Mat(0x8FA6C4, 'stone', metal=0.4)
    hot = Mat(0xFF9A55, 'smooth', glow=1.6)
    for i, (x, y, r) in enumerate(((-0.27, 0.07, 0.085), (-0.2, -0.07, 0.095), (-0.31, -0.06, 0.07))):
        m.rock(r, ore, at=(x, y, 1.02), seed=i)
    m.rock(0.05, hot, at=(-0.22, 0.02, 1.09), seed=8, detail=1)
    return m


def torchbearer():
    m = trooper('torchbearer', 1.12, bulk=1.26, seed=3, stride=0.4)
    for s in (1, -1):
        y = 0.115 * s
        m.lathe([(0, -0.24), (0.07, -0.22), (0.1, -0.16), (0.1, 0.15), (0.075, 0.21), (0.03, 0.235), (0, 0.24)], CREAM_S, at=(-0.27, y, 0.88), sides=14, smooth=60)
        m.lathe([(0.102, -0.05), (0.108, -0.045), (0.108, 0.045), (0.102, 0.05)], TEAM_S, at=(-0.27, y, 0.88), sides=14)
        for z in (0.74, 1.0):
            m.lathe([(0.102, -0.014), (0.112, 0), (0.102, 0.014)], BRASS, at=(-0.27, y, z), sides=14)
        m.cyl(0.02, 0.02, 0.07, BRASS, at=(-0.27, y, 1.14), sides=8)
        m.cyl(0.042, 0.042, 0.022, BRASS, at=(-0.235, y, 1.2), rot=(0, 90, 0), sides=12, bevel=0.004)
        m.cyl(0.032, 0.032, 0.006, LAMP, at=(-0.222, y, 1.2), rot=(0, 90, 0), sides=12, bevel=0)
    m.box((0.12, 0.3, 0.09), IRON_S, at=(-0.27, 0, 0.66), bevel=0.02)
    m.lathe([(0.16, -0.05), (0.21, -0.03), (0.205, 0.03), (0.15, 0.055)], TEAM_S, at=(0.01, 0, 0.99), sides=18, arc=360, smooth=60)
    shoulder_lantern(m, (-0.02, 0.28, 1.09))
    m.bone('gun', 'torso', (0.08, -0.16, 0.74), idle(rot=(0, 2, 0), phase=1.4), strike(move=(-0.03, 0, 0), rot=(0, -3, 7)))
    arm(m, -1, (0.05, -0.36, 0.7), (0.19, -0.18, 0.69), 1.22)
    arm(m, 1, (0.21, 0.24, 0.7), (0.4, -0.02, 0.73), 1.22)
    m.box((0.3, 0.09, 0.1), IRON_S, at=(0.24, -0.13, 0.76), rot=(0, 0, 9), bevel=0.016)
    m.box((0.15, 0.1, 0.05), TEAM_S, at=(0.2, -0.135, 0.82), rot=(0, 0, 9), bevel=0.012)
    m.tube([(0.36, -0.11, 0.765), (0.64, -0.065, 0.765)], [0.052, 0.052], BRASS, sides=12)
    for i in range(4):
        t = 0.41 + i * 0.062
        m.lathe([(0.054, -0.01), (0.064, 0), (0.054, 0.01)], IRON_S, at=(t, -0.11 + (t - 0.36) * 0.16, 0.765), rot=(0, 90, 9), sides=12)
    m.cyl(0.05, 0.07, 0.07, IRON_S, at=(0.67, -0.06, 0.765), rot=(0, 90, 9), sides=12)
    m.ball(0.026, LAMP, at=(0.72, -0.052, 0.73), detail=1)
    m.tube([(0.15, -0.16, 0.72), (0.02, -0.33, 0.52), (-0.16, -0.3, 0.52), (-0.26, -0.13, 0.64)], [0.033, 0.033], RUBBER, sides=8)
    return m


def corpsman():
    m = trooper('corpsman', 1, seed=6, pads=CREAM_S)
    mark = Mat(0xFFC257, 'smooth', glow=1.7)
    m.box((0.13, 0.25, 0.27), CREAM_S, at=(-0.2, 0, 0.8), bevel=0.04)
    m.lathe([(0.0, 0.0), (0.066, 0.004), (0.066, 0.012), (0, 0.014)], TEAM_S, at=(-0.264, 0, 0.82), rot=(0, -90, 0), sides=16)
    m.cyl(0.024, 0.024, 0.02, mark, at=(-0.277, 0, 0.82), rot=(0, 90, 0), sides=8, bevel=0)
    m.tube([(-0.2, 0.1, 0.92), (-0.2, 0.1, 1.26)], [0.012, 0.01], BRASS, sides=6)
    m.cyl(0.046, 0.046, 0.09, mark, at=(-0.2, 0.1, 1.3), sides=8, bevel=0)
    m.cyl(0.062, 0.016, 0.045, BRASS, at=(-0.2, 0.1, 1.365), sides=8, bevel=0.004)
    m.cyl(0.05, 0.05, 0.016, BRASS, at=(-0.2, 0.1, 1.25), sides=8, bevel=0.004)
    m.tube([(0.15, -0.13, 0.9), (0.19, 0, 0.78), (0.14, 0.13, 0.66)], [0.024, 0.024], TEAM_S, sides=6, flat=0.5)
    m.on('hips').box((0.018, 0.2, 0.3), CREAM_S, at=(0.15, 0, 0.42), rot=(0, 5, 0), bevel=0.006, taper=(1, 0.85))
    m.box((0.02, 0.05, 0.3), TEAM_S, at=(0.156, 0, 0.42), rot=(0, 5, 0), bevel=0.005, taper=(1, 0.85))
    for y in (-0.07, 0, 0.07):
        m.cyl(0.02, 0.02, 0.07, GREEN, at=(0.17, y, 0.62), sides=8, bevel=0)
    m.bone('kit', 'torso', (0.02, 0.22, 0.85), idle(rot=(0, 3, 0), phase=2), walk(rot=(0, 9, 0)))
    arm(m, 1, (0.0, 0.29, 0.68), (0.05, 0.29, 0.52))
    m.box((0.23, 0.1, 0.17), CREAM_S, at=(0.05, 0.3, 0.39), bevel=0.022)
    m.box((0.24, 0.035, 0.18), TEAM_S, at=(0.05, 0.3, 0.39), bevel=0.012)
    m.tube([(0.0, 0.3, 0.48), (0.02, 0.3, 0.52), (0.08, 0.3, 0.52), (0.1, 0.3, 0.48)], [0.012, 0.012], LEATHER, sides=6)
    m.bone('gun', 'torso', (0.02, -0.22, 0.84), idle(rot=(0, 4, 0), phase=1.4), strike(rot=(0, -18, 6), move=(0.05, 0, 0.03)))
    arm(m, -1, (0.08, -0.29, 0.73), (0.25, -0.2, 0.86))
    m.cyl(0.03, 0.03, 0.13, GREEN, at=(0.29, -0.2, 0.95), rot=(0, 18, 0), sides=10, bevel=0)
    for d in (-0.075, 0.07):
        m.cyl(0.036, 0.036, 0.024, BRASS, at=(0.29 + d * 0.31, -0.2, 0.95 + d * 0.95), rot=(0, 18, 0), sides=10, bevel=0.004)
    m.tube([(0.315, -0.2, 1.03), (0.345, -0.2, 1.13)], [0.008, 0.002], IRON_S, sides=5)
    return m


def wheel(m, name, parent, at, r, w, side):
    x, y, z = at
    m.bone(name, parent, at, roll((0, 1, 0), r))
    m.lathe([(r * 0.55, -w / 2), (r * 0.94, -w / 2), (r, -w * 0.3), (r, w * 0.3), (r * 0.94, w / 2), (r * 0.55, w / 2)], RUBBER, at=at, rot=(90, 0, 0), sides=20, smooth=40)
    for k in range(12):
        a = math.radians(30 * k)
        m.box((r * 0.3, w * 1.02, r * 0.1), RUBBER, at=(x + math.cos(a) * r, y, z + math.sin(a) * r), rot=(0, -30 * k + 90, 0), bevel=0.006)
    m.lathe([(0, w * 0.2), (r * 0.3, w * 0.22), (r * 0.5, w * 0.36), (r * 0.6, w * 0.42), (r * 0.6, w * 0.5), (0.0, w * 0.44)], BRASS, at=at, rot=(-90 * side, 0, 0), sides=14)
    m.cyl(r * 0.2, r * 0.14, w * 0.3, IRON_S, at=(x, y + side * w * 0.5, z), rot=(90, 0, 0), sides=8, bevel=0.008)
    for k in range(5):
        a = math.radians(72 * k)
        m.ball(r * 0.06, IRON_S, at=(x + math.cos(a) * r * 0.42, y + side * w * 0.5, z + math.sin(a) * r * 0.42), detail=1)


def headlight(m, at, r=0.05):
    x, y, z = at
    m.cyl(r * 1.1, r * 1.25, r * 1.4, BRASS, at=at, rot=(0, 90, 0), sides=12, bevel=0.006)
    m.ball(r, LAMP, at=(x + r * 0.6, y, z), scale=(0.5, 1, 1), detail=2)


def rail(m, points, h, r=0.011, mat=BRASS):
    top = [(x, y, z + h) for x, y, z in points]
    mid = [(x, y, z + h * 0.5) for x, y, z in points]
    for line in (top, mid):
        for a, b in zip(line, line[1:]):
            m.tube([a, b], [r, r], mat, sides=5, steps=1)
    for p, q in zip(points, top):
        m.tube([p, q], [r * 1.2, r * 1.2], mat, sides=5, steps=1)


def longlight():
    m = Model('longlight', 1.6, seed=9)
    m.bone('hull', 'root', (0, 0, 0.45), walk(move=(0, 0, 0.012), speed=2.3), walk(rot=(0, 0.8, 0), speed=1.4), strike(move=(-0.09, 0, 0.0), rot=(0, -3, 0)))
    m.box((1.9, 0.5, 0.17), IRON, at=(-0.04, 0, 0.45), bevel=0.03)
    m.box((0.62, 0.86, 0.36), CREAM, at=(0.6, 0, 0.72), bevel=0.06, taper=(0.72, 0.84), shear=-0.05, segments=3)
    m.box((0.46, 0.7, 0.2), OLIVE, at=(0.98, 0, 0.6), bevel=0.05, taper=(0.72, 0.9), shear=-0.03, segments=3)
    m.box((0.48, 0.2, 0.215), TEAM, at=(0.98, 0, 0.603), bevel=0.05, taper=(0.72, 0.9), shear=-0.03)
    m.box((0.05, 0.56, 0.15), GLASS, at=(0.815, 0, 0.84), rot=(0, -19, 0), bevel=0.01)
    for y in (-0.14, 0.14):
        m.box((0.07, 0.03, 0.17), BRASS, at=(0.822, y, 0.84), rot=(0, -19, 0), bevel=0.005)
    for s in (1, -1):
        m.box((0.26, 0.03, 0.12), GLASS, at=(0.6, 0.392 * s, 0.82), rot=(-10 * s, 0, 0), bevel=0.008)
        m.box((0.5, 0.05, 0.13), TEAM, at=(0.56, 0.425 * s, 0.65), bevel=0.012)
        headlight(m, (1.2, 0.27 * s, 0.63), 0.06)
        m.box((1.95, 0.26, 0.035), OLIVE, at=(-0.03, 0.5 * s, 0.6), bevel=0.012)
        m.box((0.2, 0.26, 0.035), OLIVE, at=(1.0, 0.5 * s, 0.53), rot=(0, 42, 0), bevel=0.012)
        m.box((0.2, 0.26, 0.035), OLIVE, at=(-1.06, 0.5 * s, 0.53), rot=(0, -42, 0), bevel=0.012)
        m.tube([(-0.86, 0.46 * s, 0.7), (-0.4, 0.46 * s, 0.7)], [0.075, 0.075], CANVAS, sides=9)
        for x in (-0.76, -0.5):
            m.tube([(x - 0.015, 0.46 * s, 0.7), (x + 0.015, 0.46 * s, 0.7)], [0.081, 0.081], LEATHER, sides=9)
        m.box((0.22, 0.17, 0.15), WOOD, at=(0.06, 0.48 * s, 0.69), bevel=0.02)
    m.box((0.1, 0.94, 0.11), BRASS, at=(1.2, 0, 0.44), bevel=0.02)
    m.box((0.03, 0.34, 0.14), DARK, at=(1.205, 0, 0.6), bevel=0.01)
    shoulder_lantern(m, (0.44, 0.22, 0.99))
    m.cyl(0.3, 0.27, 0.14, IRON_S, at=(-0.42, 0, 0.6), sides=20)
    for i, x in enumerate((0.76, -0.12, -0.8)):
        for s in (1, -1):
            wheel(m, f'w{i}{s}', 'root', (x, 0.5 * s, 0.27), 0.27, 0.22, s)
    m.bone('cradle', 'hull', (-0.46, 0, 0.78), idle(rot=(0, 0.6, 0), speed=0.8))
    m.box((0.5, 0.44, 0.2), OLIVE, at=(-0.46, 0, 0.74), bevel=0.04, taper=(0.8, 0.9))
    for s in (1, -1):
        m.sheet([(-0.24, 0), (0.24, 0), (0.13, 0.36), (-0.05, 0.4)], 0.06, CREAM_S, bevel=0.014, at=(-0.46, 0.19 * s, 0.8))
        m.lathe([(0, -0.015), (0.09, -0.015), (0.1, 0), (0.09, 0.015), (0, 0.015)], BRASS, at=(-0.42, 0.24 * s, 1.06), rot=(90, 0, 0), sides=14)
        m.lathe([(0.085, -0.01), (0.1, 0), (0.085, 0.01), (0.075, 0), (0.085, -0.01)], IRON_S, at=(-0.6, 0.27 * s, 0.9), rot=(90, 0, 0), sides=14)
    aim = lambda d, side=0.0, up=0.0: (-0.42 + d * 0.848 - up * 0.53, side, 1.06 + d * 0.53 + up * 0.848)
    m.bone('barrel', 'cradle', aim(0), strike(move=(-0.27, 0, -0.17)))
    m.tube([aim(-0.42), aim(0.36)], [0.135, 0.115], CREAM_S, sides=14, steps=3)
    m.tube([aim(-0.5), aim(-0.4)], [0.12, 0.15], IRON_S, sides=12, steps=1)
    m.tube([aim(0.3), aim(1.35)], [0.085, 0.066], CREAM_S, sides=12, steps=3)
    m.tube([aim(0.62), aim(0.84)], [0.086, 0.083], TEAM_S, sides=12, steps=1)
    m.tube([aim(1.32), aim(1.56)], [0.1, 0.1], IRON_S, sides=10, steps=1)
    m.tube([aim(1.555), aim(1.565)], [0.058, 0.058], DARK, sides=10, steps=1)
    for d in (0.34, 0.6, 0.86, 1.3):
        m.tube([aim(d - 0.02), aim(d + 0.02)], [0.104, 0.104], BRASS, sides=12, steps=1)
    for s in (0.09, -0.09):
        m.tube([aim(-0.3, s, 0.13), aim(0.46, s, 0.12)], [0.032, 0.032], IRON_S, sides=8, steps=1)
    return m


def kestrel():
    m = Model('kestrel', 1.1, seed=11, dust=0)
    m.bone('hull', 'root', (0, 0, 0.45), idle(move=(0, 0, 0.045), speed=1.9), idle(rot=(2.5, 0, 0), speed=1.3), walk(rot=(0, 1, 0)), strike(move=(-0.04, 0, 0), rot=(0, -2, 0)))
    m.loft([(-0.86, 0.05, 0.06, 0.56, 2.4), (-0.6, 0.15, 0.15, 0.54, 2.6), (-0.2, 0.27, 0.25, 0.48, 2.8), (0.2, 0.29, 0.27, 0.45, 2.6), (0.5, 0.24, 0.22, 0.42, 2.3), (0.68, 0.14, 0.13, 0.4, 2.0), (0.74, 0.04, 0.04, 0.39, 2.0)], CREAM, sides=18, steps=2, smooth=50)
    m.loft([(0.28, 0.292, 0.262, 0.45), (0.5, 0.25, 0.23, 0.425), (0.66, 0.165, 0.15, 0.405)], GLASS, sides=14, start=18, end=162, thick=0.012, steps=2)
    for a in (34, 62, 90, 118, 146):
        m.loft([(0.27, 0.306, 0.276, 0.45), (0.5, 0.265, 0.244, 0.425), (0.68, 0.16, 0.15, 0.405)], BRASS, sides=1, start=a - 3, end=a + 3, thick=0.012, steps=2)
    for x, w, h, z in ((0.27, 0.3, 0.275, 0.45), (-0.2, 0.28, 0.262, 0.48)):
        m.loft([(x - 0.02, w, h, z, 2.7), (x + 0.02, w, h, z, 2.7)], BRASS, sides=20, thick=0.0, smooth=30)
    m.loft([(-0.14, 0.284, 0.268, 0.477, 2.8), (0.12, 0.3, 0.282, 0.455, 2.7)], TEAM, sides=16, start=15, end=165, thick=0.012, bevel=0.004)
    m.sheet([(0.0, 0.0), (0.3, 0.0), (0.12, 0.34), (-0.06, 0.36)], 0.035, TEAM_S, bevel=0.01, at=(-0.9, 0, 0.58))
    for s in (1, -1):
        m.sheet([(0.0, 0.0), (0.2, 0.0), (0.06, 0.26), (-0.04, 0.26)], 0.028, OLIVE_S, bevel=0.008, plane='xy', at=(-0.84, 0.05 * s, 0.57), scale=(1, s, 1))
    m.box((0.44, 0.3, 0.12), OLIVE, at=(-0.16, 0, 0.75), bevel=0.04, taper=(0.75, 0.75))
    m.cyl(0.05, 0.05, 0.18, IRON_S, at=(-0.42, 0.1, 0.72), rot=(0, -66, 0), sides=10)
    m.cyl(0.05, 0.05, 0.18, IRON_S, at=(-0.42, -0.1, 0.72), rot=(0, -66, 0), sides=10)
    m.tube([(-0.05, 0, 0.8), (-0.05, 0, 1.1)], [0.01, 0.005], IRON_S, sides=5)
    for s in (1, -1):
        m.on('hull').box((0.2, 0.36, 0.06), OLIVE, at=(0.0, 0.4 * s, 0.6), rot=(8 * s, 0, 0), bevel=0.018, taper=(0.8, 1))
        m.tube([(0.0, 0.26 * s, 0.46), (0.0, 0.5 * s, 0.6)], [0.026, 0.026], BRASS, sides=7)
        m.bone(f'nacelle{s}', 'hull', (0, 0.84 * s, 0.64), walk(rot=(0, 0, 0)), idle(rot=(2 * s, 3, 0), speed=1.3, phase=1))
        c = (0.0, 0.88 * s, 0.66)
        m.lathe([(0.4, -0.075), (0.44, -0.07), (0.455, 0.0), (0.435, 0.07), (0.405, 0.08), (0.395, 0.0), (0.4, -0.075)], CREAM_S, at=c, sides=28, smooth=60)
        for a0 in (20, 200):
            m.lathe([(0.458, -0.055), (0.463, 0), (0.45, 0.055)], TEAM_S, at=c, rot=(0, 0, a0), sides=8, arc=70)
        m.lathe([(0.4, 0.075), (0.42, 0.09), (0.44, 0.075)], BRASS, at=c, sides=28)
        for k in range(3):
            a = math.radians(120 * k + 30)
            m.tube([(c[0], c[1], c[2] - 0.045), (c[0] + math.cos(a) * 0.4, c[1] + math.sin(a) * 0.4, c[2] - 0.045)], [0.02, 0.016], IRON_S, sides=6, steps=1)
        m.lathe([(0, -0.13), (0.045, -0.1), (0.075, -0.04), (0.07, 0.03), (0, 0.035)], BRASS, at=c, sides=12)
        m.bone(f'rotor{s}', f'nacelle{s}', c, spin((0, 0, 1), 24 * s))
        for k in range(5):
            m.box((0.36, 0.075, 0.012), DARK, at=(c[0] + math.cos(math.radians(72 * k)) * 0.205, c[1] + math.sin(math.radians(72 * k)) * 0.205, c[2] + 0.035), rot=(20, 0, 72 * k), bevel=0)
        m.ball(0.05, IRON_S, at=(c[0], c[1], c[2] + 0.045), scale=(1, 1, 0.7))
    m.on('hull')
    for s in (1, -1):
        m.box((0.3, 0.12, 0.13), IRON_S, at=(0.08, 0.27 * s, 0.24), bevel=0.02)
        for dy in (-0.03, 0.03):
            for dz in (-0.03, 0.03):
                m.cyl(0.021, 0.021, 0.05, DARK, at=(0.24, 0.27 * s + dy, 0.24 + dz), rot=(0, 90, 0), sides=8, bevel=0)
                m.cyl(0.015, 0.004, 0.04, TEAM_S, at=(0.27, 0.27 * s + dy, 0.24 + dz), rot=(0, 90, 0), sides=6, bevel=0)
        m.tube([(0.25, 0.2 * s, 0.14), (-0.3, 0.2 * s, 0.14)], [0.02, 0.02], IRON_S, sides=6)
        m.tube([(0.1, 0.17 * s, 0.24), (0.1, 0.2 * s, 0.14)], [0.014, 0.014], IRON_S, sides=5)
    m.bone('lamp', 'hull', (0.44, 0, 0.2), idle(rot=(0, 8, 16), speed=0.8))
    m.lathe([(0.0, -0.09), (0.06, -0.08), (0.09, 0.03), (0.095, 0.06), (0.08, 0.06)], BRASS, at=(0.46, 0, 0.17), rot=(0, 125, 0), sides=14)
    m.ball(0.075, LAMP, at=(0.495, 0, 0.145), scale=(0.7, 1, 0.7))
    return m


def treads(m, name, side, x0, x1, y, w, r):
    """A belt of plates around two sprockets, with a skirt and road wheels."""
    n = 11
    length = x1 - x0
    for z, flip in ((2 * r, 1), (0.0, -1)):
        for i in range(n):
            m.box((length / n * 0.86, w, 0.055), RUBBER, at=(x0 + (i + 0.5) * length / n, y, z + 0.028 * -flip + 0.02), bevel=0.01)
    for cx, a0 in ((x1, -90), (x0, 90)):
        for i in range(7):
            a = math.radians(a0 + 180 * (i + 0.5) / 7)
            m.box((0.055, w, r * 0.42), RUBBER, at=(cx + math.cos(a) * r, y, r + math.sin(a) * r), rot=(0, -math.degrees(a), 0), bevel=0.01)
    m.box((length + r * 0.7, w * 0.55, r * 1.5), DARK, at=((x0 + x1) / 2, y, r), bevel=0.03)
    for i, cx in enumerate((x0, x0 + length * 0.34, x0 + length * 0.67, x1)):
        m.bone(f'{name}{i}', 'root', (cx, y, r), roll((0, 1, 0), r))
        m.lathe([(0, 0.0), (r * 0.3, 0.02), (r * 0.62, 0.045), (r * 0.78, 0.05), (r * 0.78, 0.0)], IRON_S, at=(cx, y + side * w * 0.38, r), rot=(-90 * side, 0, 0), sides=12)
        for k in range(6):
            a = math.radians(60 * k)
            m.ball(0.022, BRASS, at=(cx + math.cos(a) * r * 0.5, y + side * w * 0.47, r + math.sin(a) * r * 0.5), detail=1)
    m.on('root')


def lighthouse():
    m = Model('lighthouse', 3.4, seed=13)
    for s in (1, -1):
        treads(m, f'f{s}', s, 0.12, 1.12, 0.82 * s, 0.44, 0.26)
        treads(m, f'b{s}', s, -1.2, -0.34, 0.82 * s, 0.44, 0.23)
    m.bone('hull', 'root', (0, 0, 0.6), walk(move=(0, 0, 0.012), speed=1.6), walk(rot=(0, 0.6, 0), speed=1.1), strike(move=(-0.05, 0, 0), rot=(0, -1.2, 0)))
    m.box((2.7, 1.22, 0.36), IRON, at=(-0.05, 0, 0.46), bevel=0.05)
    m.box((1.56, 1.6, 0.42), CREAM, at=(0.55, 0, 0.82), bevel=0.08, taper=(0.82, 0.82), shear=-0.05, segments=3)
    m.box((1.0, 1.44, 0.34), OLIVE, at=(-0.8, 0, 0.78), bevel=0.07, taper=(0.88, 0.86), segments=3)
    for s in (1, -1):
        m.box((1.1, 0.1, 0.3), OLIVE, at=(0.62, 0.99 * s, 0.6), rot=(-12 * s, 0, 0), bevel=0.02)
        m.box((0.3, 0.115, 0.31), TEAM, at=(0.5, 0.995 * s, 0.6), rot=(-12 * s, 0, 0), bevel=0.02)
        m.box((0.86, 0.09, 0.25), OLIVE, at=(-0.77, 0.97 * s, 0.56), rot=(-12 * s, 0, 0), bevel=0.02)
        m.tube([(-0.5, 0.6 * s, 1.03), (-1.2, 0.6 * s, 1.0)], [0.1, 0.1], CANVAS, sides=10)
        for x in (-0.65, -0.85, -1.05):
            m.tube([(x - 0.02, 0.6 * s, 1.02), (x + 0.02, 0.6 * s, 1.02)], [0.107, 0.107], LEATHER, sides=10)
        headlight(m, (1.34, 0.5 * s, 0.84), 0.075)
    m.box((0.36, 0.34, 0.435), TEAM, at=(1.14, 0, 0.822), bevel=0.08, taper=(0.5, 0.9), shear=-0.14)
    for s in (1, -1):
        m.box((0.09, 0.86, 0.5), OLIVE, at=(1.52, 0.46 * s, 0.42), rot=(0, -22, 26 * s), bevel=0.02)
        m.box((0.1, 0.86, 0.07), IRON_S, at=(1.61, 0.46 * s, 0.2), rot=(0, -22, 26 * s), bevel=0.016)
        m.box((0.095, 0.16, 0.505), TEAM, at=(1.53, 0.6 * s, 0.42), rot=(0, -22, 26 * s), bevel=0.016)
    for i, x in enumerate((-1.0, -0.72)):
        m.cyl(0.085, 0.075, 0.55, IRON_S, at=(x, 0.0, 1.2), sides=12, bevel=0.01)
        m.lathe([(0.08, -0.02), (0.1, 0), (0.08, 0.02)], BRASS, at=(x, 0.0, 1.45), sides=12)
    rail(m, [(-1.26, -0.6, 0.95), (-1.26, 0, 0.95), (-1.26, 0.6, 0.95)], 0.2)
    m.box((0.96, 0.96, 0.44), OLIVE, at=(0.0, 0, 1.22), bevel=0.06, taper=(0.86, 0.86), segments=3)
    m.box((0.98, 0.3, 0.445), TEAM, at=(0.0, 0, 1.223), bevel=0.06, taper=(0.86, 0.9))
    for s in (1, -1):
        for x in (-0.2, 0.2):
            m.box((0.14, 0.03, 0.11), GLASS, at=(x, 0.455 * s, 1.26), rot=(-9 * s, 0, 0), bevel=0.008)
    m.lathe([(0.6, 0), (0.64, 0.02), (0.64, 0.05), (0.6, 0.06), (0, 0.06)], BRASS, at=(0, 0, 1.43), sides=24)
    ring = [(math.cos(math.radians(a)) * 0.6, math.sin(math.radians(a)) * 0.6, 1.49) for a in range(0, 361, 30)]
    rail(m, ring, 0.15, r=0.01)
    m.lathe([(0.4, 0), (0.38, 0.1), (0.3, 0.6), (0.28, 0.78)], CREAM, at=(0, 0, 1.46), sides=20, smooth=50)
    m.lathe([(0.352, -0.09), (0.33, 0.09)], TEAM, at=(0, 0, 1.78), sides=20, smooth=50, scale=1.012)
    m.lathe([(0.386, -0.03), (0.4, 0), (0.38, 0.03)], BRASS, at=(0, 0, 1.56), sides=20)
    for a in (35, 155, 275):
        c, sn = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.box((0.04, 0.09, 0.13), GLASS, at=(c * 0.315, sn * 0.315, 2.02), rot=(0, 0, a), bevel=0.01)
    m.lathe([(0.28, 0), (0.42, 0.05), (0.43, 0.09), (0, 0.09)], OLIVE_S, at=(0, 0, 2.22), sides=20)
    ring = [(math.cos(math.radians(a)) * 0.4, math.sin(math.radians(a)) * 0.4, 2.31) for a in range(0, 361, 36)]
    rail(m, ring, 0.12, r=0.008)
    m.bone('beacon', 'hull', (0, 0, 2.5), spin((0, 0, 1), 1.1))
    m.cyl(0.215, 0.215, 0.4, GLASS, at=(0, 0, 2.52), sides=16, bevel=0)
    m.cyl(0.12, 0.12, 0.36, LAMP, at=(0, 0, 2.52), sides=10, bevel=0)
    for a in range(0, 360, 45):
        c, sn = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.box((0.022, 0.022, 0.42), BRASS, at=(c * 0.222, sn * 0.222, 2.52), rot=(0, 0, a), bevel=0)
    for z in (2.42, 2.62):
        m.lathe([(0.218, -0.01), (0.23, 0), (0.218, 0.01)], BRASS, at=(0, 0, z), sides=16)
    for s in (0, 180):
        m.loft([(-0.2, 0.236, 0.236, 0), (0.2, 0.236, 0.236, 0)], DARK, sides=6, start=s + 68, end=s + 112, thick=0.012, axis='z', at=(0, 0, 2.52))
    m.on('hull')
    m.lathe([(0.3, 0), (0.32, 0.03), (0.27, 0.1), (0.16, 0.21), (0.05, 0.27), (0, 0.28)], OLIVE_S, at=(0, 0, 2.72), sides=20, smooth=50)
    m.lathe([(0.3, -0.02), (0.325, 0), (0.3, 0.02)], BRASS, at=(0, 0, 2.74), sides=20)
    m.ball(0.05, BRASS, at=(0, 0, 3.03))
    m.tube([(0, 0, 3.05), (0, 0, 3.32)], [0.014, 0.004], BRASS, sides=6)
    for s in (1, -1):
        m.bone(f'gun{s}', 'hull', (0.72, 0.4 * s, 1.16), idle(rot=(0, 1.2, 3), speed=0.7, phase=s), strike(move=(-0.13 if s > 0 else -0.07, 0, 0)))
        m.box((0.56, 0.44, 0.27), CREAM, at=(0.74, 0.4 * s, 1.15), bevel=0.05, taper=(0.74, 0.8), shear=-0.04, segments=3)
        m.box((0.57, 0.12, 0.275), TEAM, at=(0.74, 0.4 * s, 1.153), bevel=0.05, taper=(0.74, 0.85), shear=-0.04)
        m.tube([(0.96, 0.4 * s, 1.16), (1.1, 0.4 * s, 1.17)], [0.1, 0.085], IRON_S, sides=12, steps=1)
        m.tube([(1.08, 0.4 * s, 1.17), (1.72, 0.4 * s, 1.24)], [0.058, 0.05], CREAM_S, sides=12, steps=1)
        m.tube([(1.66, 0.4 * s, 1.234), (1.82, 0.4 * s, 1.251)], [0.072, 0.072], IRON_S, sides=10, steps=1)
        m.cyl(0.07, 0.07, 0.05, BRASS, at=(0.68, 0.4 * s, 1.3), sides=12)
    m.on('hull')
    shoulder_lantern(m, (0.3, 0.62, 1.12))
    shoulder_lantern(m, (0.3, -0.62, 1.12))
    return m


CONCRETE = Mat(0x8B8577, 'stone', wear=0.2)
DECK = Mat(0x6F716E, 'deck', metal=0.25)
PIPE = Mat(0x7A5A34, 'smooth', metal=0.6, wear=0.4)
SAND = Mat(0xA68F66, 'fabric', wear=0.05)
PHOS = Mat(0x10C468, 'smooth', glow=1.1)


def pad(m, size, h=0.12, sides=8, turn=22.5):
    r = size / 2 / math.cos(math.radians(180 / sides))
    m.lathe([(0, h), (r * 0.93, h), (r * 0.97, h * 0.75), (r * 0.99, 0.0)], DECK, rot=(0, 0, turn), sides=sides, smooth=20)
    m.lathe([(r * 0.9, h), (r * 0.92, h + 0.025), (r * 0.945, h + 0.025), (r * 0.96, h)], OLIVE_S, rot=(0, 0, turn), sides=sides, smooth=20)


def lamp_post(m, at, h=0.9):
    x, y, z = at
    m.tube([(x, y, z), (x, y, z + h)], [0.035, 0.025], IRON_S, sides=7, steps=1)
    m.cyl(0.06, 0.05, 0.05, IRON_S, at=(x, y, z + 0.025), sides=8)
    m.cyl(0.05, 0.05, 0.12, LAMP, at=(x, y, z + h + 0.07), sides=8, bevel=0)
    m.cyl(0.085, 0.02, 0.07, BRASS, at=(x, y, z + h + 0.16), sides=8, bevel=0.005)
    m.cyl(0.065, 0.065, 0.02, BRASS, at=(x, y, z + h), sides=8, bevel=0.005)


def crate(m, at, s=0.3, turn=10, mat=WOOD):
    x, y, z = at
    m.box((s, s, s * 0.8), mat, at=(x, y, z + s * 0.4), rot=(0, 0, turn), bevel=0.02)
    for d in (-0.32, 0.32):
        m.box((s * 0.09, s * 1.05, s * 0.86), IRON_S, at=(x + math.cos(math.radians(turn)) * d * s, y + math.sin(math.radians(turn)) * d * s, z + s * 0.4), rot=(0, 0, turn), bevel=0.006)


def barrel(m, at, r=0.12, h=0.32, mat=OLIVE_S):
    x, y, z = at
    m.lathe([(0, h), (r * 0.9, h), (r, h * 0.92), (r, h * 0.08), (r * 0.9, 0)], mat, at=(x, y, z), sides=14)
    for k in (0.3, 0.7):
        m.lathe([(r, h * k - 0.012), (r * 1.06, h * k), (r, h * k + 0.012)], mat, at=(x, y, z), sides=14)


def sandbags(m, x0, x1, y, z, rows=2, along='x'):
    n = max(2, round((x1 - x0) / 0.24))
    for r in range(rows):
        for i in range(n - r):
            c = x0 + (i + 0.5 + r * 0.5) * (x1 - x0) / n
            at = (c, y, z + 0.06 + r * 0.1) if along == 'x' else (y, c, z + 0.06 + r * 0.1)
            m.ball(0.075, SAND, at=at, scale=(1.65, 1.05, 0.8) if along == 'x' else (1.05, 1.65, 0.8), detail=2)


def door(m, x, w, h, z=0.12):
    m.box((0.14, w + 0.2, h + 0.12), IRON_S, at=(x - 0.02, 0, z + h / 2 + 0.04), bevel=0.03)
    for s in (1, -1):
        m.box((0.1, w * 0.47, h), OLIVE, at=(x + 0.03, w * 0.25 * s, z + h / 2), bevel=0.02)
        m.box((0.11, w * 0.12, h * 0.94), TEAM, at=(x + 0.034, w * 0.4 * s, z + h / 2), bevel=0.01)
    m.box((0.1, w * 0.7, 0.05), LAMP, at=(x + 0.07, 0, z + h + 0.12), bevel=0.01)


def arch_wall(m, x, w, h, lift, mat, power=2.4, thick=0.05):
    pts = []
    for i in range(21):
        a = math.pi * i / 20
        c, sn = math.cos(a), math.sin(a)
        pts.append((math.copysign(abs(c) ** (2 / power), c) * w, abs(sn) ** (2 / power) * h))
    m.sheet(pts, thick, mat, plane='yz', at=(x, 0, lift))


def gable(m, x0, x1, half, eave, ridge, mat=OLIVE, over=0.1):
    """Pitched roof along X with rounded ribs and a brass ridge."""
    for s in (1, -1):
        length = math.hypot(half + over, ridge - eave)
        slope = math.degrees(math.atan2(ridge - eave, half + over))
        m.box((x1 - x0 + over * 2, length, 0.08), mat, at=((x0 + x1) / 2, (half + over) / 2 * s, (ridge + eave) / 2), rot=(-slope * s, 0, 0), bevel=0.015)
        n = max(3, round((x1 - x0) / 0.5))
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            m.box((0.06, length, 0.06), IRON_S, at=(x, (half + over) / 2 * s, (ridge + eave) / 2 + 0.05), rot=(-slope * s, 0, 0), bevel=0.01)
    m.tube([(x0 - over, 0, ridge + 0.05), (x1 + over, 0, ridge + 0.05)], [0.055, 0.055], BRASS, sides=8, steps=1)


def landing():
    m = Model('landing', 3.4, seed=51)
    pad(m, 4.7, 0.14)
    for k in range(4):
        a = 45 + 90 * k
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.box((0.62, 0.62, 0.16), IRON, at=(c * 1.98, s * 1.98, 0.2), rot=(0, 0, a), bevel=0.05)
        m.tube([(c * 1.35, s * 1.35, 1.25), (c * 1.75, s * 1.75, 0.95), (c * 1.98, s * 1.98, 0.28)], [0.16, 0.14, 0.12], OLIVE_S, sides=10)
        m.tube([(c * 1.3, s * 1.3, 0.62), (c * 1.88, s * 1.88, 0.42)], [0.06, 0.06], BRASS, sides=8, steps=1)
        m.box((0.36, 0.5, 0.42), TEAM, at=(c * 1.42, s * 1.42, 1.22), rot=(0, 20, a), bevel=0.06)
    m.lathe([(0, 0.3), (1.2, 0.3), (1.45, 0.42), (1.56, 0.7), (1.52, 1.05), (1.36, 1.42), (1.1, 1.66), (0, 1.66)], CREAM, sides=28, smooth=40)
    m.lathe([(1.555, 0.62), (1.6, 0.66), (1.6, 0.76), (1.555, 0.8)], BRASS, sides=28)
    m.lathe([(1.4, 1.36), (1.42, 1.44), (1.36, 1.5)], BRASS, sides=28)
    for k in range(10):
        a = 36 * k + 18
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.cyl(0.12, 0.12, 0.08, BRASS, at=(c * 1.51, s * 1.51, 1.0), rot=(0, 78, a), sides=12)
        m.cyl(0.085, 0.085, 0.09, GLASS, at=(c * 1.525, s * 1.525, 1.003), rot=(0, 78, a), sides=12, bevel=0)
    m.lathe([(1.12, 1.62), (1.14, 1.78), (1.02, 1.86), (0, 1.86)], OLIVE, sides=20)
    rail(m, [(math.cos(math.radians(a)) * 1.04, math.sin(math.radians(a)) * 1.04, 1.86) for a in range(0, 361, 24)], 0.17, r=0.014)
    m.lathe([(0.72, 1.86), (0.7, 2.1), (0.56, 2.36), (0.5, 2.4), (0, 2.4)], CREAM, sides=20, smooth=45)
    m.lathe([(0.705, 1.98), (0.73, 2.0), (0.7, 2.12), (0.68, 2.12)], TEAM_S, sides=20)
    m.cyl(0.33, 0.33, 0.42, GLASS, at=(0, 0, 2.6), sides=14, bevel=0)
    m.cyl(0.18, 0.18, 0.38, LAMP, at=(0, 0, 2.6), sides=10, bevel=0)
    for k in range(7):
        a = 360 / 7 * k
        m.box((0.035, 0.035, 0.44), BRASS, at=(math.cos(math.radians(a)) * 0.34, math.sin(math.radians(a)) * 0.34, 2.6), rot=(0, 0, a), bevel=0)
    m.lathe([(0.42, 2.8), (0.45, 2.84), (0.36, 2.96), (0.16, 3.08), (0, 3.12)], OLIVE_S, sides=18, smooth=50)
    m.tube([(0, 0, 3.1), (0, 0, 3.5)], [0.025, 0.006], BRASS, sides=6, steps=1)
    m.box((0.7, 1.0, 0.95), IRON, at=(1.42, 0, 0.62), bevel=0.06)
    door(m, 1.76, 0.7, 0.72, 0.14)
    m.box((0.7, 0.9, 0.06), DECK, at=(2.05, 0, 0.13), rot=(0, 9, 0), bevel=0.015)
    m.box((0.5, 0.3, 0.12), TEAM, at=(1.56, 0, 1.16), bevel=0.03)
    m.bone('crane', 'root', (-0.5, 1.1, 1.5), idle(rot=(0, 0, 34), speed=0.35))
    m.cyl(0.13, 0.11, 0.7, IRON_S, at=(-0.5, 1.1, 1.75), sides=10)
    m.tube([(-0.5, 1.1, 2.05), (0.05, 1.75, 2.5), (0.3, 2.05, 2.4)], [0.06, 0.05, 0.04], BRASS, sides=7, steps=6)
    m.tube([(-0.5, 1.1, 2.3), (0.05, 1.75, 2.5)], [0.018, 0.018], IRON_S, sides=5, steps=1)
    m.tube([(0.3, 2.05, 2.4), (0.3, 2.05, 1.7)], [0.012, 0.012], DARK, sides=5, steps=1)
    m.box((0.14, 0.14, 0.12), IRON_S, at=(0.3, 2.05, 1.65), bevel=0.02)
    m.bone('dish', 'root', (-0.55, -0.85, 1.9), idle(rot=(0, 0, 55), speed=0.5))
    m.tube([(-0.55, -0.85, 1.85), (-0.55, -0.85, 2.3)], [0.045, 0.035], IRON_S, sides=7, steps=1)
    m.lathe([(0, -0.02), (0.14, 0.01), (0.26, 0.09), (0.29, 0.15), (0.25, 0.1), (0.13, 0.03), (0, 0.0)], CREAM_S, at=(-0.55, -0.85, 2.34), rot=(0, 55, 0), sides=16)
    m.on('root')
    crate(m, (-1.5, 1.15, 0.14), 0.36, 20)
    crate(m, (-1.75, 0.75, 0.14), 0.28, -15, OLIVE)
    barrel(m, (-1.2, -1.75, 0.14))
    barrel(m, (-1.48, -1.62, 0.14), mat=TEAM_S)
    lamp_post(m, (1.9, 1.05, 0.14))
    lamp_post(m, (1.9, -1.05, 0.14))
    return m


def billet():
    m = Model('billet', 1.4, seed=52)
    m.box((1.84, 1.84, 0.1), DECK, at=(0, 0, 0.05), bevel=0.03)
    m.loft([(-0.78, 0.68, 0.86, 0.1, 2.3), (0.72, 0.68, 0.86, 0.1, 2.3)], OLIVE, sides=16, start=0, end=180, thick=0.05, bevel=0.01, steps=1)
    for x in (-0.78, -0.4, -0.03, 0.35, 0.72):
        m.loft([(x - 0.04, 0.71, 0.89, 0.1, 2.3), (x + 0.04, 0.71, 0.89, 0.1, 2.3)], IRON_S if abs(x) < 0.7 else BRASS, sides=16, start=0, end=180, thick=0.05, bevel=0.008)
    m.loft([(-0.34, 0.72, 0.9, 0.1, 2.3), (-0.1, 0.72, 0.9, 0.1, 2.3)], TEAM, sides=16, start=0, end=180, thick=0.035, bevel=0.006)
    for x in (0.7, -0.76):
        arch_wall(m, x, 0.68, 0.86, 0.1, CREAM, 2.3)
    door(m, 0.72, 0.36, 0.46, 0.08)
    for s in (1, -1):
        m.cyl(0.1, 0.1, 0.05, BRASS, at=(0.74, 0.42 * s, 0.5), rot=(0, 90, 0), sides=12)
        m.cyl(0.07, 0.07, 0.06, GLASS, at=(0.75, 0.42 * s, 0.5), rot=(0, 90, 0), sides=12, bevel=0)
        for x in (-0.55, 0.16):
            m.box((0.24, 0.05, 0.16), GLASS, at=(x, 0.675 * s, 0.42), rot=(-8 * s, 0, 0), bevel=0.01)
            m.box((0.3, 0.045, 0.22), BRASS, at=(x, 0.665 * s, 0.42), rot=(-8 * s, 0, 0), bevel=0.01)
    m.tube([(-0.5, 0.3, 0.8), (-0.5, 0.3, 1.24)], [0.07, 0.06], IRON_S, sides=10, steps=1)
    m.cyl(0.1, 0.03, 0.08, BRASS, at=(-0.5, 0.3, 1.28), sides=10)
    sandbags(m, -0.6, 0.4, 0.83, 0.1)
    sandbags(m, -0.6, 0.4, -0.83, 0.1)
    crate(m, (0.72, -0.72, 0.1), 0.2, 12)
    shoulder_lantern(m, (0.84, 0.0, 0.92))
    return m


def muster():
    m = Model('muster', 2.3, seed=53)
    pad(m, 2.9, 0.1, 4, 45)
    m.box((2.2, 1.9, 1.05), CREAM, at=(-0.12, 0, 0.62), bevel=0.06, segments=3)
    m.box((2.26, 1.96, 0.24), OLIVE, at=(-0.12, 0, 0.24), bevel=0.04)
    gable(m, -1.2, 0.96, 0.96, 1.12, 1.72, OLIVE)
    for x in (-1.2, 0.94):
        m.sheet([(-0.94, 1.1), (0.94, 1.1), (0, 1.7)], 0.08, CREAM, plane='yz', at=(x, 0, 0))
    door(m, 0.98, 0.74, 0.8, 0.1)
    m.cyl(0.2, 0.2, 0.1, BRASS, at=(1.0, 0, 1.36), rot=(0, 90, 0), sides=16)
    m.cyl(0.15, 0.15, 0.12, GLASS, at=(1.0, 0, 1.36), rot=(0, 90, 0), sides=16, bevel=0)
    for s in (1, -1):
        for x in (-0.85, -0.12, 0.6):
            m.box((0.34, 0.06, 0.26), BRASS, at=(x, 0.955 * s, 0.78), bevel=0.015)
            m.box((0.27, 0.07, 0.19), GLASS, at=(x, 0.96 * s, 0.78), bevel=0.01)
        for x in (-0.49, 0.24):
            m.box((0.14, 0.14, 1.0), OLIVE, at=(x, 0.97 * s, 0.6), rot=(4 * s, 0, 0), bevel=0.03, taper=(0.9, 0.6))
        m.sheet([(-0.15, 0), (0.15, 0), (0.15, -0.55), (0, -0.68), (-0.15, -0.55)], 0.03, TEAM_S, plane='yz', at=(1.02, 0.68 * s, 1.12), bevel=0.006)
        m.box((0.05, 0.36, 0.04), BRASS, at=(1.03, 0.68 * s, 1.13), bevel=0.008)
        lamp_post(m, (1.26, 1.1 * s, 0.1), 0.72)
        sandbags(m, 0.52 if s > 0 else -1.16, 1.16 if s > 0 else -0.52, 1.24, 0.1, along='y')
    m.box((0.42, 0.42, 0.62), CREAM, at=(-0.72, 0, 1.86), bevel=0.04)
    m.box((0.5, 0.5, 0.07), OLIVE_S, at=(-0.72, 0, 2.18), bevel=0.02)
    for a in (0, 90, 180, 270):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.box((0.04, 0.24, 0.22), GLASS, at=(-0.72 + c * 0.21, s * 0.21, 1.98), rot=(0, 0, a), bevel=0.01)
    m.cyl(0.3, 0.02, 0.24, OLIVE_S, at=(-0.72, 0, 2.33), rot=(0, 0, 45), sides=4)
    crate(m, (-1.2, 1.2, 0.1), 0.26, 8)
    barrel(m, (-0.85, 1.22, 0.1), 0.1, 0.27)
    return m


def pump():
    m = Model('pump', 1.9, seed=54)
    pad(m, 2.9, 0.1)
    m.lathe([(0.0, 0.32), (0.4, 0.32), (0.52, 0.24), (0.56, 0.1)], IRON, at=(0.62, 0, 0), sides=16)
    m.cyl(0.2, 0.16, 0.4, PHOS, at=(0.62, 0, 0.46), sides=12, bevel=0)
    m.lathe([(0.2, -0.03), (0.25, 0), (0.2, 0.03)], BRASS, at=(0.62, 0, 0.64), sides=14)
    for s in (1, -1):
        for x in (-0.36, 0.14):
            m.tube([(x - 0.08 if x < 0 else x + 0.08, 0.34 * s, 0.1), (-0.11, 0.09 * s, 1.36)], [0.05, 0.04], OLIVE_S, sides=7, steps=1)
        m.tube([(-0.32, 0.23 * s, 0.6), (0.1, 0.23 * s, 0.6)], [0.03, 0.03], BRASS, sides=6, steps=1)
    m.cyl(0.09, 0.09, 0.34, BRASS, at=(-0.11, 0, 1.38), rot=(90, 0, 0), sides=12)
    m.bone('beam', 'root', (-0.11, 0, 1.38), idle(rot=(0, 17, 0), speed=1.7))
    m.box((1.5, 0.14, 0.17), TEAM, at=(-0.06, 0, 1.44), bevel=0.03)
    m.sheet([(0, -0.3), (0.12, -0.26), (0.2, 0), (0.12, 0.26), (0, 0.3)], 0.16, IRON_S, at=(0.6, 0, 1.4), bevel=0.02)
    m.box((0.32, 0.34, 0.4), IRON, at=(-0.82, 0, 1.36), bevel=0.05)
    m.bone('rod', 'root', (0.62, 0, 1.0), idle(move=(0, 0, -0.17), speed=1.7))
    m.tube([(0.62, 0, 0.55), (0.66, 0, 1.22)], [0.028, 0.028], BRASS, sides=7, steps=1)
    m.on('root')
    for i, (x, y) in enumerate(((-0.8, 0.82), (-0.18, 1.0), (-0.8, -0.82))):
        m.lathe([(0, 0.98), (0.12, 0.96), (0.25, 0.86), (0.28, 0.74), (0.28, 0.2), (0.24, 0.1)], CREAM_S if i % 2 else CREAM, at=(x, y, 0), sides=16, smooth=50)
        m.lathe([(0.285, 0.4), (0.292, 0.42), (0.292, 0.6), (0.285, 0.62)], TEAM_S, at=(x, y, 0), sides=16)
        a = math.degrees(math.atan2(-y, -x)) + 180
        m.box((0.05, 0.07, 0.4), PHOS, at=(x + 0.29, y, 0.5), bevel=0)
        m.box((0.045, 0.12, 0.46), BRASS, at=(x + 0.282, y, 0.5), bevel=0.01)
        m.tube([(x, y, 0.98), (x, y, 1.1), (x + 0.2, y * 0.8, 1.1), (x + 0.45, y * 0.5, 0.5), (0.45, y * 0.25, 0.3)], [0.04, 0.04], PIPE, sides=7)
    m.box((0.5, 0.5, 0.4), OLIVE, at=(-0.9, 0, 0.3), bevel=0.05)
    m.bone('fly', 'root', (-0.9, -0.32, 0.5), spin((0, 1, 0), 2.4))
    m.lathe([(0.24, -0.04), (0.28, -0.04), (0.28, 0.04), (0.24, 0.04), (0.24, -0.04)], IRON_S, at=(-0.9, -0.32, 0.5), rot=(90, 0, 0), sides=18)
    for a in (0, 60, 120):
        m.box((0.5, 0.03, 0.04), BRASS, at=(-0.9, -0.32, 0.5), rot=(0, a, 0), bevel=0)
    m.on('root')
    lamp_post(m, (1.1, 0.85, 0.1), 0.6)
    rail(m, [(1.3, -0.6, 0.1), (0.95, -1.05, 0.1), (0.3, -1.25, 0.1)], 0.3, r=0.016)
    return m


def motorshed():
    m = Model('motorshed', 2.7, seed=55)
    pad(m, 3.86, 0.1, 4, 45)
    m.box((2.9, 2.7, 0.36), CONCRETE, at=(-0.25, 0, 0.26), bevel=0.05)
    m.loft([(-1.66, 1.3, 1.72, 0.4, 2.5), (1.1, 1.3, 1.72, 0.4, 2.5)], OLIVE, sides=20, start=0, end=180, thick=0.08, bevel=0.012)
    for i in range(6):
        x = -1.66 + i * 2.76 / 5
        m.loft([(x - 0.07, 1.36, 1.78, 0.4, 2.5), (x + 0.07, 1.36, 1.78, 0.4, 2.5)], CREAM if i % 5 else BRASS, sides=20, start=0, end=180, thick=0.08, bevel=0.012)
    m.loft([(-0.46, 1.345, 1.765, 0.4, 2.5), (-0.1, 1.345, 1.765, 0.4, 2.5)], TEAM, sides=20, start=0, end=180, thick=0.05, bevel=0.01)
    for x in (-1.6, 0.98):
        arch_wall(m, x, 1.29, 1.71, 0.4, CREAM, 2.5)
    m.box((0.12, 2.0, 1.2), IRON_S, at=(1.03, 0, 0.86), bevel=0.03)
    for i in range(6):
        m.box((0.08, 1.74, 0.16), DECK if i % 2 else IRON, at=(1.1, 0, 0.42 + i * 0.175), bevel=0.02)
    for s in (1, -1):
        m.box((0.09, 0.14, 1.12), TEAM, at=(1.115, 0.8 * s, 0.86), bevel=0.015)
        headlight(m, (1.14, 1.08 * s, 1.3), 0.08)
        lamp_post(m, (1.66, 1.5 * s, 0.1), 0.85)
        for x in (-1.2, -0.75, 0.3, 0.75):
            m.box((0.3, 0.06, 0.24), GLASS, at=(x, 1.33 * s, 0.92), rot=(-5 * s, 0, 0), bevel=0.012)
            m.box((0.37, 0.05, 0.31), BRASS, at=(x, 1.322 * s, 0.92), rot=(-5 * s, 0, 0), bevel=0.012)
    m.box((0.12, 1.5, 0.26), CREAM, at=(1.06, 0, 1.68), bevel=0.03)
    m.box((0.13, 0.9, 0.09), LAMP, at=(1.09, 0, 1.68), bevel=0.01)
    m.box((0.8, 1.9, 0.05), DECK, at=(1.5, 0, 0.12), rot=(0, 5, 0), bevel=0.01)
    for x in (-1.2, -0.9):
        m.tube([(x, 0.6, 1.8), (x, 0.6, 2.6)], [0.1, 0.085], IRON_S, sides=10, steps=1)
        m.lathe([(0.09, -0.03), (0.12, 0), (0.09, 0.03)], BRASS, at=(x, 0.6, 2.56), sides=10)
    m.bone('gantry', 'root', (0.35, 0, 2.2), idle(move=(0, 0.55, 0), speed=0.45))
    m.box((0.36, 0.42, 0.24), TEAM, at=(0.35, 0, 2.38), bevel=0.04)
    m.tube([(0.35, 0, 2.3), (1.35, 0, 2.3)], [0.05, 0.05], IRON_S, sides=7, steps=1)
    m.tube([(1.3, 0, 2.3), (1.3, 0, 1.95)], [0.014, 0.014], DARK, sides=5, steps=1)
    m.box((0.13, 0.13, 0.14), BRASS, at=(1.3, 0, 1.9), bevel=0.02)
    m.on('root')
    m.box((0.1, 2.0, 0.09), IRON_S, at=(0.35, 0, 2.21), bevel=0.015)
    for i, (x, y) in enumerate(((-1.55, 1.55), (-1.2, 1.62), (-1.38, 1.6))):
        z = 0.1 if i < 2 else 0.3
        m.lathe([(0.1, -0.06), (0.19, -0.06), (0.21, 0), (0.19, 0.06), (0.1, 0.06), (0.1, -0.06)], RUBBER, at=(x, y, z + 0.06), sides=16)
    crate(m, (0.5, 1.6, 0.1), 0.32, 14)
    barrel(m, (0.1, 1.62, 0.1))
    barrel(m, (-0.2, -1.62, 0.1), mat=TEAM_S)
    crate(m, (-0.7, -1.6, 0.1), 0.34, -8, OLIVE)
    return m


def floodlamp():
    m = Model('floodlamp', 3.0, seed=56)
    pad(m, 1.86, 0.12)
    m.box((0.9, 0.9, 0.34), CREAM, at=(0, 0, 0.28), bevel=0.06, taper=(0.86, 0.86), segments=3)
    m.box((0.92, 0.3, 0.345), TEAM, at=(0, 0, 0.283), bevel=0.06, taper=(0.86, 0.95))
    corners = [(1, 1), (1, -1), (-1, -1), (-1, 1)]
    for a, b in corners:
        m.tube([(0.33 * a, 0.33 * b, 0.44), (0.17 * a, 0.17 * b, 2.0)], [0.035, 0.03], OLIVE_S, sides=6, steps=1)
    for i in range(4):
        z0, z1 = 0.5 + i * 0.37, 0.87 + i * 0.37
        k0, k1 = 0.325 - i * 0.038, 0.287 - i * 0.038
        for (a, b), (c, d) in zip(corners, corners[1:] + corners[:1]):
            m.tube([(k0 * a, k0 * b, z0), (k1 * c, k1 * d, z1)], [0.016, 0.016], BRASS, sides=5, steps=1)
            m.tube([(k1 * a, k1 * b, z1), (k1 * c, k1 * d, z1)], [0.016, 0.016], BRASS, sides=5, steps=1)
    m.lathe([(0, 0.0), (0.36, 0.0), (0.4, 0.04), (0.4, 0.08), (0, 0.08)], IRON_S, at=(0, 0, 2.0), sides=16)
    rail(m, [(math.cos(math.radians(a)) * 0.37, math.sin(math.radians(a)) * 0.37, 2.08) for a in range(60, 301, 30)], 0.15, r=0.01)
    m.bone('head', 'root', (0, 0, 2.1), idle(rot=(0, 0, 5), speed=0.7), strike(move=(-0.05, 0, 0)))
    m.cyl(0.12, 0.1, 0.3, IRON_S, at=(0, 0, 2.2), sides=10)
    m.box((0.3, 0.36, 0.26), CREAM, at=(-0.02, 0, 2.36), bevel=0.05)
    for s in (1, -1):
        m.tube([(0.1, 0.1 * s, 2.32), (0.72, 0.1 * s, 2.32)], [0.036, 0.03], IRON_S, sides=9, steps=1)
        m.tube([(0.64, 0.1 * s, 2.32), (0.76, 0.1 * s, 2.32)], [0.045, 0.045], BRASS, sides=9, steps=1)
        m.box((0.2, 0.12, 0.16), OLIVE, at=(-0.1, 0.25 * s, 2.3), bevel=0.03)
    m.box((0.1, 1.2, 0.1), BRASS, at=(0, 0, 2.58), bevel=0.02)
    m.box((0.1, 0.9, 0.08), BRASS, at=(-0.02, 0, 2.86), bevel=0.02)
    for y, z in ((0.45, 2.58), (0.15, 2.58), (-0.15, 2.58), (-0.45, 2.58), (0.3, 2.86), (0.0, 2.86), (-0.3, 2.86)):
        m.lathe([(0, -0.13), (0.07, -0.12), (0.12, 0.0), (0.135, 0.04), (0.115, 0.04)], OLIVE_S, at=(0.1, y, z), rot=(0, 104, 0), sides=12)
        m.cyl(0.108, 0.108, 0.02, LAMP, at=(0.13, y, z - 0.007), rot=(0, 104, 0), sides=12, bevel=0)
    m.on('root')
    sandbags(m, -0.45, 0.45, 0.78, 0.1, along='y')
    sandbags(m, -0.4, 0.4, 0.78, 0.1)
    sandbags(m, -0.4, 0.4, -0.78, 0.1)
    return m


def gear(m, at, r, w, mat, teeth=12, rot=(90, 0, 0)):
    m.lathe([(r * 0.72, -w / 2), (r, -w / 2), (r, w / 2), (r * 0.72, w / 2), (r * 0.72, -w / 2)], mat, at=at, rot=rot, sides=teeth * 2, smooth=25)
    x, y, z = at
    for k in range(teeth):
        a = 360 / teeth * k
        c, s = math.cos(math.radians(a)) * r * 1.05, math.sin(math.radians(a)) * r * 1.05
        m.box((r * 0.18, w * 0.96, r * 0.16), mat, at=(x + c, y, z + s), rot=(0, -a, 0), bevel=0.006)
    for a in (0, 60, 120):
        m.box((r * 1.5, w * 0.6, r * 0.12), mat, at=at, rot=(0, a, 0), bevel=0.004)
    m.cyl(r * 0.18, r * 0.18, w * 1.6, IRON_S, at=at, rot=(90, 0, 0), sides=10)


def workshop():
    m = Model('workshop', 2.0, seed=57)
    pad(m, 2.9, 0.1)
    m.lathe([(0, 1.1), (0.78, 1.1), (0.9, 1.0), (0.94, 0.7), (0.94, 0.1)], CREAM, at=(0, 0, 0), sides=8, rot=(0, 0, 22.5), smooth=20)
    m.lathe([(0.95, 0.12), (0.985, 0.14), (0.985, 0.32), (0.95, 0.34)], OLIVE, sides=8, rot=(0, 0, 22.5), smooth=20)
    m.lathe([(0.0, 1.62), (0.18, 1.6), (0.62, 1.3), (0.96, 1.08), (0.98, 1.02), (0.88, 1.02)], OLIVE, sides=8, rot=(0, 0, 22.5), smooth=20)
    for k in range(8):
        a = 45 * k + 22.5
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.tube([(c * 0.98, s * 0.98, 1.08), (c * 0.2, s * 0.2, 1.62)], [0.03, 0.03], BRASS, sides=6, steps=1)
    for k in range(1, 8):
        a = 45 * k
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        m.box((0.05, 0.42, 0.32), BRASS, at=(c * 0.865, s * 0.865, 0.7), rot=(0, 0, a), bevel=0.012)
        m.box((0.06, 0.34, 0.24), GLASS if k % 2 else TEAM_S, at=(c * 0.87, s * 0.87, 0.7), rot=(0, 0, a), bevel=0.01)
    door(m, 0.88, 0.42, 0.62, 0.1)
    m.cyl(0.2, 0.2, 0.2, CREAM_S, at=(0, 0, 1.68), sides=14)
    m.bone('scope', 'root', (0, 0, 1.8), idle(rot=(0, 0, 60), speed=0.3))
    m.ball(0.17, BRASS, at=(0, 0, 1.82), scale=(1, 1, 0.9))
    m.tube([(-0.2, 0, 1.78), (0.4, 0, 2.08)], [0.075, 0.1], CREAM_S, sides=12, steps=1)
    m.tube([(0.38, 0, 2.07), (0.42, 0, 2.09)], [0.112, 0.112], BRASS, sides=12, steps=1)
    m.tube([(0.41, 0, 2.085), (0.43, 0, 2.095)], [0.085, 0.085], GLASS, sides=12, steps=1)
    m.bone('gear', 'root', (-0.5, -1.02, 0.62), spin((0, 1, 0), 0.9))
    gear(m, (-0.5, -1.02, 0.62), 0.36, 0.09, BRASS, 14)
    m.bone('gear2', 'root', (0.05, -1.02, 0.42), spin((0, 1, 0), -1.4))
    gear(m, (0.05, -1.02, 0.42), 0.22, 0.09, IRON_S, 9)
    m.on('root')
    m.tube([(-0.75, 0.75, 0.1), (-0.75, 0.75, 1.72)], [0.14, 0.11], IRON, sides=12, steps=1)
    m.lathe([(0.11, -0.04), (0.15, 0), (0.11, 0.04)], BRASS, at=(-0.75, 0.75, 1.68), sides=12)
    m.tube([(-0.75, 0.75, 0.95), (-0.4, 0.4, 1.0)], [0.08, 0.08], PIPE, sides=8, steps=1)
    m.box((0.7, 0.36, 0.05), WOOD, at=(0.4, 1.12, 0.42), bevel=0.012)
    for x in (0.12, 0.68):
        m.box((0.05, 0.3, 0.32), IRON_S, at=(x, 1.12, 0.26), bevel=0.01)
    m.tube([(0.2, 1.1, 0.49), (0.6, 1.14, 0.49)], [0.03, 0.026], IRON_S, sides=8, steps=1)
    m.box((0.14, 0.12, 0.1), TEAM_S, at=(0.3, 1.18, 0.49), rot=(0, 0, 20), bevel=0.02)
    crate(m, (-0.15, 1.15, 0.1), 0.26, 12)
    lamp_post(m, (1.12, 0.62, 0.1), 0.62)
    return m


BUILDINGS = [landing, billet, muster, pump, motorshed, floodlamp, workshop]
UNITS = [sapper, linesman, torchbearer, corpsman, longlight, kestrel, lighthouse]
