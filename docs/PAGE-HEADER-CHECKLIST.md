# The page header: his list, as a check

Ahmed named this list himself, twice, on 30 December:

> «الكلام اللي بيبقى فوق في الصفحه بتاعه القران زي الجزء او عدد الايات ورقم رقم الصوره واسم الصوره»

and then again, annoyed, after a branch shipped with two of the five missing:

> «راجع الليستة. متنساهاش، بكل حاجة. انت بتعمل وبتعمل وبتقرا وتيجي تراجع الليستة بعد ما تخلص.»

So the list is not a memory. It is this table, and `tests/e2e/page-header-checklist.spec.js`
reads it and checks every row on the rendered page.

**A row passes only if the cell shows the text the page document says it should.** The
`expected` column is a rule, not a sample: the spec resolves it against
`data/mushaf/<page>.json` and compares the cell's text to the resolved value for equality.
The cell must also be present, visible, at least the minimum size, and at least the
minimum ink. A cell that is there but unreadable counts as missing, and so does a cell
that shows the wrong surah, the wrong count or the wrong page.

The check used to accept any non-empty string at 14px, which passed a wrong surah, a wrong
count and a wrong page alike. It was a legibility check wearing this table's name; Main's
NO on `31474685` is the record.

| #   | cell         | must show                                              | where                    | selector                   | min px | min ink | pages       | expected                        |
| --- | ------------ | ------------------------------------------------------ | ------------------------ | -------------------------- | ------ | ------- | ----------- | ------------------------------- |
| 1   | surah name   | the page's first surah, its Arabic name                | right of the band        | `.mushaf-sura-name`        | 14     | 0.8     | 540, 1, 106 | `chapters[0].titleAr`           |
| 2   | surah number | that surah's number, Arabic-Indic digits               | right, after the count   | `.mushaf-sura-number`      | 14     | 0.8     | 540, 1, 106 | `chapters[0].number`            |
| 3   | ayah count   | «آياتها» and that surah's number of ayat, Arabic-Indic | right, before the number | `.mushaf-sura-count`       | 14     | 0.8     | 540, 1, 106 | `آياتها chapters[0].verseCount` |
| 4   | juz          | «الجزء» and the juz number, Arabic-Indic digits        | left of the band         | `.mushaf-page__strip-juz`  | 14     | 0.8     | 540, 1, 106 | `الجزء juz`                     |
| 5   | page number  | the page number, Arabic-Indic digits                   | centre of the band       | `.mushaf-page__strip-page` | 14     | 0.8     | 540, 1, 106 | `page`                          |

## What the columns mean

- **expected** is the rule the cell's text must equal, resolved from the page document the
  page itself was drawn from. Tokens: `chapters[0].<field>` is that field of the page's
  first chapter; `page` is the page number; `juz` is the page document's juz. Any token
  standing for a number is compared in Arabic-Indic digits, because that is what the band
  shows. A literal word in front of a token (`آياتها`, `الجزء`) is part of the expected
  text: the word is the point, a bare number names nothing.
- **min px** is the computed `font-size` the cell must reach. The 12px accessibility
  floor is the floor for a label a reader glances at; this band is the only thing naming
  the page, so it is held higher.
- **min ink** is the alpha of the computed colour. The band is drawn in the paper's own
  ink at full strength; a share of the app's text colour at 60% is what made it
  invisible on a phone in daylight.
- **pages** are the pages the check runs on: a mid-surah page (540), a surah's first page
  (1), and a page where a second surah begins (106: an-Nisa' ends, al-Ma'idah starts, so
  the band has to name the page's own first surah and not the one starting on it).

## How the check finds the cell

Every selector is scoped to `.mushaf-page[data-page="<N>"]`. The reader keeps more than
one page article in the DOM - the drag-prepared surfaces carry their own - so an unscoped
`.mushaf-sura-name` can read a neighbouring page's cell and pass on the wrong page. The
spec requires exactly one **visible** match inside the named page, and fails on none or on
more than one.

## How to run it

    npx playwright test tests/e2e/page-header-checklist.spec.js --project=chromium --workers=1

The output is one line per row, per page, with pass or fail, the text the cell shows and
the text the document says it should show, and that output is what goes in the release
report. A screenshot is not the check.

## The print

The band's shape is taken from the Madinah print's own header: the juz on the left, the
page number in the centre, the surah's name, count and number on the right, set small
above the body. The rule that the band's text sits at roughly half the body's size came
from looking at that print, and the reference image behind it is **not yet in the repo**.
Until it is, treat the half-body figure as unrecorded: it is a comparison nobody can
re-run. The image belongs beside this file, cited from this section, before the figure is
quoted again.
