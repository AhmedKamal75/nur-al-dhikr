#!/usr/bin/env python3
"""
The Egypt provenance sentence, GENERATED FROM THE RECORD rather than typed.

`qa/egypt-esa/compare.json` is the comparison itself: one row per city-day, each with
the app's six times, the Authority's six times and the difference. The two sentences
that describe it on the home screen used to be prose in an asset, and prose drifts
from its evidence the first time the evidence is re-fetched. This script derives every
number and every date in them from the record, and it REFUSES rather than guesses if
the record changes shape - a sentence with the wrong count in it is worse than no
sentence.

Usage:  python3 scripts/build-egypt-provenance.py [--write]
        without --write it prints the strings; with it, it updates the asset.
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
COMPARE = ROOT / "qa" / "egypt-esa" / "compare.json"
ASSET = ROOT / "android" / "app" / "src" / "main" / "assets" / "prayer-countries.json"

# The order the sentence names the cities in, and their names in each language.
CITIES = [
    ("cairo", "Cairo", "القاهرة"),
    ("alex", "Alexandria", "الإسكندرية"),
    ("aswan", "Aswan", "أسوان"),
    ("matruh", "Matruh", "مطروح"),
]

ARABIC_DIGITS = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def arabic_digits(text: str) -> str:
    return text.translate(ARABIC_DIGITS)


def arabic_list(items):
    """Arabic conjunction with no commas: القاهرة والإسكندرية وأسوان ومطروح - the form
    the approved Arabic uses for a list of four place names in one sentence."""
    return " و".join(items)


def facts():
    rows = json.loads(COMPARE.read_text())
    published = [r for r in rows if r["source"] == "published"]
    archived = [r for r in rows if r["source"] == "archive"]

    months = sorted({r["date"][:7] for r in published})
    years = sorted({m[:4] for m in months})
    days = sorted({r["date"] for r in archived})
    cities = sorted({r["city"] for r in rows})
    worst = max(r["worst"] for r in rows)
    comparisons = sum(len(r["delta"]) for r in rows)

    # THE SHAPE THE SENTENCE DESCRIBES. If the record stops matching it, the sentence
    # needs a person, not a template.
    assert len(cities) == len(CITIES), f"cities in the record: {cities}"
    assert sorted(c for c, _, _ in CITIES) == cities, f"cities changed: {cities}"
    assert len(months) == 4, f"months in the record: {months}"
    assert len(years) == 1 and years[0] == "2027", f"years in the record: {years}"
    assert len(days) == 4, f"archived days in the record: {days}"
    assert worst <= 2, f"worst disagreement is now {worst} minutes, not two"
    assert comparisons == 6 * len(rows), f"{comparisons} comparisons over {len(rows)} city-days"
    # Both DST transitions fall inside the sampled months: April and October.
    assert {"04", "10"} <= {m[5:7] for m in months}, f"months no longer span both transitions: {months}"
    return {
        "months": len(months),
        "year": years[0],
        "days": days,
        "cities_en": [en for _, en, _ in CITIES],
        "cities_ar": [ar for _, _, ar in CITIES],
        "worst": worst,
        "city_days": len(rows),
        "comparisons": comparisons,
    }


def sentences(f):
    en_evidence = (
        "Compared against the Authority's own table for four months across "
        + ", ".join(f["cities_en"][:-1]) + " and " + f["cities_en"][-1]
        + ", including both DST transitions: maximum disagreement "
        + {2: "two"}.get(f["worst"], str(f["worst"])) + " minutes."
    )
    en_limit = (
        f"The Authority's monthly page serves {f['year']} only, so the evidence is four "
        f"months of {f['year']} plus four archived days from its daily page ("
        + ", ".join(f["days"])
        + "), not every day of last month."
    )
    ar_evidence = (
        "قُورنت بجدول الهيئة نفسه لأربعة أشهر في "
        + arabic_list(f["cities_ar"])
        + "، بما في ذلك انتقالا التوقيت الصيفي؛ وأقصى فرق بلغ "
        + {2: "دقيقتين"}.get(f["worst"], f"{arabic_digits(str(f['worst']))} دقيقة")
        + "."
    )
    ar_limit = (
        "صفحة الهيئة الشهرية لا تغطي إلا سنة "
        + arabic_digits(f["year"])
        + "، فالأدلة أربعة أشهر منها ومعها أربعة أيام محفوظة من صفحتها اليومية ("
        + "، ".join(arabic_digits(d) for d in f["days"])
        + ")، لا كل أيام الشهر الماضي."
    )
    return {
        "evidence": en_evidence,
        "evidence_ar": ar_evidence,
        "evidence_limit": en_limit,
        "evidence_limit_ar": ar_limit,
    }


def main():
    s = sentences(facts())
    if "--write" not in sys.argv:
        print(json.dumps(s, ensure_ascii=False, indent=2))
        return
    asset = json.loads(ASSET.read_text())
    row = next(r for r in asset["rows"] if r.get("iso2") == "EG")
    row.update(s)
    # No trailing newline: the asset has none, and adding one turns a two-key edit
    # into a diff of the whole file.
    ASSET.write_text(json.dumps(asset, ensure_ascii=False, indent=1))
    print("updated the Egypt row in", ASSET.relative_to(ROOT))


if __name__ == "__main__":
    main()
