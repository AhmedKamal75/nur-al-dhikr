/**
 * tests/e2e/audio-moshaf-selected.spec.js — C74, checked where it counts.
 *
 * The full-surah reciter choice used to report the current selection only
 * through the row class `reciter-row--active`, which a screen reader never
 * announces. The choice button now carries the same `active` boolean as
 * `aria-pressed`, the way the verse-voice buttons on this screen already do.
 *
 * The unit test pins the attribute string. What a screen reader actually gets
 * is the accessibility tree's own `pressed` property, so the assertions below
 * read that tree over CDP, in both languages. The cases that decide whether
 * this is right:
 *  1. the selected reciter's choice is pressed and no other choice is;
 *  2. changing the selection moves the pressed state, and the previous choice
 *     reports false rather than keeping a stale true;
 *  3. a filter that hides the selection leaves it pressed in the pinned row,
 *     and clearing the filter puts the same selection back in the results,
 *     still pressed, without the pin - so selection does not depend on the pin;
 *  4. auditioning an unselected reciter leaves the selection pressed and the
 *     auditioned choice unpressed: only the sample control reflects audition.
 */
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const KEY = 'nurAlDhikr:v2:state';
const SELECTED = 'qa-136'; // Abdallah Abdal / عبد الله أبدال
const AUDITIONED = 'qa-2'; // Abdullah Basfar / عبدالله بصفر, matched by "basfar"
const CHOICE = '[data-action="audio-select-moshaf"]';
const SAMPLE = '[data-action="audio-audition-toggle"]';
const byId = (selector, id) => `${selector}[data-id="${id}"]`;
const PIN_LABEL = {
  en: 'Selected reciter (outside shown results)',
  ar: 'القارئ المحدد (خارج النتائج المعروضة)',
};
const STOP_SAMPLE = { en: 'Stop the sample', ar: 'أوقف العيّنة' };

const SILENCE = readFileSync(new URL('./fixtures/silence-120s.mp3', import.meta.url));

async function seed(page, lang, moshafId = SELECTED) {
  await page.addInitScript(
    ({ key, language, id }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          settings: {
            language,
            themeMode: 'light',
            reduceMotion: true,
            audio: { moshafId: id },
          },
        })
      );
    },
    { key: KEY, language: lang, id: moshafId }
  );
}

/** The pressed value the browser's accessibility tree reports for each match. */
async function axPressed(page, selector) {
  const client = await page.context().newCDPSession(page);
  const { root } = await client.send('DOM.getDocument', { depth: 1 });
  const { nodeIds } = await client.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector,
  });
  const out = [];
  for (const nodeId of nodeIds) {
    const { nodes } = await client.send('Accessibility.getPartialAXTree', {
      nodeId,
      fetchRelatives: false,
    });
    const node = nodes[0] || {};
    const pressed = (node.properties || []).find((p) => p.name === 'pressed');
    // The tree reports pressed as the string "true" / "false".
    out.push({
      name: node.name?.value,
      pressed: pressed ? String(pressed.value?.value) : undefined,
    });
  }
  await client.detach();
  return out;
}

const domIds = (page, selector) =>
  page.locator(selector).evaluateAll((els) => els.map((el) => el.dataset.id));

for (const lang of ['en', 'ar']) {
  test(`the selected reciter's choice is pressed, and only that one (${lang})`, async ({
    page,
  }) => {
    await seed(page, lang);
    await page.goto('./#/audio');
    await expect(page.locator(CHOICE).first()).toBeVisible({ timeout: 20000 });
    await expect(page.locator(byId(CHOICE, SELECTED))).toHaveAttribute('aria-pressed', 'true');

    // Every choice states its pressed state, not just the selected one.
    const attrs = await page
      .locator(CHOICE)
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-pressed')));
    expect(attrs.length).toBeGreaterThan(10);
    expect(attrs.filter((a) => a !== 'true' && a !== 'false')).toEqual([]);

    const ids = await domIds(page, CHOICE);
    const rows = await axPressed(page, CHOICE);
    const at = ids.indexOf(SELECTED);
    expect(at, 'the selected reciter is among the rendered choices').toBeGreaterThanOrEqual(0);
    expect(rows[at].pressed, 'the selected choice is pressed in the tree').toBe('true');
    const pressed = rows.filter((r) => r.pressed === 'true');
    expect(
      pressed.length,
      `exactly one pressed choice: ${JSON.stringify(rows.filter((r) => r.pressed === true))}`
    ).toBe(1);
    for (const [i, row] of rows.entries()) {
      expect(row.pressed, `choice ${ids[i]} pressed`).toBe(i === at ? 'true' : 'false');
    }
  });

  test(`changing the selection moves the pressed state, and the old choice reports false (${lang})`, async ({
    page,
  }) => {
    await seed(page, lang);
    await page.goto('./#/audio');
    await expect(page.locator(byId(CHOICE, SELECTED))).toBeVisible({ timeout: 20000 });

    const ids = await domIds(page, CHOICE);
    const next = ids.find((id) => id !== SELECTED);
    await page.locator(byId(CHOICE, next)).click();

    // The new choice is pressed...
    await expect(page.locator(byId(CHOICE, next))).toHaveAttribute('aria-pressed', 'true');
    // ...and the previous one says so plainly, rather than keeping a stale true.
    await expect(page.locator(byId(CHOICE, SELECTED))).toHaveAttribute('aria-pressed', 'false');

    const after = await domIds(page, CHOICE);
    const rows = await axPressed(page, CHOICE);
    expect(rows[after.indexOf(next)].pressed).toBe('true');
    expect(rows[after.indexOf(SELECTED)].pressed).toBe('false');
    expect(rows.filter((r) => r.pressed === 'true').length).toBe(1);
  });

  test(`a filter that hides the selection keeps it pressed, and it returns without the pin (${lang})`, async ({
    page,
  }) => {
    await seed(page, lang);
    await page.goto('./#/audio');
    await expect(page.locator(byId(CHOICE, SELECTED))).toBeVisible({ timeout: 20000 });

    await page.locator('#audio-search-input').fill('basfar');
    // The pinned row is the selection, shown outside the results.
    const pinned = page.locator(`.reciter-row:has(${byId(CHOICE, SELECTED)})`);
    await expect(pinned.locator('.reciter-row__selected-label')).toHaveText(PIN_LABEL[lang], {
      timeout: 10000,
    });
    await expect(page.locator(byId(CHOICE, SELECTED))).toHaveAttribute('aria-pressed', 'true');

    const filteredIds = await domIds(page, CHOICE);
    const filteredRows = await axPressed(page, CHOICE);
    expect(filteredIds[0], 'the pinned selection renders first').toBe(SELECTED);
    expect(filteredRows[0].pressed).toBe('true');
    expect(filteredRows.filter((r) => r.pressed === 'true').length).toBe(1);
    for (const [i, id] of filteredIds.entries()) {
      if (id === SELECTED) continue;
      expect(filteredRows[i].pressed, `matching row ${id} is not pressed`).toBe('false');
    }

    // Clearing the filter puts the same selection back among the results.
    await page.locator('#audio-search-input').fill('');
    await expect(page.locator('#audio-search-input')).toHaveValue('');
    // Polled rather than toHaveCount: the debounced re-render replaces the
    // rows, and a one-shot count can read the frame mid-swap.
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelectorAll('.reciter-row__selected-label').length)
      )
      .toBe(0);
    await expect(page.locator(byId(CHOICE, SELECTED))).toHaveAttribute('aria-pressed', 'true');
    const clearedIds = await domIds(page, CHOICE);
    const clearedRows = await axPressed(page, CHOICE);
    expect(clearedRows[clearedIds.indexOf(SELECTED)].pressed).toBe('true');
    expect(clearedRows.filter((r) => r.pressed === 'true').length).toBe(1);
  });

  test(`auditioning an unselected reciter leaves the selection pressed (${lang})`, async ({
    page,
  }) => {
    await page.route('**/*.mp3', (route) =>
      route.fulfill({ status: 200, contentType: 'audio/mpeg', body: SILENCE })
    );
    await seed(page, lang);
    await page.goto('./#/audio');
    await expect(page.locator(byId(CHOICE, SELECTED))).toBeVisible({ timeout: 20000 });
    await page.locator('#audio-search-input').fill('basfar');
    await expect(page.locator(byId(SAMPLE, AUDITIONED))).toBeVisible({ timeout: 10000 });

    await page.locator(byId(SAMPLE, AUDITIONED)).click();

    // The sample control is what reports the audition...
    await expect(page.locator(byId(SAMPLE, AUDITIONED))).toHaveAttribute('aria-pressed', 'true', {
      timeout: 15000,
    });
    await expect(page.locator(byId(SAMPLE, AUDITIONED))).toHaveAttribute(
      'aria-label',
      STOP_SAMPLE[lang]
    );
    // ...and neither choice moved: the auditioned one is still not selected.
    await expect(page.locator(byId(CHOICE, AUDITIONED))).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator(byId(CHOICE, SELECTED))).toHaveAttribute('aria-pressed', 'true');

    const sampleIds = await domIds(page, SAMPLE);
    const samples = await axPressed(page, SAMPLE);
    expect(samples[sampleIds.indexOf(AUDITIONED)].pressed).toBe('true');
    expect(samples.filter((s) => s.pressed === 'true').length).toBe(1);

    const choiceIds = await domIds(page, CHOICE);
    const choices = await axPressed(page, CHOICE);
    expect(choices[choiceIds.indexOf(SELECTED)].pressed).toBe('true');
    expect(choices[choiceIds.indexOf(AUDITIONED)].pressed).toBe('false');

    // Leave the page silent.
    await page.locator(byId(SAMPLE, AUDITIONED)).click();
    await expect(page.locator(byId(SAMPLE, AUDITIONED))).toHaveAttribute('aria-pressed', 'false');
  });
}
