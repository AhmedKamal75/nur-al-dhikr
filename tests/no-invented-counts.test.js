/**
 * no-invented-counts.test.js — C105 (v5.17.378), second pass
 *
 * Same fault as the Zakat price, in three smaller places: a number field that
 * arrives already holding a number the reader did not type, one tap from being
 * saved as his. A tasbih target of 33, a qada' count of 1, a repetitions count
 * of 1 — each of them becomes a record if the reader taps the button beside it
 * without touching the field.
 *
 * The rule: the field starts empty and only holds a number the reader typed.
 * What leaving it blank means is shown as the field's placeholder, not hidden
 * in a value.
 *
 * Run: node --test tests/no-invented-counts.test.js
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { renderTasbih } from '../js/views/tasbih.js';
import { qadaPanelHTML } from '../js/views/prayer.js';
import { buildItemForm } from '../js/views/editor.js';

/** The value="" of the input carrying `marker` (a data-bind or name attr). */
function renderedValue(html, marker) {
  const tag = html.split('<input').find((chunk) => chunk.includes(marker));
  assert.ok(tag, `${marker} must render`);
  const m = /value="([^"]*)"/.exec(tag);
  assert.ok(m, `${marker} must carry a value attribute`);
  return m[1];
}

const state = () => {
  const s = initialState();
  s.settings.language = 'ar';
  return s;
};

test('the tasbih custom target starts empty', () => {
  const html = renderTasbih(state());
  assert.equal(renderedValue(html, 'data-bind="tasbih-custom-target"'), '');
  assert.match(html, /data-bind="tasbih-custom-target"[^>]*placeholder="33"/);
});

test('the qada’ count starts empty', () => {
  const html = qadaPanelHTML(state());
  assert.equal(renderedValue(html, 'data-bind="qada-count"'), '');
  assert.match(html, /data-bind="qada-count"[^>]*placeholder="1"/);
});

test('a new custom item’s repetitions start empty', () => {
  const html = buildItemForm({}, { lang: 'ar' });
  assert.equal(renderedValue(html, 'name="repetitions"'), '');
  assert.match(html, /name="repetitions"[^>]*placeholder="1"/);
});

test('an existing item still shows the repetitions it was saved with', () => {
  const html = buildItemForm({ repetitions: 7 }, { lang: 'ar' });
  assert.equal(renderedValue(html, 'name="repetitions"'), '7');
});
