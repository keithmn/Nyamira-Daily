-- 0009: county assembly records and public statistics, from files the loader skipped until now.
--
-- assembly_record: acts, bills and sittings (src/data/assembly.json, Nyamira) and the documents the
-- assemblies list on their own websites (src/data/living/assembly.json, Kisii and Nyamira). Dates
-- and source documents only. No personal data beyond public office titles: names that follow an
-- honorific (Hon., Mr, Ms, Dr ...) or the word Governor are replaced with "[name withheld]" by the
-- loader. Committee chairs and petitions or motions that name people are not loaded.
--
-- statistic: one figure per row (county, sub-county, ward, sub-location or survey zone; year;
-- measure; value; unit; source and page), from the census, census-social, sub-location, schools and
-- health files. Statistics are never summed across counties by the database; a row is a figure as
-- the source prints it.
--
-- Both tables require a source document and a page (or record reference): a row without them is
-- refused here as well as by the loader.

CREATE TABLE assembly_record (
  id                  text PRIMARY KEY,
  county_id           text NOT NULL REFERENCES county (id),
  record_kind         text NOT NULL CHECK (record_kind IN ('act', 'bill', 'sitting', 'document')),
  title               text NOT NULL,
  record_date         date,               -- a full date when the source gives one
  date_text           text,               -- the date as given when it is not a single full date
  year                integer CHECK (year IS NULL OR year BETWEEN 1963 AND 2100),
  stage               text,               -- bills: the stage as recorded (e.g. Third Reading passed)
  document_type       text,               -- documents: hansard, order-paper, bill, committee-report ...
  summary             text,
  items               jsonb NOT NULL DEFAULT '[]'::jsonb,  -- sittings: the business recorded, names withheld
  url                 text,
  -- provenance column set
  source_document_id  text NOT NULL REFERENCES source_document (id),
  source_page         text NOT NULL,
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
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (record_date IS NOT NULL OR date_text IS NOT NULL OR year IS NOT NULL OR record_kind = 'document')
);
CREATE INDEX assembly_record_county_kind_idx ON assembly_record (county_id, record_kind, record_date);
CREATE INDEX assembly_record_source_idx ON assembly_record (source_document_id);
CREATE TRIGGER assembly_record_updated_at BEFORE UPDATE ON assembly_record FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE statistic (
  id                  text PRIMARY KEY,
  dataset             text NOT NULL CHECK (dataset IN ('census', 'census_social', 'sublocation', 'schools', 'health')),
  county_id           text NOT NULL REFERENCES county (id),
  constituency_id     text REFERENCES constituency (id),
  ward_id             text REFERENCES ward (id),
  area_level          text NOT NULL CHECK (area_level IN ('county', 'sub_county', 'constituency', 'ward', 'sub_location', 'zone')),
  area_name           text NOT NULL,      -- the area as the source prints it
  area_path           text,               -- sub-locations: SUB-COUNTY / DIVISION / LOCATION / SUB-LOCATION
  year                integer CHECK (year IS NULL OR year BETWEEN 1963 AND 2100),
  period_text         text,               -- when the source gives no year: says so, never a guessed year
  measure             text NOT NULL,
  category            text,               -- a column or category inside the measure, as printed
  value               numeric NOT NULL,
  unit                text NOT NULL,
  value_printed       text,               -- the figure exactly as printed, when the file keeps it
  -- provenance column set
  source_document_id  text NOT NULL REFERENCES source_document (id),
  source_page         text NOT NULL,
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
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (year IS NOT NULL OR period_text IS NOT NULL),
  CHECK (area_level <> 'ward' OR ward_id IS NOT NULL),
  CHECK (area_level <> 'constituency' OR constituency_id IS NOT NULL)
);
CREATE INDEX statistic_area_idx ON statistic (county_id, area_level, year);
CREATE INDEX statistic_ward_idx ON statistic (ward_id);
CREATE INDEX statistic_measure_idx ON statistic (dataset, measure);
CREATE INDEX statistic_source_idx ON statistic (source_document_id);
CREATE TRIGGER statistic_updated_at BEFORE UPDATE ON statistic FOR EACH ROW EXECUTE FUNCTION set_updated_at();
