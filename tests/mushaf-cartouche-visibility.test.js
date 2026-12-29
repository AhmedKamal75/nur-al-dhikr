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

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(ROOT, 'assets/css/quran.css'), 'utf8');
const reader = readFileSync(join(ROOT, 'js/views/mushafReader.js'), 'utf8');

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

test('the cell carries the plain name beside the cartouche', () => {
  // The fallback: when the face is not confirmed the cell shows the name in the
  // body face, so the reader gets a name rather than a number.
  assert.match(reader, /mushaf-sura-plain/);
  const plainHidden = rulesFor('.mushaf-sura-plain').filter((r) =>
    r.selector.includes("[data-cartouche='1']")
  );
  assert.ok(plainHidden.length > 0, 'the plain name is hidden only once the cartouche is shown');
  assert.match(plainHidden.map((r) => r.body).join(';'), /display:\s*none/);
});
