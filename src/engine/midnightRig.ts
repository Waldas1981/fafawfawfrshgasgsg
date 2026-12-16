import * as THREE from 'three';
import { createMidnightCapeTexture, createMidnightSkinTexture, type MidnightTexturePack } from './midnightTextures';
import { SKIN_PRESETS, type SkinPresetId } from './types';
import { createIronSword } from './voxelItems';

/** Map a standard Minecraft skin box onto Three.js BoxGeometry UVs (works for 1-seg & bendy multi-seg boxes). */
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
      uv.setXY(vi, u0 + uv.getX(vi) * (u1 - u0), v0 + uv.getY(vi) * (v1 - v0));
    }
  };
  setFace(0, u + d + w, v + d, d, h);
  setFace(1, u, v + d, d, h);
  setFace(2, u + d, v, w, d);
  setFace(3, u + d + w, v, w, d);
  setFace(4, u + d, v + d, w, h);
  setFace(5, u + 2 * d + w, v + d, w, h);
  uv.needsUpdate = true;
}

/**
 * Exact authentic Minecraft player unit scale (1.875 blocks tall / 32 pixels = 0.0586).
 * Matches real vanilla Minecraft / BBS Mod / Mine-imator proportions against 1x1x1 blocks!
 */
const PX = 1.875 / 32;

interface BendyLimb {
  mesh: THREE.Mesh;
  distal: THREE.Group;
  setBend: (angleX: number) => void;
}

function createSmoothLimb(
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
  geo.translate(0, yTop - height * 0.5, 0);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const restPos = new Float32Array(posAttr.array as Float32Array);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const bendY = yTop - height * bendFrac;
  const distal = new THREE.Group();
  distal.position.set(0, bendY, 0);

  const zone = height * 0.16;
  let lastAngle = NaN;

  const setBend = (angleX: number) => {
    const a = Math.max(-2.05, Math.min(2.05, angleX));
    if (Math.abs(a - lastAngle) < 1e-4) return;
    lastAngle = a;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    for (let i = 0; i < posAttr.count; i++) {
      const rx = restPos[i * 3];
      const ry = restPos[i * 3 + 1];
      const rz = restPos[i * 3 + 2];
      const dy = ry - bendY;

      if (dy >= zone) {
        posAttr.setXYZ(i, rx, ry, rz);
      } else if (dy <= -zone) {
        const ny = bendY + dy * ca - rz * sa;
        const nz = dy * sa + rz * ca;
        posAttr.setXYZ(i, rx, ny, nz);
      } else {
        const t = (zone - dy) / (2 * zone);
        const s = t * t * (3 - 2 * t);
        const la = a * s;
        const lca = Math.cos(la);
        const lsa = Math.sin(la);
        const ny = bendY + dy * lca - rz * lsa;
        const nz = dy * lsa + rz * lca;
        posAttr.setXYZ(i, rx, ny, nz);
      }
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    distal.rotation.x = a;
  };

  setBend(0);
  return { mesh, distal, setBend };
}

export interface MidnightPose {
  x?: number;
  y?: number;
  z?: number;
  rotY?: number;
  bodyX?: number;
  bodyY?: number;
  bodyZ?: number;
  headX?: number;
  headY?: number;
  headZ?: number;
  leftArmX?: number;
  leftArmY?: number;
  leftArmZ?: number;
  rightArmX?: number;
  rightArmY?: number;
  rightArmZ?: number;
  leftElbow?: number;
  rightElbow?: number;
  leftLegX?: number;
  leftLegZ?: number;
  rightLegX?: number;
  rightLegZ?: number;
  leftKnee?: number;
  rightKnee?: number;
  /** Emissive intensity of the recessed glowing eyes (0.0 = dark, 1.0 = steady glow, 2.8 = blazing flare) */
  eyeGlow?: number;
  /** Eye squint / blink (0 = open, 1 = fully shut) */
  blink?: number;
  /** Brow intensity (-0.3 = raised, 0 = neutral, 0.35 = intense focused) */
  brow?: number;
  /** Show carried Observer block in both arms */
  carryObserver?: boolean;
  observerLit?: boolean;
  /** Show vanilla Iron Sword in right hand */
  showSword?: boolean;
  /** Show smooth cloth cape */
  showCape?: boolean;
  capeWind?: number;
  capePhase?: number;
  /** Render ONLY the glowing eyes (used for the Shot 7 pure-black void flare!) */
  eyesOnly?: boolean;
}

/**
 * Builds an authentic 1x1x1 vanilla Minecraft Observer block prop (scaled by `size`).
 */
export function createObserverBlock(textures: MidnightTexturePack, size = 0.62): {
  mesh: THREE.Mesh;
  backMat: THREE.MeshStandardMaterial;
} {
  const mk = (map: THREE.Texture, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0.08, ...extra });
  const side = mk(textures.observerSide);
  const top = mk(textures.observerTop);
  const front = mk(textures.observerFront, {
    emissive: new THREE.Color('#2c4466'),
    emissiveMap: textures.observerFront,
    emissiveIntensity: 0.22,
  });
  const backMat = mk(textures.observerBack);
  // Box faces: +X, -X, +Y, -Y, +Z (front face), -Z (back redstone output)
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    [side, side, top, side, front, backMat],
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, backMat };
}

/**
 * Authentic BBS Mod / Mine-imator smooth-bend Minecraft hero rig for Ayrux.
 * Features deeply recessed 3D dark eye sockets with glowing emissive pupils,
 * 2nd-layer overhanging hood/hair shell, smooth bent limbs, carried Observer block,
 * vanilla Iron Sword, and smooth wind-rippled dark cloth cape.
 */
export class MidnightHeroRig {
  public readonly root = new THREE.Group();
  public readonly pelvis = new THREE.Group();
  public readonly torso = new THREE.Group();
  public readonly head = new THREE.Group();
  public readonly leftArm = new THREE.Group();
  public readonly rightArm = new THREE.Group();
  public readonly leftLeg = new THREE.Group();
  public readonly rightLeg = new THREE.Group();
  public readonly bodyMeshes: THREE.Object3D[] = [];

  private readonly skinMat: THREE.MeshStandardMaterial;
  private readonly hatMat: THREE.MeshStandardMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly eyeCoreMat: THREE.MeshBasicMaterial;
  private readonly leftEyeGroup = new THREE.Group();
  private readonly rightEyeGroup = new THREE.Group();
  private readonly leftLid: THREE.Mesh;
  private readonly rightLid: THREE.Mesh;

  private readonly leftArmLimb: BendyLimb;
  private readonly rightArmLimb: BendyLimb;
  private readonly leftLegLimb: BendyLimb;
  private readonly rightLegLimb: BendyLimb;

  private readonly carrySocket = new THREE.Group();
  private readonly observerProp: { mesh: THREE.Mesh; backMat: THREE.MeshStandardMaterial };
  private readonly rightHandSocket = new THREE.Group();
  private readonly sword: THREE.Group;

  private readonly capeMat: THREE.MeshStandardMaterial;
  private readonly capeMesh: THREE.Mesh;
  private readonly capeRest: Float32Array;
  private capeTex: THREE.CanvasTexture;
  private skinTex: THREE.Texture;
  private readonly eyeBaseColor = new THREE.Color('#ff2e7a');
  private readonly textures: MidnightTexturePack;

  constructor(textures: MidnightTexturePack, presetId: SkinPresetId, capeColor: string, accentColor: string) {
    this.textures = textures;
    this.skinTex = createMidnightSkinTexture(presetId);
    this.eyeBaseColor.set(SKIN_PRESETS[presetId]?.eyes ?? '#ff2e7a');

    // Matte velvety shader-mod Minecraft material (NO plastic specular glare!)
    this.skinMat = new THREE.MeshStandardMaterial({
      map: this.skinTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.hatMat = new THREE.MeshStandardMaterial({
      map: this.skinTex,
      roughness: 0.94,
      metalness: 0.02,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });

    // Pelvis sits at exact hip height (12 px above ground y=0)
    this.pelvis.position.y = 12 * PX;
    this.root.add(this.pelvis);

    // Torso (8 x 12 x 4 px)
    this.pelvis.add(this.torso);
    const torsoGeo = new THREE.BoxGeometry(8 * PX, 12 * PX, 4 * PX);
    setMinecraftBoxUVs(torsoGeo, 16, 16, 8, 12, 4);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.skinMat);
    torsoMesh.position.y = 6 * PX;
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.torso.add(torsoMesh);
    this.bodyMeshes.push(torsoMesh);

    // Head (8 x 8 x 8 px) + overhanging 2nd-layer hood shell (8.75 px)
    this.head.position.set(0, 12 * PX, 0);
    this.torso.add(this.head);

    const headGeo = new THREE.BoxGeometry(8 * PX, 8 * PX, 8 * PX);
    setMinecraftBoxUVs(headGeo, 0, 0, 8, 8, 8);
    const headMesh = new THREE.Mesh(headGeo, this.skinMat);
    headMesh.position.y = 4 * PX;
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    this.head.add(headMesh);
    this.bodyMeshes.push(headMesh);

    const hatGeo = new THREE.BoxGeometry(8.85 * PX, 8.85 * PX, 8.85 * PX);
    setMinecraftBoxUVs(hatGeo, 32, 0, 8, 8, 8);
    const hatMesh = new THREE.Mesh(hatGeo, this.hatMat);
    hatMesh.position.y = 4.02 * PX;
    hatMesh.castShadow = true;
    hatMesh.receiveShadow = true;
    this.head.add(hatMesh);
    this.bodyMeshes.push(hatMesh);

    // Deeply recessed 3D dark eye sockets + glowing emissive pupils (exact image-1 & image-2 soul!)
    const socketMat = new THREE.MeshBasicMaterial({ color: '#030205' });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: this.eyeBaseColor.clone() });
    this.eyeCoreMat = new THREE.MeshBasicMaterial({ color: '#ffd6e8' });

    const buildEye = (side: -1 | 1, grp: THREE.Group) => {
      // Dark socket bar sitting flush on face front inside hood shadow
      const socket = new THREE.Mesh(new THREE.PlaneGeometry(2.0 * PX, 1.35 * PX), socketMat);
      socket.position.set(side * 1.9 * PX, 3.65 * PX, 4.02 * PX);
      this.head.add(socket);
      this.bodyMeshes.push(socket);

      // Crisp emissive glowing pupil block (slightly inset inward for dramatic gaze)
      grp.position.set(side * 1.82 * PX, 3.55 * PX, 4.045 * PX);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.18 * PX, 0.82 * PX), this.eyeMat);
      const core = new THREE.Mesh(new THREE.PlaneGeometry(0.62 * PX, 0.44 * PX), this.eyeCoreMat);
      core.position.z = 0.002;
      grp.add(glow, core);
      this.head.add(grp);

      // Dark overhanging eyelid / brow bar for squinting & blinking
      const lidGeo = new THREE.BoxGeometry(2.15 * PX, 1.15 * PX, 0.35 * PX);
      lidGeo.translate(0, -0.575 * PX, 0);
      const lid = new THREE.Mesh(lidGeo, socketMat);
      lid.position.set(side * 1.9 * PX, 4.45 * PX, 4.08 * PX);
      this.head.add(lid);
      this.bodyMeshes.push(lid);
      return lid;
    };
    this.rightLid = buildEye(-1, this.rightEyeGroup);
    this.leftLid = buildEye(1, this.leftEyeGroup);

    // Arms (4 x 12 x 4 px, smooth continuous elbow bend!)
    this.leftArm.position.set(6 * PX, 10 * PX, 0);
    this.rightArm.position.set(-6 * PX, 10 * PX, 0);
    this.torso.add(this.leftArm, this.rightArm);

    this.leftArmLimb = createSmoothLimb(4 * PX, 12 * PX, 4 * PX, 2 * PX, 0.5, [32, 48, 4, 12, 4], this.skinMat);
    this.rightArmLimb = createSmoothLimb(4 * PX, 12 * PX, 4 * PX, 2 * PX, 0.5, [40, 16, 4, 12, 4], this.skinMat);
    this.leftArm.add(this.leftArmLimb.mesh, this.leftArmLimb.distal);
    this.rightArm.add(this.rightArmLimb.mesh, this.rightArmLimb.distal);
    this.bodyMeshes.push(this.leftArmLimb.mesh, this.rightArmLimb.mesh);

    // Legs (4 x 12 x 4 px, smooth continuous knee bend!)
    this.leftLeg.position.set(2 * PX, 0, 0);
    this.rightLeg.position.set(-2 * PX, 0, 0);
    this.pelvis.add(this.leftLeg, this.rightLeg);

    this.leftLegLimb = createSmoothLimb(4 * PX, 12 * PX, 4 * PX, 0, 0.5, [16, 48, 4, 12, 4], this.skinMat);
    this.rightLegLimb = createSmoothLimb(4 * PX, 12 * PX, 4 * PX, 0, 0.5, [0, 16, 4, 12, 4], this.skinMat);
    this.leftLeg.add(this.leftLegLimb.mesh, this.leftLegLimb.distal);
    this.rightLeg.add(this.rightLegLimb.mesh, this.rightLegLimb.distal);
    this.bodyMeshes.push(this.leftLegLimb.mesh, this.rightLegLimb.mesh);

    // Carry socket (Observer block held in front of chest between both bent arms — image-2!)
    this.carrySocket.position.set(0, 6.2 * PX, 7.6 * PX);
    this.torso.add(this.carrySocket);
    this.observerProp = createObserverBlock(textures, 0.58);
    // Angle grumpy Observer face cleanly toward the lower-right foreground camera (exact image-2 angle!)
    this.observerProp.mesh.rotation.y = Math.PI * 0.14;
    this.observerProp.mesh.visible = false;
    this.carrySocket.add(this.observerProp.mesh);

    // Right hand socket (vanilla Iron Sword pointing cleanly forward +Z)
    this.rightHandSocket.position.set(0, -5.2 * PX, 1.8 * PX);
    this.rightArmLimb.distal.add(this.rightHandSocket);
    this.sword = createIronSword(1.0);
    this.sword.rotation.set(0, -Math.PI / 2, -Math.PI * 0.16, 'XYZ');
    this.sword.visible = false;
    this.rightHandSocket.add(this.sword);

    // Smooth dark matte cloth cape (10 vertical segments)
    this.capeTex = createMidnightCapeTexture(capeColor, accentColor);
    this.capeMat = new THREE.MeshStandardMaterial({
      map: this.capeTex,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const capeGeo = new THREE.PlaneGeometry(9.6 * PX, 14.8 * PX, 1, 10);
    capeGeo.translate(0, -7.4 * PX, 0);
    this.capeRest = new Float32Array((capeGeo.attributes.position as THREE.BufferAttribute).array as Float32Array);
    this.capeMesh = new THREE.Mesh(capeGeo, this.capeMat);
    this.capeMesh.position.set(0, 11.4 * PX, -2.35 * PX);
    this.capeMesh.castShadow = true;
    this.capeMesh.receiveShadow = true;
    this.capeMesh.visible = false;
    this.torso.add(this.capeMesh);
    this.bodyMeshes.push(this.capeMesh);
  }

  public setSkinPreset(presetId: SkinPresetId): void {
    const next = createMidnightSkinTexture(presetId);
    this.skinTex.dispose();
    this.skinTex = next;
    this.skinMat.map = next;
    this.hatMat.map = next;
    this.skinMat.needsUpdate = true;
    this.hatMat.needsUpdate = true;
    this.eyeBaseColor.set(SKIN_PRESETS[presetId]?.eyes ?? '#ff2e7a');
  }

  public setEyeColor(hex: string): void {
    this.eyeBaseColor.set(hex);
  }

  public setCustomSkin(img: HTMLImageElement | null, fallbackPreset: SkinPresetId): void {
    if (!img) {
      this.setSkinPreset(fallbackPreset);
      return;
    }
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, img.width, img.height);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.SRGBColorSpace;
    this.skinTex.dispose();
    this.skinTex = t;
    this.skinMat.map = t;
    this.hatMat.map = t;
    this.skinMat.needsUpdate = true;
    this.hatMat.needsUpdate = true;
  }

  public setCapeStyle(baseHex: string, accentHex: string): void {
    const next = createMidnightCapeTexture(baseHex, accentHex);
    this.capeTex.dispose();
    this.capeTex = next;
    this.capeMat.map = next;
    this.capeMat.needsUpdate = true;
  }

  public applyPose(p: MidnightPose): void {
    this.root.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
    this.root.rotation.set(0, p.rotY ?? 0, 0);

    this.torso.rotation.set(p.bodyX ?? 0, p.bodyY ?? 0, p.bodyZ ?? 0);
    this.head.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);

    this.leftArm.rotation.set(p.leftArmX ?? 0, p.leftArmY ?? 0, p.leftArmZ ?? 0.05);
    this.rightArm.rotation.set(p.rightArmX ?? 0, p.rightArmY ?? 0, p.rightArmZ ?? -0.05);
    this.leftArmLimb.setBend(p.leftElbow ?? -0.18);
    this.rightArmLimb.setBend(p.rightElbow ?? -0.18);

    this.leftLeg.rotation.set(p.leftLegX ?? 0, 0, p.leftLegZ ?? 0);
    this.rightLeg.rotation.set(p.rightLegX ?? 0, 0, p.rightLegZ ?? 0);
    this.leftLegLimb.setBend(p.leftKnee ?? 0);
    this.rightLegLimb.setBend(p.rightKnee ?? 0);

    // Glowing emissive eyes (kept deeply saturated so AgX preserves rich ruby-magenta instead of washing pastel!)
    const glow = Math.max(0, p.eyeGlow ?? 1.2);
    this.eyeMat.color.copy(this.eyeBaseColor).multiplyScalar(glow * 1.05);
    this.eyeCoreMat.color.copy(this.eyeBaseColor).lerp(new THREE.Color('#ff8cb4'), 0.22).multiplyScalar(glow * 1.28);
    const blink = Math.max(0, Math.min(1, p.blink ?? 0));
    const brow = p.brow ?? 0.08;
    const lidScale = 0.08 + blink * 0.95 + Math.max(0, brow) * 0.45;
    this.leftLid.scale.y = lidScale;
    this.rightLid.scale.y = lidScale;
    this.leftLid.rotation.z = -brow * 0.25;
    this.rightLid.rotation.z = brow * 0.25;
    this.leftEyeGroup.visible = glow > 0.02 && blink < 0.92;
    this.rightEyeGroup.visible = glow > 0.02 && blink < 0.92;

    const eyesOnly = Boolean(p.eyesOnly);
    for (const m of this.bodyMeshes) m.visible = !eyesOnly;

    this.observerProp.mesh.visible = !eyesOnly && Boolean(p.carryObserver);
    if (this.observerProp.mesh.visible) {
      const nextMap = p.observerLit ? this.textures.observerBackLit : this.textures.observerBack;
      if (this.observerProp.backMat.map !== nextMap) {
        this.observerProp.backMat.map = nextMap;
        this.observerProp.backMat.emissive.set(p.observerLit ? '#ff1f33' : '#000000');
        this.observerProp.backMat.emissiveIntensity = p.observerLit ? 1.8 : 0;
        this.observerProp.backMat.needsUpdate = true;
      }
    }

    this.sword.visible = !eyesOnly && Boolean(p.showSword);

    const showCape = !eyesOnly && Boolean(p.showCape);
    this.capeMesh.visible = showCape;
    if (showCape) {
      const wind = p.capeWind ?? 0.28;
      const phase = p.capePhase ?? 0;
      const pos = this.capeMesh.geometry.attributes.position as THREE.BufferAttribute;
      const len = 14.8 * PX;
      for (let i = 0; i < pos.count; i++) {
        const rx = this.capeRest[i * 3];
        const ry = this.capeRest[i * 3 + 1];
        const t = Math.min(1, Math.max(0, -ry / len));
        const swayZ = -(t * t * wind * 0.72 + Math.sin(phase - t * 3.4) * t * 0.14 * (0.5 + wind));
        const swayX = Math.sin(phase * 0.7 - t * 2.2) * t * 0.08 * wind;
        const dropY = ry * (1 - t * wind * 0.12);
        pos.setXYZ(i, rx + swayX, dropY, swayZ);
      }
      pos.needsUpdate = true;
      this.capeMesh.geometry.computeVertexNormals();
      this.capeMesh.geometry.computeBoundingSphere();
    }
  }

  public dispose(): void {
    this.skinTex.dispose();
    this.capeTex.dispose();
    this.skinMat.dispose();
    this.hatMat.dispose();
    this.eyeMat.dispose();
    this.eyeCoreMat.dispose();
    this.capeMat.dispose();
  }
}
