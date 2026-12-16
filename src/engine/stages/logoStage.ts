import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  clamp,
  DROP_TIME_SEC,
  easeInExpo,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  lerp,
  mulberry32,
  smoothstep,
} from '../../data/timeline';
import { createGodRayMaterial, type GodRayMaterial } from '../skyAndRays';
import type { BlockTexturePack } from '../textures';
import { THEME_PRESETS, type AspectRatio, type ThemeId, type ThemePreset } from '../types';
import { buildVoxelWord, type VoxelWord } from '../voxelFont';
import { createDiamondSword } from '../voxelItems';
import { createSteppedMountainSkyline } from './voxelHelpers';

export interface LogoStage {
  group: THREE.Group;
  rebuildWord: (name: string, uppercase: boolean, themeId: ThemeId) => void;
  setTagline: (text: string, themeId: ThemeId) => void;
  setShowSword: (show: boolean) => void;
  update: (t: number, aspect: AspectRatio, viewportHeight: number) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();

const FIRE_VERT = /* glsl */ `
  uniform float uHeightScale;
  attribute float aSize;
  attribute float aColorMix;
  attribute float aAlpha;
  varying float vColorMix;
  varying float vAlpha;
  void main() {
    vColorMix = aColorMix;
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (340.0 * uHeightScale / max(1.0, -mv.z)), 1.5, 96.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const FIRE_FRAG = /* glsl */ `
  uniform vec3 uCore;
  uniform vec3 uMid;
  uniform vec3 uEdge;
  varying float vColorMix;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.01) discard;
    vec2 p = gl_PointCoord - 0.5;
    // Crisp authentic Minecraft pixel-square ember silhouette
    float dBox = max(abs(p.x), abs(p.y));
    float mask = step(dBox, 0.44);
    if (mask < 0.01) discard;
    vec3 col = mix(uEdge, uMid, smoothstep(0.0, 0.55, vColorMix));
    col = mix(col, uCore, smoothstep(0.55, 1.0, vColorMix));
    float hotBoost = 1.15 + smoothstep(0.32, 0.0, dBox) * 0.75;
    gl_FragColor = vec4(col * hotBoost, mask * vAlpha);
  }
`;

function createTaglineTexture(text: string, theme: ThemePreset): THREE.CanvasTexture | null {
  const clean = text.trim().toUpperCase().slice(0, 42);
  if (!clean) return null;
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 180;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Spaced tracking, auto-sized so long taglines never clip horizontally
  const spaced = clean.split('').join(' ');
  let fontSize = 54;
  ctx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  let tw = ctx.measureText(spaced).width;
  const maxTextW = c.width - 360;
  if (tw > maxTextW) {
    fontSize = Math.max(22, Math.floor(fontSize * (maxTextW / tw)));
    ctx.font = `800 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    tw = ctx.measureText(spaced).width;
  }
  const cx = c.width / 2;
  const cy = c.height / 2;

  // Flanking golden accent bars
  const barW = Math.max(48, Math.min(180, (c.width - tw) * 0.34));
  const barGap = 42;
  if (cx - tw / 2 - barGap - barW > 20) {
    const gradL = ctx.createLinearGradient(cx - tw / 2 - barGap - barW, 0, cx - tw / 2 - barGap, 0);
    gradL.addColorStop(0, 'rgba(255, 200, 80, 0)');
    gradL.addColorStop(1, theme.logoBevel);
    ctx.fillStyle = gradL;
    ctx.fillRect(cx - tw / 2 - barGap - barW, cy - 3, barW, 6);

    const gradR = ctx.createLinearGradient(cx + tw / 2 + barGap, 0, cx + tw / 2 + barGap + barW, 0);
    gradR.addColorStop(0, theme.logoBevel);
    gradR.addColorStop(1, 'rgba(255, 200, 80, 0)');
    ctx.fillStyle = gradR;
    ctx.fillRect(cx + tw / 2 + barGap, cy - 3, barW, 6);
  }

  // Crisp drop shadow + golden-cream fill
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fff3d1';
  ctx.fillText(spaced, cx, cy);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLogoStage(
  textures: BlockTexturePack,
  initialName: string,
  initialUppercase: boolean,
  initialTagline: string,
  initialThemeId: ThemeId,
): LogoStage {
  const group = new THREE.Group();
  let currentTheme = THEME_PRESETS[initialThemeId];

  // Razor-sharp noise-free wet chiseled-deepslate mirror floor (Mine-imator 2.0 SSR look!)
  const floorMirror = new Reflector(new THREE.PlaneGeometry(56, 40), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 288,
    color: 0x625773,
  });
  floorMirror.rotation.x = -Math.PI / 2;
  floorMirror.position.set(0, -1.87, -2);
  group.add(floorMirror);

  const floorTex = textures.chiseledDeepslate.clone();
  floorTex.repeat.set(22, 16);
  floorTex.needsUpdate = true;
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: '#171320',
    roughness: 0.88,
    metalness: 0.04,
    emissive: new THREE.Color('#1c0b03'),
    emissiveIntensity: 0.05,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(56, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -1.84, -2);
  floor.receiveShadow = true;
  group.add(floor);

  // Warm molten golden reflection pool glowing softly on the floor right under the title
  const bounceGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 5.2),
    new THREE.MeshBasicMaterial({
      map: textures.glowSprite,
      color: new THREE.Color(currentTheme.glowColor),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  bounceGlow.rotation.x = -Math.PI / 2;
  bounceGlow.position.set(0, -1.82, 0.2);
  group.add(bounceGlow);

  // Real terraced stepped-voxel Minecraft mountain skyline along horizon (replaces giant plain black boxes!)
  const skyline = createSteppedMountainSkyline(
    990,
    [
      { cx: -21, cz: -23, baseY: -2, peakH: 13.5, rx: 10, rz: 6 },
      { cx: -11, cz: -25, baseY: -2, peakH: 15.0, rx: 9, rz: 6 },
      { cx: 0, cz: -27, baseY: -2, peakH: 8.5, rx: 10, rz: 5 },
      { cx: 11, cz: -24, baseY: -2, peakH: 16.0, rx: 9, rz: 6 },
      { cx: 22, cz: -22, baseY: -2, peakH: 13.0, rx: 10, rz: 6 },
    ],
    { low: '#1b2038', mid: '#2a3152', snow: '#465078' },
    1.5,
    false,
  );
  group.add(skyline.group);

  // 4 Flanking Minecraft Blackstone & Netherrack Fire Braziers with animated crisp 16x16 pixel flames!
  const brazierBaseM = new THREE.MeshStandardMaterial({ map: textures.blackstoneBricks, roughness: 0.85 });
  const brazierTopM = new THREE.MeshStandardMaterial({ map: textures.netherrack, roughness: 0.92 });
  const brazierTrimM = new THREE.MeshStandardMaterial({ map: textures.chiseledDeepslate, roughness: 0.8 });
  const brazierFireMat = new THREE.MeshBasicMaterial({
    map: textures.fireFrames[0],
    transparent: true,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const brazierCoords: Array<[number, number]> = [[-5.6, -2.6], [5.6, -2.6], [-4.2, -5.2], [4.2, -5.2]];
  for (const [bx, bz] of brazierCoords) {
    const bg = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), brazierBaseM);
    ped.position.y = -1.38;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 1.12), brazierTrimM);
    cap.position.y = -0.82;
    const nr = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.84), brazierTopM);
    nr.position.y = -0.62;
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.15), brazierFireMat);
    f1.position.y = 0.08;
    f1.rotation.y = Math.PI * 0.25;
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.15), brazierFireMat);
    f2.position.y = 0.08;
    f2.rotation.y = -Math.PI * 0.25;
    bg.add(ped, cap, nr, f1, f2);
    bg.position.set(bx, 0, bz);
    group.add(bg);
  }

  // Word pivot container (scaled dynamically for 16:9 vs 9:16 & name length)
  const wordHolder = new THREE.Group();
  wordHolder.position.set(0, 0.45, 0);
  group.add(wordHolder);

  let word: VoxelWord = buildVoxelWord(initialName, initialUppercase, currentTheme);
  wordHolder.add(word.root);

  // Optional crossed 3D diamond swords crest behind the logo (spread cleanly so 'R' hole stays 100% dark-backed!)
  const swordCrest = new THREE.Group();
  swordCrest.position.set(0, 1.05, -2.55);
  const swL = createDiamondSword(3.85, true);
  swL.position.set(-2.35, -1.55, 0);
  swL.rotation.set(0, 0, -0.06);
  const swR = createDiamondSword(3.85, true);
  swR.position.set(2.35, -1.55, 0.08);
  swR.rotation.set(0, Math.PI, -0.06);
  swordCrest.add(swL, swR);
  // Subtle dark obsidian backing plaque right behind 'R' center so 'R' counter-hole never gets lost on bright blades
  const rBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.6),
    new THREE.MeshBasicMaterial({ color: '#140c0a', transparent: true, opacity: 0.82 }),
  );
  rBack.position.set(0, -0.58, 0.35);
  swordCrest.add(rBack);
  group.add(swordCrest);

  // Rotating volumetric golden sunburst rays behind logo
  const sunburst = new THREE.Group();
  sunburst.position.set(0, 0.45, -2.4);
  const rays: GodRayMaterial[] = [];
  const rayCount = 12;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2;
    const gr = createGodRayMaterial(currentTheme.glowColor, i % 2 === 0 ? 0.34 : 0.2);
    const geo = new THREE.PlaneGeometry(i % 2 === 0 ? 2.5 : 1.5, 16);
    geo.translate(0, 7.2, 0);
    const rm = new THREE.Mesh(geo, gr.mat);
    rm.rotation.z = a;
    sunburst.add(rm);
    rays.push(gr);
  }
  group.add(sunburst);

  // Big golden central aura sprite behind the letters
  const auraMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: new THREE.Color(currentTheme.glowColor),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const aura = new THREE.Sprite(auraMat);
  aura.position.set(0, 0.45, -1.9);
  group.add(aura);

  // Pre-drop singularity pinpoint sprite (Shot 8, 11.50..11.96s)
  const singMat = new THREE.SpriteMaterial({
    map: textures.glowSprite,
    color: new THREE.Color(2.8, 2.2, 1.3),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const singularity = new THREE.Sprite(singMat);
  singularity.position.set(0, 0.45, 0.4);
  group.add(singularity);

  // Dual expanding golden shockwave rings on the drop
  const makeRing = (col: THREE.Color) => {
    const m = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 48), m);
    mesh.position.set(0, 0.45, 0.15);
    group.add(mesh);
    return { mesh, mat: m };
  };
  const ring1 = makeRing(new THREE.Color(2.8, 2.1, 0.85));
  const ring2 = makeRing(new THREE.Color(2.4, 1.1, 0.25));

  // Dedicated hero logo 3-point + fire under-glow lights
  const keyLight = new THREE.DirectionalLight('#fff2d4', 0.65);
  keyLight.position.set(-4.5, 8.5, 9.5);
  const rimLight = new THREE.PointLight('#ffbb42', 0, 26, 1.4);
  rimLight.position.set(0, 1.2, -3.5);
  const fireUnder = new THREE.PointLight('#ff6a14', 0, 18, 1.4);
  fireUnder.position.set(0, -1.2, 2.4);
  const specSweep = new THREE.PointLight('#ffffff', 0, 18, 1.4);
  specSweep.position.set(0, 1.6, 5.0);
  group.add(keyLight, rimLight, fireUnder, specSweep);

  // 280 deterministic fire & glowing ember particles (ShaderMaterial Points)
  const fireCount = 280;
  const fPos = new Float32Array(fireCount * 3);
  const fSize = new Float32Array(fireCount);
  const fMix = new Float32Array(fireCount);
  const fAlpha = new Float32Array(fireCount);
  const rand = mulberry32(9090);
  const fSeeds = Array.from({ length: fireCount }, (_, i) => ({
    angle: rand() * Math.PI * 2,
    speed: 2.2 + rand() * 8.5,
    startR: 4.5 + rand() * 7.5,
    riseSpeed: 1.4 + rand() * 4.2,
    swirlFreq: 1.5 + rand() * 3.5,
    swirlAmp: 0.35 + rand() * 1.1,
    baseX: (rand() - 0.5) * 11.5,
    baseZ: (rand() - 0.5) * 3.8,
    phase: rand() * Math.PI * 2,
    size: 0.16 + rand() * 0.44,
    isBurst: i < 150,
  }));
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute('aSize', new THREE.BufferAttribute(fSize, 1));
  fGeo.setAttribute('aColorMix', new THREE.BufferAttribute(fMix, 1));
  fGeo.setAttribute('aAlpha', new THREE.BufferAttribute(fAlpha, 1));

  const fireUniforms = {
    uHeightScale: { value: 1.0 },
    uCore: { value: new THREE.Color(currentTheme.fireCore) },
    uMid: { value: new THREE.Color(currentTheme.fireMid) },
    uEdge: { value: new THREE.Color(currentTheme.fireEdge) },
  };
  const firePoints = new THREE.Points(
    fGeo,
    new THREE.ShaderMaterial({
      vertexShader: FIRE_VERT,
      fragmentShader: FIRE_FRAG,
      uniforms: fireUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  firePoints.frustumCulled = false;
  group.add(firePoints);

  // 72 billowing blocky dust clouds bursting outward along the floor on F360
  const dustCount = 72;
  const dustMat = new THREE.MeshStandardMaterial({
    color: '#c9a684',
    emissive: '#78350f',
    emissiveIntensity: 0.32,
    roughness: 0.96,
    transparent: true,
    opacity: 0.72,
  });
  const dustMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.38, 0.45), dustMat, dustCount);
  dustMesh.frustumCulled = false;
  group.add(dustMesh);
  const dustSeeds = Array.from({ length: dustCount }, () => ({
    x0: (rand() - 0.5) * 7.6,
    vx: (rand() - 0.5) * 8.2,
    vy: 0.12 + rand() * 0.62,
    vz: (rand() - 0.5) * 3.0,
    s: 0.28 + rand() * 0.55,
    rx: (rand() - 0.5) * 3.0,
    ry: (rand() - 0.5) * 3.0,
  }));

  // 64 tumbling molten-gold & obsidian mini-voxel chips on slam impact
  const chipCount = 64;
  const chipGold = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.75, 0.5) }),
    chipCount,
  );
  const chipDark = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.16),
    new THREE.MeshStandardMaterial({ color: '#2b211c', roughness: 0.5, metalness: 0.6 }),
    chipCount,
  );
  chipGold.frustumCulled = false;
  chipDark.frustumCulled = false;
  group.add(chipGold, chipDark);
  const chipSeeds = Array.from({ length: chipCount }, (_, i) => ({
    x0: (rand() - 0.5) * 6.5,
    y0: 0.2 + (rand() - 0.5) * 1.4,
    vx: (rand() - 0.5) * 12.5,
    vy: 2.2 + rand() * 7.8,
    vz: 0.8 + rand() * 5.2,
    rx: (rand() - 0.5) * 18,
    ry: (rand() - 0.5) * 18,
    s: 0.6 + rand() * 0.9,
    gold: i % 2 === 0,
  }));

  // Crisp tagline plane below logo
  let tagTex: THREE.CanvasTexture | null = createTaglineTexture(initialTagline, currentTheme);
  const tagMat = new THREE.MeshBasicMaterial({
    map: tagTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const tagPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 0.78), tagMat);
  tagPlane.position.set(0, -1.24, 0.35);
  tagPlane.visible = tagTex !== null;
  group.add(tagPlane);

  const applyThemeColors = (theme: ThemePreset) => {
    currentTheme = theme;
    for (const r of rays) r.uniforms.uColor.value.set(theme.glowColor);
    auraMat.color.set(theme.glowColor);
    (bounceGlow.material as THREE.MeshBasicMaterial).color.set(theme.glowColor);
    rimLight.color.set(theme.glowColor);
    fireUniforms.uCore.value.set(theme.fireCore);
    fireUniforms.uMid.value.set(theme.fireMid);
    fireUniforms.uEdge.value.set(theme.fireEdge);
  };

  let lastTagline = initialTagline;
  let showSword = true;

  return {
    group,
    rebuildWord: (name, uppercase, themeId) => {
      const theme = THEME_PRESETS[themeId];
      applyThemeColors(theme);
      wordHolder.remove(word.root);
      word.dispose();
      word = buildVoxelWord(name, uppercase, theme);
      wordHolder.add(word.root);
      // Also refresh tagline accent bars
      const nextTag = createTaglineTexture(lastTagline, theme);
      if (tagTex) tagTex.dispose();
      tagTex = nextTag;
      tagMat.map = tagTex;
      tagMat.needsUpdate = true;
      tagPlane.visible = tagTex !== null;
    },
    setTagline: (text, themeId) => {
      lastTagline = text;
      const theme = THEME_PRESETS[themeId];
      const next = createTaglineTexture(text, theme);
      if (tagTex) tagTex.dispose();
      tagTex = next;
      tagMat.map = tagTex;
      tagMat.needsUpdate = true;
      tagPlane.visible = tagTex !== null;
    },
    setShowSword: (show) => {
      showSword = show;
    },
    update: (t, aspect, viewportHeight) => {
      fireUniforms.uHeightScale.value = Math.max(0.5, viewportHeight / 600);
      brazierFireMat.map = textures.fireFrames[Math.floor(t * 12) % textures.fireFrames.length];
      brazierFireMat.visible = t >= DROP_TIME_SEC;
      const dt = t - DROP_TIME_SEC; // < 0 is Shot 8 suction (11.5..12.0), >= 0 is Shot 9 finale (12.0..15.0)
      const isVertical = aspect === '9:16';

      // Auto-scale word so it ALWAYS fits inside mobile-safe margins
      const targetMaxW = isVertical ? 4.9 : 9.4;
      const fitScale = Math.min(isVertical ? 0.72 : 1.15, targetMaxW / Math.max(1.5, word.totalWidth));
      wordHolder.scale.setScalar(fitScale);
      wordHolder.position.y = (isVertical ? 0.55 : 0.42) + (dt > 0.35 ? Math.sin((dt - 0.35) * 2.2) * 0.045 : 0);

      // Update god rays shader time
      for (const r of rays) r.uniforms.uTime.value = t;

      const posAttr = fGeo.attributes.position as THREE.BufferAttribute;
      const sizeAttr = fGeo.attributes.aSize as THREE.BufferAttribute;
      const mixAttr = fGeo.attributes.aColorMix as THREE.BufferAttribute;
      const alphaAttr = fGeo.attributes.aAlpha as THREE.BufferAttribute;

      if (dt < 0) {
        // SHOT 8: Pre-drop reverse-suction & tension breath (11.50..12.00s)
        const p = clamp((t - 11.5) / 0.46, 0, 1);
        const ep = easeInExpo(p);
        wordHolder.visible = false;
        swordCrest.visible = false;
        sunburst.visible = false;
        ring1.mesh.visible = false;
        ring2.mesh.visible = false;
        dustMesh.visible = false;
        chipGold.visible = false;
        chipDark.visible = false;
        tagPlane.visible = false;
        (bounceGlow.material as THREE.MeshBasicMaterial).opacity = ep * 0.22;

        // 1-frame blackout beat right before F360 (11.965..12.00s)
        const blackout = t >= 11.965;
        singularity.visible = !blackout;
        singMat.opacity = blackout ? 0 : 0.25 + p * 0.85;
        const ss = lerp(0.4, 2.2, p) * (1 - p * 0.65);
        singularity.scale.setScalar(Math.max(0.12, ss));
        auraMat.opacity = blackout ? 0 : ep * 0.3;
        aura.scale.setScalar(lerp(8.0, 1.4, ep));
        rimLight.intensity = blackout ? 0 : ep * 12;
        fireUnder.intensity = blackout ? 0 : ep * 7;
        specSweep.intensity = 0;

        // Embers reverse-suck violently inward toward (0, 0.45, 0)
        for (let i = 0; i < fireCount; i++) {
          const s = fSeeds[i];
          const rad = lerp(s.startR, 0.08, ep);
          const ang = s.angle + ep * 1.8;
          posAttr.setXYZ(
            i,
            Math.cos(ang) * rad * (isVertical ? 0.65 : 1.15),
            0.45 + Math.sin(ang) * rad * 0.72,
            s.baseZ * (1 - ep),
          );
          sizeAttr.setX(i, s.size * lerp(1.3, 0.55, ep));
          mixAttr.setX(i, lerp(0.25, 0.98, ep));
          alphaAttr.setX(i, blackout ? 0 : 0.75 * (1 - p * 0.3));
        }
      } else {
        // SHOT 9: MASSIVE AYRUX 3D LOGO SLAM & GOLDEN FINALE (12.00..15.00s)
        singularity.visible = false;
        wordHolder.visible = true;
        sunburst.visible = true;

        const count = word.letters.length;
        const mid = (count - 1) / 2;

        for (let i = 0; i < count; i++) {
          const L = word.letters[i];
          // Center slams right on dt = 0; outer letters stagger by 0.022s
          const delay = Math.abs(i - mid) * 0.022;
          const lt = dt - delay;
          if (lt < -0.1) {
            L.group.visible = false;
            continue;
          }
          L.group.visible = true;
          if (lt < 0) {
            // Rocket in from foreground (+Z) right into the slam plane
            const fly = clamp((lt + 0.1) / 0.1, 0, 1);
            const ef = easeInExpo(fly);
            L.group.position.set(L.baseX * lerp(1.45, 1.0, ef), L.baseY + lerp(0.9, 0, ef), lerp(11.5, 0.0, ef));
            L.group.rotation.set(lerp(-0.45, 0, ef), L.baseRotY, 0);
            L.group.scale.set(L.baseScale * lerp(1.5, 0.92, ef), L.baseScale * lerp(1.5, 0.92, ef), L.baseScale * lerp(1.8, 1.0, ef));
          } else {
            // Damped squash-and-stretch settle after impact!
            const damp = Math.exp(-lt * 10.5);
            const osc = Math.cos(lt * 34.0);
            const sx = 1 + damp * osc * 0.2;
            const sy = 1 - damp * osc * 0.18;
            const sz = 1 + damp * osc * 0.24;
            const recoilZ = -Math.sin(clamp(lt / 0.14, 0, 1) * Math.PI) * 0.55;
            const microBob = dt > 0.35 ? Math.sin(dt * 3.1 + i * 0.55) * 0.032 : 0;
            L.group.position.set(L.baseX, L.baseY + microBob, recoilZ);
            L.group.rotation.set(damp * Math.sin(lt * 24) * 0.06, L.baseRotY, 0);
            L.group.scale.set(L.baseScale * sx, L.baseScale * sy, L.baseScale * sz);
          }
        }

        // Crossed diamond sword crest behind logo
        swordCrest.visible = showSword;
        if (showSword) {
          const sp = easeOutExpo(clamp(dt / 0.28, 0, 1));
          const cScale = (isVertical ? 0.62 : 0.94) * lerp(0.15, 1.0, sp);
          swordCrest.scale.setScalar(cScale);
          swordCrest.rotation.z = Math.sin(dt * 1.4) * 0.015;
        }

        // Controlled warm golden sunburst & aura (zero vertical white blowout!)
        const slamFlash = Math.exp(-dt * 6.0);
        sunburst.rotation.z = dt * 0.16;
        sunburst.scale.setScalar(lerp(0.4, isVertical ? 0.95 : 1.35, easeOutExpo(clamp(dt / 0.35, 0, 1))));
        for (let i = 0; i < rays.length; i++) {
          const base = i % 2 === 0 ? 0.065 : 0.035;
          rays[i].uniforms.uOpacity.value = base + slamFlash * 0.12;
        }
        auraMat.opacity = 0.14 + slamFlash * 0.18 + Math.sin(dt * 4.5) * 0.025;
        const as = (isVertical ? 7.2 : 10.6) + slamFlash * 2.4;
        aura.scale.set(as * 1.25, as * 0.72, 1);

        (bounceGlow.material as THREE.MeshBasicMaterial).opacity = 0.09 + slamFlash * 0.1;
        rimLight.intensity = 4.2 + slamFlash * 6.5;
        fireUnder.intensity = 2.4 + slamFlash * 4.2 + Math.sin(dt * 19) * 0.5;
        word.bevelMat.emissiveIntensity = 0.1 + slamFlash * 0.2;
        word.frontMat.emissiveIntensity = 0.05 + slamFlash * 0.1;

        // Diagonal glossy specular sheen sweep across letters (12.92..13.92s)
        const shP = clamp((dt - 0.92) / 1.0, 0, 1);
        word.sheenUniforms.uProgress.value = shP;
        const shActive = dt >= 0.92 && dt <= 1.92;
        word.sheenUniforms.uOpacity.value = shActive ? Math.sin(shP * Math.PI) * 0.24 : 0;
        specSweep.intensity = shActive ? Math.sin(shP * Math.PI) * 1.6 : 0;
        specSweep.position.x = lerp(-6.5, 6.5, shP);

        // Dual expanding golden shockwave rings
        const updRing = (r: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }, delay: number, dur: number, maxS: number) => {
          const rt = dt - delay;
          const vis = rt >= 0 && rt < dur;
          r.mesh.visible = vis;
          if (vis) {
            const p = rt / dur;
            r.mesh.scale.setScalar(0.8 + easeOutCubic(p) * maxS);
            r.mat.opacity = (1 - p) * (1 - p) * 0.92;
          }
        };
        updRing(ring1, 0.0, 0.78, isVertical ? 9.5 : 15.0);
        updRing(ring2, 0.06, 0.92, isVertical ? 11.5 : 18.0);

        // Tagline reveal (12.42..13.02s / F373..F391)
        if (tagTex) {
          const tp = smoothstep(0.42, 1.02, dt);
          tagPlane.visible = tp > 0.01;
          tagMat.opacity = tp * 0.95;
          const tScale = isVertical ? 0.56 : 0.92;
          tagPlane.scale.set(tScale * lerp(0.92, 1.0, tp), tScale, 1);
          tagPlane.position.y = (isVertical ? -0.64 : -1.24) - (1 - tp) * 0.24;
        }

        // Fire & rising embers (burst half + continuous swirling rising embers half)
        for (let i = 0; i < fireCount; i++) {
          const s = fSeeds[i];
          if (s.isBurst) {
            const life = 1.65;
            const p = clamp(dt / life, 0, 1);
            const rad = easeOutExpo(p) * s.speed * (isVertical ? 0.72 : 1.25);
            const x = Math.cos(s.angle) * rad * 1.35 + Math.sin(dt * s.swirlFreq + s.phase) * 0.25;
            const y = 0.45 + Math.sin(s.angle) * rad * 0.78 + dt * 0.85;
            const z = s.baseZ + Math.sin(s.phase) * p * 2.2;
            posAttr.setXYZ(i, x, y, z);
            sizeAttr.setX(i, s.size * (1.2 - p * 0.7));
            mixAttr.setX(i, clamp(1.0 - p * 0.85, 0, 1));
            alphaAttr.setX(i, (1 - p) * 0.92);
          } else {
            const cycle = ((dt * s.riseSpeed * 0.28 + s.phase) % 1 + 1) % 1;
            const fadeIn = smoothstep(0.0, 0.16, dt);
            const x =
              s.baseX * (isVertical ? 0.55 : 1.0) +
              Math.sin(dt * s.swirlFreq + s.phase) * s.swirlAmp;
            const y = lerp(-1.8, 4.6, cycle);
            const z = s.baseZ;
            posAttr.setXYZ(i, x, y, z);
            sizeAttr.setX(i, s.size * Math.sin(cycle * Math.PI) * 1.15);
            mixAttr.setX(i, clamp(0.95 - cycle * 0.85, 0, 1));
            alphaAttr.setX(i, Math.sin(cycle * Math.PI) * 0.88 * fadeIn);
          }
        }

        // Billowing blocky dust clouds hugging the obsidian floor so AYRUX stays razor-clear
        const dLife = 1.25;
        const showDust = dt < dLife;
        dustMesh.visible = showDust;
        if (showDust) {
          const p = dt / dLife;
          const ep = easeOutQuad(p);
          const env = Math.sin(Math.min(1, p * 1.05) * Math.PI) * (1 - p * 0.45);
          dustMat.opacity = clamp(env * 0.36, 0, 0.36);
          for (let i = 0; i < dustCount; i++) {
            const d = dustSeeds[i];
            _dummy.position.set(
              d.x0 * (isVertical ? 0.52 : 1.0) + d.vx * ep * (isVertical ? 0.55 : 1.0),
              -1.6 + d.vy * ep,
              d.vz * ep,
            );
            _dummy.rotation.set(d.rx * dt, d.ry * dt, 0);
            _dummy.scale.setScalar(Math.max(0.001, d.s * (0.45 + ep * 1.1) * env));
            _dummy.updateMatrix();
            dustMesh.setMatrixAt(i, _dummy.matrix);
          }
          dustMesh.instanceMatrix.needsUpdate = true;
        }

        // Tumbling molten-gold & obsidian voxel debris chips
        const cLife = 1.5;
        const showChips = dt < cLife;
        chipGold.visible = showChips;
        chipDark.visible = showChips;
        if (showChips) {
          const g = -13.5;
          const fade = clamp(1 - dt / cLife, 0, 1);
          for (let i = 0; i < chipCount; i++) {
            const c = chipSeeds[i];
            const px = c.x0 * (isVertical ? 0.52 : 1.0) + c.vx * dt * (isVertical ? 0.6 : 1.0);
            const py = Math.max(-1.76, c.y0 + c.vy * dt + 0.5 * g * dt * dt);
            const pz = c.vz * dt;
            _dummy.position.set(px, py, pz);
            _dummy.rotation.set(c.rx * dt, c.ry * dt, i);
            _dummy.scale.setScalar(c.s * fade);
            _dummy.updateMatrix();
            if (c.gold) {
              chipGold.setMatrixAt(i, _dummy.matrix);
              _dummy.scale.setScalar(0.0001);
              _dummy.updateMatrix();
              chipDark.setMatrixAt(i, _dummy.matrix);
            } else {
              chipDark.setMatrixAt(i, _dummy.matrix);
              _dummy.scale.setScalar(0.0001);
              _dummy.updateMatrix();
              chipGold.setMatrixAt(i, _dummy.matrix);
            }
          }
          chipGold.instanceMatrix.needsUpdate = true;
          chipDark.instanceMatrix.needsUpdate = true;
        }
      }

      posAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      mixAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
    },
    dispose: () => {
      word.dispose();
      if (tagTex) tagTex.dispose();
      floorTex.dispose();
    },
  };
}
