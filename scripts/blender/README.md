# Ayrux v2.0.0 — Blender 4.5 Cycles Pipeline (Optional Pro Source)

> **You do NOT need to download Blender or run these scripts to use your intro!**
> The finished rendered video (`release/Ayrux_Channel_Trailer_720p_24fps.mp4`) and
> studio thumbnail (`release/Ayrux_Thumbnail_1280x720.png`) are already included and
> linked directly from the GitHub Releases page.

## What's Inside
- `gen_textures.py` — Generates 87 cohesive, copyright-safe, soft-contrast Jappa-style
  `16×16` PBR textures (`Nearest`/`Closest` interpolation), matching bump/emission maps,
  Fancy alpha-cutout leaves & flora, animated 4-frame pixel fire, modern 2-layer SMP
  hero skin (with 3D outer hair bangs overlay), mobs, molten-gold logo gradient, and tagline.
- `mc_kit.py` — Face-culled Z-up `VoxelWorld` mesher, Principled BSDF PBR material library
  (animated water ripples, subtle diagonal enchanted diamond armor sheen, Nether Portal,
  Creeper crimson hurt flash), exact `16×16` 3D-extruded diamond tools, bendy-limb
  Mine-imator-2.0-style `HeroRig` with 5-segment cape, mobs, village architecture,
  smooth tapered slash crescent mesh, and Mojang-style beveled 3D block letters.
- `render_ayrux_v2.py` — Builds all 6 Minecraft stages, configures Blender **4.5.9 LTS**
  Cycles (`AgX - Punchy`, physical **Nishita** sunrise sky, **Intel OpenImageDenoise**,
  per-shot **Mist** aerial haze, Compositor **Fog Glow**, and shallow camera **DOF**),
  and evaluates the 9-shot `15.000s` timeline synced to `src/audio/orchestralSynth.ts`.

## Re-rendering Locally (Optional, Free)
```bash
# 1. Generate textures (requires Pillow)
python3 scripts/blender/gen_textures.py /tmp/ayrux-tex

# 2. Render 8 diagnostic keyframes
blender --background --python scripts/blender/render_ayrux_v2.py -- --mode snaps --tex /tmp/ayrux-tex --out /tmp/ayrux-snaps

# 3. Render full 15s animation (e.g. 1080p 60fps on your own GPU)
blender --background --python scripts/blender/render_ayrux_v2.py -- --mode anim --res 1920x1080 --spp 64 --fps 60 --start 0 --end 900 --tex /tmp/ayrux-tex --out /tmp/ayrux-frames

# 4. Render crisp 4K thumbnail
blender --background --python scripts/blender/render_ayrux_v2.py -- --mode thumb --res 3840x2160 --spp 128 --tex /tmp/ayrux-tex --out Ayrux_Thumb_4K.png
```
