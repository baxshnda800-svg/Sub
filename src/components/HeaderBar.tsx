import type { UiCopy } from '../lib/i18n.ts';

interface HeaderBarProps {
  copy: UiCopy;
  onNavigate: (sectionId: string) => void;
  onOpenExport: () => void;
  canExport: boolean;
}

export function HeaderBar({
  copy,
  onNavigate,
  onOpenExport,
  canExport,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#workspace-top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('workspace-top');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 font-display"
        >
          {copy.brand}
        </a>

        {/* Zone 2: 4 Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => onNavigate('workspace-top')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            {copy.navWorkspace}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('style-lab')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            {copy.navStyle}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cue-editor')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer"
          >
            {copy.navEditor}
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenExport}
            disabled={!canExport}
            className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.exportPrimaryBtn}
          </button>
        </div>
      </div>
    </header>
  );
}
