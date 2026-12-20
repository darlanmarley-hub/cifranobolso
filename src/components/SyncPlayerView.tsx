import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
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
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { InstrumentMode, Song } from '../types/cifra';
import { analyzeAudioTimeline, type SyncChordEvent } from '../utils/audioAnalyzer';
import { playChordSound } from '../utils/chordAudio';
import { isChordLine, isValidChord, transposeChord } from '../utils/chords';
import { getPianoChordKeys } from '../utils/pianoChords';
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

function extractTimedChordsFromCifra(
  content: string,
  beatsPerBar: number
): Array<{ chord: string; beats: number }> {
  const result: Array<{ chord: string; beats: number }> = [];
  for (const line of content.split(/\r?\n/)) {
    if (!isChordLine(line)) continue;
    const tokens = line
      .trim()
      .split(/\s+/)
      .filter((t) => isValidChord(t));
    if (tokens.length === 0) continue;

    if (tokens.length === 1) {
      result.push({ chord: tokens[0], beats: beatsPerBar });
    } else if (tokens.length === 2) {
      const half = beatsPerBar / 2;
      result.push({ chord: tokens[0], beats: half }, { chord: tokens[1], beats: half });
    } else if (tokens.length === 3 && beatsPerBar === 4) {
      result.push(
        { chord: tokens[0], beats: 2 },
        { chord: tokens[1], beats: 1 },
        { chord: tokens[2], beats: 1 }
      );
    } else {
      const perChord = Math.max(1, beatsPerBar / tokens.length);
      for (const ch of tokens) {
        result.push({ chord: ch, beats: perChord });
      }
    }
  }
  return result;
}

function buildEventsFromTimedChords(
  timedChords: Array<{ chord: string; beats: number }>,
  bpm: number,
  beatsPerBar: number,
  totalDurationSec: number
): SyncChordEvent[] {
  const list =
    timedChords.length > 0
      ? timedChords
      : [
          { chord: 'C', beats: beatsPerBar },
          { chord: 'G', beats: beatsPerBar },
          { chord: 'Am', beats: beatsPerBar },
          { chord: 'F', beats: beatsPerBar },
        ];
  const beatSec = 60 / Math.max(40, bpm);
  const events: SyncChordEvent[] = [];
  let accSec = 0;
  let idx = 0;
  const targetSec = Math.max(60, totalDurationSec);

  while (accSec < targetSec || idx < list.length) {
    const item = list[idx % list.length];
    const durSec = Number((item.beats * beatSec).toFixed(2));
    events.push({
      id: `yt-ev-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      timeSec: Number(accSec.toFixed(2)),
      durationSec: durSec,
      chord: item.chord,
    });
    accSec += durSec;
    idx++;
    if (idx > 400) break;
  }
  return events;
}

let sharedDrumCtx: AudioContext | null = null;

function getDrumAudioContext(): AudioContext | null {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedDrumCtx || sharedDrumCtx.state === 'closed') {
    sharedDrumCtx = new AudioCtx();
  }
  if (sharedDrumCtx.state === 'suspended') {
    sharedDrumCtx.resume().catch(() => {});
  }
  return sharedDrumCtx;
}

/**
 * Synthesizes a realistic drum kit count-in / anacrusis intro:
 * - Drumstick click (baqueta) on every beat
 * - Kick drum (bumbo) on beats 1 and 3
 * - Snare rim/brush (caixa) on beats 2 and 4
 * - Open hi-hat (chimbal) on the final pickup beat before the song drops
 */
function playDrumIntroBeat(beatNum: number, isFinalBeat: boolean) {
  const ctx = getDrumAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  try {
    // 1. Wooden drumstick click (baqueta)
    const stickOsc = ctx.createOscillator();
    const stickGain = ctx.createGain();
    stickOsc.type = 'triangle';
    stickOsc.frequency.setValueAtTime(beatNum === 1 ? 1480 : 1180, now);
    stickOsc.frequency.exponentialRampToValueAtTime(580, now + 0.035);
    stickGain.gain.setValueAtTime(beatNum === 1 ? 0.34 : 0.24, now);
    stickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    stickOsc.connect(stickGain);
    stickGain.connect(ctx.destination);
    stickOsc.start(now);
    stickOsc.stop(now + 0.05);

    // 2. Kick drum (bumbo) on beats 1 & 3
    if (beatNum === 1 || beatNum === 3) {
      const kickOsc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(135, now);
      kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      kickGain.gain.setValueAtTime(0.55, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      kickOsc.connect(kickGain);
      kickGain.connect(ctx.destination);
      kickOsc.start(now);
      kickOsc.stop(now + 0.19);
    }

    // 3. Snare / Rim + Hi-hat noise on beats 2 & 4 (and open hat on final beat)
    const bufferSize = Math.floor(ctx.sampleRate * (isFinalBeat ? 0.22 : 0.09));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = beatNum === 2 || beatNum === 4 ? 'bandpass' : 'highpass';
    filter.frequency.setValueAtTime(
      isFinalBeat ? 5200 : beatNum === 2 || beatNum === 4 ? 1800 : 6500,
      now
    );

    const noiseGain = ctx.createGain();
    const vol = isFinalBeat ? 0.28 : beatNum === 2 || beatNum === 4 ? 0.22 : 0.09;
    noiseGain.gain.setValueAtTime(vol, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + (isFinalBeat ? 0.21 : 0.08));

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  } catch {
    // ignore audio context restrictions
  }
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
  const [analyzeStatus, setAnalyzeStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active session state
  const [session, setSession] = useState<{
    mode: 'youtube' | 'audio';
    title: string;
    artist: string;
    originalKey: string;
    bpm: number;
    beatsPerBar: 3 | 4;
    durationSec: number;
    youtubeId?: string;
    audioUrl?: string;
  } | null>(null);

  const [events, setEvents] = useState<SyncChordEvent[]>([]);
  const [syncOffsetSec, setSyncOffsetSec] = useState(0);
  const [anacrusisBeats, setAnacrusisBeats] = useState<0 | 1 | 2 | 3>(0);
  const [countInState, setCountInState] = useState<{
    beat: number;
    total: number;
    isAnacrusis: boolean;
  } | null>(null);
  const [transposeSteps, setTransposeSteps] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingChordText, setEditingChordText] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [showMeasureGrid, setShowMeasureGrid] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const trackContainerRef = useRef<HTMLDivElement | null>(null);
  const syncClockRef = useRef({
    baseVideoTime: 0,
    basePerfMs: 0,
    lastYtSample: -1,
  });
  const countInTimerRef = useRef<number | null>(null);
  const autoCountInTriggeredRef = useRef<string | null>(null);
  const lastTimedChordsRef = useRef<Array<{ chord: string; beats: number }>>([]);

  useEffect(() => {
    return () => {
      if (countInTimerRef.current) {
        window.clearInterval(countInTimerRef.current);
      }
    };
  }, []);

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
              const roundedDur = Math.round(dur);
              setSession((prev) => {
                if (!prev) return prev;
                const tc = lastTimedChordsRef.current;
                let fittedBpm = prev.bpm;
                if (tc.length >= 8) {
                  const totalBeats = tc.reduce((s, item) => s + item.beats, 0);
                  // Fit full cifra naturally to ~92% of video duration if BPM wasn't explicitly set
                  const candidateBpm = (totalBeats * 60) / (roundedDur * 0.92);
                  if (candidateBpm >= 68 && candidateBpm <= 160) {
                    fittedBpm = Math.round(candidateBpm * 2) / 2;
                  }
                }
                setEvents(buildEventsFromTimedChords(tc, fittedBpm, prev.beatsPerBar, roundedDur));
                return { ...prev, durationSec: roundedDur, bpm: fittedBpm };
              });
            }
            if (autoCountInTriggeredRef.current !== session.youtubeId) {
              autoCountInTriggeredRef.current = session.youtubeId!;
              setTimeout(() => {
                if (!cancelled) startWithCountInRef.current();
              }, 120);
            }
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const playingState = window.YT?.PlayerState?.PLAYING ?? 1;
            const playingNow = e.data === playingState;
            setIsPlaying(playingNow);
            const t = e.target.getCurrentTime();
            if (typeof t === 'number' && !Number.isNaN(t)) {
              syncClockRef.current = {
                baseVideoTime: t,
                basePerfMs: performance.now(),
                lastYtSample: t,
              };
              setCurrentTime(t);
            }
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

  // High-precision 60fps hybrid clock (re-anchors within 35ms of YouTube audio clock)
  useEffect(() => {
    if (!session) return;
    let rafId = 0;
    let lastTick = 0;

    const tick = (now: number) => {
      if (now - lastTick >= 16) {
        lastTick = now;
        if (session.mode === 'youtube') {
          const player = ytPlayerRef.current;
          if (player && typeof player.getCurrentTime === 'function') {
            const ytTime = player.getCurrentTime();
            if (typeof ytTime === 'number' && !Number.isNaN(ytTime)) {
              const clock = syncClockRef.current;
              if (!isPlaying) {
                clock.baseVideoTime = ytTime;
                clock.basePerfMs = now;
                clock.lastYtSample = ytTime;
                setCurrentTime(ytTime);
              } else {
                const predicted =
                  clock.baseVideoTime + ((now - clock.basePerfMs) / 1000) * playbackRate;
                if (
                  Math.abs(ytTime - clock.lastYtSample) > 0.005 &&
                  Math.abs(ytTime - predicted) > 0.035
                ) {
                  clock.baseVideoTime = ytTime;
                  clock.basePerfMs = now;
                }
                clock.lastYtSample = ytTime;
                const smoothTime =
                  clock.baseVideoTime + ((now - clock.basePerfMs) / 1000) * playbackRate;
                setCurrentTime(smoothTime);
              }
            }
          }
        } else if (audioRef.current) {
          setCurrentTime(audioRef.current.currentTime);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [session, isPlaying, playbackRate]);

  const bpm = session?.bpm ?? 110;
  const beatsPerBar = session?.beatsPerBar ?? 4;
  const beatSec = 60 / Math.max(40, bpm);

  // Live beat & measure math
  const effectiveTime = Math.max(0, currentTime - syncOffsetSec);
  const totalBeatsElapsed = effectiveTime / beatSec;
  const currentBar = Math.floor(totalBeatsElapsed / beatsPerBar) + 1;
  const currentBeatInBar = Math.floor(totalBeatsElapsed % beatsPerBar) + 1;
  const beatProgressPct = Math.min(100, Math.max(0, (totalBeatsElapsed % 1) * 100));

  // Active chord index based on currentTime
  const activeIndex = useMemo(() => {
    if (events.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < events.length; i++) {
      if (events[i].timeSec + syncOffsetSec <= currentTime + 0.06) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [events, currentTime, syncOffsetSec]);

  const currentEvent = activeIndex >= 0 ? events[activeIndex] : null;
  const nextEvent =
    activeIndex >= 0 && activeIndex + 1 < events.length ? events[activeIndex + 1] : null;

  // Time / beats until next chord enters
  const nextChordCountdown = useMemo(() => {
    if (!nextEvent) return null;
    const deltaSec = Math.max(0, nextEvent.timeSec + syncOffsetSec - currentTime);
    const beatsLeft = Math.max(1, Math.ceil(deltaSec / beatSec));
    const totalSegSec = Math.max(0.2, nextEvent.timeSec - (currentEvent?.timeSec ?? 0));
    const pct = Math.min(100, Math.max(0, ((totalSegSec - deltaSec) / totalSegSec) * 100));
    return { deltaSec, beatsLeft, pct };
  }, [nextEvent, currentEvent, currentTime, syncOffsetSec, beatSec]);

  const displayChord = (raw: string) =>
    transposeSteps === 0 ? raw : transposeChord(raw, transposeSteps, false);

  const BEAT_WIDTH = 68;
  const currentGlobalBeat = Math.floor(totalBeatsElapsed);

  const beatCells = useMemo(() => {
    if (!session) return [];
    const totalBeats = Math.max(
      beatsPerBar * 8,
      Math.ceil(Math.max(60, session.durationSec) / beatSec)
    );
    const chordAtBeat = new Map<number, string>();
    for (const ev of events) {
      const g = Math.max(0, Math.round(ev.timeSec / beatSec));
      if (!chordAtBeat.has(g)) {
        chordAtBeat.set(g, ev.chord);
      }
    }

    const cells: Array<{
      globalBeat: number;
      barIndex: number;
      beatInBar: number;
      timeSec: number;
      chord?: string;
      notesLabel?: string;
    }> = [];

    for (let g = 0; g < totalBeats; g++) {
      const rawChord = chordAtBeat.get(g);
      const shownChord = rawChord ? displayChord(rawChord) : undefined;
      const notesLabel = shownChord
        ? getPianoChordKeys(shownChord)?.noteNames.slice(0, 3).join(' ') ?? ''
        : undefined;
      cells.push({
        globalBeat: g,
        barIndex: Math.floor(g / beatsPerBar) + 1,
        beatInBar: (g % beatsPerBar) + 1,
        timeSec: g * beatSec,
        chord: shownChord,
        notesLabel,
      });
    }
    return cells;
  }, [session, events, beatsPerBar, beatSec, transposeSteps]);

  const trackOffsetPx = useMemo(() => {
    const anaOffset = anacrusisBeats * BEAT_WIDTH;
    return Math.max(0, anaOffset + totalBeatsElapsed * BEAT_WIDTH);
  }, [totalBeatsElapsed, anacrusisBeats]);

  const handleAudioFile = async (file: File) => {
    setErrorMsg(null);
    setAnalyzing(true);
    setAnalyzeStatus('Decodificando áudio e detectando compassos...');
    try {
      const result = await analyzeAudioTimeline(file);
      const audioUrl = URL.createObjectURL(file);
      setSession({
        mode: 'audio',
        title: result.title,
        artist: result.artist,
        originalKey: result.originalKey,
        bpm: result.bpm,
        beatsPerBar: 4,
        durationSec: result.durationSec,
        audioUrl,
      });
      const beatSecEst = 60 / Math.max(40, result.bpm);
      const detectedAna =
        result.firstBeatSec > 0.25
          ? (Math.min(3, Math.max(1, Math.round(result.firstBeatSec / beatSecEst))) as 1 | 2 | 3)
          : 0;
      setEvents(result.events);
      setSyncOffsetSec(result.firstBeatSec || 0);
      setAnacrusisBeats(detectedAna);
      setTransposeSteps(0);
      setCurrentTime(0);
      setIsPlaying(false);
      setTimeout(() => startWithCountInRef.current(), 150);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao analisar o áudio.');
    } finally {
      setAnalyzing(false);
      setAnalyzeStatus('');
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
    setAnalyzeStatus('Identificando vídeo do YouTube...');
    try {
      let title = searchQuery.trim() || '';
      let artist = 'YouTube';
      let originalKey = 'C';
      let detectedBpm = 110;
      let timedChords: Array<{ chord: string; beats: number }> = [];

      // 1) Fetch real video title & author via YouTube oEmbed (free, no API key)
      try {
        const oembedRes = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(
            `https://www.youtube.com/watch?v=${ytId}`
          )}&format=json`
        );
        if (oembedRes.ok) {
          const oembed = await oembedRes.json();
          if (oembed?.title && !title) title = oembed.title;
          if (oembed?.author_name) artist = oembed.author_name;
        }
      } catch {
        // ignore oembed failure
      }

      // 2) Load chords from library song, selected search result, or auto-search by video title
      if (selectedLibrarySongId) {
        setAnalyzeStatus('Carregando cifra do seu repertório...');
        const song = songs.find((s) => s.id === selectedLibrarySongId);
        if (song) {
          title = song.title;
          artist = song.artist;
          originalKey = song.originalKey;
          if (song.bpm) detectedBpm = song.bpm;
          timedChords = extractTimedChordsFromCifra(song.content, 4);
        }
      } else if (selectedCifraUrl) {
        setAnalyzeStatus('Importando acordes da cifra selecionada...');
        const res = await fetch(`/api/cifra/import?url=${encodeURIComponent(selectedCifraUrl)}`);
        if (res.ok) {
          const data = await res.json();
          title = data.title || title;
          artist = data.artist || artist;
          originalKey = data.originalKey || originalKey;
          timedChords = extractTimedChordsFromCifra(data.content || '', 4);
        }
      } else if (title) {
        setAnalyzeStatus(`Buscando acordes para "${title}"...`);
        try {
          const cleanQuery = title.replace(/\(.*?\)|\[.*?\]|ao vivo|official|clipe/gi, '').trim();
          const sRes = await fetch(`/api/cifra/search?q=${encodeURIComponent(cleanQuery)}`);
          if (sRes.ok) {
            const sData = await sRes.json();
            const first = Array.isArray(sData.results) ? sData.results[0] : null;
            if (first?.url) {
              const iRes = await fetch(`/api/cifra/import?url=${encodeURIComponent(first.url)}`);
              if (iRes.ok) {
                const iData = await iRes.json();
                title = iData.title || title;
                artist = iData.artist || artist;
                originalKey = iData.originalKey || originalKey;
                timedChords = extractTimedChordsFromCifra(iData.content || '', 4);
              }
            }
          }
        } catch {
          // fallback to default progression if online search unavailable
        }
      }

      lastTimedChordsRef.current = timedChords;
      const initialEvents = buildEventsFromTimedChords(timedChords, detectedBpm, 4, 210);
      setSession({
        mode: 'youtube',
        title: title || 'Sessão YouTube',
        artist,
        originalKey: timedChords[0]?.chord || originalKey,
        bpm: detectedBpm,
        beatsPerBar: 4,
        durationSec: 200,
        youtubeId: ytId,
      });
      setEvents(initialEvents);
      setSyncOffsetSec(0);
      setAnacrusisBeats(0);
      setTransposeSteps(0);
      setCurrentTime(0);
      setIsPlaying(false);
    } catch {
      setErrorMsg('Não foi possível iniciar a sessão do YouTube.');
    } finally {
      setAnalyzing(false);
      setAnalyzeStatus('');
    }
  };

  const startMediaImmediately = () => {
    if (!session) return;
    if (session.mode === 'audio' && audioRef.current) {
      audioRef.current.play().catch(() => {});
    } else if (session.mode === 'youtube' && ytPlayerRef.current) {
      ytPlayerRef.current.playVideo();
    }
  };

  const cancelCountIn = () => {
    if (countInTimerRef.current) {
      window.clearInterval(countInTimerRef.current);
      countInTimerRef.current = null;
    }
    setCountInState(null);
  };

  const startWithCountIn = () => {
    if (!session) return;
    cancelCountIn();

    const stepMs = Math.max(220, ((60 / Math.max(40, bpm)) / playbackRate) * 1000);
    const totalCountBeats = beatsPerBar + anacrusisBeats;
    let step = 0;

    const triggerStep = () => {
      step++;
      if (step > totalCountBeats) {
        cancelCountIn();
        startMediaImmediately();
        return;
      }

      const isAnacrusis = step > beatsPerBar;
      const displayBeat = isAnacrusis
        ? beatsPerBar - anacrusisBeats + (step - beatsPerBar)
        : step;

      playDrumIntroBeat(displayBeat, step === totalCountBeats);
      setCountInState({
        beat: displayBeat,
        total: beatsPerBar,
        isAnacrusis,
      });
    };

    triggerStep();
    countInTimerRef.current = window.setInterval(triggerStep, stepMs);
  };

  const startWithCountInRef = useRef(startWithCountIn);
  startWithCountInRef.current = startWithCountIn;

  const togglePlayPause = () => {
    if (!session) return;
    if (countInState) {
      cancelCountIn();
      return;
    }
    if (isPlaying) {
      if (session.mode === 'audio' && audioRef.current) {
        audioRef.current.pause();
      } else if (session.mode === 'youtube' && ytPlayerRef.current) {
        ytPlayerRef.current.pauseVideo();
      }
      return;
    }
    if (currentTime < 0.8) {
      startWithCountIn();
    } else {
      startMediaImmediately();
    }
  };

  const seekTo = (sec: number) => {
    const clamped = Math.max(0, Math.min(session?.durationSec || 600, sec));
    syncClockRef.current = {
      baseVideoTime: clamped,
      basePerfMs: performance.now(),
      lastYtSample: clamped,
    };
    setCurrentTime(clamped);
    if (session?.mode === 'audio' && audioRef.current) {
      audioRef.current.currentTime = clamped;
    } else if (session?.mode === 'youtube' && ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    }
  };

  const updateBpmAndRescale = (nextBpm: number) => {
    const clampedBpm = Math.max(40, Math.min(220, Math.round(nextBpm * 2) / 2));
    const oldBpm = session?.bpm || 110;
    const ratio = oldBpm / clampedBpm;
    setSession((prev) => (prev ? { ...prev, bpm: clampedBpm } : prev));
    setEvents((prev) =>
      prev.map((ev) => ({
        ...ev,
        timeSec: Number((ev.timeSec * ratio).toFixed(2)),
        durationSec: Number((ev.durationSec * ratio).toFixed(2)),
      }))
    );
  };

  const changeRate = (rate: number) => {
    setPlaybackRate(rate);
    if (session?.mode === 'audio' && audioRef.current) {
      audioRef.current.playbackRate = rate;
    } else if (session?.mode === 'youtube' && ytPlayerRef.current) {
      ytPlayerRef.current.setPlaybackRate(rate);
    }
  };

  const handleSaveSessionToLibrary = () => {
    if (!session || events.length === 0) return;
    const lines: string[] = [
      `[Timeline Sincronizada — ${session.bpm} BPM • ${session.beatsPerBar}/4]`,
      '',
    ];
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
              <h1 className="text-2xl font-bold tracking-tight">Player Sync</h1>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Abra qualquer vídeo do YouTube ou áudio MP3/WAV com compassos e acordes sincronizados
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
            <Play className="w-4 h-4" />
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
                Aceita MP3, WAV, M4A ou OGG. O app analisa BPM, compassos e acordes diretamente no seu aparelho e abre o player sincronizado.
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
              {analyzing ? analyzeStatus || 'Analisando acordes...' : 'Selecionar Áudio'}
            </button>
          </div>
        ) : (
          <div
            className={`rounded-3xl border p-6 space-y-5 ${
              isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
            }`}
          >
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-purple-400">
                1. Cole o link do YouTube (ou ID do vídeo)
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

            <div className="space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-purple-400">
                2. Acordes Base (automático pelo vídeo ou escolha abaixo)
              </label>

              <form onSubmit={handleSearchCifraForYoutube} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar música ou artista (ex: Lilás Djavan)"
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
              )}
            </div>

            <button
              type="button"
              disabled={analyzing}
              onClick={handleStartYouTubeSession}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-sm font-bold shadow-lg shadow-purple-500/25 transition cursor-pointer disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {analyzeStatus || 'Iniciando análise...'}
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Iniciar Análise e Abrir Player
                </>
              )}
            </button>
          </div>
        )}

        {/* 4 Steps Guide */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { num: '01', title: 'Busque pelo nome', desc: 'Cole o link do YouTube ou envie um arquivo MP3/WAV.' },
            { num: '02', title: 'Escolha uma gravação', desc: 'O app identifica a música ou usa a cifra escolhida.' },
            { num: '03', title: 'Inicie a análise', desc: 'Gera a grade de compassos e tempos sincronizados.' },
            { num: '04', title: 'Acompanhe e pratique', desc: 'Siga o percurso, os números dos tempos e os diagramas.' },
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
      </div>
    );
  }

  // Active Chorda-Style Synchronized Player View
  return (
    <div className="space-y-4 pb-36">
      {/* Top Session Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-600/20 text-purple-400 border border-purple-500/30">
              {session.mode === 'youtube' ? 'YouTube Sync' : 'Áudio Local'}
            </span>
            <span className="text-xs text-zinc-400 font-mono-cifra">
              {bpm} BPM • {beatsPerBar}/4 • Tom {displayChord(session.originalKey)}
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
            {savedNotice ? 'Salvo!' : 'Salvar Cifra'}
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
            Trocar Música
          </button>
        </div>
      </div>

      {/* Main Split: Video/Audio + Live Beat & Chord Counter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Video / Audio Player */}
        <div
          className={`lg:col-span-6 rounded-3xl border overflow-hidden ${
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
        </div>

        {/* Live Beat Counter + Current & Next Chord Card */}
        <div
          className={`lg:col-span-6 rounded-3xl border p-4 sm:p-5 flex flex-col justify-between gap-4 ${
            isDark ? 'bg-zinc-950 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
          }`}
        >
          {/* Beat & Measure Strip (1 2 3 4) + Count-In / Anacruse Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${
                  countInState?.isAnacrusis
                    ? 'text-amber-400'
                    : countInState
                    ? 'text-fuchsia-400'
                    : 'text-purple-400'
                }`}
              >
                {countInState
                  ? countInState.isAnacrusis
                    ? `Anacruse de Bateria • Tempo ${countInState.beat}/${countInState.total}`
                    : `Introdução de Bateria (Anacruse) • Tempo ${countInState.beat}/${countInState.total}`
                  : `Compasso ${currentBar} • Tempo ${currentBeatInBar}/${beatsPerBar}`}
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                {Array.from({ length: beatsPerBar }).map((_, bIdx) => {
                  const beatNum = bIdx + 1;
                  const activeBeat = countInState
                    ? beatNum === countInState.beat
                    : beatNum === currentBeatInBar;
                  return (
                    <div
                      key={beatNum}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono-cifra text-sm font-extrabold transition-all ${
                        activeBeat
                          ? countInState?.isAnacrusis
                            ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 scale-110 shadow-lg shadow-amber-500/40'
                            : beatNum === 1
                            ? 'bg-gradient-to-br from-fuchsia-500 to-purple-600 text-white scale-110 shadow-lg shadow-purple-500/40'
                            : 'bg-purple-600 text-white scale-105 shadow-md shadow-purple-500/30'
                          : isDark
                          ? 'bg-zinc-900 text-zinc-500 border border-white/10'
                          : 'bg-zinc-100 text-zinc-400 border border-zinc-200'
                      }`}
                    >
                      {beatNum}
                    </div>
                  );
                })}
              </div>
            </div>

            {nextChordCountdown && nextEvent && (
              <div className="text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Próximo acorde em
                </p>
                <p className="text-lg font-extrabold font-mono-cifra text-purple-400">
                  {nextChordCountdown.beatsLeft}{' '}
                  {nextChordCountdown.beatsLeft === 1 ? 'tempo' : 'tempos'} →{' '}
                  <span className={isDark ? 'text-white' : 'text-zinc-900'}>
                    {displayChord(nextEvent.chord)}
                  </span>
                </p>
              </div>
            )}
          </div>

          {/* Progress Bar inside Current Chord */}
          {nextChordCountdown && (
            <div className="w-full h-2 rounded-full bg-zinc-800/70 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-500 transition-[width] duration-75"
                style={{ width: `${nextChordCountdown.pct}%` }}
              />
            </div>
          )}

          {/* Current Chord Diagram + Next Preview */}
          <div className="flex items-center justify-around gap-4 py-1">
            {currentEvent && (
              <button
                type="button"
                onClick={() => playChordSound(displayChord(currentEvent.chord), instrumentMode)}
                className="flex flex-col items-center rounded-2xl p-2 transition hover:scale-105 cursor-pointer"
                title="Clique para ouvir o acorde"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 mb-1">
                  Tocando Agora
                </span>
                {isKeyboard ? (
                  <PianoChordSVG
                    chordName={displayChord(currentEvent.chord)}
                    isDark={isDark}
                    size="md"
                  />
                ) : (
                  <ChordDiagramSVG
                    chordName={displayChord(currentEvent.chord)}
                    isDark={isDark}
                    size="md"
                    instrument={instrumentMode}
                  />
                )}
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-purple-400 font-semibold">
                  <Volume2 className="w-3 h-3" /> Ouvir
                </span>
              </button>
            )}

            {nextEvent && (
              <div className="flex flex-col items-center opacity-75">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  A Seguir
                </span>
                {isKeyboard ? (
                  <PianoChordSVG
                    chordName={displayChord(nextEvent.chord)}
                    isDark={isDark}
                    size="sm"
                  />
                ) : (
                  <ChordDiagramSVG
                    chordName={displayChord(nextEvent.chord)}
                    isDark={isDark}
                    size="sm"
                    instrument={instrumentMode}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CHORDA-STYLE HORIZONTAL SCROLLING PERCURSO (TIMELINE TRACK) */}
      <div
        className={`rounded-3xl border p-4 space-y-2.5 overflow-hidden ${
          isDark ? 'bg-zinc-950 border-purple-500/30' : 'bg-white border-purple-200 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs font-bold uppercase tracking-wider text-purple-400">
            Percurso da Música (Compassos e Acordes ao Vivo)
          </p>
          <span className="text-[11px] text-zinc-400">
            Beat {currentBeatInBar}/{beatsPerBar} ({Math.round(beatProgressPct)}%) • Clique em
            qualquer bloco para pular
          </span>
        </div>

        {/* Scrolling Beat-by-Beat Chorda Grid with Playhead */}
        <div
          ref={trackContainerRef}
          className={`relative h-32 rounded-2xl border overflow-hidden select-none ${
            isDark ? 'bg-zinc-900/90 border-white/10' : 'bg-white border-zinc-200'
          }`}
        >
          {/* Fixed Playhead Line */}
          <div className="absolute top-0 bottom-0 left-1/3 w-0.5 bg-purple-500 z-20 shadow-[0_0_10px_rgba(168,85,247,0.85)]" />

          {/* Moving Track */}
          <div
            className="absolute top-0 bottom-0 left-1/3 flex items-stretch will-change-transform"
            style={{ transform: `translate3d(-${trackOffsetPx}px, 0, 0)` }}
          >
            {anacrusisBeats > 0 &&
              Array.from({ length: anacrusisBeats }).map((_, i) => (
                <div
                  key={`ana-${i}`}
                  style={{ width: `${BEAT_WIDTH}px` }}
                  className={`shrink-0 border-r flex flex-col pt-5 px-1.5 pb-1.5 ${
                    isDark ? 'border-white/10 bg-amber-500/10' : 'border-zinc-200 bg-amber-50'
                  }`}
                >
                  <div className="flex-1 rounded-lg p-1.5 flex flex-col justify-between bg-amber-500/15">
                    <span className="text-[10px] font-mono-cifra font-bold text-amber-400">
                      {beatsPerBar - anacrusisBeats + i + 1}
                    </span>
                    <span className="text-[10px] font-bold text-amber-400 text-center">
                      {i === 0 ? 'Ana.' : ''}
                    </span>
                    <span className="h-3" />
                  </div>
                </div>
              ))}

            {beatCells.map((cell) => {
              const isCurrentBeat =
                !countInState && cell.globalBeat === currentGlobalBeat;
              const isCurrentBar = cell.barIndex === currentBar;

              return (
                <div
                  key={cell.globalBeat}
                  onClick={() => seekTo(cell.timeSec + syncOffsetSec)}
                  style={{ width: `${BEAT_WIDTH}px` }}
                  className={`relative shrink-0 border-r pt-5 px-1 pb-1.5 cursor-pointer flex flex-col ${
                    isDark ? 'border-white/10' : 'border-zinc-200/80'
                  }`}
                >
                  {/* Measure Number above Beat 1 */}
                  {cell.beatInBar === 1 && (
                    <span
                      className={`absolute top-1 left-1.5 text-[10px] font-mono-cifra font-bold ${
                        isCurrentBar
                          ? 'text-purple-500'
                          : isDark
                          ? 'text-zinc-500'
                          : 'text-zinc-400'
                      }`}
                    >
                      {cell.barIndex}
                    </span>
                  )}

                  {/* Beat Square */}
                  <div
                    className={`flex-1 rounded-lg px-1.5 py-1 flex flex-col justify-between transition-colors ${
                      isCurrentBeat
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-500/30'
                        : cell.chord
                        ? isDark
                          ? 'bg-zinc-800/90 text-zinc-100 hover:bg-zinc-800'
                          : 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200/70'
                        : isDark
                        ? 'bg-transparent text-zinc-600 hover:bg-white/5'
                        : 'bg-transparent text-zinc-400 hover:bg-zinc-50'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-mono-cifra leading-none ${
                        isCurrentBeat
                          ? 'text-purple-100 font-bold'
                          : isDark
                          ? 'text-zinc-500'
                          : 'text-zinc-400'
                      }`}
                    >
                      {cell.beatInBar}
                    </span>

                    {cell.chord ? (
                      <div className="text-center my-auto">
                        <p className="text-sm font-extrabold font-mono-cifra leading-tight truncate">
                          {cell.chord}
                        </p>
                        {cell.notesLabel && (
                          <p
                            className={`text-[9px] font-mono-cifra tracking-wider mt-0.5 truncate ${
                              isCurrentBeat
                                ? 'text-purple-100'
                                : isDark
                                ? 'text-zinc-400'
                                : 'text-zinc-500'
                            }`}
                          >
                            {cell.notesLabel}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="h-3" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Toggleable Grid of All Measures / Chords */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setShowMeasureGrid((prev) => !prev)}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border text-xs font-bold transition cursor-pointer ${
            showMeasureGrid
              ? 'bg-purple-600 border-purple-500 text-white shadow-sm'
              : isDark
              ? 'bg-zinc-950 border-white/15 text-zinc-200 hover:border-purple-500/50'
              : 'bg-white border-zinc-200 text-zinc-800 hover:border-purple-400 shadow-xs'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" />
          {showMeasureGrid
            ? `Ocultar Grade de Compassos (${events.length})`
            : `Abrir Grade de Compassos (${events.length})`}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${showMeasureGrid ? 'rotate-180' : ''}`}
          />
        </button>

        {showMeasureGrid && (
          <div
            className={`rounded-3xl border p-4 space-y-3 ${
              isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs font-bold uppercase tracking-wider text-purple-400">
                Grade de Compassos ({events.length})
              </p>
              <span className="text-[11px] text-zinc-400">
                Clique no lápis para corrigir qualquer acorde
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
          {events.map((ev, idx) => {
            const active = idx === activeIndex;
            const isEditing = editingEventId === ev.id;
            return (
              <div
                key={ev.id}
                onClick={() => {
                  if (!isEditing) seekTo(ev.timeSec + syncOffsetSec);
                }}
                className={`rounded-xl border p-2 transition cursor-pointer ${
                  active
                    ? 'bg-purple-600 border-purple-400 text-white shadow-md'
                    : isDark
                    ? 'bg-zinc-900/70 border-white/10 hover:border-purple-500/40 text-zinc-200'
                    : 'bg-zinc-50 border-zinc-200 hover:border-purple-400 text-zinc-800'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] opacity-75 mb-0.5">
                  <span className="font-mono-cifra">{idx + 1}</span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingEventId(ev.id);
                        setEditingChordText(ev.chord);
                      }}
                      className="p-0.5 hover:opacity-100"
                    >
                      <Edit3 className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEvents((prev) => prev.filter((item) => item.id !== ev.id));
                      }}
                      className="p-0.5 hover:text-rose-400"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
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
                      className="w-full px-1 py-0.5 rounded bg-black/30 text-white text-xs font-bold font-mono-cifra outline-none"
                    />
                  </form>
                ) : (
                  <p className="text-sm font-extrabold font-mono-cifra truncate">
                    {displayChord(ev.chord)}
                  </p>
                )}
              </div>
            );
          })}
            </div>
          </div>
        )}
      </div>

      {/* STICKY BOTTOM PLAYER BAR (Chorda-style Play Bar) */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-xl px-3 sm:px-6 py-2.5 ${
          isDark
            ? 'bg-zinc-950/95 border-purple-500/30 text-white'
            : 'bg-white/95 border-zinc-200 text-zinc-900 shadow-2xl'
        }`}
      >
        <div className="max-w-5xl mx-auto flex flex-col gap-2">
          {/* Interactive Scrubber */}
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono-cifra text-zinc-400 w-10 text-right">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(10, session.durationSec)}
              step={0.1}
              value={Math.min(currentTime, Math.max(10, session.durationSec))}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="flex-1 accent-purple-500 cursor-pointer h-1.5"
            />
            <span className="text-[11px] font-mono-cifra text-zinc-400 w-10">
              {formatTime(session.durationSec)}
            </span>
          </div>

          {/* Controls Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => seekTo(currentTime - 5)}
                className="p-2 rounded-xl hover:bg-purple-500/15 text-zinc-400 hover:text-purple-400 cursor-pointer"
                title="Voltar 5s"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white flex items-center justify-center shadow-lg shadow-purple-500/30 cursor-pointer transition"
                title={isPlaying ? 'Pausar' : 'Tocar'}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => seekTo(currentTime + 5)}
                className="p-2 rounded-xl hover:bg-purple-500/15 text-zinc-400 hover:text-purple-400 cursor-pointer"
                title="Avançar 5s"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-white/10">
                <span className="text-xs font-mono-cifra font-bold text-purple-400">
                  Comp. {currentBar} • {currentBeatInBar}/{beatsPerBar}
                </span>
                {currentEvent && (
                  <span className="px-2 py-0.5 rounded-lg bg-purple-600/20 text-purple-300 text-xs font-extrabold font-mono-cifra">
                    {displayChord(currentEvent.chord)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* BPM Adjust */}
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateBpmAndRescale(bpm - 2)}
                  className="p-1 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-[11px] font-bold font-mono-cifra px-1">{bpm} BPM</span>
                <button
                  type="button"
                  onClick={() => updateBpmAndRescale(bpm + 2)}
                  className="p-1 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {/* Time Signature 4/4 or 3/4 */}
              <button
                type="button"
                onClick={() =>
                  setSession((prev) =>
                    prev ? { ...prev, beatsPerBar: prev.beatsPerBar === 4 ? 3 : 4 } : prev
                  )
                }
                className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-[11px] font-bold font-mono-cifra cursor-pointer"
              >
                {beatsPerBar}/4
              </button>

              {/* Speed */}
              <div className="hidden xs:inline-flex items-center gap-1">
                {[0.75, 1, 1.25].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => changeRate(r)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      playbackRate === r
                        ? 'bg-purple-600 text-white'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>

              {/* Transpose */}
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTransposeSteps((t) => t - 1)}
                  className="p-1 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-[11px] font-bold font-mono-cifra px-1">
                  Tom {transposeSteps > 0 ? `+${transposeSteps}` : transposeSteps}
                </span>
                <button
                  type="button"
                  onClick={() => setTransposeSteps((t) => t + 1)}
                  className="p-1 rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
