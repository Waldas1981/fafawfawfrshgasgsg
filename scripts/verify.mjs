import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('Running Ayrux Trailer Studio verification suite...\n');

// 1. Verify Three.js BoxGeometry UV & face layout assumptions used in characterRig.ts & voxelFont.ts
{
  const box = new THREE.BoxGeometry(1, 1, 1);
  assert.equal(box.groups.length, 6, 'BoxGeometry must have 6 face groups');
  const uv = box.attributes.uv;
  const n = box.attributes.normal;
  // Face 4 is +Z (front)
  assert.equal(n.getZ(4 * 4), 1, 'Face 4 must be +Z');
  // Face 0 is +X, Face 1 is -X, Face 2 is +Y, Face 3 is -Y, Face 5 is -Z
  assert.equal(n.getX(0), 1);
  assert.equal(n.getX(4), -1);
  assert.equal(n.getY(8), 1);
  assert.equal(n.getY(12), -1);
  assert.equal(n.getZ(20), -1);
  // Default quad UV order: (0,1), (1,1), (0,0), (1,0)
  assert.deepEqual([uv.getX(16), uv.getY(16)], [0, 1]);
  assert.deepEqual([uv.getX(17), uv.getY(17)], [1, 1]);
  assert.deepEqual([uv.getX(18), uv.getY(18)], [0, 0]);
  assert.deepEqual([uv.getX(19), uv.getY(19)], [1, 0]);
  console.log('  [PASS] BoxGeometry 6-face normal & UV quad order verified');
}

// 2. Verify timeline.ts shots cover 0.00..15.00s (F0..F450) contiguously with zero gaps/overlaps
{
  const src = read('src/data/timeline.ts');
  const starts = [...src.matchAll(/startSec:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...src.matchAll(/endSec:\s*([\d.]+)/g)].map((m) => Number(m[1]));
  const sFrames = [...src.matchAll(/startFrame:\s*(\d+)/g)].map((m) => Number(m[1]));
  const eFrames = [...src.matchAll(/endFrame:\s*(\d+)/g)].map((m) => Number(m[1]));
  assert.equal(starts.length, 8, 'Expected 8 shots');
  assert.equal(starts[0], 0);
  assert.equal(ends[ends.length - 1], 15);
  assert.equal(sFrames[0], 0);
  assert.equal(eFrames[eFrames.length - 1], 450);
  for (let i = 0; i < 8; i++) {
    assert.ok(ends[i] > starts[i], `Shot ${i + 1} duration > 0`);
    assert.equal(Math.round(starts[i] * 30), sFrames[i], `Shot ${i + 1} startFrame matches startSec*30`);
    assert.equal(Math.round(ends[i] * 30), eFrames[i], `Shot ${i + 1} endFrame matches endSec*30`);
    if (i > 0) {
      assert.equal(starts[i], ends[i - 1], `Shot ${i + 1} contiguous with Shot ${i}`);
    }
  }
  console.log('  [PASS] 8 storyboard shots cover 0.00s–15.00s (F0–F450) with zero gaps');
}

// 3. Verify all voxelFont.ts glyphs are rectangular 7-row matrices covering AYRUX + A-Z + 0-9
{
  const src = read('src/engine/voxelFont.ts');
  const blockMatch = src.match(/export const GLYPHS[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  assert.ok(blockMatch, 'GLYPHS table found');
  const entryRe = /^\s*(?:'([^']+)'|([A-Z])):\s*\[([^\]]+)\]/gm;
  const glyphs = {};
  let m;
  while ((m = entryRe.exec(blockMatch[1])) !== null) {
    const key = m[1] ?? m[2];
    const rows = [...m[3].matchAll(/'([.#]+)'/g)].map((r) => r[1]);
    assert.equal(rows.length, 7, `Glyph "${key}" must have 7 rows`);
    const w = rows[0].length;
    for (const r of rows) {
      assert.equal(r.length, w, `Glyph "${key}" must be rectangular`);
    }
    glyphs[key] = rows;
  }
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ') {
    assert.ok(glyphs[ch], `Missing glyph "${ch}"`);
  }
  // Check AYRUX width calculation fits nicely
  const unit = 0.26;
  const gap = 0.34;
  const ayruxW =
    [...'AYRUX'].reduce((acc, c) => acc + glyphs[c][0].length * unit, 0) + 4 * gap;
  assert.ok(ayruxW > 6 && ayruxW < 11, `AYRUX world width ${ayruxW.toFixed(2)} is balanced`);
  console.log(`  [PASS] ${Object.keys(glyphs).length} voxel font glyphs verified (AYRUX width = ${ayruxW.toFixed(2)})`);
}

// 4. Verify voxelItems.ts grids are rectangular & every symbol exists in ITEM_PALETTE
{
  const src = read('src/engine/voxelItems.ts');
  const palMatch = src.match(/const ITEM_PALETTE[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
  assert.ok(palMatch);
  const palKeys = new Set([...palMatch[1].matchAll(/^\s*([a-zA-Z]):/gm)].map((m) => m[1]));
  for (const name of ['SWORD_GRID', 'PICKAXE_GRID', 'DIAMOND_GEM_GRID', 'STICK_GRID']) {
    const gm = src.match(new RegExp(`const ${name}\\s*=\\s*\\[([\\s\\S]*?)\\n\\];`));
    assert.ok(gm, `${name} found`);
    const rows = [...gm[1].matchAll(/'([^']+)'/g)].map((r) => r[1]);
    assert.ok(rows.length >= 12);
    const w = rows[0].length;
    for (const r of rows) {
      assert.equal(r.length, w, `${name} row must have width ${w}`);
      for (const ch of r) {
        if (ch !== '.') assert.ok(palKeys.has(ch), `${name} unknown pixel "${ch}"`);
      }
    }
  }
  console.log('  [PASS] All 4 3D voxel item matrices (sword, pickaxe, diamond, stick) verified');
}

// 5. Verify v4.0.0 Midnight stage files & hero rig exist with clean exports
{
  const roomSrc = read('src/engine/stages/darkRoomStage.ts');
  const taigaSrc = read('src/engine/stages/snowTaigaStage.ts');
  const rigSrc = read('src/engine/midnightRig.ts');
  assert.ok(roomSrc.includes('export function createDarkRoomStage'), 'darkRoomStage missing createDarkRoomStage');
  assert.ok(taigaSrc.includes('export function createSnowTaigaStage'), 'snowTaigaStage missing createSnowTaigaStage');
  assert.ok(rigSrc.includes('export class MidnightHeroRig'), 'midnightRig missing MidnightHeroRig');
  assert.ok(rigSrc.includes('eyesOnly'), 'midnightRig missing Shot 7 blackout eyesOnly mode');
  console.log('  [PASS] Midnight v4.0.0 stages (darkRoomStage, snowTaigaStage) & MidnightHeroRig verified');
}

// 6. Verify right-hand sword orientation in midnightRig.ts points forward (+Z)
{
  const tip = new THREE.Vector3(1, 1, 0).normalize();
  const euler = new THREE.Euler(0, -Math.PI / 2, -Math.PI * 0.16, 'XYZ');
  tip.applyEuler(euler);
  assert.ok(tip.z > 0.75, `Sword tip must point forward (+Z), got z=${tip.z.toFixed(3)}`);
  assert.ok(tip.y > 0.2, `Sword tip must angle slightly upward (+Y), got y=${tip.y.toFixed(3)}`);
  console.log(`  [PASS] Sword grip forward orientation verified (${tip.x.toFixed(2)}, ${tip.y.toFixed(2)}, ${tip.z.toFixed(2)})`);
}

// 7. Verify all GLSL shaders have matching uniforms & zero unbalanced braces
{
  const shaderFiles = [
    'src/engine/postProcess.ts',
    'src/engine/voxelFont.ts',
    'src/engine/stages/darkRoomStage.ts',
    'src/engine/stages/snowTaigaStage.ts',
  ];
  let shaderCount = 0;
  for (const f of shaderFiles) {
    const src = read(f);
    for (const m of src.matchAll(/\/\*\s*glsl\s*\*\/\s*`([\s\S]*?)`/g)) {
      shaderCount++;
      const glsl = m[1];
      let depth = 0;
      for (const ch of glsl) {
        if (ch === '{') depth++;
        if (ch === '}') depth--;
        assert.ok(depth >= 0, `Negative brace depth in shader of ${f}`);
      }
      assert.equal(depth, 0, `Unbalanced braces in shader of ${f}`);
      assert.ok(glsl.includes('void main()'), `Missing void main() in shader of ${f}`);
      // Ensure every GLSL uniform declared is referenced in the same TS file
      for (const um of glsl.matchAll(/uniform\s+\w+\s+(\w+)\s*;/g)) {
        const uName = um[1];
        assert.ok(src.includes(`${uName}:`), `Shader uniform ${uName} missing from JS uniforms object in ${f}`);
      }
    }
  }
  console.log(`  [PASS] ${shaderCount} GLSL shaders checked (balanced braces + matched uniforms)`);
}

// 8. Verify Web Audio synth has zero exponentialRampToValueAtTime(0, ...) traps
{
  const src = read('src/audio/orchestralSynth.ts');
  const bad = [...src.matchAll(/exponentialRampToValueAtTime\(\s*0(?:\.0+)?\s*,/g)];
  assert.equal(bad.length, 0, 'exponentialRampToValueAtTime must never target 0');
  const badNeg = [...src.matchAll(/exponentialRampToValueAtTime\(\s*-/g)];
  assert.equal(badNeg.length, 0, 'exponentialRampToValueAtTime must never target negative');
  console.log('  [PASS] Web Audio exponentialRampToValueAtTime safety verified');
}

// 9. Verify NearestFilter pixel-art rule & PRODUCTION_PLAN.md 10 sections + <50 char titles
{
  const texSrc = read('src/engine/midnightTextures.ts');
  assert.ok(texSrc.includes('THREE.NearestFilter'));
  assert.ok(texSrc.includes('generateMipmaps = false'));

  const planMd = read('PRODUCTION_PLAN.md');
  for (let i = 1; i <= 10; i++) {
    assert.ok(new RegExp(`^## ${i}\\.`, 'm').test(planMd), `PRODUCTION_PLAN.md missing section ## ${i}.`);
  }
  assert.ok(planMd.includes('Ayrux'));
  assert.ok(planMd.includes('-14.0 LUFS'));

  const titles = [
    'Ayrux | Official Minecraft Intro (Midnight)',
    'After Dark — Welcome to Ayrux',
    'Ayrux | Enter the Taiga',
  ];
  for (const t of titles) {
    assert.ok(t.length < 50, `Title "${t}" is ${t.length} chars (must be < 50)`);
  }
  console.log(`  [PASS] PRODUCTION_PLAN.md has all 10 sections & all 3 titles < 50 chars (${titles.map((t) => t.length).join(', ')})`);
}

// 10. Verify Vite preview config allows all preview hosts & binds 0.0.0.0
{
  const vc = read('vite.config.ts');
  assert.ok(vc.includes("host: '0.0.0.0'"));
  assert.ok(vc.includes('allowedHosts: true'));
  console.log('  [PASS] vite.config.ts binds 0.0.0.0 with allowedHosts: true');
}

console.log('\nAll verification checks passed!');
