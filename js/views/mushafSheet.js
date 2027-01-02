/**
 * Mushaf action sheet — the "everything this book does" drawer behind the ⋯
 * button on a page of the mushaf.
 *
 * (v5.17.368) Moved out of views/mushafReader.js, which was at its 800-line
 * cap: the sheet is the part that grows whenever the book gains a tool, and
 * the reader module is the part that draws the page. Nothing here changed in
 * the move — same rows, same order, same actions, same handlers. The facade
 * re-exports buildMushafSheet so every importer is untouched.
 */
import { t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML } from '../core/utils.js';
import { buildHash } from '../core/router.js';
import { VIEWS } from '../core/config.js';
import { sleepSnapshot } from '../services/surahPlayback.js';
import { mushafRoutePage } from './mushafJump.js';
import * as tafsirPanel from './tafsirPanel.js';

/**
 * (v4.4) The Mushaf action sheet — the "everything this book does"
 * drawer behind the ⋯ button. Feature parity was the redesign's hard
 * requirement: every study tool available in the classic reader is one
 * tap from the mushaf, organized as labeled rows instead of a seventh
 * and eighth topbar button. Rows that open other views navigate there
 * (and Back returns — normal router behavior); rows that toggle flip
 * the persisted pref right here.
 */
export function buildMushafSheet(state) {
  const lang = state.settings.language;
  const prefs = state.settings.mushafPrefs;
  // (v5.17.21, FIXED) Same route resolution as the page above: on a
  // `?s=&ay=` arrival the URL names no page, and "Memorise this surah" used
  // to offer Al-Fatihah while the book was open at 2:255.
  const { page } = mushafRoutePage(state);
  const pageDoc = state.mushaf.pages[String(page)];
  const surah = pageDoc?.chapters?.[0]?.number || null;
  const follow = state.settings.audio?.ayahFollow ?? true;

  const row = (action, labelKey, iconName, extra = '') => `
    <button type="button" class="mushaf-sheet__row" data-action="${action}">
      ${icon(iconName, { size: 17 })}<span class="mushaf-sheet__label">${t(labelKey, lang)}</span>${extra}
    </button>`;
  // Link rows: real routes (router + Back button + deep links all work);
  // the delegated 'navigate' handler consumes data-view/data-* attrs.
  const linkRow = (labelKey, iconName, view, params = {}) => {
    const attrs = Object.entries(params)
      .map(([k, v]) => `data-${k}="${escapeHTML(String(v))}"`)
      .join(' ');
    return `
    <a class="mushaf-sheet__row" href="${buildHash(view, params)}" data-action="navigate" data-view="${view}" ${attrs}>
      ${icon(iconName, { size: 17 })}<span class="mushaf-sheet__label">${t(labelKey, lang)}</span>
    </a>`;
  };
  const toggleRow = (key, labelKey, iconName, hintKey) => `
    <label class="mushaf-sheet__row mushaf-sheet__row--toggle">
      ${icon(iconName, { size: 17 })}<span class="mushaf-sheet__label">${t(labelKey, lang)}</span>
      <span class="switch">
        <input type="checkbox" data-action="toggle-mushaf-pref" data-key="${key}" ${prefs[key] ? 'checked' : ''} />
        <span class="switch__track"></span>
      </span>
    </label>${
      hintKey ? `<p class="mushaf-sheet__note">${t(hintKey, lang)}</p>` : ''
    }`;

  return `
  <div class="mushaf-sheet">
    <h2 id="modal-title-mushaf-sheet">${t('mushaf.more', lang)}</h2>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionGo', lang)}</h3>
      ${row('mushaf-open-jump', 'mushaf.jumpTo', 'grid')}
      ${row('mushaf-open-page-find', 'mushaf.findOnPage', 'search')}
       ${row('mushaf-open-bookmarks', 'mushaf.bookmarks', 'bookmark')}
       ${row('word-bookmarks-open', 'wordStudy.savedWords', 'bookmark')}
       ${linkRow('quran.searchShortcut', 'search', VIEWS.SEARCH)}
      ${linkRow('quran.viewInReader', 'list', VIEWS.QURAN, surah ? { id: surah } : {})}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionDisplay', lang)}</h3>
      ${row('mushaf-open-settings', 'mushaf.settingsTitle', 'settings')}
      ${row('tajweed-open-settings', 'mushaf.tajweedSettings', 'sparkle')}
      ${
        /* (2026-12-30) THE DOOR HAD NO HANDLE. js/views/debugPanel.js and the
           `debug-open`/`debug-toggle` handlers existed and nothing in the app
           dispatched either: the tracking mode 5.17.391 announced, and the
           [mushaf-page] lines that are the evidence for the printed-page fix,
           both lived behind a switch no reader could reach. One tap here turns
           the switch on and opens the panel, in the sheet where the reader
           already changes what the page looks like. */ ''
      }
      ${row('debug-toggle', 'debug.open', 'target')}
      ${toggleRow('spread', 'mushaf.spread', 'book')}
      ${
        /* (v5.17.368) The switch keeps showing the reader's setting on a screen
           that cannot honour it - what must not happen is the switch implying
           this screen has two pages. (v5.17.370, reviewer) The line explains
           why the two-page setting is not in force, so it is drawn only when
           the setting is ON: with the switch off there is no absence to
           explain, and a note about something the reader never asked for is
           noise. The copy is unchanged and the CSS still hides it from 900px
           up, where two pages can be shown. */
        prefs.spread
          ? `<p class="mushaf-sheet__note mushaf-sheet__note--narrow">${t('mushaf.spreadNarrow', lang)}</p>`
          : ''
      }
      ${toggleRow('translationPanel', 'mushaf.translation', 'book')}
      ${toggleRow('tajweedColoring', 'mushaf.tajweed', 'sparkle', 'mushaf.tajweedPlainInk')}
      ${toggleRow('wordByWordStudy', 'mushaf.wordStudy', 'quran')}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionStudy', lang)}</h3>
      ${tafsirPanel.buildMushafHifzRow(state, surah)}
      ${
        surah ? linkRow('mushaf.memorizeSurah', 'target', VIEWS.QURAN, { id: surah, mem: '1' }) : ''
      }
      ${row('practice-open', 'mushaf.tajweedPractice', 'sparkle')}
      ${linkRow('mushaf.mutashabihat', 'quran', VIEWS.MUTASHABIHAT, {})}
      ${linkRow('nav.roots', 'book', VIEWS.ROOTS, {})}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionListen', lang)}</h3>
      ${
        follow
          ? row('recite-follow-toggle', 'audio.follow', 'eye')
          : row('recite-follow-toggle', 'audio.follow', 'eyeOff')
      }
      ${(() => {
        // (v5.12.0) speed + sleep live here too — the same chips as the
        // verse console, re-homed where listening happens (existing
        // actions, so no new handlers or allowlist entries).
        const speedRate = state.settings.audio?.verseRate ?? 1;
        const nap = sleepSnapshot();
        const napExtra = nap.enabled
          ? `<span class="mushaf-sheet__value" dir="ltr">${escapeHTML(nap.label)}</span>`
          : '';
        return (
          row(
            'recite-speed-cycle',
            'audio.speed',
            'gauge',
            `<span class="mushaf-sheet__value" dir="ltr">×${escapeHTML(String(speedRate))}</span>`
          ) + row('recite-sleep-cycle', 'audio.sleepTimer', 'bed', napExtra)
        );
      })()}
      ${linkRow('mushaf.reciters', 'volume', VIEWS.AUDIO)}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionTrack', lang)}</h3>
      ${row('mushaf-open-track', 'mushaf.khatma', 'target')}
    </div>
  </div>`;
}
