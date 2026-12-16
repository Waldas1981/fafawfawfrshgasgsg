import * as THREE from 'three';
import { mulberry32 } from '../../data/timeline';
import { createObserverBlock } from '../midnightRig';
import type { MidnightTexturePack } from '../midnightTextures';
import { createIronSword } from '../voxelItems';

const CONE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CONE_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  void main() {
    // vUv.y = 1 at ceiling lamp, 0 at floor — ultra-soft velvety falloff with zero visible straight edge!
    float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 3.4);
    float vert = smoothstep(0.0, 0.35, vUv.y) * pow(vUv.y, 0.95);
    float topSoft = smoothstep(1.0, 0.94, vUv.y);
    float alpha = fresnel * vert * topSoft * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export interface DarkRoomStage {
  group: THREE.Group;
  spotLight: THREE.SpotLight;
  spotTarget: THREE.Object3D;
  fillLight: THREE.PointLight;
  bounceLight: THREE.PointLight;
  redstoneLight: THREE.PointLight;
  update: (opts: {
    t: number;
    lampPower: number;
    showTableSword: boolean;
    showTableObserver: boolean;
    observerLit: boolean;
    showRedstoneTorch: boolean;
    chairSlideBack?: number;
  }) => void;
  dispose: () => void;
}

/**
 * Pitch-dark moody Minecraft interrogation/workshop room modeled directly after image-1:
 * - Single 2-tier recessed warm-white square ceiling lamp with soft volumetric light cone
 * - Velvety charcoal-umber enclosed walls fading cleanly into shadow
 * - Warm spruce-plank floor catching a soft golden pool along the bottom edge
 * - Stripped-spruce fence post + spruce-trapdoor wooden table & dark spruce chair
 * - Storytelling props (Iron Sword, Observer block, Redstone Torch) & floating warm dust motes
 */
export function createDarkRoomStage(textures: MidnightTexturePack): DarkRoomStage {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // --- Enclosed matte charcoal-umber walls & ceiling (smooth sepia falloff, zero harsh seams!) ---
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1b140d',
      roughness: 0.99,
      metalness: 0.0,
      side: THREE.BackSide,
    }),
  );
  const roomW = 18;
  const roomH = 3.22;
  const roomD = 18;
  const roomBox = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, roomH, roomD)), wallMat);
  roomBox.position.set(0, roomH * 0.5, 0);
  roomBox.receiveShadow = true;
  group.add(roomBox);

  // --- Warm spruce-plank floor (subtle warm lit wood strip at the bottom of the frame!) ---
  const floorTex = track(textures.sprucePlanks.clone());
  floorTex.repeat.set(16, 16);
  floorTex.needsUpdate = true;
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.02,
      color: '#a8845a',
    }),
  );
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;
  floor.receiveShadow = true;
  group.add(floor);

  // --- Recessed 2-tier square ceiling lamp (exact image-1 top-center fixture!) ---
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-0.12, 3.16, -0.12);
  lampGroup.rotation.y = Math.PI * 0.25;
  group.add(lampGroup);

  const frameMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.ceilingFrame,
      color: '#6b5e4c',
      roughness: 0.84,
      metalness: 0.08,
    }),
  );
  // Outer bevel frame (4 clean border bars so the diffuser truly sits RECESSED inside!)
  const outer = 1.48;
  const bar = 0.22;
  const depth = 0.16;
  const mkBar = (w: number, d: number, x: number, z: number, y: number, h: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    lampGroup.add(m);
  };
  mkBar(outer, bar, 0, (outer - bar) / 2, -0.02, depth, frameMat);
  mkBar(outer, bar, 0, -(outer - bar) / 2, -0.02, depth, frameMat);
  mkBar(bar, outer - bar * 2, (outer - bar) / 2, 0, -0.02, depth, frameMat);
  mkBar(bar, outer - bar * 2, -(outer - bar) / 2, 0, -0.02, depth, frameMat);

  // Inner darker stepped recess rim
  const innerMat = track(new THREE.MeshStandardMaterial({ color: '#3b3328', roughness: 0.85 }));
  const inner = 1.12;
  const ibar = 0.09;
  mkBar(inner, ibar, 0, (inner - ibar) / 2, -0.06, 0.08, innerMat);
  mkBar(inner, ibar, 0, -(inner - ibar) / 2, -0.06, 0.08, innerMat);
  mkBar(ibar, inner - ibar * 2, (inner - ibar) / 2, 0, -0.06, 0.08, innerMat);
  mkBar(ibar, inner - ibar * 2, -(inner - ibar) / 2, 0, -0.06, 0.08, innerMat);

  // Glowing warm-white diffuser square panel (HDR > 1 triggers velvety halo bloom!)
  const panelMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.ceilingLamp,
      color: new THREE.Color('#fff5e4').multiplyScalar(1.9),
    }),
  );
  const panel = new THREE.Mesh(track(new THREE.PlaneGeometry(1.02, 1.02)), panelMat);
  panel.rotation.x = Math.PI / 2;
  panel.position.y = 0.01;
  lampGroup.add(panel);

  // Soft ceiling warm halo disc
  const haloMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.softGlow,
      color: '#ffdca8',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const halo = new THREE.Mesh(track(new THREE.PlaneGeometry(4.8, 4.8)), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(-0.08, 3.09, 0.25);
  group.add(halo);

  // --- Soft volumetric warm light cone cascading seamlessly from the ceiling lamp ---
  const coneUniforms = {
    uOpacity: { value: 0.075 },
    uColor: { value: new THREE.Color('#ffd9a0') },
  };
  const coneMat = track(
    new THREE.ShaderMaterial({
      vertexShader: CONE_VERT,
      fragmentShader: CONE_FRAG,
      uniforms: coneUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const cone = new THREE.Mesh(track(new THREE.CylinderGeometry(0.62, 5.2, 3.12, 32, 1, true)), coneMat);
  cone.position.set(-0.08, 1.56, 0.25);
  group.add(cone);

  // --- Authentic Minecraft wooden table (stripped spruce fence post + spruce trapdoor top!) ---
  const tableX = 0.08;
  const tableZ = 0.42;
  const postMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.strippedSpruce,
      roughness: 0.88,
      metalness: 0.02,
      color: '#c2925b',
    }),
  );
  const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.92, 0.25)), postMat);
  post.position.set(tableX, 0.46, tableZ);
  post.castShadow = true;
  post.receiveShadow = true;
  group.add(post);

  const topMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.spruceTrapdoor,
      roughness: 0.85,
      metalness: 0.04,
      color: '#b88652',
    }),
  );
  const tabletop = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, 0.13, 1.12)), topMat);
  tabletop.position.set(tableX, 0.985, tableZ);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  group.add(tabletop);

  // --- Authentic Minecraft wooden chair behind the table (spruce stair + dark oak side trapdoors) ---
  const chair = new THREE.Group();
  const chairBaseZ = -0.32;
  chair.position.set(0.28, 0, chairBaseZ);
  chair.rotation.y = -0.18;
  group.add(chair);

  const chairMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.sprucePlanks,
      roughness: 0.9,
      metalness: 0.02,
      color: '#7a522c',
    }),
  );
  const darkChairMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.darkOakPlanks,
      roughness: 0.92,
      color: '#5a3a1e',
    }),
  );
  const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.48, 0.88)), chairMat);
  seat.position.set(0, 0.24, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  chair.add(seat);

  const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.56, 0.42)), chairMat);
  backrest.position.set(0, 0.76, -0.23);
  backrest.castShadow = true;
  backrest.receiveShadow = true;
  chair.add(backrest);

  const armL = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.76, 0.88)), darkChairMat);
  armL.position.set(0.5, 0.38, 0);
  armL.castShadow = true;
  const armR = armL.clone();
  armR.position.x = -0.5;
  chair.add(armL, armR);

  // --- Table storytelling props (positioned cleanly on outer corners so Ayrux's face is NEVER blocked!) ---
  // 1. Iron Sword standing propped vertically on left edge of table (sharp glint in image-1!)
  const tableSword = createIronSword(0.84);
  tableSword.position.set(tableX - 0.36, 1.07, tableZ + 0.08);
  tableSword.rotation.set(0.05, 1.38, -Math.PI * 0.24);
  group.add(tableSword);

  // 2. Observer block sitting on far-left corner of table (brought back from the taiga in Shot 3!)
  const tableObs = createObserverBlock(textures, 0.36);
  tableObs.mesh.position.set(tableX - 0.38, 1.23, tableZ + 0.04);
  tableObs.mesh.rotation.y = 0.52;
  tableObs.mesh.visible = false;
  group.add(tableObs.mesh);

  // 3. Glowing crimson Redstone Torch mounted on far-right corner of table (Shot 3 subtle warm-red rim accent!)
  const torchMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.redstoneTorch,
      emissive: new THREE.Color('#ff1c2e'),
      emissiveMap: textures.redstoneTorchEmissive,
      emissiveIntensity: 1.55,
      roughness: 0.7,
    }),
  );
  const torch = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.42, 0.1)), torchMat);
  torch.position.set(tableX + 0.44, 1.24, tableZ + 0.06);
  torch.rotation.z = -0.06;
  torch.visible = false;
  group.add(torch);

  // --- 90 delicate tiny drifting warm dust motes suspended in the light cone ---
  const dustCount = 90;
  const dustPos = new Float32Array(dustCount * 3);
  const dustBase = new Float32Array(dustCount * 4); // x, y, z, phase
  const rand = mulberry32(404);
  for (let i = 0; i < dustCount; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 1.9;
    dustBase[i * 4] = -0.05 + Math.cos(a) * rad;
    dustBase[i * 4 + 1] = 0.45 + rand() * 2.55;
    dustBase[i * 4 + 2] = 0.15 + Math.sin(a) * rad;
    dustBase[i * 4 + 3] = rand() * Math.PI * 2;
    dustPos[i * 3] = dustBase[i * 4];
    dustPos[i * 3 + 1] = dustBase[i * 4 + 1];
    dustPos[i * 3 + 2] = dustBase[i * 4 + 2];
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      map: textures.softGlow,
      color: '#ffe0b0',
      size: 0.036,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  // --- Dedicated dramatic single-source room lighting ---
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0.12, 0.75, 0.05);
  group.add(spotTarget);

  const spotLight = new THREE.SpotLight('#ffefd4', 28, 14, 0.92, 0.96, 1.65);
  spotLight.position.set(-0.08, 3.04, 0.32);
  spotLight.target = spotTarget;
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.set(1024, 1024);
  spotLight.shadow.bias = -0.0008;
  spotLight.shadow.normalBias = 0.03;
  spotLight.shadow.radius = 4.5;
  group.add(spotLight);

  // Soft warm frontal table key bounce so Ayrux's bent arms, spruce post & hood pixels read cleanly (like image-1!)
  const fillLight = new THREE.PointLight('#ffe0b5', 3.4, 7.5, 1.7);
  fillLight.position.set(-0.35, 1.85, 1.75);
  group.add(fillLight);

  // Warm golden wood-floor upward bounce illuminating the bottom of the spruce table & floor strip
  const bounceLight = new THREE.PointLight('#d9883b', 2.8, 6.5, 1.6);
  bounceLight.position.set(0.1, 0.32, 0.95);
  group.add(bounceLight);

  // Moody crimson-red rim kiss from the Redstone Torch in Shot 3
  const redstoneLight = new THREE.PointLight('#ff2438', 0, 3.8, 1.8);
  redstoneLight.position.set(tableX + 0.36, 1.58, tableZ - 0.16);
  group.add(redstoneLight);

  return {
    group,
    spotLight,
    spotTarget,
    fillLight,
    bounceLight,
    redstoneLight,
    update: ({ t, lampPower, showTableSword, showTableObserver, observerLit, showRedstoneTorch, chairSlideBack = 0 }) => {
      const lp = Math.max(0, lampPower);
      panelMat.color.set('#fff8eb').multiplyScalar(0.04 + lp * 4.4);
      haloMat.opacity = lp * 0.28;
      coneUniforms.uOpacity.value = lp * 0.068;
      spotLight.intensity = lp * 28;
      fillLight.intensity = lp * 2.9;
      bounceLight.intensity = lp * 2.4;
      dustMat.opacity = lp * 0.22;

      tableSword.visible = showTableSword;
      tableObs.mesh.visible = showTableObserver;
      if (showTableObserver) {
        const map = observerLit ? textures.observerBackLit : textures.observerBack;
        if (tableObs.backMat.map !== map) {
          tableObs.backMat.map = map;
          tableObs.backMat.emissive.set(observerLit ? '#ff1f33' : '#000000');
          tableObs.backMat.emissiveIntensity = observerLit ? 2.0 : 0;
          tableObs.backMat.needsUpdate = true;
        }
      }

      torch.visible = showRedstoneTorch;
      if (showRedstoneTorch) {
        const flick = 0.88 + Math.sin(t * 23.0) * 0.08 + Math.sin(t * 37.3) * 0.04;
        redstoneLight.intensity = 1.25 * flick;
        torchMat.emissiveIntensity = 1.45 * flick;
      } else {
        redstoneLight.intensity = 0;
      }

      chair.position.z = chairBaseZ - chairSlideBack;
      chair.rotation.y = -0.18 - chairSlideBack * 0.35;

      // Lazy warm dust drift inside light cone
      const arr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        const bx = dustBase[i * 4];
        const by = dustBase[i * 4 + 1];
        const bz = dustBase[i * 4 + 2];
        const ph = dustBase[i * 4 + 3];
        arr.setXYZ(
          i,
          bx + Math.sin(t * 0.32 + ph) * 0.14,
          by + Math.cos(t * 0.24 + ph * 1.3) * 0.09,
          bz + Math.sin(t * 0.27 + ph * 0.7) * 0.12,
        );
      }
      arr.needsUpdate = true;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
