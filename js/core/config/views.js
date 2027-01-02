/**
 * core/config/views.js — routes, Mushaf type/paper choices, hadith grades,
 * theme palettes/shapes and the DEFAULT_SETTINGS tree.
 * (Split from core/config.js; re-exported by that facade so every existing
 * `.../config.js` import keeps working.)
 */

export const VIEWS = Object.freeze({
  HOME: 'home',
  LIBRARY: 'library',
  CATEGORY: 'category',
  MOOD: 'mood',
  FOCUS: 'focus',
  SEARCH: 'search',
  FAVORITES: 'favorites',
  COLLECTIONS: 'collections',
  COLLECTION: 'collection',
  STATISTICS: 'statistics',
  TASBIH: 'tasbih',
  // (2026-12-29) The memorisation door (views/hifz.js, lazy). The nav slot
  // called "Practise" opened the tasbih counter until this existed.
  HIFZ: 'hifz',
  PRAYER: 'prayer',
  QIBLA: 'qibla',
  CHECKLIST: 'checklist',
  QUIZ: 'quiz',
  CALENDAR: 'calendar',
  RAMADAN: 'ramadan',
  ZAKAT: 'zakat',
  AUDIO: 'audio',
  QURAN: 'quran',
  ROOTS: 'roots',
  HADITH: 'hadith',
  MUSHAF: 'mushaf',
  SETTINGS: 'settings',
  ABOUT: 'about',
  EDITOR: 'editor',
  // (v4.4)
  MUTASHABIHAT: 'mutashabihat',
  JOURNAL: 'journal',
  CERTIFICATE: 'certificate',
  // (v4.5.2)
  GARDEN: 'garden',
  // (v5.2.0) Ambient nightstand display (big next-prayer countdown).
  AMBIENT: 'ambient',
  // Kids mode home: big tiles, short surahs, stars (see views/kids.js).
  KIDS: 'kids',
  // (v5.3.0) Offline library: one-tap bulk download of every on-demand
  // text corpus for offline use (views/offline.js).
  OFFLINE: 'offline',
  TAJWEED_COURSE: 'tajweed-course',
  // (v5.17.192, C23) My notes: the private per-ayah notes list
  // (views/myNotes.js, lazy).
  MY_NOTES: 'my-notes',
});

export const DEFAULT_VIEW = VIEWS.HOME;

/**
 * (v5.17.347) Route aliases: names a reader will type or paste that were never
 * canonical route ids. The nav says "Azkar", a shared link says #/azkar, and
 * the screen that exists is #/library - so the address bounced to Home with a
 * "this link points nowhere" toast, while the app was handing out shareable
 * links for the same screen. An alias is not a redirect: the address the reader
 * used keeps working and the view they asked for opens.
 *
 * A target must be a real VIEWS value - tests/route-alias.test.js asserts it,
 * because an alias to a typo is a second way to break the same link.
 */
export const ROUTE_ALIASES = Object.freeze({
  azkar: VIEWS.LIBRARY,
  adhkar: VIEWS.LIBRARY,
});

/** The canonical view for whatever the address bar said. */
export function canonicalView(view) {
  return ROUTE_ALIASES[view] || view || DEFAULT_VIEW;
}

/**
 * Kids-mode scope (item 22, v5.2.65): while settings.kidsMode is on the
 * app is scoped to the Kids home plus the Tasbih counter. Every other
 * destination reroutes to Kids (reducer backstop in state/slices/shell.js;
 * tap paths explain themselves with a kids.blocked toast in
 * app/handlers/navigation.js) and the nav chrome offers only the
 * allowlist (ui/shell.js). Pure, so the reducer, the chrome and unit
 * tests share one answer.
 */
export const KIDS_ALLOWED_VIEWS = Object.freeze([VIEWS.KIDS, VIEWS.TASBIH]);

/**
 * (v5.10.1) Nightstand display modes: the prayer countdown (default),
 * a full-screen verse of the day, or a rotating short dhikr. Allowlisted
 * in sanitize.js; the ambient view owns the switcher.
 * (v5.17.55, item 8) + lamp: warm low-light recitation shelf with big
 * transport + sleep chip. Auto-advance stays off (no endless loop).
 */
export const AMBIENT_MODES = Object.freeze(['countdown', 'verse', 'dhikr', 'lamp']);

export function isKidsAllowedView(view) {
  return KIDS_ALLOWED_VIEWS.includes(view);
}

/**
 * (2027-01-02, Main) ONE PREDICATE, EVERYWHERE.
 *
 * Kids mode is on when a parent set it (settings.kidsMode) or when the reader is
 * on the Kids route for this visit (state.kidsSession). The fault that produced
 * this function was not one wrong reader - it was five readers, three of them
 * updated: the body class, the reroute hash, the file-import guard and the
 * surah-playback mirror still asked settings alone, so a route-armed visit
 * rendered with is-kids false and the CSS that depends on it did not apply.
 * Every reader calls this now, and a test fails if a file asks settings directly.
 */
export function isKidsActive(state) {
  return state?.settings?.kidsMode === true || state?.kidsSession === true;
}

export function resolveKidsView(view, kidsMode) {
  if (!kidsMode) return view;
  return isKidsAllowedView(view) ? view : VIEWS.KIDS;
}

/** Mushaf typeface choices. `family` feeds --font-arabic-mushaf directly. */
export const MUSHAF_FONTS = Object.freeze([
  {
    // (2026-12-28) THE FACE THE PRINT'S FIFTEEN LINES WERE CUT IN. It ships in the
    // Android build already (android/app/src/main/res/font, drawn by
    // MushafPage.kt) and the web now serves the same bytes: measured on page 538
    // at 360x800 it is the tightest of the three faces we have - its fifteen fills
    // run 0.823 to 0.985, median 0.925 - and it is the hand the reader already
    // reads in the app.
    id: 'hafs',
    name: { en: 'Uthmani Hafs (KFGQPC)', ar: 'حفص عثماني (المجمع)' },
    sub: { en: 'The face the print was set in', ar: 'الخط الذي طُبعت به الصفحة' },
    family: "'KFGQPC Hafs', 'Amiri Quran', 'Amiri', 'Traditional Arabic', serif",
  },
  {
    id: 'amiriQuran',
    name: { en: 'Amiri Quran', ar: 'أميري قرآن' },
    sub: { en: 'Traditional, Quran-specific Naskh', ar: 'نسخ تقليدي مخصص للمصحف' },
    // The stack is load-bearing, not a fallback of convenience. Amiri Quran has
    // no U+065E, and data/mushaf carries it once, at 2:156: the shipped page
    // draws that mark from Amiri in the next slot and a reader sees the right
    // mark in the wrong face. Cut the stack to a single family and the same
    // window becomes a .notdef box. If this ever needs tidying, the mark has to
    // move with it.
    family: "'Amiri Quran', 'Amiri', 'Traditional Arabic', serif",
  },
  {
    id: 'scheherazade',
    name: { en: 'Scheherazade New', ar: 'شهرزاد الجديد' },
    sub: { en: 'Closest free Naskh to Medina print', ar: 'أقرب خط حر لطبعة المدينة' },
    family: "'Scheherazade New', 'Amiri Quran', 'Traditional Arabic', serif",
  },
  {
    id: 'amiri',
    name: { en: 'Amiri', ar: 'أميري' },
    sub: { en: 'Classic Naskh typeface', ar: 'خط نسخ كلاسيكي' },
    family: "'Amiri', 'Traditional Arabic', serif",
  },
  // (2026-12-26) No 'system' entry. A device face varies by device, so the font
  // gate cannot cover it: it would ship a Qur'an surface nothing can verify.
  // That was decided when the coverage gate was built and never landed; it has
  // landed here. The named compromise is unchanged: page 24 at 2:156 draws
  // U+065E from Amiri because Amiri Quran has no glyph for it.
]);
// (2026-12-27) Scheherazade New, on measurement rather than taste. At page 538,
// 360x800, with the print's line breaks fixed, each face was sized so its
// WIDEST row exactly fills the 296px measure and the rest of the page measured
// against that size: Scheherazade's median row fills 0.873 of the measure and
// its worst 0.702, Amiri 0.867/0.699, Amiri Quran identical to Amiri to three
// decimals (they are one option, not two), Hafs 0.841/0.663, Noto Naskh 0.834/
// 0.693. Every face needs 12.7-13.7px to fill its widest row, so the row never
// constrains the size; what separates them is how much of the remaining rows'
// width has to be paid in inter-word space, and Scheherazade pays least.
// (2026-12-28) THE DEFAULT FACE IS THE ONE THE PRINT'S LINES WERE CUT IN, and it
// is the hand the Android build already draws with. Measured on page 538 at
// 360x800 it is also the tightest of the faces we ship (fifteen fills 0.823 to
// 0.985, median 0.925 against Scheherazade's 0.757 low), so the page needs less
// space added to fill its measure than it did in the old default.
// (2026-12-29) THE FACE TEST, MEASURED ON THE RENDERED ROW. The question was
// whether a narrower naskh face can hold 22px with the print's own line breaks in
// our 344 measure at 360 wide. Each face was set with those breaks at 22px and its
// widest row measured; the largest size that fits is MEASURE/widest x 22.
//   page 339: hafs 324px (fits, largest 23.36) | amiriQuran and amiri 357px
//             (largest 21.20) | scheherazade 364px (largest 20.79)
//   page 538: hafs 400px (largest 18.92) | amiriQuran and amiri 416px (18.19) |
//             scheherazade 454px (16.67)
// So the face we already ship is the narrowest of the four and the only one that
// holds 22 on page 339, and none of them holds 22 on page 538, where the print's
// glyph font itself caps at 20.42. Normalised per em, page 538's widest row is
// 16.84 against page 339's 16.02 in the glyph font (5% apart, as a print setting
// one size per page produces) and 18.18 against 14.73 in the KFGQPC text face
// (23%, which is the face's metrics and not our line division). No face change
// buys the type.
export const DEFAULT_MUSHAF_FONT = 'hafs';

/**
 * (2026-12-26) The surah reader's face, from the typeface the reader chose.
 *
 * The setting reached the mushaf page and nothing else: the reader's Arabic came
 * from a static `--font-arabic-quran` token in variables.css that no JavaScript
 * wrote, so at the default alone the page drew Amiri Quran and the reader drew
 * Amiri, and a reader who picked Scheherazade still got Amiri.
 *
 * Amiri Quran is deliberately NOT a reader face. It has no U+065E, and
 * data/quran carries that mark in 96 of its 114 files - a reader drawing it
 * would lose a mark on real Qur'an text. So a reader who chose Amiri Quran on
 * the page gets Amiri here, which covers the whole corpus, and the setting says
 * so rather than swapping the face in silence.
 */
export function readerQuranFontFamily(mushafFontId) {
  if (mushafFontId === 'scheherazade') return "'Scheherazade New'";
  return "'Amiri'";
}

/**
 * (v5.17.16) Typeface choice for the ARABIC READING TEXT — the adhkar, the
 * dua cards, the reader, the tasbih stage. Until now Arabic text outside the
 * Mushaf was locked to one Amiri-first stack, so a reader who prefers a
 * Medina-print Naskh or a modern face had no way to choose.
 *
 * Two deliberate constraints:
 *
 *  1. **Zero new bytes.** Every family here is already bundled (Amiri, Amiri
 *     Quran, Scheherazade New — all OFL, already in APP_SHELL) or is the
 *     device's own font. Shipping a new typeface would cost install size on
 *     a 3G phone for a preference.
 *  2. **The Mushaf is NOT affected.** The mushaf keeps its own separate font
 *     preference (`mushafPrefs.font`) and always sets --mushaf-font-family,
 *     so this choice can never disturb a page of the Qur'an.
 *
 * The default reproduces the previous hard-coded stack exactly, so an upgrade
 * changes nothing for anyone who does not touch the setting.
 */
export const ARABIC_TEXT_FONTS = Object.freeze([
  {
    id: 'amiri',
    name: { en: 'Amiri (default)', ar: 'أميري (الافتراضي)' },
    sub: {
      en: 'Classic Naskh — warm, round, highly readable',
      ar: 'نسخ كلاسيكي — دافئ ومريح للقراءة',
    },
    family:
      "'Amiri', 'Traditional Arabic', 'Scheherazade New', 'Noto Naskh Arabic', 'Times New Roman', serif",
  },
  {
    id: 'amiriQuran',
    name: { en: 'Amiri Quran', ar: 'أميري قرآن' },
    sub: {
      en: 'The Mushaf’s own Naskh, for dhikr that sits beside the Qur’an',
      ar: 'نسخ المصحف نفسه، للأذكار المجاورة للقرآن',
    },
    family: "'Amiri Quran', 'Amiri', 'Traditional Arabic', serif",
  },
  {
    id: 'scheherazade',
    name: { en: 'Scheherazade New', ar: 'شهرزاد الجديد' },
    sub: {
      en: 'Closest free Naskh to the Medina print',
      ar: 'أقرب خط نسخ حر إلى طبعة المدينة',
    },
    family: "'Scheherazade New', 'Amiri Quran', 'Traditional Arabic', serif",
  },
  {
    id: 'system',
    name: { en: 'Device font', ar: 'خط الجهاز' },
    sub: {
      en: 'Your device’s own Arabic face — the clean, modern look',
      ar: 'الخط العربي في جهازك — مظهر حديث نظيف',
    },
    family:
      "system-ui, -apple-system, 'Segoe UI', 'Noto Naskh Arabic', 'Geeza Pro', 'Al Bayan', 'Damascus', sans-serif",
  },
]);

/**
 * The faces offered for Qur'an text — the reader's own row.
 *
 * Separate from ARABIC_TEXT_FONTS on purpose: that list may include the device
 * font, because the adhkar, the dua cards and the tasbih do not carry the
 * Qur'an's marks. This one may not. A face belongs here only if it is one we
 * ship and have measured, and only if every codepoint data/quran uses is in its
 * cmap — tests/quran-face-coverage.test.js is the gate, and it reads the
 * coverage artifact rather than the font files.
 *
 * Amiri Quran is NOT here. Its cmap has no U+065E, which data/quran uses 1,807
 * times in 1,241 of 6,350 verses; the option's stack hid it by drawing the mark
 * from Amiri in the next slot down. The mushaf page still uses it, where the
 * corpus carries that mark once and every mushaf-only mark is in the face.
 *
 * Neither is the device font: nothing can say whether a device face can set
 * those marks, so nothing can offer it for this text.
 *
 * The same dua text sets in 237 glyphs in Scheherazade New and 232 in a device
 * face: the device face composes five marks into their bases. That composition
 * is harmless on text with no Qur'an marks and is the same mechanism that
 * decides whether a mark survives on text that has them. It is why the device
 * face is offered for the adhkar and never for this text - not distrust of the
 * reader's phone, but a difference we can measure here and cannot measure there.
 *
 * CHECKED OUTSIDE THIS REPO (2026-12-26, Main's competitive pass, its report
 * 344): quran.com offers a general Arabic reading face and does not offer a
 * device face for the page either. That is not why the split is right - the
 * coverage gate is - but a decision that has been checked against what the
 * strongest app in the category does is worth more than one that has only been
 * reasoned about, and this is where a later reader will look for it.
 */
export const QURAN_TEXT_FONTS = Object.freeze([
  {
    id: 'amiri',
    name: { en: 'Amiri', ar: 'أميري' },
    sub: {
      en: 'Classic Naskh, and the face the reader draws in today',
      ar: 'نسخ كلاسيكي، وهو الخط الذي يرسمه القارئ اليوم',
    },
    // ONE family, and no fallback behind it. That is the rule for this row: a
    // stack with a second face in it can draw a mark the first one lacks, at a
    // different weight and position, and nobody sees it happen. Amiri Quran's
    // stack did exactly that for U+065E for months. If a face here cannot draw
    // a codepoint the corpus uses, tests/quran-face-coverage.test.js says so
    // before it ships.
    family: "'Amiri'",
  },
  {
    id: 'scheherazade',
    name: { en: 'Scheherazade New', ar: 'شهرزاد الجديد' },
    sub: {
      en: 'Closest free Naskh to the Medina print',
      ar: 'أقرب خط نسخ حر إلى طبعة المدينة',
    },
    family: "'Scheherazade New'",
  },
]);
export const DEFAULT_ARABIC_TEXT_FONT = 'amiri';

/** Mushaf "paper" color themes — independent of the app's light/dark theme,
 *  the way a physical Mushaf's paper stays the same regardless of the room
 *  lighting. Each defines the page background, ink (text) color, a border
 *  tone, and whether it reads as a "dark" surface (for the page frame). */
export const MUSHAF_PAPERS = Object.freeze([
  {
    id: 'ivory',
    name: { en: 'Ivory', ar: 'عاجي' },
    bg: '#FBF6E9',
    ink: '#2B2517',
    border: '#E4D9B8',
    dark: false,
  },
  {
    id: 'sepia',
    name: { en: 'Sepia', ar: 'بني داكن' },
    bg: '#F1E4C6',
    ink: '#3B2C15',
    border: '#D7BE8C',
    dark: false,
  },
  {
    id: 'parchment',
    name: { en: 'Parchment', ar: 'رَقّ قديم' },
    bg: '#EFE6D3',
    ink: '#332B1C',
    border: '#CBB98F',
    dark: false,
  },
  {
    id: 'white',
    name: { en: 'Pure White', ar: 'أبيض' },
    bg: '#FFFFFF',
    ink: '#1A1A1A',
    border: '#E2E2E2',
    dark: false,
  },
  {
    id: 'madinah',
    name: { en: 'Madinah Green', ar: 'أخضر مدني' },
    bg: '#FDFDF6',
    ink: '#1C1A12',
    border: '#1E7A5A',
    dark: false,
  },
  {
    id: 'cream',
    name: { en: 'Cream (Indo-Pak)', ar: 'كريمي' },
    bg: '#F7E6A2',
    ink: '#2A2114',
    border: '#B98A1D',
    dark: false,
  },
  {
    id: 'royal-black',
    name: { en: 'Black & Gold', ar: 'أسود وذهبي' },
    bg: '#101010',
    ink: '#EDE6D0',
    border: '#6B5A2E',
    dark: true,
  },
  {
    id: 'mint',
    name: { en: 'Mint', ar: 'نعناعي' },
    bg: '#EEF6EF',
    ink: '#1D3324',
    border: '#CADFCD',
    dark: false,
  },
  {
    id: 'rose',
    name: { en: 'Rose', ar: 'وردي' },
    bg: '#FBEEEE',
    ink: '#3A1E1E',
    border: '#E7CACA',
    dark: false,
  },
  {
    id: 'night',
    name: { en: 'Night', ar: 'ليلي' },
    bg: '#1B2420',
    ink: '#DCE6DD',
    border: '#33413A',
    dark: true,
  },
  {
    id: 'amoled',
    name: { en: 'True Black', ar: 'أسود نقي' },
    bg: '#000000',
    ink: '#D8D2BE',
    border: '#232323',
    dark: true,
  },
]);
export const DEFAULT_MUSHAF_PAPER = 'ivory';

export const GRADES = Object.freeze([
  'Quran',
  'Sahih',
  'Hasan',
  'Daif',
  'Athar',
  'Custom',
  'Unknown',
]);

export const GRADE_LABELS = Object.freeze({
  Quran: { en: "Qur'an", ar: 'قرآن' },
  Sahih: { en: 'Authentic', ar: 'صحيح' },
  Hasan: { en: 'Good', ar: 'حسن' },
  Daif: { en: 'Weak', ar: 'ضعيف' },
  Athar: { en: 'Narration', ar: 'أثر' },
  Custom: { en: 'Scholarly Note', ar: 'ملاحظة علمية' },
  // (2026-12-30) 'Unverified' described the narration, which is a claim about
  // the du'a. This describes our record: the card carries no grade, and the
  // narration is not thereby doubted.
  Unknown: { en: 'No grade given', ar: 'بدون حكم' },
});

export const PALETTES = Object.freeze([
  {
    id: 'emerald',
    name: { en: 'Emerald', ar: 'زمردي' },
    primary: '#0F766E',
    accent: '#10B981',
    primaryDark: '#55a77c',
    accentDark: '#d5b65f',
  },
  {
    id: 'sapphire',
    name: { en: 'Sapphire', ar: 'ياقوتي أزرق' },
    primary: '#1D4ED8',
    accent: '#60A5FA',
    primaryDark: '#78aef2',
    accentDark: '#a9c9f6',
  },
  {
    id: 'royal',
    name: { en: 'Royal Purple', ar: 'بنفسجي ملكي' },
    primary: '#6D28D9',
    accent: '#A78BFA',
    primaryDark: '#c0a6ef',
    accentDark: '#d7c6f5',
  },
  /* amber's primary is amber-800 (not -700): it is used as TEXT on
     surface-alt chips, and amber-700 measured 4.36:1 there — under AA.
     Same fix as ivory below; picked by scripts/css-contrast-audit.mjs. */
  {
    id: 'amber',
    name: { en: 'Amber', ar: 'كهرماني' },
    primary: '#92400E',
    accent: '#FBBF24',
    primaryDark: '#f0b85d',
    accentDark: '#f4cf7b',
  },
  {
    id: 'slate',
    name: { en: 'Slate', ar: 'رمادي' },
    primary: '#334155',
    accent: '#94A3B8',
    primaryDark: '#aab6c4',
    accentDark: '#d0d8e1',
  },
  {
    id: 'rose',
    name: { en: 'Rose', ar: 'وردي' },
    primary: '#BE123C',
    accent: '#FB7185',
    primaryDark: '#ee8cab',
    accentDark: '#f2b1c4',
  },
  {
    id: 'forest',
    name: { en: 'Forest', ar: 'أخضر غابي' },
    primary: '#14532D',
    accent: '#4ADE80',
    primaryDark: '#73c28e',
    accentDark: '#a4d7b2',
  },
  {
    id: 'ocean',
    name: { en: 'Ocean', ar: 'محيطي' },
    primary: '#0369A1',
    accent: '#38BDF8',
    primaryDark: '#70b5db',
    accentDark: '#a6d2e9',
  },
  // #111827 mixed 50% with white for the dark-theme primary-text token and
  // landed at 4.43:1 on --color-surface-alt (#202923) — a serious AA failure
  // the project forbids. #1a2338 keeps the same near-black navy identity and
  // clears it at 4.75:1.
  {
    id: 'midnight',
    name: { en: 'Midnight', ar: 'ليلي' },
    primary: '#1a2338',
    accent: '#6B7280',
    primaryDark: '#9eabbc',
    accentDark: '#c3ccd7',
  },
  /* ivory's primary is stone-600 (not -500): it is used as TEXT on
     surface-alt chips, and stone-500 measured 4.17:1 there — under AA.
     Picked by scripts/css-contrast-audit.mjs. */
  {
    id: 'ivory',
    name: { en: 'Ivory', ar: 'عاجي' },
    primary: '#57534E',
    accent: '#A8A29E',
    primaryDark: '#c1b9af',
    accentDark: '#ddd3c8',
  },
  /* (v5.2.75, UX-06) True Black room for OLED night reading: pure-black
     surfaces (see variables.css [data-palette='amoled']), forced to dark
     mode in applyTheme. The brand primary reuses emerald-700 so both AA
     contrast gates keep passing unmodified. */
  {
    id: 'amoled',
    name: { en: 'True Black', ar: 'أسود نقي' },
    primary: '#0F766E',
    accent: '#D4BD77',
    primaryDark: '#55a77c',
    accentDark: '#d5b65f',
  },
]);

export const SHAPES = Object.freeze([
  { id: 'soft', name: { en: 'Soft', ar: 'ناعم' }, radius: '12px' },
  { id: 'rounded', name: { en: 'Rounded', ar: 'مدور' }, radius: '20px' },
  { id: 'pill', name: { en: 'Pill', ar: 'كبسولي' }, radius: '9999px' },
  { id: 'square', name: { en: 'Square', ar: 'مربع' }, radius: '0px' },
  { id: 'material', name: { en: 'Material', ar: 'مادي' }, radius: '8px' },
  { id: 'elegant', name: { en: 'Elegant', ar: 'أنيق' }, radius: '16px' },
  { id: 'compact', name: { en: 'Compact', ar: 'مضغوط' }, radius: '6px' },
  { id: 'comfortable', name: { en: 'Comfortable', ar: 'مريح' }, radius: '18px' },
]);

export const THEME_MODES = Object.freeze(['light', 'dark', 'auto']);

// (v5.17.211, C31) 12/24-hour clock display. 'device' follows the
// device/browser locale (resolved at render time, see resolveHour12 in
// domain/prayer.js); '12h' and '24h' pin it. Alert scheduling compares
// raw "HH:MM" and is untouched by this display-only setting.
export const CLOCK_FORMATS = Object.freeze(['device', '12h', '24h']);

/**
 * (v5.17.193, C25) Listen speeds. Four rungs, no free slider: a narration
 * rate is a preference, not a mixing desk, and a fixed set keeps the saved
 * value valid across releases (the sanitizer allowlists exactly these).
 */
export const SPEECH_RATES = Object.freeze([0.75, 0.85, 1, 1.15]);
export const DEFAULT_SPEECH_RATE = 0.85;

export const DEFAULT_SETTINGS = Object.freeze({
  language: 'en',
  themeMode: 'light',
  // (v5.17.211, C31) see CLOCK_FORMATS above. Display-only.
  clockFormat: 'device',
  palette: 'emerald',
  shape: 'rounded',
  fontScale: 1,
  arabicFontScale: 1,
  // (v5.17.16) Arabic reading-text typeface. Default reproduces the
  // previously hard-coded Amiri stack, so upgrading changes nothing.
  arabicFont: 'amiri',
  quranFont: 'amiri',
  // (v5.17.147, C01) global-search scope: the whole library + Qur'an +
  // tafsir corpora ('all') or only the saved subset — favorites and
  // collection items ('saved'). Restored across navigation like any pref.
  searchScope: 'all',
  reduceMotion: false,
  highContrast: false,
  // (v5.2.59) dyslexia-friendly reading (legible stack + wider spacing)
  // and roomier long-form rhythm (WCAG 1.4.12 minima on text blocks).
  dyslexiaFriendly: false,
  roomySpacing: false,
  // Elderly one-tap mode: XL type + 52px targets via body.is-elder.
  // Enabling also bumps the two font scales once (kept afterwards — the
  // sliders stay the source of truth, the toggle only styles + presets).
  elderMode: false,
  // (v5.11.0 C) follow-gap telemetry: opt-in, local-only measurement of
  // recitation-advance → on-screen-follow delay (see services/gapTelemetry.js).
  gapTelemetry: false,
  // Kids mode: the app skins down to the Kids home (big tiles, short
  // surahs, stars). Parents toggle it in Settings; kids leave via the
  // hold-to-exit button (2s press).
  kidsMode: false,
  // Home panel order (null = book order) + per-panel hides. Unknown ids
  // are ignored at render time so newer-version backups can't blank Home.
  homeOrder: null,
  hiddenHome: {},
  // (v5.17.56, merged-plan item 9) calm dismissal memory for the three
  // below-fold home invitations: { [inviteId]: 'YYYY-MM-DD' } stamped on
  // dismiss. A stamp hides its card for that day only (reloads included);
  // the next trigger day starts clean. Sanitized like everything else.
  dismissedInvites: {},
  // (v5.17.207, C30 B) true once the one-time persistent-storage request has
  // been made on this device (stamped BEFORE asking, so it never asks twice).
  persistAsked: false,
  // (v5.2.54) quick-tile order (null = usage-driven) + per-tile hides.
  quickOrder: null,
  hiddenQuick: {},
  // (v5.3.0) Offline-library completion registry: { [groupId]: { done,
  // total, at } } — explicit bulk downloads only (browsing warms the same
  // cache untracked). Sanitized like everything else in settings.
  offline: {},
  // (v5.3.0) Offline-library compression: fetch data JSON as sibling
  // .json.gz (built at packaging) and cache the small bytes. Saves
  // ~120MB disk + transfer at the cost of gunzip CPU per file open.
  // (PERF-01B, v5.17.8) used to default ON for fresh installs: the 9 catalog
  // libraries measure 2.32MB raw vs 425KB gzipped (5.5x), and the fetch path
  // falls back to plain JSON transparently. (v5.17.297) now defaults OFF,
  // because the sibling files are not in the repo: `.gz` is gitignored, so
  // the deployed host has none and every data fetch paid a 404 first. Pages
  // also compresses at transport (content-encoding: gzip on a plain .json,
  // 186,751 bytes -> 53,117), so the probe bought nothing where it shipped.
  // Measured on the served v5.17.296: 23 requests, each a 9,379-byte 404,
  // about 211KB before any real data. Stored prefs are untouched — an
  // explicit true stays true (sanitize preserves it).
  compressedDownloads: false,
  // (v5.17.17) See sanitize.js: default-ON so the "works offline" claim in
  // About is true on a first visit, not after the reader finds the Offline
  // screen. Set false to opt out entirely.
  offlineEssentialsAuto: true,
  // (v5.17.31) Install-prompt deferral memory { at, count }: the last
  // "not now" stamp plus how many times the offer was deferred. Persisted
  // (sanitized in sanitize.js) so the re-offer cooldown survives reloads —
  // the ephemeral install slice deliberately cannot remember this.
  installDeferral: { at: null, count: 0 },
  soundEnabled: true,
  hapticsEnabled: true,
  // (v5.17.193, C25) The Listen (text-to-speech) voice and speed. An empty
  // voiceURI means "the first Arabic voice this device has"; the saved URI
  // is validated against the LIVE voice list at use time, so a voice
  // uninstalled since the pick falls back instead of leaving Listen dead.
  voiceURI: '',
  voiceRate: 0.85,
  // v3.14 Phase C: optional soft sounds — off by default (the owner-facing
  // rule from the Tier-2 sound-design item: opt-in, never imposed).
  pageTurnSound: false,
  khatmaChimeSound: false,
  // (v5.17.347) Off for a new install, on the reader and everywhere else these
  // two reach: a Latin pronunciation guide and a translation under the first
  // ayah are neither the Qur'an nor the paper, and Ahmed's instruction is that
  // the Qur'an is what you see. A reader who wants them turns them on - from the
  // reader's own layer, one tap away - and the choice is stored.
  showTransliteration: false,
  showTranslation: false,
  // (v5.0.0) Hadith reader display: the Arabic text toggle (the English
  // one is showTranslation above — shared with the azkar cards).
  showHadithArabic: true,
  // (v4.6.0) Tajweed rule preferences: which rules are ON (all by default)
  // and each family's color. Empty object = the standard chart exactly.
  tajweedPrefs: {},
  tajweedConvention: 'dar-al-maarifah',
  // (v5.17.19) 'guided' walks the stages in order; 'open' lets a reader jump
  // straight to any session. A preference, never a capability gate — and
  // switching between them must not touch progress.
  tajweedPathMode: 'guided',
  // v3.15: which Qur'an translation edition both readers show. Allowlist-
  // sanitized (garbage/unknown → en-sahih); overlay files load lazily.
  quranTranslation: 'en-sahih',
  // (v4.4) Compare view: the SECOND translation edition shown beneath the
  // primary one in the classic reader (null = compare off). Same allowlist.
  quranTranslationB: null,
  // (v5.2.78, UP-06) third edition: a second compare line. Null = off.
  // Excludes primary + B + inline at render time; sanitizer allowlists.
  quranTranslationC: null,
  // Second tafsir source shown beneath the active tab in the ayah study
  // panel (null = single source). Edition id, validated against the loaded
  // catalog at render time — a stale id simply renders nothing.
  tafsirCompareB: null,
  // (v5.2.78, UP-06) third tafsir source (null = off). Excludes the active
  // tab + B at render time.
  tafsirCompareC: null,
  // (v4.4) Tasbih milestone haptic/audible ping every N counts (0 = off).
  tasbihMilestone: 0,
  // (v4.4, restored v5.2.30) Verse-of-the-day theme bias: the Home verse
  // card prefers items about this theme ('any' = the unfiltered pool).
  // Allowlisted in sanitize.js against the same six ids.
  dailyAyahTheme: 'any',
  // (v4.4) The name printed on memorization certificates.
  profileName: '',
  autoAdvanceFocus: true,
  // Hidden compatibility marker: before v5.17.82 the shipped default was
  // false, so a persisted false without this marker is treated as the old
  // default during restore. Once the person changes the control, the marker
  // becomes true and their explicit preference is preserved.
  autoAdvanceFocusExplicit: false,
  dailyGoal: 100,
  // (v5.2.48) accordion memory — the open settings section slug (see
  // settingsSectionIds in views/settings.js), or null for the default
  // section. Deep links (#/settings/<slug>) override it per visit.
  settingsSection: null,
  reciter: 'ar.alafasy',
  // (v5.10.5) Playback mode for plain play taps (surah tiles, player):
  // 'ayah' = verse-by-verse engine (highlight follow, repeat, compare,
  // echo), 'surah' = one continuous file per surah (zero gaps by
  // construction, 312 voices). Study actions (recite-from-here, ranges,
  // drills) always use the ayah engine — they cannot work on a file.
  // (v5.10.7) Default 'surah': one request, zero handoffs, every voice.
  // Ayah-level features stay one toggle tap away in both players.
  reciteMode: 'surah',
  // Compare-two-reciters: voice B + whether new sessions start in compare
  // mode (each ayah with A, then the same ayah with B). Null = no B voice.
  reciterB: null,
  reciterCompare: false,
  // Desktop side rail collapsed to icon-only mode (hamburger toggle).
  navCollapsed: false,
  // (v5.0.0) Card counting feedback: vibration (hapticsEnabled above),
  // tick sound (soundEnabled above), and the tap ripple.
  tapRipple: true,
  // (v5.0.0) Global card-field visibility defaults — which JSON fields a
  // dhikr card shows. Per-library (banner) toggles in contentPrefs
  // override these; absent = visible (v4 behavior).
  cardFields: {
    transliteration: true,
    translation: true,
    virtues: true,
    reference: true,
    grade: true,
    notes: true,
  },
  // (v4.5.2) In-place content management, applied ON TOP of the immutable
  // bundled libraries: per-item hide / reorder / target overrides and
  // per-section hide. The data files never change — these are the user's
  // own preferences layered over them, so the same rules render for
  // everyone else. Persisted with settings; strictly sanitized on restore.
  // (v5.0.0) Extended into the full four-level authority: field edits,
  // true deletes, additions, renames, ordering, field visibility.
  contentPrefs: {
    hiddenItems: {}, // { itemId: true }
    hiddenCategories: {}, // { categoryId: true }
    hiddenLibraries: {}, // { libraryId: true } — banner-level hide
    targetOverrides: {}, // { itemId: n } — repetitions override
    orderOverrides: {}, // { categoryId: [itemId, ...] } — card order
    categoryOrderOverrides: {}, // { libraryId: [categoryId, ...] } — section order
    libraryOrderOverrides: null, // [libraryId, ...] | null — banner order
    deletedItems: {}, // { itemId: true } — TRUE delete (restorable)
    deletedCategories: {}, // { categoryId: true } — TRUE delete (restorable)
    deletedLibraries: {}, // { libraryId: true } — TRUE delete (restorable)
    itemOverrides: {}, // { itemId: { field: value } } — full card field edits
    categoryOverrides: {}, // { categoryId: { name, description, icon, color } }
    libraryOverrides: {}, // { libraryId: { name, description } }
    addedItems: {}, // { categoryId: [normalizedItem, ...] } — user cards in ANY section
    addedCategories: {}, // { libraryId: [normalizedCategory, ...] } — user sections in ANY library
    libraryFieldToggles: {}, // { libraryId: { field: bool } } — banner-level field visibility
    // (v5.0.0) The Ahadeeth tab gets the same authority, over its own
    // lazy-loaded corpus (books + individual hadiths).
    hadithPrefs: {
      hiddenBooks: {}, // { bookId: true }
      deletedBooks: {}, // { bookId: true } — TRUE delete (restorable)
      orderBooks: [], // [bookId, ...] — display order
      hiddenHadiths: {}, // { 'bookId:n': true } — hidden individual hadiths
    },
  },
  // Full-surah audio player preferences. moshafId points into the
  // bundled reciters catalog (data/reciters.json) or a custom entry below.
  // ayahFollow: continuous recitation keeps the view synced — highlight
  // + auto-scroll (classic reader) and page flips (Mushaf). Persisted so
  // "I read with my eyes on the page" survives reloads.
  audio: {
    moshafId: null,
    rate: 1,
    repeat: 'off',
    ayahFollow: true,
    ayahRepeat: 1,
    verseRate: 1,
    // (2026-12-31, Main) WHICH VERSE-VOICE NOTICE THE READER HAS ALREADY BEEN TOLD, as
    // `kind:chosenId:voiceId`. It lives with the audio prefs so it persists with them, and a notice
    // is news when the pair changes and not news again after. Null means nothing has been said yet.
    verseVoiceNoticeSeen: null,
    echoPauseMs: 8000,
    fileVolume: 1,
    // (v5.15.0, V5) verse-session base loudness. The sleep fade multiplies
    // on top (fade owns the curve); the slider yields while sleep is armed.
    verseVolume: 1,
    // (v5.17.4xx) audio IDB budget in MiB (50–500) — null means NO LIMIT.
    // It defaulted to 200 here as well as in the store, so the switch would
    // have opened ON at a number the reader never chose: the same fault one
    // layer up from the one this batch fixes.
    audioCacheMB: null,
  },
  // User-added reciters: [{ id, nameEn, nameAr, rewaya, server }]. Lets a
  // person wire in ANY server following the 001.mp3..114.mp3 pattern.
  customReciters: [],
  prayer: {
    method: 'MWL',
    asr: 'Standard',
    latitude: null,
    longitude: null,
    timezone: null,
    locationName: '',
    // (v5.2.77, UP-03) GPS fix accuracy in meters (null = manual/unknown).
    locationAccuracy: null,
    // (v5.17.144) CITY_PRESETS id when the location came from the
    // directory; null for GPS / free-text entries.
    cityId: null,
    // Smart Prayer Alerts: per-prayer toggle + a selectable alert tone.
    // Alerts are computed against *today's actual* prayer times (not a
    // fixed clock time), so they stay correct as sunrise/sunset drift
    // through the year without the user ever touching a setting.
    alerts: { fajr: false, sunrise: false, dhuhr: false, asr: false, maghrib: false, isha: false },
    alertSound: 'chime',
    adhanMode: 'adhan', // v3.8: 'adhan' (real call) | 'tone' (synthesized) | 'off'
    // Alert loudness: day volume + an optional quiet-hours window (default
    // 22:00–06:00) at its own lower volume — Fajr without waking the house.
    adhanVolume: 80,
    quietEnabled: false,
    quietStart: '22:00',
    quietEnd: '06:00',
    quietVolume: 30,
    // (v5.2.75, UP-04) quiet hours cancel alerts outright. Off by default.
    quietCancels: false,
    // (v5.10.1) nightstand display mode: 'countdown' | 'verse' | 'dhikr'.
    ambientMode: 'countdown',
    // (v5.2.75, UP-06) manual minute offsets per prayer (−60..60).
    offsets: {},
    // (v5.10.1) iqama waits: minutes after adhan per fard prayer (0..60,
    // zeros dropped). Display-only congregational help — never shifts the
    // computed times or the alert schedule, only annotates each row.
    iqama: {},
    // Ramadan fasting alerts: Suhoor fires N minutes before Fajr (the offset,
    // in minutes), Iftar fires exactly at Maghrib. They only ever fire on
    // days that are actually in Ramadan (checked via the Hijri calendar at
    // notification time), so they can stay enabled year-round harmlessly.
    ramadanAlerts: { suhoor: false, iftar: false, suhoorOffset: 30 },
    // (v4.4) Traveler mode: informational Qasr/Jam' guidance in the Prayer
    // view and a badge on the worship checklist. Never changes the fard log
    // or computed times — it annotates, it does not judge.
    travelerMode: false,
  },
  // (v4.4) Jumu'ah reminder — Friday morning nudge for Surah Al-Kahf and
  // extra salawat. Weekday-gated in the notification scheduler.
  jumuahReminder: { enabled: false, time: '09:00' },
  // (v4.4) Daily verse as an OS notification (theme-biased like the home
  // card; the body carries the ayah text when the corpus is loaded).
  dailyVerseNotification: { enabled: false, time: '08:00' },
  // (v4.4) Zakat al-Fitr reminder — fires on 28 Ramadan each year.
  zakatFitrReminder: false,
  // (v5.17.188) Adhkar window reminders — opt-in morning/evening toggles
  // plus a lead time (0/15/30/60 min after the window starts).
  adhkarReminders: { morning: false, evening: false, lead: 30 },
  // Mushaf reading & study preferences — separate from the general app
  // theme, exactly like a real Mushaf's paper looks the same in every room.
  mushafPrefs: {
    font: DEFAULT_MUSHAF_FONT,
    paper: DEFAULT_MUSHAF_PAPER,
    fontScale: 1, // 0.6 .. 2.2 (v4.5 widened for pinch/ctrl+wheel zoom)
    // (v5.9.0) fullscreen fit mode: true = auto-fit fills the page
    // (the engine owns the scale); false = manual zoom, the slider /
    // pinch / ctrl+wheel own it and the text column scrolls. Flipped
    // off automatically the first time the person zooms in fullscreen.
    autoFit: true,
    lineSpacing: 1, // 0.85 .. 1.3 multiplier on the base 2.35 line-height
    pageFlipAnimation: true,
    // (2026-12-28, 5.17.377) The print's justification: the row is stretched at
    // the joins with kashida instead of spending the measure on spaces. On by
    // default because it is what makes the page the print's page; a reader who
    // wants the plain letterforms can turn it off and get the row's natural
    // width with the spaces doing the justifying.
    kashida: true,
    // (2026-12-27) The printed-page facsimile, as a MODE a reader can ask for.
    // Off by default: the owner read the reproduced plate and called it a copy
    // of poor quality, and the brief is now the print's DATA (its letterforms,
    // its line and verse divisions, its marks) rather than its paper. A reader
    // who memorised from that exact print can still ask for that page, so the
    // work is kept rather than deleted - it is a mode, not a mistake.
    wordByWordStudy: true, // tap a word for grammar/i'rab/sarf/meaning
    wordUnderline: false, // study cue: opt-in, never drawn on a fresh install
    tajweedColoring: false, // color-code Qalqalah/Ghunnah/Madd/etc. — off by default so first-time readers see plain text
    tajweedUnderlines: true, // non-color cue: distinct underline per tajweed family (toggleable for a plain page)
    bismillahStyle: 'auto', // v3.7: 'auto' (paper-contrast ink) | 'gold' | 'accent' — no 'hidden': omitting the Bismillah normalizes a textless page
    defaultTafsir: 'muyassar',
    // (v4.4) The translation tray under the Mushaf page: a strip of this
    // page's ayah translations for people who read the Arabic page and
    // glance below for meaning — the Mushaf-side counterpart of the classic
    // reader's inline translations, so BOTH reading views expose it.
    translationPanel: false,
    // (v4.5) Two-page facing spread — only ever takes effect on wide
    // viewports (services/mushaf.js mushafSpreadActive gates on
    // matchMedia min-width 900px), so phones stay single-page regardless.
    spread: true,
  },
});
