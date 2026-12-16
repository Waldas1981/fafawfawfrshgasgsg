import * as THREE from 'three';
import { clamp, easeOutCubic, mulberry32 } from '../../data/timeline';
import { createCreeperRig, createZombieRig, type CreeperRig, type ZombieRig } from '../mobRigs';
import type { BlockTexturePack } from '../textures';
import { VoxelBucket } from './voxelHelpers';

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

const SLASH_FRAG = /* glsl */ `
  uniform float uProgress; // 0..1 head travels along arc
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    // vUv.x = 0 (start) -> 1 (tip of slash arc), vUv.y = 0 (inner) -> 1 (outer blade edge)
    float head = uProgress * 1.15;
    float tail = max(0.0, head - 0.72);
    float along = smoothstep(tail, tail + 0.35, vUv.x) * (1.0 - smoothstep(head - 0.08, head + 0.02, vUv.x));
    float taper = sin(clamp((vUv.x - tail) / max(0.001, head - tail), 0.0, 1.0) * 3.14159);
    float widthMask = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
    float outerEdge = smoothstep(0.68, 0.96, vUv.y);
    float alpha = along * widthMask * taper * uFade * 0.82;
    if (alpha < 0.004) discard;
    vec3 goldTail = vec3(0.95, 0.45, 0.08);
    vec3 cyanCore = vec3(0.18, 0.88, 1.0);
    vec3 whiteHot = vec3(1.15, 1.2, 1.25);
    vec3 col = mix(goldTail, cyanCore, smoothstep(0.25, 0.82, vUv.y));
    col = mix(col, whiteHot, outerEdge * along);
    gl_FragColor = vec4(col, alpha);
  }
`;

function createSlashArcGeometry(): THREE.BufferGeometry {
  const segs = 40;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const startAngle = Math.PI * 0.72;
  const endAngle = -Math.PI * 0.28;
  const innerR = 1.52;
  const outerR = 2.26;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = startAngle + (endAngle - startAngle) * u;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(ca * innerR, sa * innerR, 0);
    uvs.push(u, 0);
    positions.push(ca * outerR, sa * outerR, 0.14);
    uvs.push(u, 1);
    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _dummy = new THREE.Object3D();

export function createFightStage(textures: BlockTexturePack): FightStage {
  const group = new THREE.Group();
  const unitGeo = new THREE.BoxGeometry(1, 1, 1);

  const obsB = new VoxelBucket();
  const deepB = new VoxelBucket();
  const emB = new VoxelBucket();
  const rand = mulberry32(7070);

  // Dark jagged obsidian & deepslate battle bridge
  for (let x = -7; x <= 8; x++) {
    for (let z = -3; z <= 3; z++) {
      if (Math.abs(z) === 3 && rand() < 0.35) continue;
      if (rand() < 0.45) obsB.add(x, -0.5, z);
      else deepB.add(x, -0.5, z);
      if (Math.abs(z) >= 2 && rand() < 0.5) obsB.add(x, -1.5, z);
    }
  }
  // Dramatic framing background basalt pillars
  const pillars: [number, number, number][] = [
    [-5.2, -5.5, 9], [-1.5, -7.2, 11], [3.2, -6.5, 10], [6.8, -5.0, 9], [8.5, -2.0, 7],
  ];
  for (const [px, pz, ph] of pillars) {
    for (let y = -3; y < ph; y++) {
      if (rand() < 0.16 && y > 0) emB.add(px, y, pz, 1.35, 1, 1.35);
      else obsB.add(px, y, pz, 1.4, 1, 1.4);
    }
  }

  const obsMat = new THREE.MeshStandardMaterial({ map: textures.obsidian, roughness: 0.62, metalness: 0.25 });
  const deepMat = new THREE.MeshStandardMaterial({ map: textures.deepslate, roughness: 0.78 });
  const emMat = new THREE.MeshStandardMaterial({
    map: textures.emeraldOre,
    emissive: '#14ff92',
    emissiveMap: textures.emeraldOreEmissive,
    emissiveIntensity: 1.5,
  });

  for (const m of [
    obsB.build(unitGeo, obsMat, true, true),
    deepB.build(unitGeo, deepMat, true, true),
    emB.build(unitGeo, emMat, false, false),
  ]) {
    if (m) group.add(m);
  }

  // Glowing molten lava river far beneath the bridge
  const lavaTex = textures.lava.clone();
  lavaTex.repeat.set(12, 10);
  lavaTex.needsUpdate = true;
  const lavaMat = new THREE.MeshStandardMaterial({
    map: lavaTex,
    emissive: '#ff5a14',
    emissiveMap: lavaTex,
    emissiveIntensity: 1.25,
    roughness: 0.3,
  });
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(36, 28), lavaMat);
  lava.rotation.x = -Math.PI / 2;
  lava.position.set(0, -2.5, -2);
  group.add(lava);

  // Two flickering side torches on the bridge edge
  const torchMat = new THREE.MeshStandardMaterial({ color: '#5c3a1a', roughness: 0.9 });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.5) });
  for (const [tx, tz] of [[-2.9, -2.1], [3.6, -2.2]]) {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), torchMat);
    stick.position.set(tx, 0.42, tz);
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), flameMat);
    flame.position.set(tx, 0.94, tz);
    group.add(stick, flame);
  }

  // Intense teal-vs-orange dramatic combat lighting
  const lavaLight = new THREE.PointLight('#ff5a18', 15, 22, 1.4);
  lavaLight.position.set(0.5, -0.4, 2.2);
  const rimBack = new THREE.PointLight('#1effa8', 17, 22, 1.4);
  rimBack.position.set(0.5, 3.6, -4.8);
  const slashLight = new THREE.PointLight('#68ffff', 0, 14, 1.4);
  slashLight.position.set(0.4, 1.2, 0.9);
  group.add(lavaLight, rimBack, slashLight);

  // Iconic Creeper & Zombie
  const creeper = createCreeperRig(textures);
  creeper.root.position.set(1.25, 0, -0.2);
  creeper.root.rotation.y = -Math.PI * 0.48;
  group.add(creeper.root);

  const zombie = createZombieRig(textures);
  zombie.root.position.set(2.55, 0, -1.2);
  zombie.root.rotation.y = -Math.PI * 0.42;
  group.add(zombie.root);

  // 3D curved diagonal Sword Slash ribbon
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
  slashMesh.position.set(-0.65, 1.05, 0.35);
  slashMesh.rotation.set(0.22, -0.18, -0.14);
  group.add(slashMesh);

  // Shockwave ring on slash impact (t = 11.00s)
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.0, 0.72, 0.26),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 32), ringMat);
  shockRing.position.set(0.95, 1.1, 0.05);
  shockRing.rotation.y = -0.35;
  group.add(shockRing);

  // 96 blazing sparks bursting from slash impact
  const spCount = 96;
  const spSeeds = Array.from({ length: spCount }, (_, i) => ({
    vx: 1.5 + rand() * 8.5,
    vy: -0.8 + rand() * 6.8,
    vz: (rand() - 0.4) * 6.2,
    s: 0.05 + rand() * 0.08,
    hot: i % 3 === 0,
  }));
  const spFire = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.45, 0.45),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.35, 0.2) }),
    spCount,
  );
  const spCyan = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.5, 0.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.7, 3.0) }),
    spCount,
  );
  spFire.frustumCulled = false;
  spCyan.frustumCulled = false;
  group.add(spFire, spCyan);

  // Ambient rising lava embers
  const embCount = 90;
  const embBase = new Float32Array(embCount * 3);
  const embPos = new Float32Array(embCount * 3);
  for (let i = 0; i < embCount; i++) {
    embBase[i * 3] = (rand() - 0.5) * 14;
    embBase[i * 3 + 1] = -1.5 + rand() * 6.5;
    embBase[i * 3 + 2] = -5 + rand() * 8;
  }
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embers = new THREE.Points(
    embGeo,
    new THREE.PointsMaterial({
      map: textures.glowSprite,
      color: '#ff9633',
      size: 0.24,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  embers.frustumCulled = false;
  group.add(embers);

  return {
    group,
    creeper,
    zombie,
    update: (t: number) => {
      lavaTex.offset.y = t * 0.14;
      lavaLight.intensity = 14 + Math.sin(t * 17) * 3;

      const slashTime = 11.0; // F330 Beat 23
      const dt = t - slashTime;

      // Creeper hisses & swells white-bright before slash, then gets blasted back!
      const swell = clamp((t - 10.68) / 0.3, 0, 1);
      const blink = dt < 0 ? (Math.sin(t * 48) > 0 ? swell : swell * 0.25) : Math.exp(-dt * 12);
      const knock = dt >= 0 ? easeOutCubic(clamp(dt / 0.35, 0, 1)) : 0;
      creeper.root.position.set(
        1.45 - swell * 0.28 + knock * 2.4,
        Math.sin(knock * Math.PI) * 0.55,
        -0.18 - knock * 0.45,
      );
      creeper.root.rotation.set(0, -Math.PI * 0.52 + knock * 0.35, -knock * 0.58);
      creeper.setState(t, dt < 0 ? swell : 0.2 * (1 - knock), blink);

      // Zombie lunges behind-right and recoils slightly
      const lunge = clamp((t - 10.5) / 0.48, 0, 1);
      const zKnock = dt >= 0.04 ? easeOutCubic(clamp((dt - 0.04) / 0.38, 0, 1)) : 0;
      zombie.root.position.set(2.9 - lunge * 0.45 + zKnock * 1.15, 0, -1.25 - zKnock * 0.3);
      zombie.root.rotation.set(0.14 - zKnock * 0.38, -Math.PI * 0.42, 0);
      zombie.leftLeg.rotation.x = Math.sin(t * 9) * 0.35;
      zombie.rightLeg.rotation.x = -Math.sin(t * 9) * 0.35;

      // Slash arc ribbon animation
      const sProg = clamp((t - 10.94) / 0.2, 0, 1);
      const sFade = t >= 10.94 && t <= 11.28 ? clamp(1 - (t - 11.04) / 0.24, 0, 1) : 0;
      slashMesh.visible = sFade > 0.01;
      slashUniforms.uProgress.value = easeOutCubic(sProg);
      slashUniforms.uFade.value = sFade;

      if (dt >= 0) {
        const burst = Math.exp(-dt * 9.5);
        slashLight.intensity = burst * 10;
        shockRing.visible = dt < 0.35;
        shockRing.scale.setScalar(0.6 + easeOutCubic(clamp(dt / 0.32, 0, 1)) * 4.4);
        ringMat.opacity = clamp(1 - dt / 0.32, 0, 1) * 0.44;
      } else {
        slashLight.intensity = 0;
        shockRing.visible = false;
      }

      // Impact sparks
      const showSp = dt >= 0 && dt <= 0.55;
      spFire.visible = showSp;
      spCyan.visible = showSp;
      if (showSp) {
        const g = -11.0;
        const fade = clamp(1 - dt / 0.52, 0, 1);
        for (let i = 0; i < spCount; i++) {
          const s = spSeeds[i];
          const px = 0.85 + s.vx * dt;
          const py = 1.12 + s.vy * dt + 0.5 * g * dt * dt;
          const pz = 0.08 + s.vz * dt;
          _dummy.position.set(px, py, pz);
          _dummy.rotation.set(0, -Math.atan2(s.vz, s.vx), Math.atan2(s.vy + g * dt, s.vx));
          _dummy.scale.set(s.s * 3.8 * fade, s.s * fade, s.s * fade);
          _dummy.updateMatrix();
          if (s.hot) {
            spCyan.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0.0001);
            _dummy.updateMatrix();
            spFire.setMatrixAt(i, _dummy.matrix);
          } else {
            spFire.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0.0001);
            _dummy.updateMatrix();
            spCyan.setMatrixAt(i, _dummy.matrix);
          }
        }
        spFire.instanceMatrix.needsUpdate = true;
        spCyan.instanceMatrix.needsUpdate = true;
      }

      // Rising ambient embers
      const ea = embGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < embCount; i++) {
        const y = ((embBase[i * 3 + 1] + (t - 10.5) * 2.6 + 2) % 7) - 1.5;
        ea.setXYZ(
          i,
          embBase[i * 3] + Math.sin(t * 4 + i) * 0.25,
          y,
          embBase[i * 3 + 2],
        );
      }
      ea.needsUpdate = true;
    },
  };
}
