import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Film, Loader2, Upload, X } from 'lucide-react';
import { exportASS, exportSRT, exportTXT, exportVTT } from '../lib/subtitleUtils.ts';
import type { UiCopy } from '../lib/i18n.ts';
import type { SubtitleCue, SubtitleStyle, VideoMetadata } from '../lib/types.ts';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  copy: UiCopy;
  cues: SubtitleCue[];
  styleConfig: SubtitleStyle;
  metadata: VideoMetadata | null;
  targetLang: string;
  localVideoFile?: File | null;
  onAttachLocalVideo?: (file: File) => void;
}

type ExportFormat = 'srt' | 'ass' | 'vtt' | 'txt';

export function ExportModal({
  open,
  onClose,
  copy,
  cues,
  styleConfig,
  metadata,
  targetLang,
  localVideoFile,
  onAttachLocalVideo,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>('srt');
  const [bilingual, setBilingual] = useState(styleConfig.bilingual);
  const [copied, setCopied] = useState(false);
  const [isBurningVideo, setIsBurningVideo] = useState(false);
  const [burnError, setBurnError] = useState<string | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);

  const outputText = useMemo(() => {
    if (!open) return '';
    if (format === 'srt') return exportSRT(cues, { bilingual });
    if (format === 'vtt') return exportVTT(cues, styleConfig, { bilingual });
    if (format === 'ass') {
      return exportASS(cues, styleConfig, {
        bilingual,
        title: metadata?.title || 'KurdSub Studio',
      });
    }
    return exportTXT(cues, { bilingual });
  }, [open, format, bilingual, cues, styleConfig, metadata?.title]);

  if (!open) return null;

  const safeSlug =
    (metadata?.title || 'subtitles')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'kurdsub-subtitles';

  const fileName = `${safeSlug}.${targetLang}.${format}`;

  const handleDownload = () => {
    const blob = new Blob([outputText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadVideoWithSubtitles = async (overrideFile?: File) => {
    const chosenFile = overrideFile || localVideoFile || null;
    if (!chosenFile && !metadata?.url) {
      setBurnError(copy.burnVideoSelectHint);
      return;
    }

    setBurnError(null);
    setIsBurningVideo(true);

    try {
      const assForBurn = exportASS(cues, styleConfig, {
        bilingual,
        title: metadata?.title || 'KurdSub Studio',
        forVideoBurn: true,
      });

      const fd = new FormData();
      fd.append('assContent', assForBurn);
      fd.append('title', metadata?.title || 'kurdsub-video');
      if (chosenFile) {
        fd.append('video', chosenFile);
      } else if (metadata?.url) {
        fd.append('youtubeUrl', metadata.url);
      }

      const res = await fetch('/api/export/video', {
        method: 'POST',
        body: fd,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setBurnError(
          errData?.message ||
            'Could not render subtitled MP4 video. Attach a local MP4/WebM file to export directly.'
        );
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeSlug}-kurdsub.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setBurnError(err?.message || 'Failed to render subtitled video.');
    } finally {
      setIsBurningVideo(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h2
            id="export-modal-heading"
            className="text-base font-bold text-slate-900 dark:text-slate-100"
          >
            {copy.exportModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto studio-scroll">
          {/* Burned-In Subtitled MP4 Video Export Box */}
          <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Film className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  {copy.burnVideoSectionTitle}
                </span>
              </div>
              {localVideoFile && (
                <span
                  dir="ltr"
                  className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300 truncate max-w-[220px]"
                >
                  {localVideoFile.name} (
                  {localVideoFile.size >= 1024 * 1024
                    ? `${(localVideoFile.size / (1024 * 1024)).toFixed(1)}MB`
                    : `${Math.max(1, Math.round(localVideoFile.size / 1024))}KB`}
                  )
                </span>
              )}
            </div>

            {!localVideoFile && (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {copy.burnVideoSelectHint}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={videoFileInputRef}
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onAttachLocalVideo?.(file);
                    setBurnError(null);
                  }
                  e.target.value = '';
                }}
                className="hidden"
              />

              {onAttachLocalVideo && (
                <button
                  type="button"
                  data-testid="choose-burn-video-btn"
                  disabled={isBurningVideo}
                  onClick={() => videoFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.chooseVideoFileBtn}</span>
                </button>
              )}

              <button
                type="button"
                data-testid="export-video-mp4-btn"
                disabled={isBurningVideo || cues.length === 0}
                onClick={() => handleDownloadVideoWithSubtitles()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isBurningVideo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isBurningVideo ? copy.burningVideoBtn : copy.downloadVideoBtn}</span>
              </button>
            </div>

            {burnError && (
              <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                {burnError}
              </p>
            )}
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              {copy.exportFormatLabel}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'srt', label: '.SRT (Standard)' },
                  { id: 'ass', label: '.ASS (Styled)' },
                  { id: 'vtt', label: '.VTT (Web)' },
                  { id: 'txt', label: '.TXT (Plain)' },
                ] as Array<{ id: ExportFormat; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  dir="ltr"
                  onClick={() => setFormat(item.id)}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    format === item.id
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={bilingual}
              onChange={(e) => setBilingual(e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600"
            />
            <span>{copy.exportBilingualLabel}</span>
          </label>

          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-mono">
              <span dir="ltr">{fileName}</span>
              <span>{cues.length} cues</span>
            </div>
            <pre
              dir="ltr"
              className="h-44 overflow-y-auto studio-scroll p-3 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 whitespace-pre-wrap"
            >
              {outputText.slice(0, 4000)}
              {outputText.length > 4000 ? '\n... (truncated in preview)' : ''}
            </pre>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{copied ? copy.copiedLabel : copy.copyClipboardBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{copy.downloadFileBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
