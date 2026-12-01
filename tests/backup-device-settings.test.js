// C30c: a backup file never carries this browser's one-time persistence flag.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupPayload,
  backupFileText,
  writeAutoSnapshot,
  readAutoSnapshot,
  parseBackup,
} from '../js/services/backup.js';

const state = () => ({
  settings: { language: 'ar', persistAsked: true, themeMode: 'dark' },
  favorites: ['adh-mor-001'],
});

describe('C30c: device-only settings stay out of exported files', () => {
  test('buildBackupPayload strips persistAsked and keeps the rest', () => {
    const p = buildBackupPayload(state());
    assert.equal('persistAsked' in p.data.settings, false);
    assert.equal(p.data.settings.language, 'ar');
    assert.equal(p.data.settings.themeMode, 'dark');
    assert.deepEqual(p.data.favorites, ['adh-mor-001']);
  });

  test('the downloaded file text has no persistAsked', () => {
    assert.ok(!backupFileText(state()).includes('persistAsked'));
  });

  test('the caller state is not mutated', () => {
    const s = state();
    buildBackupPayload(s);
    assert.equal(s.settings.persistAsked, true);
  });

  test('importing an exported file leaves the flag to its default', () => {
    const r = parseBackup(backupFileText(state()));
    assert.ok(r.success);
    assert.ok(!r.value?.settings?.persistAsked);
  });

  // Mutation guard for the test above: parseBackup preserves a flag that
  // IS in the file (the keepDeviceSettings path the on-device snapshot
  // uses), so the strip assertion can never pass vacuously.
  test('a file that DOES carry the flag parses with it present', () => {
    const payload = buildBackupPayload(state(), { keepDeviceSettings: true });
    const r = parseBackup(JSON.stringify(payload));
    assert.ok(r.success);
    assert.equal(r.value?.settings?.persistAsked, true);
  });

  test('the on-device rolling snapshot keeps it (same browser)', () => {
    const mem = new Map();
    const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    assert.ok(writeAutoSnapshot(state(), storage, 1));
    assert.equal(readAutoSnapshot(storage).backup.data.settings.persistAsked, true);
  });

  test('a state with no settings object passes through untouched', () => {
    assert.deepEqual(buildBackupPayload({ favorites: [] }).data, { favorites: [] });
  });
});
