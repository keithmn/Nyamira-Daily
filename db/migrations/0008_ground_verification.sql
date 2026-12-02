-- 0008: ground verification on observations (docs/FIELD_TO_DATABASE.md). A reviewed field visit carries the time
-- it started, the GPS point (only when the record may be exact), the precision rule, and the ids of photos that
-- passed the face and number-plate check. The mapper and reviewer are the pseudonymous codes in entered_by and
-- reviewed_by. Never names, phone numbers, device ids, free notes or the images themselves.

ALTER TABLE observation
  ADD COLUMN observed_at        timestamptz,
  ADD COLUMN location_precision location_precision NOT NULL DEFAULT 'ward_only',
  ADD COLUMN is_sensitive       boolean NOT NULL DEFAULT false,
  ADD COLUMN lon                double precision CHECK (lon IS NULL OR lon BETWEEN -180 AND 180),
  ADD COLUMN lat                double precision CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
  ADD COLUMN photo_ids          text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT observation_point_pair CHECK ((lon IS NULL) = (lat IS NULL)),
  ADD CONSTRAINT observation_point_only_exact CHECK (location_precision = 'exact' OR lon IS NULL),
  ADD CONSTRAINT observation_exact_has_point CHECK (location_precision <> 'exact' OR lon IS NOT NULL),
  ADD CONSTRAINT observation_sensitive_never_exact CHECK (NOT is_sensitive OR location_precision <> 'exact'),
  ADD CONSTRAINT observation_photos_checked CHECK (cardinality(photo_ids) = 0 OR (photo_faces_checked AND photo_plates_checked));

ALTER TABLE road_condition_observation
  ADD COLUMN ward_id            text REFERENCES ward (id),
  ADD COLUMN observed_at        timestamptz,
  ADD COLUMN location_precision location_precision NOT NULL DEFAULT 'ward_only',
  ADD COLUMN lon                double precision CHECK (lon IS NULL OR lon BETWEEN -180 AND 180),
  ADD COLUMN lat                double precision CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
  ADD COLUMN photo_ids          text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT road_condition_point_pair CHECK ((lon IS NULL) = (lat IS NULL)),
  ADD CONSTRAINT road_condition_point_only_exact CHECK (location_precision = 'exact' OR lon IS NULL),
  ADD CONSTRAINT road_condition_exact_has_point CHECK (location_precision <> 'exact' OR lon IS NOT NULL),
  ADD CONSTRAINT road_condition_photos_checked CHECK (cardinality(photo_ids) = 0 OR (photo_faces_checked AND photo_plates_checked));

CREATE INDEX road_condition_observation_ward_idx ON road_condition_observation (ward_id);

-- Public reads. A sensitive observation, or one of a withheld or sensitive place, shows no point and no photo; a
-- withheld place hides the ward too. Only exact, non-sensitive observations show their point.
CREATE OR REPLACE VIEW public_observation AS
SELECT
  o.id,
  o.kind,
  o.place_id,
  o.road_id,
  CASE WHEN p.location_precision = 'withheld' OR o.location_precision = 'withheld' THEN NULL ELSE COALESCE(o.ward_id, p.ward_id) END AS ward_id,
  o.observed_on,
  o.capability,
  o.status,
  o.scope,
  CASE WHEN o.is_sensitive OR COALESCE(p.is_sensitive, false) OR p.location_precision = 'withheld' THEN NULL ELSE o.photo_ref END AS photo_ref,
  o.verification_status,
  o.source_document_id,
  o.source_page,
  o.observed_at,
  CASE WHEN o.is_sensitive OR COALESCE(p.is_sensitive, false) OR p.location_precision = 'withheld' THEN '{}'::text[] ELSE o.photo_ids END AS photo_ids,
  CASE WHEN o.is_sensitive OR COALESCE(p.is_sensitive, false) THEN
         CASE WHEN o.location_precision = 'withheld' OR p.location_precision = 'withheld' THEN 'withheld' ELSE 'ward_only' END::location_precision
       WHEN p.location_precision = 'withheld' THEN 'withheld'::location_precision
       ELSE o.location_precision END AS location_precision,
  CASE WHEN o.location_precision = 'exact' AND NOT o.is_sensitive AND NOT COALESCE(p.is_sensitive, false)
            AND COALESCE(p.location_precision, 'exact') <> 'withheld' THEN o.lon END AS lon,
  CASE WHEN o.location_precision = 'exact' AND NOT o.is_sensitive AND NOT COALESCE(p.is_sensitive, false)
            AND COALESCE(p.location_precision, 'exact') <> 'withheld' THEN o.lat END AS lat,
  o.attributes->>'place_status' AS place_status,
  o.attributes->>'condition' AS condition
FROM observation o
LEFT JOIN place p ON p.id = o.place_id;

CREATE VIEW public_road_condition_observation AS
SELECT
  r.id,
  r.road_id,
  r.ward_id,
  r.grade,
  r.observed_on,
  r.observed_at,
  r.scope,
  r.checks,
  r.photo_ref,
  r.photo_ids,
  r.location_precision,
  CASE WHEN r.location_precision = 'exact' THEN r.lon END AS lon,
  CASE WHEN r.location_precision = 'exact' THEN r.lat END AS lat,
  r.verification_status,
  r.source_document_id,
  r.source_page
FROM road_condition_observation r;
