import 'dotenv/config';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { getLanguageByCode, normalizeLanguageCode } from './src/lib/languages.ts';
import {
  adjustSegmentTimestamps,
  extractJsonAfterMarker,
  extractYouTubeVideoId,
  mergeSegmentCues,
  normalizeKurdishSoraniText,
  parseIsoDurationSeconds,
  parseYouTubeJson3,
  parseYouTubeXml,
  selectBestSourceCaptionTrack,
} from './src/lib/subtitleUtils.ts';
import type { CaptionTrackInfo, SubtitleCue, TranslationEngine } from './src/lib/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '');
  const status = Number((err as any)?.status || (err as any)?.code || 0);
  return (
    status === 429 ||
    msg.includes('"code":429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota exceeded') ||
    msg.toLowerCase().includes('rate limit')
  );
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '');
  const lower = msg.toLowerCase();
  const status = Number((err as any)?.status || (err as any)?.code || 0);
  return (
    isQuotaOrRateLimitError(err) ||
    status === 503 ||
    status === 500 ||
    status === 404 ||
    msg.includes('"code":503') ||
    msg.includes('UNAVAILABLE') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily unavailable')
  );
}

async function callGeminiWithFallback(
  ai: GoogleGenAI,
  models: string[],
  buildRequest: (
    model: string,
    allowThinkingConfig: boolean
  ) => Parameters<typeof ai.models.generateContent>[0]
) {
  let lastErr: unknown;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const allowThinkingConfig = model.startsWith('gemini-4-');
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent(buildRequest(model, allowThinkingConfig));
      } catch (err) {
        lastErr = err;
        const status = Number((err as any)?.status || (err as any)?.code || 0);
        const msg = String((err as any)?.message || err || '');
        console.warn(`[Gemini Fallback] ${model} attempt ${attempt + 1} failed (${status}):`, msg.slice(0, 160));
        if (!isTransientGeminiError(err)) {
          throw err;
        }
        // Retry once quickly on 503/500 spikes before falling back to next model
        if (attempt === 0 && status !== 404 && !isQuotaOrRateLimitError(err)) {
          await new Promise((r) => setTimeout(r, 700 + Math.round(Math.random() * 500)));
          continue;
        }
        break;
      }
    }
  }
  throw lastErr;
}

async function fetchYouTubeOEmbed(videoId: string): Promise<{
  title: string;
  author: string;
  thumbnailUrl: string;
} | null> {
  try {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    return {
      title: String(data.title || `YouTube Video (${videoId})`),
      author: String(data.author_name || 'YouTube Creator'),
      thumbnailUrl: String(
        data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      ),
    };
  } catch {
    return null;
  }
}

async function fetchCaptionTrackCues(trackUrl: string): Promise<SubtitleCue[]> {
  // Prefer json3 format for accurate timing
  const urlObj = new URL(trackUrl);
  urlObj.searchParams.set('fmt', 'json3');
  try {
    const res = await fetch(urlObj.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const text = await res.text();
      if (text.trim().startsWith('{')) {
        const json = JSON.parse(text);
        const cues = parseYouTubeJson3(json);
        if (cues.length > 0) return cues;
      }
    }
  } catch {
    // Fall back to XML timedtext below
  }

  urlObj.searchParams.delete('fmt');
  const xmlRes = await fetch(urlObj.toString(), {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!xmlRes.ok) {
    throw new Error(`Failed to fetch YouTube caption track (${xmlRes.status})`);
  }
  const xml = await xmlRes.text();
  return parseYouTubeXml(xml);
}

async function tryScrapeYouTubeCaptions(videoId: string): Promise<{
  title?: string;
  author?: string;
  durationSeconds?: number;
  tracks: CaptionTrackInfo[];
  playabilityStatus?: string;
  originalAudioLang?: string;
}> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}&hl=en`;
  const consentCookie =
    'SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg; CONSENT=YES+cb.20210328-17-p0.en+FX+999';
  let html = '';
  try {
    const htmlRes = await fetch(watchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        Cookie: consentCookie,
      },
      signal: AbortSignal.timeout(3500),
    });

    if (!htmlRes.ok) {
      return { tracks: [] };
    }
    html = await htmlRes.text();
  } catch {
    return { tracks: [] };
  }
  const keyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
  const visitorData = html.match(/"VISITOR_DATA":"([^"]+)"/)?.[1];

  let playerData: any = extractJsonAfterMarker(html, /ytInitialPlayerResponse\s*=\s*/);

  let htmlDurationSeconds = Number(playerData?.videoDetails?.lengthSeconds || 0);
  if (!htmlDurationSeconds) {
    const lenMatch = html.match(/"lengthSeconds"\s*:\s*"(\d+)"/);
    if (lenMatch) htmlDurationSeconds = Number(lenMatch[1]) || 0;
  }
  if (!htmlDurationSeconds) {
    const metaDurMatch = html.match(/<meta[^>]+itemprop="duration"[^>]+content="([^"]+)"/i);
    if (metaDurMatch) htmlDurationSeconds = parseIsoDurationSeconds(metaDurMatch[1]);
  }

  let htmlTitle: string | undefined = playerData?.videoDetails?.title;
  if (!htmlTitle) {
    const ogTitle = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i);
    if (ogTitle) htmlTitle = ogTitle[1];
  }

  const innertubeClients = [
    {
      clientName: 'ANDROID',
      clientVersion: '20.10.38',
      androidSdkVersion: 30,
      userAgent: 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip',
    },
    {
      clientName: 'IOS',
      clientVersion: '20.10.4',
      deviceMake: 'Apple',
      deviceModel: 'iPhone16,2',
      userAgent: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 17_7 like Mac OS X)',
    },
    {
      clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
      clientVersion: '2.0',
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    },
  ];

  if (
    (!playerData?.captions?.playerCaptionsTracklistRenderer?.captionTracks?.length ||
      !htmlDurationSeconds) &&
    keyMatch
  ) {
    const settled = await Promise.allSettled(
      innertubeClients.map(async (clientCfg) => {
        const apiRes = await fetch(
          `https://www.youtube.com/youtubei/v1/player?key=${keyMatch[1]}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': clientCfg.userAgent,
              Cookie: consentCookie,
              ...(visitorData ? { 'X-Goog-Visitor-Id': visitorData } : {}),
            },
            body: JSON.stringify({
              videoId,
              context: {
                client: {
                  clientName: clientCfg.clientName,
                  clientVersion: clientCfg.clientVersion,
                  ...(visitorData ? { visitorData } : {}),
                  ...(clientCfg.androidSdkVersion
                    ? { androidSdkVersion: clientCfg.androidSdkVersion }
                    : {}),
                  ...(clientCfg.deviceMake ? { deviceMake: clientCfg.deviceMake } : {}),
                  ...(clientCfg.deviceModel ? { deviceModel: clientCfg.deviceModel } : {}),
                  hl: 'en',
                  gl: 'US',
                },
                ...(clientCfg.clientName === 'TVHTML5_SIMPLY_EMBEDDED_PLAYER'
                  ? {
                      thirdParty: {
                        embedUrl: `https://www.youtube.com/watch?v=${videoId}`,
                      },
                    }
                  : {}),
              },
            }),
            signal: AbortSignal.timeout(3000),
          }
        );
        if (!apiRes.ok) return null;
        return (await apiRes.json()) as any;
      })
    );

    for (const item of settled) {
      if (item.status !== 'fulfilled' || !item.value) continue;
      const clientData = item.value;
      const clientDur = Number(clientData?.videoDetails?.lengthSeconds || 0);
      if (clientDur > htmlDurationSeconds) htmlDurationSeconds = clientDur;
      if (!htmlTitle && clientData?.videoDetails?.title) {
        htmlTitle = clientData.videoDetails.title;
      }
      if (clientData?.captions?.playerCaptionsTracklistRenderer?.captionTracks?.length) {
        playerData = clientData;
        break;
      } else if (!playerData) {
        playerData = clientData;
      }
    }
  }

  const captionsRenderer = playerData?.captions?.playerCaptionsTracklistRenderer;
  const rawTracks: any[] = captionsRenderer?.captionTracks || [];

  const tracks: CaptionTrackInfo[] = rawTracks
    .filter((t) => t?.baseUrl && t?.languageCode)
    .map((t) => ({
      languageCode: String(t.languageCode),
      name: String(
        t.name?.simpleText ||
          t.name?.runs?.map((r: any) => r.text).join('') ||
          t.languageCode
      ),
      kind: t.kind === 'asr' ? 'asr' : 'manual',
      baseUrl: String(t.baseUrl),
    }));

  // Detect default original audio language from audioTracks/defaultAudioTrackIndex/captionTrackIndices/isDefault
  let originalAudioLang: string | undefined;
  const audioTracks: any[] = captionsRenderer?.audioTracks || [];
  const defaultAudioIdx = Number(captionsRenderer?.defaultAudioTrackIndex ?? 0);
  const chosenAudioTrack = audioTracks[defaultAudioIdx] || audioTracks[0];
  const defCaptionIdx =
    typeof chosenAudioTrack?.defaultCaptionTrackIndex === 'number'
      ? chosenAudioTrack.defaultCaptionTrackIndex
      : Array.isArray(chosenAudioTrack?.captionTrackIndices) &&
        typeof chosenAudioTrack.captionTrackIndices[0] === 'number'
      ? chosenAudioTrack.captionTrackIndices[0]
      : rawTracks.findIndex((t) => Boolean(t?.isDefault));
  if (typeof defCaptionIdx === 'number' && defCaptionIdx >= 0 && tracks[defCaptionIdx]) {
    originalAudioLang = tracks[defCaptionIdx].languageCode;
  }

  return {
    title: htmlTitle || playerData?.videoDetails?.title,
    author: playerData?.videoDetails?.author,
    durationSeconds: Math.max(htmlDurationSeconds, Number(playerData?.videoDetails?.lengthSeconds || 0)),
    tracks,
    playabilityStatus: playerData?.playabilityStatus?.status,
    originalAudioLang,
  };
}

async function tryFetchYouTubeDirectMp4Url(videoId: string): Promise<string | null> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}&hl=en`;
  try {
    const htmlRes = await fetch(watchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Cookie: 'SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg; CONSENT=YES+cb.20210328-17-p0.en+FX+999',
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!htmlRes.ok) return null;
    const html = await htmlRes.text();
    const keyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
    if (!keyMatch?.[1]) return null;
    const visitorData = html.match(/"VISITOR_DATA":"([^"]+)"/)?.[1];

    const apiRes = await fetch(
      `https://www.youtube.com/youtubei/v1/player?key=${keyMatch[1]}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip',
          ...(visitorData ? { 'X-Goog-Visitor-Id': visitorData } : {}),
        },
        body: JSON.stringify({
          videoId,
          context: {
            client: {
              clientName: 'ANDROID',
              clientVersion: '20.10.38',
              androidSdkVersion: 30,
              hl: 'en',
              gl: 'US',
              ...(visitorData ? { visitorData } : {}),
            },
          },
        }),
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!apiRes.ok) return null;
    const data = (await apiRes.json()) as any;
    const formats: any[] = data?.streamingData?.formats || [];
    const mp4 = formats
      .filter((f) => typeof f?.url === 'string' && String(f?.mimeType || '').includes('video/mp4'))
      .sort((a, b) => (Number(b.height) || 0) - (Number(a.height) || 0));
    return mp4[0]?.url || null;
  } catch {
    return null;
  }
}

async function transcribeYouTubeSingleClip(
  videoId: string,
  startSec: number,
  endSec: number,
  targetLang?: string
): Promise<{
  detectedLanguage: string;
  cues: SubtitleCue[];
}> {
  const ai = getGeminiClient();
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  const clipDur = Math.max(10, endSec - startSec);
  const clipDurMmSs = `${String(Math.floor(clipDur / 60)).padStart(2, '0')}:${String(
    Math.floor(clipDur % 60)
  ).padStart(2, '0')}.00`;

  const normTarget = targetLang ? normalizeLanguageCode(targetLang) : '';
  const targetInfo = normTarget && normTarget !== 'auto' ? getLanguageByCode(normTarget) : null;
  const translationBlock = targetInfo
    ? `\n- SINGLE-PASS 1-TO-1 TRANSLATION: For every cue, also provide "translatedText" in ${targetInfo.nameEn} (${targetInfo.nativeName}, code: ${targetInfo.code}) matching ONLY that cue's exact meaning 1-to-1.${
        targetInfo.code === 'ckb'
          ? ' Write natural Central Kurdish Sorani Unicode (ک ی ێ ۆ ڕ ڵ ڤ گ ژ پ چ ە; never Arabic ك/ي/ى).'
          : targetInfo.code === 'kmr'
          ? ' Write natural Kurmanji Hawar Latin (ç, ê, î, ş, û).'
          : ''
      } If the original speech is already ${targetInfo.code}, leave "translatedText" as "".`
    : '';

  const response = await callGeminiWithFallback(
    ai,
    ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'],
    (model, allowThinkingConfig) => ({
      model,
      contents: {
        parts: [
          {
            fileData: {
              fileUri: watchUrl,
            },
            videoMetadata: {
              startOffset: `${startSec}s`,
              endOffset: `${endSec}s`,
            },
          } as any,
          {
            text: `Transcribe ONLY the actually spoken dialogue (or exact captions if spoken audio matches) in this ${clipDur}-second clip (window ${startSec}s to ${endSec}s) in its ORIGINAL language, verbatim word-for-word.
STRICT SPEECH, WORD-FIDELITY & TIMESTAMP SYNC RULES:
- Format EVERY startTime and endTime strictly as "MM:SS.dd" measured ONLY from the start of THIS clip ("00:00.00" to "${clipDurMmSs}"). NEVER add the global ${startSec}s offset.
- Anchor startTime strictly to the exact moment vocal speech begins (never guess uniform spacing like 00:00, 00:03, 00:06).
- Anchor endTime cleanly within 0.15s of when the phrase ends; never overlap the next cue.
- Transcribe verbatim without paraphrasing or inventing words during music/silence. Skip non-speech tags like [Music].
- Keep each cue concise (4 to 6 words) so original text and translation stay 1-to-1 locked to exact speech.
- Set detectedLanguage to a standard ISO code (e.g. "en", "ckb", "kmr", "ar", "tr", "fa").${translationBlock}`,
          },
        ],
      },
      config: {
        ...(allowThinkingConfig
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedLanguage: { type: Type.STRING },
            cues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  startTime: { type: Type.STRING },
                  endTime: { type: Type.STRING },
                  text: { type: Type.STRING },
                  ...(targetInfo ? { translatedText: { type: Type.STRING } } : {}),
                },
                required: ['startTime', 'endTime', 'text'],
              },
            },
          },
          required: ['detectedLanguage', 'cues'],
        },
      },
    })
  );

  const parsed = JSON.parse(response.text || '{}') as {
    detectedLanguage?: string;
    cues?: Array<{
      startTime: number | string;
      endTime: number | string;
      text: string;
      translatedText?: string;
    }>;
  };

  const normalizedRawCues = (parsed.cues || []).map((c) => ({
    ...c,
    translatedText:
      typeof c.translatedText === 'string' && targetInfo?.code === 'ckb'
        ? normalizeKurdishSoraniText(c.translatedText)
        : c.translatedText,
  }));

  const cues = adjustSegmentTimestamps(
    normalizedRawCues,
    startSec,
    endSec,
    'yt-ai',
    { forceOffsetShift: true }
  );

  return {
    detectedLanguage: normalizeLanguageCode(parsed.detectedLanguage),
    cues,
  };
}

async function transcribeYouTubeViaGemini(
  videoId: string,
  startSec: number,
  endSec: number,
  targetLang?: string
): Promise<{
  detectedLanguage: string;
  cues: SubtitleCue[];
}> {
  const MAX_CLIP_SEC = 300; // 5-minute fast windows up to 2 hours

  if (endSec - startSec > MAX_CLIP_SEC) {
    let combined: SubtitleCue[] = [];
    let detectedLanguage = 'auto';
    for (let s = startSec; s < endSec; s += MAX_CLIP_SEC) {
      const e = Math.min(endSec, s + MAX_CLIP_SEC);
      const part = await transcribeYouTubeViaGemini(videoId, s, e, targetLang);
      if (detectedLanguage === 'auto' && part.detectedLanguage !== 'auto') {
        detectedLanguage = part.detectedLanguage;
      }
      combined = mergeSegmentCues(combined, part.cues);
    }
    return { detectedLanguage, cues: combined };
  }

  try {
    return await transcribeYouTubeSingleClip(videoId, startSec, endSec, targetLang);
  } catch (err: any) {
    if (isQuotaOrRateLimitError(err)) {
      throw err;
    }
    const status = Number(err?.status || err?.code || 0);
    const msg = String(err?.message || '');
    const isSplittable =
      status === 400 ||
      msg.includes('INVALID_ARGUMENT') ||
      err instanceof SyntaxError;
    if (isSplittable && endSec - startSec >= 120) {
      const mid = Math.floor((startSec + endSec) / 2);
      const left = await transcribeYouTubeViaGemini(videoId, startSec, mid, targetLang);
      const right = await transcribeYouTubeViaGemini(videoId, mid, endSec, targetLang);
      return {
        detectedLanguage:
          left.detectedLanguage !== 'auto' ? left.detectedLanguage : right.detectedLanguage,
        cues: mergeSegmentCues(left.cues, right.cues),
      };
    }
    throw err;
  }
}

async function translateSingleGoogleNMT(
  text: string,
  sourceGoogleCode: string,
  targetGoogleCode: string
): Promise<string> {
  if (!text.trim()) return '';
  const sl = sourceGoogleCode || 'auto';
  const endpoints = [
    {
      kind: 'clients5' as const,
      url: `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(
        sl
      )}&tl=${encodeURIComponent(targetGoogleCode)}&q=${encodeURIComponent(text)}`,
    },
    {
      kind: 'gtx' as const,
      url: `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
        sl
      )}&tl=${encodeURIComponent(targetGoogleCode)}&dt=t&q=${encodeURIComponent(text)}`,
    },
  ];

  for (const ep of endpoints) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(ep.url, {
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) {
          throw new Error(`Google NMT HTTP ${res.status}`);
        }
        const data = (await res.json()) as any;
        if (ep.kind === 'clients5') {
          const first = Array.isArray(data) ? data[0] : null;
          const out = Array.isArray(first) ? String(first[0] || '') : String(first || '');
          if (out.trim()) return out.trim();
        } else {
          const sentences = Array.isArray(data?.[0]) ? data[0] : [];
          const joined = sentences
            .map((part: any) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
            .join('')
            .trim();
          if (joined) return joined;
        }
      } catch {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 250));
        }
      }
    }
  }
  return text;
}

async function translateBatchGoogleNMT(
  items: Array<{ index: number; text: string }>,
  sourceLang: string,
  targetLang: string
): Promise<Map<number, string>> {
  const srcOption = sourceLang === 'auto' ? null : getLanguageByCode(sourceLang);
  const tgtOption = getLanguageByCode(targetLang);
  const sl = srcOption ? srcOption.googleCode : 'auto';
  const tl = tgtOption.googleCode;

  const resultMap = new Map<number, string>();
  const concurrency = 6;

  for (let i = 0; i < items.length; i += concurrency) {
    const slice = items.slice(i, i + concurrency);
    const translated = await Promise.all(
      slice.map(async (item) => {
        try {
          const out = await translateSingleGoogleNMT(item.text, sl, tl);
          const normalized =
            tgtOption.code === 'ckb' ? normalizeKurdishSoraniText(out) : out;
          return { index: item.index, text: normalized || item.text };
        } catch {
          return { index: item.index, text: item.text };
        }
      })
    );
    for (const entry of translated) {
      resultMap.set(entry.index, entry.text);
    }
  }

  return resultMap;
}

async function translateChunkWithGemini(params: {
  items: Array<{ index: number; text: string; nmtDraft?: string }>;
  contextBefore: string[];
  contextAfter: string[];
  sourceLang: string;
  targetLang: string;
  isHybridPolish: boolean;
}): Promise<Map<number, string>> {
  const ai = getGeminiClient();
  const targetInfo = getLanguageByCode(params.targetLang);
  const sourceInfo =
    params.sourceLang === 'auto' ? null : getLanguageByCode(params.sourceLang);

  let dialectRules = '';
  if (targetInfo.code === 'ckb') {
    dialectRules = `
CRITICAL KURDISH SORANI (کوردی سۆرانی) RULES:
- Write strictly in Central Kurdish (Sorani) Unicode script: ک (U+06A9), ی (U+06CC), ێ (U+06CE), ۆ (U+06C6), ڕ (U+0695), ڵ (U+06B5), ڤ (U+06A4), گ (U+06AF), ژ (U+0698), پ (U+067E), چ (U+0686), ە (U+06D5), هـ (U+0647), و، وو، ئـ.
- NEVER use Arabic ك (U+0643), ي (U+064A), or ى (U+0649). Carefully distinguish ه (h as in هەر/هات) from ە (a/e vowel as in ئەمە/دەبێت/لە).
- Use natural, idiomatic, grammatically accurate spoken Sorani (Erbil/Sulaymaniyah broadcast standard). Never translate idioms word-for-word, never leave source-language words untranslated (except real proper names), and never add translator notes or brackets.
- Preserve exact meaning, numbers, polarity (negation/affirmation), and tense of every single cue while keeping phrasing clear and subtitle-friendly.`;
  } else if (targetInfo.code === 'kmr') {
    dialectRules = `
CRITICAL KURDISH KURMANJI (Kurdî Kurmancî) RULES:
- Write strictly in Northern Kurdish (Kurmanji) using standard Hawar Latin orthography (ç, ê, î, ş, û).
- Enforce accurate Kurmanji ezafe (-ê, -a, -ên) and ergative past tense agreement, with zero grammatical or spelling mistakes.
- Keep phrasing natural, idiomatic, and faithful to the exact meaning of each cue.`;
  }

  const sourceHint = sourceInfo
    ? `${sourceInfo.nameEn} (${sourceInfo.nativeName})`
    : 'Auto-detected language (including Kurdish Sorani/Kurmanji if present)';

  const systemInstruction = `You are an elite professional subtitle translator and localization editor.
Translate every subtitle cue accurately from ${sourceHint} into ${targetInfo.nameEn} (${targetInfo.nativeName}, code: ${targetInfo.code}).
${dialectRules}
${
  params.isHybridPolish
    ? 'A Google Neural MT draft ("nmtDraft") is provided for lexical reference. Fix ALL grammatical, idiomatic, pronoun, tense, negation, and Kurdish orthography errors in the draft so the final subtitle is completely natural and 100% accurate.'
    : ''
}
STRICT 1-TO-1 ALIGNMENT & TIMING LOCK RULES:
- Return exactly one entry in "translations" for EVERY input item, preserving the exact integer "index" of each item so each original caption line stays locked 1-to-1 to its exact video timestamp.
- Translate ONLY the spoken meaning of that specific cue ("text") in natural, concise subtitle length — NEVER shift a clause to a neighboring cue, NEVER leave a cue untranslated in the source language, NEVER duplicate adjacent lines, and NEVER add notes or brackets.
- For verb-final / agglutinative source languages (such as Turkish), keep each cue's meaning cleanly aligned inside its own index while using contextBefore/contextAfter strictly to disambiguate tense, person, negation, and pronouns.`;

  const payload = {
    contextBefore: params.contextBefore,
    items: params.items,
    contextAfter: params.contextAfter,
  };

  const response = await callGeminiWithFallback(
    ai,
    ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'],
    (model, allowThinkingConfig) => ({
      model,
      contents: JSON.stringify(payload),
      config: {
        systemInstruction,
        ...(allowThinkingConfig
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  index: { type: Type.INTEGER },
                  text: { type: Type.STRING },
                },
                required: ['index', 'text'],
              },
            },
          },
          required: ['translations'],
        },
      },
    })
  );

  const parsed = JSON.parse(response.text || '{}') as {
    translations?: Array<{ index: number; text: string }>;
  };

  const map = new Map<number, string>();
  for (const row of parsed.translations || []) {
    if (typeof row?.index === 'number' && typeof row?.text === 'string') {
      const cleaned =
        targetInfo.code === 'ckb'
          ? normalizeKurdishSoraniText(row.text)
          : row.text.trim();
      if (cleaned.length > 0) {
        map.set(row.index, cleaned);
      }
    }
  }
  return map;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '30mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/youtube/inspect', async (req: Request, res: Response) => {
    try {
      const url = String(req.body?.url || '').trim();
      const startMinute = Math.max(0, Math.min(119.5, Number(req.body?.startMinute ?? 0)));
      const requestedEndMinute = Math.max(
        startMinute + 0.5,
        Math.min(120, Number(req.body?.endMinute ?? 10))
      );
      const skipScrape = Boolean(req.body?.skipScrape);
      const metadataOnly = Boolean(req.body?.metadataOnly);
      const targetLang = req.body?.targetLang ? String(req.body.targetLang) : undefined;

      const videoId = extractYouTubeVideoId(url);
      if (!videoId) {
        res.status(400).json({
          error: 'INVALID_URL',
          message: 'Please enter a valid YouTube video URL or 11-character video ID.',
        });
        return;
      }

      const [oembed, scraped] = skipScrape
        ? [null, { tracks: [] as CaptionTrackInfo[], durationSeconds: 0, title: undefined, author: undefined, originalAudioLang: undefined }]
        : await Promise.all([
            fetchYouTubeOEmbed(videoId),
            tryScrapeYouTubeCaptions(videoId),
          ]);

      const title = scraped.title || oembed?.title || `YouTube Video (${videoId})`;
      const author = scraped.author || oembed?.author || 'YouTube Creator';
      const thumbnailUrl =
        oembed?.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      // Tier 1: Direct YouTube caption tracks (loads entire 2-hour video track in one shot — translate only, no AI speech transcription)
      if (scraped.tracks.length > 0) {
        const preferred =
          selectBestSourceCaptionTrack(scraped.tracks, scraped.originalAudioLang) ||
          scraped.tracks[0];

        try {
          const cues = await fetchCaptionTrackCues(preferred.baseUrl);
          if (cues.length > 0) {
            const maxCueEnd = cues[cues.length - 1]?.endTime || 0;
            res.json({
              metadata: {
                videoId,
                url: `https://www.youtube.com/watch?v=${videoId}`,
                title,
                author,
                thumbnailUrl,
                durationSeconds: Math.max(scraped.durationSeconds || 0, Math.ceil(maxCueEnd)),
                sourceMode: 'youtube-captions',
                availableTracks: scraped.tracks,
                activeTrackLang: preferred.languageCode,
              },
              cues,
              hasMoreSegments: false,
            });
            return;
          }
        } catch {
          // Fall through cleanly to Tier 2 AI transcription
        }
      }

      const scrapedDurationSec = scraped.durationSeconds || 0;

      // Fast path: return metadata & video stage immediately (~1-3s) so UI never hangs while AI transcribes
      if (metadataOnly && process.env.GEMINI_API_KEY) {
        res.json({
          metadata: {
            videoId,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            title,
            author,
            thumbnailUrl,
            durationSeconds: scrapedDurationSec,
            sourceMode: 'youtube-ai',
            availableTracks: [],
            activeTrackLang: 'auto',
          },
          cues: [],
          needsAiTranscription: true,
          windowEndMinute: 0,
          hasMoreSegments: true,
        });
        return;
      }

      // Clamp requested window to actual video duration when known
      const knownTotalMin =
        scrapedDurationSec > 0
          ? Math.min(120, Math.max(0.5, scrapedDurationSec / 60))
          : 120;
      const endMinute = Math.min(
        knownTotalMin,
        Math.max(startMinute + 0.5, requestedEndMinute)
      );

      let aiFailureMessage: string | null = null;

      // Tier 2: Gemini direct YouTube multimodal transcription when captions are unavailable or bot-blocked
      if (process.env.GEMINI_API_KEY) {
        try {
          const aiResult = await transcribeYouTubeViaGemini(
            videoId,
            Math.round(startMinute * 60),
            Math.round(endMinute * 60),
            targetLang
          );
          if (aiResult.cues.length > 0 || skipScrape) {
            const maxCueEnd = aiResult.cues[aiResult.cues.length - 1]?.endTime || 0;
            const totalDuration = Math.max(scrapedDurationSec, Math.ceil(maxCueEnd));
            const maxCapMin = scrapedDurationSec > 0 ? Math.min(120, scrapedDurationSec / 60) : 120;
            res.json({
              metadata: {
                videoId,
                url: `https://www.youtube.com/watch?v=${videoId}`,
                title,
                author,
                thumbnailUrl,
                durationSeconds: totalDuration,
                sourceMode: 'youtube-ai',
                availableTracks: [
                  {
                    languageCode: aiResult.detectedLanguage,
                    name: `AI Transcribed (${aiResult.detectedLanguage.toUpperCase()})`,
                    kind: 'asr',
                    baseUrl: 'gemini://youtube',
                  },
                ],
                activeTrackLang: aiResult.detectedLanguage,
              },
              cues: aiResult.cues,
              windowEndMinute: endMinute,
              hasMoreSegments: endMinute < maxCapMin - 0.05,
            });
            return;
          }
        } catch (aiErr: any) {
          aiFailureMessage = String(aiErr?.message || aiErr || 'Unknown AI transcription error');
          console.error('[YouTube AI Inspect Error]', videoId, startMinute, endMinute, aiFailureMessage);
          if (isQuotaOrRateLimitError(aiErr)) {
            res.status(429).json({
              error: 'QUOTA_EXCEEDED',
              message:
                'Gemini API daily free-tier quota exceeded. You can attach a paid API key in Settings > Secrets for higher limits, or import an .SRT / .VTT file immediately.',
              metadata: {
                videoId,
                url: `https://www.youtube.com/watch?v=${videoId}`,
                title,
                author,
                thumbnailUrl,
                durationSeconds: scraped.durationSeconds || 0,
                sourceMode: 'youtube-captions',
                availableTracks: [],
                activeTrackLang: 'auto',
              },
            });
            return;
          }
        }
      }

      // Tier 3: Return metadata + embedded video ID with actionable fallback notice
      res.status(422).json({
        error: aiFailureMessage ? 'AI_TRANSCRIPTION_FAILED' : 'CAPTIONS_UNAVAILABLE',
        message:
          aiFailureMessage ||
          'YouTube blocked automated caption extraction or this video has no captions. You can upload an .SRT/.VTT file or audio file to pair with the player.',
        metadata: {
          videoId,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          title,
          author,
          thumbnailUrl,
          durationSeconds: scraped.durationSeconds || 0,
          sourceMode: 'youtube-captions',
          availableTracks: [],
          activeTrackLang: 'auto',
        },
      });
    } catch (err: any) {
      res.status(500).json({
        error: 'INSPECT_FAILED',
        message: err?.message || 'Failed to inspect YouTube video.',
      });
    }
  });

  app.post('/api/youtube/track', async (req: Request, res: Response) => {
    try {
      const trackUrl = String(req.body?.trackUrl || '').trim();
      if (!trackUrl || !trackUrl.startsWith('https://www.youtube.com/')) {
        res.status(400).json({ error: 'INVALID_TRACK_URL', message: 'Invalid YouTube track URL.' });
        return;
      }
      const cues = await fetchCaptionTrackCues(trackUrl);
      res.json({ cues });
    } catch (err: any) {
      res.status(500).json({
        error: 'TRACK_FETCH_FAILED',
        message: err?.message || 'Failed to load selected subtitle track.',
      });
    }
  });

  app.post('/api/translate/chunk', async (req: Request, res: Response) => {
    try {
      const items = (req.body?.items || []) as Array<{ index: number; text: string }>;
      const contextBefore = (req.body?.contextBefore || []) as string[];
      const contextAfter = (req.body?.contextAfter || []) as string[];
      const sourceLang = String(req.body?.sourceLang || 'auto');
      const targetLang = String(req.body?.targetLang || 'ckb');
      const engine = (req.body?.engine || 'gemini') as TranslationEngine;

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'EMPTY_ITEMS', message: 'No subtitle cues provided.' });
        return;
      }

      if (engine === 'google') {
        const nmtMap = await translateBatchGoogleNMT(items, sourceLang, targetLang);
        const translations = items.map((item) => ({
          index: item.index,
          text: nmtMap.get(item.index) || item.text,
          confidence: 'nmt' as const,
        }));
        res.json({ translations });
        return;
      }

      if (engine === 'hybrid') {
        const nmtMap = await translateBatchGoogleNMT(items, sourceLang, targetLang);
        if (!process.env.GEMINI_API_KEY) {
          const translations = items.map((item) => ({
            index: item.index,
            text: nmtMap.get(item.index) || item.text,
            confidence: 'nmt' as const,
          }));
          res.json({ translations });
          return;
        }
        const enrichedItems = items.map((it) => ({
          index: it.index,
          text: it.text,
          nmtDraft: nmtMap.get(it.index) || '',
        }));
        let aiMap = new Map<number, string>();
        try {
          aiMap = await translateChunkWithGemini({
            items: enrichedItems,
            contextBefore,
            contextAfter,
            sourceLang,
            targetLang,
            isHybridPolish: true,
          });
        } catch (aiErr) {
          if (!isTransientGeminiError(aiErr)) throw aiErr;
        }

        const translations = items.map((item) => ({
          index: item.index,
          text: aiMap.get(item.index) || nmtMap.get(item.index) || item.text,
          confidence: aiMap.has(item.index) ? ('hybrid' as const) : ('nmt' as const),
        }));
        res.json({ translations });
        return;
      }

      // Default: Gemini Context AI with Google NMT safety fallback on missed cues or quota limit
      if (!process.env.GEMINI_API_KEY) {
        const nmtMap = await translateBatchGoogleNMT(items, sourceLang, targetLang);
        const translations = items.map((item) => ({
          index: item.index,
          text: nmtMap.get(item.index) || item.text,
          confidence: 'nmt' as const,
        }));
        res.json({ translations });
        return;
      }

      let aiMap = new Map<number, string>();
      try {
        aiMap = await translateChunkWithGemini({
          items,
          contextBefore,
          contextAfter,
          sourceLang,
          targetLang,
          isHybridPolish: false,
        });
      } catch (aiErr) {
        if (!isTransientGeminiError(aiErr)) throw aiErr;
      }

      // Guarantee 100% cue alignment: retry missed cues once with Gemini before Google NMT safety fallback
      let missingItems = items.filter((item) => !aiMap.has(item.index));
      if (missingItems.length > 0 && missingItems.length < items.length) {
        try {
          const retryMap = await translateChunkWithGemini({
            items: missingItems,
            contextBefore,
            contextAfter,
            sourceLang,
            targetLang,
            isHybridPolish: false,
          });
          for (const [k, v] of retryMap.entries()) {
            if (v) aiMap.set(k, v);
          }
          missingItems = items.filter((item) => !aiMap.has(item.index));
        } catch (retryErr) {
          if (!isQuotaOrRateLimitError(retryErr)) {
            // Fall through cleanly to NMT safety net for remaining items
          }
        }
      }

      let fallbackMap = new Map<number, string>();
      if (missingItems.length > 0) {
        fallbackMap = await translateBatchGoogleNMT(missingItems, sourceLang, targetLang);
      }

      const translations = items.map((item) => ({
        index: item.index,
        text: aiMap.get(item.index) || fallbackMap.get(item.index) || item.text,
        confidence: aiMap.has(item.index) ? ('ai' as const) : ('nmt' as const),
      }));

      res.json({ translations });
    } catch (err: any) {
      const status = isQuotaOrRateLimitError(err) ? 429 : 500;
      res.status(status).json({
        error: status === 429 ? 'QUOTA_EXCEEDED' : 'TRANSLATION_FAILED',
        message: err?.message || 'Translation request failed.',
      });
    }
  });

  app.post('/api/transcribe/audio', async (req: Request, res: Response) => {
    try {
      const audioBase64 = String(req.body?.audioBase64 || '');
      const mimeType = String(req.body?.mimeType || 'audio/mp3');
      const offsetSeconds = Math.max(0, Number(req.body?.offsetSeconds ?? 0));
      const endSeconds =
        typeof req.body?.endSeconds === 'number' && req.body.endSeconds > offsetSeconds
          ? req.body.endSeconds
          : undefined;
      if (!audioBase64) {
        res.status(400).json({ error: 'NO_AUDIO', message: 'Audio file data is required.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await callGeminiWithFallback(
        ai,
        ['gemini-3.5-transcribe', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen'],
        (model) => ({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              {
                text: `Transcribe ALL spoken dialogue verbatim in this audio clip into concise 4 to 6 word subtitle cues in its original spoken language.
STRICT VOICE-ONSET & FIDELITY RULES:
- Format EVERY startTime and endTime strictly as "MM:SS.dd" (centisecond precision, e.g. "00:02.45", "00:18.90") relative to the start of THIS audio clip ("00:00.00").
- Anchor startTime strictly to the exact syllable onset when human voice begins (never guess uniform timestamps, never start at "00:00.00" during intro music/silence).
- Anchor endTime strictly within 0.15s of when that phrase finishes so silences remain clean and consecutive cues never overlap.
- Transcribe verbatim without paraphrasing, skipping words, or inventing text during non-speech audio.`,
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedLanguage: { type: Type.STRING },
                cues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      startTime: { type: Type.STRING },
                      endTime: { type: Type.STRING },
                      text: { type: Type.STRING },
                    },
                    required: ['startTime', 'endTime', 'text'],
                  },
                },
              },
              required: ['detectedLanguage', 'cues'],
            },
          },
        })
      );

      const parsed = JSON.parse(response.text || '{}') as {
        detectedLanguage?: string;
        cues?: Array<{ startTime: number | string; endTime: number | string; text: string }>;
      };

      const cues = adjustSegmentTimestamps(
        parsed.cues || [],
        offsetSeconds,
        endSeconds,
        'aud',
        { forceOffsetShift: true }
      );

      res.json({
        detectedLanguage: normalizeLanguageCode(parsed.detectedLanguage),
        cues,
      });
    } catch (err: any) {
      const status = isQuotaOrRateLimitError(err) ? 429 : 500;
      res.status(status).json({
        error: status === 429 ? 'QUOTA_EXCEEDED' : 'TRANSCRIBE_FAILED',
        message:
          status === 429
            ? 'Gemini API daily free-tier quota exceeded. You can select a paid API key in Settings > Secrets for higher limits.'
            : err?.message || 'Audio transcription failed.',
      });
    }
  });

  const videoUpload = multer({
    dest: path.join(os.tmpdir(), 'kurdsub-uploads'),
    limits: { fileSize: 250 * 1024 * 1024 },
  });

  app.post('/api/export/video', videoUpload.single('video'), async (req: Request, res: Response) => {
    const uploadedPath = req.file?.path;
    let workDir = '';

    const cleanup = async () => {
      if (uploadedPath) {
        await fs.unlink(uploadedPath).catch(() => {});
      }
      if (workDir) {
        await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    };

    try {
      const assContent = String(req.body?.assContent || '').trim();
      const youtubeUrl = String(req.body?.youtubeUrl || '').trim();
      const titleSlug =
        String(req.body?.title || 'kurdsub-video')
          .toLowerCase()
          .replace(/[^a-z0-9]+/gi, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 48) || 'kurdsub-video';

      if (!assContent) {
        res.status(400).json({ error: 'NO_SUBTITLES', message: 'Subtitle ASS content is required.' });
        await cleanup();
        return;
      }

      workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kurdsub-burn-'));
      const assPath = path.join(workDir, 'subs.ass');
      const outputPath = path.join(workDir, 'output.mp4');
      await fs.writeFile(assPath, assContent, 'utf8');

      let inputVideoPath = uploadedPath || '';

      if (!inputVideoPath && youtubeUrl) {
        const videoId = extractYouTubeVideoId(youtubeUrl);
        const directStreamUrl = videoId ? await tryFetchYouTubeDirectMp4Url(videoId) : null;
        if (!directStreamUrl) {
          res.status(422).json({
            error: 'YOUTUBE_STREAM_BLOCKED',
            message:
              'YouTube blocks direct server-side video downloads from cloud IPs. Please select the video MP4 file below to burn your subtitles into MP4.',
          });
          await cleanup();
          return;
        }
        const streamRes = await fetch(directStreamUrl, { signal: AbortSignal.timeout(45000) });
        if (!streamRes.ok || !streamRes.body) {
          res.status(422).json({
            error: 'YOUTUBE_STREAM_BLOCKED',
            message: 'Could not download YouTube stream directly. Attach your MP4 file below to export.',
          });
          await cleanup();
          return;
        }
        inputVideoPath = path.join(workDir, 'youtube-input.mp4');
        const arrBuf = await streamRes.arrayBuffer();
        await fs.writeFile(inputVideoPath, Buffer.from(arrBuf));
      }

      if (!inputVideoPath) {
        res.status(400).json({
          error: 'NO_VIDEO_SOURCE',
          message: 'Please choose a video file (MP4/MOV/WebM) to export with burned subtitles.',
        });
        await cleanup();
        return;
      }

      await new Promise<void>((resolve, reject) => {
        const ff = spawn(
          'ffmpeg',
          [
            '-y',
            '-i',
            inputVideoPath,
            '-vf',
            'scale=trunc(iw/2)*2:trunc(ih/2)*2,ass=subs.ass',
            '-map',
            '0:v:0',
            '-map',
            '0:a?',
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-crf',
            '23',
            '-pix_fmt',
            'yuv420p',
            '-c:a',
            'aac',
            '-b:a',
            '128k',
            '-movflags',
            '+faststart',
            outputPath,
          ],
          { cwd: workDir }
        );

        let stderrTail = '';
        ff.stderr.on('data', (chunk) => {
          stderrTail = (stderrTail + String(chunk)).slice(-1200);
        });
        ff.on('error', (err) => reject(err));
        ff.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(`ffmpeg exited with code ${code}: ${stderrTail}`));
        });
      });

      const stat = await fs.stat(outputPath);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Content-Disposition', `attachment; filename="${titleSlug}-kurdsub.mp4"`);

      const stream = createReadStream(outputPath);
      stream.pipe(res);
      res.on('close', () => void cleanup());
      stream.on('end', () => void cleanup());
      stream.on('error', () => void cleanup());
    } catch (err: any) {
      await cleanup();
      if (!res.headersSent) {
        res.status(500).json({
          error: 'VIDEO_BURN_FAILED',
          message: err?.message || 'Failed to burn subtitles into video.',
        });
      }
    }
  });

  // Vite dev middleware or static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: false,
        hmr: false,
      },
      appType: 'spa',
    });

    // Preserve all @vite/client helpers (updateStyle, createHotContext, etc.) while disabling unreachable WebSocket HMR
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KurdSub Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
