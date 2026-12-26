# data/qpc — the print's page-and-line division

`qpc-v2-15-lines.db` is the **KFGQPC V2 (1421H print)** mushaf layout: 604 pages,
fifteen lines per page, each line a range of word ids, each line typed as
`ayah`, `surah_name` or `basmallah`.

**Licence: CC BY 4.0.** It is published by the [Quranic Universal Library](https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print)
(Tarteel) under CC BY 4.0, and this copy was taken from a mirror of that
publication ([blueheron786/quranic-universal-library-mushaf-layouts](https://github.com/blueheron786/quranic-universal-library-mushaf-layouts)).
The licence attaches to the work, not to the door it came through, so the
attribution below is what CC BY 4.0 asks for and it lives in `CREDITS.md`:

- Quranic Universal Library (QUL), Tarteel — publisher of the layout
- King Fahd Glorious Qur'an Printing Complex — the printed edition the layout describes

The layout is word **ids**, not glyphs, so the proprietary QPC font is not part
of what is taken here and is not shipped.

`scripts/build-mushaf-division.mjs` reads this file and writes
`data/mushaf/division.json` and `data/mushaf/pagination.json`. It needs no
network and no account, and `--check` reports without writing.
