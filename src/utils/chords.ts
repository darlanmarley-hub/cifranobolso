// Music theory & chord transposition engine for Cifra no Bolso

const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const NOTE_TO_INDEX: Record<string, number> = {
  C: 0,
  'B#': 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'E#': 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

// Keys that naturally use flats
const FLAT_KEYS = new Set([
  'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb',
  'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm',
]);

export const ALL_KEYS = [
  'C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
];

// Matches a valid chord symbol (e.g., C, Am7, E7M, F#m7(b5), G/B, Bb7M, Dsus4, E°, Eº, Cadd9, etc.)
const CHORD_REGEX =
  /^([A-G](?:#|b)?)(m|min|maj|M|dim|aug|sus|add|°|º|\+|Δ)?([0-9]{1,2})?(?:(?:sus|add|maj|min|dim|aug|M|m|b|#|\+|-|\/|\()[0-9a-zA-Z#b+°º\-()]*)*(\/[A-G](?:#|b)?)?$/;

// Non-chord decorative tokens allowed on chord lines
const CHORD_LINE_DECORATORS = new Set(['|', '||', '/', '-', '–', '—', '(', ')', '[', ']', '•', '.', 'x2', 'x3', 'x4', '2x', '3x', '4x', 'N.C.', 'NC']);

export function isValidChord(token: string): boolean {
  const cleaned = token.replace(/^[([{"']+|[)\]}"',.:;!?]+$/g, '');
  if (!cleaned) return false;
  // Exclude common Portuguese/English lowercase words if somehow passed, though note must be uppercase A-G
  if (!/^[A-G]/.test(cleaned)) return false;
  // Reject things like "A." or single "E" only if it's followed by punctuation? Handled above.
  // Make sure suffix isn't arbitrary English/Portuguese words like "Amado", "Casa", "Embaixo", "Do", "De"
  if (/^[A-G][a-z]{2,}$/.test(cleaned) && !/^(maj|min|dim|aug|sus|add)/.test(cleaned.slice(1))) {
    return false;
  }
  return CHORD_REGEX.test(cleaned);
}

/**
 * Determines whether a line of text is a chord line (chords positioned above lyrics).
 */
export function isChordLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // Section headers like [Intro], [Refrão], (Refrão) are not chord lines
  if (/^\[.*\]$/.test(trimmed)) return false;

  const tokens = trimmed.split(/\s+/);
  let chordCount = 0;

  for (const token of tokens) {
    if (CHORD_LINE_DECORATORS.has(token)) continue;
    // Also allow repetition markers like (2x) or |: :|
    if (/^(\|:|:\||\(\d+x\)|\[?\d+x\]?)$/i.test(token)) continue;

    if (isValidChord(token)) {
      chordCount++;
    } else {
      return false;
    }
  }

  // Avoid treating a single isolated "A" or "E" in a lyric stanza as a chord line
  // unless it has multiple spaces or other chords
  if (chordCount === 1 && tokens.length === 1 && (trimmed === 'A' || trimmed === 'E')) {
    return false;
  }

  return chordCount > 0;
}

export function shouldPreferFlats(key: string): boolean {
  return FLAT_KEYS.has(key);
}

export function transposeNote(note: string, semitones: number, preferFlats = false): string {
  const idx = NOTE_TO_INDEX[note];
  if (idx === undefined) return note;
  const newIdx = ((idx + semitones) % 12 + 12) % 12;
  return preferFlats ? FLAT_NOTES[newIdx] : SHARP_NOTES[newIdx];
}

export function transposeChord(chord: string, semitones: number, preferFlats = false): string {
  if (semitones === 0) return chord;

  // Handle slash chords like G/B or D/F#
  const slashParts = chord.split('/');
  const mainPart = slashParts[0];
  const bassPart = slashParts.length > 1 && /^[A-G](#|b)?$/.test(slashParts[slashParts.length - 1])
    ? slashParts[slashParts.length - 1]
    : null;

  const rootMatch = mainPart.match(/^([A-G](?:#|b)?)(.*)$/);
  if (!rootMatch) return chord;

  const [, root, quality] = rootMatch;
  const newRoot = transposeNote(root, semitones, preferFlats);

  if (bassPart) {
    const newBass = transposeNote(bassPart, semitones, preferFlats);
    const middleParts = slashParts.slice(0, -1).join('/').slice(root.length);
    return `${newRoot}${middleParts}/${newBass}`;
  }

  return `${newRoot}${quality}`;
}

export function transposeKey(key: string, semitones: number, preferFlats?: boolean): string {
  if (!key) return 'C';
  const match = key.match(/^([A-G](?:#|b)?)(m?)$/);
  if (!match) return key;
  const [, root, minor] = match;
  const useFlats = preferFlats ?? shouldPreferFlats(key);
  const newRoot = transposeNote(root, semitones, useFlats);
  return `${newRoot}${minor}`;
}

/**
 * Transposes a chord line while preserving column alignment as much as possible.
 */
export function transposeChordLine(line: string, semitones: number, preferFlats = false): string {
  if (semitones === 0) return line;

  // Replace each chord token while compensating length differences in trailing spaces
  let result = '';
  let i = 0;
  let deltaCarry = 0;

  while (i < line.length) {
    if (line[i] === ' ') {
      if (deltaCarry > 0) {
        // Skip a space to compensate for a longer transposed chord
        deltaCarry--;
        i++;
      } else {
        result += ' ';
        i++;
      }
      continue;
    }

    // Read non-space token
    let end = i;
    while (end < line.length && line[end] !== ' ') {
      end++;
    }
    const token = line.slice(i, end);

    if (isValidChord(token)) {
      const leadingMatch = token.match(/^([([{"']*)(.*?)([)\]}"',.:;!?]*)$/);
      if (leadingMatch) {
        const [, prefix, core, suffix] = leadingMatch;
        const transposed = `${prefix}${transposeChord(core, semitones, preferFlats)}${suffix}`;
        const diff = transposed.length - token.length;
        if (diff > 0) {
          deltaCarry += diff;
        } else if (diff < 0) {
          result += transposed + ' '.repeat(-diff);
          i = end;
          continue;
        }
        result += transposed;
      } else {
        result += token;
      }
    } else {
      result += token;
    }

    i = end;
  }

  return result;
}

export interface ParsedLine {
  type: 'section' | 'chords' | 'lyric' | 'empty';
  raw: string;
  tokens?: Array<{ text: string; isChord: boolean; chordName?: string }>;
}

export interface TabBlock {
  title?: string;
  lines: string[];
}

export function isTabLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // Matches guitar/bass tab lines like E|---0---2---| or e|-------| or 1|---3---| or |---...---|
  return /^(?:[A-Ga-g1-6][#b]?\s*)?\|[-0-9hHpPsSbBrRtTvVgGxX*/\\~^=().,|\s]+$/.test(trimmed) && trimmed.includes('-');
}

export function isInstructionLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;

  // Strumming/rhythm arrow lines (↓ ↑ ⬇ ⬆ etc.)
  if (/[↓↑⬇⬆↙↗↘↖]/.test(trimmed)) return true;

  // Bracketed rhythm/fingerpicking tags like [Dedilhado - Intro] or [Batida]
  if (/^\[(?:dedilhado|batida|ritmo|levada|afina[çc][ãa]o|legenda)[^\]]*\]$/i.test(trimmed)) {
    return true;
  }

  // Instructional lines about fingerpicking, strumming, tuning, tab legends
  if (
    /^(?:dedilhado|batida|ritmo|levada|afina[çc][ãa]o|legenda|obs\.?|observa[çc][ãa]o|nota|tablatura)\b/i.test(
      trimmed
    )
  ) {
    return true;
  }

  // Tab technique legend lines like "h = hammer-on", "p = pull-off", "/ = slide"
  if (/^(?:[hpbrs~\/\\x])\s*=\s*/i.test(trimmed)) {
    return true;
  }

  return false;
}

/**
 * Separates tablature blocks from the main chord+lyric sheet so tabs always
 * appear cleanly below the lyrics and chords.
 */
export function splitCifraAndTabs(content: string): {
  mainContent: string;
  tabBlocks: TabBlock[];
} {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const mainLines: string[] = [];
  const tabBlocks: TabBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    if (isTabLine(lines[i])) {
      // Collect contiguous tab block (including single blank lines or chord hints inside a multi-part tab)
      const tabLines: string[] = [];
      let title: string | undefined;

      // Check if previous line(s) in mainLines were a [Tab ...] header, Parte label, or chord hint
      while (mainLines.length > 0) {
        const prev = mainLines[mainLines.length - 1].trim();
        if (!prev) {
          mainLines.pop();
          continue;
        }
        if (/^\[(?:tab|tablatura)[^\]]*\]$/i.test(prev)) {
          title = prev.slice(1, -1);
          mainLines.pop();
          break;
        }
        if (/^parte\s+\d+\s+de\s+\d+/i.test(prev)) {
          tabLines.unshift(mainLines.pop()!);
          continue;
        }
        if (isChordLine(prev)) {
          // Check if there's a [Tab ...] or Parte label above this chord line (skipping blank lines)
          let hasTabHeaderAbove = false;
          for (let k = mainLines.length - 2; k >= 0; k--) {
            const kTrim = mainLines[k].trim();
            if (!kTrim) continue;
            if (/^\[(?:tab|tablatura)[^\]]*\]$/i.test(kTrim) || /^parte\s+\d+\s+de\s+\d+/i.test(kTrim)) {
              hasTabHeaderAbove = true;
            }
            break;
          }
          if (hasTabHeaderAbove) {
            tabLines.unshift(mainLines.pop()!);
            continue;
          }
        }
        break;
      }

      while (i < lines.length) {
        const curr = lines[i];
        const currTrim = curr.trim();
        if (isTabLine(curr)) {
          tabLines.push(curr);
          i++;
        } else if (
          currTrim === '' &&
          i + 1 < lines.length &&
          (isTabLine(lines[i + 1]) ||
            /^parte\s+\d+/i.test(lines[i + 1].trim()) ||
            (isChordLine(lines[i + 1]) &&
              i + 2 < lines.length &&
              isTabLine(lines[i + 2])) ||
            (lines[i + 1].trim() === '' &&
              i + 2 < lines.length &&
              (isTabLine(lines[i + 2]) || /^parte\s+\d+/i.test(lines[i + 2].trim()))))
        ) {
          tabLines.push('');
          i++;
        } else if (
          (/^parte\s+\d+\s+de\s+\d+/i.test(currTrim) || isChordLine(curr)) &&
          i + 1 < lines.length &&
          (isTabLine(lines[i + 1]) ||
            (lines[i + 1].trim() === '' && i + 2 < lines.length && isTabLine(lines[i + 2])) ||
            (isChordLine(lines[i + 1]) && i + 2 < lines.length && isTabLine(lines[i + 2])))
        ) {
          tabLines.push(curr);
          i++;
        } else {
          break;
        }
      }

      tabBlocks.push({ title, lines: tabLines });
      continue;
    }

    if (isInstructionLine(lines[i])) {
      i++;
      continue;
    }

    mainLines.push(lines[i]);
    i++;
  }

  // Collapse 3+ consecutive empty lines into at most 2
  const cleanedMain = mainLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { mainContent: cleanedMain, tabBlocks };
}

export function parseCifraContent(
  content: string,
  transposeSteps = 0,
  preferFlats = false
): ParsedLine[] {
  const rawLines = content
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n');
  const lines: string[] = [];

  // Split lines like "[Intro] E7M  Gº  G#m7" into "[Intro]" + "E7M  Gº  G#m7"
  for (const rawLine of rawLines) {
    const trimmedRight = rawLine.replace(/\s+$/, '');
    const inlineSection = trimmedRight.trim().match(/^\[([^\]]+)\]\s+(.+)$/);
    if (inlineSection && !isValidChord(inlineSection[1])) {
      lines.push(`[${inlineSection[1]}]`);
      lines.push(inlineSection[2]);
    } else {
      lines.push(trimmedRight);
    }
  }

  return lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return { type: 'empty', raw: '' };
    }

    if (/^\[.*\]$/.test(trimmed)) {
      return { type: 'section', raw: trimmed.slice(1, -1) };
    }

    if (isChordLine(line)) {
      const transposed = transposeChordLine(line, transposeSteps, preferFlats);
      // Tokenize preserving exact spaces for rendering clickable chords
      const parts = transposed.split(/(\s+)/);
      const tokens = parts.map((part) => {
        if (/^\s+$/.test(part) || !part) {
          return { text: part, isChord: false };
        }
        if (isValidChord(part)) {
          const cleanChord = part.replace(/^[([{"']+|[)\]}"',.:;!?]+$/g, '');
          return { text: part, isChord: true, chordName: cleanChord };
        }
        return { text: part, isChord: false };
      });
      return { type: 'chords', raw: transposed, tokens };
    }

    // Also support inline [Chord] notation on lyric lines if present
    if (/\[[A-G](#|b)?[^\]]*\]/.test(line)) {
      const parts = line.split(/(\[[A-G](?:#|b)?[^\]]*\])/g);
      const tokens = parts.map((part) => {
        if (part.startsWith('[') && part.endsWith(']')) {
          const inner = part.slice(1, -1);
          if (isValidChord(inner)) {
            const transposed = transposeChord(inner, transposeSteps, preferFlats);
            return { text: transposed, isChord: true, chordName: transposed };
          }
        }
        return { text: part, isChord: false };
      });
      return { type: 'lyric', raw: line, tokens };
    }

    return { type: 'lyric', raw: line };
  });
}

/**
 * Extracts all unique chord names from parsed or raw content (after transposition).
 */
export function extractUniqueChords(
  content: string,
  transposeSteps = 0,
  preferFlats = false
): string[] {
  const parsed = parseCifraContent(content, transposeSteps, preferFlats);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const line of parsed) {
    if (!line.tokens) continue;
    for (const token of line.tokens) {
      if (token.isChord && token.chordName && !seen.has(token.chordName)) {
        seen.add(token.chordName);
        result.push(token.chordName);
      }
    }
  }

  return result;
}

/**
 * Attempts to auto-detect the musical key from chord content.
 */
export function detectKeyFromContent(content: string): string {
  const chords = extractUniqueChords(content, 0, false);
  if (chords.length === 0) return 'C';

  // Often the first or last chord is the tonic
  const first = chords[0].match(/^([A-G](?:#|b)?m?)/);
  if (first) return first[1];
  return 'C';
}

/**
 * Parses an uploaded .txt / .cho / .pro / .chordpro / .md file into song fields.
 */
export function parseUploadedCifraFile(
  filename: string,
  rawText: string
): {
  title: string;
  artist: string;
  originalKey: string;
  capo: number;
  content: string;
} {
  const text = rawText.replace(/\r\n/g, '\n');

  // Check ChordPro metadata tags if present
  const titleTag = text.match(/\{(?:title|t)\s*:\s*([^}]+)\}/i)?.[1]?.trim();
  const artistTag = text.match(/\{(?:artist|a|subtitle|st)\s*:\s*([^}]+)\}/i)?.[1]?.trim();
  const keyTag = text.match(/\{(?:key|k)\s*:\s*([A-G](?:#|b)?m?)\}/i)?.[1]?.trim();
  const capoTag = text.match(/\{capo\s*:\s*(\d+)\}/i)?.[1];

  // Clean filename fallback (e.g. "Legião Urbana - Tempo Perdido.txt")
  const baseName = filename.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  let fileArtist = '';
  let fileTitle = baseName;
  if (baseName.includes(' - ')) {
    const parts = baseName.split(' - ');
    fileArtist = parts[0].trim();
    fileTitle = parts.slice(1).join(' - ').trim();
  }

  // Strip ChordPro metadata directive lines from body
  const cleanedContent = text
    .split('\n')
    .filter((line) => !/^\s*\{(?:title|t|artist|a|subtitle|st|key|k|capo)\s*:[^}]*\}\s*$/i.test(line))
    .join('\n')
    .trim();

  return {
    title: titleTag || fileTitle || 'Cifra Importada',
    artist: artistTag || fileArtist || '',
    originalKey: keyTag || detectKeyFromContent(cleanedContent),
    capo: capoTag ? Number(capoTag) || 0 : 0,
    content: cleanedContent,
  };
}
