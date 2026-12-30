/**
 * tests/mushaf-fit-door.test.js — (v5.17.388) the way back from manual zoom.
 *
 * A pinch, a ctrl+wheel or a nudge of the size slider calls
 * takeoverManualZoom(), which dispatches `autoFit: false` and persists it.
 * Until this release nothing in the app ever set it back: no control on any
 * surface, and no string in the table waiting for one. A reader who zoomed
 * once - gently, once - was in manual zoom for the life of the install, with a
 * page permanently wider than the screen and no door out. That is the shape of
 * the complaint that survived every fix: not a regression, a state with no exit.
 *
 * These assertions pin the invariant rather than the pixels: exactly one writer
 * of false, exactly one writer of true, a control on the page that carries it,
 * and a label in both languages that says what the reader gets.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { ar } from '../js/core/i18n/ar.js';
import { en } from '../js/core/i18n/en.js';

const ROOT = new URL('..', import.meta.url).pathname;
const src = (p) => readFileSync(`${ROOT}${p}`, 'utf8');

function walk(dir, out = []) {
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = `${dir}/${name}`;
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else if (rel.endsWith('.js')) out.push(rel);
  }
  return out;
}

describe('the door back from manual zoom', () => {
  test('a label exists in both languages, and it says what the reader gets', () => {
    assert.equal(ar['mushaf.fitPage'], 'الصفحة كاملة');
    assert.equal(en['mushaf.fitPage'], 'Whole page');
    assert.notEqual(
      ar['mushaf.fitPage'],
      en['mushaf.fitPage'],
      'a copied string is not a translation'
    );
  });

  test('the control is on the page, not in a settings panel', () => {
    const view = src('js/views/mushafReader.js');
    assert.match(
      view,
      /autoFit === false \? fsFitButtonHTML\(lang\)/,
      'the control renders only while the page is in manual zoom'
    );
    const helper = src('js/views/mushafPlayer.js');
    assert.match(helper, /data-action="mushaf-fit-page"/, 'the button carries its own action');
    assert.match(helper, /t\('mushaf\.fitPage', lang\)/, 'and its own label');
    // It has to sit inside the fullscreen controls block, which is the furniture
    // the reader already has on the page. A door in another room is not a door.
    const controls = view.slice(view.indexOf('<div class="mushaf-fs-controls"'));
    const block = controls.slice(0, controls.indexOf('</div>'));
    assert.match(block, /fsFitButtonHTML\(lang\)/, 'inside .mushaf-fs-controls');
  });

  test('one tap returns the page to fitted, and nothing else can', () => {
    const handler = src('js/app/handlers/quran.js');
    assert.match(
      handler,
      /'mushaf-fit-page': \(\) => \{\s*store\.dispatch\(actions\.updateMushafPrefs\(\{ autoFit: true \}\)\);/,
      'the handler sets autoFit true'
    );

    // Config defaults are declarations, not writers: views.js ships
    // `autoFit: true` as the starting value and that is where the state begins.
    const writers = (pattern) =>
      walk('js')
        .filter((f) => !f.startsWith('js/core/config/'))
        .filter((f) => pattern.test(src(f)));
    const writersFalse = writers(/updateMushafPrefs\(\{ autoFit: false/);
    assert.deepEqual(
      writersFalse,
      ['js/app/autoFit.js'],
      'takeoverManualZoom stays the only writer of false; a second lock is a bug'
    );
    const writersTrue = writers(/updateMushafPrefs\(\{ autoFit: true/);
    assert.deepEqual(
      writersTrue.sort(),
      ['js/app/handlers/quran.js'],
      'exactly one writer of true'
    );
  });
});
