"""Shared helpers for the David Demos world build (Blender 4.2+).

Everything in the world is generated from code so the scene can be rebuilt
on any machine with Blender installed:  blender -b -P blender/build_world.py

Surfaces: each face belongs to a material class (grass, rock, plaster, ...).
The class gives it a scanned PBR texture set; the per-vertex colour tints it.
Lighting: Cycles bakes direct + bounced light into one lightmap per object.
"""

import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

COL_ATTR = "Col"
UV_MAIN = "UVMap"
UV_LIGHT = "Lightmap"
HERE = os.path.dirname(os.path.abspath(__file__))
TEX_DIR = os.path.join(HERE, "textures")

# material class -> texture repeats per metre (the world is a miniature, so
# textures repeat more often than they would at real scale)
UV_SCALE = {
    "grass": 0.55, "path": 0.7, "paving": 0.8, "rock": 0.13, "bark": 1.6,
    "foliage": 2.6, "planks": 1.9, "veneer": 0.3, "roof": 1.7, "plaster": 1.2,
    "stone": 0.8, "paint": 1.0, "plastic": 1.0, "metal": 1.0, "glow": 1.0, "cloud": 1.0,
}
# material class -> (texture set, base roughness scale, metallic, normal strength, coat)
MATERIALS = {
    "grass":   ("grass", 1.0, 0.0, 1.0, 0.0),
    "foliage": ("grass", 1.0, 0.0, 2.2, 0.0),
    "path":    ("path", 1.0, 0.0, 1.0, 0.0),
    "paving":  ("paving", 0.9, 0.0, 1.2, 0.0),
    "rock":    ("rock", 1.0, 0.0, 1.5, 0.0),
    "bark":    ("bark", 1.0, 0.0, 1.2, 0.0),
    "planks":  ("planks", 0.9, 0.0, 1.0, 0.0),
    "veneer":  ("veneer", 0.55, 0.0, 0.6, 0.6),
    "roof":    ("roof", 0.85, 0.0, 1.3, 0.0),
    "plaster": ("plaster", 1.0, 0.0, 0.9, 0.0),
    "stone":   ("stone", 0.95, 0.0, 1.0, 0.0),
    "paint":   (None, 0.55, 0.0, 0.0, 0.0),
    "plastic": (None, 0.36, 0.0, 0.0, 0.35),
    "metal":   (None, 0.28, 1.0, 0.0, 0.0),
}


# ---------------------------------------------------------------- colour ----
class Tint(tuple):
    """A linear RGB colour that remembers which material class it belongs to."""
    mat = None


def srgb(hex_or_rgb, mat=None):
    """sRGB hex string (or 0..1 tuple) -> linear RGB, optionally tagged with a material."""
    if isinstance(hex_or_rgb, str):
        h = hex_or_rgb.lstrip("#")
        rgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    else:
        rgb = list(hex_or_rgb)
    out = Tint(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)
    out.mat = mat
    return out


def tag(color, mat):
    """Copy of a colour tagged with a material class."""
    out = Tint(color[:3])
    out.mat = mat
    return out


def mix(a, b, t):
    out = Tint(a[i] + (b[i] - a[i]) * t for i in range(3))
    out.mat = getattr(a, "mat", None) or getattr(b, "mat", None)
    return out


def smoothstep(e0, e1, x):
    if e0 == e1:
        return 0.0 if x < e0 else 1.0
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------- transforms ----
def T(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def Rx(a):
    return Matrix.Rotation(a, 4, "X")


def Ry(a):
    return Matrix.Rotation(a, 4, "Y")


def Rz(a):
    return Matrix.Rotation(a, 4, "Z")


def S(x, y=None, z=None):
    if y is None:
        y = z = x
    return Matrix.Diagonal((x, y, z, 1.0))


# ---------------------------------------------------------------- builder ----
class Builder:
    """Accumulates coloured, UV-mapped faces and turns them into one mesh object."""

    def __init__(self, seed=0, mat="paint"):
        self.verts = []
        self.faces = []
        self.cols = []      # per face: list of per-corner colours
        self.uvs = []       # per face: list of per-corner uvs
        self.mats = []      # per face: material class
        self.rng = random.Random(seed)
        self.mat = mat
        self.box_bevel = 0.0   # default edge rounding for plain boxes

    # -- low level ----------------------------------------------------------
    def add_bm(self, bm, M=None, color=(1, 1, 1), jitter=0.05, smooth=False,
               color_fn=None, vcolor_fn=None, mat=None, mat_fn=None):
        M = M or Matrix.Identity(4)
        flip = M.determinant() < 0
        base = len(self.verts)
        bm.verts.index_update()
        bm.normal_update()
        world = [M @ v.co for v in bm.verts]
        self.verts.extend(tuple(p) for p in world)
        N = M.to_3x3().inverted().transposed()
        default_mat = mat or getattr(color, "mat", None) or self.mat
        for f in bm.faces:
            loc = [v.index for v in f.verts]
            if flip:
                loc.reverse()
            self.faces.append([base + i for i in loc])
            n = (N @ f.normal).normalized()
            center = M @ f.calc_center_median()
            fmat = mat_fn(center, n) if mat_fn else default_mat
            if vcolor_fn is not None:
                cols = [vcolor_fn(world[i], n) for i in loc]
            else:
                c = color_fn(center, n) if color_fn is not None else color
                if jitter:
                    k = 1.0 + self.rng.uniform(-jitter, jitter)
                    c = (c[0] * k, c[1] * k, c[2] * k)
                cols = [c] * len(loc)
            self.cols.append(cols)
            # box projection: pick the plane the face lies closest to
            s = UV_SCALE.get(fmat, 1.0)
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            if az >= ax and az >= ay:
                uv = [(world[i].x * s, world[i].y * s) for i in loc]
            elif ax >= ay:
                uv = [(world[i].y * s, world[i].z * s) for i in loc]
            else:
                uv = [(world[i].x * s, world[i].z * s) for i in loc]
            self.uvs.append(uv)
            self.mats.append(fmat)
        bm.free()

    def raw(self, verts, faces, M=None, color=(1, 1, 1), recalc=True, **kw):
        bm = bmesh.new()
        bv = [bm.verts.new(v) for v in verts]
        for f in faces:
            bm.faces.new([bv[i] for i in f])
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        self.add_bm(bm, M, color, **kw)

    # -- primitives ---------------------------------------------------------
    def box(self, size, M=None, color=(1, 1, 1), bevel=None, segs=2, **kw):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts[:])
        if bevel is None:
            bevel = min(self.box_bevel, min(size) * 0.22)
            segs = 1
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segs,
                            profile=0.5, affect="EDGES", clamp_overlap=True)
            kw.setdefault("jitter", 0.0)
        self.add_bm(bm, M, color, **kw)

    def cyl(self, r1, r2, h, M=None, color=(1, 1, 1), segs=10, base=True, exact=False, **kw):
        bm = bmesh.new()
        if not exact:
            segs = max(segs, 12) if max(r1, r2) > 0.12 else max(segs, 8)
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs,
                              radius1=r1, radius2=max(r2, 1e-4), depth=h)
        if base:
            bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts[:])
        if r2 <= 1e-4:
            bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-3)
        self.add_bm(bm, M, color, **kw)

    def ico(self, r, M=None, color=(1, 1, 1), sub=1, noise_amt=0.0, detail=0.0, **kw):
        from mathutils import noise as _noise
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=max(sub, 2) if r > 0.15 else sub, radius=r)
        if noise_amt:
            off = Vector((self.rng.uniform(0, 50), self.rng.uniform(0, 50), self.rng.uniform(0, 50)))
            for v in bm.verts:
                d = v.co.normalized()
                n = _noise.noise(d * 1.6 + off) + 0.5 * _noise.noise(d * 3.7 + off)
                if detail:
                    n += detail / max(noise_amt, 1e-3) * (_noise.noise(d * 8.5 + off) + 0.6 * _noise.noise(d * 15.0 + off))
                v.co *= 1.0 + noise_amt * 1.6 * n
        self.add_bm(bm, M, color, **kw)

    def sphere(self, r, M=None, color=(1, 1, 1), u=24, v=14, **kw):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
        kw.setdefault("jitter", 0.0)
        self.add_bm(bm, M, color, **kw)

    def quad(self, center, right, up, w, h, color, M=None, **kw):
        c, r, u = Vector(center), Vector(right).normalized(), Vector(up).normalized()
        v = [c - r * w / 2 - u * h / 2, c + r * w / 2 - u * h / 2,
             c + r * w / 2 + u * h / 2, c - r * w / 2 + u * h / 2]
        kw.setdefault("jitter", 0.0)
        self.raw([tuple(p) for p in v], [(0, 1, 2, 3)], M, color, recalc=False, **kw)

    def extrude_profile(self, pts, x0, x1, M=None, color=(1, 1, 1), color_fn=None, **kw):
        """Extrude a closed (y, z) outline along X between x0 and x1."""
        n = len(pts)
        verts = [(x0, y, z) for y, z in pts] + [(x1, y, z) for y, z in pts]
        faces = [tuple(range(n)), tuple(range(n, 2 * n))]
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, n + j, n + i))
        bm = bmesh.new()
        bv = [bm.verts.new(v) for v in verts]
        for f in faces:
            bm.faces.new([bv[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        self.add_bm(bm, M, color, color_fn=color_fn, **kw)

    # -- output -------------------------------------------------------------
    def to_object(self, name, materials, collection=None, parent=None, sharp_angle=42.0):
        """materials: dict of material class -> bpy material."""
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        me.update()
        attr = me.color_attributes.new(COL_ATTR, "FLOAT_COLOR", "CORNER")
        cols = np.ones((sum(len(f) for f in self.faces), 4), dtype=np.float32)
        cols[:, :3] = np.array([c[:3] for fc in self.cols for c in fc], dtype=np.float32)
        attr.data.foreach_set("color", cols.ravel())
        uv = me.uv_layers.new(name=UV_MAIN)
        uv.data.foreach_set("uv", np.array([c for fu in self.uvs for c in fu], dtype=np.float32).ravel())
        used = sorted(set(self.mats))
        for m in used:
            me.materials.append(materials[m])
        slot = {m: i for i, m in enumerate(used)}
        me.polygons.foreach_set("material_index", [slot[m] for m in self.mats])
        me.polygons.foreach_set("use_smooth", [True] * len(self.faces))
        me.set_sharp_from_angle(angle=math.radians(sharp_angle))
        me.color_attributes.active_color = attr
        me.color_attributes.render_color_index = me.color_attributes.find(COL_ATTR)
        ob = bpy.data.objects.new(name, me)
        (collection or bpy.context.scene.collection).objects.link(ob)
        if parent is not None:
            ob.parent = parent
        return ob


def set_origin(ob, world_point):
    """Move an object's origin to a world point without moving its geometry."""
    p = Vector(world_point)
    ob.data.transform(Matrix.Translation(-p))
    ob.location = p


def plane_object(name, center, right, up, w, h, material, M=None, collection=None):
    """A single UV-mapped quad. UV (0,0) is bottom-left when seen from the front."""
    M = M or Matrix.Identity(4)
    c, r, u = Vector(center), Vector(right).normalized(), Vector(up).normalized()
    pts = [c - r * w / 2 - u * h / 2, c + r * w / 2 - u * h / 2,
           c + r * w / 2 + u * h / 2, c - r * w / 2 + u * h / 2]
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(M @ p) for p in pts], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name=UV_MAIN)
    for i, co in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = co
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(ob)
    return ob


# -------------------------------------------------------------- textures ----
def _load_detail(name, kind, size):
    """Load a scanned map, resize it, and (for colour) turn it into a neutral
    detail map so the vertex colours keep control of the palette."""
    path = os.path.join(TEX_DIR, f"{name}_{kind}.jpg")
    img = bpy.data.images.load(path)
    img.name = f"T_{name}_{kind}"
    if kind != "diff":
        img.colorspace_settings.name = "Non-Color"   # before scaling: changing it reloads the file
    if img.size[0] != size:
        img.scale(size, size)
    if kind == "diff":
        px = np.empty(size * size * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(-1, 4)
        rgb = np.where(px[:, :3] <= 0.04045, px[:, :3] / 12.92, ((px[:, :3] + 0.055) / 1.055) ** 2.4)
        lum = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
        rgb = lum[:, None] + (rgb - lum[:, None]) * 0.3          # keep a little of the scan's hue
        rgb = rgb / max(1e-4, float(lum.mean())) * 0.78           # centre brightness
        rgb = np.clip(rgb, 0.0, 1.0)
        px[:, :3] = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * rgb ** (1 / 2.4) - 0.055)
        img.pixels.foreach_set(px.ravel())
    # copy into a fresh in-memory image: the exporter otherwise re-reads the full-size file
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    out = bpy.data.images.new(f"{name}_{kind}", size, size, alpha=False)
    out.colorspace_settings.name = img.colorspace_settings.name
    out.pixels.foreach_set(px)
    out.pack()
    bpy.data.images.remove(img)
    return out


_tex_cache = {}


def make_material(cls, tex_size=1024):
    """Principled material for a material class: scanned detail x vertex colour."""
    tex, rough, metal, nstrength, coat = MATERIALS[cls]
    m = bpy.data.materials.new(f"M_{cls}")
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Coat Weight"].default_value = coat
    bsdf.inputs["Coat Roughness"].default_value = 0.12
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = COL_ATTR
    if tex is None:
        nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = rough
    else:
        uvn = nt.nodes.new("ShaderNodeUVMap")
        uvn.uv_map = UV_MAIN
        maps = {}
        for kind in ("diff", "nor", "rough"):
            key = (tex, kind)
            if key not in _tex_cache:
                small = tex in ("bark", "planks", "stone", "path", "plaster", "veneer")
                _tex_cache[key] = _load_detail(tex, kind, min(tex_size, 256 if small and kind != "diff" else 512 if small else tex_size))
            node = nt.nodes.new("ShaderNodeTexImage")
            node.image = _tex_cache[key]
            nt.links.new(uvn.outputs["UV"], node.inputs["Vector"])
            maps[kind] = node
        mul = nt.nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs[0].default_value = 1.0
        nt.links.new(maps["diff"].outputs["Color"], mul.inputs[6])
        nt.links.new(ca.outputs["Color"], mul.inputs[7])
        nt.links.new(mul.outputs[2], bsdf.inputs["Base Color"])
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.uv_map = UV_MAIN
        nm.inputs["Strength"].default_value = nstrength
        nt.links.new(maps["nor"].outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        if rough != 1.0:
            sc = nt.nodes.new("ShaderNodeMath")
            sc.operation = "MULTIPLY"
            sc.inputs[1].default_value = rough
            nt.links.new(maps["rough"].outputs["Color"], sc.inputs[0])
            nt.links.new(sc.outputs[0], bsdf.inputs["Roughness"])
        else:
            nt.links.new(maps["rough"].outputs["Color"], bsdf.inputs["Roughness"])
    # node the lightmap bake writes into (never linked)
    bake = nt.nodes.new("ShaderNodeTexImage")
    bake.name = "BakeTarget"
    bake.label = "BakeTarget"
    return m


def mat_glow(name, strength=4.0):
    """Emissive material coloured by the vertex colours."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = COL_ATTR
    nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(ca.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = strength
    return m


def mat_flat(name, color, roughness=0.5, emission=None, strength=1.0, alpha=1.0, subsurface=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color[:3], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission[:3], 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    return m


# -------------------------------------------------------------- lightmaps ----
LIGHT_RANGE = 4.0   # lightmaps store lighting / LIGHT_RANGE, sRGB-encoded, 8 bit


def add_lightmap_uv(ob, margin=0.004):
    me = ob.data
    if UV_LIGHT in me.uv_layers:
        return
    lm = me.uv_layers.new(name=UV_LIGHT)
    me.uv_layers.active = lm
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    me.uv_layers[UV_MAIN].active_render = True
    ob.select_set(False)


def bake_lightmap(ob, size, out_path, samples=64):
    """Bake direct + indirect diffuse light (without surface colour) for one object."""
    scene = bpy.context.scene
    me = ob.data
    img = bpy.data.images.new(f"LM_{ob.name}", size, size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    for mat in me.materials:
        node = mat.node_tree.nodes.get("BakeTarget")
        if node is None:
            node = mat.node_tree.nodes.new("ShaderNodeTexImage")
            node.name = "BakeTarget"
        node.image = img
        for n in mat.node_tree.nodes:
            n.select = False
        node.select = True
        mat.node_tree.nodes.active = node
    me.uv_layers.active = me.uv_layers[UV_LIGHT]
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.sample_clamp_indirect = 3.0
    scene.cycles.max_bounces = 4
    scene.render.bake.target = "IMAGE_TEXTURES"
    scene.render.bake.margin = 8
    scene.render.bake.use_clear = True
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    ob.select_set(False)
    me.uv_layers.active = me.uv_layers[UV_MAIN]

    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    # light noise filter: a small blur that ignores texels the bake never touched
    rgb = px[:, :3].reshape(size, size, 3).copy()
    mask = (rgb.sum(axis=2) > 0).astype(np.float32)
    k = np.exp(-0.5 * (np.arange(-3, 4) / (1.15 if size >= 1024 else 0.7)) ** 2)
    k /= k.sum()

    def conv(a):
        for axis in (0, 1):
            acc = np.zeros_like(a)
            for i, w in enumerate(k):
                acc += w * np.roll(a, i - 3, axis=axis)
            a = acc
        return a

    den = conv(mask)[..., None]
    rgb = np.where(den > 1e-3, conv(rgb * mask[..., None]) / np.maximum(den, 1e-3), rgb)
    px[:, :3] = rgb.reshape(-1, 3)
    v = np.clip(px[:, :3] / LIGHT_RANGE, 0.0, 1.0)
    px[:, :3] = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
    px[:, 3] = 1.0
    out = bpy.data.images.new(f"LMout_{ob.name}", size, size, alpha=False)
    out.colorspace_settings.name = "Non-Color"
    out.pixels.foreach_set(px.ravel())
    out.filepath_raw = out_path
    out.file_format = "WEBP"
    out.save(quality=82)
    bpy.data.images.remove(img)
    bpy.data.images.remove(out)
    for mat in me.materials:
        mat.node_tree.nodes["BakeTarget"].image = None
