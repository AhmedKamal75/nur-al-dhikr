/**
 * tests/palette-status.test.js — C39 (v5.17.222): one settled-search status
 * line in the command palette. The count is summed from the groups' own
 * totals; no results names what was searched; nothing is written while a
 * debounced search is pending (aria-busy) and identical text is never
 * rewritten. Drives the REAL updatePalette against a minimal DOM stand-in.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { paletteCountPhrase, paletteShellHTML, paletteStatusText } from '../js/views/palette.js';
import { updatePalette, announceStatus } from '../js/app/palette.js';
import { store, actions } from '../js/core/state.js';
import { setQuranIndexReady } from '../js/domain/quranSearch.js';

const G = (total, shown = total) => ({
  key: 'k',
  title: 't',
  rows: Array.from({ length: shown }, () => ({})),
  total,
});

describe('palette status text', () => {
  test('count is the sum of group totals, including truncated groups', () => {
    assert.equal(paletteStatusText([G(125, 4), G(3), G(1)], 'noor', 'en'), '129 results');
    assert.equal(paletteStatusText([G(1)], 'noor', 'en'), '1 result');
  });
  test('blank query says nothing', () => {
    assert.equal(paletteStatusText([G(5)], '   ', 'en'), '');
    assert.equal(paletteStatusText([], '', 'ar'), '');
  });
  test('Arabic plural forms with Eastern numerals', () => {
    const p = (n) => paletteCountPhrase(n, 'ar');
    assert.equal(p(1), 'نتيجة واحدة');
    assert.equal(p(2), 'نتيجتان');
    assert.equal(p(3), '٣ نتائج');
    assert.equal(p(5), '٥ نتائج');
    assert.equal(p(10), '١٠ نتائج');
    assert.equal(p(11), '١١ نتيجةً');
    // (v5.17.301) the 11+ form carries its tanwīn from the count table
    assert.equal(p(125), '١٢٥ نتيجةً');
  });
  test('no results names only the sources that were searched', () => {
    const both = paletteStatusText([], 'zzz', 'en', { quran: true, tafsir: true });
    assert.equal(
      both,
      'No results. Searched Qur’an text, tafsir, adhkar and duas, hadith books and your notes and journal.'
    );
    const none = paletteStatusText([], 'zzz', 'en', {});
    assert.equal(
      none,
      'No results. Searched adhkar and duas, hadith books and your notes and journal.'
    );
    assert.ok(!none.includes('tafsir') && !none.includes('Qur’an text'));
    const ar = paletteStatusText([], 'zzz', 'ar', { quran: true });
    assert.match(ar, /^لا توجد نتائج\. تم البحث في نص القرآن، الأذكار والأدعية، كتب الحديث و/);
  });
  test('a group with zero rows but a total still counts (total wins over rows)', () => {
    assert.equal(paletteStatusText([G(7, 0)], 'q', 'en'), '7 results');
  });
  test('shell has a polite status region', () => {
    const html = paletteShellHTML('en');
    assert.match(html, /id="palette-status"[^>]*role="status"[^>]*aria-live="polite"/);
  });
});

describe('real updatePalette announces once per settled query', () => {
  let els;
  let writes;
  let query;
  beforeEach(() => {
    writes = 0;
    query = '';
    const status = {
      _t: '',
      get textContent() {
        return this._t;
      },
      set textContent(v) {
        writes++;
        this._t = v;
      },
    };
    const attrs = new Set();
    const box = {
      innerHTML: '',
      setAttribute: (k) => attrs.add(k),
      removeAttribute: (k) => attrs.delete(k),
      hasAttribute: (k) => attrs.has(k),
    };
    els = {
      'palette-input': {
        get value() {
          return query;
        },
      },
      'modal-root': {},
      'palette-results': box,
      'palette-status': status,
    };
    globalThis.document = {
      getElementById: (id) => els[id] || null,
      querySelectorAll: () => [],
    };
    store.dispatch(actions.updateSettings({ language: 'en' }));
  });

  test('no-results query writes the scope line once; a re-run does not rewrite it', () => {
    query = 'zzqxjv';
    updatePalette();
    const text = els['palette-status'].textContent;
    assert.match(
      text,
      /^No results\. Searched .*adhkar and duas, hadith books and your notes and journal\.$/
    );
    assert.doesNotMatch(text, /tafsir|Qur’an text/, 'index not ready here, so not claimed');
    assert.equal(writes, 1);
    updatePalette(true);
    assert.equal(writes, 1, 'identical text is not rewritten');
  });

  test('nothing is announced while aria-busy; it lands when the search settles', () => {
    query = 'zzqxjv';
    els['palette-results'].setAttribute('aria-busy', 'true');
    updatePalette();
    assert.equal(writes, 0);
    assert.equal(els['palette-status'].textContent, '');
    els['palette-results'].removeAttribute('aria-busy');
    updatePalette();
    assert.equal(writes, 1);
    assert.match(els['palette-status'].textContent, /^No results\./);
  });

  test('a matching query announces a count; clearing the box clears the line', () => {
    query = 'settings';
    updatePalette();
    assert.match(els['palette-status'].textContent, /^\d+ results?$/);
    query = '';
    updatePalette();
    assert.equal(els['palette-status'].textContent, '');
  });

  test('Qur’an text is named only when its index is ready (real updatePalette)', () => {
    query = 'zzqxjv';
    updatePalette();
    assert.doesNotMatch(els['palette-status'].textContent, /Qur’an text/);
    setQuranIndexReady(true);
    try {
      els['palette-status']._t = '';
      updatePalette();
      assert.match(
        els['palette-status'].textContent,
        /^No results\. Searched Qur’an text, adhkar and duas, hadith books and your notes and journal\.$/
      );
    } finally {
      setQuranIndexReady(false);
    }
  });

  test('the reader language reaches the status line (Arabic, real updatePalette)', () => {
    store.dispatch(actions.updateSettings({ language: 'ar' }));
    query = 'zzqxjv';
    updatePalette();
    assert.match(els['palette-status'].textContent, /^لا توجد نتائج\. تم البحث في /);
    assert.doesNotMatch(els['palette-status'].textContent, /No results/);
  });

  test('missing status node is harmless', () => {
    delete els['palette-status'];
    query = 'zzqxjv';
    updatePalette();
    announceStatus([], 'x', 'en');
  });
});
