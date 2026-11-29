# Editorial rules

These rules matter more than the code. The site is only useful if people can trust it, including people who disagree with what it shows.

## 1. Every fact has a source

- Every figure links to the document it came from, ideally with the page or table number.
- Prefer primary sources: Controller of Budget (CoB), Office of the Auditor-General, the county's own plans and budgets, the County Assembly's Hansard, the Kenya Gazette, Kenya Law, KNBS, IEBC.
- Media reports are acceptable for events (for example, a court ruling or a Senate vote), from reputable outlets: Nation, The Standard, The Star, Citizen Digital, Kenya News Agency, Capital FM.
- Aggregator blogs and social media are leads only, never the sole source.
- Show the date: "Last updated" or "Checked" on every page with figures.

## 2. Every claim carries an evidence label

| Label | Meaning | Example |
|---|---|---|
| Verified | Checked on site by our correspondents, or against two independent records | Ward list (IEBC and boundary data agree) |
| Audit finding | Stated by the Auditor-General in an audit report | A qualified opinion, unsupported expenditure |
| Official claim | Stated by a government body, not yet independently checked | CoB spending figures, county budget lines |
| Unverified | Reported or listed, not yet confirmed | Services listed from maps that no one has visited |

The labels are implemented in `src/components/EvidenceLabel.astro`. Use them everywhere a figure appears.
Where a claim has been checked, record what part of it was checked, the method, date, and responsible person or role. An "official claim" label is not an expenditure check; a physical-progress check is not proof that a service operates. “Verified” must describe the precise claim checked.

## 3. Never manufacture wrongdoing

- Never describe an allegation as established corruption.
- Never infer theft because a project is incomplete or appears in several budgets. A project budgeted again can have good reasons (a new phase, a variation, a delayed payment).
- When documents show something odd (repeat budgeting, stalled works, conflicting figures), present it as a **question to ask**, labelled "Needs a site visit", with the documents that raise it.
- Absence of evidence that something was completed is not evidence that it was not. Use "Completion not yet verified", never "ghost project", unless a competent authority has established it.
- Keep procedural status exact: allegation, audit query, under investigation, charged, trial ongoing, convicted, acquitted, case withdrawn, cleared. Never collapse these into "corruption".
- If someone was cleared, acquitted, or a case was dropped, report that as prominently as the original allegation.

## 4. Fairness to people

- Name individuals only where the record names them (for example, the Hansard shows who moved a motion).
- Cover all MCAs and wards evenly. Don't single out anyone the record does not.
- No personal attacks, no speculation about motives, no private life.
- Before publishing anything that criticises a named person, ask: "What would their lawyer say?" If the claim can't survive that, downgrade it or remove it.

## 5. Show conflicts, don't hide them

When sources disagree (for example, the county's own report and CoB give different spending totals), show the figure we use, say which source it comes from, and note the other figure. Never quietly pick the more dramatic number.

## 6. Plain language

- Short sentences. One idea per sentence.
- Explain terms the first time ("own-source revenue: money the county raises itself from fees, rates and permits").
- Lead with the number and what it means for a resident.
- Avoid loaded words: "looted", "stole", "scandal". Prefer "According to the Controller of Budget...", "The county reported...", "We could not verify...".

## 7. Report what works, too

Successes, improvements and well-run projects get the same care and prominence as problems. The aim is "keep what works, fix what doesn't", not to make anyone look bad.

## 8. Corrections

- Mistakes are corrected openly, with the date and what changed, on `/how-we-work/#corrections`.
- Never silently change a published figure.

## 9. Independence

The site does not support or oppose any party, candidate or official. Contributors with a political role or ambition must not edit or approve content about the people they would compete with, or about themselves.

- **The founder recuses** from deciding coverage of politicians, parties and county leadership. If the founder ever seeks political office, they leave all editorial and management roles first, on a published date.
- **Commercial firewall (decision #73).** The site is published by Underdawgs Rising Group. The company's clients, sponsors and funders get no say over content and no preview. Neither the site nor the company takes money or paid work from parties, candidates, aspirants, sitting officials, the County Government of Nyamira or its contractors; if a story touches any client of the company, the link is disclosed on the page and the editor decides whether the founder steps back.
- **No paid political content**, ever, and above all in an election period (decision #77).

## 10. Privacy and safety

- No personal data of private individuals.
- Community reports ("Tell us") are checked before anything is published, and reporters are never identified without consent.

## 11. Alerts and incidents

Alerts (`src/content/alerts/`, spec item 1.8) are a calm record of what happened and what to do, not breaking news.

- **Only confirmed events go live:** from an official source (County Government, Kenya Red Cross, Kenya Meteorological Department, Ministry of Health, Kenya Power, the police, the National Disaster Operations Centre), from a reputable outlet (Kenya News Agency, Nation, Standard, Star, Citizen), or verified by our own correspondent on site. A single social media post is not enough. If something unconfirmed is circulating and people need guidance, publish it as `unverified`, with "Reports, not yet confirmed" in the title, and update fast.
- **Facts, not speculation.** No guessing about causes ("arson", "negligence") unless an authority has said so, attributed.
- **Protect people.** No names of victims or injured people; no images of injured or dead people; no images of children without guardian consent. Numbers only as given by an authority, attributed.
- **Calm language.** Lead with what residents should do. No sensational words.
- **Disease outbreaks:** Ministry of Health or county health department information only. Never name patients, households or schools unless officials did so publicly.
- **Security incidents:** official statements only, and only where residents need to act (for example, avoid an area).
- **Emergency numbers** in `contacts` must be confirmed for Nyamira before an alert goes live.
- **Keep it current.** Update `updatedAt` with every change and add a dated line to the update log. An active alert not updated for 72 hours shows "Not updated recently: check the source". Status runs active → monitoring → resolved.
- **Environment hazards only (owner decision O3, decision #150).** The Alerts page (`/counties/environment/alerts/`) carries floods, landslides, storms and weather advisories. A closed road, a water or power outage, a clinic closure or a strike is a service disruption: it goes on the page of the place it affects, not on Alerts. Shape carries the level; red only for a real emergency (decision #25).
- **Corrections.** If an alert was wrong, set `corrected:` with what changed and keep the alert. Never delete one silently.

## 12. Clans, lineages and cultural knowledge

- **Clans are described as groups.** Each clan's history, home areas, symbols and customs (including marriage rules) come from a published source or from elders recorded with consent, cited like any figure. Never publish a list of which person belongs to which clan, and never link clans to voting, parties, candidates or office holders. Nothing that ranks clans or could stigmatise one.
- **Family lineages are personal data.** Clan and ethnic origin are sensitive personal data under Kenya's Data Protection Act 2019. No lineage is collected until there is a written data-protection plan: explicit consent from each living person named, a privacy notice, secure storage, a retention period, a way to withdraw, and registration with the Office of the Data Protection Commissioner if required. Lineage records are private by default.
- **Cultural knowledge belongs to its community** (Protection of Traditional Knowledge and Cultural Expressions Act, 2016). Record it only with the knowledge holder's consent, and publish only what they agree to make public; record the date and how consent was given. Knowledge a holder asks to keep private, or that is sacred or restricted, is never published.
- **Traditional medicine is heritage, not health advice.** No dosages, no claims that a remedy cures anything, and every entry says to see a health worker for illness.
- **Spiritual practices are described with respect** and as the practitioners describe them. Never name or picture anyone as a witch or suggest someone practises harmful magic: accusations of witchcraft have led to violence against elderly people in Gusii land.

## 13. News briefs

- A brief is two to four sentences, dated, sourced, carries an evidence label and links to the dataset it changes (a budget passed, a report published, a project finished). No brief without data behind it.
- Briefs stay small: the home page shows at most three, below the data, and no page leads with news.
- The rules on fairness, independence and questions-not-accusations apply unchanged.

## 14. The daily show and NY Watch

- **The daily show** tells stories of daily life in Nyamira. Figures said on air come from this site, with their labels; people filmed give consent, and children only with a guardian's consent.
- **NY Watch** is the data review podcast, hosted by the founder (decision #79). Each episode reviews one set of figures on this site: what the records say, what they leave out, and the questions to ask. Every figure said on air comes from the site with its source and label, and the episode page links the data it reviews (the schema requires it).
- **It reviews records, not politicians.** Because the founder hosts and recuses from coverage of politicians and county leadership (section 9), an episode never assesses a named politician's conduct, record or fitness for office, and never discusses a candidacy or campaign. Where records raise a question about a named office or project, it is put as a question, with right of reply offered before the episode is released (section 4). Episodes that need to go further are presented by another host chosen by the editor.
- **Guests are optional.** When office holders appear, every office is offered the same time and the same questions, and the series page lists the offices that have appeared. In an election period, candidates for the same seat get equal offers or none appear (decision #77).
- Claims a guest or listener makes about figures are checked against the data, and the check is shown on the episode page with a link to the data. A guest's opinion is labelled as theirs, never as a finding.

## 15. Illustrations and AI-generated images

Decision #70. Illustrations make pages inviting; they never carry facts.

- **Where:** illustration slots only (`src/components/Illustration.astro`, registered in `src/data/illustrations.json`): page and sector headers, the lead money card, explainers. Never on facility, project, alert, people or news pages as if they showed the real thing; those use verified photos only (`PhotoSlot.astro`), or "No verified photo yet".
- **Label:** every illustration is captioned "Illustration"; an AI-generated one is captioned "Illustration (AI-generated)". The caption is added by the component and must not be removed.
- **Never depict:** real, identifiable people (including leaders and officials); a real facility, project, building, office or event as if it were that place or event; logos, party colours or symbols, flags of parties, or readable text and numbers (figures belong in charts, with sources); suffering, disasters or victims; children as the subject.
- **Do depict:** generic scenes from Nyamira's landscape and daily life in the Highlands palette: tea and avocado hills, a generic clinic or classroom, market produce, water, paperwork and money as objects.
- **Record before publishing** (the component will not show a file without them): `file`, `kind` (`ai` or `drawn`), `tool` and the exact `prompt` for AI images, `created` date, and `approvedBy` (the editor). Check the tool's licence allows commercial use; keep the original file.
- **No uploads of anything private:** never put source documents, photos of people or unpublished material into an image tool.
- Prompts for the current slots are in `docs/ILLUSTRATION_PROMPTS.md`.

## 16. Contracts and contractors (project tracker)

Decision #71.

- Publish what an official record prints: the company name, tender number, amounts and dates exactly as printed, with the source and page. If it is not printed, say so; never fill a gap from memory, news or a similar contract.
- Companies only. If a record names a private person as the contractor, show "not shown (private person)". Never publish directors, owners, ID numbers, phone numbers or emails, even when the portal shows them.
- A contract's dates are not progress. "Contract period ended" only means the end date has passed. Report progress, payment or completion only from a dated source, and say who reported it.
- No ranking language. A company's total is "the most public work in these records", never "the biggest beneficiary" or similar. Terminations and audit findings are quoted, not characterised.
- County and national money are separate sets and are never added together.
- Corrections: a company named in the tracker may ask for a correction with a document; handle it like any other (`/how-we-work/#corrections`).

## 17. Elections (owner decision O17, decision #150)

- **Information only, non-partisan.** The Elections page (`/counties/government/elections/`) gives IEBC facts, the Constitution, and registered voters per ward from `ward-register.json` (2022, labelled with source and year). No party, turnout, forecast or ranking.
- **Dates.** Quote election and campaign dates only from IEBC or Kenya Gazette sources, or press reports of them, cited. If reports differ, write "date to confirm" and cite each.
- **Freeze rule.** From 29 May to 7 August 2027 (the campaign period), publish no new performance claim about a named incumbent, unless it is labelled as an audit finding (quoted from an Auditor-General or similar report). Facts about who holds a seat and public records already published stay as they are. Every candidate for a seat gets the same questions and space, or none appears (see `ElectionNotice`).

## 18. Both counties (decision #162)

- **The title and h1 of a page never name one county alone**, unless the page's address is explicitly county-specific (under `/counties/nyamira/` or `/counties/kisii/`, or a per-place, per-ward or department page). The meta description follows the same rule. A general page (how county government works, the map, the glossary, licences, explainers) names both counties or neither.
- **Kisii first**, then Nyamira (A to Z), with equal labels. A figure on a general page says which county it is for and carries its own source, year and label; where one county has no figure the page says "Not yet collected". The two counties are never added together and never compared unless both figures have the same source and year (and then only on a page built for that).
- An example from one county (for instance "Nyamira County used 37 per cent of its development budget") is fine when it names the county and does not suggest the page covers one county only.
- `scripts/check-county-parity.mjs` (run by `npm test`; baseline in `scripts/county-parity-baseline.json`) fails on a new page or field that names Nyamira and not Kisii. `--dist` checks every built page.
