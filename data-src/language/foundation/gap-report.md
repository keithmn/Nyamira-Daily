# Ekegusii foundation: gaps and speaking-prompt design (9 Dec 2026)

Built from Hyman & Nyamwaro (2023), *Grammatical tone mapping in Ekegusii*, Phonology 39(3), CC BY 4.0. Records:
`data-src/language/published/hyman-nyamwaro-2023.json` (40 verb forms, 7 tone patterns, 24 TAMs).

## What the paper gives us

- **Tone patterns (Table 1, p.516).** Seven stem-tone patterns: TP0, TP I–VI. Which pattern a form takes depends on
  the verb root (H or toneless), the tense-aspect-mood (TAM), the clause type and the prefixes.
- **Verb paradigm (Table A.1, p.528).** 24 TAMs across main and relative clauses, affirmative and negative.
- **Tested forms.** 40 glossed forms (pp.505–520), 32 of them tagged with a tone pattern.

## Gaps and inconsistencies found

| # | Where | What we found | Why it matters |
|---|---|---|---|
| 1 | `english-bank.csv` | 19 verbs, all infinitive ("to walk"); no subject, no tense. | A speaker can only give an infinitive, so tone cannot be tested. |
| 2 | `translate-prompt`, `free-sentences` survey | No field for TAM, polarity, clause type or tone. | Responses cannot be checked against the paper's patterns. |
| 3 | `vocabulary.json` | `ekegusii` is "to confirm" for every term; no orthography set. | Spelling variants (ɔ/ɛ, tone marks) will be recorded differently by each reviewer. |
| 4 | `language-meta.json` | "Latin script (no official orthography standardised)". | Same as 3: the paper's transcription is the only worked-out standard so far. |
| 5 | Paper's data | One speaker (HK, Ititi, east of Marani). Wikipedia lists two dialects (Rogoro, Maate). | Prompts drawn only from the paper would miss the other dialect. |
| 6 | Paper's forms | 8 of 40 are infinitives; the other 32 are finite forms. | The bank has no finite forms at all. |
| 7 | Table A.1 | Only TAM names are encoded; the prefix templates are not. | The speaking prompts need the templates to build each cell. |

## Proposed speaking-prompt design

A prompt is a **cell**: root × TAM × clause × polarity × object prefix.

- **Roots.** Pick roots that test the patterns: a toneless root (for example *rut* "throw"), an H root (*rúg* "cook"),
  a long-vowel CVVC root (*bwáat* "catch"), and a monosyllabic root (*rí* "eat").
- **TAMs.** Use the paper's TAM list. Start with the 8 that give the clearest tone contrasts: Past1, Past2, Past3,
  Generic (TP IV), Imperative (TP V), Imperative with object (TP VI), Infinitive (TP0), Dubitative perfect.
- **Frame.** Show the English as a complete sentence with the subject and tense ("We (today) caught the leaves"),
  never as an infinitive alone.
- **Tone check.** For each cell the paper predicts the tone pattern. The reviewer marks the speaker's form as
  "matches", "differs", or "unsure", and records the difference. A difference is a finding, not an error, if the
  speaker is fluent and the difference is consistent.

## Next steps (in order)

1. Add TAM, subject, polarity and tone fields to the translate and free-sentences forms (the forms are drafts until
   this is done; the deployed free-sentences form needs a new version).
2. Encode the prefix templates from Table A.1 so each cell can be built automatically.
3. Generate a cell-based prompt bank (`scripts/language/build-prompts.mjs` can take the cell list).
4. Agree an orthography with the linguists before any Ekegusii spelling is published (the paper's transcription is a
   candidate, not a standard).
5. Recruit speakers from a second dialect area, and record the dialect for every entry.

## Status after the fix pass (9 Dec 2026, decision #166)

| # | Gap | Status |
|---|---|---|
| 1 | Bank has infinitives only | **Fixed.** `scripts/language/build-cells.mjs` builds 72 cells (24 TAMs × 3 verbs), each a full English sentence with subject and tense. `data-src/language/prompts.csv` is rebuilt from them. |
| 2 | Forms have no TAM, polarity, clause or tone | **Fixed in free-sentences.** New fields: TAM, polarity, clause, and tone marks (with the same safety constraints as the other text fields). Live on Kobo, version `vvwG8s7Qb3eSwXVVvUuypS`, 0 submissions when changed. translate-prompt is still a draft; its prompts now carry the cell columns. |
| 3 | Spelling not agreed | **Partly fixed.** A working orthography is set in `src/data/language-meta.json`, marked "pending linguist sign-off". Linguists still have to agree it. |
| 4 | Orthography inconsistent in site data | Same as 3. |
| 5 | One speaker, one dialect | **Open.** Needs speakers from a second dialect area (Rogoro or Maate) and a dialect field on every entry. People, not code. |
| 6 | Bank has no finite forms | **Fixed** by gap 1. |
| 7 | Table A.1 templates not encoded | **Partly fixed.** `data-src/language/foundation/tam-templates.json` holds the 24 main-clause affirmative templates, transcribed from the paper's OCR-level table. Each needs checking against the printed table. Relative and negative columns are not yet encoded. |
| 8 | Expected tone per cell | **Open.** Left null on purpose. A linguist assigns it from Table A.1 and Table 1; it is not guessed. |
