/**
 * tests/audioQueueLabels.test.js — C71: the two removal controls in a
 * recitation queue say what they remove.
 *
 * Before this, both the queue's trash button and each range's remove button
 * were announced as "Delete". The names now carry the visible queue name and
 * the exact reference the row shows, and the mandatory case is a queue holding
 * the same range twice: the two removal buttons must be distinguishable, with
 * different positions and the same reference.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { renderAudio } from '../js/views/audioManager.js';

const FSI = '\u2068';
const PDI = '\u2069';
const LRI = '\u2066';
/** Strip the bidi isolates so a label can be compared with the visible text. */
const plain = (s) => s.split(FSI).join('').split(PDI).join('').split(LRI).join('');

function stateWith(lang, name, items) {
  const s = initialState();
  return {
    ...s,
    settings: { ...s.settings, language: lang },
    playlists: [{ id: 'p1', name, items }],
  };
}

/** aria-label values of the buttons with this data-action, in document order. */
function labelsFor(html, action) {
  const out = [];
  const re = new RegExp(`<button[^>]*data-action="${action}"[^>]*>`, 'g');
  for (const m of html.matchAll(re)) {
    const label = /aria-label="([^"]*)"/.exec(m[0]);
    if (label) out.push(label[1]);
  }
  return out;
}

const SAME_RANGE_TWICE = [
  { surah: 2, from: 1, to: 5 },
  { surah: 2, from: 1, to: 5 },
];

describe('C71: queue and range removal are told apart', () => {
  for (const lang of ['en', 'ar']) {
    test(`${lang}: the same range twice gives two distinguishable names`, () => {
      const html = renderAudio(
        stateWith(lang, lang === 'en' ? 'Morning' : 'الصباح', SAME_RANGE_TWICE)
      );
      const removes = labelsFor(html, 'playlist-remove-item');
      assert.equal(removes.length, 2, 'two range removal buttons');
      assert.notEqual(removes[0], plain(removes[1]), 'the two names must differ');
      assert.notEqual(removes[0], removes[1]);

      // Positions 1 and 2, each isolated as an LTR run, in that order.
      assert.ok(
        removes[0].includes(`${LRI}1${PDI}`),
        `first name carries position 1: ${removes[0]}`
      );
      assert.ok(
        removes[1].includes(`${LRI}2${PDI}`),
        `second name carries position 2: ${removes[1]}`
      );

      // Both name the same visible reference, taken from the row itself.
      const visible = [
        ...html.matchAll(/<span class="queue-row__item-label" dir="auto">([^<]*)<\/span>/g),
      ].map((m) => m[1]);
      assert.equal(visible.length, 2);
      assert.equal(visible[0], visible[1], 'both rows show the same reference');
      for (const label of removes) {
        assert.ok(
          plain(label).includes(plain(visible[0])),
          `name "${plain(label)}" must contain the shown reference "${visible[0]}"`
        );
        assert.ok(
          label.includes(`${LRI}${visible[0]}${PDI}`),
          'the reference is an isolated LTR run'
        );
      }

      // The queue name is isolated as a first-strong run, and present.
      const queueName = lang === 'en' ? 'Morning' : 'الصباح';
      for (const label of removes) {
        assert.ok(
          label.includes(`${FSI}${queueName}${PDI}`),
          `name must carry the queue name: ${label}`
        );
      }

      // The whole-queue button names the queue and describes a different action.
      const queueLabels = labelsFor(html, 'playlist-delete');
      assert.equal(queueLabels.length, 1);
      assert.ok(
        queueLabels[0].includes(`${FSI}${queueName}${PDI}`),
        'queue button names the queue'
      );
      assert.equal(
        queueLabels[0].includes(`${LRI}1${PDI}`),
        false,
        'queue button is not a range button'
      );
      for (const label of removes) assert.notEqual(queueLabels[0], label);
      // Different verb, not just different arguments.
      const verb = lang === 'en' ? 'Delete queue' : 'حذف قائمة التلاوة';
      assert.ok(
        plain(queueLabels[0]).includes(verb),
        `queue label reads "${plain(queueLabels[0])}"`
      );
    });
  }

  test('a mixed-script name with punctuation stays intact and still matches the row', () => {
    const name = `Riyāḍ "quotes" & <tags> ١٢`;
    const html = renderAudio(stateWith('en', name, SAME_RANGE_TWICE));
    const queueLabels = labelsFor(html, 'playlist-delete');
    assert.equal(queueLabels.length, 1);
    // The attribute did not break: the label is one value, and the name inside
    // it is escaped, not raw.
    const label = queueLabels[0];
    assert.equal(
      label.includes('"quotes"'),
      false,
      'the raw quote must not survive into the attribute'
    );
    assert.ok(label.includes('&quot;quotes&quot;'), 'the quote is escaped as attribute text');
    assert.ok(label.includes('&amp;'), 'the ampersand is escaped');
    assert.ok(label.includes('&lt;tags&gt;'), 'the angle brackets are escaped');
    // And the visible name the reader sees is the same text.
    const shown = /<span class="queue-row__name">([^<]*)<\/span>/.exec(html);
    assert.ok(shown, 'the queue name is shown');
    assert.equal(shown[1], 'Riyāḍ &quot;quotes&quot; &amp; &lt;tags&gt; ١٢');
    assert.ok(label.includes(shown[1]), 'the label carries exactly the shown name');
  });

  test('the remove handler and the confirmation are untouched', () => {
    // Scope guard: this change is names only. The actions, their data, and the
    // queue confirmation string are exactly what they were.
    const html = renderAudio(stateWith('en', 'Morning', SAME_RANGE_TWICE));
    assert.ok(html.includes('data-action="playlist-remove-item" data-id="p1" data-index="0"'));
    assert.ok(html.includes('data-action="playlist-remove-item" data-id="p1" data-index="1"'));
    assert.ok(html.includes('data-action="playlist-delete" data-id="p1"'));
  });
});
