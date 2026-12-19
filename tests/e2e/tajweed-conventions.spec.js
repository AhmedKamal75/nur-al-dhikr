import { test, expect } from './fixtures.js';

/**
 * (v5.17.234) The settings panel is rebuilt on every convention pick and its
 * modal runs the sheetIn entry animation. Clicking ~40ms into that first render
 * raced the animation: under the CI stall recorded in B115 the chip node was
 * replaced between the click's hit test and its dispatch. Wait for the page's
 * finite animations to finish before clicking, so the click lands on a settled
 * node. Infinite animations are skipped (a spinner must not hang the wait).
 */
const settleAnimations = (page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => {
          const timing = a.effect?.getComputedTiming?.();
          return timing && Number.isFinite(timing.endTime);
        })
        .map((a) => a.finished.catch(() => {}))
    )
  );

/**
 * (2026-12-06) The CI failure at :59 is "element(s) not found": the chip is gone,
 * not unpressed. The retained trace shows the click completing normally, the
 * panel still present after it, and #modal-root carrying `is-leaving` a few
 * hundred ms later, so something called closeModal after the chip's own handler
 * ran. The trace cannot say what. This records the two candidates: every click
 * with the [data-action] it resolves to and whether its target was the overlay
 * itself, and every transition of #modal-root.
 *
 * A zero here is not evidence: the afterEach guard below fails the test if the
 * probe never observed a click, so a dead probe cannot read as "no click".
 */
const installProbe = (page) =>
  page.addInitScript(() => {
    const P = {
      t0: performance.now(),
      clicks: [],
      keys: [],
      hashes: [],
      modal: [],
      modalMutations: 0,
    };
    window.__tajweedProbe = P;
    const at = () => Math.round(performance.now() - P.t0);
    document.addEventListener(
      'click',
      (e) => {
        const t = e.target;
        P.clicks.push({
          at: at(),
          action: t?.closest?.('[data-action]')?.getAttribute('data-action') || null,
          ownAction: t?.getAttribute?.('data-action') || null,
          overlay: !!(t?.classList?.contains?.('modal-overlay') || false),
          tag: t?.tagName || null,
        });
      },
      true
    );
    document.addEventListener(
      'keydown',
      (e) => P.keys.push({ at: at(), key: e.key, trusted: e.isTrusted }),
      true
    );
    window.addEventListener('hashchange', () => P.hashes.push({ at: at(), hash: location.hash }));
    window.addEventListener('popstate', () =>
      P.hashes.push({ at: at(), hash: location.hash, popstate: true })
    );
    const watch = () => {
      const root = document.getElementById('modal-root');
      if (!root) return requestAnimationFrame(watch);
      let last = '';
      new MutationObserver(() => {
        P.modalMutations += 1;
        const overlay = root.querySelector('.modal-overlay');
        const sig = `${!!overlay}|${!!overlay?.classList?.contains('is-leaving')}|${
          root.innerHTML.trim() === ''
        }`;
        if (sig === last) return;
        last = sig;
        P.modal.push({
          at: at(),
          overlay: !!overlay,
          leaving: !!overlay?.classList?.contains('is-leaving'),
          empty: root.innerHTML.trim() === '',
        });
      }).observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      });
    };
    watch();
  });

test.afterEach(async ({ page }, testInfo) => {
  const p = await page.evaluate(() => window.__tajweedProbe || null).catch(() => null);
  if (p) {
    testInfo.annotations.push({
      type: 'tajweed-convention-probe',
      description: JSON.stringify(p),
    });
    // (2026-12-06) The annotation above reaches nothing in CI. The smoke leg runs
    // bare `playwright test` with no reporter, so it gets the list reporter, which
    // does not print annotations; its only artifacts are e2e-output.log and
    // test-results/, and neither carries testInfo. So every probe since this
    // afternoon wrote into a void. stdout does reach e2e-output.log, which the leg
    // uploads on failure, so the payload is written there too under a stable
    // prefix a grep can find.
    console.log(`TAJWEED-PROBE ${JSON.stringify(p)}`);
  }
});

for (const lang of ['en', 'ar']) {
  test(`convention selection persists without losing overrides (${lang}) @state`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((language) => {
      if (localStorage.getItem('convention-seeded')) return;
      localStorage.setItem('convention-seeded', '1');
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({
          settings: {
            language,
            themeMode: 'dark',
            tajweedPrefs: { rules: { ghunnah: false }, colors: { nasal: '#123456' } },
          },
        })
      );
    }, lang);
    await installProbe(page);
    await page.goto('./#/quran');
    // (2026-12-06) `#main` ships empty (index.html:80) and boot fills it with
    // the skeleton ("Nur al-Dhikr / Loading...") before initRouter dispatches
    // the first NAVIGATE, so "not empty" is satisfied by the skeleton and the
    // panel opened below lands inside the boot window. Boot's own NAVIGATE then
    // closes it - stateSub.js:221 closes any modal on NAVIGATE - which is what
    // took this test down at the lpmq click (CI job 146224390652: :138 passed,
    // :140 never resolved). data-booted (boot.js:386) is set after initRouter
    // and render, so waiting for it puts the open after the boot NAVIGATE.
    await expect(page.locator('html')).toHaveAttribute('data-booted', 'true', { timeout: 20000 });
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
    const open = () =>
      page.evaluate(async () => {
        const { clickHandlers } = await import('/js/app/handlers/quran.js');
        clickHandlers['tajweed-open-settings']();
      });
    await open();
    const dam = page.locator(
      '[data-action="tajweed-set-convention"][data-convention="dar-al-maarifah"]'
    );
    const lpmq = page.locator('[data-action="tajweed-set-convention"][data-convention="lpmq"]');
    await expect(dam).toHaveAttribute('aria-pressed', 'true');
    await settleAnimations(page);
    await lpmq.click();
    // (2026-12-07) One line that settles what the click record cannot. The probe
    // says a click happened; it cannot say whether the handler ignored it or the
    // handler moved the state and a re-render put it back - a handler bug and a
    // render bug respectively. This payload carries all three readings at once:
    //   click present + convention old   -> the handler never applied it
    //   convention new + domPressed old  -> the render reverted it
    //   convention new + domPressed new  -> healthy
    //   panelOpen false                  -> the close path, not the convention
    // `convention` is the derived value (tajweedPrefsOf, js/domain/tajweed.js:1545),
    // not settings.tajweedPrefs.convention: sanitizeTajweedPrefs keeps rules and
    // colors only (js/core/config/sanitize.js:597), nothing writes that field, and
    // reading it would report null on a healthy run and look exactly like the bug.
    const afterClick = await page
      .evaluate(async () => {
        const { store } = await import('/js/core/state.js');
        const { tajweedPrefsOf } = await import('/js/domain/tajweed.js');
        const state = store.getState();
        const pressed = (convention) =>
          document
            .querySelector(
              `[data-action="tajweed-set-convention"][data-convention="${convention}"]`
            )
            ?.getAttribute('aria-pressed') ?? null;
        return {
          convention: tajweedPrefsOf(state).convention,
          storedConvention: state.settings?.tajweedConvention ?? null,
          domPressed: { lpmq: pressed('lpmq'), darAlMaarifah: pressed('dar-al-maarifah') },
          panelOpen: !!document.querySelector('#modal-root .modal-overlay'),
        };
      })
      .catch(() => null);
    console.log(`TAJWEED-AFTER-CLICK ${JSON.stringify({ lang, ...afterClick })}`);
    // Guard against a dead probe: a zero click count must fail loudly rather than
    // be read as "the click never happened".
    expect(
      await page.evaluate(() => (window.__tajweedProbe?.clicks || []).length),
      'the click probe must observe at least one click'
    ).toBeGreaterThan(0);
    await expect(lpmq).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.locator('[data-action="tajweed-toggle-rule"][data-rule="ghunnah"]')
    ).toHaveAttribute('aria-pressed', 'false');
    await page.locator('.tajweed-convention summary').click();
    await expect(page.locator('.tajweed-convention')).toContainText(
      lang === 'en' ? 'do not replace learning with a teacher' : 'ولا تغني عن التعلم'
    );
    await page.screenshot({ path: testInfo.outputPath(`convention-phone-${lang}.png`) });
    // (2026-12-06) page.reload() installs a fresh document and a fresh probe, so
    // the afterEach annotation describes only the post-reload document: measured
    // locally, the first document records 2 clicks and the second 1, so a failing
    // run loses the clicks that led to it. The snapshot below keeps the first
    // document. Its presence is true by construction (one push, one annotation),
    // so the guard that matters is the click count: a dead probe must fail loudly
    // rather than read as "no click happened".
    //
    // The probe's `overlay` flag tests the identical predicate the backdrop branch
    // uses (events.js:508, `t.classList.contains('modal-overlay')`), which is why a
    // failing click with overlay true is conclusive against the backdrop branch
    // rather than merely suggestive.
    testInfo.annotations.push({
      type: 'tajweed-convention-probe-before-reload',
      description: JSON.stringify(await page.evaluate(() => window.__tajweedProbe || null)),
    });
    const preReload = testInfo.annotations.find(
      (a) => a.type === 'tajweed-convention-probe-before-reload'
    );
    expect(
      JSON.parse(preReload?.description ?? 'null')?.clicks?.length ?? 0,
      'the pre-reload probe snapshot must carry the clicks that preceded the reload'
    ).toBeGreaterThan(0);
    await page.reload();
    // (2026-12-06) `#main` ships empty (index.html:80) and boot fills it with
    // the skeleton ("Nur al-Dhikr / Loading...") before initRouter dispatches
    // the first NAVIGATE, so "not empty" is satisfied by the skeleton and the
    // panel opened below lands inside the boot window. Boot's own NAVIGATE then
    // closes it - stateSub.js:221 closes any modal on NAVIGATE - which is what
    // took this test down at the lpmq click (CI job 146224390652: :138 passed,
    // :140 never resolved). data-booted (boot.js:386) is set after initRouter
    // and render, so waiting for it puts the open after the boot NAVIGATE.
    await expect(page.locator('html')).toHaveAttribute('data-booted', 'true', { timeout: 20000 });
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
    await open();
    await expect(lpmq).toHaveAttribute('aria-pressed', 'true');
    await settleAnimations(page);
    await dam.click();
    await expect(dam).toHaveAttribute('aria-pressed', 'true');
    const settings = await page.evaluate(
      async () => (await import('/js/core/state.js')).store.getState().settings
    );
    expect(settings.tajweedPrefs.rules.ghunnah).toBe(false);
    expect(settings.tajweedPrefs.colors.nasal).toBe('#123456');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: testInfo.outputPath(`convention-desktop-${lang}.png`) });
  });
}
