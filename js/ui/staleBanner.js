/**
 * ui/staleBanner.js — (v5.17.226, C41) the one honest line about another tab.
 *
 * A strip above the top bar, outside every region the renderer patches, so a
 * view change never wipes it. Four shapes:
 *
 *  - 'stale': this tab is behind another tab's write. Says so, offers Reload,
 *    and can be hidden — hiding collapses it to 'compact', which keeps
 *    saying that work here is not being saved to the shared data. A reader
 *    who ignores the banner forever must still be able to see that, so the
 *    compact line never goes away on its own.
 *  - 'failed': storage is full, so not even the recovery copy is landing.
 *    It must stop promising a copy: no Reload (a reload would lose the work)
 *    and no Hide.
 *  - 'recovery': a stale tab left work in its own copy. Offers Restore (adopt
 *    it, write it to the shared snapshot) or Discard (confirmed by the
 *    caller). `more` counts the other copies still waiting.
 *  - 'parse': (v5.17.239, B127) the snapshot would not parse at all, so the app
 *    started fresh with a copy of the exact bytes kept. One dismissible line,
 *    no action: there is nothing to reload into and nothing to restore. It is a
 *    strip and not a toast because losing notes is not a toast.
 *  - 'future': (v5.17.239, B127) the snapshot on disk was written by a newer
 *    version of the app. Nothing is being saved over it, and nothing here can
 *    make it readable, so the line offers Reload only and cannot be hidden:
 *    hiding it would hide the reason nothing saves.
 *
 * Text comes from the dictionaries; nothing here is machine-translated.
 */
import { isRTL, t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML } from '../core/utils.js';
import { moreCopyCount } from '../core/i18n/plural.js';

export const STALE_BANNER_ID = 'stale-banner';

const MODES = ['stale', 'compact', 'failed', 'recovery', 'future', 'parse'];

/** The banner's inner markup for a mode. Pure: same input, same string. */
export function staleBannerHTML({ mode = 'stale', lang = 'en', more = 0, copyKept = true } = {}) {
  const m = MODES.includes(mode) ? mode : 'stale';
  const text = (key) => escapeHTML(t(key, lang));
  const moreLine =
    Number(more) > 0
      ? `<p class="stale-banner__text stale-banner__more">${escapeHTML(
          t('stale.more', lang, { n: moreCopyCount(more, lang) })
        )}</p>`
      : '';

  if (m === 'recovery') {
    return (
      `<p class="stale-banner__text">${text('stale.recoveryBody')}</p>` +
      moreLine +
      '<div class="stale-banner__actions">' +
      `<button type="button" class="btn btn--primary btn--sm" data-stale-action="restore">${text('stale.restore')}</button>` +
      `<button type="button" class="btn btn--secondary btn--sm" data-stale-action="discard">${text('stale.discard')}</button>` +
      '</div>'
    );
  }

  if (m === 'failed') {
    return `<p class="stale-banner__text">${text('stale.failed')}</p>`;
  }

  if (m === 'future') {
    // (v5.17.239, B127) the disk holds notes from a newer version of the app.
    // Not dismissible and no compact variant: this tab cannot make them
    // readable, and a line that can be hidden is a line that gets hidden.
    return (
      `<p class="stale-banner__text">${text('stale.futureBody')}</p>` +
      '<div class="stale-banner__actions">' +
      `<button type="button" class="btn btn--primary btn--sm" data-stale-action="reload">${text('stale.reload')}</button>` +
      '</div>'
    );
  }

  if (m === 'parse') {
    // (v5.17.239, B127) the saved bytes would not parse, so the app started
    // fresh with a copy kept. Dismissible, and it stays until dismissed:
    // losing notes is not a toast. Two sentences, because a copy that did not
    // land is the one case where nothing of the old notes remains.
    return (
      `<p class="stale-banner__text">${text(
        copyKept ? 'stale.parseBody' : 'stale.parseBodyNoCopy'
      )}</p>` +
      '<div class="stale-banner__actions">' +
      `<button type="button" class="stale-banner__hide" data-stale-action="hide" aria-label="${escapeHTML(
        t('stale.hide', lang)
      )}">${icon('close')}</button>` +
      '</div>'
    );
  }

  const body = m === 'compact' ? t('stale.compact', lang) : t('stale.body', lang);
  const hide =
    m === 'stale'
      ? `<button type="button" class="stale-banner__hide" data-stale-action="hide" aria-label="${escapeHTML(t('stale.hide', lang))}">${icon('close')}</button>`
      : '';
  return (
    `<p class="stale-banner__text">${escapeHTML(body)}</p>` +
    '<div class="stale-banner__actions">' +
    `<button type="button" class="btn btn--primary btn--sm" data-stale-action="reload">${text('stale.reload')}</button>` +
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
  more = 0,
  copyKept = true,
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
  el.setAttribute('role', m === 'failed' ? 'alert' : 'status');
  el.setAttribute('dir', isRTL(lang) ? 'rtl' : 'ltr');
  el.innerHTML = staleBannerHTML({ mode: m, lang, more, copyKept });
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
