import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import { isRtlLanguage } from '../lib/languages.ts';
import { findActiveCue, formatCueTimestamp } from '../lib/subtitleUtils.ts';
import type { UiCopy } from '../lib/i18n.ts';
import type { SubtitleCue } from '../lib/types.ts';

interface CueEditorPanelProps {
  copy: UiCopy;
  cues: SubtitleCue[];
  currentTime: number;
  sourceLang: string;
  targetLang: string;
  isLoading: boolean;
  onSeekTo: (timeSec: number) => void;
  onEditCue: (id: string, nextTranslatedText: string) => void;
}

const PAGE_SIZE = 100;

export function CueEditorPanel({
  copy,
  cues,
  currentTime,
  sourceLang,
  targetLang,
  isLoading,
  onSeekTo,
  onEditCue,
}: CueEditorPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [page, setPage] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const activeRowRef = useRef<HTMLDivElement>(null);

  const activeCue = useMemo(() => findActiveCue(cues, currentTime), [cues, currentTime]);

  const filteredCues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return cues;
    return cues.filter(
      (c) =>
        c.originalText.toLowerCase().includes(q) ||
        c.translatedText.toLowerCase().includes(q)
    );
  }, [cues, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredCues.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    setPage(0);
  }, [searchQuery]);

  useEffect(() => {
    if (!autoScroll || !activeCue || currentTime <= 0) return;
    const idx = filteredCues.findIndex((c) => c.id === activeCue.id);
    if (idx !== -1) {
      const targetPage = Math.floor(idx / PAGE_SIZE);
      if (targetPage !== safePage) {
        setPage(targetPage);
      }
    }
  }, [activeCue?.id, autoScroll, currentTime, filteredCues, safePage]);

  useEffect(() => {
    if (!autoScroll || currentTime <= 0) return;
    const container = listRef.current;
    const row = activeRowRef.current;
    if (!container || !row) return;
    const rowTop = row.offsetTop - container.offsetTop;
    const rowBottom = rowTop + row.offsetHeight;
    if (rowTop < container.scrollTop || rowBottom > container.scrollTop + container.clientHeight) {
      container.scrollTo({
        top: Math.max(0, rowTop - 16),
        behavior: 'smooth',
      });
    }
  }, [activeCue?.id, autoScroll, currentTime, safePage]);

  const visibleCues = useMemo(() => {
    const start = safePage * PAGE_SIZE;
    return filteredCues.slice(start, start + PAGE_SIZE);
  }, [filteredCues, safePage]);

  const targetRtl = isRtlLanguage(targetLang);
  const sourceRtl = isRtlLanguage(sourceLang);

  return (
    <section
      id="cue-editor"
      aria-label={copy.editorTitle}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[460px] lg:h-[680px] min-w-0"
    >
      {/* Header & Filter Bar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {copy.editorTitle}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ({filteredCues.length})
          </span>
        </div>

        <div className="flex items-center gap-3 flex-wrap w-full sm:w-auto">
          <div className="relative flex items-center flex-1 sm:flex-initial min-w-0">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label={copy.searchCuesPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchCuesPlaceholder}
              className="ps-8 pe-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-full sm:w-52 min-w-0 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-emerald-600"
            />
            <span>{copy.autoScrollLabel}</span>
          </label>
        </div>
      </div>

      {/* Pagination Bar for Long Videos (>100 cues, e.g. 2-hour timelines) */}
      {totalPages > 1 && (
        <div
          dir="ltr"
          className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => {
              setPage((p) => Math.max(0, p - 1));
              listRef.current?.scrollTo({ top: 0 });
            }}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 cursor-pointer"
          >
            ← Prev
          </button>
          <span className="inline-flex items-center gap-1.5" dir="auto">
            <span>
              {copy.pageLabel} {safePage + 1}/{totalPages}
            </span>
            <span aria-hidden="true">·</span>
            <span dir="ltr">
              #{safePage * PAGE_SIZE + 1}–
              {Math.min((safePage + 1) * PAGE_SIZE, filteredCues.length)}
            </span>
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => {
              setPage((p) => Math.min(totalPages - 1, p + 1));
              listRef.current?.scrollTo({ top: 0 });
            }}
            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40 cursor-pointer"
          >
            Next →
          </button>
        </div>
      )}

      {/* Body */}
      <div
        ref={listRef}
        data-testid="cue-list"
        className="flex-1 overflow-y-auto studio-scroll divide-y divide-slate-100 dark:divide-slate-800/80"
      >
        {isLoading && cues.length === 0 ? (
          <div className="p-4 space-y-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : cues.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <Clock className="w-8 h-8 text-slate-400 mb-3" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {copy.emptyCuesTitle}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
              {copy.emptyCuesBody}
            </p>
          </div>
        ) : (
          visibleCues.map((cue) => {
            const isActive = activeCue?.id === cue.id;
            return (
              <div
                key={cue.id}
                ref={isActive ? activeRowRef : undefined}
                className={`p-3.5 transition-colors ${
                  isActive
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <button
                    type="button"
                    onClick={() => onSeekTo(cue.startTime)}
                    className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <span>#{cue.index}</span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr">
                      {formatCueTimestamp(cue.startTime)} → {formatCueTimestamp(cue.endTime)}
                    </span>
                  </button>

                  {cue.confidence && (
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                      {cue.confidence.toUpperCase()}
                    </span>
                  )}
                </div>

                {/* Source Line */}
                <p
                  dir={sourceRtl ? 'rtl' : 'ltr'}
                  className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 leading-relaxed"
                >
                  {cue.originalText}
                </p>

                {/* Editable Translation */}
                <label htmlFor={`cue-edit-${cue.id}`} className="sr-only">
                  Edit subtitle line {cue.index}
                </label>
                <textarea
                  id={`cue-edit-${cue.id}`}
                  dir={targetRtl ? 'rtl' : 'ltr'}
                  rows={2}
                  value={cue.translatedText}
                  onChange={(e) => onEditCue(cue.id, e.target.value)}
                  placeholder="..."
                  className="w-full px-2.5 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 resize-none leading-relaxed"
                />
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
