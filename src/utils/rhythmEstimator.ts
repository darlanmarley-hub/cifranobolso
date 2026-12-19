import { isChordLine, isValidChord } from './chords';

export type TimeSignature = '2/4' | '3/4' | '4/4' | '6/8';

export interface RhythmEstimate {
  timeSignature: TimeSignature;
  bpm: number;
  beatsPerBar: number;
}

export interface LineMeasureAnalysis {
  beatsPerBar: number;
  /** Estimated beat duration for each chord token (matching chord-token order on the line) */
  chordBeats: number[];
  /** Whether a barline `|` should be drawn after chord index i */
  barAfterChord: boolean[];
}

const GENRE_PROFILES: Array<{
  pattern: RegExp;
  timeSignature: TimeSignature;
  bpm: number;
}> = [
  { pattern: /\b(samba|pagode|partido alto|bossanova|bossa nova)\b/i, timeSignature: '2/4', bpm: 104 },
  { pattern: /\b(forr[oó]|xote|bai[aã]o|arrasta-p[eé]|ax[eé])\b/i, timeSignature: '2/4', bpm: 112 },
  { pattern: /\b(valsa|waltz|guar[aâ]nia|chamam[eé])\b/i, timeSignature: '3/4', bpm: 92 },
  { pattern: /\b(blues|slow rock|balada|6\/8|gospel worship)\b/i, timeSignature: '6/8', bpm: 72 },
  { pattern: /\b(mpb|bossa)\b/i, timeSignature: '4/4', bpm: 88 },
  { pattern: /\b(sertanejo|arrocha|mod[aã]o)\b/i, timeSignature: '4/4', bpm: 96 },
  { pattern: /\b(rock|punk|grunge|metal|indie)\b/i, timeSignature: '4/4', bpm: 120 },
  { pattern: /\b(pop|reggae|folk|country)\b/i, timeSignature: '4/4', bpm: 100 },
];

export function getBeatsPerBar(timeSignature?: string): number {
  switch (timeSignature) {
    case '2/4':
      return 2;
    case '3/4':
      return 3;
    case '6/8':
      return 6;
    default:
      return 4;
  }
}

/**
 * Estimates time signature and BPM from genre/metadata and chord-line grouping heuristics.
 */
export function estimateRhythmMetadata(
  content: string,
  genre?: string,
  title?: string,
  artist?: string
): RhythmEstimate {
  const hintText = [genre, title, artist].filter(Boolean).join(' ');

  for (const profile of GENRE_PROFILES) {
    if (profile.pattern.test(hintText)) {
      return {
        timeSignature: profile.timeSignature,
        bpm: profile.bpm,
        beatsPerBar: getBeatsPerBar(profile.timeSignature),
      };
    }
  }

  // Fallback: inspect chord counts on chord-only lines to guess 3/4 vs 4/4
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  let threeChordLines = 0;
  let fourOrTwoChordLines = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || !isChordLine(line)) continue;
    const next = lines[i + 1]?.trim() ?? '';
    // Only inspect standalone/intro chord lines
    if (next && !isChordLine(next) && !next.startsWith('[')) continue;

    const chords = line.split(/\s+/).filter((t) => isValidChord(t));
    if (chords.length === 3 || chords.length === 6) {
      threeChordLines++;
    } else if (chords.length === 2 || chords.length === 4 || chords.length === 8) {
      fourOrTwoChordLines++;
    }
  }

  if (threeChordLines > fourOrTwoChordLines && threeChordLines >= 2) {
    return { timeSignature: '3/4', bpm: 92, beatsPerBar: 3 };
  }

  return { timeSignature: '4/4', bpm: 90, beatsPerBar: 4 };
}

/**
 * Estimates beat duration for each chord on a chord line and where barlines fall.
 */
export function analyzeChordLineMeasures(
  chordLine: string,
  nextLyricLine: string | undefined,
  timeSignature?: string
): LineMeasureAnalysis {
  const beatsPerBar = getBeatsPerBar(timeSignature);

  // Locate each valid chord token and its character start column
  const matches: Array<{ start: number; text: string }> = [];
  const regex = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(chordLine)) !== null) {
    if (isValidChord(m[0])) {
      matches.push({ start: m.index, text: m[0] });
    }
  }

  if (matches.length === 0) {
    return { beatsPerBar, chordBeats: [], barAfterChord: [] };
  }

  const isInstrumental = !nextLyricLine || !nextLyricLine.trim() || isChordLine(nextLyricLine);

  const chordBeats: number[] = [];

  if (isInstrumental) {
    // Instrumental / Intro lines: distribute evenly into bars
    if (matches.length === 1) {
      chordBeats.push(beatsPerBar);
    } else if (matches.length === 2) {
      const perChord = beatsPerBar >= 4 ? beatsPerBar : Math.max(1, Math.round(beatsPerBar / 2));
      chordBeats.push(perChord, perChord);
    } else if (matches.length === 3 && beatsPerBar === 3) {
      chordBeats.push(1, 1, 1);
    } else if (matches.length === 4 && beatsPerBar === 4) {
      // Common 4-chord progression (e.g. 2 beats each = 2 bars, or 4 beats each)
      chordBeats.push(2, 2, 2, 2);
    } else {
      const perChord = beatsPerBar >= 4 ? 2 : 1;
      for (let i = 0; i < matches.length; i++) {
        chordBeats.push(perChord);
      }
    }
  } else {
    // Chord-over-lyric line: estimate beats from character span until next chord / end of lyric
    const lyricLen = Math.max(nextLyricLine.trimEnd().length, matches[matches.length - 1].start + 4);
    const spans = matches.map((cur, idx) => {
      const end = idx + 1 < matches.length ? matches[idx + 1].start : lyricLen;
      return Math.max(2, end - cur.start);
    });
    const avgSpan = spans.reduce((a, b) => a + b, 0) / spans.length;

    for (const span of spans) {
      const ratio = span / avgSpan;
      let beats: number;
      if (beatsPerBar === 2) {
        beats = ratio >= 1.35 ? 2 : 1;
      } else if (beatsPerBar === 3) {
        beats = ratio >= 1.4 ? 3 : ratio >= 0.8 ? 2 : 1;
      } else if (beatsPerBar === 6) {
        beats = ratio >= 1.35 ? 6 : 3;
      } else {
        // 4/4
        beats = ratio >= 1.45 ? 4 : ratio >= 0.75 ? 2 : 1;
      }
      chordBeats.push(beats);
    }
  }

  // Group into measures of `beatsPerBar`
  const barAfterChord: boolean[] = new Array(matches.length).fill(false);
  let acc = 0;
  for (let i = 0; i < chordBeats.length; i++) {
    acc += chordBeats[i];
    if (acc >= beatsPerBar) {
      barAfterChord[i] = true;
      acc = acc % beatsPerBar;
    }
  }

  return { beatsPerBar, chordBeats, barAfterChord };
}
