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
import { auditArabicTitles, auditWhatsNew, buildWhatsNew } from '../js/domain/whatsNew.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'data', 'whats-new.json');
const markdown = readFileSync(join(root, 'docs', 'RELEASES.md'), 'utf8');
const doc = buildWhatsNew(markdown);
const text = `${JSON.stringify(doc, null, 2)}\n`;
const mode = process.argv[2];

/**
 * (v5.17.228) Regenerating proves the file matches the RULE, not that the rule
 * kept the note: a silent cut at a sentence boundary passed for weeks. So the
 * built document is audited against the RELEASES.md text it came from, in both
 * modes. Returns true when there is something to fail on.
 */
function reportAudit(markdownText, document) {
  const problems = auditWhatsNew(markdownText, document);
  if (!problems.length) return false;
  for (const problem of problems) console.error(`whats-new: ${problem}`);
  console.error('whats-new: the in-app notes do not honestly represent docs/RELEASES.md.');
  return true;
}
/**
 * (v5.17.327, C100) The Arabic list shows a title now. An entry without an Arabic
 * title falls back to the English one rather than to nothing - a Latin name reads
 * as a name, a blank heading reads as an unfinished app - but the fallback is a
 * safety net, so it says which entries used it. Every entry before v5.17.320 is
 * expected here; anything newer is a title someone forgot.
 */
function reportArabicTitles(document) {
  const problems = auditArabicTitles(markdown);
  for (const problem of problems) console.error(`whats-new: ${problem}`);
  const fellBack = document.releases.filter((r) => r.ar && !r.titleAr).map((r) => `v${r.version}`);
  if (fellBack.length) {
    console.log(
      `whats-new: ${fellBack.length} Arabic entries fell back to the English title: ${fellBack.join(', ')}`
    );
  }
  return problems.length > 0;
}
if (mode === '--write') {
  writeFileSync(out, text);
  console.log(
    `whats-new: wrote ${doc.releases.length} releases (newest v${doc.releases[0]?.version})`
  );
  if (reportArabicTitles(doc)) process.exit(1);
  // (v5.17.228) Audit on the way OUT as well as on the way in. Writing first
  // means the developer has the regenerated file to look at, and exiting
  // non-zero means they meet the problem here rather than in CI an hour later.
  if (reportAudit(markdown, doc)) process.exit(1);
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
  if (reportAudit(markdown, doc)) process.exit(1);
  if (reportArabicTitles(doc)) process.exit(1);
  console.log('whats-new: current');
} else {
  console.error('Usage: node scripts/whats-new.mjs --write|--check');
  process.exit(2);
}
