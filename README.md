# Ayrux — Minecraft 3D Channel Trailer Studio

A complete, **zero-download** browser studio and 10-section production plan for **Ayrux's 15-second Minecraft channel trailer** (450 frames @ 30 FPS, 120 BPM, D Minor).

Everything—3D voxel scenes, pixel-art textures, articulated character & mob rigs, bloom/lighting shaders, original copyright-safe epic orchestral score + SFX, and frame-by-frame MP4/WebM video encoding—runs directly inside your browser. **You only download the finished video file.**

## What's Included

1. **Pre-Rendered `v3.0.0` Mine-imator 2.0-Style Release (`release/`)**
   - **`release/Ayrux_Channel_Trailer_720p_30fps.mp4`** — Native **`1280×720` @ `30 FPS`** (450 frames, 15.00s) **Mine-imator 2.0 `Extreme`-inspired** remake rendered through the upgraded zero-noise WebGL2 raster pipeline (note: the official Mine-imator desktop binary is distributed on `mineimator.com` as a Qt + OpenGL GUI app and cannot run headless inside this sandbox, so `v3.0.0` recreates the exact Mine-imator 2.0 rendering pipeline directly in `src/engine/` — and updates your live browser studio at the same time!). Features:
     - **Smooth-bend articulated rig:** 10-segment continuous vertex-bent limbs (zero hollow joint gaps, seamless UV flow), smooth 12-segment curved cloth cape, 2nd-layer SMP skin with sculpted 3D fluffy hair bangs, expressive 2×2 sapphire gradient eyes, helmet-off reveal in Shot 6 (Crafting), and **1.20+-style golden-trimmed diamond armor**.
     - **Mine-imator 2.0 lighting & post-processing:** Vibrant unclipped azure-to-peach sunrise sky, crisp square pixelated Minecraft sun, pure-white 3D blocky clouds, soft PCF shadows, real-time **`THREE.Reflector` planar mirror reflections** (valley river, emerald cave pool, wet chiseled-deepslate finale floor — zero path-tracing firefly noise), 12-tap Vogel-disk **Depth-of-Field cinema bokeh**, selective HDR bloom, subtle horizontal anamorphic glint streaks, and zero dirty film grain.
     - **Original `-14 LUFS` audio:** Muxed with the synthesized epic orchestral score & frame-accurate SFX.
   - **`release/Ayrux_Thumbnail_1280x720.png`** — Native `1280×720` hero portrait thumbnail (`AYRUX` title over the Shot 2 golden-trimmed diamond-armor close-up).
   - *(The previous `v2.0.0` Blender 4.5.9 LTS Cycles remake remains preserved on the `v2.0.0` GitHub Release tag and in optional `scripts/blender/`.)*
2. **Live 3D Trailer Studio (`src/`)**
   - **9 beat-synced shots (15.00s):**
     1. *Sunrise Valley Drone Sweep* (`0.00–2.50s` / `F000–F075`)
     2. *Sunlight Hits Diamond Armor* (`2.50–4.50s` / `F075–F135`)
     3. *Floating Islands Dive* (`4.50–6.50s` / `F135–F195`)
     4. *Glowing Emerald Cave Reveal* (`6.50–8.50s` / `F195–F255`)
     5. *Quick Flash 1 — Mining* (`8.50–9.50s` / `F255–F285`)
     6. *Quick Flash 2 — Crafting* (`9.50–10.50s` / `F285–F315`)
     7. *Quick Flash 3 — Fighting* (`10.50–11.50s` / `F315–F345`)
     8. *Pre-Drop Tension & Suction* (`11.50–12.00s` / `F345–F360`)
     9. *"AYRUX" 3D Block Logo Slam & Golden Finale* (`12.00–15.00s` / `F360–F450`)
   - **Real-time Customizer:** Edit channel name, tagline, logo/fire color theme, 4 built-in skins (plus optional local `64×64` / `64×32` Minecraft skin PNG picker), cape color, diamond armor toggle, crossed swords crest, letterbox bars, and `16:9` / `9:16` framing.
   - **Original Copyright-Safe Audio (`src/audio/orchestralSynth.ts`):** Synthesized via `OfflineAudioContext` (strings, spiccato ostinato, French horn/brass choir, formant choir, celesta, taiko drums, hall reverb, and frame-accurate SFX) normalized to **-14.0 LUFS** (`-1.0 dBTP`).
   - **One-Click Video Export (`src/export/videoExporter.ts`):** Deterministic frame-by-frame offline **MP4 (H.264 + AAC)** via WebCodecs + `mp4-muxer` (with automatic fallback to offline WebM VP9/VP8 + Opus via `webm-muxer`, and real-time `MediaRecorder`). Supports `720p`, `1080p`, `1440p` at `24/30/60 fps` in both `16:9` and `9:16`.
   - **Thumbnail Tab:** Capture real `1280×720` 3D frames, customize bold 1–3 word text, copy 3 clickable titles (all under 50 characters), and optionally download as PNG.
3. **Complete 10-Section Production Plan (`PRODUCTION_PLAN.md`)**
   - Full shot-by-shot storyboard, 12 Principles of Animation with exact keyframe numbers, rig & asset breakdown, lighting tables, VFX, frame-by-frame SFX cue sheet, export settings, thumbnail/title concepts, and Beginner + Pro upgrade paths—also viewable inside the **10-Part Plan** tab with clickable shot-jump previews.

## Scripts

```bash
npm install
npm run dev      # Start local studio server on http://0.0.0.0:5173
npm run build    # Type-check and build production bundle
npm run verify   # Run geometry, timeline, shader, audio & plan checks
```
