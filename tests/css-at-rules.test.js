/**
 * tests/css-at-rules.test.js - (2026-12-28) an at-rule that must be top level
 * is never written inside a selector.
 *
 * The fault this pins: the Hafs @font-face was inserted between
 * `.mushaf-page--pending` and `.mushaf-page__text`, so the parser read
 * `.mushaf-page--pending /* comment *\/ @font-face { ... }` as one nonsense rule
 * and then `.mushaf-page__text { opacity: 0.55 }` as a rule of its own. The
 * face was never registered (the page drew in the previous face) and every
 * mushaf page was drawn at 55% opacity - the skeleton's dimming on the real
 * text. Nothing in the suite asked either question, because every CSS test
 * measured a declared value rather than what the browser made of the file.
 *
 * This is the cheap half of the answer: a static read that says the file's
 * at-rules are where the parser expects them. The expensive half - what the
 * browser actually registered and what opacity the text carries - lives in
 * tests/e2e/mushaf-face-registered.spec.js, because only a browser knows.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { MUSHAF_FONTS } from '../js/core/config/views.js';
import { DEAD_PER_FACE as DEAD_PER_FACE_LIST } from './helpers/dead-per-face.mjs';

const CSS_DIR = new URL('../assets/css/', import.meta.url);
const files = readdirSync(CSS_DIR).filter((f) => f.endsWith('.css'));

/** At-rules CSS forbids inside a style rule: they are not nested rules. */
const TOP_LEVEL_ONLY = [
  '@font-face',
  '@keyframes',
  '@-webkit-keyframes',
  '@property',
  '@page',
  '@counter-style',
  '@font-feature-values',
];

/** Strip comments and strings so neither can fake a brace or an at-keyword. */
function bare(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const two = src.slice(i, i + 2);
    if (two === '/*') {
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? src.length : end + 2;
      out += ' ';
      continue;
    }
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) j += src[j] === '\\' ? 2 : 1;
      i = j + 1;
      out += '""';
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/** The text between the last `{` or `}` before `at`, and `at` itself. */
function preludeBefore(src, at) {
  let last = -1;
  for (let i = at - 1; i >= 0; i -= 1) {
    if (src[i] === '{' || src[i] === '}') {
      last = i;
      break;
    }
  }
  return src.slice(last + 1, at).trim();
}

/**
 * (2026-12-28) A PER-FACE SELECTOR THAT CANNOT MATCH IS THE SAME FAULT AS AN
 * AT-RULE THE PARSER DISCARDED: the rule survives the parse and the page never
 * reaches it. `data-mushaf-font` is written on the <article class="mushaf-page">
 * (js/views/mushafReader.js), so a rule that qualifies `.mushaf-page-wrap` with
 * it has never applied to anything, and a rule naming an id the font list does
 * not carry cannot apply either.
 *
 * Four are dead today. They are listed here rather than fixed or deleted because
 * each one changes the rhythm of a face the 604-page walk cannot measure, and
 * that is a typography decision for the release named against it, not a tidy-up.
 */
const DEAD_PER_FACE = DEAD_PER_FACE_LIST;

/** Comments out, strings kept: the attribute's value IS a quoted string. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, ' ');
}

/** Every `[data-mushaf-font='x']` selector in the stylesheets, with its element. */
function perFaceSelectors() {
  const out = [];
  for (const file of files) {
    const src = readFileSync(new URL(file, CSS_DIR), 'utf8');
    const bare_ = stripComments(src);
    const re = /([.\w-]+)?\[data-mushaf-font\s*=\s*['"]([^'"]+)['"]\]/g;
    let m = re.exec(bare_);
    while (m) {
      // the whole selector list this attribute sits in, to the braces
      const close = bare_.indexOf('{', m.index);
      const open = bare_.lastIndexOf('}', m.index);
      const list = bare_.slice(open + 1, close === -1 ? m.index : close).trim();
      const rule = list
        .split(',')
        .map((r) => r.trim())
        .find((r) => r.includes('data-mushaf-font'));
      out.push({
        file,
        element: (m[1] || '').replace(/^\./, '') || null,
        font: m[2],
        rule: rule || list,
      });
      m = re.exec(bare_);
    }
  }
  return out;
}

const FONT_IDS = new Set(MUSHAF_FONTS.map((f) => f.id));

describe('every at-rule that must be top level is top level', () => {
  for (const file of files) {
    test(`${file}: no top-level-only at-rule sits inside a selector`, () => {
      const src = bare(readFileSync(new URL(file, CSS_DIR), 'utf8'));
      const found = [];
      for (const name of TOP_LEVEL_ONLY) {
        let at = src.indexOf(name);
        while (at !== -1) {
          const prelude = preludeBefore(src, at);
          if (prelude !== '') found.push({ at: name, prelude: prelude.slice(-80) });
          at = src.indexOf(name, at + name.length);
        }
      }
      assert.deepEqual(
        found,
        [],
        `${file}: an at-rule is written inside a selector, so the parser reads it as part of the ` +
          `selector and the rule it was meant to be disappears: ${JSON.stringify(found)}`
      );
    });

    test(`${file}: the braces balance`, () => {
      const src = bare(readFileSync(new URL(file, CSS_DIR), 'utf8'));
      let depth = 0;
      for (const ch of src) {
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
        assert.ok(depth >= 0, `${file}: a closing brace with nothing open`);
      }
      assert.equal(depth, 0, `${file}: ${depth} block(s) left open`);
    });
  }
});

describe('every per-face selector reaches the page it names', () => {
  const found = perFaceSelectors();

  test('the attribute is qualified on the element that carries it', () => {
    const dead = found
      .filter((f) => f.element !== 'mushaf-page')
      .map((f) => f.rule)
      .filter((rule) => !DEAD_PER_FACE.some((d) => rule.includes(d.selector)));
    assert.deepEqual(
      dead,
      [],
      'these selectors qualify [data-mushaf-font] on an element that never carries it, so they ' +
        `cannot match anything: ${JSON.stringify(dead)}`
    );
  });

  test('every per-face selector names a face the app still offers', () => {
    const unknown = found
      .filter((f) => !FONT_IDS.has(f.font))
      .map((f) => f.rule)
      .filter((rule) => !DEAD_PER_FACE.some((d) => rule.includes(d.selector)));
    assert.deepEqual(
      unknown,
      [],
      `these selectors name a font id the font list does not carry: ${JSON.stringify(unknown)}`
    );
  });

  test('the dead ones are recorded here, with the release that decides them', () => {
    for (const dead of DEAD_PER_FACE) {
      assert.ok(dead.why.length > 30, `${dead.selector} needs a real reason`);
      assert.match(dead.decidedIn, /^\d+\.\d+\.\d+$/, `${dead.selector} must name its release`);
    }
  });

  test('no recorded dead selector has quietly come back to life', () => {
    // The list cannot rot in either direction: an entry whose rule is gone must
    // be deleted from this list, and an entry whose rule was fixed must be too.
    for (const dead of DEAD_PER_FACE) {
      const live = found.filter((f) => f.rule === dead.selector && f.element === 'mushaf-page');
      assert.deepEqual(
        live,
        [],
        `${dead.selector} now reaches the page - remove it from DEAD_PER_FACE and re-measure it`
      );
      const stillThere = found.some((f) => f.rule.includes(dead.selector));
      assert.ok(
        stillThere,
        `${dead.selector} is recorded as dead but is no longer in the stylesheets - delete the entry`
      );
    }
  });
});
