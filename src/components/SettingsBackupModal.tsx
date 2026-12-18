import React, { useRef } from 'react';
import { X, Download, Upload, RotateCcw, Smartphone, CloudDownload } from 'lucide-react';
import type { AppSettings, Setlist, Song } from '../types/cifra';

interface SettingsBackupModalProps {
  isDark: boolean;
  settings: AppSettings;
  songs: Song[];
  setlists: Setlist[];
  onClose: () => void;
  onUpdateSettings: (updated: Partial<AppSettings>) => void;
  onImportBackup: (songs: Song[], setlists: Setlist[]) => void;
  onMakeAllOffline: () => Promise<void> | void;
  onResetSamples: () => void;
}

export const SettingsBackupModal: React.FC<SettingsBackupModalProps> = ({
  isDark,
  settings,
  songs,
  setlists,
  onClose,
  onUpdateSettings,
  onImportBackup,
  onMakeAllOffline,
  onResetSamples,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const payload = {
      app: 'Cifra no Bolso',
      version: 1,
      exportedAt: new Date().toISOString(),
      songs,
      setlists,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cifra-no-bolso-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (Array.isArray(data.songs) && Array.isArray(data.setlists)) {
          onImportBackup(data.songs, data.setlists);
          onClose();
        } else {
          alert('Arquivo de backup inválido.');
        }
      } catch {
        alert('Não foi possível ler o arquivo JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl border p-6 space-y-5 shadow-2xl ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Configurações & Backup</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preferences */}
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-4 h-4 text-blue-500" />
              <div>
                <p className="text-sm font-semibold">Manter tela acesa</p>
                <p className="text-xs text-slate-400">Evita que o celular apague no palco</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.wakeLockEnabled}
              onChange={(e) => onUpdateSettings({ wakeLockEnabled: e.target.checked })}
              className="w-4 h-4 accent-blue-600"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 cursor-pointer">
            <div>
              <p className="text-sm font-semibold">Mostrar notas de execução</p>
              <p className="text-xs text-slate-400">Exibe suas dicas de batida e levada no topo</p>
            </div>
            <input
              type="checkbox"
              checked={settings.showNotes}
              onChange={(e) => onUpdateSettings({ showNotes: e.target.checked })}
              className="w-4 h-4 accent-blue-600"
            />
          </label>
        </div>

        {/* Backup Actions */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Seus Dados ({songs.length} cifras, {setlists.length} repertórios)
          </p>

          <button
            onClick={async () => {
              await onMakeAllOffline();
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition cursor-pointer"
          >
            <CloudDownload className="w-4 h-4" />
            {songs.every((s) => s.isOffline)
              ? 'Todas as cifras já estão offline ✓'
              : 'Deixar todas as cifras offline'}
          </button>

          <button
            onClick={handleExport}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-sm font-semibold transition cursor-pointer shadow-sm shadow-purple-500/20"
          >
            <Download className="w-4 h-4" />
            Exportar Backup (.json)
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition cursor-pointer ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
            }`}
          >
            <Upload className="w-4 h-4" />
            Importar Backup (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            onClick={() => {
              if (window.confirm('Restaurar as cifras e repertórios de exemplo?')) {
                onResetSamples();
                onClose();
              }
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-rose-500 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar músicas de exemplo
          </button>
        </div>
      </div>
    </div>
  );
};
