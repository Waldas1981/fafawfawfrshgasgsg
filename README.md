# Ayrux — Minecraft 3D Channel Intro Studio (`v4.0.0` "Midnight" Edition)

A complete, **zero-download** browser studio and 10-section production plan for **Ayrux's brand-new 15-second "Midnight" Minecraft channel intro** (450 frames @ 30 FPS, 100 BPM, D Minor).

Everything—authentic moody `16×16` vanilla-style `NearestFilter` block textures, smooth-bend hooded character rig, dark room & moonlit snowy spruce taiga stages, occlusion-based volumetric god-rays, Vogel-disk depth-of-field bokeh, AgX tone mapping, original dark cinematic copyright-safe soundtrack + SFX, and frame-by-frame MP4/WebM export—runs directly inside your browser. **You only download the finished video file.**

## What's Included

1. **Pre-Rendered `v4.0.0` "Midnight" Release (`release/`)**
   - **`release/Ayrux_Channel_Trailer_720p_30fps.mp4`** — Brand-new native **`1280×720` @ `30 FPS`** (450 frames, 15.00s) intro built from scratch with a moody, authentic Minecraft aesthetic:
     - **Two completely new handcrafted worlds:**
       - **The Dark Room:** Matte dark minimal interior, single recessed square warm ceiling lamp casting a crisp soft-edged volumetric cone & tiny floating dust motes, spruce trapdoor + stripped-spruce-fence table, chair, upright Iron Sword, Observer block, glowing Redstone Torch, and warm spruce plank floor.
       - **Moonlit Snowy Taiga:** 33 authentic multi-tiered vanilla spruce trees with feathery alpha-cutout needles & thin `1/8`-block snow layers, dark-sage ferns, cobblestone ridge with swinging warm amber Minecraft Lantern, glowing redstone dust trail, crisp square full moon, and pitch-black zenith sky.
     - **New Midnight Hero Rig (`src/engine/midnightRig.ts`):** Exact vanilla `1.875`-block proportions, 10-segment continuous smooth-bend limbs & dark matte cape, banded dark-indigo hooded 2nd-layer skin, dark gloved hands, deeply recessed glowing crimson-magenta eyes (with blink, brow, and Shot 7 blackout `eyesOnly` mode), two-handed **Observer block** carry, and vanilla **Iron Sword**.
     - **Volumetric WebGL2 post-processing (`src/engine/postProcess.ts`):** Single-pass `AtmospherePass` (52-tap interleaved-gradient-noise occlusion god-rays slicing through the spruce leaves + 12-tap Vogel-disk depth-of-field bokeh), selective `UnrealBloomPass`, `AgXToneMapping`, subtle film grade, and zero path-tracing noise.
     - **Original `-14.0 LUFS` dark score & SFX (`src/audio/orchestralSynth.ts`):** Felt-piano motif, deep cello/sub-bass drone, fluorescent lamp hum & electrical flickers, cold taiga wind, snow footsteps, redstone sizzle, blackout heartbeat, and resonant `11.80s` (`F354`) drop hit.
   - **`release/Ayrux_Thumbnail_1280x720.png`** — Native `1280×720` hero thumbnail featuring the moonlit snowy taiga & volumetric god-rays with **`AYRUX`**.
   - *(Previous releases `v1.0.0`–`v3.0.0` remain preserved on their GitHub Release tags.)*

2. **Live 3D Intro Studio (`src/`)**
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
