#!/usr/bin/env node
/**
 * scripts/shell-version-guard.mjs — (v5.17.297) the silent-update guard.
 *
 * A returning reader only ever receives new app bytes when the browser
 * installs a new service worker, and that happens only when sw.js's own
 * bytes change. So: if any APP_SHELL file differs between two main commits,
 * sw.js's VERSION must differ too. The committed snapshot
 * (tests/app-shell-hashes.json) cannot enforce this, because it is re-stamped
 * by the very commit that would break the rule.
 *
 * Usage:
 *   node scripts/shell-version-guard.mjs --from <ref> --to <ref>
 *
 * Exit 0: pass (no shipped byte moved, or it moved with the version).
 * Exit 1: violation — bytes moved and VERSION did not. Lists the files.
 * Exit 2: usage or git error.
 *
 * The hashing is `hashShell`'s definition of a shipped byte, applied to git
 * blobs instead of the working tree, so there is one definition and not two.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAppShell, shellEntryToPath } from '../tests/helpers/shell-hash.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function versionOf(swText) {
  return /const VERSION = '([^']+)'/.exec(swText)?.[1] ?? null;
}

/** sha256 of every APP_SHELL entry (+ sw.js) as it exists in one git tree. */
export function shellHashesAt(ref) {
  const git = (args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 128 * 1024 * 1024 });
  const sw = git(['show', `${ref}:sw.js`]).toString('utf8');
  const paths = [...parseAppShell(sw).map(shellEntryToPath), 'sw.js'];
  const files = {};
  for (const p of paths) {
    try {
      files[p] = createHash('sha256')
        .update(git(['show', `${ref}:${p}`]))
        .digest('hex');
    } catch {
      // Absent in that tree: treated as removed by the comparison below.
    }
  }
  return { version: versionOf(sw), files };
}

/**
 * The decision, pure: given the two trees' hashes and versions, is this a
 * silent update? Exported so the rule can be unit-tested without git.
 */
export function evaluateShellVersionGuard({ from, to }) {
  const paths = new Set([...Object.keys(from.files), ...Object.keys(to.files)]);
  const changed = [...paths].filter((p) => from.files[p] !== to.files[p]).sort();
  if (!changed.length) {
    return { ok: true, changed, reason: 'no shipped byte changed' };
  }
  if (from.version !== to.version) {
    return {
      ok: true,
      changed,
      reason: `shipped bytes changed and the worker version moved ${from.version} -> ${to.version}`,
    };
  }
  return {
    ok: false,
    changed,
    reason:
      `shipped bytes changed at ${to.version} while the worker version stayed put: ` +
      'a returning reader will never receive these bytes',
  };
}

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : null;
}

function isZeroSha(ref) {
  return /^0+$/.test(ref || '');
}

function resolveFromRef(requested, to) {
  if (requested && !isZeroSha(requested)) {
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', requested, to], { cwd: ROOT });
      return { ref: requested, note: `compared against ${requested}` };
    } catch {
      return {
        ref: `${to}^`,
        note: `fell back to ${to}^ because ${requested} is not an ancestor of ${to} (force-push?)`,
      };
    }
  }
  return {
    ref: `${to}^`,
    note: `fell back to ${to}^ because --from was ${requested ? 'all zeros (first push)' : 'not given'}`,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const to = argValue('--to') || 'HEAD';
  const requested = argValue('--from');
  if (!to) {
    console.error('usage: node scripts/shell-version-guard.mjs --from <ref> --to <ref>');
    process.exit(2);
  }
  let from;
  try {
    from = resolveFromRef(requested, to);
    const verdict = evaluateShellVersionGuard({
      from: shellHashesAt(from.ref),
      to: shellHashesAt(to),
    });
    console.log(`shell-version-guard: ${from.note}`);
    if (verdict.ok) {
      console.log(`shell-version-guard: pass — ${verdict.reason}`);
      process.exit(0);
    }
    console.error(`shell-version-guard: FAIL — ${verdict.reason}`);
    console.error('changed shipped files:');
    for (const p of verdict.changed) console.error(`  ${p}`);
    console.error(
      'A reader with the cached shell keeps the old bytes until the worker version moves. ' +
        'Bump the version markers and re-stamp, or revert the shipped change.'
    );
    process.exit(1);
  } catch (err) {
    console.error(`shell-version-guard: could not compare (${err.message})`);
    process.exit(2);
  }
}
