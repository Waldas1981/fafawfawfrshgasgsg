# Ayrux — Production-Ready Minecraft Channel Trailer Plan

> **Zero-Download Workflow (`v5.0.0` — "Midnight" Blender Cycles Edition):** You do **not** need to download Blender, Minecraft, Mine-imator, Cinema 4D, After Effects, CapCut, fonts, or audio packs. The finished **`v5.0.0` "Midnight"** release (`release/Ayrux_Channel_Trailer_720p_24fps.mp4`, `1280×720` @ `24 FPS`, 360 unique frames, `15.00s`, plus native `1280×720` `20 spp` thumbnail `release/Ayrux_Thumbnail_1280x720.png`) is rendered with **real Blender 4.5.9 LTS Cycles + Intel OpenImageDenoise** and **official vanilla Minecraft textures** (`Mojang/bedrock-samples`, fetched ephemerally at render time and never committed to Git). The companion interactive browser studio (`src/`) retains the real-time `v4.0.0` WebGL2 engine (`30 FPS` / 450 frames default) with procedural `16×16` textures so you can customize text, colors, or skins anytime. Just download the finished `.mp4` video and `1280×720` thumbnail straight from **GitHub Releases**.

| Field | Locked Setting |
|---|---|
| **Channel / Project Name** | **Ayrux** (rendered as frosted-silver 3D beveled **`AYRUX`** voxel block letters; editable) |
| **Type** | 15-second YouTube Channel Trailer — **"Midnight" Edition** |
| **Platform & Format** | YouTube **16:9 (1280×720 / 1920×1080)** primary + Shorts/TikTok **9:16 (1080×1920)** vertical toggle |
| **Duration** | **15.00 seconds** exact |
| **FPS** | **30 FPS** YouTube-smooth (**450 frames**, `F000`–`F449`) — 24 & 60 FPS also selectable |
| **Character** | Banded dark-indigo hooded traveler (`MidnightHeroRig`, exact `1.875`-block height, 10-seg smooth-bend limbs & dark matte cape, dark gloved hands, glowing recessed crimson-magenta eyes, Observer block & 3D Iron Sword; 4 built-in skins + drag-and-drop 64×64 skin PNG) |
| **Locations** | **The Dark Room** (matte dark interior, recessed warm square ceiling lamp, spruce trapdoor table, chair, Redstone Torch) ↔ **Moonlit Snowy Taiga** (33 tiered vanilla spruce trees, `1/8`-block snow, ferns, cobblestone ridge, swinging amber Lantern, redstone trail, square full moon) |
| **Style** | Authentic Moody Minecraft (`THREE.NearestFilter` muted Jappa `16×16` textures, `AgXToneMapping`, 52-tap IGN volumetric god-rays, 12-tap Vogel-disk DOF, selective bloom) |
| **Mood & Music** | **Dark Atmospheric Cinematic** (original D Minor, **100 BPM**, drop at `11.80s` / `F354`, 100% copyright-safe, `-14.0 LUFS` / `-1.0 dBTP`) |
| **Text & Logo** | **`AYRUX`** — 3-layer extruded 3D voxel block font (obsidian depth, subtle crimson rim-bevel, frosted-silver flush front slab) + tracked `— A MINECRAFT CHANNEL —` tagline |
| **Software Required** | **None — Browser Only** (only download the final video) |
| **Budget** | **£0** |

---

## 1. CONCEPT

### 3 Title Ideas (all under 50 characters)
1. **Ayrux | Official Minecraft Intro (Midnight)** *(43 chars)* — Moody flagship channel intro title.
2. **After Dark — Welcome to Ayrux** *(29 chars)* — Clean, mysterious cinematic hook.
3. **Ayrux | Enter the Taiga** *(23 chars)* — Minimal atmospheric Minecraft title.

### 1-Sentence Scroll-Stopping Hook
> Under a single flickering ceiling lamp, a hooded traveler lifts glowing eyes—cutting between a silent dark room and a moonlit snowy spruce forest with volumetric blue god-rays, a glowing redstone trail, and a warm amber lantern before two glowing eyes ignite out of pitch black into the frosted 3D **"AYRUX"** title reveal.

### Note on 5s Intro vs. 15s Trailer Rule
Standard intros pasted onto every normal upload should stay **under 5 seconds** (logo landed by second 3) or viewers skip. Because you selected a **15-second Channel Trailer**, all 8 atmospheric shots get full room to breathe, cross-cutting between the warm dark room and icy moonlit taiga up to the **`11.80s` (`F354`)** drop.  
*Tip:* If you ever want a standalone **3.2-second intro sting** for regular uploads, trim **`00:11.40 → 00:15.00`** (glowing eyes blackout → `AYRUX` title) directly inside YouTube Studio's built-in browser editor (zero downloads!).

---

## 2. STORYBOARD (8 Shots · 450 Frames @ 30 FPS · 100 BPM)

### Shot 1 — The Dark Room
- **Duration:** `2.40s` | **`72 frames`** (`F000–F072` | `00:00.00–00:02.40`)
- **Stage:** `room` (`darkRoomStage.ts`)
- **Camera:** Static-to-slow push-in (`51°` vFOV), recessed diamond-angled square warm ceiling lamp framed cleanly at the top, Ayrux seated slightly right of center, subtle warm spruce plank floor strip at the bottom.
- **Pose / Action:** Ayrux sits hunched behind the spruce trapdoor + stripped-spruce-fence table with dark gloved smooth-bend arms resting on the wood beside an upright Iron Sword; subtle breathing while recessed eyes warm from `0.18 → 1.33` (`F016–F032`).
- **Lighting:** Single recessed warm-white ceiling lamp panel (`#fff8eb`), tight `SpotLight`, soft Fresnel volumetric cone (`pow 3.4`), 90 drifting dust motes, faint redstone bounce on the table.
- **Transition Out:** Hard rhythmic smash cut into the freezing taiga at `F072`.

### Shot 2 — Moonlit Taiga
- **Duration:** `2.60s` | **`78 frames`** (`F072–F150` | `00:02.40–00:05.00`)
- **Stage:** `taiga` (`snowTaigaStage.ts`)
- **Camera:** Low wide-angle dolly (`48°` vFOV) gliding gently left across the icy snow clearing framed by dark-sage foreground ferns and towering vanilla spruce overhangs.
- **Pose / Action:** Ayrux strides steadily right-to-left across the lower-right shadowed snow carrying a vanilla **Observer** block (grumpy stone face angled toward camera, subtle moonlight bounce) as dappled spruce shadows & snowflakes drift past.
- **Lighting:** Crisp pure-white square full moon blazing upper-right against a deep pitch-black zenith sky, 52-tap IGN occlusion-based volumetric cobalt-blue god-rays (`#4c8ef0`) slicing through alpha-cutout spruce needles, cool moonlight key (`3.85`) with thin `1/8`-block snow caps.
- **Transition Out:** Hard cut back to the dark room at `F150`.

### Shot 3 — The Gaze
- **Duration:** `2.00s` | **`60 frames`** (`F150–F210` | `00:05.00–00:07.00`)
- **Stage:** `room`
- **Camera:** Tight slow creep-in (`36°` vFOV) with silky 12-tap Vogel-disk shallow depth of field locking razor-sharp onto Ayrux's eyes.
- **Pose / Action:** Ayrux slowly raises their hunched head, performs a crisp blink, lowers their brows, and locks glowing crimson-magenta eyes straight into the lens; Observer & glowing Redstone Torch flank the bottom foreground corners.
- **Lighting:** Warm overhead lamp cone + flickering crimson Redstone Torch edge bounce against pitch-black room walls.
- **Transition Out:** Hard cut to the lantern ridge at `F210`.

### Shot 4 — Lantern Ridge
- **Duration:** `2.20s` | **`66 frames`** (`F210–F276` | `00:07.00–00:09.20`)
- **Stage:** `taiga`
- **Camera:** Sweeping unobstructed arc (`48°` vFOV) from the open clearing framing the entire swinging warm amber Minecraft Lantern in the foreground against Ayrux on the elevated snowy cobblestone ridge.
- **Pose / Action:** Ayrux steps onto the snowy outcrop holding the vanilla **Iron Sword** low, glancing over their shoulder as their dark matte smooth-bend cape ripples in the freezing wind.
- **Lighting:** Warm-vs-cool contrast: golden swinging Lantern `PointLight` (`9.5`) spilling warm amber onto snow, cobblestone & spruce bark against deep icy-blue moonlit pines & moonlight rim.
- **Transition Out:** Hard cut to snow boot impact at `F276`.

### Shot 5 — Redstone Trail
- **Duration:** `0.70s` | **`21 frames`** (`F276–F297` | `00:09.20–00:09.90`)
- **Stage:** `taiga`
- **Camera:** Low aggressive boot-level angle (`42°` vFOV) with sharp damped impact shake.
- **Pose / Action:** Ayrux's boot slams down into snow (`+0.18s`), kicking up 22 tumbling `0.06` voxel snow cubes as a 10-tile crimson redstone dust trail pulses & ignites into the clearing.
- **Lighting:** Deep moonlit shadow pierced by travelling crimson redstone glow across the snow surface.
- **Transition Out:** Staccato cut at `F297`.

### Shot 6 — Lamp Flicker
- **Duration:** `0.70s` | **`21 frames`** (`F297–F318` | `00:09.90–00:10.60`)
- **Stage:** `room`
- **Camera:** Rapid low tilt-up (`38°` vFOV) from across the table behind the Observer, upright Iron Sword & Redstone Torch with tight micro-shake.
- **Pose / Action:** Ayrux abruptly rises from the chair as the overhead ceiling lamp stutters electrically.
- **Lighting:** High-contrast lamp flicker bursts alternating warm overhead flash and dark crimson torch shadows.
- **Transition Out:** Hard snap cut to backlit silhouette at `F318`.

### Shot 7 — Eyes in the Dark
- **Duration:** `1.20s` | **`36 frames`** (`F318–F354` | `00:10.60–00:11.80`)
- **Stage:** `taiga` (`eyesOnly` blackout at `lt >= 0.56` / `F335`)
- **Camera:** Tight centered symmetrical push-in (`34°` vFOV).
- **Pose / Action:** Backlit silhouette of Ayrux framed against the glowing moonlit taiga (`F318–F334`), snapping cleanly at `11.16s` into `blackoutSphere` + `eyesOnly` mode: true pitch-black void with only two crisp glowing crimson-magenta eyes flaring steadily toward the drop (`F335–F353`).
- **Lighting:** Moon rim silhouette → pure `#000000` void with controlled selective eye bloom (zero grain, zero wash).
- **Transition Out:** Explosive drop reveal at **`11.80s` (`F354`)**.

### Shot 8 — AYRUX Reveal
- **Duration:** `3.20s` | **`96 frames`** (`F354–F450` | `00:11.80–00:15.00`)
- **Stage:** `taiga`
- **Camera:** Centered hero reveal (`42°` vFOV 16:9 / padded 9:16), crisp damped drop shake decaying into a slow majestic pull-back (`8.15 → 8.95`) with shallow DOF softly blurring the snowy pines behind razor-sharp 3D typography.
- **Pose / Action:** On **`F354`**, seamless frosted-silver 3D extruded voxel **`AYRUX`** letters (obsidian extrusion + whisper-thin crimson rim-bevel, flush `1.005` front slab) emerge dead-center beneath the centered square full moon; crisp tracked `— A MINECRAFT CHANNEL —` tagline (`alphaTest: 0.18, depthWrite: true`) fades up cleanly below.
- **Lighting:** Centered square full moon + soft cobalt-blue volumetric god-rays fanning through the bokeh spruce valley, subtle cool-silver drop flash, gentle drifting snow, clean fade to black **`14.00–14.96s` (`F420–F449`)**.
- **Transition Out:** Smooth fade to black at `F450` (`00:15.00`).
---

## 3. ANIMATION DIRECTION (The 12 Principles of Animation)

1. **Anticipation** — Crouch before leap (`F135 → F140`), shoulder dip before head turn (`F105 → F112`), overhead pickaxe coil (`F255 → F264`), deep combat twist (`F315 → F325`), and the 15-frame reverse-suction + 1-frame blackout (`F345 → F359`) before the `F360` drop.
2. **Squash & Stretch** — Volume-preserving blocky scale offsets: launch squash `F138 (1.12, 0.82, 1.12)`, dive stretch `F144 (0.92, 1.16, 0.92)`, cave land squash `F210 (1.18, 0.76, 1.18)`, and logo slam `F360 (1.20, 0.82, 1.24) → F364 (0.94, 1.07, 0.94) → F374 (1.00, 1.00, 1.00)`.
3. **Follow-Through & Overlapping Action** — The 3-segment articulated cape lags behind the torso with staggered phases (`-0.9` and `-1.8 rad`). On the cave landing, boots plant at `F210` while the cape settles down late at `F222`. Sword and pickaxe arms follow through past impact before decelerating.
4. **Slow-In & Slow-Out (Easing)** — Zero linear robot motion. Smooth cubic easing (`easeInOutCubic` / `easeOutCubic`) on orbits and glides; sharp accelerating `easeInCubic` / `easeInExpo` on impacts (pickaxe chop, sword slash, logo fly-in); damped harmonic decay on bounce settle.
5. **Arcs** — Drone sweep curve (`F000–F075`), `38°` armor orbit (`F075–F135`), overhead pickaxe chop, parabolic crafting drops, and the custom `165°` curved 3D sword slash crescent.
6. **Secondary Action** — Idle chest breathing, eye blink (`F088`), diamond chestplate glint flare (`F096`), animated ore crack stages (`F265–F269`), landing dust puffs, flickering furnace light, drifting pollen/spores, and the diagonal metallic sheen sweep (`F388–F418`).
7. **Timing** — Strictly locked to **120 BPM** (`15 frames/beat` at 30 FPS): 8-frame head turn (`F105–F113`), 3-frame hit-stop velocity dip on ore shatter (`F270–F273`), 30-frame (2-beat) montage flashes (`F255`, `F285`, `F315`), 15-frame breath (`F345`), and 90-frame finale (`F360`).
8. **Exaggeration** — Pushed `-53° → +45°` combat torso rotation, `-7°` Dutch tilt, Creeper swelling `+34%` wider right before the slash, and oversized `3D` letter fly-in depth (`z = +11.5 → 0`).
9. **Staging & Silhouette** — Strong rim lighting in every shot separates dark hero shapes from moody backgrounds. In Shot 9, the `AYRUX` letters automatically scale to `65%` width (16:9) or `73%` width (9:16), guaranteeing crisp phone-screen readability and safe margins for Shorts/TikTok UI.
10. **Pose-to-Pose vs. Straight-Ahead** — Hero poses and cuts are blocked pose-to-pose on exact beat frames; fire embers, dust, sparks, and spores run continuously via deterministic seeded procedural math (`Mulberry32`) so scrubbing and offline export are 100% frame-identical.
11. **Solid Drawing / Volume** — Every pixel texture uses `THREE.NearestFilter` (no blurry mipmaps). Tools are genuine 3D extruded 16×16 voxel meshes. Letters use a 3-layer extrusion (deep obsidian back, golden bevel collar, pixel-stone gradient front).
12. **Appeal** — Classic `0.94` Minecraft proportions, sculpted open-visor diamond helmet with crown highlight, gold-trimmed crested cape, warm-gold vs. cyan/emerald cinematic palette, and chunky iconic typography.

---

## 4. RIG & ASSETS (Zero-Download Browser Stack)

All assets are generated procedurally inside the browser—**nothing to install or download**:
- **Articulated Hero Rig (`src/engine/characterRig.ts`):** `root → pelvis → torso → head / leftArm / rightArm / cape1→2→3`, `leftLeg / rightLeg`, `rightHandSocket`, animated brows & eyelids, plus sculpted beveled Diamond Armor shells.
- **Custom Skin Support:** Includes 4 ready-made 64×64 hero skins (*Hero Classic, Blaze Knight, Emerald Ranger, Frost Ninja*). To use your own Minecraft skin, grab your PNG in-browser from **NameMC** or **The Skindex** and pick it via **Use My Minecraft Skin PNG** in the Studio panel (supports both modern `64×64` and legacy `64×32` skins; processed locally in your browser tab).
- **Mob Rigs (`src/engine/mobRigs.ts`):** Articulated Creeper (4 legs, iconic face, swelling flash controller) + Zombie.
- **3D Voxel Items (`src/engine/voxelItems.ts`):** Extruded pixel-art Diamond Sword, Diamond Pickaxe, Diamond Gem, and Oak Stick (merged `BufferGeometry`, 1–2 draw calls each).
- **Procedural 16×16 Pixel Textures (`src/engine/textures.ts`):** Grass, dirt, stone (+ bump map), deepslate, cobble, moss, oak/birch logs, oak/spruce leaves, oak planks, glowing Emerald/Diamond Ore (+ separate `emissiveMap`), Emerald Block, Crafting Table (3×3 grid + tool sides), lit Furnace, Lantern, Obsidian, animated Water & Lava, Vines, 4 fracture crack stages, and diamond armor bevel/roughness maps — all set to `NearestFilter`.
- **3D Block Font (`src/engine/voxelFont.ts`):** Custom heavy 6×7/7×7 voxel alphabet (`A–Z`, `0–9`, punctuation, plus optional small-caps lowercase).

---

## 5. LIGHTING & RENDER

| Stage | Shots | Key Light | Fill Light | Rim / Back Light | Atmosphere |
|---|---|---|---|---|---|
| **Valley Sunrise** | 1–2 | Warm peach `#ffcf91` (3.1 / 2.6) | Sky `#9ab8f5` / Earth `#593b28` | Blazing amber `#ffba52` (3.2 → 4.6, 11° elev.) | Apricot haze (`0.0115`), 4 god-rays, square HDR sun |
| **Floating Islands** | 3 | Morning gold `#fff0d1` (2.7) | Sky `#b8e2ff` / Emerald `#0c6e4b` | Upward emerald `#18ff98` (1.6 → 4.0) + 140pt | Fog morphs sky blue → deep emerald mist |
| **Emerald Cave & Mining** | 4–5 | Cyan skylight `#80fff0` (2.0 / 2.4) | Mint-slate `#4affb8` / `#092920` | Emerald `#14ff92` (2.8 / 3.2) + 5 crystal lights | Teal-emerald fog (`0.036`), selective ore bloom |
| **Crafting Forge** | 6 | Furnace `#ff8c2b` (34pt) + Lantern `#ffd275` | Warm neutral `#ffd29c` / `#261a14` | Emerald `#1eff9e` (2.2) + 113pt forge burst | Tight fog (`0.065`), flickering hearth |
| **Basalt Fight** | 7 | Lava `#ff5a18` (75pt) + Front `#ffba80` | Teal/orange `#4affb8` / `#802408` | Emerald `#28ffa8` (3.0) + 120pt slash flash | Volcanic fog (`0.044`), rising embers |
| **Obsidian Finale** | 8–9 | Hero `#fff3d4` (2.4) + Specular sweep | Gold `#ffd28a` / `#2b1104` + PMREM | Gold `#ff9e2c` (3.2) + Fire under-glow (97pt) | 12 rotating sunburst rays, glossy floor bounce |

- **Pre-Rendered `v3.0.0` & Live Studio Engine (Mine-imator 2.0-Style WebGL2 — Latest Release):**
  - **Engine & Resolution:** Native **`1280×720` @ `30 FPS`** (450 frames, exact 15.00s) rasterized in **Three.js WebGL2 PBR** (`ACESFilmicToneMapping`, `PCFSoftShadowMap` / `PCFShadowMap`, `PMREMGenerator`) — matching Mine-imator 2.0's own deferred/raster OpenGL architecture for **100% noise-free, firefly-free** frames with crisp `NearestFilter` pixels (`generateMipmaps = false`). *(The live browser studio runs this exact same engine and can also export `1080p` / `1440p` at `24/30/60 FPS` in `16:9` or `9:16`.)*
  - **Mine-imator 2.0 Visual Pipeline:** Vibrant unclipped azure-to-peach sunrise sky (`skyAndRays.ts`), crisp square pixelated Minecraft sun, pure-white 3D blocky clouds, baked per-vertex smooth-lighting voxel AO, real-time **`THREE.Reflector` planar mirror reflections** on the valley river, emerald cave pool, and wet chiseled-deepslate finale floor, dual-depth-buffer **12-tap Vogel-disk Depth-of-Field cinema bokeh** (`postProcess.ts`), selective `UnrealBloomPass` (threshold `0.90`), delicate horizontal anamorphic glint streaks, and **zero dirty film grain**.
  - **Smooth-Bend Rig & Armor:** 10-segment continuous vertex-bent limbs (`createBendyLimb`, zero hollow joint gaps, seamless UV flow), smooth 12-segment curved cloth cape (`createSmoothCape`), modern 2-layer SMP skin with sculpted 3D fluffy hair bangs and expressive 2×2 sapphire gradient eyes, helmet-off reveal in Shot 6 (Crafting), **1.20+-style golden-trimmed diamond armor**, smooth tapered glowing crescent sword slash arc, and authentic crimson-tinted Creeper hurt flash.
  - **Why Raster WebGL2 vs. Cycles/Eevee (`v2.0.0` Archive):** The previous `v2.0.0` release (`scripts/blender/`, preserved on the `v2.0.0` tag) used **Blender 4.5.9 LTS Cycles** (`854×480 @ 6 spp` CPU, `24 fps`), which introduced path-tracing specular noise on reflective surfaces and a warmer, dimmer `AgX` sky. Switching to the Mine-imator 2.0-style raster WebGL2 pipeline in `v3.0.0` matches Eevee / Mine-imator 2.0's crisp bright look, eliminates fireflies, doubles resolution to native `1280×720`, and delivers smooth `30 FPS` — while the `scripts/blender/` Cycles pipeline remains optional if you ever want to path-trace at high sample counts locally on a GPU. *(Because the official Mine-imator desktop binary is a Qt + OpenGL GUI app hosted on `mineimator.com`, it cannot run headless in this sandbox; `v3.0.0` faithfully recreates its render look and smooth-bend rig directly here.)*
  - **Why PNG/Frame Sequence & Transparent Background Note:** Offline renders write frame-by-frame (`frame_0000.jpg..0449.jpg`) before FFmpeg 2-pass VBR muxing so crashes or hiccups never corrupt an encode. If you later re-render **Shot 9 (`AYRUX` logo)** to drop over gameplay footage in `scripts/blender/render_ayrux_v2.py` (or a transparent Three.js canvas with `alpha: true`), set `scene.render.film_transparent = True`, hide the floor/mountains/sky, and export **PNG `RGBA` (16-bit)** (or ProRes 4444) so the logo slams in cleanly with a transparent background.

---

## 6. EDITING & VFX

- **Beat-Synced Cuts:** Every cut hits an exact 120 BPM downbeat (`F075`, `F135`, `F195`, `F255`, `F285`, `F315`, `F345`, `F360`).
- **Velocity / Speed-Ramp:** Subtle 3-frame hit-stop dip at `F270–F273` (ore shatter), accelerating whip-zoom at `F334–F345` (fight → pre-drop), and rapid exponential compression at `F345–F359`.
- **Shake Presets:** Deterministic multi-axis damped sinusoidal shake (`impactShake`) at `F210` (0.22), `F270` (0.26), `F300` (0.16), `F330` (0.34), and `F360` (0.42).
- **Particles & 3D FX:** 140 golden pollen motes, 160 dive wind spores, 200 glowing emerald cave spores, 24 landing dust cubes, 30 tumbling ore chunks + 14 XP orbs, 64 swirling forge enchant sparkles + ring, 165° curved 3D sword slash ribbon + 96 fire/cyan sparks, 280 custom-shader fire/ember particles, 72 floor dust cubes, 64 tumbling gold/obsidian voxel chips, and dual expanding golden shockwaves.
- **Post-Processing Grade:** Shot-specific split-toning, contrast `1.08`, saturation `1.14`, selective HDR bloom, impact-triggered radial chromatic aberration (RGB split), additive impact flashes, deterministic fine film grain (`0.024`), vignette, and optional 2.39:1 cinematic letterbox bars.

---

## 7. SOUND DESIGN (Frame-by-Frame · 100% Copyright-Safe)

The entire **15.00s D-minor 120 BPM** epic orchestral score (multi-voice strings, spiccato ostinato, French horn/brass choir, formant "Aah" choir, celesta bells, taiko war drums, stereo hall reverb) and every SFX below are synthesized natively in your browser via `OfflineAudioContext` — **100% original and 100% copyright-safe** for YouTube monetization and Shorts!

| Frame | Timecode | Beat | Type | Cue | Notes |
|---|---|---|---|---|---|
| `F000` | `00:00.00` | Bar 1 · B1 | Music | Warm Dm Strings + Celesta + Breeze | Soft low-pass swell (`420→1400 Hz`) |
| `F015` | `00:00.50` | Bar 1 · B2 | Music | Solo French Horn Motif | Heroic `D4 → F4 → A4` theme |
| `F075` | `00:02.50` | Bar 2 · B6 | Music | `Bbmaj7` Lift + Spiccato + Taiko | 8th-note strings + heartbeat drum |
| `F096` | `00:03.20` | Bar 2 · B7.4 | SFX | Diamond Armor Glint | High crystalline shimmer (`2.8–6.4 kHz`) |
| `F112` | `00:03.73` | Bar 2 · B8.5 | SFX | Cape Whoosh | Soft cloth sweep on head turn |
| `F132` | `00:04.40` | Bar 3 pre | SFX | Launch Whoosh + Wind Bed | Rushing altitude air across Shot 3 |
| `F165` | `00:05.50` | Bar 3 · B12 | SFX | Doppler Island Fly-By | Hard-panned `L → R` air whip |
| `F192` | `00:06.40` | Bar 4 pre | SFX | Cavern Plunge Sub-Whoosh | High-to-low dive sweep |
| `F195` | `00:06.50` | Bar 4 · B14 | Music | `Gm9` + Choir + Bells | Ethereal "Aah" choir swells in cave |
| `F210` | `00:07.00` | Bar 4 · B15 | SFX | Heavy Hero Landing Thud | Sub boom + gravel crunch |
| `F255` | `00:08.50` | Bar 5 · B18 | Music | 16th-Note Montage Ostinato | Strings double speed; taiko slams every beat |
| `F270` | `00:09.00` | Bar 5 · B19 | SFX | Pickaxe Strike + Shatter + XP Dings | 6 stone crunches + 4 ascending XP chimes |
| `F287–295` | `00:09.58` | Bar 5 · B20+ | SFX | 3× Crafting Placement Pops | `C5 → E5 → G5` grid snaps |
| `F300` | `00:10.00` | Bar 6 · B21 | SFX | Enchanted Sword Forge Burst | Anvil ring + rising sparkle chord |
| `F320–329` | `00:10.68` | Bar 6 · B22+ | SFX | Rising Creeper Fuse Sizzle | Bandpass noise `3.2 → 7.6 kHz` |
| `F330` | `00:11.00` | Bar 6 · B23 | SFX | Diamond Sword Slash + Drum Roll | Metallic air-slice + accelerating taiko roll |
| `F344–358` | `00:11.48` | Bar 6 · B24 | SFX | Reverse-Suction Vacuum Riser | Music ducks to 0; 1-frame dead silence at `F359` |
| **`F360`** | **`00:12.00`** | **Bar 7 · B25** | **DROP** | **COLOSSAL `AYRUX` DROP SLAM** | 8-voice wide stereo Dm brass + choir + `98→29 Hz` sub-drop + gong + roaring fire |
| `F366–435` | `00:12.20` | Bar 7–7.5 | Ambience | Fire Roar + Ember Crackles | Warm fire bed + 18 stereo crackles |
| `F388` | `00:12.92` | Bar 7 · B27 | SFX | Metallic Letter Sheen Chime | `L → R` shimmer + `A6/D7` sparkle |
| `F432–450` | `00:14.40` | Tail | Music | Clean Exponential Fade | Decays smoothly to silence at `00:15.00` |

---

## 8. EXPORT SETTINGS

| Setting | YouTube Horizontal (16:9) | Shorts / TikTok Vertical (9:16) |
|---|---|---|
| **Pre-Rendered `v3.0.0` MP4** | `Ayrux_Channel_Trailer_720p_30fps.mp4` (`1280×720` native, `30 fps` [450 frames], H.264 High@L4.1 `yuv420p` 2-pass VBR `6.5 Mbps`, `SAR 1:1`, `+faststart`, AAC-LC `192 kbps` `48 kHz`, `-14 LUFS`) | Trim or export `9:16` directly in browser studio |
| **Filename (Studio)** | `Ayrux_Trailer_16x9_1080p_30fps.mp4` | `Ayrux_Trailer_9x16_1080x1920_30fps.mp4` |
| **Resolution** | `1920×1080` *(or `2560×1440` for YouTube VP9 sharpness)* | `1080×1920` |
| **FPS** | `30 fps` *(24 & 60 fps also supported)* | `30 fps` |
| **Video Codec** | H.264 (`avc1` High Profile, `fastStart: in-memory`) | H.264 (`avc1` High Profile, `fastStart: in-memory`) |
| **Video Bitrate** | `22 Mbps` (1080p) · `12 Mbps` (720p) · `36 Mbps` (1440p) | `22 Mbps` (1080×1920) |
| **Audio** | AAC-LC, `192 kbps`, `48 kHz` stereo | AAC-LC, `192 kbps`, `48 kHz` stereo |
| **Audio Loudness** | **`-14.0 LUFS`** integrated · **`-1.0 dBTP`** peak ceiling | **`-14.0 LUFS`** integrated · **`-1.0 dBTP`** peak ceiling |
| **Auto Fallback** | WebM (VP9 + Opus) offline → `MediaRecorder` WebM if browser lacks WebCodecs AAC/H.264 | Same |

---

## 9. THUMBNAIL & TITLE

### 3 Clickable Titles (all under 50 characters)
1. `Welcome to Ayrux — A New Minecraft Era` *(38 chars)*
2. `Ayrux | Official Minecraft Trailer` *(34 chars)*
3. `Enter Ayrux: Mine. Craft. Conquer.` *(34 chars)*

### High-Contrast Thumbnail Concept (`1280×720`)
- **Visual:** Low-angle close-up of Ayrux's face inside the gleaming open-visor **Diamond Helmet** (`t = 3.30s` Shot 2 hero frame), warm golden sunrise rim light blazing around the shoulders, cool electric-cyan diamond glow on the opposite side for instant warm-vs-cool contrast.
- **Text (1–3 words max):** Giant bold beveled **`AYRUX`** (with a crisp tiny accent pill `NEW ERA`) placed cleanly on the dark-vignetted lower-left/bottom-third so the eyes remain 100% unobstructed and readable even as a tiny mobile feed thumbnail.
- **Built-in Generator:** Open the **Thumbnail** tab in the studio to preview 4 real 3D frames, customize the 1–3 word headline, copy any title, and download a ready-to-upload `1280×720` PNG (optional).

---

## 10. BEGINNER VERSION + PRO VERSION

### Beginner Version — Done TODAY in 2 Minutes (£0, Zero Downloads)
1. Open the live **Ayrux 3D Channel Trailer Studio** right in your browser.
2. Press **Play Trailer** to watch the full 15-second trailer with epic orchestral audio.
3. Confirm **`Ayrux`**, tweak your tagline, cape color, or color theme (*Gold & Fire* is locked in to match your brief).
4. Click **Download Video** (`16:9 · 1080p · 30 fps`). Upload directly to YouTube as your Channel Trailer!
5. *(Optional)* Switch format to **`9:16 Shorts`** and click **Download Video** again for a TikTok/Shorts teaser.

### Pro Upgrade — Optional Later Polish
- **Use Your Real Skin & 1440p Sharpness:** Load your own `64×64` Minecraft skin PNG from NameMC and export at **`1440p Sharp` (2560×1440)** so YouTube automatically serves its cleaner VP9/AV1 compression stream even to 1080p viewers.
- **Browser-Only Cutdown (Still Zero Downloads):** Upload the 15s trailer to **YouTube Studio Editor** or **CapCut Web** to slice `00:11.50–00:15.00` as a punchy 3.5-second intro sting for everyday videos.
- **Optional Future Desktop Upgrade (Scripts Already Included in `scripts/blender/`):** If you ever install free **Blender 4.5+**, **Mine-imator 2.0**, or the **BBS Mod** (the exact tools behind JudeLow's cutscenes) on a PC with a GPU, run `scripts/blender/render_ayrux_v2.py` directly at `1920×1080` or `4K` (`64–128` Cycles samples, `60 fps`), or export your own SMP world with **Mineways** + **MCprep** + **Ice Cube Rig** and finish in free **DaVinci Resolve**.

---
*NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.*
