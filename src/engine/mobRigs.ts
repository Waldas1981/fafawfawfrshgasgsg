import * as THREE from 'three';
import type { BlockTexturePack } from './textures';

export interface CreeperRig {
  root: THREE.Group;
  head: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  faceMat: THREE.MeshStandardMaterial;
  legs: THREE.Mesh[];
  setState: (t: number, swell: number, flash: number) => void;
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
    setState: (t, swell, flash) => {
      const xz = 1 + swell * 0.34;
      const y = 1 - swell * 0.14;
      root.scale.set(xz * 0.96, y * 0.96, xz * 0.96);
      bodyMat.emissiveIntensity = flash * 1.9;
      faceMat.emissiveIntensity = flash * 1.4;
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
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#312e81', roughness: 0.88 });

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
  leftArm.add(laM);
  leftArm.rotation.x = -Math.PI * 0.44;

  const rightArm = new THREE.Group();
  rightArm.position.set(-6 * px, 22 * px, 0);
  const raM = new THREE.Mesh(armGeo, skinMat);
  raM.position.set(0, -4 * px, 0);
  raM.castShadow = true;
  rightArm.add(raM);
  rightArm.rotation.x = -Math.PI * 0.42;

  root.add(leftArm, rightArm);
  root.scale.setScalar(0.95);
  return { root, head, leftArm, rightArm, leftLeg, rightLeg };
}
