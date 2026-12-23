"""Shared parts of the scrap buildings: jacks, hull sections, and how a building goes up and comes down. The front looks along x, z is up."""
import numpy as np

from craft import scatter
from flesh import vec
from motor import ease
from rig import about, move, turn_x, turn_y, turn_z

HIDDEN = np.diag([0.0, 0.0, 0.0, 1.0])


def jack(kit, spot, top, bone, splay=0.12):
    """A hydraulic foot that levels the building on uneven ground."""
    x, y = spot
    out = np.sign(y) * splay
    kit.box(vec(x, y + out, 0.035), (0.15, 0.13, 0.035), 'iron', bone, taper=(0.8, 0.8))
    kit.drum(vec(x, y + out, 0.06), vec(x, y + out * 0.4, top * 0.62), 0.036, 0.036, 'brass', bone, 10)
    kit.drum(vec(x, y + out * 0.5, top * 0.50), vec(x, y, top), 0.062, 0.066, 'hull', bone, 12)


def panel(kit, a, b, x0, x1, kind, bone, thick=0.022, gap=0.012):
    """A hull plate between two points of a cross-section, running along x."""
    (y0, z0), (y1, z1) = a, b
    long = np.hypot(y1 - y0, z1 - z0)
    kit.box(vec((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) / 2 - gap, long / 2 - gap * 0.5, thick), kind, bone, turn_x(np.arctan2(z1 - z0, y1 - y0)))


def rib(kit, profile, x, bone, wide=0.035, deep=0.045, kind='iron'):
    """A frame hoop of the ship, following the cross-section."""
    for a, b in zip(profile, profile[1:]):
        panel(kit, a, b, x - wide, x + wide, kind, bone, deep, 0.0)


def arrive(t, start, span=0.22, high=0.9, lean=0.0):
    """A piece swung in from above during construction: hidden, lowered, home."""
    k = float(ease((t - start) / span))
    if k <= 0:
        return HIDDEN
    return about(vec(0, 0, 0), turn_y(lean * (1 - k)), (0, 0, high * (1 - k)))


def crash(t, after, pivot, turn, drop):
    """A piece that breaks loose at a moment, tips over its pivot and lands with a small bounce."""
    k = np.clip((t - after) / 0.42, 0, 1)
    fall = k * k * (1 + 0.10 * np.sin(k * np.pi * 2) * (k > 0.6))
    ax, ay, az = turn
    return about(pivot, turn_z(az * fall) @ turn_y(ay * fall) @ turn_x(ax * fall), np.asarray(drop, dtype=float) * fall)


def rest(parts, bones, floor=0.012):
    """Lifts every fallen piece until it lies on the ground instead of in it."""
    low = {}
    for part in parts:
        low[part.bone] = min(low.get(part.bone, floor), float(move(bones[part.bone], part.points)[:, 2].min()))
    return {name: about(vec(0, 0, 0), np.eye(3), (0, 0, max(0.0, floor - low.get(name, floor)))) @ m for name, m in bones.items()}


def hose(kit, points, kind, bone, radius=0.022, sag=0.0, links=9):
    """A cable or pipe through some points, hanging a little between them."""
    for a, b in zip(points, points[1:]):
        a, b = np.asarray(a, dtype=float), np.asarray(b, dtype=float)
        kit.rail([a + (b - a) * s - vec(0, 0, sag * 4 * s * (1 - s)) for s in np.linspace(0, 1, links if sag else 2)], kind, bone, radius, 7)


def barrel(kit, spot, bone, kind='rust', tall=0.30, wide=0.105):
    x, y = spot[:2]
    z = spot[2] if len(spot) > 2 else 0.0
    kit.drum(vec(x, y, z), vec(x, y, z + tall), wide, wide, kind, bone, 16, 'iron')
    for high in (0.33, 0.66):
        kit.drum(vec(x, y, z + tall * high - 0.008), vec(x, y, z + tall * high + 0.008), wide * 1.06, wide * 1.06, kind, bone, 16)


def loose(t, i, out=0.9):
    """Small gear flung off a collapsing building."""
    return scatter(np.eye(4), i, float(np.clip(t * 1.2, 0, 1)), out, 0.0)
