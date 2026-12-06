# Ingestion agent: PDFs to reviewed rows

Plain steps for turning a government PDF (a county budget, a Controller of Budget report, an NG-CDF list, an Auditor-General report) into rows on the site and in the civic database. The agent reads tables and proposes rows. A person checks every row against the page before anything becomes public. It is separate from any chat tool, it costs nothing to run, and it never calls a paid service.

The flow: **PDF folder -> extract -> review queue -> approve -> merge into `src/data` -> tests -> load to Neon.**

## What the agent will never do

- **Publish a row nobody reviewed.** Extraction writes only to `review/inbox`, which is on this computer and not in Git. Rows reach `src/data` only through `merge --write` after approval, and Neon only through `scripts/db/load.mjs`.
- **Let the extractor approve their own rows.** The person who ran `extract` is recorded as `extracted_by` and cannot approve or reject the batch. While the founder works alone, `--solo-founder` allows it, and that is written on every row and in `review/log.jsonl`.
- **Guess a name.** Ward, constituency and county names are matched against `src/data/ward-register.json`. An exact match (ignoring case, punctuation and words like "Ward") is accepted. A close spelling (similarity 0.88 or more, clearly ahead of the next name) is filled in but marked `ambiguous` for the reviewer to confirm. Anything else stays empty and is marked `failed`, with the closest names listed. Matching is limited to the document's county, so a Kisii ward can never be read into a Nyamira document.
- **Add Kisii and Nyamira together.** Every row carries its county. Check sums are worked out per county and year only. Controller of Budget rows go to each county's own file. Both counties have their own public file for every kind of row (Kisii's under `src/data/counties/kisii/`, empty until a reviewed batch is merged). Rows for a county with no file of that kind are refused at merge and stay in `review/approved`.
- **Import a total.** Total and subtotal lines are skipped and shown separately with their printed amounts, so the reviewer can check the rows add up to them.
- **Write to the database from extraction**, or keep a source PDF in the repo.

## One-time setup

1. Python: the agent uses the gusii-ai virtual environment, which has `pdfplumber` (and `reportlab` for the tests):
   ```
   C:\Users\Master_007\Projects\gusii-ai\.venv\Scripts\python -m pip install pdfplumber==0.11.4 reportlab==4.2.5
   ```
   Below, `PY` means `C:\Users\Master_007\Projects\gusii-ai\.venv\Scripts\python`.
2. The PDF folder: `C:\Users\Master_007\GusiiData\civic-pdfs` (outside the repo). To use another folder, set `INGEST_PDF_DIR`. The agent refuses a PDF that sits inside the repo.
3. Your reviewer id: pass `--by ID` to `extract`, or set `INGEST_USER` once in the terminal (`$env:INGEST_USER = "ed1"`). Use the pseudonymous reviewer ids from `docs/REVIEW_ROUTES.md`, never a phone number.
4. Optional, for scanned pages: install Tesseract OCR and make sure `tesseract` runs in a new terminal. Without it, pages with no text layer are skipped with a message saying so. OCR values are always marked `ambiguous`.

## Steps

Run everything from the repo folder in PowerShell.

### 1. Put the PDF in the folder

Save it in `C:\Users\Master_007\GusiiData\civic-pdfs`, keeping the file name the publisher gave it. Note the page numbers of the table as the PDF viewer counts them (the first page of the file is 1), and the document's title, issuer, date and web address.

### 2. Extract

```
PY scripts/ingest/ingest.py templates
PY scripts/ingest/ingest.py extract PBB_2025-2026.pdf --template pbb-ward-projects --pages 43-50 --by ed1 `
  --param county=nyamira --param fy=2025/26 --param department="Crop Development Services" `
  --title "County Government of Nyamira, Programme Based Budget 2025/2026, Table 18" `
  --issuer "County Government of Nyamira" --date 2025-07 --url https://nyamira.go.ke/static/documents/...
```

It prints how many rows it read, how many it skipped (headers, totals, other counties), the flags, and the sum per county and year to compare with the printed total. The batch lands in `review/inbox/<doc-id>/<batch>.json`. Every row keeps: the target table and file, every field, the printed text of each cell, a confidence flag per field (`exact`, `ambiguous`, `failed`), the source document (title, issuer, date, URL, SHA-256 of the PDF), the page, table and row number, and the verification level (`OFFICIAL_RECORD`, or `AUDIT_FINDING` for audit reports).

### 3. Review

```
PY scripts/ingest/ingest.py review
PY scripts/ingest/ingest.py review show pbb-ward-projects-p43
```

`review` lists pending batches with counts of rows that are fully exact, need a check, or failed. `review show` prints each row: the value, what was printed when it differs, the flag and why, and the closest register names for any name that needs checking. A batch can be named by its full id or any unique start of it.

Open the PDF at the page shown and check each flagged field. To correct one field after checking the page:

```
PY scripts/ingest/ingest.py fix pbb-ward-projects-p43 r0004 ward=nyansiongo --as rv2
```

A ward must be a register slug in the document's county, a year must be `YYYY/YY`, money must be a clean number. The old value and your id are kept in the row's `edits`.

### 4. Approve or reject (a second person)

```
PY scripts/ingest/ingest.py approve pbb-ward-projects-p43 --as rv2
PY scripts/ingest/ingest.py approve pbb-ward-projects-p43 --rows r0002 r0005 --as rv2
PY scripts/ingest/ingest.py reject pbb-ward-projects-p43 --rows r0007 --as rv2 --reason "subtotal read as a project"
```

- Without `--rows`, `approve` takes only rows where every field is `exact`. Rows with an `ambiguous` field are approved only when named with `--rows`, after you have checked them. A row with a `failed` field is never approved: fix it or reject it.
- Approved rows move to `review/approved/...`, rejected ones to `review/rejected/...`, each with `reviewed_by`, `reviewed_on` and `extracted_by`.
- Working alone: add `--solo-founder`. It is recorded.

### 5. Merge into the site's data (dry run first)

```
PY scripts/ingest/ingest.py merge pbb-ward-projects-p43
PY scripts/ingest/ingest.py merge pbb-ward-projects-p43 --write
```

The first prints what would be added and what is already published, and changes nothing. `--write` appends the new records (and the document's source entry) to the data file without reformatting the rest of it, stamps `publishedAt` and `reviewedAt`, and marks the rows as merged. It follows `scripts/import-reviewed.js`: a record already published with the same values is skipped, and one published with different values is refused for a person to correct by hand. Where the rows go:

| Template | File | Notes |
|---|---|---|
| `pbb-ward-projects` | `src/data/wardspend.json` `projects` (Nyamira), `src/data/counties/kisii/wardspend.json` `projects` (Kisii) | Each county to its own file; a ward must be in the document's county. New lines get project ids by the rule in `scripts/project-ids.py`. Refused if the ward, year and kind already has a published ward total. |
| `cob-county-summary`, `cob-county-table-2-5` | `src/data/money.json` (Nyamira), `src/data/counties/kisii/money.json` (Kisii) | Each county to its own file; budget and spending in KSh million; the PDF's SHA-256 and page are kept. |
| `ngcdf-allocations` | `src/data/ngcdf.json` (Nyamira), `src/data/counties/kisii/ngcdf.json` (Kisii) `allocations` | The constituency must be in the county. National money, kept apart from county money. A saved NG-CDF Board allocations feed (`.json`) is read like a PDF (page 1 stands for the feed; the merged row cites the feed row and keeps the cents). |
| `oag-county-findings` | `src/data/audit.json` (Nyamira), `src/data/counties/kisii/audit.json` (Kisii) `findings` | Audit findings are questions to ask, never proof of wrongdoing. The template reads tables; the Kisii reports are prose (see below). |
| `table-to-rows` | none | Approved rows stay in `review/approved` for an editor to use by hand. |

Then:

```
npm test
node scripts/db/load.mjs --dry-run
```

`npm test` runs the site and data-integrity checks on the new records. The dry run shows the new row counts. Commit the data change on a branch, as for any other data edit.

### 6. Load to Neon

When the change is merged, load as in `docs/CIVIC_DB.md` step 4:

```
node scripts/db/load.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
node scripts/db/load.mjs --check --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

## Templates

Templates are JSON files in `scripts/ingest/templates/`. `PY scripts/ingest/ingest.py templates` lists them with their parameters.

| Template | Reads | Required parameters |
|---|---|---|
| `pbb-ward-projects` (alias `budget-table-18`) | County Programme Based Budget ward projects table: sub-county, ward, project, budget (KSh). Blank ward cells under a merged cell are carried down and flagged. | `county`, `fy`; optional `department`, `kind` (default `budgeted`) |
| `cob-county-summary` (alias `cob-table-2.1`) | Controller of Budget county summary: county, allocation, expenditure, absorption. KSh million by default (`money_unit=shillings` to change). Only Kisii and Nyamira rows are kept; a near miss of either name is kept for review. | `fy` |
| `cob-county-table-2-5` | Controller of Budget Table 2.5, the real ten-column layout (county, budget rec/dev/total, expenditure rec/dev/total, three rates): reads county, total budget, total expenditure, overall absorption. Tested on the FY 2024/25 report (PDF p.53) and FY 2025/26 (p.43). | `fy` |
| `ngcdf-allocations` | NG-CDF allocation list: constituency, year, amount. | none (`county` recommended; `fy` when the table has no year column) |
| `oag-county-findings` | Auditor-General findings list: paragraph, title, amount, summary, ward (optional). Rows are `AUDIT_FINDING`. | `county`, `fy`, `entity`; optional `section` |
| `table-to-rows` | Any table: column names from the first row, every cell kept as text; `money_columns=2,3` also parses those columns to KSh. | none |

How money is read: commas, decimals, "Kshs", "KES", "/=" and brackets or a minus for negatives are all understood. The result is whole shillings; where cents are printed the exact figure is kept in `amount_recorded`. Figures in KSh million are converted exactly (726.1 million is 726,100,000). Odd grouping or digits separated by spaces are read but marked `ambiguous`; anything else is `failed`. Years are normalised to `YYYY/YY` (`2025/2026` and `FY 2025-26` become `2025/26`), and a period that is not a financial year is never turned into one.

### Adding a template

1. Copy the closest file in `scripts/ingest/templates/` and give it a new `name`.
2. Set `columns`: for each column, its zero-based position in the PDF table (`index`), the `field` name and its `type`: `text`, `money` (with `unit`, 1 or 1000000), `percent`, `fy`, `ward`, `constituency`, `county` or `int`. Mark the ones that must be present `required`.
3. Set `verification_status` (`OFFICIAL_RECORD`, or `AUDIT_FINDING` for audit reports), `params` (with `required` and `help`), `header_pattern` (a regular expression for header cells), and `carry_down` for columns the PDF merges across rows.
4. Set `target` to `null` until there is a merger for it in `scripts/ingest/merge-approved.mjs`. A new target needs its own merger and tests there, using the file's own validation rules.
5. Add a test in `scripts/ingest/tests/` with a small table in the new layout, then run the tests below.

### Kisii documents (6 Dec 2026)

The source register is `docs/KISII_SOURCES.md`; the PDFs are in `C:\Users\Master_007\GusiiData\civic-pdfs\kisii` (set `INGEST_PDF_DIR` to it). What the real layouts needed:

- **Controller of Budget:** the default `cob-county-summary` assumes four columns; the real Table 2.5 has ten, so `cob-county-table-2-5` takes columns 0, 3, 6 and 9. Its file records the two reports it was tested on.
- **Kisii PBB:** no ward project table exists in the 2024/25 or 2025/26 documents, so `pbb-ward-projects` has nothing to read there. The department summaries (PBB pp.3-4 for 2025/26, pp.8-9 for 2024/25) were read with `table-to-rows` for use by hand.
- **Auditor-General reports on Kisii:** prose in numbered paragraphs, no findings table, so `oag-county-findings` reads page headings and sentence fragments as rows. Do not approve those batches; read the findings by hand or build a prose extractor first. The FY 2024/25 reports are scans with no text layer and need Tesseract OCR.
- **NG-CDF:** the Board's allocation feed for each constituency is the one machine-readable source; it reads cleanly (all fields exact).

## Optional local model assist (off by default)

The deterministic templates are the default and the record. `--assist local` runs a command named in `INGEST_LOCAL_MODEL_CMD` (a model running on this computer) once per row; whatever it suggests is stored beside the row as `assist_suggestions` for the reviewer to read. It never changes a field, never raises a flag to `exact`, and never approves anything. If the variable is not set, the agent says so and carries on without it. There are no API keys and no calls to online AI services.

## Tests

```
PY -m pytest -q scripts/ingest/tests
node --test scripts/ingest/
```

The Python tests build small PDFs with ReportLab and check: money parsing (commas, decimals, Kshs, negatives, KSh million), skipping totals, financial years, ward matching thresholds, Kisii and Nyamira kept apart, provenance on every row, self-approval refused and solo-founder review recorded, and approve then merge as a dry run against the real data files (nothing written). The Node tests (also run by `npm test`) check the merge rules. The older `scripts/ingest-pdf.py` scaffold is replaced by this tool.

## Files

| Path | What it is |
|---|---|
| `scripts/ingest/ingest.py` | The command: `templates`, `extract`, `review`, `fix`, `approve`, `reject`, `merge`. |
| `scripts/ingest/ingestlib/` | Parsers (`parse.py`), name matching (`names.py`), templates, table mapping, PDF reading (`extract.py`), the review queue, the optional assist. |
| `scripts/ingest/templates/*.json` | Templates. |
| `scripts/ingest/merge-approved.mjs` | Approved rows to `src/data` (dry run unless `--write`). |
| `review/` | The local queue (`inbox`, `approved`, `rejected`, `log.jsonl`). Only its README is in Git. |
