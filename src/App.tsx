import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderTrailerAudioBuffer } from './audio/orchestralSynth';
import { ProductionPlanView } from './components/ProductionPlanView';
import { ThumbnailView } from './components/ThumbnailView';
import {
  BASE_FPS,
  clamp,
  DURATION_SEC,
  formatFrame,
  formatTimecode,
  getShotAtTime,
  HERO_POSTER_TIME,
  SHOTS,
} from './data/timeline';
import { TrailerEngine } from './engine/trailerEngine';
import {
  CAPE_SWATCHES,
  DEFAULT_CONFIG,
  SKIN_PRESETS,
  THEME_PRESETS,
  type AspectRatio,
  type ExportFps,
  type ExportProgress,
  type ExportQuality,
  type ExportResult,
  type SkinPresetId,
  type ThemeId,
  type TrailerConfig,
} from './engine/types';
import { exportTrailerVideo, triggerFileDownload } from './export/videoExporter';

type ActiveTab = 'studio' | 'plan' | 'thumbnail';

function getPreviewSize(aspect: AspectRatio): { width: number; height: number } {
  return aspect === '9:16' ? { width: 540, height: 960 } : { width: 1280, height: 720 };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function App() {
  const [tab, setTab] = useState<ActiveTab>('studio');
  const [config, setConfig] = useState<TrailerConfig>(DEFAULT_CONFIG);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(HERO_POSTER_TIME);
  const [isMuted, setIsMuted] = useState(false);
  const [loop, setLoop] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Export settings & status
  const [exportQuality, setExportQuality] = useState<ExportQuality>('1080p');
  const [exportFps, setExportFps] = useState<ExportFps>(30);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TrailerEngine | null>(null);
  const skinInputRef = useRef<HTMLInputElement | null>(null);

  // Playback timing refs
  const timeRef = useRef(HERO_POSTER_TIME);
  const playingRef = useRef(false);
  const startedRef = useRef(false);
  const loopRef = useRef(false);
  const mutedRef = useRef(false);
  const exportingRef = useRef(false);
  const aspectRef = useRef<AspectRatio>(config.aspectRatio);
  const wallAnchorMsRef = useRef(0);
  const wallAnchorTimeRef = useRef(0);

  // Web Audio playback refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioAnchorCtxRef = useRef(0);
  const audioAnchorOffsetRef = useRef(0);
  const playSessionIdRef = useRef(0);

  const exportAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  useEffect(() => {
    mutedRef.current = isMuted;
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isMuted ? 0 : 1;
    }
  }, [isMuted]);

  useEffect(() => {
    exportingRef.current = isExporting;
  }, [isExporting]);

  useEffect(() => {
    aspectRef.current = config.aspectRatio;
    const eng = engineRef.current;
    if (eng && !exportingRef.current) {
      const sz = getPreviewSize(config.aspectRatio);
      eng.setSize(sz.width, sz.height);
      eng.renderAtTime(timeRef.current, config.aspectRatio);
    }
  }, [config.aspectRatio]);

  // Mount Three.js engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const sz = getPreviewSize(DEFAULT_CONFIG.aspectRatio);
      const engine = new TrailerEngine(canvas, sz.width, sz.height, DEFAULT_CONFIG);
      engine.renderAtTime(HERO_POSTER_TIME, DEFAULT_CONFIG.aspectRatio);
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'Could not initialize 3D WebGL2 renderer. Please enable hardware acceleration or try Chrome/Edge/Safari.',
      );
      return;
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Push config edits into engine & re-render immediately
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || exportingRef.current) return;
    eng.updateConfig(config);
    eng.renderAtTime(timeRef.current, config.aspectRatio);
  }, [config]);

  const stopAudioSource = useCallback(() => {
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      audioSourceRef.current = null;
    }
  }, []);

  const ensureAudioReady = useCallback(async (): Promise<{ ctx: AudioContext; buf: AudioBuffer } | null> => {
    try {
      if (!audioCtxRef.current) {
        const ctx = new AudioContext();
        const gain = ctx.createGain();
        gain.gain.value = mutedRef.current ? 0 : 1;
        gain.connect(ctx.destination);
        audioCtxRef.current = ctx;
        gainNodeRef.current = gain;
      }
      if (audioCtxRef.current.state === 'suspended') {
        await audioCtxRef.current.resume();
      }
      if (!audioBufferRef.current) {
        setAudioLoading(true);
        audioBufferRef.current = await renderTrailerAudioBuffer();
        setAudioLoading(false);
      }
      return { ctx: audioCtxRef.current, buf: audioBufferRef.current };
    } catch {
      setAudioLoading(false);
      return null;
    }
  }, []);

  const startAudioAt = useCallback(
    (ctx: AudioContext, buf: AudioBuffer, offsetSec: number) => {
      stopAudioSource();
      if (!gainNodeRef.current) return;
      const safeOffset = clamp(offsetSec, 0, Math.max(0, buf.duration - 0.02));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(gainNodeRef.current);
      src.start(0, safeOffset);
      audioSourceRef.current = src;
      audioAnchorCtxRef.current = ctx.currentTime;
      audioAnchorOffsetRef.current = safeOffset;
    },
    [stopAudioSource],
  );

  const pausePlayback = useCallback(() => {
    playSessionIdRef.current++;
    playingRef.current = false;
    setIsPlaying(false);
    stopAudioSource();
  }, [stopAudioSource]);

  const seekTo = useCallback(
    (sec: number) => {
      const target = clamp(sec, 0, DURATION_SEC);
      startedRef.current = true;
      setHasStarted(true);
      timeRef.current = target;
      setCurrentTime(target);
      wallAnchorMsRef.current = performance.now();
      wallAnchorTimeRef.current = target;

      if (engineRef.current && !exportingRef.current) {
        engineRef.current.renderAtTime(target, aspectRef.current);
      }

      if (playingRef.current && audioCtxRef.current && audioBufferRef.current) {
        startAudioAt(audioCtxRef.current, audioBufferRef.current, target);
      }
    },
    [startAudioAt],
  );

  const startPlayback = useCallback(
    async (fromSec?: number) => {
      if (exportingRef.current) return;
      const sessionId = ++playSessionIdRef.current;
      const startAt =
        fromSec !== undefined
          ? clamp(fromSec, 0, DURATION_SEC - 0.05)
          : !startedRef.current || timeRef.current >= DURATION_SEC - 0.08
            ? 0
            : timeRef.current;

      startedRef.current = true;
      setHasStarted(true);
      timeRef.current = startAt;
      setCurrentTime(startAt);

      // Prepare orchestral audio BEFORE advancing clock so F000 aligns strictly with audio!
      const ready = await ensureAudioReady();
      if (playSessionIdRef.current !== sessionId || exportingRef.current) return;

      playingRef.current = true;
      setIsPlaying(true);
      wallAnchorMsRef.current = performance.now();
      wallAnchorTimeRef.current = startAt;

      if (ready) {
        startAudioAt(ready.ctx, ready.buf, startAt);
      }
    },
    [ensureAudioReady, startAudioAt],
  );

  const togglePlay = useCallback(() => {
    if (playingRef.current) {
      pausePlayback();
    } else {
      void startPlayback();
    }
  }, [pausePlayback, startPlayback]);

  // Main animation loop (handles both live playback & subtle breathing hero frame before first Play)
  useEffect(() => {
    let rafId = 0;
    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      const eng = engineRef.current;
      if (!eng || exportingRef.current) return;

      if (playingRef.current) {
        let nextT: number;
        if (audioSourceRef.current && audioCtxRef.current) {
          nextT = audioAnchorOffsetRef.current + (audioCtxRef.current.currentTime - audioAnchorCtxRef.current);
        } else {
          nextT = wallAnchorTimeRef.current + (nowMs - wallAnchorMsRef.current) / 1000;
        }

        if (nextT >= DURATION_SEC) {
          if (loopRef.current) {
            timeRef.current = 0;
            setCurrentTime(0);
            wallAnchorMsRef.current = nowMs;
            wallAnchorTimeRef.current = 0;
            if (audioCtxRef.current && audioBufferRef.current) {
              startAudioAt(audioCtxRef.current, audioBufferRef.current, 0);
            }
            eng.renderAtTime(0, aspectRef.current);
          } else {
            timeRef.current = HERO_POSTER_TIME;
            pausePlayback();
            // Hold softly on the settled glowing AYRUX frame when finished
            setCurrentTime(DURATION_SEC);
            eng.renderAtTime(HERO_POSTER_TIME, aspectRef.current);
          }
          return;
        }

        timeRef.current = clamp(nextT, 0, DURATION_SEC);
        setCurrentTime(timeRef.current);
        eng.renderAtTime(timeRef.current, aspectRef.current);
      } else if (!startedRef.current && tab === 'studio') {
        // Alive gentle breathing embers on the initial AYRUX hero poster before Play is pressed
        const idleT = HERO_POSTER_TIME + Math.sin(nowMs * 0.0009) * 0.24;
        eng.renderAtTime(idleT, aspectRef.current);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pausePlayback, startAudioAt, tab]);

  // Cleanup audio & blob URL on unmount
  useEffect(() => {
    return () => {
      stopAudioSource();
      void audioCtxRef.current?.close();
    };
  }, [stopAudioSource]);

  useEffect(() => {
    return () => {
      if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
    };
  }, [exportResult]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (exportingRef.current || tab !== 'studio') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        void startPlayback(0);
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setIsMuted((m) => !m);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        pausePlayback();
        seekTo(timeRef.current - (e.shiftKey ? 0.5 : 1 / BASE_FPS));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        pausePlayback();
        seekTo(timeRef.current + (e.shiftKey ? 0.5 : 1 / BASE_FPS));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pausePlayback, seekTo, startPlayback, tab, togglePlay]);

  const handleStartExport = useCallback(async () => {
    const eng = engineRef.current;
    if (!eng || exportingRef.current) return;

    pausePlayback();
    setTab('studio');
    setExportError(null);
    setExportResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setIsExporting(true);
    exportingRef.current = true;
    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const result = await exportTrailerVideo(
        eng,
        config.channelName,
        {
          aspectRatio: config.aspectRatio,
          quality: exportQuality,
          fps: exportFps,
          includeAudio,
        },
        (prog) => setExportProgress(prog),
        controller.signal,
      );
      setExportResult(result);
      // Immediately trigger download of the finished video file
      triggerFileDownload(result.url, result.filename);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setExportError(err instanceof Error ? err.message : 'Export failed unexpectedly.');
      }
    } finally {
      exportingRef.current = false;
      setIsExporting(false);
      exportAbortRef.current = null;
      // Restore preview frame cleanly
      const sz = getPreviewSize(aspectRef.current);
      eng.setSize(sz.width, sz.height);
      eng.renderAtTime(startedRef.current ? timeRef.current : HERO_POSTER_TIME, aspectRef.current);
    }
  }, [config.aspectRatio, config.channelName, exportFps, exportQuality, includeAudio, pausePlayback]);

  const handleCancelExport = () => {
    exportAbortRef.current?.abort();
  };

  const handleRenderSnapshot = useCallback(
    (timeSec: number, width: number, height: number): HTMLCanvasElement | null => {
      const eng = engineRef.current;
      if (!eng || exportingRef.current) return null;
      const prev = eng.getSize();
      eng.setSize(width, height);
      eng.renderAtTime(timeSec, '16:9');
      // Copy into detached canvas so restoring preview size doesn't overwrite caller
      const copy = document.createElement('canvas');
      copy.width = width;
      copy.height = height;
      const ctx = copy.getContext('2d');
      ctx?.drawImage(eng.canvas, 0, 0);
      eng.setSize(prev.width, prev.height);
      eng.renderAtTime(startedRef.current ? timeRef.current : HERO_POSTER_TIME, aspectRef.current);
      return copy;
    },
    [],
  );

  const handleSkinUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setConfig((c) => ({ ...c, customSkinDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleJumpFromPlan = (sec: number) => {
    setTab('studio');
    pausePlayback();
    seekTo(sec);
    requestAnimationFrame(() => {
      stageWrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleFullscreen = () => {
    const el = stageWrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const activeShot = useMemo(
    () => getShotAtTime(hasStarted ? currentTime : HERO_POSTER_TIME),
    [currentTime, hasStarted],
  );
  const displayName = (config.channelName || 'Ayrux').trim() || 'Ayrux';

  return (
    <div className="app-shell">
      {/* Top Studio Bar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-cube" aria-hidden="true">
            <Sparkles size={15} />
          </div>
          <div>
            <div className="brand-title">{displayName} Trailer Studio</div>
            <div className="brand-sub">15s Minecraft 3D Cinematic · Zero Software Downloads</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Studio sections">
          <button
            type="button"
            className={`nav-tab ${tab === 'studio' ? 'active' : ''}`}
            onClick={() => setTab('studio')}
          >
            <Film size={15} /> Studio &amp; Video
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'plan' ? 'active' : ''}`}
            onClick={() => {
              pausePlayback();
              setTab('plan');
            }}
          >
            <FileText size={15} /> 10-Part Plan
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'thumbnail' ? 'active' : ''}`}
            onClick={() => {
              pausePlayback();
              setTab('thumbnail');
            }}
          >
            <ImageIcon size={15} /> Thumbnail
          </button>
        </nav>

        <button
          type="button"
          className="btn btn-primary top-download-btn"
          onClick={() => void handleStartExport()}
          disabled={isExporting || Boolean(webglError)}
        >
          <Download size={15} />
          {isExporting ? `Rendering ${exportProgress?.percent ?? 0}%` : 'Download Video'}
        </button>
      </header>

      {/* Main Content */}
      <main className="main-wrap">
        {/* STUDIO TAB (kept mounted when hidden so WebGL context stays warm) */}
        <div className={`studio-layout ${tab !== 'studio' ? 'is-hidden' : ''}`}>
          {/* Left: 3D Player + Transport + Timeline */}
          <section className="player-col">
            <div
              ref={stageWrapRef}
              className={`viewport-frame ${config.aspectRatio === '9:16' ? 'is-vertical' : ''}`}
            >
              {webglError ? (
                <div className="webgl-error">
                  <h3>3D Preview Unavailable</h3>
                  <p>{webglError}</p>
                </div>
              ) : (
                <>
                  <canvas
                    ref={canvasRef}
                    className="gl-canvas"
                    onClick={() => {
                      if (!isExporting) togglePlay();
                    }}
                  />

                  {/* Subtle active shot HUD pill */}
                  <div className="hud-pill" aria-live="polite">
                    <span className="shot-dot" style={{ background: activeShot.color }} />
                    <span>
                      Shot {activeShot.id}/9 · {activeShot.shortTitle}
                    </span>
                    <span className="hud-sep">|</span>
                    <span className="mono">{activeShot.beatLabel}</span>
                  </div>

                  {/* Hero Play Overlay before first play */}
                  {!hasStarted && !isExporting && (
                    <div className="hero-overlay">
                      <button
                        type="button"
                        className="hero-play-btn"
                        onClick={() => void startPlayback(0)}
                        disabled={audioLoading}
                      >
                        <Play size={26} fill="currentColor" />
                        <span>{audioLoading ? 'Preparing Epic Audio…' : 'Play 15s Trailer (With Sound)'}</span>
                      </button>
                      <p className="hero-hint">
                        Sunrise Valley → Diamond Armor → Floating Islands → Emerald Cave → Mine · Craft · Fight →{' '}
                        <strong>{displayName.toUpperCase()}</strong> Drop
                      </p>
                    </div>
                  )}

                  {/* Live Export Progress Overlay */}
                  {isExporting && exportProgress && (
                    <div className="export-overlay" role="status" aria-live="polite">
                      <div className="export-modal">
                        <div className="export-modal-head">
                          <strong>Creating Your Video File…</strong>
                          <span className="mono gold-text">{exportProgress.percent}%</span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${exportProgress.percent}%` }} />
                        </div>
                        <div className="export-modal-meta">
                          <span>{exportProgress.label}</span>
                          {exportProgress.etaSeconds !== null && (
                            <span className="mono">~{exportProgress.etaSeconds}s left</span>
                          )}
                        </div>
                        <p className="muted-xs">
                          Rendering every frame deterministically inside your browser for smooth, zero-drop{' '}
                          {exportQuality} {exportFps}fps playback. Keep this tab visible.
                        </p>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={handleCancelExport}>
                          <X size={14} /> Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Transport & Timecode Bar */}
            <div className="transport-bar">
              <div className="transport-left">
                <button
                  type="button"
                  className="icon-btn primary-icon"
                  onClick={togglePlay}
                  disabled={isExporting || Boolean(webglError)}
                  title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                >
                  {isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => void startPlayback(0)}
                  disabled={isExporting}
                  title="Restart from 00:00 (R)"
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  type="button"
                  className={`icon-btn ${isMuted ? 'is-muted' : ''}`}
                  onClick={() => setIsMuted((m) => !m)}
                  title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                >
                  {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <button
                  type="button"
                  className={`icon-btn ${loop ? 'is-active' : ''}`}
                  onClick={() => setLoop((l) => !l)}
                  title="Loop playback"
                >
                  <Repeat size={15} />
                </button>
                <div className="timecode-readout">
                  <span className="mono">{formatTimecode(hasStarted ? currentTime : 0)}</span>
                  <span className="mono-dim"> / 00:15.00</span>
                  <span className="frame-tag">{formatFrame(hasStarted ? currentTime : 0)} / F450</span>
                </div>
              </div>

              <div className="transport-right">
                <div className="seg-toggle" role="group" aria-label="Aspect ratio">
                  <button
                    type="button"
                    className={config.aspectRatio === '16:9' ? 'active' : ''}
                    onClick={() => setConfig((c) => ({ ...c, aspectRatio: '16:9' }))}
                    disabled={isExporting}
                  >
                    16:9 YouTube
                  </button>
                  <button
                    type="button"
                    className={config.aspectRatio === '9:16' ? 'active' : ''}
                    onClick={() => setConfig((c) => ({ ...c, aspectRatio: '9:16' }))}
                    disabled={isExporting}
                  >
                    9:16 Shorts
                  </button>
                </div>
                <button type="button" className="icon-btn" onClick={handleFullscreen} title="Fullscreen">
                  <Maximize2 size={15} />
                </button>
              </div>
            </div>

            {/* Interactive 9-Shot Timeline Scrubber */}
            <div className="timeline-box">
              <input
                type="range"
                min={0}
                max={DURATION_SEC}
                step={0.01}
                value={hasStarted ? currentTime : HERO_POSTER_TIME}
                onChange={(e) => {
                  pausePlayback();
                  seekTo(parseFloat(e.target.value));
                }}
                disabled={isExporting}
                className="scrubber-input"
                aria-label="Timeline scrubber"
              />
              <div className="shot-strip">
                {SHOTS.map((s) => {
                  const widthPct = ((s.endSec - s.startSec) / DURATION_SEC) * 100;
                  const isCurrent = activeShot.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`shot-seg ${isCurrent ? 'active' : ''}`}
                      style={{ width: `${widthPct}%`, '--seg-color': s.color } as React.CSSProperties}
                      onClick={() => {
                        pausePlayback();
                        seekTo(s.startSec + (s.id === 9 ? 0.45 : 0.15));
                      }}
                      title={`Shot ${s.id}: ${s.title} (${s.startSec.toFixed(1)}s–${s.endSec.toFixed(1)}s)`}
                      disabled={isExporting}
                    >
                      <span className="shot-seg-label">{s.shortTitle}</span>
                    </button>
                  );
                })}
              </div>
              <div className="timeline-meta">
                <span>
                  <strong>120 BPM</strong> · D Minor · Drop locked at <strong>00:12.00 (F360)</strong>
                </span>
                <span className="muted-xs">Tip: Space = Play/Pause · ←/→ = Step frame · Click any shot to jump</span>
              </div>
            </div>

            {/* Completed Export Ready Card */}
            {exportResult && (
              <div className="export-ready-card">
                <div className="export-ready-head">
                  <div className="ready-title">
                    <CheckCircle2 size={19} className="emerald-text" />
                    <div>
                      <strong>Your video is ready!</strong>
                      <div className="muted-xs">
                        {exportResult.filename} · {formatBytes(exportResult.sizeBytes)} · {exportResult.width}×
                        {exportResult.height} @ {exportResult.fps}fps · {exportResult.codecLabel}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setExportResult(null)}
                    aria-label="Dismiss preview"
                  >
                    <X size={15} />
                  </button>
                </div>
                <video controls playsInline src={exportResult.url} className="ready-video" />
                <div className="ready-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => triggerFileDownload(exportResult.url, exportResult.filename)}
                  >
                    <Download size={15} /> Save Video Again
                  </button>
                  <a
                    href={exportResult.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary"
                  >
                    <ExternalLink size={14} /> Open in New Tab
                  </a>
                  <span className="muted-xs">
                    If your browser blocked auto-download, click Save or right-click the video → &ldquo;Save video
                    as…&rdquo;.
                  </span>
                </div>
              </div>
            )}

            {exportError && (
              <div className="error-banner" role="alert">
                <strong>Export error:</strong> {exportError}
              </div>
            )}
          </section>

          {/* Right: Export Card + Quick Customizer */}
          <aside className="sidebar-col">
            {/* Primary Download Video Card */}
            <div className="panel-card export-card">
              <div className="export-card-badge">NO SOFTWARE NEEDED · £0</div>
              <h3>Download Finished Video</h3>
              <p className="muted-xs">
                Rendered right in this browser tab. The finished video is the <strong>only</strong> file you download.
              </p>

              <div className="option-row">
                <span>Quality</span>
                <div className="mini-pills">
                  {(['720p', '1080p', '1440p'] as ExportQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      className={exportQuality === q ? 'active' : ''}
                      onClick={() => setExportQuality(q)}
                      disabled={isExporting}
                    >
                      {q === '1440p' ? '1440p 2K' : q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="option-row">
                <span>Frame rate</span>
                <div className="mini-pills">
                  {([24, 30, 60] as ExportFps[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={exportFps === f ? 'active' : ''}
                      onClick={() => setExportFps(f)}
                      disabled={isExporting}
                    >
                      {f} fps
                    </button>
                  ))}
                </div>
              </div>

              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={includeAudio}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                  disabled={isExporting}
                />
                <span>Include epic orchestral music &amp; SFX (-14 LUFS)</span>
              </label>

              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={() => void handleStartExport()}
                disabled={isExporting || Boolean(webglError)}
              >
                <Download size={16} />
                {isExporting
                  ? `Rendering ${exportProgress?.percent ?? 0}%…`
                  : `Download ${config.aspectRatio} ${exportQuality} Video`}
              </button>
              <div className="muted-xs center-text">
                Exports MP4 (H.264 + AAC) · auto-falls back to WebM if needed · 100% copyright-safe audio
              </div>
            </div>

            {/* Customize Name, Theme & Character */}
            <div className="panel-card">
              <h3>Customize Trailer</h3>

              <div className="field">
                <label htmlFor="channel-name">Channel Name (3D Block Letters)</label>
                <input
                  id="channel-name"
                  type="text"
                  maxLength={14}
                  value={config.channelName}
                  onChange={(e) => setConfig((c) => ({ ...c, channelName: e.target.value }))}
                  placeholder="Ayrux"
                  disabled={isExporting}
                />
              </div>

              <div className="field">
                <label htmlFor="tagline">Tagline (leave blank to hide)</label>
                <input
                  id="tagline"
                  type="text"
                  maxLength={42}
                  value={config.tagline}
                  onChange={(e) => setConfig((c) => ({ ...c, tagline: e.target.value }))}
                  placeholder="CRAFT · EXPLORE · CONQUER"
                  disabled={isExporting}
                />
              </div>

              <div className="field">
                <label>Finale Glow &amp; Logo Theme</label>
                <div className="theme-grid">
                  {(Object.keys(THEME_PRESETS) as ThemeId[]).map((id) => {
                    const th = THEME_PRESETS[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`theme-btn ${config.themeId === id ? 'active' : ''}`}
                        onClick={() => setConfig((c) => ({ ...c, themeId: id }))}
                        disabled={isExporting}
                      >
                        <span className="theme-swatch" style={{ background: th.swatch }} />
                        <span>{th.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <label>Character Skin</label>
                <div className="preset-grid">
                  {(Object.keys(SKIN_PRESETS) as SkinPresetId[]).map((id) => {
                    const sk = SKIN_PRESETS[id];
                    const active = !config.customSkinDataUrl && config.skinPresetId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`chip-btn ${active ? 'active' : ''}`}
                        onClick={() =>
                          setConfig((c) => ({
                            ...c,
                            skinPresetId: id,
                            customSkinDataUrl: null,
                            capeColor: sk.defaultCape,
                          }))
                        }
                        disabled={isExporting}
                      >
                        {sk.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  ref={skinInputRef}
                  type="file"
                  accept="image/png"
                  className="sr-only"
                  onChange={(e) => handleSkinUpload(e.target.files?.[0])}
                />
                <div className="skin-upload-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => skinInputRef.current?.click()}
                    disabled={isExporting}
                  >
                    <Upload size={13} /> Use My Minecraft Skin PNG
                  </button>
                  {config.customSkinDataUrl && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setConfig((c) => ({ ...c, customSkinDataUrl: null }))}
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="field">
                <label>Cape Color</label>
                <div className="swatch-row">
                  {CAPE_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`color-dot ${config.capeColor === hex ? 'active' : ''}`}
                      style={{ background: hex }}
                      onClick={() => setConfig((c) => ({ ...c, capeColor: hex }))}
                      aria-label={`Cape color ${hex}`}
                      disabled={isExporting}
                    />
                  ))}
                </div>
              </div>

              <div className="toggles-group">
                <label className="toggle-row">
                  <input
                    type="checkbox"
                    checked={config.diamondArmor}
                    onChange={(e) => setConfig((c) => ({ ...c, diamondArmor: e.target.checked }))}
                    disabled={isExporting}
                  />
                  <span>Gleaming Diamond Armor</span>
                </label>
                <label className="toggle-row">
                  <input
                    type="checkbox"
                    checked={config.showSwordBehindLogo}
                    onChange={(e) => setConfig((c) => ({ ...c, showSwordBehindLogo: e.target.checked }))}
                    disabled={isExporting}
                  />
                  <span>Crossed diamond swords behind logo</span>
                </label>
                <label className="toggle-row">
                  <input
                    type="checkbox"
                    checked={config.uppercase}
                    onChange={(e) => setConfig((c) => ({ ...c, uppercase: e.target.checked }))}
                    disabled={isExporting}
                  />
                  <span>All-caps 3D letters ({displayName.toUpperCase()})</span>
                </label>
                <label className="toggle-row">
                  <input
                    type="checkbox"
                    checked={config.letterbox}
                    onChange={(e) => setConfig((c) => ({ ...c, letterbox: e.target.checked }))}
                    disabled={isExporting}
                  />
                  <span>Cinema letterbox bars (16:9)</span>
                </label>
              </div>
            </div>
          </aside>
        </div>

        {/* 10-PART PRODUCTION PLAN TAB */}
        {tab === 'plan' && (
          <ProductionPlanView channelName={config.channelName} onJumpToTime={handleJumpFromPlan} />
        )}

        {/* THUMBNAIL TAB */}
        {tab === 'thumbnail' && (
          <ThumbnailView
            channelName={config.channelName}
            themeId={config.themeId}
            onRenderSnapshot={handleRenderSnapshot}
          />
        )}
      </main>
    </div>
  );
}

export default App;
