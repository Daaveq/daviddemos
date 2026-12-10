"""Shared helpers for the David Demos world build (Blender 4.2+).

Everything in the world is generated from code so the scene can be rebuilt
on any machine with Blender installed:  blender -b -P blender/build_world.py
"""

import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

COL_ATTR = "Col"


# ---------------------------------------------------------------- colour ----
def srgb(hex_or_rgb):
    """sRGB hex string (or 0..1 tuple) -> linear RGB tuple."""
    if isinstance(hex_or_rgb, str):
        h = hex_or_rgb.lstrip("#")
        rgb = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    else:
        rgb = list(hex_or_rgb)
    out = []
    for c in rgb:
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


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
    """Accumulates coloured faces and turns them into one mesh object."""

    def __init__(self, seed=0):
        self.verts = []
        self.faces = []
        self.cols = []
        self.smooth = []
        self.rng = random.Random(seed)

    # -- low level ----------------------------------------------------------
    def add_bm(self, bm, M=None, color=(1, 1, 1), jitter=0.05, smooth=False,
               color_fn=None):
        M = M or Matrix.Identity(4)
        flip = M.determinant() < 0
        base = len(self.verts)
        bm.verts.index_update()
        bm.normal_update()
        for v in bm.verts:
            self.verts.append(tuple(M @ v.co))
        N = M.to_3x3().inverted().transposed()
        for f in bm.faces:
            idx = [base + v.index for v in f.verts]
            if flip:
                idx.reverse()
            self.faces.append(idx)
            if color_fn is not None:
                c = color_fn((M @ f.calc_center_median()), (N @ f.normal).normalized())
            else:
                c = color
            if jitter:
                k = 1.0 + self.rng.uniform(-jitter, jitter)
                c = (c[0] * k, c[1] * k, c[2] * k)
            self.cols.append(c)
            self.smooth.append(smooth)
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
    def box(self, size, M=None, color=(1, 1, 1), bevel=0.0, segs=2, **kw):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts[:])
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segs,
                            profile=0.5, affect="EDGES", clamp_overlap=True)
            kw.setdefault("smooth", True)
            kw.setdefault("jitter", 0.0)
        self.add_bm(bm, M, color, **kw)

    def cyl(self, r1, r2, h, M=None, color=(1, 1, 1), segs=10, base=True, **kw):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs,
                              radius1=r1, radius2=max(r2, 1e-4), depth=h)
        if base:
            bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts[:])
        if r2 <= 1e-4:
            bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-3)
        self.add_bm(bm, M, color, **kw)

    def ico(self, r, M=None, color=(1, 1, 1), sub=1, noise_amt=0.0, **kw):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        if noise_amt:
            for v in bm.verts:
                v.co *= 1.0 + self.rng.uniform(-noise_amt, noise_amt)
        self.add_bm(bm, M, color, **kw)

    def sphere(self, r, M=None, color=(1, 1, 1), u=16, v=10, **kw):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
        kw.setdefault("smooth", True)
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
    def to_object(self, name, material, collection=None, parent=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        me.update()
        attr = me.color_attributes.new(COL_ATTR, "FLOAT_COLOR", "CORNER")
        counts = np.array([len(f) for f in self.faces], dtype=np.int32)
        cols = np.ones((len(self.faces), 4), dtype=np.float32)
        cols[:, :3] = np.array(self.cols, dtype=np.float32).reshape(-1, 3)
        attr.data.foreach_set("color", np.repeat(cols, counts, axis=0).ravel())
        me.polygons.foreach_set("use_smooth", self.smooth)
        me.color_attributes.active_color = attr
        me.color_attributes.render_color_index = me.color_attributes.find(COL_ATTR)
        me.materials.append(material)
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
    uv = me.uv_layers.new(name="UVMap")
    for i, co in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = co
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(ob)
    return ob


# -------------------------------------------------------------- materials ----
def mat_vertex(name, roughness=0.85, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    ca = nt.nodes.new("ShaderNodeVertexColor")
    ca.layer_name = COL_ATTR
    nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"])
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


def mat_flat(name, color, roughness=0.5, emission=None, strength=1.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND"
    return m


# ------------------------------------------------------------------ bake ----
def bake_ao(objects, shadow_tint=(0.30, 0.24, 0.50), strength=0.85, samples=48,
            distance=4.0):
    """Bake Cycles ambient occlusion into each object's vertex colours."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.render.bake.target = "VERTEX_COLORS"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")
    scene.world.light_settings.distance = distance

    for ob in objects:
        me = ob.data
        ao = me.color_attributes.new("AO", "FLOAT_COLOR", "CORNER")
        me.color_attributes.active_color = ao
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type="AO")

        n = len(me.loops)
        a = np.empty(n * 4, dtype=np.float32)
        c = np.empty(n * 4, dtype=np.float32)
        me.color_attributes["AO"].data.foreach_get("color", a)
        me.color_attributes[COL_ATTR].data.foreach_get("color", c)
        a = a.reshape(-1, 4)[:, :1]
        c = c.reshape(-1, 4)
        occ = np.clip(a, 0.0, 1.0) ** 1.2
        tint = np.array(shadow_tint, dtype=np.float32)[None, :]
        factor = 1.0 - strength * (1.0 - occ) * (1.0 - tint)
        c[:, :3] *= factor
        me.color_attributes[COL_ATTR].data.foreach_set("color", c.ravel())
        me.color_attributes.remove(me.color_attributes["AO"])
        col = me.color_attributes[COL_ATTR]
        me.color_attributes.active_color = col
        me.color_attributes.render_color_index = me.color_attributes.find(COL_ATTR)
        ob.select_set(False)
