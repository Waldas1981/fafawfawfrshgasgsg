import * as THREE from 'three';
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, mulberry32 } from '../../data/timeline';
import type { BlockTexturePack } from '../textures';
import { createDiamondGem, createDiamondSword, createOakStick } from '../voxelItems';
import { VoxelBucket } from './voxelHelpers';

export interface CraftStage {
  group: THREE.Group;
  update: (t: number) => void;
}

const _dummy = new THREE.Object3D();

export function createCraftStage(textures: BlockTexturePack): CraftStage {
  const group = new THREE.Group();
  const unitGeo = new THREE.BoxGeometry(1, 1, 1);

  // Floor & moody forge alcove walls
  const cobbleB = new VoxelBucket();
  const deepB = new VoxelBucket();
  const plankB = new VoxelBucket();
  const emB = new VoxelBucket();
  const rand = mulberry32(6060);

  for (let x = -5; x <= 5; x++) {
    for (let z = -4; z <= 4; z++) {
      if (rand() < 0.65) cobbleB.add(x, -0.5, z);
      else deepB.add(x, -0.5, z);
    }
  }
  // Back wall
  for (let x = -5; x <= 5; x++) {
    for (let y = 0.5; y <= 5.5; y += 1) {
      if (rand() < 0.14) emB.add(x, y, -3.4);
      else if (rand() < 0.25) cobbleB.add(x, y, -3.4);
      else deepB.add(x, y, -3.4);
    }
  }
  // Side prop stacks (oak planks & spare block framing)
  plankB.add(2.0, 0.5, -1.6);
  plankB.add(2.0, 1.5, -1.6);
  plankB.add(2.9, 0.5, -1.2);
  emB.add(-2.4, 0.5, -2.0);
  emB.add(-2.4, 1.5, -2.0);

  const cobbleMat = new THREE.MeshStandardMaterial({ map: textures.cobble, roughness: 0.85 });
  const deepMat = new THREE.MeshStandardMaterial({ map: textures.deepslate, roughness: 0.82 });
  const plankMat = new THREE.MeshStandardMaterial({ map: textures.oakPlanks, roughness: 0.86 });
  const emMat = new THREE.MeshStandardMaterial({
    map: textures.emeraldOre,
    emissive: '#14ff92',
    emissiveMap: textures.emeraldOreEmissive,
    emissiveIntensity: 1.5,
    roughness: 0.55,
  });

  for (const m of [
    cobbleB.build(unitGeo, cobbleMat, true, true),
    deepB.build(unitGeo, deepMat, true, true),
    plankB.build(unitGeo, plankMat, true, true),
    emB.build(unitGeo, emMat, false, true),
  ]) {
    if (m) group.add(m);
  }

  // Hero Crafting Table centered at (0, 0.5, 0)
  const ctTop = new THREE.MeshStandardMaterial({ map: textures.craftingTop, roughness: 0.72 });
  const ctSide = new THREE.MeshStandardMaterial({ map: textures.craftingSide, roughness: 0.78 });
  const ctBot = new THREE.MeshStandardMaterial({ map: textures.oakPlanks, roughness: 0.85 });
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.08, 1.08), [
    ctSide,
    ctSide,
    ctTop,
    ctBot,
    ctSide,
    ctSide,
  ]);
  table.position.set(0, 0.54, 0);
  table.castShadow = true;
  table.receiveShadow = true;
  group.add(table);

  // Glowing lit Furnace on left (-1.55, 0.5, -1.1) angled toward center
  const fSide = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.82 });
  const fFront = new THREE.MeshStandardMaterial({
    map: textures.furnaceFront,
    emissive: '#ff8a1f',
    emissiveMap: textures.furnaceFrontEmissive,
    emissiveIntensity: 2.2,
    roughness: 0.65,
  });
  const furnace = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), [
    fSide,
    fSide,
    fSide,
    fSide,
    fFront,
    fSide,
  ]);
  furnace.position.set(-1.55, 0.525, -1.05);
  furnace.rotation.y = 0.52;
  furnace.castShadow = true;
  group.add(furnace);

  // Hanging golden Lantern on right
  const lMat = new THREE.MeshStandardMaterial({
    map: textures.lanternSide,
    emissive: '#ffbe42',
    emissiveMap: textures.lanternEmissive,
    emissiveIntensity: 2.4,
    roughness: 0.35,
  });
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.42), lMat);
  lantern.position.set(1.5, 2.25, -0.55);
  group.add(lantern);
  const chain = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 2.6, 0.06),
    new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.4 }),
  );
  chain.position.set(1.5, 3.8, -0.55);
  group.add(chain);

  // Warm forge & cool emerald split lights + forging burst light
  const furnaceLight = new THREE.PointLight('#ff8c2b', 9, 12, 1.5);
  furnaceLight.position.set(-1.1, 0.9, -0.2);
  const lanternLight = new THREE.PointLight('#ffd275', 6.5, 10, 1.5);
  lanternLight.position.set(1.3, 2.1, -0.2);
  const rimEm = new THREE.PointLight('#14ff92', 6.5, 11, 1.5);
  rimEm.position.set(0, 2.0, -2.5);
  const burstLight = new THREE.PointLight('#68ffff', 0, 10, 1.4);
  burstLight.position.set(0, 1.85, 0.15);
  group.add(furnaceLight, lanternLight, rimEm, burstLight);

  // 3D voxel crafting recipe ingredients (Diamond, Diamond, Stick — classic Minecraft sword!)
  const gem1 = createDiamondGem(1.05);
  const gem2 = createDiamondGem(1.05);
  const stick = createOakStick(1.1);
  group.add(gem1, gem2, stick);

  // Radiant enchanted 3D Diamond Sword forged at t = 10.00s (F300)
  const forgedSword = createDiamondSword(0.78, true);
  // Orient blade pointing heroically straight up (45deg default -> +45deg Z)
  forgedSword.rotation.set(0, 0, Math.PI * 0.25);
  forgedSword.visible = false;
  group.add(forgedSword);

  // Expanding enchant glow ring over crafting table
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.32, 0.92, 1.0),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.25, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 1.12, 0);
  group.add(ring);

  // Vertical bright forge pillar halo sprite
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: '#a8ffff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.position.set(0, 1.7, 0);
  group.add(halo);

  // Swirling enchant sparkles (64)
  const spCount = 64;
  const spSeeds = Array.from({ length: spCount }, (_, i) => ({
    angle: (i / spCount) * Math.PI * 2 * 3,
    rad: 0.28 + (i % 7) * 0.085,
    speed: 3.5 + (i % 5) * 0.9,
    hSpeed: 1.4 + (i % 6) * 0.45,
    size: 0.045 + (i % 4) * 0.018,
    gold: i % 3 === 0,
  }));
  const spCyan = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.3, 2.6) }),
    spCount,
  );
  const spGold = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 0.8) }),
    spCount,
  );
  spCyan.frustumCulled = false;
  spGold.frustumCulled = false;
  group.add(spCyan, spGold);

  return {
    group,
    update: (t: number) => {
      // Flicker furnace warmth
      const flick = 0.88 + Math.sin(t * 23) * 0.07 + Math.cos(t * 37) * 0.05;
      furnaceLight.intensity = 9.0 * flick;
      fFront.emissiveIntensity = 1.4 * flick;

      const forgeTime = 10.0; // F300 Beat 21

      // Phase 1: Drop 3 ingredients onto 3x3 crafting grid (9.52..9.98s)
      const pre = t < forgeTime;
      gem1.visible = pre;
      gem2.visible = pre;
      stick.visible = pre;
      if (pre) {
        const converge = clamp((t - 9.88) / 0.12, 0, 1);
        const placeItem = (
          obj: THREE.Group,
          dropStart: number,
          tx: number,
          tz: number,
          spin: number,
        ) => {
          const p = clamp((t - dropStart) / 0.14, 0, 1);
          const ep = easeOutCubic(p);
          const cx = tx * (1 - converge);
          const cz = tz * (1 - converge);
          const cy = 1.24 + (1 - ep) * 1.45 + Math.sin(t * 10 + spin) * 0.04 + converge * 0.42;
          obj.position.set(cx, cy, cz);
          obj.rotation.set(Math.PI * 0.25 * (1 - converge), t * 4.5 + spin, 0);
          const sc = (0.1 + ep * 0.95) * (1 - converge * 0.55);
          obj.scale.setScalar(sc);
        };
        placeItem(gem1, 9.52, -0.02, -0.28, 0);
        placeItem(gem2, 9.64, 0.02, 0.0, 2.1);
        placeItem(stick, 9.76, 0.0, 0.28, 4.2);
      }

      // Phase 2: Forged sword erupts upward at t = 10.00s!
      const dt = t - forgeTime;
      if (dt >= 0) {
        const rise = easeOutBack(clamp(dt / 0.26, 0, 1), 1.45);
        forgedSword.visible = true;
        // Shift slightly left-up as Ayrux's hand reaches in at the end of Shot 6
        const snatch = clamp((dt - 0.3) / 0.18, 0, 1);
        forgedSword.position.set(
          -snatch * 0.14,
          1.12 + rise * 0.36 + snatch * 0.12,
          0.02 + snatch * 0.14,
        );
        forgedSword.rotation.set(
          -0.1 * snatch,
          (1 - easeOutCubic(clamp(dt / 0.35, 0, 1))) * Math.PI * 2.0 + 0.32,
          Math.PI * 0.25 - snatch * 0.22,
        );
        forgedSword.scale.setScalar(0.35 + easeOutExpo(clamp(dt / 0.14, 0, 1)) * 0.72);

        const burst = Math.exp(-dt * 6.5);
        burstLight.intensity = 2.5 + burst * 8;
        ring.scale.setScalar(0.5 + easeOutCubic(clamp(dt / 0.42, 0, 1)) * 4.0);
        ringMat.opacity = clamp(1 - dt / 0.4, 0, 1) * 0.45;
        const hm = halo.material as THREE.SpriteMaterial;
        hm.opacity = 0.08 + burst * 0.22;
        const hs = 0.95 + burst * 1.15;
        halo.scale.set(hs, hs * 1.35, 1);
      } else {
        forgedSword.visible = false;
        const charge = clamp((t - 9.82) / 0.18, 0, 1);
        burstLight.intensity = charge * 10;
        ringMat.opacity = 0;
        (halo.material as THREE.SpriteMaterial).opacity = charge * 0.3;
        halo.scale.setScalar(0.35 + charge * 1.1);
      }

      // Swirling enchant sparkles
      const spAlpha = dt >= -0.25 ? clamp(1 - dt / 0.58, 0, 1) : 0;
      const showSp = spAlpha > 0.01;
      spCyan.visible = showSp;
      spGold.visible = showSp;
      if (showSp) {
        const local = Math.max(0, dt + 0.25);
        for (let i = 0; i < spCount; i++) {
          const s = spSeeds[i];
          const expand = dt >= 0 ? 1 + easeOutCubic(clamp(dt / 0.38, 0, 1)) * 2.2 : 1 - (t - 9.75) * 2.2;
          const a = s.angle + local * s.speed;
          const r = Math.max(0.06, s.rad * expand);
          const y = 1.15 + ((local * s.hSpeed + i * 0.08) % 1.9);
          _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          _dummy.rotation.set(t * 9, t * 7 + i, 0);
          const sc = s.size * spAlpha * (0.7 + Math.sin(t * 25 + i) * 0.35);
          _dummy.scale.setScalar(sc);
          _dummy.updateMatrix();
          if (s.gold) {
            spGold.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0.0001);
            _dummy.updateMatrix();
            spCyan.setMatrixAt(i, _dummy.matrix);
          } else {
            spCyan.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0.0001);
            _dummy.updateMatrix();
            spGold.setMatrixAt(i, _dummy.matrix);
          }
        }
        spCyan.instanceMatrix.needsUpdate = true;
        spGold.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
