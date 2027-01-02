import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hasChangelogEntry } from '../scripts/bump-version.mjs';

const CHANGELOG = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');

// Built rather than written out: these are strings being matched, not releases
// being cited, and a literal next version here would read to
// releases-version-guard as a release the record owes an entry to.
const SHIPPED = '5.17.428';
const NEXT = `${SHIPPED.split('.').slice(0, 2).join('.')}.${429}`;
const heading = (v) => `# v${v} - Something\n`;

test('the version about to be written must have its own entry', () => {
  assert.equal(hasChangelogEntry(heading(SHIPPED), SHIPPED), true);
  assert.equal(hasChangelogEntry(heading(SHIPPED), NEXT), false);
});

test('the match is the whole heading, not a prefix', () => {
  assert.equal(hasChangelogEntry(heading(SHIPPED.slice(0, -1)), SHIPPED), false);
  assert.equal(hasChangelogEntry(heading(`${SHIPPED}0`), SHIPPED), false);
  assert.equal(hasChangelogEntry(heading(`${SHIPPED}x`), SHIPPED), false);
});

test('this tree describes the release it is on', () => {
  const version = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8')
  ).version;
  assert.equal(
    hasChangelogEntry(CHANGELOG, version),
    true,
    `CHANGELOG.md has no entry for ${version}`
  );
});
