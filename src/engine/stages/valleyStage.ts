import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mulberry32 } from '../../data/timeline';
import { createGodRayMaterial, createSquareSun, type GodRayMaterial } from '../skyAndRays';
import type { BlockTexturePack } from '../textures';
import {
  createBlockPalette,
  createMinecraftCloudClusters,
  createMinecraftLantern,
  createMinecraftSheep,
  createMinecraftTorch,
  createSteppedMountainSkyline,
  CrossSpriteBucket,
  VoxelWorld,
} from './voxelHelpers';

export const HERO_CLIFF_POS = new THREE.Vector3(0, 9.5, 2.0); // Top surface of grass block at (0, 9, 2)

export interface ValleyStage {
  group: THREE.Group;
  update: (t: number) => void;
}

/** Deterministic valley heightfield with central winding river, twin mountain ridges, and hero overlook */
export function getValleyHeight(x: number, z: number): number {
  const riverX = Math.sin(z * 0.085) * 4.5 + Math.cos(z * 0.035) * 1.5;
  const distRiver = Math.abs(x - riverX);

  const wall = Math.pow(Math.max(0, (distRiver - 4.0) / 14.5), 1.85) * 18.0;
  const peakL = 17.5 * Math.exp(-((x + 17) ** 2 + (z + 28) ** 2) / 120);
  const peakR = 16.0 * Math.exp(-((x - 19) ** 2 + (z + 26) ** 2) / 125);
  const saddleDip = -4.0 * Math.exp(-((x + 1) ** 2) / 55) * (z < -6 ? 1 : 0);

  const hills =
    Math.sin(x * 0.14) * Math.cos(z * 0.13) * 1.8 +
    Math.sin(x * 0.29 + z * 0.21) * 0.85;

  let h = 2.0 + wall + peakL + peakR + saddleDip + hills;

  if (distRiver < 4.2) {
    const t = distRiver / 4.2;
    h = 0.6 + t * t * (h - 0.6);
  }

  const dx = x - 0;
  const dz = z - 2;
  const cliffDist = Math.sqrt((dx / 3.1) ** 2 + (dz / 3.4) ** 2);
  if (cliffDist < 1.0) {
    return 9;
  } else if (cliffDist < 1.55) {
    const blend = (cliffDist - 1.0) / 0.55;
    h = Math.max(h, 9 - blend * 7.5);
  }

  const spineDist = Math.sqrt(((x + 4.8) / 3.5) ** 2 + ((z - 0.5) / 3.0) ** 2);
  if (spineDist < 1.0) {
    h = Math.max(h, 7.2);
  }

  const corrDist = Math.sqrt(((x - 5) / 9) ** 2 + ((z - 22) / 14) ** 2);
  if (corrDist < 1.0) {
    h = Math.min(h, 4.5 + corrDist * 3.0);
  }

  return Math.round(Math.max(0, Math.min(28, h)));
}

export function createValleyStage(textures: BlockTexturePack): ValleyStage {
  const group = new THREE.Group();
  const palette = createBlockPalette(textures);
  const world = new VoxelWorld();

  const shortGrassB = new CrossSpriteBucket();
  const poppyB = new CrossSpriteBucket();
  const dandelionB = new CrossSpriteBucket();
  const orchidB = new CrossSpriteBucket();
  const caneB = new CrossSpriteBucket();
  const lilyPositions: Array<[number, number]> = [];

  const rand = mulberry32(202501);
  const xMin = -30;
  const xMax = 30;
  const zMin = -36;
  const zMax = 24;
  const w = xMax - xMin + 1;
  const d = zMax - zMin + 1;
  const heights = new Int16Array(w * d);
  const hAt = (x: number, z: number): number => {
    if (x < xMin || x > xMax || z < zMin || z > zMax) return 2;
    return heights[(x - xMin) * d + (z - zMin)];
  };

  for (let x = xMin; x <= xMax; x++) {
    for (let z = zMin; z <= zMax; z++) {
      heights[(x - xMin) * d + (z - zMin)] = getValleyHeight(x, z);
    }
  }

  // Reserve a flat terrace for a cozy Minecraft Oak & Cobblestone Watchtower Cabin at (11..15, -14..-10)
  const cabinX = 12;
  const cabinZ = -12;
  const cabinBaseY = 7;

  for (let x = xMin; x <= xMax; x++) {
    for (let z = zMin; z <= zMax; z++) {
      const h = hAt(x, z);
      const minNb = Math.min(hAt(x - 1, z), hAt(x + 1, z), hAt(x, z - 1), hAt(x, z + 1));
      const startY = Math.max(0, minNb - 1);
      const riverX = Math.sin(z * 0.085) * 4.5 + Math.cos(z * 0.035) * 1.5;
      const distRiver = Math.abs(x - riverX);
      const steep = h - minNb >= 3;

      for (let y = startY; y <= h; y++) {
        if (y === h) {
          if (h >= 16) world.set(x, y, z, 'snow');
          else if (h === 15) world.set(x, y, z, 'snow_grass');
          else if (h >= 12 || (steep && h >= 10)) world.set(x, y, z, rand() < 0.16 ? 'cobble' : 'stone');
          else if (h <= 2) world.set(x, y, z, rand() < 0.72 ? 'sand' : 'gravel');
          else if (h === 3 && distRiver < 5.6 && rand() < 0.72) world.set(x, y, z, 'sand');
          else world.set(x, y, z, 'grass');
        } else if (y >= 16 && h >= 17 && h - y <= 3) {
          world.set(x, y, z, 'snow');
        } else if (h - y <= 2 && h < 14) {
          world.set(x, y, z, h <= 3 ? 'sand' : 'dirt');
        } else {
          world.set(x, y, z, rand() < 0.06 ? 'cobble' : 'stone');
        }
      }

      // Authentic X-crossed Minecraft flora on lush grass
      const distHero = Math.hypot(x - 0, z - 2);
      const nearCabin = Math.abs(x - cabinX) <= 3 && Math.abs(z - cabinZ) <= 3;
      const onGrass = h >= 4 && h <= 14 && !steep && !nearCabin;

      if (onGrass && distHero > 1.15 && z < 16) {
        const roll = rand();
        const topY = h + 0.5;
        if (roll < 0.14) shortGrassB.add(x + (rand() - 0.5) * 0.25, topY, z + (rand() - 0.5) * 0.25, 0.85, 0.78);
        else if (roll < 0.185) poppyB.add(x + (rand() - 0.5) * 0.2, topY, z + (rand() - 0.5) * 0.2, 0.78, 0.78);
        else if (roll < 0.225) dandelionB.add(x + (rand() - 0.5) * 0.2, topY, z + (rand() - 0.5) * 0.2, 0.76, 0.76);
        else if (roll < 0.245) orchidB.add(x + (rand() - 0.5) * 0.2, topY, z + (rand() - 0.5) * 0.2, 0.78, 0.78);
      }

      // Sugar cane along sunny sandy riverbanks
      if (h === 3 && distRiver >= 3.2 && distRiver <= 5.4 && z < 10 && z > -28 && rand() < 0.085) {
        const stalks = 2 + (rand() > 0.55 ? 1 : 0);
        for (let s = 0; s < stalks; s++) {
          caneB.add(x, h + 0.5 + s * 0.96, z, 0.9, 1.0);
        }
      }

      // Lily pads floating gently on river surface
      if (h <= 2 && distRiver < 2.2 && z < 12 && z > -24 && rand() < 0.05) {
        lilyPositions.push([x, z]);
      }

      // Frame the hero cliff rim with 3 iconic Minecraft flowers
      if (distHero > 1.5 && distHero < 2.9 && h === 9 && rand() < 0.45) {
        (rand() > 0.5 ? poppyB : dandelionB).add(x, 9.5, z, 0.72, 0.72);
      }
    }
  }

  // Cozy Minecraft Oak & Cobblestone Watchtower Cabin across the river (instant Minecraft recognition!)
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      const wx = cabinX + dx;
      const wz = cabinZ + dz;
      const groundH = hAt(wx, wz);
      for (let y = Math.min(groundH, cabinBaseY - 3); y <= cabinBaseY; y++) {
        world.set(wx, y, wz, 'cobble');
      }
      const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
      const isWall = Math.abs(dx) === 2 || Math.abs(dz) === 2;
      for (let dy = 1; dy <= 3; dy++) {
        if (isCorner) world.set(wx, cabinBaseY + dy, wz, 'oak_log');
        else if (isWall) {
          // Leave cozy window openings on front (-X / +Z) wall at dy = 2
          if (dy === 2 && (dx === 0 || dz === 0)) continue;
          world.set(wx, cabinBaseY + dy, wz, dy === 1 ? 'cobble' : 'oak_planks');
        }
      }
    }
  }
  // Pitched spruce/oak stepped Minecraft roof
  for (let tier = 0; tier <= 2; tier++) {
    const r = 3 - tier;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        world.set(cabinX + dx, cabinBaseY + 4 + tier, cabinZ + dz, tier === 2 ? 'spruce_log' : 'oak_planks');
      }
    }
  }
  // Warm glowing window interior block inside cabin
  const cabinGlow = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 1.3, 3.1),
    new THREE.MeshBasicMaterial({ color: '#fde047' }),
  );
  cabinGlow.position.set(cabinX, cabinBaseY + 2, cabinZ);
  group.add(cabinGlow);
  const cabinLantern = createMinecraftLantern(textures, 0.7, false);
  cabinLantern.position.set(cabinX - 3, cabinBaseY + 3.4, cabinZ);
  group.add(cabinLantern);

  // Authentic Minecraft Oak-Plank Arched Bridge spanning the river at z = -9
  for (let bx = -5; bx <= 5; bx++) {
    const arch = Math.abs(bx) <= 1 ? 5 : Math.abs(bx) <= 3 ? 4 : 3;
    for (let bz = -10; bz <= -9; bz++) {
      world.set(bx, arch, bz, 'oak_planks');
    }
    if (Math.abs(bx) === 3 || Math.abs(bx) === 1) {
      for (let py = 1; py < arch; py++) {
        world.set(bx, py, -10, 'oak_log');
        world.set(bx, py, -9, 'oak_log');
      }
      world.set(bx, arch + 1, -10, 'oak_log');
    }
  }
  const bridgeTorchL = createMinecraftTorch(textures);
  bridgeTorchL.position.set(-1, 6.5, -10);
  const bridgeTorchR = createMinecraftTorch(textures);
  bridgeTorchR.position.set(1, 6.5, -10);
  group.add(bridgeTorchL, bridgeTorchR);

  // Subtle hero cliff-side torch behind-left (warm survival touch!)
  const cliffTorch = createMinecraftTorch(textures);
  cliffTorch.position.set(-2.3, 9.5, 1.4);
  group.add(cliffTorch);

  // Scatter authentic alpha-cutout Oak, Birch, and Spruce trees (clear sunrise saddle & camera corridor!)
  const treeCoords: Array<[number, number, 'oak' | 'birch' | 'spruce']> = [
    [-11, -3, 'oak'], [-14, -9, 'spruce'], [-9, -15, 'birch'], [-18, -14, 'spruce'],
    [-21, -21, 'spruce'], [-13, -22, 'oak'], [-16, 4, 'oak'], [-12, 8, 'birch'],
    [-20, 2, 'spruce'], [-8, 12, 'oak'],
    [10, -2, 'oak'], [16, -6, 'spruce'], [18, -18, 'spruce'],
    [14, -23, 'oak'], [22, -11, 'spruce'], [13, 6, 'birch'], [17, 10, 'oak'],
    [22, 4, 'spruce'], [9, 14, 'oak'], [-24, -6, 'spruce'], [25, -4, 'spruce'],
    [-7, -26, 'oak'], [8, -28, 'spruce'], [-15, -31, 'spruce'], [15, -31, 'spruce'],
    [-6, 1, 'oak'],
  ];
  treeCoords.forEach(([tx, tz, kind], i) => {
    const h = hAt(tx, tz);
    if (h < 4 || h > 16) return;
    if (kind === 'spruce') world.addSpruceTree(tx, h + 1, tz, 6 + (i % 3));
    else world.addOakTree(tx, h + 1, tz, 500 + i * 17, kind === 'birch');
  });

  // Build face-culled Smooth-Lighting AO terrain mesh!
  group.add(world.build(palette, true, true));

  // Add X-crossed alpha-cutout flora meshes
  const floraMat = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.92 });
  const sgM = shortGrassB.build(floraMat(textures.shortGrass));
  const ppM = poppyB.build(floraMat(textures.poppy));
  const dnM = dandelionB.build(floraMat(textures.dandelion));
  const boM = orchidB.build(floraMat(textures.blueOrchid));
  const scM = caneB.build(floraMat(textures.sugarCane));
  for (const m of [sgM, ppM, dnM, boM, scM]) if (m) group.add(m);

  // Lily pads on river
  if (lilyPositions.length > 0) {
    const lpGeo = new THREE.PlaneGeometry(0.82, 0.82);
    lpGeo.rotateX(-Math.PI / 2);
    const lpMat = new THREE.MeshStandardMaterial({ map: textures.lilyPad, alphaTest: 0.45, roughness: 0.85 });
    const lpInst = new THREE.InstancedMesh(lpGeo, lpMat, lilyPositions.length);
    const dummy = new THREE.Object3D();
    lilyPositions.forEach(([lx, lz], i) => {
      dummy.position.set(lx, 2.72, lz);
      dummy.rotation.y = (i % 4) * (Math.PI / 2);
      dummy.updateMatrix();
      lpInst.setMatrixAt(i, dummy.matrix);
    });
    lpInst.instanceMatrix.needsUpdate = true;
    group.add(lpInst);
  }

  // 2 cute blocky Minecraft Sheep grazing on sunlit meadow!
  const sheep1 = createMinecraftSheep(textures);
  const sh1Y = hAt(-8, -6);
  sheep1.position.set(-8, sh1Y + 0.5, -6);
  sheep1.rotation.y = 0.85;
  const sheep2 = createMinecraftSheep(textures);
  const sh2Y = hAt(7, -14);
  sheep2.position.set(7, sh2Y + 0.5, -14);
  sheep2.rotation.y = -1.1;
  group.add(sheep1, sheep2);

  // Real planar mirror-reflective Mine-imator river beneath shimmering translucent pixel water!
  const riverMirror = new Reflector(new THREE.PlaneGeometry(24, 68), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 288,
    color: 0x8cc9e8,
  });
  riverMirror.rotation.x = -Math.PI / 2;
  riverMirror.position.set(0.5, 2.66, -6);
  group.add(riverMirror);

  const riverTex = textures.water.clone();
  riverTex.needsUpdate = true;
  riverTex.repeat.set(16, 26);
  const riverMat = new THREE.MeshStandardMaterial({
    map: riverTex,
    color: '#2eb5e5',
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(24, 68), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0.5, 2.69, -6);
  river.receiveShadow = true;
  group.add(river);

  // Sparkling waterfall tumbling down left canyon cliff + splash foam blocks
  const fallTex = textures.water.clone();
  fallTex.needsUpdate = true;
  fallTex.repeat.set(1.5, 7);
  const fallMat = new THREE.MeshStandardMaterial({
    map: fallTex,
    color: '#6ee0ff',
    roughness: 0.2,
    transparent: true,
    opacity: 0.84,
    emissive: new THREE.Color('#2ca8d6'),
    emissiveIntensity: 0.22,
  });
  const waterfall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 14.5, 1.0), fallMat);
  waterfall.position.set(-14.5, 9.5, -24.5);
  group.add(waterfall);

  const foamBlocks: THREE.Mesh[] = [];
  const foamGeo = new THREE.BoxGeometry(0.65, 0.45, 0.65);
  const foamMat = new THREE.MeshBasicMaterial({ color: '#e0f7ff', transparent: true, opacity: 0.82 });
  for (let i = 0; i < 8; i++) {
    const fm = new THREE.Mesh(foamGeo, foamMat);
    fm.position.set(-14.5 + (i - 3.5) * 0.42, 2.85, -23.8 + (i % 3) * 0.35);
    group.add(fm);
    foamBlocks.push(fm);
  }

  // Real terraced snow-capped blocky Minecraft mountain skyline (airy atmospheric blue-slate & crisp snow!)
  const mountains = createSteppedMountainSkyline(
    701,
    [
      { cx: -52, cz: -70, baseY: 0, peakH: 46, rx: 30, rz: 20 },
      { cx: -22, cz: -84, baseY: 0, peakH: 38, rx: 22, rz: 16 },
      { cx: 24, cz: -80, baseY: 0, peakH: 44, rx: 24, rz: 18 },
      { cx: 56, cz: -66, baseY: 0, peakH: 48, rx: 28, rz: 20 },
    ],
    { low: '#627999', mid: '#8da3bf', snow: '#ffffff' },
    3.6,
    true,
  );
  group.add(mountains.group);

  // Crisp bright pure-white multi-rectangle Mine-imator cloud clusters drifting across the sunrise sky!
  const clouds = createMinecraftCloudClusters(808, 30, 120, -78, 12, 16, '#fffdf7', 0.94);
  group.add(clouds.group);

  // Iconic crisp square Minecraft sun floating cleanly above the mountain saddle
  const sun = createSquareSun(10.8, textures.glowSprite);
  sun.position.set(-10, 26.5, -92);
  group.add(sun);

  // Soft radiant golden Mine-imator volumetric sunrise god-rays
  const rayMats: GodRayMaterial[] = [];
  const raySpecs: Array<[number, number, number, number, number, number]> = [
    [-16, 17, -42, 12, 48, -0.34],
    [-4, 18, -46, 15, 52, -0.14],
    [10, 17, -42, 13, 48, 0.22],
    [21, 15, -38, 11, 44, 0.42],
    [-25, 14, -34, 10, 40, -0.52],
  ];
  for (const [rx, ry, rz, rw, rh, rotZ] of raySpecs) {
    const gm = createGodRayMaterial('#ffe0a3', 0.11);
    rayMats.push(gm);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), gm.mat);
    plane.position.set(rx, ry, rz);
    plane.rotation.z = rotZ;
    group.add(plane);
  }

  // Crisp golden floating morning pollen/dust motes
  const moteCount = 90;
  const moteBase = new Float32Array(moteCount * 3);
  const motePos = new Float32Array(moteCount * 3);
  const rM = mulberry32(991);
  for (let i = 0; i < moteCount; i++) {
    moteBase[i * 3] = (rM() - 0.5) * 30;
    moteBase[i * 3 + 1] = 4.5 + rM() * 14;
    moteBase[i * 3 + 2] = -20 + rM() * 34;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#ffe8a8',
    map: textures.particleSpark,
    alphaTest: 0.3,
    size: 0.32,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  return {
    group,
    update: (t) => {
      riverTex.offset.set(0, -t * 0.22);
      fallTex.offset.set(0, t * 1.45);
      clouds.group.position.x = t * 0.52;
      sheep1.position.y = sh1Y + 0.5 + Math.abs(Math.sin(t * 2.1)) * 0.06;
      sheep2.position.y = sh2Y + 0.5 + Math.abs(Math.sin(t * 1.8 + 1.4)) * 0.06;
      foamBlocks.forEach((fm, i) => {
        fm.position.y = 2.75 + Math.abs(Math.sin(t * 6.5 + i * 1.1)) * 0.45;
        fm.scale.setScalar(0.75 + Math.sin(t * 5.2 + i) * 0.25);
      });
      for (const gm of rayMats) gm.uniforms.uTime.value = t;
      for (let i = 0; i < moteCount; i++) {
        motePos[i * 3] = moteBase[i * 3] + Math.sin(t * 0.7 + i) * 0.55;
        motePos[i * 3 + 1] = moteBase[i * 3 + 1] + Math.cos(t * 0.9 + i * 1.3) * 0.38;
        motePos[i * 3 + 2] = moteBase[i * 3 + 2];
      }
      moteGeo.attributes.position.needsUpdate = true;
    },
  };
}
