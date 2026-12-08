# 06: Place Lens: drill-down

**What to build:** Clicking a country Cluster zooms the camera into that country while its dots burst out into the next level: one Cluster per Brazilian state for Brazil (with IBGE state outlines drawn), one Cluster per city for any other country. Clicking a state or city Cluster zooms again and lets its Logo dots out, scattered around each city's point without overlapping (São Paulo city alone holds 73: check it early). At every level a place with fewer than 3 companies shows its Logo dots, never a Cluster. A breadcrumb in the top-left (World › Brazil › São Paulo) jumps to any level; Esc and a click on empty map go up one level. Each level has its own hash address (for example `#/place/brazil/sp`); an unknown slug lands on the world level. No free pan, scroll-zoom or pinch. See the spec: `.scratch/lenses-v2/spec.md`.

**Blocked by:** 05 (Place Lens: world level)

**Status:** done

- [x] Lens layout tests: the Brazil level groups by state, other countries by city, the fewer-than-3 rule holds at every level, the deepest level gives every dot its own target, camera bounds per level
- [x] Route tests: `#/place/<country>` and `#/place/<country>/<state or city>` round-trip; unknown slugs resolve to the world level
- [x] IBGE Brazilian state outlines bundled and drawn only inside Brazil
- [x] Breadcrumb, Esc and empty-click navigation work by tap at 320px
- [x] Cluster burst and camera ease checked in the browser at about 1500px and 320px, including the São Paulo scene

**Decisions taken while building (for the owner to confirm):**
- The breadcrumb shows only below the world level (World › Brazil …); at the world there is nothing to go back to.
- São Paulo city now holds 76 (81 in the state). They do not fit a 320px screen, so at that level on a phone the stage grows taller and scrolls vertically, as the Status Lens's wide ball does sideways. The map itself still never pans or zooms by hand.
- Companies outside the current level are "away": they move with their own place under the new camera and fade out (none is destroyed).
- Any place that holds companies has an address, even one not reached by clicking (`#/place/france`).
- In Place, a click on empty map with a Company card open closes the card first.
