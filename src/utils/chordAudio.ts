import type { ChordVoicing, InstrumentMode } from '../types/cifra';
import {
  getInstrumentChordVoicing,
  OPEN_STRING_MIDI_BY_INSTRUMENT,
} from './instrumentChords';
import { getPianoChordKeys } from './pianoChords';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Karplus-Strong physical modeling synthesis for a realistic plucked acoustic guitar string.
 */
function playGuitarString(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  durationSec = 2.4,
  gainAmount = 0.28
) {
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const period = Math.max(2, Math.round(sampleRate / freq));
  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  // Initial pluck excitation: band-limited noise shaped by pick position
  const pickOffset = Math.max(1, Math.floor(period * 0.22));
  const excitation = new Float32Array(period);
  for (let i = 0; i < period; i++) {
    const white = Math.random() * 2 - 1;
    // Slight low-pass smoothing on initial noise for warm nylon/steel body
    excitation[i] = i > 0 ? 0.65 * white + 0.35 * excitation[i - 1] : white;
  }
  // Comb filter simulating plucking near soundhole
  for (let i = 0; i < period; i++) {
    const delayed = i >= pickOffset ? excitation[i - pickOffset] : 0;
    data[i] = (excitation[i] - delayed * 0.35) * 0.8;
  }

  // Feedback delay line with damping (higher strings decay slightly faster)
  const damping = freq > 260 ? 0.994 : 0.9965;
  const blend = freq > 260 ? 0.48 : 0.495;
  for (let i = period; i < totalSamples; i++) {
    const prev1 = data[i - period];
    const prev2 = data[i - period - 1] ?? prev1;
    data[i] = damping * (blend * prev1 + (1 - blend) * prev2);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  // Gentle acoustic body resonance + tail fade
  const bodyFilter = ctx.createBiquadFilter();
  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.setValueAtTime(Math.min(4800, freq * 12), startTime);
  bodyFilter.frequency.exponentialRampToValueAtTime(
    Math.max(900, freq * 3.5),
    startTime + durationSec * 0.85
  );

  const env = ctx.createGain();
  env.gain.setValueAtTime(gainAmount, startTime);
  env.gain.setValueAtTime(gainAmount, startTime + durationSec - 0.15);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  src.connect(bodyFilter);
  bodyFilter.connect(env);
  env.connect(dest);

  src.start(startTime);
  src.stop(startTime + durationSec);
}

/**
 * Multi-harmonic piano synthesis with hammer transient and natural pitch-dependent decay.
 */
function playPianoKey(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  durationSec = 2.2,
  gainAmount = 0.22
) {
  const harmonics = [
    { mult: 1, amp: 1.0, decay: 1.0 },
    { mult: 2, amp: 0.48, decay: 0.82 },
    { mult: 3, amp: 0.24, decay: 0.65 },
    { mult: 4, amp: 0.12, decay: 0.5 },
    { mult: 5, amp: 0.06, decay: 0.38 },
  ];

  // Slight pitch-based decay scaling (bass rings longer than treble)
  const pitchFactor = Math.max(0.55, Math.min(1.25, 260 / Math.max(80, freq)));
  const noteGain = ctx.createGain();
  noteGain.gain.setValueAtTime(0.0001, startTime);
  noteGain.gain.linearRampToValueAtTime(gainAmount, startTime + 0.006);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * pitchFactor);

  // Subtle brightness filter that closes slightly after hammer strike
  const toneFilter = ctx.createBiquadFilter();
  toneFilter.type = 'lowpass';
  toneFilter.frequency.setValueAtTime(Math.min(7500, freq * 14), startTime);
  toneFilter.frequency.exponentialRampToValueAtTime(
    Math.max(800, freq * 3.5),
    startTime + 0.6
  );

  toneFilter.connect(noteGain);
  noteGain.connect(dest);

  for (const h of harmonics) {
    const partialFreq = freq * h.mult;
    if (partialFreq > ctx.sampleRate * 0.45) continue;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(partialFreq, startTime);

    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(h.amp * 0.45, startTime);
    pGain.gain.exponentialRampToValueAtTime(
      0.0001,
      startTime + durationSec * pitchFactor * h.decay
    );

    osc.connect(pGain);
    pGain.connect(toneFilter);

    osc.start(startTime);
    osc.stop(startTime + durationSec * pitchFactor + 0.05);
  }

  // Short hammer felt transient
  const clickLen = Math.floor(ctx.sampleRate * 0.018);
  const clickBuf = ctx.createBuffer(1, clickLen, ctx.sampleRate);
  const clickData = clickBuf.getChannelData(0);
  for (let i = 0; i < clickLen; i++) {
    clickData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (clickLen * 0.25));
  }
  const clickSrc = ctx.createBufferSource();
  clickSrc.buffer = clickBuf;
  const clickFilter = ctx.createBiquadFilter();
  clickFilter.type = 'bandpass';
  clickFilter.frequency.setValueAtTime(Math.min(3500, freq * 4), startTime);
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(gainAmount * 0.28, startTime);

  clickSrc.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(dest);
  clickSrc.start(startTime);
}

/**
 * Plays a realistic chord sound for either guitar (using exact fretboard voicing)
 * or keyboard (using piano key voicing).
 */
export function playChordSound(
  chordName: string,
  instrument: InstrumentMode,
  voicingOverride?: ChordVoicing
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const master = ctx.createDynamicsCompressor();
  master.threshold.setValueAtTime(-14, ctx.currentTime);
  master.knee.setValueAtTime(18, ctx.currentTime);
  master.ratio.setValueAtTime(4, ctx.currentTime);
  master.connect(ctx.destination);

  const now = ctx.currentTime + 0.01;

  if (instrument === 'keyboard') {
    const piano = getPianoChordKeys(chordName);
    if (!piano || piano.keyIndices.length === 0) return;

    // Deduplicate and sort keys from bass to treble
    const sortedKeys = Array.from(new Set(piano.keyIndices)).sort((a, b) => a - b);
    sortedKeys.forEach((keyIdx, i) => {
      const midi = 48 + keyIdx; // C3 = 48
      const freq = midiToFreq(midi);
      playPianoKey(ctx, master, freq, now + i * 0.018, 2.2, 0.22);
    });
    return;
  }

  const OPEN_STRING_MIDI = OPEN_STRING_MIDI_BY_INSTRUMENT[instrument];
  const voicing = voicingOverride ?? getInstrumentChordVoicing(chordName, instrument);

  if (voicing) {
    let strumIdx = 0;
    voicing.frets.forEach((fret, stringIdx) => {
      if (fret === 'x') return;
      const baseMidi = OPEN_STRING_MIDI[stringIdx];
      if (baseMidi === undefined) return;
      const midi = baseMidi + fret;
      const freq = midiToFreq(midi);
      playGuitarString(ctx, master, freq, now + strumIdx * 0.032, 2.3, 0.28);
      strumIdx++;
    });
    return;
  }

  // Fallback for guitar if chord has no diagram entry: derive from piano notes shifted to guitar register
  const piano = getPianoChordKeys(chordName);
  if (!piano) return;
  const sortedKeys = Array.from(new Set(piano.keyIndices)).sort((a, b) => a - b);
  sortedKeys.forEach((keyIdx, i) => {
    const midi = 48 + keyIdx;
    playGuitarString(ctx, master, midiToFreq(midi), now + i * 0.032, 2.4, 0.26);
  });
}
