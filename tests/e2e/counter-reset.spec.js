import { test, expect } from './fixtures.js';
for (const lang of ['en', 'ar'])
  test(`counter reset review (${lang}) @geometry`, async ({ page }, testInfo) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(
      (language) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({ settings: { language, themeMode: 'dark', reduceMotion: true } })
        ),
      lang
    );
    await page.goto('#/tasbih');
    const reset = page.locator('[data-action="tasbih-reset"]');
    await expect(reset).toBeVisible({ timeout: 20000 });
    const read = () =>
      page.evaluate(async () => {
        const { store } = await import('/js/core/state.js');
        return store.getState().counters['tasbih:subhanallah'] || null;
      });
    await reset.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await read()).toBeNull();
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(
        actions.setCounter('tasbih:subhanallah', { count: 0, target: 33, completedCycles: 2 })
      );
    });
    await reset.click();
    await expect(page.locator('[data-reset-cancel]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await read()).completedCycles).toBe(2);
    await expect(reset).toBeFocused();
    for (const method of ['close', 'backdrop']) {
      await reset.click();
      if (method === 'close') await page.locator('.modal__close').click();
      else await page.locator('.modal-overlay').click({ position: { x: 3, y: 3 } });
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect((await read()).completedCycles).toBe(2);
    }
    await page.locator('[data-action="view-menu"]').click();
    await page.locator('[data-action="tasbih-reset"]').last().click();
    await expect(page.locator('[data-reset-cancel]')).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath(`reset-cycles-${lang}.png`) });
    await page.evaluate(async () => {
      const t = await import('/js/services/tasbih.js');
      for (let i = 0; i < 10; i++) {
        t.increment('tasbih:subhanallah', 'tasbih-dhikr', 33);
        t.setTarget('tasbih:subhanallah', 99);
      }
    });
    expect((await read()).target).toBe(33);
    expect((await read()).count).toBe(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await reset.click();
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(
        actions.setCounter('tasbih:subhanallah', { count: 31, target: 40, completedCycles: 3 })
      );
    });
    await page.locator('[data-action="counter-reset-confirm"]').click();
    expect((await read()).count).toBe(31);
    await expect(page.locator('[data-reset-cancel]')).toBeFocused();
    await expect(page.locator('[data-counter-reset-review]')).toContainText('31 / 40');
    const reviewedToken = await page
      .locator('[data-action="counter-reset-confirm"]')
      .getAttribute('data-token');
    await page.locator('[data-action="counter-reset-confirm"]').click();
    await page.evaluate(async (token) => {
      const { confirmCounterReset } = await import('/js/app/counterReset.js');
      confirmCounterReset(token);
    }, reviewedToken);
    expect(await read()).toMatchObject({ count: 0, target: 40, completedCycles: 0 });
    await expect(reset).toBeFocused();
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(
        actions.tasbihCustomAdd(
          'A very long custom phrase <script>not markup</script> '.repeat(6),
          7
        )
      );
      const id = store.getState().tasbihCustom.at(-1).id;
      store.dispatch(actions.setTasbihActive(id));
      store.dispatch(
        actions.setCounter('tasbih:' + id, { count: 6, target: 7, completedCycles: 1 })
      );
    });
    await reset.click();
    await expect(page.locator('[data-counter-reset-review] script')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true
    );
    await page.screenshot({ path: testInfo.outputPath(`reset-custom-${lang}.png`) });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: testInfo.outputPath(`reset-desktop-${lang}.png`) });
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(actions.tasbihCustomRemove(store.getState().tasbih.activeItemId));
    });
    await page.locator('[data-action="counter-reset-confirm"]').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goto('#/focus/morning?subId=adh-mor-001');
    await expect(page.locator('[data-action="focus-reset"]')).toBeVisible();
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(
        actions.setCounter('adh-mor-001', { count: 0, target: 1, completedCycles: 1 })
      );
    });
    await page.locator('[data-action="focus-reset"]').click();
    // (v5.17.311) No auto-advance is armed here any more. This block is about
    // reset, and it used to arm a 600ms advance whose cancellation depended on
    // the dialog opening - which depends on the focus queue still being on
    // adh-mor-001. When it was not, `requestCounterReset` early-returned before
    // its clearTimeout (counterReset.js:60), the timer survived, the view moved
    // to item 2, and this test failed sixty lines later reading item 1's
    // counter ("0 / 3" where it expects "1 / 3"). The advance is not this
    // test's subject; the blocking behaviour it was standing in for is now
    // asserted once, deliberately, in the test below.
    const hash = page.url();
    await page.keyboard.press('Space');
    await page.waitForTimeout(700);
    expect(page.url()).toBe(hash);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
    expect(page.url()).toBe(hash);
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(
        actions.setCounter('adh-mor-001', { count: 1, target: 3, completedCycles: 5 })
      );
    });
    await page.locator('[data-action="focus-reset"]').click();
    await expect(page.locator('[data-counter-reset-review]')).toContainText('1 / 3');
    await page.locator('[data-action="counter-reset-confirm"]').click();
    expect(
      await page.evaluate(async () => {
        const { store } = await import('/js/core/state.js');
        return store.getState().counters['adh-mor-001'];
      })
    ).toMatchObject({ count: 0, completedCycles: 0, target: 3 });
    await expect(page.locator('[data-action="focus-reset"]')).toBeFocused();
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(
        actions.setCounter('adh-mor-001', { count: 0, target: 1, completedCycles: 1 })
      );
    });
    await page.locator('[data-action="focus-reset"]').click();
    await page.goto('#/home');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.evaluate(async () => {
      const { confirmCounterReset } = await import('/js/app/counterReset.js');
      confirmCounterReset('1');
    });
  });

/**
 * (v5.17.311) The one deliberate test of the blocking behaviour.
 *
 * A pending auto-advance must not navigate while the reset dialog is open:
 * focusRuntime's timer callback refuses under a modal (focusRuntime.js:90) and
 * counterReset clears the timer when the dialog opens (counterReset.js:66).
 * Either guard alone is enough, and until now neither was tested - the reset
 * test above was leaning on the first one by accident, with a timer it did not
 * need, which is how it raced its own assertions.
 *
 * The absence this asserts is only worth anything if the advance was armed, so
 * the test proves that first, and then proves the timer actually FIRED rather
 * than still waiting: a timer that has not run yet says nothing about what it
 * would have done. Both checks are the non-vacuity half of a test whose verdict
 * is "nothing happened".
 */
test('a pending auto-advance does not navigate while the reset dialog is open @state', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    (language) =>
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({ settings: { language, themeMode: 'dark', reduceMotion: true } })
      ),
    'en'
  );
  await page.goto('./#/focus/morning?subId=adh-mor-001');
  await expect(page.locator('[data-action="focus-reset"]')).toBeVisible({ timeout: 20000 });
  const before = page.url();

  await page.evaluate(async () => {
    const { store, actions } = await import('/js/core/state.js');
    store.dispatch(actions.setCounter('adh-mor-001', { count: 0, target: 1, completedCycles: 1 }));
  });
  await page.locator('[data-action="focus-reset"]').click();
  await expect(page.getByRole('dialog'), 'the reset dialog is open').toBeVisible({ timeout: 5000 });

  const armed = await page.evaluate(async () => {
    const { scheduleAutoAdvance } = await import('/js/app/focusRuntime.js');
    const { rt } = await import('/js/app/rt.js');
    scheduleAutoAdvance(600);
    return Boolean(rt.pendingAutoAdvanceTimer);
  });
  expect(armed, 'the auto-advance was armed before the wait, or this proves nothing').toBe(true);

  await page.waitForTimeout(1200);

  const after = await page.evaluate(async () => {
    const { rt } = await import('/js/app/rt.js');
    return { pending: Boolean(rt.pendingAutoAdvanceTimer), url: location.href };
  });
  expect(after.pending, 'the timer fired and was refused by the modal, not still waiting').toBe(
    false
  );
  expect(after.url, 'the route did not move while the reset dialog was open').toBe(before);
  await expect(page.getByRole('dialog'), 'and the dialog is still open').toBeVisible();
});
