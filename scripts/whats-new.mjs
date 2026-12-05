#!/usr/bin/env node
/**
 * scripts/whats-new.mjs — (v5.17.224, C40) generate data/whats-new.json from
 * the top entries of docs/RELEASES.md, or check that it is current.
 *   node scripts/whats-new.mjs --write
 *   node scripts/whats-new.mjs --check   (exit 1 when RELEASES.md changed without regenerating)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWhatsNew } from '../js/domain/whatsNew.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'data', 'whats-new.json');
const doc = buildWhatsNew(readFileSync(join(root, 'docs', 'RELEASES.md'), 'utf8'));
const text = `${JSON.stringify(doc, null, 2)}\n`;
const mode = process.argv[2];
if (mode === '--write') {
  writeFileSync(out, text);
  console.log(
    `whats-new: wrote ${doc.releases.length} releases (newest v${doc.releases[0]?.version})`
  );
} else if (mode === '--check') {
  let current = '';
  try {
    current = readFileSync(out, 'utf8');
  } catch {
    /* missing counts as stale */
  }
  if (current !== text) {
    console.error(
      'whats-new: data/whats-new.json is stale. Run: node scripts/whats-new.mjs --write'
    );
    process.exit(1);
  }
  console.log('whats-new: current');
} else {
  console.error('Usage: node scripts/whats-new.mjs --write|--check');
  process.exit(2);
}
