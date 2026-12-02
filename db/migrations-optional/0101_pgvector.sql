-- Optional: pgvector, for searching unstructured text only (budget notes, audit summaries,
-- later proverbs and transcripts). Structured questions use SQL and PostGIS filters first.
-- Apply with: node scripts/db/migrate.mjs --with-vector
CREATE EXTENSION IF NOT EXISTS vector;

-- One row per text chunk. The dimension (384) suits small multilingual sentence models;
-- change it before the first load if another model is chosen.
CREATE TABLE text_chunk (
  id                  text PRIMARY KEY,
  table_name          text NOT NULL,          -- the row this chunk came from, e.g. audit_finding
  row_id              text NOT NULL,
  county_id           text REFERENCES county (id),
  ward_id             text REFERENCES ward (id),
  financial_year      text,
  chunk               text NOT NULL,
  embedding           vector(384),
  model               text,
  -- provenance column set
  source_document_id  text REFERENCES source_document (id),
  source_page         text,
  source_ref          text,
  retrieved_on        date,
  entered_by          text,
  reviewed_by         text,
  origin_file         text,
  source_order        integer,
  verification_status verification_status NOT NULL DEFAULT 'UNVERIFIED',
  verification_note   text,
  attributes          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX text_chunk_row_idx ON text_chunk (table_name, row_id);
CREATE INDEX text_chunk_county_fy_idx ON text_chunk (county_id, financial_year);
CREATE INDEX text_chunk_embedding_hnsw ON text_chunk USING hnsw (embedding vector_cosine_ops);
CREATE TRIGGER text_chunk_updated_at BEFORE UPDATE ON text_chunk FOR EACH ROW EXECUTE FUNCTION set_updated_at();
