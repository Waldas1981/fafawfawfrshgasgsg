export type ThemeId = 'crimson-forge' | 'diamond-gold' | 'emerald-gold' | 'gold-fire';

export type SkinPresetId = 'hero-classic' | 'blaze-knight' | 'emerald-ranger' | 'frost-ninja';

export type AspectRatio = '16:9' | '9:16';

export type ExportQuality = '720p' | '1080p' | '1440p';

export type ExportFps = 24 | 30 | 60;

export type StageId = 'room' | 'taiga';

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
  'crimson-forge': {
    id: 'crimson-forge',
    label: 'Midnight Crimson',
    swatch: 'linear-gradient(135deg, #e8edf5 0%, #7b8ba6 48%, #ff2e7a 100%)',
    logoTop: '#f3f6fb',
    logoMid: '#cfd8e6',
    logoBottom: '#8c99ad',
    logoBevel: '#3c2938',
    logoSide: '#0c0b14',
    logoEmissive: '#ff2e7a',
    glowColor: '#ff2e7a',
    fireCore: '#ffe0ec',
    fireMid: '#ff2e7a',
    fireEdge: '#4c1028',
    accentHex: '#ff2e7a',
  },
  'diamond-gold': {
    id: 'diamond-gold',
    label: 'Moonlight Frost',
    swatch: 'linear-gradient(135deg, #f0f7ff 0%, #7cb0ee 55%, #1e3a5f 100%)',
    logoTop: '#f4f9ff',
    logoMid: '#cfe2f7',
    logoBottom: '#83a8d4',
    logoBevel: '#274263',
    logoSide: '#09111c',
    logoEmissive: '#58b4ff',
    glowColor: '#6ea4e8',
    fireCore: '#e6f3ff',
    fireMid: '#58b4ff',
    fireEdge: '#142c4a',
    accentHex: '#58b4ff',
  },
  'emerald-gold': {
    id: 'emerald-gold',
    label: 'Taiga Pine',
    swatch: 'linear-gradient(135deg, #e6f5ec 0%, #3d7a56 55%, #11261b 100%)',
    logoTop: '#f0faf4',
    logoMid: '#c2e0ce',
    logoBottom: '#7aa68b',
    logoBevel: '#1f4230',
    logoSide: '#08120d',
    logoEmissive: '#34d399',
    glowColor: '#34d399',
    fireCore: '#d1fae5',
    fireMid: '#34d399',
    fireEdge: '#0a291b',
    accentHex: '#34d399',
  },
  'gold-fire': {
    id: 'gold-fire',
    label: 'Lantern Amber',
    swatch: 'linear-gradient(135deg, #fff4df 0%, #d99344 55%, #2b1a0c 100%)',
    logoTop: '#fff7e8',
    logoMid: '#e6cfa8',
    logoBottom: '#ad8958',
    logoBevel: '#473018',
    logoSide: '#120b06',
    logoEmissive: '#f59e0b',
    glowColor: '#ffaa40',
    fireCore: '#fff3d6',
    fireMid: '#f59e0b',
    fireEdge: '#4a2508',
    accentHex: '#f59e0b',
  },
};

export const SKIN_PRESETS: Record<SkinPresetId, SkinPreset> = {
  'hero-classic': {
    id: 'hero-classic',
    label: 'Midnight Violet',
    skin: '#d2c2ae',
    skinShadow: '#9e8d79',
    hair: '#3b3763',
    hairHighlight: '#59538f',
    eyes: '#ff2e7a',
    shirt: '#322e56',
    shirtAccent: '#7c2d4a',
    pants: '#1d1b33',
    boots: '#100e1c',
    defaultCape: '#171526',
  },
  'blaze-knight': {
    id: 'blaze-knight',
    label: 'Crimson Shadow',
    skin: '#c9b39d',
    skinShadow: '#947e6a',
    hair: '#241e26',
    hairHighlight: '#3f3442',
    eyes: '#ff2442',
    shirt: '#1f1921',
    shirtAccent: '#991b2e',
    pants: '#141116',
    boots: '#0b090c',
    defaultCape: '#1c0f15',
  },
  'emerald-ranger': {
    id: 'emerald-ranger',
    label: 'Taiga Stalker',
    skin: '#ccb9a4',
    skinShadow: '#94826f',
    hair: '#1f2e25',
    hairHighlight: '#364f40',
    eyes: '#34e89e',
    shirt: '#1b2920',
    shirtAccent: '#2f6e49',
    pants: '#131c16',
    boots: '#0a0f0c',
    defaultCape: '#111c15',
  },
  'frost-ninja': {
    id: 'frost-ninja',
    label: 'Frost Phantom',
    skin: '#c9c4be',
    skinShadow: '#918c87',
    hair: '#25344a',
    hairHighlight: '#3f5678',
    eyes: '#58c4ff',
    shirt: '#1d293b',
    shirtAccent: '#3b6fa6',
    pants: '#131b26',
    boots: '#0a0f16',
    defaultCape: '#101824',
  },
};

export const CAPE_SWATCHES = [
  '#171526',
  '#1c0f15',
  '#101824',
  '#111c15',
  '#24180f',
  '#26262e',
  '#0a0a0f',
];

export const DEFAULT_CONFIG: TrailerConfig = {
  channelName: 'Ayrux',
  uppercase: true,
  tagline: 'A MINECRAFT CHANNEL',
  themeId: 'crimson-forge',
  skinPresetId: 'hero-classic',
  customSkinDataUrl: null,
  capeColor: '#171526',
  diamondArmor: false,
  enchantedGlint: false,
  showSwordBehindLogo: false,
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
