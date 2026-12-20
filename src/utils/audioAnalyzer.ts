import { generateLeadSheetFromCifra } from './melody';

export interface AudioCifraResult {
  title: string;
  artist: string;
  originalKey: string;
  bpm: number;
  content: string;
  melody?: string;
  durationSec: number;
}

export interface SyncChordEvent {
  id: string;
  timeSec: number;
  durationSec: number;
  chord: string;
}

export interface AudioTimelineResult {
  title: string;
  artist: string;
  originalKey: string;
  bpm: number;
  firstBeatSec: number;
  durationSec: number;
  events: SyncChordEvent[];
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function goertzelPower(samples: Float32Array, sampleRate: number, targetFreq: number): number {
  const n = samples.length;
  const k = (0.5 + (n * targetFreq) / sampleRate) | 0;
  const omega = (2 * Math.PI * k) / n;
  const coeff = 2 * Math.cos(omega);

  let q0 = 0;
  let q1 = 0;
  let q2 = 0;
  for (let i = 0; i < n; i++) {
    q0 = coeff * q1 - q2 + samples[i];
    q2 = q1;
    q1 = q0;
  }
  return q1 * q1 + q2 * q2 - q1 * q2 * coeff;
}

function computeHarmonicChroma(segment: Float32Array, sampleRate: number): number[] {
  const chroma = new Array<number>(12).fill(0);
  // Skip initial 12% attack transient and analyze sustained chord body with Hann window
  const skip = Math.min(Math.floor(segment.length * 0.12), Math.max(0, segment.length - 512));
  const sliceLen = Math.min(segment.length - skip, 2048);
  if (sliceLen < 64) return chroma;

  const windowed = new Float32Array(sliceLen);
  for (let i = 0; i < sliceLen; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (sliceLen - 1)));
    windowed[i] = segment[skip + i] * w;
  }

  // Focus on octaves 2..4 (65 Hz - 523 Hz: bass & chord body)
  for (let pc = 0; pc < 12; pc++) {
    let energy = 0;
    for (let oct = 2; oct <= 4; oct++) {
      const midi = (oct + 1) * 12 + pc;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      if (freq < sampleRate * 0.45) {
        const octWeight = oct === 2 ? 1.25 : oct === 3 ? 1.15 : 0.9;
        energy += octWeight * Math.sqrt(Math.max(0, goertzelPower(windowed, sampleRate, freq)));
      }
    }
    chroma[pc] = energy;
  }
  return chroma;
}

function matchChordFromChroma(chroma: number[]): string {
  const norm = Math.sqrt(chroma.reduce((s, v) => s + v * v, 0));
  if (norm < 1e-6) return 'C';

  let bestChord = 'C';
  let bestScore = -1;

  for (let root = 0; root < 12; root++) {
    const majScore =
      (chroma[root] * 1.3 + chroma[(root + 4) % 12] + chroma[(root + 7) % 12]) / norm;
    if (majScore > bestScore) {
      bestScore = majScore;
      bestChord = NOTE_NAMES[root];
    }

    const minScore =
      (chroma[root] * 1.3 + chroma[(root + 3) % 12] + chroma[(root + 7) % 12]) / norm;
    if (minScore > bestScore) {
      bestScore = minScore;
      bestChord = `${NOTE_NAMES[root]}m`;
    }
  }

  return bestChord;
}

function estimateBpm(mono: Float32Array, sampleRate: number): number {
  const hop = Math.max(1, Math.floor(sampleRate * 0.02));
  const numFrames = Math.floor(mono.length / hop);
  if (numFrames < 40) return 100;

  const env = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    const start = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = mono[start + i];
      sum += v * v;
    }
    env[f] = Math.sqrt(sum / hop);
  }

  const flux = new Float32Array(numFrames);
  for (let f = 1; f < numFrames; f++) {
    flux[f] = Math.max(0, env[f] - env[f - 1]);
  }

  let bestBpm = 100;
  let bestCorr = -1;
  for (let bpm = 65; bpm <= 160; bpm += 2) {
    const lagFrames = Math.round((60 / bpm) / 0.02);
    let corr = 0;
    for (let i = 0; i < numFrames - lagFrames; i++) {
      corr += flux[i] * flux[i + lagFrames];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestBpm = bpm;
    }
  }

  return bestBpm;
}

export async function transcribeAudioToChords(file: File): Promise<AudioCifraResult> {
  await new Promise((resolve) => setTimeout(resolve, 30));

  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await Promise.race([
      ctx.decodeAudioData(arrayBuffer.slice(0)),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('Tempo limite ao decodificar este áudio. Tente um MP3 menor ou WAV.')),
          12000
        )
      ),
    ]);
  } catch (err) {
    throw err instanceof Error
      ? err
      : new Error(
          `Não foi possível decodificar "${file.name}". Verifique se é um MP3, WAV, M4A ou OGG válido.`
        );
  } finally {
    ctx.close().catch(() => {});
  }

  const origRate = audioBuffer.sampleRate;
  const maxOrigSamples = Math.min(audioBuffer.length, origRate * 45); // Up to 45s
  // Downsample to ~4000 Hz so DSP runs ~11x faster without freezing the UI
  const step = Math.max(1, Math.floor(origRate / 4000));
  const dsRate = origRate / step;
  const dsLen = Math.floor(maxOrigSamples / step);
  const mono = new Float32Array(dsLen);

  const numChannels = audioBuffer.numberOfChannels;
  for (let ch = 0; ch < numChannels; ch++) {
    const chData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < dsLen; i++) {
      mono[i] += chData[i * step] / numChannels;
    }
  }

  const bpm = estimateBpm(mono, dsRate);
  const measureSamples = Math.max(1, Math.floor((60 / bpm) * 4 * dsRate));
  const totalMeasures = Math.min(24, Math.max(1, Math.floor(dsLen / measureSamples)));

  const rawChords: string[] = [];
  const chordFreq: Record<string, number> = {};

  for (let m = 0; m < totalMeasures; m++) {
    if (m % 4 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const start = m * measureSamples;
    const end = Math.min(dsLen, start + measureSamples);
    const slice = mono.subarray(start, end);
    const chroma = computeHarmonicChroma(slice, dsRate);
    const chord = matchChordFromChroma(chroma);
    rawChords.push(chord);
    chordFreq[chord] = (chordFreq[chord] || 0) + 1;
  }

  let originalKey = rawChords[0] || 'C';
  let maxCount = 0;
  for (const [ch, count] of Object.entries(chordFreq)) {
    if (count > maxCount) {
      maxCount = count;
      originalKey = ch;
    }
  }

  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  let artist = 'Áudio Transcrito';
  let title = baseName || 'Nova Cifra';
  if (baseName.includes(' - ')) {
    const parts = baseName.split(' - ');
    artist = parts[0].trim();
    title = parts.slice(1).join(' - ').trim();
  }

  const lines: string[] = ['[Intro / Progressão]', ''];
  for (let i = 0; i < rawChords.length; i += 4) {
    if (i === 12) {
      lines.push('', '[Parte 2]', '');
    }
    const bar = rawChords
      .slice(i, i + 4)
      .map((c) => c.padEnd(5, ' '))
      .join('  ');
    lines.push(bar.trimEnd());
  }

  const content = lines.join('\n');
  const melody = generateLeadSheetFromCifra(content) || undefined;

  return {
    title,
    artist,
    originalKey,
    bpm,
    content,
    melody,
    durationSec: Math.round(audioBuffer.duration),
  };
}

/**
 * Analyzes an entire audio file (up to 8 minutes) and returns a timestamped
 * chord timeline suitable for the synchronized player.
 */
function estimateBpmAndPhase(
  mono: Float32Array,
  sampleRate: number
): { bpm: number; firstBeatSec: number } {
  const hopSec = 0.02;
  const hop = Math.max(1, Math.floor(sampleRate * hopSec));
  const numFrames = Math.floor(mono.length / hop);
  if (numFrames < 60) return { bpm: 100, firstBeatSec: 0 };

  const env = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    const start = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = mono[start + i];
      sum += v * v;
    }
    env[f] = Math.sqrt(sum / hop);
  }

  const flux = new Float32Array(numFrames);
  for (let f = 1; f < numFrames; f++) {
    flux[f] = Math.max(0, env[f] - env[f - 1]);
  }

  // Coarse search 65..165 BPM
  let bestBpm = 100;
  let bestCorr = -1;
  for (let bpm = 65; bpm <= 165; bpm += 2) {
    const lagFrames = Math.round((60 / bpm) / hopSec);
    let corr = 0;
    for (let i = 0; i < numFrames - lagFrames; i++) {
      corr += flux[i] * flux[i + lagFrames];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestBpm = bpm;
    }
  }

  // Fine search +-2.5 BPM at 0.5 BPM resolution
  let fineBpm = bestBpm;
  let fineCorr = -1;
  for (let bpm = Math.max(60, bestBpm - 2.5); bpm <= bestBpm + 2.5; bpm += 0.5) {
    const lagFrames = Math.round((60 / bpm) / hopSec);
    let corr = 0;
    for (let i = 0; i < numFrames - lagFrames; i++) {
      corr += flux[i] * flux[i + lagFrames];
    }
    if (corr > fineCorr) {
      fineCorr = corr;
      fineBpm = bpm;
    }
  }

  // Find best phase offset (firstBeatSec) within one beat period
  const beatFrames = (60 / fineBpm) / hopSec;
  const maxPhaseFrames = Math.max(1, Math.floor(beatFrames));
  let bestPhaseFrame = 0;
  let bestPhaseEnergy = -1;

  for (let p = 0; p < maxPhaseFrames; p++) {
    let energy = 0;
    for (let k = 0; p + Math.round(k * beatFrames) < numFrames; k++) {
      const idx = p + Math.round(k * beatFrames);
      energy += flux[idx];
    }
    if (energy > bestPhaseEnergy) {
      bestPhaseEnergy = energy;
      bestPhaseFrame = p;
    }
  }

  return {
    bpm: Math.round(fineBpm * 2) / 2,
    firstBeatSec: Number((bestPhaseFrame * hopSec).toFixed(2)),
  };
}

export async function analyzeAudioTimeline(file: File): Promise<AudioTimelineResult> {
  await new Promise((resolve) => setTimeout(resolve, 20));

  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await Promise.race([
      ctx.decodeAudioData(arrayBuffer.slice(0)),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('Tempo limite ao decodificar este áudio. Tente um MP3 menor ou WAV.')),
          15000
        )
      ),
    ]);
  } catch (err) {
    throw err instanceof Error
      ? err
      : new Error(
          `Não foi possível decodificar "${file.name}". Verifique se é um MP3, WAV, M4A ou OGG válido.`
        );
  } finally {
    ctx.close().catch(() => {});
  }

  const origRate = audioBuffer.sampleRate;
  const maxOrigSamples = Math.min(audioBuffer.length, origRate * 480); // Up to 8 min
  const step = Math.max(1, Math.floor(origRate / 4000));
  const dsRate = origRate / step;
  const dsLen = Math.floor(maxOrigSamples / step);
  const mono = new Float32Array(dsLen);

  const numChannels = audioBuffer.numberOfChannels;
  for (let ch = 0; ch < numChannels; ch++) {
    const chData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < dsLen; i++) {
      mono[i] += chData[i * step] / numChannels;
    }
  }

  const { bpm, firstBeatSec } = estimateBpmAndPhase(
    mono.subarray(0, Math.min(dsLen, Math.floor(dsRate * 50))),
    dsRate
  );
  const startSample = Math.min(dsLen - 1, Math.floor(firstBeatSec * dsRate));
  // Step every 1 beat aligned to firstBeatSec for tight beat-level chord transitions
  const stepSec = 60 / bpm;
  const stepSamples = Math.max(1, Math.floor(stepSec * dsRate));
  const totalSteps = Math.max(1, Math.floor((dsLen - startSample) / stepSamples));

  const beatChords: string[] = [];
  const chordFreq: Record<string, number> = {};

  for (let idx = 0; idx < totalSteps; idx++) {
    if (idx % 24 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const start = startSample + idx * stepSamples;
    const end = Math.min(dsLen, start + stepSamples);
    const slice = mono.subarray(start, end);

    // Check RMS energy to avoid detecting random chords in silence
    let rmsSum = 0;
    for (let i = 0; i < slice.length; i++) rmsSum += slice[i] * slice[i];
    const rms = Math.sqrt(rmsSum / Math.max(1, slice.length));

    const chroma = computeHarmonicChroma(slice, dsRate);
    const chord =
      rms < 0.008 && beatChords.length > 0
        ? beatChords[beatChords.length - 1]
        : matchChordFromChroma(chroma);

    beatChords.push(chord);
  }

  // Smooth isolated 1-beat glitches while preserving real chord changes on beats
  const smoothed = beatChords.map((c, idx) => {
    if (idx > 0 && idx < beatChords.length - 1) {
      if (beatChords[idx - 1] === beatChords[idx + 1] && c !== beatChords[idx - 1]) {
        return beatChords[idx - 1];
      }
    }
    return c;
  });

  const rawEvents: SyncChordEvent[] = [];
  for (let idx = 0; idx < smoothed.length; idx++) {
    const chord = smoothed[idx];
    chordFreq[chord] = (chordFreq[chord] || 0) + 1;
    const timeSec = Number((idx * stepSec).toFixed(2));
    if (rawEvents.length > 0 && rawEvents[rawEvents.length - 1].chord === chord) {
      rawEvents[rawEvents.length - 1].durationSec = Number(
        (rawEvents[rawEvents.length - 1].durationSec + stepSec).toFixed(2)
      );
    } else {
      rawEvents.push({
        id: `ev-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        timeSec,
        durationSec: Number(stepSec.toFixed(2)),
        chord,
      });
    }
  }

  let originalKey = rawEvents[0]?.chord || 'C';
  let maxCount = 0;
  for (const [ch, count] of Object.entries(chordFreq)) {
    if (count > maxCount) {
      maxCount = count;
      originalKey = ch;
    }
  }

  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  let artist = 'Áudio Local';
  let title = baseName || 'Nova Sessão';
  if (baseName.includes(' - ')) {
    const parts = baseName.split(' - ');
    artist = parts[0].trim();
    title = parts.slice(1).join(' - ').trim();
  }

  return {
    title,
    artist,
    originalKey,
    bpm,
    firstBeatSec,
    durationSec: Math.round(audioBuffer.duration),
    events: rawEvents,
  };
}
