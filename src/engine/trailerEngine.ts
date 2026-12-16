import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  clamp,
  DURATION_SEC,
  easeInCubic,
  easeInOutCubic,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  getShotAtTime,
  impactShake,
  lerp,
  smoothstep,
} from '../data/timeline';
import { MinecraftHeroRig } from './characterRig';
import { createPostPipeline, type PostPipeline } from './postProcess';
import { createSkyDome, type SkyDome } from './skyAndRays';
import { createCaveStage, type CaveStage } from './stages/caveStage';
import { createCraftStage, type CraftStage } from './stages/craftStage';
import { createFightStage, type FightStage } from './stages/fightStage';
import { createIslandsStage, type IslandsStage } from './stages/islandsStage';
import { createLogoStage, type LogoStage } from './stages/logoStage';
import { createValleyStage, HERO_CLIFF_POS, type ValleyStage } from './stages/valleyStage';
import { createBlockTexturePack, type BlockTexturePack } from './textures';
import { DEFAULT_CONFIG, type AspectRatio, type TrailerConfig } from './types';

export class TrailerEngine {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private readonly post: PostPipeline;
  private readonly textures: BlockTexturePack;
  private readonly sky: SkyDome;
  private readonly hero: MinecraftHeroRig;
  private readonly envTarget: THREE.WebGLRenderTarget;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;

  private readonly valley: ValleyStage;
  private readonly islands: IslandsStage;
  private readonly cave: CaveStage;
  private readonly craft: CraftStage;
  private readonly fight: FightStage;
  private readonly logo: LogoStage;

  private config: TrailerConfig;
  private width: number;
  private height: number;
  private lastWordKey = '';
  private lastTagKey = '';
  private lastCapeColor = '';
  private lastArmorKey = '';
  private lastRenderTime = 13.05;
  private lastRenderAspect: AspectRatio = '16:9';
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, width: number, height: number, initialConfig: TrailerConfig = DEFAULT_CONFIG) {
    this.canvas = canvas;
    this.width = Math.max(2, Math.round(width));
    this.height = Math.max(2, Math.round(height));
    this.config = { ...initialConfig };

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#e8b27c', 0.014);
    this.scene.fog = this.fog;

    // Procedural PBR reflection environment (makes diamond armor & golden 3D text gleam!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.65;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, this.width / this.height, 0.1, 320);

    this.textures = createBlockTexturePack();
    this.sky = createSkyDome();
    this.scene.add(this.sky.mesh);

    // Core 3-point global lights (tuned dynamically per shot)
    this.hemiLight = new THREE.HemisphereLight('#9bc0ff', '#5e4332', 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffd199', 2.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 140;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight('#ffb85c', 1.9);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    // Build hero rig & all 6 cinematic stages
    this.hero = new MinecraftHeroRig(this.textures);
    this.scene.add(this.hero.root);

    this.valley = createValleyStage(this.textures);
    this.islands = createIslandsStage(this.textures);
    this.cave = createCaveStage(this.textures);
    this.craft = createCraftStage(this.textures);
    this.fight = createFightStage(this.textures);
    this.logo = createLogoStage(
      this.textures,
      this.config.channelName,
      this.config.uppercase,
      this.config.tagline,
      this.config.themeId,
    );

    this.scene.add(
      this.valley.group,
      this.islands.group,
      this.cave.group,
      this.craft.group,
      this.fight.group,
      this.logo.group,
    );

    this.lastWordKey = `${this.config.channelName}|${this.config.uppercase}|${this.config.themeId}`;
    this.lastTagKey = `${this.config.tagline}|${this.config.themeId}`;
    this.lastCapeColor = this.config.capeColor;
    this.lastArmorKey = `${this.config.diamondArmor}|${this.config.enchantedGlint}`;
    this.hero.setCapeColor(this.config.capeColor);
    this.hero.setArmorVisible(this.config.diamondArmor, this.config.enchantedGlint);
    this.hero.setSkin(this.config.skinPresetId, this.config.customSkinDataUrl);
    this.logo.setShowSword(this.config.showSwordBehindLogo);

    this.post = createPostPipeline(this.renderer, this.scene, this.camera, this.width, this.height);
  }

  public setSize(width: number, height: number): void {
    const w = Math.max(2, Math.round(width));
    const h = Math.max(2, Math.round(height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.setSize(w, h);
  }

  public getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  public updateConfig(next: TrailerConfig): void {
    this.config = { ...next };

    const wordKey = `${next.channelName}|${next.uppercase}|${next.themeId}`;
    if (wordKey !== this.lastWordKey) {
      this.lastWordKey = wordKey;
      this.logo.rebuildWord(next.channelName, next.uppercase, next.themeId);
    }

    const tagKey = `${next.tagline}|${next.themeId}`;
    if (tagKey !== this.lastTagKey) {
      this.lastTagKey = tagKey;
      this.logo.setTagline(next.tagline, next.themeId);
    }

    if (next.capeColor !== this.lastCapeColor) {
      this.lastCapeColor = next.capeColor;
      this.hero.setCapeColor(next.capeColor);
    }

    const armorKey = `${next.diamondArmor}|${next.enchantedGlint}`;
    if (armorKey !== this.lastArmorKey) {
      this.lastArmorKey = armorKey;
      this.hero.setArmorVisible(next.diamondArmor, next.enchantedGlint);
    }

    this.hero.setSkin(next.skinPresetId, next.customSkinDataUrl, () => {
      if (!this.disposed) this.renderAtTime(this.lastRenderTime, this.lastRenderAspect);
    });
    this.logo.setShowSword(next.showSwordBehindLogo);
  }

  private setShadowBounds(cx: number, cy: number, cz: number, halfExtent: number): void {
    this.keyLight.target.position.set(cx, cy, cz);
    const sc = this.keyLight.shadow.camera;
    sc.left = -halfExtent;
    sc.right = halfExtent;
    sc.top = halfExtent;
    sc.bottom = -halfExtent;
    sc.updateProjectionMatrix();
  }

  /**
   * Pure deterministic render at exact timestamp `t` (0..15.0s).
   * Safe to call in any order (scrubbing, jumping, or offline frame-by-frame export).
   */
  public renderAtTime(rawT: number, aspectOverride?: AspectRatio): void {
    if (this.disposed) return;
    const t = clamp(rawT, 0, DURATION_SEC);
    const aspect: AspectRatio = aspectOverride ?? (this.width < this.height ? '9:16' : '16:9');
    this.lastRenderTime = t;
    this.lastRenderAspect = aspect;
    const isVert = aspect === '9:16';
    const shot = getShotAtTime(t);

    // Toggle only the active stage
    this.valley.group.visible = shot.stage === 'valley';
    this.islands.group.visible = shot.stage === 'islands';
    this.cave.group.visible = shot.stage === 'cave';
    this.craft.group.visible = shot.stage === 'craft';
    this.fight.group.visible = shot.stage === 'fight';
    this.logo.group.visible = shot.stage === 'logo';
    this.hero.root.visible = shot.stage !== 'logo';

    // Default post-processing parameters (overridden per shot)
    const gu = this.post.grade.uniforms;
    gu.uTime.value = t;
    gu.uChromatic.value = 0;
    gu.uFlash.value = 0;
    gu.uFlashColor.value.set('#fff5d6');
    gu.uVignette.value = 0.32;
    gu.uGrain.value = 0.024;
    gu.uContrast.value = 1.08;
    gu.uSaturation.value = 1.14;
    gu.uLetterbox.value = this.config.letterbox && !isVert ? 0.11 : 0.0;
    this.post.bloom.threshold = 0.84;
    this.post.bloom.strength = 0.22;
    this.post.bloom.radius = 0.36;
    this.renderer.toneMappingExposure = 0.98;
    this.scene.environmentIntensity = 0.55;
    this.hero.setArmorEmissivePulse(this.config.enchantedGlint ? 0.18 : 0.06);

    // Gentle cape wind helper (100% deterministic)
    const capeWind = (amp: number, freq: number): [number, number, number] => [
      0.28 + Math.sin(t * freq) * amp,
      0.18 + Math.sin(t * freq - 0.9) * amp * 1.15,
      0.22 + Math.sin(t * freq - 1.8) * amp * 1.3,
    ];

    let camX = 0;
    let camY = 2;
    let camZ = 10;
    let lookX = 0;
    let lookY = 1;
    let lookZ = 0;
    let roll = 0;
    let fov = 48;

    // ------------------------------------------------------------------
    // SHOT 1: Sunrise Valley Drone Sweep (0.00s–2.50s | F0–F75)
    // ------------------------------------------------------------------
    if (shot.id === 1) {
      const p = clamp(t / 2.5, 0, 1);
      const ep = easeInOutCubic(p);

      this.valley.update(t);
      this.sky.setPalette('#122a66', '#6d6aa8', '#f7a554', '#3b281c', '#ffd991', [-0.125, 0.25, -0.96], 0.72);
      this.fog.color.set('#d99b6a');
      this.fog.density = 0.0068;
      this.hemiLight.color.set('#9ec0ff');
      this.hemiLight.groundColor.set('#5c412d');
      this.hemiLight.intensity = 0.88;
      this.keyLight.color.set('#ffd096');
      this.keyLight.intensity = 2.25;
      this.renderer.toneMappingExposure = 1.04;
      this.keyLight.position.set(14, 24, 18);
      this.setShadowBounds(0, 8, 2, 34);
      this.rimLight.color.set('#ffa33a');
      this.rimLight.intensity = 1.9;
      this.rimLight.position.set(-6, 18, -42);
      this.rimLight.target.position.copy(HERO_CLIFF_POS);

      // Sweeping low-to-high FPV drone arc along the river toward the cliff silhouette
      camX = lerp(9.5, 1.8, ep) + Math.sin(p * Math.PI) * 2.8;
      camY = lerp(8.4, 11.4, easeOutCubic(p)) + Math.sin(p * Math.PI * 1.1) * 1.1;
      camZ = lerp(31.0, 11.2, ep);
      lookX = lerp(-0.5, 0.0, ep);
      lookY = lerp(10.8, 10.65, ep);
      lookZ = lerp(-8.0, 1.8, ep);
      roll = Math.sin(p * Math.PI) * -0.055; // subtle 3° drone bank
      fov = isVert ? 66 : 54;

      // Hero standing tall & noble on the cliff overlooking the sunrise
      const breath = Math.sin(t * 2.4) * 0.015;
      this.hero.applyPose({
        pos: [HERO_CLIFF_POS.x, HERO_CLIFF_POS.y, HERO_CLIFF_POS.z],
        rotY: Math.PI * 0.12,
        pelvisY: breath,
        torsoRot: [-0.03, -0.1, 0],
        headRot: [-0.08, -0.08, 0],
        leftArmRot: [0.05, 0, 0.12],
        rightArmRot: [0.08, 0, -0.14],
        leftLegRot: [-0.06, 0.08, -0.05],
        rightLegRot: [0.08, -0.08, 0.05],
        capeRot: capeWind(0.22, 4.6),
        capeSwayY: Math.sin(t * 2.8) * 0.12,
        tool: 'sword',
        toolRot: [0.55, 0, 0],
      });
      this.post.bloom.strength = 0.22;
      gu.uShadowTint.value.set('#101d33');
      gu.uHighlightTint.value.set('#ffe2be');
      gu.uTintAmount.value = 0.16;
      gu.uContrast.value = 1.12;
    }

    // ------------------------------------------------------------------
    // SHOT 2: Sunlight Hits Diamond Armor (2.50s–4.50s | F75–F135)
    // ------------------------------------------------------------------
    else if (shot.id === 2) {
      const lt = t - 2.5;
      const p = clamp(lt / 2.0, 0, 1);

      this.valley.update(t);
      this.sky.setPalette('#162c61', '#7d6296', '#f29e4c', '#3b281c', '#ffdd9e', [-0.14, 0.26, -0.95], 0.72);
      this.fog.color.set('#d99660');
      this.fog.density = 0.0088;
      this.hemiLight.color.set('#93b8f5');
      this.hemiLight.groundColor.set('#523422');
      this.hemiLight.intensity = 0.52;
      // Warm front-side bounce so face & beveled diamond chestplate shine crisply
      this.keyLight.color.set('#ffd299');
      this.keyLight.intensity = 1.12;
      this.keyLight.position.set(4.5, 13.5, 7.5);
      this.setShadowBounds(0, 10.2, 2, 6);
      // Blazing sunrise golden rim light right behind Ayrux's right shoulder!
      this.rimLight.color.set('#ffae42');
      this.rimLight.intensity = 1.9;
      this.rimLight.position.set(-4.5, 13.5, -6.5);
      this.rimLight.target.position.set(0, 10.5, 2);
      this.scene.environmentIntensity = 0.36;
      this.renderer.toneMappingExposure = 0.88;

      // Low-angle cinematic 38° orbit + gentle push-in
      const ang = lerp(0.58, -0.18, easeInOutCubic(p));
      const dist = lerp(isVert ? 3.55 : 2.95, isVert ? 2.75 : 2.25, easeOutCubic(p));
      camX = HERO_CLIFF_POS.x + Math.sin(ang) * dist;
      camY = HERO_CLIFF_POS.y + lerp(0.95, 1.34, easeInOutCubic(p));
      camZ = HERO_CLIFF_POS.z + Math.cos(ang) * dist;
      lookX = HERO_CLIFF_POS.x;
      lookY = HERO_CLIFF_POS.y + lerp(1.18, 1.42, easeInOutCubic(p));
      lookZ = HERO_CLIFF_POS.z;
      fov = isVert ? 48 : 38;

      // Diamond armor glint flare peaks sharply at F96 (t = 3.20s -> lt = 0.70s)
      const glint = Math.exp(-Math.pow((lt - 0.7) / 0.14, 2)) * 1.15;
      this.hero.setArmorEmissivePulse(0.1 + glint * 0.24);

      // Blink at F88 (lt = 0.43s)
      const blink = Math.exp(-Math.pow((lt - 0.43) / 0.045, 2));
      // Anticipation shoulder dip at F105 (lt = 1.00s) -> crisp 8-frame head turn at F112 (lt = 1.23s)
      const headTurn = easeOutCubic(clamp((lt - 0.98) / 0.27, 0, 1));
      const antic = Math.sin(clamp((lt - 0.9) / 0.24, 0, 1) * Math.PI);
      const browDetermined = smoothstep(1.02, 1.28, lt);

      this.hero.applyPose({
        pos: [HERO_CLIFF_POS.x, HERO_CLIFF_POS.y, HERO_CLIFF_POS.z],
        rotY: lerp(0.26, -0.04, headTurn),
        pelvisY: Math.sin(t * 2.5) * 0.014 - antic * 0.03,
        torsoRot: [-0.04 + antic * 0.05, lerp(-0.18, 0.06, headTurn), 0],
        headRot: [lerp(-0.1, -0.02, headTurn), lerp(-0.46, 0.02, headTurn), lerp(0.06, 0, headTurn)],
        leftArmRot: [0.06, 0, 0.12],
        rightArmRot: [lerp(0.18, -0.32, headTurn), lerp(0, -0.18, headTurn), -0.14],
        leftLegRot: [-0.08, 0.08, -0.05],
        rightLegRot: [0.1, -0.08, 0.05],
        capeRot: capeWind(0.28, 5.4),
        capeSwayY: Math.sin(t * 3.1) * 0.16,
        browAngle: lerp(0.06, 0.34, browDetermined),
        browLift: lerp(0.05, -0.18, browDetermined),
        blink,
        tool: 'sword',
        toolRot: [lerp(0.5, -0.12, headTurn), 0, 0],
        glintIntensity: glint,
      });

      this.post.bloom.strength = 0.22 + glint * 0.1;
      gu.uFlash.value = glint * 0.05;
      gu.uFlashColor.value.set('#fff3d1');
      gu.uChromatic.value = glint * 0.002;
      gu.uShadowTint.value.set('#142640');
      gu.uHighlightTint.value.set('#fff0d6');
      gu.uTintAmount.value = 0.18;
    }

    // ------------------------------------------------------------------
    // SHOT 3: Floating Islands Dive (4.50s–6.50s | F135–F195)
    // ------------------------------------------------------------------
    else if (shot.id === 3) {
      const lt = t - 4.5;
      const p = clamp(lt / 2.0, 0, 1);

      this.islands.update(t);
      // Shift sky from radiant morning blue/gold down into glowing emerald abyss mist
      const deepMix = smoothstep(0.45, 0.98, p);
      this.sky.setPalette('#104ec4', '#3f9ae8', '#a8d8ff', '#042e21', '#fff4d4', [0.22, 0.45, -0.86], 0.85);
      const fogA = new THREE.Color('#6ec0f5');
      const fogB = new THREE.Color('#063d2c');
      this.fog.color.copy(fogA).lerp(fogB, deepMix);
      this.fog.density = lerp(0.0085, 0.022, deepMix);
      this.hemiLight.color.set('#b8e2ff');
      this.hemiLight.groundColor.set('#0c6e4b');
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.set('#fff0d1');
      this.keyLight.intensity = 1.85;
      this.keyLight.position.set(18, 36, 14);
      this.setShadowBounds(0, 6, -4, 28);
      this.rimLight.color.set('#18ff98');
      this.rimLight.intensity = 1.6 + deepMix * 2.4;
      this.rimLight.position.set(0, -18, -18);
      this.rimLight.target.position.set(0, 4, -6);

      // Hero crouches (F135-140), launches off island (0, 17.5, 11.2), and plunges toward emerald chasm!
      const crouch = Math.sin(clamp(lt / 0.2, 0, 1) * Math.PI);
      const airT = clamp((lt - 0.16) / 1.84, 0, 1);
      const eAir = easeInQuad(airT);
      const hx = Math.sin(airT * Math.PI * 1.1) * 1.1;
      const hy = 17.5 + Math.sin(clamp(airT * 2.6, 0, Math.PI)) * 1.85 - eAir * 35.5;
      const hz = lerp(10.6, -18.0, airT);
      // Keep pitch <= 78° (1.36 rad) so Ayrux dives sleekly head-first DOWN-FORWARD with his back & billowing cape toward camera!
      const divePitch = lerp(0.32, 1.36, easeOutCubic(clamp(airT / 0.45, 0, 1)));

      this.hero.applyPose({
        pos: [hx, hy, hz],
        rotY: Math.PI, // facing -Z toward the abyss
        rotX: airT > 0 ? divePitch : 0,
        squash: airT > 0 ? [0.94, 1.14, 0.94] : [1 + crouch * 0.12, 1 - crouch * 0.18, 1 + crouch * 0.12],
        pelvisY: airT > 0 ? 0 : -crouch * 0.24,
        torsoRot: [airT > 0 ? 0.14 : crouch * 0.32, 0, 0],
        headRot: [airT > 0 ? -0.46 : 0.15, 0, 0],
        leftArmRot: [airT > 0 ? 0.48 : 0.65 * crouch, 0, airT > 0 ? 0.56 : 0.2],
        rightArmRot: [airT > 0 ? 0.48 : 0.65 * crouch, 0, airT > 0 ? -0.56 : -0.2],
        leftLegRot: [airT > 0 ? 0.16 : -0.35 * crouch, 0, -0.08],
        rightLegRot: [airT > 0 ? 0.28 : 0.25 * crouch, 0, 0.08],
        capeRot: airT > 0
          ? [0.78 + Math.sin(t * 28) * 0.12, 0.14 + Math.cos(t * 32) * 0.16, 0.12 + Math.sin(t * 36) * 0.18]
          : capeWind(0.25, 6),
        tool: 'none',
      });

      // Exhilarating banked FPV drone swoop closer behind Ayrux so his heroic diving silhouette reads clearly!
      const weave = Math.sin(p * Math.PI * 1.85) * (isVert ? 1.5 : 2.6);
      camX = hx + lerp(1.8, 0.45, p) + weave * (1 - deepMix * 0.5);
      camY = hy + lerp(2.2, 2.9, p);
      camZ = hz + lerp(4.8, 3.3, p);
      lookX = lerp(hx, 0, deepMix * 0.65);
      lookY = lerp(hy - 0.6, -18.5, smoothstep(0.15, 0.95, p));
      lookZ = lerp(hz - 4.0, -19.0, smoothstep(0.15, 0.95, p));
      roll = -Math.sin(p * Math.PI * 1.85) * 0.23; // dramatic -13° -> +11° FPV bank!
      fov = lerp(isVert ? 74 : 64, isVert ? 86 : 76, p);

      this.post.bloom.strength = 0.22 + deepMix * 0.1;
      // Subtle speed/plunge emerald flash right at cavern entry (p > 0.92)
      const plungeFlash = smoothstep(0.92, 1.0, p);
      gu.uFlash.value = plungeFlash * 0.24;
      gu.uFlashColor.value.set('#7affc4');
      gu.uChromatic.value = 0.002 + deepMix * 0.006;
    }

    // ------------------------------------------------------------------
    // SHOT 4: Glowing Emerald Cave Reveal (6.50s–8.50s | F195–F255)
    // ------------------------------------------------------------------
    else if (shot.id === 4) {
      const lt = t - 6.5;
      const p = clamp(lt / 2.0, 0, 1);

      this.cave.update(t);
      this.sky.setPalette('#03120e', '#051f18', '#0a3b2c', '#020b08', '#42ffb0', [0, 1, 0], 0.35);
      this.fog.color.set('#05261c');
      this.fog.density = 0.036;
      this.hemiLight.color.set('#4affb8');
      this.hemiLight.groundColor.set('#092920');
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set('#80fff0');
      this.keyLight.intensity = 2.0;
      this.keyLight.position.set(1.5, 14, 3.0);
      this.setShadowBounds(0, 1.5, 0, 12);
      this.rimLight.color.set('#14ff92');
      this.rimLight.intensity = 2.8;
      this.rimLight.position.set(-4, 4, -10);
      this.rimLight.target.position.set(0, 1, 0);
      this.scene.environmentIntensity = 0.5;
      this.renderer.toneMappingExposure = 1.18;

      // Ayrux drops from skylight and lands on pedestal (0, 0, 0) at t = 7.00s (F210, lt = 0.50s)
      const landLt = 0.5;
      let hy = 0;
      let crouch = 0;
      let squashY = 1;
      let squashXZ = 1;
      let capeSnap = 0;
      let headYaw = 0;

      if (lt < landLt) {
        const fp = lt / landLt;
        hy = lerp(9.8, 0.0, easeInQuad(fp));
        squashY = 1.18;
        squashXZ = 0.9;
        capeSnap = 1.25;
      } else {
        const dtL = lt - landLt;
        // Heavy superhero three-point crouch F210-F216, hold, smooth rise F222-F242
        const squashEnv = Math.exp(-dtL * 11) * Math.sin(clamp(dtL / 0.14, 0, 1) * Math.PI);
        squashY = 1 - squashEnv * 0.24;
        squashXZ = 1 + squashEnv * 0.18;
        crouch = 1 - easeInOutCubic(clamp((dtL - 0.34) / 0.68, 0, 1));
        // Delayed follow-through cape snap settling late at F222 (dtL = 0.40s)
        capeSnap = Math.exp(-dtL * 5.2) * 1.15;
        // Curious survey head look left -> right after standing
        headYaw = Math.sin(clamp((dtL - 0.72) / 0.72, 0, 1) * Math.PI * 1.2) * 0.32;
      }

      const drawPick = smoothstep(1.38, 1.72, lt);
      this.hero.applyPose({
        pos: [0, hy, 0],
        rotY: lerp(0.18, -0.08, p),
        squash: [squashXZ, squashY, squashXZ],
        pelvisY: -crouch * 0.34,
        torsoRot: [crouch * 0.56 - (1 - crouch) * 0.04, crouch * 0.22, 0],
        headRot: [crouch * -0.25 + (1 - crouch) * -0.14, headYaw, 0],
        leftArmRot: [crouch * -0.95 + 0.05, 0, crouch * 0.24 + 0.12],
        rightArmRot: [crouch * 0.78 - drawPick * 0.48, 0, -0.18 - crouch * 0.22],
        leftLegRot: [crouch * -0.85, 0.12, -0.1],
        rightLegRot: [crouch * 0.65, -0.12, 0.1],
        capeRot: [
          0.24 + capeSnap + Math.sin(t * 4) * 0.08,
          0.16 + capeSnap * 0.65 + Math.sin(t * 4 - 1) * 0.08,
          0.18 + capeSnap * 0.4 + Math.sin(t * 4 - 2) * 0.09,
        ],
        browAngle: lerp(-0.14, 0.24, drawPick),
        browLift: lerp(0.28, -0.1, drawPick),
        tool: drawPick > 0.2 ? 'pickaxe' : 'none',
      });

      // Sweeping cathedral glide decelerating toward pedestal + landing shake
      const ep = easeOutCubic(p);
      const arc = lerp(-0.42, 0.24, ep);
      const dist = lerp(isVert ? 10.6 : 9.4, isVert ? 4.8 : 3.9, ep);
      const sk = impactShake(t, 7.0, 0.36, 0.22, 2);
      camX = Math.sin(arc) * dist + sk.x;
      camY = lerp(5.4, 1.68, ep) + sk.y;
      camZ = Math.cos(arc) * dist;
      lookX = 0;
      lookY = lerp(2.6, 1.08, ep);
      lookZ = -1.2 * (1 - ep);
      roll = lerp(-0.08, 0.015, ep) + sk.roll;
      fov = isVert ? 60 : 50;

      // Soft entry flash decaying from Shot 3 plunge
      const entryFlash = Math.exp(-lt * 10) * 0.18;
      gu.uFlash.value = entryFlash;
      gu.uFlashColor.value.set('#7affc4');
      gu.uChromatic.value = Math.exp(-Math.max(0, t - 7.0) * 14) * (t >= 7.0 ? 0.004 : 0);
      this.post.bloom.strength = 0.28;
      gu.uShadowTint.value.set('#051f18');
      gu.uHighlightTint.value.set('#d8fff0');
      gu.uTintAmount.value = 0.2;
    }

    // ------------------------------------------------------------------
    // SHOT 5: Quick Flash 1 — MINING (8.50s–9.50s | F255–F285)
    // ------------------------------------------------------------------
    else if (shot.id === 5) {
      const lt = t - 8.5;
      const hitLt = 0.5; // Beat 19, t = 9.00s (F270)
      this.cave.update(t);
      this.sky.setPalette('#03100d', '#041b15', '#093427', '#020806', '#2effa0', [0, 1, 0], 0.25);
      this.fog.color.set('#052119');
      this.fog.density = 0.045;
      this.hemiLight.color.set('#5effc2');
      this.hemiLight.groundColor.set('#08241c');
      this.hemiLight.intensity = 0.82;
      this.keyLight.color.set('#b8fff4');
      this.keyLight.intensity = 2.4;
      this.keyLight.position.set(3.8, 5.5, 1.2);
      this.setShadowBounds(5.6, 1.0, -3.2, 5);
      this.rimLight.color.set('#18ff92');
      this.rimLight.intensity = 3.2;
      this.rimLight.position.set(7.5, 3.0, -4.5);
      this.rimLight.target.position.set(5.1, 1.1, -3.2);

      // Subtle 3-frame hit-stop velocity dip at t = 9.00..9.09s
      let animLt = lt;
      if (lt > hitLt && lt < hitLt + 0.09) {
        animLt = hitLt + (lt - hitLt) * 0.2;
      } else if (lt >= hitLt + 0.09) {
        animLt = lt - 0.072;
      }

      // Strong overhead anticipation wind-up (F255..F264) -> explosive downward slam (F270)
      let armX: number;
      let torsoX: number;
      let torsoY: number;
      let pelvisY: number;
      let sqY = 1;
      let sqXZ = 1;
      if (animLt < 0.3) {
        const w = easeOutCubic(animLt / 0.3);
        armX = lerp(-0.85, -2.85, w);
        torsoX = lerp(0, -0.36, w);
        torsoY = lerp(0, -0.34, w);
        pelvisY = w * 0.09;
        sqY = 1 + w * 0.08;
        sqXZ = 1 - w * 0.05;
      } else if (animLt < hitLt) {
        const s = easeInCubic((animLt - 0.3) / (hitLt - 0.3));
        armX = lerp(-2.85, -0.35, s);
        torsoX = lerp(-0.36, 0.38, s);
        torsoY = lerp(-0.34, 0.28, s);
        pelvisY = lerp(0.09, -0.14, s);
      } else {
        const f = easeOutCubic(clamp((animLt - hitLt) / 0.28, 0, 1));
        armX = lerp(-0.35, -0.58, f);
        torsoX = lerp(0.38, 0.24, f);
        torsoY = lerp(0.28, 0.18, f);
        pelvisY = lerp(-0.14, -0.06, f);
        const imp = Math.exp(-(animLt - hitLt) * 14);
        sqY = 1 - imp * 0.16;
        sqXZ = 1 + imp * 0.12;
      }

      this.hero.applyPose({
        pos: [5.0, 0, -3.2],
        rotY: Math.PI * 0.5, // facing +X straight at Emerald Ore (6.4, 0.85, -3.2)
        squash: [sqXZ, sqY, sqXZ],
        pelvisY,
        torsoRot: [torsoX, torsoY, 0],
        headRot: [torsoX * 0.35, -torsoY * 0.4, 0],
        leftArmRot: [armX * 0.55 - 0.3, 0, 0.24],
        rightArmRot: [armX, 0, -0.08],
        leftLegRot: [-0.28, 0, -0.06],
        rightLegRot: [0.32, 0, 0.06],
        capeRot: animLt < hitLt ? [0.65, 0.4, 0.3] : [0.22, 0.55, 0.72],
        browAngle: 0.38,
        browLift: -0.22,
        tool: 'pickaxe',
        toolRot: [0.18, 0, 0],
      });

      const sk = impactShake(t, 9.0, 0.34, 0.26, 3);
      const push = easeOutCubic(clamp(lt / 1.0, 0, 1));
      camX = lerp(5.1, 5.45, push) + sk.x;
      camY = lerp(1.18, 1.08, push) + sk.y;
      camZ = lerp(isVert ? 0.85 : -0.15, isVert ? 0.25 : -0.72, push);
      lookX = 5.72;
      lookY = 1.02;
      lookZ = -3.2;
      roll = -0.03 + sk.roll;
      fov = isVert ? 54 : 44;

      const dtH = t - 9.0;
      if (dtH >= 0) {
        const fl = Math.exp(-dtH * 15);
        gu.uFlash.value = fl * 0.24;
        gu.uFlashColor.value.set('#baffde');
        gu.uChromatic.value = fl * 0.009;
      }
      this.post.bloom.strength = 0.28;
      gu.uShadowTint.value.set('#041c15');
      gu.uHighlightTint.value.set('#d8fff0');
      gu.uTintAmount.value = 0.2;
    }

    // ------------------------------------------------------------------
    // SHOT 6: Quick Flash 2 — CRAFTING (9.50s–10.50s | F285–F315)
    // ------------------------------------------------------------------
    else if (shot.id === 6) {
      const lt = t - 9.5;
      this.craft.update(t);
      this.sky.setPalette('#120c09', '#1e140e', '#301d12', '#0a0705', '#ffaa44', [0, 0.2, -1], 0.2);
      this.fog.color.set('#141010');
      this.fog.density = 0.065;
      this.hemiLight.color.set('#ffd29c');
      this.hemiLight.groundColor.set('#261a14');
      this.hemiLight.intensity = 0.54;
      this.keyLight.color.set('#ffcf91');
      this.keyLight.intensity = 1.25;
      this.keyLight.position.set(2.5, 4.8, 3.2);
      this.setShadowBounds(0, 0.8, 0, 5);
      this.rimLight.color.set('#1eff9e');
      this.rimLight.intensity = 1.4;
      this.rimLight.position.set(0, 3.2, -4.5);
      this.rimLight.target.position.set(0, 1.2, 0);

      // Hero leans over crafting table behind it, then lifts hand to snatch forged sword!
      const forged = lt >= 0.5;
      const tapPulse = !forged ? Math.abs(Math.sin(lt * Math.PI * 6.5)) : 0;
      const reach = forged ? easeOutBack(clamp((lt - 0.5) / 0.36, 0, 1), 1.3) : 0;
      this.hero.applyPose({
        pos: [-0.15, 0, -1.08],
        rotY: 0.08,
        pelvisY: forged ? reach * 0.06 : -0.08,
        torsoRot: [forged ? lerp(0.28, -0.06, reach) : 0.26, forged ? reach * 0.14 : 0, 0],
        headRot: [forged ? lerp(0.32, -0.18, reach) : 0.34, 0, 0],
        leftArmRot: [forged ? -0.95 - reach * 0.2 : -0.9 - tapPulse * 0.28, 0, 0.2],
        rightArmRot: [forged ? lerp(-1.1, -1.65, reach) : -1.05 + tapPulse * 0.32, -0.16, -0.18],
        capeRot: capeWind(0.08, 4.0),
        browAngle: 0.28,
        tool: 'none',
      });

      const sk = impactShake(t, 10.0, 0.3, 0.16, 4);
      const ep = easeOutCubic(clamp(lt / 1.0, 0, 1));
      const popUp = forged ? easeOutExpo(clamp((lt - 0.5) / 0.35, 0, 1)) * 0.28 : 0;
      camX = lerp(isVert ? 1.2 : 1.75, isVert ? 0.65 : 1.08, ep) + sk.x;
      camY = lerp(2.15, 1.88, ep) + popUp + sk.y;
      camZ = lerp(isVert ? 4.05 : 3.35, isVert ? 3.35 : 2.75, ep);
      lookX = 0;
      lookY = lerp(1.22, 1.48, ep);
      lookZ = -0.12;
      roll = 0.02 + sk.roll;
      fov = isVert ? 56 : 46;

      const dtF = t - 10.0;
      if (dtF >= 0) {
        const fl = Math.exp(-dtF * 12);
        gu.uFlash.value = fl * 0.26;
        gu.uFlashColor.value.set('#d4ffff');
        gu.uChromatic.value = fl * 0.007;
      }
      this.post.bloom.strength = 0.26 + (dtF >= 0 ? Math.exp(-dtF * 7) * 0.14 : 0);
      gu.uShadowTint.value.set('#1f1208');
      gu.uHighlightTint.value.set('#fff3d4');
      gu.uTintAmount.value = 0.18;
    }

    // ------------------------------------------------------------------
    // SHOT 7: Quick Flash 3 — FIGHTING (10.50s–11.50s | F315–F345)
    // ------------------------------------------------------------------
    else if (shot.id === 7) {
      const lt = t - 10.5;
      const slashLt = 0.5; // Beat 23, t = 11.00s (F330)
      this.fight.update(t);
      this.sky.setPalette('#0e0712', '#1c0b0e', '#4f1b0a', '#260904', '#ff6a1f', [0, -0.2, -1], 0.35);
      this.fog.color.set('#1a0d10');
      this.fog.density = 0.044;
      this.hemiLight.color.set('#4affb8');
      this.hemiLight.groundColor.set('#802408');
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set('#ffba80');
      this.keyLight.intensity = 2.3;
      this.keyLight.position.set(-2.5, 4.5, 4.5);
      this.setShadowBounds(0.4, 1.0, 0, 7);
      this.rimLight.color.set('#28ffa8');
      this.rimLight.intensity = 3.0;
      this.rimLight.position.set(1.5, 4.2, -6.5);
      this.rimLight.target.position.set(0, 1, 0);

      // Coil deep combat anticipation (F315..F324) -> explosive diagonal sword slash (F330)!
      let hx = -1.25;
      let torsoY = 0;
      let torsoX = 0;
      let rArmX = -1.1;
      let rArmZ = -0.2;
      let rArmY = 0;
      let pelvisY = -0.18;

      if (lt < 0.34) {
        const c = easeOutCubic(lt / 0.34);
        hx = lerp(-1.45, -1.62, c);
        pelvisY = lerp(-0.12, -0.34, c);
        torsoX = lerp(0.15, 0.32, c);
        torsoY = lerp(-0.2, -0.92, c);
        rArmX = lerp(-0.9, -1.75, c);
        rArmY = lerp(0, -0.95, c);
        rArmZ = -0.45;
      } else if (lt < slashLt) {
        const s = easeInCubic((lt - 0.34) / (slashLt - 0.34));
        hx = lerp(-1.62, -0.58, s);
        pelvisY = lerp(-0.34, -0.2, s);
        torsoX = lerp(0.32, 0.24, s);
        torsoY = lerp(-0.92, 0.78, s);
        rArmX = lerp(-1.75, -0.85, s);
        rArmY = lerp(-0.95, 0.95, s);
        rArmZ = lerp(-0.45, 0.38, s);
      } else {
        const f = easeOutCubic(clamp((lt - slashLt) / 0.42, 0, 1));
        hx = lerp(-0.58, -0.32, f);
        pelvisY = lerp(-0.2, -0.12, f);
        torsoX = lerp(0.24, 0.14, f);
        torsoY = lerp(0.78, 0.96, f);
        rArmX = lerp(-0.85, -0.72, f);
        rArmY = lerp(0.95, 1.15, f);
        rArmZ = lerp(0.38, 0.48, f);
      }

      this.hero.applyPose({
        pos: [hx, 0, 0.22],
        rotY: Math.PI * 0.44, // facing right toward Creeper
        pelvisY,
        torsoRot: [torsoX, torsoY, 0],
        headRot: [-0.08, -torsoY * 0.55, 0],
        leftArmRot: [0.55, 0, 0.52],
        rightArmRot: [rArmX, rArmY, rArmZ],
        leftLegRot: [-0.46, 0.15, -0.14],
        rightLegRot: [0.52, -0.15, 0.14],
        capeRot: lt < slashLt ? [0.46, 0.16, 0.08] : [0.68, -0.08, 0.14],
        capeSwayY: lt >= slashLt ? -0.32 : 0.18,
        browAngle: 0.44,
        browLift: -0.26,
        tool: 'sword',
        toolRot: [0.05, 0, lt >= slashLt ? -0.35 : 0.1],
      });

      const sk = impactShake(t, 11.0, 0.4, 0.34, 5);
      const p = clamp(lt / 1.0, 0, 1);
      // Accelerating whip-zoom after slash into the pre-drop void
      const whip = smoothstep(0.65, 1.0, p);
      camX = lerp(-0.15, 0.65, easeInOutCubic(p)) + sk.x;
      camY = lerp(1.22, 1.12, p) + sk.y;
      camZ = lerp(isVert ? 6.5 : 4.85, isVert ? 3.2 : 2.35, easeInQuad(p) * 0.55 + whip * 0.45);
      lookX = lerp(0.42, 0.55, p);
      lookY = 1.06;
      lookZ = -0.22;
      roll = -0.12 + sk.roll - whip * 0.14; // aggressive -7° Dutch tilt
      fov = lerp(isVert ? 60 : 50, isVert ? 74 : 62, whip);

      const dtS = t - 11.0;
      if (dtS >= 0) {
        const fl = Math.exp(-dtS * 14);
        gu.uFlash.value = fl * 0.26;
        gu.uFlashColor.value.set('#ffe4a8');
        gu.uChromatic.value = fl * 0.012 + whip * 0.008;
      }
      this.post.bloom.strength = 0.28 + (dtS >= 0 ? Math.exp(-dtS * 7) * 0.14 : 0);
      gu.uShadowTint.value.set('#0c1f24');
      gu.uHighlightTint.value.set('#ffd9b0');
      gu.uTintAmount.value = 0.22;
    }

    // ------------------------------------------------------------------
    // SHOTS 8 & 9: Pre-Drop Suction + AYRUX 3D Block Logo Slam (11.5–15.0s)
    // ------------------------------------------------------------------
    else {
      this.logo.update(t, aspect, this.height);
      const isDrop = t >= 12.0;
      const dt = t - 12.0;

      this.sky.setPalette('#06081a', '#16102b', isDrop ? '#4a1d08' : '#1b0c06', '#060305', '#ff9d2e', [0, 0.08, -1], isDrop ? 0.52 : 0.22);
      this.fog.color.set('#0e0708');
      this.fog.density = 0.022;
      this.hemiLight.color.set('#ffd28a');
      this.hemiLight.groundColor.set('#2b1104');
      this.hemiLight.intensity = isDrop ? 0.65 : 0.24;
      this.keyLight.color.set('#fff3d4');
      this.keyLight.intensity = isDrop ? 1.2 : 0.35;
      this.keyLight.position.set(-4, 7, 11);
      this.setShadowBounds(0, 0, 0, 12);
      this.rimLight.color.set('#ff9e2c');
      this.rimLight.intensity = isDrop ? 1.65 : 0.3;
      this.rimLight.position.set(0, 3, -9);
      this.rimLight.target.position.set(0, 0.4, 0);
      this.scene.environmentIntensity = isDrop ? 0.5 : 0.16;
      this.renderer.toneMappingExposure = isDrop ? 0.98 : 0.9;

      if (!isDrop) {
        // Shot 8: Rapid anticipation pull-back (11.50..12.00s)
        const p = clamp((t - 11.5) / 0.5, 0, 1);
        camX = 0;
        camY = 0.45;
        camZ = lerp(isVert ? 8.8 : 8.2, isVert ? 12.2 : 11.4, easeOutCubic(p));
        lookX = 0;
        lookY = 0.42;
        lookZ = 0;
        fov = isVert ? 56 : 42;
        gu.uVignette.value = lerp(0.45, 0.88, p);
        gu.uChromatic.value = p * 0.008;
        this.post.bloom.strength = 0.24 + p * 0.14;
      } else {
        // Shot 9: Heavy damped shake -> majestic slow push-in (12.00..15.00s)
        const sk = impactShake(t, 12.0, 0.62, 0.42, 7);
        const holdP = clamp(dt / 3.0, 0, 1);
        const driftX = Math.sin(dt * 1.1) * 0.08 * smoothstep(0.4, 1.0, dt);
        const driftY = Math.cos(dt * 0.85) * 0.05 * smoothstep(0.4, 1.0, dt);
        camX = driftX + sk.x;
        camY = 0.36 + driftY + sk.y;
        camZ = lerp(isVert ? 11.3 : 10.65, isVert ? 10.45 : 9.75, easeOutQuad(holdP));
        lookX = 0;
        lookY = isVert ? 0.25 : 0.14;
        lookZ = 0;
        roll = sk.roll;
        fov = isVert ? 56 : 42;

        const slam = Math.exp(-dt * 7.5);
        gu.uFlash.value = slam * 0.34;
        gu.uFlashColor.value.set('#ffefc2');
        gu.uChromatic.value = slam * 0.012;
        gu.uVignette.value = lerp(0.46, 0.34, smoothstep(0, 0.7, dt));
        this.post.bloom.strength = 0.26 + slam * 0.18;
        gu.uShadowTint.value.set('#140a08');
        gu.uHighlightTint.value.set('#fff0cf');
        gu.uTintAmount.value = 0.16;
      }
    }

    // Apply camera transform & roll
    this.camera.fov = fov;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(lookX, lookY, lookZ);
    if (Math.abs(roll) > 1e-5) {
      this.camera.rotateZ(roll);
    }
    // Keep sky dome centered on camera
    this.sky.mesh.position.copy(this.camera.position);

    // Global gentle fade-in (F0..F9) and graceful fade-out (F432..F450)
    const fadeIn = smoothstep(0.0, 0.3, t);
    const fadeOut = 1.0 - smoothstep(14.35, 14.98, t);
    gu.uFade.value = fadeIn * fadeOut;

    this.post.composer.render();
  }

  public dispose(): void {
    this.disposed = true;
    this.post.dispose();
    this.logo.dispose();
    this.textures.dispose();
    this.envTarget.dispose();
    this.renderer.dispose();
  }
}
