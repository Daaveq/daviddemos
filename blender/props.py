"""Small props: houses, trees, lamps, rocks and the landmarks between villages.

Every function takes B (solid builder) and usually G (glow builder) plus a
placement matrix M. Local space: origin on the ground, front facing -Y.
"""

import math

from mathutils import Vector

from lib import T, Rx, Ry, Rz, S, mix, srgb, tag

TAU = math.tau

WOOD = srgb("#8a5c3c", "planks")
WOOD_DARK = srgb("#5a3b28", "planks")
STONE = srgb("#a9a3b5", "stone")
STONE_DARK = srgb("#7d7790", "stone")
CREAM = srgb("#f4e7cf", "plaster")
BARK = srgb("#5a4030", "bark")
IRON = srgb("#3a3550", "metal")
WARM_GLOW = srgb("#ffd27a")
WHITE = srgb("#f6f3ee")


# ------------------------------------------------------------------ trees ----
def pine(B, M, h=2.2, color=srgb("#2f7d5b"), trunk=WOOD_DARK):
    """Fir: a bark trunk and five ragged, overlapping skirts of needles."""
    import bmesh as _bm
    from mathutils import noise as _noise
    color, trunk = tag(color, "foliage"), tag(BARK if trunk is WOOD_DARK else trunk, "bark")
    rng = B.rng
    B.cyl(0.06 * h, 0.035 * h, h * 0.55, M, trunk, segs=8, jitter=0.0)
    tiers = 5
    for i in range(tiers):
        t = i / (tiers - 1)
        r = h * (0.36 - 0.25 * t)
        hh = h * (0.34 - 0.08 * t)
        z = h * (0.16 + 0.6 * t)
        bm = _bm.new()
        _bm.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=r, radius2=1e-4, depth=hh)
        _bm.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-3)
        off = rng.uniform(0, 40)
        for k, v in enumerate(bm.verts):
            if v.co.z < 0:   # the skirt: ragged, drooping edge
                a = math.atan2(v.co.y, v.co.x)
                w = 1.0 + 0.2 * math.sin(a * 9 + off) + 0.12 * _noise.noise(Vector((a * 3.0, off, i)))
                v.co.x *= w
                v.co.y *= w
                v.co.z -= hh * 0.14 * (w - 1.0) * 4.0 * 0.25
        B.add_bm(bm, M @ T(0, 0, z + hh / 2) @ Rz(rng.uniform(0, TAU)), mix(color, srgb("#bfe8a0", "foliage"), 0.05 + 0.1 * t),
                 jitter=0.04)


def round_tree(B, M, h=2.0, color=srgb("#5fb24f"), trunk=WOOD):
    color, trunk = tag(color, "foliage"), tag(BARK if trunk is WOOD else trunk, "bark")
    B.cyl(0.07 * h, 0.045 * h, h * 0.55, M, trunk, segs=8, jitter=0.0)
    rng = B.rng
    for a0 in (0.4, 2.5, 4.6):   # a few limbs
        B.cyl(0.03 * h, 0.012 * h, h * 0.3, M @ T(0, 0, h * 0.42) @ Rz(a0 + rng.uniform(-0.4, 0.4)) @ Ry(0.75), trunk, segs=6, jitter=0.0)
    B.ico(0.36 * h, M @ T(0, 0, h * 0.74) @ S(1, 1, 0.86), color, sub=3, noise_amt=0.15, detail=0.045, jitter=0.0)
    for _ in range(4):
        a = rng.uniform(0, TAU)
        B.ico(0.21 * h, M @ T(math.cos(a) * 0.26 * h, math.sin(a) * 0.26 * h, h * rng.uniform(0.55, 0.92)),
              mix(color, tag(WHITE, "foliage"), rng.uniform(0.0, 0.16)), sub=2, noise_amt=0.16, detail=0.05, jitter=0.0)


def grass_tuft(B, M, color, n=5, h=0.26):
    rng = B.rng
    color = tag(color, "foliage")
    for _ in range(n):
        a = rng.uniform(0, TAU)
        B.cyl(0.03, 0.0, h * rng.uniform(0.6, 1.2), M @ T(rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), 0) @ Rz(a) @ Rx(rng.uniform(0.05, 0.5)),
              mix(color, srgb("#d9e88a", "foliage"), rng.uniform(0, 0.35)), segs=3, exact=True, jitter=0.1)


def bush(B, M, r=0.4, color=srgb("#4f9d4b")):
    color = tag(color, "foliage")
    B.ico(r, M @ T(0, 0, r * 0.5) @ S(1, 1, 0.75), color, sub=2, noise_amt=0.18, detail=0.06, jitter=0.0)


def rock(B, M, r=0.4, color=STONE):
    color = tag(color, "rock")
    B.ico(r, M @ T(0, 0, r * 0.3) @ S(1, 0.8, 0.65), color, sub=2, noise_amt=0.2, jitter=0.0)


def flowers(B, M, color, n=5, spread=0.5):
    rng = B.rng
    for _ in range(n):
        x, y = rng.uniform(-spread, spread), rng.uniform(-spread, spread)
        B.cyl(0.012, 0.012, 0.16, M @ T(x, y, 0), srgb("#3f8a45", "foliage"), segs=3)
        B.ico(0.07, M @ T(x, y, 0.19), tag(color, "paint"), sub=1, jitter=0.1)


def crystal(G, M, h=1.0, color=srgb("#6ff3ff"), n=3):
    rng = G.rng
    for i in range(n):
        a = rng.uniform(0, TAU)
        tilt = rng.uniform(0.0, 0.5) if i else 0.0
        hh = h * (1.0 if i == 0 else rng.uniform(0.45, 0.8))
        m = M @ Rz(a) @ Rx(tilt)
        G.cyl(0.16 * hh, 0.2 * hh, hh * 0.72, m, color, segs=5, jitter=0.25)
        G.cyl(0.2 * hh, 0.0, hh * 0.28, m @ T(0, 0, hh * 0.72), mix(color, WHITE, 0.35), segs=5, jitter=0.2)


# ----------------------------------------------------------------- houses ----
def _gable(B, M, w, d, h, rh, color, ov=0.14):
    color = tag(color, "roof")
    verts = [(-w / 2 - ov, -d / 2 - ov, h), (w / 2 + ov, -d / 2 - ov, h),
             (w / 2 + ov, d / 2 + ov, h), (-w / 2 - ov, d / 2 + ov, h),
             (-w / 2 - ov, 0, h + rh), (w / 2 + ov, 0, h + rh)]
    faces = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (3, 2, 1, 0)]
    B.raw(verts, faces, M, color, jitter=0.08)


def cottage(B, G, M, w=1.6, d=1.3, h=1.0, roof=srgb("#c8553d"), wall=CREAM,
            chimney=True, glow=WARM_GLOW):
    wall = tag(wall, "plaster")
    rng = B.rng
    B.box((w, d, h), M @ T(0, 0, h / 2), wall, jitter=0.04)
    B.box((w + 0.08, d + 0.08, 0.12), M @ T(0, 0, 0.06), STONE_DARK)
    rh = w * 0.42
    _gable(B, M, w, d, h, rh, roof)
    dx = rng.choice([-0.3, 0.0, 0.3]) * w * 0.6
    B.box((0.3, 0.06, 0.55), M @ T(dx, -d / 2 - 0.02, 0.3), WOOD_DARK)
    for wx in (-0.5, 0.5):
        x = wx * w * 0.62
        if abs(x - dx) > 0.32:
            G.box((0.26, 0.05, 0.26), M @ T(x, -d / 2 - 0.02, h * 0.6), glow, jitter=0.15)
            B.box((0.34, 0.03, 0.05), M @ T(x, -d / 2 - 0.03, h * 0.6 - 0.17), WOOD)
    G.box((0.05, 0.26, 0.26), M @ T(w / 2 + 0.02, 0, h * 0.6), glow, jitter=0.15)
    G.box((0.05, 0.26, 0.26), M @ T(-w / 2 - 0.02, 0, h * 0.6), glow, jitter=0.15)
    if chimney:
        B.box((0.24, 0.24, 0.6), M @ T(w * 0.25, d * 0.18, h + rh * 0.62), srgb("#9a5b4a", "plaster"))
        B.box((0.3, 0.3, 0.08), M @ T(w * 0.25, d * 0.18, h + rh * 0.62 + 0.32), STONE_DARK)


def tower_house(B, G, M, r=0.6, h=2.2, roof=srgb("#3f6db5"), wall=CREAM, glow=WARM_GLOW):
    roof, wall = tag(roof, "roof"), tag(wall, "plaster")
    B.cyl(r, r * 0.92, h, M, wall, segs=10, jitter=0.04)
    B.cyl(r * 1.08, r * 1.08, 0.12, M, STONE_DARK, segs=10)
    B.cyl(r * 1.3, 0.0, r * 2.0, M @ T(0, 0, h), roof, segs=10, jitter=0.08)
    B.box((0.28, 0.06, 0.5), M @ T(0, -r - 0.0, 0.27), WOOD_DARK)
    for i, z in enumerate((h * 0.5, h * 0.8)):
        a = 0.4 + i * 1.9
        G.box((0.2, 0.05, 0.28), M @ Rz(a) @ T(0, -r * 0.96, z), glow, jitter=0.15)
        G.box((0.2, 0.05, 0.28), M @ Rz(a + 2.4) @ T(0, -r * 0.96, z * 0.9), glow, jitter=0.15)


def neon_block(B, G, M, w=1.5, d=1.3, h=1.6, wall=srgb("#2c2350"), neon=srgb("#ff4fd8"),
               neon2=srgb("#4ff0ff")):
    """Flat-roofed arcade-town building outlined in neon."""
    wall = tag(wall, "plaster")
    rng = B.rng
    B.box((w, d, h), M @ T(0, 0, h / 2), wall, jitter=0.05)
    B.box((w + 0.12, d + 0.12, 0.1), M @ T(0, 0, h + 0.05), mix(wall, WHITE, 0.12))
    G.box((w + 0.06, 0.05, 0.05), M @ T(0, -d / 2 - 0.03, h - 0.02), neon)
    G.box((0.05, 0.05, h * 0.9), M @ T(-w / 2 - 0.0, -d / 2 - 0.03, h * 0.5), neon2)
    G.box((0.05, 0.05, h * 0.9), M @ T(w / 2 + 0.0, -d / 2 - 0.03, h * 0.5), neon2)
    # door + shop window
    G.box((w * 0.42, 0.05, h * 0.32), M @ T(w * 0.16, -d / 2 - 0.02, h * 0.42), mix(neon2, WHITE, 0.3), jitter=0.1)
    B.box((0.3, 0.06, 0.55), M @ T(-w * 0.28, -d / 2 - 0.02, 0.3), srgb("#15102b"))
    # pixel sign on the roof
    px = 0.16
    pat = rng.choice([
        ["0110", "1111", "1111", "0110"],
        ["1001", "0110", "0110", "1001"],
        ["0100", "1110", "0100", "0000"],
        ["1010", "1111", "0101", "0000"],
    ])
    c = rng.choice([neon, neon2, srgb("#ffe14f")])
    for r, row in enumerate(pat):
        for k, ch in enumerate(row):
            if ch == "1":
                G.box((px, 0.06, px), M @ T((k - 1.5) * px, -d * 0.2, h + 0.25 + (3 - r) * px), c, jitter=0.05)
    B.box((0.05, 0.05, 0.2), M @ T(0, -d * 0.2, h + 0.1), STONE_DARK)
    B.cyl(0.02, 0.02, 0.7, M @ T(w * 0.3, d * 0.25, h), STONE_DARK, segs=4)
    G.ico(0.05, M @ T(w * 0.3, d * 0.25, h + 0.72), srgb("#ff5a5a"), sub=0)


def workshop(B, G, M, w=1.8, d=1.4, h=1.1, roof=srgb("#2f9c8f"), wall=srgb("#e9dcc0")):
    """Shed with a mono-pitch roof and a big glowing doorway."""
    roof, wall = tag(roof, "roof"), tag(wall, "plaster")
    B.box((w, d, h), M @ T(0, 0, h / 2), wall, jitter=0.04)
    verts = [(-w / 2 - 0.12, -d / 2 - 0.15, h), (w / 2 + 0.12, -d / 2 - 0.15, h),
             (w / 2 + 0.12, d / 2 + 0.12, h + 0.55), (-w / 2 - 0.12, d / 2 + 0.12, h + 0.55),
             (-w / 2 - 0.12, d / 2 + 0.12, h), (w / 2 + 0.12, d / 2 + 0.12, h)]
    faces = [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2), (4, 3, 2, 5), (0, 4, 5, 1)]
    B.raw(verts, faces, M, roof, jitter=0.08)
    G.box((w * 0.45, 0.05, h * 0.7), M @ T(-w * 0.12, -d / 2 - 0.02, h * 0.36), srgb("#ffc061"), jitter=0.1)
    B.box((w * 0.5, 0.07, 0.07), M @ T(-w * 0.12, -d / 2 - 0.03, h * 0.74), WOOD_DARK)
    G.box((0.22, 0.05, 0.22), M @ T(w * 0.33, -d / 2 - 0.02, h * 0.62), WARM_GLOW)
    B.cyl(0.09, 0.09, 0.5, M @ T(w * 0.3, d * 0.2, h + 0.3), STONE_DARK, segs=6)


def library(B, G, M, roof=srgb("#3f6db5"), wall=srgb("#efe6d6")):
    """Columned hall with a small clock tower, for the Articles village."""
    roof, wall = tag(roof, "roof"), tag(wall, "plaster")
    w, d, h = 2.6, 1.9, 1.5
    B.box((w + 0.5, d + 0.7, 0.14), M @ T(0, -0.15, 0.07), STONE)
    B.box((w + 0.25, d + 0.4, 0.14), M @ T(0, -0.1, 0.2), STONE)
    B.box((w, d, h), M @ T(0, 0, 0.27 + h / 2), wall, jitter=0.03)
    for i in range(5):
        x = (i - 2) * w / 4.6
        B.cyl(0.09, 0.08, h, M @ T(x, -d / 2 - 0.28, 0.27), WHITE, segs=7)
    B.box((w + 0.2, 0.75, 0.14), M @ T(0, -d / 2 - 0.1, 0.27 + h + 0.07), STONE)
    _gable(B, M @ T(0, 0, 0.41), w, d + 0.5, h, 0.75, roof, ov=0.1)
    G.box((0.5, 0.05, 0.85), M @ T(0, -d / 2 - 0.02, 0.27 + 0.45), WARM_GLOW)
    for x in (-0.85, 0.85):
        G.box((0.3, 0.05, 0.6), M @ T(x, -d / 2 - 0.02, 0.27 + 0.8), WARM_GLOW, jitter=0.1)
    # clock tower
    B.box((0.7, 0.7, 1.5), M @ T(0.75, 0.45, 0.41 + h + 0.75), wall)
    B.cyl(0.62, 0.0, 0.8, M @ T(0.75, 0.45, 0.41 + h + 1.5) @ Rz(TAU / 8), roof, segs=4)
    G.cyl(0.2, 0.2, 0.04, M @ T(0.75, 0.45 - 0.36, 0.41 + h + 1.1) @ Rx(math.pi / 2), srgb("#fff0c0"), segs=10)


def book_stack(B, M, n=3):
    rng = B.rng
    cols = [srgb(c, "paint") for c in ("#c94f4f", "#3f6db5", "#e0a83a", "#4f9d6b", "#7a54a8")]
    z = 0.0
    for i in range(n):
        w, d, t = rng.uniform(0.9, 1.2), rng.uniform(0.65, 0.8), rng.uniform(0.16, 0.24)
        m = M @ T(0, 0, z) @ Rz(rng.uniform(-0.35, 0.35))
        c = rng.choice(cols)
        B.box((w, d, 0.03), m @ T(0, 0, 0.015), c)
        B.box((w - 0.06, d - 0.05, t - 0.06), m @ T(0.02, 0, t / 2), tag(CREAM, "paint"))
        B.box((w, d, 0.03), m @ T(0, 0, t - 0.015), c)
        B.box((0.04, d, t), m @ T(-w / 2, 0, t / 2), c)
        z += t


def gear(B, M, r=0.9, t=0.22, teeth=10, color=srgb("#c9a25a", "metal")):
    color = tag(color, "metal")
    B.cyl(r, r, t, M, color, segs=20)
    B.cyl(r * 0.3, r * 0.3, t + 0.08, M @ T(0, 0, -0.04), mix(color, (0, 0, 0), 0.4), segs=10)
    for i in range(teeth):
        a = TAU * i / teeth
        B.box((r * 0.28, r * 0.22, t), M @ Rz(a) @ T(r * 1.05, 0, t / 2), color)


def crate(B, M, s=0.4):
    B.box((s, s, s), M @ T(0, 0, s / 2), srgb("#b98a55", "planks"))
    B.box((s + 0.03, 0.05, 0.05), M @ T(0, -s / 2, s - 0.03), WOOD_DARK)
    B.box((s + 0.03, 0.05, 0.05), M @ T(0, -s / 2, 0.03), WOOD_DARK)


def bench(B, M, w=0.7):
    B.box((w, 0.2, 0.05), M @ T(0, 0, 0.22), WOOD)
    B.box((w, 0.05, 0.2), M @ T(0, 0.1, 0.36), WOOD)
    for x in (-w / 2 + 0.06, w / 2 - 0.06):
        B.box((0.05, 0.18, 0.22), M @ T(x, 0, 0.11), WOOD_DARK)


def lamp(B, G, M, h=1.2, color=WARM_GLOW):
    B.cyl(0.04, 0.03, h, M, IRON, segs=5)
    B.cyl(0.09, 0.05, 0.06, M, IRON, segs=6)
    G.ico(0.1, M @ T(0, 0, h + 0.07), color, sub=1, jitter=0.0)
    B.cyl(0.12, 0.0, 0.08, M @ T(0, 0, h + 0.15), IRON, segs=6)


def fence(B, M, length=2.0):
    n = max(2, int(length / 0.5))
    for i in range(n + 1):
        x = -length / 2 + i * length / n
        B.box((0.06, 0.06, 0.34), M @ T(x, 0, 0.17), WOOD)
    for z in (0.14, 0.27):
        B.box((length, 0.03, 0.05), M @ T(0, 0, z), WOOD)


def festoon(B, G, a, b, sag=0.45, n=7, colors=None):
    """A string of lights sagging between two world points."""
    a, b = Vector(a), Vector(b)
    colors = colors or [WARM_GLOW]
    for i in range(1, n):
        t = i / n
        p = a.lerp(b, t)
        p.z -= sag * 4 * t * (1 - t)
        G.ico(0.07, T(*p), colors[i % len(colors)], sub=0, jitter=0.0)
    steps = 10
    prev = a
    for i in range(1, steps + 1):
        t = i / steps
        p = a.lerp(b, t)
        p.z -= sag * 4 * t * (1 - t)
        mid = (p + prev) / 2
        d = p - prev
        yaw = math.atan2(d.y, d.x)
        pitch = -math.atan2(d.z, math.hypot(d.x, d.y))
        B.box((d.length, 0.015, 0.015), T(*mid) @ Rz(yaw) @ Ry(pitch), srgb("#2a2538", "paint"), bevel=0)
        prev = p


def signpost(B, G, M):
    B.cyl(0.07, 0.05, 1.9, M, WOOD_DARK, segs=6)
    cols = [srgb(c, "paint") for c in ("#ff8a5c", "#c18bff", "#7db4ff", "#63d6a0")]
    for i, a in enumerate((232, 318, 48, 138)):
        m = M @ T(0, 0, 1.65 - i * 0.26) @ Rz(math.radians(a))
        B.box((0.85, 0.05, 0.2), m @ T(0.42, 0, 0), cols[i])
        B.cyl(0.14, 0.0, 0.2, m @ T(0.84, 0, 0) @ Ry(math.pi / 2) @ S(1, 0.36, 1), cols[i], segs=4)
    G.ico(0.11, M @ T(0, 0, 2.0), WARM_GLOW, sub=1)


def campfire(B, G, M):
    for i in range(7):
        a = TAU * i / 7
        rock(B, M @ T(math.cos(a) * 0.42, math.sin(a) * 0.42, 0), 0.13, STONE_DARK)
    for i in range(3):
        B.cyl(0.05, 0.05, 0.6, M @ Rz(i * 2.1) @ T(0, 0, 0.1) @ Ry(1.2) @ T(0, 0, -0.3), WOOD_DARK, segs=5)
    G.cyl(0.2, 0.0, 0.5, M @ T(0, 0, 0.08), srgb("#ff9a3c"), segs=5, jitter=0.2)
    G.cyl(0.11, 0.0, 0.34, M @ T(0.04, 0.02, 0.12), srgb("#ffe27a"), segs=4)
    for i in range(3):
        a = 0.6 + i * 2.1
        B.cyl(0.16, 0.16, 0.9, M @ T(math.cos(a) * 1.25, math.sin(a) * 1.25, 0.16) @ Rz(a + math.pi / 2) @ Ry(math.pi / 2) @ T(0, 0, -0.45),
              WOOD, segs=7)


def big_tree(B, G, M):
    """The old tree on the central hill, hung with lanterns."""
    trunk_c = BARK
    rng = B.rng
    B.cyl(0.62, 0.34, 2.6, M, trunk_c, segs=14, jitter=0.0)
    for i in range(5):  # roots
        a = TAU * i / 5 + 0.3
        B.cyl(0.24, 0.05, 1.3, M @ Rz(a) @ T(0.35, 0, 0.35) @ Ry(1.15), trunk_c, segs=8, jitter=0.0)
    branches = [(0.3, 0.75, 1.9), (2.3, 0.8, 1.7), (4.2, 0.7, 2.0), (5.4, 0.55, 1.5)]
    tips = []
    for a, tilt, ln in branches:
        m = M @ T(0, 0, 2.3) @ Rz(a) @ Ry(tilt)
        B.cyl(0.26, 0.12, ln, m, trunk_c, segs=10, jitter=0.0)
        tips.append(m @ Vector((0, 0, ln)))
    leaf = [srgb(c, "foliage") for c in ("#f39ac0", "#f7b7d3", "#e877a8", "#ffd0e2")]
    centers = [M @ Vector((0, 0, 4.4))] + tips
    for i, c in enumerate(centers):
        r = 1.9 if i == 0 else 1.3
        B.ico(r, T(c.x, c.y, c.z + (0 if i == 0 else 0.45)) @ S(1, 1, 0.8), leaf[i % 4], sub=3, noise_amt=0.16, detail=0.04, jitter=0.0)
        for _ in range(3):
            a = rng.uniform(0, TAU)
            B.ico(r * 0.55, T(c.x + math.cos(a) * r * 0.75, c.y + math.sin(a) * r * 0.75,
                              c.z + rng.uniform(-0.2, 0.7)),
                  leaf[rng.randrange(4)], sub=2, noise_amt=0.16, detail=0.05, jitter=0.0)
    for i, t in enumerate(tips):  # lanterns
        p = Vector((t.x, t.y, t.z - 1.05))
        B.box((0.012, 0.012, 0.8), T(p.x, p.y, p.z + 0.5), srgb("#2a2538"))
        G.box((0.2, 0.2, 0.28), T(*p), [WARM_GLOW, srgb("#ffb0d0"), srgb("#9fe8ff"), WARM_GLOW][i % 4], jitter=0.0)
        B.box((0.24, 0.24, 0.04), T(p.x, p.y, p.z + 0.16), WOOD_DARK)


def rocket(B, G, M):
    """A small parked rocket on a launch pad."""
    red, white = srgb("#e5533d", "plastic"), tag(WHITE, "plastic")
    B.cyl(2.3, 2.45, 0.22, M, STONE, segs=16)
    B.cyl(1.7, 1.7, 0.05, M @ T(0, 0, 0.2), STONE_DARK, segs=16)
    for i in range(8):
        G.box((0.16, 0.16, 0.05), M @ Rz(TAU * i / 8) @ T(2.05, 0, 0.24), srgb("#ffd27a") if i % 2 else srgb("#ff7a59"))
    m = M @ T(0, 0, 0.75)
    B.cyl(0.42, 0.62, 0.55, m @ T(0, 0, -0.4), IRON, segs=12)       # engine bell
    B.cyl(0.62, 0.7, 1.2, m, white, segs=14, jitter=0.0)
    B.cyl(0.7, 0.7, 1.0, m @ T(0, 0, 1.2), white, segs=14, jitter=0.0)
    B.cyl(0.71, 0.71, 0.22, m @ T(0, 0, 1.15), red, segs=14, jitter=0.0)
    B.cyl(0.7, 0.45, 0.8, m @ T(0, 0, 2.2), white, segs=14, jitter=0.0)
    B.cyl(0.45, 0.0, 0.75, m @ T(0, 0, 3.0), red, segs=14, jitter=0.0)
    G.cyl(0.24, 0.24, 0.06, m @ T(0, -0.68, 1.75) @ Rx(math.pi / 2), srgb("#9fe8ff"), segs=12)
    B.cyl(0.3, 0.3, 0.05, m @ T(0, -0.66, 1.75) @ Rx(math.pi / 2), IRON, segs=12)
    for i in range(3):
        a = TAU * i / 3 + 0.5
        verts = [(0.6, -0.05, 0.9), (0.6, 0.05, 0.9), (0.62, -0.05, 0.0), (0.62, 0.05, 0.0),
                 (1.25, -0.04, -0.75), (1.25, 0.04, -0.75), (1.25, -0.04, -0.25), (1.25, 0.04, -0.25)]
        faces = [(0, 1, 7, 6), (2, 4, 5, 3), (0, 6, 4, 2), (1, 3, 5, 7), (6, 7, 5, 4), (0, 2, 3, 1)]
        B.raw(verts, faces, m @ Rz(a), red, jitter=0.05)
    # gantry
    g = M @ T(1.55, 0.9, 0)
    for x, y in ((-0.2, -0.2), (0.2, -0.2), (0.2, 0.2), (-0.2, 0.2)):
        B.box((0.06, 0.06, 3.4), g @ T(x, y, 1.9), srgb("#c9a25a", "metal"))
    for z in (0.9, 1.7, 2.5, 3.3):
        B.box((0.5, 0.5, 0.05), g @ T(0, 0, z), srgb("#c9a25a", "metal"))
    B.box((1.0, 0.12, 0.08), g @ T(-0.6, -0.4, 2.5) @ Rz(0.55), srgb("#c9a25a", "metal"))
    G.ico(0.09, g @ T(0, 0, 3.72), srgb("#ff5a5a"), sub=1)


def observatory(B, G, M):
    B.cyl(1.5, 1.4, 1.3, M, srgb("#efe6d6", "plaster"), segs=24, jitter=0.0)
    B.cyl(1.56, 1.56, 0.14, M @ T(0, 0, 1.3), STONE, segs=14)
    # dome
    import bmesh as _bm
    bm = _bm.new()
    _bm.ops.create_uvsphere(bm, u_segments=28, v_segments=14, radius=1.45)
    _bm.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0),
                         plane_no=(0, 0, 1), clear_inner=True)
    B.add_bm(bm, M @ T(0, 0, 1.42), srgb("#8fb4e8", "plastic"), jitter=0.0)
    B.box((0.5, 1.5, 0.08), M @ T(0, -0.72, 2.25) @ Rx(-0.75), srgb("#2a2f4a", "metal"))
    tele = M @ T(0, -0.5, 2.25) @ Rx(-0.95)
    B.cyl(0.2, 0.26, 1.6, tele, tag(WHITE, "plastic"), segs=16)
    G.cyl(0.2, 0.2, 0.04, tele @ T(0, 0, 1.6), srgb("#9fe8ff"), segs=10)
    B.box((0.34, 0.06, 0.6), M @ T(0, -1.48, 0.32), WOOD_DARK)
    G.box((0.26, 0.05, 0.3), M @ Rz(1.3) @ T(0, -1.46, 0.8), WARM_GLOW)
    G.box((0.26, 0.05, 0.3), M @ Rz(-1.3) @ T(0, -1.46, 0.8), WARM_GLOW)


def windmill_body(B, G, M):
    """Tower only. The sails are a separate spinning object."""
    B.cyl(0.95, 0.6, 3.0, M, srgb("#f1e3c8", "plaster"), segs=8, jitter=0.05)
    B.cyl(1.02, 1.02, 0.16, M, STONE_DARK, segs=8)
    B.cyl(0.78, 0.0, 0.9, M @ T(0, 0, 3.0), srgb("#2f9c8f", "roof"), segs=8, jitter=0.08)
    B.box((0.34, 0.06, 0.62), M @ T(0, -0.93, 0.32), WOOD_DARK)
    G.box((0.24, 0.05, 0.3), M @ T(0, -0.78, 1.7), WARM_GLOW)
    B.cyl(0.09, 0.09, 0.5, M @ T(0, -0.55, 2.75) @ Rx(math.pi / 2), WOOD_DARK, segs=6)


def windmill_sails(B, M):
    """Sails centred on the origin, spinning about local Y."""
    B.cyl(0.16, 0.16, 0.16, M @ Rx(math.pi / 2) @ T(0, 0, -0.08), WOOD_DARK, segs=8)
    for i in range(4):
        m = M @ Ry(TAU * i / 4)
        B.box((0.07, 0.05, 1.9), m @ T(0, 0, 0.95), WOOD_DARK)
        B.box((0.5, 0.03, 1.35), m @ T(0.26, 0, 1.15), srgb("#fff3dc", "paint"), jitter=0.06, bevel=0)
        for k in range(4):
            B.box((0.5, 0.04, 0.03), m @ T(0.26, 0, 0.55 + k * 0.4), WOOD)


def farm_plot(B, M, rows=4, color=srgb("#8fd06a")):
    color = tag(color, "foliage")
    B.box((2.2, 1.6, 0.08), M @ T(0, 0, 0.03), srgb("#7a4f3a", "path"), jitter=0.06)
    for r in range(rows):
        for c in range(6):
            x, y = -0.9 + c * 0.36, -0.6 + r * 0.4
            B.ico(0.11, M @ T(x, y, 0.14), color, sub=0, jitter=0.2)


def cloud(B, M, n=5, r=1.0, color=srgb("#fbf4ff")):
    rng = B.rng
    for i in range(n):
        x = (i - (n - 1) / 2) * r * 0.75 + rng.uniform(-0.15, 0.15)
        rr = r * (1.0 - 0.45 * abs(i - (n - 1) / 2) / max(1, (n - 1) / 2)) * rng.uniform(0.85, 1.1)
        B.ico(rr, M @ T(x, rng.uniform(-0.25, 0.25) * r, rr * 0.35) @ S(1, 0.9, 0.72), color, sub=3,
              noise_amt=0.06, jitter=0.0)


def satellite(B, G, M):
    B.box((0.5, 0.5, 0.7), M, srgb("#d9d4e6", "metal"))
    for sx in (-1, 1):
        B.box((1.3, 0.04, 0.5), M @ T(sx * 0.95, 0, 0), srgb("#3557b0", "plastic"), jitter=0.1, bevel=0)
        B.box((0.2, 0.05, 0.05), M @ T(sx * 0.3, 0, 0), STONE_DARK)
    B.cyl(0.3, 0.05, 0.2, M @ T(0, 0, 0.45), WHITE, segs=8)
    G.ico(0.06, M @ T(0, 0, 0.7), srgb("#ff5a5a"), sub=0)
