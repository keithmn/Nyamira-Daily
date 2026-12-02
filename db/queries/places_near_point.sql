-- Places within a distance of a point (PostGIS, metres on the sphere). Only rows with a public
-- point (location_precision exact) can match; ward-level records never appear here.
-- $1 longitude, $2 latitude, $3 radius in metres, $4 category or NULL, $5 row limit (default 20)
WITH here AS (SELECT ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)::geography AS g)
SELECT p.id, p.name, p.category, p.county_id, p.constituency_id, p.ward_id, p.lon, p.lat,
       round(ST_Distance(p.geom::geography, here.g))::int AS distance_m,
       p.verification_status, p.source_document_id, p.source_page
FROM public_place p, here
WHERE p.geom IS NOT NULL
  AND ST_DWithin(p.geom::geography, here.g, $3::float8)
  AND ($4::text IS NULL OR lower(p.category) = lower($4::text))
ORDER BY distance_m, p.id
LIMIT COALESCE($5::int, 20);
