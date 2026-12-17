import type { SubtitleChunk, SubtitleCue, SubtitleStyle } from './types.ts';

/**
 * Extracts an 11-character YouTube video ID from any standard YouTube URL or raw ID.
 */
export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) =>
        ['embed', 'shorts', 'live', 'v'].includes(p)
      );
      if (markerIdx !== -1 && parts[markerIdx + 1]) {
        const candidate = parts[markerIdx + 1];
        return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
      }
    }
  } catch {
    // Fall through to text-embedded URL extraction
  }

  const embeddedMatch = trimmed.match(
    /(?:youtu\.be\/|(?:m\.|music\.|www\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^\s]*&)?v=|shorts\/|live\/|embed\/|v\/))([a-zA-Z0-9_-]{11})/i
  );
  if (embeddedMatch?.[1]) {
    return embeddedMatch[1];
  }

  return null;
}

/**
 * Normalizes Arabic presentation/orthography characters commonly mistyped in Kurdish Sorani
 * into standard Kurdish Unicode characters (ک instead of ك, ی instead of ي/ى).
 */
export function normalizeKurdishSoraniText(text: string): string {
  return text
    .replace(/\u0643/g, '\u06A9') // ك -> ک
    .replace(/\u064A/g, '\u06CC') // ي -> ی
    .replace(/\u0649/g, '\u06CC') // ى -> ی
    .replace(/\u06C0/g, '\u06D5\u06CC') // ۀ -> ەی
    .replace(/ +/g, ' ')
    .trim();
}

export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

export function formatTimestampSRT(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const adjS = ms === 1000 ? s + 1 : s;
  const adjMs = ms === 1000 ? 0 : ms;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(adjS).padStart(2, '0')},${String(adjMs).padStart(3, '0')}`;
}

export function formatTimestampVTT(seconds: number): string {
  return formatTimestampSRT(seconds).replace(',', '.');
}

export function formatTimestampASS(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const cs = Math.min(99, Math.round((safe - Math.floor(safe)) * 100));
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function formatDisplayTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatCueTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const rounded = Math.round(safe * 10) / 10;
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const sWhole = Math.floor(rounded % 60);
  const tenth = Math.round((rounded - Math.floor(rounded)) * 10) % 10;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sWhole).padStart(2, '0')}.${tenth}`;
  }
  return `${String(m).padStart(2, '0')}:${String(sWhole).padStart(2, '0')}.${tenth}`;
}

export function isNonSpeechCueText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^[♪♫\s.,!?؟،\-–—]+$/.test(trimmed)) return true;
  if (/^[\[(](?:music|applause|laughter|cheering|silence|intro|outro|sound|sfx|مۆسیقا|چەپڵە|پێکەنین|بێدەنگی)[\])]$/i.test(trimmed)) {
    return true;
  }
  return false;
}

export function parseTimestampToSeconds(raw: string): number {
  const cleaned = String(raw || '').trim().replace(',', '.');
  if (!cleaned) return 0;
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
      return Math.max(0, h * 3600 + m * 60 + s);
    }
    return 0;
  }
  if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    if (Number.isFinite(m) && Number.isFinite(s)) {
      return Math.max(0, m * 60 + s);
    }
    return 0;
  }
  const single = Number(cleaned);
  return Number.isFinite(single) ? Math.max(0, single) : 0;
}

/**
 * Parses an ISO-8601 YouTube meta duration string (e.g. "PT2H14M32S") into total seconds.
 */
export function parseIsoDurationSeconds(iso: string): number {
  const m = iso.trim().match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return 0;
  const days = Number(m[1] || 0);
  const hours = Number(m[2] || 0);
  const mins = Number(m[3] || 0);
  const secs = Number(m[4] || 0);
  return days * 86400 + hours * 3600 + mins * 60 + secs;
}

/**
 * Safely extracts a balanced JSON object literal immediately following a regex marker in HTML.
 */
export function extractJsonAfterMarker(html: string, markerRegex: RegExp): any | null {
  const match = markerRegex.exec(html);
  if (!match) return null;
  const startSearch = match.index + match[0].length;
  const openIdx = html.indexOf('{', startSearch);
  if (openIdx === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = openIdx; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(openIdx, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * Splits a long subtitle string into balanced short phrases (default max 6 words per cue),
 * preferring natural punctuation boundaries when nearby so subtitles stay crisp (5-6 words).
 */
export function splitBalancedWords(text: string, maxWords = 6): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.length > 0 ? [words.join(' ')] : [];

  const numParts = Math.ceil(words.length / maxWords);
  const base = Math.floor(words.length / numParts);
  const rem = words.length % numParts;

  const parts: string[] = [];
  let cursor = 0;

  for (let p = 0; p < numParts; p++) {
    if (p === numParts - 1) {
      parts.push(words.slice(cursor).join(' '));
      break;
    }
    let count = base + (p < rem ? 1 : 0);
    const remainingParts = numParts - p - 1;
    const minLeft = remainingParts * 2;
    const maxAllowedHere = Math.min(maxWords, words.length - cursor - minLeft);

    // Prefer snapping boundary to nearby punctuation (within ±1 word)
    const punctRe = /[.,،!؟?;:]$/;
    if (count + 1 <= maxAllowedHere && punctRe.test(words[cursor + count] || '')) {
      count += 1;
    } else if (count - 1 >= 3 && punctRe.test(words[cursor + count - 2] || '')) {
      count -= 1;
    }

    count = Math.max(1, Math.min(count, maxWords));
    parts.push(words.slice(cursor, cursor + count).join(' '));
    cursor += count;
  }

  return parts.filter(Boolean);
}

/**
 * Splits any subtitle cue exceeding `maxWords` (default 6 words) into short,
 * proportionally-timed sub-cues strictly inside [cue.startTime, cue.endTime] so timing never drifts.
 */
export function splitLongCues(cues: SubtitleCue[], maxWords = 6): SubtitleCue[] {
  const out: SubtitleCue[] = [];
  for (const cue of cues) {
    const parts = splitBalancedWords(cue.originalText, maxWords);
    if (parts.length <= 1) {
      out.push({
        ...cue,
        index: out.length + 1,
      });
      continue;
    }

    const translatedParts = cue.translatedText.trim()
      ? splitBalancedWords(cue.translatedText, maxWords)
      : [];

    const totalChars = Math.max(1, parts.reduce((acc, s) => acc + s.length, 0));
    const exactStart = cue.startTime;
    const exactEnd = cue.endTime > exactStart ? cue.endTime : exactStart + 0.25 * parts.length;
    const totalDur = exactEnd - exactStart;
    let tCursor = exactStart;

    for (let i = 0; i < parts.length; i++) {
      const isLast = i === parts.length - 1;
      const ratio = parts[i].length / totalChars;
      const sliceEnd = isLast
        ? exactEnd
        : Math.min(exactEnd, Number((tCursor + totalDur * ratio).toFixed(2)));

      out.push({
        id: `${cue.id}-p${i + 1}`,
        index: out.length + 1,
        startTime: Number(tCursor.toFixed(2)),
        endTime: Number(Math.min(exactEnd, Math.max(tCursor + 0.08, sliceEnd)).toFixed(2)),
        originalText: parts[i],
        translatedText:
          translatedParts.length === parts.length
            ? translatedParts[i]
            : i === 0
            ? cue.translatedText
            : '',
        confidence: cue.confidence,
      });
      tCursor = sliceEnd;
    }
  }
  return out;
}

/**
 * Splits cues whose translated text grew beyond `maxWords` (default 6–7 words)
 * strictly inside the original cue's [startTime, endTime] window.
 */
export function splitLongTranslatedCue(cue: SubtitleCue, maxWords = 6): SubtitleCue[] {
  const tWords = cue.translatedText.trim().split(/\s+/).filter(Boolean);
  if (tWords.length <= maxWords + 1) {
    return [cue];
  }
  const tParts = splitBalancedWords(cue.translatedText, maxWords);
  if (tParts.length <= 1) return [cue];

  const oParts = splitBalancedWords(
    cue.originalText,
    Math.max(3, Math.ceil(cue.originalText.trim().split(/\s+/).length / tParts.length))
  );

  const totalChars = Math.max(1, tParts.reduce((acc, s) => acc + s.length, 0));
  const exactStart = cue.startTime;
  const exactEnd = cue.endTime > exactStart ? cue.endTime : exactStart + 0.2 * tParts.length;
  const totalDur = exactEnd - exactStart;
  let tCursor = exactStart;

  return tParts.map((tp, i) => {
    const isLast = i === tParts.length - 1;
    const ratio = tp.length / totalChars;
    const sliceEnd = isLast
      ? exactEnd
      : Math.min(exactEnd, Number((tCursor + totalDur * ratio).toFixed(2)));
    const sub: SubtitleCue = {
      id: `${cue.id}-t${i + 1}`,
      index: cue.index,
      startTime: Number(tCursor.toFixed(2)),
      endTime: Number(Math.min(exactEnd, Math.max(tCursor + 0.08, sliceEnd)).toFixed(2)),
      originalText: oParts[i] || (i === 0 ? cue.originalText : oParts[oParts.length - 1] || cue.originalText),
      translatedText: tp,
      confidence: cue.confidence,
    };
    tCursor = sliceEnd;
    return sub;
  });
}

export function normalizeCueTimeline(
  cues: SubtitleCue[],
  preserveIndex = false
): SubtitleCue[] {
  if (cues.length === 0) return [];
  const sorted = [...cues]
    .map((c) => ({ ...c }))
    .sort((a, b) => a.startTime - b.startTime || a.endTime - b.endTime);

  for (let i = 0; i < sorted.length; i++) {
    sorted[i].startTime = Number(Math.max(0, sorted[i].startTime).toFixed(2));
    sorted[i].endTime = Number(
      Math.max(sorted[i].startTime + 0.15, sorted[i].endTime).toFixed(2)
    );
    if (i > 0) {
      const prev = sorted[i - 1];
      if (sorted[i].startTime < prev.startTime + 0.14) {
        sorted[i].startTime = Number((prev.startTime + 0.14).toFixed(2));
        sorted[i].endTime = Number(Math.max(sorted[i].startTime + 0.15, sorted[i].endTime).toFixed(2));
      }
      if (prev.endTime > sorted[i].startTime) {
        prev.endTime = Number(
          Math.max(prev.startTime + 0.12, sorted[i].startTime - 0.02).toFixed(2)
        );
      }
    }
    if (!preserveIndex) {
      sorted[i].index = i + 1;
    }
  }
  return sorted;
}

export function parseSRT(content: string): SubtitleCue[] {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    let timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
    const startTime = parseTimestampToSeconds(startRaw);
    const endTime = Math.max(startTime + 0.15, parseTimestampToSeconds(endRaw));
    const text = lines.slice(timeLineIdx + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (!text) continue;

    cues.push({
      id: `cue-${cues.length + 1}`,
      index: cues.length + 1,
      startTime,
      endTime,
      originalText: text,
      translatedText: '',
    });
  }
  return normalizeCueTimeline(splitLongCues(normalizeCueTimeline(cues), 6));
}

export function parseVTT(content: string): SubtitleCue[] {
  const cleaned = content
    .replace(/^\uFEFF/, '')
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .replace(/NOTE[^\n]*(?:\n(?!\n)[^\n]*)*\n+/g, '');
  return parseSRT(cleaned);
}

/**
 * Parses YouTube `json3` timedtext JSON into word-accurate, non-overlapping subtitle cues.
 * When ASR word offsets (`tOffsetMs`) are present, uses exact spoken-word onsets rather
 * than bloated rolling caption window durations.
 */
export function parseYouTubeJson3(json3: { events?: Array<any> }): SubtitleCue[] {
  const events = json3?.events;
  if (!Array.isArray(events)) return [];

  const hasWordOffsets = events.some(
    (ev) =>
      ev &&
      typeof ev.tStartMs === 'number' &&
      Array.isArray(ev.segs) &&
      ev.segs.some((s: any) => typeof s?.tOffsetMs === 'number')
  );

  if (hasWordOffsets) {
    interface WordToken {
      start: number;
      evMaxEnd: number;
      text: string;
    }
    const tokens: WordToken[] = [];
    for (const ev of events) {
      if (!ev || typeof ev.tStartMs !== 'number' || !Array.isArray(ev.segs)) continue;
      const evStart = ev.tStartMs / 1000;
      const evMaxEnd =
        evStart + (typeof ev.dDurationMs === 'number' && ev.dDurationMs > 0 ? ev.dDurationMs / 1000 : 3.5);
      for (const seg of ev.segs) {
        const rawPiece = typeof seg?.utf8 === 'string' ? seg.utf8.replace(/\s+/g, ' ').trim() : '';
        if (!rawPiece || isNonSpeechCueText(rawPiece)) continue;
        const offsetSec = typeof seg.tOffsetMs === 'number' ? seg.tOffsetMs / 1000 : 0;
        const start = Math.max(0, Number((evStart + offsetSec).toFixed(3)));
        const subWords = rawPiece.split(/\s+/).filter(Boolean);
        const stepSpan = subWords.length > 1 ? 0.16 : 0;
        for (let wIdx = 0; wIdx < subWords.length; wIdx++) {
          const wText = subWords[wIdx];
          const wStart = Number((start + wIdx * stepSpan).toFixed(3));
          const prev = tokens[tokens.length - 1];
          if (prev && Math.abs(prev.start - wStart) < 0.04 && prev.text === wText) {
            continue;
          }
          tokens.push({ start: wStart, evMaxEnd, text: wText });
        }
      }
    }

    tokens.sort((a, b) => a.start - b.start);
    if (tokens.length === 0) return [];

    const timedWords = tokens.map((tok, i) => {
      const next = tokens[i + 1];
      const onsetDelta = next ? next.start - tok.start : 0.65;
      // Preserve true silence gaps: only stretch word end to next word when spoken fluently (<= 0.5s apart)
      const end =
        next && onsetDelta <= 0.5
          ? Math.max(tok.start + 0.1, next.start)
          : Math.min(tok.evMaxEnd, tok.start + 0.45);
      return { start: tok.start, end, onsetDelta, text: tok.text };
    });

    const grouped: SubtitleCue[] = [];
    let currentGroup: typeof timedWords = [];

    const flushGroup = () => {
      if (currentGroup.length === 0) return;
      const startTime = Number(currentGroup[0].start.toFixed(2));
      const rawEnd = currentGroup[currentGroup.length - 1].end;
      const endTime = Number(Math.max(startTime + 0.25, rawEnd).toFixed(2));
      const originalText = currentGroup.map((w) => w.text).join(' ').replace(/\s+/g, ' ').trim();
      const prev = grouped[grouped.length - 1];
      if (prev && prev.endTime > startTime) {
        prev.endTime = Number(Math.max(prev.startTime + 0.2, startTime - 0.02).toFixed(2));
      }
      if (!isNonSpeechCueText(originalText)) {
        grouped.push({
          id: `cue-${grouped.length + 1}`,
          index: grouped.length + 1,
          startTime,
          endTime,
          originalText,
          translatedText: '',
        });
      }
      currentGroup = [];
    };

    for (let i = 0; i < timedWords.length; i++) {
      const w = timedWords[i];
      if (currentGroup.length > 0) {
        const prevWord = currentGroup[currentGroup.length - 1];
        const trueSilenceGap = w.start - prevWord.end;
        const onsetGap = w.start - prevWord.start;
        const candidateText = [...currentGroup, w].map((x) => x.text).join(' ');
        const wordCount = candidateText.split(/\s+/).length;
        const endsSentence = /[.!?؟،]$/.test(prevWord.text);
        if (
          endsSentence ||
          trueSilenceGap > 0.35 ||
          onsetGap > 0.72 ||
          wordCount > 6 ||
          candidateText.length > 44 ||
          w.end - currentGroup[0].start > 3.2
        ) {
          flushGroup();
        }
      }
      currentGroup.push(w);
    }
    flushGroup();

    // Exact per-word boundaries already guarantee <= 6 words per cue without losing word timestamps
    return normalizeCueTimeline(grouped);
  }

  const rawSegments: Array<{ start: number; end: number; text: string }> = [];

  for (const ev of events) {
    if (!ev || typeof ev.tStartMs !== 'number' || !Array.isArray(ev.segs)) continue;
    const text = ev.segs
      .map((s: any) => (typeof s?.utf8 === 'string' ? s.utf8 : ''))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();

    if (!text || text === '\n' || isNonSpeechCueText(text)) continue;

    const start = ev.tStartMs / 1000;
    const duration = typeof ev.dDurationMs === 'number' && ev.dDurationMs > 0 ? ev.dDurationMs / 1000 : 2.5;
    rawSegments.push({ start, end: start + duration, text });
  }

  const merged: SubtitleCue[] = [];
  for (const seg of rawSegments) {
    const prev = merged[merged.length - 1];
    const prevWords = prev ? prev.originalText.trim().split(/\s+/).length : 0;
    const combinedWords = prev
      ? `${prev.originalText} ${seg.text}`.trim().split(/\s+/).length
      : 0;
    const gap = prev ? seg.start - prev.endTime : 999;
    const canMerge =
      prev &&
      gap >= -0.05 &&
      gap < 0.25 &&
      prevWords < 4 &&
      prev.endTime - prev.startTime < 2.2 &&
      combinedWords <= 6 &&
      prev.originalText.length + seg.text.length + 1 <= 44 &&
      !/[.!?؟،:;]$/.test(prev.originalText) &&
      !/^[-–—]/.test(seg.text);

    if (canMerge) {
      prev.originalText = `${prev.originalText} ${seg.text}`.replace(/\s+/g, ' ').trim();
      prev.endTime = Math.max(prev.endTime, seg.end);
    } else {
      merged.push({
        id: `cue-${merged.length + 1}`,
        index: merged.length + 1,
        startTime: seg.start,
        endTime: Math.max(seg.start + 0.4, seg.end),
        originalText: seg.text,
        translatedText: '',
      });
    }
  }

  for (let i = 0; i < merged.length - 1; i++) {
    if (merged[i].endTime > merged[i + 1].startTime) {
      merged[i].endTime = Math.max(merged[i].startTime + 0.25, merged[i + 1].startTime - 0.02);
    }
  }

  return normalizeCueTimeline(splitLongCues(normalizeCueTimeline(merged), 6));
}

export function parseYouTubeXml(xml: string): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  const regex = /<text\s+[^>]*start="([^"]+)"(?:\s+dur="([^"]+)")?[^>]*>([\s\S]*?)<\/text>/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const startTime = Number(match[1]) || 0;
    const dur = Number(match[2]) || 2.5;
    const text = decodeHtmlEntities(match[3].replace(/<[^>]+>/g, ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    cues.push({
      id: `cue-${cues.length + 1}`,
      index: cues.length + 1,
      startTime,
      endTime: startTime + Math.max(0.25, dur),
      originalText: text,
      translatedText: '',
    });
  }
  return normalizeCueTimeline(splitLongCues(normalizeCueTimeline(cues), 6));
}

/**
 * Splits arbitrarily long subtitle lists (e.g. 5,000+ cues from a 4-hour video)
 * into context-aware chunks so pronoun/terminology continuity is maintained across chunks.
 */
export function buildChunks(
  cues: SubtitleCue[],
  chunkSize = 35,
  overlap = 2
): SubtitleChunk[] {
  if (cues.length === 0) return [];
  const safeSize = Math.max(1, chunkSize);
  const chunks: SubtitleChunk[] = [];

  for (let i = 0; i < cues.length; i += safeSize) {
    const slice = cues.slice(i, i + safeSize);
    const contextBefore = cues
      .slice(Math.max(0, i - overlap), i)
      .map((c) => c.originalText);
    const contextAfter = cues
      .slice(i + safeSize, Math.min(cues.length, i + safeSize + overlap))
      .map((c) => c.originalText);

    chunks.push({
      chunkIndex: chunks.length,
      cues: slice,
      contextBefore,
      contextAfter,
    });
  }

  return chunks;
}

/**
 * Normalizes AI-transcribed segment timestamps so segments starting at `offsetSec`
 * (up to 2+ hours / 7200s+) stay monotonic, non-overlapping, and aligned to real audio onset.
 */
export function adjustSegmentTimestamps(
  rawCues: Array<{
    startTime: number | string;
    endTime: number | string;
    text: string;
    translatedText?: string;
  }>,
  offsetSec: number,
  maxEndSec?: number,
  idPrefix = 'seg',
  options?: { forceOffsetShift?: boolean }
): SubtitleCue[] {
  const valid = rawCues
    .filter((c) => typeof c?.text === 'string' && !isNonSpeechCueText(c.text))
    .map((c) => ({
      start:
        typeof c.startTime === 'string'
          ? parseTimestampToSeconds(c.startTime)
          : Math.max(0, Number.isFinite(Number(c.startTime)) ? Number(c.startTime) : 0),
      end:
        typeof c.endTime === 'string'
          ? parseTimestampToSeconds(c.endTime)
          : Math.max(0, Number.isFinite(Number(c.endTime)) ? Number(c.endTime) : 0),
      text: c.text.replace(/\s+/g, ' ').trim(),
      translatedText: typeof c.translatedText === 'string' ? c.translatedText.trim() : '',
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  if (valid.length === 0) return [];

  const clipDur =
    typeof maxEndSec === 'number' && maxEndSec > offsetSec
      ? maxEndSec - offsetSec
      : 600;
  const minRawStart = Math.min(...valid.map((c) => c.start));
  const maxRawEnd = Math.max(...valid.map((c) => c.end));

  const looksAlreadyGlobal =
    offsetSec > 5 &&
    minRawStart >= offsetSec - 5 &&
    maxRawEnd > clipDur + 5 &&
    (typeof maxEndSec !== 'number' || maxRawEnd <= maxEndSec + 15);

  const needsOffsetShift =
    (Boolean(options?.forceOffsetShift) && !looksAlreadyGlobal) ||
    (offsetSec > 5 &&
      (maxRawEnd < offsetSec - 5 ||
        (clipDur < offsetSec - 5 && maxRawEnd <= clipDur + 8) ||
        (minRawStart < offsetSec * 0.75 && maxRawEnd <= clipDur + 15)));

  const result: SubtitleCue[] = [];
  for (let i = 0; i < valid.length; i++) {
    const raw = valid[i];
    let start = raw.start;
    let end = raw.end > raw.start ? raw.end : raw.start + 1.8;

    if (needsOffsetShift) {
      start += offsetSec;
      end += offsetSec;
    }

    if (typeof maxEndSec === 'number' && maxEndSec > offsetSec) {
      if (start > maxEndSec + 4) continue;
      end = Math.min(end, maxEndSec + 0.5);
    }

    const prev = result[result.length - 1];
    if (prev) {
      if (prev.originalText.toLowerCase() === raw.text.toLowerCase() && Math.abs(start - prev.endTime) < 2) {
        continue;
      }
      // Keep incoming startTime faithful to spoken audio; trim previous cue end if overlapping
      if (start < prev.startTime) {
        start = prev.endTime;
        end = Math.max(start + 0.35, end);
      } else if (prev.endTime > start) {
        prev.endTime = Number(Math.max(prev.startTime + 0.25, start - 0.02).toFixed(2));
      }
    }

    result.push({
      id: `${idPrefix}-${Math.round(offsetSec)}-${result.length + 1}`,
      index: result.length + 1,
      startTime: Number(start.toFixed(2)),
      endTime: Number(Math.max(start + 0.3, end).toFixed(2)),
      originalText: raw.text,
      translatedText: raw.translatedText,
      confidence: raw.translatedText ? 'ai' : undefined,
    });
  }

  const normalized = normalizeCueTimeline(result);
  if (normalized.some((c) => Boolean(c.translatedText))) {
    return normalized;
  }
  return normalizeCueTimeline(splitLongCues(normalized, 6));
}

function normalizedPhraseKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,!?؟،:;'"()[\]\-–—]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Order-independently merges segment cues (safe even when parallel windows complete out of order),
 * deduplicates boundary overlaps (ignoring punctuation diffs), preserves translated text,
 * clamps adjacent overlaps, and re-indexes sequentially.
 */
export function mergeSegmentCues(
  existing: SubtitleCue[],
  incoming: SubtitleCue[]
): SubtitleCue[] {
  if (incoming.length === 0) return existing;
  if (existing.length === 0) return normalizeCueTimeline(incoming);

  const combined = [...existing, ...incoming]
    .map((c) => ({ ...c }))
    .sort((a, b) => a.startTime - b.startTime || a.endTime - b.endTime);

  const deduped: SubtitleCue[] = [];
  for (const cue of combined) {
    const prev = deduped[deduped.length - 1];
    if (prev) {
      const sameText =
        normalizedPhraseKey(cue.originalText) === normalizedPhraseKey(prev.originalText);
      if (sameText && Math.abs(cue.startTime - prev.endTime) < 4) {
        if (!prev.translatedText && cue.translatedText) {
          prev.translatedText = cue.translatedText;
          prev.confidence = cue.confidence;
        }
        continue;
      }
      if (cue.startTime < prev.startTime + 0.14 && sameText) {
        if (!prev.translatedText && cue.translatedText) {
          prev.translatedText = cue.translatedText;
          prev.confidence = cue.confidence;
        }
        continue;
      }
    }
    deduped.push(cue);
  }

  return normalizeCueTimeline(deduped);
}

export function shiftCueTimestamps(cues: SubtitleCue[], offsetSeconds: number): SubtitleCue[] {
  if (!offsetSeconds) return cues;
  return cues.map((c) => {
    const startTime = Number(Math.max(0, c.startTime + offsetSeconds).toFixed(2));
    const endTime = Number(Math.max(startTime + 0.25, c.endTime + offsetSeconds).toFixed(2));
    return {
      ...c,
      startTime,
      endTime,
    };
  });
}

/**
 * Aligns AI-generated subtitle cues against actual acoustic voice-activity intervals
 * detected from the raw PCM audio waveform so cues never appear in silence before speech
 * or linger long after speech stops.
 */
export function snapCuesToSpeechEnvelope(
  cues: SubtitleCue[],
  voicedIntervals: Array<{ start: number; end: number }>,
  offsetSeconds = 0
): SubtitleCue[] {
  if (cues.length === 0 || voicedIntervals.length === 0) return cues;

  const isInsideVoiced = (t: number) =>
    voicedIntervals.some((v) => t >= v.start - 0.05 && t <= v.end + 0.05);

  const aligned: SubtitleCue[] = cues.map((cue, idx) => {
    let ls = Math.max(0, cue.startTime - offsetSeconds);
    let le = Math.max(ls + 0.25, cue.endTime - offsetSeconds);
    const origDur = le - ls;

    // 1. Align cue start to real vocal onset
    if (!isInsideVoiced(ls)) {
      // Cue starts inside silence: snap forward if voice starts shortly after, or back if slightly past end
      const upcoming = voicedIntervals.find(
        (v) => v.start >= ls && v.start - ls <= 2.2
      );
      if (upcoming) {
        const nextCueLocalStart =
          idx < cues.length - 1 ? cues[idx + 1].startTime - offsetSeconds : Infinity;
        if (upcoming.start < nextCueLocalStart - 0.15) {
          ls = Math.max(0, upcoming.start - 0.04);
          le = Math.max(ls + Math.min(origDur, 1.8), le);
        }
      }
    } else {
      // Cue starts inside a voiced block: if very close to block start and no earlier cue sits there, lock to block onset
      const block = voicedIntervals.find((v) => ls >= v.start - 0.05 && ls <= v.end + 0.05);
      const prevCueLocalEnd = idx > 0 ? cues[idx - 1].endTime - offsetSeconds : -1;
      if (block && ls - block.start > 0.05 && ls - block.start <= 0.4 && prevCueLocalEnd < block.start) {
        ls = Math.max(0, block.start - 0.04);
      }
    }

    // 2. Trim trailing silence overhang if cue lingers well past speech offset
    const overlapping = voicedIntervals.filter((v) => v.end >= ls && v.start <= le + 0.18);
    if (overlapping.length > 0) {
      const lastVoiced = overlapping[overlapping.length - 1];
      const nextVoiced = voicedIntervals.find((v) => v.start > lastVoiced.end);
      const gapAfterVoice = nextVoiced ? nextVoiced.start - lastVoiced.end : 999;
      if (le - lastVoiced.end > 0.28 && gapAfterVoice > 0.25) {
        le = Math.max(ls + 0.28, lastVoiced.end + 0.12);
      }
    }

    return {
      ...cue,
      startTime: Number((offsetSeconds + ls).toFixed(2)),
      endTime: Number((offsetSeconds + Math.max(ls + 0.25, le)).toFixed(2)),
    };
  });

  // 3. Enforce strict monotonic non-overlapping order
  for (let i = 0; i < aligned.length - 1; i++) {
    if (aligned[i].endTime > aligned[i + 1].startTime) {
      aligned[i] = {
        ...aligned[i],
        endTime: Number(
          Math.max(aligned[i].startTime + 0.2, aligned[i + 1].startTime - 0.02).toFixed(2)
        ),
      };
    }
  }

  return aligned;
}

export function findActiveCue(cues: SubtitleCue[], currentTime: number): SubtitleCue | null {
  if (cues.length === 0) return null;
  let lo = 0;
  let hi = cues.length - 1;
  let candidate = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].startTime <= currentTime) {
      candidate = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (candidate !== -1 && currentTime <= cues[candidate].endTime) {
    return cues[candidate];
  }
  return null;
}

export interface PendingSeekState {
  targetTime: number;
  expiresAt: number;
}

export interface ReconcilePlayerTimeInput {
  rawTime: number;
  playerState: number | undefined;
  prevTrackedTime: number;
  lastYtTime: number;
  lastWallMs: number;
  nowMs: number;
  playbackRate?: number;
  pendingSeek: PendingSeekState | null;
}

export interface ReconcilePlayerTimeResult {
  nextTime: number;
  nextYtTime: number;
  nextWallMs: number;
  clearPendingSeek: boolean;
  ignoreUpdate: boolean;
}

/**
 * Reconciles raw player timestamps (YouTube IFrame API / HTML5 video) with smooth
 * playback tracking so async ±10s seeks, buffering states (state=3/-1), and transient
 * zero reads never snap subtitles backwards or reset to 00:00.
 */
export function reconcilePlayerTime({
  rawTime,
  playerState,
  prevTrackedTime,
  lastYtTime,
  lastWallMs,
  nowMs,
  playbackRate = 1,
  pendingSeek,
}: ReconcilePlayerTimeInput): ReconcilePlayerTimeResult {
  const safeRaw = Number.isFinite(rawTime) ? Math.max(0, rawTime) : 0;
  const rate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1;
  const isBufferingOrUnstarted = playerState === -1 || playerState === 3;

  // Reject transient 0.00s reads reported by YouTube IFrame while buffering after a seek
  if (isBufferingOrUnstarted && safeRaw <= 0.05 && prevTrackedTime > 1.0 && (!pendingSeek || pendingSeek.targetTime > 1.0)) {
    return {
      nextTime: prevTrackedTime,
      nextYtTime: lastYtTime,
      nextWallMs: lastWallMs,
      clearPendingSeek: Boolean(pendingSeek && nowMs >= pendingSeek.expiresAt),
      ignoreUpdate: true,
    };
  }

  // Honor active programmatic seek until player catches up (or expires)
  if (pendingSeek && nowMs < pendingSeek.expiresAt) {
    const arrivedAtTarget = Math.abs(safeRaw - pendingSeek.targetTime) <= 0.9;
    if (arrivedAtTarget) {
      return {
        nextTime: Number(safeRaw.toFixed(2)),
        nextYtTime: safeRaw,
        nextWallMs: nowMs,
        clearPendingSeek: true,
        ignoreUpdate: false,
      };
    }
    return {
      nextTime: prevTrackedTime,
      nextYtTime: lastYtTime,
      nextWallMs: lastWallMs,
      clearPendingSeek: false,
      ignoreUpdate: true,
    };
  }

  const clearPendingSeek = Boolean(pendingSeek);

  if (playerState === 1) {
    if (Math.abs(safeRaw - lastYtTime) >= 0.005) {
      return {
        nextTime: Number(safeRaw.toFixed(2)),
        nextYtTime: safeRaw,
        nextWallMs: nowMs,
        clearPendingSeek,
        ignoreUpdate: false,
      };
    }
    const elapsed = Math.max(0, Math.min(0.25, (nowMs - lastWallMs) / 1000)) * rate;
    return {
      nextTime: Number((lastYtTime + elapsed).toFixed(2)),
      nextYtTime: lastYtTime,
      nextWallMs: lastWallMs,
      clearPendingSeek,
      ignoreUpdate: false,
    };
  }

  // Buffering / Paused / Cued / Ended: snap cleanly when player actually reflects a new position
  if (isBufferingOrUnstarted && Math.abs(safeRaw - prevTrackedTime) < 0.1) {
    return {
      nextTime: prevTrackedTime,
      nextYtTime: lastYtTime,
      nextWallMs: lastWallMs,
      clearPendingSeek,
      ignoreUpdate: true,
    };
  }

  return {
    nextTime: Number(safeRaw.toFixed(2)),
    nextYtTime: safeRaw,
    nextWallMs: nowMs,
    clearPendingSeek,
    ignoreUpdate: false,
  };
}

function getCueOutputText(cue: SubtitleCue, bilingual: boolean): string {
  const translated = cue.translatedText.trim();
  const original = cue.originalText.trim();
  if (bilingual && translated && original) {
    return `${translated}\n${original}`;
  }
  return translated || original;
}

export function exportSRT(cues: SubtitleCue[], options?: { bilingual?: boolean }): string {
  const bilingual = Boolean(options?.bilingual);
  return cues
    .map((cue, idx) => {
      const start = formatTimestampSRT(cue.startTime);
      const end = formatTimestampSRT(cue.endTime);
      const text = getCueOutputText(cue, bilingual);
      return `${idx + 1}\n${start} --> ${end}\n${text}`;
    })
    .join('\n\n')
    .concat('\n');
}

export function exportVTT(
  cues: SubtitleCue[],
  style: SubtitleStyle,
  options?: { bilingual?: boolean }
): string {
  const bilingual = Boolean(options?.bilingual);
  const linePercent =
    style.position === 'top'
      ? Math.max(4, style.verticalMargin)
      : style.position === 'middle'
      ? 50
      : Math.min(95, 100 - style.verticalMargin);

  const alignSetting = `line:${linePercent}% align:center`;

  const body = cues
    .map((cue, idx) => {
      const start = formatTimestampVTT(cue.startTime);
      const end = formatTimestampVTT(cue.endTime);
      const text = getCueOutputText(cue, bilingual);
      return `${idx + 1}\n${start} --> ${end} ${alignSetting}\n${text}`;
    })
    .join('\n\n');

  return `WEBVTT\n\nSTYLE\n::cue {\n  font-family: "${style.fontFamily}", sans-serif;\n  font-size: ${style.fontSize}px;\n  color: ${style.textColor};\n}\n\n${body}\n`;
}

function hexToAssBgr(hex: string, alpha01 = 1): string {
  const clean = hex.replace('#', '').padEnd(6, '0').slice(0, 6);
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  // ASS alpha: 00 is opaque, FF is transparent
  const a = Math.round((1 - Math.max(0, Math.min(1, alpha01))) * 255)
    .toString(16)
    .toUpperCase()
    .padStart(2, '0');
  return `&H${a}${b}${g}${r}`.toUpperCase();
}

export function mapToBurnableFontFamily(fontFamily: string): string {
  const clean = fontFamily.trim();
  if (clean === 'Amiri') return 'Noto Naskh Arabic';
  if (clean === 'Noto Kufi Arabic') return 'Noto Kufi Arabic';
  if (clean === 'Noto Sans Arabic') return 'Noto Sans Arabic';
  if (clean === 'JetBrains Mono') return 'JetBrains Mono';
  return 'Noto Sans Arabic';
}

export function exportASS(
  cues: SubtitleCue[],
  style: SubtitleStyle,
  options?: { bilingual?: boolean; title?: string; forVideoBurn?: boolean }
): string {
  const bilingual = Boolean(options?.bilingual);
  const title = (options?.title || 'KurdSub Studio Subtitles').replace(/[\r\n]/g, ' ');
  const resolvedFont = options?.forVideoBurn
    ? mapToBurnableFontFamily(style.fontFamily)
    : style.fontFamily;
  // ASS Alignment: 2 = bottom-center, 5 = middle-center, 8 = top-center
  const alignment = style.position === 'top' ? 8 : style.position === 'middle' ? 5 : 2;
  const marginV = Math.round((style.verticalMargin / 100) * 1080);
  const primaryColor = hexToAssBgr(style.textColor, 1);
  const backColor = hexToAssBgr(style.bgColor, style.bgStyle === 'none' ? 0 : style.bgOpacity);
  const borderStyle = style.bgStyle === 'pill' || style.bgStyle === 'bar' ? 3 : 1;
  // In ASS BorderStyle=3 (Opaque Box), OutlineColour paints the box background in libass
  const outlineColor = borderStyle === 3 ? backColor : '&H00000000';
  const boldFlag = style.fontWeight === '700' || style.fontWeight === '600' ? -1 : 0;

  const header = `[Script Info]
Title: ${title}
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${resolvedFont},${Math.round(style.fontSize * 2)},${primaryColor},&H000000FF,${outlineColor},${backColor},${boldFlag},0,0,0,100,100,0,0,${borderStyle},2,1,${alignment},60,60,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;

  const events = cues.map((cue) => {
    const start = formatTimestampASS(cue.startTime);
    const end = formatTimestampASS(cue.endTime);
    const text = getCueOutputText(cue, bilingual).replace(/\n/g, '\\N');
    return `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`;
  });

  return `${header}\n${events.join('\n')}\n`;
}

export function exportTXT(cues: SubtitleCue[], options?: { bilingual?: boolean }): string {
  const bilingual = Boolean(options?.bilingual);
  return cues
    .map((cue) => `[${formatDisplayTime(cue.startTime)}] ${getCueOutputText(cue, bilingual).replace(/\n/g, ' / ')}`)
    .join('\n');
}

/**
 * Generates safe <=5-minute YouTube AI transcription windows up to 120 minutes (2 hours)
 * matching the video's true duration, with an initial 1.5m fast-start burst.
 */
export function buildYoutubeTranscribeWindows(
  startFromMin: number,
  targetEndMin: number,
  windowMin = 5
): Array<{ startMin: number; endMin: number }> {
  const cappedEnd = Math.min(120, Math.max(0, Number(targetEndMin.toFixed(2))));
  const safeStart = Math.max(0, Number(startFromMin.toFixed(2)));
  if (safeStart >= cappedEnd - 0.001) return [];

  const windows: Array<{ startMin: number; endMin: number }> = [];
  let cursor = safeStart;
  if (cursor === 0 && cappedEnd > 2) {
    windows.push({ startMin: 0, endMin: 1.5 });
    cursor = 1.5;
  }

  for (let m = cursor; m < cappedEnd - 0.001; m += windowMin) {
    windows.push({
      startMin: Number(m.toFixed(2)),
      endMin: Math.min(cappedEnd, Number((m + windowMin).toFixed(2))),
    });
  }
  return windows;
}

/**
 * Selects the best caption track representing the video's own spoken language
 * (preferring a manual proofread track in the native spoken language, or the native ASR track)
 * so videos that already have captions are translated directly without re-transcribing speech.
 */
export function selectBestSourceCaptionTrack<
  T extends { languageCode: string; kind: 'manual' | 'asr' }
>(tracks: T[], preferredAudioLang?: string): T | null {
  if (!Array.isArray(tracks) || tracks.length === 0) return null;
  if (tracks.length === 1) return tracks[0];

  const norm = (code: string) => code.trim().toLowerCase().split(/[-_]/)[0];

  if (preferredAudioLang && preferredAudioLang !== 'auto') {
    const audioBase = norm(preferredAudioLang);
    const manualNative = tracks.find(
      (t) => t.kind === 'manual' && norm(t.languageCode) === audioBase
    );
    if (manualNative) return manualNative;
    const asrNative = tracks.find(
      (t) => t.kind === 'asr' && norm(t.languageCode) === audioBase
    );
    if (asrNative) return asrNative;
  }

  // YouTube auto-captions (asr) always reflect the video's true spoken language
  const asrTrack = tracks.find((t) => t.kind === 'asr');
  if (asrTrack) {
    const asrBase = norm(asrTrack.languageCode);
    const matchingManual = tracks.find(
      (t) => t.kind === 'manual' && norm(t.languageCode) === asrBase
    );
    return matchingManual || asrTrack;
  }

  return (
    tracks.find((t) => t.kind === 'manual' && norm(t.languageCode) === 'en') ||
    tracks.find((t) => t.kind === 'manual') ||
    tracks[0]
  );
}


