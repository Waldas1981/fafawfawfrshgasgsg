import * as THREE from 'three';
import { clamp, easeOutCubic, mulberry32 } from '../../data/timeline';
import {
  createCreeperRig,
  createEndermanRig,
  createZombieRig,
  type CreeperRig,
  type ZombieRig,
} from '../mobRigs';
import type { BlockTexturePack } from '../textures';
import {
  createBlockPalette,
  createMinecraftLantern,
  createMinecraftTorch,
  VoxelWorld,
} from './voxelHelpers';

export interface FightStage {
  group: THREE.Group;
  creeper: CreeperRig;
  zombie: ZombieRig;
  update: (t: number) => void;
}

const SLASH_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Sleek smooth Mine-imator 2.0 tapered glowing crescent sword-slash arc (razor-sharp leading edge!)
const SLASH_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    float head = uProgress * 1.18;
    float tail = max(0.0, head - 0.78);
    float span = max(0.001, head - tail);
    float s = (vUv.x - tail) / span;
    if (s <= 0.0 || s >= 1.0) discard;
    // Crisp crescent taper (thickest near leading third, needle points at both ends)
    float taper = sin(pow(s, 0.72) * 3.14159);
    float innerEdge = 0.96 - taper * 0.62;
    float inMask = smoothstep(innerEdge - 0.04, innerEdge + 0.09, vUv.y);
    float outMask = 1.0 - smoothstep(0.95, 1.0, vUv.y);
    float body = inMask * outMask;
    if (body < 0.01) discard;
    float leadEdge = smoothstep(0.78, 0.94, vUv.y) * smoothstep(0.15, 0.85, s);
    float streak = 0.82 + 0.18 * sin(vUv.y * 42.0 - s * 18.0);
    float alpha = body * streak * uFade * (0.35 + 0.65 * taper) * 0.92;
    vec3 goldTail = vec3(1.0, 0.68, 0.16);
    vec3 cyanCore = vec3(0.18, 0.94, 1.0);
    vec3 whiteHot = vec3(1.35, 1.4, 1.45);
    vec3 col = mix(goldTail, cyanCore, smoothstep(0.1, 0.72, s));
    col = mix(col, whiteHot, leadEdge);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSlashArcGeometry(): THREE.BufferGeometry {
  const segs = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const startAngle = Math.PI * 0.74;
  const endAngle = -Math.PI * 0.34;
  const rIn = 1.18;
  const rOut = 2.02;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = startAngle + (endAngle - startAngle) * u;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(ca * rIn, sa * rIn, 0, ca * rOut, sa * rOut, 0);
    uvs.push(u, 0, u, 1);
    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createFightStage(textures: BlockTexturePack): FightStage {
  const group = new THREE.Group();
  const palette = createBlockPalette(textures);
  const world = new VoxelWorld();
  const rand = mulberry32(9090);

  // Dramatic Minecraft Nether-Bastion / Obsidian Fortress Bridge (shifted -0.5 so y=0 top is at y=0.0)
  for (let x = -7; x <= 8; x++) {
    for (let z = -2; z <= 2; z++) {
      const isEdge = Math.abs(z) === 2;
      const blk = isEdge
        ? (x % 3 === 0 ? 'gilded_blackstone' : 'obsidian')
        : rand() < 0.14
          ? 'crying_obsidian'
          : 'blackstone_bricks';
      world.set(x, 0, z, blk);
      world.set(x, -1, z, 'blackstone_bricks');
    }
  }
  // Low rear bridge crenellations (keep center x = 0..2 open so Nether Portal reads cleanly!)
  for (let x = -6; x <= 7; x += 2) {
    if (x === 0 || x === 2) continue;
    world.set(x, 1, -2, x % 4 === 0 ? 'gilded_blackstone' : 'blackstone_bricks');
  }
  // Tall flanking bastion bridge pillars with crying obsidian inlays
  for (const px of [-4, 4]) {
    for (let y = -3; y <= 5; y++) {
      world.set(px, y, -2, y === 3 ? 'crying_obsidian' : y === 5 ? 'gilded_blackstone' : 'obsidian');
    }
  }

  // Far basalt fortress cliff wall & towering Obsidian Nether Portal archway (z = -8)
  for (let x = -11; x <= 11; x++) {
    const ch = 6 + Math.floor(Math.sin(x * 0.55) * 2.5 + rand() * 2.5);
    for (let y = -4; y <= ch; y++) {
      // Carve arch opening for Nether Portal around x = -1..3, y = 0..5
      if (x >= -1 && x <= 3 && y >= 0 && y <= 5) continue;
      // Carve twin vertical lava-fall channels at x = -6 and x = 7
      if ((x === -6 || x === 7) && y >= -3 && y <= ch - 1) continue;
      world.set(x, y, -8, rand() < 0.18 ? 'netherrack' : rand() < 0.12 ? 'gilded_blackstone' : 'blackstone_bricks');
    }
  }
  // Iconic rectangular Minecraft Nether Portal obsidian + crying obsidian frame!
  for (let x = -2; x <= 4; x++) {
    world.set(x, -1, -7, 'obsidian');
    world.set(x, 6, -7, x === 1 ? 'crying_obsidian' : 'obsidian');
  }
  for (let y = 0; y <= 5; y++) {
    world.set(-2, y, -7, y === 2 ? 'crying_obsidian' : 'obsidian');
    world.set(4, y, -7, y === 3 ? 'crying_obsidian' : 'obsidian');
  }
  // Far pillar platform for the Enderman silhouette
  for (let y = -4; y <= -1; y++) world.set(5, y, -5, 'obsidian');

  const worldMesh = world.build(palette, true, true);
  worldMesh.position.y = -0.5;
  group.add(worldMesh);

  // Swirling glowing purple-magenta Minecraft Nether Portal plane!
  const portalTex = textures.netherPortal.clone();
  portalTex.needsUpdate = true;
  portalTex.repeat.set(2, 2.4);
  const portalMat = new THREE.MeshBasicMaterial({
    map: portalTex,
    color: new THREE.Color(0.88, 0.42, 1.18),
    transparent: true,
    opacity: 0.86,
  });
  const portalPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.2), portalMat);
  portalPlane.position.set(1.0, 2.5, -7.0);
  group.add(portalPlane);

  const portalLight = new THREE.PointLight('#c084fc', 5.5, 14, 1.6);
  portalLight.position.set(1.0, 2.8, -5.0);
  group.add(portalLight);

  // Hanging glowing cyan Minecraft Soul Lanterns & torches on the bridge pillars!
  const soulL = createMinecraftLantern(textures, 1.1, true);
  soulL.position.set(-3.2, 3.8, -1.6);
  const soulR = createMinecraftLantern(textures, 1.1, true);
  soulR.position.set(3.2, 3.8, -1.6);
  group.add(soulL, soulR);

  const soulGlow = new THREE.PointLight('#22d3ee', 3.8, 9, 1.7);
  soulGlow.position.set(-2.6, 3.2, -1.0);
  group.add(soulGlow);

  const t1 = createMinecraftTorch(textures); t1.position.set(-2, 1.5, -2);
  const t2 = createMinecraftTorch(textures); t2.position.set(2, 1.5, -2);
  group.add(t1, t2);

  // Shimmering glowing Minecraft lava lake below + twin lava waterfalls!
  const lavaTex = textures.lava.clone();
  lavaTex.needsUpdate = true;
  lavaTex.repeat.set(12, 10);
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex, color: new THREE.Color(1.05, 0.72, 0.45) });
  const lavaLake = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), lavaMat);
  lavaLake.rotation.x = -Math.PI / 2;
  lavaLake.position.set(0, -3.5, -4);
  group.add(lavaLake);

  const lavaFallTex = textures.lava.clone();
  lavaFallTex.needsUpdate = true;
  lavaFallTex.repeat.set(1, 7);
  const lavaFallMat = new THREE.MeshBasicMaterial({ map: lavaFallTex, color: new THREE.Color(1.08, 0.76, 0.48) });
  const lf1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 11.5, 0.8), lavaFallMat);
  lf1.position.set(-6, 1.5, -7.8);
  const lf2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 11.5, 0.8), lavaFallMat);
  lf2.position.set(7, 1.5, -7.8);
  group.add(lf1, lf2);

  const lavaUpLight = new THREE.PointLight('#ff5714', 4.6, 16, 1.5);
  lavaUpLight.position.set(0.5, -1.2, -4.5);
  group.add(lavaUpLight);

  // Iconic Minecraft mobs!
  const creeper = createCreeperRig(textures);
  creeper.root.position.set(1.15, 0, -0.05);
  creeper.root.rotation.y = -Math.PI * 0.34; // angled toward both Ayrux & camera so iconic sad face reads clearly!
  group.add(creeper.root);

  const zombie = createZombieRig(textures);
  zombie.root.position.set(2.55, 0, -0.95);
  zombie.root.rotation.y = -Math.PI * 0.44;
  group.add(zombie.root);

  // Menacing Enderman silhouette on the far pillar watching with glowing magenta pixel eyes!
  const enderman = createEndermanRig();
  enderman.position.set(5.0, -1.0, -5.0);
  enderman.rotation.y = -0.62;
  group.add(enderman);

  // Pixelated Minecraft sweeping sword-slash arc!
  const slashUniforms = {
    uProgress: { value: 0 },
    uFade: { value: 0 },
  };
  const slashMesh = new THREE.Mesh(
    createSlashArcGeometry(),
    new THREE.ShaderMaterial({
      vertexShader: SLASH_VERT,
      fragmentShader: SLASH_FRAG,
      uniforms: slashUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  slashMesh.position.set(-0.28, 1.15, 0.22);
  slashMesh.rotation.set(0.18, 0.22, -0.32);
  group.add(slashMesh);

  // Authentic Minecraft white-gold crit pixel cross-sparks on sword impact (t = 11.00s)!
  const critCount = 32;
  const crits: THREE.Sprite[] = [];
  const critVel: Array<{ vx: number; vy: number; vz: number }> = [];
  const rC = mulberry32(8181);
  for (let i = 0; i < critCount; i++) {
    const sm = new THREE.SpriteMaterial({
      map: i % 4 === 0 ? textures.particleFlame : textures.particleSpark,
      color: i % 3 === 0 ? '#67e8f9' : '#fef08a',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    group.add(sp);
    crits.push(sp);
    critVel.push({
      vx: 1.4 + (rC() - 0.25) * 6.5,
      vy: 0.8 + rC() * 4.8,
      vz: (rC() - 0.5) * 4.2,
    });
  }

  // Rising ambient pixel fire embers drifting up from the lava lake
  const emberCount = 45;
  const emberPos = new Float32Array(emberCount * 3);
  const emberBase = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberBase[i * 3] = (rC() - 0.5) * 14;
    emberBase[i * 3 + 1] = -2.5 + rC() * 8;
    emberBase[i * 3 + 2] = -6.5 + rC() * 9;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  group.add(
    new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({
        map: textures.particleFlame,
        alphaTest: 0.25,
        size: 0.26,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );

  return {
    group,
    creeper,
    zombie,
    update: (t) => {
      lavaTex.offset.set(t * 0.06, t * 0.04);
      lavaFallTex.offset.set(0, t * 0.95);
      portalTex.offset.set(Math.sin(t * 1.4) * 0.15, t * 0.45);

      for (let i = 0; i < emberCount; i++) {
        emberPos[i * 3] = emberBase[i * 3] + Math.sin(t * 2.2 + i) * 0.35;
        emberPos[i * 3 + 1] = ((emberBase[i * 3 + 1] + t * 2.4 + 3) % 9) - 2.5;
        emberPos[i * 3 + 2] = emberBase[i * 3 + 2];
      }
      emberGeo.attributes.position.needsUpdate = true;

      const lt = clamp(t - 10.5, 0, 1.0);
      const hitDt = t - 11.0;

  // Subtle readable Minecraft crimson hurt flash (keeps iconic Creeper green & dark face clear!)
      if (hitDt < 0) {
        const swell = clamp((lt - 0.12) / 0.38, 0, 1);
        const blink = Math.sin(t * 36) > 0 ? swell * 0.65 : 0;
        creeper.setState(t, swell, blink, 0);
        creeper.root.position.set(1.38 - lt * 0.18, 0, -0.05);
        creeper.root.rotation.z = 0;
      } else {
        const kb = easeOutCubic(clamp(hitDt / 0.35, 0, 1));
        const hurt = hitDt < 0.26 ? (1 - hitDt / 0.26) * 0.55 : 0;
        creeper.setState(t, 0.16 * (1 - kb), 0, hurt);
        creeper.root.position.set(1.28 + kb * 1.45, Math.sin(kb * Math.PI) * 0.48, -0.05 - kb * 0.45);
        creeper.root.rotation.z = -kb * 0.32;
      }

      // Zombie lunging menacingly forward
      zombie.root.position.x = 2.6 - lt * 0.35 + (hitDt > 0 ? easeOutCubic(clamp(hitDt / 0.35, 0, 1)) * 0.4 : 0);
      zombie.head.rotation.z = Math.sin(t * 7) * 0.08;
      zombie.leftLeg.rotation.x = Math.sin(t * 9) * 0.35;
      zombie.rightLeg.rotation.x = -Math.sin(t * 9) * 0.35;

      // Pixelated sword slash arc (10.94..11.28s)
      const sp = clamp((t - 10.94) / 0.26, 0, 1);
      if (t >= 10.94 && t <= 11.32) {
        slashMesh.visible = true;
        slashUniforms.uProgress.value = easeOutCubic(sp);
        slashUniforms.uFade.value = 1 - clamp((t - 11.12) / 0.2, 0, 1);
      } else {
        slashMesh.visible = false;
        slashUniforms.uFade.value = 0;
      }

      // Crit pixel cross-sparks on impact (11.00s)
      crits.forEach((s, i) => {
        const sm = s.material as THREE.SpriteMaterial;
        if (hitDt < 0 || hitDt > 0.45) {
          sm.opacity = 0;
        } else {
          const p = hitDt / 0.45;
          const v = critVel[i];
          s.position.set(0.95 + v.vx * hitDt, Math.max(0.1, 1.15 + v.vy * hitDt - 9.0 * hitDt * hitDt), 0.1 + v.vz * hitDt);
          const sc = (0.2 + (i % 3) * 0.07) * (1 - p * 0.65);
          s.scale.set(sc, sc, 1);
          sm.opacity = (1 - p) * 0.96;
        }
      });
    },
  };
}
