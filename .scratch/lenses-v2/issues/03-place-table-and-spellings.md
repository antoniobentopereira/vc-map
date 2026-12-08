# 03: Place table and spelling fixes

**What to build:** The Dataset gains a place table: one row per place a company is placed at, with city, country, Brazilian state (Brazil only), latitude, longitude and Source. A one-off script fills it from an offline GeoNames cities file (no web geocoding service); the owner then checks every row by hand. HQ and HQ at first investment values in the Claims are normalized to the place table's accented spelling ("São Paulo, Brazil", "Bogotá, Colombia", "Uberlândia, Brazil"), so one city is one place. The data check refuses any HQ or HQ at first investment value without a place row, a Brazilian row without a state, out-of-range coordinates and duplicate places. See the spec: `.scratch/lenses-v2/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] Place table added to `data/`, documented in the data model, about 20 rows today
- [x] Every Brazilian row has its state
- [x] HQ spellings normalized; no two values name the same city
- [x] `check_files` tests for each new rule (missing place row, Brazilian row without state, coordinates out of range, duplicate place)
- [x] Data check and all tests pass
- [ ] Owner has checked every row by hand (leave a note in Comments asking for it)

## Comments

**2026-12-08 (agent):** `data/places.csv` holds 23 places, filled by `scripts/fill_places.py` from GeoNames `cities15000.txt` (downloaded 2026-12-08). Eight HQ Claims were respelled: Gatekeeper and Vaas (`Bogota` to `Bogotá`), Dolado and Nomo (`Sao Paulo` to `São Paulo`), Kanastra (`Uberlandia` to `Uberlândia`). `state` is the two-letter code (`SP`), which the `#/place/brazil/sp` address can use directly. Owner: please check every row by hand (city, state, and that the GeoNames page's point sits on the city), then tick the last box and set Status to done. Worth a look: Santiago (Chile's capital, not another Santiago), Rosario (Santa Fe), and New York (GeoNames calls it "New York City"; the row keeps the Claims' "New York").
