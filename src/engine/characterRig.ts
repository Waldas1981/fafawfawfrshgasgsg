import * as THREE from 'three';
import { createCapeTexture, createPresetSkinTexture, type BlockTexturePack } from './textures';
import { SKIN_PRESETS, type SkinPresetId } from './types';
import { createDiamondPickaxe, createDiamondSword } from './voxelItems';

/**
 * Map a single standard Minecraft skin box onto Three.js BoxGeometry UVs.
 * BoxGeometry face order: 0:+X (left), 1:-X (right), 2:+Y (top), 3:-Y (bottom), 4:+Z (front), 5:-Z (back).
 */
export function setMinecraftBoxUVs(
  geo: THREE.BoxGeometry,
  u: number,
  v: number,
  w: number,
  h: number,
  d: number,
  texW = 64,
  texH = 64,
): void {
  const uv = geo.attributes.uv;
  const setFace = (faceIdx: number, px: number, py: number, pw: number, ph: number) => {
    const u0 = px / texW;
    const u1 = (px + pw) / texW;
    const v0 = 1 - (py + ph) / texH;
    const v1 = 1 - py / texH;
    const b = faceIdx * 4;
    uv.setXY(b + 0, u0, v1);
    uv.setXY(b + 1, u1, v1);
    uv.setXY(b + 2, u0, v0);
    uv.setXY(b + 3, u1, v0);
  };

  setFace(0, u + d + w, v + d, d, h); // +X (char left)
  setFace(1, u, v + d, d, h); // -X (char right)
  setFace(2, u + d, v, w, d); // +Y (top)
  setFace(3, u + d + w, v, w, d); // -Y (bottom)
  setFace(4, u + d, v + d, w, h); // +Z (front)
  setFace(5, u + 2 * d + w, v + d, w, h); // -Z (back)
  uv.needsUpdate = true;
}

export interface CharacterPose {
  pos?: [number, number, number];
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  squash?: [number, number, number];
  pelvisY?: number;
  torsoRot?: [number, number, number];
  headRot?: [number, number, number];
  leftArmRot?: [number, number, number];
  rightArmRot?: [number, number, number];
  leftLegRot?: [number, number, number];
  rightLegRot?: [number, number, number];
  capeRot?: [number, number, number];
  capeSwayY?: number;
  browAngle?: number; // 0 = neutral, +0.35 = fierce/determined, -0.25 = worried/awe
  browLift?: number;
  blink?: number; // 0 = open, 1 = closed
  tool?: 'none' | 'sword' | 'pickaxe';
  toolRot?: [number, number, number];
  glintIntensity?: number;
}

export class MinecraftHeroRig {
  public readonly root = new THREE.Group();
  public readonly pelvis = new THREE.Group();
  public readonly torso = new THREE.Group();
  public readonly head = new THREE.Group();
  public readonly leftArm = new THREE.Group();
  public readonly rightArm = new THREE.Group();
  public readonly leftLeg = new THREE.Group();
  public readonly rightLeg = new THREE.Group();
  public readonly cape1 = new THREE.Group();
  public readonly cape2 = new THREE.Group();
  public readonly cape3 = new THREE.Group();
  public readonly rightHandSocket = new THREE.Group();

  private skinTex: THREE.Texture;
  private skinMat: THREE.MeshStandardMaterial;
  private capeTex: THREE.CanvasTexture;
  private capeMat: THREE.MeshStandardMaterial;
  private armorMats: THREE.MeshStandardMaterial[] = [];
  private armorMeshes: THREE.Object3D[] = [];
  private expressionGroup = new THREE.Group();
  private leftBrow: THREE.Mesh;
  private rightBrow: THREE.Mesh;
  private leftEyelid: THREE.Mesh;
  private rightEyelid: THREE.Mesh;
  private sword: THREE.Group;
  private pickaxe: THREE.Group;
  private glintSprite: THREE.Sprite;
  private currentSkinPreset: SkinPresetId = 'hero-classic';
  private customSkinUrl: string | null = null;
  private customSkinLoaded = false;

  constructor(textures: BlockTexturePack) {
    const px = 1 / 16; // 0.0625 units per Minecraft pixel (32px = 2.0 units)
    const preset = SKIN_PRESETS[this.currentSkinPreset];
    this.skinTex = createPresetSkinTexture(preset);
    this.skinMat = new THREE.MeshStandardMaterial({
      map: this.skinTex,
      roughness: 0.86,
      metalness: 0.02,
      alphaTest: 0.1,
    });

    // Slight realistic 0.94 hero height scaling (~1.88 blocks tall)
    this.root.scale.setScalar(0.94);

    // Hierarchy: root (feet at y=0) -> pelvis (hips at y=12px)
    this.pelvis.position.set(0, 12 * px, 0);
    this.root.add(this.pelvis);

    // Torso (8x12x4) pivoting from hips upward
    this.pelvis.add(this.torso);
    const torsoGeo = new THREE.BoxGeometry(8 * px, 12 * px, 4 * px);
    setMinecraftBoxUVs(torsoGeo, 16, 16, 8, 12, 4);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.skinMat);
    torsoMesh.position.set(0, 6 * px, 0);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.torso.add(torsoMesh);

    // Head (8x8x8) pivoting from neck (top of torso)
    this.head.position.set(0, 12 * px, 0);
    this.torso.add(this.head);
    const headGeo = new THREE.BoxGeometry(8 * px, 8 * px, 8 * px);
    setMinecraftBoxUVs(headGeo, 0, 0, 8, 8, 8);
    const headMesh = new THREE.Mesh(headGeo, this.skinMat);
    headMesh.position.set(0, 4 * px, 0);
    headMesh.castShadow = true;
    headMesh.receiveShadow = false; // prevents jagged shadow acne on chin & brow in close-ups
    this.head.add(headMesh);

    // Expressive slim 3D eyebrows & eyelids (cleanly separated above 2x1 eyes — never doubled!)
    const browMat = new THREE.MeshStandardMaterial({ color: preset.hair, roughness: 0.9 });
    const browGeo = new THREE.BoxGeometry(2.05 * px, 0.36 * px, 0.22 * px);
    this.leftBrow = new THREE.Mesh(browGeo, browMat);
    this.leftBrow.position.set(2.0 * px, 4.78 * px, 4.14 * px);
    this.rightBrow = new THREE.Mesh(browGeo, browMat);
    this.rightBrow.position.set(-2.0 * px, 4.78 * px, 4.14 * px);

    // Subtle heroic pixel eye catchlights centered cleanly on both irises
    const catchGeo = new THREE.BoxGeometry(0.32 * px, 0.32 * px, 0.08 * px);
    const catchMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const lCatch = new THREE.Mesh(catchGeo, catchMat);
    lCatch.position.set(1.42 * px, 3.74 * px, 4.06 * px);
    const rCatch = new THREE.Mesh(catchGeo, catchMat);
    rCatch.position.set(-1.42 * px, 3.74 * px, 4.06 * px);

    const lidMat = new THREE.MeshStandardMaterial({ color: preset.skinShadow, roughness: 0.9 });
    const lidGeo = new THREE.BoxGeometry(2.1 * px, 1.05 * px, 0.18 * px);
    this.leftEyelid = new THREE.Mesh(lidGeo, lidMat);
    this.leftEyelid.position.set(2.0 * px, 3.55 * px, 4.08 * px);
    this.leftEyelid.scale.y = 0.001;
    this.rightEyelid = new THREE.Mesh(lidGeo, lidMat);
    this.rightEyelid.position.set(-2.0 * px, 3.55 * px, 4.08 * px);
    this.rightEyelid.scale.y = 0.001;

    this.expressionGroup.add(this.leftBrow, this.rightBrow, lCatch, rCatch, this.leftEyelid, this.rightEyelid);
    this.head.add(this.expressionGroup);

    // Arms (4x12x4) pivoting at shoulder (y=10px in torso)
    this.leftArm.position.set(6 * px, 10 * px, 0);
    this.torso.add(this.leftArm);
    const lArmGeo = new THREE.BoxGeometry(4 * px, 12 * px, 4 * px);
    setMinecraftBoxUVs(lArmGeo, 32, 48, 4, 12, 4);
    const lArmMesh = new THREE.Mesh(lArmGeo, this.skinMat);
    lArmMesh.position.set(0, -4 * px, 0);
    lArmMesh.castShadow = true;
    this.leftArm.add(lArmMesh);

    this.rightArm.position.set(-6 * px, 10 * px, 0);
    this.torso.add(this.rightArm);
    const rArmGeo = new THREE.BoxGeometry(4 * px, 12 * px, 4 * px);
    setMinecraftBoxUVs(rArmGeo, 40, 16, 4, 12, 4);
    const rArmMesh = new THREE.Mesh(rArmGeo, this.skinMat);
    rArmMesh.position.set(0, -4 * px, 0);
    rArmMesh.castShadow = true;
    this.rightArm.add(rArmMesh);

    // Right hand tool socket (at wrist/fist bottom)
    this.rightHandSocket.position.set(0, -9 * px, 2 * px);
    this.rightArm.add(this.rightHandSocket);
    this.sword = createDiamondSword(0.95, true);
    // Tilt +45° XY blade forward, then rotate -90° around Y so +X points straight forward (+Z)
    this.sword.rotation.set(0, -Math.PI / 2, -Math.PI * 0.16);
    this.sword.visible = false;
    this.rightHandSocket.add(this.sword);

    this.pickaxe = createDiamondPickaxe(0.95);
    this.pickaxe.rotation.set(0, -Math.PI / 2, -Math.PI * 0.08);
    this.pickaxe.visible = false;
    this.rightHandSocket.add(this.pickaxe);

    // Legs (4x12x4) pivoting at hips downward
    this.leftLeg.position.set(2 * px, 0, 0);
    this.pelvis.add(this.leftLeg);
    const lLegGeo = new THREE.BoxGeometry(4 * px, 12 * px, 4 * px);
    setMinecraftBoxUVs(lLegGeo, 16, 48, 4, 12, 4);
    const lLegMesh = new THREE.Mesh(lLegGeo, this.skinMat);
    lLegMesh.position.set(0, -6 * px, 0);
    lLegMesh.castShadow = true;
    this.leftLeg.add(lLegMesh);

    this.rightLeg.position.set(-2 * px, 0, 0);
    this.pelvis.add(this.rightLeg);
    const rLegGeo = new THREE.BoxGeometry(4 * px, 12 * px, 4 * px);
    setMinecraftBoxUVs(rLegGeo, 0, 16, 4, 12, 4);
    const rLegMesh = new THREE.Mesh(rLegGeo, this.skinMat);
    rLegMesh.position.set(0, -6 * px, 0);
    rLegMesh.castShadow = true;
    this.rightLeg.add(rLegMesh);

    // Diamond Armor Shells (authentic satin Minecraft diamond — crisp gleam, zero flat white glare!)
    const makeArmorMat = (map: THREE.Texture, cutout = false) => {
      const m = new THREE.MeshStandardMaterial({
        map,
        bumpMap: textures.diamondArmorBump,
        bumpScale: 0.012,
        roughnessMap: textures.diamondArmorRough,
        roughness: 0.44,
        metalness: 0.46,
        emissive: new THREE.Color('#19b8b0'),
        emissiveIntensity: 0.12,
        alphaTest: cutout ? 0.35 : 0,
        transparent: cutout,
        side: cutout ? THREE.DoubleSide : THREE.FrontSide,
      });
      this.armorMats.push(m);
      return m;
    };

    const plateMat = makeArmorMat(textures.diamondArmorPlate, false);
    const helmetFrontMat = makeArmorMat(textures.diamondHelmetFront, true);
    const chestFrontMat = makeArmorMat(textures.diamondChestFront, true);
    const bottomClearMat = new THREE.MeshBasicMaterial({ visible: false });

    // Helmet
    const helmGeo = new THREE.BoxGeometry(9.2 * px, 9.2 * px, 9.2 * px);
    const helmMesh = new THREE.Mesh(helmGeo, [
      plateMat,
      plateMat,
      plateMat,
      bottomClearMat,
      helmetFrontMat,
      plateMat,
    ]);
    helmMesh.position.set(0, 4.15 * px, 0);
    helmMesh.castShadow = false; // prevents harsh visor shadow lines across close-up face
    helmMesh.receiveShadow = false;
    this.head.add(helmMesh);
    this.armorMeshes.push(helmMesh);

    // Chestplate
    const chestGeo = new THREE.BoxGeometry(9.0 * px, 12.2 * px, 5.2 * px);
    const chestMesh = new THREE.Mesh(chestGeo, [
      plateMat,
      plateMat,
      plateMat,
      plateMat,
      chestFrontMat,
      plateMat,
    ]);
    chestMesh.position.set(0, 6.0 * px, 0);
    chestMesh.castShadow = true;
    this.torso.add(chestMesh);
    this.armorMeshes.push(chestMesh);

    // Shoulder Pauldrons & Gauntlets
    const pauldronGeo = new THREE.BoxGeometry(5.1 * px, 5.4 * px, 5.1 * px);
    const lPauldron = new THREE.Mesh(pauldronGeo, plateMat);
    lPauldron.position.set(0.1 * px, -0.4 * px, 0);
    lPauldron.castShadow = true;
    this.leftArm.add(lPauldron);
    const rPauldron = new THREE.Mesh(pauldronGeo, plateMat);
    rPauldron.position.set(-0.1 * px, -0.4 * px, 0);
    rPauldron.castShadow = true;
    this.rightArm.add(rPauldron);

    const gauntGeo = new THREE.BoxGeometry(4.7 * px, 3.8 * px, 4.7 * px);
    const lGaunt = new THREE.Mesh(gauntGeo, plateMat);
    lGaunt.position.set(0, -7.8 * px, 0);
    this.leftArm.add(lGaunt);
    const rGaunt = new THREE.Mesh(gauntGeo, plateMat);
    rGaunt.position.set(0, -7.8 * px, 0);
    this.rightArm.add(rGaunt);
    this.armorMeshes.push(lPauldron, rPauldron, lGaunt, rGaunt);

    // Leggings & Boots
    const greaveGeo = new THREE.BoxGeometry(4.65 * px, 6.6 * px, 4.65 * px);
    const lGreave = new THREE.Mesh(greaveGeo, plateMat);
    lGreave.position.set(0, -3.4 * px, 0);
    this.leftLeg.add(lGreave);
    const rGreave = new THREE.Mesh(greaveGeo, plateMat);
    rGreave.position.set(0, -3.4 * px, 0);
    this.rightLeg.add(rGreave);

    const bootGeo = new THREE.BoxGeometry(4.95 * px, 4.8 * px, 4.95 * px);
    const lBoot = new THREE.Mesh(bootGeo, plateMat);
    lBoot.position.set(0, -9.6 * px, 0);
    lBoot.castShadow = true;
    this.leftLeg.add(lBoot);
    const rBoot = new THREE.Mesh(bootGeo, plateMat);
    rBoot.position.set(0, -9.6 * px, 0);
    rBoot.castShadow = true;
    this.rightLeg.add(rBoot);
    this.armorMeshes.push(lGreave, rGreave, lBoot, rBoot);

    // Articulated 3-segment hero cape
    this.capeTex = createCapeTexture(preset.defaultCape);
    this.capeMat = new THREE.MeshStandardMaterial({
      map: this.capeTex,
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const segH = 5.4 * px;
    const makeCapeSeg = (idx: number) => {
      const g = new THREE.BoxGeometry(9.6 * px, segH, 0.7 * px);
      const uv = g.attributes.uv;
      const vTop = 1 - idx / 3;
      const vBot = 1 - (idx + 1) / 3;
      for (let f = 0; f < 6; f++) {
        const b = f * 4;
        uv.setXY(b + 0, 0, vTop);
        uv.setXY(b + 1, 1, vTop);
        uv.setXY(b + 2, 0, vBot);
        uv.setXY(b + 3, 1, vBot);
      }
      const m = new THREE.Mesh(g, this.capeMat);
      m.position.set(0, -segH / 2, 0);
      m.castShadow = true;
      return m;
    };

    this.cape1.position.set(0, 11.4 * px, -2.95 * px);
    this.torso.add(this.cape1);
    this.cape1.add(makeCapeSeg(0));

    this.cape2.position.set(0, -segH + 0.01, 0);
    this.cape1.add(this.cape2);
    this.cape2.add(makeCapeSeg(1));

    this.cape3.position.set(0, -segH + 0.01, 0);
    this.cape2.add(this.cape3);
    this.cape3.add(makeCapeSeg(2));

    // Specular diamond armor glint star sprite (peaks in Shot 2 F96)
    const glintMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: new THREE.Color('#e8ffff'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    this.glintSprite = new THREE.Sprite(glintMat);
    this.glintSprite.position.set(-2.6 * px, 8.2 * px, 3.0 * px);
    this.glintSprite.scale.set(0.01, 0.01, 1);
    this.torso.add(this.glintSprite);
  }

  public setArmorVisible(visible: boolean, enchanted: boolean): void {
    for (const m of this.armorMeshes) m.visible = visible;
    for (const mat of this.armorMats) {
      mat.emissive.set(enchanted ? '#3ef5ff' : '#18b8c0');
      mat.emissiveIntensity = enchanted ? 0.28 : 0.08;
    }
  }

  public setCapeColor(hex: string): void {
    const next = createCapeTexture(hex);
    this.capeTex.dispose();
    this.capeTex = next;
    this.capeMat.map = next;
    this.capeMat.needsUpdate = true;
  }

  public setSkin(presetId: SkinPresetId, customDataUrl: string | null, onLoaded?: () => void): void {
    if (customDataUrl) {
      if (customDataUrl === this.customSkinUrl && this.customSkinLoaded) return;
      this.customSkinUrl = customDataUrl;
      this.customSkinLoaded = false;
      const img = new Image();
      img.onload = () => {
        if (this.customSkinUrl !== customDataUrl) return;
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, 64, img.height <= 32 ? 32 : 64);
        // If legacy 64x32 skin, mirror right arm/leg onto left arm/leg slots
        if (img.height <= 32) {
          ctx.drawImage(img, 40, 16, 16, 16, 32, 48, 16, 16);
          ctx.drawImage(img, 0, 16, 16, 16, 16, 48, 16, 16);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        this.skinTex.dispose();
        this.skinTex = tex;
        this.skinMat.map = tex;
        this.skinMat.needsUpdate = true;
        this.expressionGroup.visible = false;
        this.customSkinLoaded = true;
        onLoaded?.();
      };
      img.src = customDataUrl;
      return;
    }

    if (this.customSkinUrl === null && this.currentSkinPreset === presetId) return;
    this.customSkinUrl = null;
    this.customSkinLoaded = false;
    this.currentSkinPreset = presetId;
    const preset = SKIN_PRESETS[presetId];
    const tex = createPresetSkinTexture(preset);
    this.skinTex.dispose();
    this.skinTex = tex;
    this.skinMat.map = tex;
    this.skinMat.needsUpdate = true;
    (this.leftBrow.material as THREE.MeshStandardMaterial).color.set(preset.hair);
    (this.leftEyelid.material as THREE.MeshStandardMaterial).color.set(preset.skinShadow);
    this.expressionGroup.visible = true;
  }

  public setArmorEmissivePulse(boost: number): void {
    for (const mat of this.armorMats) {
      mat.emissiveIntensity = Math.max(0.08, boost);
    }
  }

  public applyPose(p: CharacterPose): void {
    const px = 1 / 16;
    if (p.pos) this.root.position.set(p.pos[0], p.pos[1], p.pos[2]);
    this.root.rotation.set(p.rotX ?? 0, p.rotY ?? 0, p.rotZ ?? 0);
    const sq = p.squash ?? [1, 1, 1];
    this.root.scale.set(0.94 * sq[0], 0.94 * sq[1], 0.94 * sq[2]);

    this.pelvis.position.set(0, 12 * px + (p.pelvisY ?? 0), 0);
    const tr = p.torsoRot ?? [0, 0, 0];
    this.torso.rotation.set(tr[0], tr[1], tr[2]);
    const hr = p.headRot ?? [0, 0, 0];
    this.head.rotation.set(hr[0], hr[1], hr[2]);

    const la = p.leftArmRot ?? [0, 0, 0.06];
    this.leftArm.rotation.set(la[0], la[1], la[2]);
    const ra = p.rightArmRot ?? [0, 0, -0.06];
    this.rightArm.rotation.set(ra[0], ra[1], ra[2]);

    const ll = p.leftLegRot ?? [0, 0, 0];
    this.leftLeg.rotation.set(ll[0], ll[1], ll[2]);
    const rl = p.rightLegRot ?? [0, 0, 0];
    this.rightLeg.rotation.set(rl[0], rl[1], rl[2]);

    // Clamp cape segment bends to natural Mojang-trailer flowing S-curves (never stiffly folding 140° over head)
    const cr = p.capeRot ?? [0.18, 0.14, 0.16];
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    this.cape1.rotation.set(clamp(cr[0], 0.06, 0.88), p.capeSwayY ?? 0, 0);
    this.cape2.rotation.set(clamp(cr[1], -0.28, 0.32), (p.capeSwayY ?? 0) * 0.7, 0);
    this.cape3.rotation.set(clamp(cr[2], -0.28, 0.32), (p.capeSwayY ?? 0) * 0.5, 0);

    // Heroic brow sign: leftBrow is at +X (viewer's LEFT when facing +Z), so +ba slopes inner corner DOWN = fierce/heroic!
    const ba = p.browAngle ?? 0;
    const bl = p.browLift ?? 0;
    this.leftBrow.rotation.z = ba;
    this.rightBrow.rotation.z = -ba;
    this.leftBrow.position.y = (4.78 + bl) * px;
    this.rightBrow.position.y = (4.78 + bl) * px;

    const blink = Math.max(0.001, Math.min(1, p.blink ?? 0));
    this.leftEyelid.scale.y = blink;
    this.rightEyelid.scale.y = blink;

    const tool = p.tool ?? 'none';
    this.sword.visible = tool === 'sword';
    this.pickaxe.visible = tool === 'pickaxe';
    if (p.toolRot) {
      this.rightHandSocket.rotation.set(p.toolRot[0], p.toolRot[1], p.toolRot[2]);
    } else {
      this.rightHandSocket.rotation.set(0, 0, 0);
    }

    const g = Math.max(0, p.glintIntensity ?? 0);
    const sm = this.glintSprite.material as THREE.SpriteMaterial;
    sm.opacity = Math.min(0.95, g * 0.85);
    const gs = 0.01 + g * 0.44;
    this.glintSprite.scale.set(gs * 1.55, gs * 0.42, 1);
  }
}
