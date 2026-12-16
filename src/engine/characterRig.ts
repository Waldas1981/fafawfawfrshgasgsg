import * as THREE from 'three';
import { createCapeTexture, createPresetSkinTexture, type BlockTexturePack } from './textures';
import { SKIN_PRESETS, type SkinPresetId } from './types';
import { createDiamondPickaxe, createDiamondSword } from './voxelItems';

/**
 * Map a single standard Minecraft skin box onto Three.js BoxGeometry UVs.
 * Works for BOTH 1-segment boxes and subdivided (1, segY, 1) bendy boxes!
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
    const grp = geo.groups[faceIdx];
    const index = geo.index!;
    const seen = new Set<number>();
    for (let i = grp.start; i < grp.start + grp.count; i++) {
      const vi = index.getX(i);
      if (seen.has(vi)) continue;
      seen.add(vi);
      const su = uv.getX(vi);
      const sv = uv.getY(vi);
      uv.setXY(vi, u0 + su * (u1 - u0), v0 + sv * (v1 - v0));
    }
  };

  setFace(0, u + d + w, v + d, d, h); // +X (char left)
  setFace(1, u, v + d, d, h); // -X (char right)
  setFace(2, u + d, v, w, d); // +Y (top)
  setFace(3, u + d + w, v, w, d); // -Y (bottom)
  setFace(4, u + d, v + d, w, h); // +Z (front)
  setFace(5, u + 2 * d + w, v + d, w, h); // -Z (back)
  uv.needsUpdate = true;
}

/**
 * Authentic Mine-imator 2.0 "Smooth Bend" continuous limb mesh.
 * Pivots at local y = 0, extends downward from yTop to yTop - height, and bends
 * seamlessly around `bendY` (middle elbow/knee) with ZERO hollow joint gaps and
 * continuous UV flow — returning the exact distal transform for attached gauntlets/boots/tools!
 */
interface BendyLimb {
  mesh: THREE.Mesh;
  distal: THREE.Group; // child pivot sitting at bendY rotated by bendAngle (attach lower sleeve/gauntlet/boot/hand!)
  setBend: (angleX: number) => void;
}

function createBendyLimb(
  width: number,
  height: number,
  depth: number,
  yTop: number,
  bendFrac: number,
  uvSpec: [number, number, number, number, number],
  material: THREE.Material,
  segs = 10,
): BendyLimb {
  const geo = new THREE.BoxGeometry(width, height, depth, 1, segs, 1);
  setMinecraftBoxUVs(geo, uvSpec[0], uvSpec[1], uvSpec[2], uvSpec[3], uvSpec[4]);

  // Translate so top is at yTop, bottom is at yTop - height
  const centerY = yTop - height * 0.5;
  geo.translate(0, centerY, 0);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const restPos = new Float32Array(posAttr.array as Float32Array);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const bendY = yTop - height * bendFrac;
  const distal = new THREE.Group();
  distal.position.set(0, bendY, 0);

  // Smooth bend zone half-height (matches Mine-imator 2.0 curved elbow/knee feel!)
  const zone = height * 0.16;
  let lastAngle = NaN;

  const setBend = (angleX: number) => {
    const a = Math.max(-2.1, Math.min(2.1, angleX));
    if (Math.abs(a - lastAngle) < 1e-4) return;
    lastAngle = a;

    // Positive X rotation bends lower limb toward -Z (natural knee back-bend)
    // Negative X rotation bends lower limb toward +Z (natural elbow forward-bend)
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    for (let i = 0; i < posAttr.count; i++) {
      const rx = restPos[i * 3];
      const ry = restPos[i * 3 + 1];
      const rz = restPos[i * 3 + 2];

      const dy = ry - bendY; // >0 upper, <0 lower
      if (dy >= zone) {
        posAttr.setXYZ(i, rx, ry, rz);
      } else if (dy <= -zone) {
        // Pure rigid rotation around (0, bendY, 0) along X axis
        const ny = bendY + dy * ca - rz * sa;
        const nz = dy * sa + rz * ca;
        posAttr.setXYZ(i, rx, ny, nz);
      } else {
        // Smooth circular-arc fillet inside the joint zone (zero pinching, zero gap!)
        const t = (zone - dy) / (2 * zone); // 0 at upper boundary -> 1 at lower boundary
        const st = t * t * (3 - 2 * t);
        const la = a * st;
        const cla = Math.cos(la);
        const sla = Math.sin(la);
        // Offset spine gently outward along arc so thickness stays plump like Mine-imator smooth bend
        const ny = bendY + dy * cla - rz * sla;
        const nz = dy * sla + rz * cla;
        posAttr.setXYZ(i, rx, ny, nz);
      }
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();

    distal.position.set(0, bendY, 0);
    distal.rotation.x = a;
  };

  setBend(0);
  return { mesh, distal, setBend };
}

/** Smooth continuous 6-segment cloth cape mesh (zero stair-step gaps between panels!) */
interface SmoothCape {
  mesh: THREE.Mesh;
  update: (r1: number, r2: number, r3: number, swayY: number) => void;
}

function createSmoothCape(width: number, length: number, thickness: number, mat: THREE.Material): SmoothCape {
  const segs = 12;
  const geo = new THREE.BoxGeometry(width, length, thickness, 2, segs, 1);
  geo.translate(0, -length * 0.5, 0);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const restPos = new Float32Array(posAttr.array as Float32Array);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;

  const update = (r1: number, r2: number, r3: number, swayY: number) => {
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const a1 = clamp(r1, 0.05, 0.92);
    const a2 = clamp(r2, -0.35, 0.42);
    const a3 = clamp(r3, -0.35, 0.42);

    // Precompute spine curve along y = 0 .. -length
    const steps = segs;
    const ds = length / steps;
    const sy = new Float32Array(steps + 1);
    const sz = new Float32Array(steps + 1);
    const sx = new Float32Array(steps + 1);
    const ang = new Float32Array(steps + 1);
    let cy = 0;
    let cz = 0;
    let cx = 0;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const curA = a1 + a2 * Math.min(1, f * 1.6) + a3 * Math.max(0, (f - 0.4) * 1.65);
      ang[s] = curA;
      sy[s] = cy;
      sz[s] = cz;
      sx[s] = cx;
      cy -= Math.cos(curA) * ds;
      cz -= Math.sin(curA) * ds; // billow backward (-Z)
      cx += Math.sin(swayY) * ds * f * 1.15;
    }

    for (let i = 0; i < posAttr.count; i++) {
      const rx = restPos[i * 3];
      const ry = restPos[i * 3 + 1];
      const rz = restPos[i * 3 + 2];
      const f = Math.max(0, Math.min(1, -ry / length));
      const idx = f * steps;
      const i0 = Math.min(steps, Math.floor(idx));
      const i1 = Math.min(steps, i0 + 1);
      const frac = idx - i0;
      const py = sy[i0] + (sy[i1] - sy[i0]) * frac;
      const pz = sz[i0] + (sz[i1] - sz[i0]) * frac;
      const px = sx[i0] + (sx[i1] - sx[i0]) * frac;
      const pa = ang[i0] + (ang[i1] - ang[i0]) * frac;
      const billow = Math.sin(f * Math.PI) * (rx / (width * 0.5)) * 0.018;
      // Rotate thickness offset perpendicular to spine
      const ny = py + rz * Math.sin(pa);
      const nz = pz + rz * Math.cos(pa) + billow;
      posAttr.setXYZ(i, rx + px, ny, nz);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  };

  update(0.22, 0.14, 0.14, 0);
  return { mesh, update };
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
  /** Mine-imator 2.0 smooth joint bend (radians, positive = natural flex forward for elbow / backward for knee!) */
  leftElbow?: number;
  rightElbow?: number;
  leftKnee?: number;
  rightKnee?: number;
  /** Optional per-shot helmet override (e.g. false in Shot 6 cozy forge to reveal fluffy 3D hair!) */
  helmetVisible?: boolean;
  capeRot?: [number, number, number];
  capeSwayY?: number;
  browAngle?: number; // 0 = neutral, +0.35 = fierce/determined, -0.25 = awe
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
  public readonly rightHandSocket = new THREE.Group();

  private readonly lArmBendy: BendyLimb;
  private readonly rArmBendy: BendyLimb;
  private readonly lLegBendy: BendyLimb;
  private readonly rLegBendy: BendyLimb;
  private readonly cape: SmoothCape;

  private skinTex: THREE.Texture;
  private skinMat: THREE.MeshStandardMaterial;
  private hatMat: THREE.MeshStandardMaterial;
  private capeTex: THREE.CanvasTexture;
  private capeMat: THREE.MeshStandardMaterial;
  private armorMats: THREE.MeshStandardMaterial[] = [];
  private armorMeshes: THREE.Object3D[] = [];
  private helmMesh: THREE.Mesh;
  private hairLayerMesh: THREE.Mesh;
  private bangsGroup: THREE.Group;
  private armorEnabled = true;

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
    const px = 1 / 16; // 0.0625 units per Minecraft pixel
    const preset = SKIN_PRESETS[this.currentSkinPreset];
    this.skinTex = createPresetSkinTexture(preset);
    this.skinMat = new THREE.MeshStandardMaterial({
      map: this.skinTex,
      roughness: 0.78,
      metalness: 0.02,
      alphaTest: 0.1,
    });
    this.hatMat = new THREE.MeshStandardMaterial({
      map: this.skinTex,
      roughness: 0.82,
      metalness: 0.02,
      alphaTest: 0.35,
      transparent: true,
      side: THREE.DoubleSide,
    });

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

    // Head (8x8x8) pivoting from neck
    this.head.position.set(0, 12 * px, 0);
    this.torso.add(this.head);
    const headGeo = new THREE.BoxGeometry(8 * px, 8 * px, 8 * px);
    setMinecraftBoxUVs(headGeo, 0, 0, 8, 8, 8);
    const headMesh = new THREE.Mesh(headGeo, this.skinMat);
    headMesh.position.set(0, 4 * px, 0);
    headMesh.castShadow = true;
    headMesh.receiveShadow = false;
    this.head.add(headMesh);

    // Authentic Minecraft 2nd-layer Hat/Hair shell (UV 32, 0) — works for BOTH preset & uploaded custom skins!
    const hatGeo = new THREE.BoxGeometry(8.85 * px, 8.85 * px, 8.85 * px);
    setMinecraftBoxUVs(hatGeo, 32, 0, 8, 8, 8);
    this.hairLayerMesh = new THREE.Mesh(hatGeo, this.hatMat);
    this.hairLayerMesh.position.set(0, 4.02 * px, 0);
    this.hairLayerMesh.castShadow = false;
    this.head.add(this.hairLayerMesh);

    // Sculpted modern SMP 3D fluffy hair bangs peeking out cleanly under the diamond helmet visor!
    this.bangsGroup = new THREE.Group();
    const hairMainMat = new THREE.MeshStandardMaterial({ color: preset.hair, roughness: 0.8 });
    const hairHiMat = new THREE.MeshStandardMaterial({ color: preset.hairHighlight, roughness: 0.76 });
    const bangSpecs: Array<[number, number, number, number, number, number, boolean]> = [
      // [x, y, z, w, h, d, highlight]
      [-2.5, 5.45, 4.35, 2.2, 1.35, 0.7, false],
      [-0.6, 5.7, 4.45, 2.4, 1.15, 0.75, true],
      [1.8, 5.35, 4.38, 2.4, 1.55, 0.72, false],
      [3.35, 4.8, 4.2, 1.2, 2.1, 0.65, true],
      [-3.55, 4.95, 4.2, 1.0, 1.85, 0.65, false],
      // Fluffy top crown tufts (visible when helmet is off in Shot 6!)
      [0.0, 8.25, 0.2, 7.6, 0.9, 7.6, false],
      [1.4, 8.55, 1.8, 3.2, 0.7, 3.0, true],
      [-2.0, 8.45, -1.2, 3.6, 0.65, 3.6, false],
    ];
    for (const [bx, by, bz, bw, bh, bd, hi] of bangSpecs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw * px, bh * px, bd * px), hi ? hairHiMat : hairMainMat);
      m.position.set(bx * px, by * px, bz * px);
      m.userData.isHairHi = hi;
      this.bangsGroup.add(m);
    }
    this.head.add(this.bangsGroup);

    // Subtle slim 3D eyebrows tucked cleanly under bangs & above expressive 2x2 eyes
    const browMat = new THREE.MeshStandardMaterial({ color: preset.hair, roughness: 0.85 });
    const browGeo = new THREE.BoxGeometry(2.0 * px, 0.3 * px, 0.18 * px);
    this.leftBrow = new THREE.Mesh(browGeo, browMat);
    this.leftBrow.position.set(2.0 * px, 4.55 * px, 4.1 * px);
    this.rightBrow = new THREE.Mesh(browGeo, browMat);
    this.rightBrow.position.set(-2.0 * px, 4.55 * px, 4.1 * px);

    // Crisp luminous white eye catchlights (gives authentic Mine-imator / JudeLow life!)
    const catchGeo = new THREE.BoxGeometry(0.36 * px, 0.36 * px, 0.08 * px);
    const catchMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const lCatch = new THREE.Mesh(catchGeo, catchMat);
    lCatch.position.set(1.55 * px, 3.78 * px, 4.06 * px);
    const rCatch = new THREE.Mesh(catchGeo, catchMat);
    rCatch.position.set(-1.55 * px, 3.78 * px, 4.06 * px);

    const lidMat = new THREE.MeshStandardMaterial({ color: preset.skinShadow, roughness: 0.85 });
    const lidGeo = new THREE.BoxGeometry(2.15 * px, 1.9 * px, 0.16 * px);
    this.leftEyelid = new THREE.Mesh(lidGeo, lidMat);
    this.leftEyelid.position.set(2.0 * px, 3.15 * px, 4.08 * px);
    this.leftEyelid.scale.y = 0.001;
    this.rightEyelid = new THREE.Mesh(lidGeo, lidMat);
    this.rightEyelid.position.set(-2.0 * px, 3.15 * px, 4.08 * px);
    this.rightEyelid.scale.y = 0.001;

    this.expressionGroup.add(this.leftBrow, this.rightBrow, lCatch, rCatch, this.leftEyelid, this.rightEyelid);
    this.head.add(this.expressionGroup);

    // Smooth-bending Mine-imator Arms (4x12x4) pivoting at shoulder (y=10px in torso, top=+2px, bend at -4px)
    this.leftArm.position.set(6 * px, 10 * px, 0);
    this.torso.add(this.leftArm);
    this.lArmBendy = createBendyLimb(4 * px, 12 * px, 4 * px, 2 * px, 0.5, [32, 48, 4, 12, 4], this.skinMat, 10);
    this.leftArm.add(this.lArmBendy.mesh, this.lArmBendy.distal);

    this.rightArm.position.set(-6 * px, 10 * px, 0);
    this.torso.add(this.rightArm);
    this.rArmBendy = createBendyLimb(4 * px, 12 * px, 4 * px, 2 * px, 0.5, [40, 16, 4, 12, 4], this.skinMat, 10);
    this.rightArm.add(this.rArmBendy.mesh, this.rArmBendy.distal);

    // Right hand tool socket mounted on the bent forearm distal pivot (flush in palm!)
    this.rightHandSocket.position.set(0, -5.4 * px, 2.2 * px);
    this.rArmBendy.distal.add(this.rightHandSocket);
    this.sword = createDiamondSword(0.98, true);
    this.sword.rotation.set(0, -Math.PI / 2, -Math.PI * 0.16);
    this.sword.visible = false;
    this.rightHandSocket.add(this.sword);

    this.pickaxe = createDiamondPickaxe(0.98);
    this.pickaxe.rotation.set(0, -Math.PI / 2, -Math.PI * 0.08);
    this.pickaxe.visible = false;
    this.rightHandSocket.add(this.pickaxe);

    // Smooth-bending Mine-imator Legs (4x12x4) pivoting at hips (top=0, bend at -6px)
    this.leftLeg.position.set(2 * px, 0, 0);
    this.pelvis.add(this.leftLeg);
    this.lLegBendy = createBendyLimb(4 * px, 12 * px, 4 * px, 0, 0.5, [16, 48, 4, 12, 4], this.skinMat, 10);
    this.leftLeg.add(this.lLegBendy.mesh, this.lLegBendy.distal);

    this.rightLeg.position.set(-2 * px, 0, 0);
    this.pelvis.add(this.rightLeg);
    this.rLegBendy = createBendyLimb(4 * px, 12 * px, 4 * px, 0, 0.5, [0, 16, 4, 12, 4], this.skinMat, 10);
    this.rightLeg.add(this.rLegBendy.mesh, this.rLegBendy.distal);

    // Sleek satin Mine-imator 2.0 Diamond Armor with crisp golden 1.20+ trim accents!
    const makeArmorMat = (map: THREE.Texture, cutout = false) => {
      const m = new THREE.MeshStandardMaterial({
        map,
        bumpMap: textures.diamondArmorBump,
        bumpScale: 0.008,
        roughnessMap: textures.diamondArmorRough,
        roughness: 0.44,
        metalness: 0.42,
        emissive: new THREE.Color('#22d3ee'),
        emissiveIntensity: 0.14,
        alphaTest: cutout ? 0.35 : 0,
        transparent: cutout,
        side: cutout ? THREE.DoubleSide : THREE.FrontSide,
      });
      this.armorMats.push(m);
      return m;
    };

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      roughness: 0.28,
      metalness: 0.72,
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 0.14,
    });
    this.armorMats.push(goldTrimMat);

    const plateMat = makeArmorMat(textures.diamondArmorPlate, false);
    const helmetFrontMat = makeArmorMat(textures.diamondHelmetFront, true);
    const chestFrontMat = makeArmorMat(textures.diamondChestFront, true);
    const bottomClearMat = new THREE.MeshBasicMaterial({ visible: false });

    // Helmet (clean sleek 1.20+ diamond helmet with golden brow strip like Mine-imator 2.0!)
    const helmGeo = new THREE.BoxGeometry(9.25 * px, 9.15 * px, 9.25 * px);
    this.helmMesh = new THREE.Mesh(helmGeo, [
      plateMat,
      plateMat,
      plateMat,
      bottomClearMat,
      helmetFrontMat,
      plateMat,
    ]);
    this.helmMesh.position.set(0, 4.25 * px, 0);
    this.helmMesh.castShadow = false;
    this.helmMesh.receiveShadow = false;
    const helmBand = new THREE.Mesh(new THREE.BoxGeometry(9.5 * px, 0.75 * px, 9.5 * px), goldTrimMat);
    helmBand.position.set(0, 2.25 * px, 0);
    this.helmMesh.add(helmBand);
    this.head.add(this.helmMesh);
    this.armorMeshes.push(this.helmMesh);

    // Chestplate with subtle golden Silence/Coast chevron trim
    const chestGeo = new THREE.BoxGeometry(8.95 * px, 12.1 * px, 5.05 * px);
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
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(9.2 * px, 0.85 * px, 5.3 * px), goldTrimMat);
    beltTrim.position.set(0, -4.6 * px, 0);
    chestMesh.add(beltTrim);
    const collarTrim = new THREE.Mesh(new THREE.BoxGeometry(6.2 * px, 0.7 * px, 5.25 * px), goldTrimMat);
    collarTrim.position.set(0, 5.1 * px, 0);
    chestMesh.add(collarTrim);
    this.torso.add(chestMesh);
    this.armorMeshes.push(chestMesh);

    // Shoulder Pauldrons (mounted on upper arm) & Forearm Gauntlets (mounted on bent distal elbow pivot!)
    const pauldronGeo = new THREE.BoxGeometry(4.95 * px, 4.6 * px, 4.95 * px);
    const lPauldron = new THREE.Mesh(pauldronGeo, plateMat);
    lPauldron.position.set(0.08 * px, -0.05 * px, 0);
    lPauldron.castShadow = true;
    const lPTrim = new THREE.Mesh(new THREE.BoxGeometry(5.18 * px, 0.65 * px, 5.18 * px), goldTrimMat);
    lPTrim.position.set(0, -1.9 * px, 0);
    lPauldron.add(lPTrim);
    this.leftArm.add(lPauldron);

    const rPauldron = new THREE.Mesh(pauldronGeo, plateMat);
    rPauldron.position.set(-0.08 * px, -0.05 * px, 0);
    rPauldron.castShadow = true;
    const rPTrim = new THREE.Mesh(new THREE.BoxGeometry(5.18 * px, 0.65 * px, 5.18 * px), goldTrimMat);
    rPTrim.position.set(0, -1.9 * px, 0);
    rPauldron.add(rPTrim);
    this.rightArm.add(rPauldron);

    const gauntGeo = new THREE.BoxGeometry(4.65 * px, 3.6 * px, 4.65 * px);
    const lGaunt = new THREE.Mesh(gauntGeo, plateMat);
    lGaunt.position.set(0, -3.5 * px, 0);
    const lGTrim = new THREE.Mesh(new THREE.BoxGeometry(4.85 * px, 0.55 * px, 4.85 * px), goldTrimMat);
    lGTrim.position.set(0, 1.45 * px, 0);
    lGaunt.add(lGTrim);
    this.lArmBendy.distal.add(lGaunt);

    const rGaunt = new THREE.Mesh(gauntGeo, plateMat);
    rGaunt.position.set(0, -3.5 * px, 0);
    const rGTrim = new THREE.Mesh(new THREE.BoxGeometry(4.85 * px, 0.55 * px, 4.85 * px), goldTrimMat);
    rGTrim.position.set(0, 1.45 * px, 0);
    rGaunt.add(rGTrim);
    this.rArmBendy.distal.add(rGaunt);
    this.armorMeshes.push(lPauldron, rPauldron, lGaunt, rGaunt);

    // Upper Leggings (upper thigh) & Boots (mounted on bent distal knee pivot!)
    const thighGeo = new THREE.BoxGeometry(4.6 * px, 5.2 * px, 4.6 * px);
    const lThigh = new THREE.Mesh(thighGeo, plateMat);
    lThigh.position.set(0, -2.5 * px, 0);
    this.leftLeg.add(lThigh);
    const rThigh = new THREE.Mesh(thighGeo, plateMat);
    rThigh.position.set(0, -2.5 * px, 0);
    this.rightLeg.add(rThigh);

    const bootGeo = new THREE.BoxGeometry(4.88 * px, 4.4 * px, 4.88 * px);
    const lBoot = new THREE.Mesh(bootGeo, plateMat);
    lBoot.position.set(0, -3.75 * px, 0);
    lBoot.castShadow = true;
    const lBTrim = new THREE.Mesh(new THREE.BoxGeometry(5.08 * px, 0.6 * px, 5.08 * px), goldTrimMat);
    lBTrim.position.set(0, 1.8 * px, 0);
    lBoot.add(lBTrim);
    this.lLegBendy.distal.add(lBoot);

    const rBoot = new THREE.Mesh(bootGeo, plateMat);
    rBoot.position.set(0, -3.75 * px, 0);
    rBoot.castShadow = true;
    const rBTrim = new THREE.Mesh(new THREE.BoxGeometry(5.08 * px, 0.6 * px, 5.08 * px), goldTrimMat);
    rBTrim.position.set(0, 1.8 * px, 0);
    rBoot.add(rBTrim);
    this.rLegBendy.distal.add(rBoot);
    this.armorMeshes.push(lThigh, rThigh, lBoot, rBoot);

    // Smooth continuous-curve hero cape (Mine-imator 2.0 cloth aesthetic!)
    this.capeTex = createCapeTexture(preset.defaultCape);
    this.capeMat = new THREE.MeshStandardMaterial({
      map: this.capeTex,
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    this.cape = createSmoothCape(9.4 * px, 15.8 * px, 0.62 * px, this.capeMat);
    this.cape.mesh.position.set(0, 11.4 * px, -2.85 * px);
    this.torso.add(this.cape.mesh);

    // Crisp specular diamond armor glint star sprite (peaks in Shot 2)
    const glintMat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: new THREE.Color('#fff8d6'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    this.glintSprite = new THREE.Sprite(glintMat);
    this.glintSprite.position.set(-2.4 * px, 8.2 * px, 3.0 * px);
    this.glintSprite.scale.set(0.01, 0.01, 1);
    this.torso.add(this.glintSprite);
  }

  public setArmorVisible(visible: boolean, enchanted: boolean): void {
    this.armorEnabled = visible;
    for (const m of this.armorMeshes) m.visible = visible;
    for (let i = 0; i < this.armorMats.length; i++) {
      const mat = this.armorMats[i];
      if (i === 0) continue; // keep gold trim gold!
      mat.emissive.set(enchanted ? '#5ef7ff' : '#18b8c0');
      mat.emissiveIntensity = enchanted ? 0.24 : 0.08;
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
        this.hatMat.map = tex;
        this.hatMat.needsUpdate = true;
        this.expressionGroup.visible = false;
        this.bangsGroup.visible = false;
        this.hairLayerMesh.visible = true;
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
    this.hatMat.map = tex;
    this.hatMat.needsUpdate = true;
    (this.leftBrow.material as THREE.MeshStandardMaterial).color.set(preset.hair);
    (this.leftEyelid.material as THREE.MeshStandardMaterial).color.set(preset.skinShadow);
    this.bangsGroup.children.forEach((ch) => {
      const m = ch as THREE.Mesh;
      (m.material as THREE.MeshStandardMaterial).color.set(
        m.userData.isHairHi ? preset.hairHighlight : preset.hair,
      );
    });
    this.expressionGroup.visible = true;
    this.bangsGroup.visible = true;
  }

  public setArmorEmissivePulse(boost: number): void {
    for (let i = 1; i < this.armorMats.length; i++) {
      this.armorMats[i].emissiveIntensity = Math.max(0.08, boost);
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

    const la = p.leftArmRot ?? [0, 0, 0.08];
    this.leftArm.rotation.set(la[0], la[1], la[2]);
    const ra = p.rightArmRot ?? [0, 0, -0.08];
    this.rightArm.rotation.set(ra[0], ra[1], ra[2]);

    const ll = p.leftLegRot ?? [0, 0, 0];
    this.leftLeg.rotation.set(ll[0], ll[1], ll[2]);
    const rl = p.rightLegRot ?? [0, 0, 0];
    this.rightLeg.rotation.set(rl[0], rl[1], rl[2]);

    // Natural subtle idle/action Mine-imator smooth bends even if caller omits explicit angles
    const lElb = p.leftElbow ?? (0.24 + Math.max(0, -la[0]) * 0.25);
    const rElb = p.rightElbow ?? (0.28 + Math.max(0, -ra[0]) * 0.22);
    const lKn = p.leftKnee ?? Math.max(0.08, Math.abs(ll[0]) * 0.55);
    const rKn = p.rightKnee ?? Math.max(0.08, Math.abs(rl[0]) * 0.55);
    // Elbows flex forward (-X), knees flex backward (+X)
    this.lArmBendy.setBend(-lElb);
    this.rArmBendy.setBend(-rElb);
    this.lLegBendy.setBend(lKn);
    this.rLegBendy.setBend(rKn);

    // Optional per-shot helmet reveal (e.g. helmet off in Shot 6 cozy crafting forge!)
    const showHelm = this.armorEnabled && (p.helmetVisible ?? true);
    this.helmMesh.visible = showHelm;
    if (!this.customSkinUrl) {
      // Hide upper crown hair tufts when wearing helmet so nothing clips through helmet top!
      this.bangsGroup.children.forEach((ch, idx) => {
        ch.visible = idx < 5 ? true : !showHelm;
      });
    }

    const cr = p.capeRot ?? [0.2, 0.14, 0.16];
    this.cape.update(cr[0], cr[1], cr[2], p.capeSwayY ?? 0);

    const ba = p.browAngle ?? 0;
    const bl = p.browLift ?? 0;
    this.leftBrow.rotation.z = ba;
    this.rightBrow.rotation.z = -ba;
    this.leftBrow.position.y = (4.55 + bl) * px;
    this.rightBrow.position.y = (4.55 + bl) * px;

    const blink = Math.max(0.001, Math.min(1, p.blink ?? 0));
    const showLid = blink > 0.02;
    this.leftEyelid.visible = showLid;
    this.rightEyelid.visible = showLid;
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
    sm.opacity = Math.min(0.95, g * 0.88);
    const gs = 0.01 + g * 0.48;
    this.glintSprite.scale.set(gs * 1.9, gs * 0.4, 1);
  }
}
