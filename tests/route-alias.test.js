/**
 * tests/route-alias.test.js — (v5.17.347) the addresses readers actually use.
 *
 * The nav label says Azkar, a shared link says #/azkar, and the screen that
 * exists is #/library - so the link bounced to Home with "this link points
 * nowhere" while the app was handing out shareable links for that same screen.
 * An alias is not a redirect: the address keeps working and the view opens.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { VIEWS, ROUTE_ALIASES, canonicalView } from '../js/core/config.js';

describe('route aliases', () => {
  test('the names a reader types and shares open the library', () => {
    assert.equal(canonicalView('azkar'), VIEWS.LIBRARY);
    assert.equal(canonicalView('adhkar'), VIEWS.LIBRARY);
  });

  test('the name the Practise label carries opens the screen that label opens', () => {
    // (2026-12-27) #/practise bounced to Home with a "points nowhere" toast
    // while the nav entry labelled Practise opened the tasbih counter. The
    // alias follows the label; whether the label should mean the counter is
    // a naming question and is not decided here.
    assert.equal(canonicalView('practise'), VIEWS.TASBIH);
  });

  test('a canonical view is untouched, and an empty address is Home', () => {
    for (const view of Object.values(VIEWS)) {
      assert.equal(canonicalView(view), view, `${view} passes through`);
    }
    assert.equal(canonicalView(''), VIEWS.HOME);
    assert.equal(canonicalView(undefined), VIEWS.HOME);
  });

  test('every alias points at a real view, not at a typo', () => {
    const real = new Set(Object.values(VIEWS));
    for (const [from, to] of Object.entries(ROUTE_ALIASES)) {
      assert.ok(real.has(to), `${from} -> ${to} is a real view`);
      assert.notEqual(from, to, 'an alias to itself would be dead weight');
    }
  });
});
