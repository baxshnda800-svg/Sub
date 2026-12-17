import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Film,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { isRtlLanguage } from '../lib/languages.ts';
import {
  findActiveCue,
  formatDisplayTime,
  reconcilePlayerTime,
  type PendingSeekState,
} from '../lib/subtitleUtils.ts';
import type { UiCopy } from '../lib/i18n.ts';
import type { SubtitleCue, SubtitleStyle, VideoMetadata } from '../lib/types.ts';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface VideoPlayerStageProps {
  copy: UiCopy;
  metadata: VideoMetadata | null;
  cues: SubtitleCue[];
  styleConfig: SubtitleStyle;
  targetLang: string;
  sourceLang: string;
  currentTime: number;
  onTimeUpdate: (timeSec: number) => void;
  isPlaying: boolean;
  onPlayingChange: (playing: boolean) => void;
  seekTrigger: { time: number; seq: number } | null;
  hasIncompleteFullVideo?: boolean;
  onAutoTranscribeFullVideo?: () => void;
  onStopAutoTranscribe?: () => void;
  isAutoTranscribing?: boolean;
  transcribeProgressLabel?: string | null;
  onAttachLocalVideo?: (file: File) => void;
  onDurationDetected?: (durationSeconds: number) => void;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').padEnd(6, '0').slice(0, 6);
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function VideoPlayerStage({
  copy,
  metadata,
  cues,
  styleConfig,
  targetLang,
  sourceLang,
  currentTime,
  onTimeUpdate,
  isPlaying,
  onPlayingChange,
  seekTrigger,
  hasIncompleteFullVideo,
  onAutoTranscribeFullVideo,
  onStopAutoTranscribe,
  isAutoTranscribing,
  transcribeProgressLabel,
  onAttachLocalVideo,
  onDurationDetected,
}: VideoPlayerStageProps) {
  const onDurationDetectedRef = useRef(onDurationDetected);
  onDurationDetectedRef.current = onDurationDetected;
  const onTimeUpdateRef = useRef(onTimeUpdate);
  onTimeUpdateRef.current = onTimeUpdate;
  const fullscreenContainerRef = useRef<HTMLDivElement>(null);
  const wasNativeFullscreenRef = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const ytContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<any>(null);
  const htmlVideoRef = useRef<HTMLVideoElement>(null);
  const attachVideoInputRef = useRef<HTMLInputElement>(null);
  const triedNoCookieRef = useRef(false);
  const ytSyncRef = useRef<{ ytTime: number; wallTime: number }>({ ytTime: 0, wallTime: 0 });
  const pendingSeekRef = useRef<PendingSeekState | null>(null);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const effectiveDurationRef = useRef(30);
  const [ytReady, setYtReady] = useState(false);
  const [ytEmbedHost, setYtEmbedHost] = useState<'https://www.youtube.com' | 'https://www.youtube-nocookie.com'>('https://www.youtube.com');
  const [embedErrorCode, setEmbedErrorCode] = useState<number | null>(null);
  const [localVideoDuration, setLocalVideoDuration] = useState<number>(0);
  const [stageWidth, setStageWidth] = useState(760);
  const [isMaxScreen, setIsMaxScreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element | null }).webkitFullscreenElement;
      if (wasNativeFullscreenRef.current && !fsEl) {
        wasNativeFullscreenRef.current = false;
        setIsMaxScreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    if (!isMaxScreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMaxScreen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMaxScreen]);

  const toggleMaxScreen = async () => {
    const next = !isMaxScreen;
    setIsMaxScreen(next);
    const el = fullscreenContainerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (next) {
      if (el) {
        try {
          if (el.requestFullscreen) {
            await el.requestFullscreen();
            wasNativeFullscreenRef.current = true;
          } else if (el.webkitRequestFullscreen) {
            await el.webkitRequestFullscreen();
            wasNativeFullscreenRef.current = true;
          }
        } catch {
          // CSS fixed full-viewport fallback remains active when native fullscreen is blocked (e.g. iframe/iOS)
          wasNativeFullscreenRef.current = false;
        }
      }
    } else {
      wasNativeFullscreenRef.current = false;
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 0) setStageWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isMaxScreen]);

  const scaledFontSize = Math.max(
    12,
    Math.round(styleConfig.fontSize * Math.max(0.75, Math.min(1.4, stageWidth / 760)))
  );

  const localVideoUrl = metadata?.localVideoUrl || '';
  const hasLocalVideo = Boolean(localVideoUrl);
  const hasYouTubeVideo = Boolean(metadata?.videoId) && !hasLocalVideo;
  const canDriveYouTube = hasYouTubeVideo && ytReady && embedErrorCode === null;

  const effectiveDuration = useMemo(() => {
    const lastCueEnd = cues[cues.length - 1]?.endTime || 0;
    return Math.max(metadata?.durationSeconds || 0, localVideoDuration, lastCueEnd, 30);
  }, [metadata?.durationSeconds, localVideoDuration, cues]);

  // Reset embed retry/error & seek state when videoId or localVideoUrl changes
  useEffect(() => {
    triedNoCookieRef.current = false;
    pendingSeekRef.current = null;
    ytSyncRef.current = { ytTime: 0, wallTime: performance.now() };
    setYtEmbedHost('https://www.youtube.com');
    setEmbedErrorCode(null);
    setLocalVideoDuration(0);
  }, [metadata?.videoId, localVideoUrl]);

  // Initialize YouTube IFrame API when a YouTube videoId is active without local video override
  useEffect(() => {
    if (!hasYouTubeVideo || !metadata?.videoId) {
      if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === 'function') {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      setYtReady(false);
      return;
    }

    const videoId = metadata.videoId;
    let cancelled = false;

    const mountPlayer = () => {
      if (cancelled || !ytContainerRef.current || !window.YT?.Player) return;
      if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === 'function') {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
      ytContainerRef.current.innerHTML = '';
      const mountEl = document.createElement('div');
      ytContainerRef.current.appendChild(mountEl);

      ytPlayerRef.current = new window.YT.Player(mountEl, {
        host: ytEmbedHost,
        videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          rel: 0,
          modestbranding: 1,
          cc_load_policy: 0,
          fs: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
        events: {
          onReady: (ev: any) => {
            if (cancelled) return;
            setYtReady(true);
            const ytDur = Number(ev?.target?.getDuration?.() || 0);
            if (ytDur > 0) {
              onDurationDetectedRef.current?.(Math.ceil(ytDur));
            }
          },
          onStateChange: (ev: any) => {
            if (cancelled) return;
            const ytDur = Number(ev?.target?.getDuration?.() || 0);
            if (ytDur > 0) {
              onDurationDetectedRef.current?.(Math.ceil(ytDur));
            }
            const cur = Number(ev?.target?.getCurrentTime?.() || 0);
            const now = performance.now();
            const rec = reconcilePlayerTime({
              rawTime: cur,
              playerState: Number(ev?.data),
              prevTrackedTime: currentTimeRef.current,
              lastYtTime: ytSyncRef.current.ytTime,
              lastWallMs: ytSyncRef.current.wallTime,
              nowMs: now,
              playbackRate: Number(ev?.target?.getPlaybackRate?.() || 1) || 1,
              pendingSeek: pendingSeekRef.current,
            });
            if (rec.clearPendingSeek) pendingSeekRef.current = null;
            if (!rec.ignoreUpdate) {
              ytSyncRef.current = { ytTime: rec.nextYtTime, wallTime: rec.nextWallMs };
              onTimeUpdateRef.current(rec.nextTime);
            }
            if (ev.data === 1) onPlayingChange(true);
            else if (ev.data === 2 || ev.data === 0) onPlayingChange(false);
          },
          onError: (ev: any) => {
            if (cancelled) return;
            const code = Number(ev?.data || 150);
            if (!triedNoCookieRef.current && ytEmbedHost !== 'https://www.youtube-nocookie.com') {
              triedNoCookieRef.current = true;
              setYtEmbedHost('https://www.youtube-nocookie.com');
              return;
            }
            setYtReady(false);
            setEmbedErrorCode(code);
          },
        },
      });
    };

    if (window.YT?.Player) {
      mountPlayer();
    } else {
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        mountPlayer();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [hasYouTubeVideo, metadata?.videoId, ytEmbedHost]);

  effectiveDurationRef.current = effectiveDuration;

  // High-precision 25ms sync loop across native <video>, interpolated YouTube IFrame API, and fallback clock
  useEffect(() => {
    const shouldPollLocal = hasLocalVideo && isPlaying;
    const shouldPollYt = canDriveYouTube && isPlaying;
    const shouldTickFallback =
      (!hasLocalVideo && (!hasYouTubeVideo || embedErrorCode !== null)) && isPlaying;
    if (!shouldPollLocal && !shouldPollYt && !shouldTickFallback) return;

    let lastWall = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - lastWall) / 1000;
      lastWall = now;

      if (hasLocalVideo && htmlVideoRef.current) {
        if (!htmlVideoRef.current.seeking) {
          const t = Number(htmlVideoRef.current.currentTime.toFixed(2));
          if (Math.abs(t - currentTimeRef.current) >= 0.02) {
            onTimeUpdate(t);
          }
        }
      } else if (canDriveYouTube && ytPlayerRef.current?.getCurrentTime) {
        try {
          const state = ytPlayerRef.current.getPlayerState?.();
          const rawYt = Number(ytPlayerRef.current.getCurrentTime()) || 0;
          const rate = Number(ytPlayerRef.current.getPlaybackRate?.() || 1) || 1;
          const rec = reconcilePlayerTime({
            rawTime: rawYt,
            playerState: typeof state === 'number' ? state : undefined,
            prevTrackedTime: currentTimeRef.current,
            lastYtTime: ytSyncRef.current.ytTime,
            lastWallMs: ytSyncRef.current.wallTime,
            nowMs: now,
            playbackRate: rate,
            pendingSeek: pendingSeekRef.current,
          });
          if (rec.clearPendingSeek) pendingSeekRef.current = null;
          if (!rec.ignoreUpdate) {
            ytSyncRef.current = { ytTime: rec.nextYtTime, wallTime: rec.nextWallMs };
            if (Math.abs(rec.nextTime - currentTimeRef.current) >= 0.02) {
              onTimeUpdate(rec.nextTime);
            }
          }
        } catch {
          // ignore
        }
      } else {
        const dur = effectiveDurationRef.current;
        const next = currentTimeRef.current + dt;
        onTimeUpdate(next >= dur ? 0 : Number(next.toFixed(2)));
      }
    }, 25);

    return () => window.clearInterval(interval);
  }, [hasLocalVideo, hasYouTubeVideo, embedErrorCode, isPlaying, canDriveYouTube, onTimeUpdate]);

  // Also sync if user scrubs or double-tap skips inside the YouTube iframe while paused/buffering
  useEffect(() => {
    if (!canDriveYouTube || isPlaying) return;
    const watcher = window.setInterval(() => {
      try {
        const state = ytPlayerRef.current?.getPlayerState?.();
        const rawYt = Number(ytPlayerRef.current?.getCurrentTime?.() || 0);
        const rec = reconcilePlayerTime({
          rawTime: rawYt,
          playerState: typeof state === 'number' ? state : undefined,
          prevTrackedTime: currentTimeRef.current,
          lastYtTime: ytSyncRef.current.ytTime,
          lastWallMs: ytSyncRef.current.wallTime,
          nowMs: performance.now(),
          pendingSeek: pendingSeekRef.current,
        });
        if (rec.clearPendingSeek) pendingSeekRef.current = null;
        if (!rec.ignoreUpdate && Math.abs(rec.nextTime - currentTimeRef.current) >= 0.1) {
          ytSyncRef.current = { ytTime: rec.nextYtTime, wallTime: rec.nextWallMs };
          onTimeUpdate(rec.nextTime);
        }
      } catch {
        // ignore
      }
    }, 200);
    return () => window.clearInterval(watcher);
  }, [canDriveYouTube, isPlaying, onTimeUpdate]);

  const seekPlaybackTo = (nextSec: number) => {
    const dur = Math.max(effectiveDurationRef.current, effectiveDuration);
    const clamped = Number(Math.max(0, Math.min(dur, nextSec)).toFixed(2));
    const now = performance.now();
    currentTimeRef.current = clamped;
    ytSyncRef.current = { ytTime: clamped, wallTime: now };
    pendingSeekRef.current = { targetTime: clamped, expiresAt: now + 1200 };
    if (hasLocalVideo && htmlVideoRef.current) {
      htmlVideoRef.current.currentTime = clamped;
    } else if (canDriveYouTube && ytPlayerRef.current?.seekTo) {
      try {
        ytPlayerRef.current.seekTo(clamped, true);
      } catch {
        // ignore
      }
    }
    onTimeUpdate(clamped);
  };

  const seekPlaybackRef = useRef(seekPlaybackTo);
  seekPlaybackRef.current = seekPlaybackTo;

  // Allow keyboard ArrowLeft (-10s) / ArrowRight (+10s) when not typing in form fields
  useEffect(() => {
    if (!metadata && cues.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekPlaybackRef.current(currentTimeRef.current - 10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekPlaybackRef.current(currentTimeRef.current + 10);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [metadata, cues.length]);

  // Handle external seek (e.g., clicking a cue in the timeline)
  useEffect(() => {
    if (!seekTrigger) return;
    seekPlaybackRef.current(seekTrigger.time);
  }, [seekTrigger]);

  const togglePlay = () => {
    if (hasLocalVideo && htmlVideoRef.current) {
      if (htmlVideoRef.current.paused) {
        htmlVideoRef.current.play().catch(() => {});
      } else {
        htmlVideoRef.current.pause();
      }
      return;
    }
    if (canDriveYouTube && ytPlayerRef.current) {
      try {
        if (isPlaying) ytPlayerRef.current.pauseVideo?.();
        else ytPlayerRef.current.playVideo?.();
      } catch {
        onPlayingChange(!isPlaying);
      }
    } else {
      onPlayingChange(!isPlaying);
    }
  };

  const activeCue = useMemo(() => findActiveCue(cues, currentTime), [cues, currentTime]);

  const fallbackPreviewCue: SubtitleCue | null =
    activeCue ||
    (cues.length > 0 && !isPlaying && currentTime === 0 && cues[0].startTime <= 0.5
      ? cues[0]
      : null);

  const targetRtl = isRtlLanguage(targetLang);
  const sourceRtl = isRtlLanguage(sourceLang === 'auto' ? metadata?.activeTrackLang || 'en' : sourceLang);

  const positionClass =
    styleConfig.position === 'top'
      ? 'justify-start'
      : styleConfig.position === 'middle'
      ? 'justify-center'
      : 'justify-end';

  const verticalPadStyle =
    styleConfig.position === 'top'
      ? { paddingTop: `${styleConfig.verticalMargin}%` }
      : styleConfig.position === 'bottom'
      ? { paddingBottom: `${styleConfig.verticalMargin}%` }
      : undefined;

  const backdropCss = (() => {
    if (styleConfig.bgStyle === 'none' || styleConfig.bgStyle === 'outline') {
      return {
        backgroundColor: 'transparent',
        textShadow: '0 2px 6px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.95)',
      };
    }
    return {
      backgroundColor: hexToRgba(styleConfig.bgColor, styleConfig.bgOpacity),
      textShadow: '0 1px 2px rgba(0,0,0,0.45)',
    };
  })();

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Video Metadata Strip */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 max-w-full">
          <h2
            dir="auto"
            className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
          >
            {metadata?.title || copy.emptyCuesTitle}
          </h2>
          {(metadata || cues.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              {metadata?.author && (
                <>
                  <span>{metadata.author}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="tabular-nums font-mono">
                {cues.length} {copy.cuesCountLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-mono">
                {copy.durationLabel}: {formatDisplayTime(effectiveDuration)}
              </span>
              {(metadata?.sourceMode === 'youtube-captions' || metadata?.sourceMode === 'youtube-ai') && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="source-mode-badge"
                    className={
                      metadata.sourceMode === 'youtube-captions'
                        ? 'font-medium text-emerald-700 dark:text-emerald-400'
                        : 'font-medium text-slate-600 dark:text-slate-300'
                    }
                  >
                    {metadata.sourceMode === 'youtube-captions'
                      ? copy.captionSourceBadge
                      : copy.aiTranscribeBadge}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {(isAutoTranscribing || transcribeProgressLabel || (metadata?.sourceMode === 'youtube-ai' && hasIncompleteFullVideo)) && (
          <div className="flex flex-wrap items-center gap-2">
            {transcribeProgressLabel && (
              <span
                dir="ltr"
                data-testid="full-video-progress"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono tabular-nums rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                {isAutoTranscribing && <Loader2 className="w-3 h-3 animate-spin text-emerald-600" aria-hidden="true" />}
                <span>{transcribeProgressLabel}</span>
              </span>
            )}

            {isAutoTranscribing && onStopAutoTranscribe ? (
              <button
                type="button"
                onClick={onStopAutoTranscribe}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>{copy.stopTranscribeBtn}</span>
              </button>
            ) : (
              metadata?.sourceMode === 'youtube-ai' &&
              hasIncompleteFullVideo &&
              onAutoTranscribeFullVideo && (
                <button
                  type="button"
                  onClick={onAutoTranscribeFullVideo}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.transcribeFullVideoBtn}</span>
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* Cinema Stage + Transport Bar Wrapper (stays intact in Fullscreen / Max Screen) */}
      <div
        ref={fullscreenContainerRef}
        data-testid="player-fullscreen-shell"
        data-fullscreen={isMaxScreen ? 'true' : 'false'}
        className={
          isMaxScreen
            ? 'fixed inset-0 z-50 w-screen h-[100dvh] bg-black flex flex-col overflow-hidden'
            : 'relative flex flex-col'
        }
      >
        {/* 16:9 Cinema Stage (or flex-1 full-viewport stage in Max Screen) */}
        <div
          ref={stageRef}
          className={
            isMaxScreen
              ? 'relative flex-1 min-h-0 w-full bg-black overflow-hidden select-none'
              : 'relative aspect-video w-full bg-slate-950 overflow-hidden select-none'
          }
        >
          {hasLocalVideo ? (
            <video
              ref={htmlVideoRef}
              src={localVideoUrl}
              playsInline
              preload="metadata"
              onLoadedMetadata={(e) => {
                const dur = Number(e.currentTarget.duration || 0);
                if (dur > 0) {
                  const ceilDur = Math.ceil(dur);
                  setLocalVideoDuration(ceilDur);
                  onDurationDetectedRef.current?.(ceilDur);
                }
              }}
              onTimeUpdate={(e) => {
                if (!e.currentTarget.seeking) {
                  onTimeUpdate(Number(e.currentTarget.currentTime.toFixed(2)));
                }
              }}
              onSeeked={(e) => {
                pendingSeekRef.current = null;
                onTimeUpdate(Number(e.currentTarget.currentTime.toFixed(2)));
              }}
              onPlay={() => onPlayingChange(true)}
              onPause={() => onPlayingChange(false)}
              onEnded={() => onPlayingChange(false)}
              onClick={togglePlay}
              className="absolute inset-0 w-full h-full object-contain bg-black cursor-pointer"
            />
          ) : hasYouTubeVideo ? (
            <>
              <div
                ref={ytContainerRef}
                className={`absolute inset-0 w-full h-full [&>iframe]:w-full [&>iframe]:h-full ${
                  embedErrorCode !== null ? 'opacity-0 pointer-events-none' : ''
                }`}
              />
              {embedErrorCode !== null && (
                <div
                  data-testid="embed-blocked-fallback"
                  className="absolute inset-0 flex flex-col items-center justify-start pt-2 sm:pt-6 px-3 bg-slate-950 text-center"
                >
                  {metadata?.thumbnailUrl && (
                    <img
                      src={metadata.thumbnailUrl}
                      alt={metadata.title}
                      className="absolute inset-0 w-full h-full object-contain opacity-30 pointer-events-none"
                    />
                  )}
                  <div className="relative z-10 max-w-md rounded-xl border border-slate-700/80 bg-slate-900/90 backdrop-blur-xs p-2.5 sm:p-4 shadow-lg">
                    <p className="text-[11px] sm:text-sm font-semibold text-amber-300 leading-snug">
                      {copy.embedBlockedTitle}
                    </p>
                    <p className="hidden sm:block mt-1 text-xs text-slate-300 leading-relaxed">
                      {copy.embedBlockedDesc}
                    </p>
                    <div className="mt-2 sm:mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                      {onAttachLocalVideo && (
                        <button
                          type="button"
                          onClick={() => attachVideoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.attachLocalVideoBtn}</span>
                        </button>
                      )}
                      {metadata?.url && (
                        <a
                          href={metadata.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copy.openOnYoutubeBtn}</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div
              className={`absolute inset-0 flex flex-col items-center ${
                cues.length > 0 ? 'justify-start pt-4 sm:justify-center sm:pt-0' : 'justify-center'
              } bg-gradient-to-b from-slate-900 via-slate-950 to-black text-slate-300 px-6 text-center`}
            >
              <Film className="w-7 h-7 sm:w-9 sm:h-9 text-slate-600 mb-1.5 sm:mb-2" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-medium text-slate-300 max-w-lg line-clamp-1">
                {metadata?.title || copy.emptyCuesTitle}
              </p>
              {(metadata || cues.length > 0) && (
                <p dir="ltr" className="text-xs text-slate-500 mt-1 tabular-nums font-mono">
                  {formatDisplayTime(currentTime)} / {formatDisplayTime(effectiveDuration)}
                </p>
              )}
              {cues.length > 0 && onAttachLocalVideo && (
                <button
                  type="button"
                  onClick={() => attachVideoInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copy.attachLocalVideoBtn}</span>
                </button>
              )}
            </div>
          )}

          {onAttachLocalVideo && (
            <input
              ref={attachVideoInputRef}
              type="file"
              accept="video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onAttachLocalVideo(file);
                e.target.value = '';
              }}
              className="hidden"
            />
          )}

          {/* Live Styled Subtitle Overlay */}
          <div
            data-testid="subtitle-overlay"
            data-position={styleConfig.position}
            className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center px-3 sm:px-6 ${positionClass}`}
            style={verticalPadStyle}
          >
            {fallbackPreviewCue && (
              <div
                className={`max-w-[92%] text-center transition-opacity duration-75 ${
                  styleConfig.bgStyle === 'bar'
                    ? 'w-full px-4 sm:px-6 py-1.5 sm:py-2.5 rounded-none'
                    : styleConfig.bgStyle === 'pill'
                    ? 'px-3 sm:px-4 py-1 sm:py-2 rounded-lg'
                    : 'px-2 py-1'
                }`}
                style={{
                  ...backdropCss,
                  fontFamily: `"${styleConfig.fontFamily}", "Vazirmatn", "Noto Sans Arabic", sans-serif`,
                }}
              >
                {fallbackPreviewCue.translatedText ? (
                  <p
                    dir={targetRtl ? 'rtl' : 'ltr'}
                    style={{
                      fontSize: `${scaledFontSize}px`,
                      fontWeight: Number(styleConfig.fontWeight),
                      color: styleConfig.textColor,
                      lineHeight: styleConfig.lineHeight,
                    }}
                  >
                    {fallbackPreviewCue.translatedText}
                  </p>
                ) : null}

                {(styleConfig.bilingual || !fallbackPreviewCue.translatedText) && (
                  <p
                    dir={sourceRtl ? 'rtl' : 'ltr'}
                    className={fallbackPreviewCue.translatedText ? 'mt-1 opacity-85' : ''}
                    style={{
                      fontSize: `${
                        fallbackPreviewCue.translatedText
                          ? Math.max(10, Math.round(scaledFontSize * 0.78))
                          : scaledFontSize
                      }px`,
                      fontWeight: fallbackPreviewCue.translatedText
                        ? 400
                        : Number(styleConfig.fontWeight),
                      color: styleConfig.textColor,
                      lineHeight: styleConfig.lineHeight,
                    }}
                  >
                    {fallbackPreviewCue.originalText}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Deterministic Transport Bar */}
        <div
          dir="ltr"
          className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-slate-900 text-slate-200 flex items-center gap-1.5 sm:gap-2.5 border-t border-slate-800 shrink-0"
        >
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? copy.pauseVideoLabel : copy.playLabel}
            className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white transition-colors shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            data-testid="skip-back-10-btn"
            onClick={() => seekPlaybackTo(currentTimeRef.current - 10)}
            aria-label={copy.skipBack10Label}
            title={copy.skipBack10Label}
            className="inline-flex items-center justify-center px-1.5 sm:px-2 h-8 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] sm:text-xs font-mono font-semibold tabular-nums text-slate-200 transition-colors shrink-0 cursor-pointer"
          >
            -10s
          </button>

          <button
            type="button"
            data-testid="skip-forward-10-btn"
            onClick={() => seekPlaybackTo(currentTimeRef.current + 10)}
            aria-label={copy.skipForward10Label}
            title={copy.skipForward10Label}
            className="inline-flex items-center justify-center px-1.5 sm:px-2 h-8 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] sm:text-xs font-mono font-semibold tabular-nums text-slate-200 transition-colors shrink-0 cursor-pointer"
          >
            +10s
          </button>

          <button
            type="button"
            onClick={() => seekPlaybackTo(0)}
            aria-label="Restart playback"
            className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <span
            data-testid="player-current-time"
            className="text-[11px] sm:text-xs font-mono tabular-nums text-slate-300 shrink-0"
            dir="ltr"
          >
            {formatDisplayTime(currentTime)}
          </span>

          <label htmlFor="player-scrubber" className="sr-only">
            Video timeline scrubber
          </label>
          <input
            id="player-scrubber"
            type="range"
            dir="ltr"
            min={0}
            max={effectiveDuration}
            step={0.1}
            value={Math.min(currentTime, effectiveDuration)}
            onChange={(e) => seekPlaybackTo(Number(e.target.value))}
            className="flex-1 min-w-[36px] accent-emerald-500 cursor-pointer h-1.5"
          />

          <span className="text-[11px] sm:text-xs font-mono tabular-nums text-slate-400 shrink-0" dir="ltr">
            {formatDisplayTime(effectiveDuration)}
          </span>

          <button
            type="button"
            data-testid="max-screen-btn"
            onClick={toggleMaxScreen}
            aria-label={isMaxScreen ? copy.exitMaxScreenLabel : copy.maxScreenLabel}
            title={isMaxScreen ? copy.exitMaxScreenLabel : copy.maxScreenLabel}
            className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors shrink-0 cursor-pointer"
          >
            {isMaxScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
