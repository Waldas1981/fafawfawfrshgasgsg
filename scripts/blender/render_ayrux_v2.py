"""Ayrux Minecraft Intro v2.0 — Blender 4.5.9 LTS Cycles + AgX + Nishita Sky + OIDN.

JudeLow / Mine-imator 2.0 inspired cinematic remake:
  - True path-traced global illumination & soft shadows (Cycles CPU + OpenImageDenoise)
  - Physical Nishita sunrise sky + per-shot Mist aerial perspective + Compositor Fog Glow
  - Real shallow Depth of Field on close-ups & crisp Nearest/Closest Jappa 16x16 PBR textures
  - Bendy-limb 2-layer SMP HeroRig with 3D hair bangs & animated enchanted diamond armor
  - 9 synchronized shots across 15.000s (matches src/audio/orchestralSynth.ts beat drops)
"""

import argparse
import math
import os
import random
import sys
import time
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from mc_kit import (
    HeroRig, MatLib, PX, VoxelWorld, add_empty, build_creeper, build_cross_sprites,
    build_diamond_gem, build_diamond_sword, build_emerald_gem, build_enderman,
    build_lantern, build_logo_letter, build_oak_stick, build_sheep, build_slash_arc,
    build_zombie, link_box, link_plane, place_tree, place_village_house,
)


# =============================================================================
# EASING & HELPERS
# =============================================================================
def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def lerp(a, b, t):
    return a + (b - a) * t


def vlerp(a, b, t):
    return Vector((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t))


def smooth(t):
    t = clamp(t)
    return t * t * (3.0 - 2.0 * t)


def ease_out_cubic(t):
    t = clamp(t)
    return 1.0 - (1.0 - t) ** 3


def ease_in_cubic(t):
    t = clamp(t)
    return t ** 3


def ease_out_back(t, s=1.55):
    t = clamp(t) - 1.0
    return 1.0 + t * t * ((s + 1.0) * t + s)


def impact_shake(t, t0, amp=0.14, dur=0.42):
    dt = t - t0
    if dt < 0.0 or dt > dur:
        return Vector((0, 0, 0))
    d = math.exp(-dt * 8.5) * amp
    return Vector((math.sin(dt * 74.0) * d, math.cos(dt * 59.0) * d * 0.4, math.cos(dt * 88.0) * d * 0.85))


def new_coll(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def add_light(name, kind, loc, energy, color, coll, size=1.0, rot=(0, 0, 0)):
    ld = bpy.data.lights.new(name, type=kind)
    ld.energy = energy
    ld.color = color
    if kind == "POINT":
        ld.shadow_soft_size = size
    elif kind == "AREA":
        ld.size = size
    elif kind == "SUN":
        ld.angle = math.radians(size)
    o = bpy.data.objects.new(name, ld)
    o.location = loc
    o.rotation_euler = rot
    coll.objects.link(o)
    return o


def set_cam(cam, pos, target, lens=35.0, roll=0.0, fstop=None, focus_dist=None):
    cam.location = pos
    direction = Vector(target) - Vector(pos)
    rot_q = direction.to_track_quat("-Z", "Y")
    cam.rotation_euler = rot_q.to_euler()
    if roll:
        cam.rotation_euler.rotate_axis("Z", roll)
    cam.data.lens = lens
    if fstop is not None:
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = focus_dist if focus_dist is not None else direction.length
        cam.data.dof.aperture_fstop = fstop
    else:
        cam.data.dof.use_dof = False


def set_coll_vis(colls, active_name):
    for nm, c in colls.items():
        hide = (nm != active_name)
        for o in list(c.objects):
            if o.hide_render != hide:
                o.hide_render = hide


# =============================================================================
# STAGE 1 & 2: WIDE LUSH MINECRAFT SUNRISE VALLEY (OPEN PLAINS + VILLAGE + PEAKS)
# =============================================================================
def build_valley_stage(ml):
    c = new_coll("valley")
    vw = VoxelWorld()
    rng = random.Random(101)
    WATER_Z = 2

    def height_at(x, y):
        # Broad, gentle sweeping green valley — NO ugly steep muddy walls!
        rc = math.sin(y * 0.085) * 4.5 + 1.5  # winding river centerline
        rd = abs(x - rc)
        # Soft valley floor rising smoothly toward left/right edges
        valley = max(0.0, (rd - 3.6)) * 0.14
        roll = math.sin(x * 0.11) * math.cos(y * 0.09) * 1.4 + math.sin((x + y) * 0.06) * 0.9
        # Dramatic flat grassy hero overlook cliff centered at (x=-5, y=-2), top at z=8!
        cd = math.hypot((x + 5.5) * 0.72, (y + 2.0) * 0.65)
        cliff = 0.0
        if cd < 8.5:
            cliff = 5.4 * smooth(clamp((8.5 - cd) / 5.0))
        # Distant majestic Minecraft 1.18 Jagged Peaks behind valley (clean sky headroom above!)
        mtn = 0.0
        if y > 22:
            mf = smooth(clamp((y - 22) / 22.0))
            ridge = abs(math.sin(x * 0.095 + 0.6)) * 11.5 + abs(math.cos(x * 0.17 - 0.8)) * 5.5
            # Wide glorious sunrise valley saddle right near x = 2!
            saddle = 1.0 - 0.72 * math.exp(-((x - 2.0) / 17.0) ** 2)
            mtn = (4.0 + ridge * saddle) * mf
        # River carve
        h = 2.6 + valley + roll + cliff + mtn
        if rd < 3.4 and cd > 6.5 and y < 28:
            h -= (1.0 - rd / 3.4) * 3.0
        return int(round(h)), rc, rd

    grass_pts, poppy_pts, dand_pts, cane_pts = [], [], [], []
    for y in range(-22, 48):
        for x in range(-36, 38):
            h, rc, rd = height_at(x, y)
            if y > 26:
                # Towering clean stone Jagged Peaks crowned with thick crisp snow (NO brown dirt stripes!)
                top_b = "snow" if h >= 12 else "stone"
                z_lo = max(WATER_Z, h - 8)
                for z in range(z_lo, h):
                    vw.set(x, y, z, "snow" if (h >= 14 and z >= h - 2) else "stone")
                vw.set(x, y, h, top_b)
                continue
            if h < WATER_Z:
                vw.set(x, y, h, "sand")
                for z in range(h + 1, WATER_Z + 1):
                    vw.set(x, y, z, "water")
                continue
            # Solid visible skirt (3 blocks deep; stone on cliff edges!)
            is_cliff_face = math.hypot((x + 5.5) * 0.72, (y + 2.0) * 0.65) < 9.2
            z_min = h - (5 if is_cliff_face else 2)
            for z in range(z_min, h):
                vw.set(x, y, z, "stone" if (is_cliff_face and z <= h - 2) else "dirt")
            top_b = "sand" if (h == WATER_Z and rd < 5.0) else ("snow" if h >= 15 else "grass")
            vw.set(x, y, h, top_b)
            # Crisp lush flowers & grass (keep hero overlook pad clean!)
            if top_b == "grass" and y < 24 and math.hypot(x + 5.5, y + 2.0) > 2.8:
                r = rng.random()
                if r < 0.085:
                    grass_pts.append((x + 0.5, y + 0.5, h + 1, rng.uniform(0.55, 0.85)))
                elif r < 0.102:
                    poppy_pts.append((x + 0.5, y + 0.5, h + 1, 0.72))
                elif r < 0.118:
                    dand_pts.append((x + 0.5, y + 0.5, h + 1, 0.65))
            if top_b == "sand" and h == WATER_Z and abs(rd - 3.6) < 1.1 and rng.random() < 0.09:
                cane_pts.append((x + 0.5, y + 0.5, h + 1, rng.choice([1.4, 2.1])))

    # Flatten hero overlook pad at (-6..-4, -3..-1) strictly at z=8 so top surface is z=9.0!
    for py in range(-4, 1):
        for px in range(-7, -3):
            for z in range(4, 9):
                vw.set(px, py, z, "stone" if z <= 6 else ("dirt" if z == 7 else "grass"))

    # Authentic Minecraft arched oak & cobblestone bridge crossing the river at y = 8..10!
    for bx in range(-2, 11):
        arc = 1 if (1 <= bx <= 7) else 0
        bz = WATER_Z + 1 + arc
        for by in (8, 9, 10):
            vw.set(bx, by, bz, "oak_planks")
        if bx in (-1, 4, 9):
            for by in (8, 10):
                for z in range(1, bz + 2):
                    vw.set(bx, by, z, "oak_log")

    # Cozy Minecraft plains village cottage nestled on the sunlit east bank!
    hx, hy = 12, 10
    hz = 4
    place_village_house(vw, hx, hy, hz)
    # Second smaller cottage on the gentle west meadow
    place_village_house(vw, -22, 11, 5)
    # Warm point light near cottages & bridge
    add_light("v_house_l", "POINT", (15, 9, 7.5), 140, (1.0, 0.72, 0.32), c, size=0.6)
    add_light("v_bridge_l", "POINT", (4.5, 9.5, 6.2), 95, (1.0, 0.76, 0.36), c, size=0.5)
    build_lantern("v_lan1", (4.5, 8.5, 6.0), ml, c)
    build_lantern("v_lan2", (4.5, 10.5, 6.0), ml, c)

    # Hand-placed oak, birch & tall spruce trees (framing valley, NEVER blocking hero/sunrise!)
    trees = [
        (-13, 3, "oak"), (-16, -2, "birch"), (-19, 6, "spruce"), (-11, 14, "oak"), (-16, 18, "spruce"),
        (-6, 17, "birch"), (-25, 4, "spruce"), (-27, 15, "oak"),
        (10, 2, "birch"), (15, -3, "oak"), (20, 4, "oak"), (23, 14, "spruce"), (14, 21, "spruce"),
        (7, 20, "oak"), (26, 9, "birch"), (18, 19, "oak"), (-11, -10, "oak"), (11, -9, "spruce"),
    ]
    for (tx, ty, tk) in trees:
        th, _, _ = height_at(tx, ty)
        if th >= WATER_Z + 1:
            place_tree(vw, tx, ty, th + 1, tk, rng)

    # Crisp fluffy blocky Minecraft clouds high across the sunrise sky
    cloud_spots = [(-22, 24, 29, 8, 5), (14, 28, 31, 9, 5), (-4, 38, 34, 10, 6), (26, 16, 27, 7, 4), (-30, 12, 28, 7, 4)]
    for (cx, cy, cz, cw, cd) in cloud_spots:
        vw.fill(cx, cy, cz, cx + cw, cy + cd, cz, "cloud")

    vw.build_object("valley_world", ml, c)
    build_cross_sprites("v_grass", ml.mats["short_grass"], grass_pts, c, 0.82)
    build_cross_sprites("v_poppy", ml.mats["poppy"], poppy_pts, c, 0.72)
    build_cross_sprites("v_dand", ml.mats["dandelion"], dand_pts, c, 0.68)
    build_cross_sprites("v_cane", ml.mats["sugar_cane"], cane_pts, c, 0.88)

    # Two cute grazing Minecraft sheep standing squarely ON top of the grass blocks!
    sh1, sh1h = build_sheep("sheep1", ml, c)
    s1h, _, _ = height_at(9, 4)
    sh1.location = (9.5, 4.5, s1h + 1.0)
    sh1.rotation_euler = (0, 0, -0.7)
    sh2, sh2h = build_sheep("sheep2", ml, c)
    s2h, _, _ = height_at(-10, 6)
    sh2.location = (-10.2, 6.5, s2h + 1.0)
    sh2.rotation_euler = (0, 0, 1.2)

    # Ayrux hero standing proudly on the overlook pad (-5.0, -1.5, 9.0)
    hero = HeroRig("hero_v", ml, c, with_helmet=True, with_armor=True)
    # Soft warm golden sunlight rim light for Shot 2 armor hero close-up!
    rim = add_light("v_hero_rim", "AREA", (-3.2, 1.4, 11.4), 85, (1.0, 0.78, 0.42), c, size=2.2)
    rim.rotation_euler = (math.radians(-62), 0, math.radians(-35))
    fill = add_light("v_hero_fill", "AREA", (-7.4, -4.6, 10.6), 38, (0.68, 0.86, 1.0), c, size=2.8)
    fill.rotation_euler = (math.radians(68), 0, math.radians(38))
    return c, {"hero": hero, "sh1h": sh1h, "sh2h": sh2h, "rim": rim, "fill": fill}


# =============================================================================
# STAGE 3: TOWERING MINECRAFT FLOATING ISLANDS & EMERALD RAVINE DIVE
# =============================================================================
def build_islands_stage(ml):
    c = new_coll("islands")
    vw = VoxelWorld()
    rng = random.Random(202)
    vine_pts = []

    def add_island(cx, cy, cz, rx, ry, depth, has_tree=True, has_water=False):
        for dx in range(-rx, rx + 1):
            for dy in range(-ry, ry + 1):
                d = math.hypot(dx / rx, dy / ry)
                if d > 1.0 + rng.uniform(-0.08, 0.08):
                    continue
                col_d = max(1, int((1.0 - d ** 1.6) * depth + rng.uniform(-0.8, 0.8)))
                for dz in range(col_d):
                    b = "grass" if dz == 0 else ("dirt" if dz <= 2 else ("mossy_cobble" if rng.random() < 0.22 else "stone"))
                    vw.set(cx + dx, cy + dy, cz - dz, b)
                if d > 0.78 and rng.random() < 0.24:
                    vine_pts.append((cx + dx + 0.5, cy + dy + 0.5, cz - col_d - 2.2, 2.4))
        if has_tree:
            place_tree(vw, cx, cy, cz + 1, rng.choice(["oak", "birch"]), rng)
        if has_water:
            for z in range(cz - depth - 20, cz + 1):
                vw.set(cx + rx - 1, cy, z, "water")

    # Launch island (Ayrux leaps forward toward +Y & down!)
    add_island(0, -10, 18, 4, 4, 6, has_tree=False)
    # Framing monumental floating islands flanking the dive tunnel!
    add_island(-11, 2, 14, 6, 5, 11, has_tree=True, has_water=True)
    add_island(12, 4, 12, 6, 6, 12, has_tree=True)
    add_island(-9, 17, 6, 5, 5, 9, has_tree=True)
    add_island(10, 19, 3, 6, 5, 10, has_tree=True, has_water=True)
    add_island(0, 29, -4, 7, 5, 8, has_tree=False)
    # Fluffy bright sky clouds hugging the outer rim (never blocking camera!)
    for (cx, cy, cz, cw, cd) in [(-24, 14, 22, 9, 6), (20, 12, 20, 9, 6), (-22, 28, 10, 10, 6), (18, 28, 8, 10, 6)]:
        vw.fill(cx, cy, cz, cx + cw, cy + cd, cz, "cloud")
    # Glowing emerald chasm rim far below
    for dx in range(-12, 13):
        for dy in range(-4, 24):
            d = math.hypot(dx, dy - 10)
            if 5.5 < d < 11.5:
                vw.set(dx, dy, -16, "emerald_ore" if rng.random() < 0.25 else "deepslate")
    vw.build_object("islands_world", ml, c)
    build_cross_sprites("is_vines", ml.mats["vine"], vine_pts, c, 0.95)
    add_light("is_em_glow", "POINT", (0, 10, -12), 4500, (0.14, 0.96, 0.52), c, size=4.0)
    hero = HeroRig("hero_i", ml, c, with_helmet=True, with_armor=True)
    return c, {"hero": hero}


# =============================================================================
# STAGE 4 & 5: LUSH EMERALD CATHEDRAL CAVE & MINING
# =============================================================================
def build_cave_stage(ml):
    c = new_coll("cave")
    vw = VoxelWorld()
    rng = random.Random(303)
    gb_pts, drip_pts, lily_pts = [], [], []
    # Vaulted underground cavern (x: -12..12, y: -12..16, z: -2..12)
    for y in range(-12, 16):
        for x in range(-12, 13):
            r = math.hypot(x * 0.92, (y - 2.0) * 0.82)
            # Floor: dark reflective emerald pool surrounding central chiseled-deepslate pedestal!
            if r < 3.6:
                vw.set(x, y, -1, "chiseled_deepslate" if (abs(x) + abs(y)) % 2 == 0 else "deepslate_bricks")
                if r > 2.9 and rng.random() < 0.45:
                    vw.set(x, y, -1, "moss")
            elif r < 10.5:
                vw.set(x, y, -2, "deepslate")
                vw.set(x, y, -1, "water")
                if 4.5 < r < 8.0 and rng.random() < 0.08:
                    lily_pts.append((x + 0.5, y + 0.5, 0.03, 0.01))
            else:
                wh = int(6 + (r - 10.5) * 3.0)
                for z in range(-1, min(13, wh)):
                    b = "emerald_ore" if rng.random() < 0.075 else ("diamond_ore" if rng.random() < 0.025 else ("moss" if z > 6 and rng.random() < 0.35 else "deepslate"))
                    vw.set(x, y, z, b)
            # Mossy ceiling with bright skylight hole right above the hero pedestal (r < 2.9)!
            if r < 14.5 and r > 2.9:
                cz = int(11 - max(0.0, r - 6.0) * 0.7)
                vw.set(x, y, cz, "moss" if rng.random() < 0.74 else "deepslate")
                if r < 9.5 and rng.random() < 0.14:
                    gb_pts.append((x + 0.5, y + 0.5, cz - 2.6, 2.6))
                elif r < 9.0 and rng.random() < 0.06:
                    drip_pts.append((x + 0.5, y + 0.5, cz - 1.2, 1.2))
    # Close upper back wall behind the archway so no flat rectangle peeks through
    vw.fill(-12, 14, 0, 12, 14, 12, "deepslate")
    # Extra lush framing glow-berry drapes visible in Shot 4 top corners!
    for (gx, gy, gz) in [(-4.2, 1.8, 5.2), (-2.8, 3.2, 5.6), (3.2, 2.2, 5.4), (4.6, 3.6, 4.9), (-1.4, 4.8, 5.8), (1.8, 5.2, 5.5)]:
        gb_pts.append((gx, gy, gz - 2.4, 2.4))
    # Mining pedestal & Deepslate Emerald Ore vein at x=4..7, y=2..5 (Shot 5!)
    vw.fill(3, 1, -1, 7, 5, -1, "deepslate_bricks")
    vw.fill(6, 2, 0, 7, 5, 3, "deepslate")
    vw.set(6, 3, 2, "emerald_ore")
    vw.set(6, 4, 1, "emerald_ore")
    vw.set(6, 2, 1, "moss")
    # Tall faceted Minecraft emerald block crystal spires framing the cavern!
    spires = [(-6, 7, 5), (-7, 5, 3), (6, 9, 6), (7, 7, 3), (-4, 11, 4), (3, 11, 5)]
    for (sx, sy, sh) in spires:
        for z in range(0, sh):
            vw.set(sx, sy, z, "emerald_block")
    # Ancient mossy deepslate archway behind pedestal
    for ax in (-5, 5):
        vw.fill(ax, 10, 0, ax, 10, 6, "deepslate_bricks")
    vw.fill(-5, 10, 6, 5, 10, 6, "mossy_cobble")
    vw.build_object("cave_world", ml, c)
    build_cross_sprites("c_gb", ml.mats["glow_berries"], gb_pts, c, 0.85)
    build_cross_sprites("c_drip", ml.mats["dripstone"], drip_pts, c, 0.72)

    # Target shatter ore block at (5.5, 3.5, 1.0) + burst chips / gems / XP orbs for Shot 5!
    ore_blk = link_box("mine_ore", (1.0, 1.0, 1.0), ml.mats["emerald_ore"], c, loc=(5.5, 3.5, 0.5))
    chips, gems, xps = [], [], []
    for i in range(18):
        ch = link_box(f"chip_{i}", (0.19, 0.19, 0.19),
                      ml.mats["emerald_block" if i % 3 == 0 else "deepslate"], c)
        ang = rng.uniform(-math.pi, math.pi)
        chips.append((ch, Vector((math.cos(ang) * 2.2 - 1.6, math.sin(ang) * 2.2 - 1.2, rng.uniform(2.5, 5.2)))))
    for i in range(5):
        g = build_emerald_gem(f"egem_{i}", ml, c, scale=0.85)
        gems.append((g, Vector((-1.4 - i * 0.28, -1.0 + (i - 2) * 0.5, 3.2 + i * 0.4))))
    for i in range(8):
        x = link_box(f"xp_{i}", (0.14, 0.14, 0.14), ml.mats["xp_orb"], c)
        xps.append((x, Vector((-0.9 - rng.random() * 1.4, -0.8 + rng.uniform(-1.2, 1.2), 2.2 + rng.random() * 2.4))))

    # Landing dust puffs for Shot 4
    dusts = []
    for i in range(16):
        d = link_box(f"cdust_{i}", (0.34, 0.34, 0.34), ml.mats["dust"], c)
        a = (i / 16.0) * math.tau
        dusts.append((d, a))

    # Lanterns + cool skylight shaft + warm glow-berry bounce + crisp emerald crystal fill
    build_lantern("c_l1", (-2.6, 3.8, 0.0), ml, c)
    build_lantern("c_l2", (2.6, 3.8, 0.0), ml, c)
    build_lantern("c_l3", (4.5, 5.4, 2.2), ml, c, chain_h=4.0)
    sky_s = add_light("c_skylight", "AREA", (0, 2.0, 12.2), 680, (0.68, 0.90, 1.0), c, size=3.4)
    add_light("c_em_l", "POINT", (-5.5, 7.0, 3.0), 190, (0.12, 0.95, 0.48), c, size=1.4)
    add_light("c_em_r", "POINT", (5.5, 8.5, 3.5), 190, (0.12, 0.95, 0.48), c, size=1.4)
    add_light("c_warm1", "POINT", (-2.2, 3.4, 1.2), 95, (1.0, 0.72, 0.32), c, size=0.6)
    add_light("c_warm2", "POINT", (3.6, 2.2, 1.8), 115, (1.0, 0.76, 0.38), c, size=0.7)
    add_light("c_front", "AREA", (0, -4.5, 2.8), 55, (0.58, 0.88, 0.78), c, size=3.2).rotation_euler = (math.radians(72), 0, 0)

    hero = HeroRig("hero_c", ml, c, with_helmet=True, with_armor=True)
    return c, {"hero": hero, "ore": ore_blk, "chips": chips, "gems": gems, "xps": xps, "dusts": dusts}


# =============================================================================
# STAGE 6: COZY FIRELIT MINECRAFT CRAFTING WORKSHOP
# =============================================================================
def build_craft_stage(ml):
    c = new_coll("craft")
    vw = VoxelWorld()
    # Warm cozy oak-and-deepslate cabin room (x: -5..5, y: -4..5, z: -1..6)
    vw.fill(-5, -4, -1, 5, 5, -1, "oak_planks")
    vw.fill(-5, 4, 0, 5, 4, 5, "deepslate_bricks")
    vw.fill(-5, -4, 0, -5, 4, 5, "oak_planks")
    vw.fill(5, -4, 0, 5, 4, 5, "oak_planks")
    vw.fill(-5, -4, 5, 5, 4, 5, "spruce_planks")
    # Framing oak-log pillars & beams
    for px in (-4, 4):
        vw.fill(px, 3, 0, px, 3, 4, "oak_log")
    vw.fill(-4, 3, 4, 4, 3, 4, "oak_log")
    # Rich colorful bookshelves along left & right back walls!
    vw.fill(-3, 3, 0, -2, 3, 2, "bookshelf")
    vw.fill(2, 3, 0, 3, 3, 2, "bookshelf")
    # Glowing lit furnace right beside the crafting table!
    vw.set(-1, 3, 0, "furnace")
    vw.set(1, 3, 0, "cobble")
    # Hero crafting table dead center at (0, 0, 0) -> top surface at z = 1.0!
    vw.set(0, 0, 0, "crafting_table")
    vw.build_object("craft_world", ml, c)

    # Classic Minecraft chest with iron latch on right side
    link_box("cr_chest", (0.88, 0.88, 0.86),
             {"-Y": ml.mats["chest_front"], "default": ml.mats["chest_side"]}, c, loc=(1.5, 2.8, 0.43))
    # Hanging glowing lantern above the crafting table
    build_lantern("cr_lan", (0.5, 0.5, 3.0), ml, c, chain_h=1.9)
    # Ingredient items (2 diamonds + 1 oak stick) & forged enchanted diamond sword!
    d1 = build_diamond_gem("cr_d1", ml, c, scale=0.72)
    d2 = build_diamond_gem("cr_d2", ml, c, scale=0.72)
    st = build_oak_stick("cr_st", ml, c, scale=0.72)
    sw = build_diamond_sword("cr_sw", ml, c, scale=1.22)
    # Floating SGA enchanting runes (clean single-quad planes, zero mirrored border!)
    runes = []
    for i in range(10):
        r = link_plane(f"cr_rune_{i}", 0.22, 0.22, ml.mats[f"rune_{i % 4}"], c)
        runes.append(r)

    # Cozy golden-orange firelight + soft cool cyan enchantment glow + crisp face key!
    add_light("cr_warm", "POINT", (0.5, 0.2, 2.8), 165, (1.0, 0.74, 0.36), c, size=0.6)
    add_light("cr_furn", "POINT", (-0.5, 2.2, 0.6), 130, (1.0, 0.44, 0.10), c, size=0.5)
    add_light("cr_face", "AREA", (0.8, -2.6, 2.1), 55, (1.0, 0.88, 0.72), c, size=2.2).rotation_euler = (math.radians(78), 0, math.radians(15))
    sw_l = add_light("cr_sw_l", "POINT", (0.5, 0.4, 1.85), 0.0, (0.35, 0.96, 1.0), c, size=0.5)

    # Hero without helmet here so viewer sees those gorgeous 3D hair bangs & warm eyes up close!
    hero = HeroRig("hero_cr", ml, c, with_helmet=False, with_armor=True)
    hero.set_tool("none")
    return c, {"hero": hero, "d1": d1, "d2": d2, "st": st, "sw": sw, "runes": runes, "sw_l": sw_l}


# =============================================================================
# STAGE 7: NETHER BASTION BRIDGE COMBAT
# =============================================================================
def build_fight_stage(ml):
    c = new_coll("fight")
    vw = VoxelWorld()
    rng = random.Random(404)
    # Wide polished blackstone-brick bastion bridge (x: -5..5, y: -6..14, z: -1)
    for y in range(-6, 14):
        for x in range(-5, 6):
            vw.set(x, y, -1, "gilded_blackstone" if (abs(x) == 4 and y % 4 == 0) else "blackstone_bricks")
            if abs(x) == 5 and y % 3 == 0:
                vw.set(x, y, 0, "crying_obsidian" if y % 6 == 0 else "blackstone_bricks")
    # Towering glowing Obsidian & Nether Portal behind the bridge at y = 11!
    for z in range(0, 7):
        vw.set(-3, 11, z, "crying_obsidian" if z % 2 == 0 else "obsidian")
        vw.set(3, 11, z, "crying_obsidian" if z % 2 == 1 else "obsidian")
    for x in range(-3, 4):
        vw.set(x, 11, 7, "obsidian")
        vw.set(x, 11, 0, "obsidian")
    # Pouring lava waterfall column on the right flank (warm orange bounce!)
    for z in range(-6, 11):
        vw.set(8, 9, z, "lava")
        vw.set(9, 9, z, "lava")
        vw.set(7, 10, z, "netherrack")
        vw.set(10, 10, z, "netherrack")
    # Glowing lava lake below
    vw.fill(-16, -2, -5, 16, 18, -5, "lava")
    # Distant pillar for Enderman
    vw.fill(-9, 10, -4, -7, 12, 0, "blackstone_bricks")
    vw.build_object("fight_world", ml, c)

    # Translucent glowing Nether Portal single quad
    link_plane("f_portal", 5.2, 6.2, ml.mats["nether_portal"], c, loc=(0.5, 11.5, 4.0))
    # Soul lanterns flanking the bridge
    build_lantern("f_sl1", (-4.5, 3.5, 1.0), ml, c, soul=True)
    build_lantern("f_sl2", (5.5, 3.5, 1.0), ml, c, soul=True)
    build_lantern("f_sl3", (-4.5, 8.5, 1.0), ml, c, soul=True)
    build_lantern("f_sl4", (5.5, 8.5, 1.0), ml, c, soul=True)

    # Sleek smooth tapered curved Minecraft combat slash arc crescent!
    slash_root = add_empty("f_slash", c)
    s_outer = build_slash_arc("f_slash_cyan", ml.mats["slash_glow"], c, r_outer=2.15, r_inner=1.35)
    s_inner = build_slash_arc("f_slash_gold", ml.mats["slash_gold"], c, r_outer=2.02, r_inner=1.72)
    s_outer.parent = slash_root
    s_inner.parent = slash_root
    s_inner.location = (0, -0.02, 0.03)

    # Sparks
    sparks = []
    for i in range(14):
        sp = link_box(f"f_sp_{i}", (0.13, 0.13, 0.13), ml.mats["ember" if i % 2 == 0 else "slash_glow"], c)
        ang = rng.uniform(-math.pi, math.pi)
        sparks.append((sp, Vector((math.cos(ang) * 3.2, math.sin(ang) * 2.5, rng.uniform(1.0, 4.2)))))

    # Epic dual-tone Bastion lighting: fiery lava orange right + cool cyan soul-lantern left + magenta portal back!
    add_light("f_lava_l", "AREA", (7.5, 6.5, 3.8), 520, (1.0, 0.42, 0.10), c, size=4.0).rotation_euler = (0, math.radians(-68), math.radians(-20))
    add_light("f_port_l", "AREA", (0.5, 10.2, 4.0), 420, (0.72, 0.34, 1.0), c, size=4.5).rotation_euler = (math.radians(85), 0, 0)
    add_light("f_soul_l", "POINT", (-3.8, 2.5, 2.2), 180, (0.28, 0.92, 1.0), c, size=1.0)
    add_light("f_key", "AREA", (-1.5, -2.5, 3.0), 110, (1.0, 0.86, 0.72), c, size=2.6).rotation_euler = (math.radians(68), 0, math.radians(-25))
    hit_l = add_light("f_hit_l", "POINT", (1.2, 2.8, 1.4), 0.0, (0.52, 0.98, 1.0), c, size=0.6)

    hero = HeroRig("hero_f", ml, c, with_helmet=True, with_armor=True)
    cr, cr_h, cr_legs = build_creeper("f_creeper", ml, c)
    zm = build_zombie("f_zombie", ml, c)
    em = build_enderman("f_enderman", ml, c)
    em.location = (-7.5, 11.5, 1.0)
    em.rotation_euler = (0, 0, -0.6)
    return c, {"hero": hero, "cr": cr, "cr_legs": cr_legs, "zm": zm, "slash": slash_root, "sparks": sparks, "hit_l": hit_l}


# =============================================================================
# STAGE 8 & 9: ICONIC MOJANG-GRADE "AYRUX" 3D LOGO SLAM
# =============================================================================
def build_logo_stage(ml):
    c = new_coll("logo")
    vw = VoxelWorld()
    rng = random.Random(505)
    # Wet mirror-soft reflective chiseled-deepslate & obsidian sanctuary plinth!
    for y in range(-10, 12):
        for x in range(-14, 15):
            if abs(x) <= 9 and -5 <= y <= 5:
                vw.set(x, y, -1, "deepslate_wet")
            else:
                vw.set(x, y, -1, "blackstone_bricks")
    # 4 heroic fire braziers framing the logo cleanly (placed outside letter width!)
    for (bx, by) in [(-7, 2), (6, 2), (-10, 6), (9, 6)]:
        vw.set(bx, by, 0, "gilded_blackstone")
        vw.set(bx, by, 1, "netherrack")
    # Distant dramatic snowy Minecraft silhouette mountains across the horizon (low enough for rich starry sky!)
    for x in range(-34, 35):
        mh = int(3 + abs(math.sin(x * 0.13 + 0.5)) * 5.8 + abs(math.cos(x * 0.22)) * 3.0)
        mh = int(mh * (1.0 - 0.55 * math.exp(-(x / 13.0) ** 2)))
        for z in range(-1, mh):
            vw.set(x, 22, z, "snow" if z >= mh - 1 else "stone")
    vw.build_object("logo_world", ml, c)

    # Animated 4-frame X-crossed pixel flames on all 4 braziers (clean single-quad planes!)
    flames = []
    for (bx, by) in [(-6.5, 2.5), (6.5, 2.5), (-9.5, 6.5), (9.5, 6.5)]:
        for ang in (0.45, -0.45):
            fl = link_plane(f"fl_{bx}_{ang}", 1.15, 1.38, ml.fire_mats[0], c, loc=(bx, by, 2.65), rot=(0, 0, ang))
            flames.append(fl)

    # Massive beveled molten-gold "AYRUX" 3D letters!
    word = "AYRUX"
    letters = []
    spacing = 2.28
    x_start = -(len(word) - 1) * spacing * 0.5
    for i, ch in enumerate(word):
        lt = build_logo_letter(ch, ml, c, cell=0.40, depth=0.78)
        lt.location = (x_start + i * spacing, 1.0, 2.25)
        letters.append((lt, x_start + i * spacing))

    # Crossed gleaming 3D diamond swords tucked cleanly behind "R" (tips peeking heroically above R!)
    sw_l = build_diamond_sword("logo_sw_l", ml, c, scale=3.85)
    sw_r = build_diamond_sword("logo_sw_r", ml, c, scale=3.85)

    # Crisp single-quad tagline banner floating gently below the logo (NO mirrored double-face ghosting!)
    tag = link_plane("logo_tagline", 8.2, 0.78, ml.mats["tagline"], c, loc=(0, 0.25, 0.55))

    # Crisp tiny square pixel Minecraft stars glittering high in the twilight indigo sky!
    star_mat = ml.get("star_px", tint=(1.0, 0.96, 0.88), emissive_color=(1.0, 0.96, 0.88), em_str=5.5)
    for i in range(36):
        sx = rng.uniform(-22, 22)
        sz = rng.uniform(5.2, 13.5)
        ss = rng.uniform(0.08, 0.16)
        link_plane(f"star_{i}", ss, ss, star_mat, c, loc=(sx, 26.0, sz))

    # Glowing golden rising embers & Shot 8 suction sparks
    embers = []
    for i in range(44):
        em = link_box(f"emb_{i}", (0.10, 0.10, 0.10), ml.mats["ember"], c)
        embers.append((em, rng.uniform(-8.0, 8.0), rng.uniform(-2.0, 5.0), rng.uniform(0.0, 6.2), rng.uniform(0.8, 1.9)))

    # Studio-grade heroic gold + warm brazier + cool twilight rim lighting (hide softboxes in glossy floor!)
    lg_key = add_light("lg_key", "AREA", (0.0, -7.5, 4.8), 260, (1.0, 0.90, 0.72), c, size=6.5)
    lg_key.rotation_euler = (math.radians(72), 0, 0)
    lg_key.visible_glossy = False
    lg_rim = add_light("lg_rim", "AREA", (0.0, 7.2, 5.8), 380, (0.42, 0.66, 1.0), c, size=9.0)
    lg_rim.rotation_euler = (math.radians(-62), 0, 0)
    lg_rim.visible_glossy = False
    add_light("lg_b1", "POINT", (-6.5, 2.0, 3.4), 220, (1.0, 0.50, 0.12), c, size=0.8)
    add_light("lg_b2", "POINT", (6.5, 2.0, 3.4), 220, (1.0, 0.50, 0.12), c, size=0.8)
    slam_l = add_light("lg_slam", "POINT", (0.0, 0.2, 1.8), 0.0, (1.0, 0.80, 0.35), c, size=1.4)
    slam_l.visible_glossy = False
    return c, {"letters": letters, "sw_l": sw_l, "sw_r": sw_r, "flames": flames, "embers": embers, "slam_l": slam_l, "tag": tag}


# =============================================================================
# WORLD SKY + BLENDER COMPOSITOR (MIST AERIAL HAZE + FOG GLOW)
# =============================================================================
def setup_world_and_comp(scene):
    # World with fast switchable Nishita Physical Sky vs clean twilight gradient!
    w = bpy.data.worlds.new("AyruxWorld")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_size = math.radians(3.4)
    sky.sun_intensity = 0.95
    sky.sun_elevation = math.radians(10.5)
    sky.sun_rotation = math.radians(8.0)  # +Y behind the snowy mountains!
    sky.air_density = 1.65
    sky.dust_density = 2.0
    sky.ozone_density = 1.85
    bg_sky = nt.nodes.new("ShaderNodeBackground")
    bg_sky.inputs["Strength"].default_value = 0.13
    nt.links.new(sky.outputs["Color"], bg_sky.inputs["Color"])

    # Clean vertical dark/twilight gradient for cave, craft, nether, logo, AND below-horizon sky!
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[1].position = 0.30
    bg_grad = nt.nodes.new("ShaderNodeBackground")
    bg_grad.inputs["Strength"].default_value = 1.0
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg_grad.inputs["Color"])

    # Vibrant below-horizon sky/emerald-abyss gradient blended when looking DOWN in Shot 3 (Nishita is gray below z=0!)
    n_ramp = nt.nodes.new("ShaderNodeValToRGB")
    n_ramp.color_ramp.elements[0].position = 0.0
    n_ramp.color_ramp.elements[0].color = (0.04, 0.56, 0.36, 1.0)
    n_ramp.color_ramp.elements[1].position = 0.08
    n_ramp.color_ramp.elements[1].color = (0.14, 0.56, 0.96, 1.0)
    bg_nadir = nt.nodes.new("ShaderNodeBackground")
    bg_nadir.inputs["Strength"].default_value = 0.95
    nt.links.new(sep.outputs["Z"], n_ramp.inputs["Fac"])
    nt.links.new(n_ramp.outputs["Color"], bg_nadir.inputs["Color"])
    n_gt = nt.nodes.new("ShaderNodeMath")
    n_gt.operation = "LESS_THAN"
    n_gt.inputs[1].default_value = 0.02
    n_mul = nt.nodes.new("ShaderNodeMath")
    n_mul.operation = "MULTIPLY"
    n_mul.inputs[1].default_value = 0.0
    nt.links.new(sep.outputs["Z"], n_gt.inputs[0])
    nt.links.new(n_gt.outputs[0], n_mul.inputs[0])
    mix_nadir = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(n_mul.outputs[0], mix_nadir.inputs["Fac"])
    nt.links.new(bg_sky.outputs[0], mix_nadir.inputs[1])
    nt.links.new(bg_nadir.outputs[0], mix_nadir.inputs[2])

    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = 0.0
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(mix_nadir.outputs[0], mix.inputs[1])
    nt.links.new(bg_grad.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])

    # Enable Mist pass for ultra-fast creamy BSL/Mine-imator atmospheric depth!
    vl = scene.view_layers[0]
    vl.use_pass_mist = True
    w.mist_settings.falloff = "QUADRATIC"

    # Compositor: Mist blend -> subtle clean Fog Glow -> optional impact flash -> Composite!
    scene.use_nodes = True
    ct = scene.node_tree
    ct.nodes.clear()
    rl = ct.nodes.new("CompositorNodeRLayers")
    mist_mul = ct.nodes.new("CompositorNodeMath")
    mist_mul.operation = "MULTIPLY"
    mist_mul.inputs[1].default_value = 0.55
    nt_mist = ct.nodes.new("CompositorNodeMixRGB")
    nt_mist.blend_type = "MIX"
    nt_mist.inputs[2].default_value = (1.0, 0.78, 0.55, 1.0)
    ct.links.new(rl.outputs["Mist"], mist_mul.inputs[0])
    ct.links.new(mist_mul.outputs[0], nt_mist.inputs["Fac"])
    ct.links.new(rl.outputs["Image"], nt_mist.inputs[1])

    glare = ct.nodes.new("CompositorNodeGlare")
    glare.glare_type = "FOG_GLOW"
    glare.quality = "LOW"
    if "Threshold" in glare.inputs:
        glare.inputs["Threshold"].default_value = 1.35
        if "Strength" in glare.inputs:
            glare.inputs["Strength"].default_value = 0.35
        if "Size" in glare.inputs:
            glare.inputs["Size"].default_value = 0.72
    else:
        glare.threshold = 1.35
        glare.mix = -0.35
        glare.size = 7
    ct.links.new(nt_mist.outputs[0], glare.inputs["Image"])

    flash = ct.nodes.new("CompositorNodeMixRGB")
    flash.blend_type = "ADD"
    flash.inputs["Fac"].default_value = 0.0
    flash.inputs[2].default_value = (1.0, 0.94, 0.80, 1.0)
    ct.links.new(glare.outputs["Image"], flash.inputs[1])

    comp = ct.nodes.new("CompositorNodeComposite")
    ct.links.new(flash.outputs[0], comp.inputs["Image"])
    return {
        "world": w, "sky": sky, "bg_sky": bg_sky, "ramp": ramp,
        "bg_grad": bg_grad, "sky_mix": mix.inputs["Fac"],
        "nadir_en": n_mul.inputs[1],
        "mist_amt": mist_mul.inputs[1], "mist_col": nt_mist.inputs[2],
        "flash_fac": flash.inputs["Fac"], "flash_col": flash.inputs[2],
    }


# =============================================================================
# MASTER 9-SHOT TIMELINE EVALUATOR (15.000s, synced to orchestralSynth.ts)
# =============================================================================
def eval_frame(t, cam, ml, colls, st, wc):
    w = wc["world"]
    wc["flash_fac"].default_value = 0.0
    wc["nadir_en"].default_value = 0.0
    creeper_hurt = 0.0
    tagline_a = 0.0
    enchant_str = 0.24

    # ---- SHOT 1: VALLEY SUNRISE DRONE (0.00 - 2.50s) ----
    if t < 2.50:
        u = clamp(t / 2.50)
        eu = smooth(u)
        set_coll_vis(colls, "valley")
        wc["sky_mix"].default_value = 0.0
        wc["sky"].sun_elevation = math.radians(lerp(9.5, 13.5, eu))
        wc["sky"].sun_rotation = math.radians(8.0)  # golden sunrise bursting behind the snowy mountains!
        wc["bg_sky"].inputs["Strength"].default_value = 0.13
        w.mist_settings.start = 22.0
        w.mist_settings.depth = 64.0
        wc["mist_amt"].default_value = 0.44
        wc["mist_col"].default_value = (1.0, 0.72, 0.44, 1.0)

        h = st["valley"]["hero"]
        h.set_helmet(True)
        h.set_tool("sword")
        h.set_pose(
            t, root_loc=(-5.0, -1.5, 9.0), root_rot=(0, 0, math.radians(-140)),
            chest=(0.06, 0, math.sin(t * 2.0) * 0.02), head=(-0.05, 0, 0.16),
            sh_r=(0.25, -0.22, 0.0), el_r=0.35, sh_l=(-0.08, 0.14, 0.0), el_l=0.22,
            hip_r=(0.12, -0.06, 0), kn_r=0.14, hip_l=(-0.10, 0.06, 0), kn_l=0.08,
            mood="calm", wind=1.45, cape_base=0.45,
        )
        st["valley"]["rim"].data.energy = 0.0
        st["valley"]["fill"].data.energy = 0.0
        st["valley"]["sh1h"].rotation_euler.x = -0.35 + math.sin(t * 1.8) * 0.15

        pos = vlerp((12.5, -16.5, 11.2), (-0.4, -10.2, 11.8), eu)
        pos.z += math.sin(u * math.pi) * 1.4
        tgt = vlerp((-0.5, 12.0, 8.8), (-3.8, 4.0, 10.2), eu)
        set_cam(cam, pos, tgt, lens=lerp(22.0, 26.0, eu), roll=math.sin(u * math.pi) * 0.025)
        shot_id = 1

    # ---- SHOT 2: DIAMOND ARMOR GLINT & HERO TURN (2.50 - 4.50s) ----
    elif t < 4.50:
        u = clamp((t - 2.50) / 2.00)
        eu = ease_out_cubic(u)
        set_coll_vis(colls, "valley")
        wc["sky_mix"].default_value = 0.0
        wc["sky"].sun_elevation = math.radians(14.5)
        wc["sky"].sun_rotation = math.radians(-18.0)
        wc["bg_sky"].inputs["Strength"].default_value = 0.13
        w.mist_settings.start = 14.0
        w.mist_settings.depth = 48.0
        wc["mist_amt"].default_value = 0.36
        wc["mist_col"].default_value = (1.0, 0.76, 0.52, 1.0)
        enchant_str = 0.32 + math.sin(u * math.pi) * 0.38

        h = st["valley"]["hero"]
        h.set_helmet(True)
        h.set_tool("sword")
        yaw = math.radians(lerp(-28, 22, eu))
        sw_raise = lerp(0.45, 0.86, eu)
        h.set_pose(
            t, root_loc=(-5.0, -1.5, 9.0), root_rot=(0, 0, yaw),
            chest=(0.05, 0, lerp(-0.18, 0.10, eu)),
            head=(lerp(0.06, -0.04, eu), 0, lerp(0.26, -0.14, eu)),
            sh_r=(sw_raise, -0.48, 0.62), el_r=lerp(0.32, 0.48, eu),
            sh_l=(-0.10, 0.18, 0.0), el_l=0.35,
            hip_r=(0.12, -0.05, 0), kn_r=0.14, hip_l=(-0.08, 0.05, 0), kn_l=0.08,
            mood="focused" if u < 0.55 else "fierce", wind=1.45, cape_base=0.48,
        )
        st["valley"]["rim"].data.energy = 58.0
        st["valley"]["fill"].data.energy = 36.0
        pos = vlerp((-7.45, -4.55, 10.35), (-3.75, -5.05, 10.48), eu)
        tgt = (-5.02, -1.5, 10.48)
        set_cam(cam, pos, tgt, lens=46.0, fstop=2.2)
        shot_id = 2

    # ---- SHOT 3: FLOATING ISLANDS DIVE (4.50 - 6.50s) ----
    elif t < 6.50:
        u = clamp((t - 4.50) / 2.00)
        set_coll_vis(colls, "islands")
        wc["sky_mix"].default_value = 0.0
        wc["nadir_en"].default_value = 1.0  # vibrant sky-blue -> glowing emerald abyss below horizon!
        wc["sky"].sun_elevation = math.radians(24.0)
        wc["sky"].sun_rotation = math.radians(-35.0)
        wc["bg_sky"].inputs["Strength"].default_value = 0.14
        w.mist_settings.start = 24.0
        w.mist_settings.depth = 65.0
        wc["mist_amt"].default_value = 0.42
        wc["mist_col"].default_value = (0.58, 0.84, 1.0, 1.0)

        h = st["islands"]["hero"]
        h.set_helmet(True)
        h.set_tool("sword")
        du = ease_in_cubic(u)
        hy = lerp(-8.5, 11.5, u)
        hz = lerp(19.0, -5.5, du) + math.sin(u * math.pi) * 2.0
        # Sleek head-first swan dive leading forward (+Y) and down (-Z) — with yaw=pi, -X pitches +Z head toward +Y!
        h.set_pose(
            t, root_loc=(0.0, hy, hz), root_rot=(math.radians(lerp(52, 96, smooth(u))), 0, math.pi),
            chest=(-0.22, 0, 0), head=(-0.42, 0, 0),
            sh_r=(-0.65, -0.35, 0), el_r=0.22, sh_l=(-0.65, 0.35, 0), el_l=0.22,
            hip_r=(-0.18, -0.08, 0), kn_r=0.28, hip_l=(-0.18, 0.08, 0), kn_l=0.28,
            mood="fierce", wind=2.8, cape_base=0.72,
        )
        pos = Vector((math.sin(u * math.pi) * 4.8 + 1.4, hy - 7.4, hz + 3.2))
        tgt = Vector((0.0, hy + 4.8, hz - 2.4))
        set_cam(cam, pos, tgt, lens=22.0, roll=math.sin(u * math.pi) * -0.14)
        shot_id = 3

    # ---- SHOT 4: LUSH EMERALD CAVE & HERO LANDING (6.50 - 8.50s) ----
    elif t < 8.50:
        u = clamp((t - 6.50) / 2.00)
        set_coll_vis(colls, "cave")
        wc["sky_mix"].default_value = 1.0
        wc["ramp"].color_ramp.elements[0].color = (0.01, 0.05, 0.04, 1.0)
        wc["ramp"].color_ramp.elements[1].color = (0.02, 0.08, 0.09, 1.0)
        w.mist_settings.start = 6.0
        w.mist_settings.depth = 20.0
        wc["mist_amt"].default_value = 0.58
        wc["mist_col"].default_value = (0.06, 0.24, 0.18, 1.0)

        h = st["cave"]["hero"]
        h.set_helmet(True)
        h.set_tool("sword")
        land_t = 7.45
        if t < land_t:
            fu = clamp((t - 6.50) / (land_t - 6.50))
            hz = lerp(8.5, 0.0, ease_in_cubic(fu))
            h.set_pose(t, root_loc=(0, 2.0, hz), root_rot=(0.35, 0, 0),
                       sh_r=(-1.1, -0.5, 0), el_r=0.5, sh_l=(-1.1, 0.5, 0), el_l=0.5,
                       hip_r=(0.65, 0, 0), kn_r=0.95, hip_l=(-0.25, 0, 0), kn_l=0.45,
                       mood="fierce", wind=2.4, cape_base=0.8)
        else:
            ru = clamp((t - land_t) / 0.85)
            eu = ease_out_cubic(ru)
            # Fluid bendy 3-point superhero landing rising smoothly into battle stance!
            h.set_pose(
                t, hips_z=lerp(7.2 * PX, 11.4 * PX, eu),
                root_loc=(0, 2.0, 0.0), root_rot=(0, 0, math.radians(lerp(12, -8, eu))),
                waist=(lerp(0.68, 0.08, eu), 0, 0), chest=(lerp(0.45, 0.05, eu), 0, lerp(0.28, 0.0, eu)),
                head=(lerp(-0.42, 0.0, eu), 0, 0),
                sh_r=(lerp(-0.65, 0.42, eu), -0.35, 0.2), el_r=lerp(0.55, 0.48, eu),
                sh_l=(lerp(1.15, 0.15, eu), 0.25, 0), el_l=lerp(0.35, 0.28, eu),
                hip_r=(lerp(1.25, 0.16, eu), -0.14, 0), kn_r=lerp(1.55, 0.20, eu),
                hip_l=(lerp(-0.65, -0.14, eu), 0.14, 0), kn_l=lerp(1.15, 0.16, eu),
                mood="fierce", wind=1.2, cape_base=lerp(0.62, 0.26, eu),
            )
        st["cave"]["ore"].hide_render = False
        for (o, _) in st["cave"]["chips"] + st["cave"]["gems"] + st["cave"]["xps"]:
            o.hide_render = True
        # Varied organic landing dust puffs (no rigid uniform ring!)
        for i, (d, a) in enumerate(st["cave"]["dusts"]):
            dt = t - land_t
            if 0.0 <= dt < 0.72:
                du = dt / 0.72
                d.hide_render = False
                rad = 0.45 + ease_out_cubic(du) * (1.55 + (i % 3) * 0.55)
                d.location = (math.cos(a + i * 0.2) * rad, 2.0 + math.sin(a + i * 0.2) * rad,
                              0.12 + math.sin(du * math.pi) * (0.28 + (i % 4) * 0.14))
                d.rotation_euler = (du * 2.5 + i, du * 1.8, a)
                sc = (1.0 - du) * (0.55 + (i % 3) * 0.32)
                d.scale = (sc, sc, sc)
            else:
                d.hide_render = True

        shk = impact_shake(t, land_t, 0.16, 0.42)
        pos = vlerp((-2.8, -4.2, 4.4), (0.6, -3.4, 1.55), smooth(u)) + shk
        tgt = vlerp((0.0, 2.4, 3.2), (0.0, 2.2, 1.25), smooth(u))
        set_cam(cam, pos, tgt, lens=28.0)
        shot_id = 4

    # ---- SHOT 5: MINING EMERALD ORE FLASH (8.50 - 9.50s) ----
    elif t < 9.50:
        u = clamp((t - 8.50) / 1.00)
        set_coll_vis(colls, "cave")
        wc["sky_mix"].default_value = 1.0
        wc["ramp"].color_ramp.elements[0].color = (0.01, 0.04, 0.04, 1.0)
        wc["ramp"].color_ramp.elements[1].color = (0.02, 0.06, 0.07, 1.0)
        w.mist_settings.start = 5.0
        w.mist_settings.depth = 16.0
        wc["mist_amt"].default_value = 0.42
        wc["mist_col"].default_value = (0.06, 0.22, 0.16, 1.0)

        h = st["cave"]["hero"]
        h.set_helmet(True)
        h.set_tool("pick")
        hit_t = 9.00
        if t < hit_t:
            wu = ease_in_cubic((t - 8.50) / 0.50)
            swing = lerp(2.55, 0.25, wu)
            torso_x = lerp(-0.22, 0.48, wu)
        else:
            swing = lerp(0.25, -0.05, ease_out_cubic((t - hit_t) / 0.50))
            torso_x = 0.45
        # Dramatic side 3/4 view showing BOTH Ayrux in profile AND the shattering glowing emerald ore!
        # root_rot.z = +90° rotates local front (-Y) toward +X (right toward ore at x=5.5)!
        h.set_pose(
            t, hips_z=10.8 * PX, root_loc=(3.85, 3.35, 0.0), root_rot=(0, 0, math.radians(78)),
            chest=(torso_x * 0.75, 0, -0.18), head=(-0.08, 0, -0.16),
            sh_r=(swing, -0.16, 0.08), el_r=lerp(0.65, 0.22, u),
            sh_l=(0.45, 0.28, 0), el_l=0.62,
            hip_r=(0.35, -0.05, 0), kn_r=0.45, hip_l=(-0.28, 0.05, 0), kn_l=0.35,
            mood="fierce", wind=0.8, cape_base=0.45,
        )
        for (d, _) in st["cave"]["dusts"]:
            d.hide_render = True
        dt = t - hit_t
        st["cave"]["ore"].hide_render = (dt >= 0.0)
        if 0.0 <= dt < 0.12:
            wc["flash_fac"].default_value = (1.0 - dt / 0.12) * 0.45
            wc["flash_col"].default_value = (0.45, 1.0, 0.68, 1.0)
        origin = Vector((5.4, 3.4, 0.65))
        for (o, vel) in st["cave"]["chips"]:
            if dt >= 0.0:
                o.hide_render = False
                o.location = origin + vel * (dt * 1.55) + Vector((0, 0, -4.9 * dt * dt))
                o.rotation_euler = (dt * 7.0, dt * 5.0, dt * 9.0)
            else:
                o.hide_render = True
        for i, (g, vel) in enumerate(st["cave"]["gems"]):
            if dt >= 0.0:
                g.hide_render = False
                g.location = origin + vel * (dt * 1.55) + Vector((0, 0, -3.2 * dt * dt))
                g.rotation_euler = (0, 0, dt * 6.5 + i)
            else:
                g.hide_render = True
        for i, (x, vel) in enumerate(st["cave"]["xps"]):
            if dt >= 0.0:
                x.hide_render = False
                x.location = origin + vel * dt + Vector((0, 0, -1.6 * dt * dt))
            else:
                x.hide_render = True

        shk = impact_shake(t, hit_t, 0.15, 0.32)
        pos = vlerp((4.15, -0.85, 1.48), (4.45, -0.35, 1.38), u) + shk
        tgt = (4.65, 3.35, 0.98)
        set_cam(cam, pos, tgt, lens=36.0, fstop=2.8)
        shot_id = 5

    # ---- SHOT 6: COZY CRAFTING FLASH (9.50 - 10.50s) ----
    elif t < 10.50:
        u = clamp((t - 9.50) / 1.00)
        set_coll_vis(colls, "craft")
        wc["sky_mix"].default_value = 1.0
        w.mist_settings.start = 4.0
        w.mist_settings.depth = 14.0
        wc["mist_amt"].default_value = 0.22
        wc["mist_col"].default_value = (0.35, 0.20, 0.08, 1.0)
        cs = st["craft"]
        burst_t = 10.00
        h = cs["hero"]
        h.set_helmet(False)
        h.set_tool("none")
        h.set_pose(
            t, root_loc=(0.0, 1.42, 0.0), root_rot=(0, 0, math.radians(-10)),
            chest=(0.14, 0, 0), head=(-0.18 if t < burst_t else -0.02, 0, 0.06),
            sh_r=(0.75, -0.25, 0.15), el_r=0.72, sh_l=(0.75, 0.25, -0.15), el_l=0.72,
            mood="focused" if t < burst_t else "calm", wind=0.25, cape_base=0.14,
        )
        if t < burst_t:
            iu = ease_out_cubic((t - 9.50) / 0.50)
            for obj, start, end in [
                (cs["d1"], (-0.8, 0.5, 2.2), (0.5, 0.5, 1.28)),
                (cs["d2"], (1.8, 0.5, 2.2), (0.5, 0.5, 1.56)),
                (cs["st"], (0.5, -0.4, 2.0), (0.5, 0.5, 1.06)),
            ]:
                obj.hide_render = False
                obj.location = vlerp(start, end, iu)
                obj.rotation_euler = (0, 0, iu * 2.5)
            cs["sw"].hide_render = True
            cs["sw_l"].data.energy = 25.0 * iu
            for r in cs["runes"]:
                r.hide_render = True
        else:
            bu = ease_out_back((t - burst_t) / 0.42, 1.35)
            for obj in (cs["d1"], cs["d2"], cs["st"]):
                obj.hide_render = True
            cs["sw"].hide_render = False
            # Position gleaming sword clearly to screen-right of hero with its ENTIRE blade tip inside frame!
            cs["sw"].location = (0.68, 0.55, lerp(1.06, 1.24, clamp(bu)))
            cs["sw"].rotation_euler = (0.08, math.radians(-14), math.radians(12) + (t - burst_t) * 0.65)
            sc = clamp(bu) * 0.78
            cs["sw"].scale = (sc, sc, sc)
            cs["sw_l"].data.energy = 110.0 * clamp(1.0 - (t - burst_t) * 0.6)
            for i, r in enumerate(cs["runes"]):
                r.hide_render = False
                a = (i / len(cs["runes"])) * math.tau + (t - burst_t) * 2.2
                rad = 0.52 + math.sin(i * 1.7) * 0.18
                r.location = (0.78 + math.cos(a) * rad, 0.45 + math.sin(a) * rad * 0.28, 1.22 + (i % 4) * 0.24)

        pos = vlerp((-0.65, -2.85, 1.82), (0.22, -2.58, 1.78), u)
        tgt = (0.28, 0.85, 1.46)
        set_cam(cam, pos, tgt, lens=40.0, fstop=2.4)
        shot_id = 6

    # ---- SHOT 7: NETHER BASTION COMBAT FLASH (10.50 - 11.50s) ----
    elif t < 11.50:
        u = clamp((t - 10.50) / 1.00)
        set_coll_vis(colls, "fight")
        wc["sky_mix"].default_value = 1.0
        wc["ramp"].color_ramp.elements[0].color = (0.14, 0.02, 0.02, 1.0)
        wc["ramp"].color_ramp.elements[1].color = (0.04, 0.01, 0.05, 1.0)
        w.mist_settings.start = 8.0
        w.mist_settings.depth = 24.0
        wc["mist_amt"].default_value = 0.45
        wc["mist_col"].default_value = (0.24, 0.05, 0.04, 1.0)
        fs = st["fight"]
        hit_t = 11.00
        h = fs["hero"]
        h.set_helmet(True)
        h.set_tool("sword")
        su = ease_out_cubic(clamp((t - 10.75) / 0.32))
        # root_rot.z = +72° rotates local front (-Y) toward +X (right toward Creeper!) in fierce 3/4 view!
        h.set_pose(
            t, hips_z=10.2 * PX,
            root_loc=(lerp(-1.45, -0.45, su), lerp(1.9, 2.55, su), 0.0),
            root_rot=(0, 0, math.radians(lerp(42, 74, su))),
            waist=(0.22, 0, lerp(-0.32, 0.32, su)), chest=(0.18, 0, lerp(-0.22, 0.28, su)),
            head=(-0.08, 0, -0.24),
            sh_r=(lerp(1.55, 1.15, su), lerp(-0.85, 0.65, su), lerp(-0.55, 0.72, su)), el_r=lerp(0.55, 0.12, su),
            sh_l=(-0.45, 0.55, 0), el_l=0.45,
            hip_r=(0.68, -0.12, 0), kn_r=0.72, hip_l=(-0.55, 0.12, 0), kn_l=0.35,
            mood="fierce", wind=2.2, cape_base=0.62,
        )
        dt = t - hit_t
        kb = ease_out_cubic(clamp(dt / 0.32)) if dt > 0 else 0.0
        # Creeper faces -X/-Y toward Ayrux & camera (root_rot.z = -58°) so its iconic face is 100% readable!
        fs["cr"].location = (1.55 + kb * 0.95, 2.75 + kb * 0.35, kb * 0.22)
        fs["cr"].rotation_euler = (kb * 0.12, -kb * 0.26, math.radians(-56))
        creeper_hurt = clamp(1.0 - dt / 0.28) if 0.0 <= dt < 0.28 else 0.0
        fs["zm"].location = (2.85, 4.45, 0.0)
        fs["zm"].rotation_euler = (0, 0, math.radians(-38))
        # Sleek curved glowing cyan-gold slash arc sweeping diagonally across the Creeper!
        fs["slash"].location = (-0.15, 2.55, 1.15)
        fs["slash"].rotation_euler = (0.24, 0.14, math.radians(-85))
        show_slash = (-0.08 <= dt <= 0.24)
        for ch in fs["slash"].children:
            ch.hide_render = not show_slash
        fs["hit_l"].data.energy = 125.0 * clamp(1.0 - abs(dt) / 0.18) if abs(dt) < 0.18 else 0.0
        for (sp, vel) in fs["sparks"]:
            if dt >= 0.0:
                sp.hide_render = False
                sp.location = Vector((1.15, 2.6, 1.25)) + vel * dt + Vector((0, 0, -4.5 * dt * dt))
            else:
                sp.hide_render = True

        shk = impact_shake(t, hit_t, 0.18, 0.32)
        pos = vlerp((-2.1, -1.65, 1.55), (-0.85, -1.95, 1.42), u) + shk
        tgt = (0.55, 2.85, 1.25)
        set_cam(cam, pos, tgt, lens=36.0, fstop=2.8)
        shot_id = 7

    # ---- SHOT 8: PRE-DROP EMBER SUCTION & CHOKE (11.50 - 12.00s) ----
    elif t < 12.00:
        u = clamp((t - 11.50) / 0.50)
        set_coll_vis(colls, "logo")
        wc["sky_mix"].default_value = 1.0
        wc["ramp"].color_ramp.elements[0].color = (0.04 * (1 - u), 0.02 * (1 - u), 0.01, 1.0)
        wc["ramp"].color_ramp.elements[1].color = (0.0, 0.0, 0.01, 1.0)
        wc["mist_amt"].default_value = 0.0
        ls = st["logo"]
        for (lt, _) in ls["letters"]:
            for ch in lt.children:
                ch.hide_render = True
        ls["sw_l"].hide_render = True
        ls["sw_r"].hide_render = True
        ls["tag"].hide_render = True
        for fl in ls["flames"]:
            fl.hide_render = True
        ls["slam_l"].data.energy = lerp(240.0, 0.0, u)
        for (em, ex, ey, ez, spd) in ls["embers"]:
            if u > 0.90:
                em.hide_render = True
            else:
                em.hide_render = False
                k = 1.0 - ease_in_cubic(u / 0.90)
                em.location = (ex * k, 1.0 + ey * k, 2.2 + (ez - 2.2) * k)
        set_cam(cam, (0, lerp(-8.5, -10.5, u), 2.3), (0, 1.0, 2.15), lens=38.0)
        shot_id = 8

    # ---- SHOT 9: "AYRUX" 3D BLOCK LOGO SLAM (12.00 - 15.00s) ----
    else:
        dt = t - 12.00
        u = clamp(dt / 3.00)
        set_coll_vis(colls, "logo")
        wc["sky_mix"].default_value = 1.0
        # Rich cinematic starry twilight-indigo sky warming gently into glowing amber horizon!
        wc["ramp"].color_ramp.elements[0].color = (0.36, 0.12, 0.02, 1.0)
        wc["ramp"].color_ramp.elements[1].color = (0.015, 0.03, 0.12, 1.0)
        w.mist_settings.start = 14.0
        w.mist_settings.depth = 38.0
        wc["mist_amt"].default_value = 0.28
        wc["mist_col"].default_value = (0.24, 0.09, 0.03, 1.0)
        ls = st["logo"]
        # Animated fire braziers
        fi = int(t * 10.0) % 4
        for fl in ls["flames"]:
            fl.hide_render = False
            fl.data.materials[0] = ml.fire_mats[fi]
        # Staggered heavy slam of each "AYRUX" letter (all locked down crisply by t=12.45s!)
        for i, (lt, tx) in enumerate(ls["letters"]):
            for ch in lt.children:
                ch.hide_render = False
            lu = clamp((dt - i * 0.065) / 0.24)
            eu = ease_out_back(lu, 1.25)
            lt.location = (tx, lerp(-4.5, 1.0, clamp(eu)), lerp(6.8, 2.22, clamp(eu)))
            lt.rotation_euler = (lerp(-0.55, 0.0, clamp(lu)), 0, 0)
        # Crossed diamond swords rising smoothly behind "R" (tips peeking proudly above R!)
        su = ease_out_back(clamp((dt - 0.18) / 0.38), 1.2)
        for sw, sx, rz in [(ls["sw_l"], -1.35, math.radians(0)), (ls["sw_r"], 1.35, math.radians(0))]:
            sw.hide_render = False
            sw.location = (sx, 2.75, lerp(-1.2, 0.85, clamp(su)))
            sw.rotation_euler = (0.0, math.radians(4 if sx < 0 else -4), rz)
        # Mirror right sword across X so hilts cross symmetrically
        ls["sw_r"].scale = (-1.0, 1.0, 1.0)
        # Tagline fade in
        ls["tag"].hide_render = False
        tagline_a = smooth(clamp((dt - 0.55) / 0.55))
        # Impact flash & warm golden burst
        if dt < 0.22:
            wc["flash_fac"].default_value = (1.0 - dt / 0.22) * 0.55
            wc["flash_col"].default_value = (1.0, 0.88, 0.58, 1.0)
        ls["slam_l"].data.energy = 620.0 * math.exp(-dt * 2.8) + 85.0
        # Rising golden embers
        for (em, ex, ey, ez, spd) in ls["embers"]:
            em.hide_render = False
            em.location = (ex + math.sin(t * 2.0 + ez) * 0.35, 1.0 + ey, (ez + dt * spd) % 6.2)
        shk = impact_shake(t, 12.16, 0.16, 0.48)
        pos = Vector((math.sin(u * math.pi) * 0.55, lerp(-13.8, -12.2, smooth(u)), lerp(2.25, 2.55, smooth(u)))) + shk
        tgt = Vector((0.0, 1.0, 2.15))
        set_cam(cam, pos, tgt, lens=34.0)
        shot_id = 9

    ml.update_time(t, enchant_str=enchant_str, creeper_hurt=creeper_hurt, tagline_a=tagline_a)
    return shot_id


def quiet_render(filepath):
    """Render current frame while silencing Blender's noisy stdout tile log."""
    bpy.context.scene.render.filepath = filepath
    old_fd = os.dup(1)
    devnull = os.open(os.devnull, os.O_WRONLY)
    os.dup2(devnull, 1)
    os.close(devnull)
    try:
        bpy.ops.render.render(write_still=True)
    finally:
        os.dup2(old_fd, 1)
        os.close(old_fd)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["snaps", "anim", "thumb"], default="snaps")
    ap.add_argument("--tex", default="/tmp/ayrux-v2/tex")
    ap.add_argument("--out", default="/tmp/ayrux-v2/snaps")
    ap.add_argument("--res", default="960x540")
    ap.add_argument("--spp", type=int, default=12)
    ap.add_argument("--fps", type=int, default=24)
    ap.add_argument("--start", type=int, default=0)
    ap.add_argument("--end", type=int, default=360)
    args = ap.parse_args()

    rx, ry = map(int, args.res.split("x"))
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = args.spp
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.09
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    scene.cycles.denoising_prefilter = "NONE"
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 1
    scene.cycles.transmission_bounces = 1
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.volume_bounces = 0
    scene.cycles.use_light_tree = False
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.sample_clamp_indirect = 4.0
    scene.render.use_persistent_data = True
    scene.render.resolution_x = rx
    scene.render.resolution_y = ry
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.08

    cam_d = bpy.data.cameras.new("MainCam")
    cam_d.clip_end = 220.0
    cam = bpy.data.objects.new("MainCam", cam_d)
    scene.collection.children[0].objects.link(cam) if scene.collection.children else scene.collection.objects.link(cam)
    scene.camera = cam

    t_build = time.time()
    ml = MatLib(args.tex)
    ml.build_defaults()
    wc = setup_world_and_comp(scene)
    colls, st = {}, {}
    colls["valley"], st["valley"] = build_valley_stage(ml)
    colls["islands"], st["islands"] = build_islands_stage(ml)
    colls["cave"], st["cave"] = build_cave_stage(ml)
    colls["craft"], st["craft"] = build_craft_stage(ml)
    colls["fight"], st["fight"] = build_fight_stage(ml)
    colls["logo"], st["logo"] = build_logo_stage(ml)
    print(f"Built all 6 Minecraft stages in {time.time()-t_build:.2f}s | {rx}x{ry} @ {args.spp} spp (AgX + OIDN)", flush=True)

    if args.mode == "snaps":
        os.makedirs(args.out, exist_ok=True)
        scene.render.image_settings.file_format = "PNG"
        snaps = [
            ("01_valley.png", 1.15),
            ("02_armor.png", 3.65),
            ("03_islands.png", 5.35),
            ("04_cave.png", 7.82),
            ("05_mining.png", 9.10),
            ("06_craft.png", 10.22),
            ("07_fight.png", 11.06),
            ("09_logo.png", 13.85),
        ]
        tot = 0.0
        for fn, t in snaps:
            t0 = time.time()
            sid = eval_frame(t, cam, ml, colls, st, wc)
            quiet_render(os.path.join(args.out, fn))
            dt = time.time() - t0
            tot += dt
            print(f"  {fn:16s} (Shot {sid}, t={t:5.2f}s) -> {dt:.2f}s", flush=True)
        print(f"Done snaps! Avg = {tot/len(snaps):.2f}s/f | Total = {tot:.1f}s", flush=True)
    elif args.mode == "thumb":
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        scene.render.image_settings.file_format = "PNG"
        eval_frame(14.00, cam, ml, colls, st, wc)
        t0 = time.time()
        quiet_render(args.out)
        print(f"Rendered thumbnail {args.out} in {time.time()-t0:.2f}s", flush=True)
    else:
        os.makedirs(args.out, exist_ok=True)
        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 96
        t_all = time.time()
        n = args.end - args.start
        for idx, f in enumerate(range(args.start, args.end)):
            fp = os.path.join(args.out, f"frame_{f:04d}.jpg")
            if os.path.exists(fp) and os.path.getsize(fp) > 2000:
                continue
            t = f / float(args.fps)
            t0 = time.time()
            sid = eval_frame(t, cam, ml, colls, st, wc)
            quiet_render(fp)
            dt = time.time() - t0
            if (idx + 1) % 10 == 0 or idx < 3 or idx == n - 1:
                avg = (time.time() - t_all) / (idx + 1)
                eta = avg * (n - idx - 1) / 60.0
                print(f"F{f:04d}/{args.end-1:04d} S{sid} t={t:5.2f}s | {dt:.2f}s (avg {avg:.2f}s/f, ETA {eta:.1f}m)", flush=True)
        print(f"ALL FRAMES DONE in {(time.time()-t_all)/60.0:.2f}m!", flush=True)


if __name__ == "__main__":
    main()
