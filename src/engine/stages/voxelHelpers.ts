import * as THREE from 'three';
import { mulberry32 } from '../../data/timeline';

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

