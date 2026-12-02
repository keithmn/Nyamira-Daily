-- 0002: shared types, the updated_at trigger and source_document.
--
-- Every table carries the same provenance column set (see db/README.md):
--   source_document_id, source_page, source_ref, retrieved_on, entered_by, reviewed_by,
--   origin_file, source_order, verification_status, verification_note, attributes,
--   created_at, updated_at.

-- The five verification levels used across the platform. Site labels map as:
-- verified -> GROUND_VERIFIED, audit -> AUDIT_FINDING, official -> OFFICIAL_RECORD,
-- unverified -> UNVERIFIED. ELDER_OR_ACADEMIC_VERIFIED is for cultural and language records.
CREATE TYPE verification_status AS ENUM (
  'UNVERIFIED',
  'OFFICIAL_RECORD',
  'AUDIT_FINDING',
  'GROUND_VERIFIED',
  'ELDER_OR_ACADEMIC_VERIFIED'
);

-- How precisely a location may be shown in public. Sensitive cultural records are never 'exact'
-- in this database; their exact geometry stays in the restricted store.
CREATE TYPE location_precision AS ENUM ('exact', 'ward_only', 'withheld');

-- Which pot of money a record belongs to. County money, NG-CDF, NGAAF and other national money
-- are shown apart and never summed together.
CREATE TYPE money_stream AS ENUM ('county', 'ngcdf', 'ngaaf', 'national');

-- Road authority. NULL means not known from a source.
CREATE TYPE road_classification AS ENUM ('KeNHA', 'KURA', 'KeRRA', 'county');

CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TABLE source_document (
  id                  text PRIMARY KEY,
  title               text NOT NULL,
  issuer              text,
  published_on        date,
  date_text           text,           -- the date as the source gives it, when it is not a full date
  url                 text,
  page_refs           text,           -- page or table notes for the whole document
  sha256              text CHECK (sha256 IS NULL OR sha256 ~ '^[0-9a-f]{64}$'),
  kind                text,           -- e.g. official, media, listing, register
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
CREATE INDEX source_document_url_idx ON source_document (url);
CREATE TRIGGER source_document_updated_at BEFORE UPDATE ON source_document
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
