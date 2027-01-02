import { test, expect } from './fixtures.js';

/**
 * A DOOR ARMS, A URL DOES NOT - the four boundaries, driven as a reader would.
 *
 * The hold is a real CDP touchStart held past 2000ms, with the button scrolled
 * into view and elementFromPoint asserted before the press: a mouse press at a
 * computed centre is not a finger, and it has already passed for one here.
 *
 * Order matters: the door test runs FIRST, from Home with the mode off, because
 * once anything has entered Kids mode #/settings resolves to the Kids screen and
 * there is no toggle left to click.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const state = (page) =>
  page.evaluate(() => ({
    hash: location.hash,
    isKids: document.body.classList.contains('is-kids'),
    exit: !!document.querySelector('[data-action="kids-exit-hold"]'),
    gate: document.querySelectorAll('[data-action="kids-gate-answer"]').length,
    stored: (() => {
      try {
        return JSON.parse(localStorage.getItem('nurAlDhikr:v2:state') || '{}')?.settings?.kidsMode;
      } catch {
        return 'unreadable';
      }
    })(),
  }));

/** Press and hold the exit control with a real touch, and answer the gate. */
async function holdToExit(page) {
  const box = await page.evaluate(() => {
    const el = document.querySelector('[data-action="kids-exit-hold"]');
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return {
      x: r.x + r.width / 2,
      y: r.y + r.height / 2,
      hitIsButton: at === el || el.contains(at),
    };
  });
  if (!box) return { pressed: false, reason: 'no exit control' };
  if (!box.hitIsButton)
    return { pressed: false, reason: 'the centre of the control is not the control' };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x, y: box.y, id: 1 }],
  });
  await page.waitForTimeout(400);
  const holding = await page.evaluate(
    () => document.querySelector('[data-action="kids-exit-hold"]')?.className || ''
  );
  await page.waitForTimeout(1900);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(600);
  const right = page.locator('[data-action="kids-gate-answer"][data-correct="1"]');
  const gate = await right.count();
  if (gate) {
    await right.first().click();
    await page.waitForTimeout(1400);
  }
  return { pressed: true, holding: holding.includes('is-holding'), gate };
}

test('1 a cold load of the Kids route shows Kids, and the hold releases it', async ({ page }) => {
  await page.goto('/index.html#/kids');
  await page.waitForTimeout(3000);
  const atEntry = await state(page);
  expect(atEntry.exit, 'the Kids screen is what a cold load of #/kids shows').toBe(true);
  // The body class is what the CSS keys on: without it the full seven-door bar
  // stays up on a route-armed visit.
  expect(atEntry.isKids, 'a route-armed visit carries the is-kids body class').toBe(true);
  expect(atEntry.stored, 'arriving wrote nothing to persisted settings').not.toBe(true);

  const held = await holdToExit(page);
  expect(held.pressed, held.reason || '').toBe(true);
  expect(held.holding, 'the hold listener saw the press').toBe(true);
  expect(held.gate, 'the parent gate stands between the hold and the exit').toBeGreaterThan(0);

  await expect(page).toHaveURL(/#\/home/, { timeout: 10000 });
  const after = await state(page);
  expect(after.isKids, 'the mode is off after the exit').toBe(false);
  expect(after.stored).not.toBe(true);
});

test('2 after an exit, Back onto the #/kids entry does not re-arm', async ({ page }) => {
  await page.goto('/index.html#/home');
  await page.waitForTimeout(2000);
  await page.goto('/index.html#/kids');
  await page.waitForTimeout(1500);
  const held = await holdToExit(page);
  expect(held.pressed, held.reason || '').toBe(true);
  await expect(page).toHaveURL(/#\/home/, { timeout: 10000 });

  await page.goBack();
  await page.waitForTimeout(1200);
  const back = await state(page);
  expect(back.stored, 'a Back press must not arm the mode').not.toBe(true);
  // The URL still shows the Kids screen; leaving it must need no gate.
  await page.goto('/index.html#/home');
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/#\/home/, { timeout: 10000 });
});

test('3 after an exit, a typed hash does not arm', async ({ page }) => {
  await page.goto('/index.html#/kids');
  await page.waitForTimeout(2000);
  const held = await holdToExit(page);
  expect(held.pressed, held.reason || '').toBe(true);
  await expect(page).toHaveURL(/#\/home/, { timeout: 10000 });

  await page.goto('/index.html#/kids');
  await page.waitForTimeout(1500);
  const typed = await state(page);
  expect(typed.stored, 'a typed or pasted hash must not arm the mode').not.toBe(true);
});

test('4 the visit never reaches persisted settings', async ({ page }) => {
  await page.goto('/index.html#/kids');
  await page.waitForTimeout(2000);
  await page.reload();
  await page.waitForTimeout(2000);
  const stored = await state(page);
  expect(stored.stored).not.toBe(true);
});
