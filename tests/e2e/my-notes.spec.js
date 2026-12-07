/**
 * my-notes.spec.js — the page that holds the reader's own writing (B124)
 *
 * Until v5.17.238 nothing under tests/e2e/ touched this page. `renderMyNotes`
 * was covered by unit tests that hand it an already-assembled state, so every
 * question about the page as a reader reaches it — does a cold deep link read
 * the right slices, does a fresh profile say the honest thing, does a missing
 * index degrade instead of dropping a row, does the pencil open the note it
 * belongs to — had no answer in a browser. That gap is why a screenshot became
 * load-bearing twice on 2026-12-07.
 *
 * Written to stay out of the geometry class by construction:
 *   - no waitForTimeout before an assertion; wait on `html[data-booted="true"]`
 *     for "the app is wired" and on the row itself for "the data landed"
 *   - no height, position or pixel assertions; the C43 review measured row
 *     heights of 144 and 120 and a spec pinning those would be a class member
 *     on arrival
 *   - assertions are positive: a row count or the count line, never "the empty
 *     state is hidden", which would pass on a page that never rendered
 */

import { test, expect } from '@playwright/test';

const AYAH_NOTE = 'The throne verse, and what I keep returning to in it.';
const HADITH_NOTE = 'A hadith note that should sit after the ayah rows.';

// The empty-state hint, verbatim from `notes.emptyHint` (js/core/i18n/en.js):
// asserted in full, because a partial match would pass on truncated copy.
const HINT =
  'Open an ayah in the Qur’an reader, open its ayah study panel, and add your first note from there.';

const STATE_KEY = 'nurAlDhikr:v2:state';

/**
 * Merge notes into the harness's own seed rather than replacing it: the suite
 * ships tests/e2e/.state/no-background-prefetch.json as storageState, and
 * overwriting the whole key would quietly discard the settings that keep the
 * run quiet.
 */
async function seedNotes(page, notes) {
  await page.addInitScript(
    ({ key, value }) => {
      const raw = localStorage.getItem(key);
      const base = raw ? JSON.parse(raw) : {};
      localStorage.setItem(key, JSON.stringify({ ...base, ...value }));
    },
    { key: STATE_KEY, value: notes }
  );
}

/** Wait for the app to be wired, then for the page to have rendered. */
async function openMyNotes(page) {
  await page.goto('/#/my-notes');
  // 20s, not the 5s default: the first test in a run also warms the data
  // caches, and a 5s budget made the flag look absent rather than slow.
  await expect(page.locator('.view--my-notes')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
}

test.describe('my notes, as a reader reaches it', () => {
  test('a cold deep link lists both kinds, ayah rows first', async ({ page }) => {
    await seedNotes(page, {
      ayahNotes: { '2:255': AYAH_NOTE },
      hadithNotes: { 'bukhari:1': HADITH_NOTE },
    });
    await openMyNotes(page);

    // Positive proof that hydration landed: the count line, not the absence of
    // the empty state.
    await expect(page.locator('.view--my-notes .view__meta')).toHaveText('2 notes');

    const rows = page.locator('.my-notes__row');
    await expect(rows).toHaveCount(2);

    // Ayah rows carry no kind attribute; hadith rows do. The order is the
    // contract C43 set: a page he already uses does not reshuffle.
    await expect(rows.nth(0)).toHaveAttribute('data-note-key', '2:255');
    // An ayah row carries no `data-note-kind` at all; the absence is the
    // contract, so the assertion reads as the null it is rather than as a
    // regex that never matches.
    expect(await rows.nth(0).getAttribute('data-note-kind')).toBeNull();
    await expect(rows.nth(0).locator('.my-notes__text')).toHaveText(AYAH_NOTE);

    await expect(rows.nth(1)).toHaveAttribute('data-note-kind', 'hadith');
    await expect(rows.nth(1)).toHaveAttribute('data-note-key', 'bukhari:1');
    await expect(rows.nth(1).locator('.my-notes__text')).toHaveText(HADITH_NOTE);
    await expect(rows.nth(1).locator('.my-notes__key')).toHaveText('#1');
  });

  test('a fresh profile says so in its own words', async ({ page }) => {
    await seedNotes(page, { ayahNotes: {}, hadithNotes: {} });
    await openMyNotes(page);

    // The copy is a user-facing claim about his own writing, so it is asserted
    // positively rather than inferred from a missing list.
    await expect(page.locator('.view--my-notes .view__title')).toHaveText('My notes');
    await expect(page.getByText('No notes yet')).toBeVisible();
    // The hint is the other half of the same claim: the title says the page is
    // empty, the hint says how to put something in it. Asserting only the title
    // passes on a page that tells him he has nothing and nothing else.
    await expect(page.locator('.view--my-notes .empty-state__hint')).toHaveText(HINT);
    await expect(page.locator('.my-notes__row')).toHaveCount(0);
    await expect(page.locator('.view--my-notes .view__meta')).toHaveCount(0);
  });

  test('a note whose hadith index never loads keeps its row and shows the bare id', async ({
    page,
  }) => {
    // warmHadithDaily() fetches the index at boot, so merely seeding a note
    // whose book is cold would still resolve a name and the test would silently
    // become "index loaded" and prove nothing. The request is defeated, and the
    // bare id in the row is the proof that the abort actually fired.
    await page.route('**/data/hadith/index.json*', (route) => route.abort());
    await seedNotes(page, { ayahNotes: {}, hadithNotes: { 'bukhari:1': HADITH_NOTE } });
    await openMyNotes(page);

    const row = page.locator('.my-notes__row');
    await expect(row).toHaveCount(1);
    // One note renders through `notes.countOne`, a different string from the
    // plural `{n} notes`. Nothing pinned that branch: the mutation that dropped
    // a row out of a two-note state left this line reading "1 note" by
    // accident, which is the branch working and nobody watching it.
    await expect(page.locator('.view--my-notes .view__meta')).toHaveText('1 note');
    await expect(row.locator('.my-notes__surah')).toHaveText('bukhari');
    await expect(row.locator('.my-notes__text')).toHaveText(HADITH_NOTE);
  });

  test('the pencil opens the note it belongs to, for both kinds', async ({ page }) => {
    await seedNotes(page, {
      ayahNotes: { '2:255': AYAH_NOTE },
      hadithNotes: { 'bukhari:1': HADITH_NOTE },
    });
    await openMyNotes(page);
    await expect(page.locator('.my-notes__row')).toHaveCount(2);

    await page.locator('button[data-action="ayah-note-open"]').click();
    const ayahForm = page.locator('form[data-form="ayah-note"]');
    await expect(ayahForm).toHaveAttribute('data-key', '2:255');
    await expect(ayahForm.locator('textarea[name="note"]')).toHaveValue(AYAH_NOTE);
    await page.locator('form[data-form="ayah-note"] button[data-action="modal-close"]').click();
    await expect(ayahForm).toHaveCount(0);

    await page.locator('button[data-action="hadith-note-open"]').click();
    const hadithForm = page.locator('form[data-form="hadith-note"]');
    await expect(hadithForm).toHaveAttribute('data-key', 'bukhari:1');
    await expect(hadithForm.locator('textarea[name="note"]')).toHaveValue(HADITH_NOTE);
  });

  test('a ref opens the target it names', async ({ page }) => {
    await seedNotes(page, {
      ayahNotes: { '2:255': AYAH_NOTE },
      hadithNotes: { 'bukhari:1': HADITH_NOTE },
    });
    await openMyNotes(page);
    await expect(page.locator('.my-notes__row')).toHaveCount(2);

    // The href is not the claim. A link can be right and the target can fail to
    // render, which is exactly the second risk this page carries: the landing
    // depends on the reading view's own readiness. So each ref is followed and
    // the destination is asserted where it lands, by its own marker and its own
    // reference number - never by the verse or hadith body, which this file
    // must not carry.
    await page.locator('.my-notes__row').nth(0).locator('a.my-notes__open').click();
    await expect(page).toHaveURL(/#\/quran\/2\?ay=255/);
    const ayah = page.locator('.view--quran #ayah-255');
    await expect(ayah).toBeVisible({ timeout: 20000 });
    await expect(ayah.locator('.ayah-card__badge')).toHaveText('255');

    await page.goBack();
    await expect(page.locator('.view--my-notes')).toBeVisible();

    await page.locator('.my-notes__row').nth(1).locator('a.my-notes__open').click();
    await expect(page).toHaveURL(/#\/hadith\/bukhari\?n=1/);
    const hadith = page.locator('#hadith-1');
    await expect(hadith).toBeVisible({ timeout: 20000 });
    await expect(hadith.locator('.hadith-card__number')).toHaveText('#1');
  });
});
