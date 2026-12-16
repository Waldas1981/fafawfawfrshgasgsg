# Ayrux — Minecraft 3D Channel Intro Studio (`v5.0.0` "Midnight" — Blender Cycles Edition)

A complete, **zero-download** `15-second` **Minecraft "Midnight" channel intro** for **Ayrux** (100 BPM, D Minor), plus the companion 10-section production plan and live interactive browser customizer.

**`v5.0.0`** upgrades the finished rendered deliverable to **real Blender 4.5.9 LTS Cycles path tracing** with **Intel OpenImageDenoise** and **official vanilla Minecraft textures** (fetched ephemerally from `Mojang/bedrock-samples` at render time — raw Mojang files are never committed to Git). The interactive browser studio (`src/`) remains live for quick name/color/skin tweaks using procedural `16×16` textures. **You only download the finished video file.**

## What's Included

1. **Pre-Rendered `v5.0.0` "Midnight" Release (`release/`)**
   - **`release/Ayrux_Channel_Trailer_720p_24fps.mp4`** — **`1280×720` @ `24 FPS`** (360 unique frames, `15.00s`, `SAR 1:1`, `16:9`, H.264 High@L4.1 + AAC 48 kHz stereo `-14.0 LUFS`) rendered with **Blender 4.5.9 LTS Cycles (CPU + Intel OpenImageDenoise)** at `704×396` (exact `16:9`) and Lanczos-upscaled + lightly sharpened to `1280×720`:
     - **Official vanilla Minecraft textures (`1.26.70.3`, `Closest` filtering):** `snow`, `grass_side_snowed`, `dirt`, `cobblestone`, biome-tinted alpha-cutout `leaves_spruce` (`#619961`), `fern` & `tallgrass` (`#80B497`), `log_spruce`, `planks_spruce`, `planks_oak`, `spruce_trapdoor`, `observer_{front,side,top,back}`, `lantern` + `chain1`, `redstone_torch_on`, `redstone_dust_line`, 3D-extruded `iron_sword`, and the exact cratered `8×8` square full moon cropped from `moon_phases.png`.
     - **Two handcrafted "Midnight" worlds (`scripts/blender/render_midnight_v5.py`):**
       - **The Dark Room:** Seamless velvety dark sepia-brown void, diamond-angled 2-tier recessed pure-white square ceiling lamp, warm `spruce_trapdoor` + `planks_spruce` fence table, spruce chair, upright 3D-extruded Iron Sword, Observer block, glowing Redstone Torch, and warm oak plank floor strip.
       - **Moonlit Snowy Taiga:** Multi-tiered alpha-cutout vanilla spruce forest with razor-sharp `1/8`-block snow layers, snowy cobblestone ridge with swinging exact-UV Minecraft Lantern, glowing redstone dust trail + bursting voxel snow cubes, cratered square full moon, and icy-blue snowfield with soft diagonal tree shadows.
     - **Original `MidnightHeroRig`:** Vanilla `1.875`-block proportions, smooth-bend limbs & dark segmented cape, original banded violet-indigo hooded traveler skin, deeply recessed glowing white-sclera crimson-magenta eyes (with blink, brow, and Shot 7 blackout `eyesOnly` mode), two-handed **Observer block** carry, and 3D-extruded **Iron Sword**.
     - **Cycles + Compositor (`AgX`):** Physical path-traced lighting & shadows, Intel OpenImageDenoise (`RGB_ALBEDO_NORMAL`), `Mist` aerial haze, ID-masked occlusion `SunBeams` electric royal-blue volumetric god-rays, optical `FOG_GLOW` bloom, shallow camera DOF, and smooth radial cinema vignette.
     - **Original `-14.0 LUFS` dark score & SFX (`src/audio/orchestralSynth.ts`):** Felt-piano motif, deep cello/sub-bass drone, fluorescent lamp hum & electrical flickers, cold taiga wind, snow footsteps, redstone sizzle, blackout heartbeat, and resonant `11.80s` drop hit.
   - **`release/Ayrux_Thumbnail_1280x720.png`** — Native **`1280×720` (`20 spp`)** Blender 4.5.9 LTS Cycles + OIDN hero thumbnail featuring **`AYRUX — A MINECRAFT CHANNEL`** beneath the centered square full moon & volumetric royal-blue god-rays.
   - *(Previous releases `v1.0.0`–`v4.0.0` remain preserved on their GitHub Release tags, including the `v4.0.0` WebGL2 `30 FPS` render on tag `v4.0.0`.)*

2. **Live 3D Browser Studio (`src/`)**
   - **8 atmospheric shots (15.00s / `F000–F450`):**
     1. *The Dark Room* (`0.00–2.40s` / `F000–F072`) — Recessed square ceiling lamp, Ayrux hunched at the spruce table as glowing eyes ignite.
     2. *Moonlit Taiga* (`2.40–5.00s` / `F072–F150`) — Wide snowy spruce clearing, blazing square moon & cobalt-blue god-rays, Ayrux walking right-to-left carrying an Observer block.
     3. *The Gaze* (`5.00–7.00s` / `F150–F210`) — Slow tight creep-in as Ayrux slowly raises their head, blinks, and locks eyes into the camera between the Observer & Redstone Torch.
     4. *Lantern Ridge* (`7.00–9.20s` / `F210–F276`) — Sweeping arc past a swinging warm amber Minecraft Lantern onto Ayrux standing on the snowy cobblestone ridge with the Iron Sword & rippling cape.
     5. *Redstone Trail* (`9.20–9.90s` / `F276–F297`) — Low boot impact crunching snow & kicking up voxel snow cubes as a crimson redstone trail ignites across the clearing.
     6. *Lamp Flicker* (`9.90–10.60s` / `F297–F318`) — Rapid staccato dark-room cut: overhead lamp stutters as Ayrux rises behind the Observer & Iron Sword.
     7. *Eyes in the Dark* (`10.60–11.80s` / `F318–F354`) — Backlit moon silhouette snapping at `11.16s` into pitch-black void with only two glowing eyes flaring into the drop.
     8. *AYRUX Reveal* (`11.80–15.00s` / `F354–F450`) — Drop at `11.80s`: seamless frosted-silver 3D voxel **`AYRUX`** letters with obsidian extrusion & crimson rim-bevel, tracked `— A MINECRAFT CHANNEL —` tagline, crowned beneath the centered square full moon before a clean fade to black (`14.00–14.96s`).
   - **Real-time Customizer:** Edit channel name, tagline, moody color theme, 4 built-in skins (plus optional local `64×64` / `64×32` Minecraft skin PNG picker), cape color, cloak accent, sword accent, letterbox bars, and `16:9` / `9:16` framing.
   - **One-Click Video Export (`src/export/videoExporter.ts`):** Deterministic frame-by-frame offline **MP4 (H.264 + AAC)** via WebCodecs + `mp4-muxer` (with automatic WebM fallback via `webm-muxer` and `MediaRecorder`). Supports `720p`, `1080p`, `1440p` at `24/30/60 fps` in both `16:9` and `9:16`.

3. **Complete 10-Section Production Plan (`PRODUCTION_PLAN.md`)**
   - Full concept, 8-shot storyboard, 12 Principles of Animation, rig & asset breakdown, lighting tables, VFX, SFX cue sheet, export settings, thumbnail/title concepts (all `<50` chars), and Beginner + Pro upgrade paths.

## Scripts

```bash
npm install
npm run dev      # Start local studio server on http://0.0.0.0:5173
npm run build    # Type-check and build production bundle
npm run verify   # Run timeline, voxel, stage, shader, audio & plan checks
```

## Optional Local Blender Re-render (`scripts/blender/`)
See [`scripts/blender/README.md`](scripts/blender/README.md) to fetch vanilla textures ephemerally from `Mojang/bedrock-samples` and re-render `v5.0.0` locally at `1080p`/`4K` on your own GPU.

---
*NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.*
