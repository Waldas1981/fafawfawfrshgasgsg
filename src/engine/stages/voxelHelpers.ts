import * as THREE from 'three';
import { mulberry32 } from '../../data/timeline';
import type { BlockTexturePack } from '../textures';

const _dummy = new THREE.Object3D();

/** Lightweight instanced voxel collector for loose/animated props */
export class VoxelBucket {
  private readonly items: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];

  add(x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0): void {
    this.items.push({ x, y, z, sx, sy, sz, ry });
  }

  get count(): number {
    return this.items.length;
  }

  build(
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    castShadow = true,
    receiveShadow = true,
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, this.items.length));
    mesh.count = this.items.length;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      _dummy.position.set(it.x, it.y, it.z);
      _dummy.rotation.set(0, it.ry, 0);
      _dummy.scale.set(it.sx, it.sy, it.sz);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return mesh;
  }
}

export interface BlockDef {
  top: string;
  bottom: string;
  side: string;
  /** Opaque blocks cull neighbor faces & cast full smooth-lighting AO */
  opaque?: boolean;
  /** Cutout blocks (leaves) use alphaTest and only skip faces against opaque neighbors */
  cutout?: boolean;
  /** Subtle per-column biome tint variation (leaves/grass) */
  biomeTint?: boolean;
}

export interface BlockPalette {
  defs: Record<string, BlockDef>;
  materials: Record<string, THREE.MeshStandardMaterial>;
  dispose: () => void;
}

/** Shared authentic Minecraft PBR block palette (all with vertexColors: true for baked Smooth Lighting AO!) */
export function createBlockPalette(textures: BlockTexturePack): BlockPalette {
  const mat = (
    map: THREE.Texture,
    opts: Partial<THREE.MeshStandardMaterialParameters> = {},
  ): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.9,
      metalness: 0.0,
      vertexColors: true,
      ...opts,
    });

  const materials: Record<string, THREE.MeshStandardMaterial> = {
    grassTop: mat(textures.grassTop, { roughness: 0.92 }),
    grassSide: mat(textures.grassSide, { roughness: 0.92 }),
    grassSnowSide: mat(textures.grassSnowSide, { roughness: 0.88 }),
    snow: mat(textures.snowBlock, { roughness: 0.84 }),
    dirt: mat(textures.dirt, { roughness: 0.95 }),
    sand: mat(textures.sand, { roughness: 0.94 }),
    gravel: mat(textures.gravel, { roughness: 0.95 }),
    stone: mat(textures.stone, { roughness: 0.88 }),
    deepslate: mat(textures.deepslate, { roughness: 0.86 }),
    deepslateTiles: mat(textures.deepslateTiles, { roughness: 0.82 }),
    chiseledDeepslate: mat(textures.chiseledDeepslate, { roughness: 0.8 }),
    cobble: mat(textures.cobble, { roughness: 0.9 }),
    mossyCobble: mat(textures.mossyCobble, { roughness: 0.9 }),
    moss: mat(textures.moss, { roughness: 0.95 }),
    oakLogSide: mat(textures.oakLogSide, { roughness: 0.9 }),
    oakLogTop: mat(textures.oakLogTop, { roughness: 0.9 }),
    birchLogSide: mat(textures.birchLogSide, { roughness: 0.88 }),
    spruceLogSide: mat(textures.spruceLogSide, { roughness: 0.92 }),
    oakPlanks: mat(textures.oakPlanks, { roughness: 0.86 }),
    bookshelf: mat(textures.bookshelf, { roughness: 0.84 }),
    oakLeaves: mat(textures.oakLeaves, { roughness: 0.88, alphaTest: 0.45, side: THREE.DoubleSide }),
    spruceLeaves: mat(textures.spruceLeaves, { roughness: 0.9, alphaTest: 0.45, side: THREE.DoubleSide }),
    emeraldOre: mat(textures.emeraldOre, {
      roughness: 0.72,
      emissive: new THREE.Color('#22ff88'),
      emissiveMap: textures.emeraldOreEmissive,
      emissiveIntensity: 1.05,
    }),
    emeraldBlock: mat(textures.emeraldBlock, {
      roughness: 0.34,
      metalness: 0.18,
      emissive: new THREE.Color('#14d968'),
      emissiveMap: textures.emeraldBlockEmissive,
      emissiveIntensity: 0.42,
    }),
    diamondOre: mat(textures.diamondOre, {
      roughness: 0.7,
      emissive: new THREE.Color('#38f2ff'),
      emissiveMap: textures.diamondOreEmissive,
      emissiveIntensity: 0.95,
    }),
    goldBlock: mat(textures.goldBlock, { roughness: 0.34, metalness: 0.55 }),
    obsidian: mat(textures.obsidian, { roughness: 0.78, metalness: 0.12 }),
    cryingObsidian: mat(textures.cryingObsidian, {
      roughness: 0.72,
      emissive: new THREE.Color('#c084fc'),
      emissiveMap: textures.cryingObsidianEmissive,
      emissiveIntensity: 1.15,
    }),
    blackstoneBricks: mat(textures.blackstoneBricks, { roughness: 0.86 }),
    gildedBlackstone: mat(textures.gildedBlackstone, { roughness: 0.78 }),
    netherrack: mat(textures.netherrack, { roughness: 0.94 }),
  };

  const solid = (k: string, biomeTint = false): BlockDef => ({ top: k, bottom: k, side: k, opaque: true, biomeTint });
  const defs: Record<string, BlockDef> = {
    grass: { top: 'grassTop', bottom: 'dirt', side: 'grassSide', opaque: true, biomeTint: true },
    snow_grass: { top: 'snow', bottom: 'dirt', side: 'grassSnowSide', opaque: true },
    snow: solid('snow'),
    dirt: solid('dirt'),
    sand: solid('sand'),
    gravel: solid('gravel'),
    stone: solid('stone'),
    deepslate: solid('deepslate'),
    deepslate_tiles: solid('deepslateTiles'),
    chiseled_deepslate: solid('chiseledDeepslate'),
    cobble: solid('cobble'),
    mossy_cobble: solid('mossyCobble'),
    moss: solid('moss'),
    oak_log: { top: 'oakLogTop', bottom: 'oakLogTop', side: 'oakLogSide', opaque: true },
    birch_log: { top: 'oakLogTop', bottom: 'oakLogTop', side: 'birchLogSide', opaque: true },
    spruce_log: { top: 'oakLogTop', bottom: 'oakLogTop', side: 'spruceLogSide', opaque: true },
    oak_planks: solid('oakPlanks'),
    bookshelf: { top: 'oakPlanks', bottom: 'oakPlanks', side: 'bookshelf', opaque: true },
    oak_leaves: { top: 'oakLeaves', bottom: 'oakLeaves', side: 'oakLeaves', opaque: false, cutout: true, biomeTint: true },
    spruce_leaves: { top: 'spruceLeaves', bottom: 'spruceLeaves', side: 'spruceLeaves', opaque: false, cutout: true },
    emerald_ore: solid('emeraldOre'),
    emerald_block: solid('emeraldBlock'),
    diamond_ore: solid('diamondOre'),
    gold_block: solid('goldBlock'),
    obsidian: solid('obsidian'),
    crying_obsidian: solid('cryingObsidian'),
    blackstone_bricks: solid('blackstoneBricks'),
    gilded_blackstone: solid('gildedBlackstone'),
    netherrack: solid('netherrack'),
  };

  return {
    defs,
    materials,
    dispose: () => {
      for (const m of Object.values(materials)) m.dispose();
    },
  };
}

interface FaceSpec {
  dir: [number, number, number];
  slot: 'top' | 'bottom' | 'side';
  shade: number;
  corners: Array<[number, number, number]>;
}

// Verified CCW winding viewed from outside each unit cube [0..1]^3, v=1 at +Y
const FACES: FaceSpec[] = [
  { dir: [0, 1, 0], slot: 'top', shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], slot: 'bottom', shade: 0.56, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], slot: 'side', shade: 0.88, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], slot: 'side', shade: 0.86, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  { dir: [1, 0, 0], slot: 'side', shade: 0.78, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], slot: 'side', shade: 0.78, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
];

const QUAD_UVS: Array<[number, number]> = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_CURVE = [1.0, 0.78, 0.58, 0.4];

function keyOf(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

/**
 * Authentic Minecraft face-culled chunk mesher with baked 4-corner Smooth Lighting AO,
 * anisotropic quad-diagonal flip, and Minecraft directional face shading!
 * Voxels sit centered at integer (x, y, z) spanning [x-0.5, x+0.5].
 */
export class VoxelWorld {
  private readonly blocks = new Map<string, string>();
  private readonly coords = new Map<string, [number, number, number]>();

  set(x: number, y: number, z: number, id: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    const k = keyOf(ix, iy, iz);
    this.blocks.set(k, id);
    this.coords.set(k, [ix, iy, iz]);
  }

  delete(x: number, y: number, z: number): void {
    const k = keyOf(Math.round(x), Math.round(y), Math.round(z));
    this.blocks.delete(k);
    this.coords.delete(k);
  }

  get(x: number, y: number, z: number): string | undefined {
    return this.blocks.get(keyOf(x, y, z));
  }

  has(x: number, y: number, z: number): boolean {
    return this.blocks.has(keyOf(x, y, z));
  }

  /** Place a classic Minecraft oak or birch tree directly into the voxel world */
  addOakTree(x: number, baseY: number, z: number, seed: number, birch = false): void {
    const rand = mulberry32(seed);
    const h = 4 + Math.floor(rand() * 2);
    const log = birch ? 'birch_log' : 'oak_log';
    for (let i = 0; i < h; i++) this.set(x, baseY + i, z, log);
    const top = baseY + h;
    for (let dy = -2; dy <= 1; dy++) {
      const r = dy >= 0 ? 1 : 2;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r && (dy === 1 || rand() > 0.42)) continue;
          if (dx === 0 && dz === 0 && dy < 0) continue;
          if (!this.has(x + dx, top + dy, z + dz)) {
            this.set(x + dx, top + dy, z + dz, 'oak_leaves');
          }
        }
      }
    }
  }

  /** Place a tall Minecraft spruce pine tree */
  addSpruceTree(x: number, baseY: number, z: number, height = 7): void {
    for (let i = 0; i < height; i++) this.set(x, baseY + i, z, 'spruce_log');
    const top = baseY + height;
    for (let dy = 0; dy >= -(height - 2); dy--) {
      const tier = -dy;
      const r = tier === 0 ? 0 : tier === 1 || tier === 3 ? 1 : tier >= 5 ? 2 : 2;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (dx === 0 && dz === 0 && dy < 0) continue;
          if (Math.abs(dx) + Math.abs(dz) > r + (tier >= 5 ? 1 : 0)) continue;
          if (tier === 0 || !this.has(x + dx, top + dy, z + dz)) {
            this.set(x + dx, top + dy, z + dz, 'spruce_leaves');
          }
        }
      }
    }
    this.set(x, top + 1, z, 'spruce_leaves');
  }

  build(palette: BlockPalette, castShadow = true, receiveShadow = true): THREE.Group {
    const group = new THREE.Group();
    const buckets = new Map<
      string,
      { pos: number[]; norm: number[]; uv: number[]; col: number[]; idx: number[]; vCount: number; cutout: boolean }
    >();

    const isOccluder = (nx: number, ny: number, nz: number): boolean => {
      const nid = this.get(nx, ny, nz);
      if (!nid) return false;
      const nd = palette.defs[nid];
      return Boolean(nd && nd.opaque);
    };

    const getBucket = (matKey: string, cutout: boolean) => {
      let b = buckets.get(matKey);
      if (!b) {
        b = { pos: [], norm: [], uv: [], col: [], idx: [], vCount: 0, cutout };
        buckets.set(matKey, b);
      }
      return b;
    };

    for (const [k, id] of this.blocks) {
      const def = palette.defs[id];
      if (!def) continue;
      const [x, y, z] = this.coords.get(k)!;

      // Subtle organic biome tint variation for foliage/grass
      let tintR = 1;
      let tintG = 1;
      let tintB = 1;
      if (def.biomeTint) {
        const wave = Math.sin(x * 0.21 + z * 0.17) * 0.055;
        tintR = 1 + wave * 0.8;
        tintG = 1 + wave * 0.35;
        tintB = 1 - wave * 0.45;
      }

      for (const face of FACES) {
        const [nx, ny, nz] = face.dir;
        const nbId = this.get(x + nx, y + ny, z + nz);
        if (nbId) {
          const nbDef = palette.defs[nbId];
          if (nbDef?.opaque) continue;
          // For distant/dense leaves, also skip internal identical-leaf faces when 5/6 neighbors exist for speed
          if (def.cutout && nbDef?.cutout) {
            const inner =
              (this.has(x + 1, y, z) ? 1 : 0) +
              (this.has(x - 1, y, z) ? 1 : 0) +
              (this.has(x, y + 1, z) ? 1 : 0) +
              (this.has(x, y - 1, z) ? 1 : 0) +
              (this.has(x, y, z + 1) ? 1 : 0) +
              (this.has(x, y, z - 1) ? 1 : 0);
            if (inner === 6) continue;
          }
        }

        const matKey = face.slot === 'top' ? def.top : face.slot === 'bottom' ? def.bottom : def.side;
        const b = getBucket(matKey, Boolean(def.cutout));
        const baseV = b.vCount;
        const aos: [number, number, number, number] = [1, 1, 1, 1];

        for (let ci = 0; ci < 4; ci++) {
          const [cx, cy, cz] = face.corners[ci];
          b.pos.push(x + cx - 0.5, y + cy - 0.5, z + cz - 0.5);
          b.norm.push(nx, ny, nz);
          b.uv.push(QUAD_UVS[ci][0], QUAD_UVS[ci][1]);

          // Compute Minecraft 4-corner Smooth Lighting AO
          let ao = 1.0;
          if (!def.cutout) {
            const sx = cx === 0 ? -1 : 1;
            const sy = cy === 0 ? -1 : 1;
            const sz = cz === 0 ? -1 : 1;
            let s1 = 0;
            let s2 = 0;
            let cr = 0;
            if (nx !== 0) {
              s1 = isOccluder(x + nx, y + sy, z) ? 1 : 0;
              s2 = isOccluder(x + nx, y, z + sz) ? 1 : 0;
              cr = isOccluder(x + nx, y + sy, z + sz) ? 1 : 0;
            } else if (ny !== 0) {
              s1 = isOccluder(x + sx, y + ny, z) ? 1 : 0;
              s2 = isOccluder(x, y + ny, z + sz) ? 1 : 0;
              cr = isOccluder(x + sx, y + ny, z + sz) ? 1 : 0;
            } else {
              s1 = isOccluder(x + sx, y, z + nz) ? 1 : 0;
              s2 = isOccluder(x, y + sy, z + nz) ? 1 : 0;
              cr = isOccluder(x + sx, y + sy, z + nz) ? 1 : 0;
            }
            const level = s1 && s2 ? 3 : s1 + s2 + cr;
            ao = AO_CURVE[level];
          } else {
            ao = 0.86;
          }
          aos[ci] = ao;

          const shade = ao * face.shade;
          const applyTint = def.biomeTint && (def.cutout || face.slot === 'top');
          b.col.push(
            shade * (applyTint ? tintR : 1),
            shade * (applyTint ? tintG : 1),
            shade * (applyTint ? tintB : 1),
          );
        }

        // Anisotropic diagonal flip prevents ugly AO triangle banding
        if (aos[0] + aos[2] < aos[1] + aos[3]) {
          b.idx.push(baseV + 1, baseV + 2, baseV + 3, baseV + 1, baseV + 3, baseV + 0);
        } else {
          b.idx.push(baseV + 0, baseV + 1, baseV + 2, baseV + 0, baseV + 2, baseV + 3);
        }
        b.vCount += 4;
      }
    }

    for (const [matKey, b] of buckets) {
      if (b.vCount === 0) continue;
      const mat = palette.materials[matKey];
      if (!mat) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geo.setIndex(b.idx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow && !b.cutout;
      group.add(mesh);
    }

    return group;
  }
}

/** Merged authentic Minecraft X-crossed alpha-cutout sprite collector (flowers, grass, sugar cane, vines, glow berries) */
export class CrossSpriteBucket {
  private readonly items: Array<{ x: number; y: number; z: number; w: number; h: number }> = [];

  /** (x, y, z) is the BOTTOM-center of the sprite (rests at y) */
  add(x: number, y: number, z: number, w = 0.88, h = 0.88): void {
    this.items.push({ x, y, z, w, h });
  }

  build(material: THREE.Material): THREE.Mesh | null {
    if (this.items.length === 0) return null;
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let vc = 0;

    for (const it of this.items) {
      const hw = it.w * 0.3536; // 0.5 / sqrt(2) -> 45-deg diagonal width = it.w
      for (const sign of [1, -1]) {
        const x0 = it.x - hw;
        const z0 = it.z - hw * sign;
        const x1 = it.x + hw;
        const z1 = it.z + hw * sign;
        const y0 = it.y;
        const y1 = it.y + it.h;
        pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0);
        // Upward-biased normal so Minecraft flora catches warm sunlight evenly like the real game
        norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1);
        idx.push(vc, vc + 1, vc + 2, vc, vc + 2, vc + 3);
        vc += 4;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }
}

/** Multi-rectangle authentic Minecraft blocky cloud cluster layer */
export function createMinecraftCloudClusters(
  seed: number,
  y: number,
  spreadX: number,
  zMin: number,
  zMax: number,
  count: number,
  color = '#fff4e6',
  opacity = 0.88,
  exclude?: (x: number, z: number) => boolean,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  const bucket = new VoxelBucket();
  let placed = 0;
  for (let i = 0; i < count * 4 && placed < count; i++) {
    const cx = Math.round((rand() - 0.5) * spreadX);
    const cz = Math.round(zMin + rand() * (zMax - zMin));
    if (exclude && exclude(cx, cz)) continue;
    placed++;
    const cy = y + (rand() - 0.5) * 1.4;
    const cells = 3 + Math.floor(rand() * 4);
    for (let c = 0; c < cells; c++) {
      const ox = (Math.floor(rand() * 3) - 1) * 5.0;
      const oz = (Math.floor(rand() * 2) - 0.5) * 4.2;
      if (exclude && exclude(cx + ox, cz + oz)) continue;
      const sx = 6 + Math.floor(rand() * 3) * 3;
      const sz = 4 + Math.floor(rand() * 2) * 3;
      bucket.add(cx + ox, cy, cz + oz, sx, 1.5, sz);
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    fog: false,
  });
  group.add(bucket.build(geo, mat, false, false));
  return { group, disposables: [geo, mat] };
}

/** Real terraced snow-capped blocky Minecraft mountain skyline ring (replaces giant flat untextured boxes!) */
export function createSteppedMountainSkyline(
  seed: number,
  specs: Array<{ cx: number; cz: number; baseY: number; peakH: number; rx: number; rz: number }>,
  palette: { low: string; mid: string; snow: string },
  stepSize = 3.2,
  fog = true,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  const lowB = new VoxelBucket();
  const midB = new VoxelBucket();
  const snowB = new VoxelBucket();

  for (const sp of specs) {
    const nx = Math.ceil(sp.rx / stepSize);
    const nz = Math.ceil(sp.rz / stepSize);
    for (let ix = -nx; ix <= nx; ix++) {
      for (let iz = -nz; iz <= nz; iz++) {
        const dx = (ix * stepSize) / sp.rx;
        const dz = (iz * stepSize) / sp.rz;
        const d = Math.hypot(dx, dz);
        if (d > 1.0) continue;
        const ridge = Math.pow(1 - d, 1.25) * sp.peakH + (rand() - 0.45) * 3.8;
        const h = Math.max(stepSize, Math.round(ridge / stepSize) * stepSize);
        const wx = sp.cx + ix * stepSize;
        const wz = sp.cz + iz * stepSize;
        const topY = sp.baseY + h;
        const frac = h / sp.peakH;
        const b = frac > 0.72 ? snowB : frac > 0.34 ? midB : lowB;
        b.add(wx, sp.baseY + h * 0.5, wz, stepSize * 1.02, h, stepSize * 1.02);
        // Add crisp snow cap slab on upper mid slopes
        if (frac > 0.58 && frac <= 0.72 && rand() > 0.35) {
          snowB.add(wx, topY + 0.55, wz, stepSize * 1.02, 1.1, stepSize * 1.02);
        }
      }
    }
  }

  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mLow = new THREE.MeshLambertMaterial({ color: palette.low, fog });
  const mMid = new THREE.MeshLambertMaterial({ color: palette.mid, fog });
  const mSnow = new THREE.MeshLambertMaterial({ color: palette.snow, fog });
  if (lowB.count) group.add(lowB.build(geo, mLow, false, false));
  if (midB.count) group.add(midB.build(geo, mMid, false, false));
  if (snowB.count) group.add(snowB.build(geo, mSnow, false, false));
  return { group, disposables: [geo, mLow, mMid, mSnow] };
}

/** Authentic blocky Minecraft Torch */
export function createMinecraftTorch(textures: BlockTexturePack): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.62, 0.14),
    new THREE.MeshBasicMaterial({ map: textures.torch }),
  );
  body.position.y = 0.31;
  g.add(body);
  const flame = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.18),
    new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false }),
  );
  flame.position.y = 0.66;
  g.add(flame);
  return g;
}

/** Authentic hanging Minecraft Lantern (warm amber or cyan soul lantern) */
export function createMinecraftLantern(textures: BlockTexturePack, chainLen = 1.1, soul = false): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: '#272c38', roughness: 0.55, metalness: 0.7 });
  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.08, chainLen, 0.08), ironMat);
  chain.position.y = chainLen * 0.5;
  g.add(chain);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), ironMat);
  cap.position.y = 0.02;
  g.add(cap);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.46, 0.42),
    new THREE.MeshStandardMaterial({
      map: soul ? textures.soulLanternSide : textures.lanternSide,
      emissive: new THREE.Color(soul ? '#22d3ee' : '#fbbf24'),
      emissiveMap: soul ? textures.soulLanternEmissive : textures.lanternEmissive,
      emissiveIntensity: 1.8,
      roughness: 0.3,
    }),
  );
  body.position.y = -0.24;
  g.add(body);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), ironMat);
  base.position.y = -0.49;
  g.add(base);
  return g;
}

/** Authentic Minecraft Chest */
export function createMinecraftChest(textures: BlockTexturePack): THREE.Group {
  const g = new THREE.Group();
  const sideM = new THREE.MeshStandardMaterial({ map: textures.chestSide, roughness: 0.85 });
  const frontM = new THREE.MeshStandardMaterial({ map: textures.chestFront, roughness: 0.85 });
  const topM = new THREE.MeshStandardMaterial({ map: textures.chestTop, roughness: 0.85 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), [sideM, sideM, topM, topM, frontM, sideM]);
  box.position.y = 0.44;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);
  const latch = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.22, 0.08),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4, metalness: 0.65 }),
  );
  latch.position.set(0, 0.55, 0.46);
  g.add(latch);
  return g;
}

/** Authentic stepped Minecraft Anvil */
export function createMinecraftAnvil(): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#3b4048', roughness: 0.78, metalness: 0.32 });
  const topIron = new THREE.MeshStandardMaterial({ color: '#525864', roughness: 0.72, metalness: 0.36 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.75), iron);
  base.position.y = 0.12;
  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.58), iron);
  waist.position.y = 0.42;
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 1.0), topIron);
  top.position.y = 0.79;
  base.castShadow = waist.castShadow = top.castShadow = true;
  base.receiveShadow = waist.receiveShadow = top.receiveShadow = true;
  g.add(base, waist, top);
  return g;
}

/** Authentic blocky Minecraft Sheep */
export function createMinecraftSheep(textures: BlockTexturePack): THREE.Group {
  const g = new THREE.Group();
  const wool = new THREE.MeshStandardMaterial({ map: textures.sheepWool, roughness: 0.96 });
  const face = new THREE.MeshStandardMaterial({ map: textures.sheepFace, roughness: 0.9 });
  const legM = new THREE.MeshStandardMaterial({ color: '#d8b498', roughness: 0.92 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 1.02), wool);
  body.position.set(0, 0.78, 0);
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.52), [wool, wool, wool, wool, face, wool]);
  head.position.set(0, 1.02, 0.62);
  head.castShadow = true;
  g.add(head);
  for (const [lx, lz] of [[-0.2, 0.32], [0.2, 0.32], [-0.2, -0.32], [0.2, -0.32]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.52, 0.2), legM);
    leg.position.set(lx, 0.26, lz);
    g.add(leg);
  }
  return g;
}

// Keep legacy exports for compatibility if referenced anywhere
export function createGrassBlockMaterials(textures: BlockTexturePack): THREE.MeshStandardMaterial[] {
  const side = new THREE.MeshStandardMaterial({ map: textures.grassSide, roughness: 0.92 });
  const top = new THREE.MeshStandardMaterial({ map: textures.grassTop, roughness: 0.92 });
  const bottom = new THREE.MeshStandardMaterial({ map: textures.dirt, roughness: 0.95 });
  return [side, side, top, bottom, side, side];
}

export function createLogMaterials(sideTex: THREE.Texture, topTex: THREE.Texture): THREE.MeshStandardMaterial[] {
  const side = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.9 });
  const top = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.9 });
  return [side, side, top, top, side, side];
}

export function addOakTree(
  x: number,
  baseY: number,
  z: number,
  logs: VoxelBucket,
  leaves: VoxelBucket,
  seed: number,
): void {
  const rand = mulberry32(seed);
  const h = 4 + Math.floor(rand() * 2);
  for (let i = 0; i < h; i++) logs.add(x, baseY + i, z);
  const top = baseY + h;
  for (let dy = -1; dy <= 1; dy++) {
    const r = dy === 1 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r && Math.abs(dz) === r && (dy === 1 || rand() > 0.45)) continue;
        if (dx === 0 && dz === 0 && dy === -1) continue;
        leaves.add(x + dx, top + dy, z + dz);
      }
    }
  }
}

export function addSpruceTree(
  x: number,
  baseY: number,
  z: number,
  logs: VoxelBucket,
  leaves: VoxelBucket,
  height = 6,
): void {
  for (let i = 0; i < height; i++) logs.add(x, baseY + i, z);
  const top = baseY + height;
  for (let dy = 0; dy >= -(height - 2); dy--) {
    const r = dy === 0 ? 0 : dy === -1 || dy === -3 ? 1 : 2;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx === 0 && dz === 0 && dy < 0) continue;
        if (Math.abs(dx) + Math.abs(dz) > r + (dy <= -4 ? 1 : 0)) continue;
        leaves.add(x + dx, top + dy, z + dz);
      }
    }
  }
  leaves.add(x, top + 1, z);
}
