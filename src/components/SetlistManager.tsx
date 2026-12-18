import React, { useMemo, useState } from 'react';
import {
  ListMusic,
  Plus,
  Play,
  ArrowUp,
  ArrowDown,
  Trash2,
  Calendar,
  X,
  Folder as FolderIcon,
  FolderPlus,
  ChevronRight,
  Heart,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import type { Folder, Setlist, Song } from '../types/cifra';
import { transposeKey } from '../utils/chords';

interface SetlistManagerProps {
  setlists: Setlist[];
  folders: Folder[];
  songs: Song[];
  isDark: boolean;
  onCreateSetlist: (
    name: string,
    date: string,
    description: string,
    folderId?: string | null
  ) => void;
  onDeleteSetlist: (setlistId: string) => void;
  onUpdateSetlistSongs: (setlistId: string, songIds: string[]) => void;
  onMoveSetlistToFolder: (setlistId: string, folderId: string | null) => void;
  onCreateFolder: (name: string, parentId: string | null) => string;
  onDeleteFolder: (folderId: string) => void;
  onToggleSongFolder: (songId: string, folderId: string) => void;
  onOpenSong: (songId: string) => void;
  onPlaySetlist: (setlistId: string, startIndex?: number) => void;
}

export const SetlistManager: React.FC<SetlistManagerProps> = ({
  setlists,
  folders,
  songs,
  isDark,
  onCreateSetlist,
  onDeleteSetlist,
  onUpdateSetlistSongs,
  onMoveSetlistToFolder,
  onCreateFolder,
  onDeleteFolder,
  onToggleSongFolder,
  onOpenSong,
  onPlaySetlist,
}) => {
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showCreateFolderForm, setShowCreateFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParentId, setNewFolderParentId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFolderForSetlist, setSelectedFolderForSetlist] = useState<string | null>(null);
  const [inlineNewFolderName, setInlineNewFolderName] = useState('');
  const [showInlineFolderInput, setShowInlineFolderInput] = useState(false);

  const [addingToSetlistId, setAddingToSetlistId] = useState<string | null>(null);
  const [addingToFolder, setAddingToFolder] = useState(false);

  const songMap = new Map(songs.map((s) => [s.id, s]));
  const folderMap = new Map(folders.map((f) => [f.id, f]));

  // Build breadcrumb path from root to currentFolderId
  const breadcrumbs = useMemo(() => {
    const chain: Folder[] = [];
    let cursor = currentFolderId ? folderMap.get(currentFolderId) : undefined;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor.id)) {
      guard.add(cursor.id);
      chain.unshift(cursor);
      cursor = cursor.parentId ? folderMap.get(cursor.parentId) : undefined;
    }
    return chain;
  }, [currentFolderId, folderMap]);

  const childFolders = useMemo(
    () => folders.filter((f) => (f.parentId ?? null) === currentFolderId),
    [folders, currentFolderId]
  );

  const visibleSetlists = useMemo(
    () => setlists.filter((sl) => (sl.folderId ?? null) === currentFolderId),
    [setlists, currentFolderId]
  );

  // Songs inside the currently open folder (system or custom)
  const folderSongs = useMemo(() => {
    if (!currentFolderId) return [];
    if (currentFolderId === 'folder-favorites') {
      return songs.filter((s) => s.isFavorite);
    }
    if (currentFolderId === 'folder-offline') {
      return songs.filter((s) => s.isOffline);
    }
    return songs.filter((s) => s.folderIds?.includes(currentFolderId));
  }, [currentFolderId, songs]);

  const handleOpenCreateSetlist = () => {
    setSelectedFolderForSetlist(currentFolderId);
    setShowInlineFolderInput(false);
    setInlineNewFolderName('');
    setShowCreateForm((v) => !v);
    setShowCreateFolderForm(false);
  };

  const handleOpenCreateFolder = () => {
    setNewFolderParentId(currentFolderId);
    setNewFolderName('');
    setShowCreateFolderForm((v) => !v);
    setShowCreateForm(false);
  };

  const handleCreateSetlist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    let targetFolder = selectedFolderForSetlist;
    if (showInlineFolderInput && inlineNewFolderName.trim()) {
      targetFolder = onCreateFolder(inlineNewFolderName.trim(), currentFolderId);
    }
    onCreateSetlist(name.trim(), date.trim(), description.trim(), targetFolder);
    setName('');
    setDate('');
    setDescription('');
    setInlineNewFolderName('');
    setShowInlineFolderInput(false);
    setShowCreateForm(false);
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    onCreateFolder(newFolderName.trim(), newFolderParentId);
    setNewFolderName('');
    setShowCreateFolderForm(false);
  };

  const moveSong = (setlist: Setlist, index: number, direction: -1 | 1) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= setlist.songIds.length) return;
    const updated = [...setlist.songIds];
    [updated[index], updated[newIndex]] = [updated[newIndex], updated[index]];
    onUpdateSetlistSongs(setlist.id, updated);
  };

  const removeSong = (setlist: Setlist, index: number) => {
    const updated = setlist.songIds.filter((_, i) => i !== index);
    onUpdateSetlistSongs(setlist.id, updated);
  };

  const addSong = (setlist: Setlist, songId: string) => {
    if (setlist.songIds.includes(songId)) return;
    onUpdateSetlistSongs(setlist.id, [...setlist.songIds, songId]);
  };

  const getFolderItemCount = (folderId: string) => {
    const subCount = folders.filter((f) => f.parentId === folderId).length;
    const slCount = setlists.filter((sl) => sl.folderId === folderId).length;
    if (folderId === 'folder-favorites') {
      return `${songs.filter((s) => s.isFavorite).length} cifras • ${subCount + slCount} itens`;
    }
    if (folderId === 'folder-offline') {
      return `${songs.filter((s) => s.isOffline).length} cifras • ${subCount + slCount} itens`;
    }
    const directSongs = songs.filter((s) => s.folderIds?.includes(folderId)).length;
    return `${directSongs} cifras • ${subCount} subpastas • ${slCount} repertórios`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Repertórios & Pastas</h1>
          <p className={`text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Organize suas listas em pastas, subpastas, Favoritos e Offline
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleOpenCreateFolder}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border font-semibold text-sm transition cursor-pointer ${
              isDark
                ? 'border-purple-500/25 bg-purple-500/10 hover:bg-purple-500/20 text-white'
                : 'border-purple-200 bg-white hover:bg-purple-50 text-zinc-800 shadow-xs'
            }`}
          >
            <FolderPlus className="w-4 h-4 text-purple-400" />
            Nova Pasta
          </button>

          <button
            type="button"
            onClick={handleOpenCreateSetlist}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white font-semibold text-sm shadow-md shadow-purple-500/25 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo Repertório
          </button>
        </div>
      </div>

      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 flex-wrap text-xs font-semibold">
        {currentFolderId && (
          <button
            type="button"
            onClick={() => {
              const parent = folderMap.get(currentFolderId)?.parentId ?? null;
              setCurrentFolderId(parent);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border mr-1 transition cursor-pointer ${
              isDark
                ? 'border-white/10 bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                : 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar
          </button>
        )}

        <button
          type="button"
          onClick={() => setCurrentFolderId(null)}
          className={`px-3 py-1 rounded-lg transition cursor-pointer font-semibold ${
            currentFolderId === null
              ? isDark
                ? 'bg-purple-600/30 text-purple-200 border border-purple-400/30'
                : 'bg-purple-600 text-white shadow-xs'
              : isDark
              ? 'text-zinc-400 hover:text-zinc-100'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Pastas
        </button>

        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={crumb.id}>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            <button
              type="button"
              onClick={() => setCurrentFolderId(crumb.id)}
              className={`px-3 py-1 rounded-lg transition cursor-pointer font-semibold ${
                idx === breadcrumbs.length - 1
                  ? isDark
                    ? 'bg-purple-600/30 text-purple-200 border border-purple-400/30'
                    : 'bg-purple-600 text-white shadow-xs'
                  : isDark
                  ? 'text-zinc-400 hover:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {crumb.name}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Create Folder / Subfolder Form */}
      {showCreateFolderForm && (
        <form
          onSubmit={handleCreateFolderSubmit}
          className={`rounded-2xl border p-5 space-y-4 ${
            isDark ? 'bg-zinc-950 border-purple-500/25' : 'bg-white border-zinc-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-purple-400" />
              {currentFolderId ? 'Criar Subpasta' : 'Criar Nova Pasta'}
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateFolderForm(false)}
              className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Nome da Pasta *</label>
              <input
                type="text"
                required
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Ex: Igreja, Casamentos, Anos 80..."
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-slate-100 focus:border-purple-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-purple-500'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Criar dentro de</label>
              <select
                value={newFolderParentId ?? ''}
                onChange={(e) => setNewFolderParentId(e.target.value || null)}
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-slate-100 focus:border-purple-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-purple-500'
                }`}
              >
                <option value="">Raiz (Pasta principal)</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateFolderForm(false)}
              className={`px-4 py-2 rounded-xl text-sm font-medium cursor-pointer ${
                isDark ? 'bg-zinc-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 text-white text-sm font-semibold cursor-pointer"
            >
              Criar Pasta
            </button>
          </div>
        </form>
      )}

      {/* Create Setlist Form (with Folder Picker + Inline New Folder option) */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateSetlist}
          className={`rounded-2xl border p-5 space-y-4 ${
            isDark ? 'bg-zinc-950 border-purple-500/25' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base">Criar Repertório</h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Nome do Repertório *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Show Acústico Sábado"
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-slate-100 focus:border-purple-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-purple-500'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Data / Ocasião</label>
              <input
                type="text"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="Ex: Sexta, 21h • Bar do Zé"
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-slate-100 focus:border-purple-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-purple-500'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Descrição / Observação</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notas sobre o setlist..."
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-slate-100 focus:border-purple-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-purple-500'
                }`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold">Pasta de Destino</label>
                <button
                  type="button"
                  onClick={() => setShowInlineFolderInput((v) => !v)}
                  className="text-[11px] font-semibold text-purple-400 hover:underline cursor-pointer"
                >
                  {showInlineFolderInput ? 'Escolher existente' : '+ Criar nova pasta'}
                </button>
              </div>
              {showInlineFolderInput ? (
                <input
                  type="text"
                  value={inlineNewFolderName}
                  onChange={(e) => setInlineNewFolderName(e.target.value)}
                  placeholder="Nome da nova pasta..."
                  className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                    isDark
                      ? 'bg-zinc-900 border-purple-500/40 text-slate-100 focus:border-purple-500'
                      : 'bg-slate-50 border-purple-300 text-slate-900 focus:border-purple-500'
                  }`}
                />
              ) : (
                <select
                  value={selectedFolderForSetlist ?? ''}
                  onChange={(e) => setSelectedFolderForSetlist(e.target.value || null)}
                  className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                    isDark
                      ? 'bg-zinc-900 border-white/10 text-slate-100 focus:border-purple-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-purple-500'
                  }`}
                >
                  <option value="">Sem pasta (Raiz)</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className={`px-4 py-2 rounded-xl text-sm font-medium cursor-pointer ${
                isDark ? 'bg-zinc-800 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 text-white text-sm font-semibold cursor-pointer"
            >
              Criar Repertório
            </button>
          </div>
        </form>
      )}

      {/* Folders & Subfolders Grid */}
      {childFolders.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            {currentFolderId ? 'Subpastas' : 'Pastas'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {childFolders.map((folder) => {
              const isFav = folder.id === 'folder-favorites';
              const isOff = folder.id === 'folder-offline';

              return (
                <div
                  key={folder.id}
                  className={`group rounded-2xl border p-4 flex items-center justify-between gap-3 transition ${
                    isDark
                      ? 'bg-zinc-950/80 border-white/10 hover:border-purple-500/50'
                      : 'bg-white border-zinc-200 hover:border-purple-400 shadow-xs'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setCurrentFolderId(folder.id)}
                    className="flex items-center gap-3 flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isFav
                          ? 'bg-rose-500/15 text-rose-400'
                          : isOff
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-purple-500/15 text-purple-400'
                      }`}
                    >
                      {isFav ? (
                        <Heart className="w-5 h-5 fill-rose-400/40" />
                      ) : isOff ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <FolderIcon className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate group-hover:text-purple-400 transition">
                        {folder.name}
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {getFolderItemCount(folder.id)}
                      </p>
                    </div>
                  </button>

                  {!folder.isSystem && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Excluir a pasta "${folder.name}"?`)) {
                          onDeleteFolder(folder.id);
                        }
                      }}
                      title="Excluir pasta"
                      className="p-2 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Songs directly inside the open folder */}
      {currentFolderId && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              {currentFolderId === 'folder-favorites'
                ? `Cifras Favoritas (${folderSongs.length})`
                : currentFolderId === 'folder-offline'
                ? `Cifras Salvas Offline (${folderSongs.length})`
                : `Cifras nesta pasta (${folderSongs.length})`}
            </p>
            <button
              type="button"
              onClick={() => setAddingToFolder((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                isDark
                  ? 'bg-purple-500/15 text-purple-300 hover:bg-purple-500/25'
                  : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Cifra na Pasta
            </button>
          </div>

          {addingToFolder && (
            <div
              className={`rounded-2xl border p-3 space-y-2 max-h-60 overflow-y-auto ${
                isDark ? 'bg-zinc-950 border-purple-500/30' : 'bg-white border-purple-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-400">
                  Escolha uma cifra para colocar nesta pasta:
                </span>
                <button
                  type="button"
                  onClick={() => setAddingToFolder(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  Fechar
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {songs.map((s) => {
                  const alreadyIn =
                    currentFolderId === 'folder-favorites'
                      ? s.isFavorite
                      : currentFolderId === 'folder-offline'
                      ? Boolean(s.isOffline)
                      : Boolean(s.folderIds?.includes(currentFolderId));
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onToggleSongFolder(s.id, currentFolderId)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        alreadyIn
                          ? isDark
                            ? 'bg-purple-500/20 text-purple-300'
                            : 'bg-purple-50 text-purple-700'
                          : isDark
                          ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200'
                          : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700'
                      }`}
                    >
                      <span className="truncate">
                        {s.title} <span className="opacity-60">• {s.artist}</span>
                      </span>
                      <span className="shrink-0 text-[11px] font-bold">
                        {alreadyIn ? '✓ Na pasta' : '+ Colocar'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {folderSongs.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {folderSongs.map((s) => {
                const key = transposeKey(s.originalKey, s.transposeSteps, s.preferFlats);
                return (
                  <div
                    key={s.id}
                    className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 transition ${
                      isDark
                        ? 'bg-zinc-950/70 border-white/10 hover:border-purple-500/50'
                        : 'bg-white border-zinc-200 hover:border-purple-400'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSong(s.id)}
                      className="min-w-0 flex-1 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{s.title}</p>
                        <p className="text-xs text-zinc-400 truncate">{s.artist}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-xs font-bold font-mono-cifra bg-purple-500/20 text-purple-300 shrink-0">
                        {key}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSongFolder(s.id, currentFolderId)}
                      title="Remover desta pasta"
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Setlist Cards in Current Folder */}
      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Repertórios ({visibleSetlists.length})
        </p>

        {visibleSetlists.length === 0 ? (
          <div
            className={`rounded-2xl border p-8 text-center ${
              isDark ? 'bg-zinc-950/60 border-white/10' : 'bg-white border-slate-200'
            }`}
          >
            <ListMusic className={`w-9 h-9 mx-auto mb-2.5 ${isDark ? 'text-zinc-600' : 'text-slate-300'}`} />
            <p className="font-semibold text-sm">Nenhum repertório nesta pasta</p>
            <p className={`text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
              Clique em <strong>Novo Repertório</strong> ou <strong>Nova Pasta</strong> para organizar suas listas.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {visibleSetlists.map((setlist) => {
              const setlistSongs = setlist.songIds
                .map((id) => songMap.get(id))
                .filter((s): s is Song => Boolean(s));
              const availableSongs = songs.filter((s) => !setlist.songIds.includes(s.id));
              const isAdding = addingToSetlistId === setlist.id;

              return (
                <div
                  key={setlist.id}
                  className={`rounded-2xl border overflow-hidden ${
                    isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-white border-slate-200 shadow-xs'
                  }`}
                >
                  {/* Setlist Header */}
                  <div
                    className={`p-5 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
                      isDark ? 'border-white/10' : 'border-slate-100'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-lg font-bold">{setlist.name}</h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            isDark ? 'bg-zinc-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {setlistSongs.length} {setlistSongs.length === 1 ? 'música' : 'músicas'}
                        </span>
                      </div>
                      {setlist.date && (
                        <p className="text-xs mt-1 flex items-center gap-1.5 text-purple-400">
                          <Calendar className="w-3.5 h-3.5" />
                          {setlist.date}
                        </p>
                      )}
                      {setlist.description && (
                        <p className={`text-sm mt-1 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                          {setlist.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={setlist.folderId ?? ''}
                        onChange={(e) => onMoveSetlistToFolder(setlist.id, e.target.value || null)}
                        title="Mover para pasta"
                        className={`px-2.5 py-2 rounded-xl border text-xs font-medium outline-none cursor-pointer ${
                          isDark
                            ? 'bg-zinc-900 border-white/10 text-zinc-300'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <option value="">Sem pasta</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            📁 {f.name}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => setAddingToSetlistId(isAdding ? null : setlist.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          isDark
                            ? 'border-white/10 hover:bg-zinc-800 text-slate-200'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Adicionar Música
                      </button>

                      {setlistSongs.length > 0 && (
                        <button
                          onClick={() => onPlaySetlist(setlist.id, 0)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-xs font-semibold shadow-sm shadow-purple-500/25 transition cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          Tocar Lista
                        </button>
                      )}

                      <button
                        onClick={() => {
                          if (window.confirm(`Excluir o repertório "${setlist.name}"?`)) {
                            onDeleteSetlist(setlist.id);
                          }
                        }}
                        title="Excluir repertório"
                        className={`p-2 rounded-xl transition cursor-pointer ${
                          isDark
                            ? 'text-slate-500 hover:text-rose-400 hover:bg-zinc-800'
                            : 'text-slate-400 hover:text-rose-600 hover:bg-slate-100'
                        }`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Add Song Selector */}
                  {isAdding && (
                    <div
                      className={`p-4 border-b ${
                        isDark ? 'bg-zinc-900/60 border-white/10' : 'bg-purple-50/40 border-slate-100'
                      }`}
                    >
                      <p className="text-xs font-semibold mb-2">Escolha músicas para adicionar:</p>
                      {availableSongs.length === 0 ? (
                        <p className="text-xs text-slate-400">Todas as suas cifras já estão neste repertório.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {availableSongs.map((s) => (
                            <button
                              key={s.id}
                              onClick={() => addSong(setlist, s.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                isDark
                                  ? 'bg-zinc-900 border-white/10 hover:border-purple-500 text-slate-200'
                                  : 'bg-white border-slate-200 hover:border-purple-500 text-slate-700'
                              }`}
                            >
                              <Plus className="w-3 h-3 text-purple-400" />
                              {s.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Song Sequence */}
                  {setlistSongs.length === 0 ? (
                    <div className="p-6 text-center text-sm text-slate-400">
                      Nenhuma música neste repertório ainda. Clique em &ldquo;Adicionar Música&rdquo;.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                      {setlistSongs.map((song, idx) => {
                        const currentKey = transposeKey(song.originalKey, song.transposeSteps, song.preferFlats);
                        return (
                          <div
                            key={song.id}
                            className={`px-5 py-3 flex items-center justify-between gap-3 transition ${
                              isDark ? 'hover:bg-zinc-900/60' : 'hover:bg-slate-50'
                            }`}
                          >
                            <button
                              onClick={() => onPlaySetlist(setlist.id, idx)}
                              className="flex items-center gap-3 flex-1 text-left min-w-0 cursor-pointer"
                            >
                              <span
                                className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                                  isDark ? 'bg-zinc-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-sm truncate">{song.title}</p>
                                <p className={`text-xs truncate ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                                  {song.artist}
                                </p>
                              </div>
                              <span className="px-2 py-0.5 rounded-md text-xs font-bold font-mono-cifra shrink-0 bg-purple-500/20 text-purple-300">
                                {currentKey}
                              </span>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => moveSong(setlist, idx, -1)}
                                disabled={idx === 0}
                                title="Subir na lista"
                                className="p-1.5 rounded-lg disabled:opacity-25 hover:bg-white/10 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => moveSong(setlist, idx, 1)}
                                disabled={idx === setlistSongs.length - 1}
                                title="Descer na lista"
                                className="p-1.5 rounded-lg disabled:opacity-25 hover:bg-white/10 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => removeSong(setlist, idx)}
                                title="Remover da lista"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
