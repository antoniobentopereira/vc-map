# 02: Founding year Lens

**What to build:** A visitor picks Founding year (or opens `#/founding-year`) and the Logo dots stack into a histogram: one column per year on a true axis from the earliest to the latest founding year (today 2010 to 2026), empty years kept as gaps, oldest on the left. Columns are 2 dots wide and fill bottom-up, with the count above and the year below. On phones the axis turns into one row per year, made as many dots deep as needed for the longest row to fit the screen width (3 deep at 320px), so nothing pans sideways. A company with no founding year would go to an "Unknown" slot at the end. No world events, no month ordering. Clicking a dot opens its Company card. See the spec: `.scratch/lenses-v2/spec.md`.

**Blocked by:** None (can start immediately). If 01 lands first, adapt to its widened Lens layout input.

**Status:** done

- [x] The Lens layout input carries each company's founding year
- [x] Lens layout tests: one slot per year including empty years, columns 2 dots wide, count and year labels, rows on phones that fit the screen width without panning, unknown year slot
- [x] Route tests: `#/founding-year` resolves once built
- [x] Founding year is enabled in the Lens bar
- [x] The busiest year (2021, 21 companies) fits without scrolling at about 1500px (vertically; the desktop axis pans sideways and opens on the newest years, owner's choice)
- [x] Checked in the browser at about 1500px and 320px
