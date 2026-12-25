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

test('closeModal asks before discarding, and a FAILED save still asks', () => {
  const modal = readFileSync(ROOT + 'js/ui/modal.js', 'utf8');
  assert.match(
    modal,
    /export function closeModal\(\{ force = false \} = \{\}\)/,
    'force is opt-in'
  );
  assert.match(modal, /editorGuard\.isDirty\(\)/, 'the programmatic door asks the guard');
  assert.match(modal, /editorGuard\.requestClose\(\)/, 'and the guard owns the asking');

  const guard = readFileSync(ROOT + 'js/ui/editorDiscardGuard.js', 'utf8');
  // The rule is "the save succeeded", not "a submit happened". A guard that goes
  // quiet on submit would discard the text of a FAILED save through the door
  // built to protect it - the sadaqah shape, reached from the other side.
  assert.doesNotMatch(
    guard,
    /addEventListener\('submit'/,
    'no submit listener: a submit is not a commit'
  );
  assert.doesNotMatch(
    guard,
    /committed = true/,
    'nothing marks the form clean before the save returns'
  );

  // And the handlers that DO know the save succeeded say so.
  const forms = readFileSync(ROOT + 'js/app/forms.js', 'utf8');
  assert.match(
    forms,
    /if \(result\.success\) \{\s*closeModal\(\{ force: true \}\)/,
    'the item save closes with force only inside its success branch'
  );
});

/**
 * (2026-12-25, C114) The guard installed on every settings sheet with a slider.
 *
 * The selector was two exclusion lists joined with ', ', and a selector union
 * does not intersect: `input[type=range]` matched the first list, so the mushaf
 * display sheet counted as an editor. Moving the text-size slider and closing
 * the sheet asked "Discard your unsaved changes?", and in mushaf-zoom.spec.js
 * that prompt outlived the sheet and blocked the next control — three
 * engine-runs red on 5.17.338. A slider and a toggle persist the moment they
 * move; only a field with typed text can hold unsaved work.
 */
test('only typed controls install the guard: sliders and toggles never do', () => {
  const src = readFileSync(ROOT + 'js/ui/editorDiscardGuard.js', 'utf8');
  const list = src.match(/const TEXT_INPUT_TYPES = \[([\s\S]*?)\];/);
  assert.ok(list, 'the text input types are a named list');
  const allowed = list[1];
  for (const type of [
    'range',
    'checkbox',
    'radio',
    'button',
    'submit',
    'reset',
    'file',
    'color',
    'hidden',
  ]) {
    assert.ok(
      !allowed.includes(`'${type}'`),
      `${type} must not count as a text field: it persists as soon as it changes`
    );
  }
  assert.ok(allowed.includes("'text'"), 'the ordinary text input still counts');
  assert.ok(allowed.includes("'search'"), 'the search field still counts');
  assert.doesNotMatch(
    src,
    /input:not\(\[type="hidden"\]\)/,
    'no union of exclusion lists: the union is what let range through'
  );
  // The snapshot reads the same fields, or a slider inside a <form> still marks
  // the panel dirty one layer down.
  assert.doesNotMatch(
    src,
    /new FormData\(form\)/,
    'the snapshot reads typed fields, not every control in the form'
  );
});
