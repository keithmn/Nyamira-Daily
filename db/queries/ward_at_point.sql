-- The ward that contains a point. Ward outlines are the simplified display outlines from
-- src/data/geo.json (roughly 30 m accuracy), so a point near a boundary may fall either side.
-- $1 longitude, $2 latitude
SELECT w.id AS ward_id, w.name AS ward, c.id AS constituency_id, c.name AS constituency, w.county_id,
       w.verification_status, w.source_document_id, w.geom_source_document_id
FROM ward w
JOIN constituency c ON c.id = w.constituency_id
WHERE ST_Intersects(w.geom, ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326))
ORDER BY w.id;
