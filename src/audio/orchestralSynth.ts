import { DROP_TIME_SEC, DURATION_SEC, mulberry32 } from '../data/timeline';

export const AUDIO_SAMPLE_RATE = 48000;

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  const len = Math.ceil(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const rand = mulberry32(seed);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      data[i] = rand() * 2 - 1;
    }
  }
  return buf;
}

/** Lush stereo scoring-stage hall impulse response */
function createHallImpulse(ctx: BaseAudioContext, seconds = 2.6, decay = 2.9): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.ceil(sr * seconds);
  const buf = ctx.createBuffer(2, len, sr);
  const rand = mulberry32(88421);
  const preDelay = Math.floor(sr * 0.022);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = preDelay; i < len; i++) {
      const t = (i - preDelay) / (len - preDelay);
      const env = Math.pow(1 - t, decay);
      const white = rand() * 2 - 1;
      // Progressive high-frequency air damping
      const alpha = 0.28 * (1 - t * 0.72);
      lp += alpha * (white - lp);
      data[i] = lp * env * 1.6;
    }
  }
  return buf;
}

/** Smooth soft-knee saturation curve for warm cinematic brass & limiter */
function makeSoftClipCurve(drive = 1.6): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

/**
 * Normalize rendered stereo AudioBuffer toward -14.0 LUFS integrated loudness
 * with a clean soft-knee true-peak ceiling at -1.0 dBTP (0.891).
 */
function normalizeToYoutubeLufs(buffer: AudioBuffer, targetLufs = -14.0): void {
  const nCh = buffer.numberOfChannels;
  const len = buffer.length;
  // Approximate integrated K-weighted energy using active frames (skip tiny silence tails)
  const blockSize = Math.floor(buffer.sampleRate * 0.1);
  let sumSq = 0;
  let activeBlocks = 0;
  for (let start = 0; start < len; start += blockSize) {
    const end = Math.min(len, start + blockSize);
    let bSq = 0;
    for (let ch = 0; ch < nCh; ch++) {
      const d = buffer.getChannelData(ch);
      for (let i = start; i < end; i++) {
        bSq += d[i] * d[i];
      }
    }
    const bMean = bSq / ((end - start) * nCh);
    if (bMean > 1e-5) {
      sumSq += bMean;
      activeBlocks++;
    }
  }
  if (activeBlocks === 0) return;
  const rms = Math.sqrt(sumSq / activeBlocks);
  const estLufs = 20 * Math.log10(Math.max(1e-6, rms)) - 0.691;
  const gainDb = Math.max(-18, Math.min(18, targetLufs - estLufs));
  const gain = Math.pow(10, gainDb / 20);
  const ceiling = 0.891; // -1.0 dBTP
  const fadeOutSamples = Math.floor(buffer.sampleRate * 0.45);
  const fadeInSamples = Math.floor(buffer.sampleRate * 0.04);

  for (let ch = 0; ch < nCh; ch++) {
    const d = buffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      let s = d[i] * gain;
      // Clean soft-knee limiter above 0.72
      const a = Math.abs(s);
      if (a > 0.72) {
        const excess = (a - 0.72) / (ceiling - 0.72);
        s = Math.sign(s) * (0.72 + (ceiling - 0.72) * Math.tanh(excess));
      }
      if (i < fadeInSamples) {
        s *= i / fadeInSamples;
      }
      if (i > len - fadeOutSamples) {
        const p = (len - i) / fadeOutSamples;
        s *= p * p;
      }
      d[i] = Math.max(-ceiling, Math.min(ceiling, s));
    }
  }
}

let cachedBufferPromise: Promise<AudioBuffer> | null = null;

/**
 * Pre-renders the complete 15.000s, 120 BPM D-minor epic orchestral trailer score
 * and frame-accurate SFX into a stereo 48kHz AudioBuffer (100% original & copyright-safe).
 */
export function renderTrailerAudioBuffer(): Promise<AudioBuffer> {
  if (cachedBufferPromise) return cachedBufferPromise;
  cachedBufferPromise = synthesizeTrailerAudio().catch((err) => {
    cachedBufferPromise = null;
    throw err;
  });
  return cachedBufferPromise;
}

async function synthesizeTrailerAudio(): Promise<AudioBuffer> {
  const totalSamples = Math.ceil(AUDIO_SAMPLE_RATE * DURATION_SEC);
  const ctx = new OfflineAudioContext(2, totalSamples, AUDIO_SAMPLE_RATE);

  // Master buses: dry + hall reverb + pre-drop choke bus (for crisp 1-frame silence at F359!)
  const master = ctx.createGain();
  master.gain.value = 0.92;
  master.connect(ctx.destination);

  const musicBus = ctx.createGain();
  musicBus.gain.setValueAtTime(0.88, 0);
  // Dramatic crisp choke right before the 12.00s drop (11.50 -> 11.965s)
  musicBus.gain.setValueAtTime(0.88, 11.44);
  musicBus.gain.linearRampToValueAtTime(0.06, 11.52);
  musicBus.gain.setValueAtTime(0.06, 11.95);
  musicBus.gain.linearRampToValueAtTime(0.0, 11.958);
  musicBus.gain.setValueAtTime(1.05, DROP_TIME_SEC);
  musicBus.gain.setValueAtTime(1.05, 13.7);
  musicBus.gain.exponentialRampToValueAtTime(0.0008, 14.96);

  const sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.96;

  // Hall reverb send
  const reverb = ctx.createConvolver();
  reverb.buffer = createHallImpulse(ctx, 2.7, 2.8);
  const reverbWet = ctx.createGain();
  reverbWet.gain.setValueAtTime(0.42, 0);
  // Also choke reverb briefly during the pre-drop silence breath for maximum punch!
  reverbWet.gain.setValueAtTime(0.42, 11.45);
  reverbWet.gain.linearRampToValueAtTime(0.08, 11.56);
  reverbWet.gain.setValueAtTime(0.0, 11.958);
  reverbWet.gain.setValueAtTime(0.48, DROP_TIME_SEC);

  const reverbSend = ctx.createGain();
  reverbSend.gain.value = 0.72;
  reverbSend.connect(reverb);
  reverb.connect(reverbWet);
  reverbWet.connect(master);

  musicBus.connect(master);
  sfxBus.connect(master);

  // Gentle brass warmth shaper
  const brassDrive = ctx.createWaveShaper();
  brassDrive.curve = makeSoftClipCurve(1.45);
  brassDrive.oversample = '2x';
  brassDrive.connect(musicBus);
  brassDrive.connect(reverbSend);

  const noiseBuf = createNoiseBuffer(ctx, 4.0, 1337);

  // =========================================================================
  // INSTRUMENT HELPERS
  // =========================================================================

  /** Lush stereo orchestral string ensemble voice */
  const playStringNote = (
    midi: number,
    start: number,
    dur: number,
    vol: number,
    cutoffStart: number,
    cutoffPeak: number,
    attack = 0.35,
    release = 0.45,
  ) => {
    const freq = midiToHz(midi);
    const detunes = [-11, -4.5, 4.5, 11];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(cutoffStart, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, cutoffPeak), start + Math.min(dur * 0.65, attack + 0.6));
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, cutoffStart * 0.9), start + dur + release);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + attack);
    env.gain.setValueAtTime(vol * 0.92, start + dur);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur + release);

    const pan = ctx.createStereoPanner();
    pan.pan.value = ((midi % 7) - 3) * 0.14;

    filter.connect(env);
    env.connect(pan);
    pan.connect(musicBus);
    pan.connect(reverbSend);

    for (const dt of detunes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = dt;
      osc.connect(filter);
      osc.start(start);
      osc.stop(start + dur + release + 0.04);
    }
  };

  /** Punchy rhythmic spiccato string pulse */
  const playSpiccato = (midi: number, start: number, vol: number, accent = false) => {
    const freq = midiToHz(midi);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = accent ? 2.4 : 1.4;
    filter.frequency.setValueAtTime(accent ? 2800 : 1700, start);
    filter.frequency.exponentialRampToValueAtTime(420, start + 0.16);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol * (accent ? 1.4 : 1.0), start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);

    const pan = ctx.createStereoPanner();
    pan.pan.value = ((start * 13) % 1) * 0.7 - 0.35;

    filter.connect(env);
    env.connect(pan);
    pan.connect(musicBus);
    pan.connect(reverbSend);

    for (const dt of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = dt;
      osc.connect(filter);
      osc.start(start);
      osc.stop(start + 0.22);
    }
  };

  /** Heroic French horn / epic brass section */
  const playBrass = (
    midi: number,
    start: number,
    dur: number,
    vol: number,
    bright = 2400,
    attack = 0.09,
    panVal = 0,
  ) => {
    const freq = midiToHz(midi);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.8;
    filter.frequency.setValueAtTime(Math.max(180, freq * 1.4), start);
    filter.frequency.exponentialRampToValueAtTime(bright, start + attack + 0.08);
    filter.frequency.exponentialRampToValueAtTime(bright * 0.55, start + dur + 0.25);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + attack);
    env.gain.setValueAtTime(vol * 0.88, start + dur);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.42);

    const pan = ctx.createStereoPanner();
    pan.pan.value = panVal;

    filter.connect(env);
    env.connect(pan);
    pan.connect(brassDrive);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = freq;
    osc1.detune.value = -5;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = freq;
    osc2.detune.value = 5;
    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.value = freq * 0.5;
    const g3 = ctx.createGain();
    g3.gain.value = 0.35;

    osc1.connect(filter);
    osc2.connect(filter);
    osc3.connect(g3);
    g3.connect(filter);
    osc1.start(start);
    osc2.start(start);
    osc3.start(start);
    const stopAt = start + dur + 0.48;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  };

  /** Ethereal formant-filtered "Aah" choir note */
  const playChoir = (midi: number, start: number, dur: number, vol: number) => {
    const freq = midiToHz(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + 0.45);
    env.gain.setValueAtTime(vol * 0.9, start + dur);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.7);
    env.connect(musicBus);
    env.connect(reverbSend);

    const formants: [number, number, number][] = [
      [680, 4.5, 0.9],
      [1150, 5.5, 0.55],
      [2550, 6.0, 0.25],
    ];
    for (const [fHz, q, fg] of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fHz;
      bp.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = fg;
      bp.connect(g);
      g.connect(env);
      for (const dt of [-8, 8]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.detune.value = dt;
        osc.connect(bp);
        osc.start(start);
        osc.stop(start + dur + 0.75);
      }
    }
  };

  /** Sparkling celesta / chime bell note */
  const playBell = (midi: number, start: number, vol: number, dest: AudioNode = musicBus) => {
    const f = midiToHz(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);
    env.connect(dest);
    env.connect(reverbSend);

    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2.002;
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o1.connect(env);
    o2.connect(g2);
    g2.connect(env);
    o1.start(start);
    o2.start(start);
    o1.stop(start + 1.2);
    o2.stop(start + 1.2);
  };

  /** Deep cinematic Taiko / Gran Cassa war drum */
  const playTaiko = (start: number, vol: number, pitch = 1.0, dest: AudioNode = musicBus) => {
    // Low sine pitch-drop body
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118 * pitch, start);
    osc.frequency.exponentialRampToValueAtTime(40 * pitch, start + 0.24);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.58);
    osc.connect(env);
    env.connect(dest);
    osc.start(start);
    osc.stop(start + 0.62);

    // Filtered leather skin attack slap -> hall reverb
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420 * pitch, start);
    bp.Q.value = 1.1;
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, start);
    nEnv.gain.linearRampToValueAtTime(vol * 0.65, start + 0.004);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
    ns.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(dest);
    nEnv.connect(reverbSend);
    ns.start(start);
    ns.stop(start + 0.18);
  };

  /** Cinematic whoosh / air sweep */
  const playWhoosh = (
    start: number,
    dur: number,
    vol: number,
    fStart: number,
    fPeak: number,
    fEnd: number,
    panStart = -0.3,
    panEnd = 0.3,
  ) => {
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf;
    ns.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.8;
    bp.frequency.setValueAtTime(fStart, start);
    bp.frequency.exponentialRampToValueAtTime(fPeak, start + dur * 0.52);
    bp.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), start + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + dur * 0.48);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(panStart, start);
    pan.pan.linearRampToValueAtTime(panEnd, start + dur);

    ns.connect(bp);
    bp.connect(env);
    env.connect(pan);
    pan.connect(sfxBus);
    pan.connect(reverbSend);
    ns.start(start);
    ns.stop(start + dur + 0.03);
  };

  // =========================================================================
  // 1. EPIC ORCHESTRAL SCORE (D MINOR, 120 BPM, 15.0s)
  // =========================================================================

  // Warm sweeping string chords:
  // 0.0–2.5: Dm (sunrise) | 2.5–4.5: Bbmaj7 (hero armor) | 4.5–6.5: F/A -> C (islands dive)
  // 6.5–8.5: Gm9 (emerald cave wonder) | 8.5–10.0: Bb (mining) | 10.0–11.5: A5/A7 (climb!)
  // 12.0–14.8: MASSIVE Dm(add9) DROP!
  const chords: { t: number; d: number; notes: number[]; vol: number; c0: number; c1: number }[] = [
    { t: 0.0, d: 2.4, notes: [38, 50, 57, 62, 65], vol: 0.055, c0: 420, c1: 1400 },
    { t: 2.5, d: 1.9, notes: [46, 53, 58, 62, 69], vol: 0.068, c0: 560, c1: 2100 },
    { t: 4.5, d: 1.0, notes: [45, 53, 60, 65], vol: 0.072, c0: 720, c1: 2500 },
    { t: 5.5, d: 0.95, notes: [48, 55, 60, 64, 67], vol: 0.075, c0: 800, c1: 2700 },
    { t: 6.5, d: 1.9, notes: [43, 55, 58, 62, 69], vol: 0.072, c0: 600, c1: 2300 },
    { t: 8.5, d: 1.45, notes: [46, 53, 58, 62], vol: 0.082, c0: 900, c1: 3100 },
    { t: 10.0, d: 1.42, notes: [45, 52, 57, 61, 67], vol: 0.09, c0: 1100, c1: 3600 },
    { t: 12.0, d: 2.2, notes: [38, 45, 50, 57, 62, 64, 65, 69], vol: 0.105, c0: 1400, c1: 4200 },
  ];
  for (const ch of chords) {
    for (const n of ch.notes) {
      playStringNote(n, ch.t, ch.d, ch.vol, ch.c0, ch.c1, ch.t === 12.0 ? 0.06 : 0.28, 0.35);
    }
  }

  // Heroic French horn / brass melody
  const melody: [number, number, number, number][] = [
    // Sunrise & Diamond Armor motif (D4 - F4 - A4 - G4 - F4)
    [62, 0.5, 0.9, 0.095],
    [65, 1.5, 0.85, 0.11],
    [69, 2.5, 0.95, 0.135],
    [67, 3.5, 0.45, 0.125],
    [65, 4.0, 0.45, 0.125],
    // Floating islands dive soaring call (A4 - C5 - G4 - E4)
    [69, 4.5, 0.45, 0.14],
    [72, 5.0, 0.45, 0.15],
    [67, 5.5, 0.85, 0.145],
    // Emerald cave mystic horn (Bb4 - A4 - G4)
    [70, 6.5, 0.9, 0.13],
    [69, 7.5, 0.45, 0.125],
    [67, 8.0, 0.45, 0.125],
    // Montage rising heroic climb (F4 -> G4 -> A4 -> Bb4 -> C#5!)
    [65, 8.5, 0.45, 0.145],
    [67, 9.0, 0.45, 0.155],
    [69, 9.5, 0.45, 0.165],
    [70, 10.0, 0.45, 0.175],
    [72, 10.5, 0.45, 0.185],
    [73, 11.0, 0.42, 0.2],
  ];
  for (const [m, t, d, v] of melody) {
    playBrass(m, t, d, v, 2100 + t * 140, 0.07, -0.1);
  }

  // Driving spiccato ostinato (2.5s -> 11.45s, accelerating from 8ths to 16ths on montage!)
  const ostRoots = (t: number): number[] => {
    if (t < 4.5) return [46, 53, 58, 53];
    if (t < 5.5) return [45, 53, 60, 53];
    if (t < 6.5) return [48, 55, 60, 55];
    if (t < 8.5) return [43, 50, 55, 58];
    if (t < 10.0) return [46, 53, 58, 62];
    return [45, 52, 57, 61];
  };
  let stepIdx = 0;
  for (let t = 2.5; t < 8.45; t += 0.25) {
    const pat = ostRoots(t);
    playSpiccato(pat[stepIdx % pat.length], t, 0.068, stepIdx % 2 === 0);
    stepIdx++;
  }
  for (let t = 8.5; t < 11.44; t += 0.125) {
    const pat = ostRoots(t);
    playSpiccato(pat[stepIdx % pat.length], t, 0.088, stepIdx % 4 === 0);
    stepIdx++;
  }

  // Ethereal choir on emerald cave reveal (6.5..8.4s) & massive finale (12.0..14.4s)
  for (const n of [62, 67, 70]) playChoir(n, 6.55, 1.7, 0.085);
  for (const n of [62, 69, 74, 77]) playChoir(n, 12.02, 2.2, 0.14);

  // Sparkling sunrise & emerald cave celesta bell motif
  const sunriseBells: [number, number][] = [
    [74, 0.1], [77, 0.6], [81, 1.1], [86, 1.6], [81, 2.1],
    [74, 6.7], [79, 7.05], [82, 7.4], [86, 7.75], [81, 8.1],
    [86, 12.1], [81, 12.6], [77, 13.1], [74, 13.6],
  ];
  for (const [m, t] of sunriseBells) playBell(m, t, 0.055);

  // Deep sub-bass & monumental stacked brass power chord on THE DROP (12.00s / F360)!
  playBrass(38, 4.5, 1.8, 0.14, 720, 0.15, 0);
  playBrass(43, 6.5, 1.8, 0.15, 680, 0.18, 0);
  playBrass(46, 8.5, 1.4, 0.18, 920, 0.08, 0);
  playBrass(45, 10.0, 1.4, 0.21, 1250, 0.06, 0);

  // DROP CHORD at 12.00s (monstrous wide stereo low brass + upper triad!)
  const dropBrass: [number, number, number][] = [
    [38, 0.34, 0.0],
    [45, 0.26, -0.35],
    [50, 0.28, 0.35],
    [57, 0.24, -0.5],
    [62, 0.24, 0.5],
    [65, 0.19, -0.2],
    [69, 0.22, 0.2],
    [74, 0.18, 0.0],
  ];
  for (const [m, v, pan] of dropBrass) {
    playBrass(m, DROP_TIME_SEC, 2.35, v, 3400, 0.035, pan);
  }

  // Taiko war drums & rhythmic percussion
  // Gentle heartbeat in Shot 2
  playTaiko(2.5, 0.42, 0.85);
  playTaiko(3.5, 0.46, 0.85);
  playTaiko(4.0, 0.38, 1.05);
  // Driving pulse in Shot 3 & 4
  for (const t of [4.5, 5.0, 5.5, 5.75, 6.0, 6.5, 7.0, 7.5, 8.0, 8.25]) {
    playTaiko(t, t % 1 === 0.5 ? 0.58 : 0.44, t % 1 === 0.5 ? 0.82 : 1.12);
  }
  // Heavy slams synced to every single montage beat (8.5..11.0)
  for (const t of [8.5, 9.0, 9.5, 10.0, 10.5, 11.0]) {
    playTaiko(t, 0.78, 0.78);
  }
  // Accelerating war-drum roll into the drop breath (11.0..11.45s)
  for (let t = 11.0; t < 11.44; t += 0.085) {
    const p = (t - 11.0) / 0.44;
    playTaiko(t, 0.45 + p * 0.45, 0.95 + p * 0.55);
  }
  // Triumphant massive drum hits on & after the drop
  playTaiko(12.0, 0.98, 0.68, sfxBus);
  playTaiko(12.5, 0.62, 0.95);
  playTaiko(13.0, 0.74, 0.75);

  // =========================================================================
  // 2. FRAME-ACCURATE TRAILER SFX (100% ORIGINAL SYNTHESIZED)
  // =========================================================================

  // F0 (0.00s): Soft sunrise morning breeze
  playWhoosh(0.0, 2.5, 0.09, 280, 560, 320, -0.4, 0.4);

  // F96 (3.20s): Diamond armor metallic glint / shing!
  for (const [hz, delay, vol] of [
    [2840, 0.0, 0.16],
    [4260, 0.03, 0.14],
    [5680, 0.06, 0.1],
    [6400, 0.09, 0.08],
  ] as [number, number, number][]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(hz, 3.2 + delay);
    o.frequency.exponentialRampToValueAtTime(hz * 1.04, 3.2 + delay + 0.35);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, 3.2 + delay);
    e.gain.linearRampToValueAtTime(vol, 3.2 + delay + 0.008);
    e.gain.exponentialRampToValueAtTime(0.0001, 3.2 + delay + 0.52);
    o.connect(e);
    e.connect(sfxBus);
    e.connect(reverbSend);
    o.start(3.2 + delay);
    o.stop(3.2 + delay + 0.56);
  }

  // F112 (3.73s): Crisp cape cloth whoosh on head turn
  playWhoosh(3.68, 0.32, 0.18, 220, 780, 240, 0.3, -0.2);

  // F132 (4.40s): Cliff dive launch whoosh + rushing wind bed
  playWhoosh(4.38, 0.65, 0.38, 180, 1450, 320, -0.2, 0.4);
  playWhoosh(4.75, 1.75, 0.22, 420, 980, 1400, 0.35, -0.35);

  // F165 (5.50s): Fast dual Doppler fly-by whoosh between floating islands
  playWhoosh(5.32, 0.46, 0.42, 340, 2400, 210, -0.8, 0.8);

  // F192 (6.40s): Plunge sub-whoosh into emerald cave
  playWhoosh(6.35, 0.55, 0.46, 1600, 520, 110, 0, 0);

  // F210 (7.00s): Heavy hero superhero landing thud + gravel crunch
  playTaiko(7.0, 0.88, 0.62, sfxBus);
  playWhoosh(7.0, 0.28, 0.32, 1200, 620, 180, -0.1, 0.1);

  // F255 (8.50s): Smash-cut transient + pickaxe swing whoosh
  playWhoosh(8.46, 0.18, 0.26, 400, 1900, 600, 0, 0);
  playWhoosh(8.8, 0.22, 0.32, 260, 1400, 380, -0.3, 0.3);

  // F270 (9.00s): Pickaxe strike + emerald ore shatter + ascending XP orb dings!
  playTaiko(9.0, 0.72, 0.95, sfxBus);
  // Crisp stone shatter bursts
  for (let i = 0; i < 6; i++) {
    playWhoosh(9.0 + i * 0.032, 0.09, 0.28 - i * 0.03, 2600 - i * 240, 1800, 700, (i % 2 ? -0.4 : 0.4), 0);
  }
  // Sparkling ascending glassy XP chime dings
  for (const [m, delay] of [[86, 0.04], [89, 0.1], [93, 0.16], [98, 0.22]] as [number, number][]) {
    playBell(m, 9.0 + delay, 0.14, sfxBus);
  }

  // F285 (9.50s): Cut whoosh + 3 crisp crafting placement pops
  playWhoosh(9.46, 0.18, 0.28, 500, 2100, 450, 0.4, -0.4);
  for (const [tPop, m] of [[9.58, 72], [9.7, 76], [9.82, 79]] as [number, number][]) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(midiToHz(m), tPop);
    o.frequency.exponentialRampToValueAtTime(midiToHz(m + 5), tPop + 0.045);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, tPop);
    e.gain.linearRampToValueAtTime(0.28, tPop + 0.004);
    e.gain.exponentialRampToValueAtTime(0.0001, tPop + 0.09);
    o.connect(e);
    e.connect(sfxBus);
    o.start(tPop);
    o.stop(tPop + 0.11);
  }

  // F300 (10.00s): Enchanted Sword Forge burst (anvil ring + magical chord!)
  playTaiko(10.0, 0.65, 1.05, sfxBus);
  for (const [hz, v] of [[1180, 0.18], [1790, 0.14], [2680, 0.1], [3520, 0.08]] as [number, number][]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = hz;
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, 10.0);
    e.gain.linearRampToValueAtTime(v, 10.004);
    e.gain.exponentialRampToValueAtTime(0.0001, 10.62);
    o.connect(e);
    e.connect(sfxBus);
    e.connect(reverbSend);
    o.start(10.0);
    o.stop(10.65);
  }
  for (const [m, d] of [[74, 0.02], [81, 0.06], [86, 0.1], [93, 0.14]] as [number, number][]) {
    playBell(m, 10.0 + d, 0.11, sfxBus);
  }

  // F315 (10.50s): Whip cut + F320 (10.68s) tense Creeper-style fuse sizzle hiss
  playWhoosh(10.46, 0.18, 0.3, 420, 2200, 380, -0.5, 0.5);
  {
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(3200, 10.68);
    bp.frequency.exponentialRampToValueAtTime(7600, 10.99);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, 10.68);
    e.gain.linearRampToValueAtTime(0.32, 10.97);
    e.gain.setValueAtTime(0.0001, 11.0);
    ns.connect(bp);
    bp.connect(e);
    e.connect(sfxBus);
    ns.start(10.68);
    ns.stop(11.01);
  }

  // F330 (11.00s): Fierce Diamond Sword Slash + spark impact!
  playTaiko(11.0, 0.9, 0.72, sfxBus);
  playWhoosh(10.95, 0.32, 0.62, 650, 4800, 520, -0.7, 0.7);
  {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(2200, 10.98);
    o.frequency.exponentialRampToValueAtTime(680, 11.24);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, 10.98);
    e.gain.linearRampToValueAtTime(0.24, 11.005);
    e.gain.exponentialRampToValueAtTime(0.0001, 11.28);
    o.connect(hp);
    hp.connect(e);
    e.connect(sfxBus);
    e.connect(reverbSend);
    o.start(10.98);
    o.stop(11.3);
  }
  // Punchy Minecraft critical-hit crystalline ping & meaty crunch at 11.005s
  for (const [cf, ct, cg] of [[1568, 11.004, 0.2], [2349, 11.018, 0.16], [190, 11.002, 0.34]] as const) {
    const o = ctx.createOscillator();
    o.type = cf < 400 ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(cf, ct);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, cf * (cf < 400 ? 0.32 : 1.08)), ct + 0.14);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, ct);
    e.gain.linearRampToValueAtTime(cg, ct + 0.006);
    e.gain.exponentialRampToValueAtTime(0.0001, ct + 0.16);
    o.connect(e);
    e.connect(sfxBus);
    if (cf > 400) e.connect(reverbSend);
    o.start(ct);
    o.stop(ct + 0.18);
  }
  // Sparkling crystalline amethyst/emerald lush-cave chimes during Shot 4 reveal (7.22..8.02s)
  for (const [ef, et, eg] of [[1174.66, 7.22, 0.11], [1396.91, 7.54, 0.1], [1760.0, 7.88, 0.12], [2093.0, 8.16, 0.09]] as const) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(ef, et);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, et);
    e.gain.linearRampToValueAtTime(eg, et + 0.012);
    e.gain.exponentialRampToValueAtTime(0.0001, et + 0.65);
    o.connect(e);
    e.connect(reverbSend);
    o.start(et);
    o.stop(et + 0.68);
  }

  // F344 (11.48s): Reverse-suction vacuum riser -> dead-silent choke at 11.96s!
  {
    const start = 11.48;
    const end = 11.96;
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.6;
    bp.frequency.setValueAtTime(140, start);
    bp.frequency.exponentialRampToValueAtTime(4600, end);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.001, start);
    e.gain.exponentialRampToValueAtTime(0.58, end - 0.008);
    e.gain.setValueAtTime(0.0001, end);
    ns.connect(bp);
    bp.connect(e);
    e.connect(sfxBus);
    ns.start(start);
    ns.stop(end + 0.01);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(95, start);
    o.frequency.exponentialRampToValueAtTime(880, end);
    const oe = ctx.createGain();
    oe.gain.setValueAtTime(0.001, start);
    oe.gain.exponentialRampToValueAtTime(0.28, end - 0.008);
    oe.gain.setValueAtTime(0.0001, end);
    o.connect(oe);
    oe.connect(sfxBus);
    o.start(start);
    o.stop(end + 0.01);
  }

  // F360 (12.00s): COLOSSAL AYRUX LOGO SLAM DROP!
  {
    // Sub-bass cinema boom drop (98Hz -> 29Hz)
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, DROP_TIME_SEC);
    sub.frequency.exponentialRampToValueAtTime(29, DROP_TIME_SEC + 1.65);
    const se = ctx.createGain();
    se.gain.setValueAtTime(0.0001, DROP_TIME_SEC);
    se.gain.linearRampToValueAtTime(0.92, DROP_TIME_SEC + 0.006);
    se.gain.exponentialRampToValueAtTime(0.0001, DROP_TIME_SEC + 2.2);
    sub.connect(se);
    se.connect(sfxBus);
    sub.start(DROP_TIME_SEC);
    sub.stop(DROP_TIME_SEC + 2.25);

    // Granite / metallic slam crack transient
    playWhoosh(DROP_TIME_SEC, 0.38, 0.68, 3200, 950, 140, 0, 0);
    // Anvil / golden gong ring
    for (const [hz, v] of [[587.3, 0.22], [880, 0.16], [1479.9, 0.12], [2349.3, 0.09]] as [number, number][]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hz;
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, DROP_TIME_SEC);
      e.gain.linearRampToValueAtTime(v, DROP_TIME_SEC + 0.005);
      e.gain.exponentialRampToValueAtTime(0.0001, DROP_TIME_SEC + 1.8);
      o.connect(e);
      e.connect(sfxBus);
      e.connect(reverbSend);
      o.start(DROP_TIME_SEC);
      o.stop(DROP_TIME_SEC + 1.85);
    }

    // Roaring fire burst + warm ember bed (12.0..14.8s)
    const fire = ctx.createBufferSource();
    fire.buffer = noiseBuf;
    fire.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1850, DROP_TIME_SEC);
    lp.frequency.exponentialRampToValueAtTime(420, DROP_TIME_SEC + 2.7);
    const fe = ctx.createGain();
    fe.gain.setValueAtTime(0.0001, DROP_TIME_SEC);
    fe.gain.linearRampToValueAtTime(0.46, DROP_TIME_SEC + 0.05);
    fe.gain.exponentialRampToValueAtTime(0.0008, 14.85);
    fire.connect(lp);
    lp.connect(fe);
    fe.connect(sfxBus);
    fire.start(DROP_TIME_SEC);
    fire.stop(14.9);

    // Delicate golden ember crackles
    const cr = mulberry32(4242);
    for (let i = 0; i < 18; i++) {
      const ct = 12.18 + cr() * 2.1;
      playWhoosh(ct, 0.035, 0.09, 4200 + cr() * 3500, 6200, 2800, (cr() - 0.5) * 1.4, (cr() - 0.5) * 1.4);
    }
  }

  // F388 (12.92s): Glossy diagonal metallic sheen shimmer across AYRUX letters
  playWhoosh(12.9, 0.85, 0.16, 1200, 5400, 1800, -0.75, 0.75);
  playBell(93, 13.05, 0.08, sfxBus);
  playBell(98, 13.28, 0.07, sfxBus);

  const rendered = await ctx.startRendering();
  normalizeToYoutubeLufs(rendered, -14.0);
  return rendered;
}
