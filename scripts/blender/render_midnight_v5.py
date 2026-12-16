#!/usr/bin/env python3
"""
Ayrux v5.0.0 — "Midnight" Edition (Blender 4.5.9 LTS Cycles + Intel OpenImageDenoise)

Renders the completely redesigned 8-shot, 15.000s (360f @ 24 FPS) moody Minecraft intro
using genuine vanilla 16x16 Minecraft textures (fetched ephemerally via fetch_mc_textures.py
from Mojang/bedrock-samples — NOT stored in Git), AgX color management, Closest-filter
pixel-art sampling, real alpha-cutout spruce leaves with 1/8-block snow caps, smooth-bend
hero rig, exact-UV 3D Minecraft lantern / observer / redstone torch / extruded iron sword,
ID-masked occlusion SunBeams god-rays, Mist valley depth, and Compositor Fog Glow.

Usage:
  python3 scripts/blender/render_midnight_v5.py --mode snaps --tex /tmp/mc-tex-ready --out /tmp/ayrux-v5-snaps
  python3 scripts/blender/render_midnight_v5.py --mode anim --res 1280x720 --fps 24 --spp 12 --tex /tmp/mc-tex-ready --out /tmp/ayrux-v5/frames
"""
import argparse
import math
import os
import random
import sys
import time

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

PX = 1.875 / 32.0  # Exact vanilla Minecraft player scale (1.875 blocks tall)


# ---------------------------------------------------------------------------
# Easing & math helpers
# ---------------------------------------------------------------------------
def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if x < lo else (hi if x > hi else x)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def inv_lerp(a: float, b: float, x: float) -> float:
    if abs(b - a) < 1e-8:
        return 0.0
    return clamp((x - a) / (b - a))


def smoothstep(a: float, b: float, x: float) -> float:
    t = inv_lerp(a, b, x)
    return t * t * (3.0 - 2.0 * t)


def ease_out_cubic(t: float) -> float:
    t = clamp(t)
    return 1.0 - (1.0 - t) ** 3


def ease_in_out_cubic(t: float) -> float:
    t = clamp(t)
    return 4.0 * t * t * t if t < 0.5 else 1.0 - ((-2.0 * t + 2.0) ** 3) / 2.0


def ease_out_back(t: float, s: float = 1.25) -> float:
    t = clamp(t) - 1.0
    return 1.0 + (s + 1.0) * (t ** 3) + s * (t ** 2)


def impact_shake(lt: float, hit_t: float, dur: float, amp: float, seed: float = 1.0):
    dt = lt - hit_t
    if dt < 0.0 or dt > dur:
        return 0.0, 0.0, 0.0
    decay = (1.0 - dt / dur) ** 2.2
    sx = math.sin(dt * 68.0 + seed * 1.7) * amp * decay
    sz = math.cos(dt * 83.0 + seed * 3.1) * amp * 0.72 * decay
    roll = math.sin(dt * 54.0 + seed * 5.3) * amp * 0.16 * decay
    return sx, sz, roll


# ---------------------------------------------------------------------------
# Collection & scene helpers
# ---------------------------------------------------------------------------
def make_collection(name: str, parent=None) -> bpy.types.Collection:
    col = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(col)
    return col


def link_obj(obj: bpy.types.Object, col: bpy.types.Collection) -> bpy.types.Object:
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_flat(mesh: bpy.types.Mesh) -> None:
    mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
    mesh.update()


def set_smooth(mesh: bpy.types.Mesh) -> None:
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


def point_at(obj: bpy.types.Object, target: Vector, roll: float = 0.0) -> None:
    direction = Vector(target) - obj.location
    if direction.length < 1e-6:
        return
    rot_quat = direction.to_track_quat("-Z", "Y")
    eul = rot_quat.to_euler("XYZ")
    if abs(roll) > 1e-6:
        mat = rot_quat.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, "Z")
        obj.rotation_euler = mat.to_euler("XYZ")
    else:
        obj.rotation_euler = eul


# ---------------------------------------------------------------------------
# Texture & material library (100% Closest / NearestFilter!)
# ---------------------------------------------------------------------------
class MatLib:
    def __init__(self, tex_dir: str):
        self.tex_dir = tex_dir
        self.imgs: dict[str, bpy.types.Image] = {}
        self.mats: dict[str, bpy.types.Material] = {}

    def img(self, filename: str, colorspace: str = "sRGB") -> bpy.types.Image:
        key = f"{filename}:{colorspace}"
        if key in self.imgs:
            return self.imgs[key]
        path = os.path.join(self.tex_dir, filename)
        if not os.path.exists(path):
            raise FileNotFoundError(f"Missing texture: {path}")
        im = bpy.data.images.load(path, check_existing=False)
        im.colorspace_settings.name = colorspace
        im.pack()
        self.imgs[key] = im
        return im

    def pbr(
        self,
        name: str,
        filename: str | None = None,
        color=(1.0, 1.0, 1.0, 1.0),
        roughness: float = 0.88,
        metallic: float = 0.0,
        specular: float = 0.2,
        alpha_cutout: bool = False,
        alpha_blend: bool = False,
        tint=None,
        emission_color=None,
        emission_strength: float = 0.0,
        emission_use_tex: bool = False,
        bump_strength: float = 0.0,
    ) -> bpy.types.Material:
        if name in self.mats:
            return self.mats[name]
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = specular
        bsdf.inputs["Base Color"].default_value = color

        tex_node = None
        if filename:
            tex_node = nt.nodes.new("ShaderNodeTexImage")
            tex_node.image = self.img(filename)
            tex_node.interpolation = "Closest"  # Crisp Minecraft pixel art!
            tex_node.extension = "REPEAT"
            col_out = tex_node.outputs["Color"]
            if tint is not None:
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                mix.blend_type = "MULTIPLY"
                mix.inputs["Factor"].default_value = 1.0
                mix.inputs[7].default_value = (*tint, 1.0)
                nt.links.new(col_out, mix.inputs[6])
                col_out = mix.outputs[2]
            nt.links.new(col_out, bsdf.inputs["Base Color"])
            if bump_strength > 0.0:
                bump = nt.nodes.new("ShaderNodeBump")
                bump.inputs["Strength"].default_value = bump_strength
                bump.inputs["Distance"].default_value = 0.02
                nt.links.new(tex_node.outputs["Color"], bump.inputs["Height"])
                nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

        if emission_strength > 0.0:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
            if emission_use_tex and tex_node is not None:
                if emission_color is not None:
                    mixe = nt.nodes.new("ShaderNodeMix")
                    mixe.data_type = "RGBA"
                    mixe.blend_type = "MULTIPLY"
                    mixe.inputs["Factor"].default_value = 1.0
                    mixe.inputs[7].default_value = (*emission_color, 1.0)
                    nt.links.new(tex_node.outputs["Color"], mixe.inputs[6])
                    nt.links.new(mixe.outputs[2], bsdf.inputs["Emission Color"])
                else:
                    nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])
            elif emission_color is not None:
                bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)

        if alpha_cutout and tex_node is not None:
            transp = nt.nodes.new("ShaderNodeBsdfTransparent")
            gt = nt.nodes.new("ShaderNodeMath")
            gt.operation = "GREATER_THAN"
            gt.inputs[1].default_value = 0.38
            nt.links.new(tex_node.outputs["Alpha"], gt.inputs[0])
            mixs = nt.nodes.new("ShaderNodeMixShader")
            nt.links.new(gt.outputs["Value"], mixs.inputs["Fac"])
            nt.links.new(transp.outputs["BSDF"], mixs.inputs[1])
            nt.links.new(bsdf.outputs["BSDF"], mixs.inputs[2])
            nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
        elif alpha_blend and tex_node is not None:
            transp = nt.nodes.new("ShaderNodeBsdfTransparent")
            mixs = nt.nodes.new("ShaderNodeMixShader")
            nt.links.new(tex_node.outputs["Alpha"], mixs.inputs["Fac"])
            nt.links.new(transp.outputs["BSDF"], mixs.inputs[1])
            nt.links.new(bsdf.outputs["BSDF"], mixs.inputs[2])
            nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
        else:
            nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

        self.mats[name] = mat
        return mat

    def emission(
        self,
        name: str,
        color=(1.0, 1.0, 1.0),
        strength: float = 1.0,
        filename: str | None = None,
        alpha_blend: bool = False,
        alpha_cutout: bool = False,
    ) -> tuple[bpy.types.Material, bpy.types.ShaderNodeEmission, bpy.types.ShaderNodeMath | None]:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (*color, 1.0)
        em.inputs["Strength"].default_value = strength
        alpha_mult = None
        if filename:
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = self.img(filename)
            tn.interpolation = "Closest"
            tn.extension = "CLIP"
            if color != (1.0, 1.0, 1.0):
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                mix.blend_type = "MULTIPLY"
                mix.inputs["Factor"].default_value = 1.0
                mix.inputs[7].default_value = (*color, 1.0)
                nt.links.new(tn.outputs["Color"], mix.inputs[6])
                nt.links.new(mix.outputs[2], em.inputs["Color"])
            else:
                nt.links.new(tn.outputs["Color"], em.inputs["Color"])
            if alpha_blend or alpha_cutout:
                transp = nt.nodes.new("ShaderNodeBsdfTransparent")
                mixs = nt.nodes.new("ShaderNodeMixShader")
                fac_out = tn.outputs["Alpha"]
                if alpha_cutout:
                    gt = nt.nodes.new("ShaderNodeMath")
                    gt.operation = "GREATER_THAN"
                    gt.inputs[1].default_value = 0.35
                    nt.links.new(fac_out, gt.inputs[0])
                    fac_out = gt.outputs["Value"]
                if alpha_blend:
                    alpha_mult = nt.nodes.new("ShaderNodeMath")
                    alpha_mult.operation = "MULTIPLY"
                    alpha_mult.inputs[1].default_value = 1.0
                    nt.links.new(fac_out, alpha_mult.inputs[0])
                    fac_out = alpha_mult.outputs["Value"]
                nt.links.new(fac_out, mixs.inputs["Fac"])
                nt.links.new(transp.outputs["BSDF"], mixs.inputs[1])
                nt.links.new(em.outputs["Emission"], mixs.inputs[2])
                nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
            else:
                nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        else:
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        self.mats[name] = mat
        return mat, em, alpha_mult


# ---------------------------------------------------------------------------
# Minecraft box & UV builders (Z-up, front = -Y)
# ---------------------------------------------------------------------------
def add_uv_box_bm(
    bm: bmesh.types.BMesh,
    uv_layer,
    center: tuple[float, float, float],
    size: tuple[float, float, float],
    face_uvs: dict[str, tuple[float, float, float, float]],
    mat_idx_map: dict[str, int] | None = None,
    tw: float = 16.0,
    th: float = 16.0,
    seg_z: int = 1,
) -> None:
    """Add an axis-aligned box with exact pixel-rectangle UVs (x, y_from_top, w, h) per face."""
    cx, cy, cz = center
    sx, sy, sz = size
    x0, x1 = cx - sx * 0.5, cx + sx * 0.5
    y0, y1 = cy - sy * 0.5, cy + sy * 0.5
    z0, z1 = cz - sz * 0.5, cz + sz * 0.5

    # Build vertex rings along Z
    rings = []
    for k in range(seg_z + 1):
        z = z0 + (z1 - z0) * (k / seg_z)
        rings.append([
            bm.verts.new((x0, y0, z)),  # 0: front-right (-X,-Y)
            bm.verts.new((x1, y0, z)),  # 1: front-left  (+X,-Y)
            bm.verts.new((x1, y1, z)),  # 2: back-left   (+X,+Y)
            bm.verts.new((x0, y1, z)),  # 3: back-right  (-X,+Y)
        ])

    def set_quad_uv(f, key, coords_2d):
        px, py, pw, ph = face_uvs[key]
        u0, u1 = px / tw, (px + pw) / tw
        v_top, v_bot = 1.0 - py / th, 1.0 - (py + ph) / th
        if mat_idx_map and key in mat_idx_map:
            f.material_index = mat_idx_map[key]
        for loop, (su, sv) in zip(f.loops, coords_2d):
            loop[uv_layer].uv = (u0 + su * (u1 - u0), v_bot + sv * (v_top - v_bot))

    # Sides
    for k in range(seg_z):
        t0, t1 = k / seg_z, (k + 1) / seg_z
        r0, r1 = rings[k], rings[k + 1]
        # Front (-Y): 0->1->r1[1]->r1[0]
        f = bm.faces.new((r0[0], r0[1], r1[1], r1[0]))
        set_quad_uv(f, "front", [(0, t0), (1, t0), (1, t1), (0, t1)])
        # Left (+X): 1->2->r1[2]->r1[1]
        f = bm.faces.new((r0[1], r0[2], r1[2], r1[1]))
        set_quad_uv(f, "left", [(0, t0), (1, t0), (1, t1), (0, t1)])
        # Back (+Y): 2->3->r1[3]->r1[2]
        f = bm.faces.new((r0[2], r0[3], r1[3], r1[2]))
        set_quad_uv(f, "back", [(0, t0), (1, t0), (1, t1), (0, t1)])
        # Right (-X): 3->0->r1[0]->r1[3]
        f = bm.faces.new((r0[3], r0[0], r1[0], r1[3]))
        set_quad_uv(f, "right", [(0, t0), (1, t0), (1, t1), (0, t1)])

    # Top (+Z)
    rt = rings[-1]
    ft = bm.faces.new((rt[0], rt[1], rt[2], rt[3]))
    set_quad_uv(ft, "top", [(0, 0), (1, 0), (1, 1), (0, 1)])
    # Bottom (-Z)
    rb = rings[0]
    fb = bm.faces.new((rb[3], rb[2], rb[1], rb[0]))
    set_quad_uv(fb, "bottom", [(0, 0), (1, 0), (1, 1), (0, 1)])


def mc_skin_face_uvs(u: float, v: float, w: float, h: float, d: float) -> dict[str, tuple[float, float, float, float]]:
    return {
        "right": (u, v + d, d, h),
        "front": (u + d, v + d, w, h),
        "left": (u + d + w, v + d, d, h),
        "back": (u + 2 * d + w, v + d, w, h),
        "top": (u + d, v, w, d),
        "bottom": (u + d + w, v, w, d),
    }


def make_box_obj(
    name: str,
    col: bpy.types.Collection,
    size: tuple[float, float, float],
    mats: list[bpy.types.Material],
    face_uvs: dict | None = None,
    mat_idx_map: dict[str, int] | None = None,
    center=(0.0, 0.0, 0.0),
    tw=16.0,
    th=16.0,
    seg_z=1,
    location=(0.0, 0.0, 0.0),
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    for m in mats:
        mesh.materials.append(m)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    fuv = face_uvs or {k: (0.0, 0.0, tw, th) for k in ("front", "back", "left", "right", "top", "bottom")}
    add_uv_box_bm(bm, uv, center, size, fuv, mat_idx_map=mat_idx_map, tw=tw, th=th, seg_z=seg_z)
    bm.to_mesh(mesh)
    bm.free()
    set_flat(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    return link_obj(obj, col)


def build_extruded_item(name: str, png_path: str, mat: bpy.types.Material, col: bpy.types.Collection, scale: float = 0.86, thickness: float = 1.0) -> bpy.types.Object:
    """Build a genuine 16x16x1 3D-extruded Minecraft item mesh directly from an official PNG."""
    im = Image.open(png_path).convert("RGBA")
    w, h = im.size
    px = im.load()
    cell = scale / w
    thick = cell * thickness
    mesh = bpy.data.meshes.new(name)
    mesh.materials.append(mat)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")

    def opaque(x, y):
        return 0 <= x < w and 0 <= y < h and px[x, y][3] > 64

    # Anchor near bottom-left handle pixel (2, 13) so sword sits naturally in hand or table!
    ox, oy = 2.5, h - 2.5
    for y in range(h):
        for x in range(w):
            if not opaque(x, y):
                continue
            cx = (x - ox) * cell
            cz = (oy - y) * cell
            x0, x1 = cx - cell * 0.5, cx + cell * 0.5
            z0, z1 = cz - cell * 0.5, cz + cell * 0.5
            y0, y1 = -thick * 0.5, thick * 0.5
            # Pixel center UV
            u0, u1 = (x + 0.08) / w, (x + 0.92) / w
            v0, v1 = 1.0 - (y + 0.92) / h, 1.0 - (y + 0.08) / h
            uc, vc = (u0 + u1) * 0.5, (v0 + v1) * 0.5

            def quad(pts, uvs):
                vs = [bm.verts.new(p) for p in pts]
                f = bm.faces.new(vs)
                for l, uv_pt in zip(f.loops, uvs):
                    l[uv].uv = uv_pt

            # Front (-Y) and Back (+Y)
            quad([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], [(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
            quad([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], [(u1, v0), (u0, v0), (u0, v1), (u1, v1)])
            if not opaque(x - 1, y):
                quad([(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], [(uc, vc)] * 4)
            if not opaque(x + 1, y):
                quad([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], [(uc, vc)] * 4)
            if not opaque(x, y - 1):
                quad([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], [(uc, vc)] * 4)
            if not opaque(x, y + 1):
                quad([(x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)], [(uc, vc)] * 4)

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(mesh)
    bm.free()
    set_flat(mesh)
    obj = bpy.data.objects.new(name, mesh)
    return link_obj(obj, col)


# ---------------------------------------------------------------------------
# Smooth-bend Midnight Hero Rig (exact vanilla 1.875-block Minecraft scale)
# ---------------------------------------------------------------------------
class BendyLimb:
    def __init__(
        self,
        name: str,
        col: bpy.types.Collection,
        parent: bpy.types.Object,
        pivot: tuple[float, float, float],
        u: float,
        v: float,
        z_top: float,
        z_bot: float,
        bend_z: float,
        bend_sign: float,  # -1 = arm bends forward (-Y), +1 = leg bends backward (+Y)
        mat: bpy.types.Material,
    ):
        self.bend_z = bend_z
        self.bend_sign = bend_sign
        self.half_zone = 2.0 * PX
        self.z_bot = z_bot
        cz = (z_top + z_bot) * 0.5
        h = z_top - z_bot
        self.obj = make_box_obj(
            name,
            col,
            (4 * PX, 4 * PX, h),
            [mat],
            face_uvs=mc_skin_face_uvs(u, v, 4, 12, 4),
            center=(0.0, 0.0, cz),
            tw=64.0,
            th=64.0,
            seg_z=10,
            location=pivot,
        )
        self.obj.parent = parent
        self.obj.rotation_mode = "XYZ"
        self.mesh = self.obj.data
        self.rest = [(v.co.x, v.co.y, v.co.z) for v in self.mesh.vertices]
        self._buf = [0.0] * (len(self.rest) * 3)
        self.distal = bpy.data.objects.new(f"{name}_distal", None)
        self.distal.parent = self.obj
        link_obj(self.distal, col)
        self._last_angle = 999.0
        self.set_bend(0.0)

    def set_bend(self, angle: float) -> None:
        if abs(angle - self._last_angle) < 1e-4:
            return
        self._last_angle = angle
        bz = self.bend_z
        hz = self.half_zone
        a = angle * self.bend_sign  # rotation around X axis: +Y -> +Z when positive, so for z<bz: dy = -dz*sin(a)
        buf = self._buf
        if abs(a) < 1e-4:
            for i, (rx, ry, rz) in enumerate(self.rest):
                j = i * 3
                buf[j] = rx
                buf[j + 1] = ry
                buf[j + 2] = rz
            self.distal.location = (0.0, 0.0, self.z_bot + 1.5 * PX)
            self.distal.rotation_euler = (0.0, 0.0, 0.0)
        else:
            ca_f, sa_f = math.cos(a), math.sin(a)
            # Spine arc radius (plump smooth bend)
            for i, (rx, ry, rz) in enumerate(self.rest):
                j = i * 3
                if rz >= bz + hz:
                    nx, ny, nz = rx, ry, rz
                elif rz <= bz - hz:
                    dz = rz - bz
                    ny = ry * ca_f - dz * sa_f
                    nz = bz + ry * sa_f + dz * ca_f
                    nx = rx
                else:
                    frac = (bz + hz - rz) / (2.0 * hz)  # 0 at top of zone, 1 at bottom
                    la = a * frac
                    cl, sl = math.cos(la), math.sin(la)
                    # Smooth arc offset around center bz
                    dz = rz - bz
                    ny = ry * cl - dz * sl * frac
                    nz = bz + dz * (1.0 - frac + frac * cl) + ry * sl
                    nx = rx
                buf[j] = nx
                buf[j + 1] = ny
                buf[j + 2] = nz
            dz_d = (self.z_bot + 1.5 * PX) - bz
            self.distal.location = (0.0, -dz_d * sa_f, bz + dz_d * ca_f)
            self.distal.rotation_euler = (a, 0.0, 0.0)
        self.mesh.vertices.foreach_set("co", buf)
        self.mesh.update()


class MidnightHeroRig:
    def __init__(self, col: bpy.types.Collection, ml: MatLib):
        self.col = col
        skin_mat = ml.pbr("AyruxSkin", "ayrux_skin.png", roughness=0.78, specular=0.18)
        hood_mat = ml.pbr("AyruxHood", "ayrux_skin.png", roughness=0.80, specular=0.16, alpha_cutout=True)
        cape_mat = ml.pbr("AyruxCape", "ayrux_cape.png", roughness=0.86, specular=0.12)
        sclera_mat = ml.pbr("AyruxSclera", color=(0.94, 0.94, 0.97, 1.0), roughness=0.45, emission_color=(0.85, 0.85, 0.92), emission_strength=0.35)
        self.pupil_mat, self.pupil_em, _ = ml.emission("AyruxPupil", color=(1.0, 0.06, 0.36), strength=2.6)
        lid_mat = ml.pbr("AyruxLid", color=(0.02, 0.015, 0.04, 1.0), roughness=0.95)
        brow_mat = ml.pbr("AyruxBrow", color=(0.06, 0.05, 0.14, 1.0), roughness=0.85)

        self.root = bpy.data.objects.new("HeroRoot", None)
        self.root.rotation_mode = "XYZ"
        link_obj(self.root, col)

        # Hips pivot at z = 12 * PX (top of legs)
        self.hips = bpy.data.objects.new("HeroHips", None)
        self.hips.parent = self.root
        self.hips.location = (0.0, 0.0, 12 * PX)
        self.hips.rotation_mode = "XYZ"
        link_obj(self.hips, col)

        self.body_pivot = bpy.data.objects.new("HeroBodyPivot", None)
        self.body_pivot.parent = self.hips
        self.body_pivot.rotation_mode = "XYZ"
        link_obj(self.body_pivot, col)

        self.torso = make_box_obj(
            "HeroTorso", col, (8 * PX, 4 * PX, 12 * PX), [skin_mat],
            face_uvs=mc_skin_face_uvs(16, 16, 8, 12, 4),
            center=(0.0, 0.0, 6 * PX), tw=64.0, th=64.0,
        )
        self.torso.parent = self.body_pivot

        # Head pivot at neck (z = 12 * PX in body_pivot)
        self.head_pivot = bpy.data.objects.new("HeroHeadPivot", None)
        self.head_pivot.parent = self.body_pivot
        self.head_pivot.location = (0.0, 0.0, 12 * PX)
        self.head_pivot.rotation_mode = "XYZ"
        link_obj(self.head_pivot, col)

        self.head = make_box_obj(
            "HeroHead", col, (8 * PX, 8 * PX, 8 * PX), [skin_mat],
            face_uvs=mc_skin_face_uvs(0, 0, 8, 8, 8),
            center=(0.0, 0.0, 4 * PX), tw=64.0, th=64.0,
        )
        self.head.parent = self.head_pivot

        # Slightly inflated 2nd-layer 3D hood brim (gives crisp real shadow onto eyes!)
        s_h = 8.75 * PX
        self.hood = make_box_obj(
            "HeroHood", col, (s_h, s_h, s_h), [hood_mat],
            face_uvs=mc_skin_face_uvs(32, 0, 8, 8, 8),
            center=(0.0, 0.0, 4 * PX), tw=64.0, th=64.0,
        )
        self.hood.parent = self.head_pivot

        # Crisp sculpted 3D recessed eyes (white outer sclera + vivid crimson-magenta glowing inner pupil!)
        # Eye center row: y = -4.06*PX (just proud of dark recessed face plate, deeply inset behind 4.38*PX hood brim!)
        self.scleras = []
        self.pupils = []
        self.lids = []
        self.brows = []
        eye_y = -4.05 * PX
        eye_z = 3.52 * PX
        for side_idx, sx in enumerate([-1.95 * PX, 1.95 * PX]):
            # White sclera outer strip (1.95 x 0.92 px)
            sc = make_box_obj(f"EyeSclera_{side_idx}", col, (1.88 * PX, 0.08 * PX, 0.92 * PX), [sclera_mat], location=(sx, eye_y, eye_z))
            sc.parent = self.head_pivot
            self.scleras.append(sc)
            # Glowing crimson-magenta inner pupil (0.98 x 0.88 px, shifted slightly inward toward nose like image-1!)
            inward = 0.42 * PX if side_idx == 0 else -0.42 * PX
            pu = make_box_obj(f"EyePupil_{side_idx}", col, (1.02 * PX, 0.12 * PX, 0.86 * PX), [self.pupil_mat], location=(sx + inward, eye_y - 0.03 * PX, eye_z))
            pu.parent = self.head_pivot
            pu.visible_shadow = False
            self.pupils.append(pu)
            # Movable dark eyelid for crisp realistic blinks
            lid = make_box_obj(f"EyeLid_{side_idx}", col, (2.1 * PX, 0.16 * PX, 1.05 * PX), [lid_mat], center=(0.0, 0.0, -0.525 * PX), location=(sx, eye_y - 0.05 * PX, eye_z + 0.56 * PX))
            lid.parent = self.head_pivot
            self.lids.append(lid)
            # Subtle angled dark brow bar
            br = make_box_obj(f"EyeBrow_{side_idx}", col, (2.2 * PX, 0.22 * PX, 0.36 * PX), [brow_mat], location=(sx, eye_y - 0.09 * PX, eye_z + 0.62 * PX))
            br.parent = self.head_pivot
            br.rotation_mode = "XYZ"
            self.brows.append(br)

        # Smooth-bend arms & legs
        self.right_arm = BendyLimb("HeroRightArm", col, self.body_pivot, (-6 * PX, 0.0, 10 * PX), 40, 16, 2 * PX, -10 * PX, -4 * PX, 1.0, skin_mat)
        self.left_arm = BendyLimb("HeroLeftArm", col, self.body_pivot, (6 * PX, 0.0, 10 * PX), 32, 48, 2 * PX, -10 * PX, -4 * PX, 1.0, skin_mat)
        self.right_leg = BendyLimb("HeroRightLeg", col, self.hips, (-2 * PX, 0.0, 0.0), 0, 16, 0.0, -12 * PX, -6 * PX, -1.0, skin_mat)
        self.left_leg = BendyLimb("HeroLeftLeg", col, self.hips, (2 * PX, 0.0, 0.0), 16, 48, 0.0, -12 * PX, -6 * PX, -1.0, skin_mat)

        # 8-segment smooth-curved cloth cape on back (+Y)
        self.cape = make_box_obj(
            "HeroCape", col, (10 * PX, 0.7 * PX, 16 * PX), [cape_mat],
            face_uvs={
                "front": (1, 1, 10, 16), "back": (1, 1, 10, 16),
                "left": (0, 1, 1, 16), "right": (11, 1, 1, 16),
                "top": (1, 0, 10, 1), "bottom": (11, 0, 10, 1),
            },
            center=(0.0, 0.35 * PX, -8 * PX), tw=64.0, th=32.0, seg_z=8,
            location=(0.0, 2.05 * PX, 11.4 * PX),
        )
        self.cape.parent = self.body_pivot
        self.cape_rest = [(v.co.x, v.co.y, v.co.z) for v in self.cape.data.vertices]
        self.cape_buf = [0.0] * (len(self.cape_rest) * 3)

        # Hand-held genuine 3D-extruded Iron Sword (attached to right_arm.distal)
        sword_mat = ml.pbr("IronSwordMat", "iron_sword.png", roughness=0.28, metallic=0.82, specular=0.55)
        self.sword = build_extruded_item("HeroIronSword", os.path.join(ml.tex_dir, "iron_sword.png"), sword_mat, col, scale=0.86)
        self.sword.parent = self.right_arm.distal
        # Orient blade forward (-Y) and slightly downward/upward from grip
        self.sword.location = (0.0, -0.04, -0.02)
        self.sword.rotation_mode = "XYZ"
        self.sword.rotation_euler = (math.radians(-12), math.radians(0), math.radians(-90))

        # Two-handed carried Observer block (real Mojang observer textures with crisp moonlight bounce!)
        obs_mats = [
            ml.pbr("ObsFront", "observer_front.png", roughness=0.78, emission_use_tex=True, emission_color=(0.48, 0.68, 1.0), emission_strength=0.42),
            ml.pbr("ObsSide", "observer_side.png", roughness=0.82, emission_use_tex=True, emission_color=(0.30, 0.46, 0.72), emission_strength=0.18),
            ml.pbr("ObsTop", "observer_top.png", roughness=0.82, emission_use_tex=True, emission_color=(0.32, 0.48, 0.76), emission_strength=0.20),
            ml.pbr("ObsBack", "observer_back.png", roughness=0.82),
        ]
        self.observer = make_box_obj(
            "HeroObserver", col, (0.62, 0.62, 0.62), obs_mats,
            mat_idx_map={"front": 0, "left": 1, "right": 1, "top": 2, "bottom": 2, "back": 3},
        )
        self.observer.parent = self.body_pivot
        self.observer.location = (0.0, -0.50, 0.36)
        self.observer.rotation_mode = "XYZ"

        self.body_meshes = [
            self.torso, self.head, self.hood,
            self.right_arm.obj, self.left_arm.obj,
            self.right_leg.obj, self.left_leg.obj,
        ]

    def set_cape(self, show: bool, wind: float, phase: float) -> None:
        self.cape.hide_render = not show
        if not show:
            return
        buf = self.cape_buf
        for i, (rx, ry, rz) in enumerate(self.cape_rest):
            t = clamp(-rz / (16 * PX))
            # Curve smoothly outward (+Y) and ripple
            billow = (t ** 1.35) * (0.20 + wind * 0.48) + math.sin(phase - t * 4.2 + rx * 2.4) * 0.065 * t * (0.4 + wind)
            sway_x = math.cos(phase * 0.7 - t * 3.1) * 0.04 * t * wind
            j = i * 3
            buf[j] = rx + sway_x
            buf[j + 1] = ry + billow
            buf[j + 2] = rz * (1.0 - 0.14 * wind * t)
        self.cape.data.vertices.foreach_set("co", buf)
        self.cape.data.update()

    def apply_pose(
        self,
        pos=(0.0, 0.0, 0.0),
        rot_z=0.0,
        body_x=0.0,
        body_z=0.0,
        head_x=0.0,
        head_y=0.0,
        head_z=0.0,
        ra=(0.0, 0.0, 0.0),
        la=(0.0, 0.0, 0.0),
        r_elbow=0.0,
        l_elbow=0.0,
        rl_x=0.0,
        ll_x=0.0,
        r_knee=0.0,
        l_knee=0.0,
        eye_glow=2.2,
        pupil_color=(1.0, 0.06, 0.36),
        blink=0.0,
        brow=0.0,
        show_sword=False,
        sword_rot=None,
        carry_observer=False,
        obs_rot=(0.0, 0.0, 0.0),
        show_cape=False,
        cape_wind=0.3,
        cape_phase=0.0,
        eyes_only=False,
        visible=True,
    ) -> None:
        self.root.location = pos
        self.root.rotation_euler = (0.0, 0.0, rot_z)
        # Note: in Blender Z-up facing -Y, positive rotation_euler.x tilts TOP of body/head backward (+Y),
        # and swings bottom of arm/leg forward (-Y)! So negate body_x/head_x for intuitive "positive = lean forward"!
        self.body_pivot.rotation_euler = (-body_x, 0.0, body_z)
        self.head_pivot.rotation_euler = (-head_x, head_y, head_z)

        self.right_arm.obj.rotation_euler = ra
        self.left_arm.obj.rotation_euler = la
        self.right_arm.set_bend(r_elbow)
        self.left_arm.set_bend(l_elbow)

        self.right_leg.obj.rotation_euler = (rl_x, 0.0, 0.0)
        self.left_leg.obj.rotation_euler = (ll_x, 0.0, 0.0)
        self.right_leg.set_bend(r_knee)
        self.left_leg.set_bend(l_knee)

        self.pupil_em.inputs["Color"].default_value = (*pupil_color, 1.0)
        self.pupil_em.inputs["Strength"].default_value = eye_glow

        for m in self.body_meshes:
            m.hide_render = (not visible) or eyes_only
        for sc in self.scleras:
            sc.hide_render = (not visible) or eyes_only
        for pu in self.pupils:
            pu.hide_render = not visible
            # Slightly widen pupils in eyes_only blackout for iconic glowing stare
            pu.scale = (1.35, 1.0, 1.05) if eyes_only else (1.0, 1.0, 1.0)
        for i, lid in enumerate(self.lids):
            lid.hide_render = (not visible) or (blink < 0.02)
            lid.scale = (1.0, 1.0, clamp(blink))
        for i, br in enumerate(self.brows):
            br.hide_render = (not visible) or eyes_only or (brow < 0.02)
            sign = 1.0 if i == 0 else -1.0
            br.location.z = 3.52 * PX + (0.66 - brow * 0.22) * PX
            br.rotation_euler = (0.0, sign * brow * 0.28, 0.0)

        self.sword.hide_render = (not visible) or eyes_only or (not show_sword)
        if sword_rot is not None:
            self.sword.rotation_euler = sword_rot
        self.observer.hide_render = (not visible) or eyes_only or (not carry_observer)
        self.observer.rotation_euler = obs_rot
        self.set_cape(visible and (not eyes_only) and show_cape, cape_wind, cape_phase)


# ---------------------------------------------------------------------------
# Stage 1: The Dark Room (exact image-1.png aesthetic!)
# ---------------------------------------------------------------------------
def build_dark_room(ml: MatLib):
    col = make_collection("RoomStage")
    wall_mat = ml.pbr("RoomWall", color=(0.024, 0.015, 0.008, 1.0), roughness=0.96, specular=0.03)
    frame_mat = ml.pbr("LampFrame", color=(0.14, 0.125, 0.105, 1.0), roughness=0.80, specular=0.08, emission_color=(0.18, 0.15, 0.11), emission_strength=0.35)
    bevel_mat = ml.pbr("LampBevel", color=(0.52, 0.46, 0.38, 1.0), roughness=0.58, specular=0.12, emission_color=(0.75, 0.68, 0.56), emission_strength=0.95)
    panel_mat, panel_em, _ = ml.emission("LampPanel", color=(1.0, 0.98, 0.94), strength=9.5)
    spruce_plank = ml.pbr("SprucePlank", "planks_spruce.png", roughness=0.84, specular=0.12, bump_strength=0.12)
    spruce_trap = ml.pbr("SpruceTrapdoor", "spruce_trapdoor.png", roughness=0.82, specular=0.14, bump_strength=0.14)
    # Warm golden-tinted oak/spruce floor (peeks subtly at bottom 2% like image-1!)
    oak_plank = ml.pbr("OakPlank", "planks_oak.png", roughness=0.86, specular=0.10, tint=(0.82, 0.72, 0.58))

    # Tiled wooden floor (z = 0.0)
    floor_mesh = bpy.data.meshes.new("RoomFloor")
    floor_mesh.materials.append(oak_plank)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((-8, -8, 0))
    v1 = bm.verts.new((8, -8, 0))
    v2 = bm.verts.new((8, 8, 0))
    v3 = bm.verts.new((-8, 8, 0))
    f = bm.faces.new((v0, v1, v2, v3))
    for l, c in zip(f.loops, [(0, 0), (16, 0), (16, 16), (0, 16)]):
        l[uv].uv = c
    bm.to_mesh(floor_mesh)
    bm.free()
    link_obj(bpy.data.objects.new("RoomFloor", floor_mesh), col)

    # Matte dark-void ceiling & walls (keep ceiling raised/invisible to the glow plane by placing at z = room_h + 0.14
    # only as a tiny cap over the lamp recess — prevents any sharp ceiling-wall seam across the sepia aura!)
    room_h = 3.10
    cap = make_box_obj("RoomCeilingCap", col, (1.8, 1.8, 0.06), [wall_mat], location=(-0.12, 0.18, room_h + 0.16))
    cap.rotation_euler = (0, 0, math.pi * 0.25)
    make_box_obj("RoomBack", col, (18.0, 0.2, 10.0), [ml.pbr("RoomVoid", color=(0.003, 0.002, 0.001, 1.0), roughness=1.0, specular=0.0)], location=(0, 6.2, 4.0))
    make_box_obj("RoomLeft", col, (0.2, 18.0, 10.0), [bpy.data.materials["RoomVoid"]], location=(-6.5, 0, 4.0))
    make_box_obj("RoomRight", col, (0.2, 18.0, 10.0), [bpy.data.materials["RoomVoid"]], location=(6.5, 0, 4.0))

    # Crisp diamond-angled 2-tier recessed square ceiling lamp (exact image-1.png — panel cleanly exposed!)
    lamp_root = bpy.data.objects.new("CeilingLampRoot", None)
    lamp_root.location = (-0.12, 0.18, room_h)
    lamp_root.rotation_euler = (0.0, 0.0, math.pi * 0.25)
    link_obj(lamp_root, col)

    # Outer flat matte bezel border (4 neat strips around 0.96 opening so recess is genuinely hollow!)
    outer, inner, depth = 1.48, 0.96, 0.12
    bw = (outer - inner) * 0.5
    for idx, (lx, ly, sx, sy) in enumerate([
        (0, -(inner + bw) * 0.5, outer, bw),
        (0, (inner + bw) * 0.5, outer, bw),
        (-(inner + bw) * 0.5, 0, bw, inner),
        ((inner + bw) * 0.5, 0, bw, inner),
    ]):
        strip = make_box_obj(f"LampOuter_{idx}", col, (sx, sy, 0.03), [frame_mat], location=(lx, ly, 0.0))
        strip.parent = lamp_root
    # Inner vertical glowing recessed rim walls
    for idx, (lx, ly, sx, sy) in enumerate([
        (0, -inner * 0.5, inner, 0.025),
        (0, inner * 0.5, inner, 0.025),
        (-inner * 0.5, 0, 0.025, inner),
        (inner * 0.5, 0, 0.025, inner),
    ]):
        iw = make_box_obj(f"LampInnerWall_{idx}", col, (sx, sy, depth), [bevel_mat], location=(lx, ly, depth * 0.5))
        iw.parent = lamp_root
    # Pure blazing warm-white recessed diffuser panel (cleanly visible below solid RoomCeiling!)
    panel = make_box_obj("LampPanel", col, (inner + 0.02, inner + 0.02, 0.02), [panel_mat], location=(0, 0, depth))
    panel.parent = lamp_root
    panel.visible_shadow = False

    # Soft feathered warm-sepia volumetric glow plane hovering behind Ayrux (exact velvety image-1 aura, zero noise!)
    glow_mat, glow_em, glow_alpha = ml.emission("LampGlowMat", color=(1.0, 0.72, 0.42), strength=0.38, filename="lamp_glow.png", alpha_blend=True)
    for n in glow_mat.node_tree.nodes:
        if n.type == "TEX_IMAGE":
            n.interpolation = "Linear"
    gm = bpy.data.meshes.new("LampGlowMesh")
    gm.materials.append(glow_mat)
    bmg = bmesh.new(); uvg = bmg.loops.layers.uv.new("UVMap")
    gw, gh = 2.9, 2.3
    vs = [bmg.verts.new((-gw, 0, -gh)), bmg.verts.new((gw, 0, -gh)), bmg.verts.new((gw, 0, gh)), bmg.verts.new((-gw, 0, gh))]
    fg = bmg.faces.new(vs)
    for l, uvp in zip(fg.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        l[uvg].uv = uvp
    bmg.to_mesh(gm); bmg.free()
    # Keep LampGlowPlane cleanly below solid RoomCeiling (no horizontal clipping line across the brown aura!)
    glow_plane = link_obj(bpy.data.objects.new("LampGlowPlane", gm), col)
    glow_plane.location = (-0.08, 2.2, 2.05)
    glow_plane.scale = (1.15, 1.0, 0.92)
    glow_plane.visible_shadow = False
    glow_plane.visible_diffuse = False
    glow_plane.visible_glossy = False

    # Soft real Cycles SQUARE Area light right below the recessed panel (creates exact image-1 warm cone falloff!)
    ld = bpy.data.lights.new("RoomLampLight", "AREA")
    ld.shape = "SQUARE"
    ld.size = 0.94
    ld.color = (1.0, 0.86, 0.64)
    ld.energy = 115.0
    if hasattr(ld, "spread"):
        ld.spread = math.radians(66.0)
    lamp_light = link_obj(bpy.data.objects.new("RoomLampLight", ld), col)
    lamp_light.location = (-0.06, 0.15, room_h - 0.06)
    lamp_light.rotation_euler = (0.0, 0.0, math.pi * 0.25)

    # Subtle gentle warm floor-bounce fill (keeps underside of hunched chin/face delicately readable like image-1)
    bd = bpy.data.lights.new("RoomBounceLight", "AREA")
    bd.shape = "SQUARE"
    bd.size = 1.6
    bd.color = (1.0, 0.80, 0.56)
    bd.energy = 6.5
    bounce_light = link_obj(bpy.data.objects.new("RoomBounceLight", bd), col)
    bounce_light.location = (0.0, -0.6, 0.15)
    point_at(bounce_light, Vector((0.2, 0.3, 1.35)))

    # Vanilla Minecraft spruce-fence table post (4x14x4 px = 0.25 x 0.875 x 0.25) with exact oak/spruce plank UVs!
    post_uv = {
        "front": (6, 2, 4, 14), "back": (6, 2, 4, 14),
        "left": (6, 2, 4, 14), "right": (6, 2, 4, 14),
        "top": (6, 6, 4, 4), "bottom": (6, 6, 4, 4),
    }
    make_box_obj("TablePost", col, (0.25, 0.25, 0.875), [spruce_plank], face_uvs=post_uv, location=(0.0, 0.0, 0.4375))
    # Vanilla Minecraft spruce trapdoor tabletop (16x3x16 px = 1.0 x 0.16 x 1.0)
    trap_uv = {
        "top": (0, 0, 16, 16), "bottom": (0, 0, 16, 16),
        "front": (0, 0, 16, 3), "back": (0, 13, 16, 3),
        "left": (0, 0, 3, 16), "right": (13, 0, 3, 16),
    }
    make_box_obj("TableTop", col, (1.02, 1.02, 0.16), [spruce_trap], face_uvs=trap_uv, location=(0.0, 0.0, 0.955))

    # Vanilla Minecraft spruce-stair chair tucked behind table (+Y, slightly right)
    make_box_obj("ChairSeat", col, (0.94, 0.94, 0.48), [spruce_plank], location=(0.24, 0.62, 0.24))
    make_box_obj("ChairBack", col, (0.94, 0.44, 0.56), [spruce_plank], location=(0.24, 0.87, 0.76))

    # Upright real 3D-extruded Iron Sword stuck VERTICALLY into the left edge of the table (exact image-1!)
    sword_mat = ml.pbr("IronSwordMat", "iron_sword.png", roughness=0.28, metallic=0.82, specular=0.55)
    table_sword = build_extruded_item("TableIronSword", os.path.join(ml.tex_dir, "iron_sword.png"), sword_mat, col, scale=0.72)
    table_sword.location = (-0.30, -0.04, 1.05)
    table_sword.rotation_mode = "XYZ"
    # In PNG the blade points diagonal (+X, +Z) = 45°; rotating -45° around Y puts blade straight UP (+Z)!
    table_sword.rotation_euler = (math.radians(0), math.radians(-45), math.radians(16))

    # Table-corner props shown in Shot 3 & Shot 6 (hidden in Shot 1 so Shot 1 stays pure minimalist image-1!)
    obs_mats = [
        ml.pbr("RoomObsFront", "observer_front.png", roughness=0.78),
        ml.pbr("RoomObsSide", "observer_side.png", roughness=0.82),
        ml.pbr("RoomObsTop", "observer_top.png", roughness=0.82),
        ml.pbr("RoomObsBack", "observer_back.png", roughness=0.82),
    ]
    table_obs = make_box_obj(
        "TableObserver", col, (0.34, 0.34, 0.34), obs_mats,
        mat_idx_map={"front": 0, "left": 1, "right": 1, "top": 2, "bottom": 2, "back": 3},
        location=(-0.32, -0.28, 1.205),
    )
    table_obs.rotation_euler = (0.0, 0.0, math.radians(22))

    # Real 3D glowing Minecraft Redstone Torch (2x10x2 px)
    rt_stick = ml.pbr("RedstoneStick", "redstone_torch_on.png", roughness=0.85)
    rt_head_mat, rt_em, _ = ml.emission("RedstoneHead", color=(1.0, 0.16, 0.08), strength=7.5)
    rt_root = bpy.data.objects.new("TableRedstoneTorch", None)
    rt_root.location = (0.34, -0.26, 1.035)
    link_obj(rt_root, col)
    stick_uv = {k: (7, 8, 2, 8) for k in ("front", "back", "left", "right")}
    stick_uv["top"] = (7, 8, 2, 2)
    stick_uv["bottom"] = (7, 14, 2, 2)
    st = make_box_obj("RTStick", col, (0.085, 0.085, 0.28), [rt_stick], face_uvs=stick_uv, location=(0, 0, 0.14))
    st.parent = rt_root
    hd = make_box_obj("RTHead", col, (0.105, 0.105, 0.105), [rt_head_mat], location=(0, 0, 0.325))
    hd.parent = rt_root
    hd.visible_shadow = False

    rld = bpy.data.lights.new("RedstonePoint", "POINT")
    rld.color = (1.0, 0.14, 0.10)
    rld.energy = 0.0
    rld.shadow_soft_size = 0.06
    rt_light = link_obj(bpy.data.objects.new("RedstonePoint", rld), col)
    rt_light.location = (0.34, -0.26, 1.40)

    return {
        "col": col,
        "panel_em": panel_em,
        "glow_em": glow_em,
        "lamp_light": lamp_light,
        "bounce_light": bounce_light,
        "table_sword": table_sword,
        "table_obs": table_obs,
        "rt_objs": [st, hd],
        "rt_em": rt_em,
        "rt_light": rt_light,
    }


# ---------------------------------------------------------------------------
# Stage 2: Moonlit Snowy Taiga (exact image-2.png aesthetic!)
# ---------------------------------------------------------------------------
def build_snow_taiga(ml: MatLib):
    col = make_collection("TaigaStage")
    rng = random.Random(4207)

    snow_mat = ml.pbr("SnowMat", "snow.png", roughness=0.86, specular=0.14, bump_strength=0.05)
    snow_cap_mat = ml.pbr("SnowCapMat", "snow.png", roughness=0.80, specular=0.18, emission_color=(0.45, 0.68, 1.0), emission_strength=0.24)
    log_side = ml.pbr("SpruceLogSide", "log_spruce.png", roughness=0.92, specular=0.08, bump_strength=0.18)
    log_top = ml.pbr("SpruceLogTop", "log_spruce_top.png", roughness=0.92, specular=0.08)
    # Feathery alpha-cutout real Minecraft spruce leaves (pre-tinted #619961, readable deep forest-green!)
    leaf_mat = ml.pbr("SpruceLeaves", "leaves_spruce.png", roughness=0.90, specular=0.08, alpha_cutout=True, tint=(0.95, 1.08, 0.98), emission_use_tex=True, emission_color=(0.06, 0.14, 0.12), emission_strength=0.12)
    fern_mat = ml.pbr("FernMat", "fern.png", roughness=0.88, specular=0.08, alpha_cutout=True, tint=(0.95, 1.12, 1.08), emission_use_tex=True, emission_color=(0.24, 0.44, 0.56), emission_strength=0.32)
    grass_mat = ml.pbr("TallGrassMat", "tallgrass.png", roughness=0.88, specular=0.08, alpha_cutout=True, tint=(0.95, 1.12, 1.08), emission_use_tex=True, emission_color=(0.24, 0.44, 0.56), emission_strength=0.28)
    fern_t_mat = ml.pbr("DoubleFernTop", "double_plant_fern_top.png", roughness=0.88, specular=0.08, alpha_cutout=True, tint=(0.95, 1.12, 1.08), emission_use_tex=True, emission_color=(0.24, 0.44, 0.56), emission_strength=0.32)
    fern_b_mat = ml.pbr("DoubleFernBot", "double_plant_fern_bottom.png", roughness=0.88, specular=0.08, alpha_cutout=True, tint=(0.95, 1.12, 1.08), emission_use_tex=True, emission_color=(0.24, 0.44, 0.56), emission_strength=0.32)
    cobble_mat = ml.pbr("CobbleMat", "cobblestone.png", roughness=0.92, specular=0.10, bump_strength=0.22)
    snow_grass_side = ml.pbr("GrassSideSnowed", "grass_side_snowed.png", roughness=0.90, specular=0.08, bump_strength=0.14)
    planks_spruce = ml.pbr("TaigaSprucePlank", "planks_spruce.png", roughness=0.86, specular=0.10)

    # Clean flat icy snowfield ground (z = 0.0, wide endless expanse)
    gmesh = bpy.data.meshes.new("SnowGround")
    gmesh.materials.append(snow_mat)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    v0 = bm.verts.new((-44, -14, 0))
    v1 = bm.verts.new((44, -14, 0))
    v2 = bm.verts.new((44, 58, 0))
    v3 = bm.verts.new((-44, 58, 0))
    f = bm.faces.new((v0, v1, v2, v3))
    for l, c in zip(f.loops, [(0, 0), (88, 0), (88, 72), (0, 72)]):
        l[uv].uv = c
    bm.to_mesh(gmesh)
    bm.free()
    link_obj(bpy.data.objects.new("SnowGround", gmesh), col)

    # Subtle distant snow berm step (1 block high at y=24..56 so horizon reads like layered Minecraft taiga!)
    voxels: dict[tuple[int, int, int], str] = {}
    for x in range(-32, 33):
        by = 28 + int(round(math.sin(x * 0.22) * 2.5 + math.cos(x * 0.09) * 2.0))
        for y in range(by, 50):
            voxels[(x, y, 0)] = "snow_grass"

    # Elevated cobblestone + snow ridge for Shot 4 (tucked cleanly at far left x=-16..-10, y=14..21 — HIDDEN behind Shot 2 left spruce!)
    for x in range(-16, -9):
        for y in range(14, 22):
            voxels[(x, y, 0)] = "cobble"
            voxels[(x, y, 1)] = "snow_grass"
    # Carve dramatic front corner step on the ridge (facing +X, -Y)
    for x in range(-11, -9):
        for y in range(14, 16):
            voxels.pop((x, y, 1), None)

    def add_spruce(tx: int, ty: int, base_z: int, height: int):
        for dz in range(height - 1):
            voxels[(tx, ty, base_z + dz)] = "log"
        # Authentic vanilla Minecraft multi-tiered alternating spruce canopy!
        voxels[(tx, ty, base_z + height)] = "leaf"
        voxels[(tx, ty, base_z + height - 1)] = "leaf"
        for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
            voxels[(tx + dx, ty + dy, base_z + height - 1)] = "leaf"
        top_z = base_z + height - 2
        tier = 0
        while top_z >= base_z + 2:
            r = 2 if (tier % 2 == 1 and top_z < base_z + height - 3) else 1
            if tier >= 3 and tier % 2 == 1 and height >= 10:
                r = 3 if (top_z == base_z + 3) else 2
            for dx in range(-r, r + 1):
                for dy in range(-r, r + 1):
                    if abs(dx) == r and abs(dy) == r:
                        continue  # Classic vanilla diamond corner cutoff
                    if dx == 0 and dy == 0 and (tx, ty, top_z) in voxels:
                        continue
                    voxels[(tx + dx, ty + dy, top_z)] = "leaf"
            top_z -= 1
            tier += 1

    # Carefully choreographed spruce forest (keeps Shot 2 center-left snowfield sunlit by moon,
    # full square moon visible upper-right, Shot 4 ridge clearing 100% open, AND Shot 8 centered moon clear!)
    tree_specs = [
        # Heavy dramatic foreground-left framing overhang (exact image-2.png top-left spruce!)
        (-6, 5, 11), (-8, 8, 12), (-9, 11, 11),
        # Foreground-right framing edge (casts crisp diagonal shadow over Ayrux's lower-right snow!)
        (7, 7, 10), (10, 10, 12), (9, 14, 11),
        # Midground left & right flanking the open snowy clearing
        (-6, 13, 9), (-5, 18, 10), (-8, 18, 12), (-7, 23, 11),
        (7, 17, 10), (10, 20, 12), (11, 25, 13), (8, 25, 11),
        # Far-left backdrop behind ridge (hides void, lets Shot 4 look across ridge into misty pines)
        (-13, 24, 12), (-18, 21, 12), (-20, 16, 11), (-16, 27, 13), (-9, 24, 12),
        # Center-back staggered lower/mid spires (wide open V-window for BOTH Shot 2 & Shot 8 moons!)
        (-4, 25, 9), (4, 26, 9), (-1, 29, 8), (2, 31, 8),
        (-7, 30, 12), (6, 30, 10), (-11, 30, 13), (12, 30, 13),
        (-3, 35, 12), (3, 35, 11), (-8, 36, 14), (8, 36, 13),
        (0, 39, 10), (-14, 34, 14), (14, 33, 14), (15, 22, 13),
        (-16, 10, 11), (13, 12, 12), (5, 38, 13), (-5, 38, 13),
    ]
    for tx, ty, h in tree_specs:
        bz = 1 if voxels.get((tx, ty, 0)) == "snow_grass" else 0
        add_spruce(tx, ty, bz, h)

    # Clear wide diagonal sightline window around Shot 4 camera (-5.0, 8.6) -> lantern (-8.9, 13.4) -> ridge (-11.2, 15.6)
    for k in list(voxels.keys()):
        x, y, z = k
        if -12 <= x <= -3 and 6 <= y <= 14 and z >= 1:
            if not (x <= -5 and y <= 6):
                voxels.pop(k, None)

    # Build face-culled solid voxel mesh + separate alpha-cutout leaf mesh + thin 1/8-block snow caps!
    solid_mats = [log_side, log_top, cobble_mat, snow_grass_side, snow_mat]
    bm_solid = bmesh.new()
    uv_s = bm_solid.loops.layers.uv.new("UVMap")
    bm_leaf = bmesh.new()
    uv_l = bm_leaf.loops.layers.uv.new("UVMap")
    bm_cap = bmesh.new()
    uv_c = bm_cap.loops.layers.uv.new("UVMap")

    def is_opaque_block(x, y, z):
        b = voxels.get((x, y, z))
        return b in ("log", "cobble", "snow_grass")

    full_uv = (0.0, 0.0, 16.0, 16.0)
    dirs = [
        ("front", (0, -1, 0), [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)]),
        ("back", (0, 1, 0), [(1, 1, 0), (0, 1, 0), (0, 1, 1), (1, 1, 1)]),
        ("left", (1, 0, 0), [(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)]),
        ("right", (-1, 0, 0), [(0, 1, 0), (0, 0, 0), (0, 0, 1), (0, 1, 1)]),
        ("top", (0, 0, 1), [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)]),
        ("bottom", (0, 0, -1), [(0, 1, 0), (1, 1, 0), (1, 0, 0), (0, 0, 0)]),
    ]
    quad_uv = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]

    for (x, y, z), btype in voxels.items():
        if btype == "leaf":
            # Render all exposed leaf faces (cull only against opaque blocks or neighboring leaves to keep render fast!)
            for _, (dx, dy, dz), corners in dirs:
                nb = voxels.get((x + dx, y + dy, z + dz))
                if nb in ("log", "cobble", "snow_grass"):
                    continue
                if nb == "leaf":
                    continue  # Fast & ultra-clean in Cycles; outer leaf shell still shows crisp alpha holes!
                vs = [bm_leaf.verts.new((x + cx, y + cy, z + cz)) for (cx, cy, cz) in corners]
                f = bm_leaf.faces.new(vs)
                for l, uvp in zip(f.loops, quad_uv):
                    l[uv_l].uv = uvp
            # Authentic 1/8-block snow cap on exposed top of spruce leaf tiers (exact image-2.png!)
            if (x, y, z + 1) not in voxels and rng.random() < 0.72:
                add_uv_box_bm(
                    bm_cap, uv_c, (x + 0.5, y + 0.5, z + 1.0625), (1.0, 1.0, 0.125),
                    {
                        "top": full_uv, "bottom": full_uv,
                        "front": (0, 0, 16, 2), "back": (0, 0, 16, 2),
                        "left": (0, 0, 16, 2), "right": (0, 0, 16, 2),
                    },
                )
        else:
            for dname, (dx, dy, dz), corners in dirs:
                if is_opaque_block(x + dx, y + dy, z + dz):
                    continue
                if dname == "bottom" and z == 0:
                    continue
                vs = [bm_solid.verts.new((x + cx, y + cy, z + cz)) for (cx, cy, cz) in corners]
                f = bm_solid.faces.new(vs)
                if btype == "log":
                    f.material_index = 1 if dname in ("top", "bottom") else 0
                elif btype == "cobble":
                    f.material_index = 2
                elif btype == "snow_grass":
                    f.material_index = 4 if dname == "top" else 3
                for l, uvp in zip(f.loops, quad_uv):
                    l[uv_s].uv = uvp

    def finish_bm(bm_in, name, mats):
        m = bpy.data.meshes.new(name)
        for mt in mats:
            m.materials.append(mt)
        bm_in.to_mesh(m)
        bm_in.free()
        set_flat(m)
        return link_obj(bpy.data.objects.new(name, m), col)

    finish_bm(bm_solid, "TaigaSolid", solid_mats)
    leaves_obj = finish_bm(bm_leaf, "TaigaLeaves", [leaf_mat])
    # Leaves cast crisp feathery alpha shadows!
    finish_bm(bm_cap, "TaigaSnowCaps", [snow_cap_mat])

    # Crossed alpha-cutout real Minecraft ferns & tallgrass (bottom-left foreground like image-2.png!)
    bm_plants = bmesh.new()
    uv_p = bm_plants.loops.layers.uv.new("UVMap")
    plant_mats = [fern_mat, grass_mat, fern_t_mat, fern_b_mat]

    def add_cross(px, py, pz, mat_idx, h=0.92, w=0.88):
        for ang in (math.pi * 0.25, -math.pi * 0.25):
            dx, dy = math.cos(ang) * w * 0.5, math.sin(ang) * w * 0.5
            vs = [
                bm_plants.verts.new((px - dx, py - dy, pz)),
                bm_plants.verts.new((px + dx, py + dy, pz)),
                bm_plants.verts.new((px + dx, py + dy, pz + h)),
                bm_plants.verts.new((px - dx, py - dy, pz + h)),
            ]
            f = bm_plants.faces.new(vs)
            f.material_index = mat_idx
            for l, uvp in zip(f.loops, quad_uv):
                l[uv_p].uv = uvp

    for px, py, kind in [
        (-4.3, 3.8, "double"), (-3.6, 4.1, "fern"), (-3.1, 3.6, "grass"),
        (-2.5, 4.4, "fern"), (-2.1, 4.0, "grass"), (-4.0, 5.2, "fern"),
        (1.6, 11.5, "fern"), (2.8, 12.2, "grass"), (-2.2, 13.5, "fern"),
        (-7.4, 12.2, "fern"), (-6.8, 13.5, "grass"),
    ]:
        if kind == "double":
            add_cross(px, py, 0.0, 3, h=0.95)
            add_cross(px, py, 0.95, 2, h=0.95)
        elif kind == "fern":
            add_cross(px, py, 0.0, 0, h=0.88)
        else:
            add_cross(px, py, 0.0, 1, h=0.82)
    plants_obj = finish_bm(bm_plants, "TaigaPlants", plant_mats)
    plants_obj.visible_shadow = False

    # Blazing real 8x8 cratered Minecraft full moon quad (pass_index = 7 for ID-masked SunBeams god-rays!)
    moon_mat, moon_em, _ = ml.emission("MoonMat", color=(1.0, 1.0, 1.0), strength=14.0, filename="moon_exact.png")
    mm = bpy.data.meshes.new("MoonQuad")
    mm.materials.append(moon_mat)
    bm_m = bmesh.new()
    uv_m = bm_m.loops.layers.uv.new("UVMap")
    s = 4.6
    vs = [bm_m.verts.new((-s, -s, 0)), bm_m.verts.new((s, -s, 0)), bm_m.verts.new((s, s, 0)), bm_m.verts.new((-s, s, 0))]
    fm = bm_m.faces.new(vs)
    for l, uvp in zip(fm.loops, quad_uv):
        l[uv_m].uv = uvp
    bm_m.to_mesh(mm)
    bm_m.free()
    moon_obj = link_obj(bpy.data.objects.new("MoonQuad", mm), col)
    moon_obj.pass_index = 7
    moon_obj.visible_shadow = False
    moon_obj.visible_diffuse = False
    moon_obj.visible_glossy = False

    # Soft subtle moonlit volumetric haze card / snow ridge lantern (Shot 4)
    # Exact-UV vanilla 3D Minecraft Lantern hanging from chain on spruce post at (-9.0, 13.4, 0)
    lant_post_root = link_obj(bpy.data.objects.new("LanternPostRoot", None), col)
    lant_post_root.location = (-8.95, 13.45, 0.0)
    post_uv = {k: (6, 0, 4, 16) for k in ("front", "back", "left", "right")}
    post_uv["top"] = (6, 6, 4, 4)
    post_uv["bottom"] = (6, 6, 4, 4)
    lp1 = make_box_obj("LanternPostV", col, (0.22, 0.22, 3.05), [planks_spruce], face_uvs=post_uv, location=(0, 0, 1.525))
    lp1.parent = lant_post_root
    lp2 = make_box_obj("LanternPostArm", col, (0.20, 0.72, 0.20), [planks_spruce], face_uvs=post_uv, location=(0, 0.28, 2.95))
    lp2.parent = lant_post_root

    lant_swing = link_obj(bpy.data.objects.new("LanternSwing", None), col)
    lant_swing.parent = lant_post_root
    lant_swing.location = (0.0, 0.56, 2.86)
    lant_swing.rotation_mode = "XYZ"

    chain_mat = ml.pbr("ChainMat", "chain1.png", roughness=0.45, metallic=0.75, alpha_cutout=True)
    bm_ch = bmesh.new()
    uv_ch = bm_ch.loops.layers.uv.new("UVMap")
    for ang in (math.pi * 0.25, -math.pi * 0.25):
        dx, dy = math.cos(ang) * 0.09, math.sin(ang) * 0.09
        vs = [bm_ch.verts.new((-dx, -dy, -0.44)), bm_ch.verts.new((dx, dy, -0.44)), bm_ch.verts.new((dx, dy, 0.0)), bm_ch.verts.new((-dx, -dy, 0.0))]
        fc = bm_ch.faces.new(vs)
        for l, uvp in zip(fc.loops, [(0 / 16, 0), (3 / 16, 0), (3 / 16, 1), (0 / 16, 1)]):
            l[uv_ch].uv = uvp
    ch_obj = finish_bm(bm_ch, "LanternChain", [chain_mat])
    ch_obj.parent = lant_swing

    # Lantern body mapped to real Mojang lantern.png (16x16 frame 0):
    # sides: (0, 2, 6, 7), top/bot: (0, 9, 6, 6), cap: (1, 0, 4, 2)
    lant_mat = ml.pbr("LanternMat", "lantern.png", roughness=0.42, metallic=0.65, emission_use_tex=True, emission_color=(1.0, 0.76, 0.36), emission_strength=3.8)
    l_body_uv = {
        "front": (0, 2, 6, 7), "back": (0, 2, 6, 7), "left": (0, 2, 6, 7), "right": (0, 2, 6, 7),
        "top": (0, 9, 6, 6), "bottom": (0, 9, 6, 6),
    }
    lb = make_box_obj("LanternBody", col, (0.375, 0.375, 0.4375), [lant_mat], face_uvs=l_body_uv, location=(0, 0, -0.68))
    lb.parent = lant_swing
    lb.visible_shadow = False
    l_cap_uv = {k: (1, 0, 4, 2) for k in ("front", "back", "left", "right")}
    l_cap_uv["top"] = (1, 9, 4, 4)
    l_cap_uv["bottom"] = (1, 9, 4, 4)
    lc = make_box_obj("LanternCap", col, (0.25, 0.25, 0.125), [lant_mat], face_uvs=l_cap_uv, location=(0, 0, -0.44))
    lc.parent = lant_swing

    lld = bpy.data.lights.new("LanternLight", "POINT")
    lld.color = (1.0, 0.60, 0.20)
    lld.energy = 0.0
    lld.shadow_soft_size = 0.14
    lant_light = link_obj(bpy.data.objects.new("LanternLight", lld), col)
    lant_light.parent = lant_swing
    lant_light.location = (0, 0, -0.68)

    lantern_objs = [lp1, lp2, ch_obj, lb, lc]

    # Shot 5: 12-tile glowing real redstone_dust_line.png trail + 24 tumbling snow burst cubes
    rs_tiles = []
    for i in range(12):
        rmat, rem, ram = ml.emission(f"RedstoneTile_{i}", color=(1.0, 0.05, 0.04), strength=0.0, filename="redstone_dust_line.png", alpha_blend=True)
        tm = bpy.data.meshes.new(f"RSTileMesh_{i}")
        tm.materials.append(rmat)
        bmt = bmesh.new()
        uvt = bmt.loops.layers.uv.new("UVMap")
        vs = [bmt.verts.new((-0.5, -0.5, 0)), bmt.verts.new((0.5, -0.5, 0)), bmt.verts.new((0.5, 0.5, 0)), bmt.verts.new((-0.5, 0.5, 0))]
        ft = bmt.faces.new(vs)
        # Rotate UV 90 deg so horizontal line runs along +Y!
        for l, uvp in zip(ft.loops, [(0, 1), (0, 0), (1, 0), (1, 1)]):
            l[uvt].uv = uvp
        bmt.to_mesh(tm)
        bmt.free()
        to = link_obj(bpy.data.objects.new(f"RSTile_{i}", tm), col)
        to.location = (0.0, 3.0 + i * 0.96, 0.014)
        to.visible_shadow = False
        to.hide_render = True
        rs_tiles.append((to, rem, ram))

    rs_ld = bpy.data.lights.new("RedstoneTrailLight", "POINT")
    rs_ld.color = (1.0, 0.07, 0.05)
    rs_ld.energy = 0.0
    rs_ld.shadow_soft_size = 0.18
    rs_light = link_obj(bpy.data.objects.new("RedstoneTrailLight", rs_ld), col)

    snow_burst = []
    burst_mat = ml.pbr("SnowBurstMat", "snow.png", roughness=0.8, emission_color=(0.72, 0.86, 1.0), emission_strength=0.45)
    for i in range(24):
        ang = rng.uniform(0, math.tau)
        spd = rng.uniform(0.55, 1.65)
        vz = rng.uniform(1.3, 2.7)
        sz = rng.uniform(0.045, 0.085)
        bo = make_box_obj(f"SnowCube_{i}", col, (sz, sz, sz), [burst_mat])
        bo.visible_shadow = False
        bo.hide_render = True
        snow_burst.append((bo, math.cos(ang) * spd, math.sin(ang) * spd, vz, rng.uniform(4, 10)))

    # Drifting ambient snowflakes (28 crisp tiny quads)
    flake_mat, _, _ = ml.emission("SnowFlake", color=(0.86, 0.94, 1.0), strength=1.2)
    flakes = []
    for i in range(28):
        fx = rng.uniform(-7.0, 7.0)
        fy = rng.uniform(1.5, 16.0)
        fz = rng.uniform(0.3, 5.2)
        fo = make_box_obj(f"Flake_{i}", col, (0.032, 0.032, 0.032), [flake_mat], location=(fx, fy, fz))
        fo.visible_shadow = False
        flakes.append((fo, fx, fy, fz, rng.uniform(0.4, 0.9), rng.uniform(0, math.tau)))

    # Moonlight SUN (casts crisp-yet-soft diagonal spruce shadows onto the snowfield!)
    mld = bpy.data.lights.new("MoonSun", "SUN")
    mld.color = (0.52, 0.76, 1.0)
    mld.energy = 3.8
    mld.angle = math.radians(3.4)
    moon_sun = link_obj(bpy.data.objects.new("MoonSun", mld), col)

    # Gentle cool-navy front shadow fill (keeps snow shadows rich deep royal-navy, never dead crushed black,
    # and illuminates Ayrux's Observer face softly in Shot 2!)
    fld = bpy.data.lights.new("TaigaFill", "SUN")
    fld.color = (0.18, 0.36, 0.72)
    fld.energy = 0.28
    fld.use_shadow = False
    fill_sun = link_obj(bpy.data.objects.new("TaigaFill", fld), col)
    fill_sun.location = (0, -5, 4)
    point_at(fill_sun, Vector((0, 6, 0)))

    # Shot 8: Chunky frosted-silver 3D voxel "AYRUX" title + obsidian extrusion + crimson rim bevel + tagline!
    title_root, tagline_alpha = build_title_ayrux(col, ml)
    title_root.hide_render = True
    for ch in title_root.children_recursive:
        ch.hide_render = True

    return {
        "col": col,
        "moon_obj": moon_obj,
        "moon_em": moon_em,
        "moon_sun": moon_sun,
        "fill_sun": fill_sun,
        "lantern_objs": lantern_objs,
        "lant_swing": lant_swing,
        "lant_light": lant_light,
        "rs_tiles": rs_tiles,
        "rs_light": rs_light,
        "snow_burst": snow_burst,
        "flakes": flakes,
        "title_root": title_root,
        "tagline_alpha": tagline_alpha,
        "leaves_obj": leaves_obj,
    }


def build_title_ayrux(col: bpy.types.Collection, ml: MatLib):
    glyphs = {
        "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
        "Y": ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
        "R": ["####.", "#...#", "#...#", "####.", "#..#.", "#...#", "#...#"],
        "U": ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
        "X": ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
    }
    root = link_obj(bpy.data.objects.new("TitleRoot", None), col)

    # Frosted icy-silver front face using subtle real iron_block.png texture (Closest filter!)
    front_mat = ml.pbr(
        "TitleFront", "iron_block.png", roughness=0.34, metallic=0.22, specular=0.45,
        tint=(0.88, 0.94, 1.0), emission_color=(0.76, 0.88, 1.0), emission_strength=0.95,
    )
    bevel_mat = ml.pbr(
        "TitleBevel", color=(0.56, 0.08, 0.24, 1.0), roughness=0.38, metallic=0.35,
        emission_color=(0.88, 0.12, 0.34), emission_strength=0.55,
    )
    back_mat = ml.pbr("TitleBack", "obsidian.png", roughness=0.58, specular=0.25, tint=(0.35, 0.38, 0.55))

    word = "AYRUX"
    cell = 0.22
    gap = 0.26
    total_w = len(word) * 5 * cell + (len(word) - 1) * gap
    total_h = 7 * cell
    ox0 = -total_w * 0.5
    oz0 = total_h * 0.5

    bm_f = bmesh.new(); uv_f = bm_f.loops.layers.uv.new("UVMap")
    bm_b = bmesh.new(); uv_b = bm_b.loops.layers.uv.new("UVMap")
    bm_d = bmesh.new(); uv_d = bm_d.loops.layers.uv.new("UVMap")

    for li, ch in enumerate(word):
        g = glyphs[ch]
        lx = ox0 + li * (5 * cell + gap)
        for r in range(7):
            for c in range(5):
                if g[r][c] != "#":
                    continue
                cx = lx + (c + 0.5) * cell
                cz = oz0 - (r + 0.5) * cell
                u0, v0 = (c * 3) % 13, (r * 2) % 13
                fuv = {k: (u0, v0, 3.0, 3.0) for k in ("front", "back", "left", "right", "top", "bottom")}
                # Flush overlapping front slab (1.01 so zero internal pink seam lines!)
                add_uv_box_bm(bm_f, uv_f, (cx, -0.04, cz), (cell * 1.015, 0.08, cell * 1.015), fuv)
                # Subtle outer crimson rim bevel sitting right behind the front slab
                add_uv_box_bm(bm_b, uv_b, (cx, 0.03, cz), (cell * 1.12, 0.09, cell * 1.12), fuv)
                # Deep obsidian extrusion back
                add_uv_box_bm(bm_d, uv_d, (cx, 0.24, cz), (cell * 1.06, 0.36, cell * 1.06), fuv)

    for bmx, nm, mt in [(bm_f, "TitleFrontMesh", front_mat), (bm_b, "TitleBevelMesh", bevel_mat), (bm_d, "TitleBackMesh", back_mat)]:
        bmesh.ops.remove_doubles(bmx, verts=bmx.verts, dist=1e-4)
        mesh = bpy.data.meshes.new(nm)
        mesh.materials.append(mt)
        bmx.to_mesh(mesh)
        bmx.free()
        set_flat(mesh)
        o = link_obj(bpy.data.objects.new(nm, mesh), col)
        o.parent = root
        o.visible_shadow = False

    # Crisp tracked tagline plane right underneath AYRUX
    tmat, _, t_alpha = ml.emission("TaglineMat", color=(1.0, 1.0, 1.0), strength=1.35, filename="tagline.png", alpha_blend=True)
    # Use Linear interpolation on the smooth high-res 1600x140 tagline font!
    for n in tmat.node_tree.nodes:
        if n.type == "TEX_IMAGE":
            n.interpolation = "Linear"
    tm = bpy.data.meshes.new("TaglineMesh")
    tm.materials.append(tmat)
    bmt = bmesh.new()
    uvt = bmt.loops.layers.uv.new("UVMap")
    tw, th = 2.75, 0.24
    vs = [bmt.verts.new((-tw, 0, -th)), bmt.verts.new((tw, 0, -th)), bmt.verts.new((tw, 0, th)), bmt.verts.new((-tw, 0, th))]
    ft = bmt.faces.new(vs)
    for l, uvp in zip(ft.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        l[uvt].uv = uvp
    bmt.to_mesh(tm)
    bmt.free()
    to = link_obj(bpy.data.objects.new("TaglinePlane", tm), col)
    to.parent = root
    to.location = (0.0, -0.06, -total_h * 0.5 - 0.34)
    to.visible_shadow = False

    return root, t_alpha


# ---------------------------------------------------------------------------
# World shader & Blender 4.5 Compositor (Mist + ID-masked SunBeams + Fog Glow + Fade)
# ---------------------------------------------------------------------------
def build_world():
    w = bpy.data.worlds.new("MidnightWorld")
    bpy.context.scene.world = w
    # Critical Cycles speedup: disable 2048x1024 per-frame world MIS importance map (saves ~4.0s/frame!)
    # Lighting is driven directly by MoonSun, TaigaFill, LanternLight, and RoomLampLight.
    w.cycles.sampling_method = "NONE"
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Taiga sky mode factor (0 = pure dark sepia/black room or blackout, 1 = moonlit taiga sky)
    mode_val = nt.nodes.new("ShaderNodeValue")
    mode_val.outputs[0].default_value = 1.0

    moon_dir_node = nt.nodes.new("ShaderNodeCombineXYZ")
    moon_dir_node.inputs[0].default_value = 0.28
    moon_dir_node.inputs[1].default_value = 0.88
    moon_dir_node.inputs[2].default_value = 0.38

    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])

    # Vertical gradient: horizon (-0.02..0.22) deep midnight royal-blue -> pitch-black zenith (exact image-2.png!)
    mr_h = nt.nodes.new("ShaderNodeMapRange")
    mr_h.clamp = True
    mr_h.inputs["From Min"].default_value = -0.02
    mr_h.inputs["From Max"].default_value = 0.26
    nt.links.new(sep.outputs["Z"], mr_h.inputs["Value"])

    mix_sky = nt.nodes.new("ShaderNodeMix")
    mix_sky.data_type = "RGBA"
    mix_sky.inputs[6].default_value = (0.010, 0.032, 0.115, 1.0)  # deep royal-navy horizon
    mix_sky.inputs[7].default_value = (0.000, 0.0008, 0.004, 1.0)  # pitch-black midnight zenith
    nt.links.new(mr_h.outputs["Result"], mix_sky.inputs["Factor"])

    # Localized electric royal-blue glow strictly hugging the square full moon!
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    norm_g = nt.nodes.new("ShaderNodeVectorMath")
    norm_g.operation = "NORMALIZE"
    norm_m = nt.nodes.new("ShaderNodeVectorMath")
    norm_m.operation = "NORMALIZE"
    nt.links.new(tc.outputs["Generated"], norm_g.inputs[0])
    nt.links.new(moon_dir_node.outputs["Vector"], norm_m.inputs[0])
    nt.links.new(norm_g.outputs["Vector"], dot.inputs[0])
    nt.links.new(norm_m.outputs["Vector"], dot.inputs[1])

    mx0 = nt.nodes.new("ShaderNodeMath")
    mx0.operation = "MAXIMUM"
    mx0.inputs[1].default_value = 0.0
    nt.links.new(dot.outputs["Value"], mx0.inputs[0])

    # Broad localized royal-blue halo (pow 11) + tight intense moon core halo (pow 55)
    p1 = nt.nodes.new("ShaderNodeMath"); p1.operation = "POWER"; p1.inputs[1].default_value = 11.0
    nt.links.new(mx0.outputs["Value"], p1.inputs[0])
    p2 = nt.nodes.new("ShaderNodeMath"); p2.operation = "POWER"; p2.inputs[1].default_value = 55.0
    nt.links.new(mx0.outputs["Value"], p2.inputs[0])

    add1 = nt.nodes.new("ShaderNodeMix"); add1.data_type = "RGBA"; add1.blend_type = "ADD"
    add1.inputs[7].default_value = (0.045, 0.165, 0.58, 1.0)
    nt.links.new(p1.outputs["Value"], add1.inputs["Factor"])
    nt.links.new(mix_sky.outputs[2], add1.inputs[6])

    add2 = nt.nodes.new("ShaderNodeMix"); add2.data_type = "RGBA"; add2.blend_type = "ADD"
    add2.inputs[7].default_value = (0.16, 0.40, 1.0, 1.0)
    nt.links.new(p2.outputs["Value"], add2.inputs["Factor"])
    nt.links.new(add1.outputs[2], add2.inputs[6])

    # Tiny crisp stars gated above horizon (z > 0.16)
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 185.0
    nt.links.new(norm_g.outputs["Vector"], vor.inputs["Vector"])
    st_mr = nt.nodes.new("ShaderNodeMapRange"); st_mr.clamp = True
    st_mr.inputs["From Min"].default_value = 0.055
    st_mr.inputs["From Max"].default_value = 0.0
    nt.links.new(vor.outputs["Distance"], st_mr.inputs["Value"])
    st_gate = nt.nodes.new("ShaderNodeMapRange"); st_gate.clamp = True
    st_gate.inputs["From Min"].default_value = 0.14
    st_gate.inputs["From Max"].default_value = 0.28
    nt.links.new(sep.outputs["Z"], st_gate.inputs["Value"])
    st_mul = nt.nodes.new("ShaderNodeMath"); st_mul.operation = "MULTIPLY"
    nt.links.new(st_mr.outputs["Result"], st_mul.inputs[0])
    nt.links.new(st_gate.outputs["Result"], st_mul.inputs[1])

    add_st = nt.nodes.new("ShaderNodeMix"); add_st.data_type = "RGBA"; add_st.blend_type = "ADD"
    add_st.inputs[7].default_value = (0.70, 0.82, 1.0, 1.0)
    nt.links.new(st_mul.outputs["Value"], add_st.inputs["Factor"])
    nt.links.new(add2.outputs[2], add_st.inputs[6])

    # Blend between pitch black (room/blackout) and taiga sky
    mix_mode = nt.nodes.new("ShaderNodeMix"); mix_mode.data_type = "RGBA"
    mix_mode.inputs[6].default_value = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(mode_val.outputs[0], mix_mode.inputs["Factor"])
    nt.links.new(add_st.outputs[2], mix_mode.inputs[7])
    nt.links.new(mix_mode.outputs[2], bg.inputs["Color"])

    # Mist pass settings (controls layered royal-blue forest depth!)
    w.mist_settings.use_mist = True
    w.mist_settings.start = 8.0
    w.mist_settings.depth = 38.0
    w.mist_settings.falloff = "QUADRATIC"

    return mode_val, moon_dir_node


def build_compositor(ml: MatLib):
    scene = bpy.context.scene
    scene.use_nodes = True
    vl = scene.view_layers[0]
    vl.use_pass_mist = True
    vl.use_pass_environment = True
    vl.use_pass_emit = True
    vl.use_pass_object_index = True

    nt = scene.node_tree
    nt.nodes.clear()

    rl = nt.nodes.new("CompositorNodeRLayers")
    comp = nt.nodes.new("CompositorNodeComposite")

    # 1. Layer deep royal-blue mist strictly onto foreground/trees (NOT sky, since film_transparent=True!)
    mist_strength = nt.nodes.new("CompositorNodeValue")
    mist_strength.outputs[0].default_value = 0.0

    mist_mr = nt.nodes.new("CompositorNodeMapRange")
    mist_mr.use_clamp = True
    mist_mr.inputs["From Min"].default_value = 0.0
    mist_mr.inputs["From Max"].default_value = 0.88
    mist_mr.inputs["To Min"].default_value = 0.0
    mist_mr.inputs["To Max"].default_value = 1.0
    nt.links.new(rl.outputs["Mist"], mist_mr.inputs["Value"])

    mist_mul = nt.nodes.new("CompositorNodeMath")
    mist_mul.operation = "MULTIPLY"
    nt.links.new(mist_mr.outputs["Value"], mist_mul.inputs[0])
    nt.links.new(mist_strength.outputs[0], mist_mul.inputs[1])

    # Avoid fogging the moon quad itself (IDMask 7 -> 0 mist on moon!)
    id_moon = nt.nodes.new("CompositorNodeIDMask")
    id_moon.index = 7
    id_moon.use_antialiasing = False
    nt.links.new(rl.outputs["IndexOB"], id_moon.inputs["ID value"])

    inv_moon = nt.nodes.new("CompositorNodeMath")
    inv_moon.operation = "SUBTRACT"
    inv_moon.inputs[0].default_value = 1.0
    nt.links.new(id_moon.outputs["Alpha"], inv_moon.inputs[1])

    mist_fac = nt.nodes.new("CompositorNodeMath")
    mist_fac.operation = "MULTIPLY"
    nt.links.new(mist_mul.outputs["Value"], mist_fac.inputs[0])
    nt.links.new(inv_moon.outputs["Value"], mist_fac.inputs[1])

    mist_mix = nt.nodes.new("CompositorNodeMixRGB")
    mist_mix.blend_type = "MIX"
    mist_mix.inputs[2].default_value = (0.022, 0.072, 0.24, 1.0)  # deep rich midnight royal-blue fog!
    nt.links.new(mist_fac.outputs["Value"], mist_mix.inputs["Fac"])
    nt.links.new(rl.outputs["Image"], mist_mix.inputs[1])

    # 2. Composite fogged foreground over pure pitch-black + royal-blue-halo World Environment pass
    ao = nt.nodes.new("CompositorNodeAlphaOver")
    ao.premul = 0.0
    nt.links.new(rl.outputs["Env"], ao.inputs[1])
    # Re-attach original Alpha so foreground stays crisp
    sa = nt.nodes.new("CompositorNodeSetAlpha")
    sa.mode = "REPLACE_ALPHA"
    nt.links.new(mist_mix.outputs["Image"], sa.inputs["Image"])
    nt.links.new(rl.outputs["Alpha"], sa.inputs["Alpha"])
    nt.links.new(sa.outputs["Image"], ao.inputs[2])

    # 3. FAST downscaled ID-masked occlusion volumetric SunBeams strictly from the real visible moon pixels!
    moon_only = nt.nodes.new("CompositorNodeMixRGB")
    moon_only.blend_type = "MULTIPLY"
    moon_only.inputs["Fac"].default_value = 1.0
    nt.links.new(rl.outputs["Emit"], moon_only.inputs[1])
    nt.links.new(id_moon.outputs["Alpha"], moon_only.inputs[2])

    sc_dn = nt.nodes.new("CompositorNodeScale")
    sc_dn.space = "RELATIVE"
    sc_dn.inputs["X"].default_value = 0.25
    sc_dn.inputs["Y"].default_value = 0.25
    nt.links.new(moon_only.outputs["Image"], sc_dn.inputs["Image"])

    sunbeams = nt.nodes.new("CompositorNodeSunBeams")
    sunbeams.inputs["Source"].default_value = (0.72, 0.86)
    sunbeams.inputs["Length"].default_value = 0.56
    nt.links.new(sc_dn.outputs["Image"], sunbeams.inputs["Image"])

    sc_up = nt.nodes.new("CompositorNodeScale")
    sc_up.space = "RENDER_SIZE"
    sc_up.frame_method = "STRETCH"
    nt.links.new(sunbeams.outputs["Image"], sc_up.inputs["Image"])

    # Gentle tint of god-rays to rich electric royal-blue (exact image-2.png!)
    beam_tint = nt.nodes.new("CompositorNodeMixRGB")
    beam_tint.blend_type = "MULTIPLY"
    beam_tint.inputs["Fac"].default_value = 1.0
    beam_tint.inputs[2].default_value = (0.055, 0.165, 0.52, 1.0)
    nt.links.new(sc_up.outputs["Image"], beam_tint.inputs[1])

    beam_strength = nt.nodes.new("CompositorNodeValue")
    beam_strength.outputs[0].default_value = 0.0

    beam_add = nt.nodes.new("CompositorNodeMixRGB")
    beam_add.blend_type = "ADD"
    nt.links.new(beam_strength.outputs[0], beam_add.inputs["Fac"])
    nt.links.new(ao.outputs["Image"], beam_add.inputs[1])
    nt.links.new(beam_tint.outputs["Image"], beam_add.inputs[2])

    # 4. Soft optical Fog Glow bloom (MEDIUM quality = 3x faster & silky smooth!)
    glare = nt.nodes.new("CompositorNodeGlare")
    glare.glare_type = "FOG_GLOW"
    glare.quality = "MEDIUM"
    glare.inputs["Threshold"].default_value = 1.25
    glare.inputs["Smoothness"].default_value = 0.35
    glare.inputs["Strength"].default_value = 0.52
    glare.inputs["Size"].default_value = 0.72
    nt.links.new(beam_add.outputs["Image"], glare.inputs["Image"])

    # 5. Instant zero-blur pre-baked smooth radial cinema vignette (no EllipseMask oval, 100x faster!)
    vig_img = nt.nodes.new("CompositorNodeImage")
    vig_img.image = ml.img("vignette.png", colorspace="Non-Color")
    vig_sc = nt.nodes.new("CompositorNodeScale")
    vig_sc.space = "RENDER_SIZE"
    vig_sc.frame_method = "STRETCH"
    nt.links.new(vig_img.outputs["Image"], vig_sc.inputs["Image"])

    vig_strength = nt.nodes.new("CompositorNodeValue")
    vig_strength.outputs[0].default_value = 0.45

    vig_mix = nt.nodes.new("CompositorNodeMixRGB")
    vig_mix.blend_type = "MULTIPLY"
    nt.links.new(vig_strength.outputs[0], vig_mix.inputs["Fac"])
    nt.links.new(glare.outputs["Image"], vig_mix.inputs[1])
    nt.links.new(vig_sc.outputs["Image"], vig_mix.inputs[2])

    # 6. Global fade-to-black / subtle drop flash
    flash_strength = nt.nodes.new("CompositorNodeValue")
    flash_strength.outputs[0].default_value = 0.0
    flash_add = nt.nodes.new("CompositorNodeMixRGB")
    flash_add.blend_type = "ADD"
    flash_add.inputs[2].default_value = (0.72, 0.86, 1.0, 1.0)
    nt.links.new(flash_strength.outputs[0], flash_add.inputs["Fac"])
    nt.links.new(vig_mix.outputs["Image"], flash_add.inputs[1])

    fade_val = nt.nodes.new("CompositorNodeValue")
    fade_val.outputs[0].default_value = 1.0
    fade_mix = nt.nodes.new("CompositorNodeMixRGB")
    fade_mix.blend_type = "MULTIPLY"
    fade_mix.inputs["Fac"].default_value = 1.0
    nt.links.new(flash_add.outputs["Image"], fade_mix.inputs[1])
    nt.links.new(fade_val.outputs[0], fade_mix.inputs[2])

    nt.links.new(fade_mix.outputs["Image"], comp.inputs["Image"])

    return {
        "mist_strength": mist_strength,
        "sunbeams": sunbeams,
        "beam_strength": beam_strength,
        "beam_tint": beam_tint,
        "glare": glare,
        "vig_strength": vig_strength,
        "flash_strength": flash_strength,
        "fade_val": fade_val,
    }


# ---------------------------------------------------------------------------
# Timeline evaluator (8 shots, 0.00..15.00s, synced to orchestralSynth.ts!)
# ---------------------------------------------------------------------------
def set_moon(taiga, cam, moon_dir_node, comp, az: float, el: float, glow: float, beam_str: float, sun_el: float | None = None):
    """Place the real square full moon far away along (az, el) and anchor SunBeams on its screen UV."""
    dx = math.sin(az) * math.cos(el)
    dy = math.cos(az) * math.cos(el)
    dz = math.sin(el)
    md = Vector((dx, dy, dz)).normalized()
    moon_dir_node.inputs[0].default_value = md.x
    moon_dir_node.inputs[1].default_value = md.y
    moon_dir_node.inputs[2].default_value = md.z

    moon_pos = cam.location + md * 58.0
    taiga["moon_obj"].location = moon_pos
    point_at(taiga["moon_obj"], cam.location)
    taiga["moon_em"].inputs["Strength"].default_value = 14.5 * glow

    # Moonlight SUN arrives from slightly higher elevation (so it clears the distant treetops & illuminates the flat snowfield!)
    sel = sun_el if sun_el is not None else el
    sd = Vector((math.sin(az) * math.cos(sel), math.cos(az) * math.cos(sel), math.sin(sel))).normalized()
    taiga["moon_sun"].location = sd * 20.0
    point_at(taiga["moon_sun"], Vector((0.0, 0.0, 0.0)))

    bpy.context.view_layer.update()
    co_2d = world_to_camera_view(bpy.context.scene, cam, moon_pos)
    if co_2d.z > 0.0 and -0.4 <= co_2d.x <= 1.4 and -0.4 <= co_2d.y <= 1.4:
        comp["sunbeams"].inputs["Source"].default_value = (clamp(co_2d.x, 0.0, 1.0), clamp(co_2d.y, 0.0, 1.0))
        comp["beam_strength"].outputs[0].default_value = beam_str
    else:
        comp["beam_strength"].outputs[0].default_value = 0.0


def animate_flakes(taiga, t: float, show: bool):
    for fo, fx, fy, fz, spd, ph in taiga["flakes"]:
        fo.hide_render = not show
        if not show:
            continue
        nz = (fz - t * spd) % 5.0 + 0.15
        nx = fx + math.sin(t * 1.1 + ph) * 0.25
        ny = fy + math.cos(t * 0.8 + ph) * 0.15
        fo.location = (nx, ny, nz)


def apply_time(t: float, cam, hero: MidnightHeroRig, room, taiga, world_mode, moon_dir_node, comp, base_spp: int):
    scene = bpy.context.scene
    # Global defaults
    comp["flash_strength"].outputs[0].default_value = 0.0
    comp["fade_val"].outputs[0].default_value = 1.0
    comp["beam_strength"].outputs[0].default_value = 0.0
    comp["mist_strength"].outputs[0].default_value = 0.0
    comp["vig_strength"].outputs[0].default_value = 0.42
    comp["glare"].inputs["Threshold"].default_value = 1.15
    comp["glare"].inputs["Strength"].default_value = 0.52
    comp["glare"].inputs["Size"].default_value = 0.72
    cam.data.dof.use_dof = False
    scene.view_settings.exposure = 0.15

    # Hide/show stage collections cleanly
    room["col"].hide_render = True
    taiga["col"].hide_render = True
    room["lamp_light"].data.energy = 0.0
    room["bounce_light"].data.energy = 0.0
    room["rt_light"].data.energy = 0.0
    taiga["lant_light"].data.energy = 0.0
    taiga["rs_light"].data.energy = 0.0
    for to, _, _ in taiga["rs_tiles"]:
        to.hide_render = True
    for bo, *_ in taiga["snow_burst"]:
        bo.hide_render = True
    for lo in taiga["lantern_objs"]:
        lo.hide_render = True
    taiga["title_root"].hide_render = True
    for ch in taiga["title_root"].children_recursive:
        ch.hide_render = True

    cam_roll = 0.0
    cam_pos = Vector((0, -4, 1.5))
    cam_look = Vector((0, 0, 1.4))
    cam_lens = 34.0

    # --- SHOT 1: 0.00–2.40s — The Dark Room (exact image-1.png!) ---
    if t < 2.40:
        lt = t
        p = lt / 2.40
        room["col"].hide_render = False
        world_mode.outputs[0].default_value = 0.0
        room["panel_em"].inputs["Strength"].default_value = 9.5
        room["glow_em"].inputs["Strength"].default_value = 0.26
        room["lamp_light"].data.energy = 112.0
        room["bounce_light"].data.energy = 6.5
        room["table_sword"].hide_render = False
        room["table_obs"].hide_render = True
        for o in room["rt_objs"]:
            o.hide_render = True

        breath = math.sin(t * 2.0) * 0.022
        eye_in = smoothstep(0.45, 1.00, t)
        hero.apply_pose(
            pos=(0.24, 0.42, 0.06),
            rot_z=math.radians(18.0),
            body_x=0.28 + breath,
            body_z=math.radians(-6.0),
            head_x=0.34 - breath * 0.4,
            head_y=math.radians(-4.0),
            head_z=math.radians(-10.0),
            # Left arm smoothly bent and draped visibly OVER the right edge of the table (exact image-1!)
            la=(1.05, 0.16, -0.22),
            l_elbow=1.18,
            # Right arm resting near upright Iron Sword on left edge of table
            ra=(0.98, -0.18, 0.20),
            r_elbow=1.08,
            # Seated bent legs tucked neatly
            rl_x=1.42, ll_x=1.46, r_knee=1.45, l_knee=1.45,
            eye_glow=0.35 + eye_in * 2.55,
            pupil_color=(1.0, 0.06, 0.36),
            brow=0.14,
        )

        # Low-left three-quarter angle matching image-1.png: FULL recessed white square lamp centered top
        # (with clean dark margin above diamond corner!), Ayrux right of center, thin warm oak floor glow at bottom!
        ep = ease_in_out_cubic(p)
        cam_pos = Vector((lerp(-0.92, -0.78, ep), lerp(-4.26, -3.86, ep), lerp(1.06, 1.04, ep)))
        cam_look = Vector((lerp(-0.14, -0.06, ep), 0.12, lerp(1.80, 1.74, ep)))
        cam_lens = 28.0
        comp["glare"].inputs["Strength"].default_value = 0.56
        comp["glare"].inputs["Size"].default_value = 0.78
        comp["vig_strength"].outputs[0].default_value = 0.62
        scene.cycles.samples = max(base_spp, 5)

    # --- SHOT 2: 2.40–5.00s — Moonlit Taiga (exact image-2.png!) ---
    elif t < 5.00:
        lt = t - 2.40
        p = lt / 2.60
        taiga["col"].hide_render = False
        world_mode.outputs[0].default_value = 1.0
        taiga["moon_obj"].hide_render = False
        taiga["moon_sun"].data.energy = 4.6
        taiga["fill_sun"].data.energy = 0.88
        animate_flakes(taiga, t, True)

        # Ayrux strides steadily right-to-left across the shadowed lower-right snow carrying the real Observer!
        walk_x = lerp(2.85, 0.95, p)
        walk_y = lerp(4.85, 5.15, p)
        stride = math.sin(t * 5.6) * 0.54
        bob = abs(math.cos(t * 5.6)) * 0.045
        hero.apply_pose(
            pos=(walk_x, walk_y, bob),
            rot_z=math.radians(-82.0),  # walking toward -X (screen left)
            body_x=0.09,
            head_x=0.04,
            head_z=math.radians(38.0),  # glancing gently toward camera so both glowing magenta eyes pop!
            ra=(0.95, -0.16, 0.14),
            la=(0.95, 0.16, -0.14),
            r_elbow=0.72,
            l_elbow=0.72,
            rl_x=stride,
            ll_x=-stride,
            r_knee=max(0.0, -stride * 0.7),
            l_knee=max(0.0, stride * 0.7),
            eye_glow=4.6,
            pupil_color=(1.0, 0.08, 0.58),
            carry_observer=True,
            obs_rot=(0.0, 0.0, math.radians(52.0)),  # grumpy vanilla Observer face angled clearly toward camera!
        )

        # Low wide-angle dolly gliding left across clean flat icy snowfield!
        ep = ease_out_cubic(p)
        cam_pos = Vector((lerp(-0.15, -0.68, ep), lerp(-0.95, -0.45, ep), lerp(1.18, 1.24, ep)))
        cam_look = Vector((lerp(0.65, 0.35, ep), 16.0, lerp(3.45, 3.55, ep)))
        cam_lens = 28.0

        cam.location = cam_pos
        cam.data.lens = cam_lens
        point_at(cam, cam_look)
        set_moon(taiga, cam, moon_dir_node, comp, az=0.22, el=0.33, glow=1.30, beam_str=1.0, sun_el=0.62)
        comp["mist_strength"].outputs[0].default_value = 0.62
        comp["glare"].inputs["Strength"].default_value = 0.58
        comp["glare"].inputs["Size"].default_value = 0.76
        comp["vig_strength"].outputs[0].default_value = 0.38
        scene.view_settings.exposure = 0.25
        scene.cycles.samples = base_spp
        return

    # --- SHOT 3: 5.00–7.00s — The Gaze (tight shallow-DOF Dark Room creep-in!) ---
    elif t < 7.00:
        lt = t - 5.00
        p = lt / 2.00
        room["col"].hide_render = False
        world_mode.outputs[0].default_value = 0.0
        room["panel_em"].inputs["Strength"].default_value = 7.0
        room["glow_em"].inputs["Strength"].default_value = 0.18
        room["lamp_light"].data.energy = 68.0
        room["bounce_light"].data.energy = 5.5
        room["table_sword"].hide_render = True
        room["table_obs"].hide_render = False
        for o in room["rt_objs"]:
            o.hide_render = False
        flick = 0.90 + math.sin(t * 24.0) * 0.10
        room["rt_em"].inputs["Strength"].default_value = 7.5 * flick
        room["rt_light"].data.energy = 5.2 * flick

        lift = ease_in_out_cubic(inv_lerp(0.25, 1.35, lt))
        blink = 0.0
        if 0.98 < lt < 1.18:
            blink = math.sin(inv_lerp(0.98, 1.18, lt) * math.pi)
        hero.apply_pose(
            pos=(0.06, 0.46, 0.02),
            rot_z=math.radians(4.0),
            body_x=lerp(0.28, 0.12, lift),
            head_x=lerp(0.44, -0.02, lift),
            head_z=lerp(-0.10, 0.0, lift),
            la=(0.74, 0.18, -0.18), l_elbow=1.10,
            ra=(0.74, -0.18, 0.18), r_elbow=1.05,
            rl_x=1.42, ll_x=1.46, r_knee=1.45, l_knee=1.45,
            eye_glow=lerp(2.2, 3.8, lift),
            pupil_color=(1.0, 0.05, 0.34),
            blink=blink,
            brow=lerp(0.15, 0.52, lift),
        )

        ep = ease_in_out_cubic(p)
        cam_pos = Vector((lerp(-0.08, 0.0, ep), lerp(-1.95, -1.52, ep), lerp(1.54, 1.60, ep)))
        cam_look = Vector((0.04, 0.36, lerp(1.48, 1.56, lift)))
        cam_lens = 40.0
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = (cam_pos - Vector((0.05, 0.22, 1.62))).length
        cam.data.dof.aperture_fstop = 2.4
        comp["glare"].inputs["Strength"].default_value = 0.52
        comp["vig_strength"].outputs[0].default_value = 0.52
        scene.cycles.samples = max(base_spp, 5)

    # --- SHOT 4: 7.00–9.20s — Lantern Ridge (warm amber lantern vs icy-blue moonlit pines!) ---
    elif t < 9.20:
        lt = t - 7.00
        p = lt / 2.20
        taiga["col"].hide_render = False
        world_mode.outputs[0].default_value = 1.0
        taiga["moon_obj"].hide_render = False
        taiga["moon_sun"].data.energy = 3.8
        taiga["fill_sun"].data.energy = 0.80
        for lo in taiga["lantern_objs"]:
            lo.hide_render = False
        taiga["lant_swing"].rotation_euler = (math.sin(t * 2.2) * 0.06, math.cos(t * 1.7) * 0.08, 0.0)
        taiga["lant_light"].data.energy = 82.0 * (0.94 + math.sin(t * 17.0) * 0.06)
        animate_flakes(taiga, t, True)

        step = ease_out_cubic(inv_lerp(0.0, 0.85, lt))
        hero.apply_pose(
            pos=(lerp(-13.2, -12.4, step), lerp(15.2, 15.8, step), 2.0),
            rot_z=math.radians(48.0),  # three-quarter hero profile beside the lantern post showing Iron Sword + glowing eyes!
            body_x=0.06,
            head_x=-0.04,
            head_z=lerp(0.18, -0.35, ease_in_out_cubic(p)),
            ra=(-0.22, -0.18, 0.14), r_elbow=0.26,
            la=(0.14, 0.16, -0.14), l_elbow=0.22,
            rl_x=lerp(0.32, 0.08, step), ll_x=lerp(-0.28, -0.06, step),
            r_knee=0.08, l_knee=0.06,
            eye_glow=3.6,
            pupil_color=(1.0, 0.06, 0.36),
            show_sword=True,
            sword_rot=(math.radians(-18), math.radians(15), math.radians(-82)),
            show_cape=True,
            cape_wind=0.55 + math.sin(t * 2.1) * 0.12,
            cape_phase=t * 4.0,
        )

        # Unobstructed arc in the clearing framing the FULL swinging warm lantern + Ayrux + misty moonlit pines!
        ep = ease_in_out_cubic(p)
        cam_pos = Vector((lerp(-4.8, -5.6, ep), lerp(8.5, 9.2, ep), lerp(3.25, 3.45, ep)))
        cam_look = Vector((lerp(-10.8, -10.6, ep), 15.6, lerp(2.85, 2.95, ep)))
        cam_lens = 29.0

        cam.location = cam_pos
        cam.data.lens = cam_lens
        point_at(cam, cam_look)
        set_moon(taiga, cam, moon_dir_node, comp, az=-0.62, el=0.34, glow=1.20, beam_str=0.72, sun_el=0.60)
        comp["mist_strength"].outputs[0].default_value = 0.54
        comp["glare"].inputs["Strength"].default_value = 0.58
        comp["vig_strength"].outputs[0].default_value = 0.40
        scene.view_settings.exposure = 0.22
        scene.cycles.samples = base_spp
        return

    # --- SHOT 5: 9.20–9.90s — Redstone Trail (boot stomp + voxel snow cubes + crimson ignition!) ---
    elif t < 9.90:
        lt = t - 9.20
        p = lt / 0.70
        taiga["col"].hide_render = False
        world_mode.outputs[0].default_value = 1.0
        taiga["moon_obj"].hide_render = True
        taiga["moon_sun"].data.energy = 3.2
        taiga["fill_sun"].data.energy = 0.62
        animate_flakes(taiga, t, True)

        hit_t = 0.16
        stomp = ease_out_cubic(inv_lerp(0.0, hit_t, lt))
        hero.apply_pose(
            pos=(-0.22, 2.85, lerp(0.18, 0.0, stomp)),
            rot_z=math.radians(176.0),  # facing down the redstone trail (+Y)
            body_x=0.14,
            rl_x=lerp(0.55, 0.36, stomp),
            ll_x=-0.38,
            r_knee=lerp(0.65, 0.14, stomp),
            l_knee=0.22,
            ra=(-0.25, -0.14, 0.10), r_elbow=0.25,
            show_sword=True,
            eye_glow=2.0,
        )

        # Travelling redstone ignition pulse
        wave = inv_lerp(hit_t - 0.02, 0.65, lt) * 12.0
        for i, (to, rem, ram) in enumerate(taiga["rs_tiles"]):
            lit = clamp(wave - i * 0.75)
            to.hide_render = False
            rem.inputs["Strength"].default_value = 0.35 + lit * 7.5
            ram.inputs[1].default_value = 0.95
        taiga["rs_light"].location = (0.0, 3.0 + clamp(wave, 0.0, 10.5) * 0.92, 0.28)
        taiga["rs_light"].data.energy = 18.0 if lt >= hit_t - 0.02 else 2.5

        # Tumbling snow voxel burst
        if lt >= hit_t:
            dt = lt - hit_t
            for bo, vx, vy, vz, spin in taiga["snow_burst"]:
                z = 0.08 + vz * dt - 4.8 * dt * dt
                if z > 0.02:
                    bo.hide_render = False
                    bo.location = (-0.08 + vx * dt, 3.10 + vy * dt, z)
                    bo.rotation_euler = (dt * spin, dt * spin * 0.7, dt * spin * 1.3)

        sx, sz, cam_roll = impact_shake(lt, hit_t, 0.28, 0.065, 3.0)
        cam_pos = Vector((lerp(1.48, 1.18, p) + sx, lerp(1.45, 1.85, p), 0.78 + sz))
        cam_look = Vector((-0.24, lerp(4.0, 6.2, p), 0.34))
        cam_lens = 35.0
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = 2.4
        cam.data.dof.aperture_fstop = 2.8

        cam.location = cam_pos
        cam.data.lens = cam_lens
        point_at(cam, cam_look, cam_roll)
        set_moon(taiga, cam, moon_dir_node, comp, az=0.2, el=0.4, glow=0.8, beam_str=0.0, sun_el=0.60)
        comp["mist_strength"].outputs[0].default_value = 0.48
        comp["glare"].inputs["Strength"].default_value = 0.65
        scene.cycles.samples = base_spp
        return

    # --- SHOT 6: 9.90–10.60s — Lamp Flicker (staccato rising dark-room cut!) ---
    elif t < 10.60:
        lt = t - 9.90
        p = lt / 0.70
        room["col"].hide_render = False
        world_mode.outputs[0].default_value = 0.0
        # Crisp electrical flicker pattern (bright on, snap dim, bright flash, die)
        lp = 1.0 if lt < 0.14 else (0.14 if lt < 0.26 else (1.15 if lt < 0.44 else (0.08 if lt < 0.56 else 0.72)))
        room["panel_em"].inputs["Strength"].default_value = 0.2 + lp * 10.5
        room["glow_em"].inputs["Strength"].default_value = lp * 0.24
        room["lamp_light"].data.energy = lp * 112.0
        room["bounce_light"].data.energy = lp * 6.5
        room["table_sword"].hide_render = False
        room["table_obs"].hide_render = False
        for o in room["rt_objs"]:
            o.hide_render = False
        room["rt_em"].inputs["Strength"].default_value = 9.0
        room["rt_light"].data.energy = 8.5

        stand = ease_out_cubic(inv_lerp(0.08, 0.58, lt))
        hero.apply_pose(
            pos=(0.12, 0.48, lerp(0.0, 0.28, stand)),
            rot_z=math.radians(6.0),
            body_x=lerp(0.28, 0.06, stand),
            head_x=lerp(0.18, -0.04, stand),
            la=(0.65, 0.25, -0.25), l_elbow=lerp(1.1, 0.45, stand),
            ra=(0.65, -0.25, 0.25), r_elbow=lerp(1.0, 0.40, stand),
            rl_x=lerp(1.3, 0.18, stand), ll_x=lerp(1.3, -0.14, stand),
            r_knee=lerp(1.3, 0.15, stand), l_knee=lerp(1.3, 0.15, stand),
            eye_glow=3.8 + (1.0 - lp) * 2.5,
            pupil_color=(1.0, 0.05, 0.34),
            brow=0.58,
        )

        sx, sz, cam_roll = impact_shake(lt, 0.12, 0.36, 0.048, 7.0)
        cam_pos = Vector((-0.06 + sx, lerp(-1.85, -1.52, stand), lerp(1.18, 1.48, stand) + sz))
        cam_look = Vector((0.08, 0.38, lerp(1.48, 1.78, stand)))
        cam_lens = 38.0
        comp["glare"].inputs["Strength"].default_value = 0.68
        scene.cycles.samples = max(base_spp, 5)

    # --- SHOT 7: 10.60–11.80s — Eyes in the Dark (silhouette -> pure pitch-black eyesOnly!) ---
    elif t < 11.80:
        lt = t - 10.60
        is_blackout = lt >= 0.56
        flare = ease_in_out_cubic(inv_lerp(0.56, 1.18, lt)) if is_blackout else 0.0

        hero.apply_pose(
            pos=(0.0, 4.0, 0.0),
            rot_z=0.0,
            body_x=0.04,
            head_x=0.02,
            eye_glow=(4.5 + flare * 5.5) if is_blackout else 3.8,
            pupil_color=(1.0, 0.05, 0.34),
            brow=0.45,
            show_cape=not is_blackout,
            cape_wind=0.35,
            cape_phase=t * 3.6,
            eyes_only=is_blackout,
        )

        ep = inv_lerp(0.0, 1.20, lt)
        cam_pos = Vector((0.0, lerp(1.15, 1.55, ep), 1.62))
        cam_look = Vector((0.0, 4.0, 1.62))
        cam_lens = 52.0

        if is_blackout:
            world_mode.outputs[0].default_value = 0.0
            comp["mist_strength"].outputs[0].default_value = 0.0
            comp["beam_strength"].outputs[0].default_value = 0.0
            comp["glare"].inputs["Threshold"].default_value = 0.85
            comp["glare"].inputs["Strength"].default_value = 0.65 + flare * 0.45
            comp["glare"].inputs["Size"].default_value = 0.62
            comp["vig_strength"].outputs[0].default_value = 0.0
            scene.cycles.samples = 4  # Pure pitch-black + 2 glowing rectangles: instant & noiseless!
        else:
            taiga["col"].hide_render = False
            world_mode.outputs[0].default_value = 1.0
            taiga["moon_obj"].hide_render = False
            taiga["moon_sun"].data.energy = 3.2
            taiga["fill_sun"].data.energy = 0.08  # Deep dramatic silhouette!
            animate_flakes(taiga, t, True)
            cam.data.dof.use_dof = True
            cam.data.dof.focus_distance = (cam_pos - Vector((0.0, 3.76, 1.62))).length
            cam.data.dof.aperture_fstop = 2.8
            cam.location = cam_pos
            cam.data.lens = cam_lens
            point_at(cam, cam_look)
            set_moon(taiga, cam, moon_dir_node, comp, az=0.0, el=0.32, glow=1.2, beam_str=0.80)
            comp["mist_strength"].outputs[0].default_value = 0.50
            comp["glare"].inputs["Strength"].default_value = 0.62
            comp["vig_strength"].outputs[0].default_value = 0.62
            scene.cycles.samples = base_spp
            return

    # --- SHOT 8: 11.80–15.00s — AYRUX Reveal (drop hit @ F283 / 11.80s, centered square moon!) ---
    else:
        lt = t - 11.80
        p = clamp(lt / 3.20)
        taiga["col"].hide_render = False
        world_mode.outputs[0].default_value = 1.0
        taiga["moon_obj"].hide_render = False
        taiga["moon_sun"].data.energy = 3.8
        taiga["fill_sun"].data.energy = 0.72
        animate_flakes(taiga, t, True)
        hero.apply_pose(visible=False)

        tr = taiga["title_root"]
        tr.hide_render = False
        for ch in tr.children_recursive:
            ch.hide_render = False
        rev = ease_out_back(inv_lerp(0.0, 0.34, lt), s=1.05)
        sc = lerp(0.56, 0.78, rev)
        tr.location = (0.0, 4.45, 2.34 + math.sin(lt * 1.4) * 0.03)
        tr.scale = (sc, sc, sc)
        taiga["tagline_alpha"].inputs[1].default_value = smoothstep(0.32, 0.78, lt)

        sx, sz, cam_roll = impact_shake(lt, 0.0, 0.42, 0.055, 11.0)
        drift = ease_out_cubic(p)
        cam_pos = Vector((sx, lerp(-1.35, -2.05, drift), 2.26 + sz))
        cam_look = Vector((0.0, 4.8, 2.74))
        cam_lens = 35.0
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = (cam_pos - Vector((0.0, 4.40, 2.34))).length
        cam.data.dof.aperture_fstop = 2.6

        cam.location = cam_pos
        cam.data.lens = cam_lens
        point_at(cam, cam_look, cam_roll)
        set_moon(taiga, cam, moon_dir_node, comp, az=0.0, el=0.250, glow=1.28, beam_str=0.92, sun_el=0.62)
        comp["mist_strength"].outputs[0].default_value = 0.56
        comp["glare"].inputs["Strength"].default_value = 0.56
        comp["vig_strength"].outputs[0].default_value = 0.48
        if lt < 0.26:
            comp["flash_strength"].outputs[0].default_value = (1.0 - lt / 0.26) * 0.24
        # Clean fade to black 14.00–14.96s
        if t >= 14.00:
            comp["fade_val"].outputs[0].default_value = 1.0 - smoothstep(14.00, 14.96, t)
        scene.view_settings.exposure = 0.14
        scene.cycles.samples = 2 if t >= 14.96 else (3 if t >= 14.15 else base_spp)
        return

    # Apply camera for non-early-return shots (Room & blackout)
    cam.location = cam_pos
    cam.data.lens = cam_lens
    point_at(cam, cam_look, cam_roll)


# ---------------------------------------------------------------------------
# Main entrypoint
# ---------------------------------------------------------------------------
def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["snaps", "anim", "thumb", "check"], default="snaps")
    ap.add_argument("--tex", default="/tmp/mc-tex-ready")
    ap.add_argument("--out", default="/tmp/ayrux-v5-snaps")
    ap.add_argument("--res", default="1280x720")
    ap.add_argument("--fps", type=int, default=24)
    ap.add_argument("--spp", type=int, default=12)
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--end", type=int, default=360)
    args = ap.parse_args(argv)

    w, h = map(int, args.res.lower().split("x"))
    if args.mode != "thumb":
        os.makedirs(args.out, exist_ok=True)

    # Fresh clean scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = args.spp
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.09
    scene.cycles.adaptive_min_samples = 3
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    scene.cycles.denoising_prefilter = "NONE"
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 1
    scene.cycles.transmission_bounces = 0
    scene.cycles.volume_bounces = 0
    scene.cycles.transparent_max_bounces = 6
    scene.cycles.use_light_tree = False
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.sample_clamp_direct = 14.0
    scene.cycles.sample_clamp_indirect = 4.0
    scene.render.use_persistent_data = True
    scene.render.film_transparent = True
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100
    scene.render.fps = args.fps
    scene.render.image_settings.file_format = "JPEG" if args.mode == "anim" else "PNG"
    scene.render.image_settings.compression = 15
    if args.mode == "anim":
        scene.render.image_settings.quality = 97

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.look = "NONE"

    # Camera
    cam_data = bpy.data.cameras.new("MainCam")
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.08
    cam_data.clip_end = 140.0
    cam = bpy.data.objects.new("MainCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Build textures, world, compositor, stages & hero
    ml = MatLib(args.tex)
    world_mode, moon_dir_node = build_world()
    comp = build_compositor(ml)
    hero_col = make_collection("HeroStage")
    hero = MidnightHeroRig(hero_col, ml)
    room = build_dark_room(ml)
    taiga = build_snow_taiga(ml)

    # Disable expensive emissive-triangle MIS light-sampling on all decorative emissive meshes
    # (leaves, snow caps, ferns, moon, observer, eyes, title) — explicit analytical lights handle all lighting
    # smoothly & cleanly, making Cycles ~2x faster with LOWER firefly noise!
    for mat in bpy.data.materials:
        try:
            mat.cycles.emission_sampling = "NONE"
        except Exception:
            pass

    if args.mode == "thumb":
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        t0 = time.time()
        apply_time(13.05, cam, hero, room, taiga, world_mode, moon_dir_node, comp, args.spp)
        scene.render.filepath = args.out
        bpy.ops.render.render(write_still=True)
        print(f"[THUMB] {args.out} -> {time.time() - t0:.2f}s ({os.path.getsize(args.out)} B)", flush=True)
    elif args.mode == "check":
        for name, ts in [("01_room", 1.45), ("02_taiga", 3.45), ("02b_taiga", 3.50), ("07a_sil", 10.98), ("08_title", 13.05)]:
            t0 = time.time()
            apply_time(ts, cam, hero, room, taiga, world_mode, moon_dir_node, comp, args.spp)
            out_p = os.path.join(args.out, f"{name}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            print(f"[CHECK] {name} @ {ts:.2f}s -> {time.time() - t0:.2f}s ({os.path.getsize(out_p)} B)", flush=True)
    elif args.mode == "snaps":
        shots = [
            ("01_room", 1.45),
            ("02_taiga", 3.45),
            ("02b_taiga_next", 3.50),
            ("03_gaze", 6.45),
            ("04_ridge", 8.05),
            ("05_redstone", 9.65),
            ("06_flicker", 10.10),
            ("07a_sil", 10.98),
            ("07b_eyes", 11.55),
            ("08_title", 13.05),
        ]
        t_all = time.time()
        for name, ts in shots:
            t0 = time.time()
            apply_time(ts, cam, hero, room, taiga, world_mode, moon_dir_node, comp, args.spp)
            out_p = os.path.join(args.out, f"{name}.png")
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            print(f"[SNAP] {name} @ {ts:.2f}s -> {time.time() - t0:.2f}s ({os.path.getsize(out_p)} B)", flush=True)
        print(f"SNAPS DONE in {time.time() - t_all:.1f}s!", flush=True)
    else:
        total = args.end - args.start
        t_all = time.time()
        rendered = 0
        for fi in range(args.start, args.end):
            out_p = os.path.join(args.out, f"frame_{fi:04d}.jpg")
            if os.path.exists(out_p) and os.path.getsize(out_p) > 500:
                continue
            ts = fi / float(args.fps)
            t0 = time.time()
            apply_time(ts, cam, hero, room, taiga, world_mode, moon_dir_node, comp, args.spp)
            scene.render.image_settings.file_format = "JPEG"
            scene.render.image_settings.quality = 98
            scene.render.filepath = out_p
            bpy.ops.render.render(write_still=True)
            rendered += 1
            dt = time.time() - t0
            if fi == args.start or fi == args.end - 1 or fi % 10 == 0:
                el = time.time() - t_all
                avg = el / rendered
                eta = avg * (args.end - 1 - fi)
                print(f"[ANIM] F{fi:04d}/{args.end} ({ts:.2f}s) {dt:.2f}s | elapsed {el:.0f}s | avg {avg:.2f}s/f | ETA {eta/60:.1f}m", flush=True)
        print(f"ANIM DONE ({rendered} rendered) in {(time.time() - t_all)/60:.2f}m!", flush=True)


if __name__ == "__main__":
    main()
