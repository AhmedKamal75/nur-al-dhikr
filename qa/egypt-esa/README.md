# The Egyptian row, against the Authority's own table

The app's Egyptian method is the one method with a national authority behind it, and it is the default for the app's default country. This directory is the evidence for the sentence the app shows a reader about it, so the sentence is a record a reader can check rather than a claim they have to trust.

## The record

|                    |                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| Witness cities     | Cairo, Alexandria, Aswan, Matruh (both ends of the country, 24°N to 31.4°N)                                     |
| Published rows     | 488 city-days: four months of the Authority's monthly table (April, June, October, December 2027) × four cities |
| Archived rows      | 16 city-days: four days of the Authority's daily page from 2025 and 2026 × four cities                          |
| Compared           | 504 city-days, 3,024 times (six per day)                                                                        |
| Worst disagreement | 2 minutes, twice: Isha at Alexandria on 2027-10-12 and at Matruh on 2027-10-02                                  |
| Everything else    | within 1 minute                                                                                                 |
| Daylight saving    | both 2027 transitions are inside the record and the offset flips across them                                    |

`compare.json` is the per-day record: for every city-day, the app's six times, the Authority's six times, the delta in minutes and the offset used. `esa-published.json` and `esa-archive.json` are the Authority's own rows with provenance, including the raw Arabic cells, so a disagreement can be traced back to what the page actually said.

## Regenerating

```bash
python3 qa/egypt-esa/fetch-esa-published.py   # the Authority's monthly table -> esa-published.json
node qa/egypt-esa/compare-esa.mjs             # the app's prayer.js over it    -> compare.json
node qa/egypt-esa/confidence.mjs              # the one sentence, from compare.json
```

`fetch-esa-published.py` needs network and nothing else; the comparison is offline and pure.

## The sentence, and the digits in it

`confidence.mjs` emits the claim in both languages with every number taken from `compare.json`, and it emits the Arabic with Arabic-Indic numerals (٥٠٤، ٣٠٢٤) because that is what the Arabic screen renders. The generator decides the digits rather than leaving it to a render step, so the record and the sentence agree in the test as well as on the screen.

It also emits the three limits the block has to carry, because a reader should not have to open a repository to find the edges of a measurement: the Authority's monthly page serves one year, the comparison is handed each day's offset rather than asking the app for it, and Egypt's calendar is announced after sighting rather than computed.

## What this proves, and what it does not

It proves the prayer arithmetic of `js/domain/prayer.js` matches the Authority across a year's seasons, four latitudes and both offset changes, when the offset is the one the reader's clock actually has. It does not prove the app resolves that offset correctly: the comparison is handed the offset per date rather than asking the app for it, so the offset path is measured elsewhere. It also does not cover Egypt's own calendar, which is announced after sighting and cannot be computed (see the calendar/method card).

The 2027-only limit is the Authority's, not ours: its monthly page has no year control and serves one year, so the 2025-2026 evidence comes from archived copies of its daily page. Two further archived days parsed to zero rows and are not in the record. The Authority does not publish the coordinates it computes from, so a one-minute spread cannot be attributed with certainty to rounding rather than to a slightly different reference point.

## When this goes red

`tests/egypt-esa-evidence.test.js` fails if `js/domain/prayer.js` stops reproducing `compare.json`, if any prayer moves beyond two minutes, if the two worst rows change, if a transition day loses its offset flip, or if the confidence line's numbers stop matching the record.

If the Egyptian method changes on purpose, re-run the comparison, read the diff, and commit the new `compare.json` in the same change that moves it. A method change and its evidence are one commit; a method change without it leaves the sentence true about the wrong year.
