import * as THREE from 'three';
import { clamp, mulberry32 } from '../../data/timeline';
import { createGodRayMaterial, createSquareSun, type GodRayMaterial } from '../skyAndRays';
import type { BlockTexturePack } from '../textures';
import { addOakTree, createGrassBlockMaterials, createLogMaterials, VoxelBucket } from './voxelHelpers';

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
  seed: number;
}

export function createIslandsStage(textures: BlockTexturePack): IslandsStage {
  const group = new THREE.Group();
  const unitGeo = new THREE.BoxGeometry(1, 1, 1);

  const grassB = new VoxelBucket();
  const dirtB = new VoxelBucket();
  const stoneB = new VoxelBucket();
  const emeraldOreB = new VoxelBucket();
  const logB = new VoxelBucket();
  const leafB = new VoxelBucket();
  const vineB = new VoxelBucket();

  const specs: IslandSpec[] = [
    // Launch island spire at top-center
    { x: 0, y: 17, z: 12, rx: 3.4, rz: 3.6, depth: 7, trees: 1, seed: 11 },
    // Flanking foreground islands threading the dive corridor
    { x: -10.5, y: 12, z: 1, rx: 4.8, rz: 4.5, depth: 11, trees: 2, waterfall: true, seed: 12 },
    { x: 10.5, y: 10, z: -2, rx: 4.5, rz: 4.8, depth: 10, trees: 2, waterfall: true, seed: 13 },
    // Mid-dive emerald-tinged islands
    { x: -8.5, y: 2, z: -11, rx: 3.8, rz: 4.0, depth: 9, trees: 1, emeraldRim: true, seed: 14 },
    { x: 9.0, y: -1, z: -12, rx: 4.2, rz: 3.8, depth: 9, trees: 1, emeraldRim: true, seed: 15 },
    // Distant majestic backdrop islands
    { x: -20, y: 18, z: -16, rx: 5.5, rz: 5.0, depth: 12, trees: 2, seed: 16 },
    { x: 21, y: 16, z: -20, rx: 6.0, rz: 5.2, depth: 13, trees: 2, seed: 17 },
    { x: -2, y: 15, z: -30, rx: 5.2, rz: 4.5, depth: 10, trees: 2, seed: 18 },
    { x: 16, y: 5, z: -26, rx: 3.5, rz: 3.5, depth: 8, trees: 1, emeraldRim: true, seed: 19 },
  ];

  const wfTex = textures.water.clone();
  wfTex.repeat.set(1.5, 14);
  wfTex.needsUpdate = true;
  const wfMat = new THREE.MeshStandardMaterial({
    map: wfTex,
    color: '#78e6ff',
    emissive: '#22d3ee',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.78,
    roughness: 0.18,
  });

  for (const sp of specs) {
    const r = mulberry32(sp.seed * 97);
    const maxR = Math.ceil(Math.max(sp.rx, sp.rz));
    for (let dx = -maxR; dx <= maxR; dx++) {
      for (let dz = -maxR; dz <= maxR; dz++) {
        const nd = Math.sqrt((dx / sp.rx) ** 2 + (dz / sp.rz) ** 2);
        const jitter = (r() - 0.5) * 0.24;
        if (nd + jitter > 1.0) continue;

        const colDepth = Math.max(1, Math.round((1 - nd * nd) * sp.depth + (r() - 0.35) * 2.4));
        const topY = sp.y;
        grassB.add(sp.x + dx, topY, sp.z + dz);

        for (let k = 1; k <= colDepth; k++) {
          const y = topY - k;
          // Only keep exposed rim & underside tip for light instance count
          const isBottom = k === colDepth;
          const isRim = nd > 0.52 || k <= 2;
          if (!isBottom && !isRim) continue;
          if (k === 1) {
            dirtB.add(sp.x + dx, y, sp.z + dz);
          } else if (sp.emeraldRim && r() < 0.14) {
            emeraldOreB.add(sp.x + dx, y, sp.z + dz);
          } else {
            stoneB.add(sp.x + dx, y, sp.z + dz);
          }
        }

        // Hanging vines around outer edge
        if (nd > 0.72 && r() < 0.22) {
          const vLen = 2 + Math.floor(r() * 4);
          for (let v = 1; v <= vLen; v++) {
            vineB.add(sp.x + dx + (dx > 0 ? 0.55 : -0.55), topY - v, sp.z + dz, 0.12, 1, 0.9);
          }
        }
      }
    }

    // Add trees on top (back-left on launch island so hero dive path stays 100% open)
    for (let ti = 0; ti < sp.trees; ti++) {
      if (sp.seed === 11) {
        addOakTree(logB, leafB, sp.x - 2, sp.y + 1, sp.z + 2, 4);
      } else {
        const ang = ti * 2.4 + sp.seed;
        const dist = 1.5;
        const tx = Math.round(sp.x + Math.cos(ang) * dist);
        const tz = Math.round(sp.z + Math.sin(ang) * dist);
        addOakTree(logB, leafB, tx, sp.y + 1, tz, 4 + Math.floor(r() * 2));
      }
    }

    if (sp.waterfall) {
      const side = sp.x < 0 ? sp.rx * 0.78 : -sp.rx * 0.78;
      const wf = new THREE.Mesh(new THREE.BoxGeometry(1.7, 24, 1.1), wfMat);
      wf.position.set(sp.x + side, sp.y - 12, sp.z + 1.2);
      group.add(wf);
    }
  }

  // Colossal glowing emerald cavern mouth far below (y = -18, z = -19)
  const chasmGeo = new THREE.RingGeometry(0.1, 22, 32);
  const chasmMat = new THREE.MeshBasicMaterial({
    color: '#062019',
    side: THREE.DoubleSide,
  });
  const chasmFloor = new THREE.Mesh(chasmGeo, chasmMat);
  chasmFloor.rotation.x = -Math.PI / 2;
  chasmFloor.position.set(0, -24, -19);
  group.add(chasmFloor);

  // Dark craggy mossy chasm rim ring
  const rimBucket = new VoxelBucket();
  const rRand = mulberry32(512);
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const rad = 11.5 + rRand() * 5.5;
    const bx = Math.round(Math.cos(a) * rad);
    const bz = Math.round(-19 + Math.sin(a) * rad);
    const bh = 3 + Math.floor(rRand() * 5);
    for (let y = 0; y < bh; y++) {
      rimBucket.add(bx, -23 + y, bz, 2.2, 1.4, 2.2);
    }
  }
  const darkRim = rimBucket.build(
    unitGeo,
    new THREE.MeshStandardMaterial({ map: textures.deepslate, roughness: 0.92 }),
    false,
    true,
  );
  if (darkRim) group.add(darkRim);

  // Luminous emerald beacon glow sprite inside cavern chasm
  const chasmGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: new THREE.Color(0.3, 2.4, 1.4),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  chasmGlow.position.set(0, -18, -19);
  chasmGlow.scale.set(28, 28, 1);
  group.add(chasmGlow);

  // Upward-shooting volumetric emerald cavern rays
  const emRays: GodRayMaterial[] = [];
  for (let i = 0; i < 4; i++) {
    const gr = createGodRayMaterial('#28ffa0', 0.34);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 28), gr.mat);
    m.position.set((i - 1.5) * 2.2, -9, -18 + (i % 2) * 1.5);
    m.rotation.y = (i / 4) * Math.PI;
    m.rotation.z = (i - 1.5) * 0.08;
    group.add(m);
    emRays.push(gr);
  }

  // Sun behind horizon
  const sun = createSquareSun(11, textures.glowSprite);
  sun.position.set(16, 36, -78);
  sun.lookAt(0, 12, 0);
  group.add(sun);

  // Build instanced island meshes
  const grassMats = createGrassBlockMaterials(textures.grassTop, textures.grassSide, textures.dirt);
  const dirtMat = new THREE.MeshStandardMaterial({ map: textures.dirt, roughness: 0.94 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.88 });
  const emMat = new THREE.MeshStandardMaterial({
    map: textures.emeraldOre,
    emissive: '#18ff92',
    emissiveMap: textures.emeraldOreEmissive,
    emissiveIntensity: 1.5,
    roughness: 0.72,
  });
  const logMats = createLogMaterials(textures.oakLogSide, textures.oakLogTop);
  const leafMat = new THREE.MeshStandardMaterial({ map: textures.oakLeaves, roughness: 0.85 });
  const vineMat = new THREE.MeshStandardMaterial({
    map: textures.vine,
    transparent: true,
    alphaTest: 0.35,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  const allMeshes = [
    grassB.build(unitGeo, grassMats, true, true),
    dirtB.build(unitGeo, dirtMat, true, true),
    stoneB.build(unitGeo, stoneMat, true, true),
    emeraldOreB.build(unitGeo, emMat, false, false),
    logB.build(unitGeo, logMats, true, true),
    leafB.build(unitGeo, leafMat, true, true),
    vineB.build(unitGeo, vineMat, false, false),
  ];
  for (const m of allMeshes) if (m) group.add(m);

  // Cloud layer surrounding the chasm
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#e8f4ff',
    emissive: '#9bd8ff',
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.78,
    roughness: 0.95,
  });
  const cRand = mulberry32(612);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rad = 16 + cRand() * 20;
    const cm = new THREE.Mesh(
      new THREE.BoxGeometry(10 + cRand() * 10, 1.6, 5 + cRand() * 6),
      cloudMat,
    );
    cm.position.set(Math.cos(a) * rad, -8 + (cRand() - 0.5) * 14, -10 + Math.sin(a) * rad);
    group.add(cm);
  }

  // Rising glowing emerald wind-streaks rushing past during the dive
  const pCount = 160;
  const pBase = new Float32Array(pCount * 3);
  const pPos = new Float32Array(pCount * 3);
  const pRand = mulberry32(712);
  for (let i = 0; i < pCount; i++) {
    pBase[i * 3 + 0] = (pRand() - 0.5) * 20;
    pBase[i * 3 + 1] = -18 + pRand() * 38;
    pBase[i * 3 + 2] = -26 + pRand() * 36;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    map: textures.glowSprite,
    color: '#5cffb8',
    size: 0.48,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spores = new THREE.Points(pGeo, pMat);
  spores.frustumCulled = false;
  group.add(spores);

  // Emerald cave uplight
  const upLight = new THREE.PointLight('#14ff95', 140, 52, 1.6);
  upLight.position.set(0, -14, -18);
  group.add(upLight);

  return {
    group,
    update: (t: number) => {
      const local = clamp(t - 4.5, 0, 2.5);
      wfTex.offset.y = t * 1.9;
      for (const r of emRays) r.uniforms.uTime.value = t;
      upLight.intensity = 120 + Math.sin(t * 5) * 18 + local * 30;
      const attr = pGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pCount; i++) {
        const yRaw = pBase[i * 3 + 1] + local * 9.5;
        const yWrap = ((yRaw + 20) % 40) - 20;
        attr.setXYZ(
          i,
          pBase[i * 3] + Math.sin(t * 2.5 + i) * 0.4,
          yWrap,
          pBase[i * 3 + 2],
        );
      }
      attr.needsUpdate = true;
    },
  };
}
