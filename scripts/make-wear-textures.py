"""Generate the scratched-glass, worn-plastic and static overlays used on the screens.

    python3 scripts/make-wear-textures.py

GLASS and WEAR scale how visible the marks are (1.0 was the first, heavier version).
"""
import math
import random

GLASS = 0.5
WEAR = 0.75


def glass():
    r = random.Random(11)
    W, H = 800, 600
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none">']
    out.append(f'<defs><radialGradient id="s"><stop offset="0" stop-color="#fff" stop-opacity="{.07 * GLASS:.3f}"/>'
               '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>')
    for _ in range(4):   # greasy smudges
        out.append(f'<ellipse cx="{r.uniform(80, 720):.0f}" cy="{r.uniform(60, 540):.0f}" rx="{r.uniform(60, 150):.0f}" '
                   f'ry="{r.uniform(30, 80):.0f}" fill="url(#s)" transform="rotate({r.uniform(-40, 40):.0f} 400 300)"/>')

    def scratch(x, y, ang, ln, w, op, bend):
        dx, dy = math.cos(ang) * ln, math.sin(ang) * ln
        cx, cy = x + dx / 2 - dy * bend, y + dy / 2 + dx * bend
        d = f'M{x:.1f} {y:.1f}Q{cx:.1f} {cy:.1f} {x + dx:.1f} {y + dy:.1f}'
        op *= GLASS
        return (f'<path d="{d}" stroke="#000" stroke-opacity="{op * .5:.3f}" stroke-width="{w:.2f}" fill="none" transform="translate(.6 .6)"/>'
                f'<path d="{d}" stroke="#fff" stroke-opacity="{op:.3f}" stroke-width="{w:.2f}" fill="none" stroke-linecap="round"/>')

    for _ in range(54):  # hairlines, mostly along one wiping direction
        ang = r.gauss(-0.5, 0.5) if r.random() < 0.7 else r.uniform(0, math.pi)
        out.append(scratch(r.uniform(-40, W), r.uniform(0, H), ang, r.uniform(18, 120), r.uniform(.3, .65), r.uniform(.06, .2), r.uniform(-.06, .06)))
    for _ in range(4):   # a few deeper ones
        out.append(scratch(r.uniform(0, W * .8), r.uniform(0, H), r.uniform(-1.2, .6), r.uniform(120, 280), r.uniform(.6, 1.0), r.uniform(.16, .24), r.uniform(-.1, .1)))
    for _ in range(5):   # circular wipe marks
        cx, cy, rad = r.uniform(100, 700), r.uniform(100, 500), r.uniform(90, 260)
        a0 = r.uniform(0, 6.28)
        a1 = a0 + r.uniform(.4, 1.3)
        x0, y0 = cx + math.cos(a0) * rad, cy + math.sin(a0) * rad
        x1, y1 = cx + math.cos(a1) * rad, cy + math.sin(a1) * rad
        out.append(f'<path d="M{x0:.1f} {y0:.1f}A{rad:.0f} {rad:.0f} 0 0 1 {x1:.1f} {y1:.1f}" stroke="#fff" '
                   f'stroke-opacity="{.07 * GLASS:.3f}" stroke-width=".6" fill="none"/>')
    for _ in range(110):  # dust
        out.append(f'<circle cx="{r.uniform(0, W):.1f}" cy="{r.uniform(0, H):.1f}" r="{r.uniform(.3, .9):.2f}" '
                   f'fill="#fff" fill-opacity="{r.uniform(.08, .3) * GLASS:.3f}"/>')
    out.append('</svg>')
    open('world/scratches.svg', 'w').write("".join(out))


def wear():
    r = random.Random(23)
    W, H = 520, 260
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">']
    out.append('<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" '
               'numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.25"/></filter>')
    out.append(f'<rect width="{W}" height="{H}" filter="url(#n)" opacity="{.32 * WEAR:.2f}"/>')
    for _ in range(46):
        x, y = r.uniform(-20, W), r.uniform(0, H)
        ang, ln, w, op = r.gauss(.2, .9), r.uniform(8, 70), r.uniform(.4, 1.1), r.uniform(.12, .4) * WEAR
        d = f'M{x:.1f} {y:.1f}L{x + math.cos(ang) * ln:.1f} {y + math.sin(ang) * ln:.1f}'
        out.append(f'<path d="{d}" stroke="#000" stroke-opacity="{op * .7:.2f}" stroke-width="{w:.2f}" transform="translate(.6 .8)" stroke-linecap="round"/>'
                   f'<path d="{d}" stroke="#fff" stroke-opacity="{op:.2f}" stroke-width="{w:.2f}" stroke-linecap="round"/>')
    for _ in range(16):  # chips and dents
        x, y = r.uniform(0, W), r.uniform(0, H)
        a = r.uniform(1.2, 3.6)
        b = a * r.uniform(.5, 1)
        out.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{a:.1f}" ry="{b:.1f}" fill="#000" fill-opacity="{r.uniform(.18, .4) * WEAR:.2f}" '
                   f'transform="rotate({r.uniform(0, 180):.0f} {x:.1f} {y:.1f})"/>'
                   f'<ellipse cx="{x + .6:.1f}" cy="{y + .8:.1f}" rx="{a * .6:.1f}" ry="{b * .5:.1f}" fill="#fff" fill-opacity="{.22 * WEAR:.2f}"/>')
    out.append('</svg>')
    open('world/wear.svg', 'w').write("".join(out))


def static():
    """A tile of white and black speckle. The page jumps it around to look like screen static."""
    S = 240
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">']
    for name, seed, rgb in (("w", 7, "1"), ("k", 19, "0")):
        out.append(f'<filter id="{name}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.15" '
                   f'numOctaves="1" seed="{seed}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 {rgb}  0 0 0 0 {rgb}  0 0 0 0 {rgb}  0 0 0 2.6 -1.25"/></filter>')
        out.append(f'<rect width="{S}" height="{S}" filter="url(#{name})"/>')
    out.append('</svg>')
    open('world/static.svg', 'w').write("".join(out))


glass()
wear()
static()
print("wrote world/scratches.svg, world/wear.svg and world/static.svg")
