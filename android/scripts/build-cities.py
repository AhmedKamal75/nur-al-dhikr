#!/usr/bin/env python3
"""
Generate the native app's city list from the web app's own directory.

THE LIST IS THE WEB APP'S, NOT A SECOND ONE. `js/domain/locations.js` already
carries CITY_PRESETS - the places a reader can pick when the app has no location -
with city-centre coordinates, Arabic and English names, a region and a zone. A
native list written by hand would be a second truth about coordinates, and a city at
the wrong coordinates gives a wrong Fajr.

The file is generated rather than copied because the source is JavaScript, and
generated rather than fetched because the native app must work offline. A test
(`CitiesAssetTest`) regenerates and compares, so a change to the directory that is
not carried through fails the build instead of leaving the app a city behind.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / "js" / "domain" / "locations.js"
OUT = ROOT / "android" / "app" / "src" / "main" / "assets" / "cities.json"

ENTRY = re.compile(
    r"\{\s*id:\s*'([^']+)'\s*,\s*en:\s*'([^']*)'\s*,\s*ar:\s*'([^']*)'\s*,"
    r"\s*lat:\s*(-?[\d.]+)\s*,\s*lng:\s*(-?[\d.]+)\s*,\s*region:\s*'([^']+)'",
    re.S,
)


ZONE_ENTRY = re.compile(r"(\w+):\s*'([A-Za-z]+/[A-Za-z_/]+)'")


def main() -> None:
    text = SOURCE.read_text(encoding="utf-8")
    start = text.index("CITY_PRESETS")
    block = text[start:]

    # The zone comes from CITY_TIMEZONES, keyed by city id. A city without one
    # cannot be used: prayer times are meaningless without the offset the reader is
    # in, so a missing zone fails the generation rather than shipping a guess.
    zones_start = text.index("CITY_TIMEZONES")
    zones = dict(ZONE_ENTRY.findall(text[zones_start:start]))
    cities = []
    for match in ENTRY.finditer(block):
        cid, en, ar, lat, lng, region = match.groups()
        zone = zones.get(cid)
        if not zone:
            raise SystemExit(f"{cid} has no timezone in CITY_TIMEZONES")
        cities.append(
            {
                "id": cid,
                "en": en,
                "ar": ar,
                "lat": float(lat),
                "lng": float(lng),
                "region": region,
                "timezone": zone,
            }
        )
    if not cities:
        raise SystemExit("no cities parsed - the directory's shape changed")

    payload = {
        "schema_version": 1,
        "purpose": (
            "Places a reader can choose when the app has no location. Generated "
            "from js/domain/locations.js CITY_PRESETS by android/scripts/build-cities.py; "
            "do not edit by hand. Coordinates are city-centre and approximate, which "
            "is why the UI says the times are estimates until the reader uses the device."
        ),
        "source": "js/domain/locations.js CITY_PRESETS",
        "count": len(cities),
        "cities": cities,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(cities)} cities -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
