/**
 * scripts/releases-version-guard.mjs — a cited version must be a recorded one.
 *
 * docs/RELEASES.md is the record of what shipped, and a reader uses it that way.
 * A code comment or a document that cites a 5.17 release is a claim that the
 * release exists, so every cited version needs either a `## v5.17.NNN` heading in
 * that file or a line saying it was never published. The file lost 345, 346, 373,
 * 378 and 379 before this existed: nothing asked whether a citation had an entry,
 * so nothing noticed, and the file stopped being the record a reader would use.
 *
 * WHAT IS SCANNED: .md, .js, .mjs, .json, .kt, .txt, .css and .html under the
 * root, minus .git, node_modules, evidence and test-results. docs/RELEASES.md
 * itself is the record: it is read for headings and never-published lines, never
 * scanned for citations.
 *
 * WHAT IS OUT OF SCOPE, deliberately: a release cut on a branch that has not
 * merged. The guard reads the tree it runs on, so a version cited only on a
 * review branch is invisible here until it lands - and landing is the moment the
 * entry is owed anyway.
 *
 * TWO LISTS, TWO DIFFERENT KINDS OF THING.
 *
 * A never-published line is a ruling: the version did not ship, and the record
 * says so in a sentence. It belongs in docs/RELEASES.md itself, because it is a
 * fact about the release history that a reader needs.
 *
 * The baseline (scripts/releases-version-baseline.json) is a debt: the version
 * did ship and the record has no entry for it. It may only shrink. An id is
 * removed when the entry is written, and the guard fails on a baseline version
 * that has gained an entry, so an exemption cannot outlive the gap it excuses.
 * An id is added only by a ruling, never to quiet a new citation.
 *
 * THE SHAPE THIS GUARD CANNOT SEE: AN ENTRY THAT OVERCLAIMS WHAT A LATER ENTRY
 * THEN DELIVERS. Both versions exist, both have entries, and the contradiction is
 * inside the record rather than a gap in it. Two pairs have been ruled on and are
 * pinned here so the next person reads the reasoning instead of re-litigating it:
 *
 *   - 5.17.379 said the page carried the surah's name and the basmala; 5.17.380
 *     found both missing on the first page of every surah and drew them. 379 was
 *     corrected to claim the band and the spread pairing, and to name 380 for the
 *     name and the basmala.
 *   - 5.17.349 said every waqf and pause mark appeared; 5.17.350 found 708 places
 *     still dropped, 505 of them at a line break, plus the words of As-Saffat 130
 *     on page 451. 349 was corrected to the marks inside a line and to name 350.
 *
 * A checker for this shape would have to read meaning rather than strings:
 * keyword overlap across 490 entries flags dozens of legitimate pairs ("search
 * was missing words" beside a later search fix) and would be switched off within
 * a week. A check that gets switched off is worse than none, because it teaches
 * everyone that checks are noise. So the list is ruled pairs, not a heuristic,
 * and a new pair is added by a ruling.
 *
 * A CITATION PATTERN THAT MATCHES NOTHING IS THE FAILURE THIS GUARD EXISTS FOR.
 * It happened twice here. The second pattern ended `(?![\d.])`, which excludes a
 * following full stop, so a citation that ended a sentence was invisible. The
 * lookahead now refuses a following digit, and a following dot only when a digit
 * comes after it - the case it was written for, a longer dotted number.
 * The first version of this file anchored the citation pattern with a word
 * boundary, and a version written with a leading v has no word boundary between
 * the v and the 5, so it matched nothing and the live check passed vacuously over
 * 368 versions. A fixture test caught it. The same fault as a release record with
 * gaps in it: a check that reports nothing because it looked for nothing.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Every citation of a 5.17 release in the scanned tree. */
const CITED = /(?<![\d.])v?(5\.17\.\d{1,3})(?!\d)(?!\.\d)/g;

/** A release heading, with or without the leading v. */
const HEADING = /^##\s+v?(\d+\.\d+\.\d+)\b/gm;

/** The sentence that makes a version a ruling rather than a gap. */
const NEVER_PUBLISHED = /No (\d+\.\d+\.\d+) was ever published/g;

// '.yml' and '.yaml' are here because CI config cites versions and nothing else
// reads it: a release named in a workflow would have been invisible to this guard.
const SCANNED_EXTENSIONS = [
  '.md',
  '.js',
  '.mjs',
  '.json',
  '.kt',
  '.txt',
  '.css',
  '.html',
  '.yml',
  '.yaml',
];

/**
 * JSON is scanned only when it is small enough to be prose about the project
 * rather than content the project ships. The corpus files run to megabytes and a
 * version number inside one of them is data, not a citation; scanning them cost
 * twenty seconds of test time to find nothing. Measured on the full tree: 21 s
 * wall against 0.5 s user, so the wall time is the volume, not the walk - do not
 * "optimise" it by narrowing what is scanned.
 */
const MAX_JSON_BYTES = 64 * 1024;
const SKIPPED_DIRECTORIES = new Set(['.git', 'node_modules', 'evidence', 'test-results']);
const SKIPPED_FILES = new Set(['docs/RELEASES.md']);

export const BASELINE_PATH = 'scripts/releases-version-baseline.json';

/** The record itself: entries, duplicate entries, and the versions it rules out. */
export function readRecord(root) {
  const text = readFileSync(join(root, 'docs/RELEASES.md'), 'utf8');
  const headings = new Set();
  const duplicates = [];
  for (const match of text.matchAll(HEADING)) {
    if (headings.has(match[1])) duplicates.push(match[1]);
    headings.add(match[1]);
  }
  const neverPublished = new Set();
  for (const match of text.matchAll(NEVER_PUBLISHED)) neverPublished.add(match[1]);
  return { headings, neverPublished, duplicates };
}

/** The baseline of cited-and-missing versions, as a set. */
export function readBaseline(root) {
  const data = JSON.parse(readFileSync(join(root, BASELINE_PATH), 'utf8'));
  if (!Array.isArray(data.versions)) throw new Error(`${BASELINE_PATH} has no versions array`);
  return new Set(data.versions);
}

function* walk(directory, root) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
      yield* walk(join(directory, entry.name), root);
      continue;
    }
    if (!entry.isFile()) continue;
    if (!SCANNED_EXTENSIONS.some((extension) => entry.name.endsWith(extension))) continue;
    const path = join(directory, entry.name);
    if (entry.name.endsWith('.json') && statSync(path).size > MAX_JSON_BYTES) continue;
    const key = relative(root, path).split(sep).join('/');
    if (SKIPPED_FILES.has(key)) continue;
    yield { path, key };
  }
}

/**
 * Every version the tree cites, with the files that cite it.
 *
 * A file named after the version it cites is still scanned: the name is evidence
 * that the version existed, not evidence that the record has an entry for it.
 */
export function collectCitedVersions(root) {
  const cited = new Map();
  for (const { path, key } of walk(root, root)) {
    let text;
    try {
      text = readFileSync(path, 'utf8');
    } catch {
      continue;
    }
    for (const match of text.matchAll(CITED)) {
      const version = match[1];
      if (!cited.has(version)) cited.set(version, new Set());
      cited.get(version).add(key);
    }
  }
  return cited;
}

/** The audit: which cited versions have no entry and no ruling. */
export function auditCitedVersions(root) {
  const { headings, neverPublished, duplicates } = readRecord(root);
  const cited = collectCitedVersions(root);
  const missing = [];
  for (const [version, files] of cited) {
    if (headings.has(version) || neverPublished.has(version)) continue;
    missing.push({ version, files: [...files].sort() });
  }
  missing.sort(compareVersions);
  return { missing, headings, neverPublished, duplicates, cited: cited.size };
}

/**
 * The baseline judgement.
 *
 * `added` are versions cited with no entry that the baseline does not excuse:
 * each one is a new gap and fails the guard.
 *
 * `resolved` are baseline versions that no longer need the exemption, because the
 * record now has an entry for them or nothing cites them any more. Each one is a
 * stale exemption and also fails, so writing the entry and deleting the id happen
 * together.
 */
export function judgeBaseline({ missing, headings = new Set() }, baseline) {
  const missingVersions = new Set(missing.map((entry) => entry.version));
  const added = [...missingVersions]
    .filter((version) => !baseline.has(version))
    .sort(compareVersions);
  const resolved = [...baseline]
    .filter((version) => !missingVersions.has(version) || headings.has(version))
    .sort(compareVersions);
  return { added, resolved };
}

function compareVersions(a, b) {
  const left = (typeof a === 'string' ? a : a.version).split('.').map(Number);
  const right = (typeof b === 'string' ? b : b.version).split('.').map(Number);
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

/** True when the path exists as a file. */
export function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/**
 * The command line.
 *
 * This file shipped with no entry point at all: every function was exported and
 * nothing ran them, so `node scripts/releases-version-guard.mjs` printed nothing
 * and exited 0. A guard that runs nothing reports success for the same reason a
 * broken page does - nothing asked it a question. The tests passed against the
 * exported functions the whole time, which is how a library with a test comes to
 * be mistaken for a gate.
 *
 * Run from the fast leg and from CI, it exits 1 on a new gap, on a stale
 * exemption, and on a duplicate release entry. `--root <dir>` audits another
 * tree, which is how the tests drive the failure path on a fixture instead of on
 * us.
 */
const invokedDirectly = process.argv[1] && /releases-version-guard\.mjs$/.test(process.argv[1]);

if (invokedDirectly) {
  const rootFlag = process.argv.indexOf('--root');
  const root =
    rootFlag === -1
      ? join(dirname(fileURLToPath(import.meta.url)), '..')
      : process.argv[rootFlag + 1];
  const audit = auditCitedVersions(root);
  const baseline = readBaseline(root);
  const { added, resolved } = judgeBaseline(audit, baseline);
  const filesByVersion = new Map(audit.missing.map((entry) => [entry.version, entry.files]));
  const failures = [];

  for (const version of added) {
    const files = (filesByVersion.get(version) ?? []).join(', ');
    failures.push(
      `${version} is cited in ${files} and docs/RELEASES.md has no entry for it and no "No ${version} was ever published" line. Write the entry, or add it to the baseline by a ruling.`
    );
  }
  for (const version of resolved) {
    failures.push(
      `${version} is in the baseline and no longer needs the exemption - the record now has an entry for it, or nothing cites it any more. Delete the id in the same change that wrote the entry.`
    );
  }
  for (const version of audit.duplicates) {
    failures.push(`docs/RELEASES.md has more than one entry for ${version}.`);
  }

  if (failures.length) {
    for (const line of failures) console.error(`releases-version-guard: ${line}`);
    console.error(
      `releases-version-guard: FAILED (${failures.length}). ${audit.cited} cited versions, ${baseline.size} baseline ids.`
    );
    process.exit(1);
  }
  console.log(
    `releases-version-guard: pass - ${audit.cited} cited versions, ${baseline.size} baseline ids (the list may only shrink; a new id needs a ruling), every citation recorded or ruled out.`
  );
}
