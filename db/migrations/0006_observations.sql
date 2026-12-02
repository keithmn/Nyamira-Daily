-- 0006: ground observations. Only reviewed, published observations come here (the site's
-- src/data/facility-observations.json and road-conditions.json). Never reporter names, phone
-- numbers, free notes or raw submissions. A photo is a reference only (a file id in the photo
-- store), and only after it has been checked for faces and number plates.

CREATE TABLE observation (
  id                   text PRIMARY KEY,
  kind                 text NOT NULL,                -- e.g. facility_capability, place_status
  place_id             text REFERENCES place (id),
  road_id              text REFERENCES road (id),
  ward_id              text REFERENCES ward (id),
  observed_on          date NOT NULL,
  capability           text,
  status               text NOT NULL,                -- reported-available, open, closed ...
  scope                text,
  source_category      text CHECK (source_category IS NULL OR source_category IN ('resident', 'field-reporter', 'team')),
  photo_ref            text,
  photo_faces_checked  boolean NOT NULL DEFAULT false,
  photo_plates_checked boolean NOT NULL DEFAULT false,
  reviewed_at          timestamptz,
  published_at         timestamptz,
  -- provenance column set
  source_document_id   text REFERENCES source_document (id),
  source_page          text,
  source_ref           text,
  retrieved_on         date,
  entered_by           text,
  reviewed_by          text,
  origin_file          text,
  source_order         integer,
  verification_status  verification_status NOT NULL DEFAULT 'UNVERIFIED',
  verification_note    text,
  attributes           jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (place_id IS NOT NULL OR road_id IS NOT NULL),
  CHECK (photo_ref IS NULL OR (photo_faces_checked AND photo_plates_checked))
);
CREATE INDEX observation_place_idx ON observation (place_id, observed_on DESC);
CREATE INDEX observation_road_idx ON observation (road_id, observed_on DESC);
CREATE INDEX observation_ward_idx ON observation (ward_id);
CREATE TRIGGER observation_updated_at BEFORE UPDATE ON observation FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE road_condition_observation (
  id                   text PRIMARY KEY,
  road_id              text NOT NULL REFERENCES road (id),
  grade                text NOT NULL CHECK (grade IN ('good', 'fair', 'poor', 'impassable', 'unknown')),
  observed_on          date NOT NULL,
  scope                text,
  source_category      text CHECK (source_category IS NULL OR source_category IN ('resident', 'field-reporter', 'team')),
  checks               jsonb NOT NULL DEFAULT '[]'::jsonb,
  photo_ref            text,
  photo_faces_checked  boolean NOT NULL DEFAULT false,
  photo_plates_checked boolean NOT NULL DEFAULT false,
  reviewed_at          timestamptz,
  published_at         timestamptz,
  -- provenance column set
  source_document_id   text REFERENCES source_document (id),
  source_page          text,
  source_ref           text,
  retrieved_on         date,
  entered_by           text,
  reviewed_by          text,
  origin_file          text,
  source_order         integer,
  verification_status  verification_status NOT NULL DEFAULT 'UNVERIFIED',
  verification_note    text,
  attributes           jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (photo_ref IS NULL OR (photo_faces_checked AND photo_plates_checked))
);
CREATE INDEX road_condition_observation_road_idx ON road_condition_observation (road_id, observed_on DESC);
CREATE TRIGGER road_condition_observation_updated_at BEFORE UPDATE ON road_condition_observation FOR EACH ROW EXECUTE FUNCTION set_updated_at();
