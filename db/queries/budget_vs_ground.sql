-- Budget beside the ground: for one place or one road, the official records (county budget lines, NG-CDF projects,
-- contracts, Auditor-General findings, each with its amount and source document) next to the latest reviewed ground
-- observation (date, status, photo ids, verification level). Facts side by side: nothing is summed (never across
-- counties, streams or documents), nothing is compared or scored, and no blame is computed. Shape in db/README.md.
-- $1 place id (or NULL), $2 road id (or NULL); give one of the two, $3 editor-confirmed links as 'table:id' text (for example
-- 'budget_line:ws-0123456789ab', 'ngcdf_project:ngcdf-proj-...', 'contract:C-ef42e018'; pass an empty array when
-- none). A road links to money through its project ids; a place has no project ids in the data yet, so its official
-- records come only from confirmed links. Places are read through public_place and observations through the public
-- views, so ward-level and sensitive records show no point.
WITH subject AS (
  SELECT 'place'::text AS kind, p.id, p.name, p.county_id, ARRAY_REMOVE(ARRAY[p.ward_id], NULL) AS ward_ids,
         p.location_precision::text AS location_precision, p.geom IS NOT NULL AS has_pin, '{}'::text[] AS project_refs,
         p.verification_status, p.source_document_id, p.source_page
  FROM public_place p WHERE p.id = $1::text
  UNION ALL
  SELECT 'road', r.id, r.name, r.county_id, r.ward_ids, 'ward_only', false, r.project_refs,
         r.verification_status, r.source_document_id, r.source_page
  FROM road r WHERE r.id = $2::text
),
refs AS (SELECT COALESCE(array_agg(DISTINCT x), '{}'::text[]) AS project_refs FROM subject, unnest(subject.project_refs) x),
links AS (SELECT unnest(COALESCE($3::text[], '{}'::text[])) AS row_id),
official AS (
  SELECT 'budget_line' AS row_table, b.id, b.money_stream::text AS money_stream, b.county_id, b.ward_id, b.financial_year, b.period_text,
         COALESCE(b.item, b.programme, b.department) AS title, b.measure AS measure, b.amount_kes, b.verification_status, b.source_document_id, b.source_page
  FROM budget_line b
  WHERE b.project_ref = ANY ((SELECT project_refs FROM refs)::text[]) OR 'budget_line:' || b.id IN (SELECT row_id FROM links)
  UNION ALL
  SELECT 'ngcdf_project', n.id, n.money_stream::text, n.county_id, n.ward_id, n.financial_year, NULL,
         n.name, n.record_kind, n.amount_kes, n.verification_status, n.source_document_id, n.source_page
  FROM ngcdf_project n
  WHERE 'ngcdf_project:' || n.id IN (SELECT row_id FROM links)
  UNION ALL
  SELECT 'contract', c.id, c.money_stream::text, c.county_id, NULL, c.financial_year, NULL,
         c.title, c.kind, c.amount_kes, c.verification_status, c.source_document_id, c.source_page
  FROM contract c
  WHERE c.project_refs && (SELECT project_refs FROM refs) OR 'contract:' || c.id IN (SELECT row_id FROM links)
  UNION ALL
  SELECT 'audit_finding', a.id, a.money_stream::text, a.county_id, a.ward_id, a.financial_year, NULL,
         a.title, 'audit_finding', a.amount_kes, a.verification_status, a.source_document_id, a.source_page
  FROM audit_finding a
  WHERE a.project_ref = ANY ((SELECT project_refs FROM refs)::text[]) OR 'audit_finding:' || a.id IN (SELECT row_id FROM links)
),
ground AS (
  SELECT 'observation' AS row_table, o.id, o.observed_on, o.observed_at, o.status, o.place_status, o.condition, NULL::text AS grade,
         o.scope, o.photo_ids, o.verification_status, o.ward_id, o.location_precision::text AS location_precision
  FROM public_observation o WHERE o.place_id = $1::text OR o.road_id = $2::text
  UNION ALL
  SELECT 'road_condition_observation', r.id, r.observed_on, r.observed_at, NULL, NULL, NULL, r.grade,
         r.scope, r.photo_ids, r.verification_status, r.ward_id, r.location_precision::text
  FROM public_road_condition_observation r WHERE r.road_id = $2::text
),
latest AS (
  SELECT * FROM ground ORDER BY observed_on DESC, observed_at DESC NULLS LAST, id LIMIT 1
),
cited AS (
  SELECT s.kind AS row_table, s.id, s.source_document_id, s.source_page, s.verification_status FROM subject s
  UNION ALL
  SELECT row_table, id, source_document_id, source_page, verification_status FROM official
),
docs AS (
  SELECT source_document_id, source_page, verification_status, array_agg(row_table || ':' || id ORDER BY row_table, id) AS row_ids
  FROM cited WHERE source_document_id IS NOT NULL
  GROUP BY source_document_id, source_page, verification_status
)
SELECT json_build_object(
  'subject', (SELECT json_build_object('kind', s.kind, 'id', s.id, 'name', s.name, 'county_id', s.county_id,
                                       'ward_ids', s.ward_ids, 'location_precision', s.location_precision)
              FROM subject s LIMIT 1),
  'official_records', COALESCE((
    SELECT json_agg(json_build_object(
             'row_id', o.row_table || ':' || o.id, 'table', o.row_table, 'money_stream', o.money_stream, 'county_id', o.county_id,
             'ward_id', o.ward_id, 'financial_year', o.financial_year, 'period_text', o.period_text, 'title', o.title,
             'measure', o.measure, 'amount_kes', o.amount_kes, 'verification_status', o.verification_status,
             'source_document_id', o.source_document_id, 'source_title', d.title, 'source_url', d.url, 'page', o.source_page)
           ORDER BY o.county_id, o.money_stream, o.financial_year NULLS LAST, o.row_table, o.id)
    FROM official o LEFT JOIN source_document d ON d.id = o.source_document_id), '[]'::json),
  'latest_ground_observation', (
    SELECT json_build_object('row_id', l.row_table || ':' || l.id, 'table', l.row_table, 'observed_on', l.observed_on,
             'observed_at', l.observed_at, 'status', l.status, 'place_status', l.place_status, 'condition', l.condition,
             'grade', l.grade, 'scope', l.scope, 'photo_ids', l.photo_ids, 'verification_status', l.verification_status,
             'ward_id', l.ward_id, 'location_precision', l.location_precision)
    FROM latest l),
  'ground_observation_count', (SELECT count(*) FROM ground),
  'citation', json_build_object(
    'map_pin_ids', COALESCE((SELECT json_agg(s.id) FROM subject s WHERE s.has_pin), '[]'::json),
    'ward_ids', COALESCE((SELECT json_agg(DISTINCT w ORDER BY w) FROM subject s, unnest(s.ward_ids) w WHERE NOT s.has_pin), '[]'::json),
    'observation_ids', COALESCE((SELECT json_agg(l.row_table || ':' || l.id) FROM latest l), '[]'::json),
    'source_documents', COALESCE((
      SELECT json_agg(json_build_object(
               'source_document_id', d.id, 'title', d.title, 'issuer', d.issuer, 'url', d.url,
               'page', x.source_page, 'verification_status', x.verification_status, 'row_ids', x.row_ids)
             ORDER BY d.id, x.source_page)
      FROM docs x JOIN source_document d ON d.id = x.source_document_id), '[]'::json))
) AS budget_vs_ground;
