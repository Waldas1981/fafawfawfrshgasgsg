import * as THREE from 'three';

const _dummy = new THREE.Object3D();

export class VoxelBucket {
  private positions: number[] = [];
  private scales: number[] = [];

  public add(x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): void {
    this.positions.push(x, y, z);
    this.scales.push(sx, sy, sz);
  }

  public get count(): number {
    return this.positions.length / 3;
  }

  public build(
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    castShadow = true,
    receiveShadow = true,
  ): THREE.InstancedMesh | null {
    const n = this.count;
    if (n === 0) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      _dummy.position.set(this.positions[i * 3], this.positions[i * 3 + 1], this.positions[i * 3 + 2]);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(this.scales[i * 3], this.scales[i * 3 + 1], this.scales[i * 3 + 2]);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }
}

export function createGrassBlockMaterials(
  grassTop: THREE.Texture,
  grassSide: THREE.Texture,
  dirt: THREE.Texture,
): THREE.MeshStandardMaterial[] {
  const top = new THREE.MeshStandardMaterial({ map: grassTop, roughness: 0.92, metalness: 0.0 });
  const side = new THREE.MeshStandardMaterial({ map: grassSide, roughness: 0.92, metalness: 0.0 });
  const bot = new THREE.MeshStandardMaterial({ map: dirt, roughness: 0.95, metalness: 0.0 });
  return [side, side, top, bot, side, side];
}

export function createLogMaterials(
  sideTex: THREE.Texture,
  topTex: THREE.Texture,
): THREE.MeshStandardMaterial[] {
  const side = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.9 });
  const top = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.88 });
  return [side, side, top, top, side, side];
}

export function addOakTree(
  logBucket: VoxelBucket,
  leafBucket: VoxelBucket,
  x: number,
  baseY: number,
  z: number,
  height: number,
): void {
  for (let y = 0; y < height; y++) {
    logBucket.add(x, baseY + y, z);
  }
  const topY = baseY + height - 1;
  for (let dy = -1; dy <= 2; dy++) {
    const r = dy >= 1 ? (dy === 2 ? 1 : 1) : 2;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx === 0 && dz === 0 && dy <= 0) continue;
        if (Math.abs(dx) === r && Math.abs(dz) === r && (dy === 2 || dy === 0 || (dx + dz) % 2 === 0)) {
          continue;
        }
        leafBucket.add(x + dx, topY + dy, z + dz);
      }
    }
  }
}

export function addSpruceTree(
  logBucket: VoxelBucket,
  leafBucket: VoxelBucket,
  x: number,
  baseY: number,
  z: number,
  height: number,
): void {
  for (let y = 0; y < height; y++) {
    logBucket.add(x, baseY + y, z);
  }
  const layers = height - 2;
  for (let i = 0; i <= layers; i++) {
    const y = baseY + 2 + i;
    const r = i === layers ? 0 : i >= layers - 1 ? 1 : i % 2 === 0 ? 2 : 1;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx === 0 && dz === 0 && y < baseY + height) continue;
        if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        if (r === 1 && i === layers - 1 && Math.abs(dx) === 1 && Math.abs(dz) === 1) continue;
        leafBucket.add(x + dx, y, z + dz);
      }
    }
  }
  leafBucket.add(x, baseY + height, z);
}
