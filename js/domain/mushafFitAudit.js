/**
 * domain/mushafFitAudit.js — the one question his phone can answer and a desk cannot.
 *
 * (2026-12-31, Main) THE HEADLINE LINE. A page drawn at the print's default pitch - 8.05cqw,
 * 46.4px at 576 wide - is a page the fit never wrote. The state that produces it was found
 * by reading, not by measuring: a live wrap left 'settling', or a page that never received
 * its own inline --mushaf-row-pitch. Neither has been reproduced on Chromium, and six runs
 * on a desk did not find it. So the app asks the question itself, on the device that has the
 * fault, and puts the answer where the reader can screenshot it:
 *
 *   is any LIVE page painted while its wrap says 'settling', or with no pitch of its own?
 *
 * A prepared clone is not live - it is excluded here for the same reason the fit excludes it
 * (liveMushaf), and a page with no drawn rows has nothing to lay out yet, so it is not a
 * violation either. Everything else is: the page is on screen and its rows are at a pitch
 * nothing measured.
 */

/** The pages a reader can actually see: not the prepared stage, not the outgoing clone. */
export function livePageEls(root = typeof document === 'undefined' ? null : document) {
  if (!root || !root.querySelectorAll) return [];
  return [...root.querySelectorAll('.mushaf-page')].filter(
    (el) => !el.closest('.mushaf-drag-prepared') && !el.closest('.mushaf-drag-incoming')
  );
}

/**
 * Classify one live page. Pure, so the decision is testable without a DOM - the walking is
 * not, and the walking is the part that cannot be wrong in an interesting way.
 */
export function auditPage({ page, wrapState, inlinePitch, drawnRows }) {
  const ownPitch = String(inlinePitch ?? '').trim();
  const rows = Number(drawnRows) || 0;
  if (!rows) return { page, ok: true, why: 'no rows drawn yet' };
  if (wrapState === 'settling') return { page, ok: false, why: 'wrap still settling' };
  if (!ownPitch) return { page, ok: false, why: 'no inline pitch' };
  return { page, ok: true, why: 'fitted' };
}

/** Walk the live pages and report every one that is on screen without its own pitch. */
export function auditLivePages(root) {
  const pages = livePageEls(root).map((el) => {
    const wrap = el.closest('.mushaf-page-wrap');
    const text = el.querySelector('.mushaf-page__text');
    const drawnRows = text
      ? [...text.querySelectorAll('.mushaf-line')].filter(
          (row) => row.getBoundingClientRect().height > 0
        ).length
      : 0;
    return auditPage({
      page: el.dataset.page || '',
      wrapState: wrap?.dataset.mushafFit || '',
      inlinePitch: el.style.getPropertyValue('--mushaf-row-pitch'),
      drawnRows,
    });
  });
  const bad = pages.filter((entry) => !entry.ok);
  return { checked: pages.length, bad, ok: bad.length === 0 };
}

/**
 * Ask the question out loud. Called where a reader can trigger it (the panel opening) and
 * after a settle, because a page that healed quietly is a page we learn nothing from.
 */
export function reportFitAudit(root, log = console.warn) {
  const result = auditLivePages(root);
  if (!result.ok) {
    for (const entry of result.bad) {
      log(`[mushaf-fit-audit] page ${entry.page || '(none)'} is on screen: ${entry.why}`);
    }
  }
  return result;
}
