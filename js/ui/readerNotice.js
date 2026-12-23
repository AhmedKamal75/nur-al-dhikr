/**
 * ui/readerNotice.js — the sentence the reader sees when a verse could not be
 * brought on screen.
 *
 * (v5.17.323, C119) It lives in ui/ because both layers need it: the reader view
 * renders the slot and the app layer fills it when the watch gives up, and the
 * view must not import app/ (that is the boundary that makes the heavy views
 * lazy-loadable). One owner, one string, one place.
 *
 * The form is a decision, not a style note:
 *   - a sentence at the top of the page, because the failure leaves the reader at
 *     the top, so a note beside the verse is invisible to exactly the reader who
 *     needs telling; the mark on the verse still earns its place as what they
 *     look for once they scroll;
 *   - it sits in a slot that exists on arrival, above the reader's position, so
 *     showing it never pushes the page under them;
 *   - not dismissible: it is the state of the page they asked for, not a
 *     notification, and dismissing it would leave them believing they arrived;
 *   - it does not say why. Twenty attempts and a scroller that would not move
 *     are our problem; a reader told the mechanism learns to distrust the app in
 *     a more specific way than one told where their verse is.
 */
import { t } from '../core/i18n.js';
import { escapeHTML } from '../core/utils.js';

/**
 * The failure this page is showing, or null.
 *
 * (v5.17.325, C120) Two readers share this now: a verse and a hadith. They differ
 * in the slot they occupy, the element that means "the reader found it", and the
 * sentence - which is why `kind` exists rather than a second copy of this file.
 */
let failed = null;

/** Record that the verse reveal gave up, and fill the slot if it is on screen. */
export function noteRevealFailed(surah, ayah, lang) {
  failed = { kind: 'ayah', s: Number(surah), a: Number(ayah) };
  applyRevealFailedNotice(lang);
}

/** Record that a hadith reveal gave up. `book` and `n` are what the card shows. */
export function noteHadithRevealFailed(book, n, lang) {
  failed = { kind: 'hadith', book: String(book ?? ''), n: String(n ?? '') };
  applyRevealFailedNotice(lang);
}

/** A fresh reveal, or leaving the reader, drops the last apology. */
export function clearRevealFailed(kind = null) {
  // A caller that owns one reader must not clear the other's notice. The Qur'an
  // reveal clears on every state change while its view is inactive, so without
  // this it wiped a hadith notice the reader was still reading - found by the
  // gate on 2026-12-22, where the notice was filled and then emptied by an
  // unrelated dispatch.
  if (kind && failed && failed.kind !== kind) return;
  const was = failed?.kind ?? null;
  failed = null;
  stopWatchingForArrival();
  const target = kind ?? was;
  if (typeof document === 'undefined' || !target) return;
  const node = document.getElementById(slotIdOf(target));
  if (!node) return;
  node.textContent = '';
  node.hidden = true;
}

/* (v5.17.324) The notice says the verse could not be brought into view, so it
 * must stop saying that the moment the verse is on screen - a record that was
 * true when written, read as a fact about the present, is the defect this whole
 * release is about, and it would be a poor ending to ship it inside the notice.
 *
 * It clears on the verse BEING on screen, never on a scroll: a scroll-based
 * clear would fire on the compensation scroll, on the reader's first gesture and
 * on any re-render - three chances to vanish while the reader is still looking.
 * And it clears once: if the page grows again and pushes the verse back off, the
 * notice must not reappear and re-announce a failure the reader already
 * resolved by hand. */
let arrivalWatch = null;

/** The slot this failure owns: one per reader, so neither can fill the other's. */
function slotIdOf(kind) {
  return kind === 'hadith' ? 'hadith-notice' : 'reader-notice';
}

/** The element that means "the reader has found it". */
function targetSelectorOf(failure) {
  return failure.kind === 'hadith' ? `#hadith-${failure.n}` : `#ayah-${failure.a}`;
}

function stopWatchingForArrival() {
  if (arrivalWatch) {
    arrivalWatch.disconnect();
    arrivalWatch = null;
  }
}

function watchForArrival(failure) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const Observer = window.IntersectionObserver;
  if (typeof Observer !== 'function') return;
  stopWatchingForArrival();
  const el = document.querySelector(targetSelectorOf(failure));
  if (!el) return;
  arrivalWatch = new Observer(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      clearRevealFailed();
    },
    { threshold: 0.01 }
  );
  arrivalWatch.observe(el);
}

/** For tests. */
export function revealFailedForTests() {
  return failed ? { ...failed } : null;
}

/**
 * The slot. It is rendered on every reader page, so it exists on arrival and
 * showing the sentence never inserts a node above the reader.
 */
export function revealFailedNoticeHTML(lang, kind = 'ayah') {
  // Only the kind this page owns renders its slot: the verse notice must not
  // appear on a hadith page, and the hadith notice must not appear on a verse.
  const text = failed && failed.kind === kind ? noticeText(lang) : '';
  return `<p class="reader-notice" id="${slotIdOf(kind)}" role="status"${
    text ? '' : ' hidden'
  }>${text ? escapeHTML(text) : ''}</p>`;
}

/** The sentence, or '' when this page has none to show. */
function noticeText(lang) {
  if (!failed) return '';
  // Scoped to the target in the URL: navigating anywhere else drops it, so a
  // stale apology can never ride along to a page it is not about.
  const query = (typeof window !== 'undefined' ? window.location.hash : '').split('?')[1];
  if (!query) return '';
  const params = new URLSearchParams(query);
  if (failed.kind === 'hadith') {
    if (params.get('n') !== String(failed.n)) return '';
    // English names the collection alone before the number; Arabic needs
    // «حديث {book} {n}», which is a proper إضافة. Each language joins the parts.
    return t('hadith.revealFailed', lang, { book: failed.book, n: failed.n });
  }
  if (params.get('ay') !== String(failed.a)) return '';
  return t('quran.revealFailed', lang, { s: failed.s, a: failed.a });
}

/** Fill the live slot without a re-render (the give-up happens after render). */
export function applyRevealFailedNotice(lang) {
  if (typeof document === 'undefined' || !failed) return;
  const node = document.getElementById(slotIdOf(failed.kind));
  if (!node) return;
  const text = noticeText(lang);
  if (!text) return;
  const wasHidden = node.hidden;
  // Measure the reader's own content, not the notice's height: the slot carries
  // margins, and compensating by the box alone leaves the eye a few dozen pixels
  // off. The next sibling's top is the thing that must not move.
  const below = node.nextElementSibling;
  const before = below ? below.getBoundingClientRect().top : 0;
  node.textContent = text;
  node.hidden = false;
  // Filling the slot inserts its height above the reader, which would move the
  // line they are on. Compensate by exactly that height so the eye stays put.
  //
  // This scroll needs no guard against the watch, and the reason is the watch's
  // own rule: it ends on wheel, touchstart or keydown, never on scroll, so a
  // programmatic scroll here cannot be read as the reader taking over - and the
  // watch has already stopped before this runs, because it is called from the
  // give-up. A scroll written into the refusal ledger would make the notice's
  // own arrival evidence that the scroller will not move, which is the defect
  // this release is named after arriving somewhere new.
  if (wasHidden && below && typeof window !== 'undefined' && window.scrollY > 0) {
    const shift = below.getBoundingClientRect().top - before;
    if (shift > 0) window.scrollBy(0, shift);
  }
  if (wasHidden) watchForArrival(failed);
}
