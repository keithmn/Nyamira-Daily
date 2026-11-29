# The people tree (decision #152)

How the Abagusii people tree is held and reviewed. Data: `src/data/people-tree.json`. Code and validation: `src/lib/people-tree.js` (tests in `people-tree.test.js`). Pages: `/gusii/clans/`, `/gusii/clans/<slug>/`, `/gusii/history/`. Spec: brief sections 5.3 to 5.5.

## Levels

Abagusii, clan group, clan, lineage or branch, family (homestead). The levels are data, not code: add, drop or relabel one in the `levels` list and the Clans page follows. Each level has an id, an English label, a plain-words line, a source and a status (`to confirm`). The sources do not agree on every label ("clan" or "clan cluster"; "lineage" or "sub-clan"), so no label is final until elders and the Kisii University linguists confirm it.

## Rules

- **Never rank, never map.** Entries are listed alphabetically by name. No "largest", "oldest" or "most important", no counts, no comparisons. Entries carry no place, size or rank fields; the validator rejects such field names (lat, coordinates, geo, map, ward, territory, ridge, rank, population, size, and similar).
- **Council-gated.** No detail about any group, clan, lineage or family shows until the Knowledge Council approves it. A content field (history, traits, totem, tales) renders only when `council_status` is `approved`, `approved_ref` is set, `consent.status` is `given` with a `consent.ref`, and the text is not empty. Content fields stay empty until then.
- **Consent.** Elders agree to what is recorded. A family entry also needs the family's consent. Totems appear only as a clan's own account.
- **No living persons profiled.**
- **Ekegusii terms** (egesaku, abaamate, omochie and others) appear only as quoted from a source, cited, and marked "to confirm with elders and the Kisii University linguists". They are never the site's own labels and never stated as fact. Do not supply or translate Ekegusii.
- **Nothing is invented.** No clan content is written from memory, inference or a model.

## Approval workflow

1. A named source (book, archive, or an elder recorded with consent) supplies the account.
2. Elders and the linguists confirm names, spellings and level.
3. Consent is recorded (elders; the family for a family entry).
4. The Knowledge Council reviews the entry. The Council's approval reference goes in `approved_ref`, in the form `KC-YYYY-NNN` (year and running number from the Council's register), and the consent reference in `consent.ref`, for example `CONSENT-YYYY-NNN`.
5. An editor sets `council_status` to `approved`, adds the text in `body`, and runs `npm test`. A second person checks the change before it merges.

`pending` means the entry is with the Council. It still shows nothing.

## Checklist for adding a clan entry

- [ ] At least one citation (source, URL where there is one, a note on what it says).
- [ ] `level` is a real level id; `parent` sits at an earlier level.
- [ ] `status` is `to confirm` until elders confirm.
- [ ] Content fields left empty with `council_status: none`.
- [ ] No place, size, rank or count field.
- [ ] Added in alphabetical order within its level (the page sorts anyway).
- [ ] Search index and page template need no change (they read the data). A page exists for clan groups only; add a template when a lower level gets pages.
- [ ] `npm test` passes.

## Open questions for elders and linguists

1. Is "clan group" the right label for the seven large units? Sources also say "clan cluster" and "clan".
2. Is the count six or seven? Wikipedia lists six; the eHRAF summary and Hakansson list seven.
3. Spellings: Kitutu or Getutu, Wanjare or Nchari, Majoge or Abamachoge, and the Mugirango groups.
4. Ekegusii terms for each level: egesaku and abaamate (Mayer, via eHRAF) against riiga and eamaate (Hakansson); omochie for the homestead; whether any term is current.
5. Is "sub-clan" a real level, or is "lineage or branch" the right single level?
6. The colonial-era names and administrative divisions that overlap the seven groups: which should we show, and how?
7. Which families, if any, want their own entry, and who speaks for them?
8. The mourning group (abanyamatati in Mayer): is it a level?

Sources still to obtain: Mayer 1949 and 1965, LeVine and LeVine 1966, Ochieng' 1974, and the Kisii University clan-system work.
