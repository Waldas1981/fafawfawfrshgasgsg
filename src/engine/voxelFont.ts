import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createMidnightLogoFaceTexture } from './midnightTextures';
import type { ThemePreset } from './types';

export const GLYPHS: Record<string, string[]> = {
  A: ['.####.', '######', '##..##', '######', '######', '##..##', '##..##'],
  B: ['#####.', '######', '##..##', '#####.', '##..##', '######', '#####.'],
  C: ['.#####', '######', '##....', '##....', '##....', '######', '.#####'],
  D: ['#####.', '######', '##..##', '##..##', '##..##', '######', '#####.'],
  E: ['######', '######', '##....', '#####.', '##....', '######', '######'],
  F: ['######', '######', '##....', '#####.', '##....', '##....', '##....'],
  G: ['.#####', '######', '##....', '##.###', '##..##', '######', '.#####'],
  H: ['##..##', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  I: ['###', '###', '.#.', '.#.', '.#.', '###', '###'],
  J: ['..####', '..####', '....##', '....##', '##..##', '######', '.####.'],
  K: ['##..##', '##.##.', '####..', '###...', '####..', '##.##.', '##..##'],
  L: ['##....', '##....', '##....', '##....', '##....', '######', '######'],
  M: ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##'],
  N: ['##..##', '###.##', '######', '##.###', '##..##', '##..##', '##..##'],
  O: ['.####.', '######', '##..##', '##..##', '##..##', '######', '.####.'],
  P: ['#####.', '######', '##..##', '######', '#####.', '##....', '##....'],
  Q: ['.####.', '######', '##..##', '##..##', '##.###', '######', '.#####'],
  R: ['#####.', '######', '##..##', '#####.', '##.##.', '##..##', '##..##'],
  S: ['.#####', '######', '##....', '.####.', '....##', '######', '#####.'],
  T: ['######', '######', '..##..', '..##..', '..##..', '..##..', '..##..'],
  U: ['##..##', '##..##', '##..##', '##..##', '##..##', '######', '.####.'],
  V: ['##..##', '##..##', '##..##', '##..##', '##..##', '.####.', '..##..'],
  W: ['##...##', '##...##', '##...##', '##.#.##', '#######', '###.###', '##...##'],
  X: ['##..##', '##..##', '.####.', '..##..', '.####.', '##..##', '##..##'],
  Y: ['##..##', '##..##', '######', '.####.', '..##..', '..##..', '..##..'],
  Z: ['######', '######', '...##.', '..##..', '.##...', '######', '######'],
  '0': ['.####.', '######', '##.###', '######', '###.##', '######', '.####.'],
  '1': ['.###..', '####..', '..##..', '..##..', '..##..', '######', '######'],
  '2': ['.####.', '######', '...##.', '.###..', '##....', '######', '######'],
  '3': ['#####.', '######', '...##.', '.####.', '....##', '######', '#####.'],
  '4': ['##..##', '##..##', '##..##', '######', '######', '....##', '....##'],
  '5': ['######', '######', '##....', '#####.', '....##', '######', '#####.'],
  '6': ['.#####', '######', '##....', '#####.', '##..##', '######', '.####.'],
  '7': ['######', '######', '...##.', '..##..', '.##...', '.##...', '.##...'],
  '8': ['.####.', '######', '##..##', '.####.', '##..##', '######', '.####.'],
  '9': ['.####.', '######', '##..##', '.#####', '....##', '######', '#####.'],
  '-': ['....', '....', '....', '####', '....', '....', '....'],
  '_': ['....', '....', '....', '....', '....', '....', '####'],
  '!': ['##', '##', '##', '##', '##', '..', '##'],
  '.': ['..', '..', '..', '..', '..', '##', '##'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '?': ['.####.', '##..##', '...##.', '..##..', '..##..', '......', '..##..'],
  '&': ['.###..', '##.##.', '.###..', '###.##', '##.##.', '######', '.###.#'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
};

export interface BuiltLetter {
  char: string;
  group: THREE.Group;
  baseX: number;
  baseY: number;
  baseRotY: number;
  baseScale: number;
  index: number;
}

export interface VoxelWord {
  root: THREE.Group;
  letters: BuiltLetter[];
  totalWidth: number;
  totalHeight: number;
  sheenUniforms: {
    uProgress: { value: number };
    uOpacity: { value: number };
    uColor: { value: THREE.Color };
  };
  frontMat: THREE.MeshStandardMaterial;
  bevelMat: THREE.MeshStandardMaterial;
  sideMat: THREE.MeshStandardMaterial;
  faceTex: THREE.CanvasTexture;
  dispose: () => void;
}

const SHEEN_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SHEEN_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec3 vWorldPos;
  void main() {
    float diag = vWorldPos.x * 0.22 + vWorldPos.y * 0.14;
    float center = mix(-2.6, 2.6, uProgress);
    float dist = abs(diag - center);
    float band = smoothstep(0.42, 0.0, dist);
    float core = smoothstep(0.14, 0.0, dist);
    float a = (band * 0.65 + core * 0.9) * uOpacity;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor * (1.2 + core * 0.8), a);
  }
`;

function remapBoxUVs(geo: THREE.BoxGeometry, gx: number, gy: number, cols: number, rows: number): void {
  const uv = geo.attributes.uv;
  const u0 = gx / Math.max(1, cols);
  const u1 = (gx + 1) / Math.max(1, cols);
  const v0 = (rows - 1 - gy) / rows;
  const v1 = (rows - gy) / rows;
  for (let face = 0; face < 6; face++) {
    const base = face * 4;
    uv.setXY(base + 0, u0, v1);
    uv.setXY(base + 1, u1, v1);
    uv.setXY(base + 2, u0, v0);
    uv.setXY(base + 3, u1, v0);
  }
  uv.needsUpdate = true;
}

export function buildVoxelWord(
  rawText: string,
  uppercase: boolean,
  theme: ThemePreset,
): VoxelWord {
  const cleaned = (rawText || 'AYRUX').trim().slice(0, 14) || 'AYRUX';
  const chars = Array.from(cleaned);
  const unit = 0.26;
  const gap = 0.44; // slightly wider spacing so AYRUX is razor-sharp even on tiny phone screens
  const rows = 7;

  const root = new THREE.Group();
  const faceTex = createMidnightLogoFaceTexture(theme);

  // Sleek dark obsidian-slate extrusion & crisp Minecraft-logo silhouette outline
  const sideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.logoSide),
    metalness: 0.35,
    roughness: 0.62,
    emissive: new THREE.Color('#060810'),
    emissiveIntensity: 0.08,
  });

  const bevelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.logoBevel),
    metalness: 0.42,
    roughness: 0.38,
    emissive: new THREE.Color(theme.logoEmissive),
    emissiveIntensity: 0.22,
  });

  const frontMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    metalness: 0.24,
    roughness: 0.42,
    emissive: new THREE.Color(theme.logoMid),
    emissiveIntensity: 0.16,
  });

  const sheenUniforms = {
    uProgress: { value: -0.5 },
    uOpacity: { value: 0 },
    uColor: { value: new THREE.Color('#fff9dc') },
  };
  const sheenMat = new THREE.ShaderMaterial({
    vertexShader: SHEEN_VERT,
    fragmentShader: SHEEN_FRAG,
    uniforms: sheenUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Measure widths first
  const specs = chars.map((ch) => {
    const isLower = !uppercase && ch >= 'a' && ch <= 'z';
    const key = ch.toUpperCase();
    const grid = GLYPHS[key] ?? GLYPHS[' '];
    const cols = grid[0].length;
    const sc = isLower ? 0.78 : 1.0;
    const w = cols * unit * sc;
    return { ch, grid, cols, sc, w, isSpace: key === ' ' };
  });

  let totalWidth = 0;
  for (let i = 0; i < specs.length; i++) {
    totalWidth += specs[i].w;
    if (i < specs.length - 1) totalWidth += gap;
  }

  const totalHeight = rows * unit;
  const disposableGeos: THREE.BufferGeometry[] = [];
  const letters: BuiltLetter[] = [];
  let cursorX = -totalWidth / 2;
  const visibleCount = Math.max(1, specs.filter((s) => !s.isSpace).length);
  let visibleIdx = 0;

  for (const spec of specs) {
    const cx = cursorX + spec.w / 2;
    cursorX += spec.w + gap;
    if (spec.isSpace) continue;

    const group = new THREE.Group();
    const backGeos: THREE.BufferGeometry[] = [];
    const bevelGeos: THREE.BufferGeometry[] = [];
    const frontGeos: THREE.BufferGeometry[] = [];
    const sheenGeos: THREE.BufferGeometry[] = [];

    for (let gy = 0; gy < rows; gy++) {
      const row = spec.grid[gy];
      for (let gx = 0; gx < spec.cols; gx++) {
        if (row[gx] !== '#') continue;
        const x = (gx - spec.cols / 2 + 0.5) * unit;
        const y = (rows - 1 - gy - rows / 2 + 0.5) * unit;

        // Bold dark Minecraft-logo extruded obsidian frame (slightly oversized for crisp outer silhouette rim!)
        const bGeo = new THREE.BoxGeometry(unit * 1.22, unit * 1.22, unit * 3.8);
        bGeo.translate(x, y, -unit * 1.82);
        backGeos.push(bGeo);

        // Subtle crisp outer rim bevel peeking cleanly behind the solid stone letter face (no internal grid!)
        const vGeo = new THREE.BoxGeometry(unit * 1.09, unit * 1.09, unit * 0.28);
        vGeo.translate(x, y, unit * 0.02);
        bevelGeos.push(vGeo);

        // Seamless edge-to-edge solid chiseled front face slab (zero ugly internal pink grid seams!)
        const fGeo = new THREE.BoxGeometry(unit * 1.005, unit * 1.005, unit * 0.24);
        remapBoxUVs(fGeo, gx, gy, spec.cols, rows);
        fGeo.translate(x, y, unit * 0.41);
        frontGeos.push(fGeo);

        // Specular sheen overlay plane
        const sGeo = new THREE.PlaneGeometry(unit * 0.92, unit * 0.92);
        sGeo.translate(x, y, unit * 0.515);
        sheenGeos.push(sGeo);
      }
    }

    const addMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material, cast = true) => {
      if (geos.length === 0) return;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) return;
      disposableGeos.push(merged);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = cast;
      group.add(mesh);
    };

    addMerged(backGeos, sideMat, true);
    addMerged(bevelGeos, bevelMat, true);
    addMerged(frontGeos, frontMat, true);
    addMerged(sheenGeos, sheenMat, false);

    // Subtle heroic curved perspective fan (outer letters angle slightly inward)
    const norm = visibleCount > 1 ? (visibleIdx / (visibleCount - 1)) * 2 - 1 : 0;
    const baseRotY = -norm * 0.08;
    // Align small-caps to bottom baseline
    const baseY = -(1 - spec.sc) * (totalHeight * 0.5);

    group.position.set(cx, baseY, 0);
    group.rotation.y = baseRotY;
    group.scale.setScalar(spec.sc);
    root.add(group);

    letters.push({
      char: spec.ch,
      group,
      baseX: cx,
      baseY,
      baseRotY,
      baseScale: spec.sc,
      index: visibleIdx,
    });
    visibleIdx++;
  }

  return {
    root,
    letters,
    totalWidth,
    totalHeight,
    sheenUniforms,
    frontMat,
    bevelMat,
    sideMat,
    faceTex,
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      sideMat.dispose();
      bevelMat.dispose();
      frontMat.dispose();
      sheenMat.dispose();
      faceTex.dispose();
    },
  };
}
