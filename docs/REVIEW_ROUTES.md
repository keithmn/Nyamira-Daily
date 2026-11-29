# Review routes and checklists

For the team (founder, producer-editor, data steward, developer, field reporters) and for the Knowledge Council and linguists. From the website brief (section 9) and decision #157, 29 Nov 2026. Nothing is published until its route is complete. This is a recommendation to try with the real team; adjust it after the first month.

## Who does what (starting rota)

| Role | Owns |
|---|---|
| **Founder** | Partnerships, licences, the final yes on anything sensitive |
| **Producer-editor** (bilingual) | Episodes, copy, the vocabulary check, the first read of every page |
| **Data steward** | Sources, evidence labels, licences, the data checks, the consent log |
| **Developer or AI engineer** | The domain registry, the menu, maps, the build and its tests |
| **Field reporters** | Kobo visits, prices, photos (never publish anything themselves) |
| **Knowledge Council** (elders, culture-holders) | Approval of language, culture, clan and land-and-nature content |
| **Linguists** (Kisii University) | Ekegusii spellings, meanings and terms |

## The route for each domain

| Domain | Route | Published when |
|---|---|---|
| 1 Ekegusii language | Editor → fluent-speaker linguist → Knowledge Council where it is cultural → consent log | Status `published`, a named linguist, consent recorded and not withdrawn |
| 2 People and culture | Editor → Knowledge Council, plus the family's consent for family entries | `council_status: approved` with an approval reference and recorded consent (`docs/PEOPLE_TREE.md`) |
| 3 Land and nature | Knowledge Council plus the traditional-knowledge check (medicinal uses need their own approval) | Council approval and reference, consent, settled benefit-sharing (`docs/NATURE_ENTRIES.md`) |
| 4 Governance and services | Editor → data steward (source and evidence label) | Source, date and label present |
| 5 Public money | Editor → data steward → **second reader** | The second reader has checked each figure against the document |
| 6 Economy | Editor → data steward; anything given in confidence is flagged | A reviewer approves each price record (`src/lib/prices.js`) |
| 7 Environment | Editor → data steward (source and date); an alert needs a named duty editor | Official source and date; a named editor for alerts |
| Place photos | Field reporter → reviewer with the checklist | `status: approved` in `photos.json` (`docs/PLACE_PHOTOS.md`) |
| Election pages | Editor → second reader, against the IEBC gazette | Dates checked against the gazette; no claims about named incumbents between 29 May and 7 Aug 2027 (`docs/EDITORIAL_RULES.md`, section 17) |
| Calendar | Editor → data steward; a ceremony also needs a Council approval reference | The source states the date; never inferred |

The site enforces what it can: the build fails for an unregistered page or data file, banned wording, an unapproved photo, a clan entry without an approval reference, a ceremony without approval, and a record whose county, constituency and ward don't match.

## Checklists

**Add a page**
- [ ] One domain, one group; the title equals its menu label.
- [ ] Added to `src/lib/domains.js` and, if it is in the menu, `src/nav.js`; the search index.
- [ ] Kicker label set; breadcrumbs correct.
- [ ] One number and one plain sentence first; source, date and evidence label on every figure.
- [ ] The county is named (never a bare "the county"); Kisii shows "Not yet collected" where there is no data.
- [ ] Passes the vocabulary check (`npm test`); no machine-made Ekegusii; "Gusii AI" and non-profit wording never appear.
- [ ] Licence line ("Sourced public record, licensed for reuse", or the licensed-use line for domains 1 to 3).

**Add a dataset**
- [ ] A domain, a licence tier and a named steward.
- [ ] Added to the registry; source file and where it came from recorded in `docs/DATA.md`.
- [ ] "Not yet collected" states for every gap; no zero for missing.
- [ ] A third-party notice if any layer carries its own licence (geoBoundaries, OpenStreetMap).

**Add a map layer**
- [ ] All registry fields in `src/lib/map-layers.js` (measure, unit, source, evidence label, domain, colour scale, missing state).
- [ ] A rate or a symbol decision; class breaks; a minimum denominator; one county per scale.
- [ ] Hatch for missing data; text alternative; a table of the same numbers.
- [ ] Hero under about 30 KB gzipped; attribution line.

**Add a place profile or photo**
- [ ] A dated field visit with the county, constituency and ward codes.
- [ ] Status and condition from the visit; the institution's contact only, never a person's.
- [ ] Photo checklist in `docs/PLACE_PHOTOS.md`: no identifiable people, no children, no number plates, location data stripped, within size, alt text, credit, a named reviewer.

**Add an episode**
- [ ] A domain tag; the entries and records it cites are linked.
- [ ] Captions in the spoken language; every speaker has consent.
- [ ] Consent to broadcast is recorded **separately** from consent to use the speech for training.
- [ ] No master data enters the training set until the data-protection waiting period has passed.

## What each reviewer sees

- **Knowledge Council:** a queue of entries marked `council_status: pending`, with the entry, the contributor's consent, and a place to record the decision and its reference (format to be set by the Council).
- **Linguists:** entries awaiting a spelling or meaning check, with the orthography reference.
- **Data steward:** the data checks (`npm test`), the photo review file, the price review, the consent log, and the weekly count of items waiting.

## To set up (owner and the people involved)

1. **Seat the Knowledge Council** and agree its working procedure and the real reference formats.
2. **Agree a turnaround** for each queue and publish it.
3. **Name the duty editor** for alerts and the second reader for public money and elections.
4. **Open the consent log** with the data steward; link it to the withdrawal workflow in the `gusii-ai` repository.
5. **Brief the field reporters** on photos and the price form.
