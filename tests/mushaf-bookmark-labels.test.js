/**
 * tests/mushaf-bookmark-labels.test.js — (C69) the two removal controls name
 * what they remove. One deletes a folder and leaves its bookmarks unfiled; the
 * other removes one bookmark immediately. Both used to announce "Delete".
 *
 * The numeric tokens are isolated with Unicode isolates inside the attribute
 * value rather than markup, a user-chosen folder name is isolated without being
 * forced to one script, and the private note never reaches either label.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { buildMushafBookmarks } from '../js/views/mushafBookmarks.js';
import { DEFAULT_SETTINGS } from '../js/core/config.js';
import { initialState } from '../js/core/state/initial.js';

const LRI = '\u2066';
const FSI = '\u2068';
const PDI = '\u2069';

const HOSTILE_FOLDER = 'Fiqh/Qur\'an "notes" <b>';

function state({ lang = 'en', meta = true, note = '' } = {}) {
  const s = initialState();
  s.settings = { ...DEFAULT_SETTINGS, language: lang };
  s.ayahBookmarks = [
    { key: '2:255', surah: 2, ayah: 255, page: 42, folderId: 'f1', note },
    { key: '112:1', surah: 112, ayah: 1, page: 604, folderId: 'f1', note: '' },
  ];
  s.ayahBookmarkFolders = [{ id: 'f1', name: HOSTILE_FOLDER }];
  s.mushaf = {
    meta: meta ? { chapterNames: { 2: { en: 'Al-Baqarah', ar: 'البقرة' } } } : null,
  };
  s.mushafSession = { bookmarkFilter: '__all__', tafsirTab: null };
  return s;
}

/**
 * The attribute as the browser would hand it to a screen reader: markup is
 * escaped in the source, and decoding it here is what proves the escaping was
 * text and not structure.
 */
const decode = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
const removeLabels = (html) =>
  [...html.matchAll(/data-action="mushaf-remove-bookmark"[^>]*aria-label="([^"]*)"/g)].map((m) =>
    decode(m[1])
  );
const folderLabels = (html) =>
  [...html.matchAll(/data-action="bookmark-delete-folder"[^>]*aria-label="([^"]*)"/g)].map((m) =>
    decode(m[1])
  );

describe('(C69) bookmark removal names', () => {
  test('the folder control names the folder and says folder', () => {
    const html = buildMushafBookmarks(state());
    const [label] = folderLabels(html);
    assert.ok(label, 'the folder delete control has a name');
    assert.match(label, /^Delete folder /, label);
    assert.ok(label.includes(`${FSI}${HOSTILE_FOLDER}${PDI}`), 'the name is isolated, not forced');
  });

  test('the bookmark control names the surah and isolates the verse number', () => {
    const html = buildMushafBookmarks(state());
    const [named] = removeLabels(html);
    assert.equal(named, `Remove bookmark: Al-Baqarah, verse ${LRI}255${PDI}`);
  });

  test('without a localized name the control falls back to the isolated reference', () => {
    const html = buildMushafBookmarks(state({ meta: false }));
    const labelsHere = removeLabels(html);
    assert.equal(labelsHere[0], `Remove bookmark: ${LRI}2:255${PDI}`);
    assert.equal(labelsHere[1], `Remove bookmark: ${LRI}112:1${PDI}`);
  });

  test('Arabic says إزالة العلامة and keeps the Arabic name and the isolated verse', () => {
    const html = buildMushafBookmarks(state({ lang: 'ar' }));
    const [named] = removeLabels(html);
    assert.equal(named, `إزالة العلامة: البقرة، الآية ${LRI}255${PDI}`);
    const [folder] = folderLabels(html);
    assert.match(folder, /^حذف المجلد /, folder);
  });

  test('the private note never appears in either name', () => {
    const secret = 'private reflection about my family';
    const html = buildMushafBookmarks(state({ note: secret }));
    for (const label of [...removeLabels(html), ...folderLabels(html)]) {
      assert.equal(label.includes(secret), false, `note leaked into: ${label}`);
    }
  });

  test('a hostile folder name cannot break the attribute it labels', () => {
    const html = buildMushafBookmarks(state());
    const raw = [
      ...html.matchAll(/data-action="bookmark-delete-folder"[^>]*aria-label="([^"]*)"/g),
    ].map((m) => m[1])[0];
    assert.equal(raw.includes('<b>'), false, 'the tag is escaped as text');
    assert.equal(/"\s*onmouseover/.test(raw), false, 'no attribute can be opened from the name');
    assert.ok(raw.includes('&lt;b&gt;'), 'the markup is present but inert');
  });

  test('the visible row and its controls are otherwise unchanged', () => {
    const html = buildMushafBookmarks(state());
    assert.match(
      html,
      /data-action="mushaf-jump-page" data-page="42" data-surah="2" data-ayah="255"/
    );
    assert.match(html, /data-bind="bookmark-note" data-key="2:255"/);
    assert.match(html, /data-action="mushaf-remove-bookmark" data-key="2:255"/);
  });
});
