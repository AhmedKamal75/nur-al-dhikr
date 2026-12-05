/**
 * ui/staleBanner.js — (v5.17.226, C41) the one honest line about another tab.
 *
 * Two shapes, both rendered into a strip above the top bar (outside every
 * region the renderer patches, so a view change never wipes it):
 *
 *  - 'stale': this tab is behind another tab's write. Says so, offers Reload,
 *    and can be hidden — hiding collapses it to 'compact', which keeps
 *    saying that work here is not being saved to the shared data. A reader
 *    who ignores the banner forever must still be able to see that, so the
 *    compact line never goes away on its own.
 *  - 'recovery': a previous stale tab left work in the recovery copy. Offers
 *    Restore (adopt it, write it to the shared snapshot) or Discard.
 *
 * Text comes from the dictionaries; nothing here is machine-translated.
 */
import { isRTL, t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML } from '../core/utils.js';

export const STALE_BANNER_ID = 'stale-banner';

const MODES = ['stale', 'compact', 'recovery'];

/** The banner's inner markup for a mode. Pure: same input, same string. */
export function staleBannerHTML({ mode = 'stale', lang = 'en' } = {}) {
  const m = MODES.includes(mode) ? mode : 'stale';
  if (m === 'recovery') {
    return (
      `<p class="stale-banner__text">${escapeHTML(t('stale.recoveryBody', lang))}</p>` +
      '<div class="stale-banner__actions">' +
      `<button type="button" class="btn btn--primary btn--sm" data-stale-action="restore">${escapeHTML(t('stale.restore', lang))}</button>` +
      `<button type="button" class="btn btn--secondary btn--sm" data-stale-action="discard">${escapeHTML(t('stale.discard', lang))}</button>` +
      '</div>'
    );
  }
  const text = m === 'compact' ? t('stale.compact', lang) : t('stale.body', lang);
  const hide =
    m === 'stale'
      ? `<button type="button" class="stale-banner__hide" data-stale-action="hide" aria-label="${escapeHTML(t('stale.hide', lang))}">${icon('close')}</button>`
      : '';
  return (
    `<p class="stale-banner__text">${escapeHTML(text)}</p>` +
    '<div class="stale-banner__actions">' +
    `<button type="button" class="btn btn--primary btn--sm" data-stale-action="reload">${escapeHTML(t('stale.reload', lang))}</button>` +
    `${hide}</div>`
  );
}

/** The mount point, created on first use above the top bar. */
function host() {
  const app = document.getElementById('app');
  if (!app) return null;
  let el = document.getElementById(STALE_BANNER_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = STALE_BANNER_ID;
    app.insertBefore(el, app.firstChild);
  }
  return el;
}

/**
 * Show or replace the banner. Callbacks are optional; an action with no
 * callback does nothing (the banner stays, so nothing is silently dropped).
 */
export function mountStaleBanner({
  mode = 'stale',
  lang = 'en',
  onReload = null,
  onHide = null,
  onRestore = null,
  onDiscard = null,
} = {}) {
  if (typeof document === 'undefined') return null;
  const el = host();
  if (!el) return null;
  const m = MODES.includes(mode) ? mode : 'stale';
  el.className = `stale-banner stale-banner--${m}`;
  el.setAttribute('role', 'status');
  el.setAttribute('dir', isRTL(lang) ? 'rtl' : 'ltr');
  el.innerHTML = staleBannerHTML({ mode: m, lang });
  if (el._staleClick) el.removeEventListener('click', el._staleClick);
  el._staleClick = (event) => {
    const btn =
      event.target instanceof Element ? event.target.closest('[data-stale-action]') : null;
    if (!btn || !el.contains(btn)) return;
    const action = btn.getAttribute('data-stale-action');
    if (action === 'reload') onReload?.();
    else if (action === 'hide') onHide?.();
    else if (action === 'restore') onRestore?.();
    else if (action === 'discard') onDiscard?.();
  };
  el.addEventListener('click', el._staleClick);
  return el;
}

export function removeStaleBanner() {
  if (typeof document === 'undefined') return;
  document.getElementById(STALE_BANNER_ID)?.remove();
}
