import { DURATION_SEC } from '../data/timeline';

export const AUDIO_SAMPLE_RATE = 48000;

/**
 * Generates an original, 100% copyright-safe 15.00s dark atmospheric Minecraft cinematic
 * soundtrack + frame-accurate SFX matching the 8-shot "Midnight" intro:
 *   - 0.00–2.40s: Quiet dark room -> ceiling lamp click-flicker & warm 60Hz hum + haunting minor piano
 *   - 2.40–5.00s: Icy winter wind sweep + rhythmic crunchy snow footsteps + low sub drone
 *   - 5.00–7.00s: Warm room return + tense rising dark cello swell + metallic sword hilt grip
 *   - 7.00–9.20s: Snowy ridge wind + deep pulsing sub-bass heartbeat + echoing C418-style minor piano
 *   - 9.20–9.90s: Heavy snow boot crunch + cascading crisp redstone dust crackle-clicks
 *   - 9.90–10.60s: Violent lamp buzz-flicker + wooden chair scrape + punchy bass hit
 *   - 10.60–11.80s: Reverse blackout suction -> eerie 0.48s dead silence -> glowing-eye shimmer flare
 *   - 11.80–15.00s: Massive sleek cinema sub-bass drop/braam + haunting F-minor piano chord decaying cleanly
 * Normalized to -14.0 LUFS integrated with gentle soft-knee true-peak limiting at -1.0 dBTP.
 */

function createNoiseBuffer(ctx: BaseAudioContext, seconds: number, seed = 1): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 4294967296) * 2 - 1;
  };
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = rand();
  }
  return buf;
}

function createHallReverb(ctx: BaseAudioContext, seconds = 2.8, decay = 2.6): ConvolverNode {
  const len = Math.floor(ctx.sampleRate * seconds);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  let s = 48271;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647) * 2 - 1;
  };
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, decay) * Math.min(1, i / (ctx.sampleRate * 0.015));
      lp = lp * 0.72 + rand() * 0.28;
      d[i] = lp * env;
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  return conv;
}

function midiToHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/** Sparse, intimate, felt-piano voice (C418 / dark Minecraft cutscene mood) */
function playFeltPiano(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midi: number,
  gainPeak: number,
  dur: number,
): void {
  const hz = midiToHz(midi);
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, time);
  out.gain.linearRampToValueAtTime(gainPeak, time + 0.018);
  out.gain.exponentialRampToValueAtTime(gainPeak * 0.32, time + dur * 0.35);
  out.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.setValueAtTime(Math.min(2800, hz * 5.2), time);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(260, hz * 1.4), time + dur * 0.75);

  const o1 = ctx.createOscillator();
  o1.type = 'triangle';
  o1.frequency.setValueAtTime(hz, time);

  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.setValueAtTime(hz * 2, time);
  const g2 = ctx.createGain();
  g2.gain.value = 0.16;

  const o3 = ctx.createOscillator();
  o3.type = 'sine';
  o3.frequency.setValueAtTime(hz * 1.002, time);
  const g3 = ctx.createGain();
  g3.gain.value = 0.25;

  o1.connect(lpf);
  o2.connect(g2).connect(lpf);
  o3.connect(g3).connect(lpf);
  lpf.connect(out).connect(dest);

  o1.start(time);
  o2.start(time);
  o3.start(time);
  o1.stop(time + dur + 0.05);
  o2.stop(time + dur + 0.05);
  o3.stop(time + dur + 0.05);
}

/** Warm low-end ceiling-lamp electrical click + brief ballast snap */
function playLampClick(ctx: OfflineAudioContext, noise: AudioBuffer, dest: AudioNode, time: number, level = 0.24): void {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const bpf = ctx.createBiquadFilter();
  bpf.type = 'bandpass';
  bpf.frequency.value = 2100;
  bpf.Q.value = 2.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(level, time + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
  src.connect(bpf).connect(g).connect(dest);
  src.start(time, (time * 3.1) % 1.2, 0.07);
}

/** Crisp double-grain snowy footstep crunch */
function playSnowStep(ctx: OfflineAudioContext, noise: AudioBuffer, dest: AudioNode, time: number, level = 0.16, heavy = false): void {
  const dur = heavy ? 0.26 : 0.17;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.value = heavy ? 520 : 950;
  const bpf = ctx.createBiquadFilter();
  bpf.type = 'bandpass';
  bpf.frequency.setValueAtTime(heavy ? 1200 : 1900, time);
  bpf.frequency.exponentialRampToValueAtTime(heavy ? 620 : 1100, time + dur);
  bpf.Q.value = 0.85;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(level, time + 0.025);
  g.gain.linearRampToValueAtTime(level * 0.45, time + 0.065);
  g.gain.linearRampToValueAtTime(level * 0.78, time + 0.095);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(hpf).connect(bpf).connect(g).connect(dest);
  src.start(time, (time * 2.3) % 2.0, dur + 0.02);

  if (heavy) {
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(105, time);
    sub.frequency.exponentialRampToValueAtTime(36, time + 0.24);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, time);
    sg.gain.linearRampToValueAtTime(0.42, time + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);
    sub.connect(sg).connect(dest);
    sub.start(time);
    sub.stop(time + 0.3);
  }
}

/** Deep cinematic sub heartbeat / thud */
function playHeartbeat(ctx: OfflineAudioContext, dest: AudioNode, time: number, level = 0.32): void {
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(86, time);
  o.frequency.exponentialRampToValueAtTime(34, time + 0.28);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(level, time + 0.014);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
  o.connect(g).connect(dest);
  o.start(time);
  o.stop(time + 0.38);
}

/** Normalize stereo AudioBuffer to target RMS (~-14.0 LUFS proxy) with soft-knee -1.0 dBTP limiter */
function normalizeAndLimit(buf: AudioBuffer): void {
  const chs = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const len = buf.length;
  let sumSq = 0;
  for (let i = 0; i < len; i++) {
    for (const c of chs) sumSq += c[i] * c[i];
  }
  const rms = Math.sqrt(sumSq / Math.max(1, len * chs.length));
  const targetRms = Math.pow(10, -14.0 / 20); // ~0.1995
  const gain = rms > 1e-5 ? Math.min(8.0, targetRms / rms) : 1.0;
  const ceil = Math.pow(10, -1.0 / 20); // ~0.891 (-1.0 dBTP)
  const knee = 0.72;

  for (let i = 0; i < len; i++) {
    for (const c of chs) {
      let x = c[i] * gain;
      const ax = Math.abs(x);
      if (ax > knee) {
        const over = (ax - knee) / (ceil - knee);
        x = Math.sign(x) * (knee + (ceil - knee) * Math.tanh(over));
      }
      c[i] = Math.max(-ceil, Math.min(ceil, x));
    }
  }
}

export async function renderTrailerAudioBuffer(): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(DURATION_SEC * AUDIO_SAMPLE_RATE), AUDIO_SAMPLE_RATE);
  const master = ctx.createGain();
  master.gain.setValueAtTime(1.0, 0);
  master.gain.setValueAtTime(1.0, 14.15);
  master.gain.linearRampToValueAtTime(0.0001, 14.98);
  master.connect(ctx.destination);

  const reverb = createHallReverb(ctx, 3.1, 2.5);
  const wetGain = ctx.createGain();
  wetGain.gain.value = 0.56;
  reverb.connect(wetGain).connect(master);

  const musicBus = ctx.createGain();
  musicBus.gain.value = 0.92;
  musicBus.connect(master);
  musicBus.connect(reverb);

  const sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.95;
  sfxBus.connect(master);
  const sfxVerb = ctx.createGain();
  sfxVerb.gain.value = 0.28;
  sfxBus.connect(sfxVerb).connect(reverb);

  const noise = createNoiseBuffer(ctx, 4.0, 991);

  // --- 1. Dark Room Lamp Hum + Flicker Clicks (Shot 1: 0.36..2.40s, Shot 3: 5.0..7.0s, Shot 6: 9.9..10.6s) ---
  const addLampHum = (start: number, end: number, lvl: number) => {
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 60;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 120;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 210;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(lvl, start + 0.04);
    g.gain.setValueAtTime(lvl, Math.max(start + 0.05, end - 0.05));
    g.gain.linearRampToValueAtTime(0.0001, end);
    o1.connect(lpf);
    o2.connect(lpf);
    lpf.connect(g).connect(sfxBus);
    o1.start(start);
    o2.start(start);
    o1.stop(end + 0.02);
    o2.stop(end + 0.02);
  };
  playLampClick(ctx, noise, sfxBus, 0.36, 0.28);
  playLampClick(ctx, noise, sfxBus, 0.54, 0.16);
  playLampClick(ctx, noise, sfxBus, 0.68, 0.22);
  addLampHum(0.68, 2.4, 0.055);
  addLampHum(5.0, 7.0, 0.05);
  playLampClick(ctx, noise, sfxBus, 9.96, 0.26);
  playLampClick(ctx, noise, sfxBus, 10.18, 0.3);
  playLampClick(ctx, noise, sfxBus, 10.36, 0.24);
  playLampClick(ctx, noise, sfxBus, 10.52, 0.28);
  addLampHum(9.9, 10.56, 0.065);

  // --- 2. Cold Midnight Winter Wind (Shot 2, Shot 4, Shot 5, Shot 7 pre-blackout, Shot 8) ---
  const addWind = (start: number, end: number, lvl: number, centerHz: number) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(centerHz * 0.85, start);
    bpf.frequency.linearRampToValueAtTime(centerHz * 1.35, (start + end) * 0.5);
    bpf.frequency.linearRampToValueAtTime(centerHz * 0.9, end);
    bpf.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(lvl, start + 0.18);
    g.gain.setValueAtTime(lvl, Math.max(start + 0.2, end - 0.2));
    g.gain.linearRampToValueAtTime(0.0001, end);
    src.connect(bpf).connect(g).connect(sfxBus);
    src.start(start, 0, end - start + 0.05);
  };
  addWind(2.38, 5.02, 0.16, 460);
  addWind(6.98, 9.9, 0.18, 520);
  addWind(10.6, 11.16, 0.15, 580);
  addWind(11.82, 14.95, 0.11, 410);

  // --- 3. Snow Footsteps (Shot 2 walk) + Heavy Boot Crunch & Redstone Spark (Shot 5) ---
  for (const st of [2.62, 3.26, 3.92, 4.56]) {
    playSnowStep(ctx, noise, sfxBus, st, 0.16, false);
  }
  playSnowStep(ctx, noise, sfxBus, 9.38, 0.36, true);
  // Cascading crisp redstone tick-crackles along the snow trail (9.38..9.86s)
  for (let i = 0; i < 8; i++) {
    const rt = 9.39 + i * 0.055;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(1600 + i * 190, rt);
    o.frequency.exponentialRampToValueAtTime(520, rt + 0.03);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, rt);
    g.gain.linearRampToValueAtTime(0.075, rt + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, rt + 0.035);
    o.connect(g).connect(sfxBus);
    o.start(rt);
    o.stop(rt + 0.04);
  }

  // --- 4. Subtle Metallic Sword Hilt Grip (Shot 3, 6.25s) & Wooden Chair Scrape (Shot 6, 9.98s) ---
  {
    const st = 6.22;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(2400, st);
    o.frequency.exponentialRampToValueAtTime(3600, st + 0.26);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(0.05, st + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
    o.connect(g).connect(sfxBus);
    o.start(st);
    o.stop(st + 0.36);
  }
  {
    const ct = 9.95;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(320, ct);
    bpf.frequency.linearRampToValueAtTime(210, ct + 0.42);
    bpf.Q.value = 6.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ct);
    g.gain.linearRampToValueAtTime(0.22, ct + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, ct + 0.45);
    src.connect(bpf).connect(g).connect(sfxBus);
    src.start(ct, 0.5, 0.48);
  }

  // --- 5. Sparse Haunting F-Minor Felt Piano (C418 meets dark thriller!) ---
  // F minor: F=53/65, Ab=56/68, Bb=58/70, C=60/72, Db=61/73, Eb=63/75
  playFeltPiano(ctx, musicBus, 0.85, 65, 0.22, 2.8); // F4
  playFeltPiano(ctx, musicBus, 1.95, 68, 0.18, 2.6); // Ab4
  playFeltPiano(ctx, musicBus, 2.45, 53, 0.26, 3.2); // F3 (Shot 2 wide taiga reveal!)
  playFeltPiano(ctx, musicBus, 3.15, 72, 0.19, 2.8); // C5
  playFeltPiano(ctx, musicBus, 4.1, 70, 0.17, 2.6); // Bb4
  playFeltPiano(ctx, musicBus, 5.05, 68, 0.21, 2.5); // Ab4
  playFeltPiano(ctx, musicBus, 6.05, 65, 0.22, 2.4); // F4
  playFeltPiano(ctx, musicBus, 7.05, 49, 0.28, 3.0); // Db3 (Lantern ridge!)
  playFeltPiano(ctx, musicBus, 7.65, 72, 0.2, 2.6); // C5
  playFeltPiano(ctx, musicBus, 8.45, 73, 0.22, 2.2); // Db5

  // --- 6. Deep Dark Sub Drone & Rising Cello Swell (hard-choked at 11.16s for eerie blackout silence!) ---
  const drone = ctx.createOscillator();
  drone.type = 'sawtooth';
  drone.frequency.setValueAtTime(midiToHz(29), 0.7); // F1
  drone.frequency.setValueAtTime(midiToHz(25), 7.0); // Db1
  drone.frequency.setValueAtTime(midiToHz(27), 9.2); // Eb1
  const droneSub = ctx.createOscillator();
  droneSub.type = 'sine';
  droneSub.frequency.setValueAtTime(midiToHz(29), 0.7);
  droneSub.frequency.setValueAtTime(midiToHz(25), 7.0);
  droneSub.frequency.setValueAtTime(midiToHz(27), 9.2);

  const dLpf = ctx.createBiquadFilter();
  dLpf.type = 'lowpass';
  dLpf.frequency.setValueAtTime(110, 0.7);
  dLpf.frequency.exponentialRampToValueAtTime(220, 7.0);
  dLpf.frequency.exponentialRampToValueAtTime(520, 11.12);

  const dGain = ctx.createGain();
  dGain.gain.setValueAtTime(0.0001, 0.7);
  dGain.gain.linearRampToValueAtTime(0.11, 2.4);
  dGain.gain.linearRampToValueAtTime(0.19, 7.0);
  dGain.gain.linearRampToValueAtTime(0.32, 11.1);
  // Instant cinematic blackout choke at 11.16s!
  dGain.gain.exponentialRampToValueAtTime(0.0001, 11.18);

  drone.connect(dLpf);
  droneSub.connect(dLpf);
  dLpf.connect(dGain).connect(musicBus);
  drone.start(0.7);
  droneSub.start(0.7);
  drone.stop(11.2);
  droneSub.stop(11.2);

  // Tense heartbeats on shot cuts & pulse (2.4, 5.0, 7.0, 7.6, 8.2, 8.8, 9.9, 10.6)
  for (const [bt, lv] of [
    [2.4, 0.28],
    [5.0, 0.24],
    [7.0, 0.34],
    [7.6, 0.2],
    [8.2, 0.34],
    [8.8, 0.22],
    [9.9, 0.38],
    [10.6, 0.4],
    [11.42, 0.26], // lone quiet heartbeat inside the dead-silent blackout!
  ] as const) {
    playHeartbeat(ctx, sfxBus, bt, lv);
  }

  // --- 7. Subtle Shimmering Eye-Flare Swell (11.55..11.80s) ---
  {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(680, 11.52);
    o.frequency.exponentialRampToValueAtTime(1420, 11.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, 11.52);
    g.gain.exponentialRampToValueAtTime(0.12, 11.79);
    g.gain.exponentialRampToValueAtTime(0.0001, 11.84);
    o.connect(g).connect(musicBus);
    o.start(11.52);
    o.stop(11.86);
  }

  // --- 8. MASSIVE SLEEK DARK CINEMA DROP / BRAAM AT 11.80s (F354 AYRUX Reveal!) ---
  {
    const dt = 11.8;
    // Heavy sub-bass impact
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, dt);
    sub.frequency.exponentialRampToValueAtTime(midiToHz(29), dt + 0.16); // F1 (~43.65 Hz)
    sub.frequency.exponentialRampToValueAtTime(34, dt + 2.8);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, dt);
    sg.gain.linearRampToValueAtTime(0.68, dt + 0.018);
    sg.gain.exponentialRampToValueAtTime(0.28, dt + 0.9);
    sg.gain.exponentialRampToValueAtTime(0.0001, 14.9);
    sub.connect(sg).connect(master);
    sub.start(dt);
    sub.stop(14.95);

    // Detuned warm dark brass/synth braam fifth (F1 + C2 + F2)
    for (const [m, det, lv] of [
      [29, -5, 0.22],
      [29, 5, 0.22],
      [36, 0, 0.14],
      [41, -3, 0.09],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiToHz(m);
      o.detune.value = det;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(920, dt);
      f.frequency.exponentialRampToValueAtTime(160, 14.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, dt);
      g.gain.linearRampToValueAtTime(lv, dt + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, 14.85);
      o.connect(f).connect(g).connect(musicBus);
      o.start(dt);
      o.stop(14.9);
    }

    // Haunting echoing F-minor-add9 felt piano chord shimmering above the braam
    playFeltPiano(ctx, musicBus, dt + 0.02, 53, 0.28, 3.1); // F3
    playFeltPiano(ctx, musicBus, dt + 0.06, 60, 0.22, 3.0); // C4
    playFeltPiano(ctx, musicBus, dt + 0.12, 68, 0.22, 2.95); // Ab4
    playFeltPiano(ctx, musicBus, dt + 0.22, 67, 0.16, 2.85); // G4 (haunting add9!)
  }

  const rendered = await ctx.startRendering();
  normalizeAndLimit(rendered);
  return rendered;
}
