export interface PrincipleItem {
  number: number;
  name: string;
  where: string;
  keyframes: string;
  direction: string;
}

export interface SoundCue {
  frame: string;
  time: string;
  beat: string;
  category: 'Music' | 'SFX' | 'Ambience' | 'Drop';
  cue: string;
  notes: string;
}

export interface LightingStageRow {
  stage: string;
  shots: string;
  keyLight: string;
  fillLight: string;
  rimLight: string;
  atmosphere: string;
}

export const CONCEPT = {
  projectName: 'Ayrux',
  type: '15-Second Channel Trailer — "Midnight" Edition (v4.0.0)',
  specs: '16:9 (1280×720 / 1920×1080) + 9:16 (1080×1920) · 30 FPS (450 frames) · 100 BPM · D Minor',
  workflow: '£0 · Zero-Download Browser-Only Pipeline (only download the finished video)',
  titles: [
    { title: 'Ayrux | Official Minecraft Intro (Midnight)', chars: 43, angle: 'Moody flagship channel trailer' },
    { title: 'After Dark — Welcome to Ayrux', chars: 29, angle: 'Clean, mysterious cinematic hook' },
    { title: 'Ayrux | Enter the Taiga', chars: 23, angle: 'Minimal atmospheric Minecraft feel' },
  ],
  hook:
    'Under a single flickering ceiling lamp, a hooded traveler lifts glowing eyes—cutting between a silent dark room and a moonlit snowy spruce forest with volumetric blue god-rays, a glowing redstone trail, and a warm amber lantern before two glowing eyes ignite out of pitch black into the frosted 3D "AYRUX" title reveal.',
  durationNote:
    'Note on length: Standard YouTube intros should stay under 5 seconds (logo by second 3). Because you chose a dedicated 15-second Channel Trailer, all 8 atmospheric Midnight shots get full room to breathe, cross-cutting between the warm dark room and icy moonlit taiga up to the F354 (11.80s) music drop. Want a punchy 3.2-second intro sting later? Trim 11.40s–15.00s (glowing eyes blackout → AYRUX title) in YouTube Studio—no download needed.',
};

export const TWELVE_PRINCIPLES: PrincipleItem[] = [
  {
    number: 1,
    name: 'Anticipation',
    where: 'Cliff dive launch (Shot 3), Pickaxe swing (Shot 5), Sword slash (Shot 7), Pre-drop void (Shot 8)',
    keyframes: 'Crouch F135 → Launch F140 · Wind-up F255→F264 → Slam F270 · Coil F315→F325 → Slash F330 · Suction F345→F359 → Drop F360',
    direction:
      'Every explosive moment reads twice as hard because the frame pulls backward first. Even the 3D "AYRUX" title uses a 15-frame reverse-suction breath plus a 1-frame dead-silent blackout at F359 before slamming down at F360.',
  },
  {
    number: 2,
    name: 'Squash & Stretch',
    where: 'Island leap (Shot 3), Cave landing (Shot 4), Pickaxe impact (Shot 5), Logo slam (Shot 9)',
    keyframes: 'Leap squash F138 (1.12, 0.82, 1.12) → Air stretch F144 (0.92, 1.16, 0.92) · Land F210 (1.18, 0.76, 1.18) · Letters F360 (1.20, 0.82, 1.24) → Bounce F364 (0.94, 1.07, 0.94) → Settle F374',
    direction:
      'Volume is strictly preserved (when Y compresses, X and Z expand) so blocky limbs and 3D voxel letters feel heavy and kinetic without ever warping into rubber.',
  },
  {
    number: 3,
    name: 'Follow-Through & Overlapping Action',
    where: '3-segment hero cape, pickaxe recovery, sword follow-through, dust & ember tails',
    keyframes: 'Body lands F210 → Cape seg 1 drops F214 → Seg 2 F218 → Seg 3 settles F222 · Sword stops F330 → Follow-through F334→F342',
    direction:
      'The cape is articulated into three chained segments driven with staggered sine phase offsets (-0.9 and -1.8 rad), so the tip snaps downward 12 frames after Ayrux hits the cavern floor.',
  },
  {
    number: 4,
    name: 'Slow-In & Slow-Out (Easing)',
    where: 'Every camera move, head turn, cave glide, letter settle, and fade',
    keyframes: 'Valley sweep easeInOutCubic F0→F75 · Cave decel easeOutCubic F195→F255 · Pickaxe slam easeInCubic F264→F270 · Letters easeInExpo F357→F360',
    direction:
      'Zero linear robot motion anywhere. Accelerating attacks (pickaxe, sword, logo fly-in) use sharp ease-in curves for violent snap; hero orbits and reveals cushion smoothly with cubic ease-out.',
  },
  {
    number: 5,
    name: 'Arcs',
    where: 'Drone flight path, armor orbit, pickaxe overhead chop, crafting item drops, sword slash ribbon',
    keyframes: 'Valley arc F0→F75 · Armor 38° orbit F75→F135 · Pickaxe swing F255→F270 · Crescent slash F328→F338',
    direction:
      'Hands, weapons, and cameras move along sweeping curves—never rigid straight lines. The diamond sword traces a custom 165° curved 3D crescent ribbon across the Creeper.',
  },
  {
    number: 6,
    name: 'Secondary Action',
    where: 'Idle breathing, eye blink, diamond armor glint, dust rings, pollen motes, furnace flicker, floating XP orbs',
    keyframes: 'Blink F88 · Chestplate star glint F96 · Landing dust ring F210→F235 · Ore crack stages F265→F269 · Sheen sweep F388→F418',
    direction:
      'Layered micro-motion supports the main beat without stealing focus. The sunrise eye blink at F88 happens 24 frames before the head turn so the hero feels genuinely alive.',
  },
  {
    number: 7,
    name: 'Timing',
    where: 'All edits locked to 120 BPM (1 beat = 0.50s = 15 frames at 30fps)',
    keyframes: 'Head turn 8f (F105→F113) · Mining flash 30f (F255→F285) · Hit-stop dip 3f (F270→F273) · Crafting 30f (F285→F315) · Fighting 30f (F315→F345) · Letter stagger ~1f each',
    direction:
      'Slow 60–75 frame atmospheric beats in Shots 1–4 compress into blistering 30-frame montage hits (Shots 5–7), then squeeze into a 15-frame breath (Shot 8) so the 90-frame finale feels monumental.',
  },
  {
    number: 8,
    name: 'Exaggeration',
    where: 'Combat torso twist, Creeper white-hot swell, low-angle hero orbit, Dutch tilt, massive logo slam',
    keyframes: 'Creeper swell F320→F329 (+34% width) · Torso coil -53° → +45° (F315→F330) · Dutch tilt -7° · Logo entry z = +11.5 → 0',
    direction:
      'Because Minecraft rigs have chunky limbs, pushing torso rotations 30% past real anatomy and tilting the battle camera -7° ensures the pose explodes off the screen at thumbnail speed.',
  },
  {
    number: 9,
    name: 'Staging & Silhouette',
    where: 'Cliff silhouette against bright sky, bright emerald crystals behind dark deepslate, teal-vs-orange fight, gold logo on obsidian',
    keyframes: 'Every shot F0→F450 verified for both 16:9 desktop and 9:16 phone safe zones',
    direction:
      'At least one bright rim light separates Ayrux from the background in every shot. In Shot 9, the 3D letters auto-scale to 65% width (16:9) or 73% width (9:16), reading effortlessly on a phone.',
  },
  {
    number: 10,
    name: 'Pose-to-Pose vs Straight-Ahead',
    where: 'Key hero beats blocked pose-to-pose; organic fire, embers, spores & dust computed continuously',
    keyframes: 'Contact → Anticipation → Extreme → Follow-through across all 9 shots',
    direction:
      'Hero choreography is authored pose-to-pose on exact beat frames, while all 280 fire embers, 200 cave spores, and 140 pollen motes flow smoothly via deterministic seeded procedural math.',
  },
  {
    number: 11,
    name: 'Solid Drawing / Volume',
    where: 'Crisp pixel-art cubes, NearestFilter textures, deep 3D extruded beveled letters, 3D voxel sword & pickaxe',
    keyframes: 'Constant across F0→F450',
    direction:
      'Every block uses NearestFilter (zero blurry pixels), and every tool is built from extruded 16×16 voxel pixels instead of flat cards. The "AYRUX" letters use a 3-layer extrusion (deep obsidian body, golden bevel lip, textured front slab).',
  },
  {
    number: 12,
    name: 'Appeal',
    where: 'Heroic 0.94 proportions, sculpted open-visor diamond helmet, flowing gold-trimmed cape, custom block typography',
    keyframes: 'Hero reveal F75→F135 · Final lockup F360→F450',
    direction:
      'Warm amber gold paired with cool electric diamond/emerald evokes iconic modern Minecraft cinematics (BSL/Complementary shader mood) while keeping your custom "AYRUX" identity unmistakable.',
  },
];

export const LIGHTING_TABLE: LightingStageRow[] = [
  {
    stage: 'Valley Sunrise',
    shots: 'Shots 1–2 (F0–F135)',
    keyLight: 'Warm peach sun #ffcf91 (3.1 / 2.6), elevated front-right to illuminate armor & cliff',
    fillLight: 'Hemisphere sky #9ab8f5 / warm earth #593b28 (1.05)',
    rimLight: 'Blazing sunrise backlight #ffba52 (3.2 → 4.6) at 11° elevation behind twin peaks',
    atmosphere: 'Apricot horizon haze (#e8a974, FogExp2 0.0115), 4 soft volumetric god-rays, square HDR sun',
  },
  {
    stage: 'Floating Islands',
    shots: 'Shot 3 (F135–F195)',
    keyLight: 'Crisp morning white-gold #fff0d1 (2.7), high angle for crisp island shadows',
    fillLight: 'Sky blue #b8e2ff over glowing emerald bounce #0c6e4b (1.15)',
    rimLight: 'Upward glowing emerald chasm rim #18ff98 (1.6 → 4.0) + 140pt chasm light',
    atmosphere: 'Fog morphs from crisp sky #9cd4eb into deep emerald mist #063d2c; 4 upward cavern shafts',
  },
  {
    stage: 'Emerald Cave & Mining',
    shots: 'Shots 4–5 (F195–F285)',
    keyLight: 'Cool cyan skylight #80fff0 (2.0 / 2.4) pouring down onto pedestal',
    fillLight: 'Mint-slate cave hemisphere #4affb8 / #092920 (0.72) + pool reflection',
    rimLight: 'Emerald rim #14ff92 (2.8 / 3.2) + 5 localized glowing crystal point lights',
    atmosphere: 'Deep teal-emerald fog (#05261c, 0.036), 3 skylight shafts, selective bloom on emissive ore pixels',
  },
  {
    stage: 'Crafting Forge',
    shots: 'Shot 6 (F285–F315)',
    keyLight: 'Warm amber furnace (#ff8c2b, 34pt flickering) + lantern (#ffd275, 26pt)',
    fillLight: 'Warm-neutral #ffd29c / #261a14 (0.72)',
    rimLight: 'Cool emerald cavern edge rim #1eff9e (2.2) + cyan 113pt forge burst at F300',
    atmosphere: 'Tight cozy forge fog (#141010, 0.065), glowing enchant ring & double-helix sparkles',
  },
  {
    stage: 'Basalt Fight Bridge',
    shots: 'Shot 7 (F315–F345)',
    keyLight: 'Fiery molten lava under-glow #ff5a18 (75pt flickering) + warm front #ffba80 (2.3)',
    fillLight: 'Teal-vs-orange hemisphere #4affb8 / #802408 (0.72)',
    rimLight: 'Electric emerald backlight #28ffa8 (3.0) + 120pt cyan slash flash at F330',
    atmosphere: 'Smoky dark volcanic fog (#1a0d10, 0.044), rising embers, glowing 3D slash crescent',
  },
  {
    stage: 'Obsidian-Gold Finale',
    shots: 'Shots 8–9 (F345–F450)',
    keyLight: 'Crisp warm hero key #fff3d4 (2.4) + sweeping diagonal white specular light (F388–F418)',
    fillLight: 'Golden hemisphere #ffd28a / #2b1104 (0.85) + PMREM metallic reflection map (0.92)',
    rimLight: 'Molten gold backlight #ff9e2c (3.2) + fiery orange floor under-glow #ff6a14 (97pt peak)',
    atmosphere: '12 rotating golden sunburst rays, glossy obsidian floor bounce, 280 fire embers, 72 dust cubes',
  },
];

export const SOUND_CUES: SoundCue[] = [
  { frame: 'F000', time: '00:00.00', beat: 'Bar 1 · B1', category: 'Music', cue: 'Warm Dm Strings Pad + Celesta', notes: 'Slow low-pass swell (420→1400 Hz) with gentle morning wind bed.' },
  { frame: 'F015', time: '00:00.50', beat: 'Bar 1 · B2', category: 'Music', cue: 'Solo French Horn Motif', notes: 'Heroic D4 → F4 → A4 theme entering over the sunrise valley.' },
  { frame: 'F075', time: '00:02.50', beat: 'Bar 2 · B6', category: 'Music', cue: 'Bbmaj7 Lift + Spiccato + Taiko', notes: 'Driving 8th-note strings and subtle heartbeat taiko pulse start on Shot 2 cut.' },
  { frame: 'F096', time: '00:03.20', beat: 'Bar 2 · B7.4', category: 'SFX', cue: 'Diamond Armor Metallic Glint', notes: 'Crystalline harmonic shimmer (2.8–6.4 kHz) locked to chestplate star flare.' },
  { frame: 'F112', time: '00:03.73', beat: 'Bar 2 · B8.5', category: 'SFX', cue: 'Cape Whoosh on Head Turn', notes: 'Short stereo cloth sweep panned right→left.' },
  { frame: 'F132', time: '00:04.40', beat: 'Bar 3 pre', category: 'SFX', cue: 'Cliff Launch Whoosh + Wind Bed', notes: 'Deep pitch-swept whoosh bridges into the rushing altitude dive wind.' },
  { frame: 'F165', time: '00:05.50', beat: 'Bar 3 · B12', category: 'SFX', cue: 'Doppler Island Fly-By Whoosh', notes: 'Wide hard-panned L→R air whip threading past the two waterfall islands.' },
  { frame: 'F192', time: '00:06.40', beat: 'Bar 4 pre', category: 'SFX', cue: 'Cavern Plunge Sub-Whoosh', notes: 'High-to-low filter dive plunging straight into the emerald cave.' },
  { frame: 'F195', time: '00:06.50', beat: 'Bar 4 · B14', category: 'Music', cue: 'Gm9 + Ethereal Choir + Bells', notes: 'Formant-filtered "Aah" choir swells as emerald crystal spires reveal.' },
  { frame: 'F210', time: '00:07.00', beat: 'Bar 4 · B15', category: 'SFX', cue: 'Heavy Hero Landing Thud', notes: 'Low pitch-drop impact boom + crisp gravel crunch synced to dust ring.' },
  { frame: 'F255', time: '00:08.50', beat: 'Bar 5 · B18', category: 'Music', cue: '16th-Note Montage Ostinato', notes: 'Spiccato doubles speed to 16ths; heavy taiko slams on every beat.' },
  { frame: 'F270', time: '00:09.00', beat: 'Bar 5 · B19', category: 'SFX', cue: 'Pickaxe Strike + Shatter + XP Dings', notes: 'Impact hit + 6 staggered stone-crunch bursts + 4 ascending glassy XP chimes.' },
  { frame: 'F287–295', time: '00:09.58', beat: 'Bar 5 · B20+', category: 'SFX', cue: '3× Crafting Grid Placement Pops', notes: 'Ascending C5 → E5 → G5 crisp wooden/crystal pops as diamonds & stick drop.' },
  { frame: 'F300', time: '00:10.00', beat: 'Bar 6 · B21', category: 'SFX', cue: 'Enchanted Sword Forge Burst', notes: 'Resonant metallic anvil ring + sparkling upward D-minor arpeggio.' },
  { frame: 'F320–329', time: '00:10.68', beat: 'Bar 6 · B22+', category: 'SFX', cue: 'Rising Creeper Fuse Sizzle', notes: 'Bandpass noise sweeping sharply 3.2 → 7.6 kHz, cut dead on the slash.' },
  { frame: 'F330', time: '00:11.00', beat: 'Bar 6 · B23', category: 'SFX', cue: 'Diamond Sword Slash + Drum Roll', notes: 'Razor stereo metallic air-slice + blade ring + accelerating taiko roll to F343.' },
  { frame: 'F344–358', time: '00:11.48', beat: 'Bar 6 · B24', category: 'SFX', cue: 'Reverse-Suction Vacuum Riser', notes: 'Music & reverb duck to 0; noise & sine surge 95→880 Hz into a 1-frame choke at F359.' },
  { frame: 'F360', time: '00:12.00', beat: 'Bar 7 · B25', category: 'Drop', cue: 'COLOSSAL "AYRUX" DROP SLAM', notes: '8-voice wide stereo Dm brass power chord + choir + 98→29 Hz sub-drop + anvil gong + roaring fire burst.' },
  { frame: 'F366–435', time: '00:12.20', beat: 'Bar 7–7.5', category: 'Ambience', cue: 'Fire Roar + Ember Crackles', notes: 'Warm low-pass fire bed with 18 stereo ember crackles beneath the triumphant chord.' },
  { frame: 'F388', time: '00:12.92', beat: 'Bar 7 · B27', category: 'SFX', cue: 'Metallic Letter Sheen Chime', notes: 'Silky L→R filtered shimmer sweep + delicate A6/D7 sparkle.' },
  { frame: 'F432–450', time: '00:14.40', beat: 'Tail', category: 'Music', cue: 'Clean Exponential Fade to Black', notes: 'Hall reverb tail decays smoothly to digital silence at 15.00s. Mastered to -14.0 LUFS / -1.0 dBTP.' },
];

export const THUMBNAIL_PRESETS = [
  {
    id: 'taiga',
    label: 'Moonlit Taiga (Hero)',
    time: 3.45,
    headline: 'AYRUX',
    sub: 'MIDNIGHT',
    badgeColor: '#e11d48',
    note: 'Snowy spruce clearing, volumetric moonlight god-rays, Ayrux carrying the Observer.',
  },
  {
    id: 'logo',
    label: 'AYRUX 3D Moon Reveal',
    time: 13.05,
    headline: 'AYRUX',
    sub: 'AFTER DARK',
    badgeColor: '#38bdf8',
    note: 'Clean flagship branding: frosted 3D voxel AYRUX beneath the square full moon.',
  },
  {
    id: 'room',
    label: 'The Dark Room',
    time: 1.45,
    headline: 'AYRUX',
    sub: 'I AM HERE',
    badgeColor: '#f59e0b',
    note: 'Minimalist warm recessed ceiling lamp cone over Ayrux at the spruce table.',
  },
  {
    id: 'ridge',
    label: 'Lantern Ridge',
    time: 8.05,
    headline: 'AWAKE',
    sub: 'AYRUX',
    badgeColor: '#fb923c',
    note: 'Warm amber Minecraft lantern vs icy-blue moonlit pine forest & Iron Sword.',
  },
] as const;

export function buildPlanMarkdown(): string {
  const lines: string[] = [
    `# ${CONCEPT.projectName} — Complete 15-Second Minecraft Channel Trailer Production Plan`,
    '',
    `- **Channel / Project Name:** ${CONCEPT.projectName}`,
    `- **Type:** ${CONCEPT.type}`,
    `- **Specs:** ${CONCEPT.specs}`,
    `- **Pipeline & Budget:** ${CONCEPT.workflow}`,
    `- **Core Action:** ${CONCEPT.hook}`,
    '',
    '---',
    '',
    '## 1. CONCEPT',
    '',
    '**3 Title Ideas (all under 50 characters):**',
    ...CONCEPT.titles.map((t, i) => `${i + 1}. **${t.title}** (${t.chars} chars) — ${t.angle}`),
    '',
    `**1-Sentence Scroll-Stopping Hook:**  `,
    CONCEPT.hook,
    '',
    `> ${CONCEPT.durationNote}`,
    '',
    '## 2. STORYBOARD (9 Shots · 15.00s · 450 Frames @ 30 FPS · 120 BPM)',
    '',
    '*(See the interactive Studio tab to click any shot and jump directly to that frame in the 3D engine.)*',
    '',
    '## 3. ANIMATION DIRECTION (The 12 Principles)',
    '',
    ...TWELVE_PRINCIPLES.map(
      (p) =>
        `### ${p.number}. ${p.name}\n- **Where:** ${p.where}\n- **Keyframes:** \`${p.keyframes}\`\n- **Direction:** ${p.direction}\n`,
    ),
    '## 7. SOUND DESIGN (Frame-by-Frame · 100% Copyright-Safe)',
    '',
    '| Frame | Timecode | Beat | Type | Cue | Notes |',
    '|---|---|---|---|---|---|',
    ...SOUND_CUES.map((c) => `| ${c.frame} | ${c.time} | ${c.beat} | ${c.category} | ${c.cue} | ${c.notes} |`),
    '',
    '## 8. EXPORT SETTINGS',
    '',
    '- **Primary Container / Codec:** MP4 — H.264 (`avc1` High Profile) + AAC-LC 192 kbps (48 kHz stereo), auto-fallback to WebM (VP9 + Opus) if a browser lacks AAC.',
    '- **Bitrate:** 22 Mbps (1080p) · 12 Mbps (720p Fast) · 36 Mbps (1440p Sharp — triggers YouTube’s higher-quality VP9/AV1 stream).',
    '- **Audio Loudness:** -14.0 LUFS integrated, soft-knee true-peak limited at -1.0 dBTP.',
    '- **Horizontal (YouTube):** `Ayrux_Trailer_16x9_1080p_30fps.mp4` (1920×1080)',
    '- **Vertical (Shorts / TikTok / Reels):** `Ayrux_Trailer_9x16_1080x1920_30fps.mp4` (1080×1920)',
  ];
  return lines.join('\n');
}
