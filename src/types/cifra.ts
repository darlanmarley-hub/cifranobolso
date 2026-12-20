export interface Song {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  transposeSteps: number; // -11 to +11 semitones
  capo: number; // 0 to 11
  bpm: number; // e.g., 80-160
  timeSignature?: string; // e.g., "4/4", "3/4", "6/8"
  tags: string[];
  notes: string; // Personal performance notes (e.g., "Dedilhado no início, batida pop no refrão")
  content: string; // Chords + Lyrics text
  melody?: string; // Lead sheet melody notation for Sax/Flute (e.g. "[C] E4:4 G4:4 | [G] D4:2")
  isFavorite: boolean;
  isOffline?: boolean; // Explicitly saved for offline stage/practice access
  folderIds?: string[]; // Custom folders in Repertórios where the user placed this song
  preferFlats?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  isSystem?: boolean;
  createdAt: string;
}

export interface Setlist {
  id: string;
  name: string;
  description?: string;
  date?: string; // e.g., "Sábado - Barzinho"
  folderId?: string | null;
  songIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type InstrumentMode = 'guitar' | 'keyboard' | 'ukulele' | 'cavaquinho' | 'mandolin';

export interface AppSettings {
  theme: 'light' | 'dark';
  fontSize: number; // 12 to 24 (px)
  columns: 1 | 2;
  showChords: boolean;
  showChordDiagramsBar: boolean;
  showNotes: boolean;
  scrollSpeed: number; // 1 to 10
  wakeLockEnabled: boolean;
  instrumentMode?: InstrumentMode;
}

export interface ChordVoicing {
  name: string;
  frets: (number | 'x')[]; // 6 strings: E A D G B e (0 = open, 'x' = muted, >0 = fret)
  fingers?: (number | 0)[]; // 0 = none, 1-4 = index..pinky
  baseFret: number; // 1 for open position
  barres?: number[]; // fret numbers with barre
}

export interface UserProfile {
  name: string;
  email: string;
  avatarUrl: string;
  instrument: string;
}

export type ActiveView = 'library' | 'setlists' | 'dictionary' | 'player' | 'viewer' | 'editor' | 'profile';
