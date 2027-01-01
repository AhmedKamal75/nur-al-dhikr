/**
 * verdict-record-only.test.js — a commit that changes only the record is covered by the verdict it records.
 *
 * (2026-12-31, Main) The gate refused every ordinary commit that followed a release: the release
 * commit stops being exempt the moment anything sits on top of it, and a verdict row lives in the
 * repository, so the commit that adds the row is itself unverdicted. That loop was broken by hand at
 * 6ef9c084 - the reviewer verdicted 9710ba68, a commit changed three lines of docs/RELEASES.md, the
 * reviewer confirmed the tree diff, and main moved - and the rule is written down here so the gate
 * can apply it instead of refusing the next one.
 *
 * THE RULE: a commit is covered when it carries a `Verdict: <id>` trailer, that id resolves to a row
 * whose head is an ancestor of the commit, and the diff from that head to the commit touches only
 * docs/. A code change cannot ride in on it, which is the shape of the fault that cost us 50d3e76b.
 *
 * Both directions are asserted, because a rule that only ever accepts is decoration.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { recordOnlyCommit, isReleaseCommit, gainsOnly } from '../scripts/verdict-gate.mjs';

const ID = 'agentmsg-01MB5G9FV24N3NWK791C7QZC0P';

/** A throwaway repository: a verdicted base, a release on top of it, then the commit under test. */
function repo(commitUnderTest) {
  const dir = mkdtempSync(join(tmpdir(), 'record-only-'));
  mkdirSync(join(dir, 'docs'), { recursive: true });
  mkdirSync(join(dir, 'js'), { recursive: true });
  const git = (args) =>
    execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
      cwd: dir,
      encoding: 'utf8',
    });
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.0';\n");
  writeFileSync(join(dir, 'docs', 'RELEASES.md'), '# releases\n');
  writeFileSync(join(dir, 'js', 'app.js'), '// app\n');
  git(['init', '-q', '-b', 'main']);
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const verdicted = git(['rev-parse', 'HEAD']).trim();

  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.1';\n");
  git(['add', '-A']);
  git(['commit', '-qm', 'release: v1.0.1']);
  const release = git(['rev-parse', 'HEAD']).trim();

  const extra = commitUnderTest({ dir, git });
  const tip = git(['rev-parse', 'HEAD']).trim();
  const run = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  return { dir, run, verdicted, release, tip, merge: extra };
}

const rowsFor = (head) => [{ id: ID, head, verdict: `YES on ${head}.`, verdictCell: 'x' }];

test('a record-only commit with a trailer is covered by the verdict it names', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, true, verdict.why);
  assert.equal(verdict.id, ID);
});

test('the same commit without the trailer is refused', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: repair the note']);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false);
  assert.match(verdict.why, /no "Verdict: <id>" trailer/);
});

test('a commit that also changes code is refused however it is labelled', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    appendFileSync(join(dir, 'js', 'app.js'), '// and a behaviour change\n');
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false);
  assert.match(verdict.why, /also changes js\/app\.js/);
});

test('a docs-only row after a merge that carried code is covered, and the merge is not', () => {
  // (2027-01-01, Main) A commit is what it changed, so a record commit is measured against its own
  // parent. Before this, the record path measured from the last pure stamp, so a docs-only row was
  // refused for files a merge BELOW it had brought - and no trailer could cover it. The anti-smuggle
  // property is unchanged: the merge that carried the code is still unverdicted, which is what the
  // second assertion here pins.
  const { run, verdicted, tip, merge } = repo(({ dir, git }) => {
    const base = git(['rev-parse', 'HEAD^']).trim();
    git(['checkout', '-q', '-b', 'side', base]);
    writeFileSync(join(dir, 'js', 'app.js'), '// app changed on a side branch\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'work on a side branch']);
    git(['checkout', '-q', 'main']);
    git(['merge', '-q', '--no-ff', '-m', 'merge the side branch', 'side']);
    const merged = git(['rev-parse', 'HEAD']).trim();
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | ${base} | YES on ${base}. |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: the row\n\nVerdict: ${ID}`]);
    return merged;
  });
  const rows = rowsFor(verdicted);
  assert.equal(recordOnlyCommit(tip, rows, run).ok, true, 'the row itself is docs-only');
  assert.equal(recordOnlyCommit(merge, rows, run).ok, false, 'the merge that carried code is not');
});

test('a record commit that is also a merge is refused outright', () => {
  // (2027-01-01, Main) Measured against its first parent, a file introduced through the second parent
  // would not appear in the path list. The coverage loop still catches the commit, but the shape is
  // refused outright rather than known about: this workflow produces merges.
  const { run, verdicted, tip, merge } = repo(({ dir, git }) => {
    const base = git(['rev-parse', 'HEAD^']).trim();
    git(['checkout', '-q', '-b', 'side', base]);
    writeFileSync(join(dir, 'js', 'app.js'), '// a change on the side branch\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'side work']);
    git(['checkout', '-q', 'main']);
    git(['merge', '--no-ff', '-m', `a merge that carries a row\n\nVerdict: ${ID}`, 'side']);
    const parents =
      git(['rev-list', '--parents', '-n', '1', 'HEAD']).trim().split(/\s+/).length - 1;
    if (parents !== 2) throw new Error(`the fixture did not make a merge (parents: ${parents})`);
    const merged = git(['rev-parse', 'HEAD']).trim();
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | ${base} | YES on ${base}. |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: a row\n\nVerdict: ${ID}`]);
    return merged;
  });
  const rows = rowsFor(verdicted);
  const parents = run(['rev-list', '--parents', '-n', '1', merge]).trim().split(/\s+/).length - 1;
  assert.equal(parents, 2, 'precondition: the commit under test is a merge');
  assert.equal(recordOnlyCommit(merge, rows, run).ok, false);
  assert.match(recordOnlyCommit(merge, rows, run).why, /cannot be a merge/);
  assert.equal(recordOnlyCommit(tip, rows, run).ok, true, 'the row above it is still docs-only');
});

test('a trailer naming an id with no row is refused', () => {
  const { run, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const verdict = recordOnlyCommit(tip, [], run);
  assert.equal(verdict.ok, false);
  assert.match(verdict.why, /has no row/);
});

test('a trailer whose head is not an ancestor is refused', () => {
  const { run, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const stranger = 'a'.repeat(40);
  const verdict = recordOnlyCommit(tip, rowsFor(stranger), run);
  assert.equal(verdict.ok, false);
});

test('a release commit is recognised by a moving version, not by its subject alone', () => {
  const { run, release, verdicted } = repo(() => {});
  assert.equal(isReleaseCommit(release, run), true, 'the version moves under a release subject');
  assert.equal(isReleaseCommit(verdicted, run), false, 'a base commit is not a release');
});

test('a record commit that does not carry the confirmation row is refused', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false);
  assert.match(verdict.why, /confirmation of the text/);
});

test('a record commit may cite a YES a later head took a NO on, because it releases nothing', () => {
  // (2027-01-01, Main) THE ANTI-RESURRECTION RULE DOES NOT RUN ON THE RECORD PATH. This case used to
  // expect a refusal. The rule exists to stop a NO'd head being treated as RELEASED, and a record
  // commit releases nothing - it writes down what happened. Applying it here refused the very commit
  // that recorded a NO beside the YES that replaced it. The protection stays where the release is
  // decided: a release note that cites a NO id is still refused, which verdict-gate-buried-release
  // and the release path's own YES requirement cover.
  let refused = '';
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'BACKLOG.md'), 'a head that was later refused\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'a head that was refused']);
    refused = git(['rev-parse', 'HEAD']).trim();
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const rows = [
    { id: ID, head: verdicted, verdict: `YES on ${verdicted}.` },
    { id: 'agentmsg-01MB5FFWB9HS4CNG61DAP4EF9Z', head: refused, verdict: `NO on ${refused}.` },
  ];
  const verdict = recordOnlyCommit(tip, rows, run);
  assert.equal(verdict.ok, true, verdict.why);
});

// ---------------------------------------------------------------------------------------------
// (2026-12-31, the reviewer's NO on 0fef4f5f) THREE DOORS WERE OPENED TO BREAK THE LOOP AND ALL
// THREE WERE WALKED THROUGH WITHIN THE HOUR, each with a measured exploit. These are those three
// exploits, built from the reviewer's own cases rather than from a reading of the fix.
// ---------------------------------------------------------------------------------------------

test('a "release:" commit that carries code is not exempt, however it is labelled', () => {
  const { run, tip } = repo(({ dir, git }) => {
    writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.2';\n");
    appendFileSync(join(dir, 'js', 'app.js'), '// a behaviour change riding inside a release\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'release: v1.0.2']);
  });
  assert.equal(isReleaseCommit(tip, run), false);
});

test('a "release:" commit that carries only markers is exempt', () => {
  const { run, tip } = repo(({ dir, git }) => {
    writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.2';\n");
    git(['add', '-A']);
    git(['commit', '-qm', 'release: v1.0.2']);
  });
  assert.equal(isReleaseCommit(tip, run), true);
});

test('a trailer cannot cite a paraphrase, even on an ancestor', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'RELEASES.md'), 'a repaired line\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  // row 67's exact sentence: the one this whole day was about, and the one the release path refuses
  const paraphrase = [
    { id: ID, head: verdicted, verdict: 'YES on that head, carried into 5.17.409.' },
  ];
  const verdict = recordOnlyCommit(tip, paraphrase, run);
  assert.equal(verdict.ok, false);
  assert.match(verdict.why, /paraphrase|does not quote/);
});

test('a record commit cannot rewrite a shipped line', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    writeFileSync(join(dir, 'docs', 'RELEASES.md'), '# Something the note never said\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false, 'a rewritten shipped line was accepted');
  assert.match(verdict.why, /loses or rewrites a line/);
});

// (2026-12-31, the reviewer's NO on f7e14dd3) THE PROPERTY, NOT THE LIST: a record commit cannot
// change a line a reader has already read. Both exploits below were measured against the list version.

test('a record commit cannot rewrite a docs file that is not on the list', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    writeFileSync(join(dir, 'docs', 'FEATURES.md'), 'S10: the reader keeps its place.\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: add the feature note']);
    writeFileSync(join(dir, 'docs', 'FEATURES.md'), 'S10: the reader forgets its place.\n');
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false, 'a rewritten FEATURES.md line was accepted');
  assert.match(verdict.why, /loses or rewrites a line/);
});

test('a record commit cannot rewrite the shipped release heading', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    writeFileSync(
      join(dir, 'docs', 'RELEASES.md'),
      '# releases\n\n## v1.0.0 - You can see who recites what\n\nthe body\n'
    );
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: the shipped note']);
    writeFileSync(
      join(dir, 'docs', 'RELEASES.md'),
      '# releases\n\n## v1.0.0 - Something the note never said\n\nthe body\n'
    );
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the confirmation |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', `docs: repair the note\n\nVerdict: ${ID}`]);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false, 'the shipped heading was rewritten under a trailer');
  assert.match(verdict.why, /loses or rewrites a line/);
});

test('a release commit may still replace the CHANGELOG Unreleased heading', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    writeFileSync(join(dir, 'CHANGELOG.md'), '## Unreleased\n\n- a line\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: changelog']);
    writeFileSync(join(dir, 'CHANGELOG.md'), '## v1.0.0\n\n- a line\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'release: v1.0.0 changelog']);
  });
  const gain = gainsOnly(
    '## Unreleased\n\n- a line\n',
    '## v1.0.0\n\n- a line\n',
    '',
    '',
    'CHANGELOG.md'
  );
  assert.equal(gain.ok, true, gain.why);
  // and the same replacement in RELEASES.md is not allowed
  const refused = gainsOnly('## v1.0.0 - a\n', '## v1.0.0 - b\n', '', '', 'docs/RELEASES.md');
  assert.equal(refused.ok, false);
  assert.ok(tip && verdicted && run);
});

/**
 * (2027-01-01, Main) THE RULING, PROVEN THREE WAYS. A commit that changes only docs/VERDICTS.md
 * needs no verdict: the trailer was only how the gate identified which verdict covered a commit, and
 * the classification is the stronger statement because it is what the commit did.
 *
 * A rule that exempts a class of commit can hide something, so each direction is its own case: the
 * exemption fires, it does not reach a commit that carries anything else, and it does not touch the
 * NO rules, which are decided on the release path and do not consult this classification.
 */
test('proof 1: a record-only commit with no trailer is covered', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | a row |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: a row, no trailer']);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, true, verdict.why);
  assert.equal(verdict.id, 'record-only');
  assert.equal(verdict.quote, 'changes only the record');
});

test('proof 2: the same commit plus one line of code is not record-only', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | a row |\n`);
    appendFileSync(join(dir, 'js', 'app.js'), '// one line\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: a row and a behaviour change']);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false, 'a code change cannot ride in on the record');
  // Which sentence refuses it depends on how far down the checks it gets: without a trailer it stops
  // at the trailer rule, and with one it stops at the file list. Either way it is not record-only.
  assert.match(verdict.why, /Verdict|js\/app\.js/);
});

test('proof 3: the exemption covers the record commit and never the head it names', () => {
  const { run, verdicted, tip, merge } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'js', 'app.js'), '// a head a reviewer refused\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'fix: something a reviewer said NO to']);
    const refused = git(['rev-parse', 'HEAD']).trim();
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | the refusal |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: the NO, recorded']);
    return refused;
  });
  const rows = rowsFor(verdicted);
  const recordCovered = recordOnlyCommit(tip, rows, run);
  assert.equal(recordCovered.ok, true, 'the record commit is covered by its diff');
  // The refused head is a different commit with a different diff, and nothing here covers it.
  const refusedCovered = recordOnlyCommit(merge, rows, run);
  assert.equal(refusedCovered.ok, false, "a NO'd head is not covered by the record above it");
  assert.match(refusedCovered.why, /js\/app\.js|Verdict/);
});

/**
 * (2027-01-01, the reviewer) THE BOUNDARY THE FIRST THREE CASES DID NOT NAME: A RECORD-ONLY COMMIT
 * THAT DELETES A ROW IS NOT COVERED.
 *
 * The exemption returns on a diff that touches only docs/VERDICTS.md, and the gains-only check - the
 * one that says a record gains lines and never loses them - sat BELOW that return, so it was never
 * reached. The reviewer built the case: one commit, docs/VERDICTS.md only, "docs: tidy the record",
 * the NO row removed. recordOnlyCommit said ok, openNoRows went from one unnamed NO to none, and the
 * release passed with nothing to name. Deleting a row is what lets a release past a NO.
 */
test('a record-only commit that deletes a row is refused', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    writeFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | a row |\n| other | another row |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: two rows']);
    writeFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | a row |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: tidy the record']);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, false, 'deleting a row must not be covered by the exemption');
  assert.match(verdict.why, /loses or rewrites a line/);
});

test('a record-only commit that only ADDS rows is still covered', () => {
  const { run, verdicted, tip } = repo(({ dir, git }) => {
    writeFileSync(join(dir, 'docs', 'VERDICTS.md'), `| ${ID} | a row |\n`);
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: one row']);
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), '| another | a second row |\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: a row more']);
  });
  const verdict = recordOnlyCommit(tip, rowsFor(verdicted), run);
  assert.equal(verdict.ok, true, verdict.why);
});
