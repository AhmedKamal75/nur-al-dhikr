/**
 * The composed surah cartouche's exemption in the rendered-language allow-list
 * (tests/e2e/_language.js) rests on one fact: its text content is the chapter
 * number, and a reader never sees those digits because the span is hidden until
 * the surah-name face is confirmed - at which point the face composes them into
 * the name. If the span ever becomes visible without that confirmation, the
 * exemption would cover a Latin leak on an Arabic page instead of preventing
 * one. This test is what keeps that true.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { mushafPageArticle } from '../js/views/mushafPageArticle.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(ROOT, 'assets/css/quran.css'), 'utf8');

const rulesFor = (selector) => {
  const out = [];
  const re = new RegExp(
    `(^|\\n)([^{}\\n]*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^{}]*)\\{([^}]*)\\}`,
    'g'
  );
  let m;
  while ((m = re.exec(css))) out.push({ selector: m[2].trim(), body: m[3] });
  return out;
};

test('the cartouche span is hidden unless the face is confirmed', () => {
  const rules = rulesFor('.mushaf-sura-cartouche');
  assert.ok(rules.length > 0, 'the cartouche has a rule');

  const bare = rules.filter((r) => r.selector === '.mushaf-sura-cartouche');
  assert.ok(bare.length > 0, 'there is a rule on the class itself');
  assert.match(
    bare.map((r) => r.body).join(';'),
    /display:\s*none/,
    'the span is display:none by default - a reader must never see the chapter digits'
  );

  const shown = rules.filter((r) => r.selector.includes("[data-cartouche='1']"));
  assert.ok(shown.length > 0, 'it is revealed by the confirmed-face attribute');
  assert.match(shown.map((r) => r.body).join(';'), /display:\s*inline/);
});

test('nothing else in the stylesheet makes the cartouche visible', () => {
  const visible = rulesFor('.mushaf-sura-cartouche').filter(
    (r) => !/display:\s*none/.test(r.body) && !r.selector.includes("[data-cartouche='1']")
  );
  assert.deepEqual(
    visible.map((r) => r.selector),
    [],
    'only the confirmed-face attribute may make the cartouche visible'
  );
});

test('the strip carries the name itself, in the page face, and no cartouche', () => {
  // (next release, Ahmed's own list) THE CELL WAS REBUILT AND THE CARTOUCHE RETIRED
  // FROM IT. The cartouche composed the name from the chapter number in a
  // hairline face, and it could only ever show one of the two things he asked
  // for. The cell now renders the name, the ayah count and the surah's number as
  // three spans, and the name is set in the page's own face rather than
  // inheriting the app's UI stack - measured as -apple-system, which drew the
  // name in the device's Arabic above a page of KFGQPC.
  // (2026-12-31, Main) ASSERT THE OUTPUT, NOT THE FILE. This grepped mushafReader.js for the strip's
  // spans, so it broke when the page article moved to its own module without a byte of behaviour
  // changing - the sixth test today to pin where the code lives rather than what a reader gets. The
  // article is rendered here instead, and the spans are read off what it returns.
  const strip = mushafPageArticle({
    pageNum: 3,
    doc: { chapters: [{ number: 2, titleAr: 'fixture', verseCount: 7 }] },
    dir: null,
    fsAnim: null,
    prefs: { pageFlipAnimation: false },
    pageStyleVars: '',
    fontAttr: '',
    juzLabel: '2',
    rowsHTML: '<div class="mushaf-lines"></div>',
    gridFailed: false,
    lang: 'ar',
  });
  assert.match(strip, /class="mushaf-sura-name"/, 'the name is its own span');
  assert.match(strip, /class="mushaf-sura-count"/, 'the ayah count is its own span');
  assert.match(strip, /class="mushaf-sura-number"/, 'the surah number is its own span');
  assert.ok(
    !/mushaf-sura-cartouche/.test(strip),
    'the page no longer renders the cartouche: it drew one of the two things he asked for'
  );
  // THE FACE IS ON THE BAND, NOT ON ONE CELL. Main's NO on 31474685: the family
  // was fixed on the name alone, so the count, the number, the juz and the page
  // still computed -apple-system - a band in two faces. The band now carries it
  // and every cell inherits.
  const band = rulesFor('.mushaf-page .mushaf-page__strip')
    .map((r) => r.body)
    .join(';');
  assert.match(
    band,
    /font-family:\s*var\(--mushaf-font-family/,
    'the band is set in the page face, so all five cells inherit it'
  );
  const name = rulesFor('.mushaf-sura-name')
    .map((r) => r.body)
    .join(';');
  assert.ok(
    !/font-family/.test(name),
    'the name no longer sets its own family: it inherits the band, which is what keeps the five cells one face'
  );
  // THE COUNT CARRIES ITS WORD. A bare number in the band names nothing: page 1
  // read «الجزء ١ | ١ | الفاتحة (٧) ١».
  // read off the rendered cell rather than the source: the property is that the number is
  // accompanied by a word, and the word itself is the page's copy, not this test's to restate.
  const countCell = (strip.match(/class="mushaf-sura-count">([^<]*)</) || [])[1] || '';
  assert.ok(
    /\d|[٠-٩]/.test(countCell) && /[^\d٠-٩\s]/.test(countCell),
    `the ayah count is written with its word, not as a bare number: ${JSON.stringify(countCell)}`
  );
  // The stylesheet still hides the cartouche, because the class and its rule
  // remain until the face load that feeds them is removed with them.
  const bare = rulesFor('.mushaf-sura-cartouche').filter(
    (r) => r.selector === '.mushaf-sura-cartouche'
  );
  assert.ok(bare.length > 0, 'the retired cartouche is still display:none');
});
