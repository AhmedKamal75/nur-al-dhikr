/**
 * views/about.js (v5.0.0 — rewritten for humans)
 * The About page answers what a person actually asks when they open it:
 * what is this, what can it do for me, does it respect me (privacy),
 * where does the content come from, and how do I keep it (offline /
 * install / backup). The "For AI assistants" section is retired — this
 * page speaks to the person holding the device.
 */
import { t, isRTL, dateLocale } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML, pickLocale } from '../core/utils.js';
import { APP_VERSION, VIEWS } from '../core/config.js';
import { buildHash } from '../core/router.js';
import { installRowHTML } from './installRow.js';
import { entryForLang } from '../domain/whatsNew.js';
import { digits } from '../core/i18n/plural.js';
import { DUA_CATEGORY_COUNT } from '../core/config/counts.js';
import { keyToDate } from '../domain/review.js';

/** A "what you can do" row — icon + plain sentence. */
function capabilityRow(iconName, textKey, lang) {
  return `
  <li class="about-cap">
    <span class="about-cap__icon">${icon(iconName, { size: 18 })}</span>
    <span>${t(textKey, lang)}</span>
  </li>`;
}

/**
 * (v5.2.0) Feature guide: every major area as a tappable row that opens
 * it. Titles reuse the nav dictionary; only the one-line helpers are new
 * keys (about.gd.*). All targets are param-less routes so a plain
 * `navigate` dispatch suffices — no new data-actions.
 */
const GUIDE_ROWS = [
  { view: 'MUSHAF', titleKey: 'about.guide.mushaf', iconName: 'book', descKey: 'about.gd.mushaf' },
  { view: 'QURAN', titleKey: 'nav.quran', iconName: 'quran', descKey: 'about.gd.quran' },
  { view: 'HADITH', titleKey: 'nav.hadith', iconName: 'library', descKey: 'about.gd.hadith' },
  { view: 'HOME', titleKey: 'nav.home', iconName: 'heart', descKey: 'about.gd.library' },
  { view: 'PRAYER', titleKey: 'nav.prayer', iconName: 'mosque', descKey: 'about.gd.prayer' },
  { view: 'QIBLA', titleKey: 'nav.qibla', iconName: 'compass', descKey: 'about.gd.qibla' },
  { view: 'TASBIH', titleKey: 'nav.tasbih', iconName: 'bead', descKey: 'about.gd.tasbih' },
  { view: 'RAMADAN', titleKey: 'nav.ramadan', iconName: 'rayah', descKey: 'about.gd.ramadan' },
  { view: 'ZAKAT', titleKey: 'nav.zakat', iconName: 'calculator', descKey: 'about.gd.zakat' },
  {
    view: 'JOURNAL',
    titleKey: 'about.guide.journal',
    iconName: 'feather',
    descKey: 'about.gd.journal',
  },
  {
    view: 'CALENDAR',
    titleKey: 'nav.calendar',
    iconName: 'calendar',
    descKey: 'about.gd.calendar',
  },
  {
    view: 'STATISTICS',
    titleKey: 'nav.statistics',
    iconName: 'stats',
    descKey: 'about.gd.statistics',
  },
];

/**
 * (2026-12-26) The library row states a count, so the count is handed to it
 * from the derived constant rather than written into the sentence.
 */
function guideRowVars(row, lang) {
  return row.descKey === 'about.gd.library' ? { n: digits(DUA_CATEGORY_COUNT, lang) } : undefined;
}

function guideRow(row, lang) {
  const view = VIEWS[row.view];
  return `
  <a class="guide-row" href="${buildHash(view)}" data-action="navigate" data-view="${view}">
    <span class="guide-row__icon">${icon(row.iconName, { size: 20 })}</span>
    <span class="guide-row__text">
      <span class="guide-row__title">${t(row.titleKey, lang)}</span>
      <span class="guide-row__desc">${t(row.descKey, lang, guideRowVars(row, lang))}</span>
    </span>
    <span class="guide-row__go">${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 16 })}</span>
  </a>`;
}

/**
 * (v5.17.224, C40) the passive "What's new" list: the last few releases,
 * each a version, a date when the note has one, and its first sentence or
 * two. Arabic shows the Arabic line when a note has one; otherwise the
 * English, with ONE plain line saying so placed directly above the first
 * entry that lacks Arabic. Closed by default, never a modal.
 */
export function whatsNewHTML(state, lang) {
  const wn = state.whatsNew || {};
  let body;
  if (Array.isArray(wn.releases) && wn.releases.length) {
    const rows = wn.releases.map((r) => ({ r, v: entryForLang(r, lang) }));
    // (v5.17.227) The English-only line is a note ON the English entries, not
    // a blanket claim over the whole list: it sits directly above the first
    // entry that lacks Arabic (entries are newest-first, so that is the older
    // tail) and never appears over an entry that has its own Arabic line.
    const firstEnglish = rows.findIndex((x) => x.v.english);
    body = `<ul class="about-whatsnew">${rows
      .map(({ r, v }, i) => {
        const title = v.title ? ` \u2014 <bdi dir="ltr">${escapeHTML(v.title)}</bdi>` : '';
        const date = r.date
          ? ` <bdi class="about-whatsnew__date">${escapeHTML(releaseDateLabel(r.date, lang))}</bdi>`
          : '';
        const dir = lang === 'ar' && !v.english ? 'rtl' : v.english ? 'ltr' : undefined;
        const note =
          i === firstEnglish
            ? `<li class="about-whatsnew__note-row"><p class="panel__subtext about-whatsnew__note">${t('about.whatsNewEnglish', lang)}</p></li>`
            : '';
        return `${note}<li class="about-whatsnew__item"><p class="about-whatsnew__head"><strong>${t('about.version', lang)} ${escapeHTML(r.version)}</strong>${title}${date}</p><p class="about-whatsnew__text"${dir ? ` dir="${dir}"` : ''}>${escapeHTML(v.text)}</p></li>`;
      })
      .join('')}</ul>`;
  } else if (wn.failed) {
    body = `<p class="panel__subtext">${t('about.whatsNewUnavailable', lang)}</p>`;
  } else {
    body = `<p class="panel__subtext">${t('about.whatsNewLoading', lang)}</p>`;
  }
  return `
    <details class="panel about-disclosure" id="about-whats-new">
      <summary class="about-disclosure__summary">${t('about.whatsNew', lang)}</summary>
      <div class="about-disclosure__body">${body}</div>
    </details>`;
}

/**
 * (v5.17.316, C84) The what's-new date, as a date rather than an ISO string.
 *
 * "2026-12-20" is a format a machine parses and a person decodes. The list is
 * read, so it uses the same formatter as every other date in the app.
 */
function releaseDateLabel(iso, lang) {
  const d = keyToDate(String(iso));
  if (!d) return String(iso);
  return d.toLocaleDateString(dateLocale(lang, 'en-GB'), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// (v5.17.370) The rows of the attribution page, in order. Each names what
// the app relies on and its state in one word; rows 1 and 9 say in plain words
// that a licence is not settled, because it is not. The Arabic is Main's,
// verbatim; the English is written from it. One row per key so a missing
// translation is visible as a key rather than as a blank line.
const ATTRIBUTION_ROWS = [
  'about.attribRow1',
  'about.attribRow2',
  'about.attribRow3',
  'about.attribRow4',
  'about.attribRow5',
  'about.attribRow6',
  'about.attribRow7',
  'about.attribRow8',
  'about.attribRow9',
  // (2026-12-29, 5.17.377) the printed page's own sources, in the order Main
  // gave them: the per-page fonts the page is drawn with, the division that
  // puts each word on its line, the surah-name face, the basmala glyph, and the
  // word records the glyph codes come from. They sit after the type row because
  // they are about the page, not about the app's typefaces.
  'about.attribRow10',
  'about.attribRow11',
  'about.attribRow12',
  'about.attribRow13',
  'about.attribRow14',
];

export function renderAbout(state, flags = {}) {
  const lang = state.settings.language;
  const docs = Object.values(state.library.documents);
  const sources = docs
    .map(
      (d) =>
        `<li>${escapeHTML(pickLocale(d.metadata.name, lang))} \u2014 ${escapeHTML(pickLocale(d.metadata.source, lang))}</li>`
    )
    .join('');

  return `
  <section class="view view--about">
    <div class="about-hero">
      <h1 class="view__title">${t('about.title', lang)}</h1>
      <p class="about-mission">${t('about.mission', lang)}</p>
      <p class="about-version">${t('about.version', lang)}: ${APP_VERSION}</p>
    </div>

    <section class="panel">
      <div class="panel__header"><h2>${t('about.whatItIs', lang)}</h2></div>
      <p>${t('about.whatItIsBody', lang)}</p>
    </section>

    <section class="panel">
      <div class="panel__header"><h2>${t('about.capabilities', lang)}</h2></div>
      <ul class="about-caps">
        ${capabilityRow('quran', 'about.capQuran', lang)}
        ${capabilityRow('mosque', 'about.capPrayer', lang)}
        ${capabilityRow('library', 'about.capAdhkar', lang)}
        ${capabilityRow('edit', 'about.capManage', lang)}
        ${capabilityRow('bell', 'about.capSchedules', lang)}
        ${capabilityRow('stats', 'about.capProgress', lang)}
      </ul>
    </section>

    ${whatsNewHTML(state, lang)}

    <details class="panel about-disclosure">
      <summary class="about-disclosure__summary">${t('about.guide', lang)}</summary>
      <div class="about-disclosure__body">
        <p class="panel__subtext">${t('about.guideHint', lang)}</p>
        <div class="guide-list">
          ${GUIDE_ROWS.map((r) => guideRow(r, lang)).join('')}
        </div>
      </div>
    </details>

    <details class="panel about-disclosure">
      <summary class="about-disclosure__summary">${t('about.privacy', lang)}</summary>
      <div class="about-disclosure__body"><p>${t('about.privacyBody', lang)}</p></div>
    </details>

    <section class="panel about-sources">
      <div class="panel__header"><h2>${t('about.sources', lang)}</h2></div>
      <p>${t('about.attribIntro', lang)}</p>
      <p class="panel__subtext">${t('content.aiAssistance', lang)}</p>
      <ol class="about-sources__rows">
        ${ATTRIBUTION_ROWS.map((key) => `<li>${t(key, lang)}</li>`).join('')}
      </ol>
      <div class="about-sources__files">
        <h3 class="about-sources__files-title">${t('about.attribFilesTitle', lang)}</h3>
        <p class="panel__subtext">${t('about.attribFilesBody', lang)}</p>
        <ul class="source-list">${sources}</ul>
      </div>
      <p class="panel__subtext">${t('about.scopeSunni', lang)}</p>
      <p class="panel__subtext">${t('about.verifyNote', lang)}</p>
    </section>

    <details class="panel about-disclosure">
      <summary class="about-disclosure__summary">${t('about.offline', lang)}</summary>
      <div class="about-disclosure__body">
        <p>${t('about.offlineBody', lang)}</p>
        ${installRowHTML(state, lang, flags.install || {})}
      </div>
    </details>

    <p class="about-builtwith">${t('about.builtWith', lang)}</p>
  </section>`;
}
