/**
 * tests/e2e/favorites-sort-radios.spec.js — CR-104, checked where it counts.
 *
 * The Favorites sort used to be three tabs with aria-selected and no panels,
 * for a control that only reorders one list. It is now one checked choice in a
 * group named by the same "Sort by" string, drawn as the same segments.
 *
 * The unit test pins the markup. What a screen reader gets, and what a keyboard
 * does, is only visible in the browser, so this reads the accessibility tree
 * over CDP and drives real keys. The cases that decide whether the change is
 * safe:
 *  1. the tree shows a radiogroup named "Sort by" with three radios and exactly
 *     one checked, and the checked one is the sort the URL resolves to;
 *  2. the group is a single Tab stop, arrows move and select in the expected
 *     direction (RTL-aware in Arabic), and Space and Enter both select;
 *  3. exactly one navigation happens per change, so the shared tab handler is
 *     not firing alongside the radio's change handler;
 *  4. focus stays on the newly checked radio through a re-render that also
 *     changes the list contents;
 *  5. C73 Clear search keeps the checked sort and adds no Back step;
 *  6. the journal's tablist is still a tablist.
 */
import { test, expect } from '@playwright/test';

const KEY = 'nurAlDhikr:v2:state';
const FAVS = ['adh-mor-001', 'adh-mor-003a'];
// adh-mor-003a is last in A–Z, so giving it reads makes the "read" order differ
// from the alphabetical one: the re-render then changes the list contents.
const READ_STATS = {
  dailyHistory: { '2026-12-10': { recitations: 3, itemIds: ['adh-mor-003a', 'adh-mor-003a'] } },
};
const SORT_BY = { en: 'Sort by', ar: 'ترتيب حسب' };
const LABELS = { en: ['Recent', 'A–Z', 'Most Read'], ar: ['الأخير', 'أبجديًا', 'الأكثر قراءة'] };

async function seed(page, lang, { sort = 'alpha', q = '' } = {}) {
  await page.addInitScript(
    ({ key, language, favorites, statistics }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          settings: { language, themeMode: 'light', reduceMotion: true },
          favorites,
          statistics,
        })
      );
    },
    { key: KEY, language: lang, favorites: FAVS, statistics: READ_STATS }
  );
  await page.goto(`./#/favorites?${q ? `q=${q}&` : ''}sort=${sort}`);
}

/** Count every URL write, so "one change" can be proved rather than assumed. */
async function countNavigations(page) {
  await page.addInitScript(() => {
    window.__nav = { replace: 0, push: 0, hash: 0 };
    const replace = history.replaceState.bind(history);
    history.replaceState = function patchedReplace(...args) {
      window.__nav.replace += 1;
      return replace(...args);
    };
    const push = history.pushState.bind(history);
    history.pushState = function patchedPush(...args) {
      window.__nav.push += 1;
      return push(...args);
    };
    window.addEventListener('hashchange', () => {
      window.__nav.hash += 1;
    });
  });
}
const navNow = (page) => page.evaluate(() => ({ ...window.__nav }));

/** The radiogroup and its radios as the accessibility tree reports them. */
async function axRadios(page) {
  const client = await page.context().newCDPSession(page);
  const { root } = await client.send('DOM.getDocument', { depth: 1 });
  const { nodeIds } = await client.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector: '.segmented[role="radiogroup"], .segmented input[name="favorites-sort"]',
  });
  const out = [];
  for (const nodeId of nodeIds) {
    const { nodes } = await client.send('Accessibility.getPartialAXTree', {
      nodeId,
      fetchRelatives: false,
    });
    const node = nodes[0] || {};
    const props = {};
    for (const p of node.properties || []) props[p.name] = p.value?.value;
    out.push({
      role: node.role?.value,
      name: node.name?.value,
      checked: props.checked,
    });
  }
  await client.detach();
  return out;
}

const focusedId = (page) => page.evaluate(() => document.activeElement?.id || '');
const rowOrder = (page) =>
  page
    .locator('[data-action="open-move-picker"]')
    .evaluateAll((els) => els.map((el) => el.dataset.itemId));
const checkedValue = (page) =>
  page.evaluate(() => document.querySelector('input[name="favorites-sort"]:checked')?.value || '');

for (const lang of ['en', 'ar']) {
  test(`the sort is one checked choice in the tree (${lang})`, async ({ page }) => {
    await seed(page, lang, { sort: 'alpha' });
    await expect(page.locator('.segmented[role="radiogroup"]')).toBeVisible({ timeout: 20000 });

    const nodes = await axRadios(page);
    const group = nodes[0];
    expect(group.role, 'the group is a radiogroup').toBe('radiogroup');
    expect(group.name, 'named by the existing Sort by string').toBe(SORT_BY[lang]);
    const radios = nodes.slice(1);
    expect(radios.map((r) => r.role)).toEqual(['radio', 'radio', 'radio']);
    expect(radios.map((r) => r.name)).toEqual(LABELS[lang]);
    const checked = radios.filter((r) => r.checked === 'true');
    expect(checked.length, `exactly one checked: ${JSON.stringify(radios)}`).toBe(1);
    expect(checked[0].name).toBe(LABELS[lang][1]); // A–Z from ?sort=alpha
    expect(radios.filter((r) => r.checked === 'false').length).toBe(2);

    // The resolved sort, not the last-clicked one, decides the checked option.
    for (const [sort, labelIndex] of [
      ['recent', 0],
      ['read', 2],
    ]) {
      await seed(page, lang, { sort });
      await expect(page.locator('.segmented[role="radiogroup"]')).toBeVisible({ timeout: 20000 });
      const again = (await axRadios(page)).slice(1);
      const on = again.filter((r) => r.checked === 'true');
      expect(on.length).toBe(1);
      expect(on[0].name).toBe(LABELS[lang][labelIndex]);
    }
  });

  test(`keyboard: one tab stop, arrows select, Space and Enter select (${lang})`, async ({
    page,
  }) => {
    await countNavigations(page);
    await seed(page, lang, { sort: 'alpha' });
    await expect(page.locator('.segmented[role="radiogroup"]')).toBeVisible({ timeout: 20000 });

    // One Tab stop in the group: the checked radio, then out of the group.
    await page.locator('#favorites-search-input').focus();
    await page.keyboard.press('Tab');
    expect(await focusedId(page), 'Tab lands on the checked sort').toBe('favorites-sort-alpha');
    await page.keyboard.press('Tab');
    expect(await focusedId(page), 'the next Tab leaves the group').not.toContain('favorites-sort');

    // Arrow direction follows the reading direction: EN next, AR previous.
    const forward = lang === 'en' ? 'read' : 'recent';
    const backward = lang === 'en' ? 'recent' : 'read';
    await page.locator('#favorites-sort-alpha').focus();
    const before = await navNow(page);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#favorites-sort-' + forward)).toBeChecked();
    expect(await focusedId(page), 'focus follows the arrow').toBe(`favorites-sort-${forward}`);
    const afterOne = await navNow(page);
    expect(afterOne.push - before.push, 'no history entry was pushed').toBe(0);
    expect(
      afterOne.replace - before.replace + (afterOne.hash - before.hash),
      `exactly one navigation: ${JSON.stringify({ before, afterOne })}`
    ).toBe(1);
    await expect(page).toHaveURL(
      new RegExp(forward === 'recent' ? `sort=recent|/favorites$` : `sort=${forward}`)
    );

    // And back the other way.
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#favorites-sort-alpha')).toBeChecked();
    expect(await focusedId(page)).toBe('favorites-sort-alpha');

    // Space on a focused unchecked radio selects it, once.
    const beforeSpace = await navNow(page);
    await page.locator('#favorites-sort-' + forward).focus();
    await page.keyboard.press(' ');
    await expect(page.locator('#favorites-sort-' + forward)).toBeChecked();
    const afterSpace = await navNow(page);
    expect(
      afterSpace.replace - beforeSpace.replace + (afterSpace.hash - beforeSpace.hash),
      'Space navigates exactly once'
    ).toBe(1);

    // Enter does the same thing the tab buttons used to do, and nothing more.
    const beforeEnter = await navNow(page);
    await page.locator('#favorites-sort-' + backward).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#favorites-sort-' + backward)).toBeChecked();
    const afterEnter = await navNow(page);
    expect(
      afterEnter.replace - beforeEnter.replace + (afterEnter.hash - beforeEnter.hash),
      'Enter navigates exactly once'
    ).toBe(1);
    expect(afterEnter.push, 'Enter adds no history entry').toBe(beforeEnter.push);
  });

  test(`focus survives a re-render that also changes the list contents (${lang})`, async ({
    page,
  }) => {
    await seed(page, lang, { sort: 'alpha' });
    await expect(page.locator('.segmented[role="radiogroup"]')).toBeVisible({ timeout: 20000 });
    const alphaRows = await rowOrder(page);

    // "Most Read" is a different order in this fixture: the last A–Z entry has reads.
    await page.locator('#favorites-sort-alpha').focus();
    // One arrow moves from A–Z to Most Read: Right in LTR, Left in RTL.
    await page.keyboard.press(lang === 'en' ? 'ArrowRight' : 'ArrowLeft');
    await expect(page.locator('#favorites-sort-read')).toBeChecked();
    expect(await focusedId(page), 'focus stays on the checked radio').toBe('favorites-sort-read');

    const readRows = await rowOrder(page);
    expect(readRows, 'the re-render changed the list contents').not.toEqual(alphaRows);

    // The visible segment and the checked state agree after the re-render.
    const activeLabels = await page
      .locator('.segmented__btn--active')
      .evaluateAll((els) => els.map((el) => el.textContent.trim()));
    expect(activeLabels).toEqual([LABELS[lang][2]]);
    expect(await checkedValue(page)).toBe('read');
  });

  test(`C73 Clear search keeps the checked sort and adds no Back step (${lang})`, async ({
    page,
  }) => {
    await seed(page, lang, { sort: 'alpha', q: 'zzzznothing' });
    const clear = page.locator('[data-action="favorites-search-clear"]');
    await expect(clear).toBeVisible({ timeout: 20000 });
    const historyBefore = await page.evaluate(() => history.length);
    await clear.click();
    await expect(page.locator('#favorites-sort-alpha')).toBeChecked();
    await expect(page).toHaveURL(/sort=alpha/);
    expect(await page.evaluate(() => history.length), 'no Back step was added').toBe(historyBefore);
  });
}

test('the journal tablist is still a tablist with working arrows', async ({ page }) => {
  await page.addInitScript(
    ({ key }) => {
      localStorage.setItem(
        key,
        JSON.stringify({ settings: { language: 'en', themeMode: 'light', reduceMotion: true } })
      );
    },
    { key: KEY }
  );
  await page.goto('./#/journal');
  const tabs = page.locator('.segmented[role="tablist"] [role="tab"]');
  await expect(tabs.first()).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.segmented[role="tablist"]')).toHaveCount(1);
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  const selected = await page
    .locator('.segmented[role="tablist"] [role="tab"][aria-selected="true"]')
    .evaluateAll((els) => els.map((el) => el.textContent.trim()));
  expect(selected.length).toBe(1);
});
