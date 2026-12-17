export type UiLanguage = 'ckb' | 'kmr' | 'en';

export type TranslationEngine = 'gemini' | 'hybrid' | 'google';

export type SubtitlePosition = 'bottom' | 'middle' | 'top';

export type SubtitleBgStyle = 'pill' | 'bar' | 'outline' | 'none';

export interface SubtitleCue {
  id: string;
  index: number;
  startTime: number; // seconds
  endTime: number;   // seconds
  originalText: string;
  translatedText: string;
  confidence?: 'ai' | 'nmt' | 'hybrid' | 'edited';
}

export interface SubtitleStyle {
  fontFamily: string;
  fontSize: number; // px (14 - 48)
  fontWeight: '400' | '600' | '700';
  position: SubtitlePosition;
  verticalMargin: number; // percentage from edge (2 - 25)
  textColor: string;
  bgStyle: SubtitleBgStyle;
  bgColor: string;
  bgOpacity: number; // 0 - 1
  bilingual: boolean;
  lineHeight: number;
}

export interface CaptionTrackInfo {
  languageCode: string;
  name: string;
  kind: 'manual' | 'asr';
  baseUrl: string;
}

export interface VideoMetadata {
  videoId: string | null;
  url: string;
  localVideoUrl?: string;
  title: string;
  author: string;
  thumbnailUrl: string;
  durationSeconds: number;
  sourceMode: 'youtube-captions' | 'youtube-ai' | 'srt-upload' | 'audio-ai' | 'demo';
  availableTracks: CaptionTrackInfo[];
  activeTrackLang: string;
  isDemo?: boolean;
}

export interface SubtitleChunk {
  chunkIndex: number;
  cues: SubtitleCue[];
  contextBefore: string[];
  contextAfter: string[];
}

export interface TranslationProgress {
  status: 'idle' | 'running' | 'paused' | 'completed' | 'error';
  totalCues: number;
  completedCues: number;
  totalChunks: number;
  completedChunks: number;
  failedChunks: number;
  startedAt: number | null;
  errorMessage: string | null;
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = {
  fontFamily: 'Vazirmatn',
  fontSize: 24,
  fontWeight: '600',
  position: 'bottom',
  verticalMargin: 6,
  textColor: '#FFFFFF',
  bgStyle: 'pill',
  bgColor: '#090D16',
  bgOpacity: 0.82,
  bilingual: false,
  lineHeight: 1.45,
};
