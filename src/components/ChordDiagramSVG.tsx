import React from 'react';
import type { ChordVoicing } from '../types/cifra';
import { getChordVoicing } from '../utils/chordDiagrams';

interface ChordDiagramSVGProps {
  chordName: string;
  isDark: boolean;
  size?: 'sm' | 'md' | 'lg';
  voicingOverride?: ChordVoicing;
}

export const ChordDiagramSVG: React.FC<ChordDiagramSVGProps> = ({
  chordName,
  isDark,
  size = 'md',
  voicingOverride,
}) => {
  const voicing = voicingOverride ?? getChordVoicing(chordName);

  const dims =
    size === 'sm'
      ? { w: 86, h: 102 }
      : size === 'lg'
      ? { w: 160, h: 190 }
      : { w: 112, h: 132 };

  if (!voicing) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
        }`}
        style={{ width: dims.w, height: dims.h }}
      >
        <span className="font-bold font-mono-cifra text-sm text-blue-500">{chordName}</span>
        <span className="text-[10px] mt-1 leading-tight">Diagrama indisponível</span>
      </div>
    );
  }

  const numFrets = 5;
  const padLeft = 20;
  const padRight = 12;
  const padTop = 26;
  const padBottom = 10;
  const gridW = 100 - padLeft - padRight;
  const gridH = 120 - padTop - padBottom;
  const stringSpacing = gridW / 5;
  const fretSpacing = gridH / numFrets;

  const strokeColor = isDark ? '#3f3f46' : '#cbd5e1';
  const nutColor = isDark ? '#ffffff' : '#09090b';
  const dotColor = isDark ? '#a855f7' : '#9333ea';
  const textColor = isDark ? '#ffffff' : '#09090b';
  const mutedColor = isDark ? '#94a3b8' : '#64748b';

  return (
    <div className="inline-flex flex-col items-center">
      <svg
        viewBox="0 0 100 124"
        width={dims.w}
        height={dims.h}
        className="select-none"
        aria-label={`Diagrama do acorde ${chordName}`}
      >
        {/* Chord Name */}
        <text
          x="54"
          y="13"
          textAnchor="middle"
          fontSize="12"
          fontWeight="700"
          fill={textColor}
          fontFamily="JetBrains Mono, monospace"
        >
          {voicing.name}
        </text>

        {/* Base Fret Label if > 1 */}
        {voicing.baseFret > 1 && (
          <text
            x={padLeft - 6}
            y={padTop + fretSpacing * 0.72}
            textAnchor="end"
            fontSize="9"
            fontWeight="700"
            fill={mutedColor}
          >
            {voicing.baseFret}ª
          </text>
        )}

        {/* Nut (thick line at top if baseFret === 1) */}
        {voicing.baseFret === 1 && (
          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft + gridW}
            y2={padTop}
            stroke={nutColor}
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}

        {/* Horizontal Fret Lines */}
        {Array.from({ length: numFrets + 1 }).map((_, fIdx) => {
          const y = padTop + fIdx * fretSpacing;
          return (
            <line
              key={`f-${fIdx}`}
              x1={padLeft}
              y1={y}
              x2={padLeft + gridW}
              y2={y}
              stroke={strokeColor}
              strokeWidth="1"
            />
          );
        })}

        {/* Vertical String Lines */}
        {Array.from({ length: 6 }).map((_, sIdx) => {
          const x = padLeft + sIdx * stringSpacing;
          return (
            <line
              key={`s-${sIdx}`}
              x1={x}
              y1={padTop}
              x2={x}
              y2={padTop + gridH}
              stroke={strokeColor}
              strokeWidth={sIdx < 3 ? '1.3' : '1'}
            />
          );
        })}

        {/* Barres */}
        {voicing.barres?.map((barreFret) => {
          const relFret = barreFret - voicing.baseFret + 1;
          if (relFret < 1 || relFret > numFrets) return null;
          const y = padTop + (relFret - 0.5) * fretSpacing;
          // Find leftmost and rightmost string pressed at or above barreFret
          const firstIdx = voicing.frets.findIndex((f) => f !== 'x' && f >= barreFret);
          const lastIdx = 5 - [...voicing.frets].reverse().findIndex((f) => f !== 'x' && f >= barreFret);
          if (firstIdx < 0 || lastIdx <= firstIdx) return null;
          const x1 = padLeft + firstIdx * stringSpacing;
          const x2 = padLeft + lastIdx * stringSpacing;
          return (
            <line
              key={`barre-${barreFret}`}
              x1={x1}
              y1={y}
              x2={x2}
              y2={y}
              stroke={dotColor}
              strokeWidth="8.5"
              strokeLinecap="round"
              opacity="0.9"
            />
          );
        })}

        {/* Open / Muted / Finger Dots */}
        {voicing.frets.map((fret, sIdx) => {
          const x = padLeft + sIdx * stringSpacing;
          if (fret === 'x') {
            return (
              <text
                key={`m-${sIdx}`}
                x={x}
                y={padTop - 4}
                textAnchor="middle"
                fontSize="8"
                fontWeight="700"
                fill={mutedColor}
              >
                ×
              </text>
            );
          }
          if (fret === 0) {
            return (
              <circle
                key={`o-${sIdx}`}
                cx={x}
                cy={padTop - 7}
                r="2.6"
                fill="none"
                stroke={mutedColor}
                strokeWidth="1.2"
              />
            );
          }

          const relFret = fret - voicing.baseFret + 1;
          if (relFret < 1 || relFret > numFrets) return null;
          const y = padTop + (relFret - 0.5) * fretSpacing;
          const finger = voicing.fingers?.[sIdx];

          return (
            <g key={`d-${sIdx}`}>
              <circle cx={x} cy={y} r="4.8" fill={dotColor} />
              {finger ? (
                <text
                  x={x}
                  y={y + 2.5}
                  textAnchor="middle"
                  fontSize="6.5"
                  fontWeight="700"
                  fill="#ffffff"
                >
                  {finger}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
