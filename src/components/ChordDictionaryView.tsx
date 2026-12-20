import React, { useMemo, useState } from 'react';
import { BookOpen, Guitar, Music2, Piano, Search, Volume2, X } from 'lucide-react';
import { APOSTILA_SECTIONS, SCALE_TABLE_ROWS } from '../data/apostilaChords';
import type { ChordVoicing, InstrumentMode } from '../types/cifra';
import { playChordSound } from '../utils/chordAudio';
import {
  type ChordCategoryId,
} from '../utils/chordDiagrams';
import {
  adaptCategoryTextForInstrument,
  INSTRUMENT_OPTIONS,
  isCategoryAvailableForInstrument,
} from '../utils/instrumentChords';
import { ChordDiagramSVG } from './ChordDiagramSVG';
import { PianoChordSVG } from './PianoChordSVG';

interface ChordDictionaryViewProps {
  isDark: boolean;
  instrumentMode?: InstrumentMode;
  onChangeInstrument?: (mode: InstrumentMode) => void;
  selectedCategory: ChordCategoryId;
}

const ROOT_FILTERS = [
  { label: 'Todos', match: () => true },
  { label: 'C', match: (c: string) => /^C(?![#b])/.test(c) },
  { label: 'C# / Db', match: (c: string) => /^(C#|Db)/.test(c) },
  { label: 'D', match: (c: string) => /^D(?![#b])/.test(c) },
  { label: 'Eb / D#', match: (c: string) => /^(Eb|D#)/.test(c) },
  { label: 'E', match: (c: string) => /^E(?![#b])/.test(c) },
  { label: 'F', match: (c: string) => /^F(?![#b])/.test(c) },
  { label: 'F# / Gb', match: (c: string) => /^(F#|Gb)/.test(c) },
  { label: 'G', match: (c: string) => /^G(?![#b])/.test(c) },
  { label: 'Ab / G#', match: (c: string) => /^(Ab|G#)/.test(c) },
  { label: 'A', match: (c: string) => /^A(?![#b])/.test(c) },
  { label: 'Bb / A#', match: (c: string) => /^(Bb|A#)/.test(c) },
  { label: 'B', match: (c: string) => /^B(?![#b])/.test(c) },
];

export const ChordDictionaryView: React.FC<ChordDictionaryViewProps> = ({
  isDark,
  instrumentMode: externalInstrumentMode = 'guitar',
  onChangeInstrument,
  selectedCategory,
}) => {
  const [query, setQuery] = useState('');
  const [selectedRoot, setSelectedRoot] = useState('Todos');
  const [localInstrument, setLocalInstrument] = useState<InstrumentMode>(externalInstrumentMode);
  const instrumentMode = onChangeInstrument ? externalInstrumentMode : localInstrument;
  const setInstrumentMode = (mode: InstrumentMode) => {
    setLocalInstrument(mode);
    onChangeInstrument?.(mode);
  };
  const isKeyboard = instrumentMode === 'keyboard';
  const activeInstrumentOption =
    INSTRUMENT_OPTIONS.find((opt) => opt.id === instrumentMode) ?? INSTRUMENT_OPTIONS[0];
  const [selectedChord, setSelectedChord] = useState<{
    name: string;
    voicing?: ChordVoicing;
  } | null>(null);

  const effectiveCategory = isCategoryAvailableForInstrument(selectedCategory, instrumentMode)
    ? selectedCategory
    : 'apostila-1-1';

  const isScaleTable = effectiveCategory === 'apostila-scales';

  const activeApostila = useMemo(
    () => APOSTILA_SECTIONS.find((s) => s.id === effectiveCategory) ?? APOSTILA_SECTIONS[0],
    [effectiveCategory]
  );

  const adaptedHeader = useMemo(
    () =>
      adaptCategoryTextForInstrument(
        effectiveCategory,
        activeApostila.label,
        activeApostila.description,
        instrumentMode
      ),
    [effectiveCategory, activeApostila, instrumentMode]
  );

  const filteredScaleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rootRule = ROOT_FILTERS.find((r) => r.label === selectedRoot);
    return SCALE_TABLE_ROWS.filter((row) => {
      if (rootRule && !rootRule.match(row.tonal)) return false;
      if (
        q &&
        !row.tonal.toLowerCase().includes(q) &&
        !row.notes.some((n) => n.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [query, selectedRoot]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rootRule = ROOT_FILTERS.find((r) => r.label === selectedRoot);

    const matched = activeApostila.chords
      .filter((voicing) => {
        if (rootRule && !rootRule.match(voicing.name)) return false;
        if (q && !voicing.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((voicing) => ({
        name: voicing.name,
        voicing: instrumentMode === 'guitar' ? voicing : undefined,
      }));

    if (instrumentMode === 'guitar') return matched;

    const seen = new Set<string>();
    return matched.filter((item) => {
      if (seen.has(item.name)) return false;
      seen.add(item.name);
      return true;
    });
  }, [activeApostila, instrumentMode, query, selectedRoot]);

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-600 flex items-center justify-center text-white shadow-md shadow-purple-500/25 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dicionário de Acordes</h1>
            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Consulte a armação dos acordes em{' '}
              <span className="font-semibold text-purple-400">
                {activeInstrumentOption.label}
              </span>{' '}
              ({activeInstrumentOption.tuning})
            </p>
          </div>
        </div>

        {/* Instrument Toggle */}
        <div
          className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl border self-start sm:self-auto ${
            isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
          }`}
        >
          {INSTRUMENT_OPTIONS.map((inst) => {
            const active = instrumentMode === inst.id;
            return (
              <button
                key={inst.id}
                type="button"
                onClick={() => setInstrumentMode(inst.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                    : isDark
                    ? 'text-zinc-300 hover:bg-zinc-800'
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                {inst.id === 'guitar' ? (
                  <Guitar className="w-3.5 h-3.5" />
                ) : inst.id === 'keyboard' ? (
                  <Piano className="w-3.5 h-3.5" />
                ) : (
                  <Music2 className="w-3.5 h-3.5" />
                )}
                {inst.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search + Root Filter Pills */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar acorde... Ex: C, Am7, F#m, G7, D/F#"
            className={`w-full pl-11 pr-4 py-3 rounded-2xl border text-sm outline-none transition ${
              isDark
                ? 'bg-zinc-950/90 border-white/10 text-white placeholder:text-zinc-500 focus:border-purple-500'
                : 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-purple-500 shadow-xs'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ROOT_FILTERS.map((rf) => {
            const active = selectedRoot === rf.label;
            return (
              <button
                key={rf.label}
                type="button"
                onClick={() => setSelectedRoot(rf.label)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                    : isDark
                    ? 'bg-zinc-900 border border-white/10 text-zinc-300 hover:bg-zinc-800'
                    : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 shadow-xs'
                }`}
              >
                {rf.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Apostila Subtitle */}
      {isScaleTable ? (
        <div className="space-y-3">
          <div
            className={`rounded-2xl border px-4 py-3 ${
              isDark
                ? 'bg-purple-500/10 border-purple-500/25 text-purple-200'
                : 'bg-purple-50 border-purple-200 text-purple-900'
            }`}
          >
            <p className="text-sm font-bold">Tabela de tonalidades e escalas</p>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-purple-300/80' : 'text-purple-700'}`}>
              Escalas maiores e relativas menores em todos os tons (graus 1 a 8)
            </p>
          </div>

          <div
            className={`rounded-2xl border overflow-x-auto ${
              isDark ? 'bg-zinc-950/90 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
            }`}
          >
            <table className="w-full text-center border-collapse text-xs sm:text-sm font-mono-cifra">
              <thead>
                <tr
                  className={`border-b ${
                    isDark
                      ? 'bg-purple-950/50 border-purple-500/30 text-purple-200'
                      : 'bg-purple-50 border-purple-200 text-purple-900'
                  }`}
                >
                  <th className="px-3 py-2.5 font-extrabold text-left sticky left-0 z-10 bg-inherit">
                    Tonal
                  </th>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((deg) => (
                    <th key={deg} className="px-2.5 py-2.5 font-bold min-w-[38px]">
                      {deg}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredScaleRows.map((row, rIdx) => {
                  const isMinor = row.tonal.endsWith('m');
                  return (
                    <tr
                      key={row.tonal}
                      className={`border-b last:border-b-0 ${
                        isDark
                          ? `border-white/10 ${rIdx % 2 === 0 ? 'bg-zinc-950' : 'bg-zinc-900/50'}`
                          : `border-zinc-200 ${rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}`
                      }`}
                    >
                      <td
                        className={`px-3 py-2 text-left font-extrabold sticky left-0 z-10 bg-inherit ${
                          isMinor
                            ? isDark
                              ? 'text-fuchsia-300'
                              : 'text-fuchsia-700'
                            : isDark
                            ? 'text-purple-300'
                            : 'text-purple-700'
                        }`}
                      >
                        {row.tonal}
                      </td>
                      {row.notes.map((note, nIdx) => (
                        <td
                          key={nIdx}
                          className={`px-2.5 py-2 font-semibold ${
                            isDark ? 'text-zinc-200' : 'text-zinc-800'
                          }`}
                        >
                          {note}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          <div
            className={`rounded-2xl border px-4 py-3 ${
              isDark
                ? 'bg-purple-500/10 border-purple-500/25 text-purple-200'
                : 'bg-purple-50 border-purple-200 text-purple-900'
            }`}
          >
            <p className="text-sm font-bold">{adaptedHeader.label}</p>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-purple-300/80' : 'text-purple-700'}`}>
              {adaptedHeader.description}
            </p>
          </div>

          {/* Chords Grid */}
          {filteredItems.length === 0 ? (
            <div
              className={`rounded-2xl border p-10 text-center ${
                isDark ? 'bg-zinc-950/70 border-white/10' : 'bg-white border-zinc-200'
              }`}
            >
              <p className="font-semibold text-base">Nenhum acorde encontrado</p>
              <p className={`text-sm mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                Tente outro nome de acorde, como G, Am, C7M ou Dm7.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {filteredItems.map((item, idx) => (
                <button
                  key={`${item.name}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedChord(item);
                    playChordSound(item.name, instrumentMode, item.voicing);
                  }}
                  className={`rounded-2xl border p-3 flex flex-col items-center justify-center transition hover:-translate-y-0.5 cursor-pointer ${
                    isDark
                      ? 'bg-zinc-950/80 border-white/10 hover:border-purple-500/60 hover:bg-zinc-900'
                      : 'bg-white border-zinc-200 hover:border-purple-400 shadow-xs hover:shadow-md'
                  }`}
                >
                  {isKeyboard ? (
                    <PianoChordSVG chordName={item.name} isDark={isDark} size="md" />
                  ) : (
                    <ChordDiagramSVG
                      chordName={item.name}
                      isDark={isDark}
                      size="md"
                      instrument={instrumentMode}
                      voicingOverride={item.voicing}
                    />
                  )}
                </button>
              ))}
            </div>
          )}

          {activeApostila.progressions && activeApostila.progressions.length > 0 && (
            <div
              className={`rounded-2xl border p-4 space-y-2.5 ${
                isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
              }`}
            >
              <div>
                <p className="text-sm font-bold text-purple-400">
                  Progressões sugeridas para treino
                </p>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                  Siga a ordem dos graus do campo harmônico para praticar as mudanças de acordes
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeApostila.progressions.map((prog) => (
                  <div
                    key={prog}
                    className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-mono-cifra font-semibold ${
                      isDark
                        ? 'bg-zinc-900 border-white/10 text-zinc-200'
                        : 'bg-purple-50/70 border-purple-200/70 text-purple-900'
                    }`}
                  >
                    {prog}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Enlarged Chord Modal */}
      {selectedChord && (
        <div
          onClick={() => setSelectedChord(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative rounded-3xl border p-6 shadow-2xl flex flex-col items-center ${
              isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
            }`}
          >
            <button
              type="button"
              onClick={() => setSelectedChord(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {isKeyboard ? (
              <PianoChordSVG chordName={selectedChord.name} isDark={isDark} size="lg" />
            ) : (
              <ChordDiagramSVG
                chordName={selectedChord.name}
                isDark={isDark}
                size="lg"
                instrument={instrumentMode}
                voicingOverride={selectedChord.voicing}
              />
            )}
            <button
              type="button"
              onClick={() =>
                playChordSound(
                  selectedChord.name,
                  instrumentMode,
                  selectedChord.voicing
                )
              }
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Ouvir Novamente
            </button>
            <p className="text-xs text-slate-400 mt-2">Toque fora para fechar</p>
          </div>
        </div>
      )}
    </div>
  );
};
