import { resolveConventionSites } from './tajweedSites.js';
/**
 * tajweed.js
 * A deterministic Tajweed (recitation-rule) classifier that runs directly
 * against this app's own Uthmani text. Character-index alignment between
 * this app's text and any pre-computed third-party annotation set turned
 * out to drift by the time you reach surah 2 (different tatweel/sukun
 * glyph choices, Basmala-prefixed ayah-1 offsets, ~17% mismatch at full-
 * Quran scale when checked) — unacceptable for a feature whose entire
 * point is showing someone exactly which letter to pronounce how. Instead
 * every rule below is derived mechanically from the diacritics and letters
 * already in the text, so a rule can only ever be "wrong" the same way a
 * bug in this file would be wrong — never misaligned.
 *
 * This covers the rules that are true local (or one-word-lookahead)
 * patterns: hamzat al-wasl, lam shamsiyyah, qalqalah, ghunnah, the noon
 * sakinah / tanween family (idgham/ikhfa/iqlab), the meem sakinah family
 * (izhar/idgham/ikhfa shafawi), and madd (natural/connected/separated/
 * obligatory). It intentionally leaves a small number of rules that need
 * fuller recitation-context or riwayah-specific decisions uncolored rather
 * than guess. Madd al-'iwad is implemented for the app's explicit ayah-final
 * pause context; other waqf/riwayah decisions remain outside this
 * deterministic layer.
 */

// Diacritics
const FATHA = '\u064E';
const KASRA = '\u0650';
const DAMMA = '\u064F';
const SHADDA = '\u0651';
const SUKUN = '\u0652';
const SUKUN_ALT = '\u06E1'; // alternate small-high-rounded-zero sukun glyph used in some Uthmani sources
const FATHATAN = '\u064B';
const KASRATAN = '\u064D';
const DAMMATAN = '\u064C';
const DAGGER_ALIF = '\u0670';
const TATWEEL = '\u0640';
const MADDA_ABOVE = '\u0653';
const HAMZA_ABOVE_MARK = '\u0654'; // combining hamza above; Uthmani orthography may use a mark instead of a precomposed letter
const HAMZA_BELOW_MARK = '\u0655'; // combining hamza below on a seated carrier (e.g. yeh or waw)
const IQLAB_MARK = '\u06E2'; // small high meem isolated form — marks a noon/tanween that has already undergone iqlab in the text itself
const IQLAB_MARK_LOW = '\u06ED'; // small low meem — the same iqlab mark in a lower position
const MADDA_SMALL_HIGH = '\u06E4'; // small high madda — the madda mark in its raised spelling (e.g. on a silah waw)
// Corpus-attested tanween spellings beyond the three canonical marks:
// subscript alef writes kasratan (رَجُلٖ), inverted damma and the
// "fatha with two dots" write dammatan (جَمِيعٞ, شَرَابٞ). Without these,
// the consonant reads "bare" and misfires qalqalah while the noon-family
// rules never engage.
const KASRATAN_SUB = '\u0656';
const DAMMATAN_INV = '\u0657';
const DAMMATAN_DISP = '\u065E';
const DIACRITIC_CHARS = new Set([
  FATHA,
  KASRA,
  DAMMA,
  SHADDA,
  SUKUN,
  SUKUN_ALT,
  FATHATAN,
  KASRATAN,
  DAMMATAN,
  MADDA_ABOVE,
  HAMZA_ABOVE_MARK,
  HAMZA_BELOW_MARK,
  IQLAB_MARK,
  IQLAB_MARK_LOW,
  MADDA_SMALL_HIGH,
  KASRATAN_SUB,
  DAMMATAN_INV,
  DAMMATAN_DISP,
  // Attached-but-inert Quranic signs: waqf/pausal ligatures and marks
  // (ۚۖۛ etc.), saktah (ۜ), ishmam/rawm (۬), imalah dot (ٜ), the sajdah
  // place (۩), and the silent/pronounced zeros (۟۠). They ride on a letter
  // without changing its pronunciation rule, so they attach silently.
  '\u06D6',
  '\u06D7',
  '\u06D8',
  '\u06DA',
  '\u06DB',
  '\u06DC',
  '\u06EC',
  '\u065C',
  '\u06E9',
  '\u06E0',
  '\u06DF',
]);
const TANWEEN_MARKS = new Set([FATHATAN, KASRATAN, DAMMATAN]);
/** Canonical vowel/mark: variant spellings fold to the mark the rules test. */
function canonMark(ch) {
  if (ch === KASRATAN_SUB) return KASRATAN;
  if (ch === DAMMATAN_INV || ch === DAMMATAN_DISP) return DAMMATAN;
  if (ch === IQLAB_MARK_LOW) return IQLAB_MARK;
  if (ch === MADDA_SMALL_HIGH) return MADDA_ABOVE;
  return ch;
}

// Letters
const ALIF = '\u0627';
const ALIF_WASLA = '\u0671';
const ALIF_MADDA = '\u0622';
const WAW = '\u0648';
const YEH = '\u064A';
const ALEF_MAKSURA = '\u0649';
const SMALL_WAW = '\u06E5'; // pronunciation-guide "silent waw" on a ha' al-kinayah pronoun (e.g. بِهِۦٓ)
const SMALL_YEH = '\u06E6'; // pronunciation-guide "silent ya" on the same
const LAM = '\u0644';
const NOON = '\u0646';
const MEEM = '\u0645';
const BEH = '\u0628';
const RA = '\u0631';
const TA_MARBUTA = '\u0629';

/** The corpus Basmala, byte-identical to Qur'an 1:1. Reader headers and
 *  the Tajweed settings sample all render this one spelling. */
export const BISMILLAH_AR =
  '\u0628\u0650\u0633\u06E1\u0645\u0650 \u0671\u0644\u0644\u0651\u064E\u0647\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u06E1\u0645\u064E\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650';

const HAMZA_LETTERS = new Set(['\u0621', '\u0623', '\u0625', '\u0624', '\u0626', ALIF_MADDA]);

/**
 * Resolve a leading carrier plus combining hamza mark as the corresponding
 * hamza letter for phonetic lookahead. The source glyph and offsets remain
 * untouched; callers use this only for rule selection.
 */
function hamzaAwareBase(base, hasHamzaAbove = false, hasHamzaBelow = false) {
  if (base === ALIF) {
    if (hasHamzaAbove) return '\u0623';
    if (hasHamzaBelow) return '\u0625';
  }
  if (base === WAW && (hasHamzaAbove || hasHamzaBelow)) return '\u0624';
  if (base === YEH && (hasHamzaAbove || hasHamzaBelow)) return '\u0626';
  return base;
}

const SUN_LETTERS = new Set([
  '\u062A',
  '\u062B',
  '\u062F',
  '\u0630',
  '\u0631',
  '\u0632',
  '\u0633',
  '\u0634',
  '\u0635',
  '\u0636',
  '\u0637',
  '\u0638',
  LAM,
  NOON,
]);
const QALQALAH_LETTERS = new Set(['\u0642', '\u0637', BEH, '\u062C', '\u062F']);
// Exact base skeletons of the Qur'anic Muqaṭṭaʿāt tokens. Madd-bearing
// consonants are classified as letter-name madd only inside these openings;
// this prevents an arbitrary marked consonant elsewhere from becoming Madd Lazim.
const MUQATTAAT_MADD_WORDS = new Set([
  '\u0627\u0644\u0645',
  '\u0671\u0644\u0645',
  '\u0627\u0644\u0645\u0635',
  '\u0671\u0644\u0645\u0635',
  '\u0627\u0644\u0631',
  '\u0671\u0644\u0631',
  '\u0627\u0644\u0645\u0631',
  '\u0671\u0644\u0645\u0631',
  '\u0643\u0647\u064a\u0639\u0635',
  '\u0637\u0647',
  '\u0637\u0633',
  '\u0637\u0633\u0645',
  '\u064a\u0633',
  '\u0635',
  '\u062d\u0645',
  '\u0639\u0633\u0642',
  '\u0642',
  '\u0646',
]);
// Qalqalah-bearing Muqaṭṭaʿāt opening tokens are letter-name sequences, not ordinary
// consonant tokens carrying sukun. The raw Uthmani spelling intentionally leaves the
// qlq-bearing component unmarked in forms such as طه / طس / طسم, so the generic
// "bare Qalqalah letter = sakin" fallback must not color those components.
const QALQALAH_MUQATTAAT_WORDS = new Set([
  '\u0637\u0647',
  '\u0637\u0633',
  '\u0637\u0633\u0645',
  '\u0642',
  '\u0639\u0633\u0642',
]);
// Connected-reading exception for the exact phrase ٱرۡكَبْ مَّعَنَا under
// Ḥafṣ via al-Shāṭibiyyah: the sākin bāʾ is assimilated into the mīm.
// A source-reviewed lesson distinguishes this from Ḥafṣ via Ṭayyibat al-Nashr,
// where both izhār and idghām are reported. The app has no route selector;
// this remains an assumed default, not a universal rule for every Ḥafṣ path.
// Keep suppression scoped to this exact word+boundary; never infer it from
// bāʾ→mīm adjacency alone. See OPEN-ISSUES row 81 for source and policy gate.
const QALQALAH_BA_MEEM_ASSIMILATION_WORDS = new Set(['\u0671\u0631\u0643\u0628']);
const QALQALAH_KNOWN_NO_ECHO_WORDS = new Set([
  '\u0628\u0633\u0637\u062A',
  '\u0623\u062D\u0637\u062A',
  '\u0641\u0631\u0637\u062A',
  '\u0641\u0631\u0637\u062A\u0645',
  '\u0646\u062E\u0644\u0642\u0643\u0645',
]);
/**
 * Declarative prototype for the mutually exclusive next-letter branch of
 * noon-sakinah/tanween classification. These glyphs are data, not predicates:
 * contextual recognition (including the explicit Iqlab mark) stays in the
 * classifier. Only this group uses first-match semantics.
 *
 * Rule IDs and citations remain owned by TAJWEED_RULES and
 * data/tajweed-sources.json; the contract test checks that this table cannot
 * introduce an orphan rule. No exception list is asserted without a sourced
 * corpus decision.
 */
export const NOON_TANWEEN_RULE_GROUP = Object.freeze({
  id: 'noon_sakinah_tanween',
  mode: 'first-match',
  rules: Object.freeze([
    Object.freeze({ rule: 'iqlab', nextBases: Object.freeze(['ب']) }),
    Object.freeze({
      rule: 'idgham_ghunnah',
      nextBases: Object.freeze(['ي', 'ن', 'م', 'و']),
    }),
    Object.freeze({
      rule: 'idgham_no_ghunnah',
      nextBases: Object.freeze(['ل', 'ر']),
    }),
    Object.freeze({
      rule: 'ikhfa',
      nextBases: Object.freeze([
        'ت',
        'ث',
        'ج',
        'د',
        'ذ',
        'ز',
        'س',
        'ش',
        'ص',
        'ض',
        'ط',
        'ظ',
        'ف',
        'ق',
        'ك',
      ]),
    }),
    Object.freeze({
      rule: 'izhar',
      // Hamza is phonetic, not a code-point identity: include its common
      // seated spellings as well as the standalone form in Uthmani text.
      nextBases: Object.freeze(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'آ', 'ه', 'ع', 'ح', 'غ', 'خ']),
    }),
  ]),
});

/**
 * Sourced same-word exception: Izhar Mutlaq before yāʾ/wāw in the four
 * Qur'anic words named by the Egyptian Ministry of Awqaf. The corpus writes
 * bunyān with fathatan's written alif (بُنۡيَٰنٗا), so both unvowelled key
 * forms are represented. This is deliberately a closed list, not a broad
 * "same word means izhar" heuristic.
 */
export const NOON_TANWEEN_SAME_WORD_EXCEPTIONS = Object.freeze({
  id: 'izhar_mutlaq',
  rule: 'izhar',
  source: 'awqaf-noon-sakinah',
  nextBases: Object.freeze(['ي', 'و']),
  wordSkeletons: Object.freeze(['الدنيا', 'بنيان', 'بنيانا', 'صنوان', 'قنوان']),
});

/** Resolve context first, then the closed mutually-exclusive follower group. */
export function noonTanweenRuleForNextBase(base, { sameWord = false, wordSkeleton = null } = {}) {
  if (
    sameWord &&
    NOON_TANWEEN_SAME_WORD_EXCEPTIONS.nextBases.includes(base) &&
    NOON_TANWEEN_SAME_WORD_EXCEPTIONS.wordSkeletons.includes(wordSkeleton)
  ) {
    return NOON_TANWEEN_SAME_WORD_EXCEPTIONS.rule;
  }

  for (const candidate of NOON_TANWEEN_RULE_GROUP.rules) {
    if (candidate.nextBases.includes(base)) return candidate.rule;
  }
  return null;
}

/* Meem-sakinah lookahead groups (v3.7). Exactly one letter decides each:
 * before م the two merge entirely (idgham mutamathilayn, with ghunnah);
 * before ب the meem hides softly (ikhfa shafawi); every other letter reads
 * plainly through (izhar shafawi). A bare meem carries NO vowel of its own,
 * which this source often leaves unmarked (particles like لَهُمْ), so "no
 * diacritics at all" counts as sakinah — the same honest convention the
 * noon-sakinah rules already rely on. */

/**
 * Legend metadata for the settings/legend UI. Order matters (display order).
 *
 * (v4.5.2) STANDARD PALETTE. The user's reference chart (the classic
 * 8-family color-coded mushaf legend) is now THE palette:
 *
 *   silent (gray)  — hamzat al-wasl, lam shamsiyyah
 *   nasal (green)  — ghunnah + the whole noon/meem sakinah family
 *   qalqalah (cyan)
 *   heavy (blue)   — tafkhim
 *   madd (red, orange-red, blood red, dark red, by strength — v5.3.0,
 *   replacing the earlier pink scale)
 *
 * (v5.17.18) These colours are this app's OWN convention, not a published
 * standard. A research pass (docs/TAJWEED-RESEARCH-DOSSIER.md) found that no
 * authority publishes a rule->colour chart under the name the comments here
 * used to claim — the widely circulated "KFGQPC colour legend" is a
 * third-party font's scheme, and the Complex publishes no such table. The
 * palette is defensible and familiar, so it stays; the false attribution
 * goes, because a user who is told these are "standard" colours will trust
 * them for something they are not. The one genuinely citable convention
 * found is Indonesia's LPMQ Pedoman Tajwid Sistem Warna (2011).
 *
 * Three rules this app's presentation convention leaves UNCOLORED (idgham bila
 * ghunnah, izhar shafawi, and halqi izhar) now carry color: null and render no color span
 * — matching the printed books rather than inventing an off-chart hue.
 * Each rule also carries a `family` key so the legend can group rows the
 * way the reference chart groups them.
 */
export const TAJWEED_FAMILIES = Object.freeze([
  {
    id: 'assimilation',
    color: '#ef5350',
    name: { en: 'LPMQ assimilation group', ar: 'مجموعة الإدغام وفق الدليل الإندونيسي' },
    desc: {
      en: 'Rule-level-cited treatment, not a full reproduction of the printed palette.',
      ar: 'عرض مستند إلى مرجع القاعدة، وليس نسخة كاملة من ألوان الطبعة.',
    },
  },
  {
    id: 'silent',
    color: '#9E9E9E',
    name: { en: 'Silent letters', ar: 'الحروف الصامتة' },
    desc: {
      en: 'Written but not pronounced when joining (gray in this app\u2019s palette).',
      ar: 'حروف تُكتب ولا تُنطق عند الوصل (الرمادي في ألوان هذا التطبيق).',
    },
  },
  {
    id: 'nasal',
    color: '#4CAF50',
    name: { en: 'Ghunnah family (nasalization)', ar: 'عائلة الغنة' },
    desc: {
      en: 'Ghunnah, ikhfa, iqlab and the ghunnah idghams — all nasal, all green.',
      ar: 'الغنة والإخفاء والإقلاب والإدغام بغنة — كلها أنفية وكلها خضراء.',
    },
  },
  {
    id: 'qalqalah',
    color: '#00BCD4',
    name: { en: 'Qalqalah (echo)', ar: 'القلقلة' },
    desc: {
      en: 'The bouncing echo on ق ط ب ج د at sukun (cyan).',
      ar: 'اهتزاز حروف قطب جد الساكنة (سماوي).',
    },
  },
  {
    id: 'heavy',
    color: '#2196F3',
    name: { en: 'Tafkhim (heavy)', ar: 'التفخيم' },
    desc: {
      en: 'The heavy lam of the divine name and a heavy ra\u2019 (blue).',
      ar: 'لام لفظ الجلالة والراء المفخمة (أزرق).',
    },
  },
  {
    id: 'madd',
    color: '#D32F2F',
    name: { en: 'Madd family (elongation)', ar: 'عائلة المد' },
    desc: {
      en: 'Red = 2 counts, orange-red = separated 2/4/6, blood red = connected 4/5, dark red = obligatory 6.',
      ar: 'أحمر = حركتان، أحمر برتقالي = المنفصل، أحمر داكن = المتصل، أحمر غامق = اللازم ٦.',
    },
  },
  {
    id: 'plain',
    color: null,
    recolorable: false,
    name: { en: 'Uncolored in this app', ar: 'بلا لون في هذا التطبيق' },
    desc: {
      en: 'Three rules are left uncolored in this app’s presentation convention, so the legend names them without inventing a hue. This palette is the app’s own, not an official standard.',
      ar: 'يترك التطبيق ثلاث قواعد بلا لون ضمن أسلوب العرض الخاص به، مع إبقائها في الدليل دون اختراع لون لها. لوحة الألوان خاصة بالتطبيق وليست معيارًا رسميًا.',
    },
  },
]);

export const TAJWEED_RULES = Object.freeze([
  {
    id: 'idgham_mutajanisayn',
    family: 'assimilation',
    color: '#ef5350',
    name: { en: 'Idgham Mutajanisayn', ar: 'إدغام المتجانسين' },
    desc: {
      en: 'LPMQ, Chapter II A.a, lists mutajanisayn in its red idgham group. The ba + mim case is an explicit magenta exception and is not included here. Locations are corpus-derived, not visually verified in an LPMQ mushaf.',
      ar: 'يسرد الدليل الإندونيسي في الباب الثاني، القسم أ، إدغام المتجانسين ضمن مجموعة الإدغام الحمراء. ويستثني الباء مع الميم إلى اللون الأرجواني، فلا تُدرج هنا. المواضع مستخرجة من النص، ولم تُراجع بصريًا في مصحف إندونيسي ملون.',
    },
  },
  {
    id: 'idgham_mutaqaribayn',
    family: 'assimilation',
    color: '#ef5350',
    name: { en: 'Idgham Mutaqaribayn', ar: 'إدغام المتقاربين' },
    desc: {
      en: 'LPMQ, Chapter II A.a, limits this group to lam + ra and qaf + kaf and lists it in red. Locations are corpus-derived, not visually verified in an LPMQ mushaf.',
      ar: 'يقصر الدليل الإندونيسي في الباب الثاني، القسم أ، هذه المجموعة على اللام مع الراء والقاف مع الكاف، ويذكرها باللون الأحمر. المواضع مستخرجة من النص، ولم تُراجع بصريًا في مصحف إندونيسي ملون.',
    },
  },
  {
    id: 'hamzat_wasl',
    color: '#9E9E9E',
    family: 'silent',
    name: { en: 'Hamzat al-Wasl', ar: 'همزة الوصل' },
    desc: {
      en: 'A connecting hamza — dropped in pronunciation when preceded by another word.',
      ar: 'همزة تسقط في النطق إذا وصلت بما قبلها.',
    },
  },
  {
    id: 'lam_shamsiyyah',
    color: '#9E9E9E',
    family: 'silent',
    name: { en: 'Lam Shamsiyyah', ar: 'اللام الشمسية' },
    desc: {
      en: "The definite article's lam assimilates into the following sun letter — not pronounced.",
      ar: 'لام "ال" التي تُدغم في الحرف الشمسي بعدها فلا تُنطق.',
    },
  },
  {
    id: 'ghunnah',
    color: '#4CAF50',
    family: 'nasal',
    name: { en: 'Ghunnah', ar: 'الغنة' },
    desc: {
      en: 'A 2-count nasal sound on a doubled (shaddah) ن or م.',
      ar: 'صوت أنفي بمقدار حركتين عند النون أو الميم المشددة.',
    },
  },
  {
    id: 'ikhfa',
    color: '#4CAF50',
    family: 'nasal',
    name: { en: 'Ikhfa', ar: 'الإخفاء' },
    desc: {
      en: 'Noon sakinah/tanween is pronounced softly, between clear and merged.',
      ar: 'إخفاء النون الساكنة أو التنوين عند خمسة عشر حرفًا.',
    },
  },
  {
    id: 'izhar',
    color: null,
    family: 'plain',
    name: { en: 'Izhar (clear noon)', ar: 'الإظهار الحلقي والمطلق' },
    desc: {
      en: 'Noon sakinah/tanween is clear before the throat letters; the nūn also remains clear before yāʾ or wāw in the four one-word exceptions of izhar mutlaq: al-dunya, bunyan, sinwan, and qinwan.',
      ar: 'تُظهر النون الساكنة أو التنوين عند حروف الحلق، وتُظهر النون قبل الياء أو الواو في الكلمات الأربع للإظهار المطلق: الدنيا، وبنيان، وصنوان، وقنوان.',
    },
  },
  {
    id: 'iqlab',
    color: '#4CAF50',
    family: 'nasal',
    name: { en: 'Iqlab', ar: 'الإقلاب' },
    desc: {
      en: 'Noon sakinah/tanween before ب converts to a hidden م with ghunnah.',
      ar: 'قلب النون الساكنة أو التنوين ميمًا مخفاة عند لقائها بالباء.',
    },
  },
  {
    id: 'idgham_ghunnah',
    color: '#4CAF50',
    family: 'nasal',
    name: { en: 'Idgham (with Ghunnah)', ar: 'الإدغام بغنة' },
    desc: {
      en: 'Noon sakinah/tanween merges into a following ي ن م و, with nasalization.',
      ar: 'إدغام النون الساكنة أو التنوين في أحد حروف (ينمو) بغنة.',
    },
  },
  {
    id: 'idgham_no_ghunnah',
    color: null,
    family: 'plain',
    name: { en: 'Idgham (no Ghunnah)', ar: 'الإدغام بلا غنة' },
    desc: {
      en: "Noon sakinah/tanween merges into a following ل or ر, no nasalization — left uncolored by this app's presentation convention.",
      ar: 'إدغام النون الساكنة أو التنوين في اللام أو الراء بلا غنة — بلا لون كما في المصحف المعياري.',
    },
  },
  {
    id: 'idgham_shafawi',
    color: '#4CAF50',
    family: 'nasal',
    name: { en: 'Idgham Shafawi', ar: 'الإدغام الشفوي' },
    desc: {
      en: 'A sakin meem merging into a following م, keeping the 2-count nasal sound.',
      ar: 'إدغام الميم الساكنة في الميم بعدها مع الغنة.',
    },
  },
  {
    id: 'ikhfa_shafawi',
    color: '#4CAF50',
    family: 'nasal',
    name: { en: 'Ikhfa Shafawi', ar: 'الإخفاء الشفوي' },
    desc: {
      en: 'The lips form a soft concealment when a sakin meem meets a following ب.',
      ar: 'إخفاء الميم الساكنة عند الباء.',
    },
  },
  {
    id: 'izhar_shafawi',
    color: null,
    family: 'plain',
    name: { en: 'Izhar Shafawi', ar: 'الإظهار الشفوي' },
    desc: {
      en: "Meem sakinah is pronounced plainly — left uncolored by this app's presentation convention.",
      ar: 'إظهار الميم الساكنة — بلا لون كما في المصحف المعياري.',
    },
  },
  {
    id: 'qalqalah',
    color: '#00BCD4',
    family: 'qalqalah',
    name: { en: 'Qalqalah', ar: 'القلقلة' },
    desc: {
      en: 'A slight echoing bounce on ق ط ب ج د when they carry sukun.',
      ar: 'اهتزاز خفيف عند نطق حروف (قطب جد) الساكنة.',
    },
  },
  {
    id: 'tafkhim',
    color: '#2196F3',
    family: 'heavy',
    name: { en: 'Tafkhim (heavy)', ar: 'التفخيم' },
    desc: {
      en: 'The heavy lam of لفظ الجلالة (الله) and a ra\u2019 carrying fatha/damma.',
      ar: 'لام لفظ الجلالة، والراء المفخمة المفتوحة أو المضمومة.',
    },
  },
  {
    id: 'madd_2',
    color: '#D32F2F',
    family: 'madd',
    name: { en: 'Madd (natural, 2 counts)', ar: 'المد الطبيعي' },
    desc: { en: 'A natural elongation of 2 counts.', ar: 'مد طبيعي بمقدار حركتين.' },
  },
  {
    id: 'madd_iwad',
    color: '#D32F2F',
    family: 'madd',
    name: { en: "Madd 'Iwad (compensating, at a stop)", ar: 'مد العِوَض' },
    desc: {
      en: 'At a pause, a final fathah-tanween is read as an alif — 2 counts.',
      ar: 'عند الوقف يُبدل تنوين الفتح ألفًا، بمقدار حركتين.',
    },
  },
  {
    id: 'madd_badal',
    color: '#D32F2F',
    family: 'madd',
    name: { en: 'Madd Badal (2 counts)', ar: 'مد البدل' },
    desc: {
      en: 'A hamza followed directly by its own madd letter (e.g. \u0622), 2 counts.',
      ar: 'همزة يليها حرف مد من جنس حركتها، بمقدار حركتين.',
    },
  },
  {
    id: 'madd_246',
    color: '#D32F2F',
    family: 'madd',
    name: { en: "Madd 'Arid (at a stop, 2\u20136)", ar: 'المد العارض للسكون' },
    desc: {
      en: 'A madd letter followed by the final consonant of the ayah; at a stop, that consonant becomes temporarily silent (2, 4, or 6 counts).',
      ar: 'مد يسبق الحرف الأخير من الآية، فيسكن الحرف الأخير وقفًا ويجوز فيه القصر والتوسط والإشباع.',
    },
  },
  {
    id: 'madd_munfasil',
    color: '#BF3600',
    family: 'madd',
    name: { en: 'Madd Munfasil (separated, 2\u20134\u20136)', ar: 'المد المنفصل' },
    desc: {
      en: 'A madd letter at the end of a word, followed by hamza starting the next word.',
      ar: 'مد في آخر كلمة يليه همز في أول الكلمة التالية.',
    },
  },
  {
    id: 'madd_silah',
    color: '#BF3600',
    family: 'madd',
    name: { en: 'Madd as-Silah (\u0647 pronoun, 2\u20134\u20136)', ar: 'مد الصلة' },
    desc: {
      en: 'The connecting madd on a \u0647ُ/\u0647ِ pronoun ending, lengthened because a hamza follows.',
      ar: 'مد هاء الكناية الذي يمد لوقوع همزة بعده.',
    },
  },
  {
    id: 'madd_muttasil',
    color: '#C62828',
    family: 'madd',
    name: { en: 'Madd Muttasil (connected, 4\u20135)', ar: 'المد المتصل' },
    desc: {
      en: 'A madd letter followed by hamza in the same word — 4\u20135 counts.',
      ar: 'مد يليه همز في نفس الكلمة، بمقدار 4-5 حركات.',
    },
  },
  {
    id: 'madd_6',
    color: '#B71C1C',
    family: 'madd',
    name: { en: 'Madd Lazim (necessary, 6)', ar: 'المد اللازم' },
    desc: {
      en: 'Six-count Madd Lazim occurs when a madd letter is followed by an original sukoon (including a shaddah), as in ٱلضَّآلِّينَ, and in the names of certain Muqaṭṭaʿāt letters (e.g. lām, mīm, ṣād, qāf). The letter-name ʿayn is special and may be read for 4 or 6 counts.',
      ar: 'يكون المد اللازم ست حركات إذا تلا حرف المد سكون أصلي أو شدة، مثل ٱلضَّآلِّينَ، وكذلك في أسماء بعض الحروف المقطعة التي تمد ست حركات مثل لام وميم وصاد وقاف. أما حرف العين فله وجهان: أربع أو ست حركات.',
    },
  },
  {
    id: 'madd_4_6',
    color: '#B71C1C',
    family: 'madd',
    name: { en: 'Madd al-Līn of ʿAyn (4 or 6)', ar: 'مد اللين في حرف العين (أربع أو ست حركات)' },
    desc: {
      en: 'In the Muqaṭṭaʿāt openings, ʿayn is treated as Madd al-Līn and may be read for 4 or 6 counts. The app marks it separately and does not choose a duration.',
      ar: 'في فواتح السور، يُمدّ حرف العين مدَّ لينٍ أربعًا أو ست حركات. يميّزه التطبيق ولا يختار مقدار الأداء.',
    },
  },
]);

function isBaseLetter(ch) {
  if (DIACRITIC_CHARS.has(ch) || ch === TATWEEL || ch === ' ') return false;
  // The classifier operates on Arabic text, not arbitrary non-mark code points.
  // In particular, rub el hizb (۞), ayah numerals, and punctuation are ornaments,
  // not consonants for semantic lookahead. Preserve dagger alif as the classifier's
  // explicit madd unit, plus the four corpus-attested small-letter signs.
  if (
    ch === DAGGER_ALIF ||
    ch === '\u06E5' ||
    ch === '\u06E6' ||
    ch === '\u06E7' ||
    ch === '\u06E8'
  )
    return true;
  return /\p{L}/u.test(ch) && /\p{Script=Arabic}/u.test(ch);
}

const SMALL_HIGH_YEH = '\u06E7'; // consonantal small yeh (ٱلنَّبِيِّـۧنَ) — a yeh for rule purposes
const SMALL_HIGH_NOON = '\u06E8'; // consonantal small noon (نُـۨجِي) — a noon for rule purposes

/** Group a word's characters into {base, start, end, diacritics} units,
 *  skipping tatweel/spaces (purely cosmetic, never part of a rule). */
function tokenizeUnits(word) {
  const units = [];
  for (let i = 0; i < word.length; i += 1) {
    const ch = word[i];
    if (ch === TATWEEL || WORD_ORNAMENT_CHARS.has(ch) || ORNAMENT_DIGITS.has(ch)) continue;
    // Consonantal small marks spell real letters (the plural yeh, an
    // assimilated noon) — fold them so the letter rules engage.
    const base = ch === SMALL_HIGH_YEH ? YEH : ch === SMALL_HIGH_NOON ? NOON : ch;
    if (isBaseLetter(ch)) {
      units.push({ base, start: i, end: i + 1, diacritics: new Set() });
    } else if (DIACRITIC_CHARS.has(ch) && units.length) {
      const u = units[units.length - 1];
      if (ch === HAMZA_ABOVE_MARK && u.hamzaAboveStart === undefined) {
        u.hamzaAboveStart = i > 0 && word[i - 1] === TATWEEL ? i - 1 : i;
      }
      if (ch === HAMZA_BELOW_MARK && u.hamzaBelowStart === undefined) {
        u.hamzaBelowStart = i > 0 && word[i - 1] === TATWEEL ? i - 1 : i;
      }
      if (ch === DAMMATAN_INV) u.hasInvertedDammatan = true;
      u.diacritics.add(canonMark(ch));
      u.end = i + 1;
    }
  }
  return units;
}

function isHaKinayahSilahUnit(unit, prev) {
  return (
    prev?.base === '\u0647' &&
    ((unit.base === SMALL_WAW && prev.diacritics.has(DAMMA)) ||
      (unit.base === SMALL_YEH && prev.diacritics.has(KASRA)))
  );
}

function isMaddLetter(unit, prev) {
  if (unit.base === DAGGER_ALIF) return true;
  if (unit.base === ALIF_MADDA) return true;
  if (HAMZA_LETTERS.has(unit.base) && unit.diacritics.has(MADDA_ABOVE)) return true; // e.g. \u0623 + \u0653, an alternate spelling of \u0622
  if ((unit.base === SMALL_WAW || unit.base === SMALL_YEH) && unit.diacritics.has(MADDA_ABOVE))
    return true; // silah madd, only when the text signals it's lengthened
  if (unit.diacritics.size > 0 && !unit.diacritics.has(MADDA_ABOVE)) return false; // a madd letter carries no *vowel* of its own, but may carry the madda mark
  // This Uthmani source can spell tanween-fatha before alif as fatha +
  // the explicit small-high-meem iqlab mark (e.g. 2:95). That alif is part
  // of tanween orthography, not a natural-madd vowel. The corresponding
  // fathatan spelling is already excluded by the preceding vowel check.
  if (unit.base === ALIF && prev?.diacritics.has(FATHA) && prev.diacritics.has(IQLAB_MARK)) {
    return false;
  }
  if ((unit.base === ALIF || unit.base === ALIF_WASLA) && prev?.diacritics.has(FATHA)) return true;
  if (unit.base === WAW && prev?.diacritics.has(DAMMA)) return true;
  if ((unit.base === YEH || unit.base === ALEF_MAKSURA) && prev?.diacritics.has(KASRA)) return true;
  return false;
}

/** Identify the fixed divine-name spelling, not the ordinary definite article.
 *  Its doubled lām is not automatically heavy: the pronunciation is tafkhim
 *  after a heavy preceding vowel and tarqiq after kasrah. The app's current
 *  palette only marks the heavy case when that context is explicit. */
function isDivineName(word) {
  const skeleton = skeletonOf(word);
  return skeleton === `${ALIF_WASLA}${LAM}${LAM}\u0647` || skeleton === `${ALIF}${LAM}${LAM}\u0647`;
}

/** Detect the divine-name spelling, including attached particles.
 *  Ending in lām+lām+hāʾ identifies the name; it does NOT by itself mean
 *  tafkhim. The preceding recitation vowel determines heavy vs light. */
function endsWithDivineName(word) {
  return skeletonOf(word).endsWith(`${LAM}${LAM}\u0647`);
}

function unitHasHeavyVowel(unit) {
  return Boolean(
    unit &&
    (unit.diacritics.has(FATHA) ||
      unit.diacritics.has(DAMMA) ||
      unit.diacritics.has(FATHATAN) ||
      unit.diacritics.has(DAMMATAN))
  );
}

/** Conservative connected-recitation context for the lām of lafẓ al-jalālah.
 *  Return true only when the final pronounced vowel of the preceding token
 *  explicitly supports tafkhim; uncertain endings stay uncolored. */
function previousWordHasHeavyFinalVowel(word) {
  const units = tokenizeUnits(word);
  const last = units.at(-1);
  if (!last) return false;
  // A final explicit kasrah is the pronounced vowel, even when this rasm
  // writes the carrier as alif-maqsurah (يَدَىِ) instead of yeh (يَدَيِ).
  // Do not let the preceding letter's fatḥah override that light context.
  if (last.diacritics.has(KASRA) || last.diacritics.has(KASRATAN)) return false;
  if (unitHasHeavyVowel(last)) return true;

  const beforeLast = units.at(-2);
  if (!beforeLast) return false;
  const hasHeavyVowel = unitHasHeavyVowel(beforeLast);
  if (
    hasHeavyVowel &&
    (last.base === ALIF ||
      last.base === ALIF_WASLA ||
      last.base === ALEF_MAKSURA ||
      last.base === DAGGER_ALIF)
  ) {
    return true;
  }
  if (hasHeavyVowel && last.base === WAW) return true;
  // A long yāʾ following kasrah is a light-context signal, not tafkhim.
  return false;
}
function skeletonOf(word) {
  // Keep recognition aligned with tokenizeUnits(): the rendered Qur'anic token
  // may carry a waqf/sajdah ornament or ayah numeral at either edge. Those marks
  // are not pronounced letters and must not change whether the underlying word
  // is lafẓ al-jalālah (or whether its final lām is eligible for context rules).
  return [...String(word)]
    .filter(
      (ch) =>
        !DIACRITIC_CHARS.has(ch) &&
        ch !== TATWEEL &&
        !WORD_ORNAMENT_CHARS.has(ch) &&
        !ORNAMENT_DIGITS.has(ch)
    )
    .join('');
}

/** One-letter prefix particles that can precede the article (و ف ب ك). */
/**
 * Minimal letter skeleton for the closed Izhar Mutlaq list. It strips only
 * marks/ornaments and the dagger-alif presentation sign; it never rewrites
 * the Qur'an string used for rendering or span offsets.
 */
function noonTanweenWordSkeleton(word) {
  return (
    [...String(word)]
      // A dagger alif is a written alif, not a mark to drop: بُنۡيَٰنٗا must
      // skeletonize to بنيانا, or the Izhar Mutlaq exception never matches
      // it. Map before filtering because DIACRITIC_CHARS contains U+0670.
      .map((ch) => (ch === ALIF_WASLA || ch === DAGGER_ALIF ? ALIF : ch))
      .filter(
        (ch) =>
          !DIACRITIC_CHARS.has(ch) &&
          ch !== TATWEEL &&
          ch !== DAGGER_ALIF &&
          !WORD_ORNAMENT_CHARS.has(ch) &&
          !ORNAMENT_DIGITS.has(ch)
      )
      .join('')
  );
}

function isPrefixParticle(unit) {
  return (
    (unit.base === WAW || unit.base === '\u0641' || unit.base === BEH || unit.base === '\u0643') &&
    unit.diacritics.size > 0
  );
}

/** Consonants that can carry a lazim jazm (vowel letters excluded). */
function isLazimConsonant(base) {
  return !(
    base === ALIF ||
    base === ALIF_WASLA ||
    base === ALIF_MADDA ||
    base === WAW ||
    base === YEH ||
    base === ALEF_MAKSURA ||
    base === SMALL_WAW ||
    base === SMALL_YEH ||
    base === DAGGER_ALIF ||
    base === SMALL_HIGH_YEH
  );
}

/** The opening letter names are not ordinary word-final Qalqalah.
 *  Exempt only the known Muqaṭṭaʿāt skeletons whose marks are absent or
 *  lengthening-only; an explicit sukun/vowel means this is a real letter
 *  occurrence and must be classified normally (e.g. a test qāf+sukun).
 */
function isQalqalahMuqattaatToken(baseSequence, units) {
  return (
    QALQALAH_MUQATTAAT_WORDS.has(baseSequence) &&
    units.every((unit) => [...unit.diacritics].every((mark) => mark === MADDA_ABOVE))
  );
}

/**
 * Classify one word's tajweed rules. Returns spans {start, end, rule}
 * with indices relative to `word` itself (not the whole ayah) — the
 * caller (renderAyahWords) already processes one word at a time, so this
 * slots directly into that loop with no extra offset bookkeeping.
 *
 * `nextWordFirstBase` / `nextWordFirstHasShadda` / `isLastWordOfAyah` let the
 * noon-sakinah/tanween and madd rules see one letter across a word boundary without needing
 * the whole ayah's text.
 */
export function classifyWordTajweed(
  word,
  {
    nextWordFirstBase = null,
    nextWordFirstHasShadda = false,
    nextWordFirstHasHamzaAbove = false,
    nextWordFirstHasHamzaBelow = false,
    isLastWordOfAyah = false,
    isFirstWordOfAyah = false,
    previousWordHasHeavyFinalVowel = false,
  } = {}
) {
  if (!word) return [];
  const units = tokenizeUnits(word);
  const baseSequence = units.map((unit) => unit.base).join('');
  const spans = [];

  for (let i = 0; i < units.length; i += 1) {
    const u = units[i];
    const prev = units[i - 1];
    const next = units[i + 1];

    if (u.base === ALIF_WASLA) {
      spans.push({ start: u.start, end: u.end, rule: 'hamzat_wasl' });
      continue; // an alif-wasla can't simultaneously be a madd letter
    }

    if (
      u.base === LAM &&
      prev &&
      (prev.base === ALIF_WASLA ||
        prev.base === ALIF ||
        (i === 1 && prev.base === LAM && prev.diacritics.size > 0)) &&
      next &&
      SUN_LETTERS.has(next.base) &&
      next.diacritics.has(SHADDA) &&
      !isDivineName(word) &&
      // Bare ال, ال after a one-letter prefix particle
      // (وَٱلشَّمۡسِ، بِٱلۡحَقِّ), or the article immediately after a
      // vocalized lām-prefix (لِلطَّآئِفِينَ, لِلظَّالِمِينَ).
      (i === 1 || (i === 2 && units[0] && isPrefixParticle(units[0])))
    ) {
      spans.push({ start: u.start, end: u.end, rule: 'lam_shamsiyyah' });
    }

    if (QALQALAH_LETTERS.has(u.base) && !isQalqalahMuqattaatToken(baseSequence, units)) {
      const sakin =
        u.diacritics.has(SUKUN) || u.diacritics.has(SUKUN_ALT) || u.diacritics.size === 0;
      const nextBase = next?.base ?? nextWordFirstBase;
      const nextStartsWithShadda = next ? next.diacritics.has(SHADDA) : nextWordFirstHasShadda;

      // Only suppress Qalqalah where the text supports an assimilation we can
      // state without inventing a reading route:
      //   * identical consonant + following shadda = explicit small idgham;
      //   * دْ→تّ with explicit next-letter shadda = the known complete
      //     dal→ta assimilation family;
      //   * بَسَطْتَ / أَحَطْتُ / فَرَّطْتُ / فَرَّطْتُم keep the ط's sukun but lose
      //     Qalqalah under incomplete assimilation;
      //   * نَخْلُقكُّم has complete/incomplete ق→ك realizations, neither
      //     requiring a Qalqalah bounce on the sakin ق.
      //
      // Do not infer other dissimilar-letter assimilation from adjacency alone.
      // The one بْ→مّ exception below is scoped to the assumed Ḥafṣ/Shāṭibiyyah
      // connected-reading convention; without a declared profile, its app-wide
      // default remains an open product/scholar decision (OPEN-ISSUES row 81).
      const sameLetterAssimilation = nextBase === u.base && nextStartsWithShadda;
      const dalToTaAssimilation =
        u.base === '\u062F' && nextBase === '\u062A' && nextStartsWithShadda;
      const knownNoEchoWord =
        QALQALAH_KNOWN_NO_ECHO_WORDS.has(baseSequence) &&
        ((u.base === '\u0637' && next?.base === '\u062A') ||
          (u.base === '\u0642' && next?.base === '\u0643'));
      const arkabMaanaAssimilation =
        QALQALAH_BA_MEEM_ASSIMILATION_WORDS.has(baseSequence) &&
        u.base === BEH &&
        !next &&
        nextWordFirstBase === MEEM &&
        nextWordFirstHasShadda;
      const assimilatesInstead =
        sameLetterAssimilation || dalToTaAssimilation || knownNoEchoWord || arkabMaanaAssimilation;
      if (sakin && !assimilatesInstead) {
        spans.push({ start: u.start, end: u.end, rule: 'qalqalah' });
      }
    }

    if ((u.base === NOON || u.base === MEEM) && u.diacritics.has(SHADDA)) {
      spans.push({ start: u.start, end: u.end, rule: 'ghunnah' });
    }

    // A handful of very frequent grammatical particles (مِن، عَن، أَن...) are
    // traditionally written in the Uthmani rasm with the final noon's
    // sukun left implicit rather than marked — a bare letter (no
    // diacritic at all) is sakinah exactly as much as an explicitly
    // sukun-marked one, so both count here.
    const noonSakinah =
      u.base === NOON &&
      !u.diacritics.has(SHADDA) &&
      (u.diacritics.has(SUKUN) ||
        u.diacritics.has(SUKUN_ALT) ||
        u.diacritics.has(IQLAB_MARK) ||
        u.diacritics.size === 0);
    const tanween = [...u.diacritics].some((d) => TANWEEN_MARKS.has(d));
    // U+06E2 is itself an explicit Iqlab signal. Some source spellings omit
    // separate tanween, so classification must not depend on orthographic duplication.
    if (u.diacritics.has(IQLAB_MARK)) {
      spans.push({ start: u.start, end: u.end, rule: 'iqlab' });
    } else if (noonSakinah || tanween) {
      const rawNextBase = next ? next.base : nextWordFirstBase;
      const nextHasHamzaAbove = next
        ? next.hamzaAboveStart !== undefined
        : nextWordFirstHasHamzaAbove;
      const nextHasHamzaBelow = next
        ? next.hamzaBelowStart !== undefined
        : nextWordFirstHasHamzaBelow;
      const nb = hamzaAwareBase(rawNextBase, nextHasHamzaAbove, nextHasHamzaBelow);
      if (nb) {
        const rule = noonTanweenRuleForNextBase(nb, {
          sameWord: Boolean(next),
          wordSkeleton: next ? noonTanweenWordSkeleton(word) : null,
        });
        if (rule) spans.push({ start: u.start, end: u.end, rule });
      }
    }

    // Madd (elongation). This Uthmani source marks madd points explicitly
    // with a combining madda-above (\u0653) — including on a bare consonant
    // for the muqatta'at letter-names (e.g. \u0627\u0644\u0670\u0645\u0670,
    // "Alif Laam Meem", where "Laam"/"Meem" each carry an inherent 6-count
    // madd as part of the letter's *name*). That mark is a stronger, more
    // direct signal than inferring purely from hamza-adjacency, so it's
    // checked first; hamza-adjacency still resolves *which* signaled madd
    // (muttasil/munfasil/badal) once we know one applies.
    // Marked on a bare consonant -> a muqatta'at letter-name madd
    // (لام، ميم، نون، سين، قاف، صاد، عين — the names with inherent
    // 6-count madds). Restricted to exactly these: a madda on anything
    // else (e.g. the small-high spelling on a silent plural alif like
    // وَٱسۡجُدُواْۤ) is not a letter-name and must not go red.
    const muqattaMadd =
      MUQATTAAT_MADD_WORDS.has(baseSequence) &&
      u.diacritics.has(MADDA_ABOVE) &&
      !isMaddLetter(u, prev) &&
      (u.base === '\u0643' ||
        u.base === LAM ||
        u.base === MEEM ||
        u.base === NOON ||
        u.base === '\u0633' ||
        u.base === '\u0642' ||
        u.base === '\u0635' ||
        u.base === '\u0639');
    if (muqattaMadd) {
      // ʿAyn is the special letter-name case with a 4- or 6-count length;
      // do not mislabel it as a fixed six-count rule.
      spans.push({
        start: u.start,
        end: u.end,
        rule: u.base === '\u0639' ? 'madd_4_6' : 'madd_6',
      });
    } else if (isMaddLetter(u, prev)) {
      const badalFromHamzaAbove = u.base === ALIF && prev?.hamzaAboveStart !== undefined;
      const signaled =
        u.base === ALIF_MADDA ||
        (HAMZA_LETTERS.has(u.base) && u.diacritics.has(MADDA_ABOVE)) ||
        badalFromHamzaAbove;
      const isSilah = isHaKinayahSilahUnit(u, prev);
      // Uthmani sources may encode a hamza on a carrier with a combining
      // mark (e.g. ...آيِٕ), while the Mushaf rasm uses a precomposed
      // hamza-bearing base (....آئِ). Either combining direction is a hamza
      // after the madd letter and therefore qualifies for Madd Muttasil.
      if (
        next &&
        (HAMZA_LETTERS.has(next.base) ||
          // A hamza MARK counts only when it rides on a hamza seat (the
          // آيٕ / آئ spellings). A hamza mark stacked on a sakin or
          // shaddah'd consonant belongs to the syllable AFTER that
          // consonant (ءَآلۡـَٔانَ: لْ is jazm, so the madd before it is
          // lazim, not muttasil).
          ((next.hamzaAboveStart !== undefined || next.hamzaBelowStart !== undefined) &&
            !next.diacritics.has(SHADDA) &&
            !next.diacritics.has(SUKUN) &&
            !next.diacritics.has(SUKUN_ALT)))
      ) {
        spans.push({ start: u.start, end: u.end, rule: 'madd_muttasil' });
      } else if (
        next &&
        (next.diacritics.has(SHADDA) ||
          (isLazimConsonant(next.base) &&
            (next.diacritics.has(SUKUN) || next.diacritics.has(SUKUN_ALT))))
      ) {
        // Madd lazim: a madd letter feeding a shaddah or a jazm (ٱلضَّآلِّينَ,
        // ءَآلۡـَٔانَ) — 6 counts, never the badal the old fallback produced.
        // (Hamza-adjacency above takes precedence: جاءَ stays muttasil.)
        // The jazm half needs a real consonant: a sukun on alif/waw/yeh is
        // orthographic silence (the plural alif in وَٱسۡجُدُواْۤ), not jazm —
        // that waw stays a plain 2-count madd.
        spans.push({ start: u.start, end: u.end, rule: 'madd_6' });
      } else if (
        !next &&
        HAMZA_LETTERS.has(
          hamzaAwareBase(nextWordFirstBase, nextWordFirstHasHamzaAbove, nextWordFirstHasHamzaBelow)
        )
      ) {
        spans.push({
          start: u.start,
          end: u.end,
          rule: isSilah ? 'madd_silah' : 'madd_munfasil',
        });
      } else if (isSilah) {
        spans.push({ start: u.start, end: u.end, rule: 'madd_silah' });
      } else if (signaled) {
        // Madd Badal appears as hamza+madda (أٓ) or hamza-above/fatha plus alif
        // (ـَٔا). Keep the span relative to the untouched source spelling.
        spans.push({
          start: badalFromHamzaAbove ? prev.hamzaAboveStart : u.start,
          end: u.end,
          rule: 'madd_badal',
        });
      } else if (isLastWordOfAyah && i === units.length - 2 && next) {
        // Madd 'Arid requires a real final consonant after the madd letter:
        // the consonant's vowel becomes a temporary sukoon at the stop.
        // A word that itself ends on the madd letter (e.g. وَٱلضُّحَىٰ)
        // remains natural madd; there is no following consonant on which a
        // الوقف-induced sukoon can occur.
        spans.push({ start: u.start, end: u.end, rule: 'madd_246' });
      } else {
        spans.push({ start: u.start, end: u.end, rule: 'madd_2' });
      }
    }

    // (v5.3.0) Madd as-silah sughra: the text writes a BARE small
    // waw/yeh on the ha-kinayah pronoun (بِهِۦ، لِرَبِّهِۦ) exactly where
    // the 2-count connecting madd applies — the mark's presence IS the
    // rule signal (the mushaf never writes it where silah doesn't
    // apply), so no lookahead is needed. The madda-marked sibling
    // (kubra) is handled in the madd-letter branch above — note the
    // small-high madda folds to MADDA_ABOVE at tokenize time, so testing
    // for MADDA_ABOVE alone covers both spellings.
    if ((u.base === SMALL_WAW || u.base === SMALL_YEH) && !u.diacritics.has(MADDA_ABOVE)) {
      spans.push({
        start: u.start,
        end: u.end,
        rule: isHaKinayahSilahUnit(u, prev) ? 'madd_silah' : 'madd_2',
      });
    }

    // Meem sakinah family (v3.7) — closes the gap TODO.md documented since
    // v3.4. Same "bare letter = implicitly sakinah" convention as the noon
    // rules above; guarded so it can never collide with an already-
    // classified unit: a shaddah'd meem is ghunnah and a madda-marked one is
    // a muqatta'at letter-name (both handled above), any other vowel means
    // it simply isn't sakinah. End-of-ayah stays uncolored because what
    // follows the pause belongs to the NEXT ayah's recitation context.
    if (
      u.base === MEEM &&
      !muqattaMadd &&
      !u.diacritics.has(SHADDA) &&
      !u.diacritics.has(MADDA_ABOVE) &&
      (u.diacritics.has(SUKUN) || u.diacritics.has(SUKUN_ALT) || u.diacritics.size === 0)
    ) {
      const nb = next ? next.base : nextWordFirstBase;
      if (nb === MEEM) spans.push({ start: u.start, end: u.end, rule: 'idgham_shafawi' });
      else if (nb === BEH) spans.push({ start: u.start, end: u.end, rule: 'ikhfa_shafawi' });
      else if (nb) spans.push({ start: u.start, end: u.end, rule: 'izhar_shafawi' });
    }

    // Tafkhim on the lām of lafẓ al-jalālah is context-sensitive:
    // fatha/damma immediately before the name (or beginning recitation)
    // supports heaviness; kasra requires tarqiq and is deliberately uncolored.
    // Attached particle forms (وَٱللَّهُ / بِٱللَّهِ / لِلَّهِ) use the
    // pronounced particle vowel rather than assuming every spelling is heavy.
    const inlineAllahPrefix =
      !isDivineName(word) &&
      units.length >= 3 &&
      [WAW, '\u0641', BEH, '\u0643', LAM, '\u062A'].includes(units[0]?.base) &&
      units[0].diacritics.size > 0
        ? units[0]
        : null;
    const divineNameHasHeavyContext = isDivineName(word)
      ? isFirstWordOfAyah || previousWordHasHeavyFinalVowel
      : unitHasHeavyVowel(inlineAllahPrefix);
    if (
      u.base === LAM &&
      next?.base === '\u0647' &&
      prev?.base === LAM &&
      endsWithDivineName(word) &&
      divineNameHasHeavyContext
    ) {
      spans.push({ start: u.start, end: u.end, rule: 'tafkhim' });
    }
    if (
      u.base === RA &&
      (u.diacritics.has(FATHA) ||
        u.diacritics.has(DAMMA) ||
        u.diacritics.has(FATHATAN) ||
        u.diacritics.has(DAMMATAN))
    ) {
      spans.push({ start: u.start, end: u.end, rule: 'tafkhim' });
    }

    // (v4.5.2) Madd 'iwad — at a PAUSE on the ayah's final word, the fathah
    // tanween is recited as an alif of 2 counts (compensating madd). The
    // tanween mark itself may sit on the last unit (رَبًّا without its
    // written alif) or on the unit before a trailing bare tanween-alif
    // (عَلِيمًا) — the Uthmani rasm writes it both ways. Only the
    // ayah-final position is deterministic (mid-ayah the tanween feeds the
    // noon-sakinah family instead), so that is the only place it is
    // colored. The 2-count member of this app's madd palette.
    const trailingTanweenAlif =
      units.length >= 2 &&
      units[units.length - 1].base === ALIF &&
      [...units[units.length - 1].diacritics].every((mark) => mark === MADDA_ABOVE);
    const atPauseEnd = i === units.length - 1 || (i === units.length - 2 && trailingTanweenAlif);
    // One corpus spells ayah-final fathatan-before-alif as U+0657. Preserve its
    // ordinary dammatan meaning elsewhere; recognize it here only in this final shape.
    // A source rasm can encode tanween-fatha as fatha + the explicit
    // small-high-meem Iqlab mark before a written alif (e.g. 4:137). When
    // that token is ayah-final, stopping there still triggers Madd Iwad;
    // connected-reading Iqlab must not erase the pause rule.
    const iqlabTanweenFatha =
      u.diacritics.has(FATHA) &&
      u.diacritics.has(IQLAB_MARK) &&
      trailingTanweenAlif &&
      i === units.length - 2;
    // The corpus uses U+0657 for fathatan in two contextual shapes:
    // immediately before its trailing alif, and on a final hamza where the
    // parallel Mushaf rasm writes fathatan. Everywhere else it remains the
    // inverted-dammatan mark folded by canonMark().
    const invertedFathatanOnFinalHamza =
      u.hasInvertedDammatan && i === units.length - 1 && HAMZA_LETTERS.has(u.base);
    const finalFathatanVariant =
      u.diacritics.has(FATHATAN) ||
      (u.hasInvertedDammatan && trailingTanweenAlif && i === units.length - 2) ||
      invertedFathatanOnFinalHamza ||
      iqlabTanweenFatha;
    if (isLastWordOfAyah && atPauseEnd && finalFathatanVariant && u.base !== TA_MARBUTA) {
      spans.push({ start: u.start, end: u.end, rule: 'madd_iwad' });
    }
  }

  return spans;
}

/**
 * Convenience wrapper: classify every word of a full ayah at once,
 * handling the word-boundary lookahead automatically.
 * Returns [{ word, wordIndex, spans }] in reading order.
 *
 * (v4.2) MEMOIZED: classification is pure and deterministic over immutable
 * text, yet it ran on EVERY render of every visible ayah — the classic
 * reader's full-surah rebuild re-classified all of Al-Baqarah (~19ms) on
 * each dispatch (play/pause, bookmark notes, hifz taps). Keyed by the ayah
 * text itself: the corpus is immutable, so a hit is always correct, and the
 * cache is naturally bounded by the 6,236-ayah corpus (~small objects).
 */
const classifyMemo = new Map();

/**
 * (v5.2.86, P0-5) hard bound: the corpus is immutable at 6,236 ayahs, so
 * the cache can never honestly need more entries than that. Evicts the
 * oldest-inserted key first (Map preserves insertion order) — a slow-path
 * re-classify, never a wrong answer.
 */
export const CLASSIFY_MEMO_CAP = 6236;

/** Drop the classification cache (RESET_ALL hygiene — see PERF-03). */
export function clearClassifyMemo() {
  classifyMemo.clear();
}

/** Cache size for tests. */
export function classifyMemoSizeForTests() {
  return classifyMemo.size;
}

export function classifyAyahTajweed(ayahText) {
  const text = String(ayahText || '');
  const cached = classifyMemo.get(text);
  if (cached) return cached;
  const words = text.trim().split(/\s+/).filter(Boolean);

  // Rendering keeps every raw token so ornaments remain exactly where the
  // source placed them. Semantic lookahead must use only pronunciation-bearing
  // tokens, however: a standalone waqf/sajdah/ornament token is not the next
  // word for noon/meem/madd rules, and it must not steal the ayah-final status
  // from the final pronunciation-bearing word.
  const semanticIndices = words
    .map((word, i) => (tokenizeUnits(word).length > 0 ? i : -1))
    .filter((i) => i >= 0);
  const nextSemanticIndex = new Map();
  const previousSemanticIndex = new Map();
  for (let p = 0; p < semanticIndices.length; p += 1) {
    if (p < semanticIndices.length - 1) {
      nextSemanticIndex.set(semanticIndices[p], semanticIndices[p + 1]);
    }
    if (p > 0) {
      previousSemanticIndex.set(semanticIndices[p], semanticIndices[p - 1]);
    }
  }
  const firstSemanticIndex = semanticIndices[0] ?? -1;
  const lastSemanticIndex = semanticIndices.at(-1) ?? -1;

  const result = words.map((word, i) => {
    const nextIndex = nextSemanticIndex.get(i);
    const nextWord = nextIndex === undefined ? null : words[nextIndex];
    const nextWordUnits = nextWord ? tokenizeUnits(nextWord) : [];
    const nextWordFirstBase = nextWordUnits[0]?.base ?? null;
    const nextWordFirstHasShadda = nextWordUnits[0]?.diacritics.has(SHADDA) ?? false;
    const nextWordFirstHasHamzaAbove = nextWordUnits[0]?.hamzaAboveStart !== undefined;
    const nextWordFirstHasHamzaBelow = nextWordUnits[0]?.hamzaBelowStart !== undefined;
    const previousIndex = previousSemanticIndex.get(i);
    const previousWord = previousIndex === undefined ? null : words[previousIndex];
    return {
      word,
      wordIndex: i + 1,
      spans: classifyWordTajweed(word, {
        nextWordFirstBase,
        nextWordFirstHasShadda,
        nextWordFirstHasHamzaAbove,
        nextWordFirstHasHamzaBelow,
        isFirstWordOfAyah: i === firstSemanticIndex,
        isLastWordOfAyah: i === lastSemanticIndex,
        previousWordHasHeavyFinalVowel: previousWord
          ? previousWordHasHeavyFinalVowel(previousWord)
          : false,
      }),
    };
  });
  if (classifyMemo.size >= CLASSIFY_MEMO_CAP) {
    // FIFO eviction: Map iterates in insertion order, so the first key is
    // the stalest. One eviction per insert keeps the bound tight.
    const oldest = classifyMemo.keys().next();
    if (!oldest.done) classifyMemo.delete(oldest.value);
  }
  classifyMemo.set(text, result);
  return result;
}

/** Look up a rule's legend entry by id. */
export function tajweedRule(id) {
  return TAJWEED_RULES.find((r) => r.id === id) || null;
}

/* ------------------------------------------------------------------ */
/* Canonical word tokens (v5.3.0) — one index for every text source.    */
/*                                                                     */
/* The mushaf pages, the classic surah docs, and the grammar records   */
/* disagree on whitespace tokenization in ~2,700 ayahs: standalone     */
/* ornaments (۞, waqf marks ۚۖۙۘۛ, the sajdah ۩) count as "words" in    */
/* one source but glue onto neighbors (or vanish) in another, so a raw */
/* whitespace index tapped in one view points at the adjacent word in  */
/* another. Canonical tokens drop letterless tokens and strip ornament */
/* affixes; the survivors align 1:1 across all three sources in all    */
/* but a handful of true spelling-split ayahs (37:164 etc.), where the */
/* popup falls back to content-anchored resolution (see wordStudy).     */
/* Display text is never altered — ornaments still render, they just   */
/* don't consume an index.                                             */
/* ------------------------------------------------------------------ */

const WORD_ORNAMENT_CHARS = new Set([
  '\u06DE', // rub el hizb
  '\u06D6',
  '\u06D7',
  '\u06D8', // waqf ligatures (صلى قلى مـ)
  '\u06DA',
  '\u06DB', // waqf marks (jeem, three dots)
  '\u06DC', // saktah seen (counts as ornament only when standalone)
  '\u06E9', // sajdah place
  '\u06EC', // ravm/ishmam stop (standalone only)
  '\uFD3E',
  '\uFD3F', // ornate parentheses
  '(',
  ')',
]);
const ORNAMENT_DIGITS = new Set([
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '٠',
  '١',
  '٢',
  '٣',
  '٤',
  '٥',
  '٦',
  '٧',
  '٨',
  '٩',
]);

function stripOrnaments(tok) {
  let s = String(tok || '');
  let cut = true;
  while (cut && s.length) {
    cut = false;
    if (WORD_ORNAMENT_CHARS.has(s[0]) || ORNAMENT_DIGITS.has(s[0])) {
      s = s.slice(1);
      cut = true;
    }
    if (
      s.length &&
      (WORD_ORNAMENT_CHARS.has(s[s.length - 1]) || ORNAMENT_DIGITS.has(s[s.length - 1]))
    ) {
      s = s.slice(0, -1);
      cut = true;
    }
  }
  return s;
}

const ARABIC_LETTER_RE = /[ء-غف-يٰ-ۓ]/u;

/** 1-based canonical word list: [{ text, raw, rawIndex }]. `text` is the
 *  ornament-stripped grammar key; `raw` is the exact printed token, which
 *  is what the page colors and the word inspector must both classify. */
export function canonicalWordTokens(text) {
  const raw = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const out = [];
  raw.forEach((tok, rawIndex) => {
    const core = stripOrnaments(tok);
    if (core && ARABIC_LETTER_RE.test(core)) out.push({ text: core, raw: tok, rawIndex });
  });
  return out;
}

/**
 * (v5.4.0, P0-2c — ported from the v5.3.0 audit) Ornament token
 * classification for the waqf-mark system: a token that is ONLY
 * ornament/digits gets one kind, so the render layer can wrap it in a
 * styled (non-letter) span:
 *   'sajdah' — ۩ and the sajdah-place mark U+06E9: the FIFTEEN places of
 *              prostration, one visual family;
 *   'hizb'   — ۞ rub el hizb (U+06DE): the Juz/Hizb divider set, always
 *              visually distinct from the sajdah mark (color + shape);
 *   'waqf'   — the stop letters/ligatures (ج صلى قلى مـ ۚۖۙۘۛ …);
 *   'digits' — ayah-end numerals;
 *   null     — a real word (or an empty string).
 * Pure and deterministic — the same token classifies identically in the
 * classic reader and the Mushaf, which is what makes the legend in
 * Settings truthful.
 */
export function ornamentTokenKind(tok) {
  const s = String(tok || '').trim();
  if (!s) return null;
  const chars = [...s];
  const hasLetter = chars.some((ch) => ARABIC_LETTER_RE.test(ch));
  if (hasLetter) return null;
  if (s.includes('۩')) return 'sajdah'; // sajdah place mark (U+06E9)
  if (s.includes('۞')) return 'hizb'; // rub el hizb divider (U+06DE)
  const isWaqf = chars.every(
    (ch) => WORD_ORNAMENT_CHARS.has(ch) && ch !== '۩' && ch !== '۞' && ch !== '﴾' && ch !== '﴿'
  );
  const isDigits = chars.every((ch) => ORNAMENT_DIGITS.has(ch));
  if (isWaqf && s.length) return 'waqf';
  if (isDigits) return 'digits';
  return null;
}

/**
 * (v5.4.0, P0-2b — ported from the v5.3.0 audit, fold widened for the
 * full corpus rasm) Harakat-folded surface comparison: strips
 * vocalization (fatha/damma/kasra/shadda/tanween) whose ORDER differs
 * between the classic docs rasm and the Madani mushaf rasm — the WORD
 * is the same. ALSO strips the small-high Quranic annotation signs
 * (madda U+06E4 et al.): the classic-docs layer glues a raised madda
 * onto سُجَّدًا (سُجَّدٗاۤ) that the Madani layer orders differently,
 * and the v5.2.86 skeleton matcher this replaces treated them as
 * inert too. Used for the sajdah-line accent match only; never alters
 * any text. Callers MUST additionally scope to surah 32 / ayah 15:
 * other ayahs contain the same skeleton and must not gain the accent.
 */
const HARAKAT = new Set([
  ...'\u0610\u0611\u0612\u0613\u0614\u0615\u0616\u0617\u0618\u0619\u061A\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0653\u0654\u0655\u0656\u0657\u0658\u0659\u065A\u065B\u065C\u065D\u065E\u065F\u0670',
]);

// Small-high annotation signs the tokenizer treats as inert letterless
// marks (cf. sameSurfaceWord's 06E0/06DF pair + MADDA_SMALL_HIGH): they
// ride ON words without changing which word it is.
const ACCENT_INERT = new Set([
  '\u06DF',
  '\u06E0',
  '\u06E2',
  '\u06E4',
  '\u06E5',
  '\u06E6',
  '\u06E7',
  '\u06E8',
  '\u06ED',
  TATWEEL,
]);

export function matchesAccentWord(token, accent) {
  if (!accent) return false;
  const fold = (s) =>
    [...String(s || '')]
      .filter(
        (ch) =>
          !WORD_ORNAMENT_CHARS.has(ch) &&
          !ORNAMENT_DIGITS.has(ch) &&
          !HARAKAT.has(ch) &&
          !ACCENT_INERT.has(ch)
      )
      .join('');
  const a = fold(token);
  if (!a) return false;
  const candidates = Array.isArray(accent) ? accent : [accent];
  return candidates.some((candidate) => {
    const b = fold(candidate);
    return b !== '' && a === b;
  });
}

/** Surface-normalized comparison for the content-anchored fallback:
 *  ornaments, tatweel, and inert marks don't distinguish words. */
export function sameSurfaceWord(a, b) {
  const norm = (s) =>
    [...String(s || '')]
      .filter(
        (ch) =>
          !WORD_ORNAMENT_CHARS.has(ch) &&
          !ORNAMENT_DIGITS.has(ch) &&
          ch !== TATWEEL &&
          ch !== '\u06E0' &&
          ch !== '\u06DF'
      )
      .join('');
  return norm(a) !== '' && norm(a) === norm(b);
}

/** Substring anchor for glued/split spellings (وَمَا ↔ وَمَامِنَّا). */
export function containsSurfaceWord(token, surface) {
  const norm = (s) =>
    [...String(s || '')]
      .filter(
        (ch) =>
          !WORD_ORNAMENT_CHARS.has(ch) &&
          !ORNAMENT_DIGITS.has(ch) &&
          ch !== TATWEEL &&
          ch !== '\u06E0' &&
          ch !== '\u06DF'
      )
      .join('');
  const a = norm(token);
  const b = norm(surface);
  return a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a));
}

/** Every letter-unit of a word (base + character span), with no rule
 *  classification attached — used by practice mode to render *every*
 *  letter as a tappable target, not just the ones a rule already flags. */
export function wordUnits(word) {
  return tokenizeUnits(word).map((u) => ({ base: u.base, start: u.start, end: u.end }));
}

/* ------------------------------------------------------------------ */
/* (v4.6.0) User rule preferences: which rules are ON, and what color   */
/* each family wears. Absent = our own defaults (everything on, the    */
/* default palette). Settings live at settings.tajweedPrefs:            */
/*   { rules: { ruleId: false }, colors: { familyId: '#rrggbb' } }      */
/* ------------------------------------------------------------------ */

/** Every CSS variable a family's color resolves through. The runtime
 *  applier sets these on <html> so the .tajweed--* classes, the legend
 *  swatches and the practice view can never disagree. */
/** User-selected colors live in a separate inheritance layer.
 * Paper scopes may override the standard --tw-* palette locally; separate
 * --tw-user-* properties let the learner's explicit choice win on every paper. */
export const TAJWEED_FAMILY_VARS = Object.freeze({
  assimilation: ['--tw-user-mutajanisayn', '--tw-user-mutaqaribayn'],
  silent: ['--tw-user-hamza-wasl', '--tw-user-lam-shamsiyah'],
  nasal: [
    '--tw-user-ghunnah',
    '--tw-user-ikhfa',
    '--tw-user-iqlab',
    '--tw-user-idgham-ghunnah',
    '--tw-user-idgham-shafawi',
    '--tw-user-ikhfa-shafawi',
  ],
  qalqalah: ['--tw-user-qalqalah'],
  heavy: ['--tw-user-tafkhim'],
  madd: [
    '--tw-user-madd-normal',
    '--tw-user-madd-iwad',
    '--tw-user-madd-badal',
    '--tw-user-madd-arid',
    '--tw-user-madd-munfasil',
    '--tw-user-madd-silah',
    '--tw-user-madd-muttasil',
    '--tw-user-madd-laazim',
  ],
});

/** Safe read of the prefs slice (absent/hostile → empty = all standard). */
export function tajweedPrefsOf(state) {
  const p = state?.settings?.tajweedPrefs;
  const prefs = p && typeof p === 'object' && !Array.isArray(p) ? p : {};
  return {
    ...prefs,
    convention: state?.settings?.tajweedConvention === 'lpmq' ? 'lpmq' : 'dar-al-maarifah',
  };
}

/** A rule is active unless explicitly switched off (all-on default). */
export function ruleEnabled(prefs, ruleId) {
  return ruleInConvention(ruleId, prefs?.convention) && prefs?.rules?.[ruleId] !== false;
}

/** The effective color of a rule: family override > rule default. */
export function effectiveRuleColor(prefs, rule) {
  if (!rule) return null;
  const ruleOverride = prefs?.colors?.[rule.id];
  if (typeof ruleOverride === 'string' && /^#[0-9a-fA-F]{6}$/.test(ruleOverride))
    return ruleOverride;
  const familyOverride = rule.family ? prefs?.colors?.[rule.family] : null;
  return typeof familyOverride === 'string' && /^#[0-9a-fA-F]{6}$/.test(familyOverride)
    ? familyOverride
    : rule.color;
}

/** Filter a word's spans by the enabled-rule preferences and keep source order.
 *  Distinct Tajweed phenomena can legitimately share one written unit (e.g.
 *  ghunnah on a shaddah-marked letter plus tanween idgham on that same glyph).
 *  The inspector must list every enabled match; the painter chooses one
 *  deterministic visible span when glyph ranges overlap. */
export function filterSpansByPrefs(spans, prefs) {
  if (!Array.isArray(spans)) return [];
  return spans
    .filter((sp) => ruleEnabled(prefs, sp.rule))
    .slice()
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

/** A curated swatch palette for the color pickers — readable against both
 *  light and dark surfaces, harmonious within our own palette. */
export const TAJWEED_COLOR_CHOICES = Object.freeze([
  '#9e9e9e',
  '#4caf50',
  '#00bcd4',
  '#2196f3',
  '#d32f2f',
  '#c62828',
  '#ff9800',
  '#f44336',
  '#8e24aa',
  '#00897b',
  '#5d4037',
  '#3949ab',
]);

/** New teaching-scope IDs are never active in the DAM observation profile. */
export function ruleInConvention(ruleId, convention = 'dar-al-maarifah') {
  return !['idgham_mutajanisayn', 'idgham_mutaqaribayn'].includes(ruleId) || convention === 'lpmq';
}

export function rulesForConvention(convention = 'dar-al-maarifah') {
  return TAJWEED_RULES.filter((rule) => ruleInConvention(rule.id, convention));
}

/** Presentation overlay only. The baseline detector and its memo stay unchanged.
 * Exact source-string offsets are derived afresh from validated corpus anchors. */
export function classifyConventionAyah(
  text,
  { surah = null, ayah = null, convention = 'dar-al-maarifah' } = {}
) {
  const baseline = classifyAyahTajweed(text);
  const additions = resolveConventionSites(text, surah, ayah, convention).flatMap((hit) => {
    const word = baseline[hit.wordIndex - 1];
    const unit = word ? wordUnits(word.word).find((u) => u.start === hit.start) : null;
    return unit ? [{ ...hit, end: unit.end }] : [];
  });
  if (!additions.length) return baseline;
  return baseline.map((word) => ({
    ...word,
    spans: [...additions.filter((hit) => hit.wordIndex === word.wordIndex), ...word.spans],
  }));
}

/** Stable rule-ID color ownership. Existing family choices remain fallback. */
export const TAJWEED_RULE_VARS = Object.freeze({
  idgham_mutajanisayn: '--tw-user-mutajanisayn',
  idgham_mutaqaribayn: '--tw-user-mutaqaribayn',
  hamzat_wasl: '--tw-user-hamza-wasl',
  lam_shamsiyyah: '--tw-user-lam-shamsiyah',
  ghunnah: '--tw-user-ghunnah',
  ikhfa: '--tw-user-ikhfa',
  iqlab: '--tw-user-iqlab',
  idgham_ghunnah: '--tw-user-idgham-ghunnah',
  idgham_shafawi: '--tw-user-idgham-shafawi',
  ikhfa_shafawi: '--tw-user-ikhfa-shafawi',
  qalqalah: '--tw-user-qalqalah',
  tafkhim: '--tw-user-tafkhim',
  madd_2: '--tw-user-madd-normal',
  madd_iwad: '--tw-user-madd-iwad',
  madd_badal: '--tw-user-madd-badal',
  madd_246: '--tw-user-madd-arid',
  madd_munfasil: '--tw-user-madd-munfasil',
  madd_silah: '--tw-user-madd-silah',
  madd_muttasil: '--tw-user-madd-muttasil',
  madd_6: '--tw-user-madd-laazim',
});
