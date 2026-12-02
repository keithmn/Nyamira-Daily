-- Builds one citation object (shape in db/README.md) for the rows an answer used.
-- $1 place ids, $2 budget_line ids, $3 ngcdf_project ids, $4 contract ids, $5 audit_finding ids
-- (text arrays; pass an empty array when none). Places are read through public_place, so a
-- ward-level record gives a ward id, never a point.
WITH cited AS (
  SELECT 'place' AS row_table, id, source_document_id, source_page, verification_status FROM public_place WHERE id = ANY ($1::text[])
  UNION ALL
  SELECT 'budget_line', id, source_document_id, source_page, verification_status FROM budget_line WHERE id = ANY ($2::text[])
  UNION ALL
  SELECT 'ngcdf_project', id, source_document_id, source_page, verification_status FROM ngcdf_project WHERE id = ANY ($3::text[])
  UNION ALL
  SELECT 'contract', id, source_document_id, source_page, verification_status FROM contract WHERE id = ANY ($4::text[])
  UNION ALL
  SELECT 'audit_finding', id, source_document_id, source_page, verification_status FROM audit_finding WHERE id = ANY ($5::text[])
),
docs AS (
  SELECT source_document_id, source_page, verification_status,
         array_agg(row_table || ':' || id ORDER BY row_table, id) AS row_ids
  FROM cited
  WHERE source_document_id IS NOT NULL
  GROUP BY source_document_id, source_page, verification_status
)
SELECT json_build_object(
  'map_pin_ids', COALESCE((SELECT json_agg(p.id ORDER BY p.id) FROM public_place p
                           WHERE p.id = ANY ($1::text[]) AND p.geom IS NOT NULL), '[]'::json),
  'ward_ids', COALESCE((SELECT json_agg(DISTINCT p.ward_id) FROM public_place p
                        WHERE p.id = ANY ($1::text[]) AND p.geom IS NULL AND p.ward_id IS NOT NULL), '[]'::json),
  'source_documents', COALESCE((
    SELECT json_agg(json_build_object(
             'source_document_id', d.id, 'title', d.title, 'issuer', d.issuer, 'url', d.url,
             'page', x.source_page, 'verification_status', x.verification_status, 'row_ids', x.row_ids)
           ORDER BY d.id, x.source_page)
    FROM docs x JOIN source_document d ON d.id = x.source_document_id), '[]'::json)
) AS citation;
