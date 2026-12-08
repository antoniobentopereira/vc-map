# 05: Place Lens: world level

**What to build:** The Country entry in the Lens bar becomes Place (`#/place`). Picking it shows a minimalist line-drawn world map (Natural Earth 1:110m, thin brown hairlines, no fill, key country names only) that opens on the whole world and eases in over about 1.2 s to frame every placed company (the Americas plus Paris); under reduced motion it starts framed. Each country with 3 or more companies gets a numbered Cluster (cream circle, brown hairline, brown count, radius by the square root of the count, yellow on hover); the Logo dots fly into it and fold behind it, never destroyed. Countries with 1 or 2 companies show their Logo dots at the country's point. Companies with no place sit in a small "HQ unknown" tray in a corner. The site data builder resolves each company's place: HQ now, else HQ at first investment, else Founding place, else unplaced, and records which field it came from. Clicking a dot opens its Company card. The map does not pan or zoom freely. Clicking a Cluster does nothing yet (ticket 06). See the spec: `.scratch/lenses-v2/spec.md` and the glossary term Cluster.

**Blocked by:** 03 (Place table and spelling fixes)

**Status:** ready-for-agent

- [ ] Site data builder tests: fallback order, source field recorded, unplaced marked, coordinates and state taken from the place table
- [ ] Lens layout tests (world level): one Cluster per country with 3 or more, dots for countries with fewer, folded dots target their Cluster's center, radius grows with the square root of the count, camera bounds frame every placed company, unplaced companies go to the tray
- [ ] Route tests: `#/place` resolves; `#/country` is no longer a Lens
- [ ] Engine gains a camera and folded dots; no Logo dot is created or destroyed
- [ ] World map TopoJSON bundled and drawn with d3-geo
- [ ] Intro zoom, skipped under reduced motion
- [ ] Checked in the browser at about 1500px and 320px
