-- Auditor-General findings by area and year. Present them as questions to ask, with the source.
-- $1 county_id, $2 ward_id, $3 financial_year, $4 money_stream ('county', 'ngcdf'). NULL means any.
SELECT f.id, f.money_stream, f.entity, f.financial_year, f.ward_id, f.constituency_id, f.title, f.summary,
       f.amount_kes, f.verification_status, f.source_document_id, f.source_page,
       d.title AS source_title, d.url AS source_url
FROM audit_finding f
LEFT JOIN source_document d ON d.id = f.source_document_id
WHERE ($1::text IS NULL OR f.county_id = $1::text)
  AND ($2::text IS NULL OR f.ward_id = $2::text)
  AND ($3::text IS NULL OR f.financial_year = $3::text)
  AND ($4::text IS NULL OR f.money_stream = $4::text::money_stream)
ORDER BY f.financial_year DESC, f.amount_kes DESC NULLS LAST, f.id;
