import React from 'react';
import { getPianoChordKeys } from '../utils/pianoChords';

interface PianoChordSVGProps {
  chordName: string;
  isDark: boolean;
  size?: 'sm' | 'md' | 'lg';
}

// 14 white keys across 2 octaves (C D E F G A B x 2)
const WHITE_SEMITONES = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23];
// Black keys positioned between white keys: semitone -> whiteKeyLeftIndex
const BLACK_KEYS: Array<{ semitone: number; afterWhiteIdx: number }> = [
  { semitone: 1, afterWhiteIdx: 0 },
  { semitone: 3, afterWhiteIdx: 1 },
  { semitone: 6, afterWhiteIdx: 3 },
  { semitone: 8, afterWhiteIdx: 4 },
  { semitone: 10, afterWhiteIdx: 5 },
  { semitone: 13, afterWhiteIdx: 7 },
  { semitone: 15, afterWhiteIdx: 8 },
  { semitone: 18, afterWhiteIdx: 10 },
  { semitone: 20, afterWhiteIdx: 11 },
  { semitone: 22, afterWhiteIdx: 12 },
];

export const PianoChordSVG: React.FC<PianoChordSVGProps> = ({
  chordName,
  isDark,
  size = 'md',
}) => {
  const info = getPianoChordKeys(chordName);

  const dims =
    size === 'sm'
      ? { w: 146, h: 86 }
      : size === 'lg'
      ? { w: 280, h: 156 }
      : { w: 180, h: 104 };

  if (!info) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center ${
          isDark ? 'bg-zinc-900 border-white/10 text-zinc-400' : 'bg-slate-50 border-slate-200 text-slate-500'
        }`}
        style={{ width: dims.w, height: dims.h }}
      >
        <span className="font-bold font-mono-cifra text-sm text-purple-400">{chordName}</span>
        <span className="text-[10px] mt-1">Acorde não mapeado</span>
      </div>
    );
  }

  const pressedSet = new Set(info.keyIndices);
  const whiteW = 14;
  const whiteH = 54;
  const blackW = 9;
  const blackH = 33;
  const padX = 8;
  const topY = 24;
  const totalW = padX * 2 + WHITE_SEMITONES.length * whiteW;
  const totalH = topY + whiteH + 22;

  const textColor = isDark ? '#f4f4f5' : '#18181b';
  const subTextColor = isDark ? '#a1a1aa' : '#64748b';
  const activeColor = '#9333ea';
  const activeBlackColor = '#c084fc';

  return (
    <div className="inline-flex flex-col items-center">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        width={dims.w}
        height={dims.h}
        className="select-none"
        aria-label={`Acorde de teclado ${chordName}`}
      >
        {/* Chord Name */}
        <text
          x={totalW / 2}
          y={15}
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill={textColor}
          fontFamily="JetBrains Mono, monospace"
        >
          {info.name}
        </text>

        {/* White Keys */}
        {WHITE_SEMITONES.map((semi, idx) => {
          const x = padX + idx * whiteW;
          const isPressed = pressedSet.has(semi);
          return (
            <rect
              key={`w-${semi}`}
              x={x}
              y={topY}
              width={whiteW - 1}
              height={whiteH}
              rx={2.5}
              fill={isPressed ? activeColor : isDark ? '#f4f4f5' : '#ffffff'}
              stroke={isDark ? '#27272a' : '#cbd5e1'}
              strokeWidth="1"
            />
          );
        })}

        {/* Black Keys */}
        {BLACK_KEYS.map(({ semitone, afterWhiteIdx }) => {
          const x = padX + (afterWhiteIdx + 1) * whiteW - blackW / 2 - 0.5;
          const isPressed = pressedSet.has(semitone);
          return (
            <rect
              key={`b-${semitone}`}
              x={x}
              y={topY}
              width={blackW}
              height={blackH}
              rx={2}
              fill={isPressed ? activeBlackColor : '#18181b'}
              stroke={isDark ? '#09090b' : '#334155'}
              strokeWidth="0.8"
            />
          );
        })}

        {/* Notes List Underneath */}
        <text
          x={totalW / 2}
          y={totalH - 5}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill={subTextColor}
          fontFamily="JetBrains Mono, monospace"
        >
          {info.noteNames.join(' • ')}
        </text>
      </svg>
    </div>
  );
};
