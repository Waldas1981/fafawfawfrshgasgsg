import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { clamp, easeOutCubic, easeOutQuad, mulberry32 } from '../../data/timeline';
import { createGodRayMaterial, type GodRayMaterial } from '../skyAndRays';
import type { BlockTexturePack } from '../textures';
import { createEmeraldGem } from '../voxelItems';
import {
  createBlockPalette,
  createMinecraftLantern,
  CrossSpriteBucket,
  VoxelWorld,
} from './voxelHelpers';

export const MINING_ORE_POS = new THREE.Vector3(6.4, 0.85, -3.2);

export interface CaveStage {
  group: THREE.Group;
  update: (t: number) => void;
}

const _dummy = new THREE.Object3D();

export function createCaveStage(textures: BlockTexturePack): CaveStage {
  const group = new THREE.Group();
  const palette = createBlockPalette(textures);
  const world = new VoxelWorld();

  const dripB = new CrossSpriteBucket();
  const berryB = new CrossSpriteBucket();
  const fernB = new CrossSpriteBucket();
  const orchidB = new CrossSpriteBucket();
  const lilyCoords: Array<[number, number]> = [];

  const rand = mulberry32(3030);

  // Vaulted elliptical Lush-Cave Cathedral (open skylight directly overhead at x=0, z=0)
  for (let x = -17; x <= 17; x++) {
    for (let z = -18; z <= 14; z++) {
      const rx = x / 16.0;
      const rz = (z + 2) / 16.0;
      const d = Math.hypot(rx, rz);
      const dp = Math.hypot(x, z);

      // Central mossy hero pedestal (top surface at y = 0.0 -> shift world group y = -0.5 or place at y = 0 with group.y = -0.5?
      // Place hero pedestal blocks directly at y = -1 so top is -0.5 — wait! Let's build cave voxel group shifted by y = -0.5 so integer y=0 has top at y=0.0!)
      if (dp <= 2.95) {
        world.set(x, 0, z, rand() < 0.65 ? 'moss' : rand() < 0.5 ? 'mossy_cobble' : 'deepslate');
        if (dp > 1.8) world.set(x, -1, z, 'deepslate');
        if (dp > 1.75 && dp < 2.65 && rand() < 0.45) {
          (rand() > 0.3 ? fernB : orchidB).add(x, 0.0, z, 0.78, 0.72);
        }
      } else if (d < 0.88 && d > 0.58) {
        // Stepped mossy perimeter ledges above emerald pool
        const lh = Math.floor((d - 0.58) * 8) - 1;
        for (let y = -1; y <= lh; y++) {
          const blk =
            y === lh && lh <= 0 && rand() < 0.48
              ? 'moss'
              : rand() < 0.1
                ? 'emerald_ore'
                : rand() < 0.05
                  ? 'diamond_ore'
                  : rand() < 0.2
                    ? 'mossy_cobble'
                    : 'deepslate';
          world.set(x, y, z, blk);
        }
        if (lh >= 0 && lh <= 2 && rand() < 0.18) {
          fernB.add(x, lh + 0.0, z, 0.85, 0.8);
        }
      } else if (d >= 0.88 && d <= 1.12) {
        const wallH = 10 + Math.floor(rand() * 4);
        for (let y = -1; y <= wallH; y++) {
          if (rand() < 0.08) continue;
          const r = rand();
          const blk =
            r < 0.1
              ? 'emerald_ore'
              : r < 0.14
                ? 'diamond_ore'
                : r < 0.24
                  ? 'mossy_cobble'
                  : r < 0.3
                    ? 'deepslate_tiles'
                    : 'deepslate';
          world.set(x, y, z, blk);
        }
      }

      // Ceiling canopy leaving dramatic skylight hole (dp <= 3.6)
      if (d < 0.96 && dp > 3.6) {
        const ceilY = 12 - Math.floor(d * 3) + (rand() > 0.65 ? 1 : 0);
        world.set(x, ceilY, z, rand() < 0.35 ? 'moss' : 'deepslate');
        if (rand() < 0.09) {
          // Glowing warm amber Minecraft Glow-Berry Vines hanging from ceiling!
          const len = 2 + Math.floor(rand() * 4);
          for (let v = 1; v <= len; v++) {
            berryB.add(x, ceilY - v - 1.0, z, 0.88, 1.0);
          }
        } else if (rand() < 0.07) {
          dripB.add(x, ceilY - 2.0, z, 0.82, 1.15);
        }
      }

      // Floating lily pads on the emerald underground pool
      if (dp > 3.4 && d < 0.56 && rand() < 0.055) {
        lilyCoords.push([x, z]);
      }
    }
  }

  // Dedicated rocky mining alcove floor & backdrop around Shot 5 (hero at x=5.0, ore at x=6.4, z=-3.2)
  for (let mx = 3; mx <= 8; mx++) {
    for (let mz = -6; mz <= -1; mz++) {
      world.set(mx, 0, mz, rand() < 0.35 ? 'moss' : 'deepslate');
    }
  }
  // Natural stepped deepslate vein wall directly behind the target emerald ore block
  for (let my = 1; my <= 4; my++) {
    for (let mz = -5; mz <= -1; mz++) {
      world.set(8, my, mz, (my === 2 && mz === -4) ? 'diamond_ore' : (my === 3 && mz === -2) ? 'emerald_ore' : 'deepslate');
    }
  }
  // Keep ONLY rear backdrop rocks (z = -4, z = -5) so Shot 5 camera at z = -0.15 looking -Z is 100% unobstructed!
  for (let mx = 3; mx <= 7; mx++) {
    for (let mz = -3; mz <= -1; mz++) {
      for (let my = 1; my <= 5; my++) world.delete(mx, my, mz);
    }
  }
  world.set(7, 1, -4, 'deepslate');
  world.set(7, 2, -4, 'chiseled_deepslate');
  world.set(6, 1, -4, 'mossy_cobble');
  world.set(5, 1, -4, 'deepslate');

  // Authentic BLOCKY STEPPED Minecraft Emerald Crystal Spires (ZERO smooth non-Minecraft ConeGeometry!)
  const addBlockyCrystal = (cx: number, cy: number, cz: number, height: number) => {
    // Base mossy collar
    world.set(cx, cy, cz, 'mossy_cobble');
    world.set(cx + 1, cy, cz, 'deepslate');
    world.set(cx, cy, cz + 1, 'deepslate');
    for (let y = 1; y <= height; y++) {
      world.set(cx, cy + y, cz, 'emerald_block');
      if (y <= Math.ceil(height * 0.52)) {
        world.set(cx + 1, cy + y, cz, 'emerald_block');
      }
      if (y <= Math.ceil(height * 0.36)) {
        world.set(cx, cy + y, cz + 1, 'emerald_block');
      }
    }
  };
  addBlockyCrystal(-7, 1, -8, 6);
  addBlockyCrystal(0, 1, -11, 7);
  addBlockyCrystal(8, 1, -9, 6);
  addBlockyCrystal(-10, 1, -2, 5);
  addBlockyCrystal(10, 1, -1, 5);
  addBlockyCrystal(-6, 1, 5, 4);
  addBlockyCrystal(6, 1, 5, 4);

  // Build cave voxel world shifted by y = -0.5 so integer y = 0 has top surface at y = 0.0 (hero feet!)
  const worldMesh = world.build(palette, true, true);
  worldMesh.position.y = -0.5;
  group.add(worldMesh);

  // Add X-crossed lush-cave flora & glow berries
  const berryMat = new THREE.MeshStandardMaterial({
    map: textures.glowBerries,
    emissive: new THREE.Color('#fbbf24'),
    emissiveMap: textures.glowBerriesEmissive,
    emissiveIntensity: 1.55,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });
  const cutoutMat = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
  for (const m of [
    berryB.build(berryMat),
    dripB.build(cutoutMat(textures.dripstone)),
    fernB.build(cutoutMat(textures.shortGrass)),
    orchidB.build(cutoutMat(textures.blueOrchid)),
  ]) {
    if (m) group.add(m);
  }

  // Lily pads on emerald pool
  if (lilyCoords.length > 0) {
    const lpGeo = new THREE.PlaneGeometry(0.84, 0.84);
    lpGeo.rotateX(-Math.PI / 2);
    const lpMat = new THREE.MeshStandardMaterial({ map: textures.lilyPad, alphaTest: 0.45, roughness: 0.85 });
    const lpInst = new THREE.InstancedMesh(lpGeo, lpMat, lilyCoords.length);
    lilyCoords.forEach(([lx, lz], i) => {
      _dummy.position.set(lx, -0.44, lz);
      _dummy.rotation.set(0, (i % 4) * (Math.PI / 2), 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      lpInst.setMatrixAt(i, _dummy.matrix);
    });
    lpInst.instanceMatrix.needsUpdate = true;
    group.add(lpInst);
  }

  // Warm glowing Minecraft lanterns resting on the pedestal rim & mining alcove (cinematic emerald-vs-amber!)
  const lan1 = createMinecraftLantern(textures, 0.1, false);
  lan1.position.set(-2.1, 0.54, -1.6);
  const lan2 = createMinecraftLantern(textures, 0.1, false);
  lan2.position.set(2.0, 0.54, -1.8);
  const lanMine = createMinecraftLantern(textures, 0.1, false);
  lanMine.position.set(6.0, 1.54, -4.2);
  group.add(lan1, lan2, lanMine);

  const warmPoolLight = new THREE.PointLight('#ffd294', 1.5, 9, 1.8);
  warmPoolLight.position.set(0.2, 1.8, 1.2);
  group.add(warmPoolLight);

  // Mirror-reflective emerald cathedral pool (Mine-imator 2.0 zero-noise reflections!)
  const poolMirror = new Reflector(new THREE.PlaneGeometry(34, 34), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 288,
    color: 0x3ec4a0,
  });
  poolMirror.rotation.x = -Math.PI / 2;
  poolMirror.position.set(0, -0.5, -2);
  group.add(poolMirror);

  const poolTex = textures.water.clone();
  poolTex.needsUpdate = true;
  poolTex.repeat.set(12, 12);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({
      map: poolTex,
      color: '#10b981',
      emissive: new THREE.Color('#065f46'),
      emissiveIntensity: 0.28,
      roughness: 0.42,
      metalness: 0.06,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, -0.47, -2);
  pool.receiveShadow = true;
  group.add(pool);

  // Cathedral skylight volumetric shafts
  const rayMats: GodRayMaterial[] = [];
  for (let i = 0; i < 4; i++) {
    const gm = createGodRayMaterial('#80ffda', 0.11);
    rayMats.push(gm);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 16), gm.mat);
    p.position.set((i - 1.5) * 0.9, 6.2, (i % 2 === 0 ? -0.4 : 0.4));
    p.rotation.y = (i / 4) * Math.PI;
    group.add(p);
  }

  // Authentic Minecraft 8x8 pixel smoke/dust puffs on superhero landing (t = 7.00s) — NO chunky mint cubes!
  const puffCount = 26;
  const puffs: THREE.Sprite[] = [];
  const puffSpecs: Array<{ ang: number; spd: number; up: number; size: number }> = [];
  const rP = mulberry32(4242);
  for (let i = 0; i < puffCount; i++) {
    const sm = new THREE.SpriteMaterial({
      map: textures.particleSmoke,
      color: i % 3 === 0 ? '#a7f3d0' : '#d1d5db',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    group.add(sp);
    puffs.push(sp);
    puffSpecs.push({
      ang: (i / puffCount) * Math.PI * 2 + (rP() - 0.5) * 0.25,
      spd: 1.8 + rP() * 2.6,
      up: 0.5 + rP() * 1.1,
      size: 0.16 + rP() * 0.18,
    });
  }

  // --- SHOT 5: Target Emerald Ore block at MINING_ORE_POS (6.4, 0.85, -3.2) ---
  const targetOre = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.96, 0.96),
    new THREE.MeshStandardMaterial({
      map: textures.emeraldOre,
      emissive: new THREE.Color('#22ff88'),
      emissiveMap: textures.emeraldOreEmissive,
      emissiveIntensity: 1.35,
      roughness: 0.62,
    }),
  );
  targetOre.position.copy(MINING_ORE_POS);
  targetOre.castShadow = true;
  group.add(targetOre);

  // Small pedestal directly under targetOre so it rests solidly on the ground
  const oreBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.38, 0.98),
    new THREE.MeshStandardMaterial({ map: textures.deepslate, roughness: 0.88 }),
  );
  oreBase.position.set(MINING_ORE_POS.x, 0.19, MINING_ORE_POS.z);
  group.add(oreBase);

  const crackMat = new THREE.MeshBasicMaterial({
    map: textures.cracks[0],
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const crackBox = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.98), crackMat);
  crackBox.position.copy(MINING_ORE_POS);
  group.add(crackBox);

  // Shattered textured deepslate & emerald mini-voxel shards (authentic Minecraft block-break particles!)
  const shardCount = 34;
  const shardGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const shardStone = new THREE.InstancedMesh(
    shardGeo,
    new THREE.MeshStandardMaterial({ map: textures.deepslate, roughness: 0.85 }),
    shardCount,
  );
  const shardEm = new THREE.InstancedMesh(
    shardGeo,
    new THREE.MeshStandardMaterial({
      map: textures.emeraldBlock,
      emissive: new THREE.Color('#22ff88'),
      emissiveMap: textures.emeraldBlockEmissive,
      emissiveIntensity: 1.2,
      roughness: 0.28,
    }),
    shardCount,
  );
  shardStone.visible = false;
  shardEm.visible = false;
  group.add(shardStone, shardEm);

  const rSh = mulberry32(5555);
  const shardVel: Array<{ vx: number; vy: number; vz: number; rx: number; ry: number }> = [];
  for (let i = 0; i < shardCount; i++) {
    shardVel.push({
      vx: -3.2 + (rSh() - 0.35) * 4.5,
      vy: 2.2 + rSh() * 4.4,
      vz: (rSh() - 0.45) * 5.2,
      rx: (rSh() - 0.5) * 18,
      ry: (rSh() - 0.5) * 18,
    });
  }

  // 3D floating Minecraft Emerald gem drops!
  const gems: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const g = createEmeraldGem(0.42);
    g.visible = false;
    group.add(g);
    gems.push(g);
  }

  // Glowing yellow-lime Minecraft XP orb sprites bursting out!
  const xpOrbs: THREE.Sprite[] = [];
  const xpVel: Array<{ vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.particleXp,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    group.add(sp);
    xpOrbs.push(sp);
    xpVel.push({
      vx: -2.4 + (rSh() - 0.3) * 3.8,
      vy: 1.8 + rSh() * 3.8,
      vz: (rSh() - 0.5) * 4.2,
    });
  }

  // Ambient emerald cavern sparkles
  const sporeCount = 70;
  const sporePos = new Float32Array(sporeCount * 3);
  const sporeBase = new Float32Array(sporeCount * 3);
  for (let i = 0; i < sporeCount; i++) {
    sporeBase[i * 3] = (rP() - 0.5) * 22;
    sporeBase[i * 3 + 1] = 0.8 + rP() * 10;
    sporeBase[i * 3 + 2] = (rP() - 0.5) * 20;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  group.add(
    new THREE.Points(
      sporeGeo,
      new THREE.PointsMaterial({
        color: '#6effb8',
        map: textures.particleSpark,
        alphaTest: 0.3,
        size: 0.24,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );

  return {
    group,
    update: (t) => {
      poolTex.offset.set(t * 0.04, -t * 0.05);
      for (const gm of rayMats) gm.uniforms.uTime.value = t;

      for (let i = 0; i < sporeCount; i++) {
        sporePos[i * 3] = sporeBase[i * 3] + Math.sin(t * 0.8 + i) * 0.4;
        sporePos[i * 3 + 1] = sporeBase[i * 3 + 1] + Math.cos(t * 1.1 + i * 1.4) * 0.35;
        sporePos[i * 3 + 2] = sporeBase[i * 3 + 2];
      }
      sporeGeo.attributes.position.needsUpdate = true;

      // Landing pixel smoke puffs at t = 7.00s
      const dtL = t - 7.0;
      for (let i = 0; i < puffCount; i++) {
        const sp = puffs[i];
        const sm = sp.material as THREE.SpriteMaterial;
        if (dtL < 0 || dtL > 0.75) {
          sm.opacity = 0;
        } else {
          const p = dtL / 0.75;
          const ps = puffSpecs[i];
          const rad = easeOutCubic(p) * ps.spd;
          sp.position.set(
            Math.cos(ps.ang) * rad,
            0.18 + Math.sin(p * Math.PI) * ps.up * 0.65,
            Math.sin(ps.ang) * rad,
          );
          const sc = ps.size * (0.65 + easeOutQuad(p) * 1.15);
          sp.scale.set(sc, sc, 1);
          sm.opacity = (1 - p) * 0.52;
        }
      }

      // Shot 5 mining shatter at t = 9.00s
      const dtM = t - 9.0;
      if (dtM < 0) {
        targetOre.visible = true;
        shardStone.visible = false;
        shardEm.visible = false;
        gems.forEach((g) => (g.visible = false));
        xpOrbs.forEach((o) => ((o.material as THREE.SpriteMaterial).opacity = 0));
        const pre = clamp((t - 8.55) / 0.45, 0, 1);
        if (pre > 0.08) {
          crackBox.visible = true;
          crackMat.map = textures.cracks[Math.min(3, Math.floor(pre * 4))];
          crackMat.opacity = 0.92;
        } else {
          crackBox.visible = false;
        }
      } else {
        targetOre.visible = false;
        crackBox.visible = false;
        const alive = dtM < 0.85;
        shardStone.visible = alive;
        shardEm.visible = alive;
        const p = clamp(dtM / 0.85, 0, 1);
        for (let i = 0; i < shardCount; i++) {
          const v = shardVel[i];
          const sx = MINING_ORE_POS.x + v.vx * dtM;
          const sy = Math.max(0.08, MINING_ORE_POS.y + v.vy * dtM - 11.5 * dtM * dtM);
          const sz = MINING_ORE_POS.z + v.vz * dtM;
          const isStone = i % 2 === 0;
          _dummy.position.set(sx, sy, sz);
          _dummy.rotation.set(v.rx * dtM, v.ry * dtM, 0);
          _dummy.scale.setScalar((1 - p * 0.6) * (isStone ? 1.0 : 0.78));
          _dummy.updateMatrix();
          if (isStone) {
            shardStone.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            shardEm.setMatrixAt(i, _dummy.matrix);
          } else {
            shardEm.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            shardStone.setMatrixAt(i, _dummy.matrix);
          }
        }
        shardStone.instanceMatrix.needsUpdate = true;
        shardEm.instanceMatrix.needsUpdate = true;

        gems.forEach((g, i) => {
          g.visible = alive;
          const a = (i - 1.5) * 0.55;
          g.position.set(
            MINING_ORE_POS.x - 0.65 - easeOutCubic(p) * (0.45 + Math.abs(a) * 0.35),
            MINING_ORE_POS.y + Math.sin(clamp(dtM * 4.5, 0, Math.PI)) * 0.85 + 0.15,
            MINING_ORE_POS.z + a * easeOutCubic(p) * 1.15,
          );
          g.rotation.y = t * 8 + i;
        });

        xpOrbs.forEach((o, i) => {
          const sm = o.material as THREE.SpriteMaterial;
          if (!alive) {
            sm.opacity = 0;
          } else {
            const v = xpVel[i];
            o.position.set(
              MINING_ORE_POS.x + v.vx * dtM * 0.75,
              MINING_ORE_POS.y + v.vy * dtM * 0.8 - 6.2 * dtM * dtM,
              MINING_ORE_POS.z + v.vz * dtM * 0.75,
            );
            const sc = 0.22 + Math.sin(t * 24 + i) * 0.05;
            o.scale.set(sc, sc, 1);
            sm.opacity = (1 - p * p) * 0.95;
          }
        });
      }
    },
  };
}
