# 03: Place table and spelling fixes

**What to build:** The Dataset gains a place table: one row per place a company is placed at, with city, country, Brazilian state (Brazil only), latitude, longitude and Source. A one-off script fills it from an offline GeoNames cities file (no web geocoding service); the owner then checks every row by hand. HQ and HQ at first investment values in the Claims are normalized to the place table's accented spelling ("São Paulo, Brazil", "Bogotá, Colombia", "Uberlândia, Brazil"), so one city is one place. The data check refuses any HQ or HQ at first investment value without a place row, a Brazilian row without a state, out-of-range coordinates and duplicate places. See the spec: `.scratch/lenses-v2/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Place table added to `data/`, documented in the data model, about 20 rows today
- [ ] Every Brazilian row has its state
- [ ] HQ spellings normalized; no two values name the same city
- [ ] `check_files` tests for each new rule (missing place row, Brazilian row without state, coordinates out of range, duplicate place)
- [ ] Data check and all tests pass
- [ ] Owner has checked every row by hand (leave a note in Comments asking for it)
