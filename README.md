# Ayrux — Minecraft 3D Channel Trailer Studio

A complete, **zero-download** browser studio and 10-section production plan for **Ayrux's 15-second Minecraft channel trailer** (450 frames @ 30 FPS, 120 BPM, D Minor).

Everything—3D voxel scenes, pixel-art textures, articulated character & mob rigs, bloom/lighting shaders, original copyright-safe epic orchestral score + SFX, and frame-by-frame MP4/WebM video encoding—runs directly inside your browser. **You only download the finished video file.**

## What's Included

1. **Pre-Rendered `v2.0.0` Blender 4.5 Cycles Release (`release/` & `scripts/blender/`)**
   - **`release/Ayrux_Channel_Trailer_720p_24fps.mp4`** — Brand-new **JudeLow / Mine-imator 2.0-inspired** remake path-traced in **Blender 4.5.9 LTS Cycles** (`AgX - Punchy`, physical **Nishita** sunrise sky, **Intel OpenImageDenoise**, per-shot **Mist** aerial haze, Compositor **Fog Glow**, ray-traced water & wet deepslate floor reflections, shallow camera **DOF**, 87 copyright-safe Jappa-style `16×16` PBR textures at `Closest` filtering, bendy-limb 2-layer SMP `HeroRig` with 3D hair bangs, 5-segment cape, enchanted diamond armor, and Mojang-style molten-gold `AYRUX` 3D block letters) muxed with the `-14 LUFS` epic orchestral score & SFX.
   - **`release/Ayrux_Thumbnail_1280x720.png`** — Native `1280×720` (`24` Cycles samples) hero channel thumbnail.
   - **`scripts/blender/`** — Optional reproducible Python scripts (`gen_textures.py`, `mc_kit.py`, `render_ayrux_v2.py`) if you ever want to re-render at 1080p/4K locally in free Blender (not required — only download the finished video!).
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
2. **Complete 10-Section Production Plan (`PRODUCTION_PLAN.md`)**
   - Full shot-by-shot storyboard, 12 Principles of Animation with exact keyframe numbers, rig & asset breakdown, lighting tables, VFX, frame-by-frame SFX cue sheet, export settings, thumbnail/title concepts, and Beginner + Pro upgrade paths—also viewable inside the **10-Part Plan** tab with clickable shot-jump previews.

## Scripts

```bash
npm install
npm run dev      # Start local studio server on http://0.0.0.0:5173
npm run build    # Type-check and build production bundle
npm run verify   # Run geometry, timeline, shader, audio & plan checks
```
