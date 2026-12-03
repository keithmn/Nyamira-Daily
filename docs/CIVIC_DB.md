# Civic database: owner steps

Plain steps to set up and fill the hosted civic database (Postgres with PostGIS on Neon's free tier) from the site's public data. What the tables hold, and the rules built into them, are in `db/README.md`.

## What it is for, and what it never holds

- It holds the public civic and geographic data the site already publishes: wards, places, roads, county budget lines, NG-CDF, contracts and audit findings. Later it may hold unpublished language drafts.
- It never holds consent records, contributor identities, voice recordings, payouts, reporter names or phone numbers, raw form submissions, photos that show faces or number plates, or the exact location of sensitive cultural sites. Those stay in the restricted store on the encrypted laptop. Neon has no region in Africa, so nothing personal goes there.
- The loader leaves out `leaders.json` and `people-tree.json` on purpose, and prints the full list of what it skips each time it runs.

## The public site does not depend on it

The site is a static build on Cloudflare Pages. It reads `src/data/*.json` at build time and never queries the database while someone is reading a page. If Neon is asleep, slow or gone, the site is unaffected. When we want to build from the database, `scripts/db/export.mjs` writes the same JSON files into `dist-db-export/`; an editor compares them with `src/data` and copies them across by hand. The export never writes into `src/`.

## 1. The Neon project (done)

The project exists: AWS eu-central-1 (Frankfurt), PostgreSQL 18. Neon offers no region in Africa; Frankfurt is the closest of those offered to Kenya. PostGIS and vector are available on the project but not installed yet; the first migration installs PostGIS, and vector is optional (step 5).

For a new project in future: sign in at neon.tech, create a project on the Free plan, choose AWS Europe (Frankfurt), keep the default database `neondb`, then open Connect and copy two connection strings: the pooled one and the direct (unpooled) one.

## 2. Keep the connection strings outside the repo

The two strings are kept in `C:\Users\Master_007\Projects\gusii-neon\.env.local`, outside the repo:

```
DATABASE_URL=postgresql://...-pooler...neon.tech/neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://...neon.tech/neondb?sslmode=require
```

- Never paste them into chat, an issue, a commit or any file inside the repo. `.gitignore` ignores every `.env*` file, but the scripts also refuse an `--env-file` that sits inside the repo.
- The scripts read the variables from the environment, or from the file named with `--env-file PATH`. They read only `DATABASE_URL` and `DATABASE_URL_UNPOOLED` from that file, never print the values, and a variable already set in the terminal wins over the file.
- Migrations use `DATABASE_URL_UNPOOLED` (a direct connection, needed for creating extensions and tables). The loader and the export use the pooled `DATABASE_URL`. If only `DATABASE_URL` is set, migrations fall back to it.
- `sslmode=require` is required for a hosted database. node-postgres 8 treats `require` as `verify-full` (it checks the certificate and the host name); the scripts spell out `verify-full` so the check is explicit and node-postgres does not print its warning. Keep it that way.
- Every command that writes to Neon needs `--production`. Without it the scripts refuse a hosted URL; with it they refuse a URL that points to this computer. That stops a load going to the wrong place by accident.

## 3. Run the migrations

From the repo folder in PowerShell, on the branch with the database work, after `npm ci`:

```
node scripts/db/migrate.mjs --dry-run
node scripts/db/migrate.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

The first lists the migrations without connecting. The second installs PostGIS (`CREATE EXTENSION IF NOT EXISTS postgis`), creates the tables and views, and records each migration in `schema_migrations`. Running it again applies nothing new. Never edit a migration once it has been applied: add a new numbered file.

## 4. Load the data and check the counts

```
node scripts/db/load.mjs --dry-run
node scripts/db/load.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
node scripts/db/load.mjs --check --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

- `--dry-run` reads `src/data`, builds and checks every row, and prints the counts per table without connecting.
- The second line writes everything in one transaction. It is safe to run again: rows are matched by their ids, unchanged rows are left alone, and rows that have left a data file are removed (rows entered any other way are never touched).
- `--check` compares the counts in the database with the counts from the files and exits with an error if any differ.

Counts on 3 December 2026: source_document 157, county 2, constituency 13, ward 65, place 620, road 90, budget_line 737, ngcdf_allocation 71, ngcdf_project 511, ngaaf_line 0, contract 1628, audit_opinion 47, audit_finding 584, observation 0, road_condition_observation 0, assembly_record 299, statistic 1819.

To look at the data, use the SQL Editor in the Neon console, for example `SELECT * FROM public_place LIMIT 20;`. Read places through `public_place`, never the `place` table, when anything is meant for the public.

Field visits (ground-verified observations) reach the database through the same load, after an editor has accepted and imported them: the route and the mapper's offline steps are in `docs/FIELD_TO_DATABASE.md`. After pulling that work, run the migration command in step 3 again (it applies `0008_ground_verification.sql` only), then the load. Read observations through `public_observation` and `public_road_condition_observation`.

### Assembly records and statistics (migration 0009)

After pulling the branch with `0009_assembly_and_statistics.sql`, run the migrations again (only 0009 is applied), then the load and the check:

```
node scripts/db/migrate.mjs --dry-run
node scripts/db/migrate.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
node scripts/db/load.mjs --dry-run
node scripts/db/load.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
node scripts/db/load.mjs --check --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

This adds two tables:

- `assembly_record`: acts, bills and sittings of the Nyamira County Assembly, and the documents both assemblies list on their own websites. Names after "Hon.", "Mr", "Ms", "Dr", "Governor", "Speaker" and similar are replaced with "[name withheld]"; offices and wards stay. Committee chairs and motions are not loaded.
- `statistic`: census, census tables, sub-location, schools and health figures, each with area, year (or "No year given in the source"), measure, value, unit, source and page.

Leaders and the people tree are still never loaded.

## Episode data sheets

The video editor's data sheets come from the same rows, offline from the files or from Neon (read only, nothing written). Commands, files and rules: `docs/EPISODE_SHEETS.md`. For example:

```
node scripts/db/episode-sheet.mjs --ward township --topic budget --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

## 5. Optional: vector search

Only when text search is needed (budget notes, audit summaries):

```
node scripts/db/migrate.mjs --production --with-vector --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
```

This installs the `vector` extension and the `text_chunk` table. Structured questions still go through SQL filters first (`db/queries/`).

## 6. Export back to the site's files

```
node scripts/db/export.mjs --production --env-file C:\Users\Master_007\Projects\gusii-neon\.env.local
node scripts/db/export.mjs --from-files
```

The first writes `dist-db-export/src/data/...` from the database; the second does the same straight from `src/data` without a database, as a check of the mapping. Compare with `src/data` before copying anything across.

## Free-tier limits to check

Check the current figures on each provider's pricing page before relying on them; they change.

- **Neon Free**: about 0.5 GB of storage per project. Today's data is a few megabytes, so there is plenty of room; geometry, many years of budget lines and later text chunks are what grow it. The compute sleeps after about five minutes idle and wakes on the next query (the first query can take a second or two). There is a monthly allowance of compute time; a load uses a minute or two.
- **Supabase Free**: only later, and only where its login or file storage is needed. About 500 MB of database. A free project pauses after a week without activity; keep it awake with a daily ping from the scheduled run, or restore it from the dashboard.
- Moving to a paid plan happens only on a trigger: a free limit is hit, a live public feature needs it, or a funder pays.

## If something goes wrong

- "DATABASE_URL is not set": pass `--env-file` with the path above, or set the variable in the terminal.
- "points to a hosted database ... Add --production": you meant to write to Neon; add `--production`.
- "points to this machine": `--production` was given with a local URL; check which URL is set.
- "Migration ... was changed after it was applied": someone edited an applied migration. Put the file back and add a new numbered migration instead.
- A load stops with a message naming a file and a row (an unknown ward, an unknown source, a bad financial year): fix the data file, not the loader. Nothing is written when a load stops.
