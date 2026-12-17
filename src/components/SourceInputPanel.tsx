import { useRef, useState } from 'react';
import { FileText, Link2, Loader2, Mic, Upload } from 'lucide-react';
import { extractYouTubeVideoId } from '../lib/subtitleUtils.ts';
import type { UiCopy } from '../lib/i18n.ts';

interface SourceInputPanelProps {
  copy: UiCopy;
  youtubeUrl: string;
  onYoutubeUrlChange: (val: string) => void;
  onInspectYoutube: (overrideUrl?: string) => void;
  isInspecting: boolean;
  onLoadSrtText: (rawText: string, fileName?: string) => void;
  onTranscribeAudio: (file: File) => void;
  isTranscribingAudio: boolean;
  errorMessage: string | null;
}

export function SourceInputPanel({
  copy,
  youtubeUrl,
  onYoutubeUrlChange,
  onInspectYoutube,
  isInspecting,
  onLoadSrtText,
  onTranscribeAudio,
  isTranscribingAudio,
  errorMessage,
}: SourceInputPanelProps) {
  const [activeTab, setActiveTab] = useState<'youtube' | 'srt' | 'audio'>('youtube');
  const [srtDraft, setSrtDraft] = useState('');
  const srtFileRef = useRef<HTMLInputElement>(null);
  const audioFileRef = useRef<HTMLInputElement>(null);

  const handleSrtFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setSrtDraft(text);
    onLoadSrtText(text, file.name);
    e.target.value = '';
  };

  const handleAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onTranscribeAudio(file);
    e.target.value = '';
  };

  return (
    <section
      aria-label="Video and Subtitle Source"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5"
    >
      {/* Input Mode Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div
          role="tablist"
          aria-label="Source input method"
          className="flex flex-wrap sm:inline-flex w-full sm:w-auto items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'youtube'}
            onClick={() => setActiveTab('youtube')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'youtube'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.tabYoutube}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'srt'}
            onClick={() => setActiveTab('srt')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'srt'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.tabUploadSrt}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audio'}
            onClick={() => setActiveTab('audio')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'audio'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.tabUploadAudio}</span>
          </button>
        </div>
      </div>

      {/* Tab 1: YouTube URL */}
      {activeTab === 'youtube' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onInspectYoutube();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <label htmlFor="youtube-url-input" className="sr-only">
            {copy.tabYoutube}
          </label>
          <input
            id="youtube-url-input"
            type="text"
            dir="ltr"
            value={youtubeUrl}
            onChange={(e) => onYoutubeUrlChange(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData?.getData('text') || '';
              if (pasted && extractYouTubeVideoId(pasted)) {
                e.preventDefault();
                const cleaned = pasted.trim();
                onYoutubeUrlChange(cleaned);
                onInspectYoutube(cleaned);
              }
            }}
            placeholder={copy.urlPlaceholder}
            className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <button
            type="submit"
            disabled={isInspecting || !youtubeUrl.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-slate-900 dark:bg-emerald-700 text-white hover:bg-slate-800 dark:hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isInspecting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{isInspecting ? copy.fetchingVideo : copy.fetchVideoBtn}</span>
          </button>
        </form>
      )}

      {/* Tab 2: SRT / VTT Upload & Paste */}
      {activeTab === 'srt' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={srtFileRef}
              type="file"
              accept=".srt,.vtt,.txt"
              onChange={handleSrtFile}
              className="hidden"
              id="srt-file-upload"
            />
            <button
              type="button"
              onClick={() => srtFileRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{copy.uploadSrtFileLabel}</span>
            </button>
          </div>
          <label htmlFor="srt-paste-area" className="sr-only">
            {copy.pasteSrtPlaceholder}
          </label>
          <textarea
            id="srt-paste-area"
            dir="ltr"
            rows={4}
            value={srtDraft}
            onChange={(e) => setSrtDraft(e.target.value)}
            placeholder={copy.pasteSrtPlaceholder}
            className="w-full px-3.5 py-2.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!srtDraft.trim()}
              onClick={() => onLoadSrtText(srtDraft)}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900 dark:bg-emerald-700 text-white hover:bg-slate-800 dark:hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {copy.loadSrtBtn}
            </button>
          </div>
        </div>
      )}

      {/* Tab 3: Audio Transcription */}
      {activeTab === 'audio' && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {copy.uploadAudioHint}
          </p>
          <input
            ref={audioFileRef}
            type="file"
            accept="audio/*,video/*"
            onChange={handleAudioFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={isTranscribingAudio}
            onClick={() => audioFileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-slate-900 dark:bg-emerald-700 text-white hover:bg-slate-800 dark:hover:bg-emerald-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isTranscribingAudio ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mic className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isTranscribingAudio ? copy.transcribingAudio : copy.transcribeAudioBtn}</span>
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-3 px-3.5 py-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300"
        >
          {errorMessage}
        </div>
      )}
    </section>
  );
}
