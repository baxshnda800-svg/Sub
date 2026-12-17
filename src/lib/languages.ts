export interface LanguageOption {
  code: string;
  googleCode: string;
  nameEn: string;
  nativeName: string;
  nameCkb: string;
  rtl: boolean;
  featured?: boolean;
  notes?: string;
}

export const LANGUAGES: LanguageOption[] = [
  // Featured Kurdish & Regional Languages
  {
    code: 'ckb',
    googleCode: 'ckb',
    nameEn: 'Kurdish (Sorani)',
    nativeName: 'کوردی (سۆرانی)',
    nameCkb: 'کوردی سۆرانی',
    rtl: true,
    featured: true,
    notes: 'Central Kurdish (Arabic-Kurdish script)',
  },
  {
    code: 'kmr',
    googleCode: 'ku',
    nameEn: 'Kurdish (Kurmanji)',
    nativeName: 'Kurdî (Kurmancî)',
    nameCkb: 'کوردی کورمانجی',
    rtl: false,
    featured: true,
    notes: 'Northern Kurdish (Hawar Latin script)',
  },
  {
    code: 'en',
    googleCode: 'en',
    nameEn: 'English',
    nativeName: 'English',
    nameCkb: 'ئینگلیزی',
    rtl: false,
    featured: true,
  },
  {
    code: 'ar',
    googleCode: 'ar',
    nameEn: 'Arabic',
    nativeName: 'العربية',
    nameCkb: 'عەرەبی',
    rtl: true,
    featured: true,
  },
  {
    code: 'tr',
    googleCode: 'tr',
    nameEn: 'Turkish',
    nativeName: 'Türkçe',
    nameCkb: 'تورکی',
    rtl: false,
    featured: true,
  },
  {
    code: 'fa',
    googleCode: 'fa',
    nameEn: 'Persian (Farsi)',
    nativeName: 'فارسی',
    nameCkb: 'فارسی',
    rtl: true,
    featured: true,
  },
  // Major Global Languages
  { code: 'de', googleCode: 'de', nameEn: 'German', nativeName: 'Deutsch', nameCkb: 'ئەڵمانی', rtl: false },
  { code: 'fr', googleCode: 'fr', nameEn: 'French', nativeName: 'Français', nameCkb: 'فەرەنسی', rtl: false },
  { code: 'es', googleCode: 'es', nameEn: 'Spanish', nativeName: 'Español', nameCkb: 'ئیسپانی', rtl: false },
  { code: 'it', googleCode: 'it', nameEn: 'Italian', nativeName: 'Italiano', nameCkb: 'ئیتاڵی', rtl: false },
  { code: 'pt', googleCode: 'pt', nameEn: 'Portuguese', nativeName: 'Português', nameCkb: 'پورتوگالی', rtl: false },
  { code: 'ru', googleCode: 'ru', nameEn: 'Russian', nativeName: 'Русский', nameCkb: 'ڕووسی', rtl: false },
  { code: 'zh-CN', googleCode: 'zh-CN', nameEn: 'Chinese (Simplified)', nativeName: '简体中文', nameCkb: 'چینی (سادە)', rtl: false },
  { code: 'zh-TW', googleCode: 'zh-TW', nameEn: 'Chinese (Traditional)', nativeName: '繁體中文', nameCkb: 'چینی (نەریتی)', rtl: false },
  { code: 'ja', googleCode: 'ja', nameEn: 'Japanese', nativeName: '日本語', nameCkb: 'ژاپۆنی', rtl: false },
  { code: 'ko', googleCode: 'ko', nameEn: 'Korean', nativeName: '한국어', nameCkb: 'کۆری', rtl: false },
  { code: 'hi', googleCode: 'hi', nameEn: 'Hindi', nativeName: 'हिन्दी', nameCkb: 'هیندی', rtl: false },
  { code: 'ur', googleCode: 'ur', nameEn: 'Urdu', nativeName: 'اردو', nameCkb: 'ئوردو', rtl: true },
  { code: 'nl', googleCode: 'nl', nameEn: 'Dutch', nativeName: 'Nederlands', nameCkb: 'هۆڵەندی', rtl: false },
  { code: 'sv', googleCode: 'sv', nameEn: 'Swedish', nativeName: 'Svenska', nameCkb: 'سویدی', rtl: false },
  { code: 'no', googleCode: 'no', nameEn: 'Norwegian', nativeName: 'Norsk', nameCkb: 'نەرویجی', rtl: false },
  { code: 'da', googleCode: 'da', nameEn: 'Danish', nativeName: 'Dansk', nameCkb: 'دانیمارکی', rtl: false },
  { code: 'fi', googleCode: 'fi', nameEn: 'Finnish', nativeName: 'Suomi', nameCkb: 'فینلەندی', rtl: false },
  { code: 'pl', googleCode: 'pl', nameEn: 'Polish', nativeName: 'Polski', nameCkb: 'پۆڵەندی', rtl: false },
  { code: 'uk', googleCode: 'uk', nameEn: 'Ukrainian', nativeName: 'Українська', nameCkb: 'ئۆکرانی', rtl: false },
  { code: 'el', googleCode: 'el', nameEn: 'Greek', nativeName: 'Ελληνικά', nameCkb: 'یۆنانی', rtl: false },
  { code: 'he', googleCode: 'iw', nameEn: 'Hebrew', nativeName: 'עברית', nameCkb: 'عیبری', rtl: true },
  { code: 'id', googleCode: 'id', nameEn: 'Indonesian', nativeName: 'Bahasa Indonesia', nameCkb: 'ئیندۆنیزی', rtl: false },
  { code: 'ms', googleCode: 'ms', nameEn: 'Malay', nativeName: 'Bahasa Melayu', nameCkb: 'مالیزی', rtl: false },
  { code: 'th', googleCode: 'th', nameEn: 'Thai', nativeName: 'ไทย', nameCkb: 'تایلەندی', rtl: false },
  { code: 'vi', googleCode: 'vi', nameEn: 'Vietnamese', nativeName: 'Tiếng Việt', nameCkb: 'ڤێتنامی', rtl: false },
  { code: 'bn', googleCode: 'bn', nameEn: 'Bengali', nativeName: 'বাংলা', nameCkb: 'بەنگالی', rtl: false },
  { code: 'az', googleCode: 'az', nameEn: 'Azerbaijani', nativeName: 'Azərbaycan', nameCkb: 'ئازەربایجانی', rtl: false },
  { code: 'hy', googleCode: 'hy', nameEn: 'Armenian', nativeName: 'Հայերեն', nameCkb: 'ئەرمەنی', rtl: false },
  { code: 'ka', googleCode: 'ka', nameEn: 'Georgian', nativeName: 'ქართული', nameCkb: 'جۆرجی', rtl: false },
  { code: 'ro', googleCode: 'ro', nameEn: 'Romanian', nativeName: 'Română', nameCkb: 'ڕۆمانی', rtl: false },
  { code: 'cs', googleCode: 'cs', nameEn: 'Czech', nativeName: 'Čeština', nameCkb: 'چیکی', rtl: false },
  { code: 'hu', googleCode: 'hu', nameEn: 'Hungarian', nativeName: 'Magyar', nameCkb: 'هەنگاری', rtl: false },
  { code: 'bg', googleCode: 'bg', nameEn: 'Bulgarian', nativeName: 'Български', nameCkb: 'بولگاری', rtl: false },
  { code: 'sr', googleCode: 'sr', nameEn: 'Serbian', nativeName: 'Српски', nameCkb: 'سڕبی', rtl: false },
  { code: 'hr', googleCode: 'hr', nameEn: 'Croatian', nativeName: 'Hrvatski', nameCkb: 'کرواتی', rtl: false },
  { code: 'sk', googleCode: 'sk', nameEn: 'Slovak', nativeName: 'Slovenčina', nameCkb: 'سلۆڤاکی', rtl: false },
  { code: 'sl', googleCode: 'sl', nameEn: 'Slovenian', nativeName: 'Slovenščina', nameCkb: 'سلۆڤینی', rtl: false },
  { code: 'sq', googleCode: 'sq', nameEn: 'Albanian', nativeName: 'Shqip', nameCkb: 'ئەلبانی', rtl: false },
  { code: 'ps', googleCode: 'ps', nameEn: 'Pashto', nativeName: 'پښتو', nameCkb: 'پەشتۆ', rtl: true },
  { code: 'sd', googleCode: 'sd', nameEn: 'Sindhi', nativeName: 'سنڌي', nameCkb: 'سندی', rtl: true },
  { code: 'pa', googleCode: 'pa', nameEn: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', nameCkb: 'پەنجابی', rtl: false },
  { code: 'ta', googleCode: 'ta', nameEn: 'Tamil', nativeName: 'தமிழ்', nameCkb: 'تامیلی', rtl: false },
  { code: 'te', googleCode: 'te', nameEn: 'Telugu', nativeName: 'తెలుగు', nameCkb: 'تێلوگو', rtl: false },
  { code: 'mr', googleCode: 'mr', nameEn: 'Marathi', nativeName: 'मराठी', nameCkb: 'ماراتی', rtl: false },
  { code: 'gu', googleCode: 'gu', nameEn: 'Gujarati', nativeName: 'ગુજરાતી', nameCkb: 'گوجەراتی', rtl: false },
  { code: 'sw', googleCode: 'sw', nameEn: 'Swahili', nativeName: 'Kiswahili', nameCkb: 'سواحیلی', rtl: false },
  { code: 'am', googleCode: 'am', nameEn: 'Amharic', nativeName: 'አማርኛ', nameCkb: 'ئەمهەری', rtl: false },
  { code: 'so', googleCode: 'so', nameEn: 'Somali', nativeName: 'Soomaali', nameCkb: 'سۆمالی', rtl: false },
  { code: 'ha', googleCode: 'ha', nameEn: 'Hausa', nativeName: 'Hausa', nameCkb: 'هاوسا', rtl: false },
  { code: 'tl', googleCode: 'tl', nameEn: 'Filipino (Tagalog)', nativeName: 'Filipino', nameCkb: 'فیلیپینی', rtl: false },
  { code: 'ca', googleCode: 'ca', nameEn: 'Catalan', nativeName: 'Català', nameCkb: 'کەتەلۆنی', rtl: false },
  { code: 'eu', googleCode: 'eu', nameEn: 'Basque', nativeName: 'Euskara', nameCkb: 'باسکی', rtl: false },
  { code: 'gl', googleCode: 'gl', nameEn: 'Galician', nativeName: 'Galego', nameCkb: 'گالیسی', rtl: false },
  { code: 'is', googleCode: 'is', nameEn: 'Icelandic', nativeName: 'Íslenska', nameCkb: 'ئایسلەندی', rtl: false },
  { code: 'ga', googleCode: 'ga', nameEn: 'Irish', nativeName: 'Gaeilge', nameCkb: 'ئێرلەندی', rtl: false },
  { code: 'cy', googleCode: 'cy', nameEn: 'Welsh', nativeName: 'Cymraeg', nameCkb: 'وێڵزی', rtl: false },
  { code: 'lt', googleCode: 'lt', nameEn: 'Lithuanian', nativeName: 'Lietuvių', nameCkb: 'لیتوانی', rtl: false },
  { code: 'lv', googleCode: 'lv', nameEn: 'Latvian', nativeName: 'Latviešu', nameCkb: 'لاتڤی', rtl: false },
  { code: 'et', googleCode: 'et', nameEn: 'Estonian', nativeName: 'Eesti', nameCkb: 'ئیستۆنی', rtl: false },
  { code: 'kk', googleCode: 'kk', nameEn: 'Kazakh', nativeName: 'Қазақ', nameCkb: 'کازاخی', rtl: false },
  { code: 'uz', googleCode: 'uz', nameEn: 'Uzbek', nativeName: 'Oʻzbek', nameCkb: 'ئوزبەکی', rtl: false },
  { code: 'tk', googleCode: 'tk', nameEn: 'Turkmen', nativeName: 'Türkmen', nameCkb: 'تورکمانی', rtl: false },
  { code: 'tg', googleCode: 'tg', nameEn: 'Tajik', nativeName: 'Тоҷикӣ', nameCkb: 'تاجیکی', rtl: false },
  { code: 'mn', googleCode: 'mn', nameEn: 'Mongolian', nativeName: 'Монгол', nameCkb: 'مەنگۆلی', rtl: false },
  { code: 'ne', googleCode: 'ne', nameEn: 'Nepali', nativeName: 'नेपाली', nameCkb: 'نیپاڵی', rtl: false },
  { code: 'si', googleCode: 'si', nameEn: 'Sinhala', nativeName: 'සිංහල', nameCkb: 'سینهالی', rtl: false },
  { code: 'km', googleCode: 'km', nameEn: 'Khmer', nativeName: 'ខ្មែរ', nameCkb: 'خمێری', rtl: false },
  { code: 'lo', googleCode: 'lo', nameEn: 'Lao', nativeName: 'ລາວ', nameCkb: 'لاوۆ', rtl: false },
  { code: 'my', googleCode: 'my', nameEn: 'Burmese', nativeName: 'မြန်မာ', nameCkb: 'بۆرمی', rtl: false },
  { code: 'af', googleCode: 'af', nameEn: 'Afrikaans', nativeName: 'Afrikaans', nameCkb: 'ئەفریکانس', rtl: false },
  { code: 'zu', googleCode: 'zu', nameEn: 'Zulu', nativeName: 'isiZulu', nameCkb: 'زولو', rtl: false },
];

export const SUBTITLE_FONT_OPTIONS = [
  { id: 'Vazirmatn', label: 'Vazirmatn (کوردی سۆرانی مۆدێرن)', script: 'Arabic/Kurdish & Latin' },
  { id: 'Noto Sans Arabic', label: 'Noto Sans Arabic (کوردی ساف)', script: 'Arabic/Kurdish' },
  { id: 'IBM Plex Sans Arabic', label: 'IBM Plex Sans Arabic (پڕۆفیشناڵ)', script: 'Arabic/Kurdish & Latin' },
  { id: 'Noto Kufi Arabic', label: 'Noto Kufi Arabic (کوفی مۆدێرن)', script: 'Arabic/Kurdish' },
  { id: 'Amiri', label: 'Amiri (نەسخی کلاسیک)', script: 'Arabic/Kurdish' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Latin / Kurmancî)', script: 'Latin' },
  { id: 'DM Sans', label: 'DM Sans (Clean Cinema)', script: 'Latin' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono (Technical)', script: 'Monospace' },
];

export function getLanguageByCode(code: string): LanguageOption {
  const normalized = code.trim().toLowerCase();
  const found = LANGUAGES.find(
    (l) => l.code.toLowerCase() === normalized || l.googleCode.toLowerCase() === normalized
  );
  if (found) return found;
  if (normalized === 'ku') {
    return LANGUAGES.find((l) => l.code === 'kmr')!;
  }
  return {
    code,
    googleCode: code,
    nameEn: code.toUpperCase(),
    nativeName: code.toUpperCase(),
    nameCkb: code.toUpperCase(),
    rtl: ['ar', 'ckb', 'fa', 'ur', 'he', 'iw', 'ps', 'sd'].includes(normalized),
  };
}

export function normalizeLanguageCode(code: string | undefined | null): string {
  const raw = (code || '').trim();
  if (!raw || raw.toLowerCase() === 'auto') return 'auto';
  const lower = raw.toLowerCase().replace(/_/g, '-');

  if (lower === 'ku' || lower === 'kmr' || lower.startsWith('kmr-') || lower.includes('kurmanji')) {
    return 'kmr';
  }
  if (lower === 'ckb' || lower.startsWith('ckb-') || lower.includes('sorani')) {
    return 'ckb';
  }
  if (lower === 'he' || lower === 'iw' || lower.startsWith('he-') || lower.startsWith('iw-')) {
    return 'he';
  }
  if (lower === 'zh-cn' || lower === 'zh-hans' || lower === 'zh') return 'zh-CN';
  if (lower === 'zh-tw' || lower === 'zh-hant' || lower === 'zh-hk') return 'zh-TW';

  const base = lower.split('-')[0];
  const matched = LANGUAGES.find(
    (l) =>
      l.code.toLowerCase() === lower ||
      l.googleCode.toLowerCase() === lower ||
      l.code.toLowerCase() === base ||
      l.googleCode.toLowerCase() === base ||
      l.nameEn.toLowerCase() === lower ||
      l.nativeName.toLowerCase() === lower
  );
  return matched ? matched.code : raw;
}

export function isRtlLanguage(code: string): boolean {
  return getLanguageByCode(code).rtl;
}
