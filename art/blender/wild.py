"""What the planet offers: skyiron that fell from the rings, and phosphor blooms."""
import math

from kit import Mat, Model, idle

IRON = Mat(0x5C6E8C, 'bone', metal=0.6, wear=0.9)
BRIGHT = Mat(0x8FA6CC, 'bone', metal=0.75, wear=0.8)
EMBER = Mat(0xFF5A14, 'smooth', glow=1.6)
SOIL = Mat(0xC4C4C4, 'hide', team=1.0, wear=0.1)
STEM = Mat(0x5C7A66, 'flesh')
CAP = Mat(0x12B060, 'flesh', glow=0.55)
SPORE = Mat(0x22E884, 'smooth', glow=1.4)


def ore(variant):
    def make():
        m = Model(f'ore{variant}', 1.2, seed=80 + variant, dust=0.5)
        turn = variant * 1.7
        spots = [(0, 0, 0.44, 1.25), (0.38, 0.2, 0.27, 1.1), (-0.36, 0.24, 0.29, 1.0), (-0.1, -0.4, 0.26, 1.15), (0.34, -0.3, 0.2, 0.9), (0.62, -0.02, 0.13, 0.8), (-0.6, -0.14, 0.15, 0.8)]
        for i, (x, y, r, tall) in enumerate(spots):
            c, s = math.cos(turn), math.sin(turn)
            px, py = x * c - y * s, x * s + y * c
            m.rock(r, IRON if i % 3 else BRIGHT if i else IRON, at=(px, py, r * 0.62 * tall), scale=(1, 0.88, tall), seed=variant * 10 + i, detail=2)
            if i < 5:
                a = turn + i * 1.9
                m.tube([(px + math.cos(a) * r * 0.86, py + math.sin(a) * r * 0.86, r * 0.3), (px + math.cos(a + 0.35) * r * 0.84, py + math.sin(a + 0.35) * r * 0.84, r * 0.85), (px + math.cos(a + 0.1) * r * 0.6, py + math.sin(a + 0.1) * r * 0.6, r * 1.3)], [r * 0.07, r * 0.15, r * 0.05], EMBER, sides=5, steps=6)
        m.lathe([(0.5, 0.05), (0.72, 0.07), (0.86, 0.0)], SOIL, sides=14)
        return m
    make.__name__ = f'ore{variant}'
    return make


def bloom():
    m = Model('bloom', 1.1, seed=90, dust=0.3)
    m.lathe([(0, 0.05), (0.5, 0.07), (1.1, 0.09), (1.35, 0.0)], SOIL, sides=18)
    m.lathe([(0, 0.075), (0.3, 0.085), (0.44, 0.07)], SPORE, sides=16)
    for i in range(11):
        a = i * 2.4
        r = 0.28 + 0.075 * i
        x, y = math.cos(a) * r, math.sin(a) * r
        h = 0.72 - 0.045 * i + 0.12 * (i % 3)
        w = 0.24 - 0.009 * i
        m.bone(f'cap{i}', 'root', (x, y, 0.05), idle(rot=(4, 4, 0), speed=1.1, phase=i * 0.9))
        m.tube([(x * 0.92, y * 0.92, 0.02), (x * 1.04, y * 1.04, h * 0.6), (x, y, h)], [0.055, 0.035, 0.045], STEM, sides=7)
        m.lathe([(0.03, -0.015), (w * 0.8, -0.05), (w, -0.04), (w * 0.92, 0.04), (w * 0.55, 0.13), (0, 0.17)], CAP, at=(x, y, h), rot=(6 * math.sin(a), 6 * math.cos(a), 0), sides=14, smooth=60)
        for k in range(4):
            b = k * 1.571 + i
            m.ball(w * 0.13, SPORE, at=(x + math.cos(b) * w * 0.62, y + math.sin(b) * w * 0.62, h + 0.095), detail=1)
    return m


UNITS = [ore(0), ore(1), ore(2), ore(3), bloom]
