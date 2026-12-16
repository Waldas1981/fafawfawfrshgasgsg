import * as THREE from 'three';
import { mulberry32 } from '../../data/timeline';
import { createGodRayMaterial, createSquareSun, type GodRayMaterial } from '../skyAndRays';
import type { BlockTexturePack } from '../textures';
import {
  addOakTree,
  addSpruceTree,
  createGrassBlockMaterials,
  createLogMaterials,
  VoxelBucket,
} from './voxelHelpers';

export const HERO_CLIFF_POS = new THREE.Vector3(0, 9.5, 2.0); // Top surface of grass block at (0, 9, 2)

export interface ValleyStage {
  group: THREE.Group;
  update: (t: number) => void;
}

/** Deterministic valley heightfield with central winding river, twin mountain ridges, and hero overlook */
export function getValleyHeight(x: number, z: number): number {
  // Winding river centerline
  const riverX = Math.sin(z * 0.085) * 4.5 + Math.cos(z * 0.035) * 1.5;
  const distRiver = Math.abs(x - riverX);

  // Broad U-shaped valley walls rising toward dramatic flanking mountain ridges
  const wall = Math.pow(Math.max(0, (distRiver - 4.0) / 14.5), 1.85) * 18.0;
  // Twin iconic distant sunrise peaks framing the sun near (-18, -32) and (+19, -30)
  const peakL = 17.5 * Math.exp(-((x + 17) ** 2 + (z + 28) ** 2) / 120);
  const peakR = 16.0 * Math.exp(-((x - 19) ** 2 + (z + 26) ** 2) / 125);
  // Keep a clear dramatic sunrise saddle directly behind the cliff at x ≈ -2, z < -10
  const saddleDip = -4.0 * Math.exp(-((x + 1) ** 2) / 55) * (z < -6 ? 1 : 0);

  // Rolling hills noise
  const hills =
    Math.sin(x * 0.14) * Math.cos(z * 0.13) * 1.8 +
    Math.sin(x * 0.29 + z * 0.21) * 0.85;

  let h = 2.0 + wall + peakL + peakR + saddleDip + hills;

  // Carve winding river bed (water surface at y = 2.65)
  if (distRiver < 4.2) {
    const t = distRiver / 4.2;
    h = 0.6 + t * t * (h - 0.6);
  }

  // Dramatic Hero Cliff Overlook promontory at (0, 9, 2), sharply plunging in front (+Z) and sides
  const dx = x - 0;
  const dz = z - 2;
  const cliffDist = Math.sqrt((dx / 3.1) ** 2 + (dz / 3.4) ** 2);
  if (cliffDist < 1.0) {
    return 9;
  } else if (cliffDist < 1.55) {
    const blend = (cliffDist - 1.0) / 0.55;
    h = Math.max(h, 9 - blend * 7.5);
  }

  // Narrow stone/grass spine behind cliff going slightly left so it feels anchored, NOT blocking sunrise!
  const spineDist = Math.sqrt(((x + 4.8) / 3.5) ** 2 + ((z - 0.5) / 3.0) ** 2);
  if (spineDist < 1.0) {
    h = Math.max(h, 7.2);
  }

  // Keep camera flight corridor at z = 12..34, x = 0..10 gently low & open so drone view is unobstructed
  const corrDist = Math.sqrt(((x - 5) / 9) ** 2 + ((z - 22) / 14) ** 2);
  if (corrDist < 1.0) {
    h = Math.min(h, 4.5 + corrDist * 3.0);
  }

  return Math.round(Math.max(0, Math.min(28, h)));
}

export function createValleyStage(textures: BlockTexturePack): ValleyStage {
  const group = new THREE.Group();
  const unitGeo = new THREE.BoxGeometry(1, 1, 1);

  const grassB = new VoxelBucket();
  const dirtB = new VoxelBucket();
  const stoneB = new VoxelBucket();
  const oakLogB = new VoxelBucket();
  const birchLogB = new VoxelBucket();
  const oakLeafB = new VoxelBucket();
  const spruceLeafB = new VoxelBucket();
  const flowerRedB = new VoxelBucket();
  const flowerYellowB = new VoxelBucket();

  const minX = -32;
  const maxX = 32;
  const minZ = -36;
  const maxZ = 34;
  const sizeX = maxX - minX + 1;
  const sizeZ = maxZ - minZ + 1;
  const heights = new Int16Array(sizeX * sizeZ);

  const idx = (x: number, z: number) => (z - minZ) * sizeX + (x - minX);
  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      heights[idx(x, z)] = getValleyHeight(x, z);
    }
  }

  const rand = mulberry32(2026);
  const waterY = 2;

  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      const h = heights[idx(x, z)];
      const hN = z > minZ ? heights[idx(x, z - 1)] : h;
      const hS = z < maxZ ? heights[idx(x, z + 1)] : h;
      const hW = x > minX ? heights[idx(x - 1, z)] : h;
      const hE = x < maxX ? heights[idx(x + 1, z)] : h;
      const minNeighbor = Math.min(hN, hS, hW, hE);
      const startY = Math.max(0, minNeighbor === h ? h : Math.min(h - 1, minNeighbor));

      for (let y = startY; y <= h; y++) {
        if (y === h) {
          if (h >= 15) {
            stoneB.add(x, y, z);
          } else if (h <= waterY) {
            dirtB.add(x, y, z);
          } else {
            grassB.add(x, y, z);
          }
        } else if (y >= h - 2 && h < 15) {
          dirtB.add(x, y, z);
        } else {
          stoneB.add(x, y, z);
        }
      }

      // Flowers on sunny grass away from hero cliff center
      const dCliff = Math.hypot(x, z - 2);
      if (h > waterY && h < 12 && dCliff > 2.2 && rand() < 0.045) {
        if (rand() < 0.55) {
          flowerYellowB.add(x, h + 0.68, z, 0.22, 0.36, 0.22);
        } else {
          flowerRedB.add(x, h + 0.68, z, 0.22, 0.36, 0.22);
        }
      }
    }
  }

  // Hand-curated + seeded trees placed safely outside the cliff & camera sweep path
  const treeCoords: [number, number, 'oak' | 'birch' | 'spruce'][] = [
    [-9, 10, 'oak'], [-12, 4, 'oak'], [-8, -6, 'birch'], [-13, -10, 'oak'],
    [11, 14, 'oak'], [14, 7, 'birch'], [10, -4, 'oak'], [13, -11, 'oak'],
    [-16, 15, 'spruce'], [-19, 6, 'spruce'], [-18, -3, 'spruce'], [-21, -14, 'spruce'],
    [-15, -20, 'spruce'], [18, 12, 'spruce'], [20, 2, 'spruce'], [17, -7, 'spruce'],
    [22, -14, 'spruce'], [15, -19, 'spruce'], [-6, 18, 'birch'], [12, 22, 'oak'],
    [-11, 23, 'oak'], [-14, 19, 'birch'], [16, 20, 'spruce'], [-9, -15, 'oak'],
    [9, -16, 'birch'], [-24, -4, 'spruce'], [24, -4, 'spruce'], [-23, 12, 'spruce'],
    [24, 10, 'spruce'], [-10, -24, 'spruce'], [11, -24, 'spruce'], [8, 10, 'birch'],
  ];

  for (const [tx, tz, kind] of treeCoords) {
    if (tx < minX + 2 || tx > maxX - 2 || tz < minZ + 2 || tz > maxZ - 2) continue;
    const h = heights[idx(tx, tz)];
    if (h <= waterY || h >= 14) continue;
    if (kind === 'spruce') {
      addSpruceTree(oakLogB, spruceLeafB, tx, h + 1, tz, 6 + Math.floor(rand() * 3));
    } else if (kind === 'birch') {
      addOakTree(birchLogB, oakLeafB, tx, h + 1, tz, 5 + Math.floor(rand() * 2));
    } else {
      addOakTree(oakLogB, oakLeafB, tx, h + 1, tz, 4 + Math.floor(rand() * 2));
    }
  }

  const grassMats = createGrassBlockMaterials(textures.grassTop, textures.grassSide, textures.dirt);
  const dirtMat = new THREE.MeshStandardMaterial({ map: textures.dirt, roughness: 0.94 });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.03,
    roughness: 0.88,
  });
  const oakLogMats = createLogMaterials(textures.oakLogSide, textures.oakLogTop);
  const birchLogMats = createLogMaterials(textures.birchLogSide, textures.oakLogTop);
  const oakLeafMat = new THREE.MeshStandardMaterial({ map: textures.oakLeaves, roughness: 0.85 });
  const spruceLeafMat = new THREE.MeshStandardMaterial({ map: textures.spruceLeaves, roughness: 0.88 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.7 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.7 });

  const meshes = [
    grassB.build(unitGeo, grassMats, true, true),
    dirtB.build(unitGeo, dirtMat, true, true),
    stoneB.build(unitGeo, stoneMat, true, true),
    oakLogB.build(unitGeo, oakLogMats, true, true),
    birchLogB.build(unitGeo, birchLogMats, true, true),
    oakLeafB.build(unitGeo, oakLeafMat, true, true),
    spruceLeafB.build(unitGeo, spruceLeafMat, true, true),
    flowerRedB.build(unitGeo, redMat, false, false),
    flowerYellowB.build(unitGeo, yellowMat, false, false),
  ];
  for (const m of meshes) if (m) group.add(m);

  // Shimmering winding valley river surface
  const waterTex = textures.water.clone();
  waterTex.repeat.set(16, 20);
  waterTex.needsUpdate = true;
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: '#34b8e0',
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.84,
    emissive: '#0e4c66',
    emissiveIntensity: 0.25,
  });
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(58, 72), waterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.set(0, 2.72, -1);
  waterPlane.receiveShadow = true;
  group.add(waterPlane);

  // Distant left-cliff waterfall pouring down into the valley
  const wfTex = textures.water.clone();
  wfTex.repeat.set(2, 10);
  wfTex.needsUpdate = true;
  const wfMat = new THREE.MeshStandardMaterial({
    map: wfTex,
    color: '#7ee6ff',
    emissive: '#38bdf8',
    emissiveIntensity: 0.32,
    roughness: 0.2,
    transparent: true,
    opacity: 0.82,
  });
  const waterfall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 13.5, 0.9), wfMat);
  waterfall.position.set(-13.8, 9.2, -20.5);
  waterfall.rotation.y = 0.25;
  group.add(waterfall);

  // Distant low-poly horizon mountain backdrop ring so fog feels vast
  const farMat = new THREE.MeshStandardMaterial({ color: '#586882', roughness: 0.95 });
  const farPeaks: [number, number, number, number, number][] = [
    [-42, 14, -52, 22, 30],
    [40, 15, -50, 24, 32],
    [-22, 11, -58, 18, 22],
    [24, 12, -56, 20, 24],
    [0, 6, -68, 28, 14],
  ];
  for (const [fx, fy, fz, fw, fh] of farPeaks) {
    const pm = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fw * 0.7), farMat);
    pm.position.set(fx, fy, fz);
    group.add(pm);
  }

  // Iconic square sunrise Minecraft sun
  const sun = createSquareSun(10.5, textures.glowSprite);
  sun.position.set(-10.5, 22.0, -82);
  sun.lookAt(0, 10, 0);
  group.add(sun);

  // Warm volumetric sunrise god-ray shafts streaming through the mountain saddle
  const rays: GodRayMaterial[] = [];
  const raySpecs: [number, number, number, number, number, number][] = [
    [-9, 15, -24, 10, 44, 0.11],
    [-2, 16, -28, 12, 48, 0.08],
    [6, 14, -22, 9, 40, 0.1],
    [-2.5, 13.0, -7, 5.5, 20, 0.06],
  ];
  for (const [rx, ry, rz, rw, rh, op] of raySpecs) {
    const gr = createGodRayMaterial('#ffd185', op);
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), gr.mat);
    rm.position.set(rx, ry, rz);
    rm.rotation.set(0.55, 0.12, -0.28);
    group.add(rm);
    rays.push(gr);
  }

  // Drifting blocky sunrise clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffe6c7',
    emissive: '#e89d58',
    emissiveIntensity: 0.12,
    roughness: 0.94,
    transparent: true,
    opacity: 0.88,
  });
  const cloudSpecs: { x: number; y: number; z: number; w: number; d: number; speed: number }[] = [
    { x: -18, y: 29, z: -22, w: 14, d: 6, speed: 0.7 },
    { x: 14, y: 31, z: -18, w: 16, d: 7, speed: 0.55 },
    { x: -2, y: 34, z: -38, w: 20, d: 8, speed: 0.45 },
    { x: -24, y: 27, z: 6, w: 12, d: 6, speed: 0.8 },
    { x: 20, y: 28, z: 8, w: 13, d: 5, speed: 0.65 },
  ];
  const clouds = cloudSpecs.map((cs) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(cs.w, 1.8, cs.d), cloudMat);
    m.position.set(cs.x, cs.y, cs.z);
    group.add(m);
    return { mesh: m, spec: cs };
  });

  // Floating golden sunrise pollen motes
  const moteCount = 140;
  const moteBase = new Float32Array(moteCount * 3);
  const motePos = new Float32Array(moteCount * 3);
  const mRand = mulberry32(901);
  for (let i = 0; i < moteCount; i++) {
    moteBase[i * 3 + 0] = (mRand() - 0.5) * 26;
    moteBase[i * 3 + 1] = 4 + mRand() * 14;
    moteBase[i * 3 + 2] = -12 + mRand() * 38;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: textures.glowSprite,
    color: '#ffe39c',
    size: 0.34,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);

  return {
    group,
    update: (t: number) => {
      waterTex.offset.y = -t * 0.22;
      waterTex.offset.x = Math.sin(t * 0.6) * 0.08;
      wfTex.offset.y = t * 1.45;
      // Subtle sun climb during Shots 1–2
      sun.position.y = 20.5 + t * 0.55;
      for (const r of rays) r.uniforms.uTime.value = t;
      for (const c of clouds) {
        c.mesh.position.x = c.spec.x + t * c.spec.speed;
      }
      const posAttr = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const bx = moteBase[i * 3];
        const by = moteBase[i * 3 + 1];
        const bz = moteBase[i * 3 + 2];
        posAttr.setXYZ(
          i,
          bx + Math.sin(t * 0.9 + i * 1.3) * 0.55,
          by + Math.sin(t * 0.6 + i * 0.7) * 0.45 + t * 0.15,
          bz + Math.cos(t * 0.75 + i * 1.1) * 0.4,
        );
      }
      posAttr.needsUpdate = true;
    },
  };
}
