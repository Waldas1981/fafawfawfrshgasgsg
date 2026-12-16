import * as THREE from 'three';
import { clamp, easeOutCubic, easeOutQuad, mulberry32 } from '../../data/timeline';
import { createGodRayMaterial, type GodRayMaterial } from '../skyAndRays';
import type { BlockTexturePack } from '../textures';
import { VoxelBucket } from './voxelHelpers';

export const MINING_ORE_POS = new THREE.Vector3(6.4, 0.85, -3.2);

export interface CaveStage {
  group: THREE.Group;
  update: (t: number) => void;
}

const _dummy = new THREE.Object3D();

export function createCaveStage(textures: BlockTexturePack): CaveStage {
  const group = new THREE.Group();
  const unitGeo = new THREE.BoxGeometry(1, 1, 1);

  const deepB = new VoxelBucket();
  const mossB = new VoxelBucket();
  const emOreB = new VoxelBucket();
  const dmOreB = new VoxelBucket();

  const rand = mulberry32(3030);

  // Vaulted elliptical cathedral cavern shell (open interior radius ~11..15)
  for (let x = -18; x <= 18; x++) {
    for (let z = -19; z <= 15; z++) {
      const rx = x / 16.5;
      const rz = (z + 2) / 16.5;
      const d = Math.hypot(rx, rz);

      // Central mossy hero pedestal around (0, 0, 0), top surface at y = 0.0 (block center y = -0.5)
      const dp = Math.hypot(x, z);
      if (dp <= 2.9) {
        if (rand() < 0.62) mossB.add(x, -0.5, z);
        else deepB.add(x, -0.5, z);
        if (dp > 1.8) deepB.add(x, -1.5, z);
      } else if (d < 0.88 && d > 0.62) {
        // Stepped perimeter stone & moss ledges above emerald water pool
        const lh = Math.floor((d - 0.62) * 8) - 1;
        if (rand() < 0.35 && lh <= 0) mossB.add(x, lh + 0.5, z);
        else if (rand() < 0.08) emOreB.add(x, lh + 0.5, z);
        else deepB.add(x, lh + 0.5, z);
      } else if (d >= 0.88 && d <= 1.12) {
        // Tall rugged cavern walls curving inward toward skylight
        const wallH = 10 + Math.floor(rand() * 4);
        for (let y = -1; y <= wallH; y++) {
          if (rand() < 0.09) continue; // natural ruggedness
          const roll = rand();
          if (roll < 0.14) emOreB.add(x, y, z);
          else if (roll < 0.17) dmOreB.add(x, y, z);
          else deepB.add(x, y, z);
        }
      }

      // Vaulted ceiling ring with wide bright skylight opening over (0, 0)
      if (d > 0.32 && d < 0.96 && rand() < 0.55) {
        const cy = Math.round(13.5 - d * 3.8 + (rand() - 0.5) * 2);
        deepB.add(x, cy, z, 1.4, 1.4, 1.4);
        // Hanging stalactites
        if (rand() < 0.1 && dp > 3.8 && d < 0.82) {
          const sLen = 2 + Math.floor(rand() * 4);
          for (let s = 1; s <= sLen; s++) {
            const w = Math.max(0.45, 1.0 - s * 0.14);
            deepB.add(x, cy - s, z, w, 1.1, w);
          }
        }
      }
    }
  }

  // Dedicated floor platform & ore wall for Shot 5 (Mining) around (5.0, 0, -3.2) -> ore at (6.4, 0.85, -3.2)
  for (let x = 2; x <= 7; x++) {
    for (let z = -6; z <= 0; z++) {
      deepB.add(x, -0.5, z);
    }
  }
  // Carved rock backdrop behind the target emerald ore block at x = 7.4
  const alcoveBlocks: [number, number, number, boolean][] = [
    [7.4, 0.5, -4.2, false], [7.4, 1.5, -4.2, true], [7.4, 2.5, -4.2, false],
    [7.4, 0.5, -3.2, true], [7.4, 1.5, -3.2, false], [7.4, 2.5, -3.2, true],
    [7.4, 0.5, -2.2, false], [7.4, 1.5, -2.2, true], [7.4, 2.5, -2.2, false],
    [6.4, 1.85, -3.2, false], [6.4, 0.5, -4.2, true], [6.4, 1.5, -4.2, false],
    [6.4, 0.5, -2.2, false],
  ];
  for (const [ax, ay, az, isEm] of alcoveBlocks) {
    if (isEm) emOreB.add(ax, ay, az);
    else deepB.add(ax, ay, az);
  }

  const deepMat = new THREE.MeshStandardMaterial({
    map: textures.deepslate,
    bumpMap: textures.stoneBump,
    bumpScale: 0.035,
    roughness: 0.78,
    metalness: 0.08,
  });
  const mossMat = new THREE.MeshStandardMaterial({ map: textures.moss, roughness: 0.92 });
  const emOreMat = new THREE.MeshStandardMaterial({
    map: textures.emeraldOre,
    emissive: new THREE.Color('#16ff92'),
    emissiveMap: textures.emeraldOreEmissive,
    emissiveIntensity: 1.9,
    roughness: 0.5,
    metalness: 0.15,
  });
  const dmOreMat = new THREE.MeshStandardMaterial({
    map: textures.diamondOre,
    emissive: new THREE.Color('#38f9ff'),
    emissiveMap: textures.diamondOreEmissive,
    emissiveIntensity: 1.4,
    roughness: 0.5,
  });

  const baseMeshes = [
    deepB.build(unitGeo, deepMat, true, true),
    mossB.build(unitGeo, mossMat, true, true),
    emOreB.build(unitGeo, emOreMat, false, true),
    dmOreB.build(unitGeo, dmOreMat, false, true),
  ];
  for (const m of baseMeshes) if (m) group.add(m);

  // Glowing dark reflective underground emerald pool
  const poolMat = new THREE.MeshStandardMaterial({
    color: '#063326',
    emissive: '#088f5a',
    emissiveIntensity: 0.42,
    roughness: 0.08,
    metalness: 0.72,
    transparent: true,
    opacity: 0.92,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, -0.68, -2);
  pool.receiveShadow = true;
  group.add(pool);

  // Towering beveled glowing Emerald Crystal spires jutting dramatically around the cavern
  const crystalMat = new THREE.MeshStandardMaterial({
    map: textures.emeraldBlock,
    emissive: new THREE.Color('#14ff8e'),
    emissiveMap: textures.emeraldBlockEmissive,
    emissiveIntensity: 1.85,
    color: '#6effbe',
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.9,
  });
  const crystalSpecs: [number, number, number, number, number, number, number][] = [
    [-6.2, 0.8, -5.5, 1.1, 4.8, 0.22, -0.3],
    [-4.8, 0.3, -6.4, 0.7, 3.1, 0.35, -0.15],
    [-9.5, 1.4, -1.5, 1.25, 5.4, -0.15, -0.38],
    [5.8, 1.0, -7.8, 1.15, 5.1, 0.28, 0.32],
    [7.2, 0.4, -6.5, 0.75, 3.2, 0.12, 0.44],
    [-1.2, 1.2, -10.2, 1.4, 6.2, 0.32, 0.08],
    [1.4, 0.8, -10.8, 0.95, 4.4, 0.4, -0.18],
    [9.8, 1.5, 1.2, 1.2, 5.0, -0.22, 0.35],
    [-8.2, 1.1, 4.2, 1.0, 4.2, -0.3, -0.22],
    [4.4, 0.4, 6.2, 0.85, 3.3, -0.25, 0.28],
    [-4.2, 0.2, 5.5, 0.75, 2.8, -0.18, -0.3],
    // Hanging ceiling crystals
    [-3.8, 9.8, -4.5, 0.85, 3.8, 2.9, 0.25],
    [4.2, 9.4, -5.2, 0.95, 4.2, 3.0, -0.22],
    [0.5, 10.6, -7.8, 1.1, 4.6, 2.85, 0.05],
  ];
  const crystals: { mesh: THREE.Mesh; baseEm: number; phase: number }[] = [];
  for (let i = 0; i < crystalSpecs.length; i++) {
    const [cx, cy, cz, cw, ch, rx, rz] = crystalSpecs[i];
    // Stepped double-prism boxy crystal spire (Minecraft-authentic yet majestic!)
    const grp = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cw), crystalMat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(cw * 0.72, cw * 1.15, 4), crystalMat);
    tip.position.y = ch / 2 + cw * 0.56;
    tip.rotation.y = Math.PI / 4;
    grp.add(shaft, tip);
    grp.position.set(cx, cy, cz);
    grp.rotation.set(rx, i * 0.7, rz);
    group.add(grp);
    crystals.push({ mesh: shaft, baseEm: 1.75, phase: i * 0.85 });
  }

  // Volumetric cyan-emerald skylight shafts pouring down onto central pedestal
  const rays: GodRayMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const gr = createGodRayMaterial(i === 1 ? '#64ffcb' : '#26e8a8', 0.26);
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(5.5 + i * 1.4, 18), gr.mat);
    rm.position.set((i - 1) * 1.2, 7.0, -0.4 + (i % 2) * 0.6);
    rm.rotation.set(0.06, i * 0.65, -0.16);
    group.add(rm);
    rays.push(gr);
  }

  // Cave emerald point lights for rich bounce across diamond armor
  const l1 = new THREE.PointLight('#14ff92', 42, 22, 1.5);
  l1.position.set(-5.2, 2.8, -4.8);
  const l2 = new THREE.PointLight('#14ff92', 42, 22, 1.5);
  l2.position.set(5.2, 2.8, -6.4);
  const l3 = new THREE.PointLight('#38f5ff', 30, 18, 1.5);
  l3.position.set(0, 6.2, 1.5);
  const lPool = new THREE.PointLight('#0ce882', 26, 16, 1.5);
  lPool.position.set(0, 0.8, 3.2);
  const lMine = new THREE.PointLight('#2effa0', 22, 10, 1.5);
  lMine.position.set(5.2, 1.6, -2.5);
  group.add(l1, l2, l3, lPool, lMine);

  // Floating glowing emerald spores
  const spCount = 200;
  const spBase = new Float32Array(spCount * 3);
  const spPos = new Float32Array(spCount * 3);
  const sr = mulberry32(4040);
  for (let i = 0; i < spCount; i++) {
    spBase[i * 3] = (sr() - 0.5) * 26;
    spBase[i * 3 + 1] = sr() * 11.5;
    spBase[i * 3 + 2] = -14 + sr() * 24;
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spores = new THREE.Points(
    spGeo,
    new THREE.PointsMaterial({
      map: textures.glowSprite,
      color: '#5cffb6',
      size: 0.3,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  spores.frustumCulled = false;
  group.add(spores);

  // Landing dust burst puffs at pedestal (0, 0.1, 0) on t = 7.00s (F210)
  const dustCount = 24;
  const dustMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.28, 0.28, 0.28),
    new THREE.MeshStandardMaterial({
      color: '#94c4b2',
      emissive: '#10b981',
      emissiveIntensity: 0.18,
      roughness: 0.95,
      transparent: true,
      opacity: 0.78,
    }),
    dustCount,
  );
  dustMesh.frustumCulled = false;
  group.add(dustMesh);

  // Target breakable Emerald Ore block for Shot 5 at MINING_ORE_POS (6.4, 0.85, -3.2)
  const targetOre = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 1.02, 1.02),
    emOreMat.clone(),
  );
  targetOre.position.copy(MINING_ORE_POS);
  group.add(targetOre);

  const crackMat = new THREE.MeshBasicMaterial({
    map: textures.cracks[0],
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const crackBox = new THREE.Mesh(new THREE.BoxGeometry(1.045, 1.045, 1.045), crackMat);
  crackBox.position.copy(MINING_ORE_POS);
  crackBox.visible = false;
  group.add(crackBox);

  // Shattered ore mini-voxel debris cubes (28) + glowing XP orbs (14) on t = 9.00s (F270)
  const debrisCount = 30;
  const debrisSeeds: { vx: number; vy: number; vz: number; rx: number; ry: number; s: number; isEm: boolean }[] = [];
  const dr = mulberry32(5050);
  for (let i = 0; i < debrisCount; i++) {
    debrisSeeds.push({
      vx: -1.4 - dr() * 4.2,
      vy: 1.6 + dr() * 4.6,
      vz: (dr() - 0.35) * 4.6,
      rx: (dr() - 0.5) * 14,
      ry: (dr() - 0.5) * 14,
      s: 0.11 + dr() * 0.16,
      isEm: dr() < 0.48,
    });
  }
  const debrisStone = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), deepMat, debrisCount);
  const debrisEm = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: '#5cffb2',
      emissive: '#18ff92',
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
    debrisCount,
  );
  debrisStone.frustumCulled = false;
  debrisEm.frustumCulled = false;
  group.add(debrisStone, debrisEm);

  const xpCount = 14;
  const xpMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.4, 0.65) }),
    xpCount,
  );
  xpMesh.frustumCulled = false;
  group.add(xpMesh);
  const xpSeeds = Array.from({ length: xpCount }, (_, i) => ({
    vx: -1.2 - dr() * 3.0,
    vy: 2.2 + dr() * 3.0,
    vz: (dr() - 0.25) * 3.8,
    phase: i * 0.9,
  }));

  return {
    group,
    update: (t: number) => {
      // Crystal shimmer pulse
      crystalMat.emissiveIntensity = 1.65 + Math.sin(t * 3.4) * 0.25;
      emOreMat.emissiveIntensity = 1.7 + Math.sin(t * 4.1 + 1.0) * 0.28;
      for (const r of rays) r.uniforms.uTime.value = t;
      l1.intensity = 38 + Math.sin(t * 2.9) * 8;
      l2.intensity = 38 + Math.cos(t * 3.1) * 8;

      // Drift emerald spores
      const sa = spGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < spCount; i++) {
        sa.setXYZ(
          i,
          spBase[i * 3] + Math.sin(t * 1.1 + i * 0.7) * 0.45,
          spBase[i * 3 + 1] + Math.sin(t * 0.8 + i * 1.3) * 0.35 + (t - 6.5) * 0.22,
          spBase[i * 3 + 2] + Math.cos(t * 0.9 + i) * 0.45,
        );
      }
      sa.needsUpdate = true;

      // Landing dust ring (t = 7.00s..7.85s)
      const dtLand = t - 7.0;
      const showDust = dtLand >= 0 && dtLand <= 0.85;
      dustMesh.visible = showDust;
      if (showDust) {
        const p = dtLand / 0.85;
        const rad = 0.35 + easeOutCubic(p) * 2.7;
        const sc = Math.sin(p * Math.PI) * (1.2 - p * 0.45);
        for (let i = 0; i < dustCount; i++) {
          const a = (i / dustCount) * Math.PI * 2 + (i % 3) * 0.12;
          const jitter = 0.8 + ((i * 37) % 10) * 0.045;
          _dummy.position.set(
            Math.cos(a) * rad * jitter,
            0.12 + easeOutQuad(p) * (0.55 + (i % 4) * 0.14),
            Math.sin(a) * rad * jitter,
          );
          _dummy.rotation.set(t * 3 + i, t * 2.2 - i, 0);
          _dummy.scale.setScalar(Math.max(0.001, sc * jitter));
          _dummy.updateMatrix();
          dustMesh.setMatrixAt(i, _dummy.matrix);
        }
        dustMesh.instanceMatrix.needsUpdate = true;
      }

      // Shot 5 breakable ore block (F255..F285, shatter right at t = 9.00s / F270)
      const hitTime = 9.0;
      const intact = t < hitTime;
      targetOre.visible = intact;
      const tMat = targetOre.material as THREE.MeshStandardMaterial;
      if (intact) {
        const pre = clamp((t - 8.84) / 0.16, 0, 1);
        crackBox.visible = pre > 0;
        if (pre > 0) {
          const stIdx = Math.min(3, Math.floor(pre * 4));
          crackMat.map = textures.cracks[stIdx];
          crackMat.needsUpdate = true;
        }
        tMat.emissiveIntensity = 1.9 + pre * 2.4;
        const microShake = pre > 0.2 ? Math.sin(t * 140) * 0.03 * pre : 0;
        targetOre.position.set(MINING_ORE_POS.x + microShake, MINING_ORE_POS.y, MINING_ORE_POS.z);
        crackBox.position.copy(targetOre.position);
      } else {
        crackBox.visible = false;
      }

      // Debris & XP burst
      const dtHit = t - hitTime;
      const showDebris = dtHit >= 0 && dtHit <= 0.7;
      debrisStone.visible = showDebris;
      debrisEm.visible = showDebris;
      xpMesh.visible = showDebris;
      lMine.intensity = showDebris ? 24 + Math.exp(-dtHit * 9) * 55 : 22;

      if (showDebris) {
        const g = -11.5;
        for (let i = 0; i < debrisCount; i++) {
          const d = debrisSeeds[i];
          const px = MINING_ORE_POS.x + d.vx * dtHit;
          const py = Math.max(0.08, MINING_ORE_POS.y + d.vy * dtHit + 0.5 * g * dtHit * dtHit);
          const pz = MINING_ORE_POS.z + d.vz * dtHit;
          const fade = clamp(1 - dtHit / 0.65, 0, 1);
          _dummy.position.set(px, py, pz);
          _dummy.rotation.set(d.rx * dtHit, d.ry * dtHit, i);
          _dummy.scale.setScalar(d.s * fade);
          _dummy.updateMatrix();
          if (d.isEm) {
            debrisEm.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0.0001);
            _dummy.updateMatrix();
            debrisStone.setMatrixAt(i, _dummy.matrix);
          } else {
            debrisStone.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0.0001);
            _dummy.updateMatrix();
            debrisEm.setMatrixAt(i, _dummy.matrix);
          }
        }
        debrisStone.instanceMatrix.needsUpdate = true;
        debrisEm.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < xpCount; i++) {
          const xp = xpSeeds[i];
          const px = MINING_ORE_POS.x + xp.vx * dtHit;
          const py = Math.max(0.18, MINING_ORE_POS.y + xp.vy * dtHit - 4.2 * dtHit * dtHit);
          const pz = MINING_ORE_POS.z + xp.vz * dtHit;
          const pulse = 0.8 + Math.sin(t * 24 + xp.phase) * 0.35;
          _dummy.position.set(px, py, pz);
          _dummy.rotation.set(0, t * 8 + xp.phase, 0);
          _dummy.scale.setScalar(pulse * clamp(1 - dtHit / 0.68, 0.2, 1));
          _dummy.updateMatrix();
          xpMesh.setMatrixAt(i, _dummy.matrix);
        }
        xpMesh.instanceMatrix.needsUpdate = true;
      }
      // Keep reference to crystals used cleanly
      if (crystals.length === 0) l3.intensity = 30;
    },
  };
}
