/**
 * tests/share-uses-corpus-text.test.js — a shared verse is the corpus's verse.
 *
 * shareAyahCard() used to build its payload as `shownText || ayah.text`: any
 * caller passing what the surface was showing could put reformatted or altered
 * Arabic into a share, a clipboard write or an export, and every test stayed
 * green because the corpus was only the fallback. The mushaf page renders the
 * same words it always has, so nothing caught it.
 *
 * The rule now: the payload's Arabic is ayah.text, whatever the caller passes.
 * These tests hold the source of that line rather than a rendered card, because
 * the card is a canvas and the fault was a fallback order, not a pixel.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync('js/app/handlers/items.js', 'utf8');

test('the shared Arabic is the corpus text, not what the screen shows', () => {
  const call = /buildAyahCardPayload\(\{[\s\S]*?\}\)/.exec(source);
  assert.ok(call, 'the payload call is present');
  const body = call[0];
  assert.match(body, /arabic:\s*ayah\.text\s*,/, 'the payload must read arabic: ayah.text');
  assert.doesNotMatch(
    body,
    /arabic:\s*shownText\s*\|\|/,
    'shownText must never be preferred over the corpus text'
  );
});

test('no caller can reintroduce the fallback by passing a differing string', () => {
  // Every CALL is enumerated (the definition is not a call). A new call site
  // that passes a third argument has to come here and say why it exists; the
  // payload ignores the argument either way, and this is what notices a caller
  // that believes otherwise.
  const defLine = /function\s+$/;
  const calls = [...source.matchAll(/shareAyahCard\(([^)]*)\)/g)]
    .map((m) => ({ args: m[1].trim(), line: source.slice(0, m.index).split('\n').pop() }))
    .filter((c) => !defLine.test(c.line));
  assert.ok(calls.length >= 1, 'shareAyahCard is called somewhere');
  for (const { args } of calls) {
    const parts = args.split(',').map((x) => x.trim());
    if (parts.length >= 3) {
      assert.match(
        parts[2],
        /^(null|undefined)$|^ds\.text(\s*\|\|\s*null)?$/,
        `unexpected third argument ${parts[2]}: shownText is not trusted, and a new source needs a reason here`
      );
    }
  }
});
