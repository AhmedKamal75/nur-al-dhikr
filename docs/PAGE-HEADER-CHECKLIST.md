# The page header: his list, as a check

Ahmed named this list himself, twice, on 30 December:

> «الكلام اللي بيبقى فوق في الصفحه بتاعه القران زي الجزء او عدد الايات ورقم رقم الصوره واسم الصوره»

and then again, annoyed, after a branch shipped with two of the five missing:

> «راجع الليستة. متنساهاش، بكل حاجة. انت بتعمل وبتعمل وبتقرا وتيجي تراجع الليستة بعد ما تخلص.»

So the list is not a memory. It is this table, and `tests/e2e/page-header-checklist.spec.js`
reads it and checks every row on the rendered page. A row passes only if the cell is
**present, non-empty, at least the minimum size, and at least the minimum ink**. A cell
that is there but unreadable counts as missing - that is the fault that started this.

| #   | cell         | must show                                                   | where                    | selector                   | min px | min ink | pages  |
| --- | ------------ | ----------------------------------------------------------- | ------------------------ | -------------------------- | ------ | ------- | ------ |
| 1   | surah name   | the surah's Arabic name                                     | right of the band        | `.mushaf-sura-name`        | 14     | 0.8     | 540, 1 |
| 2   | surah number | the surah's number, Arabic-Indic digits                     | right, after the name    | `.mushaf-sura-number`      | 14     | 0.8     | 540, 1 |
| 3   | ayah count   | the surah's number of ayat, Arabic-Indic digits in brackets | right, before the number | `.mushaf-sura-count`       | 14     | 0.8     | 540, 1 |
| 4   | juz          | «الجزء» and the juz number, Arabic-Indic digits             | left of the band         | `.mushaf-page__strip-juz`  | 14     | 0.8     | 540, 1 |
| 5   | page number  | the page number, Arabic-Indic digits                        | centre of the band       | `.mushaf-page__strip-page` | 14     | 0.8     | 540, 1 |

## What the columns mean

- **min px** is the computed `font-size` the cell must reach. The 12px accessibility
  floor is the floor for a label a reader glances at; this band is the only thing naming
  the page, so it is held higher.
- **min ink** is the alpha of the computed colour. The band is drawn in the paper's own
  ink at full strength; a share of the app's text colour at 60% is what made it
  invisible on a phone in daylight.
- **pages** are the pages the check runs on: a mid-surah page (540) and a surah's first
  page (1), because a first page has its own banner and is where a cell is most likely to
  be dropped by a condition.

## How to run it

    npx playwright test tests/e2e/page-header-checklist.spec.js --project=chromium --workers=1

The output is one line per row, per page, with pass or fail, and that output is what goes
in the release report. A screenshot is not the check.
