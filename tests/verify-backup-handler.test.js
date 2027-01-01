/**
 * tests/verify-backup-handler.test.js - the four lines that render the refusal.
 *
 * (2027-01-01, the verdict on 5.17.416) verifyBackupFlow() was proven, and the wiring from the
 * click through it to the toast was not: no DOM test anywhere in the tree exercised
 * js/app/handlers/system.js 'verify-backup'. That is the gap the original "passed" lived in for two
 * releases, and a proven decision function with an unexercised call site is the same shape as a
 * helper pinned while its caller is free to ignore it.
 *
 * So this drives the real handler against the real store and the real toast module, and reads the
 * sentence a reader would see. The dry run is the app's own; what is asserted is which sentence
 * came out and whether a report was stored at all.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import { t } from '../js/core/i18n.js';
import { dryRunVerdict } from '../js/services/dataHealth.js';

/** A node just rich enough for js/ui/toast.js: it appends children and holds text. */
function node() {
  return {
    children: [],
    className: '',
    attributes: {},
    textContent: '',
    style: {},
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    remove() {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    addEventListener() {},
    querySelector: () => null,
    insertBefore(child) {
      this.children.unshift(child);
      return child;
    },
    querySelectorAll: () => [],
    classList: { add() {}, remove() {} },
    get firstElementChild() {
      return this.children[0] || null;
    },
  };
}

/** The toast root, so showToast has somewhere to put the pill and we can read it back. */
function installDom() {
  const root = node();
  globalThis.document = {
    getElementById: (id) => (id === 'toast-root' ? root : node()),
    querySelector: () => node(),
    querySelectorAll: () => [],
    createElement: () => node(),
    addEventListener() {},
    removeEventListener() {},
    body: node(),
    documentElement: node(),
    activeElement: null,
  };
  return {
    /** Every sentence currently in the toast root, newest last. */
    toasts: () => root.children.map((pill) => pill.children.map((c) => c.textContent).join('')),
    restore: () => delete globalThis.document,
  };
}

async function handler() {
  const { clickHandlers } = await import('../js/app/handlers/system.js');
  return clickHandlers['verify-backup'];
}

test('with no backup the handler refuses, says so, and stores no report', async () => {
  const dom = installDom();
  try {
    store.dispatch(actions.setDataHealthDryRun(null));
    // Fresh state carries no export and no auto snapshot: this is the reader in the report.
    const state = store.getState();
    assert.equal(state.backupMeta?.lastBackupAt ?? null, null, 'precondition: no manual export');
    assert.equal(
      state.backupMeta?.lastAutoBackupAt ?? null,
      null,
      'precondition: no auto snapshot'
    );

    const verify = await handler();
    verify();

    const said = dom.toasts();
    assert.equal(said.length, 1, `one toast, got ${JSON.stringify(said)}`);
    assert.equal(
      said[0],
      t('settings.dataBackupNever', store.getState().settings.language),
      'the refusal is the panel’s own no-export sentence, so the two lines cannot disagree'
    );
    // The panel reads dataHealth.dryRun (js/views/settings.js:939) and the reducer writes there
    // (js/core/state/slices/shell.js:539-551), storing null for a cleared report. Reading
    // `dataHealthDryRun` - a key the store does not have - made this assertion true either way.
    assert.equal(
      store.getState().dataHealth.dryRun,
      null,
      'no dry-run report is stored when there is nothing to check'
    );
  } finally {
    dom.restore();
  }
});

test('a lossy snapshot is reported as lossy, not as clean', async () => {
  const dom = installDom();
  try {
    // A favorite that is not a string is dropped by the restore sanitizer, so the dry run has a
    // total above what survives - the reader whose backup would lose something. The junk entry goes
    // in through the public action, so this is a state the app can actually hold.
    store.dispatch(actions.toggleFavorite('quran:1:1'));
    store.dispatch(actions.toggleFavorite(12345));
    store.dispatch(actions.markBackupExported());
    store.dispatch(actions.setDataHealthDryRun(null));

    const verify = await handler();
    verify();

    const stored = store.getState().dataHealth.dryRun;
    assert.equal(dryRunVerdict(stored), 'lossy', 'precondition: the snapshot loses an entry');
    const lang = store.getState().settings.language;
    const said = dom.toasts();
    assert.equal(said.length, 1, `one toast, got ${JSON.stringify(said)}`);
    assert.equal(
      said[0],
      t('settings.dataVerifyLossy', lang, stored),
      'a backup that would lose an entry is not reported as clean'
    );
  } finally {
    store.dispatch(actions.toggleFavorite(12345));
    store.dispatch(actions.toggleFavorite('quran:1:1'));
    dom.restore();
  }
});

test('with a backup the handler runs the check and reports its verdict', async () => {
  const dom = installDom();
  try {
    store.dispatch(actions.markBackupExported());
    assert.ok(
      Number.isFinite(store.getState().backupMeta?.lastBackupAt),
      'precondition: an export is stamped'
    );
    store.dispatch(actions.setDataHealthDryRun(null));

    const verify = await handler();
    verify();

    const lang = store.getState().settings.language;
    const stored = store.getState().dataHealth.dryRun;
    assert.ok(stored && typeof stored === 'object', 'the report is stored for the panel to render');

    // The sentence must follow the report. Deriving the key from the stored report and comparing
    // the whole sentence is what makes a swapped pair of verdict keys red; a `||` over a key that
    // does not exist passed either way.
    const key = {
      clean: 'settings.dataVerifyClean',
      lossy: 'settings.dataVerifyLossy',
      failed: 'settings.dataVerifyFailed',
    }[dryRunVerdict(stored)];
    const said = dom.toasts();
    assert.equal(said.length, 1, `one toast, got ${JSON.stringify(said)}`);
    assert.equal(
      said[0],
      t(key, lang, stored),
      `the reader is told the report's own verdict (${key})`
    );
  } finally {
    dom.restore();
  }
});
