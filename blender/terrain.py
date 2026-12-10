"""The floating island: grass top, rock underside, water, drifting rocks."""

import math

import bmesh
import bpy
from mathutils import Vector, geometry, noise
from mathutils.bvhtree import BVHTree

from lib import Builder, T, Rz, Rx, S, mix, smoothstep, srgb

TAU = math.tau

# Village layout (Blender XY plane, Z up). Angles in degrees.
VILLAGES = {
    "about":    {"angle": 232, "radius": 11.5, "tint": srgb("#e9b08a")},
    "demos":    {"angle": 318, "radius": 11.8, "tint": srgb("#b79be0")},
    "articles": {"angle": 48,  "radius": 11.5, "tint": srgb("#a9c3e6")},
    "tools":    {"angle": 138, "radius": 11.8, "tint": srgb("#a8dcc0")},
}
for _v in VILLAGES.values():
    a = math.radians(_v["angle"])
    _v["pos"] = Vector((math.cos(a) * _v["radius"], math.sin(a) * _v["radius"]))
    _v["dir"] = Vector((math.cos(a), math.sin(a)))
    _v["h"] = 0.35

POND = Vector((13.2, 1.2))
STREAM = [Vector((13.2, 1.2)), Vector((15.6, 0.3)), Vector((17.6, 0.9)), Vector((19.6, 0.2))]
PLATEAUS = [  # extra flattened spots: (x, y, radius, height)
    (0.6, -14.6, 3.0, 0.3),    # rocket pad
    (0.5, 14.0, 3.0, 0.9),     # observatory
    (-14.2, -0.4, 3.2, 0.5),   # windmill
]

GRASS = [srgb("#6fbf5a", "grass"), srgb("#58a94e", "grass"), srgb("#8fd06a", "grass"), srgb("#4b9a56", "grass")]
PATH = srgb("#e8cf9a", "path")
SAND = srgb("#f0dfae", "path")
SOIL = srgb("#7a4f3a", "rock")
ROCK = [srgb(c, "rock") for c in ("#a08fa6", "#84729a", "#685888", "#4f4274", "#372f5c")]


def outline(theta):
    """Island radius at angle theta (star-shaped, lobed towards each village)."""
    r = 19.3 + 1.5 * math.cos(4 * (theta - math.radians(48)))
    r += 1.1 * noise.noise(Vector((math.cos(theta) * 1.7, math.sin(theta) * 1.7, 4.2)))
    r += 0.5 * noise.noise(Vector((math.cos(theta) * 5.0, math.sin(theta) * 5.0, 9.1)))
    return r


def _seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def path_dist(p):
    d = 1e9
    for v in VILLAGES.values():
        d = min(d, _seg_dist(p, Vector((0, 0)), v["pos"]))
    for x, y, _r, _h in PLATEAUS:
        d = min(d, _seg_dist(p, Vector((0, 0)), Vector((x, y))) + 0.25)
    return d


def stream_dist(p):
    d = 1e9
    for a, b in zip(STREAM, STREAM[1:]):
        d = min(d, _seg_dist(p, a, b))
    return d


def height(x, y):
    p = Vector((x, y))
    r = p.length
    h = 0.75 * noise.noise(Vector((x * 0.085, y * 0.085, 3.1)))
    h += 0.28 * noise.noise(Vector((x * 0.24, y * 0.24, 7.7)))
    h += 0.4
    h += 1.7 * smoothstep(6.2, 0.5, r)                       # central hill
    for v in VILLAGES.values():
        w = smoothstep(6.4, 4.2, (p - v["pos"]).length)
        h = h + (v["h"] - h) * w
    for px, py, pr, ph in PLATEAUS:
        w = smoothstep(pr + 1.6, pr, (p - Vector((px, py))).length)
        h = h + (ph - h) * w
    pd = (p - POND).length
    h -= 1.0 * smoothstep(3.0, 1.2, pd)                      # pond bowl
    h -= 0.45 * smoothstep(1.3, 0.3, stream_dist(p)) * smoothstep(1.0, 2.6, pd)
    edge = r / outline(math.atan2(y, x))
    h -= 0.9 * smoothstep(0.86, 1.0, edge) ** 2              # rim droops
    return h


def zone(p):
    """Which ground material a point on the island top belongs to."""
    for v in VILLAGES.values():
        d = (p - v["pos"]).length + 0.5 * noise.noise(Vector((p.x * 0.6, p.y * 0.6, 2.0)))
        if d < 4.75:
            return "paving"
    for px, py, pr, _ph in PLATEAUS:
        if (p - Vector((px, py))).length < pr - 0.15:
            return "paving"
    if path_dist(p) + 0.22 * noise.noise(Vector((p.x * 0.8, p.y * 0.8, 6.0))) < 0.78:
        return "path"
    if (p - POND).length < 2.7:
        return "path"
    if stream_dist(p) < 0.95 and (p - POND).length > 1.8:
        return "path"
    return "grass"


def top_color(c, n):
    """Tint of the island top at a point (c) with surface normal n."""
    p = Vector((c.x, c.y))
    g = noise.noise(Vector((c.x * 0.16, c.y * 0.16, 1.3)))
    col = mix(GRASS[0], GRASS[1], smoothstep(-0.4, 0.4, g))
    g2 = noise.noise(Vector((c.x * 0.4, c.y * 0.4, 5.0)))
    col = mix(col, GRASS[2], smoothstep(0.25, 0.6, g2) * 0.8)
    col = mix(col, GRASS[3], smoothstep(0.75, 1.0, c.length / outline(math.atan2(c.y, c.x))) * 0.6)
    g3 = noise.noise(Vector((c.x * 0.09 + 20, c.y * 0.09, 8.0)))
    col = mix(col, srgb("#a9c45a", "grass"), smoothstep(0.1, 0.6, g3) * 0.55)       # sun-dried patches
    col = mix(col, srgb("#2f7a45", "grass"), smoothstep(0.15, 0.6, -g3) * 0.5)      # lush, darker patches
    g4 = noise.noise(Vector((c.x * 1.7, c.y * 1.7, 3.0)))
    col = mix(col, srgb("#3d8a40", "grass"), max(0.0, g4) * 0.35)
    for v in VILLAGES.values():
        d = (p - v["pos"]).length
        w = smoothstep(5.2, 4.3, d + 0.5 * noise.noise(Vector((c.x * 0.6, c.y * 0.6, 2.0))))
        col = mix(col, mix(SAND, v["tint"], 0.5), w)
    for px, py, pr, _ph in PLATEAUS:
        d = (p - Vector((px, py))).length
        col = mix(col, SAND, smoothstep(pr + 0.2, pr - 0.5, d) * 0.9)
    pdist = path_dist(p) + 0.22 * noise.noise(Vector((c.x * 0.8, c.y * 0.8, 6.0)))
    col = mix(col, PATH, smoothstep(0.95, 0.6, pdist))
    pd = (p - POND).length
    col = mix(col, SAND, smoothstep(3.1, 2.3, pd))
    col = mix(col, srgb("#4a7f8a"), smoothstep(2.2, 1.2, pd))
    sd = stream_dist(p)
    col = mix(col, SAND, smoothstep(1.2, 0.7, sd) * smoothstep(1.0, 2.6, pd))
    col = mix(col, SOIL, smoothstep(0.80, 0.62, n.z) * 0.7)
    return col


def build_island(mats, seed=3):
    """Returns (top_object, rock_object, bvh of the rock)."""
    B = Builder(seed, mat="grass")
    rng = B.rng

    # --- top surface: jittered hex grid, Delaunay triangulated -------------
    N = 176
    rim = []
    for i in range(N):
        th = TAU * i / N
        r = outline(th)
        rim.append(Vector((math.cos(th) * r, math.sin(th) * r)))
    pts = list(rim)
    step = 0.56
    rows = int(46 / (step * 0.866))
    for j in range(rows):
        y = -23 + j * step * 0.866
        for i in range(int(46 / step)):
            x = -23 + i * step + (step / 2 if j % 2 else 0)
            x += rng.uniform(-0.14, 0.14)
            yy = y + rng.uniform(-0.14, 0.14)
            r = math.hypot(x, yy)
            if r < outline(math.atan2(yy, x)) - 0.4:
                pts.append(Vector((x, yy)))
    rim_edges = [(i, (i + 1) % N) for i in range(N)]
    res = geometry.delaunay_2d_cdt(pts, rim_edges, [], 1, 1e-5)
    v2, tris = res[0], res[2]

    def micro(x, y):
        return 0.05 * noise.noise(Vector((x * 1.9, y * 1.9, 11.0)))

    verts = [(p.x, p.y, height(p.x, p.y) + (micro(p.x, p.y) if zone(p) == "grass" else 0.0)) for p in v2]
    faces = []
    for t in tris:
        c = (v2[t[0]] + v2[t[1]] + v2[t[2]]) / 3
        if c.length < outline(math.atan2(c.y, c.x)) + 0.05:
            faces.append(tuple(t))

    def vnormal(p):
        e = 0.3
        dx = height(p.x + e, p.y) - height(p.x - e, p.y)
        dy = height(p.x, p.y + e) - height(p.x, p.y - e)
        return Vector((-dx, -dy, 2 * e)).normalized()

    B.raw(verts, faces, None, recalc=True,
          vcolor_fn=lambda p, n: top_color(p, vnormal(p)),
          mat_fn=lambda c, n: zone(Vector((c.x, c.y))))
    top = B.to_object("Island_Top", mats, sharp_angle=75)
    bm = bmesh.new()
    bm.from_mesh(top.data)
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    bm.to_mesh(top.data)
    bm.free()

    # --- rock underside ----------------------------------------------------
    R = Builder(seed + 1, mat="rock")
    K = 26
    depth_levels = [24.5 * (k / K) ** 1.55 for k in range(K + 1)]
    rings = []
    apex = Vector((1.4, -0.8))
    for k, dz in enumerate(depth_levels):
        t = k / K
        sc = (1.0 - t ** 1.35) * (1.0 + 0.05 * math.sin(min(1.0, t * 9.0) * math.pi))
        ring = []
        for i in range(N):
            th = TAU * i / N
            base = rim[i]
            z0 = height(base.x, base.y)
            if k == 0:
                ring.append((base.x, base.y, z0))
                continue
            d = Vector((math.cos(th), math.sin(th), 0.0))
            q = Vector((d.x * 2.2, d.y * 2.2, dz * 0.16))
            wob = 0.17 * noise.noise(q) + 0.09 * noise.noise(q * 2.7) + 0.05 * abs(noise.noise(q * 6.1))
            # ledges: the rock steps in and out with depth
            wob += 0.05 * math.sin(dz * 1.9 + 3.0 * noise.noise(Vector((d.x, d.y, 3.3))))
            fade = min(1.0, k / 2.0)
            p = base * (sc * (1.0 + wob * fade)) + apex * t
            z = z0 - dz * (1.0 + 0.1 * noise.noise(Vector((th * 3.0, dz * 0.2, 1.0))))
            ring.append((p.x, p.y, z))
        rings.append(ring)
    verts = [p for ring in rings for p in ring]
    faces = []
    for k in range(K):
        for i in range(N):
            j = (i + 1) % N
            a, b = k * N + i, k * N + j
            c, d = (k + 1) * N + j, (k + 1) * N + i
            if k >= 3 and (i + k) % 2:
                faces.append((a, b, c)); faces.append((a, c, d))
            else:
                faces.append((a, b, d)); faces.append((b, c, d))
    top_z = sum(v[2] for v in rings[0]) / N

    def rock_color(c, n):
        d = top_z - c.z
        if d < 0.3:
            return GRASS[3]
        if d < 1.2:
            return mix(mix(GRASS[3], SOIL, smoothstep(0.3, 0.6, d)), srgb("#5e3b30", "rock"), smoothstep(0.6, 1.2, d))
        t = min(1.0, d / 23.0)
        band = (t * (len(ROCK) - 1)) + 0.5 * noise.noise(Vector((c.x * 0.2, c.y * 0.2, c.z * 0.6)))
        band = max(0.0, min(len(ROCK) - 1.001, band))
        i = int(band)
        return mix(ROCK[i], ROCK[i + 1], smoothstep(0.3, 0.7, band - i))

    R.raw(verts, faces, None, recalc=True, vcolor_fn=rock_color,
          mat_fn=lambda c, n: "grass" if top_z - c.z < 0.25 else "rock")
    rock = R.to_object("Island_Rock", mats, sharp_angle=62)
    bvh = BVHTree.FromPolygons([Vector(v) for v in R.verts], R.faces)
    return top, rock, bvh


def under_hit(bvh, x, y):
    """Point and normal on the rock underside directly below (x, y), or None."""
    loc, nrm, _i, _d = bvh.ray_cast(Vector((x, y, -60.0)), Vector((0, 0, 1)))
    return (loc, nrm) if loc is not None else None


def build_water(mat_water):
    """Pond disc + stream ribbon + waterfall sheet. UV.v runs along the flow."""
    me = bpy.data.meshes.new("Water")
    verts, faces, uvs = [], [], []
    # pond
    n = 18
    zc = height(POND.x, POND.y) + 0.62
    verts.append((POND.x, POND.y, zc))
    for i in range(n):
        a = TAU * i / n
        r = 2.25 + 0.2 * math.sin(a * 3)
        verts.append((POND.x + math.cos(a) * r, POND.y + math.sin(a) * r, zc))
    for i in range(n):
        faces.append((0, 1 + i, 1 + (i + 1) % n))
    uvs_v = {0: (0.5, 0.05)}
    for i in range(n):
        uvs_v[1 + i] = (0.5 + 0.5 * math.cos(TAU * i / n), 0.05 + 0.1 * math.sin(TAU * i / n))
    # stream ribbon then waterfall
    pts = []
    for a, b in zip(STREAM, STREAM[1:]):
        for s in range(4):
            pts.append(a.lerp(b, s / 4))
    pts.append(STREAM[-1])
    ribbon = []
    v_run = 0.15
    prev = None
    for i, p in enumerate(pts):
        nxt = pts[min(i + 1, len(pts) - 1)]
        prv = pts[max(i - 1, 0)]
        d = (nxt - prv).normalized()
        side = Vector((-d.y, d.x))
        w = 0.55 if i > 1 else 0.9
        z = max(height(p.x, p.y) + 0.34, -5) if i < len(pts) - 1 else height(p.x, p.y) + 0.3
        z = min(z, zc)
        if prev is not None:
            v_run += (p - prev).length * 0.12
        prev = p
        ribbon.append(((p + side * w), (p - side * w), z, v_run))
    # waterfall: continue outward and drop
    last = pts[-1]
    d = (pts[-1] - pts[-2]).normalized()
    side = Vector((-d.y, d.x))
    z_top = ribbon[-1][2]
    for k, (out, drop) in enumerate([(0.5, 0.15), (0.95, 1.2), (1.2, 3.5), (1.35, 7.0), (1.45, 11.5), (1.5, 16.0)]):
        p = last + d * out
        w = 0.55 + 0.08 * k
        v_run += 0.16 + 0.1 * k
        ribbon.append(((p + side * w), (p - side * w), z_top - drop, v_run))
    base = len(verts)
    for i, (l, r, z, v) in enumerate(ribbon):
        verts.append((l.x, l.y, z)); uvs_v[len(verts) - 1] = (0.0, v)
        verts.append((r.x, r.y, z)); uvs_v[len(verts) - 1] = (1.0, v)
    for i in range(len(ribbon) - 1):
        a = base + i * 2
        faces.append((a, a + 1, a + 3, a + 2))
    me.from_pydata(verts, [], faces)
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            uv.data[li].uv = uvs_v[me.loops[li].vertex_index]
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.calc_center_median().z > z_top - 0.5 and f.normal.z < 0:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat_water)
    ob = bpy.data.objects.new("Water", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob, (last + d * 1.5, z_top - 16.0)


def rock_chunk(B, pos, size, grass=True, seed=0):
    """A small floating islet: lumpy rock with a flattened, grassy top."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    for v in bm.verts:
        q = Vector((v.co.x * 1.3 + seed, v.co.y * 1.3, v.co.z * 1.3))
        v.co *= 1.0 + 0.26 * noise.noise(q) + 0.1 * noise.noise(q * 2.6)
        if v.co.z > 0:
            v.co.z *= 0.2
        else:
            v.co.z *= 1.5
            k = 1.0 - 0.55 * min(1.0, -v.co.z / 1.5)
            v.co.x *= k
            v.co.y *= k

    def col(c, n):
        if grass and n.z > 0.5:
            return GRASS[B.rng.randrange(3)]
        t = smoothstep(0.2, -1.4, (c.z - pos[2]) / size)
        return mix(ROCK[0], ROCK[3], t)

    B.add_bm(bm, T(*pos) @ Rz(B.rng.uniform(0, 6)) @ S(size, size, size), color_fn=col, jitter=0.05,
             mat_fn=lambda c, n: "grass" if grass and n.z > 0.5 else "rock")
