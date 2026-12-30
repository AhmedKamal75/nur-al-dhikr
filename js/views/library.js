/**
 * views/library.js — the Azkar section (IA-7, v5.17.61).
 *
 * Reading mode IS the adhkar browser moved out of Home (same component,
 * views/home.js adhkarBrowserHTML — ranked tiles, mood row, invitations,
 * reference), under the Azkar section switch. Manage mode owns the
 * BANNER-level management below: a Manage toggle reveals, for every
 * library — reorder its sections, edit/hide/true-delete the library, add
 * sections to ANY library (builtin included, via the prefs lens), restore
 * a library (or everything) to defaults, schedule a daily reminder, and
 * set which card fields its sections show. Builtin content is never
 * modified: all edits live in the user's contentPrefs lens.
 */
import { t, isRTL } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { pickLocale, categoryDisplayName, escapeHTML, titleDigits } from '../core/utils.js';
import { VIEWS } from '../core/config.js';
import { adhkarBrowserHTML, resolveBrowserWindow } from './home.js';
import { MOODS, itemsForMood } from '../domain/moods.js';
import { loadErrorStateHTML } from '../ui/emptyState.js';
import { viewMenuButton } from '../ui/viewSheet.js';
import {
  isCategoryHidden,
  visibleCategoryItems,
  contentPrefsOf,
  libraryIsCustomized,
} from '../services/contentPrefs.js';
import { hiddenSectionCount, hiddenBannerCount, itemCount } from '../core/i18n/plural.js';
import { traceSync } from '../core/methodTrace.js';

export function renderLibrary(state) {
  // (5.17.396) On the timing stream: one line per render with the screen it was
  // for and how long it took, so a slow screen is a named line rather than a
  // feeling. The body is the same body, called through the wrapper.
  return traceSync('render.library', { screen: 'library' }, () => renderLibraryBody(state));
}

function renderLibraryBody(state) {
  const lang = state.settings.language;
  const prefs = contentPrefsOf(state);
  const manage = !!state.ui?.contentManage;
  // (IA-7) reading mode IS the moved adhkar browser: Home is a Today
  // landing now, and the grid lives here — the same component, not a copy
  // (adhkarBrowserHTML from views/home.js: ranked tiles, mood row,
  // invitations, reference). Manage mode keeps the full banner authority
  // below. The section switch rides both modes.
  if (!manage) {
    const { nowWindow } = resolveBrowserWindow(state);
    // The page already has its H1 and subtitle; the browser's own heading would
    // repeat the sentence and put an H2 under it. Its window line stays.
    const browser = adhkarBrowserHTML(state, nowWindow, { heading: false });
    return `
  <section class="view view--library">
    <div class="view-header view-header--row">
      <div>
        <h1 class="view__title">${t('nav.azkar', lang)}</h1>
        <p class="view__subtitle">${t('home.browserSub', lang)}</p>
      </div>
      ${viewMenuButton('library', lang, { labelKey: 'viewMenu.library' })}
    </div>
    <a class="library-search-launch" href="${buildHash(VIEWS.SEARCH)}" data-action="navigate" data-view="${VIEWS.SEARCH}">
      ${icon('search', { size: 18 })}
      <span>${escapeHTML(t('search.placeholder', lang))}</span>
      ${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 15 })}
    </a>
    ${
      state.loadErrors?.library && !browser
        ? loadErrorStateHTML({ lang, tierKey: 'library', t })
        : browser
    }
  </section>`;
  }
  const deletedLibs = prefs.deletedLibraries || {};
  const hiddenLibs = prefs.hiddenLibraries || {};
  const customDocs = Object.values(state.customContent).filter(
    (doc) => manage || !hiddenLibs[doc.metadata.id]
  );
  // The LENSED documents (deleted libraries already filtered by the lens)
  // + custom libraries, in the user's chosen banner order. The banner
  // override is applied here (not only inside the lens) because it also
  // carries custom library ids, which never pass through the lens.
  const lensedDocs = state.library.order.map((id) => state.library.documents[id]).filter(Boolean);
  const libRank = new Map((prefs.libraryOrderOverrides || []).map((id, i) => [id, i]));
  const docs = [...lensedDocs, ...customDocs]
    .map((doc, i) => ({ doc, i }))
    .sort(
      (a, b) =>
        (libRank.get(a.doc.metadata.id) ?? 1e9) - (libRank.get(b.doc.metadata.id) ?? 1e9) ||
        a.i - b.i
    )
    .map((entry) => entry.doc);

  // "Browse by need": curated cross-library moods, each linking to the
  // mood view. Rendered only once the content index exists (the library
  // bootstraps it before first paint of real content).
  const moodChips =
    state.library.itemIndex && Object.keys(state.library.itemIndex).length
      ? MOODS.map((mood) => {
          const count = itemsForMood(mood, state.library.itemIndex).length;
          return `
      <a class="mood-tile" href="${buildHash(VIEWS.MOOD, { id: mood.id })}" data-action="navigate" data-view="${VIEWS.MOOD}" data-id="${mood.id}">
        <span class="mood-tile__icon">${icon(mood.icon, { size: 18 })}</span>
        <span class="mood-tile__text">
          <span class="mood-tile__name">${t(`mood.${mood.id}`, lang)}</span>
          <span class="mood-tile__count">${itemCount(count, lang)}</span>
        </span>
      </a>`;
        }).join('')
      : '';

  const moodsSection = moodChips
    ? `
  <section class="library-section library-section--moods" id="lib-section-moods">
    <h2 class="library-section__title">${t('moods.title', lang)}</h2>
    <p class="library-section__desc">${t('moods.subtitle', lang)}</p>
    <div class="mood-grid">${moodChips}</div>
  </section>`
    : '';

  const sections = docs
    .map((doc, docIndex) => {
      const libId = doc.metadata.id;
      // Section order: the lens already sorted bundled libraries by the
      // override, but custom libraries bypass the lens — apply the same
      // rank map to both so reordering works everywhere.
      const catRank = new Map(
        (prefs.categoryOrderOverrides?.[libId] || []).map((id, i) => [id, i])
      );
      const allCats = catRank.size
        ? [...doc.categories].sort(
            (a, b) =>
              (catRank.get(a.id) ?? 1e9) - (catRank.get(b.id) ?? 1e9) ||
              (a.order || 0) - (b.order || 0)
          )
        : [...doc.categories].sort((a, b) => a.order - b.order);
      const shownCats = allCats.filter(
        (cat) =>
          manage || (!isCategoryHidden(state, cat.id) && !(prefs.deletedCategories || {})[cat.id])
      );
      const hiddenCats = allCats.filter(
        (cat) => isCategoryHidden(state, cat.id) && !(prefs.deletedCategories || {})[cat.id]
      );
      const cats = shownCats
        .map((cat, catIndex) => {
          const count = visibleCategoryItems(state, cat).length;
          return `
      <div class="category-tile-wrap">
      <a class="category-tile" href="${buildHash(VIEWS.CATEGORY, { id: cat.id })}" data-action="navigate" data-view="${VIEWS.CATEGORY}" data-id="${escapeHTML(cat.id)}">
        <span class="category-tile__icon category-tile__icon--${escapeHTML(cat.color || 'slate')}">${icon(cat.icon || 'book', { size: 22 })}</span>
        <span class="category-tile__text">
          <span class="category-tile__name">${escapeHTML(titleDigits(categoryDisplayName(cat, lang), lang))}</span>
          <span class="category-tile__count">${itemCount(count, lang)}</span>
        </span>
      </a>
      ${
        manage
          ? `
      <div class="category-tile__manage">
        <button type="button" class="manage-seg__btn" data-action="content-move-category" data-library-id="${escapeHTML(libId)}" data-category-id="${escapeHTML(cat.id)}" data-dir="-1" ${catIndex > 0 ? '' : 'disabled'} aria-label="${t('content.moveUp', lang)}" title="${t('content.moveUp', lang)}">
          ${icon('chevronUp', { size: 14 })}
        </button>
        <button type="button" class="manage-seg__btn" data-action="content-move-category" data-library-id="${escapeHTML(libId)}" data-category-id="${escapeHTML(cat.id)}" data-dir="1" ${catIndex < shownCats.length - 1 ? '' : 'disabled'} aria-label="${t('content.moveDown', lang)}" title="${t('content.moveDown', lang)}">
          ${icon('chevronDown', { size: 14 })}
        </button>
        <button type="button" class="icon-btn icon-btn--sm" data-action="content-edit-category" data-category-id="${escapeHTML(cat.id)}" aria-label="${t('content.editSection', lang)}" title="${t('content.editSection', lang)}">
          ${icon('edit', { size: 14 })}
        </button>
        <button type="button" class="icon-btn icon-btn--sm manage-action--danger" data-action="content-delete-category" data-library-id="${escapeHTML(libId)}" data-category-id="${escapeHTML(cat.id)}" aria-label="${t('editor.delete', lang)}" title="${t('editor.delete', lang)}">
          ${icon('trash', { size: 14 })}
        </button>
        <button type="button" class="icon-btn icon-btn--sm" data-action="content-hide-category" data-category-id="${escapeHTML(cat.id)}" aria-label="${t('content.hideSection', lang)}" title="${t('content.hideSection', lang)}">
          ${icon('eyeOff', { size: 14 })}
        </button>
      </div>`
          : ''
      }
      </div>`;
        })
        .join('');

      const unhideChips =
        manage && hiddenCats.length
          ? `
      <div class="unhide-bar">
        <span class="unhide-bar__count">${hiddenSectionCount(hiddenCats.length, lang)}</span>
        <div class="unhide-bar__chips">
          ${hiddenCats
            .map(
              (cat) => `
          <button type="button" class="unhide-bar__chip" data-action="content-unhide-category" data-category-id="${escapeHTML(cat.id)}">
            ${icon('eye', { size: 13 })} ${escapeHTML(categoryDisplayName(cat, lang))}
          </button>`
            )
            .join('')}
        </div>
      </div>`
          : '';

      // (v5.0.0) The banner manage bar: banner-level authority.
      const sectionManage = manage
        ? `
      <div class="manage-bar manage-bar--library">
        <button type="button" class="manage-seg__btn" data-action="content-move-library" data-library-id="${escapeHTML(libId)}" data-dir="-1" ${docIndex > 0 ? '' : 'disabled'} aria-label="${t('content.moveUp', lang)}" title="${t('content.moveUp', lang)}">
          ${icon('chevronUp', { size: 14 })}
        </button>
        <button type="button" class="manage-seg__btn" data-action="content-move-library" data-library-id="${escapeHTML(libId)}" data-dir="1" ${docIndex < docs.length - 1 ? '' : 'disabled'} aria-label="${t('content.moveDown', lang)}" title="${t('content.moveDown', lang)}">
          ${icon('chevronDown', { size: 14 })}
        </button>
        <span class="manage-bar__spacer"></span>
        <button type="button" class="btn btn--ghost btn--sm" data-action="content-new-category" data-library-id="${escapeHTML(libId)}">
          ${icon('plus', { size: 14 })} ${t('editor.newCategory', lang)}
        </button>
        <button type="button" class="btn btn--ghost btn--sm" data-action="content-edit-library" data-library-id="${escapeHTML(libId)}">
          ${icon('edit', { size: 14 })} ${t('content.editBanner', lang)}
        </button>
        <button type="button" class="btn btn--ghost btn--sm" data-action="content-schedule" data-library-id="${escapeHTML(libId)}">
          ${icon('bell', { size: 14 })} ${t('schedule.short', lang)}
        </button>
        <button type="button" class="btn btn--ghost btn--sm" data-action="library-field-toggles" data-library-id="${escapeHTML(libId)}">
          ${icon('list', { size: 14 })} ${t('content.fields', lang)}
        </button>
        ${
          libraryIsCustomized(state, libId)
            ? `<button type="button" class="btn btn--ghost btn--sm manage-action--restore" data-action="content-restore-library" data-library-id="${escapeHTML(libId)}">
          ${icon('refresh', { size: 14 })} ${t('content.restoreLibrary', lang)}
        </button>`
            : ''
        }
        <button type="button" class="btn btn--ghost btn--sm manage-action--danger" data-action="content-hide-library" data-library-id="${escapeHTML(libId)}">
          ${icon('eyeOff', { size: 14 })} ${t('content.hideBanner', lang)}
        </button>
        <button type="button" class="btn btn--ghost btn--sm manage-action--danger" data-action="content-delete-library" data-library-id="${escapeHTML(libId)}">
          ${icon('trash', { size: 14 })} ${t('editor.delete', lang)}
        </button>
      </div>`
        : '';

      return `
    <section class="library-section" id="lib-section-${escapeHTML(libId)}">
      <h2 class="library-section__title">${escapeHTML(pickLocale(doc.metadata.name, lang))}</h2>
      ${doc.metadata.description?.[lang] ? `<p class="library-section__desc">${escapeHTML(pickLocale(doc.metadata.description, lang))}</p>` : ''}
      ${sectionManage}
      <div class="category-grid">${cats || `<p class="empty-hint">${t('editor.emptyState', lang)}</p>`}</div>
      ${unhideChips}
    </section>`;
    })
    .join('');

  // Manage mode also surfaces the hidden/deleted banners for recovery.
  const hiddenLibraryBars = manage
    ? (() => {
        const recoverable = Object.keys(hiddenLibs).filter(
          (id) => state.library.raw?.documents?.[id]
        );
        const deletedRecoverable = Object.keys(deletedLibs).filter(
          (id) => state.library.raw?.documents?.[id]
        );
        if (!recoverable.length && !deletedRecoverable.length) return '';
        return `
    <div class="unhide-bar">
      <span class="unhide-bar__count">${hiddenBannerCount(recoverable.length + deletedRecoverable.length, lang)}</span>
      <div class="unhide-bar__chips">
        ${recoverable
          .map(
            (id) => `
        <button type="button" class="unhide-bar__chip" data-action="content-unhide-library" data-library-id="${escapeHTML(id)}">
          ${icon('eye', { size: 13 })} ${escapeHTML(pickLocale(state.library.raw.documents[id].metadata.name, lang))}
        </button>`
          )
          .join('')}
        ${deletedRecoverable
          .map(
            (id) => `
        <button type="button" class="unhide-bar__chip manage-action--restore" data-action="confirm-content-restore-library" data-library-id="${escapeHTML(id)}">
          ${icon('refresh', { size: 13 })} ${escapeHTML(pickLocale(state.library.raw.documents[id].metadata.name, lang))}
        </button>`
          )
          .join('')}
      </div>
    </div>`;
      })()
    : '';

  return `
  <section class="view view--library">
    <div class="view-header view-header--row">
      <h1 class="view__title">${t('nav.azkar', lang)}</h1>
      ${
        /* Manage mode only past the reading-mode early return above: the
           Manage toggle lives in the "⋯" menu (viewSheet
           "view-sheet-manage"), and while it is ON a single primary
           "Done" rides the header so the exit is always in reach. */
        `<button type="button" class="btn btn--primary btn--sm" data-action="content-manage-toggle" aria-pressed="true">
        ${icon('close', { size: 14 })} ${t('content.done', lang)}
      </button>`
      }
      ${viewMenuButton('library', lang, { labelKey: 'viewMenu.library' })}
    </div>
    ${(() => {
      // (v5.2.88, P2) section jump chips: one per rendered section, sticky
      // under the topbar so long libraries stay navigable. Buttons (not
      // anchors) — an #hash href would hijack the app router.
      const jumps = [];
      if (moodsSection) jumps.push({ target: 'lib-section-moods', label: t('moods.title', lang) });
      for (const doc of docs)
        jumps.push({
          target: `lib-section-${doc.metadata.id}`,
          label: pickLocale(doc.metadata.name, lang),
        });
      if (jumps.length < 2) return '';
      return `
    <div class="library-jump" role="navigation" aria-label="${t('library.jump', lang)}">
      ${jumps
        .map(
          (j) => `
      <button type="button" class="chip chip--basis chip--sm" data-action="library-jump" data-target="${escapeHTML(j.target)}" aria-label="${t('library.jumpToSection', lang, { name: j.label })}">${escapeHTML(j.label)}</button>`
        )
        .join('')}
    </div>`;
    })()}
    ${
      // (v4.3) cold-start offline with zero content: the honest error +
      // Retry state instead of a bare page of nothing.
      state.loadErrors?.library && !docs.length && !moodChips
        ? loadErrorStateHTML({ lang, tierKey: 'library', t })
        : `${moodsSection}
    ${hiddenLibraryBars}
    ${sections}`
    }
  </section>`;
}
