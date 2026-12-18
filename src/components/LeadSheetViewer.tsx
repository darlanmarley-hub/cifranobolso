import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Edit3, Save, Music, HelpCircle } from 'lucide-react';
import {
  getInstrumentOffset,
  getTrebleStaffStep,
  midiToFrequency,
  parseMelodyMeasures,
  generateLeadSheetFromCifra,
  type InstrumentType,
  type MelodyMeasure,
} from '../utils/melody';

interface LeadSheetViewerProps {
  melody: string;
  songContent?: string;
  bpm: number;
  transposeSteps: number;
  preferFlats: boolean;
  isDark: boolean;
  onSaveMelody: (newMelody: string) => void;
}

const SOLFEGE_MAP: Record<string, string> = {
  C: 'Dó',
  D: 'Ré',
  E: 'Mi',
  F: 'Fá',
  G: 'Sol',
  A: 'Lá',
  B: 'Si',
};

export const LeadSheetViewer: React.FC<LeadSheetViewerProps> = ({
  melody,
  songContent,
  bpm,
  transposeSteps,
  preferFlats,
  isDark,
  onSaveMelody,
}) => {
  const [instrument, setInstrument] = useState<InstrumentType>('C');
  const [showNoteNames, setShowNoteNames] = useState(true);
  const [useSolfege, setUseSolfege] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftMelody, setDraftMelody] = useState(melody);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeNoteGlobalIdx, setActiveNoteGlobalIdx] = useState<number | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const playbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftMelody(melody);
  }, [melody]);

  const instrumentOffset = getInstrumentOffset(instrument);
  const totalSemitones = transposeSteps + instrumentOffset;

  const measures = useMemo(
    () => parseMelodyMeasures(isEditing ? draftMelody : melody, totalSemitones, preferFlats),
    [melody, draftMelody, isEditing, totalSemitones, preferFlats]
  );

  // Concert-pitch measures for audio playback (without instrument transposition offset)
  const concertMeasures = useMemo(
    () => parseMelodyMeasures(isEditing ? draftMelody : melody, transposeSteps, preferFlats),
    [melody, draftMelody, isEditing, transposeSteps, preferFlats]
  );

  const stopPlayback = () => {
    if (playbackTimerRef.current !== null) {
      window.clearTimeout(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
    setIsPlaying(false);
    setActiveNoteGlobalIdx(null);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const playNoteTone = (midi: number, durationSec: number) => {
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const freq = midiToFrequency(midi);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Warm flute/sax-like blend
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      const attack = 0.03;
      const release = Math.min(0.08, durationSec * 0.25);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + attack);
      gain.gain.setValueAtTime(0.22, Math.max(ctx.currentTime + attack, ctx.currentTime + durationSec - release));
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + durationSec + 0.02);
    } catch {
      // Ignore Web Audio errors
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    const flatNotes = concertMeasures.flatMap((m) => m.notes);
    if (flatNotes.length === 0) return;

    setIsPlaying(true);
    const quarterMs = (60 / Math.max(40, Math.min(220, bpm || 90))) * 1000;

    let idx = 0;
    const stepNext = () => {
      if (idx >= flatNotes.length) {
        stopPlayback();
        return;
      }

      const note = flatNotes[idx];
      setActiveNoteGlobalIdx(idx);
      const durMs = (4 / note.duration) * quarterMs;

      if (!note.isRest && note.midi !== undefined) {
        playNoteTone(note.midi, (durMs / 1000) * 0.92);
      }

      idx++;
      playbackTimerRef.current = window.setTimeout(stepNext, durMs);
    };

    stepNext();
  };

  // Group measures into rows of 4 for clean Lead Sheet layout
  const rows: Array<{ measures: MelodyMeasure[]; startNoteIndex: number }> = [];
  let runningNoteIdx = 0;
  for (let i = 0; i < measures.length; i += 4) {
    const slice = measures.slice(i, i + 4);
    rows.push({ measures: slice, startNoteIndex: runningNoteIdx });
    runningNoteIdx += slice.reduce((acc, m) => acc + m.notes.length, 0);
  }

  const staffLineColor = isDark ? '#3f3f46' : '#cbd5e1';
  const noteColor = isDark ? '#f4f4f5' : '#18181b';
  const chordColor = isDark ? '#c084fc' : '#7e22ce';
  const activeColor = '#a855f7';

  return (
    <div className="space-y-5">
      {/* Instrument & Playback Controls */}
      <div
        className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'bg-zinc-950/70 border-white/10' : 'bg-purple-50/50 border-purple-200/70'
        }`}
      >
        {/* Instrument Selector */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-zinc-400 mr-1">Instrumento:</span>
          {(
            [
              { id: 'C', label: 'Flauta (Dó)' },
              { id: 'Bb', label: 'Sax Tenor (Si♭)' },
              { id: 'Eb', label: 'Sax Alto (Mi♭)' },
            ] as const
          ).map((inst) => (
            <button
              key={inst.id}
              type="button"
              onClick={() => setInstrument(inst.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                instrument === inst.id
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                  : isDark
                  ? 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border border-white/10'
                  : 'bg-white text-zinc-700 hover:bg-purple-50 border border-zinc-200'
              }`}
            >
              {inst.label}
            </button>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {measures.length > 0 && (
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                isPlaying
                  ? 'bg-rose-600 text-white'
                  : 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
              }`}
            >
              {isPlaying ? <Square className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-white" />}
              {isPlaying ? 'Parar' : 'Ouvir Melodia'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowNoteNames((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              showNoteNames
                ? isDark
                  ? 'border-purple-500/40 bg-purple-500/15 text-purple-300'
                  : 'border-purple-300 bg-purple-100 text-purple-800'
                : isDark
                ? 'border-white/10 text-zinc-400'
                : 'border-zinc-200 text-zinc-500'
            }`}
          >
            Nomes
          </button>

          {showNoteNames && (
            <button
              type="button"
              onClick={() => setUseSolfege((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                isDark
                  ? 'border-white/10 bg-zinc-900 text-zinc-300'
                  : 'border-zinc-200 bg-white text-zinc-700'
              }`}
            >
              {useSolfege ? 'Dó Ré Mi' : 'C D E'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (isEditing) {
                onSaveMelody(draftMelody);
                setIsEditing(false);
              } else {
                setIsEditing(true);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              isEditing
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : isDark
                ? 'border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            {isEditing ? <Save className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            {isEditing ? 'Salvar Partitura' : 'Editar Notas'}
          </button>
        </div>
      </div>

      {/* Inline Melody Editor */}
      {isEditing && (
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            isDark ? 'bg-zinc-950 border-purple-500/30' : 'bg-purple-50/40 border-purple-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold flex items-center gap-1.5 text-purple-400">
              <HelpCircle className="w-3.5 h-3.5" />
              Notação rápida: <code className="font-mono-cifra">[Acorde] NotaOitava:Duração |</code>
            </span>
            <span className="text-[11px] text-zinc-400">
              Durações: 1=Semibreve, 2=Mínima, 4=Semínima, 8=Colcheia, R:4=Pausa
            </span>
          </div>
          <textarea
            rows={4}
            value={draftMelody}
            onChange={(e) => setDraftMelody(e.target.value)}
            placeholder="[C] E4:4 G4:4 A4:4 G4:4 | [Am] E4:2 C4:2 | [F] F4:4 A4:4 C5:4 A4:4 | [G] G4:1"
            className={`w-full p-3 rounded-xl border font-mono-cifra text-xs sm:text-sm outline-none ${
              isDark
                ? 'bg-zinc-900 border-white/10 text-zinc-100 focus:border-purple-500'
                : 'bg-white border-zinc-200 text-zinc-900 focus:border-purple-500'
            }`}
          />
        </div>
      )}

      {/* SVG Lead Sheet Staff */}
      {measures.length === 0 ? (
        <div
          className={`rounded-2xl border p-10 text-center ${
            isDark ? 'bg-zinc-950/60 border-white/10' : 'bg-zinc-50 border-zinc-200'
          }`}
        >
          <Music className="w-10 h-10 mx-auto mb-3 text-purple-400/60" />
          <p className="font-bold text-base">Esta música ainda não tem melodia cadastrada</p>
          <p className="text-sm text-zinc-400 mt-1 max-w-md mx-auto">
            Clique em <strong>Editar Notas</strong> acima para escrever a melodia, ou gere uma partitura base com os acordes da cifra.
          </p>
          {songContent && (
            <button
              type="button"
              onClick={() => {
                const generated = generateLeadSheetFromCifra(songContent);
                if (generated) {
                  setDraftMelody(generated);
                  onSaveMelody(generated);
                }
              }}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Music className="w-3.5 h-3.5" />
              Gerar Partitura dos Acordes
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6 overflow-x-auto pb-2">
          {rows.map((row, rowIdx) => {
            const clefWidth = 54;
            const measureWidth = 185;
            const totalW = clefWidth + row.measures.length * measureWidth + 16;
            const staffTop = 44; // Space above for chord names
            const lineGap = 10; // 5 lines -> height 40
            const totalH = 132;

            let rowNoteCounter = row.startNoteIndex;

            return (
              <svg
                key={rowIdx}
                viewBox={`0 0 ${totalW} ${totalH}`}
                className="w-full min-w-[540px] select-none"
                role="img"
                aria-label={`Pauta musical linha ${rowIdx + 1}`}
              >
                {/* 5 Staff Lines */}
                {[0, 1, 2, 3, 4].map((lIdx) => {
                  const y = staffTop + lIdx * lineGap;
                  return (
                    <line
                      key={lIdx}
                      x1={8}
                      y1={y}
                      x2={totalW - 8}
                      y2={y}
                      stroke={staffLineColor}
                      strokeWidth="1.2"
                    />
                  );
                })}

                {/* Treble Clef Symbol */}
                <text
                  x={14}
                  y={staffTop + 37}
                  fontSize="46"
                  fill={noteColor}
                  fontFamily="serif"
                >
                  𝄞
                </text>

                {/* Measures */}
                {row.measures.map((measure, mIdx) => {
                  const mX = clefWidth + mIdx * measureWidth;
                  const noteSlotW = measureWidth / Math.max(1, measure.notes.length);

                  return (
                    <g key={mIdx}>
                      {/* Measure barline at end */}
                      <line
                        x1={mX + measureWidth}
                        y1={staffTop}
                        x2={mX + measureWidth}
                        y2={staffTop + 4 * lineGap}
                        stroke={staffLineColor}
                        strokeWidth={
                          rowIdx === rows.length - 1 && mIdx === row.measures.length - 1
                            ? '2.5'
                            : '1.2'
                        }
                      />

                      {/* Notes in Measure */}
                      {measure.notes.map((note, nIdx) => {
                        const currentGlobalIdx = rowNoteCounter++;
                        const isActive = activeNoteGlobalIdx === currentGlobalIdx;
                        const cx = mX + noteSlotW * (nIdx + 0.5);
                        const fill = isActive ? activeColor : noteColor;

                        // Chord symbol above staff
                        const chordEl = note.chord ? (
                          <text
                            x={cx}
                            y={22}
                            textAnchor="middle"
                            fontSize="13"
                            fontWeight="700"
                            fill={chordColor}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {note.chord}
                          </text>
                        ) : null;

                        if (note.isRest || !note.letter || note.octave === undefined) {
                          return (
                            <g key={nIdx}>
                              {chordEl}
                              <text
                                x={cx}
                                y={staffTop + 26}
                                textAnchor="middle"
                                fontSize="18"
                                fill={fill}
                              >
                                𝄽
                              </text>
                            </g>
                          );
                        }

                        // Calculate Y from E4 (step 0 -> staffTop + 40)
                        const step = getTrebleStaffStep(note.letter, note.octave);
                        const cy = staffTop + 4 * lineGap - step * (lineGap / 2);

                        // Ledger lines below E4 (step <= -2) and above F5 (step >= 10)
                        const ledgerYs: number[] = [];
                        for (let s = -2; s >= step; s -= 2) {
                          ledgerYs.push(staffTop + 4 * lineGap - s * (lineGap / 2));
                        }
                        for (let s = 10; s <= step; s += 2) {
                          ledgerYs.push(staffTop + 4 * lineGap - s * (lineGap / 2));
                        }

                        const isHollow = note.duration === 1 || note.duration === 2;
                        const hasStem = note.duration !== 1;
                        const stemUp = step < 4; // Below B4 -> stem up
                        const noteLabel = useSolfege
                          ? `${SOLFEGE_MAP[note.letter] || note.letter}${note.accidental || ''}`
                          : `${note.letter}${note.accidental || ''}`;

                        return (
                          <g key={nIdx}>
                            {chordEl}

                            {/* Ledger lines */}
                            {ledgerYs.map((ly, lIdx) => (
                              <line
                                key={lIdx}
                                x1={cx - 10}
                                y1={ly}
                                x2={cx + 10}
                                y2={ly}
                                stroke={staffLineColor}
                                strokeWidth="1.2"
                              />
                            ))}

                            {/* Accidental (# / b) */}
                            {note.accidental && (
                              <text
                                x={cx - 11}
                                y={cy + 4}
                                fontSize="13"
                                fontWeight="700"
                                fill={fill}
                              >
                                {note.accidental === '#' ? '♯' : '♭'}
                              </text>
                            )}

                            {/* Notehead */}
                            <ellipse
                              cx={cx}
                              cy={cy}
                              rx={5.5}
                              ry={4}
                              transform={`rotate(-18 ${cx} ${cy})`}
                              fill={isHollow ? 'none' : fill}
                              stroke={fill}
                              strokeWidth="1.8"
                            />

                            {/* Stem */}
                            {hasStem && (
                              <line
                                x1={stemUp ? cx + 5 : cx - 5}
                                y1={cy}
                                x2={stemUp ? cx + 5 : cx - 5}
                                y2={stemUp ? cy - 26 : cy + 26}
                                stroke={fill}
                                strokeWidth="1.6"
                              />
                            )}

                            {/* Eighth-note flag */}
                            {note.duration === 8 && (
                              <path
                                d={
                                  stemUp
                                    ? `M ${cx + 5} ${cy - 26} Q ${cx + 13} ${cy - 18} ${cx + 11} ${cy - 10}`
                                    : `M ${cx - 5} ${cy + 26} Q ${cx + 3} ${cy + 18} ${cx + 1} ${cy + 10}`
                                }
                                fill="none"
                                stroke={fill}
                                strokeWidth="1.8"
                                strokeLinecap="round"
                              />
                            )}

                            {/* Optional note name below staff */}
                            {showNoteNames && (
                              <text
                                x={cx}
                                y={totalH - 12}
                                textAnchor="middle"
                                fontSize="10.5"
                                fontWeight="600"
                                fill={isActive ? activeColor : isDark ? '#a1a1aa' : '#64748b'}
                              >
                                {noteLabel}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
            );
          })}
        </div>
      )}
    </div>
  );
};
