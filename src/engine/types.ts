export type ThemeId = 'gold-fire' | 'diamond-gold' | 'emerald-gold' | 'crimson-forge';

export type SkinPresetId = 'hero-classic' | 'blaze-knight' | 'emerald-ranger' | 'frost-ninja';

export type AspectRatio = '16:9' | '9:16';

export type ExportQuality = '720p' | '1080p' | '1440p';

export type ExportFps = 24 | 30 | 60;

export type StageId = 'valley' | 'islands' | 'cave' | 'craft' | 'fight' | 'logo';

export interface ThemePreset {
  id: ThemeId;
  label: string;
  swatch: string;
  logoTop: string;
  logoMid: string;
  logoBottom: string;
  logoBevel: string;
  logoSide: string;
  logoEmissive: string;
  glowColor: string;
  fireCore: string;
  fireMid: string;
  fireEdge: string;
  accentHex: string;
}

export interface SkinPreset {
  id: SkinPresetId;
  label: string;
  skin: string;
  skinShadow: string;
  hair: string;
  hairHighlight: string;
  eyes: string;
  shirt: string;
  shirtAccent: string;
  pants: string;
  boots: string;
  defaultCape: string;
}

export interface TrailerConfig {
  channelName: string;
  uppercase: boolean;
  tagline: string;
  themeId: ThemeId;
  skinPresetId: SkinPresetId;
  customSkinDataUrl: string | null;
  capeColor: string;
  diamondArmor: boolean;
  enchantedGlint: boolean;
  showSwordBehindLogo: boolean;
  letterbox: boolean;
  aspectRatio: AspectRatio;
}

export interface ExportOptions {
  aspectRatio: AspectRatio;
  quality: ExportQuality;
  fps: ExportFps;
  includeAudio: boolean;
}

export interface ExportProgress {
  phase: 'preparing' | 'audio' | 'rendering' | 'muxing' | 'recording' | 'done' | 'error';
  currentFrame: number;
  totalFrames: number;
  percent: number;
  label: string;
  etaSeconds: number | null;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  filename: string;
  mimeType: string;
  codecLabel: string;
  sizeBytes: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  durationSec: number;
}

export const THEME_PRESETS: Record<ThemeId, ThemePreset> = {
  'gold-fire': {
    id: 'gold-fire',
    label: 'Gold & Fire',
    swatch: 'linear-gradient(135deg, #fff1a8 0%, #f59e0b 55%, #dc2626 100%)',
    logoTop: '#fff3b8',
    logoMid: '#f6b128',
    logoBottom: '#c95c0c',
    logoBevel: '#ffe27a',
    logoSide: '#241812',
    logoEmissive: '#ff961f',
    glowColor: '#ffba42',
    fireCore: '#fff9d6',
    fireMid: '#ff8a1f',
    fireEdge: '#c81e1e',
    accentHex: '#f59e0b',
  },
  'diamond-gold': {
    id: 'diamond-gold',
    label: 'Diamond & Gold',
    swatch: 'linear-gradient(135deg, #a5f3fc 0%, #22d3ee 50%, #f59e0b 100%)',
    logoTop: '#d8ffff',
    logoMid: '#3ce0db',
    logoBottom: '#0e7490',
    logoBevel: '#ffe074',
    logoSide: '#11222c',
    logoEmissive: '#ffae2b',
    glowColor: '#ffbe47',
    fireCore: '#fff8d1',
    fireMid: '#ff9422',
    fireEdge: '#d12c1d',
    accentHex: '#22d3ee',
  },
  'emerald-gold': {
    id: 'emerald-gold',
    label: 'Emerald & Gold',
    swatch: 'linear-gradient(135deg, #a7f3d0 0%, #10b981 55%, #f59e0b 100%)',
    logoTop: '#d4ffe8',
    logoMid: '#24e58c',
    logoBottom: '#047857',
    logoBevel: '#ffe074',
    logoSide: '#0f241c',
    logoEmissive: '#18f28c',
    glowColor: '#ffbe47',
    fireCore: '#fff8d1',
    fireMid: '#ff9422',
    fireEdge: '#10b981',
    accentHex: '#10b981',
  },
  'crimson-forge': {
    id: 'crimson-forge',
    label: 'Crimson Forge',
    swatch: 'linear-gradient(135deg, #fecaca 0%, #ef4444 50%, #f59e0b 100%)',
    logoTop: '#ffe0b5',
    logoMid: '#f44336',
    logoBottom: '#7f1d1d',
    logoBevel: '#ffd166',
    logoSide: '#1e1014',
    logoEmissive: '#ff521b',
    glowColor: '#ff9234',
    fireCore: '#fff6cc',
    fireMid: '#ff6b1a',
    fireEdge: '#991b1b',
    accentHex: '#ef4444',
  },
};

export const SKIN_PRESETS: Record<SkinPresetId, SkinPreset> = {
  'hero-classic': {
    id: 'hero-classic',
    label: 'Hero Classic',
    skin: '#f0c29b',
    skinShadow: '#d49d74',
    hair: '#2b1e19',
    hairHighlight: '#47332a',
    eyes: '#38bdf8',
    shirt: '#1e3a5f',
    shirtAccent: '#f59e0b',
    pants: '#1f2937',
    boots: '#3f2a1d',
    defaultCape: '#b91c1c',
  },
  'blaze-knight': {
    id: 'blaze-knight',
    label: 'Blaze Knight',
    skin: '#d99e73',
    skinShadow: '#b87c52',
    hair: '#18141c',
    hairHighlight: '#c2410c',
    eyes: '#fbbf24',
    shirt: '#7f1d1d',
    shirtAccent: '#fbbf24',
    pants: '#272025',
    boots: '#1c1917',
    defaultCape: '#ea580c',
  },
  'emerald-ranger': {
    id: 'emerald-ranger',
    label: 'Emerald Ranger',
    skin: '#f4ccb0',
    skinShadow: '#d6a484',
    hair: '#3f2e21',
    hairHighlight: '#6b4f3a',
    eyes: '#10b981',
    shirt: '#065f46',
    shirtAccent: '#d1fae5',
    pants: '#292524',
    boots: '#451a03',
    defaultCape: '#059669',
  },
  'frost-ninja': {
    id: 'frost-ninja',
    label: 'Frost Ninja',
    skin: '#e8c4b0',
    skinShadow: '#c79e88',
    hair: '#e2e8f0',
    hairHighlight: '#94a3b8',
    eyes: '#22d3ee',
    shirt: '#0f172a',
    shirtAccent: '#38bdf8',
    pants: '#1e293b',
    boots: '#020617',
    defaultCape: '#0284c7',
  },
};

export const CAPE_SWATCHES = [
  '#b91c1c',
  '#ea580c',
  '#d97706',
  '#059669',
  '#0284c7',
  '#6d28d9',
  '#111827',
];

export const DEFAULT_CONFIG: TrailerConfig = {
  channelName: 'Ayrux',
  uppercase: true,
  tagline: 'CRAFT · EXPLORE · CONQUER',
  themeId: 'gold-fire',
  skinPresetId: 'hero-classic',
  customSkinDataUrl: null,
  capeColor: '#b91c1c',
  diamondArmor: true,
  enchantedGlint: true,
  showSwordBehindLogo: true,
  letterbox: false,
  aspectRatio: '16:9',
};

export function getExportDimensions(
  aspectRatio: AspectRatio,
  quality: ExportQuality,
): { width: number; height: number; bitrate: number } {
  const shortSide = quality === '720p' ? 720 : quality === '1080p' ? 1080 : 1440;
  const longSide = quality === '720p' ? 1280 : quality === '1080p' ? 1920 : 2560;
  const bitrate = quality === '720p' ? 12_000_000 : quality === '1080p' ? 22_000_000 : 36_000_000;
  if (aspectRatio === '9:16') {
    return { width: shortSide, height: longSide, bitrate };
  }
  return { width: longSide, height: shortSide, bitrate };
}
