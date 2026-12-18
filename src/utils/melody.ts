import { parseCifraContent, transposeChord } from './chords';

export type InstrumentType = 'C' | 'Bb' | 'Eb';

export interface MelodyNote {
  raw: string;
  isRest: boolean;
  pitch?: string; // e.g. "C#4"
  midi?: number;
  letter?: string; // C..B
  accidental?: '#' | 'b' | '';
  octave?: number;
  duration: 1 | 2 | 4 | 8; // 1=whole, 2=half, 4=quarter, 8=eighth
  chord?: string; // Chord appearing at this note
}

export interface MelodyMeasure {
  notes: MelodyNote[];
  chords: Array<{ chord: string; noteIndex: number }>;
}

const NOTE_SEMITONE: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const DIATONIC_ORDER = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export function getInstrumentOffset(instrument: InstrumentType): number {
  if (instrument === 'Bb') return 2; // Tenor / Soprano Sax, Clarinet (written M2 higher)
  if (instrument === 'Eb') return 9; // Alto / Baritone Sax (written M6 higher)
  return 0; // Flute / Concert Pitch C
}

export function getInstrumentLabel(instrument: InstrumentType): string {
  if (instrument === 'Bb') return 'Sax Tenor / Soprano (Si♭)';
  if (instrument === 'Eb') return 'Sax Alto / Barítono (Mi♭)';
  return 'Flauta / Concert (Dó)';
}

export function noteToMidi(pitch: string): number | null {
  const m = pitch.match(/^([A-G](?:#|b)?)(\d)$/);
  if (!m) return null;
  const [, name, octStr] = m;
  const semi = NOTE_SEMITONE[name];
  if (semi === undefined) return null;
  const oct = Number(octStr);
  return (oct + 1) * 12 + semi;
}

export function midiToNote(
  midi: number,
  preferFlats = false
): { pitch: string; letter: string; accidental: '#' | 'b' | ''; octave: number } {
  const clamped = Math.max(48, Math.min(96, midi));
  const octave = Math.floor(clamped / 12) - 1;
  const semi = ((clamped % 12) + 12) % 12;
  const name = preferFlats ? FLAT_NAMES[semi] : SHARP_NAMES[semi];
  const letter = name[0];
  const accidental = (name.slice(1) as '#' | 'b' | '') || '';
  return { pitch: `${name}${octave}`, letter, accidental, octave };
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Staff step relative to E4 (bottom line of treble clef = 0).
 * Each diatonic step = 1 (F4=1, G4=2, A4=3, B4=4, C5=5, etc.).
 */
export function getTrebleStaffStep(letter: string, octave: number): number {
  const letterIdx = DIATONIC_ORDER.indexOf(letter);
  const absStep = octave * 7 + letterIdx;
  const e4Step = 4 * 7 + 2; // E4
  return absStep - e4Step;
}

/**
 * Parses a lead-sheet melody string into transposed measures.
 * Syntax example: "[C] E4:4 G4:4 A4:4 G4:4 | [Am] E4:2 C4:2"
 */
export function parseMelodyMeasures(
  melodyText: string,
  totalSemitones = 0,
  preferFlats = false
): MelodyMeasure[] {
  if (!melodyText.trim()) return [];

  const rawMeasures = melodyText
    .replace(/\r\n/g, '\n')
    .split('|')
    .map((m) => m.trim())
    .filter(Boolean);

  const measures: MelodyMeasure[] = [];

  for (const rawMeasure of rawMeasures) {
    const tokens = rawMeasure.split(/\s+/).filter(Boolean);
    const notes: MelodyNote[] = [];
    const chords: Array<{ chord: string; noteIndex: number }> = [];
    let pendingChord: string | undefined;

    for (const token of tokens) {
      // Inline chord marker [C], [Am7], [G/B]
      if (token.startsWith('[') && token.endsWith(']')) {
        const rawChord = token.slice(1, -1).trim();
        if (rawChord) {
          pendingChord = transposeChord(rawChord, totalSemitones, preferFlats);
        }
        continue;
      }

      // Rest R:4 or P:4
      const restMatch = token.match(/^[RP](?::(1|2|4|8))?$/i);
      if (restMatch) {
        const dur = (Number(restMatch[1]) || 4) as 1 | 2 | 4 | 8;
        if (pendingChord) {
          chords.push({ chord: pendingChord, noteIndex: notes.length });
        }
        notes.push({
          raw: token,
          isRest: true,
          duration: dur,
          chord: pendingChord,
        });
        pendingChord = undefined;
        continue;
      }

      // Note e.g. C4, F#4:8, Bb4:2
      const noteMatch = token.match(/^([A-Ga-g](?:#|b)?)(\d)?(?::(1|2|4|8))?$/);
      if (noteMatch) {
        const rawName = noteMatch[1].charAt(0).toUpperCase() + noteMatch[1].slice(1);
        const oct = Number(noteMatch[2] ?? 4);
        const dur = (Number(noteMatch[3]) || 4) as 1 | 2 | 4 | 8;
        const baseMidi = noteToMidi(`${rawName}${oct}`);
        if (baseMidi === null) continue;

        const transposedMidi = baseMidi + totalSemitones;
        const info = midiToNote(transposedMidi, preferFlats);

        if (pendingChord) {
          chords.push({ chord: pendingChord, noteIndex: notes.length });
        }
        notes.push({
          raw: token,
          isRest: false,
          pitch: info.pitch,
          midi: transposedMidi,
          letter: info.letter,
          accidental: info.accidental,
          octave: info.octave,
          duration: dur,
          chord: pendingChord,
        });
        pendingChord = undefined;
      }
    }

    if (notes.length > 0) {
      measures.push({ notes, chords });
    }
  }

  return measures;
}

/**
 * Generates a playable Lead Sheet (chords + harmonic guide notes: root, 3rd, 5th)
 * from any imported cifra text so Flute/Sax players immediately get the full
 * transposed chord chart & guide melody.
 */
export function generateLeadSheetFromCifra(content: string, maxMeasures = 24): string {
  const parsed = parseCifraContent(content, 0, false);
  const chordSeq: string[] = [];

  for (const line of parsed) {
    if (!line.tokens) continue;
    for (const tok of line.tokens) {
      if (tok.isChord && tok.chordName) {
        chordSeq.push(tok.chordName);
      }
    }
  }

  if (chordSeq.length === 0) return '';

  const measures: string[] = [];
  for (const chord of chordSeq.slice(0, maxMeasures)) {
    const m = chord.match(/^([A-G](?:#|b)?)(m?)/);
    if (!m) continue;
    const [, root, minor] = m;
    const baseSemi = NOTE_SEMITONE[root];
    if (baseSemi === undefined) continue;

    // Comfortable flute/sax range around octave 4
    const rootMidi = 60 + baseSemi; // C4..B4
    const thirdMidi = rootMidi + (minor === 'm' ? 3 : 4);
    const fifthMidi = rootMidi + 7;

    const n1 = midiToNote(rootMidi, root.includes('b')).pitch;
    const n2 = midiToNote(thirdMidi, root.includes('b')).pitch;
    const n3 = midiToNote(fifthMidi, root.includes('b')).pitch;
    const n4 = midiToNote(thirdMidi, root.includes('b')).pitch;

    measures.push(`[${chord}] ${n1}:4 ${n2}:4 ${n3}:4 ${n4}:4`);
  }

  return measures.join(' | ');
}
