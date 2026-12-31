/**
 * views/mushafSurahBanner.js — the printed mushaf's surah header, extracted
 * from mushafReader.js (2026-12-26) because that module had outgrown its line
 * budget and its own docstring says a page renderer should not carry the
 * banner's markup.
 *
 * The banner is the ornament-framed cartouche with the surah name, the ayah
 * count beneath it, and the Bismillah in gilded calligraphy wherever the surah
 * opens. It doubles as the surah's recite button.
 *
 * THE BISMILLAH IS THE PAGE CORPUS'S. It used to be BISMILLAH_AR from
 * domain/tajweed.js, which is the verse corpus's spelling — so the page carried
 * one convention in its verses and another in its own header. MUSHAF_BISMILLAH
 * is generated from data/mushaf/1.json's 1:1 by scripts/mushaf-bismillah.mjs,
 * and tests/mushafText.test.js proves it is that ayah's own bytes.
 */
import { t } from '../core/i18n.js';
import { surahNamesFaceLoaded } from '../domain/surahNamesFace.js';
import { ayahCountPhrase } from '../core/i18n/plural.js';
import { escapeHTML } from '../core/utils.js';
import { buildBismillahHTML } from './tafsirPanel.js';
import { MUSHAF_BISMILLAH } from '../domain/mushafBismillah.js';
import { tajweedPrefsOf } from '../domain/tajweed.js';

/**
 * The ayah count under a starting surah's banner — the informative line a
 * printed mushaf sets beneath its surah cartouche. quran-meta is loaded by
 * ensureMushafData (audio URLs need it), so this resolves on the first real
 * render; until then the banner simply omits the line.
 */
export function surahAyahCountLine(state, chapter, lang) {
  const n = state.quran.meta?.surahs?.find(
    (s) => Number(s.number) === Number(chapter.number)
  )?.ayahCount;
  if (!Number.isFinite(n)) return '';
  return `<span class="mushaf-surah-banner__meta">${escapeHTML(ayahCountPhrase(n, lang))}</span>`;
}

/**
 * The banner for one chapter, or '' when this page does not open that surah.
 * `showBanner` is the caller's decision (the page renderer knows whether the
 * chapter starts here); everything else about the banner lives here.
 */
export function mushafSurahBannerHTML(state, chapter, lang, { showBanner, withBismillah = true }) {
  if (!showBanner) return '';
  const prefs = state.settings.mushafPrefs;
  // The Bismillah is a header for every surah that opens with one, and that is
  // not every surah. At-Tawbah has none. Al-Fatiha is the case the old guard
  // missed: there the Basmala *is* ayah 1, so a header band plus the numbered
  // verse printed the same words twice on the most-read page in the mushaf.
  // (2026-12-26) `withBismillah: false` is the printed-page caller: the page's
  // line grid already has a row for the basmala, so the band draws only the
  // surah name - the print's band is one line, and two basmalas would overlap.
  const showBismillah = withBismillah && chapter.number !== 9 && chapter.number !== 1;
  const reciting =
    state.surahPlayback?.active && Number(state.surahPlayback.surah) === Number(chapter.number);
  const label = t(reciting ? 'audio.reciteStop' : 'audio.reciteSurah', lang);
  return `
      <button type="button" class="mushaf-surah-banner" data-action="surah-play" data-surah="${chapter.number}" aria-label="${escapeHTML(chapter.titleAr)} — ${label}" title="${label}">
        <span class="mushaf-surah-banner__flank" aria-hidden="true"><svg viewBox="0 0 16 16" focusable="false"><path d="M8 1.5 14.5 8 8 14.5 1.5 8Z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.7" fill="currentColor"/></svg></span>
        <span class="mushaf-surah-banner__frame">
          <span class="mushaf-surah-banner__name">${escapeHTML(chapter.titleAr)}</span>
          ${surahAyahCountLine(state, chapter, lang)}
        </span>
        <span class="mushaf-surah-banner__flank" aria-hidden="true"><svg viewBox="0 0 16 16" focusable="false"><path d="M8 1.5 14.5 8 8 14.5 1.5 8Z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.7" fill="currentColor"/></svg></span>
      </button>
        ${
          showBismillah
            ? buildBismillahHTML({
                text: MUSHAF_BISMILLAH,
                surah: chapter.number,
                style: prefs.bismillahStyle,
                cls: 'mushaf-bismillah',
                lang, // (2026-12-26) The printed page draws no study cue under its words -
                // this is the LAST place it survived on the page, because the
                // banner builds its basmala through the word renderer directly
                // rather than through the page's verse span. The words stay
                // tappable.
                underline: false,
                tajweed: prefs.tajweedColoring,
                prefs: tajweedPrefsOf(state),
              })
            : ''
        }`;
}

/**
 * (2026-12-30) THE STRIP RENDERS THE STATE IT IS IN.
 *
 * `scheduleBandFacePass` stamps `data-cartouche="1"` on the FIRST strip-surah in
 * the document once the surah-names face has loaded, and the CSS shows the
 * composed cartouche only under that attribute. A drag preview is rendered
 * after that pass has already run, so its strip never got the stamp and fell
 * back to plain text - a strip 20.8px tall against the settled page's 23.8px,
 * which pushed the whole drawn page 3px up during the drag and dropped it back
 * at the settle. Measured page 4 -> 5 at 390x844: preview strip 20.8 / text top
 * 42.8, settled strip 23.8 / text top 45.8; in Arabic the same 3px is 5px.
 *
 * The question is asked of the font SET, not with `document.fonts.check`: check
 * answers TRUE for a family that is not in the set at all, and this face is
 * constructed in JS after its woff2 arrives, so check said ready while the strip
 * hid the plain name behind a serif number. surahNamesFaceLoaded asks whether the
 * face is there and loaded, so a render before it lands gets the plain name.
 */
export function surahNamesReady() {
  try {
    return typeof document !== 'undefined' && document.fonts
      ? surahNamesFaceLoaded(document.fonts)
      : false;
  } catch {
    return false;
  }
}
