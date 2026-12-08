# 01: Status Lens

**What to build:** A visitor picks Status in the Lens bar (or opens `#/status`) and every Logo dot moves into one of five balls: Stealth, Active, Acquired, Inactive and Closed. The balls are ordered from most companies to fewest, each titled with its group and count, and empty groups are left out. Acquisition wins over Status, so a company acquired and later closed (Hyperplane) is Acquired; Exit plays no part. (Owner's change, 2026-12-08: it was "Status wins" with Active (independent) and Active (acquired) balls.) On phones the balls stack in one column. Clicking a dot opens its Company card as usual. The About panel gains one line saying Lens groupings use Estimated values too. See the spec: `.scratch/lenses-v2/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The Lens layout input carries each company's Status and acquirer from the site data, and the layout derives the Status group (spec updated)
- [x] Lens layout tests: titles and counts in biggest-first order, a closed acquired company lands in Closed, empty groups are absent, one row on desktop and one column on phones
- [x] Route tests: `#/status` resolves once the Lens is built
- [x] Status is enabled in the Lens bar
- [x] About panel line about Estimated values in Lens groupings
- [x] Today's counts show: Active 120, Acquired 7, Stealth 2, Inactive 1
- [x] Checked in the browser at about 1500px and 320px
