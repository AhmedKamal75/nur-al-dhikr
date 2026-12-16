/**
 * tests/helpers/dataCacheName.mjs — the cache name the app actually writes.
 *
 * Read out of sw.js (VERSION + '-data') rather than typed in, so a fixture can
 * never model a cache the app would not create. That mistake is exactly what
 * let the probe and the clear disagree for three releases: every fake in the
 * suite used 'app-v1-data', a name the clear would never delete.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function swVersion() {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const match = /const VERSION = '([^']+)'/.exec(sw);
  if (!match) throw new Error('sw.js declares no VERSION');
  return match[1];
}

/** The current data cache name, or another version's by passing it in. */
export function dataCacheName(version) {
  return `${version || swVersion()}-data`;
}
