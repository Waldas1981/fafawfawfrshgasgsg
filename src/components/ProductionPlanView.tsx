import { Check, Copy, Play } from 'lucide-react';
import { useState } from 'react';
import {
  buildPlanMarkdown,
  CONCEPT,
  LIGHTING_TABLE,
  SOUND_CUES,
  TWELVE_PRINCIPLES,
} from '../data/productionPlan';
import { formatFrame, formatTimecode, SHOTS } from '../data/timeline';

interface ProductionPlanViewProps {
  channelName: string;
  onJumpToTime: (sec: number) => void;
}

export function ProductionPlanView({ channelName, onJumpToTime }: ProductionPlanViewProps) {
  const [copied, setCopied] = useState(false);
  const displayName = (channelName || 'Ayrux').trim() || 'Ayrux';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlanMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked in sandboxed iframe
    }
  };

  return (
    <div className="plan-root">
      <div className="plan-hero">
        <div>
          <span className="eyebrow">COMPLETE 10-SECTION MASTER PLAN · £0 · ZERO SOFTWARE DOWNLOADS</span>
          <h2>{displayName} — 15-Second Minecraft Channel Trailer</h2>
          <p className="muted">
            {CONCEPT.specs} · Every shot, keyframe, light, particle, and sound cue below is already built into the live
            3D Studio tab.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleCopy}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? 'Copied Markdown' : 'Copy Plan Markdown'}
        </button>
      </div>

      {/* 1. CONCEPT */}
      <section className="plan-section">
        <h3>1. Concept</h3>
        <div className="plan-grid-3">
          {CONCEPT.titles.map((t, i) => (
            <div key={t.title} className="plan-card">
              <div className="plan-card-top">
                <span className="pill">Title {i + 1}</span>
                <span className="mono-dim">{t.chars} chars</span>
              </div>
              <div className="plan-card-title">{t.title.replace(/Ayrux/g, displayName)}</div>
              <p className="muted-sm">{t.angle}</p>
            </div>
          ))}
        </div>
        <blockquote className="plan-quote">
          <strong>1-Sentence Scroll-Stopping Hook:</strong> {CONCEPT.hook}
        </blockquote>
        <p className="plan-note">{CONCEPT.durationNote}</p>
      </section>

      {/* 2. STORYBOARD */}
      <section className="plan-section">
        <div className="section-head-row">
          <h3>2. Storyboard (9 Shots · 450 Frames @ 30 FPS · 120 BPM)</h3>
          <span className="muted-sm">Click any shot to jump straight to it in the 3D player</span>
        </div>
        <div className="shot-cards">
          {SHOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="shot-card"
              onClick={() => onJumpToTime(s.startSec + 0.01)}
            >
              <div className="shot-card-head">
                <div className="shot-card-left">
                  <span className="shot-dot" style={{ background: s.color }} />
                  <strong>
                    Shot {s.id} — {s.title}
                  </strong>
                </div>
                <div className="shot-card-meta">
                  <span className="mono">
                    {(s.endSec - s.startSec).toFixed(2)}s · {s.endFrame - s.startFrame}f
                  </span>
                  <span className="mono-dim">
                    {formatTimecode(s.startSec)} ({formatFrame(s.startSec)}–F{String(s.endFrame).padStart(3, '0')})
                  </span>
                  <span className="pill">{s.beatLabel}</span>
                  <span className="jump-chip">
                    <Play size={11} /> Preview
                  </span>
                </div>
              </div>
              <div className="shot-card-body">
                <div>
                  <span className="kv-label">Camera</span>
                  <span>
                    {s.shotType} ({s.focalLength}) — {s.cameraMove}
                  </span>
                </div>
                <div>
                  <span className="kv-label">Action</span>
                  <span>{s.action}</span>
                </div>
                <div>
                  <span className="kv-label">Expression</span>
                  <span>{s.expression}</span>
                </div>
                <div>
                  <span className="kv-label">Lighting</span>
                  <span>{s.lighting}</span>
                </div>
                <div>
                  <span className="kv-label">Transition</span>
                  <span>{s.transitionOut}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. ANIMATION DIRECTION */}
      <section className="plan-section">
        <h3>3. Animation Direction — The 12 Principles Adapted for Minecraft</h3>
        <div className="plan-grid-2">
          {TWELVE_PRINCIPLES.map((p) => (
            <div key={p.number} className="plan-card">
              <div className="plan-card-top">
                <strong>
                  {p.number}. {p.name}
                </strong>
              </div>
              <p className="muted-sm">
                <strong>Where:</strong> {p.where}
              </p>
              <p className="kf-line">{p.keyframes}</p>
              <p className="body-sm">{p.direction}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. RIG & ASSETS */}
      <section className="plan-section">
        <h3>4. Rig & Assets (Zero-Download Browser Stack)</h3>
        <div className="plan-grid-2">
          <div className="plan-card">
            <strong>Built-In Hero & Mob Rigs</strong>
            <ul className="plan-list">
              <li>
                <strong>Articulated {displayName} Rig:</strong> Root → pelvis → torso → head / arms / 3-segment
                overlapping cape, legs, weapon socket, animated eyebrows & eyelids, plus sculpted beveled{' '}
                <strong>Diamond Armor</strong> with open visor.
              </li>
              <li>
                <strong>Skins:</strong> 4 built-in 64×64 presets + optional local <strong>64×64 / 64×32 PNG</strong>{' '}
                picker (grab yours in-browser from NameMC or The Skindex if desired).
              </li>
              <li>
                <strong>Mobs:</strong> Iconic blocky Creeper (4 legs + white-hot swell pulse) and lunging Zombie.
              </li>
            </ul>
          </div>
          <div className="plan-card">
            <strong>Textures, Items & 3D Typography</strong>
            <ul className="plan-list">
              <li>
                <strong>16×16 Procedural Pixel Textures:</strong> All locked to <code>NearestFilter</code> (no blurry
                mipmaps) with dedicated <code>emissiveMap</code> channels for glowing Emerald Ore, Furnace, and Lantern.
              </li>
              <li>
                <strong>True 3D Voxel Items:</strong> Extruded pixel-art Diamond Sword, Diamond Pickaxe, Diamond Gem, and
                Oak Stick.
              </li>
              <li>
                <strong>Custom 3D Block Font:</strong> 3-layer heavy extruded voxel alphabet (obsidian back, golden
                bevel, pixel-stone gradient front).
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. LIGHTING & RENDER */}
      <section className="plan-section">
        <h3>5. Lighting & Render Pipeline</h3>
        <div className="table-wrap">
          <table className="plan-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Shots</th>
                <th>Key Light</th>
                <th>Fill Light</th>
                <th>Rim / Back Light</th>
                <th>Atmosphere</th>
              </tr>
            </thead>
            <tbody>
              {LIGHTING_TABLE.map((r) => (
                <tr key={r.stage}>
                  <td>
                    <strong>{r.stage}</strong>
                  </td>
                  <td className="mono-sm">{r.shots}</td>
                  <td>{r.keyLight}</td>
                  <td>{r.fillLight}</td>
                  <td>{r.rimLight}</td>
                  <td>{r.atmosphere}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="plan-note">
          <strong>PNG-sequence smoothness without 450 downloads:</strong> Instead of recording a laggy screen capture,
          the built-in exporter renders deterministically frame-by-frame (WebGL2 PBR, ACES Filmic, 2048px soft shadows,
          PMREM metallic reflections, HDR selective bloom) straight into WebCodecs—so even on a weak laptop every single
          frame lands cleanly inside one downloadable video file.
        </p>
      </section>

      {/* 6. EDITING & VFX */}
      <section className="plan-section">
        <h3>6. Editing & VFX</h3>
        <div className="plan-card">
          <ul className="plan-list two-col">
            <li>
              <strong>Beat-Synced Cuts:</strong> Every cut locks onto 120 BPM (<code>F075, F135, F195, F255, F285, F315, F345, F360</code>).
            </li>
            <li>
              <strong>Speed Ramps:</strong> 3-frame hit-stop velocity dip on ore shatter (<code>F270–F273</code>) +
              accelerating whip-zoom out of the fight (<code>F334–F345</code>).
            </li>
            <li>
              <strong>Damped Impact Shakes:</strong> Multi-axis sinusoidal shake on <code>F210, F270, F300, F330, F360</code>.
            </li>
            <li>
              <strong>Particles & Shaders:</strong> 140 pollen motes, 160 dive spores, 200 cave spores, 30 ore chunks +
              14 XP orbs, 64 enchant sparkles, 165° 3D curved sword slash ribbon + 96 sparks, 280 fire embers, 72 dust
              cubes, 64 voxel chips, dual shockwave rings.
            </li>
            <li>
              <strong>3D Text Motion:</strong> Tight outward stagger centered on <code>F360</code>, squash-and-bounce
              settle by <code>F374</code>, diagonal glossy metallic sheen sweep (<code>F388–F418</code>).
            </li>
            <li>
              <strong>Color Grade & Finish:</strong> Split-tone per stage, selective bloom, impact RGB split (chromatic
              aberration), flash pops, fine deterministic grain, vignette, and optional 2.39:1 letterbox bars.
            </li>
          </ul>
        </div>
      </section>

      {/* 7. SOUND DESIGN */}
      <section className="plan-section">
        <h3>7. Sound Design (Frame-by-Frame · 100% Copyright-Safe)</h3>
        <p className="muted-sm">
          Synthesized directly inside your browser using <code>OfflineAudioContext</code> (48 kHz stereo, D minor, 120
          BPM)—zero copyrighted samples, safe for YouTube & Shorts monetization.
        </p>
        <div className="table-wrap">
          <table className="plan-table">
            <thead>
              <tr>
                <th>Frame</th>
                <th>Time</th>
                <th>Beat</th>
                <th>Type</th>
                <th>Cue</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {SOUND_CUES.map((c) => (
                <tr key={c.frame + c.cue} className={c.category === 'Drop' ? 'row-drop' : ''}>
                  <td className="mono-sm">{c.frame}</td>
                  <td className="mono-sm">{c.time}</td>
                  <td className="mono-sm">{c.beat}</td>
                  <td>
                    <span className={`cat-badge cat-${c.category.toLowerCase()}`}>{c.category}</span>
                  </td>
                  <td>
                    <strong>{c.cue}</strong>
                  </td>
                  <td>{c.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 8. EXPORT SETTINGS */}
      <section className="plan-section">
        <h3>8. Export Settings</h3>
        <div className="plan-grid-2">
          <div className="plan-card">
            <strong>Horizontal — YouTube (16:9)</strong>
            <ul className="plan-list">
              <li>
                <strong>Filename:</strong> <code>{displayName}_Trailer_16x9_1080p_30fps.mp4</code>
              </li>
              <li>
                <strong>Resolution:</strong> 1920×1080 (or 2560×1440 Sharp to trigger YouTube VP9/AV1 bitrate)
              </li>
              <li>
                <strong>FPS / Codec:</strong> 30 fps (24/60 available) · H.264 High Profile (<code>fastStart</code>) · 22 Mbps
              </li>
              <li>
                <strong>Audio:</strong> AAC-LC 192 kbps, 48 kHz stereo, <strong>-14.0 LUFS</strong> / -1.0 dBTP
              </li>
            </ul>
          </div>
          <div className="plan-card">
            <strong>Vertical — Shorts / TikTok (9:16)</strong>
            <ul className="plan-list">
              <li>
                <strong>Filename:</strong> <code>{displayName}_Trailer_9x16_1080x1920_30fps.mp4</code>
              </li>
              <li>
                <strong>Resolution:</strong> 1080×1920 (auto-reframed cameras + centered UI safe zones)
              </li>
              <li>
                <strong>Auto-Fallback:</strong> If your browser lacks AAC/H.264 WebCodecs, exports automatically fall
                back to offline WebM (VP9 + Opus) or real-time <code>MediaRecorder</code> WebM.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 9. THUMBNAIL & TITLE */}
      <section className="plan-section">
        <h3>9. Thumbnail & Title</h3>
        <div className="plan-card">
          <p className="body-sm">
            <strong>Concept (1280×720):</strong> Low-angle close-up of {displayName}&apos;s face inside the open-visor
            Moonlit snowy taiga hero frame (<code>t = 3.45s</code>), blazing square full moon &amp; cobalt-blue god-rays, warm amber lantern ridge (<code>t = 8.05s</code>), or the clean <code>AYRUX</code> 3D frosted title card (<code>t = 13.05s</code>).
            on the other, paired with giant bold high-contrast text (1–3 words max: <strong>{displayName.toUpperCase()}</strong>{' '}
            + tiny pill <strong>NEW ERA</strong>) tucked in the lower-left vignette so the eyes stay 100% unobstructed.
            Open the <strong>Thumbnail</strong> tab to generate and download it directly from the live 3D scene.
          </p>
        </div>
      </section>

      {/* 10. BEGINNER + PRO VERSION */}
      <section className="plan-section">
        <h3>10. Beginner Version (Today) + Pro Version (Later)</h3>
        <div className="plan-grid-2">
          <div className="plan-card">
            <span className="pill pill-gold">Beginner · 2 Minutes Today · £0</span>
            <ol className="plan-list">
              <li>Open the <strong>Studio</strong> tab and press Play to watch with audio.</li>
              <li>Keep <strong>{displayName}</strong> & <strong>Gold &amp; Fire</strong> (or tweak your tagline/cape).</li>
              <li>Click <strong>Download Video</strong> (16:9 · 1080p · 30 fps) — the only file you need to download!</li>
              <li>Upload straight to YouTube Studio as your Channel Trailer.</li>
            </ol>
          </div>
          <div className="plan-card">
            <span className="pill pill-emerald">Pro Upgrade · Optional Later</span>
            <ol className="plan-list">
              <li>Drop in your own <code>64×64</code> Minecraft skin PNG from NameMC.</li>
              <li>Export at <strong>1440p Sharp</strong> for cleaner YouTube compression + a <strong>9:16 Shorts</strong> cut.</li>
              <li>Trim <code>11.50s–15.00s</code> in YouTube Studio&apos;s browser editor for a punchy 3.5s intro sting.</li>
              <li><em>Optional desktop path later:</em> Rebuild this same shot list in Blender + MCprep + Ice Cube Rig + DaVinci Resolve (only if you ever choose to install software).</li>
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
