#!/usr/bin/env node
/**
 * scripts/verdict-gate.mjs — (v5.17.375, reviewer G3) main's head must carry a
 * release note that cites the verdict it was reviewed under.
 *
 * WHY THIS EXISTS OUTSIDE THE SANDBOX. The marker and the hook both live in a
 * working copy, and this environment disables git hooks outright
 * (GIT_CONFIG_PARAMETERS sets core.hookspath=/dev/null). A guard that lives
 * where the pushing happens can be stepped around by the thing it watches. This
 * one runs in CI, on main, after the push - so it cannot be skipped by the
 * agent, and a push that went out unread is visible within minutes rather than
 * at the next human look.
 *
 * WHAT IT CHECKS. The newest entry in docs/RELEASES.md must contain a line
 * "Reviewed before the merge: <id>" where the id looks like a message id. That
 * id is the anchor: it is the message the verdict arrived in, held by the
 * person who relayed it, so a fabricated one can be looked up and found absent.
 *
 * WHAT IT DOES NOT DO. It cannot prove the verdict was favourable, or that the
 * id belongs to a real message - only the person holding that message can. It
 * makes an unread push deliberate and visible, not impossible, and nothing
 * should claim more.
 *
 * Usage: node scripts/verdict-gate.mjs [--ref <sha>]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MESSAGE_ID = /^[a-z]+-[A-Za-z0-9]{10,}$/;

/** The newest release entry in RELEASES.md: the text from the first "## v" on. */
export function newestEntry(markdown) {
  const start = markdown.search(/^## v\d/m);
  if (start === -1) return '';
  const rest = markdown.slice(start);
  const next = rest.slice(3).search(/^## v\d/m);
  return next === -1 ? rest : rest.slice(0, next + 3);
}

/** The verdict id the newest entry cites, or '' when it cites none. */
export function verdictIdOf(entry) {
  const match = entry.match(/^Reviewed before the merge:\s*(\S+)\s*$/m);
  return match && MESSAGE_ID.test(match[1]) ? match[1] : '';
}

const refIndex = process.argv.indexOf('--ref');
if (refIndex !== -1 && process.argv[refIndex + 1]) {
  const sha = process.argv[refIndex + 1];
  try {
    execFileSync('git', ['cat-file', '-e', `${sha}:docs/RELEASES.md`], { cwd: ROOT, stdio: 'pipe' });
  } catch {
    console.error(`verdict-gate: ${sha} has no docs/RELEASES.md; nothing to read.`);
    process.exit(1);
  }
}

const entry = newestEntry(readFileSync(join(ROOT, 'docs/RELEASES.md'), 'utf8'));
const id = verdictIdOf(entry);
const version = (entry.match(/^## (v[\d.]+)/m) || [])[1] || 'the newest entry';

if (!id) {
  console.error(`verdict-gate: ${version} carries no "Reviewed before the merge: <id>" line.`);
  console.error('verdict-gate: main receives a release only when the note names the message the');
  console.error('verdict arrived in, so the person holding that message can look it up.');
  process.exit(1);
}
console.log(`verdict-gate: ${version} cites the verdict it was reviewed under (${id}).`);
