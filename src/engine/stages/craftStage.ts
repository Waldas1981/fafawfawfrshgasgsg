import * as THREE from 'three';
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, mulberry32 } from '../../data/timeline';
import type { BlockTexturePack } from '../textures';
import { createDiamondGem, createDiamondSword, createOakStick } from '../voxelItems';
import {
  createBlockPalette,
  createMinecraftAnvil,
  createMinecraftChest,
  createMinecraftLantern,
  createMinecraftTorch,
  VoxelWorld,
} from './voxelHelpers';

export interface CraftStage {
  group: THREE.Group;
  update: (t: number) => void;
}

export function createCraftStage(textures: BlockTexturePack): CraftStage {
  const group = new THREE.Group();
  const palette = createBlockPalette(textures);
  const world = new VoxelWorld();
  const rand = mulberry32(6060);

  // Fully enclosed cozy underground Minecraft forge room (y = 0 has top at y = 0.0 after shifting -0.5)
  for (let x = -5; x <= 5; x++) {
    for (let z = -4; z <= 4; z++) {
      world.set(x, 0, z, rand() < 0.62 ? 'cobble' : 'deepslate_tiles');
    }
  }
  // Back wall (z = -4) with colorful Minecraft bookshelves & glowing emerald ore accents!
  for (let x = -5; x <= 5; x++) {
    for (let y = 1; y <= 6; y++) {
      const isPillar = x === -3 || x === 3 || x === -5 || x === 5;
      const isShelf = Math.abs(x) <= 2 && (y === 2 || y === 3);
      if (isPillar) world.set(x, y, -4, 'oak_log');
      else if (isShelf) world.set(x, y, -4, 'bookshelf');
      else if (y === 1) world.set(x, y, -4, 'deepslate_tiles');
      else if (rand() < 0.14) world.set(x, y, -4, 'emerald_ore');
      else world.set(x, y, -4, rand() < 0.55 ? 'cobble' : 'deepslate');
    }
  }
  // Left wall (x = -4) & Right wall (x = 5) — eliminates ANY black void corner on the left!
  for (let z = -3; z <= 4; z++) {
    for (let y = 1; y <= 6; y++) {
      world.set(-4, y, z, z === -1 ? 'oak_log' : y === 2 && z === 1 ? 'bookshelf' : rand() < 0.5 ? 'cobble' : 'deepslate');
      world.set(5, y, z, z === 0 ? 'oak_log' : rand() < 0.5 ? 'cobble' : 'deepslate');
    }
  }
  // Ceiling rafters & warm oak beams
  for (let x = -4; x <= 5; x++) {
    for (let z = -4; z <= 4; z++) {
      world.set(x, 6, z, z % 3 === 0 ? 'oak_log' : 'oak_planks');
    }
  }
  // Framing resource blocks (oak planks, chiseled deepslate, emerald ore)
  world.set(3, 1, -2, 'oak_planks');
  world.set(3, 2, -2, 'bookshelf');
  world.set(-3, 1, -2, 'chiseled_deepslate');
  world.set(-3, 2, -2, 'emerald_ore');

  const worldMesh = world.build(palette, true, true);
  worldMesh.position.y = -0.5;
  group.add(worldMesh);

  // Hero Crafting Table (center)
  const craftTopM = new THREE.MeshStandardMaterial({ map: textures.craftingTop, roughness: 0.8 });
  const craftSideM = new THREE.MeshStandardMaterial({ map: textures.craftingSide, roughness: 0.84 });
  const craftBotM = new THREE.MeshStandardMaterial({ map: textures.oakPlanks, roughness: 0.88 });
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    [craftSideM, craftSideM, craftTopM, craftBotM, craftSideM, craftSideM],
  );
  table.position.set(0, 0.5, 0);
  table.castShadow = true;
  table.receiveShadow = true;
  group.add(table);

  // Glowing Lit Minecraft Furnace on left
  const furnFrontM = new THREE.MeshStandardMaterial({
    map: textures.furnaceFront,
    emissive: new THREE.Color('#ff7b1a'),
    emissiveMap: textures.furnaceFrontEmissive,
    emissiveIntensity: 1.9,
    roughness: 0.82,
  });
  const furnTopM = new THREE.MeshStandardMaterial({ map: textures.furnaceTop, roughness: 0.86 });
  const furnSideM = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.88 });
  const furnace = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    [furnSideM, furnSideM, furnTopM, furnSideM, furnFrontM, furnSideM],
  );
  furnace.position.set(-1.35, 0.5, -0.55);
  furnace.rotation.y = 0.28;
  furnace.castShadow = true;
  furnace.receiveShadow = true;
  group.add(furnace);

  // Second stacked furnace on top for true Minecraft base feel
  const furnaceTopBox = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    [furnSideM, furnSideM, furnTopM, furnSideM, furnTopM, furnSideM],
  );
  furnaceTopBox.position.set(-1.35, 1.5, -0.55);
  furnaceTopBox.rotation.y = 0.28;
  group.add(furnaceTopBox);

  // Authentic Minecraft Chest on left & Anvil on right!
  const chest = createMinecraftChest(textures);
  chest.position.set(-2.35, 0, 0.35);
  chest.rotation.y = 0.58;
  group.add(chest);

  const anvil = createMinecraftAnvil();
  anvil.position.set(1.52, 0, -0.45);
  anvil.rotation.y = -0.35;
  group.add(anvil);

  // Hanging warm Minecraft lantern & wall torch
  const lantern = createMinecraftLantern(textures, 1.5, false);
  lantern.position.set(1.35, 3.15, -1.6);
  group.add(lantern);

  const wallTorch = createMinecraftTorch(textures);
  wallTorch.position.set(-2.9, 2.0, -3.2);
  wallTorch.rotation.x = 0.35;
  group.add(wallTorch);

  const furnaceLight = new THREE.PointLight('#ff8a24', 5.2, 8.5, 1.8);
  furnaceLight.position.set(-0.9, 0.9, 0.35);
  group.add(furnaceLight);

  const forgeLight = new THREE.PointLight('#38f7ff', 0, 7.5, 1.6);
  forgeLight.position.set(0.1, 1.7, 0.4);
  group.add(forgeLight);

  // 3x3 exact vertical Minecraft Diamond Sword crafting recipe ingredients
  const stick = createOakStick(0.32);
  stick.rotation.x = -Math.PI / 2;
  const dia1 = createDiamondGem(0.34);
  dia1.rotation.x = -Math.PI / 2;
  const dia2 = createDiamondGem(0.34);
  dia2.rotation.x = -Math.PI / 2;
  group.add(stick, dia1, dia2);

  // Forged Enchanted Diamond Sword (framed slightly right of Ayrux's face so both sword & hero read cleanly!)
  const forgedSword = createDiamondSword(1.08, true);
  forgedSword.visible = false;
  group.add(forgedSword);

  // Crisp blocky pixel square enchant-burst frame (replaces smooth RingGeometry!)
  const burstSquare = new THREE.Group();
  const barMat = new THREE.MeshBasicMaterial({
    color: '#67e8f9',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const barH = new THREE.BoxGeometry(1.0, 0.022, 0.022);
  const barV = new THREE.BoxGeometry(0.022, 1.0, 0.022);
  const bTop = new THREE.Mesh(barH, barMat); bTop.position.y = 0.5;
  const bBot = new THREE.Mesh(barH, barMat); bBot.position.y = -0.5;
  const bLeft = new THREE.Mesh(barV, barMat); bLeft.position.x = -0.5;
  const bRight = new THREE.Mesh(barV, barMat); bRight.position.x = 0.5;
  burstSquare.add(bTop, bBot, bLeft, bRight);
  burstSquare.position.set(0.18, 1.48, 0.16);
  group.add(burstSquare);

  // Authentic Minecraft Standard Galactic Alphabet floating enchanting rune sprites!
  const runeCount = 22;
  const runes: THREE.Sprite[] = [];
  const runeSpecs: Array<{ ang: number; rad: number; spd: number; yOff: number }> = [];
  const rS = mulberry32(7171);
  for (let i = 0; i < runeCount; i++) {
    const tex = textures.particleEnchant[i % textures.particleEnchant.length];
    const sm = new THREE.SpriteMaterial({
      map: tex,
      color: i % 3 === 0 ? '#e879f9' : '#a5f3fc',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    group.add(sp);
    runes.push(sp);
    runeSpecs.push({
      ang: (i / runeCount) * Math.PI * 2,
      rad: 0.45 + rS() * 0.95,
      spd: 1.4 + rS() * 1.8,
      yOff: rS() * 0.9,
    });
  }

  // Crisp 4-point pixel gold-cyan spark sprites!
  const sparkCount = 28;
  const sparks: THREE.Sprite[] = [];
  const sparkVel: Array<{ vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < sparkCount; i++) {
    const sm = new THREE.SpriteMaterial({
      map: textures.particleSpark,
      color: i % 2 === 0 ? '#fef08a' : '#67e8f9',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    group.add(sp);
    sparks.push(sp);
    const a = rS() * Math.PI * 2;
    const spd = 1.6 + rS() * 3.4;
    sparkVel.push({ vx: Math.cos(a) * spd, vy: 1.4 + rS() * 3.6, vz: Math.sin(a) * spd });
  }

  return {
    group,
    update: (t) => {
      furnaceLight.intensity = 4.8 + Math.sin(t * 21) * 0.65 + Math.cos(t * 33) * 0.4;
      furnFrontM.emissiveIntensity = 1.7 + Math.sin(t * 19) * 0.25;

      const lt = clamp(t - 9.5, 0, 1.0);
      const forged = t >= 10.0;

      if (!forged) {
        forgedSword.visible = false;
        barMat.opacity = 0;
        forgeLight.intensity = 0.6 * (lt / 0.5);

        const place = (obj: THREE.Object3D, start: number, tx: number, tz: number) => {
          const p = clamp((lt - start) / 0.14, 0, 1);
          obj.visible = p > 0;
          const e = easeOutBack(p, 1.5);
          obj.position.set(tx, 1.03 + (1 - e) * 0.55, tz);
          obj.scale.setScalar(0.35 + e * 0.65);
        };
        // Exact vertical recipe: Stick bottom, Diamond mid, Diamond top
        place(stick, 0.04, 0, 0.24);
        place(dia1, 0.16, 0, 0.0);
        place(dia2, 0.28, 0, -0.24);

        runes.forEach((r) => ((r.material as THREE.SpriteMaterial).opacity = 0));
        sparks.forEach((s) => ((s.material as THREE.SpriteMaterial).opacity = 0));
      } else {
        stick.visible = false;
        dia1.visible = false;
        dia2.visible = false;

        const dt = t - 10.0;
        const pop = easeOutBack(clamp(dt / 0.24, 0, 1), 1.4);
        forgedSword.visible = true;
        // Framed cleanly right & slightly high so Ayrux's face at (-0.15, 1.55, -1.08) stays 100% unobstructed beside it!
        forgedSword.position.set(0.56, 1.18 + pop * 0.42 + Math.sin(dt * 8) * 0.04, 0.14);
        forgedSword.rotation.set(0.08, dt * 1.4 + 0.25, -0.32);
        forgedSword.scale.setScalar(0.2 + pop * 0.82);

        const env = Math.exp(-dt * 5.2);
        forgeLight.intensity = 4.6 * env + 1.2;

        const rp = clamp(dt / 0.36, 0, 1);
        burstSquare.scale.setScalar(0.45 + easeOutExpo(rp) * 1.85);
        burstSquare.rotation.z = rp * Math.PI * 0.3;
        barMat.opacity = (1 - rp) * 0.38;

        runes.forEach((sp, i) => {
          const rs = runeSpecs[i];
          const sm = sp.material as THREE.SpriteMaterial;
          const a = rs.ang + dt * rs.spd;
          const rad = (0.72 + rs.rad) * (0.65 + easeOutCubic(clamp(dt / 0.45, 0, 1)) * 0.55);
          sp.position.set(0.25 + Math.cos(a) * rad, 1.05 + rs.yOff + dt * 1.35, 0.08 + Math.sin(a) * rad);
          const sc = 0.14 + Math.sin(t * 14 + i) * 0.03;
          sp.scale.set(sc, sc, 1);
          sm.opacity = (1 - clamp(dt / 0.55, 0, 1)) * 0.82;
        });

        sparks.forEach((sp, i) => {
          const v = sparkVel[i];
          const sm = sp.material as THREE.SpriteMaterial;
          sp.position.set(0.22 + v.vx * dt, Math.max(0.15, 1.42 + v.vy * dt - 8.5 * dt * dt), 0.18 + v.vz * dt);
          const sc = (0.18 + (i % 3) * 0.05) * (1 - clamp(dt / 0.48, 0, 1));
          sp.scale.set(sc, sc, 1);
          sm.opacity = (1 - clamp(dt / 0.48, 0, 1)) * 0.95;
        });
      }
    },
  };
}
