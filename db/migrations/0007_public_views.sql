-- 0007: public views. Anything that leaves the database for the public (exports, the static
-- site, a later chat) reads these views, never the base tables.
--
-- public_place enforces location_precision:
--   exact     -> point shown (unless the row is marked sensitive)
--   ward_only -> no point; ward and county shown
--   withheld  -> no point and no ward; county only
-- Sensitive rows are never exact, whatever the precision column says.

CREATE VIEW public_place AS
SELECT
  p.id,
  p.dataset,
  p.county_id,
  CASE WHEN p.location_precision = 'withheld' THEN NULL ELSE p.ward_id END AS ward_id,
  w.constituency_id AS constituency_id,
  p.name,
  p.category,
  p.subtype,
  p.level,
  p.owner,
  CASE WHEN p.location_precision = 'exact' AND NOT p.is_sensitive THEN p.lon END AS lon,
  CASE WHEN p.location_precision = 'exact' AND NOT p.is_sensitive THEN p.lat END AS lat,
  CASE WHEN p.location_precision = 'exact' AND NOT p.is_sensitive THEN p.geom END AS geom,
  CASE WHEN p.is_sensitive AND p.location_precision = 'exact' THEN 'ward_only'::location_precision
       ELSE p.location_precision END AS location_precision,
  p.verification_status,
  p.verification_note,
  p.source_document_id,
  p.source_page,
  p.source_ref
FROM place p
LEFT JOIN ward w ON w.id = CASE WHEN p.location_precision = 'withheld' THEN NULL ELSE p.ward_id END;

-- Observations inherit the place's precision: a withheld place hides the observation's ward too.
CREATE VIEW public_observation AS
SELECT
  o.id,
  o.kind,
  o.place_id,
  o.road_id,
  CASE WHEN p.location_precision = 'withheld' THEN NULL ELSE COALESCE(o.ward_id, p.ward_id) END AS ward_id,
  o.observed_on,
  o.capability,
  o.status,
  o.scope,
  o.photo_ref,
  o.verification_status,
  o.source_document_id,
  o.source_page
FROM observation o
LEFT JOIN place p ON p.id = o.place_id;

-- Money by stream, county, year and source document. Never summed across streams, counties or
-- source documents (one project can appear in a budget and again in a progress report).
CREATE VIEW public_money_by_stream AS
SELECT 'county'::money_stream AS money_stream, county_id, NULL::text AS constituency_id, financial_year,
       measure, source_document_id, count(*) AS lines, sum(amount_kes) AS amount_kes
FROM budget_line GROUP BY county_id, financial_year, measure, source_document_id
UNION ALL
SELECT 'ngcdf'::money_stream, county_id, constituency_id, financial_year,
       kind, source_document_id, count(*), sum(amount_kes)
FROM ngcdf_allocation GROUP BY county_id, constituency_id, financial_year, kind, source_document_id
UNION ALL
SELECT 'ngaaf'::money_stream, county_id, NULL::text, financial_year,
       'line', source_document_id, count(*), sum(amount_kes)
FROM ngaaf_line GROUP BY county_id, financial_year, source_document_id;
