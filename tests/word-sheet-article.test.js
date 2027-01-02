import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { isolatedTranslit } from '../js/domain/wordStudy.js';

/**
 * The bundled romanization is connected speech: the article is written out at
 * the start of an ayah and reduced to its consonant everywhere else, because
 * that is how it sounds joined to the word before it. That is right for a
 * running line and wrong for the one surface that shows a word standing alone.
 *
 * The four cases below are the whole contract, and the last two are the ones a
 * later tidy-up breaks first.
 */
describe('a word shown alone carries its article', () => {
  test('an ayah-initial word keeps the "al-" it already has, and does not get a second', () => {
    assert.equal(
      isolatedTranslit({ text: 'الْحَمْدُ', translit: 'al-ḥamdu', definite: true }),
      'al-ḥamdu'
    );
  });

  test('a definite word mid-ayah gains it', () => {
    assert.equal(
      isolatedTranslit({ text: 'الْعَالَمِينَ', translit: 'l-ʿālamīna', definite: true }),
      'al-ʿālamīna'
    );
  });

  test('a sun-letter word takes the plain "al-" and is not assimilated', () => {
    // The dataset writes "al-raḥmāni" and never "ar-raḥmān". Assimilating here
    // alone would give the app two spellings of one word.
    assert.equal(
      isolatedTranslit({ text: 'الرَّحْمَنِ', translit: 'l-raḥmāni', definite: true }),
      'al-raḥmāni'
    );
  });

  test('a fused preposition and article is untouched', () => {
    assert.equal(
      isolatedTranslit({ text: 'لِلَّهِ', translit: 'lillahi', definite: true }),
      'lillahi'
    );
    assert.equal(
      isolatedTranslit({ text: 'الَّذِينَ', translit: 'alladhīna', definite: true }),
      'alladhīna'
    );
  });

  test('a form VIII verb is not given an article it never had', () => {
    // الْتَقَى / الْتَقَتَا / الْتَقَيْتُمْ: prothetic alif, RADICAL lam, so the
    // romanization starts with "l-" and a prefix rule would manufacture an
    // article. It is iltaqā, not al-taqā. The corpus flags them definite:false.
    assert.equal(
      isolatedTranslit({ text: 'الْتَقَى', translit: 'l-taqā', definite: false }),
      'l-taqā'
    );
    assert.equal(
      isolatedTranslit({ text: 'الْتَقَيْتُمْ', translit: 'l-taqaytum', definite: false }),
      'l-taqaytum'
    );
    // ...and the one that IS definite still gets it.
    assert.equal(
      isolatedTranslit({ text: 'الْمَوْتِ', translit: 'l-mawti', definite: true }),
      'al-mawti'
    );
  });

  test('an indefinite word gains nothing', () => {
    assert.equal(isolatedTranslit({ text: 'رَبِّ', translit: 'rabbi', definite: false }), 'rabbi');
    assert.equal(isolatedTranslit({ text: '', translit: '' }), '');
  });
});
