/**
 * views/ayahStudy.js — the per-ayah detail modal: Arabic, translation,
 * play/copy/share/study actions, hifz row, tafsir tab (extracted from
 * views/mushafReader.js, Blueprint E step 2).
 */
import { isRTL, t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML, pickLocale } from '../core/utils.js';
import { TRANSLATION_EDITIONS, VIEWS } from '../core/config.js';
import { buildHash } from '../core/router.js';
import { resolveCompareTexts } from '../domain/translationCompare.js';
import { searchHadith, hadithIndexStats, studyHadithQuery } from '../domain/hadithSearch.js';
import { hadithCardHTML, sectionLabel } from './hadithCard.js';
import { ayahAudioUrl, resolvePage } from '../services/mushaf.js';
import { buildAyahStudyExtras, renderAyahWords } from './tafsirPanel.js';
import { tajweedPrefsOf } from '../domain/tajweed.js';
import { detailShowsTranslation } from '../domain/ayahClipboard.js';
import { ayahStepTarget } from '../domain/ayahStep.js';
import { digits } from '../core/i18n/plural.js';

/**
 * (v4.5) Feature-parity hifz row for the ayah detail: the SAME spaced-
 * repetition actions the classic reader's toolbar carries (mark a surah
 * memorized, or log today's recall grade), one tap from the mushaf.
 * (v5.2.64) plus the ayah's own track: mark + four recall grades for
 * this exact ayah (data-ayah), feeding the surah mistake heatmap.
 */
function hifzRowFor(state, surahNumber, ayahNumber, lang) {
  const rec = state.hifzRecords?.[String(surahNumber)];
  const num = String(parseInt(surahNumber, 10) || 0);
  const ayah = String(parseInt(ayahNumber, 10) || 0);
  const ayahRec = state.hifzAyahRecords?.[`${num}:${ayah}`];
  const gradeBtn = (grade) => `
      <button type="button" class="chip" data-action="hifz-review" data-surah="${num}" data-grade="${grade}" title="${t(`hifz.${grade}`, lang)}">
        ${t(`hifz.${grade}`, lang)}
      </button>`;
  const ayahGradeBtn = (grade) => `
      <button type="button" class="chip" data-action="hifz-review" data-surah="${num}" data-ayah="${ayah}" data-grade="${grade}" title="${t(`hifz.${grade}`, lang)}">
        ${t(`hifz.${grade}`, lang)}
      </button>`;
  return `
    <div class="mushaf-ayah-detail__hifz">
      ${
        rec
          ? `
      ${gradeBtn('again')}
      ${gradeBtn('hard')}
      ${gradeBtn('good')}
      ${gradeBtn('easy')}`
          : `
      <button type="button" class="chip" data-action="hifz-mark" data-surah="${num}" title="${t('hifz.markSurahMemorized', lang)}">
        ${icon('check', { size: 13 })} ${t('hifz.markSurahMemorized', lang)}
      </button>`
      }
      ${
        ayahRec
          ? `
      ${ayahGradeBtn('again')}
      ${ayahGradeBtn('hard')}
      ${ayahGradeBtn('good')}
      ${ayahGradeBtn('easy')}`
          : `
      <button type="button" class="chip" data-action="hifz-ayah-mark" data-surah="${num}" data-ayah="${ayah}" title="${t('hifz.markAyahMemorized', lang)}">
        ${icon('check', { size: 13 })} ${t('hifz.markAyahMemorized', lang)}
      </button>`
      }
    </div>`;
}

/**
 * (NF01-STUDY) Hadith tab of the Study Mode surface: honest TEXT matches
 * for the ayah's distinctive words across LOADED hadith books only.
 * There is no source-backed ayah↔hadith relation map, so the scope line
 * always says how many books were searched, and results link to the
 * full browser. Returns '' when the ayah yields no query.
 * Exported for unit tests.
 */
export function buildStudyHadithSection(state, surahNumber, ayahNumber, arabicText, lang) {
  const query = studyHadithQuery(arabicText);
  if (!query) return '';
  const docs = state.hadith?.docs || {};
  const stats = hadithIndexStats();
  const totalBooks = state.hadith?.index?.books?.length || 0;
  const hits = searchHadith(query, { limit: Infinity });
  const cards = hits
    .slice(0, 5)
    .map((hit) => {
      const doc = docs[hit.bookId];
      const h = doc?.hadiths?.find((x) => x && Number(x.n) === Number(hit.n));
      if (!h) return '';
      const sectionName = sectionLabel(doc.sections?.find((s) => s.id === h.b)?.name, lang);
      // (v5.17.370) THE FORTIES' TRANSLATION LABEL IS DELIBERATELY NOT RENDERED
      // HERE either - a list of several cards, same reason as the search hits:
      // per card it repeats, and a mixed list cannot carry one true plural line.
      return hadithCardHTML(h, {
        lang,
        sectionName,
        showTranslation: state.settings.showTranslation,
        showArabic: state.settings.showHadithArabic !== false,
        bookId: hit.bookId,
        highlight: query.split(/\s+/),
      });
    })
    .join('');
  return `
    <section class="mushaf-ayah-detail__study-hadith" aria-label="${escapeHTML(t('study.hadithTitle', lang))}">
      <h3 class="mushaf-ayah-detail__study-heading">${escapeHTML(t('study.hadithTitle', lang))}</h3>
      <p class="panel__subtext">${escapeHTML(t('study.hadithScope', lang, { a: stats.books.length, b: totalBooks }))}</p>
      <p class="panel__subtext">${escapeHTML(t('study.hadithNote', lang))}</p>
      <p class="panel__subtext" data-study-hadith-count>${t('list.shown', lang, { n: digits(Math.min(5, hits.length), lang), total: digits(hits.length, lang) })}</p>
      ${hits.length ? `<a class="btn btn--secondary btn--sm" data-study-hadith-all href="${buildHash(VIEWS.HADITH, { q: query })}" data-action="navigate" data-view="${VIEWS.HADITH}" data-q="${escapeHTML(query)}">${t('palette.seeAll', lang, { n: digits(hits.length, lang) })}</a>` : ''}
      ${
        cards ||
        `<p class="panel__subtext">${escapeHTML(t('study.hadithNone', lang))}</p>
      <a class="btn btn--secondary btn--sm" href="${buildHash(VIEWS.HADITH)}" data-action="navigate" data-view="${VIEWS.HADITH}">${escapeHTML(t('study.openHadith', lang))}</a>`
      }
    </section>`;
}

/**
 * (C51) The dialog shown when the clipboard refuses a "Copy link". It carries the
 * verse address in a read-only field the reader can select by hand, and it says
 * so plainly: nothing here claims the link was copied, because it was not.
 * `url` is a link the handler already built and checked (ayahShareUrl); an
 * empty one yields no dialog at all, never a field with nothing in it.
 */
export function buildAyahLinkDialog(lang, url) {
  if (!url) return '';
  return `
  <div class="view-sheet ayah-link-dialog">
    <h2 id="modal-title-ayah-link">${t('quran.linkDialogTitle', lang)}</h2>
    <p class="view-sheet__intro">${t('quran.linkDialogBody', lang)}</p>
    <label class="field">${t('quran.linkFieldLabel', lang)}
      <input class="input" type="text" readonly dir="ltr" data-ayah-link-field value="${escapeHTML(url)}" />
    </label>
    <div class="modal__actions">
      <button type="button" class="btn btn--ghost" data-action="modal-close">${t('common.close', lang)}</button>
    </div>
  </div>`;
}

/**
 * Per-ayah detail modal: Arabic (already on hand from the page data),
 * translation (from the classic reader's already-loaded surah data, if
 * available), play/copy actions. `surahDoc` is `state.quran.surahs[surah]`
 * — the caller is responsible for making sure it's loaded first so this
 * stays a pure template function. The tafsir tab rides in
 * state.mushafSession (v5.2.9).
 */

/**
 * (C79) Step to the neighbouring ayah, beside the reference. The chevrons
 * follow mushaf order, not reading order: previous is the RIGHT chevron and
 * next is the LEFT, the same convention as the recitation console's transport
 * row (UX-4). Rendered disabled at the ends of the book rather than hidden,
 * so the pair keeps its place and its meaning.
 */
function stepButtonHTML(state, surahNumber, ayahNumber, dir, lang) {
  const target = ayahStepTarget(state.quran?.meta?.surahs, surahNumber, ayahNumber, dir);
  const label = t(dir === 'prev' ? 'audio.ayahPrev' : 'audio.ayahNext', lang);
  // (UX-4) the chevron keeps mushaf order in both languages, so an English
  // screen reader hears the rule once in the name rather than reverse-
  // engineering the glyph. The title stays short: a tooltip carrying a
  // sentence is clutter for someone who can see the glyph, and a touch reader
  // never sees a tooltip at all.
  const orderName = isRTL(lang) ? label : `${label}. ${t('mushaf.bookOrderNote', lang)}`;
  const glyph = dir === 'prev' ? 'chevronRight' : 'chevronLeft';
  return `<button type="button" class="btn btn--ghost btn--sm mushaf-ayah-detail__step" data-action="ayah-step" data-dir="${dir}" data-surah="${target ? target.surah : surahNumber}" data-ayah="${target ? target.ayah : ayahNumber}" aria-label="${escapeHTML(orderName)}" title="${escapeHTML(label)}"${target ? '' : ' disabled'}>${icon(glyph, { size: 18 })}</button>`;
}

const studyMushafLinkClass = 'btn btn--secondary btn--sm mushaf-ayah-detail__open-link';
const studyMushafLabel = (lang) =>
  `${icon('book', { size: 16 })} ${t('mushaf.openInMushaf', lang)}`;

export function buildStudyMushafLink(state, surah, ayah) {
  if (state.activeView === VIEWS.MUSHAF) return '';
  const page = resolvePage(state.mushaf?.meta?.ayahPages, surah, ayah);
  if (page === null) return '';
  const href = buildHash(VIEWS.MUSHAF, { page, s: Number(surah), ay: Number(ayah) });
  return `<a class="${studyMushafLinkClass}" href="${escapeHTML(href)}" data-action="study-open-in-mushaf" data-surah="${Number(surah)}" data-ayah="${Number(ayah)}">${studyMushafLabel(state.settings.language)}</a>`;
}

function studyMushafSlot(state, surah, ayah) {
  if (state.activeView === VIEWS.MUSHAF) return '';
  // The invisible non-control takes exactly the link's space at any text size.
  return `<div class="mushaf-ayah-detail__open-slot" data-study-mushaf-slot>
    <span class="${studyMushafLinkClass} mushaf-ayah-detail__open-sizer" aria-hidden="true" inert>${studyMushafLabel(state.settings.language)}</span>
    ${buildStudyMushafLink(state, surah, ayah)}
  </div>`;
}

export function buildMushafAyahDetail(
  arabicText,
  surahDoc,
  surahNumber,
  ayahNumber,
  state,
  currentPage
) {
  const lang = state.settings.language;
  const ayah = surahDoc?.ayahs?.find((a) => String(a.number) === String(ayahNumber));
  const audioUrl = ayahAudioUrl(
    state.quran.meta?.surahs,
    state.settings.reciter,
    surahNumber,
    ayahNumber
  );
  const key = `${surahNumber}:${ayahNumber}`;
  const isMarked = state.ayahBookmarks.some((b) => b.key === key);
  // (v5.2.74, UP-08) the compare second edition rides the modal too —
  // same resolver as the classic reader, rendered only with the primary
  // translation and only once its overlay has landed.
  // (v5.2.78, UP-06) up to two compare lines (B then C).
  const cmps = detailShowsTranslation(state)
    ? resolveCompareTexts(state, TRANSLATION_EDITIONS, surahNumber, ayahNumber)
    : [];
  const cmpHTML = cmps
    .map(
      (cmp) =>
        `<p class="mushaf-ayah-detail__translation mushaf-ayah-detail__translation--compare" dir="${cmp.edition.dir === 'rtl' ? 'rtl' : 'auto'}" lang="${cmp.lang}"><span class="ayah-card__compare-label">${escapeHTML(cmp.edition.native)}</span> ${escapeHTML(cmp.text)}</p>`
    )
    .join('');

  // Word-level study + Tajweed coloring ride the SAME mushaf prefs the
  // reader does; a partial state (cold modal, restored session) must
  // degrade to plain text, never blank the whole detail.
  const mushafPrefs = state.settings.mushafPrefs || {};
  const tajweedPrefs = tajweedPrefsOf(state);
  const arabicHTML = renderAyahWords(
    arabicText,
    state.quranWords?.[String(surahNumber)]?.[String(ayahNumber)],
    surahNumber,
    ayahNumber,
    {
      tappable: false,
      underline: !!(mushafPrefs.wordByWordStudy && mushafPrefs.wordUnderline),
      tajweed: !!mushafPrefs.tajweedColoring,
      prefs: tajweedPrefs,
      lang,
    }
  );

  return `
  <div class="mushaf-ayah-detail">
    <h2 id="modal-title-mushaf-ayah" class="sr-only">${surahDoc ? escapeHTML(pickLocale({ en: surahDoc.nameEn, ar: surahDoc.nameAr }, lang)) : ''} ${surahNumber}:${ayahNumber}</h2>
    <p class="mushaf-ayah-detail__mode">${escapeHTML(t('study.title', lang))}</p>
    <div class="mushaf-ayah-detail__nav">
      ${stepButtonHTML(state, surahNumber, ayahNumber, 'prev', lang)}
      <p class="mushaf-ayah-detail__ref" dir="ltr">${surahNumber}:${ayahNumber}${surahDoc ? ` \u2014 ${escapeHTML(pickLocale({ en: surahDoc.nameEn, ar: surahDoc.nameAr }, lang))}` : ''}</p>
      ${stepButtonHTML(state, surahNumber, ayahNumber, 'next', lang)}
    </div>
    <p class="mushaf-ayah-detail__arabic" dir="rtl" lang="ar">${arabicHTML}</p>
    ${detailShowsTranslation(state) && ayah?.translation ? `<p class="mushaf-ayah-detail__translation" dir="auto">${escapeHTML(ayah.translation)}</p>` : ''}
    ${cmpHTML}
    <div class="mushaf-ayah-detail__actions">
      ${
        currentPage != null
          ? `
      <button type="button" class="btn ${isMarked ? 'btn--primary' : 'btn--secondary'} btn--sm" data-action="mushaf-toggle-bookmark" data-surah="${surahNumber}" data-ayah="${ayahNumber}" data-page="${currentPage}" aria-pressed="${isMarked}">
        ${icon('bookmark', { size: 16 })} ${t(isMarked ? 'mushaf.bookmarked' : 'mushaf.bookmarkAyah', lang)}
      </button>`
          : ''
      }
      ${
        audioUrl
          ? `
      <button type="button" class="btn btn--secondary btn--sm" data-action="play-ayah" data-url="${escapeHTML(audioUrl)}" data-key="${escapeHTML(key)}">
        ${icon('volume', { size: 16 })} ${t('mushaf.listen', lang)}
      </button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="surah-play" data-surah="${surahNumber}" data-ayah="${ayahNumber}">
        ${icon('play', { size: 16 })} ${t('audio.reciteFromHere', lang)}
      </button>`
          : ''
      }
      <button type="button" class="btn btn--secondary btn--sm" data-action="mushaf-copy-ayah" data-text="${escapeHTML(arabicText)}" data-surah="${surahNumber}" data-ayah="${ayahNumber}">
        ${icon('copy', { size: 16 })} ${t('card.copy', lang)}
      </button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="practice-this-ayah" data-surah="${surahNumber}" data-ayah="${ayahNumber}">
        ${icon('sparkle', { size: 16 })} ${t('practice.thisAyah', lang)}
      </button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="ayah-share" data-surah="${surahNumber}" data-ayah="${ayahNumber}" data-text="${escapeHTML(arabicText)}">
        ${icon('share', { size: 16 })} ${t('quran.shareAyah', lang)}
      </button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="ayah-copy-link" data-surah="${surahNumber}" data-ayah="${ayahNumber}">
        ${icon('copy', { size: 16 })} ${t('quran.copyLink', lang)}
      </button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="mushaf-open-in-study" data-surah="${surahNumber}" data-ayah="${ayahNumber}">
        ${icon('list', { size: 16 })} ${t('mushaf.openInStudy', lang)}
      </button>
    </div>
    ${studyMushafSlot(state, surahNumber, ayahNumber)}
    ${hifzRowFor(state, surahNumber, ayahNumber, lang)}
    ${buildAyahStudyExtras(state, surahNumber, ayahNumber, state.mushafSession?.tafsirTab ?? null)}
    ${buildStudyHadithSection(state, surahNumber, ayahNumber, arabicText, lang)}
  </div>`;
}
