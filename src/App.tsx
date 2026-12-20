import { useEffect, useRef, useState } from 'react';
import {
  Music2,
  ListMusic,
  Sun,
  Moon,
  Guitar,
  Piano,
  WifiOff,
  User,
  CloudDownload,
  BookOpen,
  ChevronDown,
  Menu,
  X,
  Check,
  PlayCircle,
} from 'lucide-react';
import type { ActiveView, AppSettings, Folder, Setlist, Song, UserProfile } from './types/cifra';
import { SAMPLE_SETLISTS, SAMPLE_SONGS } from './data/sampleSongs';
import {
  saveOfflineSong,
  saveAllOfflineSongs,
  removeOfflineSong,
  getAllOfflineSongs,
} from './utils/offlineStorage';
import { generateLeadSheetFromCifra } from './utils/melody';
import { transcribeAudioToChords } from './utils/audioAnalyzer';
import { SongList } from './components/SongList';
import { SetlistManager } from './components/SetlistManager';
import { CifraViewer } from './components/CifraViewer';
import { CifraEditor } from './components/CifraEditor';
import { SettingsBackupModal } from './components/SettingsBackupModal';
import { OnlineSearchModal, type ImportedSongPayload } from './components/OnlineSearchModal';
import { ProfileView } from './components/ProfileView';
import { ChordDictionaryView } from './components/ChordDictionaryView';
import { SyncPlayerView } from './components/SyncPlayerView';
import { type ChordCategoryId } from './utils/chordDiagrams';
import {
  getDictionaryCategoriesForInstrument,
  INSTRUMENT_OPTIONS,
  isCategoryAvailableForInstrument,
} from './utils/instrumentChords';

const STORAGE_SONGS = 'cifra_no_bolso_songs_v1';
const STORAGE_SETLISTS = 'cifra_no_bolso_setlists_v1';
const STORAGE_FOLDERS = 'cifra_no_bolso_folders_v1';
const STORAGE_SETTINGS = 'cifra_no_bolso_settings_v2';
const STORAGE_PROFILE = 'cifra_no_bolso_profile_v1';

const DEFAULT_FOLDERS: Folder[] = [];

const DEFAULT_PROFILE: UserProfile = {
  name: 'Músico',
  email: 'musico@cifranobolso.app',
  avatarUrl: '',
  instrument: 'Violão, Sax & Flauta',
};

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  fontSize: 16,
  columns: 1,
  showChords: true,
  showChordDiagramsBar: true,
  showNotes: true,
  scrollSpeed: 3,
  wakeLockEnabled: true,
  instrumentMode: 'guitar',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function App() {
  const [songs, setSongs] = useState<Song[]>(() => {
    const loaded = loadFromStorage(STORAGE_SONGS, SAMPLE_SONGS);
    const sampleMelodyMap = new Map(
      SAMPLE_SONGS.filter((s) => s.melody).map((s) => [s.id, s.melody!])
    );
    return loaded.map((s) =>
      !s.melody && sampleMelodyMap.has(s.id) ? { ...s, melody: sampleMelodyMap.get(s.id) } : s
    );
  });
  const [setlists, setSetlists] = useState<Setlist[]>(() =>
    loadFromStorage(STORAGE_SETLISTS, SAMPLE_SETLISTS).map((sl) =>
      sl.folderId === 'folder-favorites' || sl.folderId === 'folder-offline'
        ? { ...sl, folderId: null }
        : sl
    )
  );
  const [folders, setFolders] = useState<Folder[]>(() =>
    loadFromStorage(STORAGE_FOLDERS, DEFAULT_FOLDERS)
      .filter((f) => f.id !== 'folder-favorites' && f.id !== 'folder-offline')
      .map((f) =>
        f.parentId === 'folder-favorites' || f.parentId === 'folder-offline'
          ? { ...f, parentId: null }
          : f
      )
  );
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadFromStorage(STORAGE_SETTINGS, DEFAULT_SETTINGS)
  );
  const [profile, setProfile] = useState<UserProfile>(() =>
    loadFromStorage(STORAGE_PROFILE, DEFAULT_PROFILE)
  );

  const [activeView, setActiveView] = useState<ActiveView>('library');
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [editingSongId, setEditingSongId] = useState<string | null>(null);
  const [prefilledEditorData, setPrefilledEditorData] = useState<{
    title: string;
    artist: string;
    originalKey: string;
    capo: number;
    content: string;
  } | null>(null);
  const [activeSetlistId, setActiveSetlistId] = useState<string | null>(null);
  const [setlistIndex, setSetlistIndex] = useState<number>(0);
  const [viewerInitialTab, setViewerInitialTab] = useState<'cifra' | 'partitura'>('cifra');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showOnlineSearch, setShowOnlineSearch] = useState(false);
  const [dictionaryCategory, setDictionaryCategory] = useState<ChordCategoryId>('apostila-1-1');
  const [showDictionaryMenu, setShowDictionaryMenu] = useState(false);
  const [showInstrumentMenu, setShowInstrumentMenu] = useState(false);
  const [showMobileNavMenu, setShowMobileNavMenu] = useState(false);
  const [showMobileDictSubmenu, setShowMobileDictSubmenu] = useState(false);
  const desktopDictMenuRef = useRef<HTMLDivElement | null>(null);
  const instrumentMenuRef = useRef<HTMLDivElement | null>(null);
  const mobileNavMenuRef = useRef<HTMLDivElement | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const isDark = settings.theme === 'dark';

  useEffect(() => {
    if (!showDictionaryMenu && !showMobileNavMenu && !showInstrumentMenu) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (
        showDictionaryMenu &&
        desktopDictMenuRef.current &&
        !desktopDictMenuRef.current.contains(e.target as Node)
      ) {
        setShowDictionaryMenu(false);
      }
      if (
        showInstrumentMenu &&
        instrumentMenuRef.current &&
        !instrumentMenuRef.current.contains(e.target as Node)
      ) {
        setShowInstrumentMenu(false);
      }
      if (
        showMobileNavMenu &&
        mobileNavMenuRef.current &&
        !mobileNavMenuRef.current.contains(e.target as Node)
      ) {
        setShowMobileNavMenu(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [showDictionaryMenu, showMobileNavMenu, showInstrumentMenu]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Merge any songs saved in IndexedDB offline store on startup
  useEffect(() => {
    getAllOfflineSongs().then((offlineSongs) => {
      if (offlineSongs.length === 0) return;
      setSongs((prev) => {
        const map = new Map(prev.map((s) => [s.id, s]));
        let changed = false;
        for (const os of offlineSongs) {
          const existing = map.get(os.id);
          if (!existing) {
            map.set(os.id, { ...os, isOffline: true });
            changed = true;
          } else if (!existing.isOffline) {
            map.set(os.id, { ...existing, isOffline: true });
            changed = true;
          }
        }
        return changed ? Array.from(map.values()) : prev;
      });
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SONGS, JSON.stringify(songs));
    } catch {
      // Ignore quota errors
    }
  }, [songs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETLISTS, JSON.stringify(setlists));
    } catch {
      // Ignore quota errors
    }
  }, [setlists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FOLDERS, JSON.stringify(folders));
    } catch {
      // Ignore quota errors
    }
  }, [folders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  const selectedSong = songs.find((s) => s.id === selectedSongId) ?? null;
  const editingSong = songs.find((s) => s.id === editingSongId) ?? null;
  const activeSetlist = setlists.find((sl) => sl.id === activeSetlistId) ?? null;
  const activeSetlistSongs = activeSetlist
    ? activeSetlist.songIds
        .map((id) => songs.find((s) => s.id === id))
        .filter((s): s is Song => Boolean(s))
    : [];

  const handleUpdateSettings = (updated: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...updated }));
  };

  const handleOpenSong = (songId: string) => {
    setActiveSetlistId(null);
    setSelectedSongId(songId);
    setViewerInitialTab('cifra');
    setActiveView('viewer');
  };

  const handlePlaySetlist = (setlistId: string, startIndex = 0) => {
    const sl = setlists.find((s) => s.id === setlistId);
    if (!sl || sl.songIds.length === 0) return;
    const targetId = sl.songIds[startIndex] ?? sl.songIds[0];
    setActiveSetlistId(setlistId);
    setSetlistIndex(startIndex);
    setSelectedSongId(targetId);
    setActiveView('viewer');
  };

  const handleNavigateSetlist = (newIndex: number) => {
    if (!activeSetlist || newIndex < 0 || newIndex >= activeSetlistSongs.length) return;
    setSetlistIndex(newIndex);
    setSelectedSongId(activeSetlistSongs[newIndex].id);
  };

  const handleToggleFavorite = (songId: string) => {
    setSongs((prev) =>
      prev.map((s) => (s.id === songId ? { ...s, isFavorite: !s.isFavorite } : s))
    );
  };

  const handleToggleOffline = (songId: string) => {
    setSongs((prev) =>
      prev.map((s) => {
        if (s.id !== songId) return s;
        const nextOffline = !s.isOffline;
        const updatedSong = { ...s, isOffline: nextOffline };
        if (nextOffline) {
          saveOfflineSong(updatedSong);
        } else {
          removeOfflineSong(songId);
        }
        return updatedSong;
      })
    );
  };

  const handleMakeAllOffline = async () => {
    const updated = songs.map((s) => ({ ...s, isOffline: true }));
    setSongs(updated);
    await saveAllOfflineSongs(updated);
  };

  const handleUpdateSong = (songId: string, updated: Partial<Song>) => {
    setSongs((prev) =>
      prev.map((s) =>
        s.id === songId ? { ...s, ...updated, updatedAt: new Date().toISOString() } : s
      )
    );
  };

  const handleSaveEditor = (
    data: Omit<Song, 'id' | 'createdAt' | 'updatedAt' | 'transposeSteps' | 'isFavorite'>
  ) => {
    const now = new Date().toISOString();
    if (editingSong) {
      setSongs((prev) =>
        prev.map((s) =>
          s.id === editingSong.id ? { ...s, ...data, updatedAt: now } : s
        )
      );
      setSelectedSongId(editingSong.id);
    } else {
      const newSong: Song = {
        ...data,
        id: `song-${Date.now()}`,
        transposeSteps: 0,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
      };
      setSongs((prev) => [newSong, ...prev]);
      setSelectedSongId(newSong.id);
    }
    setEditingSongId(null);
    setPrefilledEditorData(null);
    setActiveView('viewer');
  };

  const handleDeleteSong = (songId: string) => {
    setSongs((prev) => prev.filter((s) => s.id !== songId));
    setSetlists((prev) =>
      prev.map((sl) => ({
        ...sl,
        songIds: sl.songIds.filter((id) => id !== songId),
      }))
    );
    if (selectedSongId === songId) {
      setSelectedSongId(null);
      setActiveView('library');
    }
  };

  const handleCreateSetlist = (
    name: string,
    date: string,
    description: string,
    folderId: string | null = null
  ) => {
    const now = new Date().toISOString();
    const newSetlist: Setlist = {
      id: `setlist-${Date.now()}`,
      name,
      date,
      description,
      folderId,
      songIds: [],
      createdAt: now,
      updatedAt: now,
    };
    setSetlists((prev) => [newSetlist, ...prev]);
  };

  const handleCreateFolder = (name: string, parentId: string | null = null): string => {
    const id = `folder-${Date.now()}`;
    const newFolder: Folder = {
      id,
      name,
      parentId,
      isSystem: false,
      createdAt: new Date().toISOString(),
    };
    setFolders((prev) => [...prev, newFolder]);
    return id;
  };

  const handleDeleteFolder = (folderId: string) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target || target.isSystem) return;
    // Move child folders and setlists up to parentId so nothing is lost
    setFolders((prev) =>
      prev
        .filter((f) => f.id !== folderId)
        .map((f) => (f.parentId === folderId ? { ...f, parentId: target.parentId } : f))
    );
    setSetlists((prev) =>
      prev.map((sl) => (sl.folderId === folderId ? { ...sl, folderId: target.parentId } : sl))
    );
    setSongs((prev) =>
      prev.map((s) =>
        s.folderIds?.includes(folderId)
          ? { ...s, folderIds: s.folderIds.filter((id) => id !== folderId) }
          : s
      )
    );
  };

  const handleMoveSetlistToFolder = (setlistId: string, folderId: string | null) => {
    setSetlists((prev) =>
      prev.map((sl) =>
        sl.id === setlistId
          ? { ...sl, folderId, updatedAt: new Date().toISOString() }
          : sl
      )
    );
  };

  const handleDeleteSetlist = (setlistId: string) => {
    setSetlists((prev) => prev.filter((sl) => sl.id !== setlistId));
    if (activeSetlistId === setlistId) {
      setActiveSetlistId(null);
    }
  };

  const handleUpdateSetlistSongs = (setlistId: string, songIds: string[]) => {
    setSetlists((prev) =>
      prev.map((sl) =>
        sl.id === setlistId
          ? { ...sl, songIds, updatedAt: new Date().toISOString() }
          : sl
      )
    );
  };

  const handleAddToSetlist = (songId: string, setlistId: string) => {
    setSetlists((prev) =>
      prev.map((sl) =>
        sl.id === setlistId && !sl.songIds.includes(songId)
          ? { ...sl, songIds: [...sl.songIds, songId], updatedAt: new Date().toISOString() }
          : sl
      )
    );
  };

  const handleToggleSongFolder = (songId: string, folderId: string) => {
    if (folderId === 'folder-favorites') {
      handleToggleFavorite(songId);
      return;
    }
    if (folderId === 'folder-offline') {
      handleToggleOffline(songId);
      return;
    }
    setSongs((prev) =>
      prev.map((s) => {
        if (s.id !== songId) return s;
        const current = s.folderIds ?? [];
        const exists = current.includes(folderId);
        const updatedSong: Song = {
          ...s,
          folderIds: exists ? current.filter((id) => id !== folderId) : [...current, folderId],
          updatedAt: new Date().toISOString(),
        };
        if (updatedSong.isOffline) {
          void saveOfflineSong(updatedSong);
        }
        return updatedSong;
      })
    );
  };

  const handleImportOnlineSong = (payload: ImportedSongPayload) => {
    const now = new Date().toISOString();
    const newSong: Song = {
      id: `song-${Date.now()}`,
      title: payload.title,
      artist: payload.artist,
      originalKey: payload.originalKey || 'C',
      transposeSteps: 0,
      capo: payload.capo || 0,
      bpm: 90,
      tags: payload.tags,
      notes: payload.notes,
      content: payload.content,
      melody: generateLeadSheetFromCifra(payload.content) || undefined,
      isFavorite: false,
      isOffline: true,
      createdAt: now,
      updatedAt: now,
    };
    saveOfflineSong(newSong);
    setSongs((prev) => [newSong, ...prev]);
    setShowOnlineSearch(false);
    setActiveSetlistId(null);
    setSelectedSongId(newSong.id);
    setViewerInitialTab('cifra');
    setActiveView('viewer');
  };

  const handleTranscribeAudio = async (file: File) => {
    const result = await transcribeAudioToChords(file);
    const now = new Date().toISOString();
    const newSong: Song = {
      id: `song-${Date.now()}`,
      title: result.title,
      artist: result.artist,
      originalKey: result.originalKey,
      transposeSteps: 0,
      capo: 0,
      bpm: result.bpm,
      tags: ['Áudio', 'Transcrita'],
      notes: `Acordes e BPM detectados automaticamente (${result.durationSec}s).`,
      content: result.content,
      melody: result.melody,
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    };
    setSongs((prev) => [newSong, ...prev]);
    setActiveSetlistId(null);
    setSelectedSongId(newSong.id);
    setViewerInitialTab('cifra');
    setActiveView('viewer');
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isDark ? 'bg-app-dark text-slate-100' : 'bg-app-light text-slate-900'
      }`}
    >
      {/* Top Navbar */}
      <header
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        className={`no-print border-b sticky top-0 z-30 backdrop-blur-xl ${
          isDark
            ? 'bg-slate-950/75 border-white/10'
            : 'bg-white/75 border-slate-200/80'
        }`}
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-4 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <button
            onClick={() => {
              setActiveSetlistId(null);
              setActiveView('library');
            }}
            className="flex items-center gap-2 sm:gap-2.5 shrink-0 cursor-pointer group"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-gradient-to-br from-purple-600 via-violet-600 to-fuchsia-600 flex items-center justify-center text-white shadow-md shadow-purple-500/30 group-hover:scale-105 transition shrink-0">
              <Guitar className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <span className="font-display font-extrabold text-[15px] sm:text-lg tracking-tight whitespace-nowrap">
              Cifra{' '}
              <span className="bg-gradient-to-r from-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
                no Bolso
              </span>
            </span>
          </button>

          {/* Desktop Navigation (Segmented Pill) */}
          <nav
            className={`hidden sm:flex items-center gap-1 p-1 rounded-2xl border ${
              isDark
                ? 'bg-zinc-900/80 border-purple-500/20'
                : 'bg-purple-50/80 border-purple-200/70'
            }`}
          >
            <button
              onClick={() => {
                setActiveSetlistId(null);
                setActiveView('library');
              }}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                activeView === 'library'
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-500/30'
                  : isDark
                  ? 'text-zinc-300 hover:text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <Music2 className="w-4 h-4" />
              Cifras
            </button>

            <button
              onClick={() => {
                setActiveSetlistId(null);
                setActiveView('setlists');
              }}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                activeView === 'setlists'
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-500/30'
                  : isDark
                  ? 'text-zinc-300 hover:text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <ListMusic className="w-4 h-4" />
              Repertórios
            </button>

            <button
              onClick={() => {
                setActiveSetlistId(null);
                setActiveView('player');
              }}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                activeView === 'player'
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-500/30'
                  : isDark
                  ? 'text-zinc-300 hover:text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <PlayCircle className="w-4 h-4" />
              Player Sync
            </button>

            <div ref={desktopDictMenuRef} className="relative">
              <button
                onClick={() => setShowDictionaryMenu((v) => !v)}
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  activeView === 'dictionary' || showDictionaryMenu
                    ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-500/30'
                    : isDark
                    ? 'text-zinc-300 hover:text-white'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                Dicionário de Acordes
                <ChevronDown
                  className={`w-3.5 h-3.5 transition ${showDictionaryMenu ? 'rotate-180' : ''}`}
                />
              </button>

              {showDictionaryMenu && (
                <div
                  className={`absolute left-0 mt-2 w-72 max-h-[65vh] overflow-y-auto rounded-2xl border p-2 z-50 shadow-2xl space-y-1 ${
                    isDark ? 'bg-zinc-950 border-purple-500/30' : 'bg-white border-zinc-200'
                  }`}
                >
                  {getDictionaryCategoriesForInstrument(settings.instrumentMode ?? 'guitar').map((cat) => {
                    const isSelected = activeView === 'dictionary' && dictionaryCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setActiveSetlistId(null);
                          setDictionaryCategory(cat.id);
                          setActiveView('dictionary');
                          setShowDictionaryMenu(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl transition cursor-pointer ${
                          isSelected
                            ? 'bg-purple-600 text-white'
                            : isDark
                            ? 'hover:bg-zinc-900 text-zinc-200'
                            : 'hover:bg-purple-50 text-zinc-800'
                        }`}
                      >
                        <p className="text-xs font-bold">{cat.label}</p>
                        <p
                          className={`text-[11px] ${
                            isSelected ? 'text-purple-100' : 'text-zinc-400'
                          }`}
                        >
                          {cat.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              onClick={() => {
                setActiveSetlistId(null);
                setActiveView('profile');
              }}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                activeView === 'profile'
                  ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm shadow-purple-500/30'
                  : isDark
                  ? 'text-zinc-300 hover:text-white'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              <User className="w-4 h-4" />
              Perfil
            </button>
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isOnline && (
              <span className="hidden xs:inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400">
                <WifiOff className="w-3 h-3" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}
            <div className="relative" ref={instrumentMenuRef}>
              <button
                type="button"
                onClick={() => setShowInstrumentMenu((prev) => !prev)}
                title="Escolher instrumento (Violão, Teclado, Ukulele, Cavaquinho, Bandolim)"
                className={`inline-flex items-center justify-center gap-1 h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl transition cursor-pointer text-xs font-bold ${
                  (settings.instrumentMode ?? 'guitar') !== 'guitar'
                    ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-md shadow-purple-500/40 ring-2 ring-purple-400/60'
                    : isDark
                    ? 'hover:bg-white/10 text-slate-300'
                    : 'hover:bg-slate-100 text-slate-600'
                }`}
              >
                <Piano className="w-4.5 h-4.5 shrink-0" />
                <span className="hidden md:inline">
                  {INSTRUMENT_OPTIONS.find(
                    (opt) => opt.id === (settings.instrumentMode ?? 'guitar')
                  )?.shortLabel ?? 'Teclado'}
                </span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${
                    showInstrumentMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showInstrumentMenu && (
                <div
                  className={`absolute right-0 mt-2 w-60 rounded-2xl border shadow-2xl p-1.5 z-50 ${
                    isDark
                      ? 'bg-zinc-950 border-white/15 text-zinc-100'
                      : 'bg-white border-zinc-200 text-zinc-900'
                  }`}
                >
                  <div className="px-3 py-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-purple-400">
                      Instrumento
                    </p>
                  </div>
                  {INSTRUMENT_OPTIONS.map((inst) => {
                    const active = (settings.instrumentMode ?? 'guitar') === inst.id;
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => {
                          handleUpdateSettings({ instrumentMode: inst.id });
                          if (!isCategoryAvailableForInstrument(dictionaryCategory, inst.id)) {
                            setDictionaryCategory('apostila-1-1');
                          }
                          setShowInstrumentMenu(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition cursor-pointer ${
                          active
                            ? 'bg-purple-600 text-white shadow-xs'
                            : isDark
                            ? 'hover:bg-zinc-800/80 text-zinc-200'
                            : 'hover:bg-zinc-100 text-zinc-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {inst.id === 'guitar' ? (
                            <Guitar className="w-4 h-4 shrink-0" />
                          ) : inst.id === 'keyboard' ? (
                            <Piano className="w-4 h-4 shrink-0" />
                          ) : (
                            <Music2 className="w-4 h-4 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold leading-tight truncate">
                              {inst.label}
                            </p>
                            <p
                              className={`text-[10px] leading-tight ${
                                active
                                  ? 'text-purple-100'
                                  : isDark
                                  ? 'text-zinc-400'
                                  : 'text-zinc-500'
                              }`}
                            >
                              {inst.tuning}
                            </p>
                          </div>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {songs.length > 0 && (
              <button
                type="button"
                onClick={handleMakeAllOffline}
                disabled={songs.every((s) => s.isOffline)}
                title={
                  songs.every((s) => s.isOffline)
                    ? 'Tudo Offline ✓'
                    : 'Deixar Tudo Offline'
                }
                className={`inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition ${
                  songs.every((s) => s.isOffline)
                    ? 'text-emerald-400/80 cursor-default'
                    : isDark
                    ? 'text-slate-400 hover:text-slate-200 hover:bg-white/10 cursor-pointer'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100 cursor-pointer'
                }`}
              >
                <CloudDownload className="w-4.5 h-4.5" />
              </button>
            )}

            <button
              onClick={() =>
                handleUpdateSettings({ theme: isDark ? 'light' : 'dark' })
              }
              title={isDark ? 'Modo Claro' : 'Modo Palco (Escuro)'}
              className={`inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition cursor-pointer ${
                isDark
                  ? 'hover:bg-white/10 text-amber-400'
                  : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              {isDark ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>

            <button
              onClick={() => {
                setActiveSetlistId(null);
                setActiveView('profile');
              }}
              title={`Perfil (${isOnline ? 'Conta Online' : 'Offline'})`}
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-purple-500/40 bg-zinc-900 flex items-center justify-center overflow-visible cursor-pointer hover:scale-105 transition shrink-0"
            >
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <User className="w-4 h-4 text-purple-400" />
              )}
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 ${
                  isDark ? 'border-slate-950' : 'border-white'
                } ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}
              />
            </button>

            {/* Mobile Hamburger Menu (Top Right) */}
            <div ref={mobileNavMenuRef} className="relative sm:hidden">
              <button
                type="button"
                onClick={() => setShowMobileNavMenu((v) => !v)}
                aria-label="Abrir menu"
                className={`p-2 rounded-xl transition cursor-pointer ${
                  showMobileNavMenu
                    ? 'bg-purple-600 text-white'
                    : isDark
                    ? 'text-zinc-200 hover:bg-white/10'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {showMobileNavMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              {showMobileNavMenu && (
                <div
                  className={`absolute right-0 mt-2 w-72 max-h-[75vh] overflow-y-auto rounded-2xl border p-2 z-50 shadow-2xl space-y-1 ${
                    isDark ? 'bg-zinc-950 border-purple-500/30' : 'bg-white border-zinc-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSetlistId(null);
                      setActiveView('library');
                      setShowMobileNavMenu(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                      activeView === 'library'
                        ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white'
                        : isDark
                        ? 'text-zinc-200 hover:bg-zinc-900'
                        : 'text-zinc-800 hover:bg-purple-50'
                    }`}
                  >
                    <Music2 className="w-4.5 h-4.5" />
                    Cifras
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveSetlistId(null);
                      setActiveView('player');
                      setShowMobileNavMenu(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                      activeView === 'player'
                        ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white'
                        : isDark
                        ? 'text-zinc-200 hover:bg-zinc-900'
                        : 'text-zinc-800 hover:bg-purple-50'
                    }`}
                  >
                    <PlayCircle className="w-4.5 h-4.5" />
                    Player Sync (YouTube / Áudio)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveSetlistId(null);
                      setActiveView('setlists');
                      setShowMobileNavMenu(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                      activeView === 'setlists'
                        ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white'
                        : isDark
                        ? 'text-zinc-200 hover:bg-zinc-900'
                        : 'text-zinc-800 hover:bg-purple-50'
                    }`}
                  >
                    <ListMusic className="w-4.5 h-4.5" />
                    Repertórios
                  </button>

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowMobileDictSubmenu((v) => !v)}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                        activeView === 'dictionary' || showMobileDictSubmenu
                          ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white'
                          : isDark
                          ? 'text-zinc-200 hover:bg-zinc-900'
                          : 'text-zinc-800 hover:bg-purple-50'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <BookOpen className="w-4.5 h-4.5" />
                        Dicionário de Acordes
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition ${showMobileDictSubmenu ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {showMobileDictSubmenu && (
                      <div
                        className={`mt-1 ml-2 pl-2 border-l max-h-60 overflow-y-auto space-y-1 ${
                          isDark ? 'border-purple-500/30' : 'border-purple-200'
                        }`}
                      >
                        {getDictionaryCategoriesForInstrument(settings.instrumentMode ?? 'guitar').map((cat) => {
                          const isSelected =
                            activeView === 'dictionary' && dictionaryCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                setActiveSetlistId(null);
                                setDictionaryCategory(cat.id);
                                setActiveView('dictionary');
                                setShowMobileNavMenu(false);
                              }}
                              className={`w-full text-left px-3 py-2 rounded-xl transition cursor-pointer ${
                                isSelected
                                  ? 'bg-purple-600 text-white'
                                  : isDark
                                  ? 'hover:bg-zinc-900 text-zinc-200'
                                  : 'hover:bg-purple-50 text-zinc-800'
                              }`}
                            >
                              <p className="text-xs font-bold">{cat.label}</p>
                              <p
                                className={`text-[11px] ${
                                  isSelected ? 'text-purple-100' : 'text-zinc-400'
                                }`}
                              >
                                {cat.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-6 pb-12">
        {activeView === 'library' && (
          <SongList
            songs={songs}
            setlists={setlists}
            isDark={isDark}
            onOpenSong={handleOpenSong}
            onNewSong={() => {
              setEditingSongId(null);
              setPrefilledEditorData(null);
              setActiveView('editor');
            }}
            onUploadSongFile={(data) => {
              setEditingSongId(null);
              setPrefilledEditorData(data);
              setActiveView('editor');
            }}
            onTranscribeAudio={handleTranscribeAudio}
            onSearchOnline={() => setShowOnlineSearch(true)}
            onEditSong={(id) => {
              setEditingSongId(id);
              setActiveView('editor');
            }}
            onDeleteSong={handleDeleteSong}
            onToggleFavorite={handleToggleFavorite}
            onToggleOffline={handleToggleOffline}
            onAddToSetlist={handleAddToSetlist}
            folders={folders}
            onToggleSongFolder={handleToggleSongFolder}
          />
        )}

        {activeView === 'setlists' && (
          <SetlistManager
            setlists={setlists}
            folders={folders}
            songs={songs}
            isDark={isDark}
            onCreateSetlist={handleCreateSetlist}
            onDeleteSetlist={handleDeleteSetlist}
            onUpdateSetlistSongs={handleUpdateSetlistSongs}
            onMoveSetlistToFolder={handleMoveSetlistToFolder}
            onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder}
            onToggleSongFolder={handleToggleSongFolder}
            onOpenSong={handleOpenSong}
            onPlaySetlist={handlePlaySetlist}
          />
        )}

        {activeView === 'viewer' && selectedSong && (
          <CifraViewer
            song={selectedSong}
            settings={settings}
            initialTab={viewerInitialTab}
            activeSetlist={activeSetlist}
            setlistSongs={activeSetlistSongs}
            setlistIndex={setlistIndex}
            onBack={() =>
              setActiveView(activeSetlist ? 'setlists' : 'library')
            }
            onUpdateSong={(updated) => handleUpdateSong(selectedSong.id, updated)}
            onUpdateSettings={handleUpdateSettings}
            onEdit={() => {
              setPrefilledEditorData(null);
              setEditingSongId(selectedSong.id);
              setActiveView('editor');
            }}
            onNavigateSetlist={handleNavigateSetlist}
          />
        )}

        {activeView === 'editor' && (
          <CifraEditor
            key={editingSong?.id ?? (prefilledEditorData ? 'prefilled' : 'new')}
            initialSong={editingSong}
            prefilledData={prefilledEditorData}
            isDark={isDark}
            onSave={handleSaveEditor}
            onCancel={() => {
              if (editingSong && selectedSongId === editingSong.id) {
                setActiveView('viewer');
              } else {
                setActiveView('library');
              }
              setEditingSongId(null);
              setPrefilledEditorData(null);
            }}
          />
        )}
        {activeView === 'dictionary' && (
          <ChordDictionaryView
            isDark={isDark}
            instrumentMode={settings.instrumentMode || 'guitar'}
            onChangeInstrument={(mode) => {
              handleUpdateSettings({ instrumentMode: mode });
              if (!isCategoryAvailableForInstrument(dictionaryCategory, mode)) {
                setDictionaryCategory('apostila-1-1');
              }
            }}
            selectedCategory={dictionaryCategory}
          />
        )}
        {activeView === 'player' && (
          <SyncPlayerView
            isDark={isDark}
            instrumentMode={settings.instrumentMode || 'guitar'}
            songs={songs}
            onSaveAsSong={(payload) => {
              const now = new Date().toISOString();
              const newSong: Song = {
                id: `song-${Date.now()}`,
                title: payload.title,
                artist: payload.artist,
                originalKey: payload.originalKey,
                transposeSteps: 0,
                capo: 0,
                bpm: payload.bpm,
                tags: ['Player Sync'],
                notes: 'Gerada no Player Sincronizado',
                content: payload.content,
                melody: generateLeadSheetFromCifra(payload.content) || undefined,
                isFavorite: false,
                isOffline: true,
                createdAt: now,
                updatedAt: now,
              };
              setSongs((prev) => [newSong, ...prev]);
            }}
          />
        )}
        {activeView === 'profile' && (
          <ProfileView
            profile={profile}
            isDark={isDark}
            isOnline={isOnline}
            totalSongs={songs.length}
            favoriteSongs={songs.filter((s) => s.isFavorite).length}
            offlineSongs={songs.filter((s) => s.isOffline).length}
            totalSetlists={setlists.length}
            onUpdateProfile={setProfile}
          />
        )}
      </main>

      {/* Settings & Backup Modal */}
      {showSettingsModal && (
        <SettingsBackupModal
          isDark={isDark}
          settings={settings}
          songs={songs}
          setlists={setlists}
          onClose={() => setShowSettingsModal(false)}
          onUpdateSettings={handleUpdateSettings}
          onImportBackup={(importedSongs, importedSetlists) => {
            setSongs(importedSongs);
            setSetlists(importedSetlists);
          }}
          onMakeAllOffline={handleMakeAllOffline}
          onResetSamples={() => {
            setSongs(SAMPLE_SONGS);
            setSetlists(SAMPLE_SETLISTS);
          }}
        />
      )}

      {/* Online Search & Import Modal */}
      {showOnlineSearch && (
        <OnlineSearchModal
          isDark={isDark}
          onClose={() => setShowOnlineSearch(false)}
          onImportSong={handleImportOnlineSong}
        />
      )}
    </div>
  );
}

export default App;
