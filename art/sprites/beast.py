"""Shared anatomy of the swarm: chains of meat, armour rows, round mouths, bile sacs, paws, tentacles and skin sheets."""
import numpy as np

from flesh import Blob, Cone, unit, vec
from rig import Limb, about, move, swing, turn_x, turn_y
from skitter import ANKLE, PAINT, limb_shapes, noise, stature
from skitter import paint as hide
from skitter_moves import ease, track
from soft import look, tube, tube_quads

TAU = np.pi * 2
UP = vec(0, 0, 1)
AMBER, OLIVE = vec(0.50, 0.40, 0.045), vec(0.13, 0.115, 0.015)


def paint(skin):
    """The swarm's hide, with big sacs that look like cloudy bile behind veined skin instead of lamps."""
    color, gloss, team, glow = hide(skin)
    p = skin.points
    sac = skin.shares.get('sac')
    if sac is not None:
        cloud = np.clip(0.5 + 0.9 * noise.layers(p + 1.7, 9, 3), 0, 1)
        bile = OLIVE * (1 - cloud)[:, None] + AMBER * cloud[:, None]
        vein = np.clip(1 - np.abs(noise.layers(p + 6.3, 8, 2)) * 9, 0, 1)
        bile = bile * (1 - vein)[:, None] + vec(0.34, 0.10, 0.09) * vein[:, None]
        bile = bile * np.clip(0.35 + skin.cavity * 0.75, 0, 1)[:, None]
        w = np.clip(sac * 1.4 - 0.2, 0, 1)[:, None]
        color = color * (1 - w) + bile * w
        glow = sac * np.clip(cloud - 0.45, 0, 1) * 0.55 * (1 - vein)
    bone = skin.shares.get('bone')
    if bone is not None:
        crack = np.clip(1 - np.abs(noise.layers(p + 2.2, 5, 2)) * 11, 0, 1) * bone
        color = color * (1 - 0.78 * crack)[:, None]
    return np.clip(color, 0, 1), gloss, team, glow.astype(np.float32)


def chain(path, radii, bone='trunk', skin='sinew', blend=0.05, sinew=0.13):
    return [Cone(a, b, ra, rb, bone, skin, blend, sinew) for a, b, ra, rb in zip(path, path[1:], radii, radii[1:])]


def armour(path, girths, rows, seed, size=1.0, crest=1.0, bone='trunk', span=(0.04, 0.96), low=False, bare=0.0):
    """Overlapping back plates with team-coloured spines along the middle. bare is the share of plates that are missing."""
    rng = np.random.default_rng(seed)
    xs = [p[0] for p in path]
    shapes = []
    for i in range(rows):
        t = i / max(1, rows - 1)
        x = xs[0] + (xs[-1] - xs[0]) * (span[0] + (span[1] - span[0]) * t)
        girth = np.interp(x, xs, girths)
        at = vec(x, 0, np.interp(x, xs, [p[2] for p in path]))
        for side in (-1, 1):
            grow = size * (0.86 + 0.34 * rng.random())
            spot = at + vec(0, side * girth * 0.48, girth * 0.86)
            if rng.random() < bare:
                continue
            shapes.append(Blob(spot, vec(0.082, 0.092, 0.024) * grow, bone, 'plate', 0.006, (turn_x(-side * 0.50) @ turn_y(0.34)).astype(np.float32)))
            if low:
                shapes.append(Blob(at + vec(-0.015, side * girth * 1.02, girth * 0.26), vec(0.078, 0.080, 0.022) * grow, bone, 'plate', 0.006, (turn_x(-side * 1.28) @ turn_y(0.34)).astype(np.float32)))
            barb = spot + vec(-0.05, side * 0.045, -0.01) * size
            shapes.append(Cone(barb, barb + vec(-0.055, side * 0.052, 0.022) * grow, 0.017 * size, 0.002, bone, 'plate', 0.008))
        height = (0.105 + 0.085 * np.sin(np.pi * (0.12 + 0.8 * t)) + 0.03 * rng.random()) * crest
        shapes.append(Cone(at + vec(0, 0, girth - 0.02), at + vec(-0.095 * size, 0, girth + height), 0.042 * size, 0.005, bone, 'crest', 0.010))
    return shapes


def pits(spots, bone='trunk'):
    """Raised rims round holes in the hide: (point, outward way, radius)."""
    shapes = []
    for at, way, r in spots:
        side = unit(np.cross(way, vec(0.2, 0.9, 0.1)))
        lift = np.cross(way, side)
        ring = [at + (side * np.cos(a) + lift * np.sin(a)) * r for a in np.linspace(0, TAU, 9)]
        shapes += [Cone(a, b, r * 0.36, r * 0.36, bone, 'crest', 0.010) for a, b in zip(ring, ring[1:])]
    return shapes


def sacs(spots, bone='trunk', mirror=True):
    return [Blob(vec(x, y * side, z), vec(r, r * 0.92, r), bone, 'sac', 0.006) for x, y, z, r in spots for side in ((-1, 1) if mirror else (1,))]


def basis(way):
    side = unit(np.cross(way, vec(0.13, 0.31, 0.94) if abs(way[2]) < 0.9 else vec(1, 0.1, 0)))
    return side, np.cross(way, side)


def maw(centre, way, radius, bone, long=0.10, rows=2, count=13, seed=2, flat=1.0):
    """Teeth on the rim of a round mouth, raking inward and forward."""
    way = unit(np.asarray(way, dtype=np.float32))
    side, lift = basis(way)
    rng = np.random.default_rng(seed)
    shapes = []
    for row in range(rows):
        for k in range(count):
            a = (k + 0.5 * row) / count * TAU
            out = side * np.cos(a) + lift * np.sin(a) * flat
            root = centre + out * radius * (1 - 0.24 * row) - way * radius * 0.34 * row
            reach = long * (0.72 + 0.6 * rng.random()) * (1 - 0.12 * row)
            bent = root + way * reach * 0.42 - out * reach * 0.30
            tip = root + way * reach * 0.52 - out * reach * 0.92
            fat = 0.17 * reach
            shapes += [Cone(root, bent, fat, fat * 0.66, bone, 'tooth', 0.004), Cone(bent, tip, fat * 0.66, 0.0015, bone, 'tooth', 0.004)]
    return shapes


def throat(centre, way, radius, bone, deep=1.5):
    """(lip shapes, hole, gut shapes) for a mouth that opens along `way`."""
    way = unit(np.asarray(way, dtype=np.float32))
    side, lift = basis(way)
    ring = [centre + (side * np.cos(a) + lift * np.sin(a)) * radius * 1.06 for a in np.linspace(0, TAU, 13)]
    lips = [Cone(a, b, radius * 0.20, radius * 0.20, bone, 'lip', 0.02) for a, b in zip(ring, ring[1:])]
    hole = Cone(centre + way * radius * 0.4, centre - way * radius * deep, radius * 0.92, radius * 0.45, bone, 'gut', 0.02)
    return lips, hole, [Cone(centre - way * radius * 0.75, centre - way * radius * deep, radius * 0.80, radius * 0.55, bone, 'gut', 0.02)]


def paws(legs):
    return [s for name, spec in legs.items() for s in limb_shapes(name, *spec)]


def limbs_of(legs):
    return {name: Limb(hip, foot, upper, lower, ANKLE * stature(bulk)) for name, (hip, foot, upper, lower, bulk) in legs.items()}


def step(limbs, feet, roots, curl=0.0):
    """Bone matrices for every leg. feet: name -> (spot, pitch); roots: name -> the matrix the hip hangs from."""
    bones = {}
    for name, limb in limbs.items():
        root = roots[name]
        up = unit(root[:3, :3] @ UP * curl + UP * (1 - curl) + 1e-4)
        foot, pitch = feet[name]
        way = root[:3, :3] @ limb.rest_way()
        flat = unit(way - up * (way @ up))
        toes = swing(np.cross(up, flat), -pitch) @ flat
        for part, m in zip(('upper', 'lower', 'foot'), limb.pose(move(root, limb.hip), foot, toes, up)):
            bones[f'{name}.{part}'] = m
    return bones


def home(legs, shift=0.0):
    return {name: (spec[1].astype(float) + vec(shift, 0, 0), 0.0) for name, spec in legs.items()}


def gait(t, legs, beats, stride, grounded, lift=0.19):
    feet, half = {}, stride * grounded / 2
    for name, beat in beats.items():
        spot, u = legs[name][1].astype(float).copy(), (t - beat) % 1
        if u < grounded:
            spot[0] += half - stride * u
            feet[name] = (spot, 0.42 * float(ease((u / grounded - 0.7) / 0.3)))
            continue
        k = (u - grounded) / (1 - grounded)
        spot[0] += -half + 2 * half * (float(ease(k)) * 0.75 + k * 0.25)
        spot[2] = lift * np.sin(np.pi * k ** 0.85) ** 1.15
        feet[name] = (spot, float(track(k, (0, 0.42), (0.3, 0.95), (0.8, -0.35), (1, 0.0))))
    return feet


def curled(t, legs, roots, reach=0.34):
    """Legs of a dying beast: they thrash, then fold against the belly."""
    feet = {}
    for i, (name, (hip, foot, *_)) in enumerate(legs.items()):
        late = float(ease((t - 0.05 * i) / 0.75))
        flail = 0.09 * np.sin(TAU * (t * 2.2 + i * 0.37)) * (1 - float(ease((t - 0.55) / 0.45)))
        tucked = vec(hip[0] + 0.06 + flail, hip[1] * 1.7 + np.sign(hip[1]) * 0.05, hip[2] - reach + flail)
        spot = foot * (1 - late) + move(roots[name], tucked) * late
        spot[2] = max(spot[2], 0.0)
        feet[name] = (spot, 0.9 * late)
    return feet


def split(skin, stops, source='trunk'):
    """Shares one bone's skin between several along x. stops: (bone, x) from back to front."""
    weights = dict(skin.weights)
    trunk = weights.pop(source, None)
    if trunk is not None:
        xs = np.array([x for _, x in stops])
        x = np.clip(skin.points[:, 0], xs[0], xs[-1])
        i = np.clip(np.searchsorted(xs, x, side='right') - 1, 0, len(xs) - 2)
        k = ease((x - xs[i]) / (xs[i + 1] - xs[i]))
        for n, (bone, _) in enumerate(stops):
            weights[bone] = weights.get(bone, 0) + trunk * ((i == n) * (1 - k) + (i + 1 == n) * k)
    skin.weights = weights
    return skin


def swell(pivot, size, turn=None, shift=(0, 0, 0)):
    """Like about(), but also stretches by (x, y, z)."""
    return about(pivot, (np.eye(3) if turn is None else turn) @ np.diag(np.broadcast_to(size, 3).astype(float)), shift)


def writhe(root, way, long, beat, i=0, links=14, curl=0.0, droop=0.6, sway=0.5, floor=0.02):
    """A tentacle's centre line."""
    way = unit(np.asarray(way, dtype=float))
    side = unit(np.cross(way, UP + 1e-3))
    points = [np.asarray(root, dtype=float)]
    for k in range(1, links):
        s = k / (links - 1)
        phase = TAU * beat - s * 4.4 + i * 1.9
        step_ = way * (1 - 0.35 * s) + side * (np.sin(phase) * sway * (0.3 + s) + curl * s) + UP * (np.cos(phase) * sway * 0.45 - droop * s)
        spot = points[-1] + unit(step_) * long / (links - 1)
        spot[2] = max(spot[2], floor)
        points.append(spot)
    return np.array(points)


def tentacle(curve, thick, thin=0.10, tint=PAINT['sinew'], stripe=False, claw=0.16, sides=9):
    s = np.linspace(0, 1, len(curve))
    radius = thick * (thin + (1 - thin) * (1 - s) ** 0.8)
    ringed = np.repeat(s, sides)
    around = np.tile(np.arange(sides), len(curve))
    color = np.asarray(tint)[None] * (1 - 0.30 * ringed)[:, None] * (1 - 0.30 * (np.sin(ringed * 60) > 0.45))[:, None]
    dark = ease((ringed - (1 - claw)) / 0.05)[:, None] if claw else 0.0
    color = color * (1 - dark) + PAINT['claw'] * dark
    band = ((around == 1) | (around == 2)) * (ringed < 0.8) * 0.9 if stripe else 0.0
    return tube(curve, np.maximum(radius, 0.0025), sides), tube_quads(len(curve), sides), look(color, 0.24, band)


def membrane(grid, holes=(), edge=0.10, shine=0.35):
    """A thin skin over a grid of points (rows along the bone, columns out to the hem). holes: (row, column, size) as fractions."""
    rows, cols = grid.shape[:2]
    s, t = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 1, cols), indexing='ij')
    quads = np.array([[i * cols + j, (i + 1) * cols + j, (i + 1) * cols + j + 1, i * cols + j + 1] for i in range(rows - 1) for j in range(cols - 1)
                      if all(np.hypot((i + 0.5) / rows - a, ((j + 0.5) / cols - b) * 1.2) > r for a, b, r in holes)])
    flat = np.stack([s, t, s * 0], axis=-1).reshape(-1, 3).astype(np.float32)
    vein = np.clip(1 - np.abs(np.sin(s * 15 + 2.2 * np.sin(t * 4))) * 3.2, 0, 1).reshape(-1)
    blotch = np.clip(noise.layers(flat + 2, 5, 3), -1, 1)
    hem = np.clip((t.reshape(-1) - 0.35) / 0.65, 0, 1)
    color = PAINT['flesh'] * (1 - hem)[:, None] + vec(0.27, 0.21, 0.075) * hem[:, None]
    bruise = np.clip(noise.layers(flat + 7, 3, 3) * 2.2, 0, 1)
    color = color * (1 - bruise[:, None] * vec(0.35, 0.68, 0.40)) * (1 + 0.45 * blotch)[:, None] * (1 - vein[:, None] * vec(0.35, 0.86, 0.75))
    team = ((s.reshape(-1) < edge) | (s.reshape(-1) > 1.0 - edge * 0.4)) * 0.9
    glow = np.clip(hem * (0.5 + 0.7 * blotch) - vein * 0.5, 0, 1) * shine
    return grid.reshape(-1, 3), quads, look(np.clip(color, 0, 1), 0.44, team, glow)


def quill(root, way, long, thick):
    curve = np.asarray(root, dtype=float) + unit(np.asarray(way, dtype=float)) * np.linspace(0, 1, 7)[:, None] * long
    s = np.repeat(np.linspace(0, 1, 7), 6)[:, None]
    return tube(curve, thick * np.array([0.8, 1, 0.9, 0.72, 0.5, 0.27, 0.03]), 6), tube_quads(7, 6), look(PAINT['plate'] * 1.5 * (1 - s) + vec(0.42, 0.30, 0.25) * s ** 3, 0.30)
