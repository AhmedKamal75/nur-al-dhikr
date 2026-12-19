import { test, expect } from './fixtures.js';
for (const lang of ['en', 'ar']) {
  test(`all expanded sidebar sections keep full labels and keyboard disclosure (${lang}) @geometry`, async ({
    page,
  }, testInfo) => {
    // Seven sections, each toggled twice with a keyboard pass between: on the
    // 4-viewport leg that is a long walk, and 30s is the runner's default, not
    // the work's budget.
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(
      (language) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({ settings: { language, themeMode: 'dark', reduceMotion: true } })
        ),
      lang
    );
    await page.goto('#/journal');
    // (v5.17.311) Wait for the app to be WIRED, not for a first-paint element.
    // The nav paints from the shell before boot finishes, so the sections were
    // visible while `#main` still read "Loading…" and the loop below pressed
    // Enter into a tree that was about to be re-rendered. `data-booted="true"`
    // is the documented "every listener and surface is wired" signal
    // (js/app/boot.js:55); this spec is about keyboard disclosure, so it has to
    // start from a wired app or it is measuring the boot sequence.
    await page.waitForFunction(() => document.documentElement.dataset.booted === 'true', null, {
      timeout: 30000,
    });
    const sections = page.locator('#bottomnav .nav__scroller .nav__section');
    await expect(sections.first()).toBeVisible({ timeout: 20000 });
    expect(await sections.count()).toBeGreaterThanOrEqual(5);
    // (v5.17.308) The `open` attribute on a nav door is APP-owned: the render
    // derives it from the active view, and a gesture writes a session pin that
    // outranks it (ui/disclosurePins.js). So a section can be open because this
    // loop pinned it a moment ago, not because the click failed — the spec read
    // that as a broken disclosure and reddened once on the tablet leg. Drop the
    // pins before each section so every assertion starts from the derived
    // state, which is the state the product actually promises on a fresh load.
    await page.evaluate(async () => {
      const m = await import('/js/ui/disclosurePins.js');
      window.__clearNavPins = m.clearDisclosurePins;
      // (v5.17.310) The pin is the fact a failure needs and the trace cannot
      // carry, so the spec reads it directly: a press that never reached the
      // summary leaves no pin, a press the render ignored leaves a pin and no
      // `open`. Those are different defects and the message says which.
      window.__pinOf = m.pinnedDisclosure;
    });
    for (let i = 0; i < (await sections.count()); i++) {
      await page.evaluate(() => window.__clearNavPins());
      const section = sections.nth(i),
        details = section.locator('details'),
        toggle = section.locator('summary'),
        link = section.locator('.nav__section-link'),
        pinKey = await details.getAttribute('data-pin-key');
      if ((await details.getAttribute('open')) !== null) {
        await toggle.click();
        await expect.poll(() => details.getAttribute('open'), { timeout: 5000 }).not.toBe('');
      }
      // (v5.17.310) This was a fixed 100ms sleep, which is the shape this sweep
      // is meant to stop shipping. It was there to let the chevron's rotation
      // settle before the section was measured, so it now waits for that
      // animation instead of for the clock.
      await section.evaluate(async (el) => {
        const nextFrame = () =>
          new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
        await nextFrame();
        await Promise.all(
          el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => null))
        );
      });
      // (v5.17.310) One call, not two: focus() then keyboard.press() is a pair
      // with a render allowed in between, so the Enter can land on a summary
      // that has already been replaced. locator.press re-resolves the element.
      await toggle.press('Enter');
      const pin = await page.evaluate((key) => window.__pinOf(key), pinKey);
      // (v5.17.311) `expect.fail` is Jest's API, not Playwright's: when this
      // branch was first reached, on the 4-viewport leg at phone-landscape, it
      // threw "TypeError: expect.fail is not a function" and the message that
      // was the whole point of the instrument never printed. A failure path
      // that cannot fail is worse than no failure path, because it looks like
      // one. Asserting on the value carries the same sentence and actually
      // stops the test.
      expect(
        pin,
        `the press never activated ${pinKey}: pin is ${String(pin)} — the Enter did not reach the summary (delivery), so this is not a render that ignored the gesture`
      ).toBe(true);
      await expect(
        details,
        `the gesture pinned ${pinKey} open and the render did not follow — an app defect, not a delivery race`
      ).toHaveAttribute('open', '');
      const fit = await section.evaluate((el) => {
        const link = el.querySelector('.nav__section-link'),
          label = link.querySelector('.nav__label'),
          sub = el.querySelector('.nav__sub'),
          toggle = el.querySelector('summary');
        const l = link.getBoundingClientRect(),
          s = sub.getBoundingClientRect(),
          t = toggle.getBoundingClientRect(),
          section = el.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(label);
        return {
          labelFits: [...range.getClientRects()].every(
            (b) => b.left >= l.left && b.right <= l.right
          ),
          subBelow: s.top >= Math.max(l.bottom, t.bottom) - 1,
          subWidth: s.width,
          sectionWidth: section.width,
          headerAligned: Math.abs(l.top - t.top) < 1,
          noOverlap: l.right <= t.left + 1 || t.right <= l.left + 1,
        };
      });
      expect(fit.labelFits).toBe(true);
      expect(fit.subBelow).toBe(true);
      expect(fit.subWidth).toBeGreaterThan(fit.sectionWidth - 3);
      expect(fit.headerAligned).toBe(true);
      expect(fit.noOverlap).toBe(true);
      await expect(link).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath(`section-${i}-${lang}.png`),
        animations: 'disabled',
      });
      await toggle.focus();
      await page.keyboard.press('Space');
      await expect(details).not.toHaveAttribute('open', '');
      await expect(link).toBeVisible();
    }
    await page.locator('.topbar__menu').click();
    await expect(page.locator('html')).toHaveAttribute('data-nav-collapsed', 'true');
    await expect(sections.first().locator('.nav__section-link')).toBeVisible();
    await page.locator('.topbar__menu').click();
    await expect(page.locator('html')).toHaveAttribute('data-nav-collapsed', 'false');
    await expect(
      page.locator('#bottomnav .nav__scroller .nav__section-link .nav__label').first()
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
      false
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.topbar__menu').click();
    const drawer = page.locator('#nav-drawer');
    await expect(drawer).toBeVisible();
    const mobileSections = drawer.locator('.nav__section');
    for (let i = 0; i < (await mobileSections.count()); i++) {
      const section = mobileSections.nth(i),
        details = section.locator('details'),
        toggle = section.locator('summary');
      if ((await details.getAttribute('open')) === null) await toggle.click();
      const valid = await section.evaluate((el) => {
        const l = el.querySelector('.nav__section-link').getBoundingClientRect(),
          s = el.querySelector('.nav__sub').getBoundingClientRect(),
          t = el.querySelector('summary').getBoundingClientRect();
        return (
          s.top >= Math.max(l.bottom, t.bottom) - 1 &&
          s.width >= el.getBoundingClientRect().width - 3 &&
          (l.right <= t.left + 1 || t.right <= l.left + 1)
        );
      });
      expect(valid).toBe(true);
      await toggle.click();
    }
    await page.screenshot({
      path: testInfo.outputPath(`drawer-${lang}.png`),
      animations: 'disabled',
    });
  });
}
