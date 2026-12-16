import * as THREE from 'three';
import { clamp, mulberry32 } from '../../data/timeline';
import { createGodRayMaterial, createSquareSun, type GodRayMaterial } from '../skyAndRays';
import type { BlockTexturePack } from '../textures';
import {
  createBlockPalette,
  createMinecraftCloudClusters,
  createMinecraftLantern,
  CrossSpriteBucket,
  VoxelWorld,
} from './voxelHelpers';

export interface IslandsStage {
  group: THREE.Group;
  update: (t: number) => void;
}

interface IslandSpec {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  depth: number;
  trees: number;
  waterfall?: boolean;
  emeraldRim?: boolean;
  lantern?: boolean;
  seed: number;
}

export function createIslandsStage(textures: BlockTexturePack): IslandsStage {
  const group = new THREE.Group();
  const palette = createBlockPalette(textures);
  const world = new VoxelWorld();

  const grassB = new CrossSpriteBucket();
  const poppyB = new CrossSpriteBucket();
  const vineB = new CrossSpriteBucket();
  const berryB = new CrossSpriteBucket();

  const specs: IslandSpec[] = [
    { x: 0, y: 17, z: 12, rx: 3.4, rz: 3.6, depth: 7, trees: 1, seed: 11 },
    { x: -10, y: 12, z: 1, rx: 4.8, rz: 4.5, depth: 11, trees: 2, waterfall: true, lantern: true, seed: 12 },
    { x: 10, y: 10, z: -2, rx: 4.5, rz: 4.8, depth: 10, trees: 2, waterfall: true, lantern: true, seed: 13 },
    { x: -8, y: 2, z: -11, rx: 3.8, rz: 4.0, depth: 9, trees: 1, emeraldRim: true, seed: 14 },
    { x: 9, y: -1, z: -12, rx: 4.2, rz: 3.8, depth: 9, trees: 1, emeraldRim: true, seed: 15 },
    { x: -20, y: 18, z: -16, rx: 5.5, rz: 5.0, depth: 12, trees: 2, seed: 16 },
    { x: 21, y: 16, z: -20, rx: 6.0, rz: 5.2, depth: 13, trees: 2, seed: 17 },
    { x: -2, y: 15, z: -30, rx: 5.2, rz: 4.5, depth: 10, trees: 2, seed: 18 },
    { x: 16, y: 5, z: -26, rx: 3.5, rz: 3.5, depth: 8, trees: 1, emeraldRim: true, seed: 19 },
  ];

  const fallTex = textures.water.clone();
  fallTex.needsUpdate = true;
  fallTex.repeat.set(1.2, 10);
  const fallMat = new THREE.MeshStandardMaterial({
    map: fallTex,
    color: '#6ee3ff',
    roughness: 0.2,
    transparent: true,
    opacity: 0.82,
    emissive: new THREE.Color('#1ea0cf'),
    emissiveIntensity: 0.25,
  });

  for (const sp of specs) {
    const rand = mulberry32(sp.seed * 97);
    const ixMax = Math.ceil(sp.rx);
    const izMax = Math.ceil(sp.rz);
    for (let dx = -ixMax; dx <= ixMax; dx++) {
      for (let dz = -izMax; dz <= izMax; dz++) {
        const d = Math.hypot(dx / sp.rx, dz / sp.rz);
        if (d > 1.02) continue;
        const wx = Math.round(sp.x + dx);
        const wz = Math.round(sp.z + dz);
        const colDepth = Math.max(1, Math.round(Math.pow(1 - d * d, 0.72) * sp.depth + (rand() - 0.5) * 2.2));
        for (let dy = 0; dy >= -colDepth; dy--) {
          const wy = sp.y + dy;
          if (dy === 0) world.set(wx, wy, wz, 'grass');
          else if (dy >= -2) world.set(wx, wy, wz, 'dirt');
          else if (sp.emeraldRim && rand() < 0.14) world.set(wx, wy, wz, 'emerald_ore');
          else world.set(wx, wy, wz, rand() < 0.2 ? 'mossy_cobble' : 'stone');
        }
        // Flora on island tops
        if (d < 0.82 && Math.hypot(wx, wz - 10.6) > 1.8) {
          const r = rand();
          if (r < 0.22) grassB.add(wx, sp.y + 0.5, wz, 0.85, 0.8);
          else if (r < 0.3) poppyB.add(wx, sp.y + 0.5, wz, 0.78, 0.78);
        }
        // Hanging vines & warm glow berries beneath island rim
        if (d > 0.72 && rand() < 0.26) {
          const vLen = 2 + Math.floor(rand() * 4);
          const isBerry = sp.emeraldRim || rand() < 0.28;
          for (let v = 1; v <= vLen; v++) {
            (isBerry ? berryB : vineB).add(wx, sp.y - colDepth - v - 0.5, wz, 0.85, 1.0);
          }
        }
      }
    }

    // Authentic alpha-cutout Oak trees on island tops (keep launch island front ledge clear!)
    for (let ti = 0; ti < sp.trees; ti++) {
      const tx = sp.x === 0 && sp.z === 12 ? -1 : Math.round(sp.x + (rand() - 0.5) * sp.rx * 0.9);
      const tz = sp.x === 0 && sp.z === 12 ? 14 : Math.round(sp.z + (rand() - 0.5) * sp.rz * 0.9);
      world.addOakTree(tx, sp.y + 1, tz, sp.seed * 100 + ti * 19, rand() > 0.75);
    }

    if (sp.waterfall) {
      const side = sp.x < 0 ? sp.rx - 0.6 : -sp.rx + 0.6;
      const wf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 26, 1.2), fallMat);
      wf.position.set(sp.x + side, sp.y - 12.5, sp.z);
      group.add(wf);
    }

    if (sp.lantern) {
      const side = sp.x < 0 ? sp.rx - 1.2 : -sp.rx + 1.2;
      const lan = createMinecraftLantern(textures, 2.2, false);
      lan.position.set(sp.x + side, sp.y - 3.6, sp.z + 1.5);
      group.add(lan);
    }
  }

  // Deep jagged VOXEL emerald ravine crater below (replaces harsh smooth CircleGeometry disc!)
  const rRav = mulberry32(4141);
  for (let x = -18; x <= 18; x++) {
    for (let z = -34; z <= 0; z++) {
      const d = Math.hypot(x / 13.5, (z + 18) / 13.5);
      if (d < 0.56 || d > 1.38) continue;
      const rimH = -26 + Math.round(Math.pow((d - 0.56) / 0.82, 1.3) * 10 + (rRav() - 0.5) * 2.5);
      for (let y = rimH - 2; y <= rimH; y++) {
        const blk =
          y === rimH && rRav() < 0.35
            ? 'mossy_cobble'
            : rRav() < 0.14
              ? 'emerald_ore'
              : 'deepslate';
        world.set(x, y, z, blk);
      }
      // Blocky glowing emerald fangs lining the chasm mouth
      if (d >= 0.56 && d < 0.72 && rRav() < 0.08) {
        const sh = 2 + Math.floor(rRav() * 3);
        for (let s = 1; s <= sh; s++) world.set(x, rimH + s, z, 'emerald_block');
      }
    }
  }

  group.add(world.build(palette, true, true));

  const floraMat = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.92 });
  const berryMat = new THREE.MeshStandardMaterial({
    map: textures.glowBerries,
    emissive: new THREE.Color('#fbbf24'),
    emissiveMap: textures.glowBerriesEmissive,
    emissiveIntensity: 1.4,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });
  for (const m of [
    grassB.build(floraMat(textures.shortGrass)),
    poppyB.build(floraMat(textures.poppy)),
    vineB.build(floraMat(textures.vine)),
    berryB.build(berryMat),
  ]) {
    if (m) group.add(m);
  }

  // Soft misty emerald cavern glow deep inside the voxel ravine (no sharp circular edge!)
  const abyssGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: '#18ff98',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  abyssGlow.position.set(0, -27, -18);
  abyssGlow.scale.set(28, 22, 1);
  group.add(abyssGlow);

  // Towering upward emerald god-rays pouring out of the chasm
  const rayMats: GodRayMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const gm = createGodRayMaterial('#28ffa4', 0.14);
    rayMats.push(gm);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 42), gm.mat);
    p.position.set(Math.cos(a) * 4.5, -10, -18 + Math.sin(a) * 4.5);
    p.rotation.y = a;
    p.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.12;
    group.add(p);
  }

  // Multi-rectangle authentic Minecraft cloud clusters around the outer rim (NEVER blocking the center dive shaft!)
  const clouds = createMinecraftCloudClusters(
    555, 4, 110, -58, 18, 16, '#fff7ed', 0.84,
    (cx, cz) => Math.abs(cx) < 17 && cz > -28 && cz < 18,
  );
  group.add(clouds.group);

  // Crisp square Minecraft sun high-right
  const sun = createSquareSun(10, textures.glowSprite);
  sun.position.set(22, 44, -85);
  group.add(sun);

  // Crisp blocky wind-speed streaks rushing upward past the diving hero
  const streakCount = 44;
  const streakGeo = new THREE.BoxGeometry(0.06, 2.2, 0.06);
  const streakMat = new THREE.MeshBasicMaterial({
    color: '#e6faff',
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakInst = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
  const streakBase: Array<[number, number, number]> = [];
  const rS = mulberry32(909);
  for (let i = 0; i < streakCount; i++) {
    const ang = rS() * Math.PI * 2;
    const rad = 2.8 + rS() * 6.5;
    streakBase.push([Math.cos(ang) * rad, rS() * 28, Math.sin(ang) * rad - 4]);
  }
  group.add(streakInst);
  const dummy = new THREE.Object3D();

  return {
    group,
    update: (t) => {
      fallTex.offset.set(0, t * 1.9);
      clouds.group.position.x = Math.sin(t * 0.18) * 2.5;
      const lt = clamp(t - 4.5, 0, 2.0);
      for (const gm of rayMats) gm.uniforms.uTime.value = t;
      for (let i = 0; i < streakCount; i++) {
        const [bx, by, bz] = streakBase[i];
        const y = ((by + lt * 34) % 34) - 18;
        dummy.position.set(bx, y, bz - lt * 6);
        dummy.scale.set(1, 0.6 + lt * 0.8, 1);
        dummy.updateMatrix();
        streakInst.setMatrixAt(i, dummy.matrix);
      }
      streakInst.instanceMatrix.needsUpdate = true;
    },
  };
}
