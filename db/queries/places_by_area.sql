-- Places by area and category. Reads public_place, so ward_only and withheld rows carry no point.
-- Any parameter may be NULL, meaning "any".
-- $1 county_id (kisii | nyamira), $2 constituency_id (IEBC code, e.g. '273'), $3 ward_id (ward slug),
-- $4 category (as published, e.g. 'Health'), $5 row limit (default 100)
SELECT p.id, p.name, p.category, p.subtype,
       p.county_id, p.constituency_id, p.ward_id,
       p.lon, p.lat, p.location_precision,
       p.verification_status, p.source_document_id, p.source_page,
       d.title AS source_title, d.url AS source_url
FROM public_place p
LEFT JOIN source_document d ON d.id = p.source_document_id
WHERE ($1::text IS NULL OR p.county_id = $1::text)
  AND ($2::text IS NULL OR p.constituency_id = $2::text)
  AND ($3::text IS NULL OR p.ward_id = $3::text)
  AND ($4::text IS NULL OR lower(p.category) = lower($4::text))
ORDER BY p.county_id, p.ward_id, p.name
LIMIT COALESCE($5::int, 100);
