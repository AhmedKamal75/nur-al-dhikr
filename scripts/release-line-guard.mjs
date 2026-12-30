/**
 * scripts/release-line-guard.mjs — does this head contain what is already live?
 *
 * (2026-12-30) review/perf-1 was cut from 14ba58ee, before 5.17.390 shipped on
 * ce0b50ad. Nothing noticed. The fast leg was green, the review marker was
 * written, the reviewer read the delta - and a push from that head to main would
 * have reverted docs/RELEASES.md, data/duas.json, data/whats-new.json and the
 * version markers back to 5.17.389, deleting a shipped release from main with
 * every light green.
 *
 * The one command that caught it is `git merge-base --is-ancestor origin/main
 * HEAD`, so that is the guard, and it runs before the fast leg rather than after
 * it: a head that would delete a release should die in a second, not in minute
 * forty-six with four pieces already green.
 *
 * `run` is injected so the refusal itself can be tested without a repository.
 */

/**
 * @param {(args: string[]) => string} run runs one git command, throws on failure
 * @returns {{ok: true} | {ok: false, reason: string}}
 */
export function headContainsMain(run) {
  let hasMain = false;
  try {
    run(['rev-parse', '--verify', '--quiet', 'origin/main']);
    hasMain = true;
  } catch {
    hasMain = false;
  }
  if (!hasMain) {
    return {
      ok: false,
      reason:
        'origin/main is not available in this clone, so nothing can say whether this head ' +
        'contains the live release. Fetch it first: a release head that silently reverts a ' +
        'release is worse than a late one.',
    };
  }
  try {
    run(['merge-base', '--is-ancestor', 'origin/main', 'HEAD']);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason:
        'this head does not contain origin/main, so pushing it to main would revert commits ' +
        'that are already live. Merge or rebase origin/main into the release head first, then ' +
        'regenerate any generated files (npm run snapshot-shell, npm run gen) rather than ' +
        'resolving them by hand.',
    };
  }
}
