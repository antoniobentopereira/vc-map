# 04: Founding place field and research of the 5

**What to build:** A new single-value Claim field, `founding_place`: the city and country where a Portfolio company started, in the same "City, Country" form as HQ. It follows the usual Claim rules (Source, Basis, Confidence) and may be Estimated. It is researched only when neither HQ is known. The five companies with no HQ (Tempo, Null Platform, Attach Media Partners, Fly Media, Maggu) are researched for it, following the research recipe, and their places are added to the place table. Do not depend on Linked API (the account is being recreated). See the spec: `.scratch/lenses-v2/spec.md` and the glossary term Founding place.

**Blocked by:** 03 (Place table and spelling fixes)

**Status:** done

- [x] `founding_place` documented in the data model and the research recipe, with the rule for when to research it
- [x] The data check accepts the field and requires a place table row for its value (test through `check_files`)
- [x] The five companies each have a `founding_place` Claim, or a note explaining why none could be found
- [x] New places added to the place table
- [x] Data check and all tests pass

## Comments

**2026-12-08 (agent):** `founding_place` is a single-value place field: `check_files` requires `City, Country` and a `places.csv` row, like HQ. Research of the five (no Linked API):

- **Tempo:** `founding_place` São Paulo (Estimated, medium): both co-founders listed in São Paulo in a March 2025 newsletter; seutempo.com still answers 403.
- **Attach Media Partners:** `founding_place` São Paulo (Estimated, medium): it began as SUPER COMPANY LTDA (CNPJ 46.320.428/0001-12), opened 2022-05-09 in São Paulo with Douglas Okada Souza as administrator, closed 2023-11-09. Today's HQ is still unknown.
- **Maggu:** an HQ turned up, so no Founding place: `hq` São Paulo (Estimated, medium) from its active CNPJ's registered seat (Vila Olímpia).
- **Fly Media:** an HQ turned up, so no Founding place: the 2026-12-03 round news says it is moving its HQ from São Paulo to Miami. `hq` Miami (Reported, medium, from its own release) and `hq_at_first_investment` São Paulo (Estimated, high: deduced from the move). Lead not yet in `data/`: that news also reports a US$10M round led by LiveMode (and a US$3.7M pre-seed), not recorded in `rounds.csv`.
- **Null Platform:** none found. No readable page names a city; aggregators (Tracxn, CB Insights, PitchBook) say San Francisco or California, which looks like the US incorporation and does not count. The founders came from Mercado Libre and the customers are Argentine, but that is not a city. A founder's LinkedIn profile (through Linked API, once the account is back) is the next place to look.

One new place: Miami, United States (GeoNames 4164138). Owner: please check that row by hand.

**2026-12-08 (owner):** Miami row checked by hand.
