/**
 * views/mushafAyahMarkup.js
 * One ayah's markup on a printed mushaf page.
 *
 * Extracted from views/mushafReader.js (2026-12-26) when the printed line
 * grid pushed that file past its 800-line cap. The rule in
 * tests/mushaf-structure.test.js is "extracted, not exempted", and this is
 * the piece that belongs on its own: everything an ayah needs to be drawn
 * (its slice of the printed line, its roundel, its sajda mark, its bookmark
 * flag, its single tab stop) decided in one place, with no page state.
 *
 * The reader builds it once per page render with the page's own context and
 * calls it per verse, so the per-page decisions (bookmarks, hifz session,
 * deep-link target) are resolved once rather than per ayah.
 */
import { t } from '../core/i18n.js';
import { toEasternArabicNumerals } from '../core/utils.js';
import { isSajdaAyah } from '../services/mushaf.js';
import { tajweedPrefsOf } from '../domain/tajweed.js';
import { renderAyahWords } from './tafsirPanel.js';

// (v5.4.0, P0-2b) the printed horizontal sajdah-line accent rides ONLY over
// سُجَّدًا in As-Sajdah 15 — matched harakat-folded inside renderAyahWords; the
// fifteen mawadi' keep their ۩ mark (sajdaMark below).
const SAJDA_ACCENT_SURAH = 32;
const SAJDA_ACCENT_AYAH = 15;
const SAJDA_ACCENT_WORD = ['سُجَّدًا', 'سَجَدُوا'];

/**
 * @param {object} ctx page-level facts, resolved once per render
 * @param {object} ctx.state
 * @param {object} ctx.prefs  state.settings.mushafPrefs
 * @param {string} ctx.lang
 * @param {Set<string>} ctx.bookmarkedKeys  `${surah}:${ayah}` keys
 * @param {boolean} ctx.hifzWordMode
 * @param {object} ctx.hifzSess
 * @param {number} ctx.wantSurah deep-link target surah, or null
 * @param {number} ctx.wantAyah  deep-link target ayah, or null
 */
export function createVerseMarkup({
  state,
  prefs,
  lang,
  bookmarkedKeys,
  hifzWordMode,
  hifzSess,
  wantSurah,
  wantAyah,
}) {
  /**
   * One ayah's markup. `tokenRange` slices the verse to the raw tokens the
   * printed line carries; `showMarker` puts the roundel on the segment that
   * ends the ayah (a sliced ayah must not repeat its number on every line).
   */
  return (chapter, v, rov, { tokenRange = null, showMarker = true, markTarget = true } = {}) => {
    const bmKey = `${chapter.number}:${v.number}`;
    const isMarked = bookmarkedKeys.has(bmKey);
    const isReciting = state.surahPlayback?.active && state.recitingAyahKey === bmKey;
    const isSajda = isSajdaAyah(chapter.number, v.number);
    const words = state.quranWords[String(chapter.number)]?.[String(v.number)];
    const hifzOn = hifzWordMode && Number(hifzSess.surah) === Number(chapter.number);
    const wordsHtml = renderAyahWords(v.text, words, chapter.number, v.number, {
      // (v4.6.0) words are ALWAYS tappable — a tap answers the
      // tajweed question even when word-study data hasn't loaded.
      // The pref now governs the underline hint + tab-stop
      // strategy, not whether a tap does anything.
      tappable: true,
      // (2026-12-26) The printed page has no study affordance under its
      // words, so this surface does not draw one: the dotted cue is a
      // word-study hint (default ON for the classic reader), and on the page
      // it is the loudest difference from the print. The tap still opens the
      // study panel.
      underline: false,
      hifz: hifzOn ? { revealed: hifzSess.revealed?.[v.number] } : null,
      tajweed: prefs.tajweedColoring,
      prefs: tajweedPrefsOf(state),
      lang,
      tokenRange,
      accentWord:
        Number(chapter.number) === SAJDA_ACCENT_SURAH && Number(v.number) === SAJDA_ACCENT_AYAH
          ? SAJDA_ACCENT_WORD
          : null,
    });
    // One tab stop per ayah: in reading mode the ayah itself is the
    // button and the marker is decorative; in word-study mode each
    // word is tappable, so the ayah span steps aside and the marker
    // carries the single stop. (Both used to be buttons — a 15-ayah
    // page meant ~30 Tab stops.)
    // (v5.12.0 hostile review) roving: only the page's FIRST ayah
    // holds the stop — Left/Right walk the page in book order and
    // carry the stop along (events.js), so Tab crosses a 15-ayah
    // page in a single stop like the tafsir word runs.
    const rovIdx = rov.n++;
    const firstStop = rovIdx === 0 ? '0' : '-1';
    const focusAttrs = prefs.wordByWordStudy ? '' : `tabindex="${firstStop}" role="button"`;
    const markerAttrs = prefs.wordByWordStudy
      ? `tabindex="${firstStop}" role="button"`
      : 'aria-hidden="true"';
    // The printed sajda mark ۩ rides after the ayah-end marker at
    // the fifteen places of prostration, in the illumination gold.
    const sajdaMark = isSajda
      ? `<span class="mushaf-ayah__sajda" title="${t('mushaf.sajda', lang)}">\u06E9</span>`
      : '';
    // (v5.17.347) A sliced ayah is several spans, so the target mark has to be
    // given to exactly ONE of them: marking every segment made a deep link to
    // 2:255 produce six .mushaf-ayah--target elements on page 42, and the reveal
    // contract (and its spec) asks for the verse to be marked, singular. The
    // FIRST segment carries it, because that is where the verse begins and where
    // a reader's eye has to land.
    const isTarget =
      wantSurah === Number(chapter.number) && wantAyah === Number(v.number) && markTarget;
    const markerHtml = showMarker
      ? `<span class="mushaf-ayah__marker" data-action="mushaf-ayah-tap" data-surah="${chapter.number}" data-ayah="${v.number}" ${markerAttrs}><span class="mushaf-ayah__roundel">${toEasternArabicNumerals(v.number)}</span></span>`
      : '';
    return `<span class="mushaf-ayah ${isMarked ? 'mushaf-ayah--bookmarked' : ''} ${isReciting ? 'mushaf-ayah--reciting' : ''}${isTarget ? ' mushaf-ayah--target' : ''}" data-action="mushaf-ayah-tap" data-surah="${chapter.number}" data-ayah="${v.number}" ${focusAttrs} aria-label="${t('quran.ayah', lang)} ${toEasternArabicNumerals(v.number)}${isSajda ? ` — ${t('mushaf.sajda', lang)}` : ''}">${wordsHtml}${markerHtml}${sajdaMark}${isMarked ? '<span class="mushaf-ayah__bookmark-flag" aria-hidden="true">\u2726</span>' : ''}</span>`;
  };
}
