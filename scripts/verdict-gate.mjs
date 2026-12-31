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

/** The release version the newest entry is for, or '' when it names none. */
export function versionOf(entry) {
  return (entry.match(/^## (v[\d.]+)/m) || [])[1] || '';
}

/**
 * (2026-12-31, verdict NO on cf1064da, instance ten) THE ID MUST RESOLVE. Every check here used
 * to read the SHAPE of the id - prefix, length, alphabet - and a hand-typed string in the same
 * shape passed all of it while naming nothing. A reference that resolves and does not point is
 * the one failure nobody notices by reading, so this one FOLLOWS the reference into
 * docs/VERDICTS.md, the record the verdicts are actually received into.
 *
 * Returns the rows it found, so a caller can also ask which head a verdict was given on.
 */
export function verdictRecords(markdown) {
  const rows = [];
  for (const line of markdown.split('\n')) {
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 4) continue;
    if (!/^[a-z]+-[A-Za-z0-9]{10,}$/.test(cells[0])) continue;
    rows.push({ id: cells[0], head: cells[1], verdict: cells[2] });
  }
  return rows;
}

/** The verdict id the newest entry cites, or '' when it cites none. */
export function verdictIdOf(entry) {
  const match = entry.match(/^Reviewed before the merge:\s*(\S+)\s*$/m);
  return match && MESSAGE_ID.test(match[1]) ? match[1] : '';
}

// (2026-12-28) THE CLI HALF RUNS ONLY WHEN THE FILE IS RUN, so its two exported
// helpers can be tested without the script reading sw.js and exiting under the
// test runner. 5.17.376 shipped without its verdict line and no local test could
// ask the checker why; this is what makes the checker testable.
function main() {
  const refIndex = process.argv.indexOf('--ref');
  if (refIndex !== -1 && process.argv[refIndex + 1]) {
    const sha = process.argv[refIndex + 1];
    try {
      execFileSync('git', ['cat-file', '-e', `${sha}:docs/RELEASES.md`], {
        cwd: ROOT,
        stdio: 'pipe',
      });
    } catch {
      console.error(`verdict-gate: ${sha} has no docs/RELEASES.md; nothing to read.`);
      process.exit(1);
    }
  }

  const entry = newestEntry(readFileSync(join(ROOT, 'docs/RELEASES.md'), 'utf8'));
  const id = verdictIdOf(entry);
  const version = versionOf(entry) || 'the newest entry';

  // (2026-12-28, reviewer item 3) THE NOTE MUST BE THE RELEASE THAT SHIPPED. A gate
  // that reads the newest entry passes on a STALE note: leave 5.17.370's entry at
  // the top of RELEASES.md, with its verdict id, and every push after it is green
  // while the bytes that shipped are 5.17.375's. The shell's own VERSION is the
  // release that is actually on main, so the two must be the same version.
  const shell = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const shellVersion = (shell.match(/const VERSION = 'nur-al-dhikr-(v[\d.]+)'/) || [])[1] || '';
  if (!shellVersion) {
    console.error('verdict-gate: sw.js carries no VERSION string; nothing to tie the note to.');
    process.exit(1);
  }
  if (version !== shellVersion) {
    console.error(
      `verdict-gate: the newest release note is ${version} but the shell at this head is ${shellVersion}.`
    );
    console.error('verdict-gate: a note for an older release cites a verdict for bytes that are');
    console.error('verdict-gate: no longer shipping. Add the entry for the release at this head.');
    process.exit(1);
  }

  if (!id) {
    console.error(`verdict-gate: ${version} carries no "Reviewed before the merge: <id>" line.`);
    console.error('verdict-gate: main receives a release only when the note names the message the');
    console.error('verdict arrived in, so the person holding that message can look it up.');
    process.exit(1);
  }
  // THE REFERENCE MUST RESOLVE. Shape was all this used to check, and a hand-typed id in the
  // right shape passed it while naming nothing.
  let records = [];
  try {
    records = verdictRecords(readFileSync(join(ROOT, 'docs', 'VERDICTS.md'), 'utf8'));
  } catch {
    console.error('verdict-gate: docs/VERDICTS.md is missing; the id cannot be resolved.');
    process.exit(1);
  }
  const record = records.find((row) => row.id === id);
  if (!record) {
    console.error(
      `verdict-gate: ${version} cites ${id}, and no verdict with that id was received.`
    );
    console.error('verdict-gate: an id is a name for a message that exists. Add the row when the');
    console.error('verdict is received, or correct the id to the one the send returned.');
    process.exit(1);
  }
  // AND IT MUST BE A VERDICT ABOUT THIS LINE OF WORK: the head it was given on has to be in this
  // commit's history, so a verdict for an abandoned branch cannot certify a release.
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', record.head, 'HEAD'], {
      cwd: ROOT,
      stdio: 'pipe',
    });
  } catch {
    console.error(
      `verdict-gate: ${id} was given on ${record.head}, which is not in this head's history.`
    );
    process.exit(1);
  }
  console.log(`verdict-gate: ${version} cites the verdict it was reviewed under (${id}).`);
  console.log(`verdict-gate: which was given on ${record.head.slice(0, 8)} (${record.verdict}).`);
  console.log(`verdict-gate: and it is the release at this head (sw.js ${shellVersion}).`);
}

if (process.argv[1] && process.argv[1].endsWith('verdict-gate.mjs')) main();
