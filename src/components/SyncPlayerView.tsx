import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Edit3,
  FileAudio,
  Loader2,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  PlayCircle,
} from 'lucide-react';
import type { InstrumentMode, Song } from '../types/cifra';
import { analyzeAudioTimeline, type SyncChordEvent } from '../utils/audioAnalyzer';
import { playChordSound } from '../utils/chordAudio';
import { isChordLine, isValidChord, transposeChord } from '../utils/chords';
import { ChordDiagramSVG } from './ChordDiagramSVG';
import { PianoChordSVG } from './PianoChordSVG';

interface SyncPlayerViewProps {
  isDark: boolean;
  instrumentMode: InstrumentMode;
  songs: Song[];
  onSaveAsSong: (payload: {
    title: string;
    artist: string;
    originalKey: string;
    bpm: number;
    content: string;
  }) => void;
}

interface CifraSearchCandidate {
  id: string;
  title: string;
  artist: string;
  url: string;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (e: { target: YTPlayer }) => void;
            onStateChange?: (e: { data: number; target: YTPlayer }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState?: {
        PLAYING: number;
        PAUSED: number;
        ENDED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
}

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /YOUTUBE\/([a-zA-Z0-9_-]{11})/i,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function extractOrderedChords(content: string): string[] {
  const ordered: string[] = [];
  for (const line of content.split(/\r?\n/)) {
    if (!isChordLine(line)) continue;
    const tokens = line.trim().split(/\s+/);
    for (const t of tokens) {
      if (isValidChord(t)) ordered.push(t);
    }
  }
  return ordered;
}

function buildEventsFromChords(chords: string[], totalDurationSec: number): SyncChordEvent[] {
  const list = chords.length > 0 ? chords : ['C', 'G', 'Am', 'F'];
  const dur = Math.max(30, totalDurationSec || 180);
  const step = Math.max(2, Number((dur / list.length).toFixed(2)));
  return list.map((chord, idx) => ({
    id: `yt-ev-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    timeSec: Number((idx * step).toFixed(2)),
    durationSec: step,
    chord,
  }));
}

export const SyncPlayerView: React.FC<SyncPlayerViewProps> = ({
  isDark,
  instrumentMode,
  songs,
  onSaveAsSong,
}) => {
  // Setup state
  const [sourceTab, setSourceTab] = useState<'youtube' | 'audio'>('youtube');
  const [youtubeInput, setYoutubeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CifraSearchCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedCifraUrl, setSelectedCifraUrl] = useState<string | null>(null);
  const [selectedLibrarySongId, setSelectedLibrarySongId] = useState<string>('');
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active session state
  const [session, setSession] = useState<{
    mode: 'youtube' | 'audio';
    title: string;
    artist: string;
    originalKey: string;
    bpm: number;
    durationSec: number;
    youtubeId?: string;
    audioUrl?: string;
  } | null>(null);

  const [events, setEvents] = useState<SyncChordEvent[]>([]);
  const [transposeSteps, setTransposeSteps] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingChordText, setEditingChordText] = useState('');
  const [liveMarkChord, setLiveMarkChord] = useState('C');
  const [savedNotice, setSavedNotice] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeBlockRef = useRef<HTMLDivElement | null>(null);

  const isKeyboard = instrumentMode === 'keyboard';

  // Cleanup object URL on unmount or session change
  useEffect(() => {
    return () => {
      if (session?.audioUrl) {
        URL.revokeObjectURL(session.audioUrl);
      }
    };
  }, [session?.audioUrl]);

  // Initialize YouTube IFrame Player when a YouTube session starts
  useEffect(() => {
    if (!session || session.mode !== 'youtube' || !session.youtubeId) return;
    let cancelled = false;

    const initPlayer = () => {
      if (cancelled || !ytContainerRef.current || !window.YT?.Player) return;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }

      ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
        videoId: session.youtubeId!,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: (e) => {
            if (cancelled) return;
            const dur = e.target.getDuration();
            if (dur && dur > 0) {
              setSession((prev) => (prev ? { ...prev, durationSec: Math.round(dur) } : prev));
            }
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const playingState = window.YT?.PlayerState?.PLAYING ?? 1;
            setIsPlaying(e.data === playingState);
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        initPlayer();
      };
    }

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [session?.mode, session?.youtubeId]);

  // Poll YouTube currentTime while playing
  useEffect(() => {
    if (!session || session.mode !== 'youtube') return;
    const timer = window.setInterval(() => {
      const player = ytPlayerRef.current;
      if (player && typeof player.getCurrentTime === 'function') {
        const t = player.getCurrentTime();
        if (typeof t === 'number' && !Number.isNaN(t)) {
          setCurrentTime(t);
        }
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [session]);

  // Active chord index based on currentTime
  const activeIndex = useMemo(() => {
    if (events.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < events.length; i++) {
      if (events[i].timeSec <= currentTime + 0.08) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [events, currentTime]);

  // Auto-scroll active chord block into view
  useEffect(() => {
    if (activeBlockRef.current) {
      activeBlockRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeIndex]);

  const currentEvent = activeIndex >= 0 ? events[activeIndex] : null;
  const nextEvent =
    activeIndex >= 0 && activeIndex + 1 < events.length ? events[activeIndex + 1] : null;

  const displayChord = (raw: string) =>
    transposeSteps === 0 ? raw : transposeChord(raw, transposeSteps, false);

  const handleAudioFile = async (file: File) => {
    setErrorMsg(null);
    setAnalyzing(true);
    try {
      const result = await analyzeAudioTimeline(file);
      const audioUrl = URL.createObjectURL(file);
      setSession({
        mode: 'audio',
        title: result.title,
        artist: result.artist,
        originalKey: result.originalKey,
        bpm: result.bpm,
        durationSec: result.durationSec,
        audioUrl,
      });
      setEvents(result.events);
      setTransposeSteps(0);
      setCurrentTime(0);
      setIsPlaying(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao analisar o áudio.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSearchCifraForYoutube = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/cifra/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setSearchResults(Array.isArray(data.results) ? data.results.slice(0, 6) : []);
    } catch {
      setErrorMsg('Não foi possível buscar cifras online agora.');
    } finally {
      setSearching(false);
    }
  };

  const handleStartYouTubeSession = async () => {
    setErrorMsg(null);
    const ytId = extractYouTubeId(youtubeInput);
    if (!ytId) {
      setErrorMsg('Cole um link válido do YouTube (ex: youtube.com/watch?v=... ou youtu.be/...).');
      return;
    }

    setAnalyzing(true);
    try {
      let title = searchQuery.trim() || 'Sessão YouTube';
      let artist = 'YouTube';
      let originalKey = 'C';
      let bpm = 110;
      let chords: string[] = [];

      if (selectedLibrarySongId) {
        const song = songs.find((s) => s.id === selectedLibrarySongId);
        if (song) {
          title = song.title;
          artist = song.artist;
          originalKey = song.originalKey;
          bpm = song.bpm || 110;
          chords = extractOrderedChords(song.content);
        }
      } else if (selectedCifraUrl) {
        const res = await fetch(`/api/cifra/import?url=${encodeURIComponent(selectedCifraUrl)}`);
        if (res.ok) {
          const data = await res.json();
          title = data.title || title;
          artist = data.artist || artist;
          originalKey = data.originalKey || originalKey;
          chords = extractOrderedChords(data.content || '');
        }
      }

      const initialEvents = buildEventsFromChords(chords, 180);
      setSession({
        mode: 'youtube',
        title,
        artist,
        originalKey: chords[0] || originalKey,
        bpm,
        durationSec: 180,
        youtubeId: ytId,
      });
      setEvents(initialEvents);
      setTransposeSteps(0);
      setCurrentTime(0);
      setIsPlaying(false);
    } catch {
      setErrorMsg('Não foi possível iniciar a sessão do YouTube.');
    } finally {
      setAnalyzing(false);
    }
  };

  const togglePlayPause = () => {
    if (!session) return;
    if (session.mode === 'audio' && audioRef.current) {
      if (audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    } else if (session.mode === 'youtube' && ytPlayerRef.current) {
      if (isPlaying) {
        ytPlayerRef.current.pauseVideo();
      } else {
        ytPlayerRef.current.playVideo();
      }
    }
  };

  const seekTo = (sec: number) => {
    const clamped = Math.max(0, sec);
    setCurrentTime(clamped);
    if (session?.mode === 'audio' && audioRef.current) {
      audioRef.current.currentTime = clamped;
    } else if (session?.mode === 'youtube' && ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    }
  };

  const changeRate = (rate: number) => {
    setPlaybackRate(rate);
    if (session?.mode === 'audio' && audioRef.current) {
      audioRef.current.playbackRate = rate;
    } else if (session?.mode === 'youtube' && ytPlayerRef.current) {
      ytPlayerRef.current.setPlaybackRate(rate);
    }
  };

  const handleMarkLiveChord = () => {
    const chord = liveMarkChord.trim() || 'C';
    const t = Number(currentTime.toFixed(2));
    const newEv: SyncChordEvent = {
      id: `mark-${Date.now()}`,
      timeSec: t,
      durationSec: 4,
      chord,
    };
    setEvents((prev) => [...prev, newEv].sort((a, b) => a.timeSec - b.timeSec));
    playChordSound(displayChord(chord), instrumentMode);
  };

  const handleSaveSessionToLibrary = () => {
    if (!session || events.length === 0) return;
    const lines: string[] = [`[Timeline Sincronizada — ${session.bpm} BPM]`, ''];
    for (let i = 0; i < events.length; i += 4) {
      lines.push(
        events
          .slice(i, i + 4)
          .map((ev) => displayChord(ev.chord).padEnd(6, ' '))
          .join('  ')
          .trimEnd()
      );
    }
    onSaveAsSong({
      title: session.title,
      artist: session.artist,
      originalKey: displayChord(session.originalKey),
      bpm: session.bpm,
      content: lines.join('\n'),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  // Setup / Landing view
  if (!session) {
    return (
      <div className="space-y-6 pb-20">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-600 flex items-center justify-center text-white shadow-md shadow-purple-500/25 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Player Sincronizado</h1>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Suba um áudio (MP3/WAV) ou abra um vídeo do YouTube com acordes sincronizados
              </p>
            </div>
          </div>
        </div>

        {/* Source Tabs */}
        <div
          className={`inline-flex items-center gap-1 p-1 rounded-2xl border ${
            isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
          }`}
        >
          <button
            type="button"
            onClick={() => setSourceTab('youtube')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              sourceTab === 'youtube'
                ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                : isDark
                ? 'text-zinc-300 hover:bg-zinc-800'
                : 'text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <PlayCircle className="w-4 h-4" />
            Vídeo do YouTube
          </button>
          <button
            type="button"
            onClick={() => setSourceTab('audio')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              sourceTab === 'audio'
                ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                : isDark
                ? 'text-zinc-300 hover:bg-zinc-800'
                : 'text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <FileAudio className="w-4 h-4" />
            Arquivo de Áudio (Automático)
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
            {errorMsg}
          </div>
        )}

        {sourceTab === 'audio' ? (
          <div
            className={`rounded-3xl border-2 border-dashed p-8 text-center space-y-4 transition ${
              isDark
                ? 'bg-zinc-950/80 border-purple-500/30 hover:border-purple-500/60'
                : 'bg-white border-purple-200 hover:border-purple-400 shadow-xs'
            }`}
          >
            <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-600/15 text-purple-400 flex items-center justify-center">
              {analyzing ? <Loader2 className="w-7 h-7 animate-spin" /> : <Upload className="w-7 h-7" />}
            </div>
            <div>
              <h2 className="text-lg font-bold">Suba sua música para análise automática</h2>
              <p className={`text-sm mt-1 max-w-md mx-auto ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                Aceita MP3, WAV, M4A ou OGG. O app analisa BPM e acordes diretamente no seu aparelho e abre o player sincronizado.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAudioFile(file);
              }}
            />
            <button
              type="button"
              disabled={analyzing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-sm font-bold shadow-lg shadow-purple-500/25 transition cursor-pointer disabled:opacity-60"
            >
              {analyzing ? 'Analisando acordes...' : 'Selecionar Áudio'}
            </button>
          </div>
        ) : (
          <div
            className={`rounded-3xl border p-6 space-y-5 ${
              isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
            }`}
          >
            {/* Step 1: YouTube URL */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-purple-400">
                1. Link ou ID do Vídeo no YouTube
              </label>
              <input
                type="text"
                value={youtubeInput}
                onChange={(e) => setYoutubeInput(e.target.value)}
                placeholder="Ex: https://www.youtube.com/watch?v=J9tFA0C_zkI"
                className={`w-full px-4 py-3 rounded-2xl border text-sm outline-none transition ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-white placeholder:text-zinc-500 focus:border-purple-500'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-purple-500'
                }`}
              />
            </div>

            {/* Step 2: Optional Cifra Search or Library Pick */}
            <div className="space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-purple-400">
                2. Acordes Base (Opcional — busque na internet ou use do seu repertório)
              </label>

              <form onSubmit={handleSearchCifraForYoutube} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar música ou artista para importar acordes (ex: Lilás Djavan)"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none transition ${
                      isDark
                        ? 'bg-zinc-900 border-white/10 text-white placeholder:text-zinc-500 focus:border-purple-500'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-purple-500'
                    }`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                >
                  {searching ? 'Buscando...' : 'Buscar'}
                </button>
              </form>

              {searchResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {searchResults.map((res) => {
                    const active = selectedCifraUrl === res.url;
                    return (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          setSelectedCifraUrl(active ? null : res.url);
                          setSelectedLibrarySongId('');
                        }}
                        className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-purple-600/20 border-purple-500 text-purple-300'
                            : isDark
                            ? 'bg-zinc-900/70 border-white/10 hover:border-purple-500/40'
                            : 'bg-zinc-50 border-zinc-200 hover:border-purple-400'
                        }`}
                      >
                        <p className="text-xs font-bold truncate">{res.title}</p>
                        <p className="text-[11px] text-zinc-400 truncate">{res.artist}</p>
                      </button>
                    );
                  })}
                </div>
              )}

              {songs.length > 0 && (
                <div>
                  <select
                    value={selectedLibrarySongId}
                    onChange={(e) => {
                      setSelectedLibrarySongId(e.target.value);
                      if (e.target.value) setSelectedCifraUrl(null);
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium outline-none ${
                      isDark
                        ? 'bg-zinc-900 border-white/10 text-zinc-200'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-800'
                    }`}
                  >
                    <option value="">Ou escolha uma cifra já salva no seu repertório...</option>
                    {songs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} — {s.artist} ({s.originalKey})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={analyzing}
              onClick={handleStartYouTubeSession}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-sm font-bold shadow-lg shadow-purple-500/25 transition cursor-pointer disabled:opacity-60"
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Iniciar Análise e Abrir Player
            </button>
          </div>
        )}

        {/* 4 Steps Guide */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              num: '01',
              title: 'Busque ou suba',
              desc: 'Cole o link do YouTube ou envie um arquivo MP3/WAV.',
            },
            {
              num: '02',
              title: 'Escolha a gravação',
              desc: 'Selecione uma cifra base ou use a análise automática do áudio.',
            },
            {
              num: '03',
              title: 'Inicie a análise',
              desc: 'Gere a linha do tempo sincronizada com os acordes da música.',
            },
            {
              num: '04',
              title: 'Acompanhe e pratique',
              desc: 'Toque junto com o player, ajuste acordes e salve no repertório.',
            },
          ].map((step) => (
            <div
              key={step.num}
              className={`rounded-2xl border p-4 space-y-1.5 ${
                isDark ? 'bg-zinc-950/70 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
              }`}
            >
              <span className="text-xs font-extrabold text-purple-400 font-mono-cifra">
                {step.num}
              </span>
              <p className="text-sm font-bold">{step.title}</p>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {step.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Disclaimer */}
        <div
          className={`rounded-2xl border p-4 text-xs leading-relaxed ${
            isDark
              ? 'bg-zinc-900/60 border-white/10 text-zinc-400'
              : 'bg-purple-50/60 border-purple-200/70 text-zinc-600'
          }`}
        >
          <strong className={isDark ? 'text-zinc-200' : 'text-zinc-800'}>
            A cifra é um ponto de partida para estudar:
          </strong>{' '}
          compare os acordes com a gravação e faça ajustes clicando em qualquer bloco caso perceba
          alguma diferença — resultados automáticos podem variar conforme a música e a versão escolhida.
        </div>
      </div>
    );
  }

  // Active Synchronized Player View
  return (
    <div className="space-y-5 pb-24">
      {/* Top Session Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-600/20 text-purple-400 border border-purple-500/30">
              {session.mode === 'youtube' ? 'YouTube Sync' : 'Áudio Local'}
            </span>
            <span className="text-xs text-zinc-400 font-mono-cifra">
              {session.bpm} BPM • Tom {displayChord(session.originalKey)}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
            {session.title}
          </h1>
          <p className={`text-xs sm:text-sm ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
            {session.artist}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveSessionToLibrary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {savedNotice ? 'Salvo no Repertório!' : 'Salvar no Repertório'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSession(null);
              setEvents([]);
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
              isDark
                ? 'border-white/15 hover:bg-zinc-800 text-zinc-200'
                : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Nova Música
          </button>
        </div>
      </div>

      {/* Media Player + Live Chord Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Video / Audio Player */}
        <div
          className={`lg:col-span-7 rounded-3xl border overflow-hidden ${
            isDark ? 'bg-zinc-950 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
          }`}
        >
          {session.mode === 'youtube' ? (
            <div className="aspect-video w-full bg-black">
              <div ref={ytContainerRef} className="w-full h-full" />
            </div>
          ) : (
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-purple-600/20 text-purple-400 flex items-center justify-center">
                  <Music className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{session.title}</p>
                  <p className="text-xs text-zinc-400">
                    {formatTime(currentTime)} / {formatTime(session.durationSec)}
                  </p>
                </div>
              </div>
              <audio
                ref={audioRef}
                src={session.audioUrl}
                controls
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (dur && !Number.isNaN(dur)) {
                    setSession((prev) => (prev ? { ...prev, durationSec: Math.round(dur) } : prev));
                  }
                }}
                className="w-full"
              />
            </div>
          )}

          {/* Transport + Speed + Transpose Bar */}
          <div
            className={`px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 ${
              isDark ? 'border-white/10 bg-zinc-900/60' : 'border-zinc-100 bg-zinc-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlayPause}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pausar' : 'Tocar'}
              </button>
              <span className="text-xs font-mono-cifra text-zinc-400">
                {formatTime(currentTime)} / {formatTime(session.durationSec)}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Speed */}
              <div className="inline-flex items-center gap-1">
                {[0.75, 1, 1.25].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => changeRate(r)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                      playbackRate === r
                        ? 'bg-purple-600 text-white'
                        : isDark
                        ? 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        : 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>

              {/* Transpose */}
              <div className="inline-flex items-center gap-1 pl-2 border-l border-white/10">
                <button
                  type="button"
                  onClick={() => setTransposeSteps((t) => t - 1)}
                  className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                  title="Diminuir meio tom"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs font-bold px-1.5 font-mono-cifra">
                  Tom {transposeSteps > 0 ? `+${transposeSteps}` : transposeSteps}
                </span>
                <button
                  type="button"
                  onClick={() => setTransposeSteps((t) => t + 1)}
                  className="p-1.5 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                  title="Aumentar meio tom"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Current + Next Chord Hero Card */}
        <div
          className={`lg:col-span-5 rounded-3xl border p-5 flex flex-col justify-between gap-4 ${
            isDark ? 'bg-zinc-950 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-purple-400">
                Acorde Atual
              </p>
              <p className="text-3xl font-extrabold font-mono-cifra mt-0.5">
                {currentEvent ? displayChord(currentEvent.chord) : '—'}
              </p>
            </div>
            {nextEvent && (
              <div className="text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Próximo
                </p>
                <p className="text-lg font-bold font-mono-cifra text-zinc-300 mt-0.5">
                  {displayChord(nextEvent.chord)}
                </p>
              </div>
            )}
          </div>

          {currentEvent && (
            <div className="flex items-center justify-center py-2">
              <button
                type="button"
                onClick={() => playChordSound(displayChord(currentEvent.chord), instrumentMode)}
                className="group relative rounded-2xl p-2 transition hover:scale-105 cursor-pointer"
                title="Clique para ouvir o acorde"
              >
                {isKeyboard ? (
                  <PianoChordSVG
                    chordName={displayChord(currentEvent.chord)}
                    isDark={isDark}
                    size="lg"
                  />
                ) : (
                  <ChordDiagramSVG
                    chordName={displayChord(currentEvent.chord)}
                    isDark={isDark}
                    size="lg"
                    instrument={instrumentMode}
                  />
                )}
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-purple-400 font-semibold">
                  <Volume2 className="w-3 h-3" />
                  Ouvir acorde
                </span>
              </button>
            </div>
          )}

          {/* Live Tap-to-Mark Chord Change */}
          <div
            className={`pt-3 border-t flex items-center gap-2 ${
              isDark ? 'border-white/10' : 'border-zinc-100'
            }`}
          >
            <input
              type="text"
              value={liveMarkChord}
              onChange={(e) => setLiveMarkChord(e.target.value)}
              placeholder="Acorde"
              className={`w-20 px-2.5 py-2 rounded-xl border text-xs font-bold font-mono-cifra outline-none ${
                isDark
                  ? 'bg-zinc-900 border-white/10 text-white'
                  : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            />
            <button
              type="button"
              onClick={handleMarkLiveChord}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 text-xs font-bold cursor-pointer transition"
            >
              <Clock className="w-3.5 h-3.5" />
              Marcar Troca em {formatTime(currentTime)}
            </button>
          </div>
        </div>
      </div>

      {/* Chord Timeline Grid */}
      <div
        className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${
          isDark ? 'bg-zinc-950/90 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs font-bold uppercase tracking-wider text-purple-400">
            Sequência de Acordes Sincronizada ({events.length} blocos)
          </p>
          <span className="text-[11px] text-zinc-400">
            Clique no bloco para pular no tempo • Clique no lápis para corrigir o acorde
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
          {events.map((ev, idx) => {
            const active = idx === activeIndex;
            const isEditing = editingEventId === ev.id;
            return (
              <div
                key={ev.id}
                ref={active ? activeBlockRef : undefined}
                onClick={() => {
                  if (!isEditing) seekTo(ev.timeSec);
                }}
                className={`relative rounded-2xl border p-3 transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-br from-purple-600 to-violet-600 border-purple-400 text-white shadow-lg shadow-purple-500/30 scale-[1.02]'
                    : isDark
                    ? 'bg-zinc-900/80 border-white/10 hover:border-purple-500/40 text-zinc-200'
                    : 'bg-zinc-50 border-zinc-200 hover:border-purple-400 text-zinc-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`text-[10px] font-mono-cifra ${
                      active ? 'text-purple-100' : 'text-zinc-400'
                    }`}
                  >
                    {formatTime(ev.timeSec)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingEventId(ev.id);
                        setEditingChordText(ev.chord);
                      }}
                      className={`p-0.5 rounded hover:bg-black/20 ${
                        active ? 'text-white' : 'text-zinc-400'
                      }`}
                      title="Editar acorde"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEvents((prev) => prev.filter((item) => item.id !== ev.id));
                      }}
                      className={`p-0.5 rounded hover:bg-black/20 ${
                        active ? 'text-white' : 'text-zinc-400 hover:text-rose-400'
                      }`}
                      title="Remover bloco"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = editingChordText.trim();
                      if (clean) {
                        setEvents((prev) =>
                          prev.map((item) =>
                            item.id === ev.id ? { ...item, chord: clean } : item
                          )
                        );
                      }
                      setEditingEventId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      autoFocus
                      type="text"
                      value={editingChordText}
                      onChange={(e) => setEditingChordText(e.target.value)}
                      onBlur={() => setEditingEventId(null)}
                      className="w-full px-1.5 py-0.5 rounded bg-black/30 text-white text-sm font-bold font-mono-cifra outline-none"
                    />
                  </form>
                ) : (
                  <p className="text-lg font-extrabold font-mono-cifra truncate">
                    {displayChord(ev.chord)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
