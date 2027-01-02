/**
 * offline-limit-hint.test.js — (2027-01-02)
 *
 * The Offline card said "Oldest downloads are removed first when full" directly
 * under a control that reads "No limit", and 5.17.433 removed the cap that did
 * the deleting. On the default setting the sentence described a behaviour the
 * app had stopped having.
 *
 * Two states now, and the second clause - your adhan recordings are never
 * removed - is identical in both because it is true in both.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

test('both states exist in both languages', () => {
  for (const key of ['offline.cacheLimitHintNone', 'offline.cacheLimitHintSet']) {
    assert.ok(en[key], `EN ${key}`);
    assert.ok(ar[key], `AR ${key}`);
  }
});

test('the no-limit state does not promise a deletion the app no longer does', () => {
  assert.doesNotMatch(
    en['offline.cacheLimitHintNone'],
    /oldest downloads are removed/i,
    'with no limit nothing is deleted, so the sentence must not say otherwise'
  );
  assert.doesNotMatch(
    ar['offline.cacheLimitHintNone'],
    /تُحذف التحميلات الأقدم/,
    'AR says the same'
  );
});

test('the adhan clause is identical in both states', () => {
  assert.ok(
    en['offline.cacheLimitHintNone'].includes('Your own adhan recordings are never removed.'),
    'EN none carries the clause'
  );
  assert.ok(
    en['offline.cacheLimitHintSet'].includes('Your own adhan recordings are never removed.'),
    'EN set carries the clause'
  );
  assert.ok(ar['offline.cacheLimitHintNone'].includes('وتسجيلاتك من الأذان لا تُحذف أبدًا.'));
  assert.ok(ar['offline.cacheLimitHintSet'].includes('وتسجيلاتك من الأذان لا تُحذف أبدًا.'));
});

test('the panel picks the sentence from the control, not from a default', () => {
  const view = readFileSync(new URL('../js/views/offline.js', import.meta.url), 'utf8');
  assert.match(
    view,
    /cacheLimitOn\s*\?\s*'offline\.cacheLimitHintSet'\s*:\s*'offline\.cacheLimitHintNone'/,
    'the subline follows the control state'
  );
});
