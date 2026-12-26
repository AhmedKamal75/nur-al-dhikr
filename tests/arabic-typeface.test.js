/**
 * tests/arabic-typeface.test.js — the Arabic reading-text typeface choice
 * (v5.17.16).
 *
 * The Mushaf has always had a typeface choice. The adhkar, the duas and the
 * reader did not: Arabic reading text outside the Mushaf was locked to one
 * Amiri-first stack, so a reader who prefers a Medina-print Naskh or a
 * modern face had no way to choose. Three properties make this safe to ship:
 *
 *  1. **Zero new bytes.** Every family is already bundled (Amiri, Amiri Quran,
 *     Scheherazade New — all OFL, all already in APP_SHELL) or is the device's
 *     own font. A new typeface would cost install size on a 3G phone for a
 *     preference.
 *  2. **The Mushaf is untouched.** It always sets --mushaf-font-family and
 *     quran.css prefers it, so a page of the Qur'an can never inherit this
 *     choice. A reader who changes this must still see the mushaf they chose.
 *  3. **The default changes nothing.** 'amiri' reproduces the previously
 *     hard-coded stack byte for byte, so an upgrade is visually a no-op.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  ARABIC_TEXT_FONTS,
  MUSHAF_FONTS,
  readerQuranFontFamily,
  DEFAULT_ARABIC_TEXT_FONT,
  DEFAULT_SETTINGS,
} from '../js/core/config.js';
import { sanitizeSettings } from '../js/core/config/sanitize.js';
import { renderSettings } from '../js/views/settings.js';
import { initialState } from '../js/core/state/initial.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const ROOT = join(import.meta.dirname, '..');
const vars = readFileSync(join(ROOT, 'assets/css/variables.css'), 'utf8');
const quranCss = readFileSync(join(ROOT, 'assets/css/quran.css'), 'utf8');

describe('the typeface list is honest and complete', () => {
  test('four real choices, each named in both languages', () => {
    assert.equal(ARABIC_TEXT_FONTS.length, 4);
    for (const f of ARABIC_TEXT_FONTS) {
      assert.ok(f.id, 'has an id');
      assert.ok(f.name?.en && f.name?.ar, `${f.id} is named in both languages`);
      assert.ok(f.sub?.en && f.sub?.ar, `${f.id} has a bilingual description`);
      assert.ok(f.family && f.family.length > 8, `${f.id} has a family stack`);
    }
  });

  test('every bundled family is actually declared as an @font-face', () => {
    // A choice that names a font we do not ship is a lie: it silently falls
    // back and the reader sees no change with no explanation.
    const bundled = ['Amiri', 'Amiri Quran', 'Scheherazade New'];
    const declared = [...vars.matchAll(/font-family:\s*'([^']+)'/g)].map((m) => m[1]);
    for (const family of bundled) {
      assert.ok(declared.includes(family), `${family} has an @font-face`);
    }
  });

  test('the default is the default, and it is a member of the list', () => {
    assert.equal(DEFAULT_ARABIC_TEXT_FONT, 'amiri');
    assert.equal(DEFAULT_SETTINGS.arabicFont, 'amiri');
    assert.ok(ARABIC_TEXT_FONTS.some((f) => f.id === DEFAULT_SETTINGS.arabicFont));
  });

  test('the default reproduces the previously hard-coded stack, so upgrades are invisible', () => {
    const fallback = vars
      .match(/--font-arabic:\s*([^;]+);/)[1]
      .replace(/\s+/g, ' ')
      .trim();
    const chosen = ARABIC_TEXT_FONTS.find((f) => f.id === 'amiri')
      .family.replace(/\s+/g, ' ')
      .trim();
    assert.equal(chosen, fallback, 'the default and the base token are the same stack');
  });
});

describe('the preference is an enum, never a raw font string', () => {
  test('valid ids survive; everything else degrades to the default', () => {
    for (const f of ARABIC_TEXT_FONTS) {
      assert.equal(sanitizeSettings({ arabicFont: f.id }).arabicFont, f.id);
    }
    for (const hostile of ['__proto__', 'Cairo; } body { display: none', 'serif', '', null, 42]) {
      assert.equal(
        sanitizeSettings({ arabicFont: hostile }).arabicFont,
        'amiri',
        `${String(hostile)} must not survive`
      );
    }
  });
});

describe('CSS: one override, applied by attribute, mushaf untouched', () => {
  test('every id has a matching attribute block', () => {
    for (const f of ARABIC_TEXT_FONTS) {
      assert.ok(vars.includes(`[data-arabic-font='${f.id}']`), `${f.id} has a CSS block`);
    }
  });

  test('the reading surfaces read the reading token, with the base as fallback', () => {
    const consumers = readFileSync(join(ROOT, 'assets/css/cards.css'), 'utf8');
    assert.ok(consumers.includes('var(--font-arabic-reading, var(--font-arabic))'));
    // Nothing may read the reading token WITHOUT a fallback: a browser that
    // never saw the attribute would otherwise render Arabic in no font at all.
    const bare = vars.split('font-family:').filter((d) => d.includes('var(--font-arabic-reading)'));
    assert.equal(bare.length, 0, 'no consumer reads the reading token bare');
  });

  test('the Mushaf keeps its own font and never inherits this choice', () => {
    // Plain string checks, not regex literals: this file is generated and a
    // stray escape here fails to parse the whole suite.
    assert.ok(
      quranCss.includes('var(--mushaf-font-family, var(--font-arabic))'),
      'mushaf prefers its own family'
    );
    assert.ok(
      !vars.includes('[data-mushaf-font][data-arabic-font]'),
      'no rule couples the two choices'
    );
  });
});

describe('the control is reachable and bilingual', () => {
  const html = (lang = 'en', arabicFont = 'amiri') => {
    const b = initialState();
    return renderSettings({
      ...b,
      settings: { ...b.settings, language: lang, arabicFont },
    });
  };

  test('four options render, the chosen one is announced as selected', () => {
    const out = html('en', 'scheherazade');
    assert.equal((out.match(/data-key="arabicFont"/g) || []).length, 4);
    assert.ok(
      out.includes(
        'data-key="arabicFont" data-value="scheherazade" role="radio" aria-checked="true"'
      ),
      'the selected typeface is the checked one'
    );
  });

  test('it is a radiogroup with a label, not a bare pile of buttons', () => {
    const out = html();
    assert.ok(out.includes('role="radiogroup"'));
    // Two controls live in this panel — the Arabic SIZE slider and the new
    // typeface picker — so their label ids must not collide, and the group
    // must point at its own.
    assert.ok(out.includes('id="arabic-font-scale-label"'), 'the size slider keeps its label');
    assert.ok(out.includes('id="arabic-typeface-label"'), 'the typeface picker has its own');
    assert.notEqual(
      out.indexOf('id="arabic-typeface-label"'),
      out.indexOf('id="arabic-font-scale-label"'),
      'distinct ids'
    );
    assert.ok(out.includes('aria-labelledby="arabic-typeface-label"'));
  });

  test('the label exists in both languages', () => {
    assert.ok(en['settings.arabicTypeface'], 'EN label');
    assert.ok(ar['settings.arabicTypeface'], 'AR label');
    assert.notEqual(en['settings.arabicTypeface'], ar['settings.arabicTypeface']);
  });

  test('the family stack is escaped into the preview, never interpolated raw', () => {
    const out = html();
    // The stack comes from our own frozen config, but it lands in a style
    // attribute, so it must still be escaped at the sink.
    assert.ok(
      !/style="font-family:[^"]*["']/.test(out.split('data-key="arabicFont"')[0] + ''),
      'no unescaped quote in the stack'
    );
  });
});

/* (v5.17.347) The line that explains the split. The reader draws Amiri Quran
 * on the page and Amiri in the reading view, and until this line existed the
 * only place that reasoning lived was a commit message. Two surfaces drawing
 * two faces looks like a bug; it is a choice, and a choice a reader is not told
 * about is a lie by omission. Main owns the words; this test keeps them the
 * words Main ruled rather than a paraphrase that drifted in a later edit. */
describe('the line that explains the page/reader split (v5.17.347)', () => {
  const NOTE_EN =
    'Amiri Quran is used on the mushaf page. The reading view uses Amiri, which covers every mark in the text.';
  const NOTE_AR = 'صفحة المصحف بخط أميري قرآن، ونصُّ القراءة بخط أميري لأنه يغطي كل العلامات.';

  const page = (lang) => {
    const b = initialState();
    return renderSettings({ ...b, settings: { ...b.settings, language: lang } });
  };

  test('both dictionaries carry the ruled sentence, verbatim', () => {
    assert.equal(en['settings.quranTypefaceNote'], NOTE_EN);
    assert.equal(ar['settings.quranTypefaceNote'], NOTE_AR);
  });

  test('it renders inside the Qur an reader group, between the hint and the picker', () => {
    for (const [lang, sentence] of [
      ['en', NOTE_EN],
      ['ar', NOTE_AR],
    ]) {
      const out = page(lang);
      const at = out.indexOf(sentence);
      assert.ok(at > 0, `${lang}: the line is rendered`);
      assert.ok(
        at > out.indexOf('id="quran-typeface-label"'),
        `${lang}: it comes after the group's label`
      );
      assert.ok(
        at < out.indexOf('data-key="quranFont"'),
        `${lang}: it comes before the picker it explains`
      );
      assert.ok(
        at > out.indexOf('data-key="arabicFont"'),
        `${lang}: it sits in the Qur an group, not the general Arabic one`
      );
    }
  });

  test('the reader gets the choice, not the codepoint', () => {
    // Amiri Quran's character map has no U+065E and the corpus uses it 1,807
    // times. That belongs in the code beside the mapping, where the next person
    // to touch it will read it - not in a settings line a reader skims.
    for (const sentence of [NOTE_EN, NOTE_AR]) {
      assert.ok(!/065E|U\+/i.test(sentence), 'no codepoint in the reader-facing line');
    }
  });
});

/* (v5.17.347) The heading that starts the Qur'an list needs a rule above it.
 * The last card of the general Arabic list (the device face) sat flush against
 * this heading with the same border, radius and card styling as the cards
 * below it, so on a phone it read as the first item of the Qur'an list - the
 * confusion the data change had just removed, reintroduced by arrangement.
 * Main caught it by looking at the rendered screen; no unit test would have. */
describe('the Qur an list is visibly a list of its own (v5.17.347)', () => {
  test('the heading carries the section modifier and the stylesheet defines it', () => {
    const out = (() => {
      const b = initialState();
      return renderSettings({ ...b, settings: { ...b.settings, language: 'en' } });
    })();
    assert.ok(
      /class="field-label field-label--section" id="quran-typeface-label"/.test(out),
      'the heading carries the section modifier'
    );
    const components = readFileSync(join(ROOT, 'assets/css/components.css'), 'utf8');
    const rule = components.match(/\.view--settings \.field-label--section\s*\{([^}]*)\}/);
    assert.ok(rule, 'the modifier is styled');
    assert.ok(/border-block-start:\s*1px solid/.test(rule[1]), 'a rule, not just margin');
    assert.ok(/margin-block-start:\s*var\(--space-6\)/.test(rule[1]), 'and the air the rule needs');
  });
});

/* (v5.17.347) The mapping from the mushaf page's face to the reader's face.
 * A rendered probe proves the surface draws what this returns; this proves what
 * it returns, for every id the app can store, including ids that are no longer
 * offered. It is four lines of table and it catches the next person who adds an
 * id to MUSHAF_FONTS and forgets the reader, which is exactly how the two
 * surfaces came to disagree in the first place. */
describe('readerQuranFontFamily maps every stored id', () => {
  const cases = [
    ['scheherazade', "'Scheherazade New'"],
    ['amiri', "'Amiri'"],
    ['amiriQuran', "'Amiri'"], // the page draws it; the reader may not (no U+065E)
    ['system', "'Amiri'"], // no longer offered, still in old saved settings
    [undefined, "'Amiri'"],
    [null, "'Amiri'"],
    ['', "'Amiri'"],
  ];

  test('every offered id, every legacy id, and every absent value', () => {
    for (const [id, family] of cases) {
      assert.equal(readerQuranFontFamily(id), family, `${String(id)} -> ${family}`);
    }
  });

  test('no offered face maps to itself when it cannot carry the marks', () => {
    // Amiri Quran has no U+065E. A mapping that returned it would put the
    // reader's text in a face the coverage gate refuses.
    for (const f of MUSHAF_FONTS) {
      assert.notEqual(
        readerQuranFontFamily(f.id),
        "'Amiri Quran'",
        `${f.id} must not map the reader to Amiri Quran`
      );
    }
  });
});
