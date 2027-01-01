// Original WebAudio sounds: granite clack, ice rumble, sweeping and chimes.
let ctx = null;
let muted = false;
let rumble = null;

export function ensureAudio() {
  if (!ctx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) ctx = new AudioCtor();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (muted) stopRumble();
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gainValue = 0.08, slideTo = null) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(gainValue, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

function noiseBurst(dur, filterFreq, gainValue) {
  if (muted || !ensureAudio()) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

export function playLaunch() {
  noiseBurst(0.35, 420, 0.05);
  tone(180, 0.22, 'triangle', 0.035, 90);
}

export function playHit(strength = 0.5) {
  noiseBurst(0.09, 2400, 0.05 + strength * 0.12);
  tone(1250 + strength * 700, 0.13, 'triangle', 0.03 + strength * 0.06, 620);
}

export function playSweep() {
  noiseBurst(0.16, 950, 0.028);
}

export function playScore() {
  [523, 659, 784].forEach((freq, i) => setTimeout(() => tone(freq, 0.34, 'sine', 0.055), i * 110));
}

export function playButton() {
  tone(660, 0.07, 'triangle', 0.03);
}

export function startRumble() {
  if (muted || rumble || !ensureAudio()) return;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
    data[i] = last;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  rumble = { source, gain };
}

export function stopRumble() {
  if (!rumble) return;
  try { rumble.source.stop(); } catch { /* already stopped */ }
  rumble = null;
}
