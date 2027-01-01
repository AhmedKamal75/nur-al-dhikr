/**
 * tests/surah-meta-list.test.js — the surah names are there when the state is.
 *
 * A card drawn in Arabic names its surah from domain/surahMeta.js, which reads a
 * list the fetch layer fills. That list used to be filled AFTER the store
 * dispatch that triggers the re-render, and only on one of the four paths that
 * dispatch quran meta, so an Arabic card rendered on a slow phone lost its surah
 * name - «القرآن الكريم · ١-٤» where the English read "Quran · Al-Ikhlas · 112 ·
 * 1-4". Half of v5.17.341: it stopped the English name leaking and left a hole
 * where the Arabic name should be.
 *
 * The reducer is the one choke point every path goes through, so the assertion
 * is on the reducer: after QURAN_META_LOADED is reduced, the name is available
 * to a renderer that has no state. Nothing here renders anything.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { reduceQuran } from '../js/core/state/slices/quran.js';
import { surahNameAr } from '../js/domain/surahMeta.js';

const META = {
  surahs: [
    { number: 1, nameAr: 'الفاتحة' },
    { number: 112, nameAr: 'الإخلاص' },
  ],
};

test('the names are readable the moment the meta action is reduced', () => {
  const state = { quran: { meta: null } };
  const next = reduceQuran(state, { type: 'QURAN_META_LOADED', meta: META });
  assert.equal(next.quran.meta, META, 'the meta lands on the state');
  assert.equal(
    surahNameAr(112),
    'الإخلاص',
    'and its names are readable by a renderer with no state'
  );
  assert.equal(surahNameAr(1), 'الفاتحة');
});

test('a meta with no surahs leaves the list empty rather than stale', () => {
  reduceQuran({ quran: { meta: null } }, { type: 'QURAN_META_LOADED', meta: { surahs: [] } });
  assert.equal(surahNameAr(112), '');
});
