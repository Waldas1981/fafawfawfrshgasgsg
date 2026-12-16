import * as THREE from 'three';
import type { BlockTexturePack } from './textures';

export interface CreeperRig {
  root: THREE.Group;
  head: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  legs: THREE.Mesh[];
  setState: (t: number, swell: number, flash: number, hurt?: number) => void;
}

export function createCreeperRig(textures: BlockTexturePack): CreeperRig {
  const px = 1 / 16;
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.creeperBody,
    roughness: 0.85,
    metalness: 0.02,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.creeperFace,
    roughness: 0.85,
    metalness: 0.02,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0,
  });

  // 4 stubby legs (4x6x4)
  const legGeo = new THREE.BoxGeometry(4 * px, 6 * px, 4 * px);
  const legCoords: [number, number][] = [
    [-2.1, 3.0],
    [2.1, 3.0],
    [-2.1, -3.0],
    [2.1, -3.0],
  ];
  const legs = legCoords.map(([lx, lz]) => {
    const m = new THREE.Mesh(legGeo, bodyMat);
    m.position.set(lx * px, 3 * px, lz * px);
    m.castShadow = true;
    // Iconic dark-green Creeper claw/toe blocks at bottom of each foot
    const toeMat = new THREE.MeshStandardMaterial({ color: '#143310', roughness: 0.9 });
    const toe = new THREE.Mesh(new THREE.BoxGeometry(4.06 * px, 1.3 * px, 0.5 * px), toeMat);
    toe.position.set(0, -2.35 * px, (lz > 0 ? 1 : -1) * 1.85 * px);
    m.add(toe);
    root.add(m);
    return m;
  });

  // Tall torso (8x12x4)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(8 * px, 12 * px, 4 * px), bodyMat);
  torso.position.set(0, 12 * px, 0);
  torso.castShadow = true;
  root.add(torso);

  // Iconic head (8x8x8)
  const head = new THREE.Group();
  head.position.set(0, 18 * px, 0);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(8 * px, 8 * px, 8 * px), [
    bodyMat,
    bodyMat,
    bodyMat,
    bodyMat,
    faceMat,
    bodyMat,
  ]);
  headMesh.position.set(0, 4 * px, 0);
  headMesh.castShadow = true;
  head.add(headMesh);
  root.add(head);

  return {
    root,
    head,
    bodyMat,
    faceMat,
    legs,
    setState: (t, swell, flash, hurt = 0) => {
      const xz = 1 + swell * 0.34;
      const y = 1 - swell * 0.14;
      root.scale.set(xz * 0.96, y * 0.96, xz * 0.96);
      if (hurt > 0.05) {
        // Authentic Minecraft crimson hurt overlay tint (keeps green texture & dark face crisp, no yellow shift!)
        const mixR = Math.min(1, hurt * 1.25);
        bodyMat.color.set('#ffffff').lerp(new THREE.Color('#ff5252'), mixR);
        faceMat.color.set('#ffffff').lerp(new THREE.Color('#ff5252'), mixR);
        bodyMat.emissive.set('#b91c1c');
        faceMat.emissive.set('#991b1b');
        bodyMat.emissiveIntensity = hurt * 0.55;
        faceMat.emissiveIntensity = hurt * 0.35;
      } else {
        bodyMat.color.set('#ffffff');
        faceMat.color.set('#ffffff');
        bodyMat.emissive.set('#ffffff');
        faceMat.emissive.set('#ffffff');
        bodyMat.emissiveIntensity = flash * 1.6;
        faceMat.emissiveIntensity = flash * 1.1;
      }
      const stride = Math.sin(t * 10) * 0.28 * (1 - swell);
      legs[0].rotation.x = stride;
      legs[3].rotation.x = stride;
      legs[1].rotation.x = -stride;
      legs[2].rotation.x = -stride;
      head.rotation.z = Math.sin(t * 28) * 0.06 * swell;
    },
  };
}

export interface ZombieRig {
  root: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
}

export function createZombieRig(textures: BlockTexturePack): ZombieRig {
  const px = 1 / 16;
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ map: textures.zombieSkin, roughness: 0.88 });
  const faceMat = new THREE.MeshStandardMaterial({ map: textures.zombieFace, roughness: 0.88 });
  const shirtMat = new THREE.MeshStandardMaterial({ map: textures.zombieShirt, roughness: 0.86 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#3730a3', roughness: 0.9 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#3f3f46', roughness: 0.92 });

  const legGeo = new THREE.BoxGeometry(4 * px, 12 * px, 4 * px);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(2 * px, 6 * px, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(-2 * px, 6 * px, 0);
  rightLeg.castShadow = true;
  root.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(8 * px, 12 * px, 4 * px), shirtMat);
  torso.position.set(0, 18 * px, 0);
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 24 * px, 0);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(8 * px, 8 * px, 8 * px), [
    skinMat,
    skinMat,
    skinMat,
    skinMat,
    faceMat,
    skinMat,
  ]);
  headMesh.position.set(0, 4 * px, 0);
  headMesh.castShadow = true;
  head.add(headMesh);
  root.add(head);

  const armGeo = new THREE.BoxGeometry(4 * px, 12 * px, 4 * px);
  const leftArm = new THREE.Group();
  leftArm.position.set(6 * px, 22 * px, 0);
  const laM = new THREE.Mesh(armGeo, skinMat);
  laM.position.set(0, -4 * px, 0);
  laM.castShadow = true;
  const sleeveGeo = new THREE.BoxGeometry(4.15 * px, 4.2 * px, 4.15 * px);
  const lSleeve = new THREE.Mesh(sleeveGeo, shirtMat);
  lSleeve.position.set(0, -0.1 * px, 0);
  leftArm.add(laM, lSleeve);
  leftArm.rotation.x = -Math.PI * 0.44;

  const rightArm = new THREE.Group();
  rightArm.position.set(-6 * px, 22 * px, 0);
  const raM = new THREE.Mesh(armGeo, skinMat);
  raM.position.set(0, -4 * px, 0);
  raM.castShadow = true;
  const rSleeve = new THREE.Mesh(sleeveGeo, shirtMat);
  rSleeve.position.set(0, -0.1 * px, 0);
  rightArm.add(raM, rSleeve);
  rightArm.rotation.x = -Math.PI * 0.42;

  // Classic dark boots at bottom of legs
  const bootGeo = new THREE.BoxGeometry(4.08 * px, 2.2 * px, 4.08 * px);
  const lb = new THREE.Mesh(bootGeo, bootMat);
  lb.position.set(0, -4.9 * px, 0);
  leftLeg.add(lb);
  const rb = new THREE.Mesh(bootGeo, bootMat);
  rb.position.set(0, -4.9 * px, 0);
  rightLeg.add(rb);

  root.add(leftArm, rightArm);
  root.scale.setScalar(0.95);
  return { root, head, leftArm, rightArm, leftLeg, rightLeg };
}

/** Iconic tall obsidian-black Minecraft Enderman with glowing magenta pixel eyes */
export function createEndermanRig(): THREE.Group {
  const px = 1 / 16;
  const root = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: '#111017', roughness: 0.92 });
  const eyeOuter = new THREE.MeshBasicMaterial({ color: '#e879f9', toneMapped: false });
  const eyeInner = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });

  // Extra-long slender legs (2x30x2)
  const legG = new THREE.BoxGeometry(2 * px, 30 * px, 2 * px);
  const ll = new THREE.Mesh(legG, bodyM); ll.position.set(2 * px, 15 * px, 0);
  const rl = new THREE.Mesh(legG, bodyM); rl.position.set(-2 * px, 15 * px, 0);
  // Torso (8x12x4)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(8 * px, 12 * px, 4 * px), bodyM);
  torso.position.set(0, 36 * px, 0);
  // Long slender arms (2x30x2)
  const armG = new THREE.BoxGeometry(2 * px, 30 * px, 2 * px);
  const la = new THREE.Mesh(armG, bodyM); la.position.set(5 * px, 27 * px, 0);
  const ra = new THREE.Mesh(armG, bodyM); ra.position.set(-5 * px, 27 * px, 0);
  // Head (8x8x8)
  const head = new THREE.Mesh(new THREE.BoxGeometry(8 * px, 8 * px, 8 * px), bodyM);
  head.position.set(0, 46 * px, 0);
  // Iconic glowing horizontal magenta-purple pixel eyes
  const eoG = new THREE.BoxGeometry(3 * px, 1 * px, 0.25 * px);
  const eiG = new THREE.BoxGeometry(1 * px, 1 * px, 0.32 * px);
  const leo = new THREE.Mesh(eoG, eyeOuter); leo.position.set(2.2 * px, 46 * px, 4.08 * px);
  const reo = new THREE.Mesh(eoG, eyeOuter); reo.position.set(-2.2 * px, 46 * px, 4.08 * px);
  const lei = new THREE.Mesh(eiG, eyeInner); lei.position.set(2.2 * px, 46 * px, 4.12 * px);
  const rei = new THREE.Mesh(eiG, eyeInner); rei.position.set(-2.2 * px, 46 * px, 4.12 * px);

  root.add(ll, rl, torso, la, ra, head, leo, reo, lei, rei);
  return root;
}
