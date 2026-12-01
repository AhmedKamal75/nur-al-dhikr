/**
 * tests/home-backup-invite.test.js — (C30) the Home backup invitation.
 * Decision reuses describeBackupSummary(state).nudge (one definition of
 * stale + returning), plus real content to lose; dismissal is the existing
 * settings day-key pipeline; one door (the Settings export action); one
 * honest line where the device cannot keep an automatic copy.
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { reduce } from '../js/core/state/reducer.js';
import { actions } from '../js/core/state/actions.js';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../js/core/config.js';
import { homeInvitesHTML } from '../js/views/home.js';
import { describeBackupSummary, backupContentCount } from '../js/views/backupSummary.js';
import {
  INVITE_IDS,
  shouldShowBackupInvite,
  BACKUP_INVITE_MIN_ITEMS,
} from '../js/domain/homeInvitations.js';
import { dateKey } from '../js/core/utils.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const NOW = new Date(2026, 9, 2, 12, 0, 0); // a Friday; any day works for backup

const fav = (n) => Array.from({ length: n }, (_, i) => ({ id: `f${i}` }));

function stateWith({ lang = 'en', favorites = fav(5), lastBackupAt = null, dismissed = {} } = {}) {
  const base = initialState();
  return {
    ...base,
    favorites,
    statistics: { ...base.statistics, totalRecitations: 40 },
    backupMeta: { ...base.backupMeta, lastBackupAt },
    settings: { ...base.settings, language: lang, dismissedInvites: dismissed },
  };
}

const html = (s) => homeInvitesHTML(s, NOW);
const shows = (s) => html(s).includes('data-home-invite="backup"');

let realLS;
beforeEach(() => {
  realLS = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    configurable: true,
    writable: true,
  });
});
afterEach(() => {
  if (realLS) Object.defineProperty(globalThis, 'localStorage', realLS);
  else delete globalThis.localStorage;
});

describe('C30 (A): backup invitation trigger', () => {
  test('the content floor is 3 items', () => {
    assert.equal(BACKUP_INVITE_MIN_ITEMS, 3);
  });

  test('backup is the fifth invitation id', () => {
    assert.equal(INVITE_IDS.at(-1), 'backup');
  });

  test('stale export + real content: shows, with one door (export-backup)', () => {
    const out = html(stateWith());
    assert.ok(out.includes('data-home-invite="backup"'));
    const card = out.slice(out.indexOf('data-home-invite="backup"'));
    const acts = [...card.matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(acts, ['export-backup', 'home-invite-dismiss'], 'the one door + dismiss');
    assert.ok(!card.includes('href='), 'no second route out');
  });

  test('no content: does not show, even when the export is stale', () => {
    assert.equal(shows(stateWith({ favorites: [] })), false);
    assert.equal(shows(stateWith({ favorites: fav(BACKUP_INVITE_MIN_ITEMS - 1) })), false);
    assert.equal(shows(stateWith({ favorites: fav(BACKUP_INVITE_MIN_ITEMS) })), true);
  });

  test('fresh backup: does not show', () => {
    assert.equal(shows(stateWith({ lastBackupAt: NOW.getTime() - 86400000 })), false);
  });

  test('the decision IS describeBackupSummary(state).nudge (one definition)', () => {
    for (const lastBackupAt of [null, NOW.getTime(), NOW.getTime() - 40 * 86400000]) {
      const s = stateWith({ lastBackupAt });
      assert.equal(shows(s), describeBackupSummary(s, NOW.getTime()).nudge);
    }
    // a stranger (not returning) is never nudged, content or not
    const stranger = { ...stateWith(), statistics: { totalRecitations: 0 }, favorites: [] };
    assert.equal(shows(stranger), false);
  });

  test('dismissed today hides it; another day shows it again', () => {
    const s = stateWith({ dismissed: { backup: dateKey(NOW) } });
    assert.equal(shows(s), false);
    const yesterday = dateKey(new Date(2026, 9, 1));
    assert.equal(shows(stateWith({ dismissed: { backup: yesterday } })), true);
  });

  test('dismissal rides the existing pipeline and survives sanitizing', () => {
    let s = stateWith();
    const key = dateKey(NOW);
    s = reduce(
      s,
      actions.updateSettings({ dismissedInvites: { ...s.settings.dismissedInvites, backup: key } })
    );
    assert.equal(s.settings.dismissedInvites.backup, key);
    const clean = sanitizeSettings({ ...DEFAULT_SETTINGS, dismissedInvites: { backup: key } });
    assert.equal(clean.dismissedInvites.backup, key, 'persisted settings keep the id');
    const junk = sanitizeSettings({ dismissedInvites: { backup: 'x', nope: key } });
    assert.deepEqual(junk.dismissedInvites, {}, 'forged value or id is dropped');
  });

  test('pure trigger: nudge must be exactly true, content at the floor, not dismissed', () => {
    const base = { nudge: true, contentCount: BACKUP_INVITE_MIN_ITEMS, date: NOW };
    assert.equal(shouldShowBackupInvite(base), true);
    assert.equal(shouldShowBackupInvite({ ...base, nudge: 'yes' }), false);
    assert.equal(shouldShowBackupInvite({ ...base, contentCount: NaN }), false);
    assert.equal(
      shouldShowBackupInvite({ ...base, dismissedInvites: { backup: dateKey(NOW) } }),
      false
    );
    assert.equal(shouldShowBackupInvite(), false);
  });

  test('content count reads existing stores: arrays by length, maps by key count', () => {
    const s = {
      favorites: fav(2),
      ayahNotes: { '1:1': 'a', '2:2': 'b' },
      hadithNotes: {},
      duaJournal: fav(1),
      statistics: { totalRecitations: 999 },
      history: fav(50),
    };
    assert.equal(backupContentCount(s), 5, 'history and statistics are not content');
    assert.equal(backupContentCount(null), 0);
  });
});

describe('C30 (A): honest copy where the device keeps no automatic copy', () => {
  test('storage available: no extra line', () => {
    assert.ok(!html(stateWith()).includes(en['home.invite.backupNoAuto']));
  });

  test('storage unavailable (unsupported platform): says so, still one door', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
      configurable: true,
    });
    const out = html(stateWith());
    assert.ok(out.includes(en['home.invite.backupNoAuto']));
    assert.ok(out.includes('data-action="export-backup"'));
  });
});

describe('C30 (A): both languages', () => {
  for (const lang of ['en', 'ar']) {
    test(`${lang}: renders the card in the reader's language`, () => {
      const dict = lang === 'en' ? en : ar;
      const out = html(stateWith({ lang }));
      for (const k of ['backupTitle', 'backupBody', 'backupCta']) {
        assert.ok(out.includes(dict[`home.invite.${k}`]), `${lang} ${k}`);
      }
    });
  }

  test('keys exist in both, translated, no Latin in AR, no urgency or shame words', () => {
    const banned = ['lost', 'missed', 'urgent', 'overdue', 'behind', 'last chance', 'running out'];
    const bannedAr = ['فوت', 'فات', 'خسر', 'عاجل', 'متأخر', 'ضيع', 'أخير'];
    for (const k of [
      'home.invite.backupTitle',
      'home.invite.backupBody',
      'home.invite.backupCta',
      'home.invite.backupNoAuto',
    ]) {
      assert.ok(en[k] && ar[k] && en[k] !== ar[k], k);
      assert.ok(!/[A-Za-z]/.test(ar[k]), `${k} AR has Latin`);
      for (const w of banned) assert.ok(!en[k].toLowerCase().includes(w), `${k}: ${w}`);
      for (const w of bannedAr) assert.ok(!ar[k].includes(w), `${k} ar: ${w}`);
    }
  });
});
