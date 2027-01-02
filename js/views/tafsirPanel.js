import { tajweedConventionHTML } from './tajweedConvention.js';
/**
 * views/tafsirPanel.js
 * Shared UI (modal templates) for the Qur'an study features: the per-word
 * grammar/i'rab/sarf popover, the multi-source tafsir panel (tabs across
 * every bundled + on-demand edition), and the Mushaf display-settings
 * panel (font / paper color / sizing / animation). Used by both
 * views/quran.js (classic list reader) and views/mushafReader.js (604-page
 * book reader) so the two reading modes share one implementation.
 */
import { isRTL, t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { clamp, escapeHTML, pickLocale } from '../core/utils.js';
import { pairForAyah, buildSimilarPairs } from '../domain/mutashabihat.js';
import { skeletonLines } from '../ui/skeleton.js';
import { emptyStateHTML, loadErrorStateHTML } from '../ui/emptyState.js';
import { missingDataHTML } from '../ui/missingData.js';
import { isTafsirTextInFlight } from '../domain/tafsirRequests.js';
import { MUSHAF_FONTS, MUSHAF_PAPERS, VIEWS } from '../core/config.js';
import { isolatedTranslit } from '../domain/wordStudy.js';
import {
  classifyConventionAyah,
  ruleInConvention,
  classifyWordTajweed,
  canonicalWordTokens,
  sameSurfaceWord,
  containsSurfaceWord,
  matchesAccentWord,
  wordUnits,
  ornamentTokenKind,
  TAJWEED_RULES,
  TAJWEED_FAMILIES,
  tajweedPrefsOf,
  ruleEnabled,
  effectiveRuleColor,
  filterSpansByPrefs,
} from '../domain/tajweed.js';
import { tajweedCitation } from '../domain/tajweedSources.js';
import {
  getWord,
  wordDetailTags,
  wordAffixLabels,
  wordIrabLine,
  rootOccurrences,
  rootStudyEntryFor,
  activeTafsirEditionId,
  splitEditions,
  dictEntryFor,
  materializeWordStudy,
  wordBookmarkKey,
} from '../domain/wordStudy.js';
import { timeCount, digits } from '../core/i18n/plural.js';

/* ------------------------------------------------------------------ */
/* Word-by-word rendering                                              */
/* ------------------------------------------------------------------ */

/**
 * (v5.17.186, C17) memorize chrome under the mushaf topbar while a
 * word-level session covers a surah on the page: surah name +
 * Hide-again + End. Pure template, same builders' home as the mushaf
 * settings/word-study panels.
 */
/**
 * (v5.17.186, C17) the action sheet's on-page memorize row: toggles the
 * word-level hide for the page's first surah and flips to End live.
 */
export function buildMushafHifzRow(state, surah) {
  if (!surah) return '';
  const lang = state.settings.language;
  const sess = state.hifzSession;
  const on = !!sess?.mode && sess?.level === 'word' && Number(sess.surah) === Number(surah);
  return `<button type="button" class="mushaf-sheet__row" data-action="mushaf-hifz-toggle" data-surah="${surah}">${icon(on ? 'eyeOff' : 'eye', { size: 17 })}<span class="mushaf-sheet__label">${t(on ? 'hifz.endSession' : 'hifz.memorizeMode', lang)}</span></button>`;
}

export function buildMushafHifzBar(state, chapter) {
  const lang = state.settings.language;
  const sess = state.hifzSession;
  if (!sess?.mode || sess.level !== 'word' || !chapter) return '';
  const name = pickLocale({ en: chapter.titleEn, ar: chapter.titleAr }, lang);
  return `<div class="mushaf-hifz-bar"><span class="mushaf-hifz-bar__label">${icon('eye', { size: 14 })} ${escapeHTML(t('hifz.memorizeMode', lang))} · ${escapeHTML(name)}</span> <button type="button" class="chip" data-action="hifz-rehide">${icon('eyeOff', { size: 13 })} ${t('hifz.rehide', lang)}</button> <button type="button" class="chip" data-action="mushaf-hifz-toggle" data-surah="${Number(sess.surah)}">${t('hifz.endSession', lang)}</button></div>`;
}

/**
 * Renders an ayah's *official* app text (already exactly what ships in
 * data/quran or data/mushaf — never altered) as a run of tappable
 * per-word spans, position-matched (1-based, whitespace-split) against
 * the fetched grammar/gloss records for that ayah. Falls back to plain
 * escaped text — with zero risk to text fidelity — when word study is
 * off or data hasn't loaded yet.
 */
export function renderAyahWords(
  officialText,
  wordRecords,
  surah,
  ayah,
  {
    tappable = true,
    underline = true,
    tajweed = false,
    prefs = null,
    lang = 'en',
    accentWord = null,
    // (v5.17.186, C17) memorize hide on the Mushaf: { revealed } for THIS
    // ayah from hifzSession.revealed (word-level sessions only). Hidden
    // words keep the .qword span, the data-action and data-i (tapping and
    // arrow navigation untouched — the word-tap handler turns the tap
    // into the classic reader's reveal) and gain a display-only hide
    // class; bytes and structure are identical, tajweed markup included.
    hifz = null,
    // (2026-12-26) the printed page's line grid names a slice of this verse:
    // [fromRaw, toRaw] inclusive raw token indices. The words are the same
    // words, split where the print splits them; nothing is reordered.
    tokenRange = null,
  } = {}
) {
  const rawTokens = String(officialText || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  // (v5.3.0) data-i counts CANONICAL words (ornaments don't consume an
  // index), so a tap resolves to the same word in the classic docs and
  // the grammar records. Ornament-only tokens render plain and untappable.
  const canon = canonicalWordTokens(officialText);
  const canonIdxByRaw = new Map(canon.map((c, ci) => [c.rawIndex, ci]));
  const tajweedByWord = tajweed
    ? classifyConventionAyah(officialText, { surah, ayah, convention: prefs?.convention })
    : null;

  // (v5.4.0, P0-2c — ported from the v5.3.0 audit) standalone ornament
  // tokens (waqf letters, the rub el-hizb divider, the sajdah mark) wrap
  // in a non-letter styled span so Sajdah marks and Hizb dividers stay
  // two visual families (color + size), each token-colored from dedicated
  // CSS variables with a forced-colors fallback. Display text is
  // byte-identical.
  const markSpan = (tok) => {
    const kind = ornamentTokenKind(tok);
    return kind && kind !== 'digits'
      ? `<span class="mushaf-mark mushaf-mark--${kind}" aria-hidden="true">${escapeHTML(tok)}</span>`
      : escapeHTML(tok);
  };

  // (v5.2.74, BUG-06) roving-tabindex anchor: the first tappable word.
  let firstTappable = null;
  const sliceIdx =
    Array.isArray(tokenRange) && tokenRange.length === 2
      ? rawTokens.map((_, i) => i).filter((i) => i >= tokenRange[0] && i <= tokenRange[1])
      : rawTokens.map((_, i) => i);
  return sliceIdx
    .map((rawIdx) => {
      const tok = rawTokens[rawIdx];
      const canonIdx = canonIdxByRaw.get(rawIdx);
      // (v5.4.0, P0-2b) the printed horizontal sajdah-line accent rides
      // ONLY over سُجَّدًا in As-Sajdah 15 — matched harakat-folded (the
      // Madani rasm orders shadda/fatha differently from the classic
      // docs) via the accentWord option. The fifteen mawadi' keep their
      // ۩ mark; this one ayah also carries the printed line-over-word
      // convention. When the caller passes no accentWord, 32:15 defaults
      // it in (so BOTH readers — classic list and Mushaf book — carry the
      // accent with no per-call-site wiring); an explicit accentWord
      // always wins, and the same skeleton elsewhere gains nothing.
      const defaultAccent =
        String(surah) === '32' && String(ayah) === '15' ? ['سُجَّدًا', 'سَجَدُوا'] : null;
      const effectiveAccent = accentWord != null ? accentWord : defaultAccent;
      const isAccent = matchesAccentWord(tok, effectiveAccent);
      const isMark = ornamentTokenKind(tok) && ornamentTokenKind(tok) !== 'digits';
      const inner =
        tajweedByWord && !isMark
          ? colorizeWord(tok, tajweedByWord[rawIdx]?.spans || [], prefs)
          : markSpan(tok);
      // (v4.6.0) a word is tappable even without grammar data — the tap
      // opens the study panel, which always answers the tajweed question
      // from the ayah text itself. `tappable` opts OUT (practice mode).
      if (!tappable || canonIdx == null) {
        return isAccent ? `<span class="mushaf-ayah__sajda-word">${inner}</span>` : inner;
      }
      const i = canonIdx + 1;
      // (v5.2.74, BUG-05) Arabic runs carry lang="ar" so screen readers
      // use the Arabic voice (WCAG 3.1.2 Language of Parts).
      // (v5.2.74, BUG-06) roving tabindex: only the FIRST tappable word of
      // the ayah is a tab stop (the rest are tabindex="-1" until arrowed
      // onto) — ~500 stops per window collapse to ~30. The aria-label
      // names the word-study action bare words never hint at; Left/Right
      // movement lives in the events.js keydown handler.
      const tab = firstTappable === null ? '0' : '-1';
      if (firstTappable === null) firstTappable = rawIdx;
      // (v5.17.186, C17) hidden words stay in the accessibility tree as
      // a labelled reveal affordance (same intent semantics as the
      // classic reader's cloze blanks) — never display:none, never
      // dropped from the tab/arrow order.
      const hidden = !!hifz && !(hifz.revealed?.all || hifz.revealed?.words?.[canonIdx]);
      const hifzClass = hidden ? ' qword--hifz-hidden' : '';
      const aria = hidden
        ? escapeHTML(t('hifz.reveal', lang))
        : `${escapeHTML(tok)} — ${escapeHTML(t('wordStudy.open', lang))}`;
      return `<span class="qword ${underline ? 'qword--underline' : ''} ${isAccent ? 'mushaf-ayah__sajda-word' : ''}${hifzClass}" data-action="word-tap" data-surah="${surah}" data-ayah="${ayah}" data-i="${i}" tabindex="${tab}" role="button" lang="ar" aria-label="${aria}">${inner}</span>`;
    })
    .join(' ');
}

/** Wrap a word's tajweed-flagged letter runs in colored spans, escaping
 *  everything else as plain text. Spans are character-index ranges into
 *  `word` produced by tajweed.js — see that module for why they're safe
 *  to trust (computed directly from this app's own text, not aligned
 *  against a third-party offset table).
 *
 *  The inspector retains every enabled rule even when two rules occupy the
 *  same written unit. A glyph can only get one CSS rule class in this markup:
 *  for equal ranges, stable classifier order gives the first enabled rule the
 *  visible color; disabling that rule lets the next one paint the glyph. */
function colorizeWord(word, spans, prefs = null) {
  const active = filterSpansByPrefs(spans, prefs);
  if (!active.length) return escapeHTML(word);
  const sorted = [...active].sort((a, b) => a.start - b.start);
  let out = '';
  let cursor = 0;
  for (const s of sorted) {
    if (s.start < cursor) continue; // rules should never overlap, but never let one clobber the last
    out += escapeHTML(word.slice(cursor, s.start));
    out += `<span class="tajweed tajweed--${s.rule}">${escapeHTML(word.slice(s.start, s.end))}</span>`;
    cursor = s.end;
  }
  out += escapeHTML(word.slice(cursor));
  return out;
}

/**
 * (v5.5.0) the Bismillah as LIVE quranic text: the same four words open
 * every surah header, rendered through renderAyahWords so each word is
 * tappable with tajweed coloring exactly like any ayah — never a dead
 * paragraph. Taps carry data-ayah="0" (the Bismillah is not a numbered
 * ayah outside 1:1); the word-tap handler redirects them onto the real
 * 1:1 grammar records — identical words, real i'rab/sarf/root, nothing
 * invented. `style` mirrors the bismillahStyle pref, which is limited to
 * auto / gold / accent — there is deliberately no "hidden" style, because
 * omitting the Bismillah normalizes a textless page. Whether a Bismillah
 * appears at all is the caller's decision (At-Tawbah carries none).
 * `cls` picks the reader's own Bismillah class so each reader keeps its
 * rhythm while sharing one live implementation.
 */
export const BISMILLAH_AYAH_REF = '0';

export function buildBismillahHTML({
  text,
  surah,
  style = 'auto',
  cls = 'mushaf-bismillah',
  lang = 'en',
  underline = false,
  tajweed = false,
  prefs = null,
}) {
  if (style === 'hidden') return '';
  const words = renderAyahWords(text, null, surah, BISMILLAH_AYAH_REF, {
    tappable: true,
    underline,
    tajweed,
    prefs,
    lang,
  });
  return `<p class="${cls} bismillah--${style}" dir="rtl" lang="ar">${words}</p>`;
}

/** v3.7 — Tajweed inspector: what to DO at this specific word.
 * Recomputes the classification from the official ayah token with proper
 * one-letter lookahead, then lists every rule applying here — bilingual
 * name, legend color, and the pronunciation instruction — so tapping any
 * word answers "which letters carry a rule and how do I recite them?"
 * straight from the same classifier that colors the page. It can never
 * disagree with the colored text, because it IS the colored text's source.
 *
 * (v4.6.0) No longer gated on the tajweedInspector pref: tapping a word
 * ALWAYS answers the tajweed question — that is the tap's whole job when
 * grammar data hasn't loaded (the classic "mushaf words do nothing"
 * complaint).
 *
 * (v5.3.0) tokens are canonical (see canonicalWordTokens): the tapped
 * index resolves against the classic text's canonical list, anchored by
 * the tapped surface for the handful of spelling-split ayahs.
 */
function resolvePopupToken(ayahText, wordIndex, surface) {
  const canon = canonicalWordTokens(ayahText);
  const at = (k) => canon[k] || null;
  if (!surface || !at(wordIndex - 1) || sameSurfaceWord(at(wordIndex - 1).text, surface)) {
    const r = wordIndex - 1;
    return {
      token: at(r)?.raw || null,
      tokenIndex: r,
      nextToken: at(r + 1)?.raw || null,
      isLast: r === canon.length - 1,
    };
  }
  const order = [0, 1, -1, 2, -2, 3, -3];
  const match = (eq) => {
    for (const d of order) {
      const r = wordIndex - 1 + d;
      if (r < 0 || r >= canon.length) continue;
      const candidate = canon[r];
      if (
        eq ? sameSurfaceWord(candidate.text, surface) : containsSurfaceWord(candidate.text, surface)
      ) {
        return {
          token: candidate.raw,
          tokenIndex: r,
          nextToken: at(r + 1)?.raw || null,
          isLast: r === canon.length - 1,
        };
      }
    }
    return null;
  };
  return (
    match(true) ||
    match(false) || {
      token: at(wordIndex - 1)?.raw || null,
      tokenIndex: wordIndex - 1,
      nextToken: at(wordIndex)?.raw || null,
      isLast: wordIndex === canon.length,
    }
  );
}

function wordTajweedSection(state, surah, ayah, wordIndex, lang) {
  const doc = state.quran.surahs[String(surah)];
  const ayahText = doc?.ayahs?.find((x) => String(x.number) === String(ayah))?.text;
  if (!ayahText) return '';
  const surface = state.activeWordStudy?.surface || null;
  const resolved = resolvePopupToken(ayahText, wordIndex, surface);
  const token = resolved.token;
  if (!token) return '';
  // Reading order: the first letter AFTER this word decides cross-word
  // rules; it comes from the same tokenizer the rules themselves use.
  const nextUnits = resolved.nextToken ? wordUnits(resolved.nextToken) : [];
  const prefs = tajweedPrefsOf(state);
  const baselineSpans = classifyWordTajweed(token, {
    nextWordFirstBase: nextUnits[0] ? resolved.nextToken[nextUnits[0].start] : null,
    isLastWordOfAyah: resolved.isLast,
  });
  const overlayWord = classifyConventionAyah(ayahText, {
    surah,
    ayah,
    convention: prefs.convention,
  }).find(
    (w) => w.wordIndex === (canonicalWordTokens(ayahText)[resolved.tokenIndex]?.rawIndex ?? -1) + 1
  );
  const allSpans = [
    ...baselineSpans,
    ...(overlayWord?.spans || []).filter((sp) => sp.evidenceLevel === 'rule-level-cited'),
  ];
  const spans = filterSpansByPrefs(allSpans, prefs);
  if (!spans.length) return '';
  // Dedupe identical (rule, range) pairs defensively; sort in reading order.
  const seen = new Set();
  const rows = spans
    .filter((sp) => {
      const key = `${sp.rule}:${sp.start}:${sp.end}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((p1, p2) => p1.start - p2.start || p1.end - p2.end)
    .map((sp) => {
      const rule = TAJWEED_RULES.find((r) => r.id === sp.rule);
      if (!rule || !ruleEnabled(prefs, sp.rule)) return '';
      const name = lang === 'ar' ? rule.name.ar : rule.name.en;
      const nameAlt = lang === 'ar' ? '' : ` \u00B7 ${rule.name.ar}`;
      const desc = lang === 'ar' ? rule.desc.ar : rule.desc.en;
      const color = effectiveRuleColor(prefs, rule);
      return `
        <div class="wti-row">
          <span class="wti-swatch" style="background:${color || 'transparent'}" aria-hidden="true"></span>
          <div class="wti-body">
            <span class="wti-name">${escapeHTML(name)}<span dir="rtl" lang="ar" class="wti-name-alt">${escapeHTML(nameAlt)}</span></span>
            <span class="wti-desc">${escapeHTML(desc)}</span>
            <span class="wti-letters" dir="rtl" lang="ar">${escapeHTML(token.slice(sp.start, sp.end))}</span>
          </div>
        </div>`;
    })
    .join('');
  return `
    <div class="word-study__tajweed">
      <h3 class="word-study__tajweed-label">${t('wordStudy.tajweed', lang)}</h3>
      <div class="word-study__tajweed-arabic" dir="rtl" lang="ar">${colorizeWord(token, spans, prefs)}</div>
      ${rows}
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Word grammar popover                                                */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Word study popup actions (v5.2.75, UP-01): per-word listen / copy /    */
/* share / bookmark. The handlers live in app/handlers/quran.js next to  */
/* the other word-study actions; bookmark state rides the persisted      */
/* wordBookmarks map.                                                    */
/* ------------------------------------------------------------------ */
function wordActionsRow(state, lang, surah, ayah, i) {
  const bmKey = wordBookmarkKey(surah, ayah, i);
  const marked = bmKey ? state.wordBookmarks?.[bmKey] === true : false;
  const ds = `data-surah="${surah}" data-ayah="${ayah}" data-i="${i}"`;
  const bmLabel = marked ? t('wordStudy.bookmarked', lang) : t('wordStudy.bookmark', lang);
  return `
  <div class="word-study__word-actions" role="group" aria-label="${t('wordStudy.title', lang)}">
    <button type="button" class="icon-btn icon-btn--sm" data-action="word-speak" ${ds} aria-label="${t('wordStudy.speak', lang)}" title="${t('wordStudy.speak', lang)}">${icon('volume', { size: 15 })}</button>
    <button type="button" class="icon-btn icon-btn--sm" data-action="word-copy" ${ds} aria-label="${t('wordStudy.copy', lang)}" title="${t('wordStudy.copy', lang)}">${icon('copy', { size: 15 })}</button>
    <button type="button" class="icon-btn icon-btn--sm" data-action="word-share" ${ds} aria-label="${t('wordStudy.share', lang)}" title="${t('wordStudy.share', lang)}">${icon('share', { size: 15 })}</button>
    <button type="button" class="icon-btn icon-btn--sm" data-action="ayah-share" data-surah="${surah}" data-ayah="${ayah}" aria-label="${t('quran.shareAyah', lang)}" title="${t('quran.shareAyah', lang)}">${icon('image', { size: 15 })}</button>
    <button type="button" class="icon-btn icon-btn--sm${marked ? ' icon-btn--active' : ''}" data-action="word-bookmark" ${ds} aria-pressed="${marked}" aria-label="${bmLabel}" title="${bmLabel}">${icon('bookmark', { size: 15 })}</button>
    <button type="button" class="icon-btn icon-btn--sm" data-action="word-bookmarks-open" aria-label="${t('wordStudy.savedWords', lang)}" title="${t('wordStudy.savedWords', lang)}">${icon('bookmark', { size: 15 })}</button>
  </div>`;
}

function wordFallbackActionsRow(state, lang, surah, ayah, i) {
  const bmKey = wordBookmarkKey(surah, ayah, i);
  const marked = bmKey ? state.wordBookmarks?.[bmKey] === true : false;
  const bmLabel = marked ? t('wordStudy.bookmarked', lang) : t('wordStudy.bookmark', lang);
  return `
  <div class="word-study__word-actions" role="group" aria-label="${t('wordStudy.title', lang)}">
    <button type="button" class="icon-btn icon-btn--sm" data-action="ayah-share" data-surah="${surah}" data-ayah="${ayah}" aria-label="${t('quran.shareAyah', lang)}" title="${t('quran.shareAyah', lang)}">${icon('image', { size: 15 })}</button>
    <button type="button" class="icon-btn icon-btn--sm${marked ? ' icon-btn--active' : ''}" data-action="word-bookmark" data-surah="${surah}" data-ayah="${ayah}" data-i="${i}" aria-pressed="${marked}" aria-label="${bmLabel}" title="${bmLabel}">${icon('bookmark', { size: 15 })}</button>
    <button type="button" class="icon-btn icon-btn--sm" data-action="word-bookmarks-open" aria-label="${t('wordStudy.savedWords', lang)}" title="${t('wordStudy.savedWords', lang)}">${icon('bookmark', { size: 15 })}</button>
  </div>`;
}

/**
 * (v5.4.0, P0-1 — ported from the v5.3.0 audit) One labeled study block.
 * Empty data renders an honest one-line hint — the popup never invents
 * content and never hides a section silently. Blocks: definition,
 * syn/ant, root, i'rab.
 */
function wordStudyBlock({ labelKey, lang, bodyHTML, emptyKey = null, extraClass = '' }) {
  const body = (bodyHTML || '').trim();
  if (!body) {
    return `
    <div class="word-study__block word-study__block--empty">
      <h3 class="word-study__block-label">${t(labelKey, lang)}</h3>
      <p class="empty-hint">${t(emptyKey || 'wordStudy.noIrabData', lang)}</p>
    </div>`;
  }
  return `
    <div class="word-study__block${extraClass ? ` ${extraClass}` : ''}">
      <h3 class="word-study__block-label">${t(labelKey, lang)}</h3>
      ${body}
    </div>`;
}

function wordStudyHeader(state, lang, surah, ayah, i) {
  const doc = state.quran?.surahs?.[String(surah)];
  const surahName = doc
    ? lang === 'ar'
      ? doc.nameAr
      : doc.nameEn
    : `${t('quran.surah', lang)} ${surah}`;
  return `
    <header class="word-study__header">
      <h2 id="modal-title-word-study" class="word-study__title">${t('wordStudy.title', lang)}</h2>
      <div class="word-study__header-meta">
        <span>${escapeHTML(String(surahName || ''))} · ${escapeHTML(String(surah))}:${escapeHTML(String(ayah))}</span>
        <span>${t('wordStudy.wordN', lang, { n: digits(i, lang) })}</span>
      </div>
    </header>`;
}

function wordContextHTML(state, lang, surah, ayah, i, word, surface) {
  const text = state.quran?.surahs?.[String(surah)]?.ayahs?.find(
    (row) => String(row.number) === String(ayah)
  )?.text;
  if (!text) return '';
  const resolved = resolvePopupToken(text, Number(i), surface || word?.text || null);
  const token = resolved.token;
  const rawTokens = [...text.matchAll(/\S+/g)];
  const target = canonicalWordTokens(text)[resolved.tokenIndex];
  const match = target ? rawTokens[target.rawIndex] : null;
  const at = match?.index ?? -1;
  const markedToken = match?.[0] || token || '';
  const body =
    at >= 0 && markedToken
      ? `${escapeHTML(text.slice(0, at))}<mark class="word-study__context-mark">${escapeHTML(markedToken)}</mark>${escapeHTML(text.slice(at + markedToken.length))}`
      : escapeHTML(text);
  return `<p class="word-study__context-text" dir="rtl" lang="ar">${body}</p>`;
}

function wordStudyHero(state, lang, word, ref, surah, ayah) {
  const surface = ref?.surface || word?.text || '';
  const context = wordContextHTML(state, lang, surah, ayah, ref?.i, word, surface);
  // (v5.17.4xx) the word standing alone, so the article is restored: the
  // bundled romanization is connected speech and drops it mid-ayah.
  const alone = isolatedTranslit(word);
  const translit =
    lang !== 'ar' && alone
      ? `<p class="word-study__translit" dir="ltr" lang="en">${escapeHTML(alone)}</p>`
      : '';
  return `
    <section class="word-study__hero" aria-label="${t('wordStudy.heroLabel', lang)}">
      <div id="word-study-selected-word" class="word-study__arabic" dir="rtl" lang="ar">${escapeHTML(surface || '—')}</div>
      ${translit}
      ${context ? `<div class="word-study__context"><span class="word-study__context-label">${t('wordStudy.verseContext', lang)}</span>${context}</div>` : ''}
    </section>`;
}

export function buildSavedWordsPanel(state) {
  const lang = state?.settings?.language || 'en';
  const marks =
    state?.wordBookmarks && typeof state.wordBookmarks === 'object' ? state.wordBookmarks : {};
  const entries = Object.entries(marks)
    .filter(([key, value]) => value === true && /^\d{1,3}:\d{1,3}:\d{1,4}$/.test(key))
    .map(([key]) => {
      const [surah, ayah, i] = key.split(':').map(Number);
      return { key, surah, ayah, i };
    })
    .filter(
      ({ surah, ayah, i }) => surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286 && i >= 1
    )
    .sort((a, b) => a.surah - b.surah || a.ayah - b.ayah || a.i - b.i);
  if (!entries.length) {
    return `
    <div class="word-bookmarks">
      <h2 id="modal-title-word-bookmarks">${t('wordStudy.savedWords', lang)}</h2>
      ${emptyStateHTML({
        iconName: 'bookmark',
        title: t('wordStudy.noSavedWords', lang),
        hint: t('wordStudy.noSavedWordsHint', lang),
        actionHTML: `<button type="button" class="btn btn--primary btn--sm" data-action="modal-close">${t('common.close', lang)}</button>`,
      })}
    </div>`;
  }
  const rows = entries
    .map(({ key, surah, ayah, i }) => {
      const word = getWord(state?.quranWords, surah, ayah, i);
      const label = word?.text ? escapeHTML(word.text) : `${surah}:${ayah}:${i}`;
      return `
      <div class="word-bookmark-row">
        <button type="button" class="word-bookmark-row__main" data-action="word-bookmark-open" data-key="${escapeHTML(key)}" data-surah="${surah}" data-ayah="${ayah}" data-i="${i}" aria-label="${escapeHTML(`${t('wordStudy.open', lang)} ${surah}:${ayah}:${i}`)}">
          <span class="word-bookmark-row__word" dir="rtl" lang="ar">${label}</span>
          <span class="word-bookmark-row__ref" dir="ltr">${surah}:${ayah} · ${escapeHTML(t('wordStudy.wordN', lang, { n: digits(i, lang) }))}</span>
        </button>
        <button type="button" class="icon-btn icon-btn--sm" data-action="word-bookmark-remove" data-key="${escapeHTML(key)}" aria-label="${escapeHTML(`${t('common.delete', lang)} ${surah}:${ayah}:${i}`)}" title="${escapeHTML(t('common.delete', lang))}">${icon('trash', { size: 14 })}</button>
      </div>`;
    })
    .join('');
  return `
  <div class="word-bookmarks">
    <h2 id="modal-title-word-bookmarks">${t('wordStudy.savedWords', lang)} <span class="chip__count">${entries.length}</span></h2>
    <div class="word-bookmark-list">${rows}</div>
  </div>`;
}

export function buildWordStudyLoadingPanel(state) {
  const lang = state?.settings?.language || 'en';
  const ref = state?.activeWordStudy || {};
  return `
    <div class="word-study word-study--loading" aria-busy="true" aria-label="${escapeHTML(t('wordStudy.loading', lang))}">
      ${wordStudyHeader(state, lang, ref.surah, ref.ayah, ref.i)}
      <section class="word-study__hero" aria-label="${t('wordStudy.heroLabel', lang)}">
        <div class="word-study__arabic" dir="rtl" lang="ar">${escapeHTML(ref.surface || '…')}</div>
        <p class="word-study__loading-hint" role="status">${t('wordStudy.loadingHint', lang)}</p>
        <div class="word-study__loading-lines" aria-hidden="true"><span></span><span></span><span></span></div>
      </section>
    </div>`;
}

/**
 * (v5.17.366, video walk) Every deferred load needs a terminal state, and this
 * one had none: the sheet could sit on its skeleton - "Preparing meaning,
 * grammar, and source layers…" - for as long as the reader was willing to
 * wait, with no error, no retry and no way to tell slow from failed. The
 * layers do arrive eventually, so the fault was the absence of an answer, not
 * the load. This is the answer, and it carries a control to press.
 */
export function buildWordStudyFailedPanel(state, ref = {}) {
  const lang = state?.settings?.language || 'en';
  const surface = ref?.surface || '';
  return `
    <div class="word-study word-study--failed">
      <header class="word-study__header">
        <h2 id="modal-title-word-study" class="word-study__title">${t('wordStudy.failedTitle', lang)}</h2>
      </header>
      <section class="word-study__hero" aria-label="${t('wordStudy.heroLabel', lang)}">
        ${surface ? `<div class="word-study__arabic" dir="rtl" lang="ar">${escapeHTML(surface)}</div>` : ''}
        <p class="word-study__failed-hint" role="status">${t('wordStudy.failedHint', lang)}</p>
      </section>
      <div class="word-study__cta">
        <button type="button" class="btn btn--primary btn--sm" data-action="word-study-retry" data-surah="${escapeHTML(String(ref.surah ?? ''))}" data-ayah="${escapeHTML(String(ref.ayah ?? ''))}" data-i="${escapeHTML(String(ref.i ?? ''))}" data-surface="${escapeHTML(surface)}">
          ${t('common.retry', lang)}
        </button>
      </div>
    </div>`;
}

function provenanceStateLabel(record, lang) {
  if (record?.state === 'TAFSIR') return t('wordStudy.sourceTafsir', lang);
  if (record?.state === 'CLASSICAL_LEXICON') return t('wordStudy.sourceClassical', lang);
  if (record?.state === 'CURATED') return t('wordStudy.sourceCurated', lang);
  if (record?.state === 'NOT_APPLICABLE') return t('wordStudy.stateNotApplicable', lang);
  if (record?.state === 'NOT_ATTESTED') return t('wordStudy.stateNotAttested', lang);
  return t('wordStudy.sourceCorpus', lang);
}

function provenanceReviewLabel(status, lang) {
  const key =
    {
      CURATED: 'wordStudy.reviewCurated',
      CITED: 'wordStudy.reviewCited',
      UNCITED: 'wordStudy.reviewUncited',
      PENDING: 'wordStudy.reviewPending',
      PENDING_REVIEW: 'wordStudy.reviewPending',
      'N/A': 'wordStudy.reviewNotApplicable',
      INVALID_CITATION: 'wordStudy.reviewInvalidCitation',
    }[status] || 'wordStudy.reviewPending';
  return t(key, lang);
}

function provenanceText(record, lang) {
  if (!record || typeof record !== 'object') return '';
  const parts = [provenanceStateLabel(record, lang)];
  if (record.work) parts.push(`${t('wordStudy.sourceWork', lang)}: ${record.work}`);
  if (record.author) parts.push(`${t('wordStudy.sourceAuthor', lang)}: ${record.author}`);
  if (record.edition) parts.push(`${t('wordStudy.sourceEdition', lang)}: ${record.edition}`);
  if (record.reference) parts.push(`${t('wordStudy.sourceReference', lang)}: ${record.reference}`);
  if (record.url) parts.push(`${t('wordStudy.sourceUrl', lang)}: ${record.url}`);
  if (record.reviewStatus) {
    parts.push(
      `${t('wordStudy.sourceReview', lang)}: ${provenanceReviewLabel(record.reviewStatus, lang)}`
    );
  }
  return `${t('wordStudy.provenance', lang)}: ${parts.join(' · ')}`;
}

function provenanceHTML(record, lang) {
  const text = provenanceText(record, lang);
  return text ? `<p class="word-study__provenance">${escapeHTML(text)}</p>` : '';
}

// (v5.17.54, merged-plan item 7) exported for the inline study tray: the
// sources block has ONE implementation (rule 6) — the tray reuses it so the
// tray and the modal can never disagree about a word's provenance.
export function wordSourcesHTML(study, lang) {
  const tiers = [
    ['wordStudy.contextualMeaning', study?.provenance?.contextual],
    ['wordStudy.definition', study?.provenance?.lemma],
    ['wordStudy.root', study?.provenance?.root],
    ['wordStudy.irab', study?.provenance?.irab],
  ];
  const seen = new Set();
  const rows = [];
  for (const [labelKey, record] of tiers) {
    if (!record || typeof record !== 'object') continue;
    const key = [record.state, record.sourceId, record.work, record.reviewStatus].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(
      `<li class="word-study__source-row"><span class="word-study__source-tier">${t(labelKey, lang)}</span>${provenanceHTML(record, lang)}</li>`
    );
  }
  if (!rows.length) return '';
  return `
    <details class="word-study__sources">
      <summary><span>${t('wordStudy.sources', lang)}</span><span class="word-study__source-count">${rows.length}</span></summary>
      <ul class="word-study__source-list">${rows.join('')}</ul>
    </details>`;
}

/** Definition block body: the lemma dictionary's contextual Arabic entry
 *  + English gloss, else the corpus gloss. Empty when neither exists.
 *  (v5.5.0) the corpus gloss renders in BOTH languages: suppressing it
 *  in Arabic left the Definition block permanently empty for the ~88%
 *  of words the 54-lemma study dictionary does not cover. */
function wordDefinitionBody(state, lang, word, { hideContextualLabel = false } = {}) {
  const dict = dictEntryFor(state.wordDict, word.lemma);
  const study = materializeWordStudy(word, word.study, dict);
  const contextual = study?.contextualMeaning || null;
  const parts = [];
  // (v5.17.367) The dictionary entry comes FIRST, and that is the fix for the
  // heading that had nothing under it. The lemma dictionary has always been
  // loaded - 4,763 entries, every lemma in the book keyed exactly - but the
  // token's corpus contextual meaning was tested first and always exists, so
  // the dictionary's own gloss was shadowed for every word in the Qur'an and
  // "Definition" sat over a corpus gloss that already had a label of its own.
  // The block now shows the definition it has, and the corpus meaning keeps
  // its own labelled place underneath.
  if (dict?.ar) {
    parts.push(`<p class="word-study__dict-ar" dir="rtl" lang="ar">${escapeHTML(dict.ar)}</p>`);
  }
  if (dict?.en) {
    parts.push(`<p class="word-study__study-label">${t('wordStudy.englishTranslation', lang)}</p>`);
    parts.push(`<p class="word-study__dict-en" dir="auto" lang="en">${escapeHTML(dict.en)}</p>`);
  }
  // (v5.17.367) For 70% of the book's tokens the corpus tier's "contextual
  // meaning" IS the lemma dictionary gloss, copied in at build time - 53,923
  // of 77,429 tokens name 'lemma-dictionary' as their source. Printing both
  // would show the same sentence twice under two labels, which is its own kind
  // of untrue. When the two say the same thing, the definition stands alone.
  const corpusRepeatsDefinition = Boolean(dict?.ar && contextual?.ar && contextual.ar === dict.ar);
  if (contextual?.ar && !corpusRepeatsDefinition) {
    const labelKey =
      contextual.provenance?.state === 'TAFSIR'
        ? 'wordStudy.contextualMeaning'
        : 'wordStudy.corpusMeaning';
    // when the block itself is already titled with this label, printing it
    // again one line down is the same words twice.
    if (!hideContextualLabel)
      parts.push(`<p class="word-study__study-label">${t(labelKey, lang)}</p>`);
    parts.push(
      `<p class="word-study__dict-ar" dir="rtl" lang="ar">${escapeHTML(contextual.ar)}</p>`
    );
  }
  // The English gloss falls back the way it always did when the dictionary
  // has none of its own, so a word with no dictionary entry still reads.
  if (!dict?.en) {
    const en = study?.englishTranslation || contextual?.en || word.en || '';
    if (en) {
      parts.push(
        `<p class="word-study__study-label">${t('wordStudy.englishTranslation', lang)}</p>`
      );
      parts.push(`<p class="word-study__dict-en" dir="auto" lang="en">${escapeHTML(en)}</p>`);
    }
  }
  return parts.join('');
}

function wordSynAntBody(state, lang, word) {
  const dict = dictEntryFor(state.wordDict, word.lemma);
  const study = materializeWordStudy(word, word.study, dict);
  if (!dict && !word.lemma && study?.synonyms?.state !== 'NOT_APPLICABLE') return '';
  const synonyms = Array.isArray(study?.synonyms?.ar) ? study.synonyms.ar : [];
  const antonyms = Array.isArray(study?.antonyms?.ar) ? study.antonyms.ar : [];
  const synState = study?.synonyms?.state || 'NOT_ATTESTED';
  const antState = study?.antonyms?.state || 'NOT_ATTESTED';
  const synNote = lang === 'ar' ? study?.synonyms?.noteAr || '' : study?.synonyms?.noteEn || '';
  const antNote = lang === 'ar' ? study?.antonyms?.noteAr || '' : study?.antonyms?.noteEn || '';
  const stateNote = (listState) =>
    listState === 'NOT_APPLICABLE'
      ? t('wordStudy.stateNotApplicable', lang)
      : listState === 'NOT_ATTESTED'
        ? t('wordStudy.stateNotAttested', lang)
        : '';
  const chips = (list, labelKey, listState, note) =>
    list.length
      ? `<div class="word-study__synrow"><span class="word-study__syn-label">${t(labelKey, lang)}</span> ${list.map((x) => `<span class="chip chip--basis chip--sm" dir="rtl" lang="ar">${escapeHTML(x)}</span>`).join('')}</div>`
      : `<div class="word-study__synrow"><span class="word-study__syn-label">${t(labelKey, lang)}</span> <span class="word-study__state-hint">${escapeHTML(note || stateNote(listState))}</span></div>`;
  return `${chips(synonyms, 'wordStudy.synonyms', synState, synNote)}${chips(antonyms, 'wordStudy.antonyms', antState, antNote)}`;
}

/**
 * (v5.17.368, reviewer) The root block's "Qur'anic semantic bridge" printed the
 * contextual meaning unconditionally, so for the 53,923 tokens whose corpus
 * meaning IS the dictionary gloss the sheet said the same sentence twice under
 * two labels - the repetition 5.17.367 was released to stop, one block lower.
 *
 * Equality is not the test. The reviewer's case is a bridge reading «العدد ستة»
 * under a Definition reading «من معنى الجذر: العدد ستة»: the same sentence with
 * the definition's own prefix in front of it, which a string comparison sees as
 * two different sentences. The question is whether the bridge tells the reader
 * anything the definition has not already said, so the comparison strips the
 * shared prefix and asks containment in both directions.
 */
function saysNothingNew(candidate, already) {
  const norm = (value) =>
    String(value || '')
      .replace(/^\s*من\s+معنى\s+الجذر\s*[:：]\s*/, '')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[\s\u00A0]+/g, ' ')
      .trim();
  const a = norm(candidate);
  const b = norm(already);
  if (!a || !b) return false;
  return a === b || b.includes(a) || a.includes(b);
}

function rootMeaningBody(rootData, lang, cited, definitionText = '') {
  if (!rootData) return `<p class="empty-hint">${t('wordStudy.noRootMeaningData', lang)}</p>`;
  const labelKey = cited ? 'wordStudy.classicalUsage' : 'wordStudy.rootCore';
  // (v5.17.370) THE PAIR IS RENDERED OR SUPPRESSED TOGETHER. v5.17.367 put the
  // saysNothingNew guard on the Arabic bridge alone, so for a word whose bridge
  // repeated the definition the label and the Arabic sentence disappeared while
  // the English sentence stayed on screen with nothing over it - the repetition
  // the guard exists to remove, now unlabelled, and in the Arabic UI an English
  // paragraph with no Arabic above it. The condition belongs where the pair is
  // rendered, not on each string separately: this is the second fault in two
  // days of the same shape, a fix landing on one of two places that needed it.
  const showBridge =
    !!rootData.quranicBridgeAr && !saysNothingNew(rootData.quranicBridgeAr, definitionText);
  const bridge = showBridge
    ? `<p class="word-study__study-label">${t('wordStudy.quranicBridge', lang)}</p><p class="word-study__root-meaning" dir="rtl" lang="ar">${escapeHTML(rootData.quranicBridgeAr)}</p>${rootData.quranicBridgeEn ? `<p class="word-study__root-meaning-en" dir="ltr" lang="en">${escapeHTML(rootData.quranicBridgeEn)}</p>` : ''}`
    : '';
  return `${rootData.rootLetters?.length ? `<p class="word-study__root-letters" dir="rtl" lang="ar">${escapeHTML(rootData.rootLetters.join(' · '))}</p>` : ''}${rootData.classicalUsageAr ? `<p class="word-study__study-label">${t(labelKey, lang)}</p><p class="word-study__root-meaning" dir="rtl" lang="ar">${escapeHTML(rootData.classicalUsageAr)}</p>` : rootData.ar ? `<p class="word-study__root-meaning" dir="rtl" lang="ar">${escapeHTML(rootData.ar)}</p>` : ''}${rootData.classicalUsageEn ? `<p class="word-study__root-meaning-en" dir="ltr" lang="en">${escapeHTML(rootData.classicalUsageEn)}</p>` : rootData.en ? `<p class="word-study__root-meaning-en" dir="ltr" lang="en">${escapeHTML(rootData.en)}</p>` : ''}${bridge}`;
}

/** The Arabic sentence the Definition block shows for this word, so the root's
 *  bridge can tell whether it would repeat it. One resolver, used by both
 *  blocks: the definition's own precedence, not a second copy of it. */
function definitionArabicFor(state, word) {
  const dict = dictEntryFor(state.wordDict, word.lemma);
  const study = materializeWordStudy(word, word.study, dict);
  const contextual = study?.contextualMeaning || null;
  return String(dict?.ar || contextual?.ar || '').trim();
}

function wordRootBody(state, lang, word, surah, ayah) {
  const { count, sample } = rootOccurrences(state.quranRoots, word.root, surah, ayah, 8);
  // (v5.17.366) a count is drawn only when the roots index answered. The
  // browse button goes with it: it prints the same number, and without the
  // index it has nothing to browse either.
  const countKnown = Number.isFinite(count);
  const meaning = rootStudyEntryFor(state.rootsMeaning, word.root);
  const study = materializeWordStudy(word, word.study, null, meaning);
  const et = study?.etymology || null;
  if (!word.root && !et) return '';
  const rootLabel = et?.root || word.root || t('wordStudy.rootNotApplicable', lang);
  const rootData = et || meaning;
  const cited = study?.provenance?.root?.state === 'CLASSICAL_LEXICON';
  const meaningHtml = rootMeaningBody(rootData, lang, cited, definitionArabicFor(state, word));
  return `
      <div class="word-study__root-head">
        <span class="word-study__root-text" dir="rtl" lang="ar">${escapeHTML(rootLabel)}</span>
        ${word.root && countKnown ? `<span class="word-study__root-count">${t('wordStudy.rootCount', lang, { n: timeCount(count, lang) })}</span>` : ''}
      </div>
      ${meaningHtml}
      ${
        sample.length
          ? `
      <p class="word-study__root-hint">${t('wordStudy.rootHint', lang)}</p>
      <div class="word-study__root-chips">
        ${sample
          .map(
            (o) => `
          <button type="button" class="chip chip--basis" data-action="root-jump" data-surah="${o.s}" data-ayah="${o.a}">
            <span dir="rtl" lang="ar">${escapeHTML(o.t || '')}</span>
            <span class="word-study__root-ref" dir="ltr">${o.s}:${o.a}</span>
          </button>`
          )
          .join('')}
      </div>`
          : ''
      }
      ${
        word.root && countKnown
          ? `<button type="button" class="btn btn--secondary btn--sm word-study__root-browse" data-action="roots-open" data-root="${escapeHTML(word.root)}">${t('wordStudy.rootBrowse', lang, { n: digits(count, lang) })}</button>`
          : word.root
            ? ''
            : `<p class="word-study__state-hint">${t('wordStudy.stateNotApplicable', lang)}</p>`
      }`;
}

function wordIrabBody(word, lang) {
  const line = word.study?.irab?.[lang === 'ar' ? 'ar' : 'en'] || wordIrabLine(word, lang);
  const tags = wordDetailTags(word, lang);
  const tagsHtml = tags.length
    ? `<div class="word-study__tags">${tags.map((tg) => `<span class="chip chip--basis chip--sm">${escapeHTML(tg)}</span>`).join('')}</div>`
    : '';
  if (!line && !tagsHtml) return '';
  return `${line ? `<p class="word-study__irab-line">${escapeHTML(line)}</p>` : ''}${tagsHtml}`;
}

export function buildWordStudyPanel(state) {
  const lang = state.settings.language;
  const ref = state.activeWordStudy;
  if (!ref) return '';
  const { surah, ayah, i } = ref;
  // (v5.2.75, UP-09) "look-alike ayah?" chip when this ayah sits in a
  // computed mutashabihat pair — opening the sibling's study, reusing
  // the root-jump action. Needs loaded surah docs; otherwise silent.
  let lookalike = '';
  try {
    const pair = pairForAyah(buildSimilarPairs(state.quran.surahs), surah, ayah);
    if (pair) {
      const sib =
        `${pair.a.s}:${pair.a.a}` === `${Number(surah)}:${Number(ayah)}` ? pair.b : pair.a;
      lookalike = `
      <button type="button" class="chip chip--basis" data-action="root-jump" data-surah="${sib.s}" data-ayah="${sib.a}">
        ${t('wordStudy.lookalike', lang, { ref: `${sib.s}:${sib.a}` })}
      </button>`;
    }
  } catch {
    lookalike = '';
  }
  const word = getWord(state.quranWords, surah, ayah, i, ref.surface || null);
  const header = wordStudyHeader(state, lang, surah, ayah, i);
  const hero = wordStudyHero(state, lang, word, ref, surah, ayah);

  // (v5.17.370, reviewer) A FAILED TIER IS CHECKED BEFORE THE WORD IS.
  // v5.17.368 put this check inside `if (!word)`, so it only fired when no word
  // object existed at all. With every word-study file blocked the word index
  // still answered, the sheet went down its normal path, dropped the
  // transliteration, the counts, every heading and half the icons, and printed
  // "Tap any word for its tajweed rules - grammar and roots appear when word
  // data has loaded": a description of normal operation over a failure, with
  // no Retry anywhere. A reader on a poor connection could not tell a failure
  // from a word that has no study entry. The failure is a property of the tier,
  // not of the word, so it is decided here, once, for both paths.
  if (state.loadErrors?.['quran-words']) {
    return `
    <div class="word-study word-study--failed">
      ${header}
      ${hero}
      ${loadErrorStateHTML({ lang, tierKey: 'quran-words', t })}
    </div>`;
  }

  if (!word) {
    const doc = state.quran.surahs[String(surah)];
    const ayahText = doc?.ayahs?.find((x) => String(x.number) === String(ayah))?.text;
    const token = ayahText ? resolvePopupToken(ayahText, i, ref.surface || null).token : null;
    const tajweedHTML = token ? wordTajweedSection(state, surah, ayah, i, lang) : '';
    return `
    <div class="word-study word-study--fallback">
      ${header}
      ${hero}
      ${wordFallbackActionsRow(state, lang, surah, ayah, i)}
      ${token ? `<p class="word-study__fallback-note">${t('wordStudy.tajweedOnly', lang)}</p>` : `<p class="empty-hint">${t('wordStudy.noData', lang)}</p>`}
      ${tajweedHTML}
      ${lookalike ? `<div class="word-study__lookalike">${lookalike}</div>` : ''}
      <div class="word-study__cta">
        <button type="button" class="btn btn--primary btn--sm" data-action="tafsir-open" data-surah="${surah}" data-ayah="${ayah}">
          ${icon('book', { size: 15 })} ${t('wordStudy.openTafsir', lang)} ${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 15 })}
        </button>
      </div>
    </div>`;
  }

  const { prefixes, suffixes } = wordAffixLabels(word, lang);
  const dictForCard = dictEntryFor(state.wordDict, word.lemma);
  const rootMeaningForCard = rootStudyEntryFor(state.rootsMeaning, word.root);
  const studyForCard = materializeWordStudy(word, word.study, dictForCard, rootMeaningForCard);

  const affixHtml = (list, labelKey) =>
    list.length
      ? `
    <div class="word-study__affixes">
      <span class="word-study__affixes-label">${t(labelKey, lang)}</span>
      ${list.map((p) => `<span class="chip chip--basis">${escapeHTML(p.form)} — ${escapeHTML(p.label)}</span>`).join('')}
    </div>`
      : '';

  // (v5.4.0, P0-1 — ported from the v5.3.0 audit) the four study blocks —
  // definition, synonyms/antonyms, root, i'rab — each with an honest
  // empty state when its data tier is missing. The legacy
  // word-study__meanings anchor rides the definition block only when the
  // dict tier actually has content (the UP-01 gate: no hollow meanings
  // section without the tier).
  const hasMeanings = Boolean(
    dictForCard &&
    (dictForCard.ar || dictForCard.en || dictForCard.syn.length || dictForCard.ant.length)
  );
  // (v5.17.366, video walk) "Definition" is the name of the lemma dictionary
  // tier. With that tier absent the block still drew its heading over the
  // corpus gloss, which is a heading naming a layer the sheet does not have.
  // Without the tier the block is titled with what it actually holds.
  const definitionBlock = wordStudyBlock({
    labelKey: hasMeanings ? 'wordStudy.definition' : 'wordStudy.corpusMeaning',
    lang,
    bodyHTML: wordDefinitionBody(state, lang, word, { hideContextualLabel: !hasMeanings }),
    emptyKey: 'wordStudy.noMeaningData',
    extraClass: hasMeanings ? 'word-study__meanings' : '',
  });
  const synAntBlock = wordStudyBlock({
    labelKey: 'wordStudy.synAnt',
    lang,
    bodyHTML: wordSynAntBody(state, lang, word),
    emptyKey: 'wordStudy.noSynAntData',
  });
  const rootBlock = wordStudyBlock({
    labelKey: 'wordStudy.root',
    lang,
    bodyHTML: wordRootBody(state, lang, word, surah, ayah),
    emptyKey: 'wordStudy.noRootData',
  });
  const irabBlock = wordStudyBlock({
    labelKey: 'wordStudy.irab',
    lang,
    bodyHTML: wordIrabBody(word, lang),
    emptyKey: 'wordStudy.noIrabData',
  });

  // (v5.17.366, video walk) the action row used to be sticky INSIDE the
  // sheet's own scroll box, so content passed underneath it and the last
  // line a reader needed - the provenance note, the English gloss - ended
  // up behind the control meant to take them further. The sheet is a column
  // now: a fixed header, a scroll region with the content, and the action as
  // a footer below it. Nothing can be covered because nothing shares space
  // with the bar.
  return `
  <div class="word-study">
    ${header}
    <div class="word-study__scroll">
    ${hero}
    ${wordActionsRow(state, lang, surah, ayah, i)}
    ${definitionBlock}
    ${synAntBlock}
    ${irabBlock}
    ${affixHtml(prefixes, 'wordStudy.prefix')}
    ${affixHtml(suffixes, 'wordStudy.suffix')}
    ${rootBlock}
    ${wordTajweedSection(state, surah, ayah, i, lang)}
    ${wordSourcesHTML(studyForCard, lang)}
    ${lookalike ? `<div class="word-study__lookalike">${lookalike}</div>` : ''}
    </div>
    <div class="word-study__cta">
      <button type="button" class="btn btn--primary btn--sm" data-action="tafsir-open" data-surah="${surah}" data-ayah="${ayah}">
        ${icon('book', { size: 15 })} ${t('wordStudy.openTafsir', lang)} ${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 15 })}
      </button>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Multi-source tafsir panel                                           */
/* ------------------------------------------------------------------ */

/**
 * (v5.2.89, P0-2) Waqf & portion marks of the Uthmani print, rendered as
 * the Mushaf settings' reference legend. Codepoints mirror the ornament
 * table in domain/tajweed.js (the same signs the canonical tokenizer
 * treats as letterless): مـ U+06D8, صلى U+06D6, قلى U+06D7, ج U+06DA,
 * ∴ U+06DB, ۞ U+06DE, ۩ U+06E9. The hizb/sajdah pair is deliberately
 * adjacent here so the two never read as one set.
 */
const WAQF_MARKS = Object.freeze([
  { mark: '\u06D8', nameKey: 'mushaf.waqf_lazim', descKey: 'mushaf.waqf_lazim_d' },
  { mark: '\u06DA', nameKey: 'mushaf.waqf_jim', descKey: 'mushaf.waqf_jim_d' },
  { mark: '\u06D6', nameKey: 'mushaf.waqf_sila', descKey: 'mushaf.waqf_sila_d' },
  { mark: '\u06D7', nameKey: 'mushaf.waqf_qila', descKey: 'mushaf.waqf_qila_d' },
  { mark: '\u06DB', nameKey: 'mushaf.waqf_murakhkhas', descKey: 'mushaf.waqf_murakhkhas_d' },
  { mark: '\u06DE', nameKey: 'mushaf.waqf_hizb', descKey: 'mushaf.waqf_hizb_d' },
  { mark: '\u06E9', nameKey: 'mushaf.waqf_sajdah', descKey: 'mushaf.waqf_sajdah_d' },
]);

/** Turn a raw tafsir string into readable HTML: recognizes the
 *  "* SectionName:" headers several grammar sources use (i'rab/sarf/
 *  balagha/fawaid), highlights ﴿word﴾-marked segments some sources use,
 *  and turns blank lines into paragraph breaks. Falls back to plain
 *  paragraphs for ordinary tafsir prose that has neither. */
export function formatArabicCommentary(raw) {
  if (!raw) return '';
  const escaped = escapeHTML(raw);
  const hasSections = /(^|\n)\s*\*\s*[^:\n]{2,20}:/.test(escaped);
  let html;
  if (hasSections) {
    const parts = escaped.split(/(?:^|\n)\s*\*\s*([^:\n]{2,20}):\s*/).filter((s) => s !== '');
    // parts alternates [preamble?, title, body, title, body, ...]
    let out = '';
    let idx = 0;
    if (parts.length % 2 === 1) {
      out += paragraphize(parts[0]);
      idx = 1;
    }
    for (; idx < parts.length - 1; idx += 2) {
      // (F-010) h3, not h4: these head sections under the modal's h2 —
      // skipping a level breaks screen-reader heading navigation.
      out += `<h3 class="tafsir-section-h">${parts[idx]}</h3>${paragraphize(parts[idx + 1])}`;
    }
    html = out;
  } else {
    html = paragraphize(escaped);
  }
  return html.replace(
    /\uFD3F([^\uFD3E]*)\uFD3E/g,
    '<span class="tafsir-word-mark">\uFD3F$1\uFD3E</span>'
  );
}
function paragraphize(s) {
  return s
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p) => `<p>${p.trim().replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/**
 * (v5.2.63) English commentary formatter: plain escaped paragraphs only.
 * The Arabic section-header pass (`* Title:`) would misfire on English
 * prose punctuation, so English never runs through it — same paragraph
 * rhythm, no invented structure.
 */
export function formatEnglishCommentary(raw) {
  if (!raw) return '';
  return paragraphize(escapeHTML(raw));
}

/** True for catalog editions whose text reads left-to-right (English). */
export function isEnglishEdition(edition) {
  return !!edition && edition.lang === 'en';
}

/** Commentary body for an edition: direction, language and formatter
 *  follow the edition, never the UI language. */
export function editionBodyHTML(edition, text) {
  if (isEnglishEdition(edition)) {
    return `<div class="tafsir-panel__body" dir="ltr" lang="en">${formatEnglishCommentary(text)}</div>`;
  }
  return `<div class="tafsir-panel__body" dir="rtl" lang="ar">${formatArabicCommentary(text)}</div>`;
}

/**
 * The tabbed panel: one tab per catalog edition. `activeId` is which tab
 * is currently selected (session state in state.mushafSession, set by the
 * study-modal flows — the panel itself stays pure).
 */
export function buildTafsirPanel(state, surah, ayah, activeId) {
  const lang = state.settings.language;
  const editions = state.tafsirEditions;
  if (!editions) {
    // v4.1: editions-catalog failure gets an inline error + Retry instead
    // of a permanent skeleton.
    if (state.loadErrors?.['tafsir-editions']) {
      return `<div class="tafsir-panel">${loadErrorStateHTML({ lang, tierKey: 'tafsir-editions', t })}</div>`;
    }
    return `<div class="tafsir-panel">${skeletonLines(lang, [46, 94, 90, 66])}</div>`;
  }
  const { bundled, remote } = splitEditions(editions);
  const allEditions = [...bundled, ...remote];
  // (v5.17.341) One resolver, shared with the handler that opens this panel:
  // `activeTafsirEditionId` owns the fallback chain so the edition named here
  // is the edition whose text gets requested.
  const active = activeTafsirEditionId(state, activeId);
  const activeEdition = allEditions.find((edition) => edition.id === active);

  const tabBtn = (ed) => {
    const categoryKey =
      ed.category === 'grammar' ? 'tafsir.categoryGrammar' : 'tafsir.categoryTafsir';
    return `
    <button type="button" role="tab" id="tafsir-tab-${ed.id}" aria-controls="tafsir-panel-content" aria-selected="${active === ed.id}" tabindex="${active === ed.id ? '0' : '-1'}" class="tafsir-tab ${active === ed.id ? 'tafsir-tab--active' : ''}" data-action="tafsir-tab" data-edition="${escapeHTML(ed.id)}" data-surah="${surah}" data-ayah="${ayah}">
      <span class="tafsir-tab__name">${escapeHTML(pickLocale({ en: ed.nameEn, ar: ed.nameAr }, lang))}</span>
      <span class="tafsir-tab__category">${t(categoryKey, lang)}</span>
      ${!ed.bundled ? `<span class="tafsir-tab__cloud">${icon('download', { size: 11 })}</span>` : ''}
    </button>`;
  };

  let body;
  if (!activeEdition) {
    body = `<p class="panel__subtext">${t('tafsir.pickSource', lang)}</p>`;
  } else {
    const cachedSurah = state.tafsir?.[activeEdition.id]?.[String(surah)];
    const text = cachedSurah?.[String(ayah)];
    if (typeof text === 'string' && text.trim()) {
      body = editionBodyHTML(activeEdition, text);
    } else if (cachedSurah && typeof cachedSurah === 'object') {
      // (v5.17.53, merged-plan item 6) empty ayahs speak through the ONE
      // missing-data pattern (single source: missingData.tafsir-missing).
      body = missingDataHTML({ kind: 'tafsir-missing', lang, t });
    } else if (state.loadErrors?.['tafsir-text']) {
      body = `<div class="tafsir-panel__loading">${loadErrorStateHTML({ lang, tierKey: 'tafsir-text', t })}</div>`;
    } else if (activeEdition.bundled && isTafsirTextInFlight(activeEdition.id, surah)) {
      // (v5.17.341) A skeleton only while a request is actually in flight. It
      // used to stand in for "bundled and not cached", which on the reading
      // surface meant a permanent shimmer over text nobody had asked for.
      body = `<div class="tafsir-panel__loading">${skeletonLines(lang, [92, 86, 60])}</div>`;
    } else if (activeEdition.bundled) {
      body = missingDataHTML({ kind: 'tafsir-missing', lang, t });
    } else {
      // (v5.17.53, merged-plan item 6) uncached remote editions speak through
      // the ONE missing-data pattern; the download action is preserved.
      body = `
        <div class="tafsir-panel__remote">
          ${missingDataHTML({ kind: 'offline-missing', lang, t })}
          <button type="button" class="btn btn--primary btn--sm" data-action="tafsir-download" data-edition="${activeEdition.id}" data-surah="${surah}" data-ayah="${ayah}">
            ${icon('download', { size: 15 })} ${t('tafsir.download', lang)}
          </button>
        </div>`;
    }
  }

  const activeTabId = activeEdition ? `tafsir-tab-${activeEdition.id}` : '';
  const compareBlock = buildTafsirCompare(state, surah, ayah, allEditions, activeEdition?.id, lang);
  const sourceMeta = activeEdition
    ? `
      <div class="tafsir-panel__source-meta" aria-label="${escapeHTML(t('tafsir.sourceContext', lang))}">
        <div class="tafsir-panel__source-meta-main">
          <span class="tafsir-panel__source-name">${escapeHTML(pickLocale({ en: activeEdition.nameEn, ar: activeEdition.nameAr }, lang))}</span>
          <span class="tafsir-panel__source-author">${escapeHTML(pickLocale({ en: activeEdition.authorEn, ar: activeEdition.authorAr }, lang))}</span>
        </div>
        <span class="tafsir-panel__source-kind">${t(activeEdition.category === 'grammar' ? 'tafsir.categoryGrammar' : 'tafsir.categoryTafsir', lang)}</span>
      </div>`
    : '';

  return `
  <div class="tafsir-panel">
    <div class="tafsir-panel__context">
      <div>
        <p class="tafsir-panel__kicker">${escapeHTML(t('tafsir.title', lang))}</p>
        <p class="tafsir-panel__ayah-ref" dir="ltr">${Number(surah)}:${Number(ayah)}</p>
      </div>
      ${sourceMeta}
    </div>
    <div class="tafsir-tabs" role="tablist" aria-label="${t('tafsir.title', lang)}">
      ${bundled.map(tabBtn).join('')}
      ${remote.length ? `<span class="tafsir-tabs__sep"></span>${remote.map(tabBtn).join('')}` : ''}
    </div>
    <div class="tafsir-panel__content" role="tabpanel" id="tafsir-panel-content" ${activeTabId ? `aria-labelledby="${activeTabId}"` : ''} tabindex="0">${body}</div>
    ${compareBlock}
  </div>`;
}

/**
 * Tafsir compare: extra sources beneath the active tab. Each picker offers
 * every other edition — bundled, cached remote, and uncached remote (an
 * uncached remote renders its own download button below instead of
 * picker-only silence). Choices persist in settings.tafsirCompareB/C; a
 * stale id renders only the picker, never an error.
 * (v5.2.78, UP-06) two compare slots: B (second source) + C (third).
 */
function buildTafsirCompareSlot(state, surah, ayah, editions, activeId, slotKey, labelKey, lang) {
  const picked = state.settings[slotKey] || null;
  const others = slotKey === 'tafsirCompareC' ? state.settings.tafsirCompareB : null;
  const options = editions.filter((ed) => ed.id !== activeId && ed.id !== others);
  const chipFor = (id, label, on) => `
    <button type="button" class="chip ${on ? 'chip--active' : ''}" data-action="tafsir-compare" data-slot="${slotKey === 'tafsirCompareC' ? 'C' : 'B'}" data-edition="${escapeHTML(id)}" data-surah="${surah}" data-ayah="${ayah}" aria-pressed="${on}">
      ${escapeHTML(label)}
    </button>`;
  const picker = `
    <div class="tafsir-compare__pick" role="group" aria-label="${t(labelKey, lang)}">
      <span class="tafsir-compare__label">${t(labelKey, lang)}</span>
      ${chipFor('', t('tafsir.compareOff', lang), !picked)}
      ${options.map((ed) => chipFor(ed.id, pickLocale({ en: ed.nameEn, ar: ed.nameAr }, lang), picked === ed.id)).join('')}
    </div>`;

  let second = '';
  if (picked && picked !== activeId && picked !== others) {
    const ed = editions.find((e) => e.id === picked);
    const text = ed ? state.tafsir?.[ed.id]?.[String(surah)]?.[String(ayah)] : null;
    if (ed && text) {
      second = `
      <p class="tafsir-panel__author">${escapeHTML(pickLocale({ en: ed.authorEn, ar: ed.authorAr }, lang))}</p>
      ${editionBodyHTML(ed, text)}`;
    } else if (
      ed &&
      state.tafsir?.[ed.id]?.[String(surah)] &&
      typeof state.tafsir[ed.id][String(surah)] === 'object'
    ) {
      // (v5.17.53, merged-plan item 6) compare-slot empties share the same
      // single source as the primary tab above.
      second = missingDataHTML({ kind: 'tafsir-missing', lang, t });
    } else if (ed && ed.bundled && isTafsirTextInFlight(ed.id, surah)) {
      second = `<div class="tafsir-panel__loading">${skeletonLines(lang, [92, 86, 60])}</div>`;
    } else if (ed && ed.bundled) {
      second = missingDataHTML({ kind: 'tafsir-missing', lang, t });
    } else if (ed && !ed.bundled) {
      // (v5.2.74, UP-08) uncached remote second source: its own explicit
      // download — the primary tab no longer owns this flow alone.
      // (v5.17.53, merged-plan item 6) same single source as above.
      second = `
      <div class="tafsir-panel__remote">
        ${missingDataHTML({ kind: 'offline-missing', lang, t })}
        <button type="button" class="btn btn--primary btn--sm" data-action="tafsir-compare-download" data-edition="${escapeHTML(ed.id)}" data-surah="${surah}" data-ayah="${ayah}">
          ${icon('download', { size: 15 })} ${t('tafsir.download', lang)}
        </button>
      </div>`;
    }
    // Unknown id: picker only (above) — never an error.
  }
  if (!options.length && !second) return '';
  return `
    <div class="tafsir-compare">
      ${picker}
      ${second ? `<div class="tafsir-compare__body">${second}</div>` : ''}
    </div>`;
}

/**
 * One rule's citation, as a reader sees it in the legend: the work, the line
 * reference, and — when authorities disagree — the disagreement itself.
 *
 * A contested rule shows the spread rather than a verdict, because the app
 * has no standing to pick between them: six of the twenty madd and qalqalah
 * entries are contested, which is the honest state of the material.
 */
function tajweedSourceLine(ruleId, lang) {
  const c = tajweedCitation(ruleId, lang);
  if (!c) {
    // Deliberately not silent. An uncited rule is a defect, and hiding it
    // here would hide it from the tests too.
    return `<div class="tajweed-legend__source tajweed-legend__source--missing">${escapeHTML(
      t('mushaf.tajweedUncited', lang)
    )}</div>`;
  }
  const parts = [
    `<div class="tajweed-legend__source">${escapeHTML(t('mushaf.tajweedSource', lang))}: ${escapeHTML(c.title)} ${escapeHTML(c.lines)}</div>`,
  ];
  for (const alternate of c.also || []) {
    parts.push(
      `<div class="tajweed-legend__source tajweed-legend__source--also">${escapeHTML(
        t('mushaf.tajweedSource', lang)
      )}: ${escapeHTML(alternate.title)} ${escapeHTML(alternate.lines)}</div>`
    );
  }
  if (c.review === 'contested' && c.caveat) {
    parts.push(
      `<div class="tajweed-legend__caveat">${escapeHTML(c.caveat[lang] || c.caveat.en)}</div>`
    );
  }
  for (const source of c.also || []) {
    const label = lang === 'ar' ? 'مرجع إضافي' : 'Additional source';
    const openLabel = lang === 'ar' ? 'فتح المصدر' : 'Open source';
    const link = source.url
      ? ` <a class="tajweed-legend__source-link" href="${escapeHTML(source.url)}" target="_blank" rel="noopener noreferrer">${openLabel}</a>`
      : '';
    parts.push(
      `<div class="tajweed-legend__source">${escapeHTML(label)}: ${escapeHTML(source.title)} — ${escapeHTML(source.author)}${link}</div>`
    );
  }
  return parts.join('');
}

function buildTafsirCompare(state, surah, ayah, editions, activeId, lang) {
  return (
    buildTafsirCompareSlot(
      state,
      surah,
      ayah,
      editions,
      activeId,
      'tafsirCompareB',
      'tafsir.compare',
      lang
    ) +
    buildTafsirCompareSlot(
      state,
      surah,
      ayah,
      editions,
      activeId,
      'tafsirCompareC',
      'tafsir.compareC',
      lang
    )
  );
}

/**
 * The full study modal: Arabic text + translation/bookmark/play/copy
 * (identical to the previous ayah-detail modal) with the tafsir panel
 * appended below it. Used as the single "ayah detail" surface in both
 * reading modes now.
 */
export function buildAyahStudyExtras(state, surah, ayah, activeTafsirId) {
  return `
    <div class="ayah-study-divider"></div>
    ${buildTafsirPanel(state, surah, ayah, activeTafsirId)}`;
}

/* ------------------------------------------------------------------ */
/* Mushaf display settings                                             */
/* ------------------------------------------------------------------ */

export function buildMushafSettingsPanel(state) {
  const lang = state.settings.language;
  const prefs = state.settings.mushafPrefs;
  const tPrefs = tajweedPrefsOf(state);
  // Defense-in-depth (review v3.3 B1): sanitized upstream, but the slider
  // value attributes still interpolate prefs — emit clamped numbers only.
  // (v4.5) the range widened to match the new pinch-zoom / ctrl+wheel span.
  const fontScale = clamp(Number(prefs.fontScale) || 1, 0.6, 2.2);
  const lineSpacing = clamp(Number(prefs.lineSpacing) || 1, 0.85, 1.3);

  const fontRow = MUSHAF_FONTS.map(
    (f) => `
    <button type="button" class="mushaf-settings__font ${prefs.font === f.id ? 'mushaf-settings__font--active' : ''}" data-action="mushaf-set-font" data-font="${f.id}" style="font-family:${f.family}">
      <span class="mushaf-settings__font-sample" dir="rtl" lang="ar">${'\u0628\u0650\u0633\u0652\u0645\u0650 \u0627\u0644\u0644\u0651\u064e\u0647\u0650'}</span>
      <span class="mushaf-settings__font-name">${escapeHTML(pickLocale(f.name, lang))}</span>
    </button>`
  ).join('');

  const paperRow = MUSHAF_PAPERS.map(
    (p) => `
    <button type="button" class="mushaf-settings__paper ${prefs.paper === p.id ? 'mushaf-settings__paper--active' : ''}" data-action="mushaf-set-paper" data-paper="${p.id}" style="background:${p.bg};color:${p.ink};border-color:${p.border}" aria-label="${escapeHTML(pickLocale(p.name, lang))}" title="${escapeHTML(pickLocale(p.name, lang))}">
      ${prefs.paper === p.id ? icon('check', { size: 14 }) : ''}
    </button>`
  ).join('');

  const toggle = (key, labelKey, sub = false) => `
    <label class="toggle-row${sub ? ' toggle-row--sub' : ''}">
      <span class="toggle-row__label">${t(labelKey, lang)}</span>
      <span class="switch">
        <input type="checkbox" data-action="toggle-mushaf-pref" data-key="${key}" ${prefs[key] ? 'checked' : ''} />
        <span class="switch__track"></span>
      </span>
    </label>`;

  return `
  <div class="mushaf-settings">
    <h2 id="modal-title-mushaf-settings">${t('mushaf.settingsTitle', lang)}</h2>

    <h3 class="mushaf-jump__heading">${t('mushaf.font', lang)}</h3>
    <div class="mushaf-settings__fonts">${fontRow}</div>

    <h3 class="mushaf-jump__heading">${t('mushaf.paper', lang)}</h3>
    <div class="mushaf-settings__papers">${paperRow}</div>

    <h3 class="mushaf-jump__heading">${t('mushaf.textSize', lang)}</h3>
    <input class="slider" type="range" min="0.6" max="2.2" step="0.05" value="${fontScale}" data-bind="mushaf-font-scale" aria-label="${t('mushaf.textSize', lang)}" />

    <h3 class="mushaf-jump__heading">${t('mushaf.lineSpacing', lang)}</h3>
    <input class="slider" type="range" min="0.85" max="1.3" step="0.05" value="${lineSpacing}" data-bind="mushaf-line-spacing" aria-label="${t('mushaf.lineSpacing', lang)}" />

    <h3 class="mushaf-jump__heading">${t('mushaf.bismillahStyle', lang)}</h3>
    <div class="mushaf-settings__bismillah">
      ${['auto', 'gold', 'accent']
        .map(
          (st) => `
      <button type="button" class="mushaf-settings__bismillah-chip ${prefs.bismillahStyle === st ? 'mushaf-settings__bismillah-chip--active' : ''}" data-action="mushaf-set-bismillah" data-style="${st}">
        <span dir="rtl" lang="ar" class="bismillah-sample bismillah--${st}">بِسْمِ اللَّهِ</span>
        <span class="mushaf-settings__bismillah-label">${t(`mushaf.bismillah_${st}`, lang)}</span>
      </button>`
        )
        .join('')}
    </div>

    <h3 class="mushaf-jump__heading">${t('mushaf.behavior', lang)}</h3>
    <p class="panel__subtext" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">${escapeHTML(t('mushaf.wuduNote', lang))}</p>
    ${toggle('spread', 'mushaf.spread')}
    ${toggle('pageFlipAnimation', 'mushaf.flipAnimation')}
    ${toggle('kashida', 'mushaf.kashida')}
    ${toggle('autoFit', 'mushaf.autoFit')}

    <h3 class="mushaf-jump__heading">${t('mushaf.marksLegend', lang)}</h3>
    <ul class="mushaf-settings__marks">
      <li><span class="mushaf-mark mushaf-mark--sajdah" dir="rtl" lang="ar" aria-hidden="true">۩</span> ${t('mushaf.marksSajda', lang)}</li>
      <li><span class="mushaf-mark mushaf-mark--hizb" dir="rtl" lang="ar" aria-hidden="true">۞</span> ${t('mushaf.marksHizb', lang)}</li>
      <li><span class="mushaf-mark mushaf-mark--waqf" dir="rtl" lang="ar" aria-hidden="true">ۚ</span> ${t('mushaf.marksWaqf', lang)}</li>
    </ul>

    <h3 class="mushaf-jump__heading">${t('mushaf.studyAids', lang)}</h3>
    ${toggle('wordByWordStudy', 'mushaf.wordStudy')}
    ${toggle('wordUnderline', 'mushaf.wordUnderline', true)}
    ${toggle('tajweedColoring', 'mushaf.tajweed')}
    ${toggle('tajweedUnderlines', 'mushaf.tajweedUnderlines', true)}

    <div class="mushaf-settings__study-links">
      <a class="btn btn--secondary practice-launch-btn" href="${buildHash(VIEWS.TAJWEED_COURSE)}" data-action="navigate" data-view="${VIEWS.TAJWEED_COURSE}">
        ${icon('book-open', { size: 15 })} ${t('tajweedCourse.title', lang)}
      </a>
      <button type="button" class="btn btn--secondary practice-launch-btn" data-action="practice-open">
        ${icon('sparkle', { size: 15 })} ${t('practice.launchFromSettings', lang)}
      </button>
      <button type="button" class="btn btn--secondary practice-launch-btn" data-action="tajweed-open-settings">
        ${icon('sparkle', { size: 15 })} ${t('mushaf.tajweedSettings', lang)}
      </button>
    </div>

    ${
      prefs.tajweedColoring
        ? `
    <h3 class="mushaf-jump__heading">${t('mushaf.tajweedLegend', lang)}</h3>
    ${tajweedConventionHTML(state)}
    <div class="tajweed-legend">
      ${TAJWEED_FAMILIES.filter((f) => f.id !== 'assimilation' || tPrefs.convention === 'lpmq')
        .map((family) => {
          // The legend mirrors the page exactly: family swatches resolve the
          // user's color overrides, and rules toggled off render as plain
          // swatches (the page leaves them uncolored). Defaults alone used
          // to render here, so any customization made this chart disagree
          // with the colored text.
          const override = tPrefs.colors?.[family.id];
          const familyColor =
            typeof override === 'string' && /^#[0-9a-fA-F]{6}$/.test(override)
              ? override
              : family.color;
          return `
        <div class="tajweed-legend__family">
          <div class="tajweed-legend__family-head">
            <span class="tajweed-legend__swatch${familyColor ? '' : ' tajweed-legend__swatch--plain'}"${familyColor ? ` style="background:${familyColor}"` : ''}></span>
            <span class="tajweed-legend__family-name">${escapeHTML(pickLocale(family.name, lang))}</span>
          </div>
          <p class="tajweed-legend__family-desc">${escapeHTML(pickLocale(family.desc, lang))}</p>
          ${TAJWEED_RULES.filter(
            (r) => r.family === family.id && ruleInConvention(r.id, tPrefs.convention)
          )
            .map((r) => {
              const on = ruleEnabled(tPrefs, r.id);
              const rc = on ? effectiveRuleColor(tPrefs, r) : null;
              return `
          <div class="tajweed-legend__row">
            <span class="tajweed-legend__swatch tajweed-legend__swatch--${rc ? 'solid' : 'plain'}" ${rc ? `style="background:${rc}"` : ''} title="${escapeHTML(t('mushaf.tajweedUncolored', lang))}"></span>
            <div>
              <div class="tajweed-legend__name">${escapeHTML(pickLocale(r.name, lang))}</div>
              <div class="tajweed-legend__desc">${escapeHTML(pickLocale(r.desc, lang))}</div>
              ${tajweedSourceLine(r.id, lang)}
            </div>
          </div>`;
            })
            .join('')}
        </div>`;
        })
        .join('')}
      <p class="tajweed-legend__coverage">${escapeHTML(t('mushaf.tajweedCoverage', lang))}</p>
    </div>`
        : ''
    }

    <h3 class="mushaf-jump__heading">${t('mushaf.waqfLegend', lang)}</h3>
    <p class="panel__subtext">${t('mushaf.waqfIntro', lang)}</p>
    <div class="waqf-legend">
      ${WAQF_MARKS.map(
        (m) => `
      <div class="waqf-legend__row">
        <span class="waqf-mark" dir="rtl" lang="ar" aria-hidden="true">${m.mark}</span>
        <div>
          <div class="waqf-legend__name">${escapeHTML(t(m.nameKey, lang))}</div>
          <div class="waqf-legend__desc">${escapeHTML(t(m.descKey, lang))}</div>
        </div>
      </div>`
      ).join('')}
    </div>
  </div>`;
}
