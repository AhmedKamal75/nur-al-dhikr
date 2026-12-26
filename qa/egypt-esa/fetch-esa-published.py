#!/usr/bin/env python3
"""qa/egypt-esa/fetch-esa-published.py - regenerate esa-published.json.

Pulls the Egyptian General Authority of Survey's own monthly prayer table
(monthlymwaket.aspx) for the four witness cities, and writes the rows the
comparison runs on, with provenance.

    python3 qa/egypt-esa/fetch-esa-published.py            # -> esa-published.json
    python3 qa/egypt-esa/fetch-esa-published.py --months 4,6,10,12

The page has no year control and serves one year (2027 at the time of
writing); the year it actually served is recorded in provenance.year_served
and a run that comes back in a different year is a fact worth seeing in the
diff, not a silent replacement.

Stdlib only. The comparison itself is compare-esa.mjs.
"""

import argparse
import datetime
import json
import re
import time
import urllib.parse
import urllib.request

BASE = "https://www.esa.gov.eg/monthlymwaket.aspx"
UA = {"User-Agent": "Mozilla/5.0 (compatible; nur-al-dhikr-qa)"}
CITIES = {"cairo": "القاهرة", "alex": "الأسكندرية", "aswan": "أســوان", "matruh": "مطـروح"}
DEFAULT_MONTHS = [4, 6, 10, 12]


def norm(s):
    return re.sub(r"[\u0640\s]", "", s)


def fetch_page():
    req = urllib.request.Request(BASE, headers=UA)
    return urllib.request.urlopen(req, timeout=40).read().decode("utf8", "replace")


def hidden(html):
    out = {}
    for name in ["__VIEWSTATE", "__VIEWSTATEGENERATOR", "__EVENTVALIDATION"]:
        m = re.search(r'name="%s"[^>]*value="([^"]*)"' % name, html)
        out[name] = m.group(1) if m else ""
    return out


def post(html, city_value, month):
    data = hidden(html)
    data["ctl00$placeholder1$DropDownList1"] = city_value
    data["ctl00$placeholder1$DropDownList2"] = str(month)
    body = urllib.parse.urlencode(data).encode()
    req = urllib.request.Request(
        BASE, data=body, headers={**UA, "Content-Type": "application/x-www-form-urlencoded"}
    )
    return urllib.request.urlopen(req, timeout=60).read().decode("utf8", "replace")


def parse_rows(html, city_ar):
    """Rows are: <city> <yyyy-mm-dd> <hijri> fajr sunrise dhuhr asr maghrib isha."""
    text = re.sub(r"<[^>]+>", "|", html)
    text = re.sub(r"[ \t]+", " ", text)
    cells = [c.strip() for c in text.split("|")]
    cells = [c for c in cells if c]
    target = norm(city_ar)
    out = []
    i = 0
    while i < len(cells):
        if norm(cells[i]) == target and i + 7 < len(cells) and re.match(r"\d{4}-\d{2}-\d{2}", cells[i + 1]):
            out.append({"date": cells[i + 1], "raw_times": cells[i + 3 : i + 9]})
            i += 9
        else:
            i += 1
    return out


def to_min(t):
    """'5:1 ص' -> minutes from midnight; '2:35 م' -> 14*60+35."""
    if not t:
        return None
    t = t.replace("\u200f", "").replace("\u200e", "").strip()
    pm = "م" in t
    am = "ص" in t
    t = t.replace("م", "").replace("ص", "").strip()
    m = re.match(r"(\d{1,2}):(\d{1,2})", t)
    if not m:
        return None
    hh, mm = int(m.group(1)), int(m.group(2))
    if pm and hh != 12:
        hh += 12
    if am and hh == 12:
        hh = 0
    return hh * 60 + mm


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="qa/egypt-esa/esa-published.json")
    ap.add_argument("--months", default=",".join(str(m) for m in DEFAULT_MONTHS))
    args = ap.parse_args()
    months = [int(m) for m in args.months.split(",") if m.strip()]

    html = fetch_page()
    sels = re.findall(r'<select[^>]*name="([^"]+)"[^>]*>(.*?)</select>', html, re.S)
    if not sels:
        raise SystemExit("no city dropdown on the page - the endpoint changed shape")
    opts = re.findall(r'<option[^>]*value="([^"]*)"[^>]*>([^<]*)</option>', sels[0][1])
    by_name = {norm(t): v for v, t in opts}

    rows = []
    for key, ar in CITIES.items():
        value = by_name.get(norm(ar))
        if value is None:
            raise SystemExit("city option missing from the dropdown: %s" % ar)
        for month in months:
            parsed = parse_rows(post(html, value, month), value)
            for p in parsed:
                rows.append(
                    {
                        "city": key,
                        "date": p["date"],
                        "fajr": to_min(p["raw_times"][0]),
                        "sunrise": to_min(p["raw_times"][1]),
                        "dhuhr": to_min(p["raw_times"][2]),
                        "asr": to_min(p["raw_times"][3]),
                        "maghrib": to_min(p["raw_times"][4]),
                        "isha": to_min(p["raw_times"][5]),
                        "raw": p["raw_times"],
                    }
                )
            print(key, month, "rows:", len(parsed), parsed[0]["date"] if parsed else "-")
            time.sleep(0.5)

    years = sorted({r["date"][:4] for r in rows})
    doc = {
        "provenance": {
            "source": BASE,
            "source_kind": "the Authority's own monthly table (ASP.NET postback: city + month)",
            "fetched_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
            "months_requested": months,
            "cities": sorted(CITIES),
            "year_served": years,
            "note": "the page has no year control; year_served is what it actually returned",
        },
        "rows": rows,
    }
    with open(args.out, "w", encoding="utf8") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print("rows:", len(rows), "years:", years, "->", args.out)


if __name__ == "__main__":
    main()
