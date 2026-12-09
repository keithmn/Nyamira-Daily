# Decision 136: Database sanity and computed copy

**Decision.** **Database sanity and computed copy** (27 Nov 2026). (1) `scripts/data-integrity.test.js` runs in `npm test`: every facility has an id, name, source, allowed evidence label and a register ward; facility ids are unique across both counties; every money year has its source, page and checksum; no year spends more than its budget; Kisii MCA and census wards are register wards; every register ward has a map shape. (2) `src/lib/counts.js` computes the counts that appear in copy (wards, constituencies, Nyamira wards and constituencies, budget departments), so the copy cannot disagree with the data. Gusii-wide surfaces read the full counts; Nyamira-only pages read the Nyamira counts.

[Back to the decisions index](../DECISIONS.md)
