import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Heart,
  Plus,
  Music2,
  ListMusic,
  Edit3,
  Trash2,
  SlidersHorizontal,
  Globe,
  CloudDownload,
  CheckCircle2,
  Upload,
  FileText,
  ChevronDown,
  FileAudio,
  Loader2,
} from 'lucide-react';
import type { Song, Setlist } from '../types/cifra';
import { parseUploadedCifraFile, transposeKey } from '../utils/chords';

interface SongListProps {
  songs: Song[];
  setlists: Setlist[];
  isDark: boolean;
  onOpenSong: (songId: string) => void;
  onNewSong: () => void;
  onUploadSongFile: (data: {
    title: string;
    artist: string;
    originalKey: string;
    capo: number;
    content: string;
  }) => void;
  onTranscribeAudio: (file: File) => Promise<void>;
  onSearchOnline: () => void;
  onEditSong: (songId: string) => void;
  onDeleteSong: (songId: string) => void;
  onToggleFavorite: (songId: string) => void;
  onToggleOffline: (songId: string) => void;
  onMakeAllOffline: () => Promise<void> | void;
  onAddToSetlist: (songId: string, setlistId: string) => void;
}

export const SongList: React.FC<SongListProps> = ({
  songs,
  setlists,
  isDark,
  onOpenSong,
  onNewSong,
  onUploadSongFile,
  onTranscribeAudio,
  onSearchOnline,
  onEditSong,
  onDeleteSong,
  onToggleFavorite,
  onToggleOffline,
  onMakeAllOffline,
  onAddToSetlist,
}) => {
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyOffline, setOnlyOffline] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [setlistMenuSongId, setSetlistMenuSongId] = useState<string | null>(null);
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [showAudioModal, setShowAudioModal] = useState(false);
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const [isAnalyzingAudio, setIsAnalyzingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const newMenuRef = useRef<HTMLDivElement | null>(null);
  const filterMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showNewMenu && !showFilterMenu) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (showNewMenu && newMenuRef.current && !newMenuRef.current.contains(e.target as Node)) {
        setShowNewMenu(false);
      }
      if (
        showFilterMenu &&
        filterMenuRef.current &&
        !filterMenuRef.current.contains(e.target as Node)
      ) {
        setShowFilterMenu(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [showNewMenu, showFilterMenu]);

  const processAudioFile = async (file: File) => {
    setShowNewMenu(false);
    setAudioError(null);
    setIsAnalyzingAudio(true);
    try {
      await onTranscribeAudio(file);
      setShowAudioModal(false);
    } catch (err) {
      setAudioError(
        err instanceof Error
          ? err.message
          : 'Não foi possível ler este arquivo de áudio.'
      );
    } finally {
      setIsAnalyzingAudio(false);
    }
  };

  const handleAudioChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processAudioFile(file);
    e.target.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseUploadedCifraFile(file.name, String(reader.result || ''));
      onUploadSongFile(parsed);
    };
    reader.readAsText(file);
    e.target.value = '';
    setShowNewMenu(false);
  };

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    songs.forEach((s) => s.tags.forEach((t) => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }, [songs]);

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return songs.filter((song) => {
      if (onlyFavorites && !song.isFavorite) return false;
      if (onlyOffline && !song.isOffline) return false;
      if (selectedTag !== 'all' && !song.tags.includes(selectedTag)) return false;
      if (!q) return true;
      return (
        song.title.toLowerCase().includes(q) ||
        song.artist.toLowerCase().includes(q) ||
        song.originalKey.toLowerCase().includes(q) ||
        song.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [songs, query, onlyFavorites, onlyOffline, selectedTag]);

  return (
    <div className="space-y-6">
      {/* Modern Hero Banner */}
      <div
        className={`relative rounded-3xl border p-6 sm:p-7 ${
          isDark
            ? 'bg-gradient-to-br from-zinc-950 via-purple-950/35 to-zinc-950 border-purple-500/20'
            : 'bg-gradient-to-br from-white via-purple-50/75 to-violet-50/70 border-purple-200/70 shadow-sm'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Suas Cifras
            </h1>
            <p className={`text-sm mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
              {songs.length} {songs.length === 1 ? 'música salva' : 'músicas salvas'} •{' '}
              {songs.filter((s) => s.isFavorite).length} favoritas
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={onSearchOnline}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border font-semibold text-sm transition cursor-pointer ${
                isDark
                  ? 'border-purple-500/25 bg-purple-500/10 hover:bg-purple-500/20 text-white'
                  : 'border-purple-200 bg-white hover:bg-purple-50/60 text-zinc-800 shadow-xs'
              }`}
            >
              <Globe className="w-4 h-4 text-purple-400" />
              Buscar cifra online
            </button>
            <div ref={newMenuRef} className="relative">
              <input
                ref={uploadInputRef}
                type="file"
                accept=".txt,.cho,.pro,.chordpro,.crd,.md,text/plain"
                onChange={handleFileChange}
                className="sr-only"
              />
              <input
                ref={audioInputRef}
                id="audio-to-cifra-input"
                type="file"
                onChange={handleAudioChange}
                className="sr-only"
              />
              <button
                onClick={() => setShowNewMenu((v) => !v)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white font-semibold text-sm shadow-md shadow-purple-500/25 transition cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                Escrever ou colar cifra
                <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition ${showNewMenu ? 'rotate-180' : ''}`} />
              </button>

              {showNewMenu && (
                <div
                  className={`absolute left-0 sm:left-auto sm:right-0 mt-2 w-72 rounded-2xl border p-2 z-40 shadow-xl ${
                    isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewMenu(false);
                      onNewSong();
                    }}
                    className={`w-full text-left px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                      isDark ? 'hover:bg-purple-500/15 text-zinc-100' : 'hover:bg-purple-50 text-zinc-800'
                    }`}
                  >
                    <FileText className="w-5 h-5 text-purple-400 shrink-0" />
                    <div>
                      <p>Escrever ou colar cifra</p>
                      <p className="text-xs font-normal text-zinc-400">Abrir editor em branco</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className={`w-full text-left px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                      isDark ? 'hover:bg-purple-500/15 text-zinc-100' : 'hover:bg-purple-50 text-zinc-800'
                    }`}
                  >
                    <Upload className="w-5 h-5 text-purple-400 shrink-0" />
                    <div>
                      <p>Subir do dispositivo</p>
                      <p className="text-xs font-normal text-slate-400">Arquivo .txt, .cho, .pro, .md</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowNewMenu(false);
                      setShowAudioModal(true);
                    }}
                    className={`w-full text-left px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition cursor-pointer ${
                      isDark ? 'hover:bg-purple-500/15 text-zinc-100' : 'hover:bg-purple-50 text-zinc-800'
                    }`}
                  >
                    <FileAudio className="w-5 h-5 text-purple-400 shrink-0" />
                    <div>
                      <p>Transcrever áudio (MP3)</p>
                      <p className="text-xs font-normal text-slate-400">Detectar acordes e BPM</p>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por música, artista, tom ou tag..."
            className={`w-full pl-11 pr-4 py-3 rounded-2xl border text-sm outline-none transition ${
              isDark
                ? 'bg-zinc-950/90 border-white/10 text-white placeholder:text-zinc-500 focus:border-purple-500'
                : 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-purple-500 shadow-xs'
            }`}
          />
        </div>

        {/* Mobile Dropdown Filter Menu */}
        <div ref={filterMenuRef} className="relative sm:hidden">
          <button
            type="button"
            onClick={() => setShowFilterMenu((v) => !v)}
            className={`w-full px-4 py-2.5 rounded-2xl border text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
              isDark
                ? 'bg-zinc-900 border-white/10 text-zinc-100'
                : 'bg-white border-zinc-200 text-zinc-800 shadow-xs'
            }`}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-purple-400" />
              {onlyFavorites
                ? `Favoritas (${songs.filter((s) => s.isFavorite).length})`
                : onlyOffline
                ? `Offline (${songs.filter((s) => s.isOffline).length})`
                : `Todas as Cifras (${songs.length})`}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 transition ${showFilterMenu ? 'rotate-180' : ''}`}
            />
          </button>

          {showFilterMenu && (
            <div
              className={`absolute left-0 right-0 mt-2 rounded-2xl border p-2 z-30 shadow-xl space-y-1 ${
                isDark ? 'bg-zinc-950 border-purple-500/25' : 'bg-white border-zinc-200'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setOnlyFavorites(false);
                  setOnlyOffline(false);
                  setSelectedTag('all');
                  setShowFilterMenu(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
                  !onlyFavorites && !onlyOffline && selectedTag === 'all'
                    ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white'
                    : isDark
                    ? 'hover:bg-zinc-900 text-zinc-200'
                    : 'hover:bg-zinc-100 text-zinc-700'
                }`}
              >
                <span>Todas</span>
                <span className="text-xs opacity-80">{songs.length}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOnlyFavorites((v) => !v);
                  setOnlyOffline(false);
                  setShowFilterMenu(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
                  onlyFavorites
                    ? 'bg-rose-600 text-white'
                    : isDark
                    ? 'hover:bg-zinc-900 text-zinc-200'
                    : 'hover:bg-zinc-100 text-zinc-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Heart className={`w-4 h-4 ${onlyFavorites ? 'fill-white' : 'text-rose-400'}`} />
                  Favoritas
                </span>
                <span className="text-xs opacity-80">
                  {songs.filter((s) => s.isFavorite).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOnlyOffline((v) => !v);
                  setOnlyFavorites(false);
                  setShowFilterMenu(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition cursor-pointer ${
                  onlyOffline
                    ? 'bg-emerald-600 text-white'
                    : isDark
                    ? 'hover:bg-zinc-900 text-zinc-200'
                    : 'hover:bg-zinc-100 text-zinc-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className={`w-4 h-4 ${onlyOffline ? 'text-white' : 'text-emerald-400'}`} />
                  Offline
                </span>
                <span className="text-xs opacity-80">
                  {songs.filter((s) => s.isOffline).length}
                </span>
              </button>

              {songs.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await onMakeAllOffline();
                    setShowFilterMenu(false);
                  }}
                  disabled={songs.every((s) => s.isOffline)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition ${
                    songs.every((s) => s.isOffline)
                      ? 'text-emerald-400 bg-emerald-500/10 cursor-default'
                      : isDark
                      ? 'text-purple-300 bg-purple-500/15 hover:bg-purple-500/25 cursor-pointer'
                      : 'text-purple-700 bg-purple-50 hover:bg-purple-100 cursor-pointer'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <CloudDownload className="w-4 h-4" />
                    {songs.every((s) => s.isOffline) ? 'Tudo Offline ✓' : 'Deixar Tudo Offline'}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Desktop Quick Filters Grid */}
        <div className="hidden sm:grid sm:grid-cols-4 gap-2">
          <button
            onClick={() => {
              setOnlyFavorites(false);
              setOnlyOffline(false);
              setSelectedTag('all');
            }}
            className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              !onlyFavorites && !onlyOffline && selectedTag === 'all'
                ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                : isDark
                ? 'bg-zinc-900 border border-white/10 text-zinc-300 hover:bg-zinc-800'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            Todas ({songs.length})
          </button>

          <button
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              onlyFavorites
                ? 'bg-rose-600 text-white shadow-xs'
                : isDark
                ? 'bg-zinc-900 border border-white/10 text-zinc-300 hover:bg-zinc-800'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-white' : ''}`} />
            Favoritas ({songs.filter((s) => s.isFavorite).length})
          </button>

          <button
            onClick={() => setOnlyOffline((v) => !v)}
            className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              onlyOffline
                ? 'bg-emerald-600 text-white shadow-xs'
                : isDark
                ? 'bg-zinc-900 border border-white/10 text-zinc-300 hover:bg-zinc-800'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Offline ({songs.filter((s) => s.isOffline).length})
          </button>

          {songs.length > 0 && (
            <button
              type="button"
              onClick={onMakeAllOffline}
              disabled={songs.every((s) => s.isOffline)}
              className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                songs.every((s) => s.isOffline)
                  ? isDark
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-default'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                  : isDark
                  ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 cursor-pointer'
                  : 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 cursor-pointer'
              }`}
            >
              <CloudDownload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {songs.every((s) => s.isOffline) ? 'Tudo Offline ✓' : 'Tudo Offline'}
              </span>
            </button>
          )}
        </div>

        {/* Clean Category Select (replaces horizontal tag scroll) */}
        {allTags.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-400 shrink-0">Categoria:</span>
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className={`w-full sm:w-56 px-3 py-2 rounded-xl border text-xs font-semibold outline-none cursor-pointer ${
                isDark
                  ? 'bg-zinc-900 border-white/10 text-zinc-200'
                  : 'bg-white border-zinc-200 text-zinc-700'
              }`}
            >
              <option value="all">Todas as categorias</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Song Grid */}
      {filteredSongs.length === 0 ? (
        <div
          className={`rounded-2xl border p-10 text-center ${
            isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <Music2 className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-slate-600' : 'text-slate-300'}`} />
          <p className="font-semibold text-base">Nenhuma cifra encontrada</p>
          <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Tente outro termo de busca ou adicione uma nova cifra agora mesmo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredSongs.map((song) => {
            const currentKey = transposeKey(song.originalKey, song.transposeSteps, song.preferFlats);
            const isMenuOpen = setlistMenuSongId === song.id;

            return (
              <div
                key={song.id}
                onClick={() => onOpenSong(song.id)}
                className={`group relative rounded-2xl border p-4.5 transition duration-200 hover:-translate-y-0.5 cursor-pointer ${
                  isDark
                    ? 'bg-zinc-950/80 border-white/10 hover:border-purple-500/60 hover:bg-zinc-900/90'
                    : 'bg-white border-zinc-200/90 hover:border-purple-400 shadow-xs hover:shadow-md'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  {/* Main song info */}
                  <div className="flex-1 text-left min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-base truncate group-hover:text-purple-400 transition">
                        {song.title}
                      </h3>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold font-mono-cifra ${
                          isDark
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            : 'bg-purple-50 text-purple-700 border border-purple-200'
                        }`}
                      >
                        Tom: {currentKey}
                      </span>
                      {song.capo > 0 && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${
                            isDark
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          Capo {song.capo}ª
                        </span>
                      )}
                      {song.isOffline && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            isDark
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Offline
                        </span>
                      )}
                    </div>

                    <p className={`text-sm mt-0.5 truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {song.artist}
                      {song.bpm ? ` • ${song.bpm} BPM` : ''}
                    </p>

                    {song.tags.length > 0 && (
                      <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
                        {song.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                              isDark
                                ? 'bg-slate-800 text-slate-300'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-end gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10"
                  >
                    <button
                      onClick={() => onToggleOffline(song.id)}
                      title={song.isOffline ? 'Disponível offline (clique para remover)' : 'Deixar cifra offline'}
                      className={`p-2.5 rounded-xl transition cursor-pointer ${
                        song.isOffline
                          ? 'text-emerald-500 hover:bg-emerald-500/10'
                          : isDark
                          ? 'text-slate-500 hover:text-emerald-400 hover:bg-slate-800'
                          : 'text-slate-400 hover:text-emerald-600 hover:bg-slate-100'
                      }`}
                    >
                      {song.isOffline ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <CloudDownload className="w-5 h-5" />
                      )}
                    </button>

                    <button
                      onClick={() => onToggleFavorite(song.id)}
                      title={song.isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
                      className={`p-2.5 rounded-xl transition cursor-pointer ${
                        song.isFavorite
                          ? 'text-rose-500 hover:bg-rose-500/10'
                          : isDark
                          ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                          : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Heart className={`w-5 h-5 ${song.isFavorite ? 'fill-rose-500' : ''}`} />
                    </button>

                    <div className="relative">
                      <button
                        onClick={() => setSetlistMenuSongId(isMenuOpen ? null : song.id)}
                        title="Adicionar a um repertório"
                        className={`p-2.5 rounded-xl transition cursor-pointer ${
                          isDark
                            ? 'text-slate-400 hover:text-purple-400 hover:bg-slate-800'
                            : 'text-slate-400 hover:text-purple-600 hover:bg-slate-100'
                        }`}
                      >
                        <ListMusic className="w-5 h-5" />
                      </button>

                      {isMenuOpen && (
                        <div
                          className={`absolute right-0 mt-1 w-56 rounded-xl border p-1.5 z-30 shadow-xl ${
                            isDark
                              ? 'bg-slate-900 border-slate-700'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="px-2.5 py-1.5 text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                            <SlidersHorizontal className="w-3 h-3" />
                            Adicionar ao Repertório
                          </div>
                          {setlists.length === 0 ? (
                            <p className="px-2.5 py-2 text-xs text-slate-400">
                              Nenhum repertório criado ainda.
                            </p>
                          ) : (
                            setlists.map((sl) => {
                              const alreadyIn = sl.songIds.includes(song.id);
                              return (
                                <button
                                  key={sl.id}
                                  disabled={alreadyIn}
                                  onClick={() => {
                                    onAddToSetlist(song.id, sl.id);
                                    setSetlistMenuSongId(null);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition ${
                                    alreadyIn
                                      ? 'opacity-50 cursor-default'
                                      : isDark
                                      ? 'hover:bg-slate-800 cursor-pointer'
                                      : 'hover:bg-slate-100 cursor-pointer'
                                  }`}
                                >
                                  <span className="truncate">{sl.name}</span>
                                  {alreadyIn && <span className="text-[10px] text-blue-500">Já está</span>}
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => onEditSong(song.id)}
                      title="Editar cifra"
                      className={`p-2.5 rounded-xl transition cursor-pointer ${
                        isDark
                          ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Edit3 className="w-5 h-5" />
                    </button>

                    <button
                      onClick={() => {
                        if (window.confirm(`Excluir "${song.title}"?`)) {
                          onDeleteSong(song.id);
                        }
                      }}
                      title="Excluir cifra"
                      className={`p-2.5 rounded-xl transition cursor-pointer ${
                        isDark
                          ? 'text-slate-500 hover:text-rose-400 hover:bg-slate-800'
                          : 'text-slate-400 hover:text-rose-600 hover:bg-slate-100'
                      }`}
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Transcribe Audio to Cifra Modal */}
      {showAudioModal && (
        <div
          onClick={() => !isAnalyzingAudio && setShowAudioModal(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-3xl border p-6 space-y-4 shadow-2xl ${
              isDark ? 'bg-zinc-950 border-purple-500/25 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
                  <FileAudio className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-base">Transcrever Áudio para Cifra</h2>
                  <p className="text-xs text-zinc-400">Detecta os acordes e o BPM da música</p>
                </div>
              </div>
              {!isAnalyzingAudio && (
                <button
                  type="button"
                  onClick={() => setShowAudioModal(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  Fechar
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingAudio(true);
              }}
              onDragLeave={() => setIsDraggingAudio(false)}
              onDrop={async (e) => {
                e.preventDefault();
                setIsDraggingAudio(false);
                const droppedFile = e.dataTransfer.files?.[0];
                if (droppedFile) {
                  await processAudioFile(droppedFile);
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${
                isDraggingAudio
                  ? 'border-purple-400 bg-purple-500/15'
                  : isDark
                  ? 'border-white/15 bg-zinc-900/60 hover:border-purple-500/50'
                  : 'border-zinc-300 bg-zinc-50 hover:border-purple-400'
              }`}
            >
              {isAnalyzingAudio ? (
                <div className="flex flex-col items-center gap-2.5 py-2">
                  <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                  <p className="text-sm font-semibold">Detectando acordes e BPM...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <FileAudio className="w-9 h-9 text-purple-400" />
                  <div>
                    <p className="text-sm font-semibold">Arraste o áudio (MP3, WAV) para cá</p>
                    <p className="text-xs text-zinc-400 mt-0.5">ou clique abaixo para escolher no dispositivo</p>
                  </div>
                  <label
                    htmlFor="audio-to-cifra-input"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-xs font-semibold shadow-sm cursor-pointer inline-block"
                  >
                    Escolher arquivo de áudio
                  </label>
                </div>
              )}
            </div>
            {audioError && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                {audioError}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
