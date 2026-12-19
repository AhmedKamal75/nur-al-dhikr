/**
 * e2e/mushaf-memorize-layout.spec.js — (v5.17.187) memorize hide must never
 * move a word.
 *
 * The C17 word-slice premise is "the word stays in place, same line
 * breaks": hiding paints a blank over the word's own span and changes NO
 * layout. The first uniform-blank attempt (display:inline-block on the
 * hidden span) broke that premise — the planner measured words jumping
 * lines on Al-Fatiha p1 (max 282px shift, 9→8 lines at 320px). The fix
 * keeps the span display:inline and paints the uniform blank on an
 * absolutely positioned ::after (out of flow).
 *
 * This spec is the regression lock: at 390 / 320 / 195 CSS px it measures
 * every .qword rect before and after the memorize toggle and requires
 * byte-identical geometry (sub-pixel tolerance only).
 */
import { test, expect } from './fixtures.js';
import { waitForSettledLayout } from './_settle.js';

const TOL = 0.75; // px — absorbs sub-pixel rounding only, never a re-wrap

async function wordRects(page) {
  // Positions RELATIVE to the text column: the memorize bar is chrome
  // under the topbar and legitimately pushes the whole sheet down; what
  // must never change is where a word sits inside its column (x, y, w,
  // h — i.e. the line breaks).
  //
  // (B167) The geometry is joined by the state that could move it without the
  // app doing anything wrong: the font set. A face that swaps in between the
  // two reads re-lays out every line, which reads exactly like a re-wrap. The
  // probe is evidence only - the assertion below is unchanged.
  return page.evaluate(() => {
    const colEl = document.querySelector('.mushaf-page__text');
    const col = colEl.getBoundingClientRect();
    const pageEl = document.querySelector('.mushaf-page');
    const wrapEl = document.querySelector('.mushaf-page-wrap');
    const rectOf = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 100) / 100);
    };
    const faces = [];
    try {
      document.fonts.forEach((f) => faces.push(`${f.family}|${f.weight}|${f.status}`));
    } catch {
      /* FontFaceSet iteration is best-effort */
    }
    return {
      colTop: Math.round(col.y * 100) / 100,
      rects: [...document.querySelectorAll('.mushaf-page .qword')].map((w) => {
        const r = w.getBoundingClientRect();
        return [r.x - col.x, r.y - col.y, r.width, r.height].map((v) => Math.round(v * 100) / 100);
      }),
      probe: {
        at: Math.round(performance.now()),
        fontsStatus: typeof document.fonts?.status === 'string' ? document.fonts.status : null,
        facesLoaded: faces.filter((f) => f.endsWith('|loaded')).length,
        faces: faces.sort(),
        loadingDone: window.__fontLoadingDone || 0,
        readyAt: window.__fontReadyAt ?? null,
        colRect: rectOf(colEl),
        pageRect: rectOf(pageEl),
        wrapRect: rectOf(wrapEl),
        innerHeight: window.innerHeight,
        scrollY: Math.round(window.scrollY),
      },
    };
  });
}

for (const vp of [
  { width: 390, height: 844 },
  { width: 320, height: 700 },
  { width: 195, height: 700 },
]) {
  test(`memorize hide leaves every word rect unchanged at ${vp.width}px @state`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    await page.setViewportSize(vp);
    // (B167) Font lifecycle, installed before the first navigation so a swap
    // during the sheet's life is on the record.
    await page.addInitScript(() => {
      window.__fontLoadingDone = 0;
      window.__fontReadyAt = null;
      try {
        document.fonts.addEventListener('loadingdone', () => {
          window.__fontLoadingDone += 1;
        });
        document.fonts.ready.then(() => {
          window.__fontReadyAt = Math.round(performance.now());
        });
      } catch {
        /* no FontFaceSet: the probe reports nulls rather than failing */
      }
    });
    await page.goto('#/mushaf?page=1');
    await expect(page.locator('.mushaf-page .qword').first()).toBeVisible({ timeout: 30000 });

    await waitForSettledLayout(page, '.mushaf-page__text');
    const before = await wordRects(page);
    expect(before.rects.length).toBeGreaterThan(20);

    // Turn memorize on through the real UI: action sheet → Memorize row.
    await page.locator('[data-action="mushaf-more"]').click();
    const toggle = page.locator('[data-action="mushaf-hifz-toggle"]');
    await expect(toggle).toBeVisible({ timeout: 10000 });
    await toggle.click();
    await expect(page.locator('.qword--hifz-hidden').first()).toBeVisible({ timeout: 10000 });
    await page.keyboard.press('Escape');
    await waitForSettledLayout(page, '.mushaf-page__text');

    // Al-Fatiha's 29 words hide; ayah-end markers stay visible.
    expect(await page.locator('.qword--hifz-hidden').count()).toBe(29);

    const after = await wordRects(page);
    expect(after.rects.length).toBe(before.rects.length);

    // (2026-12-07) Report the whole field, not the first delta that trips the
    // tolerance. A red that stops at word 0 cannot be told apart from a re-wrap
    // that moved every word, and those are different faults. Acceptance is
    // unchanged: the maximum delta must still be within TOL, which accepts
    // exactly the runs the per-delta loop accepted. Only what a failure says
    // changes.
    const deltas = [];
    let max = { delta: 0, word: -1, component: -1 };
    for (let i = 0; i < before.rects.length; i++) {
      for (let k = 0; k < 4; k++) {
        const delta = Math.abs(after.rects[i][k] - before.rects[i][k]);
        deltas.push(delta);
        if (delta > max.delta) max = { delta, word: i, component: k };
      }
    }
    const over = deltas.filter((d) => d > TOL).length;
    const wordsOver = before.rects.filter((_, i) =>
      deltas.slice(i * 4, i * 4 + 4).some((d) => d > TOL)
    ).length;
    const colTopDelta = Math.round((after.colTop - before.colTop) * 100) / 100;
    // One line on every run, green or red, so a green proves the probe attached
    // and read real geometry rather than reporting a quiet zero.
    console.log(
      `MEMORIZE-FONTS ${JSON.stringify({
        vp: vp.width,
        before: before.probe,
        after: after.probe,
        facesChangedBetweenReads:
          JSON.stringify(before.probe.faces) !== JSON.stringify(after.probe.faces),
        statusChanged: before.probe.fontsStatus !== after.probe.fontsStatus,
      })}`
    );
    console.log(
      `MEMORIZE-GEOMETRY ${JSON.stringify({
        vp: vp.width,
        words: before.rects.length,
        max: max.delta,
        maxWord: max.word,
        maxComponent: max.component,
        overTolerance: over,
        wordsOverTolerance: wordsOver,
        colTopDelta,
      })}`
    );
    if (over > 0) {
      const offenders = [];
      for (let i = 0; i < before.rects.length; i++) {
        const row = deltas.slice(i * 4, i * 4 + 4);
        if (row.some((d) => d > TOL)) offenders.push(`word ${i} [${row.join(', ')}]`);
      }
      console.log(
        `MEMORIZE-GEOMETRY-DETAIL ${JSON.stringify({
          vp: vp.width,
          colTopDelta,
          beforeColTop: before.colTop,
          afterColTop: after.colTop,
          offenders,
        })}`
      );
    }
    expect(
      max.delta,
      `${over} of ${deltas.length} deltas over ${TOL}px across ${wordsOver} words at ${vp.width}px; ` +
        `worst is word ${max.word} component ${max.component} at ${max.delta}px; ` +
        `column top moved ${colTopDelta}px`
    ).toBeLessThanOrEqual(TOL);
    expect(pageErrors).toEqual([]);
  });
}
