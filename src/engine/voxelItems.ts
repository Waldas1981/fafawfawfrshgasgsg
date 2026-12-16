import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function buildVoxelMesh(
  grid: string[],
  palette: Record<string, { color: string; emissive?: boolean }>,
  pixelSize: number,
  thickness: number,
  pivotX: number,
  pivotY: number,
  metalness = 0.65,
  roughness = 0.22,
  emissiveColor = '#4efcff',
  emissiveIntensity = 0.55,
): THREE.Group {
  const group = new THREE.Group();
  const baseGeos: THREE.BufferGeometry[] = [];
  const glowGeos: THREE.BufferGeometry[] = [];
  const rows = grid.length;
  const cols = grid[0].length;

  const pushBox = (
    target: THREE.BufferGeometry[],
    gx: number,
    gy: number,
    hex: string,
    depthMul = 1,
  ) => {
    const geo = new THREE.BoxGeometry(pixelSize, pixelSize, thickness * depthMul);
    const x = (gx - pivotX + 0.5) * pixelSize;
    const y = (rows - 1 - gy - pivotY + 0.5) * pixelSize;
    geo.translate(x, y, 0);
    const col = new THREE.Color(hex);
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    target.push(geo);
  };

  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const spec = palette[ch];
      if (!spec) continue;
      if (spec.emissive) {
        pushBox(glowGeos, x, y, spec.color, 1.04);
      } else {
        pushBox(baseGeos, x, y, spec.color, 1.0);
      }
    }
  }

  if (baseGeos.length > 0) {
    const merged = mergeGeometries(baseGeos, false);
    for (const g of baseGeos) g.dispose();
    if (merged) {
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness,
        roughness,
      });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  if (glowGeos.length > 0) {
    const merged = mergeGeometries(glowGeos, false);
    for (const g of glowGeos) g.dispose();
    if (merged) {
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.4,
        roughness: 0.14,
        emissive: new THREE.Color(emissiveColor),
        emissiveIntensity,
      });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  return group;
}

const SWORD_GRID = [
  '.............dCD',
  '............dCHD',
  '...........dCHDd',
  '..........dCHDd.',
  '.........dCHDd..',
  '........dCHDd...',
  '..gg...dCHDd....',
  '..gGg.dCHDd.....',
  '...gGdCHDd......',
  '....gGGDd.......',
  '...wwgGGg.......',
  '..wbw..gGg......',
  '.wbw....gg......',
  'pPw.............',
  'pP..............',
  '................',
];

const PICKAXE_GRID = [
  '......dCCCCDd...',
  '....dCHHHHHCCD..',
  '...dCHd....dCHD.',
  '..dCD.......dCHD',
  '.............dCD',
  '..........wbd.dC',
  '.........wbw..dC',
  '........wbw...dC',
  '.......wbw....d.',
  '......wbw.......',
  '.....wbw........',
  '....wbw.........',
  '...wbw..........',
  '..wbw...........',
  '.wbw............',
  '................',
];

const DIAMOND_GEM_GRID = [
  '....dddd....',
  '..ddCCCCdd..',
  '.dCCHHHCCCd.',
  'dCHHWWWHCCCd',
  'dCHHWWCCCCDd',
  'dCCHCCCCCCDd',
  'dCCCCCCCCDDd',
  '.dCCCCCDDDd.',
  '..dCCCDDDd..',
  '...dCCDDd...',
  '....dDDd....',
  '.....dd.....',
];

const STICK_GRID = [
  '..........wb',
  '.........wbw',
  '........wbw.',
  '.......wbw..',
  '......wbw...',
  '.....wbw....',
  '....wbw.....',
  '...wbw......',
  '..wbw.......',
  '.wbw........',
  'wbw.........',
  'bw..........',
];

const ITEM_PALETTE: Record<string, { color: string; emissive?: boolean }> = {
  d: { color: '#0e5a68' },
  D: { color: '#158494' },
  C: { color: '#33e0d8', emissive: true },
  H: { color: '#a8fffb', emissive: true },
  W: { color: '#ffffff', emissive: true },
  g: { color: '#78350f' },
  G: { color: '#fbbf24', emissive: true },
  w: { color: '#4e3116' },
  b: { color: '#8f5e32' },
  P: { color: '#38e8e0' },
  p: { color: '#0d4e5a' },
};

const IRON_SWORD_PALETTE: Record<string, { color: string; emissive?: boolean }> = {
  d: { color: '#383d45' },
  D: { color: '#5c636e' },
  C: { color: '#9aa2ad' },
  H: { color: '#cbd2db' },
  W: { color: '#eef2f6' },
  g: { color: '#2b2f36' },
  G: { color: '#6b727d' },
  w: { color: '#382210' },
  b: { color: '#6b4524' },
  P: { color: '#8d96a1' },
  p: { color: '#30343b' },
};

/** Authentic vanilla Minecraft Iron Sword (sleek muted brushed steel, zero neon glow) */
export function createIronSword(scale = 1): THREE.Group {
  return buildVoxelMesh(
    SWORD_GRID,
    IRON_SWORD_PALETTE,
    0.068 * scale,
    0.056 * scale,
    3,
    3,
    0.58,
    0.34,
    '#000000',
    0.0,
  );
}

export function createDiamondSword(scale = 1, enchanted = true): THREE.Group {
  return buildVoxelMesh(
    SWORD_GRID,
    ITEM_PALETTE,
    0.072 * scale,
    0.072 * scale,
    3,
    3,
    0.72,
    0.18,
    enchanted ? '#5efcff' : '#1ec9c2',
    enchanted ? 0.72 : 0.35,
  );
}

export function createDiamondPickaxe(scale = 1): THREE.Group {
  return buildVoxelMesh(
    PICKAXE_GRID,
    ITEM_PALETTE,
    0.072 * scale,
    0.072 * scale,
    3,
    3,
    0.62,
    0.24,
    '#3af5ee',
    0.35,
  );
}

export function createDiamondGem(scale = 1): THREE.Group {
  return buildVoxelMesh(
    DIAMOND_GEM_GRID,
    ITEM_PALETTE,
    0.042 * scale,
    0.065 * scale,
    6,
    6,
    0.45,
    0.12,
    '#52fcff',
    0.85,
  );
}

const EMERALD_GEM_GRID = [
  '....EEEE....',
  '...EeeEEe...',
  '..EeeLLEEe..',
  '..EeLGGGEe..',
  '..EeGGGGde..',
  '..EeGGGGde..',
  '..EeGGGdde..',
  '..EegGddde..',
  '...EedddE...',
  '....EEEE....',
  '............',
  '............',
];

const EMERALD_PALETTE: Record<string, { color: string; emissive?: boolean }> = {
  E: { color: '#065f2e' },
  e: { color: '#10b958', emissive: true },
  G: { color: '#22e572', emissive: true },
  g: { color: '#17cc62', emissive: true },
  L: { color: '#b9ffd4', emissive: true },
  d: { color: '#0a8540' },
};

export function createEmeraldGem(scale = 1): THREE.Group {
  return buildVoxelMesh(
    EMERALD_GEM_GRID,
    EMERALD_PALETTE,
    0.044 * scale,
    0.072 * scale,
    6,
    5,
    0.42,
    0.16,
    '#22ff88',
    0.85,
  );
}

export function createOakStick(scale = 1): THREE.Group {
  return buildVoxelMesh(
    STICK_GRID,
    ITEM_PALETTE,
    0.042 * scale,
    0.045 * scale,
    6,
    6,
    0.1,
    0.82,
    '#000000',
    0,
  );
}
