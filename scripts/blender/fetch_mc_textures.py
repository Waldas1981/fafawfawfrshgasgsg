#!/usr/bin/env python3
"""
Download official vanilla Minecraft 16x16 textures directly from Mojang/bedrock-samples
into a local folder (never committed to Git — respects Mojang's Minecraft EULA) and
prepare ready-to-use PNGs plus the original Ayrux 64x64 skin, cape, and tagline card.

Usage:
  python3 scripts/blender/fetch_mc_textures.py /tmp/mc-tex-ready [--skip-download]
"""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from PIL import Image, ImageDraw, ImageFont

WANT_FILES = [
    "resource_pack/textures/blocks/planks_spruce.png",
    "resource_pack/textures/blocks/planks_oak.png",
    "resource_pack/textures/blocks/spruce_trapdoor.png",
    "resource_pack/textures/blocks/log_spruce.png",
    "resource_pack/textures/blocks/log_spruce_top.png",
    "resource_pack/textures/blocks/stripped_spruce_log.png",
    "resource_pack/textures/blocks/stripped_spruce_log_top.png",
    "resource_pack/textures/blocks/leaves_spruce.tga",
    "resource_pack/textures/blocks/fern.tga",
    "resource_pack/textures/blocks/tallgrass.tga",
    "resource_pack/textures/blocks/double_plant_fern_top.tga",
    "resource_pack/textures/blocks/double_plant_fern_bottom.tga",
    "resource_pack/textures/blocks/snow.png",
    "resource_pack/textures/blocks/powder_snow.png",
    "resource_pack/textures/blocks/grass_side_snowed.png",
    "resource_pack/textures/blocks/dirt.png",
    "resource_pack/textures/blocks/cobblestone.png",
    "resource_pack/textures/blocks/stone.png",
    "resource_pack/textures/blocks/deepslate/deepslate.png",
    "resource_pack/textures/blocks/deepslate/polished_deepslate.png",
    "resource_pack/textures/blocks/obsidian.png",
    "resource_pack/textures/blocks/iron_block.png",
    "resource_pack/textures/blocks/blue_ice.png",
    "resource_pack/textures/blocks/observer_front.png",
    "resource_pack/textures/blocks/observer_side.png",
    "resource_pack/textures/blocks/observer_top.png",
    "resource_pack/textures/blocks/observer_back.png",
    "resource_pack/textures/blocks/observer_back_lit.png",
    "resource_pack/textures/blocks/lantern.png",
    "resource_pack/textures/blocks/chain1.png",
    "resource_pack/textures/blocks/redstone_torch_on.png",
    "resource_pack/textures/blocks/redstone_dust_line.png",
    "resource_pack/textures/blocks/redstone_dust_cross.png",
    "resource_pack/textures/blocks/redstone_block.png",
    "resource_pack/textures/blocks/sea_lantern.png",
    "resource_pack/textures/blocks/concrete_black.png",
    "resource_pack/textures/items/iron_sword.png",
    "resource_pack/textures/environment/moon_phases.png",
]


def tint_grayscale(img: Image.Image, rgb: tuple[int, int, int]) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    src = rgba.load()
    out = Image.new("RGBA", (w, h))
    dst = out.load()
    tr, tg, tb = rgb
    for y in range(h):
        for x in range(w):
            r, g, b, a = src[x, y]
            dst[x, y] = (r * tr // 255, g * tg // 255, b * tb // 255, a)
    return out


def crop_moon_exact(moon_full_path: str, out_path: str) -> None:
    """Crop the exact non-black 8x8 square full moon from the 32x32 moon_phases cell."""
    im = Image.open(moon_full_path).convert("RGBA")
    px = im.load()
    w, h = im.size
    xs, ys = [], []
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            if max(r, g, b) > 40:
                xs.append(x)
                ys.append(y)
    if xs and ys:
        box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
        im.crop(box).save(out_path)
    else:
        im.crop((12, 12, 20, 20)).save(out_path)


def make_ayrux_skin(out_path: str) -> None:
    """
    Generate an original, rich violet-indigo banded hooded Minecraft traveler skin (64x64)
    for Ayrux. Eyes are rendered separately as 3D recessed sclera + glowing pupil geometry,
    so the face eye slots are shaded deep pitch-charcoal for crisp brow shadows.
    """
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    px = im.load()

    def fill(x, y, w, h, col):
        c = (*col, 255) if len(col) == 3 else col
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                if 0 <= xx < 64 and 0 <= yy < 64:
                    px[xx, yy] = c

    # Rich moody violet-indigo palette inspired by reference lighting (original Ayrux design)
    indigo_hi = (102, 96, 198)
    indigo_mid = (76, 70, 160)
    indigo_lo = (52, 47, 118)
    indigo_deep = (34, 30, 82)
    band = (22, 19, 50)
    trim = (130, 124, 224)
    face_skin = (186, 168, 152)
    face_sh = (152, 134, 118)
    recess = (10, 8, 18)
    scarf = (118, 22, 48)
    scarf_hi = (156, 32, 64)
    boot = (18, 16, 38)
    boot_sole = (11, 10, 24)
    glove = (26, 23, 56)

    # --- HEAD (base 8x8x8 at u=0, v=0) ---
    # Fill all 4 sides + top + bottom with deep indigo hood base
    fill(0, 8, 32, 8, indigo_mid)
    fill(8, 0, 8, 8, indigo_hi)     # top
    fill(16, 0, 8, 8, indigo_deep)  # bottom
    # Subtle dark fabric shading on sides & back
    fill(0, 14, 32, 2, indigo_lo)
    fill(0, 8, 8, 2, indigo_hi)     # right top edge
    fill(16, 8, 8, 2, indigo_hi)    # left top edge
    fill(24, 10, 8, 4, indigo_lo)   # back
    fill(24, 14, 8, 2, band)
    # Sleek subtle twin woven seam stripes on hood top & front (original hooded jacket feel)
    fill(10, 0, 1, 8, trim)
    fill(13, 0, 1, 8, trim)
    fill(9, 0, 1, 8, indigo_lo)
    fill(14, 0, 1, 8, indigo_lo)
    # Front face (8..15, 8..15)
    fill(8, 8, 8, 2, indigo_hi)     # hood forehead
    fill(10, 8, 1, 2, trim)
    fill(13, 8, 1, 2, trim)
    fill(8, 10, 1, 6, indigo_mid)   # right hood cheek
    fill(15, 10, 1, 6, indigo_mid)  # left hood cheek
    fill(9, 10, 6, 3, recess)       # deep shadowed eye recess (3D glowing eyes sit here!)
    fill(9, 13, 6, 3, face_skin)    # lower face / warm lit chin
    fill(9, 13, 1, 3, face_sh)
    fill(14, 13, 1, 3, face_sh)
    fill(11, 14, 2, 1, face_sh)     # subtle nose/mouth shadow pixel
    fill(9, 15, 6, 1, indigo_deep)  # hood chin strap

    # --- HEAD OVERLAY (u=32, v=0) — raised 3D hood brim ---
    fill(40, 0, 8, 8, (*indigo_hi, 255))
    fill(42, 0, 1, 8, (*trim, 255))
    fill(45, 0, 1, 8, (*trim, 255))
    fill(32, 8, 8, 8, (*indigo_mid, 255))
    fill(32, 14, 8, 2, (*band, 255))
    fill(48, 8, 8, 8, (*indigo_mid, 255))
    fill(48, 14, 8, 2, (*band, 255))
    fill(56, 8, 8, 8, (*indigo_lo, 255))
    fill(56, 14, 8, 2, (*band, 255))
    # Front hood frame leaving face open (transparent)
    fill(40, 8, 8, 2, (*indigo_hi, 255))
    fill(42, 8, 1, 2, (*trim, 255))
    fill(45, 8, 1, 2, (*trim, 255))
    fill(40, 10, 1, 6, (*indigo_mid, 255))
    fill(47, 10, 1, 6, (*indigo_mid, 255))
    fill(41, 10, 6, 1, (*indigo_deep, 255))  # crisp sleek overhanging hood brow!
    fill(48, 0, 8, 8, (*indigo_deep, 255))

    # --- TORSO (8x12x4 at u=16, v=16) ---
    fill(16, 20, 24, 12, indigo_lo)
    fill(20, 16, 8, 4, indigo_mid)   # top shoulders
    fill(28, 16, 8, 4, band)         # bottom
    # Front jacket panel (20..27, 20..31)
    fill(21, 20, 6, 2, scarf)        # crimson collar scarf accent
    fill(22, 20, 4, 1, scarf_hi)
    fill(22, 22, 4, 9, indigo_mid)   # lighter inner tunic
    fill(20, 22, 2, 10, indigo_deep) # jacket left/right lapels
    fill(26, 22, 2, 10, indigo_deep)
    fill(23, 22, 2, 8, indigo_lo)    # center seam
    fill(16, 29, 24, 1, band)        # dark belt
    fill(23, 29, 2, 1, scarf_hi)     # subtle crimson belt clasp
    fill(16, 30, 24, 2, indigo_deep)
    # Back jacket (32..39, 20..31)
    fill(33, 21, 6, 8, indigo_mid)
    fill(32, 20, 8, 2, scarf)

    # --- ARMS (Right at u=40,v=16; Left at u=32,v=48) — sleek horizontal dark-banded indigo sleeves ---
    for u, v in [(40, 16), (32, 48)]:
        fill(u, v + 4, 16, 12, indigo_mid)
        fill(u + 4, v, 4, 4, indigo_hi)     # shoulder top
        fill(u + 8, v, 4, 4, glove)         # dark gloved palm bottom
        fill(u, v + 4, 16, 2, indigo_hi)    # bright upper shoulder cap
        fill(u, v + 7, 16, 1, band)         # sleek upper arm dark band
        fill(u, v + 8, 16, 2, indigo_lo)
        fill(u, v + 10, 16, 1, band)        # sleek forearm dark band
        fill(u, v + 11, 16, 2, indigo_mid)
        fill(u, v + 13, 16, 3, glove)       # dark gloved cuff & hand
        fill(u, v + 13, 16, 1, band)

    # --- LEGS (Right at u=0,v=16; Left at u=16,v=48) ---
    for u, v in [(0, 16), (16, 48)]:
        fill(u, v + 4, 16, 12, indigo_lo)
        fill(u + 4, v, 4, 4, indigo_deep)
        fill(u + 8, v, 4, 4, boot_sole)
        fill(u, v + 8, 16, 1, band)         # knee band
        fill(u, v + 12, 16, 1, scarf)       # tiny crimson boot trim
        fill(u, v + 13, 16, 2, boot)
        fill(u, v + 15, 16, 1, boot_sole)

    im.save(out_path)


def make_ayrux_cape(out_path: str) -> None:
    """Clean dark matte indigo-charcoal cape (64x32) with subtle crimson lower trim."""
    im = Image.new("RGBA", (64, 32), (24, 21, 46, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 63, 31], fill=(22, 19, 44, 255))
    d.rectangle([1, 1, 10, 16], fill=(32, 28, 66, 255))
    d.rectangle([1, 15, 10, 16], fill=(128, 24, 52, 255))
    d.rectangle([1, 1, 10, 2], fill=(46, 40, 92, 255))
    # Subtle minimal diamond emblem centered on back
    d.polygon([(5, 6), (7, 9), (5, 12), (3, 9)], fill=(148, 34, 68, 255))
    im.save(out_path)


def make_tagline(out_path: str, text: str = "A  M I N E C R A F T  C H A N N E L") -> None:
    """High-res transparent crisp tracked tagline card for Shot 8 reveal."""
    w, h = 1600, 140
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)
    font = None
    for fp in [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    ]:
        if os.path.exists(fp):
            font = ImageFont.truetype(fp, 36)
            break
    if font is None:
        font = ImageFont.load_default()
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx, ty = (w - tw) // 2, (h - th) // 2 - bbox[1]
    # Subtle soft dark drop shadow for readability over bright snow/moon
    for dx, dy in [(-2, 2), (2, 2), (0, 3), (0, -1)]:
        draw.text((tx + dx, ty + dy), text, font=font, fill=(2, 6, 16, 175))
    draw.text((tx, ty), text, font=font, fill=(236, 244, 255, 255))
    # Clean crisp thin flanking rules
    cy = h // 2
    rule_w = 110
    gap = 42
    if tx - gap - rule_w > 20:
        draw.rectangle([tx - gap - rule_w, cy - 1, tx - gap, cy + 1], fill=(190, 212, 245, 200))
        draw.rectangle([tx + tw + gap, cy - 1, tx + tw + gap + rule_w, cy + 1], fill=(190, 212, 245, 200))
    im.save(out_path)


def make_vignette(out_path: str, w: int = 640, h: int = 360) -> None:
    """Smooth radial cinema vignette mask (1.0 center -> 0.12 corners) — zero compositor blur cost!"""
    im = Image.new("L", (w, h), 255)
    px = im.load()
    for y in range(h):
        ny = (y / (h - 1) - 0.5) * 2.0
        for x in range(w):
            nx = (x / (w - 1) - 0.5) * 2.0
            r = math.sqrt(nx * nx * 0.78 + ny * ny * 0.92)
            t = max(0.0, min(1.0, (r - 0.42) / 0.85))
            v = 1.0 - (t * t * (3.0 - 2.0 * t)) * 0.88
            px[x, y] = int(v * 255)
    im.save(out_path)


def make_lamp_glow(out_path: str, s: int = 256) -> None:
    """Soft feathered warm-sepia radial glow matching image-1's recessed ceiling lamp falloff."""
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    px = im.load()
    for y in range(s):
        ny = (y / (s - 1) - 0.5) * 2.0
        for x in range(s):
            nx = (x / (s - 1) - 0.5) * 2.0
            r = math.sqrt(nx * nx + ny * ny)
            t = max(0.0, 1.0 - r)
            a = (t ** 2.4)
            px[x, y] = (255, 218, 168, int(a * 255))
    im.save(out_path)


def main() -> None:
    out_dir = sys.argv[1] if len(sys.argv) > 1 else "/tmp/mc-tex-ready"
    skip_dl = "--skip-download" in sys.argv
    os.makedirs(out_dir, exist_ok=True)

    if not skip_dl:
        with tempfile.TemporaryDirectory(prefix="mc-samples-") as tmp:
            subprocess.check_call(
                ["git", "clone", "--depth", "1", "--filter=blob:none", "--no-checkout",
                 "https://github.com/Mojang/bedrock-samples.git", tmp],
                stdout=subprocess.DEVNULL,
            )
            subprocess.check_call(["git", "checkout", "HEAD", "--", *WANT_FILES], cwd=tmp, stdout=subprocess.DEVNULL)
            for rel in WANT_FILES:
                src = os.path.join(tmp, rel)
                if not os.path.exists(src):
                    continue
                base = os.path.basename(rel)
                if base == "moon_phases.png":
                    im = Image.open(src).convert("RGBA")
                    cw, ch = im.width // 4, im.height // 2
                    mf = os.path.join(out_dir, "moon_full.png")
                    im.crop((0, 0, cw, ch)).save(mf)
                    crop_moon_exact(mf, os.path.join(out_dir, "moon_exact.png"))
                elif base in ("lantern.png", "sea_lantern.png"):
                    im = Image.open(src).convert("RGBA")
                    im.crop((0, 0, im.width, im.width)).save(os.path.join(out_dir, base))
                elif base.endswith(".tga"):
                    tint = (97, 153, 97) if "leaves_spruce" in base else (128, 180, 151)
                    tint_grayscale(Image.open(src), tint).save(os.path.join(out_dir, base.replace(".tga", ".png")))
                else:
                    shutil.copy2(src, os.path.join(out_dir, base))

    mf = os.path.join(out_dir, "moon_full.png")
    if os.path.exists(mf):
        crop_moon_exact(mf, os.path.join(out_dir, "moon_exact.png"))

    make_ayrux_skin(os.path.join(out_dir, "ayrux_skin.png"))
    make_ayrux_cape(os.path.join(out_dir, "ayrux_cape.png"))
    make_tagline(os.path.join(out_dir, "tagline.png"))
    make_vignette(os.path.join(out_dir, "vignette.png"))
    make_lamp_glow(os.path.join(out_dir, "lamp_glow.png"))
    print(f"Prepared {len(os.listdir(out_dir))} files in {out_dir}")


if __name__ == "__main__":
    main()
