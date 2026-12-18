import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CloudDownload,
  Heart,
  ListMusic,
  Mail,
  Music2,
  Save,
  User,
  Wifi,
  WifiOff,
  Edit3,
} from 'lucide-react';
import type { UserProfile } from '../types/cifra';

interface ProfileViewProps {
  profile: UserProfile;
  isDark: boolean;
  isOnline: boolean;
  totalSongs: number;
  favoriteSongs: number;
  offlineSongs: number;
  totalSetlists: number;
  onUpdateProfile: (updated: UserProfile) => void;
  onMakeAllOffline: () => Promise<void> | void;
  onOpenSettings: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  isDark,
  isOnline,
  totalSongs,
  favoriteSongs,
  offlineSongs,
  totalSetlists,
  onUpdateProfile,
  onMakeAllOffline,
  onOpenSettings,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [instrument, setInstrument] = useState(profile.instrument);
  const [savedToast, setSavedToast] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        onUpdateProfile({ ...profile, avatarUrl: dataUrl });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      name: name.trim() || 'Músico',
      email: email.trim() || 'usuario@cifranobolso.app',
      instrument: instrument.trim() || 'Violão & Sopro',
    });
    setIsEditing(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const allOffline = totalSongs > 0 && offlineSongs === totalSongs;

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Profile Hero Card */}
      <div
        className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 ${
          isDark
            ? 'bg-gradient-to-br from-zinc-950 via-purple-950/35 to-zinc-950 border-purple-500/20'
            : 'bg-gradient-to-br from-white via-purple-50/70 to-violet-50/70 border-purple-200/70 shadow-sm'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Avatar + Online Dot */}
          <div className="relative shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-purple-500/50 bg-zinc-900 flex items-center justify-center shadow-lg shadow-purple-500/20">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-12 h-12 text-purple-400" />
              )}
            </div>

            {/* Online/Offline Status Indicator Dot */}
            <span
              title={isOnline ? 'Conta Online' : 'Sem conexão (Offline)'}
              className={`absolute bottom-1 right-1 w-5 h-5 rounded-full border-3 ${
                isDark ? 'border-zinc-950' : 'border-white'
              } ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}
            />

            {/* Change Photo Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Alterar foto de perfil"
              className="absolute -bottom-1 left-0 p-2 rounded-full bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-md hover:scale-105 transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Info & Status */}
          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex items-center justify-center sm:justify-start gap-2.5 flex-wrap">
              <h1 className="text-2xl font-extrabold tracking-tight truncate">
                {profile.name}
              </h1>

              {/* Online Account Badge */}
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  isOnline
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                }`}
              >
                {isOnline ? (
                  <>
                    <Wifi className="w-3.5 h-3.5" />
                    Conta Online
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5" />
                    Modo Offline
                  </>
                )}
              </span>
            </div>

            <p
              className={`mt-1.5 text-sm flex items-center justify-center sm:justify-start gap-1.5 ${
                isDark ? 'text-zinc-300' : 'text-zinc-600'
              }`}
            >
              <Mail className="w-4 h-4 text-purple-400 shrink-0" />
              <span className="truncate">{profile.email}</span>
            </p>

            <p className="mt-1 text-xs text-purple-400 font-semibold">
              Instrumento: {profile.instrument}
            </p>

            <div className="mt-4 flex items-center justify-center sm:justify-start gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  isDark
                    ? 'border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-white'
                    : 'border-purple-200 bg-white hover:bg-purple-50 text-zinc-800'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5 text-purple-400" />
                {isEditing ? 'Cancelar' : 'Editar Perfil'}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  isDark
                    ? 'border-white/10 bg-white/5 hover:bg-white/10 text-zinc-200'
                    : 'border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                Trocar Foto
              </button>

              {savedToast && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Perfil salvo!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Edit Profile Form */}
        {isEditing && (
          <form
            onSubmit={handleSave}
            className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <div>
              <label className="block text-xs font-semibold mb-1 text-zinc-400">Nome</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-white focus:border-purple-500'
                    : 'bg-white border-zinc-200 text-zinc-900 focus:border-purple-500'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-zinc-400">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-white focus:border-purple-500'
                    : 'bg-white border-zinc-200 text-zinc-900 focus:border-purple-500'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-zinc-400">
                Instrumento Principal
              </label>
              <input
                type="text"
                value={instrument}
                onChange={(e) => setInstrument(e.target.value)}
                placeholder="Ex: Violão, Sax, Flauta"
                className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-zinc-900 border-white/10 text-white focus:border-purple-500'
                    : 'bg-white border-zinc-200 text-zinc-900 focus:border-purple-500'
                }`}
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Salvar Alterações
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Cifras Salvas', value: totalSongs, icon: Music2, color: 'text-purple-400' },
          { label: 'Favoritas', value: favoriteSongs, icon: Heart, color: 'text-rose-400' },
          { label: 'Offline', value: offlineSongs, icon: CheckCircle2, color: 'text-emerald-400' },
          { label: 'Repertórios', value: totalSetlists, icon: ListMusic, color: 'text-violet-400' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className={`rounded-2xl border p-4 ${
                isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
              }`}
            >
              <Icon className={`w-5 h-5 ${stat.color} mb-2`} />
              <p className="text-2xl font-extrabold">{stat.value}</p>
              <p className="text-xs text-zinc-400">{stat.label}</p>
            </div>
          );
        })}
      </div>

      {/* Account Actions */}
      <div
        className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-white border-zinc-200 shadow-xs'
        }`}
      >
        <div>
          <h2 className="font-bold text-sm">Disponibilidade & Backup</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Deixe todo o repertório salvo offline no aparelho ou exporte um backup.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onMakeAllOffline}
            disabled={allOffline}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition ${
              allOffline
                ? 'bg-emerald-500/20 text-emerald-400 cursor-default'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
            }`}
          >
            <CloudDownload className="w-3.5 h-3.5" />
            {allOffline ? 'Tudo Offline ✓' : 'Deixar Tudo Offline'}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className={`px-4 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              isDark
                ? 'border-white/10 hover:bg-white/10 text-zinc-200'
                : 'border-zinc-200 hover:bg-zinc-50 text-zinc-700'
            }`}
          >
            Backup (.json)
          </button>
        </div>
      </div>
    </div>
  );
};
