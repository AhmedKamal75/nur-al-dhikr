/**
 * wordStudy.js
 * Pure helpers for the per-word grammar popover: root/case/mood/verb-form
 * lookups, bilingual grammar summaries, and root-occurrence formatting. No
 * DOM, no state.js — data comes in as plain arguments (state.quranWords /
 * state.quranRoots slices), which keeps this trivially unit-testable, the
 * same convention as mushaf.js and khatma.js.
 */

import { sameSurfaceWord, containsSurfaceWord } from './tajweed.js';
import {
  LEXICAL_STATES,
  isFunctionToken,
  resolveAntonymState,
  resolveContextProvenance,
  resolveIrabProvenance,
  resolveLemmaProvenance,
  resolveRootProvenance,
  resolveSynonymState,
} from './lexicalProvenance.js';

/** Look up a single word's grammar record. Returns null if not (yet) loaded.
 *
 *  (v5.3.0) optional `surface` (the tapped display text) anchors the
 *  lookup for the handful of spelling-split ayahs (37:164 etc.) where a
 *  bare index diverges: exact normalized match first (±3), then
 *  containment, else the indexed record.
 */
export function getWord(quranWords, surah, ayah, i, surface = null) {
  const ayahWords = quranWords?.[String(surah)]?.[String(ayah)];
  if (!Array.isArray(ayahWords)) return null;
  const n = Number(i);
  const byIndex = ayahWords.find((w) => w.i === n) || null;
  if (!surface) return byIndex;
  if (byIndex && sameSurfaceWord(byIndex.text, surface)) return byIndex;
  if (!byIndex) {
    // No indexed record at n (glued/spelling-split sources disagree on
    // numbering): anchor on the tapped surface across the whole ayah —
    // exact first, then containment — instead of returning null.
    return (
      ayahWords.find((w) => sameSurfaceWord(w.text, surface)) ||
      ayahWords.find((w) => containsSurfaceWord(w.text, surface)) ||
      null
    );
  }
  const at = (k) => ayahWords.find((w) => w.i === k) || null;
  for (const d of [1, -1, 2, -2, 3, -3]) {
    const w = at(n + d);
    if (w && sameSurfaceWord(w.text, surface)) return w;
  }
  for (const d of [0, 1, -1, 2, -2, 3, -3]) {
    const w = at(n + d);
    if (w && containsSurfaceWord(w.text, surface)) return w;
  }
  return byIndex;
}

/**
 * A short, human, bilingual grammar summary line for a word, e.g.
 * "Noun · Genitive (مجرور)" or "Verb (Form X) · Jussive (مجزوم)".
 * Falls back gracefully when fields are missing (particles have no case).
 */
export function wordGrammarSummary(word, lang = 'en') {
  if (!word) return '';
  const ar = lang === 'ar';
  const bits = [];
  const posLabel = ar ? word.posAr : word.posEn;
  if (word.subtype) {
    bits.push(ar ? word.subtype.ar : word.subtype.en);
  } else if (posLabel) {
    bits.push(posLabel);
  }
  if (word.verbForm) {
    bits.push(ar ? `الوزن ${toArabicOrdinalForm(word.verbForm)}` : `Form ${word.verbForm}`);
  }
  const inflection = ar ? word.caseAr || word.moodAr : word.caseEn || word.moodEn;
  if (inflection) bits.push(inflection);
  return bits.join(ar ? ' \u00B7 ' : ' \u00B7 ');
}

const ARABIC_ORDINALS = [
  '',
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
];
function toArabicOrdinalForm(n) {
  const idx = Number(n);
  return ARABIC_ORDINALS[idx] || String(n);
}

/**
 * Person/gender/number + definiteness + adjective/passive flags as a flat
 * list of {ar, en} labels, for the popover's "details" row. Kept separate
 * from wordGrammarSummary so the header stays short and this can wrap.
 */
export function wordDetailTags(word, lang = 'en') {
  if (!word) return [];
  const ar = lang === 'ar';
  const tags = [];
  for (const fl of word.pgn || []) tags.push(ar ? fl.ar : fl.en);
  if (word.definite) tags.push(ar ? 'معرفة' : 'Definite');
  else if (word.indef) tags.push(ar ? 'نكرة' : 'Indefinite');
  if (word.adj) tags.push(ar ? 'نعت' : 'Attribute (na\u02BFt)');
  if (word.passive) tags.push(ar ? 'مبني للمجهول' : 'Passive voice');
  if (word.verbPattern)
    tags.push(ar ? `الوزن الصرفي: ${word.verbPattern}` : `Pattern: ${word.verbPattern}`);
  return tags;
}

/** Prefix/suffix particle glosses (e.g. "bi-" = "by/with", definite "al-"). */
export function wordAffixLabels(word, lang = 'en') {
  if (!word) return { prefixes: [], suffixes: [] };
  const ar = lang === 'ar';
  const map = (arr) => (arr || []).map((p) => ({ form: p.form, label: ar ? p.ar : p.en }));
  return { prefixes: map(word.prefixes), suffixes: map(word.suffixes) };
}

/**
 * Other ayahs where the same root occurs, excluding the current one,
 * capped to `limit`. Used as an authentic "usage example" instead of an
 * invented sentence — real Qur'anic usage of the same root.
 */
export function rootOccurrences(quranRoots, root, excludeSurah, excludeAyah, limit = 8) {
  // (v5.17.366, video walk) `count: 0` stood in for two different facts: the
  // root really occurs nowhere, and the roots index has not loaded yet. The
  // word sheet printed the second as the first, so a reader was told "0 in
  // the Qur'an" beside a real root while the index was still on its way.
  // Every Qur'anic root occurs at least once, so zero was never the true
  // answer there. Absence is null now, and the renderers draw no count at
  // all rather than a number they do not have.
  if (!root || !quranRoots) return { count: null, sample: [] };
  const entry = quranRoots[root];
  if (!entry) return { count: null, sample: [] };
  const sample = (entry.occ || [])
    .filter((o) => !(String(o.s) === String(excludeSurah) && String(o.a) === String(excludeAyah)))
    .slice(0, limit);
  return { count: Number.isFinite(entry.count) ? entry.count : null, sample };
}

/** True when the current tafsir edition's cached text for this surah has
 *  already been fetched. Pure guard used by the render layer to decide
 *  whether to show a loading state vs. the text itself. */
export function isTafsirLoaded(tafsirState, editionId, surah) {
  return Boolean(tafsirState?.[editionId]?.[String(surah)]);
}

/** Split a catalog into the on-device (bundled) and fetch-on-request lists. */
export function splitEditions(editions) {
  const list = editions?.editions || [];
  return {
    bundled: list.filter((e) => e.bundled),
    remote: list.filter((e) => !e.bundled),
  };
}

/**
 * (v5.17.341) The edition the tafsir panel will actually show.
 *
 * The panel used to compute this inline: the requested tab, else the reader's
 * default, else the first bundled edition. The handler that OPENS the tray
 * computed a different subset of the same chain — it only fetched text when the
 * reader had a default set — so the panel named an edition, drew its skeleton,
 * and nothing had ever asked for its text. Measured at 20s after an ayah tap:
 * no error, no request, three shimmer bars. One resolver, used by both sides,
 * is what stops the two chains drifting again.
 */
export function activeTafsirEditionId(state, requested = null) {
  const list = state?.tafsirEditions?.editions || [];
  if (!list.length) return null;
  const { bundled, remote } = splitEditions({ editions: list });
  const all = [...bundled, ...remote];
  const want =
    requested ||
    state?.mushafSession?.tafsirTab ||
    state?.settings?.mushafPrefs?.defaultTafsir ||
    null;
  if (want && all.some((edition) => edition.id === want)) return want;
  return bundled[0]?.id || all[0]?.id || null;
}

/** Find one edition's catalog entry by id. */
export function findEdition(editions, id) {
  return (editions?.editions || []).find((e) => e.id === id) || null;
}

/**
 * Ayah-level transliteration from the bundled per-word romanization
 * (`data/quran-words/`). Joins each word's `translit` in order — the
 * dataset's own transcription, never invented. Returns null when the word
 * data isn't loaded (the caller omits the line) or carries no romanization.
 */
export function ayahTranslit(words) {
  if (!Array.isArray(words) || !words.length) return null;
  const parts = [];
  for (const w of words) {
    if (!w || typeof w !== 'object') continue;
    if (typeof w.translit === 'string' && w.translit.trim()) parts.push(w.translit.trim());
  }
  return parts.length ? parts.join(' ') : null;
}

/**
 * (v5.17.436) THE WORD ALONE, NOT THE WORD AFTER "rabbi".
 *
 * The bundled romanization is a CONNECTED-SPEECH transcription: the article is
 * written in full only where the word stands at the start of an ayah, and is
 * reduced to its consonant everywhere else, because that is how it sounds
 * joined to the word before it. Measured over the corpus: 8,719 places in the text
 * carry the bare "l-" and not one of them is ayah-initial; 74 of the 133 that
 * carry "al-" are. So the data is right and "Bismi llāhi" is right.
 *
 * The single-word surface is the one place that is wrong for, because it shows
 * a word standing alone and hands the reader the form it takes in the middle
 * of a sentence. A learner who taps ٱلۡعَٰلَمِينَ to see the word gets
 * "l-ʿālamīna", which is the word as it sounds after "rabbi".
 *
 * TWO RULES, both deliberate, both the kind a later tidy-up would "improve":
 *
 * 1. NO ASSIMILATION. The dataset writes "al-raḥmāni" and never "ar-raḥmān",
 *    so restoring "al-" keeps this surface consistent with the file's own
 *    convention and with every other place the app shows a romanization.
 *    Assimilating here alone would teach a learner two spellings of one word.
 *
 * 2. THE FUSED FORMS ARE LEFT ALONE, and they are left alone by the shape of
 *    the Arabic rather than by a pattern over the romanization: لِلَّهِ and
 *    الَّذِينَ do not begin with the article written out, so they never enter
 *    this branch. "lillāhi" and "alladhīna" are correct as they stand.
 */
export function isolatedTranslit(word) {
  const tr = typeof word?.translit === 'string' ? word.translit.trim() : '';
  if (!tr) return '';
  const text = typeof word?.text === 'string' ? word.text : '';
  /**
   * (v5.17.437) THE RULE ASKS WHAT KIND OF WORD IT IS, NOT HOW IT IS SPELLED.
   *
   * A prefix rule over the romanization sweeps in five tokens that are not
   * articles at all: الْتَقَى, الْتَقَتَا and الْتَقَيْتُمْ are form VIII verbs whose
   * initial alif is prothetic and whose lam is RADICAL. The data writes them
   * l-taqā, l-taqatā, l-taqaytum, so "starts with l-" is true of them and
   * prepending an alif invents an article out of a root letter - iltaqā, not
   * al-taqā.
   *
   * The corpus's `definite` flag is NOT the discriminator: it is wrong on
   * الْمَوْتِ (6:10), a plain noun marked definite: false, and keying on it left
   * that word bare - five invented articles traded for one missed real one. So
   * the rule asks what the token IS: pos V with verbForm 8 is a form VIII verb
   * and gets nothing; anything else with the article written and the bare
   * consonant in the romanization gets it back. Checked across the corpus:
   * every sun-letter article (اللَّهِ, الرَّحْمَنِ, النَّاسَ) is a noun, and no
   * `l-` token flagged definite is a form VIII verb.
   *
   * The wrong flag on 6:10 stays in the data rather than being corrected here:
   * it is a corpus edit with its own evidence, and nothing in this function now
   * depends on the field. A wrong field nobody reads is still a trap for the
   * next person who does, which is why it is named in this comment.
   */
  const articleWritten = /^[\u0671\u0627]\u0644/.test(text);
  const formEightVerb = word?.pos === 'V' && Number(word?.verbForm) === 8;
  if (articleWritten && !formEightVerb && tr.startsWith('l-')) return `a${tr}`;
  return tr;
}

/**
 * (v5.4.0, P0-1 — ported from the v5.3.0 audit) A one-line i'rab
 * (الإعراب) composed ONLY from the word's own structured grammar
 * fields — position tags, case/mood, verb form, person/gender/number,
 * definiteness. Never a paraphrased commentary: if the corpus carries
 * no grammar fields at all, the line is empty and the view shows an
 * honest "no data" hint. Bilingual, deterministic.
 */
export function wordIrabLine(word, lang = 'en') {
  if (!word) return '';
  const ar = lang === 'ar';
  const bits = [];
  // (v5.5.0) the subtype refines the coarse pos: a Proper noun, Active
  // participle or Verbal noun is NOT "just a noun" — same precedence as
  // wordGrammarSummary so the two lines can never disagree.
  if (word.subtype) {
    bits.push(ar ? word.subtype.ar : word.subtype.en);
  } else {
    const posLabel = ar ? word.posAr : word.posEn;
    if (posLabel) bits.push(posLabel);
  }
  if (word.adj) bits.push(ar ? 'نعت' : 'adjective (naʿt)');
  if (word.verbForm) {
    bits.push(ar ? `الوزن ${toArabicOrdinalForm(word.verbForm)}` : `Form ${word.verbForm}`);
  }
  const inflection = ar ? word.caseAr || word.moodAr : word.caseEn || word.moodEn;
  if (inflection) bits.push(inflection);
  const pgn = (word.pgn || []).map((p) => (ar ? p.ar : p.en)).filter(Boolean);
  if (pgn.length) bits.push(pgn.join(ar ? '، ' : ', '));
  if (word.definite) bits.push(ar ? 'معرفة' : 'definite');
  else if (word.indef) bits.push(ar ? 'نكرة' : 'indefinite');
  return bits.join(ar ? '، ' : ' · ');
}

/**
 * (v5.2.75, UP-01) lemma-dict lookup for the popup's Meanings section.
 * Returns a sanitized { ar, en, syn[], ant[] } or null (unknown lemma,
 * unloaded/malformed index). Renderers escape everything again anyway.
 * (LEX-02) also carries the raw `src` citation through (when present) so
 * the popup can render provenance without re-reading the data tier.
 */
export function dictEntryFor(wordDict, lemma) {
  const index = wordDict && typeof wordDict === 'object' ? wordDict.index : null;
  if (!index || typeof index !== 'object' || typeof lemma !== 'string' || !lemma) return null;
  const e = index[lemma];
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  const strings = (v) =>
    Array.isArray(v)
      ? v
          .filter((s) => typeof s === 'string' && s.trim())
          .map((s) => s.slice(0, 60))
          .slice(0, 12)
      : [];
  const out = {
    ar: typeof e.ar === 'string' ? e.ar.slice(0, 500) : '',
    en: typeof e.en === 'string' ? e.en.slice(0, 200) : '',
    syn: strings(e.syn),
    ant: strings(e.ant),
  };
  if (Object.prototype.hasOwnProperty.call(e, 'src')) out.src = e.src;
  return out;
}

/** Bookmark key for one word ("surah:ayah:i"), null on hostile input. */
export function wordBookmarkKey(surah, ayah, i) {
  const s = Math.floor(Number(surah));
  const a = Math.floor(Number(ayah));
  const n = Math.floor(Number(i));
  if (!(s >= 1 && s <= 114 && a >= 1 && n >= 1)) return null;
  return `${s}:${a}:${n}`;
}

/**
 * (v5.6.0) root core-meaning lookup: the conceptual sense a root
 * carries (e.g. ش-ج-ر branching/intertwining), from the app-authored
 * roots-meaning tier. Returns a sanitized { ar, en } or null (unknown
 * root, unloaded/malformed index). Renderers escape everything again.
 */
/**
 * Materialize the complete per-token study contract from its compact tiers.
 * The disk format deliberately de-duplicates lemma/root data; this helper
 * exposes one stable record to renderers/tests without copying that metadata
 * into all 77,429 token rows.
 */
export function materializeWordStudy(word, tokenStudy = null, dict = null, root = null) {
  if (!word || typeof word !== 'object') return null;
  const contextualMeaning =
    tokenStudy?.contextualMeaning && typeof tokenStudy.contextualMeaning === 'object'
      ? tokenStudy.contextualMeaning
      : {};
  const irab = tokenStudy?.irab && typeof tokenStudy.irab === 'object' ? tokenStudy.irab : {};
  const lemmaProvenance = resolveLemmaProvenance(dict);
  const synonymResult = resolveSynonymState(dict, word);
  const antonymResult = resolveAntonymState(dict, word);
  const contextProvenance = resolveContextProvenance(tokenStudy || {});
  const irabProvenance = resolveIrabProvenance({ irab });
  const rootlessRecord = !word.root && isFunctionToken(word);
  const rootProvenance = root
    ? resolveRootProvenance(root)
    : rootlessRecord
      ? resolveRootProvenance({ source: 'no-independent-root-policy' })
      : resolveRootProvenance(null);
  const etymology =
    root && typeof root === 'object' && !Array.isArray(root)
      ? { ...root }
      : rootlessRecord
        ? {
            root: null,
            rootLetters: [],
            lexicalCoreAr:
              'لا جذر معجمي مستقل مُسجَّل لهذا العنصر في طبقة الدراسة؛ يُشرح من وظيفته النحوية والسياقية.',
            lexicalCoreEn:
              'No independent lexical root is recorded for this token in the study tier; it is explained by grammatical and contextual function.',
            classicalUsageAr: 'العنصر لا يُنسب إلى جذر اشتقاقي مستقل في بيانات الدراسة المضمّنة.',
            classicalUsageEn:
              'This rootless token has no independent derivational root in the bundled study data.',
            quranicBridgeAr: 'يُفهم معناه من وظيفته في السياق القرآني لا من اشتقاق جذري مستقل.',
            quranicBridgeEn:
              'Its Qur’anic sense is determined by its contextual grammatical function rather than an independent lexical derivation.',
            source: 'no-independent-root-policy',
          }
        : null;
  const contextualSource =
    typeof contextualMeaning.source === 'string'
      ? contextualMeaning.source
      : typeof tokenStudy?.source === 'string'
        ? tokenStudy.source
        : '';
  const contextualEnglish = typeof contextualMeaning.en === 'string' ? contextualMeaning.en : '';
  return {
    schemaVersion: '1.0',
    coverage: 'quran-token',
    contextualMeaning: {
      ar: typeof contextualMeaning.ar === 'string' ? contextualMeaning.ar : '',
      en: contextualEnglish,
      source: contextualSource,
      provenance: contextProvenance,
      provenanceState: contextProvenance.state,
    },
    englishTranslation: typeof word.en === 'string' && word.en.trim() ? word.en : contextualEnglish,
    synonyms: {
      ar: synonymResult.list,
      state: synonymResult.state,
      provenance: synonymResult.provenance || lemmaProvenance,
      covered: Boolean(dict && typeof dict === 'object'),
      hasDirectSynonym: synonymResult.list.length > 0,
      noteAr:
        synonymResult.state === LEXICAL_STATES.NOT_APPLICABLE
          ? 'لا تنطبق المرادفات على هذا العنصر الوظيفي؛ لم يُخترع بديل.'
          : synonymResult.state === LEXICAL_STATES.NOT_ATTESTED
            ? 'لا يوجد مرادف عربي مُثبت في طبقة الدراسة المضمّنة؛ لم يُخترع مرادف.'
            : '',
      noteEn:
        synonymResult.state === LEXICAL_STATES.NOT_APPLICABLE
          ? 'Synonyms do not apply to this function token; none was invented.'
          : synonymResult.state === LEXICAL_STATES.NOT_ATTESTED
            ? 'No attested Arabic synonym is recorded in the bundled study tier; none was invented.'
            : '',
    },
    antonyms: {
      ar: antonymResult.list,
      state: antonymResult.state,
      provenance: antonymResult.provenance || lemmaProvenance,
      covered: Boolean(dict && typeof dict === 'object'),
      hasDirectAntonym: antonymResult.list.length > 0,
      noteAr:
        antonymResult.state === LEXICAL_STATES.NOT_APPLICABLE
          ? 'لا تنطبق الأضداد على هذا العنصر الوظيفي؛ لم يُخترع مضاد.'
          : antonymResult.state === LEXICAL_STATES.NOT_ATTESTED
            ? 'لا يوجد مضاد عربي مباشر مُثبت في طبقة الدراسة المضمّنة؛ لم يُخترع مضاد.'
            : '',
      noteEn:
        antonymResult.state === LEXICAL_STATES.NOT_APPLICABLE
          ? 'Antonyms do not apply to this function token; none was invented.'
          : antonymResult.state === LEXICAL_STATES.NOT_ATTESTED
            ? 'No attested direct Arabic antonym is recorded in the bundled study tier; none was invented.'
            : '',
    },
    irab: {
      ar: typeof irab.ar === 'string' ? irab.ar : '',
      en: typeof irab.en === 'string' ? irab.en : '',
      source: typeof irab.source === 'string' ? irab.source : '',
      provenance: irabProvenance,
      provenanceState: irabProvenance.state,
    },
    etymology,
    provenance: {
      lemma: lemmaProvenance,
      root: rootProvenance,
      contextual: contextProvenance,
      irab: irabProvenance,
    },
  };
}

export function rootStudyEntryFor(rootsMeaning, root) {
  const index = rootsMeaning && typeof rootsMeaning === 'object' ? rootsMeaning.index : null;
  if (!index || typeof index !== 'object' || typeof root !== 'string' || !root) return null;
  const e = index[root];
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  const ar = typeof e.ar === 'string' ? e.ar.slice(0, 200) : '';
  const en = typeof e.en === 'string' ? e.en.slice(0, 120) : '';
  if (!ar && !en) return null;
  return {
    ...e,
    ar,
    en,
    root: typeof e.root === 'string' ? e.root : root,
    rootLetters: Array.isArray(e.rootLetters)
      ? e.rootLetters.filter((x) => typeof x === 'string')
      : [],
    classicalUsageAr:
      typeof e.classicalUsageAr === 'string' ? e.classicalUsageAr.slice(0, 500) : '',
    classicalUsageEn:
      typeof e.classicalUsageEn === 'string' ? e.classicalUsageEn.slice(0, 300) : '',
    lexicalCoreAr: typeof e.lexicalCoreAr === 'string' ? e.lexicalCoreAr.slice(0, 300) : '',
    lexicalCoreEn: typeof e.lexicalCoreEn === 'string' ? e.lexicalCoreEn.slice(0, 200) : '',
    quranicBridgeAr: typeof e.quranicBridgeAr === 'string' ? e.quranicBridgeAr.slice(0, 600) : '',
    quranicBridgeEn: typeof e.quranicBridgeEn === 'string' ? e.quranicBridgeEn.slice(0, 400) : '',
    source: typeof e.source === 'string' ? e.source : '',
  };
}

/** Backward-compatible core-meaning API: returns only the original {ar,en} contract. */
export function rootMeaningFor(rootsMeaning, root) {
  const e = rootStudyEntryFor(rootsMeaning, root);
  return e ? { ar: e.ar, en: e.en } : null;
}
