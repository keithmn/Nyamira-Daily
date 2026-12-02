-- 0003: county -> constituency -> ward. Names and codes from the IEBC register
-- (src/data/ward-register.json). Ward geometry is the simplified display outline from
-- src/data/geo.json, converted back to longitude and latitude (SRID 4326).

CREATE TABLE county (
  id                     text PRIMARY KEY,          -- 'kisii', 'nyamira'
  name                   text NOT NULL,
  iebc_code              text NOT NULL UNIQUE,
  registered_voters_2022 integer,
  geom                   geometry(MultiPolygon, 4326),
  -- provenance column set
  source_document_id     text REFERENCES source_document (id),
  source_page            text,
  source_ref             text,
  retrieved_on           date,
  entered_by             text,
  reviewed_by            text,
  origin_file            text,
  source_order           integer,
  verification_status    verification_status NOT NULL DEFAULT 'UNVERIFIED',
  verification_note      text,
  attributes             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE constituency (
  id                     text PRIMARY KEY,          -- IEBC constituency code, e.g. '261'
  county_id              text NOT NULL REFERENCES county (id),
  name                   text NOT NULL,
  registered_voters_2022 integer,
  -- provenance column set
  source_document_id     text REFERENCES source_document (id),
  source_page            text,
  source_ref             text,
  retrieved_on           date,
  entered_by             text,
  reviewed_by            text,
  origin_file            text,
  source_order           integer,
  verification_status    verification_status NOT NULL DEFAULT 'UNVERIFIED',
  verification_note      text,
  attributes             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (county_id, name)
);

CREATE TABLE ward (
  id                     text PRIMARY KEY,          -- the site's ward slug
  county_id              text NOT NULL REFERENCES county (id),
  constituency_id        text NOT NULL REFERENCES constituency (id),
  name                   text NOT NULL,
  iebc_ward_code         text NOT NULL UNIQUE,
  boundary_name          text,                      -- spelling in the boundary data, when different
  sub_county             text,                      -- as in src/data/wards.json (civic records)
  registered_voters_2022 integer,
  geom                   geometry(MultiPolygon, 4326),
  geom_source_document_id text REFERENCES source_document (id),
  -- provenance column set
  source_document_id     text REFERENCES source_document (id),
  source_page            text,
  source_ref             text,
  retrieved_on           date,
  entered_by             text,
  reviewed_by            text,
  origin_file            text,
  source_order           integer,
  verification_status    verification_status NOT NULL DEFAULT 'UNVERIFIED',
  verification_note      text,
  attributes             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX constituency_county_idx ON constituency (county_id);
CREATE INDEX ward_county_idx ON ward (county_id);
CREATE INDEX ward_constituency_idx ON ward (constituency_id);
CREATE INDEX ward_geom_gist ON ward USING gist (geom);
CREATE INDEX county_geom_gist ON county USING gist (geom);

CREATE TRIGGER county_updated_at BEFORE UPDATE ON county FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER constituency_updated_at BEFORE UPDATE ON constituency FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER ward_updated_at BEFORE UPDATE ON ward FOR EACH ROW EXECUTE FUNCTION set_updated_at();
