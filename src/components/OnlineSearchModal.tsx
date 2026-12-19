import React, { useEffect, useRef, useState } from 'react';
import {
  Globe,
  Search,
  X,
  Download,
  Loader2,
  Link2,
  CheckCircle2,
  AlertCircle,
  Star,
} from 'lucide-react';
import { detectKeyFromContent } from '../utils/chords';
import { estimateRhythmMetadata } from '../utils/rhythmEstimator';

interface SearchResult {
  title: string;
  artist: string;
  url: string;
  artwork?: string;
  available: boolean;
  isBest?: boolean;
}

export interface ImportedSongPayload {
  title: string;
  artist: string;
  originalKey: string;
  capo: number;
  bpm: number;
  timeSignature: string;
  content: string;
  notes: string;
  tags: string[];
}

interface OnlineSearchModalProps {
  isDark: boolean;
  onClose: () => void;
  onImportSong: (song: ImportedSongPayload) => void;
}

export const OnlineSearchModal: React.FC<OnlineSearchModalProps> = ({
  isDark,
  onClose,
  onImportSong,
}) => {
  const [mode, setMode] = useState<'search' | 'url'>('search');
  const [query, setQuery] = useState('');
  const [directUrl, setDirectUrl] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [importingUrl, setImportingUrl] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  const runSearch = async (searchText: string) => {
    const trimmed = searchText.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setHasSearched(false);
      setIsSearching(false);
      return;
    }

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setIsSearching(true);
    setError(null);
    setHasSearched(true);

    try {
      const res = await fetch(`/api/cifra/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('Falha na busca.');
      const data = (await res.json()) as { results?: SearchResult[]; error?: string };
      if (data.error) throw new Error(data.error);
      setResults(data.results ?? []);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Erro ao buscar cifras online.');
      setResults([]);
    } finally {
      if (searchAbortRef.current === controller) {
        setIsSearching(false);
      }
    }
  };

  useEffect(() => {
    if (mode !== 'search') return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    const timer = window.setTimeout(() => {
      runSearch(trimmed);
    }, 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, mode]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(query);
  };

  const handleImport = async (targetUrl: string) => {
    if (!targetUrl.trim()) return;
    setImportingUrl(targetUrl);
    setError(null);

    try {
      const res = await fetch(`/api/cifra/import?url=${encodeURIComponent(targetUrl.trim())}`);
      const data = (await res.json()) as {
        title?: string;
        artist?: string;
        originalKey?: string;
        capo?: number;
        genre?: string;
        content?: string;
        sourceUrl?: string;
        error?: string;
      };

      if (!res.ok || data.error || !data.content) {
        throw new Error(data.error || 'Não foi possível importar esta cifra.');
      }

      const detectedKey = data.originalKey || detectKeyFromContent(data.content);
      const rhythm = estimateRhythmMetadata(
        data.content,
        data.genre,
        data.title,
        data.artist
      );
      const tags = data.genre ? ['Importada', data.genre] : ['Importada'];

      onImportSong({
        title: data.title || 'Cifra Importada',
        artist: data.artist || 'Artista',
        originalKey: detectedKey,
        capo: data.capo || 0,
        bpm: rhythm.bpm,
        timeSignature: rhythm.timeSignature,
        content: data.content,
        notes: '',
        tags,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar cifra.');
    } finally {
      setImportingUrl(null);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Modal Header */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between gap-3 ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base sm:text-lg leading-tight">
                Buscar Cifra na Internet
              </h2>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Encontre músicas online e importe direto para o seu repertório
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className={`px-6 pt-3 pb-2 border-b flex items-center gap-2 ${
            isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-100 bg-slate-50/70'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setMode('search');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              mode === 'search'
                ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                : isDark
                ? 'text-zinc-400 hover:bg-zinc-800'
                : 'text-zinc-600 hover:bg-zinc-200/60'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Buscar por Nome
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('url');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              mode === 'url'
                ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs'
                : isDark
                ? 'text-zinc-400 hover:bg-zinc-800'
                : 'text-zinc-600 hover:bg-zinc-200/60'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Colar Link (URL)
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {mode === 'search' ? (
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Digite o nome da música ou artista (ex: Trem Bala, Djavan)..."
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none transition ${
                    isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500 focus:border-blue-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={isSearching}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer shrink-0 shadow-sm shadow-purple-500/20"
              >
                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Buscar
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleImport(directUrl);
              }}
              className="space-y-3"
            >
              <label className="block text-xs font-semibold text-slate-400">
                Cole o link de uma cifra (ex: Cifra Club)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  autoFocus
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="https://www.cifraclub.com.br/artista/musica/"
                  className={`flex-1 px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
                    isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-500 focus:border-blue-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                  }`}
                />
                <button
                  type="submit"
                  disabled={Boolean(importingUrl)}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer shrink-0"
                >
                  {importingUrl ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Importar
                </button>
              </div>
            </form>
          )}

          {/* Error Banner */}
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 px-4 py-3 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Search Results */}
          {mode === 'search' && (
            <div className="space-y-2">
              {isSearching && (
                <div className="py-10 text-center text-sm text-slate-400 flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                  <span>Buscando cifras disponíveis na internet...</span>
                </div>
              )}

              {!isSearching && hasSearched && results.length === 0 && !error && (
                <div className="py-8 text-center text-sm text-slate-400">
                  Nenhuma cifra encontrada com esse termo. Tente digitar o nome da música + artista.
                </div>
              )}

              {!isSearching &&
                results.map((item) => {
                  const isImporting = importingUrl === item.url;
                  return (
                    <div
                      key={item.url}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!importingUrl) handleImport(item.url);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && !importingUrl) {
                          e.preventDefault();
                          handleImport(item.url);
                        }
                      }}
                      className={`rounded-2xl border p-4 space-y-3.5 transition cursor-pointer active:scale-[0.99] ${
                        item.isBest
                          ? isDark
                            ? 'bg-purple-500/10 border-purple-500/50 hover:border-purple-400 shadow-md shadow-purple-500/10'
                            : 'bg-purple-50/80 border-purple-400 hover:border-purple-500 shadow-sm'
                          : isDark
                          ? 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                          : 'bg-slate-50/70 border-slate-200 hover:border-purple-300'
                      }`}
                    >
                      {/* Top Status Row */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        {item.isBest ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-xs">
                            <Star className="w-3 h-3 fill-white shrink-0" />
                            Melhor versão — Mais buscada e baixada
                          </span>
                        ) : (
                          <span />
                        )}

                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          Cifra pronta
                        </span>
                      </div>

                      {/* Song Info + Action Row */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {item.artwork ? (
                            <img
                              src={item.artwork}
                              alt={item.title}
                              className="w-14 h-14 rounded-2xl object-cover shrink-0 bg-slate-800 shadow-sm"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl bg-purple-600/15 text-purple-400 flex items-center justify-center shrink-0">
                              <Globe className="w-6 h-6" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-base leading-snug truncate">{item.title}</p>
                            <p className={`text-sm truncate mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {item.artist}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={Boolean(importingUrl)}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleImport(item.url);
                          }}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition shrink-0 bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 disabled:opacity-60 text-white cursor-pointer shadow-sm shadow-purple-500/25"
                        >
                          {isImporting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                          {item.isBest ? 'Baixar Melhor Versão' : 'Importar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
