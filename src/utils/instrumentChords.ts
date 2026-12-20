import type { ChordVoicing, InstrumentMode } from '../types/cifra';
import { CHORD_CATEGORIES, getChordVoicing, type ChordCategoryId } from './chordDiagrams';
import { getPianoChordKeys } from './pianoChords';

export interface InstrumentOption {
  id: InstrumentMode;
  label: string;
  shortLabel: string;
  tuning: string;
}

export const INSTRUMENT_OPTIONS: InstrumentOption[] = [
  { id: 'guitar', label: 'Violão', shortLabel: 'Violão', tuning: 'E A D G B E' },
  { id: 'keyboard', label: 'Teclado / Piano', shortLabel: 'Teclado', tuning: 'Teclas' },
  { id: 'ukulele', label: 'Ukulele', shortLabel: 'Ukulele', tuning: 'G C E A' },
  { id: 'cavaquinho', label: 'Cavaquinho', shortLabel: 'Cavaquinho', tuning: 'D G B D' },
  { id: 'mandolin', label: 'Bandolim', shortLabel: 'Bandolim', tuning: 'G D A E' },
];

export const OPEN_STRING_MIDI_BY_INSTRUMENT: Record<Exclude<InstrumentMode, 'keyboard'>, number[]> = {
  guitar: [40, 45, 50, 55, 59, 64], // E2 A2 D3 G3 B3 E4
  ukulele: [67, 60, 64, 69], // G4 C4 E4 A4
  cavaquinho: [62, 67, 71, 74], // D4 G4 B4 D5
  mandolin: [55, 62, 69, 76], // G3 D4 A4 E5
};

const ENHARMONIC_MAP: Record<string, string> = {
  Db: 'C#',
  'D#': 'Eb',
  Gb: 'F#',
  'G#': 'Ab',
  'A#': 'Bb',
};

function normalizeChordName(chordName: string): string {
  const clean = chordName.trim().split('/')[0];
  const m = clean.match(/^([A-G](?:#|b)?)(.*)$/);
  if (!m) return clean;
  const [, root, suffix] = m;
  const normRoot = ENHARMONIC_MAP[root] || root;
  return `${normRoot}${suffix}`
    .replace(/maj7/g, '7M')
    .replace(/7\+/g, '7M')
    .replace(/dim/g, '°')
    .replace(/sus4/g, '4');
}

// Curated standard Ukulele (G-C-E-A) voicings
const UKULELE_CHORDS: Record<string, ChordVoicing> = {
  C: { name: 'C', frets: [0, 0, 0, 3], fingers: [0, 0, 0, 3], baseFret: 1 },
  Cm: { name: 'Cm', frets: [0, 3, 3, 3], fingers: [0, 1, 2, 3], baseFret: 1 },
  C7: { name: 'C7', frets: [0, 0, 0, 1], fingers: [0, 0, 0, 1], baseFret: 1 },
  Cm7: { name: 'Cm7', frets: [3, 3, 3, 3], fingers: [1, 1, 1, 1], baseFret: 1, barres: [3] },
  C7M: { name: 'C7M', frets: [0, 0, 0, 2], fingers: [0, 0, 0, 2], baseFret: 1 },
  C6: { name: 'C6', frets: [0, 0, 0, 0], fingers: [0, 0, 0, 0], baseFret: 1 },
  C4: { name: 'C4', frets: [0, 0, 1, 3], fingers: [0, 0, 1, 4], baseFret: 1 },
  C9: { name: 'C9', frets: [0, 2, 0, 1], fingers: [0, 2, 0, 1], baseFret: 1 },

  'C#': { name: 'C#', frets: [1, 1, 1, 4], fingers: [1, 1, 1, 4], baseFret: 1, barres: [1] },
  'C#m': { name: 'C#m', frets: [1, 4, 4, 4], fingers: [1, 2, 3, 4], baseFret: 1 },
  'C#7': { name: 'C#7', frets: [1, 1, 1, 2], fingers: [1, 1, 1, 2], baseFret: 1, barres: [1] },
  'C#m7': { name: 'C#m7', frets: [1, 4, 4, 2], fingers: [1, 3, 4, 2], baseFret: 1 },
  'C#7M': { name: 'C#7M', frets: [1, 1, 1, 3], fingers: [1, 1, 1, 3], baseFret: 1, barres: [1] },

  D: { name: 'D', frets: [2, 2, 2, 0], fingers: [1, 2, 3, 0], baseFret: 1 },
  Dm: { name: 'Dm', frets: [2, 2, 1, 0], fingers: [2, 3, 1, 0], baseFret: 1 },
  D7: { name: 'D7', frets: [2, 2, 2, 3], fingers: [1, 1, 1, 2], baseFret: 1, barres: [2] },
  Dm7: { name: 'Dm7', frets: [2, 2, 1, 3], fingers: [2, 3, 1, 4], baseFret: 1 },
  D7M: { name: 'D7M', frets: [2, 2, 2, 4], fingers: [1, 1, 1, 3], baseFret: 1, barres: [2] },
  D6: { name: 'D6', frets: [2, 2, 2, 2], fingers: [1, 1, 1, 1], baseFret: 1, barres: [2] },
  D4: { name: 'D4', frets: [0, 2, 3, 0], fingers: [0, 1, 2, 0], baseFret: 1 },
  D9: { name: 'D9', frets: [2, 4, 2, 3], fingers: [1, 3, 1, 2], baseFret: 1, barres: [2] },

  Eb: { name: 'Eb', frets: [0, 3, 3, 1], fingers: [0, 2, 3, 1], baseFret: 1 },
  Ebm: { name: 'Ebm', frets: [3, 3, 2, 1], fingers: [3, 4, 2, 1], baseFret: 1 },
  Eb7: { name: 'Eb7', frets: [3, 3, 3, 4], fingers: [1, 1, 1, 2], baseFret: 1, barres: [3] },
  Ebm7: { name: 'Ebm7', frets: [3, 3, 2, 4], fingers: [2, 3, 1, 4], baseFret: 1 },
  Eb7M: { name: 'Eb7M', frets: [3, 3, 3, 5], fingers: [1, 1, 1, 3], baseFret: 2, barres: [3] },

  E: { name: 'E', frets: [1, 4, 0, 2], fingers: [1, 4, 0, 2], baseFret: 1 },
  Em: { name: 'Em', frets: [0, 4, 3, 2], fingers: [0, 3, 2, 1], baseFret: 1 },
  E7: { name: 'E7', frets: [1, 2, 0, 2], fingers: [1, 2, 0, 3], baseFret: 1 },
  Em7: { name: 'Em7', frets: [0, 2, 0, 2], fingers: [0, 1, 0, 2], baseFret: 1 },
  E7M: { name: 'E7M', frets: [1, 3, 0, 2], fingers: [1, 3, 0, 2], baseFret: 1 },
  E4: { name: 'E4', frets: [2, 4, 0, 2], fingers: [1, 4, 0, 2], baseFret: 1 },

  F: { name: 'F', frets: [2, 0, 1, 0], fingers: [2, 0, 1, 0], baseFret: 1 },
  Fm: { name: 'Fm', frets: [1, 0, 1, 3], fingers: [1, 0, 2, 4], baseFret: 1 },
  F7: { name: 'F7', frets: [2, 3, 1, 0], fingers: [2, 3, 1, 0], baseFret: 1 },
  Fm7: { name: 'Fm7', frets: [1, 3, 1, 3], fingers: [1, 3, 2, 4], baseFret: 1 },
  F7M: { name: 'F7M', frets: [2, 4, 1, 3], fingers: [2, 4, 1, 3], baseFret: 1 },
  F6: { name: 'F6', frets: [2, 2, 1, 3], fingers: [2, 3, 1, 4], baseFret: 1 },
  F4: { name: 'F4', frets: [3, 0, 1, 1], fingers: [3, 0, 1, 2], baseFret: 1 },

  'F#': { name: 'F#', frets: [3, 1, 2, 1], fingers: [3, 1, 2, 1], baseFret: 1, barres: [1] },
  'F#m': { name: 'F#m', frets: [2, 1, 2, 0], fingers: [2, 1, 3, 0], baseFret: 1 },
  'F#7': { name: 'F#7', frets: [3, 4, 2, 4], fingers: [2, 3, 1, 4], baseFret: 1 },
  'F#m7': { name: 'F#m7', frets: [2, 4, 2, 4], fingers: [1, 3, 2, 4], baseFret: 1 },
  'F#7M': { name: 'F#7M', frets: [3, 5, 2, 4], fingers: [2, 4, 1, 3], baseFret: 1 },

  G: { name: 'G', frets: [0, 2, 3, 2], fingers: [0, 1, 3, 2], baseFret: 1 },
  Gm: { name: 'Gm', frets: [0, 2, 3, 1], fingers: [0, 2, 3, 1], baseFret: 1 },
  G7: { name: 'G7', frets: [0, 2, 1, 2], fingers: [0, 2, 1, 3], baseFret: 1 },
  Gm7: { name: 'Gm7', frets: [0, 2, 1, 1], fingers: [0, 2, 1, 1], baseFret: 1, barres: [1] },
  G7M: { name: 'G7M', frets: [0, 2, 2, 2], fingers: [0, 1, 2, 3], baseFret: 1 },
  G6: { name: 'G6', frets: [0, 2, 0, 2], fingers: [0, 1, 0, 2], baseFret: 1 },
  G4: { name: 'G4', frets: [0, 2, 3, 3], fingers: [0, 1, 2, 3], baseFret: 1 },

  Ab: { name: 'Ab', frets: [5, 3, 4, 3], fingers: [3, 1, 2, 1], baseFret: 3, barres: [3] },
  Abm: { name: 'Abm', frets: [4, 3, 4, 2], fingers: [3, 2, 4, 1], baseFret: 1 },
  Ab7: { name: 'Ab7', frets: [1, 3, 2, 3], fingers: [1, 3, 2, 4], baseFret: 1 },
  Abm7: { name: 'Abm7', frets: [1, 3, 2, 2], fingers: [1, 4, 2, 3], baseFret: 1 },
  Ab7M: { name: 'Ab7M', frets: [1, 3, 3, 3], fingers: [1, 2, 3, 4], baseFret: 1 },

  A: { name: 'A', frets: [2, 1, 0, 0], fingers: [2, 1, 0, 0], baseFret: 1 },
  Am: { name: 'Am', frets: [2, 0, 0, 0], fingers: [2, 0, 0, 0], baseFret: 1 },
  A7: { name: 'A7', frets: [0, 1, 0, 0], fingers: [0, 1, 0, 0], baseFret: 1 },
  Am7: { name: 'Am7', frets: [0, 0, 0, 0], fingers: [0, 0, 0, 0], baseFret: 1 },
  A7M: { name: 'A7M', frets: [1, 1, 0, 0], fingers: [1, 2, 0, 0], baseFret: 1 },
  A6: { name: 'A6', frets: [2, 4, 2, 4], fingers: [1, 3, 2, 4], baseFret: 1 },
  A4: { name: 'A4', frets: [2, 2, 0, 0], fingers: [1, 2, 0, 0], baseFret: 1 },

  Bb: { name: 'Bb', frets: [3, 2, 1, 1], fingers: [3, 2, 1, 1], baseFret: 1, barres: [1] },
  Bbm: { name: 'Bbm', frets: [3, 1, 1, 1], fingers: [3, 1, 1, 1], baseFret: 1, barres: [1] },
  Bb7: { name: 'Bb7', frets: [1, 2, 1, 1], fingers: [1, 2, 1, 1], baseFret: 1, barres: [1] },
  Bbm7: { name: 'Bbm7', frets: [1, 1, 1, 1], fingers: [1, 1, 1, 1], baseFret: 1, barres: [1] },
  Bb7M: { name: 'Bb7M', frets: [3, 2, 1, 0], fingers: [3, 2, 1, 0], baseFret: 1 },

  B: { name: 'B', frets: [4, 3, 2, 2], fingers: [3, 2, 1, 1], baseFret: 1, barres: [2] },
  Bm: { name: 'Bm', frets: [4, 2, 2, 2], fingers: [3, 1, 1, 1], baseFret: 1, barres: [2] },
  B7: { name: 'B7', frets: [2, 3, 2, 2], fingers: [1, 2, 1, 1], baseFret: 1, barres: [2] },
  Bm7: { name: 'Bm7', frets: [2, 2, 2, 2], fingers: [1, 1, 1, 1], baseFret: 1, barres: [2] },
  B7M: { name: 'B7M', frets: [3, 3, 2, 2], fingers: [2, 3, 1, 1], baseFret: 1, barres: [2] },
};

// Curated standard Cavaquinho (D-G-B-D) voicings
const CAVAQUINHO_CHORDS: Record<string, ChordVoicing> = {
  C: { name: 'C', frets: [2, 0, 1, 2], fingers: [2, 0, 1, 3], baseFret: 1 },
  Cm: { name: 'Cm', frets: [1, 0, 1, 1], fingers: [1, 0, 2, 3], baseFret: 1 },
  C7: { name: 'C7', frets: [2, 3, 1, 2], fingers: [2, 4, 1, 3], baseFret: 1 },
  Cm7: { name: 'Cm7', frets: [1, 3, 1, 1], fingers: [1, 4, 1, 1], baseFret: 1, barres: [1] },
  C7M: { name: 'C7M', frets: [2, 0, 0, 2], fingers: [1, 0, 0, 2], baseFret: 1 },
  C6: { name: 'C6', frets: [2, 2, 1, 2], fingers: [2, 3, 1, 4], baseFret: 1 },

  'C#': { name: 'C#', frets: [3, 1, 2, 3], fingers: [3, 1, 2, 4], baseFret: 1 },
  'C#m': { name: 'C#m', frets: [2, 1, 2, 2], fingers: [2, 1, 3, 4], baseFret: 1 },
  'C#7': { name: 'C#7', frets: [3, 4, 2, 3], fingers: [2, 4, 1, 3], baseFret: 1 },

  D: { name: 'D', frets: [0, 2, 3, 0], fingers: [0, 1, 2, 0], baseFret: 1 },
  Dm: { name: 'Dm', frets: [0, 2, 3, 3], fingers: [0, 1, 2, 3], baseFret: 1 },
  D7: { name: 'D7', frets: [0, 2, 1, 0], fingers: [0, 2, 1, 0], baseFret: 1 },
  Dm7: { name: 'Dm7', frets: [0, 2, 1, 3], fingers: [0, 2, 1, 3], baseFret: 1 },
  D7M: { name: 'D7M', frets: [0, 2, 2, 0], fingers: [0, 1, 2, 0], baseFret: 1 },
  D6: { name: 'D6', frets: [0, 2, 0, 0], fingers: [0, 1, 0, 0], baseFret: 1 },

  Eb: { name: 'Eb', frets: [1, 3, 4, 1], fingers: [1, 3, 4, 1], baseFret: 1, barres: [1] },
  Ebm: { name: 'Ebm', frets: [1, 3, 4, 4], fingers: [1, 2, 3, 4], baseFret: 1 },
  Eb7: { name: 'Eb7', frets: [1, 3, 2, 1], fingers: [1, 4, 2, 1], baseFret: 1, barres: [1] },

  E: { name: 'E', frets: [2, 1, 0, 2], fingers: [2, 1, 0, 3], baseFret: 1 },
  Em: { name: 'Em', frets: [2, 0, 0, 2], fingers: [1, 0, 0, 2], baseFret: 1 },
  E7: { name: 'E7', frets: [0, 1, 0, 2], fingers: [0, 1, 0, 2], baseFret: 1 },
  Em7: { name: 'Em7', frets: [0, 0, 0, 2], fingers: [0, 0, 0, 1], baseFret: 1 },
  E7M: { name: 'E7M', frets: [1, 1, 0, 2], fingers: [1, 2, 0, 3], baseFret: 1 },

  F: { name: 'F', frets: [3, 2, 1, 3], fingers: [3, 2, 1, 4], baseFret: 1 },
  Fm: { name: 'Fm', frets: [3, 1, 1, 3], fingers: [3, 1, 1, 4], baseFret: 1, barres: [1] },
  F7: { name: 'F7', frets: [1, 2, 1, 3], fingers: [1, 2, 1, 4], baseFret: 1, barres: [1] },
  Fm7: { name: 'Fm7', frets: [1, 1, 1, 3], fingers: [1, 1, 1, 4], baseFret: 1, barres: [1] },
  F7M: { name: 'F7M', frets: [2, 2, 1, 3], fingers: [2, 3, 1, 4], baseFret: 1 },

  'F#': { name: 'F#', frets: [4, 3, 2, 4], fingers: [3, 2, 1, 4], baseFret: 1 },
  'F#m': { name: 'F#m', frets: [4, 2, 2, 4], fingers: [3, 1, 1, 4], baseFret: 1, barres: [2] },
  'F#7': { name: 'F#7', frets: [2, 3, 2, 4], fingers: [1, 2, 1, 4], baseFret: 1, barres: [2] },
  'F#m7': { name: 'F#m7', frets: [2, 2, 2, 4], fingers: [1, 1, 1, 4], baseFret: 1, barres: [2] },

  G: { name: 'G', frets: [0, 0, 0, 0], fingers: [0, 0, 0, 0], baseFret: 1 },
  Gm: { name: 'Gm', frets: [0, 3, 3, 5], fingers: [0, 1, 2, 4], baseFret: 3 },
  G7: { name: 'G7', frets: [3, 0, 0, 3], fingers: [1, 0, 0, 2], baseFret: 1 },
  Gm7: { name: 'Gm7', frets: [3, 3, 3, 3], fingers: [1, 1, 1, 1], baseFret: 1, barres: [3] },
  G7M: { name: 'G7M', frets: [4, 0, 0, 4], fingers: [1, 0, 0, 2], baseFret: 1 },
  G6: { name: 'G6', frets: [2, 0, 0, 2], fingers: [1, 0, 0, 2], baseFret: 1 },

  Ab: { name: 'Ab', frets: [1, 1, 1, 1], fingers: [1, 1, 1, 1], baseFret: 1, barres: [1] },
  Abm: { name: 'Abm', frets: [1, 4, 4, 6], fingers: [1, 2, 3, 4], baseFret: 3 },
  Ab7: { name: 'Ab7', frets: [4, 1, 1, 4], fingers: [3, 1, 1, 4], baseFret: 1, barres: [1] },

  A: { name: 'A', frets: [2, 2, 2, 2], fingers: [1, 1, 1, 1], baseFret: 1, barres: [2] },
  Am: { name: 'Am', frets: [2, 2, 1, 2], fingers: [2, 3, 1, 4], baseFret: 1 },
  A7: { name: 'A7', frets: [2, 0, 2, 2], fingers: [1, 0, 2, 3], baseFret: 1 },
  Am7: { name: 'Am7', frets: [2, 0, 1, 2], fingers: [2, 0, 1, 3], baseFret: 1 },
  A7M: { name: 'A7M', frets: [2, 1, 2, 2], fingers: [2, 1, 3, 4], baseFret: 1 },

  Bb: { name: 'Bb', frets: [3, 3, 3, 3], fingers: [1, 1, 1, 1], baseFret: 1, barres: [3] },
  Bbm: { name: 'Bbm', frets: [3, 3, 2, 3], fingers: [2, 3, 1, 4], baseFret: 1 },
  Bb7: { name: 'Bb7', frets: [3, 1, 3, 3], fingers: [2, 1, 3, 4], baseFret: 1 },

  B: { name: 'B', frets: [4, 4, 4, 4], fingers: [1, 1, 1, 1], baseFret: 2, barres: [4] },
  Bm: { name: 'Bm', frets: [4, 4, 3, 4], fingers: [2, 3, 1, 4], baseFret: 2 },
  B7: { name: 'B7', frets: [1, 2, 0, 1], fingers: [2, 3, 0, 1], baseFret: 1 },
  Bm7: { name: 'Bm7', frets: [4, 2, 3, 4], fingers: [3, 1, 2, 4], baseFret: 2 },
};

// Curated standard Mandolin / Bandolim (G-D-A-E) voicings
const MANDOLIN_CHORDS: Record<string, ChordVoicing> = {
  C: { name: 'C', frets: [0, 2, 3, 0], fingers: [0, 1, 2, 0], baseFret: 1 },
  Cm: { name: 'Cm', frets: [0, 1, 3, 3], fingers: [0, 1, 2, 3], baseFret: 1 },
  C7: { name: 'C7', frets: [3, 2, 1, 0], fingers: [3, 2, 1, 0], baseFret: 1 },
  Cm7: { name: 'Cm7', frets: [3, 1, 1, 3], fingers: [3, 1, 1, 4], baseFret: 1, barres: [1] },
  C7M: { name: 'C7M', frets: [0, 2, 2, 0], fingers: [0, 1, 2, 0], baseFret: 1 },

  D: { name: 'D', frets: [2, 0, 0, 2], fingers: [1, 0, 0, 2], baseFret: 1 },
  Dm: { name: 'Dm', frets: [2, 0, 0, 1], fingers: [2, 0, 0, 1], baseFret: 1 },
  D7: { name: 'D7', frets: [2, 0, 3, 2], fingers: [1, 0, 3, 2], baseFret: 1 },
  Dm7: { name: 'Dm7', frets: [2, 0, 3, 1], fingers: [2, 0, 3, 1], baseFret: 1 },
  D7M: { name: 'D7M', frets: [2, 0, 4, 2], fingers: [1, 0, 3, 2], baseFret: 1 },

  E: { name: 'E', frets: [1, 2, 2, 0], fingers: [1, 2, 3, 0], baseFret: 1 },
  Em: { name: 'Em', frets: [0, 2, 2, 0], fingers: [0, 1, 2, 0], baseFret: 1 },
  E7: { name: 'E7', frets: [1, 0, 2, 0], fingers: [1, 0, 2, 0], baseFret: 1 },
  Em7: { name: 'Em7', frets: [0, 0, 2, 0], fingers: [0, 0, 1, 0], baseFret: 1 },
  E7M: { name: 'E7M', frets: [1, 1, 2, 0], fingers: [1, 2, 3, 0], baseFret: 1 },

  F: { name: 'F', frets: [5, 3, 0, 1], fingers: [4, 2, 0, 1], baseFret: 1 },
  Fm: { name: 'Fm', frets: [1, 3, 3, 1], fingers: [1, 3, 4, 1], baseFret: 1, barres: [1] },
  F7: { name: 'F7', frets: [2, 1, 3, 1], fingers: [2, 1, 3, 1], baseFret: 1, barres: [1] },
  Fm7: { name: 'Fm7', frets: [1, 1, 3, 1], fingers: [1, 1, 3, 1], baseFret: 1, barres: [1] },
  F7M: { name: 'F7M', frets: [2, 2, 0, 1], fingers: [2, 3, 0, 1], baseFret: 1 },

  G: { name: 'G', frets: [0, 0, 2, 3], fingers: [0, 0, 1, 2], baseFret: 1 },
  Gm: { name: 'Gm', frets: [0, 0, 1, 3], fingers: [0, 0, 1, 3], baseFret: 1 },
  G7: { name: 'G7', frets: [0, 0, 2, 1], fingers: [0, 0, 2, 1], baseFret: 1 },
  Gm7: { name: 'Gm7', frets: [0, 3, 1, 3], fingers: [0, 2, 1, 3], baseFret: 1 },
  G7M: { name: 'G7M', frets: [0, 0, 2, 2], fingers: [0, 0, 1, 2], baseFret: 1 },

  A: { name: 'A', frets: [2, 2, 0, 0], fingers: [1, 2, 0, 0], baseFret: 1 },
  Am: { name: 'Am', frets: [2, 2, 0, 0], fingers: [1, 2, 0, 0], baseFret: 1 },
  A7: { name: 'A7', frets: [2, 2, 4, 3], fingers: [1, 1, 3, 2], baseFret: 1, barres: [2] },
  Am7: { name: 'Am7', frets: [2, 2, 3, 3], fingers: [1, 1, 2, 3], baseFret: 1, barres: [2] },
  A7M: { name: 'A7M', frets: [2, 2, 4, 4], fingers: [1, 1, 2, 3], baseFret: 1, barres: [2] },

  Bb: { name: 'Bb', frets: [3, 3, 1, 1], fingers: [3, 4, 1, 1], baseFret: 1, barres: [1] },
  Bbm: { name: 'Bbm', frets: [3, 3, 1, 1], fingers: [3, 4, 1, 1], baseFret: 1, barres: [1] },
  Bb7: { name: 'Bb7', frets: [3, 3, 5, 4], fingers: [1, 1, 3, 2], baseFret: 2, barres: [3] },

  B: { name: 'B', frets: [4, 4, 2, 2], fingers: [3, 4, 1, 1], baseFret: 2, barres: [2] },
  Bm: { name: 'Bm', frets: [4, 4, 2, 2], fingers: [3, 4, 1, 1], baseFret: 2, barres: [2] },
  B7: { name: 'B7', frets: [4, 1, 2, 2], fingers: [4, 1, 2, 3], baseFret: 1 },
  Bm7: { name: 'Bm7', frets: [4, 4, 5, 5], fingers: [1, 1, 2, 3], baseFret: 3, barres: [4] },
};

// Fix Am & Bbm on Mandolin so they have the minor 3rd (C for Am, Db for Bbm, D for Bm)
MANDOLIN_CHORDS.Am = { name: 'Am', frets: [2, 2, 3, 0], fingers: [1, 2, 3, 0], baseFret: 1 };
MANDOLIN_CHORDS.Bbm = { name: 'Bbm', frets: [3, 3, 4, 1], fingers: [2, 3, 4, 1], baseFret: 1 };
MANDOLIN_CHORDS.Bm = { name: 'Bm', frets: [4, 4, 5, 2], fingers: [2, 3, 4, 1], baseFret: 2 };

/**
 * Algorithmic 4-string fretboard solver for any chord not in the curated dictionary.
 * Finds the lowest-fret playable voicing containing chord pitch classes.
 */
function solveFourStringVoicing(
  chordName: string,
  openMidis: number[]
): ChordVoicing | null {
  const piano = getPianoChordKeys(chordName);
  if (!piano || piano.keyIndices.length === 0) return null;

  const targetPcs = Array.from(new Set(piano.keyIndices.map((k) => k % 12)));
  const rootPc = targetPcs[0];
  const targetSet = new Set(targetPcs);

  // For each string, find candidate frets (0..7) that belong to the chord
  const candidatesPerString = openMidis.map((openMidi) => {
    const valid: number[] = [];
    for (let fret = 0; fret <= 7; fret++) {
      if (targetSet.has((openMidi + fret) % 12)) {
        valid.push(fret);
      }
    }
    return valid;
  });

  if (candidatesPerString.some((c) => c.length === 0)) return null;

  let bestFrets: number[] | null = null;
  let bestScore = -Infinity;

  for (const f0 of candidatesPerString[0]) {
    for (const f1 of candidatesPerString[1]) {
      for (const f2 of candidatesPerString[2]) {
        for (const f3 of candidatesPerString[3]) {
          const frets = [f0, f1, f2, f3];
          const nonZero = frets.filter((f) => f > 0);
          const minNz = nonZero.length ? Math.min(...nonZero) : 0;
          const maxNz = nonZero.length ? Math.max(...nonZero) : 0;
          if (maxNz - minNz > 3) continue; // playable span <= 4 frets

          const pcs = new Set(frets.map((f, idx) => (openMidis[idx] + f) % 12));
          if (!pcs.has(rootPc)) continue;

          // Score: prefer more distinct chord tones, open strings, and lower frets
          const coverage = pcs.size * 10;
          const openBonus = frets.filter((f) => f === 0).length * 2;
          const fretPenalty = maxNz * 1.2 + (maxNz - minNz) * 1.5;
          const score = coverage + openBonus - fretPenalty;

          if (score > bestScore) {
            bestScore = score;
            bestFrets = frets;
          }
        }
      }
    }
  }

  if (!bestFrets) return null;
  const nonZero = bestFrets.filter((f) => f > 0);
  const minNz = nonZero.length ? Math.min(...nonZero) : 1;
  const maxNz = nonZero.length ? Math.max(...nonZero) : 1;
  const baseFret = maxNz <= 4 ? 1 : minNz;

  return {
    name: chordName,
    frets: bestFrets,
    baseFret,
  };
}

export function getInstrumentChordVoicing(
  chordName: string,
  instrument: InstrumentMode
): ChordVoicing | null {
  if (instrument === 'keyboard') return null;
  if (instrument === 'guitar') return getChordVoicing(chordName);

  const normalized = normalizeChordName(chordName);
  const dict =
    instrument === 'ukulele'
      ? UKULELE_CHORDS
      : instrument === 'cavaquinho'
      ? CAVAQUINHO_CHORDS
      : MANDOLIN_CHORDS;

  if (dict[normalized]) {
    return { ...dict[normalized], name: chordName };
  }

  return solveFourStringVoicing(chordName, OPEN_STRING_MIDI_BY_INSTRUMENT[instrument]);
}

const GUITAR_ONLY_CATEGORIES = new Set<ChordCategoryId>([
  'apostila-pestana-e',
  'apostila-pestana-em',
  'apostila-pestana-asharp',
  'apostila-pestana-asharpm',
  'apostila-sustenidos-carreira-baixo',
  'apostila-sustenidos-carreira-cima',
]);

const FRETTED_ONLY_CATEGORIES = new Set<ChordCategoryId>([
  'apostila-moveis-c7',
  'apostila-moveis-dim7',
  'apostila-moveis-b9',
  'apostila-moveis-fsharpdim7',
  'apostila-moveis-b7m9',
  'apostila-pestana-e',
  'apostila-pestana-em',
  'apostila-pestana-asharp',
  'apostila-pestana-asharpm',
  'apostila-sustenidos-carreira-baixo',
  'apostila-sustenidos-carreira-cima',
  'apostila-tres-primeiras-casas',
]);

function getInstrumentPrepName(instrument: InstrumentMode): string {
  switch (instrument) {
    case 'keyboard':
      return 'no teclado';
    case 'ukulele':
      return 'no ukulele';
    case 'cavaquinho':
      return 'no cavaquinho';
    case 'mandolin':
      return 'no bandolim';
    default:
      return 'no violão';
  }
}

function getInstrumentOfName(instrument: InstrumentMode): string {
  switch (instrument) {
    case 'keyboard':
      return 'do teclado';
    case 'ukulele':
      return 'do ukulele';
    case 'cavaquinho':
      return 'do cavaquinho';
    case 'mandolin':
      return 'do bandolim';
    default:
      return 'do violão';
  }
}

export function isCategoryAvailableForInstrument(
  id: ChordCategoryId,
  instrument: InstrumentMode
): boolean {
  if (instrument === 'guitar') return true;
  if (instrument === 'keyboard') return !FRETTED_ONLY_CATEGORIES.has(id);
  return !GUITAR_ONLY_CATEGORIES.has(id);
}

export function adaptCategoryTextForInstrument(
  id: ChordCategoryId,
  label: string,
  description: string,
  instrument: InstrumentMode
): { label: string; description: string } {
  if (instrument === 'guitar') {
    return { label, description };
  }

  const inInst = getInstrumentPrepName(instrument);
  const ofInst = getInstrumentOfName(instrument);

  if (instrument === 'keyboard') {
    const cleanLabel = label
      .replace(/\s+sem pestana/gi, '')
      .replace(/no braço do violão/gi, inInst)
      .replace(/do violão/gi, ofInst);

    let cleanDesc = description
      .replace(/,\s*um com pestana/gi, '')
      .replace(/,?\s*e?\s*sem pestana/gi, '')
      .replace(/no braço do violão/gi, inInst)
      .replace(/do violão/gi, ofInst)
      .replace(/nas cordas mais grossas\s*/gi, '')
      .replace(/no violão/gi, inInst);

    if (id.startsWith('apostila-formatos-')) {
      const chordMatch = label.match(/acorde\s+([^\s(]+)/i);
      const chord = chordMatch ? chordMatch[1] : '';
      cleanDesc = chord
        ? `Posição das teclas para montar o acorde ${chord} no teclado`
        : 'Posição das teclas para montar o acorde no teclado';
    } else if (!cleanDesc.toLowerCase().includes('teclado')) {
      cleanDesc = `${cleanDesc} no teclado`;
    }

    return { label: cleanLabel, description: cleanDesc };
  }

  // Ukulele, Cavaquinho, Bandolim (4-string fretted instruments)
  const adaptedLabel = label
    .replace(/\s+sem pestana/gi, '')
    .replace(/do violão/gi, ofInst)
    .replace(/no violão/gi, inInst);

  const adaptedDesc = description
    .replace(/,\s*um com pestana/gi, '')
    .replace(/,?\s*e?\s*sem pestana/gi, '')
    .replace(/no braço do violão/gi, `no braço ${ofInst}`)
    .replace(/do violão/gi, ofInst)
    .replace(/no violão/gi, inInst)
    .replace(/nas cordas mais grossas/gi, `nas cordas ${ofInst}`)
    .replace(/de 4 cordas/gi, `de 4 cordas ${ofInst}`);

  return { label: adaptedLabel, description: adaptedDesc };
}

export function getDictionaryCategoriesForInstrument(instrument: InstrumentMode) {
  return CHORD_CATEGORIES.filter((cat) => isCategoryAvailableForInstrument(cat.id, instrument)).map(
    (cat) => ({
      id: cat.id,
      ...adaptCategoryTextForInstrument(cat.id, cat.label, cat.description, instrument),
    })
  );
}
