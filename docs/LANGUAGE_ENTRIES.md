# Ekegusii entry and lesson templates (decision #154)

For the team. Collection: `src/content/language/` (schema in `src/content.config.ts`, rules in `src/lib/language-status.js`). Pages: `/gusii/language/words/` (words, phrases, proverbs, names), `/gusii/language/grammar/` (grammar notes), `/gusii/language/learn/` (the Learn Ekegusii framework). Review route (domain 1): editor, then fluent-speaker linguist, then the Knowledge Council where the entry is cultural, then the consent log. Data control: licensed use only. Voice recordings never go in this repo (audio is a reference only, with consent).

## Rules

- **Nothing is invented.** Never write, guess or machine-translate Ekegusii. Every Ekegusii string comes from a speaker, is checked by a fluent speaker and a linguist, and is marked **to confirm** until the linguist approves it.
- **Status flow:** `submitted` (a speaker gave it) then `reviewed` (a fluent speaker checked meaning, example and spelling) then `approved` (a named linguist checked it against the spelling guide) then `published`. Only `published` entries render, and only with `approvedBy` set, `consentPublish: true`, a `consentRecord` and `withdrawn: false`. The schema refuses `status: published` without `approvedBy`.
- **Consent** is two separate yeses: `consentPublish` (needed to show it) and `consentAiTraining` (optional; only these go in the training export). `consentRecord` says where the signed or recorded consent is kept (a file reference, never the file). A withdrawn entry is never shown or exported.
- **Orthography reference.** The linguists have not yet agreed one spelling guide (`src/data/language-meta.json`: no standardised orthography). Until they do, set `orthography` to the guide the entry follows (for example the source's own spelling, named) and keep the Ekegusii marked to confirm. When the guide is agreed, record its name here and use it in every entry.
- Copy follows `src/data/vocabulary.json`. No Kiswahili summary is added (hidden site-wide).

## Fields (all entry types)

| Field | Required | Notes |
|---|---|---|
| `term` | yes | The Ekegusii text exactly as the speaker gave it. Placeholder in drafts: `to confirm` |
| `category` | yes | One of the schema values (see the five templates below) |
| `translationEn` | yes | English meaning, written by the reviewer with the speaker |
| `translationSw` | no | Kiswahili; mark for a Kenyan Swahili editor |
| `phonetic`, `tonePattern`, `nounClass`, `dialect` | no | As the linguist gives them |
| `usageExample`, `usageTranslationEn` | no | An example from the same speaker |
| `audio` | no | Reference to a consented recording; never the file |
| `credit` | yes (has a default) | Speaker credit, or "Name withheld at the contributor's request" |
| `consentPublish`, `consentAiTraining`, `consentRecord`, `withdrawn` | yes | As above |
| `reviewedBy`, `reviewedOn` | yes | The fluent speaker's initials and the date |
| `status`, `approvedBy`, `approvedOn` | `status` defaults to `submitted` | Linguist's initials and date once approved |
| `orthography` | no | The spelling guide followed |
| `sources` | yes (one at least) | Who gave it, or the book; `name`, optional `url`, `page`, `date` |
| `draft`, `publishAt` | no | `draft: true` hides it from the built site |

## Template 1: word

```md
---
term: "to confirm"
category: noun            # noun | verb | adjective | adverb | pronoun | kinship
nounClass: "to confirm"
translationEn: ""
phonetic: ""
usageExample: ""
usageTranslationEn: ""
credit: "Name withheld at the contributor's request"
consentPublish: false
consentAiTraining: false
consentRecord: "CONSENT-YYYY-NNN"
reviewedBy: ""
reviewedOn: 2026-01-01
status: submitted
approvedBy: ""
orthography: "to confirm"
sources:
  - name: "Speaker, recorded with consent"
draft: true
---
```

## Template 2: phrase (a greeting, a sentence)

Same fields. `category: phrase | greeting | sentence`. The example sentence is the entry itself, so leave `usageExample` empty. Note the register (respectful, intimate, for children) in the body, as the speaker explains it.

## Template 3: proverb

`category: proverb` (or `riddle`). `term` is the proverb as the speaker gave it. `translationEn` is the literal meaning; the body holds the use and the situation, as the speaker explains it. A proverb that touches clan, family or custom also needs Knowledge Council approval (set `consentRecord` to include the Council reference).

## Template 4: name

`category: praise-name | kinship`. A personal or praise name is personal data: consent from the person (or the family) is required, and a living person is never profiled. Clan names follow the people tree (`docs/PEOPLE_TREE.md`), not this collection.

## Template 5: grammar note

`category: grammar`. `term` names the pattern; `translationEn` explains it in plain English; `usageExample` gives one example sentence from a speaker. A linguist must approve every grammar note before it is published.

## Lesson template (Learn Ekegusii)

Lessons are not yet a collection. Draft them in a document first, then build a collection only when approved entries exist.

- **Title and level.** Plain English title; age or class level.
- **Entries.** A list of entry ids. Every id must be `published`. A lesson cites no Ekegusii that is not in an approved entry.
- **Order.** The entry first, then audio (only where the speaker agreed), then English, then the example from the same entry.
- **Credit and review.** Speaker credits, reviewer, linguist and approval date for each entry; the lesson's own reviewer (a fluent-speaker teacher).
- **Partner.** The school or teacher who tried it with pupils, if any, and what they changed.
- **Licence.** Language and culture data is licensed only (`/about/licences/`); a lesson for a school follows the terms agreed with that school.

## Checklist: add an entry

- [ ] Speaker agreed; `consentRecord` filled; `consentAiTraining` set only if separately agreed.
- [ ] `term` came from the speaker; nothing written from memory or by a model.
- [ ] Fluent speaker checked meaning, example and spelling (`reviewedBy`, `reviewedOn`).
- [ ] `orthography` named; Ekegusii still marked to confirm until the linguist approves.
- [ ] Linguist approved (`approvedBy`, `approvedOn`), then `status: published`.
- [ ] Knowledge Council approval recorded if the entry is cultural (proverb, name, custom).
- [ ] No audio file in the repo; `audio` is a reference only.
- [ ] `npm test` passes.
