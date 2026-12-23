"""The rough volumes of all 21 base buildings, in tiles, on their exact plots. Front is +z."""
import math

from blockouts import box, dome, drum, gable

ROUND = [i * math.tau / 8 for i in range(8)]


def ring(count, radius, piece, start=0.0):
    """Repeats a piece around the middle of the plot."""
    turns = [start + i * math.tau / count for i in range(count)]
    return sum((piece(radius * math.cos(a), radius * math.sin(a)) for a in turns), [])


def corners(x, z, piece):
    return sum((piece(sx * x, sz * z) for sx in (-1, 1) for sz in (-1, 1)), [])


def larger(faces, times):
    return [[point * times for point in face] for face in faces]


SITE_BLOCKS = {
    'landing': lambda: corners(2, 1.9, lambda x, z: box(x, z, 0.8, 0.8, 0.25) + box(x * 0.85, z * 0.85, 0.45, 0.45, 1.1, 0.2)) + box(0, -0.3, 3.6, 3, 1.3, 0.8) + dome(0, -0.4, 1.4, 0.9, 2.1) + box(0, 1.8, 0.9, 1.6, 0.5) + drum(1.2, -1.3, 0.14, 1.5, 2.1, sides=8) + drum(1.2, -1.3, 0.35, 0.4, 3.4),
    'billet': lambda: box(0, 0, 1.9, 1.8, 0.2) + sum((box(x, 0, 0.55, 1.5, 0.6, 0.2) for x in (-0.62, 0, 0.62)), []) + box(0.1, -0.4, 1.3, 0.7, 0.08, 1.15) + drum(-0.65, -0.55, 0.25, 0.5, 0.8),
    'muster': lambda: box(0, -0.3, 2.8, 2, 1.3) + box(0, -0.3, 2.4, 1.6, 0.15, 1.3) + box(0, 1.1, 1.7, 0.8, 0.12) + box(1, -0.8, 0.5, 0.5, 0.5, 1.45),
    'pump': lambda: drum(0, 0, 0.9, 0.35) + drum(0, 0, 0.7, 1, 0.35, 1.25) + box(0, 0, 2.2, 0.35, 0.35, 1.45) + drum(1.1, 0.9, 0.35, 0.9) + corners(1.1, 0.9, lambda x, z: box(x, z, 0.3, 0.3, 0.3)),
    'motorshed': lambda: box(-1.6, 0, 0.6, 3.4, 1.9) + box(1.6, 0, 0.6, 3.4, 1.9) + box(0, -1.5, 2.8, 0.5, 1.5) + box(0, -0.2, 3.6, 0.5, 0.35, 1.9) + box(0, 0.4, 1.5, 1.7, 0.5, 0.2) + box(0, 0, 3.8, 3.7, 0.12),
    'floodlamp': lambda: corners(0.7, 0.65, lambda x, z: box(x, z, 0.3, 0.3, 0.3) + box(x * 0.6, z * 0.6, 0.16, 0.16, 1.3, 0.2)) + drum(0, 0, 0.65, 0.18, 1.4) + box(0, 0.05, 0.8, 0.6, 0.5, 1.6) + box(0, 0.65, 0.3, 0.8, 0.2, 1.7),
    'workshop': lambda: box(0, 0, 2.8, 2.7, 0.2) + box(-0.4, -0.2, 1.9, 1.8, 0.7, 0.2) + dome(-0.4, -0.2, 0.95, 0.7, 0.9) + box(1.05, 0, 0.4, 2.2, 0.4, 0.2) + drum(0.8, -1, 0.3, 0.12, 1.5),
    'hollow': lambda: drum(0, 0, 2.4, 1.3, 0, 1.75) + drum(0, 0, 1.75, 0.3, 1.3, 1.9) + drum(0, 0, 1.2, 0.02, 1.62) + ring(8, 1.95, lambda x, z: drum(x, z, 0.24, 1.9, 0, 0.1, 8), 0.39),
    'clutch': lambda: drum(0, 0, 0.8, 0.35) + dome(-0.25, 0, 0.42, 0.7, 0.3) + dome(0.3, -0.1, 0.38, 0.65, 0.3) + dome(0.05, 0.35, 0.34, 0.5, 0.3) + ring(6, 0.8, lambda x, z: drum(x, z, 0.15, 0.9, 0, 0.06, 8)),
    'warren': lambda: dome(0, -0.1, 1.4, 1.5) + dome(-0.8, 0.6, 0.6, 0.8) + dome(0.85, 0.55, 0.55, 0.7) + dome(0, 1, 0.5, 0.6),
    'glowroot': lambda: drum(0, 0, 1.3, 0.5, 0, 0.9) + box(0, -0.6, 0.6, 0.6, 1.5, 0.3) + box(0, -0.1, 0.55, 1.2, 0.5, 1.7) + drum(-0.8, 0.8, 0.35, 0.6) + drum(0, 1.05, 0.35, 0.6) + drum(0.8, 0.8, 0.35, 0.6),
    'chasm': lambda: drum(0, 0, 1.9, 0.5, 0, 1.6) + box(0, 0, 2.2, 1, 0.04, 0.5) + sum((box(x, z, 0.3, 0.9, 1.4, 0.2) for x in (-1.2, -0.4, 0.4, 1.2) for z in (-1, 1)), []),
    'stalk': lambda: drum(0, 0, 0.85, 0.4, 0, 0.45) + drum(0, 0, 0.42, 1.2, 0.3, 0.32) + dome(0, 0, 0.55, 0.45, 1.3) + box(0, 0.45, 0.45, 0.9, 0.4, 1.6),
    'marrow': lambda: drum(0, 0, 1.45, 0.7, 0, 1.25) + drum(0, 0, 1.25, 0.12, 0.7, 1.0) + drum(0, 0, 0.75, 0.02, 0.82) + box(0, -1.05, 0.35, 0.6, 1.2, 0.2),
    'highcamp': lambda: drum(0, 0, 1.3, 0.15) + drum(0, 0, 0.6, 0.8, 1, 0.45, 9) + ring(7, 1.95, lambda x, z: box(x, z, 0.75, 0.35, 2.5, 0.15, math.atan2(z, x) + math.pi / 2), 0.45),
    'cairn': lambda: drum(0, 0, 0.9, 0.5) + drum(0.05, 0, 0.75, 0.25, 0.65) + drum(-0.05, 0, 0.6, 0.22, 1.05) + drum(0.05, 0, 0.45, 0.2, 1.42),
    'ring': lambda: drum(0, 0, 1.35, 0.3, 0.1, 1.45) + drum(0, 0, 1.15, 0.02, 0.42) + ring(3, 1.35, lambda x, z: box(x, z, 0.2, 0.2, 1.1, 0.3), 0.52),
    'still': lambda: drum(0, 0, 0.7, 0.3) + corners(0.8, 0.75, lambda x, z: box(x, z, 0.75, 0.75, 0.6, 0.1, 0.78)) + sum((drum(0, 0, r, 0.08, 0.7 + i * 0.33) for i, r in enumerate((0.6, 0.5, 0.42, 0.34, 0.26))), []),
    'kennel': lambda: box(-1.4, 0, 0.8, 3.2, 1.7) + box(1.4, 0, 0.8, 3.2, 1.7) + box(0, 0.2, 1.1, 1.8, 0.5, 0.6) + drum(0, -1.3, 0.8, 0.15, 2),
    'totem': lambda: drum(0, 0, 0.5, 0.45, 0, 0.35) + drum(0, 0, 0.45, 0.45, 0.6, 0.35) + drum(0, 0, 0.4, 0.45, 1.2, 0.3) + dome(0, 0.05, 0.5, 0.5, 1.8),
    'reliquary': lambda: drum(0, 0, 1.3, 0.5) + ring(5, 0.9, lambda x, z: box(x, z, 0.4, 0.15, 0.6, 0.6), 1.57) + box(0, -0.7, 2.7, 0.9, 0.2, 1.6),
}
for turret, times in {'floodlamp': 1.22, 'stalk': 1.18, 'totem': 1.45}.items():
    SITE_BLOCKS[turret] = lambda build=SITE_BLOCKS[turret], times=times: larger(build(), times)
