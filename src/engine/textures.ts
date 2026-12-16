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
  grassTop: THREE.CanvasTexture;
  grassSide: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  deepslate: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  moss: THREE.CanvasTexture;
  oakLogSide: THREE.CanvasTexture;
  oakLogTop: THREE.CanvasTexture;
  birchLogSide: THREE.CanvasTexture;
  oakLeaves: THREE.CanvasTexture;
  spruceLeaves: THREE.CanvasTexture;
  oakPlanks: THREE.CanvasTexture;
  emeraldOre: THREE.CanvasTexture;
  emeraldOreEmissive: THREE.CanvasTexture;
  emeraldBlock: THREE.CanvasTexture;
  emeraldBlockEmissive: THREE.CanvasTexture;
  diamondOre: THREE.CanvasTexture;
  diamondOreEmissive: THREE.CanvasTexture;
  craftingTop: THREE.CanvasTexture;
  craftingSide: THREE.CanvasTexture;
  furnaceFront: THREE.CanvasTexture;
  furnaceFrontEmissive: THREE.CanvasTexture;
  lanternSide: THREE.CanvasTexture;
  lanternEmissive: THREE.CanvasTexture;
  obsidian: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  lava: THREE.CanvasTexture;
  vine: THREE.CanvasTexture;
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
  cracks: THREE.CanvasTexture[];
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createBlockTexturePack(): BlockTexturePack {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.CanvasTexture>(t: T): T => {
    all.push(t);
    return t;
  };

  // Grass top
  const grassTopPal = ['#5ea832', '#68b838', '#4f9628', '#74c43f', '#579e2d', '#62b035'];
  const [gtC, gt] = makeCanvas(16, 16);
  fillNoise(gt, 16, 16, grassTopPal, 101);
  // Subtle blade clusters
  const rGt = mulberry32(102);
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(rGt() * 15);
    const y = Math.floor(rGt() * 15);
    gt.fillStyle = rGt() > 0.5 ? '#7fd147' : '#438320';
    gt.fillRect(x, y, 2, 1);
  }
  const grassTop = track(toPixelTexture(gtC));

  // Dirt
  const dirtPal = ['#7d5434', '#6f482b', '#8a5d3b', '#633f24', '#825737', '#5a381f'];
  const [dC, dCtx] = makeCanvas(16, 16);
  fillNoise(dCtx, 16, 16, dirtPal, 103);
  const rD = mulberry32(104);
  for (let i = 0; i < 12; i++) {
    dCtx.fillStyle = rD() > 0.4 ? '#9c714e' : '#4d301a';
    dCtx.fillRect(Math.floor(rD() * 16), Math.floor(rD() * 16), 1, 1);
  }
  const dirt = track(toPixelTexture(dC));

  // Grass side (dirt + ragged green overhang)
  const [gsC, gs] = makeCanvas(16, 16);
  gs.drawImage(dC, 0, 0);
  const fringe = [4, 5, 3, 6, 4, 3, 5, 7, 4, 3, 5, 4, 6, 3, 5, 4];
  const rGs = mulberry32(105);
  for (let x = 0; x < 16; x++) {
    const depth = fringe[x];
    for (let y = 0; y < depth; y++) {
      gs.fillStyle = y === depth - 1 ? '#448222' : grassTopPal[Math.floor(rGs() * grassTopPal.length)];
      gs.fillRect(x, y, 1, 1);
    }
    if (depth < 16) {
      gs.fillStyle = '#472c18';
      gs.fillRect(x, depth, 1, 1);
    }
  }
  const grassSide = track(toPixelTexture(gsC, true, THREE.ClampToEdgeWrapping));

  // Stone (layered pixel strata)
  const stonePal = ['#7c8086', '#70747a', '#868b92', '#666a70', '#8f949b', '#767a80'];
  const [stC, st] = makeCanvas(16, 16);
  fillNoise(st, 16, 16, stonePal, 106);
  const rSt = mulberry32(107);
  for (let i = 0; i < 20; i++) {
    const x = Math.floor(rSt() * 13);
    const y = Math.floor(rSt() * 16);
    const len = 2 + Math.floor(rSt() * 3);
    st.fillStyle = rSt() > 0.48 ? '#959aa2' : '#585c62';
    st.fillRect(x, y, len, 1);
  }
  const stone = track(toPixelTexture(stC));

  // Stone bump
  const [sbC, sb] = makeCanvas(16, 16);
  fillNoise(sb, 16, 16, ['#666', '#888', '#aaa', '#555', '#999', '#ccc'], 106);
  const stoneBump = track(toPixelTexture(sbC, false));

  // Deepslate (moody stratified dark slate-blue)
  const dsPal = ['#2e3440', '#272d38', '#373e4c', '#20252f', '#3d4554', '#2a303b'];
  const [dsC, ds] = makeCanvas(16, 16);
  fillNoise(ds, 16, 16, dsPal, 108);
  const rDs = mulberry32(109);
  for (let i = 0; i < 24; i++) {
    const x = Math.floor(rDs() * 12);
    const y = Math.floor(rDs() * 16);
    ds.fillStyle = rDs() > 0.5 ? '#485266' : '#181c24';
    ds.fillRect(x, y, 2 + Math.floor(rDs() * 3), 1);
  }
  const deepslate = track(toPixelTexture(dsC));

  // Cobblestone
  const [cbC, cb] = makeCanvas(16, 16);
  cb.drawImage(stC, 0, 0);
  cb.fillStyle = '#3f434a';
  const seams: [number, number, number, number][] = [
    [0, 3, 16, 1], [0, 8, 16, 1], [0, 12, 16, 1],
    [5, 0, 1, 4], [11, 0, 1, 4],
    [3, 4, 1, 4], [9, 4, 1, 4], [14, 4, 1, 4],
    [6, 9, 1, 3], [12, 9, 1, 3],
    [2, 13, 1, 3], [8, 13, 1, 3],
  ];
  for (const [x, y, w, h] of seams) cb.fillRect(x, y, w, h);
  cb.fillStyle = '#a0a6ae';
  cb.fillRect(1, 1, 3, 1);
  cb.fillRect(7, 1, 3, 1);
  cb.fillRect(4, 5, 4, 1);
  cb.fillRect(10, 5, 3, 1);
  cb.fillRect(1, 10, 4, 1);
  cb.fillRect(7, 10, 4, 1);
  cb.fillRect(4, 14, 3, 1);
  const cobble = track(toPixelTexture(cbC));

  // Moss
  const [msC, ms] = makeCanvas(16, 16);
  fillNoise(ms, 16, 16, ['#3a6e2d', '#498237', '#2f5d24', '#589641', '#316433'], 110);
  const moss = track(toPixelTexture(msC));

  // Oak log side & top
  const [olC, ol] = makeCanvas(16, 16);
  const barkPal = ['#5e4326', '#52391f', '#6b4d2c', '#452f19', '#735432'];
  const rOl = mulberry32(111);
  for (let x = 0; x < 16; x++) {
    const colBase = barkPal[x % barkPal.length];
    for (let y = 0; y < 16; y++) {
      ol.fillStyle = rOl() > 0.35 ? colBase : barkPal[Math.floor(rOl() * barkPal.length)];
      ol.fillRect(x, y, 1, 1);
    }
  }
  const oakLogSide = track(toPixelTexture(olC));

  const [oltC, olt] = makeCanvas(16, 16);
  olt.fillStyle = '#4e361e';
  olt.fillRect(0, 0, 16, 16);
  olt.fillStyle = '#a88352';
  olt.fillRect(1, 1, 14, 14);
  olt.fillStyle = '#8b683e';
  olt.fillRect(3, 3, 10, 10);
  olt.fillStyle = '#b4905e';
  olt.fillRect(4, 4, 8, 8);
  olt.fillStyle = '#7e5d35';
  olt.fillRect(6, 6, 4, 4);
  olt.fillStyle = '#a68251';
  olt.fillRect(7, 7, 2, 2);
  const oakLogTop = track(toPixelTexture(oltC));

  // Birch log side
  const [blC, bl] = makeCanvas(16, 16);
  fillNoise(bl, 16, 16, ['#dcd8ce', '#e6e2d8', '#cec9be', '#d5d1c7'], 112);
  bl.fillStyle = '#2d2b28';
  bl.fillRect(2, 3, 4, 1);
  bl.fillRect(9, 2, 3, 1);
  bl.fillRect(5, 7, 5, 1);
  bl.fillRect(1, 11, 4, 1);
  bl.fillRect(10, 10, 4, 1);
  bl.fillRect(6, 14, 3, 1);
  bl.fillStyle = '#6e6a62';
  bl.fillRect(3, 4, 2, 1);
  bl.fillRect(11, 11, 2, 1);
  const birchLogSide = track(toPixelTexture(blC));

  // Oak leaves
  const [olfC, olf] = makeCanvas(16, 16);
  fillNoise(olf, 16, 16, ['#3a7a22', '#2d6319', '#4a912c', '#214d12', '#56a334', '#336e1d'], 113);
  const rLf = mulberry32(114);
  for (let i = 0; i < 20; i++) {
    olf.fillStyle = '#183a0d';
    olf.fillRect(Math.floor(rLf() * 16), Math.floor(rLf() * 16), 1, 1);
  }
  const oakLeaves = track(toPixelTexture(olfC));

  // Spruce leaves
  const [slC, sl] = makeCanvas(16, 16);
  fillNoise(sl, 16, 16, ['#224634', '#1b3a2b', '#2c5842', '#142c20', '#34664d'], 115);
  const spruceLeaves = track(toPixelTexture(slC));

  // Oak planks
  const [opC, op] = makeCanvas(16, 16);
  const plankPal = ['#a77f4c', '#9c7544', '#b38a55', '#8f6a3c'];
  const rOp = mulberry32(116);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (y % 4 === 0) {
        op.fillStyle = '#624523';
      } else {
        op.fillStyle = plankPal[Math.floor(rOp() * plankPal.length)];
      }
      op.fillRect(x, y, 1, 1);
    }
  }
  op.fillStyle = '#624523';
  op.fillRect(7, 0, 1, 4);
  op.fillRect(13, 4, 1, 4);
  op.fillRect(4, 8, 1, 4);
  op.fillRect(10, 12, 1, 4);
  const oakPlanks = track(toPixelTexture(opC));

  // Emerald ore + emissive
  const [eoC, eo] = makeCanvas(16, 16);
  const [eoeC, eoe] = makeCanvas(16, 16);
  eo.drawImage(dsC, 0, 0);
  eoe.fillStyle = '#000000';
  eoe.fillRect(0, 0, 16, 16);
  const emSpots: [number, number, number, number][] = [
    [3, 2, 3, 3], [10, 3, 3, 2], [6, 7, 4, 4], [2, 11, 2, 3], [11, 10, 3, 3], [12, 6, 2, 2],
  ];
  for (const [x, y, w, h] of emSpots) {
    eo.fillStyle = '#046c44';
    eo.fillRect(x, y, w, h);
    eo.fillStyle = '#12e884';
    eo.fillRect(x, y, Math.max(1, w - 1), Math.max(1, h - 1));
    eo.fillStyle = '#b4ffe0';
    eo.fillRect(x, y, 1, 1);

    eoe.fillStyle = '#078f56';
    eoe.fillRect(x, y, w, h);
    eoe.fillStyle = '#1eff99';
    eoe.fillRect(x, y, Math.max(1, w - 1), Math.max(1, h - 1));
    eoe.fillStyle = '#d4ffed';
    eoe.fillRect(x, y, 1, 1);
  }
  const emeraldOre = track(toPixelTexture(eoC));
  const emeraldOreEmissive = track(toPixelTexture(eoeC));

  // Emerald block + emissive
  const [ebC, eb] = makeCanvas(16, 16);
  const [ebeC, ebe] = makeCanvas(16, 16);
  eb.fillStyle = '#057a4c';
  eb.fillRect(0, 0, 16, 16);
  eb.fillStyle = '#12cf76';
  eb.fillRect(1, 1, 14, 14);
  eb.fillStyle = '#089e5a';
  eb.fillRect(3, 3, 10, 10);
  eb.fillStyle = '#2cf294';
  eb.fillRect(4, 4, 8, 8);
  eb.fillStyle = '#b8ffe0';
  eb.fillRect(4, 4, 6, 2);
  eb.fillRect(4, 6, 2, 4);
  eb.fillStyle = '#ffffff';
  eb.fillRect(5, 5, 2, 2);

  ebe.fillStyle = '#055434';
  ebe.fillRect(0, 0, 16, 16);
  ebe.fillStyle = '#12cf76';
  ebe.fillRect(2, 2, 12, 12);
  ebe.fillStyle = '#5cffb2';
  ebe.fillRect(4, 4, 8, 8);
  ebe.fillStyle = '#ffffff';
  ebe.fillRect(5, 5, 3, 2);
  const emeraldBlock = track(toPixelTexture(ebC));
  const emeraldBlockEmissive = track(toPixelTexture(ebeC));

  // Diamond ore + emissive
  const [doC, doCtx] = makeCanvas(16, 16);
  const [doeC, doe] = makeCanvas(16, 16);
  doCtx.drawImage(dsC, 0, 0);
  doe.fillStyle = '#000';
  doe.fillRect(0, 0, 16, 16);
  const dmSpots: [number, number, number, number][] = [
    [2, 4, 3, 2], [9, 2, 3, 3], [6, 9, 3, 3], [11, 11, 2, 2], [3, 11, 2, 2],
  ];
  for (const [x, y, w, h] of dmSpots) {
    doCtx.fillStyle = '#0e7490';
    doCtx.fillRect(x, y, w, h);
    doCtx.fillStyle = '#38f2eb';
    doCtx.fillRect(x, y, Math.max(1, w - 1), Math.max(1, h - 1));
    doCtx.fillStyle = '#d6ffff';
    doCtx.fillRect(x, y, 1, 1);

    doe.fillStyle = '#0c8ea8';
    doe.fillRect(x, y, w, h);
    doe.fillStyle = '#4efcff';
    doe.fillRect(x, y, Math.max(1, w - 1), Math.max(1, h - 1));
  }
  const diamondOre = track(toPixelTexture(doC));
  const diamondOreEmissive = track(toPixelTexture(doeC));

  // Crafting table top (3x3 authentic grid)
  const [ctC, ct] = makeCanvas(16, 16);
  ct.fillStyle = '#5a391b';
  ct.fillRect(0, 0, 16, 16);
  ct.fillStyle = '#8b5a2b';
  ct.fillRect(1, 1, 14, 14);
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const px = 2 + gx * 4;
      const py = 2 + gy * 4;
      ct.fillStyle = '#c49154';
      ct.fillRect(px, py, 3, 3);
      ct.fillStyle = '#b17d42';
      ct.fillRect(px + 2, py + 2, 1, 1);
      ct.fillStyle = '#d4a368';
      ct.fillRect(px, py, 2, 1);
    }
  }
  ct.fillStyle = '#3d240f';
  ct.fillRect(5, 2, 1, 11);
  ct.fillRect(9, 2, 1, 11);
  ct.fillRect(2, 5, 11, 1);
  ct.fillRect(2, 9, 11, 1);
  const craftingTop = track(toPixelTexture(ctC, true, THREE.ClampToEdgeWrapping));

  // Crafting table side (planks + border + hanging saw/hammer)
  const [csC, cs] = makeCanvas(16, 16);
  cs.drawImage(opC, 0, 0);
  cs.fillStyle = '#5a391b';
  cs.fillRect(0, 0, 16, 2);
  cs.fillRect(0, 0, 2, 16);
  cs.fillRect(14, 0, 2, 16);
  cs.fillStyle = '#734a24';
  cs.fillRect(0, 1, 16, 1);
  // Saw (left)
  cs.fillStyle = '#472d14';
  cs.fillRect(4, 5, 2, 2);
  cs.fillStyle = '#cbd5e1';
  cs.fillRect(4, 7, 2, 6);
  cs.fillStyle = '#94a3b8';
  cs.fillRect(5, 8, 1, 4);
  // Hammer (right)
  cs.fillStyle = '#e2e8f0';
  cs.fillRect(9, 5, 4, 2);
  cs.fillStyle = '#94a3b8';
  cs.fillRect(10, 6, 3, 1);
  cs.fillStyle = '#5c3a1a';
  cs.fillRect(10, 7, 1, 6);
  const craftingSide = track(toPixelTexture(csC, true, THREE.ClampToEdgeWrapping));

  // Furnace front + emissive (lit)
  const [ffC, ff] = makeCanvas(16, 16);
  const [ffeC, ffe] = makeCanvas(16, 16);
  ff.drawImage(stC, 0, 0);
  ff.fillStyle = '#3a3e45';
  ff.fillRect(0, 0, 16, 1);
  ff.fillRect(0, 15, 16, 1);
  ff.fillRect(0, 0, 1, 16);
  ff.fillRect(15, 0, 1, 16);
  // Upper dark slot
  ff.fillStyle = '#181a1f';
  ff.fillRect(3, 3, 10, 4);
  // Lower glowing hearth
  ff.fillStyle = '#1a120e';
  ff.fillRect(3, 9, 10, 5);
  ff.fillStyle = '#dc2626';
  ff.fillRect(4, 10, 8, 4);
  ff.fillStyle = '#f97316';
  ff.fillRect(4, 11, 8, 3);
  ff.fillStyle = '#fde047';
  ff.fillRect(5, 12, 6, 2);
  ff.fillStyle = '#ffffff';
  ff.fillRect(6, 13, 4, 1);

  ffe.fillStyle = '#000';
  ffe.fillRect(0, 0, 16, 16);
  ffe.fillStyle = '#b91c1c';
  ffe.fillRect(3, 10, 10, 4);
  ffe.fillStyle = '#fb923c';
  ffe.fillRect(4, 11, 8, 3);
  ffe.fillStyle = '#fef08a';
  ffe.fillRect(5, 12, 6, 2);
  const furnaceFront = track(toPixelTexture(ffC, true, THREE.ClampToEdgeWrapping));
  const furnaceFrontEmissive = track(toPixelTexture(ffeC, true, THREE.ClampToEdgeWrapping));

  // Lantern
  const [ltC, lt] = makeCanvas(16, 16);
  const [lteC, lte] = makeCanvas(16, 16);
  lt.fillStyle = '#2b303a';
  lt.fillRect(0, 0, 16, 16);
  lt.fillStyle = '#f59e0b';
  lt.fillRect(3, 3, 10, 10);
  lt.fillStyle = '#fde68a';
  lt.fillRect(4, 4, 8, 8);
  lt.fillStyle = '#ffffff';
  lt.fillRect(6, 5, 4, 5);
  lt.fillStyle = '#334155';
  lt.fillRect(7, 3, 2, 10);

  lte.fillStyle = '#000';
  lte.fillRect(0, 0, 16, 16);
  lte.fillStyle = '#f59e0b';
  lte.fillRect(3, 3, 10, 10);
  lte.fillStyle = '#fef3c7';
  lte.fillRect(4, 4, 8, 8);
  lte.fillStyle = '#000';
  lte.fillRect(7, 3, 2, 10);
  const lanternSide = track(toPixelTexture(ltC, true, THREE.ClampToEdgeWrapping));
  const lanternEmissive = track(toPixelTexture(lteC, true, THREE.ClampToEdgeWrapping));

  // Obsidian
  const [obC, ob] = makeCanvas(16, 16);
  fillNoise(ob, 16, 16, ['#14101f', '#1c152b', '#100c18', '#271c3d', '#0c0912'], 117);
  const obsidian = track(toPixelTexture(obC));

  // Water
  const [waC, wa] = makeCanvas(16, 16);
  fillNoise(wa, 16, 16, ['#1d8fb8', '#249ec9', '#177da3', '#2cb0db', '#1b88b0'], 118);
  wa.fillStyle = '#7ce2fa';
  wa.fillRect(2, 3, 4, 1);
  wa.fillRect(9, 8, 5, 1);
  wa.fillRect(3, 13, 3, 1);
  const water = track(toPixelTexture(waC));

  // Lava
  const [laC, la] = makeCanvas(16, 16);
  fillNoise(la, 16, 16, ['#dc2626', '#ea580c', '#f97316', '#facc15', '#b91c1c', '#fb923c'], 119);
  la.fillStyle = '#fef08a';
  la.fillRect(3, 4, 3, 2);
  la.fillRect(10, 9, 4, 2);
  la.fillRect(5, 13, 2, 1);
  const lava = track(toPixelTexture(laC));

  // Vine (transparent)
  const [vnC, vn] = makeCanvas(16, 16);
  vn.clearRect(0, 0, 16, 16);
  const rVn = mulberry32(120);
  for (let x = 1; x < 15; x++) {
    if (x % 3 === 0) continue;
    const len = 5 + Math.floor(rVn() * 11);
    for (let y = 0; y < len; y++) {
      if (rVn() > 0.25) {
        vn.fillStyle = rVn() > 0.5 ? '#2d7a36' : '#409e48';
        vn.fillRect(x, y, 1, 1);
      }
    }
  }
  const vine = track(toPixelTexture(vnC, true, THREE.ClampToEdgeWrapping));

  // Diamond armor plate + bump + roughness
  const [daC, da] = makeCanvas(16, 16);
  fillNoise(da, 16, 16, ['#2cd0c8', '#38dfd7', '#23beb7', '#4aeae2', '#1ea8a2'], 121);
  // Crisp beveled edges
  da.fillStyle = '#a8fffb';
  da.fillRect(0, 0, 16, 1);
  da.fillRect(0, 0, 1, 16);
  da.fillRect(1, 1, 13, 1);
  da.fillStyle = '#11636e';
  da.fillRect(0, 15, 16, 1);
  da.fillRect(15, 0, 1, 16);
  da.fillRect(1, 14, 14, 1);
  const diamondArmorPlate = track(toPixelTexture(daC, true, THREE.ClampToEdgeWrapping));

  const [dabC, dab] = makeCanvas(16, 16);
  fillNoise(dab, 16, 16, ['#777', '#888', '#999', '#666'], 121);
  dab.fillStyle = '#eee';
  dab.fillRect(0, 0, 16, 2);
  dab.fillRect(0, 0, 2, 16);
  dab.fillStyle = '#222';
  dab.fillRect(0, 14, 16, 2);
  dab.fillRect(14, 0, 2, 16);
  const diamondArmorBump = track(toPixelTexture(dabC, false));

  const [darC, dar] = makeCanvas(16, 16);
  fillNoise(dar, 16, 16, ['#282828', '#363636', '#1e1e1e', '#444444'], 122);
  dar.fillStyle = '#141414';
  dar.fillRect(1, 1, 14, 2);
  const diamondArmorRough = track(toPixelTexture(darC, false));

  // Diamond helmet front (with transparent visor cutout!)
  const [dhC, dh] = makeCanvas(16, 16);
  dh.clearRect(0, 0, 16, 16);
  dh.drawImage(daC, 0, 0);
  // Cut open face visor (leaves crown, nose bridge, and cheek guards)
  dh.clearRect(2, 6, 12, 10);
  // Nose guard & cheek bevels
  dh.fillStyle = '#2cd0c8';
  dh.fillRect(6, 5, 4, 3);
  dh.fillStyle = '#8efcf6';
  dh.fillRect(7, 4, 2, 2);
  dh.fillStyle = '#11636e';
  dh.fillRect(2, 5, 4, 1);
  dh.fillRect(10, 5, 4, 1);
  dh.fillRect(6, 8, 4, 1);
  dh.fillRect(2, 6, 1, 7);
  dh.fillRect(13, 6, 1, 7);
  // Crown gem highlight
  dh.fillStyle = '#ffffff';
  dh.fillRect(7, 2, 2, 2);
  dh.fillStyle = '#166f7d';
  dh.fillRect(6, 2, 1, 2);
  dh.fillRect(9, 2, 1, 2);
  const diamondHelmetFront = track(toPixelTexture(dhC, true, THREE.ClampToEdgeWrapping));

  // Diamond chestplate front
  const [dcC, dc] = makeCanvas(16, 16);
  dc.drawImage(daC, 0, 0);
  // Neck cutout
  dc.fillStyle = '#0d4f5c';
  dc.fillRect(4, 0, 8, 3);
  dc.clearRect(5, 0, 6, 2);
  // Sculpted pectoral bevel & sternum
  dc.fillStyle = '#b4fffb';
  dc.fillRect(2, 3, 4, 3);
  dc.fillRect(10, 3, 4, 3);
  dc.fillStyle = '#6cf7f0';
  dc.fillRect(2, 6, 12, 2);
  dc.fillStyle = '#136570';
  dc.fillRect(7, 4, 2, 7);
  dc.fillRect(3, 10, 10, 1);
  // Belt buckle
  dc.fillStyle = '#0e4c57';
  dc.fillRect(1, 13, 14, 2);
  dc.fillStyle = '#d4ffff';
  dc.fillRect(6, 13, 4, 2);
  const diamondChestFront = track(toPixelTexture(dcC, true, THREE.ClampToEdgeWrapping));

  // Creeper body & face
  const creepPal = ['#42b835', '#34a329', '#56cc47', '#2b8a22', '#6ee05e', '#3cb030'];
  const [crC, cr] = makeCanvas(16, 16);
  fillNoise(cr, 16, 16, creepPal, 130);
  const creeperBody = track(toPixelTexture(crC));

  const [crfC, crf] = makeCanvas(16, 16);
  crf.drawImage(crC, 0, 0);
  // Iconic hollow black 8x8 -> 16x16 creeper face
  crf.fillStyle = '#090f08';
  crf.fillRect(2, 4, 4, 4); // left eye
  crf.fillRect(10, 4, 4, 4); // right eye
  crf.fillRect(6, 8, 4, 4); // nose/center
  crf.fillRect(4, 10, 8, 4); // mouth bridge
  crf.fillRect(4, 12, 2, 4); // left frown
  crf.fillRect(10, 12, 2, 4); // right frown
  const creeperFace = track(toPixelTexture(crfC, true, THREE.ClampToEdgeWrapping));

  // Zombie
  const [zsC, zs] = makeCanvas(16, 16);
  fillNoise(zs, 16, 16, ['#4e7d47', '#426b3c', '#5b8f53', '#395e34', '#63995b'], 135);
  const zombieSkin = track(toPixelTexture(zsC));

  const [zfC, zf] = makeCanvas(16, 16);
  zf.drawImage(zsC, 0, 0);
  zf.fillStyle = '#2d4d29';
  zf.fillRect(0, 0, 16, 4);
  zf.fillStyle = '#141c13';
  zf.fillRect(2, 7, 4, 2);
  zf.fillRect(10, 7, 4, 2);
  zf.fillStyle = '#32522d';
  zf.fillRect(6, 10, 4, 2);
  zf.fillStyle = '#233b20';
  zf.fillRect(5, 13, 6, 1);
  const zombieFace = track(toPixelTexture(zfC, true, THREE.ClampToEdgeWrapping));

  const [zshC, zsh] = makeCanvas(16, 16);
  fillNoise(zsh, 16, 16, ['#0e7490', '#115e75', '#15809e', '#0a4e63'], 136);
  const zombieShirt = track(toPixelTexture(zshC));

  // Block crack stages (0..3)
  const cracks: THREE.CanvasTexture[] = [];
  for (let stage = 0; stage < 4; stage++) {
    const [ckC, ck] = makeCanvas(16, 16);
    ck.clearRect(0, 0, 16, 16);
    ck.fillStyle = 'rgba(8, 12, 16, 0.85)';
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
    for (const [px, py] of lines[stage]) {
      ck.fillRect(px, py, 1, 1);
      if (stage >= 2) {
        ck.fillStyle = 'rgba(200, 255, 230, 0.45)';
        ck.fillRect(px + 1, py, 1, 1);
        ck.fillStyle = 'rgba(8, 12, 16, 0.88)';
      }
    }
    cracks.push(track(toPixelTexture(ckC, true, THREE.ClampToEdgeWrapping)));
  }

  // Soft radial glow sprite for sun flare / sparkles / dust
  const [glC, gl] = makeCanvas(128, 128);
  const grad = gl.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(255,250,230,0.75)');
  grad.addColorStop(0.5, 'rgba(255,210,120,0.22)');
  grad.addColorStop(1, 'rgba(255,160,40,0)');
  gl.fillStyle = grad;
  gl.fillRect(0, 0, 128, 128);
  const glowSprite = new THREE.CanvasTexture(glC);
  glowSprite.colorSpace = THREE.SRGBColorSpace;
  all.push(glowSprite);

  return {
    grassTop,
    grassSide,
    dirt,
    stone,
    stoneBump,
    deepslate,
    cobble,
    moss,
    oakLogSide,
    oakLogTop,
    birchLogSide,
    oakLeaves,
    spruceLeaves,
    oakPlanks,
    emeraldOre,
    emeraldOreEmissive,
    emeraldBlock,
    emeraldBlockEmissive,
    diamondOre,
    diamondOreEmissive,
    craftingTop,
    craftingSide,
    furnaceFront,
    furnaceFrontEmissive,
    lanternSide,
    lanternEmissive,
    obsidian,
    water,
    lava,
    vine,
    diamondArmorPlate,
    diamondArmorBump,
    diamondArmorRough,
    diamondHelmetFront,
    diamondChestFront,
    creeperBody,
    creeperFace,
    zombieSkin,
    zombieFace,
    zombieShirt,
    cracks,
    glowSprite,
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
        const d = (rand() - 0.5) * 14;
        ctx.fillStyle = shade(base, d);
        ctx.fillRect(x + px, y + py, 1, 1);
      }
    }
  };

  // Head base (8x8 faces: top 8,0; bottom 16,0; right 0,8; front 8,8; left 16,8; back 24,8)
  fillNoisyRect(8, 0, 8, 8, preset.hair, 1);
  fillNoisyRect(16, 0, 8, 8, preset.skinShadow, 2);
  fillNoisyRect(0, 8, 8, 8, preset.skin, 3);
  fillNoisyRect(8, 8, 8, 8, preset.skin, 4);
  fillNoisyRect(16, 8, 8, 8, preset.skin, 5);
  fillNoisyRect(24, 8, 8, 8, preset.hair, 6);

  // Hair cap on sides & stylish bangs on front
  fillNoisyRect(0, 8, 8, 3, preset.hair, 7);
  fillNoisyRect(0, 11, 2, 3, preset.hair, 8);
  fillNoisyRect(16, 8, 8, 3, preset.hair, 9);
  fillNoisyRect(22, 11, 2, 3, preset.hair, 10);
  fillNoisyRect(8, 8, 8, 2, preset.hair, 11);
  ctx.fillStyle = preset.hair;
  ctx.fillRect(8, 10, 2, 1);
  ctx.fillRect(14, 10, 2, 1);
  ctx.fillRect(11, 10, 2, 1);
  ctx.fillStyle = preset.hairHighlight;
  ctx.fillRect(9, 8, 2, 1);
  ctx.fillRect(13, 9, 1, 1);
  ctx.fillRect(10, 2, 3, 2);

  // Eyes (2x1 crisp white + colored iris, at front y=12)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(9, 12, 1, 1);
  ctx.fillRect(14, 12, 1, 1);
  ctx.fillStyle = preset.eyes;
  ctx.fillRect(10, 12, 1, 1);
  ctx.fillRect(13, 12, 1, 1);
  // Subtle nose & mouth shade
  ctx.fillStyle = preset.skinShadow;
  ctx.fillRect(11, 13, 2, 1);
  ctx.fillStyle = shade(preset.skinShadow, -22);
  ctx.fillRect(11, 14, 2, 1);

  // Torso (front 20,20 8x12, back 32,20 8x12, sides 16,20 & 28,20 4x12, top 20,16 8x4, bot 28,16 8x4)
  fillNoisyRect(16, 16, 24, 16, preset.shirt, 12);
  ctx.fillStyle = preset.shirtAccent;
  ctx.fillRect(23, 20, 2, 10);
  ctx.fillRect(20, 29, 8, 1);
  ctx.fillStyle = preset.skin;
  ctx.fillRect(22, 20, 4, 2);

  // Right arm (40,16 16x16) & Left arm (32,48 16x16)
  fillNoisyRect(40, 16, 16, 16, preset.shirt, 13);
  fillNoisyRect(40, 28, 16, 4, preset.skin, 14);
  fillNoisyRect(32, 48, 16, 16, preset.shirt, 15);
  fillNoisyRect(32, 60, 16, 4, preset.skin, 16);

  // Right leg (0,16 16x16) & Left leg (16,48 16x16)
  fillNoisyRect(0, 16, 16, 12, preset.pants, 17);
  fillNoisyRect(0, 28, 16, 4, preset.boots, 18);
  fillNoisyRect(16, 48, 16, 12, preset.pants, 19);
  fillNoisyRect(16, 60, 16, 4, preset.boots, 20);

  return toPixelTexture(c, true, THREE.ClampToEdgeWrapping);
}

/** Rich pixel-stone metallic front face texture for 3D block letters */
export function createLogoFaceTexture(theme: ThemePreset): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, theme.logoTop);
  grad.addColorStop(0.45, theme.logoMid);
  grad.addColorStop(1, theme.logoBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Crisp 4x4 blocky pixel-grain overlay (Minecraft logo feel)
  const rand = mulberry32(777);
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      const v = rand();
      if (v > 0.72) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x, y, 4, 4);
      } else if (v < 0.24) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(x, y, 4, 4);
      }
    }
  }
  // Subtle blocky stone crack accents
  ctx.fillStyle = 'rgba(20,10,4,0.22)';
  ctx.fillRect(12, 16, 8, 2);
  ctx.fillRect(18, 18, 2, 6);
  ctx.fillRect(40, 38, 10, 2);
  ctx.fillRect(46, 40, 2, 8);
  ctx.fillRect(24, 48, 6, 2);

  // Subtle glossy horizontal shine band near top
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, 8, 64, 6);

  return toPixelTexture(c, true, THREE.RepeatWrapping);
}

/** High-DPI crisp cape texture */
export function createCapeTexture(hexColor: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 24);
  const rand = mulberry32(404);
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = shade(hexColor, (rand() - 0.5) * 18);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  // Golden heroic trim border & subtle diamond emblem
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, 16, 1);
  ctx.fillRect(0, 22, 16, 2);
  ctx.fillRect(0, 0, 1, 24);
  ctx.fillRect(15, 0, 1, 24);
  // Subtle centered diamond crest
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(7, 7, 2, 8);
  ctx.fillRect(6, 9, 4, 4);
  ctx.fillRect(5, 10, 6, 2);
  ctx.fillStyle = shade(hexColor, -35);
  ctx.fillRect(7, 10, 2, 2);

  return toPixelTexture(c, true, THREE.ClampToEdgeWrapping);
}
