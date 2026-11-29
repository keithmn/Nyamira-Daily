# Domains and the two trees

Owner, 28-29 Nov 2026 (decision #140). Pages, URLs, breadcrumbs, data files, analyses and field forms follow this document. Phases below say what is built and what comes next.

## The domains

Found by going through the repository (29 Nov 2026): every page, data file, content collection and field form. Every page, dataset, menu label and analysis belongs to **one** domain, and the site makes it obvious which one a reader is in. The owner's starting three (governance, culture, economy) stand; the repository shows three more that need their own rules, plus three layers that serve every domain.

### Six domains

| # | Domain | Purpose | What belongs here (in the repo today) | Structure | Data control |
|---|---|---|---|---|---|
| 1 | **Ekegusii language** | Digitise the language: the core objective and the Gusii AI's data | `language` collection (words, phrases, grammar), `/community/language/`, the progress page, `language-meta.json`, the speech-recording and text-share forms, the `gusii-ai` repository | Entries by type (word, proverb, name, grammar note), linked to speakers only by consent | **Licensed only; no free data.** Voice never in this repo |
| 2 | **People and culture** | Tell the Abagusii story correctly | `/community/abagusii/`, `/community/archive/`, `/heritage/`; collections `archive`, `oral-history`, `songs`, `traditions`, `food`, `material`, `heritage` | The people tree: Abagusii → clans → sub-clans → families (section 1) | Licensed; clan and family content needs Knowledge Council approval |
| 3 | **Land and nature knowledge** | Keep traditional knowledge of plants, trees, seeds and animals | Collections `plants`, `medicine`, `ecology`, `agriculture` (indigenous crops and seed knowledge), `livestock` (traditional husbandry); the knowledge-survey form | By kind (plant, tree, seed, animal, practice), never by clan | Licensed; **council-gated**; medicinal and seed knowledge also falls under the Traditional Knowledge Act 2016 and Nagoya access-and-benefit rules |
| 4 | **Governance and public services** | Civic data: who governs and what public services exist and work | `/counties/`, `/ward/`, `/place/`, `/map/`, `/administration/`, `/alerts/`, `/ask/`, `/take-part/submission/`, `/whats-working/`; data `ward-register`, `wards`, `facilities`, `health`, `schools`, `roads`, `towns`, `geo`, `sublocations`, `leaders`, `constitution`, `asks`, `census`, `census-social`, `assembly`, living `events`, `new-places`, `now`; place-visit and road-check forms | The land tree: homeland → county → constituency → ward → place (section 2) | Open civic record (licence to be set by the owner) |
| 5 | **Public money** | What government receives, spends and owes, and who checks it | `/money/` (budget, track, revenue, history, contracts), `/tools/budget-simulator/`; data `money`, `budget-sectors`, `audit`, `contracts`, `wardspend`, `ward-places`, `ngcdf`, `fees`, `unit-costs`, `reports`, `funders` | county → department → programme → ward → project; national funds (NG-CDF) kept apart and labelled national | Open civic record |
| 6 | **Economy and business** | How the local economy works, to inform business activity | `/money/economy/`, `/money/farming/`; data `teamilk`, living `prices`, `impact`; market-prices form | By sector or value chain (tea, milk, crops, trade), located by county and ward where relevant | Open, except anything a business or person gave us in confidence |

### Three layers that serve every domain (not domains themselves)

| Layer | What it is | Rule |
|---|---|---|
| **Stories** | Videos, explainers, fact checks, the number of the week, people stories (`/watch/`, `/explainers/`, `/fact-check/`, `/number-of-the-week/`, `/people/`; collections `stories`, `explainers`, `factchecks`, `numbers`, `people`) | Every item is tagged with the one domain it is about and links to that domain's pages |
| **Contribute** | Every way in: share words and stories, report a place, prices, volunteer, partner (`/contribute/`, `/community/share/`, `/report/`) | Each contribution type routes to its domain and that domain's consent and review rules |
| **Trust and about** | Who we are, rules, corrections, privacy, data and licences (`/about/data/`), the API, the brand, partners (`/about/*`, `/api/`, `/files/`, `corrections.json`); `/review/` is internal | Shared by all domains; says plainly which data is open and which is licensed |

### How domains are kept apart

1. **One home per item.** Each page, dataset and content entry has one domain. A page that touches two (a ward's farm-gate prices, a clinic built from a county budget) lives in its main domain and links to the other; it never mixes their figures.
2. **Never mix the money.** Public money (domain 5) never adds to, or is compared directly with, business, household or national figures (domain 6, or national funds) unless the same source and year allow it. County figures for Kisii and Nyamira are never added together.
3. **Farming splits by purpose.** Indigenous seeds, crops and husbandry knowledge are domain 3; produce, prices and cooperatives are domain 6; agriculture department budgets are domain 5; extension offices and services are domain 4.
4. **The two trees stay separate.** The people tree (domain 2) and the land tree (domains 4 to 6) are not linked: clans and villages are not directly related. A family's link to a place appears only in its own approved entry. Land-and-nature entries (domain 3) are never organised by clan.
5. **Each domain keeps its own review route.** Language and culture: consent, the linguists, the Knowledge Council. Land and nature: the Knowledge Council and the traditional-knowledge rules. Governance, money and economy: the editor, sources and evidence labels.
6. **Each domain keeps its own data control.** Domains 1 to 3 are licensed only. Domains 4 to 6 are the civic record; the owner sets their data licence (Tier A free for public-interest use, Tier B paid; decision #143).
7. **Readers always know where they are.** The domain shows in the menu, the page's kicker label and the breadcrumbs, within brand v5 (no new colours: a label, not a hue).
8. **The code carries it.** Every content collection, data file and page is mapped to its domain in one registry (to build: `src/lib/domains.js`), and the data checks refuse a new collection or data file without one.

### The menu to test (owner, 29 Nov 2026; not built yet)

**Gusii · Counties · Stories · About.** No Contribute button for now (the Contribute page sits under About). Phone tab bar: Home · Gusii · Counties · Stories · About.

| Menu section | Domains, as groups |
|---|---|
| **Gusii** | 1 Ekegusii language · 2 People and culture · 3 Land and nature knowledge |
| **Counties** | One roof for the land side, with the domains kept apart as groups: The counties · Services and places · Government (4) · Public money (5) · Economy (6) |
| **Stories** | The Stories layer: Watch and read · People |
| **About** | Trust and about, plus Contribute |

Nothing is built from this until the research-led brief (`reports/Gusii Daily marketing brief prompt.md` in the owner's workspace) has tested it, decided the possibly missing domains (history, learning Ekegusii, environment and climate, population, community institutions, national government, elections, Gusii AI and licensing, a calendar) and fixed the secondary navigation.

## 1. People: Gusii comes first

| Level | What it is | What it holds | Who checks it |
|---|---|---|---|
| **Abagusii** | The people as a whole | History, language (Ekegusii), shared customs | Editors, with sources |
| **Clan** | A clan of the Abagusii | Its name, origin and history, traits, totem, tales, places associated with it | **Knowledge Council** (sensitive) |
| **Sub-clan** | A branch of a clan | The same fields, at sub-clan level | Knowledge Council |
| **Family** | A family line within a sub-clan | Family histories and lineages, elders' accounts | Knowledge Council; the family's consent |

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
- **Places section:** Counties (`/counties/`) → a county → its constituencies and wards → a ward → its places.
- **Money section:** per county, down to the ward's allocations and projects.
- **Breadcrumbs follow the tree**, so a reader always sees where they are: `Counties / Nyamira County / West Mugirango / Bogichora Ward / Ensoko Primary School` (built by `chainFor` in `src/lib/hierarchy.js`; the JSON-LD BreadcrumbList uses the same chain).
- **Field forms** (Kobo) record the county and ward codes on every submission.

## Phases

| Phase | What | Status |
|---|---|---|
| 1 | Lean footer; the Counties hub (`/counties/`) with Kisii and Nyamira under it; this document and the rewritten project brief | In progress (decision #140) |
| 2 | Wording sweep: name the county wherever it matters, show both counties the same way, say plainly where Kisii data is missing | Next |
| 3 | The land chain in the data and breadcrumbs: county → constituency → ward → place on every record and page; Kobo forms carry the codes | **Done (decision #141):** `src/lib/hierarchy.js` and the chain check in `scripts/data-integrity.test.js` (no record failed); breadcrumbs on ward, place and county pages and in the JSON-LD; the Kobo forms (place visit, road check, market prices, knowledge survey, speech recording) ask county → constituency → ward from the register; `scripts/living/sync.mjs` refuses mismatches and derives the chain for ward-only records (`chain_derived: true`) |
| 4 | The people structure: clans, sub-clans and families as an empty, council-gated framework, ready for elders' content; levels confirmed by research and elders first | Planned |
| 5 | The map as every page's hero: see `MAP_HERO.md` (phases M1-M4) | Planned |
