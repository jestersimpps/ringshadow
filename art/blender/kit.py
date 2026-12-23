import json
import math
import random
import struct

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

LAYERS = ['plate', 'steel', 'fabric', 'chitin', 'flesh', 'bone', 'lacquer', 'cloak', 'hide', 'stone', 'deck', 'smooth']


class Mat:
    def __init__(self, color, layer, team=0.0, glow=0.0, metal=0.0, wear=0.35):
        self.rgb = tuple(((color >> s) & 255) / 255 for s in (16, 8, 0))
        self.layer = LAYERS.index(layer)
        self.team = team
        self.glow = glow
        self.metal = metal
        self.wear = wear


def spline(points, steps):
    pts = [Vector(p) for p in points]
    if len(pts) == 2:
        return [pts[0].lerp(pts[1], i / steps) for i in range(steps + 1)]
    out = []
    n = len(pts) - 1
    for i in range(steps + 1):
        t = i / steps * n
        k = min(int(t), n - 1)
        f = t - k
        p0, p1, p2, p3 = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, n)]
        out.append(0.5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    return out


def sample(values, t):
    if isinstance(values, (int, float)):
        return values
    x = t * (len(values) - 1)
    k = min(int(x), len(values) - 2)
    return values[k] + (values[k + 1] - values[k]) * (x - k)


class Model:
    def __init__(self, name, height, seed=1, dust=0.35):
        self.name = name
        self.height = height
        self.dust = dust
        self.rng = random.Random(seed)
        self.bones = []
        self.legs = []
        self.index = {}
        self.pieces = []
        self.current = 'root'
        self.bone('root', None, (0, 0, 0))

    def bone(self, name, parent, pivot, *channels, **extra):
        self.index[name] = len(self.bones)
        self.bones.append({'name': name, 'parent': -1 if parent is None else self.index[parent], 'pivot': tuple(pivot), 'channels': list(channels), **extra})
        self.current = name
        return self

    def on(self, name):
        self.current = name
        return self

    def leg(self, name, parent, hip, knee, foot, phase, lift=0.16, stride=0.34):
        self.bone(f'{name}_a', parent, hip)
        self.bone(f'{name}_b', f'{name}_a', knee)
        self.bone(f'{name}_c', f'{name}_b', foot)
        self.legs.append({'upper': self.index[f'{name}_a'], 'phase': phase, 'lift': lift, 'stride': stride})

    def _emit(self, bm, mat, at=(0, 0, 0), rot=(0, 0, 0), scale=1.0, smooth=38, blend=None, edges=None, shade=1.0):
        s = Vector((scale, scale, scale)) if isinstance(scale, (int, float)) else Vector(scale)
        m = Matrix.Translation(Vector(at)) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal(s).to_4x4()
        bm.transform(m)
        if m.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        self.pieces.append({'bm': bm, 'mat': mat, 'bone': self.current, 'smooth': smooth, 'blend': blend, 'edges': edges, 'shade': shade * self.rng.uniform(0.94, 1.05)})
        return self

    def _bevel(self, bm, width, segments=2):
        if width <= 0:
            return None
        edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(28)]
        layer = bm.faces.layers.int.new('edge')
        before = set(bm.faces)
        result = bmesh.ops.bevel(bm, geom=edges, offset=width, segments=segments, profile=0.6, affect='EDGES', clamp_overlap=True)
        for f in result['faces']:
            if f not in before:
                f[layer] = 1
        return layer

    def box(self, size, mat, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, taper=(1, 1), shear=0.0, segments=2, **kw):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
            if v.co.z > 0:
                v.co.x = v.co.x * taper[0] + shear
                v.co.y *= taper[1]
        layer = self._bevel(bm, bevel, segments)
        return self._emit(bm, mat, at, rot, edges=layer is not None, **kw)

    def cyl(self, r1, r2, h, mat, at=(0, 0, 0), rot=(0, 0, 0), sides=12, bevel=0.015, **kw):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r1, radius2=max(r2, 0.0005), depth=h)
        layer = self._bevel(bm, bevel, 1)
        return self._emit(bm, mat, at, rot, edges=layer is not None, **kw)

    def ball(self, r, mat, at=(0, 0, 0), scale=1.0, rot=(0, 0, 0), detail=2, **kw):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
        return self._emit(bm, mat, at, rot, scale, smooth=180, **kw)

    def lathe(self, profile, mat, at=(0, 0, 0), rot=(0, 0, 0), sides=16, arc=360, scale=1.0, **kw):
        bm = bmesh.new()
        full = arc >= 360
        rings = []
        count = sides if full else sides + 1
        for r, z in profile:
            if r < 1e-4:
                rings.append([bm.verts.new((0, 0, z))] * count)
            else:
                rings.append([bm.verts.new((r * math.cos(math.radians(arc * i / sides)), r * math.sin(math.radians(arc * i / sides)), z)) for i in range(count)])
        self._skin(bm, rings, full)
        return self._emit(bm, mat, at, rot, scale, **kw)

    def _skin(self, bm, rings, closed):
        for a, b in zip(rings, rings[1:]):
            n = len(a)
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                quad = []
                for v in (a[i], a[j], b[j], b[i]):
                    if v not in quad:
                        quad.append(v)
                if len(quad) > 2:
                    try:
                        bm.faces.new(quad)
                    except ValueError:
                        pass
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    def tube(self, points, radii, mat, sides=8, steps=None, flat=1.0, cap=True, up=(0, 0, 1), **kw):
        steps = steps or max(2, (len(points) - 1) * 4)
        path = spline(points, steps)
        bm = bmesh.new()
        rings = []
        normal = Vector(up)
        for i, p in enumerate(path):
            d = (path[min(i + 1, steps)] - path[max(i - 1, 0)]).normalized()
            side = d.cross(normal)
            if side.length < 1e-3:
                side = d.cross(Vector((1, 0.01, 0)))
            side.normalize()
            normal = side.cross(d).normalized()
            r = sample(radii, i / steps)
            if r < 1e-3:
                rings.append([bm.verts.new(p)] * sides)
            else:
                rings.append([bm.verts.new(p + side * math.cos(a) * r + normal * math.sin(a) * r * flat) for a in (2 * math.pi * k / sides for k in range(sides))])
        self._skin(bm, rings, True)
        if cap:
            for ring in (rings[0], rings[-1]):
                if len(set(ring)) > 2:
                    try:
                        bm.faces.new(ring)
                    except ValueError:
                        pass
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._emit(bm, mat, smooth=kw.pop('smooth', 50), **kw)

    def loft(self, sections, mat, sides=14, start=0, end=360, power=2.0, thick=0.0, bevel=0.0, axis='x', steps=1, **kw):
        """sections: (pos, width, height, lift[, power]) along the axis; start/end trim the arc in degrees (0 = right side, 90 = top)."""
        dense = []
        for a, b in zip(sections, sections[1:]):
            for i in range(steps):
                dense.append(tuple(x + (y - x) * i / steps for x, y in zip(a, b)))
        dense.append(tuple(sections[-1]))
        if steps > 1:
            cols = list(zip(*sections))
            n = (len(sections) - 1) * steps
            curves = [spline([(v, 0, 0) for v in col], n) for col in cols]
            dense = [tuple(c[i].x for c in curves) for i in range(n + 1)]
        closed = end - start >= 360
        bm = bmesh.new()
        rings = []
        count = sides if closed else sides + 1
        for sec in dense:
            pos, w, h, lift = sec[:4]
            p = sec[4] if len(sec) > 4 else power
            ring = []
            for i in range(count):
                a = math.radians(start + (end - start) * i / sides)
                c, s = math.cos(a), math.sin(a)
                y = math.copysign(abs(c) ** (2 / p), c) * w
                z = math.copysign(abs(s) ** (2 / p), s) * h + lift
                ring.append(bm.verts.new((pos, y, z) if axis == 'x' else (z, y, pos)))
            rings.append(ring)
        self._skin(bm, rings, closed)
        if closed:
            for ring in (rings[0], rings[-1]):
                bm.faces.new(ring)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0008)
        if thick:
            center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
            if sum(f.normal.dot(f.calc_center_median() - center) for f in bm.faces) < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        layer = self._bevel(bm, bevel, 1) if bevel else None
        return self._emit(bm, mat, edges=layer is not None, **kw)

    def marking(self, rows, mat, thick=0.008, **kw):
        """A strip of paint: rows of (point, point) pairs lifted off the surface along +offset."""
        bm = bmesh.new()
        pairs = [(bm.verts.new(a), bm.verts.new(b)) for a, b in rows]
        for (a, b), (c, d) in zip(pairs, pairs[1:]):
            bm.faces.new((a, b, d, c))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        center = sum((v.co for v in bm.verts), Vector()) / len(bm.verts)
        if sum(f.normal.dot(Vector((0, center.y, center.z * 0.2))) for f in bm.faces) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=-thick)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._emit(bm, mat, smooth=60, **kw)

    def sheet(self, outline, thick, mat, bevel=0.0, bend=0.0, plane='xz', cuts=0, **kw):
        """Extruded outline; bend curls it around its long axis."""
        bm = bmesh.new()
        def place(u, v, w):
            return {'xz': (u, w, v), 'xy': (u, v, w), 'yz': (w, u, v)}[plane]
        front = [bm.verts.new(place(u, v, thick / 2)) for u, v in outline]
        back = [bm.verts.new(place(u, v, -thick / 2)) for u, v in outline]
        bm.faces.new(front)
        bm.faces.new(list(reversed(back)))
        n = len(outline)
        for i in range(n):
            bm.faces.new((front[i], back[i], back[(i + 1) % n], front[(i + 1) % n]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        layer = self._bevel(bm, bevel, 1) if bevel else None
        return self._emit(bm, mat, edges=layer is not None, **kw)

    def feather(self, length, width, mat, at, rot=(0, 0, 0), curl=0.25, thick=0.012, tip=0.15, segments=5, **kw):
        """Tapered strip hanging along -Z with a crease, curling toward -X."""
        bm = bmesh.new()
        rows = []
        for i in range(segments + 1):
            t = i / segments
            w = width * (0.55 + 1.1 * t - 1.65 * t ** 3 + tip * t ** 3) * 0.5
            x = -curl * length * t * t
            z = -length * t * (1 - 0.18 * curl * t)
            rows.append([bm.verts.new((x + 0.0, -w, z)), bm.verts.new((x + thick * 1.6, 0, z - length * 0.03 * t)), bm.verts.new((x, w, z)), bm.verts.new((x - thick, 0, z))])
        for a, b in zip(rows, rows[1:]):
            for i in range(4):
                bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
        bm.faces.new(rows[0])
        bm.faces.new(list(reversed(rows[-1])))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self._emit(bm, mat, at, rot, smooth=30, **kw)

    def horn(self, points, radius, mat, sides=6, **kw):
        return self.tube(points, [radius, radius * 0.8, radius * 0.45, 0.0], mat, sides=sides, **kw)

    def rock(self, r, mat, at, scale=1.0, rough=0.25, seed=0, detail=2, **kw):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=r)
        rng = random.Random(seed)
        planes = [(Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized(), r * rng.uniform(0.55, 0.92)) for _ in range(12)]
        for v in bm.verts:
            for n, d in planes:
                over = v.co.dot(n) - d
                if over > 0:
                    v.co -= n * over * (1 - rough * 0.3)
        return self._emit(bm, mat, at, (0, 0, rng.uniform(0, 360)), scale, smooth=26, **kw)

    def finish(self):
        verts = []
        tris = []
        for piece in self.pieces:
            bm = piece['bm']
            edge = bm.faces.layers.int.get('edge')
            bmesh.ops.triangulate(bm, faces=bm.faces)
            mesh = bpy.data.meshes.new('piece')
            flags = [f[edge] if edge else 0 for f in bm.faces]
            bm.to_mesh(mesh)
            bm.free()
            mesh.set_sharp_from_angle(angle=math.radians(piece['smooth']))
            for p in mesh.polygons:
                p.use_smooth = True
            normals = mesh.corner_normals
            mat = piece['mat']
            bone = self.index[piece['bone']]
            cache = {}
            for p in mesh.polygons:
                tri = []
                worn = flags[p.index] if p.index < len(flags) else 0
                for li in p.loop_indices:
                    vi = mesh.loops[li].vertex_index
                    n = normals[li].vector
                    key = (vi, round(n.x, 2), round(n.y, 2), round(n.z, 2), worn)
                    at = cache.get(key)
                    if at is None:
                        co = mesh.vertices[vi].co.copy()
                        at = cache[key] = len(verts)
                        second, weight = (bone, 0.0)
                        if piece['blend']:
                            name, fn = piece['blend']
                            second, weight = self.index[name], max(0.0, min(1.0, fn(co)))
                        lift = 1 + mat.wear * worn
                        rgb = [min(1.0, c * piece['shade'] * lift + 0.05 * mat.wear * worn) for c in mat.rgb]
                        verts.append((co, Vector(n), rgb, mat, bone, second, weight))
                    tri.append(at)
                tris.append(tri)
            bpy.data.meshes.remove(mesh)
        occlusion = self._occlusion(verts, tris)
        return self._pack(verts, tris, occlusion)

    def _occlusion(self, verts, tris):
        cos = [v[0] for v in verts]
        tree = BVHTree.FromPolygons([tuple(c) for c in cos], tris)
        rng = random.Random(5)
        dirs = []
        for i in range(40):
            z = 1 - (i + 0.5) / 40
            a = i * 2.39996
            r = math.sqrt(1 - z * z)
            dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
        reach = max(0.5, self.height * 0.75)
        low = min(c.z for c in cos)
        cache = {}
        out = []
        for co, n, *_ in verts:
            key = (round(co.x, 3), round(co.y, 3), round(co.z, 3), round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if key in cache:
                out.append(cache[key])
                continue
            basis = n.to_track_quat('Z', 'Y').to_matrix()
            origin = co + n * 0.012
            total = 0.0
            weight = 0.0
            for d in dirs:
                w = basis @ d
                hit = tree.ray_cast(origin, w, reach)
                blocked = 0.0
                if hit[0] is not None:
                    blocked = 1 - (hit[3] / reach) ** 0.7
                elif w.z < -0.05 and low < 0.2:
                    dist = (origin.z - low) / -w.z
                    if dist < reach:
                        blocked = 0.7 * (1 - dist / reach)
                total += blocked * d.z
                weight += d.z
            ao = max(0.0, 1 - total / weight * 1.25)
            cache[key] = ao
            out.append(ao)
        return out

    def _pack(self, verts, tris, occlusion):
        def flip(v):
            return (v.x, v.z, -v.y)
        pos = bytearray()
        nor = bytearray()
        col = bytearray()
        msk = bytearray()
        bon = bytearray()
        b8 = lambda x: max(0, min(255, int(x * 255 + 0.5)))
        s8 = lambda x: max(-127, min(127, int(round(x * 127))))
        top = 0.0
        reach = 0.0
        dusty = (0.60, 0.48, 0.36)
        for (co, n, rgb, mat, bone, second, weight), ao in zip(verts, occlusion):
            x, y, z = flip(co)
            top = max(top, y)
            reach = max(reach, math.hypot(x, z))
            pos += struct.pack('<3f', x, y, z)
            nx, ny, nz = flip(n)
            nor += struct.pack('<4b', s8(nx), s8(ny), s8(nz), 0)
            k = 0.0 if mat.glow else self.dust * max(0.0, 1 - y / (self.height * 0.4)) ** 1.5
            col += bytes([b8(rgb[0] * (1 - k) + dusty[0] * k), b8(rgb[1] * (1 - k) + dusty[1] * k), b8(rgb[2] * (1 - k) + dusty[2] * k), b8(ao)])
            msk += bytes([b8(mat.team), b8(mat.glow / 4), mat.layer, b8(mat.metal)])
            bon += bytes([bone, second, b8(weight), 0])
        idx = bytearray()
        for t in tris:
            idx += struct.pack('<3I', *t)
        meta = {
            'id': self.name, 'height': self.height, 'top': round(top, 3), 'reach': round(reach, 3),
            'vertices': len(verts), 'indices': len(tris) * 3,
            'bones': [{**b, 'pivot': [round(c, 4) for c in flip(Vector(b['pivot']))], 'channels': [convert(c) for c in b['channels']]} for b in self.bones],
            'legs': self.legs,
        }
        return meta, bytes(pos + nor + col + msk + bon + idx)


def convert(channel):
    out = dict(channel)
    if 'rot' in out:
        x, y, z = out['rot']
        out['rot'] = [round(math.radians(a), 4) for a in (x, z, -y)]
    if 'move' in out:
        x, y, z = out['move']
        out['move'] = [x, z, -y]
    return out


def idle(rot=(0, 0, 0), move=(0, 0, 0), speed=1.6, phase=0.0):
    return {'src': 'idle', 'rot': rot, 'move': move, 'speed': speed, 'phase': phase}


def walk(rot=(0, 0, 0), move=(0, 0, 0), speed=1.0, phase=0.0):
    return {'src': 'walk', 'rot': rot, 'move': move, 'speed': speed, 'phase': phase}


def strike(rot=(0, 0, 0), move=(0, 0, 0)):
    return {'src': 'strike', 'rot': rot, 'move': move}


def work(rot=(0, 0, 0), move=(0, 0, 0), speed=7.0, phase=0.0):
    return {'src': 'work', 'rot': rot, 'move': move, 'speed': speed, 'phase': phase}


def spin(axis, speed):
    return {'src': 'spin', 'rot': [a * 57.29578 for a in axis], 'speed': speed}


def roll(axis, radius):
    return {'src': 'roll', 'rot': [a * 57.29578 for a in axis], 'speed': 1 / radius}


CARGO = {'src': 'cargo'}


def export(models, path):
    blob = bytearray()
    manifest = []
    for make in models:
        m = make()
        meta, data = m.finish()
        meta['offset'] = len(blob)
        blob += data
        manifest.append(meta)
        print(f"MODEL {meta['id']} verts {meta['vertices']} tris {meta['indices'] // 3} bones {len(meta['bones'])}", flush=True)
    with open(path + '.bin', 'wb') as f:
        f.write(blob)
    with open(path + '.json', 'w') as f:
        json.dump(manifest, f, separators=(',', ':'))
