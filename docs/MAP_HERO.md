# The map as every page's hero

Owner, 29 Nov 2026. **The map is one of Gusii Daily's critical builds, almost as important as the Gusii AI.** It becomes one reusable system that can map anything with a place (public services, money, the economy, population, field profiles) and it is the hero (the top of the page) wherever a page is about a place or about figures that differ by place. Kobo field visits will build a full profile of every place, with profile photos that can also serve as heroes.

## What exists (29 Nov 2026)

- **Boundaries:** all 65 wards of Kisii and Nyamira in `src/data/geo.json` (geoBoundaries gbOpen KEN ADM3, CC BY 4.0, confirmed in the M0 audit below), pre-projected to SVG; neighbouring counties in `neighbours.json` (geoBoundaries KEN ADM1, listed as public domain); towns in `towns.json`; OpenStreetMap points (ODbL).
- **Components:** `map/MapHero.astro` (the map hero, decision #147), `HeroMap.astro` (the home hero: MapHero of both counties, the ward picker and the ward list), `AtlasMap.astro` (`/counties/map/`: four views: wards, facilities, money, alerts), `WardMap.astro` (the county view on `/counties/wards/`).
- **Approach:** static SVG drawn at build time, no map library and no map tiles: light on cheap phones and works offline. Keep this as the default.
- **Field data:** Kobo place-visit and road-check forms carry county → constituency → ward (decision #141); places have ids and pages (`/place/<id>/`).

## The hero, page by page

| Page | Hero | What it shows |
|---|---|---|
| Home | Both counties, all 65 wards | The headline figure per ward, or the ward picker |
| Counties hub | Both counties | Kisii and Nyamira outlined, wards inside, constituency lines |
| A county | That county, zoomed | Its wards; the neighbouring county faded |
| A constituency | That constituency, zoomed (`/counties/<county>/<constituency-slug>/`, decision #160) | Its wards, with registered voters (2022) |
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

## Kisii place pages (decision #159)

Each Kisii facility record (`src/data/counties/kisii/facilities.json`) whose ward is in the IEBC register is a place at `/counties/places/kis-<code>/` (the record's `KSI-` code with the prefix `kis-`), with the county chain breadcrumbs, the ward map hero (`ward-outline`, no point: no Kisii record has coordinates), "Not yet collected" for every field and "Not yet" for the last check. The Kisii ward page links each listed service to its place page. `src/lib/places.js` exports `places` (Nyamira only: its length is the "247 listed public places in Nyamira" figure), `kisiiPlaces`, `kisiiUnresolved` (records whose ward is not in the register; none today) and `allPlaces` (both; used for ids, events, photos, forms, search and the build). Counts on Home, the map and Partners stay Nyamira's. The public report form is not shown on Kisii pages (its API only knows Nyamira facilities).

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

| Phase | What | State |
|---|---|---|
| M0 | Licence audit; contrast test of the green ramp | **Done** 29 Nov 2026 (decision #147) |
| M1 | The `MapHero` component and layer registry; the Home, counties, county and ward heroes from existing boundaries | **Done** 29 Nov 2026 (decision #147) |
| M2 | Money and population choropleths per county; place points by type | **Done** 29 Nov 2026 (decision #151) |
| M3 | Place profiles from Kobo, with the photo review queue and photo heroes | **Done** 29 Nov 2026 (decision #153): profile fields in the place-visit form, `photos.json` review file, `npm run photos:process`, photo hero and ward photo strip, `docs/PLACE_PHOTOS.md`. Share images from photos: follow-up |
| M4 | Economy layers (markets, prices, value chains) as data arrives | **Done as far as data allows** 29 Nov 2026 (decision #155): layer `market-prices` (Ink dots for markets with a reviewed price, wards without one hatched, every ward hatched while none exists); `/counties/economy/prices/`; Nyamira economy and farming pages show the county outline (tea factories carry no ward in `teamilk.json`). Value chains: not started, no data. |

## M0: licence audit (29 Nov 2026)

Checked against the geoBoundaries metadata API (small JSON lookups, not the data files) and the upstream repository's licence file.

| Layer | Source | Licence | Evidence |
|---|---|---|---|
| Ward boundaries (`geo.json`) | geoBoundaries gbOpen KEN ADM3, boundary ID `KEN-ADM3-90231094`, year represented 2020, built 2 Nov 2026 | **CC BY 4.0** | API field `boundaryLicense`: "Creative Commons Attribution 4.0 International (CC BY 4.0)"; `licenseDetail` is empty; `licenseSource` is github.com/benaboki/Kenya-County-Assembly-Boundaries, whose `LICENSE.md` is "Attribution 4.0 International". Our source file `data-src/geoboundaries-ken-adm3-simplified.geojson` carries the same ID (`shapeID` prefix 90231094) |
| Upstream of the ward boundaries | "Kenya County Assembly Boundaries", digitised by Benedict Aboki Omare and George Omare (2017); the README lists the IEBC 2012 boundary review, KNBS/SID and OpenStreetMap as references | CC BY 4.0 | README citation: "Kenya County Assembly Boundaries. Omare B.D.A. and Omare G.J.M 2017" |
| Neighbouring counties (`neighbours.json`) | geoBoundaries gbOpen KEN ADM1, `KEN-ADM1-32016919`, from RCMRD GeoPortal / Africa GeoPortal | **Public domain** (as geoBoundaries lists it) | API field `boundaryLicense`: "Public Domain". The repo said CC BY 4.0 for this file; corrected in `docs/DATA.md`. Credit kept anyway |
| Places (`geo.json` points, `towns.json`) | OpenStreetMap | ODbL 1.0 | Kept as a separate, separately attributed layer; never merged into a downloadable file with licensed data without legal advice (brief 7.6) |

**Attribution lines** (one source of truth: `attribution` in `src/lib/map-layers.js`; every map uses it, including `AtlasMap` and `WardMap`):

- Boundaries: "Ward boundaries: geoBoundaries (CC BY 4.0), digitised by B. A. Omare and G. Omare; simplified. Boundaries as represented in 2020."
- Neighbouring counties (only where drawn): "Neighbouring county lines: geoBoundaries (public domain, from RCMRD), simplified and approximate."
- Points (only where drawn): "Points: © OpenStreetMap contributors, ODbL."

Note: the ward geometry is a 2017 digitisation that cites the 2012 IEBC review; it is not an IEBC file, and pages must not call it official IEBC geometry. IEBC says no ward boundaries change before the 2027 election (brief 7.6), so the shapes are stable through launch.

## M0: contrast test and the chosen ramp (29 Nov 2026)

`src/lib/map-layers.test.js` computes these (WCAG 2 contrast). Brand v5 colours only.

| Step | Colour | On Cream `#F4F0EA` | On Seed tint `#F7F2ED` | Against Ink outline | Use |
|---|---|---|---|---|---|
| 1 | Green soft `#E2F8EC` | 1.02 | 1.00 | 16.97 | Lowest class; the fill of wards on outline heroes |
| 2 | Green light `#8EEBBE` | 1.25 | 1.28 | 13.29 | Second class; "this ward", hover and "your ward" |
| 3 | Signal Green `#1FD07A` | 1.79 | 1.82 | 9.32 | Third class (choropleths only, M2) |
| 4 | Green Deep `#0E8F50` | 3.65 | 3.73 | 4.55 | Top class (the darker step of O5) |
| Gap | Ink hatch on Cream | 16.6 (line on ground) | | | "Not yet collected" |

Adjacent steps differ by only 1.28, 1.43 and 2.05 to 1, so **fills alone do not separate classes**: every ward carries a 1 px Ink outline (at least 4.5 to 1 against every step), steps are ordered by lightness (greyscale-safe; a single-hue ramp is also colour-blind safe), and the legend, the "map in words" box and the table carry the values. No information by colour alone.

**O5 (two loud greens):** outline heroes (all of M1) use only steps 1 and 2, the light tints, with Ink outlines, so no hero puts a second loud green under the green header bar. Signal Green and Green Deep appear only as choropleth classes (M2), where a class needs them.

## M1: what was built (29 Nov 2026, decision #147)

- **`src/components/map/MapHero.astro`:** props `extent` (`gusii`, `county`, `constituency`, `ward`, `point`), `county`, `constituency`, `ward`, `point` ({ lon, lat, label }), `layer` (`ward-outline`, `osm-places`), `listHref` and `listLabel` (the list or table one tap away), `markMine` (shows the reader's saved ward), `id`. Static SVG built at build time: no tiles, no panning, no client script. Wards are links with names; on a ward page only the touching wards are keyboard links. The SVG has a title and a description (`aria-labelledby`); a "This map in words" box repeats the description; the attribution line sits under every map. A ward with no mapped places is hatched and labelled "Not yet collected", never zero.
- **`src/lib/map-hero.js`:** the geometry: view box per extent (padded, never a thin strip), only the wards inside the frame (a ward page ships its ward and the wards around it, not all 65), ward adjacency from shared boundary vertices, county and constituency edges, label positions, and the text alternative in words. Tests: `src/lib/map-hero.test.js`.
- **`src/lib/map-layers.js`:** the layer registry with the brief 7.7 fields, the colour scales, the gap state, the geometry sources and the attribution lines. Registered: `ward-outline` and `osm-places`. Choropleths are added here in M2.
- **Heroes now in place:** Home (both counties, with the "Find your ward" picker and the 65-ward list by constituency right under the map, owner decision 8); `/counties/` (both counties); `/counties/kisii/` and `/counties/nyamira/` (that county zoomed, constituency lines, the other county faded); every ward page `/counties/wards/<slug>/` (that ward zoomed, OpenStreetMap places, touching wards faded and named). Place pages keep their hero until M3. `/counties/map/` keeps `AtlasMap` (pan and zoom views; moving it is an M2 job).
- **Sizes (gzipped, measured on the build):** Home hero about 14 KB, `/counties/` 14 KB, Kisii 13 KB, Nyamira 11 KB, ward heroes 2 to 3 KB. All under the 30 KB budget.
- **Not done in M1:** places by type (all points use one Ink symbol; M2); constituency pages (built later: decision #160, below); a real low-end Android and screen-reader pass (to do before M2 ships).

## M2: what was built (29 Nov 2026, decision #151)

- **Honest shading, in code (`src/lib/choropleth.js`):** values are rates; at most four quantile classes (the green-4 scale, Green Deep on top); breaks are rounded for display and every break is in the legend ("3.14% to under 4.27%", the last class "to" the highest ward) with the number of wards in each class; one county per scale (rows from two counties throw, and the registry layers allow the county extent only); a ward with no value is "not yet collected" and a ward under the layer's minimum denominator is "too few to rate", both drawn with the Ink hatch, never zero and never the lowest class. Tests: `src/lib/choropleth.test.js`.
- **Layers:** `voters-share` (share of the county's registered voters per ward; IEBC 2022, official) and `ward-budget-per-voter` (Nyamira FY2025/26 ward-coded budget lines per registered voter, minimum 1,000 voters; Kisii is all "Not yet collected"). Both carry the brief 7.7 fields. Data in `src/lib/choropleth-data.js`.
- **`MapHero`** accepts the choropleth layers with `extent="county"`; the legend, the unit line and the text alternative (highest and lowest three wards) come from the model. **`RateMap.astro`** adds the source line with the evidence label, a note slot and the sortable table (a tiny progressive-enhancement script; the table reads fine without it).
- **Place points by type:** Ink shapes, never hue (triangle school, cross health, diamond place of worship, square market, circle village, centre or other), each in the legend with its count. Places from the places model with coordinates that OSM lacks are added as "other"; nothing is drawn twice. Roads and projects have no coordinates, so they are not drawn.
- **Where:** `/counties/nyamira/money/` (hero: Nyamira per voter; Kisii hatched in a toggle), `/counties/population/` (voters by ward per county). `/counties/map/` got its layer switch later (decision #160, below).
- **Sizes (gzipped hero markup):** 12.4 to 14.2 KB per county hero; ward heroes 3.1 KB. All under 30 KB.
- **Population page:** the census has no ward figures, so the ward maps show registered voters and say so; ward population fields stay null.

## Round 7: constituency pages, the layer switch, place share images (29 Nov 2026, decision #160)

- **Constituency pages:** `src/pages/counties/[county]/[constituency].astro` makes 13 pages (`/counties/nyamira/west-mugirango/`, `/counties/kisii/bobasi/`, ...). Each has the constituency map hero (`MapHero extent="constituency"`), its wards with IEBC code, registered voters (2022, IEBC register) and "public places listed" (Nyamira only; Kisii "Not yet collected"), breadcrumbs Counties / County / Constituency, the county named, a "what is not here yet" note and links to the other constituencies of the same county. It never compares the two counties. `constituencyHref` in `src/lib/hierarchy.js` returns the page address, so ward and place breadcrumbs link to it; the county pages link to it too.
- **Layer switch (`src/components/map/LayerSwitch.astro`, used by `/counties/map/`):** radio buttons and CSS only, so it works without JavaScript; a few lines of script open the layer named in the address (`/counties/map/#voters`). Layers: ward boundaries (both counties, one map), registered voters (one map per county, its own scale), Nyamira budget per voter (Kisii has no map: "Not yet collected"), places by type (one map per county; the `osm-places` layer now also allows the county extent). Each panel shows its key, source, evidence label, "this map in words" and a table (`RateMap` for the two shaded layers). No panning or zoom, one static SVG per layer and county. The old `AtlasMap.astro` (pan, zoom, facilities-per-ward and ward-money views) is no longer used on the page; the file stays in the repository until the owner agrees to delete it.
- **Place share images:** see `docs/PLACE_PHOTOS.md` ("Share images"). `npm run share:places`; place pages use the card as `og:image` only when it exists.
