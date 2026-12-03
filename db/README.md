# Civic database (Postgres + PostGIS)

The civic database holds the public civic and geographic data the site already publishes: wards, places, roads, county budget lines, NG-CDF, contracts and Auditor-General findings. It runs on Neon's free tier (Postgres 18, PostGIS; the schema also works on Postgres 16 and 17). The public site never reads it at request time: it stays a static build on Cloudflare Pages, and `scripts/db/export.mjs` writes the site's JSON files back out of the database when we want to build from it.

Owner steps (create the project, set the URL, run migrations, load, check counts) are in `docs/CIVIC_DB.md`.

## Never in this database

Consent records, contributor identities, voice recordings, payouts, reporter names or phone numbers, raw form submissions, photos with faces or number plates, and the exact location of sensitive cultural sites. Those live in the restricted store on the encrypted laptop. Neon has no Africa region, so nothing personal goes there.

## Layout

| Path | What it is |
|---|---|
| `db/migrations/0001_postgis.sql` ... `0009_assembly_and_statistics.sql` | Numbered migrations, applied in order by `scripts/db/migrate.mjs` and recorded in `schema_migrations` with a checksum. Never edit an applied migration; add the next number. |
| `db/migrations-optional/0101_pgvector.sql` | The `vector` extension and `text_chunk` table, applied only with `--with-vector`. |
| `db/queries/*.sql` | Example parameterised queries (hybrid search, step 1: structured filters). |
| `db/queries/optional/text_chunks_hybrid.sql` | Hybrid search, step 2: vector search over text, after filters. Needs the optional migration. |
| `scripts/db/load.mjs` | Loader: src/data JSON to rows, idempotent upsert. |
| `scripts/db/export.mjs` | Export: database to the site's JSON shapes in `dist-db-export/`. |
| `scripts/db/lib/map.mjs`, `map-records.mjs`, `shapes.mjs` | Pure mapping both ways (tested without a database). `map-records.mjs` maps the assembly and statistics files (0009). |
| `scripts/db/episode-sheet.mjs`, `lib/episode.mjs` | Episode data sheets for the video editor, from the files or the database (`docs/EPISODE_SHEETS.md`). |
| `scripts/db/civic-db.test.mjs`, `civic-records.test.mjs`, `civic-db-pglite.test.mjs`, `episode-sheet.test.mjs` | Tests. The PGlite one runs every migration, a full load, a reload, the export and every example query in PGlite with PostGIS. |

## Rules built into the schema

- **Names** are snake_case. Ids are the site's own ids and slugs (ward slugs, `NYM-F0001`, `KSI-H0001`, `NYM-R0001`, contract ids `C-...`, audit finding ids). Records the files give no id get a content hash id (`ws-...`, `ngcdf-proj-...`); identical duplicates are numbered `-2`, `-3` in file order.
- **Hierarchy**: `county` -> `constituency` (IEBC code) -> `ward` (slug) -> `place`. Names and codes come from the IEBC register (`src/data/ward-register.json`).
- **Verification level** on every row, the `verification_status` enum: `UNVERIFIED`, `OFFICIAL_RECORD`, `AUDIT_FINDING`, `GROUND_VERIFIED`, `ELDER_OR_ACADEMIC_VERIFIED`.
- **Location precision** on places: `exact`, `ward_only` or `withheld`. Check constraints mean only `exact` rows hold coordinates, and a row marked `is_sensitive` can never be `exact`. Public reads go through the `public_place` view, which drops the point for `ward_only` and the ward as well for `withheld`.
- **Money** is `amount_kes bigint`, whole shillings. Where a source prints cents, `amount_kes` is rounded to the shilling and `amount_recorded numeric(20,2)` keeps the exact figure. Controller of Budget figures printed in KSh million are converted exactly (726.1 million is 726,100,000). A figure the source does not print stays NULL.
- **Money streams** never mix: county money in `budget_line` (checked to be `county`), NG-CDF in `ngcdf_allocation` and `ngcdf_project`, NGAAF in `ngaaf_line`, contracts and audit rows carry `money_stream`. `public_money_by_stream` groups by stream, county, year, measure and source document, so Kisii and Nyamira are never added together, and nor are two documents.
- **Source required** on `assembly_record` and `statistic` (0009): `source_document_id` and `source_page` are NOT NULL, and the loader stops on a row without them.
- **Financial years** are checked as `YYYY/YY`. A period that is not a financial year (for example "as at 30 Jun 2025") goes in `budget_line.period_text`, never guessed into a year.

## The provenance column set (on every table)

| Column | Meaning |
|---|---|
| `source_document_id` | The document the row comes from (`source_document.id`). |
| `source_page` | Page, table or record reference inside that document, as recorded. |
| `source_ref` | Outside id where there is one: OSM node, KMHFL code, Google listing. |
| `retrieved_on` | Date the data was checked or retrieved, when the file records it. |
| `entered_by`, `reviewed_by` | Pseudonymous ids of who entered and who reviewed the row (NULL for rows loaded from the site files). |
| `origin_file` | The repo data file the row was loaded from. A load removes rows from that file that are no longer in it; rows with any other origin are never touched. |
| `source_order` | Position in that file, so exports keep the site's order. |
| `verification_status`, `verification_note` | Level and the site's evidence note. |
| `attributes` | jsonb: fields the site keeps that have no column of their own, so exports are exact. |
| `created_at`, `updated_at` | Timestamps; a trigger sets `updated_at`, and unchanged rows are not rewritten on reload. |

## Site evidence labels and the verification levels

| Site label (`EvidenceLabel`) | `verification_status` |
|---|---|
| verified | `GROUND_VERIFIED` |
| audit | `AUDIT_FINDING` |
| official (shown as "Official claim") | `OFFICIAL_RECORD` |
| unverified | `UNVERIFIED` |
| (none yet) | `ELDER_OR_ACADEMIC_VERIFIED`, for cultural and language records |

Where a file has no label per row, the loader uses the label the site shows for that dataset: ward budget lines, roads, Controller of Budget totals, the departmental budget and contracts are official claims; town and ward-place listings are unverified; Auditor-General opinions and findings are audit findings; NG-CDF rows follow their source (`kind: official` is an official claim, `media` is unverified).

## Tables

Dry-run counts are from `node scripts/db/load.mjs --dry-run` on 3 December 2026.

| Table | Rows | From | Holds |
|---|---|---|---|
| `source_document` | 157 | every file | Title, issuer, date (`published_on` when a full date, else `date_text`), URL, page notes, SHA-256 where recorded, kind (official, listing, media, boundary). |
| `county` | 2 | ward-register.json | Kisii and Nyamira, IEBC code, 2022 registered voters. `geom` reserved for county outlines (not loaded yet). |
| `constituency` | 13 | ward-register.json | IEBC code (id), county, name, voters. |
| `ward` | 65 | ward-register.json, wards.json, geo.json | Slug (id), IEBC ward code, constituency, boundary spelling, sub-county (Nyamira civic records), voters, `geom` MultiPolygon 4326. |
| `place` | 620 | facilities.json, counties/kisii/facilities.json, ward-places.json, towns.json | Facilities (health, schools, water, markets, offices, worship, agriculture), trading centres and towns. `dataset`, `category` as published, `subtype`, `level`, `owner`, `lon`/`lat`, generated `geom` Point 4326, `location_precision`, `is_sensitive`. |
| `road` | 90 | roads.json | Road identities, wards (`ward_ids`), linked projects and audit ids, length. `classification` (KeNHA, KURA, KeRRA, county) is NULL until a source says; `geom` MultiLineString reserved (no road lines in the repo yet). |
| `road_condition_observation` | 0 | road-conditions.json | Reviewed road grades with up to three checks, photo reference only after face and plate checks. Field visits add the ward from the GPS point, `observed_at`, `location_precision` and `photo_ids` (0008). |
| `budget_line` | 737 | money.json, counties/kisii/money.json, budget-sectors.json, wardspend.json | County money only. County, ward, financial year or `period_text`, department, programme, item, `measure`, stage, `amount_kes`, `project_ref`. |
| `ngcdf_allocation` | 71 | ngcdf.json | NG-CDF allocations and bursary totals per constituency and year. |
| `ngcdf_project` | 511 | ngcdf.json | NG-CDF project lines (budget execution statements, projects named in audit reports). |
| `ngaaf_line` | 0 | (none yet) | NGAAF, kept apart from county money and NG-CDF. |
| `contract` | 1628 | contracts.json | Awards and allocations: stream, group, agency, road authority `classification`, contractor (NULL where the site withholds it), amount, dates, wards. |
| `audit_opinion` | 47 | audit.json, ngcdf.json | Auditor-General opinion per entity and year (county executive, county assembly, each NG-CDF constituency). |
| `audit_finding` | 584 | audit.json, ngcdf.json | Findings with amount, summary, ward and project where given. Shown as questions to ask, never as proof of wrongdoing. |
| `observation` | 0 | facility-observations.json | Reviewed ground observations of a place or road: date, status, scope, photo reference without faces. Field visits (`docs/FIELD_TO_DATABASE.md`) add `observed_at`, `location_precision`, `is_sensitive`, the point when exact, `photo_ids` of checked photos, the place status and condition in `attributes`, and the mapper and reviewer codes in `entered_by` and `reviewed_by`. |
| `assembly_record` | 299 | assembly.json, living/assembly.json | County assembly acts, bills and sittings (Nyamira) and the documents both assemblies list on their websites (Kisii 66 rows, Nyamira 233). `record_kind` (act, bill, sitting, document), `record_date` or `date_text` or `year`, `stage`, `document_type`, `summary`, `items` (a sitting's business), `url`. Names after an honorific (Hon., Mr, Ms, Dr ...) or after "Governor" or "Speaker" become "[name withheld]"; offices and wards stay. Committee chairs and petitions and motions are not loaded. (0009) |
| `statistic` | 1819 | census.json, counties/kisii/census.json, census-social.json, sublocations.json, schools.json, health.json | One printed figure per row: `dataset`, county, `constituency_id`, `ward_id`, `area_level` (county, sub_county, constituency, ward, sub_location, zone), `area_name` as printed, `area_path` for sub-locations, `year` (or `period_text` "No year given in the source", never a guessed year), `measure`, `category`, `value`, `unit`, `value_printed`. The table named in the source is in `attributes.table`. Kisii 153 rows (census), Nyamira 1666 (census, census tables, sub-locations, schools, health). (0009) |
| `schema_migrations` | | migrate.mjs | Applied migration names and checksums. |
| `text_chunk` (optional) | | 0101_pgvector.sql | Text chunks with `vector(384)` embeddings and an HNSW index, each tied to a row and its source document. |

Views: `public_place`, `public_observation`, `public_money_by_stream` (see `0007_public_views.sql`), and `public_road_condition_observation` (0008). Since 0008 the observation views hide the point and the photos of a sensitive record or a sensitive or withheld place.

Indexes: GIST on every geometry (`ward.geom`, `county.geom`, `place.geom`, `road.geom`); btree on ward, county and financial year for every money table; GIN on the `ward_ids` arrays.

Ward outlines are the site's simplified display outlines (geoBoundaries ADM3, thinned to about 0.6 px in the site projection, roughly 30 m), converted back to longitude and latitude. Good for "which ward is this point in" away from boundaries; not a survey boundary.

## Not loaded, and why

The loader prints this list each time it runs.

- `leaders.json`, `counties/kisii/leaders.json`: public office holders. The site publishes them, but this schema has no people table and the files carry contested notes; left for a later, reviewed round.
- `people-tree.json`: governed by the knowledge council and consent rules; never loaded to a hosted database.
- `assembly.json` `committees` and `petitionsMotions`: committee chairs and motions name people; acts, bills and sittings are loaded (0009) with names withheld.
- `census*.json` `censusUnitsWithSameName`: administrative units that share a ward's name, not ward figures; the files say never to publish them as ward population.
- `sublocations.json` `subCountyTotals`, `divisionTotals`, `locationTotals`: sums used to check the rows; the printed sub-county figures load from `census.json`.
- `wardspend.json` `wardTotals`, `budget-sectors.json` `wageBill` and `economicClassification_T10`: derived totals or a second classification of the same money; storing them would invite double counting.
- `living/*` except `living/assembly.json`: empty, or programme counters.
- NGAAF: no data in the repo yet.

## Hybrid search

Questions are answered in two steps. First, structured filters in SQL and PostGIS (county, constituency, ward, category, financial year, distance), using the queries in `db/queries/`. Only then, and only for unstructured text (budget notes, audit summaries, later proverbs and transcripts), vector search over `text_chunk` within the filtered set. Facts (amounts, statuses, places) always come from rows, never from a model.

| Query | Parameters |
|---|---|
| `places_by_area.sql` | county, constituency, ward, category, limit |
| `places_near_point.sql` | longitude, latitude, radius in metres, category, limit |
| `ward_at_point.sql` | longitude, latitude |
| `budget_lines_by_area_fy.sql` | county, constituency, ward, financial year, measure, limit |
| `money_by_stream.sql` | county, financial year |
| `ngcdf_by_constituency_fy.sql` | constituency, financial year |
| `contracts_by_area_fy.sql` | county, constituency, ward, financial year, money stream, limit |
| `audit_findings_by_area_fy.sql` | county, ward, financial year, money stream |
| `citation_object.sql` | arrays of place, budget line, NG-CDF project, contract and audit finding ids |
| `budget_vs_ground.sql` | place id or road id, array of editor-confirmed links (`table:id`) |
| `optional/text_chunks_hybrid.sql` | county, financial year, table name, query embedding, limit |
| `optional/text_chunk_ready.sql` | none (1 when `text_chunk` has an embedded row; fails when the optional migration was never applied) |

Any filter parameter may be NULL, meaning "any". Every query returns `source_document_id` (and the page) with each row.

## Citation objects

Every answer, from any later tool, carries one citation object. `citation_object.sql` builds it from the ids of the rows the answer used:

```json
{
  "map_pin_ids": ["NYM-F0003"],
  "ward_ids": ["esise"],
  "source_documents": [
    {
      "source_document_id": "nyamira-pbb2526",
      "title": "County Government of Nyamira - Programme Based Budget 2025/2026 (July 2025), Table 18 ...",
      "issuer": null,
      "url": "https://nyamira.go.ke/static/documents/...",
      "page": "p.43 (Table 18)",
      "verification_status": "OFFICIAL_RECORD",
      "row_ids": ["budget_line:ws-0123456789ab"]
    }
  ]
}
```

- `map_pin_ids`: place ids with a public point (from `public_place`), for the map to pan to.
- `ward_ids`: wards to highlight for places that are ward-level only. A sensitive place gives a ward, never a pin.
- `source_documents`: one entry per document, page and verification level, with the rows that cite it. The front end shows the title, page and level beside the answer.

## Budget beside the ground

`budget_vs_ground.sql` returns one JSON object for a place or a road: the official records next to the latest reviewed ground observation. Nothing is summed (never across counties, streams or documents), compared or scored, and no blame is computed; the reader sees the facts side by side. A road links to money through its project ids (`road.project_refs`); places have no project ids in the data yet, so their official records come only from links an editor has confirmed, passed as `$3` (`budget_line:ws-...`, `ngcdf_project:ngcdf-proj-...`, `contract:C-...`, `audit_finding:...`).

```json
{
  "subject": { "kind": "road", "id": "NYM-R0001", "name": "...", "county_id": "nyamira", "ward_ids": ["kiabonyoru"], "location_precision": "ward_only" },
  "official_records": [
    {
      "row_id": "budget_line:ws-0123456789ab", "table": "budget_line", "money_stream": "county", "county_id": "nyamira",
      "ward_id": "kiabonyoru", "financial_year": "2024/25", "period_text": null, "title": "...", "measure": "budgeted",
      "amount_kes": 2500000, "verification_status": "OFFICIAL_RECORD",
      "source_document_id": "nyamira-...", "source_title": "...", "source_url": "https://...", "page": "p.12"
    }
  ],
  "latest_ground_observation": {
    "row_id": "road_condition_observation:rc-kobo-...", "table": "road_condition_observation",
    "observed_on": "2026-11-30", "observed_at": "2026-11-30T07:00:00+00:00", "status": null, "place_status": null, "condition": null,
    "grade": "poor", "scope": "Seen on a Gusii Daily field visit on 2026-11-30; that day only",
    "photo_ids": ["ph-0123456789ab"], "verification_status": "GROUND_VERIFIED", "ward_id": "kiabonyoru", "location_precision": "ward_only"
  },
  "ground_observation_count": 2,
  "citation": {
    "map_pin_ids": [],
    "ward_ids": ["kiabonyoru"],
    "observation_ids": ["road_condition_observation:rc-kobo-..."],
    "source_documents": [
      { "source_document_id": "nyamira-...", "title": "...", "issuer": null, "url": "https://...", "page": "p.12", "verification_status": "OFFICIAL_RECORD", "row_ids": ["budget_line:ws-0123456789ab", "road:NYM-R0001"] }
    ]
  }
}
```

- `official_records`: one entry per row with its own amount, county, stream, year and source document, ordered by county, stream and year. Two rows can describe the same money in two documents (a budget and a progress report), so they are listed, never added.
- `latest_ground_observation`: the newest reviewed observation (by date, then time), or `null` when nobody has been there. For a place, `status` is the published capability status and `place_status` the visit's own status (`open`, `closed`, `under-construction`, `stalled`, `unknown`); for a road, `grade`. Photo ids only for photos that passed the face and number-plate check; none for sensitive records.
- `citation`: the same shape as `citation_object.sql`, plus `observation_ids`. A place with a public point gives a map pin; a ward-level place or a road gives ward ids.

The internal, team-only assistant (`functions/api/internal/ask.js`, see `docs/INTERNAL_CHAT.md`) runs only these queries, through a whitelist, with validated parameters.
