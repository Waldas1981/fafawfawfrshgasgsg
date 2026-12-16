import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CONCEPT, THUMBNAIL_PRESETS } from '../data/productionPlan';
import { THEME_PRESETS, type ThemeId } from '../engine/types';
import { triggerFileDownload } from '../export/videoExporter';

interface ThumbnailViewProps {
  channelName: string;
  themeId: ThemeId;
  onRenderSnapshot: (timeSec: number, width: number, height: number) => HTMLCanvasElement | null;
}

export function ThumbnailView({ channelName, themeId, onRenderSnapshot }: ThumbnailViewProps) {
  const displayName = (channelName || 'Ayrux').trim() || 'Ayrux';
  const [presetIdx, setPresetIdx] = useState(0);
  const [headline, setHeadline] = useState(displayName.toUpperCase());
  const [subPill, setSubPill] = useState('NEW ERA');
  const [showText, setShowText] = useState(true);
  const [copiedTitle, setCopiedTitle] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const preset = THUMBNAIL_PRESETS[presetIdx];
  const theme = THEME_PRESETS[themeId];

  const drawThumbnail = useCallback(() => {
    const out = canvasRef.current;
    if (!out) return;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const src = onRenderSnapshot(preset.time, 1280, 720);
    ctx.clearRect(0, 0, 1280, 720);
    if (src) {
      ctx.drawImage(src, 0, 0, 1280, 720);
    } else {
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(0, 0, 1280, 720);
    }

    if (!showText) return;

    // Punchy high-contrast bottom-left vignette for mobile CTR readability
    const vig = ctx.createLinearGradient(0, 720, 680, 160);
    vig.addColorStop(0, 'rgba(6, 8, 12, 0.88)');
    vig.addColorStop(0.52, 'rgba(6, 8, 12, 0.35)');
    vig.addColorStop(1, 'rgba(6, 8, 12, 0)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1280, 720);

    // Subtle colored border glow frame
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 10;
    ctx.globalAlpha = 0.72;
    ctx.strokeRect(5, 5, 1270, 710);
    ctx.globalAlpha = 1;

    // Accent pill (1-2 words)
    const cleanSub = subPill.trim().toUpperCase().slice(0, 18);
    if (cleanSub) {
      ctx.font = '900 30px system-ui, -apple-system, Segoe UI, sans-serif';
      const tw = ctx.measureText(cleanSub).width;
      const px = 64;
      const py = 472;
      const pw = tw + 38;
      const ph = 48;
      ctx.fillStyle = preset.badgeColor;
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 10);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(cleanSub, px + 19, py + ph / 2 + 1);
    }

    // Bold 3D-extruded-feel headline (1-3 words max)
    const cleanHead = headline.trim().toUpperCase().slice(0, 18);
    if (cleanHead) {
      let fontSize = 148;
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, Segoe UI, Impact, sans-serif`;
      while (ctx.measureText(cleanHead).width > 1080 && fontSize > 68) {
        fontSize -= 6;
        ctx.font = `900 ${fontSize}px system-ui, -apple-system, Segoe UI, Impact, sans-serif`;
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const tx = 60;
      const ty = 656;

      // Chunky extruded dark drop shadow stack
      ctx.fillStyle = '#0b0907';
      for (let d = 14; d >= 1; d--) {
        ctx.fillText(cleanHead, tx + d * 0.65, ty + d);
      }

      // Thick dark outline
      ctx.lineWidth = 18;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#120d08';
      ctx.strokeText(cleanHead, tx, ty);

      // Vibrant gradient fill matching active theme
      const grad = ctx.createLinearGradient(0, ty - fontSize, 0, ty);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.32, theme.logoTop);
      grad.addColorStop(0.75, theme.logoMid);
      grad.addColorStop(1, theme.logoBottom);
      ctx.fillStyle = grad;
      ctx.fillText(cleanHead, tx, ty);
    }
  }, [headline, onRenderSnapshot, preset.badgeColor, preset.time, showText, subPill, theme]);

  useEffect(() => {
    const id = requestAnimationFrame(drawThumbnail);
    return () => cancelAnimationFrame(id);
  }, [drawThumbnail]);

  const handleSelectPreset = (idx: number) => {
    setPresetIdx(idx);
    const p = THUMBNAIL_PRESETS[idx];
    setHeadline(p.id === 'taiga' || p.id === 'room' || p.id === 'logo' ? displayName.toUpperCase() : p.headline);
    setSubPill(p.id === 'ridge' ? displayName.toUpperCase() : p.sub);
    setShowText(p.id !== 'logo');
  };

  const handleDownloadPng = () => {
    const out = canvasRef.current;
    if (!out) return;
    const url = out.toDataURL('image/png');
    triggerFileDownload(url, `${displayName.replace(/\s+/g, '_')}_Thumbnail_1280x720.png`);
  };

  const handleCopyTitle = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedTitle(txt);
      setTimeout(() => setCopiedTitle(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="thumb-root">
      <div className="thumb-stage">
        <canvas ref={canvasRef} width={1280} height={720} className="thumb-canvas" />
        <p className="muted-sm thumb-caption">
          1280×720 YouTube HD · Captured directly from your live 3D scene · {preset.note}
        </p>
      </div>

      <div className="thumb-controls">
        <div className="panel-card">
          <h3>Thumbnail Pose &amp; Text (Optional)</h3>
          <div className="preset-grid">
            {THUMBNAIL_PRESETS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className={`chip-btn ${i === presetIdx ? 'active' : ''}`}
                onClick={() => handleSelectPreset(i)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <label className="toggle-row">
            <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} />
            <span>Overlay bold thumbnail text (1–3 words)</span>
          </label>

          {showText && (
            <>
              <div className="field">
                <label htmlFor="thumb-head">Headline (1–3 words max)</label>
                <input
                  id="thumb-head"
                  type="text"
                  maxLength={18}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="thumb-sub">Accent badge</label>
                <input
                  id="thumb-sub"
                  type="text"
                  maxLength={18}
                  value={subPill}
                  onChange={(e) => setSubPill(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="btn-row">
            <button type="button" className="btn btn-secondary" onClick={drawThumbnail}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={handleDownloadPng}>
              <Download size={15} /> Download PNG
            </button>
          </div>
        </div>

        <div className="panel-card">
          <h3>3 Clickable YouTube Titles (&lt; 50 chars)</h3>
          <div className="title-list">
            {CONCEPT.titles.map((t) => {
              const personalized = t.title.replace(/Ayrux/g, displayName);
              const isCopied = copiedTitle === personalized;
              return (
                <button
                  key={t.title}
                  type="button"
                  className="title-row"
                  onClick={() => handleCopyTitle(personalized)}
                >
                  <div>
                    <div className="title-text">{personalized}</div>
                    <div className="muted-xs">
                      {personalized.length} chars · {t.angle}
                    </div>
                  </div>
                  <span className="copy-icon">{isCopied ? <Check size={15} /> : <Copy size={15} />}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
