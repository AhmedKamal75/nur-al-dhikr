/**
 * tests/whats-new.test.js — C40 (v5.17.224): the What's new surface.
 * data/whats-new.json is generated from docs/RELEASES.md (staleness is a
 * test failure), About lists the last five passively, Arabic shows the
 * Arabic line or says once that older notes are in English, and the update
 * toast names the version the waiting worker reports.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  WHATS_NEW_COUNT,
  auditReleaseLines,
  auditWhatsNew,
  buildWhatsNew,
  cleanWhatsNew,
  entryForLang,
  firstSentences,
  parseReleases,
} from '../js/domain/whatsNew.js';
import { whatsNewHTML, renderAbout } from '../js/views/about.js';
import { store, actions } from '../js/core/state.js';
import { initialState } from '../js/core/state/initial.js';
import { ensureWhatsNew } from '../js/app/lazyData.js';
import {
  askWorkerVersion,
  offerUpdate,
  updatePromptText,
  versionFromCacheName,
} from '../js/app/updatePrompt.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const MD = `# Notes

## v5.20.3 - Newest
- First sentence is short. Second sentence follows. Third is dropped.
- A later bullet is detail and never shown.
Arabic: ملخص عربي
Date: 2026-12-09

## v5.20.2 - Middle
- A note with no Arabic and no date, \`code\` and **bold** words stripped.

## v5.20.1 - Oldest
- Only note.

## v5.20.0 - Beyond the window
- Never shown.
`;

describe('generated file', () => {
  test('data/whats-new.json matches what RELEASES.md generates (stale = fail)', () => {
    const generated = `${JSON.stringify(buildWhatsNew(read('docs/RELEASES.md')), null, 2)}\n`;
    assert.equal(read('data/whats-new.json'), generated, 'run: node scripts/whats-new.mjs --write');
  });
  test('the staleness check really trips when RELEASES.md gains an entry', () => {
    const real = read('docs/RELEASES.md');
    const fresh = buildWhatsNew(`## v9.9.9 - Next\n- Something new.\n\n${real}`);
    assert.notEqual(JSON.stringify(fresh), JSON.stringify(JSON.parse(read('data/whats-new.json'))));
  });
  test('newest card row is the newest entry with a bullet, and carries an Arabic line and a date', () => {
    const doc = JSON.parse(read('data/whats-new.json'));
    assert.equal(doc.releases.length, WHATS_NEW_COUNT);
    // (2026-12-31, Main) THE NEWEST CARD ROW IS THE NEWEST THING A READER WAS TOLD, which is the newest
    // entry in the notes that carries a bullet. This used to assert it equals package.json's version,
    // and that assertion made a bookkeeping release impossible: the app shows the first bullet of an
    // entry, an entry with no bullet produces no card, so on a release that changes nothing a reader
    // sees the newest row is still the last release he heard about. The release was right and the
    // assertion was the old rule.
    //
    // It still catches a stale data/whats-new.json, because a stale file disagrees with this parse -
    // and it is written as a parse rather than as "trust the generator", so a change in what the
    // generator emits has to agree with the notes rather than with itself.
    const blocks = read('docs/RELEASES.md').split(/^## v/m).slice(1);
    const newestBulleted = blocks
      .map((block) => ({
        version: (block.match(/^(\d+\.\d+\.\d+)/) || [])[1],
        body: /^\s*-\s+\S/m.test(block),
      }))
      .find((entry) => entry.version && entry.body);
    assert.ok(newestBulleted, 'no entry in the notes carries a bullet');
    assert.equal(doc.releases[0].version, newestBulleted.version);
    assert.ok(doc.releases[0].ar && /[\u0600-\u06FF]/.test(doc.releases[0].ar));
    assert.match(doc.releases[0].date, /^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('parsing', () => {
  test('entries come newest first, limited, with Arabic, date, first bullet only', () => {
    const r = parseReleases(MD, 3);
    assert.deepEqual(
      r.map((x) => x.version),
      ['5.20.3', '5.20.2', '5.20.1']
    );
    assert.equal(r[0].title, 'Newest');
    assert.equal(r[0].ar, 'ملخص عربي');
    assert.equal(r[0].date, '2026-12-09');
    // (v5.17.370) THE WHOLE BULLET, not its first sentence. The sentence cut
    // is gone: every entry the list could show used to stop mid-thought in
    // English while the Arabic line was stored whole. What is left is the
    // bullet rule - the app shows the first bullet, and a note with more than
    // one says so with a mark rather than stopping without a sign.
    assert.equal(
      r[0].en,
      'First sentence is short. Second sentence follows. Third is dropped.\u00a0\u2026'
    );
    assert.equal(r[1].ar, null);
    assert.equal(r[1].date, null);
    assert.equal(r[1].en, 'A note with no Arabic and no date, code and bold words stripped.');
    assert.equal(parseReleases(MD, 10).length, 4);
    assert.equal(parseReleases(MD).length, 4);
  });
  test('first-sentence truncation', () => {
    const long = `${'A'.repeat(100)}. Second one.`;
    assert.equal(
      firstSentences(long),
      `${'A'.repeat(100)}.\u00a0…`,
      'a long first sentence stands alone, and the dropped second is marked'
    );
    // (v5.17.228) a mark after a sentence stop keeps a NO-BREAK space: glued,
    // "copy.…" reads as a typo at 12px, and with a regular space the mark
    // wrapped alone onto its own line at several phone widths.
    assert.equal(firstSentences('Done. More. Later.'), 'Done. More.\u00a0\u2026');
    // A cut in the middle of a word stays glued to it - no space, no orphan.
    const midWord = firstSentences('word '.repeat(100) + 'end.');
    assert.ok(midWord.endsWith('word\u2026'), midWord.slice(-8));
    assert.ok(!midWord.includes(' \u2026'), 'a mid-word cut never gets a space');
    // (v5.17.228) the 90-character boundary itself: 89 takes the second
    // sentence, 90 does not, and the dropped one is marked either way.
    assert.equal(firstSentences(`${'A'.repeat(88)}. Bee.`), `${'A'.repeat(88)}. Bee.`);
    assert.equal(firstSentences(`${'A'.repeat(89)}. Bee.`), `${'A'.repeat(89)}.\u00a0…`);
    // (v5.17.228) a dropped tail is marked, never silent
    assert.equal(
      firstSentences('Short one. Another here. Third.'),
      'Short one. Another here.\u00a0\u2026'
    );
    const huge = `${'word '.repeat(100)}end.`;
    const out = firstSentences(huge);
    assert.ok(out.length <= 280 && out.endsWith('…'), out.length);
    assert.ok(!out.slice(0, -1).endsWith(' '));
    assert.equal(firstSentences(''), '');
    assert.equal(firstSentences('No end punctuation'), 'No end punctuation');
  });
  test('auditWhatsNew: an in-app note must be the start of its RELEASES.md note, and say when it stops', () => {
    const md = (body, ar) =>
      `## v1.0.0 - T\n- ${body}\n${ar ? `  Arabic: ${ar}\n` : ''}  Date: 2026-01-01\n`;
    const honest = md('First one. Second one.', 'عربي');
    assert.deepEqual(auditWhatsNew(honest, buildWhatsNew(honest)), []);
    // The #133 shape: the English stops at the first sentence, unmarked.
    const three = md('First one. Second one. Third one.');
    const silent = buildWhatsNew(three);
    silent.releases[0].en = 'First one.';
    const dropped = auditWhatsNew(three, silent).join(' ');
    assert.match(dropped, /1\.0\.0/);
    assert.match(dropped, /does not say so/);
    assert.match(dropped, /Fix:/);
    // Marked, it is honest.
    silent.releases[0].en = 'First one.\u00a0…';
    assert.deepEqual(auditWhatsNew(three, silent), []);
    // Not the start of the note at all.
    silent.releases[0].en = 'Second one.';
    const misaligned = auditWhatsNew(three, silent).join(' ');
    assert.match(misaligned, /does not begin with/);
    assert.match(misaligned, /whats-new --write/);
    // The Arabic line must match RELEASES.md exactly.
    const arabic = buildWhatsNew(honest);
    arabic.releases[0].ar = 'شيء آخر';
    const drifted = auditWhatsNew(honest, arabic).join(' ');
    assert.match(drifted, /Arabic line differs/);
    assert.match(drifted, /RELEASES\.md/);
  });
  test('cleanWhatsNew drops malformed rows and keeps well-formed ones', () => {
    const out = cleanWhatsNew({
      releases: [
        { version: '1.2.3', title: 'T', date: '2026-01-02', en: 'E', ar: 'ع' },
        { version: '<script>', en: 'x' },
        null,
        { version: '1.2.2', date: 'nope', en: 5 },
      ],
    });
    assert.deepEqual(out, [
      { version: '1.2.3', title: 'T', titleAr: null, date: '2026-01-02', en: 'E', ar: 'ع' },
      { version: '1.2.2', title: '', titleAr: null, date: null, en: '', ar: null },
    ]);
    assert.deepEqual(cleanWhatsNew(null), []);
  });
  test('entryForLang: Arabic line when present, flagged English otherwise', () => {
    // (v5.17.327, C100) This used to assert `title: ''` for Arabic - the defect
    // itself, pinned as the contract: the list showed a date and no name. The
    // contract now is the Arabic title when there is one and the English title
    // when there is not, because a Latin name in an Arabic list reads as a name
    // and a blank heading reads as an unfinished app.
    const e = { version: '1.0.0', title: 'T', titleAr: 'ع', date: null, en: 'English', ar: 'عربي' };
    assert.deepEqual(entryForLang(e, 'ar'), { text: 'عربي', english: false, title: 'ع' });
    assert.deepEqual(entryForLang({ ...e, titleAr: null }, 'ar'), {
      text: 'عربي',
      english: false,
      title: 'T',
    });
    assert.deepEqual(entryForLang({ ...e, ar: null }, 'ar'), {
      text: 'English',
      english: true,
      title: 'T',
    });
    assert.deepEqual(entryForLang(e, 'en'), { text: 'English', english: false, title: 'T' });
  });
});

const rel = (v, ar) => ({ version: v, title: `T${v}`, date: null, en: `English ${v}.`, ar });

describe('About section', () => {
  test('Arabic: English fallback + the single plain line only when an entry lacks Arabic', () => {
    const mixed = { whatsNew: { releases: [rel('2.0.0', 'عربي ٢'), rel('1.0.0', null)] } };
    const html = whatsNewHTML(mixed, 'ar');
    assert.equal(html.split('ملاحظات الإصدارات هذه بالإنجليزية').length - 1, 1);
    assert.match(html, /عربي ٢/);
    assert.match(html, /English 1\.0\.0\./);
    const allAr = whatsNewHTML(
      { whatsNew: { releases: [rel('2.0.0', 'عربي ٢'), rel('1.9.0', 'عربي ١')] } },
      'ar'
    );
    assert.doesNotMatch(allAr, /بالإنجليزية/);
    assert.doesNotMatch(allAr, /English 2\.0\.0/);
  });
  test('Arabic: the English-only line sits above the first entry that lacks Arabic', () => {
    const html = whatsNewHTML(
      { whatsNew: { releases: [rel('3.0.0', 'عربي ٣'), rel('2.0.0', null), rel('1.0.0', null)] } },
      'ar'
    );
    const note = html.indexOf('ملاحظات الإصدارات هذه بالإنجليزية');
    assert.ok(note > 0, 'the line is shown once');
    assert.equal(html.split('ملاحظات الإصدارات هذه بالإنجليزية').length - 1, 1);
    // Above the first entry without Arabic, below the newest entry that has one.
    assert.ok(note > html.indexOf('عربي ٣'), 'never above an entry with its own Arabic');
    assert.ok(note < html.indexOf('English 2\.0\.0') || note < html.indexOf('English 2.0.0'));
    assert.ok(note < html.indexOf('English 1.0.0'));
  });
  test('Arabic: no line at all when the newest entry lacks Arabic only', () => {
    const html = whatsNewHTML({ whatsNew: { releases: [rel('2.0.0', null)] } }, 'ar');
    assert.equal(html.split('ملاحظات الإصدارات هذه بالإنجليزية').length - 1, 1);
    assert.ok(html.indexOf('ملاحظات الإصدارات هذه بالإنجليزية') < html.indexOf('English 2.0.0'));
  });
  test('English never shows the English-only line; shows version, title and date', () => {
    const html = whatsNewHTML(
      { whatsNew: { releases: [{ ...rel('2.0.0', 'عربي'), date: '2026-12-05' }] } },
      'en'
    );
    assert.doesNotMatch(html, /in English for now/);
    assert.match(html, /Version 2\.0\.0/);
    assert.match(html, /T2\.0\.0/);
    // (v5.17.316, C84) the date is rendered as a date a reader reads, not an
    // ISO string; the slice still carries the ISO form.
    assert.match(html, /5 December 2026/);
    assert.doesNotMatch(html, /2026-12-05/);
    assert.match(html, /English 2\.0\.0\./);
    assert.doesNotMatch(html, /عربي/, 'EN reader sees the English note');
  });
  test('closed by default, loading and failed states, text escaped', () => {
    const html = whatsNewHTML({ whatsNew: { releases: null, failed: false } }, 'en');
    assert.match(html, /<details class="panel about-disclosure" id="about-whats-new">/);
    assert.doesNotMatch(html, /<details[^>]*\bopen\b/);
    assert.match(html, /Loading the latest notes/);
    assert.match(
      whatsNewHTML({ whatsNew: { releases: null, failed: true } }, 'en'),
      /could not be loaded/
    );
    const evil = whatsNewHTML(
      { whatsNew: { releases: [{ ...rel('1.0.0', null), en: '<img src=x onerror=1>' }] } },
      'en'
    );
    assert.doesNotMatch(evil, /<img/);
  });
  test('the real About renders the section', () => {
    const state = { ...initialState(), whatsNew: { releases: [rel('3.0.0', 'ع')], failed: false } };
    state.library = { documents: {} };
    assert.match(renderAbout(state, {}), /id="about-whats-new"/);
  });
});

describe('loading (real ensureWhatsNew + reducer)', () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => {
    store.dispatch(actions.setWhatsNew(null));
    store.dispatch({ type: 'WHATS_NEW_READY', releases: undefined });
  });
  test('ensureWhatsNew fetches the bundled file and fills the slice', async () => {
    const seen = [];
    globalThis.fetch = async (u) => {
      seen.push(String(u));
      return new Response(JSON.stringify(JSON.parse(read('data/whats-new.json'))), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    try {
      store.dispatch({ type: 'WHATS_NEW_READY', releases: undefined });
      assert.equal(await ensureWhatsNew(), true);
      assert.ok(seen.some((u) => u.includes('data/whats-new.json')));
      assert.equal(store.getState().whatsNew.releases.length, WHATS_NEW_COUNT);
      assert.equal(store.getState().whatsNew.failed, false);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
  test('a failed load flags failed and leaves releases null', async () => {
    globalThis.fetch = async () => new Response('{}', { status: 500 });
    try {
      store.dispatch({ type: 'WHATS_NEW_READY', releases: undefined });
      await ensureWhatsNew();
      assert.equal(store.getState().whatsNew.releases, null);
      assert.equal(store.getState().whatsNew.failed, true);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
  test('stateSub loads it only when About is the active view', () => {
    const sub = read('js/app/stateSub.js');
    assert.match(sub, /state\.activeView === VIEWS\.ABOUT[\s\S]{0,120}ensureWhatsNew\(\)/);
  });
});

describe('update prompt', () => {
  const fakeChannel = (reply) => () => {
    const ch = { port1: {}, port2: {} };
    ch.reply = (v) => ch.port1.onmessage?.({ data: { type: 'version', version: v } });
    ch._r = reply;
    return ch;
  };
  const workerThatAnswers = (version) => ({
    sent: [],
    postMessage(msg, ports) {
      this.sent.push(msg);
      if (msg?.type === 'GET_VERSION') setTimeout(() => this.chan.reply(version), 0);
    },
    chan: null,
  });

  test('versionFromCacheName', () => {
    assert.equal(versionFromCacheName('nur-al-dhikr-v5.17.224'), '5.17.224');
    assert.equal(versionFromCacheName('nur-al-dhikr'), null);
    assert.equal(versionFromCacheName(undefined), null);
    assert.equal(versionFromCacheName('x-v1.2'), null);
  });
  test('sw.js answers GET_VERSION with its own VERSION, which matches package.json', () => {
    const sw = read('sw.js');
    assert.match(
      sw,
      /event\.data\.type === 'GET_VERSION'\) \{[\s\S]{0,200}postMessage\(\{ type: 'version', version: VERSION \}\)/
    );
    const v = /const VERSION = '([^']+)'/.exec(sw)[1];
    assert.equal(versionFromCacheName(v), JSON.parse(read('package.json')).version);
  });
  test('asks the worker and reads its version; silence resolves null', async () => {
    const worker = workerThatAnswers('nur-al-dhikr-v7.8.9');
    const createChannel = () => (worker.chan = fakeChannel()());
    assert.equal(await askWorkerVersion(worker, { createChannel }), '7.8.9');
    assert.equal(worker.sent[0].type, 'GET_VERSION');
    const mute = { postMessage() {} };
    assert.equal(
      await askWorkerVersion(mute, { timeoutMs: 5, createChannel: fakeChannel() }),
      null
    );
    const broken = {
      postMessage() {
        throw new Error('x');
      },
    };
    assert.equal(await askWorkerVersion(broken, { createChannel: fakeChannel() }), null);
  });
  test('toast text names the version in EN and AR, plain line without one', () => {
    assert.equal(
      updatePromptText('5.17.224', 'en'),
      'Version 5.17.224 is ready. After refreshing, see What’s new in About.'
    );
    assert.match(updatePromptText('5.17.224', 'ar'), /^يتوفر الإصدار 5\.17\.224\./);
    assert.equal(updatePromptText(null, 'en'), 'A new version is ready');
  });
  test('the real offer shows a persistent toast naming the version, and Refresh skips waiting', async () => {
    const worker = workerThatAnswers('nur-al-dhikr-v5.17.224');
    const toasts = [];
    const listeners = [];
    const timers = [];
    let reloads = 0;
    const deps = {
      showToast: (text, opts) => toasts.push({ text, opts }),
      getLang: () => 'en',
      reload: () => reloads++,
      win: { addEventListener: (n, fn, o) => listeners.push({ n, fn, o }) },
      setTimer: (fn, ms) => timers.push({ fn, ms }),
    };
    const origMC = globalThis.MessageChannel;
    globalThis.MessageChannel = function () {
      return (worker.chan = fakeChannel()());
    };
    try {
      await offerUpdate(worker, deps);
    } finally {
      globalThis.MessageChannel = origMC;
    }
    assert.equal(toasts.length, 1);
    assert.match(toasts[0].text, /^Version 5\.17\.224 is ready\./);
    assert.equal(toasts[0].opts.duration, 0);
    assert.equal(toasts[0].opts.actionLabel, 'Refresh');
    toasts[0].opts.onAction();
    assert.ok(worker.sent.includes('SKIP_WAITING'));
    assert.equal(listeners[0].n, 'controllerchange');
    listeners[0].fn();
    assert.equal(reloads, 1);
    assert.equal(timers[0].ms, 4000);
  });
  test('a worker that does not answer still gets the plain offer', async () => {
    const toasts = [];
    const origMC = globalThis.MessageChannel;
    globalThis.MessageChannel = function () {
      return { port1: {}, port2: {} };
    };
    const realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms, ...a) => realSetTimeout(fn, ms > 100 ? 5 : ms, ...a);
    try {
      await offerUpdate(
        { postMessage() {} },
        {
          showToast: (text) => toasts.push(text),
          getLang: () => 'en',
          reload() {},
          win: { addEventListener() {} },
        }
      );
    } finally {
      globalThis.MessageChannel = origMC;
      globalThis.setTimeout = realSetTimeout;
    }
    assert.deepEqual(toasts, ['A new version is ready']);
  });
  test('triggers.js routes the offer through updatePrompt', () => {
    assert.match(
      read('js/app/triggers.js'),
      /offerUpdate as offerUpdateToast[\s\S]*offerUpdateToast\(worker/
    );
  });
});

describe('review pins (C40 delta)', () => {
  test('prettier-formatted entry (indented Arabic/Date lines) still parses', () => {
    const md = '## v1.0.1 - T\n- Note one.\n  Arabic: عربي\n  Date: 2026-12-05\n';
    const [e] = parseReleases(md);
    assert.equal(e.ar, 'عربي');
    assert.equal(e.date, '2026-12-05');
    assert.equal(e.en, 'Note one.');
  });
  test('only the first bullet is the note, later bullets never leak in', () => {
    // (v5.17.370) the first bullet is the whole note, and a note that carries
    // more bullets is marked as continuing rather than cut mid-sentence.
    const md = '## v1.0.2 - T\n- First note.\n- Second bullet detail.\n- Third.\n';
    assert.equal(parseReleases(md)[0].en, 'First note.\u00a0\u2026');
    assert.ok(!parseReleases(md)[0].en.includes('Second bullet detail'));
  });
  test('title and date are isolated LTR so Arabic lines keep their order', () => {
    const html = whatsNewHTML(
      { whatsNew: { releases: [{ ...rel('2.0.0', null), date: '2026-12-05' }] } },
      'ar'
    );
    assert.match(html, /<bdi dir="ltr">T2\.0\.0<\/bdi>/);
    // The bdi keeps the date in one run; the run is now a formatted date, and
    // in Arabic that means Arabic-Indic digits.
    assert.match(html, /<bdi class="about-whatsnew__date">٥ ديسمبر ٢٠٢٦<\/bdi>/);
  });
});

describe('(B168) the audit sees every bullet and every Arabic line', () => {
  const row = (en, ar) => ({
    releases: [{ version: '5.20.3', title: 'Newest', date: null, en, ar }],
  });
  const TWO_BULLETS = [
    '## v5.20.3 - Newest',
    '- First bullet.',
    '- Second bullet, which the in-app note never shows.',
    'Arabic: ملخص عربي',
    '',
  ].join('\n');

  test('a second bullet the in-app note stops before is a failure, not silence', () => {
    const problems = auditWhatsNew(TWO_BULLETS, row('First bullet.', 'ملخص عربي'));
    assert.equal(problems.length, 1, problems.join(' | '));
    assert.match(problems[0], /stops before the end of its docs\/RELEASES\.md note/);
  });

  test('the same note with the cut marked passes', () => {
    assert.deepEqual(auditWhatsNew(TWO_BULLETS, row('First bullet.\u00a0…', 'ملخص عربي')), []);
  });

  test('a second Arabic line cannot go missing either', () => {
    const md = [
      '## v5.20.3 - Newest',
      '- First bullet.',
      'Arabic: السطر الأول',
      'Arabic: السطر الثاني',
      '',
    ].join('\n');
    const problems = auditWhatsNew(md, row('First bullet.', 'السطر الثاني'));
    assert.equal(problems.length, 2, problems.join(' | '));
    assert.match(problems.join(' | '), /carries 2 Arabic lines/);
    assert.match(problems.join(' | '), /single Arabic: line/);
  });

  test('the parse keeps the whole block while the entry keeps its shape', () => {
    const [entry] = parseReleases(TWO_BULLETS, 1);
    assert.equal(
      entry.en,
      'First bullet.\u00a0\u2026',
      'the in-app English is the whole first bullet, marked as continuing'
    );
    assert.equal(entry.ar, 'ملخص عربي');
  });
});

test('C100: an Arabic title is parsed, used, and falls back to the English one', async () => {
  const { buildWhatsNew, entryForLang, auditArabicTitles } =
    await import('../js/domain/whatsNew.js');
  const md = [
    '## v9.9.1 - A title',
    '',
    'Date: 2026-12-23',
    '',
    '- A body.',
    '',
    'Arabic title: عنوان عربي',
    '',
    'Arabic: نص عربي',
    '',
    '## v9.9.0 - Older title',
    '',
    'Date: 2026-12-22',
    '',
    '- An older body.',
    '',
    'Arabic: نص أقدم',
    '',
  ].join('\n');
  const doc = buildWhatsNew(md);
  assert.equal(doc.releases[0].titleAr, 'عنوان عربي');
  assert.equal(entryForLang(doc.releases[0], 'ar').title, 'عنوان عربي');
  // No Arabic title: the English one, never a blank heading. A Latin name in an
  // Arabic list reads as a name; a blank one reads as an unfinished app.
  assert.equal(doc.releases[1].titleAr, null);
  assert.equal(entryForLang(doc.releases[1], 'ar').title, 'Older title');
  // The English list is untouched.
  assert.equal(entryForLang(doc.releases[0], 'en').title, 'A title');
  // A half-written line is the state that produced the defect: refuse it.
  assert.equal(auditArabicTitles(md).length, 0);
  assert.equal(auditArabicTitles('Arabic title:   \n').length, 1);
});

/**
 * (2026-12-31, Main) The gate writes `Repaired forward: <sha> (NO <id>)` into docs/RELEASES.md as a
 * bare line. As a bullet it becomes note text and, if it is the first bullet, the English a reader
 * sees; in the heading, the date or the Arabic it is a sha on screen. Four shapes, four refusals.
 */
describe('the release-notes bookkeeping guard', () => {
  const sha = 'b0386475f536aafd285c8448abe4a9f6419655f6';
  const entry = (body) => `## v5.17.404 - a note\n\n${body}\n`;

  test('a bare Repaired forward line is ignored, which is what makes it safe', () => {
    const markdown = entry(`Repaired forward: ${sha} (NO agentmsg-AAAAAAAAAAA)\n\n- a reader note`);
    assert.deepEqual(auditReleaseLines(markdown), []);
    assert.equal(parseReleases(markdown)[0].en, 'a reader note');
  });

  test('a Repaired forward bullet is refused, because a reader would see it', () => {
    const problems = auditReleaseLines(
      entry(`- Repaired forward: ${sha} (NO agentmsg-AAAAAAAAAAA)`)
    );
    assert.equal(problems.length, 1);
    assert.match(problems[0], /bullet begins "Repaired forward:"/);
  });

  test('a sha in the Arabic, the Date or the heading is refused', () => {
    assert.equal(auditReleaseLines(entry(`- a note\n\nArabic: ${sha}`)).length, 1);
    assert.equal(auditReleaseLines(entry(`Date: ${sha}\n\n- a note`)).length, 1);
    assert.equal(auditReleaseLines(`## v5.17.404 - repair ${sha}\n\n- a note`).length, 1);
  });

  test('the audit that runs on write and check carries the guard', () => {
    const markdown = entry(`- Repaired forward: ${sha} (NO agentmsg-AAAAAAAAAAA)`);
    const problems = auditWhatsNew(markdown, buildWhatsNew(markdown));
    assert.ok(problems.some((problem) => /bullet begins "Repaired forward:"/.test(problem)));
  });
});
