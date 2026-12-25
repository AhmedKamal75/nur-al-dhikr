/**
 * tests/tafsir-tray-fill.test.js — the study tray's tafsir tier fills, and a
 * tab fills the panel it sits in. (v5.17.341)
 *
 * The defect this pins was measured on the reading surface: tap an ayah, the
 * study tray opens, its "Tafsir & grammar sources" section paints a tab row and
 * three shimmer bars, and stays there. Twenty seconds after the tap there was
 * no console error, no failed request and no slow network — because no request
 * existed. Two separate faults produced that one picture:
 *
 *   1. The handler that opens the tray requested tafsir text only when the
 *      reader had a default edition set. With no default, the panel named the
 *      first bundled edition and drew its skeleton for text nobody had asked
 *      for. `activeTafsirEditionId` is now the one chain both sides read, and
 *      the tray resolves the edition and fetches it.
 *   2. Tapping a tab fetched the text and then called `openAyahStudy`, which
 *      closed the panel the reader was looking at and opened a modal. A tab
 *      that moves you is not a tab.
 *
 * And the render rule that turns a wrong picture into an honest one: a skeleton
 * means "on its way". A bundled edition with no cached text and no request in
 * flight says so through the missing-data pattern instead of shimmering
 * forever.
 */
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { activeTafsirEditionId } from '../js/domain/wordStudy.js';
import { buildTafsirPanel } from '../js/views/tafsirPanel.js';
import {
  beginTafsirTextRequest,
  endTafsirTextRequest,
  isTafsirTextInFlight,
} from '../js/domain/tafsirRequests.js';
import { DEFAULT_SETTINGS } from '../js/core/config.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readText = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

const EDITIONS = {
  editions: [
    {
      id: 'ar-tafsir',
      nameEn: 'Arabic tafsir',
      nameAr: 'تفسير',
      bundled: true,
      category: 'tafsir',
    },
    {
      id: 'en-tafsir',
      nameEn: 'English tafsir',
      nameAr: 'تفسير',
      bundled: true,
      category: 'tafsir',
    },
    { id: 'remote-one', nameEn: 'Remote', nameAr: 'بعيد', bundled: false, category: 'tafsir' },
  ],
};

const stateWith = (over = {}) => ({
  settings: { ...DEFAULT_SETTINGS, mushafPrefs: { ...DEFAULT_SETTINGS.mushafPrefs } },
  tafsirEditions: EDITIONS,
  tafsir: {},
  mushafSession: {},
  loadErrors: {},
  ...over,
});

describe('activeTafsirEditionId: one fallback chain', () => {
  test('a requested tab wins when it exists', () => {
    assert.equal(activeTafsirEditionId(stateWith(), 'en-tafsir'), 'en-tafsir');
  });

  test("the reader's default wins when no tab is requested", () => {
    const state = stateWith();
    state.settings.mushafPrefs = { ...state.settings.mushafPrefs, defaultTafsir: 'en-tafsir' };
    assert.equal(activeTafsirEditionId(state), 'en-tafsir');
  });

  test('the first bundled edition is the fallback, not a remote one', () => {
    assert.equal(activeTafsirEditionId(stateWith()), 'ar-tafsir');
  });

  test('a requested id that is not in the catalog falls back rather than naming a ghost', () => {
    assert.equal(activeTafsirEditionId(stateWith(), 'no-such-edition'), 'ar-tafsir');
  });

  test('no catalog means no edition', () => {
    assert.equal(activeTafsirEditionId(stateWith({ tafsirEditions: null })), null);
  });
});

describe('the tray names the edition it will fill', () => {
  test('the panel renders the tab row for the resolved edition', () => {
    const html = buildTafsirPanel(stateWith(), 2, 255, null);
    assert.match(html, /tafsir-tab-ar-tafsir/);
    assert.match(html, /aria-selected="true"/);
  });

  test('a bundled edition with no text and no request says so instead of shimmering', () => {
    const html = buildTafsirPanel(stateWith(), 2, 255, null);
    assert.doesNotMatch(html, /tafsir-panel__loading/);
  });

  test('a bundled edition whose text is on its way shows the skeleton', () => {
    beginTafsirTextRequest('ar-tafsir', 2);
    try {
      assert.equal(isTafsirTextInFlight('ar-tafsir', 2), true);
      const html = buildTafsirPanel(stateWith(), 2, 255, null);
      assert.match(html, /tafsir-panel__loading/);
    } finally {
      endTafsirTextRequest('ar-tafsir', 2);
    }
    assert.equal(isTafsirTextInFlight('ar-tafsir', 2), false);
  });

  test('cached text renders as text, never as a skeleton', () => {
    const state = stateWith({ tafsir: { 'ar-tafsir': { 2: { 255: 'نص التفسير' } } } });
    const html = buildTafsirPanel(state, 2, 255, null);
    assert.match(html, /نص التفسير/);
    assert.doesNotMatch(html, /tafsir-panel__loading/);
  });
});

describe('the handlers ask for the text the panel will show', () => {
  const handlers = readText('js/app/handlers/quran.js');

  test('opening the tray resolves the edition and fetches exactly it', () => {
    assert.match(handlers, /async function ensureTrayTafsirText/);
    assert.match(
      handlers,
      /activeTafsirEditionId\(now, now\.mushafSession\?\.tafsirTab \?\? null\)/
    );
    // Both tray-opening paths (an ayah tap and the tray toggle) go through it.
    assert.equal((handlers.match(/ensureTrayTafsirText\(st, surah\)/g) || []).length, 2);
  });

  test('no tray path fetches text only when a default is set', () => {
    assert.doesNotMatch(
      handlers,
      /const defaultTafsir =\s*\n\s*st\.mushafSession\?\.tafsirTab \|\| st\.settings\.mushafPrefs\.defaultTafsir/
    );
  });

  test('a tab fills the tray in place instead of opening the modal over it', () => {
    const tab = handlers.slice(handlers.indexOf("'tafsir-tab':"));
    const body = tab.slice(0, tab.indexOf("'tafsir-compare':"));
    assert.match(body, /const tray = store\.getState\(\)\.studyTray;/);
    assert.match(body, /return;/);
    // The modal path still exists for the surfaces that are modal.
    assert.match(body, /openAyahStudy\(/);
  });
});
