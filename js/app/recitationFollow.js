import { scrollBehavior } from '../core/utils.js';
import { rt } from './rt.js';
import { playFlipSound } from './inputs.js';
import { ensureMushafNavigationPages } from './lazyData.js';
import * as gapTelemetry from '../services/gapTelemetry.js';

import { VIEWS } from '../core/config.js';
import { go } from '../core/router.js';
import {
  mushafRoutePage,
  mushafSpreadActive,
  resolvePage as resolveMushafPage,
  spreadRightPage,
} from '../services/mushaf.js';
import { setFlipDirection } from '../ui/readingTokens.js';
import { isModalOpen } from '../ui/modal.js';

/**
 * app/recitationFollow.js — follow-along effects for continuous
 * recitation (auto-scroll + Mushaf page flips per ayah).
 */

/* Continuous recitation: follow effects (v3.10)                        */
/* ------------------------------------------------------------------ */
// The engine mirrors progress into state.surahPlayback; this effect keeps
// the VIEW synced when "follow" is on: the classic reader scrolls to the
// reciting ayah, the Mushaf flips to the right PAGE and then scrolls the
// ayah into view. Fires only on ayah CHANGES — never on every render — so
// the person can still scroll freely between verses.

function perfNow() {
  try {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function')
      return performance.now();
  } catch {
    /* fall through */
  }
  return Date.now();
}

export async function maybeFollowRecitation(state) {
  const generation = rt.lazyDataGeneration;
  const sp = state.surahPlayback;
  if (!sp.active || !sp.ayah) {
    rt.lastFollowedAyahKey = null;
    return;
  }
  if (!(state.settings.audio.ayahFollow ?? true)) return;
  const key = `${sp.surah}:${sp.ayah}`;
  if (key === rt.lastFollowedAyahKey) return;
  rt.lastFollowedAyahKey = key;
  // (v5.11.0 C) follow-effect cost: time the sync decision work; the
  // applied mark lands at each completion point below. Both no-op unless
  // gap telemetry is opted in. The gap deliberately stops at effect
  // EXECUTION, not paint (see gapTelemetry.js).
  const measure = gapTelemetry.isEnabled();
  const t0 = measure ? perfNow() : 0;
  const done = () => {
    if (!measure) return;
    gapTelemetry.recordEffect(perfNow() - t0);
    gapTelemetry.markApplied(key);
  };

  if (
    state.activeView === VIEWS.QURAN &&
    String(state.activeParams?.id || '') === String(sp.surah)
  ) {
    requestAnimationFrame(() => {
      if (generation !== rt.lazyDataGeneration) return;
      document
        .getElementById(`ayah-${CSS.escape(String(sp.ayah))}`)
        ?.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
      done();
    });
    return;
  }

  if (state.activeView === VIEWS.MUSHAF) {
    const meta = state.mushaf.meta;
    const page = meta ? resolveMushafPage(meta.ayahPages, sp.surah, sp.ayah) : null;
    if (!page) return;
    const current = mushafRoutePage(state).page;
    // In a two-page spread both facing pages are already on screen — only
    // turn when the ayah's spread differs from the visible one. Comparing
    // raw pages here flipped pointlessly (and pushed a history entry) every
    // time recitation crossed from the right to the left facing page.
    // (v5.17.21) `current` is the ROUTE's page, not the URL's. On a
    // `?s=2&ay=255` arrival the URL names no page, so the old read compared
    // the first recited ayah against the bookmark: a redundant page flip
    // plus a pushed history entry for a book that was already open on the
    // right page — and Back then walked the reader back to page 1.
    const spreadOn = mushafSpreadActive(state.settings.mushafPrefs);
    const target = spreadOn ? spreadRightPage(page) : page;
    const shown = spreadOn ? spreadRightPage(current) : current;
    if (target !== shown) {
      // (v5.17.333) The app may not move the page under a reader who is
      // interacting with it. This jump is a NAVIGATE, and a NAVIGATE closes
      // whatever dialog is open (app/stateSub.js, the v3.4 rule that keeps a
      // stale card menu off a view the reader has left). So a reader who
      // starts a surah and then opens the Mushaf's ⋯ sheet had the sheet
      // dismissed ~2s later by this effect, which reads as the app refusing
      // the tap — the a11y-axe phone-landscape red of 2026-12-24.
      //
      // SKIP, deliberately, not defer: `rt.lastFollowedAyahKey` is already
      // written above, so this ayah's jump is dropped and the NEXT ayah picks
      // the reader up. A deferral would need a queue or a close hook, and a
      // close hook means grabbing the page the instant the sheet shuts. The
      // drawer is matched by the same class the app's other dialog guards use.
      if (isModalOpen() || document.body.classList.contains('nav-drawer-open')) return;
      try {
        await ensureMushafNavigationPages(page);
      } catch {
        return;
      }
      if (generation !== rt.lazyDataGeneration) return;
      setFlipDirection(target > shown ? 'next' : 'prev');
      playFlipSound();
      go(VIEWS.MUSHAF, { page: String(page) });
      done();
      return;
    }
    requestAnimationFrame(() => {
      if (generation !== rt.lazyDataGeneration) return;
      document
        .querySelector(`.mushaf-ayah[data-surah="${sp.surah}"][data-ayah="${sp.ayah}"]`)
        ?.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
      done();
    });
  }
}
