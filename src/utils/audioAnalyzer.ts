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
  const sliceLen = Math.min(segment.length, 2048);
  const sub = segment.subarray(0, sliceLen);

  // Focus on octaves 2..4 (65 Hz - 523 Hz: bass & chord body)
  for (let pc = 0; pc < 12; pc++) {
    let energy = 0;
    for (let oct = 2; oct <= 4; oct++) {
      const midi = (oct + 1) * 12 + pc;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      if (freq < sampleRate * 0.45) {
        energy += Math.sqrt(Math.max(0, goertzelPower(sub, sampleRate, freq)));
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
