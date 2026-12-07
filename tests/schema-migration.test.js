/**
 * tests/schema-migration.test.js — (v5.17.242) the migrate() branch every
 * shipped document takes now.
 *
 * Before the stamp moved to 3, a data/*.json document (all still stamped 2)
 * hit migrate()'s fast path, `raw.schema_version === SCHEMA_VERSION`. After the
 * bump every shipped document takes the "has categories, wrong stamp" spread
 * branch instead, and that branch had no test of its own: the planner emptied
 * it and only the shell-hash contract noticed, which flags any hashed edit
 * rather than content loss. So this pins what the branch must preserve.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { migrate } from '../js/core/migration.js';
import { SCHEMA_VERSION } from '../js/core/config.js';

// Why this fixture is relative (SCHEMA_VERSION - 1) while the hydrate guard's
// literal 2 is deliberately literal: they protect opposite things. Here the
// question is "does the previous stamp take the migration branch", which moves
// with every bump, so a literal would go stale and test the fast path by
// accident. There the question is "does the payload every reader actually has
// on disk still load", and that number does NOT move with the constant - a
// relative version would follow the stamp down and stay green while real
// payloads were being refused. Do not make either one match the other.
test('a document stamped by the previous schema keeps its metadata and every item', () => {
  const doc = {
    schema_version: SCHEMA_VERSION - 1,
    metadata: {
      id: 'sample',
      name: { en: 'Sample', ar: 'Sample' },
      description: { en: '', ar: '' },
      version: '1.0.0',
    },
    categories: [
      {
        id: 'morning',
        name: { en: 'Morning', ar: 'Morning' },
        items: [
          { id: 'm1', en: 'one' },
          { id: 'm2', en: 'two' },
        ],
      },
    ],
  };

  const out = migrate(doc, 'sample');

  assert.equal(out.schema_version, SCHEMA_VERSION, 'the stamp moves forward');
  assert.deepEqual(out.metadata, doc.metadata, 'metadata survives untouched');
  assert.equal(out.categories.length, 1, 'the category survives');
  assert.deepEqual(
    out.categories[0].items.map((it) => it.id),
    ['m1', 'm2'],
    'both items survive, in order'
  );
});

test('a document already on this stamp is returned as-is, not re-stamped', () => {
  // The fast path is the other half of the branch: no copy, no re-stamp.
  const doc = { schema_version: SCHEMA_VERSION, metadata: { id: 'x' }, categories: [] };
  assert.equal(migrate(doc), doc, 'the same object comes back');
});
