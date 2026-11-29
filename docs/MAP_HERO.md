# The map as every page's hero

Owner, 29 Nov 2026. **The map is one of Gusii Daily's critical builds, almost as important as the Gusii AI.** It becomes one reusable system that can map anything with a place (public services, money, the economy, population, field profiles) and it is the hero (the top of the page) wherever a page is about a place or about figures that differ by place. Kobo field visits will build a full profile of every place, with profile photos that can also serve as heroes.

## What exists (29 Nov 2026)

- **Boundaries:** all 65 wards of Kisii and Nyamira in `src/data/geo.json` (geoBoundaries gbOpen KEN ADM3, CC BY 4.0), pre-projected to SVG; neighbouring counties in `neighbours.json`; towns in `towns.json`; OpenStreetMap points (ODbL).
- **Components:** `HeroMap.astro` (the home hero: county map with a ward picker), `AtlasMap.astro` (one map, four views: wards, facilities, money, alerts), `WardMap.astro` (one ward).
- **Approach:** static SVG drawn at build time, no map library and no map tiles: light on cheap phones and works offline. Keep this as the default.
- **Field data:** Kobo place-visit and road-check forms carry county → constituency → ward (decision #141); places have ids and pages (`/place/<id>/`).

## The hero, page by page

| Page | Hero | What it shows |
|---|---|---|
| Home | Both counties, all 65 wards | The headline figure per ward, or the ward picker |
| Counties hub | Both counties | Kisii and Nyamira outlined, wards inside, constituency lines |
| A county | That county, zoomed | Its wards; the neighbouring county faded |
| A constituency | That constituency, zoomed | Its wards |
| A ward | **That ward, zoomed in** | Its boundary, its places by type, neighbouring wards faded; the place profile photo strip below when photos exist |
| A place (clinic, school, road, market, water point) | **Its profile photo** when one is approved; otherwise the ward map zoomed to the place's point | Status and condition label from the latest field visit |
| Public money (budget, spending, projects) | **Choropleth of ward figures** | Ward allocations or spending per ward, one county at a time (Kisii and Nyamira never on one shared scale unless the same source and year allow it), with the evidence label |
| Economy | **Map of the measure** | Market prices by market, tea and milk by area, businesses by ward, where data exists |
| Population (census) | **Map of the measure** | People, households, age, by ward, per county |
| Government and offices | The unit the office covers | A ward for an MCA, a county for the governor, a location for a chief |
| Alerts | The affected area | The ward or point, with the alert's shape (never red for non-emergencies, #25) |
| Gusii: language and culture | **No map by default** | The people tree is not mapped onto land (`HIERARCHY.md`); culture pages use photos or illustrations. A place appears only inside an approved entry, with consent |
| Land and nature knowledge | **No map** | Never by clan; locations of medicinal plants or seeds are not published (traditional-knowledge protection) |

## One map system, many layers

- **One component** (for example `MapHero.astro`) with props for the **extent** (both counties, a county, a constituency, a ward, a point) and the **layer** (outline, places by type, choropleth of a measure, points with values, alert area).
- **A layer registry**: each measure declares its data file, its unit, its source and evidence label, its domain (`HIERARCHY.md`), its colour scale (brand v5 only: Signal Green steps and Ink, Seed Brown for a second series, hatching for gaps), and what "not yet collected" looks like.
- **Same rules as every figure:** source and evidence label on the map; one county per scale; gaps shown as hatching, never as zero.
- **Phones first:** a static SVG hero under about 30 KB, readable at 375 px, with tap targets of 44 px; any zoom or pan is an optional upgrade for capable phones.
- **Accessible:** every map has a text alternative (the top figures in words) and a table one tap away.

## Field profiles and photos (from Kobo)

- Each place's profile grows from field visits: the latest status and condition, services, opening hours, contacts of the institution (not of people), and **profile photos**.
- **Photo rules:** the place, not people. No faces of residents, no children, no number plates, no names or phone numbers in frame. Photos are reviewed before publishing (the same review queue as observations), credited to the field team, dated, and stored compressed (WebP, about 60-120 KB for a hero).
- A photo can be the hero of the place page, appear in the ward page's strip, and be used in share images and YouTube thumbnails.

## Research needs

1. Best practice for map-led civic and data sites on low-cost phones (static SVG versus vector tiles; size budgets; accessibility of maps).
2. Choropleth honesty: classing, colour steps within brand v5, small-number wards, per-capita versus totals, and how to show missing data.
3. Comparable products: Our World in Data maps, Code for Africa and Kenyan county data portals, the Open Budget Survey, health facility registries (KMHFL), OpenStreetMap-based humanitarian maps.
4. Boundary and point sources for Kenya: IEBC ward boundaries, KNBS census units, location and sub-location boundaries, OSM; licences and accuracy.
5. Field photo practice: consent, privacy, Kenya's Data Protection Act, image weight, and editorial review.
6. Which pages benefit from a map hero, and which are better without one (by user evidence).

## Phases

| Phase | What |
|---|---|
| M1 | Spec the `MapHero` component and layer registry; the ward and county heroes from existing boundaries |
| M2 | Money and population choropleths per county; place points by type |
| M3 | Place profiles from Kobo, with the photo review queue and photo heroes |
| M4 | Economy layers (markets, prices, value chains) as data arrives |
