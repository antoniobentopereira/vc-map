# Spec: Lenses v2 (Status, Founding year, Place)

**Status:** ready-for-agent

## Problem Statement

The Visualization has three working Lenses (Float, Fund, Sector). The bar already shows Status, Country and Founding year, but they are greyed out. A visitor cannot see which Portfolio companies are still operating, how young the portfolio is, or where the companies are. Those are three of the most natural questions about a venture portfolio. The Dataset already holds Status, Acquisition, `year_founded` and HQ for nearly every company. But HQ is only stored as text ("City, Country"), with inconsistent spellings and no coordinates, and 5 companies have no HQ at all.

## Solution

Three new Lenses, built in this order: **Status**, then **Founding year**, then **Place**. The Country entry in the bar is renamed to Place.

- **Status** groups the Logo dots into balls: Stealth, Active, Acquired, Inactive and Closed, ordered from most companies to fewest.
- **Founding year** stacks the Logo dots into a histogram, one column per year from the oldest to the newest year, with empty years kept as gaps.
- **Place** is a minimalist line map.
  - It opens on the whole world, then zooms in to the places that hold companies.
  - Companies are grouped into numbered Clusters per country. Opening one zooms to that country, with Clusters per Brazilian state (Brazil) or per city (elsewhere). Opening one of those zooms again and lets the Logo dots out around their cities.
  - A place with fewer than 3 companies always shows its Logo dots, never a Cluster.
  - A breadcrumb leads back out.

Supporting data work:
- A new place table with coordinates and Brazilian states.
- Consistent city spellings in the HQ Claims.
- A new **Founding place** Claim, researched for the companies with no known HQ.

## User Stories

### Status Lens

1. As a visitor, I want a Status Lens, so that I can see at a glance how many Portfolio companies are still operating.
2. As a visitor, I want the Logo dots to move from their current places into Status balls when I pick the Lens, so that the change feels continuous with the other Lenses.
3. As a visitor, I want acquired companies to sit in their own "Acquired" ball, so that I can tell independent companies from acquired ones.
4. As a visitor, I want an acquired company whose brand was later discontinued (Hyperplane) to sit under Acquired, not Closed, so that an acquisition never reads as a failure. (Changed 2026-12-08 by the owner; it was Closed before.)
5. As a visitor, I want the Status balls ordered from most companies to fewest, so that the biggest group reads first.
6. As a visitor, I want each ball titled with its group and count (for example "Acquired · 7"), so that I can read the numbers without counting dots.
7. As a visitor, I want a Status group with no companies to be left out, so that I do not see empty balls.
8. As a visitor on a phone, I want the Status balls stacked in one column, so that the Lens works at 320px.
9. As a visitor, I want to click any Logo dot in the Status Lens and get its Company card, so that I can learn more about a company in that group.

### Founding year Lens

10. As a visitor, I want a Founding year Lens, so that I can see how old the portfolio's companies are.
11. As a visitor, I want the Logo dots stacked into one column per year, so that the Lens reads like a histogram of when companies started.
12. As a visitor, I want the years laid out on a true axis, oldest on the left, with empty years kept as gaps, so that the spacing is honest about time.
13. As a visitor, I want each column 2 dots wide, so that even the busiest year fits on screen without scrolling.
14. As a visitor, I want each column's count above it and its year below it, so that I can read exact numbers.
15. As a visitor on a phone, I want the years laid out as rows instead of columns, so that the histogram fits a narrow screen.
16. As a visitor, I want to click a Logo dot in the histogram and get its Company card, so that I can see which company it is.

### Place Lens: opening and the world level

17. As a visitor, I want the bar to call this Lens "Place", so that its name matches a map that goes down to states and cities.
18. As a visitor, I want the Place Lens to open on a simple line-drawn world map, so that I first see the whole world.
19. As a visitor, I want the map then to zoom in smoothly to frame every placed company (the Americas and Paris), so that empty regions like Africa and Asia do not waste the screen.
20. As a visitor who prefers reduced motion, I want the map to appear already framed with no zoom animation, so that the Lens does not make me uncomfortable.
21. As a visitor, I want the map drawn in thin brown hairlines with only key country names, so that it matches the site's minimal look.
22. As a visitor, I want one numbered Cluster per country that holds 3 or more companies, so that I can see where the portfolio is concentrated.
23. As a visitor, I want countries with only 1 or 2 companies to show those companies' Logo dots directly, so that I do not have to open a Cluster to see a single company.
24. As a visitor, I want Clusters sized by the square root of their count, so that Brazil's Cluster is visibly the biggest without swallowing the map.
25. As a visitor, I want Clusters drawn as cream circles with a brown hairline and a brown count, so that they look like part of the site.
26. As a visitor, I want a Cluster to turn yellow when I hover over it, so that I know it can be opened.
27. As a visitor, I want the Logo dots to fly into their Clusters when the Lens opens, so that I understand a Cluster is those companies gathered together.

### Place Lens: drilling down and back

28. As a visitor, I want to click a country's Cluster to zoom into that country, so that I can see where in it the companies are.
29. As a visitor, I want Brazil to open into one Cluster per state, so that I can see the spread across Brazilian states.
30. As a visitor, I want any other country to open into one Cluster per city, so that I can see which cities hold the companies.
31. As a visitor, I want a state or city with fewer than 3 companies to show its Logo dots instead of a Cluster, so that the rule is the same at every level.
32. As a visitor, I want Brazilian state outlines drawn when I am inside Brazil, so that the state Clusters have a visible area.
33. As a visitor, I want to click a state or city Cluster to zoom in again and see its Logo dots scattered around each city's point, so that I reach the individual companies.
34. As a visitor, I want the Logo dots at the deepest level spread out so they do not overlap, so that I can click each one even where 73 companies share São Paulo.
35. As a visitor, I want the Logo dots to burst out of a Cluster when I open it, so that the drill-down feels continuous.
36. As a visitor, I want a breadcrumb in the top-left (World › Brazil › São Paulo), so that I always know where I am and can jump back to any level.
37. As a visitor, I want Esc and a click on empty map to go up one level, so that I can back out quickly.
38. As a visitor, I want the map to move only when I open a Cluster or go back, so that I cannot get lost by dragging or zooming the map freely.
39. As a visitor, I want each level to have its own address (such as `#/place/brazil/sp`), so that I can share or bookmark a view.
40. As a visitor, I want an address for a place that does not exist to land me on the world level, so that broken links still work.
41. As a visitor, I want to click any Logo dot on the map and get its Company card, so that the map works like every other Lens.

### Place Lens: placing each company

42. As a visitor, I want each company placed at its HQ now, so that the map shows where companies are today.
43. As a visitor, I want a company with no current HQ placed at its HQ at first investment, and failing that at its Founding place, so that as few companies as possible are left off the map.
44. As a visitor, I want companies that still cannot be placed to sit in a small "HQ unknown" tray in a corner, so that no company disappears from the canvas.
45. As a visitor on a phone, I want the map, Clusters, breadcrumb and tray to work by tap at 320px, so that the Lens works on mobile.

### All three Lenses

46. As a visitor, I want the About panel to say that Lens groupings use Estimated values too, so that I know Status and founding years are often deduced.
47. As a visitor, I want Logo dots in these Lenses left unmarked for Estimated values, so that the Status Lens does not look almost entirely dashed.
48. As a visitor, I want the Status, Founding year and Place entries enabled in the bar once each is built, so that I can switch to them.
49. As a visitor, I want each Lens to have its own address (`#/status`, `#/founding-year`, `#/place`), so that I can link to it.

### Owner and research agent

50. As the owner, I want a place table holding city, country, Brazilian state, latitude, longitude and Source for every place a company is placed at, so that the map has checked coordinates.
51. As the owner, I want the place table filled once by a script from an offline cities dataset and then checked by hand, so that coordinates are right without calling a web service.
52. As the owner, I want city spellings in the HQ Claims made consistent ("São Paulo", not "Sao Paulo"), so that one city is one place.
53. As the owner, I want the data check to refuse an HQ or Founding place with no row in the place table, so that the map never silently drops a company.
54. As the owner, I want the data check to refuse a Brazilian place without a state, and coordinates out of range, so that the map is never wrong without warning.
55. As a research agent, I want `founding_place` documented in the data model as a Claim field, researched only when neither HQ is known, so that I know when and how to fill it.
56. As the owner, I want the 5 companies without any HQ (Tempo, Null Platform, Attach Media Partners, Fly Media, Maggu) researched for a Founding place, so that they appear on the map.
57. As the owner, I want the site data to carry each company's resolved place and which fallback it came from, so that the Company card can later say "placed by Founding place" honestly.

## Implementation Decisions

### Build order and tickets
- One ticket per Lens, in the order Status, Founding year, Place. The Place work splits into data tickets (the place table and spelling fixes, the Founding place field and research, the site data builder) and visual tickets (the map and world level, drill-down and breadcrumb).

### Status Lens
- Grouping rule: each company falls into exactly one group.
  - Stealth, Inactive and Closed come straight from Status.
  - Acquisition wins over Status: a company with a recorded acquirer is "Acquired", whatever its Status, so Hyperplane (acquired by Nubank, brand discontinued) is Acquired. Every other company goes to its Status: Stealth, Active, Inactive or Closed.
  - Exit plays no part.
- Today's counts are Active 120, Acquired 7, Stealth 2, Inactive 1 (no Closed ball today).
- Layout reuses the Sector ball layout: balls sized by count, ordered biggest first, one panning row on desktop and a column on phones. Empty groups are dropped.
- On phones the 120-dot ball is wider than a 320px screen; the stage widens to fit it and the view pans sideways, opening centered on the column (owner's choice during the Status ticket).
- Group titles have no icon in v1.

### Founding year Lens
- A new histogram layout. Its axis runs from the earliest to the latest `year_founded` (today 2010 to 2026), one slot per year, including years with no companies.
- Columns are 2 Logo dots wide and fill bottom-up, so 2021's 21 companies stand 11 dots tall.
- At full dot size the 17 columns need about 2,400px, wider than a 1500px screen. The desktop stage extends to the right and pans with the arrows, opening at the right end on the newest years (owner's choice during the Founding year ticket).
- Each column's count is drawn above it and its year below it.
- On phones the axis turns: one row per year, filled from the edge. Rows are as many dots deep as it takes for the longest row to fit the screen width, so nothing pans sideways (owner's choice: at 320px that is 3 deep, 2021's 21 companies 7 dots long).
- No world events and no month ordering.
- A company with no `year_founded` would go to an "Unknown" slot at the end, set a little apart from the axis so it does not read as the next year. None exists today.
- The count and year labels are drawn as the layout's existing decorations; no separate `axis` field was needed.

### Place Lens
- The id, address and bar label change from "country" to "place".
- **Which place a company gets:** HQ now, else HQ at first investment, else Founding place, else unplaced. Unplaced companies sit in the "HQ unknown" tray, a small titled group of Logo dots in a corner, visible at every level.
- **Levels:**
  - The world level groups companies by country.
  - A country level groups by Brazilian state for Brazil, and by city for every other country.
  - The deepest level is a state (Brazil) or a city (elsewhere), where Logo dots are placed around each city's point.
  - At any level, a group of fewer than 3 companies is shown as Logo dots at that group's point, never as a Cluster.
- **Clusters** follow the glossary term. A Cluster holds its Logo dots folded in (they fly to its center and shrink behind it); it never replaces them. Its radius grows with the square root of its count. It is a cream circle with a brown hairline and a brown Bricolage Grotesque count, and turns yellow on hover.
- **Camera:** the layout returns the bounds to frame at each level.
  - At the world level the bounds cover every placed company. Today that is the Americas plus Paris; Paris stays in the frame.
  - On entry the camera starts on the whole world and eases to those bounds over about 1.2 s. Under reduced motion it starts framed.
  - Moving between levels eases the camera to the new bounds while dots and Clusters move.
  - No free pan, scroll-zoom or pinch.
- **Navigation:**
  - A breadcrumb in the top-left (World › country › state or city) goes up to any level.
  - Esc and a click on empty map go up one level.
  - Each level is a hash address under `#/place`, using slugs for the country and the state or city (for example `#/place/brazil/sp`). An unknown slug resolves to the world level.
- **Map shapes:**
  - Natural Earth 1:110m world countries, and IBGE Brazilian state outlines drawn only inside Brazil.
  - Both are simplified TopoJSON files bundled with the site, projected with d3-geo (already in the stack, ADR 0014).
  - Thin brown hairlines, no fill. Labels for key country names only.
- **Engine:** the engine gains a camera (a transform for the map, Clusters and dot targets) and the ability to show dots folded into a Cluster. Every Logo dot still exists in every Lens; none is created or destroyed. The engine interface stays small (ADR 0014): the Lens layout says what to show and where, and the engine animates it.

### Lens layout interface
- The layout input for each company grows: `{ fund, sector, status, acquirer, yearFounded, place }`. Status and acquirer go in as stored, and the layout applies the Status rule, so its tests cover the rule (Status ticket). `place` is either nothing (unplaced) or `{ country, state?, city, lat, lon }`.
- Place is the only Lens whose layout takes a **drill level**: world, a country, or a country plus a state or city.
- The layout output gains optional fields, used only by Place:
  - `clusters`: each with place key, label, count, position, radius, and the indices of the dots it holds.
  - `camera`: the bounds to frame.
  - `tray`: the position of the HQ-unknown group.
  - `axis` labels for the histogram.
- Dots folded into a Cluster get the Cluster's center as their target and are marked folded.

### Data
- **Place table:** a new CSV in `data/` with one row per place: city, country, Brazilian state (for Brazil, empty otherwise), latitude, longitude and Source.
  - Today it holds about 20 cities.
  - A one-off script fills it from an offline GeoNames cities file; the owner checks every row by hand.
  - It is part of the Dataset and is checked like the other CSVs.
- **Spelling fix:** HQ, HQ at first investment and Founding place values are normalized to the place table's spelling with accents ("São Paulo, Brazil", "Bogotá, Colombia", "Uberlândia, Brazil"). The values a place table row matches are exact.
- **Founding place:** a new single-value Claim field, `founding_place`, in the same "City, Country" form as HQ. It follows the usual Claim rules (Source, Basis, Confidence), may be Estimated, and is researched only when neither HQ is known. `docs/data-model.md` and the research recipe gain it.
- **Data check rules:**
  - Every HQ, HQ at first investment and Founding place value has a place table row.
  - Every Brazilian row has a state.
  - Latitude and longitude are in range.
  - The place table has no duplicate cities.
- **Site data builder:** each company gains a resolved place (country, state, city, latitude, longitude) and the field it came from (`hq`, `hq_at_first_investment` or `founding_place`), or is marked unplaced. Status group and founding year come from the existing fields.

### Shell and About
- Status, Founding year and Place are enabled in the Lens bar as each ships; "Country" is renamed "Place".
- The About panel gains one line: Lens groupings use Estimated values too, so a company can sit in a group because of a deduced value.

## Testing Decisions

- Good tests drive public seams with realistic inputs and check visible outcomes (which group, which slot, how many Clusters, what address). They never check internal helpers, physics or pixels. All seams below are already agreed in `docs/agents/testing.md`. Only the Lens layout gains a new input: Place's drill level.
- **Lens layout** (Vitest), prior art: the existing Float, Fund and Sector layout tests.
  - **Status:** the right group titles and counts in biggest-first order, Hyperplane-like input lands in Closed, empty groups are absent, row on desktop and column on phones.
  - **Founding year:** one slot per year on a true axis including empty years, columns 2 dots wide, the count and year labels, rows on phones.
  - **Place:**
    - The world level gives one Cluster per country with 3 or more companies.
    - Countries with 1 or 2 companies get dots, not Clusters.
    - The Brazil level groups by state, and other countries group by city.
    - The deepest level gives every dot a separate target.
    - Folded dots target their Cluster's center.
    - Radius grows with the square root of the count.
    - The camera bounds frame every placed company.
    - Unplaced companies go to the tray.
- **Routes** (Vitest), prior art: the existing route tests.
  - `#/status`, `#/founding-year` and `#/place` resolve once built.
  - `#/place/<country>` and `#/place/<country>/<state or city>` round-trip.
  - An unknown place slug resolves to the world level.
  - `#/country` is no longer a Lens.
- **Site data builder** (Python, `unittest`, small CSVs in a temp folder), prior art: the existing builder tests.
  - The resolved place follows the fallback order.
  - The source field is recorded.
  - Companies with none are marked unplaced.
  - Coordinates and state come from the place table.
- **`check_files`** (Python), prior art: the existing check tests.
  - It refuses an HQ or Founding place with no place row.
  - It refuses a Brazilian row with no state.
  - It refuses out-of-range coordinates and duplicate places.
  - It accepts `founding_place` as a field.
- **Data model doc test:** already covers new allowed values once `founding_place` is documented.
- **Not unit-tested:** the camera zoom, the Cluster fold and burst animation, hover colour, the tray and the map drawing. These are checked in the browser at about 1500px and 320px with the `run` skill.

## Out of Scope

- World and tech events in the Founding year Lens, and founding months.
- Free pan, zoom or pinch on the map.
- A city level inside Brazilian states (a state opens straight into Logo dots).
- Arcs for HQ moves (HQ at first investment to HQ now), and markets each company operates in.
- The "Pin the HQ" Quiz mode.
- Marking Estimated values on Logo dots inside these Lenses (Receipts mode covers Basis later).
- Icons for Status group titles.
- Money raised, Employee count and Business model Lenses.

## Further Notes

- Glossary updated during the grilling session with **Cluster** and **Founding place**. "Acquired" is a Lens group label, not a new Status: the glossary still says being acquired is not a Status.
- No ADR was written: none of these decisions is hard to reverse.
- `IDEAS.md` sections 2.1 (Country view), 2.3 (Founding Year view) and 2.5 (Status view) are the parent concepts. This spec settles their open points: the Status rule, and the holding area for unknown HQ.
- São Paulo city alone holds 73 companies, so the deepest level around it is the densest scene in the project. Check it early in the browser.
- The Linked API account is being recreated (`docs/agents/linkedin-account.md`). The Founding place research should not depend on it.
