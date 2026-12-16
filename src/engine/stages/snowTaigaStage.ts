import * as THREE from 'three';
import { mulberry32 } from '../../data/timeline';
import type { MidnightTexturePack } from '../midnightTextures';
import type { ThemePreset } from '../types';
import { buildVoxelWord, type VoxelWord } from '../voxelFont';
import { VoxelBucket, VoxelWorld, type BlockDef, type BlockPalette } from './voxelHelpers';

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uMoonDir;
  uniform float uMoonGlow;
  varying vec3 vWorldDir;
  void main() {
    vec3 d = normalize(vWorldDir);
    float h = clamp(d.y, -0.2, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, max(0.0, h)));
    col = mix(col, uZenith, smoothstep(0.22, 0.72, max(0.0, h)));
    // Tight vivid atmospheric cobalt-blue glow hugging the square full moon (leaves upper sky rich midnight-black!)
    float mDot = max(0.0, dot(d, normalize(uMoonDir)));
    col += vec3(0.18, 0.38, 0.78) * pow(mDot, 16.0) * 0.42 * uMoonGlow;
    col += vec3(0.45, 0.68, 0.98) * pow(mDot, 52.0) * 0.58 * uMoonGlow;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function createTaigaPalette(textures: MidnightTexturePack): BlockPalette {
  const mk = (map: THREE.Texture, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.92,
      metalness: 0.0,
      vertexColors: true,
      ...extra,
    });
  const materials: Record<string, THREE.MeshStandardMaterial> = {
    snow: mk(textures.snowBlock, { roughness: 0.88 }),
    snowGrassSide: mk(textures.snowGrassSide, { roughness: 0.92 }),
    dirt: mk(textures.dirt, { roughness: 0.96 }),
    spruceLogSide: mk(textures.spruceLogSide, { roughness: 0.94 }),
    spruceLogTop: mk(textures.spruceLogTop, { roughness: 0.94 }),
    spruceLeaves: mk(textures.spruceLeaves, { roughness: 0.92, alphaTest: 0.42, side: THREE.DoubleSide }),
    stone: mk(textures.stone, { roughness: 0.9 }),
    cobble: mk(textures.cobble, { roughness: 0.92 }),
    deepslate: mk(textures.deepslate, { roughness: 0.9 }),
    deepslateBricks: mk(textures.deepslateBricks, { roughness: 0.88 }),
  };
  const solid = (k: string): BlockDef => ({ top: k, bottom: k, side: k, opaque: true });
  const defs: Record<string, BlockDef> = {
    snow: solid('snow'),
    snow_grass: { top: 'snow', bottom: 'dirt', side: 'snowGrassSide', opaque: true },
    dirt: solid('dirt'),
    spruce_log: { top: 'spruceLogTop', bottom: 'spruceLogTop', side: 'spruceLogSide', opaque: true },
    spruce_leaves: { top: 'spruceLeaves', bottom: 'spruceLeaves', side: 'spruceLeaves', opaque: false, cutout: true },
    stone: solid('stone'),
    cobble: solid('cobble'),
    deepslate: solid('deepslate'),
    deepslate_bricks: solid('deepslateBricks'),
  };
  return {
    defs,
    materials,
    dispose: () => {
      for (const m of Object.values(materials)) m.dispose();
    },
  };
}

/**
 * Places an authentic vanilla Minecraft multi-tiered Spruce tree (alternating diamond/plus
 * needle crowns — NOT chunky solid blobs!) matching the crisp silhouettes in image-2!
 */
function placeAuthenticSpruce(
  world: VoxelWorld,
  cx: number,
  baseY: number,
  cz: number,
  height: number,
  mega = false,
): void {
  if (mega) {
    for (let y = 0; y < height; y++) {
      world.set(cx, baseY + y, cz, 'spruce_log');
      world.set(cx + 1, baseY + y, cz, 'spruce_log');
      world.set(cx, baseY + y, cz + 1, 'spruce_log');
      world.set(cx + 1, baseY + y, cz + 1, 'spruce_log');
    }
    const top = baseY + height;
    const crown = Math.max(5, height - 3);
    for (let tier = 0; tier <= crown; tier++) {
      const y = top - tier;
      const r = tier === 0 ? 1 : tier % 3 === 1 ? 1 : tier % 3 === 2 ? 2 : 3;
      const maxD = r + 1;
      for (let dx = -r; dx <= r + 1; dx++) {
        for (let dz = -r; dz <= r + 1; dz++) {
          const ax = dx <= 0 ? -dx : dx - 1;
          const az = dz <= 0 ? -dz : dz - 1;
          if (ax + az > maxD) continue;
          if ((dx === 0 || dx === 1) && (dz === 0 || dz === 1) && y < top) continue;
          if (!world.has(cx + dx, y, cz + dz)) world.set(cx + dx, y, cz + dz, 'spruce_leaves');
        }
      }
    }
    world.set(cx, top + 1, cz, 'spruce_leaves');
    return;
  }

  for (let y = 0; y < height; y++) world.set(cx, baseY + y, cz, 'spruce_log');
  const top = baseY + height;
  // Classic vanilla alternating tapered tiers: 0, 1, 2, 1, 2, 3, 2, 1...
  const crown = Math.max(4, height - 2);
  let r = 0;
  let maxR = 1;
  let minR = 0;
  for (let tier = 0; tier <= crown; tier++) {
    const y = top - tier;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (dx === 0 && dz === 0 && y < top) continue;
        if (r > 0 && Math.abs(dx) === r && Math.abs(dz) === r) continue;
        if (r >= 3 && Math.abs(dx) + Math.abs(dz) > 4) continue;
        if (!world.has(cx + dx, y, cz + dz)) world.set(cx + dx, y, cz + dz, 'spruce_leaves');
      }
    }
    if (r >= maxR) {
      r = minR;
      minR = 1;
      maxR = Math.min(3, maxR + 1);
    } else {
      r++;
    }
  }
  // Pointed single-block spire tip + small plus
  world.set(cx, top + 1, cz, 'spruce_leaves');
}

function createCrossedPlant(
  tex: THREE.Texture,
  size: number,
  x: number,
  yBottom: number,
  z: number,
  rotY = 0,
): THREE.Group {
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.9,
    color: '#c2dec8',
    emissive: new THREE.Color('#0c1f16'),
    emissiveIntensity: 0.55,
  });
  const g = new THREE.Group();
  g.position.set(x, yBottom + size * 0.5, z);
  g.rotation.y = rotY;
  const geo = new THREE.PlaneGeometry(size, size);
  const p1 = new THREE.Mesh(geo, mat);
  p1.rotation.y = Math.PI * 0.25;
  p1.receiveShadow = true;
  const p2 = new THREE.Mesh(geo, mat);
  p2.rotation.y = -Math.PI * 0.25;
  p2.receiveShadow = true;
  g.add(p1, p2);
  return g;
}

function createTaglineTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  const label = (text || 'A MINECRAFT CHANNEL').trim().toUpperCase().slice(0, 38);
  const spaced = Array.from(label).join('  ');

  ctx.font = '600 28px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(spaced).width;

  // Whisper-thin hairline rules flanking the tracked subtitle
  const lineW = Math.min(180, Math.max(40, (920 - tw) * 0.32));
  ctx.strokeStyle = 'rgba(210, 228, 250, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(512 - tw / 2 - 28 - lineW, 48);
  ctx.lineTo(512 - tw / 2 - 28, 48);
  ctx.moveTo(512 + tw / 2 + 28, 48);
  ctx.lineTo(512 + tw / 2 + 28 + lineW, 48);
  ctx.stroke();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#dce8f8';
  ctx.fillText(spaced, 512, 48);

  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface SnowTaigaStage {
  group: THREE.Group;
  moonPos: THREE.Vector3;
  moonLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  lanternLight: THREE.PointLight;
  redstoneLight: THREE.PointLight;
  titleLight: THREE.DirectionalLight;
  titleGroup: THREE.Group;
  blackoutSphere: THREE.Mesh;
  rebuildTitle: (name: string, uppercase: boolean, tagline: string, theme: ThemePreset) => void;
  update: (opts: {
    t: number;
    moonAzimuth?: number;
    moonElevation?: number;
    moonGlow?: number;
    showLantern?: boolean;
    lanternIntensity?: number;
    redstoneProgress?: number; // 0..1 wave lighting up redstone trail (Shot 5)
    snowBurstT?: number; // >= 0 triggers pixelated boot-crunch snow cubes
    showBlackout?: boolean;
    showTitle?: boolean;
    titleRevealP?: number; // 0..1 push-in settle on drop
    titleOpacity?: number;
    taglineOpacity?: number;
    titlePos?: [number, number, number];
    titleScale?: number;
    snowOpacity?: number;
  }) => void;
  dispose: () => void;
}

/**
 * Midnight Snowy Taiga Forest modeled directly after image-2:
 * - Authentic multi-tiered vanilla Minecraft spruce trees with alpha-cutout feathery needles
 * - Thin 1/8-block (0.125) vanilla snow layer sheets resting on every sky-exposed leaf block
 * - Smooth snow clearing catching crisp-soft diagonal moonlight canopy shadows
 * - Vanilla crossed fern & large_fern clusters along the foreground snow edge
 * - Towering glowing square full moon, soft blocky dark-blue translucent clouds, starry sky dome
 * - Layered drifting volumetric cold-blue mist sheets + crisp pixelated falling snowflakes
 * - Swinging warm vanilla Minecraft Lantern on a spruce fencepost (Shot 4 warm-vs-cool contrast!)
 * - Crimson Redstone Dust trail + snow-powder impact cubes (Shot 5)
 * - Minimalist frosted 3D Minecraft voxel AYRUX title reveal (Shot 8)
 */
export function createSnowTaigaStage(
  textures: MidnightTexturePack,
  initialName: string,
  initialUpper: boolean,
  initialTagline: string,
  initialTheme: ThemePreset,
): SnowTaigaStage {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // --- 1. Midnight Sky Dome (pitch-black zenith -> crisp dark navy -> steel-blue misty horizon, exact image-2!) ---
  const skyUniforms = {
    uZenith: { value: new THREE.Color('#000002') },
    uMid: { value: new THREE.Color('#01040b') },
    uHorizon: { value: new THREE.Color('#0c1f3a') },
    uMoonDir: { value: new THREE.Vector3(0.4, 0.52, -0.75).normalize() },
    uMoonGlow: { value: 1.0 },
  };
  const skyMat = track(
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(210, 24, 16)), skyMat);
  group.add(skyDome);

  // Subtle crisp pixelated square stars in upper zenith
  const starCount = 190;
  const starArr = new Float32Array(starCount * 3);
  const sr = mulberry32(909);
  for (let i = 0; i < starCount; i++) {
    const theta = sr() * Math.PI * 2;
    const phi = 0.22 + sr() * (Math.PI * 0.42);
    const rad = 185;
    starArr[i * 3] = Math.cos(theta) * Math.sin(phi) * rad;
    starArr[i * 3 + 1] = Math.cos(phi) * rad;
    starArr[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * rad;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starArr, 3));
  const starMat = track(
    new THREE.PointsMaterial({
      color: '#cfe3ff',
      size: 1.15,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      fog: false,
    }),
  );
  group.add(new THREE.Points(starGeo, starMat));

  // --- 2. Giant Crisp Square Full Moon + Luminous Blue Halo (depthWrite: false so god-rays see depth ~1.0!) ---
  const moonPos = new THREE.Vector3(38, 44, -92);
  const moonMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.moon,
      color: new THREE.Color('#eef6ff').multiplyScalar(2.4),
      depthWrite: false,
      fog: false,
    }),
  );
  const moonMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(17.5, 17.5)), moonMat);
  moonMesh.position.copy(moonPos);
  moonMesh.lookAt(0, 2, 0);
  group.add(moonMesh);

  const moonHaloMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.softGlow,
      color: '#7ab0f2',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  const moonHalo = new THREE.Mesh(track(new THREE.PlaneGeometry(66, 66)), moonHaloMat);
  moonHalo.position.copy(moonPos);
  moonHalo.lookAt(0, 2, 0);
  group.add(moonHalo);

  // Soft blocky dark-blue translucent 3D Minecraft clouds drifting near the moon & forest line
  const cloudGroup = new THREE.Group();
  const cloudMat = track(
    new THREE.MeshBasicMaterial({
      color: '#1b3152',
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      fog: false,
    }),
  );
  const cr = mulberry32(313);
  const clouds: Array<{ mesh: THREE.Mesh; baseX: number; speed: number }> = [];
  for (let i = 0; i < 18; i++) {
    const cw = 8 + Math.floor(cr() * 14);
    const cd = 5 + Math.floor(cr() * 8);
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(cw, 1.8, cd)), cloudMat);
    const bx = -75 + cr() * 150;
    const by = 22 + cr() * 14;
    const bz = -58 - cr() * 52;
    m.position.set(bx, by, bz);
    cloudGroup.add(m);
    clouds.push({ mesh: m, baseX: bx, speed: 0.25 + cr() * 0.35 });
  }
  group.add(cloudGroup);

  // --- 3. VoxelWorld Snowy Taiga Terrain + Authentic Tiered Spruce Trees ---
  const palette = track(createTaigaPalette(textures));
  const world = new VoxelWorld();
  const tr = mulberry32(555);

  const groundY = (x: number, z: number): number => {
    // Wide flat-ish clearing across center foreground (x=-10..11, z=-6..11) for clean moonlight shadows!
    const distClear = Math.hypot((x - 0.5) / 11.5, (z - 2.0) / 8.5);
    if (distClear < 1.0) return 0;
    // Gentle snowy taiga bank rising softly behind and flanking the clearing
    const rise = Math.max(0, distClear - 1.0);
    const n = Math.sin(x * 0.19 + z * 0.11) * 0.9 + Math.cos(x * 0.08 - z * 0.22) * 1.1;
    let h = Math.round(rise * 2.1 + n * Math.min(1, rise * 1.2));
    // Low craggy snowy overlook ridge on the mid-left-back for Shot 4!
    const ridgeD = Math.hypot((x + 6.5) / 3.2, (z + 6.5) / 2.8);
    if (ridgeD < 1.0) h = Math.max(h, 2);
    return Math.max(0, Math.min(6, h));
  };

  const leafCoords: Array<[number, number, number]> = [];
  for (let x = -28; x <= 28; x++) {
    for (let z = -34; z <= 16; z++) {
      const h = groundY(x, z);
      for (let y = -1; y < h; y++) {
        const isRidgeEdge = h >= 2 && x >= -11 && x <= -2 && z >= -10 && z <= -3;
        world.set(x, y, z, isRidgeEdge ? (tr() > 0.45 ? 'cobble' : 'stone') : 'dirt');
      }
      const topIsStone = h >= 2 && x >= -11 && x <= -2 && z >= -10 && z <= -3 && tr() > 0.82;
      world.set(x, h, z, topIsStone ? 'stone' : 'snow');
    }
  }

  // Hand-curated hero framing + dense background spruce forest (clean jagged skyline & crisp moon windows!)
  const treeSpecs: Array<[number, number, number, boolean]> = [
    // Far-left & left-foreground towering hero framing trunks (exact image-2 left overhang!)
    [-7, 4, 11, true],
    [-10, -1, 10, false],
    [-12, -5, 11, false],
    [-10, -10, 11, true],
    // Central distant jagged spruce spires (low enough to reveal dark starry sky & moon above!)
    [-5, -11, 7, false],
    [-2, -13, 6, false],
    [2, -14, 6, false],
    // Moon-framing trees on upper-right (wide clean window so the crisp square white moon & god-rays blaze!)
    [6, -13, 5, false],
    [10, -9, 9, false],
    [12, -3, 11, true],
    [11, 4, 9, false],
    // Right-side shadow-caster tree (throws that dramatic diagonal spruce shadow across the foreground snow!)
    [9, 1, 9, false],
    [14, -10, 10, false],
    // Deep misty mid-ground & background spruce rows (receding cleanly into blue volumetric fog!)
    [-14, -13, 10, false],
    [-9, -16, 8, false],
    [-4, -18, 8, false],
    [-1, -21, 7, false],
    [4, -22, 6, false],
    [11, -17, 9, false],
    [14, -15, 10, false],
    [18, -12, 11, false],
    [-18, -8, 11, false],
    [-16, -1, 10, false],
    [-14, 6, 10, false],
    [-12, -23, 11, false],
    [-6, -25, 9, false],
    [3, -27, 8, false],
    [10, -25, 9, false],
    [17, -21, 11, false],
    [-20, -19, 12, false],
    [22, -6, 11, false],
    // Behind-camera trees for wide coverage
    [-12, 12, 10, false],
    [12, 12, 10, false],
  ];

  for (const [tx, tz, th, mega] of treeSpecs) {
    const by = groundY(tx, tz) + 1;
    placeAuthenticSpruce(world, tx, by, tz, th, mega);
  }

  // Build face-culled Smooth Lighting AO terrain & spruce trees
  const terrainGroup = world.build(palette, true, true);
  group.add(terrainGroup);

  // --- 4. Thin 1/8-block (0.125) vanilla SNOW LAYER sheets on every sky-exposed spruce leaf & top stone! ---
  const snowCapBucket = new VoxelBucket();
  for (let x = -28; x <= 28; x++) {
    for (let z = -34; z <= 16; z++) {
      for (let y = 1; y <= 24; y++) {
        const id = world.get(x, y, z);
        if (id === 'spruce_leaves' && !world.has(x, y + 1, z)) {
          snowCapBucket.add(x, y + 0.5 + 0.0625, z, 1.0, 0.125, 1.0);
          leafCoords.push([x, y, z]);
        }
      }
    }
  }
  const snowCapMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.snowBlock,
      roughness: 0.84,
      metalness: 0.0,
      color: '#e8f2fc',
    }),
  );
  const snowCaps = snowCapBucket.build(track(new THREE.BoxGeometry(1, 1, 1)), snowCapMat, false, true);
  group.add(snowCaps);

  // --- 5. Authentic vanilla crossed FERN & LARGE_FERN plants along the left clearing edge (image-2!) ---
  const fernPositions: Array<[number, number, boolean]> = [
    [-3.1, 4.7, true],
    [-2.5, 4.9, false],
    [-3.6, 3.9, true],
    [-2.0, 5.2, false],
    [-3.9, 5.1, false],
    [-4.3, 3.2, true],
    [-3.4, 2.5, false],
    [3.8, -5.2, false],
    [4.6, -4.6, true],
    [2.9, -4.8, false],
    [-2.4, -5.4, false],
    [-1.7, -5.8, true],
    [-7.4, -4.2, false],
  ];
  for (const [fx, fz, tall] of fernPositions) {
    const gy = groundY(Math.round(fx), Math.round(fz)) + 0.5;
    const rot = tr() * Math.PI;
    if (tall) {
      group.add(createCrossedPlant(textures.tallFernBottom, 0.88, fx, gy, fz, rot));
      group.add(createCrossedPlant(textures.tallFernTop, 0.88, fx, gy + 0.84, fz, rot));
    } else {
      group.add(createCrossedPlant(textures.fern, 0.72, fx, gy, fz, rot));
    }
  }

  // --- 6. Swinging warm vanilla Minecraft Lantern on a spruce fencepost (Shot 4 warm-vs-cool focal!) ---
  const lanternPost = new THREE.Group();
  const lx = -4.3;
  const lz = -4.2;
  const ly = groundY(Math.round(lx), Math.round(lz)) + 0.5;
  lanternPost.position.set(lx, ly, lz);
  const fenceMat = track(
    new THREE.MeshStandardMaterial({ map: textures.spruceLogSide, roughness: 0.94, color: '#8a623c' }),
  );
  const fPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 2.35, 0.24)), fenceMat);
  fPost.position.y = 1.175;
  fPost.castShadow = true;
  lanternPost.add(fPost);
  const fArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.2, 0.2)), fenceMat);
  fArm.position.set(0.38, 2.25, 0);
  fArm.castShadow = true;
  lanternPost.add(fArm);

  const lanternSwing = new THREE.Group();
  lanternSwing.position.set(0.76, 2.15, 0);
  lanternPost.add(lanternSwing);

  const ironMat = track(new THREE.MeshStandardMaterial({ map: textures.lanternTop, roughness: 0.6, metalness: 0.5 }));
  const chain = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.34, 0.06)), ironMat);
  chain.position.y = -0.17;
  lanternSwing.add(chain);

  const lantBodyMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.lanternSide,
      emissive: new THREE.Color('#ffaa38'),
      emissiveMap: textures.lanternEmissive,
      emissiveIntensity: 2.2,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );
  const lantTopCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.08, 0.28)), ironMat);
  lantTopCap.position.y = -0.36;
  const lantBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.4, 0.46, 0.4)),
    [lantBodyMat, lantBodyMat, ironMat, ironMat, lantBodyMat, lantBodyMat],
  );
  lantBody.position.y = -0.62;
  lantBody.castShadow = true;
  lanternSwing.add(lantTopCap, lantBody);

  const lantHaloMat = track(
    new THREE.SpriteMaterial({
      map: textures.softGlow,
      color: '#ffaa40',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const lantHalo = new THREE.Sprite(lantHaloMat);
  lantHalo.scale.set(2.4, 2.4, 1);
  lantHalo.position.y = -0.62;
  lanternSwing.add(lantHalo);

  const lanternLight = new THREE.PointLight('#ff9c33', 0, 10.5, 1.75);
  lanternLight.position.set(0, -0.68, 0);
  lanternSwing.add(lanternLight);
  lanternPost.visible = false;
  group.add(lanternPost);

  // --- 7. Glowing crimson Redstone Dust trail on snow + pixelated snow burst cubes (Shot 5!) ---
  const redstoneGroup = new THREE.Group();
  const redSegs: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 10; i++) {
    const rm = track(
      new THREE.MeshBasicMaterial({
        map: textures.redstoneDust,
        color: new THREE.Color('#30060a'),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );
    const tile = new THREE.Mesh(track(new THREE.PlaneGeometry(0.95, 0.95)), rm);
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(0.0 + Math.sin(i * 0.55) * 0.14, 0.515, 2.0 - i * 0.96);
    redstoneGroup.add(tile);
    redSegs.push(rm);
  }
  group.add(redstoneGroup);

  const redstoneLight = new THREE.PointLight('#ff1e30', 0, 5.5, 1.8);
  redstoneLight.position.set(0, 0.95, 1.5);
  group.add(redstoneLight);

  const burstCount = 22;
  const burstCubes: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; rx: number; rz: number }> = [];
  const burstGeo = track(new THREE.BoxGeometry(0.06, 0.06, 0.06));
  const burstMat = track(new THREE.MeshBasicMaterial({ color: '#c4def7' }));
  const burstGroup = new THREE.Group();
  const br = mulberry32(616);
  for (let i = 0; i < burstCount; i++) {
    const m = new THREE.Mesh(burstGeo, burstMat);
    const a = br() * Math.PI * 2;
    const spd = 0.9 + br() * 1.9;
    burstGroup.add(m);
    burstCubes.push({ mesh: m, vx: Math.cos(a) * spd, vy: 1.1 + br() * 1.8, vz: Math.sin(a) * spd, rx: (br() - 0.5) * 10, rz: (br() - 0.5) * 10 });
  }
  burstGroup.visible = false;
  group.add(burstGroup);

  // --- 8. Layered Drifting Cold-Blue Volumetric Mist Sheets (low velvety forest fog leaving the starry sky crisp!) ---
  const mistLayers: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; baseOp: number; mat: THREE.MeshBasicMaterial }> = [];
  const mistSpecs: Array<[number, number, number, number, number, number]> = [
    [0, 2.2, -5.5, 34, 5.5, 0.11],
    [-4, 2.9, -10.5, 42, 7.2, 0.15],
    [5, 3.6, -15.5, 50, 8.8, 0.17],
    [-2, 4.4, -21.0, 58, 10.2, 0.18],
    [6, 5.4, -27.5, 68, 12.0, 0.15],
  ];
  for (let i = 0; i < mistSpecs.length; i++) {
    const [mx, my, mz, mw, mh, op] = mistSpecs[i];
    const mMat = track(
      new THREE.MeshBasicMaterial({
        map: textures.mistPuff,
        color: '#34639e',
        transparent: true,
        opacity: op,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const plane = new THREE.Mesh(track(new THREE.PlaneGeometry(mw, mh)), mMat);
    plane.position.set(mx, my, mz);
    group.add(plane);
    mistLayers.push({ mesh: plane, baseX: mx, speed: 0.22 + i * 0.06, baseOp: op, mat: mMat });
  }

  // --- 9. 240 Crisp Pixelated Falling Snowflakes ---
  const snowCount = 240;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSeed = new Float32Array(snowCount * 4);
  const flr = mulberry32(808);
  for (let i = 0; i < snowCount; i++) {
    snowSeed[i * 4] = -16 + flr() * 32;
    snowSeed[i * 4 + 1] = flr() * 14;
    snowSeed[i * 4 + 2] = -16 + flr() * 28;
    snowSeed[i * 4 + 3] = 0.65 + flr() * 0.95;
  }
  const snowGeo = track(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = track(
    new THREE.PointsMaterial({
      color: '#dcebff',
      size: 0.095,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  group.add(new THREE.Points(snowGeo, snowMat));

  // --- 10. Pure-black occlusion sphere for Shot 7 "Eyes in the Dark" blackout beat ---
  const blackoutMat = track(new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.BackSide, fog: false }));
  const blackoutSphere = new THREE.Mesh(track(new THREE.SphereGeometry(2.6, 16, 12)), blackoutMat);
  blackoutSphere.visible = false;
  group.add(blackoutSphere);

  // --- 11. Minimalist Sleek 3D Minecraft Voxel "AYRUX" Title Reveal (Shot 8!) ---
  const titleGroup = new THREE.Group();
  titleGroup.visible = false;
  group.add(titleGroup);

  const titlePivot = new THREE.Group();
  titleGroup.add(titlePivot);

  let builtWord: VoxelWord | null = null;
  let tagTex: THREE.CanvasTexture | null = null;
  // Write depth on opaque tagline letters so DOF keeps "A MINECRAFT CHANNEL" razor-sharp while blurring distant trees!
  const tagMat = track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.18,
      opacity: 0,
      depthWrite: true,
      fog: false,
    }),
  );
  const tagMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(8.8, 0.82)), tagMat);
  tagMesh.position.set(0, -1.78, 0.2);
  titleGroup.add(tagMesh);

  // Subtle dark frosted mist backing gradient behind AYRUX for effortless phone readability
  const titleBackMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.softGlow,
      color: '#060c18',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      fog: false,
    }),
  );
  const titleBack = new THREE.Mesh(track(new THREE.PlaneGeometry(18, 8.5)), titleBackMat);
  titleBack.position.set(0, -0.25, -1.6);
  titleGroup.add(titleBack);

  const rebuildTitle = (name: string, uppercase: boolean, tagline: string, theme: ThemePreset) => {
    if (builtWord) {
      titlePivot.remove(builtWord.root);
      builtWord.dispose();
    }
    builtWord = buildVoxelWord(name, uppercase, theme);
    const fit = builtWord.totalWidth > 9.6 ? 9.6 / builtWord.totalWidth : 1.0;
    builtWord.root.scale.setScalar(fit);
    titlePivot.add(builtWord.root);

    if (tagTex) tagTex.dispose();
    tagTex = createTaglineTexture(tagline);
    tagMat.map = tagTex;
    tagMat.needsUpdate = true;
  };
  rebuildTitle(initialName, initialUpper, initialTagline, initialTheme);

  // --- 12. Dedicated Midnight Moonlight Lighting ---
  // Cool icy directional moonlight matching the upper-right square moon (casts soft diagonal spruce shadows on snow!)
  const moonLight = new THREE.DirectionalLight('#7cb0ee', 2.85);
  moonLight.position.set(18, 22, -24);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.left = -22;
  moonLight.shadow.camera.right = 22;
  moonLight.shadow.camera.top = 22;
  moonLight.shadow.camera.bottom = -22;
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 75;
  moonLight.shadow.bias = -0.0014;
  moonLight.shadow.normalBias = 0.065;
  moonLight.shadow.radius = 3.5;
  group.add(moonLight);

  // Deep moody cold-indigo hemisphere ambient (keeps shadowed snow readable deep slate-blue `#0c182a`, never pure ugly black!)
  const hemiLight = new THREE.HemisphereLight('#23416b', '#08101c', 1.15);
  group.add(hemiLight);

  // Subtle pale-blue silhouette rim light skimming Ayrux's blocky shoulders in the darkness
  const rimLight = new THREE.DirectionalLight('#9ec7f8', 0.85);
  rimLight.position.set(-10, 12, -16);
  group.add(rimLight);

  // Clean understated key light exclusively lighting the 3D AYRUX title letters from above-front in Shot 8
  const titleLight = new THREE.DirectionalLight('#e6f0ff', 0);
  titleLight.position.set(2, 6, 12);
  group.add(titleLight);

  return {
    group,
    moonPos,
    moonLight,
    hemiLight,
    rimLight,
    lanternLight,
    redstoneLight,
    titleLight,
    titleGroup,
    blackoutSphere,
    rebuildTitle,
    update: ({
      t,
      moonAzimuth = 0.39,
      moonElevation = 0.44,
      moonGlow = 1.0,
      showLantern = false,
      lanternIntensity = 6.2,
      redstoneProgress = 0,
      snowBurstT = -1,
      showBlackout = false,
      showTitle = false,
      titleRevealP = 1,
      titleOpacity = 1,
      taglineOpacity = 1,
      titlePos = [0, 3.0, 2.5],
      titleScale = 0.42,
      snowOpacity = 0.65,
    }) => {
      // Position giant square full moon & update sky glow direction
      const dist = 115;
      const mx = Math.sin(moonAzimuth) * Math.cos(moonElevation) * dist;
      const my = Math.sin(moonElevation) * dist;
      const mz = -Math.cos(moonAzimuth) * Math.cos(moonElevation) * dist;
      moonPos.set(mx, my, mz);
      moonMesh.position.copy(moonPos);
      moonMesh.lookAt(0, 2, 4);
      moonHalo.position.copy(moonPos);
      moonHalo.lookAt(0, 2, 4);
      skyUniforms.uMoonDir.value.copy(moonPos).normalize();
      skyUniforms.uMoonGlow.value = moonGlow;
      moonMat.color.set('#ffffff').multiplyScalar(5.8 * moonGlow);
      moonHaloMat.opacity = 0.5 * moonGlow;

      // Subtle cloud drift
      for (const c of clouds) {
        c.mesh.position.x = c.baseX + Math.sin(t * 0.08 * c.speed) * 4.5 + t * c.speed * 0.4;
      }

      // Mist drift
      for (let i = 0; i < mistLayers.length; i++) {
        const ml = mistLayers[i];
        ml.mesh.position.x = ml.baseX + Math.sin(t * ml.speed + i * 1.7) * 2.8;
        ml.mat.opacity = ml.baseOp * moonGlow;
      }

      // Pixelated drifting snow
      snowMat.opacity = snowOpacity;
      const sArr = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        const sx = snowSeed[i * 4];
        const sy = snowSeed[i * 4 + 1];
        const sz = snowSeed[i * 4 + 2];
        const sp = snowSeed[i * 4 + 3];
        const y = ((sy - t * 1.15 * sp) % 14 + 14) % 14 + 0.5;
        const x = sx - t * 0.35 * sp + Math.sin(t * 1.4 + i) * 0.22;
        sArr.setXYZ(i, x, y, sz + Math.cos(t * 1.1 + i * 0.7) * 0.14);
      }
      sArr.needsUpdate = true;

      // Swinging warm Minecraft Lantern (Shot 4)
      lanternPost.visible = showLantern;
      if (showLantern) {
        lanternSwing.rotation.z = Math.sin(t * 1.85) * 0.09;
        lanternSwing.rotation.x = Math.cos(t * 1.35) * 0.04;
        const lf = 0.92 + Math.sin(t * 11.4) * 0.05 + Math.sin(t * 19.7) * 0.03;
        lanternLight.intensity = lanternIntensity * lf;
        lantBodyMat.emissiveIntensity = 2.15 * lf;
        lantHaloMat.opacity = 0.42 * lf;
      } else {
        lanternLight.intensity = 0;
      }

      // Crimson Redstone Dust wave (Shot 5)
      if (redstoneProgress > 0.001) {
        let litCount = 0;
        for (let i = 0; i < redSegs.length; i++) {
          const threshold = i / redSegs.length;
          const lit = redstoneProgress > threshold ? Math.min(1, (redstoneProgress - threshold) * 8) : 0;
          if (lit > 0.2) litCount++;
          redSegs[i].opacity = 0.35 + lit * 0.65;
          redSegs[i].color.set('#220306').lerp(new THREE.Color('#ff0a1e'), lit).multiplyScalar(0.9 + lit * 0.55);
        }
        redstoneLight.intensity = litCount > 0 ? 3.2 : 0;
        redstoneLight.position.z = 2.0 - Math.min(1, redstoneProgress) * 8.0;
      } else {
        for (const rm of redSegs) rm.opacity = 0;
        redstoneLight.intensity = 0;
      }

      // Boot-crunch snow powder cubes (Shot 5)
      if (snowBurstT >= 0 && snowBurstT < 1.2) {
        burstGroup.visible = true;
        for (const bc of burstCubes) {
          const dt = snowBurstT;
          bc.mesh.position.set(bc.vx * dt, Math.max(0.54, 0.56 + bc.vy * dt - 4.8 * dt * dt), 2.1 + bc.vz * dt);
          bc.mesh.rotation.set(bc.rx * dt, 0, bc.rz * dt);
          const sc = Math.max(0, 1 - dt * 1.15);
          bc.mesh.scale.setScalar(sc);
        }
      } else {
        burstGroup.visible = false;
      }

      blackoutSphere.visible = showBlackout;

      // Minimalist 3D AYRUX Title Reveal (Shot 8)
      titleGroup.visible = showTitle;
      titleLight.intensity = showTitle ? 2.4 * titleOpacity : 0;
      if (showTitle && builtWord) {
        titleGroup.position.set(titlePos[0], titlePos[1], titlePos[2]);
        const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, titleRevealP)), 3);
        const sc = titleScale * (1.28 - 0.28 * ease);
        titlePivot.scale.setScalar(sc);
        titlePivot.position.z = (1 - ease) * 1.8;
        tagMat.opacity = Math.max(0, Math.min(1, taglineOpacity));
        tagMesh.scale.setScalar(titleScale * 1.0);
        tagMesh.position.y = -1.78 * titleScale;
        titleBackMat.opacity = 0.52 * titleOpacity;
      }
    },
    dispose: () => {
      if (builtWord) builtWord.dispose();
      if (tagTex) tagTex.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
