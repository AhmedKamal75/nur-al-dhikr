import { test, expect } from './fixtures.js';

/**
 * nav-door-open-pin.spec.js - (B159) a nav section a person opens stays open.
 *
 * The nav doors in js/ui/shell.js are `data-open-controlled` details, so
 * `patchElement` treats `open` as state-owned and writes it from the incoming
 * render. That render derives it from the ACTIVE VIEW alone (`door.view ===
 * active || members.some(m => m.route === activeKey)`) and, before this, kept no
 * pin - so a section a person opened by hand had no state standing behind it,
 * and the next render whose nav markup differed patched it shut. The language
 * toggle is enough: it re-renders every label.
 *
 * Measured on e42a44b1 (before the fix): the section is shut after that render,
 * 5 of 5 attempts. The closing case is a guard - it holds before and after,
 * because a closed section is what the derived state already says.
 *
 * The same doors are rendered twice, into the desktop rail (`.nav__scroller`)
 * and into the drawer (`#nav-drawer`), and both carry the same `data-section`.
 * One pin per section is shared by both, so opening it in either is reflected
 * in the other on the next render, and that is asserted here rather than left
 * to a reader to assume.
 */

const SECTION = 'LIBRARY';
const railPanel = (page) =>
  page.locator(`.nav__scroller [data-section="${SECTION}"] details.nav__section-details`);
const drawerPanel = (page) =>
  page.locator(`#nav-drawer [data-section="${SECTION}"] details.nav__section-details`);

/** A render of the whole chrome, from the same handler a person's tap uses. */
async function renderChrome(page) {
  await page.evaluate(() =>
    document.querySelector('.topbar__actions [data-action="quick-theme-toggle"]').click()
  );
}

test.describe('a nav section survives a render that does not name it', () => {
  test('the rail: the section a person opens by hand is still open after the chrome re-renders @state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('#/home');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
    await expect(
      page.locator(`.nav__scroller [data-section="${SECTION}"] summary.nav__section-toggle`)
    ).toBeVisible({ timeout: 20000 });

    const panel = railPanel(page);
    await expect(panel, 'a section that is not the active view starts closed').not.toHaveJSProperty(
      'open',
      true
    );

    await panel.locator('summary.nav__section-toggle').click();
    await expect(panel, 'the tap opened it').toHaveJSProperty('open', true);

    // The render whose nav markup changes: every label is re-rendered.
    await page.locator('.topbar__actions .topbar__lang').click();

    await expect(
      railPanel(page),
      'the section a person opened is still open after the chrome re-rendered'
    ).toHaveJSProperty('open', true);
    // Rail -> drawer, on a render that certainly patches the drawer: navigating
    // changes `active`, so the drawer's own markup changes with it.
    await page.locator('.topbar__brand').click();
    await expect(page.locator('#main')).not.toBeEmpty();
    // At THIS width the assertion is a guard, not coverage: with the pin key
    // made per-container it still passes, because a render is what drives the
    // drawer copy and the pin is read either way. The rail -> drawer direction
    // is discriminated by the resized case at the bottom of this file, which
    // goes red under the same mutation (the copy a person reaches is then left
    // showing the boot-time state). The drawer -> rail direction below goes red
    // under it too.
    await expect(
      drawerPanel(page),
      'the drawer copy of the same section carries the rail gesture after a fresh render'
    ).toHaveJSProperty('open', true);
  });

  test('the drawer: opening it there is reflected in the rail on the next render @state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('#/home');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

    await page.locator('.topbar__menu').click();
    const panel = drawerPanel(page);
    await expect(panel.locator('summary.nav__section-toggle')).toBeVisible({ timeout: 20000 });
    await expect(panel).not.toHaveJSProperty('open', true);

    await panel.locator('summary.nav__section-toggle').click();
    await expect(panel, 'the tap opened it in the drawer').toHaveJSProperty('open', true);

    await renderChrome(page);

    await expect(
      drawerPanel(page),
      'the drawer section a person opened is still open after a render'
    ).toHaveJSProperty('open', true);
    await expect(railPanel(page), 'and the rail copy carries the same pin').toHaveJSProperty(
      'open',
      true
    );
  });

  test('a manual close in the rail closes the drawer copy on the next render @state', async ({
    page,
  }) => {
    // The meaningful close case: the section the active view is inside is open
    // in BOTH copies by derivation, so closing it in the rail has to beat the
    // derived answer in the drawer rather than agreeing with a default.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('#/library');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

    const panel = railPanel(page);
    await expect(panel, 'the section that holds the active view is open').toHaveJSProperty(
      'open',
      true
    );
    await expect(drawerPanel(page)).toHaveJSProperty('open', true);

    await panel.locator('summary.nav__section-toggle').click();
    await expect(panel, 'the tap closed it in the rail').not.toHaveJSProperty('open', true);

    // A render that patches the drawer: the language toggle rewrites every label.
    await page.locator('.topbar__actions .topbar__lang').click();

    await expect(
      drawerPanel(page),
      'the drawer copy is closed too, because the pin beats the derived open'
    ).not.toHaveJSProperty('open', true);
    await expect(panel, 'and the rail copy stays closed').not.toHaveJSProperty('open', true);
  });

  test('closing it by hand keeps it closed across the same render @state', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('#/home');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
    await expect(
      page.locator(`.nav__scroller [data-section="${SECTION}"] summary.nav__section-toggle`)
    ).toBeVisible({ timeout: 20000 });

    const panel = railPanel(page);
    await panel.locator('summary.nav__section-toggle').click();
    await expect(panel).toHaveJSProperty('open', true);
    await panel.locator('summary.nav__section-toggle').click();
    await expect(panel, 'the second tap closed it').not.toHaveJSProperty('open', true);

    await page.locator('.topbar__actions .topbar__lang').click();
    await expect(panel, 'a section a person closed stays closed').not.toHaveJSProperty(
      'open',
      true
    );
  });

  test('a section the active view is inside still opens by itself @state', async ({ page }) => {
    // The derived behaviour is not traded away for the pin: landing on a view
    // inside a section opens that section with no gesture at all.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('#/quran');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

    await expect(
      page.locator('.nav__scroller [data-section="MUSHAF"] details.nav__section-details'),
      'the section that holds the active view opens without a gesture'
    ).toHaveJSProperty('open', true);
  });
});

test.describe('the same page, resized: the drawer a person reaches @state', () => {
  /**
   * The reachable case: one page load, a rail gesture at desktop width, then the
   * window narrowed to 390 without a reload, then the drawer opened. This is
   * what a person on a rotatable device does, and it is the only way to ask
   * whether the pin reaches the copy they can actually touch.
   */
  async function resizeAndOpenDrawer(page) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.topbar__menu').click();
    await expect(drawerPanel(page).locator('summary.nav__section-toggle')).toBeVisible({
      timeout: 20000,
    });
  }

  test('a manual open in the rail is open in the drawer a person then opens @state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('#/home');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

    const rail = railPanel(page);
    await expect(rail).not.toHaveJSProperty('open', true);
    await rail.locator('summary.nav__section-toggle').click();
    await expect(rail, 'the rail gesture opened it').toHaveJSProperty('open', true);

    await resizeAndOpenDrawer(page);

    await expect(
      drawerPanel(page),
      'the drawer a person opens shows the section they opened in the rail'
    ).toHaveJSProperty('open', true);
  });

  test('a manual close in the rail is closed in the drawer a person then opens @state', async ({
    page,
  }) => {
    // The close has to beat a derived OPEN, so start where the active view is
    // inside the section: both copies are open before the gesture.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('#/library');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

    const rail = railPanel(page);
    await expect(rail, 'the section holding the active view starts open').toHaveJSProperty(
      'open',
      true
    );
    await rail.locator('summary.nav__section-toggle').click();
    await expect(rail, 'the rail gesture closed it').not.toHaveJSProperty('open', true);

    await resizeAndOpenDrawer(page);

    await expect(
      drawerPanel(page),
      'the drawer a person opens shows it closed, because the pin beats the derived open'
    ).not.toHaveJSProperty('open', true);
  });
});
