import * as THREE from 'three';
import { mulberry32 } from '../data/timeline';
import type { SkinPreset, ThemePreset } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function toPixelTexture(
  canvas: HTMLCanvasElement,
  isColor = true,
  wrap: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a >= 1 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a.toFixed(3)})`;
}

function shade(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbStr(r + delta, g + delta, b + delta);
}

function fillNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: string[],
  seed: number,
): void {
  const rand = mulberry32(seed);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export interface BlockTexturePack {
  // Core terrain
  grassTop: THREE.CanvasTexture;
  grassSide: THREE.CanvasTexture;
  grassSnowSide: THREE.CanvasTexture;
  snowBlock: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  gravel: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  deepslate: THREE.CanvasTexture;
  deepslateTiles: THREE.CanvasTexture;
  chiseledDeepslate: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  mossyCobble: THREE.CanvasTexture;
  moss: THREE.CanvasTexture;
  // Wood & foliage
  oakLogSide: THREE.CanvasTexture;
  oakLogTop: THREE.CanvasTexture;
  birchLogSide: THREE.CanvasTexture;
  spruceLogSide: THREE.CanvasTexture;
  oakLeaves: THREE.CanvasTexture;
  spruceLeaves: THREE.CanvasTexture;
  oakPlanks: THREE.CanvasTexture;
  // Ores & gems
  emeraldOre: THREE.CanvasTexture;
  emeraldOreEmissive: THREE.CanvasTexture;
  emeraldBlock: THREE.CanvasTexture;
  emeraldBlockEmissive: THREE.CanvasTexture;
  diamondOre: THREE.CanvasTexture;
  diamondOreEmissive: THREE.CanvasTexture;
  goldBlock: THREE.CanvasTexture;
  // Utility & props
  craftingTop: THREE.CanvasTexture;
  craftingSide: THREE.CanvasTexture;
  furnaceFront: THREE.CanvasTexture;
  furnaceFrontEmissive: THREE.CanvasTexture;
  furnaceTop: THREE.CanvasTexture;
  bookshelf: THREE.CanvasTexture;
  chestFront: THREE.CanvasTexture;
  chestSide: THREE.CanvasTexture;
  chestTop: THREE.CanvasTexture;
  lanternSide: THREE.CanvasTexture;
  lanternEmissive: THREE.CanvasTexture;
  soulLanternSide: THREE.CanvasTexture;
  soulLanternEmissive: THREE.CanvasTexture;
  torch: THREE.CanvasTexture;
  // Nether / obsidian / portal
  obsidian: THREE.CanvasTexture;
  cryingObsidian: THREE.CanvasTexture;
  cryingObsidianEmissive: THREE.CanvasTexture;
  blackstoneBricks: THREE.CanvasTexture;
  gildedBlackstone: THREE.CanvasTexture;
  netherrack: THREE.CanvasTexture;
  netherPortal: THREE.CanvasTexture;
  // Fluids & flora (alpha-cutout X-sprites)
  water: THREE.CanvasTexture;
  lava: THREE.CanvasTexture;
  vine: THREE.CanvasTexture;
  glowBerries: THREE.CanvasTexture;
  glowBerriesEmissive: THREE.CanvasTexture;
  dripstone: THREE.CanvasTexture;
  shortGrass: THREE.CanvasTexture;
  poppy: THREE.CanvasTexture;
  dandelion: THREE.CanvasTexture;
  blueOrchid: THREE.CanvasTexture;
  sugarCane: THREE.CanvasTexture;
  lilyPad: THREE.CanvasTexture;
  fireFrames: THREE.CanvasTexture[];
  // Armor & mobs
  diamondArmorPlate: THREE.CanvasTexture;
  diamondArmorBump: THREE.CanvasTexture;
  diamondArmorRough: THREE.CanvasTexture;
  diamondHelmetFront: THREE.CanvasTexture;
  diamondChestFront: THREE.CanvasTexture;
  creeperBody: THREE.CanvasTexture;
  creeperFace: THREE.CanvasTexture;
  zombieSkin: THREE.CanvasTexture;
  zombieFace: THREE.CanvasTexture;
  zombieShirt: THREE.CanvasTexture;
  sheepWool: THREE.CanvasTexture;
  sheepFace: THREE.CanvasTexture;
  // Particles & effects
  cracks: THREE.CanvasTexture[];
  glowSprite: THREE.CanvasTexture;
  particleSmoke: THREE.CanvasTexture;
  particleSpark: THREE.CanvasTexture;
  particleXp: THREE.CanvasTexture;
  particleEnchant: THREE.CanvasTexture[];
  particleFlame: THREE.CanvasTexture;
  dispose: () => void;
}

export function createBlockTexturePack(): BlockTexturePack {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.CanvasTexture>(t: T): T => {
    all.push(t);
    return t;
  };

  // --- Grass top (vibrant cohesive Jappa Minecraft plains green — crisp Mine-imator look!) ---
  const grassTopPal = ['#78c443', '#70ba3c', '#82cd4c', '#69b237', '#7cc746', '#74bf3f', '#89d453'];
  const [gtC, gt] = makeCanvas(16, 16);
  fillNoise(gt, 16, 16, grassTopPal, 101);
  const rGt = mulberry32(102);
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(rGt() * 14);
    const y = Math.floor(rGt() * 15);
    gt.fillStyle = rGt() > 0.45 ? '#91db5a' : '#5ea32f';
    gt.fillRect(x, y, 2, 1);
  }
  const grassTop = track(toPixelTexture(gtC));

  // --- Dirt (authentic warm Minecraft earthy brown — bright enough to read cleanly in AO shadows!) ---
  const dirtPal = ['#9c7858', '#916e4f', '#a68262', '#876548', '#b08b6a', '#967253'];
  const [dC, dCtx] = makeCanvas(16, 16);
  fillNoise(dCtx, 16, 16, dirtPal, 103);
  const rD = mulberry32(104);
  for (let i = 0; i < 14; i++) {
    const roll = rD();
    dCtx.fillStyle = roll < 0.25 ? '#9c9c9c' : roll < 0.65 ? '#a57b56' : '#65462f';
    dCtx.fillRect(Math.floor(rD() * 16), Math.floor(rD() * 16), 1, 1);
  }
  // Tiny 2px earthy clump
  dCtx.fillStyle = '#5e402a';
  dCtx.fillRect(3, 7, 2, 1);
  dCtx.fillRect(11, 12, 2, 1);
  dCtx.fillStyle = '#8b8b8b';
  dCtx.fillRect(6, 11, 1, 1);
  dCtx.fillRect(13, 5, 1, 1);
  const dirt = track(toPixelTexture(dC));

  // --- Grass side (iconic jagged overhanging plains grass over warm earthy dirt) ---
  const [gsC, gs] = makeCanvas(16, 16);
  gs.drawImage(dC, 0, 0);
  const fringe = [3, 4, 2, 5, 4, 3, 2, 6, 4, 3, 5, 3, 2, 4, 5, 3];
  const rGs = mulberry32(105);
  for (let x = 0; x < 16; x++) {
    const depth = fringe[x];
    for (let y = 0; y < depth; y++) {
      gs.fillStyle =
        y === 0
          ? '#82cd4c'
          : y === depth - 1
            ? '#529429'
            : grassTopPal[Math.floor(rGs() * grassTopPal.length)];
      gs.fillRect(x, y, 1, 1);
    }
    if (depth < 16) {
      gs.fillStyle = '#5e4029';
      gs.fillRect(x, depth, 1, 1);
    }
  }
  const grassSide = track(toPixelTexture(gsC, true, THREE.ClampToEdgeWrapping));

  // --- Snow block & snowy grass side ---
  const [snC, sn] = makeCanvas(16, 16);
  fillNoise(sn, 16, 16, ['#f2fcfc', '#e8f7f8', '#f7ffff', '#dfeff2'], 201);
  sn.fillStyle = '#d2e5ea';
  sn.fillRect(2, 5, 3, 1);
  sn.fillRect(10, 11, 4, 1);
  const snowBlock = track(toPixelTexture(snC));

  const [gssC, gss] = makeCanvas(16, 16);
  gss.drawImage(dC, 0, 0);
  const sFringe = [4, 5, 3, 6, 5, 4, 3, 7, 5, 4, 6, 4, 3, 5, 6, 4];
  for (let x = 0; x < 16; x++) {
    const depth = sFringe[x];
    for (let y = 0; y < depth; y++) {
      gss.fillStyle = y === depth - 1 ? '#cfe3e8' : y === 0 ? '#ffffff' : '#eef9fa';
      gss.fillRect(x, y, 1, 1);
    }
    gss.fillStyle = '#5c3f29';
    gss.fillRect(x, depth, 1, 1);
  }
  const grassSnowSide = track(toPixelTexture(gssC, true, THREE.ClampToEdgeWrapping));

  // --- Sand & Gravel ---
  const [saC, sa] = makeCanvas(16, 16);
  fillNoise(sa, 16, 16, ['#e3dbad', '#dcd3a2', '#ebe4ba', '#d4ca96', '#e6dfb2'], 202);
  sa.fillStyle = '#c5ba85';
  sa.fillRect(2, 4, 4, 1);
  sa.fillRect(9, 10, 5, 1);
  sa.fillRect(4, 14, 3, 1);
  const sand = track(toPixelTexture(saC));

  const [gvC, gv] = makeCanvas(16, 16);
  fillNoise(gv, 16, 16, ['#85807d', '#75716e', '#948f8b', '#666260', '#a19b97', '#7d7875'], 203);
  const gravel = track(toPixelTexture(gvC));

  // --- Stone (authentic Jappa smooth stratified grey stone) ---
  const stonePal = ['#7d7d7d', '#757575', '#858585', '#6e6e6e', '#8b8b8b', '#797979'];
  const [stC, st] = makeCanvas(16, 16);
  fillNoise(st, 16, 16, stonePal, 106);
  const rSt = mulberry32(107);
  for (let i = 0; i < 22; i++) {
    const x = Math.floor(rSt() * 12);
    const y = Math.floor(rSt() * 16);
    const len = 3 + Math.floor(rSt() * 4);
    st.fillStyle = rSt() > 0.5 ? '#949494' : '#636363';
    st.fillRect(x, y, len, 1);
  }
  const stone = track(toPixelTexture(stC));

  const [sbC, sb] = makeCanvas(16, 16);
  fillNoise(sb, 16, 16, ['#666', '#888', '#aaa', '#555', '#999', '#ccc'], 106);
  const stoneBump = track(toPixelTexture(sbC, false));

  // --- Deepslate (1.17+ iconic layered charcoal-slate) ---
  const dsPal = ['#4a4e54', '#41454b', '#53575e', '#383c42', '#5b6068', '#454950'];
  const [dsC, ds] = makeCanvas(16, 16);
  fillNoise(ds, 16, 16, dsPal, 108);
  const rDs = mulberry32(109);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rDs() * 11);
    const y = Math.floor(rDs() * 16);
    ds.fillStyle = rDs() > 0.5 ? '#666b75' : '#2d3138';
    ds.fillRect(x, y, 3 + Math.floor(rDs() * 4), 1);
  }
  const deepslate = track(toPixelTexture(dsC));

  // --- Deepslate tiles ---
  const [dtC, dt] = makeCanvas(16, 16);
  dt.drawImage(dsC, 0, 0);
  dt.fillStyle = '#22252b';
  dt.fillRect(0, 0, 16, 1);
  dt.fillRect(0, 4, 16, 1);
  dt.fillRect(0, 8, 16, 1);
  dt.fillRect(0, 12, 16, 1);
  for (let y = 0; y < 16; y += 4) {
    const off = (y / 4) % 2 === 0 ? 0 : 4;
    dt.fillRect(off, y, 1, 4);
    dt.fillRect((off + 8) % 16, y, 1, 4);
    dt.fillStyle = '#626873';
    dt.fillRect((off + 1) % 16, y + 1, 6, 1);
    dt.fillRect((off + 9) % 16, y + 1, 6, 1);
    dt.fillStyle = '#22252b';
  }
  const deepslateTiles = track(toPixelTexture(dtC));

  // --- Chiseled deepslate (concentric recessed Minecraft ruin glyph) ---
  const [cdC, cd] = makeCanvas(16, 16);
  cd.drawImage(dsC, 0, 0);
  cd.fillStyle = '#1f2228';
  cd.fillRect(0, 0, 16, 1); cd.fillRect(0, 15, 16, 1); cd.fillRect(0, 0, 1, 16); cd.fillRect(15, 0, 1, 16);
  cd.fillRect(3, 3, 10, 10);
  cd.fillStyle = '#5c626d';
  cd.fillRect(4, 4, 8, 8);
  cd.fillStyle = '#1f2228';
  cd.fillRect(6, 6, 4, 4);
  cd.fillStyle = '#6b7280';
  cd.fillRect(7, 7, 2, 2);
  cd.fillStyle = '#6b7280';
  cd.fillRect(1, 1, 14, 1); cd.fillRect(1, 1, 1, 14);
  const chiseledDeepslate = track(toPixelTexture(cdC));

  // --- Cobblestone (crisp rounded Jappa cobble) ---
  const [cbC, cb] = makeCanvas(16, 16);
  fillNoise(cb, 16, 16, ['#7f7f7f', '#757575', '#8a8a8a', '#6b6b6b', '#939393'], 204);
  cb.fillStyle = '#4a4a4a';
  const seams: [number, number, number, number][] = [
    [0, 3, 16, 1], [0, 8, 16, 1], [0, 12, 16, 1],
    [5, 0, 1, 4], [11, 0, 1, 4],
    [3, 4, 1, 4], [9, 4, 1, 4], [14, 4, 1, 4],
    [6, 9, 1, 3], [12, 9, 1, 3],
    [2, 13, 1, 3], [8, 13, 1, 3],
  ];
  for (const [x, y, w, h] of seams) cb.fillRect(x, y, w, h);
  cb.fillStyle = '#a8a8a8';
  cb.fillRect(1, 1, 3, 1); cb.fillRect(7, 1, 3, 1);
  cb.fillRect(4, 5, 4, 1); cb.fillRect(10, 5, 3, 1);
  cb.fillRect(1, 10, 4, 1); cb.fillRect(7, 10, 4, 1);
  cb.fillRect(4, 14, 3, 1); cb.fillRect(10, 14, 4, 1);
  const cobble = track(toPixelTexture(cbC));

  // --- Mossy cobblestone ---
  const [mcC, mc] = makeCanvas(16, 16);
  mc.drawImage(cbC, 0, 0);
  const rMc = mulberry32(205);
  for (let i = 0; i < 42; i++) {
    const x = Math.floor(rMc() * 15);
    const y = Math.floor(rMc() * 15);
    mc.fillStyle = rMc() > 0.45 ? '#4c7a34' : '#395e26';
    mc.fillRect(x, y, rMc() > 0.5 ? 2 : 1, 1);
  }
  const mossyCobble = track(toPixelTexture(mcC));

  // --- Moss block ---
  const [msC, ms] = makeCanvas(16, 16);
  fillNoise(ms, 16, 16, ['#597d2d', '#648c33', '#4d6e26', '#709c3b', '#52742a'], 110);
  const moss = track(toPixelTexture(msC));

  // --- Oak log side & top ---
  const [olC, ol] = makeCanvas(16, 16);
  const barkPal = ['#6d5533', '#614a2b', '#785e39', '#543f24', '#826640'];
  const rOl = mulberry32(111);
  for (let x = 0; x < 16; x++) {
    const colBase = barkPal[x % barkPal.length];
    for (let y = 0; y < 16; y++) {
      ol.fillStyle = rOl() > 0.35 ? colBase : barkPal[Math.floor(rOl() * barkPal.length)];
      ol.fillRect(x, y, 1, 1);
    }
  }
  ol.fillStyle = '#47341c';
  ol.fillRect(2, 0, 1, 16); ol.fillRect(7, 2, 1, 12); ol.fillRect(12, 0, 1, 16);
  const oakLogSide = track(toPixelTexture(olC));

  // --- Spruce log side (rich dark redwood-brown) ---
  const [splC, spl] = makeCanvas(16, 16);
  const spBark = ['#3b2611', '#32200e', '#452d15', '#291a0b', '#4d3318'];
  const rSpl = mulberry32(206);
  for (let x = 0; x < 16; x++) {
    const cb2 = spBark[x % spBark.length];
    for (let y = 0; y < 16; y++) {
      spl.fillStyle = rSpl() > 0.35 ? cb2 : spBark[Math.floor(rSpl() * spBark.length)];
      spl.fillRect(x, y, 1, 1);
    }
  }
  const spruceLogSide = track(toPixelTexture(splC));

  const [oltC, olt] = makeCanvas(16, 16);
  olt.fillStyle = '#5c4628'; olt.fillRect(0, 0, 16, 16);
  olt.fillStyle = '#b4905a'; olt.fillRect(1, 1, 14, 14);
  olt.fillStyle = '#977445'; olt.fillRect(3, 3, 10, 10);
  olt.fillStyle = '#c09b63'; olt.fillRect(4, 4, 8, 8);
  olt.fillStyle = '#8a683c'; olt.fillRect(6, 6, 4, 4);
  olt.fillStyle = '#b18c56'; olt.fillRect(7, 7, 2, 2);
  const oakLogTop = track(toPixelTexture(oltC));

  // --- Birch log side ---
  const [blC, bl] = makeCanvas(16, 16);
  fillNoise(bl, 16, 16, ['#e5e2da', '#efece4', '#d8d4cb', '#e0ddd5'], 112);
  bl.fillStyle = '#363430';
  bl.fillRect(2, 3, 4, 1); bl.fillRect(9, 2, 3, 1);
  bl.fillRect(5, 7, 5, 1); bl.fillRect(1, 11, 4, 1);
  bl.fillRect(10, 10, 4, 1); bl.fillRect(6, 14, 3, 1);
  bl.fillStyle = '#858077';
  bl.fillRect(3, 4, 2, 1); bl.fillRect(11, 11, 2, 1);
  const birchLogSide = track(toPixelTexture(blC));

  // --- Oak leaves (authentic Fancy-Graphics alpha-cutout leaf clusters!) ---
  const [olfC, olf] = makeCanvas(16, 16);
  olf.clearRect(0, 0, 16, 16);
  const rLf = mulberry32(113);
  const leafPal = ['#559e34', '#498b2b', '#63b03e', '#3e7823', '#6fc048', '#4f942f'];
  // Crisp Minecraft oak-leaf pattern with dappled transparent holes
  const leafMask = [
    '##.###.###.##.##',
    '#####.#####.####',
    '.###.#####.###.#',
    '####.###.#######',
    '###.#####.###.##',
    '##.#######.#####',
    '#####.#.#####.##',
    '####.###.####.##',
    '##.#####.#######',
    '#.#####.###.####',
    '######.###.#####',
    '####.#####.####.',
    '###.#######.###.',
    '##.####.#.######',
    '#####.###.######',
    '###.#####.###.##',
  ];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (leafMask[y][x] === '#') {
        olf.fillStyle = leafPal[Math.floor(rLf() * leafPal.length)];
        olf.fillRect(x, y, 1, 1);
      }
    }
  }
  const oakLeaves = track(toPixelTexture(olfC));

  // --- Spruce leaves (authentic blue-pine Fancy alpha-cutout) ---
  const [slC, sl] = makeCanvas(16, 16);
  sl.clearRect(0, 0, 16, 16);
  const rSl = mulberry32(115);
  const spLeafPal = ['#3b6b4c', '#315b40', '#457a57', '#294d36', '#4d8761'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (leafMask[(y + 3) % 16][(x + 5) % 16] === '#' || rSl() > 0.72) {
        sl.fillStyle = spLeafPal[Math.floor(rSl() * spLeafPal.length)];
        sl.fillRect(x, y, 1, 1);
      }
    }
  }
  const spruceLeaves = track(toPixelTexture(slC));

  // --- Oak planks ---
  const [opC, op] = makeCanvas(16, 16);
  const plankPal = ['#b8945f', '#ad8854', '#c29d68', '#a07d4a'];
  const rOp = mulberry32(116);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      op.fillStyle = y % 4 === 0 ? '#6e522c' : plankPal[Math.floor(rOp() * plankPal.length)];
      op.fillRect(x, y, 1, 1);
    }
  }
  op.fillStyle = '#6e522c';
  op.fillRect(7, 0, 1, 4); op.fillRect(13, 4, 1, 4);
  op.fillRect(4, 8, 1, 4); op.fillRect(10, 12, 1, 4);
  const oakPlanks = track(toPixelTexture(opC));

  // --- Deepslate Emerald ore + emissive (chunky iconic Minecraft crystal gems!) ---
  const [eoC, eo] = makeCanvas(16, 16);
  const [eoeC, eoe] = makeCanvas(16, 16);
  eo.drawImage(dsC, 0, 0);
  eoe.fillStyle = '#000000'; eoe.fillRect(0, 0, 16, 16);
  const drawGem = (ctx: CanvasRenderingContext2D, eCtx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, dark: string, mid: string, bright: string) => {
    ctx.fillStyle = dark; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = mid; ctx.fillRect(x + 1, y + 1, Math.max(1, w - 1), Math.max(1, h - 1));
    ctx.fillStyle = bright; ctx.fillRect(x + 1, y + 1, 1, 1);
    eCtx.fillStyle = dark; eCtx.fillRect(x, y, w, h);
    eCtx.fillStyle = mid; eCtx.fillRect(x + 1, y + 1, Math.max(1, w - 1), Math.max(1, h - 1));
    eCtx.fillStyle = bright; eCtx.fillRect(x + 1, y + 1, 1, 1);
  };
  drawGem(eo, eoe, 3, 2, 3, 3, '#007a3d', '#17dd62', '#a8ffcb');
  drawGem(eo, eoe, 10, 3, 3, 3, '#007a3d', '#17dd62', '#a8ffcb');
  drawGem(eo, eoe, 6, 7, 3, 4, '#007a3d', '#17dd62', '#a8ffcb');
  drawGem(eo, eoe, 2, 11, 2, 3, '#007a3d', '#17dd62', '#a8ffcb');
  drawGem(eo, eoe, 11, 10, 3, 3, '#007a3d', '#17dd62', '#a8ffcb');
  const emeraldOre = track(toPixelTexture(eoC));
  const emeraldOreEmissive = track(toPixelTexture(eoeC));

  // --- Emerald block + emissive (authentic Jappa faceted concentric square emerald block!) ---
  const [ebC, eb] = makeCanvas(16, 16);
  const [ebeC, ebe] = makeCanvas(16, 16);
  eb.fillStyle = '#067d3d'; eb.fillRect(0, 0, 16, 16);
  eb.fillStyle = '#17dd62'; eb.fillRect(1, 1, 14, 14);
  eb.fillStyle = '#0ca34d'; eb.fillRect(3, 3, 10, 10);
  eb.fillStyle = '#41f384'; eb.fillRect(4, 4, 8, 8);
  eb.fillStyle = '#17dd62'; eb.fillRect(6, 6, 4, 4);
  eb.fillStyle = '#b9ffd0';
  eb.fillRect(1, 1, 13, 1); eb.fillRect(1, 1, 1, 13);
  eb.fillRect(4, 4, 7, 1); eb.fillRect(4, 4, 1, 7);
  eb.fillStyle = '#ffffff'; eb.fillRect(5, 5, 2, 2);

  ebe.fillStyle = '#04381c'; ebe.fillRect(0, 0, 16, 16);
  ebe.fillStyle = '#0c8f43'; ebe.fillRect(2, 2, 12, 12);
  ebe.fillStyle = '#2cf27c'; ebe.fillRect(4, 4, 8, 8);
  ebe.fillStyle = '#b9ffd0'; ebe.fillRect(5, 5, 2, 2);
  const emeraldBlock = track(toPixelTexture(ebC));
  const emeraldBlockEmissive = track(toPixelTexture(ebeC));

  // --- Deepslate Diamond ore + emissive ---
  const [doC, doCtx] = makeCanvas(16, 16);
  const [doeC, doe] = makeCanvas(16, 16);
  doCtx.drawImage(dsC, 0, 0);
  doe.fillStyle = '#000'; doe.fillRect(0, 0, 16, 16);
  drawGem(doCtx, doe, 2, 3, 3, 2, '#137c8c', '#4aedd9', '#d5ffff');
  drawGem(doCtx, doe, 9, 2, 3, 3, '#137c8c', '#4aedd9', '#d5ffff');
  drawGem(doCtx, doe, 6, 9, 3, 3, '#137c8c', '#4aedd9', '#d5ffff');
  drawGem(doCtx, doe, 11, 11, 2, 2, '#137c8c', '#4aedd9', '#d5ffff');
  const diamondOre = track(toPixelTexture(doC));
  const diamondOreEmissive = track(toPixelTexture(doeC));

  // --- Gold block ---
  const [gbC, gb] = makeCanvas(16, 16);
  gb.fillStyle = '#c47c10'; gb.fillRect(0, 0, 16, 16);
  gb.fillStyle = '#f9c724'; gb.fillRect(1, 1, 14, 14);
  gb.fillStyle = '#e09d15'; gb.fillRect(3, 3, 10, 10);
  gb.fillStyle = '#fad64a'; gb.fillRect(4, 4, 8, 8);
  gb.fillStyle = '#fff5b8'; gb.fillRect(1, 1, 13, 1); gb.fillRect(1, 1, 1, 13);
  gb.fillRect(4, 4, 6, 1); gb.fillRect(4, 4, 1, 6);
  const goldBlock = track(toPixelTexture(gbC));

  // --- Crafting table top & side ---
  const [ctC, ct] = makeCanvas(16, 16);
  ct.fillStyle = '#633e1c'; ct.fillRect(0, 0, 16, 16);
  ct.fillStyle = '#966130'; ct.fillRect(1, 1, 14, 14);
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const px = 2 + gx * 4;
      const py = 2 + gy * 4;
      ct.fillStyle = '#c89558'; ct.fillRect(px, py, 3, 3);
      ct.fillStyle = '#b48145'; ct.fillRect(px + 2, py + 2, 1, 1);
      ct.fillStyle = '#d9a96d'; ct.fillRect(px, py, 2, 1);
    }
  }
  ct.fillStyle = '#40260f';
  ct.fillRect(5, 2, 1, 11); ct.fillRect(9, 2, 1, 11);
  ct.fillRect(2, 5, 11, 1); ct.fillRect(2, 9, 11, 1);
  const craftingTop = track(toPixelTexture(ctC, true, THREE.ClampToEdgeWrapping));

  const [csC, cs] = makeCanvas(16, 16);
  cs.drawImage(opC, 0, 0);
  cs.fillStyle = '#633e1c';
  cs.fillRect(0, 0, 16, 2); cs.fillRect(0, 0, 2, 16); cs.fillRect(14, 0, 2, 16);
  cs.fillStyle = '#7c5027'; cs.fillRect(0, 1, 16, 1);
  cs.fillStyle = '#4a2e14'; cs.fillRect(4, 5, 2, 2);
  cs.fillStyle = '#cbd5e1'; cs.fillRect(4, 7, 2, 6);
  cs.fillStyle = '#94a3b8'; cs.fillRect(5, 8, 1, 4);
  cs.fillStyle = '#e2e8f0'; cs.fillRect(9, 5, 4, 2);
  cs.fillStyle = '#94a3b8'; cs.fillRect(10, 6, 3, 1);
  cs.fillStyle = '#5c3a1a'; cs.fillRect(10, 7, 1, 6);
  const craftingSide = track(toPixelTexture(csC, true, THREE.ClampToEdgeWrapping));

  // --- Furnace front, emissive & top ---
  const [ffC, ff] = makeCanvas(16, 16);
  const [ffeC, ffe] = makeCanvas(16, 16);
  ff.drawImage(stC, 0, 0);
  ff.fillStyle = '#454545';
  ff.fillRect(0, 0, 16, 1); ff.fillRect(0, 15, 16, 1); ff.fillRect(0, 0, 1, 16); ff.fillRect(15, 0, 1, 16);
  ff.fillStyle = '#18181b'; ff.fillRect(3, 2, 10, 4);
  ff.fillStyle = '#1a120e'; ff.fillRect(3, 9, 10, 5);
  ff.fillStyle = '#dc2626'; ff.fillRect(4, 10, 8, 4);
  ff.fillStyle = '#f97316'; ff.fillRect(4, 11, 8, 3);
  ff.fillStyle = '#fde047'; ff.fillRect(5, 12, 6, 2);
  ff.fillStyle = '#ffffff'; ff.fillRect(6, 13, 4, 1);

  ffe.fillStyle = '#000'; ffe.fillRect(0, 0, 16, 16);
  ffe.fillStyle = '#b91c1c'; ffe.fillRect(3, 10, 10, 4);
  ffe.fillStyle = '#fb923c'; ffe.fillRect(4, 11, 8, 3);
  ffe.fillStyle = '#fef08a'; ffe.fillRect(5, 12, 6, 2);
  const furnaceFront = track(toPixelTexture(ffC, true, THREE.ClampToEdgeWrapping));
  const furnaceFrontEmissive = track(toPixelTexture(ffeC, true, THREE.ClampToEdgeWrapping));

  const [ftC, ft] = makeCanvas(16, 16);
  ft.drawImage(stC, 0, 0);
  ft.fillStyle = '#4a4a4a';
  ft.fillRect(0, 0, 16, 1); ft.fillRect(0, 15, 16, 1); ft.fillRect(0, 0, 1, 16); ft.fillRect(15, 0, 1, 16);
  ft.fillRect(2, 2, 12, 1); ft.fillRect(2, 13, 12, 1); ft.fillRect(2, 2, 1, 12); ft.fillRect(13, 2, 1, 12);
  const furnaceTop = track(toPixelTexture(ftC, true, THREE.ClampToEdgeWrapping));

  // --- Bookshelf (iconic colorful Minecraft leather books!) ---
  const [bsC, bs] = makeCanvas(16, 16);
  bs.drawImage(opC, 0, 0);
  bs.fillStyle = '#2d1c0e';
  bs.fillRect(0, 1, 16, 6);
  bs.fillRect(0, 9, 16, 6);
  const bookCols = ['#b91c1c', '#1d4ed8', '#15803d', '#92400e', '#a16207', '#7e22ce', '#dc2626', '#0e7490'];
  const rBk = mulberry32(209);
  for (const shelfY of [1, 9]) {
    let bx = 0;
    while (bx < 16) {
      const bw = bx + 2 <= 16 ? (rBk() > 0.35 ? 2 : 1) : 1;
      const bh = 4 + (rBk() > 0.4 ? 2 : 1);
      const col = bookCols[Math.floor(rBk() * bookCols.length)];
      bs.fillStyle = col;
      bs.fillRect(bx, shelfY + (6 - bh), bw, bh);
      bs.fillStyle = '#fef3c7';
      bs.fillRect(bx, shelfY + (6 - bh) + 1, bw, 1);
      bx += bw + (rBk() > 0.78 ? 1 : 0);
    }
  }
  const bookshelf = track(toPixelTexture(bsC, true, THREE.ClampToEdgeWrapping));

  // --- Chest (front, side, top) ---
  const [chS, chSCtx] = makeCanvas(16, 16);
  chSCtx.fillStyle = '#3d250d'; chSCtx.fillRect(0, 0, 16, 16);
  chSCtx.fillStyle = '#a47227'; chSCtx.fillRect(1, 1, 14, 14);
  chSCtx.fillStyle = '#b98532'; chSCtx.fillRect(2, 2, 12, 12);
  chSCtx.fillStyle = '#3d250d'; chSCtx.fillRect(0, 5, 16, 1);
  chSCtx.fillStyle = '#8b5e1d';
  chSCtx.fillRect(2, 8, 12, 1); chSCtx.fillRect(2, 11, 12, 1);
  const chestSide = track(toPixelTexture(chS, true, THREE.ClampToEdgeWrapping));

  const [chF, chFCtx] = makeCanvas(16, 16);
  chFCtx.drawImage(chS, 0, 0);
  chFCtx.fillStyle = '#e2e8f0'; chFCtx.fillRect(7, 4, 2, 4);
  chFCtx.fillStyle = '#94a3b8'; chFCtx.fillRect(7, 7, 2, 1);
  chFCtx.fillStyle = '#334155'; chFCtx.fillRect(6, 4, 1, 4); chFCtx.fillRect(9, 4, 1, 4);
  const chestFront = track(toPixelTexture(chF, true, THREE.ClampToEdgeWrapping));

  const [chT, chTCtx] = makeCanvas(16, 16);
  chTCtx.fillStyle = '#3d250d'; chTCtx.fillRect(0, 0, 16, 16);
  chTCtx.fillStyle = '#b98532'; chTCtx.fillRect(1, 1, 14, 14);
  chTCtx.fillStyle = '#9b6b22'; chTCtx.fillRect(2, 2, 12, 12);
  const chestTop = track(toPixelTexture(chT, true, THREE.ClampToEdgeWrapping));

  // --- Lantern & Soul Lantern ---
  const makeLantern = (outer: string, mid: string, core: string) => {
    const [c, ctx] = makeCanvas(16, 16);
    const [ec, ectx] = makeCanvas(16, 16);
    ctx.fillStyle = '#2c313c'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = outer; ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = mid; ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = core; ctx.fillRect(6, 5, 4, 5);
    ctx.fillStyle = '#363c4a'; ctx.fillRect(7, 3, 2, 10);

    ectx.fillStyle = '#000'; ectx.fillRect(0, 0, 16, 16);
    ectx.fillStyle = outer; ectx.fillRect(3, 3, 10, 10);
    ectx.fillStyle = mid; ectx.fillRect(4, 4, 8, 8);
    ectx.fillStyle = '#000'; ectx.fillRect(7, 3, 2, 10);
    return [
      track(toPixelTexture(c, true, THREE.ClampToEdgeWrapping)),
      track(toPixelTexture(ec, true, THREE.ClampToEdgeWrapping)),
    ] as const;
  };
  const [lanternSide, lanternEmissive] = makeLantern('#f59e0b', '#fde68a', '#ffffff');
  const [soulLanternSide, soulLanternEmissive] = makeLantern('#06b6d4', '#67e8f9', '#ecfeff');

  // --- Minecraft Torch texture (stick + flame tip) ---
  const [trC, tr] = makeCanvas(8, 16);
  tr.fillStyle = '#6d4c27'; tr.fillRect(0, 5, 8, 11);
  tr.fillStyle = '#876033'; tr.fillRect(1, 5, 4, 11);
  tr.fillStyle = '#291c0e'; tr.fillRect(0, 4, 8, 2);
  tr.fillStyle = '#ea580c'; tr.fillRect(0, 0, 8, 4);
  tr.fillStyle = '#facc15'; tr.fillRect(1, 0, 6, 3);
  tr.fillStyle = '#fef9c3'; tr.fillRect(2, 0, 4, 2);
  const torch = track(toPixelTexture(trC, true, THREE.ClampToEdgeWrapping));

  // --- Obsidian, Crying Obsidian, Blackstone Bricks, Gilded Blackstone, Netherrack, Nether Portal ---
  const [obC, ob] = makeCanvas(16, 16);
  fillNoise(ob, 16, 16, ['#141021', '#1e1633', '#0f0b18', '#2a1e47', '#0b0812', '#191229'], 117);
  const obsidian = track(toPixelTexture(obC));

  const [coC, co] = makeCanvas(16, 16);
  const [coeC, coe] = makeCanvas(16, 16);
  co.drawImage(obC, 0, 0);
  coe.fillStyle = '#000'; coe.fillRect(0, 0, 16, 16);
  const tears: [number, number, number, number][] = [
    [2, 1, 2, 4], [7, 4, 3, 2], [12, 2, 2, 5], [4, 9, 2, 4], [10, 10, 3, 3],
  ];
  for (const [x, y, w, h] of tears) {
    co.fillStyle = '#7e22ce'; co.fillRect(x, y, w, h);
    co.fillStyle = '#d8b4fe'; co.fillRect(x, y, 1, Math.max(1, h - 2));
    coe.fillStyle = '#9333ea'; coe.fillRect(x, y, w, h);
    coe.fillStyle = '#e9d5ff'; coe.fillRect(x, y, 1, Math.max(1, h - 1));
  }
  const cryingObsidian = track(toPixelTexture(coC));
  const cryingObsidianEmissive = track(toPixelTexture(coeC));

  const [bbC, bb] = makeCanvas(16, 16);
  fillNoise(bb, 16, 16, ['#3d3742', '#332e38', '#47404d', '#2b2730', '#4f4857'], 211);
  bb.fillStyle = '#120f14';
  bb.fillRect(0, 0, 16, 1); bb.fillRect(0, 7, 16, 2); bb.fillRect(0, 15, 16, 1);
  bb.fillRect(7, 0, 2, 8); bb.fillRect(0, 8, 1, 8); bb.fillRect(15, 8, 1, 8);
  bb.fillStyle = '#47404a';
  bb.fillRect(1, 1, 5, 1); bb.fillRect(10, 1, 5, 1); bb.fillRect(2, 9, 12, 1);
  const blackstoneBricks = track(toPixelTexture(bbC));

  const [gbbC, gbb] = makeCanvas(16, 16);
  gbb.drawImage(bbC, 0, 0);
  gbb.fillStyle = '#d97706'; gbb.fillRect(3, 3, 3, 2); gbb.fillRect(11, 11, 3, 2); gbb.fillRect(6, 10, 2, 2);
  gbb.fillStyle = '#facc15'; gbb.fillRect(3, 3, 2, 1); gbb.fillRect(11, 11, 2, 1);
  const gildedBlackstone = track(toPixelTexture(gbbC));

  const [nrC, nr] = makeCanvas(16, 16);
  fillNoise(nr, 16, 16, ['#612626', '#542020', '#6e2d2d', '#471a1a', '#7a3333'], 212);
  const netherrack = track(toPixelTexture(nrC));

  const [npC, np] = makeCanvas(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      const w1 = Math.sin(dx * 0.42 + Math.cos(dy * 0.42) * 1.15);
      const w2 = Math.cos(dy * 0.48 - dx * 0.32);
      const v = (w1 + w2) * 0.25 + 0.5;
      np.fillStyle =
        v > 0.78 ? '#d8b4fe' : v > 0.58 ? '#c084fc' : v > 0.38 ? '#a855f7' : v > 0.2 ? '#9333ea' : '#7e22ce';
      np.fillRect(x, y, 1, 1);
    }
  }
  const netherPortal = track(toPixelTexture(npC));

  // --- Water & Lava ---
  const [waC, wa] = makeCanvas(16, 16);
  fillNoise(wa, 16, 16, ['#228fc0', '#299ed0', '#1c7ea9', '#32addd', '#2088b6'], 118);
  wa.fillStyle = '#9be8ff';
  wa.fillRect(2, 3, 4, 1); wa.fillRect(9, 8, 5, 1); wa.fillRect(3, 13, 3, 1);
  wa.fillStyle = '#5cc7eb';
  wa.fillRect(1, 7, 3, 1); wa.fillRect(11, 2, 4, 1); wa.fillRect(7, 14, 4, 1);
  const water = track(toPixelTexture(waC));

  const [laC, la] = makeCanvas(16, 16);
  fillNoise(la, 16, 16, ['#d93814', '#ea580c', '#f97316', '#facc15', '#b8250b', '#fb923c'], 119);
  la.fillStyle = '#fef08a';
  la.fillRect(3, 4, 3, 2); la.fillRect(10, 9, 4, 2); la.fillRect(5, 13, 3, 1);
  la.fillStyle = '#7c1708';
  la.fillRect(0, 1, 3, 2); la.fillRect(12, 3, 3, 2); la.fillRect(8, 12, 2, 2);
  const lava = track(toPixelTexture(laC));

  // --- Alpha-cutout Vine, Glow Berries, Dripstone ---
  const [vnC, vn] = makeCanvas(16, 16);
  vn.clearRect(0, 0, 16, 16);
  const rVn = mulberry32(120);
  for (let x = 1; x < 15; x++) {
    if (x % 3 === 0) continue;
    const len = 5 + Math.floor(rVn() * 11);
    for (let y = 0; y < len; y++) {
      if (rVn() > 0.25) {
        vn.fillStyle = rVn() > 0.5 ? '#3b8c3e' : '#53ad54';
        vn.fillRect(x, y, 1, 1);
      }
    }
  }
  const vine = track(toPixelTexture(vnC, true, THREE.ClampToEdgeWrapping));

  const [gbvC, gbv] = makeCanvas(16, 16);
  const [gbveC, gbve] = makeCanvas(16, 16);
  gbv.clearRect(0, 0, 16, 16);
  gbve.fillStyle = '#000'; gbve.fillRect(0, 0, 16, 16);
  gbv.fillStyle = '#3b7d38';
  gbv.fillRect(7, 0, 2, 13);
  gbv.fillStyle = '#53a34e';
  gbv.fillRect(5, 3, 2, 2); gbv.fillRect(9, 6, 2, 2); gbv.fillRect(6, 9, 1, 2);
  // Warm golden-amber Minecraft glow berries!
  const drawBerry = (bx: number, by: number) => {
    gbv.fillStyle = '#f59e0b'; gbv.fillRect(bx, by, 3, 3);
    gbv.fillStyle = '#fef08a'; gbv.fillRect(bx + 1, by, 1, 2);
    gbve.fillStyle = '#f59e0b'; gbve.fillRect(bx, by, 3, 3);
    gbve.fillStyle = '#fef9c3'; gbve.fillRect(bx + 1, by, 1, 2);
  };
  drawBerry(4, 5); drawBerry(9, 2); drawBerry(6, 11);
  const glowBerries = track(toPixelTexture(gbvC, true, THREE.ClampToEdgeWrapping));
  const glowBerriesEmissive = track(toPixelTexture(gbveC, true, THREE.ClampToEdgeWrapping));

  const [drC, dr] = makeCanvas(16, 16);
  dr.clearRect(0, 0, 16, 16);
  for (let y = 0; y < 15; y++) {
    const half = Math.max(0, Math.floor((1 - y / 15) * 4));
    for (let x = 8 - half; x <= 7 + half; x++) {
      dr.fillStyle = x < 8 ? '#876d5f' : '#6e574b';
      dr.fillRect(x, y, 1, 1);
    }
  }
  const dripstone = track(toPixelTexture(drC, true, THREE.ClampToEdgeWrapping));

  // --- Authentic 16x16 X-Crossed Minecraft Flora ---
  const [sgC, sg] = makeCanvas(16, 16);
  sg.clearRect(0, 0, 16, 16);
  const blades: [number, number, string][] = [
    [2, 7, '#4f9138'], [3, 10, '#6bb34e'], [4, 6, '#5ca342'],
    [6, 11, '#79c259'], [7, 8, '#52963a'], [8, 12, '#86cf65'],
    [9, 9, '#62ab46'], [11, 10, '#72ba53'], [12, 7, '#4a8a34'], [13, 8, '#65ad49'],
  ];
  for (const [bx, bh, col] of blades) {
    sg.fillStyle = col;
    for (let i = 0; i < bh; i++) {
      const bend = i > bh - 3 ? (bx < 8 ? -1 : 1) : 0;
      sg.fillRect(Math.max(0, Math.min(15, bx + bend)), 15 - i, 1, 1);
    }
  }
  const shortGrass = track(toPixelTexture(sgC, true, THREE.ClampToEdgeWrapping));

  const [ppC, pp] = makeCanvas(16, 16);
  pp.clearRect(0, 0, 16, 16);
  pp.fillStyle = '#3b7d2c'; pp.fillRect(7, 10, 2, 6);
  pp.fillStyle = '#4e9c3c'; pp.fillRect(5, 13, 2, 2); pp.fillRect(9, 12, 2, 2);
  pp.fillStyle = '#dc2626'; pp.fillRect(5, 5, 6, 5);
  pp.fillStyle = '#ef4444'; pp.fillRect(6, 4, 4, 5);
  pp.fillStyle = '#991b1b'; pp.fillRect(7, 7, 2, 2);
  pp.fillStyle = '#1f2937'; pp.fillRect(7, 7, 1, 1);
  const poppy = track(toPixelTexture(ppC, true, THREE.ClampToEdgeWrapping));

  const [dnC, dn] = makeCanvas(16, 16);
  dn.clearRect(0, 0, 16, 16);
  dn.fillStyle = '#3b7d2c'; dn.fillRect(7, 11, 2, 5);
  dn.fillStyle = '#4e9c3c'; dn.fillRect(6, 13, 1, 2); dn.fillRect(9, 13, 1, 2);
  dn.fillStyle = '#eab308'; dn.fillRect(5, 7, 6, 4);
  dn.fillStyle = '#facc15'; dn.fillRect(6, 6, 4, 4);
  dn.fillStyle = '#fef08a'; dn.fillRect(7, 7, 2, 1);
  const dandelion = track(toPixelTexture(dnC, true, THREE.ClampToEdgeWrapping));

  const [boC, bo] = makeCanvas(16, 16);
  bo.clearRect(0, 0, 16, 16);
  bo.fillStyle = '#2f6e44'; bo.fillRect(7, 9, 2, 7);
  bo.fillStyle = '#3b82f6'; bo.fillRect(5, 5, 6, 4); bo.fillRect(6, 3, 4, 2);
  bo.fillStyle = '#38bdf8'; bo.fillRect(6, 4, 4, 3); bo.fillRect(4, 6, 2, 2); bo.fillRect(10, 6, 2, 2);
  bo.fillStyle = '#e0f2fe'; bo.fillRect(7, 5, 2, 1);
  const blueOrchid = track(toPixelTexture(boC, true, THREE.ClampToEdgeWrapping));

  const [scC, sc] = makeCanvas(16, 16);
  sc.clearRect(0, 0, 16, 16);
  for (const sx of [2, 6, 10, 13]) {
    sc.fillStyle = sx % 4 === 2 ? '#82b956' : '#6ea344';
    sc.fillRect(sx, 0, 2, 16);
    sc.fillStyle = '#a4d973';
    sc.fillRect(sx, 4, 2, 1); sc.fillRect(sx, 11, 2, 1);
    sc.fillStyle = '#538230';
    sc.fillRect(sx + 1, 5, 1, 1); sc.fillRect(sx + 1, 12, 1, 1);
  }
  const sugarCane = track(toPixelTexture(scC, true, THREE.ClampToEdgeWrapping));

  const [lpC, lp] = makeCanvas(16, 16);
  lp.clearRect(0, 0, 16, 16);
  lp.fillStyle = '#246630'; lp.fillRect(2, 2, 12, 12);
  lp.fillStyle = '#358541'; lp.fillRect(3, 3, 10, 10);
  lp.fillStyle = '#479e52'; lp.fillRect(4, 4, 4, 4);
  lp.clearRect(2, 2, 2, 2); lp.clearRect(12, 2, 2, 2); lp.clearRect(2, 12, 2, 2); lp.clearRect(12, 12, 2, 2);
  lp.clearRect(8, 2, 2, 6); // iconic lily pad notch
  const lilyPad = track(toPixelTexture(lpC, true, THREE.ClampToEdgeWrapping));

  // --- 4 Animated Minecraft Pixel Fire Frames ---
  const fireFrames: THREE.CanvasTexture[] = [];
  for (let fi = 0; fi < 4; fi++) {
    const [fc, fctx] = makeCanvas(16, 16);
    fctx.clearRect(0, 0, 16, 16);
    const rf = mulberry32(800 + fi * 31);
    for (let x = 1; x < 15; x++) {
      const edge = 1 - Math.abs((x - 7.5) / 7.5);
      const h = Math.round((5 + edge * 8) + Math.sin(x * 1.3 + fi * 1.7) * 2.5);
      for (let y = 15; y >= Math.max(0, 15 - h); y--) {
        const ny = (15 - y) / Math.max(1, h);
        if (ny > 0.78 && rf() < 0.35) continue;
        fctx.fillStyle =
          ny < 0.28 ? '#fef9c3' : ny < 0.52 ? '#facc15' : ny < 0.78 ? '#f97316' : '#dc2626';
        fctx.fillRect(x, y, 1, 1);
      }
    }
    fireFrames.push(track(toPixelTexture(fc, true, THREE.ClampToEdgeWrapping)));
  }

  // --- Diamond armor plate, bump, roughness (sleek luminous Jappa 1.20+ diamond + crisp sheen!) ---
  const [daC, da] = makeCanvas(16, 16);
  fillNoise(da, 16, 16, ['#41ebd2', '#35dec5', '#52f2da', '#2cccb4', '#63f7e1'], 121);
  // Soft vertical metallic highlight sheen
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if ((x + y) >= 4 && (x + y) <= 7) {
        da.fillStyle = 'rgba(210, 255, 248, 0.28)';
        da.fillRect(x, y, 1, 1);
      }
    }
  }
  da.fillStyle = '#cffff7';
  da.fillRect(0, 0, 16, 1); da.fillRect(0, 0, 1, 16);
  da.fillStyle = '#187c82';
  da.fillRect(0, 15, 16, 1); da.fillRect(15, 0, 1, 16);
  const diamondArmorPlate = track(toPixelTexture(daC, true, THREE.ClampToEdgeWrapping));

  const [dabC, dab] = makeCanvas(16, 16);
  fillNoise(dab, 16, 16, ['#7e7e7e', '#868686', '#8e8e8e', '#747474'], 121);
  dab.fillStyle = '#c8c8c8'; dab.fillRect(0, 0, 16, 1); dab.fillRect(0, 0, 1, 16);
  dab.fillStyle = '#404040'; dab.fillRect(0, 15, 16, 1); dab.fillRect(15, 0, 1, 16);
  const diamondArmorBump = track(toPixelTexture(dabC, false));

  const [darC, dar] = makeCanvas(16, 16);
  fillNoise(dar, 16, 16, ['#505050', '#5a5a5a', '#484848', '#626262'], 122);
  dar.fillStyle = '#383838'; dar.fillRect(1, 1, 14, 2);
  const diamondArmorRough = track(toPixelTexture(darC, false));

  // --- Diamond helmet front (wide open Mine-imator visor revealing 3D bangs & sapphire eyes!) ---
  const [dhC, dh] = makeCanvas(16, 16);
  dh.clearRect(0, 0, 16, 16);
  dh.drawImage(daC, 0, 0);
  dh.clearRect(2, 5, 12, 11);
  // Crisp slim nose-bridge + delicate gold jewel dot (no thick dark slab!)
  dh.fillStyle = '#35dec5'; dh.fillRect(7, 5, 2, 2);
  dh.fillStyle = '#b8fff3'; dh.fillRect(7, 5, 2, 1);
  dh.fillStyle = '#1c8c91';
  dh.fillRect(2, 5, 5, 1); dh.fillRect(9, 5, 5, 1);
  dh.fillRect(1, 5, 1, 7); dh.fillRect(14, 5, 1, 7);
  dh.fillStyle = '#fde047'; dh.fillRect(7, 2, 2, 2);
  const diamondHelmetFront = track(toPixelTexture(dhC, true, THREE.ClampToEdgeWrapping));

  // --- Diamond chestplate front (sleek Jappa specular facets + subtle golden crest!) ---
  const [dcC, dc] = makeCanvas(16, 16);
  dc.drawImage(daC, 0, 0);
  dc.clearRect(5, 0, 6, 2);
  dc.fillStyle = '#1a7f85'; dc.fillRect(4, 0, 1, 2); dc.fillRect(11, 0, 1, 2); dc.fillRect(5, 2, 6, 1);
  // Crisp upper chestplate pectoral highlight
  dc.fillStyle = '#c4fff6'; dc.fillRect(2, 3, 4, 2); dc.fillRect(10, 3, 4, 2);
  dc.fillStyle = '#8efae9'; dc.fillRect(2, 5, 12, 2);
  dc.fillStyle = '#209499'; dc.fillRect(4, 8, 8, 1); dc.fillRect(6, 9, 4, 1);
  // Subtle golden Silence/Coast armor-trim diamond emblem on sternum & buckle
  dc.fillStyle = '#facc15';
  dc.fillRect(7, 4, 2, 3); dc.fillRect(6, 5, 4, 1);
  dc.fillRect(6, 13, 4, 2);
  dc.fillStyle = '#fef08a';
  dc.fillRect(7, 5, 2, 1); dc.fillRect(7, 13, 2, 1);
  const diamondChestFront = track(toPixelTexture(dcC, true, THREE.ClampToEdgeWrapping));

  // --- Creeper body & face ---
  const creepPal = ['#42b835', '#34a329', '#56cc47', '#2b8a22', '#6ee05e', '#3cb030', '#7ee86f'];
  const [crC, cr] = makeCanvas(16, 16);
  fillNoise(cr, 16, 16, creepPal, 130);
  const creeperBody = track(toPixelTexture(crC));

  const [crfC, crf] = makeCanvas(16, 16);
  crf.drawImage(crC, 0, 0);
  crf.fillStyle = '#090f08';
  crf.fillRect(2, 4, 4, 4); crf.fillRect(10, 4, 4, 4);
  crf.fillRect(6, 8, 4, 4); crf.fillRect(4, 10, 8, 4);
  crf.fillRect(4, 12, 2, 4); crf.fillRect(10, 12, 2, 4);
  const creeperFace = track(toPixelTexture(crfC, true, THREE.ClampToEdgeWrapping));

  // --- Zombie ---
  const [zsC, zs] = makeCanvas(16, 16);
  fillNoise(zs, 16, 16, ['#4e7d47', '#426b3c', '#5b8f53', '#395e34', '#63995b'], 135);
  const zombieSkin = track(toPixelTexture(zsC));

  const [zfC, zf] = makeCanvas(16, 16);
  zf.drawImage(zsC, 0, 0);
  zf.fillStyle = '#2d4d29'; zf.fillRect(0, 0, 16, 4);
  zf.fillStyle = '#10170f'; zf.fillRect(2, 7, 4, 2); zf.fillRect(10, 7, 4, 2);
  zf.fillStyle = '#32522d'; zf.fillRect(6, 10, 4, 2);
  zf.fillStyle = '#233b20'; zf.fillRect(5, 13, 6, 1);
  const zombieFace = track(toPixelTexture(zfC, true, THREE.ClampToEdgeWrapping));

  const [zshC, zsh] = makeCanvas(16, 16);
  fillNoise(zsh, 16, 16, ['#009494', '#007f7f', '#00a8a8', '#006b6b'], 136);
  const zombieShirt = track(toPixelTexture(zshC));

  // --- Sheep ---
  const [swC, sw] = makeCanvas(16, 16);
  fillNoise(sw, 16, 16, ['#f2f0eb', '#e8e5de', '#faf8f5', '#dedad2'], 220);
  const sheepWool = track(toPixelTexture(swC));

  const [sfC, sf] = makeCanvas(16, 16);
  sf.fillStyle = '#e6c8b0'; sf.fillRect(0, 0, 16, 16);
  sf.fillStyle = '#f2f0eb'; sf.fillRect(0, 0, 16, 4); sf.fillRect(0, 4, 2, 12); sf.fillRect(14, 4, 2, 12);
  sf.fillStyle = '#ffffff'; sf.fillRect(2, 6, 4, 2); sf.fillRect(10, 6, 4, 2);
  sf.fillStyle = '#1f2937'; sf.fillRect(2, 6, 2, 2); sf.fillRect(12, 6, 2, 2);
  sf.fillStyle = '#f4a8b0'; sf.fillRect(5, 10, 6, 4);
  const sheepFace = track(toPixelTexture(sfC, true, THREE.ClampToEdgeWrapping));

  // --- Block crack stages (0..3) ---
  const cracks: THREE.CanvasTexture[] = [];
  for (let stage = 0; stage < 4; stage++) {
    const [ckC, ck] = makeCanvas(16, 16);
    ck.clearRect(0, 0, 16, 16);
    ck.fillStyle = 'rgba(8, 12, 16, 0.88)';
    const lines: [number, number][][] = [
      [[8, 8], [7, 7], [9, 8], [8, 9]],
      [[8, 8], [7, 7], [6, 6], [5, 7], [9, 8], [10, 7], [11, 8], [8, 9], [8, 10], [7, 11]],
      [
        [8, 8], [7, 7], [6, 6], [5, 5], [4, 4], [5, 7], [3, 8],
        [9, 8], [10, 7], [11, 6], [12, 5], [11, 8], [13, 9],
        [8, 9], [8, 10], [7, 11], [6, 13], [9, 11], [11, 13],
      ],
      [
        [8, 8], [7, 7], [6, 6], [5, 5], [4, 4], [3, 3], [2, 2], [5, 7], [3, 8], [1, 9],
        [9, 8], [10, 7], [11, 6], [12, 5], [13, 3], [14, 2], [11, 8], [13, 9], [15, 10],
        [8, 9], [8, 10], [7, 11], [6, 13], [5, 15], [9, 11], [11, 13], [12, 15],
        [7, 4], [8, 2], [9, 1], [3, 12], [13, 12],
      ],
    ];
    for (const [px, py] of lines[stage]) ck.fillRect(px, py, 1, 1);
    cracks.push(track(toPixelTexture(ckC, true, THREE.ClampToEdgeWrapping)));
  }

  // --- Soft radial glow sprite ---
  const [glC, gl] = makeCanvas(128, 128);
  const grad = gl.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,250,230,0.72)');
  grad.addColorStop(0.55, 'rgba(255,210,120,0.2)');
  grad.addColorStop(1, 'rgba(255,160,40,0)');
  gl.fillStyle = grad;
  gl.fillRect(0, 0, 128, 128);
  const glowSprite = new THREE.CanvasTexture(glC);
  glowSprite.colorSpace = THREE.SRGBColorSpace;
  all.push(glowSprite);

  // --- Authentic Minecraft 8x8 Pixel Smoke Puff ---
  const [psC, ps] = makeCanvas(8, 8);
  ps.clearRect(0, 0, 8, 8);
  const smGrid = [
    '..####..',
    '.######.',
    '########',
    '########',
    '########',
    '########',
    '.######.',
    '..####..',
  ];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (smGrid[y][x] === '#') {
        ps.fillStyle = y < 3 ? '#f1f5f9' : y < 6 ? '#cbd5e1' : '#94a3b8';
        ps.fillRect(x, y, 1, 1);
      }
    }
  }
  const particleSmoke = track(toPixelTexture(psC, true, THREE.ClampToEdgeWrapping));

  // --- Authentic Minecraft 8x8 4-point Crit / Glint Pixel Spark ---
  const [pkC, pk] = makeCanvas(8, 8);
  pk.clearRect(0, 0, 8, 8);
  pk.fillStyle = '#ffffff';
  pk.fillRect(3, 0, 2, 8); pk.fillRect(0, 3, 8, 2);
  pk.fillStyle = '#fef9c3';
  pk.fillRect(2, 2, 4, 4);
  const particleSpark = track(toPixelTexture(pkC, true, THREE.ClampToEdgeWrapping));

  // --- Authentic Minecraft 8x8 Glowing Yellow-Lime XP Orb ---
  const [pxC, px] = makeCanvas(8, 8);
  px.clearRect(0, 0, 8, 8);
  px.fillStyle = '#65a30d'; px.fillRect(2, 1, 4, 6); px.fillRect(1, 2, 6, 4);
  px.fillStyle = '#bef264'; px.fillRect(2, 2, 4, 4);
  px.fillStyle = '#fef08a'; px.fillRect(3, 2, 2, 2);
  px.fillStyle = '#ffffff'; px.fillRect(3, 2, 1, 1);
  const particleXp = track(toPixelTexture(pxC, true, THREE.ClampToEdgeWrapping));

  // --- 4 Authentic 8x8 Geometric Standard Galactic Alphabet Enchanting Runes ---
  const runePatterns = [
    ['..#..#..', '..#..#..', '........', '.######.', '........', '...##...', '........', '........'],
    ['.#####..', '.#......', '.#..#...', '.#......', '.#......', '....#...', '........', '........'],
    ['...#....', '...#....', '.#.#.#..', '...#....', '.#####..', '........', '........', '........'],
    ['.#...#..', '..#.#...', '........', '.#...#..', '.#####..', '...#....', '........', '........'],
  ];
  const particleEnchant = runePatterns.map((pat) => {
    const [rc, rctx] = makeCanvas(8, 8);
    rctx.clearRect(0, 0, 8, 8);
    rctx.fillStyle = '#a5f3fc';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (pat[y][x] === '#') rctx.fillRect(x, y, 1, 1);
      }
    }
    return track(toPixelTexture(rc, true, THREE.ClampToEdgeWrapping));
  });

  // --- Crisp 8x8 Minecraft Pixel Flame Particle ---
  const [pfC, pf] = makeCanvas(8, 8);
  pf.clearRect(0, 0, 8, 8);
  pf.fillStyle = '#ea580c'; pf.fillRect(1, 2, 6, 5); pf.fillRect(2, 1, 4, 6);
  pf.fillStyle = '#facc15'; pf.fillRect(2, 3, 4, 3);
  pf.fillStyle = '#fef9c3'; pf.fillRect(3, 4, 2, 2);
  const particleFlame = track(toPixelTexture(pfC, true, THREE.ClampToEdgeWrapping));

  return {
    grassTop, grassSide, grassSnowSide, snowBlock, dirt, sand, gravel,
    stone, stoneBump, deepslate, deepslateTiles, chiseledDeepslate, cobble, mossyCobble, moss,
    oakLogSide, oakLogTop, birchLogSide, spruceLogSide, oakLeaves, spruceLeaves, oakPlanks,
    emeraldOre, emeraldOreEmissive, emeraldBlock, emeraldBlockEmissive, diamondOre, diamondOreEmissive, goldBlock,
    craftingTop, craftingSide, furnaceFront, furnaceFrontEmissive, furnaceTop, bookshelf,
    chestFront, chestSide, chestTop, lanternSide, lanternEmissive, soulLanternSide, soulLanternEmissive, torch,
    obsidian, cryingObsidian, cryingObsidianEmissive, blackstoneBricks, gildedBlackstone, netherrack, netherPortal,
    water, lava, vine, glowBerries, glowBerriesEmissive, dripstone,
    shortGrass, poppy, dandelion, blueOrchid, sugarCane, lilyPad, fireFrames,
    diamondArmorPlate, diamondArmorBump, diamondArmorRough, diamondHelmetFront, diamondChestFront,
    creeperBody, creeperFace, zombieSkin, zombieFace, zombieShirt, sheepWool, sheepFace,
    cracks, glowSprite, particleSmoke, particleSpark, particleXp, particleEnchant, particleFlame,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

/** Generate standard 64x64 Minecraft player skin CanvasTexture from a SkinPreset */
export function createPresetSkinTexture(preset: SkinPreset): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);

  const fillNoisyRect = (x: number, y: number, w: number, h: number, base: string, seed: number) => {
    const rand = mulberry32(seed);
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const d = (rand() - 0.5) * 12;
        ctx.fillStyle = shade(base, d);
        ctx.fillRect(x + px, y + py, 1, 1);
      }
    }
  };

  // Head base (8x8 faces)
  fillNoisyRect(8, 0, 8, 8, preset.hair, 1);
  fillNoisyRect(16, 0, 8, 8, preset.skinShadow, 2);
  fillNoisyRect(0, 8, 8, 8, preset.skin, 3);
  fillNoisyRect(8, 8, 8, 8, preset.skin, 4);
  fillNoisyRect(16, 8, 8, 8, preset.skin, 5);
  fillNoisyRect(24, 8, 8, 8, preset.hair, 6);

  // Subtle soft cheek shading & gentle chin warmth (modern SMP / JudeLow promo face!)
  ctx.fillStyle = shade(preset.skin, -7);
  ctx.fillRect(8, 12, 1, 4);
  ctx.fillRect(15, 12, 1, 4);
  ctx.fillRect(8, 15, 8, 1);

  // Clean layered hair base (sides, back, forehead)
  fillNoisyRect(0, 8, 8, 4, preset.hair, 7);
  fillNoisyRect(0, 12, 3, 2, preset.hair, 8);
  fillNoisyRect(16, 8, 8, 4, preset.hair, 9);
  fillNoisyRect(21, 12, 3, 2, preset.hair, 10);
  fillNoisyRect(8, 8, 8, 3, preset.hair, 11);
  ctx.fillStyle = preset.hair;
  ctx.fillRect(8, 11, 1, 1);
  ctx.fillRect(15, 11, 1, 1);
  ctx.fillStyle = preset.hairHighlight;
  ctx.fillRect(9, 8, 2, 1);
  ctx.fillRect(12, 9, 2, 1);
  ctx.fillRect(10, 10, 2, 1);

  // Expressive modern SMP 2x2 gradient eyes (y=12..13, NO harsh orange nose box!)
  // Left eye (viewer left: x=9..10) & Right eye (viewer right: x=13..14)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(9, 12, 1, 2);
  ctx.fillRect(14, 12, 1, 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(9, 12, 1, 1);
  ctx.fillRect(14, 12, 1, 1);
  // Rich deep upper iris + luminous bright lower iris
  ctx.fillStyle = shade(preset.eyes, -38);
  ctx.fillRect(10, 12, 1, 1);
  ctx.fillRect(13, 12, 1, 1);
  ctx.fillStyle = shade(preset.eyes, 34);
  ctx.fillRect(10, 13, 1, 1);
  ctx.fillRect(13, 13, 1, 1);
  // Subtle delicate soft peach nose hint & clean subtle determined mouth
  ctx.fillStyle = shade(preset.skin, -9);
  ctx.fillRect(11, 14, 2, 1);

  // Authentic Minecraft 2nd-layer outer hair/hat overlay (UV 32..63, 0..15) for fluffy Mine-imator depth!
  fillNoisyRect(40, 0, 8, 8, preset.hair, 21); // top
  ctx.fillStyle = preset.hairHighlight;
  ctx.fillRect(42, 2, 3, 2);
  ctx.fillRect(45, 5, 2, 1);
  fillNoisyRect(32, 8, 8, 4, preset.hair, 22); // right side
  fillNoisyRect(48, 8, 8, 4, preset.hair, 23); // left side
  fillNoisyRect(56, 8, 8, 7, preset.hair, 24); // back
  // Front swept bangs leaving y=12..13 eyes 100% open & bright
  ctx.fillStyle = preset.hair;
  ctx.fillRect(40, 8, 8, 2);
  ctx.fillRect(40, 10, 2, 2);
  ctx.fillRect(43, 10, 2, 1);
  ctx.fillRect(46, 10, 2, 2);
  ctx.fillStyle = preset.hairHighlight;
  ctx.fillRect(41, 9, 2, 1);
  ctx.fillRect(44, 9, 2, 1);

  // Torso
  fillNoisyRect(16, 16, 24, 16, preset.shirt, 12);
  ctx.fillStyle = preset.shirtAccent;
  ctx.fillRect(23, 20, 2, 10);
  ctx.fillRect(20, 29, 8, 1);
  ctx.fillStyle = preset.skin;
  ctx.fillRect(22, 20, 4, 2);

  // Arms (plus bottom-of-hand palm caps so fists never render dark navy!)
  fillNoisyRect(40, 16, 16, 16, preset.shirt, 13);
  fillNoisyRect(40, 28, 16, 4, preset.skin, 14);
  fillNoisyRect(48, 16, 4, 4, preset.skin, 25); // right hand bottom cap
  fillNoisyRect(32, 48, 16, 16, preset.shirt, 15);
  fillNoisyRect(32, 60, 16, 4, preset.skin, 16);
  fillNoisyRect(40, 48, 4, 4, preset.skin, 26); // left hand bottom cap

  // Legs
  fillNoisyRect(0, 16, 16, 12, preset.pants, 17);
  fillNoisyRect(0, 28, 16, 4, preset.boots, 18);
  fillNoisyRect(16, 48, 16, 12, preset.pants, 19);
  fillNoisyRect(16, 60, 16, 4, preset.boots, 20);

  return toPixelTexture(c, true, THREE.ClampToEdgeWrapping);
}

/** Iconic clean Mojang-style molten-gold/stone front face texture (smooth & crisp!) */
export function createLogoFaceTexture(theme: ThemePreset): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, theme.id === 'gold-fire' ? '#fde68a' : theme.logoTop);
  grad.addColorStop(0.32, theme.logoTop);
  grad.addColorStop(0.68, theme.logoMid);
  grad.addColorStop(1, theme.logoBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Ultra-subtle satin pixel-block sheen (NO noisy muddy speckles!)
  const rand = mulberry32(777);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const v = rand();
      if (v > 0.72) {
        ctx.fillStyle = 'rgba(255,255,240,0.08)';
        ctx.fillRect(x, y, 8, 8);
      } else if (v < 0.25) {
        ctx.fillStyle = 'rgba(40,14,0,0.06)';
        ctx.fillRect(x, y, 8, 8);
      }
    }
  }
  // Crisp sunlit top highlight band + iconic subtle Minecraft stone crack notches
  ctx.fillStyle = 'rgba(255,253,235,0.42)';
  ctx.fillRect(0, 0, 64, 5);
  ctx.fillStyle = 'rgba(255,250,210,0.22)';
  ctx.fillRect(0, 5, 64, 4);
  ctx.fillStyle = 'rgba(45,16,0,0.22)';
  ctx.fillRect(0, 60, 64, 4);
  ctx.fillRect(14, 18, 8, 2); ctx.fillRect(20, 20, 2, 7);
  ctx.fillRect(40, 36, 9, 2); ctx.fillRect(47, 38, 2, 8);
  ctx.fillStyle = 'rgba(255,252,225,0.28)';
  ctx.fillRect(14, 16, 8, 2);
  ctx.fillRect(40, 34, 9, 2);

  return toPixelTexture(c, true, THREE.ClampToEdgeWrapping);
}

/** High-DPI crisp Mojang-style cape texture */
export function createCapeTexture(hexColor: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 24);
  const rand = mulberry32(404);
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = shade(hexColor, (rand() - 0.5) * 16);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Golden heroic border & centered diamond crest
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 22, 16, 2);
  ctx.fillRect(0, 0, 1, 24); ctx.fillRect(15, 0, 1, 24);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(7, 7, 2, 8); ctx.fillRect(6, 9, 4, 4); ctx.fillRect(5, 10, 6, 2);
  ctx.fillStyle = shade(hexColor, -35);
  ctx.fillRect(7, 10, 2, 2);

  return toPixelTexture(c, true, THREE.ClampToEdgeWrapping);
}
