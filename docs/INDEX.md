# Docs index

Every document in `docs/`, grouped by topic. Status is one of: **current** (matches the code and the owner's decisions), **draft** (a plan or working note not yet final), **stale** (probably out of date, check before relying on it; the reason is given), **superseded** (replaced by a later document, kept for history). Nothing is deleted. A test (`scripts/docs-index.test.js`) fails if a file in `docs/` is missing from this index.

Owner roles: Owner (the founder), Editor (content and language), Engineer (whoever maintains the code), Data lead (data intake and the civic database), Field lead (Kobo forms and field work), Counsel (Kenyan legal review).

## Start here: status, decisions and direction

| Doc | Purpose | Owner role | Status |
|---|---|---|---|
| [INDEX.md](INDEX.md) | This index of every doc. | Engineer | current |
| [STATUS.md](STATUS.md) | The handover: what is built, what is next, branch notes. | Engineer | current |
| [STATUS_ARCHIVE.md](STATUS_ARCHIVE.md) | Earlier handover notes moved out of STATUS.md on 31 Oct 2026; branch notes are historical. | Engineer | superseded |
| [DECISIONS.md](DECISIONS.md) | Index of the numbered decisions log, with a link to each record. | Owner | current |
| [decisions/](decisions/) | One short record per decision (`NNN-title.md`) plus the manifest that proves the split was lossless. | Owner | current |
| [PROJECT_BRIEF.md](PROJECT_BRIEF.md) | Project brief and vision for Gusii Daily. | Owner | current |
| [ROADMAP.md](ROADMAP.md) | Roadmap as of 16 Nov 2026, after the refocus; later work is in STATUS.md. | Owner | stale |
| [refocus/PLAN.md](refocus/PLAN.md) | The approved plan to refocus on the map and the money (decision #110). | Owner | current |
| [strategy/GM_PLAN.md](strategy/GM_PLAN.md) | The general manager's plan. | Owner | draft |
| [OPERATIONS.md](OPERATIONS.md) | Editorial operations guide. | Editor | current |
| [RUNBOOK.md](RUNBOOK.md) | Team runbook: the review queue, field visits, coordinate review, consent withdrawal, Kobo form changes and releases (decision #167). | Engineer | current |
| [BUILD_STATUS.md](BUILD_STATUS.md) | Handoff for ND-01 project-status aggregation written 25 Oct 2026; says a correction was uncommitted at the time. | Engineer | stale |
| [RELIABILITY_REVAMP_REGISTER.md](RELIABILITY_REVAMP_REGISTER.md) | Register of the reliability revamp items (ND-01 onward) and their state. | Engineer | current |
| [PROJECT_DATE_AUDIT.md](PROJECT_DATE_AUDIT.md) | Audit of project progress observation dates. | Data lead | current |

## Plans and specs (the main site)

| Doc | Purpose | Owner role | Status |
|---|---|---|---|
| [EXPANSION_SPEC.md](EXPANSION_SPEC.md) | Build plan for the expansion and alerts; written before the 16 Nov refocus that retired NY Watch and cut pages. | Owner | stale |
| [overhaul/PLAN.md](overhaul/PLAN.md) | Overhaul 2: About, Contact, Careers, Partners and Community; pre-refocus plan. | Owner | stale |
| [overhaul/PLAN-3.md](overhaul/PLAN-3.md) | Overhaul 3: the fact source built around the reader's ward; marked "plan, not built" and pre-refocus. | Owner | stale |
| [NAV_INVENTORY.md](NAV_INVENTORY.md) | Navigation inventory and proposed structure (27 Nov 2026), a working document. | Editor | draft |
| [HIERARCHY.md](HIERARCHY.md) | Domains and the two trees used to organise content. | Editor | current |
| [MAP_HERO.md](MAP_HERO.md) | The map as every page's hero, phase by phase. | Engineer | current |
| [POST_LAUNCH_MENU_CHECK.md](POST_LAUNCH_MENU_CHECK.md) | Menu check for the first four weeks after launch. | Editor | current |
| [CONTRIBUTE_RETURN.md](CONTRIBUTE_RETURN.md) | What has to be true before the Contribute button returns. | Owner | current |
| [BRAND_BRIEF.md](BRAND_BRIEF.md) | Brand brief for Gusii Daily. | Owner | current |
| [ILLUSTRATION_PROMPTS.md](ILLUSTRATION_PROMPTS.md) | Prompts for the AI-assisted illustrations (decision #70). | Editor | current |
| [INTEGRATIONS.md](INTEGRATIONS.md) | Open-source tools and integrations the site uses or considered. | Engineer | current |
| [strategy/OPEN_SOURCE_TOOLS.md](strategy/OPEN_SOURCE_TOOLS.md) | Open-source tools and standards for Gusii Daily. | Engineer | current |

## Editorial and content

| Doc | Purpose | Owner role | Status |
|---|---|---|---|
| [EDITORIAL_RULES.md](EDITORIAL_RULES.md) | Editorial rules: evidence labels, questions not accusations, consent. | Editor | current |
| [CONTENT_GUIDE.md](CONTENT_GUIDE.md) | How to write the first entries. | Editor | current |
| [REVIEW_ROUTES.md](REVIEW_ROUTES.md) | Review routes and checklists for each kind of content. | Editor | current |
| [EPISODE_SHEETS.md](EPISODE_SHEETS.md) | Episode data sheets for the editor and the owner. | Editor | current |
| [DICTIONARY_PAGES.md](DICTIONARY_PAGES.md) | The Ekegusii dictionary pages. | Editor | current |
| [LANGUAGE_ENTRIES.md](LANGUAGE_ENTRIES.md) | Ekegusii entry and lesson templates (decision #154). | Editor | current |
| [NATURE_ENTRIES.md](NATURE_ENTRIES.md) | Land and nature entry templates (decision #154). | Editor | current |
| [PEOPLE_TREE.md](PEOPLE_TREE.md) | The people tree (decision #152). | Editor | current |
| [KNOWLEDGE_BASE.md](KNOWLEDGE_BASE.md) | The Abagusii Cultural Knowledge Base. | Editor | current |
| [KNOWLEDGE_COUNCIL_PACK.md](KNOWLEDGE_COUNCIL_PACK.md) | Pack to seat the Knowledge Council. | Owner | draft |
| [PLACE_PHOTOS.md](PLACE_PHOTOS.md) | Place photos: review checklist and queue (decision #153). | Editor | current |
| [TEXT_SHARING.md](TEXT_SHARING.md) | Text sharing from the website to the Ekegusii text intake. | Owner | current |
| [ALERTS.md](ALERTS.md) | Assembly alerts: how they are drafted, checked and published. | Editor | current |

## Data, civic database and field work

| Doc | Purpose | Owner role | Status |
|---|---|---|---|
| [DATA.md](DATA.md) | What data we hold, where it comes from and how to refresh it. | Data lead | current |
| [CIVIC_DB.md](CIVIC_DB.md) | Civic database: owner steps. | Data lead | current |
| [FIELD_TO_DATABASE.md](FIELD_TO_DATABASE.md) | From a field visit to a ground-verified record. | Data lead | current |
| [INGEST.md](INGEST.md) | The ingestion agent: PDFs to reviewed rows. | Data lead | current |
| [INTAKE_PLAN.md](INTAKE_PLAN.md) | How community data, field observations and external sources reach the site; last changed 22 Nov 2026, before the Kobo v3 and civic database work. | Data lead | stale |
| [KISII_SOURCES.md](KISII_SOURCES.md) | Kisii County public source register for civic money documents. | Data lead | current |
| [KOBO_V3.md](KOBO_V3.md) | Kobo v3: the helper forms, a field lead's guide. | Field lead | current |
| [COMMUNITY_MAPPING.md](COMMUNITY_MAPPING.md) | The Community Mapping Initiative. | Field lead | current |
| [MAPPING_STRATEGY.md](MAPPING_STRATEGY.md) | Mapping strategy: every facility, every road, every coordinate. | Data lead | current |
| [FACILITY_MAP_ARCHIVE_REGISTER.md](FACILITY_MAP_ARCHIVE_REGISTER.md) | Facility map and archive register. | Data lead | current |
| [CORRECTIONS_SERVICE.md](CORRECTIONS_SERVICE.md) | The corrections review service. | Engineer | current |
| [INTERNAL_CHAT.md](INTERNAL_CHAT.md) | The internal civic assistant, for the team only. | Engineer | current |
| [SAFETY_NETS.md](SAFETY_NETS.md) | The automated checks: secrets scan, dist size guard, npm audit, decisions split and this index. | Engineer | current |
| [prompts/SECURITY_AUDIT.md](prompts/SECURITY_AUDIT.md) | Pre-launch security audit and hardening prompt. | Engineer | current |

## County budget product (Nyamira)

| Doc | Purpose | Owner role | Status |
|---|---|---|---|
| [county-budget/SITEMAP.md](county-budget/SITEMAP.md) | Plan for Nyamira's budget, built on the national model; approved 4 Nov 2026 (decision #105). | Owner | current |
| [county-budget/DATA.md](county-budget/DATA.md) | County data: what is loaded. | Data lead | current |
| [county-budget/USABILITY.md](county-budget/USABILITY.md) | Usability round for the county budget pages. | Editor | current |

## National product (Kenya Budget Explained)

| Doc | Purpose | Owner role | Status |
|---|---|---|---|
| [national/README.md](national/README.md) | How to run Kenya Budget Explained. | Engineer | current |
| [national/BRIEFS.md](national/BRIEFS.md) | Briefs for the people the product needs before launch. | Owner | current |
| [national/BUDGET_DAY.md](national/BUDGET_DAY.md) | Budget day plan. | Editor | current |
| [national/DATA.md](national/DATA.md) | National data: what is loaded. | Data lead | current |
| [national/DEPLOY.md](national/DEPLOY.md) | Putting Kenya Budget Explained online. | Engineer | current |
| [national/DESIGN.md](national/DESIGN.md) | Design system for Kenya Budget Explained. | Editor | current |
| [national/LAUNCH_CHECKLIST.md](national/LAUNCH_CHECKLIST.md) | Launch checklist. | Owner | current |
| [national/METHODS.md](national/METHODS.md) | How the product works out its numbers. | Data lead | current |
| [national/SITEMAP.md](national/SITEMAP.md) | Sitemap for Kenya Budget Explained. | Editor | current |
| [national/USABILITY.md](national/USABILITY.md) | Usability testing. | Editor | current |
