-- Totals per money stream, county, year, measure and source document. Each row stands alone:
-- never add county, NG-CDF and NGAAF rows together, never add Kisii to Nyamira unless both rows
-- share the source document and year, and never add rows from different source documents.
-- $1 county_id or NULL, $2 financial_year or NULL
SELECT m.money_stream, m.county_id, m.constituency_id, m.financial_year, m.measure,
       m.lines, m.amount_kes, m.source_document_id, d.title AS source_title
FROM public_money_by_stream m
LEFT JOIN source_document d ON d.id = m.source_document_id
WHERE ($1::text IS NULL OR m.county_id = $1::text)
  AND ($2::text IS NULL OR m.financial_year = $2::text)
ORDER BY m.money_stream, m.county_id, m.constituency_id NULLS FIRST, m.financial_year, m.measure, m.source_document_id;
