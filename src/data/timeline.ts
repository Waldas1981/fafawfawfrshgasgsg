import type { StageId } from '../engine/types';

export const DURATION_SEC = 15.0;
export const BASE_FPS = 30;
export const TOTAL_FRAMES = DURATION_SEC * BASE_FPS; // 450
export const BPM = 100;
export const BEAT_SEC = 60 / BPM; // 0.6s
export const DROP_TIME_SEC = 11.8; // F354 — AYRUX title reveal drop
export const HERO_POSTER_TIME = 12.95; // Settled frosted AYRUX title over misty moonlit taiga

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
    stage: 'room',
    shortTitle: 'The Dark Room',
    title: 'Single-Lamp Dark Room · Flicker On',
    startSec: 0.0,
    endSec: 2.4,
    startFrame: 0,
    endFrame: 72,
    beatLabel: 'Beats 1–4',
    color: '#d99344',
    shotType: 'Wide / Medium-Wide (Static Tension)',
    focalLength: '38mm',
    cameraMove: 'Slow imperceptible dolly push-in, centered lamp overhead, Ayrux seated slightly right of center with heavy dark negative space on the left.',
    action: 'Pitch black until F12. The recessed square ceiling lamp snaps and flickers on (F12 flash, F17 dip, F21 steady warm hum), revealing Ayrux hunched over a spruce-fence and trapdoor table with smooth-bent arms and a grounded Iron Sword upright beside them.',
    expression: 'Head bowed low; faint glowing crimson-magenta eyes peer from deeply recessed dark sockets beneath the hood.',
    lighting: 'Single recessed warm-white square ceiling lamp (#fff5e4) with soft volumetric light cone, drifting dust motes, warm wood-floor bounce strip, and velvety sepia-black walls.',
    transitionOut: 'Hard snap cut on low muted thud (F72).',
  },
  {
    id: 2,
    stage: 'taiga',
    shortTitle: 'Moonlit Taiga',
    title: 'Midnight Snowy Taiga · Crossing',
    startSec: 2.4,
    endSec: 5.0,
    startFrame: 72,
    endFrame: 150,
    beatLabel: 'Beats 5–8',
    color: '#5b8fd4',
    shotType: 'Wide Low-Angle (Establishing)',
    focalLength: '28mm',
    cameraMove: 'Smooth slow low dolly gliding across the frosty snow clearing toward the towering moonlit spruce silhouettes.',
    action: 'In the shadowed lower-right foreground, Ayrux strides steadily right-to-left carrying a vanilla Minecraft Observer block tucked tightly between both bent arms. Crisp snowflakes drift lazily through the beams.',
    expression: 'Head angled subtly toward the trail; glowing magenta eyes cut cleanly through the dark shadow of the hood.',
    lighting: 'Blazing crisp square full moon framed upper-right behind soft dark-blue blocky clouds; real occlusion-based volumetric steel-blue god-rays slicing through alpha-cutout spruce leaves; 1/8-block snow layers; layered drifting mist; diagonal canopy shadow splitting icy-blue snow and deep indigo shadow.',
    transitionOut: 'Clean hard cut back to the warm dark room (F150).',
  },
  {
    id: 3,
    stage: 'room',
    shortTitle: 'The Gaze',
    title: 'Close-Up · The Eyes Lift',
    startSec: 5.0,
    endSec: 7.0,
    startFrame: 150,
    endFrame: 210,
    beatLabel: 'Beats 9–11',
    color: '#ff2e7a',
    shotType: 'Tight Medium Close-Up (Shallow DOF)',
    focalLength: '54mm',
    cameraMove: 'Locked slow tension creep-in across the spruce tabletop; warm lamp halo and dust drift softly out of focus.',
    action: 'The Observer block and a flickering crimson Redstone Torch now rest on the table. From a bowed stillness, Ayrux slowly raises their head toward the camera (F162–F196) as their right hand shifts to grip the Iron Sword hilt.',
    expression: 'Deep shadowed brow lowers intently; glowing recessed eyes brighten sharply as they lock straight onto the viewer.',
    lighting: 'Warm single overhead lamp cone paired with a moody crimson rim kiss from the flickering Redstone Torch on the tabletop.',
    transitionOut: 'Sharp beat cut on metallic hilt draw (F210).',
  },
  {
    id: 4,
    stage: 'taiga',
    shortTitle: 'Lantern Ridge',
    title: 'Snowy Overlook & Swinging Lantern',
    startSec: 7.0,
    endSec: 9.2,
    startFrame: 210,
    endFrame: 276,
    beatLabel: 'Beats 12–15',
    color: '#7cb0ee',
    shotType: 'Low-Angle Hero Over-Shoulder',
    focalLength: '32mm',
    cameraMove: 'Slow sweeping arc past a swinging warm vanilla Minecraft Lantern hanging from a spruce fencepost toward Ayrux on the snowy cobblestone ridge.',
    action: 'Ayrux steps onto the snowy outcrop holding the Iron Sword low at their side; their dark matte cloak ripples gently in the freezing wind against the misty spruce valley and blazing square moon.',
    expression: 'Silhouetted three-quarter profile rim-lit in cold pale moonlight with a hint of glowing eye.',
    lighting: 'Classic warm-vs-cool contrast: swaying amber lantern pool warming the nearby snow and spruce bark against deep cold icy-blue volumetric moonlight god-rays.',
    transitionOut: 'Hard rhythmic beat cut (F276).',
  },
  {
    id: 5,
    stage: 'taiga',
    shortTitle: 'Redstone Trail',
    title: 'Quick Cut · Snow Crunch & Redstone',
    startSec: 9.2,
    endSec: 9.9,
    startFrame: 276,
    endFrame: 297,
    beatLabel: 'Beat 16',
    color: '#ef4444',
    shotType: 'Low Macro Close-Up (Shallow DOF)',
    focalLength: '48mm',
    cameraMove: 'Tight ground-level snap push with crisp damped micro-shake when the boot lands (F282).',
    action: 'Ayrux steps firmly onto the snow (F282), popping crisp pixelated snow-powder cubes outward as a trail of vanilla Redstone Dust snaps brightly alight in a cascading crimson pulse.',
    expression: 'Low foot/ground framing — pure kinetic detail and Minecraft authenticity.',
    lighting: 'Cold pale-blue moonlight across frosty snow dramatically pierced by the sweeping emissive crimson glow of the firing Redstone Dust.',
    transitionOut: 'Rapid hard snap cut (F297).',
  },
  {
    id: 6,
    stage: 'room',
    shortTitle: 'Lamp Flicker',
    title: 'Quick Cut · Rising Under the Lamp',
    startSec: 9.9,
    endSec: 10.6,
    startFrame: 297,
    endFrame: 318,
    beatLabel: 'Beat 17',
    color: '#f59e0b',
    shotType: 'Dramatic Low-Angle Medium',
    focalLength: '34mm',
    cameraMove: 'Fast upward tilt-crane tracking Ayrux rising tall as the wooden chair scrapes backward.',
    action: 'The Observer redstone back-dot fires bright crimson; the overhead ceiling lamp flickers violently; Ayrux pushes off the spruce table and rises sharply into silhouette with the Iron Sword in hand.',
    expression: 'Fierce shadowed stare under flickering warm overhead light.',
    lighting: 'Strobing warm recessed ceiling lamp flickering between bright warm flare and deep dark sepia-black, plus sharp red Observer/torch pulse.',
    transitionOut: 'Hard cut to midnight silhouette (F318).',
  },
  {
    id: 7,
    stage: 'taiga',
    shortTitle: 'Eyes in the Dark',
    title: 'Pre-Drop · Silhouette to Blackout',
    startSec: 10.6,
    endSec: 11.8,
    startFrame: 318,
    endFrame: 354,
    beatLabel: 'Beats 18–19',
    color: '#c026d3',
    shotType: 'Tight Centered Close-Up',
    focalLength: '56mm',
    cameraMove: 'Slow tense lock-in holding dead center on Ayrux’s eyes.',
    action: 'For 0.55s Ayrux stands rim-lit in cold misty moonlight, turning cleanly into frame. At F335 everything snaps to pure pitch black — leaving ONLY Ayrux’s two glowing crimson-magenta eyes hovering in the void — flaring sharply right on F352 before the drop.',
    expression: 'Steady piercing gaze hanging in total darkness.',
    lighting: 'Cold pale-blue moon rim light → instant pitch-black void illuminated solely by blooming emissive eyes.',
    transitionOut: 'Deep bass-drop smash reveal (F354).',
  },
  {
    id: 8,
    stage: 'taiga',
    shortTitle: 'AYRUX Reveal',
    title: 'Minimalist 3D Voxel Title Finale',
    startSec: 11.8,
    endSec: 15.0,
    startFrame: 354,
    endFrame: 450,
    beatLabel: 'Beats 20–25',
    color: '#e2e8f0',
    shotType: 'Wide Centered Symmetrical Reveal',
    focalLength: '34mm',
    cameraMove: 'Subtle refined damped camera settle on drop (F354), drifting into a calm, steady slow pull-back.',
    action: 'Sleek frosted-silver & obsidian 3D Minecraft voxel block letters "AYRUX" resolve smoothly out of the misty midnight darkness in front of the softly DOF-blurred snowy taiga. Understated tracked tagline "A MINECRAFT CHANNEL" fades in cleanly at F374 while snowflakes drift silently through the moonbeams.',
    expression: 'Clean theatrical film title card — zero clutter, razor-sharp on mobile.',
    lighting: 'Softly blurred midnight snowy taiga, centered square full moon glowing high above the spruce crowns, gentle steel-blue volumetric god-rays, subtle crimson-bevel accent, and smooth exponential fade to black (F420–F450).',
    transitionOut: 'Smooth fade to pure black at F450 (15.00s).',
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
