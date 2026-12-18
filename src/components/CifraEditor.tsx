import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Save, Sparkles, Eye, Code2, Upload } from 'lucide-react';
import type { Song } from '../types/cifra';
import {
  ALL_KEYS,
  detectKeyFromContent,
  parseCifraContent,
  parseUploadedCifraFile,
  splitCifraAndTabs,
} from '../utils/chords';

interface CifraEditorProps {
  initialSong?: Song | null;
  prefilledData?: {
    title: string;
    artist: string;
    originalKey: string;
    capo: number;
    content: string;
  } | null;
  isDark: boolean;
  onSave: (songData: Omit<Song, 'id' | 'createdAt' | 'updatedAt' | 'transposeSteps' | 'isFavorite'>) => void;
  onUploadAudioFile?: (file: File) => Promise<void>;
  onCancel: () => void;
}

const PLACEHOLDER_CIFRA = `[Intro]
G   D   Em   C

[Verso 1]
G                D
Cole aqui sua cifra pronta
Em                   C
Com os acordes acima da letra
G                 D
Ou use [C]colchetes na [G]linha`;

export const CifraEditor: React.FC<CifraEditorProps> = ({
  initialSong,
  prefilledData,
  isDark,
  onSave,
  onUploadAudioFile,
  onCancel,
}) => {
  const initialSplit = useMemo(() => {
    const split = splitCifraAndTabs(initialSong?.content ?? prefilledData?.content ?? '');
    const tabsText = split.tabBlocks
      .map((b) => (b.title ? `${b.title}\n${b.lines.join('\n')}` : b.lines.join('\n')))
      .join('\n\n');
    return { mainContent: split.mainContent, tabsText };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [title, setTitle] = useState(initialSong?.title ?? prefilledData?.title ?? '');
  const [artist, setArtist] = useState(initialSong?.artist ?? prefilledData?.artist ?? '');
  const [originalKey, setOriginalKey] = useState(
    initialSong?.originalKey ?? prefilledData?.originalKey ?? 'C'
  );
  const [capo, setCapo] = useState(initialSong?.capo ?? prefilledData?.capo ?? 0);
  const [bpm, setBpm] = useState(initialSong?.bpm ?? 90);
  const [tagsText, setTagsText] = useState(initialSong?.tags.join(', ') ?? '');
  const [notes, setNotes] = useState(initialSong?.notes ?? '');
  const [content, setContent] = useState(initialSplit.mainContent);
  const preservedTabsRef = useRef(initialSplit.tabsText);
  const [showPreviewMobile, setShowPreviewMobile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (
      onUploadAudioFile &&
      (file.type.startsWith('audio/') ||
        /\.(mp3|wav|m4a|ogg|aac|flac|opus|wma)$/i.test(file.name))
    ) {
      e.target.value = '';
      try {
        await onUploadAudioFile(file);
      } catch (err) {
        alert(
          err instanceof Error
            ? err.message
            : 'Não foi possível processar este arquivo de áudio.'
        );
      }
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseUploadedCifraFile(file.name, String(reader.result || ''));
      if (!title.trim()) setTitle(parsed.title);
      if (!artist.trim() && parsed.artist) setArtist(parsed.artist);
      setOriginalKey(parsed.originalKey);
      if (parsed.capo) setCapo(parsed.capo);
      setContent(parsed.content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const previewLines = useMemo(() => parseCifraContent(content, 0, false), [content]);

  const handleDetectKey = () => {
    const detected = detectKeyFromContent(content);
    setOriginalKey(detected);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const finalContent = preservedTabsRef.current.trim()
      ? `${content.trimEnd()}\n\n${preservedTabsRef.current}`
      : content;

    onSave({
      title: title.trim(),
      artist: artist.trim() || 'Desconhecido',
      originalKey,
      capo,
      bpm: Number(bpm) || 90,
      tags,
      notes: notes.trim(),
      content: finalContent,
      melody: initialSong?.melody,
    });
  };

  const inputClass = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    isDark
      ? 'bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-600 focus:border-blue-500'
      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
  }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className={`p-2 rounded-xl transition cursor-pointer ${
              isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {initialSong ? 'Editar Cifra' : 'Nova Cifra'}
            </h1>
            <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Cole a cifra e ajuste os detalhes do seu jeito
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleUploadFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-sm font-semibold transition cursor-pointer ${
              isDark
                ? 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-100'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-xs'
            }`}
          >
            <Upload className="w-4 h-4 text-purple-400" />
            Subir arquivo
          </button>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500 text-white font-semibold text-sm shadow-md shadow-purple-500/25 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Salvar Cifra
          </button>
        </div>
      </div>

      {/* Metadata Card */}
      <div
        className={`rounded-2xl border p-5 space-y-4 ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Nome da Música *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Tempo Perdido"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Artista / Banda</label>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Ex: Legião Urbana"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Tom Original</label>
            <div className="flex gap-1.5">
              <select
                value={originalKey}
                onChange={(e) => setOriginalKey(e.target.value)}
                className={inputClass}
              >
                {ALL_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
                {ALL_KEYS.map((k) => (
                  <option key={`${k}m`} value={`${k}m`}>
                    {k}m
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleDetectKey}
                title="Detectar tom pelos acordes"
                className={`px-2.5 rounded-xl border text-blue-500 hover:bg-blue-500/10 transition cursor-pointer shrink-0 ${
                  isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Capotraste</label>
            <select
              value={capo}
              onChange={(e) => setCapo(Number(e.target.value))}
              className={inputClass}
            >
              <option value={0}>Sem capo</option>
              {Array.from({ length: 11 }).map((_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}ª casa
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">BPM (Ritmo)</label>
            <input
              type="number"
              min={40}
              max={240}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Tags (vírgula)</label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="MPB, Violão"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Notas Pessoais / Levada</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Dedilhado no início, batida pop no refrão..."
            className={inputClass}
          />
        </div>
      </div>

      {/* Editor + Live Preview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between lg:hidden">
          <span className="text-xs font-semibold text-slate-400">Conteúdo da Cifra</span>
          <button
            type="button"
            onClick={() => setShowPreviewMobile((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-500 cursor-pointer"
          >
            {showPreviewMobile ? <Code2 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showPreviewMobile ? 'Voltar ao Editor' : 'Pré-visualizar'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Textarea */}
          <div className={showPreviewMobile ? 'hidden lg:block' : 'block'}>
            <label className="hidden lg:block text-xs font-semibold mb-1.5 text-slate-400">
              Cifra e Letra (use [Seção] para Intro, Verso, Refrão)
            </label>
            <textarea
              required
              rows={18}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={PLACEHOLDER_CIFRA}
              spellCheck={false}
              className={`w-full p-4 rounded-2xl border font-mono-cifra text-sm leading-relaxed outline-none resize-y ${
                isDark
                  ? 'bg-slate-900 border-slate-800 text-slate-100 placeholder:text-slate-600 focus:border-blue-500'
                  : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 shadow-xs'
              }`}
            />
          </div>

          {/* Live Preview */}
          <div className={showPreviewMobile ? 'block' : 'hidden lg:block'}>
            <label className="hidden lg:block text-xs font-semibold mb-1.5 text-slate-400">
              Pré-visualização em Tempo Real
            </label>
            <div
              className={`h-[430px] overflow-y-auto p-4 rounded-2xl border font-mono-cifra text-sm leading-relaxed ${
                isDark
                  ? 'bg-slate-950 border-slate-800 text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              {content.trim() ? (
                previewLines.map((line, idx) => {
                  if (line.type === 'empty') return <div key={idx} className="h-3" />;
                  if (line.type === 'section') {
                    return (
                      <div key={idx} className="mt-3 mb-1">
                        <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-500 text-xs font-sans font-bold uppercase">
                          {line.raw}
                        </span>
                      </div>
                    );
                  }
                  if (line.type === 'chords') {
                    return (
                      <div key={idx} className="whitespace-pre font-bold text-blue-500">
                        {line.raw}
                      </div>
                    );
                  }
                  return (
                    <div key={idx} className="whitespace-pre-wrap mb-0.5">
                      {line.raw}
                    </div>
                  );
                })
              ) : (
                <p className="text-slate-400 font-sans text-sm">
                  Comece a digitar ou colar sua cifra ao lado para ver os acordes destacados automaticamente.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
