/**
 * tests/digits-call-shape.test.js — (v5.17.301) every `digits(` call is
 * well-formed.
 *
 * A mechanical pass over call sites (wrapping `n:` in the helper) stopped at
 * the first comma it found and turned `Math.min(5, hits.length)` into
 * `digits(Math.min(5, lang), hits.length)`. That is valid JavaScript that
 * renders NaN, and only one surface's test happened to reach it. This test is
 * the guard that pass did not have: each call's first argument ends at the
 * comma that precedes `lang`, and the parentheses balance.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../js/', import.meta.url).pathname;

/** Code without its comments. A doc comment naming a helper is not a call, and
 *  a guard that fails on prose teaches people to delete the explanation rather
 *  than fix the guard. Block comments go first, then line comments, so a URL in
 *  a string is the only thing this can still get wrong. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (name.endsWith('.js') && !full.includes('/i18n/')) out.push(full);
  }
  return out;
}

test('every digits( call passes one expression and the language', () => {
  const bad = [];
  for (const file of walk(ROOT)) {
    const src = stripComments(readFileSync(file, 'utf8'));
    for (let i = src.indexOf('digits('); i !== -1; i = src.indexOf('digits(', i + 1)) {
      let j = i + 'digits('.length;
      let depth = 1;
      while (j < src.length && depth > 0) {
        if (src[j] === '(') depth += 1;
        else if (src[j] === ')') depth -= 1;
        j += 1;
      }
      if (depth !== 0) {
        bad.push(`${file}: unbalanced parentheses at offset ${i}`);
        continue;
      }
      const body = src.slice(i + 'digits('.length, j - 1);
      // the last argument is a language, by any of the names the code uses
      if (!/,\s*\w*[Ll]ang(uage)?$/.test(body.replace(/\s+/g, ' ').trimEnd())) {
        bad.push(`${file}: digits(${body.slice(0, 60)}) — the language must be the last argument`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('no machine value is rendered through the digits helper', () => {
  // (v5.17.302) aria-valuenow is parsed as a number by the accessibility API,
  // so «١» gives a screen reader an unparseable value. The same holds for any
  // HTML attribute a machine reads. A data-* attribute that carries a label is
  // human text and is not covered here.
  const bad = [];
  const machine = /(aria-valuenow|aria-valuemin|aria-valuemax|value)="[^"]{0,80}digits\(/g;
  for (const file of walk(ROOT)) {
    const src = stripComments(readFileSync(file, 'utf8'));
    for (const m of src.matchAll(machine)) {
      bad.push(`${file}: ${m[1]} renders digits() at offset ${m.index}`);
    }
  }
  assert.deepEqual(bad, []);
});
