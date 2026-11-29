# Domains and the two trees

Owner, 28-29 Nov 2026 (decisions #140, #144). Pages, URLs, breadcrumbs, data files, analyses and field forms follow this document. Phases below say what is built and what comes next.

## The domains

Seven domains and four layers (research-led brief, 29 Nov 2026; owner decisions O1 to O21 approved; decision #144). Every page, dataset, content collection, menu label and analysis belongs to **one** domain or layer, and the site makes it obvious which one a reader is in. **The code carries it:** `src/lib/domains.js` is the registry, and `src/lib/domains.test.js` (in `npm test`) fails if a collection in `src/content.config.ts`, a file in `src/data/` or `src/data/living/`, or a path under `src/pages/` has no domain.

### Seven domains

| # | Domain (kicker label) | Purpose | What belongs here | Structure | Review route | Data control |
|---|---|---|---|---|---|---|
| 1 | **Ekegusii language** | Digitise the language | `language` collection, `/gusii/language/` (with `words/`, `grammar/`, `progress/` and the Learn Ekegusii group, `learn/`), `language-meta.json`, living `progress`, the speech-recording and text-share forms | Entries by type (word, proverb, name, grammar note) | Editor, fluent-speaker linguist, Knowledge Council where cultural, consent log | Licensed use only. Voice never in this repo |
| 2 | **People and culture** | Tell the Abagusii story correctly | `/gusii/abagusii/`, `/gusii/archive/`, `/heritage/`; collections `archive`, `oral-history`, `songs`, `traditions`, `food`, `material`, `heritage` | The people tree (section 1); History is a group here | Editor, Knowledge Council (family consent for family entries) | Licensed; clan and family content needs Council approval |
| 3 | **Land and nature knowledge** (Land and nature) | Keep traditional knowledge of plants, trees, seeds, animals | `/gusii/nature/` and its four kind pages (`plants-and-trees`, `seeds-and-farming`, `animals`, `practices`); collections `plants`, `medicine`, `ecology`, `agriculture`, `livestock`; the knowledge-survey form | By kind, never by clan | Knowledge Council plus the traditional-knowledge check | Licensed; Council-gated; Traditional Knowledge Act 2016 and Nagoya rules |
| 4 | **Governance and public services** (Governance and services) | Who governs and what public services exist | `/counties/`, `/counties/wards/`, `/counties/places/`, `/counties/map/`, `/counties/government/offices/`, `/ask/`, `/take-part/`, `/whats-working/`; data `ward-register`, `wards`, `facilities`, `health`, `schools`, `roads`, `towns`, `geo`, `sublocations`, `leaders`, `constitution`, `asks`, `census`, `census-social` (population), `assembly`, living `events`, `new-places`, `now` | Homeland, county, constituency, ward, place (section 2) | Editor, data steward | Sourced public record, licensed for reuse; free to read |
| 5 | **Public money** | What government receives, spends and owes | `/counties/money/` (chooser), `/counties/kisii/money/` (Kisii's county totals since 2013), `/counties/nyamira/money/` (budget, track, revenue, history, contracts), `/counties/nyamira/money/budget-simulator/`; data `money`, `budget-sectors`, `audit`, `contracts`, `wardspend`, `ward-places`, `ngcdf` (labelled national), `fees`, `unit-costs`, `compare` | County, department, programme, ward, project; national funds kept apart | Editor, data steward, second reader | Same as 4 |
| 6 | **Economy and business** (Economy) | How the local economy works | `/counties/nyamira/economy/`, `/counties/nyamira/economy/farming/`; data `teamilk`, living `prices`; market-prices form | By sector or value chain, located by county and ward | Editor, data steward; confidential inputs flagged | Same as 4, except what was given in confidence |
| 7 | **Environment and climate** | Rainfall, rivers, landslides, floods, soil, forests, forecasts | `/counties/environment/` (landing) and `/counties/environment/alerts/` with the `alerts` collection (environment hazards only, owner decision O3); the rainfall and forecast and landslide and flood pages are planned. Map layers `rainfall-vs-normal`, `river-levels`, `landslide-prone-wards` (not yet collected) | By measure, located by county and ward | Editor, data steward; alerts need a named duty editor | Same as 4; third-party official sources keep their own terms |

### Four layers (not domains)

| Layer | What it is | Rule |
|---|---|---|
| **Stories** | `/stories/videos/`, `/stories/explainers/`, `/fact-check/`, `/stories/number-of-the-week/`, `/people/`; collections `stories`, `explainers`, `factchecks`, `numbers`, `people`; living `videos` | Every item is tagged with the one domain it is about and links to that domain's pages |
| **Contribute** | `/about/contribute/`, `/about/contribute/share/`, `/about/contribute/report/` | Each contribution routes to its domain and that domain's consent and review rules |
| **Trust and about** | `/about/*`, `/api/`, `/files/`, `/review/` (internal, noindex); `corrections`, `funders`, `impact`, `nav-labels`, `illustrations`, `vocabulary` data | Says plainly which data is free to read and which is licensed |
| **Calendar** | Public participation sittings, assembly sessions, market days; ceremonies only with Council approval. Built: Home block "Coming up" and `/calendar/` (decision #156) | Each item is tagged with its one domain |

The home page, search and 404 belong to no domain (`site` in the registry). History is a group in domain 2 (not a domain); Learn Ekegusii is a group in domain 1 (built: `/gusii/language/learn/`); Land and nature is a group in domain 3 (built: `/gusii/nature/`, never mapped, entries only with Council approval, `docs/NATURE_ENTRIES.md`); Population is a group in domain 4; National government and Elections are pages in Government.

### How domains are kept apart

1. **One home per item.** A page that touches two (a ward's farm-gate prices, a clinic built from a county budget) lives in its main domain and links to the other; it never mixes their figures.
2. **Never mix the money.** Public money never adds to, or is compared with, business, household or national figures unless the same source and year allow it. Kisii and Nyamira are never added together.
3. **Farming splits by purpose.** Indigenous seeds and husbandry knowledge are 3; produce, prices and cooperatives are 6; agriculture budgets are 5; extension offices are 4.
4. **Rain splits the same way.** Measured rainfall, river levels and forecasts are 7; traditional weather knowledge is 3 and is never mixed into 7's figures.
5. **The two trees stay separate.** The people tree (2) and the land tree (4 to 7) are not linked, and clans are never mapped. Domain 3 is never organised by clan.
6. **Each domain keeps its own review route and data control** (table above), shown as a "Licensed use" or "Sourced public record, licensed for reuse" line at the foot of each page.
7. **Readers always know where they are:** the menu, the kicker label and the breadcrumbs name the domain, within brand v5 (a label, not a hue).
8. **Every new page, collection or data file is added to `src/lib/domains.js` in the same change**, and copy follows `src/data/vocabulary.json` (checked by `scripts/check-vocabulary.mjs`).

### Clan groups are shown, not hidden (owner, 29 Nov 2026)

The people tree is Abagusii, clan group, clan, lineage or branch, family (homestead), with the levels configurable. The seven clan groups appear as the sources give them (Kitutu, North Mugirango, South Mugirango, Majoge, Wanjare, Bassi, Nyaribari), each with its citation, and a visible note that the names, the count (sources say six or seven) and the spellings are being confirmed with elders and the Kisii University linguists. No details about any group or clan until the Knowledge Council approves. Never rank them; never map them.

### The menu (owner, 29 Nov 2026; built in `src/nav.js`, decision #145)

**Gusii · Counties · Stories · About.** Phone tab bar: Home · Gusii · Counties · Stories · About.

| Menu section | Groups (domain) |
|---|---|
| **Gusii** | Language (1) · People and culture (2) · Land and nature (3) |
| **Counties** | The counties (4) · Services and places (4) · Government (4) · Public money (5) · Economy (6) · Environment and climate (7) |
| **Stories** | The Stories layer |
| **About** | Gusii Daily and Trust, with Contribute |

`src/nav.js` is hand-written with the new addresses. Each group carries its domain, and `src/nav.test.js` fails if a group, its domain or a page label differs from `nav` in the registry, if an address appears twice, or if Counties does not have its six groups. A one-page group is shown without a heading; Stories is flat until People has two pages. The header is a Signal Green bar with Ink text and an Ink underline on the active section; breadcrumbs use the menu's own section and group names (`menuCrumbs` in `src/nav.js`), and the land chain (Counties / County / Constituency / Ward / Place) stays in `src/lib/hierarchy.js`.

## 1. People: Gusii comes first

| Level | What it is | What it holds | Who checks it |
|---|---|---|---|
| **Abagusii** | The people as a whole | History, language (Ekegusii), shared customs | Editors, with sources |
| **Clan group** | A large grouping of clans, as the sources name them (seven: Kitutu, North Mugirango, South Mugirango, Majoge, Wanjare, Bassi, Nyaribari; some sources say six). **Shown**, with citations and a "to confirm" note | The name and citation only, until approved | **Knowledge Council** |
| **Clan** | A clan of the Abagusii | Its name, origin and history, traits, totem, tales | **Knowledge Council** (sensitive) |
| **Lineage or branch** | One flexible level below a clan (sources say lineage; some say sub-clan) | The same fields | Knowledge Council |
| **Family (homestead)** | A family and its home | Family histories and lineages, elders' accounts | Knowledge Council; the family's consent |

The levels are configurable data (`src/data/people-tree.json`, decision #152), not hard-wired. Clan groups are listed alphabetically, never ranked, never mapped. See `docs/PEOPLE_TREE.md`.

Rules for the people tree:

- **Nothing is written about a clan, sub-clan or family until elders supply and check it.** The structure can exist empty; the content cannot be guessed, inferred or machine-written.
- **Every entry is `council` sensitivity** (the same tier as medicinal and seed knowledge in `gusii-ai`): published only with a Knowledge Council approval reference.
- **No ranking or comparing clans.** No "largest", "oldest" or "most important". Totems are described as the clan's own account, never used as a brand mark or decoration.
- **Names in Ekegusii are spelled as the elders and the linguists confirm**, never machine-translated.
- **Living people are not profiled.** Family histories need the family's consent.

## 2. Land and governance: Places and Money

| Level | What it is | Key | Source |
|---|---|---|---|
| **Gusii homeland** | The two counties together | — | — |
| **County** | Kisii, Nyamira | `county` (`kisii`, `nyamira`) | `src/county.js` |
| **Constituency** | The sub-county units (IEBC) | `constituency` | IEBC register |
| **Ward** | County assembly wards | ward slug | `src/data/ward-register.json` (built from the IEBC register; never edit by hand) |
| **Location, sub-location** | National government administration (chiefs, sub-chiefs) | as published | Administration pages |
| **Village** | Where people live | as recorded | Field visits, with care |
| **Place** | A clinic, school, road, market, water point or project | place id (`nym-f0001`) | Facility registers, field checks |

Money follows the same tree: **county → department → programme → ward → project**. Every figure carries its county.

Rules for the land tree:

- **Every record carries its full chain:** county, constituency, ward (and place where it applies). A record without a county is invalid.
- **Kisii and Nyamira are shown the same way.** Where one county's data has not been collected yet, say so on the page ("not yet collected for Kisii"); never let Nyamira stand in for "the county".
- **Never add or compare the two counties' figures** unless both come from the same source and year.
- **"The county" only when the county is already named** in the same view; otherwise name it.

## The two trees are separate

Clans and villages are **not** directly related (owner, 29 Nov 2026): a village is a place on the land tree, and the people tree runs clan → sub-clan → family. A family lives somewhere, but the site does not map clans or families onto villages or wards. Any link between a family and a place (for example a family history that names where it settled) appears only inside that family's own approved entry, with the family's consent and Knowledge Council approval, and never to rank or single out a clan. How Abagusii kinship is actually organised (the levels below the clan, and their Ekegusii names) is being researched and confirmed with elders and the Kisii University linguists before phase 4 is built.

## How this shows on the site

- **Gusii section:** Abagusii → Clans → a clan → its sub-clans → families (once approved content exists).
- **Places section:** Counties (`/counties/`) → a county → its constituencies (`/counties/<county>/<constituency-slug>/`, decision #160) and wards → a ward → its places.
- **Money section:** per county, down to the ward's allocations and projects.
- **Breadcrumbs follow the tree**, so a reader always sees where they are: `Counties / Nyamira County / West Mugirango / Bogichora Ward / Ensoko Primary School` (built by `chainFor` in `src/lib/hierarchy.js`; the JSON-LD BreadcrumbList uses the same chain).
- **Field forms** (Kobo) record the county and ward codes on every submission.

## Addresses (decision #146)

Rules: the first segment is the section (`/gusii/`, `/counties/`, `/stories/`, `/about/`; `/search/` and `/review/` stay); lowercase, hyphens, English words; **a page that holds one county's figures lives under that county** (`/counties/nyamira/...`), a page that covers both counties on one page uses the shared path; records use their stable id or ward slug; one page, one address, one canonical tag. Every old address returns a permanent (301) redirect in one hop (`redirects.json`, `redirect-patterns.json`, `scripts/redirect-rules.js`; the build writes `dist/_redirects`).

| Old | New |
|---|---|
| `/community/` and below | `/gusii/`, `/gusii/abagusii/`, `/gusii/archive/`, `/gusii/language/` (+ `words/`, `grammar/`, `progress/`) |
| `/community/share/`, `/contribute/` | `/about/contribute/share/`, `/about/contribute/` |
| `/report/`, `/report/clinic/` | `/about/contribute/report/`, `/about/contribute/report/clinic/` |
| `/about/data/` | `/about/licences/` |
| `/ward/`, `/ward/<slug>/`, `/ward/<slug>/sheet/` (65 + 20 pages, both counties) | `/counties/wards/`, `/counties/wards/<slug>/`, `/counties/wards/<slug>/sheet/` |
| `/place/<id>/` (686) | `/counties/places/<id>/` |
| `/map/` | `/counties/map/` |
| `/map/health/`, `/map/education/` (Nyamira figures) | `/counties/nyamira/health/`, `/counties/nyamira/schools/` |
| `/administration/`, `/administration/duties/` | `/counties/government/offices/`, `/counties/government/how-governed/` |
| `/money/` | `/counties/nyamira/money/` (`/counties/money/` is the county chooser) |
| `/money/2025-26/`, `.../departments/`, `.../departments/<vote>/`, `.../<vote>/<programme>/` (111 pages) | the same under `/counties/nyamira/money/` |
| `/money/track/`, `/money/revenue/`, `/money/history/`, `/money/contracts/` | `/counties/nyamira/money/spending/`, `revenue/`, `budget-history/`, `contracts/` |
| `/tools/budget-simulator/` | `/counties/nyamira/money/budget-simulator/` |
| `/money/economy/`, `/money/farming/` | `/counties/nyamira/economy/`, `/counties/nyamira/economy/farming/` |
| `/watch/`, `/watch/<id>/` | `/stories/videos/`, `/stories/videos/<id>/` |
| `/explainers/<slug>/`, `/number-of-the-week/` (and their `rss.xml`) | `/stories/explainers/<slug>/`, `/stories/number-of-the-week/` |

**Pages that cover both counties (decision #161):** `/counties/money/` (chooser), `/counties/government/offices/` (one section per county, Kisii first), `/counties/health/` and `/counties/schools/` (hubs, each county with its own count and source), `/counties/wards/`, `/counties/places/`, `/counties/population/`, `/counties/map/`. Kisii has its own `/counties/kisii/money/` (county totals since FY2013/14), `/counties/kisii/health/` and `/counties/kisii/schools/`. **Still Nyamira only:** department and programme budgets, spending, revenue, audit, contracts and NG-CDF, the budget simulator, tea and milk, farming and the economy pages; each says so where a Kisii reader would look for it.

Unchanged: `/`, `/about/` and its Gusii Daily and Trust pages, `/counties/`, `/counties/kisii/`, `/counties/nyamira/`, `/search/`, `/review/*`, `/api/*`, `/files/*`. Cut pages (`/alerts/`, `/ask/`, `/take-part/submission/`, `/whats-working/`, `/people/`, `/heritage/`, `/fact-check/`) have source files but are redirected and unbuilt (`planned` in `src/config.js`). Older legacy addresses (`/facility/`, `/projects/`, `/road/`, `/tracker/`, `/data/`, `/embed/`, `/constitution/`, ...) redirect straight to the new address.

## Phases

| Phase | What | Status |
|---|---|---|
| 1 | Lean footer; the Counties hub (`/counties/`) with Kisii and Nyamira under it; this document and the rewritten project brief | In progress (decision #140) |
| 2 | Wording sweep: name the county wherever it matters, show both counties the same way, say plainly where Kisii data is missing | Next |
| 3 | The land chain in the data and breadcrumbs: county → constituency → ward → place on every record and page; Kobo forms carry the codes | **Done (decision #141):** `src/lib/hierarchy.js` and the chain check in `scripts/data-integrity.test.js` (no record failed); breadcrumbs on ward, place and county pages and in the JSON-LD; the Kobo forms (place visit, road check, market prices, knowledge survey, speech recording) ask county → constituency → ward from the register; `scripts/living/sync.mjs` refuses mismatches and derives the chain for ward-only records (`chain_derived: true`) |
| 4 | The people structure: clans, sub-clans and families as an empty, council-gated framework, ready for elders' content; levels confirmed by research and elders first | Planned |
| 5 | The map as every page's hero: see `MAP_HERO.md` (phases M1-M4) | Planned |
