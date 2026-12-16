import type { StageId } from '../engine/types';

export const DURATION_SEC = 15.0;
export const BASE_FPS = 30;
export const TOTAL_FRAMES = DURATION_SEC * BASE_FPS; // 450
export const BPM = 120;
export const BEAT_SEC = 60 / BPM; // 0.5s
export const DROP_TIME_SEC = 12.0; // F360, Bar 7 Beat 1
export const HERO_POSTER_TIME = 13.05; // Blazing settled AYRUX frame with tagline & metallic sheen

export interface ShotDef {
  id: number;
  stage: StageId;
  shortTitle: string;
  title: string;
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  beatLabel: string;
  color: string;
  shotType: string;
  focalLength: string;
  cameraMove: string;
  action: string;
  expression: string;
  lighting: string;
  transitionOut: string;
}

export const SHOTS: ShotDef[] = [
  {
    id: 1,
    stage: 'valley',
    shortTitle: 'Sunrise Valley',
    title: 'Sunrise Valley Drone Sweep',
    startSec: 0.0,
    endSec: 2.5,
    startFrame: 0,
    endFrame: 75,
    beatLabel: 'Beats 1–5',
    color: '#f59e0b',
    shotType: 'Extreme Wide → Wide (Establishing)',
    focalLength: '24mm',
    cameraMove: 'Sweeping FPV drone fly-through with gentle 3° bank & crane-up over river toward cliff overlook',
    action: 'Ayrux stands tall as a crisp dark silhouette on the jutting cliff overlooking the misty valley; cape ripples softly in the sunrise breeze.',
    expression: 'Backlit silhouette (eyes not yet revealed — builds mystery).',
    lighting: 'Golden-hour sunrise key at 11° elevation (#ffb35c) behind twin peaks, cool lavender zenith fill (#6d8fd8), warm horizon fog, soft volumetric god-rays.',
    transitionOut: 'Match-cut push directly onto the hero on Beat 6 (F75).',
  },
  {
    id: 2,
    stage: 'valley',
    shortTitle: 'Diamond Armor',
    title: 'Sunlight Hits Diamond Armor',
    startSec: 2.5,
    endSec: 4.5,
    startFrame: 75,
    endFrame: 135,
    beatLabel: 'Beats 6–9',
    color: '#38bdf8',
    shotType: 'Medium Close-Up (Low-Angle Hero)',
    focalLength: '42mm',
    cameraMove: 'Slow cinematic orbit (~38° arc) combined with subtle vertical push-in from chestplate to visor',
    action: 'Subtle breathing idle; sun crests behind shoulder at F96 triggering a blazing specular glint across the diamond chestplate & helmet; anticipation dip at F105, crisp 8-frame head turn at F112; right hand grips sword hilt.',
    expression: 'Calm focused gaze → eyebrows lock into determined V at F112 with subtle blink at F88.',
    lighting: 'Blazing amber rim/backlight carving a bright golden edge along diamond armor, soft sky-blue front fill, crisp specular diamond glint flare, drifting golden pollen motes.',
    transitionOut: 'Dynamic whip-tilt swoop over the cliff edge on Beat 10 (F135).',
  },
  {
    id: 3,
    stage: 'islands',
    shortTitle: 'Floating Islands',
    title: 'Floating Islands Dive',
    startSec: 4.5,
    endSec: 6.5,
    startFrame: 135,
    endFrame: 195,
    beatLabel: 'Beats 10–13',
    color: '#60a5fa',
    shotType: 'Wide FPV Aerial / Drone Dive',
    focalLength: '20mm',
    cameraMove: 'High-speed banked FPV drone dive (-14° → +8° roll), threading between floating islands and plunging straight down toward a glowing emerald chasm',
    action: 'Ayrux crouches briefly on the upper island spire (F135), launches cleanly off the edge (F140), and plunges in an aerodynamic mid-air dive with cape streaming straight upward past cascading waterfalls.',
    expression: 'Exhilarated focus — brows lowered against rushing wind, slight lean forward.',
    lighting: 'Crisp sunlit morning sky above, cool cyan mist around clouds, shifting dramatically into eerie luminous emerald up-lighting radiating from the cavern mouth below (#10f58c).',
    transitionOut: 'Plunge whip-through cavern mist directly into emerald cavern light on Beat 14 (F195).',
  },
  {
    id: 4,
    stage: 'cave',
    shortTitle: 'Emerald Cave',
    title: 'Glowing Emerald Cave Reveal',
    startSec: 6.5,
    endSec: 8.5,
    startFrame: 195,
    endFrame: 255,
    beatLabel: 'Beats 14–17',
    color: '#10b981',
    shotType: 'Wide Drone Fly-Through → Medium',
    focalLength: '26mm',
    cameraMove: 'Fast pull-out from dive leveling into a sweeping cathedral glide-orbit, decelerating smoothly toward Ayrux on the central mossy pedestal',
    action: 'Ayrux drops from the skylight and lands in a heavy three-point superhero crouch (F210), dust puffs burst radially, cape settles late (F222), then stands up smoothly (F222–F242) surveying glowing emerald crystal spires.',
    expression: 'Wide-eyed awe during land-hold, shifting to confident resolve while drawing the diamond pickaxe.',
    lighting: 'Deep slate-blue cavern ambient, cool cyan skylight shafts pouring from above, vivid glowing green emerald crystal & ore bounce-lights reflected in the dark underground pool.',
    transitionOut: 'Hard rhythmic smash-flash cut on Beat 18 (F255).',
  },
  {
    id: 5,
    stage: 'cave',
    shortTitle: 'Mining Flash',
    title: 'Quick Flash 1 — Mining',
    startSec: 8.5,
    endSec: 9.5,
    startFrame: 255,
    endFrame: 285,
    beatLabel: 'Beats 18–19',
    color: '#34d399',
    shotType: 'Tight Low-Angle Medium',
    focalLength: '35mm',
    cameraMove: 'Locked punchy push-in + sharp damped impact shake + subtle 3-frame hit-stop velocity dip at F270',
    action: 'Ayrux coils back holding the 3D diamond pickaxe overhead (F255–F263), slams down in a wide curved arc, smashing a glowing Emerald Ore block on Beat 19 (F270) into tumbling voxel debris, sparks, and spinning XP orbs.',
    expression: 'Fierce determination — tight clenched brows, eyes locked onto the ore block.',
    lighting: 'High-contrast emerald ore rim glow on the face & pickaxe, cool cyan side key, brief bright emerald-white impact flash on F270.',
    transitionOut: 'Snappy hard cut on Beat 20 (F285).',
  },
  {
    id: 6,
    stage: 'craft',
    shortTitle: 'Crafting Flash',
    title: 'Quick Flash 2 — Crafting',
    startSec: 9.5,
    endSec: 10.5,
    startFrame: 285,
    endFrame: 315,
    beatLabel: 'Beats 20–21',
    color: '#fbbf24',
    shotType: 'Close-Up / Angled Over-Table',
    focalLength: '40mm',
    cameraMove: 'Fast snap-push over the 3×3 crafting table, popping subtly upward as the forged sword erupts into frame',
    action: 'Two glowing 3D diamonds and an oak stick drop briskly onto the crafting grid (F288–F298). On Beat 21 (F300), they converge in a golden-violet burst as a gleaming Enchanted Diamond Sword rises upward and Ayrux snatches the hilt.',
    expression: 'Focused intensity peeking behind the crafting glow; hero silhouette framed cleanly behind the table.',
    lighting: 'Warm amber furnace & hanging lantern key (#ff9b3d) contrasting with cool emerald cave rim light, crowned by a bright cyan-gold enchant burst at F300.',
    transitionOut: 'Fast rhythmic whip-cut on Beat 22 (F315).',
  },
  {
    id: 7,
    stage: 'fight',
    shortTitle: 'Fight Flash',
    title: 'Quick Flash 3 — Fighting',
    startSec: 10.5,
    endSec: 11.5,
    startFrame: 315,
    endFrame: 345,
    beatLabel: 'Beats 22–23',
    color: '#ef4444',
    shotType: 'Dynamic Medium-Wide (Dutch Tilt -7°)',
    focalLength: '28mm',
    cameraMove: 'Aggressive low-angle arc with Dutch tilt, violent impact shake on F330, and accelerating whip-push past the glowing blade',
    action: 'Ayrux drops into a deep combat coil (F315–F324) facing a white-swelling Creeper and a lunging Zombie. On Beat 23 (F330), unleashes an explosive diagonal diamond sword slash carving a glowing cyan-gold arc that blasts sparks & knocks enemies back.',
    expression: 'Fierce battle glare, steep angled eyebrows, visor shadowed dramatically.',
    lighting: 'Fiery orange lava under-glow (#ff5a1f) meeting icy cyan blade/emerald backlight for razor-sharp teal-and-orange silhouette separation.',
    transitionOut: 'Blazing spark-wipe velocity push into dark void on Beat 24 (F345).',
  },
  {
    id: 8,
    stage: 'logo',
    shortTitle: 'Pre-Drop',
    title: 'Pre-Drop Tension & Suction',
    startSec: 11.5,
    endSec: 12.0,
    startFrame: 345,
    endFrame: 360,
    beatLabel: 'Beat 24',
    color: '#fb923c',
    shotType: 'Wide Centered Symmetrical',
    focalLength: '32mm',
    cameraMove: 'Rapid whip pull-back compressing tension toward dead center (anticipation breath)',
    action: 'All embers and glowing fire sparks violently reverse-suck inward into a tight white-gold core point at dead center; audio cuts to a vacuum riser and 1-frame blackout breath at F359.',
    expression: 'No character in frame — pure atmospheric anticipation.',
    lighting: 'Dark obsidian-volcanic void with faint warm molten horizon glow pinching rapidly inward; tight vignette; 1-frame black beat on F359.',
    transitionOut: 'Explosive smash-reveal on the Bar 7 Beat 1 music drop (F360).',
  },
  {
    id: 9,
    stage: 'logo',
    shortTitle: 'AYRUX Slam',
    title: '3D Block Logo Slam & Golden Finale',
    startSec: 12.0,
    endSec: 15.0,
    startFrame: 360,
    endFrame: 450,
    beatLabel: 'Beats 25–30',
    color: '#eab308',
    shotType: 'Wide Centered Hero Reveal',
    focalLength: '34mm',
    cameraMove: 'Heavy multi-axis damped camera shake (F360–F378), settling into a majestic slow push-in (1.00× → 1.08×) with subtle handheld float',
    action: 'Towering 3D extruded Minecraft block letters "AYRUX" slam in with tight 2-frame stagger (centered on F360), squash-and-bounce settling by F376. Dual golden shockwaves, roaring fire particles, billowing dust cubes, and voxel debris erupt outward. Tagline fades in (F374–F392); diagonal metallic sheen glides across letters (F388–F418).',
    expression: 'Bold graphic iconographic lockup (optional crossed diamond sword silhouette centered behind).',
    lighting: 'Blazing golden volumetric sunburst rays rotating behind the letters, warm top-left hero specular key, deep amber fire under-bounce reflecting off the glossy obsidian floor, crisp gold bloom & gentle end fade (F432–F450).',
    transitionOut: 'Smooth exponential fade to black at F450 (15.00s).',
  },
];

export function getShotAtTime(t: number): ShotDef {
  const clamped = clamp(t, 0, DURATION_SEC - 0.0001);
  for (let i = 0; i < SHOTS.length; i++) {
    if (clamped >= SHOTS[i].startSec && clamped < SHOTS[i].endSec) {
      return SHOTS[i];
    }
  }
  return SHOTS[SHOTS.length - 1];
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function invLerp(a: number, b: number, v: number): number {
  if (a === b) return 0;
  return clamp((v - a) / (b - a), 0, 1);
}

export function remap(inMin: number, inMax: number, outMin: number, outMax: number, v: number): number {
  return lerp(outMin, outMax, invLerp(inMin, inMax, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = invLerp(edge0, edge1, x);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = invLerp(edge0, edge1, x);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeInQuad(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c;
}

export function easeOutQuad(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - (1 - c) * (1 - c);
}

export function easeInCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * c;
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutQuart(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 4);
}

export function easeInExpo(t: number): number {
  const c = clamp(t, 0, 1);
  return c === 0 ? 0 : Math.pow(2, 10 * c - 10);
}

export function easeOutExpo(t: number): number {
  const c = clamp(t, 0, 1);
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const c = clamp(t, 0, 1);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + overshoot * Math.pow(c - 1, 2);
}

export function easeOutElastic(t: number): number {
  const c = clamp(t, 0, 1);
  if (c === 0 || c === 1) return c;
  return Math.pow(2, -10 * c) * Math.sin((c * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

/** Deterministic PRNG (Mulberry32) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic damped impact shake impulse */
export function impactShake(
  t: number,
  hitTime: number,
  duration: number,
  intensity: number,
  seed = 1,
): { x: number; y: number; roll: number } {
  const dt = t - hitTime;
  if (dt < 0 || dt > duration) return { x: 0, y: 0, roll: 0 };
  const decay = Math.pow(1 - dt / duration, 2.2) * intensity;
  const f1 = 47 + seed * 7.3;
  const f2 = 63 + seed * 11.1;
  const f3 = 31 + seed * 5.7;
  return {
    x: (Math.sin(dt * f1) * 0.7 + Math.cos(dt * f2 * 1.3) * 0.3) * decay,
    y: (Math.cos(dt * f2) * 0.65 + Math.sin(dt * f1 * 1.45) * 0.35) * decay,
    roll: Math.sin(dt * f3) * decay * 0.14,
  };
}

export function formatTimecode(sec: number): string {
  const clamped = clamp(sec, 0, DURATION_SEC);
  const s = Math.floor(clamped);
  const ms = Math.floor((clamped - s) * 100);
  return `00:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

export function formatFrame(sec: number, fps = BASE_FPS): string {
  const maxF = Math.round(DURATION_SEC * fps) - 1;
  const f = clamp(Math.floor(sec * fps + 1e-6), 0, maxF);
  return `F${String(f).padStart(3, '0')}`;
}
