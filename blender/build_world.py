"""Build the David Demos world: a plot of land in space with four villages.

Run from the repository root:

    blender -b -P blender/build_world.py -- [--no-bake] [--preview] [--poster] [--sky]

Outputs:
    blender/world.blend            the editable scene
    assets/world/world.glb         Draco-compressed model the website loads
    assets/world/sky.jpg           equirectangular space backdrop      (--sky)
    assets/world/poster.jpg        Cycles still used as the fallback   (--poster)
    blender/preview/*.png          quick look renders                  (--preview)
"""

import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import devices  # noqa: E402
import props  # noqa: E402
import terrain  # noqa: E402
from lib import (Builder, T, Rx, Ry, Rz, S, bake_ao, mat_flat, mat_glow,  # noqa: E402
                 mat_vertex, mix, plane_object, set_origin, srgb)
from terrain import VILLAGES, height, outline  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
TAU = math.tau
I4 = Matrix.Identity(4)
OUT = os.path.join(ROOT, "assets", "world")
os.makedirs(OUT, exist_ok=True)

# Direction the sunlight travels FROM (Blender coords). The website uses the same.
SUN_DIR = Vector((-0.55, -0.62, 0.56)).normalized()


def facing(dx, dy):
    """Rotation about Z that turns local -Y towards (dx, dy)."""
    return Rz(math.atan2(dx, -dy))


def ground(x, y, lift=0.0):
    return T(x, y, height(x, y) + lift)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    return scene


def empty(name, loc):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = 0.5
    ob.location = loc
    bpy.context.scene.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ villages --
def village_frame(v):
    c = v["pos"] - v["dir"] * 0.5
    return T(c.x, c.y, v["h"]) @ facing(v["dir"].x, v["dir"].y), c


def ring_spots(v, c, spots):
    """Yield (matrix facing the village centre, x, y) for (angle_deg, radius) spots.
    Angle 0 is straight out from the island centre, 180 is behind the device."""
    base = math.atan2(v["dir"].y, v["dir"].x)
    for ang, rad in spots:
        a = base + math.radians(ang)
        x, y = c.x + math.cos(a) * rad, c.y + math.sin(a) * rad
        f = Vector((c.x - x, c.y - y)).normalized()
        yield ground(x, y, -0.03) @ facing(f.x, f.y), x, y


def build_about(B, G, v, M, c):
    rng = B.rng
    roofs = [srgb("#d5573b"), srgb("#e07a3f"), srgb("#c44536"), srgb("#e8a33d")]
    spots = [(78, 5.0), (104, 5.4), (132, 5.1), (158, 5.5), (184, 5.0), (210, 5.6), (236, 5.1), (262, 5.4), (285, 5.0)]
    for i, (m, x, y) in enumerate(ring_spots(v, c, spots)):
        s = rng.uniform(0.9, 1.2)
        if i == 4:
            props.tower_house(B, G, m, r=0.62, h=2.3, roof=roofs[0])
        else:
            props.cottage(B, G, m @ S(s), w=rng.uniform(1.4, 1.8), d=rng.uniform(1.2, 1.45), h=rng.uniform(0.9, 1.15),
                          roof=roofs[i % 4], wall=mix(props.CREAM, srgb("#f6d9b0"), rng.random()))
    # drive-in: rows of benches watching the big screen
    for row in range(2):
        for k in range(-2, 3):
            m = M @ T(k * 1.05, -4.3 - row * 0.95, 0.0) @ Rz(math.pi)
            props.bench(B, m)
    # festoon lights framing the plaza
    posts = []
    for sx in (-1, 1):
        for y in (-2.6, -6.2):
            p = M @ Vector((sx * 3.9, y, 0))
            p.z = height(p.x, p.y)
            B.cyl(0.05, 0.04, 2.3, T(*p), props.WOOD_DARK, segs=5)
            posts.append(p + Vector((0, 0, 2.3)))
    cols = [props.WARM_GLOW, srgb("#ff9a7a"), srgb("#ffe9a8")]
    props.festoon(B, G, posts[0], posts[1], colors=cols)
    props.festoon(B, G, posts[2], posts[3], colors=cols)
    props.festoon(B, G, posts[1], posts[3], sag=0.6, n=9, colors=cols)
    props.lamp(B, G, M @ T(-3.6, 1.6, 0))
    props.lamp(B, G, M @ T(3.6, 1.6, 0))


def build_demos(B, G, v, M, c):
    rng = B.rng
    spots = [(76, 4.7), (102, 5.3), (128, 4.9), (156, 5.5), (182, 5.0), (208, 5.5), (234, 4.9), (260, 5.3), (286, 4.7)]
    neon = [srgb("#ff4fd8"), srgb("#4ff0ff"), srgb("#ffe14f"), srgb("#7dff8a")]
    walls = [srgb("#2c2350"), srgb("#3a2a6b"), srgb("#1f2a55"), srgb("#40245a")]
    for i, (m, x, y) in enumerate(ring_spots(v, c, spots)):
        props.neon_block(B, G, m, w=rng.uniform(1.3, 1.7), d=rng.uniform(1.1, 1.4), h=rng.uniform(1.2, 2.4),
                         wall=walls[i % 4], neon=neon[i % 4], neon2=neon[(i + 1) % 4])
    # stacked glowing blocks beside the cabinet
    for (bx, by), stack in (((-3.4, -2.6), 3), ((3.3, -3.0), 2), ((3.9, -2.2), 1)):
        for k in range(stack):
            G.box((0.5, 0.5, 0.5), M @ T(bx, by, 0.27 + k * 0.52) @ Rz(rng.uniform(-0.3, 0.3)), neon[(k + int(bx)) % 4], jitter=0.1)
    # neon arch at the plaza entrance
    for sx in (-1, 1):
        B.box((0.16, 0.16, 2.2), M @ T(sx * 2.2, -6.0, 1.1), srgb("#1b1730"))
        G.box((0.06, 0.2, 2.0), M @ T(sx * 2.2, -6.02, 1.1), neon[0 if sx < 0 else 1])
    B.box((4.56, 0.16, 0.16), M @ T(0, -6.0, 2.28), srgb("#1b1730"))
    G.box((4.2, 0.2, 0.06), M @ T(0, -6.02, 2.28), neon[2])
    props.lamp(B, G, M @ T(-3.2, 1.4, 0), color=neon[1])
    props.lamp(B, G, M @ T(3.2, 1.4, 0), color=neon[0])


def build_articles(B, G, v, M, c):
    rng = B.rng
    roofs = [srgb("#3f6db5"), srgb("#5a86cc"), srgb("#35589a"), srgb("#6b9bd8")]
    spots = [(72, 5.6), (98, 5.9), (124, 5.6), (152, 6.0), (208, 6.0), (236, 5.6), (262, 5.9), (288, 5.6)]
    for i, (m, x, y) in enumerate(ring_spots(v, c, spots)):
        if i in (2, 5):
            props.tower_house(B, G, m, r=0.58, h=rng.uniform(2.0, 2.6), roof=roofs[i % 4], wall=srgb("#efe6d6"))
        else:
            s = rng.uniform(0.9, 1.15)
            props.cottage(B, G, m @ S(s), w=rng.uniform(1.4, 1.7), d=1.3, h=rng.uniform(1.0, 1.25),
                          roof=roofs[i % 4], wall=srgb("#efe6d6"), chimney=i % 2 == 0)
    (m, x, y), = ring_spots(v, c, [(180, 6.1)])
    props.library(B, G, m)
    # giant books left lying around
    props.book_stack(B, M @ T(-4.3, -3.6, 0.0) @ Rz(0.4), n=4)
    props.book_stack(B, M @ T(4.4, -4.6, 0.0) @ Rz(-0.5), n=2)
    props.book_stack(B, M @ T(4.6, -1.2, 0.0) @ Rz(1.1), n=3)
    props.lamp(B, G, M @ T(-4.2, -6.2, 0))
    props.lamp(B, G, M @ T(4.2, -6.4, 0))
    props.bench(B, M @ T(-2.6, -6.6, 0) @ Rz(math.pi))
    props.bench(B, M @ T(2.6, -6.6, 0) @ Rz(math.pi))


def build_tools(B, G, v, M, c):
    rng = B.rng
    roofs = [srgb("#2f9c8f"), srgb("#3fb39a"), srgb("#278074"), srgb("#58c2a0")]
    spots = [(74, 4.8), (100, 5.3), (128, 4.9), (156, 5.4), (182, 5.1), (208, 5.4), (234, 4.9), (262, 5.3), (288, 4.8)]
    for i, (m, x, y) in enumerate(ring_spots(v, c, spots)):
        if i % 3 == 1:
            s = rng.uniform(0.9, 1.1)
            props.cottage(B, G, m @ S(s), roof=roofs[i % 4], wall=srgb("#e9dcc0"))
        else:
            props.workshop(B, G, m, w=rng.uniform(1.6, 2.0), h=rng.uniform(1.0, 1.3), roof=roofs[i % 4])
    props.gear(B, M @ T(-3.5, -2.6, 0.75) @ Rx(math.pi / 2 - 0.25) @ Rz(0.2), r=0.8)
    props.gear(B, M @ T(-4.3, -2.2, 0.5) @ Rx(math.pi / 2 - 0.1) @ Rz(0.5), r=0.5, teeth=8, color=srgb("#9aa6b4"))
    props.gear(B, M @ T(3.9, -3.4, 0.04) @ Rz(0.3), r=0.9, color=srgb("#b0b8c4"))
    for (x, y, s) in ((3.3, -2.0, 0.45), (3.8, -2.2, 0.4), (3.5, -2.1, 0.35)):
        props.crate(B, M @ T(x, y, 0.45 if s == 0.35 else 0.0) @ Rz(rng.uniform(-0.4, 0.4)), s)
    props.lamp(B, G, M @ T(-3.4, -5.6, 0), color=srgb("#b8ffd0"))
    props.lamp(B, G, M @ T(3.4, -5.6, 0), color=srgb("#b8ffd0"))


VILLAGE_BUILDERS = {"about": build_about, "demos": build_demos, "articles": build_articles, "tools": build_tools}
DEVICE_BUILDERS = {"about": devices.television, "demos": devices.arcade,
                   "articles": devices.computer, "tools": devices.calculator}
SCREEN_COLORS = {
    "about": srgb("#9fd8ff"), "demos": srgb("#b56bff"),
    "articles": srgb("#ffb347"), "tools": srgb("#a9c79a"),
}


# -------------------------------------------------------------------- nature --
def tree_for(B, x, y, rng):
    ang = math.degrees(math.atan2(y, x)) % 360
    near = min(VILLAGES, key=lambda k: abs((VILLAGES[k]["angle"] - ang + 180) % 360 - 180))
    m = ground(x, y, -0.05) @ Rz(rng.uniform(0, TAU))
    s = rng.uniform(0.8, 1.35)
    if near == "about":
        if rng.random() < 0.7:
            props.round_tree(B, m, 1.9 * s, rng.choice([srgb("#f08a3c"), srgb("#e0603a"), srgb("#f2b23e"), srgb("#d9483b")]))
        else:
            props.pine(B, m, 2.2 * s, srgb("#3b8a5a"))
    elif near == "demos":
        if rng.random() < 0.75:
            props.round_tree(B, m, 1.9 * s, rng.choice([srgb("#f39ac0"), srgb("#c98bea"), srgb("#f7b7d3"), srgb("#a06ad8")]),
                             trunk=srgb("#4a3560"))
        else:
            props.pine(B, m, 2.3 * s, srgb("#6a4fb0"), trunk=srgb("#4a3560"))
    elif near == "articles":
        if rng.random() < 0.75:
            props.pine(B, m, 2.5 * s, rng.choice([srgb("#2f7d7a"), srgb("#2a6a8a"), srgb("#3a8f86")]))
        else:
            props.round_tree(B, m, 1.8 * s, srgb("#4fa39a"))
    else:
        if rng.random() < 0.65:
            props.round_tree(B, m, 1.9 * s, rng.choice([srgb("#8fd06a"), srgb("#b5e06a"), srgb("#6fbf5a")]))
        else:
            props.pine(B, m, 2.2 * s, srgb("#3f9a55"))


def free_spot(x, y, margin=0.0):
    p = Vector((x, y))
    r = p.length
    if r > outline(math.atan2(y, x)) * 0.93 - margin:
        return False
    if r < 3.6:
        return False
    for v in VILLAGES.values():
        if (p - v["pos"]).length < 7.3 + margin:
            return False
    for px, py, pr, _ in terrain.PLATEAUS:
        if (p - Vector((px, py))).length < pr + 0.7 + margin:
            return False
    if terrain.path_dist(p) < 1.15 + margin:
        return False
    if (p - terrain.POND).length < 3.4 + margin or terrain.stream_dist(p) < 1.3 + margin:
        return False
    return True


def build_nature(B, G):
    rng = B.rng
    placed = []
    tries = 0
    while len(placed) < 150 and tries < 6000:
        tries += 1
        x, y = rng.uniform(-21, 21), rng.uniform(-21, 21)
        if not free_spot(x, y):
            continue
        if any((x - px) ** 2 + (y - py) ** 2 < 1.5 for px, py in placed):
            continue
        placed.append((x, y))
        tree_for(B, x, y, rng)
    for _ in range(90):
        x, y = rng.uniform(-21, 21), rng.uniform(-21, 21)
        if free_spot(x, y, -0.5):
            k = rng.random()
            if k < 0.45:
                props.bush(B, ground(x, y, -0.05), rng.uniform(0.25, 0.5), rng.choice(terrain.GRASS))
            elif k < 0.75:
                props.rock(B, ground(x, y, -0.05) @ Rz(rng.uniform(0, 6)), rng.uniform(0.2, 0.55),
                           rng.choice([props.STONE, props.STONE_DARK]))
            else:
                props.flowers(B, ground(x, y), rng.choice([srgb("#ff8fb8"), srgb("#ffe27a"), srgb("#ffffff"), srgb("#b79bff")]),
                              n=6, spread=0.6)
    # rim rocks
    for i in range(26):
        th = rng.uniform(0, TAU)
        r = outline(th) * rng.uniform(0.93, 0.985)
        x, y = math.cos(th) * r, math.sin(th) * r
        if terrain.stream_dist(Vector((x, y))) > 1.6:
            props.rock(B, ground(x, y, -0.1) @ Rz(rng.uniform(0, 6)), rng.uniform(0.35, 0.8), props.STONE_DARK)

    # centre: the old tree, signpost, campfire
    props.big_tree(B, G, ground(0.0, 0.4, -0.1))
    props.signpost(B, G, ground(1.9, -1.7))
    props.campfire(B, G, ground(-2.2, -1.9))
    props.bench(B, ground(1.2, 2.6) @ Rz(0.4))
    # lamps along the paths
    for v in VILLAGES.values():
        side = Vector((-v["dir"].y, v["dir"].x))
        for k, t in enumerate((3.6, 5.6)):
            p = v["dir"] * t + side * (0.95 if k % 2 else -0.95)
            props.lamp(B, G, ground(p.x, p.y, -0.02), h=1.05)
    # rocket pad (south), observatory (north), windmill + farm (west)
    px, py = terrain.PLATEAUS[0][:2]
    props.rocket(B, G, ground(px, py, -0.02) @ Rz(0.4))
    px, py = terrain.PLATEAUS[1][:2]
    props.observatory(B, G, ground(px, py, -0.03) @ facing(0, -1) @ Rz(0.2))
    px, py = terrain.PLATEAUS[2][:2]
    wm = ground(px - 0.6, py + 0.6, -0.03) @ facing(1, -0.35)
    props.windmill_body(B, G, wm)
    props.farm_plot(B, ground(px + 1.3, py - 1.5, 0.0) @ Rz(0.3))
    props.farm_plot(B, ground(px + 1.0, py + 2.2, 0.0) @ Rz(-0.2), color=srgb("#f2c84f"))
    props.fence(B, ground(px + 2.6, py + 0.3, 0.0) @ Rz(1.45), length=2.6)
    # bridge over the stream
    a, b = terrain.STREAM[1], terrain.STREAM[2]
    mid = (a + b) / 2
    d = (b - a).normalized()
    bm = T(mid.x, mid.y, height(mid.x, mid.y) + 0.72) @ Rz(math.atan2(d.y, d.x) + math.pi / 2)
    for k in range(-3, 4):
        B.box((0.3, 0.9, 0.07), bm @ T(k * 0.33, 0, -0.06 * abs(k)), props.WOOD)
    for sy in (-0.45, 0.45):
        B.box((2.3, 0.05, 0.05), bm @ T(0, sy, 0.22), props.WOOD_DARK)
        for k in (-1, 1):
            B.box((0.06, 0.06, 0.45), bm @ T(k * 1.1, sy, 0.02), props.WOOD_DARK)
    for _ in range(9):
        a = rng.uniform(0, TAU)
        r = rng.uniform(2.6, 3.3)
        x, y = terrain.POND.x + math.cos(a) * r, terrain.POND.y + math.sin(a) * r
        if terrain.stream_dist(Vector((x, y))) > 1.0:
            props.rock(B, ground(x, y, -0.08), rng.uniform(0.2, 0.4), props.STONE)
    return wm


def build_underside(B, G, bvh, rng):
    """Stalactites and glowing crystals hanging beneath the island."""
    cols = [srgb("#6ff3ff"), srgb("#c58bff"), srgb("#ff8fd8"), srgb("#8fffd0")]
    n_spike = n_crystal = 0
    tries = 0
    while (n_spike < 70 or n_crystal < 34) and tries < 4000:
        tries += 1
        th = rng.uniform(0, TAU)
        r = rng.uniform(1.0, 18.0)
        x, y = math.cos(th) * r, math.sin(th) * r
        hit = terrain.under_hit(bvh, x, y)
        if hit is None:
            continue
        loc, nrm = hit
        if loc.z > -1.5:
            continue
        base = T(loc.x, loc.y, loc.z + 0.35) @ Rx(math.pi + rng.uniform(-0.25, 0.25)) @ Rz(rng.uniform(0, 6))
        if n_spike < 70 and (tries % 3 or n_crystal >= 34):
            ln = rng.uniform(1.0, 4.2) * (0.6 + 0.6 * r / 18.0)
            B.cyl(rng.uniform(0.45, 1.1), 0.0, ln, base, terrain.ROCK[rng.randrange(1, 5)], segs=5, jitter=0.14)
            n_spike += 1
        elif n_crystal < 34:
            props.crystal(G, base, h=rng.uniform(1.0, 2.6), color=rng.choice(cols), n=rng.choice([2, 3, 3, 4]))
            n_crystal += 1


def build_sky(mat_land):
    """Far-away ringed planet and moon."""
    P = Builder(11)

    def band(c, n):
        z = c.z / 60.0
        t = 0.5 + 0.5 * math.sin(z * 9.0 + 1.3 * math.sin(z * 23.0))
        col = mix(srgb("#e8a06a"), srgb("#b45c6e"), t)
        col = mix(col, srgb("#f6d6a8"), max(0.0, math.sin(z * 31.0)) * 0.35)
        return col
    P.sphere(60, None, u=48, v=24, color_fn=band)
    planet = P.to_object("Sky_Planet", mat_land)
    Rg = Builder(12)
    for r0, r1, c in ((78, 92, "#d8b89a"), (95, 104, "#b98fa8"), (107, 118, "#8f7fb8")):
        n = 72
        verts, faces = [], []
        for i in range(n):
            a = TAU * i / n
            verts += [(math.cos(a) * r0, math.sin(a) * r0, 0.0), (math.cos(a) * r1, math.sin(a) * r1, 0.0)]
        for i in range(n):
            j = (i + 1) % n
            faces.append((i * 2, i * 2 + 1, j * 2 + 1, j * 2))
        Rg.raw(verts, faces, None, srgb(c), recalc=False, jitter=0.03)
    ring = Rg.to_object("Sky_Ring", mat_land)
    ring.parent = planet
    planet.location = (-210, 330, 95)
    planet.rotation_euler = (0.42, 0.28, 0.0)
    Mn = Builder(13)
    Mn.ico(14, None, srgb("#cfd3e6"), sub=3, noise_amt=0.035, jitter=0.06)
    moon = Mn.to_object("Sky_Moon", mat_land)
    moon.location = (190, 210, 150)
    return [planet, ring, moon]


# ------------------------------------------------------------------- render --
def setup_world(scene):
    world = bpy.data.worlds.new("Space")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    out = N("ShaderNodeOutputWorld")
    coord = N("ShaderNodeTexCoord")

    def noise_mask(scale, detail, lo, hi, offset):
        mp = N("ShaderNodeMapping")
        mp.inputs["Location"].default_value = offset
        nt.links.new(coord.outputs["Generated"], mp.inputs["Vector"])
        nz = N("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = scale
        nz.inputs["Detail"].default_value = detail
        nz.inputs["Roughness"].default_value = 0.62
        nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
        ramp = N("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = lo
        ramp.color_ramp.elements[1].position = hi
        ramp.color_ramp.interpolation = "EASE"
        nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
        return ramp.outputs["Color"]

    def mix_rgb(fac, a, b, blend="MIX"):
        m = N("ShaderNodeMix")
        m.data_type = "RGBA"
        m.blend_type = blend
        if isinstance(fac, float):
            m.inputs[0].default_value = fac
        else:
            nt.links.new(fac, m.inputs[0])
        for sock, val in ((m.inputs[6], a), (m.inputs[7], b)):
            if isinstance(val, tuple):
                sock.default_value = (*val, 1.0)
            else:
                nt.links.new(val, sock)
        return m.outputs[2]

    base = (0.004, 0.003, 0.012)
    m1 = noise_mask(1.5, 7.0, 0.47, 0.72, (3.1, 0.4, 1.7))
    m2 = noise_mask(2.1, 7.0, 0.5, 0.74, (9.7, 4.2, 6.6))
    m3 = noise_mask(3.4, 6.0, 0.55, 0.8, (1.2, 8.8, 3.3))
    col = mix_rgb(m1, base, srgb("#3a1d7a"))
    col = mix_rgb(m2, col, srgb("#0d5a7c"), "SCREEN")
    col = mix_rgb(m3, col, srgb("#b2437e"), "SCREEN")
    dust = noise_mask(5.5, 8.0, 0.4, 0.75, (5.5, 5.5, 5.5))
    col = mix_rgb(dust, col, base, "MULTIPLY") if False else col

    def stars(scale, radius, bright):
        vor = N("ShaderNodeTexVoronoi")
        vor.inputs["Scale"].default_value = scale
        nt.links.new(coord.outputs["Generated"], vor.inputs["Vector"])
        ramp = N("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (bright, bright, bright, 1)
        ramp.color_ramp.elements[1].position = radius
        ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
        tint = mix_rgb(0.35, ramp.outputs["Color"], vor.outputs["Color"], "MULTIPLY")
        return tint

    col = mix_rgb(1.0, col, stars(260.0, 0.05, 2.0), "ADD")
    col = mix_rgb(1.0, col, stars(90.0, 0.035, 6.0), "ADD")

    lp = N("ShaderNodeLightPath")
    bg_cam = N("ShaderNodeBackground")
    nt.links.new(col, bg_cam.inputs["Color"])
    bg_cam.inputs["Strength"].default_value = 1.0
    bg_light = N("ShaderNodeBackground")
    bg_light.inputs["Color"].default_value = (0.32, 0.36, 0.75, 1.0)
    bg_light.inputs["Strength"].default_value = 0.55
    mixs = N("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mixs.inputs["Fac"])
    nt.links.new(bg_light.outputs["Background"], mixs.inputs[1])
    nt.links.new(bg_cam.outputs["Background"], mixs.inputs[2])
    nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
    world.light_settings.distance = 4.0


def setup_lights(scene):
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = 4.2
    sun.color = (1.0, 0.86, 0.72)
    sun.angle = math.radians(2.5)
    ob = bpy.data.objects.new("Sun", sun)
    scene.collection.objects.link(ob)
    ob.rotation_euler = (-SUN_DIR).to_track_quat("-Z", "Y").to_euler()
    rim = bpy.data.lights.new("Rim", "SUN")
    rim.energy = 1.1
    rim.color = (0.55, 0.6, 1.0)
    ob2 = bpy.data.objects.new("Rim", rim)
    scene.collection.objects.link(ob2)
    ob2.rotation_euler = Vector((0.6, 0.5, 0.15)).to_track_quat("-Z", "Y").to_euler()
    return [ob, ob2]


def add_camera(scene, name, loc, target, lens=35):
    cam = bpy.data.cameras.new(name)
    cam.lens = lens
    cam.clip_end = 2000
    ob = bpy.data.objects.new(name, cam)
    scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def render(scene, cam, path, res=(1280, 720), samples=48):
    scene.camera = cam
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.filepath = path
    ext = os.path.splitext(path)[1].lower()
    scene.render.image_settings.file_format = "JPEG" if ext in (".jpg", ".jpeg") else "PNG"
    scene.render.image_settings.quality = 88
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    bpy.ops.render.render(write_still=True)
    print("rendered", path)


# --------------------------------------------------------------------- main --
def main():
    scene = reset_scene()
    rng = random.Random(7)

    m_land = mat_vertex("M_Land", roughness=0.9)
    m_device = mat_vertex("M_Device", roughness=0.42)
    m_glow = mat_glow("M_Glow", strength=5.0)
    m_water = mat_flat("M_Water", srgb("#5ec8e8"), roughness=0.15, emission=srgb("#2a9ac8"), strength=0.4)
    m_cloud = mat_flat("M_Cloud", srgb("#f6eeff"), roughness=1.0, emission=srgb("#b9a8e8"), strength=0.25)

    bake_targets = []
    hidden_for_bake = []

    top, rock, bvh = terrain.build_island(m_land)
    bake_targets += [top, rock]

    water, mist_at = terrain.build_water(m_water)
    hidden_for_bake.append(water)
    empty("Anchor_mist", (mist_at[0].x, mist_at[0].y, mist_at[1]))

    # nature + centre landmarks
    B, G = Builder(21), Builder(22)
    wm = build_nature(B, G)
    build_underside(B, G, bvh, rng)
    bake_targets.append(B.to_object("Nature", m_land))
    G.to_object("World_Glow", m_glow)

    # windmill sails spin about their local Y axis
    Sb = Builder(23)
    props.windmill_sails(Sb, I4)
    sails = Sb.to_object("Spin_Windmill", m_land)
    sails.matrix_world = wm @ T(0, -1.08, 2.75)

    # villages
    for vid, v in VILLAGES.items():
        M, c = village_frame(v)
        B, G, D = Builder(hash(vid) % 1000), Builder(31), Builder(32)
        VILLAGE_BUILDERS[vid](B, G, v, M, c)
        scr = DEVICE_BUILDERS[vid](D, G, M)
        bake_targets.append(B.to_object(f"Village_{vid}", m_land))
        dev = D.to_object(f"Device_{vid}", m_device)
        mod = dev.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        bake_targets.append(dev)
        G.to_object(f"Glow_{vid}", m_glow)
        m_screen = mat_flat(f"M_Screen_{vid}", SCREEN_COLORS[vid], roughness=0.2,
                            emission=SCREEN_COLORS[vid], strength=2.2)
        center, right, up, sw, sh = scr
        plane_object(f"Screen_{vid}", center, right, up, sw, sh, m_screen, M)
        top_pt = M @ Vector((0, 0, 9.3 if vid in ("demos", "tools") else 7.4))
        empty(f"Anchor_{vid}", top_pt)

    # drifting islets
    spots = [(27, 20, 6.5, 2.2), (-26, 12, 3.0, 1.7), (-23, -19, 8.0, 2.6), (24, -17, 1.5, 1.5),
             (4, 29, 10.0, 1.9), (-6, -28, 4.5, 1.3), (31, 2, -3.0, 1.1), (-31, -4, 9.0, 1.2)]
    crystal_cols = [srgb("#6ff3ff"), srgb("#c58bff"), srgb("#ff8fd8")]
    for i, (x, y, z, s) in enumerate(spots):
        B, G = Builder(40 + i), Builder(60 + i)
        terrain.rock_chunk(B, (0, 0, 0), s, seed=i * 3.7)
        if i % 3 == 0:
            props.pine(B, T(0.2 * s, 0, 0.12 * s), 1.4 * s, srgb("#3b8a5a"))
        elif i % 3 == 1:
            props.round_tree(B, T(-0.2 * s, 0.1 * s, 0.12 * s), 1.2 * s, srgb("#f39ac0"))
        props.crystal(G, T(0.35 * s, -0.3 * s, 0.1 * s), h=0.7 * s, color=crystal_cols[i % 3])
        props.crystal(G, T(0, 0, -1.2 * s) @ Rx(math.pi), h=0.6 * s, color=crystal_cols[(i + 1) % 3], n=2)
        ob = B.to_object(f"Float_{i}", m_land)
        gl = G.to_object(f"Float_{i}_Glow", m_glow)
        gl.parent = ob
        ob.location = (x, y, z)
        bake_targets.append(ob)

    # clouds
    for i, (x, y, z, s, n) in enumerate([(-18, -27, -3.0, 1.9, 4), (25, -24, 5.0, 1.5, 4), (-30, 7, -7.0, 2.1, 5),
                                         (19, 28, 2.0, 1.8, 4), (3, -33, -11.0, 2.2, 5), (-13, 30, 8.0, 1.3, 3),
                                         (33, 11, -9.0, 1.9, 4)]):
        C = Builder(80 + i)
        props.cloud(C, I4, n=n, r=s)
        ob = C.to_object(f"Cloud_{i}", m_cloud)
        ob.location = (x, y, z)
        ob.rotation_euler = (0, 0, rng.uniform(0, TAU))
        hidden_for_bake.append(ob)

    # satellite
    B, G = Builder(90), Builder(91)
    props.satellite(B, G, I4)
    sat = B.to_object("Orbit_Satellite", m_device)
    g = G.to_object("Orbit_Satellite_Glow", m_glow)
    g.parent = sat
    sat.location = (0, -30, 16)
    hidden_for_bake.append(sat)

    sky = build_sky(m_land)
    hidden_for_bake += sky

    setup_world(scene)
    lights = setup_lights(scene)

    # ---- ambient occlusion into vertex colours ----
    if "--no-bake" not in ARGS:
        for ob in hidden_for_bake:
            ob.hide_render = True
        bake_ao(bake_targets)
        for ob in hidden_for_bake:
            ob.hide_render = False

    # ---- cameras ----
    cam_main = add_camera(scene, "Cam_Overview", (30, -46, 23), (0, 0, -2.5), lens=38)
    scene.camera = cam_main

    blend_path = os.path.join(HERE, "world.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)

    # ---- export ----
    for ob in lights + [cam_main]:
        ob.select_set(False)
    glb = os.path.join(OUT, "world.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb, export_format="GLB", export_apply=True, export_yup=True,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True,
        export_cameras=False, export_lights=False, export_animations=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
        export_draco_color_quantization=10, export_draco_texcoord_quantization=12,
    )
    print("exported", glb, os.path.getsize(glb) // 1024, "KB")

    # ---- renders ----
    if "--preview" in ARGS:
        prev = os.path.join(HERE, "preview")
        os.makedirs(prev, exist_ok=True)
        render(scene, cam_main, os.path.join(prev, "overview.png"), (1280, 720), 40)
        for vid, v in VILLAGES.items():
            c = v["pos"]
            d = v["dir"]
            cam = add_camera(scene, f"Cam_{vid}", (c.x + d.x * 13, c.y + d.y * 13, 7.5), (c.x, c.y, 3.2), lens=32)
            render(scene, cam, os.path.join(prev, f"{vid}.png"), (960, 720), 32)
        cam = add_camera(scene, "Cam_Under", (38, -30, -16), (0, 0, -6), lens=35)
        render(scene, cam, os.path.join(prev, "under.png"), (960, 720), 32)
    if "--poster" in ARGS:
        render(scene, cam_main, os.path.join(OUT, "poster.jpg"), (1600, 900), 160)
    if "--sky" in ARGS:
        cam = bpy.data.cameras.new("Cam_Sky")
        cam.type = "PANO"
        cam.panorama_type = "EQUIRECTANGULAR"
        ob = bpy.data.objects.new("Cam_Sky", cam)
        scene.collection.objects.link(ob)
        ob.rotation_euler = (math.pi / 2, 0, 0)
        for o in scene.objects:
            if o.type == "MESH":
                o.hide_render = True
        render(scene, ob, os.path.join(OUT, "sky.jpg"), (4096, 2048), 12)
        for o in scene.objects:
            o.hide_render = False


main()
