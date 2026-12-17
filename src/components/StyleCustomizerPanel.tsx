import { RotateCcw } from 'lucide-react';
import { SUBTITLE_FONT_OPTIONS } from '../lib/languages.ts';
import type { UiCopy } from '../lib/i18n.ts';
import {
  DEFAULT_SUBTITLE_STYLE,
  type SubtitleBgStyle,
  type SubtitlePosition,
  type SubtitleStyle,
} from '../lib/types.ts';

interface StyleCustomizerPanelProps {
  copy: UiCopy;
  styleConfig: SubtitleStyle;
  onChange: (next: SubtitleStyle) => void;
}

const TEXT_COLOR_PRESETS = ['#FFFFFF', '#FDE047', '#A7F3D0', '#BAE6FD', '#FCA5A5'];
const BG_COLOR_PRESETS = ['#090D16', '#000000', '#1E293B', '#064E3B'];

export function StyleCustomizerPanel({
  copy,
  styleConfig,
  onChange,
}: StyleCustomizerPanelProps) {
  const update = <K extends keyof SubtitleStyle>(key: K, value: SubtitleStyle[K]) => {
    onChange({ ...styleConfig, [key]: value });
  };

  return (
    <section
      id="style-lab"
      aria-label={copy.styleSectionTitle}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {copy.styleSectionTitle}
        </h3>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_SUBTITLE_STYLE)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{copy.resetStyleBtn}</span>
        </button>
      </div>

      {/* Position: Bottom / Middle / Top */}
      <div>
        <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          {copy.positionLabel}
        </span>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(
            [
              { id: 'bottom', label: copy.posBottom },
              { id: 'middle', label: copy.posMiddle },
              { id: 'top', label: copy.posTop },
            ] as Array<{ id: SubtitlePosition; label: string }>
          ).map((pos) => (
            <button
              key={pos.id}
              type="button"
              onClick={() => update('position', pos.id)}
              className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                styleConfig.position === pos.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {pos.label}
            </button>
          ))}
        </div>
      </div>

      {/* Font Family */}
      <div>
        <label
          htmlFor="subtitle-font-select"
          className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
        >
          {copy.fontFamilyLabel}
        </label>
        <select
          id="subtitle-font-select"
          value={styleConfig.fontFamily}
          onChange={(e) => update('fontFamily', e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        >
          {SUBTITLE_FONT_OPTIONS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {/* Font Size & Edge Margin Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label
              htmlFor="font-size-slider"
              className="font-semibold text-slate-600 dark:text-slate-300"
            >
              {copy.fontSizeLabel}
            </label>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              {styleConfig.fontSize}px
            </span>
          </div>
          <input
            id="font-size-slider"
            type="range"
            dir="ltr"
            min={14}
            max={48}
            step={1}
            value={styleConfig.fontSize}
            onChange={(e) => update('fontSize', Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label
              htmlFor="vertical-margin-slider"
              className="font-semibold text-slate-600 dark:text-slate-300"
            >
              {copy.verticalMarginLabel}
            </label>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
              {styleConfig.verticalMargin}%
            </span>
          </div>
          <input
            id="vertical-margin-slider"
            type="range"
            dir="ltr"
            min={2}
            max={24}
            step={1}
            value={styleConfig.verticalMargin}
            onChange={(e) => update('verticalMargin', Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>
      </div>

      {/* Backdrop Style */}
      <div>
        <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          {copy.bgStyleLabel}
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(
            [
              { id: 'pill', label: copy.bgPill },
              { id: 'bar', label: copy.bgBar },
              { id: 'outline', label: copy.bgOutline },
              { id: 'none', label: copy.bgNone },
            ] as Array<{ id: SubtitleBgStyle; label: string }>
          ).map((bg) => (
            <button
              key={bg.id}
              type="button"
              onClick={() => update('bgStyle', bg.id)}
              className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                styleConfig.bgStyle === bg.id
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              {bg.label}
            </button>
          ))}
        </div>
      </div>

      {/* Colors & Opacity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            {copy.textColorLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {TEXT_COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Text color ${c}`}
                onClick={() => update('textColor', c)}
                className={`w-6 h-6 rounded-full border shrink-0 cursor-pointer ${
                  styleConfig.textColor.toUpperCase() === c
                    ? 'ring-2 ring-emerald-600 ring-offset-2 dark:ring-offset-slate-900 border-slate-400'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom text color"
              value={styleConfig.textColor}
              onChange={(e) => update('textColor', e.target.value)}
              className="w-7 h-7 rounded border border-slate-300 dark:border-slate-700 shrink-0 cursor-pointer bg-transparent"
            />
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {copy.bgColorLabel} · {Math.round(styleConfig.bgOpacity * 100)}%
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {BG_COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Backdrop color ${c}`}
                onClick={() => update('bgColor', c)}
                className={`w-6 h-6 rounded-full border shrink-0 cursor-pointer ${
                  styleConfig.bgColor.toUpperCase() === c
                    ? 'ring-2 ring-emerald-600 ring-offset-2 dark:ring-offset-slate-900 border-slate-400'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <input
              type="range"
              aria-label={copy.bgOpacityLabel}
              dir="ltr"
              min={0.15}
              max={1}
              step={0.05}
              value={styleConfig.bgOpacity}
              onChange={(e) => update('bgOpacity', Number(e.target.value))}
              className="flex-1 min-w-[80px] accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Toggles: Bilingual & Bold */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={styleConfig.bilingual}
            onChange={(e) => update('bilingual', e.target.checked)}
            className="w-4 h-4 rounded accent-emerald-600"
          />
          <span>{copy.bilingualToggle}</span>
        </label>

        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={styleConfig.fontWeight === '700'}
            onChange={(e) => update('fontWeight', e.target.checked ? '700' : '600')}
            className="w-4 h-4 rounded accent-emerald-600"
          />
          <span>{copy.boldToggle}</span>
        </label>
      </div>
    </section>
  );
}
