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
