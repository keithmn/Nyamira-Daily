# Internal civic assistant (team only)

A question box for the Gusii Daily team and reviewers. It answers questions about public money and places in Kisii and Nyamira from the civic database, and every answer cites its source documents. It is **internal only**: a public chat needs the owner's go-ahead (platform brief, C4). It runs at USD 0 on free tiers. Gusii Daily is a product of Underdawgs Rising Group.

- Page: `/internal/ask/` (`src/pages/internal/ask.astro`). Marked noindex, not in the menu, the sitemap (`astro.config.mjs`) or the search index, and disallowed in `robots.txt`. The page holds no data.
- API: `POST /api/internal/ask` (`functions/api/internal/ask.js`), body `{"question": "...", "lang": "en"}`.
- Code: `functions/_shared/ask/` (parser, query whitelist, answer templates, Workers AI helpers, rate limit). Tests: `functions/_shared/ask/ask.test.js`. Mock walkthrough: `node scripts/ask-walkthrough.mjs` (test fixture rows only, no network).

## How it answers

1. **Parse the question into filters**, without a model: county, constituency, ward (matched against the IEBC ward register in `src/data/ward-register.json`), category (health, education, water, roads, markets, agriculture, worship, public office, community centre), financial year (`2025/26`, `2025-2026` and `FY 2025/26` all become `2025/26`), money stream (county budget, NG-CDF, NGAAF, contracts, audit) and, for "budget beside the ground", a place or road (`NYM-F0003`, `NYM-R0001` or its exact published name).
   - A misspelt ward is accepted only when it is very close to one register name (similarity 0.88 or more, and clearly ahead of the next name). Otherwise the answer is "no record found" with similar names to choose from. It never guesses.
2. **Optional model hints.** When `ASK_AI_INTENT=on` and `ASK_AI_MODEL` is set, a small Workers AI model may fill filters the parser could not find. Its JSON is checked against the allowed values; names go through the same register matcher. Anything else is dropped and listed in `notes`.
3. **Run one whitelisted query.** Only the parameterised queries in `db/queries` can run (`places_by_area`, `budget_lines_by_area_fy`, `ngcdf_by_constituency_fy`, `contracts_by_area_fy`, `audit_findings_by_area_fy`, `money_by_stream` for NGAAF, `budget_vs_ground`, `citation_object`, and the optional `text_chunk_ready` and `text_chunks_hybrid`). Their SQL text is copied into `functions/_shared/civic.generated.js` by `npm run build:functions-data` (a test fails if the copy is out of date). Model output can never become SQL: it can only name an intent, and every parameter is checked (county id, IEBC code, ward slug, `YYYY/YY`, money stream, row id pattern) before it is bound.
4. **Vector search only for unstructured text.** When no structured query fits and `text_chunk` has embedded rows, the question is embedded with `@cf/baai/bge-small-en-v1.5` (384 numbers, matching `text_chunk.embedding`) and searched within the county and year filters. If the optional pgvector migration was never applied or the table is empty, this step is skipped and a note says so.
5. **Compose the answer from the rows**, with fixed templates: counts and lists of places, budget lines grouped by county, year, document and measure, NG-CDF allocations and projects, NGAAF totals per document, contracts, Auditor-General findings, and "official record beside the latest ground observation". Each fact ends with its verification level in square brackets.
6. **Optional rewording.** When `ASK_AI_PHRASING=on` and `ASK_AI_MODEL` is set, the model may reword the finished answer. The rewording is used only if every number in it appears in the template or the rows and it adds no blame words. Otherwise the template stands and a note says why.

Response:

```json
{
  "answer": "For Esise ward, Nyamira County, financial year 2025/26: ...",
  "map_pin_ids": ["NYM-F0001"],
  "source_documents": [{ "id": "...", "title": "...", "page": "p.43", "url": "https://...", "verification_status": "OFFICIAL_RECORD" }],
  "filters": { "county": "nyamira", "ward": "esise", "financial_year": "2025/26", "intent": "budget", "...": "..." },
  "query_used": { "name": "budget_lines_by_area_fy", "params": ["nyamira", "273", "esise", "2025/26", null, null] },
  "notes": ["..."]
}
```

`source_documents` come from `citation_object.sql` (or the citation inside `budget_vs_ground.sql`); rows that query does not cover (NG-CDF allocations, NGAAF totals, text passages) are cited from their own `source_document_id` and page. `map_pin_ids` are only places with a public point; ward-level places are named in `notes`.

## What it will never do

- Write SQL from model output, or run any query that is not in the whitelist.
- Put facts in a model. Amounts, statuses and places come from database rows only.
- Guess. Unknown wards, missing years or empty results give "no record found".
- Add Kisii and Nyamira together, or rank them, unless the rows share one source document and one financial year. It never adds county money, NG-CDF and NGAAF together, rows from different documents or years, or different measures (budgeted and spent).
- Compute blame or draw a conclusion from the gap between a budget and the ground. Facts sit side by side.
- Rank, rate or characterise politicians, office holders or candidates. Those questions are refused with the election-period line: "Gusii Daily is non-partisan. We report public records, not candidates' claims, and we do not rank or characterise people." Records questions that mention an office get the same line added.
- Answer in Kiswahili or Ekegusii. Answers are in English until fluent speakers have checked translation; a note says so.
- Serve anyone outside the allowlist, or be indexed.

## Limits

- **Per person:** 10 questions in any 10 minutes and 100 per day (`functions/_shared/ask/rate-limit.js`). The count is kept in the memory of one Worker instance, so it is best effort; a new instance starts at zero. Over the limit the API answers HTTP 429 with `retry-after`.
- **Question length:** 500 characters; request body 4 KB.
- **Free tiers** (checked 3 December 2026; check again before relying on them):
  - Workers AI: 10,000 neurons per day on the Workers Free plan, reset at 00:00 UTC; over the allowance, calls fail (no charge without a paid plan). One embedding of a 500-character question is a tiny fraction of that.
  - Pages Functions: requests count toward the Workers Free quota of 100,000 requests per day, shared with any Workers.
  - Neon Free: USD 0, 100 CU-hours per project per month, 1 GB storage per project, 5 GB network transfer per project; compute scales to zero after 5 minutes idle and wakes on the next query (the first answer after a pause can take a few seconds).

## Owner setup (Cloudflare and Neon)

Nothing here is in the repo; do it in the dashboards.

1. **Cloudflare Access.** Add `gusiidaily.org/internal/*` and `gusiidaily.org/api/internal/*` to the Access application that already protects the review routes (simplest: the existing `CF_ACCESS_AUD` keeps working). Or create a separate Access application for these two paths and set its audience tag as `INTERNAL_ASK_ACCESS_AUD`. Policy: allow only the named team emails.
2. **Allowlist.** Set `INTERNAL_ASK_EMAILS` (comma-separated) in the Pages project. If it is not set, the reviewer allowlist `CORRECTION_REVIEWER_EMAILS` is used. `CF_ACCESS_TEAM_DOMAIN` is shared with the review routes.
3. **Read-only Neon role.** In the Neon SQL editor, as the owner role, create a role that can only read (choose a strong password in the Neon console; never paste it into chat or a commit):

   ```sql
   CREATE ROLE ask_reader WITH LOGIN PASSWORD '...';
   GRANT CONNECT ON DATABASE neondb TO ask_reader;
   GRANT USAGE ON SCHEMA public TO ask_reader;
   GRANT SELECT ON ALL TABLES IN SCHEMA public TO ask_reader;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ask_reader;
   ALTER ROLE ask_reader SET default_transaction_read_only = on;
   ALTER ROLE ask_reader SET statement_timeout = '10s';
   ```

   The database holds only public civic and geographic data (platform brief, C1), so read access to all tables is acceptable; narrow the grant if unpublished language drafts are added to the same database.
4. **Secret.** Pages project, Settings, Variables and Secrets: add `DATABASE_URL` as an encrypted secret, using the `ask_reader` connection string with `sslmode=require` (production and preview separately, or production only).
5. **Workers AI binding.** `wrangler.jsonc` declares `"ai": { "binding": "AI" }`. Check that the Pages project shows the AI binding after the next deploy (Settings, Bindings); add it there if not.
6. **Optional model.** To use model hints or rewording, pick a current, non-deprecated small instruct model from the Workers AI catalog (the earlier candidate, `@cf/meta/llama-3.2-3b-instruct`, was marked deprecated on 20 November 2026), set `ASK_AI_MODEL` to its `@cf/...` id, and set `ASK_AI_INTENT=on` and/or `ASK_AI_PHRASING=on`. Without these the assistant runs on templates only, which is the safe default.
7. **Vector search (optional).** Apply `db/migrations-optional/0101_pgvector.sql` (`node scripts/db/migrate.mjs --with-vector`) and load `text_chunk` rows embedded with `@cf/baai/bge-small-en-v1.5` (mean pooling, the default). Until then vector search is skipped.
8. Open `/internal/ask/` while signed in through Access and ask: "health budget for Esise ward 2025/26".

## Privacy

Questions go to the Pages Function and, if the AI binding is used, to Workers AI. Do not type names, phone numbers or other personal data into the box (platform brief, Part D rule 6). Questions are not stored; the rate limit keeps only the email and times in memory.
