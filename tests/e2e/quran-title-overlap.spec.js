/**
 * e2e/quran-title-overlap.spec.js (v5.17.199 C28, extended v5.17.200 C28b) —
 * the Qur'an page title and the surah reader's "All Surahs" back link must be
 * visible on phones. Since v5.17.23 the topbar's start column could collapse
 * to zero width, so the title overflowed it and the action buttons were drawn
 * on top (list), and the back link was 0px wide (reader).
 */
import { test, expect } from './fixtures.js';

const CASES = [
  ['en', 390, '#/quran'],
  ['en', 320, '#/quran'],
  ['ar', 390, '#/quran'],
  ['ar', 320, '#/quran'],
  ['en', 1280, '#/quran'],
  ['en', 390, '#/quran/2'],
  ['en', 320, '#/quran/2'],
  ['ar', 390, '#/quran/2'],
  ['ar', 320, '#/quran/2'],
];

const hit = (a, b) =>
  Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;

for (const [lang, width, hash] of CASES) {
  test(`topbar head is visible and uncovered (${lang} ${width}px ${hash}) @geometry`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript((l) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({ settings: { language: l, offlineEssentialsAuto: false } })
      );
    }, lang);
    await page.goto(hash);
    await expect(page.locator('#main .quran-topbar__start > *').first()).toBeVisible({
      timeout: 20000,
    });
    const m = await page.evaluate(() => {
      const r = (e) => {
        const b = e.getBoundingClientRect();
        return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width };
      };
      const bar = document.querySelector('#main .quran-topbar');
      const start = [...bar.querySelector('.quran-topbar__start').children];
      return {
        vw: document.documentElement.clientWidth,
        head: r(start[0]),
        // chips and badges that share the start column with the title
        siblings: start.slice(1).map(r),
        actions: [...bar.querySelectorAll('.quran-topbar__actions > *')].map(r),
      };
    });
    // not collapsed: a title or back link squeezed to nothing is as hidden as a covered one
    expect(m.head.w, 'head has real width').toBeGreaterThan(40);
    expect(m.head.l, 'head starts inside the screen').toBeGreaterThanOrEqual(-1);
    expect(m.head.r, 'head ends inside the screen').toBeLessThanOrEqual(m.vw + 1);
    // (5.17.347) The reader's topbar no longer carries action buttons: the
    // reader's controls live in the slide-in panel, so there is nothing up
    // here to cover the heading. The intent is what survived - the heading is
    // never covered - so the mechanism splits: the list routes still carry
    // their actions and are still checked against them, the reader routes
    // assert there are none rather than pretending a button exists to check.
    if (hash.startsWith('#/quran/')) {
      expect(m.actions.length, 'the reader header carries no action buttons').toBe(0);
    } else {
      expect(m.actions.length, 'the list header still carries its actions').toBeGreaterThan(0);
    }
    for (const a of m.actions)
      expect(hit(a, m.head), 'an action button covers the head').toBe(false);
    for (const s of m.siblings) expect(hit(s, m.head), 'a chip covers the head').toBe(false);
  });
}
