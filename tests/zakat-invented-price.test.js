/**
 * zakat-invented-price.test.js — C105 (v5.17.378)
 *
 * The defect: the calculator could show a gold price the reader never typed
 * (a stored price carried over from another day, or a value the browser
 * refilled), and from that number it printed a nisab and a zakat due — an
 * obligation on a money screen, computed from a market price nobody entered.
 *
 * The rule this file pins:
 *   1. both price fields start empty on every load, and a price already in
 *      storage or in an imported backup cannot become today's price;
 *   2. no nisab and no zakat appear until a price exists;
 *   3. with a price entered, the arithmetic on the screen is the arithmetic
 *      of the domain module — the fix is the invented input, not the maths.
 *
 * Run: node --test tests/zakat-invented-price.test.js
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { initialState, pickPersisted, ZAKAT_PRICE_KEYS } from '../js/core/state/initial.js';
import { sanitizeRestoredPayload } from '../js/core/state/restore.js';
import { renderZakat } from '../js/views/zakat.js';
import { computeNisab, computeZakat, ZAKAT_RATE } from '../js/domain/zakat.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

/** prefs key -> the data-bind of the field that shows it. */
const PRICE_FIELDS = {
  goldPricePerGram: 'zakat-gold-price',
  silverPricePerGram: 'zakat-silver-price',
  fitrPer: 'zakat-fitr-per',
};

function viewFor(language, prefs = {}, inputs = {}) {
  const state = initialState();
  state.settings.language = language;
  state.zakat.prefs = { ...state.zakat.prefs, ...prefs };
  state.zakat.inputs = { ...state.zakat.inputs, ...inputs };
  return { html: renderZakat(state), state };
}

/** The value="" attribute of the input carrying data-bind="<bind>". */
function renderedValue(html, bind) {
  const tag = html.split('<input').find((chunk) => chunk.includes(`data-bind="${bind}"`));
  assert.ok(tag, `${bind} must render`);
  const m = /value="([^"]*)"/.exec(tag);
  assert.ok(m, `${bind} must carry a value attribute`);
  return m[1];
}

/* ------------------------------------------------------------------ */
/* 1. nothing is pre-filled                                            */
/* ------------------------------------------------------------------ */

test('a fresh calculator renders every price field empty', () => {
  for (const language of ['ar', 'en']) {
    const { html } = viewFor(language);
    for (const [key, bind] of Object.entries(PRICE_FIELDS)) {
      assert.equal(renderedValue(html, bind), '', `${key} (${language}) rendered with a value`);
    }
  }
});

test('no price field ships with a default value in state', () => {
  const fresh = initialState();
  for (const key of ZAKAT_PRICE_KEYS) {
    assert.equal(fresh.zakat.prefs[key], '', `${key} must start empty in initialState()`);
  }
  // The list and the fields are the same set: a fourth price field added to the
  // view without adding it here would otherwise ship unchecked.
  assert.deepEqual([...ZAKAT_PRICE_KEYS].sort(), Object.keys(PRICE_FIELDS).sort());
});

test('a stored price cannot become today’s price', () => {
  const restored = sanitizeRestoredPayload({
    zakat: {
      prefs: {
        basis: 'gold',
        goldPricePerGram: '100',
        silverPricePerGram: '41',
        fitrPer: '75',
        fitrPeople: '4',
        currency: 'E£',
      },
      inputs: { cash: '20000' },
    },
  });
  for (const key of ZAKAT_PRICE_KEYS) {
    assert.equal(restored.zakat.prefs[key], '', `${key} survived a restore`);
  }
  // Everything that is the reader's own figure still comes back.
  assert.equal(restored.zakat.inputs.cash, '20000');
  assert.equal(restored.zakat.prefs.currency, 'E£');
  assert.equal(restored.zakat.prefs.fitrPeople, '4');
});

test('a price in the live state never reaches the stored snapshot', () => {
  const state = initialState();
  state.zakat.prefs.goldPricePerGram = '100';
  state.zakat.prefs.silverPricePerGram = '41';
  state.zakat.prefs.fitrPer = '75';
  state.zakat.inputs.cash = '20000';
  const snapshot = pickPersisted(state);
  for (const key of ZAKAT_PRICE_KEYS) {
    assert.equal(snapshot.zakat.prefs[key], '', `${key} was persisted`);
  }
  assert.equal(snapshot.zakat.inputs.cash, '20000');
});

/* ------------------------------------------------------------------ */
/* 2. no nisab, no zakat, before a price                               */
/* ------------------------------------------------------------------ */

test('with no price there is no nisab and no zakat, whatever the wealth entered', () => {
  const { html } = viewFor('ar', {}, { cash: '20000' });
  assert.match(html, /حد النصاب: <b dir="ltr">—<\/b>/, 'the nisab must be absent, not a number');
  assert.match(html, /zakat-due__amount" dir="ltr">—</, 'the zakat due must be absent');
  assert.doesNotMatch(html, /بلغت النصاب/, 'nothing may claim the nisab is met without a price');
  assert.doesNotMatch(html, /zakat-result--due/, 'the panel must not wear its "due" state');
});

test('the missing price is named on the screen, not left silent', () => {
  const { html } = viewFor('ar');
  assert.ok(html.includes(ar['zakat.priceRequiredShort']), 'the price-needed chip must be shown');
  assert.ok(
    html.includes(ar['zakat.priceRequiredNote']),
    'the result panel must say why it is empty'
  );
});

/* ------------------------------------------------------------------ */
/* 3. with a price, the screen’s arithmetic is the domain’s            */
/* ------------------------------------------------------------------ */

test('a price the reader enters gives the nisab and the zakat the screen claims', () => {
  // 85 g x 6,411 = 544,935 ; 2.5% of 600,000 = 15,000
  const { html } = viewFor('en', { goldPricePerGram: '6411', currency: 'E£' }, { cash: '600000' });
  assert.match(html, /544,935/);
  assert.match(html, /15,000/);
  assert.ok(html.includes(en['zakat.nisabMet']));
});

test('20,000 EGP against the 28 December gold price is below nisab, so nothing is due', () => {
  const { html } = viewFor('ar', { goldPricePerGram: '6411', currency: 'ج.م' }, { cash: '20000' });
  assert.ok(html.includes(ar['zakat.belowNisab']));
  assert.ok(!html.includes(ar['zakat.nisabMet']));
  const r = computeZakat({ cash: 20000 }, { basis: 'gold', goldPricePerGram: 6411 });
  assert.equal(r.nisabMet, false);
  assert.equal(r.due, 0);
});

test('the arithmetic the page already had is untouched', () => {
  // A price of 100 is a legitimate price once the reader types it: the fix is
  // the invented input, never the nisab weight or the 2.5% rate.
  assert.equal(computeNisab({ basis: 'gold', goldPricePerGram: 100 }).threshold, 8500);
  assert.equal(computeZakat({ cash: 20000 }, { basis: 'gold', goldPricePerGram: 100 }).due, 500);
  assert.equal(ZAKAT_RATE, 0.025);
  assert.ok(ar['zakat.disclaimer'].includes('٢٫٥٪'), 'the Hanafi 2.5% note stays');
});

/* ------------------------------------------------------------------ */
/* 4. the screen says whose number the price is                        */
/* ------------------------------------------------------------------ */

test('the nisab panel tells the reader the price is his to enter', () => {
  for (const [language, dict] of [
    ['en', en],
    ['ar', ar],
  ]) {
    const { html } = viewFor(language);
    const note = dict['zakat.priceNote'];
    assert.ok(typeof note === 'string' && note.length > 20, `${language} price note missing`);
    const noteAt = html.indexOf(note);
    const wealthAt = html.indexOf(`>${dict['zakat.assetsTitle']}<`);
    assert.ok(noteAt > -1, `${language}: the price note must render`);
    assert.ok(wealthAt > noteAt, `${language}: the note belongs with the price fields`);
  }
});
