-- NG-CDF (national money) for a constituency: allocations, bursaries and project lines.
-- $1 constituency_id (IEBC code) or NULL, $2 financial_year or NULL
SELECT 'allocation' AS record, a.id, a.constituency_id, a.financial_year, a.kind AS detail,
       a.amount_kes, a.verification_status, a.source_document_id, a.source_page
FROM ngcdf_allocation a
WHERE ($1::text IS NULL OR a.constituency_id = $1::text) AND ($2::text IS NULL OR a.financial_year = $2::text)
UNION ALL
SELECT 'project', p.id, p.constituency_id, p.financial_year, p.name,
       p.amount_kes, p.verification_status, p.source_document_id, p.source_page
FROM ngcdf_project p
WHERE ($1::text IS NULL OR p.constituency_id = $1::text) AND ($2::text IS NULL OR p.financial_year = $2::text)
ORDER BY financial_year DESC, record, id;
