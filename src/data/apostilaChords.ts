import type { ChordVoicing } from '../types/cifra';

export interface ApostilaSection {
  id: string;
  label: string;
  description: string;
  chords: ChordVoicing[];
}

export const APOSTILA_SECTIONS: ApostilaSection[] = [
  {
    id: 'apostila-1-1',
    label: 'Naturais sem pestana',
    description: 'Acordes maiores e menores, naturais, sem # ou b e sem pestana',
    chords: [
      { name: 'C', frets: ['x', 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], baseFret: 1 },
      { name: 'D', frets: ['x', 'x', 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], baseFret: 1 },
      { name: 'E', frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], baseFret: 1 },
      { name: 'F', frets: [1, 'x', 'x', 2, 1, 1], fingers: [1, 0, 0, 4, 2, 3], baseFret: 1 },
      { name: 'G', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 4], baseFret: 1 },
      { name: 'A', frets: ['x', 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], baseFret: 1 },
      { name: 'B', frets: ['x', 2, 4, 4, 4, 'x'], fingers: [0, 1, 2, 3, 4, 0], baseFret: 1 },
      { name: 'Cm', frets: ['x', 3, 5, 5, 4, 'x'], fingers: [0, 1, 3, 4, 2, 0], baseFret: 3 },
      { name: 'Dm', frets: ['x', 'x', 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1 },
      { name: 'Em', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], baseFret: 1 },
      { name: 'Fm', frets: [1, 'x', 'x', 1, 1, 1], fingers: [1, 0, 0, 2, 3, 4], baseFret: 1 },
      { name: 'Gm', frets: [3, 'x', 0, 3, 3, 3], fingers: [1, 0, 0, 2, 3, 4], baseFret: 1 },
      { name: 'Am', frets: ['x', 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], baseFret: 1 },
      { name: 'Bm', frets: ['x', 2, 4, 4, 3, 'x'], fingers: [0, 1, 3, 4, 2, 0], baseFret: 2 },
    ],
  },
  {
    id: 'apostila-1-2',
    label: 'Com 7 naturais sem pestana',
    description: 'Acordes maiores e menores, com 7 naturais, sem # ou b e sem pestana',
    chords: [
      { name: 'C7', frets: ['x', 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], baseFret: 1 },
      { name: 'D7', frets: ['x', 'x', 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], baseFret: 1 },
      { name: 'E7', frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], baseFret: 1 },
      { name: 'F7', frets: [1, 'x', 1, 2, 1, 'x'], fingers: [1, 0, 2, 4, 3, 0], baseFret: 1 },
      { name: 'G7', frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], baseFret: 1 },
      { name: 'A7', frets: ['x', 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], baseFret: 1 },
      { name: 'B7', frets: ['x', 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], baseFret: 1 },
      { name: 'Cm7', frets: ['x', 3, 5, 3, 4, 'x'], fingers: [0, 1, 4, 2, 3, 0], baseFret: 3 },
      { name: 'Dm7', frets: ['x', 'x', 0, 2, 1, 1], fingers: [0, 0, 0, 3, 1, 2], baseFret: 1 },
      { name: 'Em7', frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], baseFret: 1 },
      { name: 'Fm7', frets: [1, 'x', 1, 1, 1, 'x'], fingers: [1, 0, 2, 3, 4, 0], baseFret: 1 },
      { name: 'Gm7', frets: [3, 'x', 3, 3, 3, 'x'], fingers: [1, 0, 2, 3, 4, 0], baseFret: 1 },
      { name: 'Am7', frets: ['x', 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], baseFret: 1 },
      { name: 'Bm7', frets: ['x', 2, 4, 2, 3, 'x'], fingers: [0, 1, 4, 2, 3, 0], baseFret: 2 },
    ],
  },
  {
    id: 'apostila-1-3',
    label: 'Com 7+ naturais sem pestana',
    description: 'Acordes maiores e menores, com 7+ naturais, sem # ou b e sem pestana',
    chords: [
      { name: 'Cmaj7', frets: ['x', 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], baseFret: 1 },
      { name: 'Dmaj7', frets: ['x', 'x', 0, 2, 2, 2], fingers: [0, 0, 0, 1, 2, 3], baseFret: 1 },
      { name: 'Emaj7', frets: [0, 2, 1, 1, 0, 0], fingers: [0, 3, 1, 2, 0, 0], baseFret: 1 },
      { name: 'Fmaj7', frets: ['x', 'x', 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], baseFret: 1 },
      { name: 'Gmaj7', frets: [3, 2, 4, 0, 0, 3], fingers: [2, 1, 4, 0, 0, 3], baseFret: 1 },
      { name: 'Amaj7', frets: ['x', 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0], baseFret: 1 },
      { name: 'Bmaj7', frets: ['x', 2, 1, 3, 0, 2], fingers: [0, 2, 1, 4, 0, 3], baseFret: 1 },
      { name: 'Cm(maj7)', frets: ['x', 3, 1, 0, 0, 'x'], fingers: [0, 3, 1, 0, 0, 0], baseFret: 1 },
      { name: 'Dm(maj7)', frets: ['x', 'x', 0, 2, 2, 1], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1 },
      { name: 'Em(maj7)', frets: [0, 2, 1, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], baseFret: 1 },
      { name: 'Fm(maj7)', frets: ['x', 'x', 3, 1, 1, 0], fingers: [0, 0, 4, 1, 2, 0], baseFret: 1 },
      { name: 'Gm(maj7)', frets: [3, 1, 4, 0, 'x', 'x'], fingers: [3, 1, 4, 0, 0, 0], baseFret: 1 },
      { name: 'Am(maj7)', frets: ['x', 0, 2, 1, 1, 'x'], fingers: [0, 0, 3, 1, 2, 0], baseFret: 1 },
      { name: 'Bm(maj7)', frets: ['x', 2, 0, 3, 0, 'x'], fingers: [0, 1, 0, 2, 0, 0], baseFret: 1 },
    ],
  },
  {
    id: 'apostila-1-4',
    label: 'Diminutos sem pestana',
    description: 'Acordes diminutos, sem pestana',
    chords: [
      { name: 'Cdim', frets: ['x', 3, 4, 5, 4, 'x'], fingers: [0, 1, 2, 4, 3, 0], baseFret: 3 },
      { name: 'Ddim', frets: ['x', 5, 6, 7, 6, 'x'], fingers: [0, 1, 2, 4, 3, 0], baseFret: 5 },
      { name: 'Edim', frets: ['x', 7, 8, 9, 8, 'x'], fingers: [0, 1, 2, 4, 3, 0], baseFret: 7 },
      { name: 'Fdim', frets: [1, 'x', 'x', 1, 0, 1], fingers: [1, 0, 0, 2, 0, 3], baseFret: 1 },
      { name: 'Gdim', frets: [3, 'x', 'x', 3, 2, 3], fingers: [2, 0, 0, 3, 1, 4], baseFret: 1 },
      { name: 'Adim', frets: [5, 'x', 'x', 5, 4, 5], fingers: [2, 0, 0, 3, 1, 4], baseFret: 3 },
      { name: 'Bdim', frets: ['x', 2, 3, 4, 3, 'x'], fingers: [0, 1, 2, 4, 3, 0], baseFret: 2 },
    ],
  },
  {
    id: 'apostila-1-5',
    label: 'Quinta aumentada (5+) sem pestana',
    description: 'Acordes com 5+ (quinta aumentada), sem pestana',
    chords: [
      { name: 'Caug', frets: ['x', 3, 2, 1, 1, 'x'], fingers: [0, 4, 3, 1, 2, 0], baseFret: 1 },
      { name: 'Daug', frets: ['x', 'x', 0, 3, 3, 2], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1 },
      { name: 'Eaug', frets: [0, 'x', 2, 1, 1, 'x'], fingers: [0, 0, 3, 1, 2, 0], baseFret: 1 },
      { name: 'Faug', frets: [1, 'x', 'x', 2, 2, 1], fingers: [1, 0, 0, 3, 4, 2], baseFret: 1 },
      { name: 'Gaug', frets: [3, 'x', 5, 4, 4, 'x'], fingers: [1, 0, 4, 2, 3, 0], baseFret: 2 },
      { name: 'Aaug', frets: ['x', 0, 'x', 2, 2, 1], fingers: [0, 0, 0, 2, 3, 1], baseFret: 1 },
      { name: 'Baug', frets: ['x', 2, 1, 0, 0, 'x'], fingers: [0, 3, 2, 0, 0, 0], baseFret: 1 },
    ],
  },
  {
    id: 'apostila-1-6',
    label: 'Com 4 (ou sus4) sem pestana',
    description: 'Acordes com 4 (ou sus4), sem pestana',
    chords: [
      { name: 'Csus4', frets: ['x', 3, 3, 0, 1, 3], fingers: [0, 2, 3, 0, 1, 4], baseFret: 1 },
      { name: 'Dsus4', frets: ['x', 'x', 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 3], baseFret: 1 },
      { name: 'Esus4', frets: [0, 2, 2, 2, 0, 0], fingers: [0, 1, 2, 3, 0, 0], baseFret: 1 },
      { name: 'Fsus4', frets: [1, 3, 3, 3, 'x', 'x'], fingers: [1, 2, 3, 4, 0, 0], baseFret: 1 },
      { name: 'Gsus4', frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], baseFret: 1 },
      { name: 'Asus4', frets: ['x', 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], baseFret: 1 },
      { name: 'Bsus4', frets: ['x', 2, 4, 4, 0, 0], fingers: [0, 1, 3, 4, 0, 0], baseFret: 2 },
    ],
  },
];
