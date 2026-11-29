# Gusii Daily: project brief and vision

Read this first. It says what Gusii Daily is, who it is for, how its knowledge is organised and where it is going. The rules, data and decisions behind the code are in the other docs in this folder. Rewritten 28 Nov 2026 for the Gusii Daily mandate (decisions #132, #139, #140); the Nyamira Daily brief it replaces is in Git history.

## In one sentence

Gusii Daily is the Abagusii community's living record of language, land and public life, built in public with the community.

## What "Gusii Daily" means

- **Gusii:** the Abagusii people, their language Ekegusii, and their homeland across **Kisii and Nyamira counties**, with speakers in Nairobi and the diaspora.
- **Daily:** forever. An everyday, enduring keeper of the community's knowledge. It is not a news brand.

## The vision

1. **Keep the community's knowledge.** Digitise the Ekegusii language and Abagusii culture: words, proverbs, names, clans and their histories, seeds, trees and medicinal knowledge, with the consent of the people who hold it.
2. **Build the Gusii AI with that knowledge, in public.** An AI that can speak, translate and caption Ekegusii properly, trained only on data its speakers agreed to give. The language and culture data is strictly controlled: no free data, access only by licence (the `gusii-ai` repository holds that code; this website never holds voice or restricted data).
3. **Keep the civic record.** Every public place and its condition, ward by ward; county budgets and spending; assembly sessions and public participation; how the local economy works. Every figure with a source and an evidence label.
4. **Be a model others can repeat** for other Kenyan and African languages.

YouTube is the biggest channel: episodes built on the datasets (the meaning of a word, a clan's story, a ward's budget), in English or Ekegusii with clear captions. Every episode should also produce consented, aligned speech and text.

## How knowledge is organised: two hierarchies

Everything on the site belongs to one of two trees. Full detail, including how each level is collected and shown: `HIERARCHY.md`.

```
PEOPLE: Gusii comes first                     LAND AND GOVERNANCE: Places and Money
Abagusii                                      Gusii homeland
 └─ Clans                                      └─ Counties: Kisii, Nyamira
     └─ Sub-clans                                  └─ Constituencies
         └─ Families                                   └─ Wards
             (traits, totems, tales, names,                └─ Places: clinics, schools, roads, markets
              history: Knowledge Council review)    Money: county → department → programme → ward → project
```

**The two trees are separate.** Clans and villages are not directly related: a village is a place on the land tree; the people tree runs clan → sub-clan → family. A family's link to a place appears only in its own approved entry, with consent. The exact kinship levels and their Ekegusii names are confirmed with elders and linguists before they are built (`HIERARCHY.md`).

## Who it is for

- **The Abagusii** of Kisii and Nyamira, in Nairobi and the diaspora: mostly young, on low-cost Android phones and expensive data, sharing on WhatsApp. Many speak Ekegusii and Kiswahili at home.
- **Our viewers on YouTube and WhatsApp**, who follow an episode to its sources.
- **Partners:** universities, schools, researchers, journalists, civil society, funders and language-technology companies.

## What it is not

- **Not a news site.** No breaking news or hot takes.
- **Not partisan.** It does not support or oppose any party, candidate or official, and it does not profile politicians. Administration pages list who holds each seat, for information only.
- **Not the county government**, and it must never look official.
- **Not an accusation engine.** Projects that raise questions are shown as questions to ask (`EDITORIAL_RULES.md`).
- **Not one county.** Kisii and Nyamira are shown the same way; where one county's data has not been collected yet, the page says so.

## Rules that hold everything up

- Every figure has a source, a date and an evidence label (verified, audit, official claim, unverified; the internal key stays `official`, only the visible text reads "Official claim"). Corrections are made openly.
- One number, one plain sentence and one label first; the detail one tap deeper.
- County money, national money and household income are never added together; Kisii and Nyamira figures are never added or compared without the same source and year.
- Culture and language: consent before recording; withdrawal respected; clan, medicinal and seed knowledge go through the Knowledge Council; no Ekegusii is ever machine-translated or guessed.
- The look: the v5 brand (`BRAND_BRIEF.md`).

## Structure of the site

| Section | What it answers |
|---|---|
| **Gusii** | The people: the Ekegusii language database, the Abagusii, clans and sub-clans, the culture archive, heritage, and the progress of the Gusii AI |
| **Places** | The land: the counties, their constituencies and wards, every public place and its condition, who holds each office, alerts |
| **Money** | County budgets and spending, revenue, contracts, the economy and farming, per county and down to the ward |
| **Stories** | Videos, explainers, fact checks and the number of the week, each with its sources |
| **About** | Who we are, how we work, contact, open data, rules and privacy, the brand |
| **Contribute** | Every way to add to Gusii Daily |

## Who runs it

Gusii Daily is a product of **Underdawgs Rising Group**, a media tech company (alongside its national budget explainer and The Sportscast), which supplies the developers and data journalists. It is a for-profit venture, editorially independent and non-partisan; any future structure is an internal matter and is not mentioned in public copy. Never describe Gusii Daily as a non-profit, NGO, charity or PBO. (Legal name, confirmed 29 Nov 2026: "Underdawgs Rising Group", no "Limited". Decision #73's spin-out commitment is withdrawn from public copy and recorded here as an internal matter only: no public page mentions non-profit, NGO, charity, PBO, company limited by guarantee or spin-off; see #143.)

## Languages

English is the written backbone. Key pages carry a short Kiswahili summary. Ekegusii labels appear only after a fluent speaker has checked them. Videos use the speaker's language with captions.

## How to work on it

- Setup and commands: `../README.md`. Rules for assistants and developers: `../AGENTS.md`.
- Where we are and what is next: `STATUS.md` (updated at the end of every piece of work) and `ROADMAP.md`. Why things are built the way they are: `DECISIONS.md`.
- The two hierarchies: `HIERARCHY.md`. The brand: `BRAND_BRIEF.md`. Editorial rules: `EDITORIAL_RULES.md`. Data sources: `DATA.md`. Field forms: `../fieldwork/README.md`.
