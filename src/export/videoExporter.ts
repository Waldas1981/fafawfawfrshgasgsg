import { ArrayBufferTarget as Mp4Target, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmTarget, Muxer as WebmMuxer } from 'webm-muxer';
import { renderTrailerAudioBuffer } from '../audio/orchestralSynth';
import { DURATION_SEC, getShotAtTime } from '../data/timeline';
import type { TrailerEngine } from '../engine/trailerEngine';
import {
  getExportDimensions,
  type ExportOptions,
  type ExportProgress,
  type ExportResult,
} from '../engine/types';

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeFilename(raw: string): string {
  const clean = (raw || 'Ayrux').trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return clean || 'Ayrux';
}

interface SupportedVideoConfig {
  codec: string;
  config: VideoEncoderConfig;
}

async function pickSupportedVideoCodec(
  candidates: string[],
  width: number,
  height: number,
  fps: number,
  bitrate: number,
): Promise<SupportedVideoConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of candidates) {
    for (const hw of ['prefer-hardware', 'no-preference', 'prefer-software'] as const) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        hardwareAcceleration: hw,
        latencyMode: 'quality',
        ...(codec.startsWith('avc1') ? { avc: { format: 'avc' as const } } : {}),
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported && res.config) {
          return { codec, config: res.config };
        }
      } catch {
        // try next candidate
      }
    }
  }
  return null;
}

async function pickSupportedAudioCodec(
  candidates: string[],
  sampleRate: number,
  numberOfChannels: number,
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
  for (const codec of candidates) {
    const cfg: AudioEncoderConfig = {
      codec,
      sampleRate,
      numberOfChannels,
      bitrate: 192_000,
    };
    try {
      const res = await AudioEncoder.isConfigSupported(cfg);
      if (res.supported && res.config) return res.config;
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function encodeAudioBufferToEncoder(
  buffer: AudioBuffer,
  encoder: AudioEncoder,
  signal?: AbortSignal,
): Promise<void> {
  const chunkFrames = 4096;
  const total = buffer.length;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;

  for (let offset = 0; offset < total; offset += chunkFrames) {
    if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
    const len = Math.min(chunkFrames, total - offset);
    const planar = new Float32Array(len * 2);
    planar.set(ch0.subarray(offset, offset + len), 0);
    planar.set(ch1.subarray(offset, offset + len), len);

    const data = new AudioData({
      format: 'f32-planar',
      sampleRate: buffer.sampleRate,
      numberOfChannels: 2,
      numberOfFrames: len,
      timestamp: Math.round((offset / buffer.sampleRate) * 1_000_000),
      data: planar,
    });
    encoder.encode(data);
    data.close();

    while (encoder.encodeQueueSize > 16) {
      await sleep(4);
    }
  }
}

/**
 * 3-tier zero-download browser video exporter:
 *  1. Offline frame-by-frame MP4 (H.264 + AAC) via WebCodecs + mp4-muxer (best quality, zero dropped frames)
 *  2. Offline frame-by-frame WebM (VP9/VP8 + Opus) via WebCodecs + webm-muxer (when AAC/H.264 unavailable)
 *  3. Real-time MediaRecorder WebM fallback (universal compatibility)
 */
export async function exportTrailerVideo(
  engine: TrailerEngine,
  channelName: string,
  options: ExportOptions,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal,
): Promise<ExportResult> {
  const { width, height, bitrate } = getExportDimensions(options.aspectRatio, options.quality);
  const fps = options.fps;
  const totalFrames = Math.round(DURATION_SEC * fps);
  const baseName = sanitizeFilename(channelName);
  const aspectTag = options.aspectRatio === '9:16' ? '9x16' : '16x9';
  const resTag = options.aspectRatio === '9:16' ? `${width}x${height}` : `${height}p`;

  onProgress({
    phase: 'preparing',
    currentFrame: 0,
    totalFrames,
    percent: 2,
    label: 'Checking your browser video encoder…',
    etaSeconds: null,
  });

  // Pre-render exact 15s orchestral audio buffer if requested
  let audioBuffer: AudioBuffer | null = null;
  if (options.includeAudio) {
    onProgress({
      phase: 'audio',
      currentFrame: 0,
      totalFrames,
      percent: 5,
      label: 'Synthesizing epic orchestral score & SFX (-14 LUFS)…',
      etaSeconds: null,
    });
    audioBuffer = await renderTrailerAudioBuffer();
  }
  if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

  const canUseWebCodecs = typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

  if (canUseWebCodecs) {
    // Tier 1: Try MP4 (H.264 + AAC)
    const h264Candidates = [
      'avc1.640033', // High 5.1 (1440p / 60fps)
      'avc1.640032', // High 5.0 (1080p60)
      'avc1.64002a', // High 4.2
      'avc1.640028', // High 4.0 (1080p30)
      'avc1.4d002a', // Main 4.2
      'avc1.4d0028', // Main 4.0
      'avc1.42e028', // Constrained Baseline 4.0
      'avc1.42001f', // Baseline 3.1 (720p)
    ];
    const h264 = await pickSupportedVideoCodec(h264Candidates, width, height, fps, bitrate);
    const aac = audioBuffer
      ? await pickSupportedAudioCodec(['mp4a.40.2'], audioBuffer.sampleRate, 2)
      : null;

    if (h264 && (!audioBuffer || aac)) {
      return await exportOfflineWebCodecs({
        container: 'mp4',
        engine,
        videoCodec: h264,
        audioConfig: aac,
        audioBuffer,
        width,
        height,
        fps,
        totalFrames,
        aspectRatio: options.aspectRatio,
        filename: `${baseName}_Trailer_${aspectTag}_${resTag}_${fps}fps.mp4`,
        onProgress,
        signal,
      });
    }

    // Tier 2: Try WebM (VP9/VP8 + Opus)
    const vp = await pickSupportedVideoCodec(
      ['vp09.00.41.08', 'vp09.00.40.08', 'vp09.00.31.08', 'vp8'],
      width,
      height,
      fps,
      bitrate,
    );
    const opus = audioBuffer
      ? await pickSupportedAudioCodec(['opus'], audioBuffer.sampleRate, 2)
      : null;

    if (vp && (!audioBuffer || opus)) {
      return await exportOfflineWebCodecs({
        container: 'webm',
        engine,
        videoCodec: vp,
        audioConfig: opus,
        audioBuffer,
        width,
        height,
        fps,
        totalFrames,
        aspectRatio: options.aspectRatio,
        filename: `${baseName}_Trailer_${aspectTag}_${resTag}_${fps}fps.webm`,
        onProgress,
        signal,
      });
    }

    // Tier 2b: MP4 H.264 + Opus if supported by Chromium when VP9 missing
    if (h264 && (!audioBuffer || opus)) {
      return await exportOfflineWebCodecs({
        container: 'mp4',
        engine,
        videoCodec: h264,
        audioConfig: opus,
        audioBuffer,
        width,
        height,
        fps,
        totalFrames,
        aspectRatio: options.aspectRatio,
        filename: `${baseName}_Trailer_${aspectTag}_${resTag}_${fps}fps.mp4`,
        onProgress,
        signal,
      });
    }
  }

  // Tier 3: Real-time MediaRecorder fallback
  return await exportRealtimeMediaRecorder({
    engine,
    audioBuffer,
    width,
    height,
    fps,
    totalFrames,
    bitrate,
    aspectRatio: options.aspectRatio,
    filename: `${baseName}_Trailer_${aspectTag}_${resTag}_${fps}fps.webm`,
    onProgress,
    signal,
  });
}

async function exportOfflineWebCodecs(params: {
  container: 'mp4' | 'webm';
  engine: TrailerEngine;
  videoCodec: SupportedVideoConfig;
  audioConfig: AudioEncoderConfig | null;
  audioBuffer: AudioBuffer | null;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  aspectRatio: ExportOptions['aspectRatio'];
  filename: string;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const {
    container,
    engine,
    videoCodec,
    audioConfig,
    audioBuffer,
    width,
    height,
    fps,
    totalFrames,
    aspectRatio,
    filename,
    onProgress,
    signal,
  } = params;

  const hasAudio = Boolean(audioConfig && audioBuffer);
  const isOpus = audioConfig?.codec === 'opus';
  const prevSize = engine.getSize();
  let encoderError: Error | null = null;

  const mp4Target = container === 'mp4' ? new Mp4Target() : null;
  const webmTarget = container === 'webm' ? new WebmTarget() : null;

  const mp4Muxer =
    container === 'mp4' && mp4Target
      ? new Mp4Muxer({
          target: mp4Target,
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset',
          video: { codec: 'avc', width, height, frameRate: fps },
          audio:
            hasAudio && audioBuffer
              ? {
                  codec: isOpus ? 'opus' : 'aac',
                  numberOfChannels: 2,
                  sampleRate: audioBuffer.sampleRate,
                }
              : undefined,
        })
      : null;

  const webmMuxer =
    container === 'webm' && webmTarget
      ? new WebmMuxer({
          target: webmTarget,
          firstTimestampBehavior: 'offset',
          video: {
            codec: videoCodec.codec.startsWith('vp8') ? 'V_VP8' : 'V_VP9',
            width,
            height,
            frameRate: fps,
          },
          audio:
            hasAudio && audioBuffer
              ? {
                  codec: 'A_OPUS',
                  numberOfChannels: 2,
                  sampleRate: audioBuffer.sampleRate,
                }
              : undefined,
        })
      : null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
      else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure({
    ...videoCodec.config,
    ...(videoCodec.codec.startsWith('avc1') ? { avc: { format: 'avc' } } : {}),
  });

  let audioEncoder: AudioEncoder | null = null;
  if (hasAudio && audioConfig) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
        else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure(audioConfig);
  }

  try {
    engine.setSize(width, height);
    await nextFrame();

    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyInterval = fps * 2; // keyframe every 2 seconds for crisp YouTube seeking
    const startMs = performance.now();

    for (let f = 0; f < totalFrames; f++) {
      if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
      if (encoderError) throw encoderError;

      const t = f / fps;
      engine.renderAtTime(t, aspectRatio);

      // Synchronously capture GPU buffer right after render
      const vf = new VideoFrame(engine.canvas, {
        timestamp: Math.round(t * 1_000_000),
        duration: frameDurationUs,
      });
      videoEncoder.encode(vf, { keyFrame: f % keyInterval === 0 });
      vf.close();

      while (videoEncoder.encodeQueueSize > 6) {
        if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
        if (encoderError) throw encoderError;
        await sleep(8);
      }

      if (f % 2 === 0 || f === totalFrames - 1) {
        const elapsed = (performance.now() - startMs) / 1000;
        const rate = (f + 1) / Math.max(0.05, elapsed);
        const eta = Math.max(0, Math.round((totalFrames - 1 - f) / Math.max(0.1, rate)));
        const shot = getShotAtTime(t);
        onProgress({
          phase: 'rendering',
          currentFrame: f + 1,
          totalFrames,
          percent: Math.round(8 + ((f + 1) / totalFrames) * 84),
          label: `Rendering frame ${f + 1}/${totalFrames} · Shot ${shot.id}: ${shot.shortTitle}`,
          etaSeconds: f > 8 ? eta : null,
        });
        await nextFrame();
      }
    }

    onProgress({
      phase: 'muxing',
      currentFrame: totalFrames,
      totalFrames,
      percent: 94,
      label: hasAudio ? 'Encoding audio & finishing video file…' : 'Finishing video file…',
      etaSeconds: 1,
    });

    await videoEncoder.flush();
    if (audioEncoder && audioBuffer) {
      await encodeAudioBufferToEncoder(audioBuffer, audioEncoder, signal);
      await audioEncoder.flush();
    }
    if (encoderError) throw encoderError;

    let buffer: ArrayBuffer;
    let mimeType: string;
    if (mp4Muxer && mp4Target) {
      mp4Muxer.finalize();
      buffer = mp4Target.buffer;
      mimeType = 'video/mp4';
    } else if (webmMuxer && webmTarget) {
      webmMuxer.finalize();
      buffer = webmTarget.buffer;
      mimeType = 'video/webm';
    } else {
      throw new Error('Muxer initialization failed');
    }

    const blob = new Blob([buffer], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const vLabel = videoCodec.codec.startsWith('avc1')
      ? 'H.264'
      : videoCodec.codec.startsWith('vp8')
        ? 'VP8'
        : 'VP9';
    const aLabel = hasAudio ? (isOpus ? ' + Opus' : ' + AAC') : ' (silent)';

    onProgress({
      phase: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      label: 'Video ready!',
      etaSeconds: 0,
    });

    return {
      blob,
      url,
      filename,
      mimeType,
      codecLabel: `${container.toUpperCase()} (${vLabel}${aLabel})`,
      sizeBytes: blob.size,
      width,
      height,
      fps,
      hasAudio,
      durationSec: DURATION_SEC,
    };
  } finally {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }
    engine.setSize(prevSize.width, prevSize.height);
  }
}

async function exportRealtimeMediaRecorder(params: {
  engine: TrailerEngine;
  audioBuffer: AudioBuffer | null;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  bitrate: number;
  aspectRatio: ExportOptions['aspectRatio'];
  filename: string;
  onProgress: (p: ExportProgress) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const { engine, audioBuffer, width, height, fps, totalFrames, bitrate, aspectRatio, filename, onProgress, signal } =
    params;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Your browser does not support video recording. Please try Chrome, Edge, or Safari.');
  }

  const prevSize = engine.getSize();
  // Cap real-time recording to 1080p for smooth playback
  const rw = Math.min(width, aspectRatio === '9:16' ? 1080 : 1920);
  const rh = Math.min(height, aspectRatio === '9:16' ? 1920 : 1080);

  engine.setSize(rw, rh);
  engine.renderAtTime(0, aspectRatio);
  await nextFrame();

  const canvasStream = engine.canvas.captureStream(fps);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  let audioCtx: AudioContext | null = null;
  let audioSrc: AudioBufferSourceNode | null = null;
  let hasAudio = false;

  if (audioBuffer) {
    try {
      audioCtx = new AudioContext({ sampleRate: audioBuffer.sampleRate });
      const dest = audioCtx.createMediaStreamDestination();
      audioSrc = audioCtx.createBufferSource();
      audioSrc.buffer = audioBuffer;
      audioSrc.connect(dest);
      tracks.push(...dest.stream.getAudioTracks());
      hasAudio = true;
    } catch {
      hasAudio = false;
    }
  }

  const combined = new MediaStream(tracks);
  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const recorder = new MediaRecorder(combined, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: Math.min(bitrate, 18_000_000),
    audioBitsPerSecond: 192_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  try {
    const stopped = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error('MediaRecorder failed while recording'));
    });

    recorder.start(250);
    if (audioCtx && audioSrc) {
      await audioCtx.resume();
      audioSrc.start();
    }

    const startMs = performance.now();
    while (true) {
      if (signal?.aborted) {
        recorder.stop();
        throw new DOMException('Export cancelled', 'AbortError');
      }
      const elapsed = (performance.now() - startMs) / 1000;
      if (elapsed >= DURATION_SEC) {
        engine.renderAtTime(DURATION_SEC, aspectRatio);
        break;
      }
      engine.renderAtTime(elapsed, aspectRatio);
      const curF = Math.min(totalFrames, Math.floor(elapsed * fps));
      const shot = getShotAtTime(elapsed);
      onProgress({
        phase: 'recording',
        currentFrame: curF,
        totalFrames,
        percent: Math.round(10 + (elapsed / DURATION_SEC) * 86),
        label: `Recording live ${elapsed.toFixed(1)}s / ${DURATION_SEC.toFixed(0)}s · Shot ${shot.id}: ${shot.shortTitle}`,
        etaSeconds: Math.max(0, Math.ceil(DURATION_SEC - elapsed)),
      });
      await nextFrame();
    }

    recorder.stop();
    await stopped;

    const finalMime = recorder.mimeType || mimeType || 'video/webm';
    const isMp4 = finalMime.includes('mp4');
    const finalName = isMp4 ? filename.replace(/\.webm$/, '.mp4') : filename;
    const blob = new Blob(chunks, { type: finalMime });
    const url = URL.createObjectURL(blob);

    onProgress({
      phase: 'done',
      currentFrame: totalFrames,
      totalFrames,
      percent: 100,
      label: 'Video ready!',
      etaSeconds: 0,
    });

    return {
      blob,
      url,
      filename: finalName,
      mimeType: finalMime,
      codecLabel: isMp4 ? 'MP4 (Browser Recorder)' : 'WebM (VP9/VP8)',
      sizeBytes: blob.size,
      width: rw,
      height: rh,
      fps,
      hasAudio,
      durationSec: DURATION_SEC,
    };
  } finally {
    try {
      audioSrc?.stop();
    } catch {
      // ignore
    }
    try {
      await audioCtx?.close();
    } catch {
      // ignore
    }
    for (const tr of tracks) tr.stop();
    engine.setSize(prevSize.width, prevSize.height);
  }
}

export function triggerFileDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
