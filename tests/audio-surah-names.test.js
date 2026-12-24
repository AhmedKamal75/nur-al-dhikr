/**
 * audio-surah-names.test.js - (C108) the audio page names its surahs.
 *
 * The audio page builds its rows from a static counter (`for (let n = 1; n <= 114;
 * n += 1)` in views/audioManager.js), so the list paints before any metadata
 * exists, and `surahName()` is the only thing that names a surah there. Nothing
 * on that route asked for quran-meta - `ensureQuranData` is called for
 * VIEWS.QURAN and VIEWS.KIDS, and the audio route's ensure block loaded
 * reciters, verse status and batch resume - so a cold deep link to #/audio
 * (bookmark, share link, PWA relaunch on the route) left the whole column
 * reading `#1`, `#2`, `#3` in Latin digits, in both languages, until the reader
 * happened to open the Quran view.
 *
 * Two halves, and the ensure is the cause:
 *   - the route now warms quran-meta, so the names arrive;
 *   - the fallback is a localized count (`Surah 1` / `سورة ١`), not `#N`, which
 *     is this app's REFERENCE form (#4757) and read as a dangling reference on
 *     a row that means "the first surah".
 *
 * The last test is the corpus pass: every view that renders without network
 * data is rendered in both languages and none may emit a `title` or an
 * `aria-label` that begins with `#`. That is the part that stops the next one.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { initialState } from '../js/core/state/initial.js';
import { renderAudio } from '../js/views/audioManager.js';

const ROOT = new URL('..', import.meta.url).pathname;
const attrStartsWithHash = /(?:title|aria-label)="#/;

function stateFor(lang) {
  const s = initialState();
  s.settings.language = lang;
  return s;
}

describe('(C108) the audio list names its surahs', () => {
  test('with no metadata the row label is a localized count, not a reference', () => {
    for (const lang of ['en', 'ar']) {
      const html = renderAudio(stateFor(lang));
      assert.doesNotMatch(
        html,
        attrStartsWithHash,
        `${lang}: no title/aria-label may begin with #`
      );
      assert.ok(!/title="#\d/.test(html), `${lang}: no #N label`);
      assert.ok(!/aria-label="#\d/.test(html), `${lang}: no #N aria-label`);
    }
  });

  test('the English fallback reads "Surah N"', () => {
    const html = renderAudio(stateFor('en'));
    assert.match(html, /Surah 1\b/, 'the first row is named as a surah, not a sign');
  });

  test('the Arabic fallback localizes both the word and the digits', () => {
    const html = renderAudio(stateFor('ar'));
    assert.match(
      html,
      /\u0633\u0648\u0631\u0629 \u0661/,
      'سورة ١ — localized count, Arabic digits'
    );
    assert.ok(!/Surah 1/.test(html), 'no Latin fallback in the Arabic UI');
  });

  test('a named surah still reads its name', () => {
    const s = stateFor('en');
    s.quran.meta = { surahs: [{ number: 1, nameEn: 'Al-Fatihah', nameAr: 'الفاتحة' }] };
    const html = renderAudio(s);
    assert.match(html, /Al-Fatihah/, 'metadata wins over the fallback');
    assert.ok(!/Surah 1\b/.test(html), 'the fallback does not leak beside a real name');
  });

  test('the audio route warms quran-meta (the cause, not the symptom)', () => {
    const sub = readFileSync(ROOT + 'js/app/stateSub.js', 'utf8');
    // Flattened, because the assertion is about the guard's content and not
    // about where the formatter broke its lines.
    const flat = sub.replace(/\s+/g, ' ');
    assert.match(
      flat,
      /state\.activeView === VIEWS\.AUDIO && !state\.quran\.meta && !state\.loadErrors\?\.\['quran-meta'\]/,
      'the audio route must request quran-meta, guarded by the failure flag as Home is since C42'
    );
    assert.match(
      flat,
      /\['quran-meta'\] \) \{ void ensureQuranMeta\(\); \}/,
      'and the request sits inside that guard, so a blocked fetch cannot loop'
    );
  });
});

describe('(C108) corpus pass: no rendered label begins with a reference sign', () => {
  test('every view that renders without data is clean in both languages', async () => {
    const dir = ROOT + 'js/views';
    const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
    const rendered = [];
    const skipped = [];
    for (const file of files) {
      let mod;
      try {
        mod = await import(dir + '/' + file);
      } catch {
        skipped.push(file);
        continue;
      }
      const names = Object.keys(mod).filter((k) => /^render[A-Z]/.test(k));
      for (const name of names) {
        for (const lang of ['en', 'ar']) {
          let html;
          try {
            html = mod[name](stateFor(lang));
          } catch {
            continue;
          }
          if (typeof html !== 'string' || !html) continue;
          rendered.push(`${file}:${name}:${lang}`);
          const bad = html.match(/(?:title|aria-label)="#[^"]*/);
          assert.equal(
            bad,
            null,
            `${file}:${name} (${lang}) emits ${bad && bad[0]} - a label must not open with a reference sign`
          );
        }
      }
    }
    // A pass that rendered nothing would be decoration: name the floor.
    assert.ok(
      rendered.length >= 20,
      `the corpus pass rendered ${rendered.length} view/language pairs (skipped ${skipped.join(', ')}); ` +
        'a corpus this small means the harness stopped rendering, not that the views got cleaner'
    );
  });
});
