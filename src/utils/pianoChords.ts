// Piano / Keyboard chord voicing solver

const NOTE_INDEX: Record<string, number> = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1,
  D: 2,
  'D#': 3, Eb: 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6,
  G: 7,
  'G#': 8, Ab: 8,
  A: 9,
  'A#': 10, Bb: 10,
  B: 11, Cb: 11,
};

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export interface PianoChordInfo {
  name: string;
  keyIndices: number[]; // 0..23 across 2 octaves (C3..B4)
  noteNames: string[];
}

export function getPianoChordKeys(chordName: string): PianoChordInfo | null {
  if (!chordName) return null;

  // Handle slash bass e.g. G/B or D/F#
  const slashParts = chordName.split('/');
  const mainPart = slashParts[0];
  const bassStr =
    slashParts.length > 1 && /^[A-G](#|b)?$/.test(slashParts[slashParts.length - 1])
      ? slashParts[slashParts.length - 1]
      : null;

  const rootMatch = mainPart.match(/^([A-G](?:#|b)?)(.*)$/);
  if (!rootMatch) return null;

  const [, rootStr, quality] = rootMatch;
  const rootIdx = NOTE_INDEX[rootStr];
  if (rootIdx === undefined) return null;

  const preferFlats = rootStr.includes('b') || rootStr === 'F';
  const namesArr = preferFlats ? FLAT_NAMES : SHARP_NAMES;

  // Base triad intervals
  let third = 4; // Major 3rd
  let fifth = 7; // Perfect 5th

  const q = quality.replace(/[()]/g, '');

  if (/^m(?!aj)/.test(q) || /^min/.test(q)) {
    third = 3; // Minor 3rd
  } else if (/dim|°|º/.test(q)) {
    third = 3;
    fifth = 6;
  } else if (/aug|\+/.test(q)) {
    fifth = 8;
  } else if (/sus2/.test(q)) {
    third = 2;
  } else if (/sus4|^4/.test(q)) {
    third = 5;
  }

  if (/b5|-5/.test(q)) fifth = 6;
  if (/#5|\+5/.test(q)) fifth = 8;

  const intervals = /^5$/.test(q) ? [0, fifth] : [0, third, fifth];

  // Extensions
  if (/maj7|7M|Δ/i.test(q)) {
    intervals.push(11);
  } else if (/dim7|°7|º7/.test(q)) {
    intervals.push(9);
  } else if (/7/.test(q)) {
    intervals.push(10);
  } else if (/6/.test(q)) {
    intervals.push(9);
  }

  if (/add9|9/.test(q)) {
    intervals.push(14);
  }
  if (/11/.test(q)) {
    intervals.push(17);
  }
  if (/13/.test(q)) {
    intervals.push(21);
  }

  // Map intervals onto 2 octaves (0..23)
  const keySet = new Set<number>();
  const noteNames: string[] = [];

  // If slash bass exists, place bass note in lower octave
  if (bassStr && NOTE_INDEX[bassStr] !== undefined) {
    const bassIdx = NOTE_INDEX[bassStr];
    keySet.add(bassIdx);
    noteNames.push(bassStr);
  }

  const baseOctaveOffset = bassStr ? 12 : 0;
  for (const iv of intervals) {
    let keyPos = (bassStr ? baseOctaveOffset : 0) + ((rootIdx + iv) % 24);
    if (!bassStr && rootIdx + iv >= 24) {
      keyPos = (rootIdx + iv) % 24;
    } else if (!bassStr) {
      keyPos = rootIdx + iv;
    }
    if (keyPos >= 24) keyPos = keyPos % 24;
    keySet.add(keyPos);

    const nName = namesArr[(rootIdx + iv) % 12];
    if (!noteNames.includes(nName)) {
      noteNames.push(nName);
    }
  }

  return {
    name: chordName,
    keyIndices: Array.from(keySet).sort((a, b) => a - b),
    noteNames,
  };
}
