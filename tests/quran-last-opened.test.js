/**
 * tests/quran-last-opened.test.js — (C66) the surah list marks the last surah
 * that was opened, with a quiet text chip. It reads the bookmark's surah only:
 * no position inside the surah, no number, no extra focus stop, no change to
 * the tile's link or its play button.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { renderQuran } from '../js/views/quran.js';
import { DEFAULT_SETTINGS } from '../js/core/config.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJSON = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
const quranMeta = readJSON('data/quran-meta.json');

function listState(overrides = {}) {
  const { settings: settingsOverride, ...rest } = overrides;
  return {
    settings: { ...DEFAULT_SETTINGS, language: 'en', ...(settingsOverride || {}) },
    activeParams: {},
    activeView: 'quran',
    quran: { meta: quranMeta },
    quranBookmark: {},
    hifzSession: { mode: false },
    recitingAyahKey: null,
    player: null,
    ...rest,
  };
}

/** The tiles in order, so a test can say which surah carries the mark. */
const tiles = (html) =>
  [...html.matchAll(/<div class="surah-tile-wrap"[\s\S]*?<\/div>/g)].map((m) => m[0]);
const marked = (html) => tiles(html).filter((t) => t.includes('surah-tile__last-opened'));

describe('(C66) last opened surah', () => {
  test('exactly the saved surah carries the chip, in English and in Arabic', () => {
    const en = renderQuran(listState({ quranBookmark: { surah: '2' } }));
    const enMarked = marked(en);
    assert.equal(enMarked.length, 1, 'one tile carries the mark');
    assert.match(enMarked[0], /data-id="2"/, 'the marked tile is the saved surah');
    assert.match(enMarked[0], />Last opened</, 'English chip text');

    const ar = renderQuran(
      listState({ settings: { language: 'ar' }, quranBookmark: { surah: '2' } })
    );
    const arMarked = marked(ar);
    assert.equal(arMarked.length, 1, 'one tile carries the mark in Arabic too');
    assert.match(arMarked[0], /data-id="2"/);
    assert.match(arMarked[0], />آخر سورة فتحتها</, 'Arabic chip text');
  });

  test('no saved surah means no chip anywhere', () => {
    assert.equal(marked(renderQuran(listState())).length, 0);
    assert.equal(marked(renderQuran(listState({ quranBookmark: { surah: null } }))).length, 0);
  });

  test('a saved value that is not a listed surah marks nothing', () => {
    for (const surah of ['999', 'not-a-surah', '']) {
      const html = renderQuran(listState({ quranBookmark: { surah } }));
      assert.equal(marked(html).length, 0, `no tile matches ${JSON.stringify(surah)}`);
    }
  });

  test('a filter that still includes the saved surah shows no chip', () => {
    const html = renderQuran(
      listState({ activeParams: { q: 'Al-Baqarah' }, quranBookmark: { surah: '2' } })
    );
    assert.match(html, /data-id="2"/, 'the saved surah is still in the filtered list');
    assert.equal(marked(html).length, 0, 'a filtered list is not the unfiltered list');
  });

  test('the chip adds no focus stop and changes neither the link nor the play button', () => {
    const withChip = renderQuran(listState({ quranBookmark: { surah: '2' } }));
    const without = renderQuran(listState());
    const tileOf = (html) => tiles(html).find((t) => t.includes('data-id="2"'));
    const a = tileOf(withChip);
    const b = tileOf(without);

    assert.doesNotMatch(a, /tabindex=/, 'the chip adds no tab stop');
    assert.match(a, /<a class="surah-tile" href="#\/quran\/2"/, 'the tile link is unchanged');
    assert.match(
      a,
      /data-action="quran-play-surah" data-surah="2"/,
      'the play button is unchanged'
    );
    // Strip the chip and the two tiles are byte-identical: nothing else moved.
    assert.equal(a.replace(/<span class="surah-tile__last-opened">[^<]*<\/span>/, ''), b);
    assert.equal(
      (withChip.match(/data-action="navigate"/g) || []).length,
      (without.match(/data-action="navigate"/g) || []).length,
      'no navigation target was added'
    );
  });
});
