import { useCallback, useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { CueEditorPanel } from './components/CueEditorPanel.tsx';
import { ExportModal } from './components/ExportModal.tsx';
import { HeaderBar } from './components/HeaderBar.tsx';
import { SourceInputPanel } from './components/SourceInputPanel.tsx';
import { StyleCustomizerPanel } from './components/StyleCustomizerPanel.tsx';
import { TranslationControls } from './components/TranslationControls.tsx';
import { VideoPlayerStage } from './components/VideoPlayerStage.tsx';
import { sliceMediaFileToWavSegments } from './lib/audioChunker.ts';
import { UI_COPY } from './lib/i18n.ts';
import { normalizeLanguageCode } from './lib/languages.ts';
import {
  buildChunks,
  buildYoutubeTranscribeWindows,
  extractYouTubeVideoId,
  formatDisplayTime,
  mergeSegmentCues,
  normalizeCueTimeline,
  parseSRT,
  parseVTT,
  snapCuesToSpeechEnvelope,
} from './lib/subtitleUtils.ts';
import {
  DEFAULT_SUBTITLE_STYLE,
  type CaptionTrackInfo,
  type SubtitleChunk,
  type SubtitleCue,
  type SubtitleStyle,
  type TranslationEngine,
  type TranslationProgress,
  type UiLanguage,
  type VideoMetadata,
} from './lib/types.ts';

const STYLE_STORAGE_KEY = 'kurdsub_style_v1';

function loadSavedStyle(): SubtitleStyle {
  try {
    const raw = localStorage.getItem(STYLE_STORAGE_KEY);
    if (!raw) return DEFAULT_SUBTITLE_STYLE;
    return { ...DEFAULT_SUBTITLE_STYLE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SUBTITLE_STYLE;
  }
}

export default function App() {
  const [uiLang, setUiLang] = useState<UiLanguage>('ckb');
  const [isDark, setIsDark] = useState(false);

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [sourceLang, setSourceLang] = useState<string>('auto');
  const [targetLang, setTargetLang] = useState<string>('ckb');
  const [engine, setEngine] = useState<TranslationEngine>('gemini');
  const [chunkSize, setChunkSize] = useState<number>(35);

  const [styleConfig, setStyleConfig] = useState<SubtitleStyle>(loadSavedStyle);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [seekTrigger, setSeekTrigger] = useState<{ time: number; seq: number } | null>(
    null
  );

  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState<boolean>(false);
  const [isAutoTranscribing, setIsAutoTranscribing] = useState<boolean>(false);
  const [hasIncompleteFullVideo, setHasIncompleteFullVideo] = useState<boolean>(false);
  const [transcribeProgressLabel, setTranscribeProgressLabel] = useState<string | null>(null);
  const [aiSegmentEndMin, setAiSegmentEndMin] = useState<number>(10);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState<boolean>(false);

  const [progress, setProgress] = useState<TranslationProgress>({
    status: 'idle',
    totalCues: 0,
    completedCues: 0,
    totalChunks: 0,
    completedChunks: 0,
    failedChunks: 0,
    startedAt: null,
    errorMessage: null,
  });

  const pauseRequestedRef = useRef<boolean>(false);
  const transcribeJobIdRef = useRef<number>(0);
  const liveDurationSecRef = useRef<number>(0);
  const runIdRef = useRef<number>(0);
  const pendingChunksRef = useRef<SubtitleChunk[]>([]);
  const failedChunksRef = useRef<SubtitleChunk[]>([]);
  const localObjectUrlRef = useRef<string | null>(null);
  const [localVideoFile, setLocalVideoFile] = useState<File | null>(null);

  const replaceObjectUrl = (nextUrl: string | undefined) => {
    if (localObjectUrlRef.current && localObjectUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(localObjectUrlRef.current);
    }
    localObjectUrlRef.current = nextUrl || null;
  };

  useEffect(() => {
    return () => {
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
    };
  }, []);

  const copy = UI_COPY[uiLang];

  // Sync HTML dir/lang & dark class
  useEffect(() => {
    document.documentElement.lang = uiLang;
    document.documentElement.dir = uiLang === 'ckb' ? 'rtl' : 'ltr';
  }, [uiLang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Persist subtitle style
  useEffect(() => {
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, JSON.stringify(styleConfig));
    } catch {
      // ignore storage quota
    }
  }, [styleConfig]);

  const navigateTo = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSeekTo = useCallback((timeSec: number) => {
    const safeTime = Math.max(0, timeSec);
    setCurrentTime(safeTime);
    setSeekTrigger((prev) => ({ time: safeTime, seq: (prev?.seq || 0) + 1 }));
  }, []);

  const handleEditCue = useCallback((id: string, nextTranslatedText: string) => {
    setCues((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, translatedText: nextTranslatedText, confidence: 'edited' }
          : c
      )
    );
  }, []);

  const resetTranslationState = () => {
    runIdRef.current += 1;
    transcribeJobIdRef.current += 1;
    pauseRequestedRef.current = false;
    setIsAutoTranscribing(false);
    setHasIncompleteFullVideo(false);
    setTranscribeProgressLabel(null);
    pendingChunksRef.current = [];
    failedChunksRef.current = [];
    setProgress({
      status: 'idle',
      totalCues: 0,
      completedCues: 0,
      totalChunks: 0,
      completedChunks: 0,
      failedChunks: 0,
      startedAt: null,
      errorMessage: null,
    });
  };


  const handleDurationDetected = useCallback((durationSeconds: number) => {
    if (!durationSeconds || durationSeconds <= 0) return;
    liveDurationSecRef.current = Math.max(liveDurationSecRef.current, Math.ceil(durationSeconds));
    setMetadata((prev) =>
      prev && durationSeconds > (prev.durationSeconds || 0)
        ? { ...prev, durationSeconds: Math.ceil(durationSeconds) }
        : prev
    );
  }, []);

  const fetchInspectWindowWithRetry = async (
    url: string,
    startMin: number,
    endMin: number,
    jobId: number
  ) => {
    let lastErr: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (transcribeJobIdRef.current !== jobId) return null;
      try {
        const res = await fetch('/api/youtube/inspect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url,
            startMinute: startMin,
            endMinute: endMin,
            skipScrape: true,
            targetLang,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          const err = new Error(data.message || 'Segment transcription failed.') as Error & {
            status?: number;
          };
          err.status = res.status;
          throw err;
        }
        return data;
      } catch (err: any) {
        lastErr = err;
        if (attempt < 2) {
          const delayMs = err?.status === 429 ? 4000 : 1000 * (attempt + 1);
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    }
    throw lastErr || new Error('Transcription segment error.');
  };

  const runParallelWindowsPool = async (
    targetMeta: VideoMetadata,
    windows: Array<{ startMin: number; endMin: number }>,
    startFromMin: number,
    totalExpectedMin: number,
    jobId: number
  ): Promise<boolean> => {
    if (windows.length === 0) return false;
    let completedWindows = 0;
    let maxEndReached = startFromMin;
    let nextIdx = 0;
    let hadFailure = false;

    setTranscribeProgressLabel(
      `${Math.min(99, Math.round((startFromMin / totalExpectedMin) * 100))}% · ${formatDisplayTime(
        startFromMin * 60
      )} / ${formatDisplayTime(totalExpectedMin * 60)}`
    );

    const worker = async () => {
      while (true) {
        if (transcribeJobIdRef.current !== jobId) return;
        const idx = nextIdx++;
        if (idx >= windows.length) return;
        const win = windows[idx];

        try {
          const data = await fetchInspectWindowWithRetry(
            targetMeta.url,
            win.startMin,
            win.endMin,
            jobId
          );
          if (!data || transcribeJobIdRef.current !== jobId) return;

          const incoming: SubtitleCue[] = data.cues || [];
          if (incoming.length > 0) {
            setCues((prev) => mergeSegmentCues(prev, incoming));
          }
          if (win.startMin === 0 && data.metadata?.activeTrackLang && data.metadata.activeTrackLang !== 'auto') {
            const normLang = normalizeLanguageCode(data.metadata.activeTrackLang);
            setSourceLang(normLang);
            setMetadata((prev) =>
              prev ? { ...prev, activeTrackLang: normLang } : prev
            );
          }

          maxEndReached = Math.max(maxEndReached, win.endMin);
          setAiSegmentEndMin(maxEndReached);
        } catch (err: any) {
          if (transcribeJobIdRef.current !== jobId) return;
          hadFailure = true;
          setSourceError(err?.message || 'Transcription segment error.');
        }

        completedWindows += 1;
        const doneMin = Math.min(
          totalExpectedMin,
          startFromMin +
            (completedWindows / Math.max(1, windows.length)) * (totalExpectedMin - startFromMin)
        );
        const pct = Math.min(99, Math.round((doneMin / totalExpectedMin) * 100));
        setTranscribeProgressLabel(
          `${pct}% · ${formatDisplayTime(doneMin * 60)} / ${formatDisplayTime(totalExpectedMin * 60)}`
        );
      }
    };

    const CONCURRENCY = 4;
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, windows.length) }, () => worker())
    );
    return hadFailure;
  };

  const runRemainingYoutubeWindows = async (
    targetMeta: VideoMetadata,
    startFromMin: number
  ) => {
    const jobId = ++transcribeJobIdRef.current;
    const WINDOW_MIN = 5; // 5-minute parallel tight-sync windows up to 2 hours (120m)
    liveDurationSecRef.current = Math.max(
      liveDurationSecRef.current,
      targetMeta.durationSeconds || 0
    );

    const initialKnownDur = liveDurationSecRef.current;
    if (initialKnownDur > 60 && startFromMin >= Math.min(120, Math.ceil(initialKnownDur / 60))) {
      setHasIncompleteFullVideo(false);
      return;
    }
    if (startFromMin >= 120) {
      setHasIncompleteFullVideo(false);
      return;
    }

    setIsAutoTranscribing(true);
    setHasIncompleteFullVideo(false);
    setSourceError(null);

    try {
      let cursorMin = startFromMin;

      // Fast initial 1.0-minute burst so tight-synced subtitles appear immediately while browser player reads exact total duration
      if (cursorMin === 0) {
        const knownCapEarly =
          liveDurationSecRef.current > 60
            ? Math.min(120, Math.ceil(liveDurationSecRef.current / 60))
            : 120;
        const firstEnd = Math.min(knownCapEarly, 1.0);
        setTranscribeProgressLabel(
          `${formatDisplayTime(0)} → ${formatDisplayTime(firstEnd * 60)}`
        );

        const firstData = await fetchInspectWindowWithRetry(
          targetMeta.url,
          0,
          firstEnd,
          jobId
        );
        if (!firstData || transcribeJobIdRef.current !== jobId) return;

        const firstCues: SubtitleCue[] = firstData.cues || [];
        if (firstCues.length > 0) {
          setCues((prev) => mergeSegmentCues(prev, firstCues));
        }
        if (
          firstData.metadata?.activeTrackLang &&
          firstData.metadata.activeTrackLang !== 'auto'
        ) {
          const normLang = normalizeLanguageCode(firstData.metadata.activeTrackLang);
          setSourceLang(normLang);
          setMetadata((prev) =>
            prev ? { ...prev, activeTrackLang: normLang } : prev
          );
        }
        cursorMin = firstEnd;
        setAiSegmentEndMin(firstEnd);
      }

      // Check updated exact duration (may now be populated by YT IFrame API onReady)
      const knownDurAfterBurst = Math.max(
        targetMeta.durationSeconds || 0,
        liveDurationSecRef.current
      );

      if (knownDurAfterBurst > 60) {
        const maxMinutes = Math.min(120, Math.ceil(knownDurAfterBurst / 60));
        const windows = buildYoutubeTranscribeWindows(cursorMin, maxMinutes, WINDOW_MIN);
        const hadFailure = await runParallelWindowsPool(
          targetMeta,
          windows,
          cursorMin,
          maxMinutes,
          jobId
        );
        if (transcribeJobIdRef.current === jobId) {
          setHasIncompleteFullVideo(hadFailure);
        }
      } else {
        // Duration still unknown (e.g. embed blocked): step safely in 5m chunks up to 120m with full retry + dynamic upgrade
        let emptyStreak = 0;

        while (cursorMin < 120 && transcribeJobIdRef.current === jobId) {
          // If YT.Player reports real duration mid-run, immediately switch to exact parallel mode
          if (liveDurationSecRef.current > 60) {
            const maxMinutes = Math.min(120, Math.ceil(liveDurationSecRef.current / 60));
            const remaining = buildYoutubeTranscribeWindows(cursorMin, maxMinutes, WINDOW_MIN);
            const hadFailure = await runParallelWindowsPool(
              targetMeta,
              remaining,
              cursorMin,
              maxMinutes,
              jobId
            );
            if (transcribeJobIdRef.current === jobId) {
              setHasIncompleteFullVideo(hadFailure);
            }
            return;
          }

          const nextEnd = Math.min(120, Number((cursorMin + WINDOW_MIN).toFixed(2)));
          setTranscribeProgressLabel(
            `${formatDisplayTime(cursorMin * 60)} → ${formatDisplayTime(nextEnd * 60)} / 2:00:00`
          );

          const data = await fetchInspectWindowWithRetry(
            targetMeta.url,
            cursorMin,
            nextEnd,
            jobId
          );
          if (!data || transcribeJobIdRef.current !== jobId) break;

          const incoming: SubtitleCue[] = data.cues || [];
          if (incoming.length === 0) {
            emptyStreak += 1;
            if (emptyStreak >= 2) {
              setAiSegmentEndMin(nextEnd);
              setHasIncompleteFullVideo(false);
              break;
            }
          } else {
            emptyStreak = 0;
            setCues((prev) => mergeSegmentCues(prev, incoming));
            setMetadata((prev) =>
              prev
                ? {
                    ...prev,
                    durationSeconds: Math.max(
                      prev.durationSeconds,
                      Math.ceil(incoming[incoming.length - 1]?.endTime || nextEnd * 60)
                    ),
                  }
                : prev
            );
          }

          cursorMin = nextEnd;
          setAiSegmentEndMin(nextEnd);
        }
      }
    } catch (err: any) {
      if (transcribeJobIdRef.current === jobId) {
        setSourceError(err?.message || 'Full-video transcription interrupted.');
        setHasIncompleteFullVideo(true);
      }
    } finally {
      if (transcribeJobIdRef.current === jobId) {
        setIsAutoTranscribing(false);
        setTranscribeProgressLabel(null);
      }
    }
  };

  const handleInspectYoutube = async (overrideUrl?: string) => {
    const rawUrl = (typeof overrideUrl === 'string' ? overrideUrl : youtubeUrl).trim();
    if (!rawUrl) return;
    resetTranslationState();
    liveDurationSecRef.current = 0;
    setSourceError(null);
    setIsInspecting(true);
    setIsPlaying(false);
    setCurrentTime(0);
    setAiSegmentEndMin(0);

    // Immediately show player stage if a valid YouTube ID is detected client-side
    const quickId = extractYouTubeVideoId(rawUrl);
    if (quickId) {
      replaceObjectUrl(undefined);
      setLocalVideoFile(null);
      setCues([]);
      setMetadata({
        videoId: quickId,
        url: `https://www.youtube.com/watch?v=${quickId}`,
        title: `YouTube Video (${quickId})`,
        author: 'YouTube',
        thumbnailUrl: `https://i.ytimg.com/vi/${quickId}/hqdefault.jpg`,
        durationSeconds: 0,
        sourceMode: 'youtube-captions',
        availableTracks: [],
        activeTrackLang: 'auto',
      });
    }

    try {
      const res = await fetch('/api/youtube/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: rawUrl, metadataOnly: true, targetLang }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.metadata) {
          replaceObjectUrl(undefined);
          setLocalVideoFile(null);
          setMetadata(data.metadata);
          setCues([]);
        }
        setSourceError(data.message || 'Could not extract captions from this YouTube video.');
        return;
      }

      replaceObjectUrl(undefined);
      setLocalVideoFile(null);
      const loadedCues: SubtitleCue[] = data.cues || [];
      const detectedSrc = normalizeLanguageCode(data.metadata?.activeTrackLang);
      setMetadata(data.metadata);
      setCues(loadedCues);
      if (detectedSrc !== 'auto') {
        setSourceLang(detectedSrc);
      }

      const windowEndMin = Number(data.windowEndMinute ?? 0);
      setAiSegmentEndMin(windowEndMin);
      setIsInspecting(false);

      // Video already has captions in its own language -> translate all lines rapidly in parallel
      if (data.metadata?.sourceMode === 'youtube-captions' && loadedCues.length > 0) {
        if (detectedSrc !== normalizeLanguageCode(targetLang)) {
          void startTranslationForCues(loadedCues, detectedSrc, true);
        }
        return;
      }

      // Immediately start single-pass full-video AI transcription+translation in background
      if ((data.needsAiTranscription || data.hasMoreSegments) && data.metadata?.url) {
        await runRemainingYoutubeWindows(data.metadata, windowEndMin);
      }
    } catch (err: any) {
      setSourceError(err?.message || 'Network error while inspecting YouTube URL.');
    } finally {
      setIsInspecting(false);
    }
  };

  const handleAutoTranscribeFullVideo = async () => {
    if (!metadata?.url || isAutoTranscribing) return;
    await runRemainingYoutubeWindows(metadata, aiSegmentEndMin);
  };

  const handleStopAutoTranscribe = () => {
    transcribeJobIdRef.current += 1;
    setIsAutoTranscribing(false);
    setTranscribeProgressLabel(null);
    setHasIncompleteFullVideo(true);
  };

  const handleSwitchCaptionTrack = async (track: CaptionTrackInfo) => {
    setSourceError(null);
    setIsInspecting(true);
    try {
      const res = await fetch('/api/youtube/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackUrl: track.baseUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSourceError(data.message || 'Failed to switch caption track.');
        return;
      }
      resetTranslationState();
      const loadedCues: SubtitleCue[] = data.cues || [];
      const normTrackLang = normalizeLanguageCode(track.languageCode);
      setCues(loadedCues);
      setSourceLang(normTrackLang);
      setMetadata((prev) =>
        prev ? { ...prev, activeTrackLang: normTrackLang } : prev
      );
      if (loadedCues.length > 0 && normTrackLang !== normalizeLanguageCode(targetLang)) {
        void startTranslationForCues(loadedCues, normTrackLang);
      }
    } catch (err: any) {
      setSourceError(err?.message || 'Failed to switch track.');
    } finally {
      setIsInspecting(false);
    }
  };

  const handleLoadSrtText = (rawText: string, fileName?: string) => {
    resetTranslationState();
    setSourceError(null);
    const parsed = rawText.trimStart().toUpperCase().startsWith('WEBVTT')
      ? parseVTT(rawText)
      : parseSRT(rawText);

    if (parsed.length === 0) {
      setSourceError('No valid SRT or VTT subtitle timestamps were found in the provided text.');
      return;
    }

    const lastEnd = parsed[parsed.length - 1]?.endTime || 0;
    setCues(parsed);
    setCurrentTime(0);
    setIsPlaying(false);
    setMetadata((prev) => ({
      videoId: prev?.videoId || null,
      url: prev?.url || '',
      localVideoUrl: prev?.localVideoUrl,
      title: fileName || prev?.title || 'Imported Subtitle File',
      author: prev?.author || 'Local SRT/VTT',
      thumbnailUrl: prev?.thumbnailUrl || '',
      durationSeconds: Math.max(prev?.durationSeconds || 0, Math.ceil(lastEnd)),
      sourceMode: 'srt-upload',
      availableTracks: [],
      activeTrackLang: 'auto',
    }));
    setSourceLang('auto');
  };

  const handleAttachLocalVideo = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    replaceObjectUrl(objectUrl);
    setLocalVideoFile(file);
    setCurrentTime(0);
    setIsPlaying(false);
    setMetadata((prev) => ({
      videoId: prev?.videoId || null,
      url: prev?.url || '',
      localVideoUrl: objectUrl,
      title: prev?.title || file.name,
      author: prev?.author || 'Local Video',
      thumbnailUrl: prev?.thumbnailUrl || '',
      durationSeconds: prev?.durationSeconds || 0,
      sourceMode: prev?.sourceMode || 'srt-upload',
      availableTracks: prev?.availableTracks || [],
      activeTrackLang: prev?.activeTrackLang || 'auto',
    }));
  };

  const handleTranscribeAudio = async (file: File) => {
    if (file.size > 250 * 1024 * 1024) {
      setSourceError('Audio/video file exceeds 250MB limit.');
      return;
    }
    resetTranslationState();
    const audioJobId = ++transcribeJobIdRef.current;
    setSourceError(null);
    setIsTranscribingAudio(true);
    setIsAutoTranscribing(true);

    try {
      const isVideoFile =
        file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name);
      const localVideoUrl = isVideoFile ? URL.createObjectURL(file) : undefined;
      replaceObjectUrl(localVideoUrl);
      setLocalVideoFile(isVideoFile ? file : null);

      let usedChunker = false;

      // Browser-side WebAudio 45-second WAV slicing + acoustic VAD onset snapping up to 2 hours (7200s)
      if (file.size > 8 * 1024 * 1024 || /\.(mp3|wav|m4a|ogg|aac|mp4|webm|mov|m4v|mkv)$/i.test(file.name)) {
        try {
          const { totalDurationSeconds, segments } = await sliceMediaFileToWavSegments(
            file,
            45,
            7200
          );
          usedChunker = true;
          setCues([]);
          setMetadata({
            videoId: null,
            url: '',
            localVideoUrl,
            title: file.name,
            author: isVideoFile ? 'Local Video + AI' : 'AI Audio Transcription',
            thumbnailUrl: '',
            durationSeconds: totalDurationSeconds,
            sourceMode: 'audio-ai',
            availableTracks: [],
            activeTrackLang: 'auto',
          });

          let nextSegIdx = 0;
          let finishedCount = 0;
          const runAudioWorker = async () => {
            while (true) {
              if (transcribeJobIdRef.current !== audioJobId) return;
              const idx = nextSegIdx++;
              if (idx >= segments.length) return;
              const seg = segments[idx];

              const { base64, speechIntervals } = seg.preparePayload();
              const res = await fetch('/api/transcribe/audio', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioBase64: base64,
                  mimeType: 'audio/wav',
                  offsetSeconds: seg.offsetSeconds,
                  endSeconds: seg.endSeconds,
                }),
              });
              const data = await res.json();
              if (!res.ok) {
                throw new Error(data.message || `Segment ${seg.segmentIndex + 1} failed.`);
              }
              if (transcribeJobIdRef.current !== audioJobId) return;

              if (seg.segmentIndex === 0 && data.detectedLanguage) {
                const normLang = normalizeLanguageCode(data.detectedLanguage);
                setSourceLang(normLang);
                setMetadata((prev) =>
                  prev ? { ...prev, activeTrackLang: normLang } : prev
                );
              }

              const rawIncoming: SubtitleCue[] = data.cues || [];
              const incoming = snapCuesToSpeechEnvelope(
                rawIncoming,
                speechIntervals,
                seg.offsetSeconds
              );
              if (incoming.length > 0) {
                setCues((prev) => mergeSegmentCues(prev, incoming));
              }
              finishedCount += 1;
              const pct = Math.min(99, Math.round((finishedCount / segments.length) * 100));
              setTranscribeProgressLabel(
                `${pct}% · ${formatDisplayTime(seg.endSeconds)} / ${formatDisplayTime(totalDurationSeconds)}`
              );
            }
          };

          await Promise.all(
            Array.from({ length: Math.min(2, segments.length) }, () => runAudioWorker())
          );
        } catch (decodeErr: any) {
          if (file.size > 18 * 1024 * 1024) {
            throw new Error(
              decodeErr?.message ||
                'Could not decode large media file in browser. Please convert to MP3/WAV/M4A.'
            );
          }
          usedChunker = false;
        }
      }

      if (!usedChunker) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = String(reader.result || '');
            resolve(result.split(',')[1] || '');
          };
          reader.onerror = () => reject(new Error('Failed to read audio file.'));
          reader.readAsDataURL(file);
        });

        const res = await fetch('/api/transcribe/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64: base64,
            mimeType: file.type || 'audio/mp3',
            offsetSeconds: 0,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSourceError(data.message || 'Audio transcription failed.');
          return;
        }

        const parsed: SubtitleCue[] = data.cues || [];
        const lastEnd = parsed[parsed.length - 1]?.endTime || 0;
        setCues(parsed);
        setSourceLang(normalizeLanguageCode(data.detectedLanguage));
        setMetadata({
          videoId: null,
          url: '',
          localVideoUrl,
          title: file.name,
          author: isVideoFile ? 'Local Video + AI' : 'AI Audio Transcription',
          thumbnailUrl: '',
          durationSeconds: Math.ceil(lastEnd),
          sourceMode: 'audio-ai',
          availableTracks: [],
          activeTrackLang: data.detectedLanguage || 'auto',
        });
      }
    } catch (err: any) {
      setSourceError(err?.message || 'Audio transcription failed.');
    } finally {
      setIsTranscribingAudio(false);
      setIsAutoTranscribing(false);
      setTranscribeProgressLabel(null);
    }
  };

  const processChunksQueue = async (
    chunksToRun: SubtitleChunk[],
    isRetry = false,
    overrideSourceLang?: string,
    turbo = false
  ) => {
    const activeRunId = ++runIdRef.current;
    pauseRequestedRef.current = false;
    const effectiveSourceLang = overrideSourceLang || sourceLang;

    if (!isRetry) {
      failedChunksRef.current = [];
    }

    const totalCuesCount = chunksToRun.reduce((acc, ch) => acc + ch.cues.length, 0);
    setProgress((prev) => ({
      status: 'running',
      totalCues: isRetry ? prev.totalCues : totalCuesCount,
      completedCues: isRetry ? prev.completedCues : 0,
      totalChunks: isRetry ? prev.totalChunks : chunksToRun.length,
      completedChunks: isRetry ? prev.completedChunks : 0,
      failedChunks: 0,
      startedAt: Date.now(),
      errorMessage: null,
    }));

    const CONCURRENCY = turbo ? 5 : 4;
    let nextIdx = 0;
    const processedSet = new Set<number>();

    const runWorker = async () => {
      while (true) {
        if (runIdRef.current !== activeRunId) return;
        if (pauseRequestedRef.current) return;

        const currentIdx = nextIdx++;
        if (currentIdx >= chunksToRun.length) return;

        const chunk = chunksToRun[currentIdx];
        let succeeded = false;
        let lastErrMsg = '';

        // Map sent integer index -> immutable cue.id so Pause/Resume/Retry/Split NEVER misalign cues
        const sentIndexToCueId = new Map<number, string>();
        for (const c of chunk.cues) {
          sentIndexToCueId.set(c.index, c.id);
        }

        // Resilient 3-attempt retry with exponential backoff per chunk for 2-hour videos
        for (let attempt = 0; attempt < 3; attempt++) {
          if (runIdRef.current !== activeRunId) return;
          try {
            const res = await fetch('/api/translate/chunk', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                items: chunk.cues.map((c) => ({
                  index: c.index,
                  text: c.originalText,
                })),
                contextBefore: chunk.contextBefore,
                contextAfter: chunk.contextAfter,
                sourceLang: effectiveSourceLang,
                targetLang,
                engine,
              }),
            });

            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.message || `Chunk ${chunk.chunkIndex + 1} failed`);
            }

            if (runIdRef.current !== activeRunId) return;

            const translatedById = new Map<
              string,
              { text: string; confidence?: SubtitleCue['confidence'] }
            >();
            for (const row of data.translations || []) {
              const targetId = sentIndexToCueId.get(row.index);
              if (targetId && typeof row.text === 'string' && row.text.trim()) {
                translatedById.set(targetId, {
                  text: row.text,
                  confidence: row.confidence,
                });
              }
            }

            // Strict 1-to-1 mapping by cue.id: keep original text (e.g. Turkish captions) and timestamps locked with its Kurdish translation
            setCues((prev) => {
              const nextCues = prev.map((c) => {
                const hit = translatedById.get(c.id);
                if (!hit) return c;
                return {
                  ...c,
                  translatedText: hit.text,
                  confidence: hit.confidence,
                };
              });
              return normalizeCueTimeline(nextCues, true);
            });

            succeeded = true;
            break;
          } catch (err: any) {
            lastErrMsg = err?.message || 'Chunk translation error';
            if (attempt < 2) {
              await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
            }
          }
        }

        if (runIdRef.current !== activeRunId) return;
        processedSet.add(currentIdx);

        if (succeeded) {
          setProgress((prev) => ({
            ...prev,
            completedChunks: prev.completedChunks + 1,
            completedCues: Math.min(
              prev.totalCues,
              prev.completedCues + chunk.cues.length
            ),
          }));
        } else {
          failedChunksRef.current.push(chunk);
          setProgress((prev) => ({
            ...prev,
            failedChunks: prev.failedChunks + 1,
            errorMessage: lastErrMsg,
          }));
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, chunksToRun.length) }, () => runWorker())
    );

    if (runIdRef.current !== activeRunId) return;

    setCues((prev) => prev.map((c, idx) => ({ ...c, index: idx + 1 })));

    if (pauseRequestedRef.current) {
      pendingChunksRef.current = chunksToRun.filter((_, idx) => !processedSet.has(idx));
      setProgress((prev) => ({ ...prev, status: 'paused' }));
      return;
    }

    setProgress((prev) => ({
      ...prev,
      status: failedChunksRef.current.length > 0 ? 'error' : 'completed',
    }));
  };

  const startTranslationForCues = (
    cuesToTranslate: SubtitleCue[],
    overrideSourceLang?: string,
    turbo = false
  ) => {
    if (cuesToTranslate.length === 0) return;
    const effectiveBatch = turbo || cuesToTranslate.length > 300 ? Math.max(chunkSize, 70) : chunkSize;
    const chunks = buildChunks(cuesToTranslate, effectiveBatch, 2);
    pendingChunksRef.current = chunks;
    void processChunksQueue(chunks, false, overrideSourceLang, turbo);
  };

  const handleStartTranslation = () => {
    startTranslationForCues(cues);
  };

  const handleTogglePause = () => {
    if (progress.status === 'running') {
      pauseRequestedRef.current = true;
    } else if (progress.status === 'paused' && pendingChunksRef.current.length > 0) {
      void processChunksQueue(pendingChunksRef.current, true);
    }
  };

  const handleRetryFailed = () => {
    if (failedChunksRef.current.length === 0) return;
    const toRetry = [...failedChunksRef.current];
    failedChunksRef.current = [];
    void processChunksQueue(toRetry, true);
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <HeaderBar
        copy={copy}
        onNavigate={navigateTo}
        onOpenExport={() => setExportOpen(true)}
        canExport={cues.length > 0}
      />

      <main
        id="workspace-top"
        className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6"
      >
        {/* Compact Toolbar: UI Language & Theme */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div
            role="group"
            aria-label="Interface language"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            {(
              [
                { id: 'ckb', label: 'کوردی سۆرانی' },
                { id: 'kmr', label: 'Kurmancî' },
                { id: 'en', label: 'English' },
              ] as Array<{ id: UiLanguage; label: string }>
            ).map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setUiLang(lang.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  uiLang === lang.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Source Input Bar */}
        <SourceInputPanel
          copy={copy}
          youtubeUrl={youtubeUrl}
          onYoutubeUrlChange={setYoutubeUrl}
          onInspectYoutube={handleInspectYoutube}
          isInspecting={isInspecting}
          onLoadSrtText={handleLoadSrtText}
          onTranscribeAudio={handleTranscribeAudio}
          isTranscribingAudio={isTranscribingAudio}
          errorMessage={sourceError}
        />

        {/* Primary 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left / Main Stage Column */}
          <div className="lg:col-span-7 min-w-0 space-y-5 sm:space-y-6">
            <VideoPlayerStage
              copy={copy}
              metadata={metadata}
              cues={cues}
              styleConfig={styleConfig}
              targetLang={targetLang}
              sourceLang={sourceLang}
              currentTime={currentTime}
              onTimeUpdate={setCurrentTime}
              isPlaying={isPlaying}
              onPlayingChange={setIsPlaying}
              seekTrigger={seekTrigger}
              hasIncompleteFullVideo={hasIncompleteFullVideo}
              onAutoTranscribeFullVideo={handleAutoTranscribeFullVideo}
              onStopAutoTranscribe={handleStopAutoTranscribe}
              isAutoTranscribing={isAutoTranscribing}
              transcribeProgressLabel={transcribeProgressLabel}
              onAttachLocalVideo={handleAttachLocalVideo}
              onDurationDetected={handleDurationDetected}
            />

            <TranslationControls
              copy={copy}
              sourceLang={sourceLang}
              onSourceLangChange={setSourceLang}
              availableTracks={metadata?.availableTracks || []}
              onSwitchCaptionTrack={handleSwitchCaptionTrack}
              targetLang={targetLang}
              onTargetLangChange={setTargetLang}
              engine={engine}
              onEngineChange={setEngine}
              chunkSize={chunkSize}
              onChunkSizeChange={setChunkSize}
              progress={progress}
              hasCues={cues.length > 0}
              onStartTranslation={handleStartTranslation}
              onTogglePause={handleTogglePause}
              onRetryFailed={handleRetryFailed}
            />
          </div>

          {/* Right / Style & Synced Cue Editor Column */}
          <div className="lg:col-span-5 min-w-0 space-y-5 sm:space-y-6">
            <StyleCustomizerPanel
              copy={copy}
              styleConfig={styleConfig}
              onChange={setStyleConfig}
            />

            <CueEditorPanel
              copy={copy}
              cues={cues}
              currentTime={currentTime}
              sourceLang={sourceLang === 'auto' ? metadata?.activeTrackLang || 'en' : sourceLang}
              targetLang={targetLang}
              isLoading={isInspecting || isTranscribingAudio}
              onSeekTo={handleSeekTo}
              onEditCue={handleEditCue}
            />
          </div>
        </div>

      </main>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        copy={copy}
        cues={cues}
        styleConfig={styleConfig}
        metadata={metadata}
        targetLang={targetLang}
        localVideoFile={localVideoFile}
        onAttachLocalVideo={handleAttachLocalVideo}
      />
    </div>
  );
}
