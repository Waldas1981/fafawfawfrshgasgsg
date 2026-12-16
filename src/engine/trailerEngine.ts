import * as THREE from 'three';
import {
  clamp,
  DURATION_SEC,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuart,
  impactShake,
  invLerp,
  lerp,
  smoothstep,
} from '../data/timeline';
import { MidnightHeroRig } from './midnightRig';
import { createMidnightTextures, type MidnightTexturePack } from './midnightTextures';
import { createPostPipeline, type PostPipeline } from './postProcess';
import { createDarkRoomStage, type DarkRoomStage } from './stages/darkRoomStage';
import { createSnowTaigaStage, type SnowTaigaStage } from './stages/snowTaigaStage';
import {
  SKIN_PRESETS,
  THEME_PRESETS,
  type AspectRatio,
  type SkinPresetId,
  type ThemeId,
  type TrailerConfig,
} from './types';

const _proj = new THREE.Vector3();
const _toMoon = new THREE.Vector3();
const _camFwd = new THREE.Vector3();

/** Deterministic ceiling-lamp electrical flicker profile (0 = dark, 1 = full steady warm glow) */
function lampFlickerOn(t: number): number {
  if (t < 0.36) return 0.0;
  if (t < 0.44) return 0.88; // sharp initial spark click
  if (t < 0.54) return 0.08; // brief dark dip
  if (t < 0.62) return 0.68; // second sputter
  if (t < 0.68) return 0.22; // quick blink
  if (t < 0.86) return lerp(0.55, 1.0, (t - 0.68) / 0.18);
  // Barely perceptible organic filament hum
  return 0.99 + Math.sin(t * 42.0) * 0.012;
}

/** Deterministic violent flicker during Shot 6 (9.90..10.60s) */
function lampFlickerViolent(p: number): number {
  if (p < 0.14) return 0.95;
  if (p < 0.24) return 0.12;
  if (p < 0.38) return 1.15;
  if (p < 0.48) return 0.06;
  if (p < 0.64) return 1.05;
  if (p < 0.74) return 0.16;
  if (p < 0.88) return 1.18;
  return 0.08;
}

export class TrailerEngine {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly post: PostPipeline;
  public readonly textures: MidnightTexturePack;
  public readonly room: DarkRoomStage;
  public readonly taiga: SnowTaigaStage;
  public readonly hero: MidnightHeroRig;
  public readonly keyLight: THREE.DirectionalLight;

  private readonly ambientHemi: THREE.HemisphereLight;
  private readonly taigaFog = new THREE.FogExp2('#152945', 0.036);
  private readonly roomFog = new THREE.FogExp2('#070504', 0.072);

  private config: TrailerConfig;
  private width: number;
  private height: number;
  private lastTitleSig = '';
  private lastSkinId: SkinPresetId;
  private lastCustomSkinUrl: string | null = null;
  private lastCapeSig = '';
  private lastThemeId: ThemeId;

  constructor(canvas: HTMLCanvasElement, width: number, height: number, initialConfig: TrailerConfig) {
    this.canvas = canvas;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.config = { ...initialConfig };

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Filmic AgX gives velvety shadow roll-off & smooth creamy moon/lamp highlights (matches image-1 & image-2!)
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04060b');

    this.camera = new THREE.PerspectiveCamera(38, this.width / this.height, 0.1, 260);
    this.scene.add(this.camera);

    this.ambientHemi = new THREE.HemisphereLight('#241c14', '#080604', 0.22);
    this.scene.add(this.ambientHemi);

    this.textures = createMidnightTextures();
    const theme = THEME_PRESETS[this.config.themeId] ?? THEME_PRESETS['crimson-forge'];

    this.room = createDarkRoomStage(this.textures);
    this.taiga = createSnowTaigaStage(
      this.textures,
      this.config.channelName,
      this.config.uppercase,
      this.config.tagline,
      theme,
    );
    this.scene.add(this.room.group, this.taiga.group);

    this.keyLight = this.taiga.moonLight;

    this.hero = new MidnightHeroRig(
      this.textures,
      this.config.skinPresetId,
      this.config.capeColor,
      theme.accentHex,
    );
    this.hero.setEyeColor(theme.accentHex || SKIN_PRESETS[this.config.skinPresetId]?.eyes || '#ff2e7a');
    this.scene.add(this.hero.root);

    this.lastSkinId = this.config.skinPresetId;
    this.lastThemeId = this.config.themeId;
    this.lastCapeSig = `${this.config.capeColor}|${theme.accentHex}`;
    this.lastTitleSig = `${this.config.channelName}|${this.config.uppercase}|${this.config.tagline}|${this.config.themeId}`;

    this.post = createPostPipeline(this.renderer, this.scene, this.camera, this.width, this.height);

    if (this.config.customSkinDataUrl) {
      this.loadCustomSkin(this.config.customSkinDataUrl);
    }
  }

  public getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  public setSize(width: number, height: number): void {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.setSize(w, h);
  }

  private loadCustomSkin(url: string | null): void {
    this.lastCustomSkinUrl = url;
    if (!url) {
      this.hero.setCustomSkin(null, this.config.skinPresetId);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.lastCustomSkinUrl === url) {
        this.hero.setCustomSkin(img, this.config.skinPresetId);
      }
    };
    img.src = url;
  }

  public updateConfig(next: TrailerConfig): void {
    this.config = { ...next };
    const theme = THEME_PRESETS[this.config.themeId] ?? THEME_PRESETS['crimson-forge'];

    if (this.config.skinPresetId !== this.lastSkinId) {
      this.lastSkinId = this.config.skinPresetId;
      if (!this.config.customSkinDataUrl) {
        this.hero.setSkinPreset(this.config.skinPresetId);
      }
    }
    if (this.config.customSkinDataUrl !== this.lastCustomSkinUrl) {
      this.loadCustomSkin(this.config.customSkinDataUrl);
    }
    if (this.config.themeId !== this.lastThemeId) {
      this.lastThemeId = this.config.themeId;
    }
    this.hero.setEyeColor(theme.accentHex);

    const capeSig = `${this.config.capeColor}|${theme.accentHex}`;
    if (capeSig !== this.lastCapeSig) {
      this.lastCapeSig = capeSig;
      this.hero.setCapeStyle(this.config.capeColor, theme.accentHex);
    }

    const titleSig = `${this.config.channelName}|${this.config.uppercase}|${this.config.tagline}|${this.config.themeId}`;
    if (titleSig !== this.lastTitleSig) {
      this.lastTitleSig = titleSig;
      this.taiga.rebuildTitle(this.config.channelName, this.config.uppercase, this.config.tagline, theme);
    }
  }

  /** Project 3D world-space moon into screen UV [0..1] for real occlusion-based volumetric god-rays */
  private updateMoonGodRays(baseStrength: number, colorHex = '#6ca4eb'): void {
    this.camera.updateMatrixWorld();
    _toMoon.copy(this.taiga.moonPos).sub(this.camera.position).normalize();
    this.camera.getWorldDirection(_camFwd);
    const facing = _toMoon.dot(_camFwd);
    if (facing <= 0.08 || baseStrength <= 0.001) {
      this.post.setGodRays(0);
      return;
    }
    _proj.copy(this.taiga.moonPos).project(this.camera);
    const u = _proj.x * 0.5 + 0.5;
    const v = _proj.y * 0.5 + 0.5;
    // Gently attenuate if moon drifts far off-screen
    const edge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5));
    const vis = smoothstep(1.35, 0.45, edge) * smoothstep(0.08, 0.45, facing);
    this.post.setGodRays(baseStrength * vis, u, v, colorHex, this.camera.near, this.camera.far);
  }

  public renderAtTime(rawTime: number, aspectRatio: AspectRatio = this.config.aspectRatio): void {
    const t = clamp(rawTime, 0, DURATION_SEC);
    const isPortrait = aspectRatio === '9:16';
    const fovPad = isPortrait ? 14 : 0;

    // Reset post-processing defaults each frame
    const gu = this.post.grade.uniforms;
    gu.uTime.value = t;
    gu.uChromatic.value = 0;
    gu.uFlash.value = 0;
    gu.uLetterbox.value = this.config.letterbox && !isPortrait ? 0.115 : 0.0;
    gu.uGrain.value = 0.009;
    gu.uLift.value = 0.004;
    this.post.setDof(5, 4, 0);
    this.post.setGodRays(0);
    this.post.bloom.threshold = 0.85;
    this.post.bloom.strength = 0.28;
    this.post.bloom.radius = 0.55;

    // Smooth global fade-in (first 2 frames) & gentle fade-out at end (14.00..15.00s)
    const fadeOut = 1 - smoothstep(14.0, 14.96, t);
    gu.uFade.value = fadeOut;

    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    let camFov = 38;
    let camRoll = 0;

    // =========================================================================
    // SHOT 1 (0.00–2.40s): The Dark Room — Single Ceiling Lamp Flickers On (image-1!)
    // =========================================================================
    if (t < 2.4) {
      const p = invLerp(0, 2.4, t);
      const lamp = lampFlickerOn(t);

      this.room.group.visible = true;
      this.taiga.group.visible = false;
      this.hero.root.visible = true;
      this.scene.background = new THREE.Color('#060403');
      this.scene.fog = this.roomFog;
      this.roomFog.density = 0.068;
      this.ambientHemi.color.set('#2b1e12');
      this.ambientHemi.groundColor.set('#0a0704');
      this.ambientHemi.intensity = 0.12 + lamp * 0.26;
      this.renderer.toneMappingExposure = 1.1;

      this.room.update({
        t,
        lampPower: lamp,
        showTableSword: true,
        showTableObserver: false,
        observerLit: false,
        showRedstoneTorch: false,
      });

      // Exact image-1 seated hunched pose behind the spruce trapdoor table (raised cleanly so chest/arms sit ABOVE wood!)
      const breath = Math.sin(t * 1.9) * 0.02;
      const eyeIntro = smoothstep(0.55, 1.05, t);
      this.hero.applyPose({
        x: 0.28,
        y: 0.06,
        z: -0.34,
        rotY: -0.26,
        bodyX: 0.28 + breath,
        bodyY: 0.08,
        headX: 0.36 - breath * 0.5,
        headY: 0.14,
        headZ: 0.04,
        // Left bent arm draped visibly forward onto the right edge of the table (exact image-1 bend!)
        leftArmX: -0.78,
        leftArmY: -0.26,
        leftArmZ: 0.36,
        leftElbow: -1.18,
        // Right bent arm resting near the upright iron sword on the left edge of the table
        rightArmX: -0.78,
        rightArmY: 0.28,
        rightArmZ: -0.26,
        rightElbow: -1.05,
        // Seated bent legs tucked neatly behind the spruce post
        leftLegX: -1.42,
        rightLegX: -1.48,
        leftKnee: 1.48,
        rightKnee: 1.48,
        eyeGlow: 0.18 + eyeIntro * 1.15,
        brow: 0.14,
        carryObserver: false,
        showSword: false,
        showCape: false,
      });

      // Exact image-1 framing: full recessed square lamp centered at top, Ayrux seated slightly right of center, warm wood floor strip at bottom!
      const ep = easeInOutCubic(p);
      camPos.set(lerp(-0.62, -0.5, ep), lerp(1.32, 1.28, ep), lerp(4.28, 3.88, ep));
      camLook.set(lerp(-0.18, -0.1, ep), lerp(1.68, 1.62, ep), 0.0);
      camFov = 51 + fovPad;

      // Subtle warm flicker pop on the first ignition spark
      if (t >= 0.36 && t < 0.42) {
        gu.uFlash.value = (1 - (t - 0.36) / 0.06) * 0.08;
        (gu.uFlashColor.value as THREE.Color).set('#ffe8c4');
      }
      this.post.bloom.threshold = 0.78;
      this.post.bloom.strength = 0.34;
      this.post.bloom.radius = 0.65;
      gu.uVignette.value = 0.62;
      (gu.uShadowTint.value as THREE.Color).set('#120c07');
      (gu.uHighlightTint.value as THREE.Color).set('#fff2db');
      gu.uTintAmount.value = 0.16;
      gu.uContrast.value = 1.07;
      gu.uSaturation.value = 1.02;
    }

    // =========================================================================
    // SHOT 2 (2.40–5.00s): Moonlit Snowy Taiga — Wide Crossing + Observer (image-2!)
    // =========================================================================
    else if (t < 5.0) {
      const lt = t - 2.4;
      const p = invLerp(0, 2.6, lt);

      this.room.group.visible = false;
      this.taiga.group.visible = true;
      this.hero.root.visible = true;
      this.scene.background = new THREE.Color('#010308');
      this.scene.fog = this.taigaFog;
      this.taigaFog.color.set('#0e2038');
      this.taigaFog.density = 0.025;
      this.ambientHemi.intensity = 0.0;
      this.renderer.toneMappingExposure = 1.08;

      this.taiga.moonLight.intensity = 3.85;
      this.taiga.hemiLight.intensity = 0.62;
      this.taiga.rimLight.intensity = 1.05;

      this.taiga.update({
        t,
        moonAzimuth: 0.31,
        moonElevation: 0.44,
        moonGlow: 1.18,
        showLantern: false,
        snowOpacity: 0.58,
      });

      // Ayrux strides steadily right-to-left INSIDE the shadowed lower-right foreground carrying the Observer (exact image-2!)
      const walkX = lerp(2.85, 0.75, p);
      const walkZ = lerp(2.55, 2.05, p);
      const cycle = lt * 4.8; // synced with ~0.65s snow footsteps!
      const stride = Math.sin(cycle);
      const bob = Math.abs(Math.cos(cycle)) * 0.065;
      this.hero.applyPose({
        x: walkX,
        y: 0.5 + bob,
        z: walkZ,
        rotY: -Math.PI * 0.54, // facing left across the clearing
        bodyX: 0.12 + Math.abs(stride) * 0.04,
        headX: 0.05,
        headY: 0.38, // subtle glance slightly toward the camera so glowing magenta eyes read crisply!
        // Both arms bent forward cradling the vanilla Observer block
        leftArmX: -0.92,
        leftArmY: -0.18,
        leftArmZ: 0.08,
        leftElbow: -0.68,
        rightArmX: -0.92,
        rightArmY: 0.18,
        rightArmZ: -0.08,
        rightElbow: -0.68,
        leftLegX: stride * 0.58,
        rightLegX: -stride * 0.58,
        leftKnee: Math.max(0, -stride) * 0.48 + 0.08,
        rightKnee: Math.max(0, stride) * 0.48 + 0.08,
        eyeGlow: 1.65,
        brow: 0.12,
        carryObserver: true,
        observerLit: false,
        showSword: false,
        showCape: false,
      });

      // Exact image-2 low wide-angle vista: icy snow clearing, left dark spruce overhang + ferns, square moon upper-right, Ayrux lower-right!
      const ep = easeOutCubic(p);
      camPos.set(lerp(-0.45, -1.05, ep), lerp(1.48, 1.56, ep), lerp(7.85, 7.15, ep));
      camLook.set(lerp(0.95, 0.55, ep), lerp(3.15, 3.25, ep), -8.5);
      camFov = 48 + fovPad;

      this.camera.fov = camFov;
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(camPos);
      this.camera.lookAt(camLook);

      // REAL occlusion-based volumetric cobalt-blue moonlight god-rays slicing through the spruce leaves!
      this.updateMoonGodRays(2.15, '#4c8ef0');
      this.post.bloom.threshold = 0.92;
      this.post.bloom.strength = 0.34;
      this.post.bloom.radius = 0.55;
      gu.uVignette.value = 0.52;
      (gu.uShadowTint.value as THREE.Color).set('#040b18');
      (gu.uHighlightTint.value as THREE.Color).set('#e6f2ff');
      gu.uTintAmount.value = 0.16;
      gu.uContrast.value = 1.1;
      gu.uSaturation.value = 1.08;
    }

    // =========================================================================
    // SHOT 3 (5.00–7.00s): Dark Room Close-Up — Ayrux Looks Up, Eyes Ignite
    // =========================================================================
    else if (t < 7.0) {
      const lt = t - 5.0;
      const p = invLerp(0, 2.0, lt);

      this.room.group.visible = true;
      this.taiga.group.visible = false;
      this.hero.root.visible = true;
      this.scene.background = new THREE.Color('#050302');
      this.scene.fog = this.roomFog;
      this.roomFog.density = 0.085;
      this.ambientHemi.color.set('#261a10');
      this.ambientHemi.groundColor.set('#080503');
      this.ambientHemi.intensity = 0.34;
      this.renderer.toneMappingExposure = 1.12;

      const obsLit = lt > 1.35;
      this.room.update({
        t,
        lampPower: 0.92 + Math.sin(t * 38) * 0.02,
        showTableSword: true,
        showTableObserver: true,
        observerLit: obsLit,
        showRedstoneTorch: true,
      });

      // Slowly raise head from bowed shadow straight toward camera lens (0.35s -> 1.55s)!
      const lift = easeInOutCubic(invLerp(0.35, 1.55, lt));
      const blink = lt > 0.2 && lt < 0.36 ? Math.sin(((lt - 0.2) / 0.16) * Math.PI) : 0;
      const reach = easeOutCubic(invLerp(0.95, 1.75, lt));
      this.hero.applyPose({
        x: 0.24,
        y: 0.06,
        z: -0.34,
        rotY: -0.14,
        bodyX: lerp(0.28, 0.16, lift),
        bodyY: 0.04,
        headX: lerp(0.42, -0.04, lift),
        headY: lerp(0.18, 0.02, lift),
        headZ: lerp(0.06, -0.02, lift),
        leftArmX: -0.82,
        leftArmY: -0.24,
        leftArmZ: 0.24,
        leftElbow: -1.06,
        rightArmX: lerp(-0.8, -1.02, reach),
        rightArmY: lerp(0.28, 0.16, reach),
        rightArmZ: -0.18,
        rightElbow: lerp(-0.94, -0.58, reach),
        leftLegX: -1.42,
        rightLegX: -1.48,
        leftKnee: 1.48,
        rightKnee: 1.48,
        eyeGlow: lerp(1.0, 1.55, lift),
        blink,
        brow: lerp(0.12, 0.38, lift),
        carryObserver: false,
        showSword: false,
        showCape: false,
      });

      // Tight intense creep-in with silky shallow DOF keeping Ayrux's eyes razor-sharp & unobstructed!
      const ep = easeInOutCubic(p);
      camPos.set(lerp(-0.12, -0.02, ep), lerp(1.78, 1.82, ep), lerp(2.1, 1.62, ep));
      camLook.set(0.18, lerp(1.66, 1.72, lift), -0.15);
      camFov = 36 + fovPad;

      this.post.setDof(camPos.distanceTo(new THREE.Vector3(0.22, 1.72, -0.2)), 1.05, 5.2);
      this.post.bloom.threshold = 0.72;
      this.post.bloom.strength = 0.36;
      this.post.bloom.radius = 0.62;
      gu.uVignette.value = 0.66;
      (gu.uShadowTint.value as THREE.Color).set('#120a08');
      (gu.uHighlightTint.value as THREE.Color).set('#ffe8cc');
      gu.uTintAmount.value = 0.18;
      gu.uContrast.value = 1.09;
      gu.uSaturation.value = 1.04;
    }

    // =========================================================================
    // SHOT 4 (7.00–9.20s): Lantern Ridge — Swinging Warm Lantern vs Cold Moon
    // =========================================================================
    else if (t < 9.2) {
      const lt = t - 7.0;
      const p = invLerp(0, 2.2, lt);

      this.room.group.visible = false;
      this.taiga.group.visible = true;
      this.hero.root.visible = true;
      this.scene.background = new THREE.Color('#010308');
      this.scene.fog = this.taigaFog;
      this.taigaFog.color.set('#0e2038');
      this.taigaFog.density = 0.024;
      this.ambientHemi.intensity = 0.0;
      this.renderer.toneMappingExposure = 1.08;

      this.taiga.moonLight.intensity = 3.2;
      this.taiga.hemiLight.intensity = 0.65;
      this.taiga.rimLight.intensity = 1.45;

      this.taiga.update({
        t,
        moonAzimuth: -0.18,
        moonElevation: 0.38,
        moonGlow: 1.15,
        showLantern: true,
        lanternIntensity: 9.5,
        snowOpacity: 0.65,
      });

      // Ayrux stands heroically on the snowy cobblestone ridge (-6.2, 2.5, -6.2), sword lowered, cape rippling!
      const stepIn = easeOutCubic(invLerp(0, 0.85, lt));
      this.hero.applyPose({
        x: lerp(-6.75, -6.05, stepIn),
        y: 2.5,
        z: lerp(-5.5, -6.15, stepIn),
        rotY: Math.PI * 0.72, // rear three-quarter profile so glowing eye & moon rim both read cleanly!
        bodyX: 0.06,
        headX: -0.06,
        headY: lerp(-0.15, -0.58, easeInOutCubic(p)), // glances cleanly over shoulder toward lantern & camera!
        leftArmX: 0.12,
        leftArmZ: 0.14,
        leftElbow: -0.22,
        rightArmX: 0.24,
        rightArmZ: -0.18,
        rightElbow: -0.28,
        leftLegX: lerp(0.32, 0.08, stepIn),
        rightLegX: lerp(-0.28, -0.06, stepIn),
        leftKnee: 0.08,
        rightKnee: 0.06,
        eyeGlow: 1.45,
        showSword: true,
        showCape: true,
        capeWind: 0.48 + Math.sin(t * 2.1) * 0.12,
        capePhase: t * 3.8,
      });

      // 100% unobstructed sweeping arc in open snow clearing framing full swinging warm lantern + Ayrux + moonlit pines!
      const ep = easeInOutCubic(p);
      camPos.set(lerp(-1.85, -2.75, ep), lerp(3.38, 3.62, ep), lerp(-0.25, -0.95, ep));
      camLook.set(lerp(-5.15, -5.05, ep), lerp(3.05, 3.22, ep), -6.2);
      camFov = 48 + fovPad;

      this.camera.fov = camFov;
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(camPos);
      this.camera.lookAt(camLook);

      this.updateMoonGodRays(1.65, '#72aaf0');
      this.post.setDof(camPos.distanceTo(new THREE.Vector3(-6.1, 3.6, -6.2)), 2.8, 3.2);
      this.post.bloom.threshold = 0.72;
      this.post.bloom.strength = 0.34;
      this.post.bloom.radius = 0.62;
      gu.uVignette.value = 0.5;
      (gu.uShadowTint.value as THREE.Color).set('#081326');
      (gu.uHighlightTint.value as THREE.Color).set('#e8eef8');
      gu.uTintAmount.value = 0.12;
      gu.uContrast.value = 1.07;
      gu.uSaturation.value = 1.06;
    }

    // =========================================================================
    // SHOT 5 (9.20–9.90s): Quick Cut — Snow Boot Crunch & Redstone Trail Pulse
    // =========================================================================
    else if (t < 9.9) {
      const lt = t - 9.2;
      const p = invLerp(0, 0.7, lt);
      const stompP = easeOutQuart(invLerp(0.0, 0.2, lt));
      const redP = invLerp(0.18, 0.68, lt);

      this.room.group.visible = false;
      this.taiga.group.visible = true;
      this.hero.root.visible = true;
      this.scene.background = new THREE.Color('#040a14');
      this.scene.fog = this.taigaFog;
      this.taigaFog.color.set('#142844');
      this.taigaFog.density = 0.04;
      this.ambientHemi.intensity = 0.0;
      this.renderer.toneMappingExposure = 1.06;

      this.taiga.moonLight.intensity = 2.6;
      this.taiga.hemiLight.intensity = 1.1;

      this.taiga.update({
        t,
        moonAzimuth: 0.28,
        moonElevation: 0.4,
        moonGlow: 0.95,
        showLantern: false,
        redstoneProgress: redP,
        snowBurstT: lt >= 0.18 ? lt - 0.18 : -1,
        snowOpacity: 0.55,
      });

      this.hero.applyPose({
        x: 0.0,
        y: 0.5,
        z: 2.35,
        rotY: Math.PI, // facing straight down the glowing redstone trail (-Z)
        bodyX: 0.14,
        leftLegX: 0.25,
        rightLegX: lerp(-0.92, -0.34, stompP),
        rightKnee: lerp(0.95, 0.12, stompP),
        leftKnee: 0.18,
        eyeGlow: 0,
        showSword: true,
        showCape: false,
      });

      const shk = impactShake(lt, 0.18, 0.28, 0.065, 3);
      camPos.set(lerp(1.42, 1.12, p) + shk.x, 0.94 + shk.y, lerp(3.75, 3.22, p));
      camLook.set(0.0, 0.72, lerp(1.5, -0.8, p));
      camFov = 42 + fovPad;
      camRoll = shk.roll;

      this.post.setDof(1.85, 1.35, 5.4);
      this.post.bloom.threshold = 0.68;
      this.post.bloom.strength = 0.4;
      gu.uVignette.value = 0.56;
      (gu.uShadowTint.value as THREE.Color).set('#0b1020');
      (gu.uHighlightTint.value as THREE.Color).set('#ffd8de');
      gu.uTintAmount.value = 0.15;
    }

    // =========================================================================
    // SHOT 6 (9.90–10.60s): Quick Cut — Violent Lamp Flicker, Rising Tall
    // =========================================================================
    else if (t < 10.6) {
      const lt = t - 9.9;
      const p = invLerp(0, 0.7, lt);
      const stand = easeOutCubic(p);
      const lamp = lampFlickerViolent(p);

      this.room.group.visible = true;
      this.taiga.group.visible = false;
      this.hero.root.visible = true;
      this.scene.background = new THREE.Color('#050302');
      this.scene.fog = this.roomFog;
      this.roomFog.density = 0.075;
      this.ambientHemi.intensity = 0.08 + lamp * 0.22;
      this.renderer.toneMappingExposure = 1.12;

      this.room.update({
        t,
        lampPower: lamp,
        showTableSword: false,
        showTableObserver: true,
        observerLit: true,
        showRedstoneTorch: true,
        chairSlideBack: stand * 0.85,
      });

      this.hero.applyPose({
        x: 0.22,
        y: lerp(-0.18, 0.0, stand),
        z: lerp(-0.24, -0.34, stand),
        rotY: -0.1,
        bodyX: lerp(0.32, 0.06, stand),
        headX: lerp(0.18, -0.12, stand),
        headY: 0.0,
        leftArmX: lerp(-0.85, -0.22, stand),
        leftArmZ: 0.24,
        leftElbow: lerp(-0.95, -0.35, stand),
        rightArmX: lerp(-0.92, -0.42, stand),
        rightArmZ: -0.24,
        rightElbow: lerp(-0.85, -0.45, stand),
        leftLegX: lerp(-1.2, 0.06, stand),
        rightLegX: lerp(-1.2, -0.12, stand),
        leftKnee: lerp(1.25, 0.05, stand),
        rightKnee: lerp(1.25, 0.05, stand),
        eyeGlow: 2.2 + (1 - lamp) * 0.9, // eyes burn bright even when lamp dips dark!
        brow: 0.42,
        showSword: true,
        showCape: false,
      });

      const shk = impactShake(lt, 0.12, 0.35, 0.045, 7);
      camPos.set(-0.22 + shk.x, lerp(1.22, 1.56, stand) + shk.y, lerp(2.75, 2.42, stand));
      camLook.set(0.18, lerp(1.55, 1.82, stand), -0.2);
      camFov = 42 + fovPad;
      camRoll = shk.roll - 0.04;

      this.post.bloom.threshold = 0.72;
      this.post.bloom.strength = 0.38;
      gu.uVignette.value = 0.68;
      gu.uChromatic.value = 0.0022;
      (gu.uShadowTint.value as THREE.Color).set('#120907');
      (gu.uHighlightTint.value as THREE.Color).set('#ffebd2');
      gu.uTintAmount.value = 0.18;
    }

    // =========================================================================
    // SHOT 7 (10.60–11.80s): Pre-Drop — Taiga Silhouette -> PURE BLACKOUT EYES!
    // =========================================================================
    else if (t < 11.8) {
      const lt = t - 10.6;
      const isBlackout = lt >= 0.56;

      this.room.group.visible = false;
      this.taiga.group.visible = true;
      this.hero.root.visible = true;
      this.scene.background = new THREE.Color(isBlackout ? '#000000' : '#030710');
      this.scene.fog = isBlackout ? null : this.taigaFog;
      this.ambientHemi.intensity = 0;
      this.renderer.toneMappingExposure = 1.08;

      this.taiga.moonLight.intensity = isBlackout ? 0 : 1.9;
      this.taiga.hemiLight.intensity = isBlackout ? 0 : 0.75;
      this.taiga.rimLight.intensity = isBlackout ? 0 : 1.65;

      const headX = 0;
      const headY = 0.5;
      const headZ = 2.0;
      this.taiga.blackoutSphere.position.set(headX, headY + 1.55, headZ);

      this.taiga.update({
        t,
        moonAzimuth: 0.02,
        moonElevation: 0.28,
        moonGlow: isBlackout ? 0 : 1.0,
        showLantern: false,
        showBlackout: isBlackout,
        snowOpacity: isBlackout ? 0 : 0.55,
      });

      const turn = easeOutCubic(invLerp(0.0, 0.5, lt));
      const flare = isBlackout ? smoothstep(0.95, 1.18, lt) : 0;
      this.hero.applyPose({
        x: headX,
        y: headY,
        z: headZ,
        rotY: 0,
        bodyX: 0.06,
        headX: 0.04,
        headY: isBlackout ? 0 : lerp(0.55, 0.0, turn),
        eyeGlow: isBlackout ? 1.55 + flare * 1.45 : 1.35,
        brow: 0.34,
        showSword: false,
        showCape: !isBlackout,
        capeWind: 0.35,
        capePhase: t * 3.5,
        eyesOnly: isBlackout,
      });

      const ep = invLerp(0, 1.2, lt);
      camPos.set(0, headY + 1.58, lerp(3.95, 3.62, ep));
      camLook.set(0, headY + 1.56, headZ);
      camFov = 34 + fovPad;

      if (!isBlackout) {
        this.camera.fov = camFov;
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
        this.camera.position.copy(camPos);
        this.camera.lookAt(camLook);
        this.updateMoonGodRays(1.5, '#72aaf0');
        this.post.setDof(1.65, 0.8, 6.2);
      } else {
        this.post.setGodRays(0);
      }

      this.post.bloom.threshold = isBlackout ? 0.6 : 0.78;
      this.post.bloom.strength = isBlackout ? 0.36 + flare * 0.32 : 0.28;
      this.post.bloom.radius = 0.48;
      gu.uVignette.value = isBlackout ? 0.2 : 0.72;
      gu.uGrain.value = isBlackout ? 0.0 : 0.008;
      gu.uLift.value = isBlackout ? 0.0 : 0.004;
      if (flare > 0.75) {
        gu.uFlash.value = ((flare - 0.75) / 0.25) * 0.22;
        (gu.uFlashColor.value as THREE.Color).set(THEME_PRESETS[this.config.themeId].accentHex);
      }
    }

    // =========================================================================
    // SHOT 8 (11.80–15.00s): Minimalist 3D Voxel "AYRUX" Title Reveal Finale!
    // =========================================================================
    else {
      const lt = t - 11.8;
      const p = invLerp(0, 3.2, lt);
      const revealP = invLerp(0.0, 0.72, lt);
      const tagOp = smoothstep(0.55, 1.25, lt);

      this.room.group.visible = false;
      this.taiga.group.visible = true;
      this.hero.root.visible = false;
      this.scene.background = new THREE.Color('#010308');
      this.scene.fog = this.taigaFog;
      this.taigaFog.color.set('#0e2038');
      this.taigaFog.density = 0.028;
      this.ambientHemi.intensity = 0;
      this.renderer.toneMappingExposure = 1.06;

      this.taiga.moonLight.intensity = 2.9;
      this.taiga.hemiLight.intensity = 0.65;
      this.taiga.rimLight.intensity = 0.85;

      const titleZ = 2.6;
      const titleY = 2.75;
      this.taiga.update({
        t,
        moonAzimuth: 0.0, // centered majestic crisp square full moon crowning AYRUX!
        moonElevation: 0.37,
        moonGlow: 1.15,
        showLantern: false,
        showTitle: true,
        titleRevealP: revealP,
        titleOpacity: smoothstep(0.0, 0.16, lt),
        taglineOpacity: tagOp,
        titlePos: [0, titleY, titleZ],
        titleScale: isPortrait ? 0.36 : 0.46,
        snowOpacity: 0.62,
      });

      const shk = impactShake(lt, 0.0, 0.42, 0.055, 11);
      const drift = easeOutCubic(p);
      camPos.set(shk.x, titleY - 0.12 + shk.y, lerp(8.15, 8.95, drift));
      camLook.set(0, titleY + 0.35, titleZ);
      camFov = 42 + fovPad;
      camRoll = shk.roll;

      this.camera.fov = camFov;
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(camPos);
      this.camera.lookAt(camLook);

      // Gentle misty cobalt-blue volumetric god-rays fanning softly behind the crisp 3D AYRUX block letters!
      this.updateMoonGodRays(1.45, '#4c8ef0');
      // Softly blur the midnight snowy taiga behind AYRUX while keeping the 3D letters tack-sharp!
      this.post.setDof(camPos.z - titleZ, 2.2, 6.2);

      // Refined cool-silver drop breath at F354
      if (lt < 0.28) {
        gu.uFlash.value = (1 - lt / 0.28) * 0.26;
        (gu.uFlashColor.value as THREE.Color).set('#dbeafe');
        gu.uChromatic.value = (1 - lt / 0.28) * 0.0025;
      }
      this.post.bloom.threshold = 0.95;
      this.post.bloom.strength = 0.28;
      this.post.bloom.radius = 0.52;
      gu.uVignette.value = 0.56;
      (gu.uShadowTint.value as THREE.Color).set('#07101f');
      (gu.uHighlightTint.value as THREE.Color).set('#e6f0ff');
      gu.uTintAmount.value = 0.14;
      gu.uContrast.value = 1.07;
      gu.uSaturation.value = 1.02;
    }

    this.camera.fov = camFov;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(camPos);
    this.camera.lookAt(camLook);
    if (Math.abs(camRoll) > 1e-5) {
      this.camera.rotateZ(camRoll);
    }

    this.post.composer.render();
  }

  public dispose(): void {
    this.post.dispose();
    this.room.dispose();
    this.taiga.dispose();
    this.hero.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
