"""Fill data/places.csv from an offline GeoNames cities file; the owner then checks every new row by hand.

Usage:
    python scripts/fill_places.py path/to/cities15000.txt

Download cities15000.zip from https://download.geonames.org/export/dump/ and unzip it; no web geocoding
service is called. Every HQ, HQ at first investment and Founding place value in claims.csv that has no row in places.csv
yet gets one: the most populous GeoNames city of that name in that country, with its coordinates, its
Brazilian state (for Brazil) and its GeoNames page as the Source. Existing rows are kept as they are.

The row takes GeoNames' spelling when it differs from the Claim's only by accents ("Sao Paulo" becomes
"São Paulo"); otherwise it keeps the Claim's spelling ("New York", not "New York City"). The script prints
each Claim value that now needs the new spelling; fix those in claims.csv, then run the data check.
"""
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from check_data import (  # noqa: E402
    CLAIM_COLUMNS, DATA, PLACE_COLUMNS, PLACE_FIELDS, _place_name, _read, _read_optional, fold_accents as fold,
)

# Country names as the Claims write them, to GeoNames country codes. Add one when a new country appears.
COUNTRY_CODES = {
    "Argentina": "AR", "Brazil": "BR", "Chile": "CL", "Colombia": "CO", "France": "FR", "Mexico": "MX",
    "United Kingdom": "GB", "United States": "US", "Venezuela": "VE",
}
# GeoNames admin1 codes for Brazil (admin1CodesASCII.txt) to the two-letter state codes.
BRAZIL_ADMIN1 = {
    "01": "AC", "02": "AL", "03": "AP", "04": "AM", "05": "BA", "06": "CE", "07": "DF", "08": "ES",
    "29": "GO", "13": "MA", "14": "MT", "11": "MS", "15": "MG", "16": "PA", "17": "PB", "18": "PR",
    "30": "PE", "20": "PI", "21": "RJ", "22": "RN", "23": "RS", "24": "RO", "25": "RR", "26": "SC",
    "27": "SP", "28": "SE", "31": "TO",
}


def read_cities(path):
    """GeoNames rows as dicts (geoname table columns, tab-separated, no header)."""
    with open(path, encoding="utf-8", newline="") as f:
        for line in f:
            columns = line.rstrip("\n").split("\t")
            yield {
                "id": columns[0], "name": columns[1], "ascii": columns[2],
                "alternates": columns[3].split(",") if columns[3] else [],
                "lat": columns[4], "lon": columns[5], "country": columns[8], "admin1": columns[10],
                "population": int(columns[14] or 0),
            }


def best_match(cities, city, code):
    """The most populous city in the country named `city` (by name first, then by alternate name)."""
    in_country = [c for c in cities if c["country"] == code]
    for names in (lambda c: (c["name"], c["ascii"]), lambda c: c["alternates"]):
        found = [c for c in in_country if fold(city) in {fold(n) for n in names(c)}]
        if found:
            return max(found, key=lambda c: c["population"])
    return None


def place_row(value, cities):
    city, country = value.split(", ")
    code = COUNTRY_CODES.get(country)
    if not code:
        raise SystemExit(f"Unknown country '{country}': add it to COUNTRY_CODES")
    match = best_match(cities, city, code)
    if not match:
        raise SystemExit(f"No GeoNames city '{city}' in {country}: add its row to places.csv by hand")
    spelling = match["name"] if fold(match["name"]) == fold(city) else city
    state = BRAZIL_ADMIN1[match["admin1"]] if code == "BR" else ""
    return {
        "city": spelling, "country": country, "state": state, "latitude": match["lat"], "longitude": match["lon"],
        "source_url": f"https://www.geonames.org/{match['id']}",
    }


def main(cities_path):
    claims, errors = _read(DATA / "claims.csv", CLAIM_COLUMNS)
    places, read_errors = _read_optional(DATA / "places.csv", PLACE_COLUMNS)
    if errors or read_errors:
        raise SystemExit("\n".join(errors + read_errors))
    known = {fold(_place_name(p)) for p in places}
    values = sorted({r["value"] for r in claims if r["field"] in PLACE_FIELDS})
    cities = list(read_cities(cities_path))
    rows = [{k: p[k] for k in PLACE_COLUMNS} for p in places]
    for value in values:
        if fold(value) in known:
            continue
        row = place_row(value, cities)
        known.add(fold(value))
        rows.append(row)
        print(f"added {_place_name(row)} ({row['state'] or '-'}, {row['latitude']}, {row['longitude']})")
    spellings = {fold(_place_name(r)): _place_name(r) for r in rows}
    for value in values:
        if spellings[fold(value)] != value:
            print(f"respell in claims.csv: '{value}' -> '{spellings[fold(value)]}'")
    rows.sort(key=lambda r: (r["country"], r["city"]))
    with open(DATA / "places.csv", "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, PLACE_COLUMNS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
