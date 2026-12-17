import type { UiLanguage } from './types.ts';

export interface UiCopy {
  brand: string;
  navWorkspace: string;
  navStyle: string;
  navEditor: string;
  navSamples: string;
  exportPrimaryBtn: string;
  heroHeading: string;
  heroSubheading: string;
  tabYoutube: string;
  tabUploadSrt: string;
  tabUploadAudio: string;
  urlPlaceholder: string;
  fetchVideoBtn: string;
  fetchingVideo: string;
  pasteSrtPlaceholder: string;
  loadSrtBtn: string;
  uploadSrtFileLabel: string;
  uploadAudioHint: string;
  transcribeAudioBtn: string;
  transcribingAudio: string;
  sourceLanguageLabel: string;
  targetLanguageLabel: string;
  engineLabel: string;
  engineGemini: string;
  engineGeminiDesc: string;
  engineHybrid: string;
  engineHybridDesc: string;
  engineGoogle: string;
  engineGoogleDesc: string;
  chunkSizeLabel: string;
  translateAllBtn: string;
  translatingBtn: string;
  pauseBtn: string;
  resumeBtn: string;
  retryFailedBtn: string;
  styleSectionTitle: string;
  positionLabel: string;
  posBottom: string;
  posMiddle: string;
  posTop: string;
  fontFamilyLabel: string;
  fontSizeLabel: string;
  verticalMarginLabel: string;
  bgStyleLabel: string;
  bgPill: string;
  bgBar: string;
  bgOutline: string;
  bgNone: string;
  bgOpacityLabel: string;
  textColorLabel: string;
  bgColorLabel: string;
  bilingualToggle: string;
  boldToggle: string;
  resetStyleBtn: string;
  editorTitle: string;
  searchCuesPlaceholder: string;
  autoScrollLabel: string;
  emptyCuesTitle: string;
  emptyCuesBody: string;
  samplesHeading: string;
  exportModalTitle: string;
  exportFormatLabel: string;
  exportBilingualLabel: string;
  downloadFileBtn: string;
  copyClipboardBtn: string;
  copiedLabel: string;
  closeBtn: string;
  playLabel: string;
  pauseVideoLabel: string;
  cuesCountLabel: string;
  durationLabel: string;
  loadNextSegmentBtn: string;
  youtubeFallbackNotice: string;
  maxScreenLabel: string;
  exitMaxScreenLabel: string;
  transcribeFullVideoBtn: string;
  stopTranscribeBtn: string;
  pageLabel: string;
  embedBlockedTitle: string;
  embedBlockedDesc: string;
  attachLocalVideoBtn: string;
  openOnYoutubeBtn: string;
  syncTimingLabel: string;
  syncEarlierBtn: string;
  syncLaterBtn: string;
  captionSourceBadge: string;
  aiTranscribeBadge: string;
  skipBack10Label: string;
  skipForward10Label: string;
  burnVideoSectionTitle: string;
  downloadVideoBtn: string;
  burningVideoBtn: string;
  burnVideoAttachedHint: string;
  burnVideoSelectHint: string;
  chooseVideoFileBtn: string;
}

export const UI_COPY: Record<UiLanguage, UiCopy> = {
  ckb: {
    brand: 'KurdSub Studio',
    navWorkspace: 'ستۆدیۆ',
    navStyle: 'شێواز و فۆنت',
    navEditor: 'دەستکاری ژێرنووس',
    navSamples: 'نموونەکان',
    exportPrimaryBtn: 'داگرتنی ژێرنووس',
    heroHeading: 'ستۆدیۆی ژێرنووسی یوتوب و وەرگێڕانی کوردی',
    heroSubheading:
      'لینکی هەر ڤیدیۆیەکی یوتوب دابنێ یان فایلی ژێرنووس باربکە و بە وردی بیگۆڕە بۆ کوردی سۆرانی، کورمانجی و هەموو زمانەکانی جیهان — بە هێڵکاری و ستایلی دڵخواز.',
    tabYoutube: 'لینکی یوتوب',
    tabUploadSrt: 'فایلی SRT / VTT',
    tabUploadAudio: 'فایلی ڤیدیۆ / دەنگ (AI)',
    urlPlaceholder: 'لینکی ڤیدیۆی یوتوب لێرە دابنێ (https://youtube.com/watch?v=...)',
    fetchVideoBtn: 'هێنانی ڤیدیۆ',
    fetchingVideo: 'خەریکی هێنانە...',
    pasteSrtPlaceholder: 'دەقی SRT یان VTT لێرە پەیست بکە یان فایل باربکە...',
    loadSrtBtn: 'خوێندنەوەی ژێرنووس',
    uploadSrtFileLabel: 'هەڵبژاردنی فایلی .SRT یان .VTT',
    uploadAudioHint: 'هەر فایلی ڤیدیۆ یان دەنگ (MP4/MOV/WebM/MP3/WAV تا ٢ کاتژمێر و ٢٥٠ مێگابایت) باربکە بۆ لێدان و دەقنووسینی خۆکار.',
    transcribeAudioBtn: 'بارکردنی ڤیدیۆ / دەنگ (AI)',
    transcribingAudio: 'خەریکی دەقنووسینە...',
    sourceLanguageLabel: 'زمانی سەرەکی ڤیدیۆ',
    targetLanguageLabel: 'زمانی ژێرنووس (بۆ کام زمان)',
    engineLabel: 'بزوێنەری وەرگێڕان',
    engineGemini: 'Gemini Context AI (باشترین بۆ کوردی)',
    engineGeminiDesc: 'وەرگێڕانی بەئاگا لە چوارچێوەی ڕستە و ڕێنووسی وردی سۆرانی و کورمانجی',
    engineHybrid: 'دوو قۆناغی (Google NMT + Gemini AI)',
    engineHybridDesc: 'دڵنیایی دوو هێندە: سەرەتا وەرگێڕانی گووگڵ پاشان پێداچوونەوەی زیرەکی دەستکرد',
    engineGoogle: 'Google Neural Translate',
    engineGoogleDesc: 'خێرا و ڕاستەوخۆ بۆ زیاتر لە ٨٠ زمانی جیهانی',
    chunkSizeLabel: 'قەبارەی هەر بەشێک (بۆ ڤیدیۆی درێژ)',
    translateAllBtn: 'دەستپێکردنی وەرگێڕان',
    translatingBtn: 'خەریکی وەرگێڕانە...',
    pauseBtn: 'وەستاندن',
    resumeBtn: 'بەردەوامبوون',
    retryFailedBtn: 'دووبارەکردنەوەی هەڵەکان',
    styleSectionTitle: 'ڕێکخستنی شێوازی ژێرنووس',
    positionLabel: 'شوێنی ژێرنووس لە ڤیدیۆ',
    posBottom: 'خوارەوە',
    posMiddle: 'ناوەڕاست',
    posTop: 'سەرەوە',
    fontFamilyLabel: 'جۆری فۆنت',
    fontSizeLabel: 'قەبارەی فۆنت',
    verticalMarginLabel: 'دووری لە لێوار',
    bgStyleLabel: 'پاشبنەمای ژێرنووس',
    bgPill: 'سندوقی نەرم',
    bgBar: 'شریتی سینەمایی',
    bgOutline: 'سێبەر بە تەنیا',
    bgNone: 'بێ پاشبنەما',
    bgOpacityLabel: 'تاریکی پاشبنەما',
    textColorLabel: 'ڕەنگی دەق',
    bgColorLabel: 'ڕەنگی پاشبنەما',
    bilingualToggle: 'پیشاندانی هەردوو زمان پێکەوە (دووزمانە)',
    boldToggle: 'نووسینی تۆخ (Bold)',
    resetStyleBtn: 'گەڕاندنەوە بۆ سەرەتایی',
    editorTitle: 'خشتەی کات و دەستکاریکردنی ژێرنووس',
    searchCuesPlaceholder: 'گەڕان لە ناو دێڕەکاندا...',
    autoScrollLabel: 'شوێنکەوتنی خۆکار',
    emptyCuesTitle: 'هیچ ژێرنووسێک بارنەکراوە',
    emptyCuesBody: 'لینکی یوتوب دابنێ یان فایلی SRT / دەنگ باربکە بۆ دەستپێکردن.',
    samplesHeading: 'نموونە ئامادەکان بۆ تاقیکردنەوەی خێرا',
    exportModalTitle: 'داگرتن و هەناردەکردنی ژێرنووس',
    exportFormatLabel: 'فۆرماتی فایل',
    exportBilingualLabel: 'هەناردەکردنی دووزمانە (وەرگێڕان + دەقی ڕەسەن)',
    downloadFileBtn: 'داگرتنی فایل',
    copyClipboardBtn: 'کۆپیکردنی دەق',
    copiedLabel: 'کۆپی کرا',
    closeBtn: 'داخستن',
    playLabel: 'لێدان',
    pauseVideoLabel: 'وەستان',
    cuesCountLabel: 'دێڕ',
    durationLabel: 'ماوە',
    loadNextSegmentBtn: 'هێنانی بەشی داهاتوو (+٤٥ چرکە)',
    youtubeFallbackNotice: 'تێبینی: هەموو ڤیدیۆکە تا ٢ کاتژمێر بە خۆکاری پێکەوە ژێرنووس دەکرێت، یان دەتوانیت فایلی SRT باربکەیت.',
    maxScreenLabel: 'شاشەی پڕ',
    exitMaxScreenLabel: 'دەرچوون لە شاشەی پڕ',
    transcribeFullVideoBtn: 'تەواوکردنی هەموو ڤیدیۆکە (تا ٢ کاتژمێر)',
    stopTranscribeBtn: 'وەستاندنی دەقنووسین',
    pageLabel: 'لاپەڕە',
    embedBlockedTitle: 'خاوەنی ئەم ڤیدیۆیە پەخشکردنی لە دەرەوەی یوتوب داخستووە',
    embedBlockedDesc: 'ژێرنووسەکان ئامادەن و کار دەکەن — دەتوانیت فایلی ڤیدیۆکە (MP4) لێرە بلکێنیت یان لە یوتوب بیکەیتەوە.',
    attachLocalVideoBtn: 'هەڵبژاردنی فایلی ڤیدیۆ (MP4)',
    openOnYoutubeBtn: 'کردنەوە لە یوتوب',
    syncTimingLabel: 'هاوکاتکردنی کات لەگەڵ قسە',
    syncEarlierBtn: '-0.2s',
    syncLaterBtn: '+0.2s',
    captionSourceBadge: 'کاپشنی یوتوب · تەنیا وەرگێڕان',
    aiTranscribeBadge: 'دەقنووسینی AI',
    skipBack10Label: '١٠ چرکە بۆ دواوە (-10s)',
    skipForward10Label: '١٠ چرکە بۆ پێشەوە (+10s)',
    burnVideoSectionTitle: 'داگرتنی ڤیدیۆ بە ژێرنووسی چەسپاوەوە (MP4)',
    downloadVideoBtn: 'داگرتنی ڤیدیۆ + ژێرنووس (MP4)',
    burningVideoBtn: 'خەریکی چەسپاندنی ژێرنووسە لەسەر ڤیدیۆ...',
    burnVideoAttachedHint: 'فایلی ڤیدیۆ ئامادەیە بۆ داگرتن بە ژێرنووسەوە',
    burnVideoSelectHint: 'بۆ داگرتنی ڤیدیۆی یوتوب بە ژێرنووسەوە، فایلی MP4ـی ڤیدیۆکە لێرە دیاری بکە یان ڕاستەوخۆ هەوڵبدە:',
    chooseVideoFileBtn: 'هەڵبژاردنی فایلی ڤیدیۆ (MP4/MOV)',
  },
  kmr: {
    brand: 'KurdSub Studio',
    navWorkspace: 'Studyoya Kar',
    navStyle: 'Şêwaz û Font',
    navEditor: 'Edîtorê Jêrnivîsê',
    navSamples: 'Nimûne',
    exportPrimaryBtn: 'Daxistina Jêrnivîsê',
    heroHeading: 'Studyoya Jêrnivîsên YouTube û Wergera Kurdî',
    heroSubheading:
      'Girêdana her vîdyoyeke YouTube bişîne an pelê SRT bar bike û bi rastî wergerîne Kurdî (Kurmancî û Soranî) û hemû zimanên cîhanê — bi şêwaz û mezinahiya dilxwaz.',
    tabYoutube: 'Girêdana YouTube',
    tabUploadSrt: 'Pelê SRT / VTT',
    tabUploadAudio: 'Pelê Vîdyo / Deng (AI)',
    urlPlaceholder: 'Girêdana vîdyoya YouTube li vir binivîse (https://youtube.com/watch?v=...)',
    fetchVideoBtn: 'Vîdyoyê Bîne',
    fetchingVideo: 'Tê barkirin...',
    pasteSrtPlaceholder: 'Nivîsa SRT an VTT li vir pêve bike an pelê hilbijêre...',
    loadSrtBtn: 'Jêrnivîsê Veke',
    uploadSrtFileLabel: 'Pelê .SRT an .VTT hilbijêre',
    uploadAudioHint: 'Her pelê vîdyo an deng (MP4/MOV/WebM/MP3/WAV heta 250MB / 2 saet) bar bike ji bo lêdan û deşîfrekirina AI.',
    transcribeAudioBtn: 'Vîdyo / Deng Bar Bike (AI)',
    transcribingAudio: 'Tê nivîsandin...',
    sourceLanguageLabel: 'Zimanê Çavkanî',
    targetLanguageLabel: 'Zimanê Armanc',
    engineLabel: 'Motora Wergerê',
    engineGemini: 'Gemini Context AI (Herî Baş ji bo Kurdî)',
    engineGeminiDesc: 'Wergera bi têgihîştina hevokê û rastnivîsa Kurmancî û Soranî',
    engineHybrid: 'Du-Qonaxî (Google NMT + Gemini AI)',
    engineHybridDesc: 'Yekem wergera Google, dûv re sererastkirin û zelalkirina AI',
    engineGoogle: 'Google Neural Translate',
    engineGoogleDesc: 'Wergera bilez ji bo zêdetirî 80 zimanan',
    chunkSizeLabel: 'Mezinahiya Beşê (Vîdyoyên Dirêj)',
    translateAllBtn: 'Wergerê Dest Pê Bike',
    translatingBtn: 'Tê wergerandin...',
    pauseBtn: 'Rawestîne',
    resumeBtn: 'Berdewam Bike',
    retryFailedBtn: 'Beşên Çewt Dîsa Biceribîne',
    styleSectionTitle: 'Sazkirina Şêwazê Jêrnivîsê',
    positionLabel: 'Cihê Jêrnivîsê',
    posBottom: 'Jêr',
    posMiddle: 'Navîn',
    posTop: 'Jor',
    fontFamilyLabel: 'Cureyê Fontê',
    fontSizeLabel: 'Mezinahiya Fontê',
    verticalMarginLabel: 'Dûrahiya ji Qiraxê',
    bgStyleLabel: 'Paşxaneya Jêrnivîsê',
    bgPill: 'Qutiya Nerm',
    bgBar: 'Şerîta Sînemayî',
    bgOutline: 'Tenê Sî',
    bgNone: 'Bê Paşxane',
    bgOpacityLabel: 'Tarîtiya Paşxaneyê',
    textColorLabel: 'Rengê Nivîsê',
    bgColorLabel: 'Rengê Paşxaneyê',
    bilingualToggle: 'Her du zimanan bi hev re nîşan bide',
    boldToggle: 'Nivîsa Qalind (Bold)',
    resetStyleBtn: 'Vegere Destpêkê',
    editorTitle: 'Edîtor û Dema Jêrnivîsê',
    searchCuesPlaceholder: 'Di nav rêzan de bigere...',
    autoScrollLabel: 'Şopandina Xweser',
    emptyCuesTitle: 'Tu jêrnivîs nehatiye barkirin',
    emptyCuesBody: 'Girêdanek YouTube binivîse an pelê SRT / deng bar bike ji bo destpêkirinê.',
    samplesHeading: 'Nimûneyên Amade ji bo Ceribandina Bilez',
    exportModalTitle: 'Daxistin û Derxistina Jêrnivîsê',
    exportFormatLabel: 'Formata Pelê',
    exportBilingualLabel: 'Derxistina duzimanî (Werger + Çavkanî)',
    downloadFileBtn: 'Pelê Daxe',
    copyClipboardBtn: 'Nivîsê Kopya Bike',
    copiedLabel: 'Hat kopyakirin',
    closeBtn: 'Bigire',
    playLabel: 'Lêde',
    pauseVideoLabel: 'Raweste',
    cuesCountLabel: 'rêz',
    durationLabel: 'Dem',
    loadNextSegmentBtn: 'Beşa Din Bîne (+45 çirke)',
    youtubeFallbackNotice: 'Nîşe: Hemû vîdyo heta 2 saetan bixweber bi hev re tê jêrnivîskirin, an jî hûn dikarin pelê SRT bar bikin.',
    maxScreenLabel: 'Dîmendera Tijî',
    exitMaxScreenLabel: 'Ji Dîmendera Tijî Derkeve',
    transcribeFullVideoBtn: 'Tevahiya Vîdyoyê Temam Bike (heta 2 saet)',
    stopTranscribeBtn: 'Deşîfrekirinê Rawestîne',
    pageLabel: 'Rûpel',
    embedBlockedTitle: 'Xwediyê vîdyoyê lêdana li derveyî YouTube girtiye',
    embedBlockedDesc: 'Jêrnivîs amade ne — tu dikarî pelê vîdyoyê (MP4) li vir girê bidî an li YouTube vekî.',
    attachLocalVideoBtn: 'Pelê Vîdyoyê Hilbijêre (MP4)',
    openOnYoutubeBtn: 'Li YouTube Veke',
    syncTimingLabel: 'Hevdemkirina bi axaftinê re',
    syncEarlierBtn: '-0.2s',
    syncLaterBtn: '+0.2s',
    captionSourceBadge: 'Jêrnivîsa YouTube · Tenê Werger',
    aiTranscribeBadge: 'Deşîfreya AI',
    skipBack10Label: '10 çirke paşve (-10s)',
    skipForward10Label: '10 çirke pêşve (+10s)',
    burnVideoSectionTitle: 'Daxistina Vîdyoyê bi Jêrnivîs (MP4)',
    downloadVideoBtn: 'Vîdyo + Jêrnivîs Daxe (MP4)',
    burningVideoBtn: 'Jêrnivîs li ser vîdyoyê tê çêkirin...',
    burnVideoAttachedHint: 'Pelê vîdyoyê ji bo daxistinê amade ye',
    burnVideoSelectHint: 'Ji bo daxistina vîdyoyê bi jêrnivîs, pelê vîdyoyê (MP4) hilbijêre:',
    chooseVideoFileBtn: 'Pelê Vîdyoyê Hilbijêre (MP4/MOV)',
  },
  en: {
    brand: 'KurdSub Studio',
    navWorkspace: 'Studio',
    navStyle: 'Style Lab',
    navEditor: 'Cue Editor',
    navSamples: 'Samples',
    exportPrimaryBtn: 'Export Subtitles',
    heroHeading: 'YouTube Subtitle & Kurdish Translation Studio',
    heroSubheading:
      'Paste any YouTube URL or upload subtitles to translate accurately into Kurdish Sorani, Kurmanji, and 80+ global languages — with full font, size, and position control for long-form videos.',
    tabYoutube: 'YouTube URL',
    tabUploadSrt: 'SRT / VTT File',
    tabUploadAudio: 'Video / Audio (AI)',
    urlPlaceholder: 'Paste YouTube video link (https://youtube.com/watch?v=...)',
    fetchVideoBtn: 'Load Video',
    fetchingVideo: 'Loading...',
    pasteSrtPlaceholder: 'Paste SRT or VTT subtitle content here or choose a file...',
    loadSrtBtn: 'Parse Subtitles',
    uploadSrtFileLabel: 'Choose .SRT or .VTT file',
    uploadAudioHint: 'Upload any video or audio file (MP4/MOV/WebM/MP3/WAV up to 250MB / 2 hours) for playback and AI transcription.',
    transcribeAudioBtn: 'Upload Video / Audio (AI)',
    transcribingAudio: 'Transcribing...',
    sourceLanguageLabel: 'Video Source Track',
    targetLanguageLabel: 'Translate Into',
    engineLabel: 'Translation Engine',
    engineGemini: 'Gemini Context AI (Best for Kurdish)',
    engineGeminiDesc: 'Context-aware translation with clean Sorani & Kurmanji orthography',
    engineHybrid: 'Dual-Pass (Google NMT + Gemini Polish)',
    engineHybridDesc: 'Google Neural MT grounding refined by Gemini AI for zero errors',
    engineGoogle: 'Google Neural Translate',
    engineGoogleDesc: 'Fast direct neural translation across 80+ world languages',
    chunkSizeLabel: 'Batch Chunk Size (Long Videos)',
    translateAllBtn: 'Translate Subtitles',
    translatingBtn: 'Translating...',
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    retryFailedBtn: 'Retry Failed Chunks',
    styleSectionTitle: 'Subtitle Appearance',
    positionLabel: 'Vertical Position',
    posBottom: 'Bottom',
    posMiddle: 'Middle',
    posTop: 'Top',
    fontFamilyLabel: 'Font Family',
    fontSizeLabel: 'Font Size',
    verticalMarginLabel: 'Edge Margin',
    bgStyleLabel: 'Backdrop Style',
    bgPill: 'Soft Pill',
    bgBar: 'Cinema Bar',
    bgOutline: 'Outline Only',
    bgNone: 'None',
    bgOpacityLabel: 'Backdrop Opacity',
    textColorLabel: 'Text Color',
    bgColorLabel: 'Backdrop Color',
    bilingualToggle: 'Bilingual Overlay (Show Both)',
    boldToggle: 'Bold Weight',
    resetStyleBtn: 'Reset Defaults',
    editorTitle: 'Synced Cue Timeline & Editor',
    searchCuesPlaceholder: 'Filter subtitle lines...',
    autoScrollLabel: 'Auto-follow',
    emptyCuesTitle: 'No subtitles loaded yet',
    emptyCuesBody: 'Paste a YouTube link above or upload an SRT/VTT or audio file to begin.',
    samplesHeading: 'Quick-Start Demo Projects',
    exportModalTitle: 'Export Styled Subtitles',
    exportFormatLabel: 'Output Format',
    exportBilingualLabel: 'Export bilingual lines (Translation + Original)',
    downloadFileBtn: 'Download File',
    copyClipboardBtn: 'Copy Text',
    copiedLabel: 'Copied',
    closeBtn: 'Close',
    playLabel: 'Play',
    pauseVideoLabel: 'Pause',
    cuesCountLabel: 'cues',
    durationLabel: 'Duration',
    loadNextSegmentBtn: 'Next 45s Segment',
    youtubeFallbackNotice: 'Note: Full videos up to 2 hours are transcribed automatically all together in one pass, or you can import any SRT/VTT file.',
    maxScreenLabel: 'Max Screen',
    exitMaxScreenLabel: 'Exit Max Screen',
    transcribeFullVideoBtn: 'Complete Full Video (up to 2h)',
    stopTranscribeBtn: 'Stop Transcribing',
    pageLabel: 'Page',
    embedBlockedTitle: 'Video owner disabled playback on external websites',
    embedBlockedDesc: 'Subtitles are ready & synced — attach a local video file (MP4) here or watch on YouTube.',
    attachLocalVideoBtn: 'Attach Video File (MP4)',
    openOnYoutubeBtn: 'Open on YouTube',
    syncTimingLabel: 'Speech Sync',
    syncEarlierBtn: '-0.2s',
    syncLaterBtn: '+0.2s',
    captionSourceBadge: 'YouTube Captions · Translate Only',
    aiTranscribeBadge: 'AI Transcribed',
    skipBack10Label: 'Back 10 seconds (-10s)',
    skipForward10Label: 'Forward 10 seconds (+10s)',
    burnVideoSectionTitle: 'Download Video with Burned Subtitles (MP4)',
    downloadVideoBtn: 'Download Video + Subtitles (MP4)',
    burningVideoBtn: 'Rendering video with subtitles...',
    burnVideoAttachedHint: 'Video file ready to export with subtitles',
    burnVideoSelectHint: 'Attach the video file (MP4/WebM) or try direct stream export to burn subtitles into MP4:',
    chooseVideoFileBtn: 'Choose Video File (MP4/MOV)',
  },
};
