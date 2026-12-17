import type { SubtitleCue, VideoMetadata } from './types.ts';

export interface DemoProject {
  id: string;
  badge: string;
  titleCkb: string;
  titleEn: string;
  descriptionCkb: string;
  descriptionEn: string;
  defaultTargetLang: string;
  metadata: VideoMetadata;
  cues: SubtitleCue[];
}

function buildLongDocumentaryCues(): SubtitleCue[] {
  const topics = [
    'Mountain ecosystems adapt to seasonal changes.',
    'Water management shaped ancient river valleys.',
    'Early terraced farming lasted thousands of years.',
    'Oral traditions preserved vital botanical knowledge.',
    'Satellite hydrology maps high snowmelt basins.',
    'Watersheds connect rural villages and nature.',
  ];
  const soraniSamples = [
    'سیستەمە شاخاوییەکان لەگەڵ وەرزەکان دەگونجێن.',
    'بەڕێوەبردنی ئاو شارستانیەتە دێرینەکانی دروست کرد.',
    'کشتوکاڵی پلیکانەیی هەزاران ساڵ بەردەوام بوو.',
    'نەریتە زارەکییەکان زانستی ڕووەکیان پاراست.',
    'سەتەلایت نەخشەی توانەوەی بەفر دەکێشێت.',
    'سەرچاوەکانی ئاو گوند و سروشت دەبەستنەوە.',
  ];

  const cues: SubtitleCue[] = [];
  // 180 cues spanning 3 hours (10,800 seconds -> 1 cue every 60s on average for timeline demonstration, dense at start)
  for (let i = 0; i < 180; i++) {
    const startTime = i < 12 ? i * 5 : 60 + (i - 12) * 63;
    const endTime = startTime + 4.4;
    const idx = i % topics.length;
    cues.push({
      id: `doc-${i + 1}`,
      index: i + 1,
      startTime,
      endTime,
      originalText: topics[idx],
      translatedText: i < 12 ? soraniSamples[idx] : '',
      confidence: i < 12 ? 'ai' : undefined,
    });
  }
  return cues;
}

export const DEMO_PROJECTS: DemoProject[] = [
  {
    id: 'demo-keynote',
    badge: 'English → Sorani',
    titleCkb: 'وانەی زانستی و تەکنەلۆژیا (ئینگلیزی بۆ کوردی)',
    titleEn: 'AI & Future Computing Lecture (EN → CKB)',
    descriptionCkb: 'ڤیدیۆیەکی ئینگلیزی لەگەڵ ژێرنووسی ئامادەی کوردی سۆرانی بۆ تاقیکردنەوەی ستایل و وەرگێڕان.',
    descriptionEn: 'English technology talk ready to preview or re-translate into Sorani, Kurmanji, or any language.',
    defaultTargetLang: 'ckb',
    metadata: {
      videoId: null,
      url: 'https://www.youtube.com/watch?v=demo-science',
      title: 'How Language Models Understand Human Culture & Poetry',
      author: 'Kurdistan Tech Forum',
      thumbnailUrl: '',
      durationSeconds: 72,
      sourceMode: 'demo',
      availableTracks: [
        { languageCode: 'en', name: 'English (Original)', kind: 'manual', baseUrl: 'demo://en' },
      ],
      activeTrackLang: 'en',
      isDemo: true,
    },
    cues: [
      {
        id: 'k-1',
        index: 1,
        startTime: 0,
        endTime: 2.5,
        originalText: 'Welcome everyone to our session.',
        translatedText: 'بەخێربێن هەمووان بۆ کۆبوونەوەکەمان.',
        confidence: 'ai',
      },
      {
        id: 'k-2',
        index: 2,
        startTime: 2.6,
        endTime: 5.2,
        originalText: 'Today we explore modern translation.',
        translatedText: 'ئەمڕۆ باسی وەرگێڕانی مۆدێرن دەکەین.',
        confidence: 'ai',
      },
      {
        id: 'k-3',
        index: 3,
        startTime: 5.4,
        endTime: 8.2,
        originalText: 'How AI preserves cultural nuance.',
        translatedText: 'چۆن ژیری دەستکرد کولتوور دەپارێزێت.',
        confidence: 'ai',
      },
      {
        id: 'k-4',
        index: 4,
        startTime: 8.4,
        endTime: 11.4,
        originalText: 'Old software translated word by word.',
        translatedText: 'بەرنامە کۆنەکان وشەبەوشە وەریان دەگێڕا.',
        confidence: 'ai',
      },
      {
        id: 'k-5',
        index: 5,
        startTime: 11.6,
        endTime: 14.8,
        originalText: 'In Kurdish Sorani and Kurmanji,',
        translatedText: 'لە کوردی سۆرانی و کورمانجیدا،',
        confidence: 'ai',
      },
      {
        id: 'k-6',
        index: 6,
        startTime: 15.0,
        endTime: 18.2,
        originalText: 'context determines meaning and tone.',
        translatedText: 'چوارچێوەی ڕستە واتاکە دیاری دەکات.',
        confidence: 'ai',
      },
      {
        id: 'k-7',
        index: 7,
        startTime: 18.4,
        endTime: 21.6,
        originalText: 'Even for a two-hour lecture,',
        translatedText: 'تەنانەت بۆ وانەیەکی دوو کاتژمێریش،',
        confidence: 'ai',
      },
      {
        id: 'k-8',
        index: 8,
        startTime: 21.8,
        endTime: 25.0,
        originalText: 'each line stays short and clear.',
        translatedText: 'هەر دێڕێک کورت و ڕوون دەمێنێتەوە.',
        confidence: 'ai',
      },
      {
        id: 'k-9',
        index: 9,
        startTime: 25.2,
        endTime: 28.5,
        originalText: 'Place subtitles at top or bottom',
        translatedText: 'ژێرنووس لە سەرەوە یان خوارەوە دابنێ',
        confidence: 'ai',
      },
      {
        id: 'k-10',
        index: 10,
        startTime: 28.7,
        endTime: 32.0,
        originalText: 'and switch dialects in real time.',
        translatedText: 'و زمانەکان بە خێرایی بگۆڕە.',
        confidence: 'ai',
      },
    ],
  },
  {
    id: 'demo-kurdish-source',
    badge: 'Kurdish → Global',
    titleCkb: 'ڤیدیۆی کوردی سۆرانی ← بۆ ئینگلیزی و زمانەکانی تر',
    titleEn: 'Kurdish Sorani Source → English / Global',
    descriptionCkb: 'تاقیکردنەوەی وەرگێڕانی ڤیدیۆی کوردی بۆ ئینگلیزی، تورکی، ئەڵمانی یان کورمانجی.',
    descriptionEn: 'Bidirectional workflow: translate a Kurdish Sorani video into English, Kurmanji, Turkish, or German.',
    defaultTargetLang: 'en',
    metadata: {
      videoId: null,
      url: 'https://www.youtube.com/watch?v=demo-kurdish',
      title: 'مێژووی هونەر و مۆسیقای ڕەسەنی کوردی لە هەولێر و سلێمانی',
      author: 'ئەرشیڤی کولتووری کوردستان',
      thumbnailUrl: '',
      durationSeconds: 36,
      sourceMode: 'demo',
      availableTracks: [
        { languageCode: 'ckb', name: 'کوردی سۆرانی (Original)', kind: 'manual', baseUrl: 'demo://ckb' },
      ],
      activeTrackLang: 'ckb',
      isDemo: true,
    },
    cues: [
      {
        id: 'ckb-1',
        index: 1,
        startTime: 0,
        endTime: 3.0,
        originalText: 'سڵاو و ڕێز لە هەموو بینەران.',
        translatedText: 'Greetings to all dear viewers.',
        confidence: 'ai',
      },
      {
        id: 'ckb-2',
        index: 2,
        startTime: 3.2,
        endTime: 6.2,
        originalText: 'ئەمڕۆ باسی مێژووی مۆسیقای کوردی دەکەین.',
        translatedText: 'Today we explore Kurdish music history.',
        confidence: 'ai',
      },
      {
        id: 'ckb-3',
        index: 3,
        startTime: 6.4,
        endTime: 9.8,
        originalText: 'ئامێرەکانی وەک شمشاڵ و تەمبوور و دەف',
        translatedText: 'Instruments like flute, tanbur, and daf',
        confidence: 'ai',
      },
      {
        id: 'ckb-4',
        index: 4,
        startTime: 10.0,
        endTime: 13.4,
        originalText: 'چیرۆکی سەدان ساڵەی ئەم خاکە دەگێڕنەوە.',
        translatedText: 'tell centuries-old stories of this land.',
        confidence: 'ai',
      },
      {
        id: 'ckb-5',
        index: 5,
        startTime: 13.6,
        endTime: 17.2,
        originalText: 'هەر مەقامێک ڕەنگدانەوەی سروشت و چیاکانە.',
        translatedText: 'Every maqam reflects nature and mountains.',
        confidence: 'ai',
      },
      {
        id: 'ckb-6',
        index: 6,
        startTime: 17.4,
        endTime: 21.0,
        originalText: 'ئامانجمان ناساندنی ئەم هونەرەیە بە جیهان.',
        translatedText: 'Our goal is sharing this art globally.',
        confidence: 'ai',
      },
    ],
  },
  {
    id: 'demo-long-doc',
    badge: '3-Hour Long Video',
    titleCkb: 'بەڵگەفیلمی درێژ (٣ کاتژمێر · ١٨٠ دێڕ)',
    titleEn: '3-Hour Zagros Documentary (180-Cue Chunk Stress Test)',
    descriptionCkb: 'نموونەیەکی درێژی ٣ کاتژمێری بۆ تاقیکردنەوەی وەرگێڕانی بەش-بەش (Chunked Pipeline) بێ هەڵە.',
    descriptionEn: '3-hour timeline sample demonstrating overlapping batch chunking and rapid binary-search scrubbing.',
    defaultTargetLang: 'ckb',
    metadata: {
      videoId: null,
      url: 'https://www.youtube.com/watch?v=demo-zagros-3h',
      title: 'Zagros Highlands: Three-Hour Ecological & Historical Documentary',
      author: 'Mountain Archive Network',
      thumbnailUrl: '',
      durationSeconds: 10800,
      sourceMode: 'demo',
      availableTracks: [
        { languageCode: 'en', name: 'English (Documentary)', kind: 'manual', baseUrl: 'demo://long' },
      ],
      activeTrackLang: 'en',
      isDemo: true,
    },
    cues: buildLongDocumentaryCues(),
  },
];
