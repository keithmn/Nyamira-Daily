# Land and nature entry templates (decision #154)

For the team. Domain 3. Collections in `src/content/`: `plants`, `agriculture`, `ecology`, `livestock` (rendered) and `medicine` (never rendered). Rules in `src/lib/nature.js` (tests in `nature.test.js`); schema in `src/content.config.ts`. Pages: `/gusii/nature/` and one page per kind: `plants-and-trees` (plants), `seeds-and-farming` (agriculture except practice and tool), `animals` (ecology and livestock), `practices` (agriculture of kind practice or tool). Review route: Knowledge Council plus the traditional-knowledge check. Data control: licensed use, Council-gated; the Traditional Knowledge Act 2016 and the Nagoya Protocol apply (see `reports/Gusii Daily strategy.md`, the "Traditional knowledge and Nagoya" note).

## Rules (mirroring the people tree, `docs/PEOPLE_TREE.md`)

- **Council-gated.** An entry renders only when `councilStatus: approved`, `approvedRef` is set (form `KC-YYYY-NNN`), `consentPublish: true` with a `consentRecord` (form `CONSENT-YYYY-NNN`), `benefitSharing.status` is `agreed` with a `ref` (or `not-applicable`), `accessLevel` is `public` and `withdrawn` is false. `pending` means it is with the Council and shows nothing. The schema refuses `approved` without `approvedRef`.
- **Medicinal content has its own gate.** A plant's medicinal uses and a breed's folk veterinary treatments render only when `medicinalApprovedRef` is also set (a separate Council reference for that use). The `medicine` collection has no page and renders nowhere. The site never gives health advice; a medicinal record is a cultural record.
- **Never mapped.** No entry has a coordinate, a place or a "where to find it" field. The schema has none, `validateEntry` rejects such field names (lat, lon, coordinates, location, gps, geo, map and similar) and decimal coordinate pairs in any text, and a test fails if an entry file holds one. Habitat and seed-source fields exist in the schema for the Council's records but are never rendered. Do not put a place in the body.
- **Never by clan.** Entries are listed by kind and by name. Domain 3 is never organised by clan, and entries are not linked to the people tree.
- **No plant material.** Gusii Daily records what people say, under consent and the Council process. It does not collect, buy or sell plant material, seeds or extracts (Nagoya: a National Environment Management Authority access permit with prior informed consent would be needed).
- **Ekegusii names** (`nameGuz`) come from the holder and are marked to confirm with the linguists until approved. Never write or machine-translate them. Scientific names are checked by a botanist (`botanistVerified`).
- **Withdrawal.** A holder can withdraw at any time; `withdrawn: true` removes the entry from the site, the search and every export. State plainly that models already trained cannot be undone.
- **Exports.** `src/lib/knowledge.js` applies the same gate to the knowledge export: the Council check for the five land and nature collections, and the medicinal check for `medicine`.
- Copy follows `src/data/vocabulary.json`. No Kiswahili summary (hidden site-wide).

## Fields (all land and nature entries)

| Field | Required | Notes |
|---|---|---|
| `councilStatus` | default `none` | `none`, `pending` or `approved` |
| `approvedRef` | when approved | Council reference `KC-YYYY-NNN` |
| `medicinalApprovedRef` | for medicinal content | Separate Council reference |
| `consentPublish`, `consentRecord` | yes | Where the signed or recorded consent is kept (a reference, never the file) |
| `consentAiTraining` | default false | Separate optional yes |
| `benefitSharing` | default `{ status: none }` | `{ status: agreed, ref: "BS-YYYY-NNN" }` or `{ status: not-applicable }` |
| `accessLevel` | default `public` | `restricted` never shows |
| `credit`, `reviewedBy`, `reviewedOn`, `sources` | yes | Holder credit (or withheld), reviewer, a named source |
| `withdrawn`, `draft`, `publishAt` | no | As elsewhere |

## Templates

Each template is frontmatter for a new file (use `draft: true` until approved). Names in `nameGuz` stay `to confirm` until the linguists approve them.

### Plant or tree (`src/content/plants/`)

```md
---
nameGuz: "to confirm"
nameEn: ""
nameScientific: ""          # botanist-checked
family: ""
uses:                       # a medicinal use renders only with medicinalApprovedRef
  - category: food          # food | construction | ceremony | dye | fibre | tool | shade | boundary | ornamental | spiritual | fuel | fodder | other | medicinal
    description: ""
conservation: unknown
credit: "Name withheld at the holder's request"
consentPublish: false
consentRecord: "CONSENT-YYYY-NNN"
reviewedBy: ""
reviewedOn: 2026-01-01
councilStatus: none
approvedRef: ""
benefitSharing: { status: none }
sources:
  - name: ""
draft: true
---
```

### Seed or crop, or a farming practice (`src/content/agriculture/`)

Fields: `nameGuz`, `nameEn`, `kind` (grain, root, vegetable, fruit, legume, spice, stimulant, practice, tool), `varieties` (names as holders give them), `growingSeason`, `soilPreference`, `storage`, `culturalRole`, then the common fields above. `kind: practice` or `tool` appears on Practices; the rest on Seeds and farming. `seedSource` is a record for the Council and is never shown. Never say where a seed can be found, kept or bought.

### Animal (`src/content/ecology/` for wild animals, `livestock/` for breeds)

Ecology: `nameGuz`, `nameEn`, `nameScientific`, `kind`, `behaviour`, `culturalMeaning`, `proverbs`, `conservation`. Livestock: `animalType`, `characteristics`, `husbandry`, `colourTerms`, `culturalRole`; `veterinary` (folk treatments) renders only with `medicinalApprovedRef`. Leave `habitat` empty or generic; it is not rendered.

### Medicine (`src/content/medicine/`)

Holds the Council's records only. No page. Needs `medicinalApprovedRef` on top of the common gate for the knowledge export, and a safety note. Do not add entries until the Council has agreed how medicine is shown, if at all.

## Approval workflow

1. A holder or a named source supplies it; the holder says how they want it used.
2. Traditional-knowledge check: who holds it, whether a community agreement is needed, what the law requires.
3. Consent is recorded; benefit-sharing is recorded (`benefitSharing`).
4. The Knowledge Council reviews and gives `approvedRef` (and `medicinalApprovedRef` where relevant).
5. An editor sets `councilStatus: approved`, publishes, runs `npm test`; a second person checks the change before it merges.

## Checklist: add an entry

- [ ] Holder or named source; consent recorded (`consentRecord`).
- [ ] Traditional-knowledge check done and noted.
- [ ] Benefit-sharing recorded (`agreed` with a ref, or `not-applicable`).
- [ ] Council approved: `councilStatus: approved`, `approvedRef` set.
- [ ] Medicinal content: separate `medicinalApprovedRef`, or the content is left out.
- [ ] No coordinate, place, "where to find it" or seed source in any field or the body.
- [ ] Ekegusii names marked to confirm until the linguists approve; scientific name botanist-checked.
- [ ] No clan grouping, no link to the people tree.
- [ ] `npm test` passes.
