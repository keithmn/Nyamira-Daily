# The two hierarchies

Owner, 28 Nov 2026 (decision #140). Everything Gusii Daily collects, shows and analyses belongs to one of two trees. Pages, URLs, breadcrumbs, data files and field forms follow them. Phases below say what is built and what comes next.

## 1. People: Gusii comes first

| Level | What it is | What it holds | Who checks it |
|---|---|---|---|
| **Abagusii** | The people as a whole | History, language (Ekegusii), shared customs | Editors, with sources |
| **Clan** | A clan of the Abagusii | Its name, origin and history, traits, totem, tales, places associated with it | **Knowledge Council** (sensitive) |
| **Sub-clan** | A branch of a clan | The same fields, at sub-clan level | Knowledge Council |
| **Village and family** | Where a sub-clan's people live and their lineages | Village names, family histories, elders' accounts | Knowledge Council; family consent |

Rules for the people tree:

- **Nothing is written about a clan, sub-clan, village or family until elders supply and check it.** The structure can exist empty; the content cannot be guessed, inferred or machine-written.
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

## Where the trees meet: villages

A village belongs to a sub-clan's story and also sits in a ward. Linking the two is useful (whose land, which clinic serves them) but can be sensitive (land and clan history). The link is shown only with Knowledge Council approval and never used to rank or single out a clan.

## How this shows on the site

- **Gusii section:** Abagusii → Clans → a clan → its sub-clans → villages (once approved content exists).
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
| 4 | The people structure: clans, sub-clans and villages as an empty, council-gated framework, ready for elders' content | Planned |
