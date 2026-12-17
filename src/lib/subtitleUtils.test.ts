import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustSegmentTimestamps,
  buildChunks,
  exportASS,
  exportSRT,
  exportVTT,
  extractJsonAfterMarker,
  extractYouTubeVideoId,
  findActiveCue,
  formatCueTimestamp,
  isNonSpeechCueText,
  mapToBurnableFontFamily,
  mergeSegmentCues,
  normalizeKurdishSoraniText,
  parseIsoDurationSeconds,
  parseSRT,
  parseTimestampToSeconds,
  parseVTT,
  parseYouTubeJson3,
  parseYouTubeXml,
  reconcilePlayerTime,
  selectBestSourceCaptionTrack,
  shiftCueTimestamps,
  snapCuesToSpeechEnvelope,
  splitBalancedWords,
  splitLongCues,
  splitLongTranslatedCue,
} from './subtitleUtils';
import { normalizeLanguageCode } from './languages';
import { detectSpeechIntervals, encodeWavMono16 } from './audioChunker';
import { DEFAULT_SUBTITLE_STYLE, type SubtitleCue } from './types';

test('extractYouTubeVideoId handles all standard and share-wrapped URL formats', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=UF8uR6Z6KLc'), 'UF8uR6Z6KLc');
  assert.equal(extractYouTubeVideoId('https://youtu.be/UF8uR6Z6KLc?t=42'), 'UF8uR6Z6KLc');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/live/abcdefghijk'), 'abcdefghijk');
  assert.equal(extractYouTubeVideoId('https://m.youtube.com/watch?v=UF8uR6Z6KLc&feature=share'), 'UF8uR6Z6KLc');
  assert.equal(extractYouTubeVideoId('Check out this video: https://youtu.be/UF8uR6Z6KLc?si=xyz123'), 'UF8uR6Z6KLc');
  assert.equal(extractYouTubeVideoId('UF8uR6Z6KLc'), 'UF8uR6Z6KLc');
  assert.equal(extractYouTubeVideoId('not-a-valid-url'), null);
});

test('normalizeKurdishSoraniText converts Arabic kaf/yeh to Kurdish unicode', () => {
  assert.equal(normalizeKurdishSoraniText('كوردستاني جوان'), 'کوردستانی جوان');
  assert.equal(normalizeKurdishSoraniText('ىادگارى'), 'یادگاری');
});

test('parseSRT and parseVTT extract timed cues accurately', () => {
  const srt = `1
00:00:01,000 --> 00:00:04,500
Hello world

2
00:00:05,000 --> 00:00:08,200
Welcome to Kurdistan`;

  const cues = parseSRT(srt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startTime, 1);
  assert.equal(cues[0].endTime, 4.5);
  assert.equal(cues[0].originalText, 'Hello world');
  assert.equal(cues[1].originalText, 'Welcome to Kurdistan');

  const vtt = `WEBVTT\n\n00:01.000 --> 00:03.500\nSilav cîhan`;
  const vttCues = parseVTT(vtt);
  assert.equal(vttCues.length, 1);
  assert.equal(vttCues[0].startTime, 1);
  assert.equal(vttCues[0].originalText, 'Silav cîhan');
});

test('parseYouTubeJson3 merges micro-segments without overlapping', () => {
  const cues = parseYouTubeJson3({
    events: [
      { tStartMs: 1000, dDurationMs: 1200, segs: [{ utf8: 'Hello' }] },
      { tStartMs: 2200, dDurationMs: 1500, segs: [{ utf8: 'everyone.' }] },
      { tStartMs: 5000, dDurationMs: 2000, segs: [{ utf8: 'Next sentence.' }] },
    ],
  });
  assert.equal(cues.length, 2);
  assert.equal(cues[0].originalText, 'Hello everyone.');
  assert.ok(cues[0].endTime <= cues[1].startTime);
});

test('parseYouTubeXml decodes entities and computes endTime', () => {
  const xml = `<transcript><text start="2.5" dur="3.0">AI &amp; Kurdish &#39;NLP&#39;</text></transcript>`;
  const cues = parseYouTubeXml(xml);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].originalText, "AI & Kurdish 'NLP'");
  assert.equal(cues[0].endTime, 5.5);
});

test('buildChunks splits ultra-long 5000-cue video with context overlap', () => {
  const cues: SubtitleCue[] = Array.from({ length: 5000 }, (_, i) => ({
    id: `cue-${i + 1}`,
    index: i + 1,
    startTime: i * 3,
    endTime: i * 3 + 2.5,
    originalText: `Line ${i + 1}`,
    translatedText: '',
  }));

  const chunks = buildChunks(cues, 40, 2);
  assert.equal(chunks.length, 125);
  assert.equal(chunks[0].contextBefore.length, 0);
  assert.equal(chunks[0].contextAfter.length, 2);
  assert.equal(chunks[1].contextBefore.length, 2);
  assert.equal(chunks[1].contextBefore[1], 'Line 40');
  assert.equal(chunks[124].cues.length, 40);
});

test('findActiveCue locates cue via binary search', () => {
  const cues = parseSRT(`1
00:00:01,000 --> 00:00:03,000
First

2
00:00:05,000 --> 00:00:08,000
Second`);
  assert.equal(findActiveCue(cues, 2)?.originalText, 'First');
  assert.equal(findActiveCue(cues, 4), null);
  assert.equal(findActiveCue(cues, 6.5)?.originalText, 'Second');
});

test('exportSRT, exportVTT, and exportASS embed custom styling and positioning', () => {
  const cues: SubtitleCue[] = [
    {
      id: 'cue-1',
      index: 1,
      startTime: 1.5,
      endTime: 4.25,
      originalText: 'Welcome to the future',
      translatedText: 'بەخێربێن بۆ داهاتوو',
    },
  ];

  const srt = exportSRT(cues, { bilingual: true });
  assert.ok(srt.includes('00:00:01,500 --> 00:00:04,250'));
  assert.ok(srt.includes('بەخێربێن بۆ داهاتوو\nWelcome to the future'));

  const customStyle = {
    ...DEFAULT_SUBTITLE_STYLE,
    fontFamily: 'Noto Sans Arabic',
    fontSize: 32,
    position: 'top' as const,
  };

  const vtt = exportVTT(cues, customStyle);
  assert.ok(vtt.startsWith('WEBVTT'));
  assert.ok(vtt.includes('line:6% align:center'));

  const ass = exportASS(cues, customStyle);
  assert.ok(ass.includes('Style: Default,Noto Sans Arabic,64,'));
  assert.ok(ass.includes(',8,60,60,')); // alignment 8 = top-center
});

test('adjustSegmentTimestamps aligns relative and absolute timestamps up to 2 hours (7200s)', () => {
  // Model emits relative timestamps (0..12s) for a segment starting at 1h55m (6900s)
  const relCues = adjustSegmentTimestamps(
    [
      { startTime: 2.5, endTime: 6.0, text: 'Near the two-hour mark.' },
      { startTime: 6.2, endTime: 11.0, text: 'Final conclusion.' },
    ],
    6900,
    7200,
    'yt-ai'
  );
  assert.equal(relCues.length, 2);
  assert.equal(relCues[0].startTime, 6902.5);
  assert.equal(relCues[1].endTime, 6911);

  // Model already emits absolute timestamps for a segment starting at 1h00m (3600s)
  const absCues = adjustSegmentTimestamps(
    [{ startTime: 3605, endTime: 3610, text: 'Already absolute.' }],
    3600,
    3960,
    'yt-ai'
  );
  assert.equal(absCues[0].startTime, 3605);
  assert.equal(absCues[0].endTime, 3610);
});

test('mergeSegmentCues deduplicates overlapping boundaries and re-indexes sequentially', () => {
  const first = adjustSegmentTimestamps(
    [{ startTime: 356, endTime: 360, text: 'Closing line of segment one.' }],
    0,
    360,
    'seg'
  );
  const second = adjustSegmentTimestamps(
    [
      { startTime: 359, endTime: 361, text: 'Closing line of segment one.' },
      { startTime: 362, endTime: 367, text: 'Opening line of segment two.' },
    ],
    360,
    720,
    'seg'
  );
  const merged = mergeSegmentCues(first, second);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].index, 1);
  assert.equal(merged[1].index, 2);
  assert.equal(merged[1].originalText, 'Opening line of segment two.');
});

test('encodeWavMono16 produces valid 44-byte RIFF PCM WAV header', () => {
  const wav = encodeWavMono16(new Float32Array([0, 0.5, -0.5, 0.25]), 16000);
  assert.equal(wav.length, 44 + 4 * 2);
  const header = String.fromCharCode(wav[0], wav[1], wav[2], wav[3], wav[8], wav[9], wav[10], wav[11]);
  assert.equal(header, 'RIFFWAVE');
});

test('splitBalancedWords, splitLongCues, and splitLongTranslatedCue keep subtitles concise (max 6 words)', () => {
  const parts = splitBalancedWords(
    'This is a very long sentence that definitely needs to be split cleanly into readable subtitle chunks.',
    6
  );
  assert.ok(parts.length >= 3);
  for (const part of parts) {
    const wc = part.split(/\s+/).length;
    assert.ok(wc >= 3 && wc <= 6, `Expected 3-6 words, got ${wc}: "${part}"`);
  }

  const longSrt = `1
00:00:00,000 --> 00:00:08,000
Welcome everyone today we are exploring how modern subtitle translation preserves deep cultural nuance accurately.`;
  const parsed = parseSRT(longSrt);
  assert.ok(parsed.length >= 3);
  assert.equal(parsed[0].startTime, 0);
  assert.equal(parsed[parsed.length - 1].endTime, 8);
  for (const cue of parsed) {
    assert.ok(cue.originalText.split(/\s+/).length <= 6);
  }

  const splitTrans = splitLongTranslatedCue(
    {
      id: 't1',
      index: 1,
      startTime: 10,
      endTime: 16,
      originalText: 'We welcome all viewers today.',
      translatedText:
        'بەخێربێن هەموو بینەرانی خۆشەویست بۆ ئەم بەرنامە تایبەتەی ئەمڕۆمان لە ستۆدیۆدا.',
    },
    6
  );
  assert.ok(splitTrans.length >= 2);
  for (const sub of splitTrans) {
    assert.ok(sub.translatedText.split(/\s+/).length <= 6);
  }
});

test('splitLongCues and splitLongTranslatedCue stay inside original [startTime, endTime] bounds', () => {
  const cues: SubtitleCue[] = [
    {
      id: 'c1',
      index: 1,
      startTime: 5.0,
      endTime: 6.4,
      originalText: 'One two three four five six seven eight nine ten eleven twelve',
      translatedText: '',
    },
    {
      id: 'c2',
      index: 2,
      startTime: 6.5,
      endTime: 8.0,
      originalText: 'Next speaker line starts promptly',
      translatedText: '',
    },
  ];
  const split = splitLongCues(cues, 6);
  assert.ok(split.length >= 3);
  assert.equal(split[0].startTime, 5.0);
  // Must not overflow cue #1's 6.4s end into cue #2's 6.5s onset
  const lastOfFirst = split[split.length - 2];
  const secondSpeaker = split[split.length - 1];
  assert.equal(lastOfFirst.endTime, 6.4);
  assert.equal(secondSpeaker.startTime, 6.5);

  const transSplit = splitLongTranslatedCue(
    {
      id: 't2',
      index: 1,
      startTime: 10.0,
      endTime: 11.2,
      originalText: 'Short original text',
      translatedText: 'ئەمە دەقێکی درێژە کە پێویستە بەبێ دواکەوتن لە ناو کاتی دیاریکراودا بمێنێتەوە',
    },
    6
  );
  assert.equal(transSplit[0].startTime, 10.0);
  assert.equal(transSplit[transSplit.length - 1].endTime, 11.2);
});

test('adjustSegmentTimestamps preserves voice-onset startTime and supports forceOffsetShift', () => {
  // Overlapping previous cue trims previous endTime rather than shifting incoming speech late
  const onsetPreserved = adjustSegmentTimestamps(
    [
      { startTime: 2.0, endTime: 5.2, text: 'First line.' },
      { startTime: 5.0, endTime: 7.5, text: 'Second voice onset.' },
    ],
    0,
    120,
    'onset'
  );
  assert.equal(onsetPreserved[1].startTime, 5.0);
  assert.ok(onsetPreserved[0].endTime <= onsetPreserved[1].startTime);

  // forceOffsetShift always adds offsetSeconds for clipped WAV audio segments
  const wavShifted = adjustSegmentTimestamps(
    [{ startTime: 12.5, endTime: 15.0, text: 'Spoken at 2m 12.5s.' }],
    120,
    240,
    'wav',
    { forceOffsetShift: true }
  );
  assert.equal(wavShifted[0].startTime, 132.5);
  assert.equal(wavShifted[0].endTime, 135.0);
});

test('shiftCueTimestamps nudges all cues cleanly without negative timestamps', () => {
  const base: SubtitleCue[] = [
    { id: 's1', index: 1, startTime: 0.3, endTime: 1.5, originalText: 'A', translatedText: '' },
    { id: 's2', index: 2, startTime: 2.0, endTime: 4.0, originalText: 'B', translatedText: '' },
  ];
  const earlier = shiftCueTimestamps(base, -0.5);
  assert.equal(earlier[0].startTime, 0);
  assert.equal(earlier[0].endTime, 1.0);
  assert.equal(earlier[1].startTime, 1.5);
  assert.equal(earlier[1].endTime, 3.5);

  const later = shiftCueTimestamps(base, 0.5);
  assert.equal(later[0].startTime, 0.8);
  assert.equal(later[1].endTime, 4.5);
});

test('parseYouTubeJson3 uses word-level tOffsetMs onsets instead of bloated rolling windows', () => {
  const cues = parseYouTubeJson3({
    events: [
      {
        tStartMs: 2500,
        dDurationMs: 6000, // YouTube rolling box stays on screen for 6s
        segs: [
          { utf8: 'Welcome' },
          { utf8: ' everyone', tOffsetMs: 420 },
          { utf8: ' to', tOffsetMs: 900 },
          { utf8: ' the', tOffsetMs: 1100 },
          { utf8: ' studio.', tOffsetMs: 1350 },
        ],
      },
      {
        tStartMs: 5200, // Spoken sentence #2 starts at 5.2s
        dDurationMs: 4000,
        segs: [
          { utf8: 'Let', tOffsetMs: 0 },
          { utf8: ' us', tOffsetMs: 250 },
          { utf8: ' begin.', tOffsetMs: 500 },
        ],
      },
    ],
  });
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startTime, 2.5);
  assert.equal(cues[0].originalText, 'Welcome everyone to the studio.');
  // Must end well before 6s+2.5s=8.5s bloated box, near phrase completion ~4.6s
  assert.ok(cues[0].endTime < 5.2, `Expected cue 1 end < 5.2s, got ${cues[0].endTime}`);
  assert.equal(cues[1].startTime, 5.2);
});

test('detectSpeechIntervals and snapCuesToSpeechEnvelope snap cues onto voiced PCM onset', () => {
  // Construct 6s mono 16kHz buffer: 0..2.0s silence, 2.0..4.5s speech tone, 4.5..6.0s silence
  const sampleRate = 16000;
  const totalSamples = sampleRate * 6;
  const samples = new Float32Array(totalSamples);
  for (let i = sampleRate * 2; i < Math.floor(sampleRate * 4.5); i++) {
    samples[i] = 0.4 * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
  }
  const intervals = detectSpeechIntervals(samples, sampleRate);
  assert.equal(intervals.length, 1);
  assert.ok(Math.abs(intervals[0].start - 2.0) <= 0.05);
  assert.ok(Math.abs(intervals[0].end - 4.5) <= 0.05);

  // Simulate AI emitting cue early in silence (0.5s) and lingering late into trailing silence (5.8s)
  const raw: SubtitleCue[] = [
    {
      id: 'v1',
      index: 1,
      startTime: 0.5,
      endTime: 5.8,
      originalText: 'Spoken phrase inside two to four point five.',
      translatedText: '',
    },
  ];
  const snapped = snapCuesToSpeechEnvelope(raw, intervals, 0);
  assert.ok(snapped[0].startTime >= 1.9 && snapped[0].startTime <= 2.05);
  assert.ok(snapped[0].endTime >= 4.5 && snapped[0].endTime <= 4.75);
});

test('overlapping SRT/XML cues stay sorted and non-overlapping after splitting, and 45s YouTube segments never stay unshifted', () => {
  const overlappingSrt = `1
00:00:01,000 --> 00:00:06,000
One two three four five six seven eight nine ten eleven twelve

2
00:00:03,200 --> 00:00:05,500
Second overlapping cue starts at three point two`;

  const parsedSrt = parseSRT(overlappingSrt);
  for (let i = 1; i < parsedSrt.length; i++) {
    assert.ok(
      parsedSrt[i].startTime >= parsedSrt[i - 1].startTime,
      `Expected sorted startTime at ${i}`
    );
    assert.ok(
      parsedSrt[i - 1].endTime <= parsedSrt[i].startTime,
      `Expected non-overlapping endTime at ${i}`
    );
  }
  assert.equal(findActiveCue(parsedSrt, 3.5)?.originalText.includes('Second'), true);

  const disjointAi = adjustSegmentTimestamps(
    [{ startTime: '00:38.50', endTime: '00:42.20', text: 'Late cue in 45s segment.' }],
    60,
    105,
    'yt-ai'
  );
  assert.equal(disjointAi[0].startTime, 98.5);
  assert.equal(disjointAi[0].endTime, 102.2);
});

test('extractJsonAfterMarker and parseIsoDurationSeconds reliably parse 2-hour YouTube HTML metadata', () => {
  assert.equal(parseIsoDurationSeconds('PT2H05M30S'), 7530);
  assert.equal(parseIsoDurationSeconds('PT45M'), 2700);

  const html = `<script>var ytInitialPlayerResponse = {"videoDetails":{"lengthSeconds":"7200","title":"2 Hour Documentary; {nested}"},"captions":{"playerCaptionsTracklistRenderer":{"captionTracks":[{"baseUrl":"https://example.com"}]}}};var extra=1;</script>`;
  const parsed = extractJsonAfterMarker(html, /ytInitialPlayerResponse\s*=\s*/);
  assert.equal(parsed?.videoDetails?.lengthSeconds, '7200');
  assert.equal(parsed?.captions?.playerCaptionsTracklistRenderer?.captionTracks?.length, 1);
});

test('order-independent mergeSegmentCues stitches parallel 10m windows up to 2 hours chronologically', () => {
  const win1 = adjustSegmentTimestamps(
    [{ startTime: '00:10.00', endTime: '00:13.00', text: 'First window start.' }],
    0,
    600,
    'yt-ai',
    { forceOffsetShift: true }
  );
  // Parallel window 3 finishes before window 2
  const win3 = adjustSegmentTimestamps(
    [{ startTime: '09:50.00', endTime: '09:54.00', text: 'Third window line.' }],
    1200,
    1800,
    'yt-ai',
    { forceOffsetShift: true }
  );
  const win2 = adjustSegmentTimestamps(
    [{ startTime: '04:00.00', endTime: '04:03.00', text: 'Second window line.' }],
    600,
    1200,
    'yt-ai',
    { forceOffsetShift: true }
  );
  // Final 2-hour mark window (110..120m)
  const win12 = adjustSegmentTimestamps(
    [{ startTime: '09:55.00', endTime: '09:58.00', text: 'End of 2 hour video.' }],
    6600,
    7200,
    'yt-ai',
    { forceOffsetShift: true }
  );

  let merged = mergeSegmentCues(win1, win3);
  merged = mergeSegmentCues(merged, win2);
  merged = mergeSegmentCues(merged, win12);

  assert.equal(merged.length, 4);
  assert.equal(merged[0].startTime, 10);
  assert.equal(merged[1].startTime, 840);
  assert.equal(merged[2].startTime, 1790);
  assert.equal(merged[3].startTime, 7195);
  assert.equal(merged[3].index, 4);
});

test('buildYoutubeTranscribeWindows scales accurately to video duration up to 120m with <=5m safe chunks', async () => {
  const { buildYoutubeTranscribeWindows } = await import('./subtitleUtils');

  // 2-hour video: starts with 1.5m fast burst, then <=5m chunks up to 120m
  const full2Hr = buildYoutubeTranscribeWindows(0, 120, 5);
  assert.equal(full2Hr[0].startMin, 0);
  assert.equal(full2Hr[0].endMin, 1.5);
  assert.equal(full2Hr[full2Hr.length - 1].endMin, 120);
  for (const w of full2Hr) {
    assert.ok(w.endMin - w.startMin <= 5.01, `Window too large: ${w.startMin}->${w.endMin}`);
  }

  // Resuming from 1.5m after detecting actual 35-minute duration
  const partial35 = buildYoutubeTranscribeWindows(1.5, 35, 5);
  assert.equal(partial35[0].startMin, 1.5);
  assert.equal(partial35[0].endMin, 6.5);
  assert.equal(partial35[partial35.length - 1].endMin, 35);

  // Over-2-hour (e.g. 240m) video caps cleanly at 120m
  const over2Hr = buildYoutubeTranscribeWindows(0, 240, 5);
  assert.equal(over2Hr[over2Hr.length - 1].endMin, 120);
});

test('parseTimestampToSeconds never returns NaN and formatCueTimestamp shows sub-second precision', () => {
  assert.equal(parseTimestampToSeconds('01:xx'), 0);
  assert.equal(parseTimestampToSeconds('bad'), 0);
  assert.equal(parseTimestampToSeconds('00:05.25'), 5.25);
  assert.equal(formatCueTimestamp(5.24), '00:05.2');
  assert.equal(formatCueTimestamp(3723.5), '1:02:03.5');
});

test('parseYouTubeJson3 breaks cleanly on 0.9s silence gaps and filters non-speech markers', () => {
  const cues = parseYouTubeJson3({
    events: [
      {
        tStartMs: 1000,
        dDurationMs: 6000,
        segs: [
          { utf8: '[Music]' },
          { utf8: 'Hello', tOffsetMs: 500 },
          { utf8: ' world', tOffsetMs: 850 },
          // 0.95s silence gap between 1850ms and 2800ms (< 1.2s, so previously this stayed glued!)
          { utf8: 'Next', tOffsetMs: 1800 },
          { utf8: ' topic', tOffsetMs: 2150 },
        ],
      },
    ],
  });
  assert.equal(cues.length, 2);
  assert.equal(cues[0].originalText, 'Hello world');
  assert.ok(cues[0].endTime < 2.6, `First cue should stop cleanly during pause, got ${cues[0].endTime}`);
  assert.equal(cues[1].originalText, 'Next topic');
  assert.equal(cues[1].startTime, 2.8);
});

test('detectSpeechIntervals handles continuous quiet speech without blanking intervals', () => {
  const sr = 16000;
  const total = sr * 5;
  const samples = new Float32Array(total);
  // First 0.5s silence (10%), remaining 4.5s continuous steady tone (90%, so p20 is voiced!)
  for (let i = Math.floor(sr * 0.5); i < total; i++) {
    samples[i] = 0.06 * Math.sin((2 * Math.PI * 180 * i) / sr);
  }
  const intervals = detectSpeechIntervals(samples, sr);
  assert.equal(intervals.length, 1);
  assert.ok(Math.abs(intervals[0].start - 0.5) <= 0.06);
  assert.ok(intervals[0].end >= 4.9);
});

test('isNonSpeechCueText, punctuation-insensitive mergeSegmentCues, and normalizeLanguageCode work accurately', () => {
  assert.equal(isNonSpeechCueText('[Music]'), true);
  assert.equal(isNonSpeechCueText('(Applause)'), true);
  assert.equal(isNonSpeechCueText('بێدەنگی'), false);

  const a: SubtitleCue[] = [
    {
      id: 'c1',
      index: 1,
      startTime: 58,
      endTime: 60,
      originalText: 'Welcome to Kurdistan.',
      translatedText: 'بەخێربێن بۆ کوردستان',
      confidence: 'ai',
    },
  ];
  const b: SubtitleCue[] = [
    {
      id: 'c2',
      index: 1,
      startTime: 60.1,
      endTime: 61.5,
      originalText: 'welcome to kurdistan',
      translatedText: '',
    },
  ];
  const merged = mergeSegmentCues(a, b);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].translatedText, 'بەخێربێن بۆ کوردستان');

  assert.equal(normalizeLanguageCode('en-US'), 'en');
  assert.equal(normalizeLanguageCode('ku'), 'kmr');
  assert.equal(normalizeLanguageCode('ckb-IQ'), 'ckb');
  assert.equal(normalizeLanguageCode('English'), 'en');
});

test('selectBestSourceCaptionTrack prioritizes video native spoken language captions over random tracks', () => {
  // Video spoken in Turkish (tr asr), also has Spanish manual track and Turkish manual track
  const pickedWithManual = selectBestSourceCaptionTrack([
    { languageCode: 'es', name: 'Spanish', kind: 'manual' as const },
    { languageCode: 'tr', name: 'Turkish (auto)', kind: 'asr' as const },
    { languageCode: 'tr', name: 'Turkish', kind: 'manual' as const },
  ]);
  assert.equal(pickedWithManual?.languageCode, 'tr');
  assert.equal(pickedWithManual?.kind, 'manual');

  // Video only has Arabic auto-captions (asr) plus English manual captions -> pick native spoken track when audioLang matches
  const pickedByAudio = selectBestSourceCaptionTrack(
    [
      { languageCode: 'en', name: 'English', kind: 'manual' as const },
      { languageCode: 'ar', name: 'Arabic (auto)', kind: 'asr' as const },
    ],
    'ar'
  );
  assert.equal(pickedByAudio?.languageCode, 'ar');
});

test('reconcilePlayerTime keeps ±10s programmatic and iframe seeks locked without reverting or flashing 00:00', () => {
  // 1. User was at 5.0s and clicked +10s -> target is 15.0s; YouTube still reports stale 5.0s for 200ms
  const pendingForward = { targetTime: 15.0, expiresAt: 2200 };
  const staleDuringSeek = reconcilePlayerTime({
    rawTime: 5.1,
    playerState: 1,
    prevTrackedTime: 15.0,
    lastYtTime: 15.0,
    lastWallMs: 1000,
    nowMs: 1150,
    pendingSeek: pendingForward,
  });
  assert.equal(staleDuringSeek.ignoreUpdate, true);
  assert.equal(staleDuringSeek.clearPendingSeek, false);
  assert.equal(staleDuringSeek.nextTime, 15.0);

  // 2. YouTube enters BUFFERING (state=3) and transiently emits 0.00s -> must NOT flash 00:00 cue
  const bufferingZero = reconcilePlayerTime({
    rawTime: 0,
    playerState: 3,
    prevTrackedTime: 15.0,
    lastYtTime: 15.0,
    lastWallMs: 1000,
    nowMs: 1200,
    pendingSeek: pendingForward,
  });
  assert.equal(bufferingZero.ignoreUpdate, true);
  assert.equal(bufferingZero.nextTime, 15.0);

  // 3. Player finishes seek and reports ~15.05s -> clears pendingSeek and resumes smooth tracking
  const convergedForward = reconcilePlayerTime({
    rawTime: 15.05,
    playerState: 1,
    prevTrackedTime: 15.0,
    lastYtTime: 15.0,
    lastWallMs: 1000,
    nowMs: 1350,
    pendingSeek: pendingForward,
  });
  assert.equal(convergedForward.ignoreUpdate, false);
  assert.equal(convergedForward.clearPendingSeek, true);
  assert.equal(convergedForward.nextTime, 15.05);

  // 4. Direct iframe double-tap -10s jump (25.0s -> 15.0s) with no pendingSeek -> snaps immediately
  const iframeJumpBack = reconcilePlayerTime({
    rawTime: 15.0,
    playerState: 1,
    prevTrackedTime: 25.0,
    lastYtTime: 25.0,
    lastWallMs: 5000,
    nowMs: 5050,
    pendingSeek: null,
  });
  assert.equal(iframeJumpBack.ignoreUpdate, false);
  assert.equal(iframeJumpBack.nextTime, 15.0);
});

test('findActiveCue resolves exact 1-to-1 Turkish/Kurdish cue across ±10s skips', () => {
  const cues: SubtitleCue[] = [
    {
      id: 'c1',
      index: 1,
      startTime: 2,
      endTime: 7,
      originalText: 'Merhaba arkadaşlar, bugün İstanbuldayız.',
      translatedText: 'سڵاو هاوڕێیان، ئەمڕۆ لە ئەستەنبوڵین.',
    },
    {
      id: 'c2',
      index: 2,
      startTime: 12,
      endTime: 18,
      originalText: 'Şimdi Boğaz köprüsüne doğru yürüyelim.',
      translatedText: 'ئێستا با بەرەو پردی بۆسفۆر بڕۆین.',
    },
    {
      id: 'c3',
      index: 3,
      startTime: 22,
      endTime: 28,
      originalText: 'Hava gerçekten çok güzel ve güneşli.',
      translatedText: 'کەشوهەوا بەڕاستی زۆر خۆش و خۆرەتاوە.',
    },
  ];

  // Jump +10s from 5s -> 15s, then +10s -> 25s, then -10s -> 15s
  assert.equal(findActiveCue(cues, 5)?.id, 'c1');
  assert.equal(findActiveCue(cues, 15)?.id, 'c2');
  assert.equal(findActiveCue(cues, 25)?.id, 'c3');
  assert.equal(findActiveCue(cues, 15)?.originalText, 'Şimdi Boğaz köprüsüne doğru yürüyelim.');
  assert.equal(findActiveCue(cues, 15)?.translatedText, 'ئێستا با بەرەو پردی بۆسفۆر بڕۆین.');
});

test('adjustSegmentTimestamps preserves single-pass translatedText 1-to-1 and exportASS maps burnable Kurdish fonts', () => {
  const shifted = adjustSegmentTimestamps(
    [
      {
        startTime: '00:05.50',
        endTime: '00:09.20',
        text: 'Bugün İstanbuldan Ankara tarafına doğru yola çıkıyoruz.',
        translatedText: 'ئەمڕۆ لە ئەستەنبوڵەوە بەرەو لای ئەنقەرە دەکەوینە ڕێ.',
      },
    ],
    120,
    300,
    'yt-ai',
    { forceOffsetShift: true }
  );
  assert.equal(shifted.length, 1);
  assert.equal(shifted[0].startTime, 125.5);
  assert.equal(shifted[0].translatedText, 'ئەمڕۆ لە ئەستەنبوڵەوە بەرەو لای ئەنقەرە دەکەوینە ڕێ.');

  assert.equal(mapToBurnableFontFamily('Vazirmatn'), 'Noto Sans Arabic');
  assert.equal(mapToBurnableFontFamily('Amiri'), 'Noto Naskh Arabic');

  const ass = exportASS(shifted, DEFAULT_SUBTITLE_STYLE, {
    bilingual: true,
    forVideoBurn: true,
  });
  assert.ok(ass.includes('Style: Default,Noto Sans Arabic,48,'));
  assert.ok(ass.includes('ئەمڕۆ لە ئەستەنبوڵەوە بەرەو لای ئەنقەرە دەکەوینە ڕێ.\\NBugün İstanbuldan Ankara tarafına doğru yola çıkıyoruz.'));
});







