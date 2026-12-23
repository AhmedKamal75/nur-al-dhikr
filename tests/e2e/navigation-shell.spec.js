/**
 * e2e/navigation-shell.spec.js — hostile navigation contracts for PR #4.
 *
 * Covers the concrete owner findings:
 *   - desktop rail collapse/expand is reachable;
 *   - parent menu labels navigate while the adjacent summary owns disclosure;
 *   - mobile drawer opens/closes honestly and keeps its trigger state synced;
 *   - the mobile active underline remains a restrained, anchored indicator.
 */
import { test, expect } from './fixtures.js';

async function boot(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto('#/home');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await expect(page.locator('.topbar__menu')).toBeVisible({ timeout: 10000 });
}

// A width read straight after a click can land mid-transition. Wait for the
// transition to actually finish - one frame for it to start, then every running
// animation's finished promise - and assert on the settled number, instead of
// polling for "close enough". The poll is what forced a whole pixel of slack, and
// one pixel of slack passes a rail that is systematically 1px off its own
// variable.
//
// Two consecutive equal reads are NOT a settle: sampled before the transition
// starts, every read is equal to the pre-click width and the loop returns the
// wrong number immediately. That is what the first version of this helper did,
// and the clean run caught it at 56.75px.
//
// The slack is now half a pixel, which is the most a computed width and a CSS
// custom property can disagree by through rounding. That the assertion still has
// teeth was checked with a +2 mutant - `#bottomnav { width:
// calc(var(--sidenav-width-collapsed) + 2px) }` injected at runtime - which fails
// it. The mutant changes the element's width without moving the variable, so it
// cannot pass by moving both sides.
async function settledWidth(page, selector) {
  return page.locator(selector).evaluate(async (el) => {
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    // Let the click's transition begin before asking what is running.
    await nextFrame();
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => null)));
    return parseFloat(getComputedStyle(el).width);
  });
}

/** Wait for the drawer's own open/close transition to finish.
 *
 * (v5.17.310) `toBeVisible()` is not the same question. The drawer animates
 * over --dur-slow and keeps `visibility: visible` for the whole close too, so a
 * click issued the instant it is "visible" can land while the sheet is still
 * moving — at a position the sheet does not occupy yet. That is what reddened
 * the four-viewport leg: the click was retried against a moving target and the
 * page behind intercepted it. Wait for every running animation to settle, then
 * click a box that is where it says it is. */
async function settledDrawer(page) {
  await page.locator('#nav-drawer').evaluate(async (el) => {
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    const box = () => {
      const r = el.getBoundingClientRect();
      return `${r.top},${r.left},${r.width},${r.height}`;
    };

    // (v5.17.311) Reading getAnimations() once was not a settle. A transition
    // is created by the style recalc that follows the class change, and under
    // load that recalc had not happened when this ran: the list came back empty,
    // the helper returned, and the spec then tried to click a sheet that was
    // still moving - "element is not stable" twice, then "not visible" while a
    // retried click landed on the backdrop and closed the drawer.
    //
    // So: force the recalc, look for running animations on the drawer and its
    // subtree, and when there are none, require the box to hold still for a
    // frame. Both halves are needed - the first catches a transition that has
    // started, the second catches one that has not started yet.
    for (let i = 0; i < 3; i += 1) {
      void getComputedStyle(el).transform;
      const running = el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
      if (running.length) {
        await Promise.all(running.map((a) => a.finished.catch(() => null)));
        break;
      }
      await nextFrame();
    }

    let previous = box();
    for (let i = 0; i < 10; i += 1) {
      await nextFrame();
      const current = box();
      if (current === previous) return;
      previous = current;
    }
  });
}

/**
 * (v5.17.311) Who closed the drawer?
 *
 * `closeNavDrawer` is the only writer of `body.nav-drawer-open`, and it records
 * every real close in `window.__drawerCloses` with its caller and a timestamp.
 * Three reds ended with a drawer that was open and then was not, and none of
 * them could name what closed it. This asserts the buffer is still empty at the
 * point the drawer is supposed to be open, so the next red names the caller.
 *
 * An empty buffer next to a hidden drawer is its own finding: the class was
 * never removed, so something other than the close path is doing the hiding.
 */
async function expectNoDrawerClose(page, where) {
  const closes = await page.evaluate(() => (globalThis.__drawerCloses || []).slice());
  expect(
    closes,
    `the drawer was closed while it was supposed to be open (${where})` +
      (closes.length
        ? ': ' + closes.map((c) => `${c.reason} at ${c.at}ms via ${c.stack}`).join(' | ')
        : '')
  ).toEqual([]);
}

async function resetDrawerCloseLog(page) {
  await page.evaluate(() => {
    // Empty in place: the app resolves the array on every write, so a fresh
    // array here would also work, but this keeps one array for the whole test.
    const log = globalThis.__drawerCloses;
    if (Array.isArray(log)) log.length = 0;
    else globalThis.__drawerCloses = [];
  });
}

/**
 * The assertion the three reds needed.
 *
 * `toBeVisible()` on a drawer link reads `hidden` and says nothing about why.
 * This polls the same question but reads the close log first, so a drawer that
 * was closed while it was supposed to be open fails with the caller that closed
 * it, and only a link that is hidden with an empty log fails as "hidden" - which
 * would mean the class was never removed and the hiding is coming from
 * somewhere else entirely.
 */
async function expectDrawerLinkVisible(page, link, where) {
  await expect
    .poll(
      async () => {
        const closes = await page.evaluate(() => (globalThis.__drawerCloses || []).slice());
        if (closes.length) {
          return (
            `closed while it should have been open (${where}): ` +
            closes.map((c) => `${c.reason} at ${c.at}ms via ${c.stack}`).join(' | ')
          );
        }
        return (await link.isVisible()) ? 'visible' : 'hidden';
      },
      { timeout: 5000 }
    )
    .toBe('visible');
}

test('navigation shell: desktop rail collapse and expand are reachable @geometry', async ({
  page,
}) => {
  await boot(page, 1440, 900);

  const toggle = page.locator('.topbar__menu');
  const expandedWidth = await page
    .locator('#bottomnav')
    .evaluate((el) => getComputedStyle(el).width);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-nav-collapsed', 'false');

  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-nav-collapsed', 'true');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  const railVar = await page.evaluate(() =>
    parseFloat(
      getComputedStyle(document.documentElement)
        .getPropertyValue('--sidenav-width-collapsed')
        .trim()
    )
  );
  expect(railVar).toBeGreaterThan(0);
  const width = await settledWidth(page, '#bottomnav');
  expect(
    Math.abs(width - railVar),
    'collapsed rail settles on its own CSS variable'
  ).toBeLessThanOrEqual(0.5);

  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-nav-collapsed', 'false');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

test('navigation shell: parent section names navigate and summaries only disclose @state', async ({
  page,
}) => {
  await boot(page, 1440, 900);

  const links = await page
    .locator('#bottomnav .nav__scroller .nav__section-link')
    .evaluateAll((nodes) => [
      ...new Set(nodes.map((node) => node.getAttribute('href')).filter(Boolean)),
    ]);
  expect(links.length).toBeGreaterThanOrEqual(3);

  for (const href of links) {
    await page.goto('#/home');
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

    const link = page.locator('#bottomnav .nav__scroller .nav__section-link[href="' + href + '"]');
    await expect(link).toBeVisible();
    await link.click();

    const expectedHash = new URL(href, page.url()).hash;
    await expect.poll(() => new URL(page.url()).hash).toBe(expectedHash);
    await expect(
      page.locator(
        '#bottomnav .nav__scroller .nav__section-link[aria-current="page"][href="' + href + '"]'
      )
    ).toBeVisible();
  }

  await page.goto('#/home');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

  // (v5.17.137) The disclosure now wraps ONLY the sub-list; the section name is
  // a sibling <a> so it stays visible and tappable while collapsed (a closed
  // <details> hides every child but its summary).
  // (v5.17.137) Pin ONE section by its stable data-section, never by
  // `:not([open])`: that filter matches "some closed section", so the moment
  // this one opens the locator silently re-resolves to a different element and
  // the assertion then reads someone else's state.
  const sectionId = await page
    .locator('#bottomnav .nav__scroller div.nav__section details.nav__section-details')
    .evaluateAll((nodes) => nodes.map((n) => n.closest('.nav__section')?.dataset.section))
    .then((ids) => ids.find(Boolean));
  const closed = page.locator(
    `#bottomnav .nav__scroller div.nav__section[data-section="${sectionId}"] details.nav__section-details`
  );
  await expect(closed.locator('summary')).toBeVisible();
  await expect(closed, 'this section starts collapsed').not.toHaveAttribute('open', '');
  const summary = closed.locator('summary.nav__section-toggle');
  await expect(summary).toHaveAttribute('aria-controls', /nav-sub-/);

  await summary.click();
  await expect(closed).toHaveAttribute('open', '');
  await expect(closed.locator('.nav__item--sub').first()).toBeVisible();

  await summary.click();
  await expect(closed).not.toHaveAttribute('open', '');
});

test('navigation shell: desktop child and application-tail links all route @state', async ({
  page,
}) => {
  await boot(page, 1440, 900);

  const hrefs = await page
    .locator('#bottomnav .nav__scroller a.nav__item[href]')
    .evaluateAll((nodes) => [
      ...new Set(nodes.map((node) => node.getAttribute('href')).filter(Boolean)),
    ]);
  expect(hrefs.length).toBeGreaterThanOrEqual(15);

  for (const href of hrefs) {
    await page.goto('#/home');
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
    const link = page.locator('#bottomnav .nav__scroller a.nav__item[href="' + href + '"]').first();
    const section = link.locator('xpath=ancestor::details[1]');
    if (await section.count()) {
      const open = await section.getAttribute('open');
      if (open === null) {
        await section.locator('summary.nav__section-toggle').click();
        await expect(section).toHaveAttribute('open', '');
      }
    }
    await expect(link).toBeVisible();
    await link.click();
    const expectedHash = new URL(href, page.url()).hash;
    await expect.poll(() => new URL(page.url()).hash).toBe(expectedHash);
  }
});

test('navigation shell: mobile drawer and active underline remain honest @geometry', async ({
  page,
}) => {
  await boot(page, 393, 852);

  const trigger = page.locator('.topbar__menu');
  const drawer = page.locator('#nav-drawer');
  await expect(trigger).toHaveAttribute('aria-controls', 'nav-drawer');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(drawer).toBeHidden();

  await resetDrawerCloseLog(page);
  await trigger.click();
  await expect(page.locator('body')).toHaveClass(/nav-drawer-open/);
  await expect(drawer).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await settledDrawer(page);
  await expectNoDrawerClose(page, 'first open, before the link is read');

  const drawerLink = drawer.locator('.nav__section-link').first();
  await expectDrawerLinkVisible(page, drawerLink, 'first open, reading the link');
  const drawerHref = await drawerLink.getAttribute('href');
  // (v5.17.311) If the click cannot land, say who closed the drawer. This red
  // arrived as "element is not visible" 52 times with no input in the log, and
  // the close log is the only thing that can answer it.
  try {
    await drawerLink.click({ timeout: 10000 });
  } catch (err) {
    const closes = await page.evaluate(() => (globalThis.__drawerCloses || []).slice());
    throw new Error(
      `the drawer link could not be clicked and the close log says: ` +
        (closes.length
          ? closes.map((c) => `${c.reason} at ${c.at}ms via ${c.stack}`).join(' | ')
          : 'nothing closed it - the log is empty') +
        `\n${err.message}`
    );
  }
  await expect(page.locator('body')).not.toHaveClass(/nav-drawer-open/);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(() => new URL(page.url()).hash).toBe(drawerHref);

  await resetDrawerCloseLog(page);
  await trigger.click();
  await expect(drawer).toBeVisible();
  await settledDrawer(page);
  await expectNoDrawerClose(page, 'second open, before the close button is clicked');

  const close = drawer.locator('[data-action="nav-drawer-close"]');
  await close.click();
  await expect(page.locator('body')).not.toHaveClass(/nav-drawer-open/);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await resetDrawerCloseLog(page);
  await trigger.click();
  await expect(drawer).toBeVisible();
  await settledDrawer(page);
  await expectNoDrawerClose(page, 'third open, before Escape is pressed');
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  const active = page.locator('.nav-mobile-bar__item[aria-current="page"]').first();
  await expect(active).toBeVisible();
  const underline = await active.evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return {
      position: getComputedStyle(el).position,
      content: style.content,
      left: style.left,
      right: style.right,
      bottom: style.bottom,
      height: style.height,
      width: style.width,
    };
  });
  expect(underline.position).toBe('relative');
  expect(underline.content).toBe('""');
  expect(parseFloat(underline.left)).toBeGreaterThan(0);
  expect(parseFloat(underline.right)).toBeGreaterThan(0);
  expect(underline.bottom).toBe('2px');
  expect(underline.height).toBe('2px');
});

/**
 * (v5.17.310) The contract the drawer red was really about, asserted as a
 * property instead of raced against a transition.
 *
 * A click-based regression test for a hit-testing bug is the same shape as the
 * bug: it passes whenever the app happens to have got there first. This asks
 * the document who owns the pixel at the link's centre and what the page
 * behind is allowed to do, so it fails the moment the interception returns and
 * it does not care how long the animation takes.
 */
test('navigation shell: an open drawer owns input and the page behind takes none @geometry', async ({
  page,
}) => {
  await boot(page, 393, 852);
  const trigger = page.locator('.topbar__menu');
  const drawer = page.locator('#nav-drawer');

  // #main and #topbar are the two regions a tap meant for the drawer can land
  // on, so they are the two the contract is about. (#playerbar is empty on this
  // page and computes pointer-events: none on its own, so it proves nothing.)
  const readBehind = () =>
    page.evaluate(() =>
      ['#main', '#topbar'].map((sel) => ({
        sel,
        pointerEvents: getComputedStyle(document.querySelector(sel)).pointerEvents,
      }))
    );
  for (const region of await readBehind()) {
    expect(
      region.pointerEvents,
      `${region.sel} is interactive while the drawer is closed`
    ).not.toBe('none');
  }

  await resetDrawerCloseLog(page);
  await trigger.click();
  await expect(page.locator('body')).toHaveClass(/nav-drawer-open/);
  await settledDrawer(page);
  await expectNoDrawerClose(page, 'open drawer property test');

  for (const region of await readBehind()) {
    expect(
      region.pointerEvents,
      `${region.sel} takes pointer events while the drawer is open, so it can intercept a tap meant for the drawer`
    ).toBe('none');
  }

  // and the pixel at the drawer link's own centre belongs to the drawer
  const owner = await page
    .locator('#nav-drawer .nav__section-link')
    .first()
    .evaluate((el) => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return { owned: !!hit && (hit === el || el.contains(hit)), tag: hit?.tagName ?? null };
    });
  expect(owner.owned, `the drawer link's centre is owned by <${owner.tag}>, not the drawer`).toBe(
    true
  );

  // (v5.17.329) This assertion has failed twice on a loaded runner and neither
  // failure said why, so the failure now carries its own discriminator instead
  // of costing another investigation. The chain is a document-level keydown
  // (app/events.js, the listener that opens with the favorites-sort branch), so
  // the three things that can differ are: whether a keydown reached the document
  // at all, what had focus when it did, and whether a modal stood the chain down
  // at its `if (isModalOpen()) return;`. Recorded in the capture phase, so a
  // handler that stops propagation later still cannot hide the event from us.
  const focusBeforePress = await page.evaluate(() => {
    window.__escapeDiag = {
      capture: 0,
      bubble: 0,
      active: null,
      modalOpen: null,
      drawerOpen: null,
      errors: [],
    };
    const record = (phase) => (e) => {
      if (e.key !== 'Escape') return;
      window.__escapeDiag[phase] += 1;
      if (phase !== 'capture') return;
      const a = document.activeElement;
      window.__escapeDiag.active = a ? `${a.tagName}.${a.className || ''}` : null;
      window.__escapeDiag.modalOpen =
        document.getElementById('modal-root')?.classList.contains('is-open') ?? null;
      window.__escapeDiag.drawerOpen = document.body.classList.contains('nav-drawer-open');
    };
    // Capture and bubble counted separately: capture-without-bubble means a
    // listener on the path consumed it and can be named; both means the chain
    // ran and either threw or took a branch that did not match; neither means
    // the key never arrived and the hunt is in dispatch, not in this app.
    document.addEventListener('keydown', record('capture'), true);
    document.addEventListener('keydown', record('bubble'), false);
    // An exception in an earlier branch of that same handler kills the chain
    // before it reaches Escape and leaves the drawer open with nothing said.
    window.addEventListener('error', (e) => {
      window.__escapeDiag.errors.push(`error: ${e.message}`);
    });
    window.addEventListener('unhandledrejection', (e) => {
      window.__escapeDiag.errors.push(`rejection: ${e.reason}`);
    });
    const a = document.activeElement;
    return a ? `${a.tagName}.${a.className || ''}` : null;
  });
  await page.keyboard.press('Escape');
  try {
    await expect(page.locator('body')).not.toHaveClass(/nav-drawer-open/);
  } catch (err) {
    const diag = await page.evaluate(() => window.__escapeDiag);
    throw new Error(
      `Escape did not close the drawer. focus before press: ${focusBeforePress}; ` +
        `keydown capture/bubble: ${diag.capture}/${diag.bubble}; focus at keydown: ${diag.active}; ` +
        `modal open: ${diag.modalOpen}; drawer open at keydown: ${diag.drawerOpen}; ` +
        `errors: ${diag.errors.length ? diag.errors.join(' | ') : 'none'}`
    );
  }
  for (const region of await readBehind()) {
    expect(
      region.pointerEvents,
      `${region.sel} is interactive again once the drawer closes`
    ).not.toBe('none');
  }
});
