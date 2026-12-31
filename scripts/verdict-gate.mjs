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
import { readFileSync, writeFileSync } from 'node:fs';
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

/**
 * (2026-12-31, Main, after the reviewer killed the path allowlist) THE FILES A RELEASE CARRIES, EACH
 * WITH THE TEST IT HAS TO PASS RATHER THAN WITH ITS NAME ON A LIST. A marker is proven by
 * normalisation: take the parent's file, put the new version where the old one was, and it must come
 * out byte-identical. A doc row is proven by gaining lines and losing none. A generated file is not
 * judged at all - it is re-derived, because a hand-edited hash table passes every path test ever
 * written and fails regeneration.
 */
export const MARKER_FILES = new Set([
  // data/manifest.json is generated, not a marker: its hashes move whenever whats-new.json moves,
  // which is a real change and not a version string. Test 2 re-derives it, and a test that refuses
  // the honest release is as broken as one that passes the dishonest one.
  'js/core/config.js',
  'manifest.json',
  'package-lock.json',
  'package.json',
  'sw.js',
]);
export const DOC_FILES = new Set([
  'CHANGELOG.md',
  'docs/BACKLOG.md',
  'docs/RELEASES.md',
  'docs/VERDICTS.md',
]);
export const GENERATED_FILES = {
  'data/manifest.json': ['scripts/data-manifest.mjs', '--write'],
  'data/whats-new.json': ['scripts/whats-new.mjs', '--write'],
  'tests/app-shell-hashes.json': ['scripts/snapshot-shell.mjs'],
};

/** The parent's text with the old version put where the new one goes. Anything else survives. */
export function normalisedParent(parentText, oldVersion, newVersion) {
  if (!oldVersion || !newVersion || oldVersion === newVersion) return parentText;
  return parentText.split(oldVersion).join(newVersion);
}

/** Test 1: is this file's whole change the version string, or is it wearing a version bump? */
export function isVersionBump(parentText, tipText, oldVersion, newVersion) {
  return normalisedParent(parentText, oldVersion, newVersion) === tipText;
}

/**
 * Test 3: a docs file may gain lines and may replace a heading (the release heading is the one
 * permitted replacement). It may not lose a line, and an edit in place survives only if the old line
 * is still there afterwards.
 */
/**
 * (2026-12-31, the reviewer) TWO NAMED LINES, NOT TWO EXEMPT FILES. A release commit legitimately
 * replaces CHANGELOG.md's heading line and docs/RELEASES.md's "## v" line. Naming the lines keeps
 * this a rule about lines; exempting the files would let a release rewrite any of their rows.
 */
const HEADING_EXCEPTION = {
  'CHANGELOG.md': /^## /,
  'docs/RELEASES.md': /^## v/,
};

/**
 * (2026-12-31) PRETTIER PADS TABLES. Adding one row to docs/VERDICTS.md rewrites the padding of every
 * other row, so a byte comparison calls a pure addition a rewrite. Compare the words instead of the
 * column widths: a changed cell still differs, and a padded one does not.
 */
export function sameLine(left, right) {
  // A markdown table's rule row is dashes whose count follows the widest cell, so padding it is not
  // an edit either.
  const rule = /^\|[\s:|-]+\|$/;
  if (rule.test(left.trim()) && rule.test(right.trim())) return true;
  return left.replace(/\s+/g, ' ').trim() === right.replace(/\s+/g, ' ').trim();
}

export function gainsOnly(parentText, tipText, oldVersion, newVersion, file = '') {
  const parent = parentText.split('\n');
  let at = 0;
  let headings = 0;
  let sawHeading = false;
  for (const line of tipText.split('\n')) {
    // A parent line matches as it stands, or with the version moved on it - docs/BACKLOG.md states
    // the version the tree is on. It does NOT match after the version is rewritten inside an older
    // heading, which is what normalising the whole file would do to every past release title.
    if (
      at < parent.length &&
      (sameLine(line, parent[at]) ||
        sameLine(line, normalisedParent(parent[at], oldVersion, newVersion)))
    ) {
      // (2026-12-31, the reviewer) THE FLAG IS SET HERE OR NOWHERE. It used to be set in a branch
      // after this one, which this `continue` made unreachable, so `sawHeading` was only ever set by
      // the exception itself - and in the real file the newest entry is prepended above the preamble,
      // so the first heading that aligns with a parent heading is the parent's own newest one. It
      // matched normally, the flag stayed false, and the relabelled old heading was consumed by the
      // exception. Set it on the matched parent heading, before the continue.
      if (HEADING_EXCEPTION[file]?.test(parent[at])) sawHeading = true;
      at += 1;
      continue;
    }
    // (2026-12-31, the reviewer's fifth mutant) THE EXCEPTION IS FOR THE NEWEST ENTRY ONLY. Fired at
    // any position, it let a release commit relabel a shipped note - "## v5.17.402" rewritten to
    // "## v5.17.902" passed, so the record of 5.17.402 could be made to say anything. It may fire
    // once, on the first heading in the file, before any heading has been walked past.
    const exception = HEADING_EXCEPTION[file];
    if (
      at < parent.length &&
      !sawHeading &&
      exception &&
      exception.test(parent[at]) &&
      exception.test(line)
    ) {
      at += 1;
      headings += 1;
      sawHeading = true;
      continue;
    }
  }
  return { ok: at >= parent.length, headings };
}

/**
 * Test 4: a NO on main is a real state and repaired-forward is a legitimate one. What must not happen
 * is a NO becoming furniture - printed on line eleven of a green log and unread within two releases.
 * Every NO whose commit is an ancestor of origin/main must be named in a release note as
 * `Repaired forward: <sha> (NO <id>)`. The ledger is the note itself: once named, never again.
 */
export function openNoRows(records, releasesMarkdown, isOnMain) {
  return records.filter((row) => {
    if (!/^NO\b/i.test(row.verdict)) return false;
    if (!isOnMain(row.head)) return false;
    return !releasesMarkdown.includes(`Repaired forward: ${row.head} (NO ${row.id})`);
  });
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
  // (2026-12-31, Main) YES IS REQUIRED FOR THE HEAD THE RELEASE CITES. A row is not a verdict, and a
  // release that cites a NO row would satisfy every check below - which is how a refusal becomes a
  // citation. One id can now carry more than one row, because a release commit is recorded under the
  // verdict that covered it, so prefer the YES row for this id.
  const cited = records.filter((row) => row.id === id);
  const record = cited.find((row) => /^YES/i.test(row.verdict));
  if (!record) {
    console.error(
      `verdict-gate: ${version} cites ${id}, and no YES verdict with that id was received.`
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
  /**
   * (2026-12-31, the reviewer proved it on main) THE GATE NEVER ASKED WHAT HAD JOINED THE BRANCH
   * SINCE THE VERDICT. b0386475 - the commit that scoped the fast leg's format piece - sat between
   * the verdicted head c306907b and the release 330fd22d, reached main unreviewed, and this gate was
   * green the whole way: it checked that the cited head was an ancestor, not that everything after
   * it had been reviewed too. Disclosure in the release note is not review.
   *
   * Every commit between the verdicted head and this one must itself be verdicted, and the check
   * NAMES the ones that are not, because a refusal that says "unreviewed commits" gets argued with.
   */
  let between = [];
  try {
    between = execFileSync('git', ['rev-list', '--reverse', `${record.head}..HEAD`], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
  } catch {
    console.error('verdict-gate: could not list the commits between the verdicted head and HEAD.');
    process.exit(1);
  }
  const verdicted = new Set(records.map((row) => row.head));

  /**
   * (2026-12-31, the reviewer's mutant) A PATH LIST IS A CLAIM ABOUT WHERE A CHANGE LIVES, NOT ABOUT
   * WHAT IT DOES. The first version of this exemption allowed any tip whose files were among the
   * twelve a release carries. The reviewer built the mutant that kills it: docs/RELEASES.md,
   * docs/VERDICTS.md and sw.js, where the sw.js diff is the version bump PLUS one line - the shell
   * cache going from `${VERSION}-shell` to a literal, which serves a reader a stale shell after an
   * update. Twelve paths, green, exit 0.
   *
   * So the exemption is POSITIONAL FIRST and PROVEN SECOND. The tip is the release commit and needs
   * no row of its own - it cannot have one, since a row for its sha is written after the sha exists.
   * What it must do is survive the three mechanical tests above, and when it passes this says
   * "exempt", never "verdicted": a gate that reports a verdict that does not exist is the fault this
   * gate was built to end.
   */
  const tip = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const tipParent = `${tip}^`;
  const show = (rev, file) =>
    execFileSync('git', ['show', `${rev}:${file}`], { cwd: ROOT, encoding: 'utf8' });
  const versionAt = (rev) => {
    try {
      // The bare version, not the quoted literal and not the v-prefixed one: it sits inside
      // 'nur-al-dhikr-v5.17.403', and the replacement has to land on the number.
      return (show(rev, 'sw.js').match(/const VERSION = 'nur-al-dhikr-v([\d.]+)'/) || [])[1] || '';
    } catch {
      return '';
    }
  };
  const tipVersion = versionAt(tip);
  const parentVersion = versionAt(tipParent);
  let tipFiles = [];
  try {
    tipFiles = execFileSync('git', ['diff', '--name-only', tipParent, tip], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
  } catch {
    tipFiles = [];
  }
  const problems = [];
  for (const file of tipFiles) {
    if (MARKER_FILES.has(file)) {
      if (!isVersionBump(show(tipParent, file), show(tip, file), parentVersion, tipVersion)) {
        problems.push(`${file} changes more than the version string`);
      }
    } else if (DOC_FILES.has(file)) {
      if (!gainsOnly(show(tipParent, file), show(tip, file), parentVersion, tipVersion, file).ok) {
        problems.push(`${file} loses or rewrites a line instead of gaining one`);
      }
    } else if (!GENERATED_FILES[file]) {
      problems.push(`${file} is not a file a release carries`);
    }
  }
  // (2026-12-31, the reviewer) RECORD EVERY GENERATED FILE'S BLOB HASH BEFORE RUNNING ANY GENERATOR,
  // AND COMPARE AGAINST THE RECORDED HASHES AFTERWARDS. Checking a file straight after its own
  // generator is safety by alphabetical accident: git lists data/manifest.json before
  // data/whats-new.json, so the manifest was compared before the whats-new generator could rewrite
  // it, and in the other order a hand-edited manifest would be laundered by a generator that had
  // already rewritten what it hashes. Order stops mattering when the comparison is against pre-run
  // bytes, and a blob hash is the one line that gives it.
  const generatedTouched = tipFiles.filter((path) => GENERATED_FILES[path]);
  const blobBefore = new Map();
  const hashOf = (file) =>
    execFileSync('git', ['hash-object', file], { cwd: ROOT, encoding: 'utf8' }).trim();
  for (const file of generatedTouched) {
    try {
      blobBefore.set(file, hashOf(file));
    } catch {
      problems.push(`${file} is listed as generated but is not on disk`);
    }
  }
  for (const file of generatedTouched) {
    try {
      execFileSync(process.execPath, GENERATED_FILES[file], { cwd: ROOT, stdio: 'pipe' });
    } catch {
      problems.push(`${file}: its generator did not run`);
    }
  }
  for (const file of generatedTouched) {
    const before = blobBefore.get(file);
    if (!before) continue;
    let after = '';
    try {
      after = hashOf(file);
    } catch {
      problems.push(`${file} disappeared when its generator ran`);
      continue;
    }
    if (after === before) continue;
    problems.push(`${file} is not what its generator writes`);
    try {
      writeFileSync(
        join(ROOT, file),
        execFileSync('git', ['cat-file', 'blob', before], { cwd: ROOT })
      );
    } catch {
      console.error(`verdict-gate: could not restore ${file} after the regeneration test.`);
    }
  }
  const tipIsRelease =
    tipFiles.length > 0 && tipVersion !== '' && tipVersion !== parentVersion && !problems.length;

  // Every OTHER commit between the verdicted head and the tip needs a row of its own.
  const unreviewed = between.filter((sha) => !verdicted.has(sha) && !(sha === tip && tipIsRelease));
  if (unreviewed.length) {
    console.error(
      `verdict-gate: ${unreviewed.length} commit(s) between the verdicted head ${record.head.slice(0, 8)} and this head were never verdicted:`
    );
    for (const sha of unreviewed) {
      let subject = '';
      try {
        subject = execFileSync('git', ['log', '-1', '--format=%s', sha], {
          cwd: ROOT,
          encoding: 'utf8',
        }).trim();
      } catch {
        subject = '(subject unavailable)';
      }
      console.error(`verdict-gate:   ${sha.slice(0, 8)} ${subject}`);
    }
    if (!tipIsRelease && problems.length) {
      console.error('verdict-gate: the tip is not a release commit, for these reasons:');
      for (const problem of problems) console.error(`verdict-gate:   ${problem}`);
    }
    console.error('verdict-gate: a release sits on reviewed commits only. Get these reviewed, or');
    console.error('verdict-gate: fold them into the head the verdict was given on.');
    process.exit(1);
  }

  /**
   * (2026-12-31, the reviewer's third answer) THE RANGE PROBLEM. Measured from the verdicted head to
   * the tip, a NO that shipped inside the last release is never in range - b0386475 is an ancestor of
   * the release that carried it - so the rule would fire never while looking like a rule. Measure
   * against origin/main.
   */
  const releasesMarkdown = readFileSync(join(ROOT, 'docs/RELEASES.md'), 'utf8');
  let mainTip = '';
  try {
    mainTip = execFileSync('git', ['rev-parse', 'origin/main'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim();
  } catch {
    console.error('verdict-gate: no origin/main to measure the NO rows against.');
    console.error('verdict-gate: fetch it, or the open-NO check cannot tell what shipped.');
    process.exit(1);
  }
  const onMain = (sha) => {
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', sha, mainTip], {
        cwd: ROOT,
        stdio: 'pipe',
      });
      return true;
    } catch {
      return false;
    }
  };
  const noOnMain = records.filter((row) => /^NO\b/i.test(row.verdict) && onMain(row.head));
  const openNo = openNoRows(records, releasesMarkdown, onMain);
  if (openNo.length) {
    for (const row of openNo) {
      console.error(
        `verdict-gate:   ${row.head.slice(0, 8)} is on main under NO ${row.id}, and no release note names the repair.`
      );
    }
    console.error('verdict-gate: add to the newest release entry, exactly:');
    for (const row of openNo) {
      console.error(`verdict-gate:   Repaired forward: ${row.head} (NO ${row.id})`);
    }
    console.error('verdict-gate: a NO that is never named is a NO nobody reads.');
    process.exit(1);
  }
  // A check that prints nothing when it passes cannot be told from one that did not run.
  console.log(
    `verdict-gate: NO rows on main: ${noOnMain.length}, every one of them named as repaired forward.`
  );

  const others = between.filter((sha) => sha !== tip);
  if (others.length) {
    console.log(
      `verdict-gate: the ${others.length} commit(s) between ${record.head.slice(0, 8)} and the tip are each verdicted (${others
        .map((sha) => sha.slice(0, 8))
        .join(', ')}).`
    );
  }
  if (tipIsRelease) {
    console.log(
      `verdict-gate: the tip ${tip.slice(0, 8)} is a release commit and is exempt from needing a verdict of its own.`
    );
  }

  console.log(`verdict-gate: ${version} cites the verdict it was reviewed under (${id}).`);
  console.log(`verdict-gate: which was given on ${record.head.slice(0, 8)} (${record.verdict}).`);
  console.log(`verdict-gate: and it is the release at this head (sw.js ${shellVersion}).`);
}

if (process.argv[1] && process.argv[1].endsWith('verdict-gate.mjs')) main();
