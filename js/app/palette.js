/**
 * app/palette.js — command-palette wiring (Spotlight-style overlay).
 *
 * App-layer half of views/palette.js: opens the modal, feeds providers
 * from the store/modules, live-updates on input, drives ↑↓/Enter
 * keyboard navigation, and closes after a pick. Async providers warm in
 * the background (reciter catalog, Quran full-text index); groups appear
 * as their data lands and the list re-renders on the next keystroke.
 */
import { store, actions } from '../core/state.js';
import { openModal, closeModal } from '../ui/modal.js';
import {
  buildPaletteGroups,
  paletteGroupsHTML,
  paletteRowCount,
  paletteStatusText,
  paletteShellHTML,
  searchLibrary,
  searchQuran,
  searchReciters,
} from '../views/palette.js';
import { isQuranSearchReady } from '../domain/quranSearch.js';
import { isTafsirSearchReady, searchTafsir, tafsirIndexEdition } from '../domain/tafsirSearch.js';
import { ensureTafsirSearchData } from './tafsirSearch.js';
import { loadCatalog } from '../services/audioCatalog.js';
import { ensureQuranSearchData } from './quranSearch.js';
import { createPaletteTyping } from './paletteTyping.js';
import { ownNoteEntries } from '../views/myNotes.js';

let groupLimits = {};
let lastQuery = null;
let activeIdx = 0;
let rowTotal = 0;
// (v5.17.246, B146) the row the reader moved onto, and whether they moved it.
let activeKey = null;
let readerMoved = false;
let chromeArmed = false;
let expansionToken = 0;

// (v5.17.219, C36) typing keeps the search off the keystroke path.
const typing = createPaletteTyping({
  run: () => updatePalette(),
  setBusy: (busy) => {
    const box = document.getElementById('palette-results');
    if (!box) return;
    if (busy) box.setAttribute('aria-busy', 'true');
    else box.removeAttribute('aria-busy');
  },
});

function paletteRoot() {
  return document.getElementById('palette-input') ? document.getElementById('modal-root') : null;
}

function currentQuery() {
  return document.getElementById('palette-input')?.value || '';
}

/** Gather provider data from the store and loaded modules. */
function collectDeps(query) {
  const state = store.getState();
  const lang = state.settings.language;
  let ayahIndex = null;
  if (query.trim() && isQuranSearchReady()) {
    const hits = searchQuran(query, { limit: Infinity });
    ayahIndex = {
      hits: hits.map((h) => {
        const doc = state.quran.surahs?.[String(h.s)];
        const ayah = doc?.ayahs?.find((a) => String(a.number) === String(h.a));
        const meta = state.quran.meta?.surahs?.find((s) => s.number === h.s);
        const refName =
          lang === 'ar' ? meta?.nameAr || '' : meta?.nameTransliteration || meta?.nameEn || '';
        return {
          s: h.s,
          a: h.a,
          text: ayah?.text || '',
          ref: `${refName} · ${h.s}:${h.a}`.trim(),
        };
      }),
    };
  }
  let tafsirIndex = null;
  if (query.trim() && isTafsirSearchReady()) {
    const ed = tafsirIndexEdition();
    const texts = store.getState().tafsir?.[ed] || {};
    const meta = store.getState().tafsirEditions?.editions || [];
    const edDoc = meta.find((e) => e.id === ed);
    tafsirIndex = {
      editionName:
        lang === 'ar' ? edDoc?.nameAr || edDoc?.nameEn || '' : edDoc?.nameEn || edDoc?.nameAr || '',
      hits: searchTafsir(query, { limit: Infinity }).map((h) => ({
        ...h,
        text: texts[String(h.s)]?.[String(h.a)] || '',
      })),
    };
  }
  const qTrim = query.trim();
  const journal = qTrim
    ? [
        ...(store.getState().duaJournal || []).map((e) => ({
          text: e.text || '',
          sub: e.date || '',
          query: qTrim,
        })),
        ...(store.getState().reflections || []).map((e) => ({
          text: e.text || '',
          sub: e.week || '',
          query: qTrim,
        })),
        // (v5.17.218, C34) the reader's own ayah + hadith notes join the
        // group; rows carry a ref and land on the noted ayah / hadith.
        ...ownNoteEntries(state, lang, qTrim),
      ]
    : [];
  return {
    query,
    groupLimits,
    lang,
    journal,
    tafsirIndex,
    libraryHits: query.trim() ? searchLibrary(query, { limit: Infinity }) : [],
    surahs: state.quran.meta?.surahs || [],
    ayahIndex,
    reciters: query.trim() ? searchReciters(query, state.settings.customReciters || []) : [],
    books: state.hadith.index?.books || [],
    history: state.search.historyList || [],
  };
}

export function updatePalette(preserveActive = false) {
  const root = paletteRoot();
  const box = document.getElementById('palette-results');
  if (!root || !box) return;
  const state = store.getState();
  const query = currentQuery();
  const queryChanged = lastQuery !== query;
  if (queryChanged) {
    groupLimits = {};
    expansionToken++;
    lastQuery = query;
  }
  // (v5.17.246, B146) an async provider can land between the reader moving the
  // selection and pressing Enter. Each landing re-renders the list, and the
  // re-render used to put the selection back on row 0 - so Enter picked the
  // first row instead of the one the reader had chosen. Keep the reader's row
  // across a landing by identity, not by index: a provider that adds a group
  // above the reader's row moves the index and must not move the selection.
  const keepSelection = !queryChanged && preserveActive !== true && readerMoved;
  const { groups, terms } = buildPaletteGroups(collectDeps(query));
  rowTotal = paletteRowCount(groups);
  box.innerHTML = paletteGroupsHTML(groups, terms, state.settings.language, activeIdx);
  if (preserveActive === true) {
    activeIdx = Math.min(activeIdx, Math.max(0, rowTotal - 1));
  } else if (keepSelection) {
    // The reader's row can genuinely disappear when the list changes under
    // them. Then the selection is DROPPED, not moved: nothing is highlighted
    // and Enter does nothing until the reader picks a row again. Holding the
    // highlight on whatever now sits at that position would act on a row the
    // reader never chose, which is the same wrong pick as landing on row 0.
    const found = activeKey ? findRowIndex(box, activeKey) : -1;
    activeIdx = found;
    if (found < 0) activeKey = null;
  } else {
    activeIdx = 0;
    activeKey = null;
    readerMoved = false;
  }
  paintActive();
  announceStatus(groups, query, state.settings.language);
}

/**
 * (v5.17.222, C39) one polite status line per settled query. Nothing is
 * written while a debounced search is pending (aria-busy), and identical text
 * is never rewritten, so a screen reader hears each outcome once.
 */
export function announceStatus(groups, query, lang) {
  const status = document.getElementById('palette-status');
  const box = document.getElementById('palette-results');
  if (!status || box?.hasAttribute('aria-busy')) return;
  const text = paletteStatusText(groups, query, lang, {
    quran: isQuranSearchReady(),
    tafsir: isTafsirSearchReady(),
  });
  if (status.textContent !== text) status.textContent = text;
}

/** A palette row's identity, independent of its position in the list. */
function rowKey(el) {
  if (!el) return null;
  const attrs = [...el.attributes]
    .filter((a) => a.name.startsWith('data-') && a.name !== 'data-idx')
    .map((a) => `${a.name}=${a.value}`)
    .sort()
    .join(' ');
  const text = el.querySelector?.('.palette__main')?.textContent?.trim() || '';
  return `${el.tagName.toLowerCase()}|${el.getAttribute('href') || ''}|${attrs}|${text}`;
}

function findRowIndex(box, key) {
  return [...box.querySelectorAll('.palette__item')].findIndex((el) => rowKey(el) === key);
}

function paintActive() {
  const items = [...document.querySelectorAll('#palette-results .palette__item')];
  items.forEach((el, i) => {
    const on = i === activeIdx;
    el.classList.toggle('palette__item--active', on);
    if (on) {
      el.setAttribute('aria-selected', 'true');
      el.scrollIntoView({ block: 'nearest' });
    } else {
      el.removeAttribute('aria-selected');
    }
  });
}

/** One document listener for keyboard nav + pick-to-close; self-removes. */
function paletteChrome(e) {
  if (!document.getElementById('palette-input')) {
    document.removeEventListener('keydown', paletteChrome);
    document.removeEventListener('click', paletteClickCloser, true);
    chromeArmed = false;
    typing.stop();
    return;
  }
  if (e.type === 'keydown') {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return;
    // Enter acts on what is typed, so land a pending search first.
    if (e.key === 'Enter') typing.flush();
    if (!rowTotal) return;
    e.preventDefault();
    const focusedRow = e.target?.closest?.('#palette-results .palette__item');
    if (focusedRow) {
      activeIdx = Number(focusedRow.dataset.idx) || 0;
      readerMoved = true;
      activeKey = rowKey(focusedRow);
    }
    if (e.key === 'Enter') {
      if (focusedRow) {
        focusedRow.click();
        return;
      }
      document.querySelector('#palette-results .palette__item--active')?.click();
      return;
    }
    activeIdx = (activeIdx + (e.key === 'ArrowDown' ? 1 : -1) + rowTotal) % rowTotal;
    paintActive();
    readerMoved = true;
    activeKey = rowKey(document.querySelector('#palette-results .palette__item--active'));
    if (focusedRow)
      document
        .querySelector('#palette-results .palette__item--active')
        ?.focus({ preventScroll: true });
  }
}

async function expandGroup(expand) {
  const key = expand.dataset.paletteGroup;
  const total = Number(expand.dataset.total);
  const query = currentQuery();
  const token = ++expansionToken;
  activeIdx = Number(expand.dataset.idx) || 0;
  readerMoved = true;
  activeKey = rowKey(expand);
  const box = document.getElementById('palette-results');
  const scroll = box?.scrollTop || 0;
  let shown = Number(expand.dataset.shown);
  while (shown < total) {
    await new Promise(requestAnimationFrame);
    if (token !== expansionToken || !paletteRoot() || currentQuery() !== query) return;
    shown = Math.min(total, shown + 60);
    groupLimits[key] = shown;
    updatePalette(true);
    if (box) box.scrollTop = scroll;
  }
  // The expand row is gone now that the group is open, so track the row the
  // reader is actually looking at: a landing after an expansion must restore
  // that row, not the one they arrowed to before they opened the group.
  activeKey = rowKey(document.querySelector('#palette-results .palette__item--active'));
  document.querySelector('#palette-results .palette__item--active')?.focus({ preventScroll: true });
}

function paletteClickCloser(e) {
  if (!document.getElementById('palette-input')) return; // cleaned by paletteChrome
  if (e.target?.closest?.('#palette-input')) return;
  const expand = e.target?.closest?.('[data-palette-group]');
  if (expand) {
    e.preventDefault();
    e.stopImmediatePropagation();
    void expandGroup(expand);
    return;
  }
  if (e.target?.closest?.('[data-action]')) {
    // A row whose href is already the current hash: the router refuses an
    // identical hash on purpose (after scrolling to the top, v5.2.77 BUG-07),
    // so a second pick of the same reference would throw the reader to the top
    // of the surah and never re-enter the reveal. Dispatch the navigation here
    // instead - a NAVIGATE that reaches the reducer re-arms the reveal, which
    // is what makes the second pick land like the first.
    const row = e.target.closest('a[href]');
    if (row && row.dataset?.ay && row.getAttribute('href') === window.location.hash) {
      try {
        store.dispatch(
          actions.navigate(row.dataset.view, { id: row.dataset.id, ay: row.dataset.ay })
        );
      } catch {
        /* the router still has the hash; this is the reveal's second chance */
      }
    }
    // A pick redeems the typed query: record it like any other search so
    // history reflects searches that led somewhere (typing alone never did).
    const q = currentQuery().trim().slice(0, 200);
    if (q) {
      try {
        store.dispatch(actions.addSearchHistory(q));
      } catch {
        /* history is best-effort */
      }
    }
    // Let the delegated handler run first, then dismiss the overlay.
    setTimeout(() => closeModal(), 0);
  }
}

export function openPalette() {
  const input = document.getElementById('palette-input');
  if (input) {
    input.focus();
    return;
  }
  groupLimits = {};
  lastQuery = null;
  activeKey = null;
  readerMoved = false;
  const lang = store.getState().settings.language;
  openModal(paletteShellHTML(lang), { labelledBy: 'palette-title' });
  updatePalette();
  const input2 = document.getElementById('palette-input');
  input2?.addEventListener('input', () => typing.input());
  input2?.addEventListener('compositionstart', () => typing.compositionStart());
  input2?.addEventListener('compositionend', () => typing.compositionEnd());
  if (!chromeArmed) {
    chromeArmed = true;
    document.addEventListener('keydown', paletteChrome);
    document.addEventListener('click', paletteClickCloser, true);
  }
  // Warm async providers; results fill in as the person types.
  loadCatalog().then(() => {
    if (document.getElementById('palette-input')) updatePalette();
  });
  ensureQuranSearchData().then(() => {
    if (document.getElementById('palette-input')) updatePalette();
  });
  ensureTafsirSearchData().then(() => {
    if (document.getElementById('palette-input')) updatePalette();
  });
}

/** Ctrl/⌘K toggles the palette from anywhere. */
export function armPaletteShortcut() {
  document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      openPalette();
    }
  });
}
