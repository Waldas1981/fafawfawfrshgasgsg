"""Generate cohesive, soft-contrast, Jappa-style 16x16 Minecraft-authentic PBR textures,
modern 2-layer SMP character skin, mob skins, flora cutouts, particles, and logo assets."""

import math
import os
import random
import sys
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/ayrux-v2/tex"
os.makedirs(OUT, exist_ok=True)


def h2r(h, a=255):
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def clamp(v, lo=0, hi=255):
    return max(lo, min(hi, int(round(v))))


def shade(rgba, d):
    return (clamp(rgba[0] + d), clamp(rgba[1] + d), clamp(rgba[2] + d), rgba[3])


def new(w=16, h=16, col=(0, 0, 0, 0)):
    return Image.new("RGBA", (w, h), col)


def save(img, name):
    img.save(os.path.join(OUT, name))


def soft_field(w, h, base_hex, amp=6, seed=1, horiz=0.0, vert=0.0):
    """Smooth, cohesive tileable 16x16 noise — NO harsh checkerboard speckles!"""
    rng = random.Random(seed)
    base = h2r(base_hex)
    grid = [[rng.uniform(-1, 1) for _ in range(w)] for _ in range(h)]
    # 1-pass tileable directional blur so pixels cluster naturally like hand-painted Jappa art
    img = new(w, h)
    px = img.load()
    for y in range(h):
        for x in range(w):
            v = grid[y][x] * 0.42
            v += (grid[y][(x - 1) % w] + grid[y][(x + 1) % w]) * (0.14 + horiz * 0.14)
            v += (grid[(y - 1) % h][x] + grid[(y + 1) % h][x]) * (0.14 + vert * 0.14)
            v += (grid[(y - 1) % h][(x - 1) % w] + grid[(y + 1) % h][(x + 1) % w]) * 0.08
            px[x, y] = shade(base, v * amp)
    return img


def rect(img, x, y, w, h, col):
    d = ImageDraw.Draw(img)
    d.rectangle([x, y, x + w - 1, y + h - 1], fill=col)


def build_all():
    # =========================================================================
    # 1. OVERWORLD TERRAIN (calm, authentic vanilla Jappa palettes!)
    # =========================================================================
    # Grass top — iconic lush plains green, soft diagonal tuft clustering
    gt = soft_field(16, 16, "#7ab855", amp=13, seed=10)
    rng = random.Random(11)
    p = gt.load()
    for _ in range(18):
        x, y = rng.randrange(16), rng.randrange(16)
        d = rng.choice([-11, -7, 8, 12])
        p[x, y] = shade(p[x, y], d)
        p[(x + 1) % 16, y] = shade(p[(x + 1) % 16, y], d * 0.6)
    save(gt, "grass_top.png")

    # Dirt — authentic soft earthy vanilla brown with a few tiny subtle grey pebbles
    dt = soft_field(16, 16, "#8d6647", amp=12, seed=12)
    dp = dt.load()
    for _ in range(12):
        x, y = rng.randrange(16), rng.randrange(16)
        dp[x, y] = shade(dp[x, y], rng.choice([-15, 11]))
    for (px, py) in [(3, 4), (11, 2), (6, 11), (13, 12), (2, 13), (9, 7)]:
        dp[px, py] = h2r("#7e7a76")
    save(dt, "dirt.png")

    # Grass side — clean iconic jagged overhanging grass fringe over dirt
    gs = dt.copy()
    gsp = gs.load()
    fringe = [3, 4, 2, 4, 5, 3, 2, 5, 4, 3, 4, 3, 2, 4, 5, 3]
    for x in range(16):
        dep = fringe[x]
        for y in range(dep):
            c = p[x, y]
            if y == dep - 1:
                c = shade(c, -16)
            elif y == 0:
                c = shade(c, 5)
            gsp[x, y] = c
        if dep < 16:
            gsp[x, dep] = shade(gsp[x, dep], -18)  # subtle soft contact under-lip
    save(gs, "grass_side.png")

    # Snow & snowy grass side
    sn = soft_field(16, 16, "#f2fafb", amp=7, seed=14, horiz=0.4)
    save(sn, "snow.png")

    gss = dt.copy()
    gssp = gss.load()
    snp = sn.load()
    for x in range(16):
        dep = fringe[(x + 3) % 16] + 1
        for y in range(dep):
            gssp[x, y] = shade(snp[x, y], -10 if y == dep - 1 else 2)
        if dep < 16:
            gssp[x, dep] = shade(gssp[x, dep], -16)
    save(gss, "grass_snow_side.png")

    # Sand — smooth silky warm vanilla sand
    sa = soft_field(16, 16, "#dfd5a2", amp=10, seed=15, horiz=0.6)
    save(sa, "sand.png")

    # Stone — calm neutral stratified Jappa stone (long soft horizontal strokes!)
    st = soft_field(16, 16, "#7f8082", amp=11, seed=16, horiz=1.2)
    stp = st.load()
    for y in range(16):
        x = rng.randrange(16)
        ln = rng.randint(3, 6)
        d = rng.choice([-8, 7])
        for i in range(ln):
            stp[(x + i) % 16, y] = shade(stp[(x + i) % 16, y], d)
    save(st, "stone.png")

    # Stone bump
    save(st.convert("L"), "stone_bump.png")

    # Cobblestone — rounded Jappa cobbles with soft mortar (never harsh pure black!)
    cb = soft_field(16, 16, "#838486", amp=10, seed=17)
    cbb = new(16, 16, h2r("#c8c8c8"))
    seams = [
        (0, 3, 16, 1), (0, 8, 16, 1), (0, 12, 16, 1),
        (5, 0, 1, 3), (11, 0, 1, 3),
        (3, 4, 1, 4), (9, 4, 1, 4), (14, 4, 1, 4),
        (6, 9, 1, 3), (12, 9, 1, 3),
        (2, 13, 1, 3), (8, 13, 1, 3),
    ]
    for (x, y, w, h) in seams:
        rect(cb, x, y, w, h, h2r("#5c5d5f"))
        rect(cbb, x, y, w, h, h2r("#484848"))
    for (x, y, w) in [(1, 1, 3), (7, 1, 3), (4, 5, 4), (10, 5, 3), (1, 10, 4), (7, 10, 4), (4, 14, 3), (10, 14, 4)]:
        rect(cb, x, y, w, 1, h2r("#9a9b9e"))
        rect(cbb, x, y, w, 1, h2r("#f0f0f0"))
    save(cb, "cobble.png")
    save(cbb.convert("L"), "cobble_bump.png")

    # Mossy cobblestone
    mc = cb.copy()
    mcp = mc.load()
    for (x, y, w, h) in seams:
        if rng.random() < 0.72:
            for yy in range(y, min(16, y + h + 1)):
                for xx in range(x, min(16, x + w)):
                    if rng.random() < 0.45:
                        mcp[xx, yy] = h2r(rng.choice(["#557d36", "#649141", "#4a6e2f"]))
    save(mc, "mossy_cobble.png")

    # Moss block — soft velvety lush-cave green
    ms = soft_field(16, 16, "#5c7d2f", amp=13, seed=18)
    save(ms, "moss.png")

    # =========================================================================
    # 2. WOOD, VILLAGE & FANCY ALPHA-CUTOUT LEAVES
    # =========================================================================
    # Oak log side & top
    ol = soft_field(16, 16, "#6d5535", amp=12, seed=20, vert=1.4)
    for x in [2, 6, 11, 14]:
        rect(ol, x, 0, 1, 16, h2r("#564126"))
    save(ol, "oak_log_side.png")
    save(ol.convert("L"), "oak_log_bump.png")

    olt = new(16, 16, h2r("#5d472a"))
    rect(olt, 1, 1, 14, 14, h2r("#b38e59"))
    rect(olt, 3, 3, 10, 10, h2r("#9b7847"))
    rect(olt, 4, 4, 8, 8, h2r("#bc9862"))
    rect(olt, 6, 6, 4, 4, h2r("#8c6b3e"))
    rect(olt, 7, 7, 2, 2, h2r("#af8a55"))
    save(olt, "oak_log_top.png")

    # Spruce log side
    spl = soft_field(16, 16, "#3c2713", amp=10, seed=21, vert=1.4)
    for x in [3, 8, 13]:
        rect(spl, x, 0, 1, 16, h2r("#2c1c0d"))
    save(spl, "spruce_log_side.png")

    # Birch log side
    bl = soft_field(16, 16, "#e3e0d7", amp=7, seed=22, horiz=0.4)
    for (x, y, w) in [(2, 3, 4), (10, 2, 3), (5, 7, 5), (1, 11, 4), (10, 11, 4), (6, 14, 3)]:
        rect(bl, x, y, w, 1, h2r("#3a3834"))
        rect(bl, x + 1, min(15, y + 1), max(1, w - 2), 1, h2r("#9e9990"))
    save(bl, "birch_log_side.png")

    # Oak planks
    op = soft_field(16, 16, "#b48f5a", amp=10, seed=23, horiz=1.2)
    opb = new(16, 16, h2r("#c8c8c8"))
    for y in [0, 4, 8, 12]:
        rect(op, 0, y, 16, 1, h2r("#7d5e35"))
        rect(opb, 0, y, 16, 1, h2r("#505050"))
    for (x, y) in [(7, 0), (13, 4), (4, 8), (10, 12)]:
        rect(op, x, y, 1, 4, h2r("#7d5e35"))
        rect(opb, x, y, 1, 4, h2r("#505050"))
    save(op, "oak_planks.png")
    save(opb.convert("L"), "oak_planks_bump.png")

    # Spruce planks (for cozy village roofs!)
    spp = soft_field(16, 16, "#755431", amp=9, seed=24, horiz=1.2)
    for y in [0, 4, 8, 12]:
        rect(spp, 0, y, 16, 1, h2r("#4f371e"))
    for (x, y) in [(5, 0), (12, 4), (3, 8), (9, 12)]:
        rect(spp, x, y, 1, 4, h2r("#4f371e"))
    save(spp, "spruce_planks.png")

    # White wool (for crisp cozy village cottage walls)
    ww = soft_field(16, 16, "#e8e6e1", amp=8, seed=25)
    save(ww, "white_wool.png")

    # Fancy alpha-cutout Oak leaves (authentic clustered leaf blades + dappled light holes!)
    leaf_mask = [
        "###.##.###.###.#",
        "#####.#####.####",
        ".###.#####.###.#",
        "####.###.#######",
        "###.#####.###.##",
        "##.#######.#####",
        "#####.#.#####.##",
        "####.###.####.##",
        "##.#####.#######",
        "#.#####.###.####",
        "######.###.#####",
        "####.#####.####.",
        "###.#######.###.",
        "##.####.#.######",
        "#####.###.######",
        "###.#####.###.##",
    ]
    ol_base = soft_field(16, 16, "#589c36", amp=15, seed=26)
    olf = new(16, 16)
    olbp, olfp = ol_base.load(), olf.load()
    for y in range(16):
        for x in range(16):
            if leaf_mask[y][x] == "#":
                olfp[x, y] = olbp[x, y]
    save(olf, "oak_leaves.png")

    sp_base = soft_field(16, 16, "#3f6e4e", amp=13, seed=27)
    slf = new(16, 16)
    spbp, slfp = sp_base.load(), slf.load()
    for y in range(16):
        for x in range(16):
            if leaf_mask[(y + 5) % 16][(x + 7) % 16] == "#":
                slfp[x, y] = spbp[x, y]
    save(slf, "spruce_leaves.png")

    # Glass pane (warm-lit village cottage window)
    gl = new(16, 16, h2r("#ffe6a3"))
    rect(gl, 0, 0, 16, 1, h2r("#9c7a4c"))
    rect(gl, 0, 15, 16, 1, h2r("#9c7a4c"))
    rect(gl, 0, 0, 1, 16, h2r("#9c7a4c"))
    rect(gl, 15, 0, 1, 16, h2r("#9c7a4c"))
    rect(gl, 7, 1, 2, 14, h2r("#a88454"))
    rect(gl, 1, 7, 14, 2, h2r("#a88454"))
    rect(gl, 2, 2, 3, 2, h2r("#fff8db"))
    save(gl, "window_lit.png")

    # =========================================================================
    # 3. CAVE / DEEPSLATE / ORES / CRAFTING / NETHER
    # =========================================================================
    ds = soft_field(16, 16, "#4d5056", amp=10, seed=30, horiz=1.2)
    save(ds, "deepslate.png")

    # Deepslate bricks (just like JudeLow's dungeon wall!)
    db = soft_field(16, 16, "#4c4f55", amp=9, seed=31, horiz=0.9)
    dbb = new(16, 16, h2r("#d0d0d0"))
    for y in [0, 7, 15]:
        rect(db, 0, y, 16, 1, h2r("#2c2e33"))
        rect(dbb, 0, y, 16, 1, h2r("#383838"))
    rect(db, 7, 0, 1, 8, h2r("#2c2e33")); rect(dbb, 7, 0, 1, 8, h2r("#383838"))
    rect(db, 0, 8, 1, 8, h2r("#2c2e33")); rect(dbb, 0, 8, 1, 8, h2r("#383838"))
    rect(db, 15, 8, 1, 8, h2r("#2c2e33")); rect(dbb, 15, 8, 1, 8, h2r("#383838"))
    rect(db, 1, 1, 5, 1, h2r("#62666e"))
    rect(db, 9, 1, 6, 1, h2r("#62666e"))
    rect(db, 2, 8, 12, 1, h2r("#62666e"))
    save(db, "deepslate_bricks.png")
    save(dbb.convert("L"), "deepslate_bricks_bump.png")

    # Chiseled deepslate
    cd = ds.copy()
    rect(cd, 0, 0, 16, 1, h2r("#26282d")); rect(cd, 0, 15, 16, 1, h2r("#26282d"))
    rect(cd, 0, 0, 1, 16, h2r("#26282d")); rect(cd, 15, 0, 1, 16, h2r("#26282d"))
    rect(cd, 3, 3, 10, 10, h2r("#2c2e34")); rect(cd, 4, 4, 8, 8, h2r("#5c6068"))
    rect(cd, 6, 6, 4, 4, h2r("#2c2e34")); rect(cd, 7, 7, 2, 2, h2r("#6b707a"))
    save(cd, "chiseled_deepslate.png")

    # Emerald ore & Diamond ore (refined luminous jewel pockets inside deepslate!)
    def make_ore(spots, dark, mid, bright, name):
        img = ds.copy()
        em = new(16, 16, h2r("#000000"))
        for (x, y, w, h) in spots:
            rect(img, x, y, w, h, h2r(dark))
            rect(img, x + 1, y + 1, max(1, w - 1), max(1, h - 1), h2r(mid))
            rect(img, x + 1, y + 1, 1, 1, h2r(bright))
            rect(em, x, y, w, h, h2r(dark))
            rect(em, x + 1, y + 1, max(1, w - 1), max(1, h - 1), h2r(mid))
            rect(em, x + 1, y + 1, 1, 1, h2r(bright))
        save(img, f"{name}.png")
        save(em, f"{name}_em.png")

    make_ore([(3, 2, 3, 3), (10, 3, 3, 3), (6, 7, 3, 4), (2, 11, 2, 3), (11, 10, 3, 3)],
             "#0a7a3e", "#1ed968", "#a6ffcb", "emerald_ore")
    make_ore([(2, 3, 3, 2), (9, 2, 3, 3), (6, 9, 3, 3), (11, 11, 2, 2)],
             "#178594", "#4de3d1", "#d4fffb", "diamond_ore")

    # Emerald block — classy rich Jappa emerald jewel block (NOT garish flat neon!)
    eb = new(16, 16, h2r("#0b7a3f"))
    rect(eb, 1, 1, 14, 14, h2r("#17b85a"))
    rect(eb, 3, 3, 10, 10, h2r("#0f8f47"))
    rect(eb, 4, 4, 8, 8, h2r("#2cd46f"))
    rect(eb, 6, 6, 4, 4, h2r("#19bd5e"))
    rect(eb, 1, 1, 13, 1, h2r("#8ef5b4")); rect(eb, 1, 1, 1, 13, h2r("#8ef5b4"))
    rect(eb, 4, 4, 7, 1, h2r("#b8ffd2")); rect(eb, 4, 4, 1, 7, h2r("#b8ffd2"))
    rect(eb, 5, 5, 2, 2, h2r("#e8fff1"))
    save(eb, "emerald_block.png")

    # Crafting table
    ct = new(16, 16, h2r("#6e4722"))
    rect(ct, 1, 1, 14, 14, h2r("#996535"))
    for gy in range(3):
        for gx in range(3):
            px, py = 2 + gx * 4, 2 + gy * 4
            rect(ct, px, py, 3, 3, h2r("#c9985c"))
            rect(ct, px, py, 2, 1, h2r("#d9ab70"))
            rect(ct, px + 2, py + 2, 1, 1, h2r("#b28148"))
    for c in [5, 9]:
        rect(ct, c, 2, 1, 11, h2r("#4a2d13"))
        rect(ct, 2, c, 11, 1, h2r("#4a2d13"))
    save(ct, "crafting_top.png")

    cs = op.copy()
    rect(cs, 0, 0, 16, 2, h2r("#6e4722")); rect(cs, 0, 0, 2, 16, h2r("#6e4722")); rect(cs, 14, 0, 2, 16, h2r("#6e4722"))
    rect(cs, 4, 5, 2, 2, h2r("#4f3318")); rect(cs, 4, 7, 2, 6, h2r("#cbd5e1"))
    rect(cs, 9, 5, 4, 2, h2r("#e2e8f0")); rect(cs, 10, 7, 1, 6, h2r("#5c3a1a"))
    save(cs, "crafting_side.png")

    # Furnace front (lit) + top
    ff = st.copy(); ffe = new(16, 16, h2r("#000000"))
    rect(ff, 0, 0, 16, 1, h2r("#555")); rect(ff, 0, 15, 16, 1, h2r("#555"))
    rect(ff, 3, 2, 10, 4, h2r("#222")); rect(ff, 3, 9, 10, 5, h2r("#24150e"))
    rect(ff, 4, 10, 8, 4, h2r("#d93814")); rect(ffe, 4, 10, 8, 4, h2r("#d93814"))
    rect(ff, 4, 11, 8, 3, h2r("#f97316")); rect(ffe, 4, 11, 8, 3, h2r("#f97316"))
    rect(ff, 5, 12, 6, 2, h2r("#fde047")); rect(ffe, 5, 12, 6, 2, h2r("#fde047"))
    rect(ff, 6, 13, 4, 1, h2r("#ffffff")); rect(ffe, 6, 13, 4, 1, h2r("#ffffff"))
    save(ff, "furnace_front.png"); save(ffe, "furnace_front_em.png")

    ft = st.copy()
    rect(ft, 0, 0, 16, 1, h2r("#555")); rect(ft, 0, 15, 16, 1, h2r("#555"))
    rect(ft, 2, 2, 12, 1, h2r("#5c5c5c")); rect(ft, 2, 13, 12, 1, h2r("#5c5c5c"))
    save(ft, "furnace_top.png")

    # Bookshelf
    bs = op.copy()
    rect(bs, 0, 2, 16, 5, h2r("#2c1d10")); rect(bs, 0, 10, 16, 5, h2r("#2c1d10"))
    cols = ["#9f2a2a", "#2b528c", "#2f6e3f", "#8a4b1f", "#9e721b", "#643485", "#b33b2d", "#246c7a"]
    for sy in [2, 10]:
        bx = 0
        while bx < 16:
            bw = 2 if (bx + 2 <= 16 and rng.random() > 0.3) else 1
            bh = 4 if rng.random() > 0.45 else 5
            rect(bs, bx, sy + (5 - bh), bw, bh, h2r(rng.choice(cols)))
            rect(bs, bx, sy + (5 - bh) + 1, bw, 1, h2r("#e8d9b5"))
            bx += bw
    save(bs, "bookshelf.png")

    # Chest
    chs = new(16, 16, h2r("#4a2e10"))
    rect(chs, 1, 1, 14, 14, h2r("#a8742a")); rect(chs, 2, 2, 12, 12, h2r("#b88235"))
    rect(chs, 0, 5, 16, 1, h2r("#4a2e10"))
    rect(chs, 2, 8, 12, 1, h2r("#946321")); rect(chs, 2, 11, 12, 1, h2r("#946321"))
    save(chs, "chest_side.png")
    chf = chs.copy()
    rect(chf, 7, 4, 2, 4, h2r("#cbd5e1")); rect(chf, 7, 7, 2, 1, h2r("#94a3b8"))
    save(chf, "chest_front.png")

    # Obsidian, Blackstone bricks, Gilded blackstone, Crying obsidian (subtle refined glow!)
    ob = soft_field(16, 16, "#1b1429", amp=12, seed=40)
    save(ob, "obsidian.png")

    co = ob.copy(); coe = new(16, 16, h2r("#000000"))
    for (x, y, w, h) in [(2, 2, 2, 3), (8, 5, 2, 2), (12, 3, 2, 4), (5, 10, 2, 3), (11, 11, 2, 2)]:
        rect(co, x, y, w, h, h2r("#7e22ce")); rect(co, x, y, 1, max(1, h - 1), h2r("#c084fc"))
        rect(coe, x, y, w, h, h2r("#7e22ce")); rect(coe, x, y, 1, max(1, h - 1), h2r("#d8b4fe"))
    save(co, "crying_obsidian.png"); save(coe, "crying_obsidian_em.png")

    bb = soft_field(16, 16, "#342f38", amp=9, seed=41, horiz=0.9)
    bbb = new(16, 16, h2r("#c8c8c8"))
    for y in [0, 7, 15]:
        rect(bb, 0, y, 16, 1, h2r("#1c191f")); rect(bbb, 0, y, 16, 1, h2r("#383838"))
    rect(bb, 7, 0, 1, 8, h2r("#1c191f")); rect(bb, 0, 8, 1, 8, h2r("#1c191f"))
    rect(bb, 1, 1, 5, 1, h2r("#47414d")); rect(bb, 2, 8, 12, 1, h2r("#47414d"))
    save(bb, "blackstone_bricks.png"); save(bbb.convert("L"), "blackstone_bricks_bump.png")

    gbb = bb.copy()
    for (x, y, w, h) in [(3, 3, 3, 2), (11, 11, 3, 2), (6, 10, 2, 2)]:
        rect(gbb, x, y, w, h, h2r("#c97e14")); rect(gbb, x, y, 2, 1, h2r("#f5c842"))
    save(gbb, "gilded_blackstone.png")

    nr = soft_field(16, 16, "#632929", amp=12, seed=42)
    save(nr, "netherrack.png")

    # Nether portal — soft dreamy iconic swirling lavender-violet (NOT harsh zebra stripes!)
    np_img = new(16, 16); npp = np_img.load()
    for y in range(16):
        for x in range(16):
            dx, dy = x - 7.5, y - 7.5
            r = math.hypot(dx, dy)
            ang = math.atan2(dy, dx)
            v = math.sin(ang * 2.0 + r * 0.45) * 0.35 + math.cos(dx * 0.4 - dy * 0.45) * 0.25 + 0.5
            npp[x, y] = h2r("#b66ef7" if v > 0.72 else "#8f3ee0" if v > 0.46 else "#6b22b8" if v > 0.22 else "#4b1487")
    save(np_img, "nether_portal.png")

    # Lava — authentic glowing molten Minecraft orange-gold
    la = soft_field(16, 16, "#e35b14", amp=24, seed=43)
    lap = la.load()
    for (x, y, w, h) in [(2, 3, 4, 2), (9, 8, 4, 2), (4, 13, 3, 2), (11, 2, 3, 2)]:
        rect(la, x, y, w, h, h2r("#f7c831"))
        rect(la, x + 1, y, max(1, w - 2), 1, h2r("#fff2a6"))
    for (x, y, w, h) in [(0, 1, 2, 2), (13, 5, 2, 2), (7, 12, 2, 2)]:
        rect(la, x, y, w, h, h2r("#942009"))
    save(la, "lava.png")

    # Lantern & Soul lantern
    for nm, o, m, c in [("lantern", "#e88b14", "#fcd34d", "#fffbeb"), ("soul_lantern", "#0891b2", "#67e8f9", "#ecfeff")]:
        im = new(16, 16, h2r("#2e3440")); em = new(16, 16, h2r("#000000"))
        rect(im, 3, 3, 10, 10, h2r(o)); rect(im, 4, 4, 8, 8, h2r(m)); rect(im, 6, 5, 4, 6, h2r(c))
        rect(im, 7, 3, 2, 10, h2r("#38404f"))
        rect(em, 3, 3, 10, 10, h2r(o)); rect(em, 4, 4, 8, 8, h2r(m)); rect(em, 7, 3, 2, 10, h2r("#000000"))
        save(im, f"{nm}.png"); save(em, f"{nm}_em.png")

    # Torch
    tr = new(8, 16, h2r("#6e4c28"))
    rect(tr, 2, 5, 4, 11, h2r("#855e34")); rect(tr, 0, 4, 8, 2, h2r("#2c1d0f"))
    rect(tr, 0, 0, 8, 4, h2r("#ea580c")); rect(tr, 1, 0, 6, 3, h2r("#facc15")); rect(tr, 2, 0, 4, 2, h2r("#fef9c3"))
    save(tr, "torch.png")

    # =========================================================================
    # 4. X-CROSSED FLORA & ANIMATED PIXEL FIRE
    # =========================================================================
    sg = new(16, 16)
    for (bx, bh, col) in [(2, 7, "#56963c"), (4, 10, "#6eb04f"), (6, 8, "#5fa143"), (8, 12, "#7ec25d"),
                          (10, 9, "#65a648"), (12, 10, "#75b856"), (13, 7, "#4f8c37")]:
        for i in range(bh):
            bend = (-1 if bx < 8 else 1) if i > bh - 3 else 0
            sg.putpixel((max(0, min(15, bx + bend)), 15 - i), h2r(col))
    save(sg, "short_grass.png")

    pp = new(16, 16)
    rect(pp, 7, 10, 2, 6, h2r("#3e7d2e")); rect(pp, 5, 13, 2, 2, h2r("#52993e")); rect(pp, 9, 12, 2, 2, h2r("#52993e"))
    rect(pp, 5, 5, 6, 5, h2r("#d92b2b")); rect(pp, 6, 4, 4, 5, h2r("#ef4444")); rect(pp, 7, 7, 2, 2, h2r("#2a1212"))
    save(pp, "poppy.png")

    dn = new(16, 16)
    rect(dn, 7, 11, 2, 5, h2r("#3e7d2e")); rect(dn, 5, 7, 6, 4, h2r("#e5b012")); rect(dn, 6, 6, 4, 4, h2r("#f7ce2e")); rect(dn, 7, 7, 2, 1, h2r("#fef08a"))
    save(dn, "dandelion.png")

    sc = new(16, 16)
    for sx in [2, 6, 10, 13]:
        rect(sc, sx, 0, 2, 16, h2r("#7fb354" if sx % 4 == 2 else "#6c9e44"))
        rect(sc, sx, 4, 2, 1, h2r("#9fd16f")); rect(sc, sx, 11, 2, 1, h2r("#9fd16f"))
    save(sc, "sugar_cane.png")

    vn = new(16, 16)
    for x in range(1, 15):
        if x % 3 == 0: continue
        ln = rng.randint(6, 15)
        for y in range(ln):
            if rng.random() > 0.25:
                vn.putpixel((x, y), h2r(rng.choice(["#3d8740", "#52a352"])))
    save(vn, "vine.png")

    gbv = new(16, 16); gbve = new(16, 16, h2r("#000000"))
    rect(gbv, 7, 0, 2, 14, h2r("#3e7a3b")); rect(gbv, 5, 3, 2, 2, h2r("#52994d")); rect(gbv, 9, 7, 2, 2, h2r("#52994d"))
    for (bx, by) in [(4, 5), (9, 2), (6, 11)]:
        rect(gbv, bx, by, 3, 3, h2r("#f59e0b")); rect(gbv, bx + 1, by, 1, 2, h2r("#fef08a"))
        rect(gbve, bx, by, 3, 3, h2r("#f59e0b")); rect(gbve, bx + 1, by, 1, 2, h2r("#fef9c3"))
    save(gbv, "glow_berries.png"); save(gbve, "glow_berries_em.png")

    dr = new(16, 16)
    for y in range(15):
        half = max(0, int((1 - y / 15) * 4))
        for x in range(8 - half, 8 + half):
            dr.putpixel((x, y), h2r("#8c7365" if x < 8 else "#755e52"))
    save(dr, "dripstone.png")

    lp = new(16, 16)
    rect(lp, 2, 2, 12, 12, h2r("#296933")); rect(lp, 3, 3, 10, 10, h2r("#388543"))
    for (cx, cy) in [(2, 2), (12, 2), (2, 12), (12, 12)]:
        rect(lp, cx, cy, 2, 2, (0, 0, 0, 0))
    rect(lp, 8, 2, 2, 6, (0, 0, 0, 0))
    save(lp, "lily_pad.png")

    # 4-frame animated pixel fire
    for fi in range(4):
        fc = new(16, 16)
        rf = random.Random(800 + fi * 19)
        for x in range(1, 15):
            edge = 1 - abs((x - 7.5) / 7.5)
            fh = int((5 + edge * 8) + math.sin(x * 1.2 + fi * 1.7) * 2.5)
            for y in range(15, max(-1, 15 - fh - 1), -1):
                ny = (15 - y) / max(1, fh)
                if ny > 0.78 and rf.random() < 0.35:
                    continue
                c = "#fef9c3" if ny < 0.25 else "#facc15" if ny < 0.5 else "#f97316" if ny < 0.78 else "#dc2626"
                fc.putpixel((x, y), h2r(c))
        save(fc, f"fire_{fi}.png")

    # Enchanting rune sprites (clean geometric Standard Galactic Alphabet)
    runes = [
        ["..#..#..", "..#..#..", "........", ".######.", "........", "...##...", "........", "........"],
        [".#####..", ".#......", ".#..#...", ".#......", ".#......", "....#...", "........", "........"],
        ["...#....", "...#....", ".#.#.#..", "...#....", ".#####..", "........", "........", "........"],
        [".#...#..", "..#.#...", "........", ".#...#..", ".#####..", "...#....", "........", "........"],
    ]
    for i, pat in enumerate(runes):
        im = new(8, 8)
        for y in range(8):
            for x in range(8):
                if pat[y][x] == "#":
                    im.putpixel((x, y), h2r("#ffffff"))
        save(im, f"rune_{i}.png")

    # =========================================================================
    # 5. TRUE-TO-MINECRAFT SLEEK JAPPA DIAMOND ARMOR (NO ugly thick dark T!)
    # =========================================================================
    da = soft_field(16, 16, "#3be0cc", amp=10, seed=50)
    rect(da, 0, 0, 16, 1, h2r("#8efaf0")); rect(da, 0, 0, 1, 16, h2r("#7cf5e8"))
    rect(da, 0, 15, 16, 1, h2r("#1d9c92")); rect(da, 15, 0, 1, 16, h2r("#1d9c92"))
    save(da, "diamond_plate.png")

    # Helmet front — clean sleek vanilla Minecraft visor (NO heavy dark border!)
    dh = da.copy()
    rect(dh, 2, 5, 12, 11, (0, 0, 0, 0))
    rect(dh, 7, 5, 2, 3, h2r("#2fd1bf"))  # iconic subtle nose bridge
    rect(dh, 7, 4, 2, 1, h2r("#a8fff6"))
    rect(dh, 1, 5, 1, 8, h2r("#24b8a8")); rect(dh, 14, 5, 1, 8, h2r("#24b8a8"))
    rect(dh, 2, 4, 12, 1, h2r("#9efcf2"))
    save(dh, "diamond_helm_front.png")

    # Chestplate front — authentic sleek sculpted vanilla Jappa chestplate!
    dc = da.copy()
    rect(dc, 5, 0, 6, 2, (0, 0, 0, 0))  # clean collar notch
    rect(dc, 4, 0, 1, 2, h2r("#1d9c92")); rect(dc, 11, 0, 1, 2, h2r("#1d9c92"))
    rect(dc, 5, 2, 6, 1, h2r("#1d9c92"))
    # Soft luminous chest bevel shine (like real Minecraft diamond_layer_1!)
    rect(dc, 2, 3, 5, 3, h2r("#7ef7ea")); rect(dc, 9, 3, 5, 3, h2r("#7ef7ea"))
    rect(dc, 3, 4, 3, 1, h2r("#c9fff9")); rect(dc, 10, 4, 3, 1, h2r("#c9fff9"))
    rect(dc, 3, 7, 10, 2, h2r("#52ebda"))
    rect(dc, 7, 4, 2, 5, h2r("#28bfa8"))  # gentle recessed sternum (NOT dark teal!)
    rect(dc, 2, 11, 12, 1, h2r("#22a898"))
    rect(dc, 1, 13, 14, 2, h2r("#1c8c84"))
    rect(dc, 6, 13, 4, 2, h2r("#a8fff6"))  # clean gem buckle
    save(dc, "diamond_chest_front.png")

    # =========================================================================
    # 6. MODERN JUDELOW / SMP-STYLE 2-LAYER HERO SKIN (clean shaded face + 3D hair!)
    # =========================================================================
    # Head face (8x8 — clean warm shaded skin, crisp 2x2 gradient sapphire eyes, NO orange nose box!)
    face = new(8, 8, h2r("#f0be96"))
    rect(face, 0, 0, 8, 2, h2r("#e5af86"))  # soft forehead shadow under hair
    rect(face, 0, 0, 1, 8, h2r("#e3ad84")); rect(face, 7, 0, 1, 8, h2r("#e3ad84"))  # cheek contour
    rect(face, 1, 7, 6, 1, h2r("#dca47b"))  # subtle chin shadow
    # Subtle warm hair top base (3D hair bangs overlay handles the stylish fringe!)
    rect(face, 0, 0, 8, 2, h2r("#2e1e17"))
    # Crisp expressive 2x2 modern SMP sapphire eyes (y=4..5, x=1..2 and x=5..6)
    # Left eye (x=1..2)
    face.putpixel((1, 4), h2r("#ffffff")); face.putpixel((1, 5), h2r("#eef2f7"))
    face.putpixel((2, 4), h2r("#1d4ed8")); face.putpixel((2, 5), h2r("#38bdf8"))
    # Right eye (x=5..6)
    face.putpixel((6, 4), h2r("#ffffff")); face.putpixel((6, 5), h2r("#eef2f7"))
    face.putpixel((5, 4), h2r("#1d4ed8")); face.putpixel((5, 5), h2r("#38bdf8"))
    # Tiny crisp rosy-tan cheek softness + subtle determined mouth
    face.putpixel((3, 6), h2r("#cf946d")); face.putpixel((4, 6), h2r("#cf946d"))
    save(face, "hero_face.png")

    # Head side (8x8)
    hside = new(8, 8, h2r("#eab68d"))
    rect(hside, 0, 0, 8, 3, h2r("#2e1e17"))
    rect(hside, 0, 3, 3, 3, h2r("#2e1e17"))
    rect(hside, 0, 6, 2, 1, h2r("#3d281f"))
    save(hside, "hero_head_side.png")

    # Hair cap (8x8)
    hair = soft_field(8, 8, "#332119", amp=10, seed=60)
    save(hair, "hero_hair.png")

    # 3D Outer Hair Bangs Overlay (8x8 front, transparent except fluffy side-swept bangs!)
    hb = new(8, 8)
    rect(hb, 0, 0, 8, 2, h2r("#3a261c"))
    rect(hb, 1, 2, 2, 1, h2r("#472f23"))
    rect(hb, 4, 2, 3, 1, h2r("#3a261c"))
    hb.putpixel((0, 2), h2r("#2b1b14")); hb.putpixel((7, 2), h2r("#2b1b14"))
    hb.putpixel((0, 3), h2r("#2b1b14")); hb.putpixel((7, 3), h2r("#2b1b14"))
    rect(hb, 2, 0, 2, 1, h2r("#5c3d2e")); rect(hb, 5, 1, 2, 1, h2r("#5c3d2e"))  # subtle hair shine!
    save(hb, "hero_bangs.png")

    # Hero cape (16x24 crimson-and-gold crest)
    cp = soft_field(16, 24, "#9e1c24", amp=10, seed=62)
    rect(cp, 0, 0, 16, 1, h2r("#f5b82e")); rect(cp, 0, 22, 16, 2, h2r("#f5b82e"))
    rect(cp, 0, 0, 1, 24, h2r("#f5b82e")); rect(cp, 15, 0, 1, 24, h2r("#f5b82e"))
    rect(cp, 7, 7, 2, 8, h2r("#fde68a")); rect(cp, 6, 9, 4, 4, h2r("#fde68a")); rect(cp, 5, 10, 6, 2, h2r("#fde68a"))
    save(cp, "hero_cape.png")

    # Mobs: Creeper, Zombie, Sheep
    crb = soft_field(16, 16, "#45b538", amp=20, seed=70)
    save(crb, "creeper_body.png")
    crf = crb.copy()
    rect(crf, 2, 4, 4, 4, h2r("#111710")); rect(crf, 10, 4, 4, 4, h2r("#111710"))
    rect(crf, 6, 8, 4, 4, h2r("#111710")); rect(crf, 4, 10, 8, 4, h2r("#111710"))
    rect(crf, 4, 12, 2, 4, h2r("#111710")); rect(crf, 10, 12, 2, 4, h2r("#111710"))
    save(crf, "creeper_face.png")

    zs = soft_field(16, 16, "#507d49", amp=12, seed=71)
    save(zs, "zombie_skin.png")
    zf = zs.copy()
    rect(zf, 0, 0, 16, 4, h2r("#32522d"))
    rect(zf, 2, 7, 4, 2, h2r("#141c13")); rect(zf, 10, 7, 4, 2, h2r("#141c13"))
    rect(zf, 6, 10, 4, 2, h2r("#385933")); rect(zf, 5, 13, 6, 1, h2r("#284224"))
    save(zf, "zombie_face.png")

    sf = new(16, 16, h2r("#e8cbb3"))
    rect(sf, 0, 0, 16, 4, h2r("#f0eee9")); rect(sf, 0, 4, 2, 12, h2r("#f0eee9")); rect(sf, 14, 4, 2, 12, h2r("#f0eee9"))
    rect(sf, 2, 6, 4, 2, h2r("#ffffff")); rect(sf, 10, 6, 4, 2, h2r("#ffffff"))
    rect(sf, 2, 6, 2, 2, h2r("#1f2937")); rect(sf, 12, 6, 2, 2, h2r("#1f2937"))
    rect(sf, 5, 10, 6, 4, h2r("#f2a7af"))
    save(sf, "sheep_face.png")

    # =========================================================================
    # 7. OFFICIAL-MOJANG-STYLE LOGO FACE & CRISP TAGLINE
    # =========================================================================
    # Smooth heroic molten-gold with subtle stone-chisel grain (NO noisy waffle grid!)
    lf = new(128, 128); lfp = lf.load()
    rl = random.Random(777)
    stops = [(0.0, (255, 246, 200)), (0.38, (250, 198, 62)), (0.72, (224, 132, 18)), (1.0, (176, 68, 8))]
    for y in range(128):
        t = y / 127.0
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]; t1, c1 = stops[i + 1]
            if t0 <= t <= t1:
                f = (t - t0) / (t1 - t0)
                base = (c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f)
                break
        for x in range(128):
            lfp[x, y] = (clamp(base[0]), clamp(base[1]), clamp(base[2]), 255)
    # Very gentle large-pixel chiseled variation + 2 subtle Minecraft logo crack notches
    for y in range(0, 128, 8):
        for x in range(0, 128, 8):
            d = rl.choice([-8, -4, 0, 0, 4, 8])
            if d:
                for yy in range(y, y + 8):
                    for xx in range(x, x + 8):
                        lfp[xx, yy] = shade(lfp[xx, yy], d)
    rect(lf, 24, 34, 18, 4, (110, 45, 6, 130)); rect(lf, 38, 34, 4, 16, (110, 45, 6, 130))
    rect(lf, 84, 72, 20, 4, (110, 45, 6, 130)); rect(lf, 100, 72, 4, 18, (110, 45, 6, 130))
    save(lf, "logo_face.png")

    # Crisp wide tagline strip
    tg = new(1920, 180)
    td = ImageDraw.Draw(tg)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 54)
    except Exception:
        font = ImageFont.load_default()
    text = "C R A F T   ·   E X P L O R E   ·   C O N Q U E R"
    bbox = td.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    cx, cy = 960, 90
    td.text((cx - tw // 2 + 2, cy - th // 2 + 3), text, font=font, fill=(0, 0, 0, 190))
    td.text((cx - tw // 2, cy - th // 2), text, font=font, fill=(255, 244, 214, 255))
    # Flanking tapering gold accent lines
    for i in range(180):
        a = int(230 * (i / 179.0))
        td.line([(cx - tw // 2 - 220 + i, cy - 2), (cx - tw // 2 - 220 + i, cy + 2)], fill=(250, 204, 72, a))
        td.line([(cx + tw // 2 + 220 - i, cy - 2), (cx + tw // 2 + 220 - i, cy + 2)], fill=(250, 204, 72, a))
    save(tg, "tagline.png")

    print(f"Generated {len(os.listdir(OUT))} textures in {OUT}")


if __name__ == "__main__":
    build_all()
