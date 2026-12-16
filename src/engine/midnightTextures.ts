import * as THREE from 'three';
import { mulberry32 } from '../data/timeline';
import { SKIN_PRESETS, type SkinPreset, type SkinPresetId, type ThemePreset } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function finishTex(
  canvas: HTMLCanvasElement,
  srgb = true,
  wrap: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = wrap;
  t.wrapT = wrap;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, w?: number, h?: number): void;
function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void;
function px(ctx: CanvasRenderingContext2D, x: number, y: number, a: string | number, b: number = 1, c: number | string = 1): void {
  if (typeof a === 'string') {
    ctx.fillStyle = a;
    ctx.fillRect(x, y, b, typeof c === 'number' ? c : 1);
  } else {
    ctx.fillStyle = String(c);
    ctx.fillRect(x, y, a, b);
  }
}

function paintGrid(ctx: CanvasRenderingContext2D, rows: string[], pal: Record<string, string>): void {
  for (let y = 0; y < rows.length; y++) {
    const r = rows[y];
    for (let x = 0; x < r.length; x++) {
      const col = pal[r[x]];
      if (col) px(ctx, x, y, col);
    }
  }
}

export interface MidnightTexturePack {
  // Snowy taiga & foliage
  spruceLogSide: THREE.CanvasTexture;
  spruceLogTop: THREE.CanvasTexture;
  strippedSpruce: THREE.CanvasTexture;
  sprucePlanks: THREE.CanvasTexture;
  spruceTrapdoor: THREE.CanvasTexture;
  darkOakPlanks: THREE.CanvasTexture;
  spruceLeaves: THREE.CanvasTexture;
  snowBlock: THREE.CanvasTexture;
  snowGrassSide: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  fern: THREE.CanvasTexture;
  tallFernBottom: THREE.CanvasTexture;
  tallFernTop: THREE.CanvasTexture;

  // Stone & structure
  stone: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  deepslate: THREE.CanvasTexture;
  deepslateBricks: THREE.CanvasTexture;
  obsidian: THREE.CanvasTexture;
  ironBlock: THREE.CanvasTexture;

  // Vanilla storytelling props
  observerFront: THREE.CanvasTexture;
  observerSide: THREE.CanvasTexture;
  observerTop: THREE.CanvasTexture;
  observerBack: THREE.CanvasTexture;
  observerBackLit: THREE.CanvasTexture;
  lanternSide: THREE.CanvasTexture;
  lanternEmissive: THREE.CanvasTexture;
  lanternTop: THREE.CanvasTexture;
  redstoneDust: THREE.CanvasTexture;
  redstoneTorch: THREE.CanvasTexture;
  redstoneTorchEmissive: THREE.CanvasTexture;
  ceilingLamp: THREE.CanvasTexture;
  ceilingFrame: THREE.CanvasTexture;

  // Sky & particles
  moon: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;

  dispose: () => void;
}

export function createMidnightTextures(): MidnightTexturePack {
  const all: THREE.CanvasTexture[] = [];
  const reg = (c: HTMLCanvasElement, srgb = true, wrap: THREE.Wrapping = THREE.RepeatWrapping) => {
    const t = finishTex(c, srgb, wrap);
    all.push(t);
    return t;
  };

  // 1. Spruce log side (deep chocolate-umber vertical Jappa bark ridges)
  const spruceLogSide = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(101);
    const shades = ['#1e130a', '#26180d', '#2e1d10', '#382414', '#412a18'];
    for (let x = 0; x < 16; x++) {
      const ridge = (x % 4 === 0) ? -1 : (x % 4 === 2) ? 1 : 0;
      for (let y = 0; y < 16; y++) {
        const knot = Math.sin(y * 0.9 + x * 1.7) * 0.5;
        const idx = Math.max(0, Math.min(4, Math.floor(2 + ridge + knot + (r() - 0.5) * 1.2)));
        px(ctx, x, y, shades[idx]);
      }
    }
    return reg(c);
  })();

  // 2. Spruce log top (concentric wood rings)
  const spruceLogTop = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(102);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const edge = Math.min(x, y, 15 - x, 15 - y);
        if (edge === 0) px(ctx, x, y, '#24160b');
        else if (edge === 1) px(ctx, x, y, '#322012');
        else {
          const d = Math.hypot(x - 7.5, y - 7.5);
          const ring = Math.floor(d) % 2 === 0;
          px(ctx, x, y, ring ? (r() > 0.4 ? '#6e4e2d' : '#634527') : (r() > 0.4 ? '#7c5934' : '#583d21'));
        }
      }
    }
    return reg(c);
  })();

  // 3. Stripped spruce log (warm rich vertical wood grain — iconic table post in image-1!)
  const strippedSpruce = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(103);
    const shades = ['#5a3d20', '#694827', '#78542e', '#865f36', '#92693d'];
    for (let x = 0; x < 16; x++) {
      const streak = x % 3 === 0 ? -0.7 : x % 3 === 1 ? 0.5 : 0;
      for (let y = 0; y < 16; y++) {
        const idx = Math.max(0, Math.min(4, Math.round(2.1 + streak + (r() - 0.5) * 1.2)));
        px(ctx, x, y, shades[idx]);
      }
    }
    return reg(c);
  })();

  // 4. Spruce planks (authentic 4-row Jappa horizontal planks with dark seams)
  const sprucePlanks = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(104);
    const shades = ['#52371d', '#614223', '#6e4c2a', '#7c5631', '#886038'];
    const joints = [5, 12, 2, 10];
    for (let row = 0; row < 4; row++) {
      const y0 = row * 4;
      for (let dy = 0; dy < 4; dy++) {
        for (let x = 0; x < 16; x++) {
          if (dy === 3 || x === joints[row]) {
            px(ctx, x, y0 + dy, '#3c2713');
          } else if (dy === 0) {
            px(ctx, x, y0 + dy, shades[Math.min(4, 2 + Math.floor(r() * 3))]);
          } else {
            px(ctx, x, y0 + dy, shades[Math.floor(r() * 4)]);
          }
        }
      }
    }
    return reg(c);
  })();

  // 5. Spruce trapdoor (solid plank panel with outer frame bevel & iron rivets — image-1 tabletop!)
  const spruceTrapdoor = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.drawImage(sprucePlanks.image as HTMLCanvasElement, 0, 0);
    // Darker recessed perimeter groove
    for (let i = 0; i < 16; i++) {
      px(ctx, i, 0, '#4a3119');
      px(ctx, i, 15, '#3b2511');
      px(ctx, 0, i, '#4a3119');
      px(ctx, 15, i, '#3b2511');
      if (i > 1 && i < 14) {
        px(ctx, i, 2, '#412b15');
        px(ctx, i, 13, '#412b15');
        px(ctx, 2, i, '#412b15');
        px(ctx, 13, i, '#412b15');
      }
    }
    // Small dark iron bolt plates
    px(ctx, 3, 1, '#505256', 2, 1);
    px(ctx, 11, 1, '#505256', 2, 1);
    px(ctx, 3, 14, '#505256', 2, 1);
    px(ctx, 11, 14, '#505256', 2, 1);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  // 6. Dark oak planks (deep moody espresso wood for chair & room accent)
  const darkOakPlanks = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(106);
    const shades = ['#25170c', '#2e1d0f', '#382413', '#422a17'];
    const joints = [7, 14, 4, 11];
    for (let row = 0; row < 4; row++) {
      const y0 = row * 4;
      for (let dy = 0; dy < 4; dy++) {
        for (let x = 0; x < 16; x++) {
          if (dy === 3 || x === joints[row]) px(ctx, x, y0 + dy, '#180e07');
          else px(ctx, x, y0 + dy, shades[Math.floor(r() * shades.length)]);
        }
      }
    }
    return reg(c);
  })();

  // 7. Spruce leaves (CRITICAL: feathery vanilla cutout needles with ~34% transparent gaps so moon god-rays slice right through!)
  const spruceLeaves = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const pal: Record<string, string> = {
      d: '#1b2b1e',
      m: '#273d2b',
      l: '#345039',
      h: '#426447',
    };
    const rows = [
      '.dm.lmd..dml.md.',
      'dmhl.mdmdh.ldmhl',
      'md.dmh.lmd.dmh.d',
      '.lmd.dml.hlm.dml',
      'dm.hldm..dm.hldm',
      'hldm.d.lmdm.d.lm',
      'd.lmdmhl.d.lmdmh',
      '.dm.h.lmd.dm.h.l',
      'mdhl.dm.lmdhl.dm',
      'd.dmlh.md.dmlh.m',
      '.lmd.dmhl.md.dmh',
      'dmh.lmd.dmh.lmd.',
      'md.dm.hlmd.dm.hl',
      '.dml.d.m.dml.d.m',
      'hlmd.mdhl.md.mdh',
      '.dm.lmd..dm.lmd.',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c);
  })();

  // 8. Snow block (clean frosty pale-ice vanilla Jappa snow with crisp subtle grain)
  const snowBlock = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(108);
    const shades = ['#d5e2ee', '#dee9f3', '#e6eff7', '#edf4fa', '#f3f8fc'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const w = Math.sin(x * 0.55 + y * 0.35) * 0.6;
        const idx = Math.max(0, Math.min(4, Math.round(2.4 + w + (r() - 0.5) * 1.1)));
        px(ctx, x, y, shades[idx]);
      }
    }
    return reg(c);
  })();

  // 9. Dirt
  const dirt = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(109);
    const shades = ['#493220', '#563c27', '#62452d', '#6e4e34', '#3d2a1b'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        px(ctx, x, y, shades[Math.floor(r() * shades.length)]);
      }
    }
    return reg(c);
  })();

  // 10. Snowy grass side (jagged frosty white snow lip over muted earthy dirt)
  const snowGrassSide = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.drawImage(dirt.image as HTMLCanvasElement, 0, 0);
    const lip = [3, 4, 3, 2, 3, 5, 4, 3, 2, 4, 3, 4, 5, 3, 2, 4];
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < lip[x]; y++) {
        px(ctx, x, y, y === lip[x] - 1 ? '#bfd2e3' : y === 0 ? '#eef5fb' : '#dce8f2');
      }
    }
    return reg(c);
  })();

  // 11. Vanilla taiga fern (alpha cutout — iconic silhouette in bottom-left of image-2!)
  const fern = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const pal: Record<string, string> = {
      d: '#1d3224',
      m: '#2b4934',
      l: '#3a6045',
      h: '#4c7958',
    };
    const rows = [
      '................',
      '.......hl.......',
      '......lmlh......',
      '....h.dmm.h.....',
      '...lm.mdm.ml....',
      '..hmdhmdmhdmh...',
      '.lmdmmdmmdmdml..',
      '..dmd.mdm.dmd...',
      '.hmdmhmdmhmdmh..',
      'lmdmmdmdmdmmdml.',
      '.ddmd.mdm.dmdd..',
      '..lmdhmdmhdml...',
      '...dmmmdmmmd....',
      '....dmdmdmd.....',
      '.....ddmdd......',
      '......dmd.......',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  const tallFernBottom = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.drawImage(fern.image as HTMLCanvasElement, 0, -2, 16, 18);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  const tallFernTop = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const pal: Record<string, string> = { d: '#1d3224', m: '#2b4934', l: '#3a6045', h: '#52825e' };
    const rows = [
      '................',
      '................',
      '.......h........',
      '......hlh.......',
      '.....lmmlh......',
      '....hmdmdmh.....',
      '...lmmdmmdml....',
      '....dmdmdmd.....',
      '...hmdmdmdmh....',
      '..lmmdmdmdmml...',
      '...dm.mdm.md....',
      '..hmdhmdmhdmh...',
      '.lmdmmdmmdmdml..',
      '..dmd.mdm.dmd...',
      '...lmdmdmdml....',
      '....dmdmdmd.....',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  // 12. Stone / Cobble / Deepslate / Obsidian / Iron
  const stone = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(112);
    const s = ['#4e5359', '#5a6066', '#656c73', '#70777f', '#44494e'];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(ctx, x, y, s[Math.floor(r() * s.length)]);
    return reg(c);
  })();

  const cobble = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const pal: Record<string, string> = { k: '#2d3136', d: '#43484e', m: '#575d64', l: '#6b727a', h: '#7c848d' };
    const rows = [
      'kmmmkkllllkkmmmk',
      'mhhmklhhmlkmmlhm',
      'mddmkmlmdmkmdmdm',
      'kkkkdkkkkkkddkkk',
      'klllkmmmmkllllmk',
      'lhmlkmhhmklhmmlm',
      'lmdmkmdmdkmdmddm',
      'kkkkkdkkkkkkdkkk',
      'kmmmmklllkmmmmkk',
      'kmhhmklhmkmlhhmk',
      'kmdmdkmddkmdmddk',
      'dkkkkkdkkkdkkkkk',
      'klllmkmmmmklllkm',
      'klhmlkmhhmklhmkm',
      'kmddmkmdmdkmdmkm',
      'kkkkkkdkkkkdkkkk',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c);
  })();

  const deepslate = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(114);
    const s = ['#26292e', '#2f3339', '#383d45', '#414650', '#1e2126'];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(ctx, x, y, s[Math.floor(r() * s.length)]);
    return reg(c);
  })();

  const deepslateBricks = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.drawImage(deepslate.image as HTMLCanvasElement, 0, 0);
    for (let row = 0; row < 4; row++) {
      const y0 = row * 4;
      px(ctx, 0, y0 + 3, '#17191d', 16, 1);
      const j = row % 2 === 0 ? 7 : 3;
      px(ctx, j, y0, '#17191d', 1, 4);
      px(ctx, (j + 8) % 16, y0, '#17191d', 1, 4);
    }
    return reg(c);
  })();

  const obsidian = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const r = mulberry32(116);
    const s = ['#0d0a14', '#140f1f', '#1c152b', '#261d3a', '#09070e'];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(ctx, x, y, s[Math.floor(r() * s.length)]);
    return reg(c);
  })();

  const ironBlock = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 0, 0, '#9aa1a8', 16, 16);
    px(ctx, 0, 0, '#6e747a', 16, 1);
    px(ctx, 0, 15, '#595e63', 16, 1);
    px(ctx, 0, 0, '#6e747a', 1, 16);
    px(ctx, 15, 0, '#595e63', 1, 16);
    px(ctx, 1, 1, '#bcc3ca', 14, 1);
    px(ctx, 1, 1, '#bcc3ca', 1, 14);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  // 13. Vanilla Minecraft OBSERVER block (iconic prop from image-2!)
  const observerFront = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const pal: Record<string, string> = {
      k: '#1c1e22',
      d: '#36393f',
      m: '#50545c',
      l: '#6c717b',
      h: '#868c96',
      w: '#a6adb8',
      e: '#121316',
    };
    const rows = [
      'kkkkkkkkkkkkkkkk',
      'kddddddddddddddk',
      'kdmmmmmmmmmmmmmk',
      'kdmllllllllllmmk',
      'kdmlhhhhhhhhllmk',
      'kdmleeemmmleelmk',
      'kdmleeemmmleelmk',
      'kdmlhllhlllhhmmk',
      'kdmlhlmllmmhlmmk',
      'kdmlhllmmllhlmmk',
      'kdmlhheeeeehlmmk',
      'kdmlhheeeehhlmmk',
      'kdmllllllllllmmk',
      'kdmmddddddddmmmk',
      'kddddddddddddddk',
      'kkkkkkkkkkkkkkkk',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  const observerSide = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.drawImage(deepslate.image as HTMLCanvasElement, 0, 0);
    // Dark iron frame + central recessed mechanical stripe
    px(ctx, 0, 0, '#1e2024', 16, 1);
    px(ctx, 0, 15, '#1e2024', 16, 1);
    px(ctx, 0, 0, '#1e2024', 1, 16);
    px(ctx, 15, 0, '#1e2024', 1, 16);
    px(ctx, 1, 2, '#4e535b', 14, 2);
    px(ctx, 1, 12, '#4e535b', 14, 2);
    px(ctx, 2, 6, '#1f2226', 12, 4);
    px(ctx, 3, 7, '#646a73', 10, 2);
    px(ctx, 2, 2, '#7b818c', 2, 2);
    px(ctx, 12, 2, '#7b818c', 2, 2);
    px(ctx, 2, 12, '#7b818c', 2, 2);
    px(ctx, 12, 12, '#7b818c', 2, 2);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  const observerTop = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.drawImage(deepslate.image as HTMLCanvasElement, 0, 0);
    px(ctx, 0, 0, '#1c1e22', 16, 2);
    px(ctx, 0, 14, '#1c1e22', 16, 2);
    px(ctx, 0, 0, '#1c1e22', 2, 16);
    px(ctx, 14, 0, '#1c1e22', 2, 16);
    // Iconic top stone chevron arrow pointing to -Z (back redstone output)
    const pal: Record<string, string> = { l: '#737984', h: '#9aa1ad' };
    const rows = [
      '................',
      '................',
      '.......hh.......',
      '......hllh......',
      '.....hllllh.....',
      '....hllllllh....',
      '...hllhhhhllh...',
      '......hllh......',
      '......hllh......',
      '......hllh......',
      '......hllh......',
      '......hhhh......',
      '................',
      '................',
      '................',
      '................',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  const makeObserverBack = (lit: boolean) => {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.drawImage(cobble.image as HTMLCanvasElement, 0, 0);
    px(ctx, 0, 0, '#1c1e22', 16, 1);
    px(ctx, 0, 15, '#1c1e22', 16, 1);
    px(ctx, 0, 0, '#1c1e22', 1, 16);
    px(ctx, 15, 0, '#1c1e22', 1, 16);
    // Central redstone output socket
    px(ctx, 5, 5, '#1a1c20', 6, 6);
    px(ctx, 6, 6, lit ? '#ff2438' : '#4a1218', 4, 4);
    px(ctx, 7, 7, lit ? '#ff9ea8' : '#7a1f28', 2, 2);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  };
  const observerBack = makeObserverBack(false);
  const observerBackLit = makeObserverBack(true);

  // 14. Vanilla Lantern (iron frame + warm glowing amber glass)
  const makeLantern = (emissiveOnly: boolean) => {
    const [c, ctx] = makeCanvas(16, 16);
    if (!emissiveOnly) {
      px(ctx, 0, 0, '#272c33', 16, 16);
      px(ctx, 1, 1, '#3b424c', 14, 14);
      px(ctx, 2, 2, '#1d2126', 12, 12);
    } else {
      px(ctx, 0, 0, '#000000', 16, 16);
    }
    // Glowing candle glass panes
    px(ctx, 3, 3, '#ff9824', 10, 10);
    px(ctx, 4, 4, '#ffbf52', 8, 8);
    px(ctx, 6, 5, '#fff0c2', 4, 5);
    px(ctx, 7, 6, '#ffffff', 2, 3);
    // Crisp dark iron corner bars & cross rib
    px(ctx, 3, 3, emissiveOnly ? '#000000' : '#23282e', 1, 10);
    px(ctx, 12, 3, emissiveOnly ? '#000000' : '#23282e', 1, 10);
    px(ctx, 3, 7, emissiveOnly ? '#000000' : '#23282e', 10, 1);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  };
  const lanternSide = makeLantern(false);
  const lanternEmissive = makeLantern(true);
  const lanternTop = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 0, 0, '#2a3038', 16, 16);
    px(ctx, 2, 2, '#3d4550', 12, 12);
    px(ctx, 5, 5, '#1e2329', 6, 6);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  // 15. Redstone dust powder line mask (white pixels tinted by material color/emissive)
  const redstoneDust = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const pal: Record<string, string> = { h: '#ffffff', m: '#cfcfcf', d: '#888888' };
    const rows = [
      '......mhhm......',
      '.....mhhhhd.....',
      '......dhhm......',
      '.....mhhhhm.....',
      '......mhhd......',
      '.....dhhhhm.....',
      '....mhhhhhhd....',
      '.....mhhhhm.....',
      '......mhhm......',
      '.....mhhhhd.....',
      '......dhhm......',
      '.....mhhhhm.....',
      '......mhhd......',
      '.....mhhhhm.....',
      '......mhhm......',
      '......dhhm......',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c);
  })();

  // 16. Redstone torch
  const makeRedstoneTorch = (emissiveOnly: boolean) => {
    const [c, ctx] = makeCanvas(4, 12);
    if (!emissiveOnly) {
      px(ctx, 1, 4, '#5a3d22', 2, 8);
      px(ctx, 1, 7, '#432c16', 1, 3);
    } else {
      px(ctx, 0, 0, '#000000', 4, 12);
    }
    px(ctx, 0, 0, '#c81422', 4, 4);
    px(ctx, 1, 0, '#ff3040', 2, 3);
    px(ctx, 1, 1, '#ffd0d4', 2, 1);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  };
  const redstoneTorch = makeRedstoneTorch(false);
  const redstoneTorchEmissive = makeRedstoneTorch(true);

  // 17. Recessed warm-white ceiling lamp (image-1 exact look!)
  const ceilingLamp = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 0, 0, '#e6dcc8', 16, 16);
    px(ctx, 1, 1, '#f7f0e2', 14, 14);
    px(ctx, 2, 2, '#fffaf0', 12, 12);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  const ceilingFrame = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    px(ctx, 0, 0, '#544a3c', 16, 16);
    px(ctx, 1, 1, '#6b5e4c', 14, 14);
    px(ctx, 2, 2, '#3d352a', 12, 12);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  // 18. Crisp vanilla Minecraft full moon (white + pale ice-blue craters — image-2 exact!)
  const moon = (() => {
    const [c, ctx] = makeCanvas(16, 16);
    const pal: Record<string, string> = {
      w: '#ffffff',
      p: '#eef5ff',
      b: '#d4e6ff',
      s: '#b6d2fa',
    };
    const rows = [
      'ppppwwwwwwwwpppp',
      'pwwwwwwwwwwwwwwp',
      'wwwppwwwwwwbbwww',
      'wwppwwwwwwbssbww',
      'wwwwwwwwwwwbbwww',
      'wwwwwwwwwwwwwwww',
      'wwwwwwwwwwwwwppw',
      'wwbwwwwwwwwwwwpp',
      'wwbbwwwwwwwwwwww',
      'wwwbwwwwwwppwwww',
      'wwwwwwwwwpbbpwww',
      'wwwwwwwwwpbbpwww',
      'wwwwwpwwwwppwwww',
      'wwwppbwwwwwwwwww',
      'pwwwwwwwwwwwwwwp',
      'ppppwwwwwwwwpppp',
    ];
    paintGrid(ctx, rows, pal);
    return reg(c, true, THREE.ClampToEdgeWrapping);
  })();

  // 19. Soft procedural mist puff (smooth linear filter for velvety drifting forest fog in image-2!)
  const mistPuff = (() => {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.imageSmoothingEnabled = true;
    const r = mulberry32(201);
    for (let i = 0; i < 26; i++) {
      const cx = 42 + r() * 172;
      const cy = 28 + r() * 72;
      const rad = 28 + r() * 52;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      const a = 0.08 + r() * 0.09;
      g.addColorStop(0, `rgba(170, 206, 245, ${a})`);
      g.addColorStop(0.55, `rgba(110, 160, 218, ${a * 0.45})`);
      g.addColorStop(1, 'rgba(60, 105, 165, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);
    }
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    all.push(t);
    return t;
  })();

  // 20. Soft radial glow sprite (moon halo + lantern halo + dust mote)
  const softGlow = (() => {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.imageSmoothingEnabled = true;
    const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(220,238,255,0.58)');
    g.addColorStop(0.55, 'rgba(130,180,245,0.16)');
    g.addColorStop(1, 'rgba(70,120,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    all.push(t);
    return t;
  })();

  return {
    spruceLogSide,
    spruceLogTop,
    strippedSpruce,
    sprucePlanks,
    spruceTrapdoor,
    darkOakPlanks,
    spruceLeaves,
    snowBlock,
    snowGrassSide,
    dirt,
    fern,
    tallFernBottom,
    tallFernTop,
    stone,
    cobble,
    deepslate,
    deepslateBricks,
    obsidian,
    ironBlock,
    observerFront,
    observerSide,
    observerTop,
    observerBack,
    observerBackLit,
    lanternSide,
    lanternEmissive,
    lanternTop,
    redstoneDust,
    redstoneTorch,
    redstoneTorchEmissive,
    ceilingLamp,
    ceilingFrame,
    moon,
    mistPuff,
    softGlow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

/**
 * Generates an authentic, moody 64x64 Minecraft SMP player skin for Ayrux:
 * - Sleek hooded midnight jacket/cloak with crisp pixel shading & subtle ribbed sleeve bands
 * - Deep shadowed face inside hood (3D recessed glowing eye sockets are mounted by MidnightHeroRig)
 * - Outer 2nd-layer hair fringe & hood wrap (UV 32..63, 0..15) for real silhouette depth!
 * - Skin palms/dark gloved bottom caps painted properly (no stray UV leaks)
 */
export function createMidnightSkinTexture(presetId: SkinPresetId): THREE.CanvasTexture {
  const preset: SkinPreset = SKIN_PRESETS[presetId] ?? SKIN_PRESETS['hero-classic'];
  const [c, ctx] = makeCanvas(64, 64);
  const r = mulberry32(presetId.charCodeAt(0) * 97 + 19);

  const hood = preset.hair;
  const hoodHi = preset.hairHighlight;
  const coat = preset.shirt;
  const accent = preset.shirtAccent;
  const pants = preset.pants;
  const boots = preset.boots;
  const skin = preset.skin;
  const skinSh = preset.skinShadow;
  const darkBand = '#100e1c';

  const fillBox = (u: number, v: number, w: number, h: number, d: number, col: string) => {
    px(ctx, u + d, v, w, d, col);
    px(ctx, u + d + w, v, w, d, col);
    px(ctx, u, v + d, d * 2 + w * 2, h, col);
  };

  // --- Base Head (0, 0, 8, 8, 8) ---
  fillBox(0, 0, 8, 8, 8, hood);
  // Subtle woven hood shading on top/sides/back (organic mottled matte fabric, no bright stripe lines!)
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (r() > 0.78) px(ctx, 8 + x, y, hoodHi);
      else if (r() < 0.16) px(ctx, 8 + x, y, '#292547');
      if (y === 0 || y === 7) {
        px(ctx, x, 8 + y, darkBand);
        px(ctx, 16 + x, 8 + y, darkBand);
        px(ctx, 24 + x, 8 + y, darkBand);
      }
      if (r() > 0.8) px(ctx, 24 + x, 8 + y, hoodHi);
    }
  }
  // Front face (8..15, 8..15): deeply shadowed skin under hood rim, dark mask/eye cavity band
  px(ctx, 8, 8, 8, 8, skinSh);
  px(ctx, 9, 10, 6, 5, skin);
  // Hood inner shadow along top 2 rows & cheeks
  px(ctx, 8, 8, 8, 2, hood);
  px(ctx, 8, 10, 1, 6, hood);
  px(ctx, 15, 10, 1, 6, hood);
  px(ctx, 9, 10, 6, 1, darkBand);
  // Dark recessed socket backing rows (y=11..12) — matches 3D recessed eye sockets
  px(ctx, 9, 11, 6, 2, '#07060b');
  // Subtle shadowed chin/scarf collar at bottom row
  px(ctx, 9, 15, 6, 1, darkBand);
  px(ctx, 11, 14, 2, 1, skinSh);

  // --- 2nd-Layer Hat / Hood & Hair Fringe (32, 0, 8, 8, 8) ---
  fillBox(32, 0, 8, 8, 8, hood);
  // Subtle dark border on hood top (clean solid matte fabric, no bright dots!)
  px(ctx, 40, 0, 8, 1, '#262242');
  px(ctx, 40, 7, 8, 1, darkBand);
  px(ctx, 40, 0, 1, 8, '#262242');
  px(ctx, 47, 0, 1, 8, '#262242');
  // Carve open front face opening (40..47, 8..15) so the shadowed recessed face peeks out!
  ctx.clearRect(41, 10, 6, 5);
  // Tousled asymmetric 2nd-layer hair/hood overhang right over the brow
  px(ctx, 40, 8, 8, 2, hood);
  px(ctx, 41, 8, 2, 1, hoodHi);
  px(ctx, 45, 8, 2, 1, hoodHi);
  px(ctx, 41, 10, 2, 1, hood);
  px(ctx, 44, 10, 1, 1, hood);
  px(ctx, 46, 10, 1, 1, hood);
  // Thin dark scarf rim along chin & outer hood cheeks
  px(ctx, 40, 10, 1, 6, hood);
  px(ctx, 47, 10, 1, 6, hood);
  px(ctx, 40, 15, 8, 1, darkBand);
  px(ctx, 42, 15, 4, 1, accent);

  // --- Torso (16, 16, 8, 12, 4) ---
  fillBox(16, 16, 8, 12, 4, coat);
  // Subtle ribbed front coat seam, layered lapels & scarf/accent
  px(ctx, 20, 20, 8, 2, darkBand);
  px(ctx, 22, 20, 4, 1, accent);
  px(ctx, 23, 21, 2, 11, darkBand);
  px(ctx, 22, 22, 1, 8, hoodHi);
  px(ctx, 25, 22, 1, 8, hoodHi);
  // Subtle muted belt near waist
  px(ctx, 16, 29, 24, 2, darkBand);
  px(ctx, 23, 29, 2, 2, accent);
  // Subtle pixel grain
  for (let y = 20; y < 32; y++) {
    for (let x = 20; x < 28; x++) {
      if (r() > 0.85 && x !== 23 && x !== 24 && y !== 29 && y !== 30) px(ctx, x, y, hoodHi);
    }
  }
  // Back subtle hoodie seam
  px(ctx, 32, 20, 8, 2, darkBand);
  px(ctx, 35, 22, 2, 7, hoodHi);

  // --- Right Arm (40, 16, 4, 12, 4) & Left Arm (32, 48, 4, 12, 4) ---
  const paintArm = (u: number, v: number) => {
    fillBox(u, v, 4, 12, 4, coat);
    // Clean shoulder highlight
    px(ctx, u, v + 4, 16, 1, hoodHi);
    // Crisp dark horizontal sleeve bands (echoing the banded bent-arm silhouettes in image-1!)
    px(ctx, u, v + 7, 16, 1, darkBand);
    px(ctx, u, v + 11, 16, 1, darkBand);
    px(ctx, u, v + 12, 16, 1, accent);
    // Sleek dark gloved hand & palm cap (cohesive with banded midnight sleeves like image-1!)
    px(ctx, u, v + 13, 16, 3, '#1f1c2e');
    px(ctx, u, v + 15, 16, 1, '#161424');
    px(ctx, u + 8, v, 4, 4, '#242038');
  };
  paintArm(40, 16);
  paintArm(32, 48);

  // --- Right Leg (0, 16, 4, 12, 4) & Left Leg (16, 48, 4, 12, 4) ---
  const paintLeg = (u: number, v: number) => {
    fillBox(u, v, 4, 12, 4, pants);
    px(ctx, u, v + 8, 16, 1, darkBand);
    px(ctx, u, v + 12, 16, 4, boots);
    px(ctx, u + 4, v + 12, 4, 1, accent);
    px(ctx, u + 8, v, 4, 4, '#0c0b12');
  };
  paintLeg(0, 16);
  paintLeg(16, 48);

  return finishTex(c, true, THREE.ClampToEdgeWrapping);
}

/** Sleek dark matte Minecraft cloak cape (deep charcoal with subtle accent trim) */
export function createMidnightCapeTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 24);
  px(ctx, 0, 0, baseHex, 16, 24);
  // Subtle dark border & accent thread
  px(ctx, 0, 0, '#09080f', 16, 1);
  px(ctx, 0, 23, '#09080f', 16, 1);
  px(ctx, 0, 0, '#09080f', 1, 24);
  px(ctx, 15, 0, '#09080f', 1, 24);
  px(ctx, 1, 21, accentHex, 14, 1);
  // Minimalist geometric AYRUX diamond rune centered subtly on the back
  px(ctx, 7, 8, accentHex, 2, 1);
  px(ctx, 6, 9, accentHex, 1, 4);
  px(ctx, 9, 9, accentHex, 1, 4);
  px(ctx, 7, 13, accentHex, 2, 1);
  px(ctx, 7, 10, '#e5e7eb', 2, 2);
  return finishTex(c, true, THREE.ClampToEdgeWrapping);
}

/** Sleek frosted stone/quartz Minecraft front face texture for the minimalist 3D AYRUX title */
export function createMidnightLogoFaceTexture(theme: ThemePreset): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const r = mulberry32(777);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, theme.logoTop);
  g.addColorStop(0.55, theme.logoMid);
  g.addColorStop(1, theme.logoBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle crisp 4x4 chiseled Minecraft stone block variation (understated, never noisy!)
  for (let by = 0; by < 16; by++) {
    for (let bx = 0; bx < 16; bx++) {
      const v = r();
      if (v > 0.72) {
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(bx * 4, by * 4, 4, 4);
      } else if (v < 0.28) {
        ctx.fillStyle = 'rgba(10,14,24,0.11)';
        ctx.fillRect(bx * 4, by * 4, 4, 4);
      }
    }
  }
  return finishTex(c, true, THREE.ClampToEdgeWrapping);
}
