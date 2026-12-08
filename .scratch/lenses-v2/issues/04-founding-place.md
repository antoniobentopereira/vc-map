# 04: Founding place field and research of the 5

**What to build:** A new single-value Claim field, `founding_place`: the city and country where a Portfolio company started, in the same "City, Country" form as HQ. It follows the usual Claim rules (Source, Basis, Confidence) and may be Estimated. It is researched only when neither HQ is known. The five companies with no HQ (Tempo, Null Platform, Attach Media Partners, Fly Media, Maggu) are researched for it, following the research recipe, and their places are added to the place table. Do not depend on Linked API (the account is being recreated). See the spec: `.scratch/lenses-v2/spec.md` and the glossary term Founding place.

**Blocked by:** 03 (Place table and spelling fixes)

**Status:** ready-for-agent

- [ ] `founding_place` documented in the data model and the research recipe, with the rule for when to research it
- [ ] The data check accepts the field and requires a place table row for its value (test through `check_files`)
- [ ] The five companies each have a `founding_place` Claim, or a note explaining why none could be found
- [ ] New places added to the place table
- [ ] Data check and all tests pass
