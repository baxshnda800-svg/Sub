import { useMemo, useState } from 'react';
import { Loader2, Pause, Play, RefreshCw, Search, Sparkles } from 'lucide-react';
import { LANGUAGES } from '../lib/languages.ts';
import type { UiCopy } from '../lib/i18n.ts';
import type {
  CaptionTrackInfo,
  TranslationEngine,
  TranslationProgress,
} from '../lib/types.ts';

interface TranslationControlsProps {
  copy: UiCopy;
  sourceLang: string;
  onSourceLangChange: (code: string) => void;
  availableTracks: CaptionTrackInfo[];
  onSwitchCaptionTrack: (track: CaptionTrackInfo) => void;
  targetLang: string;
  onTargetLangChange: (code: string) => void;
  engine: TranslationEngine;
  onEngineChange: (engine: TranslationEngine) => void;
  chunkSize: number;
  onChunkSizeChange: (size: number) => void;
  progress: TranslationProgress;
  hasCues: boolean;
  onStartTranslation: () => void;
  onTogglePause: () => void;
  onRetryFailed: () => void;
}

export function TranslationControls({
  copy,
  sourceLang,
  onSourceLangChange,
  availableTracks,
  onSwitchCaptionTrack,
  targetLang,
  onTargetLangChange,
  engine,
  onEngineChange,
  chunkSize,
  onChunkSizeChange,
  progress,
  hasCues,
  onStartTranslation,
  onTogglePause,
  onRetryFailed,
}: TranslationControlsProps) {
  const [langQuery, setLangQuery] = useState('');

  const filteredLanguages = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.nameEn.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.nameCkb.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [langQuery]);

  const percent =
    progress.totalCues > 0
      ? Math.min(100, Math.round((progress.completedCues / progress.totalCues) * 100))
      : 0;

  return (
    <section
      aria-label="Translation configuration"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
    >
      {/* Source & Target Language Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Source Language / Track */}
        <div className="min-w-0">
          <label
            htmlFor="source-lang-select"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
          >
            {copy.sourceLanguageLabel}
          </label>

          {availableTracks.length > 1 ? (
            <select
              id="source-lang-select"
              value={sourceLang}
              onChange={(e) => {
                const chosen = availableTracks.find(
                  (t) => t.languageCode === e.target.value
                );
                if (chosen && chosen.baseUrl.startsWith('https://')) {
                  onSwitchCaptionTrack(chosen);
                } else {
                  onSourceLangChange(e.target.value);
                }
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {availableTracks.map((t) => (
                <option key={`${t.languageCode}-${t.kind}`} value={t.languageCode}>
                  {t.name} ({t.languageCode})
                </option>
              ))}
            </select>
          ) : (
            <select
              id="source-lang-select"
              value={sourceLang}
              onChange={(e) => onSourceLangChange(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="auto">Auto-Detect (خۆکار)</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} — {l.nameEn}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Target Language with quick filter */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between mb-1.5 gap-2">
            <label
              htmlFor="target-lang-select"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {copy.targetLanguageLabel}
            </label>
            <div className="relative flex items-center">
              <Search
                className="w-3 h-3 text-slate-400 absolute start-2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Filter languages"
                value={langQuery}
                onChange={(e) => setLangQuery(e.target.value)}
                placeholder="Search..."
                className="ps-6 pe-2 py-0.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 w-28 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>

          <select
            id="target-lang-select"
            value={targetLang}
            onChange={(e) => onTargetLangChange(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            {filteredLanguages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} — {l.nameEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Target Shortcuts (Sorani, Kurmanji, English, Arabic, Turkish) */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { code: 'ckb', label: 'کوردی سۆرانی' },
          { code: 'kmr', label: 'Kurdî Kurmancî' },
          { code: 'en', label: 'English' },
          { code: 'ar', label: 'العربية' },
          { code: 'tr', label: 'Türkçe' },
          { code: 'fa', label: 'فارسی' },
          { code: 'de', label: 'Deutsch' },
        ].map((preset) => (
          <button
            key={preset.code}
            type="button"
            onClick={() => onTargetLangChange(preset.code)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              targetLang === preset.code
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Engine & Long-Video Chunking Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
        <div className="md:col-span-2 min-w-0">
          <label
            htmlFor="engine-select"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
          >
            {copy.engineLabel}
          </label>
          <select
            id="engine-select"
            value={engine}
            onChange={(e) => onEngineChange(e.target.value as TranslationEngine)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="gemini">{copy.engineGemini}</option>
            <option value="hybrid">{copy.engineHybrid}</option>
            <option value="google">{copy.engineGoogle}</option>
          </select>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {engine === 'gemini'
              ? copy.engineGeminiDesc
              : engine === 'hybrid'
              ? copy.engineHybridDesc
              : copy.engineGoogleDesc}
          </p>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="chunk-size-select"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
          >
            {copy.chunkSizeLabel}
          </label>
          <select
            id="chunk-size-select"
            dir="ltr"
            value={chunkSize}
            onChange={(e) => onChunkSizeChange(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value={20}>20 cues / chunk (Precision)</option>
            <option value={35}>35 cues / chunk (Balanced)</option>
            <option value={60}>60 cues / chunk (Long Video)</option>
            <option value={80}>80 cues / chunk (2-Hour Turbo)</option>
          </select>
        </div>
      </div>

      {/* Action & Chunk Progress */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!hasCues || progress.status === 'running'}
            onClick={onStartTranslation}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {progress.status === 'running' ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {progress.status === 'running'
                ? copy.translatingBtn
                : copy.translateAllBtn}
            </span>
          </button>

          {(progress.status === 'running' || progress.status === 'paused') && (
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {progress.status === 'running' ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.pauseBtn}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.resumeBtn}</span>
                </>
              )}
            </button>
          )}

          {progress.failedChunks > 0 && progress.status !== 'running' && (
            <button
              type="button"
              onClick={onRetryFailed}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-lg border border-amber-400 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{copy.retryFailedBtn}</span>
            </button>
          )}
        </div>

        {progress.totalCues > 0 && (
          <div className="flex-1 min-w-[200px] max-w-sm">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1 tabular-nums font-mono">
              <span>
                {progress.completedCues} / {progress.totalCues} {copy.cuesCountLabel}
              </span>
              <span>{percent}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-200"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {progress.errorMessage && (
        <p className="text-xs text-red-600 dark:text-red-400">{progress.errorMessage}</p>
      )}
    </section>
  );
}
