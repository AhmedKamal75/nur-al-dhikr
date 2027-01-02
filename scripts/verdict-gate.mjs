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
import { GENERATORS, MARKERS } from './bump-version.mjs';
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
  /**
   * (2027-01-02, Main) A ROW COUNTS ONLY ABOVE `## Voided`. The section below that heading is what
   * the record says it no longer stands behind, and this parsed the whole file, so a row under it
   * counted exactly like a row above it: a verdict placed in the voided section could cover a head,
   * and the one row that sat there - 8936a263's - was read as a live row for a release citation
   * while the file said it was voided. The heading is the record's own statement of what counts, so
   * the parse stops there. Nothing is deleted: the section stays, and its rows simply stop being
   * citations.
   */
  const lines = markdown.split('\n');
  const voidedAt = lines.findIndex((line) => line.trim() === '## Voided');
  for (const line of lines.slice(0, voidedAt === -1 ? lines.length : voidedAt)) {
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

/**
 * (2026-12-31, the reviewer's fourth ask) WHICH COMMIT IS THE RELEASE, WHEN THE TIP IS A MERGE.
 * Returns the commit whose diff is the release, whether the tip is a merge, and anything the merge
 * adds of its own. Exported so a test can construct a merge in a throwaway repository and assert
 * this answers with the second parent - the property a refactor to a first-parent diff would break
 * silently, because a first-parent diff produces a plausible answer rather than an error.
 */
/**
 * (2026-12-31, Main) THE RECORD-ONLY COMMIT. A commit whose diff from a verdicted head touches only
 * docs/ and which carries a `Verdict: <id>` trailer naming that verdict is covered by it: the record
 * is what the commit is recording, and the bytes that ship are the bytes that were reviewed. This is
 * the rule that was used by hand at 6ef9c084 - the reviewer verdicted 9710ba68, a commit changed
 * three lines of docs/RELEASES.md, the reviewer confirmed the tree diff, and main moved - written
 * down so the gate can apply it instead of refusing every ordinary commit that follows a release.
 *
 * WHAT IT DOES NOT ALLOW: a commit that changes anything outside docs/. The diff from the cited head
 * is computed and every file in it is checked, so a code change cannot ride in on a record commit,
 * which is the shape of the fault that cost us 50d3e76b.
 */
/**
 * (2026-12-31) A RELEASE COMMIT IS EXEMPT WHEREVER IT SITS. The gate exempts the release commit only
 * when it is the tip, which was fine while every release was the last thing on main; the moment a
 * commit lands on top of one, the release underneath reads as unverdicted forever. It was verdicted
 * when it was the tip - the release-shape tests were applied to it then - so it is exempt here too.
 * The test is mechanical rather than a prefix match on the subject: the subject says "release: " and
 * the version actually moves, which is the shape a release commit has and a commit that merely
 * calls itself one does not.
 */
export function isReleaseCommit(sha, run) {
  const subject = run(['log', '-1', '--format=%s', sha]).trim();
  /**
   * (2027-01-01, Main) THE RELEASE EXEMPTION FOLLOWS THE COMMIT, NOT THE TIP.
   *
   * A release commit's content does not change when something lands above it, so its exemption must
   * not change either. It was reachable only while the release was the tip, which meant a docs
   * commit on top of one made the release itself unverdicted - a requirement that depends on what
   * lands afterwards, which is the arbitrary shape that produced tonight's confusion.
   *
   * This repo's stamps are titled with the bare version ("5.17.425"), not only "release: ...", so
   * both subjects are recognised. The password this check was written to close is still closed: the
   * subject alone never decides - the commit's own diff against its parent must be bookkeeping, and
   * that is checked below.
   */
  if (!/^(release: |v?\d+\.\d+\.\d+\b)/.test(subject)) return false;
  const versionOf = (rev) => {
    try {
      return (
        (run(['show', `${rev}:sw.js`]).match(/const VERSION = 'nur-al-dhikr-v([\d.]+)'/) ||
          [])[1] || ''
      );
    } catch {
      return '';
    }
  };
  const here = versionOf(sha);
  if (here === '' || here === versionOf(`${sha}^`)) return false;
  // (2026-12-31, the reviewer, measured) "release: " PLUS A MOVING VERSION WAS A PASSWORD. This
  // answered on the subject and the version alone, and the unreviewed filter exempted every commit
  // in the range on that answer. A commit whose message says "release:" and whose version moves,
  // while it carries docs/RELEASES.md, js/app.js and sw.js, was exempted here - while the tip release
  // is refused for exactly that diff. The version is left out of this comment on purpose: the repo's
  // version guard holds every version cited anywhere in the tree to a release entry, and naming one
  // that never shipped makes the guard fire on a comment.
  // So a release commit is exempt only when its OWN diff against its parent is bookkeeping: the
  // same whitelist the tip is held to, applied to the commit rather than to the tip.
  const parentVersion = versionOf(`${sha}^`);
  const showAt = (rev, file) => {
    try {
      return run(['show', `${rev}:${file}`]);
    } catch {
      return '';
    }
  };
  let ownFiles = [];
  try {
    ownFiles = run(['diff', '--name-only', `${sha}^`, sha])
      .split('\n')
      .filter(Boolean);
  } catch {
    return false;
  }
  if (!ownFiles.length) return false;
  for (const file of ownFiles) {
    if (MARKER_FILES.has(file)) {
      if (!isVersionBump(showAt(`${sha}^`, file), showAt(sha, file), parentVersion, here)) {
        return false;
      }
    } else if (DOC_FILES.has(file)) {
      if (!gainsOnly(showAt(`${sha}^`, file), showAt(sha, file), parentVersion, here, file).ok) {
        return false;
      }
    } else if (!GENERATED_FILES[file]) {
      return false;
    }
  }
  return true;
}

/**
 * (2027-01-01, the reviewer) WHAT A RECORD COMMIT MAY WRITE. A record gains lines; it does not delete
 * or rewrite one. This lived inline in the trailer path, so the record-only exemption - which returns
 * before it - never reached the one check that constrains what a record commit writes: a commit whose
 * only diff was deleting a NO row from docs/VERDICTS.md came back covered, and the release then had
 * nothing to name. It is a function now so both paths run it, and neither can be moved above it again
 * without the other failing a test.
 */
export function recordGainsOnlyProblem(sha, files, run) {
  for (const file of files) {
    if (!file.startsWith('docs/') && !DOC_FILES.has(file)) continue;
    const showAt = (rev) => {
      try {
        return run(['show', `${rev}:${file}`]);
      } catch {
        return '';
      }
    };
    const gained = gainsOnly(showAt(`${sha}^`), showAt(sha), '', '', file);
    if (!gained.ok) {
      return { ok: false, why: `${file} loses or rewrites a line instead of gaining one` };
    }
  }
  return null;
}

export function recordOnlyCommit(sha, records, run) {
  /**
   * (2027-01-01, Main) A COMMIT THAT CHANGES ONLY docs/VERDICTS.md NEEDS NO VERDICT.
   *
   * The trailer was only ever how this identified WHICH verdict covered a commit. A record commit
   * releases nothing: its diff is the record, and the classification is the proof - a stronger
   * statement than any field, because it is what the commit actually did rather than what it says.
   * So the diff decides first, and a commit that touches nothing but the record is covered with no
   * trailer at all. A commit that edits the record AND anything else is not record-only and falls
   * through to the trailer path below, which is where a code change cannot ride in.
   *
   * This does not weaken the NO rules: the seen-NO and superseded checks run on the RELEASE path,
   * which does not consult this classification at all.
   */
  const parentCount = run(['rev-list', '--parents', '-n', '1', sha]).trim().split(/\s+/).length - 1;
  if (parentCount > 1) return { ok: false, why: 'a record commit cannot be a merge' };
  const touched = run(['diff', '--name-only', `${sha}^1`, sha])
    .trim()
    .split('\n')
    .filter(Boolean);
  if (touched.length && touched.every((file) => file === 'docs/VERDICTS.md')) {
    // (2027-01-01, the reviewer) THE EXEMPTION RUNS AFTER THE ONE CHECK THAT CONSTRAINS WHAT A RECORD
    // MAY WRITE. Placing it above was a line's position rather than the rule, and it let a commit
    // whose whole diff was deleting a NO row come back covered - the release then had nothing to
    // name. Deleting a row, rewriting a verdict cell, or dropping the header paragraph is refused
    // here, for the same reason it was refused yesterday.
    const refused = recordGainsOnlyProblem(sha, touched, run);
    if (refused) return refused;
    const message = run(['log', '-1', '--format=%B', sha]);
    const ids = [...message.matchAll(/^Verdict:\s*([a-z]+-[A-Za-z0-9]{10,})\s*$/gm)].map(
      (match) => match[1]
    );
    const named =
      ids.find((candidate) =>
        records.some(
          (row) => row.id === candidate && /^YES/i.test(String(row.verdict || '').trim())
        )
      ) ?? ids[0];
    return { ok: true, id: named ?? 'record-only', quote: 'changes only the record' };
  }
  const message = run(['log', '-1', '--format=%B', sha]);
  // (2027-01-01, Main) A RECORD COMMIT RECORDS VERDICTS IN THE PLURAL. This read the FIRST Verdict
  // trailer, so a commit carrying a NO and a YES was decided by whichever came first - an ordered
  // field standing in for the whole meaning of a commit, which is a hand list in disguise. Every
  // trailer is read and the commit is a valid row commit when at least one of them is a YES for a
  // head at or below it. The NO trailers on it are history being written down.
  const trailers = [...message.matchAll(/^Verdict:\s*([a-z]+-[A-Za-z0-9]{10,})\s*$/gm)].map(
    (match) => match[1]
  );
  if (!trailers.length) return { ok: false, why: 'no "Verdict: <id>" trailer' };
  const id =
    trailers.find((candidate) =>
      records.some((row) => row.id === candidate && /^YES/i.test(String(row.verdict || '').trim()))
    ) ?? trailers[0];
  const rows = records.filter((row) => row.id === id);
  if (!rows.length) return { ok: false, why: `${id} has no row in docs/VERDICTS.md` };
  for (const row of rows) {
    let ancestor = true;
    try {
      run(['merge-base', '--is-ancestor', row.head, sha]);
    } catch {
      ancestor = false;
    }
    if (!ancestor) continue;
    /**
     * (2027-01-01, Main) A COMMIT IS WHAT IT CHANGED, SO A RECORD COMMIT IS MEASURED AGAINST ITS OWN
     * PARENT. This walked back to the last pure stamp, which conflated "what this commit did" with
     * "what has landed since the last release" - so a docs-only row commit was refused for files a
     * merge below it had brought, and no trailer could cover it. The anti-smuggle property is
     * unchanged and is proven separately: a row commit that also edits a code file is still refused,
     * because its own parent's diff contains that file.
     */
    // (2027-01-01, Main) A RECORD COMMIT THAT IS ALSO A MERGE IS REFUSED OUTRIGHT. Measured against
    // its first parent, a file introduced through the second parent never appears in the path list;
    // the coverage loop still catches the commit, but knowing about a hole is not the same as closing
    // it. This workflow produces merges - one was made when main moved under the release branch - so
    // the shape is reachable rather than theoretical.
    const parentCount =
      run(['rev-list', '--parents', '-n', '1', sha]).trim().split(/\s+/).length - 1;
    if (parentCount > 1) {
      return { ok: false, why: 'a record commit cannot be a merge' };
    }
    const from = `${sha}^1`;
    const files = run(['diff', '--name-only', from, sha]).trim().split('\n').filter(Boolean);
    const outside = files.filter((file) => !file.startsWith('docs/'));
    if (outside.length) {
      return {
        ok: false,
        why: `${id} covers ${row.head.slice(0, 8)}, but this commit also changes ${outside.join(', ')}`,
      };
    }
    /**
     * (2026-12-31, the reviewer) THE DOCS SCOPE CONTAINS THE READER-FACING TEXT. docs/RELEASES.md is
     * the release note and the app's card is generated from it, so "touches only docs/" includes the
     * file whose words a reader sees - and this morning's fault was a release note that said
     * something untrue. So the record commit must carry the row where the reviewer's confirmation of
     * the TEXT lands, not only the trailer: the diff has to touch docs/VERDICTS.md, because the
     * gate can check paths and a person has to check meaning, and this is where that person's word
     * is written down.
     */
    if (!files.includes('docs/VERDICTS.md')) {
      return {
        ok: false,
        why: `a record commit must carry the reviewer's confirmation of the text in docs/VERDICTS.md`,
      };
    }
    /**
     * (2026-12-31, the reviewer) A TRAILER MUST NOT RESURRECT A SUPERSEDED YES. Rows accumulate, so an
     * older YES on an ancestor still resolves - and a docs commit could then ride a verdict that a
     * later head on the same line has since taken a NO on. Any NO row whose head is a descendant of
     * the cited head and an ancestor of this commit refuses the trailer.
     */
    // (2027-01-01, Main) THE ANTI-RESURRECTION RULE DOES NOT RUN ON A RECORD COMMIT. Recording a NO
    // is not releasing anything, and applying the rule here refused the very commit that wrote a NO
    // down beside the YES that replaced it. The rule itself lives on the release path below, which is
    // where an approval is spent.
    const cited = String(row.verdict || '').trim();
    // (2026-12-31, the reviewer) THE TRAILER PATH DID NOT RUN THE QUOTE RULE. quoteProblem was
    // applied to the release note's row and to nothing else, so row 67's own sentence - the one
    // this whole day was about - passed here and failed there. A citation of a paraphrase is a
    // citation of nothing, so the row is checked before it is cited.
    const badQuote = quoteProblem(row);
    if (badQuote) {
      return { ok: false, why: `${id}'s row is a paraphrase, not a quote: ${badQuote}` };
    }
    // (2026-12-31, the reviewer) AND A ROW THAT ITSELF SAYS NO IS NOT "SUPERSEDED" BY A LATER ONE.
    // The old message sent the next reader looking for a head that does not exist.
    if (/^NO\b/i.test(cited) || row.no === true) {
      return { ok: false, why: `${id} is a NO, not a YES, and cannot cover anything` };
    }
    // (2026-12-31, the reviewer) THE RECORD PATH COULD REWRITE A SHIPPED LINE. The tip path refuses a
    // docs change that loses or rewrites a line; this path checked only that paths start with docs/
    // and that docs/VERDICTS.md was touched, so a record commit could change the shipped title and
    // be blessed. Same rule here: a record gains lines, it does not rewrite them.
    let recordFiles = [];
    try {
      recordFiles = run(['diff', '--name-only', `${sha}^`, sha])
        .split('\n')
        .filter(Boolean);
    } catch {
      recordFiles = [];
    }
    const refused = recordGainsOnlyProblem(sha, recordFiles, run);
    if (refused) return refused;
    return { ok: true, id, head: row.head, files, quote: cited };
  }
  return { ok: false, why: `${id}'s head is not an ancestor of this commit` };
}

export function releaseCommitFor(
  tip,
  run = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' })
) {
  const parents = run(['rev-list', '--parents', '-n', '1', tip]).trim().split(' ').slice(1);
  if (parents.length < 2) return { releaseTip: tip, isMerge: false, own: [] };
  const releaseTip = parents[1];
  // A change the merge invented appears in BOTH first-parent diffs; a change that came from either
  // side appears in only one. So the merge's own work is the intersection, not the difference
  // against the release commit - the latter would flag work that landed on main while the release
  // was in review, which is not the merge's doing.
  const side = (parent) =>
    new Set(run(['diff', '--name-only', parent, tip]).trim().split('\n').filter(Boolean));
  const fromFirst = side(parents[0]);
  const fromSecond = side(releaseTip);
  const own = [...fromFirst].filter((file) => fromSecond.has(file));
  // (2027-01-01, Main) A MERGE MAY LAND A VERDICTED HEAD WHEN ITS OWN CHANGES ARE THE RECORD ONLY.
  // The rule was "a merge may only land a verdicted release, not add to it", which deadlocked the
  // repo: main moves every few minutes, so no verdicted branch can fast-forward, and the only other
  // route - rebasing - throws away the verdict it was given. A merge whose own work is
  // docs/VERDICTS.md is the record-only principle applied to the merge path: the rows the branch
  // earned, appended where main's conflict left them.
  //
  // WHAT THIS DOES NOT SAY: that the merged tree is verified. The branch was verdicted against the
  // main of its own day and main has moved under it, so each half is verified and the combination
  // is not. CI MUST RUN ON THE MERGE COMMIT BEFORE ANYTHING IS RELEASED FROM IT.
  // A merge that adds NOTHING of its own is confined to the record by definition: there is no change
  // of its own to be anything else. That is the ordinary landing of a verdicted branch, and the
  // empty set belongs on the record-only side rather than being refused for having no work.
  const ownRecordOnly = own.every((file) => file === 'docs/VERDICTS.md');
  return { releaseTip, isMerge: true, own, ownRecordOnly };
}

/**
 * (2027-01-01, Main) A COMMIT IS COVERED BY WHAT IT IS, NOT BY WHERE IT SITS. A record-only merge is
 * the record whether it is the tip or three commits back. The tip path asked `sha === tip`, so a
 * record-only merge landed, main was green only while it was the tip, and the next push of anything
 * turned main red - minutes, at this push rate. And nothing above can heal it: a record commit's
 * diff from any row head spans the merge, and therefore spans a code change.
 *
 * @param {string} sha any commit
 * @param {(args: string[]) => string} run git runner rooted at the repository
 */
/**
 * (2027-01-01, Main) THE NOTICE MUST BE TRUE OF THE MERGE IT PRINTS ON. Since ownRecordOnly became
 * true for every clean merge - an empty own set is confined to the record by definition - the
 * sentence "this merge adds only docs/VERDICTS.md" was printed on a clean merge of a branch that
 * adds js/probe-clean.js. It adds nothing of its own; it does not add the record. Two sentences, one
 * for each case, and the two warnings that are true of both.
 *
 * @param {{own: string[], ownRecordOnly: boolean}} landing
 * @returns {string[]} lines, each already prefixed for the gate's stderr
 */
export function mergeNoticeLines(landing) {
  const lines = [];
  if (landing.own && landing.own.length > 0) {
    lines.push(
      'verdict-gate: this merge adds only docs/VERDICTS.md, so it lands a verdicted head and its record together.'
    );
  } else {
    lines.push(
      'verdict-gate: this merge adds nothing of its own: every byte came from a parent, and each parent is covered or named below.'
    );
  }
  lines.push(
    'verdict-gate: THE MERGED TREE IS NOT VERIFIED BY EITHER VERDICT - each half is, the combination is not.'
  );
  lines.push('verdict-gate: CI must run on this merge commit before anything is released from it.');
  return lines;
}

export function recordOnlyMerge(sha, run) {
  let parents = [];
  try {
    parents = run(['rev-list', '--parents', '-n', '1', sha]).trim().split(' ').slice(1);
  } catch {
    return false;
  }
  // A merge is a merge: a commit with one parent has no two sides to intersect.
  if (parents.length < 2) return false;
  try {
    return releaseCommitFor(sha, run).ownRecordOnly === true;
  } catch {
    return false;
  }
}

/**
 * (2027-01-01, Main) THE COVERAGE TEST, AS ONE FUNCTION, SO A TEST CAN SEE THE CALL SITE.
 * The filter that decides which commits in the range are unreviewed used to be an inline chain, and
 * the first version of the merge rule exempted a merge only while it was the tip - which a unit test
 * of the helper could not see. This is the chain itself, exported: a commit is covered if a row
 * names it, if it changes only the record, if it is a release commit, if it is a record-only merge,
 * or if it is the release/merge the release-shape path already judges.
 *
 * @param {string} sha
 * @param {{verdicted: Set<string>, recordCovered: Map<string, unknown>, runGit: (a: string[]) => string,
 *          isReleaseCommit: (sha: string, run: Function) => boolean, releaseCommit: string,
 *          isMerge: boolean, tip: string, tipIsRelease: boolean}} ctx
 */
export function isCoveredCommit(sha, ctx) {
  const {
    verdicted,
    recordCovered,
    seen = new Set(),
    runGit,
    isReleaseCommit,
    releaseCommit,
    isMerge,
    tip,
    tipIsRelease,
  } = ctx;
  if (verdicted.has(sha)) return true;
  if (recordCovered.has(sha)) return true;
  // (2027-01-01, Main) SEEN IS NOT ACCEPTED. A commit a reviewer REJECTED has still been read by a
  // reviewer, and a line that went on to correct it is not an unreviewed line - it is a line with a
  // recorded refusal in its history. Requiring a YES on every ancestor made a NO unrecoverable, so
  // the only way to release above one was to erase it, which is the force-push this record exists to
  // stop. Unreviewed stays fatal; seen-and-rejected does not, provided a YES covers the tip (which
  // the release path checks above, by requiring the cited id to be a YES whose head is an ancestor).
  if (seen.has(sha)) return true;
  if (isReleaseCommit(sha, runGit)) return true;
  if (recordOnlyMerge(sha, runGit)) return true;
  // (2027-01-02, the reviewer's red) THE EXEMPTION BELONGS TO THE COMMIT WHERE THE VERSION MOVED.
  // This compared against `releaseTip`, and releaseCommitFor() returns `releaseTip: tip` whenever
  // the tip has one parent - so the tip was ALWAYS exempt, and one unverdicted code commit on top of
  // a release passed the gate. `releaseCommit` is the commit the release-shape path actually
  // inspected (the version mover below the tip, or the merge's second parent); the tip is exempt
  // only when it IS that commit.
  if ((sha === releaseCommit || (isMerge && sha === tip)) && tipIsRelease) return true;
  return false;
}

/**
 * (2026-12-31, Main) THE QUOTE CHECK, AS A FUNCTION SO IT CAN BE TESTED BOTH WAYS. A row must carry
 * the verdict message's own first line - "YES on <sha>" or "NO on <sha>" - and that sha must agree
 * with the head the row is filed under. Returns null when the row quotes its verdict, or the
 * sentence to refuse with. The reviewer deleted the inline version of this block and the suite
 * stayed green; a check nothing tests is a check nobody has.
 */
export function quoteProblem(record) {
  const said = String(record.verdict || '').trim();
  const named = said.match(/^(YES|NO)\s+on\s+([0-9a-f]{7,40})\b/i);
  if (!named) {
    return `its row does not quote the verdict: the row says "${said.slice(0, 80)}"`;
  }
  if (
    !String(record.head || '')
      .toLowerCase()
      .startsWith(named[2].toLowerCase())
  ) {
    return `it quotes "${named[1]} on ${named[2]}" but the row's head is ${record.head}; the quoted verdict and the head it is filed under must agree`;
  }
  return null;
}

/** The verdict id the newest entry cites, or '' when it cites none. */
export function verdictIdOf(entry) {
  /**
   * (2026-12-31) THE LINE MAY CARRY THE QUOTED VERDICT BESIDE THE ID. It used to have to be the id
   * alone on the line, which made "the id" and "what the verdict said" two separate records - and the
   * second one was the one nobody checked. The id is still the first token; everything after it is the
   * quote, and the check below proves the quote is the message's own first line.
   */
  const match = entry.match(/^Reviewed before the merge:\s*([a-z]+-[A-Za-z0-9]{10,})/m);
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
/**
 * (2027-01-01, Main) THE STAMP SET IS DERIVED, NOT KEPT BY HAND. This was a hand list and it was
 * short by the two files scripts/agent-map.mjs writes, so every release commit read as "carries
 * work" and 421, 422 and 423 were refused by their own gate. scripts/bump-version.mjs now declares
 * what it writes; these sets are built from that declaration, and the check below fails loudly if a
 * declared output is not a node invocation the gate can re-derive.
 */
export const MARKER_FILES = new Set(MARKERS.map((marker) => marker.file));
export const GENERATED_FILES = Object.fromEntries(
  GENERATORS.flatMap(({ run: [cmd, args], outputs }) =>
    outputs.map((file) => [file, cmd === 'node' ? args : null])
  )
);
export const DOC_FILES = new Set([
  'CHANGELOG.md',
  'docs/BACKLOG.md',
  'docs/RELEASES.md',
  'docs/VERDICTS.md',
]);

/** The parent's text with the old version put where the new one goes. Anything else survives. */
/**
 * (2027-01-01, Main) THE SENTENCE A WORK-CARRYING RELEASE GETS. It used to read "is not a file a
 * release carries", which reads as a refusal of the file and refuses the commit with it. What is
 * true is narrower and actionable: this commit is not a stamp, so it is not exempt, so it needs a
 * verdict covering it. Exported so a test can hold the words still - the behaviour was already
 * right and the words were the fault.
 */
export function releaseCarriesWorkProblem(file) {
  return `${file} moves with the version, so this commit is not a stamp: it carries work and needs a verdict covering it`;
}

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
  // (2026-12-31, the reviewer, measured) THIS USED TO CARRY docs/RELEASES.md TOO, AND THE FIRST
  // "## v" HEADING IN THAT FILE IS THE NEWEST ENTRY - the shipped one. So the exception built to let a
  // release cut its Unreleased section fired on the note a reader had already read: rewriting
  // "## v1.0.0 - You can see who recites what" to "## v1.0.0 - Something the note never said" returned
  // ok. The exception exists for CHANGELOG.md, whose "Unreleased" heading is replaced when a release
  // is cut. docs/RELEASES.md does not need it - a release GAINS a new "## v" line above the old one
  // rather than replacing one - so it does not get it.
  'CHANGELOG.md': /^## /,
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

// (2027-01-01, Main) A BLANK LINE CARRIES NO INFORMATION, SO IT IS NOT A LINE THE TIP CAN LOSE.
// The release at 95b822ed deleted one empty line between the 5.17.419 and 5.17.418 sections of
// docs/RELEASES.md and this check refused the whole release for it - "loses or rewrites a line
// instead of gaining one", the deleted line being nothing at all. A rule that can fail on
// whitespace will fail on whitespace again, to someone without this conversation to explain it.
// The walk ignores whitespace-only lines on both sides; every line that says something is still
// matched in order, and a deleted line that says something still fails.
const saysSomething = (text) => text.split('\n').filter((line) => line.trim() !== '');

export function gainsOnly(parentText, tipText, oldVersion, newVersion, file = '') {
  const parent = saysSomething(parentText);
  let at = 0;
  let headings = 0;
  let sawHeading = false;
  for (const line of saysSomething(tipText)) {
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
  /**
   * (2027-01-01, Main) THE ROW MUST SIT BELOW THE RELEASE. Canonical shape, stated once:
   *   code head -> verdict row -> release stamp.
   * The record is read at the release's PARENT, so the decision is exactly "was this id a YES in the
   * record as it stood when this release was made". A row committed above a release can no longer
   * certify it after the fact, which is how 5.17.423's tip was shaped.
   */
  // A MERGE TIP LANDS ITS OWN ROW, so reading below it would hide the record it exists to carry. A
  // plain tip is judged against the record as it stood at its parent: that is what makes a row
  // committed above a release unable to certify it after the fact.
  let tipParents = [];
  try {
    tipParents = execFileSync('git', ['rev-list', '--parents', '-n', '1', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .trim()
      .split(/\s+/)
      .slice(1);
  } catch {
    // Not a repository (a fixture with only files in it): fall back to the working tree below.
    tipParents = [];
  }
  const recordRef = tipParents.length > 1 ? 'HEAD:docs/VERDICTS.md' : 'HEAD^:docs/VERDICTS.md';
  let records = [];
  try {
    records = verdictRecords(
      execFileSync('git', ['show', recordRef], { cwd: ROOT, encoding: 'utf8' })
    );
  } catch {
    try {
      records = verdictRecords(readFileSync(join(ROOT, 'docs', 'VERDICTS.md'), 'utf8'));
    } catch {
      console.error('verdict-gate: docs/VERDICTS.md is missing; the id cannot be resolved.');
      process.exit(1);
    }
  }
  /**
   * (2027-01-02, Main) THE EXISTENCE TEST IS SCOPED TO THE ROW THE RELEASE CITES.
   *
   * A row's whole claim is "this commit was read", and where the cited row names a sha that is not a
   * commit, the hole is real: `git rev-list deadbeef...HEAD` exits 128, the try/catch swallows it,
   * `between` comes back empty, and a release citing that row passes with an empty range - reviewed
   * against a tree that does not exist.
   *
   * It is tested on the cited row and nowhere else, because everywhere else the filter is
   * unnecessary and destructive: `between` comes from rev-list, so every sha in it exists and a row
   * head that does not exist can never equal one; openNoRows is unaffected because merge-base fails
   * on an absent object and answers false either way. Applied to the whole record it voided sixteen
   * NO rows - real commits when they were refused, rewritten away afterwards - and a NO the gate
   * itself deletes is a NO nobody reads.
   *
   * A SHALLOW CLONE IS NOT A BAD RECORD. In a shallow clone a legitimate old sha is absent, so the
   * check asks whether the repository is shallow and, when it is, says it was skipped instead of
   * accusing a good row.
   */
  const headIsCommit = (sha) => {
    try {
      execFileSync('git', ['cat-file', '-e', `${sha}^{commit}`], { cwd: ROOT, stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
  let shallow = true;
  try {
    shallow =
      execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
        cwd: ROOT,
        encoding: 'utf8',
      }).trim() === 'true';
  } catch {
    shallow = true;
  }
  // (2026-12-31, Main) YES IS REQUIRED FOR THE HEAD THE RELEASE CITES. A row is not a verdict, and a
  // release that cites a NO row would satisfy every check below - which is how a refusal becomes a
  // citation. One id can now carry more than one row, because a release commit is recorded under the
  // verdict that covered it, so prefer the YES row for this id.
  const cited = records.filter((row) => row.id === id);
  const record = cited.find((row) => /^YES/i.test(row.verdict));
  if (record && shallow) {
    console.log(
      "verdict-gate: this is a shallow clone, so the cited row's head cannot be told absent from never-committed: that check was skipped."
    );
  }
  if (record && !shallow && !headIsCommit(record.head)) {
    console.error(
      `verdict-gate: ${id} is cited on ${record.head}, which is not a commit in this repository.`
    );
    console.error(
      'verdict-gate: a row names a commit that was read, and there is no commit here to'
    );
    console.error('verdict-gate: read. Correct the head, or cite the verdict whose commit exists.');
    process.exit(1);
  }
  if (!record) {
    console.error(
      `verdict-gate: ${version} cites ${id}, and no YES verdict with that id was received.`
    );
    console.error('verdict-gate: an id is a name for a message that exists. Add the row when the');
    console.error('verdict is received, or correct the id to the one the send returned.');
    process.exit(1);
  }
  /**
   * (2026-12-31, the reviewer refused 5.17.409 for exactly this) THE ROW MUST QUOTE THE VERDICT, NOT
   * DESCRIBE IT. A NO was recorded in this file as "YES on that head, carried into 5.17.409", and
   * every check below passed: the id resolved, the row said YES, the head was an ancestor. The gate
   * could prove a citation existed; it could not tell that the citation said the opposite. So the row
   * must now carry the message's own first line - which begins YES or NO and then names the head it
   * was given on - and the gate prints that line beside the id, so the release output shows what the
   * verdict said rather than what the row claims. A sentence that cannot name its head is a
   * paraphrase, and a paraphrase is what got us here.
   */
  const problem = quoteProblem(record);
  if (problem) {
    console.error(`verdict-gate: ${id} resolves, but ${problem}.`);
    console.error(
      'verdict-gate: a row must begin with the message\'s own first line - "YES on <sha>"'
    );
    console.error('verdict-gate: or "NO on <sha>" - so the citation can disagree out loud.');
    process.exit(1);
  }
  console.log(`verdict-gate: ${version} cites ${id} on ${record.head}: "${record.verdict.trim()}"`);

  /**
   * (2027-01-01, Main) A SUPERSEDED APPROVAL DOES NOT CARRY. Rows accumulate, so a YES on an ancestor
   * still resolves - and without this, a release could cite an approval that a later NO on a
   * descendant head has since withdrawn. The rule is about RELEASING, so it runs here and only here:
   * a record commit may write a NO down, and this refuses to spend the YES it replaced.
   */
  const superseded = records.find((other) => {
    if (!/^NO\b/i.test(String(other.verdict || '').trim())) return false;
    let afterCited = true;
    let beforeThis = true;
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', record.head, other.head], {
        cwd: ROOT,
        stdio: 'pipe',
      });
    } catch {
      afterCited = false;
    }
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', other.head, 'HEAD'], {
        cwd: ROOT,
        stdio: 'pipe',
      });
    } catch {
      beforeThis = false;
    }
    return afterCited && beforeThis;
  });
  // (2027-01-01, the reviewer) THE LIMIT OF THIS CHECK, SAID WHERE IT IS WRITTEN: it walks ANCESTRY, so
  // a NO whose commit was squashed before landing cannot be seen. What is lost is the LINK, not the
  // rejection - the row stays in docs/VERDICTS.md, which is the point of that file, but it names a sha
  // that appears in no history, so nothing can tell whether the content it refused landed under
  // another name. That is the sharper version of the sentence and it is the true one.
  //
  // AND THE SAME BLINDNESS SITS IN A SECOND RULE: openNoRows below filters on isOnMain(row.head), so a
  // squashed NO's head is not on main there either and the repaired-forward rule skips it too. Both NO
  // rules share one ancestor test; fixing one is not fixing the other.
  //
  // The gate is only as good as the rule that NO'd heads are not squashed away. If you are reaching
  // for a squash, read this first.
  if (superseded) {
    console.error(
      `verdict-gate: ${id} is superseded by the NO on ${superseded.head.slice(0, 8)} (${superseded.id}), which came after it.`
    );
    console.error('verdict-gate: an approval that a later NO withdrew cannot release anything.');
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
  /**
   * (2026-12-31, the reviewer re-ran the exit code on main) A MERGE COMMIT IS NOT A RELEASE COMMIT.
   * Every release before 5.17.409 reached main by fast-forward, so the tip and the release commit
   * were the same object and this gate never had to tell them apart. The first real merge made the
   * tip a commit whose diff against its first parent is the whole branch: every source file in the
   * release read as "not a file a release carries", and the release commit underneath counted as
   * unverdicted. main went red with a correct release on it.
   *
   * So: when the tip has two parents, the release commit is the SECOND parent, the merge is the
   * commit that carries it, and the merge must add nothing of its own. Both are exempt from needing
   * a verdict - the release commit because it cannot have one written for its own sha, the merge
   * because it is only the act of landing it.
   */
  const landing = releaseCommitFor(tip);
  const isMerge = landing.isMerge;
  const releaseTip = landing.releaseTip;
  if (landing.own.length && !landing.ownRecordOnly) {
    console.error('verdict-gate: this merge adds changes of its own on top of the release commit:');
    for (const file of landing.own) console.error(`verdict-gate:   ${file}`);
    console.error(
      'verdict-gate: a merge may land a verdicted head only when its own changes are docs/VERDICTS.md.'
    );
    process.exit(1);
  }
  if (landing.ownRecordOnly) {
    for (const line of mergeNoticeLines(landing)) console.error(line);
  }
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
  /**
   * (2027-01-01, the reviewer's fixture, rebuilt) THE RELEASE COMMIT UNDER A ROW WAS NEVER LOOKED AT.
   * Every release-shape check below is computed over one commit's own diff, and that commit was
   * `releaseTip` - which is the TIP whenever the tip has one parent. So the moment a record commit
   * carrying the verdict row lands on top of a release, the checks run over the row and the release
   * underneath is never inspected: a release could carry a corrupted tests/app-shell-hashes.json and
   * the gate exited 0 with nothing printed, because `problems` was empty for the only reason that
   * matters - nothing was ever collected.
   * The commit to inspect is the one where the version MOVED. Walk first-parent history from the tip
   * and take the first commit whose sw.js version differs from its parent's.
   */
  const versionMover = (from) => {
    let sha = from;
    for (let i = 0; i < 60 && sha; i += 1) {
      // A MERGE IS NOT THE RELEASE COMMIT EVEN WHEN THE VERSION MOVES ACROSS IT: its first-parent
      // diff is the whole branch, so every release merged into main would look like one. Skip it and
      // keep walking to the commit the branch itself made.
      let parents = '';
      try {
        parents = execFileSync('git', ['rev-list', '--parents', '-n', '1', sha], {
          cwd: ROOT,
          encoding: 'utf8',
        }).trim();
      } catch {
        return '';
      }
      if (parents.split(' ').length > 2) {
        sha = parents.split(' ')[1] || '';
        continue;
      }
      const here = versionAt(sha);
      const parent = versionAt(`${sha}^`);
      if (here && parent && here !== parent) return sha;
      try {
        sha = execFileSync('git', ['rev-parse', '--verify', '--quiet', `${sha}^`], {
          cwd: ROOT,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
      } catch {
        break;
      }
    }
    // The first-parent chain misses a release that arrived as a merge's second parent, which is how
    // most of them reach main. Fall back to the newest commit whose subject says it is one.
    try {
      const list = execFileSync('git', ['log', '--format=%H%x09%s', '-40', from], {
        cwd: ROOT,
        encoding: 'utf8',
      })
        .split('\n')
        .filter(Boolean);
      for (const line of list) {
        const [sha, ...rest] = line.split('\t');
        if (!/^release: /.test(rest.join('\t'))) continue;
        const here = versionAt(sha);
        const parent = versionAt(`${sha}^`);
        if (here && parent && here !== parent) return sha;
      }
    } catch {
      return '';
    }
    return '';
  };
  // A merge lands the release as its second parent; otherwise it is the commit below the row.
  //
  // (2027-01-02, Main) A MERGE'S SECOND PARENT IS A RELEASE ONLY IF IT MOVES THE VERSION. This let a
  // position stand for the meaning: on a merge the second parent was called "the release commit" and
  // the stamp rules were applied to it. A merge that lands a docs commit then has that commit judged
  // as a broken release - a stamp may only gain doc lines, so a commit that rewords one is refused -
  // while the coverage path has already accepted the same commit on its own verdict. A commit is a
  // release commit when the version moves on it (isReleaseCommit applies the same test), so the
  // position decides nothing by itself. Where the second parent does not move the version there is
  // no release commit at this head and the stamp rules have nothing to judge; the second parent is
  // still an ordinary commit, and the coverage path still requires it to be verdicted, so this
  // exempts nothing. Where it does move the version, everything below applies exactly as before.
  const movesVersionAt = (sha) => {
    if (!sha) return false;
    try {
      // A root commit has no parent, and asking git for one prints a fatal line that reads like the
      // gate failing. Ask whether the parent exists first.
      execFileSync('git', ['rev-parse', '--verify', '--quiet', `${sha}^`], {
        cwd: ROOT,
        stdio: 'ignore',
      });
    } catch {
      return false;
    }
    const after = versionAt(sha);
    return after !== '' && after !== versionAt(`${sha}^`);
  };
  const releaseSecondParent = isMerge && movesVersionAt(releaseTip) ? releaseTip : '';
  // (2027-01-02, Main, shape (b)) ONE IDEA OF THE RELEASE COMMIT, NOT TWO. The second parent is the
  // release when it moves the version; when it does not, the search falls through to the version
  // mover, so the rules are applied to the release commit that actually exists below the merge - and
  // the refusal at "carries these problems" needs no condition on the version, because with the right
  // commit in hand it cannot fire on a docs commit. The `|| releaseTip` tail was the same fault on
  // the one-parent path: a docs commit far enough above any release to defeat the walk was judged as
  // a release and refused for rewording a line, so the fallback is now the tip only when the tip
  // itself moves the version.
  const inspected =
    releaseSecondParent || versionMover(tip) || (movesVersionAt(releaseTip) ? releaseTip : '');
  const hasReleaseCommit = inspected !== '';
  const tipVersion = hasReleaseCommit ? versionAt(inspected) : '';
  const parentVersion = hasReleaseCommit ? versionAt(`${inspected}^`) : '';
  const tipParent = hasReleaseCommit ? `${inspected}^` : '';
  let tipFiles = [];
  try {
    tipFiles = hasReleaseCommit
      ? execFileSync('git', ['diff', '--name-only', tipParent, inspected], {
          cwd: ROOT,
          encoding: 'utf8',
        })
          .split('\n')
          .filter(Boolean)
      : [];
  } catch {
    tipFiles = [];
  }
  if (isMerge && releaseSecondParent === '') {
    console.log(
      `verdict-gate: the second parent ${releaseTip.slice(0, 8)} does not move the version, so it is not a release commit` +
        (hasReleaseCommit
          ? `: the stamp rules were applied to ${inspected.slice(0, 8)} instead.`
          : ': the stamp rules were not applied here.')
    );
  }
  const problems = [];
  const notStamp = [];
  for (const file of tipFiles) {
    if (MARKER_FILES.has(file)) {
      if (!isVersionBump(show(tipParent, file), show(inspected, file), parentVersion, tipVersion)) {
        problems.push(`${file} changes more than the version string`);
      }
    } else if (DOC_FILES.has(file)) {
      if (!gainsOnly(show(tipParent, file), show(tip, file), parentVersion, tipVersion, file).ok) {
        problems.push(`${file} loses or rewrites a line instead of gaining one`);
      }
    } else if (!GENERATED_FILES[file]) {
      // (2027-01-01, Main) A COMMIT THAT MOVES THE VERSION AND CARRIES WORK IS NOT A BROKEN
      // RELEASE, IT IS NOT A STAMP. "is not a file a release carries" refused the commit outright,
      // and the one shape a release actually needs became impossible: the bump, the code it stamps,
      // that code's tests and the re-stamped shell all have to be in the SAME tree, because
      // tests/contracts.test.js compares the snapshot's version to package.json in the tree being
      // tested. Refusing it left three rules - this one, the release-order guard and the APP_SHELL
      // contract - with no legal shape between them.
      // The sentence now says what happens instead: the commit is not exempt, so it needs a verdict
      // like any other commit. That is the protection the whitelist was built for. It is not a
      // loosening: nothing unreviewed gets the exemption, and isReleaseCommit (:128-140) still
      // answers false for it, so :397 does not exempt it either.
      // (2027-01-01, Main) TWO SPECIES, TWO ARRAYS. "carries work" is a CLASSIFICATION - this
      // commit is not a stamp, so it needs a verdict - and a verdicted commit of that shape is
      // legitimate. A stale generated file, a docs file that loses a line, a marker that changes
      // more than the version: those are DEFECTS, and a defect is a failure whether or not
      // something else already failed. They were in one array, printed only inside the unreviewed
      // branch, so a fully verdicted head could carry a defect and the gate exited 0 in silence.
      notStamp.push(releaseCarriesWorkProblem(file));
    }
  }
  // (2026-12-31, the reviewer) RECORD EVERY GENERATED FILE'S BLOB HASH BEFORE RUNNING ANY GENERATOR,
  // AND COMPARE AGAINST THE RECORDED HASHES AFTERWARDS. Checking a file straight after its own
  // generator is safety by alphabetical accident: git lists data/manifest.json before
  // data/whats-new.json, so the manifest was compared before the whats-new generator could rewrite
  // it, and in the other order a hand-edited manifest would be laundered by a generator that had
  // already rewritten what it hashes. Order stops mattering when the comparison is against pre-run
  // bytes, and a blob hash is the one line that gives it.
  // (2027-01-01, Main) THE GENERATED-FILE COMPARISON BELONGS AT THE RELEASE COMMIT ONLY. At any tip
  // that follows a release by one commit, a fresh run of the generators differs by construction - the
  // maps count the tests, the manifest hashes the files - so a check that must fail there is a check
  // that gets muted within a week. At the release the stamp must equal a fresh run at that commit,
  // and that is the only place the property can hold. Where it is skipped, the output says so: a
  // reader must be able to tell "checked and clean" from "not checked here".
  const tipIsRelease =
    tipFiles.length > 0 &&
    tipVersion !== '' &&
    tipVersion !== parentVersion &&
    !problems.length &&
    !notStamp.length;

  // The test is "does this commit move the version", not "is it a pure stamp": a release that carries
  // work still has to carry a stamp that matches a fresh run, and it is only ordinary tips - which by
  // construction follow a release by commits the generators have not seen - that cannot.
  const movesVersion = tipVersion !== '' && tipVersion !== parentVersion;
  const generatedTouched = movesVersion ? tipFiles.filter((path) => GENERATED_FILES[path]) : [];
  if (!movesVersion && tipFiles.some((path) => GENERATED_FILES[path])) {
    console.log(
      'verdict-gate: this tip is not a release commit, so the generated-file comparison was skipped: ' +
        'the stamp is compared at the release, where a fresh run is the same tree.'
    );
  }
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

  // Every OTHER commit between the verdicted head and the tip needs a row of its own.
  const runGit = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  const recordCovered = new Map();
  for (const sha of between) {
    if (verdicted.has(sha)) continue;
    const verdict = recordOnlyCommit(sha, records, runGit);
    if (verdict.ok) {
      recordCovered.set(sha, verdict);
      console.log(
        `verdict-gate: ${sha.slice(0, 8)} changes only the record and is covered by ${verdict.id}: "${verdict.quote}"`
      );
    }
  }
  // Every head any row names, YES or NO: a commit a reviewer read is not unreviewed.
  const seen = new Set(records.map((row) => row.head));
  const coverCtx = {
    verdicted,
    recordCovered,
    seen,
    runGit,
    isReleaseCommit,
    releaseCommit: inspected,
    isMerge,
    tip,
    tipIsRelease,
  };
  const unreviewed = between.filter((sha) => !isCoveredCommit(sha, coverCtx));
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
    if (!tipIsRelease && (problems.length || notStamp.length)) {
      console.error('verdict-gate: the tip is not a release commit, for these reasons:');
      for (const problem of [...problems, ...notStamp]) console.error(`verdict-gate:   ${problem}`);
    }
    console.error('verdict-gate: a release sits on reviewed commits only. Get these reviewed, or');
    console.error('verdict-gate: fold them into the head the verdict was given on.');
    process.exit(1);
  }

  // (2027-01-01, Main) A DEFECT IS A FAILURE WHETHER OR NOT SOMETHING ELSE ALREADY FAILED. These
  // were printed only inside the branch above, so a head whose every commit was verdicted could
  // carry a stale generated file and the gate exited 0 saying nothing. That shape could not exist
  // before a release commit was allowed to carry work - the commit was refused outright - so
  // allowing it made this silence reachable, and it is closed here rather than left as the one
  // thing the gate sees and does not say.
  if (problems.length) {
    // A defect reported without its commit is the same fault one level down, and with a row on top
    // the commit carrying it is not the tip, so the sha has to be in the sentence.
    let inspectedSubject = '';
    try {
      inspectedSubject = execFileSync('git', ['log', '-1', '--format=%s', inspected], {
        cwd: ROOT,
        encoding: 'utf8',
      }).trim();
    } catch {
      inspectedSubject = '(subject unavailable)';
    }
    const where =
      inspected === tip
        ? 'the release commit at this head'
        : `the release commit ${inspected.slice(0, 8)} (${inspectedSubject}), which is below the tip`;
    console.error(`verdict-gate: ${where} carries these problems, verdicted or not:`);
    for (const problem of problems) console.error(`verdict-gate:   ${problem}`);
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
    // (2027-01-02, the reviewer's follow-up on eaafd8e3) THE EXEMPTION NAMES THE COMMIT IT EXEMPTS.
    // tipIsRelease is computed from `inspected`, which is the tip only when nothing has landed above
    // the release. On a record landing this named the row commit as the release commit, so the one
    // line a reader uses to tell which commit in the range was read as the release pointed at the
    // wrong one.
    console.log(
      inspected === tip
        ? `verdict-gate: the tip ${tip.slice(0, 8)} is a release commit and is exempt from needing a verdict of its own.`
        : `verdict-gate: the release commit ${inspected.slice(0, 8)} is exempt from needing a verdict of its own; the tip ${tip.slice(0, 8)} is covered above it.`
    );
  }

  console.log(`verdict-gate: ${version} cites the verdict it was reviewed under (${id}).`);
  console.log(`verdict-gate: which was given on ${record.head.slice(0, 8)} (${record.verdict}).`);
  console.log(`verdict-gate: and it is the release at this head (sw.js ${shellVersion}).`);
}

if (process.argv[1] && process.argv[1].endsWith('verdict-gate.mjs')) main();
