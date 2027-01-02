import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitrPanel } from '../js/views/zakat.js';

/**
 * A total appears once its inputs exist. With an empty price or an empty head
 * count there is nothing to total, and printing 0.00 tells a reader he owes
 * nothing when he has simply not answered yet - the same fault as a daily goal
 * of 100 on a fresh install: a number the app computed before it had inputs.
 */
const state = (prefs) => ({ zakat: { prefs } });

test('an empty price and head count show a placeholder, not zero', () => {
  const html = fitrPanel(state({ currency: 'EGP' }), 'en');
  const amount = html.match(/zakat-due__amount[^>]*>([^<]*)</)[1].trim();
  assert.equal(
    amount,
    '\u2014',
    'the total slot shows a placeholder until there is something to total'
  );
  assert.ok(!/0(\.00)?\s*$/.test(amount), 'and never a zero that reads as "you owe nothing"');
});

test('a price without a head count is still not a total', () => {
  const html = fitrPanel(state({ currency: 'EGP', fitrPer: 15 }), 'en');
  const amount = html.match(/zakat-due__amount[^>]*>([^<]*)</)[1].trim();
  assert.equal(amount, '\u2014');
});

test('both inputs present is a total', () => {
  const html = fitrPanel(state({ currency: 'EGP', fitrPer: 15, fitrPeople: 4 }), 'en');
  const amount = html.match(/zakat-due__amount[^>]*>([^<]*)</)[1].trim();
  assert.match(amount, /60/);
});
