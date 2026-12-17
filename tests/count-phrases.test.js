/**
 * tests/count-phrases.test.js — (v5.17.301) every counted noun, every case.
 *
 * The point of this test is not that the code agrees with itself. Each expected
 * phrase below is written out in full, so a helper that loses the dual or
 * collapses 3-10 into 11+ fails here rather than shipping a form into the
 * interface, and the next noun copies a correct pattern instead of a nearly
 * correct one.
 *
 * Walked at 0, 1, 2, 3, 10, 11 and 100: the four Arabic cases, the two English
 * ones, and the boundaries where a bucket changes.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { countedPhrase, pluralBucket } from '../js/core/i18n/plural.js';

const AR = {
  day: ['٠ يومًا', 'يوم واحد', 'يومان', '٣ أيام', '١٠ أيام', '١١ يومًا', '١٠٠ يومًا'],
  surah: ['٠ سورةً', 'سورة واحدة', 'سورتان', '٣ سور', '١٠ سور', '١١ سورةً', '١٠٠ سورةً'],
  hadith: ['٠ حديثًا', 'حديث واحد', 'حديثان', '٣ أحاديث', '١٠ أحاديث', '١١ حديثًا', '١٠٠ حديثًا'],
  chapter: ['٠ بابًا', 'باب واحد', 'بابان', '٣ أبواب', '١٠ أبواب', '١١ بابًا', '١٠٠ بابًا'],
  place: ['٠ موضعًا', 'موضع واحد', 'موضعان', '٣ مواضع', '١٠ مواضع', '١١ موضعًا', '١٠٠ موضعًا'],
  time: ['٠ مرةً', 'مرة واحدة', 'مرتان', '٣ مرات', '١٠ مرات', '١١ مرةً', '١٠٠ مرةً'],
  word: ['٠ كلمةً', 'كلمة واحدة', 'كلمتان', '٣ كلمات', '١٠ كلمات', '١١ كلمةً', '١٠٠ كلمةً'],
  copy: ['٠ نسخةً', 'نسخة واحدة', 'نسختان', '٣ نسخ', '١٠ نسخ', '١١ نسخةً', '١٠٠ نسخةً'],
  item: ['٠ عنصرًا', 'عنصر واحد', 'عنصران', '٣ عناصر', '١٠ عناصر', '١١ عنصرًا', '١٠٠ عنصرًا'],
  ayah: ['٠ آيةً', 'آية واحدة', 'آيتان', '٣ آيات', '١٠ آيات', '١١ آيةً', '١٠٠ آيةً'],
  account: ['٠ حسابًا', 'حساب واحد', 'حسابان', '٣ حسابات', '١٠ حسابات', '١١ حسابًا', '١٠٠ حسابًا'],
  section: ['٠ قسمًا', 'قسم واحد', 'قسمان', '٣ أقسام', '١٠ أقسام', '١١ قسمًا', '١٠٠ قسمًا'],
  root: ['٠ جذرًا', 'جذر واحد', 'جذران', '٣ جذور', '١٠ جذور', '١١ جذرًا', '١٠٠ جذرًا'],
  page: ['٠ صفحةً', 'صفحة واحدة', 'صفحتان', '٣ صفحات', '١٠ صفحات', '١١ صفحةً', '١٠٠ صفحةً'],
  dhikr: ['٠ ذكرًا', 'ذكر واحد', 'ذكران', '٣ أذكار', '١٠ أذكار', '١١ ذكرًا', '١٠٠ ذكرًا'],
  minute: ['٠ دقيقةً', 'دقيقة واحدة', 'دقيقتان', '٣ دقائق', '١٠ دقائق', '١١ دقيقةً', '١٠٠ دقيقةً'],
  question: ['٠ سؤالًا', 'سؤال واحد', 'سؤالان', '٣ أسئلة', '١٠ أسئلة', '١١ سؤالًا', '١٠٠ سؤالًا'],
  cycle: ['٠ دورًا', 'دور واحد', 'دوران', '٣ أدوار', '١٠ أدوار', '١١ دورًا', '١٠٠ دورًا'],
  banner: ['٠ بانرًا', 'بانر واحد', 'بانران', '٣ بانرات', '١٠ بانرات', '١١ بانرًا', '١٠٠ بانرًا'],
};

/**
 * The one and two forms in all three cases. Only these two buckets are
 * case-sensitive in Arabic: 3-10 is the genitive plural whatever precedes it and
 * 11+ the accusative singular, so those are pinned once in AR above.
 * Order is nominative, accusative, genitive; the dual has one oblique form for
 * both accusative and genitive.
 */
const AR_CASES = {
  day: {
    one: ['يوم واحد', 'يومًا واحدًا', 'يومٍ واحدٍ'],
    two: ['يومان', 'يومين'],
  },
  surah: {
    one: ['سورة واحدة', 'سورةً واحدةً', 'سورةٍ واحدةٍ'],
    two: ['سورتان', 'سورتين'],
  },
  hadith: {
    one: ['حديث واحد', 'حديثًا واحدًا', 'حديثٍ واحدٍ'],
    two: ['حديثان', 'حديثين'],
  },
  chapter: {
    one: ['باب واحد', 'بابًا واحدًا', 'بابٍ واحدٍ'],
    two: ['بابان', 'بابين'],
  },
  file: {
    one: ['ملف واحد', 'ملفًا واحدًا', 'ملفٍ واحدٍ'],
    two: ['ملفان', 'ملفين'],
  },
  result: {
    one: ['نتيجة واحدة', 'نتيجةً واحدةً', 'نتيجةٍ واحدةٍ'],
    two: ['نتيجتان', 'نتيجتين'],
  },
  place: {
    one: ['موضع واحد', 'موضعًا واحدًا', 'موضعٍ واحدٍ'],
    two: ['موضعان', 'موضعين'],
  },
  time: {
    one: ['مرة واحدة', 'مرةً واحدةً', 'مرةٍ واحدةٍ'],
    two: ['مرتان', 'مرتين'],
  },
  note: {
    one: ['ملاحظة واحدة', 'ملاحظةً واحدةً', 'ملاحظةٍ واحدةٍ'],
    two: ['ملاحظتان', 'ملاحظتين'],
  },
  word: {
    one: ['كلمة واحدة', 'كلمةً واحدةً', 'كلمةٍ واحدةٍ'],
    two: ['كلمتان', 'كلمتين'],
  },
  copy: {
    one: ['نسخة واحدة', 'نسخةً واحدةً', 'نسخةٍ واحدةٍ'],
    two: ['نسختان', 'نسختين'],
  },
  item: {
    one: ['عنصر واحد', 'عنصرًا واحدًا', 'عنصرٍ واحدٍ'],
    two: ['عنصران', 'عنصرين'],
  },
  ayah: {
    one: ['آية واحدة', 'آيةً واحدةً', 'آيةٍ واحدةٍ'],
    two: ['آيتان', 'آيتين'],
  },
  account: {
    one: ['حساب واحد', 'حسابًا واحدًا', 'حسابٍ واحدٍ'],
    two: ['حسابان', 'حسابين'],
  },
  section: {
    one: ['قسم واحد', 'قسمًا واحدًا', 'قسمٍ واحدٍ'],
    two: ['قسمان', 'قسمين'],
  },
  root: {
    one: ['جذر واحد', 'جذرًا واحدًا', 'جذرٍ واحدٍ'],
    two: ['جذران', 'جذرين'],
  },
  page: {
    one: ['صفحة واحدة', 'صفحةً واحدةً', 'صفحةٍ واحدةٍ'],
    two: ['صفحتان', 'صفحتين'],
  },
  dhikr: {
    one: ['ذكر واحد', 'ذكرًا واحدًا', 'ذكرٍ واحدٍ'],
    two: ['ذكران', 'ذكرين'],
  },
  minute: {
    one: ['دقيقة واحدة', 'دقيقةً واحدةً', 'دقيقةٍ واحدةٍ'],
    two: ['دقيقتان', 'دقيقتين'],
  },
  question: {
    one: ['سؤال واحد', 'سؤالًا واحدًا', 'سؤالٍ واحدٍ'],
    two: ['سؤالان', 'سؤالين'],
  },
  cycle: {
    one: ['دور واحد', 'دورًا واحدًا', 'دورٍ واحدٍ'],
    two: ['دوران', 'دورين'],
  },
  banner: {
    one: ['بانر واحد', 'بانرًا واحدًا', 'بانرٍ واحدٍ'],
    two: ['بانران', 'بانرين'],
  },
};

const EN = {
  day: ['0 days', '1 day', '2 days', '3 days', '10 days', '11 days', '100 days'],
  surah: ['0 surahs', '1 surah', '2 surahs', '3 surahs', '10 surahs', '11 surahs', '100 surahs'],
  ayah: ['0 ayahs', '1 ayah', '2 ayahs', '3 ayahs', '10 ayahs', '11 ayahs', '100 ayahs'],
  result: [
    'No results',
    '1 result',
    '2 results',
    '3 results',
    '10 results',
    '11 results',
    '100 results',
  ],
  file: ['No files', '1 file', '2 files', '3 files', '10 files', '11 files', '100 files'],
};

const COUNTS = [0, 1, 2, 3, 10, 11, 100];

describe('counted nouns: four Arabic cases, two English ones', () => {
  for (const [noun, expected] of Object.entries(AR)) {
    test(`${noun} in Arabic at 0/1/2/3/10/11/100`, () => {
      COUNTS.forEach((n, i) => {
        assert.equal(countedPhrase(noun, n, 'ar'), expected[i], `${noun} at ${n}`);
      });
    });
  }
  for (const [noun, expected] of Object.entries(EN)) {
    test(`${noun} in English at 0/1/2/3/10/11/100`, () => {
      COUNTS.forEach((n, i) => {
        assert.equal(countedPhrase(noun, n, 'en'), expected[i], `${noun} at ${n}`);
      });
    });
  }
});

describe('the buckets themselves', () => {
  test('Arabic splits 1, 2, 3-10 and 11+', () => {
    assert.deepEqual(
      [0, 1, 2, 3, 10, 11, 100].map((n) => pluralBucket(n, 'ar')),
      ['many', 'one', 'two', 'few', 'few', 'many', 'many']
    );
  });
  test('English splits 1 from the rest', () => {
    assert.deepEqual(
      [0, 1, 2, 11].map((n) => pluralBucket(n, 'en')),
      ['many', 'one', 'many', 'many']
    );
  });
  test('the one and two forms carry no digits', () => {
    assert.equal(countedPhrase('day', 1, 'ar'), 'يوم واحد');
    assert.equal(countedPhrase('day', 2, 'ar'), 'يومان');
  });
  test('a zero string wins where the noun has one', () => {
    assert.equal(countedPhrase('result', 0, 'ar'), 'لا نتائج');
    assert.equal(countedPhrase('note', 0, 'ar'), 'لا ملاحظات');
  });
  test('a non-number is passed through rather than guessed at', () => {
    assert.equal(countedPhrase('day', undefined, 'ar'), '');
    assert.equal(countedPhrase('day', 'x', 'ar'), 'x');
  });
});

describe('one and two in all three cases', () => {
  for (const [noun, forms] of Object.entries(AR_CASES)) {
    test(`${noun}: one and two across nominative, accusative and genitive`, () => {
      const [nom1, acc1, gen1] = forms.one;
      const [nom2, obl2] = forms.two;
      assert.equal(countedPhrase(noun, 1, 'ar', { grammaticalCase: 'nom' }), nom1);
      assert.equal(countedPhrase(noun, 1, 'ar', { grammaticalCase: 'acc' }), acc1);
      assert.equal(countedPhrase(noun, 1, 'ar', { grammaticalCase: 'gen' }), gen1);
      assert.equal(countedPhrase(noun, 2, 'ar', { grammaticalCase: 'nom' }), nom2);
      assert.equal(countedPhrase(noun, 2, 'ar', { grammaticalCase: 'acc' }), obl2);
      assert.equal(countedPhrase(noun, 2, 'ar', { grammaticalCase: 'gen' }), obl2);
    });
  }
  test('the default is nominative, so a caller that does not care still reads right', () => {
    assert.equal(countedPhrase('surah', 1, 'ar'), 'سورة واحدة');
    assert.equal(countedPhrase('surah', 2, 'ar'), 'سورتان');
  });
  test('3-10 and 11+ ignore the case, which is the point of the split', () => {
    for (const c of ['nom', 'acc', 'gen']) {
      assert.equal(countedPhrase('surah', 3, 'ar', { grammaticalCase: c }), '٣ سور');
      assert.equal(countedPhrase('surah', 11, 'ar', { grammaticalCase: c }), '١١ سورةً');
    }
  });
});
