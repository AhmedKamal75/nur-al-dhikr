#!/usr/bin/env node
/**
 * scripts/diff-rendered-reference.mjs — what a change to a renderer does to a
 * reader, card by card.
 *
 * A change to a function that formats text for a reader is not reviewed by
 * reading its diff. It is reviewed by the lines it changes. This takes two
 * revisions of the same module, renders every card's reference line through
 * both, and lists the cards whose line differs — the set a reader would see
 * change, which is the only number a release note can honestly use.
 *
 * (2026-12-25, C114) Written after a count of "cards showing a bare grade" came
 * back seven from a filter that read one data file and nine from the cards that
 * actually change. The filter had been written from memory of where the data
 * lives. This enumerates the data files instead.
 *
 * USAGE
 *   node scripts/diff-rendered-reference.mjs <old-module-path> [new-module-path]
 *
 * The old module is usually a worktree at another revision:
 *   git worktree add /tmp/old origin/main
 *   node scripts/diff-rendered-reference.mjs /tmp/old/js/domain/localeContent.js
 *
 * EXIT STATUS
 *   0  every rendered line is identical
 *   1  lines changed; each one is listed with the card id and the language
 *   2  usage error, or a module that would not load
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const [oldPath, newPath = ROOT + 'js/domain/localeContent.js'] = process.argv.slice(2);
if (!oldPath) {
  console.error('usage: node scripts/diff-rendered-reference.mjs <old-module> [new-module]');
  process.exit(2);
}

const load = async (p, label) => {
  if (!existsSync(p)) {
    console.error(`diff-rendered-reference: ${label} module not found at ${p}`);
    process.exit(2);
  }
  try {
    return await import(pathToFileURL(path.resolve(p)).href);
  } catch (err) {
    console.error(`diff-rendered-reference: ${label} module failed to load: ${err.message}`);
    process.exit(2);
  }
};

const oldMod = await load(oldPath, 'old');
const newMod = await load(newPath, 'new');
if (typeof oldMod.referencePartsFor !== 'function' || typeof newMod.referencePartsFor !== 'function') {
  console.error('diff-rendered-reference: both modules must export referencePartsFor');
  process.exit(2);
}

/** Every data file that could hold cards, enumerated rather than remembered. */
const dataDir = path.join(ROOT, 'data');
const dataFiles = readdirSync(dataDir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => path.join(dataDir, name));

const cards = [];
const walk = (node) => {
  if (Array.isArray(node)) return node.forEach(walk);
  if (node && typeof node === 'object') {
    if (typeof node.id === 'string') cards.push(node);
    for (const value of Object.values(node)) walk(value);
  }
};
for (const file of dataFiles) {
  try {
    walk(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    // A data file that is not JSON, or not card-shaped, is not this tool's
    // business; the tests own whether it parses.
  }
}

const LANGS = ['en', 'ar'];
const changed = [];
for (const card of cards) {
  for (const lang of LANGS) {
    let before;
    let after;
    try {
      before = JSON.stringify(oldMod.referencePartsFor(card, lang, 'narrator'));
      after = JSON.stringify(newMod.referencePartsFor(card, lang, 'narrator'));
    } catch (err) {
      console.error(`diff-rendered-reference: ${card.id} (${lang}) threw: ${err.message}`);
      process.exit(2);
    }
    if (before !== after) {
      changed.push({ id: card.id, lang, before: JSON.parse(before), after: JSON.parse(after) });
    }
  }
}

if (!changed.length) {
  console.log(`diff-rendered-reference: no rendered line changed across ${cards.length} cards`);
  process.exit(0);
}
const ids = [...new Set(changed.map((c) => c.id))];
for (const id of ids) {
  for (const row of changed.filter((c) => c.id === id)) {
    console.log(`${id} [${row.lang}]  ${JSON.stringify(row.before)}  ->  ${JSON.stringify(row.after)}`);
  }
}
console.log(
  `diff-rendered-reference: ${ids.length} card(s) change a reader's reference line ` +
    `(${changed.length} lines across ${LANGS.length} languages), of ${cards.length} cards`
);
process.exit(1);
