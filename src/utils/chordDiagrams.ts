import type { ChordVoicing } from '../types/cifra';

// Standard 6-string guitar chord dictionary (E A D G B e)
const CHORD_DICTIONARY: Record<string, ChordVoicing> = {
  // C
  C: { name: 'C', frets: ['x', 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1 },
  Cm: { name: 'Cm', frets: ['x', 3, 5, 5, 4, 3], fingers: [0, 1, 3, 4, 2, 1], baseFret: 3, barres: [3] },
  C7: { name: 'C7', frets: ['x', 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], baseFret: 1 },
  Cmaj7: { name: 'Cmaj7', frets: ['x', 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], baseFret: 1 },
  C7M: { name: 'C7M', frets: ['x', 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], baseFret: 1 },
  Cm7: { name: 'Cm7', frets: ['x', 3, 5, 3, 4, 3], fingers: [0, 1, 3, 1, 2, 1], baseFret: 3, barres: [3] },
  Cadd9: { name: 'Cadd9', frets: ['x', 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], baseFret: 1 },
  C9: { name: 'C9', frets: ['x', 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], baseFret: 1 },
  Csus4: { name: 'Csus4', frets: ['x', 3, 3, 0, 1, 1], fingers: [0, 3, 4, 0, 1, 1], baseFret: 1 },
  'C/E': { name: 'C/E', frets: [0, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1 },
  'C/G': { name: 'C/G', frets: [3, 3, 2, 0, 1, 0], fingers: [3, 4, 2, 0, 1, 0], baseFret: 1 },

  // C# / Db
  'C#': { name: 'C#', frets: ['x', 4, 6, 6, 6, 4], fingers: [0, 1, 2, 3, 4, 1], baseFret: 4, barres: [4] },
  'C#m': { name: 'C#m', frets: ['x', 4, 6, 6, 5, 4], fingers: [0, 1, 3, 4, 2, 1], baseFret: 4, barres: [4] },
  'C#m7': { name: 'C#m7', frets: ['x', 4, 6, 4, 5, 4], fingers: [0, 1, 3, 1, 2, 1], baseFret: 4, barres: [4] },
  'C#7': { name: 'C#7', frets: ['x', 4, 6, 4, 6, 4], fingers: [0, 1, 3, 1, 4, 1], baseFret: 4, barres: [4] },

  // D
  D: { name: 'D', frets: ['x', 'x', 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], baseFret: 1 },
  Dm: { name: 'Dm', frets: ['x', 'x', 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1 },
  D7: { name: 'D7', frets: ['x', 'x', 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], baseFret: 1 },
  Dmaj7: { name: 'Dmaj7', frets: ['x', 'x', 0, 2, 2, 2], fingers: [0, 0, 0, 1, 2, 3], baseFret: 1 },
  D7M: { name: 'D7M', frets: ['x', 'x', 0, 2, 2, 2], fingers: [0, 0, 0, 1, 2, 3], baseFret: 1 },
  Dm7: { name: 'Dm7', frets: ['x', 'x', 0, 2, 1, 1], fingers: [0, 0, 0, 2, 1, 1], baseFret: 1 },
  Dsus4: { name: 'Dsus4', frets: ['x', 'x', 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 3], baseFret: 1 },
  D4: { name: 'D4', frets: ['x', 'x', 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 3], baseFret: 1 },
  D9: { name: 'D9', frets: ['x', 'x', 0, 2, 3, 0], fingers: [0, 0, 0, 1, 2, 0], baseFret: 1 },
  'D/F#': { name: 'D/F#', frets: [2, 'x', 0, 2, 3, 2], fingers: [1, 0, 0, 2, 4, 3], baseFret: 1 },

  // D# / Eb
  Eb: { name: 'Eb', frets: ['x', 6, 8, 8, 8, 6], fingers: [0, 1, 2, 3, 4, 1], baseFret: 6, barres: [6] },
  Ebm: { name: 'Ebm', frets: ['x', 6, 8, 8, 7, 6], fingers: [0, 1, 3, 4, 2, 1], baseFret: 6, barres: [6] },
  Eb7: { name: 'Eb7', frets: ['x', 6, 8, 6, 8, 6], fingers: [0, 1, 3, 1, 4, 1], baseFret: 6, barres: [6] },

  // E
  E: { name: 'E', frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], baseFret: 1 },
  Em: { name: 'Em', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], baseFret: 1 },
  E7: { name: 'E7', frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], baseFret: 1 },
  Emaj7: { name: 'Emaj7', frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], baseFret: 1 },
  E7M: { name: 'E7M', frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], baseFret: 1 },
  Em7: { name: 'Em7', frets: [0, 2, 2, 0, 3, 0], fingers: [0, 1, 2, 0, 3, 0], baseFret: 1 },
  Esus4: { name: 'Esus4', frets: [0, 2, 2, 2, 0, 0], fingers: [0, 2, 3, 4, 0, 0], baseFret: 1 },
  'E/G#': { name: 'E/G#', frets: [4, 2, 2, 1, 0, 0], fingers: [4, 2, 3, 1, 0, 0], baseFret: 1 },

  // F
  F: { name: 'F', frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], baseFret: 1, barres: [1] },
  Fm: { name: 'Fm', frets: [1, 3, 3, 1, 1, 1], fingers: [1, 3, 4, 1, 1, 1], baseFret: 1, barres: [1] },
  F7: { name: 'F7', frets: [1, 3, 1, 2, 1, 1], fingers: [1, 3, 1, 2, 1, 1], baseFret: 1, barres: [1] },
  Fmaj7: { name: 'Fmaj7', frets: ['x', 'x', 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], baseFret: 1 },
  F7M: { name: 'F7M', frets: ['x', 'x', 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], baseFret: 1 },
  Fm7: { name: 'Fm7', frets: [1, 3, 1, 1, 1, 1], fingers: [1, 3, 1, 1, 1, 1], baseFret: 1, barres: [1] },

  // F# / Gb
  'F#': { name: 'F#', frets: [2, 4, 4, 3, 2, 2], fingers: [1, 3, 4, 2, 1, 1], baseFret: 2, barres: [2] },
  'F#m': { name: 'F#m', frets: [2, 4, 4, 2, 2, 2], fingers: [1, 3, 4, 1, 1, 1], baseFret: 2, barres: [2] },
  'F#m7': { name: 'F#m7', frets: [2, 4, 2, 2, 2, 2], fingers: [1, 3, 1, 1, 1, 1], baseFret: 2, barres: [2] },
  'F#7': { name: 'F#7', frets: [2, 4, 2, 3, 2, 2], fingers: [1, 3, 1, 2, 1, 1], baseFret: 2, barres: [2] },

  // G
  G: { name: 'G', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], baseFret: 1 },
  Gm: { name: 'Gm', frets: [3, 5, 5, 3, 3, 3], fingers: [1, 3, 4, 1, 1, 1], baseFret: 3, barres: [3] },
  G7: { name: 'G7', frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], baseFret: 1 },
  Gmaj7: { name: 'Gmaj7', frets: [3, 2, 0, 0, 0, 2], fingers: [2, 1, 0, 0, 0, 3], baseFret: 1 },
  G7M: { name: 'G7M', frets: [3, 2, 0, 0, 0, 2], fingers: [2, 1, 0, 0, 0, 3], baseFret: 1 },
  Gm7: { name: 'Gm7', frets: [3, 5, 3, 3, 3, 3], fingers: [1, 3, 1, 1, 1, 1], baseFret: 3, barres: [3] },
  G4: { name: 'G4', frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], baseFret: 1 },
  Gsus4: { name: 'Gsus4', frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], baseFret: 1 },
  'G/B': { name: 'G/B', frets: ['x', 2, 0, 0, 3, 3], fingers: [0, 1, 0, 0, 3, 4], baseFret: 1 },
  'G/F#': { name: 'G/F#', frets: [2, 2, 0, 0, 0, 3], fingers: [1, 2, 0, 0, 0, 3], baseFret: 1 },

  // G# / Ab
  Ab: { name: 'Ab', frets: [4, 6, 6, 5, 4, 4], fingers: [1, 3, 4, 2, 1, 1], baseFret: 4, barres: [4] },
  'G#m': { name: 'G#m', frets: [4, 6, 6, 4, 4, 4], fingers: [1, 3, 4, 1, 1, 1], baseFret: 4, barres: [4] },
  'G#m7': { name: 'G#m7', frets: [4, 6, 4, 4, 4, 4], fingers: [1, 3, 1, 1, 1, 1], baseFret: 4, barres: [4] },

  // A
  A: { name: 'A', frets: ['x', 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], baseFret: 1 },
  Am: { name: 'Am', frets: ['x', 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], baseFret: 1 },
  A7: { name: 'A7', frets: ['x', 0, 2, 0, 2, 0], fingers: [0, 0, 1, 0, 2, 0], baseFret: 1 },
  Amaj7: { name: 'Amaj7', frets: ['x', 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], baseFret: 1 },
  A7M: { name: 'A7M', frets: ['x', 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], baseFret: 1 },
  Am7: { name: 'Am7', frets: ['x', 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], baseFret: 1 },
  Asus4: { name: 'Asus4', frets: ['x', 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], baseFret: 1 },
  A9: { name: 'A9', frets: ['x', 0, 2, 4, 2, 0], fingers: [0, 0, 1, 3, 2, 0], baseFret: 1 },
  'A/C#': { name: 'A/C#', frets: ['x', 4, 2, 2, 2, 0], fingers: [0, 4, 1, 2, 3, 0], baseFret: 1 },

  // A# / Bb
  Bb: { name: 'Bb', frets: ['x', 1, 3, 3, 3, 1], fingers: [0, 1, 2, 3, 4, 1], baseFret: 1, barres: [1] },
  Bbm: { name: 'Bbm', frets: ['x', 1, 3, 3, 2, 1], fingers: [0, 1, 3, 4, 2, 1], baseFret: 1, barres: [1] },
  Bb7: { name: 'Bb7', frets: ['x', 1, 3, 1, 3, 1], fingers: [0, 1, 3, 1, 4, 1], baseFret: 1, barres: [1] },
  Bbmaj7: { name: 'Bbmaj7', frets: ['x', 1, 3, 2, 3, 1], fingers: [0, 1, 3, 2, 4, 1], baseFret: 1, barres: [1] },

  // B
  B: { name: 'B', frets: ['x', 2, 4, 4, 4, 2], fingers: [0, 1, 2, 3, 4, 1], baseFret: 2, barres: [2] },
  Bm: { name: 'Bm', frets: ['x', 2, 4, 4, 3, 2], fingers: [0, 1, 3, 4, 2, 1], baseFret: 2, barres: [2] },
  B7: { name: 'B7', frets: ['x', 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], baseFret: 1 },
  Bm7: { name: 'Bm7', frets: ['x', 2, 4, 2, 3, 2], fingers: [0, 1, 3, 1, 2, 1], baseFret: 2, barres: [2] },
  B4: { name: 'B4', frets: ['x', 2, 4, 4, 5, 2], fingers: [0, 1, 2, 3, 4, 1], baseFret: 2, barres: [2] },
};

const ENHARMONIC_ALIASES: Record<string, string> = {
  Db: 'C#',
  Dbm: 'C#m',
  'D#': 'Eb',
  'D#m': 'Ebm',
  Gb: 'F#',
  Gbm: 'F#m',
  'G#': 'Ab',
  Abm: 'G#m',
  'A#': 'Bb',
  'A#m': 'Bbm',
};

export type ChordCategoryId =
  | 'apostila-1-1'
  | 'apostila-1-2'
  | 'apostila-1-3'
  | 'apostila-1-4'
  | 'apostila-1-5'
  | 'apostila-1-6'
  | 'apostila-1-7'
  | 'apostila-1-8'
  | 'apostila-1-9'
  | 'apostila-scales'
  | 'apostila-2-1'
  | 'apostila-2-2'
  | 'apostila-2-3'
  | 'apostila-2-4'
  | 'apostila-2-5'
  | 'apostila-2-6'
  | 'apostila-2-7'
  | 'apostila-2-8'
  | 'apostila-2-9'
  | 'apostila-2-10'
  | 'apostila-2-11'
  | 'apostila-2-12'
  | 'apostila-2-13'
  | 'apostila-2-14'
  | 'apostila-moveis-c7'
  | 'apostila-moveis-dim7'
  | 'apostila-moveis-b9'
  | 'apostila-moveis-fsharpdim7'
  | 'apostila-moveis-b7m9'
  | 'apostila-pestana-e'
  | 'apostila-pestana-em'
  | 'apostila-pestana-asharp'
  | 'apostila-pestana-asharpm'
  | 'apostila-formatos-c'
  | 'apostila-formatos-d'
  | 'apostila-formatos-e'
  | 'apostila-formatos-f'
  | 'apostila-formatos-g'
  | 'apostila-formatos-a'
  | 'apostila-formatos-b'
  | 'apostila-formatos-cm'
  | 'apostila-formatos-dm'
  | 'apostila-formatos-em'
  | 'apostila-formatos-fm'
  | 'apostila-formatos-gm'
  | 'apostila-formatos-am'
  | 'apostila-formatos-bm'
  | 'apostila-sustenidos-carreira-baixo'
  | 'apostila-sustenidos-carreira-cima'
  | 'apostila-tres-primeiras-casas';

export const CHORD_CATEGORIES: Array<{
  id: ChordCategoryId;
  label: string;
  description: string;
}> = [
  {
    id: 'apostila-1-1',
    label: 'Naturais sem pestana',
    description: 'Acordes maiores e menores, naturais, sem # ou b e sem pestana',
  },
  {
    id: 'apostila-1-2',
    label: 'Com 7 naturais sem pestana',
    description: 'Acordes maiores e menores, com 7 naturais, sem # ou b e sem pestana',
  },
  {
    id: 'apostila-1-3',
    label: 'Com 7+ naturais sem pestana',
    description: 'Acordes maiores e menores, com 7+ naturais, sem # ou b e sem pestana',
  },
  {
    id: 'apostila-1-4',
    label: 'Diminutos sem pestana',
    description: 'Acordes diminutos, sem pestana',
  },
  {
    id: 'apostila-1-5',
    label: 'Quinta aumentada (5+) sem pestana',
    description: 'Acordes com 5+ (quinta aumentada), sem pestana',
  },
  {
    id: 'apostila-1-6',
    label: 'Com 4 (ou sus4) sem pestana',
    description: 'Acordes com 4 (ou sus4), sem pestana',
  },
  {
    id: 'apostila-1-7',
    label: 'Com 9 (nona) sem pestana',
    description: 'Acordes com 9 (nona), sem pestana',
  },
  {
    id: 'apostila-1-8',
    label: 'Com 5/9 (quinta e nona)',
    description: 'Acordes com 5/9 (quinta e nona), um com pestana',
  },
  {
    id: 'apostila-1-9',
    label: 'Power chords (fundamental e quinta)',
    description: 'Acordes executados nas cordas mais grossas com fundamental e quinta',
  },
  {
    id: 'apostila-scales',
    label: 'Tabela de tonalidades e escalas',
    description: 'Escalas maiores e relativas menores em todos os 12 tons',
  },
  {
    id: 'apostila-2-1',
    label: 'Campo harmônico de C (dó maior)',
    description: 'Acordes do campo harmônico de C e progressões para treino',
  },
  {
    id: 'apostila-2-2',
    label: 'Campo harmônico de D (ré maior)',
    description: 'Acordes do campo harmônico de D e progressões para treino',
  },
  {
    id: 'apostila-2-3',
    label: 'Campo harmônico de E (mi maior)',
    description: 'Acordes do campo harmônico de E e progressões para treino',
  },
  {
    id: 'apostila-2-4',
    label: 'Campo harmônico de F (fá maior)',
    description: 'Acordes do campo harmônico de F e progressões para treino',
  },
  {
    id: 'apostila-2-5',
    label: 'Campo harmônico de G (sol maior)',
    description: 'Acordes do campo harmônico de G e progressões para treino',
  },
  {
    id: 'apostila-2-6',
    label: 'Campo harmônico de A (lá maior)',
    description: 'Acordes do campo harmônico de A e progressões para treino',
  },
  {
    id: 'apostila-2-7',
    label: 'Campo harmônico de B (si maior)',
    description: 'Acordes do campo harmônico de B e progressões para treino',
  },
  {
    id: 'apostila-2-8',
    label: 'Campo harmônico de Cm (dó menor)',
    description: 'Acordes do campo harmônico de Cm (graus 1 a 7)',
  },
  {
    id: 'apostila-2-9',
    label: 'Campo harmônico de Dm (ré menor)',
    description: 'Acordes do campo harmônico de Dm (graus 1 a 7)',
  },
  {
    id: 'apostila-2-10',
    label: 'Campo harmônico de Em (mi menor)',
    description: 'Acordes do campo harmônico de Em (graus 1 a 7)',
  },
  {
    id: 'apostila-2-11',
    label: 'Campo harmônico de Fm (fá menor)',
    description: 'Acordes do campo harmônico de Fm (graus 1 a 7)',
  },
  {
    id: 'apostila-2-12',
    label: 'Campo harmônico de Gm (sol menor)',
    description: 'Acordes do campo harmônico de Gm (graus 1 a 7)',
  },
  {
    id: 'apostila-2-13',
    label: 'Campo harmônico de Am (lá menor)',
    description: 'Acordes do campo harmônico de Am',
  },
  {
    id: 'apostila-2-14',
    label: 'Campo harmônico de Bm (si menor)',
    description: 'Acordes do campo harmônico de Bm (graus 1 a 7)',
  },
  {
    id: 'apostila-moveis-c7',
    label: 'Acordes móveis (formato de C7)',
    description: 'Acordes móveis de 4 cordas sem pestana usando o formato de C7',
  },
  {
    id: 'apostila-moveis-dim7',
    label: 'Acordes móveis (formato de D#dim7)',
    description: 'Acordes diminutos com sétima usando o formato de D#dim7',
  },
  {
    id: 'apostila-moveis-b9',
    label: 'Acordes móveis (formato de B9)',
    description: 'Acordes móveis de 4 cordas sem pestana usando o formato de B9',
  },
  {
    id: 'apostila-moveis-fsharpdim7',
    label: 'Acordes móveis (formato de F#dim7)',
    description: 'Acordes diminutos com sétima usando o formato de F#dim7',
  },
  {
    id: 'apostila-moveis-b7m9',
    label: 'Acordes móveis (formato de B7M(9))',
    description: 'Acordes móveis de 4 cordas sem pestana usando o formato de B7M(9)',
  },
  {
    id: 'apostila-pestana-e',
    label: 'Maiores da carreira de cima (formato E)',
    description: 'Acordes maiores com pestana na 6ª corda usando o formato de E',
  },
  {
    id: 'apostila-pestana-em',
    label: 'Menores da carreira de cima (formato Em)',
    description: 'Acordes menores com pestana na 6ª corda usando o formato de Em',
  },
  {
    id: 'apostila-pestana-asharp',
    label: 'Maiores da carreira de baixo (formato A#)',
    description: 'Acordes maiores com pestana na 5ª corda usando o formato de A#',
  },
  {
    id: 'apostila-pestana-asharpm',
    label: 'Menores da carreira de baixo (formato A#m)',
    description: 'Acordes menores com pestana na 5ª corda usando o formato de A#m',
  },
  {
    id: 'apostila-formatos-c',
    label: 'Formatos do acorde C (dó maior)',
    description: 'Diferentes formas e posições para montar o acorde C',
  },
  {
    id: 'apostila-formatos-d',
    label: 'Formatos do acorde D (ré maior)',
    description: 'Diferentes formas e posições para montar o acorde D',
  },
  {
    id: 'apostila-formatos-e',
    label: 'Formatos do acorde E (mi maior)',
    description: 'Diferentes formas e posições para montar o acorde E',
  },
  {
    id: 'apostila-formatos-f',
    label: 'Formatos do acorde F (fá maior)',
    description: 'Diferentes formas e posições para montar o acorde F',
  },
  {
    id: 'apostila-formatos-g',
    label: 'Formatos do acorde G (sol maior)',
    description: 'Diferentes formas e posições para montar o acorde G',
  },
  {
    id: 'apostila-formatos-a',
    label: 'Formatos do acorde A (lá maior)',
    description: 'Diferentes formas e posições para montar o acorde A',
  },
  {
    id: 'apostila-formatos-b',
    label: 'Formatos do acorde B (si maior)',
    description: 'Diferentes formas e posições para montar o acorde B',
  },
  {
    id: 'apostila-formatos-cm',
    label: 'Formatos do acorde Cm (dó menor)',
    description: 'Diferentes formas e posições para montar o acorde Cm',
  },
  {
    id: 'apostila-formatos-dm',
    label: 'Formatos do acorde Dm (ré menor)',
    description: 'Diferentes formas e posições para montar o acorde Dm',
  },
  {
    id: 'apostila-formatos-em',
    label: 'Formatos do acorde Em (mi menor)',
    description: 'Diferentes formas e posições para montar o acorde Em',
  },
  {
    id: 'apostila-formatos-fm',
    label: 'Formatos do acorde Fm (fá menor)',
    description: 'Diferentes formas e posições para montar o acorde Fm',
  },
  {
    id: 'apostila-formatos-gm',
    label: 'Formatos do acorde Gm (sol menor)',
    description: 'Diferentes formas e posições para montar o acorde Gm',
  },
  {
    id: 'apostila-formatos-am',
    label: 'Formatos do acorde Am (lá menor)',
    description: 'Diferentes formas e posições para montar o acorde Am',
  },
  {
    id: 'apostila-formatos-bm',
    label: 'Formatos do acorde Bm (si menor)',
    description: 'Diferentes formas e posições para montar o acorde Bm',
  },
  {
    id: 'apostila-sustenidos-carreira-baixo',
    label: 'Acordes sustenidos e bemóis na carreira de baixo',
    description: 'Repare que o sinal # ou b vem logo após a letra do acorde e faz parte do nome. Alterações vêm depois.',
  },
  {
    id: 'apostila-sustenidos-carreira-cima',
    label: 'Acordes sustenidos e bemóis na carreira de cima',
    description: 'Acordes sustenidos e bemóis com pestana e tônica na 6ª corda',
  },
  {
    id: 'apostila-tres-primeiras-casas',
    label: 'Acordes nas três primeiras casas do violão',
    description: 'Acordes frequentes nas três primeiras casas do violão',
  },
];

export function getChordVoicing(chordName: string): ChordVoicing | null {
  if (CHORD_DICTIONARY[chordName]) {
    return CHORD_DICTIONARY[chordName];
  }

  // Try enharmonic alias
  const rootMatch = chordName.match(/^([A-G](?:#|b)?)(.*)$/);
  if (rootMatch) {
    const [, root, suffix] = rootMatch;
    const altRoot = ENHARMONIC_ALIASES[root];
    if (altRoot && CHORD_DICTIONARY[`${altRoot}${suffix}`]) {
      return { ...CHORD_DICTIONARY[`${altRoot}${suffix}`], name: chordName };
    }

    // Fallback: strip complex extensions (e.g. add9, (b5), /bass) to show base voicing
    const baseQuality = suffix.startsWith('m') && !suffix.startsWith('maj') ? 'm' : '';
    const baseKey = `${root}${baseQuality}`;
    if (CHORD_DICTIONARY[baseKey]) {
      return { ...CHORD_DICTIONARY[baseKey], name: chordName };
    }
    if (altRoot && CHORD_DICTIONARY[`${altRoot}${baseQuality}`]) {
      return { ...CHORD_DICTIONARY[`${altRoot}${baseQuality}`], name: chordName };
    }
  }

  return null;
}
