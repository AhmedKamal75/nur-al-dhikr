/**
 * c119-one-watch.test.js — C119: one watch, and a give-up that speaks.
 *
 * The defect this pins: the mushaf reveal and the reader deep link each had
 * their own "keep this on screen" loop. The mushaf's had learned that a page
 * re-renders under you (stay armed after arrival, end on the reader's gesture);
 * the reader's cancelled itself on arrival, so on 2026-12-21 a gate run caught
 * the verse landing, the word-study data arriving, the cards above it growing,
 * the verse going below the fold - with nothing watching any more.
 *
 * A fix in one path and the same bug in the other six months later is the
 * failure mode, so the contract is structural: both reveals call the one watch,
 * and neither scrolls on its own.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const readProject = (rel) => readFileSync(ROOT + rel, 'utf8');
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

test('one watch: neither reveal scrolls on its own any more', () => {
  const renderer = stripComments(readProject('js/app/renderer.js'));
  const start = renderer.indexOf('function revealMushafTarget');
  assert.ok(start > 0, 'the mushaf reveal still exists');
  const end = renderer.indexOf('\nfunction ', start + 10);
  const mushaf = renderer.slice(start, end > 0 ? end : undefined);
  assert.doesNotMatch(
    mushaf,
    /scrollIntoView/,
    'the mushaf reveal keeps its target on screen through app/keepInView.js, not by scrolling itself'
  );
  assert.match(mushaf, /keepInView/, 'the mushaf reveal calls the shared watch');

  const reader = stripComments(readProject('js/app/quranSearch.js'));
  assert.doesNotMatch(reader, /scrollIntoView/, 'nor does the reader deep link');
  assert.match(reader, /keepInView/, 'the reader deep link calls the shared watch');
});

test('one watch: the reader asks it for focus and a give-up', () => {
  const src = stripComments(readProject('js/app/quranSearch.js'));
  assert.match(src, /focus: true/, 'the deep link asks the watch to move focus on arrival');
  assert.match(src, /onGiveUp:/, 'and to say so when it cannot land the verse');
});

test('one watch: arrival does not cancel it', () => {
  const src = stripComments(readProject('js/app/keepInView.js'));
  // The whole point: arrival clears the refusal ledger and stops spending, and
  // the listeners stay attached so a page that grows is still watched.
  assert.match(src, /arrivedOnce = true/);
  assert.doesNotMatch(
    src,
    /if \(arrivedOnce\) stop\(/,
    'arrival must not end the watch - that is the bug this module exists for'
  );
  assert.match(src, /addEventListener\('wheel', onReaderGesture/);
  assert.match(src, /addEventListener\('touchstart', onReaderGesture/);
  assert.match(src, /addEventListener\('keydown', onReaderGesture/);
  assert.doesNotMatch(
    src,
    /addEventListener\('scroll', onReaderGesture/,
    "a programmatic scroll is trusted too, so scroll must never count as the reader's gesture"
  );
});

test('a refusal speaks too: only the reader, the route and a caller stay silent', () => {
  const src = stripComments(readProject('js/app/keepInView.js'));
  // The defect this release is named after was a silent give-up. A provable
  // refusal is a failure, not the reader taking over, so it must say so; a
  // gesture, a changed route and a caller stop must not.
  assert.match(
    src,
    /reason === 'deadline' \|\| reason === 'refused'/,
    'both failure endings reach onGiveUp'
  );
  assert.match(src, /if \(off &&/, 'and only when the target is still off screen');
});

test('the give-up speaks: the sentence exists in both languages, in the app voice', () => {
  const en = readProject('js/core/i18n/en.js');
  const ar = readProject('js/core/i18n/ar.js');
  assert.match(
    en,
    /'quran\.revealFailed': "We couldn't bring verse \{s\}:\{a\} into view\. It's marked on the page\."/
  );
  // Creativity's line, verbatim.
  assert.match(
    ar,
    /'quran\.revealFailed': 'لم نتمكّن من إظهار الآية \{s\}:\{a\} على الشاشة، وستجدها محدَّدة في الصفحة\.'/
  );
});

test('the notice clears on the verse being on screen, not on a scroll', () => {
  const src = stripComments(readProject('js/ui/readerNotice.js'));
  assert.match(src, /new Observer\(/, 'the clear is driven by the verse being seen');
  assert.match(src, /threshold: 0\.01/, 'any sliver of the verse counts');
  assert.doesNotMatch(
    src,
    /addEventListener\('scroll'/,
    'a scroll-based clear would fire on the compensation scroll, on the reader gesture and on a re-render'
  );
  // Once cleared it stays cleared for that reveal: the observer is dropped, so a
  // page that grows again cannot re-announce a failure the reader resolved.
  assert.match(src, /stopWatchingForArrival\(\)/, 'and the observer is released when cleared');
});

test('the give-up slot exists on arrival and is never dismissible', async () => {
  const { revealFailedNoticeHTML, noteRevealFailed, clearRevealFailed } =
    await import('../js/ui/readerNotice.js');
  globalThis.window = { location: { hash: '#/quran/2?ay=255' } };
  clearRevealFailed();
  const empty = revealFailedNoticeHTML('en');
  assert.match(empty, /id="reader-notice"/, 'the slot is rendered before any failure');
  assert.match(empty, /hidden/, 'and starts hidden');
  assert.doesNotMatch(empty, /<button|aria-label="[^"]*[Cc]lose/, 'it carries no dismiss control');

  noteRevealFailed(2, 255, 'en');
  const shown = revealFailedNoticeHTML('en');
  assert.match(shown, /We couldn&#39;t bring verse 2:255 into view/);
  assert.doesNotMatch(shown, /hidden/);
  assert.match(shown, /role="status"/, 'it is announced, not just drawn');

  // Scoped to the verse in the URL: an apology cannot ride to another page.
  globalThis.window.location.hash = '#/quran/2?ay=254';
  assert.doesNotMatch(revealFailedNoticeHTML('en'), /reveal|bring verse/);
  globalThis.window.location.hash = '#/quran/2?ay=255';
  clearRevealFailed();
  assert.doesNotMatch(revealFailedNoticeHTML('en'), /bring verse/);
  delete globalThis.window;
});

test('the hadith reveal is the same watch, with its own alignment rule', () => {
  const src = stripComments(readProject('js/app/renderer.js'));
  const start = src.indexOf('function revealHadithTarget');
  assert.ok(start > 0, 'the hadith reveal still exists');
  const end = src.indexOf('\nfunction ', start + 10);
  const body = src.slice(start, end > 0 ? end : undefined);
  assert.doesNotMatch(body, /scrollIntoView/, 'it no longer scrolls itself');
  assert.doesNotMatch(body, /requestAnimationFrame/, 'and no longer runs a frame loop');
  assert.match(body, /keepInView\(/, 'it calls the shared watch');
  assert.match(body, /hadithRevealBlock/, 'a card taller than the viewport still aligns nearest');
  assert.match(body, /onGiveUp:/, 'and a give-up speaks');
  assert.match(body, /focus: true/, 'focus on the card is preserved, not added');
});

test('the hadith notice names the card the way the card does', async () => {
  const { hadithRefParts, hadithRefLabel } = await import('../js/domain/hadithRef.js');
  const state = {
    hadith: { index: { books: [{ id: 'bukhari', name: { en: 'Bukhari', ar: 'البخاري' } }] } },
  };
  assert.deepEqual(hadithRefParts(state, 'bukhari', 4757, 'en'), { book: 'Bukhari', n: '4757' });
  assert.equal(hadithRefLabel(state, 'bukhari', 4757, 'en'), 'Bukhari 4757');
  // An unknown book falls back to its id rather than printing nothing.
  assert.equal(hadithRefLabel(state, 'mystery', 3, 'en'), 'mystery 3');
});

test('the hadith notice has its own slot and its own sentence', async () => {
  const { revealFailedNoticeHTML, noteHadithRevealFailed, clearRevealFailed } =
    await import('../js/ui/readerNotice.js');
  globalThis.window = { location: { hash: '#/hadith/bukhari?n=4757' } };
  clearRevealFailed();
  // A hadith page never shows the verse slot, and vice versa.
  assert.match(revealFailedNoticeHTML('en', 'hadith'), /id="hadith-notice"/);
  assert.match(revealFailedNoticeHTML('en', 'ayah'), /id="reader-notice"/);
  noteHadithRevealFailed('Bukhari', '4757', 'en');
  const shown = revealFailedNoticeHTML('en', 'hadith');
  assert.match(shown, /We couldn&#39;t bring Bukhari 4757 into view/);
  assert.doesNotMatch(shown, /hidden/);
  // The verse slot stays silent while a hadith failure is showing.
  assert.doesNotMatch(revealFailedNoticeHTML('en', 'ayah'), /bring/);
  // Scoped to the hadith in the URL.
  globalThis.window.location.hash = '#/hadith/bukhari?n=4756';
  assert.doesNotMatch(revealFailedNoticeHTML('en', 'hadith'), /bring/);
  clearRevealFailed();
  delete globalThis.window;
});

test('the hadith clear-on-arrival watches the card, not a scroll', () => {
  const src = stripComments(readProject('js/ui/readerNotice.js'));
  assert.match(src, /hadith-\$\{failure\.n\}/, 'the observer watches the hadith card');
  assert.match(src, /new Observer\(/, 'and it is an IntersectionObserver');
  assert.doesNotMatch(src, /addEventListener\('scroll'/, 'never a scroll listener');
});

test('the verse reveal cannot clear a hadith notice', async () => {
  // The Qur'an reveal clears on every state change while its view is inactive.
  // Before v5.17.325 that wiped a hadith notice the reader was still reading -
  // found by the gate, where the notice was filled and then emptied by an
  // unrelated dispatch on the hadith page.
  const { revealFailedNoticeHTML, noteHadithRevealFailed, clearRevealFailed, noteRevealFailed } =
    await import('../js/ui/readerNotice.js');
  globalThis.window = { location: { hash: '#/hadith/nawawi?n=30' } };
  noteHadithRevealFailed('Nawawi', '30', 'en');
  clearRevealFailed('ayah');
  assert.match(revealFailedNoticeHTML('en', 'hadith'), /Nawawi 30/, 'the hadith notice survives');
  // And the other direction: a verse notice is not the hadith path's to clear.
  globalThis.window.location.hash = '#/quran/2?ay=255';
  noteRevealFailed(2, 255, 'en');
  clearRevealFailed('hadith');
  assert.match(revealFailedNoticeHTML('en', 'ayah'), /2:255/, 'the verse notice survives too');
  clearRevealFailed();
  delete globalThis.window;
});
