# Episode data sheets (for the editor and the owner)

The editor never types a figure by hand. Every figure in a video comes from an episode data sheet, made by one command from the civic data. This page says how to make one, what each file is for, and the rules the sheet enforces. The rules come from the editing brief (section 4, editorial rules; section 6, data sources; section 11, posting package).

## Make a sheet

Run from the repo folder in PowerShell. Without a database the sheet is built from the site's own data files (`src/data`), so it works offline.

A ward episode (one Nyamira ward, every year on record):

```
node scripts/db/episode-sheet.mjs --county nyamira --ward township --topic budget
```

A county overview (one county, one financial year: Controller of Budget totals, the departmental budget, ward projects):

```
node scripts/db/episode-sheet.mjs --county kisii --topic budget --fy 2025/26
node scripts/db/episode-sheet.mjs --county nyamira --topic budget --fy 2025/26
```

Make the two counties as two sheets. A sheet without `--county` lists both counties apart (see "Never sum" below) and gives no totals.

A budget-beside-the-ground episode (places and roads in one ward, with the money records and the latest reviewed visit):

```
node scripts/db/episode-sheet.mjs --ward manga --topic budget-vs-ground
```

NG-CDF for one constituency (national money):

```
node scripts/db/episode-sheet.mjs --constituency Borabu --topic ngcdf --fy 2024/25
```

From the civic database on Neon instead of the files (read only; nothing is written to the database):

```
node scripts/db/episode-sheet.mjs --ward township --topic budget --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

### Options

| Option | Meaning |
|---|---|
| `--topic` | `budget` (county money), `ngcdf`, `contracts`, `audit`, `facilities`, `roads`, `budget-vs-ground`. Default `budget`. |
| `--county` | `kisii` or `nyamira`. Needed for totals. Implied by `--ward` or `--constituency`. |
| `--constituency` | Name (`Bonchari`, `Kitutu Masaba`), slug (`kitutu-masaba`) or IEBC code. |
| `--ward` | Ward slug as on the site (`township`, `bomariba`, `manga`). |
| `--fy` | Financial year, `2025/26`. Leave out for every year. |
| `--slug` | Folder name for the episode. Default: built from the topic and scope, for example `budget-nyamira-township`. |
| `--out` | Output folder. Default `C:\Users\<you>\GusiiData\episodes\<slug>\`. A folder inside the repo is refused: sheets carry the editor's notes and right-of-reply answers, and they stay out of Git. |
| `--production --env-file PATH` | Read the civic database instead of the files. The connection rules are the same as for the loader (`docs/CIVIC_DB.md`). |

The command prints the number of rows, rows that need a source, documents and mismatches, and the four file paths. It ends with exit code 3 when `checks.txt` has a mismatch, so a mismatch is never missed.

## The four files

| File | What it is | Who uses it |
|---|---|---|
| `data-sheet.csv` | One row per figure or record, with its source document, table, page, rounding note and verification level. Facility rows also fill the facility columns. Opens in Excel or Google Sheets. | The editor: every on-screen figure and its source caption come from here. |
| `needs-source.csv` | Rows that have no source document or no page. They are not in the data sheet and must not go on screen until someone finds the document and page. | The researcher or engineer. |
| `sources.md` | One line per document: title, table, pages, link and verification level, under a "Sources" heading. Paste it into the YouTube description. | The editor, for the posting package. |
| `checks.txt` | Every figure the script computed (percentages, totals), every check against a printed total or a typed percentage, and any mismatch. Also says when a county has no data for the topic, or when no one has visited yet. | The editor and the owner. Stop and ask the owner about any MISMATCH before the figure goes on screen. |

### Data sheet columns

In this order, for every row:

`id, label, value, unit, period, source_doc, table, page, rounding_note, verification_status, county`

Then, filled for facility rows (places, roads, contracts and visits), empty otherwise:

`facility, ward, type, budget, contractor, completion_pct, status, lat, lon, location_precision, observed_at, photo_ids, response_status, response_text, asked_on`

- `id` names the table and row (`budget_line:ws-...`, `contract:C-...`, `place:NYM-F0125`). Computed rows start with `pct:` or `total:`.
- `value` is the figure as recorded: shillings, with cents only where the source prints cents. Controller of Budget figures printed in KSh million are converted exactly, and the rounding note says so.
- `verification_status` is one of the five levels: `UNVERIFIED`, `OFFICIAL_RECORD`, `AUDIT_FINDING`, `GROUND_VERIFIED`, `ELDER_OR_ACADEMIC_VERIFIED`.
- `page` for a place listing is the listing's record reference (KMHFL code, OpenStreetMap id, Google listing), since a listing has no pages. A reviewed visit cites its own visit record.

## Rules the sheet enforces

- **Every figure has its source.** A row without a source document and a page goes to `needs-source.csv`, never into the sheet.
- **Percentages are computed, never typed.** The script works them out from two figures in the sheet that come from the same document, county and year, rounds to one decimal place, and writes the sum it did in the rounding note. Percentages typed in the site's files (for example the departmental wage share) are recomputed and compared in `checks.txt`.
- **Totals are computed, and only within one county.** A total adds rows of the same county, area, year, measure and document, and its rounding note says it is not printed as a total in the source. Ward totals are checked against the site's ward totals.
- **Never sum Kisii and Nyamira, never rank them.** Totals need `--county`. A sheet made without `--county` lists Kisii first, then Nyamira, each on its own, starts with a warning row, and gives no totals at all. Ranking wards within one county is allowed; ranking one county against the other is not, unless the figures share the same source and year, and even then the sheet does not do it for you.
- **NG-CDF and NGAAF are national money.** Their labels start "National money (NG-CDF), not county money". Contracts carry "County money" or "National money" in the label. Show them apart on screen and never add them to county money.
- **Sensitive places never get coordinates.** A sacred site, medicinal plant habitat or elder's home, and any place or visit that is ward-level only or withheld, has empty `lat` and `lon` whatever the data says, and a sensitive visit has no photo ids. Only places marked exact and not sensitive keep their point.
- **Empty means not yet visited.** When no one has visited, `status`, `observed_at` and `photo_ids` are empty. That means "not yet visited", never "not done". A visit row is labelled "that day only".
- **Auditor-General findings are questions.** Their labels say "a question to ask, not proof of wrongdoing". Never say stole, looted, corrupt, failed or lied unless a court or the Auditor-General said so, and then quote them.

## Right of reply

`response_status`, `response_text` and `asked_on` are always left empty by the script. The editor fills them in when a person or contractor named in a row has been asked for a response:

- `asked_on`: the date the question was sent (YYYY-MM-DD).
- `response_status`: `asked`, `replied`, `declined` or `no reply yet`.
- `response_text`: their reply as given, or a short summary agreed with the owner.

Name a person or contractor on screen only when a document in the sheet supports it, and show the Response card. The sheet's `contractor` column is empty where the site withholds a contractor's name.

## Known gaps (December 2026)

- Kisii has its own NG-CDF, contracts, audit and ward-project files (`src/data/counties/kisii/ngcdf.json`, `contracts.json`, `audit.json`, `wardspend.json`), read by the same code as Nyamira's and loaded to the same tables with `county_id = kisii`. They are empty until a reviewed batch is merged (`docs/INGEST.md`, `docs/KISII_SOURCES.md`). While a file is empty, a Kisii sheet for that topic has no rows and `checks.txt` says "Not yet collected". Do not fill it from memory or from Nyamira's figures. Roads are one shared file (`roads.json`) with Kisii ids starting `KSI-`; there are none yet. Printed ward totals are checked against each county's own lines only.
- No reviewed ground visits are in the data yet, so budget-beside-the-ground sheets show the money and the places but no status.
- Places have no confirmed project links, so a place row shows no budget. Roads link to money through their project ids.
- Some departmental budget lines differ by one shilling from the printed recurrent total (Nyamira 2025/26, Medical Services and the county total). `checks.txt` reports them as mismatches; ask the owner which figure to show.

## For engineers

- Script: `scripts/db/episode-sheet.mjs`. Pure builder: `scripts/db/lib/episode.mjs` (`buildEpisodeSheet`), the same code for rows from the site files (`buildRows`) and from the database (`readTables`). Tests: `scripts/db/episode-sheet.test.mjs`.
- Language episodes use a different sheet (entry id, Ekegusii, meanings, dialect, reviewer check, consent) from the approved language entries; that export is not part of this script.
