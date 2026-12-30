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

| #   | cell         | must show                                              | where                    | selector                   | min px | min ink | pages       | expected                 |
| --- | ------------ | ------------------------------------------------------ | ------------------------ | -------------------------- | ------ | ------- | ----------- | ------------------------ |
| 1   | surah name   | the page's first surah, its Arabic name                | right of the band        | `.mushaf-sura-name`        | 14     | 0.8     | 540, 1, 106 | `surah.nameAr`           |
| 2   | surah number | that surah's number, Arabic-Indic digits               | right, after the count   | `.mushaf-sura-number`      | 14     | 0.8     | 540, 1, 106 | `surah.number`           |
| 3   | ayah count   | «آياتها» and that surah's number of ayat, Arabic-Indic | right, before the number | `.mushaf-sura-count`       | 14     | 0.8     | 540, 1, 106 | `آياتها surah.ayahCount` |
| 4   | juz          | «الجزء» and the juz number, Arabic-Indic digits        | left of the band         | `.mushaf-page__strip-juz`  | 14     | 0.8     | 540, 1, 106 | `الجزء juz`              |
| 5   | page number  | the page number, Arabic-Indic digits                   | centre of the band       | `.mushaf-page__strip-page` | 14     | 0.8     | 540, 1, 106 | `page`                   |

## What the columns mean

- **expected** is the rule the cell's text must equal. The three chapter rows are resolved
  against `data/quran-meta.json`, the corpus's own surah table - `surah.nameAr`,
  `surah.number`, `surah.ayahCount` for the surah the page document names - **not** against
  the page document the page was drawn from. A check that resolves a row against the same
  file it drew from verifies the wiring, not the value: with `chapters[0].verseCount` set
  to 30 in `data/mushaf/540.json`, the first version of this check passed fifteen of
  fifteen rows, including one comparing «آياتها ٣٠» to «آياتها ٣٠». The page document is
  therefore cross-checked against the corpus once per page, before any row is compared, and
  a page document that disagrees with it fails the run. `page` is the page number; `juz` is
  the page document's juz. Any token standing for a number is compared in Arabic-Indic
  digits, because that is what the band shows. A literal word in front of a token
  (`آياتها`, `الجزء`) is part of the expected text: the word is the point, a bare number
  names nothing.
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
the text the corpus says it should show, and that output is what goes in the release
report. A screenshot is not the check.

## The print, measured

The rule this band is built on is "the print's header is about half the body". That
number had no picture behind it, so on 30 December it was measured off a page of the
print itself. The image is **not in this repo and will not be**: whether a scan of the
Madinah print may be redistributed is Ahmed's call and nobody has asked him, and this
repository is public. Main's instruction on 30 December: measure it privately, record the
measurement with its source, and say why the image is absent.

What was measured, and how: a page image of the print at 944x1397, converted to grey,
ink taken as pixels below 140, and for each region the height of the ink box (topmost to
bottommost ink row). Body lines were found as contiguous ink bands inside the frame; the
line's "core" is the rows carrying at least a quarter of that line's peak ink, which
strips the marks and leaves the letters.

| what                                     | px  |
| ---------------------------------------- | --- |
| header, surah name «سورة الواقعة»        | 29  |
| header, juz name «الجزء السابع والعشرون» | 31  |
| body line, full ink (median of 19)       | 55  |
| body line, core only (median)            | 39  |
| body line pitch (median)                 | 64  |

So the header is **0.53-0.56 of a body line's full ink** and **0.45-0.48 of the line
pitch** - "about half", confirmed - but **0.74-0.79 of the body's bare letter height**.
The claim is true against the body _with its marks_ and against the _leading_; it is not
true against the letter height alone. Quote it with the comparison named.

Where the image came from: the Internet Archive item `mushaf_madinah_tercetak`, "المصاحف
المطبوعة - مجمع الملك فهد لطباعة المصحف الشريف", leaf n540, the page whose foot carries
٥٣٦, whose band reads «سورة الواقعة» on the left and «الجزء السابع والعشرون» on the
right. **The edition is not established**: that item holds twelve printed Madinah
mushafs dated 1405H to 1439H and the leaf does not say which one it belongs to, so this
is "a page of the Madinah print", not "the 1420 edition". Recording the unknown is the
point; a guessed edition would be worse than none.

Two more things this page shows, so nobody later "corrects" the band toward the print:
the print's page band carries **two** things - the surah's name and the juz's name, in
words, no digits - while the page number sits at the **foot**, centred, and the juz
number sits in a small cartouche in the **left margin**. The ayah count and the surah
number are not in the band at all; they belong to the ornamented band a surah opens with.
This app's band composes Ahmed's four items into one line, which is his instruction and
not the print's arrangement.

If the band's proportions ever need a picture in the repo to defend them, the answer is a
diagram drawn from these measurements - ours, publishable - not a scan.
