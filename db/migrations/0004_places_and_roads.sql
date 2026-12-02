-- 0004: places (facilities, schools, health, water, markets, towns, trading centres) and roads.

CREATE TABLE place (
  id                  text PRIMARY KEY,             -- NYM-F0001, KSI-H0001, NYM-P0001, osm-node-4870252485
  dataset             text NOT NULL CHECK (dataset IN ('facility', 'ward_place', 'town')),
  county_id           text NOT NULL REFERENCES county (id),
  ward_id             text REFERENCES ward (id),
  name                text NOT NULL,
  category            text NOT NULL,                -- as published: Health, Education, Water, Market, Town ...
  subtype             text,
  level               text,
  owner               text,
  lon                 double precision CHECK (lon IS NULL OR lon BETWEEN -180 AND 180),
  lat                 double precision CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
  geom                geometry(Point, 4326) GENERATED ALWAYS AS (
                        CASE WHEN lon IS NULL OR lat IS NULL THEN NULL
                             ELSE ST_SetSRID(ST_MakePoint(lon, lat), 4326) END
                      ) STORED,
  location_precision  location_precision NOT NULL DEFAULT 'ward_only',
  is_sensitive        boolean NOT NULL DEFAULT false,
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
  CHECK ((lon IS NULL) = (lat IS NULL)),
  -- Coordinates are stored only for exact records; ward_only and withheld rows carry none here.
  CHECK (location_precision = 'exact' OR lon IS NULL),
  CHECK (location_precision <> 'exact' OR lon IS NOT NULL),
  -- A sensitive record is never exact in this database.
  CHECK (NOT is_sensitive OR location_precision <> 'exact')
);

CREATE INDEX place_ward_idx ON place (ward_id);
CREATE INDEX place_county_idx ON place (county_id);
CREATE INDEX place_category_idx ON place (category);
CREATE INDEX place_geom_gist ON place USING gist (geom);
CREATE TRIGGER place_updated_at BEFORE UPDATE ON place FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE road (
  id                  text PRIMARY KEY,             -- NYM-R0001 (src/data/roads.json)
  key                 text NOT NULL,
  county_id           text NOT NULL REFERENCES county (id),
  name                text NOT NULL,
  subtype             text,
  classification      road_classification,          -- NULL until a source says KeNHA, KURA, KeRRA or county
  length_km           numeric(10, 3),
  confirmed_group     boolean NOT NULL DEFAULT false,
  ward_ids            text[] NOT NULL DEFAULT '{}',
  project_refs        text[] NOT NULL DEFAULT '{}',
  audit_refs          text[] NOT NULL DEFAULT '{}',
  geom                geometry(MultiLineString, 4326),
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

CREATE INDEX road_ward_ids_gin ON road USING gin (ward_ids);
CREATE INDEX road_geom_gist ON road USING gist (geom);
CREATE TRIGGER road_updated_at BEFORE UPDATE ON road FOR EACH ROW EXECUTE FUNCTION set_updated_at();
