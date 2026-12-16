"""Minecraft-authentic Blender 4.5.9 LTS voxel mesher, PBR material library,
3D extruded tools, bendy Mine-imator-2.0-style HeroRig, mobs, and Mojang-style 3D logo.

All coordinates are Blender Z-up (1 unit = 1 Minecraft block, 1 px = 1/16 = 0.0625 m).
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

PX = 1.0 / 16.0


# =============================================================================
# 1. TEXTURE & PBR MATERIAL LIBRARY (Closest/Nearest interpolation ALWAYS!)
# =============================================================================
class MatLib:
    def __init__(self, tex_dir):
        self.tex_dir = tex_dir
        self.imgs = {}
        self.mats = {}
        self.enchant_nodes = []
        self.portal_nodes = []
        self.water_nodes = []
        self.fire_mats = []
        self.creeper_hurt_nodes = []
        self.tagline_alpha = None
        self.flash_node = None

    def img(self, name, colorspace="sRGB"):
        key = (name, colorspace)
        if key not in self.imgs:
            path = os.path.join(self.tex_dir, name)
            im = bpy.data.images.load(path, check_existing=True)
            im.colorspace_settings.name = colorspace
            self.imgs[key] = im
        return self.imgs[key]

    def _new_mat(self, name):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        nt.links.new(bsdf.outputs[0], out.inputs[0])
        return m, nt, bsdf, out

    def tex_node(self, nt, name, colorspace="sRGB", closest=True, ext="REPEAT"):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = self.img(name, colorspace)
        t.interpolation = "Closest" if closest else "Linear"
        t.extension = ext
        return t

    def get(self, name, color_tex=None, bump_tex=None, bump_str=0.14, em_tex=None, em_str=2.5,
            rough=0.84, metal=0.0, coat=0.0, alpha_cut=False, tint=None, closest=True,
            ext="REPEAT", emissive_color=None):
        if name in self.mats:
            return self.mats[name]
        m, nt, bsdf, _ = self._new_mat(name)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if color_tex:
            tc = self.tex_node(nt, color_tex, "sRGB", closest=closest, ext=ext)
            if tint:
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                mix.blend_type = "MULTIPLY"
                mix.inputs["Factor"].default_value = 1.0
                mix.inputs["B"].default_value = (*tint, 1.0)
                nt.links.new(tc.outputs["Color"], mix.inputs["A"])
                nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
            else:
                nt.links.new(tc.outputs["Color"], bsdf.inputs["Base Color"])
            if alpha_cut:
                nt.links.new(tc.outputs["Alpha"], bsdf.inputs["Alpha"])
                m.use_backface_culling = False
        elif tint:
            bsdf.inputs["Base Color"].default_value = (*tint, 1.0)

        if bump_tex:
            tb = self.tex_node(nt, bump_tex, "Non-Color", closest=closest)
            bp = nt.nodes.new("ShaderNodeBump")
            bp.inputs["Strength"].default_value = bump_str
            bp.inputs["Distance"].default_value = 0.03
            nt.links.new(tb.outputs["Color"], bp.inputs["Height"])
            nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

        if em_tex:
            te = self.tex_node(nt, em_tex, "sRGB", closest=closest)
            nt.links.new(te.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = em_str
            if hasattr(m, "cycles") and hasattr(m.cycles, "emission_sampling"):
                m.cycles.emission_sampling = "NONE"
        elif emissive_color:
            bsdf.inputs["Emission Color"].default_value = (*emissive_color, 1.0)
            bsdf.inputs["Emission Strength"].default_value = em_str
            if hasattr(m, "cycles") and hasattr(m.cycles, "emission_sampling"):
                m.cycles.emission_sampling = "NONE"

        self.mats[name] = m
        return m

    def build_defaults(self):
        g = self.get
        # Terrain & overworld
        g("grass_top", "grass_top.png", rough=0.88)
        g("grass_side", "grass_side.png", rough=0.86)
        g("grass_snow_side", "grass_snow_side.png", rough=0.82)
        g("dirt", "dirt.png", rough=0.92)
        g("snow", "snow.png", rough=0.68, coat=0.12)
        g("sand", "sand.png", rough=0.88)
        g("stone", "stone.png", bump_tex="stone_bump.png", bump_str=0.08, rough=0.84)
        g("cobble", "cobble.png", bump_tex="cobble_bump.png", bump_str=0.22, rough=0.82)
        g("mossy_cobble", "mossy_cobble.png", bump_tex="cobble_bump.png", bump_str=0.22, rough=0.82)
        g("moss", "moss.png", rough=0.90)
        # Wood & village
        g("oak_log_side", "oak_log_side.png", bump_tex="oak_log_bump.png", bump_str=0.16, rough=0.84)
        g("oak_log_top", "oak_log_top.png", rough=0.84)
        g("spruce_log_side", "spruce_log_side.png", rough=0.86)
        g("birch_log_side", "birch_log_side.png", rough=0.80)
        g("oak_planks", "oak_planks.png", bump_tex="oak_planks_bump.png", bump_str=0.16, rough=0.78)
        g("spruce_planks", "spruce_planks.png", bump_tex="oak_planks_bump.png", bump_str=0.16, rough=0.78)
        g("white_wool", "white_wool.png", rough=0.94)
        g("oak_leaves", "oak_leaves.png", rough=0.80, alpha_cut=True)
        g("spruce_leaves", "spruce_leaves.png", rough=0.80, alpha_cut=True)
        g("window_lit", "window_lit.png", em_tex="window_lit.png", em_str=3.2, rough=0.15)
        # Cave / deepslate / ores
        g("deepslate", "deepslate.png", rough=0.82)
        g("deepslate_bricks", "deepslate_bricks.png", bump_tex="deepslate_bricks_bump.png", bump_str=0.22, rough=0.78)
        g("chiseled_deepslate", "chiseled_deepslate.png", rough=0.76)
        g("deepslate_wet", "chiseled_deepslate.png", bump_tex="deepslate_bricks_bump.png", bump_str=0.06,
          rough=0.16, metal=0.08, coat=0.65, tint=(0.68, 0.72, 0.80))
        g("emerald_ore", "emerald_ore.png", em_tex="emerald_ore_em.png", em_str=3.6, rough=0.68)
        g("diamond_ore", "diamond_ore.png", em_tex="diamond_ore_em.png", em_str=2.4, rough=0.68)
        g("emerald_block", "emerald_block.png", em_tex="emerald_block.png", em_str=0.85,
          rough=0.16, metal=0.12, coat=0.75)
        g("emerald_crystal", tint=(0.14, 0.88, 0.44), emissive_color=(0.10, 0.78, 0.36), em_str=1.6,
          rough=0.10, metal=0.05, coat=0.90)
        # Crafting room
        g("crafting_top", "crafting_top.png", rough=0.72)
        g("crafting_side", "crafting_side.png", rough=0.76)
        g("furnace_front", "furnace_front.png", em_tex="furnace_front_em.png", em_str=6.5, rough=0.78)
        g("furnace_top", "furnace_top.png", rough=0.82)
        g("bookshelf", "bookshelf.png", rough=0.80)
        g("chest_front", "chest_front.png", rough=0.72)
        g("chest_side", "chest_side.png", rough=0.74)
        # Nether
        g("obsidian", "obsidian.png", rough=0.28, metal=0.15, coat=0.55)
        g("crying_obsidian", "crying_obsidian.png", em_tex="crying_obsidian_em.png", em_str=2.8, rough=0.30, coat=0.45)
        g("blackstone_bricks", "blackstone_bricks.png", bump_tex="blackstone_bricks_bump.png", bump_str=0.22, rough=0.76)
        g("gilded_blackstone", "gilded_blackstone.png", rough=0.62, metal=0.25)
        g("netherrack", "netherrack.png", rough=0.88)
        g("lava", "lava.png", em_tex="lava.png", em_str=2.6, rough=0.35)
        g("lantern", "lantern.png", em_tex="lantern_em.png", em_str=6.0, rough=0.25)
        g("soul_lantern", "soul_lantern.png", em_tex="soul_lantern_em.png", em_str=6.5, rough=0.25)
        g("torch", "torch.png", em_tex="torch.png", em_str=3.5, rough=0.6)
        g("iron_dark", tint=(0.14, 0.16, 0.20), rough=0.40, metal=0.75)
        # Flora cutouts
        for nm in ["short_grass", "poppy", "dandelion", "sugar_cane", "vine", "dripstone", "lily_pad"]:
            g(nm, f"{nm}.png", rough=0.82, alpha_cut=True)
        g("glow_berries", "glow_berries.png", em_tex="glow_berries_em.png", em_str=4.5, rough=0.75, alpha_cut=True)
        # Clouds — soft crisp sunlit white (slightly translucent feel)
        g("cloud", tint=(0.98, 0.96, 0.94), emissive_color=(0.95, 0.88, 0.82), em_str=0.35, rough=0.95)
        # Skin & mobs
        g("hero_face", "hero_face.png", rough=0.58, ext="CLIP")
        g("hero_head_side", "hero_head_side.png", rough=0.58, ext="CLIP")
        g("hero_hair", "hero_hair.png", rough=0.68)
        g("hero_bangs", "hero_bangs.png", rough=0.65, alpha_cut=True, ext="CLIP")
        g("hero_skin", tint=(0.86, 0.56, 0.37), rough=0.58)
        g("hero_hoodie", tint=(0.09, 0.13, 0.20), rough=0.78)
        g("hero_pants", tint=(0.07, 0.08, 0.12), rough=0.82)
        g("hero_brow", tint=(0.11, 0.07, 0.05), rough=0.70)
        g("hero_cape", "hero_cape.png", rough=0.68, ext="CLIP")
        g("zombie_skin", "zombie_skin.png", rough=0.78)
        g("zombie_face", "zombie_face.png", rough=0.78, ext="CLIP")
        g("zombie_shirt", tint=(0.11, 0.42, 0.48), rough=0.82)
        g("zombie_pants", tint=(0.18, 0.16, 0.44), rough=0.84)
        g("enderman", tint=(0.02, 0.02, 0.03), rough=0.65)
        g("enderman_eye", tint=(0.92, 0.32, 0.98), emissive_color=(0.92, 0.32, 0.98), em_str=6.0)
        g("sheep_face", "sheep_face.png", rough=0.82, ext="CLIP")
        g("sheep_leg", tint=(0.76, 0.60, 0.48), rough=0.84)
        # Particles
        g("dust", tint=(0.92, 0.90, 0.86), rough=0.95)
        g("ember", tint=(1.0, 0.62, 0.12), emissive_color=(1.0, 0.52, 0.08), em_str=8.0)
        g("xp_orb", tint=(0.72, 1.0, 0.22), emissive_color=(0.68, 1.0, 0.18), em_str=5.5)
        g("slash_glow", tint=(0.45, 0.98, 1.0), emissive_color=(0.42, 0.96, 1.0), em_str=8.5, rough=0.1)
        g("slash_gold", tint=(1.0, 0.88, 0.38), emissive_color=(1.0, 0.82, 0.28), em_str=9.0, rough=0.1)
        # Fire 4 frames
        for i in range(4):
            self.fire_mats.append(g(f"fire_{i}", f"fire_{i}.png", em_tex=f"fire_{i}.png", em_str=7.5, alpha_cut=True, ext="CLIP"))
        # Runes (tinted luminous aqua-cyan & violet, zero washed-out white!)
        for i in range(4):
            rc = (0.18, 0.92, 1.0) if i % 2 == 0 else (0.72, 0.32, 1.0)
            g(f"rune_{i}", f"rune_{i}.png", alpha_cut=True, tint=rc, emissive_color=rc, em_str=3.2, ext="CLIP")
        # Special dynamic shaders
        self._build_water()
        self._build_diamond_armor("diamond_plate", "diamond_plate.png", False)
        self._build_diamond_armor("diamond_helm_front", "diamond_helm_front.png", True)
        self._build_diamond_armor("diamond_chest_front", "diamond_chest_front.png", True)
        self._build_portal()
        self._build_creeper("creeper_body", "creeper_body.png")
        self._build_creeper("creeper_face", "creeper_face.png")
        self._build_logo_mats()

    def _build_water(self):
        # Real ray-traced glossy reflective stylized Minecraft water (BSL/Complementary feel!)
        m, nt, bsdf, _ = self._new_mat("water")
        bsdf.inputs["Base Color"].default_value = (0.06, 0.42, 0.62, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.04
        bsdf.inputs["IOR"].default_value = 1.333
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.85
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.8
            bsdf.inputs["Coat Roughness"].default_value = 0.02
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = 2.6
        ns.inputs["Detail"].default_value = 3.0
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = 0.055
        bp.inputs["Distance"].default_value = 0.05
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])
        nt.links.new(ns.outputs["Fac"], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
        self.water_nodes.append(mp)
        self.mats["water"] = m

    def _build_diamond_armor(self, name, tex, alpha_cut):
        m, nt, bsdf, _ = self._new_mat(name)
        t = self.tex_node(nt, tex, "sRGB", closest=True, ext="CLIP" if alpha_cut else "REPEAT")
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha_cut:
            nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])
        bsdf.inputs["Metallic"].default_value = 0.58
        bsdf.inputs["Roughness"].default_value = 0.22
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.65
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        # Soft subtle diagonal iridescent lavender-magenta enchantment glint (NO zebra stripes!)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Rotation"].default_value = (0.78, 0.62, 0.45)
        wv = nt.nodes.new("ShaderNodeTexWave")
        wv.wave_type = "BANDS"
        wv.bands_direction = "DIAGONAL"
        wv.inputs["Scale"].default_value = 0.65
        wv.inputs["Distortion"].default_value = 2.4
        wv.inputs["Detail"].default_value = 1.5
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.52
        ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        ramp.color_ramp.elements[1].position = 0.98
        ramp.color_ramp.elements[1].color = (0.58, 0.24, 1.0, 1.0)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
        nt.links.new(wv.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 0.26
        if hasattr(m, "cycles") and hasattr(m.cycles, "emission_sampling"):
            m.cycles.emission_sampling = "NONE"
        self.enchant_nodes.append((mp, bsdf.inputs["Emission Strength"]))
        self.mats[name] = m

    def _build_portal(self):
        m, nt, bsdf, _ = self._new_mat("nether_portal")
        tc = nt.nodes.new("ShaderNodeTexCoord")
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1.5, 1.5, 1.0)
        t = self.tex_node(nt, "nether_portal.png", "sRGB", closest=True)
        nt.links.new(tc.outputs["UV"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 2.15
        bsdf.inputs["Alpha"].default_value = 0.86
        if hasattr(m, "cycles") and hasattr(m.cycles, "emission_sampling"):
            m.cycles.emission_sampling = "NONE"
        self.portal_nodes.append(mp)
        self.mats["nether_portal"] = m

    def _build_creeper(self, name, tex):
        m, nt, bsdf, _ = self._new_mat(name)
        t = self.tex_node(nt, tex, "sRGB", closest=True, ext="CLIP" if "face" in name else "REPEAT")
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs["Factor"].default_value = 0.0
        mix.inputs["B"].default_value = (0.95, 0.08, 0.04, 1.0)
        nt.links.new(t.outputs["Color"], mix.inputs["A"])
        nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.78
        bsdf.inputs["Emission Color"].default_value = (0.95, 0.08, 0.03, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 0.0
        if hasattr(m, "cycles") and hasattr(m.cycles, "emission_sampling"):
            m.cycles.emission_sampling = "NONE"
        self.creeper_hurt_nodes.append((mix.inputs["Factor"], bsdf.inputs["Emission Strength"]))
        self.mats[name] = m

    def _build_logo_mats(self):
        # Smooth heroic molten-gold front face with subtle metallic sheen & reflection
        m, nt, bsdf, _ = self._new_mat("logo_gold")
        t = self.tex_node(nt, "logo_face.png", "sRGB", closest=True, ext="CLIP")
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 0.95
        bsdf.inputs["Metallic"].default_value = 0.62
        bsdf.inputs["Roughness"].default_value = 0.22
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.75
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if hasattr(m, "cycles") and hasattr(m.cycles, "emission_sampling"):
            m.cycles.emission_sampling = "NONE"
        self.mats["logo_gold"] = m
        self.get("logo_side", tint=(0.48, 0.24, 0.04), rough=0.35, metal=0.55)
        self.get("logo_obsidian", tint=(0.06, 0.05, 0.09), rough=0.28, metal=0.22, coat=0.5)

        # Tagline emissive alpha plane
        mt, ntt, bt, _ = self._new_mat("tagline")
        tt = self.tex_node(ntt, "tagline.png", "sRGB", closest=False, ext="CLIP")
        ntt.links.new(tt.outputs["Color"], bt.inputs["Base Color"])
        ntt.links.new(tt.outputs["Color"], bt.inputs["Emission Color"])
        bt.inputs["Emission Strength"].default_value = 1.45
        if hasattr(mt, "cycles") and hasattr(mt.cycles, "emission_sampling"):
            mt.cycles.emission_sampling = "NONE"
        mul = ntt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = 0.0
        ntt.links.new(tt.outputs["Alpha"], mul.inputs[0])
        ntt.links.new(mul.outputs[0], bt.inputs["Alpha"])
        self.tagline_alpha = mul.inputs[1]
        self.mats["tagline"] = mt

    def solid(self, hex_col, rough=0.25, metal=0.55, em=0.0):
        key = f"s_{hex_col}_{rough:.2f}_{metal:.2f}_{em:.2f}"
        if key in self.mats:
            return self.mats[key]
        h = hex_col.lstrip("#")
        # Convert sRGB hex -> linear for Blender shader socket
        def lin(c):
            return ((c / 255.0) / 12.92) if c / 255.0 <= 0.04045 else (((c / 255.0) + 0.055) / 1.055) ** 2.4
        rgb = (lin(int(h[0:2], 16)), lin(int(h[2:4], 16)), lin(int(h[4:6], 16)))
        return self.get(key, tint=rgb, rough=rough, metal=metal,
                        emissive_color=rgb if em > 0 else None, em_str=em)

    def update_time(self, t, enchant_str=0.65, creeper_hurt=0.0, tagline_a=0.0):
        for mp, es in self.enchant_nodes:
            mp.inputs["Location"].default_value = (t * 0.55, t * 0.35, 0.0)
            es.default_value = enchant_str
        for mp in self.portal_nodes:
            mp.inputs["Location"].default_value = (math.sin(t * 1.4) * 0.12, t * 0.42, 0.0)
        for mp in self.water_nodes:
            mp.inputs["Location"].default_value = (t * 0.18, t * 0.12, 0.0)
        for fac, es in self.creeper_hurt_nodes:
            # Classic Minecraft red damage flash: keeps iconic green & dark Creeper face crisp while tinting crimson!
            fac.default_value = creeper_hurt * 0.42
            es.default_value = creeper_hurt * 0.24
        if self.tagline_alpha is not None:
            self.tagline_alpha.default_value = tagline_a


# =============================================================================
# 2. FACE-CULLED VOXEL WORLD MESHER (Z-UP, RIGHT-SIDE-UP UVS)
# =============================================================================
# Block definitions: id -> (top, bottom, +X, -X, +Y, -Y, transparent)
BLOCKS = {
    "grass": ("grass_top", "dirt", "grass_side", "grass_side", "grass_side", "grass_side", False),
    "grass_snow": ("snow", "dirt", "grass_snow_side", "grass_snow_side", "grass_snow_side", "grass_snow_side", False),
    "dirt": ("dirt",) * 6 + (False,),
    "stone": ("stone",) * 6 + (False,),
    "cobble": ("cobble",) * 6 + (False,),
    "mossy_cobble": ("mossy_cobble",) * 6 + (False,),
    "moss": ("moss",) * 6 + (False,),
    "snow": ("snow",) * 6 + (False,),
    "sand": ("sand",) * 6 + (False,),
    "oak_log": ("oak_log_top", "oak_log_top", "oak_log_side", "oak_log_side", "oak_log_side", "oak_log_side", False),
    "spruce_log": ("oak_log_top", "oak_log_top", "spruce_log_side", "spruce_log_side", "spruce_log_side", "spruce_log_side", False),
    "birch_log": ("oak_log_top", "oak_log_top", "birch_log_side", "birch_log_side", "birch_log_side", "birch_log_side", False),
    "oak_planks": ("oak_planks",) * 6 + (False,),
    "spruce_planks": ("spruce_planks",) * 6 + (False,),
    "white_wool": ("white_wool",) * 6 + (False,),
    "oak_leaves": ("oak_leaves",) * 6 + (True,),
    "spruce_leaves": ("spruce_leaves",) * 6 + (True,),
    "window_lit": ("window_lit",) * 6 + (False,),
    "deepslate": ("deepslate",) * 6 + (False,),
    "deepslate_bricks": ("deepslate_bricks",) * 6 + (False,),
    "chiseled_deepslate": ("chiseled_deepslate",) * 6 + (False,),
    "deepslate_wet": ("deepslate_wet",) * 6 + (False,),
    "emerald_ore": ("emerald_ore",) * 6 + (False,),
    "diamond_ore": ("diamond_ore",) * 6 + (False,),
    "emerald_block": ("emerald_block",) * 6 + (False,),
    "crafting_table": ("crafting_top", "oak_planks", "crafting_side", "crafting_side", "crafting_side", "crafting_side", False),
    "furnace": ("furnace_top", "stone", "stone", "stone", "stone", "furnace_front", False),
    "bookshelf": ("oak_planks", "oak_planks", "bookshelf", "bookshelf", "bookshelf", "bookshelf", False),
    "obsidian": ("obsidian",) * 6 + (False,),
    "crying_obsidian": ("crying_obsidian",) * 6 + (False,),
    "blackstone_bricks": ("blackstone_bricks",) * 6 + (False,),
    "gilded_blackstone": ("gilded_blackstone",) * 6 + (False,),
    "netherrack": ("netherrack",) * 6 + (False,),
    "lava": ("lava",) * 6 + (False,),
    "water": ("water",) * 6 + (True,),
    "cloud": ("cloud",) * 6 + (False,),
}

# 6 faces: (dx, dy, dz, slot_idx, 4 corners CCW looking from outside, UV coords)
FACES = [
    (0, 0, 1, 0, ((0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1))),   # +Z top
    (0, 0, -1, 1, ((0, 1, 0), (1, 1, 0), (1, 0, 0), (0, 0, 0))),  # -Z bottom
    (1, 0, 0, 2, ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1))),   # +X right
    (-1, 0, 0, 3, ((0, 1, 0), (0, 0, 0), (0, 0, 1), (0, 1, 1))),  # -X left
    (0, 1, 0, 4, ((1, 1, 0), (0, 1, 0), (0, 1, 1), (1, 1, 1))),   # +Y back
    (0, -1, 0, 5, ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1))),  # -Y front
]


class VoxelWorld:
    def __init__(self):
        self.voxels = {}  # (x, y, z) -> block_name

    def set(self, x, y, z, b):
        xi, yi, zi = int(x), int(y), int(z)
        if b is None:
            self.voxels.pop((xi, yi, zi), None)
        else:
            self.voxels[(xi, yi, zi)] = b

    def get(self, x, y, z):
        return self.voxels.get((int(x), int(y), int(z)))

    def fill(self, x0, y0, z0, x1, y1, z1, b):
        for z in range(int(z0), int(z1) + 1):
            for y in range(int(y0), int(y1) + 1):
                for x in range(int(x0), int(x1) + 1):
                    if b is None:
                        self.voxels.pop((x, y, z), None)
                    else:
                        self.voxels[(x, y, z)] = b

    def build_object(self, name, ml, coll):
        mat_to_idx = {}
        mat_list = []
        verts = []
        polys = []
        poly_mats = []
        uvs = []
        vox = self.voxels
        for (x, y, z), bname in vox.items():
            spec = BLOCKS[bname]
            is_trans = spec[6]
            for dx, dy, dz, sidx, corners in FACES:
                nb = vox.get((x + dx, y + dy, z + dz))
                if nb is not None:
                    nb_trans = BLOCKS[nb][6]
                    if not nb_trans:
                        continue
                    if is_trans and nb == bname:
                        continue
                # Don't render side faces of opaque water-level below water? Actually keep grass/sand sides visible!
                if bname == "water" and dz != 1 and nb == "water":
                    continue
                mname = spec[sidx]
                mi = mat_to_idx.get(mname)
                if mi is None:
                    mi = len(mat_list)
                    mat_to_idx[mname] = mi
                    mat_list.append(ml.mats[mname])
                base = len(verts)
                for cx, cy, cz in corners:
                    verts.append((x + cx, y + cy, z + cz))
                polys.append((base, base + 1, base + 2, base + 3))
                poly_mats.append(mi)
                uvs.extend(((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)))

        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], polys)
        for m in mat_list:
            mesh.materials.append(m)
        if poly_mats:
            mesh.polygons.foreach_set("material_index", poly_mats)
        uv_layer = mesh.uv_layers.new(name="UVMap")
        flat_uv = [c for uv in uvs for c in uv]
        if flat_uv:
            uv_layer.data.foreach_set("uv", flat_uv)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        coll.objects.link(obj)
        return obj


def link_box(name, size, mat_or_6, coll, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0):
    """Create a UV-mapped box centered at `loc` (size = (sx, sy, sz)).
    mat_or_6: single Material or dict {face: mat} with keys '+Z','-Z','+X','-X','+Y','-Y','default'."""
    sx, sy, sz = size
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    verts, polys, p_mats, uvs = [], [], [], []
    mats = []
    if isinstance(mat_or_6, dict):
        keys = ["+Z", "-Z", "+X", "-X", "+Y", "-Y"]
        for k in keys:
            mats.append(mat_or_6[k] if k in mat_or_6 else mat_or_6["default"])
    else:
        mats = [mat_or_6] * 6
    uniq = []
    idx_map = {}
    for m in mats:
        if m.name not in idx_map:
            idx_map[m.name] = len(uniq)
            uniq.append(m)
    for fi, (_, _, _, _, corners) in enumerate(FACES):
        base = len(verts)
        for cx, cy, cz in corners:
            verts.append(((cx - 0.5) * sx, (cy - 0.5) * sy, (cz - 0.5) * sz))
        polys.append((base, base + 1, base + 2, base + 3))
        p_mats.append(idx_map[mats[fi].name])
        uvs.extend(((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    for m in uniq:
        mesh.materials.append(m)
    mesh.polygons.foreach_set("material_index", p_mats)
    uv_layer = mesh.uv_layers.new(name="UVMap")
    uv_layer.data.foreach_set("uv", [c for uv in uvs for c in uv])
    if bevel > 0:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
        bm.to_mesh(mesh)
        bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if parent:
        obj.parent = parent
    coll.objects.link(obj)
    return obj


def link_plane(name, width, height, mat, coll, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), v0=0.0, v1=1.0):
    """Single clean double-sided quad facing -Y (no mirrored double-face ghosting on transparent text/runes!)."""
    hw, hh = width * 0.5, height * 0.5
    verts = [(-hw, 0.0, -hh), (hw, 0.0, -hh), (hw, 0.0, hh), (-hw, 0.0, hh)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [(0, 1, 2, 3)])
    mesh.materials.append(mat)
    uvl = mesh.uv_layers.new(name="UVMap")
    uvl.data.foreach_set("uv", [0.0, v0, 1.0, v0, 1.0, v1, 0.0, v1])
    mesh.update()
    o = bpy.data.objects.new(name, mesh)
    o.location = loc
    o.rotation_euler = rot
    if parent:
        o.parent = parent
    coll.objects.link(o)
    return o


def build_slash_arc(name, mat, coll, r_outer=2.05, r_inner=1.22, a0=-1.15, a1=1.15, steps=18):
    """Sleek smooth tapered curved combat slash crescent (like real JudeLow/BBS anime-Minecraft sword trails!)."""
    verts, polys = [], []
    for i in range(steps + 1):
        u = i / float(steps)
        a = a0 + (a1 - a0) * u
        w = math.sin(u * math.pi) ** 0.72  # razor-sharp tips, bold bright sweeping belly
        ro = r_outer
        ri = ro - (ro - r_inner) * w
        z = math.sin(a * 0.9) * 0.42
        verts.append((math.sin(a) * ro, math.cos(a) * ro, z))
        verts.append((math.sin(a) * ri, math.cos(a) * ri, z * 0.85))
        if i < steps:
            b = i * 2
            polys.append((b, b + 2, b + 3, b + 1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    mesh.materials.append(mat)
    mesh.update()
    o = bpy.data.objects.new(name, mesh)
    coll.objects.link(o)
    return o


def add_empty(name, coll, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    e.rotation_euler = rot
    if parent:
        e.parent = parent
    coll.objects.link(e)
    return e


def build_cross_sprites(name, mat, positions, coll, scale=0.88):
    """Merge X-crossed alpha-cutout flora quads (pos = (x, y, z) block bottom-center)."""
    if not positions:
        return None
    verts, polys, uvs = [], [], []
    r = scale * 0.5 * 0.7071
    for (x, y, z, h) in positions:
        for (ax, ay) in [(r, r), (r, -r)]:
            b = len(verts)
            verts.extend([
                (x - ax, y - ay, z),
                (x + ax, y + ay, z),
                (x + ax, y + ay, z + h),
                (x - ax, y - ay, z + h),
            ])
            polys.append((b, b + 1, b + 2, b + 3))
            uvs.extend(((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    mesh.materials.append(mat)
    uv_l = mesh.uv_layers.new(name="UVMap")
    uv_l.data.foreach_set("uv", [c for uv in uvs for c in uv])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


# =============================================================================
# 3. EXACT 16x16 3D EXTRUDED MINECRAFT ITEMS
# =============================================================================
def _build_pixel_item(name, grid, palette, ml, coll, px_size=0.052, depth=0.052, anchor=(2, 13)):
    rows = len(grid)
    cols = len(grid[0])
    occ = {(x, y) for y in range(rows) for x in range(cols) if grid[y][x] != "."}
    verts, polys, p_mats = [], [], []
    mats = []
    midx = {}
    ax, ay = anchor
    hd = depth * 0.5
    for (x, y) in occ:
        ch = grid[y][x]
        m = palette[ch]
        if m.name not in midx:
            midx[m.name] = len(mats)
            mats.append(m)
        mi = midx[m.name]
        x0 = (x - ax) * px_size
        x1 = x0 + px_size
        z0 = (ay - y) * px_size
        z1 = z0 + px_size
        # Front (-Y) and Back (+Y)
        for corners, check in [
            (((x0, -hd, z0), (x1, -hd, z0), (x1, -hd, z1), (x0, -hd, z1)), None),
            (((x1, hd, z0), (x0, hd, z0), (x0, hd, z1), (x1, hd, z1)), None),
            (((x1, -hd, z0), (x1, hd, z0), (x1, hd, z1), (x1, -hd, z1)), (x + 1, y)),
            (((x0, hd, z0), (x0, -hd, z0), (x0, -hd, z1), (x0, hd, z1)), (x - 1, y)),
            (((x0, -hd, z1), (x1, -hd, z1), (x1, hd, z1), (x0, hd, z1)), (x, y - 1)),
            (((x0, hd, z0), (x1, hd, z0), (x1, -hd, z0), (x0, -hd, z0)), (x, y + 1)),
        ]:
            if check is not None and check in occ:
                continue
            b = len(verts)
            verts.extend(corners)
            polys.append((b, b + 1, b + 2, b + 3))
            p_mats.append(mi)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], polys)
    for m in mats:
        mesh.materials.append(m)
    mesh.polygons.foreach_set("material_index", p_mats)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


def _item_palette(ml):
    return {
        "O": ml.solid("#0c3d42", 0.30, 0.55),       # crisp dark-teal blade outline
        "D": ml.solid("#21bfb0", 0.20, 0.65),       # deep diamond cyan
        "C": ml.solid("#4df0de", 0.16, 0.68, 0.18), # bright diamond cyan
        "W": ml.solid("#d9fffb", 0.12, 0.45, 0.35), # luminous edge gleam
        "G": ml.solid("#145e66", 0.28, 0.60),       # guard dark teal
        "B": ml.solid("#3c2411", 0.80, 0.05),       # dark oak handle
        "H": ml.solid("#7c4e24", 0.76, 0.05),       # mid oak handle
        "E": ml.solid("#17c95f", 0.14, 0.30, 0.45), # emerald mid
        "L": ml.solid("#a6ffcb", 0.10, 0.25, 0.65), # emerald glint
        "K": ml.solid("#0a5e2d", 0.24, 0.30),       # emerald outline
    }


def build_diamond_sword(name, ml, coll, scale=1.0):
    grid = [
        ".............OOO",
        "............OWWO",
        "...........OWCWO",
        "..........OWCDCO",
        ".........OWCDCO.",
        "........OWCDCO..",
        ".......OWCDCO...",
        "..OO..OWCDCO....",
        "..OGOOWCDCO.....",
        "...OGOCDCO......",
        "...BGGDGO.......",
        "..BHBGGO........",
        ".BHBO.GO........",
        "OBBO..OO........",
        "OGO.............",
        "OO..............",
    ]
    o = _build_pixel_item(name, grid, _item_palette(ml), ml, coll, px_size=0.056 * scale, depth=0.048 * scale, anchor=(2, 13))
    return o


def build_diamond_pickaxe(name, ml, coll, scale=1.0):
    grid = [
        ".....OOOOOO.....",
        "....OWWWWWOO....",
        ".....OODCCWWO...",
        "........ODCCWO..",
        ".........OODCWO.",
        ".........OHODWO.",
        "........OHBODCO.",
        ".......OHBO.OCO.",
        "......OHBO..OCO.",
        ".....OHBO....OO.",
        "....OHBO........",
        "...OHBO.........",
        "..OHBO..........",
        ".OHBO...........",
        "OHBO............",
        ".OO.............",
    ]
    return _build_pixel_item(name, grid, _item_palette(ml), ml, coll, px_size=0.056 * scale, depth=0.052 * scale, anchor=(2, 13))


def build_emerald_gem(name, ml, coll, scale=1.0):
    grid = [
        "..KKKK..",
        ".KLLLEK.",
        "KLLEEEEK",
        "KLEEEEEk".replace("k", "K"),
        "KLEEEEEk".replace("k", "K"),
        "KEEEEEKK",
        ".KEEEKK.",
        "..KKKK..",
    ]
    return _build_pixel_item(name, grid, _item_palette(ml), ml, coll, px_size=0.045 * scale, depth=0.048 * scale, anchor=(3.5, 3.5))


def build_diamond_gem(name, ml, coll, scale=1.0):
    grid = [
        "...OOOO...",
        "..OWWWCO..",
        ".OWWCCCCO.",
        "OWWCCCCDCO",
        "OCCCCDDDCO",
        ".OCCDDDCO.",
        "..OCDDCO..",
        "...OCCO...",
        "....OO....",
    ]
    return _build_pixel_item(name, grid, _item_palette(ml), ml, coll, px_size=0.045 * scale, depth=0.045 * scale, anchor=(4.5, 4.5))


def build_oak_stick(name, ml, coll, scale=1.0):
    grid = [
        ".......OO",
        "......OHB",
        ".....OHBO",
        "....OHBO.",
        "...OHBO..",
        "..OHBO...",
        ".OHBO....",
        "OHBO.....",
        "BOO......",
    ]
    return _build_pixel_item(name, grid, _item_palette(ml), ml, coll, px_size=0.048 * scale, depth=0.042 * scale, anchor=(4, 4))


# =============================================================================
# 4. TRUE JUDELOW / MINE-IMATOR 2.0 BENDY MINECRAFT HERO RIG (Z-UP, -Y FRONT)
# =============================================================================
class HeroRig:
    """Bendy-limb Minecraft player rig facing -Y (standard Blender front view), feet at z=0."""

    def __init__(self, name, ml, coll, with_helmet=True, with_armor=True):
        self.root = add_empty(f"{name}_root", coll)
        # Pelvis at z = 12 px (0.75 m)
        self.hips = add_empty(f"{name}_hips", coll, self.root, loc=(0, 0, 12 * PX))
        self.waist = add_empty(f"{name}_waist", coll, self.hips, loc=(0, 0, 0))
        self.chest = add_empty(f"{name}_chest", coll, self.waist, loc=(0, 0, 6 * PX))

        # Torso (split 6px lower + 6px upper for subtle dynamic Mine-imator bend!)
        link_box(f"{name}_torso_lo", (8 * PX, 4 * PX, 6 * PX), ml.mats["hero_hoodie"], coll, self.waist, (0, 0, 3 * PX))
        link_box(f"{name}_torso_hi", (8 * PX, 4 * PX, 6 * PX), ml.mats["hero_hoodie"], coll, self.chest, (0, 0, 3 * PX))

        self.armor_objs = []
        self.helm_objs = []
        dp = ml.mats["diamond_plate"]
        if with_armor:
            self.armor_objs.append(link_box(
                f"{name}_chest_a", (8.8 * PX, 4.8 * PX, 11.4 * PX),
                {"-Y": ml.mats["diamond_chest_front"], "default": dp},
                coll, self.chest, (0, 0, 0.2 * PX), bevel=0.008
            ))
            self.armor_objs.append(link_box(
                f"{name}_belt_a", (8.7 * PX, 4.7 * PX, 2.6 * PX), dp,
                coll, self.waist, (0, 0, 1.3 * PX), bevel=0.006
            ))

        # Head pivot at top of chest (z = 6px above chest = 24px total)
        self.head = add_empty(f"{name}_head", coll, self.chest, loc=(0, 0, 6 * PX))
        link_box(
            f"{name}_head_b", (8 * PX, 8 * PX, 8 * PX),
            {"-Y": ml.mats["hero_face"], "+Y": ml.mats["hero_hair"], "+Z": ml.mats["hero_hair"],
             "+X": ml.mats["hero_head_side"], "-X": ml.mats["hero_head_side"], "-Z": ml.mats["hero_skin"]},
            coll, self.head, (0, 0, 4 * PX)
        )
        # 2nd Outer 3D Skin Layer (fluffy hair bangs single quad + cap — signature modern SMP / JudeLow look!)
        link_plane(f"{name}_bangs", 8.65 * PX, 8.65 * PX, ml.mats["hero_bangs"],
                   coll, self.head, (0, -4.28 * PX, 4.05 * PX))
        link_box(f"{name}_hair_top", (8.7 * PX, 8.7 * PX, 2.2 * PX), ml.mats["hero_hair"],
                 coll, self.head, (0, 0, 7.25 * PX))
        link_box(f"{name}_hair_back", (8.7 * PX, 1.4 * PX, 6.2 * PX), ml.mats["hero_hair"],
                 coll, self.head, (0, 3.85 * PX, 4.9 * PX))

        # Subtle expressive 3D eyebrows (tucked neatly just above the 2x2 eyes!)
        self.brow_l = link_box(f"{name}_bl", (2.1 * PX, 0.30 * PX, 0.42 * PX), ml.mats["hero_brow"],
                               coll, self.head, (-1.9 * PX, -4.16 * PX, 4.35 * PX))
        self.brow_r = link_box(f"{name}_br", (2.1 * PX, 0.30 * PX, 0.42 * PX), ml.mats["hero_brow"],
                               coll, self.head, (1.9 * PX, -4.16 * PX, 4.35 * PX))

        # Sleek open-visor Diamond Helmet (shows 3D bangs & sapphire eyes cleanly!)
        if with_helmet and with_armor:
            self.helm_objs.append(link_box(
                f"{name}_helm", (9.2 * PX, 9.2 * PX, 9.0 * PX),
                {"-Y": ml.mats["diamond_helm_front"], "default": dp},
                coll, self.head, (0, 0.05 * PX, 4.25 * PX), bevel=0.010
            ))

        # 5-segment flowing curved hero cape (continuous UV crest, draped BACKWARD along +Y!)
        self.cape_segs = []
        parent = self.chest
        for i in range(5):
            seg = add_empty(f"{name}_cape_{i}", coll, parent,
                            loc=(0, 2.85 * PX if i == 0 else 0, 5.2 * PX if i == 0 else -3.0 * PX))
            v_hi = 1.0 - i / 5.0
            v_lo = 1.0 - (i + 1) / 5.0
            link_plane(f"{name}_capem_{i}", 9.2 * PX, 3.15 * PX, ml.mats["hero_cape"],
                       coll, seg, (0, 0, -1.52 * PX), v0=v_lo, v1=v_hi)
            self.cape_segs.append(seg)
            parent = seg

        # Bendy Arms (upper 6px + elbow hinge + lower 6px!)
        def make_arm(side):
            sx = -6.0 * PX if side == "R" else 6.0 * PX  # -X is character's right when facing -Y
            sh = add_empty(f"{name}_sh_{side}", coll, self.chest, loc=(sx, 0, 4.4 * PX))
            link_box(f"{name}_ua_{side}", (3.8 * PX, 3.8 * PX, 6.2 * PX), ml.mats["hero_hoodie"], coll, sh, (0, 0, -2.5 * PX))
            if with_armor:
                self.armor_objs.append(link_box(
                    f"{name}_pa_{side}", (4.7 * PX, 4.7 * PX, 5.2 * PX), dp, coll, sh, (0, 0, -1.4 * PX), bevel=0.008
                ))
            el = add_empty(f"{name}_el_{side}", coll, sh, loc=(0, 0, -5.2 * PX))
            link_box(f"{name}_la_{side}", (3.7 * PX, 3.7 * PX, 5.8 * PX), ml.mats["hero_hoodie"], coll, el, (0, 0, -2.6 * PX))
            link_box(f"{name}_hn_{side}", (3.6 * PX, 3.6 * PX, 2.0 * PX), ml.mats["hero_skin"], coll, el, (0, 0, -4.6 * PX))
            if with_armor:
                self.armor_objs.append(link_box(
                    f"{name}_br_{side}", (4.35 * PX, 4.35 * PX, 2.8 * PX), dp, coll, el, (0, 0, -3.1 * PX), bevel=0.006
                ))
            grip = add_empty(f"{name}_grip_{side}", coll, el, loc=(0, -0.8 * PX, -4.8 * PX))
            return sh, el, grip

        self.sh_r, self.el_r, self.grip_r = make_arm("R")
        self.sh_l, self.el_l, self.grip_l = make_arm("L")

        # Bendy Legs (upper 6px + knee hinge + lower 6px + diamond boots!)
        def make_leg(side):
            sx = -2.0 * PX if side == "R" else 2.0 * PX
            hip = add_empty(f"{name}_hip_{side}", coll, self.hips, loc=(sx, 0, 0))
            link_box(f"{name}_ul_{side}", (3.95 * PX, 3.95 * PX, 6.3 * PX), ml.mats["hero_pants"], coll, hip, (0, 0, -3.0 * PX))
            if with_armor:
                self.armor_objs.append(link_box(
                    f"{name}_th_{side}", (4.45 * PX, 4.45 * PX, 5.0 * PX), dp, coll, hip, (0, 0, -2.5 * PX), bevel=0.007
                ))
            kn = add_empty(f"{name}_kn_{side}", coll, hip, loc=(0, 0, -6.0 * PX))
            link_box(f"{name}_ll_{side}", (3.85 * PX, 3.85 * PX, 6.2 * PX), ml.mats["hero_pants"], coll, kn, (0, 0, -3.0 * PX))
            if with_armor:
                self.armor_objs.append(link_box(
                    f"{name}_bt_{side}", (4.65 * PX, 4.75 * PX, 4.2 * PX), dp, coll, kn, (0, -0.1 * PX, -3.9 * PX), bevel=0.008
                ))
            return hip, kn

        self.hip_r, self.kn_r = make_leg("R")
        self.hip_l, self.kn_l = make_leg("L")

        # Attach diamond sword & pickaxe (toggled via show_tool)
        # In _build_pixel_item, blade runs diagonal (+X, +Z) with handle at (0,0).
        # Rotating around Z by +90° points blade toward (-Y forward, +Z up) — exact vanilla Minecraft grip!
        self.sword = build_diamond_sword(f"{name}_sword", ml, coll, scale=1.12)
        self.sword.parent = self.grip_r
        self.sword.rotation_euler = (0.0, 0.0, -math.pi * 0.5)
        self.sword.location = (0, 0, 0)

        self.pick = build_diamond_pickaxe(f"{name}_pick", ml, coll, scale=1.12)
        self.pick.parent = self.grip_r
        self.pick.rotation_euler = (0.0, 0.0, -math.pi * 0.5)
        self.pick.hide_render = True

    def set_tool(self, tool):
        self.sword.hide_render = (tool != "sword")
        self.pick.hide_render = (tool != "pick")

    def set_helmet(self, show):
        for o in self.helm_objs:
            o.hide_render = not show

    def set_pose(self, t, hips_z=12 * PX, root_loc=None, root_rot=None,
                 waist=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0),
                 sh_r=(0, 0, 0), el_r=0.0, sh_l=(0, 0, 0), el_l=0.0,
                 hip_r=(0, 0, 0), kn_r=0.0, hip_l=(0, 0, 0), kn_l=0.0,
                 mood="focused", wind=1.0, cape_base=0.22):
        if root_loc is not None:
            self.root.location = root_loc
        if root_rot is not None:
            self.root.rotation_euler = root_rot
        self.hips.location.z = hips_z
        self.waist.rotation_euler = waist
        self.chest.rotation_euler = chest
        self.head.rotation_euler = head
        # Right-hand rule around +X for downward (-Z) limbs: -X rotates forward (-Y), +X rotates backward (+Y)!
        self.sh_r.rotation_euler = (-sh_r[0], sh_r[1], sh_r[2])
        self.el_r.rotation_euler = (-el_r, 0, 0)  # positive el_r bends forearm FORWARD toward -Y!
        self.sh_l.rotation_euler = (-sh_l[0], sh_l[1], sh_l[2])
        self.el_l.rotation_euler = (-el_l, 0, 0)
        self.hip_r.rotation_euler = (-hip_r[0], hip_r[1], hip_r[2])
        self.kn_r.rotation_euler = (kn_r, 0, 0)   # positive kn_r bends shin BACKWARD toward +Y!
        self.hip_l.rotation_euler = (-hip_l[0], hip_l[1], hip_l[2])
        self.kn_l.rotation_euler = (kn_l, 0, 0)

        tilt = {"calm": 0.04, "focused": 0.16, "fierce": 0.30}[mood]
        self.brow_l.rotation_euler = (0, tilt, 0)
        self.brow_r.rotation_euler = (0, -tilt, 0)

        # +X rotates downward (-Z) cape BACKWARD along +Y so it NEVER clips into chest/belly!
        for i, seg in enumerate(self.cape_segs):
            wave = math.sin(t * 5.2 - i * 0.72) * (0.07 + i * 0.025) * wind
            ang = max(0.28, cape_base + wave) if i == 0 else max(-0.08, wave * 0.75 + 0.08)
            seg.rotation_euler = (ang, 0, 0)


# =============================================================================
# 5. AUTHENTIC MINECRAFT MOBS
# =============================================================================
def build_creeper(name, ml, coll):
    root = add_empty(f"{name}_root", coll)
    cb, cf = ml.mats["creeper_body"], ml.mats["creeper_face"]
    body = link_box(f"{name}_b", (8 * PX, 4 * PX, 12 * PX), cb, coll, root, (0, 0, 12 * PX))
    head = link_box(f"{name}_h", (8 * PX, 8 * PX, 8 * PX), {"-Y": cf, "default": cb}, coll, root, (0, 0, 22 * PX))
    legs = []
    for (lx, ly) in [(-2 * PX, -4 * PX), (2 * PX, -4 * PX), (-2 * PX, 4 * PX), (2 * PX, 4 * PX)]:
        legs.append(link_box(f"{name}_l", (4 * PX, 4 * PX, 6 * PX), cb, coll, root, (lx, ly, 3 * PX)))
    return root, head, legs


def build_zombie(name, ml, coll):
    root = add_empty(f"{name}_root", coll)
    zs, zf = ml.mats["zombie_skin"], ml.mats["zombie_face"]
    link_box(f"{name}_t", (8 * PX, 4 * PX, 12 * PX), ml.mats["zombie_shirt"], coll, root, (0, 0, 18 * PX))
    link_box(f"{name}_h", (8 * PX, 8 * PX, 8 * PX), {"-Y": zf, "default": zs}, coll, root, (0, 0, 28 * PX))
    link_box(f"{name}_ar", (4 * PX, 4 * PX, 12 * PX), zs, coll, root, (-6 * PX, -5 * PX, 22 * PX), rot=(1.42, 0, 0))
    link_box(f"{name}_al", (4 * PX, 4 * PX, 12 * PX), zs, coll, root, (6 * PX, -5 * PX, 22 * PX), rot=(1.32, 0, 0))
    link_box(f"{name}_lr", (4 * PX, 4 * PX, 12 * PX), ml.mats["zombie_pants"], coll, root, (-2 * PX, 0, 6 * PX), rot=(0.2, 0, 0))
    link_box(f"{name}_ll", (4 * PX, 4 * PX, 12 * PX), ml.mats["zombie_pants"], coll, root, (2 * PX, 0, 6 * PX), rot=(-0.2, 0, 0))
    return root


def build_enderman(name, ml, coll):
    root = add_empty(f"{name}_root", coll)
    em, eye = ml.mats["enderman"], ml.mats["enderman_eye"]
    link_box(f"{name}_lr", (2 * PX, 2 * PX, 30 * PX), em, coll, root, (-2 * PX, 0, 15 * PX))
    link_box(f"{name}_ll", (2 * PX, 2 * PX, 30 * PX), em, coll, root, (2 * PX, 0, 15 * PX))
    link_box(f"{name}_t", (8 * PX, 4 * PX, 12 * PX), em, coll, root, (0, 0, 36 * PX))
    link_box(f"{name}_ar", (2 * PX, 2 * PX, 28 * PX), em, coll, root, (-5.2 * PX, 0, 28 * PX))
    link_box(f"{name}_al", (2 * PX, 2 * PX, 28 * PX), em, coll, root, (5.2 * PX, 0, 28 * PX))
    link_box(f"{name}_h", (8 * PX, 8 * PX, 8 * PX), em, coll, root, (0, 0, 46 * PX))
    link_box(f"{name}_el", (2.8 * PX, 0.3 * PX, 1.0 * PX), eye, coll, root, (-2.2 * PX, -4.12 * PX, 45.2 * PX))
    link_box(f"{name}_er", (2.8 * PX, 0.3 * PX, 1.0 * PX), eye, coll, root, (2.2 * PX, -4.12 * PX, 45.2 * PX))
    return root


def build_sheep(name, ml, coll):
    root = add_empty(f"{name}_root", coll)
    ww = ml.mats["white_wool"]
    link_box(f"{name}_b", (12 * PX, 16 * PX, 10 * PX), ww, coll, root, (0, 0, 12 * PX))
    head = link_box(f"{name}_h", (8 * PX, 8 * PX, 7 * PX), {"-Y": ml.mats["sheep_face"], "default": ww},
                    coll, root, (0, -10.5 * PX, 15 * PX))
    for (lx, ly) in [(-3.5 * PX, -5 * PX), (3.5 * PX, -5 * PX), (-3.5 * PX, 5 * PX), (3.5 * PX, 5 * PX)]:
        link_box(f"{name}_l", (4 * PX, 4 * PX, 8 * PX), ml.mats["sheep_leg"], coll, root, (lx, ly, 4 * PX))
    return root, head


# =============================================================================
# 6. OFFICIAL-MOJANG-STYLE 3D BLOCK LOGO ("AYRUX")
# =============================================================================
GLYPHS = {
    "A": [".###.", "#...#", "#####", "#...#", "#...#"],
    "Y": ["#...#", ".#.#.", "..#..", "..#..", "..#.."],
    "R": ["####.", "#...#", "####.", "#..#.", "#...#"],
    "U": ["#...#", "#...#", "#...#", "#...#", ".###."],
    "X": ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
}


def build_logo_letter(ch, ml, coll, cell=0.40, depth=0.72):
    """Build ONE iconic Minecraft-title-style letter with unified continuous molten-gold
    gradient UV across its front face + crisp beveled edges + heavy dark obsidian backing!"""
    pat = GLYPHS[ch]
    occ = {(x, y) for y in range(5) for x in range(5) if pat[y][x] == "#"}
    root = add_empty(f"letter_{ch}", coll)

    def make_layer(nm, z_off, d, expand, front_mat, side_mat, global_uv=True):
        verts, polys, p_mats, uvs = [], [], [], []
        mats = [front_mat, side_mat]
        for (x, y) in occ:
            x0 = (x - 2.5) * cell - expand
            x1 = (x - 1.5) * cell + expand
            z0 = (2.0 - y) * cell - expand
            z1 = (3.0 - y) * cell + expand
            y0 = z_off - d * 0.5
            y1 = z_off + d * 0.5
            u0, u1 = (x / 5.0, (x + 1) / 5.0) if global_uv else (0.0, 1.0)
            v0, v1 = ((4 - y) / 5.0, (5 - y) / 5.0) if global_uv else (0.0, 1.0)
            for corners, check, mi in [
                (((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)), None, 0),
                (((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)), None, 1),
                (((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)), (x + 1, y), 1),
                (((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)), (x - 1, y), 1),
                (((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), (x, y - 1), 1),
                (((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0)), (x, y + 1), 1),
            ]:
                if check is not None and check in occ:
                    continue
                b = len(verts)
                verts.extend(corners)
                polys.append((b, b + 1, b + 2, b + 3))
                p_mats.append(mi)
                if mi == 0:
                    uvs.extend(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
                else:
                    uvs.extend(((0, 0), (1, 0), (1, 1), (0, 1)))
        mesh = bpy.data.meshes.new(nm)
        mesh.from_pydata(verts, [], polys)
        for m in mats:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", p_mats)
        uvl = mesh.uv_layers.new(name="UVMap")
        uvl.data.foreach_set("uv", [c for uv in uvs for c in uv])
        mesh.update()
        o = bpy.data.objects.new(nm, mesh)
        o.parent = root
        coll.objects.link(o)
        return o

    # Heavy dark obsidian shadow-extruded border + sleek glowing molten-gold front plate (zero z-fight ticks!)
    make_layer(f"l_{ch}_gold", -0.18, depth * 0.62, 0.0, ml.mats["logo_gold"], ml.mats["logo_side"], True)
    make_layer(f"l_{ch}_obs", 0.36, depth * 0.88, 0.055, ml.mats["logo_obsidian"], ml.mats["logo_obsidian"], False)
    return root


# =============================================================================
# 7. AUTHENTIC MINECRAFT ARCHITECTURE (TREES, VILLAGE HOUSE, LANTERN, CLOUDS)
# =============================================================================
def place_tree(vw, x, y, z, kind="oak", rng=None):
    rng = rng or random.Random(x * 73 + y * 137)
    if kind == "spruce":
        h = rng.randint(6, 8)
        for dz in range(h):
            vw.set(x, y, z + dz, "spruce_log")
        tiers = [(h, 0), (h - 1, 1), (h - 2, 1), (h - 3, 2), (h - 4, 1), (h - 5, 2)]
        for tz, r in tiers:
            for dx in range(-r, r + 1):
                for dy in range(-r, r + 1):
                    if r > 0 and abs(dx) == r and abs(dy) == r:
                        continue
                    if (dx, dy) != (0, 0) or tz >= h:
                        vw.set(x + dx, y + dy, z + tz, "spruce_leaves")
        return
    log = "birch_log" if kind == "birch" else "oak_log"
    h = rng.randint(4, 5)
    for dz in range(h):
        vw.set(x, y, z + dz, log)
    for dz in [h - 2, h - 1]:
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                if abs(dx) == 2 and abs(dy) == 2 and rng.random() < 0.7:
                    continue
                if (dx, dy) != (0, 0):
                    vw.set(x + dx, y + dy, z + dz, "oak_leaves")
    for dz in [h, h + 1]:
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                if dz == h + 1 and abs(dx) == 1 and abs(dy) == 1:
                    continue
                vw.set(x + dx, y + dy, z + dz, "oak_leaves")


def place_village_house(vw, x, y, z):
    """Authentic cozy Minecraft plains cottage (7x6 footprint, cobblestone base, white wool walls,
    oak log corners, warm lit windows, pitched spruce plank roof, chimney)."""
    # Cobblestone foundation (anchored down into slope so it never floats!)
    vw.fill(x, y, z - 4, x + 6, y + 5, z, "cobble")
    # White wool walls + oak corner logs
    vw.fill(x, y, z + 1, x + 6, y + 5, z + 3, "white_wool")
    vw.fill(x + 1, y + 1, z + 1, x + 5, y + 4, z + 3, None)
    for cx in (x, x + 6):
        for cy in (y, y + 5):
            vw.fill(cx, cy, z, cx, cy, z + 3, "oak_log")
    # Horizontal top oak beam
    vw.fill(x, y, z + 3, x + 6, y, z + 3, "oak_planks")
    vw.fill(x, y + 5, z + 3, x + 6, y + 5, z + 3, "oak_planks")
    # Warm glowing windows on all visible faces
    for wx in (x + 1, x + 5):
        vw.set(wx, y, z + 2, "window_lit")
        vw.set(wx, y + 5, z + 2, "window_lit")
    vw.set(x + 3, y, z + 1, "spruce_planks")
    vw.set(x + 3, y, z + 2, "spruce_planks")
    for wy in (y + 2, y + 3):
        vw.set(x, wy, z + 2, "window_lit")
        vw.set(x + 6, wy, z + 2, "window_lit")
    # Overhanging pitched spruce roof
    for step in range(4):
        rz = z + 3 + step
        vw.fill(x - 1, y - 1 + step, rz, x + 7, y - 1 + step, rz, "spruce_planks")
        vw.fill(x - 1, y + 6 - step, rz, x + 7, y + 6 - step, rz, "spruce_planks")
        if step < 3:
            vw.fill(x, y + step, rz, x, y + 5 - step, rz, "oak_planks")
            vw.fill(x + 6, y + step, rz, x + 6, y + 5 - step, rz, "oak_planks")
    vw.fill(x - 1, y + 2, z + 6, x + 7, y + 3, z + 6, "spruce_planks")
    # Stone chimney
    vw.fill(x + 5, y + 4, z + 4, x + 5, y + 4, z + 8, "cobble")


def build_lantern(name, loc, ml, coll, soul=False, chain_h=0.0):
    root = add_empty(name, coll, loc=loc)
    m = ml.mats["soul_lantern" if soul else "lantern"]
    link_box(f"{name}_b", (6 * PX, 6 * PX, 7 * PX), m, coll, root, (0, 0, 3.5 * PX))
    link_box(f"{name}_t", (4 * PX, 4 * PX, 2 * PX), ml.mats["iron_dark"], coll, root, (0, 0, 7.8 * PX))
    if chain_h > 0:
        link_box(f"{name}_c", (1.2 * PX, 1.2 * PX, chain_h), ml.mats["iron_dark"], coll, root, (0, 0, 8.5 * PX + chain_h * 0.5))
    return root
