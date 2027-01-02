/**
 * tests/kidsScope.test.js — item 22 (kids-mode scope-cut) gates:
 *  1. the allowlist holds exactly Kids + Tasbih and the resolver passes
 *     them through while rerouting everything else to Kids (mode off =
 *     identity);
 *  2. the NAVIGATE reducer backstops every silent path (deep links,
 *     history traversals, search-debounce navigations) into the scope;
 *  3. the nav chrome (rail, drawer, mobile bar) offers only the scope;
 *  4. the blocked-navigation string exists in both languages.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import {
  VIEWS,
  KIDS_ALLOWED_VIEWS,
  isKidsAllowedView,
  resolveKidsView,
} from '../js/core/config/views.js';
import { reduce } from '../js/core/state/reducer.js';
import { initialState, PERSISTED_KEYS } from '../js/core/state/initial.js';
import { actions } from '../js/core/state/actions.js';
import { renderNav } from '../js/ui/shell.js';
import { en as EN_STRINGS } from '../js/core/i18n/en.js';
import { ar as AR_STRINGS } from '../js/core/i18n/ar.js';

function kidsState(view = VIEWS.HOME) {
  let s = { ...initialState(), settings: { ...initialState().settings, kidsMode: true } };
  s = reduce(s, actions.navigate(view, {}));
  return s;
}

describe('kids scope: pure resolver', () => {
  test('allowlist is exactly Kids + Tasbih, frozen', () => {
    assert.deepEqual([...KIDS_ALLOWED_VIEWS], [VIEWS.KIDS, VIEWS.TASBIH]);
    assert.ok(Object.isFrozen(KIDS_ALLOWED_VIEWS));
  });

  test('mode off is the identity; mode on scopes to the allowlist', () => {
    assert.equal(resolveKidsView(VIEWS.SETTINGS, false), VIEWS.SETTINGS);
    assert.equal(resolveKidsView(VIEWS.KIDS, true), VIEWS.KIDS);
    assert.equal(resolveKidsView(VIEWS.TASBIH, true), VIEWS.TASBIH);
    assert.equal(resolveKidsView(VIEWS.SETTINGS, true), VIEWS.KIDS);
    assert.equal(resolveKidsView(VIEWS.HOME, true), VIEWS.KIDS);
    assert.equal(resolveKidsView(VIEWS.QURAN, true), VIEWS.KIDS);
    assert.equal(resolveKidsView(VIEWS.SEARCH, true), VIEWS.KIDS);
    assert.equal(resolveKidsView('nope', true), VIEWS.KIDS, 'unknown routes stay scoped');
  });

  test('isKidsAllowedView matches the resolver', () => {
    assert.equal(isKidsAllowedView(VIEWS.KIDS), true);
    assert.equal(isKidsAllowedView(VIEWS.TASBIH), true);
    assert.equal(isKidsAllowedView(VIEWS.HOME), false);
  });
});

describe('kids scope: NAVIGATE backstop', () => {
  test('blocked deep links land on Kids; allowed views pass through', () => {
    let s = kidsState(VIEWS.SETTINGS);
    assert.equal(s.activeView, VIEWS.KIDS);
    s = kidsState(VIEWS.TASBIH);
    assert.equal(s.activeView, VIEWS.TASBIH);
    s = kidsState(VIEWS.KIDS);
    assert.equal(s.activeView, VIEWS.KIDS);
  });

  test('mode off navigates freely', () => {
    let s = initialState();
    s = reduce(s, actions.navigate(VIEWS.SETTINGS, {}));
    assert.equal(s.activeView, VIEWS.SETTINGS);
  });

  test('entering/exiting kids mode still works (toggle → Kids, exit → Home)', () => {
    let s = reduce(initialState(), actions.updateSettings({ kidsMode: true }));
    s = reduce(s, actions.navigate(VIEWS.KIDS, {}));
    assert.equal(s.activeView, VIEWS.KIDS);
    // (2027-01-02) the exit is one action now: the hold and the parent gate both
    // dispatch kidsExit, which clears the deliberate setting AND the visit arm.
    // Turning the setting off alone no longer leaves the screen, because the
    // visit that armed it is still armed.
    s = reduce(s, actions.kidsExit());
    s = reduce(s, actions.navigate(VIEWS.HOME, {}));
    assert.equal(s.activeView, VIEWS.HOME);
  });
});

describe('kids scope: nav chrome', () => {
  test('scoped chrome links only to Kids + Tasbih; full chrome untouched', () => {
    const viewsOf = (html) => [...html.matchAll(/data-view="([^"]+)"/g)].map((m) => m[1]).sort();
    const scoped = viewsOf(renderNav(kidsState()));
    assert.deepEqual(
      scoped,
      [VIEWS.KIDS, VIEWS.KIDS, VIEWS.KIDS, VIEWS.TASBIH, VIEWS.TASBIH, VIEWS.TASBIH].sort(),
      'rail + drawer + mobile bar offer the scope; More is gone'
    );
    assert.ok(!scoped.includes(VIEWS.SETTINGS));
    assert.ok(!scoped.includes(VIEWS.HOME));
    const full = viewsOf(renderNav(initialState()));
    // (REORG Phase 6) Settings left the chrome for the You section — the
    // door (checklist view) is what mode-off chrome offers; Settings
    // itself stays reachable via that door's in-chrome switch (pinned in
    // tests/nav-reachability.test.js), so the scope boundary is unchanged.
    // Settings remains a standalone destination in the full navigation; kids
    // mode replaces the full chrome with the two-item Kids/Tasbih scope above.
    assert.ok(full.includes(VIEWS.CHECKLIST), 'mode off keeps the You door');
    const rail = renderNav(initialState()).split('nav-drawer')[0];
    const railViews = [...rail.matchAll(/data-view="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(railViews.includes(VIEWS.SETTINGS), 'Settings remains a standalone rail destination');
    assert.ok(full.includes(VIEWS.SETTINGS), 'the You drawer row reaches Settings');
    assert.ok(full.includes(VIEWS.HOME));
  });
});

describe('kids scope: strings', () => {
  test('kids.blocked exists in EN + AR', () => {
    assert.ok(EN_STRINGS['kids.blocked'], 'EN kids.blocked');
    assert.ok(AR_STRINGS['kids.blocked'], 'AR kids.blocked');
  });

  test('parent-gate strings exist in EN + AR', () => {
    for (const k of ['kids.gateTitle', 'kids.gateHint', 'kids.gateWrong']) {
      assert.ok(EN_STRINGS[k], `EN ${k}`);
      assert.ok(AR_STRINGS[k], `AR ${k}`);
    }
  });

  test('handlers guard tap paths with a toast (source-pinned)', () => {
    const src = readFileSync(new URL('../js/app/handlers/navigation.js', import.meta.url), 'utf8');
    assert.ok(src.includes('kidsScopeGuard'), 'guard helper present');
    assert.ok(src.includes('kids.blocked'), 'blocked toast key wired');
    for (const handler of ["'quick-tile'", "'nav-drawer-go'", "'open-palette'"]) {
      const at = src.indexOf(handler);
      assert.ok(at > -1, `${handler} exists`);
      assert.ok(src.indexOf('kidsScopeGuard', at) > -1, `${handler} is scope-guarded`);
    }
    const navAt = src.indexOf('navigate: (ds)');
    assert.ok(src.indexOf('kidsScopeGuard', navAt) > -1, 'navigate is scope-guarded');
  });
});

/**
 * (2027-01-02, Main) THE MODE IS ARMED BY THE ROUTE, ON ENTRY, AND ONLY FOR THE
 * VISIT.
 *
 * Reaching #/kids with the mode off rendered the whole Kids screen with the mode
 * false: every guard is gated on it, so none armed, the full bar stayed up, and
 * the screen still offered a hold-to-exit for a mode that was never on.
 *
 * Arming it in settings was the first attempt and the reviewer caught what it
 * means: settings are persisted, so one visit to a shared link would leave a
 * device in Kids mode after the URL was gone, with Back eaten and the only exit a
 * two-second hold behind a parent gate. A URL is not a decision. The arm lives in
 * the session now and never reaches settings.
 */
describe('kids scope: the route arms the mode for the visit only', () => {
  test('arriving at the Kids route arms the visit and writes nothing to settings', () => {
    const off = { ...initialState(), settings: { ...initialState().settings, kidsMode: false } };
    const after = reduce(off, actions.navigate(VIEWS.KIDS, {}));
    assert.equal(after.activeView, VIEWS.KIDS, 'the reader is on the Kids screen');
    assert.equal(after.kidsSession, true, 'the visit is armed');
    assert.equal(after.settings.kidsMode, false, 'and the persisted setting is untouched');
  });

  test('the arm is not in the persisted keys', () => {
    assert.ok(!PERSISTED_KEYS.includes('kidsSession'), 'kidsSession must never be persisted');
  });

  test('a scoped route during the visit still lands on Kids', () => {
    const off = { ...initialState(), settings: { ...initialState().settings, kidsMode: false } };
    const armed = reduce(off, actions.navigate(VIEWS.KIDS, {}));
    const after = reduce(armed, actions.navigate(VIEWS.SETTINGS, {}));
    assert.equal(after.activeView, VIEWS.KIDS, 'the visit still scopes');
    assert.equal(after.settings.kidsMode, false);
  });

  test('the exit releases the visit and Home is reachable again', () => {
    const off = { ...initialState(), settings: { ...initialState().settings, kidsMode: false } };
    const armed = reduce(off, actions.navigate(VIEWS.KIDS, {}));
    // the hold and the parent gate both dispatch exactly this
    const left = reduce(armed, actions.kidsExit());
    assert.equal(left.kidsSession, false, 'the visit arm is gone');
    assert.equal(left.settings.kidsMode, false);
    const home = reduce(left, actions.navigate(VIEWS.HOME, {}));
    assert.equal(home.activeView, VIEWS.HOME, 'and Home is reachable again');
    assert.equal(home.kidsSession, false, 'a plain route does not re-arm');
  });

  test('a deliberate mode still scopes an ordinary route', () => {
    const on = { ...initialState(), settings: { ...initialState().settings, kidsMode: true } };
    const after = reduce(on, actions.navigate(VIEWS.SETTINGS, {}));
    assert.equal(after.activeView, VIEWS.KIDS, 'a scoped route still lands on Kids');
  });

  test('a cold load of Home is not scoped by a previous visit', () => {
    // The persisted state is what a cold load restores: settings only. A visit
    // that was armed in a previous session cannot be in it.
    const cold = { ...initialState(), settings: { ...initialState().settings, kidsMode: false } };
    assert.equal(cold.kidsSession, false, 'a fresh state is not armed');
    const home = reduce(cold, actions.navigate(VIEWS.HOME, {}));
    assert.equal(home.activeView, VIEWS.HOME, 'Home lands on Home');
  });
});

/**
 * (2027-01-02, Main) A DOOR ARMS, A URL DOES NOT.
 *
 * After an exit, a Back press or a typed hash must not put the reader back behind
 * the hold-and-gate, but tapping the Kids door is a choice and does arm.
 */
describe('kids scope: a door arms, a URL does not', () => {
  test('after an exit, a deliberate navigation to Kids arms', () => {
    const off = { ...initialState(), settings: { ...initialState().settings, kidsMode: false } };
    const armed = reduce(off, actions.navigate(VIEWS.KIDS, {}));
    const left = reduce(armed, actions.kidsExit());
    const byDoor = reduce(left, actions.navigate(VIEWS.KIDS, {}, { door: true }));
    assert.equal(byDoor.activeView, VIEWS.KIDS, 'the door opens the Kids screen');
    assert.equal(byDoor.kidsSession, true, 'and arms the visit');
    assert.equal(byDoor.kidsExited, false, 'the exit memory is cleared by a choice');
    assert.equal(byDoor.settings.kidsMode, false, 'still nothing written to settings');
  });

  test('after an exit, a history traversal to Kids does not arm', () => {
    const off = { ...initialState(), settings: { ...initialState().settings, kidsMode: false } };
    const armed = reduce(off, actions.navigate(VIEWS.KIDS, {}));
    const left = reduce(armed, actions.kidsExit());
    const traversal = reduce(left, actions.navigate(VIEWS.KIDS, {}, { door: false }));
    assert.equal(traversal.activeView, VIEWS.KIDS, 'the URL still shows the screen');
    assert.equal(traversal.kidsSession, false, 'but it does not arm');
    const home = reduce(traversal, actions.navigate(VIEWS.HOME, {}));
    assert.equal(home.activeView, VIEWS.HOME, 'so leaving needs no gate');
  });
});

/**
 * (2027-01-02, Main) ONE PREDICATE, EVERYWHERE.
 *
 * The fault was not that one reader asked the wrong question - it was that five
 * did, and three were updated. This fails if any file asks settings.kidsMode
 * directly instead of calling isKidsActive(), so the sixth reader cannot be
 * missed the same way.
 */
describe('kids scope: nobody reads settings.kidsMode alone', () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(new URL(`../${dir}/`, import.meta.url), {
      withFileTypes: true,
    })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(rel);
      else if (entry.name.endsWith('.js')) files.push(rel);
    }
  };
  walk('js');

  test('only the predicate reads settings.kidsMode', () => {
    // Three files are allowed to name the setting itself, and each for a reason:
    // the predicate that defines it, the settings toggle a parent uses to set it
    // deliberately, and the reducer's exit that clears it. Anything else reading
    // it is the fault this test exists for.
    const allowed = new Set([
      'js/core/config/views.js', // isKidsActive itself
      'js/views/settings.js', // the parent's toggle
      'js/core/state/slices/shell.js', // KIDS_EXIT clears the setting
      'js/core/i18n/en.js', // labels
      'js/core/i18n/ar.js',
    ]);
    const offenders = [];
    for (const file of files) {
      if (allowed.has(file)) continue;
      const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
      if (/settings\??\.kidsMode/.test(src)) offenders.push(file);
    }
    assert.deepEqual(
      offenders,
      [],
      `these ask settings.kidsMode directly: ${offenders.join(', ')}`
    );
  });

  test('every reader of the mode calls the predicate', () => {
    for (const file of [
      'js/app/renderer.js',
      'js/app/stateSub.js',
      'js/app/fileImports.js',
      'js/app/surahPlaybackMirror.js',
      'js/ui/shell.js',
      'js/app/handlers/navigation.js',
      'js/core/state/slices/shell.js',
    ]) {
      const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
      assert.ok(src.includes('isKidsActive'), `${file} calls isKidsActive`);
    }
  });
});

/**
 * (2027-01-02, the reviewer) THE EXIT'S OWN NAVIGATION IS NOT A DOOR.
 *
 * kidsExit() set kidsExited true and then the handler navigated home - a door -
 * which cleared it again, so the exit erased its own memory and the next Back
 * onto #/kids re-armed. Only a door INTO Kids clears it now.
 */
describe('kids scope: an exit survives its own navigation', () => {
  test('the exit, its navigation home, and a Back onto #/kids', () => {
    const off = { ...initialState(), settings: { ...initialState().settings, kidsMode: false } };
    const armed = reduce(off, actions.navigate(VIEWS.KIDS, {}));
    let s = reduce(armed, actions.kidsExit());
    assert.equal(s.kidsExited, true, 'the exit is remembered');
    // the handler's own go(VIEWS.HOME) is a door navigation too
    s = reduce(s, actions.navigate(VIEWS.HOME, {}, { door: true }));
    assert.equal(s.kidsExited, true, 'the exit survives the navigation it performs');
    // and a Back press onto the #/kids entry is not a door
    const back = reduce(s, actions.navigate(VIEWS.KIDS, {}, { door: false }));
    assert.equal(back.kidsSession, false, 'Back does not re-arm');
    assert.equal(back.activeView, VIEWS.KIDS, 'the URL still shows the screen');
  });
});
