# Ayrux — Blender 4.5.9 LTS Cycles Pipelines (`v5.0.0` "Midnight" & `v2.0.0` Archive)

> **You do NOT need to download Blender, Minecraft, or any textures to use your intro!**
> The finished rendered video (`release/Ayrux_Channel_Trailer_720p_24fps.mp4`) and
> native `1280×720` thumbnail (`release/Ayrux_Thumbnail_1280x720.png`) are already
> rendered and linked directly from the GitHub Releases page.

## `v5.0.0` "Midnight" Edition (Current — Real Vanilla Minecraft Textures)

Raw Mojang texture files are **not** committed or redistributed in this repository.
Instead, `fetch_mc_textures.py` downloads the 38 official vanilla textures directly
from [`Mojang/bedrock-samples`](https://github.com/Mojang/bedrock-samples) into a
local temporary directory at render time under the Minecraft EULA.

### Files
- `fetch_mc_textures.py` — Performs a shallow sparse checkout of the required vanilla
  textures from `Mojang/bedrock-samples`, crops `moon_phases.png` -> `moon_full.png` /
  `moon_exact.png` (`8×8` cratered moon core), crops `lantern.png` (`16×48` animated
  strip -> `16×16`) and `sea_lantern.png`, applies official snowy-taiga biome tints
  (`#619961` spruce leaves, `#80B497` fern/tallgrass) to grayscale `.tga` textures,
  and generates the original `ayrux_skin.png` (`64×64`), `ayrux_cape.png` (`64×32`),
  `tagline.png`, `vignette.png`, and `lamp_glow.png`.
- `render_midnight_v5.py` — Builds both handcrafted "Midnight" worlds (**The Dark Room**
  and **Moonlit Snowy Taiga**), the smooth-bend `MidnightHeroRig` (vanilla `1.875`-block
  proportions, 2nd-layer hooded head, deeply recessed glowing eyes, two-handed carried
  `Observer` block, 3D-extruded `iron_sword`, segmented cape), exact-UV `lantern` +
  `chain1` + `redstone_dust_line` + `redstone_torch_on`, and the 3D beveled voxel
  `AYRUX` title. Configures **Blender 4.5.9 LTS Cycles** (`AgX`, `Closest` texture
  filtering, **Intel OpenImageDenoise** `RGB_ALBEDO_NORMAL`, `Mist` aerial haze,
  ID-masked downscaled `SunBeams` occlusion god-rays, `FOG_GLOW` bloom, and camera DOF)
  across the 8-shot `15.000s` timeline synced to `src/audio/orchestralSynth.ts`.

### Re-rendering Locally (Optional, Free)
```bash
# 1. Fetch official vanilla textures locally into /tmp (requires git + Pillow)
python3 scripts/blender/fetch_mc_textures.py /tmp/mc-tex-ready

# 2. Render 9 diagnostic shot keyframes
blender --background --python scripts/blender/render_midnight_v5.py -- \
  --mode snaps --res 1280x720 --spp 16 --tex /tmp/mc-tex-ready --out /tmp/ayrux-v5-snaps

# 3. Render full 15s animation (e.g. native 1080p 60fps on your own GPU)
blender --background --python scripts/blender/render_midnight_v5.py -- \
  --mode anim --res 1920x1080 --fps 60 --spp 64 --start 0 --end 900 \
  --tex /tmp/mc-tex-ready --out /tmp/ayrux-v5-frames

# 4. Render crisp 4K thumbnail
blender --background --python scripts/blender/render_midnight_v5.py -- \
  --mode thumb --res 3840x2160 --spp 128 --tex /tmp/mc-tex-ready --out Ayrux_Thumb_4K.png
```

## `v2.0.0` Archive Scripts
- `gen_textures.py`, `mc_kit.py`, `render_ayrux_v2.py` — Retained as the archived
  `v2.0.0` procedural-texture Blender 4.5.9 Cycles pipeline.

---
*NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.*
