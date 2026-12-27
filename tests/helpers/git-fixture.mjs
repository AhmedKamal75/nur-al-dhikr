/**
 * tests/helpers/git-fixture.mjs — a throwaway repository that proves it is
 * throwaway before anything is written into it.
 *
 * (v5.17.373) WHY. On 2026-12-27 three commits appeared in the working clone
 * that nobody made: "fix: before the bump", "release 5.17.340: a fix", "fix: one
 * more thing", authored t <t@example.invalid> - the identity
 * tests/release-order-guard.test.js sets for its own temp repo - with the real
 * head as their parent and the whole tree removed. Something in that run
 * resolved to this repository instead of the temp directory, and nothing in the
 * test noticed. A test that can commit into the repository it is testing is
 * worse than a test that does not exist: it can move HEAD to bytes no reviewer
 * ever saw.
 *
 * So the rule, for every test that runs git: assert the toplevel before the
 * first write. This helper is that assertion in one place - it creates the
 * directory, initialises the repository, and refuses to hand it back unless
 * `git rev-parse --show-toplevel` is that directory and nothing else.
 *
 * Usage:
 *   const repo = initTempRepo('release-order-');
 *   repo.write('a.txt', 'one\n');      // writes only inside the temp directory
 *   repo.git(['add', '.']);
 *   repo.cleanup();
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const IDENTITY = {
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@example.invalid',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.invalid',
};

export function initTempRepo(prefix = 'git-fixture-') {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  const env = { ...process.env, ...IDENTITY };
  const git = (args, opts = {}) =>
    execFileSync('git', args, { cwd: dir, env, encoding: 'utf8', ...opts }).trim();

  git(['init', '-q']);

  // The assertion this file exists for. If a run resolves to some other
  // repository - an inherited GIT_DIR, a directory that is already inside a
  // worktree - this throws here, before a single write, instead of committing
  // into the tree under test.
  const toplevel = realpathSync(git(['rev-parse', '--show-toplevel']));
  if (toplevel !== dir) {
    throw new Error(
      `git-fixture: refusing to use this repository. git resolves to ${toplevel}, not the temp directory ${dir}. A test must never write into the tree it is testing.`
    );
  }

  // The toplevel alone is not enough. With GIT_DIR pointing at another
  // repository, git init re-initialises THAT repository and --show-toplevel
  // still answers with this directory, so the first check passes while commits
  // go somewhere else entirely. Ask where the git directory is as well, and
  // require it to be this directory's own .git.
  const gitDir = realpathSync(git(['rev-parse', '--absolute-git-dir']));
  const expected = realpathSync(join(dir, '.git'));
  if (gitDir !== expected) {
    throw new Error(
      `git-fixture: refusing to use this repository. git is writing to ${gitDir}, not ${expected}. A test must never write into the tree it is testing.`
    );
  }

  return {
    dir,
    env,
    git,
    write: (name, content) => writeFileSync(join(dir, name), content),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}
