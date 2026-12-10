"""The four giant retro devices, one per village.

Each builder returns the screen rectangle as (center, right, up, width, height)
in the device's local space. Local space: origin on the ground, front is -Y.
"""

import math

from mathutils import Vector

from lib import T, Rx, Ry, Rz, S, mix, srgb

TAU = math.tau
X = Vector((1, 0, 0))
Z = Vector((0, 0, 1))


# -------------------------------------------------------------- television ----
def television(B, G, M):
    wood = srgb("#a8683f", "veneer")
    wood_d = srgb("#6b4129", "veneer")
    wood_l = srgb("#c08a58", "veneer")
    dark = srgb("#1c1a20")
    cream = srgb("#e9dcc0")
    leg_h = 1.0
    W, D, H = 6.4, 3.0, 4.3
    zc = leg_h + H / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            B.cyl(0.1, 0.2, leg_h + 0.2,
                  M @ T(sx * 2.5, sy * 1.0, 0) @ Rx(-sy * 0.16) @ Ry(sx * 0.16),
                  wood_d, segs=8, jitter=0.0)
    B.box((W, D, H), M @ T(0, 0, zc), wood, bevel=0.28, segs=3)
    B.box((W - 0.5, 0.2, H - 0.5), M @ T(0, -D / 2 + 0.02, zc), wood_d, bevel=0.06)
    B.box((W + 0.1, D + 0.1, 0.16), M @ T(0, 0, leg_h + H - 0.02), wood_l, bevel=0.06)
    # screen surround
    sx0, sw, sh = -0.82, 3.9, 2.925
    B.box((sw + 0.62, 0.3, sh + 0.62), M @ T(sx0, -D / 2 - 0.06, zc), srgb("#cfc5b0"), bevel=0.2, segs=3)
    B.box((sw + 0.26, 0.3, sh + 0.26), M @ T(sx0, -D / 2 - 0.1, zc), dark, bevel=0.14, segs=3)
    # control panel
    px = 2.2
    B.box((1.25, 0.22, H - 0.95), M @ T(px, -D / 2 - 0.04, zc), srgb("#3a2a22"), bevel=0.08)
    for i, z in enumerate((zc + 1.05, zc + 0.15)):
        m = M @ T(px, -D / 2 - 0.14, z) @ Rx(math.pi / 2)
        B.cyl(0.4, 0.4, 0.1, m, srgb("#b9b2a2"), segs=20, jitter=0.0)
        B.cyl(0.3, 0.26, 0.26, m, cream, segs=20, jitter=0.0)
        B.box((0.07, 0.3, 0.05), M @ T(px, -D / 2 - 0.42, z) @ Ry(0.6 + i * 1.4) @ T(0, 0, 0.12), dark)
    for k in range(6):
        B.box((0.9, 0.08, 0.07), M @ T(px, -D / 2 - 0.15, zc - 0.75 - k * 0.16), srgb("#15121a"))
    G.cyl(0.07, 0.07, 0.06, M @ T(px - 0.38, -D / 2 - 0.16, zc - 1.72) @ Rx(math.pi / 2), srgb("#ff5a4a"), segs=8)
    B.box((0.5, 0.06, 0.14), M @ T(px + 0.2, -D / 2 - 0.16, zc - 1.72), srgb("#c9a25a", "metal"))
    # antenna
    top = leg_h + H + 0.06
    B.sphere(0.36, M @ T(0.4, 0.3, top) @ S(1, 1, 0.55), srgb("#2a2630", "plastic"), u=14, v=8)
    for sgn in (-1, 1):
        m = M @ T(0.4, 0.3, top + 0.12) @ Ry(sgn * 0.52)
        B.cyl(0.035, 0.022, 3.0, m, srgb("#cfd3da", "metal"), segs=6, jitter=0.0)
        G.ico(0.09, m @ T(0, 0, 3.02), srgb("#ff7a59"), sub=1, jitter=0.0)
    return (Vector((sx0, -D / 2 - 0.262, zc)), X, Z, sw, sh)


# ------------------------------------------------------------------ arcade ----
def arcade(B, G, M):
    body = srgb("#241b45")
    side = srgb("#3a2a7a")
    trim = srgb("#11101c")
    W = 3.6
    prof = [(-1.35, 0.0), (-1.35, 2.5), (-1.95, 2.8), (-1.95, 3.1), (-1.05, 3.45),
            (-0.6, 5.95), (-1.5, 6.25), (-1.5, 7.15), (-1.15, 7.45), (1.5, 7.45), (1.5, 0.0)]
    B.extrude_profile(prof, -W / 2 + 0.16, W / 2 - 0.16, M, body, jitter=0.03)
    cy = sum(p[0] for p in prof) / len(prof)
    cz = sum(p[1] for p in prof) / len(prof)
    big = [((y - cy) * 1.035 + cy, max(0.0, (z - cz) * 1.02 + cz)) for y, z in prof]
    for sx in (-1, 1):
        x0 = sx * (W / 2 - 0.16)
        B.extrude_profile(big, min(x0, x0 + sx * 0.18), max(x0, x0 + sx * 0.18), M, side, jitter=0.02)
        # side art: three neon chevrons
        for k, c in enumerate([srgb("#ff4fd8"), srgb("#ffe14f"), srgb("#4ff0ff")]):
            G.box((0.03, 1.5, 0.14), M @ T(x0 + sx * 0.19, 0.15, 3.6 + k * 0.34) @ Rx(0.5), c)
            G.box((0.03, 1.5, 0.14), M @ T(x0 + sx * 0.19, 0.15, 1.0 + k * 0.34) @ Rx(-0.5), c)
    # screen
    a, b = Vector((0, -1.05, 3.45)), Vector((0, -0.6, 5.95))
    up = (b - a).normalized()
    nrm = X.cross(up)                         # faces the player
    mid = (a + b) / 2
    sh = 2.1
    sw = 2.8
    B.quad(mid + nrm * 0.012, X, up, W - 0.4, (b - a).length - 0.08, trim, M)
    B.quad(mid + nrm * 0.02, X, up, sw + 0.22, sh + 0.22, srgb("#06060b"), M)
    # marquee
    G.quad((0, -1.512, 6.7), X, Z, W - 0.5, 0.74, srgb("#ff4fd8"), M)
    for i in range(7):
        G.box((0.22, 0.03, 0.22), M @ T(-1.2 + i * 0.4, -1.53, 6.7) @ Ry(TAU / 8), srgb("#fff3a0") if i % 2 else srgb("#4ff0ff"))
    B.box((W - 0.34, 0.08, 0.08), M @ T(0, -1.5, 6.28), trim)
    B.box((W - 0.34, 0.08, 0.08), M @ T(0, -1.5, 7.12), trim)
    # control panel
    c0, c1 = Vector((0, -1.95, 3.1)), Vector((0, -1.05, 3.45))
    cu = (c1 - c0).normalized()
    cn = X.cross(cu)
    cm = (c0 + c1) / 2
    tilt = math.atan2(cu.z, cu.y)
    pm = M @ T(*cm) @ Rx(tilt)
    B.box((W - 0.5, 0.86, 0.06), pm @ T(0, 0, 0.02), srgb("#17142a"))
    B.cyl(0.14, 0.14, 0.05, pm @ T(-0.95, 0, 0.05), trim, segs=12)
    B.cyl(0.045, 0.045, 0.42, pm @ T(-0.95, 0, 0.05), srgb("#cfd3da", "metal"), segs=8, jitter=0.0)
    B.sphere(0.15, pm @ T(-0.95, 0, 0.52), srgb("#ff4a4a"), u=12, v=8)
    for i, c in enumerate([srgb("#ffe14f"), srgb("#4ff0ff"), srgb("#ff4fd8")]):
        G.cyl(0.13, 0.12, 0.08, pm @ T(0.15 + i * 0.42, 0.08 - (i % 2) * 0.16, 0.05), c, segs=12)
    # coin door
    B.box((1.3, 0.08, 1.3), M @ T(0, -1.37, 1.35), srgb("#15121f"), bevel=0.04)
    for sx in (-0.3, 0.3):
        G.box((0.1, 0.05, 0.34), M @ T(sx, -1.42, 1.55), srgb("#ff8a3c"))
        B.box((0.3, 0.05, 0.5), M @ T(sx, -1.4, 1.55), srgb("#3a3550"))
    B.box((W - 0.3, 0.1, 0.12), M @ T(0, -1.36, 0.08), trim)
    return (mid + nrm * 0.03, X, up, sw, sh)


# ---------------------------------------------------------------- computer ----
def computer(B, G, M):
    beige = srgb("#d9cfb8")
    beige_d = srgb("#b9ae96")
    beige_l = srgb("#e8e0cc")
    dark = srgb("#24222a")
    # desk slab so the machine sits proud of the paving
    B.box((7.2, 6.6, 0.3), M @ T(0, -0.9, 0.15), srgb("#9a7250", "veneer"), bevel=0.08)
    z0 = 0.3
    # system unit
    B.box((5.6, 4.0, 1.25), M @ T(0, 0.2, z0 + 0.7), beige, bevel=0.1, segs=2)
    B.box((5.3, 0.08, 0.95), M @ T(0, -1.8, z0 + 0.7), beige_l, bevel=0.03)
    for i, x in enumerate((0.6, 1.9)):
        B.box((1.15, 0.1, 0.34), M @ T(x, -1.82, z0 + 0.9), beige_d, bevel=0.03)
        B.box((0.9, 0.12, 0.05), M @ T(x, -1.83, z0 + 0.92), dark)
        B.box((0.2, 0.14, 0.08), M @ T(x + 0.38, -1.84, z0 + 0.78), beige_l)
    for k in range(7):
        B.box((0.05, 0.1, 0.5), M @ T(-2.3 + k * 0.14, -1.82, z0 + 0.72), beige_d)
    G.box((0.12, 0.06, 0.08), M @ T(-0.9, -1.84, z0 + 0.42), srgb("#7dff8a"))
    G.box((0.12, 0.06, 0.08), M @ T(-0.65, -1.84, z0 + 0.42), srgb("#ffb84f"))
    B.box((0.5, 0.06, 0.12), M @ T(-1.85, -1.84, z0 + 0.42), srgb("#3f6db5"))
    # monitor
    mz = z0 + 1.33
    B.cyl(0.95, 1.15, 0.22, M @ T(0, 0.2, mz), beige_d, segs=18, jitter=0.0)
    mz += 0.22
    mw, mh = 4.5, 3.75
    B.box((mw, 1.5, mh), M @ T(0, -0.35, mz + mh / 2), beige, bevel=0.16, segs=3)
    back = [(-mw / 2 + 0.2, 0.3, mz + 0.2), (mw / 2 - 0.2, 0.3, mz + 0.2), (mw / 2 - 0.2, 0.3, mz + mh - 0.15),
            (-mw / 2 + 0.2, 0.3, mz + mh - 0.15), (-1.25, 2.3, mz + 0.75), (1.25, 2.3, mz + 0.75),
            (1.25, 2.3, mz + mh - 0.85), (-1.25, 2.3, mz + mh - 0.85)]
    B.raw(back, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)], M, beige_d, jitter=0.03)
    sw, sh = 3.5, 2.625
    sc = Vector((0, -1.1, mz + mh / 2 + 0.2))
    B.box((sw + 0.5, 0.16, sh + 0.5), M @ T(0, -1.06, sc.z), beige_d, bevel=0.07)
    B.box((sw + 0.2, 0.16, sh + 0.2), M @ T(0, -1.1, sc.z), dark, bevel=0.07)
    G.box((0.1, 0.06, 0.1), M @ T(1.8, -1.12, mz + 0.34), srgb("#7dff8a"))
    B.box((0.34, 0.07, 0.16), M @ T(1.35, -1.12, mz + 0.34), beige_d, bevel=0.03)
    B.box((0.7, 0.05, 0.1), M @ T(-1.55, -1.12, mz + 0.34), srgb("#3f6db5"))
    # keyboard
    km = M @ T(0, -3.25, z0 + 0.02) @ Rx(0.09)
    B.box((5.2, 1.75, 0.26), km @ T(0, 0, 0.13), beige, bevel=0.06)
    for r in range(5):
        n = 14
        for c in range(n):
            if r == 4 and 3 <= c <= 9:
                continue
            col = beige_l if (0 < c < n - 1 and r > 0) else beige_d
            if r == 0 and c in (0, 5, 10):
                col = srgb("#c94f4f") if c == 0 else beige_d
            B.box((0.29, 0.25, 0.12), km @ T(-2.28 + c * 0.351, 0.62 - r * 0.31, 0.31), col, jitter=0.03)
    B.box((2.35, 0.25, 0.12), km @ T(-0.175, 0.62 - 4 * 0.31, 0.31), beige_l)
    # mouse
    mm = M @ T(3.25, -3.1, z0)
    B.box((0.6, 0.95, 0.3), mm @ T(0, 0, 0.15), beige, bevel=0.1, segs=2)
    B.box((0.5, 0.36, 0.05), mm @ T(0, -0.26, 0.3), beige_d)
    return (Vector((0, -1.185, sc.z)), X, Z, sw, sh)


# -------------------------------------------------------------- calculator ----
def calculator(B, G, M):
    shell = srgb("#2b3440")
    face = srgb("#3d4a5c")
    dark = srgb("#141a20")
    lean = -0.24
    W, Dp, H = 4.3, 0.75, 7.6
    # stone plinth + kickstand
    B.box((5.2, 3.4, 0.3), M @ T(0, 0.5, 0.15), srgb("#8f8aa0", "stone"), bevel=0.08)
    L = M @ T(0, -0.55, 0.3) @ Rx(lean)        # leaning frame, origin at the bottom edge
    B.box((1.3, 0.3, 4.6), M @ T(0, 1.55, 2.5) @ Rx(0.33), srgb("#232a33"), bevel=0.06)
    B.box((W, Dp, H), L @ T(0, 0, H / 2), shell, bevel=0.3, segs=3)
    B.box((W - 0.36, 0.12, H - 0.36), L @ T(0, -Dp / 2 - 0.0, H / 2), face, bevel=0.14, segs=2)
    # solar strip
    B.box((1.7, 0.08, 0.36), L @ T(0.95, -Dp / 2 - 0.05, H - 0.62), srgb("#1a1f3a"), bevel=0.03)
    for i in range(4):
        B.box((0.36, 0.09, 0.28), L @ T(0.35 + i * 0.4, -Dp / 2 - 0.055, H - 0.62), srgb("#2c3a78"))
    B.box((1.2, 0.07, 0.16), L @ T(-1.2, -Dp / 2 - 0.05, H - 0.62), srgb("#c9a25a", "metal"))
    # LCD
    sw, sh = 3.2, 2.3
    sz = H - 2.25
    B.box((sw + 0.5, 0.12, sh + 0.5), L @ T(0, -Dp / 2 - 0.06, sz), dark, bevel=0.1)
    B.box((sw + 0.14, 0.12, sh + 0.14), L @ T(0, -Dp / 2 - 0.075, sz), srgb("#7f9478"), bevel=0.04)
    # keys
    cols = {
        "f": srgb("#5d7fd6"), "n": srgb("#dfe3e8"), "o": srgb("#f0a24a"),
        "e": srgb("#5fc88a"), "d": srgb("#8a96a6"), "r": srgb("#e5634f"),
    }
    layout = ["fffdr", "ddddo", "nnndo", "nnndo", "nnndo", "nnnee"]
    kw, kh = 0.62, 0.4
    for r, row in enumerate(layout):
        for c, ch in enumerate(row):
            x = (c - 2) * 0.74
            z = 3.35 - r * 0.54
            B.box((kw, 0.16, kh), L @ T(x, -Dp / 2 - 0.1, z), cols[ch], bevel=0.06, segs=2)
    # direction pad
    dp = L @ T(1.25, -Dp / 2 - 0.1, 3.95)
    B.cyl(0.42, 0.42, 0.08, dp @ Rx(math.pi / 2), dark, segs=18, jitter=0.0)
    B.box((0.66, 0.14, 0.2), dp, srgb("#8a96a6"), bevel=0.04)
    B.box((0.2, 0.14, 0.66), dp, srgb("#8a96a6"), bevel=0.04)
    for i in range(3):
        B.box((0.5, 0.14, 0.2), L @ T(-1.4 + i * 0.62, -Dp / 2 - 0.1, 3.95), cols["d"], bevel=0.05)
    G.cyl(0.06, 0.06, 0.05, L @ T(-1.75, -Dp / 2 - 0.08, H - 0.62) @ Rx(math.pi / 2), srgb("#7dff8a"), segs=8)
    c = Vector((0, -Dp / 2 - 0.14, sz))
    Lr = Rx(lean)
    center = (T(0, -0.55, 0.3) @ Lr) @ c
    up = (Lr.to_3x3() @ Z).normalized()
    return (center, X, up, sw, sh)
