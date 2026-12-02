-- 0005: public money. Amounts are integer shillings (amount_kes bigint). When a source prints
-- cents, amount_kes is the figure rounded to the nearest shilling and amount_recorded keeps the
-- figure exactly as recorded in the site's data file. County money, NG-CDF and NGAAF live in
-- separate tables or carry money_stream, and are never summed together. Kisii and Nyamira are
-- never summed unless the rows share a source document and a financial year.

CREATE TABLE budget_line (
  id                  text PRIMARY KEY,
  money_stream        money_stream NOT NULL DEFAULT 'county' CHECK (money_stream = 'county'),
  county_id           text NOT NULL REFERENCES county (id),
  ward_id             text REFERENCES ward (id),
  financial_year      text CHECK (financial_year IS NULL OR financial_year ~ '^[0-9]{4}/[0-9]{2}$'),
  period_text         text,               -- the period as printed when it is not a financial year, e.g. 'as at 30 Jun 2025'
  department          text,
  programme           text,
  item                text,               -- project or line name, as printed
  measure             text NOT NULL,      -- approved_budget, actual_expenditure, budgeted, contract, spent ...
  stage               text,               -- e.g. printed estimates, final budget, actual
  amount_kes          bigint,             -- NULL when the source does not print the figure
  amount_recorded     numeric(20, 2),     -- only when the recorded figure has cents
  project_ref         text,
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
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (financial_year IS NOT NULL OR period_text IS NOT NULL)
);
CREATE INDEX budget_line_ward_idx ON budget_line (ward_id);
CREATE INDEX budget_line_county_fy_idx ON budget_line (county_id, financial_year);
CREATE INDEX budget_line_fy_idx ON budget_line (financial_year);
CREATE INDEX budget_line_source_idx ON budget_line (source_document_id);
CREATE TRIGGER budget_line_updated_at BEFORE UPDATE ON budget_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- NG-CDF: national money, per constituency. Allocations and bursary totals.
CREATE TABLE ngcdf_allocation (
  id                  text PRIMARY KEY,
  money_stream        money_stream NOT NULL DEFAULT 'ngcdf' CHECK (money_stream = 'ngcdf'),
  county_id           text NOT NULL REFERENCES county (id),
  constituency_id     text NOT NULL REFERENCES constituency (id),
  financial_year      text NOT NULL CHECK (financial_year ~ '^[0-9]{4}/[0-9]{2}$'),
  kind                text NOT NULL CHECK (kind IN ('allocation', 'bursary')),
  category            text,
  amount_kes          bigint,
  amount_recorded     numeric(20, 2),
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
CREATE INDEX ngcdf_allocation_const_fy_idx ON ngcdf_allocation (constituency_id, financial_year);
CREATE TRIGGER ngcdf_allocation_updated_at BEFORE UPDATE ON ngcdf_allocation FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- NG-CDF project lines (budget execution statements and projects named in audit reports).
CREATE TABLE ngcdf_project (
  id                  text PRIMARY KEY,
  money_stream        money_stream NOT NULL DEFAULT 'ngcdf' CHECK (money_stream = 'ngcdf'),
  county_id           text NOT NULL REFERENCES county (id),
  constituency_id     text NOT NULL REFERENCES constituency (id),
  ward_id             text REFERENCES ward (id),
  financial_year      text NOT NULL CHECK (financial_year ~ '^[0-9]{4}/[0-9]{2}$'),
  name                text NOT NULL,
  sector              text,
  record_kind         text,
  amount_kes          bigint,
  amount_recorded     numeric(20, 2),
  actual_kes          bigint,
  actual_recorded     numeric(20, 2),
  status_text         text,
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
CREATE INDEX ngcdf_project_const_fy_idx ON ngcdf_project (constituency_id, financial_year);
CREATE INDEX ngcdf_project_ward_idx ON ngcdf_project (ward_id);
CREATE TRIGGER ngcdf_project_updated_at BEFORE UPDATE ON ngcdf_project FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- NGAAF (National Government Affirmative Action Fund): national money, per county. Kept apart
-- from county money and from NG-CDF. No NGAAF data is in the repo yet.
CREATE TABLE ngaaf_line (
  id                  text PRIMARY KEY,
  money_stream        money_stream NOT NULL DEFAULT 'ngaaf' CHECK (money_stream = 'ngaaf'),
  county_id           text NOT NULL REFERENCES county (id),
  ward_id             text REFERENCES ward (id),
  financial_year      text NOT NULL CHECK (financial_year ~ '^[0-9]{4}/[0-9]{2}$'),
  item                text NOT NULL,
  category            text,
  amount_kes          bigint,
  amount_recorded     numeric(20, 2),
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
CREATE INDEX ngaaf_line_county_fy_idx ON ngaaf_line (county_id, financial_year);
CREATE TRIGGER ngaaf_line_updated_at BEFORE UPDATE ON ngaaf_line FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Contracts and awards (procurement portal, county reports, road agencies, NG-CDF Board).
CREATE TABLE contract (
  id                  text PRIMARY KEY,             -- C-ef42e018 (src/data/contracts.json)
  money_stream        money_stream NOT NULL,
  group_key           text NOT NULL,                -- county, assembly, roads, ng-cdf, national
  kind                text NOT NULL,                -- contract, allocation
  county_id           text NOT NULL REFERENCES county (id),
  constituency_id     text REFERENCES constituency (id),
  ward_ids            text[] NOT NULL DEFAULT '{}',
  title               text NOT NULL,
  agency              text,
  classification      road_classification,          -- only when the agency is a road authority
  tender_no           text,
  contractor          text,                         -- NULL when withheld on the site
  contractor_withheld boolean NOT NULL DEFAULT false,
  amount_kes          bigint,
  amount_recorded     numeric(20, 2),
  amount_label        text,
  amount_printed      text,
  award_date          date,
  start_date          date,
  end_date            date,
  financial_year      text CHECK (financial_year IS NULL OR financial_year ~ '^[0-9]{4}/[0-9]{2}$'),
  location            text,
  road_name           text,
  department          text,
  project_refs        text[] NOT NULL DEFAULT '{}',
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
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT contractor_withheld OR contractor IS NULL)
);
CREATE INDEX contract_county_fy_idx ON contract (county_id, financial_year);
CREATE INDEX contract_stream_idx ON contract (money_stream);
CREATE INDEX contract_ward_ids_gin ON contract USING gin (ward_ids);
CREATE TRIGGER contract_updated_at BEFORE UPDATE ON contract FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Auditor-General opinions, one per entity and year.
CREATE TABLE audit_opinion (
  id                  text PRIMARY KEY,
  money_stream        money_stream NOT NULL,
  county_id           text NOT NULL REFERENCES county (id),
  constituency_id     text REFERENCES constituency (id),
  entity              text NOT NULL,
  financial_year      text NOT NULL CHECK (financial_year ~ '^[0-9]{4}/[0-9]{2}$'),
  opinion             text NOT NULL,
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
CREATE INDEX audit_opinion_county_fy_idx ON audit_opinion (county_id, financial_year);
CREATE TRIGGER audit_opinion_updated_at BEFORE UPDATE ON audit_opinion FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Auditor-General findings. Shown as questions to ask, never as proof of wrongdoing.
CREATE TABLE audit_finding (
  id                  text PRIMARY KEY,
  money_stream        money_stream NOT NULL,
  county_id           text NOT NULL REFERENCES county (id),
  constituency_id     text REFERENCES constituency (id),
  ward_id             text REFERENCES ward (id),
  entity              text NOT NULL,
  financial_year      text NOT NULL CHECK (financial_year ~ '^[0-9]{4}/[0-9]{2}$'),
  section             text,
  title               text NOT NULL,
  summary             text,
  amount_kes          bigint,
  amount_recorded     numeric(20, 2),
  project_ref         text,
  status_later        text,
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
CREATE INDEX audit_finding_county_fy_idx ON audit_finding (county_id, financial_year);
CREATE INDEX audit_finding_ward_idx ON audit_finding (ward_id);
CREATE TRIGGER audit_finding_updated_at BEFORE UPDATE ON audit_finding FOR EACH ROW EXECUTE FUNCTION set_updated_at();
