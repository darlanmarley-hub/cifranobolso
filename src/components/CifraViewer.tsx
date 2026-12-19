import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  Minus,
  Plus,
  Columns2,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Guitar,
  X,
  RotateCcw,
  Edit3,
} from 'lucide-react';
import type { AppSettings, Setlist, Song } from '../types/cifra';
import {
  extractUniqueChords,
  parseCifraContent,
  shouldPreferFlats,
  splitCifraAndTabs,
  transposeKey,
} from '../utils/chords';
import { useWakeLock } from '../hooks/useWakeLock';
import { analyzeChordLineMeasures, estimateRhythmMetadata } from '../utils/rhythmEstimator';
import { ChordDiagramSVG } from './ChordDiagramSVG';
import { PianoChordSVG } from './PianoChordSVG';

interface CifraViewerProps {
  song: Song;
  settings: AppSettings;
  initialTab?: 'cifra' | 'partitura';
  activeSetlist?: Setlist | null;
  setlistSongs?: Song[];
  setlistIndex?: number;
  onBack: () => void;
  onEdit: () => void;
  onUpdateSong: (updated: Partial<Song>) => void;
  onUpdateSettings: (updated: Partial<AppSettings>) => void;
  onNavigateSetlist?: (newIndex: number) => void;
}

export const CifraViewer: React.FC<CifraViewerProps> = ({
  song,
  settings,
  activeSetlist,
  setlistSongs = [],
  setlistIndex = 0,
  onBack,
  onEdit,
  onUpdateSong,
  onUpdateSettings,
  onNavigateSetlist,
}) => {
  const [isScrolling, setIsScrolling] = useState(false);
  const [selectedChord, setSelectedChord] = useState<string | null>(null);
  const [hoveredChord, setHoveredChord] = useState<{
    name: string;
    x: number;
    y: number;
    placeBelow: boolean;
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showTabsExpanded, setShowTabsExpanded] = useState(false);
  const [showMeasures, setShowMeasures] = useState(true);

  const isDark = settings.theme === 'dark';
  const isKeyboard = settings.instrumentMode === 'keyboard';
  const scrollAccRef = useRef(0);

  const preferFlats =
    song.preferFlats ??
    shouldPreferFlats(transposeKey(song.originalKey, song.transposeSteps, false));

  const currentKey = transposeKey(song.originalKey, song.transposeSteps, preferFlats);
  const soundingKey =
    song.capo > 0 ? transposeKey(currentKey, song.capo, preferFlats) : currentKey;

  const { mainContent, tabBlocks } = useMemo(
    () => splitCifraAndTabs(song.content),
    [song.content]
  );

  const rhythmInfo = useMemo(() => {
    const estimated = estimateRhythmMetadata(
      mainContent,
      song.tags.join(' '),
      song.title,
      song.artist
    );
    return {
      timeSignature: song.timeSignature || estimated.timeSignature,
      bpm: song.bpm && song.bpm !== 90 ? song.bpm : estimated.bpm,
    };
  }, [mainContent, song.tags, song.title, song.artist, song.timeSignature, song.bpm]);

  const parsedLines = useMemo(() => {
    const all = parseCifraContent(mainContent, song.transposeSteps, preferFlats);
    const firstLyricIdx = all.findIndex((l) => l.type === 'lyric');
    if (firstLyricIdx <= 0) return all;
    const startIdx =
      all[firstLyricIdx - 1]?.type === 'chords' ? firstLyricIdx - 1 : firstLyricIdx;
    return all.slice(startIdx);
  }, [mainContent, song.transposeSteps, preferFlats]);

  const uniqueChords = useMemo(
    () => extractUniqueChords(mainContent, song.transposeSteps, preferFlats),
    [mainContent, song.transposeSteps, preferFlats]
  );

  const wakeLockActive = useWakeLock(settings.wakeLockEnabled);

  // Smooth Auto-Scroll using requestAnimationFrame
  useEffect(() => {
    if (!isScrolling) return;
    let frameId: number;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      // Speed 1..10 -> ~12px/s to ~120px/s
      const pxPerSec = 10 + settings.scrollSpeed * 11;
      scrollAccRef.current += pxPerSec * dt;

      if (scrollAccRef.current >= 1) {
        const wholePx = Math.floor(scrollAccRef.current);
        scrollAccRef.current -= wholePx;
        window.scrollBy(0, wholePx);
      }

      // Stop if reached bottom
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        setIsScrolling(false);
        return;
      }

      frameId = requestAnimationFrame(step);
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [isScrolling, settings.scrollSpeed]);

  // Spacebar toggles auto-scroll when not in an input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsScrolling((s) => !s);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Stop scroll on song change
  useEffect(() => {
    setIsScrolling(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen errors
    }
  };

  const handleChordHover = (chordName: string, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const clampedX = Math.max(96, Math.min(window.innerWidth - 96, rect.left + rect.width / 2));
    const placeBelow = rect.top < 200;
    setHoveredChord({
      name: chordName,
      x: clampedX,
      y: placeBelow ? rect.bottom + 8 : rect.top - 8,
      placeBelow,
    });
  };

  const handleTranspose = (delta: number) => {
    const next = ((song.transposeSteps + delta + 12) % 12);
    // Keep within -11..11 or 0..11 cleanly
    const normalized = next > 6 ? next - 12 : next;
    onUpdateSong({ transposeSteps: normalized });
  };

  const prevSong = activeSetlist && setlistIndex > 0 ? setlistSongs[setlistIndex - 1] : null;
  const nextSong =
    activeSetlist && setlistIndex < setlistSongs.length - 1 ? setlistSongs[setlistIndex + 1] : null;

  return (
    <div className="space-y-4 pb-24">
      {/* Top Action Bar */}
      <div className="no-print flex items-center justify-between gap-2 flex-wrap">
        <button
          onClick={onBack}
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm sm:text-base font-semibold transition cursor-pointer ${
            isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
          }`}
        >
          <ArrowLeft className="w-5 h-5" />
          {activeSetlist ? activeSetlist.name : 'Voltar'}
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            title="Editar cifra"
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition cursor-pointer ${
              isDark
                ? 'border-purple-500/30 bg-purple-500/15 text-purple-300 hover:bg-purple-500/25'
                : 'border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100'
            }`}
          >
            <Edit3 className="w-4.5 h-4.5" />
            <span>Editar Cifra</span>
          </button>

          <button
            onClick={toggleFullscreen}
            title="Tela cheia"
            className={`hidden sm:inline-flex p-2.5 rounded-xl transition cursor-pointer ${
              isDark ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Sticky Stage Toolbar */}
      <div
        className={`no-print sticky top-2 z-20 rounded-2xl border p-3.5 sm:p-4 backdrop-blur-xl shadow-md ${
          isDark
            ? 'bg-zinc-950/90 border-purple-500/25'
            : 'bg-white/95 border-slate-200/90'
        }`}
      >
        <div className="flex flex-col gap-3">
          {/* Row 1: Transpose + #/b + Capo */}
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-2">
              <div
                className={`inline-flex items-center rounded-xl border p-0.5 ${
                  isDark ? 'bg-zinc-900 border-white/10' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <button
                  onClick={() => handleTranspose(-1)}
                  title="Descer 1 semitom"
                  className="p-2.5 rounded-lg hover:bg-purple-500/20 hover:text-purple-400 transition cursor-pointer"
                >
                  <Minus className="w-4.5 h-4.5" />
                </button>
                <button
                  onClick={() => onUpdateSong({ transposeSteps: 0 })}
                  title="Clique para voltar ao tom original"
                  className="px-3 py-1.5 text-sm font-bold font-mono-cifra text-purple-400 cursor-pointer"
                >
                  Tom: {currentKey}
                </button>
                <button
                  onClick={() => handleTranspose(1)}
                  title="Subir 1 semitom"
                  className="p-2.5 rounded-lg hover:bg-purple-500/20 hover:text-purple-400 transition cursor-pointer"
                >
                  <Plus className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* # / b preference */}
              <button
                onClick={() => onUpdateSong({ preferFlats: !preferFlats })}
                title="Alternar sustenido (#) ou bemol (b)"
                className={`px-3.5 py-2.5 rounded-xl border text-sm font-bold font-mono-cifra transition cursor-pointer ${
                  isDark
                    ? 'border-white/10 bg-zinc-900 text-zinc-200 hover:border-purple-500'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-purple-500'
                }`}
              >
                {preferFlats ? 'b' : '#'}
              </button>
            </div>

            {/* Capo selector (guitar only) */}
            {!isKeyboard && (
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-semibold text-zinc-400">Capo:</span>
                <select
                  value={song.capo}
                  onChange={(e) => onUpdateSong({ capo: Number(e.target.value) })}
                  className={`px-3 py-2.5 rounded-xl border text-sm font-semibold outline-none cursor-pointer ${
                    isDark
                      ? 'bg-zinc-900 border-white/10 text-zinc-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <option value={0}>Sem</option>
                  {Array.from({ length: 11 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}ª casa
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Row 2: Auto-scroll + Display Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-white/10">
            {/* Auto-scroll */}
            <div
              className={`order-2 sm:order-1 inline-flex items-center rounded-xl border p-1 gap-1 ${
                isScrolling
                  ? 'border-purple-500 bg-purple-500/15'
                  : isDark
                  ? 'border-white/10 bg-zinc-900'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <button
                onClick={() => setIsScrolling((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
                  isScrolling
                    ? 'bg-purple-600 text-white'
                    : isDark
                    ? 'text-purple-400 hover:bg-purple-500/20'
                    : 'text-purple-600 hover:bg-purple-100'
                }`}
                title="Rolagem automática (Espaço)"
              >
                {isScrolling ? <Pause className="w-4.5 h-4.5" /> : <Play className="w-4.5 h-4.5" />}
                <span>{isScrolling ? 'Parar' : 'Rolar'}</span>
              </button>

              <div className="h-5 w-px bg-white/10 mx-0.5" />

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ scrollSpeed: Math.max(1, settings.scrollSpeed - 1) })
                }
                disabled={settings.scrollSpeed <= 1}
                title="Diminuir velocidade da rolagem"
                className={`p-2 rounded-lg transition cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                  isDark
                    ? 'text-zinc-200 hover:bg-purple-500/20 hover:text-purple-300'
                    : 'text-slate-700 hover:bg-purple-100 hover:text-purple-700'
                }`}
              >
                <Minus className="w-4.5 h-4.5" />
              </button>

              <span
                className={`text-sm font-mono-cifra min-w-7 text-center font-bold ${
                  isDark ? 'text-zinc-200' : 'text-slate-700'
                }`}
              >
                {settings.scrollSpeed}x
              </span>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ scrollSpeed: Math.min(10, settings.scrollSpeed + 1) })
                }
                disabled={settings.scrollSpeed >= 10}
                title="Aumentar velocidade da rolagem"
                className={`p-2 rounded-lg transition cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                  isDark
                    ? 'text-zinc-200 hover:bg-purple-500/20 hover:text-purple-300'
                    : 'text-slate-700 hover:bg-purple-100 hover:text-purple-700'
                }`}
              >
                <Plus className="w-4.5 h-4.5" />
              </button>

              <div className="h-5 w-px bg-white/10 mx-0.5" />

              <button
                type="button"
                onClick={() => {
                  setIsScrolling(false);
                  onUpdateSettings({ scrollSpeed: 3 });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                title="Resetar rolagem (parar, voltar ao topo e velocidade 3x)"
                className={`p-2 rounded-lg transition cursor-pointer ${
                  isDark
                    ? 'text-zinc-300 hover:text-purple-300 hover:bg-zinc-800'
                    : 'text-slate-600 hover:text-purple-600 hover:bg-slate-200/70'
                }`}
              >
                <RotateCcw className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Display Toggles */}
            <div className="order-1 sm:order-2 flex flex-wrap items-center gap-1.5">
              <button
                onClick={() =>
                  onUpdateSettings({ fontSize: Math.max(12, settings.fontSize - 1) })
                }
                title="Diminuir fonte"
                className={`px-3 py-2.5 rounded-xl border text-sm font-bold cursor-pointer transition ${
                  isDark
                    ? 'border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                }`}
              >
                A-
              </button>
              <button
                onClick={() =>
                  onUpdateSettings({ fontSize: Math.min(24, settings.fontSize + 1) })
                }
                title="Aumentar fonte"
                className={`px-3 py-2.5 rounded-xl border text-sm font-bold cursor-pointer transition ${
                  isDark
                    ? 'border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                }`}
              >
                A+
              </button>

              <button
                onClick={() =>
                  onUpdateSettings({ columns: settings.columns === 1 ? 2 : 1 })
                }
                title="Alternar 1 ou 2 colunas"
                className={`hidden md:inline-flex p-2.5 rounded-xl border cursor-pointer transition ${
                  settings.columns === 2
                    ? 'border-purple-500/40 bg-purple-500/20 text-purple-400'
                    : isDark
                    ? 'border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                }`}
              >
                <Columns2 className="w-5 h-5" />
              </button>

              <button
                onClick={() => onUpdateSettings({ showChords: !settings.showChords })}
                title={settings.showChords ? 'Ocultar acordes (só letra)' : 'Mostrar acordes'}
                className={`p-2.5 rounded-xl border cursor-pointer transition ${
                  !settings.showChords
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                    : isDark
                    ? 'border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                }`}
              >
                {settings.showChords ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
              </button>

              <button
                onClick={() =>
                  onUpdateSettings({ showChordDiagramsBar: !settings.showChordDiagramsBar })
                }
                title="Mostrar/ocultar barra de acordes"
                className={`p-2.5 rounded-xl border cursor-pointer transition ${
                  settings.showChordDiagramsBar
                    ? 'border-purple-500/40 bg-purple-500/20 text-purple-400'
                    : isDark
                    ? 'border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600'
                }`}
              >
                <Guitar className="w-5 h-5" />
              </button>

              <button
                onClick={() =>
                  onUpdateSettings({ theme: isDark ? 'light' : 'dark' })
                }
                title={isDark ? 'Modo Claro' : 'Modo Palco (Escuro)'}
                className={`p-2.5 rounded-xl border cursor-pointer transition ${
                  isDark
                    ? 'border-white/10 bg-zinc-900 hover:bg-zinc-800 text-amber-400'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                }`}
              >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Song Sheet */}
      <div
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest('button, a, input, select')) return;
          setIsScrolling((s) => !s);
        }}
        title={isScrolling ? 'Clique na tela para parar a rolagem' : 'Clique na tela para iniciar a rolagem'}
        className="print-container rounded-3xl border p-6 sm:p-8 cursor-pointer"
        style={{
          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.9)' : '#ffffff',
          borderColor: isDark ? '#1e293b' : '#e2e8f0',
        }}
      >
        {/* Song Header */}
        <div className="border-b pb-5 mb-6 border-slate-200/70 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{song.title}</h1>
              <p className={`text-base font-medium mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {song.artist}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {isKeyboard && (
                <span className="px-3 py-1 rounded-xl text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  🎹 Modo Teclado
                </span>
              )}
              <span
                className={`px-3 py-1 rounded-xl text-xs font-bold font-mono-cifra ${
                  isDark ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-700'
                }`}
              >
                Tom: {currentKey}
                {song.transposeSteps !== 0 && ` (Orig: ${song.originalKey})`}
              </span>
              <button
                type="button"
                onClick={() => setShowMeasures((v) => !v)}
                title="Mostrar/ocultar divisão estimada de compassos e tempos"
                className={`no-print px-3 py-1 rounded-xl text-xs font-bold font-mono-cifra border transition cursor-pointer ${
                  showMeasures
                    ? isDark
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                      : 'bg-purple-100 text-purple-700 border-purple-300'
                    : isDark
                    ? 'bg-zinc-900 text-zinc-400 border-white/10'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {showMeasures ? 'Compassos ✓' : 'Compassos'}
              </button>
              {!isKeyboard && song.capo > 0 && (
                <span
                  className={`px-3 py-1 rounded-xl text-xs font-semibold ${
                    isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  Capo {song.capo}ª (soa em {soundingKey})
                </span>
              )}
              {wakeLockActive && (
                <span className="no-print px-2.5 py-1 rounded-xl text-[11px] font-medium bg-emerald-500/15 text-emerald-500">
                  Tela Ativa
                </span>
              )}
            </div>
          </div>

          {song.transposeSteps !== 0 && (
            <button
              onClick={() => onUpdateSong({ transposeSteps: 0 })}
              className="no-print mt-2 inline-flex items-center gap-1 text-xs text-purple-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Restaurar tom original ({song.originalKey})
            </button>
          )}
        </div>

        {/* Chords Used Bar */}
        {settings.showChords && settings.showChordDiagramsBar && uniqueChords.length > 0 && (
          <div
            className={`mb-6 rounded-2xl border p-4 ${
              isDark ? 'bg-zinc-950/60 border-white/10' : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <p className="text-xs font-bold uppercase tracking-wider text-purple-400">
                Acordes desta música ({uniqueChords.length})
              </p>
              <span className="text-[11px] text-zinc-400">
                Toque em um acorde para ampliar o desenho
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {uniqueChords.map((chord) => (
                <button
                  key={chord}
                  onClick={() => setSelectedChord(chord)}
                  className={`shrink-0 rounded-xl p-1 transition cursor-pointer ${
                    isDark ? 'hover:bg-slate-800' : 'hover:bg-white hover:shadow-xs'
                  }`}
                >
                  {isKeyboard ? (
                    <PianoChordSVG chordName={chord} isDark={isDark} size="sm" />
                  ) : (
                    <ChordDiagramSVG chordName={chord} isDark={isDark} size="sm" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Cifra Body */}
        <div
          className={`font-mono-cifra overflow-x-auto pb-2 ${
            settings.columns === 2 ? 'md:columns-2 md:gap-10' : ''
          }`}
          style={{ fontSize: `${settings.fontSize}px` }}
        >
          {parsedLines.map((line, idx) => {
            const nextLine = parsedLines[idx + 1];
            const prevLine = parsedLines[idx - 1];

            if (line.type === 'empty') {
              // Avoid double spacing right after a section header
              if (prevLine?.type === 'section') return null;
              return <div key={idx} className="h-4" />;
            }

            if (line.type === 'section') {
              return null;
            }

            if (line.type === 'chords') {
              if (!settings.showChords) return null;
              const followedByLyric = nextLine?.type === 'lyric';
              const measureAnalysis = showMeasures
                ? analyzeChordLineMeasures(
                    line.raw,
                    followedByLyric ? nextLine.raw : undefined,
                    rhythmInfo.timeSignature
                  )
                : null;
              let chordCounter = 0;

              return (
                <div
                  key={idx}
                  className={`whitespace-pre font-bold leading-tight break-after-avoid ${
                    followedByLyric ? 'mb-0.5' : 'mb-2'
                  }`}
                >
                  {showMeasures && (
                    <span className="text-purple-500/75 mr-1 font-normal">|</span>
                  )}
                  {line.tokens?.map((tok, tIdx) => {
                    if (tok.isChord && tok.chordName) {
                      const cIdx = chordCounter++;
                      const beats = measureAnalysis?.chordBeats[cIdx];
                      const barAfter = measureAnalysis?.barAfterChord[cIdx];
                      return (
                        <React.Fragment key={tIdx}>
                          <button
                            type="button"
                            onClick={() => setSelectedChord(tok.chordName!)}
                            onMouseEnter={(e) => handleChordHover(tok.chordName!, e.currentTarget)}
                            onMouseLeave={() => setHoveredChord(null)}
                            title={
                              beats
                                ? `${tok.chordName} (~${beats} ${beats === 1 ? 'tempo' : 'tempos'})`
                                : tok.chordName
                            }
                            className={`hover:underline cursor-pointer rounded px-0.5 -mx-0.5 transition ${
                              isDark
                                ? 'text-purple-400 hover:bg-purple-500/15'
                                : 'text-purple-700 hover:bg-purple-50'
                            }`}
                          >
                            {tok.text}
                            {beats !== undefined && (
                              <sup className="text-[9px] font-sans font-semibold opacity-65 ml-0.5">
                                {beats}t
                              </sup>
                            )}
                          </button>
                          {showMeasures && barAfter && (
                            <span
                              className={`text-purple-500/75 font-normal ${
                                followedByLyric ? 'mx-1' : 'mx-1.5'
                              }`}
                            >
                              |
                            </span>
                          )}
                        </React.Fragment>
                      );
                    }
                    return <span key={tIdx}>{tok.text}</span>;
                  })}
                </div>
              );
            }

            // Lyric line
            const precededByChords = prevLine?.type === 'chords';

            if (line.tokens) {
              return (
                <div
                  key={idx}
                  className={`whitespace-pre-wrap leading-snug ${
                    precededByChords ? 'mb-3' : 'mb-1.5'
                  }`}
                >
                  {line.tokens.map((tok, tIdx) =>
                    tok.isChord && tok.chordName ? (
                      settings.showChords ? (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => setSelectedChord(tok.chordName!)}
                          className={`font-bold mx-0.5 px-1 rounded cursor-pointer ${
                            isDark
                              ? 'bg-purple-500/20 text-purple-300'
                              : 'bg-purple-50 text-purple-700'
                          }`}
                        >
                          {tok.text}
                        </button>
                      ) : null
                    ) : (
                      <span key={tIdx}>{tok.text}</span>
                    )
                  )}
                </div>
              );
            }

            return (
              <div
                key={idx}
                className={`whitespace-pre-wrap leading-snug ${
                  precededByChords ? 'mb-3' : 'mb-1.5'
                }`}
              >
                {line.raw}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tablatures Section (Separate card below the cifra so it never mixes with chords/lyrics) */}
      {!isKeyboard && tabBlocks.length > 0 && (
        <div
          className={`no-print rounded-3xl border p-5 sm:p-6 space-y-4 ${
            isDark ? 'bg-zinc-950/90 border-white/10' : 'bg-white border-slate-200 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-sm font-bold text-purple-400">
                Tablaturas ({tabBlocks.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Separadas abaixo da cifra para não atrapalhar a leitura
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTabsExpanded((v) => !v)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                isDark
                  ? 'border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200'
                  : 'border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700'
              }`}
            >
              {showTabsExpanded ? 'Ocultar Tablaturas' : 'Ver Tablaturas'}
            </button>
          </div>

          {showTabsExpanded &&
            tabBlocks.map((block, bIdx) => (
              <div
                key={bIdx}
                className={`rounded-2xl border p-4 overflow-x-auto ${
                  isDark
                    ? 'bg-zinc-900/70 border-white/10'
                    : 'bg-slate-50 border-slate-200/80'
                }`}
              >
                {block.title && (
                  <p className="text-xs font-bold uppercase tracking-wider text-purple-400 mb-2">
                    {block.title}
                  </p>
                )}
                <pre className="font-mono-cifra text-xs sm:text-sm leading-snug whitespace-pre">
                  {block.lines.join('\n')}
                </pre>
              </div>
            ))}
        </div>
      )}

      {/* Setlist Stage Navigation Footer */}
      {activeSetlist && onNavigateSetlist && (
        <div
          className={`no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-2xl rounded-2xl border p-2.5 shadow-xl backdrop-blur-md flex items-center justify-between gap-2 ${
            isDark
              ? 'bg-slate-900/95 border-slate-700'
              : 'bg-white/95 border-slate-200'
          }`}
        >
          <button
            disabled={!prevSong}
            onClick={() => onNavigateSetlist(setlistIndex - 1)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-30 hover:bg-blue-500/10 transition cursor-pointer min-w-0"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-[110px] sm:max-w-[160px]">
              {prevSong ? prevSong.title : 'Início'}
            </span>
          </button>

          <div className="text-center shrink-0">
            <p className="text-[11px] font-bold text-blue-500">
              {setlistIndex + 1} de {setlistSongs.length}
            </p>
            <p className="text-[10px] text-slate-400 truncate max-w-[120px]">{activeSetlist.name}</p>
          </div>

          <button
            disabled={!nextSong}
            onClick={() => onNavigateSetlist(setlistIndex + 1)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-30 hover:bg-blue-500/10 transition cursor-pointer min-w-0"
          >
            <span className="truncate max-w-[110px] sm:max-w-[160px]">
              {nextSong ? nextSong.title : 'Fim'}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      )}

      {/* Chord Diagram Popover Modal */}
      {selectedChord && (
        <div
          onClick={() => setSelectedChord(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative rounded-3xl border p-6 shadow-2xl flex flex-col items-center ${
              isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
            }`}
          >
            <button
              onClick={() => setSelectedChord(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {isKeyboard ? (
              <PianoChordSVG chordName={selectedChord} isDark={isDark} size="lg" />
            ) : (
              <ChordDiagramSVG chordName={selectedChord} isDark={isDark} size="lg" />
            )}
            <p className="text-xs text-slate-400 mt-2">Toque fora para fechar</p>
          </div>
        </div>
      )}

      {/* Hover Chord Diagram Popover */}
      {hoveredChord && !selectedChord && (
        <div
          style={{
            left: `${hoveredChord.x}px`,
            top: `${hoveredChord.y}px`,
            transform: hoveredChord.placeBelow
              ? 'translate(-50%, 0)'
              : 'translate(-50%, -100%)',
          }}
          className={`no-print fixed z-40 pointer-events-none rounded-2xl border p-2.5 shadow-2xl backdrop-blur-md ${
            isDark
              ? 'bg-zinc-950/95 border-purple-500/40'
              : 'bg-white/95 border-purple-200'
          }`}
        >
          {isKeyboard ? (
            <PianoChordSVG chordName={hoveredChord.name} isDark={isDark} size="md" />
          ) : (
            <ChordDiagramSVG chordName={hoveredChord.name} isDark={isDark} size="md" />
          )}
        </div>
      )}
    </div>
  );
};
