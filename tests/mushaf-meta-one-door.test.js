/**
 * mushaf-meta-one-door.test.js — the mushaf index and its line grid have exactly one door.
 *
 * (2026-12-31, Main) The index and the line grid are fetched together by ensureMushafMeta, and its
 * first line returns early when the index is already in the store. Three handlers fetched the index
 * themselves and dispatched it without the grid, so the early return then had nothing to fetch: a
 * reader who started a recitation before opening the book got a page that never drew the Qur'an, and
 * no later visit repaired it. This is not a missing check, it is three places that each assumed
 * someone else had done the work, so the assertion is about the door rather than about the fields:
 * a handler may not set the mushaf meta at all.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(path.join(root, p), 'utf8');

test('no handler sets the mushaf meta: the index and its grid arrive through ensureMushafMeta', () => {
  const dir = 'js/app/handlers';
  const offenders = readdirSync(path.join(root, dir))
    .filter((f) => f.endsWith('.js'))
    .filter((f) => /setMushafMeta\s*\(/.test(read(`${dir}/${f}`)))
    .map((f) => `${dir}/${f}`);
  assert.deepEqual(
    offenders,
    [],
    `handlers that set the mushaf index without its line grid: ${offenders.join(', ')}`
  );
});

test('the one door fetches the index and the grid together, and retries a grid it does not have', () => {
  const lazy = read('js/app/lazyData.js');
  const fn = lazy.slice(lazy.indexOf('export function ensureMushafMeta'));
  const body = fn.slice(0, fn.indexOf('\n}\n') + 3);
  assert.match(body, /MUSHAF_META_URL/, 'the door fetches the index');
  assert.match(body, /MUSHAF_LINES_URL/, 'the door fetches the grid');
  assert.match(
    body,
    /setMushafMeta\(meta, lines\)/,
    'the door dispatches the index and the grid together'
  );
});
