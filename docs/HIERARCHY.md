# Three domains, two trees

Owner, 28-29 Nov 2026 (decision #140). Pages, URLs, breadcrumbs, data files, analyses and field forms follow this document. Phases below say what is built and what comes next.

## The three domains

Every page, dataset, menu label and analysis belongs to **one** domain, and the site makes it obvious which one a reader is in.

| Domain | Purpose | What belongs here | Structure |
|---|---|---|---|
| **People and culture** | Tell the Abagusii story correctly | Ekegusii language, the Abagusii, clans and their histories, customs, heritage, traditional knowledge (seeds, trees, medicinal practices), the Gusii AI's progress | The people tree (section 1) |
| **Governance and public services** | Civic data: what government does, owns and spends | Counties and their administration, offices, county assemblies and public participation, public places and their condition, county budgets, spending, revenue, contracts, alerts | The land tree (section 2); public money county → department → programme → ward → project |
| **Economy and business** | How the local economy works, to inform business activity | Markets and prices, farming as a business (tea, milk, value chains, cooperatives), trade, businesses and jobs, household income, business initiatives | By sector or value chain, located by county and ward where relevant |

- **Public money is governance; private money and trade are economy.** County budgets never mix with business or household figures.
- **Farming splits by purpose:** indigenous seeds and farming knowledge are culture; produce, prices and cooperatives are economy; agriculture department budgets are governance.
- **Stories, Contribute and About serve all three** and say which domain each item belongs to.
- The final menu, labels and page mapping for the three domains come from the research-led marketing brief (`reports/Gusii Daily marketing brief prompt.md` in the owner's workspace).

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
