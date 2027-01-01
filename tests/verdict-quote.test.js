/**
 * verdict-quote.test.js — a verdict row must quote the message, not describe it.
 *
 * (2026-12-31, the reviewer refused 5.17.409 for this) docs/VERDICTS.md recorded a NO as
 * "YES on that head, carried into 5.17.409", and scripts/verdict-gate.mjs blessed it: the id
 * resolved, the row began YES, the head was an ancestor. The gate could prove a citation
 * existed; it could not tell that the citation said the opposite. The repair makes the row carry
 * the message's own first line - "YES on <sha>" or "NO on <sha>" - and prints it.
 *
 * THAT REPAIR HAD NO TEST, which is the same shape one level up: the reviewer deleted the whole
 * new block - 945 characters, the quote check and both error paths - and tests/verdict-line.test.js
 * stayed 13/13 green. So both directions are asserted here: a paraphrase must be refused, a quoted
 * row must pass, and a quote about another head must be refused. A check that only ever passes is
 * decoration.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { quoteProblem } from '../scripts/verdict-gate.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HEAD = '30d7492e8899405d9440ee496112426082de7f6a';

test('a row that describes a verdict instead of quoting it is refused', () => {
  const problem = quoteProblem({ head: HEAD, verdict: 'YES on that head, carried into 5.17.409' });
  assert.match(problem, /does not quote the verdict/);
  assert.match(problem, /YES on that head/, 'the refusal quotes the row back at its author');
});

test('a row that quotes the verdict, naming its own head, passes', () => {
  assert.equal(
    quoteProblem({
      head: HEAD,
      verdict: `YES on ${HEAD}. One verdict, and it covers the stack by ancestry.`,
    }),
    null
  );
});

test('a quoted verdict must name the head its row is filed under', () => {
  const problem = quoteProblem({ head: HEAD, verdict: 'NO on e3718649, two findings.' });
  assert.match(problem, /must agree/);
});

test('the gate exits non-zero on a paraphrased row, and says which row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'verdict-quote-'));
  mkdirSync(join(dir, 'docs'), { recursive: true });
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  cpSync(join(ROOT, 'scripts', 'verdict-gate.mjs'), join(dir, 'scripts', 'verdict-gate.mjs'));
  // The gate now imports the bump's declaration, so the fixture needs that file beside it.
  cpSync(join(ROOT, 'scripts', 'bump-version.mjs'), join(dir, 'scripts', 'bump-version.mjs'));
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v5.17.409';\n");
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    [
      '## v5.17.409 - a release under test',
      '',
      'Date: 2026-12-31',
      '',
      'Reviewed before the merge: agentmsg-01MB5G9FV24N3NWK791C7QZC0P',
      '',
      '## v5.17.408 - previous',
      '',
    ].join('\n')
  );
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    [
      '# Verdicts received',
      '',
      `| agentmsg-01MB5G9FV24N3NWK791C7QZC0P | ${HEAD} | YES on that head, carried into 5.17.409 | Main | 2026-12-31 09:33 |`,
      '',
    ].join('\n')
  );
  const run = spawnSync(process.execPath, [join(dir, 'scripts', 'verdict-gate.mjs')], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.notEqual(run.status, 0, 'a paraphrased row must not certify a release');
  assert.match(run.stderr, /does not quote the verdict/);
});
