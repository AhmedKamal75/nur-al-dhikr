import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildItemForm, buildCategoryForm, buildLibraryForm } from '../js/views/editor.js';
import {
  installEditorDiscardGuard,
  SILENT_CLOSE_MODALS,
  closesSilently,
} from '../js/ui/editorDiscardGuard.js';

const ROOT = new URL('..', import.meta.url).pathname;

/**
 * (v5.17.337, C123) The guard installs from the presence of a text field, not
 * from a scope flag. The old contract - "opt-in for all custom authoring
 * builders only" - was the defect: it left the BUNDLED editors, the ones most
 * readers touch, with a fully editable form and no guard at all.
 */
test('every editor form can be typed into, so every scope is guarded', () => {
  for (const scope of ['custom', 'builtin']) {
    for (const html of [
      buildItemForm({ title: {}, repetitions: 3 }, { scope }),
      buildCategoryForm({ scope }),
      buildLibraryForm({ scope }),
    ]) {
      assert.match(html, /<input|<textarea/, `${scope} form has text fields`);
    }
  }
});

test('the install condition is a text field, not a marker attribute', () => {
  const src = readFileSync(ROOT + 'js/ui/editorDiscardGuard.js', 'utf8');
  assert.match(src, /TEXT_FIELD_SELECTOR/, 'the guard looks for text fields');
  assert.doesNotMatch(
    src,
    /querySelector\('form\[data-editor-discard-guard\]'\)/,
    'the old marker-only lookup is gone: it is what left builtin unguarded'
  );
});

test('a modal with no text field gets no guard', () => {
  const root = {
    querySelector: () => null,
    addEventListener: () => assert.fail('an empty modal must add no listeners'),
  };
  const guard = installEditorDiscardGuard(root, { close: () => assert.fail('closed') });
  assert.equal(guard.isDirty(), false);
  guard.dispose();
});

test('the opt-out list is one enumerated list, every entry named with a reason', () => {
  assert.ok(SILENT_CLOSE_MODALS.length > 0, 'the list exists');
  for (const entry of SILENT_CLOSE_MODALS) {
    assert.match(entry.marker, /^[a-z.[\]=_-]+$/i, `a CSS marker, not a class: ${entry.marker}`);
    assert.ok(entry.reason && entry.reason.length > 20, `a reason on ${entry.marker}`);
  }
  // The rename prompt is the entry that was looked at; a confirm dialog with no
  // text field is covered by having nothing to type into, not by this list.
  assert.ok(SILENT_CLOSE_MODALS.some((e) => e.marker === 'form.prompt-dialog'));
  assert.equal(
    closesSilently({ querySelector: (sel) => (sel === 'form.prompt-dialog' ? {} : null) }),
    true
  );
  assert.equal(closesSilently({ querySelector: () => null }), false);
});

test('closeModal asks before discarding, and a submit makes it quiet', () => {
  const src = readFileSync(ROOT + 'js/ui/modal.js', 'utf8');
  assert.match(src, /export function closeModal\(\{ force = false \} = \{\}\)/, 'force is opt-in');
  assert.match(src, /editorGuard\.isDirty\(\)/, 'the programmatic door asks the guard');
  assert.match(src, /editorGuard\.requestClose\(\)/, 'and the guard owns the asking');
  assert.match(
    readFileSync(ROOT + 'js/ui/editorDiscardGuard.js', 'utf8'),
    /root\.addEventListener\('submit', submit, true\)/,
    'a submit marks the reader as having committed, so a post-save close is not asked'
  );
});
