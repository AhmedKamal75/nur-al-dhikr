/**
 * tests/e2e/audio-queue-labels.spec.js — C71, checked where it counts.
 *
 * The unit test proves the attribute string. What a screen reader gets is the
 * computed accessible name, and the two are not the same thing: aria-label,
 * aria-labelledby and a stray title all produce different names from the same
 * markup, so a rendered-HTML assertion can pass on a name the browser never
 * exposes. This reads the accessibility tree instead.
 *
 * The case that matters is a queue holding the same range twice: the two
 * removal buttons must be distinguishable there, in both languages.
 */
import { test, expect } from '@playwright/test';

const KEY = 'nurAlDhikr:v2:state';

/** Seed one queue holding the same range twice, in the given language. */
async function seedQueue(page, lang, name) {
  await page.addInitScript(
    ({ key, language, queueName }) => {
      const state = {
        settings: { language, themeMode: 'light', reduceMotion: true },
        playlists: [
          {
            id: 'p1',
            name: queueName,
            items: [
              { surah: 2, from: 1, to: 5 },
              { surah: 2, from: 1, to: 5 },
            ],
          },
        ],
      };
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key: KEY, language: lang, queueName: name }
  );
}

/** Every button name the accessibility tree reports under the queue panel. */
async function queueButtonNames(page) {
  // The browser's own accessibility tree, over CDP. Playwright's
  // page.accessibility helper is gone in 1.63, and a computed accessible name
  // from the tree is the thing a screen reader would announce.
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  const names = [];
  for (const node of nodes) {
    if (node.role?.value !== 'button') continue;
    const name = node.name?.value;
    if (typeof name === 'string' && name.trim()) names.push(name);
  }
  return names;
}

for (const lang of ['en', 'ar']) {
  test(`the two removal buttons are told apart in the accessibility tree (${lang})`, async ({
    page,
  }, testInfo) => {
    const queueName = lang === 'en' ? 'Morning' : 'الصباح';
    await seedQueue(page, lang, queueName);
    await page.goto('./#/audio');
    // The queues panel is a disclosure; open it so its buttons are in the tree.
    const summary = page.locator('details.panel--queue summary');
    await expect(summary).toBeVisible({ timeout: 20000 });
    await summary.click();
    await expect(page.locator('[data-action="playlist-remove-item"]')).toHaveCount(2);

    const names = await queueButtonNames(page);
    const removeNames = names.filter((n) => /Remove range|إزالة النطاق/.test(n));
    const queueNames = names.filter((n) => /Delete queue|حذف قائمة التلاوة/.test(n));

    // The tree exposes exactly two range buttons and one queue button, by name.
    expect(removeNames.length, `range buttons in the tree: ${JSON.stringify(removeNames)}`).toBe(2);
    expect(queueNames.length, `queue buttons in the tree: ${JSON.stringify(queueNames)}`).toBe(1);

    // Distinguishable, and by position: 1 and 2, same reference.
    expect(removeNames[0]).not.toBe(removeNames[1]);
    expect(removeNames[0]).toContain('1');
    expect(removeNames[1]).toContain('2');
    const refOf = (n) => n.replace(/^.*?[:：]\s*/, '').replace(/\s+from|\s+من قائمة.*$/g, '');
    expect(refOf(removeNames[0])).toBe(refOf(removeNames[1]));

    // The queue button names the queue and is a different action.
    expect(queueNames[0]).toContain(queueName);
    expect(queueNames[0]).not.toBe(removeNames[0]);
    expect(queueNames[0]).not.toBe(removeNames[1]);

    console.log(`[c71-a11y] ${lang} tree names: ${JSON.stringify({ removeNames, queueNames })}`);
    await testInfo.attach('c71-a11y-names.json', {
      body: JSON.stringify({ lang, removeNames, queueNames, allButtons: names }, null, 2),
      contentType: 'application/json',
    });
  });
}
