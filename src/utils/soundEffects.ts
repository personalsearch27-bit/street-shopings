let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playDropTransitionSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 1. Overhead air whoosh (filtered noise descending in pitch)
  const bufferSize = Math.floor(ctx.sampleRate * 0.75);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const whooshSource = ctx.createBufferSource();
  whooshSource.buffer = noiseBuffer;

  const whooshFilter = ctx.createBiquadFilter();
  whooshFilter.type = 'bandpass';
  whooshFilter.Q.setValueAtTime(1.8, now);
  whooshFilter.frequency.setValueAtTime(920, now);
  whooshFilter.frequency.exponentialRampToValueAtTime(160, now + 0.42);

  const whooshGain = ctx.createGain();
  whooshGain.gain.setValueAtTime(0.001, now);
  whooshGain.gain.linearRampToValueAtTime(0.11, now + 0.14);
  whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

  whooshSource.connect(whooshFilter);
  whooshFilter.connect(whooshGain);
  whooshGain.connect(ctx.destination);
  whooshSource.start(now);
  whooshSource.stop(now + 0.48);

  // 2. Heavy suspension touchdown thud at ~0.38s
  const impactTime = now + 0.36;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(115, impactTime);
  osc.frequency.exponentialRampToValueAtTime(34, impactTime + 0.24);

  const thudGain = ctx.createGain();
  thudGain.gain.setValueAtTime(0.001, impactTime);
  thudGain.gain.linearRampToValueAtTime(0.28, impactTime + 0.015);
  thudGain.gain.exponentialRampToValueAtTime(0.001, impactTime + 0.28);

  osc.connect(thudGain);
  thudGain.connect(ctx.destination);
  osc.start(impactTime);
  osc.stop(impactTime + 0.3);

  // 3. Pressurized smoke hiss on impact
  const hissSource = ctx.createBufferSource();
  hissSource.buffer = noiseBuffer;

  const hissFilter = ctx.createBiquadFilter();
  hissFilter.type = 'highpass';
  hissFilter.frequency.setValueAtTime(1100, impactTime);

  const hissGain = ctx.createGain();
  hissGain.gain.setValueAtTime(0.001, impactTime);
  hissGain.gain.linearRampToValueAtTime(0.08, impactTime + 0.04);
  hissGain.gain.exponentialRampToValueAtTime(0.001, impactTime + 0.65);

  hissSource.connect(hissFilter);
  hissFilter.connect(hissGain);
  hissGain.connect(ctx.destination);
  hissSource.start(impactTime);
  hissSource.stop(impactTime + 0.68);
}

export function playGoLaunchSound(
  enabled: boolean,
  mode: 'launch-ride' | 'launch-drive' | 'launch-liftoff'
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  if (mode === 'launch-liftoff') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.95);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(550, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
  } else {
    osc.type = 'sawtooth';
    const baseFreq = mode === 'launch-ride' ? 92 : 64;
    const peakFreq = mode === 'launch-ride' ? 280 : 175;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.45);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.4, now + 0.95);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(980, now + 0.45);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
  }

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.1);
}

export function playStorePortalSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Two-hit deep cinematic "ta-dum" resonant impact
  const hits = [
    { time: now, freqStart: 92, freqEnd: 46, peak: 0.24, dur: 0.24 },
    { time: now + 0.16, freqStart: 138, freqEnd: 42, peak: 0.34, dur: 0.65 },
  ];

  for (const hit of hits) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hit.freqStart, hit.time);
    osc.frequency.exponentialRampToValueAtTime(hit.freqEnd, hit.time + hit.dur);

    gain.gain.setValueAtTime(0.001, hit.time);
    gain.gain.linearRampToValueAtTime(hit.peak, hit.time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, hit.time + hit.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(hit.time);
    osc.stop(hit.time + hit.dur + 0.05);
  }
}

